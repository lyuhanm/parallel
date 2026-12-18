import {readTabFit,storeTabFit,forgetTabFit} from './tab-fit.js';
// Only one identity and illustration can occupy this page's in-memory cache.
// Never store generated models or user artwork in the service worker/IndexedDB.
let active;
const abortError=()=>new DOMException('Preview closed','AbortError');

function sourceBytes(image) {
  if (typeof image!=='string' || image.length>2_000_000 ||
      !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(image)) throw Error('No illustration');
  return Uint8Array.from(atob(image.slice(image.indexOf(',')+1)),c=>c.charCodeAt(0));
}

// Never allocate multiple Python heaps at once, even in a group scene.
let running;
const waiting=new Set();
function pump(){
  if(running)return;
  for(const job of waiting){
    waiting.delete(job);
    const {signal,bytes,onStage,resolve,reject}=job;
    signal.removeEventListener('abort',job.remove);
    if(signal.aborted){reject(abortError());continue;}
    running=job;
    function done(){
      signal.removeEventListener('abort',done);
      if(running!==job)return;
      running=undefined;
      pump();
    }
    // runWorker registers its termination listener first. An aborted worker
    // releases its slot immediately, even if its promise is still settling.
    const work=runWorker(bytes,signal,onStage);
    signal.addEventListener('abort',done,{once:true});
    work.then(resolve,reject).then(done);
    return;
  }
}
function request(bytes,signal,onStage){
  if(signal.aborted)return Promise.reject(abortError());
  return new Promise((resolve,reject)=>{
    const job={bytes,signal,onStage,resolve,reject,remove(){
      waiting.delete(job);
      reject(abortError());
    }};
    signal.addEventListener('abort',job.remove,{once:true});
    waiting.add(job);
    pump();
  });
}
function runWorker(bytes,signal,onStage) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./fit-worker.js',import.meta.url),{type:'module'});
    const fail=()=>finish(Error('3D unavailable'));
    const timer=setTimeout(fail,100_000);
    function cancel(){finish(abortError());}
    function finish(error,model){
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
      worker.terminate();
      if(error)reject(error);else resolve(model);
    }
    signal.addEventListener('abort',cancel,{once:true});
    worker.onerror=e=>{e.preventDefault();fail();};
    worker.onmessageerror=fail;
    worker.onmessage=({data})=>{
      if(data?.stage==='ready')finish(null,data);
      else if(data?.stage==='fitting')onStage();
      else fail();
    };
    try{worker.postMessage(bytes,[bytes.buffer]);}catch{fail();}
  });
}

export function clear({restoreOnBoot=false}={}){
  if(!restoreOnBoot)forgetTabFit();
  discard();
}
function discard(){
  const job=active;
  active=undefined;
  if(job){
    clearTimeout(job.timeout);
    job.controller.abort();
    job.listeners.clear();
  }
}

function reuse({uid,epoch,image}) {
  return active && active.uid===uid && active.epoch===epoch && active.image===image;
}

function acquire(source,listener,signal,restored) {
  if(signal.aborted)throw abortError();
  if(!reuse(source)){
    discard();
    const bytes=restored?null:sourceBytes(source.image);
    const job={uid:source.uid,epoch:source.epoch,image:source.image,
      controller:new AbortController(),listeners:new Set(),fitting:false};
    active=job;
    const fit=()=>{
      job.controller.signal.throwIfAborted();
      return request(bytes,job.controller.signal,()=>{
        job.fitting=true;
        for(const f of job.listeners)f();
      }).then(model=>{
        void storeTabFit(source,model,()=>active===job&&!job.controller.signal.aborted);
        return model;
      });
    };
    const saved=restored||readTabFit(source);
    job.promise=(saved?Promise.resolve(saved).then(model=>model||fit()):fit())
      .then(model=>{job.ready=true;job.fitting=false;return model;}).catch(error=>{
        if(active===job)discard();
        throw error;
      });
  }
  const job=active;
  clearTimeout(job.timeout);
  job.listeners.add(listener);
  if(job.fitting&&!job.ready)listener();
  const detach=()=>{
    job.listeners.delete(listener);
    // Coalesce back-to-back form input and page/modal remounts.
    if(active===job && !job.listeners.size)job.timeout=setTimeout(()=>{
      if(active===job&&!job.listeners.size)discard();
    },job.ready?300_000:1000);
  };
  signal.addEventListener('abort',detach,{once:true});
  return job.promise;
}

