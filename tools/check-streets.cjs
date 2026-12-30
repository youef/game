// Parse the actual Blender kit and move a virtual camera through the city.
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global.self=global;
const T=global.THREE=require('../vendor/three.min.js');
require('../vendor/GLTFLoader.js');
require('../assets/streets.js');
T.TextureLoader.prototype.load=()=>new T.Texture();
async function check(mobile){
 window.frontierMobile=mobile;
 const city=new T.Group(),ring={x:470,z:402};
 const kit=createStreets(T,{ground:m=>m});
 await kit.cityKit(city,470,2,450,ring,path=>{
  const data=fs.readFileSync(path);
  return new Promise((resolve,reject)=>new T.GLTFLoader().parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'',resolve,reject));
 });
 const names=new Set();
 let peak=0;
 for(let x=374;x<=566;x+=12)for(let z=354;z<=546;z+=12){
  kit.update({dust:.5,wet:.1},1,{x,z});
  let tris=0;
  for(const batch of city.children){
   if(!batch.visible)continue;
   names.add(batch.name);
   tris+=batch.geometry.index.count*batch.count/3;
   for(let i=0;i<batch.count;i++){
    const matrix=new T.Matrix4();
    batch.getMatrixAt(i,matrix);
    const e=matrix.elements;
    assert(e.every(Number.isFinite));
    assert(Math.hypot(e[12]-ring.x,e[14]-ring.z)>14.14);
   }
  }
  peak=Math.max(tris,peak);
 }
 assert.equal(names.size,5);
 kit.update({dust:0,wet:1},2,{x:0,z:0});
 assert(city.children.every(m=>!m.visible));
 console.log(mobile?'Mobile':'Desktop','peak sampled detail triangles',peak);
}
check(true).then(()=>check(false)).catch(err=>{console.error(err);process.exitCode=1});
