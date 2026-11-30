import {test} from 'node:test';
import assert from 'node:assert/strict';
import {autoReplyEnabled} from '../lib/auto-reply.mjs';
import {cleanProfile} from '../lib/life.mjs';
import {consentAllowed,CONSENT_VERSION} from '../lib/safety.mjs';
import {spokenTurn} from '../lib/dialogue-generation.mjs';
test('combined preferences default on without granting AI data consent; an explicit off controls both features',()=>{
 for(const p of [{},{autoSocial:true}]){assert(autoReplyEnabled(p));const clean=cleanProfile(p);assert.equal(clean.autoReply,true);assert.equal(clean.autoSocial,true);assert(!consentAllowed(clean));}
 for(const p of [{autoSocial:false},{autoReply:false},{autoSocial:false,autoReply:true}]){assert(!autoReplyEnabled(p));const clean=cleanProfile(p);assert.equal(clean.autoReply,false);assert.equal(clean.autoSocial,false);assert(!consentAllowed(clean));}
 assert(!autoReplyEnabled(cleanProfile({autoReply:false})));
 assert(consentAllowed({autoReply:true,aiConsent:{version:CONSENT_VERSION,profile:true}}));
});
test('a reply keeps its guard through the quality repair, without changing roaming calls',async()=>{
 const options=[];await spokenTurn({ask:async(u,k,i,p,o)=>{options.push(o);return options.length===1?'{}':'{"say":"I have the book here. I can check that page."}';},uid:'fictional',key:'reply',speaker:'fictional',history:[],input:{},required:true,reply:true});
 assert.equal(options.length,2);assert(options.every(o=>o.reply===true));
 const normal=[];await spokenTurn({ask:async(u,k,i,p,o)=>{normal.push(o);return '{"say":"I will finish this page first."}';},history:[],input:{},generation:'generation-one'});assert.deepEqual(normal,[{generation:'generation-one'}]);
});
