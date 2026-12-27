// One local inventory per browser. Only an actual deployment spends a parachute.
window.createSummitGear=function({THREE:T,scene,S,player,avatar,bones,pose,peaks,camps=[],safe=()=>true,obstacles=[],surface,terrain=surface,blocked,msg,card,refresh}){
 const key='summit-kit-v1',cooldown=15*60*1000;
 const items=[
  {name:'درع الصدر',max:40,rate:.35,color:0x58e9db},
  {name:'الخوذة',max:20,rate:.15,color:0xffb64c},
  {name:'مظلة البرج',max:1,color:0xb399ff}
 ];
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 // Utility-based placement: validate a walkable approach, then sample by score.
 const zones=peaks.map(p=>({name:'مطل '+p.name,x:p.x,z:p.z,peak:true}));
 camps.forEach((c,i)=>zones.push({name:'بيت شعر '+(i+1),x:c.x,z:c.z,peak:false}));
 const rotateAfter=30*60*1000;
 function valid(zone,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z))return false;
  const radius=Math.hypot(x-zone.x,z-zone.z);
  if(zone.peak?radius<7||radius>13:radius<21||radius>28)return false;
  const h=terrain(x,z);
  if(!Number.isFinite(h)||!safe(x,z))return false;
  for(const [dx,dz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
   if(Math.abs(terrain(x+dx,z+dz)-h)>.24||!safe(x+dx,z+dz))return false;
  }
  // Keep the route from the lookout or the open side of the camp clear.
  const ax=zone.x,az=zone.z+(zone.peak?0:18);
  const len=Math.hypot(x-ax,z-az),steps=Math.ceil(len);
  let previous=terrain(ax,az);
  for(let i=0;i<=steps;i++){
   const t=i/steps,xx=ax+(x-ax)*t,zz=az+(z-az)*t,y=terrain(xx,zz);
   if(!Number.isFinite(y)||Math.abs(y-previous)>.38||!safe(xx,zz))return false;
   previous=y;
  }
  if(zone.peak&&Math.hypot(x-zone.x+5,z-zone.z)<3)return false;
  for(const [ox,oz,r] of obstacles){
   if(Math.abs(x-ox)>len+r+2||Math.abs(z-oz)>len+r+2)continue;
   const t=Math.min(1,Math.max(0,((ox-ax)*(x-ax)+(oz-az)*(z-az))/(len*len)));
   if(Math.hypot(ox-x,oz-z)<r+1.85||Math.hypot(ax+(x-ax)*t-ox,az+(z-az)*t-oz)<r+.9)return false;
  }
  return true;
 }
 function choose(item,now,candidates){
  const others=items.filter(o=>o!==item&&o.zone&&!o.left);
  const pool=[];
  for(const zone of zones){
   if(others.some(o=>o.zone===zone))continue;
   if(!candidates.has(zone)){
    candidates.set(zone,null);
    for(let attempt=0;attempt<6;attempt++){
     const a=zone.peak?Math.random()*Math.PI*2:(Math.random()-.5)*2.1;
     const radius=zone.peak?8+Math.random()*4:22+Math.random()*5;
     const x=zone.x+Math.sin(a)*radius,z=zone.z+Math.cos(a)*radius;
     if(!valid(zone,x,z))continue;
     candidates.set(zone,{x,z});break;
    }
   }
   const point=candidates.get(zone);
   if(point){
    const {x,z}=point;
    const dist=Math.hypot(S.x-x,S.z-z);
    const spread=others.reduce((d,o)=>Math.min(d,Math.hypot(o.x-x,o.z-z)),850);
    const variety=others.some(o=>o.zone.peak===zone.peak)?1:2.4;
    const novelty=zone.name===item.previous ? .2 : 1;
    const score=variety*novelty*(.45+spread/850)*(.6+Math.exp(-Math.abs(dist-460)/540));
    pool.push({zone,x,z,score,dist,spread});
   }
  }
  let choices=pool.filter(p=>p.zone!==item.zone&&p.dist>110&&p.spread>110);
  if(!choices.length)choices=pool.filter(p=>p.zone!==item.zone);
  if(!choices.length)choices=pool;
  if(!choices.length)return false;
  let pick=Math.random()*choices.reduce((n,p)=>n+p.score,0);
  const next=choices.find(p=>(pick-=p.score)<=0)||choices[0];
  item.previous=item.zone?.name||'';
  item.zone=next.zone;item.x=next.x;item.z=next.z;item.y=surface(item.x,item.z);
  item.moved=now;item.until=0;
  item.crate?.position.set(item.x,item.y,item.z);
  return true;
 }
 items.forEach((item,i)=>{
  const data=saved?.[i],zone=zones.find(z=>z.name===data?.region);
  item.left=Number.isInteger(data?.left)?Math.max(0,Math.min(item.max,data.left)):0;
  item.on=!!(data?.on&&item.left);
  item.until=Number.isFinite(data?.until)?data.until:0;
  item.previous=data?.previous;
  item.moved=Number.isFinite(data?.moved)?data.moved:0;
  if(zone&&valid(zone,data.x,data.z)&&!items.some(o=>o.zone===zone&&!o.left&&!item.left)){
   item.zone=zone;item.x=data.x;item.z=data.z;item.y=surface(data.x,data.z);
  }
 });
 function save(){
  try{localStorage.setItem(key,JSON.stringify(items.map(({left,on,until,zone,x,z,moved,previous})=>({left,on,until,region:zone?.name,x,z,moved,previous}))))}catch{}
 }
 let nextCheck=0;
 function refreshSites(){
  const now=Date.now();if(now<nextCheck)return;
  nextCheck=now+1000;
  let changed=false,candidates;
  for(const item of items){
   if(item.left||item.until>now)continue;
   if(!item.zone||item.until||now-item.moved>=rotateAfter&&Math.hypot(item.x-S.x,item.z-S.z)>120){
    if(choose(item,now,candidates||(candidates=new Map())))changed=true;
   }
  }
  if(changed)save();
 }
 refreshSites();
 const cube=new T.BoxGeometry(),metal=new T.MeshStandardMaterial({color:0x243947,roughness:.56,metalness:.33});
 const edge=new T.MeshStandardMaterial({color:0x516a73,roughness:.52});
 const accent=new T.MeshStandardMaterial({color:0xe0ac53,roughness:.47});
 function shape(parent,g,m,x,y,z,w,h,d){
  const obj=new T.Mesh(g,m);obj.scale.set(w,h,d);obj.position.set(x,y,z);parent.add(obj);return obj;
 }
 const box=(p,m,...v)=>shape(p,cube,m,...v);
 for(const item of items){
  const crate=item.crate=new T.Group(),light=new T.MeshBasicMaterial({color:item.color});
  if(item.zone)crate.position.set(item.x,item.y,item.z);
  scene.add(crate);crate.visible=false;
  box(crate,metal,0,.34,0,1.18,.63,.76);
  box(crate,edge,0,.71,0,1.22,.18,.79);
  for(const k of [-1,1]){
   box(crate,light,k*.39,.42,0,.064,.8,.81);
   box(crate,accent,0,.58,k*.398,.18,.23,.04);
  }
  const beacon=shape(crate,new T.OctahedronGeometry(1),light,0,1.4,0,.19,.31,.19);
  item.beacon=beacon;
 }
 const hat=[];
 avatar.traverse(o=>{if(o.isMesh&&/^Head_.*(straw|Scarlet_vest)/i.test(o.name))hat.push(o)});
 const [vest,helmet,pack]=items;
 for(const it of items){
  it.model=new T.Group();
  (it===helmet?bones.Head:bones.Body)?.add(it.model);
 }
 box(vest.model,metal,0,.36,0,.6,.55,.39);
 box(vest.model,edge,0,.42,.2,.49,.3,.045);
 for(const s of [-1,1]){
  box(vest.model,edge,s*.203,.6,0,.115,.155,.36);
  box(vest.model,metal,s*.135,.2,.225,.234,.155,.09);
  box(vest.model,accent,s*.135,.23,.276,.17,.026,.008);
 }
 shape(helmet.model,new T.SphereGeometry(1,24,12,0,Math.PI*2,0,1.6),metal,0,.52,0,.455,.344,.45);
 shape(helmet.model,new T.CylinderGeometry(1,1,.07,24),edge,0,.52,0,.47,1,.46);
 box(helmet.model,accent,0,.59,.439,.16,.065,.036);
 box(pack.model,edge,0,.36,-.276,.5,.61,.235);
 for(const k of [-1,1])box(pack.model,accent,k*.145,.36,-.284,.049,.62,.245);
 const button=document.createElement('button');
 button.style.cssText='display:none;position:fixed;bottom:calc(62px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:1400;border-radius:13px;border:1px solid #ffd58e;background:#102a35ed;color:white;padding:13px 16px;font:600 14px system-ui;white-space:nowrap;touch-action:manipulation';
 document.body.append(button);
 function sync(){
  for(const item of items)item.model.visible=item.on;
  for(const o of hat)o.visible=!helmet.on;
  save();
 }
 sync();
 function spend(item,n){
  item.left-=n;
  if(!item.left){item.on=false;item.until=Date.now()+cooldown}
 }
 function mitigate(amount){
  let absorbed=0;
  for(const it of [vest,helmet])if(it.on){
   const take=Math.min(it.left,Math.round(amount*it.rate));
   spend(it,take);absorbed+=take;
  }
  if(absorbed)sync();
  return Math.max(0,amount-absorbed);
 }
 function available(it){return !!it.zone&&!it.left&&!it.until}
 function near(it){
  return available(it)&&window.frontierPlaying&&!blocked()&&!S.dead&&!S.towerFall&&!S.paused&&!S.over&&!S.car&&S.grounded&&
   Math.abs(S.y-it.y)<1.6&&Math.hypot(S.x-it.x,S.z-it.z)<2.65;
 }
 function collect(){
  const it=items.find(near);if(!it)return false;
  it.left=it.max;it.on=true;it.crate.visible=false;button.style.display='none';sync();
  msg(it===pack?'جهزت المظلة · اقفز من حافة برج اللؤلؤة':'تم ارتداء '+it.name);
  return true;
 }
 button.onclick=collect;
 function inventory(grid){
  refreshSites();
  items.forEach((it,i)=>{
   const wait=Math.ceil((it.until-Date.now())/60000);
   const hint=it.left?(it===pack?'تفتح تلقائيًا مرة واحدة عند السقوط من البرج':'الحماية المتبقية '+it.left+' / '+it.max+' · امتصاص '+Math.round(it.rate*100)+'٪'):
    wait>0?'يعود الصندوق بعد '+wait+' د':it.zone?'ابحث في محيط '+it.zone.name:'جارٍ اختيار موقع مناسب';
   const b=card(it.name+(it.left?(it.on?' · خلع':' · ارتداء'):''),hint,'target',()=>{
    if(!it.left||S.towerFall||S.dead)return;
    it.on=!it.on;sync();refresh();
   },it.on);
   b.disabled=!it.left;grid.append(b);
  });
 }
 let lastRoof=false;
 function tick(t){
  refreshSites();
  let nearby=null;
  for(const it of items){
   it.crate.visible=available(it)&&Math.hypot(S.x-it.x,S.z-it.z)<95;
   if(it.crate.visible){
    it.beacon.rotation.y=t*1.7;it.beacon.position.y=1.4+.1*Math.sin(t*2.5);
    if(near(it))nearby=it;
   }
  }
  button.style.display=nearby?'block':'none';
  if(nearby)button.textContent='خذ والبس · '+nearby.name+(window.frontierMobile?'':' [E]');
  const roof=!!window.landmarkLift?.roof&&!window.landmarkLift?.riding;
  if(roof&&!lastRoof)msg(pack.on?'المظلة جاهزة · اقفز خارج الحافة':'خطر السقوط · المظلة غير مجهزة');
  lastRoof=roof;
 }
 // Sewn canopy panels, arched across the span, with lines to both shoulders.
 const wing=new T.Group();scene.add(wing);wing.visible=false;
 const vertices=[],colors=[],lines=[];
 function point(u,v){
  return [u*3.55,4.9-1.02*u*u-.34*v*v+.09*Math.cos(u*Math.PI*10),v*1.45];
 }
 for(let i=0;i<20;i++)for(let j=0;j<6;j++){
  const c=new T.Color(i<2||i>=18||i===5||i===14?0xf6b632:i%2?0x08726d:0x11968c);
  for(const [a,b] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
   vertices.push(...point((i+a)/10-1,(j+b)/3-1));colors.push(c.r,c.g,c.b);
  }
 }
 const cloth=new T.BufferGeometry();
 cloth.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 cloth.setAttribute('color',new T.Float32BufferAttribute(colors,3));cloth.computeVertexNormals();
 wing.add(new T.Mesh(cloth,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.85})));
 for(const k of [-1,1])for(const u of [.2,.6,1])for(const v of [-.86,.86])
  lines.push(k*.2,1.19,0,...point(k*u,v));
 const cord=new T.BufferGeometry();cord.setAttribute('position',new T.Float32BufferAttribute(lines,3));
 wing.add(new T.LineSegments(cord,new T.LineBasicMaterial({color:0xe9e5d5})));
 let age=0,vx=0,vz=0;
 function fly(dt,f,r,lift){
  if(!S.towerFall||!lift)return false;
  if(!wing.visible){
   if(!pack.on||S.vy>=0||S.y>lift.top-7)return false;
   spend(pack,1);sync();age=0;wing.visible=true;
   vx=3*Math.sin(S.fa);vz=3*Math.cos(S.fa);
   msg('فتحت المظلة · وجّه الهبوط بعصا الحركة');
  }
  age+=dt;
  const k=1-Math.exp(-dt*3.4),mag=Math.max(1,Math.hypot(f,r)),sn=Math.sin(S.yaw),cs=Math.cos(S.yaw);
  vx+=((cs*r-sn*f)*7/mag-vx)*k;vz+=((-sn*r-cs*f)*7/mag-vz)*k;
  S.x+=vx*dt;S.z+=vz*dt;
  const x=S.x-lift.x,z=S.z-lift.z,d=Math.hypot(x,z);
  const limit=20+Math.min(2,age*3);
  if(d<limit){S.x=lift.x+x*limit/(d||1);S.z=lift.z+z*limit/(d||1)}
  if(Math.hypot(vx,vz)>.4)S.face=Math.atan2(vx,vz);
  S.fa+=Math.atan2(Math.sin(S.face-S.fa),Math.cos(S.face-S.fa))*k;
  S.vy+=(-5.3-S.vy)*k;S.y+=S.vy*dt;
  const floor=surface(S.x,S.z);
  if(S.y<=floor){
   S.y=floor;S.vy=0;S.grounded=true;S.towerFall=false;wing.visible=false;
   msg('هبوط ناجح · استُهلكت المظلة');
  }
  player.position.set(S.x,S.y,S.z);player.rotation.set(0,S.fa,0);
  wing.rotation.set(.045,S.fa,-.12*r+.035*Math.sin(age*2));
  const inflate=Math.min(1,age/.58);
  wing.scale.set(.12+.88*inflate,.3+.7*inflate,.24+.76*inflate);
  wing.position.set(S.x,S.y+1.19*(1-wing.scale.y),S.z);
  return true;
 }
 function hang(){
  for(const s of ['L','R']){
   pose('Arm.'+s,2.55,0,s==='L'?-.42:.42);
   pose('Forearm.'+s,.36,0,0);
   pose('Thigh.'+s,.44,0,s==='L'?-.1:.1);
   pose('Shin.'+s,-.68,0,0);
  }
 }
 return {tick,collect,inventory,mitigate,fly,hang,get open(){return wing.visible},
  get count(){return items.filter(it=>it.left).length}};
};
