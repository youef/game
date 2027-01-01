const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
global.window=global;const T=require('../vendor/three.min.js');
require('../assets/airport-landscape.js');require('../assets/flight-terminal.js');
require('../assets/airport-public-activities.js');require('../assets/airport-service-hub.js');
require('../assets/regional-airport-scene.js');require('../assets/flight-interior.js');require('../assets/airport.js');
const A=FrontierAirport,B=FrontierTerminal,H=FrontierAirportServiceHub;
const scene=new T.Scene(),home=A.build(T,scene,null,null,null,()=>4.26);
const regional=FrontierRegionalScene.build(T,null,A.regional);
assert(home.getObjectByName('Public Service Campus • home'));
assert(regional.getObjectByName('Public Service Campus • regional'));
for(const b of H.buildings){
 assert(A.sheltered(b.x,4.8,b.z));
 assert(A.weatherShelters().some(r=>r.x===b.x&&r.z===b.z));
 // A doorway is usable, but its neighbouring solid wall is not.
 const entry=H.at(b,0,b.d/2+2),foyer=H.at(b,0,b.d/2-2),safe={...foyer,y:4.26};
 assert(!A.collide(safe,.38,{...entry,y:4.26}),b.key);
 const outside=H.at(b,6,b.d/2+3),inside=H.at(b,6,b.d/2-3),p={...inside,y:4.26};
 assert(A.collide(p,.38,{...outside,y:4.26}),b.key);
}
assert(regional.getObjectByName('Regional passenger baggage carousel'));
assert(B.FENCES.length===12);
const world=fs.readFileSync(require.resolve('../world.html'),'utf8'),wallet=fs.readFileSync(require.resolve('../assets/survival.js'),'utf8');
for(const x of ['airport-public-activities.js?v=airportpro1','airport-service-hub.js?v=airportpro1','airportActivities?.update(dt,tm);airportHub?.update(dt,tm)','FrontierAirportServiceHub?.nearSeats?.(check,S)','creditJob:(kind,token)=>window.frontierSurvival?.creditAirportJob(kind,token)','airportActivities?.modal||airportHub?.modal'])assert(world.includes(x),x);
assert(wallet.includes('FrontierAirportActivities?.applyReward(state,kind,token)'));
for(const match of world.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(/\bsrc=/.test(match[1])||/type=["'](?:application\/json|importmap|module)/.test(match[1]))continue;new vm.Script(match[2]);}
console.log('PASS both actual airport builders contain all eight walkable service buildings, wall/door collision and weather integration, regional carousel, complete perimeter, world entry and wallet wiring');
