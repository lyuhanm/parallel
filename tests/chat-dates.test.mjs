import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8');
const timestamps=source.slice(source.indexOf('function v9ChatTimestamp('),source.indexOf('\nfunction v11DrawChat('));
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function fixture(zone='America/Los_Angeles'){
 class ViewerDate extends Date {toLocaleString(locale,options){return super.toLocaleString(locale,{...options,timeZone:zone});}}
 const c={v9lang:'zh',Date:ViewerDate,esc:escape};vm.createContext(c);vm.runInContext(timestamps,c);return c;
}

test('chat timestamps show localized date and time in the viewer time zone, including cross-midnight and DST dates',()=>{
 const c=fixture(),stamp='2026-10-17T00:30:00.000Z';
 assert.match(c.v9ChatTimestamp(stamp),/2026\/10\/16 17:30/);
 assert.match(c.v9ChatTimestamp(stamp),/datetime="2026-10-17T00:30:00.000Z"/);
 c.v9lang='en';assert.match(c.v9ChatTimestamp(stamp),/10\/16\/2026, 05:30 PM/);
 const tokyo=fixture('Asia/Tokyo');assert.match(tokyo.v9ChatTimestamp(stamp),/2026\/10\/17 09:30/);
 assert.match(c.v9ChatTimestamp('2026-11-01T08:30:00.000Z'),/11\/01\/2026, 01:30 AM/);
 assert.match(c.v9ChatTimestamp('2026-11-01T09:30:00.000Z'),/11\/01\/2026, 01:30 AM/);
 assert.equal(c.v9ChatTimestamp(String(Date.parse(stamp))),c.v9ChatTimestamp(stamp));
 for(const bad of [undefined,null,'','invalid',Infinity])assert.equal(c.v9ChatTimestamp(bad),'');
});

test('private chat includes dates for human and AI messages while escaping their original text',()=>{
 const c=fixture(),node={scrollHeight:100,scrollTop:0,clientHeight:50,innerHTML:''};
 Object.assign(c,{$:()=>node,v9Me:()=> 'owner',state:{profile:{name:'<Alex>'}},v9chat:{other:{name:'<Jamie>'}},v9chatRows:[{id:'human',sender:'owner',kind:'human',created:'2026-10-16T18:30:00Z',text:'<hello>'},{id:'ai',sender:'peer',kind:'agent',created:'2026-10-17T18:31:00Z',text:'<reply>'}],tr:zh=>zh,ParallelDialogueText:{agent:s=>s},v18Translation:()=>''});
 vm.runInContext(source.slice(source.indexOf('function v11DrawChat('),source.indexOf('\nasync function loadV9Chat(')),c);
 c.v11DrawChat(true);assert.equal((node.innerHTML.match(/<time datetime=/g)||[]).length,2);
 assert.match(node.innerHTML,/2026\/10\/16 11:30/);assert.match(node.innerHTML,/2026\/10\/17 11:31/);
 assert.match(node.innerHTML,/&lt;Alex&gt;/);assert.match(node.innerHTML,/&lt;hello&gt;/);assert.match(node.innerHTML,/&lt;reply&gt;/);
});

test('group transcripts also display the date and time of each actual message',async()=>{
 const c=fixture();let click,html='';
 Object.assign(c,{ParallelV9:{t:zh=>zh},v9Me:()=> 'owner',v9community:{groups:[{id:'g',label:'Study',members:[{id:'peer',name:'<Jamie>'}]}]},v16Portrait:()=>'',ParallelDialogueText:{agent:s=>s},document:{addEventListener:(_type,fn)=>click=fn},api:async()=>({messages:[{id:'m',sender:'peer',created:'2026-10-16T18:30:00Z',text:'<one>'}]}),openModal:(_title,body)=>html=body,setTimeout(){},clearTimeout(){}});
 c.window=c;vm.runInContext(readFileSync(new URL('../public/groups.js',import.meta.url),'utf8'),c);
 const button={dataset:{gathering:'open',id:'g'},disabled:false,isConnected:true};
 await click({target:{closest:()=>button},preventDefault(){}});
 assert.match(html,/<time datetime="2026-10-16T18:30:00.000Z">2026\/10\/16 11:30<\/time>/);
 assert.match(html,/&lt;Jamie&gt;/);assert.match(html,/&lt;one&gt;/);
});
