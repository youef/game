// Routes use the actual paved spans. Only nearby walkers own character rigs.
window.createPedestrians=function({roads,width,city,ring,walkHeight,residents,scene,mobile}){
 const paths=[],active=new Set(),cells=new Map(),CELL=64;
 const profiles=mobile?{low:[36,5],auto:[46,8],high:[55,10],ultra:[63,12]}:{low:[46,8],auto:[62,16],high:[65,20],ultra:[67,24]};
 let mode='auto',profile=profiles.auto,scanned=0,samples=0,lastX=Infinity,lastZ=Infinity;
 function route(points){
  points=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z)>.001);
  let length=0;
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[i-1];
   if(i)length+=Math.hypot(a.x-b.x,a.z-b.z);
   a.s=length;
  }
  if(length<10)return;
  const seed=paths.length+37;
  const p={points,length,seed,speed:1.04+seed*17%43/100,phase:(seed*.618034)%1};
  paths.push(p);
  const minX=Math.min(...points.map(q=>q.x)),maxX=Math.max(...points.map(q=>q.x)),minZ=Math.min(...points.map(q=>q.z)),maxZ=Math.max(...points.map(q=>q.z));
  for(let x=Math.floor(minX/CELL);x<=Math.floor(maxX/CELL);x++)for(let z=Math.floor(minZ/CELL);z<=Math.floor(maxZ/CELL);z++){const key=x+':'+z;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(p)}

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
 for(const path of window.FahdDistrict?.routes||[])route(path.map(q=>({...q})));
 function sample(p,time){
  const {length,points,speed,phase}=p,span=length/speed+1.5;
  const t=(time+phase*span*2)%(2*span),back=t>=span,u=t%span;
  const s=Math.min(length,u*speed),at=back?length-s:s;
  let i=1;
  while(i<points.length-1&&points[i].s<at)i++;
  const a=points[i-1],b=points[i],f=(at-a.s)/(b.s-a.s);
  samples++;p.x=a.x+(b.x-a.x)*f;p.z=a.z+(b.z-a.z)*f;p.y=a.y+(b.y-a.y)*f;
  const turn=Math.max(0,Math.min(1,(u-length/speed-.4)/.95));
  p.yaw=Math.atan2(b.x-a.x,b.z-a.z)+(back?Math.PI:0)+Math.PI*turn*turn*(3-2*turn);
  p.velocity=s<length?speed:0;
 }
 let time=0,next=0;
 function remove(p,tm){
  if(!p.g||p.engaged)return;
  if(residents.release)residents.release(p.g);else residents.animate(p.g,0,tm,0,100,0);
  scene.remove(p.g);active.delete(p);p.g=null;
 }
 function suspend(tm){
  for(const p of [...active])if(!p.engaged)remove(p,tm);
  next=0;lastX=lastZ=Infinity;scanned=0;
 }
 function nearby(player,range){
  const set=new Set();
  for(let x=Math.floor((player.x-range)/CELL);x<=Math.floor((player.x+range)/CELL);x++)for(let z=Math.floor((player.z-range)/CELL);z<=Math.floor((player.z+range)/CELL);z++)for(const p of cells.get(x+':'+z)||[])set.add(p);
  return set;
 }
 return {paths,suspend,setQuality(m){if(profiles[m]&&mode!==m){mode=m;profile=profiles[m];next=0}},stats:()=>({paths:paths.length,active:active.size,mode,scanned,samples}),step(dt,tm,player,breeze){
  time+=dt;
  if(player.over){suspend(tm);return}
  if(time>=next||Math.hypot(player.x-lastX,player.z-lastZ)>7){
   next=time+.35;lastX=player.x;lastZ=player.z;
   const [range,limit]=profile,candidates=[],potential=nearby(player,range+8);scanned=potential.size;
   for(const p of potential){
    if(p.engaged)continue;
    if(!(p.vehicleContactUntil>tm))sample(p,time);
    p.distance=Math.hypot(player.x-p.x,player.z-p.z);
    if(p.distance<(active.has(p)?Math.min(67,range+7):range))candidates.push(p);
   }
   // Preserve the actors in immediate interaction range before applying the
   // visual budget or the small hysteresis bonus for already loaded rigs.
   const score=p=>p.distance-(active.has(p)?8:0);
   const keep=new Set(candidates.sort((a,b)=>((a.distance<7?0:1)-(b.distance<7?0:1))||score(a)-score(b)||a.seed-b.seed).slice(0,limit));
   for(const p of [...active])if(!p.engaged&&!keep.has(p))remove(p,tm);
   for(const p of keep)if(!active.has(p)){
    p.g=residents.create(['man','woman','man','boy','woman','girl','man'][p.seed%7],p.seed);
    p.g.rotation.y=p.yaw;p.g.position.set(p.x,p.y,p.z);scene.add(p.g);active.add(p);
   }
  }
  for(const p of active){
   if(p.engaged)continue;
   if(p.vehicleContactUntil>tm){residents.animate(p.g,0,tm,p.phase*6.28,p.distance,breeze);window.FrontierVehiclePersonContact?.pose(p,p.g,tm,p.y);continue}
   window.FrontierVehiclePersonContact?.pose(p,p.g,tm,p.y);sample(p,time);
   p.distance=Math.hypot(player.x-p.x,player.z-p.z);
   const g=p.g,d=p.yaw-g.rotation.y;
   g.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*9);
   g.position.set(p.x,p.y,p.z);
   residents.animate(g,p.velocity,tm,p.phase*6.28,p.distance,breeze);
  }
 }};
};
