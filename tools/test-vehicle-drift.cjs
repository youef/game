const assert=require('assert'),T=require('../vendor/three.min.js'),{create}=require('../assets/vehicle-drift-fx.js');
const scene=new T.Scene(),group=new T.Group();scene.add(group);
let notices=[],smokes=[];
const wheels=[-1,1].map((x)=>{const pivot=new T.Group();pivot.position.set(x,.4,-2);group.add(pivot);return {pivot,radius:.4,front:false}});
const fx=create(T,scene,{mobile:true,surface:(x,z)=>0,smoke:(...x)=>smokes.push(x),getRig:()=>wheels,notify:x=>notices.push(x),random:()=>.6});
const v={g:group,x:0,z:0,th:0,vx:0,vz:12};
function step(s,brake,steer,lateral,onRoad=true){v.vz=s;v.z+=s*.05;group.position.z=v.z;fx.step(v,.05,{brake,steer,lateral,onRoad});fx.tick(.05,v);}
for(let i=0;i<100;i++)step(12,false,0,0);
assert.equal(smokes.length,0);assert.equal(fx.inspect(v).markCount,0);
for(let i=0;i<100;i++)step(12,true,1,6);
assert(smokes.length>100);assert.equal(smokes[0][0]<0,true);assert(smokes[0][2]<62);assert(fx.inspect(v).markCount>30);assert(fx.inspect(v).markCount<=180);
let damage=false;
for(let i=0;i<900;i++){step(14,true,1,8);if(fx.inspect(v).damage){damage=true;break;}}
assert(damage,'tire damage after sustained severe gameplay slip');assert(wheels.some(w=>!w.pivot.visible),'rear pivot visibly removed');assert(fx.inspect(v).drops===1);assert(fx.inspect(v).sparkCount>0);assert(fx.handling(v).speed<1);assert(notices.length===1);
for(let i=0;i<65;i++)step(0,false,0,0);
assert.equal(fx.inspect(v).damage,0);assert(wheels.every(w=>w.pivot.visible));assert.equal(fx.handling(v).speed,1);assert(fx.inspect(v).drops===0);assert.equal(notices.length,2);
for(let i=0;i<850;i++)fx.tick(.05,null);
assert.equal(fx.inspect(v).markCount,0);assert.equal(fx.inspect(v).sparkCount,0);
const bike={g:group,wheels:[1,2],x:0,z:0,vx:5,vz:5,th:0};fx.step(bike,.1,{brake:true,steer:1,onRoad:true});assert.equal(fx.inspect(bike).wear,0);
console.log('PASS: idle, rear emitters, skid/heat bounded, sparks, detachable rear wheel, speed penalty, auto repair after stop, expiry, bike isolation');
