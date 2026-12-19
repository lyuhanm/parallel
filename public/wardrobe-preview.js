/* Each visible wardrobe owns its camera and cancellable renderer. No global modal lookup. */
(function(root){
 'use strict';
 const records=new WeakMap(),modes=new Set(['face','full','upper','lower','shoes']);
 function sync(node,record){
  node.dataset.previewCamera=record.mode;
  node.closest('[data-wardrobe-stage]')?.querySelectorAll('[data-nine="outfitCamera"]').forEach(button=>{
   button.setAttribute('aria-pressed',String(button.dataset.mode===record.mode));
  });
 }
 function camera(node,mode){
  if(!node||!node.isConnected||node.closest('[hidden]')||!modes.has(mode))return false;
  let record=records.get(node);if(!record){record={mode};records.set(node,record);}
  record.mode=mode;sync(node,record);record.handle?.camera(mode);return true;
 }
 function select(button){return camera(button.closest('[data-wardrobe-stage]')?.querySelector('.v9-outfit-preview'),button.dataset.mode);}
 let enhancer,resetting;
 const owners=new Set();
 function reset({restoreOnBoot=false}={}){
  for(const node of owners)dispose(node);
  if(restoreOnBoot)return enhancer?.clear({restoreOnBoot});
  // Signing out can precede the first view of the wardrobe or any 3D scene.
  if(resetting)return resetting;
  resetting=(enhancer?enhancer.clear():import('./portrait3d/portrait.js').then(module=>module.clear()))
    .catch(()=>{}).finally(()=>{resetting=undefined;});
  return resetting;
 }
 async function mount(node,options,mode,portrait){
  if(!node?.isConnected||node.closest('[hidden]'))return;
  const previous=records.get(node);
  if(previous?.detailed&&portrait&&previous.portrait?.image===portrait.image&&
     previous.portrait.uid===portrait.uid&&previous.portrait.epoch===portrait.epoch&&portrait.isOwner()){
   previous.handle.dress(options.wardrobe);
   camera(node,modes.has(mode)?mode:previous.mode);
   return;
  }
  previous?.abort?.abort();previous?.handle?.dispose();
  owners.delete(node);delete node.dataset.portrait;
  if(portrait)owners.add(node);
  const record={portrait,mode:modes.has(mode)?mode:previous?.mode||'full',abort:new AbortController()};records.set(node,record);
  node.dataset.previewState='loading';node.setAttribute('aria-busy','true');sync(node,record);
  const {signal}=record.abort;
  const current=()=>!signal.aborted&&records.get(node)===record&&node.isConnected&&
    !node.closest('[hidden]')&&(!portrait||portrait.isOwner());
  const ready=()=>{node.dataset.previewState='ready';node.setAttribute('aria-busy','false');};
  try{
   if(portrait&&current()){
    try{
     if(resetting)await resetting;
     enhancer=await import('./portrait3d/portrait.js');
     if(!current())return;
     const model=await enhancer.readyOwner(portrait,signal);
     record.checked=true;
     if(!current())return;
     if(model){
      await enhancer.showWardrobe(node,model,portrait,options,record,current);
      if(current())ready();
      return;
     }
    }catch{/* An unavailable viewer must leave the catalogue usable. */}
   }
   if(!current())return;
   const handle=await root.ParallelScene.mount(node,{...options,signal});
   if(!current()){handle.dispose();return;}
   record.handle=handle;handle.camera(record.mode);ready();
   if(portrait&&enhancer&&node.querySelector('canvas')){
    enhancer.upgrade(node,portrait,options,record,current);
   }
  }catch(error){
   if(records.get(node)===record&&!record.abort.signal.aborted){node.dataset.previewState='error';node.setAttribute('aria-busy','false');throw error;}
  }
 }
 function dispose(node){owners.delete(node);delete node.dataset.portrait;const record=records.get(node);record?.abort?.abort();record?.handle?.dispose();records.delete(node);node.dataset.previewState='disposed';node.setAttribute('aria-busy','false');delete node.dataset.rendered;node.replaceChildren();}
 function disposeWithin(container){container?.querySelectorAll('.v9-outfit-preview').forEach(dispose);}
 root.ParallelWardrobePreview={mount,camera,select,disposeWithin,reset};
})(globalThis);
