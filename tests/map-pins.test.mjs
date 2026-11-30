import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
test('map refreshes retain the actual button and click action instead of detaching a focused paused avatar',()=>{
 const nodes=[],overlay={append(node){nodes.push(node);}},p={id:'paused-fixture',name:'Fixture',paused:true,lifecycle:'paused',position:{lat:37.43,lng:-122.17},activityLabel:'Paused'};
 let imageWrites=0;
 const context={v9community:{world:[p]},document:{createElement(){return {dataset:{},style:{},classList:{add(){}},setAttribute(){},set innerHTML(value){imageWrites++;this.html=value;},remove(){nodes.splice(nodes.indexOf(this),1);}};}},$:selector=>selector==='#mapOverlay'?overlay:null,$$:selector=>selector==='.v9-pin'?nodes:[],tr:(_zh,en)=>en,esc:String,v9lang:'en',screenPoint:(lat,lng)=>({x:lng,y:lat}),v20PeerBadge:()=> 'paused',JSON};vm.createContext(context);
 const source=readFileSync(new URL('../public/v9.js',import.meta.url),'utf8');vm.runInContext(source.slice(source.indexOf('positionMapMarkers=function'),source.indexOf('\nconst v9Notice')),context);
 context.positionMapMarkers();const original=nodes[0];assert.equal(original.dataset.nine,'viewPeer');
 context.positionMapMarkers();p.position={lat:37.431,lng:-122.171};context.positionMapMarkers();assert.equal(nodes.length,1);assert.equal(nodes[0],original);assert.equal(imageWrites,1);assert.equal(original.style.top,'37.431px');assert.equal(original.dataset.nine,'viewPeer');
 context.v9community.world=[];context.positionMapMarkers();assert.equal(nodes.length,0);
});
