/* Original GLB skin, fitted garments and independent skeletons. Same-origin, cached once. */
(function(root){
 let prepared,template,clone;
 async function prepare(buffer){if(template)return;return prepared||(prepared=(async()=>{const module=await import('../../public/vendor/avatar-loader.js');clone=module.clone;const loader=new module.GLTFLoader(),gltf=buffer?await loader.parseAsync(buffer,''):await loader.loadAsync(new URL('./parallel-avatar-v2.glb',import.meta.url).href);template=gltf.scene;})().catch(e=>{prepared=null;throw e;}));}
 function build(T,parent,a,w,skin,shirt,bottom,shoe){
  if(!template)throw Error('Avatar model is not ready');const model=clone(template);parent.add(model);
  const bones={};model.traverse(n=>{if(n.isBone)bones[n.name]=n;if(n.isMesh){n.geometry=n.geometry.clone();const material={Skin:skin,Upper:shirt,Pants:bottom,Shorts:bottom,Sneakers:shoe,Flats:shoe,Boots:shoe}[n.name];n.material=material?.clone()||n.material.clone();n.castShadow=true;n.receiveShadow=true;n.frustumCulled=false;n.visible=n.name==='Skin'||n.name==='Upper'||n.name===({pants:'Pants',trousers:'Pants',jeans:'Pants',shorts:'Shorts'})[w.bottom||'pants']||n.name===({sneakers:'Sneakers',flats:'Flats',boots:'Boots'})[w.shoeStyle||'sneakers'];}});
  model.userData.model='original-skinned-avatar-v2';return {model,bones};
 }
 root.ParallelAvatarModel={prepare,build};
})(globalThis);
