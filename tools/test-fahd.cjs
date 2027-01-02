const assert=require('node:assert/strict'),T=require('../vendor/three.min.js');
global.window=global;
require('../assets/diyar.js');
require('../assets/saudi-home.js');
require('../assets/diyar-build.js');
require('../assets/fahd-district.js');
const D=FahdDistrict,S={x:0,y:4.2,z:0},seatPoints=[];
const area=D.create({T,S,scene:new T.Scene(),asphalt:new T.MeshStandardMaterial(),mobile:true,seatPoints,light:{pole(){}}});
assert.equal(area.homes.length,48);
assert.equal(D.routes.length,64);
assert.equal(new Set(area.homes.map(({p})=>[p.x,p.z].join())).size,48);
for(const [name,x,z] of D.points){
 const q={x,z,y:area.surface(x,z)};
 assert.equal(area.collide(q,.5),false,name);
}
for(const v of area.homes){
 const {p}=v,dir=p.r?-1:1;
 const local=(u,w)=>({x:p.x+dir*u,z:p.z+dir*w});
 const move=(u,w,rad=.45)=>{
  const q=local(u,w);
  Object.assign(S,q);
  area.step(.05);
  const pos={...q,y:S.y};
  if(area.collide(pos,rad))assert(Math.hypot(pos.x-q.x,pos.z-q.z)<.001,JSON.stringify({u,w,y:S.y,pos,q}));
  const h=area.surface(q.x,q.z,S.y);
  assert(Math.abs(h-S.y)<.4,'No discontinuities '+JSON.stringify({u,w,y:S.y,h}));
  S.y=h;
 };
 S.y=p.y;
 const points=[[-2.63,14.6],[-2.63,2.53],[-8.71,2.53],[-8.71,-4.54],[-6.39,-4.54],[-6.39,2.46],[-1,2.46],[-1,-4.65]];
 function follow(sequence){
  for(let i=1;i<sequence.length;i++){
   const [a,b]=sequence[i-1], [c,d]=sequence[i],n=Math.ceil(Math.hypot(c-a,d-b)/.15);
   for(let j=0;j<=n;j++)move(a+(c-a)*j/n,b+(d-b)*j/n);
  }
 }
 follow(points);
 assert.equal(S.y,p.y+SaudiHome.roof);
 const chairs=[];area.nearby(item=>chairs.push(item));
 assert(chairs.filter(item=>item.y>S.y).length>=6);
 follow(points.reverse());
 assert(S.y<=p.y);
 for(let i=0;i<=120;i++){
  const z=17.8-i*.16;
  S.car=local(8.48,z);
  area.step(.025);
  for(const off of [-1.48,0,1.48]){
   const pos=local(8.48,z+off);
   assert.equal(area.collide(pos,1.16),false,'Clear vehicle access at '+JSON.stringify(pos));
  }
 }
 S.car=null;
}
const first=area.homes[0];
area.reserve([first]);area.step(.1);assert(first.excluded);
area.reserve([]);area.step(.1);assert(!first.excluded);
assert(area.homes.filter(v=>v.m).length<6);
for(const a of [-1,1])for(let i=-122;i<=129;i++){
 assert(!area.collide({x:-1100+i,z:-510+a*5},1.2),'airport link '+i);
}
console.log('PASS 48 round trips to roof, 48 driveways, private lot priority, POIs, arterial and seats');
