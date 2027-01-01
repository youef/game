const assert=require('node:assert/strict');
global.window=global;
const T=require('../vendor/three.min.js');
require('../assets/airport-landscape.js');
require('../assets/flight-terminal.js');
require('../assets/regional-airport-scene.js');
const B=FrontierTerminal;
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const doc={createElement:()=>({getContext:()=>ctx})};
let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
const root=new T.Group(),terminal=B.build(T,root,doc);terminal.updateMatrixWorld(true);
test('Premium terminal includes four individually furnished check-in screens, lounge and catalog',()=>{
 for(let i=1;i<=4;i++){const display=terminal.getObjectByName('Check-in counter screen '+i);assert(display?.material.map?.isTexture);}
 assert(terminal.getObjectByName('Premium lounge carpet'));
 assert(terminal.getObjectByName('Live café catalog price board').material.map.isTexture);
 const seats=[];B.nearSeats(s=>seats.push(s));assert.equal(seats.length,4);
 for(const s of seats){assert(s.y>4.7&&s.y<5.0);assert.equal(s.angle,-Math.PI/2);assert(B.sheltered(s.x,s.y,s.z));const p={x:s.x,z:s.z};assert(B.collide(p,.38));}
 let count=0;terminal.traverse(o=>{if(o.isMesh){count++;assert(o.matrixWorld.elements.every(Number.isFinite))}});
 assert(count<900,count);
});
test('All fictional airport boundary sides block pedestrian and vehicle sweeps',()=>{
 for(const [x1,z1,x2,z2] of B.FENCES){
  const x=(x1+x2)/2,z=(z1+z2)/2,dx=x1===x2?5:0,dz=z1===z2?5:0;
  for(const r of [.45,2.75])for(const dir of [-1,1]){
   const from={x:x-dx*dir,z:z-dz*dir,y:4.26},p={x:x+dx*dir,z:z+dz*dir,y:4.26};
   assert(B.protectFence(p,r,from));assert((dx?(p.x-x)*(from.x-x):(p.z-z)*(from.z-z))>=0);
  }
 }
});
test('Intended public road entrances remain passable, elevated bridge is open but ground divider is solid',()=>{
 assert(!B.protectFence({x:-833,z:-510},1.1,{x:-846,z:-510}));
 assert(!B.protectFence({x:926,z:-490},1.1,{x:939,z:-490}));
 const z=B.BRIDGE.z;
 assert(!B.protectFence({x:-771,z,y:7.56},.45,{x:-776,z,y:7.56}));
 assert(B.protectFence({x:-771,z,y:4.26},.45,{x:-776,z,y:4.26}));
});
test('Each complete perimeter renders batched woven panels, posts and plinths',()=>{
 const regional=FrontierRegionalScene.build(T,doc);
 for(const g of [terminal,regional]){
  const o=g.getObjectByName('Fictional airport perimeter barrier');assert(o);assert.equal(o.children.length,3);
  assert(o.children.every(m=>m.isInstancedMesh&&m.count>50));
  assert(o.getObjectByName('Boundary woven fence panels').material.alphaTest>.3);
 }
 FrontierRegionalScene.dispose(regional);
});
console.log(n+' premium airport terminal checks passed');
