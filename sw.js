'use strict';
/* Explicit, integrity-checked single-player asset packs; online requests stay online. */
const BUILD_HINT='__QAFAR_OFFLINE_BUILD__';
const SCOPE=new URL(self.registration.scope),PREFIX='qafar-offline-pack-',META='qafar-offline-meta-v1';
const at=p=>new URL(p,SCOPE).href,metaKey=at('.offline-ready'),markerKey=at('.offline-pack-complete');
const versionOK=v=>typeof v==='string'&&/^[a-f0-9]{20}$/.test(v);
let job=null,activeVersion=null;const complete=new Map();
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
function canonical(url){
 const u=new URL(url);if(u.origin!==SCOPE.origin||!u.pathname.startsWith(SCOPE.pathname))return null;
 let p;try{p=decodeURIComponent(u.pathname.slice(SCOPE.pathname.length))}catch{return null}
 if(!p||p==='index.html')p='index.html';if(p.includes('..')||p.startsWith('/'))return null;
 return p;
}
function validate(m){
 if(!m||m.schema!==1||!versionOK(m.version)||!Array.isArray(m.files)||m.files.length<1||m.files.length>2000)throw Error('invalid-manifest');
 const seen=new Set();let bytes=0;
 for(const f of m.files){if(typeof f.path!=='string'||canonical(at(f.path))!==f.path||seen.has(f.path)||!Number.isSafeInteger(f.bytes)||f.bytes<0||!(/^[a-f0-9]{64}$/).test(f.sha256))throw Error('invalid-manifest');seen.add(f.path);bytes+=f.bytes;}
 if(bytes!==m.bytes||!seen.has('index.html')||!seen.has('world.html'))throw Error('invalid-manifest');return m;
}
async function jsonFrom(cache,key){try{const r=await cache.match(key);return r?await r.json():null}catch{return null}}
function jsonPut(cache,key,value){return cache.put(key,new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}}))}
async function getActive(){
 if(activeVersion&&versionOK(activeVersion))return activeVersion;
 const m=await jsonFrom(await caches.open(META),metaKey);return activeVersion=versionOK(m?.version)?m.version:null;
}
async function getPack(v,verify=false){
 if(!versionOK(v))return null;
 if(!verify&&complete.has(v))return complete.get(v);
 if(!(await caches.keys()).includes(PREFIX+v))return null;const c=await caches.open(PREFIX+v),m=await jsonFrom(c,markerKey);
 try{validate(m)}catch{complete.delete(v);return null}
 if(m.version!==v)return null;
 if(verify){const keys=new Set((await c.keys()).map(r=>canonical(r.url)));if(m.files.some(f=>!keys.has(f.path))){complete.delete(v);return null}}
 const pack={manifest:m,cache:c};complete.set(v,pack);return pack;
}
async function onlineManifest(){
 // Pages edges can temporarily cache a 404 for a stable path during deployment.
 // A build-specific URL cannot inherit that prior negative cache. Stable copies
 // let existing older workers find newer releases and provide independent fallbacks.
 const unique=/^[a-f0-9]{20,40}$/.test(BUILD_HINT)?'assets/offline-manifests/'+BUILD_HINT+'.json':null;
 for(const path of [unique,'offline-manifest.json','assets/offline-manifest.json'].filter(Boolean)){
  try{const r=await fetch(at(path),{cache:'no-store',credentials:'same-origin'});if(!r.ok)continue;const m=validate(await r.json());if(path===unique&&m.build!==BUILD_HINT)continue;return m}catch{}
 }
 throw Error('manifest-unavailable');
}
async function staged(m){
 const c=await caches.open(PREFIX+m.version),keys=new Set((await c.keys()).map(r=>canonical(r.url))),present=m.files.filter(f=>keys.has(f.path));
 const oldV=await getActive(),old=oldV&&oldV!==m.version?await getPack(oldV,true):null,usable=new Map();
 if(old){const previous=new Map(old.manifest.files.map(f=>[f.path,f]));for(const f of m.files){const before=previous.get(f.path);if(!keys.has(f.path)&&before?.sha256===f.sha256&&before.bytes===f.bytes)usable.set(f.path,f)}}
 return {c,keys,done:present.length,bytes:present.reduce((n,f)=>n+f.bytes,0),old,usable,reuseBytes:[...usable.values()].reduce((n,f)=>n+f.bytes,0)};
}
function summary(m){return m?{version:m.version,files:m.files.length,bytes:m.bytes}:null}
async function status(check){
 const v=await getActive(),ready=await getPack(v,true);let candidate=null,pending=null;
 if(check)try{candidate=await onlineManifest();const s=await staged(candidate);pending={done:s.done,bytes:s.bytes,reuseCount:s.usable.size,reuseBytes:s.reuseBytes}}catch{}
 return {kind:'status',ready:summary(ready?.manifest),candidate:summary(candidate),pending,busy:!!job?.running};
}
function notify(j,payload){for(const p of j.ports)try{p.postMessage(payload)}catch{}}
function hex(buf){return Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('')}
function downloadError(e){if(e?.name==='QuotaExceededError')return'quota';if(e?.name==='AbortError')return'paused';if(typeof e?.message==='string'&&/^(?:integrity|http|manifest|quota|storage|aborted)/.test(e.message))return e.message.split(':')[0];return'connection'}
async function runDownload(j,m){
 const stage=await staged(m),{c,keys,old,usable}=stage;let done=stage.done,bytes=stage.bytes,next=0;
 const todo=m.files.filter(f=>!keys.has(f.path));const progress=()=>notify(j,{kind:'progress',version:m.version,done,total:m.files.length,bytes,totalBytes:m.bytes});
 progress();
 // Modest concurrency limits memory pressure, especially for the 24MB models.
 const run=async()=>{while(next<todo.length){if(j.controller.signal.aborted)throw new DOMException('Paused','AbortError');const f=todo[next++];
  const url=at(f.path);if(old&&usable.has(f.path)){const prior=await old.cache.match(url);if(prior){await c.put(url,prior);done++;bytes+=f.bytes;progress();continue}}
  const r=await fetch(url,{cache:'no-store',credentials:'same-origin',signal:j.controller.signal});
  if(!r.ok||r.type==='opaque')throw Error('http:'+f.path);
  const b=await r.clone().arrayBuffer();
  if(b.byteLength!==f.bytes||hex(await crypto.subtle.digest('SHA-256',b))!==f.sha256)throw Error('integrity:'+f.path);
  if(j.controller.signal.aborted)throw new DOMException('Paused','AbortError');
  await c.put(url,r);done++;bytes+=f.bytes;progress();
 }};
 let primaryError=null;const workers=Array.from({length:Math.min(3,todo.length)},()=>run().catch(e=>{primaryError??=e;j.controller.abort();throw e}));
 await Promise.allSettled(workers);if(primaryError)throw primaryError;
 if(j.controller.signal.aborted)throw new DOMException('Paused','AbortError');
 // Publish readiness only after all exact files have been validated and committed.
 await jsonPut(c,markerKey,m);const pack=await getPack(m.version,true);if(!pack)throw Error('storage-incomplete');
 await jsonPut(await caches.open(META),metaKey,{version:m.version});activeVersion=m.version;complete.set(m.version,pack);
 notify(j,{kind:'complete',ready:summary(m),done:m.files.length,total:m.files.length,bytes:m.bytes,totalBytes:m.bytes});
 // Retain old ready packs while an existing offline document is pinned to them.
 const clients=await self.clients.matchAll({includeUncontrolled:true,type:'window'}),pinned=new Set(clients.map(x=>new URL(x.url).searchParams.get('pack')).filter(versionOK));
 for(const name of await caches.keys())if(name.startsWith(PREFIX)){const v=name.slice(PREFIX.length);if(v!==m.version&&!pinned.has(v)){await caches.delete(name);complete.delete(v)}}
}
self.addEventListener('message',e=>{
 const data=e.data||{},port=e.ports[0];if(!port)return;
 if(data.type==='STATUS'){e.waitUntil(status(!!data.check).then(x=>port.postMessage(x)).catch(()=>port.postMessage({kind:'error',code:'storage'})));return}
 if(data.type==='PAUSE'){if(job?.running)job.controller.abort();port.postMessage({kind:'paused'});return}
 if(data.type!=='DOWNLOAD')return;
 if(job?.running){job.ports.add(port);e.waitUntil(job.promise);return}
 const j={ports:new Set([port]),controller:new AbortController(),running:true};job=j;
 j.promise=(async()=>{try{
  const m=await onlineManifest();if(data.version!==m.version)throw Error('manifest-changed');
  await runDownload(j,m);
 }catch(e){notify(j,{kind:'error',code:downloadError(e),paused:j.controller.signal.aborted})}finally{j.running=false;if(job===j)job=null}})();
 e.waitUntil(j.promise);
});
function pinned(url){const u=new URL(url);return u.searchParams.get('offline')==='1'?u.searchParams.get('pack')||'active':null}
async function clientPin(e){if(!e.clientId)return null;const c=await self.clients.get(e.clientId);return c?pinned(c.url):null}
function offlinePage(){return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>الحزمة غير متاحة</title><style>body{background:#101923;color:#eee;font:18px system-ui;padding:36px;line-height:1.9}a{color:#e7c68a}</style><h1>لم يكتمل تنزيل اللعبة</h1><p>اتصل بالإنترنت وافتح اللعبة ثم اختر تنزيل اللعب بدون إنترنت. ستظل الملفات التي اكتمل تنزيلها محفوظة للاستئناف.</p><p><a href="'+at('index.html')+'">العودة إلى اللعبة</a></p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}})}
async function rangeResponse(r,range){
 if(!range)return r;const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m)return new Response(null,{status:416});
 const b=await r.arrayBuffer(),len=b.byteLength;let start=m[1]?Number(m[1]):Math.max(0,len-Number(m[2])),end=m[1]&&m[2]?Number(m[2]):len-1;
 end=Math.min(end,len-1);if(!Number.isFinite(start)||start<0||start>=len||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+len}});
 const h=new Headers(r.headers);h.delete('Content-Encoding');h.set('Content-Range','bytes '+start+'-'+end+'/'+len);h.set('Content-Length',String(end-start+1));h.set('Accept-Ranges','bytes');
 return new Response(b.slice(start,end+1),{status:206,headers:h});
}
async function handle(e){
 const req=e.request,p=canonical(req.url),nav=req.mode==='navigate',online=nav&&new URL(req.url).searchParams.get('online')==='1',own=online?null:pinned(req.url),from=online?null:own||await clientPin(e);
 if(from){
  if(req.method!=='GET'||p===null)return new Response('Offline single-player only',{status:503});
  let v=from==='active'?await getActive():from,pack=await getPack(v,nav);
  if(!pack&&nav){v=await getActive();pack=await getPack(v,true)}
  if(!pack)return nav?offlinePage():new Response('Offline pack missing',{status:503});
  if(nav&&(!own||own==='active'||own!==v)){
   const u=new URL(req.url);u.searchParams.set('offline','1');u.searchParams.set('pack',v);u.searchParams.delete('room');return Response.redirect(u.href,302);
  }
  const r=await pack.cache.match(at(p));
  if(!r)return new Response('Offline asset missing: '+p,{status:503});
  return rangeResponse(r,req.headers.get('Range'));
 }
 // Online navigation is network-first; only a failed navigation may enter the ready local pack.
 try{return await fetch(req)}catch(err){
  if(nav&&p!==null){const v=await getActive(),pack=await getPack(v,true);if(pack){const u=new URL(req.url);u.searchParams.set('offline','1');u.searchParams.set('pack',v);u.searchParams.delete('room');return Response.redirect(u.href,302)}return offlinePage()}
  return Response.error();
 }
}
self.addEventListener('fetch',e=>{e.respondWith(handle(e))});
