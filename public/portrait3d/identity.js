// The map can resolve the same stock character without importing Three.js.
export const hasGlasses=value=>!!value&&!['none','false','off','0'].includes(value);
const styles=['long','short','bob','curly','tied'];
export function castName({appearance:a={},id,name}={},index=0){
  a=a||{};
  let seed=0;
  for(const c of String(id||name||index))seed=(Math.imul(seed,31)+c.codePointAt(0))>>>0;
  const style=styles.includes(a.hairStyle)?a.hairStyle:styles[index?seed%4+1:0];
  if(hasGlasses(a.glasses))return ['long','bob','tied'].includes(style)?'long-glasses':'glasses';
  return style;
}

// Shape, part and frames follow the rig's illustration, including the low
// ponytail and short curls, which generic profile fields cannot distinguish.
const samples={
  long:['waves',-1,'#fdd1b3','#5f3e30'],
  short:['parted',1,'#f9cca8','#342e2d'],
  bob:['bob',1,'#facdaa','#43312d'],
  curly:['coils',-1,'#d09772','#573c2e'],
  tied:['low_pony',1,'#ffdbbd','#402d28']
};
export function stockTraits(appearance){
  const name=castName({appearance});
  const base=name==='glasses'?'short':name==='long-glasses'?'long':name;
  const [style,part,skin,hair]=samples[base],soft=base!=='short'&&base!=='curly';
  return {style,part,skin,hair,frontLocks:base==='long'?[false,true]:[],eyes:soft?'#4e3122':'#3b2b22',
    eyeSize:soft?1:0,face:base==='bob'||base==='curly'?2:0,
    frames:name==='glasses'?'square':name==='long-glasses'?'round':'none'};
}

export function walkerAppearance(index){
  const i=index%7;
  return {hairStyle:['bob','short','tied','curly','long','short','long'][i],glasses:i>=5};
}
