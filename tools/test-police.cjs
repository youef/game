const assert=require('node:assert/strict');require('../assets/vehicle-police.js');require('../assets/road-traffic.js');
const rd=Array.from({length:101},(_,i)=>({x:0,z:i*3,s:i*3}));rd.kind='urban';rd.len=300;const roads=[rd,rd,rd,rd,rd,rd,rd],player={x:5,z:0,car:null};
const pointAt=(r,s)=>({x:0,z:Math.max(0,Math.min(r.len,s))});const g=()=>({userData:{qafarPatrol:true},traverse(){},position:{y:0}});
const notices=[];const p=FrontierPolice.controller({T:{},roads,pose:FrontierRoadTraffic.pose,pointAt,player,clear:()=>true,notify:s=>notices.push(s),spawn:(proto,x,z,th,ai,id)=>({g:g(),x,z,th,ai,worldId:id})});
p.populate({});assert.equal(p.units.length,3);p.populate({});assert.equal(p.units.length,3);
const v=p.units[0];player.x=v.x;player.z=v.z+35;player.car={x:player.x,z:player.z,qafarDrift:1};
for(let i=0;i<30;i++)p.tick(.1);assert.equal(p.audioState.active,true);assert.equal(p.audioState.vehicles.length,1);assert.equal(p.units.filter(v=>v.ai.v===21).length,1);
assert.equal(notices.length,1);assert.equal(p.audioState.vehicles[0].modelId,'corolla');
player.car.qafarDrift=0;for(let i=0;i<70;i++)p.tick(.1);assert.equal(p.audioState.active,false);assert(p.units.every(v=>v.ai.v===12));console.log('Patrol bounds, single pursuing unit, drift activation, audio state and cooling all passed.');
