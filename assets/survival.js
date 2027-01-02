// Four-metre bays and three-metre storeys. Local Z points towards the front.
window.startSurvival=async function({suburb,scene,S,ground,gradePlots=()=>{},water,blocked,damage,hand,bones={},pose,motion,canCarry=()=>true,clearInput=()=>{},editTerrain=()=>{},active,notify:worldNotice}){
 const T=THREE,{recipes,tools,edges:edge}=window.survivalCatalog;
 const names={wood:'خشب',stone:'حجر',food:'ثمار',water:'ماء'};
 const models={},root=new T.Group();root.name='Survival settlement';scene.add(root);
 const loader=new T.GLTFLoader();
 const kit=window.diyar,loading=new Map();
 const buildFinishes=window.FrontierBuildFinishes,finishesReady=buildFinishes?.prepare(T);
 function loadModel(id){
  if(models[id])return Promise.resolve(models[id]);
  if(window.SaudiHome?.plans[id])return Promise.resolve(models[id]=window.SaudiHome.model(T,id));
  if(!loading.has(id))loading.set(id,loader.loadAsync('./assets/survival/'+id+'.glb?v='+(tools[id]?'grips1':kit[id]?'diyar1':'14')).then(async({scene:model})=>{
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
   if(tools[id])window.FieldGrips.finish(T,model,true);
   await finishesReady;buildFinishes?.applyModel(T,model,String(id));
   return models[id]=model;
  }).finally(()=>loading.delete(id)));
  return loading.get(id);
 }
 const ids=[...Object.keys(recipes).filter(id=>id!=='cabana'&&!kit[id]),...Object.keys(tools),'leaf','landing','tree','ore','spring','bush'];
 const pack=loader.loadAsync('./assets/survival/modern.glb?v=1').catch(()=>null);
 const [mitten]=await Promise.all([window.FieldGrips.load(loader),...ids.map(loadModel)]);
 const modern=window.modernKit(T,(await pack)?.scene);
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
 const cloud=window.FrontierLand?.online?window.FrontierLand:null;
 const legacyKey='frontier-settlement-v1',key=cloud?legacyKey+':'+cloud.uid:legacyKey;
 let legacy=[],writing=false,pendingNotice='',activeTarget=cloud?.target;
 if(cloud)try{legacy=JSON.parse(localStorage.getItem(legacyKey))?.parts||[]}catch{}
 let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 // Keep a second committed copy for reloads when the primary save is unavailable.
 let archive=null;
 try{
  archive=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(window.QafarOffline?.active?'qafar-offline-settlements-v1':'frontier-settlements',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('saves');
   request.onsuccess=()=>resolve(request.result);request.onerror=request.onblocked=reject;
  });
  if(cloud&&!legacy.length)legacy=await new Promise(resolve=>{
   const req=archive.transaction('saves').objectStore('saves').get(legacyKey);
   req.onsuccess=()=>resolve(req.result?.parts||[]);req.onerror=()=>resolve([]);
  });
  const backup=await new Promise((resolve,reject)=>{
   const request=archive.transaction('saves').objectStore('saves').get(key);
   request.onsuccess=()=>resolve(request.result);request.onerror=reject;
  });
  if(backup&&Array.isArray(backup.parts)&&(!Array.isArray(saved.parts)||(backup.savedAt||0)>(saved.savedAt||0)))saved=backup;
 }catch{/* The existing local save also works in browsers without IndexedDB. */}
 const state=Object.assign({wood:0,stone:0,food:0,water:0,hunger:90,thirst:90,owned:[],tool:'',coins:0,tiers:{},terrain:[],parts:[],depleted:{},origin:[S.x,S.z]},saved);
 // Account inventory is local. Only the authenticated server snapshot supplies buildings.
 if(cloud){
  state.parts=cloud.initial;
  state.roomEdits??={};state.terrain=state.roomEdits[cloud.room]??=[];
 }
 if(state.communityGiftVersion!==1){
  for(const resource of ['coins','wood','stone','food','water']){
   const balance=Number.isFinite(state[resource])?state[resource]:0;
   state[resource]=balance+2000000;
  }
  state.communityGiftVersion=1;
  try{localStorage.setItem(key,JSON.stringify(cloud?{...state,parts:[]}:state))}catch{worldNotice('تعذّر حفظ الهدية في المتصفح')}
 }
 state.tiers??={};state.terrain??=[];state.coins=Number.isFinite(state.coins)?state.coins:0;
 state.terrain.forEach(editTerrain);
 const outdoor=['fence','gate','farm','pool','paving','pergola','cabana'];
 const toolTier=id=>Math.min(5,Math.max(1,Number(state.tiers[id])||1));
 const parts=[],nodes=[],chips=[],weatherCovers=[];
 const design=window.createDiyarBuild({S,edge,structures,ground,water,blocked,nodes,t:(a,b)=>window.GameI18n.t(a,b)});
 const {ready,decor,inside}=design;
 let moving=null,range=0,requestId=0;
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
 let hitNode=null,workTime=0,workDuration=.65,melee=false;
 function swingTool(){
  if(!held?.visible||workTime>0)return;
  melee=true;workDuration=workTime=.51;
 }
 function work(x,z){melee=false;S.fa=Math.atan2(x-S.x,z-S.z);workDuration=.65/(1+(toolTier(state.tool)-1)*.2);workTime=workDuration}
 let joinPools=true,kind='',rotation=0,level=0,ghost=null,held=null,cool=0,elapsed=0,saveTime=0,panel=false,warning=false;
 function save(){
  if(writing)return;
  state.savedAt=Date.now();
  const cache=cloud?{...state,parts:[],terrain:[]}:state;
  let primary=false;
  try{localStorage.setItem(key,JSON.stringify(cache));primary=true}catch{}
  const failed=()=>{if(!primary&&!warning){worldNotice('تعذّر حفظ المستوطنة في المتصفح');warning=true}};
  try{
   if(!archive){failed();return}
   const tx=archive.transaction('saves','readwrite');
   tx.onabort=failed;tx.objectStore('saves').put(cache,key);
  }catch{failed()}
 }
 save();
 function mesh(id,x,y,z,r=0,finish){
  const m=modern.model(id,finish)||models[id].clone(true);m.position.set(x,y,z);m.rotation.y=r*Math.PI/2;root.add(m);return m;
 }
 const tileMat=new T.MeshStandardMaterial({color:0x56b6ba,roughness:.32});
 const capMat=new T.MeshStandardMaterial({color:0xe7d7af,roughness:.66});
 const steelMat=new T.MeshStandardMaterial({color:0xb8c7c9,metalness:.78,roughness:.23});
 const ripplePixels=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const u=x*Math.PI/32,v=y*Math.PI/32,index=(x+64*y)*4;
  const shade=128+48*Math.sin(3*u+2*v+Math.sin(v))+26*Math.sin(u-4*v);
  ripplePixels.fill(shade,index,index+3);ripplePixels[index+3]=255;
 }
 const ripples=new T.DataTexture(ripplePixels,64,64,T.RGBAFormat);
 ripples.wrapS=ripples.wrapT=T.RepeatWrapping;ripples.magFilter=T.LinearFilter;ripples.needsUpdate=true;
 const cushion=new T.MeshStandardMaterial({color:0x368e91,roughness:.84});
 await finishesReady;
 // Newly generated construction pieces use the same physical archive finishes.
 buildFinishes?.applyMaterial(T,tileMat,'tile',{detailOnly:true,normalScale:.24});
 buildFinishes?.applyMaterial(T,capMat,'rock',{detailOnly:true,bumpScale:.024});
 buildFinishes?.applyMaterial(T,steelMat,'metal',{detailOnly:true,normalScale:.23});
 buildFinishes?.applyMaterial(T,cushion,'fabric',{detailOnly:true,normalScale:.18,keepRoughness:true});
 const unit=new T.BoxGeometry(1,1,1);
 function block(parent,mat,x,y,z,w,h,d){
  const part=new T.Mesh(unit,mat);part.position.set(x,y,z);part.scale.set(w,h,d);parent.add(part);return part;
 }
 models.cabana=models.pergola.clone(true);
 for(const side of [-1,1]){
  for(let slat=0;slat<13;slat++)block(models.cabana,capMat,side*1.72,1.35,(slat-6)*.25,.08,2.52,.085);
  block(models.cabana,cushion,side*1.68,2.65,0,.24,.22,3.55);
 }
 function poolInterior(p,x,z){
  const dx=x-p.x,dz=z-p.z;
  if(Math.abs(dx)>2||Math.abs(dz)>2)return false;
  return !(p.sides||[]).some(([a,b])=>a*dx+b*dz>1.78);
 }
 function poolAt(x,z,y){
  for(const {p} of structures())if(p.kind==='pool'&&y<p.y+1.65&&y>p.y-.25&&poolInterior(p,x,z))return p;
  return null;
 }
 function rebuildPools(){
  const pools=Array.from(structures()).filter(v=>v.p.kind==='pool');
  for(const {p,m} of pools){
   const shell=m.userData.shell;if(!shell)continue;
   while(shell.children.length)shell.remove(shell.children[0]);p.sides=[];
   block(shell,tileMat,0,.05,0,4,.1,4);
   for(let line=-1.5;line<=1.5;line+=.5){
    block(shell,capMat,line,.103,0,.014,.006,4);
    block(shell,capMat,0,.103,line,4,.006,.014);
   }
   for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(p.join&&pools.some(({p:q})=>q.join&&q.x===p.x+4*a&&q.z===p.z+4*b&&Math.abs(q.y-p.y)<.03))continue;
    p.sides.push([a,b]);
    block(shell,tileMat,a*1.94,.65,b*1.94,a?.12:4,1.3,b?.12:4);
    block(shell,capMat,a*1.89,1.32,b*1.89,a?.22:4,.08,b?.22:4);
   }
   const side=p.sides[0];if(!side)continue;
   const [a,b]=side,rail=new T.Group();rail.rotation.y=Math.atan2(a,b);shell.add(rail);
   for(const x of [-.32,.32])block(rail,steelMat,x,1.08,1.61,.06,1.42,.06);
   for(const y of [.45,.75,1.05,1.74])block(rail,steelMat,0,y,1.61,.7,.06,.06);
  }
 }
 function styleHouse(model,p){
  if(p.kind!=='dar24'||p.finish)return;
  const home=window.SaudiHome;
  const n=home.finishes.length,k=5*Math.round(p.x/4)+7*Math.round(p.z/4);
  home.style(model,((k%n)+n)%n,p.grade);
 }
 function attach(p,collection=parts,variant=p.kind){
  // Remote and restored pieces reserve their footprint during streaming.
  const m=models[variant]?mesh(variant,p.x,p.y,p.z,p.r,p.finish):new T.Group();
  const record={p,m,own:collection===parts,...design.shapes(p)};
  if(models[variant])styleHouse(m,p);
  if(!models[variant]){
   m.position.set(p.x,p.y,p.z);m.rotation.y=p.r*Math.PI/2;root.add(m);
   loadModel(variant).then(model=>{
    if(!m.parent)return;
    const instance=model.clone(true);styleHouse(instance,p);
    m.add(instance);if(p.grade)reinforce(record);
   }).catch(()=>worldNotice(window.GameI18n.t('تعذر تحميل قطعة البناء','Failed to load a building piece')));
  }

  if(['door','gate','najdDoor'].includes(p.kind)){
   const hinge=modern.model('leaf',p.finish)||models.leaf.clone(true);hinge.position.set(-.67,0,-.09);m.add(hinge);record.hinge=hinge;hinge.rotation.y=p.open?-Math.PI/2:0;
  }
  if(p.kind==='pool'){
   for(const child of m.children)child.visible=false;
   m.rotation.y=0;const shell=new T.Group();m.userData.shell=shell;m.add(shell);
   const water=new T.Mesh(new T.PlaneGeometry(4,4),new T.MeshStandardMaterial({color:0x28bace,bumpMap:ripples,bumpScale:.035,transparent:true,opacity:.65,roughness:.18,metalness:.25,side:T.DoubleSide}));
   water.rotation.x=-Math.PI/2;water.position.y=1.12;m.add(water);
  }
  if(['pergola','cabana'].includes(p.kind)){for(const x of [-1.25,1.25]){block(m,capMat,x,.23,0,.72,.46,2.2);block(m,cushion,x,.51,0,.76,.14,2.24);block(m,cushion,x+Math.sign(x)*.32,.78,0,.14,.48,2.24)}}
  if(p.kind==='farm'){
   record.crop=new T.Group();m.add(record.crop);
   for(let i=0;i<9;i++){const tree=i===4;const plant=models[tree?'tree':'bush'].clone(true);plant.scale.setScalar(tree?.60:.38);plant.position.set(i%3-1,.25,Math.floor(i/3)-1);record.crop.add(plant)}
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
   root.remove(record.m);record.m=mesh(variant,p.x,p.y,p.z,rotation,p.finish);
   record.variant=variant;record.rotation=rotation;if(p.grade)reinforce(record);
  }
 }
 function reinforce({m,p}){
  if(['pergola','cabana','paving','floor'].includes(p.kind)){
   for(let grade=1;grade<=p.grade;grade++){
    const name='inlay-'+grade;if(m.getObjectByName(name))continue;
    const trim=new T.Group();trim.name=name;m.add(trim);
    const high=['pergola','cabana'].includes(p.kind);
    for(const side of [-1,1])block(trim,steelMat,side*(1.86-grade*.055),high?2.63:.14,0,.025,.022,3.72);
   }
  }
  m.traverse(o=>{if(o.isMesh){const tint=mat=>{const v=mat.clone();v.color.copy(v.userData.baseColor||v.color);v.userData.baseColor=v.color.clone();v.color.multiplyScalar(Math.pow(.85,p.grade||1));v.metalness=Math.max(.22,v.metalness);return v};o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material)}})
 }
 const visitors=new Map();
 // Older pools were placed on top of the sand.
 for(const p of state.parts){
  if(p.kind==='pool'&&!p.sunken){p.y-=1.27;p.sunken=true}
 }
 state.parts.filter(p=>Object.hasOwn(recipes,p.kind)).forEach(p=>{if(p.lock)p.open=false;attach(p)});refreshLandings();refreshSites();
 const distance=(x,z)=>Math.hypot(S.x-x,S.z-z);
 const nearest=(arr,limit)=>arr.filter(v=>v.m.visible&&Math.abs(S.y-v.m.position.y)<3.2&&distance(v.m.position.x,v.m.position.z)<limit).sort((a,b)=>distance(a.m.position.x,a.m.position.z)-distance(b.m.position.x,b.m.position.z))[0];
 for(let i=0;i<84;i++){
  const a=i*2.39996,r=4+Math.pow(i,.85)*2.5,x=state.origin[0]+Math.sin(a)*r,z=state.origin[1]+Math.cos(a)*r;
  if(water(x,z)||blocked(x,z,3)||parts.some(v=>inside(v.area,x,z,3)))continue;
  if([[3,0],[-3,0],[0,3],[0,-3]].some(([dx,dz])=>water(x+dx,z+dz)||blocked(x+dx,z+dz,1)||Math.abs(ground(x+dx,z+dz)-ground(x,z))>1.2))continue;
  const type=['tree','ore','bush','spring','tree','ore','bush'][i%7];
  const m=mesh(type,x,ground(x,z),z,i%4);m.userData.resource=type;m.rotation.y=i*2.39996;nodes.push({m,id:i,type,hits:0});m.visible=!(state.depleted[i]>Date.now());
 }
 function equip(id){
  if(held)held.removeFromParent?held.removeFromParent():hand.remove(held);
  held=null;workTime=0;state.tool=id;
  if(tools[id]&&models[id])held=window.FieldGrips.mountTool(T,models[id].clone(),hand,mitten,id);
 }
 equip(state.tool);
 const t=(ar,en)=>window.GameI18n.t(ar,en);
 const labels={najdWall:'Najdi parapet wall',najdDoor:'Najdi entrance',rawshan:'Hejazi rawshan',cabana:'Garden cabana',fence:'Fence',gate:'Garden gate',farm:'Farm bed',pool:'Pool',paving:'Garden paving',pergola:'Pergola',floor:'Foundation',wall:'Wall',door:'Doorway',window:'Window',stairs:'Stairs',roof:'Roof deck',bench:'Workbench',axe:'Axe',pick:'Pickaxe',hammer:'Hammer',sickle:'Sickle',shovel:'Shovel',mallet:'Mallet',saw:'Saw',wood:'Wood',stone:'Stone',food:'Berries',water:'Water'};
 const paths={
  decor:'M6 13V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v6M6 11H3v7h18v-7h-3v3H6ZM6 18v3m12-3v3',
  ready:'M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7',
  move:'M2 12h20M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3',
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
 const label=k=>t((recipes[k]||tools[k]||[names[k]])[0],kit[k]?.en||labels[k]||k);
 const image=k=>'<img alt="" draggable="false" src="./assets/survival/previews/'+(k==='cabana'?'pergola':k)+'.webp'+(tools[k]?'?v=grips1':window.SaudiHome?.plans[k]?'?v=fahd1':'')+'">';
 const ui=document.createElement('section');ui.id='survivalUI';ui.dir=t('rtl','ltr');ui.dataset.noI18n='';document.body.append(ui);
 const camp=t('مخيم البقاء','Field camp'),interact=t('تفاعل','Interact');
 ui.innerHTML='<div class="sv-bar">'+button('menu',icon('camp')+'<span>'+camp+'</span>')+button('use',icon('use')+'<span>'+interact+'</span>')+'</div><div class="sv-placing" hidden>'+button('place',icon('check')+t('تثبيت','Place'))+button('rotate',icon('rotate')+t('تدوير','Rotate'))+button('join','')+button('level','')+button('range','')+button('cancel',icon('close'),'aria-label="'+t('إلغاء','Cancel')+'"')+'</div><section class="sv-menu" aria-label="'+camp+'" hidden></section>';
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
  const clear=!water(x,z)&&!blocked(x,z,7)&&!Array.from(structures()).some(v=>inside(v.area,x,z,6))&&!nodes.some(v=>v.m.visible&&Math.hypot(v.m.position.x-x,v.m.position.z-z)<6);
  return {x,z,clear};
 }
 function updateInteraction(){
  const canDig=active()&&!panel&&!kind&&state.tool==='shovel'&&groundTarget().clear;groundControls.forEach(b=>b.hidden=!canDig);
  const n=nearest(nodes,4),door=nearest(parts.filter(v=>v.hinge),2.7);
  const farm=nearest(parts.filter(v=>v.p.kind==='farm'),3);
  const part=!n&&['hammer','mallet'].includes(state.tool)?nearbyPart(3):null;
  useButton.hidden=!active()||panel||!!kind||!(n||door||part||farm);
  use.textContent=door&&(!n||distance(door.p.x,door.p.z)<distance(n.m.position.x,n.m.position.z))?
   (door.p.open?t('إغلاق الباب','Close door'):t('فتح الباب','Open door')):
   farm?(!farm.p.planted?t('زراعة','Plant'):!farm.p.watered?t('ري المحصول','Water crops'):t('حصاد','Harvest')):n?({tree:t('قطع خشب','Chop'),ore:t('كسر صخر','Mine'),bush:t('جمع ثمار','Gather'),spring:t('تعبئة ماء','Refill')})[n.type]:
   t('تفكيك القطعة','Break structure');
  useButton.classList.toggle('sv-chop',use.textContent===t('قطع خشب','Chop'));
 }
 let tab='build',selected='floor',feedback='';
 function notify(text){
  if(writing){pendingNotice=text;return}
  if(!panel){worldNotice(text);return}
  feedback=text;window.FrontierVoices?.notify(text);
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
  hotbar.innerHTML=button('hands',window.fieldIcon('hand'),'aria-label="'+t('يد','Hand')+'" aria-pressed="'+(!state.tool&&!window.arsenal?.equipped)+'"')+state.owned.filter(id=>tools[id]).map((id,i)=>button('tool-'+id,image(id)+'<small dir="ltr">'+(i+1)+' <em>★'+toolTier(id)+'</em></small>','title="'+label(id)+'" aria-label="'+label(id)+'" aria-pressed="'+(state.tool===id)+'"')).join('')+button('menu',icon('camp'),'aria-label="'+camp+'"');
 }
 hotbar.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.a==='hands')window.arsenal?.holster();action(b.dataset.a)};
 renderHotbar();
 function toolGuide(id){
  const tier=toolTier(id),count=tier+2,power=tier+1;
  const guide={
   axe:t(`جهّز الفأس واقترب من شجرة واضغط قطع خشب. كل ضربة تجمع ${count} خشب بقوة ${power}.`,`Equip near a tree and press Chop. Each hit gathers ${count} wood with ${power} breaking power.`),
   saw:t(`اصنع المنشار قرب منضدة الصناعة. عند الشجرة اضغط قطع خشب لجمع ${count+1} خشب بقوة ${power}.`,`Craft near a workbench. Press Chop beside a tree for ${count+1} wood with ${power} breaking power.`),
   pick:t(`عند الصخرة اضغط كسر صخر. كل ضربة تجمع ${count} حجر بقوة ${power}.`,`Press Mine beside a rock for ${count} stone with ${power} breaking power.`),
   shovel:t(`على أرض خالية اضغط حفر لخفضها ${tier*.25} متر أو تسوية لبسطها. عند الصخور تجمع ${count} حجر للضربة.`,`On clear ground, dig down ${tier*.25} m or level the ground. Mine rocks for ${count} stone per hit.`),
   sickle:t(`عند الشجيرة اضغط جمع ثمار. كل ضربة تجمع ${count} ثمار بقوة ${power}.`,`Press Gather beside a bush for ${count} berries with ${power} breaking power.`),
   hammer:t(`اقترب من قطعتك واضغط تفكيك لإلحاق ${2*tier} ضرر للضربة. لتقويتها اختر تقوية قطعة من قائمة المخيم.`,`Strike your structure for ${2*tier} damage or select Reinforce in the camp menu.`),
   mallet:t(`اصنعها قرب المنضدة. عند قطعتك تفكّك بقوة ${3*tier} للضربة، أو اختر تقوية قطعة من المخيم.`,`Craft near a workbench. Strike your structure for ${3*tier} damage or select Reinforce in camp.`)
  };
  return guide[id];
 }
 let studio=null,placementFinish=0;
 function nearbyFinishes(){
  return parts.filter(({p})=>modern.supports(p.kind)&&distance(p.x,p.z)<4&&Math.abs(p.y-S.y)<3.2)
   .sort((a,b)=>distance(a.p.x,a.p.z)-distance(b.p.x,b.p.z));
 }
 function showStudio(){
  const {target,id,type,choices}=studio,old=target?.p.finish||0;
  const cost=modern.price(id,old),low=state.coins<cost;
  const names=[t('عاجي','Ivory'),t('فحمي','Charcoal'),t('رملي','Sand'),t('زمردي','Emerald'),t('أزرق','Blue'),t('عنابي','Burgundy')];
  const option=(a,name,on)=>button(a,name,'aria-pressed="'+on+'"');
  const pickers=choices.map(({p},i)=>option('edit-'+i,label(p.kind)+' · '+distance(p.x,p.z).toFixed(1)+'m',choices[i]===target)).join('');
  const colors=modern.palette.map((color,i)=>button('dye-'+i,'','style="background:'+color+'" aria-label="'+names[i]+'" aria-pressed="'+(id>0&&(id-1)%6===i)+'"')).join('');
  list.innerHTML='<header><h2>'+t('استوديو التشطيبات','Finish studio')+'</h2>'+button('back',t('رجوع','Back'))+'</header><div class="sv-stock">'+stats()+'</div>'+
   '<div class="finish-list">'+option('fresh',t('جديد · ','New · ')+label(selected),!target)+pickers+'</div>'+
   '<div class="finish-body"><div class="finish-view"></div><div class="finish-controls"><strong>'+label(type)+' · '+(target?t('تجديد','Renovate'):t('بناء جديد','New build'))+'</strong>'+
   '<div>'+option('style-0',t('أصلي','Original'),!id)+option('style-1',t('رخام','Marble'),id>0&&id<=6)+option('style-2',t('معدن','Metal'),id>6)+'</div>'+
   (id?'<div class="finish-swatches">'+colors+'</div>':'')+
   '<div class="sv-price">'+(target?'':amount('wood',recipes[type][1])+amount('stone',recipes[type][2]))+' '+cost+' '+t('عملة','coins')+'</div>'+
   button(target?'renovate':'design-place',low?t('عملات غير كافية','Not enough coins'):target?(id===old?t('مطبّق','Applied'):t('تأكيد التجديد','Confirm renovation')):t('معاينة على الأرض','Preview on site'),low||target&&id===old?'disabled':'')+
   '<small>'+t('التكلفة لكل قطعة عند التأكيد','Charged per piece on confirmation')+'</small></div></div><div class="sv-feedback" role="status"></div>';
  list.querySelector('.sv-feedback').textContent=feedback;
  const object=modern.model(type,id)||models[type].clone();
  if(['door','gate'].includes(type)){
   const leaf=modern.model('leaf',id)||models.leaf.clone();
   leaf.position.set(-.67,0,-.09);object.add(leaf);
  }
  modern.preview(list.querySelector('.finish-view'),object);
 }
 function renovate(){
  if(!studio?.target)return;
  const {target:v,id}=studio;
  if(!nearbyFinishes().includes(v)||cloud?.assisting){studio=null;render();notify(t('اقترب من قطعتك','Approach your piece'));return}
  const price=modern.price(id,v.p.finish);
  if(state.coins<price||id===(v.p.finish||0))return;
  state.coins-=price;
  if(id)v.p.finish=id;else delete v.p.finish;
  root.remove(v.m);parts.splice(parts.indexOf(v),1);
  attach(v.p);refreshLandings();studio=null;save();render();
  notify(t('تم تجديد القطعة','Renovation complete'));
 }
 function render(){renderHotbar();
  list.hidden=!panel;placing.hidden=!kind;ui.classList.toggle('sv-open',panel);
  if(!panel)return;
  if(studio)return showStudio();
  const focus=list.contains(document.activeElement)?document.activeElement.dataset.a:null;
  const offset=list.dataset.tab===tab?list.querySelector('.sv-grid')?.scrollTop||0:0;
  list.dataset.tab=tab;
  const building=['build','decor','ready'].includes(tab),catalog=building?recipes:tools,inventory=tab==='pack';
  const cafe=inventory?(window.FrontierTerminal?.SHOP||[]).filter(p=>(state.airportFood?.[p.id]||0)>0):[],cafeItem=k=>cafe.find(p=>'cafe-'+p.id===k);
  const keys=inventory?[...resources,...cafe.map(p=>'cafe-'+p.id)]:Object.keys(catalog).filter(id=>tab==='ready'?ready(id):tab==='decor'?decor(id):(!decor(id)&&!ready(id))||(tab==='build'&&!!window.SaudiHome?.plans[id]));
  if(!keys.includes(selected))selected=keys[0];
  const art=k=>cafeItem(k)?'<span style="font-size:clamp(32px,6vw,64px)">'+cafeItem(k).icon+'</span>':image(inventory?resourceArt[k]:k);
  const itemLabel=k=>cafeItem(k)?.name||label(k);
  const owned=tab==='tools'&&state.owned.includes(selected);
  const cards=keys.map(k=>button('select-'+k,art(k)+'<span>'+itemLabel(k)+'</span>','aria-pressed="'+(k===selected)+'"')).join('');
  const cost=inventory?(cafeItem(selected)?'<b>'+state.airportFood[cafeItem(selected).id]+' ×</b>':amount(selected,state[selected])):owned?icon('check')+t('مملوك','Owned'):amount('wood',catalog[selected][1])+amount('stone',catalog[selected][2]);
  let primary='';
  if(inventory){
   if(cafeItem(selected))primary=button('consume-cafe-'+cafeItem(selected).id,t(cafeItem(selected).resource==='food'?'تناول المنتج':'اشرب المنتج','Use item'));
   else if(selected==='food'||selected==='water')primary=button(selected==='food'?'eat':'drink',icon(selected)+t(selected==='food'?'أكل':'شرب',selected==='food'?'Eat':'Drink'));
  }else primary=button((building?'build-':'tool-')+selected,icon(building?'build':'tools')+(building?t('معاينة البناء','Place on map'):owned?(state.tool===selected?t('مجهّز','Equipped'):t('تجهيز','Equip')):t('صناعة وتجهيز','Craft & equip')));
  if(building&&modern.supports(selected)&&!cloud?.assisting)primary+=button('studio',t('تشطيبات وتجديد','Finishes & upgrades'));
  const spec=kit[selected];
  const size=spec?'<small dir="ltr" class="sv-size">'+spec.w+' × '+spec.d+' m</small>':'';
  const tabs=[['build','البناء','Build'],['decor','الأثاث','Furniture'],['ready','مباني جاهزة','Prefabs'],['tools','الأدوات','Tools'],['pack','المخزون','Supplies']];
  const footer=tab==='ready'?'<span class="sv-tip">'+t('مدخل مفتوح · أثاث مدمج ثابت','Open entrance · Built-in furnishings')+'</span>':tab==='decor'?button('move',icon('move')+t('نقل أقرب قطعة','Move nearest')):button('lock',t('قفل الباب','Door lock'))+button('dig',t('حفر','Dig'))+button('level-ground',t('تسوية','Level ground'));
  if(owned){
   const tier=toolTier(selected),price=5*(tools[selected][1]+tools[selected][2])*tier;
   primary+='<span>'+t('قوة','Power')+' '+tier+'/5</span>';
   if(tier<5)primary+=button('improve-'+selected,t('ترقية','Upgrade')+' · '+(tier*20)+' '+t('عملة','coins'));
   primary+=button('sell-'+selected,t('بيع','Sell')+' · '+price);
  }
  const team=cloud?button('team',cloud.assisting?t('تساعد ','Helping ')+cloud.target:t('فريق البناء','Build team'),cloud.assisting?'class="helping"':''):'';
  list.innerHTML='<header><div class="sv-brand">'+icon('camp')+'<h2>'+camp+'</h2></div>'+team+button('menu',icon('close'),'aria-label="'+t('إغلاق','Close')+'"')+'</header><div class="sv-stock">'+stats()+'</div><nav>'+tabs.map(([k,a,e])=>button('tab-'+k,icon(k)+t(a,e),'aria-pressed="'+(k===tab)+'"')).join('')+'</nav><div class="sv-body"><div class="sv-grid">'+cards+'</div><article><div class="sv-stage">'+art(selected)+size+'</div><h3>'+itemLabel(selected)+'</h3>'+(tab==='tools'?'<p class="sv-guide">'+toolGuide(selected)+'</p>':'')+'<div class="sv-price">'+cost+'</div><div class="sv-primary">'+primary+'</div></article></div><footer><span class="sv-feedback" role="status"></span>'+footer+button('upgrade',icon('repair')+t('تقوية قطعة','Reinforce'))+button('remove',icon('remove')+t('تفكيك قطعة','Dismantle'))+'</footer>';
  list.querySelector('.sv-feedback').textContent=feedback;
  list.querySelector('.sv-grid').scrollTop=offset;
  const nav=list.querySelector('nav'),current=nav.querySelector('[aria-pressed=true]');
  nav.scrollLeft+=current.getBoundingClientRect().left-nav.getBoundingClientRect().left+(current.offsetWidth-nav.clientWidth)/2;
  if(focus)list.querySelector('[data-a="'+focus+'"]')?.focus({preventScroll:true});
 }
 function nearbyFurniture(limit){
  return nearest(parts.filter(v=>decor(v.p.kind)&&Math.abs(v.p.y-S.y)<1.6),limit);
 }
 function nearbyPart(limit){
  const furnishing=nearbyFurniture(limit);
  if(furnishing)return furnishing;
  return nearest(parts.filter(v=>!ready(v.p.kind)),limit)||parts.find(v=>ready(v.p.kind)&&inside(v.area,S.x,S.z,1.6));
 }
 function closeBuild(){
  requestId++;hint.hidden=true;
  if(ghost)root.remove(ghost);
  if(moving)moving.m.visible=true;
  placementFinish=0;moving=null;ghost=null;kind='';level=0;render();
 }
 const ghostMat=new T.MeshBasicMaterial({color:0x72edac,transparent:true,opacity:.52,depthWrite:false,depthTest:false});
 const kitGhost=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.79,side:T.DoubleSide});
 const outline=new T.LineSegments(new T.EdgesGeometry(unit),new T.LineBasicMaterial({depthTest:false,transparent:true}));
 outline.renderOrder=15;
 async function pick(id,existing=null,finish=0){
  if(!Object.hasOwn(recipes,id))return;
  const ticket=++requestId;
  if(!models[id]){
   notify(t('جارٍ تحميل المجسم…','Loading model…'));
   try{await loadModel(id)}catch{
    if(ticket===requestId)notify(t('تعذّر التحميل، أعد المحاولة','Model unavailable, try again'));
    return;
   }
  }
  if(ticket!==requestId||!active())return;
  panel=false;closeBuild();placementFinish=finish;kind=id;moving=existing;
  if(moving){moving.m.visible=false;rotation=moving.p.r}
  else if(ready(kind)||decor(kind))rotation=((Math.round(S.fa/(Math.PI/2))+2)%4+4)%4;
  range=kind==="dar24"?18:ready(kind)?8:2.25;
  ghost=mesh(id,0,0,0,0,finish);
  if(finish&&['door','gate'].includes(id)){
   const leaf=modern.model('leaf',finish);leaf.position.set(-.67,0,-.09);ghost.add(leaf);
  }
  ghost.traverse(o=>{if(o.isMesh){o.material=kit[id]?kitGhost:ghostMat;o.renderOrder=12;o.castShadow=false}});
  if(kit[id]){
   outline.scale.set(kit[id].w,.035,kit[id].d);outline.position.y=.042;ghost.add(outline);
  }
  render();preview();
 }
 function target(){
  const result=candidate();
  if(state.coins<modern.price(placementFinish))result.reason=t('عملات غير كافية','Not enough coins');
  if(cloud&&design.reserved(result.p))result.reason=cloud.message("occupied");
  return result;
 }
 function candidate(){
  if(ready(kind)||decor(kind))return design.place(kind,rotation,range,moving);
  const ax=S.x+Math.sin(S.fa)*3.3,az=S.z+Math.cos(S.fa)*3.3;
  const x=Math.round(ax/4)*4,z=Math.round(az/4)*4;
  const base=state.parts.find(p=>p.kind==='floor'&&p.x===x&&p.z===z);
  const neighbors=state.parts.filter(p=>['floor','pool'].includes(p.kind)&&Math.abs(p.x-x)+Math.abs(p.z-z)===4);
  const plotHeight=p=>p.kind==='pool'?p.y+1.24:p.y-.24;
  const paving=state.parts.find(q=>q.kind==='paving'&&q.cellX===x&&q.cellZ===z);
  const stacks=q=>q.kind==='paving'&&['floor','pergola','cabana'].includes(kind);
  const graded=kind==='pool'||kind==='floor';
  const grade=paving&&kind==='floor'?paving.y+.12:neighbors.length?plotHeight(neighbors[0]):ground(x,z);
  const y=graded?grade+(kind==='pool'?-1.24:.24):['pergola','cabana'].includes(kind)&&paving?paving.y+.12:outdoor.includes(kind)?ground(x,z)+.03:base?.y??ground(x,z)+.24;
  const deck=kind==='roof'?level+1:level;
  const p={kind,x,y:y+3*deck,z,r:rotation,cellX:x,cellZ:z,level:deck,grade:0};
  if(placementFinish)p.finish=placementFinish;
  if(kind==='pool'){p.sunken=true;p.join=joinPools};
  if(edge.includes(kind)){p.x+=2*Math.sin(rotation*Math.PI/2);p.z+=2*Math.cos(rotation*Math.PI/2)}
  let reason='';
  if(water(x,z)||blocked(x,z,2.9)||nodes.some(n=>n.m.visible&&Math.hypot(n.m.position.x-x,n.m.position.z-z)<4))reason='اختر أرضًا خالية ومستوية';
  if(graded){
   for(const build of visitors.values())if(build.records.some(({p:q})=>Math.abs(q.x-x)<4&&Math.abs(q.z-z)<4))reason=t('المكان مشغول','Space occupied');
   if(blocked(x,z,5.7)||[[4,4],[-4,4],[4,-4],[-4,-4]].some(([dx,dz])=>water(x+dx,z+dz)))reason=t('ابتعد عن الطريق أو الماء','Move away from roads or water');
   if(neighbors.some(q=>Math.abs(plotHeight(q)-grade)>.01))
    reason=t('سوِّ الأرض قبل تمديد الأساس','Level the ground before extending the foundation');
   if(state.parts.some(q=>!stacks(q)&&outdoor.includes(q.kind)&&q.cellX===x&&q.cellZ===z))reason=t('المكان مشغول','Space occupied');
  }
  if(kind!=='floor'&&!outdoor.includes(kind)&&!base)reason='ابنِ أساسًا هنا أولًا';
  if((kind==='floor'||outdoor.includes(kind))&&level)reason='الأساس في الطابق الأرضي';
  if(level&&!state.parts.some(q=>q.kind==='roof'&&q.cellX===x&&q.cellZ===z&&q.level===level))reason='ابنِ أرضية الطابق أولًا';
  if(kind==='roof'&&!state.parts.some(q=>edge.includes(q.kind)&&q.cellX===x&&q.cellZ===z&&q.level===level))reason='السطح يحتاج جدارًا تحته';
  if(outdoor.includes(kind)&&!edge.includes(kind)&&state.parts.some(q=>!stacks(q)&&q.cellX===x&&q.cellZ===z))reason='المكان مشغول';
  if(state.parts.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.12&&Math.abs(q.y-p.y)<.15&&(edge.includes(kind)?edge.includes(q.kind):q.kind===kind||(['stairs','bench'].includes(kind)&&['stairs','bench'].includes(q.kind)))))reason='المكان مشغول';
  if(design.conflicts(p))reason=t('المكان مشغول','Space occupied');
  if(distance(p.x,p.z)>7||Math.abs(S.y-p.y)>6.5)reason='اقترب من مكان البناء';
  return {p,reason};
 }
 const hint=document.createElement('div');
 hint.className='sv-build-hint';
 hint.hidden=true;placing.after(hint);
 let previewTime=0,previewX,previewZ,previewY,previewAngle;
 function preview(frame=false){
  if(!ghost)return;
  // A villa samples 15 locations. Avoid repeating that work while standing
  // still. Buttons and the final placement always check the latest world.
  if(frame&&ready(kind)){
   const now=performance.now();
   if(now-previewTime<175&&previewX===S.x&&previewZ===S.z&&previewY===S.y&&Math.abs(previewAngle-S.fa)<.00001)return;
   previewTime=now;previewX=S.x;previewZ=S.z;previewY=S.y;previewAngle=S.fa;
  }
  const {p,reason}=target();
  ghost.position.set(p.x,p.y,p.z);ghost.rotation.y=p.r*Math.PI/2;
  ghostMat.color.setHex(reason?0xfb766d:0x72edac);
  outline.material.color.copy(ghostMat.color);
  kitGhost.color.setHex(reason?0xff6868:0xe5fff3);
  const confirm=placing.querySelector('[data-a=place]');
  let fee=confirm.querySelector('small');
  if(placementFinish&&!fee){fee=document.createElement('small');confirm.append(fee);fee.textContent=modern.price(placementFinish)+' '+t('عملة','coins')}
  if(!placementFinish&&fee)fee.remove();
  if(confirm.disabled!==!!reason)confirm.disabled=!!reason;
  if(placing.title!==reason)placing.title=reason;
  if(hint.hidden!==!reason)hint.hidden=!reason;
  if(hint.textContent!==reason)hint.textContent=reason;
  const fine=ready(kind)||decor(kind);
  function option(key,visible,value){
   const b=placing.querySelector('[data-a='+key+']');
   if(b.hidden===visible)b.hidden=!visible;
   if(visible&&b.textContent!==value)b.textContent=value;
  }
  option('join',kind==='pool',joinPools?t('متصل','Joined'):t('منفصل','Separate'));
  option('level',!fine&&kind!=='floor'&&!outdoor.includes(kind),t('الطابق ','Level ')+level);
  option('range',fine,t('بُعد ','Reach ')+range+t('م','m'));
 }
 function pay(w,s){if(state.wood<w||state.stone<s){notify('تحتاج '+w+' خشب و'+s+' حجر');return false}state.wood-=w;state.stone-=s;return true}
 function strike(part){
  const hp=part.p.hp??(5+5*(part.p.grade||0));
  part.p.hp=hp-(state.tool==='mallet'?3:2)*toolTier(state.tool);
  if(part.p.hp>0){notify('متانة القطعة '+part.p.hp);save();return}
  dismantle(part);save();render();
 }
 function dismantle(v){
  const top=design.height(v);
  if(top!=null&&parts.some(w=>decor(w.p.kind)&&Math.abs(top-w.p.y)<.015&&design.overlap(v.area,w.area))){
   v.p.hp=1;notify(t('انقل الأثاث المضاف أولًا','Move the added furniture first'));return;
  }
  if(ready(v.p.kind)&&!confirm(t('تفكيك المبنى بالكامل مع مفروشاته؟','Dismantle the entire building and its furnishings?'))){
   v.p.hp=Math.max(v.p.hp??5,1);return;
  }
  if(edge.includes(v.p.kind)&&state.parts.some(p=>p.kind==='roof'&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level===v.p.level+1)&&
   !state.parts.some(p=>p!==v.p&&edge.includes(p.kind)&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level===v.p.level)){
   v.p.hp=1;notify('فكك السطح قبل آخر جدار داعم');return
  }
  if(['floor','roof','paving'].includes(v.p.kind)&&state.parts.some(p=>p!==v.p&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level>=v.p.level&&!(v.p.kind==='floor'&&p.kind==='paving'))){
   v.p.hp=1;notify('فكك القطع فوقها أولًا');return
  }
  state.wood+=Math.floor(recipes[v.p.kind][1]*(v.p.grade?.75:.5));state.stone+=v.p.grade?1:0;
  root.remove(v.m);parts.splice(parts.indexOf(v),1);state.parts.splice(state.parts.indexOf(v.p),1);refreshSites();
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
 async function gather(){
  if(cool>0)return;
  const n=nearest(nodes,4),d=nearest(parts.filter(v=>v.hinge),2.7);
  if(d&&(!n||distance(d.p.x,d.p.z)<distance(n.m.position.x,n.m.position.z))){if(!d.p.open&&d.p.lock){await unlock(d);return}d.p.open=!d.p.open;d.hinge.rotation.y=d.p.open?-Math.PI/2:0;save();return}
  const farm=nearest(parts.filter(v=>v.p.kind==='farm'),3);if(farm){farmUse(farm);return}
  if(!n&&['hammer','mallet'].includes(state.tool)){const part=nearbyPart(3);if(part){cool=.65;work(part.p.x,part.p.z);strike(part);return}}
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
 // Local interactions are speculative until PostgreSQL accepts the exact revision.
 // Hold inventory writes and success messages so a rejected claim costs nothing.
 async function action(a){
  if(!active()||!a||writing||cloud?.busy||window.FrontierLand?.modal)return;
  if(a==='team'){clearInput();return cloud?.team()}
  if(!cloud)return perform(a);
  if(cloud.assisting&&(['renovate','studio','move','upgrade','remove','lock','dig','level-ground'].includes(a)||a==='use'&&!nearest(nodes,4))){
   notify(t('المساعد يضيف قطعًا فقط','Helpers can only add pieces'));return;
  }
  if(!['renovate','place','remove','upgrade','use','lock'].includes(a))return perform(a);
  const savedParts=JSON.stringify(state.parts);
  const resources={coins:state.coins,wood:state.wood,stone:state.stone,food:state.food,water:state.water};
  writing=true;pendingNotice='';cloud.begin();
  try{
   await perform(a);
   if(savedParts!==JSON.stringify(state.parts)){
    await cloud.save(state.parts);
   }
  }catch(e){
   Object.assign(state,resources);restoreSite();
   pendingNotice=cloud.message(e.message);
  }finally{
   writing=false;cloud.end();save();
   if(pendingNotice)notify(pendingNotice);
   render();preview();
  }
 }
 async function perform(a){
  if(!active())return;
  feedback='';
  if(a==='menu'||a==='back')studio=null;
  if(a==='back')return render();
  if(a==='studio'&&modern.supports(selected)){
   const choices=nearbyFinishes();
   studio={choices,target:null,type:selected,id:1};return render();
  }
  if(studio&&a!=='menu'){
   if(a==='renovate')return renovate();
   if(a==='design-place'&&!studio.target){
    const {type,id}=studio;studio=null;return pick(type,null,id);
   }
   if(a==='fresh'||a.startsWith('edit-')){
    const target=studio.choices[Number(a.slice(5))]||null;
    Object.assign(studio,{target,type:target?.p.kind||selected,id:target?.p.finish||1});
   }
   const n=Number(a.split('-')[1]);
   if(a.startsWith('style-')&&[0,1,2].includes(n))studio.id=n?(n-1)*6+1+((studio.id||1)-1)%6:0;
   if(a.startsWith('dye-')&&Number.isInteger(n)&&n>=0&&n<6)studio.id=(studio.id>6?7:1)+n;
   return render();
  }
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
  if(a.startsWith('tab-')){requestId++;tab=a.slice(4);selected='';render();return}
  if(a.startsWith('select-')){requestId++;selected=a.slice(7);render();return}
  if(a==='menu'){requestId++;clearInput();panel=!panel;if(panel)closeBuild();render();(panel?list.querySelector('[data-a=menu]'):ui.querySelector('.sv-bar [data-a=menu]')).focus({preventScroll:true});return}
  if(a==='use')return gather();
  if(a==='move'){
   const item=nearbyFurniture(3.5);
   if(!item){notify(t('اقترب من الأثاث أولًا','Stand beside your furniture'));return}
   return pick(item.p.kind,item);
  }
  if(a.startsWith('build-'))return pick(a.slice(6));
  if(a==='cancel'){closeBuild();return}
  if(a==='join'){joinPools=!joinPools;preview();return}
  if(a==='range'){
   const choices=kind==="dar24"?[16,18,20,22]:ready(kind)?[8,10,12]:[1.25,1.75,2.25,2.75,3.25];
   range=choices[(choices.indexOf(range)+1)%choices.length];preview();return;
  }
  if(a==='rotate'){rotation=(rotation+1)%4;preview();return}
  if(a==='level'){level=(level+1)%4;preview();return}
  if(a==='place'&&kind){
   const {p,reason}=target();if(reason){notify(reason);return}
   if(moving){
    Object.assign(moving.p,p);Object.assign(moving,design.shapes(p));
    moving.m.position.set(p.x,p.y,p.z);moving.m.rotation.y=p.r*Math.PI/2;
    if(p.kind==='dar24')styleHouse(moving.m.getObjectByName('plaster')?.parent||moving.m,moving.p);
    closeBuild();refreshSites();save();notify(t('تم نقل القطعة','Item moved'));return;
   }
   const [,w,s]=recipes[kind];if(!pay(w,s))return;
   state.coins-=modern.price(placementFinish);
   if(!state.parts.length)navigator.storage?.persist?.().catch(()=>{});
   work(p.x,p.z);attach(p);state.parts.push(p);refreshSites();refreshLandings();notify('اكتمل بناء '+recipes[kind][0]);
   if(ready(kind)||decor(kind))closeBuild();
  }else if(a.startsWith('tool-')){
   const id=a.slice(5),[,w,s]=tools[id];
   if(!state.owned.includes(id)){
    if(['saw','mallet'].includes(id)&&!nearest(parts.filter(v=>v.p.kind==='bench'),5)){notify('اقترب من منضدة الصناعة');return}
    if(!pay(w,s))return;state.owned.push(id);
   }equip(id);
  }else if(a==='upgrade'||a==='remove'){
   const v=nearbyPart(4);if(!v){notify('اقترب من القطعة');return}
   if(a==='upgrade'){if(!['hammer','mallet'].includes(state.tool)){notify(t('جهز مطرقة','Equip a hammer'));return}if(v.p.grade>=3){notify(t('وصلت لأعلى تقوية','Maximum reinforcement reached'));return}const next=(v.p.grade||0)+1;if(!pay(next,next*2))return;v.p.grade=next;v.p.hp=5+next*5;reinforce(v);work(v.p.x,v.p.z)}
   else dismantle(v)
  }else if(a.startsWith('consume-cafe-')){if(!window.FrontierTerminal?.consumeShopItem(state,a.slice(13)))return;notify('تم استخدام المنتج');
  }else if(a==='eat'||a==='drink'){
   const food=a==='eat',resource=food?'food':'water';if(!state[resource]){notify('اجمع '+names[resource]+' أولًا');return}
   state[resource]--;const k=food?'hunger':'thirst';state[k]=Math.min(100,state[k]+30)
  }
  save();render();preview();
 }
 ui.onclick=e=>{const b=e.target.closest('button');if(b)action(b.dataset.a)};
 window.addEventListener('keydown',e=>{if(e.repeat||!active()||e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
  if((e.code==='Space'||e.code==='Enter')&&e.target?.closest?.('button,a[href],[role=button]')&&e.target.matches?.(':focus-visible'))return;
  if(/^Digit[1-7]$/.test(e.code)){const id=state.owned[Number(e.code.slice(-1))-1];if(id){e.preventDefault();action('tool-'+id)}return}
  const a={KeyB:'menu',KeyF:'use',KeyR:kind&&'rotate',Enter:kind&&'place',Escape:kind?'cancel':panel?'menu':''}[e.code];if(a){e.preventDefault();e.stopImmediatePropagation();action(a)}},true);
 function local(p,x,z){const a=p.r*Math.PI/2,c=Math.cos(a),s=Math.sin(a),dx=x-p.x,dz=z-p.z;return [dx*c-dz*s,dx*s+dz*c]}
 function removeBuild(owner,batch=false){
  const build=visitors.get(owner);
  if(!build)return;
  for(const {m,p} of build.records){
   root.remove(m);
   if(p.grade)m.traverse(o=>{if(o.isMesh&&o.material.userData.baseColor)o.material.dispose()});
   if(p.kind==='pool'){const plane=m.children.at(-1);plane.geometry.dispose();plane.material.dispose()}
  }
  for(const tag of build.tags){root.remove(tag);tag.material.dispose()}
  build.texture.dispose();visitors.delete(owner);if(!batch)refreshSites();
 }
 function shareBuild(){
  // Only send placement and appearance. Locked entrances stay closed to guests.
  return state.parts.map(p=>[p.kind,p.x,p.y,p.z,p.r,p.grade||0,!!p.open&&!p.lock,!!p.planted,p.kind==='roof'?(stairBelow(p)?.r??null):p.kind==='pool'?!!p.join:null,p.finish||0]);
 }
 function receiveBuild(owner,name,rows,batch=false){
  if(!Array.isArray(rows)||rows.length>1024)return;
  const signature=JSON.stringify([name,rows]);
  if(visitors.get(owner)?.signature===signature)return;
  removeBuild(owner,batch);
  if(!rows.length)return;
  const records=[],tags=[],groups=[];
  for(const row of rows){
   if(!Array.isArray(row)||![9,10].includes(row.length))continue;
   const [kind,x,y,z,r,grade,open,planted,stair]=row;
   if(typeof kind!=='string'||!Object.hasOwn(recipes,kind)||![x,y,z].every(Number.isFinite)||Math.max(Math.abs(x),Math.abs(z))>1280||Math.abs(y)>180||![0,1,2,3].includes(r)||![0,1,2,3].includes(grade))continue;
   const landing=kind==='roof'&&[0,1,2,3].includes(stair);
   attach({kind,x,y,z,finish:modern.valid(row[9])?row[9]:0,r:landing?stair:r,grade,open:open===true,planted:planted===true,join:kind==='pool'&&stair===true,landing},records,landing?'landing':kind);
   let group=groups.find(g=>Math.hypot(x-g.x,z-g.z)<14);
   if(!group){group={x,y,z};groups.push(group)}
   group.y=Math.max(group.y,y+(kit[kind]?.h??(edge.includes(kind)||kind==='pergola'?3:1)));
  }
  const canvas=document.createElement('canvas');canvas.width=384;canvas.height=72;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#081d2cda';ctx.fillRect(0,0,384,72);
  ctx.font='bold 32px system-ui';ctx.fillStyle='#fff3cc';ctx.textAlign='center';ctx.fillText(name,192,47,356);
  const texture=new T.CanvasTexture(canvas);
  for(const group of groups){
   const tag=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}));
   tag.position.set(group.x,group.y+.65,group.z);tag.scale.set(3.6,.675,1);root.add(tag);tags.push(tag);
  }
  visitors.set(owner,{records,tags,texture,signature});if(!batch)refreshSites();
 }
 function refreshSites(){
  suburb?.reserve(structures());
  weatherCovers.length=0;
  for(const record of structures()){
   record.cover=window.FrontierWinter.coverFor(record.p);
   if(record.cover)weatherCovers.push(record.cover);
  }
  window.FrontierWinter.invalidate();
  rebuildPools();gradePlots(design.plots(),structures());
  for(const node of nodes){
   const {x,z}=node.m.position;
   node.covered=false;
   for(const {area} of structures())if(inside(area,x,z,3)){node.covered=true;break}
   node.m.visible=!node.covered&&!(state.depleted[node.id]>Date.now());
  }
 }
 function* structures(){
  yield* parts;
  for(const build of visitors.values())yield* build.records;
 }
 function restoreSite(){
  studio=null;
  if(moving||activeTarget!==cloud.target)closeBuild();
  for(const {m,p} of parts){
   root.remove(m);
   if(p.grade)m.traverse(o=>{if(o.isMesh&&o.material.userData.baseColor)o.material.dispose()});
   if(p.kind==='pool'){const surface=m.children.at(-1);surface.geometry.dispose();surface.material.dispose()}
  }
  parts.length=0;state.parts=cloud.initial;activeTarget=cloud.target;
  for(const p of state.parts){if(p.lock)p.open=false;attach(p)}
  refreshLandings();refreshSites();render();preview();
 }
 function syncWorld(data,changed){
  const others=new Set();
  for(const site of data.sites){
   if(site.name===cloud.target||!site.parts.length)continue;
   others.add(site.name);
   const rows=site.parts.map(p=>{
    const stair=p.kind==='roof'&&site.parts.find(q=>q.kind==='stairs'&&p.cellX===q.cellX&&p.cellZ===q.cellZ&&q.level===p.level-1);
    return [p.kind,p.x,p.y,p.z,p.r,p.grade||0,!!p.open,!!p.planted,stair?stair.r:p.kind==='pool'?!!p.join:null,p.finish||0];
   });
   receiveBuild(site.name,site.name,rows,true);
  }
  for(const name of visitors.keys())if(!others.has(name))removeBuild(name,true);
  if(changed&&(!writing||activeTarget!==cloud.target))restoreSite();
  else refreshSites();
 }
 if(cloud)cloud.bind(syncWorld,legacy);
 // Use live records so visitors, rotations and removed furnishings stay in sync.
 const seatLayout={loungeChair:[.578,.045,[0]],armchair:[.531,.16,[0]],diwan:[.531,.16,[-.68,0,.68]],sadu:[.22,.06,[-.44,.44]]};
 function nearSeats(check){
  for(const {p,m} of structures()){
   if(window.SaudiHome?.plans[p.kind]&&m.parent){
    const r=p.r*Math.PI/2,c=Math.cos(r),s=Math.sin(r);
    for(const [u,v,h,a] of window.SaudiHome.plans[p.kind].chairs)
     check({x:p.x+c*u+s*v,z:p.z-s*u+c*v,y:p.y+h,angle:r+a,label:'كنبة الدار',anchor:m});
   }
   const layout=seatLayout[p.kind];
   if(!layout||!m.parent||Math.hypot(S.x-p.x,S.z-p.z)>4)continue;
   const [height,front,slots]=layout,angle=p.r*Math.PI/2,s=Math.sin(angle),c=Math.cos(angle);
   for(const dx of slots)check({x:p.x+c*dx+s*front,z:p.z-s*dx+c*front,y:p.y+height,angle,
    label:window.diyar[p.kind].ar,low:p.kind==='sadu',anchor:m});
  }
 }
 return {structures,flightRefreshment(){if(writing||cloud?.busy)return false;state.airportFood=state.airportFood&&typeof state.airportFood==='object'?state.airportFood:{};state.airportFood.water=Math.max(0,Number(state.airportFood.water)||0)+1;save();render();return true},buyAirportFood(id){if(writing||cloud?.busy)return {ok:false,reason:'انتظر اكتمال العملية السابقة'};const result=window.FrontierTerminal?.buyShopItem(state,id);if(result?.ok){save();render()}return result||{ok:false,reason:'المقهى غير متاح'}},creditAirportJob(kind,token){if(writing||cloud?.busy)return {ok:false,reason:"انتظر اكتمال العملية السابقة"};const result=window.FrontierAirportActivities?.applyReward(state,kind,token);if(result?.ok&&result.credited){save();render()}return result||{ok:false,reason:"خدمات المطار غير متاحة"}},credit(amount){if(!Number.isInteger(amount)||amount<1||amount>32)return false;state.coins+=amount;save();return true},nearSeats,swingTool,get carrying(){return !!held?.visible},poolAt,shareBuild,receiveBuild,removeBuild,camera:design.camera,tick(dt){
  for(const v of structures())if(v.m.visible&&window.SaudiHome?.plans[v.p.kind])window.SaudiHome.step(v,S,dt,local);
  ui.hidden=!active();hotbar.hidden=ui.hidden||panel;updateInteraction();
  if(held)held.visible=!ui.hidden&&canCarry()&&!window.arsenal?.armed;
  if(ui.hidden)return;
  ripples.offset.x=(ripples.offset.x+dt*.045)%1;ripples.offset.y=(ripples.offset.y+dt*.018)%1;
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
  if(held?.visible&&pose){
   workTime=Math.max(0,workTime-dt);
   // The regular attack has a fixed 155 ms hit frame. Gathering scales with tier.
   const t=1-workTime/workDuration;
   const phase=melee?(t<.304?t*.67/.304:.67+(t-.304)*.33/.696):t;
   window.FieldGrips.animateTool(pose,state.tool,phase,motion);
  }else if(workTime>0&&!held){
   workTime=Math.max(0,workTime-dt);
   const phase=1-workTime/workDuration,swing=Math.sin(Math.PI*phase);
   if(bones['Arm.R'])bones['Arm.R'].rotation.x=-1.6*swing;
   if(bones['Forearm.R'])bones['Forearm.R'].rotation.x=.25+1.1*swing;
   if(bones['Hand.R'])bones['Hand.R'].rotation.x=-.35*swing;
  }else workTime=0;
  for(const v of parts){
   if(!writing&&v.hinge&&v.p.lock&&v.p.open&&Date.now()>v.p.closeAt&&distance(v.p.x,v.p.z)>1.5){v.p.open=false;v.hinge.rotation.y=0;save()}
   if(v.crop&&v.p.planted){const growth=v.p.watered?Math.min(1,Math.max(0,1-(v.p.ready-Date.now())/60000)):0;v.crop.scale.setScalar(.32+.68*growth)}
  }
  elapsed+=dt;saveTime+=dt;preview(true);
  if(elapsed>=1){state.hunger=Math.max(0,state.hunger-elapsed*.035);state.thirst=Math.max(0,state.thirst-elapsed*.055);elapsed=0;
   if((!state.hunger||!state.thirst)&&saveTime>=5)damage(3,'الإرهاق');
   nodes.forEach(n=>{if(!n.m.visible&&Date.now()>=state.depleted[n.id]&&!n.covered)n.m.visible=true});

   if(panel)list.querySelector('.sv-stock').innerHTML=stats();
   if(saveTime>=5){saveTime=0;
    if(state.hunger<18||state.thirst<18)notify(state.thirst<18?'العطش مرتفع · اجمع الماء واشرب':'الجوع مرتفع · اجمع الثمار وكُل');save()}
  }
 },sheltered(x,y,z){
  for(const b of weatherCovers)if(window.FrontierWinter.underRoof(b,x,y,z))return true;
  return false;
 },inVilla(x,z,y){
  for(const {p,area} of structures())if(p.kind==='dar24'&&inside(area,x,z)){
   const [u,v]=local(p,x,z);
   if(u>=-10&&u<=5&&v>=-10&&v<=5&&(y==null||y-p.y<window.SaudiHome.roof))return true;
  }
  return false;
 },onDeck(x,z,y){
  for(const {p,area} of structures()){
   if(p.kind==='dar24'&&inside(area,x,z)&&y>=p.y-.25&&y<=p.y+7.1)return true;
   if(ready(p.kind)&&Math.abs(p.y-y)<.05&&inside(area,x,z))return true;
   if((p.kind==='floor'||p.kind==='roof')&&Math.abs(p.y-y)<.05&&Math.abs(p.x-x)<=2.03&&Math.abs(p.z-z)<=2.03)return true;
  }
  return false;
 },surface(x,z,y,base){let h=base;
  for(const {p,area} of structures()){
   if(p.kind==='dar24'&&inside(area,x,z)){
    const [u,v]=local(p,x,z);h=Math.max(h,p.y+window.SaudiHome.surface(u,v,y-p.y));continue;
   }
   if(ready(p.kind)&&inside(area,x,z)&&p.y<=y+.48){h=Math.max(h,p.y);continue}
   if(!['stairs','floor','roof','paving','farm','pool'].includes(p.kind)||Math.abs(x-p.x)>2.03||Math.abs(z-p.z)>2.03)continue;
   const [u,v]=local(p,x,z);let top=p.y;
   if(p.kind==='paving')top+=.12;
   if(p.kind==='farm')top+=.24;
   if(p.kind==='pool'){
    return p.y+(poolInterior(p,x,z)?.10:1.36);
   }
   if(p.kind==='roof'){
    const stair=p.landing?p:stairBelow(p);
    if(stair){const [sx,sz]=local(stair,x,z);if(Math.abs(sx)<.86&&sz> -1.53)continue}
   }
   if(p.kind==='stairs'){if(Math.abs(u)>.79)continue;top+=Math.min(3,Math.max(0,Math.ceil((2-v)*3.5)*3/14))}
   if(top<=y+.48)h=Math.max(h,top);
  }return h;
 },collide(pos,rad){
  for(const node of nodes){
   if(!node.m.visible || !['tree','ore'].includes(node.type))continue;
   const center=node.m.position,height=node.type==='tree'?3.8:1.25;
   if(S.y>=center.y+height||S.y+1.7<center.y)continue;
   const dx=pos.x-center.x,dz=pos.z-center.z,d=Math.hypot(dx,dz);
   const radius=rad+(node.type==='tree'?.48:1.05);
   if(d<radius){pos.x=center.x+(d?dx/d:1)*radius;pos.z=center.z+(d?dz/d:0)*radius}
  }
  for(const record of structures()){
   const {p}=record;
   if(kit[p.kind]){
    if(record!==moving)design.collide(pos,rad,record);
    continue;
   }
   if(p.kind==='floor'&&p.y>S.y+.48&&p.y-S.y<2.1){
    const dx=pos.x-p.x,dz=pos.z-p.z,limit=2+rad;
    if(Math.abs(dx)<limit&&Math.abs(dz)<limit){
     if(Math.abs(dx)>Math.abs(dz))pos.x=p.x+Math.sign(dx||1)*limit;
     else pos.z=p.z+Math.sign(dz||1)*limit;
    }
   }
   if(!edge.includes(p.kind)||Math.abs(S.y-p.y)>3||S.y>=p.y+2.95)continue;
   const [x,z]=local(p,pos.x,pos.z);if(Math.abs(x)>2+rad||Math.abs(z)>.11+rad||['door','gate','najdDoor'].includes(p.kind)&&p.open&&Math.abs(x)<.68-rad*.45)continue;
   const shift=(z<0?-1:1)*(.11+rad)-z;pos.x+=shift*Math.sin(p.r*Math.PI/2);pos.z+=shift*Math.cos(p.r*Math.PI/2);
  }
 },action,state};
};
