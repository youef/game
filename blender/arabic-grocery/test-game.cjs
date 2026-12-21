const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const THREE=require(path.join(root,'vendor/three.min.js'));
const window={};
vm.runInNewContext(read('assets/arabic-grocery.js'),{window,THREE,console,
  fetch:async()=>({ok:true,json:async()=>JSON.parse(read('assets/models/arabic-grocery-colliders.json'))})});
async function test(){
  const city=new THREE.Group(),cityBoxes=[],cityDoors=[],cityPlaces=[];
  let loads=0;
  const api={THREE,city,cityBoxes,cityDoors,cityPlaces,
    standard:()=>new THREE.MeshBasicMaterial(),
    loadGLBFile:async()=>{loads++;return {scene:new THREE.Group()}}};
  window.addArabicGrocery(api,494,522,4.56);
  assert.equal(cityDoors.length,1);
  assert.equal(cityPlaces.length,1);
  const door=cityDoors[0];
  assert.equal(door.swing,1);
  assert.ok(Math.abs(window.grocerySpawn.z-door.z)<3.1);
  assert.ok(cityBoxes.some(b=>b.cameraOnly));
  window.updateArabicGrocery(0,0);
  assert.equal(loads,0);
  window.updateArabicGrocery(494,522);
  window.updateArabicGrocery(494,522);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loads,1);
  assert.ok(cityBoxes.length>10);
  const entrance=cityBoxes.filter(b=>!b.cameraOnly&&
    Math.abs(b.x-door.x)<b.w/2+.45&&Math.abs(b.z-(door.z+1))<b.d/2+.45);
  assert.equal(entrance.length,0,'Entrance must remain walkable');
  const glb=fs.readFileSync(path.join(root,'assets/models/arabic-grocery.glb'));
  assert.equal(glb.toString('ascii',0,4),'glTF');
  assert.equal(glb.readUInt32LE(4),2);
  assert.equal(glb.readUInt32LE(8),glb.length);
  const html=read('index.html');
  let scripts=0;
  for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(/src=|type=[^ >]*module|type=[^ >]*json/i.test(m[1]))continue;
    new vm.Script(m[2]);scripts++;
  }
  assert.ok(scripts>0);
  console.log('Grocery integration, GLB and game scripts passed.');
}
test().catch(error=>{console.error(error);process.exitCode=1});
