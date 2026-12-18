// Original, local illustrations for the seven built-in looks. Only catalogue
// choices and a validated six-digit garment colour enter the SVG.
import {castName,stockTraits} from './identity.js';

const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const tint=(c,d,f)=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*(1-f)+parseInt(d.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
const light=(c,n)=>tint(c,'#fff6e3',n);
const dark=(c,n)=>tint(c,'#331a24',n);
const fill=id=>'url(#'+id+')';
const p=(d,c,stroke='none',w=1,a=1)=>'<path d="'+d+'" fill="'+c+'" stroke="'+stroke+'" stroke-width="'+w+'" opacity="'+a+'"/>';
const line=(d,c,w,a=1)=>p(d,'none',c,w,a);
const oval=(x,y,rx,ry,c,a=1)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" opacity="'+a+'"/>';
const group=(t,s)=>'<g transform="'+t+'">'+s+'</g>';
const mirror=s=>s+group('translate(360 0) scale(-1 1)',s);
function gradient(id,colors,radial=false){
 const type=radial?'radialGradient':'linearGradient';
 const coords=radial?'cx="48%" cy="43%" r="59%"':'x1="24%" y1="0%" x2="58%" y2="100%"';
 return '<'+type+' id="'+id+'" '+coords+'>'+colors.map((c,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+c+'"/>').join('')+'</'+type+'>';
}

// A ribbon bounded by two cubic curves, with tapering highlights following
// the direction of growth. Reverse the lower curve for the outer silhouette.
function lock(a,b,n=8){
 const point=(f,j)=>Math.round(a[j]+(b[j]-a[j])*f);
 const curve=(f,back=false)=>(back?[6,4,2,0]:[0,2,4,6]).map((i,k)=>
   (k===0?'M':k===1?'C':' ')+point(f,i)+' '+point(f,i+1)).join('');
 const strip=(x,y)=>curve(x)+curve(y,true).replace('M','L')+'Z';
 return p(strip(0,1),fill('hair'),'#29191c',.8)+
   p(strip(.32,.68),'#ffdbb5','none',0,.06)+
   many(n,i=>line(curve((i+.65)/n),i%3?'#26191d':'#ffc795',i%3===1?.75:1.25,i%3?.21:.16))+
   line(curve(.19),'#ffdbb0',1,.23);
}
function backHair(style){
 if(style==='low_pony')return p('M132 200Q180 173 228 200L224 251Q190 307 136 255Z',fill('deep'));
 if(style==='bob')return p('M67 145C58 194 76 218 63 247L71 243Q66 258 83 277L80 291L89 285L96 293L105 286L108 291L120 286L126 291L134 282Q174 267 227 282L236 292L244 285L249 291L253 286L264 293L272 285L280 289Q277 277 294 250L288 251C302 214 285 207 293 141Z',fill('deep'))+
   mirror(lock([68,163,59,225,90,225,83,289],[107,188,97,249,134,245,119,282],6));
 if(style!=='waves')return '';
 return p('M72 139Q79 171 62 207C39 255 94 255 62 315Q51 347 79 362L281 366Q308 324 296 291C329 216 274 200 290 148Z',fill('deep'))+
  mirror(lock([77,160,90,212,44,235,88,311],[110,181,108,219,143,249,126,301],8))+
  line('M72 175Q73 195 62 206Q45 231 69 257M288 201Q319 250 297 279','#4c3030',1.2);
}
function outfit(top,color){
 const cloth=fill('cloth'),rim=dark(color,.24);
 const body='M15 411Q24 361 45 345Q68 325 136 297H224Q293 324 315 345Q336 361 345 411Z';
 const neck=p('M141 245Q146 282 132 303Q121 340 180 345Q239 340 228 303Q214 282 219 245Z',fill('neck'),'#ae735d',1);
 const seam=mirror(line('M51 344Q64 353 60 389M30 366Q55 370 60 391',rim,1.3,.65));
 let collar='';
 if(top==='shirt'){
   collar=mirror(p('M133 293L180 346L163 353L145 359L113 314Z',fill('trim'),rim,1.1))+
     line('M180 346V404',rim,1.8)+many(2,i=>oval(188,360+27*i,3,3,'#fff9ee'));
 }else if(top==='jacket'){
   collar=p('M128 307Q180 364 232 307L208 404H152Z','#fff6e6')+
     mirror(p('M132 287L177 370L177 409H144L104 353L121 339L100 320Z',fill('trim'),rim,1.7)+
      line('M130 303L164 366V406',rim,1.5)+oval(133,361,3,3,'#e7c38a'));
 }else if(top==='hoodie'){
   collar=mirror(p('M134 288Q103 274 86 296Q72 335 143 358L192 361Q137 319 134 288Z',fill('trim'),rim,1.2)+
     line('M97 302Q99 327 148 342',rim,2.4)+oval(142,344,4,4,rim)+line('M142 344Q139 374 142 394','#fff4d9',3.5));
 }else{
   const rib='M124 306C145 354 215 354 236 306';
   collar=line(rib,rim,17)+line(rib,light(color,.07),14)+
     many(26,i=>{
       const t=i/25,a=1-t,x=Math.round(124*a**3+435*a*a*t+645*a*t*t+236*t**3),y=Math.round(306+144*t*a);
       return group('translate('+x+' '+y+') rotate('+Math.round(63*(1-2*t))+')',line('M0 -6V6',rim,1.5,.55));
     });
 }
 return p(body,cloth,rim,1.2)+seam+neck+collar;
}
function face(t){
 const soft=!!t.eyeSize,deep=t.style==='coils',x=t.style==='parted'?143:140,y=deep?188:183;
 const ink='#42221d',lip=deep?'#9b4f42':soft?'#bf5f52':'#a65c4b';
 const jaw=t.face?'M94 171C86 245 138 271 170 278Q180 280 190 278C222 271 274 245 266 171':'M94 171C94 237 119 251 164 275Q180 282 196 275C241 251 266 237 266 171';
 const eyes=group('translate('+x+' '+y+')',soft?
   p('M-14 -6Q-4 -17 8 -7Q14 -2 9 7Q0 17 -11 8Q-15 3 -14 -6','#fffcf1')+
   oval(0,.7,9.7,11.8,fill('iris'))+oval(-.6,-1,5.7,7.3,'#21161a')+
   p('M-16 -12Q-12 -8 -8 -10Q3 -15 11 -5Q3 -11 -6 -8Q-12 -5 -13 3Q-15 1 -15 -5L-20 -8L-14 -7Z',ink)+
   oval(-3.2,-4.6,3.4,3.5,'white')+oval(4.4,4.9,1.7,1.7,'#fff8dd')+
   line('M-8 10Q-3 14 4 12','#9f5743',.9,.57):
   oval(0,0,9.2,10.1,fill('iris'))+oval(-.5,-.8,5.9,6.6,'#211619')+
   oval(-2.8,-3.3,3,3,'#fffaf2')+oval(3.6,4,1.5,1.5,'#ffdfa6')+
   line('M-9 -3Q-4 -13 6 -7',ink,1.6));
 const brow=soft?'M115 156Q136 138 160 154Q164 159 157 157Q136 146 115 156':
   deep?'M114 164Q132 146 162 161Q166 167 158 165Q138 159 114 164':'M116 158Q132 141 164 154Q169 162 160 159Q141 153 116 158';
 return mirror(oval(98,194,18.5,23,fill('ear'))+line('M87 196Q85 177 97 191L94 204','#ad6650',2,.48))+
   p(jaw+'C276 27 84 27 94 171Z',fill('skin'),'#a56b57',1.2)+
   mirror(oval(127,205,30,18,fill('blush'),deep?.45:.8)+p(brow,dark(t.hair,.2))+eyes)+
   p('M178 200L173 216L181 216Z','#b86149','none',0,.29)+line('M178 202L174 215H183','#b86b51',2.25,.7)+
   line('M182 208L181 211','#fff5db',2.6,.55)+
   (soft?p('M158 233Q180 241 202 233Q180 253 158 233Z','#e9907b','none',0,.74):'')+
   line(soft?'M158 233Q180 244 202 233':'M158 236Q180 245 202 236',lip,2.6)+
   line('M174 247Q180 248 186 247','#e79777',1.7,.45);
}
function frames(shape){
 if(shape==='none')return '';
 const round=shape==='round',ink=round?'#805448':'#473536',w=round?2.1:2.9;
 const lens=round?'M103 185A32 27 0 1 0 167 185A32 27 0 1 0 103 185Z':
   'M104 174Q103 163 119 163H151Q171 163 172 178V191Q172 207 157 206H127Q108 206 106 191Z';
 return mirror(p(lens,'#fffef112',ink,w)+line(round?'M103 177H88':'M104 171H86',ink,w)+
   line(round?'M111 178Q115 169 126 166':'M112 177Q112 169 122 169','white',3,.66))+
   line(round?'M167 181Q180 174 193 181':'M172 176Q180 172 188 176',ink,w);
}
function layered(a,b){
 const middle=a.map((v,i)=>Math.round(.48*v+.52*b[i]));
 return lock(a,middle,6)+lock(middle,b,7);
}
function fringe(style){
 const base=fill('deep');
 if(style==='parted'){
   return p('M93 189Q76 141 96 91Q161 13 236 68Q282 96 268 189Q259 100 227 134Q193 95 141 122Q96 112 93 189Z',base)+
     p('M108 127L122 147L121 133L132 142L131 128L144 149L138 120L161 144L160 118L167 136L173 106L158 105L152 94L126 105Z M211 109L216 137L218 122L225 144L231 126L230 147L240 129L238 142L253 125L243 95Z',fill('hair'))+
     layered([201,48,160,3,67,84,92,141],[198,58,171,86,163,100,157,131])+
     lock([195,52,166,67,124,101,154,151],[192,63,176,88,176,117,154,151],5)+
     lock([173,51,142,44,91,96,117,139],[174,58,144,77,108,79,117,139],5)+
     layered([196,47,217,0,301,93,261,137],[198,58,205,85,217,103,222,129])+
     lock([198,50,238,54,269,89,223,147],[197,56,218,81,202,108,223,147],6)+
     line('M117 68Q67 102 91 159M221 40Q279 73 274 136M129 97Q116 112 132 147M241 91Q246 110 237 149','#281c1d',.95);
 }
 if(style==='coils'){
   const coil=(x,y,angle,scale)=>group('translate('+x+' '+y+') rotate('+angle+') scale('+scale+')',
     lock([-19,4,-24,-28,24,-29,25,4],[-14,10,-4,-9,12,14,23,13],5)+
     lock([23,0,36,20,4,24,3,34],[13,4,15,16,-9,9,3,35],4));
   return p('M94 192Q44 74 155 54Q251 13 278 121L267 192L254 134Q216 128 183 135Q144 129 104 137Z',base)+
     [[112,98,-52,.98],[141,65,-26,1],[176,69,19,.95],[222,60,23,1.12],[244,85,3,.93],[256,107,61,.85],
       [102,119,-74,.9],[133,95,-49,1],[156,97,38,.92],[197,82,38,1],[233,97,-8,.91],[126,112,14,.72],
       [169,76,-45,.95],[189,104,25,.76]].map(q=>coil(...q)).join('')+
     lock([186,70,244,97,234,129,210,161],[182,78,184,128,233,98,210,161],7);
 }
 if(style==='low_pony')return p('M88 186C54 124 105 42 197 40Q303 69 270 185L240 136L203 94L119 153Z',base)+
   layered([198,39,163,9,46,93,84,181],[204,96,102,117,141,162,95,185])+
   layered([198,40,219,2,308,98,275,180],[202,94,257,119,233,173,264,185])+
   mirror(p('M90 164Q73 237 118 283Q91 237 101 158Z',base)+line('M91 173Q72 227 106 275',base,2));
 if(style==='bob')return p('M79 177C62 66 149 22 198 39C265 44 297 105 281 180Q262 165 264 189L263 155L192 100L95 151L96 190L89 171Z',base)+
   layered([198,40,121,8,44,85,70,198],[194,104,138,120,124,120,83,171])+
   layered([197,40,259,22,303,113,290,204],[194,102,238,114,238,132,272,170])+
   lock([198,52,188,119,154,126,114,155],[198,55,216,148,162,122,114,155],6)+
   line('M73 111Q55 152 72 206M252 83Q285 114 286 186',base,1.25);
 return p('M75 185C43 68 143 16 168 40C205 14 299 78 284 178Q264 164 262 195L260 151L163 95L99 149L97 192L90 170Z',base)+
   layered([167,39,119,20,47,79,72,188],[163,97,103,116,141,120,85,170])+
   lock([164,67,81,61,107,137,79,174],[163,96,106,124,137,121,79,175],6)+
   layered([166,39,219,8,310,89,287,188],[163,97,199,111,247,133,272,169])+
   line('M78 106Q56 143 73 191M224 49Q282 75 293 156M211 97Q259 122 265 171',base,1.3);
}
function waves(){
 return lock([278,181,318,240,306,281,275,322],[271,195,291,244,226,283,235,333],10)+
   lock([294,228,310,316,227,274,319,408],[280,214,297,245,190,314,257,411],11)+
   line('M270 263Q214 331 284 390M283 254Q242 324 280 390M273 248Q213 317 248 362','#583630',1.35);
}

export function samplePortrait(appearance={},wardrobe={}){
 const name=castName({appearance}),t=stockTraits(appearance);
 const {skin,hair,eyes,style}=t;
 const color=typeof wardrobe?.color==='string'&&/^#[0-9a-f]{6}$/i.test(wardrobe.color)?wardrobe.color:'#8c9c76';
 const defs=gradient('skin',[light(skin,.39),skin,tint(skin,'#ac5d47',.22)],true)+
   gradient('ear',[tint(skin,'#bb634e',.4),skin],true)+gradient('neck',[dark(skin,.27),skin,light(skin,.18)])+
   gradient('iris',['#2b1819',eyes,'#c38044'])+gradient('blush',['#fa727489','#f4847200'],true)+
   gradient('hair',[hair,light(hair,.16),hair,dark(hair,.46)])+gradient('deep',[hair,dark(hair,.64)])+
   gradient('cloth',[light(color,.23),color,dark(color,.18)])+gradient('trim',[color,light(color,.12),dark(color,.14)])+
   gradient('paper',[light(color,.9),'#fff4de',light(color,.62)]);
 const art='<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="-20 0 400 400" stroke-linecap="round" stroke-linejoin="round">'+
   '<defs>'+defs+'</defs><path fill="url(#paper)" d="M-20 0H380V400H-20Z"/>'+
   oval(180,199,166,166,'white',.32)+
   p('M43 99Q44 112 53 113Q44 114 43 126Q42 114 33 113Q42 112 43 99M315 208Q316 224 328 226Q316 228 315 243Q314 228 302 226Q314 224 315 208','#fff')+
   backHair(style)+outfit(wardrobe?.top,color)+face(t)+fringe(style)+frames(t.frames)+
   (name==='long'||name==='long-glasses'?waves():'')+'</svg>';
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art);
}
