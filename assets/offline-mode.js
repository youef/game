/* Verified world downloads for fast online play or explicitly isolated offline play. */
(function(){
 'use strict';
 const params=new URLSearchParams(location.search),active=params.get('offline')==='1',prefix='qafar-offline-local-v1:';
 let safeStorage=true;
 if(active){
  // All existing gameplay stores use Storage methods. A facade keeps EVERY local key
  // (profile, wardrobe, garage, inventory, quest and checkpoints) separate from the online account.
  try{
   const raw=window.localStorage,get=raw.getItem.bind(raw),set=raw.setItem.bind(raw),remove=raw.removeItem.bind(raw),key=raw.key.bind(raw);
   const names=()=>Array.from({length:raw.length},(_,i)=>key(i)).filter(k=>k?.startsWith(prefix));
   const facade={getItem:k=>get(prefix+String(k)),setItem:(k,v)=>set(prefix+String(k),String(v)),removeItem:k=>remove(prefix+String(k)),key:i=>names()[Number(i)]?.slice(prefix.length)??null,clear:()=>names().forEach(remove),get length(){return names().length}};
   Object.defineProperty(window,'localStorage',{configurable:true,value:facade});
   if(window.localStorage!==facade)throw Error('Unable to isolate local profile');
  }catch(e){safeStorage=false;console.error('Offline local storage isolation unavailable',e);document.open();document.write('<!doctype html><html lang=ar dir=rtl><meta charset=utf-8><title>وضع اللعب المحلي</title><body style="background:#101923;color:white;padding:28px;font:18px system-ui"><h1>تعذر عزل حفظ اللاعب المحلي</h1><p>تم إيقاف التشغيل لحماية بيانات حسابك. جرّب فتح اللعبة في نافذة عادية أو من الشاشة الرئيسية.</p></body></html>');document.close();return}
 }
 const t=(ar,en)=>(window.GameI18n?.get?.()||document.documentElement.lang)==='en'?en:ar;
 const mib=n=>(n/1000000).toFixed(1)+' MB';
 function topURL(mode,version){const u=new URL('./',location.href);u.search='';u.hash='';if(mode==='offline'){u.searchParams.set('offline','1');u.searchParams.set('pack',version)}else u.searchParams.set('online','1');return u.href}
 function navigate(mode,v){try{window.top.location.href=topURL(mode,v)}catch{location.href=topURL(mode,v)}}
 let registration=null,dialog=null,state=null,loading=false,downloadPort=null,preflight=null;
 const skipKey=build=>'qafar-fast-pack-skip:'+build;
 async function worker(update=false){
  if(!('serviceWorker'in navigator)||!window.isSecureContext)throw Error('unsupported');
  registration??=await navigator.serviceWorker.getRegistration('./')||await navigator.serviceWorker.register('./sw.js',{scope:'./'});
  if(update&&navigator.onLine)try{await Promise.race([registration.update(),new Promise(resolve=>setTimeout(resolve,4000))])}catch{}
  const reg=await navigator.serviceWorker.ready;return reg.active||registration.active||navigator.serviceWorker.controller;
 }
 function ask(type,data={},onProgress){
  return new Promise(async(resolve,reject)=>{
   try{
    const sw=await worker();if(!sw)throw Error('unsupported');
    const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('timeout'))},type==='DOWNLOAD'?1800000:30000);
    if(type==='DOWNLOAD')downloadPort=channel.port1;
    channel.port1.onmessage=e=>{const m=e.data||{};if(m.kind==='progress'){onProgress?.(m);return}
     clearTimeout(timer);channel.port1.close();if(type==='DOWNLOAD')downloadPort=null;
     m.kind==='error'?reject(Error(m.code||'connection')):resolve(m)};
    sw.postMessage({type,...data},[channel.port2]);
   }catch(e){reject(e)}
  });
 }
 function msg(code){
  return ({unsupported:t('هذا المتصفح لا يدعم التنزيل دون إنترنت. جرّب Safari أو Chrome بإصدار حديث.','Offline downloads are unavailable in this browser. Try current Safari or Chrome.'),
   quota:t('مساحة التخزين غير كافية. حرّر مساحة ثم استأنف؛ الملفات المكتملة محفوظة.','Not enough storage. Free some space, then resume; completed files remain stored.'),
   integrity:t('تغيّر أحد ملفات اللعبة أثناء التنزيل. أعد المحاولة بعد اكتمال التحديث.','A game file changed during download. Retry once the deployment finishes.'),
   paused:t('توقف التنزيل. يمكنك استئنافه من الملفات المكتملة.','Download paused. Resume from completed files.'),
   'manifest-changed':t('يتوفر تحديث أحدث. اضغط تحقق ثم استأنف تنزيله.','A newer update is available. Check again, then resume it.'),
   storage:t('تعذّر الوصول إلى تخزين المتصفح. قد تحتاج إلى مساحة إضافية أو نافذة عادية.','Browser storage is unavailable. Free space or use a normal window.'),
   connection:t('انقطع الاتصال أو تعذر تنزيل ملف. الاستئناف لا يعيد الملفات المكتملة.','Connection lost or a file failed. Resume without re-downloading completed files.')})[code]||t('تعذّر إكمال التنزيل. يمكنك إعادة المحاولة.','Download could not complete. You can retry.');
 }
 function elements(){
  if(dialog)return;
  dialog=document.createElement('dialog');dialog.id='qafarOfflineMenu';dialog.setAttribute('data-no-i18n','');dialog.setAttribute('aria-labelledby','offTitle');document.body.append(dialog);
  dialog.addEventListener('cancel',e=>{if(loading||preflight){e.preventDefault();if(!loading)finishPreflight(null)}});
  dialog.addEventListener('close',()=>{if(preflight&&!loading)finishPreflight(null)});
 }
 function button(parent,text,cls,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls||'';b.onclick=fn;parent.append(b);return b}
 function paint(){
  elements();dialog.dir=t('rtl','ltr');dialog.replaceChildren();
  const head=document.createElement('header'),h=document.createElement('h2');h.id='offTitle';h.textContent=t('تنزيل العالم · لعب أسرع','World download · fast play');head.append(h);const close=button(head,'×','off-close',()=>preflight?finishPreflight(null):dialog.close());close.setAttribute('aria-label',t('إغلاق','Close'));close.disabled=loading;dialog.append(head);
  const body=document.createElement('section');body.className='off-body';dialog.append(body);
  const label=document.createElement('p');label.className='off-status';label.setAttribute('role','status');
  label.textContent=state?.fastReady?t('✓ العالم محمّل ومتحقق منه للعب المتصل السريع وبدون إنترنت','✓ Verified world ready for fast online and offline play'):state?.ready?t('✓ نسخة محلية مكتملة؛ تحقق من التحديث للعب المتصل السريع','✓ Complete local copy; check updates for fast online play'):t('حمّل المجسمات والخامات والأصوات مرة واحدة إلى جهازك','Download models, textures and sounds once onto your device');body.append(label);
  if(!active){const p=document.createElement('p');p.className='off-explain';p.textContent=t('بعد التنزيل تُقرأ ملفات العالم المحفوظة من جهازك أثناء اللعب المتصل بدل إعادة طلبها من الإنترنت. يبقى اتصال اللاعبين والحساب عبر الشبكة. لا يلزم تنزيل الحزمة للعب العادي.','After download, connected play reads world assets from your device rather than fetching them again. Player sync and accounts still use the network. The download is optional.');body.append(p)}
  if(active){const m=document.createElement('p');m.textContent=t('أنت الآن في الوضع الفردي المحلي. حسابك وغرف اللعب الجماعي منفصلة.','You are in local single-player. Your online account and rooms are separate.');body.append(m)}
  if(!safeStorage){const p=document.createElement('p');p.className='off-warning';p.textContent=t('تعذر عزل حفظ اللاعب المحلي؛ أوقفنا الدخول لحماية حسابك.','Local profile isolation failed; entry is disabled to protect your account.');body.append(p)}
  const cand=state?.candidate,ready=state?.ready,fastReady=state?.fastReady;
  if(cand){const info=document.createElement('p');info.className='off-size';info.append(document.createTextNode(t('الحزمة الكاملة: ','Complete pack: ')));const n=document.createElement('bdi');n.dir='ltr';n.textContent=mib(cand.bytes)+' · '+cand.files;info.append(n,document.createTextNode(' '+t('ملف','files')));body.append(info)}
  else if(ready){const info=document.createElement('p');info.className='off-size';info.textContent=mib(ready.bytes)+' · '+ready.files+' '+t('ملف','files');body.append(info)}
  if(state?.pending?.reuseCount){const p=document.createElement('p');p.className='off-reuse';p.textContent=t('سيُعاد استعمال الملفات المطابقة دون تنزيلها من الإنترنت: ','Verified matching files reused without network download: ')+state.pending.reuseCount;body.append(p)}
  const prog=document.createElement('progress');prog.id='offProgress';prog.max=cand?.bytes||ready?.bytes||1;prog.value=state?.pending?.bytes??(ready?.bytes||0);body.append(prog);
  const count=document.createElement('p');count.id='offCount';count.className='off-count';count.dir='ltr';count.textContent=cand?mib(prog.value)+' / '+mib(cand.bytes)+(state?.pending?' · '+state.pending.done+'/'+cand.files:''):'';body.append(count);
  const note=document.createElement('p');note.id='offNote';note.className='off-note';note.setAttribute('role','alert');body.append(note);
  const actions=document.createElement('div');actions.className='off-actions';body.append(actions);
  if(loading){button(actions,t('إيقاف مؤقت','Pause download'),'off-secondary',async()=>{try{await ask('PAUSE')}catch{}})}
  else{
   if(fastReady&&!active&&navigator.onLine&&(!preflight||state.workerBuild===preflight.build))button(actions,t('ابدأ اللعب المتصل السريع','Play online · local assets'),'off-main',()=>preflight?finishPreflight({version:fastReady.version,build:state.workerBuild}):navigate('online')).disabled=!safeStorage;
   if(ready&&!active)button(actions,t('ادخل العالم بدون إنترنت','Play offline'),'off-secondary',()=>navigate('offline',ready.version)).disabled=!safeStorage;
   if(cand&&(!ready||ready.version!==cand.version)){
    const requiredStorage=Math.max(0,cand.bytes-(state.pending?.bytes||0)),missing=Math.max(0,requiredStorage-(state.pending?.reuseBytes||0));
    button(actions,state.pending?.done?t('استئناف التنزيل','Resume download'):ready?t('تنزيل الملفات المحدّثة فقط','Download changed files only'):t('تنزيل العالم للعب المتصل السريع','Download world for fast online play'),'off-main',()=>begin(cand,missing,requiredStorage));
   }
   if(navigator.onLine)button(actions,t('تحقق من الحزمة والتحديثات','Check pack and updates'),'off-secondary',()=>refresh(true));
   if(preflight)button(actions,t('العب الآن بدون تنزيل','Play now without download'),'off-secondary',()=>finishPreflight(null));
   if(active)button(actions,t('العودة للعب المتصل','Return to online play'),'off-secondary',()=>{if(navigator.onLine)navigate('online');else note.textContent=t('العودة للحساب تتطلب اتصالًا بالإنترنت.','Online play requires internet.')});
  }
  const help=document.createElement('small');help.textContent=t('التنزيل الأول يحتاج اتصالًا ومساحة كافية (Wi‑Fi أفضل). التحديث يعيد استخدام الملفات المطابقة وقد يحتاج مساحة مؤقتة إضافية. على iPhone أضف اللعبة للشاشة الرئيسية وافتحها منها ثم نزّل الحزمة هناك وأبقها مفتوحة. قد يحذف النظام الملفات عند نقص المساحة. تُحفظ الأصول على القرص وتُفك عند الحاجة؛ لا تُحمّل كلها في الذاكرة. اللاعبون والحسابات يحتاجون إنترنت.','First download needs Wi-Fi and free space. Updates reuse matching files and may briefly need extra storage. On iPhone, Add to Home Screen, open the installed app, and keep it open while downloading. Browser storage can be evicted. Assets are stored on disk and decoded on demand, not loaded all into memory. Accounts and multiplayer require internet.');body.append(help);
 }
 async function refresh(check=navigator.onLine&&!active){
  try{if(check)await worker(true);state=await ask('STATUS',{check});paint()}
  catch(e){paint();dialog.querySelector('#offNote').textContent=msg(e.message)}
 }
 async function begin(cand,missing,requiredStorage){
  const consent=confirm(t('سيتم تنزيل '+mib(missing)+' من ملفات اللعبة. استخدم Wi‑Fi لتجنب استهلاك بيانات الجوال. هل تريد بدء التنزيل؟','Download '+mib(missing)+' of game files? Use Wi-Fi to avoid mobile data charges.'));
  if(!consent)return;
  try{const est=await navigator.storage?.estimate?.();if(est?.quota&&est?.usage!==undefined&&est.quota-est.usage<requiredStorage){dialog.querySelector('#offNote').textContent=msg('quota');return}}catch{}
  try{await navigator.storage?.persist?.()}catch{}
  loading=true;paint();
  try{
   const r=await ask('DOWNLOAD',{version:cand.version},m=>{state.pending={done:m.done,bytes:m.bytes};const p=dialog?.querySelector('#offProgress'),n=dialog?.querySelector('#offCount');if(p){p.max=m.totalBytes;p.value=m.bytes}if(n)n.textContent=mib(m.bytes)+' / '+mib(m.totalBytes)+' · '+m.done+'/'+m.total});
   if(r.kind==='complete'){state.ready=r.ready;state.fastReady=r.fastReady;state.workerBuild=r.workerBuild;}
   loading=false;paint();dialog.querySelector('#offNote').textContent=t('✓ اكتمل التحقق من كل ملفات العالم.','✓ Every world file has been verified.');
  }catch(e){loading=false;const why=e.message;await refresh();dialog.querySelector('#offNote').textContent=msg(why)}
 }
 function open(){
  paint();if(!dialog.open)dialog.showModal();refresh();
 }
 function explain(){open()}
 function attach(button){
  if(!button)return;button.onclick=open;
  if(active){button.classList.add('off-active');button.title=t('وضع فردي محلي · بدون إنترنت','Local single-player · offline');button.setAttribute('aria-label',button.title)}
  else {button.title=t('تنزيل العالم للعب أسرع أو بدون إنترنت','Download world for faster online or offline play');button.setAttribute('aria-label',button.title);worker().catch(()=>{})}
 }
 function finishPreflight(pin){
  const p=preflight;if(!p)return;preflight=null;
  if(!pin)try{sessionStorage.setItem(skipKey(p.build),'1')}catch{}
  if(dialog?.open)dialog.close();p.resolve(pin);
 }
 // The host page shows the choice before expensive world/model setup. A ready
 // compatible pack takes the fast path automatically; unsupported, late or
 // storage-blocked workers never prevent ordinary online play.
 async function bootstrap(build){
  if(active||!navigator.onLine||!('serviceWorker'in navigator)||!window.isSecureContext)return null;
  try{
   const check=async()=>{await worker(true);return ask('STATUS',{check:false})};
   const result=await Promise.race([check(),new Promise(resolve=>setTimeout(()=>resolve(null),5500))]);
   if(!result)return null;state=result;
   if(result.fastReady&&result.workerBuild===build)return {version:result.fastReady.version,build};
   try{if(sessionStorage.getItem(skipKey(build))==='1')return null}catch{}
   return await new Promise(resolve=>{preflight={build,resolve};paint();dialog.showModal();refresh(navigator.onLine)});
  }catch{return null}
 }
 window.QafarOffline={active,get safeStorage(){return safeStorage},open,explain,attach,bootstrap,storagePrefix:prefix};
})();
