import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {STORY_ART_VERSION,STORY_ART_MODEL,storyArtIdentity} from '../lib/story-art.mjs';
import Life from '../lib/life-core.cjs';
const date='2026-10-13',start=Life.instant(date,480);
let owner,record,image,updated,calls,reservations,settlements,consents,race,denied;
function reset(){owner={uid:'fictional-owner',avatar:{avatarId:'avatar-a'},profile:{wardrobe:{top:'sweater',color:'#778855'}}};record={id:'diary-fictional',type:'diary',activityKey:'meal',place:'coho',title:'Lunch',date,events:[{key:'meal',place:'coho',reason:'A quiet lunch',startAt:start+3600000,endAt:start+5400000},{key:'study',place:'green',reason:'Read a book',startAt:start,endAt:start+1800000}]};image='data:image/webp;base64,QUJD';updated=null;calls=[];reservations=[];settlements=[];consents=[];race=false;denied=false;}
reset();
mock.module('../lib/db.mjs',{exports:{user:async()=>structuredClone(owner),database:()=>({query:async(sql,args)=>{
 if(sql.startsWith('SELECT record FROM'))return {rows:record?[{record}]:[]};
 if(sql.startsWith('SELECT avatar'))return {rows:image?[{image}]:[]};
 if(sql.startsWith('UPDATE parallel_stories')){if(!race)updated=JSON.parse(args[2]);assert(sql.includes("avatar->>'avatarId'=$4"));assert.equal(args[3],'avatar-a');return {rowCount:race?0:1,rows:[]};}
 throw Error('Unexpected fixture SQL');
}})}});
mock.module('../lib/safety.mjs',{exports:{requireConsent:async(uid,scope)=>{consents.push(scope);if(denied)throw Object.assign(Error('No consent'),{status:403});}}});
mock.module('../lib/budget.mjs',{exports:{reserve:async(...a)=>reservations.push(a),settle:async(...a)=>settlements.push(a),failedCharge:async()=>{}}});
mock.module('sharp',{exports:{default:()=>({resize(){return this;},webp(){return this;},async toBuffer(){return Buffer.from('generated-image');}})}});
mock.module('openai',{exports:{default:class{images={edit:async args=>{calls.push(args);return {usage:{input_tokens:12,output_tokens:4,input_tokens_details:{text_tokens:3}},data:[{b64_json:'QUJD'}]};}};},toFile:async(bytes,name,options)=>({bytes,name,...options})}});
const {storyCover}=await import('../lib/covers.mjs');
test('scene generation requires the actual avatar reference, preserves identity/style, and saves versioned metadata',async()=>{
 reset();const r=await storyCover(owner.uid,record.id);assert.equal(calls.length,1);assert.equal(calls[0].image.length,1);assert.equal(calls[0].image[0].name,'anime-owner.webp');assert(calls[0].prompt.includes('sole reference for the recurring protagonist'));assert(calls[0].prompt.includes('exactly 2 distinct panels'));assert(calls[0].prompt.includes('A quiet lunch'));assert(calls[0].prompt.includes('Read a book'));assert.equal(calls[0].size,'1536x1024');assert.equal(updated.coverIdentity,storyArtIdentity(owner));assert.equal(r.coverVersion,STORY_ART_VERSION);assert.equal(settlements.length,1);assert.deepEqual(consents,['profile','images','profile','images']);assert(reservations[0][1].endsWith(storyArtIdentity(owner)));
});
test('missing avatar, missing reference or denied consent cannot launch an unreferenced paid image request',async()=>{
 for(const failure of ['avatar','image','consent']){reset();if(failure==='avatar')owner.avatar=null;if(failure==='image')image=null;if(failure==='consent')denied=true;await assert.rejects(storyCover(owner.uid,record.id));assert.equal(calls.length,0);assert.equal(reservations.length,0);assert.equal(updated,null);}
});
test('verified and archival generated covers reuse cache unless the owner explicitly redraws',async()=>{
 reset();record={...record,coverImage:image,coverIdentity:storyArtIdentity(owner),coverVersion:STORY_ART_VERSION};assert((await storyCover(owner.uid,record.id)).cached);assert.equal(calls.length,0);
 reset();Object.assign(record,{coverImage:image,coverModel:STORY_ART_MODEL,coverSource:'openai-episode-illustration'});assert((await storyCover(owner.uid,record.id)).cached);assert.equal(calls.length,0);assert(!(await storyCover(owner.uid,record.id,{refresh:true})).cached);assert.equal(calls.length,1);
});
test('an avatar/outfit change during image generation cannot attach a stale cover to the journal',async()=>{
 reset();race=true;await assert.rejects(storyCover(owner.uid,record.id),e=>e.status===409);assert.equal(updated,null);assert.equal(settlements.length,1);
});
