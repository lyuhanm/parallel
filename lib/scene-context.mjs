import Activities from './activity-scene.cjs';
// One physical scene for the status label, camera and actual activity participants.
export const meters=(a,b)=>a&&b?Math.hypot((a.lat-b.lat)*111000,(a.lng-b.lng)*88000):Infinity;
export function environmentFor(place,kind){
 if(place==='home')return 'room';
 if(place==='evgr')return 'residence';
 if(place==='lake')return 'lagunita';
 if(['oval','dish','frost','burgess'].includes(place))return 'garden';
 if(place==='rodin')return 'sculpture';
 if(['white','quad','church','hoover'].includes(place))return 'quad';
 if(['paloalto','towncountry','stanfordshopping','calave','menlopark'].includes(place))return 'street';
 if(['aoerc','stadium'].includes(place))return 'court';
 if(['green','bookstore'].includes(place))return 'library';
 if(['cantor','anderson','bing'].includes(place))return 'gallery';
 if(place==='coho')return 'cafe';
 return kind==='class'?'classroom':'garden';
}
export function isFilmActivity(a){return a.key==='movie'||a.setting==='cinema'||['hobby','social'].includes(a.key)&&/(?:看(?:一部|部)?电影|观影|watch(?:ing)?\s+(?:(?:a|the|one)\s+)?(?:film|movie))/i.test([a.label,a.plannedActivity].filter(Boolean).join(' '));}
export function resolveScene({uid,activity,places,peers=[],dialogueActive=false,now=Date.now()}){
 const a=activity.chatting&&activity.encounterPosition&&['walk','travel'].includes(activity.key)?{...activity,key:'social'}:activity,transit=a.transit===true,physical=transit?places.filter(p=>p.id!=='home').sort((x,y)=>meters(x,a.position)-meters(y,a.position))[0]:places.find(p=>p.id===a.place),place=physical?.id||a.place;
 const participants=(a.source==='shared-activity'&&!a.controller?.includes('human')&&a.endAt>now?peers:[]).filter(p=>p.id!==uid&&(a.participants||[]).includes(p.id)&&p.sharedEventId===a.id&&p.sharedEventEnd>now&&p.available&&meters(a.position,p.position)<=90).slice(0,4);
 const arriving=transit||participants.some(p=>p.transit),chatting=dialogueActive&&participants.length>0&&!arriving;
 const film=isFilmActivity(a);
 const caption=a.setting==='karaoke'&&!arriving?{zh:participants.length?'和'+participants.map(p=>p.name).join('、')+'一起唱歌':'在练歌房唱歌',en:participants.length?'Singing with '+participants.map(p=>p.name).join(', '):'Karaoke practice'}:a.setting==='boardgame'&&!arriving?{zh:participants.length?'和'+participants.map(p=>p.name).join('、')+'一起玩桌游':'等朋友来玩桌游',en:participants.length?'Playing a board game with '+participants.map(p=>p.name).join(', '):'Waiting for a board game partner'}:film&&!arriving?{zh:participants.length?'和'+participants.map(p=>p.name).join('、')+'一起看电影':'看电影',en:participants.length?'Watching a film with '+participants.map(p=>p.name).join(', '):'Watching a film'}:null;
 const stale=a.chatting===true&&!chatting&&!(participants.length>0&&arriving);
 const spec=Activities.resolve({...a,arriving,setting:film?'cinema':a.setting}),travel=arriving||['walk','travel'].includes(a.key)&&spec.motion==='walk';
 const environment=travel?(place==='evgr'?'residence':environmentFor(place,'walk')==='street'?'street':'garden'):spec.environment||environmentFor(place,a.key);
 return {version:43,eventId:a.id,caption,place,placeName:physical?.name||place,environment,kind:arriving?'walk':spec.kind,activityKey:spec.activityKey,motion:spec.motion,chatting,arriving:participants.length>0&&arriving,stale,participants:participants.map(({sharedEventId,sharedEventEnd,available,...p})=>p),destination:arriving?a.place:null};
}
