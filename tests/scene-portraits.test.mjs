import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {readFileSync, readdirSync} from 'node:fs';
import {Group, Vector3} from '../public/vendor/three-r180.js';
import {castName, instantiate} from '../public/portrait3d/scene-kit.js';
import {createActor} from '../public/portrait3d/actor.js';
import '../public/scene-layout.js';

const root=new URL('../public/',import.meta.url);
const read=file=>readFileSync(new URL(file,root));
const kit=JSON.parse(read('portrait3d/garments.json'));
const cast=['long','short','bob','tied','curly','glasses','long-glasses'];
const asset=(name,ext)=>read('portrait3d/cast/'+name+'.'+ext);

test('the public 3D scene uses portraits exclusively, including the initial load',()=>{
  const retired=/\b(?:(?:character|avatar-model|face-surface|hair-surface)\.js|parallel-avatar-v[12]\.glb|ParallelCharacter|ParallelAvatarModel)\b/;
  for(const file of readdirSync(root,{recursive:true})){
    assert.doesNotMatch(file,retired);
    if(/\.(?:html|m?js)$/.test(file)&&!/^vendor\/|^portrait3d\/runtime\//.test(file))
      assert.doesNotMatch(read(file).toString(),retired,file);
  }
  assert.match(read('life-scene.js').toString(),/import\(['"]\.\/portrait3d\/scene-kit\.js['"]\)/);
});

test('cast selection respects hairstyle and glasses, even with partial profiles',()=>{
  for(const hairStyle of ['long','short','bob','tied','curly']){
    assert.equal(castName({appearance:{hairStyle,glasses:'none'}}),hairStyle);
    const expected=['short','curly'].includes(hairStyle)?'glasses':'long-glasses';
    assert.equal(castName({appearance:{hairStyle,glasses:'round'}}),expected);
  }
  assert.equal(castName({appearance:null}),'long');
  const peer={id:'sample',appearance:{hairStyle:'unknown'}};
  assert.ok(cast.includes(castName(peer,1)));
  assert.equal(castName(peer,1),castName(peer,2));
});

test('each public portrait embeds both eye textures and matches the wardrobe and facial rig',()=>{
  assert.equal(kit.names.length,17);
  for(const name of cast){
    const bytes=asset(name,'glb');
    assert.equal(bytes.readUInt32LE(8),bytes.length,name);
    assert.ok(bytes.length<3_000_000,name);
    const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
    assert.deepEqual(gltf.skins[0].joints.map(i=>gltf.nodes[i].name),kit.names,name);
    for(const item of [...gltf.buffers,...gltf.images])assert.equal(item.uri,undefined,name);
    const maps=gltf.materials.slice(0,2).map(m=>gltf.textures[m.pbrMetallicRoughness.baseColorTexture.index].source);
    assert.equal(new Set(maps).size,2,name);
    for(const i of maps)assert.ok(gltf.bufferViews[gltf.images[i].bufferView].byteLength>0,name);
    const {face}=JSON.parse(asset(name,'json'));
    for(const key of ['eye','gap','brow','eyeScale','lipY','lipCurve','half'])
      assert.ok(Number.isFinite(face[key]),name+' '+key);
    assert.ok(face.eye>face.brow&&face.gap>0&&face.half>0&&face.eyeScale>0,name);
  }
});

test('the detailed rig waves, keeps its seated pose and prop on replacement, and rests on the bed',async t=>{
  // Exercise the real GLB loader, substituting only the browser bitmap decoder.
  globalThis.self={URL};
  globalThis.createImageBitmap=async blob=>{assert.ok(blob.size);return {width:1024,height:1024};};
  t.after(()=>{delete globalThis.self;delete globalThis.createImageBitmap;});
  t.mock.method(globalThis,'fetch',async url=>new Response(resolveObjectURL(url)));
  const wardrobe={bottom:'skirt',top:'hoodie'};
  const load=name=>instantiate({...JSON.parse(asset(name,'json')),glb:asset(name,'glb').buffer},
    kit,wardrobe,new AbortController().signal);
  const first=await load('long');
  const actor=createActor(new Group(),{wardrobe},1,2,first),rig=actor.userData;
  t.after(()=>rig.dispose());
  const pos=node=>node.getWorldPosition(new Vector3());
  rig.play('wave');
  rig.animate(0,false,'idle');
  rig.animate(.87,false,'idle');
  assert.ok(Math.abs(pos(rig.hands[0]).y-pos(rig.head).y)<.20);
  rig.animate(3,false,'idle');
  rig.sit();
  const cup=new Group();
  rig.hands[0].add(cup);
  const hand=pos(cup),head=pos(rig.head);
  rig.replace(await load('bob'));
  assert.equal(first.scene.parent,null);
  assert.ok(rig.seated&&cup.parent===rig.hands[0]);
  assert.ok(pos(cup).distanceTo(hand)<.001&&pos(rig.head).distanceTo(head)<.001);
  rig.dress({top:'jacket',bottom:'trousers'});
  assert.ok(rig.seated&&actor.getObjectByName('wear-jacket').visible);
  assert.equal(actor.getObjectByName('wear-skirt').visible,false);
  rig.lie(ParallelSceneLayout.BED);
  assert.ok(pos(rig.head).y>ParallelSceneLayout.BED.surface&&pos(rig.head).y<head.y);
  assert.equal(rig.play('wave'),false);
  rig.stand();
  assert.ok(!rig.lying&&!rig.seated&&pos(rig.head).y>head.y);
});
