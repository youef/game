const assert=require('node:assert/strict');require('../assets/city-custody.js');
let detached=0,exited=0,steps=0,transferCount=0,locked=false,paused=false;
globalThis.FrontierPatrolDriver={officerExit(){exited++;return {}},officerWalk(){return ++steps>3?.5:2},officerReturn(){detached++}};
const S={x:0,z:0,car:{x:0,z:0,th:0,vx:10,vz:0,qafarDrift:0}},unit={x:6,z:0,th:0,worldId:'one',ai:{speed:0}},notes=[];
const c=FrontierCityCustody.create({T:{},scene:{},player:S,ground:()=>0,notify:s=>notes.push(s),stopPlayer(){S.car=null},surrender(){},transfer(){transferCount++;locked=true;return true},available:()=>!locked,paused:()=>paused,detained:()=>locked,collide(){}});
const tick=(n,choice=unit)=>{for(let i=0;i<n;i++)c.update(.1,[unit],choice)};
tick(30);assert.equal(c.state.stage,'clear'); // normal driving never arrest
S.car.qafarDrift=1;tick(6);assert.equal(c.state.stage,'chase');S.car.qafarDrift=0;tick(100);assert.equal(c.state.stage,'chase'); // no brief cooldown clears wanted
paused=true;S.car.vx=0;tick(20);assert.equal(c.state.stage,'chase');paused=false;
tick(9);assert(['approach','surrender'].includes(c.state.stage));tick(40);assert.equal(c.state.stage,'detention');assert.equal(exited,1);assert.equal(transferCount,1);assert.equal(S.car,null);assert(detached>0);
locked=false;tick(1);assert.equal(c.state.stage,'clear');
S.car={x:0,z:0,th:0,vx:6,qafarDrift:1};tick(6);assert.equal(c.state.stage,'chase');S.dead=true;tick(1);assert.equal(c.state.stage,'clear');
console.log('PASS: normal drive, observed drift, persistent wanted, pause, real-state stop→approach→surrender→custody→release, death reset.');
