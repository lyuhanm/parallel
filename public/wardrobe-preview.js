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
 async function mount(node,options,mode){
  if(!node?.isConnected||node.closest('[hidden]'))return;
  const previous=records.get(node);previous?.abort?.abort();previous?.handle?.dispose();
  const record={mode:modes.has(mode)?mode:previous?.mode||'full',abort:new AbortController()};records.set(node,record);
  node.dataset.previewState='loading';node.setAttribute('aria-busy','true');sync(node,record);
  try{
   const handle=await root.ParallelScene.mount(node,{...options,signal:record.abort.signal});
   if(record.abort.signal.aborted||records.get(node)!==record||!node.isConnected||node.closest('[hidden]')){handle.dispose();return;}
   record.handle=handle;handle.camera(record.mode);node.dataset.previewState='ready';node.setAttribute('aria-busy','false');
  }catch(error){
   if(records.get(node)===record&&!record.abort.signal.aborted){node.dataset.previewState='error';node.setAttribute('aria-busy','false');throw error;}
  }
 }
 function dispose(node){const record=records.get(node);record?.abort?.abort();record?.handle?.dispose();records.delete(node);node.dataset.previewState='disposed';node.setAttribute('aria-busy','false');delete node.dataset.rendered;node.replaceChildren();}
 function disposeWithin(container){container?.querySelectorAll('.v9-outfit-preview').forEach(dispose);}
 root.ParallelWardrobePreview={mount,camera,select,disposeWithin};
})(globalThis);
