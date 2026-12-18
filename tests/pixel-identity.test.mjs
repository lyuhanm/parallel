import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {look} from '../public/campus-pixel/map.js';
import {castName} from '../public/portrait3d/identity.js';

const read=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');

test('stock map hair, complexion and lenses correspond to all seven 3D illustrations',()=>{
  for(const [hairStyle,glasses,key,style,frame] of [
    ['long',false,'long','waves'],['bob',false,'bob','bob'],
    ['short',false,'short','parted'],['tied',false,'tied','low_pony'],
    ['curly',false,'curly','coils'],['short',true,'glasses','parted','square'],
    ['long',true,'long-glasses','waves','round']
  ]){
    const appearance={hairStyle,glasses};
    assert.equal(castName({appearance}),key);
    const meta=JSON.parse(read('portrait3d/cast/'+key+'.json'));
    const sprite=look(appearance,{},'stock');
    assert.equal(sprite.style,style);
    assert.equal(sprite.hair,meta.hair);
    assert.equal(sprite.skin,meta.skin);
    assert.equal(sprite.glasses,meta.face.glasses);
    if(frame)assert.equal(sprite.adorn.glasses,frame);
  }
});
test('the fitted face overrides older profile guesses but the current outfit remains live',()=>{
  const pixel={style:'fade',frames:'tinted',skin:'#c09b84',hair:'#402e1c',eyes:'#654321',
    eyeSize:-1,spacing:1,face:2,part:1,nose:1,mouth:-1};
  const old={hairStyle:'long',glasses:false,skinColor:'#eeeaaa'};
  const w={top:'jacket',color:'#337788',proportion:'petite'};
  const after=look(old,w,pixel);
  assert.equal(after.style,'fade');
  assert.ok(after.glasses);assert.equal(after.adorn.glasses,'tinted');
  assert.equal(after.shirt,w.color);assert.equal(after.adorn.build,-1);
  assert.equal(after.skin,pixel.skin);assert.equal(after.hair,pixel.hair);assert.equal(after.eyes,pixel.eyes);
  assert.equal(after.adorn.eyes,-1);assert.equal(after.adorn.spacing,1);
  assert.equal(after.adorn.nose,1);assert.equal(after.adorn.part,1);assert.equal(after.adorn.mouth,-1);
  const cat=look({...old,glasses:true},w,{style:'cat',frames:'none'});
  assert.equal(cat.style,'cat');assert.ok(!cat.glasses);
  assert.equal(look({glasses:'square'}).glasses,true);
  assert.equal(look({glasses:'none'}).glasses,false);
  assert.equal(look(old,w).style,'straight');
});
test('stale fits are ignored when the owner changes images or participants lose visibility',()=>{
  const code=read('campus-pixel/index.js');
  const ctx={session:null,v9Me:()=>'owner',backend:{authenticated:true},
    state:{profile:{animeAvatar:'art'}},world:()=>[{id:'peer',image:'allowed'}]};
  vm.runInNewContext(code.slice(code.indexOf('let ownerFit;'),code.indexOf(' function ready()'))+
    ';this.traits=()=>selfStyle()[2];this.peers=peerFits;',ctx);
  let fresh=true;
  ctx.rememberOwner({uid:'owner',isOwner:()=>fresh},{style:'sweep'});
  assert.equal(ctx.traits().style,'sweep');
  ctx.rememberOwner({uid:'other',isOwner:()=>true},{style:'wrong'});
  assert.equal(ctx.traits().style,'sweep');
  fresh=false;
  assert.equal(ctx.traits(),undefined);
  ctx.rememberPeer({id:'peer',image:'different'},{style:'wrong'});
  ctx.rememberPeer({id:'stranger',image:'allowed'},{style:'wrong'});
  assert.equal(ctx.peers.size,0);
  ctx.rememberPeer({id:'peer',image:'allowed'},{style:'buzz'});
  assert.equal(ctx.peers.get('peer').pixel.style,'buzz');
});

test('sample walkers share their cast in map and portrait views and never interpolate external artwork',async()=>{
  const {walkerAppearance,stockTraits}=await import('../public/portrait3d/identity.js');
  const {samplePortrait}=await import('../public/portrait3d/sample-art.js');
  const art=new Set();
  for(let i=0;i<14;i++){
    const appearance=walkerAppearance(i);
    const wardrobe={top:'hoodie',color:'#447799'};
    const sprite=look(appearance,wardrobe,'stock');
    assert.equal(sprite.style,stockTraits(appearance).style);
    assert.equal(sprite.glasses,appearance.glasses);
    assert.equal(sprite.shirt,wardrobe.color);
    const url=samplePortrait(appearance,wardrobe);
    assert.match(url,/^data:image\/svg\+xml/);
    assert.match(decodeURIComponent(url),/#447799/);
    art.add(url);
  }
  assert.equal(art.size,7);
  const unsafe='<image href="https://example.invalid/private" />';
  const svg=decodeURIComponent(samplePortrait({image:unsafe},{color:unsafe,top:unsafe}));
  assert.doesNotMatch(svg,/example\.invalid|<image\b|<script\b/);
});
