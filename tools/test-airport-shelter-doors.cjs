const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');global.window=global;
const T=require('../vendor/three.min.js');require('../assets/shared-climate.js');require('../assets/winter.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,B=FrontierTerminal,F=FrontierWinter,scene=new T.Scene(),airport=A.build(T,scene,null);let n=0;function test(name,f){f();console.log('PASS '+name);n++}
test('Geometry-derived weather shelter masks the terminal floor and bridge but not exterior or roof tops',()=>{
 const roof=F.shelterMap(T),pos={x:-809,y:4.26,z:-550};roof.update(pos,A.weatherShelters());
 for(const [x,z] of [[-809,-550],[-822,-577],[-795,-522],[-775,B.gate.doorZ]]){assert(A.sheltered(x,5,z));assert(roof.inside(x,5,z),[x,z])}
 assert(!A.sheltered(-797,25,-550));assert(!roof.inside(-797,25,-550));
 assert(!A.sheltered(-802,5,-460));assert(!roof.inside(-801,5,-510));
 assert(!A.sheltered(-775,11.1,B.gate.doorZ));
 // Curved roof itself receives snow; its lower protected floor never does.
 const p={x:B.ROOF.x,z:B.ROOF.z,y:20};assert(!roof.inside(p.x,p.y,p.z));
});
test('Precise roof mask preserves outdoor snow and excludes interior materials and cabin descendants',()=>{
 const state={snow:1,cover:1,blizzard:0,L:1},plane=A.geometry(T,true,null),i=FrontierFlightInterior.create(T,scene,null);
 scene.add(plane);i.root.visible=true;
 const winter=F.create(T,scene,state,A.weatherShelters(),true,{x:0,z:0},null,1280);
 const floor=airport.getObjectByName('Polished terminal stone floor');assert(floor.material.userData.noSnow);
 assert(!floor.material.customProgramCacheKey().includes('winter-v2'));
 const roof=airport.getObjectByName('Vaulted aluminium roof');assert(roof.material.customProgramCacheKey().includes('winter-v2'));
 const cabinMaterial=i.cabin.children.find(o=>o.isMesh&&o.material?.isMeshStandardMaterial).material;assert(!cabinMaterial.customProgramCacheKey().includes('winter-v2'));
 const camera=new T.PerspectiveCamera(65,1.8,.075,3000);winter.step(.05,{x:-809,y:4.26,z:-550},camera,800,1,true,()=>[],{seconds:2,drift:0});
 const flakes=scene.children.find(o=>o.isPoints);assert(flakes&&!flakes.visible);
 winter.step(.05,{x:-760,y:4.26,z:-490},camera,800,1,false,()=>[],{seconds:3,drift:0});assert(flakes.visible);
});
function update(viewer,others=[],dt=.1,time=10){B.update(airport,dt,true,time,viewer,1,others)}
function doorLeaves(z){const a=[];airport.traverse(o=>{if(o.name==='Automatic sliding glass door'&&Math.abs(o.position.z-z)<5)a.push(o)});return a}
test('Empty automatic glass doors fully close and physically block a crossing',()=>{
 for(let i=0;i<30;i++)update({x:0,y:4.26,z:0},[],.1,i);
 for(const z of [-550,-532]){const leaves=doorLeaves(z);assert.equal(leaves.length,2);assert(Math.abs(leaves[0].position.z-leaves[1].position.z)<2.90);
  const p={x:-820,z};assert(B.collide(p,.45,{x:-827,z,y:4.26}));assert(p.x<-823.95)}
});
test('Approaching pedestrian and remote avatar open the corresponding door, from both sides',()=>{
 for(let i=0;i<7;i++)update({x:-826,y:4.26,z:-550},[],.1,40+i*.1);
 const first=doorLeaves(-550);assert(Math.abs(first[0].position.z-first[1].position.z)>8);
 let p={x:-820,z:-550};B.collide(p,.45,{x:-827,z:-550,y:4.26});assert.equal(p.x,-820);
 for(let i=0;i<7;i++)update({x:0,y:4.26,z:0},[{x:-821,y:4.26,z:-532}],.1,50+i*.1);
 const second=doorLeaves(-532);assert(Math.abs(second[0].position.z-second[1].position.z)>8);
 p={x:-827,z:-532};B.collide(p,.45,{x:-820,z:-532,y:4.26});assert.equal(p.x,-827);
});
test('Door remains open while crossing, then closes after departure; a car does not open it by itself',()=>{
 for(let i=0;i<45;i++)update({x:-827,y:4.26,z:-550,car:{}},[],.1,80+i*.1);
 const leaf=doorLeaves(-550);assert(Math.abs(leaf[0].position.z-leaf[1].position.z)<2.90);
 const p={x:-820,z:-550};assert(B.collide(p,1.4,{x:-828,z:-550,y:4.26}));assert(p.x<-824.9);
});
test('Real game applies shelter rules in both first-person flight and pedestrian mode',()=>{
 const w=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8');for(const s of ['AIRPORT.sheltered(S.x,S.y+.6,S.z)','...AIRPORT.weatherShelters()','flight.interiorView,window.frontierSurvival','doorPeople:()=>','surfaceKind(x,z)'])assert(w.includes(s),s);
});
console.log(n+' airport weather and sliding-door checks passed');
