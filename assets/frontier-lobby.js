(function(){
 const F=window.FrontierCrew,W=window.FrontierWardrobe;
 const read=(k,d)=>{try{return localStorage.getItem(k)??d}catch{return d}};
 const write=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
 const valid=(v,options,fallback)=>options.includes(v)?v:fallback;
 const reducedMotion=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const defaults={theme:'dunes',volume:80,muted:false,first:false,look:100,invert:false,map:true,compass:true,motion:!reducedMotion()};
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
  globe:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
  airplane:'M22 2 15 22l-4-8-9-4 20-8ZM11 14l4-4',
  wave:'M2 8c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 13c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 18c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2',
  island:'M2 20h20M5 20 11 10l5 10M12 15l4-8 5 13M6 9a2 2 0 1 0 0-4 2 2 0 1 0 0 4Z',
  left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
  rotate:'M3 12a9 9 0 1 1 2.8 6.5M3 5v7h7',
  ready:'M12 2l9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6l9-4ZM8 12l3 3 5-6',
  garage:'M4 18v-6l2.5-5h11l2.5 5v6M4 12h16M7 15h1m8 0h1M6 18v2m12-2v2M3 4h18',
  spark:'M12 2l2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z'
 };
 const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
 const mark=`<img class="df-mark" src="./assets/qafar-logo.png" alt="قفار | QAFAR" width="1006" height="545" draggable="false">`;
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
  let game=null,busy=false,panel='',quick=false,draft=null,previewBlocked=false;
  const profile=()=>profiles.find(p=>p.id===id)||profiles[0];
  const quality=()=>game?.quality()?.getMode()||valid(read('world-quality','auto'),['low','auto','medium','high','ultra'],'auto');
  const fps=()=>game?.quality()?.getTargetFPS()||(read('world-fps','')==='60'?60:read('world-fps','')==='30'?30:window.frontierMobile?30:60);
  const serverName=r=>r.startsWith('public-')?t('خادم عام','Public server')+' 0'+r.slice(7):t('غرفة خاصة','Private room')+' · '+r.slice(8);
  const selectedRoom=()=>draft?.server==='private'?'private-'+draft.code:draft?.server;
  function connectionLabel(){
   if(window.QafarOffline?.active)return t('وضع فردي محلي · بدون إنترنت','Local single-player · offline');
   if(window.FrontierLand.solo||game?.connection()==='لعب فردي')return t('لعب فردي · حفظ محلي','Solo play · local save');
   if(!game)return t('يبدأ الاتصال عند دخول العالم','Connect on entry');
   const state=game.connection(),label=serverName(game.room());
   if(state==='متصل')return t('متصل · ','Connected · ')+label;
   if(state==='جارٍ الاتصال')return t('جارٍ الاتصال · ','Connecting · ')+label;
   if(state==='جارٍ تبديل الغرفة')return t('جارٍ تبديل الغرفة…','Switching rooms…');
   return t('غير متصل · احفظ لإعادة المحاولة','Offline · save to retry');
  }
  function syncRoomStatus(){
   const field=q('dfRoomStatus');
   if(field&&panel==='server'){
    const chosen=selectedRoom();
    const message=chosen!==room
     ?window.FrontierLand.solo?t('سيُحفظ الاختيار للدخول لاحقًا؛ اللعب الحالي فردي.','Selection is saved for later; current play is solo.')
      :t('اختيار غير محفوظ. احفظ لتطبيق الغرفة الجديدة.','Unsaved selection. Save to apply the new room.')
     :connectionLabel();
    if(field.textContent!==message)field.textContent=message;
   }
   const indicator=q('flLaunchState'),launch=indicator?.querySelector('span');
   if(launch&&!busy){
    const message=connectionLabel();if(launch.textContent!==message)launch.textContent=message;
    const state=game?.connection();
    indicator.dataset.connection=window.FrontierLand.solo||state==='لعب فردي'?'solo':!game?'pending':state==='متصل'?'connected':['جارٍ الاتصال','جارٍ تبديل الغرفة'].includes(state)?'pending':'offline';
   }
  }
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
   shell.dataset.theme=prefs.theme;shell.classList.toggle('still',!prefs.motion||reducedMotion());
   document.body.dataset.scenery=prefs.theme;
   const next=prefs.theme==='moon'?'sun':'moon';
   q('flTheme').innerHTML=icon(next);q('flTheme').setAttribute('aria-label',next==='moon'?t('الخلفية الليلية','Night backdrop'):t('خلفية الغروب','Sunset backdrop'));
  }
  // Keep the static portrait for standard outfits. Release the preview's
  // context before starting the world, particularly on mobile Safari.
  const draped=look=>look.top==='thobe'||look.headwear!=='off';
  const outfits=Object.keys(F.outfits);
  let preview=null,studio=null;
  const setPreviewState=(state,detail)=>{
   const badge=q('flPreviewState'),hint=q('flPreviewHint');
   if(badge)badge.textContent=state;if(hint)hint.textContent=detail;
  };
  function artwork(note=''){
   const img=q('flPortrait'),fallback=q('flStudioFallback');if(img)img.hidden=false;
   shell.dataset.previewFailed=String(previewBlocked);
   if(fallback)fallback.hidden=!shell.classList.contains('editing')||!!preview;
   setPreviewState(t('صورة الشخصية','ARTWORK'),note||(previewBlocked?t('المعاينة 3D غير متاحة الآن؛ يمكنك التخصيص بالصورة.','3D is unavailable; customize using artwork instead.'):t('استخدم السهمين لتبديل الشخصية.','Use the arrows to change explorer.')));
  }
  function customize(fromWorld=false){
   if(!preview&&!previewBlocked)inspect();
   // A WebGL-less device can still edit and save the real wardrobe. The artwork
   // remains visible; the customized model appears when the game can render it.
   shell.classList.add('editing');
   const fallback=q('flStudioFallback');if(fallback)fallback.hidden=!!preview;
   studio=window.createLookStudio(shell,profile(),{
    select:look=>preview?.select(look),
    zoom:mode=>preview?.zoom(mode),
    rotate:angle=>preview?.turn(angle),
    close:applied=>{
     studio=null;shell.classList.remove('editing');if(fallback)fallback.hidden=true;
     if(applied){
      write('frontier-character',id);
      if(game)game.player().choose(id);
     }
     if(fromWorld){resume();return}
     preview?.zoom('full');preview?.select();if(!preview)artwork();q('flStyle').focus();
    }
   });
   studio.start();
  }
  function stopPreview(){
   if(preview){preview.dispose();preview=null}shell.classList.remove('preview-3d');
   const portrait=q('flPortrait'),outfit=q('flOutfit'),button=q('flInspect');
   if(portrait)portrait.hidden=false;if(outfit)outfit.hidden=true;
   if(button){button.removeAttribute('aria-pressed');button.innerHTML=icon('graphics')+'<span>'+t('معاينة 3D','3D view')+'</span>';button.title=t('إعادة محاولة المعاينة','Retry 3D preview');button.setAttribute('aria-label',button.title)}shell.dataset.previewCharacter='';
   artwork();
  }
  function inspect(){
   if(preview){preview.reset();return}
   const T=window.THREE,host=shell.querySelector('.df-model'),canvas=document.createElement('canvas');
   const unavailable=()=>{
    previewBlocked=true;stopPreview();
    const note=t('المعاينة ثلاثية الأبعاد غير متاحة الآن. يمكنك الاختيار والتخصيص بالصورة.','3D preview is unavailable. You can still select and customize with artwork.');
    artwork(note);if(studio&&q('flStudioFallback'))q('flStudioFallback').hidden=false;
   };
   let renderer,scene,actor,cam,contact,contactTex,groundRing=null,groundRim=null,actorBounds=null;
   try{
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    scene=new T.Scene();actor=F.rig();cam=new T.PerspectiveCamera(22,1,.1,14);
   }catch{renderer?.dispose?.();renderer?.forceContextLoss?.();unavailable();return}
   previewBlocked=false;shell.dataset.previewFailed='false';
   const sun=new T.DirectionalLight(0xffead4,1.24),rim=new T.DirectionalLight(0xc6e5f3,.91),fill=new T.DirectionalLight(0xfff3de,.48);
   sun.position.set(-2,3,3);rim.position.set(2,2,-3);fill.position.set(2,1,4);
   scene.add(actor,sun,rim,fill,new T.HemisphereLight(0xf1eadf,0x796452,.57));
   // A soft floor contact is part of the live scene, not an unrelated CSS oval.
   const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const shadowCtx=shadowCanvas.getContext('2d');
   if(shadowCtx){const tint=shadowCtx.createRadialGradient(64,64,3,64,64,63);tint.addColorStop(0,'rgba(0,0,0,.9)');tint.addColorStop(.32,'rgba(0,0,0,.62)');tint.addColorStop(.72,'rgba(0,0,0,.18)');tint.addColorStop(1,'rgba(0,0,0,0)');shadowCtx.fillStyle=tint;shadowCtx.fillRect(0,0,128,128);contactTex=new T.CanvasTexture(shadowCanvas);contact=new T.Mesh(new T.PlaneGeometry(1.25,.86),new T.MeshBasicMaterial({map:contactTex,transparent:true,depthWrite:false}));contact.rotation.x=-Math.PI/2;contact.position.set(0,-.026,0);scene.add(contact)}
   const makeRing=(r,w,color,opacity)=>{const m=new T.MeshBasicMaterial({color:new T.Color(color).convertSRGBToLinear(),transparent:true,opacity,depthWrite:false,toneMapped:false});const q=new T.Mesh(new T.RingGeometry(r-w,r,56),m);q.rotation.x=-Math.PI/2;q.position.y=-.018;scene.add(q);return q};
   groundRing=makeRing(.73,.018,0xf3b96d,.57);groundRim=makeRing(.80,.012,0x6fbcb4,.34);
   renderer.outputEncoding=T.sRGBEncoding;
   renderer.toneMapping=T.ACESFilmicToneMapping;
   renderer.toneMappingExposure=.91;
   actor.rotation.y=.18;
   cam.position.set(0,1.14,4.86);cam.lookAt(0,.891,0);
   canvas.tabIndex=0;canvas.setAttribute('role','img');
   const draw=()=>renderer.render(scene,cam);
   let zoom='full';
   function resize(){
    const compact=!!window.matchMedia?.('(max-height:600px) and (orientation:landscape), (max-width:700px) and (orientation:portrait), (max-aspect-ratio:4/5)')?.matches;
    const inset=shell.classList.contains('editing')?0:compact?53:74;
    const w=Math.max(1,canvas.clientWidth||host.clientWidth),h=Math.max(1,canvas.clientHeight||host.clientHeight-inset);
    const ratio=Math.min(window.devicePixelRatio||1,1.9,Math.sqrt((window.frontierMobile?790000:1250000)/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false);
    cam.aspect=w/h;
    const [target,z]=zoom==='face'?[1.55,1.21]:zoom==='torso'?[1.175,2.85]:[actorBounds?.center??.882,Math.max(4.15,(actorBounds?.height??1.78)/(2*Math.tan(cam.fov*Math.PI/360)*.94)+.25)];
    const distance=Math.max(z,z*.51/cam.aspect);cam.position.set(0,target+.025*distance,distance);
    if(contact)contact.visible=zoom==='full';if(groundRing)groundRing.visible=zoom==='full';if(groundRim)groundRim.visible=zoom==='full';cam.lookAt(0,target,0);cam.updateProjectionMatrix();draw();
   }
   let frame=0,windFrame=0,lastWind=0,revision=0,selectTimer=0;
   function windPreview(now){
    if(!prefs.motion||reducedMotion())return;
    if(now-lastWind>=50&&!canvas.hidden&&!shell.hidden){
     lastWind=now;
     F.clothMotion(actor,now/1000,0,.44+.21*Math.sin(now*.0019),actor.rotation.y);
     if(id==='yusuf')F.naturalExpression(actor,now/1000)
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
   host.append(canvas);shell.classList.add('preview-3d');
   preview={turn,reset(){actor.rotation.y=.18;zoom='full';resize()},zoom(mode){zoom=mode;resize()},select(look=W.current(id)){
    const ticket=++revision,requestedId=id;clearTimeout(selectTimer);shell.dataset.previewCharacter='';
    q('flOutfit').value=look.base;
    if(!studio){canvas.hidden=true;q('flPortrait').hidden=false}
    setPreviewState(t('تجهيز النموذج','LOADING MODEL'),t('تبقى صورة الشخصية ظاهرة أثناء التحميل.','The artwork stays visible while loading.'));
    const apply=()=>{if(preview!==this||ticket!==revision)return;try{F.stance(actor,studio||draped(look)?'nawaf':requestedId);
     Promise.resolve(F.dress(actor,requestedId,look)).then(applied=>{
      if(preview!==this||ticket!==revision)return;if(!applied){unavailable();return}
      cancelAnimationFrame(windFrame);
      if(draped(look)&&prefs.motion&&!reducedMotion())windFrame=requestAnimationFrame(windPreview);
      actor.updateMatrixWorld(true);const box=new T.Box3().setFromObject(actor),h=box.max.y-box.min.y;actorBounds=Number.isFinite(h)&&h>1.1&&h<2.5?{center:(box.max.y+box.min.y)/2,height:h}:null;
      if(contact)contact.position.set(0,actorBounds?box.min.y-.023:-.026,0);if(groundRing)groundRing.position.y=actorBounds?box.min.y-.019:-.022;if(groundRim)groundRim.position.y=actorBounds?box.min.y-.02:-.021;
      q('flPortrait').hidden=true;canvas.hidden=false;shell.dataset.previewCharacter=actor.userData.frontierCharacter||requestedId;resize();
      if(q('flStudioFallback'))q('flStudioFallback').hidden=true;
      setPreviewState(t('معاينة 3D مباشرة','LIVE 3D'),t('اسحب لتدوير الشخصية، والسهمان للتبديل.','Drag to rotate · arrows switch explorers.'));
      studio?.loaded(actor.userData.missingItem);
     }).catch(()=>{if(preview===this&&ticket===revision)unavailable()});
    }catch{unavailable()}};if(studio)apply();else selectTimer=setTimeout(apply,75);
    canvas.setAttribute('aria-label',t(profile().name+'، اسحب لتدوير الشخصية والسهمان للتبديل',profile().en+', drag to rotate or use arrow keys to switch'));
   },dispose(){
    window.removeEventListener('resize',resize);
    canvas.removeEventListener('webglcontextlost',lost);revision++;clearTimeout(selectTimer);
    cancelAnimationFrame(windFrame);cancelAnimationFrame(frame);
    F.release(actor);contact?.geometry.dispose();contact?.material.dispose();contactTex?.dispose();groundRing?.geometry.dispose();groundRing?.material.dispose();groundRim?.geometry.dispose();groundRim?.material.dispose();renderer.dispose();renderer.forceContextLoss?.();canvas.remove();
   }};
   q('flNote').textContent='';
   q('flOutfit').hidden=true;const action=q('flInspect');action.innerHTML=icon('rotate')+'<span>'+t('إعادة العرض','Reset view')+'</span>';action.title=t('إعادة زاوية المعاينة','Reset preview angle');action.setAttribute('aria-label',action.title);
   preview.select();resize();
  }
  function choose(next){
   id=next;const p=profile(),i=profiles.indexOf(p);
   write('frontier-character',id);shell.style.setProperty('--accent',p.color);
   if(!preview&&!previewBlocked)inspect();else preview?.select();
   q('flPortrait').style.backgroundPositionX=(100*i/Math.max(1,profiles.length-1))+'%';
   q('flPortrait').classList.remove('arrive');void q('flPortrait').offsetWidth;q('flPortrait').classList.add('arrive');
   q('flHeroName').textContent=t(p.name,p.en);q('flRole').textContent=t(p.role,p.title);
   q('flSelectedIndex').textContent=String(i+1).padStart(2,'0')+' / '+String(profiles.length).padStart(2,'0');
   q('flPreviewName').textContent=t(p.name,p.en);
   q('flPortrait').setAttribute('aria-label',t('صورة '+p.name,p.en+' artwork'));
   q('flPrevious').title=t('الشخصية السابقة','Previous explorer');q('flNext').title=t('الشخصية التالية','Next explorer');
  }
  function cycle(step){choose(profiles[(profiles.indexOf(profile())+step+profiles.length)%profiles.length].id)}
  function home(){
   stopPreview();
   panel='';shell.dir=document.documentElement.dir;
   const regions=[
    ['airplane',t('مطار عرعر','ARAR AIRPORT'),t('السفر والخدمات والطائرات','Flights & terminal services')],
    ['wave',t('الساحل','THE COAST'),t('المرافئ والاستكشاف','Harbors & exploration')],
    ['island',t('جزيرة الديناصورات','DINOSAUR ISLAND'),t('طبيعة ومغامرات برية','Wildlife & adventure')]
   ];
   shell.innerHTML=`<div class="df-backdrop"></div>
    <header class="df-top"><div class="df-logo">${mark}<div class="qafar-brand-copy"><small dir="ltr">QAFAR <i></i> OPEN WORLD</small></div></div>
     <div class="df-top-tag"><i></i>${t('عالم مفتوح · استكشف بطريقتك','OPEN WORLD · YOUR ADVENTURE')}</div>
     <div class="df-tools"><button id="flTheme" type="button"></button><button id="flLang" type="button" aria-label="${t('English','العربية')}">${t('EN','ع')}</button><button type="button" id="flOffline" title="${t('اللعب بدون إنترنت','Offline play')}" aria-label="${t('اللعب بدون إنترنت','Offline play')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/></svg><span>${t('بدون إنترنت','Offline')}</span></button><button id="flGear" type="button" aria-label="${t('الإعدادات','Settings')}">${icon('settings')}<span>${t('الإعدادات','Settings')}</span></button><button type="button" id="flGarage" title="${t('كراج السيارات','Vehicle Garage')}" aria-label="${t('كراج السيارات','Vehicle Garage')}">${icon('garage')}<span>${t('كراج السيارات','Vehicle Garage')}</span></button></div></header>
    <section id="flModel" class="df-model" aria-label="${t('معاينة الشخصية','Explorer preview')}"><div class="df-platform" aria-hidden="true"></div><div id="flPortrait" role="img"></div><div id="flStudioFallback" hidden>${t('معاينة ثابتة · خيارات التخصيص فعّالة','Artwork only · customization remains available')}</div></section>
    <div class="df-preview-info"><span id="flPreviewState" aria-live="polite">${t('صورة الشخصية','ARTWORK')}</span><b id="flPreviewName"></b><small id="flPreviewHint"></small></div>
    <div class="df-inspect df-cycle-nav" role="group" aria-label="${t('تبديل الشخصية','Switch explorer')}">
     <button id="flPrevious" type="button" class="df-cycle" aria-controls="flModel" aria-label="${t('الشخصية السابقة','Previous explorer')}">${icon('left')}</button>
     <button id="flNext" type="button" class="df-cycle" aria-controls="flModel" aria-label="${t('الشخصية التالية','Next explorer')}">${icon('right')}</button>
    </div>
    <section class="df-roster df-single-picker" aria-label="${t('اختيار الشخصية','Explorer selection')}"><div class="df-tag"><i></i>${t('الشخصية','EXPLORER')}<b id="flSelectedIndex" dir="ltr"></b></div>
     <div class="df-identity" aria-live="polite" aria-atomic="true"><h1 id="flHeroName"></h1><div id="flRole"></div></div>
     <div class="df-preview-actions" role="group" aria-label="${t('أدوات المعاينة','Preview controls')}">
      <button id="flStyle" type="button" aria-label="${t('تخصيص الشخصية','Customize explorer')}" title="${t('تخصيص الشخصية','Customize explorer')}">${icon('edit')}<span>${t('تخصيص','Customize')}</span></button>
      <button id="flInspect" type="button" aria-label="${t('معاينة 3D','3D view')}">${icon('graphics')}<span>${t('معاينة 3D','3D view')}</span></button>
      <select id="flOutfit" hidden aria-label="${t('تغيير الزي','Change outfit')}">${outfits.map(key=>`<option value="${key}">${t(key==='original'?'زي الشخصية':'زي '+F.outfits[key].ar,F.outfits[key].en)}</option>`).join('')}</select>
     </div>
    </section>
    <section class="df-launch" aria-label="${t('دخول العالم','Enter world')}">
     <div class="df-mode">${icon('globe')}<div><small>${t('نمط اللعب','GAME MODE')}</small><strong>${t('العالم المفتوح','Open world')}</strong></div></div>
     <div class="df-regions"><div class="df-section-title"><strong>${t('وجهات للاستكشاف','Explore the world')}</strong><span>${t('داخل اللعبة','IN GAME')}</span></div><ul>${regions.map(([glyph,name,desc])=>`<li><i>${icon(glyph)}</i><div><b>${name}</b><small>${desc}</small></div></li>`).join('')}</ul></div>
     <button type="button" class="df-name" id="flAccount">${icon('person')}<div><span></span><strong id="flName" dir="auto"></strong></div>${icon('back')}</button>
     <button type="button" id="flServer">${icon('server')}<span><small>${t('غرفة اللعب','PLAY ROOM')}</small><b>${serverName(room)}</b></span>${icon('back')}</button>
     <div id="flLaunchState" class="df-launch-status" role="status"><i></i><span>${game?t('العودة إلى عالمك','RETURN TO YOUR WORLD'):t('يبدأ الاتصال عند الدخول','CONNECT ON ENTRY')}</span></div>
     <button type="button" class="df-gold" id="flPlay" data-v3-start="${!game&&!window.QafarOffline?.active}"><span>${game?t('متابعة اللعب','RESUME'):t('ابدأ اللعب','PLAY')}</span>${icon('play')}</button>
     <span id="flNote" role="alert"></span>
    </section>
    <div class="df-overlay" hidden><section class="df-panel" role="dialog" aria-modal="true" aria-labelledby="dfTitle"></section></div>`;
   shell.hidden=false;theme();choose(id);if(!preview)artwork();
   window.frontierLoad(0);
   window.FrontierLand.account(q('flAccount'),name=>{nick=name;const signedIn=!!window.FrontierLand.uid;const card=q('flAccount');if(card)card.hidden=signedIn;shell.classList.toggle('account-signed-in',signedIn)});
   q('flInspect').onclick=()=>{previewBlocked=false;inspect()};
   q('flPrevious').onclick=()=>cycle(-1);q('flNext').onclick=()=>cycle(1);
   q('flStyle').onclick=()=>customize();
   q('flOutfit').onchange=e=>{
    const saved=W.apply(id,W.changeOutfit(id,W.current(id),e.target.value));
    if(!saved)q('flNote').textContent=t('الحفظ غير متاح في هذا المتصفح','Storage is unavailable');
    if(game&&game.player().selected()===id)game.player().choose(id);
    preview?.select();
   };
   q('flPlay').onclick=enter;window.QafarOffline?.attach(q('flOffline'));if(window.QafarOffline?.active){q('flServer').hidden=true;q('flPlay').querySelector('span').textContent=t('ابدأ اللعب بدون إنترنت','PLAY OFFLINE')}
   q('flGarage').onclick=openGarage;
   q('flTheme').onclick=()=>{prefs.theme=prefs.theme==='moon'?'dunes':'moon';theme();write('frontier-prefs',JSON.stringify(prefs))};
   q('flLang').onclick=()=>{window.GameI18n.set(t('en','ar'));home()};
   q('flGear').onclick=()=>open('account',false);
   q('flServer').onclick=()=>open('server',false);
   let x=null;
   const model=shell.querySelector('.df-model');
   model.onpointerdown=e=>{if(!e.isPrimary&&e.pointerType!=='mouse')return;x=e.clientX;model.setPointerCapture?.(e.pointerId)};
   model.onpointercancel=()=>x=null;
   model.onpointermove=e=>{
    if(!preview||x===null||!e.isPrimary)return;
    preview.turn((e.clientX-x)*Math.PI*2/Math.max(180,model.clientWidth));x=e.clientX;
   };
   model.onpointerup=e=>{
    if(!preview&&x!==null&&Math.abs(x-e.clientX)>32)cycle(e.clientX>x?-1:1);
    x=null;
   };
   syncRoomStatus();
  }
  async function enter(){
   if(busy)return;
   // Request landscape before any async work so iPhone/iPad can honor the user gesture.
   window.requestFrontierLandscape?.();
   busy=true;
   const btn=q('flPlay'),state=q('flLaunchState'),label=btn.querySelector('span');btn.disabled=true;btn.setAttribute('aria-busy','true');
   if(state)state.querySelector('span').textContent=t('جارٍ تجهيز الدخول…','Preparing entry…');
   if(label)label.textContent=t('جارٍ الدخول…','JOINING…');q('flNote').textContent='';
   try{
    if(!await window.FrontierLand.enter(room))return;
    nick=window.FrontierLand.name||t('ضيف','Guest');
   }catch(e){q('flNote').textContent=window.FrontierLand.message(e.message);return}
   finally{busy=false;btn.disabled=false;btn.setAttribute('aria-busy','false');if(label)label.textContent=game?t('متابعة اللعب','RESUME'):t('ابدأ اللعب','PLAY');if(state)syncRoomStatus()}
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
   if(page==='server'&&window.QafarOffline?.active){window.QafarOffline.explain();return}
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
   shell.querySelectorAll('.df-top,.df-launch,.df-roster,.df-inspect,.df-model,.df-preview-info').forEach(o=>o.inert=true);
   panel=page;settings();
   q('dfClose').focus({preventScroll:true});
  }
  let garageSelected=read('frontier-garage-selected','gmc');
  function openGarage(){
   if(busy||!window.FrontierVehicleGarage)return;
   stopPreview();quick=false;panel='garage';
   const overlay=shell.querySelector('.df-overlay'),area=overlay.querySelector('.df-panel');
   overlay.hidden=false;area.classList.add('df-garage-panel');
   shell.querySelectorAll('.df-top,.df-launch,.df-roster,.df-inspect,.df-model,.df-preview-info').forEach(o=>o.inert=true);
   area.innerHTML='<header><h2 id="dfTitle">'+icon('garage')+t('كراج السيارات','Vehicle Garage')+'</h2><button type="button" id="dfClose" aria-label="'+t('إغلاق الكراج','Close garage')+'">'+icon('close')+'</button></header><div class="df-panel-body df-garage-body"></div>';
   let storage;try{storage=window.localStorage}catch{storage={getItem(){throw Error('Unavailable')},setItem(){throw Error('Unavailable')}}}
   const G=window.FrontierVehicleGarage;
   G.render(area.querySelector('.df-garage-body'),{catalog:G.catalog(),store:G.createStorage(storage),pregame:true,close,launch:()=>{close();enter()},selected:garageSelected,onSelect:value=>{garageSelected=value;write('frontier-garage-selected',value)}});
   q('dfClose').onclick=close;area.querySelector('.vg-edit-button')?.focus({preventScroll:true});
  }
  function close(){
   if(panel==='garage'){home();q('flGarage').focus({preventScroll:true});return}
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
    if(game.room()===room&&!['متصل','جارٍ الاتصال','لعب فردي','جارٍ تبديل الغرفة'].includes(game.connection())&&panel==='server')game.switchRoom(room);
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
    content=row(t('اسم الحساب','Account name'),'<input type="text" autocomplete="nickname" maxlength="20" dir="auto" id="dfNick" readonly>')+
     `<p class="df-account-hint">${t('اسم الحساب مرتبط بتسجيل الدخول. استخدم زر الحساب لتسجيل الدخول أو إدارة حسابك.','Your account name comes from sign-in. Use the account button to sign in or manage your account.')}</p><button id="dfManageAccount" type="button">${icon('person')}${t('إدارة الحساب','Manage account')}</button>`+
     choices('lang',t('اللغة','Language'),[['ar','العربية'],['en','English']])+
     choices('theme',t('خلفية البداية','Lobby backdrop'),[['dunes',t('الغروب','Sunset')],['moon',t('الليل','Night')]])+
     toggle('motion',t('حركة الواجهة','Menu animation'))+(!game&&parent!==window&&!window.QafarOffline?.active?`<button id="dfReplayIntro" type="button">${icon('play')}${t('إعادة عرض المقدمة','Replay introduction')}</button>`:'');
   }else if(panel==='graphics'){
    const perf=game?.quality()?.getStats?.(),tier=perf?({low:t('سلسة','Low'),auto:t('متوازنة','Balanced'),medium:t('متوسطة','Medium'),high:t('عالية','High'),ultra:t('فائقة','Ultra')})[perf.effective]:null;
    const snapshot=perf&&Number.isFinite(perf.fps)?row(t('آخر قياس أثناء اللعب','Last in-game measurement'),'<span dir="ltr">'+perf.fps+' / '+perf.targetFPS+' FPS</span>'):'';
    const profile=perf?row(t('التفاصيل الفعلية','Effective detail'),'<span>'+tier+' · '+perf.ratio.toFixed(2)+'×</span>'):'';
    content=snapshot+profile+choices('quality',t('جودة الرسوم','Quality'),[['low',t('سلسة','Low')],['auto',t('تلقائية','Auto')],['medium',t('متوسطة','Medium')],['high',t('عالية','High')],['ultra',t('فائقة','Ultra')]])+
     choices('fps',t('الإطارات المستهدفة','Target FPS'),[[30,'30 FPS'],[60,'60 FPS']])+
     `<p>${draft.quality==='ultra'?t('تعرض الفائقة أدق ظلال الطريق وتستهلك طاقة أكبر.','Ultra adds road and shadow detail and uses more power.'):t('تُوازن التلقائية الدقة والتفاصيل حسب سرعة جهازك، وتستعيد التفاصيل تدريجيًا. القياس التقديري يتوقف عند فتح القائمة.','Auto balances resolution and detail, then restores detail gradually. The estimated measurement pauses in menus.')}</p>`;
   }else if(panel==='controls'){
    content=choices('first',t('منظور المشي','Camera'),[[false,t('ثالث','Third person')],[true,t('أول','First person')]])+
     slider('look',t('حساسية الكاميرا','Look sensitivity'),40,180)+toggle('invert',t('عكس النظر الرأسي','Invert vertical look'))+
     toggle('map',t('الخريطة المصغرة','Minimap'))+toggle('compass',t('البوصلة','Compass'))+
     `<p>${t('اسحب لتدوير الكاميرا. على الكمبيوتر استخدم C للانحناء وX للتفاعل وV للمنظور وM للقائمة.','Drag to look. C stance · X interact · V view · M menu.')}</p>`;
   }else if(panel==='audio'){
    content=slider('volume',t('مستوى المؤثرات','Effects volume'),0,100)+toggle('muted',t('كتم الصوت','Mute'))+
     `<p>${t('يتحكم بأصوات الحركة والطقس والمركبات والاحتكاك والصفارات والطائرات.','Controls movement, weather, engines, tire effects, sirens and aircraft.')}</p>`;
   }else{
    content=choices('server',t('اختر الغرفة','Choose room'),[['public-1','01'],['public-2','02'],['public-3','03'],['private',t('خاصة','Private')]])+
     (draft.server==='private'?row(t('رمز الغرفة','Room code'),'<input type="text" id="dfCode" maxlength="6" dir="ltr" placeholder="A1B2C3" autocomplete="off" autocapitalize="characters" spellcheck="false">')+
     `<button id="dfGenerate">${t('توليد رمز جديد','Generate code')}</button>`:'')+
     `<p id="dfRoomStatus" role="status" aria-live="polite"></p>`;
   }
   const area=shell.querySelector('.df-panel'),old=area.querySelector('.df-panel-body')?.scrollTop||0;
   area.innerHTML=`<header><h2 id="dfTitle">${icon('settings')}${t('الإعدادات','Settings')}</h2><button id="dfClose" aria-label="${t('إغلاق','Close')}">${icon('close')}</button></header>
    <nav>${tabs.map(([id,i,label])=>`<button data-page="${id}" aria-current="${id===panel?'page':'false'}">${icon(i)}${label}</button>`).join('')}</nav>
    <div class="df-panel-body"><h3>${tabs.find(a=>a[0]===panel)[2]}</h3>${content}</div>
    <footer><span id="dfError" role="alert"></span><button id="dfSave" class="df-gold">${icon('check')}${t('حفظ الإعدادات','Save settings')}</button></footer>`;
   q('dfClose').onclick=close;q('dfSave').onclick=save;
   if(q('dfManageAccount'))q('dfManageAccount').onclick=()=>q('flAccount').onclick?.();
   if(q('dfReplayIntro'))q('dfReplayIntro').onclick=()=>{close();parent.postMessage({type:'qafar:replay-intro'},location.origin)};
   if(q('dfNick')){q('dfNick').readOnly=true;q('dfNick').setAttribute('aria-label',t('اسم اللاعب','Player name'));q('dfNick').value=draft.name;q('dfNick').oninput=e=>draft.name=e.target.value}
   if(q('dfCode')){
    q('dfCode').setAttribute('aria-label',t('رمز الغرفة','Room code'));
    q('dfCode').value=draft.code;q('dfCode').oninput=e=>{draft.code=e.target.value.toUpperCase();e.target.value=draft.code;syncRoomStatus()};
    q('dfGenerate').onclick=()=>{draft.code=Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('');q('dfCode').value=draft.code;syncRoomStatus()};
   }
   area.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{if(b.dataset.page==='server'&&window.QafarOffline?.active){window.QafarOffline.explain();return}panel=b.dataset.page;settings();area.querySelector('.df-panel-body').scrollTop=0;area.querySelector('[aria-current=page]')?.focus({preventScroll:true})});
   area.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{
    const {key,choice}=b.dataset;
    draft[key]=typeof draft[key]==='boolean'?choice==='true':typeof draft[key]==='number'?Number(choice):choice;
    settings();area.querySelector(`[data-key="${key}"][data-choice="${choice}"]`)?.focus({preventScroll:true});
   });
   area.querySelectorAll('[data-slider]').forEach(s=>s.oninput=()=>{draft[s.dataset.slider]=Number(s.value);s.nextElementSibling.textContent=s.value+'%'});
   syncRoomStatus();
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
   tool('exit',t('شاشة البداية','Home screen'),()=>open('',true));
   tool('settings',t('الإعدادات','Settings'),()=>open('account',true));
   resume();
   return {sync:syncRoomStatus};
  }
  window.openFrontierPanel=page=>open(page,true);
  const isEditable=target=>!!target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])');
  // Let editable controls receive their real input/composition events, then stop
  // gameplay's window listeners at the lobby boundary. Never preempt auth dialog.
  for(const key of ['keydown','keyup'])shell.addEventListener(key,e=>{if(!window.frontierPlaying)e.stopPropagation()});
  document.addEventListener('keydown',e=>{
   if(window.frontierPlaying||shell.hidden||document.getElementById('dfLand')?.open)return;
   const editable=isEditable(e.target);
   if(e.isComposing)return;
   if(!editable&&!panel&&!studio&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();e.stopPropagation();cycle(e.key==='ArrowLeft'?-1:1);return}
   if(studio&&preview&&e.target===shell.querySelector('canvas')&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();preview.turn(e.key==='ArrowLeft'?-.42:.42)}
   if(e.key==='Escape'&&!busy){
    if(studio)studio.cancel();else if(panel)close();else if(game)resume();
    e.preventDefault();e.stopPropagation();return;
   }
   if(e.key==='Tab'){
    const region=panel?shell.querySelector('.df-panel'):studio?shell.querySelector('.look'):shell;
    const fields=[...(region?.querySelectorAll('button,input,select,canvas')||[])].filter(n=>n.offsetWidth>0&&!n.disabled&&!n.closest?.('[hidden],[inert]'));
    const index=fields.indexOf(document.activeElement);
    if(fields.length&&(index<0||(!e.shiftKey&&index===fields.length-1)||(e.shiftKey&&index===0))){
     e.preventDefault();fields[e.shiftKey?fields.length-1:0]?.focus();
    }
   }
   if(!editable&&!shell.contains(e.target))e.stopPropagation();
  },true);
  document.addEventListener('keyup',e=>{
   if(!window.frontierPlaying&&!shell.hidden&&!document.getElementById('dfLand')?.open&&!isEditable(e.target)&&!shell.contains(e.target))e.stopPropagation();
  },true);
  ui={bind};home();
 };
 window.createFrontierLobby=api=>ui.bind(api);
 window.frontierLoad=pct=>{
  const l=document.getElementById('load');if(!l)return;
  if(!l.querySelector('progress')){
   l.innerHTML=`<div class="df-loading"><div class="df-loading-eyebrow">${icon('globe')}${t('عالم مفتوح','OPEN WORLD')}</div>${mark}<h1>قفار | QAFAR</h1><div class="df-progress" role="status"><span></span><b dir="ltr"></b></div><progress aria-label="${t('تقدم تحميل اللعبة','Game loading progress')}" max="100" value="0"></progress><p class="df-load-tip">${t('استكشف المطار والساحل والجزيرة بعد الدخول.','Explore the airport, coast and island after entry.')}</p></div>`;
  }
  l.querySelector('.df-progress span').textContent=pct<90?t('تحميل العالم','Loading world'):t('تجهيز الشخصية والطرق','Preparing explorer and roads');
  l.querySelector('.df-progress b').textContent=pct+'%';l.querySelector('progress').value=pct;
 };
 window.finishGameLoading=()=>{document.getElementById('load')?.remove()};
})();
