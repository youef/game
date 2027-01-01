const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..'),T=require(path.join(root,'vendor','three.min.js'));
global.window=global;global.THREE=T;global.self=global;
vm.runInThisContext(fs.readFileSync(path.join(root,'assets/vehicle-garage.js'),'utf8'));
vm.runInThisContext(fs.readFileSync(path.join(root,'assets/vehicle-wheel-motion.js'),'utf8'));
const G=global.FrontierVehicleGarage;
const storage=new Map(),S=G.createStorage({getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)});
for(const id of G.ids){S.save(id,{color:'#CF1230',finish:'metallic',tint:900,front:999,rear:-999,frontText:'<abc>\u202eمرحبا',rearText:'rear',sideText:'side'});assert.equal(S.get(id).color,'#cf1230');assert.equal(S.get(id).tint,id==='trail-bike'?0:80);assert.equal(S.get(id).front,id==='trail-bike'?0:15)}
assert.equal(S.get('gmc').frontText,'abcمرحبا');S.save('gmc',{color:'#222222'});assert.equal(S.get('hilux').color,'#cf1230');
const S2=G.createStorage({getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)});assert.equal(S2.get('gmc').color,'#222222');
const sample={gmc:'fontbody_17',nissan:'Ddsen',corolla:'body',hilux:'Material_126',blazer:'CarPaint',corvette:'Body_Color',porsche:'paint',kodiak:'chevrolet_kodiak_c70_cab_mat',caprice:'carpaint'};
for(const id of Object.keys(sample)){
 const proto=new T.Group(),body=new T.Mesh(new T.BoxGeometry(1.6,.8,3),new T.MeshStandardMaterial({color:0xaabbcc}));body.name=id==='nissan'?'Car_Body_Ddsen_0':'Body';body.material.name=sample[id];const original=body.material;body.position.y=1;proto.add(body);
 const glass=new T.Mesh(new T.BoxGeometry(1,.5,1),new T.MeshStandardMaterial({color:0x888888,transparent:true,opacity:.5}));glass.material.name='glass';glass.position.y=1.5;proto.add(glass);
 for(const z of [-1.5,1.5])for(const x of [-.8,.8]){const pivot=new T.Group();pivot.name='FrontierWheelPivot '+proto.children.length;pivot.position.set(x,.4,z);pivot.userData.frontierWheel={front:z>0,radius:.4};const spin=new T.Group();spin.name='FrontierWheelRoll 0';pivot.add(spin);proto.add(pivot)}
 const before=proto.children.filter(o=>o.userData.frontierWheel).map(o=>o.position.clone());
 const a=G.apply(T,proto,id,{color:'#ff1122',finish:'matte',front:15,rear:-12,tint:80});assert(a);assert.notEqual(body.material,original,id);assert.equal(body.material.roughness,.79,id);assert(glass.material.opacity>.5,id);
 const chassis=proto.getObjectByName('Garage cosmetic chassis');assert(chassis.rotation.x<0,id);
 const pivots=proto.children.filter(o=>o.userData.frontierWheel);assert(pivots.every((o,i)=>o.position.equals(before[i])),id);
 const spin=pivots[0].children[0];global.FrontierWheelMotion.motion(proto,0,2,0,0,.1);assert.notEqual(spin.rotation.x,0,id);
 G.apply(T,proto,id,{});assert.equal(body.material,original,id);assert(Math.abs(chassis.rotation.x)<1e-9,id);
 if(id==='hilux'||id==='kodiak'||id==='nissan'){G.apply(T,proto,id,{color:'#ff1122'});const shader={uniforms:{},fragmentShader:'#include <map_fragment>'};body.material.onBeforeCompile(shader);assert(shader.fragmentShader.includes('garagePaint'));assert(shader.uniforms.garageAmount.value===1)}
}
console.log('Garage tests passed: 10 profiles, per-model finish/tint, independent height, immutable original materials, wheel rotation, shader mask, reset');
