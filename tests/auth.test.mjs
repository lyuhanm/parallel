import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthServer, NEON_AUTH_SESSION_COOKIE_NAME } from '@neondatabase/auth/server';
import { authServerConfig, hasSession, authenticate } from '../lib/auth.mjs';
test('application auth configuration satisfies installed Neon SDK constraints',()=>{
  process.env.NEON_AUTH_BASE_URL='https://example.com/auth';
  process.env.NEON_AUTH_COOKIE_SECRET='test-fixture-only-not-a-real-secret'.repeat(2);
  const config=authServerConfig({headers:{},get:()=>null},{append:()=>{}});
  assert(config.sessionDataTtl>0);
  assert.doesNotThrow(()=>createAuthServer(config));
});
test('a bearer header alone cannot authorize private APIs',async()=>{
  await assert.rejects(authenticate({headers:{authorization:'Bearer invalid'}},{}),e=>e.status===401);
});
test('unrelated cookies are not treated as an app login',()=>{
  assert(!hasSession({headers:{cookie:'analytics=test'}}));
  assert(hasSession({headers:{cookie:NEON_AUTH_SESSION_COOKIE_NAME+'=fixture'}}));
});
