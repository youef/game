/* A room-independent UTC climate. Every browser evaluates the same fixed
 * cycle and transition at the same instant; joining, pausing, device
 * graphics quality, or a different room cannot change the world's weather.
 */
(function(){
 const cycle=Object.freeze(['clear','clouds','snow','blizzard','mist','rain','sunset','night','nightRain','nightSnow','dawn','dust']);
 const SLOT=900000,DAY=86400000,TRANSITION=18000;
 const mod=(n,m)=>((n%m)+m)%m,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 const snow=id=>['snow','blizzard','nightSnow'].includes(id);
 const rain=id=>id==='rain'||id==='nightRain';
 const hash=n=>{let x=Math.imul(n|0,0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296};
 // Integral of the smoothstep ramp, so snow drift never jumps between
 // slots. Full cycle repeats every three UTC hours; the day clock keeps shader
 // numbers small and avoids losing floating-point timing precision.
 const storm=id=>id==='blizzard'?1:0;
 const rampIntegral=u=>u*u*u-.5*u*u*u*u;
 function stormSeconds(before,target,ms){
  const t=Math.min(ms,TRANSITION),u=t/TRANSITION;
  return (before*t+(target-before)*TRANSITION*rampIntegral(u)+target*Math.max(0,ms-TRANSITION))/1000;
 }
 const fullStorm=cycle.reduce((n,id,i)=>n+stormSeconds(storm(cycle[mod(i-1,cycle.length)]),storm(id),SLOT),0);
 function sample(ms){
  if(!Number.isFinite(ms))ms=0;
  const slot=Math.floor(ms/SLOT),index=mod(slot,cycle.length),elapsed=mod(ms,SLOT);
  const current=cycle[index],previous=cycle[mod(index-1,cycle.length)],next=cycle[(index+1)%cycle.length];
  const night=mod(ms,DAY),cyclesToday=Math.floor(night/(SLOT*cycle.length));
  let drift=cyclesToday*fullStorm;
  for(let i=0;i<index;i++)drift+=stormSeconds(storm(cycle[mod(i-1,cycle.length)]),storm(cycle[i]),SLOT);
  drift+=stormSeconds(storm(previous),storm(current),elapsed);
  const cover=mix(snow(previous)?1:0,snow(current)?1:0,smooth(elapsed/(snow(current)?24000:rain(current)?26000:45000)));
  // Rain cells share a deterministic storm cadence. Flash and following
  // thunder envelope are functions of UTC, not per-client random timers.
  let lightning=null;
  if(rain(current)){
   const segment=Math.floor(elapsed/15000),seed=slot*Math.ceil(SLOT/15000)+segment;
   const at=segment*15000+3800+hash(seed)*4100,age=(elapsed-at)/1000;
   if(age>=0&&age<2.1){lightning={id:seed,flash:Math.max(0,.55-age*2.9),thunder:age>=1.1&&age<1.8,angle:hash(seed+4242)*Math.PI*2,distance:165+hash(seed+31337)*115}}
  }
  return {slot,index,current,previous,next,elapsed,remaining:Math.ceil((SLOT-elapsed)/1000),progress:elapsed/SLOT,
   blend:smooth(elapsed/TRANSITION),cover,seconds:night/1000,drift:night/1000*.25+drift*8.5,lightning};
 }
 const numbers=['y','si','hi','fn','ff','cl','cd','rain','st','ex','lamp','L','night','dust','snow','blizzard'];
 const colors=['sc','hs','hg','fc','top','hor'];
 function apply(A,profiles,state){
  const a=profiles[state.previous],b=profiles[state.current],k=state.blend;
  for(const key of numbers)A[key]=mix(a[key]??0,b[key]??0,k);
  for(const key of colors){
   const c=a[key],d=b[key];A[key].setRGB(mix(c[0],d[0],k),mix(c[1],d[1],k),mix(c[2],d[2],k));
  }
  const delta=Math.atan2(Math.sin(b.az-a.az),Math.cos(b.az-a.az));
  A.az=a.az+delta*k;A.cover=state.cover;
  const wetDuration=b.wet>a.wet?18000:b.rain?18000:42000;
  A.wet=mix(a.wet??0,b.wet??0,smooth(state.elapsed/wetDuration));
  return A;
 }
 function estimate(date,age,send,receive){
  const server=Date.parse(date),cached=Number(age??0),rtt=receive-send;
  if(!Number.isFinite(server)||server<1577836800000||server>4102444800000||!Number.isFinite(cached)||cached<0||cached>600||rtt<0||rtt>6000)return null;
  return server+cached*1000+500+rtt*.5-receive;
 }
 function createClock({wall=()=>Date.now(),steady,request,url,nonce=()=>Math.random().toString(36).slice(2)}={}){
  let offset=0,synced=false,updating=null,lastSync=0,sequence=0,anchorServer=0,anchorMono=0;
  const now=()=>synced&&steady?anchorServer+Math.max(0,steady()-anchorMono):wall()+offset;
  function state(){return sample(now())}
  async function refresh(){
   if(!request||!url)return false;
   if(updating)return updating;
   updating=(async()=>{
    const start=wall(),target=new URL(url);target.searchParams.set('world-clock',nonce()+'-'+(++sequence));
    const abort=typeof AbortController!=='undefined'?new AbortController():null;
    const timeout=abort?setTimeout(()=>abort.abort(),6000):null;
    try{
     const response=await request(target.href,{method:'HEAD',cache:'no-store',credentials:'same-origin',signal:abort?.signal});
     if(!response.ok)return false;
     const end=wall(),value=estimate(response.headers.get('date'),response.headers.get('age'),start,end);
     if(value===null)return false;
     offset=value;anchorServer=end+offset;anchorMono=steady?.()??0;synced=true;lastSync=end;return true;
    }catch{return false}
    finally{if(timeout!==null)clearTimeout(timeout)}
   })();
   try{return await updating}finally{updating=null}
  }
  return {state,now,refresh,get synchronized(){return synced&&(steady?steady()-anchorMono:Math.abs(wall()-lastSync))<360000},get lastSync(){return lastSync},minutes:SLOT/60000};
 }
 const api={cycle,SLOT,TRANSITION,sample,apply,estimate,createClock};
 if(typeof document!=='undefined'&&typeof location!=='undefined'&&typeof fetch==='function'){
  const url=new URL('./index.html',location.href).href;
  const clock=createClock({request:window.QafarOffline?.active?undefined:fetch.bind(window),url,steady:()=>performance.now()});
  clock.refresh();
  setInterval(()=>{if(!document.hidden)clock.refresh()},120000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)clock.refresh()});
  window.addEventListener('pageshow',()=>clock.refresh());
  api.clock=clock;
 }
 window.FrontierClimate=api;
})();
