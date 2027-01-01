/* Optional pixel/layout regression check: npm install playwright in your test
   environment, then node tools/check-lobby-browser.cjs. Set CHROMIUM_PATH to
   use a local Chromium, LOBBY_WEBGL=1 for software-GPU avatar checks, and
   LOBBY_SCREENSHOTS=/path to collect screenshots. No real account is used. */
const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),webgl=process.env.LOBBY_WEBGL==='1';
const mime={'.js':'application/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://test').pathname));
 if(!p.startsWith(root+path.sep)&&p!==root){res.writeHead(403);res.end();return}
 if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');
 if(!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return}
 res.setHeader('Content-Type',mime[path.extname(p)]||'application/octet-stream');
 fs.createReadStream(p).pipe(res);
});
const rectScript=el=>{
 const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,right:r.right}};
 const items={};for(const s of ['.df-top','.df-model','.df-roster','.df-launch','.df-inspect','#flPlay','#flAccount','#flServer','#flRoster','#flPortrait'])items[s]=rect(el.querySelector(s));
 const p=el.querySelector('#flPlay'),r=p.getBoundingClientRect();
 return {viewport:[innerWidth,innerHeight],root:rect(el),items,hit:p.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),overflow:[...el.querySelectorAll('.df-launch,.df-roster')].map(e=>[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])};
};
function verifyLayout(result,name){
 const {items,root,viewport}=result;
 assert(result.hit,name+' play occluded');
 assert(root.bottom<=viewport[1]+1,name+' root extends below viewport');
 assert(items['#flPlay'].bottom<=viewport[1]+1&&items['#flPlay'].w>90,name+' play clipped');
 assert(items['.df-model'].y>=items['.df-top'].bottom,name+' model overlaps header');
 assert(items['.df-model'].bottom<=items['.df-launch'].y+1,name+' model overlaps launch');
 assert(items['#flPortrait'].bottom<=items['.df-inspect'].y+2,name+' model overlaps controls');
 assert(result.overflow.every(a=>a.every(x=>x<=2)),name+' clipped panel');
}
(async()=>{
 let browser;
 try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage',...(webgl?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-gpu'])]});
  const cases=webgl?[['3d-small',320,568,true,false],['3d-desktop',1366,768,false,false]]:[['iphone-portrait',355,768,true,false],['iphone-landscape',768,355,true,false],['short',640,280,true,false],['iphone-small',320,568,true,false],['direct-portrait',390,650,true,true],['desktop',1366,768,false,false]];
  for(const [name,width,height,mobile,direct] of cases){
   const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,locale:'ar-SA',reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
   await page.goto(url+(direct?'/world.html':'/index.html'),{waitUntil:'domcontentloaded'});
   const f=direct?page:page.frameLocator('iframe'),lobby=f.locator('#frontierLobby');
   await lobby.waitFor({state:'visible',timeout:20000});
   verifyLayout(await lobby.evaluate(rectScript),name+' Arabic');
   if(webgl){
    await f.locator('#flInspect').click();
    await f.locator('#flPortrait').waitFor({state:'hidden',timeout:30000});
    const geometry=await lobby.evaluate(el=>{
     const r=s=>el.querySelector(s).getBoundingClientRect();
     return {outfit:r('#flOutfit').bottom,canvas:r('.df-model canvas').bottom,height:r('.df-model canvas').height,controls:r('.df-inspect').top,dock:r('.df-launch').top};
    });
    assert(geometry.outfit<=geometry.dock+1&&geometry.canvas<=geometry.controls+2&&geometry.height>=45,name+' 3D geometry overlaps');
    await f.locator('#flNext').click();await f.locator('#flStyle').click();
    await f.locator('.look-panel').waitFor({state:'visible',timeout:15000});
   }else{
    await f.locator('[data-character="mazin"]').click();assert.equal(await f.locator('#flHeroName').textContent(),'فواز');
    await f.locator('#flGear').click();await f.locator('#dfClose').waitFor({state:'visible'});await f.locator('#dfClose').click();
    await f.locator('#flServer').click();await f.locator('#dfClose').waitFor({state:'visible'});await f.locator('#dfClose').click();
    await f.locator('#flLang').click();assert.equal(await lobby.getAttribute('dir'),'ltr');verifyLayout(await lobby.evaluate(rectScript),name+' English');
    await f.locator('#flLang').click();
    await f.locator('[data-character="rakan"]').click();
   }
   if(process.env.LOBBY_SCREENSHOTS){fs.mkdirSync(process.env.LOBBY_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.LOBBY_SCREENSHOTS,name+'.png'),animations:'disabled'})}
   await page.close();console.log('PASS',name,webgl?'actual GLB preview, controls and studio':'Arabic/English layout, visible play, settings and server selector');
  }
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
