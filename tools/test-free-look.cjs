const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
global.window=global;const root=path.resolve(__dirname,'..'),T=require(path.join(root,'vendor/three.min.js'));require(path.join(root,'assets/look-camera.js'));
const L=FrontierLook,w=fs.readFileSync(path.join(root,'world.html'),'utf8'),effects=fs.readFileSync(path.join(root,'assets/world-effects.js'),'utf8');
let n=0;function test(name,fn){fn();console.log('PASS '+name);n++}
test('normal and inverted vertical touch reach both poles',()=>{
 assert(L.drag(.32,-999,1,false,'hero')<-1.55);
 assert(L.drag(.32,999,1,false,'hero')>1.55);
 assert(L.drag(.32,999,1,true,'hero')<-1.55);
 assert(L.drag(.32,-999,1,true,'hero')>1.55);
 assert.equal(L.pitch(NaN,'hero'),.24);
});
test('map stays overhead',()=>{assert.equal(L.pitch(-9,'map'),.4);assert.equal(L.pitch(9,'map'),1.35)});
for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const pitch of [-L.maxPitch,-.7,0,.32,L.maxPitch]){
 test('camera direction and ground-safe boom '+yaw.toFixed(2)+' '+pitch.toFixed(2),()=>{
  const camera=new T.PerspectiveCamera(60,1,.3,5000),p=L.orbit(15,1.03,-4,yaw,pitch,5.2,'hero',.52);
  assert(p.y>.70);camera.position.set(p.x,p.y,p.z);L.orient(camera,yaw,pitch,'hero',false,{x:15,y:1.03,z:-4});
  const d=camera.getWorldDirection(new T.Vector3()),expected=new T.Vector3(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  assert(d.distanceTo(expected)<1e-6);
  if(pitch<-1.5)assert(d.y>.999);
  if(pitch>1.5)assert(d.y<-.999);
 });
}
test('upward lens works independently of terrain clamp',()=>{
 const camera=new T.PerspectiveCamera();camera.position.set(0,9,4);L.orient(camera,0,-1.5,'hero',false,{x:0,y:1,z:0});assert(camera.getWorldDirection(new T.Vector3()).y>.99);
});
test('camera switch preserves angle and head tilt remains bounded',()=>{assert(effects.includes('S.pitch=window.FrontierLook.pitch(S.pitch,"hero")'));assert(L.head(-L.maxPitch)<-.9);assert(L.head(L.maxPitch)<=.67)});
test('both camera modes use same pitch and camera is set before reticle pose',()=>{
 assert(w.includes('FrontierLook.drag(S.pitch'));assert(!w.includes('S.pitch=Math.max(.05,S.pitch)'));assert(w.includes('FrontierLook.orient(cam'));assert(effects.includes('cam.rotation.set(-S.pitch,S.yaw,0'));
 assert(w.indexOf('effects?.applyView();')<w.indexOf('window.arsenal?.tick();'));
 assert(w.indexOf('assets/look-camera.js')<w.indexOf('FrontierLook.drag(S.pitch'));
});
// The existing in-game prop and articulated character should follow the
// visual camera when raised nearly vertically, without invalid transforms.
global.THREE=T;require(path.join(root,'assets/field-grips.js'));require(path.join(root,'assets/frontier-crew.js'));require(path.join(root,'assets/arsenal.js'));
for(const angle of [-1.55,-1.2,0,1.2,1.55]){
 test('character prop pose at pitch '+angle,()=>{
  const actor=FrontierCrew.rig(),bones={},rest={};actor.traverse(b=>{if(b.isBone){bones[b.name]=b;rest[b.name]=b.quaternion.clone()}});
  actor.rotation.y=Math.PI;actor.updateWorldMatrix(true,true);
  const pose=(name,x,y,z)=>bones[name].quaternion.copy(rest[name]).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)));
  const camera=new T.PerspectiveCamera();camera.position.set(.52,1.55,5.2);L.orient(camera,0,angle,'hero',true,{x:0,y:1,z:0});
  const prop=new T.Group();createWeaponPose(T,bones,pose)(prop,'pulse',camera,.5,0);
  const facing=new T.Vector3(0,0,1).applyQuaternion(prop.quaternion),view=camera.getWorldDirection(new T.Vector3());
  assert(facing.dot(view)>.98);assert(Object.values(bones).every(b=>b.quaternion.toArray().every(Number.isFinite)));
 });
}
console.log(n+' view-control checks passed');
