/* Original, non-musical procedural gameplay audio. One existing world context and
 * master bus, bounded voices, and one authored same-origin offline PCM bank. Exposed only to accepted gameplay events. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,Number(n)||0));
const profiles={
 'gmc':[36,82,.92,3,'truck'],'qafar-truck':[34,96,.87,3,'pickup'],'nissan':[44,106,.72,2,'pickup'],'corolla':[48,119,.48,2,'sedan'],
 'hilux':[39,104,.75,2,'pickup'],'gulf-hilux-vigo':[42,99,.73,2,'pickup'],'blazer':[35,94,.85,3,'suv'],
 'corvette':[42,142,.89,4,'sport'],'porsche':[51,151,.72,3,'sport'],'kodiak':[27,68,1,3,'truck'],
 'caprice':[39,114,.87,4,'sedan'],'gulf-pickup':[41,103,.76,2,'pickup'],'gulf-suv':[35,93,.86,3,'suv'],
 'trail-bike':[0,0,.20,0,'bike']
};
const families={gmc:'diesel','qafar-truck':'diesel',nissan:'old4',corolla:'smooth4',hilux:'diesel','gulf-hilux-vigo':'old4',blazer:'sport8',corvette:'sport8',porsche:'sport8',kodiak:'diesel',caprice:'sport8','gulf-pickup':'old4','gulf-suv':'diesel'};
 const num=(n,d=0)=>Number.isFinite(Number(n))?Number(n):d;
function create({audio,master,noise,audible,now,random=Math.random}){
 const loops=new Map(),shots=new Set(),latches=new Map();let chosen=null,ownSiren=null,lastTick=-Infinity,lastFrame={},lastCounts={};
 const MAX_SHOTS=16,MAX_TRAFFIC=2;const recorded=root.FrontierRecordedSFX?.create({audio,master,audible,random});
 let pack=null,packState='waiting',packPromise=null,lastStep=0,stepSide=0;
 const index=()=>root.FrontierQafarSfxIndex;
 function ensurePack(){
  if(packPromise||packState==='ready'||packState==='fallback'||!ctx()||!index()||typeof root.fetch!=='function')return;
  packState='loading';
  packPromise=root.fetch('./assets/audio/qafar-sfx-v2.wav?v=authored2',{cache:'force-cache',credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Sound bank unavailable');return r.arrayBuffer()})
   .then(bytes=>new Promise((resolve,reject)=>{const result=ctx().decodeAudioData(bytes,resolve,reject);result?.then?.(resolve,reject)}))
   .then(decoded=>{const max=Math.max(...Object.values(index().samples).map(v=>v.start+v.length))/index().sampleRate;if(decoded.duration<max-.08||decoded.numberOfChannels!==1)throw Error('Invalid sound bank');pack=decoded;packState='ready'})
   .catch(()=>{packState='fallback';pack=null});
 }
 const sampled=()=>!!pack&&packState==='ready';
 function slice(name){const m=index()?.samples?.[name];if(!pack||!m)return null;return {start:m.start/index().sampleRate,length:m.length/index().sampleRate,loop:m.loop}}

 const ctx=()=>audio(),ready=()=>!!ctx()&&ctx().state==='running'&&!!master()&&!!noise()&&audible();
 const time=()=>ctx()?.currentTime||0;
 function tune(param,val,t,tc=.07){if(param&&Number.isFinite(val))param.setTargetAtTime(val,t,tc)}
 function disconnect(nodes){for(const n of nodes)try{n.disconnect()}catch{}}
 function spatial(pos,listener,range){
  if(!pos||!listener)return {gain:1,pan:0,d:0};
  const dx=num(pos.x)-num(listener.x),dz=num(pos.z)-num(listener.z),dy=num(pos.y)-num(listener.y),d=Math.hypot(dx,dz,dy);
  return {d,gain:d>=range?0:Math.pow(1-d/range,1.65),pan:clamp((dx*Math.cos(num(listener.yaw))-dz*Math.sin(num(listener.yaw)))/Math.max(2,d),-.9,.9)};
 }
 function sampleShot(name,{amp=.7,pan=0,rate=1}={}){
  const m=slice(name);if(!m||!ready()||shots.size>=MAX_SHOTS||amp<=.002)return false;
  const a=ctx(),src=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner?.(),t=time(),speed=clamp(rate,.76,1.35);
  src.buffer=pack;src.playbackRate.value=speed;g.gain.value=amp;
  src.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(master())}else g.connect(master());
  const nodes=[src,g,...(p?[p]:[])],entry={src,nodes};shots.add(entry);
  src.onended=()=>{shots.delete(entry);disconnect(nodes)};
  src.start(t,m.start,m.length);src.stop(t+m.length/speed+.015);return true;
 }
 const variant=type=>{const base='event_'+type;return index()?.samples?.[base]?base:base+'_'+Math.min(2,Math.floor(random()*3))};
 function footstep(kind,pace=.6,side=0,recordedKind=kind){
  if(recorded?.footstep(recordedKind,pace,side)){lastCounts['foot-'+recordedKind]=(lastCounts['foot-'+recordedKind]||0)+1;return true}
  if(!sampled()||!ready())return false;
  const material=['road','stone','sand','wood','metal','snow','wet','water'].includes(kind)?kind:'sand';
  const name='foot_'+material+'_'+Math.min(3,Math.floor(random()*4));
  const amount=.55+.40*clamp(pace,0,1.4),ok=sampleShot(name,{amp:amount,rate:.91+.11*clamp(pace,0,1.4)+random()*.10,pan:clamp(side,-1,1)*.12});
  if(ok)lastCounts['foot-'+material]=(lastCounts['foot-'+material]||0)+1;return ok;
 }
 function pulse({frequency=1000,length=.14,amp=.11,filter='bandpass',tone=0,pan=0}={}){
  if(!ready()||shots.size>=MAX_SHOTS||amp<=.002)return false;
  const a=ctx(),t=time(),src=tone?a.createOscillator():a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),p=a.createStereoPanner?.();
  if(tone){src.type='triangle';src.frequency.value=tone;}else src.buffer=noise();
  f.type=filter;f.frequency.value=frequency*(.94+.12*random());f.Q.value=filter==='bandpass'?.72:.12;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),t+Math.min(.018,length*.16));g.gain.exponentialRampToValueAtTime(.0001,t+length);
  src.connect(f);f.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(master())}else g.connect(master());
  const nodes=[src,f,g,...(p?[p]:[])],entry={src,nodes};shots.add(entry);
  src.onended=()=>{shots.delete(entry);disconnect(nodes)};src.start(t,tone?0:random()*.45);src.stop(t+length+.008);return true;
 }
 const events={
 'enter':[[220,.13,.13,'lowpass'],[2800,.095,.07,'bandpass']],
 'exit':[[310,.13,.10,'lowpass'],[1900,.12,.06,'bandpass']],
 'door':[[460,.28,.10,'bandpass'],[2150,.075,.065,'bandpass']],
 'impact':[[130,.21,.23,'lowpass'],[780,.14,.12,'bandpass']],
 'burst':[[115,.35,.24,'lowpass'],[1950,.14,.15,'bandpass']],
 'splash':[[680,.42,.19,'bandpass'],[3400,.25,.105,'bandpass']],
 'land':[[155,.16,.19,'lowpass'],[980,.17,.10,'bandpass']],
 'jump':[[620,.12,.06,'bandpass']],
 'action':[[1250,.09,.12,'bandpass'],[260,.12,.075,'lowpass']],
 'hit':[[240,.15,.13,'lowpass'],[950,.08,.07,'bandpass']],
 'reward':[[1800,.15,.045,'lowpass',740]],
 'scan':[[1200,.11,.042,'lowpass',540]],
 'lock':[[2150,.085,.075,'bandpass'],[520,.14,.08,'bandpass']],
 'alert':[[1200,.13,.06,'lowpass',630]]
 };
 function event(type,details={}){
  if(!ready())return false;
  if(recorded?.event(type,details,lastFrame.listener)){lastCounts[type]=(lastCounts[type]||0)+1;return true}
  if(!events[type])return false;
  const t=time(),cool=type==='action'?.065:type==='impact'?.32:type==='burst'?.7:type==='splash'?.28:.12;
  if(t-(latches.get(type)??-Infinity)<cool)return false;
  const scale=clamp(details.strength??1,.1,1.4),sp=spatial(details.position,details.listener||lastFrame.listener,details.range||55);
  if(sp.gain<=0)return false;latches.set(type,t);let done=false;
  if(sampled())done=sampleShot(variant(type),{amp:scale*sp.gain*.91,pan:sp.pan,rate:.94+random()*.12});
  if(!done)for(const [frequency,length,amp,filter,tone] of events[type])done=pulse({frequency,length,amp:amp*scale*sp.gain,filter,tone,pan:sp.pan})||done;
  if(done)lastCounts[type]=(lastCounts[type]||0)+1;return done;
 }
 function createLoop(key,kind,profile,modelId){
  if(!ready())return null;
  const a=ctx(),bus=a.createGain(),p=a.createStereoPanner?.(),nodes=[bus,...(p?[p]:[])],sources=[],layers={};
  bus.gain.value=0;if(p){bus.connect(p);p.connect(master())}else bus.connect(master());
  function layer(name,type,filterType,cutoff,q=.6){
   const osc=!!type,src=osc?a.createOscillator():a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
   if(osc){src.type=type;src.frequency.value=60;}else{src.buffer=noise();src.loop=true}
   f.type=filterType;f.frequency.value=cutoff;f.Q.value=q;g.gain.value=0;src.connect(f);f.connect(g);g.connect(bus);nodes.push(src,f,g);sources.push(src);src.start(time(),osc?0:random()*1.4);
   layers[name]=(frequency,cutoff,amp)=>{const t=time();if(osc)tune(src.frequency,frequency,t,.08);tune(f.frequency,cutoff,t,.12);tune(g.gain,Math.max(0,amp),t,.07)};
  }
  function sampleLayer(name,clip,filterType='lowpass',cutoff=12000,q=.45){
   const m=slice(clip);if(!m)return false;
   const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();
   src.buffer=pack;src.loop=true;src.loopStart=m.start;src.loopEnd=m.start+m.length;src.playbackRate.value=1;
   f.type=filterType;f.frequency.value=cutoff;f.Q.value=q;g.gain.value=0;
   src.connect(f);f.connect(g);g.connect(bus);nodes.push(src,f,g);sources.push(src);
   src.start(time(),m.start+Math.min(m.length*.75,random()*m.length));
   layers[name]=(rate,cut,amp)=>{const t=time();tune(src.playbackRate,clamp(rate,.55,2.2),t,.085);tune(f.frequency,clamp(cut,40,14000),t,.12);tune(g.gain,Math.max(0,amp),t,.075)};
   return true;
  }
  const hasSamples=sampled();
  if(hasSamples){
   if(kind==='motor'){const fam=families[modelId]||'old4';sampleLayer('base',fam+'_idle');sampleLayer('load',fam+'_load');sampleLayer('road','road_roll');sampleLayer('gravel','gravel_roll');sampleLayer('scrub','rubber_scrub');sampleLayer('rim','rim_scrape')}
   else if(kind==='bike'){sampleLayer('chain','bike_chain');sampleLayer('road','road_roll')}
   else if(kind==='siren'){sampleLayer('main','patrol_siren')}
   else if(kind==='flight'){sampleLayer('duct','jet_air','lowpass',600);sampleLayer('air','jet_air','highpass',1000)}
   else if(kind==='water'){sampleLayer('swim','water_wake')}
   else if(kind==='boat'){sampleLayer('base','diesel_idle');sampleLayer('load','diesel_load');sampleLayer('wake','boat_foam')}
  }else{
  if(kind==='motor'){layer('base','triangle','lowpass',750);layer('load','sawtooth','lowpass',750);layer('exhaust',null,'lowpass',220);layer('road',null,'bandpass',760);layer('scrub',null,'bandpass',2600,1.1);layer('rim',null,'bandpass',4300,1.2);}
  else if(kind==='bike'){layer('chain',null,'bandpass',1650,2);layer('road',null,'lowpass',760);}
  else if(kind==='siren'){layer('main','triangle','lowpass',1800,.3);layer('upper','sine','lowpass',2100,.3);}
  else if(kind==='flight'){layer('turbine','sine','lowpass',380,.4);layer('duct',null,'lowpass',1400,.8);layer('air',null,'bandpass',1800,.75);}
  else if(kind==='water'){layer('swim',null,'bandpass',900,.7)}
  }
  const o={key,kind,profile,sampled:hasSamples,modelId,bus,p,nodes,sources,layers,seen:time()};loops.set(key,o);return o;
 }
 function stopLoop(key,fast=false){
  const o=loops.get(key);if(!o)return;loops.delete(key);const t=time();tune(o.bus.gain,0,t,fast?.012:.06);
  let pending=o.sources.length;for(const src of o.sources){src.onended=()=>{if(--pending<=0)disconnect(o.nodes)};try{src.stop(t+(fast?.025:.22))}catch{if(--pending<=0)disconnect(o.nodes)}}
  if(!pending)disconnect(o.nodes);
 }
 function stopAll(){recorded?.stopAll();for(const k of [...loops.keys()])stopLoop(k,true);for(const e of [...shots]){try{e.src.stop(time()+.005)}catch{}disconnect(e.nodes);shots.delete(e)}chosen=null;lastFrame={};lastTick=-Infinity;}
 function get(key,kind,profile,modelId){let o=loops.get(key);if(o&&(o.kind!==kind||o.profile!==profile||o.sampled!==sampled()||o.modelId!==modelId)){stopLoop(key);o=null}return o||createLoop(key,kind,profile,modelId)}
 function bus(o,gain,pan){const t=time();o.seen=t;tune(o.bus.gain,gain,t,.08);tune(o.p?.pan,pan,t,.12)}
 function engine(key,v,a,listener,isOwn){
  const profile=profiles[v.modelId]||profiles.nissan,kind=profile[4]==='bike'||v.bike?'bike':'motor',o=get(key,kind,profile,v.modelId);if(!o)return;
  const speed=clamp(v.speed??Math.hypot(num(v.vx),num(v.vz)),0,60),load=clamp(Math.abs(v.throttle??speed/18),0,1);
  const sp=isOwn?{gain:.88,pan:0}:spatial(v,listener,65);
  bus(o,sp.gain,sp.pan);const m=o.layers;
  if(kind==='bike'){
   if(o.sampled){m.chain(.78+Math.abs(num(v.cadence))*.045,2800,.22*clamp(speed/2,0,1));m.road(.78+speed*.035,1200+speed*200,.13*clamp(speed/5,0,1))}
   else{m.chain(0,1000+Math.abs(num(v.cadence))*90,.024*clamp(speed/2,0,1));m.road(0,500+speed*110,.048*clamp(speed/5,0,1))}
   return}
  if(o.sampled){
   const [idle,span,power,harm]=profile,range=clamp(speed/34,0,1),mix=clamp(range*.60+load*.48,0,1),speedRate=clamp(.84+range*.55+load*.20+(idle-39)*.004,.70,1.82);
   const lowCut=sp.d>0?clamp(7500-sp.d*65,1200,7500):9000;
   m.base(speedRate,lowCut,power*(.20*Math.sqrt(1-mix)+.04));
   m.load(clamp(.69+range*.65+load*.24+(span-100)*.002,.68,1.87),lowCut,power*.27*Math.sqrt(mix));
   m.road(.72+range*.55,2400+range*4600,v.road?.18*range:0);
   m.gravel(.78+range*.48,2100+range*4200,v.road?0:.20*range);
   const sliding=clamp((v.slip||0)*speed/11,0,1);
   m.scrub(.88+sliding*.35,5200+sliding*4300,sliding*.28*(v.road?1:.45));
   m.rim(.82+range*.40,7600,v.damaged?clamp(speed/10,0,1)*.22*(v.road?1:.42):0);return;
  }
  const [idle,span,power,harm]=profile,range=clamp(speed/35,0,1),rev=idle+span*clamp(.65*range+.35*load+(v.brake?.13:0),0,1.18);
  m.base(rev,280+rev*3.1,(.073+.119*load)*power);
  m.load(rev*(harm/2),155+rev*4.4,(.027+.082*load)*power);
  m.exhaust(0,175+rev*1.9,.025+load*.058*power);
  m.road(0,v.road?560+speed*18:420+speed*12,.10*range*(v.road?.52:.92));
  const slip=clamp(v.slip??0,0,1.45),sliding=clamp(slip*(speed/11),0,1);
  m.scrub(0,850+sliding*1900,sliding*.19*(v.road?1:.42));
  m.rim(0,1800+speed*70,v.damaged?clamp(speed/10,0,1)*.105*(v.road?1:.32):0);
 }
 function siren(key,position,listener,own=false){
  const sp=own?{gain:.66,pan:0}:spatial(position,listener,120);if(sp.gain<=.001){stopLoop(key);return}
  const o=get(key,'siren',null);if(!o)return;bus(o,sp.gain,sp.pan);
  // Fictional siren: smoothly alternating voice, not a reproduced national emergency signal.
  if(o.sampled){const prev=o.distance,dt=Math.max(.06,time()-(o.distanceAt||time()-.07)),relative=prev===undefined?0:(prev-sp.d)/dt;o.distance=sp.d;o.distanceAt=time();o.layers.main(clamp(1+relative/420,.92,1.08),own?5400:clamp(6000-sp.d*36,1800,6000),.32)}
  else{const f=590+290*(.5+.5*Math.sin(time()*Math.PI*1.25));o.layers.main(f,1600,.15);o.layers.upper(f*1.5,2100,.028);}
 }
 const supported=v=>!!v&&['hilux','gulf-hilux-vigo','gulf-pickup','nissan','gmc'].includes(v.modelId);
 function toggleSiren(v){if(!supported(v))return false;ownSiren=ownSiren===v?null:v;if(!ownSiren)stopLoop('siren-own');return ownSiren===v}
 function update(state={}){
  lastFrame=state;ensurePack();if(!ready()){if(loops.size||shots.size)stopAll();return}
  const t=time();if(t-lastTick<.06)return;lastTick=t;const used=new Set(),a=state.vehicle,listener=state.listener,recordedResult=recorded?.update(state,!!a&&ownSiren===(a.ref||a))||{};
  if(!a||a.sunk||state.flight||state.aboard){chosen=null;if(ownSiren&&ownSiren!==a?.ref)ownSiren=null}
  else {
   const ref=a.ref||a;
   if(chosen!==ref){chosen=ref;if(ownSiren&&ownSiren!==ref)ownSiren=null}
   used.add('own');const ownAudio=recorded&&(recordedResult.drift||a.slip<.12)?{...a,slip:0}:a;engine('own',ownAudio,ownAudio,listener,true);
   if(ownSiren===ref&&supported(ref)&&!recordedResult.own){used.add('siren-own');siren('siren-own',a,listener,true)}
  }
  const fleet=(state.traffic||[]).filter(v=>Number.isFinite(v.distance)&&v.distance<65&&v.speed>.4).sort((u,v)=>u.distance-v.distance).slice(0,MAX_TRAFFIC);
  if(!state.flight&&!state.aboard)for(const v of fleet){const key='traffic:'+v.id;used.add(key);engine(key,v,v,listener,false)}
  // A future/actual patrol vehicle source can be supplied by the patrol controller.
  // Prefer the closest moving visible patrol vehicle; do not fabricate vehicle or duplicate its traffic voice.
  const patrolCars=Array.isArray(state.patrol?.vehicles)?state.patrol.vehicles.filter(v=>v?.active&&v.siren&&Number.isFinite(v.x)&&Number.isFinite(v.z)).map(v=>({...v,distance:spatial(v,listener,120).d})).filter(v=>v.distance<120).sort((a,b)=>a.distance-b.distance):[];
  if(!state.flight&&patrolCars.length){const p=patrolCars[0];if(!recordedResult.siren){used.add('siren-patrol-car');siren('siren-patrol-car',p,listener,false)}if(p.distance<65){used.add('patrol-car-engine');engine('patrol-car-engine',{...p,modelId:p.modelId||'corolla',road:true},p,listener,false)}}
  else if(state.patrol?.active&&!state.flight){used.add('siren-base');siren('siren-base',state.patrol,listener,false)}
  if(state.flight){const v=state.flight,o=get('jet','flight',null);if(o){used.add('jet');const thr=clamp(v.throttle,0,1),speed=clamp(v.speed/70,0,1),active=thr>.01||speed>.01;bus(o,active?(v.interior?.43:.79):0,0);
   if(o.sampled){o.layers.duct(.78+thr*.53,230+thr*920,.12+.20*thr);o.layers.air(.83+speed*.28,480+speed*780,.06+.15*speed)}
   else{o.layers.turbine(95+thr*230,220+thr*280,.022+.047*thr);o.layers.duct(0,400+thr*1900,.04+.17*thr);o.layers.air(0,700+speed*2400,.04+.11*speed)}
   if(v.interior&&v.walkSpeed>.15&&t-lastStep>Math.max(.28,.58/(v.walkSpeed+.5))){lastStep=t;stepSide=-stepSide||1;footstep('metal',clamp(v.walkSpeed/4,0,1),stepSide)}
  }}
  if(sampled()&&state.boat){const b=state.boat,o=get('boat','boat',null);if(o){used.add('boat');const power=clamp(Math.abs(b.power),0,1),speed=clamp(Math.abs(b.speed)/19,0,1),ignite=clamp(b.ignition,0,1);bus(o,.78,0);o.layers.base(.81+power*.36,2600,.24*ignite*Math.sqrt(1-power));o.layers.load(.75+power*.59,3600,.28*ignite*Math.sqrt(power));o.layers.wake(.78+speed*.45,6300,.035+.20*speed)}}
  if(state.swim&&!state.aboard&&!state.flight){const o=get('water','water',null);if(o){used.add('water');bus(o,.7,0);if(o.sampled)o.layers.swim(.82+.12*clamp(state.moveSpeed,0,4),4800,.055+.035*clamp(state.moveSpeed,0,4));else o.layers.swim(0,910+clamp(state.moveSpeed,0,7)*180,.012+.018*clamp(state.moveSpeed,0,4))}}
  for(const k of [...loops.keys()])if(!used.has(k))stopLoop(k);
 }
 function inspect(){return {ready:ready(),packState,clips:index()?Object.keys(index().samples).length:0,loops:[...loops.keys()],voices:shots.size,events:{...lastCounts},siren:!!ownSiren,profile:chosen?.modelId||null,recorded:recorded?.inspect()||null}}
 return {update,event,footstep,sampled,stopAll,toggleSiren,sirenOn:v=>ownSiren===v,supported,inspect};
}
// The heavy game world may not yet exist when the player touches Play.
 // Capture that trusted gesture in advance, creating a silent context only.
 let primed=null,adopted=false,priming=false;
 function primeOnGesture(){
  if(priming||typeof root.addEventListener!=='function')return;priming=true;
  function prime(){
   if(adopted||root.frontierPrefs?.muted)return;
   const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)return;
   try{if(!primed)primed=new Audio();if(primed.state!=='running')primed.resume()?.catch(()=>{})}catch{}
  }
  for(const e of ['pointerdown','touchend','keydown'])root.addEventListener(e,prime,{passive:true,capture:true});
 }
 function takeContext(){adopted=true;return primed}
 root.FrontierGameplayAudio={create,profiles,primeOnGesture,takeContext};
if(typeof module==='object'&&module.exports)module.exports=root.FrontierGameplayAudio;
})(typeof window==='undefined'?globalThis:window);
