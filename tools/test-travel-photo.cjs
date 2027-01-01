const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'assets/travel-photo.js'),'utf8');
class Elem{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.className='';this.textContent='';this.hidden=false;this.classList={add:n=>this.className+=' '+n}}
 append(...c){this.children.push(...c)}replaceChildren(...c){this.children=c}setAttribute(k,v){this.attrs[k]=String(v)}
}
const jpeg=n=>'data:image/jpeg;base64,'+'A'.repeat(n),calls=[];let clock=10000,ready=true,kind='plane',lang='ar',fail=false,blocked=false,large=false,frame=false;
const worldCanvas={width:2532,height:1170};
const doc={body:new Elem('body'),createElement(tag){const e=new Elem(tag);if(tag==='canvas'){e.getContext=(type,opts)=>{assert.equal(type,'2d');assert.equal(opts.alpha,false);return {drawImage(src,x,y,w,h){assert(frame,'copy must occur after draw in the same frame');assert.equal(src,worldCanvas);calls.push(['draw',w,h]);if(blocked)throw Error('security')}}};e.toDataURL=(type,q)=>{assert.equal(type,'image/jpeg');calls.push(['encode',q]);return jpeg(large&&q>.55?200000:128)}}return e}};
const store=new Map();let writes=0;
const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');writes++;store.set(k,v)}};
let notices=[],timers=new Map(),timer=0;
const context={window:{setTimeout:f=>{timers.set(++timer,f);return timer},clearTimeout:i=>timers.delete(i)},Date,Math};vm.runInNewContext(source,context);
const {create,KEY,MAX}=context.window.FrontierTravelPhoto;
const opts={canvas:worldCanvas,doc,storage,ready:()=>ready,kind:()=>kind,lang:()=>lang,now:()=>clock,icon:()=>'<svg/>',onNotice:s=>notices.push(s)};
const album=create(opts);assert.equal(album.count(),0);assert.equal(album.afterRender(),false);assert.equal(calls.length,0);
function runFrame(){frame=true;try{return album.afterRender()}finally{frame=false}}
assert(album.request());assert(!album.request());assert.equal(calls.length,0);assert(runFrame());assert.equal(album.count(),1);assert.deepEqual(calls[0],['draw',960,444]);assert.equal(album.read()[0].kind,'plane');assert.equal(writes,1);assert(notices.at(-1).includes('حُفظت'));
assert(!album.request(),'debounce');assert(!runFrame());assert.equal(writes,1);
clock+=800;kind='ship';large=true;assert(album.request());assert(runFrame());assert.equal(album.read()[0].kind,'ship');assert(calls.some(([k,v])=>k==='encode'&&v===.55));large=false;
const restored=create(opts);assert.equal(restored.count(),2);assert.equal(restored.read()[1].kind,'plane');
clock+=800;assert(album.request());clock+=1300;assert(!runFrame(),'expired stale frame');assert.equal(album.count(),2);
assert(album.request());album.cancel();assert(!runFrame());ready=false;assert(!album.request());ready=true;
blocked=true;assert(album.request());assert(!runFrame());assert.equal(album.count(),2);blocked=false;
fail=true;assert(album.request());assert(!runFrame());assert.equal(album.count(),2);fail=false;
for(let i=2;i<MAX;i++){clock+=800;kind='land';assert(album.request());assert(runFrame())}
assert.equal(album.count(),MAX);clock+=800;assert(!album.request());assert.equal(album.count(),MAX);assert(notices.at(-1).includes('ممتلئ'));
const walk=e=>[e,...e.children.flatMap(walk)],body=new Elem('aside');let take=0,back=0;album.render(body,{take:()=>take++,back:()=>back++});let nodes=walk(body);
assert(nodes.some(e=>e.textContent==='ألبوم الرحلات'));assert.equal(nodes.filter(e=>e.tag==='img').length,MAX);
assert(nodes.find(e=>e.className.includes('photo-take')).disabled);const link=nodes.find(e=>e.tag==='a');assert(link.href.startsWith('data:image/jpeg;base64,'));assert.match(link.download,/^adventure-p[0-9-]+\.jpg$/);
let del=nodes.find(e=>e.attrs['aria-label']==='حذف الصورة');del.onclick();assert.equal(album.count(),MAX);assert.equal(del.attrs['aria-label'],'تأكيد حذف الصورة');del.onclick();assert.equal(album.count(),MAX-1);
nodes=walk(body);assert(!nodes.find(e=>e.className.includes('photo-take')).disabled);nodes.find(e=>e.className.includes('photo-take')).onclick();nodes.find(e=>e.className==='photo-back').onclick();assert.equal(take,1);assert.equal(back,1);
lang='en';album.render(body);assert.equal(body.children[0].attrs.dir,'ltr');assert(walk(body).some(e=>e.textContent==='Travel album'));
const original=album.read()[0];store.set(KEY,JSON.stringify({v:1,photos:[original,{...original,id:'bad',data:'javascript:alert(1)'},original]}));assert.equal(album.count(),1);
store.set(KEY,'not-json');assert.equal(album.read(),null);assert(!album.request());
const world=fs.readFileSync(path.join(root,'world.html'),'utf8'),flight=fs.readFileSync(path.join(root,'assets/airport.js'),'utf8');
assert(world.includes('travel-photo.js?v=album1'));assert.equal((world.match(/expedition\.render\(R\);travelPhoto\?\.afterRender\(\)/g)||[]).length,2);
assert(!world.includes('preserveDrawingBuffer:true'));assert(world.includes('travelPhoto.render(body'));assert(world.includes("e.code==='KeyO'&&!e.repeat"));assert(world.includes('photo:()=>travelPhoto?.request()'));assert(world.includes("flight?.active?'plane':aboard?'ship':S.car?'car'"));
assert(flight.includes("if(c.photo)addOption('flightCameraGrid','photo'"));assert(flight.includes('closeComfort();c.photo()'));
for(const m of world.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new vm.Script(m[1]);
console.log('PASS next-frame copy, mobile 960px JPEG budget, flight/ship context, quality fallback, debounce, cancel, full and quota handling, restored album, two-step deletion, download, bilingual UI, both actual rendering entry points and no preserved GPU buffer');
