import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validatePortraitPayload} from '../lib/portrait-payload.mjs';

const read=(name,ext)=>readFileSync(new URL('../public/portrait3d/cast/'+name+'.'+ext,import.meta.url));
const header=name=>{
  const {face,skin,hair}=JSON.parse(read(name,'json'));
  const pixel={style:'straight',part:0,frames:face.glasses?'square':'none',fringe:'open',
    frontLocks:[true,false],narrowPart:false,earrings:false,necklace:false,skin,hair,eyes:'#854522',
    face:0,eyeSize:0,spacing:1,nose:0,mouth:-1,beard:false};
  return {face,skin,pixel};
};
function packet(glb=read('long','glb'),meta=header('long')){
  return Buffer.concat([Buffer.from(JSON.stringify(meta)+'\n'),glb]);
}
function reject(bytes){
  assert.throws(()=>validatePortraitPayload(bytes),{message:'Invalid 3D portrait',status:400});
}
function edited(change){
  const original=read('long','glb');
  const size=original.readUInt32LE(12);
  const doc=JSON.parse(original.toString('utf8',20,20+size));
  const binary=original.subarray(28+size);
  change(doc,i=>binary.subarray(doc.bufferViews[i].byteOffset));
  const json=Buffer.from(JSON.stringify(doc));
  const padded=(json.length+3)&~3;
  const glb=Buffer.concat([original.subarray(0,20),json,Buffer.alloc(padded-json.length,32),original.subarray(20+size)]);
  glb.writeUInt32LE(glb.length,8);
  glb.writeUInt32LE(padded,12);
  return packet(glb);
}

test('the procedural catalogue rigs and generated portrait metadata share a safe wire format',()=>{
  for(const name of ['long','short','curly','bob','glasses','long-glasses','tied']){
    const bytes=packet(read(name,'glb'),header(name));
    assert.equal(validatePortraitPayload(bytes),bytes);
  }
  const cat=header('short');
  cat.pixel={style:'cat',frames:'none',hair:'#dabc9f',eyes:'#ba9655',skin:cat.skin};
  const bytes=packet(read('short','glb'),cat);
  assert.equal(validatePortraitPayload(bytes),bytes);
});

test('invalid framing, malformed UTF-8, type confusion and unexpected header fields are rejected',()=>{
  for(const bytes of [null,new Uint8Array(packet()),Buffer.alloc(0),Buffer.alloc(3_070_001),Buffer.from('no delimiter')])reject(bytes);
  const invalid=packet();
  invalid[2]=255;
  reject(invalid);
  for(const change of [
    m=>m.image='data:forbidden',m=>m.face.gap=0,m=>m.skin='transparent',
    m=>m.pixel.frontLocks=[0,1],m=>m.pixel.style='invalid',m=>m.pixel.frames='tinted',
    m=>m.face.lipY=1e20,m=>m.pixel.uri='external',m=>delete m.face.eye
  ]){
    const meta=header('long');
    change(meta);
    reject(packet(undefined,meta));
  }
  for(const offset of [0,4,8,12,16,20+read('long','glb').readUInt32LE(12),24+read('long','glb').readUInt32LE(12)]){
    const glb=read('long','glb');
    glb.writeUInt32LE(0xffffffff,offset);
    reject(packet(glb));
  }
});

test('the GLB scene and rig must match the generator exactly with no external dependencies',()=>{
  for(const change of [
    d=>d.images[0].uri='https://example.invalid/test',d=>d.buffers[0].uri='data:,x',
    d=>d.materials[1].extensions={KHR_materials_unlit:{}},d=>d.extensionsUsed=['unknown'],
    d=>d.nodes[1].children=[0],d=>d.nodes[2].translation[0]=100,
    d=>d.nodes[3].name='Other',d=>d.skins[0].joints[5]=200,d=>d.meshes[0].primitives[0].indices=0,
    d=>d.accessors[3].sparse={},d=>d.accessors[0].count=1e7,d=>d.bufferViews[0].byteLength=1,
    d=>d.bufferViews[1].byteOffset=0,d=>d.bufferViews[7].byteLength=1e9,
    d=>d.images[1].mimeType='image/svg+xml',d=>d.accessors[1].type='VEC4'
  ])reject(edited(change));
});

test('the binary data must fit the declared bounds, skeleton, textures and index ranges',()=>{
  for(const change of [
    (_,v)=>v(0).writeFloatLE(NaN),(_,v)=>v(0).writeFloatLE(40),
    (_,v)=>v(1).fill(0,0,12),(_,v)=>v(3)[0]=17,(_,v)=>v(4).fill(0,0,4),
    (d,v)=>v(5).writeUInt16LE(d.accessors[0].count),(_,v)=>v(6).writeFloatLE(0),
    (_,v)=>v(7).writeUInt16BE(0xffff,v(7).indexOf(Buffer.from([255,192]))+5),
    (_,v)=>v(8).writeUInt16BE(0),(_,v)=>v(8).writeUInt16BE(0xffd9,1024)
  ])reject(edited(change));
});
