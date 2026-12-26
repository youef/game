window.createFrontierLobby=function({name,room,connection,switchRoom,saveName,quality,player,play,pause}){
 const el=document.createElement('section');el.id='frontierLobby';el.dir=window.GameI18n?.get()==='ar'?'rtl':'ltr';
 el.innerHTML=
 '<header class="fl-top"><div class="fl-brand"><i>✦</i><span>DESERT FRONTIER<small>OPEN WORLD EXPERIENCE</small></span></div><div class="fl-top-actions"><select id="flLanguage" data-no-i18n aria-label="Language"><option value="ar">العربية</option><option value="en">English</option></select><button id="flSettings">⚙ &nbsp; Settings</button></div></header>'+
 '<main class="fl-stage"><div class="fl-content"><div class="fl-kicker"><i></i> WORLD ONLINE</div>'+
 '<h1>DESERT<br><em>FRONTIER</em></h1><p class="fl-intro">Choose your explorer, customize their outfit, and begin your journey.</p>'+
 '<div class="fl-label"><span>01 / CHARACTER</span><b>Select explorer</b></div><div id="flProfiles" class="fl-profiles"></div>'+
 '<div class="fl-label"><span>02 / WARDROBE</span><b>Outfit skin</b></div><div id="flOutfits" class="fl-outfits"></div>'+
 '<div class="fl-actions"><button id="flConfirm">Confirm character</button><button id="flPlay" disabled>▶ &nbsp; ENTER WORLD</button></div>'+
 '<p id="flCharacterStatus" role="status"></p></div>'+
 '<div class="fl-showcase"><div class="fl-halo"></div><div class="fl-podium"></div><div id="flPreview" aria-label="Character preview"></div>'+
 '<div class="fl-caption"><small>EXPLORER PREVIEW</small><strong id="flPreviewName"></strong><span>Character selection</span></div></div></main>'+
 '<footer class="fl-foot"><div><small>SESSION</small><b id="flRoom"></b> <span id="flStatus"></span></div><div class="fl-hint">WASD · Move &nbsp; E · Interact &nbsp; M · Menu</div></footer>'+
 '<aside id="flPanel" hidden><div class="fl-panel-head"><div><small>CONTROL CENTER</small><h2>Settings</h2></div><button id="flClose" aria-label="Close settings">✕</button></div>'+
 '<nav class="fl-tabs"><button data-section="general">General</button><button data-section="graphics">Graphics</button><button data-section="world">World tools</button></nav>'+
 '<section data-page="general"><h3>Language</h3><label>Interface language<select id="flSettingsLanguage" data-no-i18n><option value="ar">العربية</option><option value="en">English</option></select></label><h3>Player profile</h3><label>Display name<input id="flName" maxlength="20"></label>'+
 '<h3>Multiplayer</h3><label>Public session<select id="flServer"><option value="public-1">Server 01</option><option value="public-2">Server 02</option><option value="public-3">Server 03</option></select></label>'+
 '<label>Private room code<input id="flCode" maxlength="6" placeholder="6 letters or numbers"></label><button id="flJoin">Join private room</button><p id="flNote"></p></section>'+
 '<section data-page="graphics" hidden><h3>Display</h3><label>Quality<select id="flQuality"><option value="low">Low</option><option value="auto">Automatic</option><option value="high">High</option></select></label>'+
 '<label>Frame rate<select id="flFPS"><option value="30">30 FPS</option><option value="60">60 FPS</option></select></label></section>'+
 '<section data-page="world" hidden><h3>World tools</h3><p>Manage land parcels and road plans.</p><button id="flLand">Land plans & parcels →</button></section>'+
 '<button id="flSave">SAVE SETTINGS</button></aside>';
 document.body.append(el);
 const q=id=>el.querySelector('#'+id);
 function syncLanguage(){
  const lang=window.GameI18n?.get()||'en';
  el.dir=lang==='ar'?'rtl':'ltr';q('flLanguage').value=lang;q('flSettingsLanguage').value=lang;
  q('flLanguage').setAttribute('aria-label',lang==='ar'?'اللغة':'Language');
 }
 for(const id of ['flLanguage','flSettingsLanguage'])q(id).onchange=e=>window.GameI18n?.set(e.target.value);
 window.addEventListener('frontier-language-change',syncLanguage);syncLanguage();
 let playing=false,confirmed=false,draft=player()?.selected(),skin=player()?.outfit()||'original',previewVersion=0;
 window.frontierPlaying=false;
 const names={rayan:'Ziyad',noor:'Fawaz',az:'Ezz',salem:'Wateen',luffy:'Luffy'};
 const skins=[['original','Original'],['desert','Desert'],['forest','Forest'],['arctic','Arctic'],['night','Night']];
 let renderer,scene,camera,model,frame=0;
 const portraits=new Map(['rayan','noor','az','salem','luffy'].map(id=>[id,'./assets/portraits/'+id+'.png']));
 function initPreview(){
  if(renderer||!window.THREE)return;
  try{
   const T=window.THREE;
   renderer=new T.WebGLRenderer({alpha:true,antialias:!window.frontierMobile,powerPreference:'low-power'});
   renderer.setPixelRatio(window.frontierMobile?.8:Math.min(devicePixelRatio||1,1.5));
   q('flPreview').append(renderer.domElement);
   scene=new T.Scene();camera=new T.PerspectiveCamera(34,1,.1,30);
   camera.position.set(0,1.12,4.1);camera.lookAt(0,.9,0);
   scene.add(new T.HemisphereLight(0xffe6c2,0x9bbbd4,2.1));
   const key=new T.DirectionalLight(0xffdfaa,2.5);key.position.set(3,5,4);scene.add(key);
   const rim=new T.DirectionalLight(0x83cfff,2);rim.position.set(-3,2,-3);scene.add(rim);
   function draw(t){
    frame=requestAnimationFrame(draw);
    if(el.hidden||document.hidden)return;
    const box=q('flPreview').getBoundingClientRect(),w=Math.round(box.width),h=Math.round(box.height);
    if(!w||!h)return;
    if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){
     renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    if(model)model.rotation.y=Math.sin(t*.00045)*.35;
    renderer.render(scene,camera);
   }
   frame=requestAnimationFrame(draw);
  }catch(err){renderer=null;console.warn('Character preview unavailable',err)}
 }
 function releasePreview(){
  ++previewVersion;cancelAnimationFrame(frame);
  if(renderer){renderer.forceContextLoss();renderer.dispose();renderer.domElement.remove()}
  renderer=null;scene=null;camera=null;model=null;
 }
 async function preview(){
  const version=++previewVersion;
  q('flPreviewName').textContent=names[draft]||draft||'';
  initPreview();
  if(!renderer||!draft)return;
  try{
   const next=await player().avatar(draft);
   if(version!==previewVersion||!next)return;
   const colors={desert:0x927247,forest:0x48634c,arctic:0xaabdc5,night:0x34394d};
   if(colors[skin])next.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    const tint=m=>{
     if(!m?.color||!/cloth|shirt|pants|trouser|jacket|coat|outfit|fabric|sleeve|boot|shoe|vest/i.test((m.name||'')+' '+o.name))return m;
     const c=m.clone();c.color.setHex(colors[skin]);return c;
    };
    o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material);
   });
   if(model)scene.remove(model);
   model=next;model.position.x=0;model.position.z=0;scene.add(model);
  }catch(err){if(version===previewVersion)q('flCharacterStatus').textContent='Preview could not be loaded. Select another character.'}
 }
 function options(){
  const profiles=q('flProfiles'),outfits=q('flOutfits');profiles.replaceChildren();outfits.replaceChildren();
  for(const p of player()?.profiles()||[]){
   const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
   b.dataset.profile=p.id;img.alt='';img.hidden=!portraits.has(p.id);if(portraits.has(p.id))img.src=portraits.get(p.id);
   label.textContent=names[p.id]||p.name;b.append(img,label);b.classList.toggle('active',draft===p.id);
   b.setAttribute('aria-pressed',String(draft===p.id));
   b.onclick=()=>{draft=p.id;invalidate();options();preview()};profiles.append(b);
  }
  for(const [id,label] of skins){
   const b=document.createElement('button');b.textContent=label;b.dataset.skin=id;b.classList.toggle('active',skin===id);
   b.setAttribute('aria-pressed',String(skin===id));
   b.onclick=()=>{skin=id;invalidate();options();preview()};outfits.append(b);
  }
 }
 function invalidate(){confirmed=false;q('flPlay').disabled=true;q('flConfirm').disabled=false;q('flCharacterStatus').textContent='Confirm your selection to enter the world.'}
 q('flConfirm').onclick=async()=>{
  if(!draft)return;
  q('flConfirm').disabled=true;q('flCharacterStatus').textContent='Preparing character…';
  const id=draft,chosenSkin=skin;
  try{
   await player().choose(id);
   if(id!==draft||chosenSkin!==skin){invalidate();return}
   player().setOutfit(chosenSkin);confirmed=true;q('flPlay').disabled=false;
   q('flCharacterStatus').textContent='Character confirmed. Ready to enter.';
  }catch(err){invalidate();q('flCharacterStatus').textContent='Could not load character. Try again.'}
 };
 q('flPlay').onclick=()=>{
  if(!confirmed)return;
  playing=true;window.frontierEntered=true;window.frontierPlaying=true;el.hidden=true;releasePreview();play();
  window.dispatchEvent(new Event('frontier-enter'));
 };
 function sync(){
  const r=room();q('flName').value=typeof name==='function'?name():name;
  q('flRoom').textContent=r.startsWith('public-')?'Server '+r.slice(7):'Private '+r.slice(8);
  q('flStatus').textContent=connection()==='متصل'?'Connected':'Connecting';
  if(r.startsWith('public-'))q('flServer').value=r;
  q('flQuality').value=quality()?.getMode?.()||'auto';q('flFPS').value=String(quality()?.getTargetFPS?.()||30);
 }
 function section(s){el.querySelectorAll('[data-page]').forEach(p=>p.hidden=p.dataset.page!==s);el.querySelectorAll('[data-section]').forEach(b=>b.classList.toggle('active',b.dataset.section===s))}
 function settings(){el.hidden=false;q('flPanel').hidden=false;section('general');sync();pause()}
 function close(){q('flPanel').hidden=true;if(playing){el.hidden=true;play()}}
 q('flSettings').onclick=settings;q('flClose').onclick=close;
 el.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>section(b.dataset.section));
 q('flJoin').onclick=()=>{const c=q('flCode').value.trim().toUpperCase();if(/^[A-Z0-9]{6}$/.test(c)){switchRoom('private-'+c);q('flNote').textContent='Joined private room';sync()}else q('flNote').textContent='Enter a six-character code.'};
 q('flLand').onclick=()=>{q('flPanel').hidden=true;el.hidden=true;window.frontierReturnFromLand=()=>{el.hidden=false;section('world');q('flPanel').hidden=false;window.frontierReturnFromLand=null};window.openLandPlans?.()};
 q('flSave').onclick=()=>{saveName(q('flName').value);if(room().startsWith('public-'))switchRoom(q('flServer').value);quality()?.setMode?.(q('flQuality').value);quality()?.setTargetFPS?.(q('flFPS').value);close();sync()};
 const menu=document.querySelector('#gameMenu .menu-head');
 if(menu){const b=document.createElement('button');b.className='gl-ingame-settings';b.textContent='⚙';b.title='Settings';b.onclick=settings;menu.append(b)}
 document.addEventListener('keydown',e=>{if(!window.frontierPlaying&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))e.stopImmediatePropagation()},true);
 document.addEventListener('keyup',e=>{if(!window.frontierPlaying)e.stopImmediatePropagation()},true);
 sync();section('general');options();
 // Auto-enter the world at the existing spawn point; skip the pre-game lobby and preview.
 (async()=>{
  try{if(draft)await player().choose(draft);player().setOutfit(skin)}catch(err){console.warn('Using default explorer',err)}
  playing=true;window.frontierEntered=true;window.frontierPlaying=true;el.hidden=true;releasePreview();play();
  window.dispatchEvent(new Event('frontier-enter'));
 })();
 return {sync};
};
