const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1,close(){}});
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.resolve(__dirname,'..',url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
global.localStorage={getItem:()=>null,setItem(){}};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');const Ground=require('../assets/hero-ground-motion.js');
const source=fs.readFileSync(path.resolve(__dirname,'../world.html'),'utf8'),a=source.indexOf('function evaluateHeroPose('),b=source.indexOf('function animateCharacter(',a);
const pose=vm.runInNewContext(source.slice(a,b)+'\nevaluateHeroPose',{Math,Number,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),lerp:(a,b,t)=>a+(b-a)*t,damp:(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))});
const state=()=>({speed:0,phase:0,blend:0,sprint:0,air:0,swim:0,slide:0,land:0,turn:0,grade:0,focus:0,speedSample:0,accel:0});
function sample(u,run){
 const m={...state(),speed:run?9.6:1.95,phase:u*2*Math.PI,blend:1,sprint:run?1:0};const angles={};
 const result=pose(m,0,0,true,run,false,0,false,(name,x,y,z)=>angles[name]=[x,y,z]);
 const roll=angles['Thigh.L'][0]+angles['Shin.L'][0]+angles['Foot.L'][0];
 return {roll,knee:-angles['Shin.L'][0],cadence:result.cadence,stance:result.stance};
}
for(const run of [false,true]){
 const ref=sample(0,run),s=ref.stance;
 assert(ref.cadence>(run?2.0:1.3)&&ref.cadence<(run?2.43:1.7));
 const first=sample(.00001,run),last=sample(.99999,run),toe=sample(s-.00001,run),swing=sample(s+.00001,run);
 assert(Math.abs(first.roll-last.roll)<.001,'heel strike discontinuity');
 assert(Math.abs(toe.roll-swing.roll)<.001,'toe-off discontinuity');
 assert(first.roll>.08&&toe.roll<-.20,'actual heel/toe pitch');
 assert(sample(s*.22,run).knee>first.knee+.07,'knee accepts weight after heel strike');
}
const accel=state();for(let i=0;i<30;i++){accel.speed=i/30*5;pose(accel,i/60,1/60,true,true,false,0,false,()=>{})}
assert(accel.accel>.25);for(let i=0;i<30;i++){accel.speed=5*(1-i/29);pose(accel,1+i/60,1/60,true,false,false,0,false,()=>{})}
assert(accel.accel<-.25);for(let i=0;i<180;i++){accel.speed=0;pose(accel,2+i/60,1/60,true,false,false,0,false,()=>{})}
assert(Math.abs(accel.accel)<.001&&accel.blend<.001);
assert(Math.abs(accel.phase-Math.round(accel.phase/Math.PI)*Math.PI)<.01);
async function actualActor(){const cs=FrontierCrew.rig();assert(await FrontierCrew.dress(cs,'yusuf',FrontierWardrobe.current('yusuf')));assert(!cs.userData.missingItem);const root=new T.Group(),model=new T.Group();root.add(model);model.add(cs);const bones={},rest={};cs.traverse(o=>{if(o.isBone){bones[o.name]=o;rest[o.name]=o.quaternion.clone()}});return {cs,root,model,bones,rest,solver:Ground.create(T,bones,model)}}
function measure(a,speed,run,dt,grade=0){
 const {root,model,bones,rest,solver}=a,m=state(),temp=new T.Quaternion(),e=new T.Euler(),prev=[null,null];root.position.set(0,0,0);root.rotation.set(0,0,0);model.position.y=0;solver.reset();
 let t=0,maxPen=0,maxGap=0,meanGap=0,count=0,toeSlip=0,nToe=0,minKnee=Infinity,maxKnee=0;
 for(let i=0;i<Math.round(8/dt);i++){
  t+=dt;m.speed=speed*Math.min(1,t/.65);m.grade=grade;
  solver.restore();const p=pose(m,t,dt,true,run,false,0,false,(name,x,y,z)=>bones[name].quaternion.slerp(temp.copy(rest[name]).multiply(new T.Quaternion().setFromEuler(e.set(x,y,z))),1-Math.exp(-34*dt)));
  const floor=(x,z)=>grade*z+.025*Math.sin(z*.8);root.position.z+=m.speed*dt;root.position.y=floor(0,root.position.z);model.position.y+=(p.height-model.position.y)*(1-Math.exp(-15*dt));
  solver.update({phase:m.phase,stance:p.stance,speed:m.speed,stride:p.stride,dt,surface:floor,position:root.position,yaw:0});root.updateMatrixWorld(true);
  for(let j=0;j<2;j++){
   const side=j?'R':'L',foot=bones['Foot.'+side],u=(m.phase/(2*Math.PI)+j*.5)%1,st=u<p.stance,f=u/p.stance;
   const heel=new T.Vector3(0,.125,-.069).applyMatrix4(foot.matrixWorld),toe=new T.Vector3(0,.125,.175).applyMatrix4(foot.matrixWorld);
   const gap=Math.min(heel.y-floor(heel.x,heel.z),toe.y-floor(toe.x,toe.z));
   if(t>1&&st){maxPen=Math.max(maxPen,-gap);maxGap=Math.max(maxGap,Math.abs(gap-.013));meanGap+=Math.abs(gap-.013);count++;if(f>.84&&prev[j]?.st&&prev[j].f>.84){toeSlip+=Math.hypot(toe.x-prev[j].toe.x,toe.z-prev[j].toe.z);nToe++}}
   prev[j]={st,f,toe};for(const name of ['Thigh','Shin','Foot','Arm','Forearm','Hand'])assert(Math.abs(bones[name+'.'+side].quaternion.length()-1)<1e-5);
   const k=bones['Shin.'+side].quaternion.angleTo(rest['Shin.'+side]);minKnee=Math.min(minKnee,k);maxKnee=Math.max(maxKnee,k);
  }
 }
 assert(maxPen<.06&&meanGap/count<.065,'planted sole must remain near uneven ground');
 assert(maxKnee-minKnee>.15,'knees must actually articulate');
 if(speed===1.95&&dt===1/60&&grade===0){assert(nToe>25);assert(toeSlip/nToe<.003,'late-stance toe should remain planted')}
 return {speed,dt,grade,contactFrames:count,maxPen,meanGap:meanGap/count,toeSlipMM:nToe?toeSlip/nToe*1000:null};
}
(async()=>{const a=await actualActor();for(const [v,run,dt,g] of [[1.95,false,1/60,0],[1.95,false,1/30,.1],[9.6,true,1/60,0],[9.6,true,.05,.08]])console.log('ground roll',measure(a,v,run,dt,g));FrontierCrew.release(a.cs);console.log('PASS detailed gait continuity, plausible cadence, load response, acceleration/braking, neutral stop, actual Yusuf terrain contacts at 20/30/60Hz')})().catch(e=>{console.error(e);process.exitCode=1});
