const assert=require('node:assert/strict');
global.window=global;const T=global.THREE=require('../vendor/three.min.js');
require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,I=FrontierFlightInterior,B=FrontierTerminal;
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const doc2={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
const scene=new T.Scene(),aircraft=A.geometry(T,true,null),inside=I.create(T,scene,doc2,null),state=A.gateFresh();
state.speed=22;state.taxi=true;state.throttle=.8;
for(let i=0;i<20;i++)A.animatePlaneVisual(aircraft,state,.05,i*50);
assert(aircraft.getObjectByName('Animated ground wheels 0').rotation.x!==0);
assert(aircraft.getObjectByName('Animated turbofan 1').rotation.z!==0);
assert(aircraft.getObjectByName('Turbofan motion shimmer 1').material.opacity>0);
state.grounded=false;state.gear=false;state.speed=65;
for(let i=0;i<44;i++)A.animatePlaneVisual(aircraft,state,.05,1100+i*50);
assert.equal(aircraft.getObjectByName('landing-gear').visible,false);
assert.notEqual(aircraft.getObjectByName('Animated wing -1').rotation.z,-.035);
for(const t of [0,1,3,6,10,11])for(const stage of ['departure','flight']){const f=A.flightFilmShot(t,stage);assert(f.eye.concat(f.look,f.fov).every(Number.isFinite));assert(f.label.length>4)}
console.log('PASS live-model rotary engines, cosmetic wing motion, moving wheels, gear visual and cinematic camera paths');

inside.setExperience({weatherLight:.15,reading:true,recline:true,tray:true,screen:'weather',weather:'ثلوج',destination:'مطار الواحة',service:'وجبة',serviceKind:'sandwich'});
for(let i=0;i<30;i++)inside.apply(aircraft,9,state,i*100,false,null,[],'passenger');
assert(inside.cabin.getObjectByName('Reclining passenger seat 14A').rotation.x<-.24);
assert(inside.cabin.getObjectByName('Folding passenger seat tray').rotation.x<.10);
assert.equal(inside.cabin.getObjectByName('Delivered game meal').visible,true);
assert.equal(inside.cabin.getObjectByName('Delivered passenger refreshments').visible,false);
assert(inside.deck.getObjectByName('Arcade cockpit setting cockpit-light').material.emissiveIntensity>.5);
assert.equal(inside.telemetry.speed,234);
inside.setExperience({serviceKind:'juice',screen:'service'});
inside.apply(aircraft,9,state,4000,false,null,[],'passenger');
assert.equal(inside.cabin.getObjectByName('Delivered passenger refreshments').visible,true);
inside.root.updateMatrixWorld(true);const switchMesh=inside.deck.getObjectByName('Arcade cockpit setting cockpit-light'),p=switchMesh.getWorldPosition(new T.Vector3());
assert.equal(inside.controlHit(new T.Raycaster(p.clone().add(new T.Vector3(0,.25,0)),new T.Vector3(0,-1,0),0,.5)),'cockpit-light');
for(let v=0;v<I.modes.length;v++){const f=inside.camera(T,v);assert(f.eye.toArray().concat(f.look.toArray()).every(Number.isFinite));inside.apply(aircraft,v,state,5000+v*100);assert.equal(inside.root.visible,I.isInteriorView(v))}
console.log('PASS physical recline/tray, actual meal and drink meshes, weather/seat screen, night console, 3D hit-test and every camera interior/exterior visibility');

// The same app entry point used by actual world.html. DOM shim only supplies UI elements and canvas.
const ids=new Map(),buttons=new Map(),classes=new Set(),listeners={},spoken=[];let now=0;
Object.defineProperty(global,'performance',{value:{now:()=>now},configurable:true});
global.frontierPlaying=true;global.addEventListener=(k,fn)=>(listeners[k]=fn);
global.speechSynthesis={cancel(){},speak(u){spoken.push([u.lang,u.text])}};
global.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
function el(tag='div'){const children=[],groups=new Map(),obj={tag,children,dataset:{},style:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(){}},hidden:false,disabled:false,append(o){children.push(o);if(o.dataset?.flight)buttons.set(o.dataset.flight,o)},addEventListener(){},setAttribute(){},querySelector(sel){if(!groups.has(sel))groups.set(sel,el());return groups.get(sel)},click(){this.onclick?.()},getContext:()=>ctx};
 Object.defineProperty(obj,'id',{get(){return this._id},set(v){this._id=v;ids.set(v,this)}});
 Object.defineProperty(obj,'innerHTML',{set(s){for(const m of s.matchAll(/id="([^"]+)"/g)){const o=el();o.id=m[1]}},get(){return ''}});return obj}
const body=el('body'),canvas=el('canvas');canvas.id='cv';global.document={createElement:el,body,getElementById:k=>ids.get(k),addEventListener(){},hidden:false};
const S={x:-814,y:4.26,z:-565},player=new T.Group(),cam=new T.PerspectiveCamera(58,1.8,.1,3000),wallet={coins:22},msgs=[];let photos=0;
const flight=A.create({T,scene:new T.Scene(),S,player,cam,ground:(x,z)=>A.surface(x,z),clear(){},msg:t=>msgs.push(t),ready:()=>true,icon:()=>'<svg/>',foodBalance:()=>wallet.coins,buyFood:id=>B.buyShopItem(wallet,id),refreshment:()=>true,photo:()=>{assert(!flight.modal,'close drawer before photo');photos++},weather:()=>({light:.2,snow:.7})});
function tick(ms=50){now+=ms;flight.update(.05);if(flight.active)flight.camera(.05)}
tick();ids.get('airportBoard').click();S.x=-809;S.z=-569;tick();ids.get('airportBoard').click();S.x=B.gate.doorX-1;S.z=B.gate.doorZ;S.y=7.56;tick();ids.get('airportBoard').click();assert(flight.chooseRole('passenger'));
tick(10000);assert(spoken.some(q=>q[1].includes('حياكم')));buttons.get('skip').click();tick();assert(flight.filming);assert.equal(flight.interiorView,false);assert(flight.state.taxi);buttons.get('film-skip').click();assert(!flight.filming);
buttons.get('comfort').click();assert(flight.modal);assert(!ids.get('flightComfort').hidden);
const option=(parent,id)=>ids.get(parent).children.find(b=>String(b.dataset.option)===String(id));
assert(option('flightCameraGrid',1).hidden);assert(!option('flightCameraGrid',9).hidden);
option('flightComfortGrid','recline').click();option('flightComfortGrid','reading').click();option('flightComfortGrid','tray').click();assert.equal(flight.view,9);assert(flight.preferences.recline&&flight.preferences.reading&&flight.preferences.tray);
option('flightComfortGrid','screen').click();assert.equal(flight.preferences.screen,'weather');
option('flightMealGrid','sandwich').click();assert.equal(wallet.coins,0);assert.equal(wallet.airportFood.sandwich,1);assert(ids.get('flightComfortReceipt').textContent.includes('أضيف'));
option('flightMealGrid','juice').click();assert.equal(wallet.airportFood.juice,undefined);
ids.get('flightComfortClose').click();assert(!flight.modal);
for(let i=0;i<24;i++)tick(50);assert.equal(flight.interiors.cabin.getObjectByName('Delivered game meal').visible,true);
buttons.get('comfort').click();option('flightCameraGrid',7).click();tick();assert.equal(flight.view,7);assert(!flight.interiorView);assert.equal(flight.plane.getObjectByName('Fuselage with real boarding opening').visible,true);
buttons.get('comfort').click();option('flightComfortGrid','film').click();assert(flight.filming);tick();assert.equal(flight.interiorView,false);buttons.get('film-skip').click();
buttons.get('comfort').click();option('flightCameraGrid',6).click();tick();assert(flight.interiorView);assert.equal(flight.plane.getObjectByName('Fuselage with real boarding opening').visible,false);
buttons.get('comfort').click();option('flightCameraGrid','photo').click();assert.equal(photos,1);assert(!flight.modal);assert(flight.active);
assert(flight.interiors.experience.weather==='ثلوج');assert(spoken.some(q=>q[0]==='ar-SA'));
console.log('PASS actual game entry: premium drawer, passenger role camera filtering, film/skip, physical seat controls, live weather, in-game food debit/inventory, speech, and camera transitions');
