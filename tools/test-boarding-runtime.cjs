const assert=require('node:assert/strict');global.window=global;const T=global.THREE=require('../vendor/three.min.js');
require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const ids=new Map(),buttons=new Map(),classes=new Set(),listeners={};let now=0;Object.defineProperty(global,'performance',{value:{now:()=>now},configurable:true});
global.frontierPlaying=true;global.addEventListener=(k,fn)=>(listeners[k]=fn);
const ctx=new Proxy({}, {get:(o,k)=>o[k]??(k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}),set:(o,k,v)=>(o[k]=v,true)});
function el(tag='div'){const children=[],groups=new Map(),obj={tag,children,dataset:{},style:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle(){}},hidden:false,disabled:false,append(o){children.push(o);if(o.dataset?.flight)buttons.set(o.dataset.flight,o)},addEventListener(){},setAttribute(){},querySelector(sel){if(!groups.has(sel))groups.set(sel,el());return groups.get(sel)},click(){this.onclick?.()},getContext:()=>ctx};
 Object.defineProperty(obj,'id',{get(){return this._id},set(v){this._id=v;ids.set(v,this)}});
 Object.defineProperty(obj,'innerHTML',{set(s){for(const m of s.matchAll(/id="([^"]+)"/g)){const o=el();o.id=m[1]}},get(){return ''}});return obj}
const body=el('body'),canvas=el('canvas');canvas.id='cv';global.document={createElement:el,body,getElementById:k=>ids.get(k),addEventListener(){},hidden:false};
const S={x:-814,y:4.26,z:-565},scene=new T.Scene(),player=new T.Group(),cam=new T.PerspectiveCamera(58,1.8,.1,3000);let joy={x:0,y:0},msgs=[];
const flight=FrontierAirport.create({T,scene,S,player,cam,ground:(x,z)=>FrontierAirport.surface(x,z),clear(){joy={x:0,y:0}},msg:t=>msgs.push(t),ready:()=>true,icon:()=>'<svg/>',walkInput:()=>joy,cabinPeers:()=>[]});
const board=ids.get('airportBoard'),update=(advance=100)=>{now+=advance;flight.update(.05);if(flight.active)flight.camera(.05)};
update();assert(!board.hidden);assert(board.title.includes('بطاقة'));board.click();
S.x=-809;S.z=-569;S.y=4.26;update();assert(board.title.includes('تأكيد'));board.click();assert(msgs.at(-1).includes('A1'));
S.x=FrontierTerminal.gate.doorX-1;S.z=FrontierTerminal.gate.doorZ;S.y=7.56;update();assert(board.title.includes('ركوب'));board.click();
assert(flight.boarding&&!flight.walking);assert(!buttons.get('skip').hidden);
update(1000);assert(player.visible);update(14500);assert(flight.boarding&&!flight.walking&&cam.fov===68);update(16000);assert(flight.walking&&buttons.get('skip').hidden);
const before=S.z;joy={x:0,y:-1};for(let i=0;i<75;i++)update(50);assert(S.z>before+4);assert(!buttons.get('pilot').hidden);buttons.get('pilot').click();update();assert(flight.active&&!flight.boarding);assert(!buttons.get('taxi').hidden);buttons.get('taxi').click();update();assert(flight.state.taxi);assert.equal(flight.state.speed,0);assert(flight.state.doorProgress>0);for(let i=0;i<24;i++)update(50);assert.equal(flight.state.doorProgress,0);assert(flight.state.speed>0);assert.equal(flight.plane.getObjectByName('boarding-door').position.z,0);
console.log('PASS actual check-in, gate validation, 30-second cinematic, free walking, pilot seat and assisted taxi click through the game entry point');
