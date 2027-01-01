const assert=require('node:assert/strict');
require('../assets/airport-public-activities.js');
const A=global.FrontierAirportActivities, {POINTS:P,JOBS}=A;
const wallet={coins:0};const mem=new Map();let now=102345;const storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
const ground=()=>4.26,at=(id,car=false)=>({...P[id],y:ground(),...(car?{car:{vx:0,vz:0}}:{})});let msgs=[];
const opts={ground,clock:()=>now,storage,storageKey:'test-avatar',creditJob:(kind,token)=>A.applyReward(wallet,kind,token),notify:m=>msgs.push(m)};
let m=A.createMachine(opts);
assert.equal(m.bagAction('pack',{x:0,y:4.26,z:0}),false);
assert(m.bagAction('pack',at('homeDesk')));assert.equal(m.data.bag.mode,'packed');
assert(m.bagAction('check',at('homeDesk')));assert(!m.bagAction('claim',at('homeBelt')));
m.observeFlight({active:true,state:{grounded:true,atGate:true,speed:0}},at('homeDesk'));assert(!m.bagAction('cancel',at('homeDesk')));
m.observeFlight({active:true,state:{grounded:false,speed:40}},at('homeDesk'));assert.equal(m.data.bag.mode,'transit');
m.observeFlight({active:true,state:{grounded:true,atRegional:true,speed:0}},at('regionalBelt'));
m.observeFlight({active:false,state:{}},at('regionalBelt'));assert.equal(m.data.bag.mode,'arrived');
assert(!m.bagAction('claim',at('homeBelt')));assert(m.bagAction('claim',at('regionalBelt')));assert(!m.bagAction('claim',at('regionalBelt')));
assert(m.bagAction('stash',at('regionalBelt')));assert.equal(m.data.bag.mode,'stowed');
m=A.createMachine(opts);assert.equal(m.data.bag.mode,'stowed');
assert(m.bagAction('pack',at('regionalDesk')));assert(m.bagAction('check',at('regionalDesk')));assert(m.bagAction('cancel',at('regionalDesk')));
assert(m.bagAction('check',at('regionalDesk')));
m.observeFlight({active:true,state:{grounded:false,speed:10}},at('regionalDesk'));
m.observeFlight({active:true,state:{grounded:true,atGate:true,speed:0}},at('homeBelt'));
m.observeFlight({active:false,state:{}},{...at('homeBelt'),dead:true});assert.equal(m.data.bag.mode,'transit');
m=A.createMachine(opts);assert(m.bagAction('cancel',at('regionalDesk')));
assert(!m.startJob('checkin',at('homeBelt')));assert(m.startJob('checkin',at('homeDesk')));const token=m.data.job.token;
assert(m.jobAction('checkin',at('homeDesk')));assert(!m.jobAction('book',at('homeDesk'),m.jobChoices().correct));now+=800;
assert(!m.jobAction('book',at('homeDesk'),'WRONG'));assert(m.jobAction('book',at('homeDesk'),m.jobChoices().correct));now+=800;
assert(m.jobAction('ticket',at('homeDesk')));assert.equal(wallet.coins,8);
assert.equal(m.data.job,null);assert.equal(A.applyReward(wallet,'checkin',token).credited,false);assert.equal(wallet.coins,8);
for(const [kind,job] of Object.entries(JOBS)){
 if(kind==='checkin')continue;now+=1000;assert(m.startJob(kind,at(job.steps[0][0],kind==='taxi')));
 if(kind==='taxi')assert(!m.jobAction('pickup',{...at('taxiPick',true),car:{vx:2,vz:1}}));
 for(const [place,label,action] of job.steps){
  now+=801;assert(m.jobAction(action,at(place,kind==='taxi'),m.jobChoices()?.correct));
 }
 assert.equal(m.data.job,null);
}
assert.equal(wallet.coins,45);
assert(!A.applyReward(wallet,'__proto__',55).ok);
assert(!A.applyReward(wallet,'taxi',-1).ok);
m=A.createMachine(opts);assert.equal(m.data.job,null);
now+=2000;let blocked=true;let o={...opts,creditJob:(kind,token)=>blocked?{ok:false}:A.applyReward(wallet,kind,token)};
m=A.createMachine(o);assert(m.startJob('checkin',at('homeDesk')));now+=800;assert(m.jobAction('checkin',at('homeDesk')));now+=800;assert(m.jobAction('book',at('homeDesk'),m.jobChoices().correct));now+=800;assert(m.jobAction('ticket',at('homeDesk')));assert(m.data.job);assert(!m.cancelJob());assert.equal(wallet.coins,45);
blocked=false;m=A.createMachine(o);assert(m.finishJob(at('homeDesk')));assert.equal(wallet.coins,53);assert(!m.finishJob(at('homeDesk')));assert.equal(wallet.coins,53);
// Fail the progress-store cleanup after atomic wallet reward, then retry same token; no duplicate.
now+=2000;let failSave=false;const flaky={getItem:storage.getItem,setItem:(k,v)=>{if(failSave&&JSON.parse(v).job===null)throw Error('offline');storage.setItem(k,v)}};
m=A.createMachine({...opts,storage:flaky});assert(m.startJob('checkin',at('homeDesk')));now+=800;m.jobAction('checkin',at('homeDesk'));now+=800;m.jobAction('book',at('homeDesk'),m.jobChoices().correct);now+=800;failSave=true;m.jobAction('ticket',at('homeDesk'));assert(m.data.job);assert.equal(wallet.coins,61);failSave=false;assert(m.finishJob(at('homeDesk')));assert.equal(wallet.coins,61);
console.log('PASS baggage two-airport check-in/arrival/stow, wrong-location/repeat/death protection, 4 jobs with actual proximity/vehicle stop+answer requirements, persisted payout/retry, exact transactional reward and duplicate ledger');
// Exercise the mobile-panel event entry point with a minimal DOM adapter.
class Node {
 constructor(tag){this.tagName=tag;this.children=[];this.hidden=false;this.textContent='';this.attrs={}}
 append(...c){this.children.push(...c)}appendChild(c){this.append(c)}replaceChildren(...c){this.children=c}setAttribute(k,v){this.attrs[k]=v}
}
const doc={body:new Node('body'),head:new Node('head'),createElement:t=>new Node(t)};
const uiStorage={getItem(){return null},setItem(){}};
const avatar=at('homeDesk');let cash=25,purchased=0,clearCount=0,allow=true,flightActive=false;
const control=A.create({document:doc,S:avatar,ground,storage:uiStorage,clock:()=>now,ready:()=>allow,clear:()=>clearCount++,flight:()=>({active:flightActive}),foodBalance:()=>cash,buyFood:id=>{const item=A.PRODUCTS.find(p=>p.id===id);if(!item||cash<item.price)return {ok:false};cash-=item.price;purchased++;return {ok:true,quantity:purchased}},creditJob:()=>({ok:true,credited:true,amount:8})});
const walkTree=(node,fn)=>fn(node)?node:node.children.map(c=>walkTree(c,fn)).find(Boolean);
const byText=(text)=>walkTree(doc.body,n=>n.textContent===text),tap=(str)=>{const e=byText(str);assert(e,'missing control '+str);assert(!e.disabled,'disabled '+str);e.onclick()};
control.update(.016,1);tap('🧳 خدمات المطار');assert(control.modal);
tap('تجهيز حقيبة السفر');assert.equal(control.machine.data.bag.mode,'packed');
tap('تسليم الحقيبة للرحلة');assert.equal(control.machine.data.bag.mode,'checked');
tap('✕');assert(!control.modal);Object.assign(avatar,at('shop'));control.update(.016,2);tap('🧳 خدمات المطار');tap('🛍️ المقهى');
const coffee=walkTree(doc.body,n=>n.className?.startsWith('ap-public-product')&&n.children.some(ch=>ch.textContent==='قهوة ساخنة'));assert(coffee);coffee.onclick();tap('دفع واستلام');assert.equal(cash,15);assert.equal(purchased,1);assert(byText('تم شراء قهوة ساخنة · الكمية في أغراضك: 1'));
flightActive=true;control.update(.016,3);assert(!control.modal);
console.log('PASS UI entry, rental access, baggage panel, market product and checkout, departure auto-close');
