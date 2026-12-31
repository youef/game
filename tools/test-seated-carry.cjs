const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');global.window=global;
global.THREE=require(path.join(root,'vendor/three.min.js'));
require(path.join(root,'assets/frontier-crew.js'));require(path.join(root,'assets/motion.js'));
const T=THREE;let count=0;
function test(name,fn){fn();console.log('PASS '+name);count++}
function body(kind,blend=1){const r=FrontierCrew.rig(),rest=new Map();r.traverse(b=>{if(b.isBone)rest.set(b.name,b.quaternion.clone())});motionPose(kind,(n,x,y,z)=>{const b=r.getObjectByName(n);b.quaternion.copy(rest.get(n)).multiply(new T.Quaternion().setFromEuler(new T.Euler(x*blend,y*blend,z*blend)))},0);return r}
function v(r,n,pt=[0,0,0]){r.updateMatrixWorld(true);return r.getObjectByName(n).localToWorld(new T.Vector3(...pt))}
for(const [kind,drop] of [['seat',.465],['seatTall',.555],['curb',.235],['curbHigh',.305],['diwan',0]]){
 test(kind+' soles close to support',()=>{const r=body(kind);r.position.y=motionSeatOffset(kind);for(const side of ['L','R']){const sole=v(r,'Foot.'+side,[0,.125,.05]);assert(Math.abs(sole.y+drop)<.065,JSON.stringify({kind,side,y:sole.y+drop}));const hip=v(r,'Thigh.'+side),knee=v(r,'Shin.'+side);assert(knee.z-hip.z>.15);assert(hip.y>.07&&hip.y<.12)}});
}
test('curb and tall-chair profiles follow support height',()=>{const p={x:0,y:.28,z:0,angle:0,curb:true};assert.equal(motionSeatKind(p,()=>.045),'curb');assert.equal(motionSeatKind({...p,y:.35},()=>.045),'curbHigh');assert.equal(motionSeatKind({...p,curb:false,y:.60},()=>.045),'seatTall')});
test('standing transition really returns to neutral',()=>{const r=body('curb',0),base=FrontierCrew.rig();assert(v(r,'Foot.L').distanceTo(v(base,'Foot.L'))<1e-6)});
test('carrying hands are below shoulders and in front of chest',()=>{const r=body('carry');for(const side of ['L','R']){const h=v(r,'Hand.'+side),shoulder=v(r,'Arm.'+side);assert(h.y<shoulder.y-.15&&h.y>1.0);assert(h.z>.36&&h.z<.55)}});
test('carried head faces up and remains below the carrier head',()=>{const r=body('carry'),p=body('carried'),a=motionCarryAnchor(0,0,0,0,1,0);p.position.set(a.x,a.y,a.z);p.rotation.set(a.pitch,a.yaw,0,'YXZ');p.updateMatrixWorld(true);const h=v(p,'Head');assert(h.y<v(r,'Head').y-.15);assert(h.z>.35);assert(new T.Vector3(0,0,1).applyQuaternion(p.quaternion).y>.97);const k=v(p,'Shin.R'),back=v(p,'Body');assert(v(r,'Hand.R').distanceTo(k)<.18);assert(v(r,'Hand.L').distanceTo(back)<.25)});
test('cradle anchor rotates with four heading directions',()=>{for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const a=motionCarryAnchor(3,4,5,yaw,1,0);const dx=a.x-3,dz=a.z-5;assert(Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw)-.50)<1e-7);assert(Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw)+.82)<1e-7);assert.equal(a.y,5.055)}});
test('both local and network replicas use the same seat and carry helpers',()=>{const w=fs.readFileSync(path.join(root,'world.html'),'utf8'),m=fs.readFileSync(path.join(root,'assets/motion.js'),'utf8'),e=fs.readFileSync(path.join(root,'assets/encounters.js'),'utf8');assert(w.includes('window.motionSeatOffset(gesture)'));assert(m.includes('window.motionCarryAnchor(q.x,q.y,q.z,q.yaw'));assert(e.includes('window.motionCarryAnchor(S.x,S.y,S.z,yaw'));assert(e.includes('g.quaternion.copy(a.lift.q).slerp(rotation,amount)'));assert(e.includes('g.quaternion.copy(a.release.q).slerp(rotation,amount)'))});
test('seated thobe hem has a separate pose parameter',()=>{const c=fs.readFileSync(path.join(root,'assets/frontier-crew.js'),'utf8');assert(c.includes('uniform float hemSeat'));assert(c.includes('seated=0'));assert(c.includes('hemSeat*skirtWeight'))});
console.log(count+' articulated-rig checks passed');
