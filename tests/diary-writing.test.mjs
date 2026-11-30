import {test} from 'node:test';
import assert from 'node:assert/strict';
import Life from '../lib/life-core.cjs';
import {diaryDraft,thinDiary,diaryEvidence,diaryInstructions} from '../lib/diary-writing.mjs';
import {diaryForOwner} from '../lib/narrative.mjs';
const start=Life.instant('2026-11-07',600),context={uid:'owner',language:'zh',names:new Map([['owner','小林'],['friend','阿青']])};
const events=[{key:'study',place:'green',reason:'读了一会儿书',startAt:start,endAt:start+2400000},{key:'meal',place:'coho',reason:'一起吃了午饭',participants:['owner','friend'],startAt:start+7200000,endAt:start+9000000},{key:'walk',place:'oval',reason:'在草坪旁散步',startAt:start+10800000,endAt:start+12600000}];
test('a no-model journal connects completed moments, real companions and modest reflections instead of an activity label list',()=>{
 const r=diaryDraft(events,context);assert(r.note.includes('\n\n'));assert(r.note.includes('读了一会儿书'));assert(r.note.includes('阿青'));assert(!r.note.includes('小林'));assert(r.note.includes('珍惜'));assert(r.note.length>130);assert(!/说[：:]|天气|阳光|学会了|约好了/.test(r.note));
 const solo=diaryDraft([events[0]],context);assert(!solo.note.includes('阿青'));assert(solo.note.includes('进展'));
});
test('older list-only diaries are enriched at read time without changing their factual timeline, map or stored source',()=>{
 const record={type:'diary',title:'今天',note:'学习、吃饭、散步',events,footprints:{day:'2026-11-07',visits:[]}},before=JSON.stringify(record),r=diaryForOwner(record,context);
 assert(thinDiary(record));assert(r.note.includes('\n\n'));assert.equal(r.footprints,record.footprints);assert.deepEqual(r.events,events);assert.equal(JSON.stringify(record),before);
 for(const note of ['我读了一会儿书。午饭后没有急着赶路。','An unhurried day. I spent time reading.']){const existing={...record,note};assert(!thinDiary(existing));assert.equal(diaryForOwner(existing,context).note,note);}
});
test('AI diary evidence excludes the owner from companions and is bounded; the writing contract allows reflection but prohibits invented facts',()=>{
 const evidence=diaryEvidence(Array.from({length:70},(_,i)=>({...events[i%3],startAt:start+i*60000,endAt:start+(i+1)*60000,rawImport:'PRIVATE TXT CONTENT'})),context);assert.equal(evidence.length,24);assert(!JSON.stringify(evidence).includes('PRIVATE'));assert(evidence.every(e=>!e.companions.includes('小林')));
 const prompt=diaryInstructions('zh','she');assert(prompt.includes('she'));assert(prompt.includes('subjective feelings'));assert(prompt.includes('never invent spoken words'));assert(prompt.includes('3 short paragraphs'));
});
test('English diary and sleep-only days have useful prose without inventing social activities',()=>{
 const r=diaryDraft([{...events[0],en:'reading a book'}],{...context,language:'en'});assert(r.note.includes('reading a book'));assert(r.note.includes('progress'));assert(!r.note.includes('阿青'));
 const sleep=diaryDraft([{...events[0],key:'sleep',place:'home',reason:'安静休息'}],context);assert(sleep.note.includes('安静休息'));assert(!sleep.note.includes('朋友'));
});
