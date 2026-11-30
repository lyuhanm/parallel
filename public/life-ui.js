'use strict';
// Free clock-based life continues by wall time; model availability is separate.
const Life=ParallelLife;
let sceneController=null,sceneGeneration=0,lastLifeSlot=null,lifeSyncBusy=false,lifeSyncPending=false;
function lifeState(){
  if(!state.life||state.life.version!==1)state.life={version:1,enabled:false,startedAt:0,lastObservedAt:0,gaps:[],control:{mode:'schedule',version:0}};
  return state.life;
}
function lifeNow(){const now=Date.now(),plan=Life.plan(now,state.profile);return Life.withTransit(Life.activity(now,state.profile,lifeState().control),places,now,plan);}
function lifeEnabled(){return lifeState().enabled&&!state.paused;}
function lifeManual(){return lifeState().control.mode==='human'&&Number(lifeState().control.leaseUntil)>Date.now();}
function lifeStatus(){return state.paused?'分身已暂停':!lifeState().enabled?'生活日程未开启':lifeManual()?'你正在接管':'日程自动进行';}
const homeLocation={id:'home',name:'EVGR',cn:'EVGR 虚拟私人房间',lat:37.426081,lng:-122.157824,kind:'clock',category:'living',theme:'休息',desc:'EVGR 的虚拟私人房间，不是你的真实住址。',action:'休息与充电',official:'https://evgr.stanford.edu/'};
if(!places.some(p=>p.id==='home'))places.push(homeLocation);
if(!places.some(p=>p.id==='evgr'))places.push({...homeLocation,id:'evgr',name:'EVGR',cn:'EVGR 宿舍区',kind:'museum'});
function lifeClock(){return `<span id="lifeClock">${esc(Life.clock().time)}</span><small>STANFORD · ${esc(Life.clock().date)} · 与现实时间 1:1</small>`;}
function collectLifeRecords(now=Date.now()){
  const life=lifeState();if(!life.enabled||state.paused||!life.startedAt)return;
  const finish=Life.between(Math.max(life.startedAt,life.revisionStartedAt||0,life.lastObservedAt-86400000),now,state.profile,life.gaps||[]);
  let changed=false;
  for(const row of finish){const id='life-'+row.id;if(state.episodes.some(e=>e.id===id))continue;
    state.episodes.unshift({id,sequence:Math.max(18,...state.episodes.map(e=>Number(e.sequence||e.id)||0))+1,type:'life',activityKey:row.key,title:row.label+'，是今天的一部分',note:'按已开启的生活日程，在 '+place(row.place).name+' 安排了一段'+row.label+'。这段记录由现实时间推演，没有生成或补编对话。',place:row.place,date:row.date.replaceAll('-','.'),created:new Date(row.endAt).toISOString(),startAt:row.startAt,endAt:row.endAt,source:'schedule',transcript:[]});changed=true;
  }
  life.lastObservedAt=now;state.episodes=state.episodes.slice(0,80);if(changed){state.unread=true;save();syncChrome();}
}
function lifeTimeline(){
  const now=Date.now(),rows=Life.plan(now,state.profile),current=lifeNow();
  return `<div class="life-plan"><div class="life-plan-title"><span>TODAY'S RHYTHM</span><button class="text-button" data-action="lifePreferences">调整节奏 ${icon('edit')}</button></div><h3>生活不止是聊天。</h3><div class="life-plan-list">${rows.filter(a=>a.endAt>now).slice(0,5).map((a,i)=>`<div class="life-plan-item ${i===0?'current':''}"><span class="plan-icon">${icon(a.icon)}</span><div><strong>${esc(a.label)}</strong><small>${esc(place(a.place).name)}</small></div><time>${Life.clock(a.startAt).time}</time></div>`).join('')}</div><div class="life-need-grid"><div><span>身体能量</span><b>${current.key==='sleep'?'恢复中':current.key==='sport'?'消耗后补充':'平稳'}</b></div><div><span>独处与社交</span><b>${['study','sleep','hobby'].includes(current.key)?'自己的时间':'一起体验'}</b></div></div><p class="life-plan-note">这是你的虚拟生活安排，不是斯坦福真实课程或你的真实行踪。</p></div>`;
}
function lifeSceneStage(modal=false){const a=lifeNow();return `<div class="life-scene-wrap ${a.key==='sleep'?'night':''}"><div class="life-scene-stage" id="${modal?'lifeModalScene':'lifeScene'}" role="region" aria-label="分身 3D 生活近景"></div><div class="scene-top"><span class="scene-place">${icon(a.icon)} ${esc(place(a.place).name)}</span><span class="scene-badge">${state.profile.animeAvatar?'<img class="scene-own-avatar" src="'+esc(state.profile.animeAvatar)+'" alt="我的动漫头像标识">':''}3D 模拟场景</span></div><div class="scene-bottom"><span>${icon('locate')} 拖动旋转 · 滚轮缩放</span><div><button data-action="lifeCamera" data-mode="wide" aria-label="查看周围环境">环境</button><button data-action="lifeCamera" data-mode="near" aria-label="放大查看分身">近景</button>${!modal?'<button data-action="lifeSceneModal" aria-label="打开全屏 3D 近景">放大 ↗</button>':''}</div></div>${lifeManual()?`<div class="scene-direction-controls"><button data-action="lifeMove" data-dz="-.25" aria-label="向前移动">↑</button><div><button data-action="lifeMove" data-dx="-.25" aria-label="向左移动">←</button><button data-action="lifeMove" data-dz=".25" aria-label="向后移动">↓</button><button data-action="lifeMove" data-dx=".25" aria-label="向右移动">→</button></div></div>`:''}</div>`;}
function lifeDashboard(){const a=lifeNow(),on=lifeEnabled(),manual=lifeManual();return `<section class="life-dashboard"><div class="life-heading"><div><div class="eyebrow">YOUR DAY, IN PARALLEL</div><h2>另一个你，也在好好生活。</h2></div><div class="life-real-clock">${lifeClock()}</div></div><div class="life-state-bar"><span class="live-badge"><i></i><b id="lifeModeLabel">${lifeStatus()}</b></span><strong id="lifeActivityLabel">${on?esc(a.verb):'先看看，为你安排的今天。'}</strong><div>${!lifeState().enabled?`<button class="primary" data-action="lifeToggle">${icon('play')} 开启生活日程</button>`:manual?`<button class="primary" data-action="lifeRelease">交回日程 ${icon('arrow')}</button>`:`<button class="primary" data-action="lifeTakeover">${icon('users')} 我来接管</button><button class="secondary" data-action="lifeToggle">暂停日程</button>`}</div></div><div class="life-main-grid">${lifeSceneStage()}${lifeTimeline()}</div><div class="life-now-footer"><span id="lifeNowDetail">${esc(a.title)} · ${Life.clock(a.startAt).time}—${Life.clock(a.endAt).time}</span><div><button class="text-button" data-action="lifeLocate">地图里找到我 ${icon('locate')}</button><button class="text-button" data-action="lifeActivity">${manual?'切换我的活动':'选择接下来做什么'} ${icon('arrow')}</button></div></div><p class="life-honest-note">日程按斯坦福现实时间延续，重新打开会恢复当前安排。3D 室内和动作是模拟；真实 AI 决策与对话需要云端服务。</p></section>`;}
const worldBeforeLife=renderWorld;
renderWorld=function(){let html=worldBeforeLife();html=html.replace('让相遇发生，让话题自然延伸。','学习、吃饭、休息、出游。让生活发生，让相遇自然发生。');html=html.replace('<section class="world-stage">',lifeDashboard()+'<section class="world-stage">');html=html.replace('<div class="map-north">','<button class="map-life-close" data-action="lifeSceneModal">'+icon('sparkles')+' 3D 分身近景</button><div class="map-north">');return html;};
const portraitBeforeLife=portraitCard;
portraitCard=function(){return portraitBeforeLife().replace('等待连接',lifeStatus()).replace('探索中',lifeStatus()).replace('虚拟位置：'+esc(place(state.position).name),lifeEnabled()?esc(lifeNow().verb):'生活日程还没有开启');};
const budgetBeforeLife=budgetPanel;
budgetPanel=function(){return budgetBeforeLife().replace(/<div class="autopilot-controls">[\s\S]*?<\/div><\/div>$/,`<div class="autopilot-controls"><button class="${backend?.autopilot?.enabled?'secondary':'primary'}" data-action="autopilot" ${!backend?.ai?.available?'disabled':''}>${icon(backend?.autopilot?.enabled?'pause':'sparkles')}${backend?.autopilot?.enabled?'暂停 AI 决策':'开启 AI 决策与交流'}</button><small>${backend?.ai?.available?'生活日程中的适合时机才会发起模型请求':'云端 AI 未连接；下方生活日程与 3D 可使用'}</small></div></div>`);};
const aiPanelBeforeLife=updateAiPanel;
updateAiPanel=function(){aiPanelBeforeLife();$$('button[data-action="simulate"]').forEach(b=>b.disabled=aiPending||lifeManual()||!backend?.ai?.available);};
episodeCard=function(e,index=0){
  const other=e.person?person(e.person):null,kind=e.activityKey||({green:'study',oval:'walk'}[e.place]||'social'),type=Life.TYPES[kind]||Life.TYPES.social;
  const source=e.type==='ai'?'AI 分身互动':e.type==='ai-life'?'AI 生活决策':e.type==='life'?'日程记录':e.type==='human-life'?'本人接管':'示例故事';
  return `<article class="episode-card"><div class="episode-image event-cover"><img src="${Life.cover(e)}" alt="${esc(type.label)}的动漫场景插画" loading="lazy"><span class="episode-pill">${icon(type.icon)} ${index===0?'你的最新一集':type.label+' · 故事存档'}</span><span class="episode-number">EPISODE ${String(e.sequence||e.id).padStart(3,'0')}</span><span class="image-caption">${esc(type.verb)}</span><span class="image-label">${e.coverImage?'本集 AI 插画':'场景插画'} · ${esc(type.label)}</span></div><div class="episode-body"><div class="episode-meta">${esc(e.date)} · ${esc(place(e.place).name)} · ${source}</div><h2>${esc(e.title)}</h2><p>${esc(e.note)}</p><div class="episode-bottom"><div class="inline-stats"><span>${icon(other?'users':type.icon)} ${other?'与 '+esc(other.name)+' 的相遇':esc(type.label)}</span><span>${icon('clock')} ${e.startAt?Life.clock(e.startAt).time+'—'+Life.clock(e.endAt).time:'虚拟生活片段'}</span></div><button class="primary" data-action="story" data-id="${esc(e.id)}">看这一集 ${icon('arrow')}</button></div></div></article>`;
};
const storyBeforeLife=openStory;
openStory=function(id,part=0){const e=state.episodes.find(x=>String(x.id)===String(id));if(!e)return;
  if(!['life','human-life','ai-life'].includes(e.type)){storyBeforeLife(id,part);const cover=$('.modal-cover');if(cover){cover.style.backgroundImage=`url("${Life.cover(e)}")`;cover.style.backgroundSize='cover';cover.style.backgroundPosition='center';}return;}
  openModal(esc(e.title),`<div class="story-date">${esc(e.date)} · ${Life.clock(e.startAt).time}—${Life.clock(e.endAt).time} · ${esc(place(e.place).name)}</div><div class="conversation-banner">${e.type==='human-life'?'这是你接管分身后保存的虚拟活动记录。':e.type==='ai-life'?'这是云端模型选择的虚拟活动计划，不表示真人经历，也不表示计划已经完成。':'这是由已开启日程和现实时间推演的虚拟活动记录。'}配图为场景插画。</div><p>${esc(e.note)}</p><div class="evidence-block"><b>这一段生活的来源</b>活动：${esc(Life.TYPES[e.activityKey]?.label||'生活活动')}<br>记录方式：${e.type==='human-life'?'本人控制':e.type==='ai-life'?'真实模型生成的计划':'日程时钟推演'}<br>开始：${esc(new Date(e.startAt).toLocaleString('zh-CN',{timeZone:Life.ZONE}))}<br>结束：${esc(new Date(e.endAt).toLocaleString('zh-CN',{timeZone:Life.ZONE}))}<br>没有对话原文，所以没有补编聊天。</div><div class="modal-actions"><button class="secondary" data-action="close">返回故事</button><button class="primary" data-action="lifeSceneModal">看看现在的分身 ${icon('arrow')}</button></div>`,`<div class="modal-cover life-story-cover" style="background-image:url('${Life.cover(e)}')"></div>`);
};
const storiesBeforeLife=renderStories;
renderStories=function(){collectLifeRecords();return storiesBeforeLife().replace('把相遇留下来，让关系有前情，也有下一集。','今天学到的、吃过的、走过的。每一种生活，都有自己的画面。').replace('故事应该来自相遇，也应该有据可查。','每一集，都能回到它的来源。').replace('旧故事为本地演示；新 AI 故事保留 API 生成的对话原文。插画只表现气氛，不代表真实事件。','示例故事、日程推演、本人接管与真实模型对话分别标注。插画按活动匹配场景，不代表真人发生过这些事件。');};
const roundBeforeLife=realRound;
realRound=function(destination){return roundBeforeLife(destination||(lifeManual()?lifeNow().place:undefined));};
function disposeLifeScene(){sceneGeneration++;sceneController?.dispose();sceneController=null;}
async function mountLifeScene(selector='#lifeScene'){
  disposeLifeScene();const container=$(selector);if(!container)return;
  const generation=sceneGeneration,a=lifeNow();const handle=await ParallelScene.mount(container,{kind:a.key,label:a.label,outfit:state.profile.outfit,animeAvatar:state.profile.animeAvatar,appearance:state.profile.avatarMeta?.appearance,manual:lifeManual()});
  if(generation!==sceneGeneration||!container.isConnected){handle.dispose();return;}sceneController=handle;if(selector==='#lifeModalScene')handle.camera('near');
}
const renderBeforeLife=render;
render=function(view=currentView){collectLifeRecords();disposeLifeScene();const a=lifeNow();if(lifeEnabled()){state.position=a.place;lastLifeSlot=a.id;}renderBeforeLife(view);updateAiPanel();if(view==='world')mountLifeScene();};
const markersBeforeLife=positionMapMarkers;
positionMapMarkers=function(){markersBeforeLife();if(!lifeEnabled()||!$('#campusMap'))return;const a=lifeNow(),coords=Life.position(a,places,Date.now(),Life.plan(Date.now(),state.profile)),pos=screenPoint(coords.lat,coords.lng),pin=$('.agent-pin.mine');if(pin){pin.style.left=pos.x+'px';pin.style.top=pos.y+'px';pin.title=state.profile.name+' · '+a.verb;pin.dataset.action='lifeSceneModal';pin.removeAttribute('data-nav');pin.setAttribute('aria-label','查看我的分身 3D 近景');const bubble=pin.querySelector('.pin-bubble');if(bubble)bubble.textContent=a.label;}};
const syncBeforeLife=syncChrome;
syncChrome=function(){syncBeforeLife();const mini=$('#miniName small');if(mini)mini.textContent=lifeStatus();};
async function syncLifeControl(){
  if(!backend?.ai?.available)return;if(lifeSyncBusy){lifeSyncPending=true;return;}lifeSyncBusy=true;
  try{const life=lifeState();life.control.version=Math.max(Number(life.control.version||0),Number(backend?.lifeControl?.version||0)+1);const sent={...life.control};save();const result=await api('/api/life/control',{enabled:life.enabled,control:sent,requestId:crypto.randomUUID()});backend.lifeControl=result.control;if(life.control.version===sent.version){life.control=result.control;save();}}
  catch(e){toast('接管状态保存在当前设备。'+e.message);}finally{lifeSyncBusy=false;if(lifeSyncPending){lifeSyncPending=false;syncLifeControl();}}
}
function finishManual(now=Date.now()){
  const life=lifeState(),control=life.control;if(control.mode!=='human')return;
  const end=Math.min(now,control.leaseUntil),a=Life.TYPES[control.activityKey];
  if(a&&end>control.startedAt)state.episodes.unshift({id:'human-'+control.startedAt,type:'human-life',activityKey:control.activityKey,sequence:Math.max(18,...state.episodes.map(e=>Number(e.sequence||e.id)||0))+1,title:'这段'+a.label+'，由你来决定',note:'你接管了分身，并选择了'+a.label+'。这是虚拟活动记录，不代表真人经历。',place:control.place||a.place,date:Life.clock(end).date.replaceAll('-','.'),startAt:control.startedAt,endAt:end,created:new Date(end).toISOString(),source:'human'});
  const gap=(life.gaps||[]).find(g=>g.reason==='human'&&!g.end);if(gap)gap.end=end;
  life.control=Life.resumeControl(control);save();
}
function takeover(){
  const life=lifeState(),a=lifeNow(),now=Date.now();collectLifeRecords(now);
  state.paused=false;
  if(!life.enabled){life.enabled=true;life.startedAt=now;life.lastObservedAt=now;state.paused=false;}
  life.control=Life.startControl(life.control,a,now);life.gaps.push({start:now,reason:'human'});save();syncLifeControl();render('world');toast('你已接管。日程不会替你切换活动；30 分钟后自动交回。');return true;
}
function openActivityPicker(){openModal(lifeManual()?'接下来，由你决定。':'想接管分身，做点什么？',`<p>选择一项活动，进入 30 分钟的本人接管。日程会等你交回控制权。</p><div class="life-activity-choices">${Object.entries(Life.TYPES).map(([id,a])=>`<button class="life-activity-choice" data-action="lifeChoose" data-kind="${id}"><img src="${Life.cover({key:id})}" alt="${esc(a.label)}场景"><span>${icon(a.icon)}${esc(a.label)}</span></button>`).join('')}</div><p class="permission-note">所有活动发生在虚拟世界；选择“课堂”不会报名或进入真实课程。</p>`);}
function openLifePreferences(){const b=Life.bounds(state.profile);openModal('留一点时间，按自己的节奏生活。',`<form id="lifePreferencesForm"><div class="life-preferences-grid"><label>起床时间<input name="wake" type="time" min="06:00" max="10:00" value="${String(Math.floor(b.wake/60)).padStart(2,'0')}:${String(b.wake%60).padStart(2,'0')}" required></label><label>准备睡觉<input name="sleep" type="time" min="21:00" max="23:50" value="${String(Math.floor(b.sleep/60)).padStart(2,'0')}:${String(b.sleep%60).padStart(2,'0')}" required></label></div><label class="photo-consent"><input name="travel" type="checkbox" ${b.travel?'checked':''}>周末允许探索校园周边</label><p>课堂、用餐、学习、运动和休息会组合成一天。你可以随时接管，选择当前想做的事情。</p><p class="permission-note">采用斯坦福当地时间 America/Los_Angeles。十题问卷提供初始节奏；这里的设置优先。</p><div class="modal-actions"><button class="primary">保存生活节奏 ${icon('check')}</button></div></form>`);}
function openSceneModal(){openModal('靠近一点，看看另一个你。',`${lifeSceneStage(true)}<div class="scene-modal-actions"><span>${esc(lifeNow().verb)}</span><button class="primary" data-action="${lifeManual()?'lifeRelease':'lifeTakeover'}">${lifeManual()?'交回日程':'我来接管'}</button><button class="secondary" data-action="lifeActivity">切换活动</button><button class="secondary" data-action="lifeContinueChat" ${backend?.ai?.available?'':'disabled'}>继续 AI 交流</button>${state.profile.animeAvatar&&window.ParallelAuth?'<button class="secondary" data-action="lifeFitAvatar">同步 3D 外观</button>':''}</div><p class="permission-note">3D 角色、室内与动作是模拟场景；校园建筑地图另由真实地理数据提供。</p>`);mountLifeScene('#lifeModalScene');}
const closeBeforeLife=closeModal;
closeModal=function(){const hadScene=!!$('#lifeModalScene');closeBeforeLife();if(hadScene&&currentView==='world')mountLifeScene();};
document.addEventListener('click',event=>{
  const b=event.target.closest('button'),action=b?.dataset.action;
  if(!action?.startsWith('life'))return;event.preventDefault();event.stopImmediatePropagation();
  const life=lifeState();
  switch(action){
    case 'lifeToggle':{const now=Date.now();collectLifeRecords(now);if(life.enabled){finishManual(now);life.enabled=false;life.gaps.push({start:now,reason:'paused'});}else{life.enabled=true;state.paused=false;if(!life.startedAt)life.startedAt=now;life.lastObservedAt=now;const gap=life.gaps.find(g=>g.reason==='paused'&&!g.end);if(gap)gap.end=now;}save();syncLifeControl();render('world');toast(life.enabled?'生活日程已开启，按现实时间 1:1 延续。':'生活日程已暂停。');break;}
    case 'lifeTakeover':closeModal();takeover();break;
    case 'lifeRelease':finishManual();syncLifeControl();closeModal();render('world');toast('控制权已交回生活日程。');break;
    case 'lifeActivity':openActivityPicker();break;
    case 'lifeChoose':{const key=b.dataset.kind;if(!Life.TYPES[key])return;closeModal();if(!lifeManual()){if(!takeover())return;const gap=life.gaps.find(g=>g.reason==='human'&&!g.end);if(gap)gap.end=Date.now();}else finishManual();const now=Date.now();life.control=Life.startControl(life.control,{...Life.TYPES[key],key},now);life.gaps.push({start:now,reason:'human'});save();syncLifeControl();render('world');toast('已选择：'+Life.TYPES[key].label);break;}
    case 'lifeSceneModal':openSceneModal();break;
    case 'lifeFitAvatar':window.ParallelFitAvatar?.();break;
    case 'lifePreferences':openLifePreferences();break;
    case 'lifeContinueChat':{if(!backend?.ai?.available){toast('云端 AI 尚未连接。');return;}if(!lifeManual()&&!takeover())return;const last=state.episodes.find(e=>e.type==='ai'&&e.person&&!state.excluded.includes(e.person));const id=last?.person||visiblePeople()[0]?.id;if(!id){toast('没有获准交流的 AI 伙伴。');return;}if(last&&!state.messages[id]?.length)state.messages[id]=(last.transcript||[]).map(line=>({who:line.who,text:line.text,source:'openai'}));state.friends[id]='connected';save();openChat(id);break;}
    case 'lifeMove':sceneController?.move(Number(b.dataset.dx||0),Number(b.dataset.dz||0));break;
    case 'lifeCamera':sceneController?.camera(b.dataset.mode);break;
    case 'lifeLocate':{const p=Life.position(lifeNow(),places,Date.now(),Life.plan(Date.now(),state.profile));mapCenter=p;mapZoom=18.3;showBuildings3D=true;renderMap();if(vectorMap&&streetReady)decorateRealMap(vectorMap);$('#campusMap')?.scrollIntoView({behavior:'smooth',block:'center'});break;}
  }
},true);
document.addEventListener('submit',event=>{if(event.target.id!=='lifePreferencesForm')return;event.preventDefault();event.stopImmediatePropagation();const form=new FormData(event.target),minute=value=>{const [h,m]=String(value).split(':').map(Number);return h*60+m;};const wake=minute(form.get('wake')),sleep=minute(form.get('sleep'));if(wake<360||wake>600||sleep<1260||sleep>1430){toast('起床设为 06:00—10:00，睡觉设为 21:00—23:50。');return;}collectLifeRecords();state.profile.lifePreferences={wakeMinute:wake,sleepMinute:sleep,weekendTravel:form.get('travel')==='on'};lifeState().lastObservedAt=Date.now();lifeState().revisionStartedAt=Date.now();save();closeModal();render('world');if(backend?.ai?.available)pushProfile().catch(()=>{});toast('新的节奏已保存。');},true);
function tickLife(){
  const now=Date.now(),life=lifeState();
  if(life.enabled){const gap=life.gaps.find(g=>g.reason==='profile-pause'&&!g.end);if(state.paused&&!gap){life.gaps.push({start:now,reason:'profile-pause'});save();}else if(!state.paused&&gap){gap.end=now;save();}}
  if(life.control.mode==='human'&&life.control.leaseUntil<=now){finishManual(life.control.leaseUntil);syncLifeControl();if(currentView==='world'&&$('#modalBackdrop').hidden)render('world');}
  const c=$('#lifeClock');if(c)c.textContent=Life.clock(now).time;
  if(!lifeEnabled())return;const a=lifeNow();state.position=a.place;positionMapMarkers();
  if(lastLifeSlot!==a.id){lastLifeSlot=a.id;collectLifeRecords(now);save();if(currentView==='world'&&$('#modalBackdrop').hidden&&!$('.map-fullscreen'))render('world');}
}
window.addEventListener('storage',e=>{if(e.key!==(window.ParallelStorageKey||'parallel_stanford_v1'))return;try{const incoming=JSON.parse(e.newValue);if(incoming?.version===1&&Number(incoming.life?.control?.version||0)>Number(lifeState().control?.version||0)){state.life=incoming.life;if(currentView==='world')render('world');}}catch{}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){collectLifeRecords();tickLife();}});
setInterval(tickLife,1000);
lifeState();render(currentView);
