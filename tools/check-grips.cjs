const assert=require('node:assert/strict');
global.window=global;
const T=global.THREE=require('../vendor/three.min.js');
require('../assets/frontier-crew.js');
require('../assets/arsenal.js');
const root=FrontierCrew.rig(),bones={},rest={};
root.traverse(b=>{
 if(b.isBone){bones[b.name]=b;rest[b.name]=b.quaternion.clone()}
});
const hold=createWeaponPose(T,bones,n=>bones[n].quaternion.copy(rest[n]));
const model=new T.Group(),cam=new T.PerspectiveCamera();
let max=0,count=0;
for(const [id,z] of [['pulse',.245],['falcon',.32],['storm',.285]]){
 for(const yaw of [0,1,3])for(const pitch of [-.75,0,.4])for(const zoom of [0,1])for(const kick of [0,1]){
  root.rotation.y=yaw;
  cam.rotation.set(pitch,yaw+Math.PI,0,'YXZ');
  cam.position.set(0,1.6,0).addScaledVector(cam.getWorldDirection(new T.Vector3()),-5);
  hold(model,id,cam,zoom,kick);
  for(const side of ['L','R']){
   const palm=side==='L'?new T.Vector3(.027,id==='storm'?.007:.037,z):new T.Vector3(-.012,.002,0);
   const d=bones['Hand.'+side].localToWorld(new T.Vector3(0,.07,0)).distanceTo(model.localToWorld(palm));
   assert(d<.015,id+' '+side+' '+d);
   max=Math.max(max,d);count++;
  }
 }
}
console.log(count,'grips checked, max error in mm',max*1000);
