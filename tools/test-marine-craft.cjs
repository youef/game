const assert=require('node:assert/strict');
global.window=global;
const T=require('../vendor/three.min.js');
require('../assets/rideable-ship.js');
const ship=FrontierShip;
const sea={height:()=>-8,isW:()=>true,minX:-5000,maxX:5000,maxZ:5000};
const boat=()=>Object.assign(ship.create(T,null,{kind:'boat'}),{x:0,z:0,th:0,piloted:true});
const b=boat(),tris=[],bytes=[];
for(let i=0;i<4;i++){
 MarineCraft.tier(T,b,i);
 let n=0;const buffers=new Set();
 b.body.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const geo=mesh.geometry,{position,normal,uv}=geo.attributes;
  assert.equal(normal.count,position.count);assert.equal(uv.count,position.count);
  assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
  assert(uv.array.every(q=>q>=0&&q<=1));
  assert(geo.index.array.every(q=>q<position.count));
  for(const attr of [geo.index,...Object.values(geo.attributes)])buffers.add(attr.array.buffer);
  n+=geo.index.count/3;
 });
 assert(n<[120000,50000,15000,4000][i]);
 tris.push(n);bytes.push([...buffers].reduce((sum,buf)=>sum+buf.byteLength,0));
 const box=new T.Box3().setFromObject(b.body).getSize(new T.Vector3());
 assert(box.x>2.7&&box.x<3&&box.z>8.3&&box.z<9);
 assert(b.helm&&b.parts.Prop1&&b.parts['Prop-1']&&b.parts.Throttle);
}
console.log('PASS indexed LOD topology, dimensions, UV and triangle counts',tris);
console.log('Cached attribute and index bytes per tier',bytes);
const geometrySet=()=>new Set(MarineCraft.library(T).templates.flatMap(model=>{
 const geometries=[];model.traverse(m=>{if(m.isMesh)geometries.push(m.geometry)});return geometries;
}));
const shared=geometrySet();
for(let j=0;j<40;j++){
 MarineCraft.tier(T,b,j%4);
 b.body.traverse(o=>{if(o.isMesh)assert(shared.has(o.geometry))});
}
assert.equal(geometrySet().size,shared.size);
function trial(fps){
 const v=boat(),dt=1/fps;
 for(let i=0;i<8*fps;i++){
  ship.advance(v,dt,1,i>=3*fps?.43:0,sea);
  ship.updateVisual(T,v,dt,i*dt);
  assert(Math.abs(v.pitch)<=.163&&Math.abs(v.bank)<=.23&&Math.abs(v.heave)<.18);
 }
 return v;
}
const v=trial(60);
for(const hz of [10,20,30,120]){
 const u=trial(hz);assert(Math.hypot(u.x-v.x,u.z-v.z)<.65);
}
assert(v.rpm>4500&&v.speed>15&&v.temp>27&&v.fuel<100);
assert(v.helm.rotation.z>0&&v.parts.Drive1.rotation.y<0);
assert(v.parts.Prop1.rotation.z>0&&v.parts['Prop-1'].rotation.z<0);
assert(v.parts.Throttle.rotation.x>.55);
const cam=new T.PerspectiveCamera(56,2.08,.05,1000);
for(const id of ['chase','bridge','side','engine','orbit','high']){
 v.cameraMode=id;
 for(let i=0;i<50;i++)ship.camera(T,cam,v,.05);
 assert(cam.position.toArray().every(Number.isFinite)&&Number.isFinite(cam.fov));
 assert(cam.position.y>0&&cam.position.distanceTo(v.g.position)<20);
}
v.braking=true;
for(let i=0;i<90;i++)ship.advance(v,.05,1,0,sea);
assert.equal(v.speed,0);v.braking=false;
for(let i=0;i<80;i++)ship.advance(v,.05,-1,0,sea);
assert(v.speed<-4);
v.run=false;
for(let i=0;i<300;i++)ship.advance(v,.05,0,0,sea);
assert.equal(v.speed,0);assert(v.ignition<.001);
console.log('PASS 10–120 Hz motion, six camera modes, steering, propulsion, reverse and shutdown');
for(const coast of [{height:(x,z)=>z<42?-3:-.08},{isW:(x,z)=>z<42},{deck:(x,z)=>z>=42?1:null}]){
 const env={...sea,...coast},v=boat();
 let blocked=false;
 for(let i=0;i<260;i++){
  blocked=ship.advance(v,.05,1,0,env).blocked||blocked;
  assert(ship.validWater(v,v.x,v.z,v.th,env));
 }
 assert(blocked&&v.z<39&&v.z>35&&v.speed<.1);
 for(let i=0;i<40;i++)ship.advance(v,.05,-1,0,env);
 assert(v.z<35);
}
console.log('PASS shoals, land, docks and reversing free');
