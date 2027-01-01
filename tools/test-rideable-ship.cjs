const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global;const T=global.THREE=require('../vendor/three.min.js');require('../assets/frontier-crew.js');require('../assets/prehistoric-island.js');require('../assets/rideable-ship.js');require('../assets/adventure-journal.js');
const I=PrehistoricIsland,SHIP=FrontierShip,world=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8');
// Use the actual game's coastline carve, terrain interpolation and island floor, not an invented ocean.
const C={THREE:T,lostIsland:I,N:641,CELL:4,HALF:1280};vm.createContext(C);
const begin=world.indexOf('const sst='),end=world.indexOf('// Grade the entire rectangular city grid');assert(begin>=0&&end>begin);
vm.runInContext(world.slice(begin,end)+';this.hAt=hAt;this.isW=isW;this.waterLevel=waterLevel;',C);
const deckStart=world.indexOf('function portDeckHeight('),deckEnd=world.indexOf('function onCityPaving(',deckStart);
vm.runInContext(world.slice(deckStart,deckEnd)+';this.portDeckHeight=portDeckHeight',C);
const env={isW:C.isW,height:C.hAt,deck:C.portDeckHeight,surface:(x,z)=>C.portDeckHeight(x,z)??C.hAt(x,z),minX:-1277,maxX:I.MAXX+43,maxZ:1277};
const b=SHIP.create(T,null,{kind:'ship',routeCapable:true});Object.assign(b,{x:646,z:405,th:Math.PI/2});
assert(b.g.getObjectByName('Premium painted curved hull'));assert(b.g.getObjectByName('Smooth submerged curved hull'));assert(b.g.getObjectByName('Turning ship helm'));assert(b.g.getObjectByName('Chart display surface'));assert(b.g.getObjectByName('Animated wake foam'));assert(SHIP.validWater(b,b.x,b.z,b.th,env));
let elapsed=[];
for(const target of ['island','home','island']){
 assert(SHIP.beginRoute(b,target));let time=0,reached=false,peak=0;
 for(let i=0;i<4200;i++){
  const result=SHIP.advance(b,.05,0,0,env);time+=.05;peak=Math.max(peak,b.speed);
  assert(C.isW(b.x,b.z));assert(C.hAt(b.x,b.z)<-.6);assert(SHIP.validWater(b,b.x,b.z,b.th,env));
  if(result.arrived){reached=true;break}assert(b.assist,'route unexpectedly blocked: '+result.notice)
 }
 assert(reached);assert(peak>20);assert.equal(b.speed,0);
 const exit=SHIP.exitPoint(b,env);assert(exit);assert.equal(exit.dock,target);assert(exit.y===2.6||exit.y===1.655);elapsed.push(time.toFixed(1))
}
console.log('PASS actual mainland-to-Dinosaur-Island-to-mainland round-trip (three full automatic passages), terrain clearance and existing pier exits; seconds:',elapsed.join(', '));
const inland=SHIP.create(T,null,{kind:'boat',routeCapable:false});Object.assign(inland,{x:-160,z:245,th:Math.PI});assert(!SHIP.beginRoute(inland,'island'));
b.x=1000;b.z=500;b.speed=17;assert.equal(SHIP.exitPoint(b,env),null);assert(SHIP.exitPoint(b,env,true));
SHIP.beginRoute(b,'island');SHIP.advance(b,.05,.8,0,env);assert.equal(b.assist,null);
b.speed=18;b.steering=.6;SHIP.updateVisual(T,b,.05,2,0);assert(b.wake.material.opacity>0);assert.notEqual(b.helm.rotation.z,0);
const cam=new T.PerspectiveCamera(58,1.5,.1,3000);b.normalFov=58;for(const mode of ['chase','bridge','side','orbit']){b.cameraMode=mode;const ok=SHIP.camera(T,cam,b,.05);assert.equal(ok,mode!=='orbit');assert(cam.position.toArray().every(Number.isFinite))}assert.equal(cam.fov,58);
console.log('PASS manual override, protected open-water exit, wake/helm animation and ship cameras');

