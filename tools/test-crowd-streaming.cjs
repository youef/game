const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global;const T=global.THREE=require('../vendor/three.min.js');require('../assets/pedestrians.js');require('../assets/flight-terminal.js');require('../assets/airport.js');
const stats={creates:0,releases:0,anim:0};let loaded=true;
const residents={
 create(kind,seed){stats.creates++;const g=new T.Group();g.userData={kind,seed};return g},
 release(g){if(g.userData.actor){g.remove(g.userData.actor);stats.releases++}g.userData.actor=g.userData.motion=null;g.visible=false},
 animate(g,speed,t,phase,d){stats.anim++;if(d>85){this.release(g);return}g.visible=d<68;if(g.visible&&loaded&&!g.userData.actor){const a=new T.Group(),hand=new T.Group(),body=new T.Group();hand.name='Hand.L';body.name='Body';a.add(hand,body);g.add(a);g.userData.actor=a;g.userData.motion={}}}
};
const roads=[];for(let i=0;i<24;i++)roads.push(Array.from({length:32},(_,j)=>({x:900+i*180+j*2,z:800,tx:1,tz:0,walkMask:3})));
const scene=new T.Scene(),city={x:0,z:0,h:4.2},P=createPedestrians({roads,width:()=>6,city,ring:{x:0,z:0},walkHeight:()=>4.5,residents,scene,mobile:true});
let time=0;function tick(p,n=1){for(let i=0;i<n;i++)P.step(.05,time+=.05,p,0)}
tick({x:45,z:40,over:false},10);let st=P.stats();assert(st.active>0&&st.active<=8);assert(st.scanned<=64&&st.paths>=150,'spatial query should not sample remote roads');assert(scene.children.length===st.active);
P.setQuality('low');tick({x:45,z:40,over:false});assert(P.stats().active<=5);
P.setQuality('ultra');tick({x:45,z:40,over:false});assert(P.stats().active<=12);assert(P.stats().active>5);
const engaged=P.paths.find(p=>p.g);engaged.engaged=true;const g=engaged.g;P.suspend(time);assert.equal(P.stats().active,1);assert.equal(engaged.g,g);engaged.engaged=false;P.suspend(time);assert.equal(P.stats().active,0);assert.equal(scene.children.length,0);
tick({x:-1200,z:-1200,over:false},20);assert.equal(P.stats().active,0);assert.equal(P.stats().scanned,0);
tick({x:45,z:40,over:false},10);assert(P.stats().active>0);tick({x:45,z:40,over:true});assert.equal(P.stats().active,0);
console.log('PASS city spatial route index, dynamic budgets, actual actor lifetime, teleport and overhead culling, engaged interaction retention');
const B=FrontierTerminal,A=FrontierAirport;
global.frontierMobile=true;
const proto=new T.Group();proto.add(new T.Mesh(new T.BoxGeometry(2,1.4,4),new T.MeshStandardMaterial()));
const airport=A.build(T,new T.Scene(),null,residents,()=>proto);let t=0;
function update(p,n=1){for(let i=0;i<n;i++)B.update(airport,.1,true,t+=.5,p)}
const park={x:-801,y:4.26,z:-463},hall={x:-815,y:4.26,z:-543};
function countModels(){let n=0;airport.traverse(o=>{if(o.userData.parkedModelId)n++});return n}
function actors(){let n=0;airport.traverse(o=>{if(o.userData.motion&&o.visible)n++});return n}
B.setQuality('auto');update(park,4);assert.equal(countModels(),8);update(hall,5);assert(actors()>0&&actors()<=8);
B.setQuality('low');update(hall,4);assert(actors()<=6);assert(countModels()<=4);B.setQuality('ultra');update(hall,4);assert(actors()>6&&actors()<=14);
const staff=airport.getObjectByName('Airport welcome attendant 1');assert(staff);
B.suspend(airport,t);assert.equal(actors(),0);assert.equal(countModels(),0);const released=stats.releases;B.suspend(airport,t+1);assert.equal(stats.releases,released);
loaded=false;const from={x:staff.position.x-1,z:staff.position.z,y:staff.position.y},to={x:staff.position.x+.03,z:staff.position.z};
update({x:staff.position.x+.5,y:4.26,z:staff.position.z},4);assert(staff.visible&&!staff.userData.motion);assert(!B.peopleCollision(airport,{...to},.35,from),'not-yet-loaded resident cannot be an invisible collision wall');
loaded=true;update({x:staff.position.x+.5,y:4.26,z:staff.position.z},4);assert(staff.userData.motion);assert(B.peopleCollision(airport,{...to},.35,from),'visible pedestrian still collides');
const seller=airport.getObjectByName('Airport cafe seller');update({x:seller.position.x,z:seller.position.z,y:4.26},4);assert(seller.userData.motion);B.deliver(airport);const oldActor=seller.userData.actor;let delivery=airport.getObjectByName('Cafe purchase delivery');assert(delivery.visible&&delivery.parent===oldActor.getObjectByName('Hand.L'));
B.suspend(airport,t);assert(!delivery.visible);assert.notEqual(delivery.parent,oldActor.getObjectByName('Hand.L'));assert.equal(seller.userData.actor,null);assert.equal(actors(),0);assert.equal(countModels(),0);
update(park,5);assert(countModels()>0);update(hall,5);assert(actors()>0);
console.log('PASS actual terminal scene: adjustable crowd/parking cap, suspend and reload, prevent ghost collision, retain real pedestrian collision, detach delivery accessory and shared-model cleanup');
const world=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),flight=fs.readFileSync(path.join(__dirname,'../assets/airport.js'),'utf8');
assert(world.includes('pedestrians.js?v=crowd2'));assert(world.includes('pedestrians?.setQuality(mode)'));assert(world.includes('window.FrontierTerminal?.setQuality(mode)'));assert(world.includes('pedestrians?.suspend(tm);marineDiscovery?.cancel()'));assert(flight.includes('Terminal?.suspend?.(airport,now)'));
for(const m of world.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
console.log('PASS real world detail and suspension integration');
