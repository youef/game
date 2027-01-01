const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');global.window=global;
const T=require('../vendor/three.min.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,B=FrontierTerminal,I=FrontierFlightInterior,g=()=>4.2,step=.025;
let n=0;function test(name,fn){fn();console.log('PASS '+name);n++}
function run(s,sec,input){for(let i=0;i<Math.ceil(sec/step);i++)A.step(s,step,input,g);return s}
test('Airport spawn is outside a walkable terminal; entrance, ramp, jetbridge and aircraft door connect',()=>{
 const {entryX,entryZ,doorX,doorZ}=B.gate;assert.equal(A.site.spawnX,entryX);assert.equal(A.site.spawnZ,entryZ);
 for(let x=entryX;x<=-810;x+=.25){const p={x,z:entryZ};B.collide(p,.35);assert(Math.abs(p.x-x)<.01&&Math.abs(p.z-entryZ)<.01)}
 let last=A.surface(-806,doorZ);for(let x=-805.5;x<=doorX;x+=.5){const y=A.surface(x,doorZ);assert(y>=last-.001&&y-last<.15);last=y}
 assert(Math.abs(A.surface(doorX,doorZ)-7.56)<.001);
 const wall={x:-776,z:doorZ+2};B.collide(wall,.3);assert(wall.z!==doorZ+2);
});
test('Saudia plane starts at gate A1 and guided taxi ends lined up with the runway',()=>{
 const s=A.gateFresh();assert(s.atGate&&s.grounded);assert(Math.abs(s.x-B.gate.x)<.01);assert(Math.abs(s.z-B.gate.z)<.01);
 for(let i=0;i<1800&&s.atGate;i++){A.step(s,step,{power:1},g);assert(A.contains(s.x,s.z));}
 assert(!s.atGate);assert(s.grounded);assert(A.runway(s.x,s.z));assert(Math.abs(s.heading-Math.PI)<.02);assert(s.speed<.1);assert(s.throttle===0);
 run(s,14,{power:1,pitch:1});assert(!s.grounded&&s.y>150);
});
test('Pilot can climb through both cloud layers to 1200m, then return and fully stop',()=>{
 const s=run(A.fresh(),70,{power:1,pitch:1});assert(!s.grounded);assert(s.y>=1150&&s.y<=1200);
 s.landing=true;s.stage=0;let j=0;for(;j<20000;j++){A.step(s,step,{},g);if(s.grounded&&s.speed<.25)break}assert(j<20000);assert(A.runway(s.x,s.z));assert(s.speed<.25);assert(s.gear);
});
test('3D deck, transparent windows, instrument panels and passenger cabin are generated',()=>{
 const scene=new T.Scene(),i=I.create(T,scene,null),p=A.geometry(T,true,null);
 let cabinParts=0;i.cabin.traverse(o=>{if(o.isMesh)cabinParts+=o.isInstancedMesh?o.count:1});assert(i.deck.children.length>50&&cabinParts>750);assert(i.cabin.children.some(o=>o.material?.transparent));assert(i.deck.children.some(o=>o.material?.transparent));assert(p.children.filter(o=>o.userData.innerHide).length>10);
 for(let mode=0;mode<4;mode++){const q=i.camera(T,mode,.1,.1);assert(q.eye.toArray().every(Number.isFinite));assert(q.look.distanceTo(q.eye)>20);i.apply(p,mode,A.fresh(),200);assert.equal(i.root.visible,mode>0);assert.equal(i.deck.visible,mode>0);assert.equal(i.cabin.visible,mode>0)}
 const l=i.camera(T,2),r=i.camera(T,3);assert(l.eye.x<0&&r.eye.x>0&&l.look.x<l.eye.x&&r.look.x>r.eye.x);
});
test('Cloud banks are world-locked, visibly dense inside and clear above',()=>{
 const scene=new T.Scene(),c=I.clouds(T,scene,null);c.update(0,480,0,1,.6);assert.equal(c.locations.length,49);assert.equal(c.group.children.length,147);const p=c.locations[24];assert(c.density(p.x,p.y,p.z)>.95);assert(c.density(p.x,1200,p.z)<.02);const z=p.z;const first=p.x;c.update(1,490,2,1,.6);assert.equal(c.locations[24].x,first);assert.equal(c.locations[24].z,z);
});
test('Passenger NPCs visibly move through terminal to boarding bridge',()=>{
 const scene=new T.Scene(),airport=A.build(T,scene,null);const npc=airport.getObjectByName('Passenger 1');assert(npc);B.update(airport,.2,true,1);assert(!npc.visible);for(let t=0;t<108;t++)B.update(airport,.2,true,t*.2);assert(npc.visible);const first=npc.position.clone();for(let t=108;t<600;t++)B.update(airport,.2,true,t*.2);assert(npc.position.distanceTo(first)>20);assert(npc.visible===false);assert(airport.getObjectByName('Passenger 16'));
});
test('Integration caps high altitudes only for civilian aircraft, preserves all other bounds',()=>{
 const world=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),mp=fs.readFileSync(path.join(__dirname,'../assets/world-multiplayer.js'),'utf8'),airport=fs.readFileSync(path.join(__dirname,'../assets/airport.js'),'utf8');
 for(const q of ['flight-interior.js?v=airport35','flight-terminal.js?v=airport35','airport.js?v=airport35','AIRPORT.surface(x,z,y)','!flight.state.atGate','weather:()=>({light:A.L,cover:A.cl,wet:A.wet'])assert(world.includes(q),q);
 assert(mp.includes("v.vehicle==='a321neo'?1210:160"));assert(airport.includes('SAUDIA'));assert(airport.includes('السعودية'));assert(airport.includes('Terminal?.taxi'));assert(airport.includes('cycleView'));assert(airport.includes('cameraBtn'));
});
console.log(n+' flight journey checks passed');
