/* Conservative swept solid contact for the fictional game world.
 * The car remains at the last non-penetrating pose; no new force on characters. */
(function(root){
'use strict';
function sweep({from,to,offsets,radius,blocked,maxStep=.65}){
 const angle=Math.atan2(Math.sin(to.th-from.th),Math.cos(to.th-from.th));
 const distance=Math.hypot(to.x-from.x,to.z-from.z),extent=Math.max(...offsets.map(Math.abs),radius);
 const count=Math.max(1,Math.min(24,Math.ceil(Math.max(distance,Math.abs(angle)*extent)/maxStep)));
 // Include the center so thin posts cannot pass between axle circles.
 const centers=[...new Set([0,...offsets])];let last={...from},hit=false;
 for(let i=1;i<=count;i++){
  const t=i/count,p={x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t,th:from.th+angle*t};
  const s=Math.sin(p.th),c=Math.cos(p.th),ls=Math.sin(last.th),lc=Math.cos(last.th);
  if(centers.some(o=>blocked({x:p.x+s*o,z:p.z+c*o},{x:last.x+ls*o,z:last.z+lc*o},radius))){hit=true;break;}
  last=p;
 }
 return {...last,hit};
}
root.FrontierVehicleContact={sweep};if(typeof module==='object')module.exports={sweep};
})(typeof window!=='undefined'?window:globalThis);
