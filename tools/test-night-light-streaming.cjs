const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
global.window=global;const T=require('../vendor/three.min.js');
require('../assets/night-lights.js');
const scene=new T.Scene(),n=global.createNightLighting({THREE:T,scene,half:1280,mobile:true});
const coords=[];
for(let z=-1170;z<=1170;z+=130)for(let x=-1170;x<=1170;x+=130){
 const p={x,z,base:2,dx:1,dz:0,height:6,arm:2,range:22};coords.push(p);n.pole(p);
}
n.register(-1180,7,-1180,68,'test',.5);
for(let j=0;j<150;j++){
 const x=-1280+j*17.2,z=(j%19)*137-1230,r=(j%6)*8;
 assert.equal(n.nearPole(x,z,r),coords.some(p=>Math.hypot(p.x-x,p.z-z)<r+.7));
}
n.finish();const meshes=scene.children.filter(m=>m.isInstancedMesh);assert.equal(meshes.length,6);
const original=meshes.map(m=>m.instanceMatrix.array.slice()),bake=n.texture.image.data.slice();
const expected=(x,z)=>n.poles.filter(p=>Math.hypot(p.x-x,p.z-z)<=1082);
function check(x,z,view={x,z},over=false){
 n.step(x,z,1,over,view);
 const visible=over?n.poles:expected(view.x,view.z);
 assert.equal(meshes[0].count,visible.length);
 for(let i=0;i<meshes.length;i++){
  assert.equal(meshes[i].count,visible.length);
  for(let j=0;j<visible.length;j++)
   assert.deepEqual(meshes[i].instanceMatrix.array.slice(j*16,j*16+16),original[i].slice(visible[j].index*16,visible[j].index*16+16));
 }
 const nearest=over?[]:n.sites.filter(s=>Math.hypot(s.x-x,s.z-z)<Math.max(25,s.range+5)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)||a.index-b.index).slice(0,2);
 n.lights.forEach((l,i)=>{const s=nearest[i];if(!s){assert.equal(l.intensity,0);return;}assert.deepEqual(l.position.toArray(),[s.x,s.y,s.z]);assert.equal(l.distance,s.range+5);assert.equal(l.intensity,1.9*s.power)});
 return visible.length;
}
const corner=check(-1170,-1170),center=check(0,0);
assert(corner<coords.length*.35);assert(center<coords.length*.8);
const count=meshes[0].count,version=meshes[0].instanceMatrix.version;n.step(10,10,1,false,{x:10,z:10});assert.equal(meshes[0].count,count);assert.equal(meshes[0].instanceMatrix.version,version);
check(-1170,-1170,{x:1170,z:1170});
check(0,0,{x:0,z:0},true);assert.equal(meshes[0].count,coords.length);
check(2500,2500);assert.equal(meshes[0].count,0);
check(0,0);n.step(0,0,0);assert.equal(meshes[5].visible,false);assert(n.lights.every(l=>l.intensity===0));
assert.deepEqual(n.texture.image.data,bake);
// The legacy implementation is an optional comparison for release QA.
if(process.argv[2]){
 const c={window:{}};vm.runInNewContext(fs.readFileSync(process.argv[2],'utf8'),c);
 const old=c.window.createNightLighting({THREE:T,scene:new T.Scene(),half:1280,mobile:true});
 coords.forEach(p=>old.pole(p));old.register(-1180,7,-1180,68,'test',.5);old.finish();
 assert.equal(Buffer.compare(Buffer.from(n.texture.image.data),Buffer.from(old.texture.image.data)),0);
}
assert.equal(n.nearPole(-1170,-1170,0),true);
const desktopScene=new T.Scene(),d=global.createNightLighting({THREE:T,scene:desktopScene,half:1280,mobile:false});coords.forEach(p=>d.pole(p));d.finish();d.step(-1170,-1170,1);assert.equal(d.lights.length,4);assert(desktopScene.children.filter(m=>m.isInstancedMesh)[0].count>corner);
const world=fs.readFileSync(require.resolve('../world.html'),'utf8');assert.equal((world.match(/nightLighting\.step\(S\.x,S\.z,A\.lamp,(?:false|S\.over),cam\.position\)/g)||[]).length,2);
console.log('PASS spatial nearPole and light selection, six batches and exact matrices, day/night, camera offset, overview, zero distant geometry, return, bake unchanged; simulated mobile corner '+corner+'/'+coords.length+', center '+center+'/'+coords.length);
