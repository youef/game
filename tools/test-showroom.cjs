const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');require('../assets/city-services.js');require('../assets/free-models.js');require('../assets/trail-bike.js');
global.createImageBitmap=async blob=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');let n=0;
function test(name,fn){fn();console.log('PASS '+name);n++}
function buffer(file){const b=fs.readFileSync(file);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
function parse(raw){return new Promise((a,b)=>new T.GLTFLoader().parse(raw,'',a,b))}
class El{
 constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.className='';this.parent=null;this.disabled=false;this._text='';this.attrs={}}
 get isConnected(){return this.root===true||!!this.parent?.isConnected}
 append(...nodes){for(const e of nodes){e.parent=this;this.children.push(e)}}
 appendChild(node){this.append(node);return node}
 setAttribute(k,v){this.attrs[k]=v}
 set innerHTML(v){this.children=[];this._text=v}
 get textContent(){return this._text+this.children.map(v=>v.textContent).join('')}
 set textContent(v){this._text=String(v)}
 querySelector(q){for(const c of this.children){if(q.startsWith('.')&&c.className.split(' ').includes(q.slice(1)))return c;const m=q.match(/^\[data-vehicle="(.+)"\]$/);if(m&&c.dataset.vehicle===m[1])return c;const r=c.querySelector(q);if(r)return r}return null}
}
global.document={createElement:tag=>new El(tag)};global.localStorage={getItem:()=>null,setItem:()=>{}};
(async()=>{
const original=fs.readFileSync(path.join(root,'assets/toyota_corolla.glb')),packed=fs.readFileSync(path.join(root,'assets/packed/G_COROLLA.bin')),raw=zlib.gunzipSync(packed);
const gltf=await parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const proto=new T.Group();proto.userData.worldModelId='corolla';proto.add(gltf.scene);
let b=new T.Box3().setFromObject(proto),size=b.getSize(new T.Vector3()),tri=0,meshes=0,steer;
proto.traverse(o=>{if(o.isMesh){meshes++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;if(o.material.name==='stwheel')steer=new T.Box3().setFromObject(o).getCenter(new T.Vector3())}});
test('owner Corolla retained, optimized asset parses in current GLTF loader',()=>{assert.equal(original.toString('ascii',0,4),'glTF');assert(packed.length<original.length*.1);assert(tri>40000&&tri<75000);assert(meshes<=20);assert(Math.abs(size.z-4.63)<.04);assert(size.x>1.6&&size.x<2.2);assert(size.y>1.3&&size.y<1.7);assert(Math.abs(b.min.y)<.02);assert(steer&&steer.z>0);console.log('  '+tri+' triangles, '+meshes+' material batches, '+packed.length+' compressed bytes')});
const scene=new T.Scene(),VEH=[],S={x:0,y:0,z:0,fa:0,yaw:0,car:null},messages=[],summoned=[],closed=[];
const cube=()=>{const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(2,1.5,4),new T.MeshStandardMaterial()));return g};
const bike={g:createTrailBike(T),x:5,z:5},gmcP=cube(),nisP=cube();
const service=createCityServices({THREE:T,scene,CITY:{},PS:[0,0],S,VEH,OB:[],player:new T.Group(),gmcP,nisP,trailBike:bike,mapLimit:1280,isW:()=>false,hAt:()=>0,surfaceAt:()=>0,resolve(){},resolveV(){},isAboard:()=>false,leaveBoat(){},exitCar(){S.car=null},enterCar(v){S.car=v},mkVeh(p,x,z,th){const v={g:p.clone(true),x,z,th,modelId:p.userData.worldModelId};VEH.push(v);summoned.push(p);return v},removeVehicle(v){VEH.splice(VEH.indexOf(v),1)},closeMenu:()=>closed.push(true),msg:t=>messages.push(t),menuCard:()=>new El('button'),refreshMenu(){}});
const body=new El();body.root=true;service.render('garage',body);const ids=['gmc','nissan','corolla','hilux','blazer','corvette','porsche','kodiak','caprice','gulf-pickup','gulf-suv','trail-bike'];
test('all twelve real preview cards render with model names and pending state',()=>{
 const gal=body.querySelector('.garage-gallery');assert(gal&&gal.children.length===ids.length);
 for(const id of ids){const card=gal.querySelector('[data-vehicle="'+id+'"]');assert(card);assert(card.querySelector('.garage-name').textContent);assert(card.querySelector('.garage-model').textContent);const img=card.querySelector('.garage-image').children[0];assert(img.src.includes(id+'.webp'));const data=fs.readFileSync(path.join(root,'assets/showroom',id+'.webp'));assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP')}
 const corolla=gal.querySelector('[data-vehicle="corolla"]');assert(corolla.disabled);assert(corolla.textContent.includes('تويوتا كورولا'));assert(corolla.textContent.includes('Toyota Corolla'));assert(gal.querySelector('[data-vehicle="gmc"]').disabled===false);
});
test('loading vehicle cannot be summoned before ready; registering enables the card',()=>{const card=body.querySelector('[data-vehicle="corolla"]');card.onclick();assert.equal(summoned.length,0);service.registerVehicle('corolla','تويوتا كورولا',proto);assert(!card.disabled);assert(card.querySelector('.garage-status').textContent.includes('جاهزة'));card.onclick();assert.equal(summoned.length,1);assert.equal(summoned[0],proto);assert.equal(S.car.modelId,'corolla');assert.equal(closed.length,1);assert(messages.at(-1).includes('كورولا'))});
test('paint applies to original Corolla body and doors without recoloring wheels or windows',()=>{const car=S.car;const cols=new Map();car.g.traverse(o=>{if(o.isMesh&&o.material.color)cols.set(o.material.name,o.material.color.getHex())});service.paintVehicle(car,'ocean');let bodyPaint=0,doorPaint=0;car.g.traverse(o=>{if(!o.isMesh||!o.material.color)return;const name=o.material.name;if(name==='body'){assert.equal(o.material.color.getHex(),0x1674a4);bodyPaint++}if(name==='door'){assert.equal(o.material.color.getHex(),0x1674a4);doorPaint++}if(/glass|gum|black/i.test(name))assert.equal(o.material.color.getHex(),cols.get(name))});assert(bodyPaint&&doorPaint);service.paintVehicle(car,'sand');car.g.traverse(o=>{if(o.isMesh&&o.material.color)assert.equal(o.material.color.getHex(),cols.get(o.material.name))})});
test('failed model stays unavailable without breaking other gallery cards',()=>{service.markVehicleFailed('porsche');assert(body.querySelector('[data-vehicle="porsche"]').disabled);assert(body.querySelector('[data-vehicle="porsche"]').textContent.includes('تعذّر'));assert(!body.querySelector('[data-vehicle="corolla"]').disabled)});
require('../assets/driver-fit.js');
test('existing driver/passenger fitting works in optimized Corolla cabin',()=>{const actor=new T.Group();const m=new T.Mesh(new T.BoxGeometry(.5,1.18,.64),new T.MeshStandardMaterial());m.position.y=.59;actor.add(m);const fit=measureDriverFit(T,actor,{g:proto});assert(Object.values(fit).every(Number.isFinite));assert(fit.scale>.35&&fit.scale<=1);assert(Math.abs(fit.x)<size.x*.5&&Math.abs(fit.passengerX)<size.x*.5);assert(fit.y>=0&&fit.y<1);assert(Math.abs(fit.z)<size.z*.4)});
const hiluxURL='./assets/hilux-2014.glb?v=hilux20';
const hilux=await parse(buffer(path.join(root,'assets/hilux-2014.glb')));
const hb=new T.Box3().setFromObject(hilux.scene),hs=hb.getSize(new T.Vector3());
let ht=0,htextures=0;hilux.scene.traverse(o=>{if(o.isMesh){ht+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;if(o.material.map)htextures++}});
test('Hilux GLB loads, is grounded and scaled, and retains original textures and geometry',()=>{assert(Math.abs(hs.z-5.26)<.03);assert(hs.x>1.7&&hs.x<2);assert(hs.y>1.5&&hs.y<1.8);assert(Math.abs(hb.min.y)<.02);assert(ht>6000&&ht<8000);assert(htextures>0);console.log('  Hilux dimensions',hs.toArray(),'triangles',ht,'textured meshes',htextures)});
const entries=[],failures=[];await installFreeModels({THREE:T,loadPackedCorolla:async()=>({scene:gltf.scene.clone(true)}),loadGLBFile:async url=>url===hiluxURL?{scene:hilux.scene.clone(true)}:{scene:cube()},roads:[],roadWidth:()=>6,decorClear:()=>true,nearSite:()=>false,isW:()=>false,hAt:()=>0,OB:[],mkVeh(){throw Error('No parking expected')},VEH:[],PS:[0,0],HALF:1280,registerVehicle:(id,label,p)=>entries.push({id,label,p}),markVehicleFailed:id=>failures.push(id)});
test('Corolla registers even without available parking, with correct multiplayer identity',()=>{assert.equal(entries[0].id,'corolla');assert(entries.some(v=>v.id==='corolla'&&v.p.userData.worldModelId==='corolla'));assert.equal(failures.length,0);assert.equal(entries.length,9);const w=fs.readFileSync(path.join(root,'world.html'),'utf8');assert(w.includes("loadGLB('packed:G_COROLLA.bin')"));assert(w.includes("vehicleIds:['gmc','nissan','corolla'"));assert(w.includes('worldVehicleModels.set(id,proto)'));assert(w.includes('garage.css?v=hilux20'));assert(w.includes("activeTab==='garage'"))});
test('Hilux registered as a distinct multiplayer vehicle and can be summoned from its card',()=>{const h=entries.find(v=>v.id==='hilux');assert(h);assert.equal(h.p.userData.worldModelId,'hilux');const card=body.querySelector('[data-vehicle="hilux"]');assert(card.disabled);service.registerVehicle(h.id,h.label,h.p);assert(!card.disabled);card.onclick();assert.equal(S.car.modelId,'hilux');assert(messages.at(-1).includes('هايلكس'));service.paintVehicle(S.car,'ocean');assert.equal(S.car.paintId,'sand');const actor=new T.Group();const m=new T.Mesh(new T.BoxGeometry(.5,1.18,.64),new T.MeshStandardMaterial());m.position.y=.59;actor.add(m);const fit=measureDriverFit(T,actor,{g:h.p});assert(Object.values(fit).every(Number.isFinite));assert(fit.scale>.35&&fit.scale<=1);assert(fit.z>0&&fit.z<hs.z*.5);const w=fs.readFileSync(path.join(root,'world.html'),'utf8');assert(w.includes("vehicleIds:['gmc','nissan','corolla','hilux'"));assert(fs.readFileSync(path.join(root,'assets/HILUX-CREDITS.md'),'utf8').includes('sebodeweb'))});
console.log(n+' showroom and vehicle checks passed');
})().catch(e=>{console.error(e);process.exitCode=1})
