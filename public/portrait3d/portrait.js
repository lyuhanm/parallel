import {readTabFit,storeTabFit,forgetTabFit,fitGeneration,ownerAllowed} from './tab-fit.js';
// Only one identity and illustration can occupy this page's in-memory cache.
// Local storage remains owner-only. Cloud transfer requires opt-in.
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
    if(job.current&&!job.current()){resolve();continue;}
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
function request(bytes,signal,onStage,current){
  if(signal.aborted)return Promise.reject(abortError());
  return new Promise((resolve,reject)=>{
    const job={bytes,signal,onStage,current,resolve,reject,remove(){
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
  discard();
  if(!restoreOnBoot)return forgetTabFit();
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
  return active && active.revision===fitGeneration() && active.uid===uid && active.epoch===epoch && active.image===image;
}

function cloudAllowed(source){
  const status=source.cloud?.();
  return status?.cloud3dAvailable===true&&status.cloud3d===true&&ownerAllowed()&&source.isOwner();
}
function canSync(source,job){
  return active===job&&job.revision===fitGeneration()&&!job.controller.signal.aborted&&cloudAllowed(source);
}
function syncOwner(source,job,model){
  if(!canSync(source,job)||job.uploading||job.synced)return;
  if(job.probed?!job.missing:source.cloud()?.cloud3dReady)return;
  job.uploading=true;
  // A failed upload cannot delay rendering or invalidate the local model.
  import('./cloud-fit.js').then(async cloud=>{
    if(!canSync(source,job))return;
    const path=job.path||await cloud.modelPath(sourceBytes(source.image));
    job.synced=await cloud.upload(path,source,job.controller.signal,()=>canSync(source,job),model);
  }).catch(()=>{}).finally(()=>{job.uploading=false;});
}
async function cloudOrFit(source,job,bytes,fit){
  job.probed=true;
  try{
    const cloud=await import('./cloud-fit.js');
    job.path=await cloud.modelPath(bytes);
    const model=await cloud.download(job.path,source,job.controller.signal,()=>canSync(source,job));
    job.missing=model===null;
    if(model&&canSync(source,job)){
      job.synced=true;
      void storeTabFit(source,model,()=>canSync(source,job));
      return model;
    }
  }catch{/* A cloud miss leaves on-device fitting available. */}
  if(!source.isOwner()||!ownerAllowed()||job.revision!==fitGeneration())throw abortError();
  return fit();
}

function acquire(source,listener,signal,restored) {
  if(signal.aborted)throw abortError();
  if(!reuse(source)){
    discard();
    const bytes=restored?null:sourceBytes(source.image);
    const job={uid:source.uid,epoch:source.epoch,image:source.image,revision:fitGeneration(),
      controller:new AbortController(),listeners:new Set(),fitting:false};
    active=job;
    const localFit=()=>{
      job.controller.signal.throwIfAborted();
      return request(bytes,job.controller.signal,()=>{
        job.fitting=true;
        for(const f of job.listeners)f();
      }).then(model=>{
        void storeTabFit(source,model,()=>active===job&&job.revision===fitGeneration());
        return model;
      });
    };
    const fit=()=>cloudAllowed(source)?cloudOrFit(source,job,bytes,localFit):localFit();
    // null means the first-frame probe already missed.
    const saved=restored===undefined?readTabFit(source):restored;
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
    // Finish an in-flight owner fit even when the user briefly switches views.
    if(active===job && !job.listeners.size)job.timeout=setTimeout(()=>{
      if(active===job&&!job.listeners.size)discard();
    },300_000);
  };
  signal.addEventListener('abort',detach,{once:true});
  return job.promise.then(model=>{syncOwner(source,job,model);return model;});
}

// Reopen a warm scene with the right model in the first frame. Never wait
// for a cold worker here, so the detailed catalogue fallback remains usable.
export async function readyOwner(source,signal){
  if(!ownerAllowed()||!source?.isOwner?.()||signal.aborted)return;
  if(reuse(source))return active.ready?acquire(source,()=>{},signal):undefined;
  if(active)discard();
  const revision=fitGeneration();
  const saved=await readTabFit(source);
  if(!saved||!source.isOwner()||signal.aborted||revision!==fitGeneration())return;
  return acquire(source,()=>{},signal,saved);
}

// A warm wardrobe mounts directly into an empty stage. A cold one swaps
// the already usable catalogue scene only after the new renderer is ready.
export async function showWardrobe(node,model,source,options,record,current){
  const {signal}=record.abort;
  const label=(zh,en)=>options.language==='en'?en:zh;
  const viewer=await import('./viewer.js');
  if(!current())return;
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',label('3D 分身，左右拖动或按方向键旋转','3D avatar. Drag or use the arrow keys to rotate.'));
  const next=await viewer.mount(canvas,{...model,wardrobe:options.wardrobe,mode:record.mode,signal});
  if(!current()){next.dispose();return;}
  next.camera(record.mode);
  record.handle?.dispose();
  record.handle=next;
  record.detailed=true;
  node.replaceChildren(canvas);
  node.dataset.model=node.dataset.portrait='strands';
  globalThis.ParallelPixelMap?.rememberOwner?.(source,model.pixel);
}

// Show the detailed stock cast until the personalized model has loaded.
export function upgrade(node,source,options,record,current) {
  const {signal}=record.abort;
  if(!current()||!ownerAllowed()||(!cloudAllowed(source)&&(!globalThis.Worker||!globalThis.WebAssembly)))return;
  const en=options.language==='en';
  const label=(zh,english)=>en?english:zh;
  const prompt=document.createElement('button');
  prompt.type='button';
  prompt.className='portrait-fit';
  prompt.setAttribute('data-locale-fixed','');
  prompt.setAttribute('aria-live','polite');
  // The current character stays interactive. Only a failed fit needs a button.
  prompt.hidden=true;
  node.append(prompt);
  async function start() {
    if(!current()||!ownerAllowed()||prompt.disabled)return;
    prompt.disabled=true;
    prompt.hidden=true;
    prompt.textContent=label('正在准备精细 3D…','Preparing detailed 3D…');
    try{
      const model=await acquire(source,()=>{
        if(current())prompt.textContent=label('正在加载 3D 形象…','Fitting your 3D avatar…');
      },signal,record.checked?null:undefined);
      if(!current())return;
      if(record.replace){
        await record.replace(model);
        if(current()){
          prompt.remove();node.dataset.portrait='strands';
          globalThis.ParallelPixelMap?.rememberOwner?.(source,model.pixel);
        }
        return;
      }
      await showWardrobe(node,model,source,options,record,current);
    }catch(error){
      if(!current()||error.name==='AbortError')return;
      prompt.disabled=false;prompt.hidden=false;
      prompt.textContent=label('重新加载 3D 形象','Retry 3D avatar');
    }
  }
  prompt.onclick=start;
  start();
}

// Fetch once per open card. Only the current session may use the artwork.
// Bind the optional shared result to its exact owner and version.
function participantPath(person,signal,current){
  const url=person?.image;
  if(signal.aborted||!current()||!person?.id||typeof url!=='string'||
    url.split('/').some(part=>part==='.'||part==='..')||
    !url.startsWith('/api/community/portrait/'+encodeURIComponent(person.id)+'/')||
    !/^\/api\/community\/portrait\/[a-z0-9_-]+\/[a-z0-9._-]+(?:%23[a-f0-9]{6})?$/i.test(url))return;
  return url;
}
export async function participantArt(person,signal,current){
  const url=participantPath(person,signal,current);
  if(!url)return;
  const id=person.id;
  const valid=()=>!signal.aborted&&current()&&person.id===id&&person.image===url;
  const res=await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error',signal});
  if(!valid()||!res.ok||!/^image\/(webp|jpeg|png)\b/i.test(res.headers.get('Content-Type')||'')||
    Number(res.headers.get('Content-Length'))>1500000)return;
  const bytes=new Uint8Array(await res.arrayBuffer());
  if(!valid()||!bytes.length||bytes.length>1500000)return;
  return {id,url,blob:new Blob([bytes],{type:res.headers.get('Content-Type').split(';')[0]})};
}

export async function fitParticipant(person,signal,current,shared){
  const url=participantPath(person,signal,current);
  if(!url)return;
  const id=person.id;
  const session=globalThis.ParallelV9?.cloudSession?.();
  const valid=()=>{
    if(signal.aborted||!current()||person.id!==id||person.image!==url)return false;
    if(!session)return true;
    const now=globalThis.ParallelV9?.cloudSession?.();
    return now?.uid===session.uid&&now?.epoch===session.epoch;
  };
  if(session){
    try{
      const cloud=await import('./cloud-fit.js');
      const model=await cloud.download(url.replace('/portrait/','/model/'),session,signal,valid);
      if(model&&valid())return model;
    }catch{/* The regular portrait route enforces its own visibility check. */}
  }
  // A ready cloud model needs neither the local worker nor WebAssembly.
  if(!valid()||!globalThis.Worker||!globalThis.WebAssembly)return;
  const art=await (shared||participantArt(person,signal,valid));
  if(!art||!valid()||art.id!==id||art.url!==url)return;
  const bytes=new Uint8Array(await art.blob.arrayBuffer());
  if(!valid())return;
  const model=await request(bytes,signal,()=>{},valid);
  if(valid())return model;
}
