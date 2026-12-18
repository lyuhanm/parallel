/* Local campus planner. No network, cloud state writes, or AI calls.
 * The anonymous activity catalogue and illustration are shared with the campus prototype. */
(function(window){
'use strict';
// Utility-based agent. One decision per local-time slot. All decisions are
// pure functions of the supplied snapshot and of earlier (immutable) events.
// This module has no transport, storage, permission to speak, or real clock.
const diaryTimes=['07:40','09:30','11:50','14:20','16:10','18:40','20:10','22:15'];
const diaryGoals={balance:'随心探索',learn:'用心学习',move:'多动一动',people:'认识朋友',slow:'好好休息'};
const diarySkies={map:'跟随地图',clear:'晴天',rain:'雨天',snow:'雪天',mixed:'晴雨交替'};
const diaryLikes=['散步','阅读','音乐','咖啡','摄影','慢跑','看展','骑行'];
// time preferences, interest, energy cost (negative for recovery), duration
const diaryActivities={
 jog:['跑两圈','stadium','run',[0,4],5,25,28,'move','out'],
 ball:['去球场打球','stadium','run',[0,1,3,4,6],-1,21,38,'move','out'],
 bike:['骑到湖边','lake','bike',[0,4],7,19,32,'move','out'],
 walk:['沿回廊散步','quad','walk',[0,3,4,6],0,8,24,'move','covered'],
 pet:['陪小伙伴散步','oval','walk',[0,4],0,9,22,'move','out'],
 yoga:['在小屋舒展','evgr','stretch',[0,4,6],5,-8,18,'slow','in'],
 camera:['收集校园光影','rodin','stand',[0,4],4,12,35,'balance','out'],
 study:['窗边自习','green','read',[1,3,6],1,18,56,'learn','in'],
 book:['在书店读小说','bookstore','read',[1,3,6],1,6,38,'learn','in'],
 sketch:['去看新展','cantor','stand',[1,3,4],6,10,46,'learn','in'],
 coffee:['喝一杯热饮','coho','coffee',[0,1,3,4],3,-17,25,'slow','in'],
 music:['听一场小演出','bing','stand',[3,4,6],2,-11,44,'slow','in'],
 garden:['草坪放空','oval','bench',[1,3,4],0,-21,30,'slow','out'],
 social:['去咖啡馆坐坐','coho','coffee',[1,3,4,6],3,-10,34,'people','in'],
 group:['加入读书角','green','read',[1,3,6],1,7,42,'people','in'],
 picnic:['带便当去野餐','oval','picnic',[2],0,-24,45,'slow','out'],
 lunch:['一顿暖午餐','coho','coffee',[2],3,-28,45,'slow','in'],
 dinner:['回家做晚饭','evgr','coffee',[5],-1,-28,45,'slow','in'],
 supper:['听着唱片吃晚餐','coho','coffee',[5],2,-23,44,'people','in'],
 rest:['早点回去歇一歇','evgr','bench',[1,3,4,6],-1,-30,42,'slow','in'],
 sleep:['写完日记，晚安','evgr','read',[7],-1,-35,15,'slow','in']
};
const diaryAffinities={
 lively:['camera','bike','sketch','music','pet'],quiet:['study','book','garden','sketch','music'],
 shy:['book','pet','walk','yoga','camera'],outgoing:['social','group','music','picnic','supper'],
 energetic:['jog','bike','yoga','walk','pet']
};
function diaryHash(s){
 let h=2166136261;
 for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);
 return (h^(h>>>16))>>>0;
}

const CLOCK=window.ParallelLife;
const diaryDate=date=>CLOCK.clock(+date).date;
const stamp=(day,i)=>day+'-'+i;
const minutes=diaryTimes.map(time=>Number(time.slice(0,2))*60+Number(time.slice(-2)));
const instants=new Map();
function diaryAt(date,slot){
 const key=stamp(date,slot);
 if(instants.size>160)instants.clear();
 if(!instants.has(key))instants.set(key,CLOCK.instant(date,minutes[slot]));
 return instants.get(key);
}
// Adjust the candidates in place, after physical constraints. Only catalogue
// strings and opaque source ids may flow back into the saved diary.
function weighDiaryMemories(score,signals,result,{i,pin,reroll,solo,tame,sky,energy,votes,memory}){
 const boundary=!solo&&signals.find(s=>s.kind==='boundary'&&s.key==='boundary:solo');
 const alone=solo||!!boundary;
 const promises=signals.filter(s=>s.kind==='promise'&&s.slot===i);
 const manual=score.find(c=>c.key===pin[i]&&c.key!==reroll[i]&&(!alone||diaryActivities[c.key][7]!=='people'));
 const booked=!alone&&promises.find(s=>s.task!==reroll[i]&&score.some(c=>c.key===s.task));
 const causes=[];
 const explain=(s,why)=>causes.push({s,why});
 const growth=!alone&&!result.some(e=>diaryActivities[e.task][7]==='people')&&signals.find(s=>s.kind==='growth');
 // A remembered hobby isn't an appointment. If it already guided two recent
 // days or this exact time yesterday, give other choices a chance first.
 const recent=memory.slice(-24);
 function flexible(s,task,points){
   const past=recent.filter(e=>e.memoryIds?.includes(s.id)&&
     (s.kind==='growth'?diaryActivities[e.task][7]==='people':e.task===task));
   if(past.length>=2)return 4;
   if(past.at(-1)?.i===i)return 7;
   return points;
 }
 for(const c of score){
   const task=c.key,group=diaryActivities[task][7],n=result.filter(e=>e.task===task).length;
   c.boosts=[];
   const boost=(s,points,why)=>{c.value+=points;c.boosts.push({s,points,why})};
   const matching=signals.filter(s=>s.task===task);
   if(votes[task]!==-1&&task!==reroll[i]&&c!==manual){
     const focus=matching.find(s=>s.kind==='focus');
     if(focus&&n<2)boost(focus,n?48:94,'记得最近要备考，留一段安静的复习时间。');
     const rest=matching.find(s=>s.kind==='mood');
     if(rest&&i===6)boost(rest,134,'最近想放慢节奏，晚上早点回来歇一歇。');
     if(growth&&group==='people'&&i!==5)
       boost(growth,flexible(growth,task,task===growth.task?64:42),'想试着更主动一点，今天先从一次小小的交流开始。');
     const like=matching.find(s=>s.kind==='interest'&&s.weight===1);
     if(like&&!n)boost(like,flexible(like,task,59),'我记得你喜欢这类活动，给「'+c.title+'」留了时间。');
   }
   // Compare against the best unpenalised alternative. A dislike is a reason
   // only when it actually displaced a choice, never on every following slot.
   c.beforeAvoid=c.value;
   if(boundary&&group==='people'){
     c.avoid=boundary;c.value=-Infinity;
   }else if(c!==manual&&task!==booked?.task&&task!==reroll[i]){
     const dislike=votes[task]!==1&&matching.find(s=>s.kind==='interest'&&s.weight===-1);
     const later=!alone&&matching.find(s=>s.kind==='promise'&&s.slot>i);
     c.avoid=dislike||later;
     if(c.avoid||alone&&promises.some(s=>s.task===task))c.value-=300;
   }
 }
 // Explicit choices outrank a commitment. A manually skipped activity stays
 // out even if there are several agreeing memories. Do not invent a meeting.
 const forced=manual||score.find(c=>c.key===booked?.task);
 if(forced)forced.value=Infinity;
 const preferred=score.reduce((a,b)=>b.beforeAvoid>a.beforeAvoid?b:a);
 if(boundary)for(let k=score.length-1;k>=0;k--)if(score[k].avoid===boundary)score.splice(k,1);
 score.sort((a,b)=>b.value-a.value);
 const choice=score[0];
 if(promises.length){
   const first=promises[0],info=diaryActivities[first.task];
   const accepted=booked&&choice.key===booked.task;
   const conflict=promises.some(s=>s.task!==first.task);
   const note=accepted
     ? conflict?'几件约定撞了时间，先保留最近能安排的一件，其余等你确认。':'记得这个时段有约，先把时间留出来。'
     : alone?'这段时间留给自己，原来的安排暂时搁置。'
     : manual||reroll[i]===first.task?'你调整了这段时间，原来的约定先搁置。'
     : info[8]==='out'&&sky!=='clear'?'天气不适合户外活动，原来的约定等你改期。'
     : info[8]==='out'&&tame?'你希望减少户外活动，原来的约定先搁置。'
     : energy-info[5]<18?'精力不够，原来的约定等你改期。'
     : '原来的约定不适合这个时段，等你重新安排。';
   for(const s of promises)explain(s,note);
   if(boundary)explain(boundary,note);

 }
 if(!forced&&preferred!==choice&&preferred.avoid){
   const s=preferred.avoid;
   explain(s,s.kind==='boundary'?'这段时间想独处，给自己留一会儿清静。'
     :s.kind==='promise'?'稍后已有安排，这会儿先做点别的。'
     :'记得你不太想「'+preferred.title+'」，这次换个选择。');
 }
 if(!forced)causes.push(...choice.boosts.sort((a,b)=>b.points-a.points));
 return causes;
}
function planDiary(input){
 const {day,id,goal='balance',likes=[],style='lively',weather='clear',pet='',recent=[],fixed=[],votes={},solo=false,tame=false,reroll={},pin={}}=input;
 const memory=recent.filter(e=>e.day<day).slice(-48);
 const today=(input.signals||[]).filter(s=>s&&s.id&&!s.cancel&&s.from<=day&&(!s.until||s.until>=day)
   &&(s.kind==='boundary'||Object.hasOwn(diaryActivities,s.task))).sort((a,b)=>(b.at||0)-(a.at||0));
 const result=[];
 for(const [i,time] of diaryTimes.entries()){
   const committed=fixed.find(e=>e.day===day&&e.i===i);
   if(committed){result.push(committed);continue}
   const signals=input.replay?today.filter(s=>!s.at||s.at<=diaryAt(day,i)):today;
   const alone=solo||signals.some(s=>s.kind==='boundary'&&s.key==='boundary:solo');
   const seed=id+'/'+day+'/'+i,rand=k=>diaryHash(seed+'/'+k)/4294967296;
   const sky=weather==='mixed'?['clear','clear','rain','rain','clear','clear','clear','clear'][i]:weather;
   const before=result.at(-1),energy=before?before.energy:84+Math.floor(12*rand('sleep'));
   const active=result.filter(e=>diaryActivities[e.task][7]==='move').length;
   const counts=key=>result.filter(e=>e.task===key).length;
   const score=[];
   for(const [key,[title,place,pose,slots,like,cost,duration,group,where]] of Object.entries(diaryActivities)){
     if(!slots.includes(i)||key==='pet'&&!pet||solo&&group==='people'||where==='out'&&(tame||sky!=='clear'))continue;
     // Preserve the existing schedule exactly until someone brings up ball.
     if(key==='ball'&&pin[i]!==key&&!signals.some(s=>s.task===key&&((s.kind==='promise'&&s.slot===i&&!alone)||
       (s.kind==='interest'&&s.weight===1&&!counts(key)))))continue;
     if(cost>0&&energy-cost<18)continue;
     const scene=[2,5,7].includes(i);
     const reasons=[];
     let value=rand(key)*16;
     const add=(amount,why)=>{value+=amount;if(why&&amount>0)reasons.push([amount,why])};
     if(pin[i]===key)add(300,'你把这件事放进了今天的计划。');
     if(key===reroll[i])add(-500);
     if(!scene){
       if(group===goal&&goal!=='balance')add(24,'你希望我今天「'+diaryGoals[goal]+'」。');
       if(goal==='move'&&key==='yoga'&&(tame||sky!=='clear'))add(22,'不方便出门运动，就在家里活动一下。');
       if(goal==='balance'&&!result.some(e=>diaryActivities[e.task][7]===group))add(6);
       if(likes.includes(like))add(9,'你选的兴趣里有'+diaryLikes[like]+'。');
       if(diaryAffinities[style]?.includes(key))add(11,({lively:'我喜欢给自己找点新鲜事。',quiet:'我喜欢安静地做一件事。',shy:'一个人慢慢来，我更自在。',outgoing:'人多一点的地方让我有精神。',energetic:'动一动最能让我打起精神。'})[style]);
       if(key==='pet'&&pet)add(12,'也想给小伙伴留一点时间。');
       if(i===1&&key==='study')add(7,'早上的精力正适合专注。');
       if(i===6&&key==='music')add(8,'晚上的演出正好赶得上。');
       if(i===4&&key==='camera')add(7,'趁光线还亮，去看看雕塑的影子。');
       if(key==='rest')add(energy<50?32:-20,energy<50?'有点累了，先恢复体力。':'');
       if(energy<59&&cost<0)add(18,'我刚才消耗了不少体力，想缓一缓。');
       if(energy>78&&cost>14)add(6,'现在精力很足。');
       if(energy>86&&cost<0)add(-5);
       if(weather!=='clear'&&sky!=='clear'&&where==='in')add(6,sky==='rain'?'下雨了，我把户外活动换到了室内。':'外面在飘雪，我决定找个暖和的地方。');
       if(active&&group==='move')add(-10*active);
       if(key==='social')add(-4);
       if(votes[key])add(23*votes[key],'我记得你想多安排这件事。');
       add(-43*counts(key));
       if(memory.slice(-8).some(e=>e.task===key))add(-6);
       if(memory.at(i-8)?.task===key)add(-8);
       if(before?.place===place)add(-7);
       if(group==='people'&&result.some(e=>diaryActivities[e.task][7]==='people'))add(-17);
     }else if(i===2&&key==='picnic')add(9,'天气适合在草坪上吃饭。');
     score.push({value,key,place,pose,title,where,duration,cost,reasons:reasons.sort((a,b)=>b[0]-a[0]).map(r=>r[1])});
   }
   const causes=signals.length?weighDiaryMemories(score,signals,result,{i,pin,reroll,solo,tame,sky,energy,votes,memory}):[];
   if(!signals.length)score.sort((a,b)=>b.value-a.value);
   const c=score[0],task=c.key;
   const chapter=memory.concat(result).filter(e=>e.task===task).length;
   const reasons=[...new Set([...causes.map(c=>c.why),...c.reasons])];
   if(!reasons.length)reasons.push(i===7?'给今天留一点收尾的时间。':[2,5].includes(i)?'到饭点了，补充一点体力。':'最近想换个节奏，留一点探索的时间。');
   const event={day,i,time,task,place:c.place,pose:c.pose,title:c.title,sky,duration:c.duration,
    energy:Math.max(0,Math.min(100,energy-c.cost)),start:energy,chapter,reasons:reasons.slice(0,2),alt:score.find(o=>o.key!==task&&o.key!==reroll[i])?.key||'',variant:Math.floor(rand('detail')*6)};
   if(causes.length)event.memoryIds=[...new Set(causes.map(c=>c.s.id))];
   result.push(event);
 }
 return result;
}
// Generate only on the device, by calendar slots. Never fill a time from
// before permission was granted, or retain more than the latest seven dates.
function catchDiary(state,now,make){
 if(!state.enabled||!Number.isFinite(state.cursor)||now<=state.cursor)return 0;
 const at=diaryDate(now),past=[];
 for(let back=6;back>=0;back--){
   const day=CLOCK.addDate(at,-back);
   const due=diaryTimes.map((_,i)=>diaryAt(day,i)).filter(t=>t>state.cursor&&t<=now);
   if(!due.length)continue;
   const existing=state.history.filter(e=>e.day===day);
   const events=make(day,existing,state.history);
   for(const e of events){
     if(!due.includes(diaryAt(day,e.i))||existing.some(r=>r.i===e.i))continue;
     state.history.push(e);past.push(e);
   }
 }
 state.cursor=now;
 const floor=CLOCK.addDate(at,-6);
 state.history=state.history.filter(e=>e.day>=floor).slice(-56);
 return past.length;
}
// Extract a small vocabulary of scheduling hints, not unrestricted facts.
// The caller checks the speaker and visibility. No quote text is copied to a
// label. Always resolve relative dates against the original message's day.
function campusSignals(quote,day){
 if(typeof quote!=='string'||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return [];
 const base=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(base))return [];
 // UTC arithmetic on calendar labels avoids DST gaps and date shifts.
 const shift=n=>new Date(base+n*86400000).toISOString().slice(0,10);
 if(shift(0)!==day)return [];
 const dow=(new Date(base).getUTCDay()+6)%7;
 function dates(s){
   const numeric=s.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]/);
   if(numeric){
     const d=[numeric[1]||day.slice(0,4),...numeric.slice(2).map(x=>x.padStart(2,'0'))].join('-');
     const ms=Date.parse(d+'T00:00:00Z');
     if(d<day||!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==d)return null;
     return {from:d,until:d,token:numeric[0]};
   }
   // “我今天和小周约好明天……” refers to tomorrow; 周 can be a surname.
   const m=[...s.matchAll(/大后天|[今明后][天早晚]|(这|本|下)?个?(?:周|星期|礼拜)([一二三四五六日天末])|(这|本|下)个?(?:周|星期|礼拜)/g)].at(-1);
   if(!m)return {};
   let a,b;
   if(m[0]==='大后天')a=b=3;
   else if('今明后'.includes(m[0][0]))a=b='今明后'.indexOf(m[0][0]);
   else{
     const mon=((m[1]||m[3])==='下'?7:0)-dow;
     if(!m[2]||m[2]==='末'){
       a=Math.max(0,mon+(m[2]?5:0));b=mon+6;
     }else{
       a=mon+'一二三四五六日'.indexOf(m[2]==='天'?'日':m[2]);
       if(a<0&&!m[1])a+=7;
       if(a<0)return null;
       b=a;
     }
   }
   return {from:shift(a),until:shift(b),token:m[0]};
 }
 // The first slot is the activity's normal time when no time was specified.
 const activities=[
   ['ball','打球',/打(?:篮|网|排|羽毛|乒乓)?球|篮球(?!场)|球局|球约|约球/,[4,1,3,0,6]],
   ['study','自习',/自习|复习|学习|去图书馆/,[1,3,6]],
   ['camera','摄影',/摄影|拍照片?|拍风景/,[4,0]],
   ['book','阅读',/看书|读书|阅读|读小说|看小说/,[1,3,6]],
   ['coffee','喝咖啡',/(?:喝)?咖啡(?!馆|店)|喝热饮/,[3,1,4,0]],
   ['jog','跑步',/跑步|慢跑|晨跑/,[0,4]],
   ['bike','骑行',/骑行|骑(?:自行|单)?车/,[4,0]],
   ['walk','散步',/散步|走走/,[3,0,4,6]],
   ['music','听音乐',/听音乐会?|听歌|[听看]演出|音乐会?/,[6,3,4]],
   ['sketch','看展',/看展览?|逛展|看画展/,[3,1,4]],
   ['yoga','做瑜伽',/(?:做|练)?瑜伽|拉伸/,[0,4,6]],
   ['picnic','野餐',/野餐/,[2]],
   ['lunch','吃午饭',/吃午(?:饭|餐)/,[2]],
   ['supper','吃晚饭',/吃晚(?:饭|餐)/,[5]]
 ];
 function timeSlot(s,slots){
   let group;
   if(/清晨|一早|早上|今早|明早/.test(s))group=[0,1];
   else if(/上午/.test(s))group=[1,0];
   else if(/中午|午间/.test(s))group=[2];
   else if(/下午|午后/.test(s))group=/[两二三23]点/.test(s)?[3,4]:[4,3];
   else if(/傍晚/.test(s))group=[4,5];
   else if(/晚上|今晚|明晚|夜里/.test(s))group=[6,5];
   if(!group)return slots[0];
   if(/下午|午后/.test(s)&&!/[一两二三四五1-5]点/.test(s))return slots.find(i=>group.includes(i));
   return group.find(i=>slots.includes(i));
 }
 const result=new Map();
 function add(kind,key,task,label,from,until,slot=-1,weight=1,cancel=false){
   result.set(key,{kind,key,task,label,from,until,slot,weight,cancel});
 }
 function preference(body,when){
   const m=body.match(/^(很喜欢|特别喜欢|最喜欢|比较喜欢|喜欢|热爱|喜爱|最爱|爱好是|爱|想多|讨厌|不太喜欢|不喜欢|不再喜欢|不爱|想少)(.+)$/);
   if(!m)return;
   const weight=/^(?:讨厌|不|想少)/.test(m[1])?-1:1;
   for(const item of m[2].replace(/[了啊呢呀]+$/,'').split(/、|和|还有|以及/)){
     const a=activities.find(([, ,re])=>re.exec(item)?.[0]===item);
     if(!a)continue;
     const [task,name]=a;
     add('interest','interest:'+task,task,(weight>0?'喜欢':'少安排')+name,when.from||day,when.until||'',-1,weight);
   }
 }
 function promise(s,body,when,own){
   if(!when.from||when.from!==when.until||/每(?:周|星期|礼拜)/.test(s)||/没|不(?!去了?$)|别|打算|可能|大概|希望|想|本来|原本|之前|以前|以为|他们|她们|听说/.test(body))return;
   const canceledByMe=own&&/^取消了/.test(body);
   const cancel=canceledByMe||/(?:取消|作废|不去|改天)(?:了|啦)?$/.test(body);
   const explicit=/^(?:们)?(?:(?:跟|和|与|同).{1,12}?)?(?:已经|刚刚|刚才|刚|都|早就)?(?:答应|约好|约了|约定|说好|定好)/.test(body);
   if(!cancel&&(!own||!explicit))return;
   if(cancel&&!explicit&&!canceledByMe&&!/^(?:和.{1,5})?的?(?:一起)?(?:图书馆)?(?:自习|复习|学习|球局|球约|篮球|打(?:篮|网|排|羽毛|乒乓)?球|跑步|看展|野餐|喝?咖啡|散步)(?:的约定|的安排)?(?:取消|作废|不去)/.test(body))return;
   const a=activities.find(([, ,re])=>re.test(body));
   if(!a)return;
   const [task,name,,slots]=a,slot=timeSlot(s,slots);
   if(slot===undefined)return;
   const key='promise:'+task+':'+when.from+':'+slot;
   add('promise',key,task,(cancel?'取消约定 · ':'约好一起')+name,when.from,when.until,slot,1,cancel);
   return result.get(key);
 }
 const text=quote.slice(0,840).normalize('NFKC').replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"/g,'□').replace(/[^\S\n]/g,'');
 for(const sentence of text.split(/(?<=[。!?;\n])/)){
   // Prefer missing a hint to treating a question, someone else's statement
   // or a hypothetical scenario as a commitment.
   if(/[?吗么]|是不是|要不要|能不能|可不可以|如果|假如|假设|要是|比如|举例|例如|据说|听说|听到|告诉我|他说|她说|[“「『":]/.test(sentence))continue;
   let continuing=false,lastPromise;
   for(const s of sentence.replace(/[。!;\n]+$/,'').split(/(?:,)?(?:但是|不过|可是|但)|,/)){
     if(!s)continue;
     if(lastPromise&&/^我?(?:现在|后来|还是|临时|已经)?(?:取消|作废|不去|不想去|改天)了?$/.test(s)){
       lastPromise.cancel=true;lastPromise.label=lastPromise.label.replace('约好一起','取消约定 · ');continue;
     }
     const when=dates(s);
     if(!when||/昨天|前天|上(?:个)?(?:周|星期|礼拜)|去年|以前|过去|曾经|之前/.test(s)){continuing=false;continue}
     const clean=t=>t.replace(/^(?:这段时间|最近|近来|这几天|现在|一直|从小|其实|今天|早上|上午|中午|下午|傍晚|晚上|已经|正在|还|也)+/,'');
     const phrase=clean(s.replace(when.token||'',''));
     const self=/^我/.test(phrase),body=clean(phrase.replace(/^我(?:自己|本人)?/,'')).replace(/^的(?=考试|备考|复习|自习|爱好是|压力|心情|篮球|球局|打球)/,'');
     const own=self||continuing;
     continuing=self&&!/^(?:的|朋友|同学|家人|听|以为|觉得他|觉得她)/.test(body);
     if(self&&!continuing)continue;
     lastPromise=promise(s,body,when,own);
     if(/^(?:这次|期末|期中)?(?:考试|备考|复习)(?:已经)?(?:考完|结束|完成)了?$|^考完(?:试)?了$|^(?:不用|不需要)(?:备考|准备考试|复习)了$/.test(body)){
       add('focus','focus:study','study','备考结束',day,day,-1,1,true);continue;
     }
     if(!own)continue;
     preference(body,when);
     if(/^(?:正|在|忙着|要|得|需要|想|正在|在忙着)?(?:准备(?:期末|期中|下次)?考试|备考|复习(?:功课|考试)?|期末复习)|^(?:快要|快|要|有|就要)(?:期末|期中)?考试/.test(body)&&!/结束|完了|不用|不想|取消|没在/.test(body)){
       add('focus','focus:study','study','想专心备考',day,when.until||shift(6));
     }
     if(/^(?:没(?:有)?压力了|压力(?:已经)?(?:小了|缓解了)|休息好了|不累了|心情好多了)/.test(body)){
       add('mood','mood:rest','rest','已经缓过来了',day,day,-1,1,true);
     }else if(/^(?:感到|感觉|觉得)?(?:(?:考试|备考)?压力(?:有点|有些|比较|好|很|太|特别|非常)?大|很累|好累|累(?:了|$)|有点累|太累|有些累|心情(?:不好|低落|很差)|焦虑|疲惫|(?:很想|想|需要|打算)(?:早点|早些|好好|多|先)?(?:休息|睡觉|早睡|睡$|放松))/.test(body)){
       add('mood','mood:rest','rest','想多休息一会儿',when.from||day,when.until||shift(2));
     }
     if(/^(?:想|只想|希望|需要|打算|要)(?:留点时间)?(?:一个人|自己待|独处)|^(?:可能|大概)?(?:没(?:有)?(?:时间|空)(?:出去|出门|见|聚|玩|社交)|(?:不想|想少)(?:出门|出去|社交|见人|见朋友|聚会)|不约了)/.test(body)){
       add('boundary','boundary:solo','','想留点时间独处',when.from||day,when.until||shift(2),-1,-1);
     }
     if(/^(?:想|希望|打算|决定)(?:慢慢|试着|尝试|让自己|变得|变|更|多|主动|去)*(?:外向|(?:认识|结?交)(?:一些|更多|几个|新)*朋友|社交|和人聊天)/.test(body)){
       add('growth','growth:social','social','想多认识新朋友',when.from||day,when.until||shift(13));
     }
   }
 }
 return [...result.values()];
}
function diaryVoice(e,events){

 const {task,sky,variant:v,chapter:n}=e;
 const petName='小伙伴';
 const today=events.filter(o=>o.i<e.i),rain=sky==='rain',snow=sky==='snow';
 const earlier=today.at(-1),subject=today.find(o=>['study','book','camera','jog','sketch','music','bike','pet'].includes(o.task));
 const detail={
   ball:['练了一会儿运球。球落在地上，和脚步慢慢合上了节拍。','第一球碰到了篮框。换了个角度，再投一次，这次进了。'],
   jog:['跑完第一圈时刚好听见钟声。我把第二圈留给了风。','最外面那条跑道没人。慢慢跑了两圈，呼吸终于跟上脚步。','今天试着跑直道、走弯道。最后一段反而最轻快。'],
   walk:rain?['雨水顺着瓦檐一滴一滴落下来。我沿着拱廊走，鞋子一点都没湿。']:snow?['沿着回廊看雪，走到尽头，栏杆已经变白了。']:['我踩着一格一格的拱门影子走，差一点就走过头了。','绕了条不熟的路，发现一张能看见钟楼的长椅。'],
   pet:[petName+'在草地上追一片叶子。每次风停下来，它也跟着停。','本来想抄近路，'+petName+'偏要绕着草坪再走一圈。'],
   yoga:['把地毯空出来，伸伸肩膀，跟着窗外的树枝一起摇了几下。','转了转脖子，慢慢把手举过头顶。背终于没那么僵了。'],
   bike:['骑到湖边才发现，车铃声会把草丛里的小鸟吓一跳。回来时就没再按了。','顺着湖边的小路骑了一段。上坡有点累，下坡那一阵风值得。'],
   camera:['等了一阵才拍到那只停在雕塑上的小鸟。它比我还会挑角度。','今天只拍影子。换了三个角度，同一座雕塑变成三张完全不同的脸。'],
   study:rain?['挑了窗边的座位。雨点敲在玻璃上，刚好陪我理完一页笔记。']:['关掉所有提醒，把昨天没弄明白的地方重新画成一张图。','把最难的题拆成三步，刚写完最后一行，旁边的台灯亮了。'],
   book:['翻开一本旧小说，里面夹着一张过期的车票。我在想它从哪里来。','随手翻到第十七页，第一句话就让我舍不得把书放回去。'],
   sketch:['在一幅蓝色的画前站了好久。退后两步，才看清里面有一艘小船。','速写本快画满了。今天给最后一页留了一扇美术馆的窗。'],
   coffee:rain?['雨越下越大。坐在屋檐下捧着杯子，看水洼里的红瓦被雨点打散。']:snow?['进门时眼镜上全是雾。点了一杯热可可，等窗外的雪慢慢停。']:['今天没找插座，只找了一张晒得到太阳的小桌。慢慢喝完了这杯。','杯子上画了一颗歪歪的小星星。我把它描在了日记里。'],
   music:['第一首曲子的开头像在下雨，到了结尾却像天晴了。','散场后，走廊里还有人哼着最后那段旋律。我也记住了。'],
   garden:['躺在草地上，看云从一只兔子慢慢变成一艘船。','在树荫底下坐了一会儿。什么都没做，倒觉得充满了电。'],
   social:['找了张长桌，听大家讨论周末的跳蚤市场。下次也想带本书去换。','在咖啡馆的留言板上发现一张手绘校园地图，拐角处还画了一只猫。'],
   group:['今天的读书角只讨论一页。听完大家的想法，我又把那页翻了一遍。','围着圆桌坐下，读完一篇很短的故事。有人把结尾读成了一个问题。'],
   picnic:['把便当摊在草地上，差一点让风把餐巾带走。','树荫刚好够铺一张小毯子。我把最后一块橙子留到饭后。'],
   lunch:['午餐选了一碗热汤。吃到一半才发觉，自己已经饿了好久。','找了个靠窗的位置，慢慢把午饭吃完，给下午留点力气。'],
   dinner:['把冰箱里的番茄全用上了。晚饭只有一盘意面，厨房却香了好久。','把桌子收拾干净，给自己煎了一只边缘酥脆的蛋。'],
   supper:['唱片放到第二面的时候，晚餐也刚好上桌。','晚饭配了一张老唱片。鼓点一响，连手指都开始敲桌子。'],
   rest:['把窗帘拉到一半，小睡了一会儿。醒来时，窗框的影子已经走到床脚。','不赶下一站了。换上拖鞋，窝在沙发上听了会儿风。'],
   sleep:[subject?'临睡前又想起「'+subject.title+'」那一刻，给它画了颗小星星。明天见。':'把这一天折进日记，关灯。明天醒来再看看窗外的天气。']
 };
 if(n>1&&task==='book')return ['终于翻到了书里夹着车票的那一页。把车票换成了自己的书签。','今天试着猜结局。我把答案写在书签背面，等读完再看。','读完这本小说，走到门口又折回去，想找同一个作者的下一本。'][n%3];
 if(n>1&&task==='study')return ['合上笔记，凭记忆把整张图复原了一遍。还有两条线没接上。','把上回卡住的地方单独写在一张小卡片上，终于想通了。','翻回这一周最早的一页，那些问号已经被我一个一个划掉了。'][n%3];
 if(n>0&&task==='book')return '上回读到一半的那本小说还在。我又读了一章，把书签往后挪了挪。';
 if(n>0&&task==='jog')return '又绕了两圈。第一圈特意跑慢一点，第二圈就还有力气抬头看看天。';
 if(n>0&&task==='music')return '这段旋律我好像在哪儿听过。翻翻日记，原来上次散场时我还哼了一路。';
 if(n>0&&task==='camera')return '又来拍同一座雕塑。和上次的影子对比了一下，季节真的在悄悄移动。';
 if(n>0&&task==='study')return '我带上了上次的笔记，试着不看答案又做了一遍。这次只卡在最后一步。';
 if(earlier?.sky==='rain'&&sky==='clear'&&diaryActivities[task][8]==='out')return '雨终于停了。'+detail[task][v%detail[task].length];
 return detail[task][v%detail[task].length];
}
// A miniature campus stage painted on an integer grid, using the same
// clothes, accessories, pet and animation clock as the walking map.
function paintDiaryScene(canvas,e,seconds,still=false){
 const g=canvas.getContext('2d'),W=240,H=150;
 g.imageSmoothingEnabled=false;
 const t=still?.62:seconds,round=Math.round;
 let n=1359+e.i*51;
 const dice=m=>Math.floor((n=n*16807%2147483647)/2147483647*m);
 const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h))};
 function oval(x,y,w,h,c){
   for(let j=-h;j<=h;j++){
     const q=round(w*Math.sqrt(1-(j/h)**2));
     rect(x-q,y+j,q*2+1,1,c);
   }
 }
 const night=e.i>=6,late=e.i===5,early=e.i===0,wet=e.sky==='rain',snow=e.sky==='snow';
 const inside=diaryActivities[e.task][8]==='in';
 const cream='#fff0ca',gold='#ffbf59',ink='#503d42',wood='#93543f',brick='#d46844',lit='#ffed9f';
 const sky=night?['#283557','#474d81','#937794','#e49c80']:wet?['#728eaf','#93afc4','#c3d5df','#deedea']:late?['#7971ac','#ef9996','#ffc989','#ffe9a3']:early?['#62aecb','#93d2da','#ffe5af','#fff1c5']:['#51b4d8','#7dcbe1','#b4e4e2','#f9ecc8'];
 const leaves=night?['#173e51','#265664','#477871']:wet?['#244d58','#397766','#7eb38b']:snow?['#416378','#74a6ae','#fffbea']:late?['#5a5351','#b36144','#f8a752']:['#2d5b4e','#529158','#9fc853'];
 const sparkle=(x,y,c)=>{rect(x-2,y,5,1,c);rect(x,y-2,1,5,c)};
 function tree(x,y,h){
   rect(x-3,y-h,7,h,'#634037');rect(x+1,y-h,2,h,wood);
   oval(x,y-h,h*.56,round(h*.52),leaves[0]);oval(x+1,y-h-4,h*.52,round(h*.48),leaves[1]);
   for(let k=0;k<22;k++){
     const u=dice(h)-h/2;
     oval(x+u,y-h*.98-dice(round(h*.42))+Math.abs(u)*.37,dice(6)+3,dice(6)+3,leaves[k%4?1:2]);
   }
 }
 sky.forEach((c,i)=>rect(0,28*i,W,29,c));rect(0,106,W,44,leaves[2]);
 if(!wet&&!snow){
   oval(172,27,13,13,night?'#fff0be':'#fff5b1');
   if(night){oval(167,22,12,12,sky[0]);for(let i=0;i<36;i++)rect(dice(W),dice(49),1,1,lit)}
 }
 for(const [a,b] of [[-9,21],[65,39],[195,12],[126,49]]){
   const x=(a+Math.floor(t*1.5))%275;
   rect(x,b,42,3,sky[3]);rect(x+7,b-3,21,4,sky[3]);rect(x+14,b-6,10,5,sky[3]);rect(x+44,b,6,1,cream);
 }
 for(let i=0;i<14;i++)oval(i*20,86-dice(16),29,22,night?'#414e5d':'#7bb3a2');
 const tower=e.place==='lake'?45:169;
 rect(tower,34,21,57,'#eca972');rect(tower+15,34,6,57,'#bf7557');rect(tower+2,34,2,57,'#ffda91');
 rect(tower-2,49,25,3,cream);
 for(let i=0;i<3;i++){rect(tower+3+i*6,37,3,9,night?lit:ink);rect(tower+4+i*6,36,1,1,ink)}
 rect(tower-2,31,25,3,wood);rect(tower+10,16,1,7,ink);
 for(let i=0;i<11;i++)rect(tower+9-i,20+i,3+2*i,1,i%3?brick:wood);
 for(let i=0;i<17;i++)tree(i*16,93,12+dice(13));
 if(e.place!=='lake'){
   rect(2,70,W,32,'#eab27b');rect(0,67,W,4,'#ffdf9a');
   for(let j=0;j<10;j++){rect(11-j,57+j,218+2*j,1,j%3?brick:wood);for(let x=10;x<230;x+=9)rect(x,57+j,1,1,'#f18a51')}
   for(let x=4;x<W;x+=20){
     oval(x,87,8,13,cream);rect(x-8,87,17,14,cream);oval(x,88,6,11,'#724440');rect(x-6,87,13,14,'#724440');
     rect(x-4,87,9,14,night?gold:'#a56449');rect(x-10,85,4,2,cream);
   }
   rect(0,100,W,3,'#dcb479');rect(0,103,W,47,snow?'#dfedf0':leaves[1]);
 }else{
   rect(0,88,W,33,night?'#3e6282':'#59afbd');
   for(let i=0;i<55;i++)rect((dice(W)+Math.floor(t*4))%W,91+dice(24),2+dice(9),1,'#dff7d8');
   rect(0,118,W,32,leaves[1]);
 }
 if(e.place==='stadium'){
   rect(0,102,W,48,'#ba5940');for(const y of [107,123,145])rect(0,y,W,2,cream);
 }else{
   for(let i=0;i<126;i++)rect(dice(W),107+dice(42),1+dice(3),1,i%5?leaves[2]:cream);
   if(!['picnic','garden','pet'].includes(e.task)){rect(0,118,W,18,'#dfa76c');rect(0,119,W,14,'#f6d397')}
 }
 tree(16,107,58);tree(224,108,61);
 for(const x of [0,22,42,202,228,239]){
   oval(x,145,22,10,leaves[0]);oval(x+2,141,17,8,leaves[1]);
   for(let i=0;i<13;i++)rect(x+dice(30)-15,136+dice(12),2,2,[cream,gold,'#ff8a83',leaves[2]][dice(4)]);
 }
 if(wet||snow){
   for(let i=0;i<78;i++){
     const x=(dice(265)-t*(wet?15:5)%265+265)%265,y=(dice(155)+t*(wet?103:21))%155;
     rect(x,y,snow?2:1,snow?2:5,'#f4fffdc4');
   }
 }
 function plant(x,y){
   rect(x-6,y-11,13,11,brick);rect(x-8,y-13,17,4,'#ffad65');
   for(let i=-1;i<=1;i++){rect(x+4*i,y-24,1,11,leaves[0]);oval(x+i*5,y-24+Math.abs(i)*5,4,7,'#286355');oval(x+i*5-1,y-25+Math.abs(i)*5,3,5,'#77ab5c')}
 }
 function shelves(x){
   rect(x,26,47,80,ink);rect(x+2,28,43,76,'#73463e');
   for(let j=0;j<4;j++){
     const y=43+j*19;
     for(let i=0;i<8;i++){
       const h=8+dice(8),u=x+4+i*5;
       rect(u,y-h,4,h,['#729c98','#f2bb70','#c26144','#95b68b','#eddbb6','#978098'][dice(6)]);
       rect(u+1,y-h+2,2,1,cream);
     }
     rect(x,y,47,3,'#d99359');rect(x,y+3,47,1,ink);
   }
 }
 if(inside){
   const cafe=e.place==='coho',study=['green','bookstore'].includes(e.place),theater=e.place==='bing';
   const wall=theater?'#69495e':night?'#755559':cafe?'#c96c45':'#dfa567';
   rect(0,0,60,111,wall);rect(180,0,60,111,wall);rect(60,0,120,18,wall);
   rect(0,86,W,25,wood);rect(0,108,W,42,'#ca8053');
   for(let i=0;i<6;i++){rect(0,109+i*9,W,1,wood);for(let x=0;x<W;x+=58)rect(x+(i%2)*26,110+i*9,1,8,wood)}
   for(let x=0;x<W;x+=8)rect(x,90,2,15,ink);
   rect(0,86,W,4,'#ffca7f');rect(0,0,W,7,ink);rect(0,7,W,3,'#b96c47');
   for(let x=56;x<=180;x+=31){rect(x,16,5,70,ink);rect(x+1,16,2,70,'#da9155')}
   for(const y of [16,39,83]){rect(56,y,129,4,ink);rect(57,y,127,2,'#f6b672')}
   rect(53,85,135,3,'#fad094');
   oval(120,128,79,17,ink);oval(120,127,78,16,cafe?'#954938':'#3b7973');
   for(let k=0;k<48;k++)rect(119+70*Math.cos(k*.131),126+13*Math.sin(k*.131),2,1,cream);
   if(study){shelves(5);shelves(189);plant(68,109)}
   else if(cafe){
     rect(6,27,44,43,'#894f3e');rect(9,30,38,37,'#244e47');
     for(let i=0;i<5;i++){rect(14,35+i*6,11+dice(9),1,cream);rect(37,35+i*6,4,1,cream)}
     for(let i=0;i<12;i++){rect(i*20,10,20,10,i%2?brick:cream);oval(i*20+10,19,9,6,i%2?brick:cream)}
     rect(0,79,57,29,wood);rect(0,77,58,4,cream);rect(187,72,53,36,wood);rect(185,70,55,4,cream);
     for(let i=0;i<3;i++){oval(195+i*16,65,6,4,gold);rect(189+i*16,68,13,2,cream)}
     plant(41,77);plant(211,108);
   }else if(theater){
     for(let i=0;i<5;i++)for(const x of [i*12,228-i*12])rect(x,8,12,98-i*7,i%2?'#a83f44':'#8d3846');
     for(const x of [32,186]){rect(x,75,23,35,ink);oval(x+11,97,9,9,'#282637');oval(x+11,97,5,5,'#86465b');oval(x+11,82,4,4,gold)}
   }else if(e.place==='cantor'){
     for(const x of [6,187]){
       rect(x,28,47,48,wood);rect(x+2,30,43,44,gold);rect(x+4,32,39,40,cream);
       rect(x+7,35,33,34,'#538997');oval(x+18,49,9,9,x<60?gold:'#f58b81');oval(x+29,59,8,8,'#2a5c58');
     }plant(198,108);
   }else{
     shelves(5);rect(152,80,83,31,'#a34741');rect(150,88,87,14,'#ee9460');rect(154,76,26,15,cream);
     rect(186,29,42,40,ink);rect(190,33,34,32,'#539594');oval(207,45,8,8,gold);rect(190,54,34,11,leaves[2]);
     plant(57,113);plant(223,122);
   }
   for(const x of [72,167]){rect(x,3,1,17,ink);oval(x,23,7,5,lit);rect(x-8,20,17,4,'#db7147');rect(x-5,17,11,4,wood);rect(x-2,25,5,3,cream)}
 }
 if(e.task==='camera'){
   // Sculpture, small bird and matching handheld camera.
   rect(56,102,26,20,'#786864');rect(53,115,32,6,'#bbb19b');rect(54,99,30,5,'#e4d5b1');
   for(let j=0;j<33;j++){
     const x=69+Math.sin(j*.2)*6;
     rect(x-6,98-j,12,1,'#374947');rect(x-5,98-j,5,1,'#689081');
   }
   oval(66,65,9,7,'#253e3d');oval(64,63,7,5,'#628877');
   oval(64,53,6,4,'#455050');oval(67,51,4,4,'#324551');rect(71,51,3,2,gold);
   rect(68,49,1,1,cream);rect(55,51,6,2,'#455050');rect(66,57,1,2,wood);
 }
 if(e.task==='ball'){
   rect(198,60,4,67,ink);rect(191,47,14,25,cream);rect(192,49,10,20,'#82a9ad');rect(192,59,4,9,cream);
   for(let j=0;j<5;j++)rect(173+j*4,71,1,10,cream);
   rect(173,76,17,1,cream);rect(174,81,15,1,cream);rect(170,68,24,3,'#ff7439');
 }
 const move=['jog','bike','walk','pet','ball'].includes(e.task),pace=e.task==='jog'?1.75:1;
 const face=move?1.44:['camera','sketch'].includes(e.task)?-.69:.15;
 const x=e.task==='ball'?107+Math.sin(t*1.5)*16:move&&!still?72+(t*pace*15)%108:120;
 if(e.task==='garden'){rect(96,106,51,5,wood);rect(96,113,51,4,wood);for(const xx of [99,139])rect(xx,117,3,9,ink)}
 oval(x,126,25,4,'#342b383d');
 drawSelf(g,e.pose,face,t*pace,x,127,move?77:82,{pet:e.task==='pet',rain:wet&&!inside,emotion:e.task==='sleep'?'shy':e.task==='music'?'laugh':''});
 if(e.task==='ball'){
   const phase=(t*1.8)%1,by=119-23*4*phase*(1-phase),bx=x+19;
   oval(bx,126,8,2,'#342b3845');oval(bx,by,8,8,'#74392a');oval(bx,by,7,7,'#eb792e');
   rect(bx-7,by-1,15,1,ink);rect(bx-1,by-7,1,15,ink);rect(bx-5,by-4,3,2,'#ffd289');
 }else if(['music','supper'].includes(e.task)){
   for(let i=0;i<3;i++){
     const y=76-(t*9+i*13)%38,u=153+i*8;
     rect(u,y,2,7,cream);rect(u+2,y,3,2,gold);oval(u-1,y+7,2,2,gold);
   }
 }else if(e.task==='camera'){
   const y=t%3>1.5?85:96;
   rect(95,y,23,13,ink);rect(97,y+2,19,7,'#606a72');rect(108,y-2,6,3,ink);rect(107,y+2,4,2,cream);
   oval(99,y+6,6,6,'#303447');oval(99,y+6,4,4,'#85c0bd');oval(99,y+6,3,3,'#233a4d');rect(97,y+4,2,2,cream);
   if(t%3>2.4&&t%3<2.7)sparkle(91,y-2,lit);
 }else if(e.task==='sketch')sparkle(87,68+round(Math.sin(t*3)),lit);
 if(night&&!inside)for(let i=0;i<8;i++)sparkle(dice(W),81+round(Math.sin(t*3+i)*4)+dice(25),lit);
}
const en=()=>typeof v9lang!=='undefined'&&v9lang==='en';
const tr=(zh,english)=>en()?english:zh;
const titleEN={
 jog:'Run two laps',ball:'Shoot some hoops',bike:'Cycle to the lake',walk:'Walk the arcades',pet:'Take a pet walk',
 yoga:'Stretch at home',camera:'Photograph the light',study:'Study by the window',book:'Read at the bookstore',
 sketch:'See an exhibition',coffee:'Warm up with a drink',music:'Catch a concert',garden:'Pause on the lawn',
 social:'Stop by the café',group:'Join a reading circle',picnic:'Have a picnic',lunch:'A warm lunch',
 dinner:'Cook at home',supper:'Dinner and a record',rest:'Take a quiet break',sleep:'Journal before bed'
};
const skyEN={map:'Follow map',clear:'Clear',rain:'Rain',snow:'Snow',mixed:'Passing rain'};
const goalEN={balance:'Explore',learn:'Study',move:'Move',people:'Meet people',slow:'Rest'};
const label=task=>tr(diaryActivities[task][0],titleEN[task]);
const weatherName=sky=>tr(diarySkies[sky],skyEN[sky]);
const category=key=>tr(diaryGoals[key],goalEN[key]);
const esc=value=>String(value??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const narrative={
 jog:'By the second lap my breathing had found a rhythm. I looked up just as the bell rang.',
 ball:'The first shot clipped the rim. I stepped to the left and tried again.',
 bike:'The ride back from the lake was all downhill. I coasted for the last few yards.',
 walk:'I stepped between strips of sunlight and shadow under the arches.',
 pet:'A leaf blew across the path. We followed it for a whole block.',
 yoga:'I cleared a little space by the window and let my shoulders drop.',
 camera:'Three shadows, three frames. It was the same sculpture each time.',
 study:'I turned a difficult page of notes into a little diagram.',
 book:'I found a ticket tucked in an old novel. I wonder where it came from.',
 sketch:'I stepped back from the blue canvas and finally saw the tiny boat.',
 coffee:'There was a crooked star on my cup. I drew it in the margin.',
 music:'The last notes of the concert followed me down the hall.',
 garden:'A cloud turned from a rabbit into a sailboat while I watched.',
 social:'I found a hand-drawn map on the café noticeboard. There was a cat in the corner.',
 group:'Our reading circle only got through one page. I read it again on my way out.',
 picnic:'I picked a shady patch of grass and saved an orange for last.',
 lunch:'I was halfway through the soup before I noticed how hungry I was.',
 dinner:'I used every tomato in the kitchen for one plate of pasta.',
 supper:'The record flipped to side B just as my dinner arrived.',
 rest:'I closed the curtains halfway. When I woke, the light had moved.',
 sleep:'I tucked this day between two pages and turned off the light.'
};
function voice(event,events){
 if(!en())return diaryVoice(event,events);
 if(event.sky==='rain'&&event.task==='walk')return 'Rain dripped off the tiles. My shoes stayed dry under the arcade.';
 if(event.sky==='snow'&&event.task==='coffee')return 'I watched the snow through the steam rising from my cup.';
 if(event.chapter&&event.task==='book')return 'I found my place in the novel and moved the bookmark one chapter along.';
 if(event.chapter&&event.task==='study')return 'I drew the diagram again from memory. Just two gaps this time.';
 return narrative[event.task];
}
// English input is deliberately restricted to explicit first-person phrases.
// The same dated cancellation and preference rules then handle both languages.
function parseNote(text,date){
 if(typeof text!=='string'||!text.trim()||text.length>420)return [];
 const phrases={basketball:'篮球',tennis:'打网球',studying:'学习',study:'自习',photography:'摄影',reading:'阅读',coffee:'咖啡',
   jogging:'慢跑',running:'跑步',cycling:'骑行',biking:'骑行',walking:'散步',music:'音乐',art:'看展',yoga:'瑜伽',lunch:'吃午饭',dinner:'吃晚饭',picnic:'野餐'};
 const results=campusSignals(text,date);
 for(const line of text.toLowerCase().replaceAll('’',"'").split(/[.!;\n]/)){
   const s=line.trim();
   if(!s||/[?"“”]/.test(s))continue;
   let zh='';
   const match=s.match(/^i (like|love|prefer|enjoy|hate|dislike|do not like|don't like|no longer like) ([a-z ]+)$/);
   if(match){
     const items=match[2].split(' and ').filter(k=>Object.hasOwn(phrases,k));
     if(items.length)zh='我'+(/like$/.test(match[1])&&match[1]!=='like'||match[1]==='hate'?'不喜欢':'喜欢')+items.map(k=>phrases[k]).join('和');
   }
   const promise=s.match(/^i (promised|agreed|scheduled|booked|cancelled|canceled) (?:to )?(?:play |go |get |have )?([a-z]+) (today|tomorrow)(?: (morning|afternoon|evening))?$/);
   if(promise&&Object.hasOwn(phrases,promise[2]))zh='我'+(promise[3]==='today'?'今天':'明天')+({morning:'早上',afternoon:'下午',evening:'晚上'}[promise[4]]||'')+(/^cancel/.test(promise[1])?'取消了':'约好')+phrases[promise[2]];
   if(/^i(?: am|'m) (?:really |so )?(tired|exhausted|stressed)$|^i need (?:some )?rest$/.test(s))zh='我想多休息';
   if(/^i (need|want) (some )?(alone time|time alone|time to myself)$/.test(s))zh='我想独处';
   if(/^i want to (make|meet) (new |more )?friends$/.test(s))zh='我想多认识新朋友';
   if(/^i(?: am|'m) (studying|preparing) for (my |an )?(exams?|finals)$/.test(s))zh='我在备考';
   if(zh)results.push(...campusSignals(zh,date));
 }
 return [...new Map(results.map(m=>[m.key,m])).values()].slice(0,12);
}

const owns=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k);
const taskOK=k=>owns(diaryActivities,k);
const today=()=>diaryDate(Date.now());
const dayOK=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s);
const skyOK=s=>['clear','rain','snow'].includes(s);
const owner=()=>typeof v9Me==='function'?v9Me()||null:null;
const namespace=()=>owner()?'account/'+encodeURIComponent(owner()):'guest';
const slotNow=()=>{const {time}=CLOCK.clock();return diaryTimes.findLastIndex(t=>time>=t)};
const keyFor=who=>'parallel-days-v1/'+who;
const ownCloud=()=>owner()&&typeof backend!=='undefined'&&backend?.authenticated&&!backend.stale&&backend.user?.id===owner()?backend:null;
const allowedSignal=(s)=>s&&['interest','focus','promise','mood','growth','boundary'].includes(s.kind)&&
 (s.kind==='boundary'?s.task==='':taskOK(s.task))&&dayOK(s.from)&&(!s.until||dayOK(s.until))&&
 (s.kind==='promise'?diaryActivities[s.task][3].includes(s.slot):s.slot===-1)&&[-1,1].includes(s.weight);
function cleanSignal(s){
 const {kind,task,slot,from,weight}=s;
 const key=kind==='promise'?'promise:'+task+':'+from+':'+slot:kind+':'+(task||'solo');
 return {kind,task,slot,from,weight,until:s.until||'',key,at:s.at,id:'d'+diaryHash(key+'@'+s.at),origin:['chat','story'].includes(s.origin)?s.origin:'note',paused:s.paused===true};
}
function restored(raw){
 const now=Date.now(),saved=raw&&typeof raw==='object'?raw:{};
 const out={enabled:saved.enabled===true,cursor:Number.isFinite(saved.cursor)&&saved.cursor>0?Math.min(now,saved.cursor):now,
  listening:saved.listening===true,useMemory:saved.useMemory!==false,tame:saved.tame===true,solo:saved.solo===true,
  weather:owns(diarySkies,saved.weather)?saved.weather:'map',goal:owns(diaryGoals,saved.goal)?saved.goal:'balance',
  memory:[],votes:{},history:[],changes:{}};
 const floor=CLOCK.addDate(today(),-6),end=CLOCK.addDate(today(),6);
 for(const item of Array.isArray(saved.memory)?saved.memory.slice(-48):[]){
   if(allowedSignal(item)&&Number.isFinite(item.at)&&item.at<=now)out.memory.push(cleanSignal(item));
 }
 for(const [key,v] of Object.entries(saved.votes||{}))if(taskOK(key)&&[1,-1].includes(v))out.votes[key]=v;
 for(const [day,obj] of Object.entries(saved.changes||{})){
   if(!dayOK(day)||day<floor||day>end||!obj)continue;
   const edits={};
   for(const [i,t] of Object.entries(obj))if(/^[0-7]$/.test(i)&&taskOK(t)&&diaryActivities[t][3].includes(+i))edits[i]=t;
   out.changes[day]=edits;
 }
 for(const e of Array.isArray(saved.history)?saved.history.slice(-56):[]){
   if(!e||!dayOK(e.day)||e.day<floor||e.day>today()||!taskOK(e.task)||!diaryActivities[e.task][3].includes(e.i)||
    !skyOK(e.sky)||![e.start,e.energy].every(x=>Number.isInteger(x)&&x>=0&&x<=100)||diaryAt(e.day,e.i)>now)continue;
   const [title,place,pose,,,,duration]=diaryActivities[e.task];
   out.history.push({day:e.day,i:e.i,time:diaryTimes[e.i],task:e.task,place,pose,title,sky:e.sky,start:e.start,energy:e.energy,duration,
    variant:Number.isInteger(e.variant)&&e.variant>=0&&e.variant<6?e.variant:0,chapter:Number.isInteger(e.chapter)?e.chapter:0,
    memoryIds:Array.isArray(e.memoryIds)?e.memoryIds.filter(id=>typeof id==='string'&&/^d\d+$/.test(id)).slice(0,8):[]});
 }
 return out;
}
let user,settings,volatile=false,sky='clear',tab='plan',activeDay='',selected=0,panel,playing=false,frame,stageTimer;
let draft='',notice='',confirmClear=false,previewDay='',nextTick=0;
function persist(){
 if(user!==namespace())return;
 // A forgotten tag cannot be traced through a saved replay either.
 const live=new Set(settings.memory.map(m=>m.id));
 for(const event of settings.history)event.memoryIds=event.memoryIds.filter(id=>live.has(id));
 try{localStorage.setItem(keyFor(user),JSON.stringify(settings));volatile=false}catch{volatile=true}
}
function load(){
 user=namespace();let saved=null;
 try{saved=JSON.parse(localStorage.getItem(keyFor(user)));volatile=false}catch{volatile=true}
 settings=restored(saved);nextTick=0;lastSlot=today()+'-'+slotNow();
}
function stop(){
 clearTimeout(stageTimer);clearTimeout(frame);playing=false;
}
function onIdentity(){
 stop();draft='';confirmClear=false;previewDay='';nextTick=0;notice='';activeDay='';selected=0;tab='plan';
 if(panel?.isConnected){
   panel.replaceChildren();
   if(!document.querySelector('#modalBackdrop')?.hidden)closeModal();
 }
 panel=null;user=null;settings=null;volatile=false;
}
function ensure(){
 if(!settings||namespace()!==user){onIdentity();load()}
}
function changed(){persist();window.dispatchEvent(new Event('campus-day-change'))}
function signals(day=today()){
 ensure();
 if(!dayOK(day)||!settings.useMemory)return [];
 return settings.memory.filter(m=>!m.paused&&m.from<=day&&(!m.until||m.until>=day)).map(m=>({...m}));
}
function companion(){
 const pet=window.ParallelPixelMap?.pet?.();
 return ['cat','corgi','rabbit'].includes(pet)?pet:'';
}
function profileInputs(){
 const cloud=ownCloud();
 // Never read a cached profile from a different account while reconnecting.
 const guest=!owner()&&(typeof backend==='undefined'||!backend?.authenticated);
 const p=cloud?.profile||((cloud||guest)&&typeof state!=='undefined'&&state?.profile?state.profile:{});
 const types=[/散步|walk/i,/书|读|read|books/i,/音乐|music/i,/咖啡|coffee/i,/摄影|photo/i,/慢跑|运动|run|sport|jog/i,/看展|艺术|art|exhibit/i,/骑行|cycling|bik/i];
 const likes=types.flatMap((re,i)=>Array.isArray(p.interests)&&p.interests.some(v=>typeof v==='string'&&re.test(v))?[i]:[]);
 const style=p.extro>68?'outgoing':p.extro<35?'shy':p.curiosity>64?'lively':likes.includes(5)?'energetic':'quiet';
 return {likes,style,pet:companion()};
}
function options(day,history=settings.history,replay=false,without=false){
 const active=without?[]:signals(day);
 return {day,id:user,...profileInputs(),goal:settings.goal,votes:settings.votes,tame:settings.tame,solo:settings.solo,
   weather:settings.weather==='map'?sky:settings.weather,signals:active,replay,
   pin:settings.changes[day]||{},fixed:history.filter(e=>e.day===day),recent:history};
}
function catchUp(){
 ensure();
 if(!settings.enabled){nextTick=0;return false}
 const now=Date.now();
 if(now<nextTick||now<=settings.cursor)return false;
 const nowDay=today(),i=slotNow()+1;
 nextTick=i<diaryTimes.length?diaryAt(nowDay,i):diaryAt(CLOCK.addDate(nowDay,1),0);
 const count=catchDiary(settings,now,(d,fixed,h)=>planDiary({...options(d,h,true),fixed}));
 if(count){
   // Persist only the generated catalogue references needed for replay.
   settings=restored(settings);
   persist();
 }
 return count>0;
}
function plan(day,without=false){
 const history=settings.history.slice();
 let d=today();
 for(let i=0;i<=6;i++,d=CLOCK.addDate(d,1)){
   const picks=planDiary(options(d,history,false,without));
   if(d===day)return picks;
   history.push(...picks);
 }
 return [];
}
function current(){
 catchUp();
 if(!settings.enabled)return null;
 const day=today(),i=slotNow();
 const e=i<0?planDiary(options(CLOCK.addDate(day,-1)))[7]:planDiary(options(day))[i];
 if(!e)return null;
 const {time,task,place,pose}=e;
 // Map weather can be changed after the diary entry was recorded.
 const weather=settings.weather==='map'?sky:settings.weather==='mixed'?e.sky:settings.weather;
 return {day:e.day,i:e.i,time,task,place,sky:weather,pose,title:label(task)};
}
function insert(items,origin){
 catchUp();
 for(const m of items){
   settings.memory=settings.memory.filter(s=>s.key!==m.key);
   if(!m.cancel)settings.memory.push(cleanSignal({...m,at:Date.now(),origin}));
 }
 settings.memory=settings.memory.slice(-48);
 changed();
}
function capture(text){
 ensure();
 if(!settings.listening||!settings.useMemory||!ownCloud())return 0;
 const added=parseNote(text,today());
 if(added.length){insert(added,'chat');if(validPanel()&&tab!=='memory')render()}
 return added.length;
}
function sourceChoices(){
 const cloud=ownCloud();
 if(!cloud)return [];
 const tasks={cafe:'coffee',jog:'jog',hike:'walk',cycling:'bike',basketball:'ball',yoga:'yoga',study:'study',class:'study',coffee:'coffee',walk:'walk',bike:'bike',photo:'camera',art:'sketch',run:'jog',sport:'jog',music:'music',picnic:'picnic',read:'book',book:'book',social:'social',chat:'social'};
 const rows=[],seen=new Set();
 function add(event,story){
   if(!event||event.hidden||event.blocked||event.deleted||event.redacted||event.private||event.shareable===false||event.visible===false)return;
   if(event.uid&&event.uid!==owner())return;
   if(Array.isArray(event.participants)&&!event.participants.includes(owner()))return;
   const key=event.activityKey||event.key;
   if(!owns(tasks,key))return;
   const task=tasks[key];
   if(seen.has(task))return;
   seen.add(task);rows.push({task,story});
 }
 for(const item of (Array.isArray(cloud.life?.todayEvents)?cloud.life.todayEvents:[]).slice(-30).reverse()){
   if(item?.id&&item.id===cloud.life?.activity?.id)continue;
   if(item?.source==='shared-activity'&&Number.isFinite(item.endAt)&&item.endAt<=Date.now()&&!settings.solo)add(item,false);
 }
 for(const diary of (Array.isArray(cloud.sessions)?cloud.sessions:[]).slice(0,20)){
   if(diary?.type==='diary'&&(!diary.endAt||diary.endAt<=Date.now()))add(diary,true);
 }
 return rows.slice(0,5);
}
const reasonPairs=[
 ['你把','You pinned this activity.'],['你希望我','Your current goal calls for this.'],
 ['不方便','A short indoor break keeps you moving.'],['你选的兴趣','This matches an interest on your profile.'],
 ['我喜欢给','It is a chance to try something new.'],['我喜欢安静','Quiet time fits your style.'],
 ['一个人','A solo break fits your style.'],['人多一点','There is room for company here.'],
 ['动一动','A little movement helps you recharge.'],['早上','A good time to focus.'],
 ['晚上','There is a concert this evening.'],['趁光线','There is still light for photos.'],
 ['有点累','Low energy. A short rest should help.'],['我刚才','This is a chance to recover some energy.'],
 ['现在精力','You have energy to spare.'],['下雨','An indoor stop keeps you dry.'],['外面在','A warm stop while it snows.'],
 ['我记得你想','You asked to do this more often.'],['天气适合','It is a good day to eat outside.'],
 ['记得最近','You wanted time to study for exams.'],['最近想放','You asked for an earlier rest.'],
 ['想试着','You wanted more chances to meet people.'],['我记得你喜欢','This matches a saved preference.'],
 ['几件约定','Two plans overlap. Only the latest available one fits.'],
 ['记得这个','You set time aside for this activity.'],['这段时间留','A solo break takes priority over the previous plan.'],
 ['你调整','Your manual choice takes priority.'],['天气不适合','Weather has put an outdoor plan on hold.'],
 ['你希望减少','Your indoor preference takes priority.'],['精力不够','A remembered plan needs more energy.'],
 ['原来的约定','That plan needs a different time.'],['这段时间想','You asked for time alone.'],
 ['稍后','You have plans later today.'],['记得你不太','You asked for less of the first choice.'],
 ['给今天','A little time to close the day.'],['到饭点','A meal will help you recharge.']
];
function why(reason){
 if(!en())return reason;
 return reasonPairs.find(([start])=>reason.startsWith(start))?.[1]||'A little variety keeps the day interesting.';
}
function memoryLabel(m){
 const task=taskOK(m.task)?label(m.task):'';
 if(m.cancel)return tr('取消','Cancel')+' · '+task;
 return ({
   interest:tr(m.weight===1?'偏好':'少安排',m.weight===1?'Enjoy':'Less often')+' · '+task,
   focus:tr('专心备考','Exam preparation'),mood:tr('多休息','More rest'),
   boundary:tr('独处时间','Time alone'),growth:tr('多认识新朋友','Meet new friends'),
   promise:tr('留出时间','Set aside time')+' · '+task+' · '+diaryTimes[m.slot]
 })[m.kind];
}
function placeLabel(key){
 const p=typeof places!=='undefined'&&places.find(row=>row.id===key);
 return p?tr(p.cn,p.name):key;
}
function btn(action,title,value='',selected=false,extra=''){
 return '<button type="button" data-cd="'+action+'" data-choice="'+esc(value)+'" class="'+extra+'" aria-pressed="'+!!selected+'">'+esc(title)+'</button>';
}
const hint=text=>'<p class="cd-hint">'+esc(text)+'</p>';
function drawSelf(g,pose,angle,t,x,y,size,opts){
 if(!window.ParallelPixelMap?.drawSelf?.(g,pose,angle,t,x,y,size,opts)){
   g.fillStyle='#5c4539';g.fillRect(x-11,y-54,22,19);g.fillStyle='#f4d1ab';g.fillRect(x-9,y-47,18,13);
   g.fillStyle='#b2c87a';g.fillRect(x-10,y-33,20,22);g.fillStyle='#4e5861';g.fillRect(x-8,y-11,6,11);g.fillRect(x+2,y-11,6,11);
 }
}
function validPanel(){return panel?.isConnected&&!document.querySelector('#modalBackdrop')?.hidden&&user===namespace()}
function paint(entry){
 clearTimeout(frame);
 const c=panel.querySelector('canvas');
 if(!c)return;
 const still=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const draw=()=>{
   if(!validPanel()||!c.isConnected)return;
   if(!document.hidden&&c.getContext('2d'))paintDiaryScene(c,entry,performance.now()/1000,still);
   if(!still)frame=setTimeout(draw,90);
 };
 draw();
 if(still)window.ParallelPixelMap?.ready?.().then(()=>{if(validPanel()&&c.isConnected)draw()}).catch(()=>{});
}
function tabBar(){
 const tabs={plan:tr('日程','Plan'),journal:tr('回看','Replay'),memory:tr('记忆','Memory'),settings:tr('偏好','Settings')};
 return '<nav class="cd-tabs">'+Object.entries(tabs).map(([key,t])=>btn('tab',t,key,tab===key)).join('')+'</nav>';
}
function dates(){
 return [...new Set(settings.history.map(e=>e.day))].sort().reverse();
}
function schedule(){
 const replay=tab==='journal',start=today();
 const days=replay?dates():Array.from({length:7},(_,i)=>CLOCK.addDate(start,i));
 if(!days.includes(activeDay))activeDay=days[0]||'';
 const events=replay?settings.history.filter(e=>e.day===activeDay):plan(activeDay);
 const top='<section class="cd-activation"><div><b>'+tr('本机模拟','Local simulation')+'</b><small>'+
  tr('按斯坦福时间记录，独立于云端生活。','Stanford time · separate from cloud activity.')+'</small></div>'+
  btn('auto',settings.enabled?tr('暂停','Pause'):tr('开启','Start'),'',settings.enabled,'cd-confirm')+'</section>';
 if(!events.length)return {html:top+'<section class="cd-blank"><b>'+tr('还没有可回看的片段','No local memories to replay yet')+'</b>'+
   hint(tr('开启后，从下一个时段开始记下分身的一天。离线回来时会补齐模拟片段，保留最近 7 天。','Start the simulation to record the next time slot. It catches up when you return and keeps the last seven days.'))+'</section>'};
 if(!events.some(e=>e.i===selected))selected=events[0].i;
 const chosen=events.find(e=>e.i===selected);
 const picker=days.map(d=>{
   const weekday=new Date(d+'T12:00:00Z').getUTCDay();
   const caption=d===start?tr('今天','Today'):tr('周'+'日一二三四五六'[weekday],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][weekday]);
   return '<button type="button" data-cd="date" data-choice="'+d+'" aria-pressed="'+(activeDay===d)+'">'+caption+'<small>'+d.slice(5).replace('-','/')+'</small></button>';
 }).join('');
 const locked=settings.history.some(e=>e.day===activeDay&&e.i===chosen.i);
 const reason=replay||locked?voice(chosen,events):(chosen.reasons||[]).map(why).join(' ');
 const ribbon=replay||locked?tr('模拟日记','Local diary'):tr('计划预览','Preview');
 const hero='<article class="cd-card"><canvas width="240" height="150" aria-hidden="true"></canvas><div class="cd-detail"><small>'+ribbon+' · '+chosen.time+' · '+weatherName(chosen.sky)+'</small>'+
  '<h3>'+esc(label(chosen.task))+'</h3><p>'+esc(placeLabel(chosen.place))+' · '+chosen.duration+tr(' 分钟',' min')+'</p>'+
  '<p>'+esc(reason)+'</p><small>'+tr('模拟精力','Energy')+' '+chosen.start+' → '+chosen.energy+'%</small>'+
  '<meter max="100" min="0" value="'+chosen.energy+'"></meter></div></article>';
 let actions=btn('play',playing?tr('暂停回放','Pause replay'):tr('播放这天','Play day'),'',playing);
 const key=chosen.task;
 if(!replay&&!locked){
   const other=chosen.alt;
   if(other)actions+=btn('swap',tr('换成','Try')+' · '+label(other),other);
   if(settings.changes[activeDay]?.[selected])actions+=btn('unpin',tr('恢复自动','Unpin'));
 }
 if(![2,5,7].includes(chosen.i))actions+=btn('vote',tr('多安排','More'),'1',settings.votes[key]===1)+btn('vote',tr('少安排','Less'),'-1',settings.votes[key]===-1);
 const entries=events.map(e=>{
   const selected=e.i===chosen.i;
   const memory=e.memoryIds?.some(id=>settings.memory.some(m=>id===m.id&&!m.paused)&&settings.useMemory);
   return '<button type="button" data-cd="slot" data-choice="'+e.i+'" aria-pressed="'+selected+'"><time>'+e.time+'</time>'+
     '<i class="cd-'+diaryActivities[e.task][7]+'"></i><b>'+esc(label(e.task))+'</b>'+
     '<small>'+esc(memory?tr('来自记忆','Memory'):placeLabel(e.place))+'</small></button>';
 }).join('');
 return {chosen,events,html:top+'<div class="cd-dates">'+picker+'</div>'+hero+'<div class="cd-tools">'+actions+'</div>'+
  '<div class="cd-list">'+entries+'</div>'+hint(tr('活动只在本机模拟。不会联系好友或更改实际日程。','Only a simulation on this device. No invitations are sent or calendar entries changed.'))};
}
function toggle(id,txt,detail,value){
 return '<label class="cd-switch"><span><b>'+txt+'</b><small>'+detail+'</small></span><input type="checkbox" data-switch="'+id+'" '+(value?'checked':'')+'></label>';
}
function shelf(){
 const ideas=sourceChoices();
 previewDay=today();
 const preview=draft?parseNote(draft,previewDay):[];
 const list=settings.memory.slice().reverse().map(m=>{
  const origin={chat:tr('我的消息','My message'),story:tr('生活灵感','From activity'),note:tr('手动添加','My note')}[m.origin];
  return '<div class="cd-memory"><div><b>'+esc(memoryLabel(m))+'</b><small>'+origin+' · '+m.from+(m.until?' → '+m.until:'')+
    (m.until&&m.until<today()?tr(' · 已过期',' · Expired'):'')+'</small></div><div>'+
    btn('pause',m.paused?tr('恢复','Resume'):tr('暂停','Pause'),m.id)+btn('delete',tr('忘记','Forget'),m.id)+'</div></div>';
 }).join('');
 let html=toggle('useMemory',tr('用记忆安排日程','Plan from memories'),tr('调整尚未记录的模拟活动。','Affects future simulated activities.'),settings.useMemory);
 if(ownCloud())html+=toggle('listening',tr('从我的聊天中提取偏好','Learn from my messages'),tr('仅限开启后自己发出的新消息。只在本机保留标签和日期，不保存原话。','Only your new outgoing messages. Saves tags and dates locally, never the text.'),settings.listening);
 html+='<label class="cd-entry"><b>'+tr('想让分身记住什么？','What should your avatar remember?')+
  '</b><textarea autocomplete="off" spellcheck="false" rows="2" maxlength="420" placeholder="'+tr('我喜欢摄影，也喜欢散步。','I like photography and walking.')+'">'+esc(draft)+'</textarea></label>';
 html+='<div class="cd-tools">'+btn('preview',tr('查看提取结果','Review hints'),'','','cd-confirm')+btn('example',tr('我在备考','I am studying for exams'))+btn('example',tr('我想独处','I need time alone'))+'</div>';
 if(draft){
   html+=preview.length?'<div class="cd-preview">'+preview.map(s=>'<p>'+esc(memoryLabel(s))+' · '+s.from+'</p>').join('')+
     btn('save',tr('确认记住','Save hints'),'','','cd-confirm')+btn('cancel',tr('取消','Cancel'))+'</div>':
     hint(tr('没有找到明确的偏好或安排。试试「我喜欢音乐」或「我明天约好打篮球」。','No clear hints found. Try “I like music” or “I agreed to play basketball tomorrow”.'));
 }
 if(ideas.length)html+='<h4>'+tr('从已发生的活动中选灵感','Ideas from your activity')+'</h4>'+hint(tr('点击后记为偏好。仅使用活动类别。','Select an activity to remember its category as an interest.'))+
 '<div class="cd-tools">'+ideas.map(row=>btn('idea',tr(row.story?'日记':'同行',row.story?'Journal':'Shared')+' · '+label(row.task),row.task)).join('')+'</div>';
 html+='<h4>'+tr('本机记忆','On this device')+' · '+settings.memory.length+'</h4>'+list;
 if(settings.memory.length){
   let diff;
   for(let k=0;k<7&&!diff;k++){
     const day=CLOCK.addDate(today(),k),baseline=plan(day,true);
     diff=plan(day).find((event,i)=>event.task!==baseline[i].task&&event.memoryIds?.length);
   }
   html+=diff?btn('inspect',tr('查看记忆的影响','See the change')+' · '+diff.day.slice(5)+' '+diff.time+' '+label(diff.task),stamp(diff.day,diff.i),'','cd-confirm'):
    hint(tr('目前没有改变已规划的活动。天气、休息和手动选择优先。','No current change to the plan. Weather, rest and manual choices take priority.'));
 }
 return html;
}
function preferences(){
 const options=(key,zh,english)=>'<div class="cd-tools">'+Object.keys(zh).map(v=>btn(key,tr(zh[v],english[v]),v,v===settings[key])).join('')+'</div>';
 return '<h4>'+tr('这一周的方向','A goal for the week')+'</h4>'+options('goal',diaryGoals,goalEN)+
 '<h4>'+tr('模拟天气','Weather in the simulation')+'</h4>'+options('weather',diarySkies,skyEN)+
 toggle('solo',tr('多留点独处时间','Time alone'),tr('不安排社交活动。','Skip social activities.'),settings.solo)+
 toggle('tame',tr('减少户外活动','Stay closer to home'),tr('活动尽量安排在室内或有遮蔽的地方。','Use indoor and covered places.'),settings.tame)+
 '<h4>'+tr('安排依据','How planning works')+'</h4>'+
 hint(tr('结合个人主页的兴趣、天气、精力和自己确认的记忆，从每天 8 个时段中选择活动。这里只模拟分身，原有的云端生活保持不变。','Profile interests, weather, energy and your saved hints guide eight choices per day. Your cloud schedule stays separate.'))+
 hint(tr('本机最多保留 48 条记忆和 7 天的模拟片段。共用设备时请在离开前清除。','This device keeps up to 48 hints and seven days of simulation. Clear them when using a shared device.'))+
 '<div class="cd-tools">'+btn('clear',confirmClear?tr('再次点击确认删除','Confirm local reset'):tr('清除本机日程和记忆','Clear local days and memories'))+'</div>';
}
function render(){
 clearTimeout(stageTimer);clearTimeout(frame);
 if(!validPanel())return;
 catchUp();
 const focus=document.activeElement;
 const previous=focus?.dataset?.cd&&panel.contains(focus)?focus.dataset:null;
 const view=tab==='memory'?{html:shelf()}:tab==='settings'?{html:preferences()}:schedule();
 const warning=volatile?tr('本机存储不可用，刷新后会丢失更改。','Storage unavailable. Changes will be lost on refresh.'):'';
 panel.innerHTML=tabBar()+(warning?hint(warning):'')+'<div role="status">'+esc(notice)+'</div>'+view.html;
 if(previous){
   const buttons=[...panel.querySelectorAll('button[data-cd]')];
   buttons.find(b=>b.dataset.cd===previous.cd&&b.dataset.choice===previous.choice)?.focus({preventScroll:true});
 }
 if(!view.chosen)return;
 paint(view.chosen);
 if(playing){
   stageTimer=setTimeout(()=>{
     if(!validPanel()){stop();return}
     const next=view.events.find(e=>e.i>selected);
     if(next)selected=next.i;else playing=false;
     render();
   },3400);
 }
}
function clicked(event){
 const button=event.target.closest('button[data-cd]');
 if(!button||!validPanel())return;
 event.preventDefault();event.stopPropagation();
 const {cd:action,choice:key}=button.dataset;
 const typing=tab==='memory'?panel.querySelector('textarea')?.value:null;
 if(typeof typing==='string'&&!['preview','save','example','cancel','tab','inspect'].includes(action))draft=typing.slice(0,420);
 notice='';
 if(action!=='clear')confirmClear=false;
 if(action!=='play')stop();
 catchUp();
 let write=false;
 if(action==='tab'&&['plan','memory','journal','settings'].includes(key)){
   if(tab!==key){draft='';tab=key;activeDay='';selected=tab==='plan'?Math.max(slotNow(),0):0}
 }else if(action==='auto'){
   settings.enabled=!settings.enabled;settings.cursor=Date.now();nextTick=0;write=true;
   notice=settings.enabled?tr('已开启。从下个时段开始记录模拟日记。','Running. The next time slot will be saved to Replay.'):tr('已暂停记录。仍可预览未来七天。','Recording paused. You can still preview the next seven days.');
 }else if(action==='date'&&dayOK(key)){activeDay=key;selected=0}
 else if(action==='slot'&&/^[0-7]$/.test(key)){selected=Number(key)}
 else if(action==='play'){
   const events=tab==='journal'?settings.history.filter(e=>e.day===activeDay):plan(activeDay);
   if(!playing&&events.length)selected=events[0].i;
   playing=!playing;
 }else if(['vote','swap','unpin'].includes(action)){
   const chosen=tab==='journal'?settings.history.find(e=>e.day===activeDay&&e.i===selected):plan(activeDay)[selected];
   if(!chosen)return render();
   if(action==='vote'&&['1','-1'].includes(key)){
     if(settings.votes[chosen.task]===+key)delete settings.votes[chosen.task];
     else settings.votes[chosen.task]=+key;
     notice=tr('已调整偏好','Preference updated')+' · '+label(chosen.task);
     write=true;
   }else if(tab==='plan'&&!settings.history.some(e=>e.day===activeDay&&selected===e.i)){
     if(action==='swap'&&taskOK(key)&&chosen.alt===key){
       (settings.changes[activeDay]??={})[selected]=key;write=true;
     }else if(action==='unpin'&&settings.changes[activeDay]){
       delete settings.changes[activeDay][selected];write=true;
     }
   }
 }else if(action==='preview'||action==='save'){
   const text=panel.querySelector('textarea')?.value.trim().slice(0,420)||'';
   if(action==='preview'||text!==draft||previewDay!==today())draft=text;
   else{
     const items=parseNote(draft,today());
     if(items.length){insert(items,'note');draft='';notice=tr('本机记忆已更新。','Local memories updated.')}
   }
 }else if(action==='example')draft=button.textContent;
 else if(action==='cancel')draft='';
 else if(action==='idea'&&sourceChoices().some(s=>s.task===key)){
   insert([{key:'interest:'+key,kind:'interest',task:key,from:today(),slot:-1,weight:1}],'story');
   notice=tr('已记为偏好','Saved an interest')+' · '+label(key);
 }else if(action==='delete'||action==='pause'){
   const item=settings.memory.find(m=>m.id===key);
   if(item){
     if(action==='delete')settings.memory=settings.memory.filter(m=>m.id!==key);
     else item.paused=!item.paused;
     write=true;
   }
 }else if(action==='inspect'&&dayOK(key.slice(0,10))&&/^[0-7]$/.test(key.slice(11))){
   activeDay=key.slice(0,10);selected=Number(key.slice(11));tab='plan';draft='';
 }else if((action==='goal'&&owns(diaryGoals,key))||(action==='weather'&&owns(diarySkies,key))){
   settings[action]=key;write=true;
 }else if(action==='clear'){
   if(confirmClear){
     settings=restored(null);confirmClear=false;draft='';
     notice=tr('已清除本机日程和记忆。','Local days and memories cleared.');write=true;
   }else confirmClear=true;
 }
 if(write)changed();
 render();
 const modal=panel.closest('#modal');
 if(action==='tab'||action==='inspect')modal?.scrollTo?.(0,0);
 if(action==='slot'&&modal){
   const card=panel.querySelector('.cd-card');
   if(card&&card.getBoundingClientRect().top<modal.getBoundingClientRect().top)card.scrollIntoView({block:'start'});
 }
}
function toggled(event){
 const key=event.target.dataset.switch;
 if(!validPanel()||!['useMemory','listening','solo','tame'].includes(key)||key==='listening'&&!ownCloud())return;
 catchUp();settings[key]=event.target.checked;notice='';
 if(tab==='memory')draft=panel.querySelector('textarea')?.value.slice(0,420)||'';
 changed();render();
 panel.querySelector('[data-switch="'+key+'"]')?.focus({preventScroll:true});
}
function openScreen(view,text=''){
 ensure();stop();tab=view;activeDay=today();selected=Math.max(0,slotNow());confirmClear=false;draft=text;notice='';
 openModal('<span data-locale-fixed>'+tr('分身的一天','A day on campus')+'</span>', '<div class="campus-days" data-locale-fixed></div>');
 panel=document.querySelector('#modal .campus-days');
 panel.addEventListener('click',clicked);
 panel.addEventListener('change',toggled);
 // The shared modal is hidden when dismissed, and reused by the next view.
 // Release draft text and notify the guest scene only after dismissal.
 const backdrop=document.querySelector('#modalBackdrop');
 if(backdrop&&typeof MutationObserver!=='undefined'){
   const screen=panel;
   const observer=new MutationObserver(()=>{
     if(panel===screen&&validPanel())return;
     observer.disconnect();screen.replaceChildren();
     if(panel!==screen)return;
     stop();draft='';panel=null;notice='';
     if(user===namespace())window.dispatchEvent(new Event('campus-day-change'));
   });
   observer.observe(backdrop,{attributes:true,attributeFilter:['hidden']});
   observer.observe(document.querySelector('#modal'),{childList:true});
 }
 render();
}
function open(){openScreen('plan')}
function note(text=''){openScreen('memory',typeof text==='string'?text.trim().slice(0,420):'');panel.querySelector('textarea')?.focus({preventScroll:true})}
function refresh(){
 if(validPanel()&&(tab==='plan'||tab==='journal'))render();
 window.dispatchEvent(new Event('campus-day-change'));
}
window.addEventListener('campus-weather',event=>{
 const next=event.detail?.sky;
 if(!skyOK(next)||sky===next)return;
 if(settings&&user===namespace())catchUp();
 sky=next;
 if(settings?.weather==='map')refresh();
});
window.addEventListener('storage',event=>{
 if(user===namespace()&&(event.key===keyFor(user)||event.key===null)){
   load();
   if(validPanel()){
     if(tab==='memory')draft=panel.querySelector('textarea')?.value.slice(0,420)||'';
     render();
   }
   window.dispatchEvent(new Event('campus-day-change'));
 }
});
let lastSlot='';
function tick(){
 if(!settings||document.hidden)return;
 if(user!==namespace()){onIdentity();return}
 const slot=today()+'-'+slotNow();
 if(catchUp()||slot!==lastSlot){lastSlot=slot;refresh()}
}
document.addEventListener('visibilitychange',tick);
setInterval(tick,30000);
window.ParallelDays={open,current,note,capture,signals,onIdentity};
})(window);
