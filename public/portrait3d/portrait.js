// Only one identity and illustration can occupy this page's in-memory cache.
// Never store generated models or user artwork in the service worker/IndexedDB.
let active;
const abortError=()=>new DOMException('Preview closed','AbortError');

function sourceBytes(image) {
  if (typeof image!=='string' || image.length>2_000_000 ||
      !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(image)) throw Error('No illustration');
  return Uint8Array.from(atob(image.slice(image.indexOf(',')+1)),c=>c.charCodeAt(0));
}

function request(bytes,signal,onStage) {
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
    worker.postMessage(bytes,[bytes.buffer]);
  });
}

export function clear(){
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

function acquire(source,listener,signal) {
  if(signal.aborted)throw abortError();
  if(!reuse(source)){
    clear();
    const bytes=sourceBytes(source.image);
    const job={uid:source.uid,epoch:source.epoch,image:source.image,
      controller:new AbortController(),listeners:new Set(),fitting:false};
    active=job;
    job.promise=request(bytes,job.controller.signal,()=>{
      job.fitting=true;
      for(const f of job.listeners)f();
    }).then(model=>{job.ready=true;return model;}).catch(error=>{
      if(active===job)clear();
      throw error;
    });
  }
  const job=active;
  clearTimeout(job.timeout);
  job.listeners.add(listener);
  if(job.fitting)listener();
  const detach=()=>{
    job.listeners.delete(listener);
    // Coalesce back-to-back form input and page/modal remounts.
    if(active===job && !job.listeners.size)job.timeout=setTimeout(()=>{
      if(active===job&&!job.listeners.size)clear();
    },job.ready?300_000:1000);
  };
  signal.addEventListener('abort',detach,{once:true});
  return job.promise;
}

// Keep the normal scene visible until both the fitting and WebGL loader succeed.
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
  node.append(prompt);
  async function start() {
    if(!current()||prompt.disabled)return;
    prompt.disabled=true;
    prompt.textContent=label('正在准备精细 3D…','Preparing detailed 3D…');
    try{
      const model=await acquire(source,()=>{
        if(current())prompt.textContent=label('正在生成分身…','Fitting your avatar…');
      },signal);
      if(!current())return;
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
    }catch(error){
      if(!current()||error.name==='AbortError')return;
      prompt.disabled=false;
      prompt.textContent=label('使用基础形象 · 重试精细 3D','Basic avatar · Retry detailed 3D');
    }
  }
  prompt.onclick=start;
  const link=navigator.connection;
  // Do not automatically start a large download on a metered or constrained device.
  if(!reuse(source)&&(link?.saveData || link?.type==='cellular'||['slow-2g','2g','3g'].includes(link?.effectiveType) ||
      navigator.deviceMemory<=4 || /iPhone|iPad|Android/i.test(navigator.userAgent))){
    prompt.textContent=label('加载精细 3D · 约 30 MB','Load detailed 3D · ~30 MB');
  }else start();
}
