/* Land vehicle water contact is an isolated fictional game lifecycle.
 * Boats are never passed into this controller; egress occurs before sinking animation. */
(function(root){
'use strict';
function create({place,exit,remove,notify,recoverBike}){
 const sinking=new Map();
 function start(v,entry,egress){
  if(!v||v.sunk||!entry||!Number.isFinite(entry.level))return false;
  const heading=v.th;v.sunk=true;v.ai=null;v.vx=v.vz=0;
  exit(v,egress);v.x=entry.x;v.z=entry.z;place(v.g,v.x,v.z,heading);
  const y=Math.min(v.g.position.y,entry.level+.12);
  v.g.position.y=y;
  sinking.set(v,{age:0,y,level:entry.level,heading});
  notify('⚠️ المركبة غارقة · استدعِ مركبة أخرى بعد الخروج إلى اليابسة');
  return true;
 }
 function cancel(v){if(!sinking.has(v))return false;sinking.delete(v);v.sunk=false;v.g.visible=true;return true}
 function tick(dt){
  for(const [v,s] of sinking){
   if(!v.sunk){sinking.delete(v);continue}
   s.age+=Math.max(0,Math.min(.2,dt||0));
   const t=Math.min(1,s.age/3.3);v.g.position.y=s.y-t*t*3.2;v.g.rotation.x=.21*t;v.g.rotation.z=.18*t;
   if(t===1){
    sinking.delete(v);
    if(v.wheels){v.sunk=false;recoverBike(v)}
    else remove(v);
   }
  }
 }
 return {start,tick,cancel,count:()=>sinking.size};
}
root.FrontierVehicleWater={create};if(typeof module==='object')module.exports={create};
})(typeof window!=='undefined'?window:globalThis);
