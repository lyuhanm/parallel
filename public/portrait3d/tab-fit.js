// One encrypted owner model per browser profile. No raw artwork, key, user ID
// or participant data. The old tab-only format doubles as a storage fallback.
const slot='parallel:tab-fit',schema='portrait-49.1.3',limit=4_200_000,tabTTL=2*60*60*1000;
const utf8=new TextEncoder();
const resetKey='parallel:fit-reset';
function marker(){
  try{return localStorage.getItem(resetKey)||'';}catch{return '';}
}
let generation=0,seen=marker(),revokedEpoch;
export const fitGeneration=()=>generation+':'+marker();
export const ownerAllowed=()=>revokedEpoch===undefined||revokedEpoch!==globalThis.ParallelAuth?.epoch;
const enabled=s=>s?.uid&&ownerAllowed()&&s.isOwner?.()&&globalThis.crypto?.subtle;

// A suspended tab can miss sign-out until the browser restores its page.
function checkReset(){
  const next=marker();
  if(seen===next)return;
  seen=next;
  generation++;
  removeTab();
  const auth=globalThis.ParallelAuth;
  if(!auth?.user?.id)return;
  revokedEpoch=auth.epoch;
  globalThis.ParallelScene?.reset?.({restoreOnBoot:true});
  globalThis.ParallelWardrobePreview?.reset?.({restoreOnBoot:true});
  auth.sync?.().catch(()=>{});
}
globalThis.addEventListener?.('storage',event=>{if(event.key===resetKey||event.key===null)checkReset();});
globalThis.addEventListener?.('pageshow',checkReset);
function removeTab(){
  try{sessionStorage.removeItem(slot);}catch{/* Storage denied. */}
}

// Keep transactions short. Compression and cryptography run outside IDB.
// A blocked or unresponsive store must never hold up the fallback renderer.
function device(mode,action){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('parallel-owner-fit',1);
    let tx,expired=false;
    const fail=()=>{clearTimeout(timer);reject(Error('Model storage unavailable'));};
    const timer=setTimeout(()=>{expired=true;try{tx?.abort();}catch{}fail();},1500);
    open.onupgradeneeded=()=>open.result.createObjectStore('models');
    open.onerror=fail;
    open.onsuccess=()=>{
      const db=open.result;
      try{
        if(expired)return;
        tx=db.transaction('models',mode);
        tx.onabort=fail;
        const request=action(tx.objectStore('models'));
        tx.oncomplete=()=>{clearTimeout(timer);resolve(request?.result);};
      }catch{fail();}
      finally{db.close();}
    };
  });
}
export async function forgetTabFit(){
  generation++;
  removeTab();
  try{localStorage.setItem(resetKey,crypto.randomUUID());seen=marker();}catch{}
  try{await device('readwrite',store=>store.delete('current'));}catch{}
}
function encode(bytes){
  if(bytes.toBase64)return bytes.toBase64();
  let bin='';
  for(let i=0;i<bytes.length;i+=16384)bin+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(bin);
}
function decode(text){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
  const bin=atob(text),out=new Uint8Array(bin.length);
  for(let i=0;i<out.length;i++)out[i]=bin.charCodeAt(i);
  return out;
}
async function keyFor(s){
  // Restoration requires a fresh, authenticated copy of this exact illustration.
  const raw=await crypto.subtle.digest('SHA-256',utf8.encode(JSON.stringify([schema,s.uid,s.image])));
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
async function transform(bytes,codec){
  return new Response(new Blob([bytes]).stream().pipeThrough(codec)).arrayBuffer();
}
function valid({glb,face}){
  if(!(glb instanceof ArrayBuffer)||glb.byteLength<20||glb.byteLength>=3000000)return false;
  const header=new DataView(glb);
  return header.getUint32(0,true)===0x46546c67&&header.getUint32(8,true)===glb.byteLength&&
    Number.isFinite(face?.eye)&&Number.isFinite(face.gap)&&face.gap>0;
}
async function save(record,current){
  if(record.length>=limit||!current())return;
  try{
    await device('readwrite',store=>current()?store.put(record,'current'):undefined);
    if(current())removeTab();
  }catch{
    if(current())sessionStorage.setItem(slot,record);
  }
}
export async function storeTabFit(s,model,current){
  try{
    if(!enabled(s)||!current()||!valid(model))return;
    const revision=fitGeneration();
    const live=()=>current()&&enabled(s)&&revision===fitGeneration();
    const {glb,face,skin,pixel}=model;
    const header=utf8.encode(JSON.stringify({time:Date.now(),reset:marker(),face,skin,pixel})+'\n');
    const data=await new Blob([header,glb]).arrayBuffer();
    const zipped=!!(globalThis.CompressionStream&&globalThis.DecompressionStream);
    const body=zipped?await transform(data,new CompressionStream('gzip')):data;
    if(!live())return;
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(s),body);
    await save((zipped?'z':'b')+encode(iv)+encode(new Uint8Array(bytes)),live);
  }catch{/* Full or disabled storage never prevents rendering. */}
}
async function unpack(s,record,tab){
  if(typeof record!=='string'||record.length>limit||!['z','b'].includes(record[0]))throw Error();
  const iv=decode(record.slice(1,17));
  let bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv},await keyFor(s),decode(record.slice(17)));
  if(record[0]==='z')bytes=await transform(bytes,new DecompressionStream('gzip'));
  const split=new Uint8Array(bytes).indexOf(10);
  if(split<1||split>65536)throw Error();
  const {time,reset='',face,skin,pixel}=JSON.parse(new TextDecoder().decode(bytes.slice(0,split)));
  const model={face,skin,pixel,glb:bytes.slice(split+1)};
  if(reset!==marker()||!valid(model)||!Number.isFinite(time))throw Error();
  if(tab&&(Date.now()<time||Date.now()-time>=tabTTL))throw Error();
  return model;
}
async function restore(s){
  const revision=fitGeneration();
  const live=()=>enabled(s)&&revision===fitGeneration();
  const stored=await device('readonly',store=>store.get('current')).catch(()=>undefined);
  if(!live())return;
  if(stored!==undefined){
    try{
      const model=await unpack(s,stored,false);
      return live()?model:undefined;
    }catch{
      if(!live())return;
      // Another tab may already have written a new fit while we decrypted.
      await device('readwrite',store=>{
        const read=store.get('current');
        read.onsuccess=()=>{if(read.result===stored&&live())store.delete('current');};
      }).catch(()=>{});
    }
  }
  // A failed device write can leave an older record beside a valid tab copy.
  if(!live())return;
  const record=sessionStorage.getItem(slot);
  if(!record)return;
  try{
    const model=await unpack(s,record,true);
    if(!live()||sessionStorage.getItem(slot)!==record)return;
    // Migrate a still-valid record from an older release, if possible.
    void save(record,live).catch(()=>{});
    return model;
  }catch{
    if(live()&&sessionStorage.getItem(slot)===record)removeTab();
  }
}
export function readTabFit(s){
  if(enabled(s))return restore(s).catch(()=>undefined);
}
