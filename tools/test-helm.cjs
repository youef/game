const assert=require('node:assert/strict');
global.window=global;const T=global.THREE=require('../vendor/three.min.js');
require('../assets/frontier-crew.js');require('../assets/rideable-ship.js');
const b=FrontierShip.create(T,null),rig=FrontierCrew.rig(),a=new T.Group();a.add(rig);
Object.assign(b,{piloted:true,x:12,z:-5,th:1.3});
let gap=0,maxStep=0;
const prev={};
for(const angle of [0,15,30,45,90,180,225,-225,0]){
 b.steering=-angle/225;
 for(let i=0;i<160;i++){
  FrontierShip.updateVisual(T,b,1/60,i/60);FrontierShip.poseDriver(T,b,a,rig);
  for(const side of ['L','R']){
   const wrist=b.bones['Hand.'+side],glove=wrist.getObjectByName('Marine grip');
   assert(glove.getObjectByName('Thumb3')&&glove.getObjectByName('Little3'));
   const p=b.helm.worldToLocal(wrist.getWorldPosition(new T.Vector3()));
   if(prev[side])maxStep=Math.max(maxStep,prev[side].distanceTo(p));
   prev[side]=p;
   if(Math.abs(p.z+.044)<.01)gap=Math.max(gap,Math.abs(Math.hypot(p.x,p.y)-.173));
  }
 }
 assert(Math.abs(b.helm.rotation.z-angle*Math.PI/180)<.001);
}
console.log({gap,maxStep});assert(gap<.015&&maxStep<.06);
