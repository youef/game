// Run with Node 20+ from a game checkout. Only the DOM, input and renderer are stubbed.
// Extract the same gameplay functions that the inline page invokes, with its real map and rig.
const path=require('node:path');
global.THREE=require('../vendor/three.min.js');global.self=global;global.window=global;const fs=require('fs');const assert=require('assert');
const dom=global.dom=[],makeEl=()=>({style:{},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){}});
global.document={createElement:makeEl,body:{append(...args){dom.push(...args)}},head:makeEl(),getElementById:()=>null};
const db=global.db={};global.localStorage={getItem:k=>db[k]??null,setItem:(k,v)=>db[k]=v};
require('../assets/atmosphere.js');
global.location={search:''};
require('../assets/prehistoric-island.js');
global.frontierPlaying=true;global.frontierMobile=true;
// Parse the actual GLBs in Node. Only image decoding and network IO are stubbed.
require('../vendor/GLTFLoader.js');
THREE.TextureLoader.prototype.load=function(url,done){
 const texture=new THREE.Texture();queueMicrotask(()=>done(texture));return texture;
};
THREE.GLTFLoader.prototype.loadAsync=function(url){
 const bytes=fs.readFileSync(path.resolve(__dirname,'..',url));
 return new Promise((resolve,reject)=>this.parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',resolve,reject));
};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/gathering-landmark.js');require('../assets/summit-gear.js');require('../assets/expedition-sites.js');
const src=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),chunk=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a+' to '+b);return src.slice(i,j)};
const terrain=chunk('const N=641','const gunz=')+chunk('const sst=(a,b,x)','const CHARACTER_OPTIONS=');
require('../assets/expedition.js');
require('../assets/pedestrians.js');
// Use the actual road tangents, paving and verge code on both sides of every bend.
const sidewalks=chunk(' const walkVertices=[]',' // Street lights on every route');
new Function('assert',terrain+chunk('// Cut the final terrain grid','window.frontierLoad(93)')+`
 for(const [x,z] of [[470,450],[282,296],[0,0],[-870,810],[800,-650],[77.8,40],[-570,-205],...SITES.camps.map(c=>[c.x,c.z])]){
  for(let dx=-8;dx<=8;dx+=2)assert(Math.abs(hAt(x+dx,z)-LAND_Y)<1e-5,'Uneven land at '+x+','+z);
 }
 assert(isW(SEA.x+110,SEA.z)&&isW(1260,0));
 assert(peaks.every(p=>hAt(p.x,p.z)>70));
 assert(rivers.length&&rivers.every(r=>hAt(r.x,r.z)<r.level));
 const scene=new THREE.Scene(),gravel=new THREE.MeshBasicMaterial(),sidewalkMat=gravel,curbMat=gravel;
 `+chunk('roads.forEach(Rd=>{\n const n=Rd.length,W=roadWidth(Rd)','  const y=p.h+ROAD_LIFT;')+'}});\n'+sidewalks+`
 for(const mobile of [true,false]){
  const crowd=new THREE.Scene(),residents={create:()=>new THREE.Group(),animate(){}};
  const walkers=createPedestrians({roads,width:roadWidth,city:CITY,ring:clockRing,walkHeight,residents,scene:crowd,mobile});
  for(const path of walkers.paths)for(let j=1;j<path.points.length;j++){
   const a=path.points[j-1],b=path.points[j];
   for(let k=0;k<=8;k++){
    const x=lerp(a.x,b.x,k/8),z=lerp(a.z,b.z,k/8),y=lerp(a.y,b.y,k/8);
    assert(Math.abs(y-surfaceAt(x,z))<.025,'Foot off path at '+x+','+z);
   }
  }
  for(const target of [CITY,beach[25]]){
   walkers.step(.4,1,target,0);
   assert(crowd.children.length>0&&crowd.children.length<=(mobile?8:16));
   const g=crowd.children[0],start=g.position.clone();
   for(let i=0;i<90;i++)walkers.step(1/30,1+i/30,target,0);
   assert(g.position.distanceTo(start)>.1);
  }
  console.log(walkers.paths.length,'pedestrian routes OK',mobile?'mobile':'desktop');
 }
 let samples=0;
 assert(landmarkSite.joinedWalk&&seam>0);
 for(let i=10;i<seam;i++)assert.equal(beach[i].walkMask,3,'Beach sidewalk gap '+i);
 // Both terrain LODs use these grid samples. No corner may pierce the slab.
 for(let i=0;i<walkVertices.length;i+=3){
  const x=walkVertices[i],y=walkVertices[i+1],z=walkVertices[i+2];
  for(const step of [CELL,CELL*2]){
   const a=Math.floor(x/step)*step,b=Math.floor(z/step)*step;
   for(const u of [a,a+step])for(const v of [b,b+step])
    assert(hAt(u,v)<y-.01,'Terrain above sidewalk near '+x+','+z);
  }
 }
 const points=walkVertices,indices=walkIndices;
 for(let j=0;j<indices.length;j+=3){
   const mean=k=>(points[indices[j]*3+k]+points[indices[j+1]*3+k]+points[indices[j+2]*3+k])/3;
   const x=mean(0),y=mean(1),z=mean(2);
   assert(y>hAt(x,z)+.04,'Buried paving '+x+','+z);
   assert(walkHeight(x,z)>=y-1e-5,'Missing sidewalk support at '+x+','+z);
   assert(Math.abs(surfaceAt(x,z)-y)<.03,'Incorrect step at '+x+','+z);
   samples++;
 }
 console.log(samples,'paving triangles checked');
`)(assert);
// Exercise the real profile changes and map caches without a GPU.
global.matchMedia=()=>({matches:true});
global.addEventListener=()=>{};global.dispatchEvent=()=>{};global.CustomEvent=class{};
global.devicePixelRatio=3;global.innerWidth=844;global.innerHeight=390;
require('../assets/world-quality.js');
const graphics=chunk('const pavementMaps=new Map()', 'applyDetail(worldQuality.getMode());');
new Function('assert',`
 const prehistoric={setQuality(){}},SKYU={uTier:{}},rg2={setDrawRange(){}},RN=1800;
 const R={domElement:{addEventListener(){}},shadowMap:{},capabilities:{getMaxAnisotropy:()=>16,maxTextureSize:4096},getPixelRatio(){return this.ratio||1},setPixelRatio(v){this.ratio=v}};
 const sun=new THREE.DirectionalLight(),weave=new THREE.Texture(),pores=new THREE.Texture(),tmap=new THREE.Texture(),dtex=new THREE.Texture();
 const asphalt=new THREE.MeshStandardMaterial(),citySurface=asphalt.clone(),ASPHALT_NORMAL='n',ASPHALT_ROUGH='r';
 let loads=0;
 function roadTexture(){loads++;return new THREE.Texture()}
 `+graphics+`
 for(const touch of [true,false]){
  window.frontierMobile=touch;
  const q=createWorldQuality(R);
  for(const mode of ['low','auto','high','ultra','low','ultra']){
   q.setMode(mode);applyDetail(mode);assert.equal(q.getMode(),mode);
   if(mode==='low')assert(!asphalt.normalMap&&!R.shadowMap.enabled);
   if(mode==='ultra'){
    assert(R.shadowMap.enabled&&sun.shadow.mapSize.x>1024);
    assert(asphalt.normalMap&&citySurface.roughnessMap.repeat.x===52);
    assert(R.ratio**2*innerWidth*innerHeight<=(touch?2900001:8300001));
   }
  }
  assert.equal(createWorldQuality(R).getMode(),'ultra');assert.equal(loads,4);
 }
 console.log('Graphics modes and texture reuse OK');
`)(assert);
const test=`
const ex=expedition;
function armSpread(){
 player.updateMatrixWorld(true);
 const hand=s=>player.worldToLocal(rigBones['Hand.'+s].getWorldPosition(new THREE.Vector3())).x;
 return hand('L')-hand('R');
}
const [poseKey,action,meter]=dom.slice(-3);
let tm=1;
const render={render(s,c){assert(player.parent===s);assert(Number.isFinite(c.position.y));s.updateMatrixWorld(true)}};
function step(n,f=0,r=0){
 for(let i=0;i<Math.max(1,Math.round(n*hz));i++){
  tm+=1/hz;
  walk(1/hz,f,r,tm);animateCharacter(tm,characterMoving,characterRunning,S.grounded,1/hz);ex.poseStep(1/hz,tm);
  ex.tick(1/hz,tm);gear.tick(tm,1/hz);
  assert(Number.isFinite(S.y)&&Number.isFinite(rig.position.y)&&!S.dead);
 }
 ex.render(render);
}
function tp(x,z){
 ex.reset();S.x=x;S.z=z;S.yaw=0;unstick();step(.1);
}
function label(t){assert(action.style.display==='flex'&&action.textContent.includes(t),[t,action.style.display,action.textContent,S.x,S.y,S.z,log.at(-1)])}
const ready=()=>JSON.parse(db['expedition-v1']||'{}');
assert.equal(Object.keys(rigBones).length,21);
assert.equal(soleContacts.length,4);
const crew=window.FrontierCrew,part=(root,key)=>root.getObjectByName('frontier-'+key);
for(const p of crew.profiles){
 currentCharacter=p.id;await applyOutfit();
 const vest=part(cs,'vest'),head=part(cs,'crown');
 assert(vest.isSkinnedMesh&&head.isSkinnedMesh&&part(cs,'shirt').isSkinnedMesh);
 assert.equal(vest.material.color.clone().convertLinearToSRGB().getHex(),p.vest);
 assert(vest.material.bumpMap&&part(cs,'skin').material.bumpMap);
 let verts=0,draws=0;
 cs.traverseVisible(o=>{
  if(!o.isMesh)return;
  draws++;
  const {position,normal,skinWeight,skinIndex}=o.geometry.attributes;
  assert(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
  if(!o.isSkinnedMesh)return;
  assert.equal(o.skeleton.bones.length,21);
  const v=new THREE.Vector3();
  for(let i=0;i<position.count;i++){
   const w=skinWeight.array,j=skinIndex.array,k=i*4;
   assert(Math.abs(w[k]+w[k+1]+w[k+2]+w[k+3]-1)<.0001);
   for(let n=k;n<k+4;n++)assert(j[n]<o.skeleton.bones.length);
   if(i%37===0){
    o.boneTransform(i,v);
    assert(v.distanceTo(new THREE.Vector3().fromBufferAttribute(position,i))<.001);
   }
  }
  verts+=position.count;
 });
 assert(verts>30000&&verts<55000&&draws<=20);
 crew.equipment(cs,{helmet:true,vest:true,chute:true});
 assert(!head.visible&&part(cs,'helmet').visible&&part(cs,'armor').visible);
 assert(!part(cs,'bag').visible&&part(cs,'chute').visible);
 const peer=crew.rig();await crew.dress(peer,p.id,'forest');
 // The three real skins share source geometry. Cover only the equipped player's hands.
 const skin=part(cs,'skin'),otherSkin=part(peer,'skin').geometry;
 const full=skin.geometry.index.count;
 crew.grip(cs,1);
 const one=skin.geometry.drawRange.count;
 assert(one<full&&one>full*.65);
 crew.grip(cs,2);
 assert(skin.geometry.drawRange.count<one);
 assert(otherSkin.drawRange.count>=full);
 assert.notEqual(skin.geometry,otherSkin);
 crew.grip(cs,0);
 assert.equal(skin.geometry.drawRange.count,full);
 assert.equal(part(peer,'skin').geometry,otherSkin);
 assert.equal(part(peer,'sleeves').material,part(peer,'shirt').material);
 assert.notEqual(part(cs,'sleeves').material,part(cs,'shirt').material);
 const bare=part(peer,'legs').material;
 for(const outfit of ['night','arctic','desert','original']){
  await crew.dress(peer,p.id,outfit);
  assert.equal(part(peer,'legs').visible,outfit==='original');
  assert.equal(part(peer,'trousers').visible,outfit!=='original');
  assert.equal(part(peer,'vest').visible,['arctic','original'].includes(outfit));
  assert.equal(part(peer,'sleeves').material===part(peer,'shirt').material,['night','arctic'].includes(outfit));
  assert.notEqual(part(cs,'legs').material,bare);
 }
 assert.equal(part(peer,'vest').geometry,vest.geometry);
 assert.notEqual(part(peer,'vest').material,vest.material);
 assert.notEqual(part(peer,'vest').skeleton,vest.skeleton);
 assert(part(peer,'crown').visible);
 crew.expression(cs,1,.005);
 assert(rigBones['orbicularis03.L'].rotation.x>0&&rigBones['eye.R'].rotation.y>0);
 assert.equal(peer.getObjectByName('orbicularis03.L').rotation.x,0);
 crew.release(peer);
 crew.expression(cs,0,0);crew.equipment(cs,{helmet:false,vest:false,chute:false});
 assert(head.visible&&part(cs,'bag').visible&&!part(cs,'chute').visible);
}
for(const [x,z,r] of expeditionSites)assert(!isW(x,z)&&roadClearance(x,z)>r);
console.log(hz,'terrain & rig OK');
function localJoint(name){
 player.updateMatrixWorld(true);
 return player.worldToLocal(rigBones[name].getWorldPosition(new THREE.Vector3()));
}
// Verify heading against actual displacement on a winding trail and on a steep face.
for(const offset of [0,46]){
 const peak=peaks[0];
 tp(trailX(peak,96)+offset,peak.z+96);
 let checked=0;
 for(let i=0;i<2*hz;i++){
  const x=S.x,z=S.z;
  S.yaw=.55*Math.sin(i/hz*2);
  step(1/hz,1);
  if(Math.hypot(S.x-x,S.z-z)>.12/hz){
   assert(Math.cos(Math.atan2(S.x-x,S.z-z)-S.face)>.999);
   checked++;
  }
 }
 assert(checked>hz);
}
tp(630,-160);
for(let i=1;i<=4;i++){ex.rest();step(.55);assert(ex.special);
 for(const leg of ['L','R'])assert(localJoint('Foot.'+leg).y>.05);
 if(i===4)assert(localJoint('Head').y<.4);
}
step(.6,1);assert(!ex.special);
tp(631.4,-180);S.fa=S.face=Math.PI/2;jump();step(.62);label('تسلّق');
for(const side of ['L','R']){
 const hand=localJoint('Hand.'+side);
 assert(Math.abs(hand.z-.40)<.12&&Math.abs(hand.y-1.70)<.1);
}
jump();step(.85);assert(S.x<629&&ex.busy);ex.act();step(1.15);assert(S.x<627&&S.grounded&&!ex.busy);
tp(631.4,-180);S.fa=S.face=Math.PI/2;jump();step(.5);step(.7,0,-1);assert(!ex.busy&&S.grounded);
tp(634,-156);S.fa=S.face=Math.PI;jump();step(.38);
const palm=rigBones['Hand.R'].getWorldPosition(new THREE.Vector3());
assert(Math.abs(palm.z+157)<.08&&Math.abs(palm.y-hAt(634,-157)-1.17)<.1,'Vault contact '+palm.toArray());
step(.62);assert(!ex.busy&&S.z<-157);
tp(630,-159);ex.cycle();step(.5,1);assert.equal(ex.speed,1.42);ex.cycle();step(.5,1);assert.equal(ex.speed,.82);assert(armSpread()>.06);ex.cycle();step(.6);
tp(630,-169);label('كنز القرية');ex.act();assert(ready().taken['قرية السراب']);step(.1);assert(action.style.display==='none');
tp(634,-156);label('تخطّي');ex.act();step(1);assert(!ex.busy&&S.z<-157);
tp(643,-168);label('تسلّق');ex.act();step(1.45);assert(!ex.busy&&S.z<-169);
tp(625,-180);locomotion.jumpHeld=true;jump();step(.84,1);assert(ex.busy&&S.y>hAt(625,-181)+1.7);jump();step(1);assert(!ex.busy&&S.grounded);
tp(625,-186);S.fa=S.face=Math.PI;jump();step(.7);label('تسلّق');
step(.6,0,1);assert(S.x<624.3);ex.act();step(1);assert(S.z<-187&&S.grounded);
tp(635,-178);step(1.4,1);assert(S.z>-180);
moves={before:()=>false,sliding:true};S.face=S.fa=Math.PI;step(.4);assert(S.z<-180.5);moves=null;
console.log(hz,'village, crawl, slide, shimmy, pipe and mantle OK');
function interior(name){
 ex.act();assert(ex.room);step(4,1);label('فتح');ex.act();assert(ready().taken[name]);step(5,-1);label('الخروج');ex.act();assert(!ex.room&&player.parent===scene);step(.1);
}
tp(-510,-109);label('للقاعدة');interior('قاعدة الرادار');
for(const p of peaks){
 tp(trailX(p,63)-6,p.z+65);if(p===peaks[0]){label('الكشّاف');ex.act();step(.1)}
 label('دخول');interior('كهف '+p.name);
 tp(trailX(p,176)+5,p.z+176);label('صعود');ex.act();step(19.3);assert(!ex.busy);label('نزول');ex.act();step(19.3);assert(Math.abs(S.z-p.z-176)<1);
}
console.log(hz,'bunker, caves, ropes OK');
tp(-258,347);label('غوص');ex.act();step(3.9);label('كنز');assert(S.y<-7);ex.act();assert(ready().taken['حطام السفينة']);step(31);assert(S.y>-1.5);assert(water.visible&&sky.visible);console.log(hz,'dive, salvage and air OK');
tp(2,0);window.landmarkLift.roof=true;step(.1);label('سرية');interior('غرفة البرج');assert(ready().suit);window.landmarkLift.roof=false;
tp(peaks[0].x,peaks[0].z);label('شراعي');S.yaw=Math.PI;ex.act();assert(ex.busy&&!ready().suit);step(1);assert(S.y>75);assert(armSpread()>.94);step(25);assert(!ex.busy&&S.grounded);console.log(hz,'suit OK');
tp(630,-159);S.y+=5;S.grounded=false;step(.87);assert(ex.special);step(.85);assert(!ex.special);
tp(-510,-109);ex.act();assert(ex.room);tp(630,-165);assert(!ex.busy&&player.parent===scene);
const cards=[];ex.guide({append:a=>cards.push(a)});assert(cards.length>=11);console.log(hz,'roll, teleport reset, guide OK',cards.length);

// A slot boundary cannot move a wreck while it is being looted.
const now=Date.now;
try{
 let slot=32100;Date.now=()=>slot*1200000;
 const sites=window.createExpeditionSites({T:THREE,scene:new THREE.Scene(),S,peaks,trailX,hAt,sites:expeditionSites,OB:[]});
 const wreck=sites.crash,seen=new Set();
 for(let i=0;i<70;i++){
  const old=wreck.x;S.x=old;S.z=wreck.z;slot++;sites.update();assert.equal(wreck.x,old);
  S.x=S.z=0;sites.update();assert.notEqual(wreck.x,old);seen.add(wreck.x);
 }
 assert.equal(seen.size,7);console.log(hz,'all 7 crash pads and delayed relocation OK');
}finally{Date.now=now}
`;
const run=chunk('const player=new THREE.Group()','// ======== vehicles')+'\n'+chunk('function unstick()','function tp(')+chunk('function jump(){',"$('bj').onpointerdown")+chunk('function walk(dt,f,r,tm){','// Beach seating')+"\neffects={eyes:()=>false,bindWind:()=>{}};\n"+chunk('gear=window.createSummitGear','const combat=window.createCombat(');
async function checkWorld(){
 const before=`
const poles=[{x:625,z:-181,y:hAt(625,-181),height:3.1}];
const scene=new THREE.Scene(),initialCharacter='rakan',nearestVeh=()=>null,mountainSlide={active:false,vx:0,vz:0},S={x:0,y:0,z:0,grounded:true,vy:0,face:0,fa:0,yaw:0,pitch:.25},keys={},militaryBase={guards:[]},NPS=[],pedestrians={paths:[]},worldMP={targets:()=>[],isRiding:()=>false},aboard=null,menuOpen=false,resolveV=()=>{},tmp={},stepMountainDust=()=>{},stepMountainRocks=()=>{},emitMountainDust=()=>{},spawnMountainRock=()=>{};
let lastSummit=null,mountainTumble=0,mountainTumblePhase=0;
const cam=new THREE.PerspectiveCamera(),water=new THREE.Group(),sky=new THREE.Group(),head=new THREE.SpotLight(),log=[],msg=x=>log.push(x),clearInput=()=>{},renderMenu=()=>{},menuCard=(title,note,icon,cb)=>({title,note,icon,cb}),setOver=()=>{},playerDeath=()=>{S.dead=true};
localStorage.removeItem=k=>delete db[k];for(const k of Object.keys(db))delete db[k];
window.landmarkLift={roof:false,x:0,z:0,top:100,resolveDeck(){},reset(){this.roof=false}};
window.frontierMobile=hz===30;
`;
 const AsyncFunction=(async()=>{}).constructor;
 await new AsyncFunction('assert',terrain+'\nfor(const hz of [30,60]){\n'+before+'\n'+run+'\n'+test+'\n}')(assert);
}

