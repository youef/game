const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('../vendor/three.min.js');global.window=global;
require('../assets/airport-landscape.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,R=A.regional;
assert(A.contains(R.x,R.z));assert(A.runway(R.x,R.z));assert(!A.runway(875,-490));assert(A.sheltered(875,5,-490));assert(!A.sheltered(875,25,-490));
const hm=new Float32Array(641*641).fill(23);A.grade(hm,641,4,1280,4.2);const sample=(x,z)=>hm[Math.round((z+1280)/4)*641+Math.round((x+1280)/4)];assert(Math.abs(sample(R.x,R.z)-4.2)<.01);assert.equal(sample(600,600),23);
let p={x:875,z:-511};assert(A.collide(p,.4));assert.notEqual(p.z,-511);p={x:862,z:-490};assert(!A.collide(p,.4));console.log('PASS second fictional airfield terrain, shelter, public door openings and collision');
const ground=(x,z)=>A.contains(x,z)?4.26:4.2+[[-400,-460,76],[-80,-460,96],[360,-460,118]].reduce((a,[cx,cz,h])=>Math.max(a,h*Math.max(0,1-Math.hypot(x-cx,z-cz)/146)**2),0);
let s=A.gateFresh();let trip;
for(const [from,destination] of [['home','regional'],['regional','home']]){
 trip={from,destination};let i=0,airborne=false,highest=0;
 for(;i<20000&&!trip.done;i++){A.autoFlightStep(s,.025,trip,ground);assert([s.x,s.y,s.z,s.speed].every(Number.isFinite));if((s.atGate||s.atRegional)&&s.speed>.05)assert.equal(s.doorProgress,0);if(!s.grounded)airborne=true;highest=Math.max(highest,s.y)}
 assert(airborne&&highest>145&&trip.done&&s.grounded&&s.speed===0&&s.doorProgress===1);
 if(destination==='regional'){assert(s.atRegional&&Math.abs(s.x-R.standX)<.02&&Math.abs(s.z-R.standZ)<.02)}else assert(s.atGate&&Math.abs(s.x-FrontierTerminal.gate.x)<.01);
 console.log('PASS '+from+' → '+destination+' flight departs, clears fictional mountains, arrives at destination stand and opens door');
}
// The real scene module is loaded only when near; then geometry and texture resources are released.
const scene=new T.Scene(),calls=[];const doc={head:{append(s){calls.push(s)}},createElement(tag){return tag==='script'?{}:{getContext(){return new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})}}}};
const stream=A.regionalStreamer(T,scene,doc);stream.update(.05,{x:-700,z:-590});assert.equal(calls.length,0);stream.update(.05,{x:500,z:-590});assert.equal(calls.length,1);assert(calls[0].src.includes('regional-airport-scene.js'));require('../assets/regional-airport-scene.js');calls[0].onload();assert(stream.group&&stream.group.parent===scene);assert.equal(stream.buildCount,1);const group=stream.group;stream.update(.05,{x:800,z:-590});assert(group.userData.near.visible);stream.update(.05,{x:470,z:-590});assert(!group.userData.near.visible);stream.update(.05,{x:-700,z:-590});assert.equal(stream.group,null);assert(!group.parent&&group.children.length===0);stream.update(.05,{x:800,z:-590});assert.equal(stream.buildCount,2);assert.equal(calls.length,1);console.log('PASS lazy script download, near detail, far LOD, explicit resource disposal and reload');
const w=fs.readFileSync(require.resolve('../world.html'),'utf8');assert(w.includes('airport-landscape.js?v=airport35'));assert(w.includes('مطار الواحة الإقليمي'));assert(w.includes('route([980,-480],[950,-484],[927,-490])'));console.log('PASS actual world loads landscape finish, regional map destination and connected game road');
