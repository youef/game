const fs=require('fs'),vm=require('vm'),assert=require('assert');
function fixture(path,mobile=true){
 const events={}, changes=[],canvas={addEventListener(){}}, parent={};
 const window={parent,frontierPlaying:true,addEventListener(name,cb){(events[name]??=[]).push(cb)},dispatchEvent(e){for(const cb of events[e.type]||[])cb(e)}};
 let ratio=2;const renderer={domElement:canvas,shadowMap:{},getPixelRatio:()=>ratio,setPixelRatio:x=>{ratio=x;changes.push(x)}};
 const ctx={window,document:{hidden:false},innerWidth:844,innerHeight:390,devicePixelRatio:3,location:{origin:'http://test',search:''},matchMedia:()=>({matches:mobile}),navigator:{maxTouchPoints:mobile?5:0,userAgent:''},localStorage:{getItem(){},setItem(){}},URLSearchParams,CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},Number,Math};
 vm.runInNewContext(fs.readFileSync(path,'utf8'),ctx);const q=window.createWorldQuality(renderer);
 return {q,window,ctx,changes,send(data,source=parent,origin='http://test'){window.dispatchEvent({type:'message',source,origin,data})}};
}
const next=fixture('assets/world-quality.js');const initial=next.q.getStats().ratio;
const seq=[0,250,500];
for(const t of seq){next.q.step(t);}
assert(next.q.getStats().ratio<initial);
assert.equal(next.q.getEffectiveMode(),'auto');
const baseline=next.q.getStats().ratio;
next.q.step(750);next.q.step(1000);assert.equal(next.q.getStats().ratio,baseline,'no repeated framebuffer resize during 1.8s cooldown');
next.send({type:'qafar:intro-state',active:true},{});assert(!next.window.frontierIntroPlaying);
next.send({type:'qafar:intro-state',active:true},next.window.parent,'https://wrong');assert(!next.window.frontierIntroPlaying);
next.send({type:'qafar:intro-state',active:true});assert(next.window.frontierIntroPlaying);for(let t=1000;t<40000;t+=16)assert(!next.q.shouldRender(t));
next.send({type:'qafar:intro-state',active:false});assert(next.q.shouldRender(41000));next.q.step(41000);assert.equal(next.q.getEffectiveMode(),'auto');
next.q.setMode('high');for(let t=42000;t<52000;t+=500)next.q.step(t);assert.equal(next.q.getEffectiveMode(),'high');
console.log('PASS mobile 2 x 250ms stalls: baseline ratio',initial,'candidate',baseline,'; 39s replay frame gate, sender check, resume, manual high preserved, framebuffer cooldown');
