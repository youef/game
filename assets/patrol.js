window.createPatrol=function({T,scene,player,S,base,combat,ground,cam,clearInput,exitCar,msg,load,pose}){
 const {guards,bounds:b,group}=base,V=T.Vector3;
 const x=b.x+13,z=b.z+5,y=ground(x,z);
 let alarm=0,custody=0,next=0;
 const edgeShape=new T.RingGeometry(.047,.064,11);
 const marks=[],disk=new T.CircleGeometry(.054,12),scorch=new T.MeshBasicMaterial({color:0x21170f,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
 const rim=new T.MeshBasicMaterial({color:0xad906d,side:T.DoubleSide});
 function removeMark(){const {o}=marks.shift();o.parent?.remove(o)}
 function mark(parent,pos,normal){
  const o=new T.Mesh(disk,scorch),edge=new T.Mesh(edgeShape,rim);
  o.userData.ignoreShot=true;o.add(edge);o.position.copy(pos).addScaledVector(normal,.009);
  o.quaternion.setFromUnitVectors(new V(0,0,1),normal);
  scene.add(o);parent.attach(o);
  marks.push({o,time:performance.now()});
  if(marks.length>48)removeMark();
 }
 function bodyMark(actor,source){
  const chest=actor?.getObjectByName('Body')||actor;
  if(!chest)return;
  const o=new T.Mesh(disk,scorch);
  chest.updateWorldMatrix(true,false);
  const local=source?chest.worldToLocal(source.clone()):new V(0,0,1);
  const back=local.z<0;
  o.position.set((Math.random()-.5)*.15,chest===actor?1.24:.35,back?-.16:.19);
  o.add(new T.Mesh(edgeShape,rim));
  o.userData.ignoreShot=true;chest.add(o);marks.push({o,time:performance.now()});
 }
 // Only test geometry between the muzzle and the intended hit.
 function obstacle(start,end){
  const dir=end.clone().sub(start),len=dir.length();
  const ray=new T.Raycaster(start,dir.normalize(),.04,len);
  const hits=[];
  function visit(o){
   if(!o.visible||o===player||o.userData.ignoreShot||o.isSprite)return;
   if(o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!o.material?.transparent&&o.material?.depthWrite!==false){
    o.updateWorldMatrix(true,false);o.raycast(ray,hits);
   }
   for(const child of o.children)visit(child);
  }
  visit(scene);
  return hits.filter(h=>h.face).sort((a,b)=>a.distance-b.distance)[0];
 }
 function impact(start,end,hit){
  const block=obstacle(start,end);
  if(block){
   end.copy(block.point);
   const n=block.face.normal.clone().transformDirection(block.object.matrixWorld);
   if(n.dot(start.clone().sub(end))<0)n.negate();
   mark(block.object,end,n);return false;
  }
  if(hit){
   bodyMark(hit.guard?.g||hit.actor,start);
   if(hit.guard)alert();
  }else if(end.y<=ground(end.x,end.z)+.15)mark(scene,end,new V(0,1,0));
  return true;
 }
 function alert(){
  if(custody)return;
  if(!alarm)msg('الحرس يلاحقك · ابتعد عن القاعدة');
  alarm=24;
 }
 const actors=[];
 // Stable looks per post, independent of the player's saved wardrobe.
 const roster=[
  {id:'rakan',hair:'fade',hairColor:'#241a16',skin:'#bc794e',iris:'#653c24',jaw:86,nose:54,brow:65,mouth:-34,chin:73,stubble:97,shirt:'#93805f',pants:'#655e47',cover:'beret'},
  {id:'mazin',hair:'bare',hairColor:'#1c1614',skin:'#894f35',iris:'#493023',jaw:-62,nose:-53,brow:-45,mouth:62,chin:-38,stubble:55,shirt:'#867756',pants:'#58543e',cover:'helmet'},
  {id:'nawaf',hair:'fade',hairColor:'#3a291d',skin:'#ce9367',iris:'#797045',jaw:57,nose:80,brow:-55,mouth:38,chin:82,stubble:80,shirt:'#afa07b',pants:'#726b50',cover:'cap'},
  {id:'rakan',hair:'bare',hairColor:'#453c32',skin:'#986343',iris:'#60462f',jaw:-83,nose:-72,brow:88,mouth:63,chin:-61,stubble:24,shirt:'#73785b',pants:'#4d5742',cover:'helmet'}
 ];
 // Shared, seamless ripstop and digital desert print. Keep the relief
 // separate from pigment so the printed patches don't look embossed.
 function fieldTextiles(){
  const n=256,grain=new Uint8Array(n*n*4),print=new Uint8Array(grain.length);
  let seed=997;
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const layers=[16,8,4,2].map(size=>{
   const width=n/size,grid=Float32Array.from({length:width*width},random);
   return (x,y)=>{
    const u=x/size,v=y/size,a=u%1,b=v%1;
    const at=(i,j)=>grid[(Math.floor(u)+i)%width+width*((Math.floor(v)+j)%width)];
    return (1-b)*((1-a)*at(0,0)+a*at(1,0))+b*((1-a)*at(0,1)+a*at(1,1));
   };
  });
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=4*(x+y*n),u=x&~1,v=y&~1;
   const h=layers[0](u,v)*.43+layers[1](u,v)*.28+layers[2](u,v)*.18+layers[3](u,v)*.11;
   const shade=h<.32?[.13,.11,.09]:h<.46?[.38,.34,.27]:h<.56?[.69,.67,.57]:h<.66?[.47,.51,.46]:[1,1,1];
   const fiber=155+random()*70+((x+y)%2?15:-15)-(x%16===0||y%16===0?32:0);
   grain.set([fiber,fiber,fiber,255],i);
   print[i]=fiber*shade[0];print[i+1]=fiber*shade[1];print[i+2]=fiber*shade[2];print[i+3]=255;
  }
  function map(data){
   const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
   tex.wrapS=tex.wrapT=T.RepeatWrapping;
   tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
   tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
  }
  return {grain:map(grain),print:map(print)};
 }
 const {grain,print}=fieldTextiles();
 function cloth(mat,pattern=grain){
  mat.map=pattern;mat.bumpMap=grain;mat.bumpScale=.0013;
  mat.roughness=.93;mat.metalness=0;mat.needsUpdate=true;
 }
 function headwear(head,cover){
  const beret=cover==='beret';
  const fabric=new T.MeshStandardMaterial({color:beret?0x190408:0x251e12,roughness:.84});
  cloth(fabric);
  function oval(mat,x,y,z,w,h,d,lean=0){
   const part=new T.Mesh(new T.SphereGeometry(1,24,12),mat);
   part.scale.set(w,h,d);part.position.set(x,y,z);part.rotation.z=lean;head.add(part);
  }
  oval(fabric,0,.215,0,.119,.077,.134);
  if(beret)oval(fabric,.027,.237,0,.144,.055,.14,-.17);
  else oval(fabric,0,.191,.123,.104,.009,.082);
  oval(new T.MeshStandardMaterial({color:0xc7a253,metalness:.3}),beret?-.048:0,.225,.132,.015,.02,.005);
 }
 async function actor(parent,look){
  const lawyer=!look;
  const rig=FrontierCrew.rig(),bones={},rest={};
  rig.traverse(o=>{if(o.isBone){bones[o.name]=o;rest[o.name]=o.quaternion.clone()}});
  await FrontierCrew.dress(rig,lawyer?'nawaf':look.id,{
   base:'night',top:'long',bottom:'cargo',outer:'off',scarf:'off',
   ...(lawyer?{shirt:'#22263a',pants:'#191f30',hair:'sweep'}:{fabric:'camo',shoes:'#493c30',...look})
  },false);
  for(const key of ['bag','rank','harness','straps','sash']){const part=rig.getObjectByName('frontier-'+key);if(part)part.visible=false}
  const set=(n,a,b,c)=>bones[n].quaternion.copy(rest[n]).multiply(new T.Quaternion().setFromEuler(new T.Euler(a,b,c)));
  let aim;
  if(!lawyer){
   const [gear,gun,glove]=await kit;
   rig.traverse(mesh=>{
    if(['frontier-shirt','frontier-trousers','frontier-shorts','frontier-sleeves'].includes(mesh.name)||
       (mesh.userData.slot&&mesh.userData.dye&&!mesh.userData.textured)){
     if(!mesh.userData.ownMaterial)mesh.material=mesh.material.clone();
     cloth(mesh.material,print);
    }
   });
   if(look.cover==='helmet'){
    FrontierCrew.equipment(rig,{helmet:true});
    const shell=rig.getObjectByName('frontier-helmet');
    shell.material.color.setRGB(1.35,.96,.62);
    rig.getObjectByName('frontier-bag').visible=false;
    rig.getObjectByName('frontier-rank').visible=false;
   }else headwear(bones.Head,look.cover);
   for(const [name,joint,h] of [['Carrier','Body',.906]]){
    const part=gear.scene.getObjectByName(name).clone();
    part.position.y=-h;bones[joint].add(part);
   }
   const rifle=gun.scene.clone();rifle.userData.ignoreShot=true;
   fitWeaponGloves(rifle,glove,'pulse');scene.add(rifle);
   FrontierCrew.grip(rig,2);
   const solve=createWeaponPose(T,bones,set),view=new T.PerspectiveCamera();
   aim=(live,kick,t)=>{
    FrontierCrew.expression(rig,(t+parent.id*.31)%4.3<.09?.85:0,.0015*Math.sin(t+parent.id));
    rifle.visible=parent.visible&&parent.position.distanceTo(cam.position)<90;
    if(!rifle.visible)return;
    view.position.copy(parent.position);view.position.y+=1.4;
    view.rotation.set(live?0:-.28,parent.rotation.y+Math.PI,0,'YXZ');
    solve(rifle,'pulse',view,live?.8:0,kick);
   };
  }else{
   const tie=new T.Mesh(new T.BoxGeometry(.052,.29,.025),new T.MeshStandardMaterial({color:0x983825}));
   tie.position.set(0,.304,.14);bones.Body.add(tie);
  }
  parent.clear();parent.add(rig);parent.userData.ignoreShot=true;
  actors.push({parent,step(t,live,kick){
   for(const side of ['L','R']){
    const v=Math.sin(t*8)*(side==='L'?1:-1)*.41;
    set('Thigh.'+side,v,0,0);set('Shin.'+side,-Math.max(0,v),0,0);
    set('Arm.'+side,-v,0,0);
   }
   aim?.(live,kick,t);
  }});
 }
 const kit=Promise.all([load('./assets/Patrol.glb?v=webbing1'),load('./assets/arsenal/pulse.glb?v=grips1'),FieldGrips.load(new T.GLTFLoader())]).then(parts=>{
  cloth(parts[0].scene.getObjectByName("Carrier").material);
  FieldGrips.finish(T,parts[1].scene);
  // Keep player skins and the shared glove template untouched.
  parts[2]=parts[2].clone();
  for(const model of [parts[1].scene,parts[2]]){
   const glove=model===parts[2];
   model.traverse(o=>{
    if(!o.isMesh)return;
    const mat=o.material=o.material.clone();
    mat.color.setHex(glove?0x392f23:0x131619);
    mat.emissive?.setHex(0);
    mat.metalness=glove?0:.48;
    mat.roughness=glove?.93:.56;
    mat.envMapIntensity=glove?0:.08;
   });
  }
  return parts;
 });
 const lawyer=new T.Group();lawyer.visible=false;scene.add(lawyer);
 const ready=Promise.all([actor(lawyer),...guards.map((g,i)=>actor(g.g,roster[i%roster.length]))]).catch(console.error);
 const bars=new T.Group();scene.add(bars);bars.position.set(x,y,z-1.4);
 const metal=new T.MeshStandardMaterial({color:0x293139,roughness:.45});
 function rail(parent,X,Y,Z,w,h,d){
  const o=new T.Mesh(new T.BoxGeometry(w,h,d),metal);o.position.set(X,Y,Z);parent.add(o);
 }
 for(let i=-9;i<=9;i++)rail(bars,i*.2,1.3,0,.047,2.6,.047);
 for(const h of [.08,1,2.55])rail(bars,0,h,0,3.7,.085,.08);
 for(const side of [-1,1])rail(scene,x+side*1.86,y+1.3,z+.55,.12,2.6,4);
 rail(scene,x,y-.06,z+.55,3.84,.12,4);
 rail(scene,x,y+1.3,z+2.46,3.84,2.6,.12);
 const caption=document.createElement('div');
 caption.style.cssText='position:fixed;bottom:17%;width:100%;text-align:center;color:white;font:bold 19px system-ui;text-shadow:0 2px 5px black;pointer-events:none;z-index:1200';
 document.body.append(caption);
 function arrest(){
  exitCar();clearInput();window.arsenal?.holster();alarm=0;custody=15;
  Object.assign(S,{x,y,z,vy:0,grounded:true});player.position.set(x,y,z);
 }
 function film(dt){
  const now=performance.now();
  while(marks.length&&now-marks[0].time>25000)removeMark();
  if(!custody)return;
  custody=Math.max(0,custody-dt);clearInput();
  const walk=Math.max(0,4-custody);
  Object.assign(S,{x,y,z:z-walk*1.7,vy:0,fa:Math.PI,face:Math.PI});
  player.visible=true;player.position.set(x,y,S.z);player.rotation.set(0,Math.PI,0);
  for(const side of ['L','R'])pose('Thigh.'+side,walk?Math.sin(walk*8)*(side==='L'?1:-1)*.42:0,0,0);
  lawyer.visible=custody<10;lawyer.position.set(x+1,y,z-3-Math.max(0,custody-6)*1.35);
  lawyer.rotation.y=custody<4?Math.PI:0;
  bars.position.x=x+Math.min(1,Math.max(0,6-custody))*3.9;
  caption.textContent=custody>10?'قيد التوقيف · بانتظار الكفيل '+Math.ceil(custody-10):custody>6?'وصل المحامي لتقديم الكفالة':custody>4?'تم قبول الكفالة':'أُخلي سبيلك';
  if(custody>10)cam.position.set(x+.8,y+1.53,z-4.3);
  else if(custody>4)cam.position.set(x-1.45,y+1.55,z+1.4);
  else cam.position.set(x-2,y+1.35,S.z-4);
  cam.lookAt(x,y+1.18,S.z-(custody<=10&&custody>4?2:0));
  if(!custody){
   bars.position.x=x;lawyer.visible=false;caption.textContent='';
   S.y=ground(S.x,S.z);S.yaw=0;clearInput();
  }
 }
 function step(dt,t){
  alarm=Math.max(0,alarm-dt);
  if(S.dead||S.car||custody||Math.hypot(S.x-b.x,S.z-b.z)>105)alarm=0;
  guards.forEach(({g,phase,originX,originZ},i)=>{
   if(!g.visible||(!alarm&&g.position.distanceTo(cam.position)>110))return;
   const p=g.position,d=Math.hypot(S.x-p.x,S.z-p.z);
   const goalX=alarm?S.x:originX+Math.sin(t*.55+phase)*1.8;
   const goalZ=alarm?S.z:originZ+Math.cos(t*.55+phase)*1.8;
   const yaw=Math.atan2(goalX-p.x,goalZ-p.z);g.rotation.y=yaw;
   const speed=Math.min(Math.hypot(goalX-p.x,goalZ-p.z),dt*(alarm?4.1:1.4));
   const tx=p.x+Math.sin(yaw)*speed,tz=p.z+Math.cos(yaw)*speed;
   const blocked=(u,v)=>Math.abs(Math.abs(u-b.x)-13)<10.4&&Math.abs(Math.abs(v-b.z)-12)<4.9;
   if(!blocked(tx,tz)){p.x=tx;p.z=tz}
   else if(!blocked(tx,p.z))p.x=tx;
   else p.z+=Math.sign(b.z-p.z)*speed;
   p.y=ground(p.x,p.z);
   if(!alarm||custody||Math.abs(p.y-S.y)>4)return;
   if(d<1.75){arrest();return}
   if(t<next||d>48)return;
   const from=p.clone().add(new V(0,1.32,0)),end=new V(S.x,S.y+1.17,S.z);
   if(obstacle(from,end))return;
   next=t+1.35;g.userData.shot=t;window.arsenal?.trace({x:p.x,y:p.y,z:p.z},end);
   if(combat.hp<=16)arrest();
   else if(combat.damage(9,'حرس الصحراء'))bodyMark(player,from);
  });
  for(const a of actors)if(a.parent.visible||a.parent!==lawyer)a.step(a.parent===lawyer&&custody<6?0:t,!!alarm,t-(a.parent.userData.shot??-10)<.13?1:0);
 }
 return {ready,step,film,impact,alert,received:p=>bodyMark(player,new V(p.x,p.y,p.z)),get locked(){return custody>0}};
};
