const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'vendor/three.min.js'));
global.THREE=T;global.self=global;global.createImageBitmap=async()=>({width:1,height:1,close(){}});
require(path.join(base,'vendor/GLTFLoader.js'));require(path.join(base,'assets/vehicle-wheel-motion.js'));
const W=global.FrontierWheelMotion,fixtures=process.env.VEHICLE_FIXTURES;
const ids=W.models;
function readModel(id,mobile){
 const packed={gmc:'G_TRUCK',nissan:'G_NISSAN',corolla:'G_COROLLA'};
 const file=fixtures?path.join(fixtures,(mobile||packed[id]||id==='hilux'?'models':'models-desktop'),(id==='gmc'?'G_TRUCK':id==='nissan'?'G_NISSAN':id)+'.glb'):packed[id]?path.join(base,'assets/packed',packed[id]+'.bin'):id==='hilux'?path.join(base,'assets/hilux-2014.glb'):path.join(base,'assets/models'+(mobile?'-mobile':''),id+'.glb');
 const b=fs.readFileSync(file);return (b[0]===0x1f&&b[1]===0x8b)?zlib.gunzipSync(b):b
}
async function load(id,mobile){const b=readModel(id,mobile);return new Promise((yes,no)=>new T.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',yes,no))}
function proto(sc,id){sc.updateMatrixWorld(true);const b=new T.Box3().setFromObject(sc),c=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());sc.position.set(-c.x,-b.min.y,-c.z);let g=new T.Group();g.add(sc);if(!['gmc','nissan'].includes(id)){if(size.x>size.z)g.rotation.y=Math.PI/2;if(id==='corvette'||id==='porsche')g.rotation.y+=Math.PI;const p=new T.Group();p.add(g);g=p}g.updateMatrixWorld(true);return g}
const triangles=g=>{let t=0;g.traverse(o=>{if(o.isMesh)t+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return t};
(async()=>{
 let count=0;
 for(const mobile of [true,false])for(const id of ids){
  if(!mobile&&['gmc','nissan','corolla','hilux'].includes(id))continue; // same source for both tiers
  const p=proto((await load(id,mobile)).scene,id),before=triangles(p),shape=new T.Box3().setFromObject(p),info=W.prepare(T,p,id);
  assert(info,id+' no rig');assert.equal(triangles(p),before,id+' triangle count differs');
  const current=new T.Box3().setFromObject(p);assert(shape.min.distanceTo(current.min)<.03&&shape.max.distanceTo(current.max)<.03,id+' silhouette changed');
  assert.equal(W.prepare(T,p,id),info,'prototype preparation must be idempotent');
  const rigs=W.rig(p);assert.equal(rigs.length,4);
  for(const w of rigs){const b=new T.Box3().setFromObject(w.roll),s=b.getSize(new T.Vector3());assert(s.y>w.radius*1.5&&s.z>w.radius*1.5,id+' tire disconnected');if(id==='kodiak'&&!w.front)assert(s.x>.55,'both rear dual tires included');}
  const q=p.clone(true),r=W.rig(q);assert.equal(r.length,4);assert.notEqual(r[0].roll,rigs[0].roll);assert.equal(r[0].roll.children[0].geometry,rigs[0].roll.children[0].geometry);
  assert.equal(W.motion(p,0,2,0,0,.1,-.35),4);assert.notEqual(rigs[0].roll.rotation.x,0);assert(rigs[0].pivot.rotation.y<-.1);assert(Math.abs(rigs[2].pivot.rotation.y)<1e-9);assert(Math.abs(r[0].roll.rotation.x)<1e-9);
  const roll=rigs[0].roll.rotation.x;W.motion(p,0,0,0,0,.1,0);assert.equal(rigs[0].roll.rotation.x,roll);assert(Math.abs(rigs[0].pivot.rotation.y)<.35);
  W.motion(p,0,-2,0,0,.1,0);assert(Math.abs(rigs[0].roll.rotation.x)<1e-6);
  W.motion(p,0,30,0,0,.1);assert(Math.abs(rigs[0].roll.rotation.x)<1e-6,'teleport must not spin');
  console.log('PASS',mobile?'mobile':'desktop',id,info.triangles.reduce((a,b)=>a+b,0),'wheel triangles; no triangle loss');count++;
 }
 const proc=new T.Group();for(let i=0;i<4;i++)W.createPivot(T,proc,i%2?-.9:.9,.35,i<2?1.25:-1.25,.35,i<2,i).add(new T.Mesh(new T.CylinderGeometry(.35,.35,.18),new T.MeshBasicMaterial()));
 proc.scale.setScalar(.5);W.step(proc,.5,0,.05);assert(Math.abs(W.rig(proc)[0].roll.rotation.x-2.8571428)<1e-5);
 const invalid=new T.Group();invalid.add(new T.Mesh(new T.BoxGeometry(2,1,4),new T.MeshStandardMaterial()));
 assert.equal(W.prepare(T,invalid,'corolla'),null);assert.equal(triangles(invalid),12,'fallback geometry preserved');
 const world=fs.readFileSync(path.join(base,'world.html'),'utf8'),free=fs.readFileSync(path.join(base,'assets/free-models.js'),'utf8'),mp=fs.readFileSync(path.join(base,'assets/world-multiplayer.js'),'utf8');
 for(const n of ['vehicle-wheel-motion.js','prepare(THREE,gmcP','prepare(THREE,nisP','motion(V.g,V.x-oldX,V.z-oldZ,oldTh,V.th,dt)','motion(V.g,V.x-oldX,V.z-oldZ,oldTh,V.th,dt,-r*.42)','wheel.rotation.x=(wheel.rotation.x+actual/.36)'])assert(world.includes(n),n);
 assert(free.includes('prepare(THREE,proto,id)'));assert(mp.includes('motion(p.body,r.position.x-oldX,r.position.z-oldZ,oldHeading,r.rotation.y,dt)'));
 console.log('PASS',count,'actual GLB preparations, front steering, reverse/stop/teleport, clone geometry sharing, scaled fallback and entry path');
})().catch(e=>{console.error(e);process.exitCode=1});