// Run the actual peer appearance path with a local packet source instead of a room.
async function checkCrew(){
 const actorSource=chunk(' avatar:async (id,skin)=>{','\n};\nconst worldRemoteVehicles');
 const motion=chunk('const damp=(x,y,rate,dt)','function animateCharacter(');
 const game=new Function("effects","const lerp=(a,b,t)=>a+(b-a)*t,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));"+motion+"return {"+actorSource+"}")({breeze:.5});
 const mp=fs.readFileSync(path.join(__dirname,'../assets/world-multiplayer.js'),'utf8');
 const receive=mp.slice(mp.indexOf('  function receive(v)'),mp.indexOf('  function nearestDriver('));
 Object.assign(game,{scene:new THREE.Scene(),vehicleIds:[],characters:FrontierCrew.profiles.map(p=>p.id)});
 const peers=new Map();
 const deliver=new Function('game','peers',"const maxVisible=12,id='self',tagFor=()=>new THREE.Group();let count=1;"+receive+"return receive")(game,peers);
 const msg={x:0,y:0,z:0,yaw:0,id:'remote',hp:100};
 for(const id of game.characters){
  deliver({...msg,character:id,kit:7});
  await new Promise(resolve=>setImmediate(resolve));
  const p=peers.get('remote'),actor=p.body;
  assert(actor&&actor.getObjectByName('frontier-helmet').visible);
  for(let i=0;i<30;i++)actor.worldAnimate(1+i/30,true,1000,0);
  // Zero depth is surface swimming. Missing depth means the peer is on land.
  for(const depth of [0,3,null]){
   deliver({...msg,character:id,kit:7,swim:depth});
   assert.equal(p.body,actor);
   assert.strictEqual(p.target.swim,depth);
   actor.worldAnimate(2,true,1000,0,p.target.swim);
   if(depth===null){assert.equal(actor.rotation.x,0);assert.equal(actor.position.z,0)}
   else assert(actor.rotation.x>(depth===0?1:1.5));
  }
  actor.worldSeat(true);actor.updateMatrixWorld(true);
  assert(actor.getObjectByName('Shin.L').getWorldPosition(new THREE.Vector3()).z>.34);
  deliver({...msg,character:id,kit:0});
  assert.equal(p.body,actor);
  assert(!actor.getObjectByName('frontier-armor').visible&&actor.getObjectByName('frontier-bag').visible);
  deliver({...msg,character:id,outfit:'desert',kit:1});
  await new Promise(resolve=>setImmediate(resolve));
  assert(p.body.getObjectByName('frontier-trousers').visible);
  assert(p.body.getObjectByName('frontier-helmet').visible);
  assert(!p.body.getObjectByName('frontier-vest').visible);
  deliver({...msg,character:id,outfit:'najd',kit:1,moving:true,pace:8});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(p.target.pace,8);
  assert(!p.body.getObjectByName('frontier-helmet').visible);
  const scarf=p.body.getObjectByName('frontier-Shemagh');
  for(let i=0;i<30;i++)p.body.worldAnimate(i/30,true,1000,0,null,p.target.pace);
  assert(scarf.morphTargetInfluences[1]>.7);
  p.body.worldSeat();
  assert(scarf.morphTargetInfluences.every(v=>v===0));
 }
 // The same preview instance must work at arbitrary angles after repeated swaps.
 const model=FrontierCrew.rig();
 for(const id of game.characters.concat(game.characters)){
  model.rotation.y+=.64;
  await FrontierCrew.dress(model,id);FrontierCrew.stance(model,id);
  model.updateMatrixWorld(true);
  const wrist=side=>model.worldToLocal(model.getObjectByName('Hand.'+side).getWorldPosition(new THREE.Vector3()));
  const separation=wrist('L').x-wrist('R').x;
  if(id==='rakan')assert(separation>.32&&separation<.55);
  if(id==='mazin')assert(separation<0);
  if(id==='nawaf')assert(separation>.48);
 }
 FrontierCrew.release(model);
 console.log('Preview poses, remote movement, seating and equipment swaps OK');
}
async function checkSwaps(){
 const crew=FrontierCrew,model=crew.rig(),other=crew.rig();
 assert.deepEqual(crew.profiles.map(({id,name})=>[id,name]),[['rakan','عز'],['nawaf','زياد'],['mazin','فواز']]);
 assert(!crew.isOutfit('constructor')&&!crew.isOutfit(null));
 const slow=crew.dress(model,'rakan'),latest=crew.dress(model,'nawaf','night');
 const cancelled=crew.dress(other,'nawaf');
 crew.release(other);
 crew.equipment(model,{helmet:true});
 assert.deepEqual(await Promise.all([slow,latest,cancelled]),[false,true,false]);
 assert(!other.getObjectByName('frontier-skin'));
 assert(model.getObjectByName('frontier-helmet').visible);
 assert(!model.getObjectByName('frontier-vest').visible);
 crew.release(model);
}
checkSwaps().then(checkWorld).then(checkCrew).catch(e=>{console.error(e);process.exitCode=1});
