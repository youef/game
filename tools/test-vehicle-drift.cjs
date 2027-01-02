const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=global.THREE=require('../vendor/three.min.js');global.window=global;global.self=global;global.createImageBitmap=async()=>({width:2,height:2});require('../vendor/GLTFLoader.js');
require('../assets/vehicle-wheel-motion.js');const F=FrontierWheelMotion,Drift=require('../assets/vehicle-drift-fx.js');
async function parse(file){let b=fs.readFileSync(path.resolve(__dirname,file));if(file.endsWith('.bin'))b=require('node:zlib').gunzipSync(b);return await new Promise((ok,fail)=>new T.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail))}
function centered(scene,id){const box=new T.Box3().setFromObject(scene),c=box.getCenter(new T.Vector3()),root=new T.Group(),inner=new T.Group();scene.position.set(-c.x,-box.min.y,-c.z);inner.add(scene);const size=box.getSize(new T.Vector3());if(id!=='gmc'&&id!=='nissan'){if(size.x>size.z)inner.rotation.y=Math.PI/2;if(id==='corvette'||id==='porsche')inner.rotation.y+=Math.PI}root.add(inner);root.updateMatrixWorld(true);return root}
function mock(){let root=new T.Group();for(let i=0;i<4;i++){const roll=F.createPivot(T,root,i%2?1:-1,.4,i<2?1.5:-1.5,.4,i<2,i);let m=new T.Mesh(new T.CylinderGeometry(.4,.4,.24,20).rotateZ(Math.PI/2),new T.MeshStandardMaterial());m.name='integrated';roll.add(m)}return root}
function burst(fx,v){for(let i=0;i<350;i++){v.x+=.1;v.g.position.x=v.x;fx.step(v,.1,{steer:1,brake:true,lateral:9,onRoad:true});fx.tick(.1,v);if(fx.inspect(v).damage)return}throw Error('no burst')}
function makeV(g,modelId){return {g,modelId,x:0,z:0,th:0,vx:14,vz:8}}
function check(root,id,expectedExplicit){let scene=new T.Scene(),notices=[];const fx=Drift.create(T,scene,{mobile:true,surface:()=>0,notify:s=>notices.push(s),random:()=>.52,getRig:F.rig});let v=makeV(root.clone(true),id);scene.add(v.g);fx.select(v);burst(fx,v);let st=fx.inspect(v);assert.equal(st.damage,1);if(expectedExplicit!==undefined)assert.equal(st.broken.explicit,expectedExplicit);assert(st.broken.wheel.pivot.visible);assert(st.broken.hidden.every(q=>!q[0].visible));assert(st.broken.wheel.pivot.position.y<st.broken.originalY);if(st.broken.explicit)assert(st.broken.wheel.roll.children.length>0&&!st.broken.generated);else assert(st.broken.generated.children.length>=8);
 const w=st.broken.wheel,rot=w.roll.rotation.x;F.step(v.g,.2,.2,.1);assert.notEqual(w.roll.rotation.x,rot);
 for(let i=0;i<600;i++){v.vx=v.vz=0;fx.step(v,.1,{onRoad:true});fx.tick(.1,null)}assert.equal(fx.inspect(v).damage,1);assert.equal(fx.inspect(v).sparkCount,0);fx.select(v);assert.equal(fx.inspect(v).damage,1);
 let same=makeV(root.clone(true),id);scene.add(same.g);fx.select(same);assert.equal(fx.inspect(same).damage,1);assert.equal(fx.inspect(v).damage,0);assert(fx.inspect(same).broken.wheel.pivot.visible);
 for(let i=0;i<30;i++){fx.step(same,.1,{steer:1,brake:true,lateral:9,onRoad:true});fx.tick(.1,same)}assert(fx.inspect(same).sparkCount>0&&fx.inspect(same).sparkCount<=52);const spark=scene.children.find(o=>o.isPoints&&o.geometry.attributes.aTint);assert(spark.geometry.attributes.position.array.every(Number.isFinite));
 for(let i=0;i<30;i++){fx.step(same,.1,{steer:1,brake:true,lateral:9,onRoad:false});fx.tick(.1,same)}assert.equal(fx.inspect(same).sparkCount,0);
 let other=makeV(mock(),'other');fx.select(other);assert.equal(fx.inspect(same).damage,0);fx.select(v);assert.equal(fx.inspect(v).damage,0);assert.equal(notices.length,1);console.log('PASS',id,st.broken.explicit?'original rim':'generated rim','rear wheel radius',w.radius.toFixed(3),'exposed',st.broken.rimRadius.toFixed(3),'60s idle, exit/re-entry, same-model summon, switch/reset, bounded sparks');
}
(async()=>{for(const tier of ['models','models-mobile'])for(const id of ['gulf-hilux-vigo','gulf-pickup','gulf-suv']){const root=centered((await parse('../assets/'+tier+'/'+id+'.glb')).scene,id);assert.equal(F.prepare(T,root,id).wheels,4);check(root,id,true)}
 check(mock(),'integrated-wheel',false);
 const smoke=[],scene=new T.Scene(),v=makeV(mock(),'smoke-test'),fx=Drift.create(T,scene,{mobile:true,surface:()=>0,getRig:F.rig,smoke:(...a)=>smoke.push(a),random:()=>.52});scene.add(v.g);fx.select(v);
 for(let i=0;i<100;i++){v.vx=0;v.vz=12;fx.step(v,.05,{onRoad:true});fx.tick(.05,v)}
 assert.equal(smoke.length,0);assert.equal(fx.inspect(v).smoke.total,0);assert.equal(fx.inspect(v).markCount,0);
 for(let i=0;i<100;i++){v.z+=.5;v.g.position.z=v.z;fx.step(v,.05,{steer:1,brake:true,lateral:6,onRoad:true});fx.tick(.05,v)}
 const plume=fx.inspect(v).smoke;assert(plume.total>100&&plume.count<=plume.cap&&plume.cap===116&&fx.inspect(v).markCount>30&&fx.inspect(v).markCount<=180);
 assert(new Set(plume.particles.map(p=>p.wheel)).size===2);assert(plume.particles.some(p=>p.y>.5&&p.age>.5));assert(plume.particles.some(p=>p.size>.7));assert(plume.lastEmission.y<.2);
 const total=plume.total;v.vx=v.vz=0;for(let i=0;i<100;i++){fx.step(v,.05,{onRoad:true,brake:true,steer:1});fx.tick(.05,v)}assert.equal(fx.inspect(v).smoke.count,0);assert.equal(fx.inspect(v).smoke.total,total);
 v.vx=10;v.vz=5;for(let i=0;i<400;i++){v.x+=.2;v.g.position.x=v.x;fx.step(v,.1,{onRoad:true,brake:true,steer:1,lateral:9});fx.tick(.1,v);if(fx.inspect(v).damage)break}assert.equal(fx.inspect(v).damage,1);const broken=fx.inspect(v).brokenIndex;
 for(let i=0;i<100;i++){v.x+=.2;v.g.position.x=v.x;fx.step(v,.1,{onRoad:true,brake:true,steer:1,lateral:9});fx.tick(.1,v)}assert(fx.inspect(v).smoke.count>0);assert(fx.inspect(v).smoke.particles.every(p=>p.wheel!==broken));
 const sky=new T.Scene(),desktop=Drift.create(T,sky,{mobile:false,surface:()=>0,getRig:F.rig,random:()=>.52,wind:()=>2});const car=makeV(mock(),'desktop');sky.add(car.g);for(let i=0;i<80;i++){car.z+=.6;car.g.position.z=car.z;desktop.step(car,.05,{onRoad:true,brake:true,steer:1,lateral:7});desktop.tick(.05,car)}assert.equal(desktop.inspect(car).smoke.cap,220);assert(desktop.inspect(car).smoke.count<=220&&desktop.inspect(car).smoke.total>100);
 console.log('PASS plume: rear contact origins, turbulent expansion/rise, bounded desktop/mobile, full fade at idle and missing-tire exclusion');
 for(let i=0;i<850;i++)fx.tick(.05,null);assert.equal(fx.inspect(v).markCount,0);assert.equal(fx.inspect(v).sparkCount,0);
 const bike={...makeV(mock(),'trail-bike'),wheels:[1,2]};fx.select(bike);fx.step(bike,.2,{steer:1,brake:true,lateral:8,onRoad:true});assert.equal(fx.inspect(bike).wear,0);
 console.log('PASS original smoke/skid pool, expiry, and bike isolation');
 for(const [id,file] of Object.entries({gmc:'packed/G_TRUCK.bin',nissan:'packed/G_NISSAN.bin',corolla:'packed/G_COROLLA.bin',hilux:'hilux-2014.glb',caprice:'chevrolet_caprice_2013.glb',kodiak:'models-mobile/kodiak.glb',blazer:'models-mobile/blazer.glb',porsche:'models-mobile/porsche.glb',corvette:'models-mobile/corvette.glb'})){
  const root=centered((await parse('../assets/'+file)).scene,id);const info=F.prepare(T,root,id);assert(info?.wheels===4,id+' wheel rig');check(root,id);
 }
})().catch(e=>{console.error(e);process.exit(1)});
