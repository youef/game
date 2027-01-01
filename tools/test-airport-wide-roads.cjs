const assert=require('node:assert/strict'),fs=require('node:fs');global.window=global;
const T=require('../vendor/three.min.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,B=FrontierTerminal,root=A.build(T,new T.Scene(),null);
for(const [name,width] of [['Public terminal drop-off drive',9.2],['Public car park approach',8.8],['Original continuous parking loop',7.3]]){
 const o=root.getObjectByName(name),arr=o.geometry.attributes.position.array;
 assert(Math.abs(Math.hypot(arr[0]-arr[3],arr[2]-arr[5])-width)<.001);
 assert(root.getObjectByName(name+' lane divider'));assert(root.getObjectByName(name+' edge marking'));
 for(let i=0;i<arr.length;i+=3)assert(!A.runway(arr[i],arr[i+2]));
}
for(const z of [-515.8,-504.2]){const p={x:-833,z};assert(!B.protectFence(p,1.7,{x:-846,z}));}
for(const z of [-495.8,-484.2]){const p={x:925,z};assert(!B.protectFence(p,1.7,{x:939,z}));}
assert(B.protectFence({x:-833,z:-524},1.7,{x:-846,z:-524}));
assert(B.protectFence({x:925,z:-505},1.7,{x:939,z:-505}));
const html=fs.readFileSync(require.resolve('../world.html'),'utf8');
assert(html.includes("roads[13].kind=roads[14].kind='airport'"));const fn=html.match(/const roadWidth=(R=>[^,]+),RG=/)[1];assert.equal(Function('return '+fn)()({kind:'airport'}),9);
console.log('PASS widened 18m public road connectors, wider terminal/parking lane geometry, edge/divider markings and passable game road openings without runway intrusion');
