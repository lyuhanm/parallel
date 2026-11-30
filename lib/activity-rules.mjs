export const BOARD_GAME=/(?:桌游|棋类|下棋|狼人杀|剧本杀|board\s*game|tabletop|chess|mahjong|poker)/iu;
export const GROUP_ACTION=/(?:一起|大家|多人|聚会|派对|party|together|with (?:friends|others))/iu;
export function soloActivity(plan,peer,language='zh'){
 const shared=BOARD_GAME.test(plan.label||'')||GROUP_ACTION.test(plan.label||'');
 if(shared)return {label:peer?(language==='en'?'On my way to '+peer.name:'去找'+peer.name):(language==='en'?'Looking for company for an activity':'找位朋友一起玩'),scene:'walk',setting:null};
 return {label:plan.label,scene:plan.scene,setting:plan.setting==='karaoke'?'karaoke':null};
}
