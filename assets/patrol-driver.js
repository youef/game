/* Lightweight local patrol occupants. Seats and hands follow the actual Corolla rig. */
(function(g){
'use strict';
const states=new WeakMap(),pending=new WeakSet(),limit=3;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function steering(T,car){
 const meshes=[];car.traverse(o=>{if(o.isMesh&&/^stwheel$/i.test(o.material?.name||''))meshes.push(o)});
 if(!meshes.length)return null;
 car.updateMatrixWorld(true);const inv=car.matrixWorld.clone().invert(),b=new T.Box3();
 for(const o of meshes){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)))}
 const center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
 const pivot=new T.Group();pivot.name='Patrol steering wheel pivot';pivot.position.copy(center);car.add(pivot);car.updateMatrixWorld(true);
 for(const o of meshes)pivot.attach(o);
 return {pivot,center,size};
}
function rotate(T,bone,rest,x,y,z){bone.quaternion.copy(rest).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)))}
function point(T,b,child,rest,to){
 const inv=b.parent.getWorldQuaternion(new T.Quaternion()).invert(),direction=to.clone().sub(b.getWorldPosition(new T.Vector3())).normalize().applyQuaternion(inv);
 const from=child.position.clone().normalize().applyQuaternion(rest);
 b.quaternion.copy(new T.Quaternion().setFromUnitVectors(from,direction)).multiply(rest);
 b.updateMatrixWorld(true);
}
function arm(T,state,side,target){
 const a=state.bones['Arm.'+side],e=state.bones['Forearm.'+side],w=state.bones['Hand.'+side];if(!a||!e||!w)return;
 a.updateMatrixWorld(true);
 const shoulder=a.getWorldPosition(new T.Vector3()),goal=target.clone(),diff=goal.clone().sub(shoulder),upper=e.position.length()*state.scale,lower=w.position.length()*state.scale;
 const d=clamp(diff.length(),Math.abs(upper-lower)+.001,upper+lower-.001),along=diff.normalize(),reach=(upper*upper-lower*lower+d*d)/(2*d),lift=Math.sqrt(Math.max(0,upper*upper-reach*reach));
 // Elbows face slightly outward and down, anatomically natural for the seated game pose.
 const pole=new T.Vector3(side==='L'?1:-1,-.7,-.1).transformDirection(state.car.matrixWorld);pole.addScaledVector(along,-pole.dot(along)).normalize();
 const elbow=shoulder.clone().addScaledVector(along,reach).addScaledVector(pole,lift);
 const end=shoulder.clone().addScaledVector(along,d);
 point(T,a,e,state.rest['Arm.'+side],elbow);point(T,e,w,state.rest['Forearm.'+side],end);
}
function pose(T,state,turn=0){
 const {root,car,steer}=state;
 steer.pivot.rotation.z=turn;car.updateMatrixWorld(true);
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1,local=new T.Vector3(sign*steer.size.x*.39,steer.size.y*.18,-steer.size.z*.12);
  const target=steer.pivot.localToWorld(local);arm(T,state,side,target);
 }
 const h=state.bones.Head;if(h)rotate(T,h,state.rest.Head,-.12,turn*.12,0);
 root.updateMatrixWorld(true);
}
async function attach(T,v){
 if(states.has(v)||pending.has(v)||!g.FrontierCrew)return;
 pending.add(v);const C=g.FrontierCrew,root=C.rig();
 try{
  const ok=await C.dress(root,'nawaf',{base:'night',top:'long',bottom:'cargo',outer:'off',scarf:'off',headwear:'off',shirt:'#222e40',pants:'#151c27',shoes:'#101319',accent:'#c7a86b',hair:'fade',jaw:24,brow:21,stubble:35});
  if(ok===false||!v.g?.parent||!v.patrolDriverWanted){C.release(root);return}
  const car=v.g,bones={},rest={};
  root.traverse(o=>{if(o.isBone){bones[o.name]=o;rest[o.name]=o.quaternion.clone()}if(o.isMesh){o.castShadow=false;o.receiveShadow=false;if(/^(frontier-(bag|rank|harness|straps|webbing|crown)|.*backpack)/i.test(o.name))o.visible=false}});
  const steer=v.patrolSteer||(v.patrolSteer=steering(T,car));if(!steer){C.release(root);return}
  root.name='Seated patrol driver';car.add(root);
  const scale=.80;root.scale.setScalar(scale);
  root.position.set(steer.center.x,.64-.906*scale,steer.center.z-.47);
  rotate(T,bones.Body,rest.Body,.12,0,0);
  for(const side of ['L','R']){
   for(const [name,a] of [['Thigh',1.48],['Shin',-1.42],['Foot',-.06]])rotate(T,bones[name+'.'+side],rest[name+'.'+side],a,0,0);
   rotate(T,bones['Arm.'+side],rest['Arm.'+side],.72,0,side==='L'?-.17:.17);
   rotate(T,bones['Forearm.'+side],rest['Forearm.'+side],.64,0,0);
  }
  C.grip(root,2);
  // Small original game uniform chest patch, not an actual police emblem.
  const badge=new T.Mesh(new T.BoxGeometry(.045,.052,.008),new T.MeshStandardMaterial({color:0xc4a267,metalness:.25,roughness:.55}));badge.name='QAFAR uniform patch';badge.position.set(.10,.37,.125);bones.Body?.add(badge);
  // Low-profile dark cap and epaulettes identify the fictional patrol uniform.
  const kit=new T.Group();kit.name='Patrol uniform cap';bones.Head?.add(kit);
  const fabric=new T.MeshStandardMaterial({color:0x151f2b,roughness:.82});fabric.color.convertSRGBToLinear();
  const crown=new T.Mesh(new T.SphereGeometry(1,18,10,0,Math.PI*2,0,Math.PI*.56),fabric);crown.scale.set(.112,.087,.124);crown.position.set(0,.184,.015);kit.add(crown);
  const brim=new T.Mesh(new T.SphereGeometry(1,18,8),fabric);brim.scale.set(.108,.012,.09);brim.position.set(0,.177,.11);kit.add(brim);
  const band=new T.Mesh(new T.BoxGeometry(.034,.038,.008),badge.material);band.position.set(0,.216,.12);kit.add(band);
  const state={root,car,bones,rest,steer,scale,turn:0,appliedTurn:0,th:v.th,badge,kit,fabric};states.set(v,state);pose(T,state,0);
 }catch(e){C.release(root);root.parent?.remove(root);console.warn('Patrol driver unavailable',e)}finally{pending.delete(v)}
}
function detach(v){const s=states.get(v);if(!s)return;s.root.parent?.remove(s.root);s.badge.geometry.dispose();s.badge.material.dispose();s.kit.traverse(o=>o.geometry?.dispose());s.fabric.dispose();g.FrontierCrew.release(s.root);states.delete(v)}
let elapsed=1;
function tick(T,units,player,dt){
 elapsed+=dt;
 if(elapsed>.28){
  elapsed=0;const eligible=units.filter(v=>v.g?.visible&&v.g.parent&&!v.remoteBusy&&!v.sunk&&Math.hypot(v.x-player.x,v.z-player.z)<85).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z)).slice(0,limit);
  const wanted=new Set(eligible);
  for(const v of units){v.patrolDriverWanted=wanted.has(v);if(v.patrolDriverWanted)attach(T,v);else detach(v)}
 }
 for(const v of units){const s=states.get(v);if(!s)continue;
  const delta=Math.atan2(Math.sin(v.th-s.th),Math.cos(v.th-s.th)),target=clamp(-delta/Math.max(.015,dt)*.27,-.58,.58);
  s.th=v.th;s.turn+=(target-s.turn)*Math.min(1,dt*5);if(Math.abs(s.turn-s.appliedTurn)>.009){pose(T,s,s.turn);s.appliedTurn=s.turn}
 }
}
g.FrontierPatrolDriver={tick,attach,detach,pose,state:v=>states.get(v)};
})(typeof window!=='undefined'?window:globalThis);
