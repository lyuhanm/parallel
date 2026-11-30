import { createAuthServer, handleAuthProxyRequest, serializeSetCookie, NEON_AUTH_SESSION_COOKIE_NAME } from '@neondatabase/auth/server';
export const ORIGIN='https://parallel-public-web.vercel.app';
export function hasSession(req){return (req.headers.cookie||'').split(';').some(c=>c.trim().startsWith(NEON_AUTH_SESSION_COOKIE_NAME+'='));}
export function authServerConfig(req,res) { return {
  baseUrl:process.env.NEON_AUTH_BASE_URL, cookieSecret:process.env.NEON_AUTH_COOKIE_SECRET,
  sessionDataTtl:60, sameSite:'lax', log:{warn(){},error(){},info(){},debug(){}},
  context:()=>({getCookies:()=>req.headers.cookie||'',setCookie:(name,value,options)=>res.append('Set-Cookie',serializeSetCookie({name,value,...options})),getHeader:name=>req.get(name)||null,getOrigin:()=>ORIGIN,getFramework:()=> 'express'})
}; }
export async function authenticate(req,res) {
  if(!process.env.NEON_AUTH_BASE_URL||!process.env.NEON_AUTH_COOKIE_SECRET) throw Object.assign(new Error('登录服务尚未配置。'),{status:503});
  if(!hasSession(req))throw Object.assign(new Error('请先登录，才能使用云端分身。'),{status:401});
  try {
    // Validate against the provider on every request; logout revokes access immediately.
    const session=await createAuthServer(authServerConfig(req,res)).getSession({query:{disableCookieCache:'true'}});
    if(session.error){const status=Number(session.error.status);throw Object.assign(new Error('Session validation failed'),{code:status===401?'SESSION_INVALID':'AUTH_UNAVAILABLE',status:status===401?401:503});}
    if(!session.data?.user?.id||!session.data?.session)throw Object.assign(new Error('Session revoked'),{code:'SESSION_INVALID',status:401});
    return {uid:session.data.user.id,name:session.data.user.name||'我',email:session.data.user.email||'',emailVerified:session.data.user.emailVerified===true};
  } catch(e) { const invalid=e.code==='SESSION_INVALID';console.warn('parallel-auth-validation','session','code',invalid?'SESSION_INVALID':'AUTH_UNAVAILABLE');throw Object.assign(new Error(invalid?'登录已失效，请重新登录。':'账号验证暂时无法连接，请重试。'),{status:invalid?401:503,code:invalid?'SESSION_INVALID':'AUTH_UNAVAILABLE'}); }
}
export async function proxyAuth(req,res) {
  const path=req.path.replace(/^\/api\/auth\//,'');
  // Fixed upstream and limited auth paths: never an open proxy.
  if(!/^(get-session|token|sign-in\/email|sign-up\/email|sign-out|forget-password|reset-password|email-otp\/[a-z-]+|send-verification-email|verify-email)$/.test(path))return res.status(404).json({error:'没有这个登录接口。'});
  if(req.method!=='GET'&&req.get('origin')!==ORIGIN)return res.status(403).json({error:'登录来源不被允许。'});
  const headers=new Headers();for(const name of ['cookie','content-type','origin'])if(req.get(name))headers.set(name,req.get(name));
  headers.set('origin',ORIGIN);
  const request=new Request(ORIGIN+req.originalUrl,{method:req.method,headers,...(req.method==='GET'?{}:{body:JSON.stringify(req.body||{})})});
  const cfg=authServerConfig(req,res); const upstream=await handleAuthProxyRequest({request,path,baseUrl:cfg.baseUrl,cookieSecret:cfg.cookieSecret,sessionDataTtl:60,sameSite:'lax',log:cfg.log});
  for(const cookie of upstream.headers.getSetCookie())res.append('Set-Cookie',cookie);
  for(const name of ['set-auth-jwt','set-auth-token'])if(upstream.headers.has(name))res.set(name,upstream.headers.get(name));
  res.status(upstream.status).set('Content-Type',upstream.headers.get('content-type')||'application/json').send(await upstream.text());
}

export async function reauthenticateForDeletion(req,res,identity,password){
 if(typeof password!=='string'||!password||password.length>200)throw Object.assign(new Error('请填写当前账号的密码确认注销。'),{status:400});
 const auth=createAuthServer(authServerConfig(req,res)),r=await auth.signIn.email({email:identity.email,password});
 if(r.error||r.data?.user?.id!==identity.uid)throw Object.assign(new Error('密码验证未通过，未删除任何数据。'),{status:403});
 return auth;
}
export async function deleteAuthIdentity(auth,password){const r=await auth.deleteUser({password});if(r.error){const status=Number(r.error.status);throw Object.assign(new Error('登录服务尚未完成注销，请稍后重试或联系管理员。'),{status:status===401?401:503,code:status>=400&&status<500?'AUTH_DELETE_FAILED':'AUTH_DELETE_UNCERTAIN'});}if(!r.data?.success&&!r.data?.status)throw Object.assign(new Error('登录账号删除结果尚未确认，系统会继续核实。'),{status:503,code:'AUTH_DELETE_UNCERTAIN'});if(/verif|email.*sent/i.test(r.data?.message||''))throw Object.assign(new Error('请先完成登录服务发出的注销验证邮件。'),{status:409,code:'AUTH_DELETE_VERIFY'});return true;}
