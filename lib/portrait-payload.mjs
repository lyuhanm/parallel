// The only accepted upload format is the output of scripts/portrait3d.
// Validate before storing or loading the model in another user's renderer.
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';

const color=z.string().regex(/^#[a-f\d]{6}$/i);
const unit=z.number().min(0).max(1);
const level=z.int().min(-1).max(1);
const flag=z.boolean();
const face=z.strictObject({
  eye:unit, gap:unit.positive(), brow:unit, mouth:unit, mouth_width:unit.positive(),
  bun:flag, beard:flag, glasses:flag, eyeScale:unit.positive(),
  lipY:z.number().min(0).max(768), lipCurve:z.number().min(-32).max(-1),
  half:z.number().positive().max(.04)
});
const colors={hair:color,skin:color,eyes:color};
const pixel=z.union([
  z.strictObject({...colors,style:z.literal('cat'),frames:z.literal('none')}),
  z.strictObject({
    ...colors,style:z.enum(['low_pony','waves','straight','buzz','fade','coils','fringe','parted','quiff','sweep']),
    part:level, frames:z.enum(['tinted','none','square','round']), fringe:z.enum(['full','side','open']),
    frontLocks:z.union([z.tuple([]),z.tuple([flag,flag])]), narrowPart:flag, earrings:flag, necklace:flag,
    face:z.int().min(-1).max(2), eyeSize:level, spacing:level, nose:z.int().min(0).max(1), mouth:level, beard:flag
  })
]);
const metadata=z.strictObject({face,skin:color,pixel});
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const parse=bytes=>JSON.parse(utf8.decode(bytes));
function check(ok){if(!ok)throw Error('Invalid portrait');}
function exact(value,expected){check(isDeepStrictEqual(value,expected));}

// The 17 rest translations are fixed by body.py for every portrait, including
// the feline variant. Allow only rounding error from the generated float32s.
const bones=[
  ['Hips',[0,.747355,0],[1,11,14]],
  ['Spine',[0,.138323,-.003048],[2]],
  ['Chest',[0,.185806,-.00508],[3,5,8]],
  ['Neck',[0,.158968,-.007112],[4]],
  ['Head',[0,.042188,.00524],[]],
  ['LeftUpperArm',[.138176,.059871,.002032],[6]],
  ['LeftLowerArm',[.080264,-.188903,0],[7]],
  ['LeftHand',[.053848,-.190968,.017272],[]],
  ['RightUpperArm',[-.138176,.059871,.002032],[9]],
  ['RightLowerArm',[-.080264,-.188903,0],[10]],
  ['RightHand',[-.053848,-.190968,.017272],[]],
  ['LeftUpperLeg',[.079248,-.006194,0],[12]],
  ['LeftLowerLeg',[.017272,-.312774,.006096],[13]],
  ['LeftFoot',[.021336,-.317935,-.006096],[]],
  ['RightUpperLeg',[-.079248,-.006194,0],[15]],
  ['RightLowerLeg',[-.017272,-.312774,.006096],[16]],
  ['RightFoot',[-.021336,-.317935,-.006096],[]]
];
function checkRig(nodes,matrices,tinted){
  check(Array.isArray(nodes)&&nodes.length===(tinted?19:18));
  const offsets=[[0,0,0]];
  bones.forEach(([name,rest,children],i)=>{
    const {translation,...node}=nodes[i];
    const kids=tinted&&name==='Head'?[18]:children;
    exact(node,kids.length?{name,children:kids}:{name});
    check(Array.isArray(translation)&&translation.length===3);
    const absolute=translation.map((value,k)=>{
      check(Number.isFinite(value)&&Math.abs(value-rest[k])<1e-6);
      return offsets[i][k]+value;
    });
    for(const child of children)offsets[child]=absolute;
    const inverse=[1,0,0,0, 0,1,0,0, 0,0,1,0, ...absolute.map(x=>-x),1];
    inverse.forEach((v,k)=>check(Math.abs(matrices.readFloatLE(i*64+k*4)-v)<1e-6));
  });
  exact(nodes[17],{name:'Body',mesh:0,skin:0});
  if(tinted)exact(nodes[18],{name:'Tinted lenses',mesh:1});
}

// Compare the closed scene graph rather than filtering known external URI
// fields. The only optional material and extension are the generated lenses.
function scene(tinted){
  const materials=['Open','EyesClosed'].map((name,index)=>({
    name,doubleSided:true,pbrMetallicRoughness:{
      baseColorTexture:{index},baseColorFactor:[.2,.2,.2,1],metallicFactor:0,roughnessFactor:1
    },emissiveTexture:{index},emissiveFactor:[.83,.83,.83]
  }));
  const meshes=[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2,JOINTS_0:3,WEIGHTS_0:4},indices:5,material:0}]}];
  if(tinted){
    meshes.push({primitives:[{attributes:{POSITION:7,COLOR_0:8},indices:9,material:2}]});
    materials.push({name:'Smoked acetate',doubleSided:true,alphaMode:'BLEND',extensions:{KHR_materials_unlit:{}},
      pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.31}});
  }
  return {
    asset:{version:'2.0',generator:'Parallel procedural character'},scene:0,scenes:[{nodes:[0,17]}],
    skins:[{joints:bones.map((_,i)=>i),skeleton:0,inverseBindMatrices:6}],meshes,materials,
    textures:[{source:0},{source:1}],images:[7,8].map(bufferView=>({bufferView,mimeType:'image/jpeg'})),
    ...(tinted?{extensionsUsed:['KHR_materials_unlit']}:{})
  };
}

