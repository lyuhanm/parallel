// Private, authenticated model transfers only. No IndexedDB, Cache API or
// permanent map of participants. Only overlapping downloads share a request.
const limit=3_070_000,headerLimit=65_536;
const text=new TextDecoder('utf-8',{fatal:true});
const transfers=new Map();
const ownerPath=/^\/api\/avatar\/model\/[a-f0-9]{64}$/;
const peerPath=/^\/api\/community\/model\/[a-z0-9_-]+\/[a-z0-9._-]+(?:%23[a-f0-9]{6})?$/i;

export async function modelPath(bytes){
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return '/api/avatar/model/'+Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
}
function checkGlb(glb){
  if(glb.byteLength<32||glb.byteLength>=3_000_000)return false;
  const view=new DataView(glb);
  const n=view.getUint32(12,true);
  if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||
     view.getUint32(8,true)!==glb.byteLength||view.getUint32(16,true)!==0x4e4f534a||
     n>headerLimit||n+28>=glb.byteLength||view.getUint32(n+24,true)!==0x004e4942||
     view.getUint32(n+20,true)!==glb.byteLength-n-28)return false;
  const doc=JSON.parse(text.decode(new Uint8Array(glb,20,n)),(key,value)=>{
    if(key==='uri'||key==='__proto__'||(key==='extensions'&&JSON.stringify(value)!=='{"KHR_materials_unlit":{}}'))
      throw Error('Unexpected model resource');
    return value;
  });
  return doc.asset?.version==='2.0'&&doc.buffers?.length===1&&
    doc.skins?.length===1&&doc.skins[0].joints?.length===17&&
    doc.images?.length===2&&doc.images.every(i=>i.mimeType==='image/jpeg'&&Number.isInteger(i.bufferView));
}

async function unpack(response){
  if(response.status===404)return null; // Only an explicit miss invites a new upload.
  if(response.status!==200||!/^application\/octet-stream\b/i.test(response.headers.get('Content-Type')||'')||
     Number(response.headers.get('Content-Length'))>limit||!response.body)return;
  // Bound the decoded stream, including responses compressed by the server.
  const reader=response.body.getReader(),chunks=[];
  let size=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>limit){await reader.cancel();return;}
    chunks.push(value);
  }
  const bytes=new Uint8Array(size);
  let at=0;
  for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
  const split=bytes.indexOf(10);
  if(split<1||split>headerLimit)return;
  const {face,skin,pixel}=JSON.parse(text.decode(bytes.subarray(0,split)));
  if(!Number.isFinite(face?.eye)||!Number.isFinite(face.gap)||face.gap<=0||
     !/^#[a-f0-9]{6}$/i.test(skin)||typeof pixel?.style!=='string')return;
  const glb=bytes.buffer.slice(split+1);
  if(checkGlb(glb))return {face,skin,pixel,glb};
}
function options(subject,signal){
  return {cache:'no-store',credentials:'same-origin',mode:'same-origin',redirect:'error',signal,
    headers:{'X-Parallel-Subject':subject,'X-Parallel-Request':'1'}};
}
export function download(path,session,signal,current){
  if(signal.aborted||!current()||!session?.uid)return;
  if(!ownerPath.test(path)&&(!peerPath.test(path)||path.split('/').some(p=>p==='.'||p==='..')))return;
  const key=JSON.stringify([session.uid,session.epoch,path]);
  let task=transfers.get(key);
  if(!task){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    task={controller,users:0};
    transfers.set(key,task);
    task.result=fetch(path,options(session.uid,controller.signal)).then(unpack)
      .catch(()=>undefined).finally(()=>{
        clearTimeout(timer);
        if(transfers.get(key)===task)transfers.delete(key);
      });
  }
  task.users++;
  return new Promise(resolve=>{
    let finished=false;
    const finish=model=>{
      if(finished)return;
      finished=true;
      signal.removeEventListener('abort',cancel);
      task.users--;
      if(!task.users&&transfers.get(key)===task){
        transfers.delete(key);
        task.controller.abort();
      }
      resolve(!signal.aborted&&!task.controller.signal.aborted&&current()?model:undefined);
    };
    const cancel=()=>finish();
    signal.addEventListener('abort',cancel,{once:true});
    task.result.then(finish);
  });
}
export async function upload(path,session,signal,current,{face,skin,pixel,glb}){
  if(signal.aborted||!ownerPath.test(path)||!current()||!session.uid||!pixel||!checkGlb(glb))return false;
  const body=new Blob([JSON.stringify({face,skin,pixel})+'\n',glb],{type:'application/octet-stream'});
  if(body.size>limit)return false;
  const controller=new AbortController();
  const cancel=()=>controller.abort(),timer=setTimeout(cancel,20000);
  signal.addEventListener('abort',cancel,{once:true});
  try{
    const result=await fetch(path,{...options(session.uid,controller.signal),method:'PUT',body});
    return !controller.signal.aborted&&current()&&[201,204].includes(result.status);
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',cancel);
  }
}
