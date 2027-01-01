const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),path=require('node:path');
const base='https://game.test/game/',stores=new Map(),events={},clientRows=[];let failing=false,primary404=false,activeData={},requests=[],manifest,gitTree=null;
class Cache{constructor(){this.entries=new Map()}async match(r){let v=this.entries.get(typeof r==='string'?r:r.url);return v?.clone()}async put(r,v){this.entries.set(typeof r==='string'?r:r.url,v.clone())}async delete(r){return this.entries.delete(typeof r==='string'?r:r.url)}async keys(){return [...this.entries.keys()].map(x=>new Request(x))}}
const caches={async open(n){if(!stores.has(n))stores.set(n,new Cache);return stores.get(n)},async keys(){return [...stores.keys()]},async delete(n){return stores.delete(n)}};
const self={registration:{scope:base},clients:{claim(){},async matchAll(){return clientRows},async get(id){return clientRows.find(c=>c.id===id)}},skipWaiting(){},addEventListener(n,fn){events[n]=fn}};
const fetch=async (req)=>{const url=typeof req==='string'?req:req.url;requests.push(url);if(failing)throw Error('network disabled');if(new URL(url).hostname==='api.github.com')return gitTree?new Response(JSON.stringify(gitTree)):new Response('no API',{status:503});const p=new URL(url).pathname.slice('/game/'.length);if(p==='offline-manifest.json')return primary404?new Response('cached 404',{status:404}):new Response(JSON.stringify(manifest));if(p==='assets/offline-manifest.json')return new Response(JSON.stringify(manifest));return Object.hasOwn(activeData,p)?new Response(activeData[p],{headers:{'Content-Type':p.endsWith('.html')?'text/html':'application/octet-stream'}}):new Response('missing',{status:404})};
const ctx=vm.createContext({self,caches,fetch,URL,Request,Response,Headers,AbortController,DOMException,crypto:crypto.webcrypto,console,Map,Set,Promise,Uint8Array,TextEncoder});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),ctx);
function makeManifest(data,version){let files=Object.entries(data).map(([p,v])=>({path:p,bytes:Buffer.byteLength(v),sha256:crypto.createHash('sha256').update(v).digest('hex')}));return {schema:1,version,bytes:files.reduce((n,f)=>n+f.bytes,0),files}}
function call(name,...args){ctx.args=args;return vm.runInContext(name+'(...args)',ctx)}
function job(){return {ports:new Set(),controller:new AbortController(),running:true}}
function req(url,mode='navigate',method='GET',headers={}){return {request:{url,method,mode,headers:new Headers(headers)},clientId:null}}
(async()=>{
 activeData={'index.html':'root','world.html':'first world','assets/model.glb':'abcdefghij'};manifest=makeManifest(activeData,'a'.repeat(20));
 primary404=true;assert.equal((await call('onlineManifest')).version,manifest.version);assert(requests.some(x=>x.endsWith('assets/offline-manifest.json')));primary404=false;
 await call('runDownload',job(),manifest);assert.equal(await call('getActive'),manifest.version);assert((await call('getPack',manifest.version,true)).manifest);
 const rr=await call('handle',req(base+'assets/model.glb?offline=1&pack='+manifest.version,'cors','GET',{Range:'bytes=2-5'}));assert.equal(rr.status,206);assert.equal(await rr.text(),'cdef');assert.equal(rr.headers.get('Content-Range'),'bytes 2-5/10');
 clientRows.push({id:'old',url:base+'?offline=1&pack='+manifest.version});const oldVersion=manifest.version;
 activeData={...activeData,'world.html':'next world'};manifest=makeManifest(activeData,'b'.repeat(20));const s=await call('status',true);assert.equal(s.ready.version,oldVersion);assert.equal(s.pending.reuseCount,2);assert.equal(s.pending.reuseBytes,14);
 requests=[];await call('runDownload',job(),manifest);assert.equal(await call('getActive'),manifest.version);assert(requests.some(x=>x.endsWith('world.html')));assert(!requests.some(x=>x.endsWith('index.html')||x.endsWith('model.glb')));assert((await caches.keys()).includes('qafar-offline-pack-'+oldVersion),'old pinned pack retained');
 const old=await call('handle',req(base+'world.html?offline=1&pack='+oldVersion));assert.equal(await old.text(),'first world');
 const newV=manifest.version;activeData={...activeData,'world.html':'tampered'};manifest=makeManifest({...activeData,'world.html':'expected'},'c'.repeat(20));await assert.rejects(call('runDownload',job(),manifest),/integrity/);assert.equal(await call('getActive'),newV);
 failing=true;const redirected=await call('handle',req(base+'?v=anything'));assert.equal(redirected.status,302);assert(redirected.headers.get('Location').includes('offline=1')&&redirected.headers.get('Location').includes(newV));
 const from={request:{url:'https://external.test/account',method:'POST',mode:'cors',headers:new Headers()},clientId:'old'};assert.equal((await call('handle',from)).status,503);
 await(await caches.open('qafar-offline-pack-'+newV)).delete(base+'world.html');assert.equal((await call('status',false)).ready,null);
 console.log('PASS exact integrity, changed-only updates, retained pinned old pack, offline redirect, range, network isolation and eviction detection');
 failing=false;primary404=false;activeData={'index.html':'root','world.html':'latest world','assets/model.glb':'abcdefghij'};
 const gitId=b=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(b)+'\0').update(b).digest('hex');
 const gitRecords=Object.entries(activeData).map(([name,b])=>({path:name,bytes:Buffer.byteLength(b),gitSha1:gitId(b)})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 const version=crypto.createHash('sha256').update(JSON.stringify(gitRecords)).digest('hex').slice(0,20);
 gitTree={sha:'d'.repeat(40),truncated:false,tree:gitRecords.map(x=>({path:x.path,size:x.bytes,sha:x.gitSha1,type:'blob'})).concat([{type:'blob',path:'assets/offline-manifest.json',size:2,sha:'a'.repeat(40)},{type:'blob',path:'assets/offline-manifests/obsolete.json',size:2,sha:'b'.repeat(40)},{type:'blob',path:'blender/source.blend',size:50,sha:'c'.repeat(40)}])};
 manifest={...makeManifest(activeData,version),source:'repo-snapshot',files:makeManifest(activeData,version).files.map(x=>({...x,gitSha1:gitId(activeData[x.path])}))};
 const current=await call('onlineManifest');assert.equal(current.source,'repo-snapshot');assert.equal(current.version,version);
 activeData['world.html']='future cinematic update';const row=gitTree.tree.find(x=>x.path==='world.html');row.size=Buffer.byteLength(activeData['world.html']);row.sha=gitId(activeData['world.html']);
 const fallback=await call('onlineManifest');assert.equal(fallback.source,'git-tree');assert.notEqual(fallback.version,version);assert.equal(fallback.files.length,3);assert(fallback.files.every(x=>x.gitSha1&&!x.sha256));
 await call('runDownload',job(),fallback);assert.equal(await call('getActive'),fallback.version);
 const changed=await call('handle',req(base+'world.html?offline=1&pack='+fallback.version));assert.equal(await changed.text(),activeData['world.html']);
 console.log('PASS tracked repository snapshot, current public Git tree fallback, Git-object integrity and exclusion of generated manifests/source assets');
})().catch(x=>{console.error(x);process.exit(1)});
