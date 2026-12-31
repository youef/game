// Run node tools/check-saudi.cjs. Load real rigs and clothes, skipping image decoding.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
global.self=global.window=global;
global.THREE=require('../vendor/three.min.js');
const saved={};
global.localStorage={getItem:key=>saved[key]??null,setItem:(key,val)=>saved[key]=val};
require('../vendor/GLTFLoader.js');
THREE.TextureLoader.prototype.load=function(url,done){
 const texture=new THREE.Texture();
 queueMicrotask(()=>done(texture));
 return texture;
};
THREE.GLTFLoader.prototype.loadAsync=function(url){
 const data=fs.readFileSync(path.resolve(__dirname,'..',url));
 return new Promise((resolve,reject)=>this.parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'',resolve,reject));
};
require('../assets/frontier-crew.js');
require('../assets/wardrobe.js');
require('../assets/atelier.js');
const F=FrontierCrew,W=FrontierWardrobe;
const part=(actor,name)=>actor.getObjectByName('frontier-'+name);
function checkRig(piece,expectedBones){
 const {skinIndex,skinWeight}=piece.geometry.attributes;
 const names=new Set();
 for(let i=0;i<skinIndex.count;i++){
  let weight=0;
  for(let j=0;j<4;j++){
   const value=skinWeight.array[4*i+j];
   weight+=value;
   if(value)names.add(piece.skeleton.bones[skinIndex.array[4*i+j]].name);
  }
  assert.ok(Math.abs(weight-1)<.001);
 }
 assert.deepEqual(names,new Set(expectedBones));
}
async function test(){
 for(const {id} of F.profiles){
  const actor=F.rig();
  const look=W.changeOutfit(id,{jaw:30},'najd');
  assert.equal(look.jaw,30);
  assert.equal(look.top,'thobe');
  assert.equal(look.headwear,'shemagh');
  F.equipment(actor,{helmet:true,helmetLevel:5});
  await F.dress(actor,id,look);
  assert.equal(actor.userData.missingItem,false);
  for(const name of ['helmet','helmPlate4','crown','bag','legs','shirt','sleeves','shorts'])
   assert.equal(part(actor,name).visible,false,name);
  checkRig(part(actor,'Agal'),['Head']);
  checkRig(part(actor,'Shemagh'),['Head','Body']);
  checkRig(part(actor,'top0'),['Body',...['Arm','Forearm','Thigh','Shin'].flatMap(b=>[b+'.L',b+'.R'])]);
  const custom={...look,headwear:'ghutra',shirt:'#5a4321'};
  assert.ok(W.apply(id,custom));
  const remote=W.unpack(id,custom.base,W.pack(id,W.current(id)));
  assert.deepEqual(remote,custom);
  const peer=F.rig();
  await F.dress(peer,id,remote);
  assert.ok(part(actor,'Shemagh').material.map);
  assert.equal(part(peer,'Shemagh').material.map,null);
  assert.notEqual(part(peer,'top0').material,part(actor,'top0').material);
  F.clothMotion(actor,1,0,.25);
  const calm=part(actor,'Shemagh').morphTargetInfluences.slice();
  F.clothMotion(actor,1,8,1.3);
  F.clothMotion(actor,1.1,8,1.3);assert(part(actor,'top0').material.userData.hemLift.value>.5);
  F.clothMotion(actor,1,8,1.3);
  for(const name of ['top0','Shemagh','Selvedge']){
   const item=part(actor,name);
   assert.equal(item.geometry,part(peer,name).geometry);
   assert.equal(item.geometry.morphTargetsRelative,true);
   const [cross,wake,flutter]=item.morphTargetInfluences;
   assert.ok(cross>calm[0]&&wake>calm[1]&&Math.abs(flutter)>Math.abs(calm[2]));
   assert.deepEqual(part(peer,name).morphTargetInfluences,[0,0,0]);
  }
  F.clothMotion(actor,1,0,1.3,Math.PI);
  assert.ok(part(actor,'top0').morphTargetInfluences[0]<0);
  F.clothMotion(actor,1);
  assert.ok(part(actor,'Shemagh').morphTargetInfluences.every(v=>v===0));
  const shapes=new Set();
  for(const drape of Object.keys(W.catalog.drape)){
   for(const headwear of ['shemagh','ghutra']){
    const chosen={...look,drape,headwear};
    assert.ok(W.apply(id,chosen));
    const synced=W.unpack(id,chosen.base,W.pack(id,W.current(id)));
    assert.deepEqual(synced,chosen);
    await F.dress(actor,id,synced);
    const scarf=part(actor,'Shemagh');
    shapes.add(scarf.geometry);
    assert.equal(!!scarf.material.map,headwear==='shemagh');
    F.clothMotion(actor,1.6,8,1.3);
    assert.ok(scarf.morphTargetInfluences[1]>.7);
   }
  }
  assert.equal(shapes.size,8);
  await F.dress(actor,id,{...look,headwear:'off'});
  assert.ok(part(actor,'helmet').visible&&part(actor,'helmPlate4').visible);
  assert.equal(part(actor,'Shemagh'),undefined);
  await F.dress(actor,id,{headwear:'ghutra'});
  assert.equal(part(actor,'top0'),undefined);
  assert.ok(part(actor,'Agal').visible&&part(actor,'shirt').visible);
  await F.dress(actor,id,'original',false);
  assert.ok(part(actor,'crown').visible&&part(actor,'bag').visible);
  assert.equal(part(actor,'Agal'),undefined);
  F.clothMotion(actor,2,6,1);
  F.release(actor);F.release(peer);
 }
 console.log('Saudi clothing: verified rig bindings, per-player animation, equipment, saved and multiplayer looks on all profiles.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
