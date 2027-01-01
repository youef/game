const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js');
require('../assets/road-traffic.js');
const T=global.FrontierRoadTraffic,world=fs.readFileSync(require.resolve('../world.html'),'utf8');
const routeCode=world.slice(world.indexOf('function route(...nodes)'),world.indexOf('const PS='));
const anchor=world.slice(world.indexOf('const PS='),world.indexOf('// First junction north'));
const routes=world.slice(world.indexOf('const bridges=[];'),world.indexOf('const cityOffset='));
const point=world.match(/function pointAt\(Rd,s\)\{[^\n]+\}/)[0];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const {roads,pointAt}=vm.runInNewContext(routeCode+'\n'+anchor+'\n'+routes+'\n'+point+
 '\nfor(const rd of roads){let s=0;rd.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-rd[i-1].x,p.z-rd[i-1].z);p.s=s});rd.len=s}({roads,pointAt})',
 {THREE,lerp,clamp,hAt:()=>0});
const radius=v=>v.big?1.4:1.2,offsets=v=>v.big?[1.9,-1.9]:[1.5,-1.5];
function traffic(rd,s,d,speed=0,big=false){const ai={Rd:rd,s,d,v:13,speed};return {ai,big,...T.pose(ai,pointAt)}}
const snap=vs=>T.snapshot(vs,radius,offsets);
function guide(v,vs,cruise=13){const f=snap(vs);return T.guidance(f.find(o=>o.v===v),T.pose(v.ai,pointAt),f,cruise)}
function step(v,vs,dt){const m=T.advance(v.ai.speed,guide(v,vs),dt);v.ai.s+=v.ai.d*m.travel;v.ai.speed=m.speed;Object.assign(v,T.pose(v.ai,pointAt));return m}
let checked=0;
// Use the exact game road alignments, including curves, divided roads, and both directions.
for(const rd of roads)for(const dir of [-1,1]){
 const s=rd.len*.5,at=T.pose({Rd:rd,s,d:dir},pointAt);
 assert(Number.isFinite(at.th));assert(Math.abs(Math.hypot(at.fx,at.fz)-1)<1e-9);
 const self=traffic(rd,s,dir,10),front=traffic(rd,s+dir*12,dir,0,true);
 const behind=traffic(rd,s-dir*9,dir,13);
 const opponent=traffic(rd,s+dir*8,-dir,10);
 assert(guide(self,[self,front]).speed<4.1);
 assert.equal(guide(self,[self,behind,opponent]).speed,13);
 assert.equal(guide(self,[self,{...front,remoteBusy:true}]).speed,13);
 // Across repeated updates, vehicle cannot run into stopped leader.
 for(let i=0;i<150;i++){step(self,[self,front],.1);assert((front.ai.s-self.ai.s)*dir>=7.6-1e-6);}
 assert(self.ai.speed<.01);
 // Leader removed/starts: acceleration recovers promptly without teleporting.
 for(let i=0;i<20;i++)step(self,[self],.1);
 assert(self.ai.speed>4);
 checked++;
}
const rd=roads[7],v=traffic(rd,rd.len*.4,1,10),p=T.pose(v.ai,pointAt);
const parked={x:p.x+p.fx*10,z:p.z+p.fz*10,th:p.th,big:true};
const adjacent={...parked,x:parked.x+p.fz*8,z:parked.z-p.fx*8};
assert(guide(v,[v,parked]).speed<3);assert.equal(guide(v,[v,adjacent]).speed,13);
assert.equal(guide(v,[v,{...parked,x:p.x-p.fx*10,z:p.z-p.fz*10}]).speed,13);
const tooClose={...parked,x:p.x+p.fx*3,z:p.z+p.fz*3};
assert.equal(T.advance(13,guide(v,[v,tooClose]),.1).travel,0);
// Stable on 60Hz and 10Hz update cadence and no teleport on restart.
for(const dt of [1/60,.1]){const a=traffic(rd,rd.len*.3,1,0),start=a.ai.s;for(let i=0;i<Math.round(3/dt);i++)step(a,[a],dt);assert(Math.abs(a.ai.speed-6.6)<.001);assert(Math.abs(a.ai.s-start-9.9)<.01);}
assert(world.includes('traffic.snapshot(VEH,vRad,vOff)'));
assert(world.includes('traffic.advance(a.speed,guide,dt)'));
assert(world.includes('FrontierRoadTraffic.pose(a,pointAt);mkVeh'));
assert(world.includes('motion(V.g,V.x-oldX,V.z-oldZ,oldTh,V.th,dt)'));
console.log('PASS',checked,'actual route/direction queue cases, stopped vehicle and restart, adjacent/opposing lane, remote exclusion, 10/60Hz acceleration, wheel integration');
// Execute the actual world integration rather than only the pure helper.
const snippet=world.slice(world.indexOf('function aiStep(dt){'),world.indexOf('\nconst spawnX='));
const full=roads[7],npc=traffic(full,full.len*.5,1,0),lead=traffic(full,npc.ai.s+18,1,0);
lead.ai.v=0;const fleet=[npc,lead];npc.g={position:{y:0}};lead.g={position:{y:0}};
let motions=0;
const worldStep=vm.runInNewContext(snippet+'\naiStep',{
 window:{FrontierRoadTraffic:T,FrontierWheelMotion:{motion(g,x,z,oldTh,th,dt){assert(Number.isFinite(x+z+oldTh+th));motions++}}},
 VEH:fleet,vRad:radius,vOff:offsets,pointAt,clamp,slowZones:[],
 AIRPORT:{protectFence:()=>false},place:()=>{},S:{car:true},combat:{car(){throw Error('player car branch must not call pedestrian interaction')}}
});
for(let i=0;i<250;i++){worldStep(.1);assert(lead.ai.s-npc.ai.s>=7.1)}
assert(npc.ai.speed<.01);assert.equal(motions,500);
fleet.splice(1,1);for(let i=0;i<30;i++)worldStep(.1);assert(npc.ai.speed>6);
npc.ai.s=full.len-.05;npc.ai.speed=2;npc.ai.d=1;Object.assign(npc,T.pose(npc.ai,pointAt));
worldStep(.1);assert.equal(npc.ai.d,-1);assert.equal(npc.ai.s,full.len);
worldStep(.1);assert.equal(npc.ai.d,-1);assert(npc.ai.s<full.len);
console.log('PASS actual aiStep: ambient vehicle queue, restart, wheel calls and route-end direction');
