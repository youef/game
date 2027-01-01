window.fieldWeapons=[
 {id:'pulse',name:'نبض',damage:38,range:55,delay:160,zoom:2,length:.57},
 {id:'falcon',name:'صقر',damage:95,range:160,delay:1100,zoom:5,length:.93},
 {id:'storm',name:'عاصفة',damage:68,range:32,delay:460,zoom:1.5,length:.73},
 {id:'amber',model:'pulse',rare:true,optic:0,tint:0xffa415,name:'ناب الكهرمان',damage:38,hunt:108,rounds:12,range:55,delay:190,zoom:2,length:.57},
 {id:'obsidian',model:'falcon',rare:true,optic:1,tint:0x32ffce,name:'عين السبج',damage:95,hunt:315,rounds:5,range:160,delay:1100,zoom:5,length:.93}
];
// Support palm position along the fore-end, stock reach and recoil in metres.
const gripProfiles={
 pulse:{support:.245,reach:.302,kick:.022},
 falcon:{support:.32,reach:.286,kick:.046},
 storm:{support:.285,reach:.294,kick:.034}
};
// Both the leather meshes and the arm solver use the same local grip frames.
const gripTilt=.14;
function fitWeaponGloves(model,mitten,id){
 for(const left of [false,true]){
  const glove=mitten.clone();
  glove.name=left?'Support glove':'Trigger glove';
  glove.rotation.x=gripTilt;
  if(left){glove.position.z=gripProfiles[id].support;glove.scale.x=-1}
  else glove.traverse(o=>{
   const trigger=o.morphTargetDictionary?.Trigger;
   if(trigger!=null)o.morphTargetInfluences[trigger]=1;
  });
  model.add(glove);
 }
}
window.createWeaponPose=function(T,bones,pose){
 const vector=()=>new T.Vector3();
 const center=vector(),shoulder=vector(),axis=vector(),bend=vector(),elbow=vector();
 const wrist=vector(),palm=vector(),forward=vector(),side=vector(),from=vector(),to=vector();
 const delta=new T.Quaternion(),inverse=new T.Quaternion(),up=new T.Vector3(0,1,0);
 const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),gripTilt);
 function locate(model,profile,left){
  palm.set(0,0,left?profile.support:0);
  window.FieldGrips.wrist(wrist,left).applyQuaternion(tilt).add(palm).applyMatrix4(model.matrixWorld);
  palm.applyMatrix4(model.matrixWorld);
 }
 function point(bone,localAxis,target){
  bone.parent.getWorldQuaternion(inverse).invert();
  to.copy(target).sub(bone.getWorldPosition(from)).applyQuaternion(inverse).normalize();
  from.copy(localAxis).applyQuaternion(bone.quaternion).normalize();
  bone.quaternion.premultiply(delta.setFromUnitVectors(from,to));
 }
 function solve(suffix,sign){
  const arm=bones['Arm.'+suffix],fore=bones['Forearm.'+suffix],hand=bones['Hand.'+suffix];
  for(const bone of [arm,fore,hand])pose(bone.name,0,0,0);
  arm.getWorldPosition(shoulder);
  const upper=fore.getWorldPosition(from).distanceTo(shoulder);
  const lower=hand.getWorldPosition(to).distanceTo(from);
  axis.subVectors(wrist,shoulder);
  const d=T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.001,upper+lower-.001);
  axis.normalize();
  // Project the elbow guide onto the plane perpendicular to the shoulder-wrist axis.
  bend.copy(side).multiplyScalar(sign*.52).addScaledVector(up,-1);
  bend.addScaledVector(axis,-bend.dot(axis)).normalize();
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  elbow.copy(shoulder).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)));
  point(arm,fore.position,elbow);
  point(fore,hand.position,wrist);
  point(hand,up,palm);
  hand.updateMatrixWorld(true);
 }
 return function(model,id,cam,focus,recoil){
  const profile=gripProfiles[id];
  // Advance the support shoulder instead of stretching the elbow at full scope.
  pose('Body',.095,-.34-.06*focus,-.025);
  cam.getWorldDirection(forward);
  pose('Head',-.05+window.FrontierLook.head(-Math.asin(T.MathUtils.clamp(forward.y,-1,1))),.31+.05*focus,-.13*focus);
  bones['Arm.R'].getWorldPosition(center);
  center.lerp(bones['Arm.L'].getWorldPosition(from),.5);
  side.crossVectors(up,forward).normalize();
  model.position.copy(center).addScaledVector(side,-.151).addScaledVector(up,-.153+.174*focus)
   .addScaledVector(forward,profile.reach-profile.kick*recoil);
  model.lookAt(to.copy(cam.position).addScaledVector(forward,65));
  model.rotateX(-recoil*profile.kick);
  model.updateMatrixWorld(true);
  // Keep the support wrist within reach even on steep camera angles.
  locate(model,profile,true);
  bones['Arm.L'].getWorldPosition(shoulder);
  const reach=bones['Forearm.L'].position.length()+bones['Hand.L'].position.length()-.006;
  const excess=axis.subVectors(wrist,shoulder).length()-reach;
  if(excess>0){
   model.position.addScaledVector(axis.normalize(),-excess);
   model.updateMatrixWorld(true);
  }
  locate(model,profile,false);
  solve('R',-1);
  locate(model,profile,true);
  solve('L',1);
 };
};
window.startArsenal=async function({T,scene,S,cam,bones,pose,guards,sites,ground,active,visible=()=>true,canLoot=active,msg,network,combat}){
 const guns=window.fieldWeapons,models={},loader=new T.GLTFLoader();
 const ids=[...guns.filter(g=>!g.model).map(g=>g.id),'optic0','optic1','optic2','ammo','bolt','spark'];
 const [mitten]=await Promise.all([window.FieldGrips.load(loader),...ids.map(async id=>{
  models[id]=(await loader.loadAsync('./assets/arsenal/'+id+'.glb?v=grips1')).scene;
  window.FieldGrips.finish(T,models[id]);
 })]);
 // Rare variants share the base grips, with distinct barrel bands and sights.
 for(const g of guns.filter(g=>g.rare)){
  const model=models[g.id]=models[g.model].clone();
  model.traverse(o=>{if(o.isMesh&&o.material.name==='Skin'){
   o.material=o.material.clone();o.material.color.setHex(g.tint).convertSRGBToLinear();
  }});
  const metal=new T.MeshStandardMaterial({color:g.tint,metalness:.48,roughness:.26,emissive:g.tint,emissiveIntensity:.24});
  for(let j=0;j<3;j++){
   const band=new T.Mesh(new T.CylinderGeometry(.033,.033,.016,10),metal);
   band.rotation.x=Math.PI/2;band.position.set(0,.11,g.length-.055-j*.034);model.add(band);
  }
 }
 const key='frontier-arsenal-v1',palette=[0x0ab2b4,0xffae32,0xb17cff,0xef4659,0xe2e9ef];
 let save={};
 try{save=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const store=()=>{try{localStorage.setItem(key,JSON.stringify(save))}catch{msg('تعذر حفظ العتاد')}};
 const items=[],effects=[],ui=document.createElement('div');
 ui.id='weaponTray';ui.hidden=true;
 document.body.append(ui);
 function button(label,fn){
  const b=document.createElement('button');b.textContent=label;
  b.type='button';
  b.onclick=fn;ui.append(b);return b;
 }
 let current=-1,weapon=null,aim=false,held=false,next=0;
 function distanceToLoot(item){
  const p=item.obj.position;
  return Math.hypot(S.x-p.x,S.z-p.z,S.y+.73-p.y);
 }
 function collect(item){
  if(!canLoot()||Date.now()<item.until||distanceToLoot(item)>3.6)return;
  const {i,type}=item,g=guns[i];
  if(type==='optic')save[g.id+'Scope']=true;
  else{save[g.id+'Ammo']=(save[g.id+'Ammo']||0)+(item.rounds||30);if(type==='weapon')save[g.id]=true}
  item.until=Date.now()+60000;item.obj.visible=false;item.button.hidden=true;
  if(g.rare){
   save[g.id+'Scope']=true;
   save[g.id+'Until']=item.until=Date.now()+240000;
  }
  store();
  if(type==='weapon'||(type==='optic'&&current===i))equip(i);
  else msg((type==='ammo'?'+'+item.rounds+' ذخيرة ':'تم حفظ منظار ')+g.name);
 }
 const swap=button('',()=>{
  for(let i=current+1;i<guns.length;i++)if(save[guns[i].id])return equip(i);
  equip(-1);
 });
 const skin=button('',()=>{const k=guns[current].id+'Skin';save[k]=((save[k]||0)+1)%palette.length;store();paint()});
 skin.title=window.GameI18n.t('تغيير السكن','Change skin');
 skin.setAttribute('aria-label',skin.title);skin.innerHTML=window.HudIcons?.svg('dye')||window.fieldIcon('dye');
 const scope=button('',()=>{aim=!aim;scope.setAttribute('aria-pressed',String(aim))});
 scope.setAttribute('aria-label',window.GameI18n.t('المنظار','Scope'));
 const preview=new Image(),caption=document.createElement('span');caption.className='weapon-ammo';caption.hidden=true;
 preview.alt='';swap.append(preview,caption);swap.title='تبديل السلاح';
 const bagButton=button('',()=>window.openFieldBag());
 bagButton.innerHTML=window.HudIcons?.svg('pack')||window.fieldIcon('pack');swap.className='weapon-swap';
 bagButton.setAttribute('aria-label',window.GameI18n.t('الحقيبة','Backpack'));
 ui.prepend(bagButton);
 const art=id=>'./assets/arsenal/'+id+'.webp?v=grips1';
 function inventory(grid,close){
  guns.forEach((g,i)=>{
   const owned=!!save[g.id],ammo=save[g.id+'Ammo']||0,optic=save[g.id+'Scope'];
   const tile=document.createElement('button');tile.className='weaponTile';
   tile.disabled=!owned;tile.setAttribute('aria-pressed',String(i===current));
   const title=document.createElement('strong');
   title.textContent=g.name+' · '+(owned?(i===current?'إخفاء':'تجهيز'):'غير مملوك');
   const image=new Image();image.src=art(g.model||g.id);image.alt=g.name;
   const details=document.createElement('span');
   const rounds=new Image();rounds.src=art('ammo');rounds.alt='ذخيرة';
   details.append(rounds,String(ammo));
   if(optic){const lens=new Image();lens.src=art('optic'+(g.optic??i));lens.alt='منظار';details.append(lens,g.zoom+'×')}
   tile.append(title,image,details);
   tile.onclick=()=>{close();equip(i===current?-1:i)};
   grid.append(tile);
  });
 }
 const cross=document.createElement('div');
 cross.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);color:white;text-shadow:0 1px 3px black;pointer-events:none;z-index:1100;text-align:center;font:24px/1 system-ui';
 cross.id='aimReticle';cross.setAttribute('aria-hidden','true');document.body.append(cross);
 function paint(){
  const g=guns[current],color=(g.rare&&!save[g.id+'Skin'])?g.tint:palette[save[g.id+'Skin']||0];
  weapon.traverse(o=>{if(o.isMesh&&o.material.name==='Skin')o.material.color.setHex(color).convertSRGBToLinear().multiplyScalar(.78)});
  skin.style.color='#'+color.toString(16).padStart(6,'0');
 }
 function equip(i){
  held=aim=false;
  if(weapon){
   scene.remove(weapon);
   weapon.traverse(o=>{if(o.isMesh&&o.material.name==='Skin')o.material.dispose()});
  }
  focus=0;lastShot=-Infinity;lastPose=performance.now();
  current=i;weapon=null;
  strike.innerHTML=window.HudIcons?.svg(i<0?'fist':'shot')||window.fieldIcon(i<0?'fist':'shot');
  scope.setAttribute('aria-pressed','false');
  swap.setAttribute('aria-pressed',String(i>=0));
  strike.setAttribute('aria-label',i<0?'ضرب':'إطلاق');
  strike.title=strike.getAttribute('aria-label')+' (Q)';
  if(i<0){
   const hands=document.querySelector('#survivalHotbar [data-a=hands]');
   hands?.setAttribute('aria-pressed',String(!window.frontierSurvival?.state.tool));
   return;
  }
  window.frontierSurvival?.action('hands');
  const g=guns[i];weapon=models[g.id].clone();
  weapon.userData.ignoreShot=true;
  fitWeaponGloves(weapon,mitten,g.model||g.id);
  // Material clones isolate equipped skin colours from pickups on the ground.
  weapon.traverse(o=>{if(o.isMesh&&o.material.name==='Skin')o.material=window.FieldGrips.paintLayer(o.material)});
  if(save[g.id+'Scope'])weapon.add(models['optic'+(g.optic??i)].clone());
  document.querySelector('#survivalHotbar [data-a=hands]')?.setAttribute('aria-pressed','false');
  scene.add(weapon);paint();msg(g.name+(g.rare?' · ضرر الصيد '+g.hunt:' · ضرر '+g.damage)+' · '+g.range+'م');
 }
 const marker=new T.TorusGeometry(.57,.023,5,28);
 const lootSites=sites.map(([x,z],i)=>[x,z,i]);
 const island=window.PrehistoricIsland;
 if(island){
  lootSites.push([island.points[0][1]+1.5,island.points[0][2],0,true]);
  island.outlooks.forEach(([,x,z],i)=>lootSites.push([x+1.6,z,i+3]));
 }
 lootSites.forEach(([x,z,i,dock])=>{
  for(const [type,offset,model] of guns[i].rare?[['weapon',0,guns[i].id]]:dock?[['weapon',0,'pulse'],['ammo',-3,'ammo']]:[['weapon',0,guns[i].id],['optic',2,'optic'+((i+1)%3)],['ammo',-2,'ammo']]){
   const obj=new T.Group(),display=models[model].clone();
   display.rotation.y=1.4;display.scale.setScalar(type==='optic'?2:1.3);obj.add(display);
   const ring=new T.Mesh(marker,new T.MeshBasicMaterial({color:type==='weapon'?0xffbf45:type==='optic'?0x66edff:0x9bff93}));
   ring.rotation.x=Math.PI/2;ring.position.y=-.64;obj.add(ring);
   obj.position.set(x+offset,ground(x+offset,z)+.73,z);scene.add(obj);
   const item={obj,display,type,rounds:dock&&type==='ammo'?60:guns[i].rounds||30,i:type==='optic'?(i+1)%3:i,until:guns[i].rare?save[guns[i].id+'Until']||0:0};
   const label=({weapon:'التقاط ',optic:'منظار ',ammo:'ذخيرة '})[type]+guns[item.i].name;
   item.button=button(label,()=>collect(item));
   item.button.hidden=true;
   item.button.dataset.loot=type;
   window.addContextAction(item.button);
   items.push(item);
  }
 });
 function effect(id,from,to,color){
  const obj=models[id].clone();
  obj.traverse(o=>{if(o.isMesh)o.material=glow[color]});
  obj.userData.ignoreShot=true;obj.position.copy(from);if(to)obj.lookAt(to);
  scene.add(obj);effects.push({obj,from,to,start:performance.now()});
 }
 const glow=[0xffb737,0xff5533,0x65f5ff].map(color=>new T.MeshBasicMaterial({color}));
 const holdWeapon=window.createWeaponPose(T,bones,pose);
 let lastShot=-Infinity,lastPose=performance.now(),focus=0;
 function fire(){
  if(!weapon||!active()||performance.now()<next)return;
  const g=guns[current],ammo=g.id+'Ammo';
  next=performance.now()+g.delay;
  if(!save[ammo]){held=false;msg('اجمع ذخيرة '+g.name);return}
  lastShot=performance.now();save[ammo]--;store();window.FrontierGameSound?.event('action',{strength:1});
  const start=weapon.localToWorld(new T.Vector3(0,.11,g.length));
  const ray=new T.Ray(cam.position.clone(),cam.getWorldDirection(new T.Vector3()));
  let best=g.range+cam.position.distanceTo(start),hit=null;
  function target(p,guard,id,actor){
   const center=new T.Vector3(p.x,p.y+1.1,p.z),d=ray.direction.dot(center.clone().sub(ray.origin));
   if(d>0&&d<best&&ray.distanceToPoint(center)<.82&&(guard?.role==='sniper'||combat.reach({x:S.x,y:S.y,z:S.z,yaw:Math.atan2(ray.direction.x,ray.direction.z)},p,g.range))){
    best=d;hit={guard,id,actor};
   }
  }
  for(const guard of guards)if(!guard.down&&guard.g.visible)target(guard.g.position,guard);
  for(const [id,p] of network.targets())if(p.target?.damageable)target(p.target,null,id,p.body);
  const beast=window.islandHunt?.raycast(ray,best);
  if(beast){best=beast.distance;hit={beast}}
  const end=ray.at(best,new T.Vector3()),sample=new T.Vector3();
  const length=start.distanceTo(end);
  for(let step=.45;step<length;step+=.45){
   sample.lerpVectors(start,end,step/length);
   if(sample.y<=ground(sample.x,sample.z)){end.copy(sample);hit=null;break}
  }
  if(window.patrol&&!window.patrol.impact(start,end,hit))hit=null;
  effect('bolt',start,end,0);effect('spark',start,null,0);
  network.shot(current,hit?.id||'',end,hit?.beast?.id);
  if(hit){
   effect('spark',end,null,1);
   if(hit.beast)window.islandHunt.hit(hit.beast,g);
   if(hit.guard){
    window.encounters.hit(hit.guard,g.damage);
   }
  }
 }
 const strike=document.getElementById('strike');
 strike.addEventListener('pointerdown',e=>{
  if(!weapon)return;
  e.stopImmediatePropagation();e.preventDefault();held=e.pointerId;fire();
 },true);
 window.addEventListener('keydown',e=>{if(weapon&&e.code==='KeyQ'&&active()){e.stopImmediatePropagation();held=e.code;fire()}},true);
 for(const event of ['pointerup','pointercancel','keyup'])window.addEventListener(event,e=>{
  if(held===(e.pointerId??e.code))held=false;
 },true);
 window.addEventListener('blur',()=>held=false);
 return {inventory,holster(){if(weapon)equip(-1)},get equipped(){return !!weapon},get armed(){return !!weapon&&active()},trace(p,end){effect('bolt',new T.Vector3(p.x,p.y+1.3,p.z),end,2)},tick(){
  const now=performance.now(),show=active();
  if(weapon&&window.frontierSurvival?.state.tool)equip(-1);
  if(!show&&aim)scope.setAttribute('aria-pressed','false');
  if(!show)held=aim=false;
  ui.hidden=!canLoot();cross.hidden=!show||!weapon;
  const available=canLoot();
  for(const item of items){
   const p=item.obj.position,d=Math.hypot(S.x-p.x,S.z-p.z,S.y+.73-p.y);
   item.obj.visible=d<100&&Date.now()>item.until;
   item.button.hidden=!available||!item.obj.visible||d>3.4;
   if(!item.obj.visible)continue;
   item.display.rotation.y=now*.001;item.display.position.y=.07*Math.sin(now*.003);
   if(available&&d<1.25&&!guns[item.i].rare&&item.type==='weapon'&&!save[guns[item.i].id])collect(item);
  }
  swap.hidden=!guns.some(g=>save[g.id]);skin.hidden=scope.hidden=!weapon;
  const g=guns[current],shown=g||guns.find(item=>save[item.id]);
  if(shown&&preview.dataset.id!==shown.id){preview.dataset.id=shown.id;preview.src=art(shown.model||shown.id)}
  const ammo=g?String(save[g.id+'Ammo']||0):'';
  const label=g?g.name+' · '+ammo:window.GameI18n.t('أسلحة','Weapons');
  if(caption.textContent!==ammo)caption.textContent=ammo;caption.hidden=!g;
  if(swap.title!==label){swap.title=label;swap.setAttribute('aria-label',label)}
  const zoom=aim&&g?g.zoom:1;
  if(cam.zoom!==zoom){cam.zoom=zoom;cam.updateProjectionMatrix()}
  if(weapon){
   weapon.visible=show&&visible();scope.hidden=!save[g.id+'Scope'];if(scope.dataset.zoom!==String(g.zoom)){scope.dataset.zoom=String(g.zoom);scope.innerHTML=(window.HudIcons?.svg('scope')||'')+'<span class="scope-value">'+g.zoom+'×</span>';}
   if(show){
    focus+=((aim?1:0)-focus)*(1-Math.exp(-(now-lastPose)/85));
    lastPose=now;
    const age=(now-lastShot)/65;
    holdWeapon(weapon,g.model||g.id,cam,focus,age<8?age*Math.exp(1-age):0);
    if(held!==false)fire();
   }
  }
  for(let i=effects.length-1;i>=0;i--){
   const e=effects[i],t=(now-e.start)/160;
   if(t>=1){scene.remove(e.obj);effects.splice(i,1);continue}
   if(e.to){e.obj.position.lerpVectors(e.from,e.to,t);e.obj.scale.z=6}
   else e.obj.scale.setScalar(1.6*(1-t));
  }
 }};
};
