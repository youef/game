// Reproduce the spawn sequence: the sand exists before the raised plaza does.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../vendor/three.min.js');
global.window=global;
require('../assets/trail-bike.js');
const html=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8');
const start=html.indexOf('function place(g,x,z,th)');
const installed=html.indexOf('window.installGatheringLandmark(');
const refresh=html.indexOf('if(landmarkSite){',installed);
assert(start>0&&installed>start&&refresh>installed);
const placement=html.slice(start,html.indexOf('let photoDisplays=',start));
const after=html.slice(refresh,html.indexOf('window.createLandPlans(',refresh));
const g=createTrailBike(T).clone(true);
let height=4.2;
const ground=()=>height;
const bike={g,x:43,z:2,th:.38},player={x:40,z:0,y:height};
const place=new Function('surfaceAt',placement+'return place')(ground);
place(g,bike.x,bike.z,bike.th);
height=4.87;
new Function('surfaceAt','place','trailBike','S','landmarkSite',after)(ground,place,bike,player,{});
assert.equal(player.y,height);
function check(){
 for(const name of ['front-rim','rear-rim']){
  const hub=g.getObjectByName(name).getWorldPosition(new T.Vector3());
  assert(Math.abs(hub.y-.362-height)<.001,name+' lost ground contact');
 }
}
check();
for(let i=0;i<12;i++){place(g,bike.x,bike.z,i*Math.PI/6);check()}
console.log('Bike spawn and both tire contacts OK');
