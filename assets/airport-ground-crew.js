/* Original fictional ground-service characters. Informal game greetings only;
 * the decorative poses and objects never command, steer, collide with or otherwise control aircraft. */
(function(global){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 // These invented locations are deliberately outside the simulated aircraft's route.
 const SITES=Object.freeze([
  {id:'home',label:'عرعر',x:-789,z:-607,uniform:'#f48e2c',people:[[-787.6,-605.1,-791.3,-608.0],[-789.6,-604.1,-792.7,-608.0]]},
  {id:'regional',label:'الواحة',x:875,z:-521,uniform:'#dfae32',people:[[872.9,-518.0,875.9,-522.7],[875.0,-519.0,878.0,-522.7]]}
 ]);
 const CAPTIONS={
  welcome:'طاقم الخدمات الأرضية يرحب بالمسافرين داخل اللعبة',
  farewell:'مهندسو المطار يلوحون بوداع الرحلة',
  aside:'فريق الخدمات ينتظر في منطقته الجانبية',
  arrival:'طاقم الخدمات يرحب بعودة الرحلة',
  arrived:'أهلاً بكم، فريق الخدمات يحيي المسافرين بعد الوصول'
 };
 function create({T,scene,residents=null,ground=null,onCaption=null}){
  if(!T||!scene)throw new TypeError('Ground crew needs Three.js and a scene');
  const group=new T.Group();group.name='Fictional airport ground service crew';group.visible=false;scene.add(group);
  const unit=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,12,8),cylinder=new T.CylinderGeometry(1,1,1,12);
  const material=(color,roughness=.72,metalness=.02,extra={})=>new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const m={
   vestHome:material(0xf58c24,.65),vestRegional:material(0xe9ad30,.58),
   reflect:material(0xd8fff5,.43,.16,{emissive:0x8c9990,emissiveIntensity:.21}),
   pants:material(0x263b4c,.85),navy:material(0x172b38,.76),
   skin:material(0xb88059,.9),helmet:material(0xf1e8cb,.42,.08),capTrim:material(0x3b5360,.53,.08),
   rubber:material(0x1d272c,.94),metal:material(0xa2b2b6,.36,.61),
   toolbox:material(0x334e60,.56,.17),label:material(0xf1c960,.57,.05),
   marker:material(0xe8b944,.71,.05),lamp:material(0xc4eff3,.39,.14,{emissive:0xb9dbed,emissiveIntensity:.7})
  };
  const geometries=new Set([unit,sphere,cylinder]),materials=new Set(Object.values(m));
  function mesh(parent,geo,mat,x,y,z,sx=1,sy=1,sz=1){
   const body=new T.Mesh(geo,mat);body.position.set(x,y,z);body.scale.set(sx,sy,sz);body.receiveShadow=false;body.castShadow=false;parent.add(body);return body;
  }
  const box=(parent,mat,x,y,z,w,h,d)=>mesh(parent,unit,mat,x,y,z,w,h,d);
  const ball=(parent,mat,x,y,z,w,h,d)=>mesh(parent,sphere,mat,x,y,z,w,h,d);
  const tube=(parent,mat,x,y,z,r,h)=>mesh(parent,cylinder,mat,x,y,z,r,h,r);
  function floorAt(x,z){try{const y=ground?.(x,z);return Number.isFinite(y)?y:4.26}catch{return 4.26}}
  function safetyHat(parent,scale=1){
   const hat=new T.Group();hat.name='Safety helmet';parent.add(hat);
   ball(hat,m.helmet,0,.018,0,.12*scale,.087*scale,.125*scale);tube(hat,m.helmet,0,-.026,0,.134*scale,.022*scale);
   box(hat,m.capTrim,0,.018,.118,.061*scale,.026*scale,.016*scale);
   return hat;
  }
  function fallbackEngineer(vest){
   const actor=new T.Group();actor.name='Procedural ground engineer fallback';
   const body=box(actor,vest,0,1.105,0,.36,.46,.23);body.name='High visibility vest';
   for(const side of [-1,1]){
    box(actor,m.reflect,side*.106,1.14,.119,.045,.39,.013);
    box(actor,m.reflect,side*.106,1.14,-.119,.045,.39,.013);
    box(actor,m.pants,side*.104,.49,0,.15,.67,.16);
    box(actor,m.rubber,side*.104,.113,.038,.17,.21,.24);
   }
   box(actor,m.reflect,0,1.001,.126,.345,.043,.015);
   box(actor,m.reflect,0,1.001,-.126,.345,.043,.015);
   ball(actor,m.skin,0,1.51,0,.117,.141,.110);
   box(actor,m.navy,0,1.363,0,.11,.09,.10);
   const hat=safetyHat(actor);hat.position.set(0,1.63,.003);
   const arms=[];
   for(const side of [-1,1]){
    const upper=new T.Group();upper.name='Greeting animation arm '+side;upper.position.set(side*.209,1.297,0);actor.add(upper);
    box(upper,vest,0,-.153,0,.103,.305,.116);box(upper,m.reflect,0,-.245,.061,.10,.04,.013);
    const lower=new T.Group();lower.position.y=-.30;upper.add(lower);box(lower,m.navy,0,-.127,0,.09,.25,.10);ball(lower,m.skin,0,-.27,0,.052,.070,.045);
    arms.push({side,upper,lower});
   }
   return {actor,arms};
  }
  function createKit(parent,site){
   const kit=new T.Group();kit.name='Decorative ground service kit';kit.position.set(site.x, floorAt(site.x,site.z-2.5),site.z-2.5);parent.add(kit);
   box(kit,m.toolbox,0,.44,0,1.03,.67,.61);box(kit,m.label,0,.51,.31,.94,.20,.025);box(kit,m.metal,0,.80,0,1.05,.075,.64);
   for(const side of [-1,1]){
    box(kit,m.metal,side*.46,.97,0,.055,.32,.055);
    const wheel=tube(kit,m.rubber,side*.38,.115,.25,.12,.08);wheel.rotation.z=Math.PI/2;
    const wheel2=tube(kit,m.rubber,side*.38,.115,-.25,.12,.08);wheel2.rotation.z=Math.PI/2;
   }
   box(kit,m.metal,0,1.12,0,.96,.04,.06);
   // Small fictional bench-side marker and a portable service lamp. No real signalling function.
   box(kit,m.marker,1.10,.245,.20,.36,.49,.36);box(kit,m.reflect,1.1,.42,.20,.368,.045,.365);
   tube(kit,m.metal,-.86,.35,.08,.038,.70);box(kit,m.lamp,-.86,.75,.08,.27,.18,.19);
   return kit;
  }
  const states=SITES.map(site=>({site,root:null,workers:[],stage:'hidden',departAt:null,arrivedUntil:0,captionKey:'',released:false}));
  let seenAirborne=false,disposed=false,status={stage:'hidden',site:null,caption:'',visible:false},clock=0;
  function build(entry){
   if(entry.root)return;
   const site=entry.site,root=entry.root=new T.Group();root.name='Ground service team '+site.id;root.visible=false;group.add(root);
   const vest=site.id==='home'?m.vestHome:m.vestRegional;
   for(let i=0;i<site.people.length;i++){
    const [x,z,restX,restZ]=site.people[i],workerRoot=new T.Group();workerRoot.name='Ground engineer '+site.id+' '+(i+1);workerRoot.position.set(x,floorAt(x,z),z);root.add(workerRoot);
    const fallback=fallbackEngineer(vest);workerRoot.add(fallback.actor);
    let resident=null;
    if(residents?.create&&residents?.animate){
     try{resident=residents.create('man',821+(site.id==='regional'?11:0)+i*7,{top:'long',bottom:'cargo',shirt:site.uniform,pants:'#263b4c',accent:site.uniform,shoes:'#202b31',headwear:'off',outer:'off',scarf:'off',hair:'fade',fabric:'cotton',stubble:15});resident.name='Rigged ground engineer '+site.id+' '+(i+1);resident.userData.flatSupport=true;workerRoot.add(resident)}catch{}
    }
    entry.workers.push({i,workerRoot,resident,fallback,x,z,restX,restZ,angle:0,attached:null,accessories:[]});
   }
   createKit(root,site);
  }
  function attachWorkerGear(worker){
   const actor=worker.resident?.userData?.actor;if(!actor||!worker.resident?.userData?.motion||worker.attached===actor)return;
   worker.attached=actor;actor.updateWorldMatrix(true,true);
   const attach=(boneName,object,x,y,z)=>{
    const bone=actor.getObjectByName(boneName);if(!bone)return;
    object.position.copy(bone.worldToLocal(actor.localToWorld(new T.Vector3(x,y,z))));
    bone.add(object);worker.accessories.push(object);
   };
   const helmet=safetyHat(new T.Group(),1);
   attach('Head',helmet,0,1.718,.003);
   for(const side of [-1,1])for(const front of [-1,1]){
    const strip=new T.Mesh(unit,m.reflect);strip.scale.set(.04,.27,.007);strip.name='Reflective safety stripe';
    attach('Body',strip,side*.102,1.285,front*.114);
   }
   for(const front of [-1,1]){
    const stripe=new T.Mesh(unit,m.reflect);stripe.scale.set(.27,.03,.009);stripe.name='Reflective waist stripe';
    attach('Body',stripe,0,1.12,front*.115);
   }
  }
  function hide(entry,t){
   if(!entry.root)return;entry.root.visible=false;
   if(entry.released)return;
   for(const worker of entry.workers)if(worker.resident){try{residents.animate(worker.resident,0,t,worker.i,100,0)}catch{}worker.attached=null;worker.accessories.length=0}
   entry.released=true;
  }
  function selectStage(entry,st,t){
   const nearby=Math.hypot(st.x-entry.site.x,st.z-entry.site.z)<190;
   if(!nearby)return 'waiting';
   const parked=entry.site.id==='home'?st.atGate:st.atRegional,parking=entry.site.id==='home'?st.parkingHome:st.parkingRegional;
   if(parking||seenAirborne&&st.grounded&&(!parked||st.speed>1)){entry.arrivedUntil=t+10;return 'arrival'}
   if(parked&&!st.taxi){
    entry.departAt=null;
    if(seenAirborne){seenAirborne=false;entry.arrivedUntil=t+12}
    return t<entry.arrivedUntil?'arrived':'welcome';
   }
   if(parked&&st.taxi){if(entry.departAt===null)entry.departAt=t;return t-entry.departAt<2.8?'farewell':'aside'}
   if(st.speed>1||!parked)return 'aside';
   return 'waiting';
  }
  function waveFallback(worker,t,waving,speed){
   const q=worker.fallback;
   for(const {side,upper,lower} of q.arms){
    const stride=Math.sin(t*6+worker.i+side*Math.PI/2)*Math.min(speed,.8);
    upper.rotation.x=waving&&side===1?-.13:stride*.36;
    upper.rotation.z=waving&&side===1?1.18+Math.sin(t*2.8+worker.i)*.12:side*.075;
    lower.rotation.z=waving&&side===1?.89+Math.sin(t*3.4+worker.i)*.31:0;
    lower.rotation.x=waving&&side===1?-.21:.07+Math.max(0,-stride)*.14;
   }
  }
  function update(dt,st,S,time){
   if(disposed)return status;
   if(!st||!Number.isFinite(st.x)||!Number.isFinite(st.z)){for(const e of states)hide(e,clock);group.visible=false;return status={stage:'hidden',site:null,caption:'',visible:false}}
   dt=clamp(Number(dt)||0,0,.15);clock=Number.isFinite(time)?time:clock+dt;const t=clock;
   const viewer=S&&Number.isFinite(S.x)&&Number.isFinite(S.z)?S:st;
   if(st.grounded===false){seenAirborne=true;for(const e of states)hide(e,t);group.visible=false;return status={stage:'flight',site:null,caption:'',visible:false}}
   const selected=states.map(entry=>({entry,d:Math.hypot(viewer.x-entry.site.x,viewer.z-entry.site.z)})).sort((a,b)=>a.d-b.d)[0];
   const altitude=Number.isFinite(viewer.y)?viewer.y-floorAt(viewer.x,viewer.z):0;
   if(!selected||selected.d>155||altitude>25){for(const e of states)hide(e,t);group.visible=false;return status={stage:'hidden',site:null,caption:'',visible:false}}
   const {entry,d}=selected;
   for(const e of states)if(e!==entry)hide(e,t);
   build(entry);entry.root.visible=true;entry.released=false;group.visible=true;
   const stage=selectStage(entry,st,t),waving=['welcome','farewell','arrival','arrived'].includes(stage);
   const caption=CAPTIONS[stage]||'';
   // Captions announce a visual game event only, once per state change. They are never directions to the pilot.
   if(stage!==entry.stage){
    entry.stage=stage;
    if(caption&&d<90&&['welcome','farewell','arrival','arrived'].includes(stage)&&typeof onCaption==='function')onCaption(caption,stage,entry.site.id);else if(caption&&d<90&&stage==='aside')global.FrontierVoices?.play('ground_crew.aside');
   }
   for(const worker of entry.workers){
    const finalX=waving?worker.x:worker.restX,finalZ=waving?worker.z:worker.restZ,p=worker.workerRoot.position;
    const dx=finalX-p.x,dz=finalZ-p.z,dist=Math.hypot(dx,dz),pace=waving?.72:.92,step=Math.min(dist,dt*pace);
    if(dist>.015){p.x+=dx/dist*step;p.z+=dz/dist*step}
    p.y=floorAt(p.x,p.z);
    const speed=dt>.0001&&dist>.015?step/dt:0;
    // Remaining in the small side area, workers greet toward the visual aircraft or stand at rest.
    const face=waving&&speed<.15?Math.atan2(st.x-p.x,st.z-p.z):dist>.015?Math.atan2(dx,dz):entry.site.id==='home'?Math.PI*.15:-Math.PI*.12;
    const turn=Math.atan2(Math.sin(face-worker.angle),Math.cos(face-worker.angle));worker.angle+=turn*Math.min(1,dt*5);
    worker.workerRoot.rotation.y=worker.angle;
    const localWave=waving&&speed<.15;
    waveFallback(worker,t,localWave,speed);
    let rigReady=false;
    if(worker.resident){
     const rig=worker.resident,u=rig.userData,viewerDist=Math.hypot(viewer.x-p.x,viewer.z-p.z);
     try{
      u.flightGesture=localWave?'welcome':'';residents.animate(rig,speed,t,worker.i*1.3,viewerDist,0);
      rigReady=!!u.actor&&!!u.motion&&rig.visible&&!!u.rotate;
      if(rigReady){attachWorkerGear(worker);if(localWave){
       // An informal single-hand hello, deliberately unlike real ground-to-air signals.
       u.rotate('Arm.R',-.12,0,-1.0-.12*Math.sin(t*2.9+worker.i));
       u.rotate('Forearm.R',.55+.25*Math.sin(t*3.1+worker.i),0,-.55);
       u.rotate('Hand.R',.06,0,.20*Math.sin(t*3.4));
      }}
     }catch{rigReady=false}
     rig.visible=rigReady;
    }
    worker.fallback.actor.visible=!rigReady;
   }
   return status={stage,site:entry.site.id,caption,visible:true};
  }
  function dispose(){
   if(disposed)return;disposed=true;for(const entry of states){hide(entry,clock);entry.root=null;entry.workers.length=0}
   if(group.parent)group.parent.remove(group);while(group.children.length)group.remove(group.children[0]);
   for(const g of geometries)g.dispose();for(const material of materials)material.dispose();
  }
  return {group,update,dispose,get state(){return {...status}}};
 }
 global.FrontierAirportGroundCrew=Object.freeze({create,SITES});
})(typeof window!=='undefined'?window:globalThis);
