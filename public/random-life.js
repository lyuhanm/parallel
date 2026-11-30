/* The next moment is selected when it happens; no day is planned in advance. */
(function(root){
const Life=typeof module!=='undefined'?require('./life-core.cjs'):root.ParallelLife;
const additions={
 bake:['烤一盘小饼干','Baking cookies','home','meal'],pottery:['练习陶艺拉坯','Pottery practice','cantor','hobby'],painting:['画一幅水彩','Watercolor painting','cantor','hobby'],piano:['练一首钢琴曲','Piano practice','bing','hobby'],guitar:['弹吉他练习和弦','Guitar chord practice','bing','hobby'],dance:['跟着音乐练舞','Dance practice','aoerc','sport'],badminton:['练习羽毛球发球','Badminton serving practice','aoerc','sport'],tennis:['练习网球发球','Tennis serving practice','stadium','sport'],jog:['沿步道慢跑','Trail jogging','dish','sport'],reading:['读完一章书','Reading a chapter','green','study'],coding:['做一个小程序','Working on a small app','huang','study'],puzzle:['拼一会儿拼图','Jigsaw time','huang','hobby'],
 karaoke:['去练歌房唱歌','Karaoke practice','menlopark','hobby'],shopping:['逛街与看看小店','Browsing local shops','stanfordshopping','travel'],neighborhood:['周边街区漫游','Neighborhood wandering','calave','travel'],park:['公园散步','A park walk','burgess','walk'],cafe:['咖啡小憩','Coffee break','coho','social'],art:['看展与画画','Art and sketching','cantor','study'],music:['听音乐或练习','Music time','bing','class'],photo:['校园摄影','Campus photography','quad','walk'],project:['做自己的项目','Personal project','huang','study'],garden:['花园里发呆','Garden pause','rodin','walk'],shop:['逛书店与买东西','Bookshop browsing','bookstore','travel'],picnic:['草坪野餐','Lawn picnic','oval','meal'],cook:['做饭与烘焙','Cooking and baking','home','meal'],tidy:['整理房间','Tidying up','home','study'],nap:['午间小睡','A short nap','home','sleep'],journal:['写日记或创作','Writing and creating','home','study'],club:['参加兴趣小组','Interest group','white','social'],movie:['看电影','Movie time','coho','social'],yoga:['伸展与瑜伽','Stretching and yoga','aoerc','sport'],hike:['徒步与探索','Trail exploration','dish','travel'],rest:['安静休息','Quiet rest','home','sleep'],idle:['随心看看','Taking a moment','white','walk']
};
const english={sleep:'Sleep and rest',meal:'A meal',class:'Attend a class',study:'Library study',sport:'Sports practice',walk:'Campus walk',travel:'Explore the city',social:'Looking for company',hobby:'Personal interests'};
for(const [key,[label,en,place,scene]] of Object.entries(additions))Life.TYPES[key]={label,en,place,scene,cover:scene,icon:scene==='study'?'book':scene==='social'?'users':scene==='sleep'?'clock':'leaf',verb:label};
for(const [key,en]of Object.entries(english))Life.TYPES[key].en=en;Life.TYPES.sport.label='运动练习';Life.TYPES.social.label='寻找真实相遇';
function rng(seed){let h=2166136261;for(const c of String(seed))h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=Math.imul(h^h>>>15,1|h);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
function needsAt(previous={},minutes=0,key='idle'){
 const clamp=n=>Math.min(100,Math.max(0,n));return {energy:clamp((previous.energy??80)+minutes*(['sleep','nap','rest'].includes(key)?.55:key==='sport'?-.4:-.08)),hunger:clamp((previous.hunger??25)+minutes*(key==='meal'||key==='cook'||key==='picnic'?-.9:.15)),social:clamp((previous.social??55)+minutes*(['social','club','movie'].includes(key)?-.35:.08))};
}
function night(now,profile){const c=Life.clock(now),b=Life.bounds(profile),m=c.hour*60+c.minute;return (m-b.sleep+1440)%1440<(b.wake-b.sleep+1440)%1440;}
function nextTime(now,minute){const c=Life.clock(now),today=Life.instant(c.date,minute);return today>now?today:Life.instant(Life.addDate(c.date,1),minute);}
// All homes are private virtual rooms at the public EVGR landmark, never real room locations.
const EVGR={lat:37.426081,lng:-122.157824};
const meters=(a,b)=>Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000);
const home=places=>places.find(p=>p.id==='home')||EVGR;
const travelMs=(a,b)=>meters(a,b)<=12?0:Math.max(60000,Math.ceil(meters(a,b)/1.3*1000));
function homeBy(profile={}){
 const b=Life.bounds(profile),text=[profile.bio,profile.description,profile.habits].filter(x=>typeof x==='string').join(' ');let minute;
 // Only explicit home/outing restrictions count. Do not infer habits from unrelated prose or photos.
 const zh=text.match(/(晚上|下午|凌晨|上午|早上)?\s*([0-9]{1,2}|十一|十二|十三|十四|十五|十六|十七|十八|十九|二十|十|一|二|三|四|五|六|七|八|九)\s*(?:点|[:：]([0-9]{2}))\s*(半)?(?:之后|以后|后)\s*(?:就)?(?:不再出门|不出门|不外出|待在宿舍|留在宿舍|待在家|留在家)/);
 const en=text.match(/(?:stay (?:home|in (?:my )?(?:room|dorm))|no (?:outings|going out)|(?:do not|don't) go out)\s+after\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
 if(zh){const names={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10,'十一':11,'十二':12,'十三':13,'十四':14,'十五':15,'十六':16,'十七':17,'十八':18,'十九':19,'二十':20};let h=Number(zh[2]);if(!Number.isFinite(h))h=names[zh[2]];if(['晚上','下午'].includes(zh[1])&&h<12)h+=12;if(zh[1]==='凌晨'&&h===12)h=0;const m=zh[4]?30:Number(zh[3]||0);if(h<24&&m<60)minute=h*60+m;}
 else if(en){let h=Number(en[1]),m=Number(en[2]||0);if(en[3]){if(h===12)h=0;if(en[3].toLowerCase()==='pm')h+=12;}if(h<24&&m<60)minute=h*60+m;}
 if(Number.isFinite(minute)&&(minute-b.wake+1440)%1440>0&&(minute-b.wake+1440)%1440<(b.sleep-b.wake+1440)%1440)return minute;
 return b.sleep;
}
function atHomeTime(now,profile){const c=Life.clock(now),b=Life.bounds(profile),h=homeBy(profile),m=c.hour*60+c.minute;return (m-h+1440)%1440<(b.wake-h+1440)%1440;}
function returnBy(now,profile,position,places=[]){return nextTime(now,homeBy(profile))-travelMs(position||home(places),home(places))-10*60000;}
function shouldReturn(now,profile,position,places=[]){return atHomeTime(now,profile)||now>=returnBy(now,profile,position,places);}
function activityEnd(now,profile,delayMs,places=[],...positions){const cutoff=Math.min(...(positions.length?positions:[home(places)]).map(p=>returnBy(now,profile,p||home(places),places)));return Math.round(Math.max(now+1000,Math.min(now+delayMs,cutoff)));}
function routineEvent(now,profile,previous={},seed='',places=[],force=false){
 now=Math.round(now);
 const at=previous.position||home(places),to=home(places);if(!force&&!shouldReturn(now,profile,at,places))return null;
 const sleeping=night(now,profile),walking=travelMs(at,to)>0,kind=walking?'walk':sleeping?'sleep':'rest',source=walking?'routine-return':sleeping?'routine-sleep':'routine-wind-down';
 const label=walking?'走回 EVGR 宿舍':sleeping?'在 EVGR 宿舍睡觉':'在 EVGR 宿舍准备休息',en=walking?'Walking home to EVGR':sleeping?'Sleeping in my EVGR room':'Winding down in my EVGR room';
 return {id:'routine-'+seed,key:kind,activityKey:kind,place:walking?'evgr':'home',startAt:now,endAt:walking?now+travelMs(at,to):nextTime(now,sleeping?Life.bounds(profile).wake:Life.bounds(profile).sleep),label,en,reason:profile.language==='en'?en:label,source,residence:true,origin:{lat:at.lat,lng:at.lng},destination:{lat:to.lat,lng:to.lng},needs:previous.needs||{energy:80,hunger:25,social:55}};
}
function candidates(now,profile={},needs={},recent=[]){
 if(night(now,profile))return [{key:'sleep',weight:1}];
 const interests=(profile.interests||[]).join(' ').toLowerCase(),last=recent.slice(-3);return Object.keys(Life.TYPES).filter(k=>k!=='sleep'&&k!=='idle'&&!(profile.lifePreferences?.weekendTravel===false&&['travel','hike','shopping','neighborhood','park','karaoke'].includes(k))).map(key=>{
 let weight=1+Number(profile.curiosity??60)/120;
 if(last.includes(key))weight*=.13;
 if(['meal','cook','bake','picnic'].includes(key))weight*=1+(needs.hunger||0)/12;
 if(['rest','nap'].includes(key))weight*=1+Math.max(0,50-(needs.energy??80))/7;
 if(['social','club','movie','sport','cafe','picnic','walk'].includes(key))weight*=3+Number(profile.extro??45)/30;
 if(/art|艺术|画|设计/.test(interests)&&['art','photo','project'].includes(key))weight*=2.8;
 if(/read|book|阅读|书|编程|coding/.test(interests)&&['study','shop','project','hobby'].includes(key))weight*=2.5;
 if(/sport|运动|散步|walk|徒步/.test(interests)&&['sport','yoga','walk','hike','jog','dance','badminton','tennis'].includes(key))weight*=2.3;
 if(/music|音乐|唱歌|ktv|karaoke|电影|movie/.test(interests)&&['music','karaoke','movie','piano','guitar'].includes(key))weight*=2.5;
 return {key,weight};});
}
// Public venues expose compatible virtual activities. A destination remains a physical
// journey with time to return home; private-room activities never jump onto public pins.
function venues(key,profile={},origin=EVGR,places=[],now=Date.now(),options={}){
 const type=Life.TYPES[key];if(!type)return [];
 if(type.place==='home')return [home(places)];
 const minimum=(key==='meal'?20:10)*60000,travelLimit=(['travel','hike','neighborhood','shopping','park','photo'].includes(key)?135:45)*60000;
 const allowed=places.filter(p=>p.id!=='home'&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&(profile.lifePreferences?.weekendTravel!==false||!p.region||p.region==='campus')&&(Array.isArray(p.activities)?p.activities.includes(key):p.id===type.place));
 return allowed.filter(p=>(!options.allowVenue||options.allowVenue(p,key))&&travelMs(origin,p)<=travelLimit&&activityEnd(now,profile,travelMs(origin,p)+minimum,places,origin,p)>=now+travelMs(origin,p)+minimum);
}
function chooseVenue(key,profile,origin,places,now,rand,previousPlace,options={}){
 const available=venues(key,profile,origin,places,now,options);if(!available.length)return null;
 const weighted=available.map(p=>({p,weight:(p.id===previousPlace?.place ? .5 : 1)/Math.pow(1+meters(origin,p)/1800,.7)}));
 let draw=rand()*weighted.reduce((n,x)=>n+x.weight,0);for(const item of weighted){draw-=item.weight;if(draw<=0)return item.p;}return weighted.at(-1).p;
}
function choose(now,profile={},previous={},seed='',places=[],options={}){
 now=Math.round(now);
 const routine=routineEvent(now,profile,previous,seed,places);if(routine)return routine;
 const rand=rng(seed),needs=previous.needs||{energy:80,hunger:25,social:55},choices=candidates(now,profile,needs,previous.recent||[]);let remaining=rand()*choices.reduce((s,x)=>s+x.weight,0),key=choices.at(-1).key;
 for(const c of choices){remaining-=c.weight;if(remaining<=0){key=c.key;break;}}
 const origin=previous.position||places.find(p=>p.id===previous.event?.place)||home(places);
 let p=chooseVenue(key,profile,origin,places,now,rand,previous.event,options);
 if(!p){key='walk';p=chooseVenue(key,profile,origin,places,now,rand,previous.event,options);}
 const type=Life.TYPES[key];
 if(!p)return routineEvent(now,profile,{...previous,position:origin},seed,places,true);
 const destination=type.place==='home'?{lat:p.lat,lng:p.lng}:{lat:p.lat+(rand()-.5)*.00014,lng:p.lng+(rand()-.5)*.00014};
 const duration=(key==='meal'?20+Math.floor(rand()*55):15+Math.floor(rand()*60))*60000,journey=travelMs(origin,destination);
 const endAt=key==='sleep'?nextTime(now,Life.bounds(profile).wake):activityEnd(now,profile,journey+duration,places,origin,destination);
 if(endAt-now<journey+(key==='meal'?20:10)*60000)return routineEvent(now,profile,{...previous,position:origin},seed,places,true);
 return {id:'moment-'+seed,key,activityKey:key,label:type.label,en:type.en,place:p.id||type.place,startAt:now,endAt,reason:profile.language==='en'?type.en:type.label,setting:key==='karaoke'?'karaoke':null,source:'responsive-life',lockedUntil:now+journey+(key==='meal'?20:10)*60000,origin:origin?{lat:origin.lat,lng:origin.lng}:null,destination,needs};
}
function coordinates(event,now=Date.now()){
 if(event?.chatting&&event.encounterPosition)return event.encounterPosition;
 const to=event?.destination||EVGR;if(!event?.origin)return to;
 const d=Math.hypot((to.lat-event.origin.lat)*111000,(to.lng-event.origin.lng)*88000),ratio=Math.min(1,Math.max(0,(now-event.startAt)/Math.max(60000,d/1.3*1000)));
 return {lat:event.origin.lat+(to.lat-event.origin.lat)*ratio,lng:event.origin.lng+(to.lng-event.origin.lng)*ratio};
}
const api={rng,needsAt,night,nextTime,candidates,choose,coordinates,EVGR,home,travelMs,homeBy,atHomeTime,returnBy,shouldReturn,activityEnd,routineEvent,venues,chooseVenue};root.ParallelRandom=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
