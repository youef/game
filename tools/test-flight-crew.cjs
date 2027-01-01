const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1,close(){}});const root=path.resolve(__dirname,'..');
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/residents.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,I=FrontierFlightInterior,B=FrontierTerminal;
const pose=(m,t,dt,_a,_b,_c,_d,_e,rotate)=>{rotate('Thigh.L',Math.sin(t)*.2,0,0);rotate('Thigh.R',-Math.sin(t)*.2,0,0);return{height:0}};
const res=createResidents(pose),scene=new T.Scene(),inside=I.create(T,scene,null,res),plane=A.geometry(T,true,null),pass=(s)=>console.log('PASS '+s);
function ray(object,z,y){object.updateMatrixWorld(true);return new T.Raycaster(new T.Vector3(-3,y,z),new T.Vector3(1,0,0),0,1.8).intersectObject(object,true)}
const shell=plane.getObjectByName('Fuselage with real boarding opening'),door=plane.getObjectByName('boarding-door');
assert(shell&&door);assert.equal(ray(shell,15.3,4.35).length,0);assert(ray(shell,14.2,4.35).length>0);assert(ray(door,15.3,4.35).length>0);door.position.set(-.22,0,1.33);assert.equal(ray(door,15.3,4.35).length,0);
pass('A real fuselage aperture, physical closing panel and unobstructed open doorway');
const a=A.boardingScene(0),b=A.boardingScene(7),c=A.boardingScene(22),d=A.boardingScene(30);
assert(a.x<-3&&a.outside);assert(b.x<-1.8&&!b.outside);assert(c.z<13);assert.equal(d.x,0);assert.equal(d.z,11.2);assert(!d.outside);
for(let t=0;t<=30;t+=.05){const q=A.boardingScene(t);assert([q.x,q.y,q.z,...q.eye,...q.look].every(Number.isFinite))}
pass('Thirty-second in-game camera sequence covers bridge, doorway, cabin and free-walk handoff');
const check={x:-809,y:4.26,z:-569},gate={x:B.gate.doorX,y:7.56,z:B.gate.doorZ};
assert.equal(A.boardingAction(check,true,true,false,true,false),'verify');assert.equal(A.boardingAction(gate,true,true,true,true,false),'needVerify');assert.equal(A.boardingAction(gate,true,true,true,true,true),'board');
pass('The fictional flight pass must be validated at A1 before accessing cinematic boarding');
let p=inside.resolveWalk({x:2,z:6},{x:0,z:6});assert(Math.abs(p.x)<.27);p=inside.resolveWalk({x:0,z:4},{x:0,z:2},[{x:0,z:3}]);assert(p.z<2.55);p=inside.resolveWalk({x:0,z:1.5},{x:0,z:2});assert(p.z===1.5);
pass('Walking respects seat geometry and swept player-to-player collision');
const mock2d=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)}),doc={createElement:()=>({width:0,height:0,getContext:()=>mock2d})};
const inst=I.create(T,scene,doc,null),s=A.gateFresh();inst.apply(plane,1,s,100);s.speed=50;s.y=180;s.heading=2;s.bank=.18;s.pitch=.12;s.throttle=.8;s.vs=4;inst.apply(plane,1,s,300);assert(inst.telemetry.speed===180&&inst.telemetry.alt>175&&inst.telemetry.heading>110);assert(inst.deck.children.filter(o=>o.name==='Moving throttle lever').every(o=>o.rotation.x<0));assert(inst.deck.children.filter(o=>o.name==='Animated sidestick').every(o=>o.rotation.z>0));assert(inst.camera(T,4).fov===83);
pass('Live instruments, compass and animated throttle/sidesticks follow the actual arcade flight values');
(async()=>{
 const s=A.gateFresh();for(let i=0;i<160;i++){inside.apply(plane,4,s,1000+i*100,true,{x:0,z:15.3});if(inside.staff.every(p=>p.g.userData.motion))break;await new Promise(r=>setTimeout(r,20))}
 assert.equal(inside.staff.length,3);assert(inside.staff.every(p=>p.g.userData.motion));for(const p of inside.staff){assert(p.g.userData.actor.getObjectByName('frontier-skin')?.isSkinnedMesh);assert(p.g.userData.actor.getObjectByName('Crew name badge'));assert(p.g.userData.clothing.top==='long');assert.equal(p.g.userData.clothing.headwear,'off')}
 const copilot=inside.staff[0];assert(copilot.g.userData.airlineSeat&&copilot.g.userData.actor.getObjectByName('Pilot peak cap'));assert(inside.staff.some(p=>p.kind==='woman'));
 const welcome=inside.staff[1].g.position,msg=inside.speak(welcome.x-.85,welcome.z,s,30000,true);assert(msg.name.includes('مضيفة')&&msg.line.length>8);
 const person=inside.seats[0],line=inside.speak(person.position.x,person.position.z,s,40000,true);assert(line.name==='راكب');
 inside.releasePassengers(45000);assert(inside.staff.every(p=>!p.g.userData.actor));
 pass('Real glTF co-pilot and both cabin attendant rigs, tailored uniform attachments, seated pose, nearby conversation and resource release');
 const w=fs.readFileSync(path.join(root,'world.html'),'utf8'),mp=fs.readFileSync(path.join(root,'assets/world-multiplayer.js'),'utf8');
 for(const key of ['flight-interior.js?v=airport35','cabin:"gate-a1"','cabinPeers:()=>','flight.collidePeople','animateBoarding:'])assert(w.includes(key),key);
 assert(mp.includes("v.cabin==='gate-a1'"));
 pass('Actual game exposes remote boarding avatars, crew collision and cinematic player animation');
})().catch(e=>{console.error(e);process.exitCode=1});
