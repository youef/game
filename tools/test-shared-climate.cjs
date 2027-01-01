const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;const root=path.resolve(__dirname,'..'),T=require(path.join(root,'vendor/three.min.js'));
require('../assets/shared-climate.js');require('../assets/atmosphere.js');require('../assets/winter.js');
const C=FrontierClimate,w=fs.readFileSync(path.join(root,'world.html'),'utf8');
const profiles=Function('window',w.slice(w.indexOf('const PRE={'),w.indexOf('const ORD='))+';return PRE;')(global);
const colorKeys=['sc','hs','hg','fc','top','hor'],newAtmos=()=>Object.fromEntries(colorKeys.map(key=>[key,new T.Color()]));
let n=0;async function test(name,f){await f();console.log('PASS '+name);n++}
const start=Date.UTC(2027,0,1,0,0,0);
(async()=>{
await test('12-profile global UTC cycle and exact 15-minute boundaries',()=>{
 for(let i=0;i<24;i++){const a=C.sample(start+i*C.SLOT),b=C.sample(start+i*C.SLOT+C.SLOT-1);assert.equal(a.current,C.cycle[i%12]);assert.equal(a.remaining,900);assert.equal(b.current,a.current);assert.equal(b.remaining,1);assert.equal(C.sample(start+(i+1)*C.SLOT).current,a.next)}
 assert.equal(C.sample(start+12*C.SLOT).current,'clear');
});
await test('two clients joining at different times and refresh rates see identical environment',()=>{
 const a=newAtmos(),b=newAtmos();
 for(let i=0;i<1500;i++)C.apply(a,profiles,C.sample(start+i*203));
 const at=start+3*C.SLOT+2*60000+12345,wx=C.sample(at);
 C.apply(a,profiles,wx);C.apply(b,profiles,C.sample(at));
 for(const key of Object.keys(a)){if(a[key]?.isColor)assert.deepEqual(a[key].toArray(),b[key].toArray());else assert.equal(a[key],b[key])}
 assert.equal(wx.current,'blizzard');assert.equal(a.cover,1);assert(a.blizzard>.99);assert(a.y>0);
});
await test('snow accumulation and melting are elapsed world-time, not joined session duration',()=>{
 const snowAt=start+2*C.SLOT,mistAt=start+4*C.SLOT,nightSnow=start+9*C.SLOT;
 assert.equal(C.sample(snowAt).cover,0);assert(C.sample(snowAt+12000).cover>.45&&C.sample(snowAt+12000).cover<.55);assert.equal(C.sample(snowAt+24000).cover,1);
 assert.equal(C.sample(mistAt).cover,1);assert(C.sample(mistAt+22000).cover<.6);assert.equal(C.sample(mistAt+45000).cover,0);
 assert.equal(C.sample(nightSnow+24000).cover,1);
});
await test('all 12 transitions are continuous including cover, solar angle, wetness and atmosphere',()=>{
 for(let i=1;i<=12;i++){
  const time=start+i*C.SLOT,a=C.apply(newAtmos(),profiles,C.sample(time-1)),b=C.apply(newAtmos(),profiles,C.sample(time));
  for(const k of Object.keys(a)){if(a[k]?.isColor){assert(a[k].toArray().every((v,j)=>Math.abs(v-b[k].toArray()[j])<.0001))}else if(k==='az')assert(Math.abs(Math.atan2(Math.sin(a[k]-b[k]),Math.cos(a[k]-b[k])))<.0001);else assert(Math.abs(a[k]-b[k])<.001,k)}
  assert(C.sample(time).blend===0);assert(C.sample(time+18000).blend===1);
 }
});
await test('storm travel is continuous through weather changes and shared storm events',()=>{
 for(let i=1;i<12;i++){const time=start+i*C.SLOT;assert(Math.abs(C.sample(time).drift-C.sample(time-1).drift)<.02)}
 let flash=0,thunder=0,id;
 for(let t=start+5*C.SLOT;t<start+6*C.SLOT;t+=50){
  const a=C.sample(t),b=C.sample(t);assert.deepEqual(a.lightning,b.lightning);
  if(a.lightning?.flash>0){flash++;id=a.lightning.id}
  if(a.lightning?.thunder)thunder++;
 }
 assert(flash>60&&thunder>150&&id);assert.equal(C.sample(start+10000).lightning,null);
});
await test('server HTTP Date corrects past/future device clock skew across rooms',async()=>{
 const actual=start+2*C.SLOT+12345;
 const newClient=(bias,room)=>{let wall=actual+bias,seen=[];const clock=C.createClock({wall:()=>wall,url:'https://example.com/index.html?room='+room,nonce:()=>room,request:async(url,opts)=>{
  seen.push(url);assert.equal(opts.method,'HEAD');assert.equal(opts.cache,'no-store');wall+=120;
  return {ok:true,headers:{get:n=>n==='date'?new Date(actual).toUTCString():null}}
 }});return {clock,seen,advance:x=>wall+=x}};
 const a=newClient(-3600000,'room-a'),b=newClient(4500000,'room-b');
 assert.notEqual(a.clock.state().current,b.clock.state().current);
 assert(await a.clock.refresh());assert(await b.clock.refresh());assert(a.clock.synchronized&&b.clock.synchronized);
 assert.equal(a.clock.state().slot,b.clock.state().slot);assert.equal(a.clock.state().cover,b.clock.state().cover);assert.equal(a.clock.state().remaining,b.clock.state().remaining);
 a.advance(1800000);b.advance(1800000);assert.deepEqual(a.clock.state(),b.clock.state());assert(!a.clock.synchronized);
 assert(a.seen[0].includes('world-clock='));
});
await test('offline fallback follows wall time, failed sync retains offset, invalid headers rejected',async()=>{
 let local=start+90000,fail=false;
 const clock=C.createClock({wall:()=>local,url:'https://example.com/index.html',request:async()=>({ok:!fail,headers:{get:n=>n==='date'?new Date(local+C.SLOT).toUTCString():null}})});
 assert.equal(clock.state().current,'clear');assert(await clock.refresh());assert.equal(clock.state().current,'clouds');
 const before=clock.now();fail=true;local+=120000;assert.equal(await clock.refresh(),false);assert.equal(clock.now(),before+120000);
 assert.equal(C.estimate('garbage',0,0,30),null);assert.equal(C.estimate(new Date(start).toUTCString(),999,0,30),null);assert.equal(C.estimate(new Date(start).toUTCString(),0,0,8000),null);
 const offline=C.createClock({wall:()=>local});assert(!offline.synchronized);assert.equal(offline.state().current,C.sample(local).current);
});
await test('concurrent clock refreshes share a single request and cache age is handled',async()=>{
 let calls=0,local=start+3000,resolve;
 const c=C.createClock({wall:()=>local,url:'https://example.com/index.html',request:()=>{calls++;return new Promise(r=>resolve=r)}});
 const a=c.refresh(),b=c.refresh();assert.equal(calls,1);
 resolve({ok:true,headers:{get:n=>n==='date'?new Date(start).toUTCString():n==='age'?'3':null}});
 assert(await a);assert(await b);assert.equal(calls,1);assert(Math.abs(c.now()-local)<=500);
});
await test('monotonic calibration resists manual device clock changes',async()=>{
 let local=start+300000,monotonic=100;
 const c=C.createClock({wall:()=>local,steady:()=>monotonic,url:'https://example.com/index.html',request:async()=>({ok:true,headers:{get:n=>n==='date'?new Date(start).toUTCString():null}})});
 assert(await c.refresh());const prior=c.now();local+=36000000;monotonic+=1000;
 assert.equal(c.now(),prior+1000);assert.equal(c.state().current,'clear');
});
await test('global weather panel and world have no local manual override or active-play timer',()=>{
 const panel=fs.readFileSync(path.join(root,'assets/weather-panel.js'),'utf8'),effect=fs.readFileSync(path.join(root,'assets/world-effects.js'),'utf8'),winter=fs.readFileSync(path.join(root,'assets/winter.js'),'utf8'),index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert(!w.includes('frontier-weather-minutes'));assert(!w.includes("selectWeather('clear')"));assert(!w.includes('forecast.advance('));
 assert(w.includes('advanceWeather();atmStep();'));assert(w.includes('weatherState.seconds;'));assert(w.includes('sharedWeather:()=>weatherState'));
 assert(w.includes('window.frontierSurvival?.structures,weatherState'));assert(w.indexOf('assets/shared-climate.js')<w.indexOf('assets/winter.js'));
 assert(!panel.includes('setMinutes'));assert(!panel.includes('choose(id)'));assert(panel.includes('forecast.synchronized'));assert(panel.includes('forecast.state()'));
 assert(effect.includes('climate?.lightning'));assert(effect.includes('lastThunder!==pulse.id'));assert(winter.includes('climate?.drift'));assert(winter.includes('A.cover??=0'));assert(index.includes("'climate15'"));assert(C.SLOT===900000);assert(panel.includes('FrontierClimate.SLOT/1000'));assert(w.includes('كل 15 دقيقة'));
});
console.log(n+' shared world climate checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
