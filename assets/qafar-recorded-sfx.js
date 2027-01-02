/* QAFAR user-provided recordings. Original WAV names, one shared Web Audio bus,
   bounded decoded cache, real-first playback and automatic gameplay event hooks. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+v)?+v:0));
const path=(pack,group,file)=>'./assets/'+(pack==='r'?'qafar-sfx-real':'qafar-sfx')+'/'+group+'/'+file+'.wav';
const R=(g,...xs)=>xs.map(x=>path('r',g,x)),P=(g,...xs)=>xs.map(x=>path('p',g,x));
const series=(g,name,n)=>R(g,...Array.from({length:n},(_,i)=>name+'_'+String(i+1).padStart(2,'0')));
const steps={road:series('footsteps','footstep_concrete',5),asphalt:series('footsteps','footstep_concrete',5),concrete:series('footsteps','footstep_concrete',5),stone:series('footsteps','footstep_stone',6),sand:series('footsteps','footstep_sand',6),gravel:series('footsteps','footstep_gravel',7),tile:series('footsteps','footstep_indoor',5),indoor:series('footsteps','footstep_indoor',5),wood:series('footsteps','footstep_wood',4),grass:series('footsteps','footstep_grass',4)};
const sideFiles=(kind,side)=>P('footsteps','footstep_'+kind+'_'+(side<0?'left':'right')+'_01','footstep_'+kind+'_'+(side<0?'left':'right')+'_02');
const categories={
 jump: R('jump','jump_grunt_01','jump_grunt_02','jump_grunt_03','jump_grunt_04','jump_effort_01','jump_effort_03','jump_effort_05'),
 land:R('jump','jump_land_01','jump_land_02','jump_land_03','land_soft'),hardLand:R('jump','jump_land_hard','land_heavy'),
 door:R('patrol','patrol_car_door_close','patrol_car_door_close_02'),radio:R('patrol','patrol_radio_static_burst'),
 relief:R('breathing','breath_sigh_01','breath_sigh_02','breath_sigh_03'),
 close:R('patrol','patrol_siren_close_loop','patrol_siren_wail_loop','patrol_siren_yelp_loop','patrol_siren_piercer_loop'),
 distant:R('patrol','patrol_siren_distant_loop'),calm:R('breathing','breath_calm_loop','breath_man_loop'),
 heavy:R('breathing','breath_heavy_loop'),rubber:R('drift','drift_skid_loop','drift_tire_squeal_loop'),
 sand:P('drift','drift_sand_loop'),skidPiece:R('drift','drift_skid_piece'),skidFade:R('drift','drift_skid_fade')
};
function create({audio,master,audible,random=Math.random,fetcher=root.fetch?.bind(root)}){
 const MAX_COUNT=40,MAX_BYTES=28*1024*1024,MAX_PENDING=4,MAX_SHOTS=12;
 const buffers=new Map(),queue=[],loops=new Map(),shots=new Set(),previous=new Map(),counts={},failures=new Set(),pending=new Map();
 const essential=new Set([steps.road[0],steps.sand[0],steps.gravel[0],steps.tile[0],steps.wood[0],steps.grass[0],categories.jump[0],categories.land[0],categories.hardLand[0],categories.close[0],categories.distant[0],categories.rubber[0],categories.calm[0],categories.heavy[0],categories.sand[0],P('jump','jump_whoosh')[0],P('jump','jump_whoosh_strong')[0],P('drift','drift_sudden_stop')[0],categories.radio[0],categories.door[0],P('patrol','patrol_siren_chirp')[0],P('breathing','breath_gasp_surprise')[0],categories.relief[0],R('breathing','breath_tired_panting')[0]]);
 let loading=0,cacheBytes=0,prewarmed=false,tick=-Infinity,lastPatrolStage='clear',lastWanted=false,clearAt=-Infinity,lastSpeed=0,lastVehicle=null,brakePeak=0,brakeAt=-Infinity,slipping=false,fatigue=0,wasRunning=false,recoveryUntil=-Infinity,lastStep=0,stepCount=0,lastState={},loopVariant=0;
 const ctx=()=>audio(),time=()=>ctx()?.currentTime||0;
 const ready=()=>ctx()?.state==='running'&&!!master()&&audible();
 const cut=n=>{try{n.disconnect()}catch{}};
 const count=k=>counts[k]=(counts[k]||0)+1;
 function decode(bytes){return new Promise((ok,no)=>{let a=ctx();if(!a)return no(Error('audio context unavailable'));try{const p=a.decodeAudioData(bytes,ok,no);p?.then?.(ok,no)}catch(e){no(e)}})}
 // The source WAV is kept byte-for-byte. Some supplied loops have a
 // measurable first/last sample discontinuity; overlap the decoded buffer's
 // last and first 8ms in memory, so the wrap stays continuous on mobile.
 function seamless(b){
  const n=Math.min(Math.round(b.sampleRate*.008),Math.floor(b.length/8));if(n<4)return b;
  const a=ctx(),out=a.createBuffer(b.numberOfChannels,b.length-n,b.sampleRate);
  for(let c=0;c<b.numberOfChannels;c++){
   const src=b.getChannelData(c),dst=out.getChannelData(c),main=b.length-2*n;
   dst.set(src.subarray(n,b.length-n),0);
   for(let i=0;i<n;i++){const t=.5-.5*Math.cos(Math.PI*i/(n-1));dst[main+i]=src[b.length-n+i]*(1-t)+src[i]*t}
  }
  return out
 }
 function evict(){
  if(buffers.size<=MAX_COUNT&&cacheBytes<=MAX_BYTES)return;
  const pinned=new Set([...essential,...[...loops.values()].map(x=>x.file)]);
  for(const [file,b] of [...buffers].sort((a,b)=>a[1].at-b[1].at)){
   if(!b.buffer||pinned.has(file))continue;cacheBytes-=b.bytes;buffers.delete(file);
   if(buffers.size<=MAX_COUNT&&cacheBytes<=MAX_BYTES)break;
  }
 }
 function pump(){
  while(loading<MAX_PENDING&&queue.length&&ctx()&&fetcher){
   const file=queue.shift(),entry=buffers.get(file);if(!entry||entry.status!=='queued')continue;entry.status='loading';loading++;
   Promise.resolve(fetcher(file,{cache:'force-cache',credentials:'same-origin'})).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer()}).then(decode).then(b=>{
    if(!b||!Number.isFinite(b.duration)||b.duration<=0||b.numberOfChannels!==1)throw Error('Invalid SFX decode');
    if(/_loop\.wav$/i.test(file))b=seamless(b);entry.status='ready';entry.buffer=b;entry.bytes=b.length*b.numberOfChannels*4;entry.at=time();cacheBytes+=entry.bytes;evict()
   }).catch(()=>{buffers.delete(file);failures.add(file)}).finally(()=>{loading--;pump()});
  }
 }
 function load(file){if(!file||failures.has(file)||!ctx())return null;let e=buffers.get(file);if(e){e.at=time();return e.buffer||null}if(queue.length>=30)return null;e={status:'queued',at:time()};buffers.set(file,e);queue.push(file);pump();return null}
 function prewarm(){
  if(prewarmed||!ready())return;prewarmed=true;
  // One per essential category first. Other alternatives are decoded lazily.
  for(const f of essential)load(f)
 }
 function choose(key,primary=[],fallback=[]){
  const pool=primary.filter(f=>!failures.has(f)),rest=fallback.filter(f=>!failures.has(f)),pref=pool.length?pool:rest;
  if(!pref.length)return null;
  const old=previous.get(key),all=pref.filter(f=>f!==old),candidates=all.length?all:pref;
  const next=candidates[Math.min(candidates.length-1,Math.floor(random()*candidates.length))];load(next);
  const available=candidates.filter(f=>buffers.get(f)?.buffer);
  const chosen=available.length?available[Math.floor(random()*available.length)]:pref.find(f=>buffers.get(f)?.buffer);
  if(chosen)return chosen;
  // During first decode use a ready supplemental clip only if primary isn't ready;
  // no second clip plays for the same event.
  for(const f of rest)if(buffers.get(f)?.buffer)return f;
  if(rest.length)load(rest[Math.floor(random()*rest.length)]);return null;
 }
 function shot(key,real,fallback,{amp=.35,pan=0,rate=1,defer=false}={}){
  if(!ready()||shots.size>=MAX_SHOTS||amp<.003)return false;
  prewarm();const file=choose(key,real,fallback);if(!file){if(defer&&pending.size<8&&[...real,...fallback].some(x=>!failures.has(x))){pending.set(key,{key,real,fallback,options:{amp,pan,rate},until:time()+.48});return true}return false}
  const b=load(file);if(!b)return false;const a=ctx(),s=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner?.(),t=time();s.buffer=b;s.playbackRate.value=clamp(rate,.75,1.45);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(clamp(amp,0,.65),t+.006);
  s.connect(g);if(p){p.pan.value=clamp(pan,-.9,.9);g.connect(p);p.connect(master())}else g.connect(master());
  const e={s,g,p,file};shots.add(e);s.onended=()=>{shots.delete(e);cut(s);cut(g);if(p)cut(p)};s.start();previous.set(key,file);count(key);return true;
 }
 function flushPending(){for(const [key,e] of pending){if(time()>e.until){pending.delete(key);continue}if(shot(key,e.real,e.fallback,e.options))pending.delete(key)}}
 function endLoop(key,fast=false){const l=loops.get(key);if(!l)return;loops.delete(key);const t=time();try{l.g.gain.cancelScheduledValues(t);l.g.gain.setTargetAtTime(0,t,fast?.009:.038);l.s.stop(t+(fast?.035:.15))}catch{cut(l.s);cut(l.g);if(l.p)cut(l.p)}}
 function loop(key,real,fallback,amp,pan=0,rate=1){
  if(!ready()||amp<.002){endLoop(key,true);return false}
  let l=loops.get(key);const candidate=real.filter(f=>!failures.has(f)),allowed=[...candidate,...fallback];
  if(l&&!allowed.includes(l.file)){endLoop(key);l=null}
  if(l&&candidate.length&&!candidate.includes(l.file)&&candidate.some(f=>buffers.get(f)?.buffer)){endLoop(key);l=null}
  if(!l){
   const file=choose(key,real,fallback);if(!file)return false;const b=load(file);if(!b)return false;const a=ctx(),s=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner?.(),t=time();s.buffer=b;s.loop=true;s.loopStart=0;s.loopEnd=b.duration;s.playbackRate.value=clamp(rate,.75,1.45);g.gain.value=0;
   s.connect(g);if(p){p.pan.value=pan;g.connect(p);p.connect(master())}else g.connect(master());
   l={s,g,p,file};loops.set(key,l);s.onended=()=>{cut(s);cut(g);if(p)cut(p)};s.start(t,0);previous.set(key,file);count('loop-'+key)
  }
  const t=time();l.g.gain.setTargetAtTime(clamp(amp,0,.55),t,.065);l.s.playbackRate.setTargetAtTime(clamp(rate,.75,1.45),t,.10);if(l.p)l.p.pan.setTargetAtTime(clamp(pan,-.9,.9),t,.10);return true
 }
 function stopAll(){
  for(const k of [...loops.keys()])endLoop(k,true);
  for(const e of [...shots]){try{e.s.stop(time()+.006)}catch{}cut(e.s);cut(e.g);if(e.p)cut(e.p);shots.delete(e)}
  pending.clear();tick=-Infinity;lastSpeed=0;lastVehicle=null;brakePeak=0;slipping=false;lastState={};lastStep=0; // preserve fatigue across short pause, not sound loops
 }
 function spatial(p,l,range=120){
  if(!p||!l)return {d:0,pan:0,gain:1};const dx=(+p.x||0)-(+l.x||0),dz=(+p.z||0)-(+l.z||0),dy=(+p.y||0)-(+l.y||0),d=Math.hypot(dx,dz,dy);
  return {d,pan:clamp((dx*Math.cos(+l.yaw||0)-dz*Math.sin(+l.yaw||0))/Math.max(2,d),-.85,.85),gain:d>=range?0:Math.pow(1-d/range,1.65)}
 }
 function footstep(kind,pace=.6,side=0){
  if(!steps[kind]||!ready())return false;const t=time(),run=pace>.86; if(t-lastStep<.085)return true;lastStep=t;stepCount++;
  const variant=kind==='road'||kind==='asphalt'||kind==='concrete'?'asphalt':kind==='tile'||kind==='indoor'?'tile':kind;
  const supplement=['asphalt','sand','gravel','tile'].includes(variant)?sideFiles(variant,side):[];
  const running=run&&variant==='asphalt'?sideFiles('run',side):[];
  // Real recorded footsteps default. Occasional soft procedural surface/side
  // variation is intentional; if a file isn't ready, remain on real/bank fallback.
  const variation=stepCount%11===0&&[...running,...supplement].some(f=>buffers.get(f)?.buffer);
  if(stepCount%7===0)for(const f of [...running,...supplement].slice(0,1))load(f);
  const primary=variation?[...running,...supplement]:steps[kind],fallback=variation?steps[kind]:[...running,...supplement];
  return shot('foot-'+kind+(side<0?'-L':'-R'),primary,fallback,{amp:.22+.11*clamp(pace,0,1.4),rate:(run?1.10:.92)+random()*.12,pan:clamp(side,-1,1)*.09})
 }
 function event(type,details={},listener){
  if(!ready())return false;
  const strength=clamp(details.strength??1,.1,1.4),sp=spatial(details.position,details.listener||listener,details.range||55);if(sp.gain<=0)return false;
  const opts={amp:.28*strength*sp.gain,pan:sp.pan,rate:.96+random()*.08,defer:true};
  if(type==='jump'){
   const a=shot('jump-effort',categories.jump,P('jump','jump_effort_grunt'),{...opts,amp:.24*strength});
   const b=shot('jump-air',P('jump',strength>1?'jump_whoosh_strong':'jump_whoosh'),[],{...opts,amp:.14*strength});return a||b
  }
  if(type==='land'){const hard=(+details.dropHeight||0)>2.5||strength>1.08;return shot(hard?'land-hard':'land-soft',hard?categories.hardLand:categories.land,P('jump',hard?'land_hard':'land_soft'),{...opts,amp:(hard?.41:.25)*strength})}
  if(type==='patrol-dispatch')return shot('patrol-radio',categories.radio,P('patrol','patrol_radio_chatter'),{...opts,amp:.27*sp.gain});
  if(type==='patrol-stop-request')return shot('patrol-warning',P('patrol','patrol_siren_chirp'),[],{...opts,amp:.32*sp.gain});
  if(type==='patrol-door')return shot('patrol-door',categories.door,P('patrol','patrol_car_door_slam'),{...opts,amp:.34*sp.gain});
  if(type==='patrol-start')return shot('patrol-start',R('patrol','patrol_car_start_drive'),[],{...opts,amp:.20*sp.gain});
  if(type==='patrol-unlock')return shot('patrol-unlock',R('patrol','patrol_car_unlock'),[],{...opts,amp:.18*sp.gain});
  return false
 }
 function update(state={},ownSiren=false){
  lastState=state;if(!ready()){stopAll();return {drift:false,siren:false,own:false}}
  prewarm();flushPending();const t=time(),dt=tick===-Infinity?.075:clamp(t-tick,.015,.2);tick=t;
  const v=state.vehicle,l=state.listener,pat=state.patrol||{},wanted=!!pat.cityWanted&&pat.cityStage!=='detention',stage=pat.cityStage||'clear';
  if(wanted&&!lastWanted)shot('danger-gasp',P('breathing','breath_gasp_surprise'),[],{amp:.18,defer:true});
  if(!wanted&&lastWanted){clearAt=t;shot('relief',categories.relief,P('breathing','breath_relief_exhale'),{amp:.17,defer:true})}
  lastWanted=wanted;lastPatrolStage=stage;
  // Nearby patrols, or actual active pursuit. Far/near recordings crossfade;
  // once pursuit ends, its unit remains silent while the player is nearby.
  const candidates=(pat.vehicles||[]).map(p=>({...p,sp:spatial(p,l,120)})).filter(p=>p.sp.d<120&&(p.siren&&wanted||!wanted&&t-clearAt>8&&p.sp.d<20)).sort((a,b)=>a.sp.d-b.sp.d),near=candidates[0];
  let siren=false,own=false,drift=false;
  if(!state.flight&&near){const mix=clamp((65-near.sp.d)/45,0,1),amp=near.sp.gain*(near.siren?.48:.20);
   const a=loop('patrol-close',categories.close,P('patrol','patrol_siren_wail_loop','patrol_siren_yelp_loop'),amp*Math.sqrt(mix),near.sp.pan);
   const b=loop('patrol-distant',categories.distant,P('patrol','patrol_siren_wail_loop'),amp*Math.sqrt(1-mix),near.sp.pan,.98);siren=a||b
  }else{endLoop('patrol-close',true);endLoop('patrol-distant',true)}
  if(ownSiren&&v&&!state.flight)own=loop('own-siren',categories.close,P('patrol','patrol_siren_wail_loop'),.28,0);else endLoop('own-siren',true);
  const onFoot=!v&&!state.flight&&!state.aboard&&!state.swim&&!state.dead;
  const speed=clamp(state.moveSpeed,0,12),running=onFoot&&(state.running||speed>4.6),energy=Number(state.energy);
  if(running)fatigue=clamp(fatigue+dt/12,0,1);else fatigue=clamp(fatigue-dt/(onFoot?16:9),0,1);
  if(wasRunning&&!running&&onFoot&&fatigue>.52){if(shot('pant-recovery',R('breathing','breath_tired_panting','breath_heavy_01'),P('breathing','breath_tired_panting'),{amp:.12+.08*fatigue,defer:true}))recoveryUntil=t+3.1}wasRunning=running;
  if(onFoot&&Number.isFinite(energy)&&energy>=0&&energy<.25)fatigue=Math.max(fatigue,.72+(1-energy/.25)*.25);
  if(onFoot){
   loop('breath-calm',categories.calm,P('breathing','breath_calm_loop'),.040*(1-fatigue),0,1+speed*.012);
   loop('breath-heavy',categories.heavy,P('breathing','breath_running_loop'),t<recoveryUntil?0:.095*fatigue,0,.88+.2*fatigue)
  }else{endLoop('breath-calm',true);endLoop('breath-heavy',true)}
  if(v&&!v.bike&&!state.flight&&!state.aboard){
   const ref=v.ref||v,sp=Math.hypot(+v.vx||0,+v.vz||0),slip=clamp(v.slip,0,1.5),sliding=sp>2.5&&slip>.12,offroad=v.road===false;
   if(ref!==lastVehicle){lastVehicle=ref;lastSpeed=sp;brakePeak=0;slipping=false}
   if(sliding){const amp=.15+.28*clamp(slip*sp/13,0,1),rate=.9+clamp(sp/35,0,.4);
    drift=offroad?loop('drift-sand',categories.sand,[],amp,0,rate):loop('drift-rubber',categories.rubber,P('drift','drift_loop'),amp,0,rate);
    endLoop(offroad?'drift-rubber':'drift-sand',true);
    if(!slipping)shot('drift-start',offroad?P('drift','drift_sand_slide'):categories.skidPiece,P('drift','drift_start_screech'),{amp:.16})
   }else{endLoop('drift-sand',true);endLoop('drift-rubber',true)}
   const decel=(lastSpeed-sp)/Math.max(dt,.035);if(v.brake&&lastSpeed>5&&decel>5){brakePeak=Math.max(brakePeak,lastSpeed);brakeAt=t}
   if(brakePeak>6&&sp<2&&t-brakeAt<1.5){shot('hard-brake',P('drift','drift_sudden_stop'),[],{amp:.36,defer:true});brakePeak=0}
   if(t-brakeAt>1.5)brakePeak=0;slipping=sliding;lastSpeed=sp
  }else{endLoop('drift-rubber',true);endLoop('drift-sand',true);lastVehicle=null;lastSpeed=0;brakePeak=0;slipping=false}
  return {drift,siren,own}
 }
 function inspect(){return {cacheCount:buffers.size,cacheBytes,loading,queued:queue.length,failures:[...failures],loops:[...loops].map(([k,v])=>({key:k,file:v.file})),shots:shots.size,pending:pending.size,events:{...counts},fatigue,lastStage:lastPatrolStage}}
 return {footstep,event,update,stopAll,inspect};
}
root.FrontierRecordedSFX={create,steps,categories};
})(typeof window!=='undefined'?window:globalThis);
