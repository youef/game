// Reuse one airframe, payload and smoke column throughout the session.
window.createSupplyFlight=function({T,scene,S,shape,box,metal,accent,edge,surface,terrain,safe,obstacles,msg}){
 const plane=new T.Group(),cargo=new T.Group(),canopy=new T.Group(),plume=new T.Group();
 scene.add(plane,cargo,plume);cargo.add(canopy);
 const ivory=new T.MeshStandardMaterial({color:0xf3e7d3}),orange=new T.MeshStandardMaterial({color:0xe6552e});
 for(const cloth of [orange,ivory]){
  cloth.bumpMap=window.FrontierAtelier.textile('cotton');cloth.bumpScale=.018;
 }
 const oval=new T.SphereGeometry(1,18,12),rotors=[];
 shape(plane,oval,ivory,0,0,0,2.15,2.1,10);
 shape(plane,oval,metal,0,.85,7.3,1.7,1.03,1.92);
 box(plane,edge,0,.8,1,23,.48,3.3);
 box(plane,ivory,0,1.1,-7.9,9,.31,1.7);
 box(plane,orange,0,2.35,-7.6,.35,4.3,2.6).rotation.x=-.32;
 for(const k of [-1,1]){
  box(plane,orange,k*11,.82,1,1.3,.51,3.33);
  for(const x of [4,8]){
   shape(plane,oval,metal,k*x,.24,1.77,.79,.83,2.06);
   rotors.push(box(plane,ivory,k*x,.24,3.89,.2,3.8,.09));
  }
 }
 box(cargo,orange,0,.8,0,2.2,1.6,2.2);box(cargo,metal,0,1.63,0,2.27,.18,2.27);
 for(const k of [-1,1]){
  box(cargo,accent,k*.69,.87,0,.18,1.75,2.3);
  box(cargo,accent,0,.88,k*.69,2.3,1.76,.18);
 }
 const cords=[];
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6;
  const seg=new T.SphereGeometry(1,4,10,a,Math.PI/6,0,Math.PI/2);
  const pos=seg.attributes.position;
  for(let j=0;j<pos.count;j++){
   const swell=1+.045*Math.sin((j%5)*Math.PI/4);
   pos.setXYZ(j,pos.getX(j)*swell,pos.getY(j),pos.getZ(j)*swell);
  }
  seg.computeVertexNormals();
  shape(canopy,seg,i%2?orange:ivory,0,9,0,5,3.8,5);
  cords.push(Math.cos(a),1.7,Math.sin(a),5*Math.cos(a),9,5*Math.sin(a));
 }
 const lines=new T.BufferGeometry();lines.setAttribute('position',new T.Float32BufferAttribute(cords,3));
 canopy.add(new T.LineSegments(lines,new T.LineBasicMaterial({color:0xe7dfca})));
 const puff=new T.IcosahedronGeometry(1,1);
 for(let i=0;i<12;i++)plume.add(new T.Mesh(puff,new T.MeshBasicMaterial({transparent:true,depthWrite:false})));
 plane.visible=cargo.visible=plume.visible=false;
 let age=0,angle=0,delay=60,active=false,taken=false;
 const drop={name:'الإيردروب',x:0,z:0,y:0,ready:false};
 function findSite(){
  for(let i=0;i<54;i++){
   const a=Math.random()*Math.PI*2,d=95+Math.random()*(i<30?95:200);
   const x=S.x+Math.sin(a)*d,z=S.z+Math.cos(a)*d;
   if(Math.abs(x)>1200||Math.abs(z)>1200||!safe(x,z))continue;
   const y=terrain(x,z);
   if(!Number.isFinite(y)||y<0||y>32)continue;
   if([[3,0],[-3,0],[0,3],[0,-3]].some(([u,v])=>!safe(x+u,z+v)||Math.abs(terrain(x+u,z+v)-y)>.64))continue;
   if(obstacles.some(([ox,oz,r])=>(ox-x)**2+(oz-z)**2<(r+4)**2))continue;
   Object.assign(drop,{x,z,y:surface(x,z)});return true;
  }
  return false;
 }
 function step(dt){
  delay-=dt;
  if(delay<=0){
   if(!findSite()){delay=15;return}
   delay=600;active=true;taken=false;age=0;drop.ready=false;
   angle=Math.atan2(drop.x-S.x,drop.z-S.z)+(Math.random()-.5)*.6;
   plane.rotation.y=angle;
   const color=Math.random()<.5?0xff3535:0xcb48ff;
   for(const p of plume.children)p.material.color.setHex(color);
   msg('✈ إيردروب قادم · راقب الدائرة على الخريطة');
  }
  if(!active)return;
  age+=dt;
  const {x,y,z}=drop,dx=Math.sin(angle),dz=Math.cos(angle),flight=age-12;
  plane.visible=age<29;
  if(plane.visible){
   plane.position.set(x+dx*flight*38,y+133,z+dz*flight*38);
   for(const prop of rotors)prop.rotation.z+=dt*39;
  }
  cargo.visible=!taken&&flight>=0;
  const t=Math.min(1,Math.max(0,flight/24));
  if(cargo.visible){
   const sway=Math.sin(t*Math.PI)*Math.sin(flight*1.2)*2;
   cargo.position.set(x+dz*sway,y+130*(1-t),z-dx*sway);
   cargo.rotation.z=sway*.04;
   canopy.visible=t<1;canopy.scale.setScalar(Math.min(1,.06+flight*.72));
   if(t===1&&!drop.ready){drop.ready=true;msg('هبط الإيردروب · اتبع الدخان الملوّن')}
  }
  plume.visible=drop.ready;
  if(plume.visible){
   plume.position.set(x,y+1.8,z);
   plume.children.forEach((p,i)=>{
    const q=(age*.16+i/12)%1;
    p.position.set(q*4+Math.sin(i+age)*q,q*30,Math.cos(i+age)*q);
    p.scale.setScalar(.68+q*3.7);p.material.opacity=.58*(1-q);
   });
  }
  if(age>=540){active=drop.ready=cargo.visible=plume.visible=false}
 }
 function claim(){taken=true;active=drop.ready=cargo.visible=plume.visible=false}
 function mark(c,X,Z,scale){
  if(!active||taken)return;
  c.save();c.fillStyle='#ff613a42';c.strokeStyle='#ffb785';c.lineWidth=2;
  const m=c.canvas.width/2,dx=X(drop.x+8)-m,dz=Z(drop.z-6)-m;
  const k=Math.min(1,(m-20)/Math.max(1,Math.hypot(dx,dz)));
  c.beginPath();c.arc(m+dx*k,m+dz*k,k<1?9:24*scale,0,2*Math.PI);c.fill();c.stroke();c.restore();
 }
 function status(){
  if(!active)return 'الرحلة القادمة بعد '+Math.ceil(delay)+' ث';
  return (drop.ready?'الصندوق على الأرض':'الطائرة في الطريق')+' · '+Math.round(Math.hypot(drop.x-S.x,drop.z-S.z))+' م';
 }
 return {step,drop,claim,mark,status,engine:()=>plane.visible?plane.position:null};
};
// One local inventory per browser. Only an actual deployment spends a parachute.
window.createSummitGear=function({THREE:T,scene,S,player,avatar,pose,peaks,camps=[],safe=()=>true,obstacles=[],surface,terrain=surface,blocked,msg,card,refresh,heal,close,openMap,dropSafe=safe,supplyAudio=()=>{}}){
 const key='summit-kit-v1',cooldown=15*60*1000;
 const items=[
  {name:'درع الصدر',max:40,rate:.35,color:0x58e9db},
  {name:'الخوذة',max:20,rate:.15,color:0xffb64c},
  {name:'مظلة البرج',max:1,color:0xb399ff}
 ];
 let saved;
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 const tiers=['عادي','نادر','ملحمي','أسطوري','نخبة · مستوى 5'],tierColors=[0xb9d6d6,0x47afff,0xc17aff,0xffbd36,0xff5746];
 const extra=[
  {name:'مفتاح الصندوق',color:0xfce165},
  {name:'صندوق مقفل',color:0xb589ff},
  {name:'كنز مدفون',color:0x76ead8},
  {name:'مؤن طبية',color:0xff6370}
 ];
 const [keySite,locked,buried,supply]=extra,sites=items.concat(extra);
 const prior=saved?.[sites.length]||{};
 const bounded=(v,n)=>Number.isInteger(v)?Math.max(0,Math.min(n,v)):0;
 const bag={level:bounded(prior.level,3),keys:bounded(prior.keys,3),stock:[0,1,2].map(i=>bounded(prior.stock?.[i],12))};
 const capacity=()=>3+3*bag.level,used=()=>bag.stock.reduce((a,b)=>a+b,0);
 const meds=['ضمادة','حقيبة إسعافات','مشروب طاقة'];
 let scanning=false,energy=0,tracked=null;
 function tier(item,n){
  item.rank=n;
  item.max=item.base===1?1:Math.round(item.base*(1+n*.25));
  item.color=tierColors[n];item.light?.color.setHex(item.color);
 }
 function roll(){
  const r=Math.random();return r<.5?0:r<.8?1:r<.95?2:3;
 }
 function upgrade(minRank){
  const options=items.filter(o=>o.left&&o.rank<(o.base===1?3:4));
  const it=options[Math.floor(Math.random()*options.length)]||items.find(o=>!o.left)||items[0];
  tier(it,Math.max(minRank,Math.min(it.base===1?3:4,it.left?it.rank+1:roll())));
  it.left=it.max;it.on=true;it.until=0;it.crate.visible=false;
  return it.name+' · '+tiers[it.rank];
 }
 function addStock(){
  let added=0;
  for(let i=0;i<3&&used()<capacity();i++){
   const index=bag.stock.indexOf(Math.min(...bag.stock));bag.stock[index]++;added++;
  }
  return added;
 }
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
  const others=sites.filter(o=>o!==item&&o.zone&&!o.left);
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
  if(items.includes(item))tier(item,roll());
  item.previous=item.zone?.name||'';
  item.zone=next.zone;item.x=next.x;item.z=next.z;item.y=surface(item.x,item.z);
  item.moved=now;item.until=0;
  item.crate?.position.set(item.x,item.y,item.z);
  return true;
 }
 sites.forEach((item,i)=>{
  const data=saved?.[i],zone=zones.find(z=>z.name===data?.region);
  if(i<3){item.base=item.max;tier(item,bounded(data?.rank,i===2?3:4))}
  item.left=i<3&&Number.isInteger(data?.left)?Math.max(0,Math.min(item.max,data.left)):0;
  item.on=!!(data?.on&&item.left);
  item.until=Number.isFinite(data?.until)?data.until:0;
  item.previous=data?.previous;
  item.moved=Number.isFinite(data?.moved)?data.moved:0;
  if(zone&&valid(zone,data.x,data.z)&&!sites.some(o=>o.zone===zone&&!o.left&&!item.left)){
   item.zone=zone;item.x=data.x;item.z=data.z;item.y=surface(data.x,data.z);
  }
 });
 function save(){
  try{localStorage.setItem(key,JSON.stringify([...sites.map(({left,on,until,zone,x,z,moved,previous,rank})=>({left,on,until,region:zone?.name,x,z,moved,previous,rank})),bag]))}catch{}
 }
 let nextCheck=0;
 function refreshSites(){
  const now=Date.now();if(now<nextCheck)return;
  nextCheck=now+1000;
  let changed=false,candidates;
  for(const item of sites){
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
 metal.bumpMap=edge.bumpMap=window.FrontierAtelier.textile('denim');
 metal.bumpScale=edge.bumpScale=.009;
 const rubber=new T.MeshStandardMaterial({color:0x121a20,roughness:.93});
 const halo=new T.TorusGeometry(.36,.016,6,32);
 const bolt=new T.SphereGeometry(1,8,5);
 for(const item of sites){
  const crate=item.crate=new T.Group(),light=new T.MeshBasicMaterial({color:item.color});
  if(item.zone)crate.position.set(item.x,item.y,item.z);
  scene.add(crate);crate.visible=false;
  box(crate,metal,0,.34,0,1.18,.63,.76);
  box(crate,edge,0,.71,0,1.22,.18,.79);
  for(const k of [-1,1]){
   box(crate,light,k*.39,.42,0,.064,.8,.81);
   box(crate,accent,0,.58,k*.398,.18,.23,.04);
  }
  for(const side of [-1,1]){
   box(crate,rubber,0,.105,side*.387,1.19,.084,.038);
   for(const x of [-.53,.53]){
    box(crate,edge,x,.36,side*.39,.084,.48,.04);
    shape(crate,bolt,accent,x,.52,side*.415,.022,.022,.011);
   }
   box(crate,rubber,side*.606,.42,0,.044,.12,.32);
  }
  box(crate,metal,0,.82,0,.34,.055,.1);
  const beacon=shape(crate,new T.OctahedronGeometry(1),light,0,1.4,0,.19,.31,.19);
  item.halo=shape(crate,halo,light,0,1.45,0,1,1,1);
  item.beacon=beacon;item.light=light;
  if(item===locked){
   box(crate,accent,0,.49,.44,.29,.26,.1);
   shape(crate,new T.TorusGeometry(.094,.025,6,14),accent,0,.65,.43,1,1,1);
  }
  if(item===supply){
   box(crate,light,0,.32,.41,.3,.09,.045);box(crate,light,0,.32,.41,.09,.3,.045);
  }
 }
 const [vest,helmet,pack]=items;
 const button=document.createElement('button');
 button.style.cssText='display:none;position:fixed;bottom:calc(62px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:1400;border-radius:13px;border:1px solid #ffd58e;background:#102a35ed;color:white;padding:13px 16px;font:600 14px system-ui;white-space:nowrap;touch-action:manipulation';
 document.body.append(button);window.addContextAction?.(button);
 function sync(){
  window.FrontierCrew.equipment(avatar,{helmet:helmet.on,vest:vest.on,helmetLevel:helmet.rank,armorLevel:vest.rank,chute:pack.on,rank:tierColors[bag.level]});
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
   const take=Math.min(it.left,Math.round(amount*(it.rate+it.rank*(it===vest?.045:.035))));
   spend(it,take);absorbed+=take;
  }
  if(absorbed)sync();
  return Math.max(0,amount-absorbed);
 }
 const flight=window.createSupplyFlight({T,scene,S,shape,box,metal,accent,edge,surface,terrain,safe:dropSafe,obstacles,msg});
 const scanner=document.createElement('div');scanner.id='lootScanner';
 scanner.style.cssText='position:fixed;bottom:calc(15px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);display:none;pointer-events:none;z-index:1300;background:#072f35ed;color:#9affde;padding:6px 10px;border:1px solid #60d5ae;border-radius:10px;font:600 12px system-ui;white-space:nowrap';
 document.body.append(scanner);
 const distTo=it=>Math.hypot(S.x-it.x,S.z-it.z);
 function scan(t){
  const show=scanning&&available(buried)&&!blocked()&&!S.dead&&!S.towerFall&&!S.car&&!S.over&&!S.paused&&window.frontierPlaying;
  const showEnergy=energy>0&&!blocked()&&!S.dead&&!S.paused&&!S.over&&!S.car&&!S.towerFall&&window.frontierPlaying;
  scanner.style.display=show||showEnergy?'block':'none';
  if(!show){
   if(showEnergy){
    const remaining='⚡ طاقة الركض · '+Math.ceil(energy)+' ث';
    if(scanner.textContent!==remaining)scanner.textContent=remaining;
    scanner.style.borderColor='#e7cc64';
   }
   return 0;
  }
  const d=distTo(buried),strength=Math.max(0,1-d/85);
  const bars=Math.ceil(strength*5);
  const reading=d>85?'بعيد · '+buried.zone.name:d<2.65?'إشارة مؤكدة · احفر':'▮'.repeat(bars)+' · '+Math.ceil(d)+' م';
  if(scanner.textContent!==reading)scanner.textContent=reading;
  scanner.style.borderColor=Math.sin(t*(3+strength*11))>0?'#75ffba':'#285859';
  return strength;
 }
 function reward(it){
  let text;
  if(it===keySite){
   if(bag.keys>=3){msg('معك ٣ مفاتيح بالفعل');return}
   bag.keys++;text='حصلت على مفتاح · ابحث عن الصندوق المقفل';
  }else if(it===supply){
   const n=addStock();
   if(!n){msg('الحقيبة ممتلئة · استخدم بعض المؤن أولًا');return}
   text='جمعت مؤنًا طبية × '+n;
  }else{
   if(it===locked){
    if(!bag.keys){msg('تحتاج مفتاحًا · راجع تلميحات الحقيبة');return}
    bag.keys--;
   }
   if(it===buried)scanning=false;
   if(bag.level<3)bag.level++;
   text=upgrade(it===flight.drop?3:it===locked?2:1)+' · سعة الحقيبة '+capacity();
   addStock();
  }
  if(tracked===it)tracked=null;
  if(it===flight.drop)flight.claim();
  else{it.until=Date.now()+(it===supply?180000:cooldown);it.crate.visible=false}
  button.style.display='none';sync();msg(text);
 }
 function supplies(grid){
  const add=(a,b,fn,on=false)=>grid.append(card(a,b,'target',fn,on));
  add('حقيبة ظهر · مستوى '+(bag.level+1)+' · '+used()+'/'+capacity(),'سعة المؤن · اضغط لعرض العتاد',()=>grid.querySelector('.bagGear')?.scrollIntoView({block:'nearest'}));
  add('كاشف المعادن · '+(scanning?'إيقاف':'تشغيل'),scanning?'اتبع الإشارة حتى يظهر زر الحفر':'يقوى المؤشر كلما اقتربت من الكنز',()=>{
   if(!scanning&&!available(buried)){close();msg('الكنز لم يظهر بعد · راجع وقت عودته');return}
   scanning=!scanning;if(scanning)close();else refresh();
  },scanning);
  add('الإيردروب',flight.status()+' · عرض الخريطة',()=>{openMap();close()});
  meds.forEach((name,i)=>{
   const sub=['استعادة ٢٥ صحة','استعادة ٧٠ صحة','١٠ صحة وسرعة ركض إضافية لمدة ٣٠ ثانية'][i];
   const b=card(name+' × '+bag.stock[i],sub,'target',()=>{
    if(!bag.stock[i]||S.dead||S.towerFall||S.paused||S.car||!S.grounded||!window.frontierPlaying)return;
    if(i===2&&energy>0){close();msg('مفعول الطاقة مستمر');return}
    const gain=heal([25,70,10][i]);
    if(i!==2&&!gain){close();msg('صحتك كاملة');return}
    if(i===2)energy=30;
    bag.stock[i]--;save();close();msg(name+' · +'+gain+' صحة'+(i===2?' · طاقة ٣٠ ث':''));
   });
   b.disabled=!bag.stock[i]||S.paused||!!S.car||!S.grounded;grid.append(b);
  });
  for(const it of extra){
   const wait=Math.ceil((it.until-Date.now())/60000);
   const hint=wait>0?'يعود بعد '+wait+' د':it.zone?'ابحث حول '+it.zone.name:'جارٍ اختيار موقع';
   const b=card(it.name+(it===keySite?' × '+bag.keys:''),hint+(available(it)?' · تتبع':''),
    'pin',()=>{tracked=tracked===it?null:it;openMap();close();msg(tracked?'اتجه إلى المنطقة الذهبية على الخريطة':'توقف التتبع')},tracked===it);
   b.disabled=!available(it);grid.append(b);
  }
 }
 function mark(c,X,Z,scale){
  flight.mark(c,X,Z,scale);
  if(!tracked||!available(tracked))return;
  const m=c.canvas.width/2,dx=X(tracked.zone.x)-m,dz=Z(tracked.zone.z)-m;
  const k=Math.min(1,(m-20)/Math.max(1,Math.hypot(dx,dz)));
  c.save();c.strokeStyle='#ffde65';c.fillStyle='#ffe27055';c.lineWidth=3;
  c.beginPath();c.arc(m+dx*k,m+dz*k,k<1?8:30*scale,0,Math.PI*2);c.fill();c.stroke();c.restore();
 }
 function available(it){
  if(it===flight.drop)return it.ready;
  return !!it.zone&&!it.left&&!it.until}
 function near(it){
  return (it!==buried||scanning)&&available(it)&&window.frontierPlaying&&!blocked()&&!S.dead&&!S.towerFall&&!S.paused&&!S.over&&!S.car&&S.grounded&&
   Math.abs(S.y-it.y)<1.6&&Math.hypot(S.x-it.x,S.z-it.z)<2.65;
 }
 function collect(){
  const it=near(flight.drop)?flight.drop:sites.find(near);if(!it)return false;
  if(!items.includes(it)){reward(it);return true}
  it.left=it.max;it.on=true;it.crate.visible=false;button.style.display='none';sync();
  msg(it===pack?'جهزت المظلة · اقفز من حافة برج اللؤلؤة':'تم ارتداء '+it.name);
  return true;
 }
 button.onclick=collect;
 function inventory(grid){
  refreshSites();
  supplies(grid);
  items.forEach((it,i)=>{
   const wait=Math.ceil((it.until-Date.now())/60000);
   const hint=it.left?(it===pack?'استخدام واحد · سرعة التوجيه '+(7+it.rank)+' م/ث':'الحماية المتبقية '+it.left+' / '+it.max+' · امتصاص '+Math.round(it.rate*100)+'٪'):
    wait>0?'يعود الصندوق بعد '+wait+' د':it.zone?'ابحث في محيط '+it.zone.name:'جارٍ اختيار موقع مناسب';
   const b=card(it.name+(it.left?' · '+tiers[it.rank]:'')+(it.left?(it.on?' · خلع':' · ارتداء'):''),hint,'target',()=>{
    if(!it.left||S.towerFall||S.dead)return;
    it.on=!it.on;sync();refresh();
   },it.on);
   b.disabled=!it.left;grid.append(b);
  });
 }
 let lastRoof=false;
 function tick(t,dt){
  if(window.frontierPlaying&&!S.paused&&dt>0){flight.step(dt);energy=S.dead?0:Math.max(0,energy-dt)}
  const signal=scan(t);
  if(window.frontierPlaying&&!S.paused)supplyAudio(flight.engine(),signal);
  refreshSites();
  let nearby=null;
  for(const it of sites){
   if(it===buried){
    it.crate.visible=false;if(near(it))nearby=it;continue;
   }
   const rare=it.rank>0||it===locked;
   const distance=Math.hypot(S.x-it.x,S.z-it.z);
   it.crate.visible=available(it)&&distance<(rare?160:95);
   if(it.crate.visible){
    it.beacon.rotation.y=t*1.7;it.beacon.position.y=1.4+.1*Math.sin(t*2.5);
    it.halo.visible=rare;
    if(rare){
     const size=1+Math.min(2,distance/38);
     it.halo.position.y=it.beacon.position.y+=.35*size;
     it.halo.rotation.set(.45,t*1.4,.2);
     it.halo.scale.setScalar(size);
     it.beacon.scale.set(.19*size,.31*size,.19*size);
    }else it.beacon.scale.set(.19,.31,.19);
    if(near(it))nearby=it;
   }
  }
  if(near(flight.drop))nearby=flight.drop;
  button.style.display=nearby?'block':'none';
  if(nearby){
   const label=items.includes(nearby)?nearby.name+' · '+tiers[nearby.rank]:
    nearby===buried?'احفر الكنز':nearby===locked?'فتح بمفتاح':nearby===flight.drop?'فتح الإيردروب':nearby.name;
   button.textContent=label+(window.frontierMobile?'':' [E]');
  }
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
  vx+=((cs*r-sn*f)*(7+pack.rank)/mag-vx)*k;vz+=((-sn*r-cs*f)*(7+pack.rank)/mag-vz)*k;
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
 function explore(rank){const prize=upgrade(rank);addStock();sync();return prize}
 return {get kit(){return (helmet.on?1:0)|(vest.on?2:0)|(pack.on?4:0)},explore,tick,collect,inventory,mitigate,fly,hang,mark,get boosted(){return energy>0},get energySeconds(){return energy},get open(){return wing.visible},
  get count(){return items.filter(it=>it.left).length}};
};
