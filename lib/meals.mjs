import Life from './life-core.cjs';
import Random from './random-life.cjs';
import {holdUntil} from './activity-hold.mjs';

const MINUTE=60000;
export const WINDOWS={breakfast:[420,660],lunch:[660,900],dinner:[1020,1260]};
const names={breakfast:['吃早餐','Having breakfast'],lunch:['吃午饭','Having lunch'],dinner:['吃晚饭','Having dinner']};
const cache=new Map();
const travel=e=>e?.origin&&e?.destination?Random.travelMs(e.origin,e.destination):0;
function identity(event){const arrival=Number(event?.meal?.arrivalAt)||Number(event?.startAt)+travel(event),c=Life.clock(arrival),m=c.hour*60+c.minute,slot=event?.meal?.slot||Object.keys(WINDOWS).find(k=>m>=WINDOWS[k][0]&&m<WINDOWS[k][1]);return slot?{id:c.date+'-'+slot,day:c.date,slot,arrival}:null;}

// Only meal needs have a daily random draw. Other actions are still decided as they happen.
// Stable per owner/day: a refresh, competing worker or language switch cannot reroll a meal.
export function schedule(uid,day,profile={},places=[]){
 const b=Life.bounds(profile),homeBy=Random.homeBy(profile),cacheKey=JSON.stringify([uid,day,b.wake,b.sleep,homeBy,places.map(p=>p.id)]);
 if(cache.has(cacheKey))return cache.get(cacheKey);
 const rand=Random.rng(uid+'|meals-v28|'+day),out=[];
 for(const [slot,[open,close]] of Object.entries(WINDOWS)){
  const enabled=slot!=='breakfast'||rand()<.5,minutes=20+Math.floor(rand()*101),available=[];
  for(let m=open;m<close;m++)if((m-b.wake+1440)%1440<(b.sleep-b.wake+1440)%1440&&(b.sleep-m+1440)%1440>=20)available.push(m);
  if(!enabled||!available.length)continue;
  const minute=available[Math.floor(rand()*available.length)],targetAt=Life.instant(day,minute),awakeLeft=(b.sleep-minute+1440)%1440;
  const cafes=places.filter(p=>p.activities?.includes('meal')||['coho','towncountry','paloalto'].includes(p.id)),picked=cafes[Math.floor(rand()*cafes.length)]||Random.home(places);
  const privateMeal=Random.shouldReturn(targetAt,profile,picked,places),where=privateMeal?Random.home(places):picked;
  out.push({id:day+'-'+slot,day,slot,targetAt,openAt:Life.instant(day,open),closeAt:Life.instant(day,available.at(-1)),minutes:Math.min(minutes,awakeLeft),place:where.id||'home',destination:{lat:where.lat,lng:where.lng}});
 }
 if(cache.size>=1000)cache.clear();cache.set(cacheKey,out);return out;
}

export function track(state,event,until){
 if(!event||event.key!=='meal')return state;
 const found=identity(event);if(!found)return state;
 const {arrival,day,slot,id:key}=found,old=state.meals?.[key]||{},from=Math.max(arrival,Number(old.countedUntil)||0),to=Math.min(until,Number(event.endAt));
 if(to<=from)return state;
 const eatenMs=(Number(old.eatenMs)||0)+to-from,meals={...(state.meals||{}),[key]:{day,slot,at:old.at||arrival,eatenMs,countedUntil:to,done:eatenMs>=20*MINUTE}};
 for(const id of Object.keys(meals))if(id.slice(0,10)<Life.addDate(Life.clock(until).date,-2))delete meals[id];
 return {...state,meals};
}

export function pending(uid,profile,state,now,places){
 return schedule(uid,Life.clock(now).date,profile,places).filter(m=>!state.meals?.[m.id]?.done&&now<=m.closeAt);
}

export function deadline(uid,profile,state,now,places,destination,{mealAt}={}){
 const eating=state.event?.key==='meal'?identity(state.event)?.id:null,planned=Number.isFinite(mealAt)?identity({key:'meal',startAt:mealAt})?.id:null;
 return Math.min(Infinity,...pending(uid,profile,state,now,places).filter(m=>m.id!==eating&&m.id!==planned).map(m=>m.targetAt-Random.travelMs(destination||Random.home(places),m.destination)));
}

export function eventFor(m,profile,state,now,origin){
 const travel=Random.travelMs(origin,m.destination),arrivalAt=Math.max(now+travel,m.openAt),startAt=arrivalAt-travel;
 const remaining=20*MINUTE-Math.min(20*MINUTE,Number(state.meals?.[m.id]?.eatenMs)||0),awake=Random.nextTime(arrivalAt,Life.bounds(profile).sleep)-arrivalAt;
 if(awake<20*MINUTE)return null;
 const duration=Math.min(120*MINUTE,awake,Math.max(remaining,m.minutes*MINUTE));
 const label=names[m.slot][0],en=names[m.slot][1],endAt=arrivalAt+duration;
 return {id:'meal-'+m.id+'-'+Math.round(now),key:'meal',activityKey:'meal',place:m.place,label,en,reason:profile.language==='en'?en:label,source:'daily-meal',startAt,endAt,lockedUntil:endAt,origin:{lat:origin.lat,lng:origin.lng},destination:m.destination,meal:{id:m.id,day:m.day,slot:m.slot,arrivalAt,minutes:duration/MINUTE}};
}

export function due(uid,profile,state,now,places,{ignoreHold=false}={}){
 if(Random.night(now,profile)||state.event?.key==='meal'&&state.event.endAt>now)return null;
 const origin=state.event?Random.coordinates(state.event,now):state.position||Random.home(places);
 if(!ignoreHold&&state.event&&!state.event.residence&&holdUntil(state.event)>now)return null;
 const m=pending(uid,profile,state,now,places).find(m=>now>=m.targetAt-Random.travelMs(origin,m.destination));
 if(!m)return null;
 // An owner returning late should eat nearby rather than miss the window due to a long route.
 if(now+Random.travelMs(origin,m.destination)>m.closeAt){
  const closest=places.filter(p=>p.activities?.includes('meal')||['coho','towncountry','paloalto','home'].includes(p.id)).sort((a,b)=>Random.travelMs(origin,a)-Random.travelMs(origin,b))[0];
  if(closest&&now+Random.travelMs(origin,closest)<=m.closeAt)return eventFor({...m,place:closest.id,destination:closest},profile,state,now,origin);
 }
 return eventFor(m,profile,state,now,origin);
}
