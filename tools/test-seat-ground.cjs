const assert=require('node:assert/strict'),path=require('node:path');const root=path.resolve(__dirname,'..');global.window=global;global.THREE=require(path.join(root,'vendor/three.min.js'));require(path.join(root,'assets/frontier-crew.js'));require(path.join(root,'assets/motion.js'));const T=THREE;
let count=0;function test(name,fn){fn();console.log('PASS '+name);count++}
function actor(seatH,yaw,kind,blend=1){const parent=new T.Group(),r=FrontierCrew.rig();parent.add(r);parent.position.y=seatH;parent.rotation.y=yaw;r.position.y=motionSeatOffset(kind)*blend;const rest=new Map();r.traverse(o=>{if(o.isBone)rest.set(o.name,o.quaternion.clone())});const apply=()=>motionPose(kind,(n,x,y,z)=>r.getObjectByName(n).quaternion.copy(rest.get(n)).multiply(new T.Quaternion().setFromEuler(new T.Euler(x*blend,y*blend,z*blend))),0);apply();return {r,apply,parent}}
function point(r,name,xyz){r.updateWorldMatrix(true,true);return r.getObjectByName(name).localToWorld(new T.Vector3(...xyz))}
const sole=[-.069,.05,.175];
for(const h of [.16,.235,.305,.43,.56,.65])for(const yaw of [0,Math.PI/2,Math.PI]){
 test('curb '+h.toFixed(3)+' heading '+yaw.toFixed(2),()=>{
  const kind=h>.27?'curbHigh':'curb',a=actor(h,yaw,kind);
  const ground=(x,z)=>x*Math.sin(yaw)+z*Math.cos(yaw)<.13?h:0;
  const contact=motionPlantFeet(a.r,ground,kind,1,1);
  assert.deepEqual(contact,[true,true]);
  for(const side of ['L','R'])for(const z of sole){const p=point(a.r,'Foot.'+side,[0,.125,z]);const err=p.y-ground(p.x,p.z);assert(err>=-.006&&err<.026,JSON.stringify({h,yaw,side,z,err}));}
  for(const side of ['L','R']){const hip=point(a.r,'Thigh.'+side,[0,0,0]),knee=point(a.r,'Shin.'+side,[0,0,0]);assert((knee.x-hip.x)*Math.sin(yaw)+(knee.z-hip.z)*Math.cos(yaw)>.07);}
 });
}
test('uneven ground, independent foot heights',()=>{const a=actor(.4,0,'curbHigh'),ground=(x,z)=>z<.13?.4:x>0?.08:0;assert.deepEqual(motionPlantFeet(a.r,ground,'curbHigh',1,0),[true,true]);for(const side of ['L','R']){const p=point(a.r,'Foot.'+side,[0,.125,.05]);assert(Math.abs(p.y-ground(p.x,p.z)-.008)<.025)}});
test('sloped surface aligns boot without sinking',()=>{const a=actor(.35,0,'curbHigh'),ground=(x,z)=>z<.13?.35:(z-.43)*.12;assert.deepEqual(motionPlantFeet(a.r,ground,'curbHigh',1,0),[true,true]);for(const side of ['L','R'])for(const z of sole){const p=point(a.r,'Foot.'+side,[0,.125,z]);assert(Math.abs(p.y-ground(p.x,p.z)-.008)<.025)}});
test('chair seat foot on ground, not air',()=>{const a=actor(.54,0,'seatTall');assert.deepEqual(motionPlantFeet(a.r,()=>0,'seatTall',1,0),[true,true]);for(const side of ['L','R']){const p=point(a.r,'Foot.'+side,[0,.125,.05]);assert(Math.abs(p.y-.008)<.02)}});
test('high vehicle seat and cross leg pose preserved',()=>{for(const kind of ['seatVehicle','diwan']){const a=actor(.5,0,kind);assert.deepEqual(motionPlantFeet(a.r,()=>0,kind,1,0),[])}});
test('unreachable tall seat does not stretch skeleton',()=>{const a=actor(1.45,0,'seat');assert.deepEqual(motionPlantFeet(a.r,()=>0,'seat',1,0),[false,false]);const l=point(a.r,'Thigh.L',[0,0,0]).distanceTo(point(a.r,'Shin.L',[0,0,0]));assert(l>.40&&l<.43)});
test('feet settle gradually and refresh after terrain changes',()=>{const a=actor(.35,0,'curbHigh',.8);const old=point(a.r,'Foot.L',[0,.125,.05]);motionPlantFeet(a.r,()=>0,'curbHigh',.8,0);const mid=point(a.r,'Foot.L',[0,.125,.05]);assert(mid.distanceTo(old)>.005);const b=actor(.35,0,'curbHigh');motionPlantFeet(b.r,()=>0,'curbHigh',1,0);const before=point(b.r,'Foot.L',[0,.125,.05]);b.apply();motionPlantFeet(b.r,()=>.05,'curbHigh',1,1);const after=point(b.r,'Foot.L',[0,.125,.05]);assert(after.y-before.y>.035)});
console.log(count+' ground-aware rig checks passed');
