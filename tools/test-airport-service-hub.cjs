const assert=require('node:assert/strict'),T=require('../vendor/three.min.js');
global.window=global;require('../assets/flight-terminal.js');require('../assets/airport-service-hub.js');
const H=global.FrontierAirportServiceHub;
function p(b,u,v){return {...H.at(b,u,v),y:4.26};}
function assertSame(a,b){assert(Math.hypot(a.x-b.x,a.z-b.z)<.000001);}
assert.equal(H.buildings.length,8);
for(const b of H.buildings){
 assert(!H.sheltered(...[b.x,12,b.z]));
 assert(H.sheltered(b.x,5.2,b.z));
 const start=p(b,0,b.d/2+1.8),end=p(b,0,b.d/2-1.5);
 assert(!H.collide(end,.38,start),'doorway blocked '+b.key);assertSame(end,p(b,0,b.d/2-1.5));
 const blocked=p(b,5,b.d/2-1.8);
 assert(H.collide(blocked,.38,p(b,5,b.d/2+1.8)),'wall unblocked '+b.key);assert(!H.inside(b,blocked.x,blocked.z));
 const counter=p(b,0,-1.9);assert.equal(H.nearService(counter)?.key,b.key);assert.equal(H.nearService(start),null);
 const a=b.site==='home'?[-837.6,-773.5,-863,-317]:[850,932,-836,-344];
 assert(b.x-b.d/2>a[0]&&b.x+b.d/2<a[1]&&b.z-b.w/2>a[2]&&b.z+b.w/2<a[3]);
 assert(H.options(b).length>=2);
}
const seats=[];H.nearSeats(s=>seats.push(s));assert(seats.length>=12);assert(seats.every(s=>H.inside(H.buildings.find(b=>b.key===s.key),s.x,s.z)));
let externalSeats=0;H.nearSeats(()=>externalSeats++,{x:-810,z:-430,y:4.26});assert.equal(externalSeats,0);
const lounge=H.buildings.find(x=>x.key==='home-lounge');let insideSeats=0;H.nearSeats(()=>insideSeats++,{...H.at(lounge,0,1),y:4.26});assert(insideSeats>0);
const scene=new T.Scene(),doc={createElement:()=>({getContext:()=>({fillRect(){},fillText(){},set fillStyle(x){},set textAlign(x){},set textBaseline(x){},set font(x){}}),width:0,height:0})};
for(const site of ['home','regional']){
 const root=new T.Group();scene.add(root);const g=H.build(T,root,doc,site,()=>4.26);
 let n=0,instances=0;g.traverse(o=>{if(o.isMesh){n++;if(o.isInstancedMesh)instances+=o.count;}});
 assert(n<42,'draw-call budget '+n);assert(instances>150);console.log(site,n,'draw objects',instances,'instances');
}
const b=H.buildings.find(x=>x.key==='home-market'),S=H.servicePoint(b);S.y=4.26;let balance=0;
const ctl=H.create({T,scene,S,ready:()=>true,foodBalance:()=>balance,buyFood:id=>({ok:id===global.FrontierTerminal.SHOP[0].id})});
assert(ctl.show(b));const i=global.FrontierTerminal.SHOP[0];assert(!ctl.purchase(i.id).ok);balance=100;assert(ctl.purchase(i.id).ok);ctl.setTarget({x:0,z:0,label:'test'});assert(!ctl.modal&&ctl.target.label==='test');
const far={x:0,z:0},before={...far};assert(!H.collide(far,.38,{x:-1,z:-1}));assert.deepEqual(far,before);
assert(H.flightStatus(H.buildings[1],{state:{atGate:true,grounded:true}}).includes('الواحة'));
console.log('PASS: eight original walkable buildings, swept walls/open doors, full weather masks, seating, waypoint controls and actual catalogue purchase gate.');
