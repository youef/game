const assert=require('assert'),fs=require('fs');
const T=require('../vendor/three.min.js');
const {create,beds}=require('../assets/pickup-transport.js');
global.window=globalThis;window.THREE=T;
const vm=require('vm'); vm.runInThisContext(fs.readFileSync(require('path').join(__dirname,'../assets/motion.js'),'utf8'));
vm.runInThisContext(fs.readFileSync(require('path').join(__dirname,'../assets/frontier-crew.js'),'utf8'));
function actor(){
 const mesh=FrontierCrew.rig(),root=new T.Group(),bones=new Map();root.add(mesh);
 mesh.traverse(o=>{if(o.isBone)bones.set(o.name,{b:o,q:o.quaternion.clone()})});
 const rotate=(name,x,y,z)=>{const k=bones.get(name);if(k)k.b.quaternion.copy(k.q).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)))};
 window.motionPose('carried',rotate,0);
 for(const side of ['.L','.R']){rotate('Thigh'+side,1.45,0,side==='.L'?.10:-.10);rotate('Shin'+side,-2.15,0,0);rotate('Foot'+side,.48,0,0)}
 return {root,mesh,n:{g:root}};
}
for(const modelId of Object.keys(beds)){
 const scene=new T.Scene(),S={x:0,y:0,z:-2.9},vehicles=[],manager=create(T,scene,S,()=>vehicles),group=new T.Group(),chassis=new T.Group();chassis.name='Garage cosmetic chassis';group.add(chassis);scene.add(group);vehicles.push({g:group,modelId,vx:0,vz:0});
 const v=vehicles[0],a=actor();scene.add(a.root);
 assert.equal(manager.near(false),v,modelId+' nearby');
 const save=manager.load(v,a.n,a.mesh);assert(save,modelId+' fit');
 let expected=save.local.clone();chassis.localToWorld(expected);assert(a.root.position.distanceTo(expected)<.001,modelId+' initial fit');
 assert(!manager.near(false));assert.equal(manager.near(true),v);
 v.vx=12;group.position.set(40,4,-15);group.rotation.set(.13,1.5,-.09);chassis.position.y=.1;chassis.rotation.x=.05;scene.updateMatrixWorld(true);
 assert(manager.update(save));expected=chassis.localToWorld(save.local.clone());assert(a.root.position.distanceTo(expected)<.001,modelId+' follows pitch, yaw, garage suspension');
 assert(!manager.near(true),modelId+' no unload moving');
 manager.remove(save);assert(!manager.update(save));
 v.vx=0;group.position.set(0,0,0);group.rotation.set(0,0,0);chassis.position.y=0;chassis.rotation.x=0;scene.updateMatrixWorld(true);
 const save2=manager.load(v,a.n,a.mesh);assert(save2);v.sunk=true;assert(!manager.update(save2));
 console.log('PASS',modelId,save.local.toArray().map(n=>n.toFixed(2)), 'real skeleton fit, moves, unload, sink');
}
console.log('PASS all pickup models');
