const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');
require('../vendor/GLTFLoader.js');global.createImageBitmap=async()=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/residents.js');require('../assets/flight-terminal.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const B=FrontierTerminal,A=FrontierAirport,scene=new T.Scene();
const pose=(m,t,dt,_a,_b,_c,_d,_e,rotate)=>{rotate('Thigh.L',Math.sin(t)*.3,0,0);rotate('Thigh.R',-Math.sin(t)*.3,0,0);return{height:0}};
const residents=createResidents(pose),sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(g,seed){for(let i=0;i<80&&!g.userData.motion;i++){residents.animate(g,1.4,seed+i*.055,0,1,0);await sleep(25)}assert(g.userData.motion,'real character did not initialize');return g.userData.actor}
(async()=>{
 const a=residents.create('man',137,{top:'thobe',shirt:'#f5eee5',headwear:'ghutra',outer:'off',scarf:'off'}),b=residents.create('man',151,{top:'long',shirt:'#26394b',bottom:'denim',headwear:'off',outer:'off',scarf:'off'});
 const ar=await ready(a,0),br=await ready(b,10);
 for(const o of [ar,br]){assert(o.getObjectByName('frontier-skin')?.isSkinnedMesh);assert(o.getObjectByName('Thigh.L')?.isBone);assert.equal(o.userData.missingItem,false)}
 assert(a.userData.clothing.top==='thobe'&&b.userData.clothing.top==='long');assert.notEqual(a.userData.clothing.shirt,b.userData.clothing.shirt);
 assert(ar.getObjectByName('frontier-top0')?.isSkinnedMesh);console.log('PASS actual explorer GLBs, articulation and two genuinely different wardrobe styles');
 const airport=A.build(T,scene,null,residents);const npc=airport.getObjectByName('Passenger 1'),arrival=airport.getObjectByName('Passenger 9');
 assert(npc&&arrival&&airport.getObjectByName('Lounge passenger 1'));assert(npc.getObjectByName('Rolling suitcase'));assert.equal(npc.userData.kind,'man');
 for(let i=0;i<210;i++)B.update(airport,.1,true,i*.1);for(let i=0;i<80&&!npc.userData.motion;i++){B.update(airport,.10,true,21+i*.10,{x:-828,y:4.26,z:-550});await sleep(15)}
 B.update(airport,.1,true,30,{x:-828,y:4.26,z:-550});assert(npc.userData.actor);assert(npc.userData.actor.getObjectByName('frontier-skin')?.isSkinnedMesh);assert(npc.userData.motion);assert(npc.getObjectByName('Rolling suitcase').children.length>=12);assert(npc.getObjectByName('Rolling suitcase').visible);
 const now=npc.position.clone();for(let i=0;i<10;i++)B.update(airport,.25,true,40+i*.25,{x:-819,y:4.26,z:-550});assert(npc.position.distanceTo(now)>1);
 // Far players release skinning resources. The scene does not keep unseen airport rigs alive.
 B.update(airport,.1,true,50,{x:0,y:4.26,z:0});assert.equal(npc.userData.actor,null);assert(!npc.visible);
 console.log('PASS actual passenger routing, suitcase and mobile-distance release');
 for(const z of [-550,-532]){for(let j=0;j<8;j++)B.update(airport,.1,true,60+j*.1,{x:-825,y:4.26,z});for(let x=-833;x<-818;x+=.25){const p={x,z};B.collide(p,.35);assert(Math.abs(x-p.x)<.01&&Math.abs(z-p.z)<.01)}}
 console.log('PASS independent departure entrance and arrival exit have open collision paths');
 const staff=airport.getObjectByName('Fictional airport civil security 1');assert(staff);
 for(let i=0;i<90&&!staff.userData.motion;i++){B.update(airport,.1,true,80+i*.1,{x:-815,y:4.26,z:-543});await sleep(20)}
 assert(staff.userData.motion&&staff.userData.actor.getObjectByName('frontier-skin')?.isSkinnedMesh);assert.equal(staff.userData.clothing.top,'long');assert.equal(staff.userData.clothing.bottom,'cargo');B.update(airport,.1,true,95,{x:-815,y:4.26,z:-543});assert(staff.userData.actor.getObjectByName('Airport staff name badge'));
 console.log('PASS fictional civil security attendants reuse the actual explorer rig and shared uniform system');
 B.suspend(airport,96);assert.equal(staff.userData.actor,null);assert(!staff.visible);B.suspend(airport,97);
 for(let i=0;i<90&&!staff.userData.motion;i++){B.update(airport,.1,true,98+i*.1,{x:-815,y:4.26,z:-543});await sleep(20)}
 assert(staff.userData.motion&&staff.userData.actor.getObjectByName('frontier-skin')?.isSkinnedMesh);B.update(airport,.1,true,110,{x:-815,y:4.26,z:-543});let badges=0;staff.userData.actor.traverse(o=>{if(o.name==='Airport staff name badge')badges++});assert.equal(badges,1);
 console.log('PASS actual terminal actor release and reentry reload without duplicate accessory');

 const interior=FrontierFlightInterior.create(T,scene,null,residents);assert(interior.seats.length>=4);assert(interior.seats.every(p=>p.userData.sit));console.log('PASS actual character rigs allocated for seated cabin passengers');
 const w=fs.readFileSync(path.join(root,'world.html'),'utf8'),flight=fs.readFileSync(path.join(root,'assets/airport.js'),'utf8');
 assert(w.includes('مطار عرعر الدولي'));assert(w.includes('Arar International Airport'));assert(w.includes('walkInput:()=>({x:J.x,y:J.y})'));assert(flight.includes('boarding-active'));assert(flight.includes('takePilotSeat'));assert(flight.includes('walkZ>=16.2'));console.log('PASS game entry point includes renamed airport, actual residents and walk-to-captain mode');
})().catch(e=>{console.error(e);process.exitCode=1});
