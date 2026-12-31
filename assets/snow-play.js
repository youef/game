/* Snow-day social play. This module is intentionally isolated from combat:
 * no damage, weapon state, health, physics impulses, arrests, or score changes.
 */
(function(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 const finite=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
 const CAP=12,COST=4,RANGE=14,THROW_MS=900,BUILD_MS=1500,MAX_SCULPTURES=16;
 const hash=(x,z,s)=>{let a=(Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1274126177))>>>0;a=Math.imul(a^(a>>>13),1274126177)>>>0;return ((a^(a>>>16))>>>0)/4294967296};
 function arc(a,b,t){const u=clamp(t,0,1),lift=.65+Math.min(1.9,dist(a,b)*.13);return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u+4*lift*u*(1-u),z:a.z+(b.z-a.z)*u}}
 function validPacket(v,p){
  if(!v||!p||!Number.isSafeInteger(v.seq)||v.seq<1||!finite(v.from)||!finite(v.to)||!finite(p)||p.hp<=0||p.vehicle||p.ride||p.swim!=null)return false;
  if(dist(v.from,{x:p.x,y:p.y+1.28,z:p.z})>3.25)return false;
  if(v.kind==='throw')return dist(v.from,v.to)<=RANGE+1.5&&typeof v.victim==='string'&&v.victim.length<=80;
  if(v.kind==='build')return dist(v.from,v.to)<=3.8;
  return false;
 }
 function selectTarget(origin,dir,targets){
  let best=null,score=Infinity;
  for(const t of targets){if(!finite(t))continue;const x=t.x-origin.x,z=t.z-origin.z,d=Math.hypot(x,z);if(d<.75||d>RANGE||Math.abs(t.y-origin.y)>3.2)continue;
   const dot=(x*dir.x+z*dir.z)/d;if(dot<.66)continue;
   const s=d/14+(1-dot)*3;if(s<score){best=t;score=s}
  }return best;
 }
 const flight=(a,b)=>clamp(dist(a,b)/16,.32,.95);
 function pose(kind,t,apply){
  t=clamp(t,0,1);
  // Smoothly blend onto and off the ordinary gait; never alter the root or legs.
  const w=Math.sin(Math.PI*t)**.6;
  if(kind==='throw'){
   const wind=Math.sin(Math.PI*clamp(t/.46,0,1));
   const follow=Math.sin(Math.PI*clamp((t-.22)/.78,0,1));
   apply('Body',.04,-.34*wind+.28*follow,.05,w);
   apply('Arm.R',.65+1.55*wind+.81*follow,-.35*wind,-.35,w);
   apply('Forearm.R',.7+1.1*wind-.38*follow,0,.16,w);
   apply('Hand.R',-.18,0,.15,w);apply('Arm.L',.5-.23*wind,0,.24,w);
   apply('Forearm.L',.62,0,-.18,w);
  }else if(kind==='react'){
   const shock=Math.sin(Math.PI*clamp(t/.6,0,1)),laugh=Math.sin(t*23)*.075;
   apply('Body',-.12*shock+Math.max(0,t-.45)*laugh,0,.09*shock,w);
   apply('Head',-.14*shock,.12*Math.sin(t*14),.07*Math.sin(t*9),w);
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    apply('Arm.'+side,.66+1.12*shock,0,sign*(.28+.25*shock),w);
    apply('Forearm.'+side,1.03+.36*shock,0,-sign*.32,w);
   }
  }else if(kind==='collect'||kind==='build'){
   apply('Body',.38,0,0,w);apply('Head',.2,0,0,w);
   for(const side of ['L','R']){const s=side==='L'?1:-1;apply('Arm.'+side,.65,0,s*.24,w);apply('Forearm.'+side,1.12,0,-s*.35,w)}
  }
 }
 function create(c){
  const T=c.T,root=new T.Group();root.name='Snow day playground';c.scene.add(root);
  const powder=new T.MeshStandardMaterial({color:0xe8f5ff,roughness:.94});
  const ice=new T.MeshStandardMaterial({color:0xc7e2f2,roughness:.63});
  const coal=new T.MeshStandardMaterial({color:0x263442,roughness:1});
  const carrot=new T.MeshStandardMaterial({color:0xf69336,roughness:.8});
  const scarf=new T.MeshStandardMaterial({color:0xb63e43,roughness:.87});
  const twig=new T.MeshStandardMaterial({color:0x6e5138,roughness:1});
  const sphere=new T.IcosahedronGeometry(1,2),tinySphere=new T.IcosahedronGeometry(1,1);
  const cylinder=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,12);
  const stickGeo=new T.CylinderGeometry(.025,.034,1,6),box=new T.BoxGeometry(1,1,1);
  function mesh(g,mat,parent,x,y,z,sx,sy,sz){const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.userData.noSnow=true;m.userData.ignoreShot=true;parent.add(m);return m}
  function group(){const g=new T.Group();g.userData.noSnow=true;g.userData.ignoreShot=true;root.add(g);return g}
  function stick(g,a,b){const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),m=mesh(stickGeo,twig,g,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1,v.length(),1);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());}
  function snowman(){
   const g=group();mesh(sphere,powder,g,0,.42,0,.56,.56,.55);mesh(sphere,powder,g,0,1.13,0,.43,.44,.43);mesh(sphere,powder,g,0,1.70,0,.33,.35,.33);
   for(const x of [-.115,.115])mesh(tinySphere,coal,g,x,1.79,.30,.037,.037,.037);
   const nose=mesh(cone,carrot,g,0,1.68,.42,.065,.24,.065);nose.rotation.x=Math.PI/2;
   for(let i=0;i<5;i++)mesh(tinySphere,coal,g,(i-2)*.043,1.57+.025*Math.abs(i-2),.305,.018,.018,.018);
   for(const y of [.93,1.1,1.26])mesh(tinySphere,coal,g,0,y,.397,.034,.034,.034);
   mesh(cylinder,scarf,g,0,1.48,0,.34,.105,.34);const tail=mesh(box,scarf,g,.20,1.28,.34,.14,.36,.055);tail.rotation.z=-.23;
   mesh(cylinder,coal,g,0,1.98,0,.40,.07,.40);mesh(cylinder,coal,g,0,2.10,0,.26,.24,.26);mesh(cylinder,scarf,g,0,2.025,0,.268,.06,.268);
   for(const k of [-1,1]){stick(g,[k*.33,1.14,0],[k*.85,1.47,.03]);stick(g,[k*.69,1.37,.02],[k*.76,1.59,.06]);stick(g,[k*.76,1.41,.02],[k*.91,1.37,.1]);}
   g.visible=false;return g;
  }
  function pile(){
   const g=group();mesh(sphere,ice,g,0,.065,0,.57,.10,.44);
   for(let i=0;i<7;i++){const a=i*2.39996,r=i<5?.29:.13;mesh(tinySphere,powder,g,Math.cos(a)*r,.17+(i>=5?.16:0),Math.sin(a)*r,.135,.135,.135)}
   g.visible=false;return g;
  }
  // Bake each sculpture into a handful of shared material batches; clone
  // the baked geometry, not dozens of meshes per snowman. This matters on iOS.
  function bake(g){
   const materialGroups=new Map(),p=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
   for(const m of [...g.children]){
    m.updateMatrix();normal.getNormalMatrix(m.matrix);
    const geo=m.geometry,pa=geo.attributes.position,na=geo.attributes.normal,idx=geo.index;
    let bucket=materialGroups.get(m.material);if(!bucket)materialGroups.set(m.material,bucket={pos:[],norm:[]});
    for(let i=0;i<(idx?.count??pa.count);i++){
     const k=idx?idx.getX(i):i;p.fromBufferAttribute(pa,k).applyMatrix4(m.matrix);n.fromBufferAttribute(na,k).applyMatrix3(normal).normalize();
     bucket.pos.push(p.x,p.y,p.z);bucket.norm.push(n.x,n.y,n.z);
    }g.remove(m);
   }
   for(const [mat,b] of materialGroups){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.norm,3));geo.computeBoundingSphere();
    const m=new T.Mesh(geo,mat);m.userData.noSnow=true;m.userData.ignoreShot=true;g.add(m);
   }return g;
  }
  function pool(factory,count){const seed=bake(factory()),list=[seed];for(let i=1;i<count;i++){const g=seed.clone(true);root.add(g);list.push(g)}return list}
  const piles=pool(pile,20),snowmen=pool(snowman,8+MAX_SCULPTURES),decor=snowmen.slice(0,8),made=snowmen.slice(8);
  const balls=Array.from({length:24},()=>{const g=mesh(tinySphere,powder,root,0,0,0,.125,.125,.125);g.visible=false;return {g,age:0}});
  const held=mesh(tinySphere,powder,root,0,0,0,.125,.125,.125);held.visible=false;
  const bursts=new T.InstancedMesh(tinySphere,powder,160),dummy=new T.Object3D();bursts.count=0;bursts.frustumCulled=false;bursts.userData.noSnow=true;bursts.userData.ignoreShot=true;root.add(bursts);
  const particles=[],sculptures=[],available=[],picked=new Map(),animations=new Map(),npcAnimations=new Map();
  let inventory=0,lastCollect=-Infinity,lastThrow=-Infinity,lastBuild=-Infinity,seq=0,snowed=false,lastGrid='',localAnim=null,pending=null,now=0,near=null,active=false;
  const label=(ar,en)=>window.GameI18n?.t(ar,en)??ar;
  const ui=(id,fn)=>{const b=document.createElement('button');b.id=id;b.type='button';b.hidden=true;b.dataset.noI18n='';b.onclick=fn;window.addContextAction(b);return b};
  const gather=ui('snowCollect',collect),throwButton=ui('snowThrow',throwBall),build=ui('snowBuild',buildSnowman);
  function text(b,s){if(b.textContent!==s)b.textContent=s}
  function notify(ar,en){c.msg(label(ar,en))}
  function position(x,z){const y=c.ground(x,z);return {x,y,z}}
  function open(p,r){return finite(p)&&c.open(p.x,p.y,p.z,r)}
  function direction(){
   const q=c.camera.getWorldDirection(new T.Vector3()),d=Math.hypot(q.x,q.z),a=c.snapshot().yaw;
   return d>.05?{x:q.x/d,z:q.z/d}:{x:Math.sin(a),z:Math.cos(a)};
  }
  function placeGrid(){
   available.length=0;let i=0;
   const cx=Math.floor(c.S.x/8),cz=Math.floor(c.S.z/8),spots=[];
   for(let x=cx-2;x<=cx+2;x++)for(let z=cz-2;z<=cz+2;z++){const key=x+','+z,p=position(x*8+hash(x,z,11)*6+1,z*8+hash(x,z,17)*6+1);if(open(p,.52))spots.push({key,...p})}
   spots.sort((a,b)=>Math.hypot(a.x-c.S.x,a.z-c.S.z)-Math.hypot(b.x-c.S.x,b.z-c.S.z));
   for(const p of spots.slice(0,piles.length)){
    if((picked.get(p.key)||0)>now)continue;
    const g=piles[i++];g.visible=true;g.position.set(p.x,p.y,p.z);g.rotation.y=hash(Math.floor(p.x),Math.floor(p.z),20)*6.28;available.push(p);
   }
   for(;i<piles.length;i++)piles[i].visible=false;
   const dx=Math.floor(c.S.x/27),dz=Math.floor(c.S.z/27);i=0;
   for(let x=dx-1;x<=dx+1;x++)for(let z=dz-1;z<=dz+1;z++){
    if(i>=decor.length||hash(x,z,32)<.29)continue;
    const p=position(x*27+3+hash(x,z,34)*21,z*27+3+hash(x,z,35)*21);
    if(!open(p,.9)||sculptures.some(s=>dist(s,p)<3))continue;
    const g=decor[i++];g.visible=true;g.position.set(p.x,p.y,p.z);g.rotation.y=hash(x,z,36)*6.28;
   }for(;i<decor.length;i++)decor[i].visible=false;
   for(const [key,end] of picked)if(end<=now)picked.delete(key);
  }
  function canAct(){return active&&c.ready()}
  function collect(){
   if(!canAct()||pending||inventory>=CAP||now-lastCollect<550)return false;
   lastCollect=now;inventory=Math.min(CAP,inventory+(near?3:1));
   if(near){picked.set(near.key,now+14000);near=null;lastGrid=''}
   localAnim={kind:'collect',start:now,duration:550};notify('جمعت ثلجاً · '+inventory+'/'+CAP,'Snow collected · '+inventory+'/'+CAP);return true;
  }
  function origin(){const v=c.snapshot();return {x:v.x,y:v.y+1.28,z:v.z}}
  function throwBall(){
   if(!canAct()||!inventory||pending||now-lastThrow<THROW_MS)return false;
   inventory--;lastThrow=now;localAnim={kind:'throw',start:now,duration:780};pending={release:now+260};return true;
  }
  function releaseThrow(){
   const originPoint=origin(),hand=c.hand?.(),from=finite(hand)&&dist(hand,originPoint)<1.5?{x:hand.x,y:hand.y,z:hand.z}:originPoint;
   const dir=direction(),selection=selectTarget(from,dir,c.targets().filter(t=>!c.line||c.line(from,t)>.96));
   let to=selection?{x:selection.x,y:selection.y,z:selection.z}:position(from.x+dir.x*10,from.z+dir.z*10);
   if(!selection)to.y+=.13;
   if(dist(from,to)>RANGE+.8){const r=(RANGE+.8)/dist(from,to);to={x:from.x+(to.x-from.x)*r,y:from.y+(to.y-from.y)*r,z:from.z+(to.z-from.z)*r}}
   if(!finite(to)){inventory=Math.min(CAP,inventory+1);return false}
   if(!selection&&c.line){const fraction=clamp(c.line(from,to),.03,1);if(fraction<1){to={x:from.x+(to.x-from.x)*fraction,y:from.y+(to.y-from.y)*fraction,z:from.z+(to.z-from.z)*fraction}}}
   const v={kind:'throw',seq:++seq,from,to,victim:selection?.id||''};
   launch(v,selection?.npc||null,true);c.send(v);return true;
  }
  function addSculpture(p,angle){
   if(sculptures.some(q=>dist(q,p)<1.65))return false;
   if(sculptures.length===made.length){const old=sculptures.shift();old.g.visible=false}
   const g=made.find(m=>!m.visible&&!sculptures.some(s=>s.g===m));if(!g)return false;
   g.position.set(p.x,p.y,p.z);g.rotation.y=angle;g.visible=true;sculptures.push({...p,g,expires:now+180000});
   lastGrid='';return true;
  }
  function buildSnowman(){
   if(!canAct()||pending||inventory<COST||now-lastBuild<BUILD_MS)return false;
   const from=origin(),dir=direction(),p=position(from.x+dir.x*2,from.z+dir.z*2);
   if(!open(p,.85)||dist(from,p)>3.4||!addSculpture(p,Math.atan2(-dir.x,-dir.z))){notify('اختر مساحة مفتوحة لرجل الثلج','Choose an open space for the snowman');return false}
   inventory-=COST;lastBuild=now;localAnim={kind:'build',start:now,duration:800};
   c.send({kind:'build',seq:++seq,from,to:p});burst(p,14);notify('بنيت رجل ثلج! ☃️','Snowman built! ☃️');return true;
  }
  function launch(v,npc,local){
   let b=balls.find(b=>!b.g.visible);if(!b)return false;
   b.from=v.from;b.to=v.to;b.npc=npc;b.victim=v.victim;b.local=local;b.age=0;b.duration=flight(v.from,v.to);
   b.g.visible=true;b.g.position.set(v.from.x,v.from.y,v.from.z);return true;
  }
  function burst(p,n=22){
   for(let i=0;i<n&&particles.length<160;i++){const a=Math.random()*6.28,v=.55+Math.random()*2.8;particles.push({x:p.x,y:p.y,z:p.z,vx:Math.sin(a)*v,vy:.7+Math.random()*2.5,vz:Math.cos(a)*v,age:0,life:.38+Math.random()*.49,r:.025+.055*Math.random()})}
  }
  function hit(b){
   burst(b.to);
   if(b.npc&&b.npc.visible&&Math.hypot(b.npc.position.x-b.to.x,b.npc.position.z-b.to.z)<1.4){
    npcAnimations.set(b.npc,{kind:'react',start:now,duration:1200});notify('هههه! 😄','Haha! 😄');
   }
   if(!b.local&&b.victim===c.id()&&c.ready()){
    const me=c.snapshot();if(dist(b.to,{x:me.x,y:me.y+1.13,z:me.z})<1.9){
     localAnim={kind:'react',start:now,duration:1250};notify('أصابك الثلج! 😄 بدون ضرر','Snowball hit! 😄 No damage');
    }
   }
   if(b.victim&&b.victim!==c.id()){
    const target=c.targets().find(t=>t.id===b.victim);
    if(target&&dist(b.to,target)<1.9)animations.set(b.victim,{kind:'react',start:now,duration:1250});
   }
  }
  function receive(v,id){
   if(v.kind==='throw'){
    animations.set(id,{kind:'throw',start:now-260,duration:780});launch(v,null,false);
   }else if(v.kind==='build'&&Math.abs(c.ground(v.to.x,v.to.z)-v.to.y)<.55&&open(v.to,.8)){
    addSculpture(v.to,Math.atan2(v.from.x-v.to.x,v.from.z-v.to.z));burst(v.to,14);
    animations.set(id,{kind:'build',start:now,duration:800});
   }
  }
  function peerPose(id,apply){const a=animations.get(id);if(!a)return;const q=(now-a.start)/a.duration;if(q>=1)animations.delete(id);else pose(a.kind,q,apply)}
  function clearRemote(){
   if(pending){inventory=Math.min(CAP,inventory+1);pending=null}held.visible=false;
   animations.clear();npcAnimations.clear();
   for(const b of balls)b.g.visible=false;
   for(const q of sculptures)q.g.visible=false;sculptures.length=0;lastGrid='';
   particles.length=0;bursts.count=0;
  }
  function step(dt,time){
   now=time*1000;active=c.cover()>.15&&c.ready()&&!c.indoor();
   const snow=c.cover()>.10;
   if(snow){const key=Math.floor(c.S.x/8)+','+Math.floor(c.S.z/8)+':'+Math.floor(now/1800);if(key!==lastGrid){lastGrid=key;placeGrid()}}
   else if(snowed){lastGrid='';for(const g of [...piles,...decor])g.visible=false;available.length=0}
   snowed=snow;near=null;let d=2.25;
   for(const p of available){const n=Math.hypot(p.x-c.S.x,p.z-c.S.z);if(n<d&&Math.abs(p.y-c.S.y)<.8){near=p;d=n}}
   for(let i=sculptures.length-1;i>=0;i--){const q=sculptures[i];if(now>q.expires){q.g.visible=false;sculptures.splice(i,1)}}
   gather.hidden=!active;gather.disabled=inventory>=CAP||!!pending;
   throwButton.hidden=!active;throwButton.disabled=inventory<=0||!!pending;
   build.hidden=!active||inventory<COST;build.disabled=!!pending;
   if(active){text(gather,label((near?'❄️ اجمع ٣':'❄️ اجمع')+' · '+inventory+'/'+CAP+' [U]',(near?'❄️ Gather 3':'❄️ Gather')+' · '+inventory+'/'+CAP+' [U]'));text(throwButton,label('⚪ ارمِ · '+inventory+' [T]','⚪ Throw · '+inventory+' [T]'));text(build,label('☃️ رجل ثلج [K]','☃️ Snowman [K]'))}
   for(const b of balls){if(!b.g.visible)continue;b.age+=dt;const p=arc(b.from,b.to,b.age/b.duration);b.g.position.set(p.x,p.y,p.z);if(b.age>=b.duration){b.g.visible=false;hit(b)}}
   let i=0;for(let k=particles.length-1;k>=0;k--){const p=particles[k];p.age+=dt;if(p.age>=p.life){particles.splice(k,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=6*dt;dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(p.r*(1-p.age/p.life));dummy.updateMatrix();bursts.setMatrixAt(i++,dummy.matrix)}
   bursts.count=i;bursts.instanceMatrix.needsUpdate=true;
   if(localAnim){const q=(now-localAnim.start)/localAnim.duration;if(q>=1)localAnim=null;else if(c.ready())pose(localAnim.kind,q,c.pose)}
   if(pending){
    if(!active){inventory=Math.min(CAP,inventory+1);pending=null;held.visible=false}
    else if(now>=pending.release){pending=null;held.visible=false;releaseThrow()}
    else {const hand=c.hand?.();held.visible=finite(hand)&&(c.visible?.()??true);if(held.visible)held.position.set(hand.x,hand.y,hand.z)}
   }else held.visible=false;
   for(const [g,a] of npcAnimations){const q=(now-a.start)/a.duration;if(q>=1||!g.parent||!g.visible){npcAnimations.delete(g);continue}if(!g.userData.encounter&&g.userData.rotate)pose(a.kind,q,(name,x,y,z)=>g.userData.rotate(name,x,y,z))}
   for(const [id,a] of animations)if(now-a.start>a.duration+200)animations.delete(id);
  }
  window.addEventListener('keydown',e=>{if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
   const fn={KeyU:collect,KeyT:throwBall,KeyK:buildSnowman}[e.code];if(fn&&fn())e.preventDefault();
  });
  return {step,receive,peerPose,clearRemote,collect,throwBall,buildSnowman,get inventory(){return inventory},root};
 }
 window.FrontierSnowPlay={create,arc,flight,validPacket,selectTarget,pose,CAP,COST,RANGE,THROW_MS,BUILD_MS};
})();
