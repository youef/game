const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global.self=global;
const T=global.THREE=require('../vendor/three.min.js');
require('../vendor/GLTFLoader.js');
require('../assets/prehistoric-island.js');
require('../assets/arsenal.js');
require('../assets/island-hunt.js');
global.document={body:{append(){}},createElement:()=>({style:{},append(){}})};
T.GLTFLoader.prototype.loadAsync=function(url){
 const data=fs.readFileSync(path.resolve(__dirname,'..',url.split('?')[0]));
 return new Promise((resolve,reject)=>this.parse(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'',resolve,reject));
};
const island=PrehistoricIsland;
let coins=0;
global.frontierSurvival={credit(n){coins+=n;return true}};
async function encounter(index,id='a'){
 const S={...island.habitats[index]},scene=new T.Scene(),hits=[],peers=new Map();
 const network={id,targets:()=>peers.entries()},combat={vulnerable:()=>true,damage(n){hits.push(n)}};
 const hunt=createIslandHunt({T,scene,S,island,network,combat,msg(){}});
 let time=0;
 function run(count){while(count--)hunt.step(.025,time+=.025)}
 run(1);await new Promise(resolve=>setImmediate(resolve));run(1);
 const model=scene.children[0];
 assert(model.getObjectByName('skull').isBone);
 assert(model.getObjectByName('jaw').isBone);
 const mesh=model.getObjectByName(islandSpecies[index].id);
 assert(mesh.isSkinnedMesh);
 mesh.geometry.computeBoundingBox();
 const size=mesh.geometry.boundingBox.getSize(new T.Vector3());
 assert(size.z>=9&&size.z<=15&&size.y>3&&size.y<7);
 return {hunt,hits,S,run,peers,model};
}
(async()=>{
 for(const [i,s] of islandSpecies.entries()){
  const {hunt,hits,S,run,model}=await encounter(i);
  const start=hunt.packet();
  const ray=new T.Ray(new T.Vector3(S.x,S.y+(i===2?2:4),S.z),new T.Vector3(1,0,0));
  assert(!hunt.raycast(ray,10));
  assert.equal(hunt.raycast(ray,50).zone,'head');
  const body=model.getObjectByName('body').getWorldPosition(new T.Vector3());
  const side=new T.Ray(body.clone().add(new T.Vector3(0,0,10)),new T.Vector3(0,0,-1));
  const torso=hunt.raycast(side,50);
  assert.equal(torso.zone,'body');
  for(let j=0;j<200&&hunt.packet().mode!=='wind';j++)run(1);
  assert.equal(hunt.packet().mode,'wind');assert.equal(hits.length,0);
  run(Math.ceil((s.wind+s.attack+.15)*40));assert.deepEqual(hits,[s.power]);
  let count=0;
  while(hunt.packet().hp>0&&count<100){hunt.hit(torso,fieldWeapons[0]);count++}
  assert(count>45&&count<=90);
  assert.equal(hunt.packet().mode,'down');
  assert(!hunt.raycast(ray,50));hunt.hit(torso,fieldWeapons[4]);assert.equal(coins,30*(i+1));
  run(3610);assert.equal(hunt.packet().hp,start.hp);
  for(let j=0;j<200&&hunt.packet().mode!=='wind';j++)run(1);
  S.z+=14;run(Math.ceil((s.wind+s.attack+.15)*40));assert.deepEqual(hits,[s.power]);
  console.log(s.id,count,'ordinary body hits, warning, dodge, contact, reward and respawn OK');
 }
 const host=await encounter(0),client=await encounter(0,'b');
 const gun=fieldWeapons[4],origin=host.hunt.packet();
 const peer={last:performance.now(),target:{...host.S,damageable:true,hunt:origin}};
 client.peers.set('a',peer);client.run(1);
 client.hunt.hit({id:'rex',zone:'head'},gun);
 assert.equal(client.hunt.packet().hp,origin.hp);
 host.hunt.remoteShot('b','rex',{x:0,y:0,z:0},gun);
 assert.equal(host.hunt.packet().hp,origin.hp);
 host.hunt.remoteShot('b','rex',{x:origin.x-3.3,y:host.S.y+4,z:origin.z},gun);
 peer.target.hunt=host.hunt.packet();client.run(1);
 assert.equal(client.hunt.packet().hp,origin.hp-Math.round(1.65*gun.hunt));
 console.log('Shared HP, head bonus, rare rifle and distant shot rejection OK');
})().catch(e=>{console.error(e);process.exitCode=1});