// Pillow emits two baseline 1024 x 1024 JPEG atlases. Reject metadata, nested
// images, extra scans, oversized dimensions and trailing bytes before decoding.
function checkAtlas(bytes){
  check(bytes.readUInt16BE(0)===0xffd8);
  let offset=2;
  for(const kind of [0xe0,0xdb,0xdb,0xc0,0xc4,0xc4,0xc4,0xc4,0xda]){
    check(bytes.readUInt16BE(offset)===0xff00+kind);
    const length=bytes.readUInt16BE(offset+2);
    check(length>=3&&offset+2+length<bytes.length);
    const body=bytes.subarray(offset+4,offset+length+2);
    if(kind===0xe0)check(body.toString('hex')==='4a46494600010100000100010000');
    if(kind===0xdb)check(length===67&&body[0]<=1);
    if(kind===0xc0)check(body.toString('hex')==='080400040003011100021101031101');
    if(kind===0xc4){
      check(length>=20&&length<=275);
      check(body.subarray(1,17).reduce((total,x)=>total+x,0)===body.length-17);
    }
    if(kind===0xda)check(body.toString('hex')==='03010002110311003f00');
    offset+=2+length;
  }
  check(bytes.length-offset>1024&&bytes.readUInt16BE(bytes.length-2)===0xffd9);
  for(let i=offset;i<bytes.length-2;i++)if(bytes[i]===255)check(bytes[++i]===0);
}

