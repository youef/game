const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');global.window=global;
const T=require('../vendor/three.min.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const B=FrontierTerminal,A=FrontierAirport,scene=new T.Scene(),airport=A.build(T,scene,null);
airport.updateMatrixWorld(true);const terminal=airport.getObjectByName('Terminal and boarding gate A1');let n=0;
function test(name,fn){fn();console.log('PASS '+name);n++}
test('Real geometry forms a vaulted roof and raised skylight rather than a box',()=>{
 const roof=terminal.getObjectByName('Vaulted aluminium roof'),rim=terminal.getObjectByName('Sweeping silver fascia'),sky=terminal.getObjectByName('Raised elliptical skylight');
 assert(roof&&rim&&sky);roof.geometry.computeBoundingBox();const b=roof.geometry.boundingBox;assert(b.max.y-b.min.y>2);assert(b.max.x-b.min.x>45);assert(b.max.z-b.min.z>65);assert(roof.material.metalness>.5);assert(sky.material.clearcoat>.8);
});
test('Actual furniture and glass use reusable shapes and physically based material',()=>{
 const batches=terminal.children.filter(o=>o.isInstancedMesh);assert(batches.length>=20);assert(batches.reduce((a,b)=>a+b.count,0)>600);
 assert(batches.some(o=>o.material.isMeshPhysicalMaterial&&o.material.transparent&&o.material.clearcoat>.8));
 assert(batches.some(o=>o.geometry.type==='ExtrudeGeometry'&&o.material.isMeshPhysicalMaterial&&o.material.color.b>.15));
 let count=0;terminal.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position.array;assert(p.every(Number.isFinite));assert(o.matrixWorld.elements.every(Number.isFinite));count++}});assert(count<900, count);
});
test('Public roads link existing game road and parking court without entering flight strip',()=>{
 for(const name of ['Public terminal drop-off drive','Public car park approach','Original continuous parking loop','Rounded public parking court']){
  const o=terminal.getObjectByName(name);assert(o);const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+o.position.x,z=p.getZ(i)+o.position.z;assert(!A.runway(x,z));assert(A.contains(x,z,1.5));}
 }
 const road=terminal.getObjectByName('Public terminal drop-off drive');road.geometry.computeBoundingBox();assert(road.geometry.boundingBox.min.x<=-838);
 for(let z=-579;z<-520;z+=.3){const p={x:-834.5,z};B.collide(p,.4);assert(Math.abs(p.x+834.5)<.01&&Math.abs(p.z-z)<.01)}
 for(let x=-819;x<-785;x+=.25){const p={x,z:-469};B.collide(p,.45);assert(Math.abs(p.x-x)<.01&&Math.abs(p.z+469)<.01)}
});
test('Fictional parked cars and building walls resolve collision while public doors remain open',()=>{
 for(const [x,z] of [[-812.1,-476],[-826,-470],[-812,-501],[-817,-565]]){const p={x,z};B.collide(p,.4);assert(Math.hypot(p.x-x,p.z-z)>.5)}
 for(const z of [-550,-532])for(let x=-833;x<-810;x+=.1){const p={x,z};B.collide(p,.4);assert(Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01)}
});
test('Geometry keeps entrance, bridge, actual aircraft stand and public parking separate',()=>{
 const p=terminal.getObjectByName('Rounded public parking court');const b=new T.Box3().setFromObject(p);assert(b.max.z>-450&&b.min.z>-490);
 for(let x=B.BRIDGE.start;x<=B.BRIDGE.end;x+=.2){const h=A.surface(x,B.BRIDGE.z);assert(h>=4.26&&h<=7.56);const q={x,z:B.BRIDGE.z};B.collide(q,.35);assert(Math.abs(q.z-B.BRIDGE.z)<.01)}
 const world=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8');assert(world.includes('flight-terminal.js?v=terminal28'));assert(world.includes('route([-965,-510],[-914,-510],[-865,-510],[-838,-510])'));
});
test('Arcade boarding card can be collected at the public counter and is required only for initial boarding',()=>{
 const desk={x:-814,z:-565,y:4.26},gate={x:B.gate.doorX,z:B.gate.doorZ,y:7.56};
 assert.equal(A.boardingAction(desk,true,false,false,true),'collect');
 assert.equal(A.boardingAction(gate,true,false,true,true),'needPass');
 assert.equal(A.boardingAction(gate,true,true,true,true),'board');
 assert.equal(A.boardingAction(gate,false,false,true,true),'board');
 assert.equal(A.boardingAction(desk,true,false,false,false),'none');
});
console.log(n+' terminal architecture checks passed');
