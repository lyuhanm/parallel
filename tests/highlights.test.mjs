import {test} from 'node:test';import assert from 'node:assert/strict';import {rankMoments} from '../lib/highlights.mjs';
const now=Date.parse('2026-10-15T20:00:00Z'),minute=60000;
const event=(id,key,ago=1)=>({id,key,source:'ai-decision',startAt:now-(ago+30)*minute,endAt:now-ago*minute,place:'green',label:id});
test('highlights rotate toward newly completed meaningful experiences, at most three with varied activities',()=>{
 const old=event('old-art','art',1200),walk=event('walk','walk',10),study=event('study','study',8),art=event('fresh-art','art',1),otherArt=event('another-art','art',2);
 const before=rankMoments([old,walk,study],[],[],[],now),after=rankMoments([old,walk,study,art,otherArt],[],[],[],now);assert(!before.some(m=>m.id===art.id));assert.equal(after[0].id,art.id);assert.equal(after.length,3);assert.equal(after.filter(m=>m.event.key==='art').length,1);assert(!after.some(m=>m.id===old.id));
});
test('upcoming meetings, unfinished projects, future activities, short transitions and rest are not completed highlights',()=>{
 const future={...event('future','hobby'),endAt:now+minute};const short={...event('short','social'),startAt:now-2*minute};const sleep=event('sleep','sleep');const seeking={...event('seeking','walk'),seekPeerId:'someone'};
 assert.deepEqual(rankMoments([future,short,sleep,seeking],[],[{status:'agreed',at:now+minute}],[{id:'empty',entries:[]}],now),[]);
});
test('conversation and contribution candidates need actual recent evidence; repeated source ids are shown once',()=>{
 const chat={id:'chat',messageCount:8,lastAt:new Date(now-2*minute).toISOString(),other:{name:'Jamie'}},project={id:'project',title:'Sketch map',entries:[{created_at:now-minute}],members:[]};
 const list=rankMoments([event('real','art'),event('real','art')],[chat,{...chat,id:'thin-chat',messageCount:1},{...chat,id:'stale-chat',lastAt:new Date(now-2*86400000).toISOString()}],[],[project],now);
 assert.equal(list.length,3);assert.equal(new Set(list.map(m=>m.id)).size,3);assert(list.some(m=>m.id==='chat'));assert(list.some(m=>m.id==='project'));
});
