window.fieldWeapons=[
 {id:'pulse',name:'نبض',damage:38,range:55,delay:160,zoom:2,length:.57},
 {id:'falcon',name:'صقر',damage:95,range:160,delay:1100,zoom:5,length:.93},
 {id:'storm',name:'عاصفة',damage:68,range:32,delay:460,zoom:1.5,length:.73}
];
window.startArsenal=async function({T,scene,S,cam,bones,pose,guards,sites,ground,active,canLoot=active,msg,network,combat}){
 const guns=window.fieldWeapons,models={},loader=new T.GLTFLoader();
 await Promise.all([...guns.map(g=>g.id),'optic0','optic1','optic2','ammo','bolt','spark'].map(async id=>{
  models[id]=(await loader.loadAsync('./assets/arsenal/'+id+'.glb')).scene;
 }));
 const key='frontier-arsenal-v1',palette=[0x0ab2b4,0xffae32,0xb17cff,0xef4659,0xe2e9ef];
 let save={};
 try{save=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const store=()=>{try{localStorage.setItem(key,JSON.stringify(save))}catch{msg('تعذر حفظ العتاد')}};
 const items=[],effects=[],ui=document.createElement('div');
 ui.id='weaponTray';ui.hidden=true;
 document.body.append(ui);
 function button(label,fn){
  const b=document.createElement('button');b.textContent=label;
  b.style.cssText='background:#102532dd;color:white;border:1px solid #a4d4dc88;border-radius:22px;padding:9px;margin:2px;font:bold 13px system-ui;touch-action:none';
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
  else{save[g.id+'Ammo']=(save[g.id+'Ammo']||0)+30;if(type==='weapon')save[g.id]=true}
  item.until=Date.now()+60000;item.obj.visible=false;item.button.hidden=true;
  store();
  if(type==='weapon'||(type==='optic'&&current===i))equip(i);
  else msg((type==='ammo'?'+30 ذخيرة ':'تم حفظ منظار ')+g.name);
 }
 const swap=button('',()=>{
  for(let i=current+1;i<guns.length;i++)if(save[guns[i].id])return equip(i);
  equip(-1);
 });
 const skin=button('◈',()=>{const k=guns[current].id+'Skin';save[k]=((save[k]||0)+1)%palette.length;store();paint()});
 skin.title='تغيير السكن';
 const scope=button('◎',()=>{aim=!aim});
 const preview=new Image(),caption=document.createElement('span');
 preview.alt='';swap.append(preview,caption);swap.title='تبديل السلاح';
 const bagButton=button('🎒',()=>window.openFieldBag());
 bagButton.setAttribute('aria-label','الحقيبة');
 ui.prepend(bagButton);
 const art=id=>'./assets/arsenal/'+id+'.webp';
 function inventory(grid,close){
  guns.forEach((g,i)=>{
   const owned=!!save[g.id],ammo=save[g.id+'Ammo']||0,optic=save[g.id+'Scope'];
   const tile=document.createElement('button');tile.className='weaponTile';
   tile.disabled=!owned;tile.setAttribute('aria-pressed',String(i===current));
   const title=document.createElement('strong');
   title.textContent=g.name+' · '+(owned?(i===current?'إخفاء':'تجهيز'):'غير مملوك');
   const image=new Image();image.src=art(g.id);image.alt=g.name;
   const details=document.createElement('span');
   const rounds=new Image();rounds.src=art('ammo');rounds.alt='ذخيرة';
   details.append(rounds,String(ammo));
   if(optic){const lens=new Image();lens.src=art('optic'+i);lens.alt='منظار';details.append(lens,g.zoom+'×')}
   tile.append(title,image,details);
   tile.onclick=()=>{close();equip(i===current?-1:i)};
   grid.append(tile);
  });
 }
 const cross=document.createElement('div');
 cross.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);color:white;text-shadow:0 1px 3px black;pointer-events:none;z-index:1100;text-align:center;font:24px/1 system-ui';
 cross.textContent='+';document.body.append(cross);
 function paint(){
  const color=palette[save[guns[current].id+'Skin']||0];
  weapon.traverse(o=>{if(o.isMesh&&o.material.name==='Skin')o.material.color.setHex(color)});
  skin.style.color='#'+color.toString(16).padStart(6,'0');
 }
 function equip(i){
  held=aim=false;
  if(weapon)scene.remove(weapon);
  current=i;weapon=null;
  strike.innerHTML=i<0?'<span>👊</span>ضرب':'<span>⊕</span>إطلاق';
  strike.setAttribute('aria-label',i<0?'ضرب':'إطلاق');
  strike.title=strike.getAttribute('aria-label')+' (Q)';
  if(i<0)return;
  window.frontierSurvival?.action('hands');
  const g=guns[i];weapon=models[g.id].clone();
  if(save[g.id+'Scope'])weapon.add(models['optic'+i].clone());
  scene.add(weapon);paint();msg(g.name+' · ضرر '+g.damage+' · '+g.range+'م');
 }
 const marker=new T.TorusGeometry(.57,.023,5,28);
 sites.forEach(([x,z],i)=>{
  for(const [type,offset,model] of [['weapon',0,guns[i].id],['optic',2,'optic'+((i+1)%3)],['ammo',-2,'ammo']]){
   const obj=new T.Group(),display=models[model].clone();
   display.rotation.y=1.4;display.scale.setScalar(type==='optic'?2:1.3);obj.add(display);
   const ring=new T.Mesh(marker,new T.MeshBasicMaterial({color:type==='weapon'?0xffbf45:type==='optic'?0x66edff:0x9bff93}));
   ring.rotation.x=Math.PI/2;ring.position.y=-.64;obj.add(ring);
   obj.position.set(x+offset,ground(x+offset,z)+.73,z);scene.add(obj);
   const item={obj,display,type,i:type==='optic'?(i+1)%3:i,until:0};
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
  obj.position.copy(from);if(to)obj.lookAt(to);
  scene.add(obj);effects.push({obj,from,to,start:performance.now()});
 }
 const glow=[0xffb737,0xff5533,0x65f5ff].map(color=>new T.MeshBasicMaterial({color}));
 const direction=new T.Vector3(),hand=new T.Vector3();
 function fire(){
  if(!weapon||!active()||performance.now()<next)return;
  const g=guns[current],ammo=g.id+'Ammo';
  next=performance.now()+g.delay;
  if(!save[ammo]){held=false;msg('اجمع ذخيرة '+g.name);return}
  save[ammo]--;store();
  const start=weapon.localToWorld(new T.Vector3(0,.11,g.length));
  const ray=new T.Ray(cam.position.clone(),cam.getWorldDirection(new T.Vector3()));
  let best=g.range+cam.position.distanceTo(start),hit=null;
  function target(p,guard,id){
   const center=new T.Vector3(p.x,p.y+1.1,p.z),d=ray.direction.dot(center.clone().sub(ray.origin));
   if(d>0&&d<best&&ray.distanceToPoint(center)<.82&&combat.reach({x:S.x,y:S.y,z:S.z,yaw:Math.atan2(ray.direction.x,ray.direction.z)},p,g.range)){
    best=d;hit={guard,id};
   }
  }
  for(const guard of guards)if(guard.g.visible)target(guard.g.position,guard);
  for(const [id,p] of network.targets())if(p.target?.damageable)target(p.target,null,id);
  const end=ray.at(best,new T.Vector3()),sample=new T.Vector3();
  const length=start.distanceTo(end);
  for(let step=.45;step<length;step+=.45){
   sample.lerpVectors(start,end,step/length);
   if(sample.y<=ground(sample.x,sample.z)){end.copy(sample);hit=null;break}
  }
  effect('bolt',start,end,0);effect('spark',start,null,0);
  network.shot(current,hit?.id||'',end);
  if(hit){
   effect('spark',end,null,1);
   if(hit.guard){
    const guard=hit.guard;guard.health=(guard.health??100)-g.damage;
    if(guard.health<=0){guard.g.visible=false;setTimeout(()=>{guard.health=100;guard.g.visible=true},30000)}
    msg('إصابة الحارس · '+g.damage);
   }
  }
 }
 const strike=document.getElementById('strike');
 strike.addEventListener('pointerdown',e=>{
  if(!weapon)return;
  e.stopImmediatePropagation();e.preventDefault();held=true;fire();
 },true);
 window.addEventListener('keydown',e=>{if(weapon&&e.code==='KeyQ'&&active()){e.stopImmediatePropagation();held=true;fire()}},true);
 for(const event of ['pointerup','pointercancel','blur','keyup'])window.addEventListener(event,()=>held=false);
 return {inventory,get armed(){return !!weapon&&active()},trace(p,end){effect('bolt',new T.Vector3(p.x,p.y+1.3,p.z),end,2)},tick(){
  const now=performance.now(),show=active();
  if(weapon&&window.frontierSurvival?.state.tool)equip(-1);
  if(!show)held=aim=false;
  ui.hidden=!canLoot();cross.hidden=!show||!weapon;
  const available=canLoot();
  for(const item of items){
   const p=item.obj.position,d=Math.hypot(S.x-p.x,S.z-p.z,S.y+.73-p.y);
   item.obj.visible=d<100&&Date.now()>item.until;
   item.button.hidden=!available||!item.obj.visible||d>3.4;
   if(!item.obj.visible)continue;
   item.display.rotation.y=now*.001;item.display.position.y=.07*Math.sin(now*.003);
   if(available&&d<1.25&&item.type==='weapon'&&!save[guns[item.i].id])collect(item);
  }
  swap.hidden=!guns.some(g=>save[g.id]);skin.hidden=scope.hidden=!weapon;
  const g=guns[current],shown=g||guns.find(item=>save[item.id]);
  if(shown&&preview.dataset.id!==shown.id){preview.dataset.id=shown.id;preview.src=art(shown.id)}
  const text=g?g.name+' · '+save[g.id+'Ammo']:'أسلحة';
  if(caption.textContent!==text)caption.textContent=text;
  const zoom=aim&&g?g.zoom:1;
  if(cam.zoom!==zoom){cam.zoom=zoom;cam.updateProjectionMatrix()}
  if(weapon){
   weapon.visible=show;scope.hidden=!save[g.id+'Scope'];scope.textContent=g.zoom+'×';
   if(show){
    pose('Arm.R',1.28,0,.09);pose('Forearm.R',.29,0,0);
    pose('Arm.L',1.34,0,-.38);pose('Forearm.L',.3,0,0);
    bones['Hand.R'].getWorldPosition(hand);weapon.position.copy(hand);
    cam.getWorldDirection(direction);weapon.lookAt(direction.multiplyScalar(60).add(cam.position));
    if(held)fire();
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
