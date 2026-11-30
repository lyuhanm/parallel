import {test,mock} from 'node:test';import assert from 'node:assert/strict';
import {growthEvidence,pathEvidence} from '../lib/growth-evidence.mjs';
const works=[],paths=[{uid:'owner',id:'owned-path',status:'active',record:{}}];let deleted=false;
async function query(sql,a=[]){let rows=[];
 if(sql.startsWith('SELECT uid,profile'))rows=deleted?[]:[{uid:a[0],profile:{language:'en'}}];
 else if(sql.startsWith('SELECT id FROM parallel_creations'))rows=works.filter(w=>w.uid===a[0]&&w.request===a[1]);
 else if(sql.startsWith('SELECT count'))rows=[{count:0}];
 else if(sql.startsWith('SELECT 1 FROM parallel_life_threads'))rows=paths.filter(p=>p.uid===a[0]&&p.id===a[1]);
 else if(sql.startsWith('INSERT INTO parallel_creations'))works.push({uid:a[0],id:a[1],kind:a[2],title:a[3],record:a[4],request:a[5]});
 else if(sql.startsWith("SELECT record->>'image'"))rows=works.filter(w=>w.uid===a[0]&&w.id===a[1]).map(w=>({image:w.record.image}));
 return {rows,rowCount:rows.length};
}
mock.module('../lib/db.mjs',{exports:{database:()=>({query}),transaction:fn=>fn({query}),user:async()=>({profile:{}})}});
const E=await import('../lib/experience.mjs');
const sketch={requestId:'fictional-request-001',kind:'sketch',title:'My tree',threadId:'owned-path',content:[{color:'#526c51',width:4,points:[[0,.4],[1,.7]]}]};
test('growth counts completed receipts once, distinguishes exploration and never awards a qualification from an idea',()=>{const r={id:'a',scene:'hobby',minutes:30,day:'2026-10-14',place:'oval',threadId:'p'},rs=[r,r,{...r,id:'short',minutes:9}];assert.equal(growthEvidence(rs).skills[0].minutes,30);assert.equal(pathEvidence({id:'p'},rs).phase,'trying');const done=[r,{...r,id:'b'},{...r,id:'c'}];assert.equal(pathEvidence({id:'p'},done).phase,'developing');assert.equal(pathEvidence({id:'p'},done,[{id:'work',threadId:'p'}]).phase,'made');assert.equal(growthEvidence([{...r,scene:'walk'}]).skills.find(s=>s.id==='exploring').minutes,30);});
test('private work validation rejects scripts, unbounded coordinates, oversized sketches and invalid audio',()=>{assert.equal(E.cleanCreation(sketch).title,'My tree');for(const body of [{...sketch,kind:'html'},{...sketch,content:[{...sketch.content[0],color:'url(javascript:bad)'}]},{...sketch,content:[{...sketch.content[0],points:[[0,0],[Infinity,1]]}]},{...sketch,kind:'melody',content:[{pitch:60,beats:1}]}])assert.throws(()=>E.cleanCreation(body),e=>e.status===400);assert.equal(E.cleanCreation({...sketch,kind:'melody',content:Array(4).fill({pitch:64,beats:1})}).content.length,4);});
test('save is idempotent, requires ownership of the linked direction and respects account deletion',async()=>{const one=await E.saveCreation('owner',sketch),two=await E.saveCreation('owner',sketch);assert.equal(one.id,two.id);assert.equal(works.length,1);await assert.rejects(E.saveCreation('stranger',sketch),e=>e.status===403);await assert.rejects(E.creationImage('stranger',one.id),e=>e.status===404);deleted=true;await assert.rejects(E.saveCreation('owner',{...sketch,requestId:'fictional-request-002'}),e=>e.status===403);deleted=false;});
