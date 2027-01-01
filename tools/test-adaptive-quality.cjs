const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'assets/world-quality.js'),'utf8');
function setup({mobile=true,mode='auto',fps=30,width=844,height=390,dpr=3}={}){
 const handlers={},events=[],storage={'world-quality':mode,'world-fps':String(fps)},doc={hidden:false},win={frontierPlaying:true,addEventListener:(n,fn)=>handlers[n]=fn,dispatchEvent:e=>events.push(e.detail)};
 const r={shadowMap:{enabled:true},domElement:{addEventListener:(n,fn)=>handlers[n]=fn},ratio:1,getPixelRatio(){return this.ratio},setPixelRatio(n){this.ratio=n}};
 const location={href:'https://example.test/world.html',search:''};
 const c={window:win,document:doc,matchMedia:()=>({matches:mobile}),navigator:{maxTouchPoints:mobile?5:0,userAgent:mobile?'iPhone':'Desktop'},localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},CustomEvent:function(n,o){this.detail=o.detail},devicePixelRatio:dpr,innerWidth:width,innerHeight:height,URLSearchParams,URL,location,history:{replaceState(){}},Math};
 vm.runInNewContext(source,c);const q=win.createWorldQuality(r);
 let time=0;
 function drive(hz,seconds){let rendered=0;const frames=Math.round(hz*seconds);for(let i=0;i<frames;i++){time+=1000/hz;if(q.shouldRender(time)){q.step(time);rendered++}}return rendered}
 return {r,q,handlers,events,storage,doc,win,c,drive,jump:ms=>{time+=ms}};
}
for(const hz of [60,75,90,120,144]){
 const a=setup({fps:60});const frames=a.drive(hz,10);
 assert(Math.abs(frames-600)<=2,`${hz}Hz at 60 cap rendered ${frames}`);
 assert(a.q.getStats().fps>=58&&a.q.getStats().fps<=62);
}
for(const hz of [60,90,120,144]){
 const a=setup();const frames=a.drive(hz,10);assert(Math.abs(frames-300)<=2,`${hz}Hz at 30 cap rendered ${frames}`);
}
console.log('PASS phase-aligned 30/60 FPS on 60–144 Hz simulators');
{
 const a=setup();const start=a.r.ratio;assert.equal(a.q.getEffectiveMode(),'auto');a.drive(19,15);
 assert(a.r.ratio<start);assert.equal(a.q.getEffectiveMode(),'low');assert.equal(a.q.getMode(),'auto');assert.equal(a.storage['world-quality'],'auto');assert.equal(a.events.filter(x=>x==='low').length,1);assert(!a.r.shadowMap.enabled);
 assert(a.q.getStats().fps>=18&&a.q.getStats().fps<=20);
 a.drive(60,4);assert.equal(a.q.getEffectiveMode(),'low','no early tier oscillation');
 a.drive(60,20);assert.equal(a.q.getEffectiveMode(),'auto');assert(a.q.getStats().fps>=29&&a.q.getStats().fps<=31);
 assert.equal(a.events.filter(x=>x==='auto').length,2);
 console.log('PASS sustained low FPS reduces ratio and visual detail; recovery after stable windows, without rewriting user preference');
}
{
 const a=setup({mode:'high',fps:60});const start=a.r.ratio;a.drive(15,30);
 assert.equal(a.q.getMode(),'high');assert.equal(a.q.getEffectiveMode(),'high');assert.equal(a.r.ratio,start);assert(a.r.shadowMap.enabled);
 assert(a.q.getStats().fps===15);a.q.setMode('low');assert.equal(a.q.getEffectiveMode(),'low');assert(!a.r.shadowMap.enabled);
 a.q.setMode('ultra');assert.equal(a.q.getEffectiveMode(),'ultra');assert(a.r.shadowMap.enabled);
 console.log('PASS manual Low/High/Ultra never auto-downgrade, data still measured');
}
{
 const a=setup();a.drive(60,4);const start=a.r.ratio;const stat=a.q.getStats().fps;
 a.doc.hidden=true;assert.equal(a.q.shouldRender(999999),false);a.jump(300000);a.doc.hidden=false;a.drive(60,1);
 assert(a.r.ratio>=start);assert.equal(a.q.getEffectiveMode(),'auto');assert.equal(a.q.getStats().fps,stat);
 a.win.frontierPlaying=false;assert.equal(a.q.shouldRender(9999999),false);a.win.frontierPlaying=true;a.drive(60,3);
 assert.equal(a.q.getEffectiveMode(),'auto');a.q.setTargetFPS(60);assert.equal(a.q.getStats().fps,null);assert.equal(a.storage['world-fps'],'60');
 console.log('PASS hidden/lobby/sleep discarded, last gameplay snapshot retained, FPS change resets samples');
}
{
 const a=setup({mode:'ultra',width:1920,height:1080,dpr:3});assert(a.r.ratio**2*1920*1080<=2900000.01);
 a.c.innerWidth=2560;a.c.innerHeight=1440;a.handlers.resize();assert(a.r.ratio**2*2560*1440<=2900000.01);
 let prevented=false;a.handlers.webglcontextlost({preventDefault(){prevented=true}});assert(prevented&&!a.q.shouldRender(200));a.handlers.webglcontextrestored();assert.equal(a.q.getMode(),'ultra');assert.equal(a.q.getEffectiveMode(),'low');assert.equal(a.storage['world-quality'],'ultra');assert(a.q.getStats().recovering);
 a.drive(60,25);assert.equal(a.q.getEffectiveMode(),'low');a.q.setMode('ultra');assert.equal(a.q.getEffectiveMode(),'ultra');assert(!a.q.getStats().recovering);
 console.log('PASS render pixel budget, resize, context recovery and explicit manual restore');
}
{
 const a=setup({mobile:false,mode:'auto',fps:60});a.drive(20,20);assert.equal(a.q.getEffectiveMode(),'low');assert(!a.r.shadowMap.enabled);
 a.drive(60,25);assert.equal(a.q.getEffectiveMode(),'auto');assert(a.r.shadowMap.enabled);
 console.log('PASS desktop auto tier preserves shadow preference and restores visual detail');
}
{
 const a=setup();a.drive(4,7);assert.equal(a.q.getStats().fps,4);assert.equal(a.q.getEffectiveMode(),'low');assert.equal(a.q.getStats().slowPercent,100);
 console.log('PASS severe stalls are measured, rather than leaving a stale FPS value');
}
const world=fs.readFileSync(path.join(root,'world.html'),'utf8'),lobby=fs.readFileSync(path.join(root,'assets/frontier-lobby.js'),'utf8');
assert(world.includes('world-quality.js?v=adaptive1'));assert(world.includes('applyDetail(worldQuality.getEffectiveMode())'));assert(world.includes("window.addEventListener('world-detail',e=>applyDetail(e.detail))"));assert(world.includes('landscapeQuality?.setQuality(mode)'));assert(world.includes('prehistoric.setQuality(mode)'));
assert(lobby.includes('getStats?.()'));assert(lobby.includes('Last in-game measurement'));assert(lobby.includes('Effective detail'));
for(const m of world.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
console.log('PASS real world visual entry hooks, graphics settings and inline syntax');
