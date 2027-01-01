const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');global.createImageBitmap=async()=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/residents.js');
const world=fs.readFileSync(path.join(root,'world.html'),'utf8'),slice=(a,b)=>world.slice(world.indexOf(a),world.indexOf(b,world.indexOf(a)));
const source=slice("let campLifeTier='auto'","function fillC(")+slice('function fireStep(dt,tm)','SITES.camps.forEach((c,ci)=>{const cs=')+slice('const turn=(a,b,k)=>','// ======== weather / day-night ========');
const S={x:0,z:0,over:false,car:null},stats={terrain:0,collision:0,animation:0};
const real=createResidents(()=>({height:0})),residents={animate(...a){stats.animation++;real.animate(...a)}};
const scene=new T.Scene(),sheep=[],NPS=[],FIRES=[];
const actualOuter=vm.runInNewContext(world.match(/const outerCamps=(\[[^\n]+\]);/)[1]);
const centers=[[0,0],[-250,-200],[300,260],...actualOuter.map(a=>a.slice(1))];
for(const [cluster,[cx,cz]] of centers.entries())for(let j=0;j<16;j++)sheep.push({x:cx+45+j,z:cz+10,h:0,st:1,t:500,s:.9,cx,cz,ph:j*.4,color:new T.Color(j/17,(cluster+1)/8,.5)});
const sheepM=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial(),sheep.length);sheep.forEach((s,i)=>sheepM.setColorAt(i,s.color));sheepM.count=0;scene.add(sheepM);
const slots=[];
function person(cx,cz,fixed=false,seed=0){
 const g=real.create('man',seed);g.position.set(cx,2,cz);g.visible=false;scene.add(g);
 return {g,x:cx,z:cz,cx,cz,rad:24,fixed,k:'man',h:0,t:500,st:1,ph:0,sp:0};
}
const nearby=person(12,0,true,3),far=person(520,0,false,3),engaged=person(700,0,true,3);engaged.engaged=true;engaged.g.visible=true;
NPS.push(nearby,far,engaged);
function dog(x,z){const g=new T.Group();g.userData={legs:Array.from({length:4},()=>new T.Group()),tail:new T.Group()};g.position.set(x,2,z);g.visible=false;return {g,x,z,h:0,st:1,t:500,cx:x,cz:z,rad:26,k:'dog',ph:0,sp:0}}
const localDog=dog(25,0),farDog=dog(350,0);NPS.push(localDog,farDog);
function particle(n){const g=new T.BufferGeometry();for(const [k,m] of [['position',3],['aA',1],['aS',1]])g.setAttribute(k,new T.BufferAttribute(new Float32Array(n*m),m));return new T.Points(g,new T.PointsMaterial())}
function fire(x,z){return {fx:x,fz:z,y:2,on:true,k:0,light:new T.PointLight(),em:new T.Mesh(new T.CircleGeometry(1),new T.MeshBasicMaterial()),fl:particle(2),sm:particle(2),fp:[{age:0,ox:0,oz:0,sp:0},{age:.2,ox:0,oz:0,sp:0}],sp:[{age:0,ox:0},{age:.2,ox:0}]}}
const f1=fire(1,1),f2=fire(800,300);FIRES.push(f1,f2);
const ctx={window:{frontierMobile:true},THREE:T,S,NPS,FIRES,sheep,sheepM,sheepSlots:slots,residents,Math,CITY:{x:2000,z:2000},HALF:2500,
 surfaceAt:()=>{stats.terrain++;return 2},resolve:()=>stats.collision++,resolveV:()=>{},AIRPORT:{protectFence(){}},isW:()=>false,nearOldSite:()=>false,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
 animP:(g,sp,tm,ph)=>residents.animate(g,sp,tm,ph,Math.hypot(g.position.x-S.x,g.position.z-S.z),0)};
