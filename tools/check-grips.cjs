const assert=require('node:assert/strict');
global.window=global;
const T=global.THREE=require('../vendor/three.min.js');
require('../assets/frontier-crew.js');
require('../assets/field-grips.js');
require('../assets/look-camera.js');
require('../assets/arsenal.js');
const root=FrontierCrew.rig(),bones={},rest={};
root.traverse(b=>{
 if(b.isBone){bones[b.name]=b;rest[b.name]=b.quaternion.clone()}
});
function pose(n,x,y,z,blend=1){
 const target=rest[n].clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));
 bones[n].quaternion.slerp(target,blend);
}
const hold=createWeaponPose(T,bones,pose);
const model=new T.Group(),cam=new T.PerspectiveCamera();
let max=0,count=0;
function check(id,side,wrist){
 const hand=bones['Hand.'+side];
 const d=hand.getWorldPosition(new T.Vector3()).distanceTo(wrist);
 assert(d<.002,id+' '+side+' wrist separation '+d);
 max=Math.max(max,d);count++;
}
for(const [id,z] of [['pulse',.245],['falcon',.32],['storm',.285]]){
 for(const yaw of [0,1,3])for(const pitch of [-.95,-.75,0,.4,.82])for(const zoom of [0,1])for(const kick of [0,1]){
  root.rotation.y=yaw;
  cam.rotation.set(pitch,yaw+Math.PI,0,'YXZ');
  cam.position.set(0,1.6,0).addScaledVector(cam.getWorldDirection(new T.Vector3()),-5);
  hold(model,id,cam,zoom,kick);
  for(const side of ['L','R']){
   // Dimensions are measured from the Blender glove and the foregrip centre.
   const center=new T.Vector3(0,0,side==='L'?z:0);
   const wrist=new T.Vector3(side==='L'?.028:-.028,-.006,-.069)
    .applyEuler(new T.Euler(.14,0,0)).add(center);
   check(id,side,model.localToWorld(wrist));
   const palm=bones['Hand.'+side].localToWorld(new T.Vector3(0,.075,0));
   assert(palm.distanceTo(model.localToWorld(center))<.002);
  }
 }
}
for(const [id,y] of Object.entries({axe:.13,pick:.146,saw:.087,sickle:.098,shovel:.153,hammer:.107,mallet:.118})){
 const hand=bones['Hand.R'],tool=new T.Group();
 const carrier=FieldGrips.mountTool(T,tool,hand,new T.Group(),id);
 for(const stride of [0,.6,1])for(let i=0;i<=30;i++){
  const phase=i/30;
  FieldGrips.animateTool(pose,id,phase,{phase:phase*2*Math.PI,blend:stride});
  root.updateMatrixWorld(true);
  check(id,'R',carrier.localToWorld(new T.Vector3(-.028,-.006,-.069)));
  const center=tool.localToWorld(new T.Vector3(0,y,0));
  assert(center.distanceTo(carrier.getWorldPosition(new T.Vector3()))<.0001,id+' missed handle');
  assert(center.distanceTo(hand.getWorldPosition(new T.Vector3()))>.07);
 }
 hand.remove(carrier);
}
console.log(count,'contacts checked, max error in mm',max*1000);

// Exercise the real GLB material assignments, shared grain and daylight response.
const fs=require('node:fs'),path=require('node:path');
function glb(name){
 const data=fs.readFileSync(path.resolve(__dirname,'../assets',name+'.glb'));
 return JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
}
assert(glb('arsenal/glove').meshes[0].extras.targetNames.includes('Trigger'));
let probe,walnut;
for(const name of ['arsenal/pulse','arsenal/falcon','arsenal/storm',
 'survival/axe','survival/pick','survival/hammer','survival/mallet',
 'survival/shovel','survival/saw','survival/sickle']){
 const group=new T.Group();
 for(const spec of glb(name).materials){
  const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  mesh.material.name=spec.name;group.add(mesh);
 }
 const tool=name.startsWith('survival/');
 FieldGrips.finish(T,group,tool);
 const material=key=>group.children.find(m=>m.material.name===key)?.material;
 const metal=material(tool?'Brushed metal':'Machined steel'),wood=material('Oiled walnut');
 assert(metal.envMap.isCubeTexture&&metal.metalness>.8&&wood.map.isDataTexture);
 probe??=metal.envMap;walnut??=wood.map;
 assert.equal(metal.envMap,probe);assert.equal(wood.map,walnut);
 const day=metal.envMapIntensity;FieldGrips.daylight(.3);
 assert(metal.envMapIntensity<day);
 FieldGrips.daylight(1);
 if(!tool){
  const paint=FieldGrips.paintLayer(material('Skin'));paint.color.setHex(0xccbb88);
  assert.notEqual(paint.color.getHex(),material('Skin').color.getHex());
  paint.dispose();
 }
}
console.log('Glove shape key, metal reflections, grain reuse and skin isolation OK');
