/* Only agent-authored control envelopes are removed. Human text is always literal. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ParallelDialogueText=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 function envelope(raw){const s=String(raw||'').trim();let start=-1,depth=0,quoted=false,escape=false;
  for(let i=0;i<s.length;i++){const c=s[i];if(start<0){if(c==='{'){start=i;depth=1;}continue;}if(quoted){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quoted=false;continue;}if(c==='"')quoted=true;else if(c==='{')depth++;else if(c==='}'&&!--depth){try{const p=JSON.parse(s.slice(start,i+1));if(p&&Object.hasOwn(p,'say')&&(Object.hasOwn(p,'mode')||typeof p.say==='string'||p.say===null))return {value:p,start,end:i+1};}catch{}start=-1;}}
  return null;
 }
 function agent(raw){const s=String(raw||'').trim(),e=envelope(s);if(e){if(e.value.mode==='pause'||e.value.say===null)return '';return typeof e.value.say==='string'?agentPlain(e.value.say):'';}return agentPlain(s);}
 function agentPlain(raw){let s=String(raw||'').trim().replace(/^```(?:json)?\s*/iu,'').replace(/\s*```$/u,'');const at=s.search(/\{\s*"(?:say|mode|analysis|move|topic)"\s*:/u);if(at>=0)s=s.slice(0,at).trim();if(/^[{[]/u.test(s))return '';return s.slice(0,1600);}
 function message(m){return m?.hidden?{...m,text:''}:m?.kind==='human'?m:{...m,text:agent(m?.text)};}
 return {envelope,agent,message};
});
