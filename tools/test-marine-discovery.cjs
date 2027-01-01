const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global;const T=require('../vendor/three.min.js');require('../assets/prehistoric-island.js');require('../assets/rideable-ship.js');require('../assets/marine-discovery.js');
const {create,position,SPECIES,PREFIX}=FrontierMarine,I=PrehistoricIsland,SHIP=FrontierShip,world=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8');
const C={THREE:T,lostIsland:I,N:641,CELL:4,HALF:1280};vm.createContext(C);
const begin=world.indexOf('const sst='),end=world.indexOf('// Grade the entire rectangular city grid');vm.runInContext(world.slice(begin,end)+';this.hAt=hAt;this.isW=isW;this.waterLevel=waterLevel;',C);
const deckStart=world.indexOf('function portDeckHeight('),deckEnd=world.indexOf('function onCityPaving(',deckStart);vm.runInContext(world.slice(deckStart,deckEnd)+';this.portDeckHeight=portDeckHeight',C);
const env={isW:C.isW,height:C.hAt,waterLevel:C.waterLevel,deck:C.portDeckHeight},docks=Object.values(SHIP.DOCKS),home=docks[0],island=docks[1];
for(const d of docks){
 for(const p of [{x:d.exitX,z:d.exitZ,boat:null},{x:d.x,z:d.z,boat:{length:14.8,speed:0,th:Math.PI/2,assist:null}}]){
  const q=position(p,docks,env);assert(q,'actual dock water '+d.id);assert(env.isW(q.x,q.z));assert(env.height(q.x,q.z)<q.y-.65);assert.equal(env.deck(q.x,q.z),null);
 }
}
assert(!position({x:77,z:40,boat:null},docks,env));assert(!position({x:home.x,z:home.z,boat:{speed:1}},docks,env));assert(!position({x:home.x,z:home.z,boat:{speed:0,assist:{done:false}}},docks,env));
console.log('PASS real mainland and island pier access, stopped vessel water target, no mid-motion or dry inland cast');
class E{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.className='';this.hidden=false;this.classList={toggle:(k,v)=>this.attrs[k]=v};this.textContent=''}append(...a){this.children.push(...a)}replaceChildren(...a){this.children=a}setAttribute(k,v){this.attrs[k]=String(v)}}
const doc={body:new E('body'),createElement:tag=>new E(tag)},mem=new Map();let blocked=false,room='solo',lang='ar',canAct=true,p={x:home.exitX,z:home.exitZ,boat:null},writes=0,logs=[];
const storage={getItem:k=>mem.get(k)||null,setItem(k,v){if(blocked)throw Error('quota');writes++;mem.set(k,v)}},scene=new T.Scene();
const opts={T,scene,doc,storage,room:()=>room,getPosition:()=>p,env,docks,lang:()=>lang,canAct:()=>canAct,msg:m=>logs.push(m),icon:()=>'<svg/>'};
const m=create(opts),tick=n=>{for(let i=0;i<n;i++)m.step(.05,true)},wait=()=>{for(let i=0;i<100&&m.phase==='wait';i++)m.step(.05,true);assert.equal(m.phase,'bite')};
assert(m.eligible());assert.equal(scene.children.length,0);assert(m.start());assert.equal(scene.children.length,1);assert(m.visual.group.visible);assert(!m.start());assert(!m.press());assert.equal(m.total(),0);wait();
canAct=false;assert(!m.press());canAct=true;assert(m.press());assert.equal(m.phase,'release');assert.equal(m.total(),1);assert.equal(writes,1);assert(!m.press());
tick(10);assert(m.visual.group.children.some(o=>o.visible));tick(30);assert.equal(m.phase,'idle');assert(!m.visual.group.visible);
for(let i=0;i<2;i++){assert(m.start());wait();assert(m.press());tick(35)}
assert.equal(m.total(),3);assert.equal(Object.values(m.counts()).filter(n=>n>0).length,3);assert.equal(scene.children.length,1,'reuse visual');
assert.equal(create({...opts,T:null,scene:null}).total(),3);assert(m.start());wait();tick(70);assert.equal(m.phase,'idle');assert.equal(m.total(),3);
assert(m.start());p={...p,x:p.x+3};tick(1);assert.equal(m.phase,'idle');assert.equal(m.total(),3);p={x:home.exitX,z:home.exitZ,boat:null};
assert(m.start());m.step(.05,false);assert.equal(m.phase,'idle');assert.equal(m.total(),3);
room='private-ABC123';assert.equal(m.total(),0);assert(m.start());wait();p={...p,boat:{speed:0}};assert(!m.press());assert.equal(m.phase,'idle');p={x:home.exitX,z:home.exitZ,boat:null};room='solo';assert.equal(m.total(),3);
const vessel={length:14.8,speed:0,th:Math.PI/2,assist:null};p={x:home.x,z:home.z,boat:vessel};assert(m.start());wait();vessel.speed=.8;assert(!m.press());assert.equal(m.phase,'idle');assert.equal(m.total(),3);
vessel.speed=0;assert(m.start());wait();assert(m.press());tick(35);assert.equal(m.total(),4);
blocked=true;assert(m.start());wait();assert(m.press());assert(logs.at(-1).includes('لم يُحفظ'));tick(35);blocked=false;
assert.equal(JSON.parse(mem.get(PREFIX+'solo')).seen.silver,2);
const body=new E('div'),walk=e=>[e,...e.children.flatMap(walk)];let opened=0;m.render(body,{begin:()=>opened++});assert(walk(body).some(e=>e.textContent==='استكشاف البحر'));const b=walk(body).find(e=>e.className==='marine-menu-start');assert(!b.disabled);b.onclick();assert.equal(opened,1);
lang='en';p={x:77,z:40,boat:null};m.render(body);assert.equal(body.children[0].attrs.dir,'ltr');assert(walk(body).find(e=>e.className==='marine-menu-start').disabled);assert(walk(body).find(e=>e.textContent==='Find the pier'));
assert(world.includes('marine-discovery.js?v=marine1'));assert(world.includes('marineDiscovery.render(body'));assert(world.includes('marineDiscovery?.step(dt'));assert(world.includes('docks:Object.values(SHIP.DOCKS)'));const flightBranch=world.slice(world.indexOf('if(flight?.update(dt)){'),world.indexOf('flight.camera(dt);')+18);assert(/marineDiscovery\?\.cancel\(\);[\s\S]*checkpoint\?\.save\(\);flight\.camera\(dt\)/.test(flightBranch));
assert(!/\b(?:credit|reward|coins|inventory)\s*\(/.test(fs.readFileSync(path.join(__dirname,'../assets/marine-discovery.js'),'utf8')));
for(const match of world.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(match[1].trim())new vm.Script(match[1]);
console.log('PASS local per-room stamps, safe missed/aborted rounds, moving vessel blocked, reusable 3D float/fish/release, quota notice, Arabic/English UI and actual game entry');
