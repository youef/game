const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
const world=read('world.html'),airport=read('assets/airport.js'),survival=read('assets/survival.js');
const handlers={},counts={};
const on=(n,f)=>(handlers[n]??=[]).push(f),hit=k=>counts[k]=(counts[k]||0)+1;
const target=(editing=false,button=false)=>({closest(s){return s.includes('input,textarea')?editing?this:null:button?this:null},matches:s=>button&&s===':focus-visible'});
const event=(code,props={})=>({code,target:target(),repeat:false,preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.stopped=true},...props});
const fire=(name,e)=>{for(const fn of handlers[name]||[]){fn(e);if(e.stopped)break}return e};
const slice=(text,start,end)=>{const a=text.indexOf(start),b=text.indexOf(end,a);assert(a>=0&&b>a);return text.slice(a,b)};
const worldCode=slice(world,"document.addEventListener('focusin',e=>","\nfunction jump()");
const c={document:{addEventListener:on},window:{frontierPlaying:true},addEventListener:on,S:{dead:false,paused:false},menuOpen:false,clearInput(){hit('clear');for(const k in c.keys)c.keys[k]=0;c.locomotion.jumpHeld=false},keys:{},locomotion:{jumpHeld:false},travelPhoto:{request:()=>hit('photo')},moves:{toggleSeat(){},show(){},sprint(){}},expedition:{},switchView(){},setMenuOpen(){},setPaused(){},jump:()=>hit('jump'),gear:{collect:()=>false},toggleCityDoor:()=>false,bd:{onclick:()=>hit('interact')},bf:{onclick:()=>hit('interact')}};
vm.runInNewContext(worldCode,c);
const snowCode=slice(read('assets/snow-play.js'),"window.addEventListener('keydown',e=>","\n  return {step");
vm.runInNewContext(snowCode,{window:{addEventListener:on},collect:()=>{hit('snow-collect');return true},throwBall:()=>{hit('snow-throw');return true},buildSnowman:()=>{hit('snowman');return true}});
const island=world.match(/addEventListener\('keydown',e=>\{if\(window\.frontierPlaying&&e\.code==='KeyG'.*\}\);/)[0];
vm.runInNewContext(island,{window:c.window,addEventListener:on,islandInteract:()=>hit('island')});
const desert=read('assets/desert-quests.js').match(/addEventListener\('keydown',e=>\{if\(window\.frontierPlaying&&e\.code==='KeyH'.*\}\);/)[0];
vm.runInNewContext(desert,{window:c.window,addEventListener:on,use:()=>hit('desert')});
const lift=slice(read('assets/gathering-landmark.js'),"addEventListener('keydown',e=>{","\n   function step");
vm.runInNewContext(lift,{addEventListener:on,available:()=>true,activate:()=>hit('lift')});
const buildKey=slice(survival,"window.addEventListener('keydown',e=>","\n function local(");
vm.runInNewContext(buildKey,{window:{addEventListener:on},active:()=>true,kind:'wall',panel:false,state:{owned:['hammer']},action:()=>hit('build')});
const before=()=>JSON.stringify(counts);
// Native text input: never trigger any of the registered key actions, whether composing Arabic or not.
for(const code of ['Space','KeyW','KeyO','KeyK','KeyG','KeyH','KeyE','KeyF','KeyB','Enter','Digit1','KeyU','KeyT']){
 for(const props of [{target:target(true)},{isComposing:true},{keyCode:229},{ctrlKey:true},{defaultPrevented:true}]){
  const orig=before();fire('keydown',event(code,props));assert.equal(before(),orig,code+' escaped input protection');
 }
}
const start=before();fire('keydown',event('Space',{target:target(false,true)}));fire('keydown',event('Enter',{target:target(false,true)}));assert.equal(before(),start,'keyboard focus must retain native button activation');
fire('keydown',event('KeyO'));assert.equal(counts.photo,1);assert.equal(counts.snowman||0,0);fire('keydown',event('KeyK'));assert.equal(counts.photo,1);assert.equal(counts.snowman,1);
fire('keydown',event('KeyW'));assert.equal(c.keys.KeyW,1);fire('focusin',event('',{target:target(true)}));assert.equal(c.keys.KeyW,0);
fire('keydown',event('Space'));assert.equal(counts.jump,1);assert(c.locomotion.jumpHeld);fire('focusin',event('',{target:target(true)}));assert(!c.locomotion.jumpHeld);
fire('keydown',event('KeyG'));fire('keydown',event('KeyH'));assert.equal(counts.island,1);assert.equal(counts.desert,1);
c.window.frontierPlaying=false;fire('keydown',event('KeyO'));fire('keydown',event('KeyG'));fire('keydown',event('KeyH'));assert.equal(counts.photo,1);assert.equal(counts.island,1);assert.equal(counts.desert,1);
assert(world.includes("Capture the current view · O"));assert(read('assets/snow-play.js').includes("KeyK:buildSnowman"));
console.log('PASS actual world, snow, island, desert, lift and building key handlers: typing/IME, native buttons, held-movement cleanup, separate photo/snow controls');
// Real flight capture handlers in a separate event registry, with stubbed actions.
for(const k in handlers)delete handlers[k];
const flightCode=slice(airport,"  const controlCodes=new Set(","\n  const canvas=doc.getElementById('cv')");
const f={window:{frontierPlaying:true,addEventListener:on},doc:{addEventListener:on,hidden:false},active:true,rating:{hidden:true},picker:{hidden:true},comfort:{hidden:true},cinematic:null,boarding:false,walkZ:0,clear:()=>hit('flight-clear'),currentBoardAction:()=> 'board',interactBoard:()=>hit('board'),key:{},held:{},drag:null,gearBtn:{click:()=>hit('gear')},landBtn:{click(){}},closeComfort(){},finishCinema(){},cycleView(){},takePilotSeat(){},leave(){}};
vm.runInNewContext(flightCode,f);
for(const props of [{target:target(true)},{isComposing:true},{keyCode:229},{metaKey:true},{defaultPrevented:true}]){
 const e=event('KeyG',props);const n=counts.gear||0;fire('keydown',e);assert.equal(counts.gear||0,n);assert(!e.stopped);
}
const arrow=fire('keydown',event('ArrowUp'));assert(arrow.defaultPrevented&&f.key.ArrowUp);
f.held.up=true;fire('focusin',event('',{target:target(true)}));assert.equal(Object.keys(f.key).length,0);assert.equal(Object.keys(f.held).length,0);
f.key.ArrowUp=true;const release=fire('keyup',event('ArrowUp',{target:target(true)}));assert.equal(f.key.ArrowUp,false);assert(!release.defaultPrevented&&!release.stopped);
f.active=false;fire('keydown',event('KeyF',{target:target(true)}));assert.equal(counts.board||0,0);fire('keydown',event('KeyF'));assert.equal(counts.board,1);
console.log('PASS flight capture key input, focus reset and release without interrupting text');
