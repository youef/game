const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');global.window=global;require('../assets/flight-terminal.js');require('../assets/airport.js');const A=FrontierAirport,B=FrontierTerminal,D=B.BRIDGE,base=4.26,deck=7.56,w=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8');let n=0;
function test(name,fn){fn();console.log('PASS '+name);n++}
const before=process.argv[2];if(before){const c={window:{}};vm.runInNewContext(fs.readFileSync(before,'utf8'),c);const b=c.window.FrontierTerminal,old=(x,z)=>b.surface(x,z)??base;const slope=Math.abs(old(-775,D.z+1.6+1.35)-old(-775,D.z+1.6-1.35))/2.7;assert(slope>.48);console.log('REPRODUCED original artificial mountain slope at bridge glass:',slope.toFixed(2))}
test('bridge ramp is continuous, aligned to actual flat floor, and has no step at terminal threshold',()=>{
 let last=base;for(let x=D.start-.1;x<=D.end;x+=.1){const h=A.surface(x,D.z);assert(Math.abs(h-last)<.04);last=h}
 assert(Math.abs(A.surface(D.join,D.z)-deck)<1e-9);assert.equal(A.surface(-775,D.z,base),base);assert.equal(A.surface(-775,D.z,deck),deck);
});
test('door opening passes both lanes at player radius and no invisible wall at the vestibule',()=>{
 for(const z of [D.z-1.5,D.z-.65,D.z,D.z+.65,D.z+1.5])for(let x=-797;x< -792;x+=.25){const p={x,z};const from={x:x-.1,z,y:A.surface(x-.1,z)};A.collide(p,.45,from);assert(Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01,[x,z,p.x,p.z])}
});
test('bridge guards withstand lateral sprint, jump drift, and end-of-jetbridge overshoot',()=>{
 for(const x of [-805,-800,-793,-775,-760])for(const side of [-1,1])for(const height of [0,.5,1.7]){let p={x,z:D.z+side*1.55,y:A.surface(x,D.z)+height};for(let i=0;i<50;i++){const from={...p};p.z+=side*.58;A.collide(p,.45,from);A.protectBridge(p,.45,from);assert(Math.abs(p.z-D.z)<1.59);assert(A.onBridge(p.x,p.z,p.y))}}
 let end={x:D.end-.7,z:D.z,y:deck};for(let i=0;i<8;i++){const from={...end};end.x+=.6;A.collide(end,.45,from)}assert(end.x<D.end-.49);assert(Math.abs(end.x-B.gate.doorX)<4.2);
});
test('walking under bridge remains on apron and camera does not pass through glass',()=>{
 let p={x:-775,z:D.z-4,y:base};for(let i=0;i<30;i++){const from={...p};p.z+=.3;A.collide(p,.45,from);assert.equal(A.surface(p.x,p.z,p.y),base)}
 assert(p.z>D.z+4);const t=A.cameraClip(-775,D.z,-775,D.z+6,deck);assert(t>0&&t<.36);assert.equal(A.cameraClip(-775,D.z,-775,D.z+6,base),1);
});
// Execute the actual game walk() function with real bridge surface and collision, but no unrelated map systems.
const start=w.indexOf('function walk(dt,f,r,tm){'),end=w.indexOf('// Beach seating and shade',start);assert(start>=0&&end>start);
function simulate(x,z,y,yaw=-Math.PI/2){
 const S={x,z,y,yaw,fa:0,face:0,grounded:true,vy:0,run:false,over:false},loc={vx:0,vz:0,speed:0,grade:0,brake:0,turn:0,jumpBuffer:0,coyote:0,land:0},slide={active:false,vx:0,vz:0};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
 const c={S,flight:null,locomotion:loc,mountainSlide:slide,mountainTumble:0,mountainTumblePhase:0,window:{},moves:null,expedition:{move:()=>false,speed:0,landed(){}},gear:null,peaks:[],lastSummit:null,characterMoving:false,characterRunning:false,keys:{},isW:()=>false,portDeckHeight:()=>null,onCityPaving:()=>false,trailAt:()=>null,HALF:1280,lostIsland:{worldX:v=>v},clamp,lerp,damp,effects:{localBreeze:0},surfaceAt:(x,z,y)=>A.surface(x,z,y),AIRPORT:A,tmp:{},resolve:(p,r,from)=>A.collide(p,r,from),resolveV(){},emitMountainDust(){},spawnMountainRock(){},stepMountainDust(){},stepMountainRocks(){},player:{position:{set(){},y},rotation:{x:0,z:0,set(){}}},jump(){S.grounded=false;S.vy=5;loc.launch=true},msg(){},Math};
 vm.createContext(c);vm.runInContext(w.slice(start,end)+';this.walk=walk;',c);let time=0;
 return {S,loc,slide,run(frames,f,r,run=false){S.run=run;for(let i=0;i<frames;i++){time+=.05;c.walk(.05,f,r,time);assert(Number.isFinite(S.y));assert(!slide.active,'mountain slide incorrectly activated on airport gate')}return S}};
}
test('real walk(): traverse ramp and bridge, sprint sideways, jump rail, reach aircraft then return to concourse',()=>{
 const t=simulate(-810,D.z,base);
 t.run(65,1,0,true);assert(t.S.x>D.join&&t.S.y>7.4);
 t.run(70,0,1,true);assert(t.S.y>7.4&&Math.abs(t.S.z-D.z)<1.6);
 t.S.grounded=false;t.S.vy=5;t.loc.launch=true;t.run(50,0,1,true);assert(t.S.y>7.4&&Math.abs(t.S.z-D.z)<1.6);
 t.run(130,1,0,true);assert(t.S.x>D.end-1);assert(t.S.x<D.end-.45);assert(t.S.y>7.4);
 t.run(190,-1,0,true);assert(t.S.x<D.start-1);assert(Math.abs(t.S.y-base)<.01);
});
test('real walk(): character remains grounded under the elevated crossing',()=>{
 const t=simulate(-775,D.z-6,base);t.run(110,0,1);assert(t.S.z>D.z+3);assert(Math.abs(t.S.y-base)<.01)
});
test('real walk(): sprint and jump against the fictional public rail without crossing it',()=>{
 const t=simulate(-846,-545,base);t.run(80,1,0,true);assert(t.S.x<-838.0);
 t.S.grounded=false;t.S.vy=5;t.loc.launch=true;t.run(90,1,0,true);assert(t.S.x<-838.0);
 const entry=simulate(-846,-510,base);entry.run(65,1,0,true);assert(entry.S.x>-837.2);
});
console.log(n+' bridge collision and real locomotion checks passed');
