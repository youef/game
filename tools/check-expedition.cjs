// Run with Node 20+ from a game checkout. Only the DOM, input and renderer are stubbed.
// Extract the same gameplay functions that the inline page invokes, with its real map and rig.
const path=require('node:path');
global.THREE=require('../vendor/three.min.js');global.self=global;global.window=global;require('../vendor/GLTFLoader.js');const fs=require('fs');const assert=require('assert');
const dom=global.dom=[],makeEl=()=>({style:{},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){}});
global.document={createElement:makeEl,body:{append(...args){dom.push(...args)}},head:makeEl(),getElementById:()=>null};
const db=global.db={};global.localStorage={getItem:k=>db[k]??null,setItem:(k,v)=>db[k]=v};
global.frontierPlaying=true;global.frontierMobile=true;
require('../assets/frontier-crew.js');require('../assets/gathering-landmark.js');require('../assets/summit-gear.js');require('../assets/expedition-sites.js');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),chunk=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i,a+' to '+b);return src.slice(i,j)};
const terrain=chunk('const N=641','const gunz=')+chunk('const sst=(a,b,x)','const CHARACTER_OPTIONS=');
const HM_B64=src.match(/const HM_B64="([^"]+)"/)[1];
require('../assets/expedition.js');
// Exercise the real profile changes and map caches without a GPU.
global.matchMedia=()=>({matches:true});
global.addEventListener=()=>{};global.dispatchEvent=()=>{};global.CustomEvent=class{};
global.devicePixelRatio=3;global.innerWidth=844;global.innerHeight=390;
require('../assets/world-quality.js');
const graphics=chunk('const pavementMaps=new Map()', 'applyDetail(worldQuality.getMode());');
new Function('assert',`
 const R={shadowMap:{},capabilities:{getMaxAnisotropy:()=>16,maxTextureSize:4096},getPixelRatio(){return this.ratio||1},setPixelRatio(v){this.ratio=v}};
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
const bytes=fs.readFileSync(path.join(__dirname,'../assets/characters/Luffy_Rigged.glb'));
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
cs.traverse(o=>{if(o.isMesh&&/Warm skin|Indigo denim|Scarlet vest/.test(o.material.name)){assert(o.geometry.attributes.uv);assert(o.material.bumpMap)}});
assert.equal(Object.keys(rigBones).length,15);
for(const p of window.FrontierCrew.profiles){
 currentCharacter=p.id;applyOutfit();
 const head=cs.getObjectByName('frontier-Head');
 assert(head&&head.parent===rigBones.Head);
 assert.equal(cs.getObjectByName('Body_|_Scarlet_vest').material.color.getHex(),p.vest);
 assert.equal(rigBones.Head.children.filter(g=>g.name==='frontier-Head').length,1);
 window.FrontierCrew.headgear(cs,true);assert(!head.visible);
 window.FrontierCrew.headgear(cs,false);assert(head.visible);
}
for(const [x,z,r] of expeditionSites)assert(!isW(x,z)&&roadClearance(x,z)>r);
console.log(hz,'terrain & rig OK');
tp(630,-159);ex.cycle();step(.5,1);assert.equal(ex.speed,1.42);ex.cycle();step(.5,1);assert.equal(ex.speed,.82);assert(armSpread()>.06);ex.cycle();step(.6);
tp(630,-169);label('كنز القرية');ex.act();assert(ready().taken['قرية السراب']);step(.1);assert(action.style.display==='none');
tp(634,-156);label('تخطّي');ex.act();step(1);assert(!ex.busy&&S.z<-157);
tp(643,-168);label('تسلّق');ex.act();step(1.45);assert(!ex.busy&&S.z<-169);
console.log(hz,'village, crawl and mantle OK');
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
new THREE.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',gC=>{
 const before=`
const scene=new THREE.Scene(),initialCharacter='rakan',nearestVeh=()=>null,mountainSlide={active:false,vx:0,vz:0},S={x:0,y:0,z:0,grounded:true,vy:0,face:0,fa:0,yaw:0,pitch:.25},keys={},worldMP=null,aboard=null,menuOpen=false,resolveV=()=>{},tmp={},stepMountainDust=()=>{},stepMountainRocks=()=>{},emitMountainDust=()=>{},spawnMountainRock=()=>{};
let lastSummit=null,mountainTumble=0,mountainTumblePhase=0;
const cam=new THREE.PerspectiveCamera(),water=new THREE.Group(),sky=new THREE.Group(),head=new THREE.SpotLight(),log=[],msg=x=>log.push(x),clearInput=()=>{},renderMenu=()=>{},menuCard=(title,note,icon,cb)=>({title,note,icon,cb}),setOver=()=>{},playerDeath=()=>{S.dead=true};
localStorage.removeItem=k=>delete db[k];for(const k of Object.keys(db))delete db[k];
window.landmarkLift={roof:false,x:0,z:0,top:100,resolveDeck(){},reset(){this.roof=false}};
window.frontierMobile=hz===30;
`;
 new Function('gC','assert','HM_B64',terrain+'\nfor(const hz of [30,60]){\n'+before+'\n'+run+'\n'+test+'\n}')(gC,assert,HM_B64);
},e=>{throw e});
