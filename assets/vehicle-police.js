/* Game-only QAFAR security patrol, original fictional badge and local road AI. */
(function(g){
'use strict';
const ID='police-corolla',clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function dress(T,root){
 if(root.userData.qafarPatrol)return root;
 root.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(root),h=bounds.max.y,w=bounds.max.x-bounds.min.x,d=bounds.max.z-bounds.min.z;
 root.traverse(o=>{if(!o.isMesh)return;const map=m=>{if(/^d_glass$/i.test(m?.name||'')){const n=m.clone();n.color.setHex(0x627e8a).convertSRGBToLinear();n.transparent=true;n.opacity=.34;n.depthWrite=false;n.roughness=.15;n.metalness=.12;return n}if(!/^(body|door)$/i.test(m?.name||''))return m;const n=m.clone();n.color.setHex(0x11171c).convertSRGBToLinear();n.metalness=.23;n.roughness=.32;return n};o.material=Array.isArray(o.material)?o.material.map(map):map(o.material)});
 const fittings=new T.Group();fittings.name='QAFAR patrol fittings';root.add(fittings);
 const mat=(c,m=.2,r=.5)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
 const base=mat(0x151b21,.55,.38),chrome=mat(0xb3bac1,.8,.3);
 function box(name,x,y,z,a,b,c,m){const v=new T.Mesh(new T.BoxGeometry(a,b,c),m);v.name=name;v.position.set(x,y,z);fittings.add(v);return v}
 // Low-profile rail, two foot mounts and segmented red/blue clear lenses.
 const barY=h+.105,barZ=.08,barW=w*.69;
 for(const s of [-1,1])box('Roof mount',s*barW*.32,h+.025,barZ,.09,.09,.14,base);
 box('Lightbar black housing',0,barY-.03,barZ,barW,.052,.215,base);
 box('Reflector rail',0,barY-.068,barZ,barW*.97,.016,.19,chrome);
 for(let i=0;i<8;i++){
  const side=i<4?'blue':'red',c=side==='blue'?0x1462f4:0xd82b32;
  const lens=new T.MeshStandardMaterial({color:c,metalness:.08,roughness:.28,emissive:c,emissiveIntensity:.08});lens.color.convertSRGBToLinear();lens.emissive.convertSRGBToLinear();
  box('Patrol lens '+side+' '+i,(i-3.5)*barW/8,barY+.015,barZ,barW/8-.013,.045,.159,lens)
 }
 // Rounded, polished polycarbonate outer shell, visible LED optics beneath.
 const shellMat=new T.MeshPhysicalMaterial({color:0xc9e2ed,transparent:true,opacity:.25,roughness:.075,metalness:.08,clearcoat:1,clearcoatRoughness:.055,depthWrite:false,side:T.FrontSide});
 const sh=new T.Shape(),hx=barW*.5,hz=.108,rad=.035;sh.moveTo(-hx+rad,-hz);sh.lineTo(hx-rad,-hz);sh.quadraticCurveTo(hx,-hz,hx,-hz+rad);sh.lineTo(hx,hz-rad);sh.quadraticCurveTo(hx,hz,hx-rad,hz);sh.lineTo(-hx+rad,hz);sh.quadraticCurveTo(-hx,hz,-hx,hz-rad);sh.lineTo(-hx,-hz+rad);sh.quadraticCurveTo(-hx,-hz,-hx+rad,-hz);
 const shell=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.064,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.009,bevelThickness:.009,curveSegments:5}),shellMat);shell.name='Polished transparent lightbar canopy';shell.rotation.x=-Math.PI/2;shell.position.set(0,barY-.008,barZ);shell.renderOrder=8;fittings.add(shell);
 for(const s of [-1,1])box('Lightbar machined end cap',s*(barW*.5-.018),barY+.015,barZ,.026,.06,.17,chrome);
 // Approved QAFAR brand logo uses its actual transparent asset, conforming to the hood.
 const hoodMeshes=[];root.traverse(o=>{if(o.isMesh&&/^(body|door)$/i.test(o.material?.name||''))hoodMeshes.push(o)});
 const logoTex=new T.TextureLoader().load(g.QAFARPoliceLogoURL||'./assets/qafar-logo.png');logoTex.encoding=T.sRGBEncoding;logoTex.anisotropy=4;
 const logoMat=new T.MeshBasicMaterial({map:logoTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});
 const hp=[],hu=[],hi=[],hn=18,hm=14,hray=new T.Raycaster();
 for(let j=0;j<=hm;j++)for(let i=0;i<=hn;i++){
  const u=i/hn,v=j/hm,x=(u-.5)*w*.53,z=d*(.30+(1-v)*.12);
  hray.set(new T.Vector3(x,h+.4,z),new T.Vector3(0,-1,0));const hit=hray.intersectObjects(hoodMeshes,false)[0];
  hp.push(x,(hit?.point.y??h*.50)+.007,z);hu.push(u,v);
 }
 for(let j=0;j<hm;j++)for(let i=0;i<hn;i++){const a=j*(hn+1)+i,b=a+hn+1;hi.push(a,a+1,b,b,a+1,b+1)}
 const hg=new T.BufferGeometry();hg.setAttribute('position',new T.Float32BufferAttribute(hp,3));hg.setAttribute('uv',new T.Float32BufferAttribute(hu,2));hg.setIndex(hi);hg.computeVertexNormals();const hoodLogo=new T.Mesh(hg,logoMat);hoodLogo.name='Approved QAFAR hood badge';hoodLogo.renderOrder=5;fittings.add(hoodLogo);
 // Original reflective graphics, projected onto the actual factory body.
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
 const ctx=canvas.getContext('2d');
 if(ctx){
  ctx.clearRect(0,0,1024,256);ctx.fillStyle='#e2e8df';ctx.fillRect(0,195,1024,29);ctx.fillStyle='#526775';ctx.fillRect(0,224,1024,14);
  ctx.fillStyle='#b69a60';ctx.fillRect(0,243,1024,5);
  ctx.beginPath();ctx.moveTo(84,9);ctx.lineTo(160,9);ctx.lineTo(174,40);ctx.lineTo(163,123);ctx.lineTo(122,164);ctx.lineTo(81,123);ctx.lineTo(70,40);ctx.closePath();ctx.fillStyle='#dcc68f';ctx.fill();
  ctx.beginPath();ctx.moveTo(88,31);ctx.lineTo(156,31);ctx.lineTo(146,108);ctx.lineTo(122,133);ctx.lineTo(98,108);ctx.closePath();ctx.fillStyle='#152129';ctx.fill();
  ctx.strokeStyle='#e4d0a0';ctx.lineWidth=8;ctx.strokeRect(110,51,24,35);ctx.beginPath();ctx.moveTo(123,77);ctx.lineTo(143,99);ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f5f7f1';ctx.font='bold 83px Arial, sans-serif';ctx.fillText('دوريات قفار',570,69);
  ctx.font='bold 40px Arial, sans-serif';ctx.fillText('QAFAR SECURITY PATROL',570,141);
  const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;
  const decalMat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,side:T.DoubleSide});
  const targets=[];root.traverse(o=>{if(o.isMesh&&!o.parent?.userData.frontierWheel&&!fittings.children.includes(o)&&/^(body|door)$/i.test(o.material?.name||''))targets.push(o)});
  const ray=new T.Raycaster();root.updateMatrixWorld(true);
  for(const side of [-1,1]){
   const p=[],uv=[],idx=[],nx=34,ny=8;
   for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,z=-(u-.5)*d*.44*side,y=h*(.43+v*.21);
    ray.set(new T.Vector3(side*(w+1),y,z),new T.Vector3(-side,0,0));
    const hit=ray.intersectObjects(targets,false)[0];
    p.push(hit?hit.point.x+side*.006:side*w*.5,y,z);uv.push(u,v)
   }
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,b,a+1,b,b+1,a+1)}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
   const o=new T.Mesh(geo,decalMat);o.name='QAFAR side reflective livery';o.renderOrder=4;fittings.add(o);
  }
 }
 // Rear reflective identity, projected onto the trunk's existing panel.
 if(ctx){
  const rear=document.createElement('canvas');rear.width=512;rear.height=128;
  const c=rear.getContext('2d');c.clearRect(0,0,512,128);c.fillStyle='#e7e7df';c.font='bold 58px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('قفار | QAFAR',256,60);c.fillStyle='#bda06a';c.fillRect(26,100,460,6);
  const ray=new T.Raycaster(new T.Vector3(0,h*.52,-d),new T.Vector3(0,0,1));const meshes=[];root.traverse(o=>{if(o.isMesh&&/^(body|door)$/i.test(o.material?.name||''))meshes.push(o)});
  const hit=ray.intersectObjects(meshes,false)[0];if(hit){const texture=new T.CanvasTexture(rear);texture.encoding=T.sRGBEncoding;const decal=new T.Mesh(new T.PlaneGeometry(.78,.19),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));decal.position.copy(hit.point);decal.position.z-=.017;decal.rotation.y=Math.PI;decal.name='Rear patrol identity';fittings.add(decal)}
 }
 root.userData.qafarPatrol=true;root.userData.worldModelId=ID;return root
}
const lampCache=new WeakMap();
function lights(T,root,active,time){
 if(!root.userData.qafarPatrol)return;
 let lamps=lampCache.get(root);if(!lamps){lamps=[];root.traverse(o=>{if(o.name.startsWith('Patrol lens ')){o.material=o.material.clone();lamps.push(o)}});lampCache.set(root,lamps)}
 const phase=Math.floor(time*7)%4;
 for(const o of lamps){const blue=o.name.includes('blue');o.material.emissiveIntensity=active&&((phase<2&&blue)||(phase>=2&&!blue))?1.25:.08;}
}
function controller({T,roads,cityRoutes=[],pose,pointAt,spawn,clear,player,notify,custody}){
 const units=[];let heat=0,t=0,active=false,decision=0,chosen=null;const response=custody&&g.FrontierCityCustody?.create({T,player,notify,...custody});
 let indicator;
 function responseUI(state){
  if(typeof document==='undefined')return;
  if(!indicator){indicator=document.createElement('div');indicator.setAttribute('role','status');indicator.style.cssText='position:fixed;top:13%;left:50%;transform:translateX(-50%);z-index:45;padding:6px 13px;border:1px solid #da8150;background:#111a22d9;color:#ffcb9b;border-radius:9px;font:bold 12px system-ui;pointer-events:none';document.body.append(indicator)}
  indicator.hidden=!state.wanted||state.stage==='detention'||!g.frontierPlaying;
  const en=g.GameI18n?.get?.()==='en';indicator.textContent=state.stage==='surrender'?(en?'IN-GAME CUSTODY':'إيقاف داخل اللعبة'):state.stage==='approach'?(en?'OFFICER APPROACHING':'الضابط يقترب'):(en?'PATROL ALERT':'تنبيه الدورية');
 }
 function populate(proto){
  if(units.length)return;
  for(const ri of [4,6,5,...cityRoutes]){
   const Rd=roads[ri];if(!Rd)continue;
   for(const f of [.68,.35,.82]){
    const a={Rd,s:Rd.len*f,d:1,v:12,speed:0};const p=pose(a,pointAt);
    if(!clear(p)||Math.hypot(p.x-player.x,p.z-player.z)<35)continue;
    const V=spawn(proto,p.x,p.z,p.th,a,'qafar-patrol-'+ri);V.patrolVehicle=true;units.push(V);break;
   }
  }
 }
 function tick(dt){
  t+=dt;g.FrontierPatrolDriver?.tick(T,units,player,dt);
  const car=player.car,disturb=car&&!car.patrolVehicle&&!car.wheels&&!car.sunk&&car.qafarDrift>0;
  heat=clamp(heat+(disturb?dt*1.8:-dt*.55),0,4);
  const near=units.filter(v=>Math.hypot(v.x-player.x,v.z-player.z)<125);
  // Only road-bound pursuit, use the existing road traffic avoidance and lane steering.
  // Pick a unit whose authored route passes close to the disturbance and is approaching it.
  decision+=dt;if(decision>=.15){decision=0;chosen=null;let best=Infinity;
  for(const V of near){
   const a=V.ai;if(!a||!car)continue;
   let goal=0,d=Infinity;
   for(const p of a.Rd){const n=Math.hypot(p.x-car.x,p.z-car.z);if(n<d){d=n;goal=p.s}}
   const ahead=(goal-a.s)*a.d;
   if(d<22&&ahead>=0&&ahead<best){best=ahead;chosen=V}
  }
  }
  if(response){
   const candidates=near.filter(v=>!v.sunk&&!v.remoteBusy&&v.g?.visible!==false).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z));
   const observer=chosen&&candidates.includes(chosen)?chosen:candidates.find(v=>Math.hypot(v.x-player.x,v.z-player.z)<55)||null;const state=response.update(dt,candidates,observer);
   for(const V of units){const chase=response.unit===V&&state.wanted&&state.stage!=='detention',a=V.ai;if(a){a.v=V.patrolHold?0:chase?21:12;V.siren=chase}lights(T,V.g,chase,t)}
   responseUI(state);return;
  }
  const next=heat>=1.2&&!!chosen;
  if(next&&!active){notify('دورية قفار: هدّئ القيادة');const V=g.FrontierVoices;V?.play('patrol_officer.calm_driving',{profile:V.actorProfile('patrol_officer',chosen)})}
  active=next;
  for(const V of units){
   const chase=next&&V===chosen,a=V.ai;
   if(a){a.v=chase?21:12;V.siren=chase}
   lights(T,V.g,chase,t);
  }
 }
 return {populate,tick,units,film:cam=>response?.film(cam),get state(){return response?.state||{stage:active?'chase':'clear',wanted:active}},get locked(){return !!response?.locked},get cinematic(){return ['approach','surrender'].includes(response?.state?.stage)},get audioState(){const vehicles=units.filter(v=>v.siren).map(v=>({id:v.worldId,modelId:'corolla',x:v.x,y:v.g.position.y,z:v.z,speed:v.ai?.speed||0,active:true,siren:true}));return {active:vehicles.length>0,vehicles}}};
}
g.FrontierPolice={ID,dress,lights,controller};
})(typeof window!=='undefined'?window:globalThis);
