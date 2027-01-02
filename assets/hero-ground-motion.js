// QAFAR locomotion: two-bone support solving on the existing shared avatar rig.
// Uses world-space contact anchors and a bounded reach rather than lifting the
// entire character for a swinging foot. All vectors are reused each frame.
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t;
function create(THREE,bones,modelRoot){
 const V=THREE.Vector3,Q=THREE.Quaternion;
 const v=()=>new V(),q=()=>new Q();
 const legs=['L','R'].map(side=>({
  thigh:bones['Thigh.'+side],shin:bones['Shin.'+side],foot:bones['Foot.'+side],
  anchor:v(),footAxis:v(),pivot:v(),nom:v(),heel:v(),toe:v(),target:v(),orientation:q(),planted:false,gap:0,stance:false,prior:[q(),q(),q()],corrected:[q(),q(),q()],modified:false
 }));
 const hip=v(),knee=v(),ankle=v(),axis=v(),pole=v(),bend=v(),goal=v(),a=v(),b=v(),forward=v(),wp=q(),delta=q(),parent=q();
 let previous=v(),valid=false;
 function restore(){
  for(const l of legs)if(l.modified){
   const chain=[l.thigh,l.shin,l.foot];
   // Seat, climb or another system may already have authored another pose.
   // Restore only our own last correction; never overwrite their animation.
   for(let i=0;i<3;i++)if(chain[i].quaternion.angleTo(l.corrected[i])<.00001)chain[i].quaternion.copy(l.prior[i]);
   l.modified=false;
  }
 }
 function reset(){valid=false;for(const l of legs){l.planted=false;l.modified=false}}
 function align(bone,from,to){
  if(from.lengthSq()<1e-8||to.lengthSq()<1e-8)return;
  bone.getWorldQuaternion(wp);bone.parent.getWorldQuaternion(parent);
  delta.setFromUnitVectors(from.normalize(),to.normalize());
  bone.quaternion.copy(parent.invert().multiply(delta).multiply(wp)).normalize();
  bone.updateWorldMatrix(false,true);
 }
 function sample(l,surface){
  l.foot.getWorldPosition(l.nom);l.foot.getWorldQuaternion(l.orientation);
  l.heel.set(0,.125,-.069).applyMatrix4(l.foot.matrixWorld);
  l.toe.set(0,.125,.175).applyMatrix4(l.foot.matrixWorld);
  const h=surface(l.heel.x,l.heel.z),t=surface(l.toe.x,l.toe.z);
  l.gap=Math.min(l.heel.y-h,l.toe.y-t);

 }
 function solve(l){
  l.thigh.getWorldPosition(hip);l.shin.getWorldPosition(knee);l.foot.getWorldPosition(ankle);
  const chain=[l.thigh,l.shin,l.foot];for(let i=0;i<3;i++)l.prior[i].copy(chain[i].quaternion);
  const upper=hip.distanceTo(knee),lower=knee.distanceTo(ankle);
  if(upper<.05||lower<.05)return;
  axis.subVectors(l.target,hip);const d0=axis.length();
  if(d0<.001)return;axis.multiplyScalar(1/d0);
  const d=clamp(d0,Math.abs(upper-lower)+.01,upper+lower-.002);
  // Keep the knee bending in its natural forward plane. Near extension the
  // current bend becomes numerically unstable; the body forward is the pole.
  pole.subVectors(knee,hip);pole.addScaledVector(axis,-pole.dot(axis));
  if(pole.lengthSq()<.0004){pole.copy(forward);pole.addScaledVector(axis,-pole.dot(axis))}
  if(pole.lengthSq()<1e-8)return;pole.normalize();
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  bend.copy(hip).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
  goal.copy(hip).addScaledVector(axis,d);
  align(l.thigh,a.subVectors(knee,hip),b.subVectors(bend,hip));
  l.shin.getWorldPosition(knee);l.foot.getWorldPosition(ankle);
  align(l.shin,a.subVectors(ankle,knee),b.subVectors(goal,knee));
  // Preserve the authored heel/toe roll, so knee correction does not twist toes.
  l.foot.parent.getWorldQuaternion(parent);
  l.foot.quaternion.copy(parent.invert().multiply(l.orientation)).normalize();
  l.foot.updateWorldMatrix(false,true);
  for(let i=0;i<3;i++)l.corrected[i].copy(chain[i].quaternion);l.modified=true;
 }
 function update({phase,stance,speed,stride,dt,surface,position,yaw=0}){
  if(legs.some(l=>!l.foot||!l.thigh||!l.shin)||!surface)return;
  if(!valid||previous.distanceToSquared(position)>4){reset();valid=true;}
  previous.copy(position);forward.set(Math.sin(yaw),0,Math.cos(yaw));
  modelRoot.updateWorldMatrix(true,true);
  let groundGap=Infinity;
  const idle=speed<.12||stride<.08;
  for(let i=0;i<2;i++){
   const l=legs[i],u=((phase/(Math.PI*2)+i*.5)%1+1)%1;
   l.stance=idle||u<stance;
   sample(l,surface);
   if(l.stance)groundGap=Math.min(groundGap,l.gap);
  }
  // A flying phase during sprint must not drag the pelvis into the floor.
  if(Number.isFinite(groundGap)){
   const shift=clamp(groundGap-.014,-.14,idle?.09:.13);
   modelRoot.position.y-=shift;modelRoot.updateWorldMatrix(true,true);
  }
  for(let i=0;i<2;i++){
   const l=legs[i];sample(l,surface);
   // Hold the contact through stance; start a fresh anchor on landing, or
   // when a sharp turn/teleport makes the old contact unreachable.
   if(!l.stance){
    l.planted=false;
    // A swing foot retains its authored loft; only catch an unexpectedly
    // raised surface rather than forcing it down or changing cadence.
    if(l.gap<-.018){l.target.copy(l.nom);l.target.y+=clamp(.015-l.gap,0,.18);solve(l)}
    continue;
   }
   const u=((phase/(Math.PI*2)+i*.5)%1+1)%1,f=clamp(u/Math.max(.01,stance),0,1);
   // Roll through a stationary footprint: support moves from the heel to
   // the toe while the ankle compensates for changing foot pitch.
   const p=idle?.5:clamp((f-.16)/.68,0,1),roll=p*p*(3-2*p);
   l.pivot.copy(l.heel).lerp(l.toe,roll);
   const capture=()=>{
    l.footAxis.subVectors(l.toe,l.heel);l.footAxis.y=0;
    if(l.footAxis.lengthSq()<.0001)l.footAxis.copy(forward);
    l.footAxis.normalize().multiplyScalar(.244);
    l.anchor.copy(l.pivot).addScaledVector(l.footAxis,-roll);l.planted=true;
   };
   if(!l.planted)capture();
   l.target.copy(l.anchor).addScaledVector(l.footAxis,roll);
   if(Math.hypot(l.target.x-l.pivot.x,l.target.z-l.pivot.z)>.30){capture();l.target.copy(l.anchor).addScaledVector(l.footAxis,roll)}
   const weight=idle?.80:clamp(stride,.15,.985);
   const adjustX=(l.target.x-l.pivot.x)*weight,adjustZ=(l.target.z-l.pivot.z)*weight;
   l.target.copy(l.nom);l.target.x+=adjustX;l.target.z+=adjustZ;
   const dx=l.target.x-l.nom.x,dz=l.target.z-l.nom.z;
   const terrainGap=Math.min(l.heel.y-surface(l.heel.x+dx,l.heel.z+dz),l.toe.y-surface(l.toe.x+dx,l.toe.z+dz));
   l.target.y-=clamp(terrainGap-.013,-.23,.23);
   solve(l);
  }
 }
 return {update,reset,restore,legs};
}
root.FrontierGroundMotion={create};if(typeof module!=='undefined')module.exports=root.FrontierGroundMotion;
})(typeof window!=='undefined'?window:globalThis);