// Reopen a warm scene with the right model in the first frame. Never wait
// for a cold worker here, so the detailed catalogue fallback remains usable.
export async function readyOwner(source,signal){
  if(!source?.isOwner?.()||signal.aborted)return;
  if(reuse(source))return active.ready?acquire(source,()=>{},signal):undefined;
  const saved=await readTabFit(source);
  if(!saved||!source.isOwner()||signal.aborted)return;
  return acquire(source,()=>{},signal,saved);
}

// Show the detailed stock cast until the personalized model has loaded.
export function upgrade(node,source,options,record,current) {
  const {signal}=record.abort;
  if(!current()||!globalThis.Worker||!globalThis.WebAssembly)return;
  const en=options.language==='en';
  const label=(zh,english)=>en?english:zh;
  const prompt=document.createElement('button');
  prompt.type='button';
  prompt.className='portrait-fit';
  prompt.setAttribute('data-locale-fixed','');
  prompt.setAttribute('aria-live','polite');
  // Hide short cache reads and background refreshes. A real error still
  // offers a retry, even if it occurs before the progress notice appears.
  prompt.hidden=true;
  node.append(prompt);
  let delay;
  signal.addEventListener('abort',()=>clearTimeout(delay),{once:true});
  async function start() {
    if(!current()||prompt.disabled)return;
    prompt.disabled=true;
    delay=setTimeout(()=>{if(current())prompt.hidden=false;},850);
    prompt.textContent=label('正在准备精细 3D…','Preparing detailed 3D…');
    try{
      const model=await acquire(source,()=>{
        if(current())prompt.textContent=label('正在加载 3D 形象…','Fitting your 3D avatar…');
      },signal);
      if(!current())return;
      if(record.replace){
        await record.replace(model);
        if(current()){
          prompt.remove();node.dataset.portrait='strands';
          globalThis.ParallelPixelMap?.rememberOwner?.(source,model.pixel);
        }
        return;
      }
      const viewer=await import('./viewer.js');
      if(!current())return;
      const canvas=document.createElement('canvas');
      canvas.tabIndex=0;
      canvas.setAttribute('aria-label',label('3D 分身，左右拖动或按方向键旋转','3D avatar. Drag or use the arrow keys to rotate.'));
      const next=await viewer.mount(canvas,{...model,wardrobe:options.wardrobe,mode:record.mode,signal});
      if(!current()){next.dispose();return;}
      next.camera(record.mode);
      record.handle.dispose();
      record.handle=next;
      record.detailed=true;
      node.replaceChildren(canvas);
      node.dataset.portrait='strands';
      globalThis.ParallelPixelMap?.rememberOwner?.(source,model.pixel);
    }catch(error){
      if(!current()||error.name==='AbortError')return;
      prompt.disabled=false;prompt.hidden=false;
      prompt.textContent=label('重新加载 3D 形象','Retry 3D avatar');
    }finally{clearTimeout(delay);}
  }
  prompt.onclick=start;
  start();
}

// Fetch once per open card. Only the current session may use the artwork.
// Bind the optional shared result to its exact owner and version.
export async function participantArt(person,signal,current){
  const url=person?.image;
  if(signal.aborted||!current()||!person?.id||typeof url!=='string'||
    url.split('/').some(part=>part==='.'||part==='..')||
    !url.startsWith('/api/community/portrait/'+encodeURIComponent(person.id)+'/')||
    !/^\/api\/community\/portrait\/[a-z0-9_-]+\/[a-z0-9._-]+(?:%23[a-f0-9]{6})?$/i.test(url))return;
  const res=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal});
  if(signal.aborted||!res.ok||!current()||!/^image\/(webp|jpeg|png)\b/i.test(res.headers.get('Content-Type')||'')||
    Number(res.headers.get('Content-Length'))>1500000)return;
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(signal.aborted||!current()||!bytes.length||bytes.length>1500000)return;
  return {id:person.id,url,blob:new Blob([bytes],{type:res.headers.get('Content-Type').split(';')[0]})};
}

export async function fitParticipant(person,signal,current,shared){
  const art=await (shared||participantArt(person,signal,current));
  if(!art||signal.aborted||!current()||art.id!==person?.id||art.url!==person.image)return;
  const bytes=new Uint8Array(await art.blob.arrayBuffer());
  if(signal.aborted||!current())return;
  return request(bytes,signal,()=>{});
}
