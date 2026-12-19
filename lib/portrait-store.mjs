// Server-only. Keep Neon credentials and the private S3 endpoint out of API responses.
import {createHash} from 'node:crypto';
import {AwsClient} from 'aws4fetch';

const maxBytes=3_100_000;
const endpointPattern=/^https:\/\/[a-z0-9][a-z0-9-]*\.storage\.c-14\.us-east-1\.aws\.neon\.tech\/?$/;
const objectPattern=/^v1\/[a-f0-9]{48}\.gz$/;
const failure=status=>Object.assign(new Error('Avatar model storage unavailable.'),{status});
const validSecret=value=>typeof value==='string'&&value.length>0&&!/\s/.test(value);

async function readLimited(response){
  if(!response.body||Number(response.headers.get('content-length'))>maxBytes)throw failure(502);
  const parts=[];
  let size=0;
  for await(const part of response.body){
    size+=part.length;
    if(size>maxBytes)throw failure(502);
    parts.push(part);
  }
  if(!size)throw failure(502);
  return Buffer.concat(parts,size);
}

export function portraitStore(){
  const raw=process.env.PARALLEL_AVATAR_STORE,bucket=process.env.PARALLEL_AVATAR_BUCKET;
  if(!raw||bucket!=='parallel-avatar-models')return null;
  let config;
  try{config=JSON.parse(Buffer.from(raw,'base64').toString('utf8'));}catch{return null;}
  const {endpoint,region,accessKeyId,secretAccessKey}=config||{};
  if(typeof endpoint!=='string'||!endpointPattern.test(endpoint)||region!=='us-east-1'||
     !validSecret(accessKeyId)||!validSecret(secretAccessKey))return null;
  const client=new AwsClient({accessKeyId,secretAccessKey,service:'s3',region,retries:0});
  const base=endpoint.replace(/\/$/,'')+'/'+bucket+'/';

  async function request(method,key,body){
    if(typeof key!=='string'||!objectPattern.test(key))throw failure(400);
    if(method==='PUT'&&(!Buffer.isBuffer(body)||!body.length||body.length>maxBytes))throw failure(400);
    const headers={'x-amz-content-sha256':createHash('sha256').update(body??'').digest('hex')};
    if(body)headers['content-type']='application/octet-stream';
    let response;
    try{
      response=await client.fetch(base+key,{method,body,headers,redirect:'error',cache:'no-store',
        signal:AbortSignal.timeout(8000)});
      if(response.ok&&method==='GET')return await readLimited(response);
    }catch{
      throw failure(502);
    }finally{
      if(response?.body&&!response.bodyUsed)await response.body.cancel().catch(()=>{});
    }
    if(response.ok||method==='DELETE'&&response.status===404)return;
    throw failure(method==='GET'&&response.status===404?404:502);
  }
  return {get:key=>request('GET',key),put:(key,body)=>request('PUT',key,body),remove:key=>request('DELETE',key)};
}
