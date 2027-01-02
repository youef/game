const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');global.window=global;require('../assets/last-position.js');require('../assets/flight-terminal.js');require('../assets/airport.js');require('../assets/rideable-ship.js');require('../assets/prehistoric-island.js');
const P=FrontierPosition,A=FrontierAirport,w=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),mult=fs.readFileSync(path.join(__dirname,'../assets/world-multiplayer.js'),'utf8');
let n=0;function test(name,f){f();console.log('PASS '+name);n++}
function storage(){const m=new Map();return{m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
function run(st=storage(),initial='public-1'){
 let room=initial,time=0,allowed=true,current={x:100,y:4,z:80,yaw:.2,face:.3,pitch:.32,dist:5},restored=null,checks=0,fallbacks=0;
 const c=P.create({storage:st,room:()=>room,state:()=>current,now:()=>time,canSave:()=>{checks++;return allowed},validate:v=>v.x===999?null:{x:v.x,y:v.y,z:v.z},apply:v=>{restored=v;current={...v}},fallback:()=>{fallbacks++;current={x:0,y:4,z:0,yaw:0,face:0,pitch:.32,dist:5}}});
 return {st,c,setRoom:r=>room=r,time:t=>time=t,setSafe:b=>allowed=b,move:(x,z)=>Object.assign(current,{x,z}),look:(face,dist)=>Object.assign(current,{face,dist}),get restored(){return restored},get checks(){return checks},get fallbacks(){return fallbacks}};
}
test('First enter uses normal spawn, and a stopped player reopens at the last saved position including heading',()=>{
 const r=run();assert.equal(r.c.enter(),'new');assert(r.c.save());r.time(1000);r.move(145.2,-88.5);assert(r.c.save());const newSession=run(r.st);assert.equal(newSession.c.enter(),'restored');assert.equal(newSession.restored.x,145.2);assert.equal(newSession.restored.z,-88.5);assert(Math.abs(newSession.restored.yaw-.2)<1e-8);assert.equal(newSession.c.enter(),'same');
});
test('Closing immediately between periodic saves flushes the newest position',()=>{
 const r=run();r.c.enter();r.c.save();r.time(100);r.move(101,81);assert(!r.c.save());assert(r.c.save(true));const reopened=run(r.st);reopened.c.enter();assert.equal(reopened.restored.x,101);
});
test('A stopped player changing only facing or zoom still saves the update',()=>{
 const r=run();r.c.enter();assert(r.c.save());r.time(1000);r.look(.8,9);assert(r.c.save());const next=run(r.st);next.c.enter();assert.equal(next.restored.face,.8);assert.equal(next.restored.dist,9);
 const empty=P.create({storage:r.st,room:()=> 'solo',state:()=>null,validate:v=>v,apply(){}});empty.enter();assert(!empty.save(true));
});
test('Unsafe states do not overwrite safe checkpoint, and inactive room cannot write another room',()=>{
 const r=run();r.c.enter();r.c.save();r.setSafe(false);r.move(900,900);assert(!r.c.save(true));r.setSafe(true);r.setRoom('private-ABC123');assert(!r.c.save(true));assert.equal(r.c.enter(),'new');assert.equal(r.fallbacks,1);
 r.move(66,77);r.time(1000);assert(r.c.save(true));r.setRoom('public-1');assert.equal(r.c.enter(),'restored');assert.equal(r.restored.x,100);r.setRoom('private-ABC123');assert.equal(r.c.enter(),'restored');assert.equal(r.restored.x,66);
});
test('Corrupt, impossible, missing and storage-disabled data cannot break startup',()=>{
 const st=storage();st.setItem(P.PREFIX+'public-1','{oops');assert.equal(run(st).c.enter(),'new');
 assert.equal(P.normalize({v:1,x:Infinity,y:0,z:1,yaw:0,face:0,pitch:0,dist:4}),null);
 const disabled={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};const r=run(disabled);assert.equal(r.c.enter(),'new');assert(!r.c.save(true));
});
test('Storage and expensive collision checks are throttled even when unsafe',()=>{
 const r=run();r.c.enter();r.setSafe(false);for(let i=0;i<90;i++){r.time(i*16);r.c.save()}assert(r.checks<=2);r.setSafe(true);r.time(2000);assert(r.c.save());
});
const src=w.slice(w.indexOf('function restoreGround(q,search=false)'),w.indexOf('function applyCheckpoint(q)'));
function worldAdapter(){
 let blocked=false,water=false,heights=4.26;
 const S={x:-700,y:4.26,z:-550,yaw:.2,face:.4,pitch:.32,dist:5.2,grounded:true,dead:false,over:false};
 const I=PrehistoricIsland,SHIP=FrontierShip,deck=(x,z)=>x>1280?I.deckHeight(x,z):x>=590&&x<=638&&Math.abs(z-397)<=3.5?1.655:null;
 const surface=(x,z,y)=>A.contains(x,z)?A.surface(x,z,y):deck(x,z)??heights;
 const c={S,AIRPORT:A,SHIP,boatEnv:{deck,isW:()=>water,surface},HALF:1280,lostIsland:{inside:I.inside,land:()=>true},surfaceAt:surface,window:{FrontierTerminal,frontierPlaying:true,frontierEntered:true,frontierSurvival:null,landmarkLift:null,encounters:null},resolve:(p,r,f)=>A.collide(p,r,f),resolveV:(p)=>{if(blocked)p.x+=3},portDeckHeight:deck,isW:()=>water,flight:null,aboard:false,worldMP:{isRiding:()=>false},patrol:{locked:false},gear:{open:false},expedition:{busy:false},locomotion:{wet:false},mountainSlide:{active:false},Math,Number};
 vm.createContext(c);vm.runInContext(src+';this.restoreGround=restoreGround;this.checkpointSafe=checkpointSafe;this.checkpointRecord=checkpointRecord;',c);return {c,S,block:b=>blocked=b,water:b=>water=b,height:y=>heights=y};
}
test('Actual world adapter restores an airport ramp and fictional island surface, not air or invalid coordinates',()=>{
 const {c}=worldAdapter(),bridge={x:-775,z:FrontierTerminal.BRIDGE.z,y:7.56};
 assert.equal(c.restoreGround(bridge,true).y,7.56);assert.equal(c.restoreGround({x:2100,z:510,y:4.26},true).x,2100);assert.equal(c.restoreGround({x:0,z:0,y:480},true),null);assert.equal(c.restoreGround({x:4800,z:0,y:4.26},true),null);
});
test('Actual world adapter rejects death, active flight, swimming, and a newly obstructed checkpoint',()=>{
 const {c,S,block,water}=worldAdapter();assert(c.checkpointSafe());S.dead=true;assert(!c.checkpointSafe());S.dead=false;c.flight={active:true,state:{grounded:false}};assert(!c.checkpointSafe());c.flight={active:true,state:A.gateFresh()};assert(c.checkpointSafe());c.flight=null;c.locomotion.wet=true;assert(!c.checkpointSafe());c.locomotion.wet=false;block(true);assert(!c.checkpointSafe());block(false);S.x=0;S.z=0;water(true);assert.equal(c.restoreGround(S,false),null);
});
test('Aircraft checkpoints use the same actual ground exit at both fictional airports',()=>{
 const {c,S}=worldAdapter();const f=A.gateFresh();c.flight={active:true,state:f};let p=c.checkpointRecord();assert.equal(p.x,FrontierTerminal.gate.doorX-2);assert.equal(p.y,7.56);assert(c.checkpointSafe());assert.deepEqual([p.x,p.y,p.z],Object.values(A.parkedExit(f,c.surfaceAt)));
 const r={...f,atGate:false,atRegional:true,x:A.regional.standX,z:A.regional.standZ};c.flight.state=r;p=c.checkpointRecord();assert.equal(p.x,r.x+12);assert.equal(p.z,r.z);assert(c.checkpointSafe());
 for(const other of [{...r,grounded:false},{...r,taxi:true},{...r,parkingRegional:true},{...r,parkingHome:true},{...r,speed:2}]){c.flight.state=other;assert.equal(c.checkpointRecord(),null);assert(!c.checkpointSafe())}
});
test('Stationary ferry at the actual piers saves dry land; moving and offshore boats do not',()=>{
 const {c,S,water}=worldAdapter();const d=FrontierShip.DOCKS;water(true);
 for(const name of ['home','island']){
  const dock=d[name];c.aboard={kind:'ship',routeCapable:true,x:dock.x,z:dock.z,speed:0,assist:{done:true}};S.x=dock.x;S.z=dock.z;const p=c.checkpointRecord();assert(p);assert.equal(p.z,dock.exitZ);assert.equal(p.y,name==='home'?1.655:2.6);assert(c.checkpointSafe(),'safe dock '+name);
  c.aboard.speed=1;assert(!c.checkpointSafe());c.aboard.speed=0;c.aboard.assist={done:false};assert(!c.checkpointSafe());c.aboard.assist=null;
 }
 c.aboard={kind:'ship',routeCapable:true,x:1000,z:500,speed:0,assist:null};assert.equal(c.checkpointRecord(),null);assert(!c.checkpointSafe());
 c.aboard={kind:'boat',routeCapable:false,x:d.home.x,z:d.home.z,speed:0};assert(!c.checkpointSafe());
});
test('Reopening after a completed voyage resumes at the destination pier, not the old pier or sea',()=>{
 const {c,S,water}=worldAdapter(),st=storage(),home=FrontierShip.DOCKS.home,island=FrontierShip.DOCKS.island;
 const rec=P.create({storage:st,room:()=> 'solo',state:c.checkpointRecord,canSave:c.checkpointSafe,validate:q=>c.restoreGround(q,true),apply(){}});rec.enter();
 Object.assign(S,{x:home.exitX,z:home.exitZ,y:1.655});water(true);assert(rec.save(true));
 c.aboard={kind:'ship',routeCapable:true,x:1000,z:500,speed:18,assist:{done:false}};assert(!rec.save(true));assert.equal(rec.read('solo').x,home.exitX);
 c.aboard={kind:'ship',routeCapable:true,x:island.x,z:island.z,speed:0,assist:{done:true}};assert(rec.save(true));
 const saved=rec.read('solo');assert.equal(saved.y,2.6);assert.equal(saved.z,island.exitZ);assert(!PrehistoricIsland.collide({x:saved.x,z:saved.z},.48));
 let applied;const reopened=P.create({storage:st,room:()=> 'solo',state:()=>S,validate:q=>c.restoreGround(q,true),apply:q=>applied=q});assert.equal(reopened.enter(),'restored');assert.equal(applied.x,saved.x);assert.equal(applied.z,island.exitZ);assert.equal(applied.y,2.6);
 c.aboard=null;water(false);c.flight={active:true,state:{...A.gateFresh(),x:A.regional.standX,z:A.regional.standZ,atGate:false,atRegional:true}};
 assert(rec.save(true));assert.equal(rec.read('solo').x,A.regional.standX+12);
 c.flight.state.grounded=false;assert(!rec.save(true));assert.equal(rec.read('solo').x,A.regional.standX+12);
});
test('Real entry point restores once before rendering and saves on pause, close, visibility and room switch',()=>{
 for(const s of ['last-position.js?v=position32-clockspawn','checkpoint?.save();','createCheckpoint();','worldMP.bindGame(worldGame)','if(inLobby)checkpoint?.save(true)','checkpoint?.enter()','addEventListener(\'pagehide\',()=>checkpoint.save(true))','document.hidden)checkpoint.save(true)','if(result.arrived)checkpoint?.save(true)','if(!force)checkpoint?.save(true)','saveCheckpoint:()=>checkpoint?.save(true)'])assert(w.includes(s),s);
 assert(mult.includes('if(room!==r)game?.saveCheckpoint?.()'));assert(mult.includes('room:()=>room'));assert(mult.includes('game?.roomChanged?.()'));
});
console.log(n+' last-position tests passed');
