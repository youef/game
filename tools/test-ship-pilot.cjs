const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
global.createImageBitmap=async()=>({width:1,height:1,close(){}});global.localStorage={getItem:()=>null,setItem(){}};
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(__dirname,'..',url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/rideable-ship.js');
const SHIP=FrontierShip,V=T.Vector3,vec=()=>new V();
(async()=>{
 let cases=0,maxWrist=0;
 for(const profile of FrontierCrew.profiles){
  const rig=FrontierCrew.rig();assert(await FrontierCrew.dress(rig,profile.id,'original'));assert(rig.getObjectByName('frontier-skin')?.isSkinnedMesh);
  const actor=new T.Group();actor.add(rig);
  for(const kind of ['ship','boat']){
   const b=SHIP.create(T,null,{kind}),scene=new T.Scene();scene.add(b.g,actor);b.x=70;b.z=21;
   const anchor=b.g.getObjectByName('Driver deck anchor'),cam=new T.PerspectiveCamera(56,1.5,.1,3000);
   for(const heading of [0,1.4,-2.8])for(const steering of [-1,-.5,0,.5,1]){
    Object.assign(b,{th:heading,speed:18,steering});SHIP.updateVisual(T,b,.05,2.2,0);assert(SHIP.poseDriver(T,b,actor,rig));actor.updateMatrixWorld(true);
    assert(actor.getWorldPosition(vec()).distanceTo(anchor.getWorldPosition(vec()))<1e-5);
    assert(actor.getWorldQuaternion(new T.Quaternion()).angleTo(b.g.getWorldQuaternion(new T.Quaternion()))<1e-5);
    for(const s of ['L','R']){
     const angle=(s==='L'?1:-1)*Math.PI*.39,to=b.helm.localToWorld(new V(Math.sin(angle)*b.proto.helmRadius,Math.cos(angle)*b.proto.helmRadius,-.044));
     const wrist=rig.getObjectByName('Hand.'+s).getWorldPosition(vec());maxWrist=Math.max(maxWrist,wrist.distanceTo(to));assert(wrist.distanceTo(to)<.025);
     const sole=rig.getObjectByName('Foot.'+s).localToWorld(new V(0,.125,0));const local=b.g.worldToLocal(sole);assert(Math.abs(local.y-b.proto.driverY)<.025);
    }
    const head=rig.getObjectByName('Head').getWorldPosition(vec());b.cameraMode='chase';SHIP.camera(T,cam,b,.05);cam.updateMatrixWorld(true);const projected=head.clone().project(cam);assert(Math.abs(projected.x)<.9&&Math.abs(projected.y)<.9);
    b.cameraMode='side';SHIP.camera(T,cam,b,.05);cam.updateMatrixWorld(true);const projectedSide=head.clone().project(cam);assert(Math.abs(projectedSide.x)<.9&&Math.abs(projectedSide.y)<.9);
    for(const mode of ['chase','side']){b.cameraMode=mode;SHIP.camera(T,cam,b,.05);b.g.updateMatrixWorld(true);const d=head.clone().sub(cam.position),ray=new T.Raycaster(cam.position,d.clone().normalize(),.01,d.length()-.05);assert(!ray.intersectObject(b.g,true).some(h=>!h.object.material.transparent),'driver hidden by hull');}
    assert(b.sprays.every(m=>m.visible));assert(b.sprayMat.opacity>0);
    if(kind==='boat'){
     b.reach=1;b.power=steering;
     SHIP.updateVisual(T,b,.05,2.25,0);SHIP.poseDriver(T,b,actor,rig);
     const lever=b.parts.Throttle.localToWorld(new V(0,.21,-.078));
     const hand=rig.getObjectByName('Hand.R').getWorldPosition(vec());
     assert(hand.distanceTo(lever)<.025,'throttle gap '+hand.distanceTo(lever));
     b.reach=0;
    }
    cases++;
   }
  }
  FrontierCrew.release(rig);
 }
 // Remote appearance is attached to the same hull and disposed with it.
 const rig=FrontierCrew.rig();let released=0;const driver=new T.Group();driver.add(rig);driver.releaseActor=()=>{released++;FrontierCrew.release(rig)};
 const hull=SHIP.remoteModel(T,'ship',driver);const parent=new T.Group();parent.position.set(7,2,8);parent.rotation.set(.03,1,.06);parent.add(hull);hull.remoteVesselVisual({speed:12,steer:-.9});assert(driver.getWorldPosition(vec()).distanceTo(hull.getObjectByName('Driver deck anchor').getWorldPosition(vec()))<1e-6);hull.releaseActor();assert.equal(released,1);
 console.log('PASS',cases,'pilot cases across actual three rigged GLB characters; feet planted, wrists follow wheel, chase/side framing and remote cleanup; max wrist error',maxWrist.toFixed(5));
})().catch(e=>{console.error(e);process.exitCode=1});
