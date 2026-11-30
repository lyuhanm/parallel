/* Shared, deterministic real-time life clock. No model calls or fabricated chat. */
(function(root){
  'use strict';
  const ZONE='America/Los_Angeles';
  const TYPES={
    sleep:{label:'睡觉与休息',verb:'在宿舍休息',place:'home',icon:'clock',cover:'sleep',scene:'sleep'},
    meal:{label:'食堂吃饭',verb:'好好吃一顿饭',place:'coho',icon:'coffee',cover:'meal',scene:'meal'},
    class:{label:'课堂上课',verb:'在教室听课、记笔记',place:'quad',icon:'book',cover:'class',scene:'class'},
    study:{label:'图书馆学习',verb:'在图书馆专注学习',place:'green',icon:'book',cover:'study',scene:'study'},
    sport:{label:'运动与同学玩',verb:'在球场运动',place:'aoerc',icon:'sun',cover:'sport',scene:'sport'},
    walk:{label:'校园散步',verb:'沿校园步道散步',place:'oval',icon:'leaf',cover:'walk',scene:'walk'},
    travel:{label:'周末出游',verb:'探索校园周边',place:'paloalto',icon:'world',cover:'travel',scene:'travel'},
    social:{label:'咖啡与朋友',verb:'在咖啡馆放松、交流',place:'coho',icon:'users',cover:'social',scene:'social'},
    hobby:{label:'自己的兴趣时间',verb:'阅读、创作或做自己的项目',place:'home',icon:'sparkles',cover:'study',scene:'study'}
  };
  const formatter=new Intl.DateTimeFormat('en-US',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  function parts(now){const d=Object.fromEntries(formatter.formatToParts(new Date(now)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));d.date=[d.year,String(d.month).padStart(2,'0'),String(d.day).padStart(2,'0')].join('-');return d;}
  function addDate(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
  function instant(date,minute){
    if(minute>=1440)return instant(addDate(date,Math.floor(minute/1440)),minute%1440);
    const [year,month,day]=date.split('-').map(Number),target=Date.UTC(year,month-1,day,Math.floor(minute/60),minute%60);
    let value=target;
    for(let i=0;i<4;i++){const p=parts(value),wall=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second),delta=target-wall;if(!delta)break;value+=delta;}
    return value;
  }
  function clock(now=Date.now()){const p=parts(now);return {...p,time:String(p.hour).padStart(2,'0')+':'+String(p.minute).padStart(2,'0'),timeZone:ZONE,iso:new Date(now).toISOString()};}
  function bounds(profile={}){
    const explicit=profile.lifePreferences||{},a=profile.questionnaire?.answers||[];
    const routine=a[6]===1?'late':a[6]===0?'early':'balanced';
    const wake=Number(explicit.wakeMinute??(routine==='late'?540:routine==='early'?390:450));
    const sleep=Number(explicit.sleepMinute??(routine==='late'?1380:routine==='early'?1290:1350));
    const minute=(n,fallback)=>Number.isInteger(n)&&n>=0&&n<1440?n:fallback;
    return {wake:minute(wake,450),sleep:minute(sleep,1350),travel:explicit.weekendTravel!==false,quiet:Number(profile.extro||42)<40};
  }
  function plan(now=Date.now(),profile={}){
    const day=parts(now).date,b=bounds(profile),weekday=new Date(day+'T12:00:00Z').getUTCDay(),weekend=weekday===0||weekday===6;
    const start=b.wake;
    const points=[[0,'sleep','宿舍 · 夜间休息'],[start,'meal','食堂 · 早餐'],[start+30,'walk','校园 · 前往下一站'],[start+60,'class','教室 · 上午课程'],[720,'meal','食堂 · 午餐'],[780,'study','图书馆 · 专注时间'],[960,'sport','球场 · 活动身体'],[1035,'walk','校园 · 放松散步'],[1110,'meal','食堂 · 晚餐'],[1170,b.quiet?'hobby':'social',b.quiet?'宿舍 · 独处充电':'咖啡馆 · 轻松相遇'],[1260,'hobby','宿舍 · 自己的项目'],[b.sleep,'sleep','宿舍 · 准备入睡'],[1440,null,null]];
    if(weekend){points[3]=[start+60,b.travel?'travel':'hobby',b.travel?'周末 · 城市小旅行':'宿舍 · 自己的兴趣'];points[5]=[780,b.travel?'travel':'study',b.travel?'周末 · 继续探索':'图书馆 · 随心阅读'];}
    return points.slice(0,-1).map(([minute,key,title],i)=>({id:day+'-'+minute,date:day,key,title,place:TYPES[key].place,startAt:instant(day,minute),endAt:instant(day,points[i+1][0]),source:'schedule',...TYPES[key]}));
  }
  function activity(now=Date.now(),profile={},control={}){
    const timeline=plan(now,profile),scheduled=timeline.find(a=>a.startAt<=now&&now<a.endAt)||timeline[0];
    if(control.mode==='human'&&Number(control.leaseUntil)>now&&TYPES[control.activityKey]){
      const type=TYPES[control.activityKey];return {...scheduled,...type,key:control.activityKey,place:control.place||type.place,id:'human-'+control.startedAt,startAt:control.startedAt,endAt:control.leaseUntil,title:'本人接管 · '+type.label,source:'human',controller:'human'};
    }
    return {...scheduled,controller:'schedule'};
  }
  function between(start,end,profile={},gaps=[]){
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [];
    const first=parts(Math.max(start,end-7*86400000)).date,last=parts(end).date,result=[];
    for(let day=first;day<=last;day=addDate(day,1)){
      for(const a of plan(instant(day,720),profile)){
        // Only completed intervals fully covered by an enabled period are recorded.
        if(a.endAt<=start||a.endAt>end||gaps.some(g=>g.start<a.endAt&&(g.end??end)>Math.max(start,a.startAt)))continue;
        result.push({...a,startAt:Math.max(start,a.startAt),partial:a.startAt<start});
      }
    }
    return result;
  }
  function position(current,places,now=Date.now(),timeline=[]){
    const destination=places.find(p=>p.id===current.place)||places.find(p=>p.id==='white')||{lat:37.42473,lng:-122.1706};
    if(current.key!=='walk')return {lat:destination.lat,lng:destination.lng};
    const idx=timeline.findIndex(a=>a.id===current.id),origin=places.find(p=>p.id===(current.originPlace||timeline[Math.max(0,idx-1)]?.place))||destination;
    const ratio=Math.min(1,Math.max(0,(now-current.startAt)/(current.endAt-current.startAt)));
    return {lat:origin.lat+(destination.lat-origin.lat)*ratio,lng:origin.lng+(destination.lng-origin.lng)*ratio};
  }
  function startControl(previous,current,now=Date.now(),minutes=30){return {mode:'human',activityKey:current.key,place:current.place,startedAt:now,leaseUntil:now+Math.min(120,Math.max(5,minutes))*60000,version:Number(previous?.version||0)+1};}
  function withTransit(current,places,now=Date.now(),timeline=[]){
    if(current.controller==='human'||current.key==='walk')return current;
    const index=timeline.findIndex(a=>a.id===current.id),prior=timeline[index-1];
    if(!prior||prior.place===current.place)return current;
    const from=places.find(p=>p.id===prior.place),to=places.find(p=>p.id===current.place);if(!from||!to)return current;
    const meters=Math.hypot((to.lat-from.lat)*111000,(to.lng-from.lng)*111000*Math.cos(to.lat*Math.PI/180));
    const duration=Math.min((current.endAt-current.startAt)*.35,Math.max(2*60000,Math.min(25*60000,meters/1.3*1000)));
    if(now>=current.startAt+duration)return current;
    return {...current,...TYPES.walk,key:'walk',place:current.place,originPlace:prior.place,id:current.id+'-transit',endAt:current.startAt+duration,title:'正在前往 '+to.name,verb:'走向 '+to.name,transit:true};
  }
  function resumeControl(previous){return {mode:'schedule',version:Number(previous?.version||0)+1};}
  function cover(record){if(/^(?:data:image\/webp;base64,[A-Za-z0-9+/=]+|\/api\/story\/image\/[A-Za-z0-9%_.-]+(?:\?v=[a-f0-9]{32})?)$/.test(record.coverImage||''))return record.coverImage;if(/^\/api\/community\/portrait\/[A-Za-z0-9%_.-]+\/[A-Za-z0-9%_.-]+$/.test(record.coverFallbackImage||''))return record.coverFallbackImage;if(record.type==='diary'||record.coverKind)return 'assets/life/journal-blank.svg';const key=record.activityKey||record.key||({green:'study',quad:'class',oval:'walk',lake:'walk',dish:'travel',paloalto:'travel',aoerc:'sport',home:'sleep'}[record.place]||'social');return 'assets/life/'+(TYPES[key]?.cover||'social')+'.webp';}
  const api={ZONE,TYPES,clock,parts,instant,addDate,bounds,plan,activity,between,position,startControl,resumeControl,cover,withTransit};
  root.ParallelLife=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
