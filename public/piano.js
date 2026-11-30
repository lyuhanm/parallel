/* Original piano recordings, played with native media for mobile browser support. */
(function(root){
 'use strict';
 const tr=(zh,en)=>root.ParallelV9?.t(zh,en)||(root.ParallelV9?.language==='en'?en:zh);
 const tracks=[{id:'campus',zh:'校园微光',en:'Campus glow'},{id:'rain',zh:'窗边小雨',en:'Rain by the window'}];
 let owner=null,wanted=localStorage.getItem('parallel_piano_enabled')!=='off',manual=false,pending=false,error=false,starting=false,epoch=0,timer;
 let audio,index=Math.min(tracks.length-1,Math.max(0,Number(localStorage.getItem('parallel_piano_track'))||0));
 let volume=Number(localStorage.getItem('parallel_piano_volume')??.28);volume=Math.max(0,Math.min(.65,Number.isFinite(volume)?volume:.28));
 const playing=()=>!!audio&&!audio.paused&&!audio.ended&&audio.readyState>=2;
 const allowed=()=>wanted&&(!!owner||manual);
 function init(){if(audio)return;audio=document.createElement('audio');audio.id='parallelPianoAudio';audio.hidden=true;audio.preload='none';audio.loop=true;audio.setAttribute('playsinline','');audio.src='assets/music/'+tracks[index].id+'.wav';audio.volume=volume;document.body.append(audio);
  audio.addEventListener('playing',()=>{if(!allowed()){audio.pause();return;}clearTimeout(timer);starting=false;pending=false;error=false;update();});
  audio.addEventListener('pause',()=>{if(allowed()&&!document.hidden){pending=true;}update();});
  audio.addEventListener('error',()=>{clearTimeout(timer);starting=false;pending=false;error=true;update();});
  audio.addEventListener('waiting',()=>{if(allowed())starting=true;update();});
 }
 function statusText(){return error?tr('音乐暂未加载成功，请点播放重试。','Music could not load. Tap Play to retry.'):playing()?tr('正在播放 · ','Playing · ')+tr(tracks[index].zh,tracks[index].en):starting?tr('正在加载音乐…','Loading music…'):pending?tr('轻点「播放钢琴」开始音乐','Tap Play piano to start music'):tr('音乐已暂停','Music paused');}
 function attempt(){if(!allowed()||document.hidden)return;init();const ticket=++epoch;error=false;pending=true;starting=true;clearTimeout(timer);update();
  // Call play directly in the gesture. Never await a previous blocked autoplay attempt.
  let result;try{if(audio.error)audio.load();result=audio.play();}catch(e){failed(e,ticket);return;}
  timer=setTimeout(()=>{if(ticket===epoch&&!playing()){starting=false;pending=true;update();}},8000);
  Promise.resolve(result).then(()=>{if(ticket!==epoch)return;if(!allowed()){audio.pause();return;}starting=false;pending=!playing();update();},e=>failed(e,ticket));
 }
 function failed(e,ticket){if(ticket!==epoch)return;clearTimeout(timer);starting=false;if(e?.name==='NotAllowedError'||e?.name==='AbortError'){pending=allowed();error=false;}else{pending=false;error=true;}update();}
 function stop(){epoch++;clearTimeout(timer);starting=false;pending=false;error=false;audio?.pause();update();}
 function automatic(){if(owner&&wanted&&!playing())attempt();}
 function session(uid){const previous=owner;owner=uid||null;if(!owner&&previous){manual=false;stop();}else if(owner)automatic();}
 function choose(v){const next=Math.max(0,Math.min(tracks.length-1,Number(v)||0));if(next===index)return;const resume=allowed()&&(playing()||pending||starting);epoch++;clearTimeout(timer);index=next;localStorage.setItem('parallel_piano_track',String(index));if(audio){audio.pause();audio.src='assets/music/'+tracks[index].id+'.wav';audio.load();}starting=false;pending=false;error=false;if(resume)attempt();else update();}
 function setVolume(v){const n=Number(v);if(!Number.isFinite(n))return;volume=Math.max(0,Math.min(.65,n));localStorage.setItem('parallel_piano_volume',String(volume));if(audio)audio.volume=volume;}
 function chrome(){const header=document.querySelector('.header-right');if(!header)return;let b=document.querySelector('#pianoButton');if(!b){b=document.createElement('button');b.id='pianoButton';b.className='secondary v11-piano';b.onclick=open;header.prepend(b);}b.dataset.audioState=error?'error':playing()?'playing':starting?'loading':pending?'waiting-for-tap':'paused';b.textContent=(playing()?'♫ ':'♪ ')+tr('钢琴','Piano');b.setAttribute('aria-pressed',String(playing()));b.setAttribute('aria-label',tr('钢琴背景音乐设置','Piano background music settings'));}
 function open(){root.openModal(tr('一点钢琴，陪你慢慢生活。','A little piano for your parallel life.'),`<div class="v11-piano-panel"><p>${tr('登录后播放原创钢琴轻音乐。若手机限制自动播放，点一下「播放钢琴」即可。','Original piano plays after sign-in. If your phone limits autoplay, tap Play piano.')}</p><label>${tr('曲目','Track')}<select id="pianoTrack">${tracks.map((t,i)=>`<option value="${i}" ${i===index?'selected':''}>${tr(t.zh,t.en)}</option>`).join('')}</select></label><label>${tr('音量','Volume')}<input id="pianoVolume" type="range" min="0" max=".65" step=".01" value="${volume}"></label><button type="button" class="primary" id="pianoPlay">${playing()?tr('暂停音乐','Pause music'):tr('播放钢琴','Play piano')}</button><p id="pianoStatus" class="v9-muted" role="status">${statusText()}</p></div>`);
  document.querySelector('#pianoVolume').oninput=e=>setVolume(e.target.value);
  document.querySelector('#pianoTrack').onchange=e=>choose(e.target.value);
  document.querySelector('#pianoPlay').onclick=()=>{if(playing()){wanted=false;manual=false;localStorage.setItem('parallel_piano_enabled','off');stop();}else{wanted=true;manual=true;localStorage.setItem('parallel_piano_enabled','on');attempt();}};
 }
 function update(){const b=document.querySelector('#pianoPlay'),status=document.querySelector('#pianoStatus');if(b){b.disabled=false;b.textContent=playing()?tr('暂停音乐','Pause music'):tr('播放钢琴','Play piano');b.setAttribute('aria-pressed',String(playing()));}if(status)status.textContent=statusText();chrome();}
 root.ParallelPiano={chrome,session};
 for(const event of ['pointerdown','keydown'])document.addEventListener(event,e=>{if(e.target?.closest?.('#pianoPlay,#pianoTrack,#pianoVolume'))return;if(pending&&allowed()&&!playing())attempt();},{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&allowed()&&!playing())attempt();});
 root.addEventListener?.('pageshow',()=>{if(allowed()&&!playing())attempt();});
 chrome();if(root.ParallelAuth?.user?.id)session(root.ParallelAuth.user.id);
})(globalThis);
