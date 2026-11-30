/* Shared activity semantics for the cloud and the 3D scene. */
(function(root){
 const specs={
 cook:['meal','kitchen','cook'],bake:['meal','kitchen','bake'],photo:['hobby','garden','photo'],art:['hobby','studio','paint'],painting:['hobby','studio','paint'],pottery:['hobby','studio','pottery'],music:['hobby','music-room','piano'],piano:['hobby','music-room','piano'],guitar:['hobby','music-room','guitar'],yoga:['sport','yoga-studio','stretch'],dance:['sport','dance-studio','dance'],badminton:['sport','court','racket'],tennis:['sport','court','racket'],jog:['sport','garden','jog'],shopping:['hobby','shops','shop'],shop:['hobby','bookshop','browse'],neighborhood:['walk','street','walk'],park:['walk','garden','walk'],hike:['walk','garden','walk'],journal:['study','room','write'],tidy:['hobby','room','tidy'],project:['study','workshop','type'],coding:['study','workshop','type'],reading:['study','library','read'],puzzle:['hobby','workshop','puzzle'],cafe:['social','cafe','drink'],picnic:['meal','picnic','eat'],movie:['movie','cinema','watch'],karaoke:['hobby','karaoke','sing'],party:['social','party','party'],boardgame:['hobby','boardgame','board'],class:['class','classroom','write'],study:['study','library','read'],sport:['sport','court','basketball'],meal:['meal','cafe','eat'],sleep:['sleep','room','sleep'],nap:['nap','room','sleep'],rest:['rest','room','sleep']
 };
 const patterns=[['boardgame',/桌游|下棋|board\s*game|tabletop|chess/i],['karaoke',/ktv|karaoke|唱歌|练歌/i],['bake',/烘焙|烤饼|baking|bake/i],['cook',/做饭|烹饪|cooking/i],['pottery',/陶艺|拉坯|pottery|ceramic/i],['guitar',/吉他|guitar/i],['piano',/钢琴|piano/i],['photo',/摄影|拍照|photograph/i],['yoga',/瑜伽|yoga/i],['dance',/跳舞|舞蹈|dance|dancing/i],['badminton',/羽毛球|badminton/i],['tennis',/网球|tennis/i],['painting',/画画|写生|画水彩|painting|sketch/i],['coding',/编程|coding|programming/i],['puzzle',/拼图|jigsaw|puzzle/i],['party',/派对|聚会|party/i]];
 function resolve(a={}){
  let key=a.key||a.activityKey||'idle';const text=[a.label,a.plannedActivity].filter(Boolean).join(' ');
  if(a.transit||a.arriving)return {activityKey:'walk',kind:'walk',motion:'walk'};
  if(a.setting&&['cinema','boardgame','party','picnic','classroom','karaoke'].includes(a.setting))key={cinema:'movie',classroom:'class'}[a.setting]||a.setting;
  else if(['hobby','social','study','sport','meal','class','travel'].includes(key)){const match=patterns.find(x=>x[1].test(text));if(match)key=match[0];}
  const s=specs[key];if(s)return {activityKey:key,kind:s[0],environment:s[1],motion:s[2]};
  return {activityKey:key,kind:['walk','travel'].includes(key)?'walk':key==='club'?'social':key==='garden'?'idle':key,motion:['walk','travel'].includes(key)?'walk':'idle'};
 }
 const api={resolve,specs};root.ParallelActivityScene=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
