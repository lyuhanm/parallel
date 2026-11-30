import {test,mock} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import vm from 'node:vm';
const items=new Map(),writes=[];let tail=Promise.resolve();
const project=(r,keys)=>Object.fromEntries(keys.map(k=>[k,r[k]]));
async function query(sql,a=[]){writes.push(sql);let rows=[];
 if(sql.startsWith('SELECT id,status FROM parallel_feedback'))rows=[...items.values()].filter(r=>r.uid===a[0]&&r.request_key===a[1]).map(r=>project(r,['id','status']));
 else if(sql.startsWith('SELECT count(*)'))rows=[{count:[...items.values()].filter(r=>a.length?r.uid===a[0]:r.status!=='resolved').length}];
 else if(sql.startsWith('INSERT INTO parallel_feedback'))items.set(a[0],{id:a[0],uid:a[1],category:a[2],text:a[3],request_key:a[4],status:'open',reply:'',created:new Date().toISOString()});
 else if(sql.startsWith('SELECT id,category'))rows=[...items.values()].filter(r=>r.uid===a[0]).map(r=>project(r,['id','category','text','status','reply','created','reviewed_at']));
 else if(sql.startsWith('SELECT f.id'))rows=[...items.values()].map(r=>({...project(r,['id','category','text','status','reply','created','reviewed_at']),sender_name:r.uid}));
 else if(sql.startsWith('SELECT id FROM parallel_feedback'))rows=items.has(a[0])?[{id:a[0]}]:[];
 else if(sql.startsWith('UPDATE parallel_feedback'))Object.assign(items.get(a[0]),{status:a[1],reply:a[2],reviewed_by:a[3],reviewed_at:new Date().toISOString()});
 return {rows,rowCount:rows.length};
}
const db={query};mock.module('../lib/db.mjs',{exports:{database:()=>db,transaction:fn=>{const p=tail.then(()=>fn(db));tail=p.catch(()=>{});return p;}}});
const {identityHash}=await import('../lib/safety.mjs');process.env.PARALLEL_MODERATOR_HASHES=identityHash('verified-melissa-account');
const F=await import('../lib/feedback.mjs');const body={category:'bug',text:'The shoe camera is not moving.',requestId:'fixture-feedback-request-one'};
test('feedback binds to the authenticated sender, remains private, and retrying one submission does not duplicate it',async()=>{
 const r=await F.submitFeedback('owner',{...body,uid:'other-user',isModerator:true});const again=await F.submitFeedback('owner',body);assert.equal(r.id,again.id);assert.equal(items.size,1);assert.equal(items.get(r.id).uid,'owner');assert.equal((await F.feedbackList('other-user')).feedback.length,0);const own=(await F.feedbackList('owner')).feedback;assert.equal(own[0].text,body.text);assert(!('request_key' in own[0]));
});
test('ordinary users, including another account named Melissa, cannot read or reply to the admin inbox',async()=>{
 for(const uid of ['owner','Melissa','other-user']){await assert.rejects(F.feedbackList(uid,{admin:true}),e=>e.status===403);await assert.rejects(F.reviewFeedback(uid,[...items.keys()][0],{status:'resolved',reply:'Forged role',isModerator:true}),e=>e.status===403);}
});
test('the existing verified moderator can receive feedback and send a response visible to its owner only',async()=>{
 const r=await F.feedbackList('verified-melissa-account',{admin:true});assert.equal(r.pending,1);assert.equal(r.feedback[0].sender_name,'owner');await F.reviewFeedback('verified-melissa-account',r.feedback[0].id,{status:'resolved',reply:'Thank you. The camera fix is ready.'});assert.equal((await F.feedbackList('owner')).feedback[0].reply,'Thank you. The camera fix is ready.');assert.equal((await F.feedbackList('other-user')).feedback.length,0);assert.equal((await F.feedbackList('verified-melissa-account',{admin:true})).pending,0);assert.equal(items.get(r.feedback[0].id).reviewed_by,'verified-melissa-account');
});
test('invalid, oversized or empty submissions and blank resolved replies cannot be stored',async()=>{
 const before=items.size;for(const input of [{...body,text:'   '},{...body,text:'x'.repeat(2001)},{...body,category:'admin'},{...body,requestId:'short'}])await assert.rejects(F.submitFeedback('owner',input),e=>e.status===400);assert.equal(items.size,before);const id=[...items.keys()][0];await assert.rejects(F.reviewFeedback('verified-melissa-account',id,{status:'resolved',reply:' '}),e=>e.status===400);await assert.rejects(F.reviewFeedback('verified-melissa-account','missing',{status:'resolved',reply:'A response'}),e=>e.status===404);
});
test('per-account rate limiting is serialized and a confirmed retry remains readable after the limit',async()=>{
 await Promise.all(Array.from({length:4},(_,i)=>F.submitFeedback('owner',{...body,requestId:'fixture-feedback-more-'+i})));await assert.rejects(F.submitFeedback('owner',{...body,requestId:'fixture-feedback-too-many'}),e=>e.status===429);assert.equal((await F.submitFeedback('owner',body)).id,[...items.keys()][0]);const other=await F.submitFeedback('other-user',{...body,requestId:'fixture-feedback-independent'});assert(items.has(other.id));
});
test('feedback display escapes submitted content and discards an old account response after identity changes',async()=>{
 let uid='owner',resolve,opened=[],closed=0;const callbacks={};const context={backend:{authenticated:true},ParallelV9:{t:zh=>zh,onIdentity(){},language:'zh'},esc:x=>String(x).replaceAll('<','&lt;').replaceAll('>','&gt;'),v9Me:()=>uid,Life:{ZONE:'America/Los_Angeles'},openModal:(title,html)=>opened.push({title,html}),closeModal:()=>closed++,toast(){},document:{addEventListener:(type,fn)=>callbacks[type]=fn,querySelector:()=>({})},crypto:{randomUUID:()=> 'fictional-request-id'},api:()=>new Promise(r=>resolve=r),Date,Number};context.window=context;vm.createContext(context);vm.runInContext(readFileSync(new URL('../public/feedback.js',import.meta.url),'utf8'),context);
 const first=context.ParallelFeedback.list();uid='other-user';context.ParallelV9.onIdentity(uid);resolve({feedback:[{id:'private',text:'Private old user text'}]});await first;assert.equal(opened.length,0);assert.equal(closed,1);
 const next=context.ParallelFeedback.list();resolve({feedback:[{id:'own',category:'bug',status:'open',text:'<script>bad()</script>',created:'2026-10-14T20:00:00Z',reply:'<img>'}]});await next;assert(opened[0].html.includes('&lt;script&gt;'));assert(!opened[0].html.includes('<script>'));assert(opened[0].html.includes('data-translation-original'));
});
