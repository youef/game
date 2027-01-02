const assert=require('node:assert/strict'),{create,profiles}=require('../assets/gameplay-audio.js');
class Param{constructor(){this.value=0}setTargetAtTime(v){this.value=v}setValueAtTime(v){this.value=v}exponentialRampToValueAtTime(v){this.value=v}}
class Node{constructor(){this.gain=new Param();this.frequency=new Param();this.pan=new Param();this.Q=new Param()}connect(){}disconnect(){}start(){}stop(){this.onended?.()}}
let t=0,enabled=true;const a={get currentTime(){return t},state:'running',createGain:()=>new Node(),createBiquadFilter:()=>new Node(),createOscillator:()=>new Node(),createBufferSource:()=>new Node(),createStereoPanner:()=>new Node()};
const api=create({audio:()=>a,master:()=>new Node(),noise:()=>({}),audible:()=>enabled,random:()=>.4});const listener={x:0,y:0,z:0,yaw:0},step=state=>{t+=.1;api.update({listener,...state})};
assert.equal(Object.keys(profiles).length,13);
for(const modelId of Object.keys(profiles)){const v={modelId};step({vehicle:{ref:v,modelId,speed:8,throttle:.4}});assert(api.inspect().loops.includes('own'));assert.equal(api.inspect().profile,modelId)}
const v={modelId:'nissan'};step({vehicle:{ref:v,modelId:'nissan',speed:17,slip:.85,road:true}});assert.equal(api.toggleSiren(v),true);step({vehicle:{ref:v,modelId:'nissan',speed:17}});assert(api.inspect().loops.includes('siren-own'));
enabled=false;step({vehicle:{ref:v,modelId:'nissan'}});assert.equal(api.inspect().loops.length,0);assert(!api.event('impact'));
enabled=true;step({});assert.equal(api.inspect().loops.length,0);
step({patrol:{active:true,x:10,y:0,z:0,vehicles:[{modelId:'corolla',id:'p',x:8,y:0,z:0,speed:12,active:true,siren:true}]}});assert(api.inspect().loops.includes('siren-patrol-car'));assert(api.inspect().loops.includes('patrol-car-engine'));assert(!api.inspect().loops.includes('siren-base'));
step({patrol:{active:true,x:5000,y:0,z:0,vehicles:[{modelId:'corolla',id:'p',x:5000,y:0,z:0,active:true,siren:true}]}});assert.equal(api.inspect().loops.length,0);
step({flight:{speed:45,throttle:.7}});assert(api.inspect().loops.includes('jet'));step({swim:true,moveSpeed:4});assert.deepEqual(api.inspect().loops,['water']);api.stopAll();assert.equal(api.inspect().loops.length,0);
console.log('PASS gameplay audio state: 13 profiles, siren, mute, spatial patrol priority, flight and swim');
