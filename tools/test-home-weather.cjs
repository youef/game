const assert=require('node:assert/strict'),T=require('../vendor/three.min.js');
global.window=global;
for(const name of ['shared-climate','winter','diyar','saudi-home','diyar-build','fahd-district'])require('../assets/'+name+'.js');
const W=FrontierWinter,mask=W.shelterMap(T),scene=new T.Scene(),S={x:0,y:0,z:0};
const district=FahdDistrict.create({T,scene,S,asphalt:new T.MeshStandardMaterial(),mobile:true,seatPoints:[],light:{pole(){}}});
const channels=['plaster','stone','slide0-1'],shells=district.root.children.filter(m=>m.isInstancedMesh);
const palettes=new Map(),color=new T.Color();
for(const v of district.homes){
 const {p,idx}=v;
 Object.assign(S,p);district.step(.1);
 for(const other of district.homes){
  if(v!==other&&Math.hypot(p.x-other.p.x,p.z-other.p.z)<40)assert.notEqual(idx,other.idx,'adjacent houses');
 }
 const materials=channels.map(name=>v.m.getObjectByName(name).material);
 materials.forEach((m,j)=>{
  shells[j].getColorAt(v.i,color);
  assert(color.toArray().every((x,k)=>Math.abs(x-m.color.toArray()[k])<1e-6));
  assert(m.color.equals(new T.Color(SaudiHome.finishes[idx][j]).convertSRGBToLinear()));
  if(palettes.has(idx))assert.equal(m,palettes.get(idx)[j]);
 });
 palettes.set(idx,materials);
 mask.update(S,district.weatherShelters);
 for(const [x,z,y,expected] of [[-2.5,-2.5,0,true],[-2.5,2,3.45,true],[-8,-8,5,true],[-2.5,8,0,false],[8,-4,0,false],[-2,-4,6.9,false]]){
  const sign=p.r?-1:1,point=[p.x+sign*x,p.y+y,p.z+sign*z];
  assert.equal(district.sheltered(...point),expected);
  assert.equal(mask.inside(...point),expected);
 }
}
assert.equal(palettes.size,12);
for(const b of district.weatherShelters.slice(0,4)){
 mask.update({x:b.x,y:b.base,z:b.z},district.weatherShelters);
 assert(mask.inside(b.x,b.base+1,b.z)&&district.sheltered(b.x,b.base+1,b.z));
 assert(!mask.inside(b.x,b.base+b.h,b.z));
}
const last=district.homes.at(-1);
mask.update(S,district.weatherShelters);
district.reserve([last]);mask.update(S,district.weatherShelters);
assert(!mask.inside(S.x,S.y,S.z)&&!district.sheltered(S.x,S.y,S.z));
district.reserve([]);mask.update(S,district.weatherShelters);
assert(mask.inside(S.x,S.y,S.z)&&district.sheltered(S.x,S.y,S.z));
console.log('PASS 48 villa finishes, distance transitions, material reuse, public shelter and parcel replacement');

for(const kind of ['dar24','villa','qasr','safari','bayt','roof']){
 for(let r=0;r<4;r++){
  const p={kind,x:2,z:5,y:4.405,r},b=W.coverFor(p);
  const c=Math.round(Math.cos(r*Math.PI/2)),s=Math.round(Math.sin(r*Math.PI/2));
  mask.update(p,[],[{p}]);
  const check=(u,v,y,expected)=>{
   const point=[p.x+u*c+v*s,p.y+y,p.z+v*c-u*s],msg=JSON.stringify({p,u,v,y,expected});
   assert.equal(W.underRoof(b,...point),expected,msg);
   assert.equal(mask.inside(...point),expected,msg);
  };
  check(0,0,kind==='roof'?-1:1,true);check(0,0,b.h,false);check(0,10,0,false);
  if(kind==='dar24'){
   check(-9,-9,4.82,true);check(4.5,4.5,6.4,true);
   check(7,-4,1,false);check(-2.5,8,1,false);
  }
  if(kind==='villa'){check(5,0,2,true);check(0,5,2,false)}
  if(kind==='safari'){check(0,0,4,true);check(3.5,0,4,false)}
 }
}
assert.equal(W.coverFor({kind:'darSofa'}),null);
console.log('PASS rotated player homes, camps, hand-built roofs, floors and exposed courtyards');

const A={L:1},small=new T.Scene(),camera=new T.PerspectiveCamera(),system=W.create(T,small,A,[],true);
const flakes=small.children.find(o=>o.isPoints),player={x:3,y:4,z:8},parts=[];
const frame=inside=>system.step(.01,player,camera,390,0,inside,()=>parts);
for(const key of ['rain','dust','snow']){
 A[key]=1;
 parts.push({p:{kind:'roof',...player,y:7}});W.invalidate();
 frame(false);
 assert(system.inside(3,5,8));assert(!system.inside(3,7,8));
 assert.equal(flakes.visible,key==='snow');
 frame(true);assert(!flakes.visible);
 parts.pop();W.invalidate();frame(false);assert(!system.inside(3,5,8));
 A[key]=0;
}
console.log('PASS independent precipitation masks and immediate add/remove invalidation');
