(function(root){
const hash=s=>{let n=2166136261;for(const c of String(s))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
function create(members,seed){return {version:1,seed,members:[...members],turn:0,positions:Object.fromEntries(members.map(id=>[id,0])),stars:0,status:'playing',history:[],lastMoveAt:0,requests:[]};}
function move(game,uid,choice,requestId,now=Date.now()){
 if(game.requests?.includes(requestId))return game;
 if(game.status!=='playing'||game.members[game.turn%game.members.length]!==uid)throw Object.assign(new Error('还没有轮到你。'),{status:409});
 if(!['scenic','curious'].includes(choice))throw Object.assign(new Error('请选择一条路线。'),{status:400});
 const roll=1+hash(game.seed+'|'+game.turn)%3,step=choice==='curious'?roll:Math.max(1,roll-1),position=Math.min(16,game.positions[uid]+step),star=choice==='scenic'||position%4===0?1:0,stars=game.stars+star,turn=game.turn+1;
 const status=stars>=game.members.length*4||turn>=game.members.length*8?'completed':'playing';
 return {...game,turn,positions:{...game.positions,[uid]:position===16&&status==='playing'?0:position},stars,status,lastMoveAt:now,requests:[...(game.requests||[]),requestId].slice(-60),history:[...(game.history||[]),{uid,choice,roll,position,star,turn,at:now}].slice(-30)};
}
const api={create,move};root.ParallelBoardGame=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
