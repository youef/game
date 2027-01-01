// Ambient vehicles only. Distances and speeds use the fictional world's units.
(function(root){
 'use strict';
 const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
 function pose(a,pointAt){
  const rd=a.Rd,p=pointAt(rd,a.s),q=pointAt(rd,a.s+a.d*3),b=pointAt(rd,a.s-a.d*3);
  const dx=q.x-b.x,dz=q.z-b.z,n=Math.hypot(dx,dz)||1,fx=dx/n,fz=dz/n;
  const t=clamp(Math.min(a.s,rd.len-a.s)/12,0,1);
  const offset=(rd.kind==='highway'?7.8:rd.kind==='urban'?3.9:2.7)*t*t*(3-2*t);
  return {x:p.x-fz*offset,z:p.z+fx*offset,th:Math.atan2(fx,fz),fx,fz};
 }
 // Snapshot the fleet once, so approaching traffic is independent of update order.
 function snapshot(vehicles,radius,offsets){
  return vehicles.filter(v=>!v.remoteBusy).map(v=>{
   const ai=v.ai,rx=radius(v),length=Math.max(...offsets(v).map(Math.abs))+rx;
   return {v,x:v.x,z:v.z,th:v.th,rx,length,route:ai?.Rd,s:ai?.s,d:ai?.d,
    speed:ai?Math.max(0,ai.speed||0):null,vx:v.vx||0,vz:v.vz||0};
  });
 }
 function guidance(self,at,fleet,cruise){
  let allowed=Math.max(0,cruise),clear=Infinity;
  for(const other of fleet){
   if(other.v===self.v)continue;
   const dx=other.x-self.x,dz=other.z-self.z;
   if(Math.abs(dx)>65||Math.abs(dz)>65)continue;
   const ox=Math.sin(other.th),oz=Math.cos(other.th);
   const align=ox*at.fx+oz*at.fz,cross=ox*at.fz-oz*at.fx;
   // Opposing ambient cars use the other lane; do not create head-on queue deadlocks.
   if(other.route&&other.route===self.route&&other.d!==self.d)continue;
   const lateral=Math.abs(dx*at.fz-dz*at.fx),ahead=dx*at.fx+dz*at.fz;
   const extent=(other.length-other.rx)*Math.abs(align)+other.rx;
   const width=(other.length-other.rx)*Math.abs(cross)+other.rx;
   let distance=ahead,lead=Math.max(0,other.vx*at.fx+other.vz*at.fz);
   if(other.route&&other.route===self.route&&other.d===self.d){
    distance=(other.s-self.s)*self.d;lead=other.speed;
    if(distance<=0)continue;
   }else{
    // Different routes are not traffic-light controlled. Only yield to a body
    // which actually occupies this lane ahead, or follows an aligned path.
    if(ahead<=0||lateral>self.rx+width+.25)continue;
    if(other.route){if(align<.5)continue;lead=other.speed*align;}
   }
   const gap=distance-self.length-extent-1.7;
   clear=Math.min(clear,Math.max(0,gap));
   // Comfortable headway, with enough distance to slow for a stopped car.
   const following=Math.max(0,lead+(gap-Math.max(2.2,lead*.8))/.9);
   const braking=Math.sqrt(Math.max(0,lead*lead+2*4.6*gap));
   allowed=Math.min(allowed,following,braking);
  }
  return {speed:allowed,clear};
 }
 function advance(previous,guide,dt){
  if(!(dt>0))return {speed:Math.max(0,previous||0),travel:0};
  const old=Math.max(0,previous||0),target=guide.speed;
  const next=old+clamp(target-old,-5.5*dt,2.2*dt);
  // A late obstruction can require a firmer stop than the visual deceleration.
  const travel=Math.min(Math.max(0,(old+next)*.5*dt),guide.clear);
  return {speed:Math.min(Math.max(0,next),Math.max(0,travel/dt*2)),travel};
 }
 root.FrontierRoadTraffic={pose,snapshot,guidance,advance};
})(typeof window==='undefined'?globalThis:window);
