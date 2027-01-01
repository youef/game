/* Optional fictional catch-and-release activity. No economy, inventory, or vessel physics changes. */
(function(root){
 'use strict';
 const SPECIES=[{id:'silver',ar:'السمكة الفضية',en:'Silver fish',color:0xb9dae3,accent:0x759aa9},{id:'azure',ar:'السمكة الزرقاء',en:'Azure fish',color:0x62c9dc,accent:0x245f91},{id:'gold',ar:'السمكة الذهبية',en:'Golden fish',color:0xf2c26b,accent:0xc97f39}];
 const PREFIX='frontier-marine-v1:',roomKey=r=>/^(solo|public-[123]|private-[A-Z0-9]{6})$/.test(r||'')?r:'public-1';
 const int=v=>Number.isInteger(v)&&v>=0?Math.min(9999,v):0;
 const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
 function position(p,docks,env){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return null;
  if(p.boat){
   if(!Number.isFinite(p.boat.speed)||Math.abs(p.boat.speed)>.55||p.boat.assist&&!p.boat.assist.done)return null;
  }else if(!docks.some(d=>Math.hypot(d.exitX-p.x,d.exitZ-p.z)<15))return null;
  // Search nearby fictional water only: no landing, collision or vessel movement.
  const radii=p.boat?[Math.max(5,(p.boat.length||6)*.62),11,15,19]:[5,8,11,15,19];
  for(const r of radii)for(let i=0;i<16;i++){
   const a=(p.boat?.th||0)+Math.PI/2+i*Math.PI/8,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r,y=env.waterLevel(x,z);
   if(env.isW(x,z)&&Number.isFinite(y)&&env.height(x,z)<y-.65&&env.deck(x,z)==null)return {x,y,z};
  }
  return null;
 }
 function createVisual(T,scene){
  const group=new T.Group();group.name='Marine discovery float and release';group.visible=false;scene.add(group);
  const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.55,...opts});
  const float=new T.Group();group.add(float);
  const top=new T.Mesh(new T.SphereGeometry(.19,12,8,0,Math.PI*2,0,Math.PI/2),mat(0xe36c48)),bottom=new T.Mesh(new T.SphereGeometry(.19,12,8,0,Math.PI*2,Math.PI/2,Math.PI/2),mat(0xfff2d8));float.add(top,bottom);float.scale.set(.8,1.45,.8);
  const pole=new T.Mesh(new T.CylinderGeometry(.026,.035,.19,8),mat(0x77e6d4,{emissive:0x32988f,emissiveIntensity:.4}));pole.position.y=.25;float.add(pole);
  const ripple=new T.Mesh(new T.TorusGeometry(.55,.022,5,28),new T.MeshBasicMaterial({color:0xe1fbff,transparent:true,opacity:.65,depthWrite:false}));ripple.rotation.x=-Math.PI/2;ripple.position.y=.04;group.add(ripple);
  const fish=new T.Group(),bodyMat=mat(0xffffff,{metalness:.28,roughness:.34}),finMat=mat(0x6698aa,{side:T.DoubleSide,roughness:.58});
  const body=new T.Mesh(new T.SphereGeometry(1,18,12),bodyMat);body.scale.set(.17,.26,.58);fish.add(body);
  const finGeo=new T.BufferGeometry();finGeo.setAttribute('position',new T.Float32BufferAttribute([0,0,0,0,.35,-.45,0,.04,-.26,0,0,0,0,.04,-.26,0,-.35,-.45],3));finGeo.computeVertexNormals();
  const tail=new T.Mesh(finGeo,finMat);tail.position.z=-.5;fish.add(tail);
  const dorsal=new T.Mesh(finGeo,finMat);dorsal.position.set(0,.18,.12);dorsal.scale.set(.7,.65,.7);fish.add(dorsal);
  const eyeMat=mat(0x18272d),eyeGeo=new T.SphereGeometry(.045,8,6);
  for(const x of [-.14,.14]){const e=new T.Mesh(eyeGeo,eyeMat);e.position.set(x,.055,.39);fish.add(e)}
  fish.visible=false;group.add(fish);
  return {group,update(q,phase,elapsed,species){
   group.visible=true;group.position.set(q.x,q.y,q.z);const bite=phase==='bite',release=phase==='release';
   float.visible=!release;float.position.y=.05+Math.sin(elapsed*(bite?12:3.1))*(bite?.12:.035);float.rotation.z=bite?Math.sin(elapsed*10)*.22:0;
   const scale=.75+(elapsed*(bite?1.8:.7)%1)*.9;ripple.scale.set(scale,scale,1);ripple.material.opacity=bite?.85:.38;
   fish.visible=release;if(release&&species){bodyMat.color.setHex(species.color);finMat.color.setHex(species.accent);const k=limit(elapsed/1.65,0,1);fish.position.set(Math.sin(k*Math.PI)*.55,Math.sin(k*Math.PI)*.8-.20,k*1.5-.6);fish.rotation.set(Math.sin(k*Math.PI*2)*.38,Math.PI*.3,Math.sin(k*Math.PI*2)*.2);tail.rotation.y=Math.sin(elapsed*14)*.55}
  },hide(){group.visible=false}};
 }
 function create({T,scene,doc=root.document,storage,room=()=> 'solo',getPosition,env,docks,lang=()=> 'ar',icon=()=>'',msg=()=>{},canAct=()=>true}){
  let visual=null,phase='idle',elapsed=0,wait=0,origin=null,target=null,species=null,activeRoom=null,seen={},lastLabel='',lastMeter=-1,lastAction=null;
  const tr=(a,b)=>lang()==='ar'?a:b;
  function load(){const r=roomKey(room());if(r===activeRoom)return;cancel(false);activeRoom=r;seen={};try{const v=JSON.parse(storage?.getItem(PREFIX+r)||'null');if(v?.v===1)for(const s of SPECIES)seen[s.id]=int(v.seen?.[s.id])}catch{}}
  function save(){try{storage?.setItem(PREFIX+activeRoom,JSON.stringify({v:1,seen}));return !!storage}catch{return false}}
  const total=()=>SPECIES.reduce((n,s)=>n+int(seen[s.id]),0);
  const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
  const hud=el('section','marine-hud');hud.id='marineDiscoveryHud';hud.hidden=true;hud.setAttribute('aria-label',tr('صيد افتراضي','Virtual fishing'));
  const label=el('span','marine-status');label.setAttribute('role','status');
  const meter=el('progress','marine-meter');meter.max=1;meter.value=0;meter.setAttribute('aria-label',tr('وقت الجولة','Round time'));
  const controls=el('div','marine-controls'),action=el('button','marine-action'),close=el('button','marine-close');action.type=close.type='button';close.title=tr('إلغاء','Cancel');close.setAttribute('aria-label',close.title);close.innerHTML=icon('x')||'×';controls.append(action,close);hud.append(label,meter,controls);doc.body.append(hud);
  action.onclick=()=>press();close.onclick=()=>cancel(true);
  function cancel(notice=false){if(phase==='idle')return false;phase='idle';elapsed=0;origin=target=species=null;visual?.hide();hud.hidden=true;lastLabel='';lastMeter=-1;if(notice)msg(tr('انتهت الجولة البحرية','Marine activity ended'));return true}
  function eligible(){load();const p=getPosition();return !!position(p,docks,env)}
  function show(text,progress,active){
   if(lastLabel!==text){label.textContent=text;lastLabel=text}
   const n=Math.round(limit(progress,0,1)*100)/100;if(n!==lastMeter){meter.value=n;lastMeter=n}
   action.disabled=!active;const title=active?tr('اسحب العوامة','Reel in'):tr('انتظر','Wait');if(lastAction!==title){lastAction=title;action.title=title;action.setAttribute('aria-label',title);action.innerHTML=icon(active?'hand-click':'clock')||(active?'✓':'…')}hud.classList.toggle('bite',active);
  }
  function start(){
   load();if(phase!=='idle'||!canAct())return false;const p=getPosition(),q=position(p,docks,env);if(!q){msg(tr('اقترب من المرسى أو أوقف القارب في الماء','Approach a pier or stop the boat in water'));return false}
   origin={x:p.x,z:p.z,boat:p.boat||null};target=q;phase='wait';elapsed=0;wait=2.7+(total()%3)*.55;species=SPECIES[total()%SPECIES.length];
   if(!visual&&T&&scene)visual=createVisual(T,scene);hud.hidden=false;show(tr('العوامة في الماء… انتظر الإشارة','Float is in the water… wait for the signal'),0,false);visual?.update(target,phase,elapsed,species);return true;
  }
  function press(){
   load();if(phase!=='bite'||!canAct())return false;
   const p=getPosition();if(!p||(p.boat||null)!==origin.boat||Math.hypot(p.x-origin.x,p.z-origin.z)>2.7||p.boat&&(!Number.isFinite(p.boat.speed)||Math.abs(p.boat.speed)>.55||p.boat.assist&&!p.boat.assist.done)){cancel(true);return false}
   phase='release';elapsed=0;const old=int(seen[species.id]);seen[species.id]=Math.min(9999,old+1);const stored=save();
   show(tr(species.ar+' · أُعيدت للماء',species.en+' · released'),1,false);
   msg(tr((old?'مشاهدة جديدة: ':'ختم بحري جديد: ')+species.ar+(stored?'':' · لم يُحفظ محليًا'),(old?'New sighting: ':'New marine stamp: ')+species.en+(stored?'':' · not saved locally')));return true;
  }
  function step(dt,active=true){
   load();if(phase==='idle')return;
   const p=getPosition();if(!active||!p||(p.boat||null)!==origin.boat||Math.hypot(p.x-origin.x,p.z-origin.z)>2.7||p.boat&&(!Number.isFinite(p.boat.speed)||Math.abs(p.boat.speed)>.55||p.boat.assist&&!p.boat.assist.done)){cancel(false);return}
   elapsed+=limit(Number(dt)||0,0,.075);
   if(phase==='wait'&&elapsed>=wait){phase='bite';elapsed=0}
   if(phase==='bite'&&elapsed>3.1){msg(tr('فاتتك الإشارة. جرّب مرة أخرى!','Missed the signal. Try again!'));cancel(false);return}
   if(phase==='release'&&elapsed>=1.65){cancel(false);return}
   if(phase==='wait')show(tr('العوامة في الماء… انتظر الإشارة','Float is in the water… wait for the signal'),elapsed/wait,false);
   if(phase==='bite')show(tr('الآن! اسحب العوامة وأعد السمكة للماء','Now! Reel in and release the fish'),1-elapsed/3.1,true);
   visual?.update(target,phase,elapsed,species);
  }
  function render(body,{begin,back,track}={}){
   load();const section=el('section','marine-log');section.setAttribute('dir',lang()==='ar'?'rtl':'ltr');const h=el('header','marine-head'),heading=el('div','');
   heading.append(el('h2','',tr('استكشاف البحر','Marine discovery')),el('p','',tr('صيد افتراضي وإطلاق الأسماك','Virtual catch and release')));h.append(heading,el('strong','',SPECIES.filter(s=>int(seen[s.id])>0).length+' / 3'));section.append(h);
   section.append(el('p','marine-hint',tr('من مرسى المدينة أو الجزيرة، أو على قارب متوقف: ارمِ العوامة ثم اسحب عند ظهور الإشارة. تُعاد الأسماك إلى الماء؛ الأختام تجميلية ومحفوظة محليًا لكل غرفة، ولا تغيّر رصيدك.','At either pier or on a stopped boat, cast the float and reel when the signal appears. Fish are released; stamps are cosmetic, saved locally per room, and do not change your balance.')));
   const list=el('div','marine-species');
   for(const s of SPECIES){const row=el('div','marine-species-row'),symbol=el('span','marine-fish',int(seen[s.id])?'✓':'◇');symbol.style.color='#'+s.color.toString(16).padStart(6,'0');const text=el('div','');text.append(el('strong','',lang()==='ar'?s.ar:s.en),el('small','',int(seen[s.id])?tr('مشاهدات: ','Sightings: ')+int(seen[s.id]):tr('غير مكتشفة','Not discovered')));row.append(symbol,text);list.append(row)}
   section.append(list);const buttons=el('div','marine-menu-buttons'),b=el('button','marine-menu-start',tr('إلقاء العوامة','Cast float'));b.type='button';b.disabled=!eligible();b.onclick=begin;buttons.append(b);
   if(b.disabled){const guide=el('button','marine-menu-track',tr('اتجاه المرسى','Find the pier'));guide.type='button';guide.onclick=track;buttons.append(guide)}
   const restore=el('button','marine-menu-back',tr('رجوع','Back'));restore.type='button';restore.onclick=back;buttons.append(restore);section.append(buttons);body.replaceChildren(section);
  }
  return {start,step,press,eligible,render,cancel, get phase(){return phase},counts:()=>{load();return {...seen}},total:()=>{load();return total()},get target(){return target},get visual(){return visual}};
 }
 root.FrontierMarine={create,position,SPECIES,PREFIX};
})(typeof window!=='undefined'?window:globalThis);
