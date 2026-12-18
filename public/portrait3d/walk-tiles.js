// OpenFreeMap / © OpenMapTiles / © OpenStreetMap contributors, ODbL 1.0.
// Only the bundled z14 tiles in ../assets/maps/stanford/NOTICE.json are used.
const cache=new Map(),decoder=new TextDecoder(),n=16384,rad=Math.PI/180;
const tileX=x=>(x/88400-122.16972+180)*n/360;
const tileY=z=>n/2*(1-Math.asinh(Math.tan((37.42872-z/111200)*rad))/Math.PI);
const east=x=>(x*360/n-180+122.16972)*88400;
const south=y=>(37.42872-Math.atan(Math.sinh(Math.PI*(1-y*2/n)))/rad)*111200;
const zigzag=v=>(v>>>1)^-(v&1);

// Small MVT reader for the local tile pack. Geometry, strings and nested
// messages are length-delimited views of the original bytes.
function reader(bytes){
  let i=0;
  function uint(){
    let value=0;
    for(let factor=1;i<bytes.length&&factor<=2**63;factor*=128){
      const b=bytes[i++];value+=(b&127)*factor;
      if(b<128)return value;
    }
    throw Error('Invalid tile integer');
  }
  function fields(){
    const out=[];
    while(i<bytes.length){
      const key=uint(),wire=key&7,field=key>>>3;
      let value;
      if(wire===0)value=uint();
      else if(wire===2){
        const size=uint();
        if(size>bytes.length-i)throw Error('Truncated tile field');
        value=bytes.subarray(i,i+size);i+=size;
      }else if(wire===1||wire===5){
        const data=new DataView(bytes.buffer,bytes.byteOffset+i);
        value=wire===1?data.getFloat64(0,true):data.getFloat32(0,true);
        i+=wire===1?8:4;
      }else throw Error('Unknown tile field');
      (out[field]??=[]).push(value);
    }
    return out;
  }
  return {uint,fields,more:()=>i<bytes.length};
}
function value(bytes){
  const fields=reader(bytes).fields();
  if(fields[1])return decoder.decode(fields[1][0]);
  if(fields[6])return zigzag(fields[6][0]);
  return fields.flat()[0];
}
function category(layer,type,c){
  if(layer==='building')return 'house';
  if(layer==='water')return 'water';
  if(layer==='waterway')return 'creek';
  if(layer==='landcover')return ['sand','grass','wood'].includes(c)?c:'grass';
  if(layer==='landuse')return c==='pitch'||c==='playground'?'field':null;
  if(type===3)return c==='path'?'plaza':null;
  if(c==='path'||c==='track')return 'path';
  if(c==='minor'||c==='service')return 'lane';
  if(['primary','secondary','tertiary','trunk','motorway'].includes(c))return 'road';
}
function decode(bytes,tx,ty){
  const out=[];
  for(const layer of reader(bytes).fields()[3]||[]){
    const l=reader(layer).fields(),name=decoder.decode(l[1][0]);
    if(!['building','water','waterway','landcover','landuse','transportation'].includes(name))continue;
    const extent=l[5]?.[0]||4096,keys=(l[3]||[]).map(k=>decoder.decode(k)),values=(l[4]||[]).map(value);
    for(const feature of l[2]||[]){
      const f=reader(feature).fields(),type=f[3]?.[0];
      if(type!==2&&type!==3)continue;
      const tags=reader(f[2]?.[0]||[]),properties=Object.create(null);
      while(tags.more())properties[keys[tags.uint()]]=values[tags.uint()];
      const kind=category(name,type,properties.class);
      if(!kind||properties.brunnel==='tunnel')continue;
      const h=kind==='house'?Number(properties.render_height)||5:0;
      let u=0,v=0,path=[],area=0,shape,startX,startZ;
      const g=reader(f[4][0]);
      // OpenMapTiles batches many buildings into one multipolygon. Positive
      // area (southward Y) starts a new exterior, negative area cuts a hole.
      function finish(){
        if(path.length<(type===3?4:2))return;
        if(type===3&&area<0&&shape){shape.paths.push(path);return;}
        const xs=path.map(p=>p[0]),zs=path.map(p=>p[1]);
        shape={kind,paths:[path],h,x1:Math.min(...xs),x2:Math.max(...xs),z1:Math.min(...zs),z2:Math.max(...zs)};
        if(shape.x2>=east(tx)&&shape.x1<=east(tx+1)&&shape.z2>=south(ty)&&shape.z1<=south(ty+1))out.push(shape);
      }
      while(g.more()){
        const cmd=g.uint(),op=cmd&7;
        if(op===7){path.push(path[0]);finish();path=[];continue;}
        if(op!==1&&op!==2)throw Error('Unknown tile command');
        if(op===1){if(path.length)finish();path=[];area=0;}
        for(let j=cmd>>>3;j>0;j--){
          const dx=zigzag(g.uint()),dz=zigzag(g.uint());
          if(path.length)area+=(u-startX)*dz-(v-startZ)*dx;
          u+=dx;v+=dz;
          if(!path.length){startX=u;startZ=v;}
          path.push([east(tx+u/extent),south(ty+v/extent)]);
        }
      }
      if(path.length)finish();
    }
  }
  return out;
}
async function tile(x,y,signal){
  const key=x+'/'+y;
  if(cache.has(key))return cache.get(key);
  try{
    const response=await fetch(new URL('../assets/maps/stanford/tiles/14/'+key+'.pbf',import.meta.url),{signal,redirect:'error'});
    if(!response.ok)return [];
    const data=decode(new Uint8Array(await response.arrayBuffer()),x,y);
    if(cache.size>=4)cache.delete(cache.keys().next().value);
    cache.set(key,data);
    return data;
  }catch(error){
    if(signal?.aborted)throw error;
    return [];
  }
}
export async function walkTiles(ox,oz,signal){
  signal?.throwIfAborted();
  if(!Number.isFinite(ox)||!Number.isFinite(oz)||Math.max(Math.abs(ox),Math.abs(oz))<=2100)return [];
  const r=90,requests=[];
  for(let x=Math.max(2629,Math.floor(tileX(ox-r)));x<=Math.min(2637,tileX(ox+r));x++)
    for(let y=Math.max(6347,Math.floor(tileY(oz-r)));y<=Math.min(6356,tileY(oz+r));y++)
      requests.push(tile(x,y,signal));
  const results=await Promise.all(requests);
  signal?.throwIfAborted();
  const near=results.flat().filter(a=>a.x2>ox-r&&a.x1<ox+r&&a.z2>oz-r&&a.z1<oz+r);
  if(results.length<2)return near;
  // Tile buffers can contain the same house on both sides of a seam.
  // Keep distinct clipped pieces, but never draw the same roof twice.
  return [...new Map(near.map(a=>[a.kind+JSON.stringify(a.paths),a])).values()];
}
