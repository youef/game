const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');global.window=global;require('../assets/last-position.js');require('../assets/flight-terminal.js');require('../assets/airport.js');
const P=FrontierPosition,A=FrontierAirport,w=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),mult=fs.readFileSync(path.join(__dirname,'../assets/world-multiplayer.js'),'utf8');
let n=0;function test(name,f){f();console.log('PASS '+name);n++}
function storage(){const m=new Map();return{m,getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
function run(st=storage(),initial='public-1'){
 let room=initial,time=0,allowed=true,current={x:100,y:4,z:80,yaw:.2,face:.3,pitch:.32,dist:5},restored=null,checks=0,fallbacks=0;
 const c=P.create({storage:st,room:()=>room,state:()=>current,now:()=>time,canSave:()=>{checks++;return allowed},validate:v=>v.x===999?null:{x:v.x,y:v.y,z:v.z},apply:v=>{restored=v;current={...v}},fallback:()=>{fallbacks++;current={x:0,y:4,z:0,yaw:0,face:0,pitch:.32,dist:5}}});
 return {st,c,setRoom:r=>room=r,time:t=>time=t,setSafe:b=>allowed=b,move:(x,z)=>Object.assign(current,{x,z}),get restored(){return restored},get checks(){return checks},get fallbacks(){return fallbacks}};
}
test('First enter uses normal spawn, and a stopped player reopens at the last saved position including heading',()=>{
 const r=run();assert.equal(r.c.enter(),'new');assert(r.c.save());r.time(1000);r.move(145.2,-88.5);assert(r.c.save());const newSession=run(r.st);assert.equal(newSession.c.enter(),'restored');assert.equal(newSession.restored.x,145.2);assert.equal(newSession.restored.z,-88.5);assert(Math.abs(newSession.restored.yaw-.2)<1e-8);assert.equal(newSession.c.enter(),'same');
});
test('Closing immediately between periodic saves flushes the newest position',()=>{
 const r=run();r.c.enter();r.c.save();r.time(100);r.move(101,81);assert(!r.c.save());assert(r.c.save(true));const reopened=run(r.st);reopened.c.enter();assert.equal(reopened.restored.x,101);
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
 const S={x:-700,y:4.26,z:-550,grounded:true,dead:false,over:false};
 const c={S,AIRPORT:A,HALF:1280,lostIsland:{inside:(x,z)=>x>1800&&x<2400&&z>100&&z<800,land:()=>true},surfaceAt:(x,z,y)=>A.contains(x,z)?A.surface(x,z,y):heights,window:{FrontierTerminal,frontierPlaying:true,frontierEntered:true,frontierSurvival:null,landmarkLift:null,encounters:null},resolve:(p,r,f)=>A.collide(p,r,f),resolveV:(p)=>{if(blocked)p.x+=3},portDeckHeight:()=>null,isW:()=>water,flight:null,aboard:false,worldMP:{isRiding:()=>false},patrol:{locked:false},gear:{open:false},expedition:{busy:false},locomotion:{wet:false},mountainSlide:{active:false},Math,Number};
 vm.createContext(c);vm.runInContext(src+';this.restoreGround=restoreGround;this.checkpointSafe=checkpointSafe;',c);return {c,S,block:b=>blocked=b,water:b=>water=b,height:y=>heights=y};
}
test('Actual world adapter restores an airport ramp and fictional island surface, not air or invalid coordinates',()=>{
 const {c}=worldAdapter(),bridge={x:-775,z:FrontierTerminal.BRIDGE.z,y:7.56};
 assert.equal(c.restoreGround(bridge,true).y,7.56);assert.equal(c.restoreGround({x:2100,z:510,y:4.26},true).x,2100);assert.equal(c.restoreGround({x:0,z:0,y:480},true),null);assert.equal(c.restoreGround({x:4800,z:0,y:4.26},true),null);
});
test('Actual world adapter rejects death, active flight, swimming, and a newly obstructed checkpoint',()=>{
 const {c,S,block,water}=worldAdapter();assert(c.checkpointSafe());S.dead=true;assert(!c.checkpointSafe());S.dead=false;c.flight={active:true,state:{grounded:false}};assert(!c.checkpointSafe());c.flight={active:true,state:{grounded:true,atGate:true,speed:0,taxi:false}};assert(c.checkpointSafe());c.flight=null;c.locomotion.wet=true;assert(!c.checkpointSafe());c.locomotion.wet=false;block(true);assert(!c.checkpointSafe());block(false);S.x=0;S.z=0;water(true);assert.equal(c.restoreGround(S,false),null);
});
test('Real entry point restores once before rendering and saves on pause, close, visibility and room switch',()=>{
 for(const s of ['last-position.js?v=position30','checkpoint?.save();','createCheckpoint();\n worldMP.bindGame(worldGame)','if(inLobby)checkpoint?.save(true)','checkpoint?.enter()','addEventListener(\'pagehide\',()=>checkpoint.save(true))','document.hidden)checkpoint.save(true)'])assert(w.includes(s),s);
 assert(mult.includes('if(room!==r)game?.saveCheckpoint?.()'));assert(mult.includes('room:()=>room'));assert(mult.includes('game?.roomChanged?.()'));
});
console.log(n+' last-position tests passed');
