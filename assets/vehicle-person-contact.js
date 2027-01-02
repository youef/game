/* Fictional pedestrian contact: prevent interpenetration, short non-graphic
 * stagger + recovery for local NPCs, no extra network damage events. */
(function(root){
'use strict';
function hits(p,previous,radius,actors,y){
 for(const a of actors){
  if(!a||!Number.isFinite(a.x)||!Number.isFinite(a.z)||Math.abs(a.y-y)>1.45)continue;
  const d=Math.hypot(p.x-a.x,p.z-a.z),old=Math.hypot(previous.x-a.x,previous.z-a.z);
  if(d<radius+.32&&d<=old+.006)return a;
 }
 return null;
}
function stagger(actor,time){
 if(!actor||actor.engaged||actor.vehicleContactUntil>time)return false;
 actor.vehicleContactUntil=time+2.8;return true;
}
function pose(actor,g,time,baseY){
 if(!actor||!g)return false;
 const left=(actor.vehicleContactUntil||0)-time;
 if(left<=0){if(actor.vehicleContactUntil){g.rotation.z=0;actor.vehicleContactUntil=0;}return false}
 // Controlled stumble, pause, and stand back up; keep the body above the floor.
 const elapsed=2.8-left,k=Math.min(1,elapsed/.38,left/.7);
 g.rotation.z=1.05*k;g.position.y=baseY+.17*k;return true;
}
function createMarker(T){
 const geometry=new T.RingGeometry(.1,.23,12),material=new T.MeshBasicMaterial({color:0xd23d3d,transparent:true,opacity:.78,depthWrite:false,side:T.DoubleSide});
 const active=new Map();
 function show(v,p){
  if(!v?.g)return;let m=active.get(v);
  if(!m){if(active.size>=4){const [old,state]=active.entries().next().value;old.g.remove(state.mesh);state.mesh.material.dispose();active.delete(old)}
   const mesh=new T.Mesh(geometry,material.clone());mesh.rotation.x=-Math.PI/2;v.g.add(mesh);m={mesh,age:0};active.set(v,m)}
  v.g.updateMatrixWorld(true);const local=v.g.worldToLocal(new T.Vector3(p.x,v.g.position.y+.65,p.z));
  m.mesh.position.set(Math.max(-.75,Math.min(.75,local.x)),Math.max(.85,local.y),Math.max(-1.8,Math.min(1.8,local.z)));m.age=0;
 }
 function tick(dt){for(const [v,m] of active){m.age+=dt;m.mesh.material.opacity=.78*Math.max(0,1-m.age/1.5);if(m.age>=1.5){v.g.remove(m.mesh);m.mesh.material.dispose();active.delete(v)}}}
 return {show,tick};
}
root.FrontierVehiclePersonContact={hits,stagger,pose,createMarker};
if(typeof module==='object')module.exports={hits,stagger,pose,createMarker};
})(typeof window!=='undefined'?window:globalThis);
