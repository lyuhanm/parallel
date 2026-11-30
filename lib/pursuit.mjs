import {holdUntil} from './activity-hold.mjs';
import {meters} from './scene-context.mjs';
// Free steering on cloud wakes; no model call and no indefinite wait at a stale coordinate.
export function updatePursuit(activity,event,peers,now=Date.now()){
 if(event?.source!=='ai-decision'||!event.seekPeerId)return null;
 const peer=peers.find(p=>p.id===event.seekPeerId),deadline=Number(event.pursuitDeadline||event.startAt+12*60000);
 if(!peer||now>=deadline)return {abandon:true,event:{...event,endAt:Math.max(now,holdUntil(event)),seekPeerId:null,destination:activity.position}};
 if(meters(activity.position,peer.position)<=90)return null;
 if(meters(event.destination,peer.position)<=24)return null;
 return {event:{...event,origin:activity.position,destination:peer.position,place:peer.place,startAt:now,primaryStartAt:event.primaryStartAt??event.startAt,lockedUntil:holdUntil(event),pursuitDeadline:deadline}};
}
