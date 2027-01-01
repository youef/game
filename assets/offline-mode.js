/* Local-only mode is selected by the explicit offline navigation; online accounts are untouched. */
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
 let registration=null,dialog=null,state=null,loading=false,downloadPort=null;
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
  dialog.addEventListener('cancel',e=>{if(loading){e.preventDefault()}});
 }
 function button(parent,text,cls,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.className=cls||'';b.onclick=fn;parent.append(b);return b}
 function paint(){
  elements();dialog.dir=t('rtl','ltr');dialog.replaceChildren();
  const head=document.createElement('header'),h=document.createElement('h2');h.id='offTitle';h.textContent=t('اللعب بدون إنترنت','Offline play');head.append(h);const close=button(head,'×','off-close',()=>dialog.close());close.setAttribute('aria-label',t('إغلاق','Close'));close.disabled=loading;dialog.append(head);
  const body=document.createElement('section');body.className='off-body';dialog.append(body);
  const label=document.createElement('p');label.className='off-status';label.setAttribute('role','status');
  label.textContent=state?.ready?t('✓ حزمة العالم كاملة وجاهزة على هذا الجهاز','✓ Complete world stored and ready on this device'):t('لم يكتمل تنزيل العالم بعد','The world has not been fully downloaded');body.append(label);
  if(active){const m=document.createElement('p');m.textContent=t('أنت الآن في الوضع الفردي المحلي. حسابك وغرف اللعب الجماعي منفصلة.','You are in local single-player. Your online account and rooms are separate.');body.append(m)}
  if(!safeStorage){const p=document.createElement('p');p.className='off-warning';p.textContent=t('تعذر عزل حفظ اللاعب المحلي؛ أوقفنا الدخول لحماية حسابك.','Local profile isolation failed; entry is disabled to protect your account.');body.append(p)}
  const cand=state?.candidate,ready=state?.ready;
  if(cand){const info=document.createElement('p');info.className='off-size';info.append(document.createTextNode(t('الحزمة الكاملة: ','Complete pack: ')));const n=document.createElement('bdi');n.dir='ltr';n.textContent=mib(cand.bytes)+' · '+cand.files;info.append(n,document.createTextNode(' '+t('ملف','files')));body.append(info)}
  else if(ready){const info=document.createElement('p');info.className='off-size';info.textContent=mib(ready.bytes)+' · '+ready.files+' '+t('ملف','files');body.append(info)}
  if(state?.pending?.reuseCount){const p=document.createElement('p');p.textContent=t('سيتم استخدام الملفات المحفوظة سابقًا دون إعادة تنزيلها: ','Previously downloaded files will be reused: ')+state.pending.reuseCount;body.append(p)}
  const prog=document.createElement('progress');prog.id='offProgress';prog.max=cand?.bytes||ready?.bytes||1;prog.value=state?.pending?.bytes??(ready?.bytes||0);body.append(prog);
  const count=document.createElement('p');count.id='offCount';count.className='off-count';count.dir='ltr';count.textContent=cand?mib(prog.value)+' / '+mib(cand.bytes)+(state?.pending?' · '+state.pending.done+'/'+cand.files:''):'';body.append(count);
  const note=document.createElement('p');note.id='offNote';note.className='off-note';note.setAttribute('role','alert');body.append(note);
  const actions=document.createElement('div');actions.className='off-actions';body.append(actions);
  if(loading){button(actions,t('إيقاف مؤقت','Pause download'),'off-secondary',async()=>{try{await ask('PAUSE')}catch{}})}
  else{
   if(ready&&!active)button(actions,t('ادخل العالم بدون إنترنت','Play offline'),'off-main',()=>navigate('offline',ready.version)).disabled=!safeStorage;
   if(cand&&(!ready||ready.version!==cand.version)){
    const requiredStorage=Math.max(0,cand.bytes-(state.pending?.bytes||0)),missing=Math.max(0,requiredStorage-(state.pending?.reuseBytes||0));
    button(actions,state.pending?.done?t('استئناف التنزيل','Resume download'):ready?t('تنزيل التحديث','Download update'):t('تنزيل العالم الآن','Download world'),'off-main',()=>begin(cand,missing,requiredStorage));
   }
   if(navigator.onLine)button(actions,t('تحقق من الحزمة والتحديثات','Check pack and updates'),'off-secondary',()=>refresh(true));
   if(active)button(actions,t('العودة للعب المتصل','Return to online play'),'off-secondary',()=>{if(navigator.onLine)navigate('online');else note.textContent=t('العودة للحساب تتطلب اتصالًا بالإنترنت.','Online play requires internet.')});
  }
  const help=document.createElement('small');help.textContent=t('التنزيل الأول يحتاج اتصالًا، ويفضل Wi‑Fi ومساحة كافية. على iPhone أضف اللعبة للشاشة الرئيسية وافتحها منها ثم نزّل الحزمة هناك. أبقِ التطبيق مفتوحًا أثناء التنزيل. قد يحذف المتصفح الملفات عند نقص المساحة؛ اللعب الجماعي والحسابات تحتاج إنترنت.','First download needs internet (Wi-Fi recommended) and free space. On iPhone, Add to Home Screen, open the installed app, then download there. Keep it open while downloading. Browsers may evict data under storage pressure. Accounts and multiplayer need internet.');body.append(help);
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
   if(r.kind==='complete')state.ready=r.ready;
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
  else worker().catch(()=>{});
 }
 window.QafarOffline={active,get safeStorage(){return safeStorage},open,explain,attach,storagePrefix:prefix};
})();
