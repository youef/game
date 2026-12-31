// One encounter per clearing. Distances and bone offsets are in metres.
window.islandSpecies=[
 {id:'rex',name:'تيرانوصور',hp:2400,speed:8.4,reach:6.6,power:38,wind:1,attack:.54,
  warning:'عضّة وشيكة · تحرّك جانبًا',info:'مفترس مخطّط يطاردك ويطبق فكّيه. راوغ ثم استهدف الرأس.'},
 {id:'spino',name:'سبينوصور',hp:2200,speed:6.5,reach:8,power:32,wind:1.4,attack:.86,
  warning:'ضربة ذيل · ابتعد ٨ أمتار',info:'له شراع أحمر وذيل يكتسح محيطه. تراجع وصوّب على الرأس.'},
 {id:'trike',name:'ترايسيراتوبس',hp:2600,speed:5.5,reach:18,power:46,wind:1.35,attack:1.05,
  warning:'اندفاع بالقرون · ابتعد عن مساره',info:'يخفض قرونه قبل الاندفاع. درعه يحمي الرأس، والخاصرة أضعف.'}
];
window.createIslandHunt=function({T,scene,S,island,combat,network,msg}){
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const turn=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const loader=new T.GLTFLoader(),sphere=new T.Sphere(),point=new T.Vector3();
 const hud=document.createElement('div'),title=document.createElement('div'),fill=document.createElement('div');
 hud.id='huntStatus';hud.hidden=true;hud.dir='rtl';
 hud.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:24%;pointer-events:none;z-index:480;color:white;background:#081725df;width:min(350px,44vw);border:1px solid #e7bc70;border-radius:9px;padding:5px 9px;text-align:center;font:bold clamp(11px,1.6vw,15px)/1.45 system-ui';
 fill.style.cssText='height:4px;background:#ec6650;border-radius:4px;margin-top:4px';
 hud.append(title,fill);document.body.append(hud);
 function reset(b){
  Object.assign(b,{hp:b.hpMax,x:b.home.x+23,z:b.home.z,yaw:-Math.PI/2,mode:'walk',left:0,phase:0,
   anger:0,flash:0,killer:'',swing:0,touched:-1,speed:0});
 }
 const beasts=window.islandSpecies.map((s,i)=>{
  const b={...s,home:island.habitats[i],hpMax:s.hp,speedMax:s.speed,tri:s.id==='trike',sail:s.id==='spino'};
  reset(b);return b;
 });
 let active=null,leader=false;
 function skin(){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78,skinning:true});
  // Scale pattern stays anchored in the undeformed skin through the entire stride.
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 hidePos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhidePos=position;');
   shader.fragmentShader='varying vec3 hidePos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=hidePos*vec3(19.,23.,18.)+.12*sin(hidePos.zxy*35.);
    float edge=length(fract(p)-.5);
    float fade=1.-smoothstep(.18,.72,length(fwidth(p)));
    diffuseColor.rgb*=.79+.085*sin(hidePos.y*17.+sin(hidePos.z*12.))+
      fade*(.21-.34*smoothstep(.32,.64,edge));
   `);
  };
  return mat;
 }
 async function load(b){
  b.loading=true;
  try{
   const {scene:root}=await loader.loadAsync('./assets/island/'+b.id+'.glb?v=hunt12');
   root.userData.ignoreShot=true;root.visible=false;
   const bones={};
   root.traverse(o=>{
    if(o.isBone)bones[o.name]=o;
    if(o.isMesh){o.frustumCulled=false;o.material=skin();b.material=o.material;o.castShadow=true}
   });
   b.bones=bones;b.height=bones.body.position.y;
   const shade=new Uint8Array(64*64*4);
   for(let i=0;i<4096;i++){
    const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
    shade[i*4+3]=Math.round(168*Math.max(0,1-r*r)**2);
   }
   const map=new T.DataTexture(shade,64,64,T.RGBAFormat);map.magFilter=T.LinearFilter;map.needsUpdate=true;
   const shadow=new T.Mesh(new T.PlaneGeometry(4.6,10),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
   shadow.rotation.x=-Math.PI/2;shadow.position.y=.065;root.add(shadow);
   b.root=root;scene.add(root);
  }catch(error){b.retry=performance.now()+8000;console.error(error);msg('تعذّر تحميل '+b.name+' · سنعيد المحاولة')}
  finally{b.loading=false}
 }
 function pose(b,t,dt){
  const q=b.bones,m=b.mode,dead=m==='down'?clamp(90-b.left,0,1):0;
  const walk=Math.min(1,b.speed/3),wind=m==='wind'?1-b.left/b.wind:m==='strike'?Math.max(0,1-(b.attack-b.left)*5):0;
  const strike=m==='strike'?1-b.left/b.attack:0,hit=Math.sin(strike*Math.PI);
  b.flash=Math.max(0,b.flash-dt);b.material.emissive.setRGB(b.flash*2,b.flash*.34,0);
  b.phase+=b.speed*dt*(b.tri?1.56:1.12);
  b.root.position.set(b.x,island.height(b.x,b.z),b.z);
  b.root.rotation.y=b.yaw+(b.sail?strike*2*Math.PI:0);
  q.body.position.y=b.height+(.036*Math.sin(t*2.1)+.062*Math.sin(b.phase*2)*walk)*(1-dead)-(b.height-.97)*dead;
  q.body.rotation.z=.051*Math.sin(b.phase)*walk+1.52*dead;
  q.neck.rotation.x=.045*Math.sin(t*2.4)+b.flash+(b.tri?.23*(wind+hit):b.sail?-.12*wind:.7*hit-.24*wind);
  q.skull.rotation.y=.07*Math.sin(t*1.2)*(1-walk);
  q.jaw.rotation.x=.095+.055*Math.cos(t*3)+.48*wind+.36*hit+.21*dead;
  for(let i=0;i<4;i++)q['tail'+i].rotation.y=.114*Math.sin(t*2.6-i*.83)+.07*Math.sin(b.phase-i)+.13*wind;
  for(const side of ['L','R'])for(const part of b.tri?['leg','fore']:['leg']){
   const n=part+side,a=b.phase+((side==='L')===(part==='leg')?0:Math.PI);
   const bend=.48*Math.max(0,Math.cos(a))*walk;
   q[n].rotation.x=.37*Math.sin(a)*walk-bend*.56;
   q[n+'K'].rotation.x=bend;
   q[n+'F'].rotation.x=-q[n].rotation.x-bend;
  }
  b.root.visible=m!=='down'||b.left>82;b.root.updateMatrixWorld(true);
 }
 function move(b,speed,dt){
  const x=b.x+Math.sin(b.yaw)*speed*dt,z=b.z+Math.cos(b.yaw)*speed*dt;
  if(distance({x,z},b.home)<b.home.radius*.78){b.x=x;b.z=z;b.speed=speed}
 }
 function simulate(b,players,t,dt){
  b.speed=0;b.left=Math.max(0,b.left-dt);b.anger=Math.max(0,b.anger-dt);
  if(b.mode==='down'){if(!b.left)reset(b);return}
  if(b.mode==='wind'){
   if(!b.left){b.mode='strike';b.left=b.attack;b.swing++}
   return;
  }
  if(b.mode==='strike'){
   if(!b.left){b.mode='rest';b.left=b.tri?2.6:1.85}
   else if(b.tri)move(b,19,dt);
   else if(!b.sail)move(b,3,dt);
   return;
  }
  if(b.mode==='rest'&&b.left)return;
  let target=null,best=b.anger?135:39;
  for(const p of players){
   const d=distance(p,b);
   if(d<best&&distance(p,b.home)<b.home.radius*.82){best=d;target=p}
  }
  if(target)b.anger=10;
  b.mode='walk';
  const goal=target||{x:b.home.x+Math.sin(t*.085)*21,z:b.home.z+Math.cos(t*.085)*18};
  const angle=turn(Math.atan2(goal.x-b.x,goal.z-b.z)-b.yaw);
  b.yaw+=clamp(angle,-dt*2.8,dt*2.8);
  if(target&&best<b.reach&&Math.abs(angle)<.24){b.mode='wind';b.left=b.wind;return}
  if(Math.abs(angle)<1.15&&distance(b,goal)>1.5)move(b,target?b.speedMax:1.5,dt);
  if(!target&&!b.anger)b.hp=Math.min(b.hpMax,b.hp+dt*9);
 }
 function contact(b){
  if(b.mode!=='strike'||b.left>b.attack*.8||b.touched===b.swing||!combat.vulnerable())return;
  const dx=S.x-b.x,dz=S.z-b.z,along=dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw),side=dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw);
  if(Math.abs(S.y-b.root.position.y)>3)return;
  if(b.sail?distance(S,b)>8:along<-.9||along>(b.tri?5:5.6)||Math.abs(side)>(b.tri?1.85:1.65))return;
  b.touched=b.swing;combat.damage(b.power,b.name);
 }
 function reward(b){
  if(b.killer===network.id&&performance.now()-b.lastShot<3000){
   b.lastShot=-Infinity;
   const coins=window.frontierSurvival?.credit(30);
   msg('هزمت '+b.name+(coins?' · +30 عملة':''));
  }
 }
 // Lowest active peer ID owns movement and health. Each client checks dodge
 // and damage against its own current position, once per replicated swing.
 function packet(){
  const b=active;if(!b?.root||!combat.vulnerable())return;
  return {id:b.id,x:b.x,z:b.z,yaw:b.yaw,hp:b.hp,mode:b.mode,left:b.left,swing:b.swing,speed:b.speed,killer:b.killer};
 }
 function valid(v,b){
  return v?.id===b.id&&[v.x,v.z,v.yaw,v.hp,v.left,v.speed].every(Number.isFinite)&&distance(v,b.home)<b.home.radius*.8&&
   v.hp>=0&&v.hp<=b.hpMax&&v.left>=0&&v.left<=90&&v.speed>=0&&v.speed<=19&&Number.isSafeInteger(v.swing)&&
   (v.hp===0?v.mode==='down':['walk','wind','strike','rest'].includes(v.mode));
 }
 function follow(b,v,dt){
  const died=b.hp>0&&!v.hp,blend=1-Math.exp(-dt*24);
  if(b.hp>v.hp)b.flash=.14;
  b.x+=(v.x-b.x)*blend;b.z+=(v.z-b.z)*blend;b.yaw+=turn(v.yaw-b.yaw)*blend;
  for(const key of ['hp','left','swing','mode','speed'])b[key]=v[key];
  b.killer=typeof v.killer==='string'?v.killer:'';
  if(died)reward(b);
 }
 function step(dt,t){
  const previous=active;
  active=null;leader=false;hud.hidden=true;
  for(const b of beasts){
   if(b.root)b.root.visible=false;
   if(distance(S,b.home)<185&&(!active||distance(S,b.home)<distance(S,active.home)))active=b;
   if(b.mode==='down'){
    b.left=Math.min(b.left,(b.until-performance.now())/1000);
    if(b.left<=0)reset(b);
   }
  }
  const b=active;if(!b)return;
  if(!b.root){if(!b.loading&&!(performance.now()<b.retry))load(b);return}
  const local=combat.vulnerable(),players=local?[S]:[];
  // Adopt a running fight before a newly arrived peer takes ownership.
  let owner=null,state=null;
  for(const [id,p] of network.targets()){
   const v=p.target;
   if(!v?.damageable||v.vehicle||v.ride||performance.now()-p.last>1300||distance(v,b.home)>185)continue;
   players.push(v);
   if(valid(v.hunt,b)&&(!owner||id<owner)){owner=id;state=v.hunt}
  }
  leader=local&&(!owner||network.id<owner);
  const join=b!==previous||!b.participating;
  if(state&&(!leader||join)){
   follow(b,state,join?1:dt);
   if(!b.hp)b.until=performance.now()+b.left*1000;
  }
  b.participating=local;
  if(leader)simulate(b,players,t,dt);
  pose(b,t,dt);contact(b);
  if(!local||distance(b,S)>75)return;
  const danger=['wind','strike'].includes(b.mode);
  const label=b.name+' · '+(!b.hp?'العودة بعد '+Math.ceil(b.left)+' ث':Math.ceil(b.hp)+' / '+b.hpMax+(danger?' · '+b.warning:b.mode==='rest'?' · فرصة للهجوم':''));
  if(title.textContent!==label)title.textContent=label;
  title.style.color=danger?'#ffb359':'#fff';fill.style.width=(100*b.hp/b.hpMax)+'%';hud.hidden=false;
 }
 function volumes(b,visit){
  const q=b.bones;
  function add(bone,z,r,zone='body',y=0){
   sphere.center.set(0,y,z).applyMatrix4(q[bone].matrixWorld);sphere.radius=r;visit(sphere,zone);
  }
  add('body',-.72,1.1);add('body',.56,1.19);add('neck',.38,.86);add('skull',.75,b.tri?1.23:.81,'head',.22);
  add('skull',b.sail?2.23:1.64,.65,'head');
  for(const n of b.tri?['legL','legR','foreL','foreR']:['legL','legR']){
   add(n,0,.6,'body',-.49);add(n+'K',0,.46);add(n+'F',0,.37);
  }
  if(b.sail){add('body',-.67,.9,'body',2);add('body',.62,.83,'body',1.72)}
  for(let i=0;i<3;i++)add('tail'+i,-.58,.79-i*.2,'tail');
 }
 function raycast(ray,limit){
  const b=active;if(!b?.root?.visible||!b.hp||!combat.vulnerable())return;
  let hit;
  volumes(b,(s,zone)=>{
   if(!ray.intersectSphere(s,point))return;
   const d=point.distanceTo(ray.origin);
   if(d<limit){limit=d;hit={id:b.id,distance:d,zone}}
  });
  return hit;
 }
 function hit(target,g,shooter=network.id){
  const b=active;if(!b?.hp||b.id!==target.id)return;
  if(shooter===network.id)b.lastShot=performance.now();
  if(!leader)return;
  const factor=target.zone==='head'?(b.tri?.52:1.65):target.zone==='tail'?.7:b.tri?1.35:1;
  const loss=Math.round((g.hunt||g.damage)*factor);
  b.hp=Math.max(0,b.hp-loss);b.flash=.16;b.anger=15;
  if(!b.hp){
   b.mode='down';b.left=90;b.until=performance.now()+90000;b.killer=shooter;b.speed=0;reward(b);
  }
 }
 function remoteShot(id,beast,v,g){
  const b=active;if(!leader||b?.id!==beast||!b.hp)return;
  point.set(v.x,v.y,v.z);
  let best=2.8,zone;
  volumes(b,(s,part)=>{const d=s.distanceToPoint(point);if(d<best){best=d;zone=part}});
  if(zone)hit({id:beast,zone},g,id);
 }
 function collide(p){
  const b=active;
  if(!b?.hp||!b.root?.visible||Math.abs(b.root.position.y-S.y)>4)return;
  // Project the player out of a capsule running between hips and shoulders.
  const u=Math.sin(b.yaw),v=Math.cos(b.yaw);
  const along=clamp((p.x-b.x)*u+(p.z-b.z)*v,-.8,1.7);
  const dx=p.x-b.x-u*along,dz=p.z-b.z-v*along,d=Math.hypot(dx,dz);
  if(d>=1.45)return;
  p.x+=d>.001?dx*(1.45/d-1):v*1.45;
  p.z+=d>.001?dz*(1.45/d-1):-u*1.45;
 }
 return {step,raycast,hit,packet,remoteShot,collide};
};
