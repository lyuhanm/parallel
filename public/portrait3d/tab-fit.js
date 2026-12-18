// One short-lived, encrypted restore point for this tab. No account id,
// original illustration, decryption key or other person's model is stored.
const slot='parallel:tab-fit',schema='portrait-49.1.3',limit=4_200_000,ttl=2*60*60*1000;
const utf8=new TextEncoder();
const enabled=s=>s?.uid&&s.isOwner?.()&&globalThis.crypto?.subtle;
export function forgetTabFit(){
  try{sessionStorage.removeItem(slot);}catch{/* Storage denied. */}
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
export async function storeTabFit(s,model,current){
  try{
    if(!enabled(s)||!current()||!valid(model))return;
    const {glb,face,skin,pixel}=model;
    const header=utf8.encode(JSON.stringify({time:Date.now(),face,skin,pixel})+'\n');
    const data=await new Blob([header,glb]).arrayBuffer();
    const zipped=!!(globalThis.CompressionStream&&globalThis.DecompressionStream);
    const body=zipped?await transform(data,new CompressionStream('gzip')):data;
    if(!current()||!enabled(s))return;
    const iv=crypto.getRandomValues(new Uint8Array(12));
    const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(s),body);
    if(!current()||!enabled(s))return;
    const record=(zipped?'z':'b')+encode(iv)+encode(new Uint8Array(bytes));
    if(record.length<limit)sessionStorage.setItem(slot,record);
  }catch{/* Full or disabled storage never prevents rendering. */}
}
// No promise on a miss. Cold loads can start fitting immediately.
export function readTabFit(s){
  try{
    if(!enabled(s))return;
    const record=sessionStorage.getItem(slot);
    if(!record)return;
    return (async()=>{
      if(record.length>limit||!['z','b'].includes(record[0]))throw Error();
      const iv=decode(record.slice(1,17));
      let bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv},await keyFor(s),decode(record.slice(17)));
      if(record[0]==='z')bytes=await transform(bytes,new DecompressionStream('gzip'));
      const split=new Uint8Array(bytes).indexOf(10);
      if(split<1||split>65536)throw Error();
      const {time,face,skin,pixel}=JSON.parse(new TextDecoder().decode(bytes.slice(0,split)));
      const model={face,skin,pixel,glb:bytes.slice(split+1)};
      if(!valid(model)||!Number.isFinite(time)||Date.now()<time||Date.now()-time>=ttl)throw Error();
      if(enabled(s)&&sessionStorage.getItem(slot)===record)return model;
    })().catch(()=>{
      try{if(sessionStorage.getItem(slot)===record)forgetTabFit();}catch{}
    });
  }catch{}
}
