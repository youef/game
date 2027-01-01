const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');
require('../vendor/GLTFLoader.js');global.createImageBitmap=async()=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/residents.js');require('../assets/flight-interior.js');require('../assets/flight-terminal.js');require('../assets/airport.js');
const res=createResidents((m,t,dt,a,b,c,d,e,rot)=>({height:0})),sleep=ms=>new Promise(r=>setTimeout(r,ms)),scene=new T.Scene();
let n=0;function pass(s){console.log('PASS '+s);n++}
async function load(g,time){for(let i=0;i<140&&!g.userData.motion;i++){res.animate(g,0,time+i*.08,0,2,0);await sleep(25)}assert(g.userData.motion);for(let i=0;i<24;i++)res.animate(g,0,time+12+i*.04,0,2,0);return g.userData.actor}
(async()=>{
 const parent=new T.Group();scene.add(parent);parent.position.set(12,50,-20);parent.rotation.set(.15,1.2,.3);
 for(const [i,look] of [{top:'thobe',headwear:'ghutra',shirt:'#f1e9d8'},{top:'long',headwear:'off',bottom:'denim',shirt:'#314963'}].entries()){
  const g=res.create('man',177+i*7,look);g.userData.sit=true;g.userData.airlineSeat={floor:3.50,cushion:3.985};g.position.set(0,3.50,0);parent.add(g);
  const actor=await load(g,i*30);assert(!actor.userData.missingItem);parent.updateMatrixWorld(true);
  const pos=n=>g.worldToLocal(actor.getObjectByName(n).getWorldPosition(new T.Vector3())).multiplyScalar(g.scale.y);
  for(const k of ['.L','.R']){
   const hip=pos('Thigh'+k),knee=pos('Shin'+k),foot=pos('Foot'+k),hand=pos('Hand'+k);
   console.log('  ',look.top,k,'hip',hip.toArray().map(v=>+v.toFixed(3)),'knee',knee.toArray().map(v=>+v.toFixed(3)),'ankle',foot.toArray().map(v=>+v.toFixed(3)),'hand',hand.toArray().map(v=>+v.toFixed(3)));
   assert(Math.abs(hip.y-(.485+.07))<.035,'pelvis fits cushion');
   assert(knee.z-hip.z>.26&&Math.abs(knee.y-hip.y)<.18,'thigh faces forward, not crossed');
   assert(foot.y>.07&&foot.y<.20,'feet near cabin floor');
   assert(knee.y-foot.y>.24,'natural bent knee');
   assert(hand.y>.50&&hand.y<.78&&hand.z>.17,'hands resting above lap');
  }
  if(look.top==='thobe'){const m=actor.getObjectByName('frontier-top0').material;assert(m.userData.hemSeat?.value>.8);assert(m.userData.hemSupport?.value.w===1)}
  pass(look.top+' actual character has a supported seated posture even with aircraft bank/pitch');
 }
 const cabin=FrontierFlightInterior.create(T,scene,null,res);
 let instances=0,rounded=0,windows=0,materials=new Set();
 cabin.cabin.traverse(o=>{if(o.isInstancedMesh){instances+=o.count;materials.add(o.material);if(o.geometry.type==='ExtrudeGeometry')windows+=o.count;if(o.geometry.type==='BoxGeometry'&&o.geometry.attributes.position.count>150)rounded+=o.count}});
 assert(instances>700&&rounded>200&&windows>40);assert([...materials].some(m=>m.bumpMap&&m.roughness>=.55&&m.roughness<=.80&&m.bumpScale<.005));assert([...materials].some(m=>m.transparent&&m.clearcoat===1));
 pass('Detailed cabin repeats padded leather, seams, rounded windows and seat backs with efficient instances');
 const p=FrontierAirport.geometry(T,true,null);const {eye,look,fov}=cabin.camera(T,1);
 const nd=eye.clone().sub(look).normalize();const screen=new T.Vector3(-.58,4.61,18.178);
 const cam=new T.PerspectiveCamera(fov,1.8,.3,5000);cam.position.copy(eye);cam.lookAt(look);cam.updateMatrixWorld(true);const projected=screen.clone().project(cam);
 console.log('  cockpit screen NDC',projected.toArray());assert(Math.abs(projected.x)<.9&&Math.abs(projected.y)<.9);assert(projected.z<1);
 // Ray-test the actual dashboard: no glare-shield or facade can hide the screen center.
 cabin.root.visible=true;cabin.deck.visible=true;cabin.root.updateMatrixWorld(true);
 const dir=screen.clone().sub(eye),ray=new T.Raycaster(eye,dir.clone().normalize(),.01,dir.length()+.03);
 const hit=ray.intersectObject(cabin.deck,true)[0];assert(hit,'cockpit screen visible to ray');assert(Math.abs(hit.distance-dir.length())<.025,'screen is occluded by cockpit geometry');
 pass('Pilot viewpoint frames the instrument face, and direct rays reach its displays without obstruction');
 assert(cabin.seats.every(s=>s.userData.airlineSeat));pass('All cabin passengers use the seat-specific posture, not camp pose');
 console.log(n+' airline seating and premium cabin checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
