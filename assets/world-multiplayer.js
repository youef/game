/* Full-bleed layout guard for iOS Safari and installed web apps. */
(function(){
 const style=document.createElement('style');
 style.textContent=':root{box-sizing:border-box;padding-top:0!important}html,body{width:100%;height:100%;min-height:100%;margin:0!important;padding:0!important;overflow:hidden;background:#101b1d}#cv{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important}#gameLobby{position:fixed!important;inset:0!important;min-height:100dvh;box-sizing:border-box;padding-top:calc(14px + env(safe-area-inset-top,0px))!important;padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))!important}';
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
  let lastSend=0,lastTick=0,lastStatus=0,closed=false,ride=null,connectionTimer=null;
  const peers=new Map();
  const toggle=document.createElement('button'),panel=document.createElement('section');
  toggle.type='button';toggle.className='world-room-toggle';toggle.textContent='🌐 غرف اللعب';toggle.setAttribute('aria-hidden','true');
  panel.className='world-room-panel';panel.hidden=true;panel.dir='rtl';
  document.body.append(panel);
  const rideButton=document.createElement('button');rideButton.type='button';rideButton.className='world-ride-button';
  rideButton.hidden=true;rideButton.onclick=()=>tryEnter();document.body.append(rideButton);window.addContextAction?.(rideButton);

  const element=(tag,txt)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;return e};
  const roomLabel=r=>r.startsWith('public-')?'السيرفر '+r.slice(7):'غرفة '+r.slice(8);
  function statusText(){return connection+' · '+roomLabel(room)+(connection==='متصل'?' · '+count+' لاعب':'')}
  function draw(){
    lobby?.sync?.();
    toggle.textContent='🌐 '+roomLabel(room)+' · '+(connection==='متصل'?count:connection);
    if(panel.hidden)return;
    if(panel.dataset.room===room&&panel.firstChild){
      const status=panel.querySelector('.world-room-status');
      if(status)status.textContent=statusText();
      return;
    }
    panel.dataset.room=room;
    panel.replaceChildren();
    const title=element('h2','غرف اللعب الجماعي');panel.append(title);
    const status=element('p',statusText());status.className='world-room-status';status.setAttribute('role','status');panel.append(status);
    const label=element('label','اسمك في اللعبة'),input=element('input');
    input.value=name;input.maxLength=20;input.setAttribute('aria-label','اسم اللاعب');label.append(input);panel.append(label);
    input.readOnly=true;
    const list=element('div');list.className='world-room-list';
    publicRooms.forEach(n=>{const r='public-'+n,b=element('button',roomLabel(r)+(room===r?' · الحالية':''));b.onclick=()=>switchRoom(r);list.append(b)});panel.append(list);
    const code=element('input');code.placeholder='رمز غرفة خاصة من 6 أحرف';code.maxLength=6;code.dir='ltr';code.setAttribute('aria-label','رمز الغرفة الخاصة');panel.append(code);
    const join=element('button','دخول الغرفة الخاصة');join.onclick=()=>{const c=code.value.trim().toUpperCase();if(/^[A-Z0-9]{6}$/.test(c))switchRoom('private-'+c);else{code.setCustomValidity('أدخل 6 أحرف أو أرقام');code.reportValidity()}};code.oninput=()=>code.setCustomValidity('');panel.append(join);
    const create=element('button','إنشاء غرفة خاصة');create.onclick=()=>{const c=random().replace(/[^a-z0-9]/gi,'').slice(0,6).toUpperCase();switchRoom('private-'+c)};panel.append(create);
    if(room.startsWith('private-')){
      panel.append(element('p','شارك الرمز مع أصدقائك · '+room.slice(8)));
      const copy=element('button','نسخ رابط الدعوة');copy.onclick=async()=>{
        const url=new URL('./',location.href);url.searchParams.set('room',room.slice(8));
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
  toggle.onclick=()=>{if(window.QafarOffline?.active){window.QafarOffline.explain();return}panel.hidden=!panel.hidden;draw()};
  function disposePeer(p){p.body?.releaseActor?.();p.occupant?.releaseActor?.();if(p.root)game?.scene.remove(p.root);if(p.tag){p.tag.material.map.dispose();p.tag.material.dispose()}}
  function remove(k){const p=peers.get(k);if(p){disposePeer(p);peers.delete(k)}}
  function clear(){strike=null;window.snowPlay?.clearRemote();if(ride)exitRide();for(const k of [...peers.keys()])remove(k);game?.syncVehicles(new Map());game?.syncVessels?.(new Map());count=1}
  function switchRoom(r){
    if(window.QafarOffline?.active){window.QafarOffline.explain();return}
    if(!/^(public-[123]|private-[A-Z0-9]{6})$/.test(r))return;
    if(room!==r)game?.saveCheckpoint?.();
    if(room!==r&&window.FrontierLand?.online){write('world-room',r);++generation;clearTimeout(connectionTimer);connection='جارٍ تبديل الغرفة';draw();location.reload();return}
    if(room===r&&['متصل','جارٍ الاتصال','لعب فردي','جارٍ تبديل الغرفة'].includes(connection))return;
    room=r;write('world-room',r);connect();game?.roomChanged?.();
  }
  function tagFor(label){
    const T=window.THREE,c=document.createElement('canvas');c.width=384;c.height=80;
    const ctx=c.getContext('2d');ctx.fillStyle='rgba(15,28,34,.84)';ctx.fillRect(2,2,380,76);
    ctx.strokeStyle='#a6d5c4';ctx.lineWidth=3;ctx.strokeRect(3,3,378,74);
    ctx.fillStyle='#fff';ctx.font='bold 29px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,192,40,360);
    const tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));
    tag.scale.set(2.8,.58,1);return tag;
  }
  let strike=null;
  function punch(seq){
    if(!game||ride||!channel||connection!=='متصل')return false;
    const me=game.snapshot(),now=performance.now();let victim='',best=2.16;
    for(const [key,p] of peers){
      const t=p.target;if(!t||!t.damageable||t.vehicle||t.ride||now-p.last>550)continue;
      const d=Math.hypot(t.x-me.x,t.z-me.z);
      if(d<best&&game.combat.reach(me,t,2.15)){best=d;victim=key}
    }
    strike={seq,victim,until:now+310};lastSend=0;
    return !!victim;
  }
  function receive(v){
    if(!game||!v||v.id===id||typeof v.id!=='string'||v.id.length>80)return;
    if(![v.x,v.y,v.z,v.yaw].every(Number.isFinite)||v.x< -1280||v.x>(window.PrehistoricIsland?.MAXX??1280)+48||Math.abs(v.z)>1280||Math.abs(v.y)>(v.vehicle==='a321neo'?1210:160))return;
    const marine=v.vessel==null?null:window.FrontierShip?.decodeNetwork?.(v.vessel);
    if(v.vessel!=null&&(!marine||!game.validateVessel?.(marine,v.x,v.z,v.yaw)))return;
    const remoteY=marine?marine.y:v.y;
    let p=peers.get(v.id);
    if(!p){
      if(peers.size>=maxVisible)return;
      const T=window.THREE,root=new T.Group();game.scene.add(root);
      p={root,body:null,tag:null,version:0,last:0};peers.set(v.id,p);
      root.position.set(v.x,remoteY,v.z);root.rotation.y=v.yaw;
      count=Math.max(count,peers.size+1);
    }
    const character=game.characters.includes(v.character)?v.character:game.characters[0];
    const kind=marine?'sea-'+marine.kind:game.vehicleIds.includes(v.vehicle)?v.vehicle:'';
    const riding=!marine&&typeof v.ride==='string'&&v.ride!==v.id&&v.ride.length<=80&&game.vehicleIds.includes(v.rideModel)&&v.rideModel!=='a321neo'?v.ride:'';
    const rideModel=riding?v.rideModel:'';
    const hp=Number.isInteger(v.hp)&&v.hp>=0&&v.hp<=100?v.hp:100;
    const label=(typeof v.name==='string'?v.name.slice(0,20):'لاعب')+' · ♥ '+hp;
    if(label!==p.label){
      if(p.tag){p.root.remove(p.tag);p.tag.material.map.dispose();p.tag.material.dispose()}
      p.tag=tagFor(label);p.root.add(p.tag);p.label=label;
    }
    const paint=['sand','ocean','forest','ruby','pearl'].includes(v.paint)?v.paint:'sand';
    const garage=v.garage&&window.FrontierVehicleGarage?.ids.includes(kind)?window.FrontierVehicleGarage.sanitize(v.garage,kind):null;
    const skin=window.FrontierWardrobe.unpack(character,v.outfit,v.look);
    // Changes to gear only toggle existing layers, never reload an avatar.
    const kit=Number.isInteger(v.kit)?v.kit&7:0;
    if(kit!==p.kit){
      p.kit=kit;p.body?.setKit?.(kit);p.occupant?.setKit?.(kit);
    }
    const appearance=marine?'vessel:'+marine.kind+':'+character+':'+JSON.stringify(skin):JSON.stringify(skin)+':'+(riding?'ride:'+rideModel+':'+character:kind?'drive:'+kind+':'+paint+':'+JSON.stringify(garage)+':'+character:'walk:'+character);
    if(appearance!==p.appearance){
      p.appearance=appearance;const version=++p.version;
      if(p.body){p.body.releaseActor?.();p.root.remove(p.body);p.body=null}
      if(p.occupant){p.occupant.releaseActor?.();p.root.remove(p.occupant);p.occupant=null}
      Promise.resolve(riding?game.seatedAvatar(character,rideModel,1,skin):marine?game.vesselModel?.(marine.kind,character,skin):kind?game.vehicle(kind,paint,garage):game.avatar(character,skin)).then(async body=>{
        if(peers.get(v.id)!==p||version!==p.version){body?.releaseActor?.();return}
        if(!body){p.appearance=null;return}
        body.setKit?.(p.kit);p.body=body;p.root.add(body);
        if(kind&&!marine&&!riding&&kind!=='a321neo'){
          const occupant=await game.seatedAvatar(character,kind,0,skin);
          if(peers.get(v.id)!==p||version!==p.version){occupant?.releaseActor?.();return}
          occupant.setKit?.(p.kit);p.occupant=occupant;p.root.add(occupant);
        }
      }).catch(()=>{if(version===p.version)p.appearance=null});
    }
    p.tag.position.set(kind ? .8 : riding ? -.8 : 0,marine?marine.kind==='ship'?6.2:2.65:kind==='a321neo'?13.3:kind||riding?2.35:2.08,0);
    const vehicleRef=marine?marine.ref:kind&&typeof v.vehicleRef==='string'&&v.vehicleRef.length<=100?v.vehicleRef:'';
    p.root.visible=hp>0;
    const now=performance.now(),prior=p.target,elapsed=now-p.last;
    if(kind&&!marine&&kind!=='a321neo'&&prior?.vehicle===kind&&prior.vehicleRef===vehicleRef&&elapsed>30&&elapsed<500){
      const speed=Math.hypot(v.x-prior.x,v.z-prior.z)*1000/elapsed;
      if(speed<55)game.combat.car(p,v.x,v.y,v.z,v.yaw,speed,kind==='gmc');
    }
    if(prior&&!kind&&!riding&&hp>0&&Number.isSafeInteger(v.punch)&&v.punch>(p.seq||0)){
      p.seq=v.punch;
      if(now-(p.swingAt??-Infinity)>=530&&elapsed<700){
        p.swingAt=now;
        if(v.victim===id&&!ride&&game.combat.reach(v,game.snapshot(),2.55))game.combat.damage(20,'لكمة');
      }
    }
    p.ownerName=typeof v.name==='string'?v.name.slice(0,20):'لاعب';
    const pace=Number.isFinite(v.pace)?Math.max(0,Math.min(12,v.pace)):1.95;
    const scarfPose=['both','R','L'].includes(v.scarfPose?.hand)&&Number.isFinite(v.scarfPose.phase)?
     {hand:v.scarfPose.hand,phase:Math.max(0,Math.min(1,v.scarfPose.phase))}:null;
    p.target={hp,hunt:v.hunt,scarfPose,upper:['wave','salute','stretch','yawn','scarf'].includes(v.upper)?v.upper:'',gesture:typeof v.gesture==='string'?v.gesture.slice(0,12):'',
      partner:typeof v.partner==='string'?v.partner.slice(0,80):'',invite:['shake','carry','hug'].includes(v.invite)?v.invite:'',
      cabin:!kind&&!riding&&v.cabin==='gate-a1'?'gate-a1':'',damageable:!marine&&v.damageable===true&&hp>0,x:v.x,y:remoteY,z:v.z,yaw:v.yaw,moving:!!v.moving,pace,swim:!kind&&!riding&&Number.isFinite(v.swim)&&v.swim>=0?Math.min(100,v.swim):null,vehicle:kind,vehicleRef,vessel:marine,flightPitch:marine?marine.pitch:kind==='a321neo'&&Number.isFinite(v.flightPitch)?Math.max(-.4,Math.min(.4,v.flightPitch)):0,flightBank:marine?marine.bank:kind==='a321neo'&&Number.isFinite(v.flightBank)?Math.max(-.55,Math.min(.55,v.flightBank)):0,flightGear:v.flightGear!==false,ride:riding,rideModel};p.last=performance.now();
  }
  function nearestDriver(){
    if(!game||ride||!game.canRide())return null;
    const me=game.snapshot();let best=null,dist=5.5;
    for(const [key,p] of peers){
      if(!p.target?.vehicle||p.target.vessel||p.target.vehicle==='trail-bike'||p.target.vehicle==='a321neo'||p.target.ride||!p.body)continue;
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
    if(window.FrontierLand?.solo){connection='لعب فردي';draw();return}
    clearTimeout(connectionTimer);
    const g=++generation,old=channel;channel=null;clear();connection='جارٍ الاتصال';lastSend=0;draw();
    connectionTimer=setTimeout(()=>{if(g===generation&&connection==='جارٍ الاتصال'){connection='الاتصال منقطع';draw()}},15000);
    if(old&&client){try{await client.removeChannel(old)}catch{}}
    if(g!==generation)return;
    if(closed)return;
    if(!window.supabase?.createClient){clearTimeout(connectionTimer);connection='خدمة الاتصال غير متاحة';draw();return}
    try{
      client??=window.supabase.createClient('https://qyzmlwtvzzgooccqxglq.supabase.co','sb_publishable_Mcev7qFw9oLWgKO7GBT8Kg_nHvaQ3ES');
      const ch=client.channel('youef-world-v2-'+room,{config:{presence:{key:id}}});channel=ch;
      ch.on('broadcast',{event:'move'},m=>{if(g===generation)receive(m.payload)});
      ch.on('broadcast',{event:'shot'},({payload:v})=>{
        if(g!==generation||!v||!Number.isInteger(v.weapon))return;
        const gun=window.fieldWeapons[v.weapon],peer=peers.get(v.id),p=peer?.target;
        const now=performance.now();
        if(!gun||!p||p.vehicle||p.ride||now-peer.last>1500||now-(peer.lastShot||-Infinity)<gun.delay*.8)return;
        if(![v.x,v.y,v.z].every(Number.isFinite)||Math.hypot(v.x-p.x,v.z-p.z)>gun.range+10)return;
        peer.lastShot=now;
        if(v.beast&&p.damageable)window.islandHunt?.remoteShot(v.id,v.beast,v,gun);
        window.arsenal?.trace(p,new THREE.Vector3(v.x,v.y,v.z));
        const me=game.snapshot();
        if(v.victim===id&&!ride&&me.damageable&&Math.hypot(me.x-v.x,me.y+1.1-v.y,me.z-v.z)<2.2&&
           game.combat.reach({...p,yaw:Math.atan2(v.x-p.x,v.z-p.z)},me,gun.range+1)&&game.combat.damage(gun.damage,gun.name))window.patrol?.received(p);
      });
      // A distinct, cosmetic-only event. No combat, HP, damage or patrol callbacks.
      ch.on('broadcast',{event:'snowplay'},({payload:v})=>{
        if(g!==generation||!v||v.id===id||typeof v.id!=='string')return;
        const peer=peers.get(v.id),p=peer?.target,now=performance.now();
        if(!p||now-peer.last>1500||!window.FrontierSnowPlay?.validPacket(v,p))return;
        if(v.seq<=(peer.snowSeq||0))return;
        const interval=v.kind==='build'?window.FrontierSnowPlay.BUILD_MS:window.FrontierSnowPlay.THROW_MS;
        const at=v.kind==='build'?'snowBuildAt':'snowThrowAt';if(now-(peer[at]??-Infinity)<interval*.7)return;
        if(v.kind==='throw'&&v.victim&&v.victim!==id&&!peers.has(v.victim))return;
        peer.snowSeq=v.seq;peer[at]=now;window.snowPlay?.receive(v,v.id);
      });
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
        if(state==='SUBSCRIBED'){
          clearTimeout(connectionTimer);connection='متصل';draw();
          try{await ch.track({id})}catch{}
        }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(state)){
          clearTimeout(connectionTimer);connection='الاتصال منقطع';clear();draw();
        }
      });
    }catch{if(g===generation){clearTimeout(connectionTimer);connection='تعذر الاتصال';draw()}}
  }
  function step(now){
    if(!game)return;
    const dt=Math.min(.1,Math.max(0,(now-(lastTick||now))/1000));lastTick=now;
    const blend=1-Math.exp(-12*dt);
    for(const [k,p] of peers){
      if(now-p.last>15000){remove(k);continue}
      if(!p.target)continue;
      const t=p.target,r=p.root,oldX=r.position.x,oldZ=r.position.z,oldHeading=r.rotation.y;
      if(Math.hypot(r.position.x-t.x,r.position.y-t.y,r.position.z-t.z)>25)r.position.set(t.x,t.y,t.z);
      else {r.position.x+=(t.x-r.position.x)*blend;r.position.y+=(t.y-r.position.y)*blend;r.position.z+=(t.z-r.position.z)*blend}
      r.rotation.order='YXZ';r.rotation.y+=Math.atan2(Math.sin(t.yaw-r.rotation.y),Math.cos(t.yaw-r.rotation.y))*blend;
      r.rotation.x+=(t.flightPitch-r.rotation.x)*blend;r.rotation.z+=(t.flightBank-r.rotation.z)*blend;
      if(t.vehicle&&!t.vessel&&t.vehicle!=='a321neo'&&p.body)window.FrontierWheelMotion?.motion(p.body,r.position.x-oldX,r.position.z-oldZ,oldHeading,r.rotation.y,dt);
      if(t.vessel)p.body?.remoteVesselVisual?.(t.vessel,dt);
      if(t.vehicle==='a321neo'){const gear=p.body?.getObjectByName('landing-gear');if(gear)gear.visible=t.flightGear}
      if(p.body?.worldAnimate)p.body.worldAnimate(now/1000,t.moving,now-(p.swingAt??-Infinity),p.seq,t.swim,t.pace,t.gesture,t.upper,t.scarfPose);
      if(!t.vehicle&&!t.ride&&t.swim==null&&t.hp>0&&!t.gesture&&!t.upper&&p.body?.snowPose)window.snowPlay?.peerPose(k,p.body.snowPose);
    }
    const local=game.snapshot(),remoteVehicles=new Map(),remoteVessels=new Map(),vesselOwners=new Map();
    for(const [key,p] of peers){const v=p.target?.vessel;if(!v||p.target.hp<=0)continue;const owner=vesselOwners.get(v.ref);if(!owner||key<owner)vesselOwners.set(v.ref,key)}
    // Both bodies have now been animated at their interpolated locations.
    // Match wrists to the partner's actual torso/knees for observers too.
    for(const [key,p] of peers){
      const t=p.target;if(t?.gesture!=='carry'||!t.partner||!p.body)continue;
      const other=peers.get(t.partner),victim=t.partner===id?game.carryRig?.():other?.body;
      const target=t.partner===id?local:other?.target;
      if(victim&&target?.gesture==='carried'&&target.partner===key)
        window.motionCarrySupport?.(p.body,victim,p.root.rotation.y,1);
    }
    for(const [key,p] of peers){
      const ref=p.target?.vehicleRef;
      p.root.visible=true;
      if(p.target?.vessel){const v=p.target.vessel;
        // Presentation only: never force a locally driven boat to surrender at sea.
        if(p.target.hp<=0||local.vessel?.ref===v.ref||vesselOwners.get(v.ref)!==key){p.root.visible=false;continue}
        if(p.body)remoteVessels.set(v.ref,p.root);continue;
      }
      if(!ref||!p.target.vehicle)continue;
      if(local.vehicleRef===ref){
        if(key<id)game.yieldVehicle();
        else {p.root.visible=false;continue}
      }
      remoteVehicles.set(ref,p.root);
    }
    game.syncVehicles(remoteVehicles);game.syncVessels?.(remoteVessels);
    // Passengers follow the same interpolated vehicle as the driver.
    for(const p of peers.values()){
      const driver=p.target?.ride&&peers.get(p.target.ride);
      if(driver?.target?.vehicle&&!driver.target.vessel){p.root.position.copy(driver.root.position);p.root.quaternion.copy(driver.root.quaternion)}
    }
    if(ride){
      const driver=peers.get(ride.driver);
      const lost=!driver?.target?.vehicle||!!driver.target.vessel||driver.target.vehicle!==ride.model;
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
      if(v&&[v.x,v.y,v.z,v.yaw].every(Number.isFinite))channel.send({type:'broadcast',event:'move',payload:{...v,hunt:window.islandHunt?.packet(),id,name,punch:strike&&now<strike.until?strike.seq:0,victim:strike&&now<strike.until?strike.victim:'',ride:ride?.driver||'',rideModel:ride?.model||''}}).catch(()=>{});
    }
    if(now-lastStatus>2500){lastStatus=now;draw()}
  }
  function start(){
    if(window.FrontierLand?.solo){connection='لعب فردي';draw();return}
    if(!closed)connect();
  }

  /* Main lobby: a clean pre-game layer over the existing 3D world. */
  let lobby=null;
  function buildLobby(){
    if(lobby)return;
    lobby=window.createFrontierLobby({name:()=>name,room:()=>room,connection:()=>connection,
     switchRoom,quality:()=>game?.quality,player:()=>game,play:()=>game?.setLobby(false),pause:()=>game?.setLobby(true),saveName:n=>{name=n.trim().slice(0,20)||defaultName;write('world-player-name',name)}});
  }
  window.addEventListener('pagehide',()=>{closed=true;++generation;clearTimeout(connectionTimer);clear();if(channel&&client)client.removeChannel(channel)});
  window.addEventListener('pageshow',e=>{if(e.persisted){closed=false;start()}});
  draw();start();
  function shot(weapon,victim,{x,y,z},beast){
    channel?.send({type:'broadcast',event:'shot',payload:{id,weapon,victim,x,y,z,beast}}).catch(()=>{});
  }
  function snowEvent(v){
    if(!channel||connection!=='متصل'||ride)return false;
    channel.send({type:'broadcast',event:'snowplay',payload:{...v,id}}).catch(()=>{});
    return true;
  }
  return {id,room:()=>room,shot,snowEvent,targets:()=>peers.entries(),bindGame:g=>{game=g;panel.replaceChildren();draw();buildLobby();window.finishGameLoading?.()},step,punch,tryEnter,exitRide,isRiding:()=>!!ride};

};
