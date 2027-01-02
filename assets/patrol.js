window.createPatrol=function({T,scene,player,S,base,combat,ground,cam,clearInput,exitCar,msg,load,pose}){
 const {guards,bounds:b,group}=base,V=T.Vector3;
 const x=b.x+13,z=b.z+5,y=ground(x,z);
 let alarm=0,custody=0,next=0,nextScope=0,alertX=0,alertZ=0;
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
   if(hit.guard){fired=true;alert()}
  }else if(end.y<=ground(end.x,end.z)+.15)mark(scene,end,new V(0,1,0));
  return true;
 }
 function alert(){
  if(custody)return;
  if(!alarm){msg('الحرس يلاحقك · ابتعد عن القاعدة');window.FrontierGameSound?.event('alert',{position:{x:b.x,y,z:b.z},range:120})}
  alertX=S.x;alertZ=S.z;alarm=24;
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
  let aim,rifle;
  if(!lawyer){
   const kitParts=await kit,[gear,gun,glove]=kitParts;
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
   const sniper=parent.userData.role==='sniper';
   const weapon=sniper?'falcon':'pulse';
   rifle=(sniper?kitParts[3]:gun).scene.clone();
   if(sniper)rifle.add(kitParts[4].scene.clone());
   rifle.userData.ignoreShot=true;
   fitWeaponGloves(rifle,glove,weapon);scene.add(rifle);
   FrontierCrew.grip(rig,2);
   const solve=createWeaponPose(T,bones,set),view=new T.PerspectiveCamera();
   aim=(live,kick,t)=>{
    FrontierCrew.expression(rig,(t+parent.id*.31)%4.3<.09?.85:0,.0015*Math.sin(t+parent.id));

    if(!rifle.visible)return;
    view.position.copy(parent.position);view.position.y+=1.4;
    view.rotation.set(parent.userData.pitch??(live?0:-.28),parent.rotation.y+Math.PI,0,'YXZ');
    solve(rifle,weapon,view,live?.8:0,kick);
   };
  }else{
   const tie=new T.Mesh(new T.BoxGeometry(.052,.29,.025),new T.MeshStandardMaterial({color:0x983825}));
   tie.position.set(0,.304,.14);bones.Body.add(tie);
  }
  if(!lawyer)Object.assign(parent.userData,{actor:rig,rotate:set,profile:look.id,
   clothing:{...look,base:'night',top:'long',bottom:'cargo',outer:'off',scarf:'off',fabric:'camo',shoes:'#493c30'}});
  parent.clear();parent.add(rig);parent.userData.ignoreShot=true;
  actors.push({parent,rig,rifle,step(t,live,kick){
   for(const side of ['L','R']){
    const v=(parent.userData.walking===false?0:1)*Math.sin(t*8)*(side==='L'?1:-1)*.41;
    set('Thigh.'+side,v,0,0);set('Shin.'+side,-Math.max(0,v),0,0);
    set('Arm.'+side,-v,0,0);
   }
   aim?.(live,kick,t);
  }});
 }
 const kit=Promise.all([load('./assets/Patrol.glb?v=webbing1'),load('./assets/arsenal/pulse.glb?v=grips1'),FieldGrips.load(new T.GLTFLoader()),load('./assets/arsenal/falcon.glb?v=grips1'),load('./assets/arsenal/optic1.glb')]).then(parts=>{
  cloth(parts[0].scene.getObjectByName("Carrier").material);
  FieldGrips.finish(T,parts[1].scene);
  FieldGrips.finish(T,parts[3].scene);
  // Keep player skins and the shared glove template untouched.
  parts[2]=parts[2].clone();
  for(const model of [parts[1].scene,parts[3].scene,parts[2]]){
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
 const ready=Promise.all([actor(lawyer),...guards.map((g,i)=>actor(g.g,roster[(i+Math.floor(i/4))%roster.length]))]).catch(console.error);
 // Cell 07. Fixed wings flank a single sliding gate.
 const cell=new T.Group(),bars=new T.Group();
 scene.add(cell);cell.position.set(x,y,z);cell.add(bars);
 const material=color=>new T.MeshStandardMaterial({color,roughness:.84});
 const steel=material(0x243038),wall=material(0x786f5d),paint=material(0x335557);
 const brass=material(0xc89141),linen=material(0x687b70),light=new T.MeshBasicMaterial({color:0xffedbb});
 const cube=new T.BoxGeometry();
 function box(mat,X,Y,Z,w,h,d,parent=cell){
  const o=new T.Mesh(cube,mat);o.scale.set(w,h,d);o.position.set(X,Y,Z);
  o.receiveShadow=true;parent.add(o);return o;
 }
 for(const side of [-1,1]){
  box(wall,side*1.86,1.5,.55,.14,3,4);
  box(paint,side*1.86,.51,.55,.16,1.02,4);
  box(steel,side*.71,1.35,-1.4,.12,2.7,.15);
  for(let i=1;i<=5;i++)box(steel,side*(.71+i*.2),1.34,-1.4,.04,2.66,.04);
  for(const h of [.08,.92,2.6])box(steel,side*1.28,h,-1.4,1.15,.075,.07);
 }
 for(let i=-3;i<=3;i++)box(steel,i*.21,1.32,-1.51,.044,2.64,.045,bars);
 for(const h of [.08,.92,2.57])box(steel,0,h,-1.51,1.34,.09,.075,bars);
 box(brass,.55,1.04,-1.52,.19,.23,.09,bars);
 box(steel,0,2.74,-1.44,3.85,.24,.31);
 box(wall,0,1.5,2.46,3.84,3,.12);
 box(paint,0,.51,2.44,3.84,1.02,.13);
 box(steel,0,-.045,.55,3.84,.12,4);
 box(wall,0,2.96,.55,3.94,.17,4.2);
 box(steel,0,2.83,.44,1.53,.1,.26);
 box(light,0,2.77,.44,1.39,.035,.18);
 // Bunk, folded blanket, recessed light well and numbered lintel.
 box(steel,-1.31,.38,1.02,.84,.13,2.16);
 box(linen,-1.31,.51,1.02,.8,.14,2.12);
 box(wall,-1.31,.625,1.8,.64,.09,.36);
 box(paint,-1.31,.61,.34,.81,.08,.52);
 for(const u of [-1.62,-1])for(const v of [.09,1.94])box(steel,u,.18,v,.06,.36,.06);
 box(steel,0,2.06,2.34,1.56,.66,.12);
 box(light,0,2.06,2.27,1.44,.54,.02);
 for(let i=-3;i<=3;i++)box(steel,i*.2,2.06,2.24,.04,.6,.04);
 const plaque=document.createElement('canvas');plaque.width=512;plaque.height=96;
 const ctx=plaque.getContext('2d');ctx.fillStyle='#13262b';ctx.fillRect(0,0,512,96);
 ctx.fillStyle='#ffda87';ctx.font='bold 56px sans-serif';ctx.textAlign='center';ctx.fillText('التوقيف   •   07',256,67);
 const sign=new T.Mesh(new T.PlaneGeometry(1.52,.285),new T.MeshBasicMaterial({map:new T.CanvasTexture(plaque)}));
 sign.rotation.y=Math.PI;sign.position.set(0,2.75,-1.61);cell.add(sign);
 const lamp=new T.PointLight(0xffdda0,.65,4);lamp.position.set(.45,2.57,.5);cell.add(lamp);
 const signal=box(new T.MeshBasicMaterial({color:0xc2482b}),.72,2.31,-1.5,.1,.18,.12);
 const caption=document.createElement('div');
 caption.dir='rtl';caption.hidden=true;
 caption.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:1200;background:linear-gradient(#020910aa,transparent 22%,transparent 65%,#020910e6);color:white;text-align:center;font:bold clamp(15px,2.4vw,23px) system-ui;text-shadow:0 2px 5px black';
 caption.innerHTML=`<style>body.inCustody :is(#joy,#act,#strike,#vitals,#hud,#top){visibility:hidden!important} body.cityCustodyActive :is(#joy,#act,#strike,#bj,#br,#bd,#miniMap,#compass,#contextActions,#vitals,#top){visibility:hidden!important;pointer-events:none!important}</style>
 <div style="position:absolute;top:6%;width:100%;font-size:.72em;color:#ffdb93">حرس الصحراء　 /　 توقيف 07</div>
 <div style="position:absolute;bottom:6%;width:90%;left:5%"><small style="color:#ffce74"></small><div role="status"></div>
 <div style="margin:10px auto 0;width:32%;height:3px;background:#ffffff40"><div style="height:100%;background:#ffce74;transform-origin:right"></div></div></div>`;
 document.body.append(caption);
 const speaker=caption.querySelector('small'),line=caption.querySelector('[role]'),progress=caption.lastElementChild.lastElementChild.firstElementChild;
 let fired=false,charge='',visits=0,cityCustody=null;
 function arrest(){
  exitCar();clearInput();window.arsenal?.holster();alarm=0;custody=15;window.FrontierGameSound?.event('lock');
  charge=fired?'سجّلنا إطلاق نار على الدورية. سلاحك يبقى في الحقيبة.':'اعتديت على الحرس. بنراجع تسجيل البوابة.';
  fired=false;visits++;caption.hidden=false;document.body.classList.add('inCustody');
  signal.material.color.setHex(0xe74825);
  Object.assign(S,{x,y,z,vy:0,grounded:true});player.position.set(x,y,z);
 }
 // City traffic incidents use the existing fictional game holding cell, not combat.
 function arrestCity(release){
  if(custody||S.dead)return false;
  exitCar();clearInput();window.arsenal?.holster();alarm=0;fired=false;
  custody=25;cityCustody={release};window.FrontierVoices?.playGap('general_system.gap_custody_countdown',{seconds_left:25});caption.hidden=false;document.body.classList.add('inCustody','cityCustodyActive');
  caption.firstElementChild.nextElementSibling.textContent='دوريات قفار　 /　 توقيف 07';
  signal.material.color.setHex(0xe74825);bars.position.x=0;
  Object.assign(S,{x,y,z,vy:0,grounded:true});player.position.set(x,y,z);
  window.FrontierGameSound?.event('lock');return true;
 }
 function endCity(abort=false){
  const c=cityCustody;cityCustody=null;custody=0;bars.position.x=0;lawyer.visible=lamp.visible=false;caption.hidden=true;
  document.body.classList.remove('inCustody','cityCustodyActive');signal.material.color.setHex(0xc2482b);
  caption.firstElementChild.nextElementSibling.textContent='حرس الصحراء　 /　 توقيف 07';clearInput();
  if(!abort)c?.release?.();
 }
 function filmCity(dt){
  if(S.dead){endCity(true);return}
  if(S.paused||!window.frontierPlaying||document.hidden)dt=0;
  custody=Math.max(0,custody-dt);clearInput();
  const passed=25-custody,slide=Math.max(0,Math.min(1,(3-custody)/1.4));
  bars.position.x=-1.38*slide*slide*(3-2*slide);if(slide)signal.material.color.setHex(0x56eda2);
  Object.assign(S,{x,y:y+.015,z,vy:0,grounded:true,fa:Math.PI,face:Math.PI});
  player.visible=true;player.position.set(x,S.y,z);player.rotation.set(0,Math.PI,0);
  for(const side of ['L','R'])for(const part of ['Thigh','Shin','Foot','Arm','Forearm','Hand'])pose(part+'.'+side,0,0,0);
  speaker.textContent='توقيف داخل اللعبة';
  const cityLine=custody>3?'مخالفة التفحيط · الإفراج خلال '+Math.ceil(custody)+' ثانية':'انتهى التوقيف · جارٍ الإفراج';if(line.textContent!==cityLine){line.textContent=cityLine;if(custody<=3)window.FrontierVoices?.play('general_system.custody_ending')}
  progress.style.transform='scaleX('+(passed/25)+')';
  cam.position.set(x-.8+Math.min(1,passed*.06),y+1.52,z-1.25);cam.lookAt(x,y+1.26,z+.25);
  if(!custody)endCity();
 }
 function film(dt){
  const now=performance.now();
  while(marks.length&&now-marks[0].time>25000)removeMark();
  cell.visible=!!custody||cam.position.distanceToSquared(cell.position)<130*130;
  lamp.visible=!!custody;
  if(cityCustody){filmCity(dt);return;}
  if(!custody)return;
  custody=Math.max(0,custody-dt);clearInput();
  const elapsed=15-custody,walk=Math.max(0,4-custody);
  const slide=Math.min(1,Math.max(0,6-custody));
  bars.position.x=-1.38*slide*slide*(3-2*slide);
  if(slide)signal.material.color.setHex(0x56eda2);
  const Z=z-walk*1.7,Y=walk>1?ground(x,Z):y+.015;
  Object.assign(S,{x,y:Y,z:Z,vy:0,fa:Math.PI,face:Math.PI});
  player.visible=true;player.position.set(x,Y,Z);player.rotation.set(0,Math.PI,0);
  for(const side of ['L','R']){
   const swing=Math.sin(walk*8)*(side==='L'?1:-1)*.42;
   pose('Thigh.'+side,swing,0,0);pose('Shin.'+side,-Math.max(0,swing),0,0);pose('Arm.'+side,-swing*.65,0,0);
  }
  lawyer.visible=custody<=12;
  lawyer.position.set(x+.62,y,z-2.48-Math.max(0,custody-8)*1.12);
  lawyer.rotation.y=walk?-.32-Math.min(1,walk)*1.2:-.24;
  const [who,words]=custody>12?['ضابط المناوبة',charge]:
   custody>9?['الاستقبال',visits>1?'رجع محاميك يا طويل العمر. يعرف الطريق.':'الأستاذ ناصر عند البوابة ومعه أوراق الكفالة.']:
   custody>6?['ناصر  ·  المحامي','قدّمت الكفالة. أول ما تضيء اللمبة الخضراء، تحرّك.']:
   custody>4?['ضابط المناوبة','اعتمدنا الكفالة. افتحوا سبعة.']:
   ['ناصر  ·  المحامي',visits>1?'خلّها آخر زيارة لنا هنا، اتفقنا؟':'امشِ من هنا. بوابة الخروج قدّامك.'];
  if(line.textContent!==words){speaker.textContent=who;line.textContent=words;const V=window.FrontierVoices,actor=V?.speaker(who);if(actor)V.playText(words,actor)}
  progress.style.transform='scaleX('+(elapsed/15)+')';
  if(custody>12){
   cam.position.set(x-.68+elapsed*.13,y+1.49,z-1.28);cam.lookAt(x,y+1.37,z);
  }else if(custody>9){
   cam.position.set(x-.67,y+1.58,z+1.32-(12-custody)*.09);cam.lookAt(x+.44,y+1.4,lawyer.position.z);
  }else if(custody>6){
   cam.position.set(x-.42,y+1.54,z-1.67);cam.lookAt(x+.62,y+1.46,lawyer.position.z);
  }else if(custody>4){
   cam.position.set(x-.39,y+1.47,z-4.65);cam.lookAt(x,y+1.42,z-1.4);
  }else{
   cam.position.set(x-1.12,y+1.35,Z-3.7);cam.lookAt(x,y+1.13,Z);
  }
  if(!custody){
   bars.position.x=0;lawyer.visible=lamp.visible=false;caption.hidden=true;
   document.body.classList.remove('inCustody');signal.material.color.setHex(0xc2482b);
   S.y=ground(S.x,S.z);S.yaw=0;clearInput();
  }
 }
 function step(dt,t){
  alarm=Math.max(0,alarm-dt);
  if(S.dead||S.car||custody||Math.hypot(S.x-alertX,S.z-alertZ)>115)alarm=0;
  if(!alarm)fired=false;
  for(const post of guards){
   const {g,phase,originX,originZ,role,path}=post,p=g.position;
   const sniper=role==='sniper',fixed=sniper||role==='gate';
   const d=Math.hypot(S.x-p.x,S.z-p.z);
   const live=!!alarm&&d<(sniper?110:65);
   const data=g.userData;
   data.live=live;data.walking=false;
   if(!g.visible||post.engaged)continue;
   // A fixed post watches its sector. Roving units resume the same waypoint after an alert.
   if(fixed){
    const bearing=sniper?Math.atan2(originX-b.x,originZ-b.z):Math.PI;
    g.rotation.y=live?Math.atan2(S.x-p.x,S.z-p.z):bearing+.56*Math.sin(t*.47+phase);
    data.pitch=live?Math.atan2(S.y-p.y-.13,d):-.28;
   }else{
    let tx=originX+Math.sin(t*.55+phase)*1.8,tz=originZ+Math.cos(t*.55+phase)*1.8;
    if(path){
     post.index??=1;post.direction??=1;
     if(Math.hypot(path[post.index].x-p.x,path[post.index].z-p.z)<.18){
      if(post.index===0||post.index===path.length-1)post.direction*=-1;
      post.index+=post.direction;
     }
     tx=path[post.index].x;tz=path[post.index].z;
    }
    if(live){tx=S.x;tz=S.z}
    const dx=tx-p.x,dz=tz-p.z,len=Math.hypot(dx,dz);
    g.rotation.y=Math.atan2(dx,dz);
    const speed=Math.min(len,dt*(live?4.1:1.4));
    const dest={x:p.x+Math.sin(g.rotation.y)*speed,z:p.z+Math.cos(g.rotation.y)*speed};
    if(live||!path||post.returning)base.collide?.(dest,.34);
    post.returning=live||(post.returning&&len>1.5&&!!path);
    data.walking=Math.hypot(dest.x-p.x,dest.z-p.z)>.001;
    p.x=dest.x;p.z=dest.z;
    if(d<160)p.y=ground(p.x,p.z);
   }
   if(!live||custody||(!sniper&&Math.abs(p.y-S.y)>4))continue;
   const capture=!sniper&&d<1.75;
   if(!capture&&(d>(sniper?105:48)||t<(sniper?nextScope:next)||t<(post.checkAt||0)))continue;
   post.checkAt=t+.35;
   const from=p.clone().add(new V(0,1.32,0)),end=new V(S.x,S.y+1.17,S.z);
   if(obstacle(from,end))continue;
   if(capture){arrest();continue}
   if(sniper)nextScope=t+3.8;else next=t+1.35;
   data.shot=t;window.arsenal?.trace({x:p.x,y:p.y,z:p.z},end);
   if(combat.hp<=16)arrest();
   else if(combat.damage(sniper?14:9,sniper?'قناص البرج':'حرس الصحراء'))bodyMark(player,from);
  }
  for(const a of actors){
   const o=a.parent;
   if(o===lawyer){if(o.visible)a.step(custody<=8?0:t,false,0);continue}
   const visible=o.visible&&o.position.distanceToSquared(cam.position)<(o.userData.role==='sniper'?140:110)**2;
   if(o.userData.encounter){a.rig.visible=!o.userData.replaced;a.rifle.visible=false;continue}
   a.rig.visible=a.rifle.visible=visible;
   if(visible)a.step(t,o.userData.live,t-(o.userData.shot??-10)<.13?1:0);
  }
 }
 return {ready,step,film,arrestCity,impact,alert,get cityCustody(){return cityCustody?custody:0},received:p=>bodyMark(player,new V(p.x,p.y,p.z)),get locked(){return custody>0},get audioState(){return {active:alarm>0&&!custody,x:b.x,y,z:b.z}}};
};
