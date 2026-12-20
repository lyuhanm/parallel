import { createAuthClient } from '@neondatabase/auth';
const auth=createAuthClient(location.origin+'/api/auth');
const t=(zh,en)=>window.ParallelV9?.t(zh,en)??en;
let authUser=null,initializing=true,register=false;
// Same-origin HttpOnly session cookies are validated by Neon on the server.
// API calls need no bearer token in JavaScript or browser storage.
let revoked=false,identityEpoch=0,sessionRequest=null,signingOut=false;
async function syncAccount(){
 if(signingOut)return;
 if(sessionRequest)return sessionRequest;
 const ticket=identityEpoch;
 sessionRequest=(async()=>{try{const result=await auth.getSession({query:{disableCookieCache:true}});if(ticket!==identityEpoch)return;if(result.error)throw Error(t('账号验证暂未完成，请重试。','Account verification could not finish. Please try again.'));await connect(result.data);}finally{sessionRequest=null;}})();return sessionRequest;
}
window.ParallelAuth={onRevoked(){if(revoked||!authUser)return;revoked=true;syncAccount().catch(()=>{}).finally(()=>revoked=false);},sync:syncAccount,async token(){return null;},get epoch(){return identityEpoch;},get user(){return authUser;},get ready(){return !initializing;}};
function accountButton(){let button=document.querySelector('#cloudAccount');if(!button){button=document.createElement('button');button.id='cloudAccount';button.className='secondary cloud-account';document.querySelector('.header-right').prepend(button);}button.textContent=authUser?t('账号 · ','Account · ')+authUser.name:t('登录 / 注册','Sign in / Join');button.setAttribute('aria-label',authUser?t('云端账号','Cloud account'):t('登录或注册云端账号','Sign in or create an account'));}
function guestState(){try{const saved=JSON.parse(localStorage.getItem('parallel_stanford_v1'));return saved?.version===1?{...structuredClone(defaults),...saved,profile:{...defaults.profile,...saved.profile}}:structuredClone(defaults);}catch{return structuredClone(defaults);}}
async function connect(session){
  const previous=authUser?.id||null;authUser=session?.user||null;identityEpoch++;const ticket=identityEpoch;backend=null;if(authUser)revoked=false;window.ParallelStorageKey=authUser?'parallel_user_'+authUser.id:'parallel_stanford_v1';
  state=guestState();
  if(authUser){try{const saved=JSON.parse(localStorage.getItem(window.ParallelStorageKey)||'null');state=saved?.version===1?{...structuredClone(defaults),...saved,profile:{...defaults.profile,...saved.profile}}:structuredClone(defaults);}catch{state=structuredClone(defaults);}state.profile.name=authUser.name||t('我','Me');}
  accountButton();if(previous!==(authUser?.id||null)||identityEpoch===1)window.ParallelV9?.onIdentity?.(authUser?.id||null);await refreshBackend();if(ticket!==identityEpoch)return;
  await adoptCloudProfile();if(ticket!==identityEpoch)return;
  render(currentView);accountButton();window.dispatchEvent(new Event('parallel-cloud-connected'));
}
let adoptedEpoch=-1;
async function adoptCloudProfile(){
 if(!authUser||!backend?.authenticated||backend.user?.id!==authUser.id||adoptedEpoch===identityEpoch)return;
 const ticket=identityEpoch;adoptedEpoch=ticket;
if(backend.profile&&Object.keys(backend.profile).length){state.profile={...defaults.profile,...backend.profile};state.paused=Boolean(backend.profile.paused);state.strangers=backend.profile.strangers!==false;state.excluded=backend.profile.excluded||[];state.friends=backend.profile.friends||{};}
    state.life={...lifeState(),enabled:backend.life?.enabled===true,startedAt:backend.life?.startedAt||0,lastObservedAt:Date.now(),control:backend.lifeControl||{mode:'schedule',version:0}};
    if(backend.avatar?.currentId!==state.profile.avatarMeta?.id){delete state.profile.animeAvatar;delete state.profile.avatarMeta;}
    if(backend.avatar?.appearance&&state.profile.avatarMeta)state.profile.avatarMeta.appearance=backend.avatar.appearance;
    restoreGeneratedAvatar().catch(()=>{});if(ticket!==identityEpoch)return;save();
 if(ticket!==identityEpoch)return;
}

