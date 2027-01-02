const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const world=fs.readFileSync(path.join(root,'world.html'),'utf8'),index=fs.readFileSync(path.join(root,'index.html'),'utf8'),quality=fs.readFileSync(path.join(root,'assets/world-quality.js'),'utf8'),loader=fs.readFileSync(path.join(root,'vendor/GLTFLoader.js'),'utf8');
let count=0;function check(name,fn){fn();count++;console.log('PASS',name)}
check('renderer before network assets',()=>{assert(world.indexOf('const R=createGameRenderer(cv)') < world.indexOf('const initialLoads='));});
const pinch=world.match(/addEventListener\('pointermove',e=>\{\n const point=fingers[\s\S]*?\n\}\);/)[0];
function runPinch(initial,moves){let handler;const state={dist:10,over:false,car:false,pitch:0,yaw:0};const fingers=new Map([[1,{x:0,y:0}],[2,{x:initial,y:0}]]);const c={fingers,S:state,pinch:initial>=65?{span:initial,dist:10}:null,Math,clamp:(x,a,b)=>Math.min(b,Math.max(a,x)),addEventListener:(_,fn)=>handler=fn};vm.runInNewContext(pinch,c);for(const x of moves)handler({pointerId:2,clientX:x,clientY:0});return state.dist}
check('close fingers later open and zoom',()=>assert(runPinch(40,[70,115,155])<10));
check('normal pinch gesture zoom',()=>assert(runPinch(90,[130,165])<10));
check('small movements stay stable',()=>assert.equal(runPinch(40,[44,48,49]),10));
check('pinch close zooms out',()=>assert(runPinch(125,[90,60])>10));
check('typing guard precedes motion hotkeys',()=>assert(world.indexOf("e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')")<world.indexOf("if(['Escape','KeyP','KeyM'].includes(e.code))")));
check('clear run state',()=>assert(/function clearInput\(\)\{[\s\S]{0,400}S\.run=false/.test(world)));
check('preserve user revision cache key',()=>{assert(index.includes("source.searchParams.get('v'),'controls2'"));assert(world.includes('GLTFLoader.js?v=uvsafe1'));assert(world.includes('world-quality.js?v=qafarPerf2'))});
const createCode=world.slice(world.indexOf('function createGameRenderer(canvas)'),world.indexOf('const R=createGameRenderer(cv)'));
function testRenderer(failCount,low){let calls=[];function C(opts){calls.push(opts);if(calls.length<=failCount)throw new Error('Error creating WebGL context');this.opts=opts}const c={THREE:{WebGLRenderer:C},window:{frontierMobile:false},lowGraphics:low};vm.runInNewContext(createCode,c);let error;try{c.createGameRenderer({})}catch(e){error=e}return {calls,error}}
check('normal renderer and conservative retry',()=>{const r=testRenderer(1,false);assert.equal(r.calls.length,2);assert.equal(r.calls[0].antialias,true);assert.equal(r.calls[1].antialias,false);assert.equal(r.calls[1].powerPreference,'default');assert(!r.error)});
check('low mode uses no AA and low power',()=>{const r=testRenderer(0,true);assert.equal(r.calls[0].antialias,false);assert.equal(r.calls[0].powerPreference,'low-power')});
check('unavailable WebGL returns honest error',()=>{const r=testRenderer(2,false);assert.equal(r.calls.length,2);assert.match(r.error.message,/WebGL/)});
check('UV fallback only affects unsupported normal maps',()=>assert(loader.includes("if ( mapName === 'normalMap' && uvSet !== 0 ) return Promise.resolve();")));
let listeners={},events=[],storage={};const renderer={shadowMap:{enabled:true},domElement:{addEventListener:(n,fn)=>listeners[n]=fn},_ratio:2,getPixelRatio(){return this._ratio},setPixelRatio(x){this._ratio=x}};const location={href:'https://example.com/world.html?graphics=low',search:'?graphics=low'};const c={window:{addEventListener(){},dispatchEvent:e=>events.push(e),frontierPlaying:true},matchMedia:()=>({matches:false}),navigator:{maxTouchPoints:0,userAgent:'Desktop'},document:{hidden:false},localStorage:{getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v},CustomEvent:function(name,o){this.type=name;this.detail=o.detail},devicePixelRatio:2,innerWidth:1200,innerHeight:800,URLSearchParams,URL,location,history:{state:null,replaceState(_,__,u){location.href=u;location.search=new URL(u).search}},Math};vm.runInNewContext(quality,c);let q=c.window.createWorldQuality(renderer);
check('low query starts low profile',()=>{assert.equal(q.getMode(),'low');assert.equal(renderer.shadowMap.enabled,false);assert(renderer._ratio<=1)});
check('manual quality can leave recovery query',()=>{q.setMode('high');assert.equal(q.getMode(),'high');assert.equal(location.search,'')});
check('context loss prevents rendering and restores conservative quality',()=>{let canceled=false;listeners.webglcontextlost({preventDefault(){canceled=true}});assert(canceled);assert.equal(q.shouldRender(100),false);listeners.webglcontextrestored();assert.equal(renderer.shadowMap.enabled,false);assert.equal(events.at(-1).detail,'low');assert(q.shouldRender(200))});
console.log(count+' checks passed');
