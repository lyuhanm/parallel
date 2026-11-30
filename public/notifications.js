/* Two small account-scoped unread dots. No content or credentials in local storage. */
(function(root){
'use strict';
const keys=['stories','friends'],zero=()=>({stamp:0,id:''}),cmp=(a,b)=>Number(a?.stamp||0)-Number(b?.stamp||0)||(String(a?.id||'')>String(b?.id||'')?1:String(a?.id||'')<String(b?.id||'')?-1:0),max=(a,b)=>cmp(a,b)>=0?a:b;
root.ParallelUnreadStore=function(){let owner=null,epoch=0;const latest={},seen={},pending={};const ticket=()=>({owner,epoch});return {
 select(uid){if(uid===owner)return;owner=uid;epoch++;for(const k of keys){latest[k]=zero();seen[k]=zero();delete pending[k];}},ticket,
 apply(uid,data){if(!owner||uid!==owner||!data)return false;for(const k of keys){if(data[k]?.latest)latest[k]=data[k].latest;if(data[k]?.seen)seen[k]=max(seen[k],data[k].seen);}return true;},
 unread(k){return !!owner&&cmp(latest[k],max(seen[k],pending[k]?.cursor||zero()))>0;},
 begin(k){if(!keys.includes(k)||!this.unread(k)||pending[k])return null;const mark={...ticket(),category:k,cursor:{...latest[k]}};pending[k]=mark;return mark;},
 finish(mark,success,data){if(mark.owner!==owner||mark.epoch!==epoch||pending[mark.category]!==mark)return false;delete pending[mark.category];if(success){seen[mark.category]=max(seen[mark.category],mark.cursor);for(const k of keys)if(data?.[k]?.seen)seen[k]=max(seen[k],data[k].seen);}return true;}
};};
if(!root.document)return;
const store=ParallelUnreadStore(),identity=()=>root.ParallelAuth?.user?.id||null,t=(zh,en)=>ParallelV9.t(zh,en);
function paint(){store.select(identity());for(const key of keys){const b=document.querySelector('.sidebar [data-nav="'+key+'"]');if(!b)continue;let dot=b.querySelector('.v39-unread-dot');if(!dot){dot=document.createElement('span');dot.className='v39-unread-dot';dot.setAttribute('role','status');b.append(dot);}const unread=store.unread(key);dot.hidden=!unread;dot.setAttribute('aria-label',key==='stories'?t('有新的完整日志','New completed journal'):t('有新的好友动态','New friend activity'));b.dataset.unread=String(unread);}}
async function opened(view=currentView){paint();if(document.hidden||!keys.includes(view)||!backend?.authenticated||backend.user?.id!==identity())return;const mark=store.begin(view);if(!mark)return;paint();let success=false,data;try{const r=await api('/api/notifications/read',{category:view,cursor:mark.cursor});success=true;data=r.notifications;}catch{}finally{store.finish(mark,success,data);paint();if(success)opened();}}
function sync(){const uid=identity();store.select(uid);if(backend?.authenticated&&backend.user?.id===uid)store.apply(uid,backend.notifications);paint();opened();}
const chrome=v9Chrome;v9Chrome=function(...args){chrome(...args);paint();};
const draw=render;render=function(...args){draw(...args);sync();};
const refresh=refreshBackend;refreshBackend=async function(...args){await refresh(...args);sync();};
const select=ParallelV9.onIdentity;ParallelV9.onIdentity=function(uid){store.select(uid);select(uid);paint();};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)opened();});
root.ParallelUnread={sync,opened};sync();
})(globalThis);
