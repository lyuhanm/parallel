// The common scene renderer is used for visitors, the owner and conversation partners.
// Viewing or animating a portrait does not send a message or trigger an AI request.
(function(){
 'use strict';
 const text=(cn,en)=>v9lang==='en'?en:cn;
 const button=(action,cn,en)=>'<button type="button" data-studio="'+action+'">'+text(cn,en)+'</button>';
 const gestures=()=>button('wave','招手','Wave')+button('nod','点头','Nod')+
    button('cheer','欢呼','Cheer')+button('dance','跳舞','Dance');
 let stage,abort,lastId,weather='clear';
 function reset(){
   abort?.abort();stage?.dispose();stage=null;abort=null;lastId=null;
 }
 function buttons(modal=false){
   return '<div class="campus-actions" data-studio-at="'+(modal?'lifeModalScene':'lifeScene')+'">'+
      (modal?gestures():button('wave','招手','Wave')+button('full','全身','Full body'))+
      (modal?button('save','留影','Photo'):button('open','动作与留影','Actions & photo'))+
      (!modal?button('day','分身日程','My day'):'')+'</div>';
 }
 function intro(){
   const item=(id,cn,en,more,desc)=>'<button type="button" data-studio="'+id+'"><span><strong>'+text(cn,en)+'</strong><small>'+text(more,desc)+'</small></span><span aria-hidden="true">→</span></button>';
   return `<div class="campus-intro">
     <div class="campus-choices">
       ${item('map','去像素校园','Explore the pixel campus','跟着小人逛校园，点自己回到 3D。','Follow your avatar. Tap it to return to 3D.')}
       ${item('try','去试衣间','Try on an outfit','选发型、服饰和身形，地图上也能看到。','Change your look here and on the map.')}
       ${item('sample','面对面聊天示例','Preview a conversation','看两位示例人物的表情和口型。','Watch two sample avatars take turns speaking.')}
       ${item('day','安排分身的一周','Plan a week','试着给分身留句话，看它如何安排生活。','Leave a note and see how it changes the plan.')}
     </div>
     <div class="v9-actions"><button class="primary" data-nine="login">${text('登录后开始','Sign in to begin')}</button>
       <button class="secondary" data-nine="scene">${text('放大近景','Open close-up')}</button></div>
   </div>`;
 }
 async function sample(){
   const visitor=look();
   if(!visitor)return;
   const friend=visitor.appearance.hairStyle==='curly'?'bob':'curly';
   openModal(text('面对面聊天示例','Conversation preview'),
     '<div class="campus-duet" id="campusSample"></div><p class="campus-line" aria-live="polite"></p>'+
     '<div class="campus-actions" data-studio-at="campusSample">'+button('sample-next','下一句','Next line')+
     button('wave','招手','Wave')+button('full','全身','Full body')+button('near','近景','Close-up')+'</div>'+
     '<small class="v9-muted">'+text('这段示例只演示表情和口型，不会发送消息。','Scripted animation only. No message will be sent.')+'</small>');
   const ticket=abort=new AbortController(),node=document.getElementById('campusSample');
   const me=text('你','You'),other=text('同学','Classmate');
   const h=await ParallelScene.mount(node,{kind:'idle',environment:'plaza',place:'white',language:v9lang,
     label:text('对话示例','Conversation preview'),name:me,...visitor,chatting:true,duet:true,manual:false,
     participants:[{name:other,appearance:{hairStyle:friend},wardrobe:{top:'hoodie',color:'#b37752'}}],signal:ticket.signal});
   if(ticket.signal.aborted||!node.isConnected||!look()){h.dispose();return;}
   stage=h;h.camera('near');
   const lines=[text('下午想去哪里走走？','Where should we go this afternoon?'),
     text('去湖边吧，听说有野鸭。','Let’s walk to the lake. I heard there are ducks!'),
     text('好呀，我带上相机。','That sounds great. I’ll bring my camera.'),
     text('那我带点吃的，图书馆门口见！','I’ll pack a snack. See you at the library!')];
   let i=0,timer;
   function next(){
     clearTimeout(timer);
     if(ticket.signal.aborted||!node.isConnected)return;
     const line=lines[i];
     node.nextElementSibling.textContent=(i%2?other:me)+(v9lang==='en'?': ':'：')+line;
     h.speak?.(i%2,[...line].length);
     i=(i+1)%lines.length;
     if(i)timer=setTimeout(next,Math.max(2600,650+line.length*90));
   }
   h.nextLine=next;
   ticket.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
   next();
 }
 function chat(){
   return '<div class="campus-actions" data-studio-at="campusDuet">'+button('duet','面对面聊天','Face-to-face')+
      button('note','只给分身','Private note')+button('day','查看日程','My day')+'</div>'+
      '<div id="campusDuet" class="campus-duet" hidden></div>';
 }
 function message(row,first){
   if(!row||row.id===lastId)return;
   lastId=row.id;
   if(first||row.hidden||!stage||!row.text)return;
   stage.speak?.(row.sender===v9Me()?0:1,[...String(row.text)].length);
 }
 async function show(node,peer,solo=false){
   const valid=v9AvatarSession(),auth=new AbortController();
   abort?.abort();stage?.dispose();stage=null;abort=auth;
   const {signal}=auth;
   const env=solo?peer:state.profile;
   const h=await ParallelScene.mount(node,{
     kind:'idle',environment:'plaza',place:'white',language:v9lang,
     label:solo?text('分身近景','Avatar portrait'):text('面对面聊天','Face-to-face'),
     name:env.name,appearance:solo?env.appearance:env.avatarMeta?.appearance,
     wardrobe:env.wardrobe,participants:solo?[]:[peer],id:solo?env.id:undefined,
     manual:false,chatting:!solo,duet:!solo,remoteOnly:solo,remote:solo?peer:null,
     peerSession:valid,signal
   });
   if(!valid()||!node.isConnected||signal.aborted){h.dispose();return;}
   stage=h;
   h.camera('near');
 }
 function peer(p){
   const content=document.querySelector('#modal');
   if(!content||!p)return;
   const anchor=content.querySelector('p');
   if(!anchor)return;
   const node=document.createElement('div');
   node.id='campusPeer';node.className='campus-duet';
   anchor.before(node);
   const controls=document.createElement('div');
   controls.className='campus-actions';controls.dataset.studioAt=node.id;
   controls.innerHTML=button('near','近景','Close-up')+button('face','脸部','Face')+button('full','全身','Full body');
   node.after(controls);
   show(node,p,true).catch(()=>{});
 }
 // A visitor's choices live for this visit only, independently of any saved profile.
 const styles=[
   ['long','长发','Long hair','#fdd1b3','#5f3e30'],['short','短发','Short hair','#f9cca8','#342e2d'],
   ['bob','齐耳短发','Bob','#facdaa','#43312d'],['curly','卷发','Curls','#d09772','#573c2e'],
   ['tied','马尾','Ponytail','#ffdbbd','#402d28'],['short','短发眼镜','Short hair with glasses','#f9cca8','#342e2d',true],
   ['long','长发眼镜','Long hair with glasses','#fdd1b3','#5f3e30',true]
 ];
 let visitorStyle=0,clothes;
 function onIdentity(){reset();visitorStyle=0;clothes=null;}
 function look(){
   if(v9Me()||backend?.authenticated)return;
   const [hairStyle,,,skinColor,hairColor,glasses=false]=styles[visitorStyle];
   clothes??={top:'sweater',color:'#85a38a',bottom:'trousers',bottomColor:'#48536b',shoes:'#fcf5ea',shoeStyle:'sneakers',proportion:'balanced'};
   return {appearance:{hairStyle,skinColor,hairColor,glasses},wardrobe:clothes};
 }
 function guestProfile(){
   const login='<button class="primary" data-nine="login">'+text('登录 / 创建账号','Sign in / create an account')+'</button>';
   const demo=look();
   if(!demo)return '<div class="v9-empty">'+login+'</div>';
   return `<div class="v9-editor campus-fitting"><section data-wardrobe-stage>
     ${v10OutfitCameras()}<div id="wardrobePreview" class="v9-outfit-preview"></div>
     <div class="campus-actions" data-studio-at="wardrobePreview">${gestures()}</div>
     </section><section><h2>${text('试试新造型','Try a new look')}</h2>
     <p class="v9-muted">${text('试穿效果也会出现在校园地图上。刷新页面或登录后会重置。','See this look on the campus map too. It resets when you reload or sign in.')}</p>
     <form class="v9-form" id="visitorLook"><label>${text('示例人物','Sample avatar')}
       <select name="style">${styles.map(([,cn,en],i)=>'<option value="'+i+'" '+(i===visitorStyle?'selected':'')+'>'+text(cn,en)+'</option>').join('')}</select></label>
       ${v9WardrobeFields(demo.wardrobe)}
       <label>${text('身形','Build')}<select name="proportion">${[['petite','娇小','Petite'],['balanced','匀称','Balanced'],['tall','高挑','Tall']].map(([id,cn,en])=>'<option value="'+id+'" '+(demo.wardrobe.proportion===id?'selected':'')+'>'+text(cn,en)+'</option>').join('')}</select></label>
     </form><div class="v9-actions">${button('map','穿这身去校园','Visit campus')}${login}</div></section></div>`;
 }
 document.addEventListener('change',event=>{
   const form=event.target.closest('#visitorLook');
   if(!form||!look())return;
   const data=new FormData(form),index=Number(data.get('style'));
   if(!Number.isInteger(index)||!styles[index])return;
   clothes={...wardrobeFrom(data),proportion:data.get('proportion')};
   const node=document.getElementById('wardrobePreview');
   const handle=node&&ParallelScene.at(node);
   if(visitorStyle===index&&handle?.actor&&node.dataset.previewState==='ready'){
     handle.dress(clothes);
     return;
   }
   visitorStyle=index;
   mountWardrobe('#wardrobePreview',clothes).catch(()=>{});
 });
 document.addEventListener('submit',event=>{if(event.target.id==='visitorLook')event.preventDefault();});
 function guest(){
   if(v9Me()||backend?.authenticated)return;
   const e=window.ParallelDays?.current?.();
   if(!e)return;
   const key=({jog:'run',bike:'walk',pet:'walk',camera:'photo',book:'study',sketch:'art',group:'study',garden:'idle',
     lunch:'meal',dinner:'cook',supper:'meal',ball:'basketball',coffee:'cafe',music:'music'})[e.task]||e.task;
   const pt=places.find(p=>p.id===e.place)||places.find(p=>p.id==='white');
   if(!pt)return;
   const name=text(e.title,({jog:'Morning run',ball:'Basketball',walk:'A campus walk',pet:'Walking together',
      bike:'Ride to the lake',camera:'Campus photography',book:'Reading',study:'Study time',group:'Reading circle',
      sketch:'Visiting an exhibit',coffee:'Coffee break',music:'Live music',garden:'A quiet moment',social:'Coffee with friends',
      picnic:'Picnic',yoga:'Stretching',lunch:'Lunch',dinner:'Making dinner',supper:'Supper',rest:'Resting',sleep:'Good night'})[e.task]||'Campus time');
   return {...Life.TYPES[key],id:'local-'+e.day+'-'+e.i,key,place:pt.id,label:name,en:name,title:name,
     source:'local-simulation',position:{lat:pt.lat,lng:pt.lng},startAt:Date.now(),endAt:Date.now()+60000};
 }
 function save(h){
   if(!h.capture)return;
   const a=document.createElement('a');a.download='parallel-'+Date.now()+'.jpg';
   a.href=h.capture();a.click();
 }
 function click(event){
   const b=event.target.closest('[data-studio]');
   if(!b)return;
   event.preventDefault();
   const action=b.dataset.studio;
   if(action==='try')return render('avatar');
   if(action==='sample')return sample().catch(()=>reset());
   if(action==='sample-next')return stage?.nextLine?.();
   if(action==='map'){if(currentView!=='world')render('world');document.querySelector('.expanded-map')?.scrollIntoView({block:'start'});return;}
   if(action==='day')return window.ParallelDays?.open?.();
   if(action==='note')return window.ParallelDays?.note?.('');
   if(action==='open')return openV9Scene();
   const node=document.getElementById(b.closest('[data-studio-at]')?.dataset.studioAt);
   if(!node)return;
   if(action==='duet'){
     if(!node.hidden){node.hidden=true;reset();node.replaceChildren();b.textContent=text('面对面聊天','Face-to-face');return;}
     if(!v9chat?.other)return;
     const other=v9chat.other;
     const peer={...v9community.world.find(p=>p.id===other.id),...other};
     node.hidden=false;b.textContent=text('收起 3D','Hide 3D');
     show(node,peer).catch(()=>{});
     return;
   }
   const h=ParallelScene.at(node);
   if(!h?.actor)return;
   if(action==='save')return save(h);
   if(['face','near','full'].includes(action))return h.camera(action);
   if(!h.play(action))toast(text('休息时暂时不能做动作。','Gestures are available when awake.'));
 }
 document.addEventListener('click',click);
 window.addEventListener('campus-weather',e=>{weather=e.detail?.sky||'clear';});
 window.addEventListener('campus-day-change',()=>{
   if(v9Me()||backend?.authenticated||currentView!=='world'||!document.querySelector('#modalBackdrop')?.hidden)return;
   const node=document.getElementById('lifeScene');
   if(!node)return;
   const a=lifeNow(),caption=v9Label(a),title=document.querySelector('.v9-live-head h2');
   if(title?.textContent===caption&&node.dataset.activity===a.key)return;
   if(title)title.textContent=caption;
   const tag=document.querySelector('.v9-live-head .v9-chip');
   if(tag)tag.textContent=a.source==='local-simulation'?text('本机模拟','Local simulation'):text('访客体验','Guest preview');
   const detail=document.querySelector('[data-scene-caption]');
   if(detail)detail.textContent=a.reason||a.title||'';
   const location=node.parentElement.querySelector('.scene-place');
   if(location)location.textContent=place(a.place).name;
   mountLifeScene();
 });
 window.ParallelStudio={buttons,chat,message,peer,guest,reset,intro,guestProfile,look,onIdentity,weather:()=>weather};
})();
