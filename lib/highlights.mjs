// Evidence-only highlights. Recency rotates them; diversity keeps three copies of a chat out.
export function rankMoments(events=[],encounters=[],_meetings=[],projects=[],now=Date.now()){
 const day=86400000,candidates=[],done=new Set();
 for(const e of events){if(!e?.id||done.has(e.id)||!Number.isFinite(e.startAt)||!Number.isFinite(e.endAt)||e.endAt>now||now-e.endAt>7*day||e.endAt-e.startAt<600000||e.seekPeerId||['scheduled-meeting','social-seek','friend-visit'].includes(e.source)||['sleep','rest','nap','idle'].includes(e.key)||['paused','not-started','dormant'].includes(e.source))continue;done.add(e.id);
 const shared=e.source==='shared-activity'||(e.participants||[]).length>=2,creative=['art','photo','music','project','journal','hobby'].includes(e.key),explore=['travel','hike'].includes(e.key),base=shared?5:creative||explore?4:2;
 candidates.push({score:base+6*Math.exp(-(now-e.endAt)/(6*3600000)),at:e.endAt,bucket:e.setting||e.key||'activity',place:e.place,value:{kind:'moment',id:e.id,event:e,shared}});}
 for(const c of encounters){const at=+new Date(c.lastAt);if(c.messageCount<4||!Number.isFinite(at)||at>now||now-at>day)continue;candidates.push({score:4+6*Math.exp(-(now-at)/(6*3600000)),at,bucket:'conversation',value:{kind:'person',id:c.id,person:c.other,conversationId:c.id,createdAt:c.lastAt}});}
 for(const p of projects){const entry=p.entries?.at(-1),at=Number(entry?.created_at);if(!entry||!Number.isFinite(at)||at>now||now-at>day)continue;candidates.push({score:5+6*Math.exp(-(now-at)/(6*3600000)),at,bucket:'creation',value:{kind:'project',id:p.id,title:p.title,members:p.members}});}
 candidates.sort((a,b)=>b.score-a.score||b.at-a.at||String(a.value.id).localeCompare(String(b.value.id)));
 const out=[],buckets=new Set(),ids=new Set();for(const c of candidates){if(ids.has(c.value.id)||buckets.has(c.bucket))continue;out.push(c.value);ids.add(c.value.id);buckets.add(c.bucket);if(out.length===3)break;}return out;
}
