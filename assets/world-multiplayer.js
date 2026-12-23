
/* First-launch guard: don't show virtual controls until the game loader disappears. */
(function(){
 const style=document.createElement('style');
 style.textContent=`
 body:has(#load){background:#101b1d!important}
 body:has(#load) #cv{opacity:0!important}
 body:has(#load) #joy,body:has(#load) #act,body:has(#load) #top,body:has(#load) #hud,body:has(#load) #miniMap,body:has(#load) #compass,body:has(#load) #bf,body:has(#load) #bd,body:has(#load) #gameMenu,body:has(#load) .world-room-toggle,body:has(#load) .world-room-panel{display:none!important;visibility:hidden!important;pointer-events:none!important}
 #load{position:fixed!important;inset:0!important;z-index:99999!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:18px!important;box-sizing:border-box!important;padding:24px!important;background:radial-gradient(ellipse at 50% 35%,#30484a 0%,#17282b 55%,#0b1518 100%)!important;color:#f7f5ed!important;text-align:center!important;direction:rtl!important;font:700 17px/1.8 system-ui,-apple-system,sans-serif!important}
 #load:before{content:"✦";display:grid;place-items:center;width:62px;height:62px;border-radius:19px;background:linear-gradient(145deg,#f7d58a,#c88c3c);color:#17211e;font-size:31px;box-shadow:0 8px 30px #d9a34c35}
 #load:after{content:"";display:block;width:min(220px,65vw);height:6px;border-radius:99px;background:linear-gradient(90deg,#bd8138,#f8dc9a,#bd8138);background-size:200% 100%;animation:firstWorldLoad 1.5s linear infinite;box-shadow:0 0 18px #e4b15b55}
 @keyframes firstWorldLoad{to{background-position:-200% 0}}
 #cv{transition:opacity .35s ease}
 `;
 document.head.appendChild(style);
})();
/* Full-bleed layout guard for iOS Safari and installed web apps. */
(function(){
 const style=document.createElement('style');
 style.textContent=':root{box-sizing:border-box;padding-top:0!important}html,body{width:100%;height:100%;min-height:100%;margin:0!important;padding:0!important;overflow:hidden;background:#101b1d}canvas{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important}#gameLobby{position:fixed!important;inset:0!important;min-height:100dvh;box-sizing:border-box;padding-top:calc(14px + env(safe-area-inset-top,0px))!important;padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))!important}';
 document.head.appendChild(style);
})();
/* Shared game rooms using the project's existing realtime service. */
window.createWorldMultiplayer=function(){
  const publicRooms=['1','2','3'],maxVisible=24;
  const read=(key,fallback)=>{try{return localStorage.getItem(key)||fallback}catch{return fallback}};
  const write=(key,value)=>{try{localStorage.setItem(key,value)}catch{}};
  const random=()=>window.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36);
  const id=random(),defaultName='ضيف '+id.replace(/[^a-z0-9]/gi,'').slice(0,4).toUpperCase();
  let name=read('world-player-name',defaultName),room=read('world-room','public-1');
  const invite=new URL(location.href).searchParams.get('room');
  if(invite&&/^[A-Z0-9]{6}$/.test(invite.toUpperCase())){
    room='private-'+invite.toUpperCase();write('world-room',room);
    const url=new URL(location.href);url.searchParams.delete('room');history.replaceState(null,'',url);
  }
  if(!/^(public-[123]|private-[A-Z0-9]{6})$/.test(room))room='public-1';
  let game=null,client=null,channel=null,generation=0,connection='جارٍ الاتصال',count=1;
  let lastSend=0,lastTick=0,lastStatus=0,closed=false,ride=null;
  const peers=new Map();
  const toggle=document.createElement('button'),panel=document.createElement('section');
  toggle.type='button';toggle.className='world-room-toggle';toggle.textContent='🌐 غرف اللعب';toggle.setAttribute('aria-hidden','true');
  panel.className='world-room-panel';panel.hidden=true;panel.dir='rtl';
  document.body.append(panel);
  const rideButton=document.createElement('button');rideButton.type='button';rideButton.className='world-ride-button';
  rideButton.hidden=true;rideButton.onclick=()=>tryEnter();document.body.append(rideButton);

  const element=(tag,txt)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;return e};
  const roomLabel=r=>r.startsWith('public-')?'السيرفر '+r.slice(7):'غرفة '+r.slice(8);
  function draw(){
    toggle.textContent='🌐 '+roomLabel(room)+' · '+(connection==='متصل'?count:'…');
    if(panel.hidden)return;
    if(panel.dataset.room===room&&panel.firstChild){
      const status=panel.querySelector('.world-room-status');
      if(status)status.textContent=connection+' · '+roomLabel(room)+' · '+count+' لاعب';
      return;
    }
    panel.dataset.room=room;
    panel.replaceChildren();
    const title=element('h2','غرف اللعب الجماعي');panel.append(title);
    const status=element('p',connection+' · '+roomLabel(room)+' · '+count+' لاعب');status.className='world-room-status';panel.append(status);
    const label=element('label','اسمك في اللعبة'),input=element('input');
    input.value=name;input.maxLength=20;input.setAttribute('aria-label','اسم اللاعب');label.append(input);panel.append(label);
    const save=element('button','حفظ الاسم');save.onclick=()=>{name=input.value.trim().slice(0,20)||defaultName;write('world-player-name',name);draw()};panel.append(save);
    const list=element('div');list.className='world-room-list';
    publicRooms.forEach(n=>{const r='public-'+n,b=element('button',roomLabel(r)+(room===r?' · الحالية':''));b.onclick=()=>switchRoom(r);list.append(b)});panel.append(list);
    const code=element('input');code.placeholder='رمز غرفة خاصة من 6 أحرف';code.maxLength=6;code.dir='ltr';code.setAttribute('aria-label','رمز الغرفة الخاصة');panel.append(code);
    const join=element('button','دخول الغرفة الخاصة');join.onclick=()=>{const c=code.value.trim().toUpperCase();if(/^[A-Z0-9]{6}$/.test(c))switchRoom('private-'+c);else{code.setCustomValidity('أدخل 6 أحرف أو أرقام');code.reportValidity()}};code.oninput=()=>code.setCustomValidity('');panel.append(join);
    const create=element('button','إنشاء غرفة خاصة');create.onclick=()=>{const c=random().replace(/[^a-z0-9]/gi,'').slice(0,6).toUpperCase();switchRoom('private-'+c)};panel.append(create);
    if(room.startsWith('private-')){
      panel.append(element('p','شارك الرمز مع أصدقائك · '+room.slice(8)));
      const copy=element('button','نسخ رابط الدعوة');copy.onclick=async()=>{
        const url=new URL(location.href);url.searchParams.set('room',room.slice(8));
        try{await navigator.clipboard.writeText(url.href);copy.textContent='تم نسخ الرابط'}
        catch{const field=element('input');field.value=url.href;field.readOnly=true;copy.after(field);field.select()}
      };panel.append(copy);
    }
    if(game?.quality){
      const qLabel=element('label','جودة العرض'),select=element('select');
      [['auto','تلقائي'],['low','خفيفة'],['high','عالية']].forEach(([v,t])=>{const opt=element('option',t);opt.value=v;select.append(opt)});
      select.value=game.quality.getMode();select.onchange=()=>game.quality.setMode(select.value);qLabel.append(select);panel.append(qLabel);
    }
    const retry=element('button','إعادة الاتصال');retry.onclick=()=>connect();panel.append(retry);
    const close=element('button','إغلاق');close.onclick=()=>{panel.hidden=true};panel.append(close);
  }
  toggle.onclick=()=>{panel.hidden=!panel.hidden;draw()};
  function disposePeer(p){if(p.root)game?.scene.remove(p.root);if(p.tag){p.tag.material.map.dispose();p.tag.material.dispose()}}
  function remove(k){const p=peers.get(k);if(p){disposePeer(p);peers.delete(k)}}
  function clear(){if(ride)exitRide();for(const k of [...peers.keys()])remove(k);game?.syncVehicles(new Map());count=1}
  function switchRoom(r){if(room===r&&connection==='متصل')return;room=r;write('world-room',r);connect()}
  function tagFor(label){
    const T=window.THREE,c=document.createElement('canvas');c.width=384;c.height=80;
    const ctx=c.getContext('2d');ctx.fillStyle='rgba(15,28,34,.84)';ctx.fillRect(2,2,380,76);
    ctx.strokeStyle='#a6d5c4';ctx.lineWidth=3;ctx.strokeRect(3,3,378,74);
    ctx.fillStyle='#fff';ctx.font='bold 29px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,192,40,360);
    const tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));
    tag.scale.set(2.8,.58,1);return tag;
  }
  function receive(v){
    if(!game||!v||v.id===id||typeof v.id!=='string'||v.id.length>80)return;
    if(![v.x,v.y,v.z,v.yaw].every(Number.isFinite)||Math.abs(v.x)>700||Math.abs(v.z)>700||Math.abs(v.y)>160)return;
    let p=peers.get(v.id);
    if(!p){
      if(peers.size>=maxVisible)return;
      const T=window.THREE,root=new T.Group();game.scene.add(root);
      p={root,body:null,tag:null,version:0,last:0};peers.set(v.id,p);
      root.position.set(v.x,v.y,v.z);root.rotation.y=v.yaw;
      count=Math.max(count,peers.size+1);
    }
    const character=game.characters.includes(v.character)?v.character:game.characters[0];
    const kind=game.vehicleIds.includes(v.vehicle)?v.vehicle:'';
    const riding=typeof v.ride==='string'&&v.ride!==v.id&&v.ride.length<=80&&game.vehicleIds.includes(v.rideModel)?v.ride:'';
    const rideModel=riding?v.rideModel:'';
    const label=(typeof v.name==='string'?v.name.slice(0,20):'لاعب')+' · '+game.characterName(character);
    if(label!==p.label){
      if(p.tag){p.root.remove(p.tag);p.tag.material.map.dispose();p.tag.material.dispose()}
      p.tag=tagFor(label);p.root.add(p.tag);p.label=label;
    }
    const paint=['sand','ocean','forest','ruby','pearl'].includes(v.paint)?v.paint:'sand';
    const appearance=riding?'ride:'+rideModel+':'+character:kind?'drive:'+kind+':'+paint+':'+character:'walk:'+character;
    if(appearance!==p.appearance){
      p.appearance=appearance;const version=++p.version;
      if(p.body){p.root.remove(p.body);p.body=null}
      if(p.occupant){p.root.remove(p.occupant);p.occupant=null}
      Promise.resolve(riding?game.seatedAvatar(character,rideModel,1):kind?game.vehicle(kind,paint):game.avatar(character)).then(async body=>{
        if(peers.get(v.id)!==p||version!==p.version)return;
        if(!body){p.appearance=null;return}
        p.body=body;p.root.add(body);
        if(kind&&!riding){
          const occupant=await game.seatedAvatar(character,kind,0);
          if(peers.get(v.id)!==p||version!==p.version)return;
          p.occupant=occupant;p.root.add(occupant);
        }
      }).catch(()=>{if(version===p.version)p.appearance=null});
    }
    p.tag.position.set(kind ? .8 : riding ? -.8 : 0,kind||riding?2.35:2.08,0);
    const vehicleRef=kind&&typeof v.vehicleRef==='string'&&v.vehicleRef.length<=100?v.vehicleRef:'';
    p.target={x:v.x,y:v.y,z:v.z,yaw:v.yaw,moving:!!v.moving,vehicle:kind,vehicleRef,ride:riding,rideModel};p.last=performance.now();
  }
  function nearestDriver(){
    if(!game||ride||!game.canRide())return null;
    const me=game.snapshot();let best=null,dist=5.5;
    for(const [key,p] of peers){
      if(!p.target?.vehicle||p.target.ride||!p.body)continue;
      const d=Math.hypot(me.x-p.root.position.x,me.z-p.root.position.z);
      if(d<dist){dist=d;best={key,p}}
    }
    return best;
  }
  function occupied(driver){
    for(const [key,p] of peers)if(p.target?.ride===driver&&key!==id)return true;
    return false;
  }
  function tryEnter(){
    const nearest=nearestDriver();if(!nearest)return false;
    if(occupied(nearest.key)){game.message('مقعد الراكب مشغول');return true}
    ride={driver:nearest.key,model:nearest.p.target.vehicle,started:performance.now()};
    game.startRide(ride.model);rideButton.hidden=true;game.message('ركبت مع السائق');return true;
  }
  function exitRide(){
    if(!ride)return;
    const driver=peers.get(ride.driver);ride=null;game?.endRide(driver?.root);rideButton.hidden=true;
  }
  async function connect(){
    const g=++generation,old=channel;channel=null;clear();connection='جارٍ الاتصال';lastSend=0;draw();
    if(old&&client){try{await client.removeChannel(old)}catch{}}
    if(g!==generation)return;
    if(closed)return;
    if(!window.supabase?.createClient){connection='خدمة الاتصال غير متاحة';draw();return}
    try{
      client??=window.supabase.createClient('https://qyzmlwtvzzgooccqxglq.supabase.co','sb_publishable_Mcev7qFw9oLWgKO7GBT8Kg_nHvaQ3ES');
      const ch=client.channel('youef-world-v2-'+room,{config:{presence:{key:id}}});channel=ch;
      ch.on('broadcast',{event:'move'},m=>{if(g===generation)receive(m.payload)});
      ch.on('presence',{event:'leave'},m=>{
        if(g!==generation)return;
        (m.leftPresences||[]).forEach(p=>{if(p.id)remove(p.id)});
        count=Math.max(1,peers.size+1);draw();
      });
      ch.on('presence',{event:'sync'},()=>{
        if(g!==generation)return;
        const active=new Set();
        Object.values(ch.presenceState()).flat().forEach(p=>{if(p.id)active.add(p.id)});
        count=Math.max(1,active.size);for(const k of peers.keys())if(!active.has(k))remove(k);draw();
      });
      ch.subscribe(async state=>{
        if(g!==generation)return;
        if(state==='SUBSCRIBED'){connection='متصل';try{await ch.track({id})}catch{}}
        else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(state)){connection='الاتصال منقطع';clear()}
        draw();
      });
    }catch{connection='تعذر الاتصال';draw()}
  }
  function step(now){
    if(!game)return;
    const dt=Math.min(.1,Math.max(0,(now-(lastTick||now))/1000));lastTick=now;
    const blend=1-Math.exp(-12*dt);
    for(const [k,p] of peers){
      if(now-p.last>15000){remove(k);continue}
      if(!p.target)continue;
      const t=p.target,r=p.root;
      if(Math.hypot(r.position.x-t.x,r.position.y-t.y,r.position.z-t.z)>25)r.position.set(t.x,t.y,t.z);
      else {r.position.x+=(t.x-r.position.x)*blend;r.position.y+=(t.y-r.position.y)*blend;r.position.z+=(t.z-r.position.z)*blend}
      r.rotation.y+=Math.atan2(Math.sin(t.yaw-r.rotation.y),Math.cos(t.yaw-r.rotation.y))*blend;
      if(p.body?.worldAnimate)p.body.worldAnimate(now/1000,t.moving);
    }
    const local=game.snapshot(),remoteVehicles=new Map();
    for(const [key,p] of peers){
      const ref=p.target?.vehicleRef;
      p.root.visible=true;
      if(!ref||!p.target.vehicle)continue;
      if(local.vehicleRef===ref){
        if(key<id)game.yieldVehicle();
        else {p.root.visible=false;continue}
      }
      remoteVehicles.set(ref,p.root);
    }
    game.syncVehicles(remoteVehicles);
    // Passengers follow the same interpolated vehicle as the driver.
    for(const p of peers.values()){
      const driver=p.target?.ride&&peers.get(p.target.ride);
      if(driver?.target?.vehicle){p.root.position.copy(driver.root.position);p.root.quaternion.copy(driver.root.quaternion)}
    }
    if(ride){
      const driver=peers.get(ride.driver);
      const lost=!driver?.target?.vehicle||driver.target.vehicle!==ride.model;
      let earlier=false;for(const [key,p] of peers)if(p.target?.ride===ride.driver&&key<id)earlier=true;
      if((lost&&now-ride.started>2500)||earlier){exitRide();game.message(earlier?'مقعد الراكب مشغول':'انتهت الرحلة')}
      else if(driver&&!lost)game.updateRide(driver.root);
    }
    const near=nearestDriver();rideButton.hidden=!near;
    if(near)rideButton.textContent=occupied(near.key)?'مقعد الراكب مشغول':'ركوب مع السائق [E]';
    if(connection==='متصل'&&channel&&now-lastSend>=100){
      lastSend=now;const v=game.snapshot();
      const driver=ride&&peers.get(ride.driver);
      if(driver){v.x=driver.root.position.x;v.y=driver.root.position.y;v.z=driver.root.position.z;v.yaw=driver.root.rotation.y}
      if(v&&[v.x,v.y,v.z,v.yaw].every(Number.isFinite))channel.send({type:'broadcast',event:'move',payload:{...v,id,name,ride:ride?.driver||'',rideModel:ride?.model||''}}).catch(()=>{});
    }
    if(now-lastStatus>2500){lastStatus=now;draw();if(lobby){const c=lobby.querySelector('#glConnection');if(c)c.textContent=connection}}
  }
  function start(){
    const load=()=>{if(!closed)connect()};
    if(window.supabase?.createClient){load();return}
    const script=document.createElement('script');
    script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    script.onload=load;script.onerror=()=>{connection='تعذر تحميل خدمة الاتصال';draw()};document.head.append(script);
  }

  /* Main lobby: a clean pre-game layer over the existing 3D world. */
  let lobby=null,lobbySettings=null,playing=false;
  function buildLobby(){
    if(lobby||!document.body)return;
    lobby=document.createElement('section');lobby.id='gameLobby';lobby.dir='rtl';
    lobby.innerHTML=`
      <div class="gl-top"><div class="gl-brand"><span class="gl-emblem">✦</span><div><b>مغامرة البر</b><small>عالم مفتوح · العب مع أصدقائك</small></div></div><div class="gl-profile"><span class="gl-avatar">♟</span><span><b id="glPlayerName"></b><small>مستكشف العالم</small></span></div></div>
      <div class="gl-center"><div class="gl-kicker"><i></i> العالم جاهز للاستكشاف</div><h1>رحلتك تبدأ <em>الآن</em></h1><p>استكشف المدينة والبر، قد مركبتك، واكتشف أماكن جديدة مع أصدقائك.</p><div class="gl-actions"><button class="gl-play" id="glPlay">▶　ابدأ اللعبة</button><button class="gl-secondary" id="glSettings">⚙　الإعدادات</button></div></div>
      <div class="gl-bottom"><div class="gl-mode"><small>وضع اللعب</small><b>العالم المفتوح</b><span>استكشاف حر · لعب فردي أو جماعي</span></div><div class="gl-server"><small>غرفة اللعب المختارة</small><b id="glRoomName">السيرفر 1</b><span id="glConnection">جارٍ الاتصال…</span></div><div class="gl-controls-hint">WASD للحركة　 E للتفاعل　 M للقائمة</div></div>
      <div class="gl-settings" id="glSettingsPanel" hidden><div class="gl-settings-head"><div><b>إعدادات اللعبة</b><small>اضبط تجربتك قبل الدخول</small></div><button id="glCloseSettings" aria-label="إغلاق">✕</button></div>
      <div class="gl-setting-group"><label>سيرفر / غرفة اللعب</label><div class="gl-server-options"><button data-room="public-1" class="selected">السيرفر 1 <small>الغرفة العامة</small></button><button data-room="public-2">السيرفر 2 <small>الغرفة العامة</small></button><button data-room="public-3">السيرفر 3 <small>الغرفة العامة</small></button></div><p class="gl-note">هذه غرف لعب مستقلة، وليست مناطق استضافة جغرافية.</p></div>
      <div class="gl-setting-group"><label for="glQuality">جودة الرسوميات</label><select id="glQuality"><option value="low">اقتصادي — أداء أخف</option><option value="auto">متوازن — تلقائي</option><option value="high">مرتفع — تفاصيل وظلال</option></select></div><div class="gl-setting-group"><label for="glFPS">معدل الإطارات</label><select id="glFPS"><option value="30">30 إطاراً — ثبات وحرارة أقل</option><option value="60">60 إطاراً — حركة أنعم</option></select></div>
      <div class="gl-setting-group"><label>اسم اللاعب</label><input id="glName" maxlength="20" placeholder="اسمك داخل اللعبة"></div>
      <div class="gl-settings-footer"><button id="glSave" class="gl-play">حفظ الإعدادات</button><button id="glCancel" class="gl-secondary">رجوع</button></div></div>`;
    document.body.append(lobby);
    const $el=id=>lobby.querySelector('#'+id);
    const sync=()=>{$el('glPlayerName').textContent=name;$el('glName').value=name;$el('glRoomName').textContent=roomLabel(room);$el('glConnection').textContent=connection;$el('glQuality').value=game?.quality?.getMode?.()||'auto';$el('glFPS').value=String(game?.quality?.getTargetFPS?.()||30);lobby.querySelectorAll('[data-room]').forEach(b=>b.classList.toggle('selected',b.dataset.room===room))};
    $el('glPlay').onclick=()=>{playing=true;lobby.classList.add('leaving');setTimeout(()=>{lobby.hidden=true;lobby.classList.remove('leaving')},240)};
    $el('glSettings').onclick=()=>{$el('glSettingsPanel').hidden=false;sync()};
    $el('glCloseSettings').onclick=$el('glCancel').onclick=()=>{$el('glSettingsPanel').hidden=true;if(playing)lobby.hidden=true};
    lobby.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{switchRoom(b.dataset.room);sync()});
    $el('glSave').onclick=()=>{const n=$el('glName').value.trim().slice(0,20);if(n){name=n;write('world-player-name',name)}if(game?.quality?.setMode)game.quality.setMode($el('glQuality').value);if(game?.quality?.setTargetFPS)game.quality.setTargetFPS($el('glFPS').value);$el('glSettingsPanel').hidden=true;sync();draw();if(playing)lobby.hidden=true};
    sync();
    const menuHead=document.querySelector('#gameMenu .menu-head');
    if(menuHead&&!menuHead.querySelector('.gl-ingame-settings')){
      const settingsButton=element('button','⚙');settingsButton.type='button';settingsButton.className='gl-ingame-settings';settingsButton.title='إعدادات اللعبة';settingsButton.setAttribute('aria-label','إعدادات اللعبة');
      settingsButton.onclick=()=>{lobby.hidden=false;lobby.classList.remove('leaving');$el('glSettingsPanel').hidden=false;sync()};
      menuHead.append(settingsButton);
    }
  }
  window.addEventListener('pagehide',()=>{closed=true;++generation;clear();if(channel&&client)client.removeChannel(channel)});
  window.addEventListener('pageshow',e=>{if(e.persisted){closed=false;start()}});
  draw();start();
  return {bindGame:g=>{game=g;panel.replaceChildren();draw();buildLobby();window.finishGameLoading?.()},step,tryEnter,exitRide,isRiding:()=>!!ride};

};
