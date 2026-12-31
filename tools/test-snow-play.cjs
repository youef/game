const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;const root=path.resolve(__dirname,'..'),T=require(path.join(root,'vendor/three.min.js'));
const buttons=new Map(),keys=[];
function element(){return {dataset:{},children:[],hidden:true,disabled:false,_text:'',onclick:null,
 append(...els){this.children.push(...els);for(const el of els)if(el.id)buttons.set(el.id,el)},
 setAttribute(){},set textContent(v){this._text=v},get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}}}
global.document={createElement:element,body:element()};
global.addEventListener=(n,f)=>{if(n==='keydown')keys.push(f)};
require(path.join(root,'assets/snow-play.js'));const F=FrontierSnowPlay;
let checks=0;function test(name,f){f();console.log('PASS '+name);checks++}
const a={x:0,y:1.28,z:0},b={x:7,y:1.15,z:0};
test('arc endpoints and raised midpoint',()=>{assert.deepEqual(F.arc(a,b,0),a);assert.deepEqual(F.arc(a,b,1),b);assert(F.arc(a,b,.5).y>2);assert(F.flight(a,b)>=.32&&F.flight(a,b)<=.95)});
const peer={x:0,y:0,z:0,hp:100,vehicle:'',ride:'',swim:null};
const packet={kind:'throw',seq:1,from:a,to:b,victim:'B'};
test('network snow events accept only bounded finite nearby cosmetic packets',()=>{assert(F.validPacket(packet,peer));for(const v of [{...packet,to:{x:NaN,y:0,z:0}},{...packet,to:{x:160,y:0,z:0}},{...packet,from:{x:60,y:1,z:0}},{...packet,seq:-1},{...packet,kind:'shot'},{...packet,victim:'x'.repeat(81)}])assert(!F.validPacket(v,peer));for(const p of [{...peer,hp:0},{...peer,vehicle:'gmc'},{...peer,ride:'A'},{...peer,swim:0}])assert(!F.validPacket(packet,p));assert(F.validPacket({kind:'build',seq:2,from:a,to:{x:2,y:0,z:0}},peer));assert(!F.validPacket({kind:'build',seq:2,from:a,to:b},peer))});
test('target selection in facing cone without selecting behind or distant people',()=>{const one={...b,id:'B'},behind={x:-2,y:1,z:0,id:'C'},far={x:40,y:1,z:0,id:'D'};assert.equal(F.selectTarget(a,{x:1,z:0},[behind,far,one]),one);assert.equal(F.selectTarget(a,{x:0,z:1},[one]),null)});
test('gestures affect upper body only and blend in/out',()=>{for(const kind of ['throw','react','collect','build']){let n=0;F.pose(kind,.4,(bone,x,y,z,w)=>{assert(!/Thigh|Shin|Foot|Root/.test(bone));assert([x,y,z,w].every(Number.isFinite));assert(w>0&&w<=1);n++});assert(n>=5);F.pose(kind,0,(_,x,y,z,w)=>assert.equal(w,0))}});
function client(id,x){
 const S={x,y:0,z:0},scene=new T.Scene(),cam=new T.PerspectiveCamera();cam.position.set(x,1,0);cam.lookAt(x+10,1,0);cam.updateMatrixWorld(true);
 const state={hp:100,currency:500,cover:1,ready:true,inside:false,targets:[],events:[],messages:[],poses:[],blocked:false,wall:false};
 let time=100;const snow=F.create({T,scene,S,camera:cam,cover:()=>state.cover,ground:()=>0,ready:()=>state.ready,indoor:()=>state.inside,open:(x,y,z,r)=>!state.blocked&&!state.roadTest?.(x,z,r),gatherAllowed:(x,z)=>!state.blocked&&!state.roadTest?.(x,z,.12),line:()=>state.wall?.28:1,
  id:()=>id,pose:(...q)=>state.poses.push(q),msg:m=>state.messages.push(m),snapshot:()=>({...S,yaw:Math.PI/2,hp:state.hp}),targets:()=>state.targets,send(v){state.events.push(v)},hand:()=>new T.Vector3(S.x+.15,1.35,S.z)});
 const ui={collect:buttons.get('snowCollect'),throw:buttons.get('snowThrow'),build:buttons.get('snowBuild')};
 function advance(ms){for(let i=0;i<ms;i+=50){time+=.05;snow.step(.05,time)}}
 advance(50);return {snow,S,state,scene,ui,advance};
}
let A=client('A',0),B=client('B',7);
A.state.targets=[{...b,id:'B'}];B.state.targets=[{x:0,y:1.15,z:0,id:'A'}];
test('snow piles and snowmen actually appear on 3D scene',()=>{let visible=0;A.snow.root.traverseVisible(o=>{if(o.isMesh)visible++});assert(visible>25);assert(!A.ui.collect.hidden);assert(A.ui.throw.disabled);assert(A.ui.build.disabled)});
test('touch collect obeys cooldown and inventory cap and shows useful count',()=>{assert(A.ui.collect.onclick());const first=A.snow.inventory;assert(first>=1&&first<=3);assert(!A.ui.collect.onclick());for(let i=0;i<20;i++){A.advance(600);A.ui.collect.onclick()}assert.equal(A.snow.inventory,F.CAP);A.advance(600);assert(A.ui.collect.disabled);assert(!A.ui.build.hidden);assert.equal(A.ui.throw.textContent,'رمي');assert(document.body.children[0].textContent.includes('12/12'))});
test('touch throw winds up then launches and consumes one snowball',()=>{assert(A.ui.throw.onclick());assert.equal(A.snow.inventory,11);assert(!A.ui.throw.onclick());assert(A.state.events.length===0);A.advance(350);assert.equal(A.state.events.length,1);assert.equal(A.state.events[0].victim,'B');assert(F.validPacket(A.state.events[0],peer));assert(A.state.poses.some(p=>p[0]==='Arm.R'))});
test('simulated second client receives burst and harmless local reaction',()=>{const v=A.state.events[0];B.snow.receive(v,'A');let count=0;B.snow.peerPose('A',()=>count++);assert(count>0);B.advance(1200);assert(B.state.messages.some(m=>m.includes('بدون ضرر')));assert.equal(B.state.hp,100);assert.equal(A.state.hp,100);assert.equal(B.state.currency,500);assert(B.state.poses.some(p=>p[0]==='Arm.L'));assert.equal(B.snow.inventory,0)});
test('moving target is not forced into a reaction after leaving',()=>{B.S.x=25;B.state.messages=[];B.snow.receive(packet,'A');B.advance(1300);assert.equal(B.state.messages.length,0);assert.equal(B.state.hp,100);B.S.x=7});
test('local snowman construction spends four balls and remote peers see sculpture',()=>{A.advance(1750);assert(A.ui.build.onclick());assert.equal(A.snow.inventory,7);const v=A.state.events.at(-1);assert.equal(v.kind,'build');assert(F.validPacket(v,peer));const groups=B.snow.root.children.filter(g=>g.isGroup&&g.visible).length;B.snow.receive(v,'A');assert(B.snow.root.children.filter(g=>g.isGroup&&g.visible).length>groups);assert.equal(B.snow.inventory,0)});
test('bad placement does not spend inventory',()=>{A.advance(1700);A.state.blocked=true;const inventory=A.snow.inventory;assert(!A.ui.build.onclick());assert.equal(A.snow.inventory,inventory);A.state.blocked=false});
test('cancelled throw refunds when becoming unavailable',()=>{A.advance(1200);const inventory=A.snow.inventory;assert(A.ui.throw.onclick());A.state.ready=false;A.advance(300);assert.equal(A.snow.inventory,inventory);assert(A.ui.throw.hidden);A.state.ready=true;A.advance(1200)});
test('blocked sight does not select a person through walls',()=>{A.state.wall=true;assert(A.ui.throw.onclick());A.advance(400);assert.equal(A.state.events.at(-1).victim,'');A.state.wall=false;A.advance(1000)});
test('NPC snowball causes cosmetic surprise without touching health',()=>{const actor=new T.Group();actor.position.set(6,0,0);actor.userData.rotate=(...args)=>A.state.poses.push(args);A.scene.add(actor);A.state.targets=[{x:6,y:1.13,z:0,npc:actor}];A.state.messages=[];assert(A.ui.throw.onclick());A.advance(1300);assert(A.state.messages.some(m=>m.includes('هههه')));assert.equal(A.state.hp,100)});
test('snow controls hide when melted or indoors; keyboard ignores text fields',()=>{A.state.cover=0;A.advance(100);assert(A.ui.collect.hidden&&A.ui.throw.hidden);assert(!A.ui.collect.onclick());A.state.cover=1;A.state.inside=true;A.advance(100);assert(A.ui.collect.hidden);A.state.inside=false;A.advance(100);const before=A.snow.inventory;keys[0]({code:'KeyU',target:{closest:()=>true}});assert.equal(A.snow.inventory,before);keys[0]({code:'KeyU',target:{closest:()=>null},preventDefault(){}});assert(A.snow.inventory>before)});
test('road collection/build rejection preserves inventory, including a received build',()=>{
 const C=client('C',0);for(let i=0;i<12;i++){C.advance(600);C.ui.collect.onclick()}
 assert(C.snow.inventory>=4);const before=C.snow.inventory;
 C.state.roadTest=(x,z,r)=>Math.abs(z)<=6+r;C.advance(300);
 assert(C.ui.collect.disabled);assert(!C.ui.collect.onclick());assert(!C.ui.build.onclick());assert.equal(C.snow.inventory,before);
 const num=()=>C.snow.root.children.filter(g=>g.isGroup&&g.visible).length;
 const prior=num();C.snow.receive({kind:'build',seq:1,from:{x:0,y:1.2,z:0},to:{x:2,y:0,z:0}},'A');assert.equal(num(),prior);
 assert(C.ui.throw.onclick());C.advance(400);assert.equal(C.snow.inventory,before-1);
});
test('room clear removes transient network effects and sculptures',()=>{B.snow.clearRemote();assert(B.snow.root.children.filter(g=>g.isGroup&&g.visible).length>0);B.state.cover=0;B.advance(100);assert.equal(B.snow.root.children.filter(g=>g.isGroup&&g.visible).length,0)});
test('world integration keeps snow event separate from combat and maps mobile actions',()=>{const w=fs.readFileSync(path.join(root,'world.html'),'utf8'),m=fs.readFileSync(path.join(root,'assets/world-multiplayer.js'),'utf8'),s=fs.readFileSync(path.join(root,'assets/snow-play.js'),'utf8');assert(w.includes('FrontierSnowPlay.create'));assert(w.includes('snowPlay?.step'));assert(w.includes('worldMP.snowEvent'));assert(s.includes('row.append(b)'));assert(s.includes('snowToolbar'));const handler=m.slice(m.indexOf("ch.on('broadcast',{event:'snowplay'}"),m.indexOf("ch.on('presence',{event:'leave'}"));assert(handler.includes('validPacket'));assert(handler.includes('peer.snowSeq'));assert(!/combat|damage\(|patrol|weapon/i.test(handler));assert(!/combat\.damage|\.hp\s*=/.test(s))});
console.log(checks+' snow-day checks passed');
