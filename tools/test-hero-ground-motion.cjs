const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
global.window=global.self=global;
const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1,close(){}});
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.resolve(__dirname,'..',url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
global.localStorage={getItem:()=>null,setItem(){}};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');
const Ground=require('../assets/hero-ground-motion.js');
const source=fs.readFileSync(path.resolve(__dirname,'../world.html'),'utf8');
const start=source.indexOf('function evaluateHeroPose('),end=source.indexOf('function animateCharacter(',start);
const pose=vm.runInNewContext(source.slice(start,end)+'\nevaluateHeroPose',{Math,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),lerp:(a,b,t)=>a+(b-a)*t,damp:(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))});
const init=()=>({speed:0,phase:0,blend:0,sprint:0,air:0,swim:0,slide:0,land:0,turn:0,grade:0,focus:0});
const sole=(foot,surface)=>{foot.updateWorldMatrix(true,false);let h=Infinity;for(const z of [-.069,.175]){const p=new T.Vector3(0,.125,z).applyMatrix4(foot.matrixWorld);h=Math.min(h,p.y-surface(p.x,p.z));}return h};
async function actor(id){const cs=FrontierCrew.rig();assert(await FrontierCrew.dress(cs,id,FrontierWardrobe.current(id)));assert(!cs.userData.missingItem);const root=new T.Group(),model=new T.Group(),rig=new T.Group();root.add(rig);rig.add(model);model.add(cs);const bones={},rest={};cs.traverse(o=>{if(o.isBone){bones[o.name]=o;rest[o.name]=o.quaternion.clone()}});return {cs,root,model,bones,rest,solve:Ground.create(T,bones,model)}}
function run(a,speed,running,slope,enabled,frames=240){
 let m=init(),dt=1/60,ground=(x,z)=>slope*z;let total=0,max=0,contacts=0,skate=0,skateN=0,prev=[null,null],maxArm=0,maxPen=0;
 a.root.position.set(0,0,0);a.model.position.y=0;a.solve.reset();
 for(let i=0;i<frames;i++){
  m.speed=speed*Math.min(1,i/25);m.grade=slope*.7;
  const state=pose(m,i*dt,dt,true,running,false,0,false,(name,x,y,z)=>{
   a.bones[name].quaternion.copy(a.rest[name]).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));
  });
  a.root.position.z+=m.speed*dt;a.root.position.y=ground(0,a.root.position.z);
  a.model.position.y=state.height;
  if(enabled)a.solve.update({phase:m.phase,stance:state.stance,speed:m.speed,stride:state.stride,dt,surface:ground,position:a.root.position,yaw:0});
  a.root.updateMatrixWorld(true);
  for(let j=0;j<2;j++){
   const side=j?'R':'L',f=a.bones['Foot.'+side],u=(m.phase/(2*Math.PI)+j*.5)%1,isStance=u<state.stance,g=sole(f,ground);
   const wp=f.getWorldPosition(new T.Vector3());
   if(i>40&&isStance){
    const e=Math.abs(g-.013);total+=e;max=Math.max(max,e);contacts++;maxPen=Math.max(maxPen,Math.max(0,-g));
    if(prev[j]?.stance){skate+=Math.hypot(wp.x-prev[j].wp.x,wp.z-prev[j].wp.z);skateN++}
   }
   prev[j]={stance:isStance,wp};assert([wp.x,wp.y,wp.z].every(Number.isFinite));
   for(const name of ['Thigh','Shin','Foot','Arm','Forearm','Hand'])assert(Math.abs(a.bones[name+'.'+side].quaternion.length()-1)<1e-5);
   maxArm=Math.max(maxArm,a.bones['Arm.'+side].quaternion.angleTo(a.rest['Arm.'+side]));
  }
 }
 return {mean:total/contacts,max,maxPen,skate:skate/skateN,maxArm};
}
function transitions(a){
 const dt=1/60,m=init(),q=new T.Quaternion(),e=new T.Euler(),floor=(x,z)=>.075*z+.025*Math.sin(x*3);
 a.root.position.set(0,0,0);a.model.position.y=0;a.solve.reset();
 let peak=0,previousYaw=0,landed=0,contact=0;
 for(let i=0;i<540;i++){
  const t=i*dt,run=t>2&&t<4,grounded=t<5||t>5.9,wet=t>7&&t<8;
  const speed=t<.5||t>8?0:run?9.6:1.95;m.speed+=(speed-m.speed)*(1-Math.exp(-14*dt));
  m.grade=.06;m.turn=.1*Math.sin(t);const yaw=t>3?Math.min(Math.PI/2,(t-3)*1.5):0;
  a.root.rotation.y=yaw;a.root.position.x+=Math.sin(yaw)*m.speed*dt;a.root.position.z+=Math.cos(yaw)*m.speed*dt;
  a.root.position.y=floor(a.root.position.x,a.root.position.z)+(grounded?0:Math.sin(Math.PI*(t-5)/.9)*.85);
  const vy=grounded?0:2.96*Math.cos(Math.PI*(t-5)/.9);if(i===355)m.land=.8;
  a.solve.restore();
  const state=pose(m,t,dt,grounded,run,wet,vy,false,(name,x,y,z)=>a.bones[name].quaternion.slerp(q.copy(a.rest[name]).multiply(new T.Quaternion().setFromEuler(e.set(x,y,z))),1-Math.exp(-34*dt)));
  a.model.position.y+=(state.height-a.model.position.y)*(1-Math.exp(-15*dt));
  if(grounded&&!wet){a.solve.update({phase:m.phase,stance:state.stance,speed:m.speed,stride:state.stride,dt,surface:floor,position:a.root.position,yaw});landed++;}else a.solve.reset();
  for(const side of ['L','R']){
    const u=(m.phase/(2*Math.PI)+(side==='R'?.5:0))%1;
    const g=sole(a.bones['Foot.'+side],floor);if(grounded&&!wet&&(m.speed<.12||u<state.stance)){peak=Math.max(peak,Math.max(0,-g));contact++}
  }
 }
 assert(contact>300&&landed>300);assert(peak<.075,'transition floor penetration '+peak);
 // External animation can author a knee after a ground correction. restore()
 // must not overwrite any independently authored rotation.
 const ankle=a.bones['Foot.L'],key=new T.Quaternion().setFromEuler(new T.Euler(.6,.12,.02));
 ankle.quaternion.copy(key);a.solve.restore();assert(ankle.quaternion.angleTo(key)<.000001);
 a.solve.reset();assert(a.solve.legs.every(l=>!l.planted&&!l.modified));
 return {contact,peak};
}
(async()=>{
 for(const id of ['rakan','nawaf','mazin','yusuf']){
  const a=await actor(id),results=[];
  for(const [v,runFast,grade] of [[1.95,false,0],[1.95,false,.10],[9.6,true,0],[0,false,0]]){
   const baseline=run(a,v,runFast,grade,false);const solved=run(a,v,runFast,grade,true);
   results.push({v,grade,baseline,solved});assert(solved.mean<.10,'stance clearance too large');assert(solved.maxPen<.10,'floor penetration too large');assert(solved.mean<=baseline.mean+.015,'contact regression');if(v>0)assert(solved.maxArm>.15,'arms did not swing');
  }
  console.log(id,JSON.stringify(results),JSON.stringify(transitions(a)));
  FrontierCrew.release(a.cs);
 }
 console.log('PASS 4 real GLBs, finite limb rotations, idle/walk/run/slope and ground contacts');
})().catch(e=>{console.error(e);process.exitCode=1});
