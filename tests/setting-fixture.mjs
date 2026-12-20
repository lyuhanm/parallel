import * as T from '../public/vendor/three-r180.js';
import {build} from './prop-fixture.mjs';
import '../public/activity-scene.js';
import '../public/scene-layout.js';
import '../public/environment.js';

const L=globalThis.ParallelSceneLayout;
export async function room(t,key,count=1,proportions=[]){
  const {world,h,actors}=await build(t,'idle',proportions);
  const gradient=()=>({addColorStop(){}});
  const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
  document.createElement=()=>({getContext:()=>ctx});
  const obstacles=[];
  h.sphere=(r,...args)=>h.mesh(new T.SphereGeometry(r,8,6),...args);
  h.solid=(x,z,width,depth)=>obstacles.push({x,z,width,depth});
  const activity=ParallelActivityScene.resolve({key});
  const set=ParallelEnvironment.build(T,world,h,{...activity,participants:Array(count-1).fill({})});
  world.updateMatrixWorld(true);
  const seats=Array.from({length:count},(_,i)=>L.activitySlot(i,count,activity.environment,activity.motion));
  return {world,obstacles,seats,h,actors,set,activity};
}
