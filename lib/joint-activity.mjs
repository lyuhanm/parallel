import {BOARD_GAME} from './activity-rules.mjs';
// Rendering categories do not constrain the free-form action. Two saved speakers must agree.
export function jointAction(plan,history,participants,places){
 const p=plan?.jointActivity;if(new Set(participants).size<2||participants.length!==new Set(participants).size||!p?.label||!['social','sport','walk','study','meal','hobby','travel','class'].includes(p.scene))return null;
 const evidence=(p.evidenceMessageIds||[]).map(id=>history.find(m=>m.id===id)).filter(Boolean);
 if(!participants.every(uid=>evidence.some(m=>m.sender===uid)))return null;
 const place=places.find(x=>x.id===p.place&&x.id!=='home');if(!place)return null;
 return {label:String(p.label).slice(0,120),scene:p.scene,place:place.id,setting:BOARD_GAME.test(p.label)?'boardgame':['cinema','party','boardgame','picnic','classroom','karaoke'].includes(p.setting)?p.setting:null,minutes:Math.min(p.scene==='meal'?120:90,Math.max(p.scene==='meal'?20:10,Number(p.minutes)||30)),chatting:false,evidence:evidence.map(m=>m.id)};
}
