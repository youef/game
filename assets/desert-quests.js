// Desert exploration, gathering, market and missions.
window.createDesertQuests=function(api){
  const {THREE,scene,S,PS,CITY,HALF,hAt,isW,roadDist,nearSite,OB,rnd,msg,POI}=api;
  const prices={truffle:45,lizard:80},capacity=40;
  const fresh=()=>({truffles:0,lizards:0,sold:0,driven:0,visits:0,earned:0,mission:0,base:0,cool:{}});
  let state=fresh();
  try{state={...state,...JSON.parse(localStorage.getItem('desert-quests-v1')||'{}')}}catch{}
  function save(){try{localStorage.setItem('desert-quests-v1',JSON.stringify(state))}catch{}}
  const total=()=>state.truffles+state.lizards;
  const missions=[
    {name:'حصاد الوسم',text:'اجمع 3 حبات فقع',stat:'foundTruffles',goal:3,reward:100},
    {name:'صائد الضبان',text:'أمسك ضبّين في البر',stat:'caughtLizards',goal:2,reward:160},
    {name:'أول بيعة',text:'بع محصولاً في سوق البر',stat:'sold',goal:1,reward:100},
    {name:'رحلة البر',text:'قد السيارة لمسافة 500 متر',stat:'driven',goal:500,reward:220},
    {name:'زيارة السوق',text:'ارجع إلى سوق البر وتفاعل معه',stat:'visits',goal:1,reward:120}
  ];
  state.foundTruffles??=0;state.caughtLizards??=0;state.cool??={};
  const mat=(color,opts={})=>new THREE.MeshStandardMaterial({color,roughness:.9,...opts});
  const soil=mat(0x977650),crack=mat(0x705436),sand=mat(0xc5a67b);
  const skin=mat(0x897b52),scaleMat=mat(0x675a3c),belly=mat(0xb6a47a),eye=mat(0x24241d);
  const truffleMat=mat(0x8a6849),cutMat=mat(0xd2ae7c);
  const sphere=new THREE.SphereGeometry(1,9,6),boxGeo=new THREE.BoxGeometry(1,1,1);
  function mesh(parent,geo,m,x,y,z,sx=1,sy=1,sz=1){
    const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
  }
  function box(p,m,x,y,z,w,h,d){return mesh(p,boxGeo,m,x,y,z,w,h,d)}
  function valid(x,z,r){
    if(Math.abs(x)>HALF-18||Math.abs(z)>HALF-18||isW(x,z)||roadDist(x,z)<r+9||nearSite(x,z,r+2))return false;
    if(Math.hypot(x-CITY.x,z-CITY.z)<180+r)return false;
    return !OB.some(p=>Math.hypot(x-p[0],z-p[1])<r+p[2]+1);
  }
  const group=new THREE.Group();scene.add(group);
  const nodes=[],occupied=[];
  function site(i,kind){
    for(let n=0;n<120;n++){
      const a=rnd(i,n,3101)*Math.PI*2;
      const d=(i<9?30:85)+rnd(i,n,3102)*(i<9?105:370);
      const x=PS[0]+Math.cos(a)*d,z=PS[1]+Math.sin(a)*d;
      if(!valid(x,z,2)||occupied.some(p=>Math.hypot(x-p.x,z-p.z)<9))continue;
      occupied.push({x,z});return {x,z};
    }
    return null;
  }
  function makePatch(x,z,i){
    const p=new THREE.Group();p.position.set(x,hAt(x,z)-.025,z);group.add(p);
    mesh(p,sphere,soil,0,.015,0,.72,.075,.59);
    for(let k=0;k<5;k++){
      const a=k*Math.PI*2/5+i;
      const line=box(p,crack,Math.cos(a)*.48,.077,Math.sin(a)*.39,.32,.012,.025);
      line.rotation.y=-a;
    }
    for(let k=0;k<4;k++){
      const a=k*1.57+i;
      mesh(p,sphere,sand,Math.cos(a)*.72,.035,Math.sin(a)*.58,.09,.045,.07);
    }
    return p;
  }
  function makeLizard(x,z){
    const p=new THREE.Group();p.position.set(x,hAt(x,z),z);group.add(p);
    mesh(p,sphere,skin,0,.22,0,.23,.16,.43);
    mesh(p,sphere,belly,0,.15,.02,.18,.09,.36);
    mesh(p,sphere,skin,0,.24,.39,.17,.13,.22);
    for(const s of [-1,1]){
      mesh(p,sphere,eye,s*.13,.29,.48,.046,.045,.045);
      for(const z0 of [-.23,.23]){
        const leg=mesh(p,sphere,skin,s*.25,.13,z0,.18,.08,.10);leg.rotation.y=s*.45;
        mesh(p,sphere,scaleMat,s*.38,.06,z0+.05,.10,.045,.09);
      }
    }
    const tail=new THREE.Group();tail.position.set(0,.18,-.33);p.add(tail);
    for(let k=0;k<5;k++){
      const r=.13-k*.022;
      mesh(tail,sphere,k%2?scaleMat:skin,Math.sin(k*.6)*.025,-k*.018,-k*.12,r,r*.75,.18);
    }
    for(let k=0;k<5;k++){
      const z0=.24-k*.12;
      mesh(p,sphere,scaleMat,0,.36-Math.abs(z0)*.12,z0,.055,.035,.075);
    }
    p.userData.tail=tail;return p;
  }
  for(let i=0;i<54;i++){
    const kind=i<32?'truffle':'lizard',pos=site(i,kind);if(!pos)continue;
    const id=kind+'-'+i,obj=kind==='truffle'?makePatch(pos.x,pos.z,i):makeLizard(pos.x,pos.z);
    nodes.push({...pos,id,kind,obj,homeX:pos.x,homeZ:pos.z,angle:rnd(i,1,3103)*6.28});
  }
  // A market stall beside the starting area.
  let market=null;
  for(let r=12;r<45&&!market;r+=3)for(let k=0;k<16;k++){
    const a=k*Math.PI/8,x=PS[0]+Math.cos(a)*r,z=PS[1]+Math.sin(a)*r;
    if(valid(x,z,3)&&!occupied.some(p=>Math.hypot(x-p.x,z-p.z)<6)){market={x,z};break}
  }
  market??={x:PS[0]-18,z:PS[1]};
  const stall=new THREE.Group();stall.position.set(market.x,hAt(market.x,market.z),market.z);group.add(stall);
  const wood=mat(0x805639),cloth=mat(0xc9a46b),metal=mat(0x58605b);
  box(stall,wood,0,.43,0,3.4,.86,1.5);
  for(const x of [-1.6,1.6])for(const z of [-.65,.65])box(stall,wood,x,1.45,z,.12,2.9,.12);
  box(stall,cloth,0,2.85,0,3.9,.18,2.1);
  for(let k=0;k<8;k++)mesh(stall,sphere,truffleMat,-1.25+(k%4)*.42,.96,(k<4?-.3:.25),.19,.14,.18);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#25483c';ctx.fillRect(0,0,512,160);
  ctx.strokeStyle='#d8bb7a';ctx.lineWidth=8;ctx.strokeRect(5,5,502,150);
  ctx.direction='rtl';ctx.textAlign='center';ctx.font='bold 64px sans-serif';ctx.fillStyle='#fff0cb';ctx.fillText('سوق البر',256,102);
  const tex=new THREE.CanvasTexture(canvas);tex.encoding=THREE.sRGBEncoding;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.9,.9),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
  sign.position.set(0,2.28,.78);stall.add(sign);
  OB.push([market.x,market.z,1.65]);POI.push(['سوق البر',market.x+3,market.z]);
  const marker=new THREE.Mesh(new THREE.TorusGeometry(1.2,.07,8,32),
    new THREE.MeshBasicMaterial({color:0xf3d27b,transparent:true,opacity:.9,depthWrite:false}));
  marker.rotation.x=Math.PI/2;scene.add(marker);
  const panel=document.createElement('div');
  panel.style.cssText='position:fixed;top:72px;left:12px;z-index:4;direction:rtl;background:#22362eea;color:#fff4d8;border:1px solid #b79b61;border-radius:12px;padding:9px 12px;font:600 13px system-ui;max-width:230px;pointer-events:none';
  document.body.append(panel);
  const button=document.createElement('button');
  button.style.cssText='display:none;position:fixed;bottom:calc(240px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:7;background:#456a43;color:white;border:1px solid #d8bd80;border-radius:14px;padding:12px 20px;font:bold 15px system-ui;touch-action:manipulation';
  document.body.append(button);
  let nearby=null,target=null,lastPos=null,scan=0,lastSave=0,tracked=true;
  const distance=p=>Math.hypot(S.x-p.x,S.z-p.z);
  function mission(){return missions[Math.min(state.mission,missions.length-1)]}
  function progress(m){return Math.max(0,(state[m.stat]||0)-state.base)}
  function advance(){
    if(state.mission>=missions.length)return;
    const m=mission();if(progress(m)<m.goal)return;
    api.earn(m.reward);state.earned+=m.reward;state.mission++;
    const next=missions[state.mission];state.base=next?(state[next.stat]||0):0;
    save();msg('اكتملت مهمة '+m.name+' · +'+m.reward+' ريال');
    if(api.menuOpen())api.refreshMenu();
  }
  function available(n){return !state.cool[n.id]||state.cool[n.id]<=Date.now()}
  function use(){
    if(!nearby||S.car||S.paused||api.menuOpen()||api.aboard())return;
    if(nearby===market){
      state.visits++;
      const value=state.truffles*prices.truffle+state.lizards*prices.lizard;
      if(value){
        state.sold+=total();state.truffles=0;state.lizards=0;api.earn(value);state.earned+=value;
        msg('تم بيع المحصول · +'+value+' ريال');
      }else msg('سوق البر · لا توجد بضائع للبيع');
      save();advance();return;
    }
    if(total()>=capacity){msg('الحقيبة ممتلئة · بع المحصول في سوق البر');return}
    const n=nearby;if(!available(n))return;
    if(n.kind==='truffle'){state.truffles++;state.foundTruffles++;msg('جمعت حبة فقع')}
    else{state.lizards++;state.caughtLizards++;msg('أمسكت ضباً')}
    state.cool[n.id]=Date.now()+180000;n.obj.visible=false;nearby=null;save();advance();
  }
  button.onclick=use;
  addEventListener('keydown',e=>{if(e.code==='KeyH'&&!e.repeat)use()});
  function step(dt,tm){
    multiplayerStep(dt);
    if(S.paused)return;
    if(S.car){
      if(lastPos){const d=Math.hypot(S.x-lastPos.x,S.z-lastPos.z);if(d<5)state.driven+=d}
      lastPos={x:S.x,z:S.z};
    }else lastPos=null;
    for(const n of nodes){
      const d=distance(n),active=available(n);
      n.obj.visible=active&&d<155;
      if(!active||d>80||n.kind!=='lizard')continue;
      if(d<9&&!S.car){
        const a=Math.atan2(n.x-S.x,n.z-S.z),speed=1.15*dt;
        const x=n.x+Math.sin(a)*speed,z=n.z+Math.cos(a)*speed;
        if(Math.hypot(x-n.homeX,z-n.homeZ)<12&&!isW(x,z)&&roadDist(x,z)>4){
          n.x=x;n.z=z;n.angle=a;
        }
      }else{
        n.angle+=Math.sin(tm*.8+n.homeX)*dt*.35;
      }
      n.obj.position.set(n.x,hAt(n.x,n.z)+.015,n.z);n.obj.rotation.y=n.angle;
      n.obj.userData.tail.rotation.y=Math.sin(tm*7+n.homeZ)*.22;
    }
    scan+=dt;lastSave+=dt;
    if(scan<.2)return;scan=0;advance();
    nearby=null;let best=3.3;
    if(!S.car&&!api.aboard()&&!api.menuOpen()){
      if(distance(market)<4){nearby=market;best=4}
      for(const n of nodes)if(available(n)&&distance(n)<best){nearby=n;best=distance(n)}
    }
    button.style.display=nearby?'block':'none';
    button.textContent=nearby===market?'زيارة السوق وبيع المحصول [H]':nearby?.kind==='truffle'?'استخراج الفقع [H]':'إمساك الضب [H]';
    target=null;
    const m=mission();
    if(state.mission>=missions.length||m.stat==='sold'||m.stat==='visits')target=market;
    else if(m.stat==='foundTruffles'||m.stat==='caughtLizards'){
      const kind=m.stat==='foundTruffles'?'truffle':'lizard';
      let d=Infinity;for(const n of nodes){const q=distance(n);if(n.kind===kind&&available(n)&&q<d){d=q;target=n}}
    }
    const show=tracked&&!!target&&!api.menuOpen();
    marker.visible=show;
    if(show){marker.position.set(target.x,hAt(target.x,target.z)+.12,target.z);marker.scale.setScalar(target===market?2.4:1)}
    const bal=api.balance();
    panel.innerHTML='';
    const heading=document.createElement('div');heading.textContent='💰 '+bal+' ريال  |  🎒 '+total()+'/'+capacity;panel.append(heading);
    const line=document.createElement('div');
    line.textContent=state.mission>=missions.length?'أكملت جميع المهام':m.name+' · '+Math.min(m.goal,Math.floor(progress(m)))+'/'+m.goal;
    panel.append(line);
    if(show){const d=document.createElement('div');d.textContent='الهدف '+Math.round(distance(target))+' م';panel.append(d)}
    if(lastSave>5){save();lastSave=0}
  }
  function render(tab,body){
    if(tab!=='quests')return false;
    const title=document.createElement('div');title.className='menu-section-title';title.textContent='مهام البر والرزق';body.append(title);
    const info=document.createElement('p');info.className='menu-hint';
    info.textContent='الرصيد '+api.balance()+' ريال · الفقع '+state.truffles+' · الضبان '+state.lizards+' · سعة الحقيبة '+capacity;
    body.append(info);
    const list=document.createElement('div');list.className='menu-grid';
    missions.forEach((m,i)=>{
      const done=i<state.mission,active=i===state.mission;
      list.append(api.menuCard(m.name,(done?'مكتملة':active?'جارية · '+Math.min(m.goal,Math.floor(progress(m)))+'/'+m.goal:'مقفلة')+' · '+m.reward+' ريال','target',()=>{
        if(active){tracked=!tracked;api.refreshMenu()}else if(!done)msg('أكمل المهام السابقة أولاً');
      },active));
    });
    list.append(api.menuCard('تتبع الهدف',tracked?'التتبع ظاهر':'التتبع مخفي','map',()=>{tracked=!tracked;api.refreshMenu()},tracked));
    body.append(list);
    const hint=document.createElement('p');hint.className='menu-hint';
    hint.textContent='اقترب واضغط H للتفاعل. أسعار السوق 45 ريالاً للفقع و80 ريالاً للضب. يتجدد الجمع بعد 3 دقائق.';
    body.append(hint);return true;
  }

  // Lightweight online multiplayer: anonymous presence + position broadcasts.
  const MP_URL='https://qyzmlwtvzzgooccqxglq.supabase.co';
  const MP_KEY='sb_publishable_Mcev7qFw9oLWgKO7GBT8Kg_nHvaQ3ES';
  const mpId=(()=>{
    try{
      let id=sessionStorage.getItem('desert-mp-id');
      if(!id){id=window.crypto&&crypto.randomUUID?crypto.randomUUID():'p'+Math.random().toString(36).slice(2)+Date.now().toString(36);sessionStorage.setItem('desert-mp-id',id)}
      return id;
    }catch{return 'p'+Math.random().toString(36).slice(2)+Date.now().toString(36)}
  })();
  const mpNick='ضيف '+String(100+Math.floor(Math.random()*900));
  const mpPlayers=new Map();
  let mpChannel=null,mpConnected=false,mpStatus='جارٍ الاتصال',mpSendClock=0,mpUiClock=0;
  const mpPanel=document.createElement('div');
  mpPanel.style.cssText='position:fixed;top:12px;right:12px;z-index:8;direction:rtl;background:#173c3be8;color:#fff;border:1px solid #78c9b7;border-radius:12px;padding:7px 11px;font:600 12px system-ui;pointer-events:none';
  mpPanel.textContent='🌐 جارٍ الاتصال باللاعبين…';document.body.append(mpPanel);
  function mpAvatar(id,nickname){
    let p=mpPlayers.get(id);if(p)return p;
    if(mpPlayers.size>=24)return null;
    let hash=0;for(let i=0;i<id.length;i++)hash=(hash*31+id.charCodeAt(i))|0;
    const color=new THREE.Color().setHSL((Math.abs(hash)%360)/360,.55,.52);
    const g=new THREE.Group();
    const body=new THREE.Mesh(new THREE.CylinderGeometry(.25,.31,.82,7),new THREE.MeshStandardMaterial({color,roughness:.9}));
    body.position.y=1.03;g.add(body);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.23,8,6),new THREE.MeshStandardMaterial({color:0xd5aa83,roughness:.95}));
    head.position.y=1.62;g.add(head);
    const limbMat=new THREE.MeshStandardMaterial({color:0x34434a,roughness:.95});
    for(const side of [-1,1]){
      const arm=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.58,6),limbMat);
      arm.position.set(side*.34,1.06,0);arm.rotation.z=side*-.18;g.add(arm);
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(.09,.11,.58,6),limbMat);
      leg.position.set(side*.13,.36,0);g.add(leg);
    }
    const cv=document.createElement('canvas');cv.width=256;cv.height=64;
    const cx=cv.getContext('2d');cx.fillStyle='rgba(12,35,35,.82)';cx.fillRect(4,4,248,56);
    cx.direction='rtl';cx.textAlign='center';cx.textBaseline='middle';cx.font='bold 30px system-ui';cx.fillStyle='#fff';cx.fillText(String(nickname||'لاعب').slice(0,16),128,33);
    const label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));
    label.position.y=2.28;label.scale.set(2.7,.68,1);g.add(label);
    scene.add(g);p={id,g,target:{x:S.x,y:S.y,z:S.z,yaw:0},nickname:nickname||'لاعب',last:Date.now()};mpPlayers.set(id,p);return p;
  }
  function mpRemoveMissing(){
    if(!mpChannel)return;
    const state=mpChannel.presenceState(),online=new Set();
    Object.values(state).forEach(list=>(list||[]).forEach(v=>{
      if(!v||!v.id||v.id===mpId)return;
      online.add(v.id);mpAvatar(v.id,v.nickname);
    }));
    for(const [id,p] of mpPlayers){if(!online.has(id)){scene.remove(p.g);p.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m.map)m.map.dispose();m.dispose()})}});mpPlayers.delete(id)}}
  }
  function mpConnect(){
    const old=document.querySelector('script[data-desert-mp]');
    const start=()=>{
      if(!window.supabase||!window.supabase.createClient){mpStatus='الاتصال غير متاح';return}
      try{
        const client=window.supabase.createClient(MP_URL,MP_KEY,{realtime:{params:{eventsPerSecond:20}}});
        mpChannel=client.channel('family-world',{config:{broadcast:{self:false},presence:{key:mpId}}});
        mpChannel.on('broadcast',{event:'player_state'},({payload})=>{
          if(!payload||payload.id===mpId||typeof payload.id!=='string'||!Number.isFinite(payload.x)||!Number.isFinite(payload.y)||!Number.isFinite(payload.z)||!Number.isFinite(payload.yaw))return;
          if(Math.abs(payload.x)>HALF+100||Math.abs(payload.z)>HALF+100)return;
          const p=mpAvatar(payload.id,payload.nickname);if(!p)return;
          p.nickname=String(payload.nickname||'لاعب').slice(0,16);
          p.target={x:payload.x,y:payload.y,z:payload.z,yaw:payload.yaw};p.last=Date.now();
        });
        mpChannel.on('presence',{event:'sync'},mpRemoveMissing);
        mpChannel.subscribe(async status=>{
          if(status==='SUBSCRIBED'){
            mpConnected=true;mpStatus='متصل';
            try{await mpChannel.track({id:mpId,nickname:mpNick});mpRemoveMissing()}catch(e){mpConnected=false;mpStatus='تعذر دخول العالم'}
          }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED'){mpConnected=false;mpStatus='الاتصال انقطع'}
        });
      }catch(e){mpStatus='تعذر الاتصال'}
    };
    if(window.supabase){start();return}
    if(old){old.addEventListener('load',start,{once:true});return}
    const script=document.createElement('script');script.dataset.desertMp='1';
    script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
    script.async=true;script.onload=start;script.onerror=()=>{mpStatus='تعذر تحميل الاتصال'};document.head.append(script);
  }
  mpConnect();
  function multiplayerStep(dt){
    for(const p of mpPlayers.values()){
      const k=Math.min(1,dt*12);
      p.g.position.x+=(p.target.x-p.g.position.x)*k;
      p.g.position.z+=(p.target.z-p.g.position.z)*k;
      p.g.position.y+=(p.target.y-p.g.position.y)*k;
      p.g.rotation.y=p.target.yaw;
    }
    mpUiClock+=dt;
    if(mpUiClock>=.7){mpUiClock=0;mpPanel.textContent='🌐 '+mpStatus+' · '+(mpPlayers.size+1)+' لاعب'}
    if(!mpChannel||!mpConnected)return;
    mpSendClock+=dt;
    if(mpSendClock>=.12){
      mpSendClock=0;
      if(mpConnected){
        mpChannel.send({type:'broadcast',event:'player_state',payload:{id:mpId,nickname:mpNick,x:S.x,y:S.y,z:S.z,yaw:S.fa||S.yaw}}).catch(()=>{});
      }
    }
  }

  return {step,render};
};