vm.createContext(ctx);vm.runInContext(source+'\nthis.camp={sheepStep,npcStep,fireStep,suspendCampLife,range:campLifeRange,reset(){campSuspended=false},tier(v){campLifeTier=v}}',ctx);
const C=ctx.camp;
(async()=>{
 C.sheepStep(.1,1);assert.equal(sheepM.count,16);assert.equal(stats.terrain,48);assert.equal(stats.collision,16);assert.equal(sheep[20].t,500);
 const m=new T.Matrix4(),p=new T.Vector3(),color=new T.Color();sheepM.getMatrixAt(0,m);p.setFromMatrixPosition(m);assert(p.x>44&&p.x<46);sheepM.getColorAt(0,color);assert(Math.abs(color.r-sheep[0].color.r)<.0001&&Math.abs(color.g-sheep[0].color.g)<.0001&&Math.abs(color.b-sheep[0].color.b)<.0001);
 // Real GLB actor loads nearby. Far actor never receives a terrain or rig update.
 for(let n=0;n<180&&!nearby.g.userData.motion;n++){C.npcStep(.1,2+n*.1);await new Promise(r=>setTimeout(r,12))}
 assert(nearby.g.userData.motion,'real resident rig failed to load');assert(localDog.g.visible);assert(!farDog.g.visible);assert(!far.g.visible&&!far.g.userData.actor);assert(engaged.g.visible);
 C.fireStep(.1,1);assert(f1.fl.visible&&f1.sm.visible&&f1.light.visible);assert(!f2.fl.visible&&!f2.sm.visible&&!f2.light.visible);
 assert.equal(f2.fl.geometry.attributes.position.version,0);
 C.tier('low');const low=C.range('sheep');C.tier('ultra');assert(C.range('sheep')>low);C.tier('auto');
 // Fly or zoom overhead: don't render animal instances, dormant fires or resident actors.
 C.suspendCampLife(25);assert.equal(sheepM.count,0);assert(!sheepM.visible&&!f1.light.visible&&!nearby.g.visible&&!nearby.g.userData.actor);assert(engaged.g.visible);
 const anim=stats.animation;C.suspendCampLife(26);assert.equal(stats.animation,anim);
 C.reset();S.over=true;C.sheepStep(.1,27);C.npcStep(.1,27);C.fireStep(.1,27);assert(!sheepM.visible&&!localDog.g.visible&&!f1.fl.visible);assert(engaged.g.visible);
 S.over=false;S.x=actualOuter[0][1];S.z=actualOuter[0][2];stats.terrain=stats.collision=0;
 C.sheepStep(.1,28);assert.equal(sheepM.count,16);assert.equal(stats.terrain,48);assert.equal(stats.collision,16);sheepM.getMatrixAt(0,m);p.setFromMatrixPosition(m);assert(Math.abs(p.x-S.x)<70&&Math.abs(p.z-S.z)<30);sheepM.getColorAt(0,color);assert(Math.abs(color.g-sheep[48].color.g)<.0001,'repacked slot must carry the newly visible animal color');
 S.x=1200;S.z=1200;stats.terrain=stats.collision=0;C.sheepStep(.1,29);assert.equal(sheepM.count,0);assert.equal(stats.terrain,0);assert.equal(stats.collision,0);
 S.x=0;S.z=0;C.reset();C.sheepStep(.1,30);assert.equal(sheepM.count,16);
 for(let n=0;n<180&&!nearby.g.userData.motion;n++){C.npcStep(.1,31+n*.1);await new Promise(r=>setTimeout(r,12))}
 assert(nearby.g.userData.motion&&nearby.g.visible,'reload original rig');assert(localDog.g.visible);assert(engaged.g.visible);
 f1.on=false;for(let i=0;i<60;i++)C.fireStep(.1,50+i*.1);assert(!f1.light.visible&&!f1.fl.visible);
 assert(world.includes('campLifeTier=mode'));assert(world.includes('suspendCampLife(tm)'));assert(world.includes('campSuspended=false;\n if(window.frontierMobile)'));
 console.log('PASS 112 sheep across seven camp clusters: compact instance buffer, preserved colors, 48 vs 336 terrain queries per nearby update, zero far simulation, quality tiers, actual resident GLB release/reload, engaged retention, dog visibility and fire particle/light culling');
})().catch(e=>{console.error(e);process.exitCode=1});
