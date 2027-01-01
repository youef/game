/* Fictional airport public activities. Original arcade jobs, baggage and ambient effects. */
(function(){
 'use strict';
 const ROOT=typeof window==='undefined'?globalThis:window;
 const P={
  homeDesk:{x:-814,z:-565,r:3.7,name:'كاونتر تسجيل الأمتعة'},homeBelt:{x:-805,z:-521.8,r:3.5,name:'سير استلام الأمتعة'},
  regionalDesk:{x:876,z:-502,r:4.4,name:'كاونتر مطار الواحة'},regionalBelt:{x:876,z:-477,r:4.4,name:'منطقة استلام حقائب الواحة'},
  helpDesk:{x:-811.4,z:-531.4,r:3.6,name:'خدمة المسافرين'},shop:{x:-816,z:-526.8,r:3.1,name:'مقهى الرحلة'},
  taxiPick:{x:-834,z:-515,r:7.5,name:'موقف ركاب الأجرة'},taxiDrop:{x:-833,z:-549,r:7.2,name:'إنزال الركاب أمام الصالة'}
 };
 const JOBS=Object.freeze({
  checkin:Object.freeze({name:'موظف تسجيل الركاب',icon:'🪪',pay:8,description:'استقبل مسافراً وطابق حجزه الخيالي وسلّمه بطاقة اللعبة.',steps:[['homeDesk','استقبال المسافر','checkin'],['homeDesk','اختيار رقم الحجز','book'],['homeDesk','تسليم بطاقة اللعبة','ticket']]}),
  luggage:Object.freeze({name:'مساعد الأمتعة',icon:'🧳',pay:12,description:'خذ حقيبة خدمة من السير وسلّمها لمكتب المسافرين مرتين.',steps:[['homeBelt','استلام حقيبة خدمة','take'],['helpDesk','تسليم الحقيبة الأولى','deliver'],['homeBelt','استلام حقيبة خدمة','take'],['helpDesk','تسليم الحقيبة الثانية','deliver']]}),
  shop:Object.freeze({name:'موظف متجر',icon:'☕',pay:9,description:'جهز طلبيْ مشروبات ووجبات لشخصيات اللعبة في المقهى.',steps:[['shop','استقبال طلب الزبون الأول','order'],['shop','اختيار المنتج الأول','serve'],['shop','استقبال طلب الزبون الثاني','order'],['shop','اختيار المنتج الثاني','serve']]}),
  taxi:Object.freeze({name:'سائق أجرة',icon:'🚕',pay:16,description:'قد مركبة اللعبة إلى موقف الأجرة، ثم أنزل الراكب أمام الصالة.',steps:[['taxiPick','ركوب الراكب','pickup'],['taxiDrop','إنزال الراكب عند الصالة','drop']]})
 });
 const PRODUCTS=Object.freeze([
  Object.freeze({id:'water',icon:'💧',name:'مياه معدنية',detail:'عبوة 500 مل',price:5,category:'drink'}),
  Object.freeze({id:'juice',icon:'🍊',name:'عصير برتقال',detail:'عصير بارد',price:12,category:'drink'}),
  Object.freeze({id:'coffee',icon:'☕',name:'قهوة ساخنة',detail:'كوب ورقي',price:10,category:'drink'}),
  Object.freeze({id:'sandwich',icon:'🥪',name:'ساندويتش دجاج',detail:'وجبة طازجة',price:22,category:'food'}),
  Object.freeze({id:'croissant',icon:'🥐',name:'كرواسون زبدة',detail:'مخبوزات',price:14,category:'food'})
 ]);
 const CATEGORIES=[['all','كل المنتجات'],['drink','المشروبات'],['food','الوجبات']];
 const BAG_MODES=new Set(['none','packed','checked','transit','arrived','claimed','stowed']);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=n=>Number.isFinite(n);
 const own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
 function applyReward(state,kind,token){
  if(!state||!own(JOBS,kind)||!Number.isSafeInteger(token)||token<1||!finite(state.coins))return {ok:false,reason:'مكافأة غير صالحة'};
  const ledger=state.airportJobs&&typeof state.airportJobs==='object'&&!Array.isArray(state.airportJobs)?state.airportJobs:{};
  if(Number(ledger[kind])>=token)return {ok:true,credited:false,balance:state.coins,amount:0};
  const amount=JOBS[kind].pay;
  if(state.coins>Number.MAX_SAFE_INTEGER-amount)return {ok:false,reason:'الرصيد عند الحد الأقصى'};
  state.airportJobs=ledger;ledger[kind]=token;state.coins+=amount;
  return {ok:true,credited:true,balance:state.coins,amount};
 }
 function airportAt(s){if(!s)return null;if(s.x>=765&&s.x<=927&&s.z>=-832&&s.z<=-346)return 'regional';if(s.x>=-838&&s.x<=-640&&s.z>=-850&&s.z<=-330)return 'home';return null}
 function desk(id){return id==='regional'?'regionalDesk':'homeDesk'}
 function belt(id){return id==='regional'?'regionalBelt':'homeBelt'}
 function isNear(s,id,ground,carMode=false){
  const p=P[id];if(!s||!p||s.dead||s.over||s.paused)return false;
  if(carMode){if(!s.car||Math.hypot(s.car.vx||0,s.car.vz||0)>.95)return false}
  else if(s.car)return false;
  return Math.hypot(s.x-p.x,s.z-p.z)<=p.r&&Math.abs((s.y??ground(s.x,s.z))-ground(s.x,s.z))<(carMode?3.4:1.6);
 }
 function blank(){return {bag:{mode:'none',tag:'',origin:null,destination:null,seenAir:false},job:null,lastToken:0,audio:false}}
 function sanitise(raw){
  const s=blank();
  if(raw?.bag&&BAG_MODES.has(raw.bag.mode))s.bag={
   mode:raw.bag.mode,tag:typeof raw.bag.tag==='string'&&/^BG-\d{4}$/.test(raw.bag.tag)?raw.bag.tag:'',
   origin:['home','regional'].includes(raw.bag.origin)?raw.bag.origin:null,destination:['home','regional'].includes(raw.bag.destination)?raw.bag.destination:null,seenAir:!!raw.bag.seenAir
  };
  if(raw?.job&&own(JOBS,raw.job.kind)&&Number.isSafeInteger(raw.job.token)&&raw.job.token>0){
   const j=raw.job;
   s.job={kind:j.kind,token:j.token,stage:clamp(Math.floor(Number(j.stage)||0),0,JOBS[j.kind].steps.length),updated:Math.max(0,Number(j.updated)||0)};
  }
  if(Number.isSafeInteger(raw?.lastToken)&&raw.lastToken>0)s.lastToken=raw.lastToken;
  if(s.job)s.lastToken=Math.max(s.lastToken,s.job.token);s.audio=raw?.audio===true;return s;
 }
 function createMachine(c={}){
  const clock=typeof c.clock==='function'?c.clock:()=>Date.now(),ground=c.ground||(()=>4.26),emit=(msg,event)=>c.notify?.(msg,event);
  let data=blank(),loadedKey=null,wasFlight=false,flightParked=null,prevActive=false;
  const storage=c.storage??(()=>{try{return ROOT.localStorage}catch{return null}})();
  function key(){
   const k=typeof c.storageKey==='function'?c.storageKey():c.storageKey;
   return typeof k==='string'&&k?k:'frontier-airport-public-v1'+(ROOT.FrontierLand?.online&&ROOT.FrontierLand.uid?':'+ROOT.FrontierLand.uid:'');
  }
  function load(){
   const k=key();if(k===loadedKey)return;
   loadedKey=k;data=blank();try{data=sanitise(JSON.parse(storage?.getItem(k)||'null'))}catch{}
   wasFlight=false;flightParked=null;prevActive=false;
  }
  function save(){try{storage?.setItem(loadedKey||key(),JSON.stringify(data));return true}catch{return !storage}}
  function patch(fn){load();const prev=JSON.stringify(data);fn();if(save())return true;data=sanitise(JSON.parse(prev));emit('تعذر حفظ النشاط، حاول مجدداً','error');return false}
  function bagAction(action,s){
   load();const b=data.bag,at=airportAt(s),nearDesk=at&&isNear(s,desk(at),ground),nearBelt=at&&isNear(s,belt(at),ground);
   if(action==='pack'&&['none','stowed'].includes(b.mode)&&nearDesk){
    if(!patch(()=>{data.bag={mode:'packed',tag:'BG-'+String(clock()%10000).padStart(4,'0'),origin:at,destination:null,seenAir:false}}))return false;
    emit('جهزت حقيبة السفر وحصلت على بطاقة الأمتعة','bag');return true;
   }
   if(action==='check'&&['packed','claimed'].includes(b.mode)&&nearDesk){
    if(!patch(()=>Object.assign(data.bag,{mode:'checked',origin:at,destination:null,seenAir:false})))return false;
    emit('تم تسليم الحقيبة للرحلة · احتفظ برقم الاستلام','tag');return true;
   }
   if(action==='claim'&&b.mode==='arrived'&&at===b.destination&&nearBelt){
    if(!patch(()=>{data.bag.mode='claimed'}))return false;
    emit('استلمت حقيبتك '+b.tag+' من سير الأمتعة','bag');return true;
   }
   if(action==='stash'&&['packed','claimed'].includes(b.mode)&&at&&(nearDesk||nearBelt)){
    if(!patch(()=>{data.bag.mode='stowed'}))return false;emit('تم حفظ الحقيبة ضمن أغراضك','bag');return true;
   }
   if(action==='cancel'&&['checked','transit'].includes(b.mode)&&!wasFlight&&at===b.origin&&nearDesk){
    if(!patch(()=>Object.assign(data.bag,{mode:'packed',destination:null,seenAir:false})))return false;emit('أعيدت الحقيبة إليك','bag');return true;
   }
   return false;
  }
  function observeFlight(f,s){
   load();const active=!!f?.active,st=f?.state,b=data.bag;
   wasFlight=active;
   if(active&&!prevActive)flightParked=null;
   if(active&&st&&st.grounded===false&&['checked','transit'].includes(b.mode)&&!b.seenAir){patch(()=>Object.assign(data.bag,{mode:'transit',seenAir:true}));flightParked=null}
   if(active&&st&&st.grounded&&Number(st.speed||0)<1&&!st.taxi&&!st.parkingHome&&!st.parkingRegional){
    const final=st.atRegional?'regional':st.atGate?'home':null;
    if(final&&data.bag.seenAir&&data.bag.mode==='transit')flightParked=final;
   }
   if(!active&&prevActive&&flightParked&&!s?.dead&&['checked','transit'].includes(data.bag.mode)&&data.bag.seenAir){
    const final=airportAt(s);
    if(final===flightParked&&patch(()=>Object.assign(data.bag,{mode:'arrived',destination:final})))emit('وصلت حقيبة '+data.bag.tag+' إلى منطقة استلام الأمتعة','announcement');
   }
   if(!active)flightParked=null;
   prevActive=active;
  }
  function next(job=data.job){if(!job)return null;const j=JOBS[job.kind],s=j.steps[job.stage];return s?{point:s[0],title:s[1],action:s[2],...P[s[0]]}:null}
  function jobChoices(job=data.job){
   if(!job)return null;const n=next(job);if(!n)return null;
   if(n.action==='book'){
    const num=100+job.token%800,correct='FD-'+num;
    return {question:'مطابقة الحجز الخيالي: '+correct,options:[correct,'FD-'+(num+7),'FD-'+(num-4)].sort(),correct};
   }
   if(n.action==='serve'){
    const item=PRODUCTS[(job.token+job.stage*3)%PRODUCTS.length],options=[item,PRODUCTS[(PRODUCTS.indexOf(item)+1)%PRODUCTS.length],PRODUCTS[(PRODUCTS.indexOf(item)+3)%PRODUCTS.length]];
    return {question:'طلب الزبون: '+item.name,options:options.sort((a,b)=>a.id.localeCompare(b.id)).map(p=>({id:p.id,label:p.icon+' '+p.name})),correct:item.id};
   }
   return null;
  }
  function startJob(kind,s){
   load();if(!own(JOBS,kind)||data.job||!isNear(s,JOBS[kind].steps[0][0],ground,kind==='taxi'))return false;
   const token=Math.max(Math.floor(clock()),data.lastToken+1);if(!Number.isSafeInteger(token)||token<1)return false;
   if(!patch(()=>{data.job={kind,token,stage:0,updated:Math.max(0,clock()-1000)};data.lastToken=token}))return false;
   emit('بدأ عملك: '+JOBS[kind].name,'start');return true;
  }
  function finishJob(s){
   load();const job=data.job;if(!job||job.stage<JOBS[job.kind].steps.length)return false;
   const last=JOBS[job.kind].steps.at(-1);if(!isNear(s,last[0],ground,job.kind==='taxi'))return false;
   const r=c.creditJob?.(job.kind,job.token);
   if(!r?.ok){emit('المكافأة جاهزة، انتظر الحفظ ثم اضغط صرف المكافأة','error');return false}
   // The wallet separately records the same job token atomically. Even if this cleanup save fails,
   // retrying token payout only returns already-paid, never another coin credit.
   if(!patch(()=>{data.job=null}))return false;
   emit(r.credited?'أحسنت! أضيفت '+r.amount+' عملة إلى محفظتك':'تم تأكيد صرف المكافأة السابقة','reward');return true;
  }
  function jobAction(action,s,selection){
   load();const job=data.job;if(!job)return false;
   if(action==='claim')return finishJob(s);
   const n=next(job);if(!n||action!==n.action||!isNear(s,n.point,ground,job.kind==='taxi'))return false;
   if(clock()-job.updated<650){emit('انتظر لحظة ثم أكمل المرحلة التالية','error');return false}
   const ch=jobChoices(job);
   if(ch&&selection!==ch.correct){emit('اختيار غير مطابق. اقرأ طلب الزبون وحاول مجدداً','error');return false}
   if(!patch(()=>{data.job.stage++;data.job.updated=clock()}))return false;
   emit(n.action==='take'?'حملت حقيبة خدمة':n.action==='deliver'?'سلّمت الحقيبة':n.action==='serve'?'تم تجهيز الطلب':n.action==='pickup'?'الراكب ينتظر توصيلة الصالة':n.action==='drop'?'وصل الراكب إلى الصالة':n.title,'stage');
   if(data.job.stage===JOBS[job.kind].steps.length)finishJob(s);
   return true;
  }
  function cancelJob(){load();const job=data.job;if(!job||job.stage===JOBS[job.kind].steps.length)return false;return patch(()=>{data.job=null})}
  function setAudio(on){load();return patch(()=>{data.audio=!!on})}
  load();
  return {load,get data(){load();return data},bagAction,observeFlight,startJob,jobAction,jobChoices,finishJob,cancelJob,setAudio,next,isNear:(s,id,car)=>isNear(s,id,ground,car)};
 }
 function createAudio(){
  let ctx=null,master=null,noise=null,ambience=null,ambientGain=null,enabled=false,lastPA=-Infinity,near=false,lastDoor=-Infinity,lastCar=-Infinity,nearDoor=false,nearCar=false;
  function unlock(){
   const Audio=ROOT.AudioContext||ROOT.webkitAudioContext;if(!Audio)return false;
   try{
    if(!ctx){
     ctx=new Audio();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
     noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const a=noise.getChannelData(0);let smooth=0,seed=721;
     for(let i=0;i<a.length;i++){seed=(((Math.imul(seed,1664525)+1013904223)>>>0));smooth=.88*smooth+(.12*((seed/4294967296)*2-1));a[i]=smooth}
     ambience=ctx.createBufferSource();ambience.buffer=noise;ambience.loop=true;
     const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=410;
     ambientGain=ctx.createGain();ambientGain.gain.value=.035;ambience.connect(low);low.connect(ambientGain);ambientGain.connect(master);ambience.start();
    }
    const resumed=ctx.resume?.();resumed?.catch?.(()=>{});
    enabled=true;return true;
   }catch{return false}
  }
  function mute(){enabled=false;if(ctx)master.gain.setTargetAtTime(0,ctx.currentTime,.14)}
  function burst(type){
   if(!ctx||!enabled||!near)return;
   const t=ctx.currentTime;
   try{
    if(type==='tag'||type==='reward'||type==='stage'){
     // Single short scanner confirmation tone; no music or melody.
     const osc=ctx.createOscillator(),g=ctx.createGain();osc.type='sine';osc.frequency.value=type==='reward'?740:540;
     g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.055,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.15);osc.connect(g);g.connect(master);osc.start(t);osc.stop(t+.16);osc.onended=()=>{osc.disconnect();g.disconnect()};
    }else{
     const s=ctx.createBufferSource();s.buffer=noise;const filter=ctx.createBiquadFilter();filter.type=type==='car'?'lowpass':'bandpass';filter.frequency.value=type==='car'?150:type==='door'?570:1200;filter.Q.value=.9;
     const g=ctx.createGain(),length=type==='car'?1.7:type==='door'?.72:.28;
     g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(type==='car'?.065:.045,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+length);
     s.connect(filter);filter.connect(g);g.connect(master);s.start();s.stop(t+length);s.onended=()=>{s.disconnect();filter.disconnect();g.disconnect()};
    }
   }catch{}
  }
  function announcement(text){
   if(!enabled||!near||!ROOT.speechSynthesis||!ROOT.SpeechSynthesisUtterance||ROOT.speechSynthesis.speaking)return;
   try{const u=new ROOT.SpeechSynthesisUtterance(text);u.lang='ar-SA';u.rate=.93;u.volume=.35;ROOT.speechSynthesis.speak(u)}catch{}
  }
  function update(now,s,active){
   const airport=airportAt(s);near=!!airport&&!active&&!s?.dead&&!s?.over&&!s?.paused;
   if(!ctx||!enabled)return;
   master.gain.setTargetAtTime(near?.78:0,ctx.currentTime,.25);
   if(!near)return;
   const door=airport==='home'&&([-550,-532].some(z=>Math.hypot(s.x+823.5,s.z-z)<3.3));
   const car=airport==='home'&&Math.hypot(s.x+833,s.z+550)<14;
   if(door&&!nearDoor&&now-lastDoor>5){lastDoor=now;burst('door')}
   if(car&&!nearCar&&now-lastCar>7){lastCar=now;burst('car')}
   nearDoor=door;nearCar=car;
   if(now-lastPA>55){lastPA=now;announcement(airport==='home'?'أهلاً بكم في المطار. يرجى مراجعة لوحة الرحلات ومراجعة رقم الأمتعة عند الوصول.':'أهلاً بكم في مطار الواحة. نتمنى لكم إقامة ممتعة.')}
  }
  return {unlock,mute,update,burst,announcement,get enabled(){return enabled}};
 }
 function create(c){
  const {T,scene,S}=c,doc=c.document||(typeof document==='undefined'?null:document);
  const audio=createAudio(),notify=(m,e)=>{c.msg?.(m);if(e==='announcement')audio.announcement(m);else audio.burst(e)};
  const machine=createMachine({ground:c.ground,storage:c.storage,storageKey:c.storageKey,clock:c.clock,notify,creditJob:c.creditJob});
  let tab='travel',category='all',selected=null,receipt='',paying=false,lastFrame=-Infinity,lastSignature='',opened=false;
  const root=T&&scene?new T.Group():null;let bagModel=null,claimModel=null,pin=null;
  if(root){root.name='Interactive airport public bag and job marker';root.visible=false;scene.add(root);
   const dark=new T.MeshStandardMaterial({color:0x253b4e,roughness:.58}),zip=new T.MeshStandardMaterial({color:0xa8b1b3,metalness:.45,roughness:.43});
   bagModel=new T.Group();bagModel.name='Player rolling suitcase';
   const box=(w,h,d,mat,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);bagModel.add(o);return o};
   box(.48,.55,.26,dark,0,.35,0);box(.51,.042,.27,zip,0,.43,0);for(const x of [-.18,.18]){box(.035,.27,.031,zip,x,.78,0);box(.08,.09,.28,dark,x,.05,0)}box(.39,.045,.042,zip,0,.92,0);box(.11,.08,.006,new T.MeshStandardMaterial({color:0xe4bb5d}),.10,.43,.135);
   root.add(bagModel);bagModel.visible=false;claimModel=bagModel.clone(true);claimModel.name='Arriving passenger suitcase';claimModel.visible=false;root.add(claimModel);
   pin=new T.Group();const mat=new T.MeshBasicMaterial({color:0xf5c75d,transparent:true,opacity:.86,depthWrite:false});
   const ring=new T.Mesh(new T.RingGeometry(.54,.70,30),mat);ring.rotation.x=-Math.PI/2;ring.position.y=.04;pin.add(ring);
   const turn=new T.Mesh(new T.OctahedronGeometry(.18),mat);turn.position.y=.85;pin.add(turn);root.add(pin);pin.visible=false;
  }
  let ui=null,toggle=null,panel=null,body=null,heading=null,quick=null;
  function createUI(){
   if(!doc||!doc.body||ui)return;
   const style=doc.createElement('style');style.id='airportPublicStyles';style.textContent=`
    .ap-public-launch{position:fixed;left:max(10px,env(safe-area-inset-left));bottom:max(27vh,137px);z-index:49;display:flex;align-items:center;gap:7px;padding:9px 13px;border:1px solid #c6aa6e;border-radius:15px;background:#182b35eb;color:#ffefc5;font:700 13px system-ui;box-shadow:0 5px 20px #0005;max-width:165px;text-align:right;touch-action:manipulation}
    .ap-public-launch[hidden],#airportPublicPanel[hidden]{display:none!important}
    #airportPublicPanel{position:fixed;inset:0;z-index:89;background:#070e17b8;display:flex;align-items:center;justify-content:center;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right));box-sizing:border-box;backdrop-filter:blur(8px);direction:rtl;font:14px system-ui,sans-serif;color:#eaf6f8;touch-action:pan-y}
    .ap-public-card{width:min(620px,100%);max-height:88dvh;overflow:auto;background:linear-gradient(155deg,#1b2935,#11232c);border:1px solid #58737a;border-radius:22px;padding:18px;box-shadow:0 12px 50px #0008;overscroll-behavior:contain}
    .ap-public-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:15px}.ap-public-head h2{margin:2px 0;font-size:22px;color:#fff4d9}.ap-public-head p{margin:4px 0;color:#9bc2c9;font-size:12px}
    .ap-public-card button{font:inherit;cursor:pointer;border:1px solid #53727b;background:#253a46;color:#f4f9fc;border-radius:11px;min-height:42px;padding:9px 12px;touch-action:manipulation}.ap-public-card button:disabled{opacity:.45;cursor:not-allowed}
    .ap-public-card button.primary{background:#d8b960;border-color:#f0d88c;color:#1b2c35;font-weight:800}.ap-public-card .selected{border-color:#f0d27e;color:#f8db91;background:#374849}
    .ap-public-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.ap-public-tabs button{flex:1;min-width:90px}.ap-public-content{display:grid;gap:9px}.ap-public-status{background:#243942;border-radius:13px;border:1px solid #3d5d68;padding:12px;line-height:1.7}
    .ap-public-title{font-weight:800;color:#ffe7a3;font-size:16px}.ap-public-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.ap-public-row>.grow{flex:1;min-width:120px}.ap-public-muted{font-size:12px;color:#aac4ca;line-height:1.6}
    .ap-public-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ap-public-product{display:grid;text-align:right;gap:4px}.ap-public-product span:first-child{font-size:26px}.ap-public-product b{color:#ffdda0}
    .ap-public-receipt{border-radius:10px;padding:8px 11px;background:#25463c;color:#c2f2d8;font-weight:600}
    @media(max-height:500px){.ap-public-card{max-height:93dvh;padding:10px}.ap-public-head{margin-bottom:7px}.ap-public-head h2{font-size:18px}.ap-public-launch{bottom:104px}}
   `;doc.head?.appendChild(style);
   toggle=doc.createElement('button');toggle.type='button';toggle.className='ap-public-launch';toggle.hidden=true;toggle.title='خدمات المطار';toggle.setAttribute('aria-label','خدمات المطار');toggle.textContent='🧳 خدمات المطار';
   panel=doc.createElement('section');panel.id='airportPublicPanel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','خدمات المطار');
   ui=doc.createElement('div');ui.className='ap-public-card';panel.appendChild(ui);
   toggle.onclick=()=>open('travel');doc.body.append(toggle,panel);
   ROOT.addEventListener?.('keydown',e=>{if(opened&&e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();close()}},true);
  }
  function allowed(){
   return (c.ready?c.ready():!S.dead&&!S.over&&!S.paused)&&!c.flight?.()?.active&&!c.flight?.()?.modal;
  }
  function open(which='travel'){
   if(!allowed()||(!airportAt(S)&&!machine.data.job))return false;
   createUI();if(!ui)return false;opened=true;tab=['travel','jobs','market'].includes(which)?which:'travel';receipt='';c.clear?.();panel.hidden=false;render(true);return true;
  }
  function close(){opened=false;if(panel)panel.hidden=true;c.clear?.();lastSignature=''}
  function element(tag,text,cls){const a=doc.createElement(tag);if(text!==null&&text!==undefined)a.textContent=text;if(cls)a.className=cls;return a}
  function button(text,action,disabled=false,kind=''){const b=element('button',text,kind);b.type='button';b.disabled=!!disabled;b.onclick=action;return b}
  const near=(id,car)=>machine.isNear(S,id,car);
  function positionHint(id){const p=P[id];if(!p)return '';const d=Math.round(Math.hypot(S.x-p.x,S.z-p.z));return p.name+(d>p.r?' · '+d+' متر':' · في النطاق')}
  function group(title,sub){const d=element('div',null,'ap-public-status');d.append(element('div',title,'ap-public-title'),element('div',sub,'ap-public-muted'));return d}
  function travelView(){
   const b=machine.data.bag,at=airportAt(S),names={none:'لا توجد حقيبة سفر',packed:'حقيبتك معك',checked:'تم تسليم الحقيبة',transit:'الحقيبة في الرحلة',arrived:'الحقيبة في منطقة الأمتعة',claimed:'تم استلام الحقيبة',stowed:'الحقيبة محفوظة'};
   const d=group('🧳 '+names[b.mode],(b.tag?'بطاقة الأمتعة '+b.tag+' · ':'')+(b.mode==='arrived'?'توجه إلى '+(b.destination==='regional'?'مطار الواحة':'مطار عرعر')+' لاستلام حقيبتك.':'احمل حقيبتك، سلّمها قبل الرحلة واستلمها بعد الهبوط.'));
   const row=element('div',null,'ap-public-row');
   function act(label,id,point){row.append(button(label,()=>{if(machine.bagAction(id,S))receipt='تم '+label;render(true)},!point||!near(point),'primary'))}
   if(['none','stowed'].includes(b.mode))act('تجهيز حقيبة السفر','pack',at&&desk(at));
   if(['packed','claimed'].includes(b.mode)){act('تسليم الحقيبة للرحلة','check',at&&desk(at));row.append(button('حفظ الحقيبة',()=>{machine.bagAction('stash',S);render(true)},!at||!near(desk(at))&&!near(belt(at))))}
   if(['checked','transit'].includes(b.mode))row.append(button('استرجاع الحقيبة قبل السفر',()=>{machine.bagAction('cancel',S);render(true)},at!==b.origin||!near(desk(b.origin))));
   if(b.mode==='arrived')act('استلام الحقيبة من السير','claim',at===b.destination?belt(at):null);
   d.append(row);body.append(d);
   if(at)body.append(element('div',positionHint(['arrived','claimed'].includes(b.mode)?belt(at):desk(at)),'ap-public-muted'));
  }
  function jobsView(){
   body.append(element('div','وظائف تفاعلية داخل اللعبة · المكافأة بعملات محفظتك الحالية. لا تدفع شيئاً لبدء العمل.','ap-public-muted'));
   const job=machine.data.job;
   if(!job){
    for(const [id,j] of Object.entries(JOBS)){const d=group(j.icon+' '+j.name+' · '+j.pay+' عملة',j.description);
     d.append(element('div',positionHint(j.steps[0][0]),'ap-public-muted'));
     d.append(button('بدء المهمة',()=>{if(machine.startJob(id,S)){render(true);close()}},!near(j.steps[0][0],id==='taxi'),'primary'));body.append(d)}
    return;
   }
   const j=JOBS[job.kind],n=machine.next();const d=group(j.icon+' '+j.name+' · '+j.pay+' عملة','الإنجاز '+job.stage+' من '+j.steps.length);
   if(n){
    d.append(element('p',n.title+' — '+positionHint(n.point)));
    const choice=machine.jobChoices(job),disabled=!near(n.point,job.kind==='taxi');
    const click=value=>{if(machine.jobAction(n.action,S,value)){receipt='تم تنفيذ المرحلة';const next=machine.next();if(next&&next.point!==n.point)close()}render(true)};
    if(choice){d.append(element('p',choice.question,'ap-public-title'));for(const item of choice.options){const val=typeof item==='string'?item:item.id;d.append(button(typeof item==='string'?item:item.label,()=>click(val),disabled))}}
    else d.append(button(n.title,()=>click(),disabled,'primary'));
    d.append(button('إلغاء المهمة',()=>{machine.cancelJob();render(true)}));
   }else{
    d.append(element('p','اكتملت المهمة. المكافأة جاهزة للصرف.'));d.append(button('صرف المكافأة',()=>{machine.finishJob(S);render(true)},!near(j.steps.at(-1)[0],job.kind==='taxi'),'primary'));
   }
   body.append(d);
  }
  function marketView(){
   const balance=Number(c.foodBalance?.()??0)||0,nearShop=near('shop'),catalog=ROOT.FrontierTerminal?.SHOP||PRODUCTS;
   body.append(group('المحفظة · '+Math.floor(balance).toLocaleString('en-US')+' عملة',nearShop?'أهلاً بك في المقهى. اختر وجبة أو مشروباً.':positionHint('shop')+' · اقترب لشراء المنتج'));
   const filters=element('div',null,'ap-public-tabs');
   for(const [id,label] of CATEGORIES)filters.append(button(label,()=>{category=id;selected=null;render(true)},false,id===category?'selected':''));body.append(filters);
   const grid=element('div',null,'ap-public-grid');
   for(const item of catalog){const cat=PRODUCTS.find(p=>p.id===item.id)?.category||'food';if(category!=='all'&&cat!==category)continue;
    const b=button('',()=>{selected=item.id;receipt='';render(true)},false,'ap-public-product'+(selected===item.id?' selected':''));
    b.append(element('span',item.icon||'🛍️'),element('strong',item.name),element('small',item.detail||'منتج المقهى'),element('b',item.price+' عملة'));grid.append(b)}
   body.append(grid);const item=catalog.find(i=>i.id===selected);
   if(item){const d=group('طلبك · '+item.name,'السعر '+item.price+' عملة · ستضاف قطعة واحدة لأغراضك بعد الدفع.');
    d.append(button('دفع واستلام',()=>{
     if(paying||!allowed()||!near('shop')||Number(c.foodBalance?.()??0)<item.price)return;
     paying=true;
     try{
      const result=c.buyFood?.(item.id);
      if(result?.ok){receipt='تم شراء '+item.name+' · الكمية في أغراضك: '+result.quantity;notify(receipt,'bag');c.deliver?.()}
      else receipt=result?.reason||'تعذر إتمام الطلب، حاول لاحقاً';
     }finally{paying=false}
     render(true);
    },paying||!nearShop||balance<item.price,'primary'));body.append(d)}
  }
  function render(force=false){
   if(!opened||!ui)return;
   const job=machine.data.job,b=machine.data.bag,balance=Number(c.foodBalance?.()??0);
   const signature=JSON.stringify([tab,category,selected,job?.kind,job?.stage,b.mode,b.destination,audio.enabled,balance,airportAt(S),[...Object.keys(P)].map(id=>near(id,job?.kind==='taxi')),receipt]);
   if(!force&&lastSignature===signature)return;lastSignature=signature;
   ui.replaceChildren();heading=element('header',null,'ap-public-head');const title=element('div');title.append(element('h2','خدمات المطار'),element('p','الأمتعة · العمل · التسوق'));const closeBtn=button('✕',close);closeBtn.setAttribute('aria-label','إغلاق');heading.append(title,closeBtn);ui.append(heading);
   const tabs=element('div',null,'ap-public-tabs');for(const [id,text] of [['travel','🧳 الأمتعة'],['jobs','💼 الوظائف'],['market','🛍️ المقهى']])tabs.append(button(text,()=>{tab=id;receipt='';render(true)},false,tab===id?'selected':''));ui.append(tabs);
   body=element('div',null,'ap-public-content');ui.append(body);
   if(tab==='travel')travelView();else if(tab==='jobs')jobsView();else marketView();
   if(receipt)body.append(element('div',receipt,'ap-public-receipt'));
   const sound=button(audio.enabled?'🔊 أصوات المطار تعمل':'🔇 تشغيل أصوات المطار',()=>{if(audio.enabled){audio.mute();machine.setAudio(false)}else if(audio.unlock()){machine.setAudio(true);audio.announcement('أهلاً بكم في المطار')}else notify('الصوت غير متاح على هذا الجهاز','error');render(true)});body.append(sound);
  }
  function update(dt,tm){
   const now=finite(tm)?tm:(typeof performance!=='undefined'?performance.now()/1000:Date.now()/1000),f=c.flight?.();
   machine.observeFlight(f,S);audio.update(now,S,!!f?.active);
   createUI();
   const job=machine.data.job,n=machine.next(),at=airportAt(S),can=allowed();
   if(toggle){toggle.hidden=!can||!at&&!job||opened;const label=job?(n?'💼 '+n.title+' · '+Math.round(Math.hypot(S.x-n.x,S.z-n.z))+'م':'💰 صرف المكافأة'):'🧳 خدمات المطار';if(toggle.textContent!==label)toggle.textContent=label;toggle.onclick=()=>open(job?'jobs':'travel')}
   if(opened&&!can)close();
   if(root){
    root.visible=can&&!!at;
    const b=machine.data.bag,carry=job?.kind==='luggage'&&job.stage%2===1||['packed','claimed'].includes(b.mode);
    bagModel.visible=root.visible&&carry&&!S.car;
    if(bagModel.visible){const h=Number(S.fa||S.face||0),x=S.x-.54*Math.sin(h)+.30*Math.cos(h),z=S.z-.54*Math.cos(h)-.30*Math.sin(h);bagModel.position.set(x,c.ground?.(x,z)??S.y??4.26,z);bagModel.rotation.y=h}
    claimModel.visible=root.visible&&b.mode==='arrived'&&at===b.destination;
    if(claimModel.visible){const p=P[belt(at)],x=at==='home'?-805:p.x,z=at==='home'?-524.0:p.z;claimModel.position.set(x,(c.ground?.(x,z)??4.26)+(at==='home'?.69:0),z);claimModel.rotation.y=.5+Math.sin(now*.6)*.12}
    const target=n??(b.mode==='arrived'&&at===b.destination?P[belt(at)]:null);
    pin.visible=root.visible&&!!target&&Math.hypot(S.x-target.x,S.z-target.z)<200;
    if(pin.visible){pin.position.set(target.x,c.ground?.(target.x,target.z)??4.26,target.z);pin.rotation.y=now*1.3;pin.children[1].position.y=.85+.12*Math.sin(now*3)}
   }
   if(opened&&(now-lastFrame>.24||now<lastFrame)){lastFrame=now;render()}
  }
  createUI();
  return {update,open,close,machine,audio,get modal(){return opened},root};
 }
 ROOT.FrontierAirportActivities={create,createMachine,applyReward,airportAt,isNear,POINTS:P,JOBS,PRODUCTS,createAudio};
})();
