const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../assets/world-multiplayer.js'),'utf8');
class E {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.textContent=''}
 append(...a){this.children.push(...a)}appendChild(a){this.append(a)}replaceChildren(...a){this.children=a}setAttribute(){}
 querySelector(){return null}get firstChild(){return this.children[0]}
}
function setup({solo=false,online=false,service=true,room='public-1'}={}){
 let reload=0,checkpoints=[],updates=[],api,tick=0,seq=0;
 const timers=new Map(),channels=[],handlers={},mem=new Map([['world-room',room]]);
 const bus={channel(topic){const ch={topic,on(){return ch},subscribe(f){ch.emit=f;return ch},track(){return new Promise(()=>{})},presenceState:()=>({})};channels.push(ch);return ch},removeChannel:async()=>{}};
 const win={crypto:{randomUUID:()=> 'test-player'},FrontierLand:{solo,online},supabase:service?{createClient:()=>bus}:null,createFrontierLobby:a=>{api=a;return {sync:()=>updates.push([a.room(),a.connection()])}},addEventListener:(k,f)=>handlers[k]=f};
 const ctx={window:win,document:{createElement:t=>new E(t),head:new E('head'),body:new E('body')},localStorage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},location:{href:'https://example.test/game/',reload(){reload++}},history:{replaceState(){}},URL,Math,Date,Number,performance:{now:()=>tick},console,setTimeout:f=>{timers.set(++seq,f);return seq},clearTimeout:k=>timers.delete(k)};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const mp=win.createWorldMultiplayer();mp.bindGame({saveCheckpoint:()=>checkpoints.push(mp.room()),syncVehicles(){},syncVessels(){},roomChanged(){}});
 return {state:()=>api.connection(),room:()=>api.room(),switchRoom:r=>api.switchRoom(r),channels,timers,mem,handlers,updates,checkpoints,get reload(){return reload},timeout(){const pending=[...timers.values()];timers.clear();pending.forEach(f=>f())}};
}
const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve()};
(async()=>{
 const a=setup();
 assert.equal(a.state(),'جارٍ الاتصال');assert.equal(a.channels.length,1);assert.equal(a.timers.size,1);
 a.switchRoom('public-1');assert.equal(a.channels.length,1); // saving during connection is not a retry
 a.timeout();assert.equal(a.state(),'الاتصال منقطع');
 a.switchRoom('public-1');await flush();assert.equal(a.channels.length,2);assert.equal(a.state(),'جارٍ الاتصال');
 a.channels[0].emit('SUBSCRIBED');assert.equal(a.state(),'جارٍ الاتصال','stale callback ignored');
 a.channels[1].emit('SUBSCRIBED');assert.equal(a.state(),'متصل','UI updated immediately even if presence track stalls');
 assert.equal(a.timers.size,0);assert.deepEqual(a.updates.at(-1),['public-1','متصل']);
 a.channels[1].emit('CHANNEL_ERROR');assert.equal(a.state(),'الاتصال منقطع');
 a.switchRoom('private-ABC123');await flush();assert.equal(a.room(),'private-ABC123');assert.equal(a.mem.get('world-room'),'private-ABC123');assert.equal(a.checkpoints.at(-1),'public-1');
 assert.equal(a.channels.at(-1).topic,'youef-world-v2-private-ABC123');a.channels[1].emit('SUBSCRIBED');assert.equal(a.state(),'جارٍ الاتصال');
 a.channels.at(-1).emit('SUBSCRIBED');assert.equal(a.state(),'متصل');
 a.switchRoom('public-4');assert.equal(a.room(),'private-ABC123');
 a.handlers.pagehide();assert.equal(a.timers.size,0);
 const b=setup({online:true,room:'private-ABC123'});b.channels[0].emit('SUBSCRIBED');b.switchRoom('public-2');assert.equal(b.reload,1);assert.equal(b.mem.get('world-room'),'public-2');assert.deepEqual(b.checkpoints,['private-ABC123']);assert.equal(b.state(),'جارٍ تبديل الغرفة');b.channels[0].emit('SUBSCRIBED');assert.equal(b.state(),'جارٍ تبديل الغرفة');
 const c=setup({solo:true});assert.equal(c.state(),'لعب فردي');assert.equal(c.channels.length,0);c.switchRoom('public-3');assert.equal(c.state(),'لعب فردي');assert.equal(c.channels.length,0);
 const d=setup({service:false});assert.equal(d.state(),'خدمة الاتصال غير متاحة');assert.equal(d.timers.size,0);
 console.log('PASS actual connection lifecycle: stalled track, timeout, retry, stale callbacks, room selection and reload, solo and missing service');
})().catch(e=>{console.error(e);process.exitCode=1});
