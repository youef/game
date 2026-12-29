// Four-metre bays and three-metre storeys. Local Z points towards the front.
window.startSurvival=async function({scene,S,ground,foundationGround=ground,water,blocked,damage,hand,bones={},clearInput=()=>{},editTerrain=()=>{},active,notify:worldNotice}){
 const T=THREE,{recipes,tools,edges:edge}=window.survivalCatalog;
 const names={wood:'خشب',stone:'حجر',food:'ثمار',water:'ماء'};
 const models={},root=new T.Group();root.name='Survival settlement';scene.add(root);
 const loader=new T.GLTFLoader();
 await Promise.all([...Object.keys(recipes),...Object.keys(tools),'leaf','landing','tree','ore','spring','bush'].map(async id=>{
  const {scene:model}=await loader.loadAsync('./assets/survival/'+id+'.glb?v=12');models[id]=model;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 }));
 // Tileable surface grain shared by all copies of each resource.
 function surfaceMap(type){
  const size=256,pixels=new Uint8Array(size*size*4);
  let seed=51;
  for(let i=0;i<size*size;i++){
   const u=i%size*Math.PI/128,v=Math.floor(i/size)*Math.PI/128;
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/4294967296-.5;
   const vein=Math.cos(6*u+3*Math.sin(3*v)+Math.sin(9*u+5*v));
   const bark=Math.sin(24*u+2*Math.sin(3*v+u)+Math.cos(8*v));
   const shade=type==='bark'?181+29*bark+35*noise-47*Math.pow(Math.abs(bark),12):
    type==='ore'?180+23*vein+50*noise+27*Math.sin(9*u+6*v)-36*Math.pow(Math.abs(vein),16):
    192+38*noise+19*Math.sin(14*u)*Math.sin(19*v);
   const value=Math.min(255,Math.round(shade));
   pixels.set([value,value,value,255],4*i);
  }
  const tex=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
 }
 const surfaces={ore:surfaceMap('ore'),bark:surfaceMap('bark'),leaf:surfaceMap('leaf')};
 for(const id of ['tree','ore','spring','bush'])models[id].traverse(o=>{
  if(!o.isMesh)return;
  const mat=o.material;
  if(/canvas|foam/i.test(mat.name)){mat.roughness=.17;mat.metalness=.17;return}
  if(/brass|berry/i.test(mat.name)){mat.roughness=.32;return}
  const stone=id==='ore'||id==='spring';
  const grain=stone?surfaces.ore:/bark/i.test(mat.name)?surfaces.bark:surfaces.leaf;
  mat.map=mat.bumpMap=grain;mat.bumpScale=stone?.08:.035;
 });
 const key='frontier-settlement-v1';
 let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const state=Object.assign({wood:0,stone:0,food:0,water:0,hunger:90,thirst:90,owned:[],tool:'',coins:0,tiers:{},terrain:[],parts:[],depleted:{},origin:[S.x,S.z]},saved);
 if(state.communityGiftVersion!==1){
  for(const resource of ['coins','wood','stone','food','water']){
   const balance=Number.isFinite(state[resource])?state[resource]:0;
   state[resource]=balance+2000000;
  }
  state.communityGiftVersion=1;
  try{localStorage.setItem(key,JSON.stringify(state))}catch{worldNotice('تعذّر حفظ الهدية في المتصفح')}
 }
 state.tiers??={};state.terrain??=[];state.coins=Number.isFinite(state.coins)?state.coins:0;
 state.terrain.forEach(editTerrain);
 const outdoor=['fence','gate','farm','pool','paving','pergola'];
 const toolTier=id=>Math.min(5,Math.max(1,Number(state.tiers[id])||1));
 const parts=[],nodes=[],chips=[];
 const splinter=new T.BoxGeometry(.045,.16,.035),fragment=new T.IcosahedronGeometry(.086,0);
 const drop=new T.SphereGeometry(.046,8,6);
 const chipMaterials={
  tree:new T.MeshStandardMaterial({color:0xc08a4d,map:surfaces.bark}),
  ore:new T.MeshStandardMaterial({color:0x968a7a,map:surfaces.ore}),
  bush:new T.MeshStandardMaterial({color:0xc82440,roughness:.34}),
  spring:new T.MeshStandardMaterial({color:0x58ddee,roughness:.17})
 };
 const pickupTarget=new T.Vector3();
 function debris(n,broken){
  const geometry=n.type==='tree'?splinter:n.type==='ore'?fragment:drop;
  const origin=n.m.position;
  const direction=Math.atan2(S.x-origin.x,S.z-origin.z);
  for(let i=0;i<(broken?20:9);i++){
   const m=new T.Mesh(geometry,chipMaterials[n.type]);
   const angle=direction+Math.sin(i*2.4)*1.46;
   const radius=n.type==='tree'?.19:n.type==='ore'?.65:.33;
   m.position.set(origin.x+radius*Math.sin(direction),origin.y+(n.type==='tree'?1.03:.47),origin.z+radius*Math.cos(direction));
   m.rotation.z=i*2.4;root.add(m);
   const speed=.52+.16*(i%6);
   chips.push({m,life:.8,collect:i%3===0,v:new T.Vector3(Math.sin(angle)*speed,1.4+i%5*.32,Math.cos(angle)*speed)});
  }
 }
 let hitNode=null,workTime=0,workDuration=.65;
 function work(x,z){S.fa=Math.atan2(x-S.x,z-S.z);workDuration=.65/(1+(toolTier(state.tool)-1)*.2);workTime=workDuration}
 let kind='',rotation=0,level=0,ghost=null,held=null,cool=0,elapsed=0,saveTime=0,panel=false,warning=false;
 function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{if(!warning){notify('تعذّر حفظ المستوطنة في المتصفح');warning=true}}}
 function mesh(id,x,y,z,r=0){
  const m=models[id].clone(true);m.position.set(x,y,z);m.rotation.y=r*Math.PI/2;root.add(m);return m;
 }
 // The deck is 4 m square. Its four posts end 1.13 m below the walking surface.
 const postGeometry=new T.BoxGeometry(.315,1,.315);
 const postMaterial=new T.MeshStandardMaterial({color:0x503322,roughness:.92});
 function footing(x,z){
  let low=Infinity,high=-Infinity;
  for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
   const height=foundationGround(x+dx,z+dz);
   low=Math.min(low,height);high=Math.max(high,height);
  }
  return {low,high};
 }
 function supportFloor(m,p){
  for(const dx of [-1.76,1.76])for(const dz of [-1.76,1.76]){
   const bottom=ground(p.x+dx,p.z+dz)-.15;
   const length=p.y-1.1-bottom;
   if(length<=0)continue;
   const post=new T.Mesh(postGeometry,postMaterial);
   post.scale.y=length;post.position.set(dx,-1.1-length/2,dz);
   post.castShadow=post.receiveShadow=true;m.add(post);
  }
 }
 function attach(p,collection=parts,variant=p.kind){
  const m=mesh(variant,p.x,p.y,p.z,p.r),record={p,m};
  if(p.kind==='floor')supportFloor(m,p);
  if(['door','gate'].includes(p.kind)){
   const hinge=models.leaf.clone(true);hinge.position.set(-.67,0,-.09);m.add(hinge);record.hinge=hinge;hinge.rotation.y=p.open?-Math.PI/2:0;
  }
  if(p.kind==='pool'){
   const water=new T.Mesh(new T.PlaneGeometry(3.55,3.55),new T.MeshStandardMaterial({color:0x28bace,transparent:true,opacity:.65,roughness:.18,metalness:.25,side:T.DoubleSide}));
   water.rotation.x=-Math.PI/2;water.position.y=1;m.add(water);
  }
  if(p.kind==='farm'){
   record.crop=new T.Group();m.add(record.crop);
   for(let i=0;i<9;i++){const plant=models.bush.clone(true);plant.scale.setScalar(.35);plant.position.set(i%3-1,.25,Math.floor(i/3)-1);record.crop.add(plant)}
   record.crop.visible=!!p.planted;
  }
  if(p.grade)reinforce(record);
  collection.push(record);
 }
 function stairBelow(p){
  return state.parts.find(q=>q.kind==='stairs'&&q.cellX===p.cellX&&q.cellZ===p.cellZ&&q.level===p.level-1);
 }
 function refreshLandings(){
  for(const record of parts.filter(v=>v.p.kind==='roof')){
   const {p}=record,stair=stairBelow(p),variant=stair?'landing':'roof',rotation=stair?.r??p.r;
   if(record.variant===variant&&record.rotation===rotation)continue;
   root.remove(record.m);record.m=mesh(variant,p.x,p.y,p.z,rotation);
   record.variant=variant;record.rotation=rotation;if(p.grade)reinforce(record);
  }
 }
 function reinforce({m,p}){
  m.traverse(o=>{if(o.isMesh){const tint=mat=>{const v=mat.clone();v.color.copy(v.userData.baseColor||v.color);v.userData.baseColor=v.color.clone();v.color.multiplyScalar(Math.pow(.85,p.grade||1));v.metalness=Math.max(.22,v.metalness);return v};o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material)}})
 }
 // Lift an existing connected house as one unit, including walls and upper floors.
 function alignSavedFloors(){
  const cells=new Map();
  for(const p of state.parts){
   if(outdoor.includes(p.kind))continue;
   const key=p.cellX+','+p.cellZ;
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(p);
  }
  for(const floor of state.parts){
   if(floor.kind!=='floor'||!cells.has(floor.x+','+floor.z))continue;
   const queue=[floor],group=[];
   let height=floor.y;
   for(const base of queue){
    const key=base.x+','+base.z;
    if(!cells.has(key))continue;
    group.push(...cells.get(key));cells.delete(key);
    height=Math.max(height,base.y,footing(base.x,base.z).high+.12);
    for(const [dx,dz] of [[4,0],[-4,0],[0,4],[0,-4]]){
     const next=cells.get((base.x+dx)+','+(base.z+dz))?.find(p=>p.kind==='floor');
     if(next)queue.push(next);
    }
   }
   for(const p of group)p.y=height+3*p.level;
  }
 }
 alignSavedFloors();
 state.parts.filter(p=>recipes[p.kind]).forEach(p=>{if(p.lock)p.open=false;attach(p)});refreshLandings();
 const distance=(x,z)=>Math.hypot(S.x-x,S.z-z);
 const nearest=(arr,limit)=>arr.filter(v=>v.m.visible&&Math.abs(S.y-v.m.position.y)<3.2&&distance(v.m.position.x,v.m.position.z)<limit).sort((a,b)=>distance(a.m.position.x,a.m.position.z)-distance(b.m.position.x,b.m.position.z))[0];
 for(let i=0;i<84;i++){
  const a=i*2.39996,r=4+Math.pow(i,.85)*2.5,x=state.origin[0]+Math.sin(a)*r,z=state.origin[1]+Math.cos(a)*r;
  if(water(x,z)||blocked(x,z,3)||state.parts.some(p=>Math.hypot(p.x-x,p.z-z)<5))continue;
  if([[3,0],[-3,0],[0,3],[0,-3]].some(([dx,dz])=>water(x+dx,z+dz)||blocked(x+dx,z+dz,1)||Math.abs(ground(x+dx,z+dz)-ground(x,z))>1.2))continue;
  const type=['tree','ore','bush','spring','tree','ore','bush'][i%7];
  const m=mesh(type,x,ground(x,z),z,i%4);m.userData.resource=type;m.rotation.y=i*2.39996;nodes.push({m,id:i,type,hits:0});m.visible=!(state.depleted[i]>Date.now());
 }
 function equip(id){
  if(held)held.removeFromParent?held.removeFromParent():hand.remove(held);
  held=null;state.tool=id;
  if(id&&models[id]){held=models[id].clone(true);held.rotation.set(1.45,0,.2);held.position.set(0,.065,0);hand.add(held)}
 }
 equip(state.tool);
 const t=(ar,en)=>window.GameI18n.t(ar,en);
 const labels={fence:'Fence',gate:'Garden gate',farm:'Farm bed',pool:'Pool',paving:'Garden paving',pergola:'Pergola',floor:'Foundation',wall:'Wall',door:'Doorway',window:'Window',stairs:'Stairs',roof:'Roof deck',bench:'Workbench',axe:'Axe',pick:'Pickaxe',hammer:'Hammer',sickle:'Sickle',shovel:'Shovel',mallet:'Mallet',saw:'Saw',wood:'Wood',stone:'Stone',food:'Berries',water:'Water'};
 const paths={
  camp:'M2 18 10 4l4 7 2-3 6 10H2Zm5-8 3 2 2-3',
  build:'m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5',
  tools:'m4 4 3-1 4 4-3 3-4-4V4Zm5 6 10 10 2-2L11 8M3 21l5-5m7-7 5-5',
  pack:'M5 9h14v12H5zM8 9V6a4 4 0 0 1 8 0v3M8 14h8v4H8z',
  use:'m5 14 4 5h7l4-7-2-2-4 4V5a2 2 0 0 0-4 0v9l-3-3-2 3Z',
  wood:'m3 14 10-9c4-2 9 3 6 6l-9 9c-4 3-10-2-7-6Zm1 0c4-2 8 2 6 6m4-12 4 4',
  stone:'m2 17 4-8 8-4 7 8-3 5-12 1-4-2Zm4-8 6 4 2-8m-2 8 6 5',
  food:'M8 10c-6 0-6 10 0 10 3 0 4-1 5-1 7 2 10-10 3-10l-5 2-3-1Zm3 0c-1-4 2-7 7-7 0 4-3 6-7 7Z',
  water:'M12 2c-1 5-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13Zm-4 13c0 2 1 3 3 4',
  close:'m6 6 12 12M6 18 18 6',rotate:'M3 10a9 9 0 1 1 1 7M3 4v6h6',level:'m4 17 8-4 8 4-8 4-8-4Zm8-6V2m-4 4 4-4 4 4',
  check:'m4 12 5 5L21 5',repair:'m4 20 8-8a6 6 0 0 0 8-8l-4 4-3-3 4-4a6 6 0 0 0-8 8l-8 8Z',remove:'M4 7h16m-13 0 1 14h8l1-14M9 4h6'
 };
 const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
 const button=(a,content,attrs='')=>'<button type="button" data-a="'+a+'" '+attrs+'>'+content+'</button>';
 const label=k=>t((recipes[k]||tools[k]||[names[k]])[0],labels[k]||k);
 const image=k=>'<img alt="" draggable="false" src="./assets/survival/previews/'+k+'.webp">';
 const ui=document.createElement('section');ui.id='survivalUI';ui.dir=t('rtl','ltr');ui.dataset.noI18n='';document.body.append(ui);
 const camp=t('مخيم البقاء','Field camp'),interact=t('تفاعل','Interact');
 ui.innerHTML='<div class="sv-bar">'+button('menu',icon('camp')+'<span>'+camp+'</span>')+button('use',icon('use')+'<span>'+interact+'</span>')+'</div><div class="sv-placing" hidden>'+button('place',icon('check')+t('تثبيت','Place'))+button('rotate',icon('rotate')+t('تدوير','Rotate'))+button('level','')+button('cancel',icon('close'),'aria-label="'+t('إلغاء','Cancel')+'"')+'</div><section class="sv-menu" aria-label="'+camp+'" hidden></section>';
 const list=ui.querySelector('.sv-menu'),placing=ui.querySelector('.sv-placing'),use=ui.querySelector('[data-a=use] span');
 const useButton=use.closest('button');
 useButton.hidden=true;
 useButton.onclick=e=>{e.stopPropagation();action('use')};
 window.addContextAction?.(useButton);
 const groundControls=['dig','level-ground'].map((actionName,i)=>{
  const b=document.createElement('button');b.textContent=i?t('تسوية الأرض','Level ground'):t('حفر الأرض','Dig ground');b.hidden=true;
  b.onclick=()=>action(actionName);window.addContextAction?.(b);return b;
 });
 function groundTarget(){
  const x=Math.round((S.x+Math.sin(S.fa)*3)/4)*4,z=Math.round((S.z+Math.cos(S.fa)*3)/4)*4;
  const clear=!water(x,z)&&!blocked(x,z,7)&&!parts.some(v=>Math.hypot(v.p.x-x,v.p.z-z)<8)&&!nodes.some(v=>v.m.visible&&Math.hypot(v.m.position.x-x,v.m.position.z-z)<6);
  return {x,z,clear};
 }
 function updateInteraction(){
  const canDig=active()&&!panel&&!kind&&state.tool==='shovel'&&groundTarget().clear;groundControls.forEach(b=>b.hidden=!canDig);
  const n=nearest(nodes,4),door=nearest(parts.filter(v=>v.hinge),2.7);
  const farm=nearest(parts.filter(v=>v.p.kind==='farm'),3);
  const part=!n&&['hammer','mallet'].includes(state.tool)?nearest(parts,3):null;
  useButton.hidden=!active()||panel||!!kind||!(n||door||part||farm);
  use.textContent=door&&(!n||distance(door.p.x,door.p.z)<distance(n.m.position.x,n.m.position.z))?
   (door.p.open?t('إغلاق الباب','Close door'):t('فتح الباب','Open door')):
   farm?(!farm.p.planted?t('زراعة','Plant'):!farm.p.watered?t('ري المحصول','Water crops'):t('حصاد','Harvest')):n?({tree:t('قطع خشب','Chop'),ore:t('كسر صخر','Mine'),bush:t('جمع ثمار','Gather'),spring:t('تعبئة ماء','Refill')})[n.type]:
   t('تفكيك القطعة','Break structure');
  useButton.classList.toggle('sv-chop',use.textContent===t('قطع خشب','Chop'));
 }
 let tab='build',selected='floor',feedback='';
 function notify(text){
  if(!panel){worldNotice(text);return}
  feedback=text;
  const status=list.querySelector('.sv-feedback');if(status)status.textContent=text;
 }
 list.setAttribute('role','dialog');list.setAttribute('aria-modal','true');
 ui.addEventListener('error',event=>{
  const img=event.target;
  if(img.tagName==='IMG'&&!img.dataset.fallback){img.dataset.fallback='1';img.src='./assets/survival/previews/bench.webp'}
 },true);
 const resources=['wood','stone','food','water'],resourceArt={wood:'tree',stone:'ore',food:'bush',water:'spring'};
 function amount(k,n){return '<span class="sv-amt '+k+'" title="'+label(k)+'" aria-label="'+n+' '+label(k)+'">'+icon(k)+'<b>'+n+'</b></span>'}
 function stats(){
  return '<span>'+t('عملات','Coins')+' '+state.coins+'</span>'+resources.map(k=>amount(k,state[k])).join('')+'<span class="sv-divider"></span>'+['hunger','thirst'].map((k,i)=>{
   const v=Math.ceil(state[k]),name=i?t('الارتواء','Hydration'):t('الشبع','Nutrition');
   return '<span class="sv-vital" title="'+name+'" aria-label="'+name+' '+v+'%">'+icon(i?'water':'food')+'<i><b style="width:'+v+'%"></b></i>'+v+'%</span>';
  }).join('');
 }
 const hotbar=document.createElement('div');hotbar.id='survivalHotbar';hotbar.dataset.noI18n='';document.body.append(hotbar);
 function renderHotbar(){
  hotbar.innerHTML=button('hands',t('يد','Hand'),'aria-pressed="'+(!state.tool)+'"')+state.owned.filter(id=>tools[id]).map((id,i)=>button('tool-'+id,image(id)+'<small>'+(i+1)+' · '+toolTier(id)+'</small>','title="'+label(id)+'" aria-label="'+label(id)+'" aria-pressed="'+(state.tool===id)+'"')).join('')+button('menu',icon('camp'),'aria-label="'+camp+'"');
 }
 hotbar.onclick=e=>{const b=e.target.closest('button');if(b)action(b.dataset.a)};
 renderHotbar();
 function render(){renderHotbar();
  list.hidden=!panel;placing.hidden=!kind;ui.classList.toggle('sv-open',panel);
  if(!panel)return;
  const focus=list.contains(document.activeElement)?document.activeElement.dataset.a:null;
  const offset=list.querySelector('.sv-grid')?.scrollTop||0;
  const catalog=tab==='build'?recipes:tools,inventory=tab==='pack';
  const keys=inventory?resources:Object.keys(catalog);
  if(!keys.includes(selected))selected=keys[0];
  const art=k=>image(inventory?resourceArt[k]:k);
  const owned=tab==='tools'&&state.owned.includes(selected);
  const cards=keys.map(k=>button('select-'+k,art(k)+'<span>'+label(k)+'</span>','aria-pressed="'+(k===selected)+'"')).join('');
  const cost=inventory?amount(selected,state[selected]):owned?icon('check')+t('مملوك','Owned'):amount('wood',catalog[selected][1])+amount('stone',catalog[selected][2]);
  let primary='';
  if(inventory){
   if(selected==='food'||selected==='water')primary=button(selected==='food'?'eat':'drink',icon(selected)+t(selected==='food'?'أكل':'شرب',selected==='food'?'Eat':'Drink'));
  }else primary=button((tab==='build'?'build-':'tool-')+selected,icon(tab==='build'?'build':'tools')+(tab==='build'?t('معاينة البناء','Place on map'):owned?(state.tool===selected?t('مجهّز','Equipped'):t('تجهيز','Equip')):t('صناعة وتجهيز','Craft & equip')));
  if(owned){
   const tier=toolTier(selected),price=5*(tools[selected][1]+tools[selected][2])*tier;
   primary+='<span>'+t('قوة','Power')+' '+tier+'/5</span>';
   if(tier<5)primary+=button('improve-'+selected,t('ترقية','Upgrade')+' · '+(tier*20)+' '+t('عملة','coins'));
   primary+=button('sell-'+selected,t('بيع','Sell')+' · '+price);
  }
  list.innerHTML='<header><div class="sv-brand">'+icon('camp')+'<h2>'+camp+'</h2></div>'+button('menu',icon('close'),'aria-label="'+t('إغلاق','Close')+'"')+'</header><div class="sv-stock">'+stats()+'</div><nav>'+[['build','البناء','Build'],['tools','الأدوات','Tools'],['pack','المخزون','Supplies']].map(([k,a,e])=>button('tab-'+k,icon(k)+t(a,e),'aria-pressed="'+(k===tab)+'"')).join('')+'</nav><div class="sv-body"><div class="sv-grid">'+cards+'</div><article><div class="sv-stage">'+art(selected)+'</div><h3>'+label(selected)+'</h3><div class="sv-price">'+cost+'</div><div class="sv-primary">'+primary+'</div></article></div><footer><span class="sv-feedback" role="status"></span>'+button('lock',t('قفل الباب','Door lock'))+button('dig',t('حفر','Dig'))+button('level-ground',t('تسوية','Level ground'))+button('upgrade',icon('repair')+t('تقوية قطعة','Reinforce'))+button('remove',icon('remove')+t('تفكيك قطعة','Dismantle'))+'</footer>';
  list.querySelector('.sv-feedback').textContent=feedback;
  list.querySelector('.sv-grid').scrollTop=offset;
  if(focus)list.querySelector('[data-a="'+focus+'"]')?.focus({preventScroll:true});
 }
 function closeBuild(){hint.hidden=true;if(ghost)root.remove(ghost);ghost=null;kind='';level=0;render()}
 const ghostMat=new T.MeshBasicMaterial({color:0x72edac,transparent:true,opacity:.47,depthWrite:false});
 function pick(id){closeBuild();kind=id;ghost=mesh(id,0,0,0);ghost.traverse(o=>{if(o.isMesh)o.material=ghostMat});panel=false;render();preview()}
 function target(){
  const ax=S.x+Math.sin(S.fa)*3.3,az=S.z+Math.cos(S.fa)*3.3;
  const x=Math.round(ax/4)*4,z=Math.round(az/4)*4;
  const base=state.parts.find(p=>p.kind==='floor'&&p.x===x&&p.z===z);
  const neighbors=state.parts.filter(p=>p.kind==='floor'&&Math.abs(p.x-x)+Math.abs(p.z-z)===4);
  const terrain=kind==='floor'?footing(x,z):null;
  const y=outdoor.includes(kind)?ground(x,z)+.03:base?.y??neighbors[0]?.y??Math.max(ground(x,z)+.31,(terrain?.high??ground(x,z))+.12);
  const deck=kind==='roof'?level+1:level;
  const p={kind,x,y:y+3*deck,z,r:rotation,cellX:x,cellZ:z,level:deck,grade:0};
  if(edge.includes(kind)){p.x+=2*Math.sin(rotation*Math.PI/2);p.z+=2*Math.cos(rotation*Math.PI/2)}
  let reason='';
  if(water(x,z)||blocked(x,z,2.9)||nodes.some(n=>n.m.visible&&Math.hypot(n.m.position.x-x,n.m.position.z-z)<4)||(!base&&Math.abs(ground(x,z)-y)>1.12))reason='اختر أرضًا خالية ومستوية';
  if(terrain){
   if(y-terrain.low>1.12||terrain.high>y-.10||neighbors.some(q=>Math.abs(q.y-y)>.01))
    reason=t('سوِّ الأرض قبل تمديد الأساس','Level the ground before extending the foundation');
   if(state.parts.some(q=>outdoor.includes(q.kind)&&q.cellX===x&&q.cellZ===z))reason=t('المكان مشغول','Space occupied');
  }
  if(kind!=='floor'&&!outdoor.includes(kind)&&!base)reason='ابنِ أساسًا هنا أولًا';
  if((kind==='floor'||outdoor.includes(kind))&&level)reason='الأساس في الطابق الأرضي';
  if(level&&!state.parts.some(q=>q.kind==='roof'&&q.cellX===x&&q.cellZ===z&&q.level===level))reason='ابنِ أرضية الطابق أولًا';
  if(kind==='roof'&&!state.parts.some(q=>edge.includes(q.kind)&&q.cellX===x&&q.cellZ===z&&q.level===level))reason='السطح يحتاج جدارًا تحته';
  if(outdoor.includes(kind)&&!edge.includes(kind)&&state.parts.some(q=>q.cellX===x&&q.cellZ===z))reason='المكان مشغول';
  if(state.parts.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.12&&Math.abs(q.y-p.y)<.15&&(edge.includes(kind)?edge.includes(q.kind):q.kind===kind||(['stairs','bench'].includes(kind)&&['stairs','bench'].includes(q.kind)))))reason='المكان مشغول';
  if(distance(p.x,p.z)>7||Math.abs(S.y-p.y)>6.5)reason='اقترب من مكان البناء';
  return {p,reason};
 }
 const hint=document.createElement('div');
 hint.style.cssText='background:#102331cc;color:white;border-radius:8px;padding:5px 8px;font-size:12px;margin-top:5px';
 hint.hidden=true;placing.after(hint);
 function preview(){if(!ghost)return;const {p,reason}=target();ghost.position.set(p.x,p.y,p.z);ghost.rotation.y=p.r*Math.PI/2;ghostMat.color.setHex(reason?0xfb766d:0x72edac);placing.querySelector('[data-a=place]').disabled=!!reason;placing.title=reason;hint.hidden=!reason;if(hint.textContent!==reason)hint.textContent=reason;placing.querySelector('[data-a=level]').textContent=t('الطابق ','Level ')+level}
 function pay(w,s){if(state.wood<w||state.stone<s){notify('تحتاج '+w+' خشب و'+s+' حجر');return false}state.wood-=w;state.stone-=s;return true}
 function strike(part){
  const hp=part.p.hp??(5+5*(part.p.grade||0));
  part.p.hp=hp-(state.tool==='mallet'?3:2)*toolTier(state.tool);
  if(part.p.hp>0){notify('متانة القطعة '+part.p.hp);save();return}
  dismantle(part);save();render();
 }
 function dismantle(v){
  if(edge.includes(v.p.kind)&&state.parts.some(p=>p.kind==='roof'&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level===v.p.level+1)&&
   !state.parts.some(p=>p!==v.p&&edge.includes(p.kind)&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level===v.p.level)){
   v.p.hp=1;notify('فكك السطح قبل آخر جدار داعم');return
  }
  if(['floor','roof'].includes(v.p.kind)&&state.parts.some(p=>p!==v.p&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level>=v.p.level)){
   v.p.hp=1;notify('فكك القطع فوقها أولًا');return
  }
  state.wood+=Math.floor(recipes[v.p.kind][1]*(v.p.grade?.75:.5));state.stone+=v.p.grade?1:0;
  root.remove(v.m);parts.splice(parts.indexOf(v),1);state.parts.splice(state.parts.indexOf(v.p),1);
  refreshLandings();notify('فُككت القطعة واستعدت بعض المواد');
 }
 async function passwordHash(value,salt){
  const bytes=new TextEncoder(),key=await crypto.subtle.importKey('raw',bytes.encode(value),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes.encode(salt),iterations:100000,hash:'SHA-256'},key,256);
  return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('');
 }
 let passwordBusy=false;
 async function unlock(d){
  if(passwordBusy)return;passwordBusy=true;
  try{
   const value=prompt(t('كلمة مرور الباب','Door password'));if(value===null)return;
   if(await passwordHash(value,d.p.salt)!==d.p.lock){notify(t('كلمة المرور غير صحيحة','Incorrect password'));return}
   d.p.open=true;d.p.closeAt=Date.now()+5000;d.hinge.rotation.y=-Math.PI/2;save();
  }catch{notify(t('تعذر فتح القفل','Unable to unlock'))}finally{passwordBusy=false}
 }
 function farmUse(v){
  if(!v.p.planted){
   if(state.food<1){notify(t('تحتاج ثمرة للزراعة','One berry needed to plant'));return}
   state.food--;v.p.planted=Date.now();v.p.watered=false;notify(t('زُرعت البذور · اسقِ الحوض','Seeds planted · water the bed'));
  }else if(!v.p.watered){
   if(state.water<1){notify(t('تحتاج ماء للري','Water needed'));return}
   state.water--;v.p.watered=true;v.p.ready=Date.now()+60000;notify(t('تم الري · الحصاد بعد دقيقة','Watered · harvest in one minute'));
  }else if(Date.now()>=v.p.ready){
   state.food+=6;v.p.planted=0;v.p.watered=false;notify(t('حصدت 6 ثمار','Harvested 6 berries'));
  }else notify(t('المحصول ينمو','Crops are growing'));
  v.crop.visible=!!v.p.planted;save();render();
 }
 function gather(){
  if(cool>0)return;
  const n=nearest(nodes,4),d=nearest(parts.filter(v=>v.hinge),2.7);
  if(d&&(!n||distance(d.p.x,d.p.z)<distance(n.m.position.x,n.m.position.z))){if(!d.p.open&&d.p.lock){unlock(d);return}d.p.open=!d.p.open;d.hinge.rotation.y=d.p.open?-Math.PI/2:0;save();return}
  const farm=nearest(parts.filter(v=>v.p.kind==='farm'),3);if(farm){farmUse(farm);return}
  if(!n&&['hammer','mallet'].includes(state.tool)){const part=nearest(parts,3);if(part){cool=.65;work(part.p.x,part.p.z);strike(part);return}}
  if(!n){notify('اقترب من شجرة أو صخرة أو شجيرة أو نبع');return}
  cool=.65/(1+(toolTier(state.tool)-1)*.2);work(n.m.position.x,n.m.position.z);hitNode=n.m;const tool=state.tool;
  const [res,boost]=({tree:['wood',['axe','saw']],ore:['stone',['pick','shovel']],spring:['water',[]],bush:['food',['sickle']]})[n.type];
  const power=boost.includes(tool)?toolTier(tool)+1:1;n.hits+=power;
  const count=boost.includes(tool)?(tool==='saw'?4:3)+toolTier(tool)-1:1;state[res]+=count;
  const broken=n.type!=='spring'&&n.hits>=6;
  debris(n,broken);
  if(broken){n.m.visible=false;state.depleted[n.id]=Date.now()+90000;n.hits=0}
  notify('+'+count+' '+names[res]);save();render();
 }
 async function action(a){
  if(!active())return;
  feedback='';
  if(a==='hands'){equip('');save();render();return}
  if(a.startsWith('sell-')||a.startsWith('improve-')){
   const sell=a.startsWith('sell-'),id=a.slice(sell?5:8);
   if(!tools[id]||!state.owned.includes(id))return;
   const tier=toolTier(id);
   if(sell){state.coins+=5*(tools[id][1]+tools[id][2])*tier;state.owned=state.owned.filter(k=>k!==id);delete state.tiers[id];if(state.tool===id)equip('')}
   else{if(tier>=5)return;if(state.coins<tier*20){notify(t('عملات غير كافية','Not enough coins'));return}state.coins-=tier*20;state.tiers[id]=tier+1}
   save();render();return;
  }
  if(a==='lock'){
   const d=nearest(parts.filter(v=>v.hinge),4);if(!d){notify(t('اقترب من باب أو بوابة','Approach a door or gate'));return}
   if(passwordBusy)return;passwordBusy=true;
   try{
    if(d.p.lock){const old=prompt(t('كلمة المرور الحالية','Current password'));if(old===null||await passwordHash(old,d.p.salt)!==d.p.lock){notify(t('كلمة المرور غير صحيحة','Incorrect password'));return}}
    const value=prompt(t('كلمة مرور جديدة من 4 أحرف على الأقل. اتركها فارغة لإزالة القفل','New password, at least 4 characters. Leave empty to remove lock'));if(value===null)return;
    if(value&&value.length<4){notify(t('اكتب 4 أحرف على الأقل','Enter at least 4 characters'));return}
    const salt=crypto.randomUUID(),hash=value?await passwordHash(value,salt):'';
    d.p.salt=salt;d.p.lock=hash;d.p.open=false;d.hinge.rotation.y=0;save();notify(t('تم تحديث قفل الباب','Door lock updated'));
   }catch{notify(t('تعذر حفظ القفل','Unable to save lock'))}finally{passwordBusy=false}
   return;
  }
  if(a==='dig'||a==='level-ground'){
   if(state.tool!=='shovel'){notify(t('جهز المجرفة','Equip the shovel'));return}
   const {x,z,clear}=groundTarget();
   if(!clear){notify(t('اختر أرضًا خالية بعيدًا عن البناء والموارد','Choose clear ground away from buildings and resources'));return}
   if(state.terrain.length>=100){notify(t('وصلت لحد تعديل الأرض','Terrain edit limit reached'));return}
   if(cool>0)return;cool=.65;
   const edit={x,z,y:ground(x,z)-(a==='dig'?.25*toolTier('shovel'):0)};
   editTerrain(edit);state.terrain.push(edit);work(x,z);save();notify(t('تم تجهيز الأرض','Ground prepared'));return;
  }
  if(a.startsWith('tab-')){tab=a.slice(4);selected='';render();return}
  if(a.startsWith('select-')){selected=a.slice(7);render();return}
  if(a==='menu'){clearInput();panel=!panel;if(panel)closeBuild();render();(panel?list.querySelector('[data-a=menu]'):ui.querySelector('.sv-bar [data-a=menu]')).focus({preventScroll:true});return}
  if(a==='use'){gather();return}
  if(a.startsWith('build-')){pick(a.slice(6));return}
  if(a==='cancel'){closeBuild();return}
  if(a==='rotate'){rotation=(rotation+1)%4;preview();return}
  if(a==='level'){level=(level+1)%4;preview();return}
  if(a==='place'&&kind){
   const {p,reason}=target();if(reason){notify(reason);return}
   const [,w,s]=recipes[kind];if(!pay(w,s))return;
   work(p.x,p.z);attach(p);state.parts.push(p);refreshLandings();notify('اكتمل بناء '+recipes[kind][0]);
  }else if(a.startsWith('tool-')){
   const id=a.slice(5),[,w,s]=tools[id];
   if(!state.owned.includes(id)){
    if(['saw','mallet'].includes(id)&&!nearest(parts.filter(v=>v.p.kind==='bench'),5)){notify('اقترب من منضدة الصناعة');return}
    if(!pay(w,s))return;state.owned.push(id);
   }equip(id);
  }else if(a==='upgrade'||a==='remove'){
   const v=nearest(parts,4);if(!v){notify('اقترب من القطعة');return}
   if(a==='upgrade'){if(!['hammer','mallet'].includes(state.tool)){notify(t('جهز مطرقة','Equip a hammer'));return}if(v.p.grade>=3){notify(t('وصلت لأعلى تقوية','Maximum reinforcement reached'));return}const next=(v.p.grade||0)+1;if(!pay(next,next*2))return;v.p.grade=next;v.p.hp=5+next*5;reinforce(v);work(v.p.x,v.p.z)}
   else dismantle(v)
  }else if(a==='eat'||a==='drink'){
   const food=a==='eat',resource=food?'food':'water';if(!state[resource]){notify('اجمع '+names[resource]+' أولًا');return}
   state[resource]--;const k=food?'hunger':'thirst';state[k]=Math.min(100,state[k]+30)
  }
  save();render();preview();
 }
 ui.onclick=e=>{const b=e.target.closest('button');if(b)action(b.dataset.a)};
 window.addEventListener('keydown',e=>{if(e.repeat||!active()||e.target.matches('input,textarea,select'))return;
  if(/^Digit[1-7]$/.test(e.code)){const id=state.owned[Number(e.code.slice(-1))-1];if(id){e.preventDefault();action('tool-'+id)}return}
  const a={KeyB:'menu',KeyF:'use',KeyR:kind&&'rotate',Enter:kind&&'place',Escape:kind?'cancel':panel?'menu':''}[e.code];if(a){e.preventDefault();e.stopImmediatePropagation();action(a)}},true);
 function local(p,x,z){const a=p.r*Math.PI/2,c=Math.cos(a),s=Math.sin(a),dx=x-p.x,dz=z-p.z;return [dx*c-dz*s,dx*s+dz*c]}
 const visitors=new Map();
 function removeBuild(owner){
  const build=visitors.get(owner);
  if(!build)return;
  for(const {m,p} of build.records){
   root.remove(m);
   if(p.grade)m.traverse(o=>{if(o.isMesh&&o.material.userData.baseColor)o.material.dispose()});
   if(p.kind==='pool'){const plane=m.children.at(-1);plane.geometry.dispose();plane.material.dispose()}
  }
  for(const tag of build.tags){root.remove(tag);tag.material.dispose()}
  build.texture.dispose();visitors.delete(owner);
 }
 function shareBuild(){
  // Only send placement and appearance. Locked entrances stay closed to guests.
  return state.parts.map(p=>[p.kind,p.x,p.y,p.z,p.r,p.grade||0,!!p.open&&!p.lock,!!p.planted,p.kind==='roof'?(stairBelow(p)?.r??null):null]);
 }
 function receiveBuild(owner,name,rows){
  if(!Array.isArray(rows)||rows.length>1024)return;
  const signature=JSON.stringify([name,rows]);
  if(visitors.get(owner)?.signature===signature)return;
  removeBuild(owner);
  if(!rows.length)return;
  const records=[],tags=[],groups=[];
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==9)continue;
   const [kind,x,y,z,r,grade,open,planted,stair]=row;
   if(typeof kind!=='string'||!Object.hasOwn(recipes,kind)||![x,y,z].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(z))>1280||Math.abs(y)>180||![0,1,2,3].includes(r)||![0,1,2,3].includes(grade))continue;
   const landing=kind==='roof'&&[0,1,2,3].includes(stair);
   attach({kind,x,y,z,r:landing?stair:r,grade,open:open===true,planted:planted===true,landing},records,landing?'landing':kind);
   let group=groups.find(g=>Math.hypot(x-g.x,z-g.z)<14);
   if(!group){group={x,y,z};groups.push(group)}
   group.y=Math.max(group.y,y+(edge.includes(kind)||kind==='pergola'?3:1));
  }
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=72;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#081d2cda';ctx.fillRect(0,0,384,72);
  ctx.font='bold 32px system-ui';ctx.fillStyle='#fff3cc';ctx.textAlign='center';ctx.fillText(name,192,47,356);
  const texture=new T.CanvasTexture(canvas);
  for(const group of groups){
   const tag=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}));
   tag.position.set(group.x,group.y+.65,group.z);tag.scale.set(3.6,.675,1);root.add(tag);tags.push(tag);
  }
  visitors.set(owner,{records,tags,texture,signature});
 }
 function* structures(){
  yield* parts;
  for(const build of visitors.values())yield* build.records;
 }
 return {shareBuild,receiveBuild,removeBuild,tick(dt){
  ui.hidden=!active();hotbar.hidden=ui.hidden||panel;updateInteraction();if(ui.hidden)return;
  cool=Math.max(0,cool-dt);
  for(let i=chips.length-1;i>=0;i--){
   const c=chips[i];c.life-=dt;c.v.y-=9.8*dt;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=dt*8;
   if(c.collect&&c.life<.52){
    pickupTarget.set(S.x,S.y+1.12,S.z);
    c.m.position.lerp(pickupTarget,1-Math.exp(-dt*13));
   }
   c.m.scale.setScalar(Math.min(1,Math.max(0,c.life*4)));
   if(c.life<=0){root.remove(c.m);chips.splice(i,1)}
  }
  if(hitNode){hitNode.rotation.x=.045*Math.sin(cool*38)*cool/.65;if(!cool)hitNode=null}
  if(workTime>0){
   workTime=Math.max(0,workTime-dt);
   const phase=1-workTime/workDuration,swing=Math.sin(Math.PI*phase);
   if(bones['Arm.R'])bones['Arm.R'].rotation.x=-1.6*swing;
   if(bones['Forearm.R'])bones['Forearm.R'].rotation.x=.25+1.1*swing;
   if(bones['Hand.R'])bones['Hand.R'].rotation.x=-.35*swing;
   if(held)held.rotation.x=1.45-.6*swing;
  }else if(held)held.rotation.x=1.45;
  for(const v of parts){
   if(v.hinge&&v.p.lock&&v.p.open&&Date.now()>v.p.closeAt&&distance(v.p.x,v.p.z)>1.5){v.p.open=false;v.hinge.rotation.y=0;save()}
   if(v.crop&&v.p.planted){const growth=v.p.watered?Math.min(1,Math.max(0,1-(v.p.ready-Date.now())/60000)):0;v.crop.scale.y=.25+.75*growth}
  }
  elapsed+=dt;saveTime+=dt;preview();
  if(elapsed>=1){state.hunger=Math.max(0,state.hunger-elapsed*.035);state.thirst=Math.max(0,state.thirst-elapsed*.055);elapsed=0;
   if((!state.hunger||!state.thirst)&&saveTime>=5)damage(3,'الإرهاق');
   nodes.forEach(n=>{if(!n.m.visible&&Date.now()>=state.depleted[n.id]&&!parts.some(v=>Math.hypot(v.p.x-n.m.position.x,v.p.z-n.m.position.z)<5))n.m.visible=true});

   if(panel)list.querySelector('.sv-stock').innerHTML=stats();
   if(saveTime>=5){saveTime=0;
    if(state.hunger<18||state.thirst<18)notify(state.thirst<18?'العطش مرتفع · اجمع الماء واشرب':'الجوع مرتفع · اجمع الثمار وكُل');save()}
  }
 },onDeck(x,z,y){
  for(const {p} of structures()){
   if((p.kind==='floor'||p.kind==='roof')&&Math.abs(p.y-y)<.05&&Math.abs(p.x-x)<=2.03&&Math.abs(p.z-z)<=2.03)return true;
  }
  return false;
 },surface(x,z,y,base){let h=base;
  for(const {p} of structures()){if(!['stairs','floor','roof','paving','farm','pool'].includes(p.kind)||Math.abs(x-p.x)>2.03||Math.abs(z-p.z)>2.03)continue;
   const [u,v]=local(p,x,z);let top=p.y;
   if(p.kind==='paving')top+=.12;
   if(p.kind==='farm')top+=.24;
   if(p.kind==='pool')top+=(Math.abs(u)>1.8||Math.abs(v)>1.8)?1.3:.08;
   if(p.kind==='roof'){
    const stair=p.landing?p:stairBelow(p);
    if(stair){const [sx,sz]=local(stair,x,z);if(Math.abs(sx)<.86&&sz> -1.53)continue}
   }
   if(p.kind==='stairs'){if(Math.abs(u)>.79)continue;top+=Math.min(3,Math.max(0,Math.ceil((2-v)*3.5)*3/14))}
   if(top<=y+.48)h=Math.max(h,top);
  }return h;
 },collide(pos,rad){
  for(const {p} of structures()){
   if(p.kind==='floor'&&p.y>S.y+.48&&p.y-S.y<2.1){
    const dx=pos.x-p.x,dz=pos.z-p.z,limit=2+rad;
    if(Math.abs(dx)<limit&&Math.abs(dz)<limit){
     if(Math.abs(dx)>Math.abs(dz))pos.x=p.x+Math.sign(dx||1)*limit;
     else pos.z=p.z+Math.sign(dz||1)*limit;
    }
   }
   if(!edge.includes(p.kind)||Math.abs(S.y-p.y)>3||S.y>=p.y+2.95)continue;
   const [x,z]=local(p,pos.x,pos.z);if(Math.abs(x)>2+rad||Math.abs(z)>.11+rad||['door','gate'].includes(p.kind)&&p.open&&Math.abs(x)<.68-rad*.45)continue;
   const shift=(z<0?-1:1)*(.11+rad)-z;pos.x+=shift*Math.sin(p.r*Math.PI/2);pos.z+=shift*Math.cos(p.r*Math.PI/2);
  }
 },action,state};
};
