// Routes use the actual paved spans. Only nearby walkers own character rigs.
window.createPedestrians=function({roads,width,city,ring,walkHeight,residents,scene,mobile}){
 const paths=[],active=new Set(),limit=mobile?8:16;
 function route(points){
  let length=0;
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[i-1];
   if(i)length+=Math.hypot(a.x-b.x,a.z-b.z);
   a.s=length;
  }
  if(length<10)return;
  const seed=paths.length+37;
  paths.push({points,length,seed,speed:1.04+seed*17%43/100,phase:(seed*.618034)%1});
 }
 // Pass behind the lamp posts and leave the clipped corners of the clock plaza clear.
 for(const i of [-72,-24,24,72])for(const j of [-72,-24,24,72]){
  for(const side of [-1,1])for(const horizontal of [false,true]){
   const points=[];
   for(let k=-13;k<=13;k++){
    const x=city.x+i+(horizontal?k:side*15.4),z=city.z+j+(horizontal?side*15.4:k);
    if(Math.hypot(x-ring.x,z-ring.z)>14.6)points.push({x,z,y:city.h+.35});
   }
   route(points);
  }
 }
 for(const rd of roads)for(const side of [-1,1]){
  let run=[];
  function append(p){
   const off=(width(rd)+1.73)*side,x=p.x+p.tz*off,z=p.z-p.tx*off;
   run.push({x,z,y:walkHeight(x,z)});
  }
  for(let i=0;i<rd.length-1;i++){
   if(rd[i].walkMask&(side>0?1:2)){
    if(!run.length)append(rd[i]);
    append(rd[i+1]);
   }
   if(run.length>=19||i===rd.length-2||!(rd[i].walkMask&(side>0?1:2))){
    route(run);run=[];
   }
  }
 }
 function sample(p,time){
  const {length,points,speed,phase}=p,span=length/speed+1.5;
  const t=(time+phase*span*2)%(2*span),back=t>=span,u=t%span;
  const s=Math.min(length,u*speed),at=back?length-s:s;
  let i=1;
  while(i<points.length-1&&points[i].s<at)i++;
  const a=points[i-1],b=points[i],f=(at-a.s)/(b.s-a.s);
  p.x=a.x+(b.x-a.x)*f;p.z=a.z+(b.z-a.z)*f;p.y=a.y+(b.y-a.y)*f;
  const turn=Math.max(0,Math.min(1,(u-length/speed-.4)/.95));
  p.yaw=Math.atan2(b.x-a.x,b.z-a.z)+(back?Math.PI:0)+Math.PI*turn*turn*(3-2*turn);
  p.velocity=s<length?speed:0;
 }
 let time=0,next=0;
 return {paths,step(dt,tm,player,breeze){
  time+=dt;
  if(time>=next){
   next=time+.35;
   const candidates=[];
   for(const p of paths){
    if(p.engaged)continue;
    sample(p,time);
    p.distance=Math.hypot(player.x-p.x,player.z-p.z);
    if(p.distance<(mobile?46:62))candidates.push(p);
   }
   const score=p=>p.distance-(active.has(p)?8:0);
   const keep=new Set(candidates.sort((a,b)=>score(a)-score(b)).slice(0,limit));
   for(const p of active)if(!p.engaged&&!keep.has(p)){
    residents.animate(p.g,0,tm,0,100,0);
    scene.remove(p.g);active.delete(p);p.g=null;
   }
   for(const p of keep)if(!active.has(p)){
    p.g=residents.create(['man','woman','man','boy','woman','girl','man'][p.seed%7],p.seed);
    p.g.rotation.y=p.yaw;scene.add(p.g);active.add(p);
   }
  }
  for(const p of active){
   if(p.engaged)continue;
   sample(p,time);
   const g=p.g,d=p.yaw-g.rotation.y;
   g.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*9);
   g.position.set(p.x,p.y,p.z);
   residents.animate(g,p.velocity,tm,p.phase*6.28,p.distance,breeze);
  }
 }};
};
