const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/frontier-lobby.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../assets/frontier-lobby.css'),'utf8');
let T;try{T=require('../vendor/three.min.js')}catch{T=require('../three.min.js')}
class El{
 constructor(tag='div',doc){this.tagName=tag.toUpperCase();this.doc=doc;this.children=[];this.attrs={};this.dataset={};this.listeners={};this._text='';this.style={setProperty:(k,v)=>this.style[k]=v};this.hidden=false;this.disabled=false;this.inert=false;this.value='';this.scrollTop=0;this.clientWidth=400;this.clientHeight=420;this._class=new Set();
  this.classList={add:(...x)=>x.forEach(k=>this._class.add(k)),remove:(...x)=>x.forEach(k=>this._class.delete(k)),contains:k=>this._class.has(k),toggle:(k,on)=>{const a=on===undefined?!this._class.has(k):on;if(a)this._class.add(k);else this._class.delete(k);return a}};
 }
 get className(){return [...this._class].join(' ')}set className(s){this._class=new Set(String(s).split(/\s+/).filter(Boolean))}
 get id(){return this.attrs.id||''}set id(s){this.attrs.id=s}
 get dir(){return this.attrs.dir||''}set dir(s){this.attrs.dir=s}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=v;if(k==='hidden')this.hidden=true;if(k==='disabled')this.disabled=true;if(k==='readonly')this.readOnly=true;if(k==='inert')this.inert=true;if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,q)=>q.toUpperCase())]=String(v)}
 getAttribute(k){if(k==='class')return this.className;if(k==='hidden')return this.hidden?'':null;if(k==='inert')return this.inert?'':null;return this.attrs[k]??null}
 hasAttribute(k){return this.getAttribute(k)!==null}
 append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n)}}
 insertBefore(n,x){const i=this.children.indexOf(x);n.parentElement=this;this.children.splice(Math.max(i,0),0,n)}
 remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);this.parentElement=null}
 contains(n){for(let p=n;p;p=p.parentElement)if(p===this)return true;return false}
 get offsetWidth(){for(let p=this;p;p=p.parentElement)if(p.hidden)return 0;return 100}
 get nextElementSibling(){const a=this.parentElement?.children||[];return a[a.indexOf(this)+1]||null}
 get textContent(){return this._text+this.children.map(e=>e.textContent).join('')}
 set textContent(s){this._text=String(s??'');this.children=[]}
 get innerHTML(){return this._html||''}
 set innerHTML(s){this._html=s;this._text='';this.children=[];parse(s,this,this.doc)}
 matches(sel){return sel.split(',').some(x=>simple(this,x.trim()))}
 closest(sel){for(let p=this;p;p=p.parentElement)if(p.matches(sel))return p;return null}
 querySelectorAll(sel){let a=[];const walk=n=>{for(const child of n.children){if(matchesChain(child,sel))a.push(child);walk(child)}};walk(this);return a}
 querySelector(sel){return this.querySelectorAll(sel)[0]||null}
 focus(){this.doc.activeElement=this}scrollIntoView(){}
 addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}
 removeEventListener(k,fn){this.listeners[k]=(this.listeners[k]||[]).filter(x=>x!==fn)}
 fire(k,e){for(const f of this.listeners[k]||[])f(e)}
 click(){if(!this.disabled)return this.onclick?.({target:this})}
}
function simple(n,sel){
 if(!sel)return false;if(sel.includes(':not(')){const m=sel.match(/:not\(([^)]+)\)/);if(m&&simple(n,m[1]))return false;sel=sel.replace(m[0],'')}
 const tags=sel.match(/^[a-z][a-z0-9-]*/i);if(tags&&n.tagName!==tags[0].toUpperCase())return false;
 for(const id of sel.matchAll(/#([\w-]+)/g))if(n.id!==id[1])return false;
 for(const c of sel.matchAll(/\.([\w-]+)/g))if(!n.classList.contains(c[1]))return false;
 for(const a of sel.matchAll(/\[([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g)){
  const v=a[2]??a[3]??a[4],got=n.getAttribute(a[1]);if(v===undefined?got===null:String(got)!==v)return false;
 }
 return true
}
function matchesChain(n,sel){return sel.split(',').some(x=>{const parts=x.trim().split(/\s+/);if(!simple(n,parts.pop()))return false;let p=n.parentElement;while(parts.length){const s=parts.pop();while(p&&!simple(p,s))p=p.parentElement;if(!p)return false;p=p.parentElement}return true})}
const voidTags=new Set(['INPUT','BR','HR','IMG','PATH','PROGRESS']);
function parse(s,parent,doc){const stack=[parent];for(const m of s.matchAll(/<[^>]+>|[^<]+/g)){const x=m[0];if(x.startsWith('</')){const tag=x.slice(2,-1).trim().toUpperCase();for(let i=stack.length-1;i>0;i--)if(stack[i].tagName===tag){stack.length=i;break}continue}if(x.startsWith('<')){const tag=x.match(/^<([\w-]+)/);if(!tag)continue;const el=new El(tag[1],doc),rest=x.slice(tag[0].length,-1);for(const a of rest.matchAll(/\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))el.setAttribute(a[1],a[2]??a[3]??a[4]??'');stack.at(-1).append(el);if(!voidTags.has(el.tagName)&&!x.endsWith('/>'))stack.push(el)}else stack.at(-1)._text+=x}}
function setup({webgl=false,language='ar',saved={},invite='',motion=false}={}){
 const doc={listeners:{},activeElement:null,createElement(tag){return new El(tag,doc)},addEventListener(k,f){(this.listeners[k]??=[]).push(f)},fire(k,e){for(const f of this.listeners[k]||[])f(e)},querySelector(s){return this.documentElement.querySelector(s)},getElementById(id){return this.querySelector('#'+id)}};
 doc.documentElement=new El('html',doc);doc.documentElement.dir=language==='ar'?'rtl':'ltr';doc.body=new El('body',doc);doc.documentElement.append(doc.body);
 const load=new El('div',doc);load.id='load';doc.body.append(load);
 const menu=new El('div',doc);menu.id='gameMenu';menu.innerHTML='<header class="menu-head"><button class="menu-close">Close</button></header>';doc.body.append(menu);
 const mem=new Map(Object.entries(saved)),localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v))};
 let frames=[],start=0,accountOpen=0,allowed=false,accountName='',calls=[],studioView=null,release=0,drag=0;let rendererCount=0;
 class Renderer{constructor(){rendererCount++;if(!webgl)throw Error('WebGL unavailable')}render(){}setSize(){}dispose(){}forceContextLoss(){}}
 const fakeT={...T,WebGLRenderer:Renderer};
 const profiles=[{id:'rakan',name:'عز',en:'Ezz',role:'دليل الصحراء',title:'Dune scout',color:'#ffb638'},{id:'nawaf',name:'زياد',en:'Ziyad',role:'رحّال الواحة',title:'Oasis ranger',color:'#5be0c3'},{id:'mazin',name:'فواز',en:'Fawaz',role:'كشّاف الليل',title:'Night tracker',color:'#c196ff'},{id:'yusuf',name:'يوسف',en:'Yusuf',role:'رحّال الشمال',title:'Northern explorer',color:'#e3ceb1'}];
 const outfits=Object.fromEntries(['original','najd','desert','travel','formal','workwear','winterwool'].map(k=>[k,{ar:k,en:k}]));const looks=new Map();
 const win={frontierMobile:true,devicePixelRatio:2,THREE:fakeT,matchMedia:q=>({matches:q.includes('prefers-reduced-motion')?motion:false}),addEventListener(){},removeEventListener(){},dispatchEvent(){},requestFrontierLandscape(){calls.push('landscape')},
  FrontierCrew:{profiles,outfits,rig:()=>new T.Group(),stance(){},dress:()=>Promise.resolve(true),release(){release++},clothMotion(){}},
  FrontierWardrobe:{current:id=>looks.get(id)||{base:'original',top:'normal',headwear:'off'},apply(id,v){looks.set(id,v);return true},changeOutfit(id,v,base){return {...v,base}}},
  GameI18n:{t:(a,b)=>language==='ar'?a:b,get:()=>language,set:l=>{language=l;doc.documentElement.dir=l==='ar'?'rtl':'ltr'}},
  FrontierLand:{get name(){return accountName},account(button,cb){button.querySelector('strong').textContent=accountName||'Sign in';button.querySelector('span').textContent='Account';cb(accountName);button.onclick=()=>{accountOpen++}},async enter(room){calls.push(room);return allowed},message:s=>s},
  createLookStudio(_shell,_profile,v){studioView=v;return {start(){calls.push('studio')},loaded(){},cancel(){v.close(false)}}}};
 const sandbox={window:win,document:doc,location:{href:'https://example.invalid/world.html'+invite},history:{replaceState(){calls.push('invite')}},URL,localStorage,console,crypto:{getRandomValues:a=>{a.fill(3);return a}},requestAnimationFrame:f=>(frames.push(f),frames.length),cancelAnimationFrame(){},Event:class{constructor(k){this.type=k}}};
 vm.createContext(sandbox);vm.runInContext(source,sandbox);win.bootFrontier(()=>start++);
 const q=id=>doc.getElementById(id),query=s=>q('frontierLobby').querySelector(s),flush=()=>{const f=frames.splice(0,frames.length);f.forEach(fn=>fn(100))};
 return {doc,win,q,query,mem,calls,flush,profiles,get start(){return start},get accountOpen(){return accountOpen},get studioView(){return studioView},get release(){return release},get rendererCount(){return rendererCount},allow:(name='Player')=>{allowed=true;accountName=name},fakeT};
}
(async()=>{
 let h=setup({saved:{'frontier-character':'nawaf'},invite:'?room=abc123',motion:true});
 assert(h.calls.includes('invite'));assert.equal(h.q('flHeroName').textContent,'زياد');assert.equal(h.q('flSelectedIndex').textContent,'02 / 04');assert.equal(h.q('frontierLobby').querySelectorAll('[data-character]').length,4);assert(h.q('frontierLobby').classList.contains('still'));assert.equal(h.q('frontierLobby').querySelectorAll('.df-regions li').length,3);
 assert(h.q('flServer').textContent.includes('ABC123'));assert(h.q('flStudioFallback').hidden);
 h.query('[data-character=mazin]').click();assert.equal(h.q('flHeroName').textContent,'فواز');assert.equal(h.mem.get('frontier-character'),'mazin');h.q('flNext').click();assert.equal(h.q('flHeroName').textContent,'يوسف');h.q('flNext').click();assert.equal(h.q('flHeroName').textContent,'عز');
 h.q('flInspect').click();assert(h.q('flPreviewHint').textContent.includes('غير متاحة'));assert(!h.q('flPortrait').hidden);h.q('flStyle').click();assert(h.calls.includes('studio'));assert(h.q('frontierLobby').classList.contains('editing'));assert(!h.q('flStudioFallback').hidden);h.studioView.close(true);assert(!h.q('frontierLobby').classList.contains('editing'));assert(h.q('flStudioFallback').hidden);
 h.q('flGear').click();assert.equal(h.q('dfNick').readOnly,true);h.q('dfManageAccount').click();assert.equal(h.accountOpen,1);h.q('dfClose').click();h.q('flServer').click();
 const input=h.q('dfCode');assert(input&&!input.readOnly);input.value='ab';input.oninput({target:input});assert.equal(input.value,'AB');h.q('dfSave').click();assert(h.q('dfError').textContent.length>0);assert.equal(h.doc.activeElement,h.q('dfCode'));
 const code=h.q('dfCode');let stopped=false,prevented=false;const ev={target:code,key:'a',stopPropagation(){stopped=true},preventDefault(){prevented=true}};h.doc.fire('keydown',ev);assert(!stopped&&!prevented,'editable keys reach real input');h.q('frontierLobby').fire('keydown',ev);assert(stopped,'only bubble blocked from game');
 code.value='xy9876';code.oninput({target:code});h.q('dfSave').click();assert.equal(h.mem.get('world-room'),'private-XY9876');h.q('flLang').click();assert.equal(h.q('frontierLobby').dir,'ltr');assert.equal(h.q('flHeroName').textContent,'Ezz');assert(h.q('flServer').textContent.includes('XY9876'));h.q('flTheme').click();assert.equal(JSON.parse(h.mem.get('frontier-prefs')).theme,'moon');
 await h.q('flPlay').click();assert.equal(h.start,0);assert(!h.q('flPlay').disabled);h.allow('Yusuf');await h.q('flPlay').click();h.flush();h.flush();assert.equal(h.start,1);assert.equal(h.mem.get('world-player-name'),'Yusuf');assert(h.q('frontierLobby').hidden);
 let connection='متصل',room='public-1',name='',chosen='',play=0,pause=0,switches=0;const player={choose:v=>chosen=v,selected:()=>chosen,applyPreferences(){},dismissMenu(){}},game={saveName:v=>name=v,name:()=>name,room:()=>room,switchRoom:v=>{switches++;room=v},quality:()=>({getMode:()=> 'auto',getTargetFPS:()=>30,getStats:()=>({mode:'auto',effective:'low',fps:24,targetFPS:30,ratio:.91}),setMode(){},setTargetFPS(){}}),player:()=>player,play(){play++;h.win.frontierPlaying=true},pause(){pause++;h.win.frontierPlaying=false},connection:()=>connection};
 const bound=h.win.createFrontierLobby(game);assert.equal(chosen,'rakan');assert.equal(room,'private-XY9876');assert.equal(play,1);h.doc.querySelector('.df-head-action').click();assert.equal(pause,1);assert(!h.q('frontierLobby').hidden);assert(h.q('flPlay').textContent.includes('RESUME'));await h.q('flPlay').click();assert.equal(play,2);
 h.win.openFrontierPanel('graphics');const statsPanel=h.query('.df-panel-body');assert(statsPanel.textContent.includes('Last in-game measurement'));assert(statsPanel.textContent.includes('24 / 30 FPS'));assert(statsPanel.textContent.includes('Low · 0.91×'));assert(statsPanel.querySelector('[data-choice=auto]').getAttribute('aria-pressed')==='true');h.q('dfClose').click();assert.equal(play,3);
 // Connection status updates in-place; selecting a different room cannot
 // falsely inherit the connected state from the previous room.
 h.win.openFrontierPanel('server');const status=h.q('dfRoomStatus'),originalInput=h.q('dfCode');
 assert(status.textContent.includes('Connected'));connection='جارٍ الاتصال';bound.sync();
 assert(status.textContent.includes('Connecting'));assert.equal(h.q('dfCode'),originalInput);
 originalInput.value='ZZ1234';originalInput.oninput({target:originalInput});assert(status.textContent.includes('Unsaved'));
 originalInput.value='XY9876';originalInput.oninput({target:originalInput});assert(status.textContent.includes('Connecting'));
 const oldSwitches=switches;h.q('dfSave').click();assert.equal(switches,oldSwitches,'save while connecting does not restart channel');
 h.win.openFrontierPanel('server');connection='الاتصال منقطع';bound.sync();assert(h.q('dfRoomStatus').textContent.includes('Offline'));h.q('dfSave').click();assert.equal(switches,oldSwitches+1);
 h.win.openFrontierPanel('server');connection='لعب فردي';bound.sync();assert(h.q('dfRoomStatus').textContent.includes('Solo play'));h.q('dfClose').click();
 let p=setup({webgl:true,language:'en'});p.q('flInspect').click();await new Promise(r=>setImmediate(r));assert(p.q('flPortrait').hidden);assert.equal(p.q('flPreviewState').textContent,'LIVE 3D');assert(p.q('flOutfit').querySelectorAll('option').some(x=>x.getAttribute('value')==='winterwool'));p.q('flNext').click();p.flush();p.q('flInspect').click();assert(p.release===1);assert(!p.q('flPortrait').hidden);
 // The old field/Glass lobby layout was overriding the entry stylesheet
 // because both shared stylesheets were loaded after the lobby CSS.
 const shared=['field-ui.css','glass.css'].map(f=>fs.readFileSync(path.join(__dirname,'../assets',f),'utf8')).join('\n');
 assert(!/\.df-(?:model|roster|launch|mode|inspect)\b/.test(shared),'shared gameplay CSS must not own lobby layout');
 assert(css.includes('box-sizing:border-box;height:100%;bottom:auto;overflow:auto'));
 assert(css.includes('grid-template-areas:"head head" "preview roster" "launch launch"'));assert(css.includes('grid-template-areas:"account server play" "status status play"'));assert(css.includes('grid-template-areas:"account server" "status status" "play play"'));assert(css.includes('-webkit-text-size-adjust:100%'));assert(css.includes('grid-template-areas:"head" "preview" "roster" "launch"'));assert(css.includes('env(safe-area-inset-bottom,0px)'));assert(css.includes('@media(prefers-reduced-motion:reduce)'));assert(css.includes('#frontierLobby.editing .df-preview-info'));
 console.log('PASS Arabic/English original roster, stored selection and invite code; static WebGL failure & wardrobe; mobile/desktop preview and outfit variants; settings room validation and text keyboard; actual account delegation, launch/resume, reduced motion and safe-area portrait/landscape styles');
})().catch(e=>{console.error(e);process.exitCode=1});
