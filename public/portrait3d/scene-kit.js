// Static, original illustrations are the only reusable cast. Each actor owns
// its skeleton, textures, garments and expression state. No cross-user GLB cache.
import * as T from '../vendor/three-r180.js';
import {GLTFLoader} from '../vendor/avatar-loader.js';
import {wardrobeFor,loadKit} from './wardrobe.js';
import {makeEyeMotion} from './eyes.js';
import {upgrade,clear,fitParticipant,constrained} from './portrait.js';
import {createActor} from './actor.js';

const cast=new Map();
const styles=['long','short','bob','curly','tied'];
export function castName({appearance:a={},id,name}={},index=0){
  a=a||{};
  let seed=0;
  for(const c of String(id||name||index))seed=(Math.imul(seed,31)+c.codePointAt(0))>>>0;
  const style=styles.includes(a.hairStyle)?a.hairStyle:styles[index?seed%4+1:0];
  if(a.glasses&&a.glasses!=='none')return ['long','bob','tied'].includes(style)?'long-glasses':'glasses';
  return style;
}
export function stock(options,index=0){
  const key=castName(options,index);
  if(!cast.has(key)){
    const resource=async ext=>{
      const response=await fetch(new URL('./cast/'+key+'.'+ext,import.meta.url),{redirect:'error'});
      if(!response.ok)throw Error('Missing 3D resource');
      return ext==='json'?response.json():response.arrayBuffer();
    };
    cast.set(key,Promise.all([resource('json'),resource('glb')])
      .then(([description,glb])=>({...description,glb}))
      .catch(error=>{cast.delete(key);throw error;}));
  }
  return cast.get(key);
}
function release(scene,extra){
  const materials=new Set(extra),maps=new Set();
  scene?.traverse(n=>{
    n.geometry?.dispose();
    n.skeleton?.dispose();
    if(n.material)materials.add(n.material);
  });
  for(const mat of materials){
    for(const tex of Object.values(mat))if(tex?.isTexture)maps.add(tex);
    mat.dispose();
  }
  for(const tex of maps){tex.dispose();tex.image?.close?.();}
  scene?.removeFromParent();
}
export async function instantiate({glb,face,skin},kit,wardrobe,signal){
  signal.throwIfAborted();
  if(!(glb instanceof ArrayBuffer)||glb.byteLength>=3000000||
     !Number.isFinite(face?.eye)||!Number.isFinite(face?.gap)||face.gap<=0)throw Error('Invalid 3D portrait');
  const manager=new T.LoadingManager().setURLModifier(url=>{
    if(!url.startsWith('blob:'))throw Error('Refusing external model texture');
    return url;
  });
  const gltf=await new GLTFLoader(manager).parseAsync(glb,'');
  const scene=gltf.scene,bones={},extra=[];
  let mesh,clothes,disposed=false;
  function dispose(){
    if(disposed)return;
    disposed=true;
    clothes?.dispose();
    release(scene,extra);
  }
  try{
    scene.traverse(node=>{
      if(node.isBone)bones[node.name]=node;
      if(node.isSkinnedMesh)mesh=node;
    });
    const open=mesh?.material,closed=await gltf.parser.getDependency('material',1);
    if(!open?.map||!closed?.map||!bones.Head)throw Error('Missing rig');
    extra.push(open,closed);
    signal.throwIfAborted();
    for(const mat of extra){
      // Match the wardrobe's portrait lighting inside a tone-mapped world.
      mat.toneMapped=false;
      mat.map.anisotropy=4;
    }
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.frustumCulled=false;
    const eyes=makeEyeMotion({THREE:T,open,closed},face);
    mesh.material=eyes.material;
    clothes=wardrobeFor(mesh,kit,skin);
    clothes.dress(wardrobe||{});
    return {scene,bones,mesh,face,eyes,clothes,dispose};
  }catch(error){dispose();throw error;}
}
export async function prepare(options,signal){
  const people=[options,...(options.preview?[]:options.participants||[])];
  const [kit,...models]=await Promise.all([loadKit(),...people.map((person,i)=>
    stock(person,i).catch(()=>stock({})))]);
  signal.throwIfAborted();
  const instances=[];
  try{
    for(const [i,person] of people.entries()){
      instances.push(await instantiate(models[i],kit,person.wardrobe,signal));
    }
  }catch(error){instances.forEach(i=>i.dispose());throw error;}
  let next=0;
  const actors=[];
  function add(world,x,z){
    const i=next++;
    const actor=createActor(world,people[i],x,z,instances[i]);
    actors.push(actor);
    return actor;
  }
  async function replace(index,model,current){
    if(!current())return;
    const instance=await instantiate(model,kit,people[index].wardrobe,signal);
    if(!current()){instance.dispose();return;}
    actors[index].userData.replace(instance);
  }
  function personalize(container,source,abort,valid){
    if(options.preview)return;
    const current=()=>valid()&&source?.isOwner();
    if(current()){
      upgrade(container,source,options,{abort,replace:model=>replace(0,model,current)},current);
    }
    // Only use already-authorized public illustrations for visible participants.
    if(!constrained()&&globalThis.Worker&&globalThis.WebAssembly&&(people.length>1||options.remoteOnly)){
      const peerValid=options.peerSession||globalThis.ParallelV9?.session?.();
      if(!peerValid)return;
      const fresh=()=>valid()&&peerValid();
      (async()=>{
        for(let i=options.remoteOnly?0:1;i<people.length&&fresh();i++){
          try{
            const model=await fitParticipant(options.remoteOnly?options.remote:people[i],signal,fresh);
            if(model)await replace(i,model,fresh);
          }catch{ /* Keep the fitted cast if sharing is disabled or the portrait disappears. */ }
        }
      })();
    }
  }
  return {add,personalize,dispose(){
    for(const actor of actors)actor.userData.dispose();
    for(const instance of instances)instance.dispose();
  }};
}
export {clear};