function accountModal(){
 if(authUser){openModal(t('你的云端平行人生','Your cloud parallel life'),`<p>${t('已登录：','Signed in as ')}${esc(authUser.name)}</p><p>${t('分身资料、活动与日志按账号保存。开启相遇后，可与附近真实用户交流。','Your avatar, activities and journals are saved to your account. Enable encounters to meet real users nearby.')}</p><p>${t('所有用户共用每周 $10 AI 额度。','All users share a $10 weekly AI budget.')}</p><button class="secondary" data-cloud="logout">${t('退出账号','Sign out')}</button>`);return;}
 openModal(register?t('创建你的账号','Create your account'):t('登录你的平行人生','Sign in to Parallel'),`<p>${t('登录后先创建动漫形象，再选择你的生活方式。','After signing in, create your anime avatar and choose how it lives.')}</p><form id="cloudAuthForm" class="cloud-auth-form">${register?'<label>'+t('昵称','Nickname')+'<input name="name" autocomplete="nickname" maxlength="40" required></label>':''}<label>${t('邮箱','Email')}<input name="email" type="email" autocomplete="email" required></label><label>${t('密码','Password')}<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="8" required></label><p id="cloudAuthError" role="status" class="cloud-auth-error"></p><div class="modal-actions"><button type="button" class="secondary" data-cloud="switch">${register?t('已有账号，去登录','Already have an account?'):t('第一次来，创建账号','New here? Create an account')}</button><button class="primary">${register?t('创建账号','Create account'):t('登录','Sign in')}</button></div></form><p class="permission-note">${t('登录由 Neon Auth 提供，密码不会被应用记录。','Authentication is provided by Neon Auth. The application does not record your password.')}</p>`);
}
document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.id==='cloudAccount'){accountModal();return;}
  if(b.dataset.action==='pause'&&authUser){e.preventDefault();e.stopImmediatePropagation();state.paused=!state.paused;save();render(currentView);try{await pushProfile();await refreshBackend();toast(state.paused?t('云端分身已暂停。','Your cloud avatar is paused.'):t('已允许云端分身继续。','Your cloud avatar can continue.'));}catch(error){toast(t('云端尚未确认暂停状态。','The cloud could not confirm the pause setting.')+' '+error.message);}return;}
  if(!b.dataset.cloud)return;e.preventDefault();e.stopImmediatePropagation();
  if(b.dataset.cloud==='switch'){register=!register;accountModal();}
  if(b.dataset.cloud==='logout'){
   if(signingOut||!authUser)return;
   signingOut=true;
   b.disabled=true;
   const ticket=++identityEpoch;
   try{
    const result=await auth.signOut();
    if(ticket!==identityEpoch)return;
    if(result?.error||result?.data?.success===false)throw Error('Sign-out failed');
   }catch{
    if(ticket===identityEpoch)toast(t('未能确认退出，请检查网络后重试。','Could not confirm sign-out. Check your connection and try again.'));
    return;
   }finally{
    signingOut=false;
    b.disabled=false;
   }
   closeModal();
   await connect(null);
   toast(t('已退出云端账号。','You are signed out.'));
   return;
  }
  if(b.dataset.cloud==='import'){const old=guestState();state.profile={...old.profile};state.paused=old.paused;state.strangers=old.strangers;state.excluded=old.excluded;state.friends=old.friends;save();await pushProfile();closeModal();render(currentView);toast(t('本设备的访客设定已保存到你的账号。原照片未上传。','This device’s guest settings were saved to your account. Your original photo stayed on this device.'));}
},true);
document.addEventListener('submit',async e=>{if(e.target.id!=='cloudAuthForm')return;e.preventDefault();e.stopImmediatePropagation();const form=e.target,button=form.querySelector('button.primary');button.disabled=true;const values=new FormData(form);
  try{const credentials={email:String(values.get('email')),password:String(values.get('password'))};const response=register?await auth.signUp.email({...credentials,name:String(values.get('name'))}):await auth.signIn.email(credentials);form.querySelector('[name=password]').value='';if(response.error)throw Error(response.error.message||t('登录没有完成。','Sign-in could not finish.'));const session=await auth.getSession();if(!session.data?.user)throw Error(t('请按邮件提示完成验证，再登录。','Verify your email before signing in.'));closeModal();await connect(session.data);toast(t('已连接你的云端分身。','Your cloud avatar is connected.'));}
  catch(error){if(!form.isConnected)return;form.querySelector('#cloudAuthError').textContent=/quota|allowance|resource limit/i.test(error.message)?t('登录服务的项目额度已用尽，暂时无法登录。管理员恢复数据库额度后即可重试，无需修改密码或重新注册。','The sign-in service has reached its project allowance. Try again after the administrator restores database access. You do not need to reset your password or create another account.'):error.message;button.disabled=false;}
},true);
const refreshBeforeCloud=refreshBackend;
refreshBackend=async function(quiet=false){await refreshBeforeCloud(quiet);await adoptCloudProfile();if(backend?.authenticated&&backend.user?.id===authUser?.id){const control=backend.lifeControl;if(control&&Number(control.version)>Number(lifeState().control.version||0)){lifeState().control=control;lifeState().enabled=backend.life?.enabled===true;save();if(currentView==='world'&&!aiPending)render('world');}if(backend.autopilot?.enabled&&!lifeState().enabled){lifeState().enabled=true;lifeState().startedAt=backend.life?.startedAt||Date.now();save();}}accountButton();};
const lifeBeforeCloud=lifeNow;
lifeNow=function(){const a=lifeBeforeCloud(),d=backend?.autopilot?.decision,now=Date.now();if(!lifeManual()&&!state.paused&&backend?.autopilot?.enabled&&d?.startAt<=now&&d.endAt>now&&Life.TYPES[d.activityKey])return {...a,...Life.TYPES[d.activityKey],key:d.activityKey,place:d.place,startAt:d.startAt,endAt:d.endAt,title:d.reason,source:'ai-decision'};return a;};
const statusBeforeCloud=lifeStatus;
lifeStatus=function(){return backend?.autopilot?.enabled&&!lifeManual()&&!state.paused?'云端 AI 自主生活':statusBeforeCloud();};
const collectBeforeCloud=collectLifeRecords;
collectLifeRecords=function(now=Date.now()){if(authUser)return;return collectBeforeCloud(now);};
const avatarBeforeCloud=renderAvatar;
renderAvatar=function(){state.autoInterval=Math.max(30,Number(state.autoInterval)||60);return avatarBeforeCloud().replace('只在本机服务运行、预算充足且你开启授权时执行。关闭浏览器不影响服务；电脑休眠或退出服务后暂停。','登录后，持久云端调度可在关闭网页后继续运行。日程按现实时间推进；休息时不调用 AI。').replace('每隔多久探索一次','AI 决策间隔（云端最短 30 分钟）').replace('<option value="10">10 分钟</option>','').replace('<option value="2">2 分钟</option>','');};
const aiPanelBeforeCloud=updateAiPanel;
updateAiPanel=function(){aiPanelBeforeCloud();const label=document.querySelector('.demo-label');if(label)label.innerHTML='<i></i>'+ (backend?.authenticated?t('云端 AI','Cloud AI'):authUser?t('云端同步中','Syncing cloud'):t('访客预览','Guest'));};
const helpBeforeCloud=openAiHelp;
openAiHelp=function(){helpBeforeCloud();const notes=document.querySelector('#modal .permission-note');if(notes)notes.textContent='已接入账号、Neon 数据库、持久 Workflow 调度与真实 OpenAI 模型。当前伙伴是虚构 AI 角色，多人真人分身尚未开放。周预算为此 App 全体用户的共享限额。';};
accountButton();
let fittingAvatar=false;
window.ParallelFitAvatar=async function(){if(fittingAvatar)return;fittingAvatar=true;toast('正在把动漫头像的可见外观同步到 3D 模型…');try{const result=await api('/api/avatar/appearance',{});if(result.avatarId!==state.profile.avatarMeta?.id)throw Error('头像已在其他页面更新，请刷新后再试。');state.profile.avatarMeta.appearance=result.appearance;save();closeModal();render('world');openSceneModal();toast('3D 外观已匹配动漫头像；这是艺术化模拟。');}catch(error){toast(error.message);}finally{fittingAvatar=false;await refreshBackend();}};
let generatingCover=false;
document.addEventListener('click',async event=>{const b=event.target.closest('button[data-cloud-cover]');if(!b||generatingCover)return;generatingCover=true;b.disabled=true;toast('正在按这一集的事件绘制专属场景…');try{await api('/api/story/cover',{id:b.dataset.cloudCover});await refreshBackend();openStory(b.dataset.cloudCover);toast('这一集的专属场景已保存。');}catch(error){toast(error.message);b.disabled=false;}finally{generatingCover=false;}});
const storyBeforeCloud=openStory;
openStory=function(id,part=0){storyBeforeCloud(id,part);const e=state.episodes.find(x=>String(x.id)===String(id));if(!e||!backend?.authenticated||e.type==='sample')return;const cover=document.querySelector('.modal-cover');if(cover){cover.style.backgroundImage='url("'+Life.cover(e)+'")';cover.style.backgroundSize='cover';cover.style.backgroundPosition='center';}if(!e.coverImage){const button=document.createElement('button');button.className='secondary';button.dataset.cloudCover=e.id;button.textContent='为这一集绘制专属场景';document.querySelector('#modal .modal-actions')?.append(button);}};
syncAccount().catch(()=>{accountButton();}).finally(()=>{initializing=false;render(currentView);});
window.addEventListener('online',()=>{if(authUser)syncAccount().catch(()=>{});});
