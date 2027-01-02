// Keep the same scene node through contact, combat, carrying and recovery.
window.createEncounters=function({S,guards,camp,paths,combat,patrol,msg,residents,ground,pose,rig,ready,character,transport,insideHome}){
 const active=new Map(),contacts=new WeakSet(),pick=a=>a[Math.floor(Math.random()*a.length)];
 let reply=null,held=null,time=0,speakAt=0;
 function* people(){
  for(const group of [guards,camp,paths])for(const n of group){
   if(n.g?.visible&&n.g.parent?.visible&&n.k!=='dog'&&(n.role||n.g.userData.motion))yield n;
  }
 }
 const dist=p=>Math.hypot(S.x-p.x,S.z-p.z);
 function collide(){
  if(!ready()||insideHome?.())return;
  for(const n of people()){
   if(n.down)continue;
   const p=n.g.position,d=dist(p);
   if(d>1.1||Math.abs(S.y-p.y)>1.3){contacts.delete(n);continue}
   const radius=n.g.userData.child?.61:.81;
   if(d>=radius)continue;
   const a=d?Math.atan2(S.x-p.x,S.z-p.z):S.fa+Math.PI;
   S.x=p.x+Math.sin(a)*radius;S.z=p.z+Math.cos(a)*radius;
   if(!contacts.has(n)&&time>=speakAt&&!active.has(n)){
    reply=n;contacts.add(n);speakAt=time+2.7;
    const spoken=n.role?pick(['العسكري · فضلاً، حافظ على مسافة آمنة.','العسكري · انتبه أثناء المرور، من فضلك.','العسكري · أفسح الطريق للدورية.']):
     pick(['انتبه لطريقك يا أخوي!','على مهلك، وين مستعجل؟','سلامات! ما شفتني؟','بشويش، الله يهديك.']);
    msg(spoken);const group=n.role?'patrol_officer':'resident',V=window.FrontierVoices;V?.playText(n.role?spoken.slice('العسكري · '.length):spoken,{group,profile:V.actorProfile(group,n)});
    n.g.rotation.y=a;
   }
  }
 }
 function hit(n,damage){
  if(n.down||n.g.userData.child)return;
  reply=null;
  const g=n.g,u=g.userData;
  if(!active.has(n)){
   active.set(n,{home:g.position.clone(),parent:g.parent,yaw:g.rotation.y,sit:u.sit,attack:time+.52,seq:0});
   n.engaged=u.encounter=true;u.sit=false;
  }
  const a=active.get(n);
  n.health=Math.max(0,(n.health??(n.role?100:75))-damage);
  a.until=time+10;a.hurt=time;
  if(n.role)patrol.alert();
  if(n.role&&n.health&&dist(g.position)>4){n.engaged=u.encounter=false;active.delete(n);return}
  if(n.health){
   msg((n.role?'العسكري · توقف فورًا!':'وش فيك تضرب؟!')+'  ♥ '+n.health);const group=n.role?'patrol_officer':'resident',V=window.FrontierVoices;V?.play(n.role?'patrol_officer.stop':'resident.hit_reaction',{profile:V.actorProfile(group,n)});
   return;
  }
  n.down=true;a.until=time+60;a.floor=g.position.clone();
  a.cash=Math.random()<.25?0:1+Math.floor(Math.random()*(n.role?32:18));
  msg('اقترب للتفتيش أو حمل المصاب');
 }
 function punch(){
  if(!ready()||held)return false;
  let best=null,r=2.05;
  const source={x:S.x,y:S.y,z:S.z,yaw:S.fa};
  for(const n of people()){
   if(n.down||n.g.userData.child||!combat.reach(source,n.g.position,r))continue;
   best=n;r=dist(n.g.position);
  }
  if(!best)return false;
  hit(best,25);return true;
 }
 function restore(n,a){
  const g=n.g;
  if(a.transport)transport?.remove(a.transport);
  if(a.parent&&g.parent!==a.parent)a.parent.add(g);
  if(n.role&&g.userData.rotate)g.userData.rotate('Body',0,0,0);
  if(a.basic){g.remove(a.basic);FrontierCrew.release(a.basic)}
  if(g.userData.actor)g.userData.actor.visible=true;
  g.userData.sit=a.sit;g.position.copy(a.home);g.rotation.set(0,a.yaw,0,'XYZ');
  g.userData.carriedPose=0;g.userData.encounter=g.userData.replaced=false;n.health=undefined;n.down=n.engaged=n.changed=false;active.delete(n);
 }
 function nearest(){
  let target=null,r=2.3;
  for(const [n,a] of active)if(n.down&&!a.transport&&dist(a.floor)<r&&combat.reach({...S,yaw:Math.atan2(a.floor.x-S.x,a.floor.z-S.z)},a.floor,r)){
   target=n;r=dist(a.floor);
  }
  return target;
 }
 function drop(){
  const a=active.get(held);
  if(!a){held=null;return}
  a.release={at:time,p:held.g.position.clone(),q:held.g.quaternion.clone()};
  a.floor.set(S.x+Math.sin(S.fa)*1.16,S.y,S.z+Math.cos(S.fa)*1.16);
  a.floor.y=ground(a.floor.x,a.floor.z);a.until=time+60;held=null;
 }
 function cargoPose(n,a,t){
  const u=n.g.userData,rotate=a.rotateBasic||u.rotate;
  if(rotate){
   window.motionPose('carried',rotate,t);
   // Compact, relaxed fetal-height knee bend for short pickup beds.
   for(const side of ['.L','.R']){
    rotate('Thigh'+side,1.45,0,side==='.L'?.10:-.10);
    rotate('Shin'+side,-2.15,0,0);rotate('Foot'+side,.48,0,0);
   }
  }
  const actor=a.basic||u.actor||n.g;
  if(actor)window.FrontierCrew.clothMotion(actor,t,0,0,0,0,0,null,1);
  return actor;
 }
 function loadCargo(){
  if(!held||!ready()||!S.grounded||!transport)return;
  const v=transport.near(false),n=held,a=active.get(n);
  if(!v||!a)return;
  const actor=cargoPose(n,a,time);
  const state=transport.load(v,n,actor);
  if(!state){msg('لا توجد مساحة مناسبة في الحوض');return}
  a.transport=state;a.lift=null;a.release=null;n.g.userData.carriedPose=1;held=null;
  msg('تم وضع المصاب في حوض السيارة');
 }
 function unloadCargo(){
  if(held||!ready()||!S.grounded||!transport)return;
  const v=transport.near(true),state=transport.find(v);
  if(!state)return;
  const n=state.n,a=active.get(n);if(!a)return;
  transport.remove(state);a.transport=null;a.release=null;
  held=n;a.lift={at:time,p:n.g.position.clone(),q:n.g.quaternion.clone()};
  a.until=time+60;msg('تم حمل المصاب من الحوض');
 }
 function carry(){
  if(held)return drop();
  if(ready()&&S.grounded){
   const n=nearest();if(!n)return;
   held=n;const a=active.get(n);a.release=null;
   a.lift={at:time,p:n.g.position.clone(),q:n.g.quaternion.clone()};
  }
 }
 async function clothes(n,a){
  const u=n.g.userData,w=FrontierWardrobe,id=character(),look=u.clothing;
  if(!look||a.busy||n.changed)return;
  const skin=w.changeOutfit(id,w.current(id),look.base);
  for(const k of ['top','bottom','outer','shirt','pants','shoes','headwear','drape','fabric','accent','neck','scarf'])if(look[k]!=null)skin[k]=look[k];
  const name=n.role?'زي الدورية':look.top==='thobe'?'زي المجلس':'زي المدينة';
  a.busy=true;
  const basic=FrontierCrew.rig();
  try{
   const plain={...look,base:'night',top:'long',shirt:'#85888b',bottom:'cargo',pants:'#373e46',outer:'off',fabric:'cotton',headwear:'off',scarf:'off'};
   if(!await FrontierCrew.dress(basic,u.profile,plain,false)||active.get(n)!==a)return;
   const known=w.list().some(item=>item.id===id&&JSON.stringify(item.look)===JSON.stringify(w.normalize(id,skin)));
   if(!known&&!w.save(id,name,skin))return msg('تعذّر حفظ الزي');
   n.changed=u.replaced=true;a.basic=basic;n.g.add(basic);
   const bones=new Map();basic.traverse(o=>{if(o.isBone)bones.set(o.name,{o,q:o.quaternion.clone()})});
   a.rotateBasic=(name,x,y,z)=>{const b=bones.get(name);if(b)b.o.quaternion.copy(b.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z)))};
   if(u.actor)u.actor.visible=false;
   msg((known?'الزي موجود':'حُفظ '+name)+' · التخصيص ← السكنات المحفوظة');
  }finally{a.busy=false;if(!a.basic)FrontierCrew.release(basic)}
 }
 function search(){
  const n=nearest(),a=active.get(n);
  if(!ready()||held||!a||a.searched)return;
  if(a.cash&&!window.frontierSurvival?.credit?.(a.cash))return msg('انتظر تحميل الحقيبة');
  a.searched=true;msg(a.cash?'أخذت '+a.cash+' عملة':'ما معه عملات');
 }
 function button(text,fn){
  const b=document.createElement('button');b.textContent=text;b.style.display='none';
  b.onpointerdown=e=>e.stopPropagation();b.onclick=fn;window.addContextAction(b);return b;
 }
 const take=button('تفتيش',search),wear=button('أخذ الزي',()=>{
  const n=nearest();if(n&&!held&&ready())clothes(n,active.get(n)).catch(()=>msg('تعذّر نقل الزي'));
 }),lift=button('حمل',carry),loadBed=button('وضع في الحوض',loadCargo),unloadBed=button('حمل من الحوض',unloadCargo);
 const apology=button('اعتذار',()=>{
  if(!reply||!ready())return;
  const V=window.FrontierVoices,playerProfile=character();
  if(reply.role){msg('أنت · المعذرة يا حضرة العسكري.   العسكري · تفضّل بالمرور.');V?.sequence([{clip_id:'player.apology_police',profile:playerProfile},{clip_id:'patrol_officer.accept_apology',profile:V.actorProfile('patrol_officer',reply)}])}
  else {const n=pick([0,1]);msg(['أنت · حقّك علي.   الرد · حصل خير!','أنت · آسف ما انتبهت.   الرد · معذور يا الغالي.'][n]);V?.sequence([{clip_id:'player.apology_resident_'+(n+1),profile:playerProfile},{clip_id:'resident.apology_reply_'+(n+1),profile:V.actorProfile('resident',reply)}])}
  reply=null;
 });
 function step(dt,t){
  if(S.paused)return;
  time+=dt;
  if(held&&!ready())drop();
  if(reply&&(time>speakAt||!reply.g||dist(reply.g.position)>4||!ready()))reply=null;
  apology.style.display=reply?'flex':'none';
  for(const [n,a] of active){
   const g=n.g,p=g.position,u=g.userData;
   const ramp=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
   if(a.transport){
    if(!transport.update(a.transport)){restore(n,a);continue}
    // The same real actor, not a proxy, follows the chassis every frame.
    u.carriedPose=1;continue;
   }
   u.carriedPose=n===held?ramp((time-a.lift.at)/.55):a.release?1-ramp((time-a.release.at)/.45):0;
   if(n!==held&&time>a.until){restore(n,a);continue}
   if(!n.role)residents.animate(g,!n.down&&dist(p)>1.5&&dist(p)<4&&!n.fixed?1.65:0,t,0,0,0);
   if(n.role&&u.rotate){
    u.rotate('Root',0,0,0);u.rotate('Body',0,0,0);u.rotate('Head',0,0,0);
    for(const k of ['.L','.R']){
     u.rotate('Thigh'+k,0,0,0);u.rotate('Shin'+k,0,0,0);
     u.rotate('Arm'+k,n.down?.04:.34,0,k==='.L'?.17:-.17);
     u.rotate('Forearm'+k,n.down?.13:1.24,0,0);
    }
   }
   if(n.down){
    const yaw=S.fa,scale=g.scale.y;
    const T=window.THREE,ease=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
    if(n===held){
     const goal=window.motionCarryAnchor(S.x,S.y,S.z,yaw,scale,t);
     const amount=ease((time-a.lift.at)/.55);
     const target=new T.Vector3(goal.x,goal.y,goal.z);
     const rotation=new T.Quaternion().setFromEuler(new T.Euler(goal.pitch,goal.yaw,0,'YXZ'));
     p.copy(a.lift.p).lerp(target,amount);g.quaternion.copy(a.lift.q).slerp(rotation,amount);
     window.motionPose('carry',(name,x,y,z)=>pose(name,x,y,z,amount),t);
     const victimPose=a.rotateBasic||u.rotate;
     if(victimPose)window.motionBlendPose('downed','carried',amount,victimPose,t);
     const actor=a.basic||u.actor||g;
     if(amount>.6&&rig)window.motionCarrySupport(rig,actor,yaw,ease((amount-.6)/.4));
     if((a.basic||n.role&&u.actor)&&actor)window.FrontierCrew.clothMotion(actor,t,0,0,0,0,0,null,u.carriedPose);

    }else{
     const victimPose=a.rotateBasic||u.rotate;
     if(victimPose)window.motionBlendPose('downed','carried',u.carriedPose,victimPose,t);
     if((a.basic||n.role&&u.actor))window.FrontierCrew.clothMotion(a.basic||u.actor,t,0,0,0,0,0,null,u.carriedPose);
     const f=Math.min(1,(time-a.hurt)*3.2);
     const target=a.floor.clone();target.y+=.22*f;
     if(a.release){
      const amount=ease((time-a.release.at)/.45);
      const rotation=new T.Quaternion().setFromEuler(new T.Euler(-1.55,a.yaw,0,'YXZ'));
      p.copy(a.release.p).lerp(target,amount);g.quaternion.copy(a.release.q).slerp(rotation,amount);
      if(amount===1)a.release=null;
     }else{p.copy(target);g.rotation.set(-1.55*f,a.yaw,0,'YXZ')}
    }
    continue;
   }
   const d=dist(p);
   if(!ready()||d>8||Math.abs(p.y-S.y)>1.4)continue;
   g.rotation.y=Math.atan2(S.x-p.x,S.z-p.z);
   if(d>1.5&&d<4&&!n.fixed&&n.role!=='sniper'&&combat.reach({...p,yaw:g.rotation.y},S,4)){
    p.x+=Math.sin(g.rotation.y)*dt*1.65;p.z+=Math.cos(g.rotation.y)*dt*1.65;p.y=ground(p.x,p.z);
   }
   if(time>=a.attack&&d<=1.68&&combat.reach({...p,yaw:g.rotation.y},S,1.7)){
    a.attack=time+1.25;a.swing=time;a.seq++;
   }
   const age=(time-a.swing)*1000;
   if(age<510&&u.rotate)window.heroStrike(u.rotate,age,a.seq);
   if(age>=155&&a.landed!==a.seq){
    a.landed=a.seq;
    if(combat.reach({...p,yaw:g.rotation.y},S,1.85))combat.damage(n.role?14:8,n.role?'العسكري':'لكمة');
   }
   if(u.rotate&&time-a.hurt<.24)u.rotate('Body',-.24,0,.12);
  }
  const n=ready()&&!held?nearest():null,a=active.get(n);
  take.style.display=a&&!a.searched?'flex':'none';
  wear.style.display=a&&!n.changed&&n.g.userData.clothing?'flex':'none';
  lift.style.display=held||n?'flex':'none';
  const cargoReady=!!transport&&ready()&&S.grounded;
  loadBed.style.display=cargoReady&&held&&transport.near(false)?'flex':'none';
  unloadBed.style.display=cargoReady&&!held&&transport.near(true)?'flex':'none';
  if(lift.dataset.held!==String(!!held)){lift.dataset.held=String(!!held);lift.textContent=held?'إنزال':'حمل'}
 }
 return {step,collide,punch,hit,get carrying(){return !!held}};
};
