'use strict';
let pendingPhoto=null,avatarBusy=false,quizCursor=0,quizChoices=[];
const earlierAvatar=avatar,earlierAvatarPage=renderAvatar;
function derivePersonality(answers){
  const spec=PARALLEL_QUESTIONNAIRE;
  if(!Array.isArray(answers)||answers.length!==10)throw Error('请完成全部 10 道题。');
  const preferences={},groups={'性格':[],'交流方式':[],'生活习惯':[]};
  spec.questions.forEach((q,i)=>{const n=answers[i];if(!Number.isInteger(n)||n<0||n>=q.answers.length)throw Error('问卷选项无效。');const a=q.answers[n];preferences[q.id]={choice:n,label:a.summary,score:a.score};groups[q.group].push(a.summary);});
  return {version:spec.version,preferences,groups,summary:spec.questions.map(q=>preferences[q.id].label).join('；'),sliders:{
    extro:Math.round(preferences.socialStart.score*.6+preferences.energy.score*.4),
    curiosity:Math.round(preferences.depth.score*.45+preferences.experience.score*.55),humor:preferences.expression.score}};
}
avatar=function(p='me'){
  if(p==='me'&&state.profile.animeAvatar)return `<img class="photo-custom generated-avatar" alt="由你的照片生成的动漫分身" src="${esc(state.profile.animeAvatar)}">`;
  // A source photograph never masquerades as a generated anime avatar.
  const oldPhoto=state.profile.photo;state.profile.photo=null;const html=earlierAvatar(p);state.profile.photo=oldPhoto;return html;
};
function personalityCard(){
  const q=state.profile.questionnaire;
  if(!q)return `<section class="personality-profile empty"><div><span class="eyebrow">YOUR PERSONAL RHYTHM</span><h3>让分身知道，你怎样与世界相处。</h3><p>10 个日常情境，留下你的性格、交流方式与生活节奏。</p></div><button type="button" class="secondary" data-action="quiz">开始 10 道题 ${icon('arrow')}</button></section>`;
  let d;try{d=derivePersonality(q.answers);}catch{return '';}
  return `<section class="personality-profile"><div class="personality-title"><div class="eyebrow">YOUR PERSONAL RHYTHM</div><h3>这是你的节奏，没有标准答案。</h3><button type="button" class="text-button" data-action="quiz">重新校准 ${icon('edit')}</button></div><div class="personality-groups">${Object.entries(d.groups).map(([group,labels],i)=>`<div><span class="personality-symbol">${['✦','◌','☾'][i]}</span><h4>${group}</h4>${labels.map(t=>`<p>${icon('check')}${esc(t)}</p>`).join('')}</div>`).join('')}</div><p class="permission-note">这 10 项偏好会参与分身的开场、回应、相遇规划与生活节奏。下面的滑杆仍可继续校准。</p></section>`;
}
function photoCreationSection(){
  const done=!!state.profile.animeAvatar;
  return `<section class="form-section photo-creation"><h3>${icon('photo')} 把你的样子，带进平行校园。</h3><p class="form-description">统一的柔和校园动漫画风，保留发型、五官轮廓、肤色和眼镜等可见特征。照片只用于外貌，不用于推断性格。</p><div class="avatar-style-strip"><span>PARALLEL CAMPUS STYLE · 01</span><div>${people.map(p=>`<span class="avatar small">${earlierAvatar(p)}</span>`).join('')}</div><small>圆润线条 · 柔和配色 · 统一头像构图</small></div><div class="photo-comparison"><div class="photo-frame"><small>01 / 你的照片</small>${pendingPhoto?`<img src="${esc(pendingPhoto.data)}" alt="仅在当前页面暂存的原照片预览">`:`<div class="photo-empty">${icon('photo')}<span>一张清晰的单人照片</span></div>`}<button type="button" class="secondary" data-action="uploadPhoto">${pendingPhoto?'更换照片':'上传照片'}</button></div><div class="photo-frame anime-frame"><small>02 / 你的动漫分身</small><div class="anime-result">${done?avatar():`<span class="avatar">${avatar()}</span>`}</div><span class="generation-label">${done?'AI 生成 · 校园动漫 01':'同一画风，属于你的样子'}</span></div></div><input type="file" id="photoInput" accept="image/png,image/jpeg,image/webp" hidden><p class="photo-file-note">JPG / PNG / WebP · 最大 10 MB · 浏览器会压缩并移除照片元信息。</p><label class="photo-consent"><input type="checkbox" id="photoConsent">我同意将这张照片发送给 OpenAI，用于生成我的动漫分身。原照片不会写入后端数据库。</label><div class="photo-generate-row"><button type="button" class="primary" data-action="generateAvatar" ${avatarBusy?'disabled':''}>${icon('sparkles')}${avatarBusy?'正在生成，请稍候…':done?'重新生成同画风分身':'生成我的动漫分身'}</button><small>本次保守预留 $1.25，按可核实用量结算。<br>图片与交流共用每周 $10 上限；失败不自动重试。</small></div>${done?`<p class="photo-generated-note">头像已应用于校园地图、故事回放和分身资料。<button type="button" class="text-button" data-action="downloadAvatar">下载头像 ${icon('arrow')}</button></p>`:''}<div class="source-grid compact-sources"><button type="button" class="source-card" data-action="importText">${icon('message')}导入聊天文本<small>只在浏览器提取兴趣线索</small></button><button type="button" class="source-card" data-action="quiz">${icon('quiz')}10 道性格与习惯问卷<small>性格 · 沟通 · 生活节奏</small></button></div><input type="file" id="textInput" accept=".txt,text/plain" hidden><p class="file-status">${state.profile.importSummary?'已确认兴趣摘要：'+esc(state.profile.importSummary):'聊天原文不会发送给 AI；你确认的兴趣和描述可用于分身交流。'}</p></section>`;
}
renderAvatar=function(){
  let html=earlierAvatarPage(),at=html.indexOf('再多一点关于你');
  if(at>=0){const start=html.lastIndexOf('<section class="form-section">',at),end=html.indexOf('</section>',at)+10;html=html.slice(0,start)+photoCreationSection()+html.slice(end);}
  return html.replace('<form id="avatarForm" class="editor-form">','<form id="avatarForm" class="editor-form">'+personalityCard());
};
openQuiz=function(){
  const q=PARALLEL_QUESTIONNAIRE.questions[quizCursor],selected=quizChoices[quizCursor];
  openModal('用 10 个小情境，让分身更懂你。',`<div class="quiz-heading"><span>${esc(q.group)}</span><b>${String(quizCursor+1).padStart(2,'0')} <small>/ 10</small></b></div><div class="quiz-track"><i style="width:${(quizCursor+1)*10}%"></i></div><h3 class="quiz-title">${esc(q.title)}</h3><div class="quiz-answers">${q.answers.map((a,i)=>`<button type="button" class="quiz-option ${selected===i?'selected':''}" aria-pressed="${selected===i}" data-action="quizSelect" data-answer="${i}"><span>${String.fromCharCode(65+i)}</span>${esc(a.label)}${icon(selected===i?'check':'arrow')}</button>`).join('')}</div><div class="quiz-navigation"><button type="button" class="secondary" data-action="quizPrevious" ${quizCursor===0?'disabled':''}>上一题</button><button type="button" class="primary" data-action="quizNext" ${Number.isInteger(selected)?'':'disabled'}>${quizCursor===9?'生成我的性格档案':'下一题'} ${icon('arrow')}</button></div><p class="permission-note">按你大多数时候的自然反应选择。没有正确答案，之后也可以修改。</p>`);
};
async function completeQuiz(){
  const d=derivePersonality(quizChoices);state.profile.questionnaire={version:1,answers:[...quizChoices],completedAt:new Date().toISOString()};Object.assign(state.profile,d.sliders);save();
  render('avatar');openModal('分身开始懂得，你的节奏。',`<div class="quiz-result">${Object.entries(d.groups).map(([g,items])=>`<section><h3>${g}</h3>${items.map(t=>`<p>${icon('check')}${esc(t)}</p>`).join('')}</section>`).join('')}</div><p class="permission-note">结果已保存在浏览器。AI 服务连接后，确认的偏好会用于分身的交流与相遇规划。</p><div class="modal-actions"><button type="button" class="primary" data-action="close">回到我的分身 ${icon('arrow')}</button></div>`);
  try{await pushProfile();toast('10 项偏好已同步到分身的 AI 设定。');}catch{toast('10 项偏好已保存在浏览器；连接 AI 服务后可同步。');}
}
async function readPhoto(file){
  if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('请选择小于 10 MB 的 JPG、PNG 或 WebP 照片。');
  const source=URL.createObjectURL(file),epoch=window.ParallelAuth?.epoch;
  try{const img=new Image();img.src=source;await img.decode();if(epoch!==window.ParallelAuth?.epoch)return;if(img.naturalWidth*img.naturalHeight>25_000_000)throw Error('照片分辨率过大，请先缩小至 2500 万像素以内。');
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const c=canvas.getContext('2d');c.fillStyle='#f4f2e8';c.fillRect(0,0,512,512);
    const scale=Math.min(512/img.naturalWidth,512/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;c.drawImage(img,(512-w)/2,(512-h)/2,w,h);
    let quality=.9,data=canvas.toDataURL('image/jpeg',quality);while(data.length>500_000&&quality>.4){quality-=.1;data=canvas.toDataURL('image/jpeg',quality);}if(data.length>500_000)throw Error('照片压缩未成功，请换一张照片。');
    pendingPhoto={data,name:file.name};captureProfile();render('avatar');toast('照片仅在当前页面预览。确认后再点击生成。');
  }finally{URL.revokeObjectURL(source);}
}
async function generateAvatar(){
  if(avatarBusy)return;if(!pendingPhoto){toast('请先上传一张自己的照片。');return;}if(!$('#photoConsent')?.checked){toast('请先确认照片将发送到 OpenAI，用于生成动漫分身。');return;}
  captureProfile();avatarBusy=true;const epoch=window.ParallelAuth?.epoch,photo=pendingPhoto.data,outfit=state.profile.outfit;render('avatar');
  try{const job=await api('/api/avatar',{photo,outfit,consent:true,requestId:crypto.randomUUID()});if(epoch!==window.ParallelAuth?.epoch)return;toast('正在生成统一画风的分身，请保持页面打开。');const result=await awaitJob(job);if(epoch!==window.ParallelAuth?.epoch)return;
    if(result.source!=='openai-image-edit'||!result.image?.startsWith('data:image/webp;base64,'))throw Error('服务未返回可确认的动漫头像。');
    if(state.profile.animeAvatar!==result.image)window.ParallelWardrobePreview?.reset?.();
    state.profile.animeAvatar=result.image;state.profile.avatarMeta={id:result.avatarId,model:result.model,styleVersion:result.styleVersion,appearance:result.appearance};state.profile.photo=null;save();toast('你的动漫分身已生成，地图和故事头像已更新。');
  }catch(e){toast(e.message);}finally{avatarBusy=false;await refreshBackend();render('avatar');}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(!['quiz','quizSelect','quizPrevious','quizNext','generateAvatar','downloadAvatar'].includes(b.dataset.action))return;
  e.preventDefault();e.stopImmediatePropagation();
  switch(b.dataset.action){
    case 'quiz':captureProfile();quizCursor=0;quizChoices=state.profile.questionnaire?.answers?.length===10?[...state.profile.questionnaire.answers]:Array(10).fill(null);openQuiz();break;
    case 'quizSelect':quizChoices[quizCursor]=Number(b.dataset.answer);openQuiz();break;
    case 'quizPrevious':quizCursor=Math.max(0,quizCursor-1);openQuiz();break;
    case 'quizNext':if(!Number.isInteger(quizChoices[quizCursor]))return;if(quizCursor<9){quizCursor++;openQuiz();}else completeQuiz();break;
    case 'generateAvatar':generateAvatar();break;
    case 'downloadAvatar':{const link=document.createElement('a');link.href=state.profile.animeAvatar;link.download='parallel-my-avatar.webp';link.click();break;}
  }
},true);
document.addEventListener('change',e=>{if(e.target.id!=='photoInput')return;e.stopImmediatePropagation();readPhoto(e.target.files?.[0]).catch(error=>toast(error.message));},true);
// Only the authenticated owner's saved illustration is eligible for the
// portrait card and local fitting. No photo, avatar creation or AI endpoint.
let restoringArtwork;
async function restoreGeneratedAvatar(){
  const uid=window.ParallelAuth?.user?.id,epoch=window.ParallelAuth?.epoch;
  const current=()=>!!uid&&uid===window.ParallelAuth?.user?.id&&epoch===window.ParallelAuth?.epoch&&
    backend?.authenticated&&backend.user?.id===uid;
  if(!current())return;
  const previous=state.profile.animeAvatar,version=state.profile.avatarMeta?.id;
  const imageOK=image=>typeof image==='string'&&/^data:image\/(?:png|webp|jpeg);base64,[a-z0-9+/]+=*$/i.test(image);
  if(version&&version===backend.avatar?.currentId&&imageOK(previous))return previous;
  if(restoringArtwork?.uid===uid&&restoringArtwork.epoch===epoch)return restoringArtwork.promise;
  const ticket={uid,epoch};restoringArtwork=ticket;
  ticket.promise=(async()=>{
    const result=await api('/api/avatar/current');
    if(!current()||previous!==state.profile.animeAvatar||version!==state.profile.avatarMeta?.id)return;
    if(!imageOK(result?.image))return;
    if(previous&&previous!==result.image)window.ParallelWardrobePreview?.reset?.();
    state.profile.animeAvatar=result.image;
    state.profile.avatarMeta={id:result.avatarId,model:result.model,styleVersion:result.styleVersion,appearance:result.appearance};
    save();render(currentView);
    return result.image;
  })().catch(()=>undefined).finally(()=>{if(restoringArtwork===ticket)restoringArtwork=null;});
  return ticket.promise;
}
render(currentView);restoreGeneratedAvatar();
