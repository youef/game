(function(){
 const F=window.FrontierCrew,W=window.FrontierWardrobe;
 const read=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
 const write=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
 const valid=(v,options,fallback)=>options.includes(v)?v:fallback;
 const defaults={theme:'dunes',volume:80,muted:false,first:false,look:100,invert:false,map:true,compass:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches};
 function preferences(){
  let p={};try{p=JSON.parse(read('frontier-prefs','{}'))||{}}catch{}
  const result={...defaults};
  for(const k in defaults)if(typeof p[k]===typeof defaults[k])result[k]=p[k];
  result.volume=Math.max(0,Math.min(100,result.volume));result.look=Math.max(40,Math.min(180,result.look));
  result.theme=result.theme==='moon'?'moon':'dunes';return result;
 }
 const prefs=window.frontierPrefs=preferences();
 const t=(ar,en)=>window.GameI18n.t(ar,en);
 const icons={
  settings:'M10 2h4l.7 3 2 .9 2.7-1.4 2 3.3-2.1 2.2v4l2.1 2.2-2 3.3-2.7-1.4-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.4-2-3.3L4.7 14v-4L2.6 7.8l2-3.3 2.7 1.4 2-.9L10 2ZM15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0Z',
  edit:'m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z',
  back:'m9 5 7 7-7 7',close:'M5 5l14 14M19 5 5 19',
  server:'M3 4h18v6H3zM3 14h18v6H3zM6 7h2m-2 10h2',
  person:'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 21c0-9 18-9 18 0',
  check:'M4 12l5 5 11-11',play:'m5 5 7 7-7 7m8-14 7 7-7 7',
  moon:'M21 14A10 10 0 0 1 10 3a9.5 9.5 0 1 0 11 11Z',
  sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  graphics:'M2 4h20v13H2zM8 21h8m-4-4v4M5 14l4-5 3 3 2-2 5 4',
  audio:'M3 9v6h4l5 4V5L7 9zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  controls:'M4 7c1-3 5-1 8-1s7-2 8 1l2 10q-1 4-6-2H8q-5 6-6 2zM6 10h4m-2-2v4m7-1h.1m2.9-2h.1',
  exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  globe:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z'
 };
 const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
 const mark=`<svg class="df-mark" viewBox="0 0 64 62" aria-hidden="true"><path fill="#ffc153" stroke="none" d="M32 0 61 48 33 61 3 48l12-20 5 8-5 9 17 8 17-8-17-29-6 10 9 15-10-4-9-15 5-8 2 4z"/><path fill="white" stroke="none" d="m32 23 12 21-9-4-7-11z"/></svg>`;
 let ui=null;
 window.bootFrontier=function(startWorld){
  if(ui)return;
  window.frontierPlaying=false;
  const shell=document.createElement('section');shell.id='frontierLobby';shell.setAttribute('data-no-i18n','');
  document.body.append(shell);
  const q=id=>shell.querySelector('#'+id);
  const profiles=F.profiles;
  let id=valid(read('frontier-character',''),profiles.map(p=>p.id),profiles[0].id);
  let nick=read('world-player-name','').slice(0,20);
  let room=read('world-room','public-1');
  const url=new URL(location.href),invite=url.searchParams.get('room')?.toUpperCase();
  if(invite&&/^[A-Z0-9]{6}$/.test(invite)){
   room='private-'+invite;url.searchParams.delete('room');history.replaceState(null,'',url);
  }
  if(!/^(public-[123]|private-[A-Z0-9]{6})$/.test(room))room='public-1';
  let game=null,busy=false,panel='',quick=false,draft=null;
  const profile=()=>profiles.find(p=>p.id===id)||profiles[0];
  const quality=()=>game?.quality()?.getMode()||valid(read('world-quality','auto'),['low','auto','high','ultra'],'auto');
  const fps=()=>game?.quality()?.getTargetFPS()||(read('world-fps','')==='60'?60:read('world-fps','')==='30'?30:window.frontierMobile?30:60);
  const serverName=r=>r.startsWith('public-')?t('خادم عام','Public server')+' 0'+r.slice(7):t('غرفة خاصة','Private room')+' · '+r.slice(8);
  const tidy=v=>Array.from(v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,20).join('');
  function remember(){
   window.frontierSelection=id;window.frontierDisplayName=nick;
   write('frontier-character',id);write('world-room',room);write('frontier-prefs',JSON.stringify(prefs));
   write('world-player-name',nick);
   if(game){
    game.saveName(nick);nick=game.name();window.frontierDisplayName=nick;
    if(game.room()!==room)game.switchRoom(room);
    game.player().applyPreferences();
   }
  }
  function theme(){
   shell.dataset.theme=prefs.theme;shell.classList.toggle('still',!prefs.motion);
   document.body.dataset.scenery=prefs.theme;
   const next=prefs.theme==='moon'?'sun':'moon';
   q('flTheme').innerHTML=icon(next);q('flTheme').setAttribute('aria-label',next==='moon'?t('الخلفية الليلية','Night backdrop'):t('خلفية الغروب','Sunset backdrop'));
  }
  // Keep the static portrait for standard outfits. Release the preview's
  // context before starting the world, particularly on mobile Safari.
  const draped=look=>look.top==='thobe'||look.headwear!=='off';
  const outfits=Object.keys(F.outfits);
  let preview=null,studio=null;
  function customize(fromWorld=false){
   if(!preview)inspect();
   if(!preview)return;
   shell.classList.add('editing');
   studio=window.createLookStudio(shell,profile(),{
    select:look=>preview.select(look),
    zoom:mode=>preview.zoom(mode),
    rotate:angle=>preview.turn(angle),
    close:applied=>{
     studio=null;shell.classList.remove('editing');
     if(applied){
      write('frontier-character',id);
      if(game)game.player().choose(id);
     }
     if(fromWorld){resume();return}
     preview.zoom('full');preview.select();q('flStyle').focus();
    }
   });
   studio.start();
  }
  function stopPreview(){
   if(!preview)return;
   preview.dispose();preview=null;
   q('flPortrait').hidden=false;q('flOutfit').hidden=true;
   q('flInspect').setAttribute('aria-pressed','false');
   q('flInspect').textContent=t('عرض 3D','View 3D');
  }
  function inspect(){
   if(preview){stopPreview();return}
   const T=window.THREE,host=shell.querySelector('.df-model'),canvas=document.createElement('canvas');
   const unavailable=()=>{
    studio?.cancel();stopPreview();
    q('flNote').textContent=t('المعاينة تحتاج إلى دعم WebGL','3D preview requires WebGL');
   };
   let renderer;
   try{
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
   }catch{unavailable();return}
   const scene=new T.Scene(),actor=F.rig(),cam=new T.PerspectiveCamera(22,1,.1,14);
   const sun=new T.DirectionalLight(0xffefd7,2.1),rim=new T.DirectionalLight(0xcfeaff,2.4);
   sun.position.set(-2,3,3);rim.position.set(2,2,-3);
   scene.add(actor,sun,rim,new T.HemisphereLight(0xe8f5ff,0xb49681,1.05));
   renderer.outputEncoding=T.sRGBEncoding;
   renderer.toneMapping=T.ACESFilmicToneMapping;
   renderer.toneMappingExposure=1.02;
   actor.rotation.y=.18;
   cam.position.set(0,1.14,4.86);cam.lookAt(0,.891,0);
   canvas.tabIndex=0;canvas.setAttribute('role','img');
   const draw=()=>renderer.render(scene,cam);
   let zoom='full';
   function resize(){
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);
    const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(1150000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    cam.aspect=w/h;
    const [target,z]=zoom==='face'?[1.55,1.21]:zoom==='torso'?[1.175,2.85]:[.882,4.86];
    cam.position.set(0,target+.05*z,Math.max(z,z*.51/cam.aspect));
    cam.lookAt(0,target,0);cam.updateProjectionMatrix();draw();
   }
   let frame=0,windFrame=0,lastWind=0;
   function windPreview(now){
    if(!prefs.motion)return;
    if(now-lastWind>=50&&!canvas.hidden&&!shell.hidden){
     lastWind=now;
     F.clothMotion(actor,now/1000,0,.44+.21*Math.sin(now*.0019),actor.rotation.y);
     draw();
    }
    windFrame=requestAnimationFrame(windPreview);
   }
   function turn(radians){
    actor.rotation.y+=radians;
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
   }
   function lost(e){e.preventDefault();unavailable()}
   canvas.addEventListener('webglcontextlost',lost);
   window.addEventListener('resize',resize);
   host.append(canvas);
   preview={turn,zoom(mode){zoom=mode;resize()},select(look=W.current(id)){
    q('flOutfit').value=look.base;
    if(!studio){canvas.hidden=true;q('flPortrait').hidden=false}
    F.stance(actor,studio||draped(look)?'nawaf':id);
    const ready=F.dress(actor,id,look);
    ready.then(applied=>{
     if(!applied||preview!==this)return;
     cancelAnimationFrame(windFrame);
     if(draped(look))windFrame=requestAnimationFrame(windPreview);
     q('flPortrait').hidden=true;canvas.hidden=false;draw();
     studio?.loaded(actor.userData.missingItem);
    });
    canvas.setAttribute('aria-label',t(profile().name+'، اسحب أو استخدم السهمين للتدوير',profile().en+', drag or use arrow keys to rotate'));
   },dispose(){
    window.removeEventListener('resize',resize);
    canvas.removeEventListener('webglcontextlost',lost);
    cancelAnimationFrame(windFrame);cancelAnimationFrame(frame);
    F.release(actor);renderer.dispose();renderer.forceContextLoss?.();canvas.remove();
   }};
   q('flNote').textContent='';
   q('flOutfit').hidden=false;q('flInspect').setAttribute('aria-pressed','true');
   q('flInspect').textContent=t('عرض الصورة','Artwork');
   preview.select();resize();
  }
  function choose(next){
   id=next;const p=profile(),i=profiles.indexOf(p);
   shell.style.setProperty('--accent',p.color);
   if(!preview&&draped(W.current(id)))inspect();
   else preview?.select();
   q('flPortrait').style.backgroundPositionX=(50*i)+'%';
   q('flPortrait').classList.remove('arrive');void q('flPortrait').offsetWidth;q('flPortrait').classList.add('arrive');
   q('flHeroName').textContent=t(p.name,p.en);q('flRole').textContent=t(p.role,p.title);
   shell.querySelectorAll('[data-character]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.character===p.id)));
  }
  function home(){
   stopPreview();
   panel='';shell.dir=document.documentElement.dir;
   shell.innerHTML=`<div class="df-backdrop"></div>
    <header class="df-top"><div class="df-logo">${mark}<div><strong>${t('مغامرة البر','Desert Frontier')}</strong><small dir="ltr">${t('DESERT FRONTIER','OPEN WORLD')}</small></div></div>
     <div class="df-tools"><button id="flTheme"></button><button id="flLang" aria-label="${t('English','العربية')}">${t('EN','ع')}</button><button id="flGear" aria-label="${t('الإعدادات','Settings')}">${icon('settings')}<span>${t('الإعدادات','Settings')}</span></button></div></header>
    <div class="df-model"><div class="df-platform" aria-hidden="true"></div><div id="flPortrait" aria-hidden="true"></div></div>
    <div class="df-inspect">
     <button id="flStyle">${icon('edit')}${t('تخصيص','Customize')}</button>
     <button id="flInspect" aria-pressed="false">${t('عرض 3D','View 3D')}</button>
     <select id="flOutfit" hidden aria-label="${t('تغيير الزي','Change outfit')}">${outfits.map(key=>`<option value="${key}">${t(key==='original'?'زي الشخصية':'زي '+F.outfits[key].ar,F.outfits[key].en)}</option>`).join('')}</select>
    </div>
    <div class="df-roster"><div class="df-tag"><i></i>${t('اختيار الشخصية','EXPLORER SELECT')}</div>
     <div class="df-identity"><h1 id="flHeroName"></h1><div id="flRole"></div></div>
     <div id="flRoster" role="group" aria-label="${t('الشخصيات','Explorers')}">${profiles.map((p,i)=>`<button data-character="${p.id}" style="--tone:${p.color};--pos:${i*50}%" aria-label="${t(p.name,p.en)}"><i></i><span>${t(p.name,p.en)}</span><b>${icon('check')}</b></button>`).join('')}</div>
    </div>
    <div class="df-launch">
     <div class="df-mode">
      <svg viewBox="0 0 100 32" aria-hidden="true"><circle cx="59" cy="13" r="9"/><path d="M0 29 19 10l9 7 9-11 15 16 5-4 8 6 7-8 28 13M17 24l5-6 5 4 10-16 4 11 7 7M47 29l10-11 2 6 6 2m-2 3 9-13 3 7 8 3"/></svg>
      <strong>${t('العالم المفتوح','Open world')}</strong>
     </div>
     <button class="df-name" id="flAccount">${icon('person')}<div><span></span><strong id="flName" dir="auto"></strong></div>${icon('back')}</button>
     <button id="flServer">${icon('server')}<span>${serverName(room)}</span>${icon('back')}</button>
     <button class="df-gold" id="flPlay"><span>${game?t('متابعة اللعب','RESUME'):t('ابدأ اللعب','PLAY')}</span>${icon('play')}</button>
     <span id="flNote" role="status"></span>
    </div>
    <div class="df-overlay" hidden><section class="df-panel" role="dialog" aria-modal="true" aria-labelledby="dfTitle"></section></div>`;
   shell.hidden=false;theme();choose(id);
   window.frontierLoad(0);
   window.FrontierLand.account(q('flAccount'),name=>{nick=name});
   q('flInspect').onclick=inspect;
   q('flStyle').onclick=()=>customize();
   q('flOutfit').onchange=e=>{
    const saved=W.apply(id,W.changeOutfit(id,W.current(id),e.target.value));
    if(!saved)q('flNote').textContent=t('الحفظ غير متاح في هذا المتصفح','Storage is unavailable');
    if(game&&game.player().selected()===id)game.player().choose(id);
    preview?.select();
   };
   q('flPlay').onclick=enter;
   q('flTheme').onclick=()=>{prefs.theme=prefs.theme==='moon'?'dunes':'moon';theme();write('frontier-prefs',JSON.stringify(prefs))};
   q('flLang').onclick=()=>{window.GameI18n.set(t('en','ar'));home()};
   q('flGear').onclick=()=>open('account',false);
   q('flServer').onclick=()=>open('server',false);
   shell.querySelectorAll('[data-character]').forEach(b=>b.onclick=()=>choose(b.dataset.character));
   let x=null;
   const model=shell.querySelector('.df-model');
   model.onpointerdown=e=>{x=e.clientX;model.setPointerCapture?.(e.pointerId)};
   model.onpointercancel=()=>x=null;
   model.onpointermove=e=>{
    if(!preview||x===null||!e.isPrimary)return;
    preview.turn((e.clientX-x)*Math.PI*2/Math.max(180,model.clientWidth));x=e.clientX;
   };
   model.onpointerup=e=>{
    if(!preview&&x!==null&&Math.abs(x-e.clientX)>32)choose(profiles[(profiles.indexOf(profile())+(e.clientX>x?2:1))%3].id);
    x=null;
   };
  }
  async function enter(){
   if(busy)return;
   // Request landscape before any async work so iPhone/iPad can honor the user gesture.
   window.requestFrontierLandscape?.();
   busy=true;
   const btn=q('flPlay');btn.disabled=true;
   try{
    if(!await window.FrontierLand.enter(room))return;
    nick=window.FrontierLand.name||t('ضيف','Guest');
   }catch(e){q('flNote').textContent=window.FrontierLand.message(e.message);return}
   finally{busy=false;btn.disabled=false}
   if(!nick)return;
   stopPreview();remember();
   if(game){
    game.player().choose(id);
    resume();return;
   }
   busy=true;shell.hidden=true;
   const l=document.getElementById('load');if(l)l.hidden=false;
   window.frontierLoad(1);
   requestAnimationFrame(()=>requestAnimationFrame(startWorld));
  }
  function resume(){
   stopPreview();busy=false;panel='';shell.hidden=true;
   window.frontierEntered=true;window.frontierPlaying=true;game.play();
   window.dispatchEvent(new Event('frontier-enter'));
  }
  function open(page,fromWorld){
   quick=fromWorld;
   if(fromWorld){
    game.player().dismissMenu();game.pause();
    nick=game.name();id=game.player().selected();room=game.room();
    home();
   }
   if(!page)return;
   if(page==='wardrobe'){customize(true);return}
   stopPreview();
   draft={...prefs,quality:quality(),fps:fps(),name:nick,lang:window.GameI18n.get(),server:room.startsWith('public-')?room:'private',code:room.startsWith('private-')?room.slice(8):''};
   shell.querySelector('.df-overlay').hidden=false;
   shell.querySelectorAll('.df-top,.df-launch,.df-roster,.df-inspect').forEach(o=>o.inert=true);
   panel=page;settings();
   q('dfClose').focus({preventScroll:true});
  }
  function close(){
   if(quick){resume();return}
   home();q('flGear').focus();
  }
  function save(){
   if(draft.server==='private'&&!/^[A-Z0-9]{6}$/.test(draft.code)){
    panel='server';settings();
    q('dfError').textContent=t('رمز الغرفة ٦ أحرف إنجليزية أو أرقام','Enter six letters or digits');q('dfCode').focus();return;
   }
   nick=window.FrontierLand.name||tidy(draft.name);
   if(game&&!nick){panel='account';settings();q('dfError').textContent=t('أدخل اسم اللاعب','Enter your name');q('dfNick').focus();return}
   room=draft.server==='private'?'private-'+draft.code:draft.server;
   for(const k in defaults)prefs[k]=draft[k];
   write('world-quality',draft.quality);write('world-fps',draft.fps);
   window.GameI18n.set(draft.lang);theme();
   if(game){
    const ql=game.quality();ql.setMode(draft.quality);ql.setTargetFPS(draft.fps);
    if(game.room()===room&&game.connection()!=='متصل'&&panel==='server')game.switchRoom(room);
   }
   remember();close();
  }
  function settings(){
   const tabs=[['account','person',t('الملف الشخصي','Profile')],['graphics','graphics',t('الرسوم','Graphics')],['controls','controls',t('التحكم','Controls')],['audio','audio',t('الصوت','Audio')],['server','server',t('غرف اللعب','Rooms')]];
   const row=(label,value)=>`<div class="df-row"><strong>${label}</strong>${value}</div>`;
   const choices=(key,label,items)=>row(label,`<div class="df-choices" role="group" aria-label="${label}">${items.map(([v,n])=>`<button data-key="${key}" data-choice="${v}" aria-pressed="${draft[key]===v}">${n}</button>`).join('')}</div>`);
   const toggle=(key,label)=>choices(key,label,[[true,t('تفعيل','On')],[false,t('إيقاف','Off')]]);
   const slider=(key,label,min,max)=>row(label,`<label class="df-slider"><input aria-label="${label}" type="range" min="${min}" max="${max}" data-slider="${key}" value="${draft[key]}" step="5"><output>${draft[key]}%</output></label>`);
   let content='';
   if(panel==='account'){
    content=row(t('اسم اللاعب','Player name'),'<input type="text" autocomplete="nickname" maxlength="20" dir="auto" id="dfNick">')+
     choices('lang',t('اللغة','Language'),[['ar','العربية'],['en','English']])+
     choices('theme',t('خلفية البداية','Lobby backdrop'),[['dunes',t('الغروب','Sunset')],['moon',t('الليل','Night')]])+
     toggle('motion',t('حركة الواجهة','Menu animation'));
   }else if(panel==='graphics'){
    content=choices('quality',t('جودة الرسوم','Quality'),[['low',t('سلسة','Low')],['auto',t('تلقائية','Auto')],['high',t('عالية','High')],['ultra',t('فائقة','Ultra')]])+
     choices('fps',t('الإطارات المستهدفة','Target FPS'),[[30,'30 FPS'],[60,'60 FPS']])+
     `<p>${draft.quality==='ultra'?t('تعرض الفائقة أدق ظلال الطريق وتستهلك طاقة أكبر.','Ultra adds road and shadow detail and uses more power.'):t('تضبط الجودة التلقائية الدقة حسب أداء جهازك.','Auto adjusts resolution based on device performance.')}</p>`;
   }else if(panel==='controls'){
    content=choices('first',t('منظور المشي','Camera'),[[false,t('ثالث','Third person')],[true,t('أول','First person')]])+
     slider('look',t('حساسية الكاميرا','Look sensitivity'),40,180)+toggle('invert',t('عكس النظر الرأسي','Invert vertical look'))+
     toggle('map',t('الخريطة المصغرة','Minimap'))+toggle('compass',t('البوصلة','Compass'))+
     `<p>${t('اسحب لتدوير الكاميرا. على الكمبيوتر استخدم C للانحناء وX للتفاعل وV للمنظور وM للقائمة.','Drag to look. C stance · X interact · V view · M menu.')}</p>`;
   }else if(panel==='audio'){
    content=slider('volume',t('مستوى المؤثرات','Effects volume'),0,100)+toggle('muted',t('كتم الصوت','Mute'))+
     `<p>${t('يتحكم بمستوى أصوات الخطوات والطقس والطائرة وكاشف المعادن.','Adjusts footsteps, weather, aircraft and detector sounds.')}</p>`;
   }else{
    content=choices('server',t('اختر الغرفة','Choose room'),[['public-1','01'],['public-2','02'],['public-3','03'],['private',t('خاصة','Private')]])+
     (draft.server==='private'?row(t('رمز الغرفة','Room code'),'<input type="text" id="dfCode" maxlength="6" dir="ltr" placeholder="A1B2C3" autocomplete="off" autocapitalize="characters" spellcheck="false">')+
     `<button id="dfGenerate">${t('توليد رمز جديد','Generate code')}</button>`:'')+
     `<p>${game?(game.connection()==='متصل'?t('متصل','Connected'):t('غير متصل حاليًا. احفظ لإعادة المحاولة.','Offline. Save to retry.')):t('يبدأ الاتصال عند دخول العالم. اختر رقمًا عامًا أو شارك رمز غرفة خاصة مع أصدقائك.','Connect on entry. Select a public room or share a private room code.')}</p>`;
   }
   const area=shell.querySelector('.df-panel'),old=area.querySelector('.df-panel-body')?.scrollTop||0;
   area.innerHTML=`<header><h2 id="dfTitle">${icon('settings')}${t('الإعدادات','Settings')}</h2><button id="dfClose" aria-label="${t('إغلاق','Close')}">${icon('close')}</button></header>
    <nav>${tabs.map(([id,i,label])=>`<button data-page="${id}" aria-current="${id===panel?'page':'false'}">${icon(i)}${label}</button>`).join('')}</nav>
    <div class="df-panel-body"><h3>${tabs.find(a=>a[0]===panel)[2]}</h3>${content}</div>
    <footer><span id="dfError" role="alert"></span><button id="dfSave" class="df-gold">${icon('check')}${t('حفظ الإعدادات','Save settings')}</button></footer>`;
   q('dfClose').onclick=close;q('dfSave').onclick=save;
   if(q('dfNick')){q('dfNick').readOnly=true;q('dfNick').setAttribute('aria-label',t('اسم اللاعب','Player name'));q('dfNick').value=draft.name;q('dfNick').oninput=e=>draft.name=e.target.value}
   if(q('dfCode')){
    q('dfCode').setAttribute('aria-label',t('رمز الغرفة','Room code'));
    q('dfCode').value=draft.code;q('dfCode').oninput=e=>{draft.code=e.target.value.toUpperCase();e.target.value=draft.code};
    q('dfGenerate').onclick=()=>{draft.code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('');q('dfCode').value=draft.code};
   }
   area.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{panel=b.dataset.page;settings();area.querySelector('.df-panel-body').scrollTop=0;area.querySelector('[aria-current=page]')?.focus({preventScroll:true})});
   area.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{
    const {key,choice}=b.dataset;
    draft[key]=typeof draft[key]==='boolean'?choice==='true':typeof draft[key]==='number'?Number(choice):choice;
    settings();area.querySelector(`[data-key="${key}"][data-choice="${choice}"]`)?.focus({preventScroll:true});
   });
   area.querySelectorAll('[data-slider]').forEach(s=>s.oninput=()=>{draft[s.dataset.slider]=Number(s.value);s.nextElementSibling.textContent=s.value+'%'});
   area.querySelector('.df-panel-body').scrollTop=old;
   area.querySelector('[aria-current=page]')?.scrollIntoView?.({block:'nearest',inline:'nearest'});
  }
  function bind(api){
   game=api;
   game.saveName(nick);
   if(game.room()!==room)game.switchRoom(room);
   game.player().choose(id);game.player().applyPreferences();
   const header=document.querySelector('#gameMenu .menu-head'),x=header.querySelector('.menu-close');
   function tool(key,title,fn){
    const b=document.createElement('button');b.className='df-head-action';b.innerHTML=icon(key);b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;header.insertBefore(b,x);
   }
   tool('exit','شاشة البداية',()=>open('',true));
   tool('settings','الإعدادات',()=>open('account',true));
   resume();
   return {sync(){}};
  }
  window.openFrontierPanel=page=>open(page,true);
  document.addEventListener('keydown',e=>{
   if(window.frontierPlaying)return;
   if(preview&&e.target===shell.querySelector('canvas')&&e.key.startsWith('Arrow')){
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
     e.preventDefault();preview.turn(e.key==='ArrowLeft'?-.42:.42);
    }
   }
   if(e.key==='Escape'&&!busy){
    if(studio)studio.cancel();else if(panel)close();else if(preview)stopPreview();else if(game)resume();
   }
   if(e.key==='Tab'&&!shell.hidden){
    const region=panel?shell.querySelector('.df-panel'):shell;
    const fields=[...region.querySelectorAll('button,input,select,canvas')].filter(n=>n.offsetWidth>0);
    const index=fields.indexOf(document.activeElement);
    if(index<0||(!e.shiftKey&&index===fields.length-1)||(e.shiftKey&&index===0)){
     e.preventDefault();fields[e.shiftKey?fields.length-1:0]?.focus();
    }
   }
   e.stopImmediatePropagation();
  },true);
  document.addEventListener('keyup',e=>{if(!window.frontierPlaying)e.stopImmediatePropagation()},true);
  ui={bind};home();
 };
 window.createFrontierLobby=api=>ui.bind(api);
 window.frontierLoad=pct=>{
  const l=document.getElementById('load');if(!l)return;
  if(!l.querySelector('progress')){
   l.innerHTML=`<div class="df-loading">${mark}<h1>${t('مغامرة البر','Desert Frontier')}</h1><div class="df-progress"><span></span><b></b></div><progress max="100" value="0"></progress></div>`;
  }
  l.querySelector('.df-progress span').textContent=pct<90?t('تحميل العالم','Loading world'):t('تجهيز الشخصية والطرق','Preparing explorer and roads');
  l.querySelector('.df-progress b').textContent=pct+'%';l.querySelector('progress').value=pct;
 };
 window.finishGameLoading=()=>{document.getElementById('load')?.remove()};
})();
