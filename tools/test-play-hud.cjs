const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
global.window=global;const root=path.resolve(__dirname,'..');
require(path.join(root,'assets/snow-play.js'));const F=FrontierSnowPlay;
const index=fs.readFileSync(path.join(root,'index.html'),'utf8'),world=fs.readFileSync(path.join(root,'world.html'),'utf8'),css=fs.readFileSync(path.join(root,'assets/play-hud.css'),'utf8'),snow=fs.readFileSync(path.join(root,'assets/snow-play.js'),'utf8');
const a=index.indexOf('function viewportLayout('),b=index.indexOf('function syncViewport(',a);assert(a>=0&&b>a);const {viewportLayout}=vm.runInNewContext(index.slice(a,b)+';({viewportLayout})');
let n=0;function test(name,f){f();console.log('PASS '+name);n++}
test('full visible frame in horizontal and rotated iPhone dimensions',()=>{
 for(const [w,h,coarse] of [[844,390,true],[932,430,true],[667,375,true],[390,844,true],[430,932,true],[1536,710,false],[390,844,false]]){
  const p=viewportLayout(w,h,coarse),rot=coarse&&h>w;
  assert.equal(p.width,rot?h:w);assert.equal(p.height,rot?w:h);
  assert.equal(p.width*p.height,w*h);assert.equal(p.transform,rot?'translateX('+w+'px) rotate(90deg)':'none');
 }assert(index.includes('visualViewport?.addEventListener'));assert(!index.includes('100dvh - env(safe-area-inset-top'));
});
const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
test('snow HUD avoids instruments, joystick and right controls at common landscape sizes',()=>{
 for(const [w,h] of [[568,320],[667,375],[736,414],[844,390],[932,430],[1366,768],[1536,710]]){
  const left=Math.min(34,Math.max(12,w*.022)),top=Math.min(20,Math.max(9,h*.025)),v={left,top,right:left+Math.max(151,Math.min(208,w*.19)),bottom:top+(h<=520?43:47)};
  const tray={left,top:top+(h<=520?49:55),right:left+175,bottom:top+(h<=520?87:97)};
  const joy={left,top:h-Math.max(12,h*.031)-Math.min(108,Math.max(76,h*.26)),right:left+108,bottom:h-12};
  const p=F.toolbarPlacement({width:w,height:h},v,tray,joy,{width:152,height:76}),rect={...p,right:p.left+152,bottom:p.top+76};
  assert(!overlap(rect,v));assert(!overlap(rect,tray));assert(!overlap(rect,joy));assert(rect.right<w*.55);assert(rect.bottom<=h);
 }
});
test('short view with wrapped inventory moves snow panel sideways',()=>{
 const view={width:667,height:280},v={left:16,right:170,top:9,bottom:48},tray={left:16,right:190,top:50,bottom:134},joy={left:16,right:104,top:176,bottom:262};
 const p=F.toolbarPlacement(view,v,tray,joy,{width:150,height:76}),rect={...p,right:p.left+150,bottom:p.top+76};
 assert(p.left>tray.right);assert(!overlap(rect,v));assert(!overlap(rect,tray));assert(!overlap(rect,joy));assert(rect.right<view.width*.64);
});
test('dedicated touch controls, one count, no duplicated shortcut labels',()=>{
 assert(snow.includes("toolbar.id='snowToolbar'"));assert(snow.includes('row.append(b)'));assert(snow.includes('toolbar.append(title,row)'));
 assert(snow.includes("text(stock,inventory+'/'+CAP)"));assert(snow.includes("window.frontierMobile?'':' ['+key+']'"));
 assert(snow.includes('gather.disabled=!offRoad'));assert(snow.includes('build.disabled=inventory<COST'));
 assert(/#snowToolbar button\{[\s\S]*?min-width:44px;min-height:44px/.test(css));assert(css.includes('#snowToolbar button:disabled'));assert(css.includes('focus-visible'));
});
test('UI stays hidden on menu, loading and survival overlay; gameplay input not intercepted',()=>{
 assert(css.includes('body:not(.game-active) #snowToolbar'));assert(css.includes('body:has(#gameMenu.open) #snowToolbar'));assert(css.includes('body:has(#survivalUI.sv-open) #snowToolbar'));
 assert(world.includes('cv.addEventListener(\'pointerdown\''));assert(css.includes('body.game-active #cv{position:fixed!important;inset:0!important;width:100%!important;height:100%!important'));
 assert(world.includes('play-hud.css?v=snowhud17'));assert(world.includes('snow-play.js?v=snowhud17'));assert(world.includes('gathering-landmark.js?v=snowhud17'));assert(index.includes("'snowhud17'"));
});
console.log(n+' play HUD and viewport checks passed');
