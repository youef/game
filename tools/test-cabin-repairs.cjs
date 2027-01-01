const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');global.createImageBitmap=async()=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/residents.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,B=FrontierTerminal,I=FrontierFlightInterior,scene=new T.Scene(),plane=A.geometry(T,true,null),g=A.build(T,scene,null),inside=I.create(T,scene,null);let pass=0;
function test(name,fn){fn();console.log('PASS '+name);pass++}
test('Door closing is a mandatory simulated interlock: zero movement until fully closed',()=>{
 const s=A.gateFresh(),x=s.x,z=s.z;for(let i=0;i<15;i++){A.step(s,.05,{power:1},()=>4.2);assert(s.doorProgress>0);assert.equal(s.x,x);assert.equal(s.z,z);assert.equal(s.speed,0)}
 for(let i=0;i<15;i++)A.step(s,.05,{power:1},()=>4.2);assert.equal(s.doorProgress,0);assert(s.speed>0);assert(s.z!==z);
 B.update(g,.05,false,2,{x:-810,y:4.26,z:-570},s.doorProgress);
 const one=g.getObjectByName('Boarding bridge door 1'),two=g.getObjectByName('Boarding bridge door -1');assert(Math.abs(one.position.z-two.position.z)<.63);
 inside.apply(plane,3,s,1000);const door=inside.cabin.getObjectByName('Interior boarding door');assert(door.visible&&Math.abs(door.position.z-15.315)<.001);
});
test('Actual lower sidewalls shield cockpit from engine and ground; closed door blocks line of sight',()=>{
 const s=A.fresh();inside.apply(plane,4,s,1000);inside.root.updateMatrixWorld(true);
 const ray=(target,a,b)=>new T.Raycaster(new T.Vector3(...a),new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),0,4).intersectObject(target,true);
 const shell=inside.deck.getObjectByName('Cockpit lower sidewall');assert(shell);assert(ray(shell,[-.68,4.30,17.1],[-2.3,4.0,17.1]).length>0);
 const door=inside.cabin.getObjectByName('Interior boarding door');assert(ray(door,[0,4.45,15.3],[-2,4.45,15.3]).length>0);
 assert(inside.deck.getObjectByName('Enclosed cockpit ceiling'));assert(inside.cabin.getObjectByName('Front galley solid wall'));
});
test('Window cameras are between rows with clear near-plane space, including sideways and rearward looks',()=>{
 const s=A.gateFresh();inside.apply(plane,3,s,1500);inside.root.updateMatrixWorld(true);
 for(const mode of [2,3]){const {eye,look}=inside.camera(T,mode,0,0);assert(Math.abs(eye.z-2.64)<.002);assert(eye.y>5.1);
  for(const p of [0,.8,-.8,1.25,-1.25]){const v=inside.camera(T,mode,p,0),dir=v.look.clone().sub(v.eye).normalize();const r=new T.Raycaster(v.eye,dir,.001,.11);assert.equal(r.intersectObject(inside.cabin,true).length,0,'near-camera surface collision')}
 }
 assert(inside.camera(T,4).eye.x===0);assert(inside.camera(T,1).eye.z>16);
});
test('Cinematic final shot does not place camera in the co-pilot or seat, and hides own body during handoff',()=>{
 const s=A.boardingScene(12);assert(Math.abs(s.eye[0])<.2&&s.eye[2]<15.75);assert(A.boardingScene(29).eye[0]===0);
 const w=fs.readFileSync(path.join(root,'assets/airport.js'),'utf8');assert(w.includes('player.visible=cinematic.elapsed<27'));assert(w.includes('cam.near=.075'));
});
test('Actual player animated boarding feet use the cabin floor, not outdoor terrain',()=>{
 const w=fs.readFileSync(path.join(root,'world.html'),'utf8'),src=w.slice(w.indexOf('function animateCharacter('),w.indexOf('await setupCharacter();'));
 const player=new T.Group(),rig=new T.Group(),modelRoot=new T.Group();player.position.y=7.76;player.add(rig);rig.add(modelRoot);const foot=new T.Object3D();foot.position.y=-.24;modelRoot.add(foot);
 const c={footCorrections:[],rig,modelRoot,modelBaseY:0,S:{x:0,z:0,y:7.76,over:false,fa:0,vy:0},moves:null,expedition:null,soleContacts:[{bone:foot,point:new T.Vector3()}],soleWorld:new T.Vector3(),nearestVeh:()=>null,locomotion:{speed:.65,slide:0,focus:0,wet:false},mountainSlide:{active:false},animateFace(){},evaluateHeroPose:()=>({height:0,tilt:0}),poseBone(){},damp:(a,b)=>b,clamp:(a,b,c)=>Math.max(b,Math.min(c,a)),window:{},surfaceAt(){throw Error('outdoor terrain called during boarding')},Number,Math};
 vm.createContext(c);vm.runInContext(src+';this.animateCharacter=animateCharacter;',c);c.animateCharacter(1,true,false,true,.05,7.76);const sole=foot.getWorldPosition(new T.Vector3());assert(sole.y>7.759&&sole.y<7.79,sole.y);
});
(async()=>{
 const pose=(m,t,dt,_a,_b,_c,_d,_e,rotate)=>{rotate('Thigh.L',Math.sin(t)*.16,0,0);rotate('Thigh.R',-Math.sin(t)*.16,0,0);return{height:0}},res=createResidents(pose),i=I.create(T,new T.Scene(),null,res),s=A.gateFresh();
 for(let dt=0;dt<180;dt++){i.apply(plane,4,s,1000+dt*100,true,{x:0,z:15.3});if(i.staff.every(p=>p.g.userData.motion)&&dt>15)break;await new Promise(r=>setTimeout(r,15))}
 assert(i.staff.every(p=>p.g.userData.motion));const pilot=i.staff[0].g,pilotActor=pilot.userData.actor;
 const hip=pilotActor.getObjectByName('Thigh.L').getWorldPosition(new T.Vector3());const head=pilotActor.getObjectByName('Head').getWorldPosition(new T.Vector3());
 assert(hip.y>4.14&&hip.y<4.26,hip.y);assert(head.y>4.72&&head.y<5.25,head.y);
 for(const p of i.staff.filter(p=>!p.seated)){let min=Infinity;for(const side of ['.L','.R'])for(const z of [-.069,.175]){const foot=p.g.userData.actor.getObjectByName('Foot'+side),v=foot.localToWorld(new T.Vector3(0,.125,z));min=Math.min(min,v.y)}assert(min>3.47&&min<3.55,min)}
 s.taxi=true;s.doorProgress=0;i.apply(plane,3,s,29000);assert(i.staff.every(p=>p.g.userData.airlineSeat));assert(i.cabin.children.filter(o=>o.name==='Cabin crew jump seat').every(o=>o.visible));
 console.log('PASS real skinned co-pilot height, crew feet against flat cabin floor, and attendants seated when aircraft moves');pass++;
 console.log(pass+' cabin-repair checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
