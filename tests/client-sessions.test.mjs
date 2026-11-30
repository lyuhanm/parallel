import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
test('completed dialogue replaces its earlier partial story without changing episode identity',()=>{
  const code=readFileSync(new URL('../public/upgrade.js',import.meta.url),'utf8');
  const source=code.slice(code.indexOf('function mergeSessions('),code.indexOf('\nasync function refreshBackend'));
  const context={state:{episodes:[]},save(){},Math,JSON};vm.createContext(context);vm.runInContext(source,context);
  const first={id:'fixture-story',title:'partial',place:'coho',transcript:[{text:'actual first line'}]};
  context.mergeSessions([first]);const sequence=context.state.episodes[0].sequence;
  const completed={...first,title:'complete',transcript:Array(6).fill({text:'actual complete dialogue'})};
  context.mergeSessions([completed]);assert.equal(context.state.episodes.length,1);assert.equal(context.state.episodes[0].title,'complete');assert.equal(context.state.episodes[0].transcript.length,6);assert.equal(context.state.episodes[0].sequence,sequence);
  assert.equal(context.mergeSessions([completed]),0);
});
