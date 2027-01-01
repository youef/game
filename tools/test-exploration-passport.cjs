const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
require('../assets/exploration-passport.js');
const {create,PREFIX}=global.FrontierPassport;
let room='solo',now=10000,ann=[],writes=0;
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>{writes++;store.set(k,v)}};
const points=[{id:'beach',ar:'الشاطئ',en:'Beach',x:0,z:0,r:20},{id:'city',ar:'المدينة',en:'City',x:100,z:10,r:15},{id:'bad',x:NaN,z:1,r:9},{id:'__proto__',x:1,z:2,r:1}];
const options={points,storage,room:()=>room,clock:()=>now++,announce:(...args)=>ann.push(args)};
const p=create(options);assert.equal(p.total,2);
assert.equal(p.count(),0);assert(p.track('beach'));assert.equal(p.getTarget().id,'beach');assert(!p.track('not-real'));
for(let t=0;t<=1600;t+=400)assert.equal(p.step(t,{x:1,z:2},true),null);
assert.equal(p.step(2000,{x:1,z:2},true),'beach');assert.equal(p.count(),1);assert.equal(p.getTarget(),null);assert.equal(ann.length,1);
const initialWrites=writes;for(let t=2400;t<9000;t+=400)p.step(t,{x:1,z:2},true);assert.equal(writes,initialWrites,'no repeat writes or awards');
p.track('city');assert.equal(create(options).getTarget().id,'city');
assert.equal(create(options).count(),1,'restores local visits');
p.step(9000,{x:100,z:10},true);p.step(9400,{x:100,z:10},false);
assert.equal(p.step(13000,{x:100,z:10},true),null);assert.equal(p.step(15000,{x:100,z:10},true),null,'suspended frames break dwell');
for(let t=15400;t<=17000;t+=400)p.step(t,{x:100,z:10},true);
assert.equal(p.count(),2);assert.equal(ann.length,2);assert.equal(p.getTarget(),null);
room='private-ABC123';assert.equal(p.count(),0);assert.equal(p.getTarget(),null);
p.track('beach');room='solo';assert.equal(p.count(),2);assert.equal(p.getTarget(),null);
room='public-2';store.set(PREFIX+room,'{bad json');assert.equal(p.count(),0);
store.set(PREFIX+'public-3',JSON.stringify({v:1,visited:{beach:50,city:'fake',garbage:1},target:'fake'}));room='public-3';assert.equal(p.count(),1);assert.equal(p.getTarget(),null);
room='solo';const bad=create({...options,storage:{getItem(){throw Error('denied')},setItem(){throw Error('quota')}}});assert.equal(bad.count(),0);bad.track('beach');for(let t=0;t<=2000;t+=400)bad.step(t,{x:0,z:0},true);assert.equal(bad.count(),1);
class Elem{
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.className='';this.textContent=''}
 append(...c){this.children.push(...c)}replaceChildren(...c){this.children=c}setAttribute(k,v){this.attrs[k]=String(v)}
}
const doc={createElement:tag=>new Elem(tag)},body=new Elem('div'),walk=e=>[e,...e.children.flatMap(walk)];
let tracked=null,back=false;p.render(body,{x:0,z:0},{doc,lang:'en',onTrack:v=>tracked=v,back:()=>back=true});
let nodes=walk(body);assert(nodes.some(n=>n.textContent==='Exploration passport'));assert.equal(nodes.find(n=>n.tagName==='progress').value,2);
const buttons=nodes.filter(n=>n.className.includes('passport-row'));assert.equal(buttons.length,2);buttons[1].onclick();
assert.equal(tracked.id,'city');assert.equal(walk(body).filter(n=>n.className.includes('tracked')).length,1);
walk(body).find(n=>n.className==='passport-back').onclick();assert(back);
p.render(body,{x:0,z:0},{doc,lang:'ar'});assert.equal(body.children[0].attrs.dir,'rtl');assert(walk(body).some(n=>n.textContent==='جواز الاستكشاف'));
let canvasCalls=[];const canvas=new Proxy({},{get:(o,k)=>o[k]||((...args)=>canvasCalls.push([k,...args])),set:(o,k,v)=>{o[k]=v;return true}});
p.draw(canvas,x=>150+x*30,z=>150+z*30,150);
assert(canvasCalls.some(([k,x,y])=>k==='translate'&&Math.hypot(x-150,y-150)<=128.01),'offscreen arrow clamped');
assert.equal(canvasCalls[0][0],'save');assert.equal(canvasCalls.at(-1)[0],'restore');
const html=fs.readFileSync(path.join(root,'world.html'),'utf8');
assert.match(html,/exploration-passport\.js\?v=passport1/);
assert.match(html,/passport\.render\(body,S/);assert.match(html,/passport\?\.draw\(c,mapX,mapY,m\)/);assert.match(html,/passport\?\.step\(t,S,window\.frontierPlaying&&!document\.hidden/);
assert.match(html,/room:\(\)=>window\.FrontierLand\?\.solo\?'solo':worldMP\.room\(\),points:/);
assert.match(html,/point\('ferry'.*SHIP\.DOCKS\.home\.exitX/);assert.match(html,/point\('island'.*islandDock\[1\],islandDock\[2\]/);
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].trim())new vm.Script(m[1])}
console.log('Exploration passport: local per-room persistence, two-second dwell, invalid data, suspension, storage failures, UI Arabic/English, track toggle, map edge, real world entry and syntax passed.');
