import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {STORY_ART_MODEL,STORY_ART_VERSION,storyArtIdentity,matchesStoryArt,presentStoryArt,storyArtAccessKey} from '../lib/story-art.mjs';
const owner={uid:'fictional-owner',avatar:{avatarId:'avatar-a'},profile:{wardrobe:{top:'sweater',color:'#bbaa66',bottom:'skirt'}}};
const record={id:'diary-2026-11-07',type:'diary',coverImage:'/api/story/image/diary-2026-11-07'};
test('unverified diary images show neither a generic person nor the owner portrait',()=>{
 const result=presentStoryArt(record,owner);assert(!result.coverImage);assert.equal(result.coverKind,'neutral');assert(!result.coverFallbackImage);assert(record.coverImage);
 assert.equal(presentStoryArt(record,{uid:owner.uid,profile:{}}).coverKind,'neutral');
});
test('saved provider-generated diary art is recovered without unblocking static or stale images',()=>{
 const saved={...record,coverSource:'openai-episode-illustration',coverModel:STORY_ART_MODEL};
 const key=storyArtAccessKey(saved,owner);
 assert.match(key,/^[a-f0-9]{32}$/);assert.equal(presentStoryArt(saved,owner).coverImage,record.coverImage+'?v='+key);
 assert.notEqual(storyArtAccessKey(saved,{...owner,uid:'another-owner'}),key);
 for(const patch of [{type:'episode'},{coverModel:'unknown'},{coverSource:'assets/life/meal.webp'},{coverVersion:2,coverIdentity:'old-identity'}])assert.equal(storyArtAccessKey({...saved,...patch},owner),null);
});
test('only covers tied to the current character and clothing are displayed; both types of change invalidate them',()=>{
 const r={...record,coverVersion:STORY_ART_VERSION,coverIdentity:storyArtIdentity(owner)};
 assert(matchesStoryArt(r,owner));assert.equal(presentStoryArt(r,owner).coverImage,record.coverImage+'?v='+r.coverIdentity);
 for(const other of [{...owner,avatar:{avatarId:'avatar-b'}},{...owner,profile:{wardrobe:{...owner.profile.wardrobe,color:'#112233'}}}]){assert(!matchesStoryArt(r,other));assert(!presentStoryArt(r,other).coverImage);}
 assert.equal(storyArtIdentity({...owner,profile:{wardrobe:{color:'#bbaa66',bottom:'skirt',top:'sweater'}}}),storyArtIdentity(owner));
});
test('actual diaries never use the fixed-person activity illustration, including broken or hostile cover references',()=>{
 const c={};vm.runInNewContext(readFileSync(new URL('../public/life-core.js',import.meta.url),'utf8'),c);const cover=c.ParallelLife.cover;
 assert.equal(cover({type:'diary',activityKey:'meal'}),'assets/life/journal-blank.svg');
 assert.equal(cover(presentStoryArt(record,owner)),'assets/life/journal-blank.svg');
 assert.equal(cover({type:'diary',coverFallbackImage:'https://hostile.invalid/other-person.png'}),'assets/life/journal-blank.svg');
 assert.equal(cover({...record,coverImage:record.coverImage+'?v='+storyArtIdentity(owner)}),record.coverImage+'?v='+storyArtIdentity(owner));
 assert(!cover({...record,coverImage:record.coverImage+'?v=bad&redirect=evil'}).includes('redirect'));
});
