import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync} from 'node:zlib';
import {portraitStore} from '../lib/portrait-store.mjs';

const endpoint='https://br-fixture.storage.c-14.us-east-1.aws.neon.tech';
const key='v1/'+'a'.repeat(48)+'.gz';
const bucket='parallel-avatar-models';
const packed=gzipSync('fictional avatar');

function setup(t,response){
  const calls=[];
  t.mock.method(globalThis,'fetch',async request=>{
    calls.push(request);
    return response(request);
  });
  const saved=process.env;
  process.env={};
  t.after(()=>{process.env=saved;});
  function configure(extra={}){
    process.env.PARALLEL_AVATAR_BUCKET=bucket;
    process.env.PARALLEL_AVATAR_STORE=Buffer.from(JSON.stringify({endpoint,region:'us-east-1',
      accessKeyId:'fictional-id',secretAccessKey:'fictional-secret',...extra})).toString('base64');
    return portraitStore();
  }
  return {calls,configure};
}

test('avatar storage fails closed without the expected private endpoint, region, bucket and credentials',t=>{
  const {calls,configure}=setup(t);
  assert.equal(portraitStore(),null);
  for(const endpoint of ['http://br-fixture.storage.c-14.us-east-1.aws.neon.tech',
    'https://br-fixture.storage.c-14.us-east-1.aws.neon.tech.example.org',
    'https://foo@br-fixture.storage.c-14.us-east-1.aws.neon.tech','https://unrelated.example.org/']){
    assert.equal(configure({endpoint}),null);
  }
  for(const wrong of [{region:'us-west-2'},{accessKeyId:null},{secretAccessKey:''},{endpoint:[]}]){
    assert.equal(configure(wrong),null);
  }
  configure();process.env.PARALLEL_AVATAR_BUCKET='public';
  assert.equal(portraitStore(),null);
  configure();process.env.PARALLEL_AVATAR_STORE='broken';
  assert.equal(portraitStore(),null);
  assert.equal(calls.length,0);
});

test('private avatar storage signs each path-style request and preserves compressed bytes',async t=>{
  const {calls,configure}=setup(t,r=>r.method==='GET'?new Response(packed):new Response(null,{status:204}));
  const store=configure({endpoint:endpoint+'/'});
  await store.put(key,packed);
  assert.deepEqual(await store.get(key),packed);
  await store.remove(key);
  assert.deepEqual(calls.map(r=>r.method),['PUT','GET','DELETE']);
  for(const req of calls){
    assert.equal(req.url,endpoint+'/'+bucket+'/'+key);
    assert.equal(req.redirect,'error');
    assert.equal(req.cache,'no-store');
    assert.match(req.headers.get('authorization'),/^AWS4-HMAC-SHA256 Credential=fictional-id\/\d{8}\/us-east-1\/s3\/aws4_request,/);
    assert.match(req.headers.get('x-amz-content-sha256'),/^[0-9a-f]{64}$/);
    assert.equal(req.signal.aborted,false);
  }
  assert.equal(calls[0].headers.get('content-type'),'application/octet-stream');
  assert.equal(calls[0].headers.get('content-encoding'),null);
  assert.deepEqual(Buffer.from(await calls[0].arrayBuffer()),packed);
});

test('invalid keys, empty objects, and oversized uploads never reach storage',async t=>{
  const {calls,configure}=setup(t);
  const store=configure();
  for(const wrong of [key+'?public',key+'#foo','../'+key,key.toUpperCase(),[key],null]){
    await assert.rejects(store.get(wrong),{status:400});
  }
  for(const bytes of ['',undefined,Buffer.alloc(0),Buffer.alloc(3_100_001)]){
    await assert.rejects(store.put(key,bytes),{status:400});
  }
  assert.equal(calls.length,0);
});

test('delete is idempotent, streams are bounded, and storage errors expose no provider data',async t=>{
  const reads=[
    ()=>new Response('missing',{status:404}),
    ()=>new Response('missing',{status:404}),
    ()=>new Response(null,{status:403}),
    ()=>new Response('sensitive details',{status:503}),
    ()=>new Response('gzip',{headers:{'content-length':'3100001'}}),
    ()=>new Response(Buffer.alloc(3_100_001)),
    ()=>new Response(null),
    ()=>{throw Error('sensitive details');}
  ];
  reads.push(req=>{req.signal.throwIfAborted();return new Response('late result');});
  const {calls,configure}=setup(t,req=>reads.shift()(req));
  const store=configure();
  await store.remove(key);
  await assert.rejects(store.get(key),{status:404});
  for(let i=0;i<6;i++){
    await assert.rejects(store.get(key),{status:502,message:'Avatar model storage unavailable.'});
  }
  const deadline=t.mock.method(AbortSignal,'timeout',()=>AbortSignal.abort(new DOMException('expired','TimeoutError')));
  await assert.rejects(store.get(key),{status:502,message:'Avatar model storage unavailable.'});
  assert.equal(deadline.mock.calls[0].arguments[0],8000);
  assert.equal(calls.length,9);
});
