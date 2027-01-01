const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;global.localStorage={getItem:()=>null,setItem(){}};
require('../assets/city-services.js');
class El{constructor(){this.children=[];this.dataset={};this.className='';this.disabled=false;this._text='';}
 append(...a){for(const c of a){c.parent=this;this.children.push(c)}}appendChild(n){this.append(n);return n}setAttribute(){}get isConnected(){return !!this.root||!!this.parent?.isConnected}set textContent(v){this._text=String(v)}get textContent(){return this._text+this.children.map(v=>v.textContent).join('')}querySelector(q){for(const c of this.children){if(q.startsWith('.')&&c.className.split(' ').includes(q.slice(1)))return c;const m=q.match(/^\[data-vehicle="(.+)"\]$/);if(m&&c.dataset.vehicle===m[1])return c;const r=c.querySelector(q);if(r)return r}return null}}
global.document={createElement:()=>new El};
function world(x,z,options={}){
 const S={x,y:4.2,z,fa:0,yaw:0,car:null},VEH=[],msgs=[],made=[],closed=[],removed=[];
 const model={userData:{worldModelId:'gmc'},traverse(){}};let boat=!!options.boat;
 const api={S,VEH,THREE:{},gmcP:model,nisP:{...model,userData:{worldModelId:'nissan'}},trailBike:{g:model,x:x+3,z:z+3,th:0},mapLimit:1274,isW:options.water||(()=>false),surfaceAt:options.height||(()=>4.2),resolve:options.resolve||(()=>false),resolveV(){},summonClear:options.clear||(()=>true),canSummon:()=>!options.locked,isAboard:()=>boat,leaveBoat(){if(options.canLeave)boat=false},exitCar(){S.car=null},enterCar(v){if(!options.rejectEntry)S.car=v},mkVeh(p,x,z,th){const v={g:p,x,z,th,modelId:p.userData.worldModelId};VEH.push(v);made.push(v);return v},removeVehicle(v){VEH.splice(VEH.indexOf(v),1);removed.push(v)},place(){},closeMenu(){closed.push(1)},msg:t=>msgs.push(t),menuCard:()=>new El,refreshMenu(){}};
 const svc=createCityServices(api);const body=new El;body.root=true;svc.render('garage',body);
 return {S,VEH,msgs,made,closed,removed,svc,click:id=>body.querySelector('[data-vehicle="'+id+'"]').onclick()};
}
for(const [x,z] of [[0,0],[-824,-532],[901,-471],[1100,850],[-1269,0]]){
 const t=world(x,z);assert(t.click('gmc'),x+','+z);assert(t.S.car===t.made[0]);assert(Math.hypot(t.S.x-x,t.S.z-z)<=63);assert(t.closed.length===1);assert(Math.abs(t.S.x)<1274&&Math.abs(t.S.z)<1274);
 console.log('PASS showroom click at',x,z);
}
const far=world(-824,-532,{clear:(o,p)=>Math.hypot(p.x-o.x,p.z-o.z)>24});assert(far.click('nissan'));assert(Math.hypot(far.S.x+824,far.S.z+532)>24);
const blocked=world(800,900,{clear:()=>false});assert.equal(blocked.click('gmc'),false);assert.equal(blocked.made.length,0);assert.equal(blocked.closed.length,0);
const wet=world(0,0,{water:()=>true});assert.equal(wet.click('gmc'),false);assert.equal(wet.made.length,0);
const reject=world(900,1000,{rejectEntry:true});assert.equal(reject.click('gmc'),false);assert.equal(reject.VEH.length,0);assert.equal(reject.S.x,900);assert.equal(reject.S.z,1000);assert.equal(reject.closed.length,0);
const guard=world(0,0,{locked:true});assert.equal(guard.click('gmc'),false);assert.equal(guard.made.length,0);
const afloat=world(0,0,{boat:true});assert.equal(afloat.click('gmc'),false);assert.equal(afloat.made.length,0);
const bike=world(-900,800);assert(bike.click('trail-bike'));assert(bike.S.car);
const outside=world(2500,0);assert.equal(outside.click('gmc'),false);assert.equal(outside.made.length,0);
const w=fs.readFileSync(path.resolve(__dirname,'../world.html'),'utf8');assert(w.includes('city-services.js?v=showroom21'));assert(w.includes('mapLimit:HALF-6,canSummon:'));assert(w.includes('summonClear:(from,spot,radius)'));
console.log('PASS expanded search, collision/water/boat/activity/entry rejection and actual game wiring');
