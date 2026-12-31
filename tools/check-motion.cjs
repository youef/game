const assert=require('node:assert/strict'),T=require('../vendor/three.min.js');
global.window=global;global.THREE=T;
const el=()=>({dataset:{},style:{},append(){},setAttribute(){}});
global.document={createElement:el,body:el()};
require('../assets/motion.js');
function client(id,x,hp){
 const peers=new Map(),S={x,y:0,z:0,grounded:true,fa:0},m={speed:0},rig=new T.Group();
 const moves=createMotion({S,m,mp:{id,targets:()=>peers.entries()},msg(){},ex:{},player:new T.Group(),rig,
  pose(){},reset(){},clear(){},seat:()=>({x:1,y:.35,z:0,angle:0}),ground:()=>0,hp:()=>hp,wind:()=>1,ready:()=>true,robe:()=>true,covered:()=>true});
 const send=other=>other.peers.set(id,{target:{...moves.packet(),...S,hp,yaw:S.fa},last:performance.now()});
 function step(){moves.before(.05,0,0);moves.after(1)}
 return {peers,moves,send,step,rig,S,m};
}
for(const k of ['hug','shake','carry']){
 const a=client('a',0,100),b=client('b',1,35);
 a.send(b);b.send(a);a.moves.select(k);a.send(b);b.step();a.step();
 assert.equal(b.moves.packet().gesture,'');
 b.moves.select(k);
 for(let i=0;i<6;i++){a.send(b);b.send(a);a.step();b.step()}
 assert.equal(a.moves.packet().gesture,k);
 assert.equal(b.moves.packet().gesture,k==='carry'?'carried':k);
 if(k==='carry')assert(Math.abs(b.S.y-1.015)<=.0081);
 a.moves.jump();a.send(b);b.step();
 assert.equal(b.moves.packet().invite,'');assert.equal(b.S.y,0);
}
const a=client('c',0,100);
a.moves.select('seat');for(let i=0;i<10;i++)a.step();assert.equal(a.S.y,.35);
a.moves.select('wave');a.step();assert.equal(a.moves.packet().upper,'wave');assert.equal(a.moves.packet().gesture,'seat');
a.moves.jump();assert.equal(a.S.y,0);
a.moves.toggleSeat();for(let i=0;i<12;i++)a.step();
a.moves.toggleSeat();a.step();assert(a.S.y>0&&a.S.y<.35);
for(let i=0;i<9;i++)a.step();
assert.equal(a.S.x,0);assert.equal(a.S.y,0);assert(!a.moves.sitting);
a.moves.sprint();a.moves.sprint();assert(a.moves.factor>1);
a.m.speed=8;assert(a.moves.slide());a.step();assert(a.moves.sliding);
for(let i=0;i<205;i++)a.step();
assert(!a.moves.sliding&&a.moves.factor<1);
console.log('Paired actions, consent, drop, seating, dash, slide and fatigue OK');
