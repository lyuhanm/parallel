import {diaryDraft,thinDiary,DIARY_VERSION} from './diary-writing.mjs';
// Presentation of actual activities, from the diary owner's perspective.
// This never edits conversation messages or invents a new encounter.
export function cleanNarrative(value){
 return String(value||'')
  .replace(/[,，;；]?\s*(?:靠近后|双方靠近后)(?:就)?会自动(?:开始)?(?:交流|聊天)[。.!！]?/gu,'')
  .replace(/[;；,，]?\s*(?:an encounter starts when both avatars are nearby|nearby avatars will automatically start (?:chatting|a conversation))[.!]?/giu,'')
  .replace(/寻找真实相遇/gu,'在附近走走').replace(/Looking for company/giu,'Looking around')
  .trim();
}
const genericChat=s=>/^(?:与|和|跟).{1,100}?(?:一起聊天|慢慢聊聊|聊天)[。.!！]?$|^(?:Getting to know|Chatting with|Talking with) /iu.test(s||'');
export function eventForOwner(event,{uid,names=new Map(),language='zh',tense='past'}={}){
 const e={...event},english=language==='en',ids=[...new Set(event.participants||[])].filter(id=>id!==uid);
 for(const field of ['reason','label','en','title','baseReason','baseLabel','baseEn'])if(typeof e[field]==='string')e[field]=cleanNarrative(e[field]);
 const shared=event.source==='shared-activity'||event.conversationId||event.groupId;
 if(!event.occasionId&&shared&&(event.chatting===true||genericChat(event.reason)||genericChat(event.label))){
  const people=ids.map(id=>names.get(id)).filter(Boolean),ownerName=names.get(uid);
  const zhNames=people.map(n=>n===ownerName?'另一位 '+n:n).join('、'),enNames=people.map(n=>n===ownerName?'another '+n:n).join(', ');
  // An invalid self-only participant list is never presented as a conversation.
  const zh=ids.length?(zhNames?'和'+zhNames+(tense==='live'?'聊天':'聊了聊'):(tense==='live'?'和朋友聊天':'和朋友聊了聊')):'在附近待了一会儿';
  const en=ids.length?(enNames?(tense==='live'?'Chatting with ':'Chatted with ')+enNames:(tense==='live'?'Chatting together':'Spent time chatting together')):'Spent a little time nearby';
  if(genericChat(e.reason)||event.chatting===true)e.reason=english?en:zh;
  if(genericChat(e.label)||event.chatting===true)e.label=english?en:zh;
  if(genericChat(e.en)||event.chatting===true)e.en=en;
 }
 return e;
}
function quoteRegExp(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
export function cleanOwnerSummary(text,{uid,names=new Map(),events=[]}={}){
 let result=cleanNarrative(text);const own=names.get(uid);
 const others=new Set(events.flatMap(e=>(e.participants||[]).filter(id=>id!==uid)).map(id=>names.get(id)));
 if(!own||others.has(own))return result;
 const name=quoteRegExp(own);
 result=result.replace(new RegExp('(?:和|与|跟)\\s*'+name+'\\s*(?:一起)?(?:聊天|聊了聊|慢慢聊聊)','gu'),'聊了聊')
  .replace(new RegExp('\\b(chatted|talked|chatting|talking) with '+name+'(?=[,.;!?\\s]|$)','giu'),'$1');
 return result;
}
export function diaryForOwner(record,context){
 if(record?.type!=='diary')return record;
 const events=(record.events||[]).map(e=>eventForOwner(e,context));
 const enrich=events.some(e=>Number.isFinite(e.startAt)&&e.endAt>e.startAt)&&thinDiary(record),draft=enrich?diaryDraft(events,context):record;
 return {...record,...(enrich?{diaryVersion:DIARY_VERSION,diaryWriter:'grounded-template'}:{}),title:cleanOwnerSummary(draft.title,{...context,events}),note:cleanOwnerSummary(draft.note,{...context,events}),events};
}
export async function narrativeContext(uid,events,reader,profile){
 const ids=[...new Set([uid,...events.flatMap(e=>e.participants||[])])];
 const rows=(await reader.query("SELECT uid,profile->>'name' AS name,profile->>'language' AS language FROM parallel_users WHERE uid=ANY($1::text[])",[ids])).rows;
 const names=new Map(rows.filter(r=>r.uid&&r.name).map(r=>[r.uid,r.name]));if(profile?.name)names.set(uid,profile.name);
 return {uid,names,language:profile?.language||rows.find(r=>r.uid===uid)?.language||'zh'};
}
export async function presentDiaries(uid,records,reader,profile){
 const diaries=records.filter(r=>r.type==='diary');if(!diaries.length)return records;
 const context=await narrativeContext(uid,diaries.flatMap(r=>r.events||[]),reader,profile);
 return records.map(r=>diaryForOwner(r,context));
}
