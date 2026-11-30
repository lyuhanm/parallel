import {test,mock} from 'node:test';import assert from 'node:assert/strict';
let result,thrown;
mock.module('@neondatabase/auth/server',{exports:{createAuthServer:()=>({getSession:async()=>{if(thrown)throw thrown;return result;}}),handleAuthProxyRequest(){},serializeSetCookie(){},NEON_AUTH_SESSION_COOKIE_NAME:'neon-auth.session_token'}});
const {authenticate,hasSession}=await import('../lib/auth.mjs');
process.env.NEON_AUTH_BASE_URL='https://fixture.example/auth';process.env.NEON_AUTH_COOKIE_SECRET='fictional-secret-only';
const req={headers:{cookie:'neon-auth.session_token=fixture'},get(){}};
test('a temporary provider outage fails closed with 503 instead of falsely revoking a valid account',async()=>{for(const error of [{status:502,code:'NETWORK_TIMEOUT'},{status:429},{status:500}]){result={error};await assert.rejects(authenticate(req,{}),e=>e.status===503&&e.code==='AUTH_UNAVAILABLE');}thrown=Error('timeout');await assert.rejects(authenticate(req,{}),e=>e.status===503);thrown=null;});
test('revoked or empty sessions remain unauthorized; a valid session must include both user and session',async()=>{for(const r of [{error:{status:401}}, {data:null},{data:{user:{id:'owner'}}}]){result=r;await assert.rejects(authenticate(req,{}),e=>e.status===401);}result={data:{user:{id:'owner',name:'Owner'},session:{id:'session'}}};assert.equal((await authenticate(req,{})).uid,'owner');});
test('a similarly named cookie cannot masquerade as the session cookie',()=>{assert(!hasSession({headers:{cookie:'analytics-neon-auth.session_token=x'}}));assert(hasSession({headers:{cookie:'x=1; neon-auth.session_token=fixture'}}));});
