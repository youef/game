const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),T=require('../vendor/three.min.js');global.window=global;require('../assets/vehicle-garage.js');
const G=FrontierVehicleGarage,read=p=>fs.readFileSync(path.join(root,p),'utf8');
const src=read('assets/vehicle-garage.js'),preview=read('assets/vehicle-garage-preview.js'),html=read('world.html');
assert(G.catalog().size===10);assert(src.includes('vg-car-card')&&!src.includes("put(carbar,'select'"));assert(src.includes("controls.hidden=true;wrap.classList.add('vg-browse')"));assert(src.includes("if(pregame){preview?.dispose();(api.launch||api.close)?.()}else if(!summon?.(id))"));assert(src.includes("api.close"));
assert(preview.includes("G_TRUCK.bin")&&preview.includes("chevrolet_caprice_2013.glb")&&preview.includes("createTrailBike(T)")&&preview.includes("FrontierWheelMotion?.prepare"));
assert(preview.includes('new AbortController()')&&preview.includes('renderer.forceContextLoss')&&preview.includes('new MutationObserver'));
assert(html.includes('vehicle-garage-preview.js?v=workshop3')&&html.includes("gameMenu.classList.toggle('tuning-open',activeTab==='tuning')"));
// Actual Three r128 compatibility: repeatedly edit decals, then clean them on reset.
global.document={createElement(){return {width:0,height:0,getContext(){return {strokeText(){},fillText(){}}}}}};
const rootCar=new T.Group(),body=new T.Mesh(new T.BoxGeometry(1.6,.8,3),new T.MeshLambertMaterial({color:0xaaaaaa}));body.material.name='carpaint';body.position.y=.65;rootCar.add(body);
const glass=new T.Mesh(new T.BoxGeometry(1.4,.5,1.2),new T.MeshStandardMaterial({color:0x779999,transparent:true,opacity:.5}));glass.material.name='windowglass';glass.position.y=1.25;rootCar.add(glass);
for(const z of [-1.3,1.3])for(const x of [-.7,.7]){const wheel=new T.Group();wheel.position.set(x,.3,z);wheel.userData.frontierWheel={front:z>0,radius:.3};rootCar.add(wheel)}
G.apply(T,rootCar,'caprice',{frontText:'ONE',sideText:'SIDE',color:'#bc2233',finish:'matte'});assert(body.material.isMeshStandardMaterial);assert.equal(body.material.roughness,.79);
let decals=0;rootCar.traverse(o=>{if(o.userData.garageDecal)decals++});assert(decals>0);
G.apply(T,rootCar,'caprice',{frontText:'TWO',rearText:'REAR',color:'#334455',finish:'metallic'});assert.equal(body.material.roughness,.29);
G.apply(T,rootCar,'caprice',{});decals=0;rootCar.traverse(o=>{if(o.userData.garageDecal)decals++});assert.equal(decals,0);assert(body.material.isMeshLambertMaterial);
console.log('PASS no-dropdown studio, exact model paths, safe preview lifecycle, repeated decal cleanup, Lambert-to-PBR cosmetic finish and factory restore');
