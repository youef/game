/* Non-graphic transport of local incapacitated NPCs. All positions are in
 * the actual vehicle chassis frame, calibrated from overhead model rays. */
(function(g){
'use strict';
const beds=Object.freeze({
 gmc:{rear:-2.70,front:-.30,width:1.32,floor:.92},
 nissan:{rear:-2.26,front:-1.00,width:.84,floor:.735},
 hilux:{rear:-2.39,front:-1.00,width:.87,floor:.66},
 'gulf-pickup':{rear:-2.39,front:-1.04,width:1.14,floor:.89},
 'gulf-hilux-vigo':{rear:-2.37,front:-.48,width:.94,floor:.58}
});
const stopped=v=>v&&!v.sunk&&!v.remoteBusy&&!v.ai&&Math.hypot(v.vx||0,v.vz||0)<.50&&v.g?.parent&&v.g.visible;
function create(T,scene,S,vehicles){
 const point=new T.Vector3(),q=new T.Quaternion(),delta=new T.Vector3();
 const available=new Map();
 function holder(v){return v.g.getObjectByName('Garage cosmetic chassis')||v.g}
 function ref(v){
  const b=beds[v?.modelId];
  if(!b||!v.g?.parent)return null;
  return {b,h:holder(v)};
 }
 function distance(v){
  const r=ref(v);if(!r)return Infinity;
  point.set(0,r.b.floor,(r.b.front+r.b.rear)/2);
  r.h.localToWorld(point);
  if(Math.abs(point.y-S.y)>1.5)return Infinity;
  return Math.hypot(S.x-point.x,S.z-point.z);
 }
 function near(loaded){
  let best=null,d=2.65;
  for(const v of vehicles()){
   if(!stopped(v)||!ref(v)||(loaded?!available.has(v):available.has(v)))continue;
   const k=distance(v);if(k<d){d=k;best=v}
  }
  return best;
 }
 function bounds(actor,root,orientation){
  // Measure posed skeleton joints once at loading. Use conservative margins
  // for cheeks, clothes, shoes and hands. Relative to the vehicle bed frame.
  root.updateWorldMatrix(true,true);
  const box=new T.Box3();
  actor?.traverse(o=>{
   if(!o.isBone||!/(Body|Head|Neck|Arm|Hand|Thigh|Shin|Foot)/i.test(o.name))return;
   const p=root.worldToLocal(o.getWorldPosition(new T.Vector3())).multiply(root.scale).applyQuaternion(orientation);
   const margin=/head/i.test(o.name)?.15:/foot|hand/i.test(o.name)?.095:.09;
   box.expandByPoint(p.clone().addScalar(margin));box.expandByPoint(p.clone().addScalar(-margin));
  });
  return box;
 }
 function load(v,n,actor){
  if(!stopped(v)||!ref(v)||available.has(v)||distance(v)>=2.65||!n?.g?.parent)return null;
  const {b,h}=ref(v),root=n.g;
  let best=null;
  // Try gently diagonal placements if necessary on shorter crew-cab beds.
  // The pose uses bent knees, never scales down the whole NPC.
  for(const yaw of [0,.13,-.13,.26,-.26,.39,-.39]){
   const rotation=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,yaw,0,'YXZ'));
   const box=bounds(actor,root,rotation);
   if(box.isEmpty())continue;
   const size=box.getSize(new T.Vector3());
   const penalty=Math.max(0,size.x-b.width)*4+Math.max(0,size.z-(b.front-b.rear))*5+Math.abs(yaw)*.01;
   if(!best||penalty<best.penalty)best={rotation,box,penalty,size};
  }
  if(!best)return null;
  // Permit minor overlap of soft garment margins with the wheel-well
  // envelope, but avoid visibly hanging an actor out beyond the bed.
  if(best.size.z>b.front-b.rear+.21||best.size.x>b.width+.24)return null;
  const center=best.box.getCenter(new T.Vector3());
  const local=new T.Vector3(-center.x,b.floor-best.box.min.y+.012,(b.front+b.rear)/2-center.z);
  const state={v,n,local,rotation:best.rotation};
  available.set(v,state);
  if(root.parent!==scene)scene.attach(root);
  update(state);
  return state;
 }
 function valid(state){
  const v=state.v;
  return !v.sunk&&!v.remoteBusy&&v.g?.parent&&vehicles().includes(v)&&available.get(v)===state;
 }
 function update(state){
  if(!valid(state))return false;
  const {v,n,local,rotation}=state,root=n.g,h=holder(v);
  h.updateWorldMatrix(true,false);
  point.copy(local);h.localToWorld(point);
  h.getWorldQuaternion(q);q.multiply(rotation);
  root.position.copy(point);root.quaternion.copy(q);root.visible=true;
  return true;
 }
 function remove(state){if(state&&available.get(state.v)===state)available.delete(state.v)}
 return {near,load,update,remove,find:v=>available.get(v)||null,distance,beds};
}
const api={create,beds};
g.FrontierPickupTransport=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
