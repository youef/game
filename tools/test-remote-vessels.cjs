const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global;const T=global.THREE=require('../vendor/three.min.js');require('../assets/frontier-crew.js');require('../assets/prehistoric-island.js');require('../assets/rideable-ship.js');
const SHIP=FrontierShip,I=PrehistoricIsland,world=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),network=fs.readFileSync(path.join(__dirname,'../assets/world-multiplayer.js'),'utf8');
const C={THREE:T,lostIsland:I,N:641,CELL:4,HALF:1280};vm.createContext(C);vm.runInContext(world.slice(world.indexOf('const sst='),world.indexOf('// Grade the entire rectangular city grid'))+';this.hAt=hAt;this.isW=isW;this.waterLevel=waterLevel;',C);
const d0=world.indexOf('function portDeckHeight('),d1=world.indexOf('function onCityPaving(',d0);vm.runInContext(world.slice(d0,d1)+';this.portDeckHeight=portDeckHeight;',C);
const env={isW:C.isW,height:C.hAt,deck:C.portDeckHeight,minX:-1277,maxX:I.MAXX+43,maxZ:1277};
const ship=SHIP.create(T,null,{kind:'ship',routeCapable:true});Object.assign(ship,{x:646,z:405,th:Math.PI/2,worldId:SHIP.networkRef('ship',646,405)});SHIP.updateVisual(T,ship,.05,1,0,true);
const marine=SHIP.networkState(ship);assert.equal(marine.ref,'sea-ship-6460-4050');assert.equal(marine.kind,'ship');assert(SHIP.validWater(ship,ship.x,ship.z,ship.th,env));
for(const raw of [{...marine,kind:'gmc'},{...marine,ref:'sea-boat-10-10'},{...marine,speed:100000},{...marine,y:Infinity},{...marine,pitch:2},null])assert.equal(SHIP.decodeNetwork(raw),null);
const negative=SHIP.networkRef('boat',-160.2,245.6);assert(SHIP.decodeNetwork({...marine,kind:'boat',ref:negative}));
const remote=SHIP.remoteModel(T,'ship'),wake=remote.getObjectByName('Animated wake foam'),helm=remote.getObjectByName('Turning ship helm');remote.remoteVesselVisual({...marine,speed:18,steer:.8});assert(wake.material.opacity>.4);assert(Math.abs(helm.rotation.z)>.3);let disposed=0;wake.geometry.addEventListener('dispose',()=>disposed++);remote.releaseActor();assert.equal(disposed,1);
console.log('PASS shared vessel geometry, unique wake/helm visuals, strict optional payload and disposal');
class E{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.textContent='';this.className=''}
 append(...a){this.children.push(...a)}appendChild(a){this.append(a)}replaceChildren(...a){this.children=a}setAttribute(){}querySelector(){return null}
 get firstChild(){return this.children[0]}
 getContext(){return new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}
}
let time=0;const channels=[];const bus={channel(topic){const handlers=[],ch={topic,handlers,on(type,filter,f){handlers.push({type,event:filter.event,f});return ch},subscribe(f){f('SUBSCRIBED');return ch},track:async()=>{},presenceState:()=>({}),send:async m=>{for(const q of channels)if(q!==ch&&q.topic===topic)for(const h of q.handlers)if(h.type===m.type&&h.event===m.event)h.f({payload:JSON.parse(JSON.stringify(m.payload))});return 'ok'}};channels.push(ch);return ch},removeChannel:async ch=>{const i=channels.indexOf(ch);if(i>=0)channels.splice(i,1)}};
function client(id,initial){
 let snapshot=initial,vesselMap=new Map(),carMap=new Map(),carContacts=0,yielded=0,seated=0,models=0,wheelCalls=0;
 const doc={createElement:tag=>new E(tag),head:new E('head'),body:new E('body')},listeners={},win={THREE:T,PrehistoricIsland:I,FrontierShip:SHIP,FrontierWardrobe:{unpack:()=>({})},crypto:{randomUUID:()=>id},supabase:{createClient:()=>bus},createFrontierLobby:()=>({}),addEventListener:(k,f)=>listeners[k]=f};
 win.FrontierWheelMotion={motion:()=>wheelCalls++};
 const ctx={window:win,document:doc,localStorage:{getItem:()=>null,setItem(){}},location:{href:'https://example.test/game/world.html'},history:{replaceState(){}},URL,Math,Date,Number,performance:{now:()=>time},THREE:T,console,setTimeout,clearTimeout};
 vm.createContext(ctx);vm.runInContext(network,ctx);const mp=win.createWorldMultiplayer(),scene=new T.Scene();
 const game={scene,characters:['ezz'],vehicleIds:['gmc','a321neo'],snapshot:()=>({...snapshot}),vesselModel:(k,character,skin)=>{models++;assert.equal(character,'ezz');const driver=new T.Group(),rig=FrontierCrew.rig();driver.name='Remote vessel driver';driver.add(rig);driver.releaseActor=()=>FrontierCrew.release(rig);return SHIP.remoteModel(T,k,driver)},validateVessel:(v,x,z,h)=>v.ref===ship.worldId&&SHIP.validWater(ship,x,z,h,env)&&Math.abs(v.y-C.waterLevel(x,z))<1.4,
  vehicle:()=>new T.Group(),avatar:()=>new T.Group(),seatedAvatar:()=>{seated++;return new T.Group()},syncVehicles:m=>carMap=new Map(m),syncVessels:m=>vesselMap=new Map(m),yieldVehicle:()=>yielded++,canRide:()=>true,combat:{car(){carContacts++},reach:()=>false},message(){}};
 mp.bindGame(game);return {mp,scene,game,set:v=>snapshot=v,read:()=>snapshot,listeners,get vesselMap(){return vesselMap},get carMap(){return carMap},get counts(){return {carContacts,yielded,seated,models,wheelCalls}}};
}
const avatar={hp:100,damageable:true,x:634,y:1.655,z:397,yaw:0,character:'ezz',vehicle:'',vehicleRef:'',moving:false,pace:0};
// Execute the actual world snapshot and validator, not just a reconstructed packet.
const sp=world.indexOf(' snapshot:()=>'),se=world.indexOf('\n vehicleIds:',sp),snapshotCode=world.slice(sp+' snapshot:'.length,se).replace(/,\s*$/,'');
const worldSnap=vm.runInNewContext('('+snapshotCode+')',{flight:null,aboard:ship,SHIP,combat:{hp:100},currentCharacter:'ezz',outfit:'field',lookPatch:{}});
const packet=()=>worldSnap();const initial=packet();assert.equal(initial.vessel.ref,ship.worldId);assert.equal(initial.y,ship.g.position.y+ship.deckY);assert.equal(initial.damageable,false);assert.equal(initial.vehicle,'');
const vp=world.indexOf(' validateVessel:('),ve=world.indexOf('\n vesselModel:',vp),validator=world.slice(vp+' validateVessel:'.length,ve).replace(/,\s*$/,'');
const validate=vm.runInNewContext('('+validator+')',{boats:[ship],SHIP,boatEnv:env,waterLevel:C.waterLevel});assert(validate(initial.vessel,initial.x,initial.z,initial.yaw));assert(!validate({...initial.vessel,ref:'sea-ship-1-1'},initial.x,initial.z,initial.yaw));assert(!validate(initial.vessel,77,40,0));
const settle=async()=>{for(let i=0;i<5;i++)await Promise.resolve()};
(async()=>{
 const a=client('alpha',packet()),b=client('beta',avatar);
 time=100;a.mp.step(time);b.mp.step(time);await settle();time=150;b.mp.step(time);
 let p=[...b.mp.targets()].find(([id])=>id==='alpha')[1];
 assert.equal(p.target.vehicle,'sea-ship');assert.equal(p.target.damageable,false);assert.equal(p.target.y,marine.y);assert(p.body);assert(p.body.getObjectByName('Premium painted curved hull'));assert(p.body.getObjectByName('Remote vessel driver'));assert(p.body.getObjectByName('Hand.L').isBone);assert(b.vesselMap.has(ship.worldId));assert.equal(b.carMap.size,0);assert(!b.mp.tryEnter(),'boat not treated as a car passenger seat');assert.deepEqual(b.counts,{carContacts:0,yielded:0,seated:0,models:1,wheelCalls:0});
 const before=p.root.position.x;
 // Use actual vessel motion, broadcast snapshots, interpolate the remote position.
 ship.speed=8;for(let i=0;i<20;i++){SHIP.advance(ship,.05,1,0,env);SHIP.updateVisual(T,ship,.05,2+i*.05,0,true);a.set(packet());time+=100;a.mp.step(time);b.mp.step(time);await settle()}
 assert(p.root.position.x>before+2);assert(p.body.getObjectByName('Animated wake foam').material.opacity>0);assert.equal(b.counts.carContacts,0);assert.equal(b.counts.models,1);
 b.set(packet());time+=100;b.mp.step(time);await settle();assert(!p.root.visible,'local boat remains authoritative on this device');assert.equal(b.counts.yielded,0);assert.equal(b.vesselMap.size,0);
 b.set(avatar);time+=100;b.mp.step(time);assert(p.root.visible);assert(b.vesselMap.has(ship.worldId));
 let disposed=0;p.body.getObjectByName('Animated wake foam').geometry.addEventListener('dispose',()=>disposed++);
 // Invalid spoofed vessel ref is rejected, and an old non-vessel move is compatible.
 a.set({...packet(),vessel:{...packet().vessel,ref:'sea-ship-123-456'}});time+=100;a.mp.step(time);b.mp.step(time);assert.equal(p.target.vehicleRef,ship.worldId);
 a.set(avatar);time+=100;a.mp.step(time);await settle();b.mp.step(time+1);await settle();b.mp.step(time+2);assert.equal(p.target.vehicle,'');assert(!p.target.vessel);assert.equal(disposed,1);assert.equal(b.vesselMap.size,0);
 a.set({...avatar,vehicle:'gmc',vehicleRef:'game-car-1'});time+=100;a.mp.step(time);await settle();b.mp.step(time+1);await settle();b.mp.step(time+2);assert(b.carMap.has('game-car-1'),'existing remote cars still use the original path');assert(b.counts.seated>0);assert(b.counts.wheelCalls>0);assert.equal(b.vesselMap.size,0);
 a.set(packet());time+=100;a.mp.step(time);await settle();b.mp.step(time+1);await settle();b.mp.step(time+2);assert(b.vesselMap.has(ship.worldId));b.listeners.pagehide();assert.equal(b.vesselMap.size,0);assert.equal([...b.mp.targets()].length,0);
 // Actual production entry source is wired, not merely a demo harness.
 assert(world.includes('world-multiplayer.js?v=garage1-crew31-vessel2-pilot-room2-offline1-stream2'));assert(world.includes('rideable-ship.js?v=ship-vessel2-pilot'));
 assert(world.includes('vessel:SHIP.networkState(b)'));assert(world.includes('return SHIP.remoteModel(THREE,kind,driver)'));assert(world.includes('validateVessel:(v,x,z,heading)'));assert(world.includes('syncVessels:remotes=>'));
 assert(world.includes('if(b.remoteBusy)continue'));assert(world.includes('!b.remoteBusy&&Math.hypot'));
 for(const m of world.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
 console.log('PASS two isolated simulated game clients: actual moving vessel snapshot, remote hull position and wake, no car collisions/seats, duplicate local conflict handling, rejected spoof, old walk packets, channel cleanup and real world wiring');
})().catch(e=>{console.error(e);process.exitCode=1});