// Execute the actual patched game entry's boat section with a small DOM and the same terrain.
const ids=new Map(),ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
function el(tag='div'){const children=[],obj={tag,children,hidden:false,textContent:'',style:{},classList:{toggle(){}},setAttribute(){},append(o){children.push(o)},click(){this.onclick?.()},getContext(){return ctx}};
 Object.defineProperty(obj,'id',{get(){return this._id},set(x){this._id=x;ids.set(x,this)}});
 Object.defineProperty(obj,'innerHTML',{set(s){for(const m of s.matchAll(/id="([^"]+)"/g)){const field=el();field.id=m[1]}},get(){return ''}});return obj}
const document={createElement:el,body:el('body'),head:el('head'),getElementById:id=>ids.get(id)};
const S={x:634,y:1.655,z:397,car:null},player=new T.Group(),scene=new T.Scene(),POI=[],messages=[],gameCam=new T.PerspectiveCamera(58,1.5,.1,3000);
const journalData=new Map(),journal=FrontierAdventureJournal.create({storage:{getItem:k=>journalData.get(k),setItem:(k,v)=>journalData.set(k,v)}});
const heroRig=FrontierCrew.rig(),modelRoot=new T.Group();modelRoot.add(heroRig);player.add(modelRoot);scene.add(player);
const saveCalls=[];const room={rig:heroRig,modelRoot,modelBaseY:0,performance,checkpoint:{save:force=>saveCalls.push([force,S.x,S.z])},adventureJournal:journal,window:{FrontierShip:SHIP},THREE:T,document,msg:t=>messages.push(t),S,scene,cam:gameCam,player,bd:{},resetLocomotion(){},setControl(){},POI,HALF:1280,lostIsland:I,ix:-160,iz:345,isW:C.isW,hAt:C.hAt,waterLevel:C.waterLevel,portDeckHeight:C.portDeckHeight,surfaceAt:env.surface};
vm.createContext(room);const i=world.indexOf('const boats=[],SHIP='),j=world.indexOf('let driverFit=',i);assert(i>=0&&j>i);
vm.runInContext(world.slice(i,j)+';this.boats=boats;this.getAboard=()=>aboard;this.toggleBoat=toggleBoat;this.boatStep=boatStep;this.boatVisualStep=boatVisualStep;this.updateBoatPilot=updateBoatPilot;',room);
assert(room.boats.length>=5);assert(POI.some(q=>q[0].includes('مرسى السفن')));
const localVessel=room.boats.find(b=>b.kind==='ship');assert.equal(localVessel.worldId,SHIP.networkRef('ship',SHIP.DOCKS.home.x,SHIP.DOCKS.home.z));
const syncText=world.match(/syncVessels:remotes=>\{[^\n]+\},/)[0].slice('syncVessels:'.length,-1);vm.runInContext('this.syncVessels='+syncText,room);
room.syncVessels(new Map([[localVessel.worldId,new T.Group()]]));assert(localVessel.remoteBusy);assert(!localVessel.g.visible);assert(!room.toggleBoat(),'remote-occupied vessel is not boardable');
room.syncVessels(new Map());room.boatVisualStep(.05,1);assert(!localVessel.remoteBusy);assert(localVessel.g.visible);assert(room.toggleBoat());let ship=room.getAboard();
room.syncVessels(new Map([[ship.worldId,new T.Group()]]));assert(!ship.remoteBusy,'no forced surrender of the local boat');
assert.equal(ship.kind,'ship');assert.equal(saveCalls.length,1);assert.equal(saveCalls[0][0],true);assert.equal(player.visible,true);assert(player.position.y>ship.g.position.y+3.9);assert.equal(ids.get('shipHud').hidden,false);
ids.get('shipCamera').click();assert.equal(ship.cameraMode,'bridge');SHIP.camera(T,gameCam,ship,.05);room.updateBoatPilot(ship);assert.equal(gameCam.fov,65);assert.equal(player.visible,false);ids.get('shipCamera').click();room.updateBoatPilot(ship);assert.equal(player.visible,true);
ids.get('shipRoute').click();assert.equal(ship.assist.target,'island');
let arrived=false;for(let n=0;n<2200;n++){room.boatStep(.05,0,0,n*.05);if(n%60===0)room.updateBoatPilot(ship);if(n===350){assert(room.toggleBoat());assert.equal(room.getAboard(),ship)}if(ship.arrival==='island'){arrived=true;break}}
assert(arrived);assert.equal(saveCalls.length,2);assert.equal(saveCalls[1][0],true);assert(messages.some(m=>m.includes('وصلت إلى جزيرة الديناصورات')));assert.equal(journal.snapshot().sea,1);assert(journal.snapshot().seaFlags.island);
assert(room.toggleBoat());assert.equal(room.getAboard(),null);assert.equal(saveCalls.length,3);assert.equal(ids.get('shipHud').hidden,true);assert.equal(player.visible,true);assert.equal(S.z,510);assert.equal(S.y,2.6);assert.equal(gameCam.fov,58);
assert(room.toggleBoat());assert.equal(room.getAboard(),ship);ids.get('shipRoute').click();assert.equal(ship.assist.target,'home');
for(let n=0;n<2200&&ship.arrival!=='home';n++)room.boatStep(.05,0,0,n*.05);
assert.equal(ship.arrival,'home');assert.equal(journal.snapshot().sea,2);assert(journal.snapshot().seaFlags.home);assert(room.toggleBoat());assert.equal(room.getAboard(),null);
console.log('PASS actual world entry: city pier boarding, visible ship HUD, camera, assisted route, safe docking, exit on dinosaur pier and restore player/camera');

// Each small craft must approach its own berth without parking inside the ferry.
for(const [x,z,goal] of [[642,389.5,'island'],[1575,504.7,'home']]){
 const boat=SHIP.create(T,null,{kind:'boat',routeCapable:true});
 Object.assign(boat,{x,z,th:Math.PI/2});
 assert(SHIP.beginRoute(boat,goal));
 for(let i=0;i<2200;i++){
  const result=SHIP.advance(boat,.05,0,0,env);
  assert(!result.blocked,'blocked small craft route to '+goal);
  if(result.arrived)break;
 }
 const dock=SHIP.DOCKS[goal],p=SHIP.exitPoint(boat,env);
 assert.equal(boat.arrival,goal);assert.equal(p?.dock,goal);
 assert.equal(p.y,env.deck(p.x,p.z));
 assert(Math.hypot(boat.x-dock.x,boat.z-dock.z)>6);
}
console.log('PASS both Sahl 85 routes, ferry clearance at berth and pier exits');
