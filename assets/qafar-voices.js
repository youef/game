/* QAFAR recorded dialogue router. User-supplied WAV and mapping files are kept
 * byte-for-byte; no audio asset is synthesized or renamed. Audio is decoded
 * only when needed, on the existing game AudioContext/master bus. */
(function(g){'use strict';
 const ROOT='./assets/qafar-voices/',GAP_ROOT='./assets/qafar-voice-gaps/',MAX_BYTES=24*1024*1024,MAX_COUNT=28,GAP=.045;
 const clips=new Map(),textMap=new Map(),notifyMap=new Map(),segments=new Map(),templates=new Map(),cache=new Map(),pending=new Map();
 const rawKey=(group,text)=>group+'\u0000'+text;
 let manifest=null,loading=null,active=null,serial=0,cacheBytes=0,events=new Map(),last=null,started=0,failed=0,decoded=0,stopped=0;
 let gapManifest=null,gapLoading=null,gapQueue=[],gapTimer=null,gapStarted=0,gapFailed=0,gapTTS=0,gapSkipped=0;
 const gapIds=new Map(),gapStatic=new Map(),gapTemplates=[];
 const bus=()=>g.FrontierGameSound,now=()=>g.performance?.now?.()??Date.now();
 const validPath=p=>typeof p==='string'&&p.startsWith('recordings/')&&p.endsWith('.wav')&&!p.includes('..')&&!p.includes('\\')&&!p.includes('?')&&!p.includes('#');
 function index(m){
  if(!m||m.schema!==1||!Array.isArray(m.clips)||!Array.isArray(m.lines)||!Array.isArray(m.dynamic_segments))throw Error('voice manifest invalid');
  for(const c of m.clips){if(!validPath(c.file)||typeof c.clip_id!=='string'||typeof c.text!=='string'||clips.has(c.clip_id))throw Error('voice clip invalid');clips.set(c.clip_id,c);textMap.set(rawKey(c.group,c.text),c.clip_id);if(c.mode==='optional')notifyMap.set(c.text,c.clip_id)}
  for(const s of m.dynamic_segments){if(!validPath(s.file)||segments.has(s.segment_id))throw Error('voice segment invalid');segments.set(s.segment_id,s)}
  for(const l of m.lines){
   if(l.variables?.bag_tag&&typeof l.script==='string'&&l.script.includes('{bag_tag}')){const parts=l.script.split('{bag_tag}');templates.set(l.group,{line:l,parts});}
   if(l.mode==='optional'&&typeof l.raw_source==='string'&&l.raw_source!==l.script){const clip=clips.get(l.voice_id);if(clip&&l.raw_source.includes(l.script)&&!l.raw_source.includes('{'))notifyMap.set(l.raw_source,clip.clip_id)}
  }
  manifest=m;return m;
 }
 function load(){
  if(manifest)return Promise.resolve(manifest);if(loading)return loading;
  loading=fetch(ROOT+'voice-manifest.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('voice manifest unavailable');return r.json()}).then(index).catch(e=>{loading=null;throw e});return loading
 }
 function profilePath(c,profile){
  const folder=manifest.profiles?.[c.group]?.optional_variants?.[profile];
  if(folder){const path=folder+'/'+c.file.split('/').at(-1);if(validPath(path))return path}
  return c.file
 }
 function exact(text,group){
  if(typeof text!=='string')return null;
  const id=group?textMap.get(rawKey(group,text)):notifyMap.get(text);
  if(id)return [{clip_id:id}];
  const groupIds=group?[group]:['luggage'];
  for(const id of groupIds){const t=templates.get(id);if(!t)continue;const [before,after]=t.parts;
   if(!text.startsWith(before)||!text.endsWith(after))continue;
   const tag=text.slice(before.length,text.length-after.length);
   if(!/^BG-\d{4}$/.test(tag))continue;
   const prefix=id==='airport_pa'?'airport_pa__bag_prefix':'luggage__claim_prefix',suffix=id==='airport_pa'?'airport_pa__bag_suffix':'luggage__claim_suffix';
   const seq=[prefix,id+'__tag_letters',...tag.slice(3).split('').map(d=>id+'__digit_'+d),suffix];
   if(seq.every(k=>segments.has(k)))return seq.map(segment_id=>({segment_id}));
  }
  return null
 }
 function audible(){return !!bus()?.isAudible?.()&&!g.document?.hidden}
 function gapAudible(){return !!(bus()?.isNotificationAudible?.()??bus()?.isAudible?.())&&!g.document?.hidden}
 function clearActive(reason='interrupt'){
  if(!active)return;const a=active;active=null;stopped++;
  for(const n of a.nodes||[])try{n.stop()}catch{}
  for(const n of a.nodes||[])try{n.disconnect()}catch{}
  for(const n of a.gains||[])try{n.disconnect()}catch{}
  if(a.fallback||a.tts)try{g.speechSynthesis?.cancel()}catch{}
  last={...last,stopReason:reason}
 }
 function stop(reason='stop'){serial++;gapQueue=[];if(gapTimer!==null){clearTimeout(gapTimer);gapTimer=null}clearActive(reason)}
 function stopGroup(group){if(active?.groups?.has(group))stop('group-left')}
 function duplicate(key,windowMs=650){
  if(!key)return false;const time=now(),prev=events.get(key);if(prev!==undefined&&time-prev<windowMs)return true;
  events.set(key,time);if(events.size>150){for(const [k,v] of events)if(time-v>30000)events.delete(k);while(events.size>100)events.delete(events.keys().next().value)}
  return false
 }
 function evict(){while(cache.size>MAX_COUNT||cacheBytes>MAX_BYTES){const k=cache.keys().next().value,b=cache.get(k);cache.delete(k);cacheBytes-=b.bytes}}
 async function buffer(ctx,file,base=ROOT){
  if(!validPath(file))throw Error('voice path invalid');const url=base+file;
  if(cache.has(url)){const b=cache.get(url);cache.delete(url);cache.set(url,b);return b}
  if(pending.has(url))return pending.get(url);
  const promise=(async()=>{
   const r=await fetch(url,{credentials:'same-origin'});if(!r.ok)throw Error('voice file unavailable: '+file);
   const raw=await r.arrayBuffer();
   const audio=await new Promise((resolve,reject)=>{let answer;try{answer=ctx.decodeAudioData(raw,resolve,reject);answer?.then?.(resolve,reject)}catch(e){reject(e)}});
   if(!audio||!audio.length)throw Error('voice decode failed');decoded++;
   const channel=audio.getChannelData(0);let energy=0,peak=0,count=0;for(let i=0;i<channel.length;i+=Math.max(1,Math.floor(channel.length/20000))){const x=channel[i];energy+=x*x;peak=Math.max(peak,Math.abs(x));count++}
   const rms=Math.sqrt(energy/Math.max(1,count));const gain=Math.max(.35,Math.min(1.45,.13/Math.max(.025,rms),.86/Math.max(.1,peak)));
   const b={audio,bytes:audio.length*audio.numberOfChannels*4,gain,file};cache.set(url,b);cacheBytes+=b.bytes;evict();return b
  })().finally(()=>pending.delete(url));pending.set(url,promise);return promise
 }
 function resolveEntry(entry,profile){
  if(entry.segment_id){const s=segments.get(entry.segment_id);return s?{id:s.segment_id,file:s.file,group:s.group}:null}
  const c=clips.get(entry.clip_id);return c?{id:c.clip_id,file:profilePath(c,entry.profile||profile),group:c.group,profile:entry.profile||profile||'shared'}:null
 }
 function fallback(opts,token){
  if(token!==serial||!audible()||typeof opts.fallback!=='function')return false;
  try{const a={token,nodes:[],gains:[],groups:new Set(opts.group?[opts.group]:[]),fallback:true,fallbackStarted:now()};active=a;opts.fallback();last={...last,fallback:true};return true}catch{return false}
 }
 async function start(seq,opts={}){
  const resolved=seq.map(x=>resolveEntry(x,opts.profile));if(!resolved.length||resolved.some(x=>!x)){if(opts.fallback){stop('unmapped');return fallback(opts,serial)}return false;}
  const key=opts.eventId?String(opts.eventId):resolved.map(x=>x.file).join('|');if(duplicate(key,opts.dedupeMs??650))return true;
  if(!audible())return false;
  const found=bus()?.voiceContext?.();if(!found?.audio||!found?.master)return false;
  clearActive('new-dialogue');const token=++serial,a={token,nodes:[],gains:[],groups:new Set(resolved.map(x=>x.group)),fallback:false};active=a;
  last={ids:resolved.map(x=>x.id),files:resolved.map(x=>x.file),profiles:resolved.map(x=>x.profile||'shared'),status:'loading',token};
  try{
   const bs=await Promise.all(resolved.map(r=>buffer(found.audio,r.file)));
   if(token!==serial||active!==a||!audible())return false;
   let at=found.audio.currentTime+.025;const ctx=found.audio,master=found.master;
   for(let i=0;i<bs.length;i++){
    const b=bs[i],src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=b.audio;
    gain.gain.value=b.gain*(resolved[i].group==='airport_pa'?.99:.84);src.connect(gain);gain.connect(master);a.nodes.push(src);a.gains.push(gain);
    src.onended=()=>{try{src.disconnect();gain.disconnect()}catch{}if(i===bs.length-1&&active===a){active=null;last={...last,status:'completed'}}};
    src.start(at);at+=b.audio.duration+GAP;
   }
   started++;last={...last,status:'playing',duration:at-ctx.currentTime};
   try{g.dispatchEvent?.(new CustomEvent('frontier-voice-play',{detail:{...last}}))}catch{}
   return true
  }catch(e){if(token!==serial)return false;failed++;clearActive('decode-failed');last={...last,status:'failed',error:String(e?.message||e)};return fallback(opts,token)}
 }
 async function play(clip_id,opts={}){try{await load();return await start([{clip_id}],opts)}catch(e){failed++;if(opts.fallback)stop('manifest-failed');return fallback(opts,serial)}}
 async function sequence(entries,opts={}){try{await load();return await start(entries,opts)}catch(e){failed++;if(opts.fallback)stop('manifest-failed');return fallback(opts,serial)}}
 async function playText(text,opts={}){if(!audible())return false;try{await load();const seq=exact(text,opts.group);if(!seq){if(opts.fallback){stop('unmapped');return fallback(opts,serial)}return false}return await start(seq,opts)}catch(e){failed++;if(opts.fallback)stop('manifest-failed');return fallback(opts,serial)}}
 // Additional user-supplied voice-gap pack. Only accepted messages are routed;
 // UI labels are not observed. Text is matched against the exact manifest (or
 // its anchored variable templates), never against loose keywords.
 const numericVars=new Set(['capacity','coins','count','health','height','reward','row_number','seconds_left','service_count','stone','total','wood']);
 const gapNumbers=new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 40, 50, 60, 70, 80, 90, 100, 150, 200, 300, 500, 1000]);
 const numberText=value=>String(value).trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<='٩'?0x660:0x6f0)));
 const cleanText=text=>String(text??'').trim().replace(/\s+/g,' ');
 const escRegex=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 function indexGaps(m){
  if(m?.total_files!==216||!Array.isArray(m.entries))throw Error('voice gaps manifest invalid');
  const byId=new Map(),byText=new Map(),patterns=[];
  for(const e of m.entries){
   if(e.state==='واجهة فقط - لا يلزم تسجيل')continue;
   if(typeof e.id!=='string'||typeof e.text!=='string'||byId.has(e.id)||!e.files?.length||e.files.some(f=>!validPath('recordings/'+f)))throw Error('invalid gap entry');
   byId.set(e.id,e);const txt=cleanText(e.text);
   if(e.sequence){const fields=[],pieces=txt.split(/(\{[a-z_]+\})/g);const pattern=pieces.map(v=>{const f=/^\{([a-z_]+)\}$/.exec(v);if(!f)return escRegex(v);fields.push(f[1]);return numericVars.has(f[1])?'([0-9٠-٩۰-۹]+(?:[.,٫][0-9٠-٩۰-۹]+)?)':'([^·\\n]{1,100}?)'}).join('');
    if(!fields.length||e.sequence.some(v=>v.file?!e.files.includes(v.file):!fields.includes(v.variable)))throw Error('invalid gap template');
    patterns.push({e,fields,re:new RegExp('^'+pattern+'$'),specificity:txt.replace(/\{[a-z_]+\}/g,'').length});
   }else byText.set(txt,e);
  }
  if(byId.size!==146||patterns.length!==36||byText.size!==110)throw Error('unexpected gap coverage');
  for(const [id,e] of byId)gapIds.set(id,e);for(const [txt,e] of byText)gapStatic.set(txt,e);gapTemplates.push(...patterns.sort((x,y)=>y.specificity-x.specificity));gapManifest=m;return m;
 }
 function loadGaps(){if(gapManifest)return Promise.resolve(gapManifest);if(gapLoading)return gapLoading;gapLoading=fetch(GAP_ROOT+'voice-gaps-manifest.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('gap manifest unavailable');return r.json()}).then(indexGaps).catch(e=>{gapLoading=null;throw e});return gapLoading}
 function matchGap(text){const txt=cleanText(text),exact=gapStatic.get(txt);if(exact)return {e:exact,values:{}};for(const t of gapTemplates){const match=t.re.exec(txt);if(match)return {e:t.e,values:Object.fromEntries(t.fields.map((v,i)=>[v,match[i+1]]))}}return null}
 function resolveGap(e,values={},profile=''){
  profile=({rakan:'ezz',nawaf:'ziyad',mazin:'fawaz',resident_01:'male',resident_02:'female'})[profile]||profile;
  const group=e.id.startsWith('flight_ops.')||e.id.startsWith('airport_ui.')?'airport_services':'gap';
  const clip=f=>({id:e.id,file:'recordings/'+f,group});
  if(!e.sequence){const file=e.files.find(f=>f.split('/').at(-2)===profile)||e.files[0];return [clip(file)]}
  return e.sequence.map(v=>{
   if(v.file)return clip(v.file);
   const val=cleanText(values[v.variable]);if(!val)return null;
   const n=numberText(val);if(numericVars.has(v.variable)&&/^\d+$/.test(n)&&gapNumbers.has(Number(n)))return clip('00_variables/numbers/number__'+Number(n)+'.wav');
   // Preserve the actual value, never substitute a nearby but incorrect number.
   return {id:e.id,tts:val,variable:v.variable,group};
  })
 }
 function laterGap(ms=120){if(gapTimer!==null)return;gapTimer=setTimeout(()=>{gapTimer=null;pumpGaps()},ms)}
 function queueGap(match,opts={}){
  if(!match||!gapAudible())return false;
  const {e,values}=match,seq=resolveGap(e,values,opts.profile);
  if(!seq.length||seq.some(v=>!v))return false;
  const key='gap:'+e.id+'|'+JSON.stringify(values)+'|'+(opts.profile||'');
  if(duplicate(key,opts.dedupeMs??3500))return true;
  // Ordinary notifications do not interrupt airport, resident or custody
  // dialogue. A short bounded queue preserves distinct events without backlog.
  const item={e,seq,at:now(),values};
  if(gapQueue.length>=4){gapQueue.shift();gapSkipped++}
  gapQueue.push(item);pumpGaps();return true;
 }
 function pumpGaps(){
  if(!gapQueue.length)return;if(!gapAudible()){gapQueue=[];return}
  while(gapQueue.length&&now()-gapQueue[0].at>6500){gapQueue.shift();gapSkipped++}
  if(!gapQueue.length)return;
  if(active?.fallback&&!g.speechSynthesis?.speaking&&now()-(active.fallbackStarted||0)>650)clearActive('legacy-finished');
  if(active){laterGap();return}
  const item=gapQueue.shift();playGapSequence(item).finally(()=>{if(gapQueue.length)laterGap(60)});
 }
 function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
 async function speakGapValue(v,a,token){
  const synth=g.speechSynthesis,Utterance=g.SpeechSynthesisUtterance;
  const voices=synth?.getVoices?.()||[],arabic=voices.find(q=>/^ar(?:-|$)/i.test(q.lang||''));
  if(!synth||!Utterance||!arabic){gapSkipped++;return false}
  if(token!==serial||active!==a||!gapAudible())return false;
  a.tts=true;gapTTS++;
  await new Promise(resolve=>{let ended=false;const finish=()=>{if(ended)return;ended=true;clearTimeout(timer);resolve()};const timer=setTimeout(()=>{try{synth.cancel()}catch{}finish()},4000);try{const u=new Utterance(v.tts);u.voice=arabic;u.lang=arabic.lang||'ar-SA';u.rate=.95;u.volume=Math.min(.8,Math.max(.05,(bus()?.volume?.()??.8)*.75));u.onend=finish;u.onerror=finish;synth.speak(u)}catch{finish()}});
  a.tts=false;return true;
 }
 async function playGapSequence({e,seq,values}){
  if(!gapAudible()||active)return false;const found=bus()?.voiceContext?.();if(!found?.audio||!found?.master)return false;
  const token=++serial,a={token,nodes:[],gains:[],groups:new Set(seq.map(v=>v.group)),fallback:false,gap:true,tts:false};active=a;
  last={ids:[e.id],files:seq.filter(v=>v.file).map(v=>v.file),variables:values,pack:'gaps',status:'loading',token};
  try{
   const bs=await Promise.all(seq.map(v=>v.file?buffer(found.audio,v.file,GAP_ROOT):null));
   if(token!==serial||active!==a||!gapAudible())return false;
   // One active voice at any instant, shared context, mute/visibility handled by
   // existing stop(). Audio files are lazy-decoded and share the same LRU.
   gapStarted++;started++;last={...last,status:'playing'};try{g.dispatchEvent?.(new CustomEvent('frontier-voice-play',{detail:{...last}}))}catch{}
   for(let i=0;i<seq.length;i++){
    if(token!==serial||active!==a||!gapAudible())return false;
    if(seq[i].tts){await speakGapValue(seq[i],a,token);continue}
    const b=bs[i],ctx=found.audio,src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=b.audio;gain.gain.value=b.gain*.73;src.connect(gain);gain.connect(found.master);a.nodes.push(src);a.gains.push(gain);
    await new Promise(resolve=>{let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);try{src.disconnect();gain.disconnect()}catch{}resolve()};const timer=setTimeout(finish,Math.ceil((b.audio.duration+.3)*1000));src.onended=finish;src.start(ctx.currentTime+.012)});
    if(i+1<seq.length)await delay(20);
   }
   if(active===a){active=null;last={...last,status:'completed'}}return true;
  }catch(err){if(active===a){gapFailed++;failed++;clearActive('gap-decode-failed');last={...last,status:'failed',error:String(err?.message||err)}}return false}
  finally{if(active===a){clearActive('gap-interrupted')}}
 }
 async function playGap(id,values={},opts={}){try{await loadGaps();const e=gapIds.get(id);return e?queueGap({e,values},opts):false}catch{gapFailed++;return false}}
 async function notify(text,opts={}){
  if(!gapAudible())return false;const options={dedupeMs:3500,...opts,group:opts.group||undefined};
  if(audible())try{await load();const seq=exact(text,options.group);if(seq)return await start(seq,options)}catch{}
  if(options.group)return options.fallback&&audible()?playText(text,options):false;
  try{await loadGaps();const match=matchGap(text);if(match)return queueGap(match,options)}catch{gapFailed++}return options.fallback&&audible()?playText(text,options):false
 }
 const inspectGap=()=>({ready:!!gapManifest,entries:gapIds.size,templates:gapTemplates.length,static:gapStatic.size,started:gapStarted,failed:gapFailed,tts:gapTTS,skipped:gapSkipped,queued:gapQueue.length});
 async function previewGap(text,profile=''){await loadGaps();const m=matchGap(text);return m?{id:m.e.id,values:m.values,sequence:resolveGap(m.e,m.values,profile)}:null;}
 
 function actorProfile(group,actor){
  const d=actor?.g?.userData||actor?.userData||actor||{};
  if(group==='resident')return d.woman||d.kind==='woman'||d.kind==='girl'?'resident_02':'resident_01';
  if(group==='patrol_officer'){const stable=String(d.seed??actor?.seed??actor?.worldId??actor?.phase??actor?.originX??actor?.role??'0');let hash=0;for(const c of stable)hash=(hash*31+c.charCodeAt(0))|0;return (hash&1)?'officer_02':'officer_01'}
  return undefined
 }
 function speaker(name){return ({
  'مضيفة الطيران':{group:'cabin_crew',profile:'female'},'مضيف الطيران':{group:'cabin_crew',profile:'male'},'طاقم الضيافة':{group:'cabin_crew'},'راكب':{group:'passenger'},'الكابتن':{group:'captain'},'مساعد الطيار':{group:'copilot'},'ضابط المناوبة':{group:'custody_officer'},'الاستقبال':{group:'custody_reception'},'ناصر  ·  المحامي':{group:'lawyer_nasser'}
 })[name]||null}
 function inspect(){return {ready:!!manifest,clips:clips.size,segments:segments.size,sourceRevision:manifest?.source_revision,started,failed,decoded,stopped,cacheCount:cache.size,cacheBytes,active:!!active,last}}
 g.addEventListener?.('frontier-audio-silenced',()=>stop('muted-or-paused'));g.addEventListener?.('pagehide',()=>stop('page-hidden'));g.document?.addEventListener('visibilitychange',()=>{if(g.document.hidden)stop('page-hidden')});
 g.FrontierVoices={load,play,sequence,playText,notify,playGap,previewGap,inspectGap,actorProfile,speaker,stop,stopGroup,inspect};
 // Load the small authoritative index only; recording data remains lazy.
 load().catch(()=>{});loadGaps().catch(()=>{});
})(typeof window!=='undefined'?window:globalThis);
