const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;const root=path.resolve(__dirname,'..'),T=require('../vendor/three.min.js');
require('../assets/vehicle-gulf-stripes.js');require('../assets/vehicle-garage.js');require('../assets/city-services.js');
const G=FrontierVehicleGarage,S=FrontierGulfStripes,mem=new Map();global.localStorage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
const store=G.createStorage(localStorage);assert.equal(G.catalog().size,13);assert(S.supports('hilux')&&S.supports('gulf-pickup')&&S.supports('gulf-hilux-vigo')&&!S.supports('caprice')&&!S.supports('corolla'));
for(const id of ['hilux','gulf-pickup','gulf-hilux-vigo'])for(const style of Object.keys(S.kits)){store.save(id,{stripeStyle:style,stripeColor:'#c32124',stripeAccent:'#f4ad42'});assert.equal(store.get(id).stripeStyle,style)}
store.save('corolla',{stripeStyle:'classic2000'});assert.equal(store.get('corolla').stripeStyle,'');assert.equal(G.sanitize({stripeStyle:'__proto__'},'hilux').stripeStyle,'');
function prototype(id,name){const car=new T.Group(),m=new T.MeshStandardMaterial({color:0xf5f5f5});m.name=name;const mesh=new T.Mesh(new T.BoxGeometry(1.5,1.0,4.5),m);mesh.name='Body';mesh.position.y=.8;car.add(mesh);car.userData.worldModelId=id;
 for(const z of [-1.5,1.5])for(const x of [-.75,.75]){const o=new T.Group();o.position.set(x,.35,z);o.userData.frontierWheel={front:z>0,radius:.35};car.add(o)}return car}
for(const [id,name] of [['hilux','Material_126'],['gulf-pickup','paint_body'],['gulf-hilux-vigo','paint_body']]){
 const car=prototype(id,name),mesh=car.children[0],m=mesh.material,pivots=car.children.slice(1);G.apply(T,car,id,{stripeStyle:'classic2000',front:10,rear:-5});
 assert.notEqual(mesh.material,m);const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};mesh.material.onBeforeCompile(shader);
 assert(shader.vertexShader.includes('gsPos=(gsLocal'));assert(shader.fragmentShader.includes('gsCoverage'));assert(shader.uniforms.gsStyle.value===2);assert(shader.fragmentShader.indexOf('gsCoverage')>shader.fragmentShader.indexOf('#include <color_fragment>'));assert(pivots.every(o=>o.parent===car));const count=car.children.length;G.apply(T,car,id,{stripeStyle:'modern'});assert.equal(car.children.length,count);G.apply(T,car,id,{});assert.equal(mesh.material,m)
}
store.save('hilux',{stripeStyle:'classic2000',stripeColor:'#a82d30',stripeAccent:'#dda84e'});
const state={x:0,y:0,z:0,fa:0,yaw:0,car:null},VEH=[];
const proto=prototype('hilux','Material_126');
const service=createCityServices({THREE:T,S:state,VEH,gmcP:new T.Group(),nisP:new T.Group(),trailBike:null,mapLimit:1274,isW:()=>false,surfaceAt:()=>0,resolve(){},resolveV(){},canSummon:()=>true,isAboard:()=>false,exitCar(){state.car=null},enterCar(v){state.car=v},mkVeh(p,x,z,th){const v={g:p.clone(true),x,z,th,modelId:p.userData.worldModelId};VEH.push(v);return v},removeVehicle(){},msg(){},closeMenu(){}});
service.registerVehicle('hilux','Hilux',proto);assert(service.summon('hilux'));assert.equal(state.car.garageProfile.stripeStyle,'classic2000');let applied=false;state.car.g.traverse(o=>{if(o.isMesh&&o.material.customProgramCacheKey().includes('gulf-stripe'))applied=true});assert(applied);
const world=fs.readFileSync(path.join(root,'world.html'),'utf8'),css=fs.readFileSync(path.join(root,'assets/vehicle-garage.css'),'utf8');assert(world.includes('vehicle-gulf-stripes.js?v=layeredstripe2'));assert(world.includes('garage:v?.garageProfile'));assert(world.includes('vehicle:(kind,paint,garage)'));assert(css.includes('.vg-studio.vg-edit .vg-rail,.vg-studio.vg-edit .vg-rail-title{display:none!important}'));
const crypto=require('node:crypto'),masks=new Set();
assert.equal(Object.keys(S.kits).length,8);
for(const id of ['heritage90','classic2000','touring2010','modern'])assert(Object.hasOwn(S.kits,id),'old saved preset retained');
for(const [id,kit] of Object.entries(S.kits)){const bytes=S.maskBytes(id),roles=new Set();let pixels=0;for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]){pixels++;roles.add([bytes[i],bytes[i+1],bytes[i+2]].join(','))}assert(pixels>5000&&pixels<bytes.length/4*.75,id+' proper transparent pattern');assert(kit.layers.length>=6&&roles.size>=3,id+' layered color roles');const hash=crypto.createHash('sha256').update(bytes).digest('hex');assert(!masks.has(hash));masks.add(hash);assert.equal(S.texture(T,id),S.texture(T,id),'mask shared across materials');}
assert.equal(masks.size,8);assert.equal(S.sanitize({stripeStyle:'blade2015'},'hilux').stripeStyle,'blade2015');
console.log('PASS eight distinct original, layered vector masks and backward-compatible presets');
console.log('PASS 13 profiles, stripe shaders on three supported pickup bodies, safe presets/colors, world summon appearance, no additional collision geometry, reset, unchanged sedan behavior and edit selector hidden');
