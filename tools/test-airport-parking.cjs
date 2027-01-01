const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),vm=require('node:vm');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1,close(){}});
require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,B=FrontierTerminal,root=path.resolve(__dirname,'..'),w=fs.readFileSync(path.join(root,'world.html'),'utf8');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function test(name,f){f();console.log('PASS '+name)}
test('All rendered public rail segments block both directions for walkers, jumpers, animals and vehicles',()=>{
 for(const [a,b,c,d] of B.FENCES)for(const r of [.35,.45,1.2,3.3])for(const h of [0,3,12])for(const side of [-1,1]){
  const x=(a+c)/2,z=(b+d)/2,vertical=a===c,from={x:x+(vertical?side*8:0),z:z+(vertical?0:side*8),y:4.26+h},p={x:x+(vertical?-side*8:0),z:z+(vertical?0:-side*8),y:from.y};
  assert(A.protectFence(p,r,from));assert((vertical?p.x-x:p.z-z)*side>=r+.07,[a,b,c,d,r,h,p.x,p.z]);
 }
});
test('Fictional entrance stays accessible to people and full-sized cars; rail ends have no penetration',()=>{
 for(const rad of [.45,1.2,3.3]){const p={x:-831,z:-510};assert.equal(A.protectFence(p,rad,{x:-847,z:-510}),false);assert.equal(p.x,-831)}
 const [a,b,c,d]=B.FENCES[0],midX=(a+c)/2,midZ=(b+d)/2,p={x:midX+.12,z:midZ};assert(A.protectFence(p,.45));assert(Math.abs(p.x-midX)>.5);
});
test('Actual game drive cannot tunnel through rail even under high speed and correction',()=>{
 const src=w.slice(w.indexOf('function drive(V,dt,f,r)'),w.indexOf('// ======== procedural people & dogs ========'));
 const S={run:true,brake:false},tmp={x:0,z:0},V={x:-846,z:-540,th:Math.PI/2,vx:32,vz:0,g:{position:{y:4.26}},modelId:'gmc',big:true};
 const c={S,tmp,AIRPORT:A,roadInfo:()=>null,padClearance:()=>-1,window:{},cityLane:()=>false,keys:{},surfaceAt:()=>4.26,clamp,collideRoadRail:(_v,x,z)=>[x,z],isW:()=>false,HALF:1280,vOff:()=>[1.9,-1.9],vRad:()=>1.4,resolve:(p,r)=>A.collide(p,r),clockDistance:()=>100,clockRing:{x:0,z:0},resolveV:()=>false,emitSmoke(){},place(){},Math};
 vm.createContext(c);vm.runInContext(src+';this.drive=drive;',c);for(let i=0;i<75;i++)c.drive(V,.08,1,0);
 assert(V.x<-837.6-3.29);assert(V.x>-850);assert(V.z<-530);
});
test('Actual pedestrian/animal movement uses swept collision and cannot walk through rail',()=>{
 const src=w.slice(w.indexOf('function walkAgent('),w.indexOf('function sheepStep('));
 const c={sp2:{x:0,z:0},AIRPORT:A,resolve:(p,r,f)=>A.collide(p,r,f),resolveV:()=>false,CITY:{x:0,z:0},isW:()=>false,HALF:1280,Math};vm.createContext(c);vm.runInContext(src+';this.walkAgent=walkAgent;',c);
 for(const radius of [.35,.5]){const npc={x:-846,z:-545,h:Math.PI/2,t:10};for(let i=0;i<100;i++)c.walkAgent(npc,7,.08,radius);assert(npc.x<-837.6-radius)}
});
test('Vehicle provider and collision are wired to the actual world, not just the test scene',()=>{assert(w.includes('vehicleProvider:id=>worldVehicleModels.get(id)'));assert(w.includes('AIRPORT.protectFence(S,.45,{x:oldX,z:oldZ})'));assert(w.includes('a.d=-a.d;a.speed=0'));});
async function load(file){
 const fileBuf=fs.readFileSync(path.join(root,file));const b=file.endsWith('.bin')?zlib.gunzipSync(fileBuf):fileBuf;
 const gltf=await new Promise((ok,fail)=>new T.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail));
 const scene=gltf.scene,box=new T.Box3().setFromObject(scene),center=box.getCenter(new T.Vector3()),g=new T.Group();scene.position.set(-center.x,-box.min.y,-center.z);g.add(scene);
 if(box.getSize(new T.Vector3()).x>box.getSize(new T.Vector3()).z)scene.rotation.y=Math.PI/2;
 return g;
}
(async()=>{
 const ids=['gmc','nissan','corolla','hilux','blazer','corvette','porsche'];
 const fsx=['assets/packed/G_TRUCK.bin','assets/packed/G_NISSAN.bin','assets/packed/G_COROLLA.bin','assets/hilux-2014.glb','assets/models-mobile/blazer.glb','assets/models-mobile/corvette.glb','assets/models-mobile/porsche.glb'];
 const map=new Map();const scene=new T.Scene(),a=A.build(T,scene,null,null,id=>map.get(id));B.update(a,.1,true,1,{x:-801,z:-463,y:4.26});assert(!a.getObjectByName('Airport parked corolla'));
 const models=await Promise.all(fsx.map(load));ids.forEach((id,i)=>map.set(id,models[i]));
 B.update(a,.1,true,2,{x:-801,z:-463,y:4.26});
 const visible=[];a.traverse(o=>{if(o.userData.parkedModelId&&o.visible)visible.push(o)});
 assert(visible.length===16,visible.length);assert(new Set(visible.map(o=>o.userData.parkedModelId)).size===7);
 for(const car of visible){const size=new T.Box3().setFromObject(car).getSize(new T.Vector3());assert(size.x<=2.25&&size.z<=5.04);let meshes=0;car.traverse(o=>{if(o.isMesh)meshes++});assert(meshes>0)}
 global.frontierMobile=true;B.update(a,.1,true,3,{x:-801,z:-463,y:4.26});let count=0;a.traverse(o=>{if(o.userData.parkedModelId&&o.visible)count++});assert.equal(count,8);
 B.update(a,.1,true,4,{x:0,z:0,y:4.26});a.traverse(o=>{assert(!o.userData.parkedModelId,'far detailed model references released')});
 B.update(a,.1,true,5,{x:-801,z:-463,y:4.26});count=0;a.traverse(o=>{if(o.userData.parkedModelId)count++});assert.equal(count,8);B.suspend(a,6);a.traverse(o=>{assert(!o.userData.parkedModelId)});B.update(a,.1,true,7,{x:-801,z:-463,y:4.26});count=0;a.traverse(o=>{if(o.userData.parkedModelId)count++});assert.equal(count,8);
 console.log('PASS seven actual repository vehicle GLBs, lazy loading, fitted parking size, desktop/mobile LOD and fallback');
})().catch(e=>{console.error(e);process.exitCode=1});