function checkPositions(view,accessor,count,bufferView){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<count;i++){
    for(let k=0;k<3;k++){
      const n=view.readFloatLE(12*i+4*k);
      check(Math.abs(n)<=2);
      if(n<min[k])min[k]=n;
      if(n>max[k])max[k]=n;
    }
  }
  if(bufferView===0)check(Math.abs(min[1])<1e-5&&Math.abs(max[1]-1.6)<1e-5);
  exact(accessor,{bufferView,count,type:'VEC3',componentType:5126,min,max});
}
function checkIndices(bytes,count){
  for(let i=0;i<bytes.length;i+=2)check(bytes.readUInt16LE(i)<count);
}
function checkBinary(doc,bin,tinted){
  const {nodes,accessors,bufferViews,buffers,...graph}=doc;
  exact(graph,scene(tinted));
  check(Array.isArray(accessors)&&accessors.length===(tinted?10:7));
  check(Array.isArray(bufferViews)&&bufferViews.length===(tinted?12:9));
  const n=accessors[0].count,m=accessors[5].count;
  check(Number.isInteger(n)&&n>=102*149&&n<=65536);
  check(Number.isInteger(m)&&m>=3&&m%3===0&&m<=6*n);
  const sizes=[12*n,12*n,4*n,4*n,4*n,2*m,17*64,null,null,1088*12,1088*16,5712*2];
  let end=0;
  const views=bufferViews.map((view,i)=>{
    const length=sizes[i]??view.byteLength;
    const start=(end+3)&~3;
    check(Number.isInteger(length)&&length>0&&length<=bin.length-start);
    exact(view,{buffer:0,byteOffset:start,byteLength:length});
    check(bin.subarray(end,start).every(value=>value===0));
    end=start+length;
    return bin.subarray(start,end);
  });
  exact(buffers,[{byteLength:end}]);
  check(bin.length-end<4&&bin.subarray(end).every(value=>value===0));
  checkRig(nodes,views[6],tinted);
  checkPositions(views[0],accessors[0],n,0);
  const attribute=(i,count,type,componentType,normalized=false)=>{
    exact(accessors[i],{bufferView:i<7?i:i+2,count,type,componentType,...(normalized?{normalized}:{} )});
  };
  attribute(1,n,'VEC3',5126);
  attribute(2,n,'VEC2',5123,true);
  attribute(3,n,'VEC4',5121);
  attribute(4,n,'VEC4',5121,true);
  attribute(5,m,'SCALAR',5123);
  attribute(6,17,'MAT4',5126);
  const [,normals,,joints,weights]=views;
  for(let i=0;i<n;i++){
    const x=normals.readFloatLE(12*i),y=normals.readFloatLE(12*i+4),z=normals.readFloatLE(12*i+8);
    check(Math.abs(x*x+y*y+z*z-1)<.0001);
    let total=0;
    for(let k=4*i;k<4*i+4;k++){
      check(joints[k]<17);
      total+=weights[k];
    }
    check(total===255);
  }
  checkIndices(views[5],n);
  checkAtlas(views[7]);
  checkAtlas(views[8]);
  if(tinted){
    checkPositions(views[9],accessors[7],1088,9);
    attribute(8,1088,'VEC4',5126);
    attribute(9,5712,'SCALAR',5123);
    for(let i=0;i<views[10].length;i+=4){
      const channel=views[10].readFloatLE(i);
      check(channel>=0&&channel<=1);
    }
    checkIndices(views[11],1088);
  }
}

export function validatePortraitPayload(bytes){
  try{
    check(Buffer.isBuffer(bytes)&&bytes.length<=3_070_000);
    const split=bytes.indexOf(10);
    check(split>0&&split<=4096);
    const meta=metadata.parse(parse(bytes.subarray(0,split)));
    const glb=bytes.subarray(split+1);
    check(glb.length<3_000_000&&glb.readUInt32LE(0)===0x46546c67&&glb.readUInt32LE(4)===2);
    check(glb.readUInt32LE(8)===glb.length&&glb.readUInt32LE(16)===0x4e4f534a);
    const size=glb.readUInt32LE(12);
    check(size>0&&size<=16384&&size%4===0);
    const bin=glb.subarray(28+size);
    check(bin.length%4===0&&glb.readUInt32LE(20+size)===bin.length&&glb.readUInt32LE(24+size)===0x004e4942);
    checkBinary(parse(glb.subarray(20,20+size)),bin,meta.pixel.frames==='tinted');
    return bytes;
  }catch{
    throw Object.assign(Error('Invalid 3D portrait'),{status:400});
  }
}
