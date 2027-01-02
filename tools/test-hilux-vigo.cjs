const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');
require('../assets/vehicle-wheel-motion.js');require('../assets/vehicle-gulf-stripes.js');require('../assets/vehicle-garage.js');const transport=require('../assets/pickup-transport.js');
const id='gulf-hilux-vigo',F=FrontierWheelMotion,G=FrontierVehicleGarage,Stripe=FrontierGulfStripes;
async function parse(file){const b=fs.readFileSync(file);return await new Promise((ok,fail)=>new T.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail))}
function center(scene){const box=new T.Box3().setFromObject(scene),c=box.getCenter(new T.Vector3()),root=new T.Group(),inner=new T.Group();scene.position.set(-c.x,-box.min.y,-c.z);inner.add(scene);root.add(inner);root.updateMatrixWorld(true);return root}
(async()=>{
 assert(G.catalog().has(id)&&G.catalog().has('hilux'));assert(Stripe.supports(id));assert.equal(Object.keys(Stripe.kits).length,8);assert(transport.beds[id]);
 for(const tier of ['models','models-mobile']){
  const data=await parse(path.resolve(__dirname,'../assets')+'/'+tier+'/'+id+'.glb'),root=center(data.scene);
  const info=F.prepare(T,root,id),wheels=F.rig(root);assert.equal(info.wheels,4);assert.equal(wheels.length,4);assert.equal(wheels.filter(w=>w.front).length,2);
  F.step(root,1.3,.34,.12);assert(wheels.every(w=>Math.abs(w.roll.rotation.x)>.1));assert(wheels.filter(w=>w.front).every(w=>Math.abs(w.pivot.rotation.y)>.1));
  root.updateMatrixWorld(true);const bed=transport.beds[id];for(let z=bed.rear+.18;z<=bed.front-.15;z+=.3){for(const x of [-.38,0,.38]){const ray=new T.Raycaster(new T.Vector3(x,3,z),new T.Vector3(0,-1,0));const hit=ray.intersectObject(root,true)[0];assert(hit&&hit.point.y>.48&&hit.point.y<.62,JSON.stringify(hit?.point));}}
  for(const stripeStyle of Object.keys(Stripe.kits)){
   const p=G.apply(T,root,id,{color:'#e3d7b6',finish:'metallic',tint:60,front:5,rear:-7,stripeStyle});assert.equal(p.stripeStyle,stripeStyle);assert.equal(p.tint,60);assert.equal(p.front,5);let painted=0,windows=0;
   root.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material)){if(m.name==='paint_body'){assert(m.color.getHexString()===new T.Color('#e3d7b6').convertSRGBToLinear().getHexString());const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};m.onBeforeCompile(s);assert(s.uniforms.gsFit&&s.uniforms.gsMask);assert(s.fragmentShader.includes('gsCoverage'));painted++}if(m.name==='glass'){assert(m.color.r<.04,'glass tint');windows++}}});
   assert(painted>0&&windows>0,'exact material tuning');
  }
  const bounds=new T.Box3().setFromObject(root).getSize(new T.Vector3());
  assert(bounds.z>5&&bounds.z<5.5&&bounds.x>1.9&&bounds.x<2.3);
  console.log('PASS',tier,'four tires, two steering pivots, 8 actual stripe shaders, paint+tint+height, real bed raycasts',bounds.toArray());
 }
 const store=new Map();global.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
 require('../assets/free-models.js');require('../assets/city-services.js');
 const scene=new T.Scene(),S={x:0,z:0,y:0,yaw:0,fa:0,car:null},VEH=[],msg=[];
 const mkVeh=(proto,x,z,th)=>{const g=proto.clone(true);scene.add(g);const v={g,x,z,th,vx:0,vz:0,modelId:proto.userData.worldModelId};VEH.push(v);return v};
 const api={THREE:T,scene,CITY:{},PS:[0,0],S,VEH,OB:[],player:new T.Group(),gmcP:new T.Group(),nisP:new T.Group(),mkVeh,enterCar:v=>{S.car=v},exitCar:()=>{S.car=null},isW:()=>false,hAt:()=>0,surfaceAt:()=>0,resolve:()=>{},resolveV:()=>{},msg:t=>msg.push(t),menuCard:()=>{},mapLimit:1280,closeMenu:()=>{},isAboard:()=>false,removeVehicle:v=>{scene.remove(v.g);VEH.splice(VEH.indexOf(v),1)}};
 const city=createCityServices(api);const reg=await parse(path.resolve(__dirname,'../assets/models-mobile')+'/'+id+'.glb'),proto=center(reg.scene);proto.userData.worldModelId=id;F.prepare(T,proto,id);city.registerVehicle(id,'Toyota Hilux Vigo 2009',proto);
 const profiles=G.createStorage(localStorage);profiles.save(id,{color:'#eeeeee',stripeStyle:'blade2015',tint:55,front:4,rear:3});assert(city.summon(id));assert.equal(S.car.modelId,id);assert.equal(S.car.garageProfile.stripeStyle,'blade2015');assert.equal(F.rig(S.car.g).length,4);assert.equal(VEH.length,1);assert(Math.hypot(S.x,S.z)<64);assert(city.summon(id));assert.equal(VEH.length,1);
 console.log('PASS new Hilux Vigo variant, stored stripe profile, real city-services summon/replace, existing Hilux preserved');
})().catch(e=>{console.error(e);process.exit(1)})
