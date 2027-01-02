// Both local and remote swimmers pivot about the chest.
window.poseSwimmer=function(rig,pose,time,moving,depth){
 const stroke=time*3.6,roll=Math.sin(stroke);
 const tilt=(moving?1.26:.83)+Math.min(.36,depth*.55);
 rig.rotation.x=tilt;
 rig.position.set(0,.82-.8*Math.cos(tilt)+.025*Math.sin(stroke*2),-.8*Math.sin(tilt));
 pose('Body',.04,0,roll*(moving?.17:.06));
 pose('Head',-.55+Math.min(.25,depth*.25),-.12*roll,0);
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1;
  const reach=sign*Math.cos(stroke),pull=sign*roll;
  const kick=sign*Math.sin(stroke*2);
  pose('Arm.'+side,moving?1.54+1.33*reach:.92+.32*reach,0,sign*(moving?.34+.35*Math.max(0,pull):.72));
  pose('Forearm.'+side,.22+.72*Math.max(0,pull),0,-sign*.12);
  pose('Hand.'+side,-.18*pull,0,0);
  pose('Thigh.'+side,.12+.26*kick,0,sign*.08);
  pose('Shin.'+side,-.22-.32*Math.max(0,-kick),0,0);
  pose('Foot.'+side,-.36+.09*kick,0,0);
 }
};
window.createExpedition=function(ctx){
 const {T,scene,S,player,rig,pose,peaks,surface,hAt,moveReset,locomotion:m,clearInput,blocked,cam,
  card,close,map,gear,msg,head,water,sky,first,fix,limit}=ctx;
 const world=window.createExpeditionSites(ctx);
 const {walls,gates,lines,chests,tower,ship,crash}=world;
 const key='expedition-v1';
 let data={};
 try{data=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const taken=data.taken&&typeof data.taken==='object'?data.taken:{};
 let suit=data.suit===true,lamp=false,room=null,trip=null,stance=0,lean=0,roll=0,track=null;
 let dive=false,depth=0,air=30,adjusted=false,glide=0,lastCheck=-1;
 const save=()=>{try{localStorage.setItem(key,JSON.stringify({suit,taken}))}catch{}};
 const distance=(x,z)=>Math.hypot(S.x-x,S.z-z),near=(p,r)=>distance(p.x,p.z)<r;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const active=()=>window.frontierPlaying&&!S.paused&&!S.dead&&!S.car&&!S.over&&!S.towerFall&&!blocked()&&!window.landmarkLift?.riding;
 const ready=p=>!(taken[p.name]>Date.now());
 const hidden=(a,v)=>{const d=v?'none':'flex';if(a.style.display!==d)a.style.display=d};
 function control(name,css,fn){
  const b=document.createElement('button');b.type='button';b.textContent=name;
  b.style.cssText='position:fixed;display:none;align-items:center;justify-content:center;box-sizing:border-box;z-index:11;min-height:43px;padding:0 10px;background:#112733df;color:#fff;border:1px solid #e0f7ff77;font:700 12px system-ui;border-radius:16px;touch-action:manipulation;user-select:none;'+css;
  b.onpointerdown=e=>e.stopPropagation();b.onclick=fn;document.body.append(b);return b;
 }
 const poseKey=control('انحناء','right:calc(var(--pad-x,22px) + var(--step,77px) * 2);bottom:var(--pad-y,28px);width:var(--key,60px);padding:0;font-size:11px;border-radius:50%;height:var(--key,60px)',cycle);
 poseKey.id='stanceKey';
 let seated=0,restMix=0,restPose=0,hold=0,held=false;
 let change=1,previousPose=null;
 const restAngles=new Map();
 const restNames=['وقوف','جلوس','تربّع','جلسة جانبية','استلقاء'];
 function rest(){
  if(!active()||!S.grounded||trip||glide||roll||m.wet)return;
  stance=lean=0;
  if(seated&&restMix>0){previousPose=new Map(restAngles);change=0}
  else change=1;
  seated=(seated+1)%restNames.length;
  moveReset();msg(restNames[seated]);
 }
 poseKey.title='اضغط مطولاً للجلسات · J';
 poseKey.onpointerdown=e=>{
  e.stopPropagation();held=false;clearTimeout(hold);
  poseKey.setPointerCapture?.(e.pointerId);
  hold=setTimeout(()=>{held=true;rest()},460);
 };
 poseKey.onpointerup=poseKey.onpointercancel=poseKey.onlostpointercapture=()=>clearTimeout(hold);
 poseKey.onclick=()=>{if(!held)cycle();held=false};
 const action=control('استكشاف','bottom:calc(max(10px, 199px - 32vw) + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);border-color:#edc879;color:#ffe09c',act);
 window.addContextAction?.(action);
 const meter=document.createElement('div'),airFill=document.createElement('div');
 meter.style.cssText='position:fixed;display:none;z-index:11;top:calc(57px + env(safe-area-inset-top,0px));left:calc(15px + env(safe-area-inset-left,0px));width:94px;height:7px;background:#102c3add;overflow:hidden;border:1px solid #defa;border-radius:6px;pointer-events:none';
 meter.id='airMeter';meter.setAttribute('aria-label','الأكسجين');meter.setAttribute('role','meter');
 airFill.style.cssText='width:100%;height:100%;background:#64dbff;transform-origin:left';
 meter.append(airFill);document.body.append(meter);
 // Thin webbing between outstretched wrists and hips, attached in local rig space.
 const wings=new T.Group();rig.add(wings);wings.visible=false;
 for(const side of [-1,1]){
  const g=new T.BufferGeometry(),points=[];
  for(let i=0;i<=10;i++){
   const u=i/10;
   points.push(side*(.14+.42*u),1.13-.02*u,-.06,side*(.12+.44*u),.46+.65*u,-.08-.13*Math.sin(Math.PI*u));
  }
  const faces=[];for(let i=0;i<20;i+=2)faces.push(i,i+1,i+2,i+1,i+3,i+2);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(faces);g.computeVertexNormals();
  wings.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0xee7833,roughness:.82,side:T.DoubleSide})));
 }
 // Soft foot contact even when real-time shadows are disabled.
 const shadeBytes=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const a=Math.max(0,1-((x-31.5)**2+(y-31.5)**2)/1024);
  shadeBytes.set([255,255,255,Math.round(128*a*a)],(64*y+x)*4);
 }
 const shadeMap=new T.DataTexture(shadeBytes,64,64,T.RGBAFormat);
 shadeMap.magFilter=T.LinearFilter;shadeMap.needsUpdate=true;
 const shade=new T.Mesh(new T.PlaneGeometry(1.32,1.55).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:shadeMap,color:0x18100c,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 player.add(shade);shade.position.y=.025;shade.visible=false;
 // Keep the surface shader variant on the first dive.
 const seaFog=new T.Fog(0x126174,1.5,32);
 function cycle(){
  if(active()&&!stance&&!seated&&!trip&&S.grounded&&ctx.slide?.())return;
  if(seated){rest();return}
  if(active()&&S.grounded&&!trip&&!glide&&!roll&&!m.wet)stance=(stance+1)%3;
 }
 function light(){
  if(!active())return;
  lamp=!lamp;msg(lamp?'الكشّاف يعمل':'أطفأت الكشّاف');
 }
 function upright(){
  if(!adjusted)return;
  rig.position.set(0,0,0);rig.rotation.set(0,0,0);wings.visible=false;adjusted=false;
 }
 function reset(){
  if(room){scene.add(player);room=null}
  upright();moveReset();seated=restMix=0;clearTimeout(hold);trip=null;glide=roll=lean=stance=depth=0;air=30;dive=false;
  shade.visible=false;
 }
 function position(x,y,z,angle=S.fa){
  Object.assign(S,{x,y,z,fa:angle,face:angle,vy:0});
  player.position.set(x,y,z);player.rotation.set(0,angle,0);
 }
 function enter(p){
  const home={x:S.x,y:S.y,z:S.z,yaw:S.yaw,fa:S.fa};
  reset();clearInput();
  const y=S.y-(p.type==='tower'?6:14);
  const a=world.interior(p.type);
  a.g.position.set(p.x,y,p.z);a.hall.add(player);
  room={...a,p,y,home};room.chest.visible=ready(p);
  S.grounded=true;position(p.x,y,p.z+5.2,Math.PI);S.yaw=0;
  msg(p.name+' · ابحث عن الصندوق ثم ارجع للباب المضيء');
 }
 function leave(){
  const a=room.home;
  reset();clearInput();position(a.x,a.y,a.z,a.fa);S.yaw=a.yaw;S.grounded=true;
 }
 function claim(p){
  if(!ready(p))return;
  const prize=gear.explore(p===ship||p===tower?3:p===crash?2:1);
  taken[p.name]=Date.now()+900000;
  if(p===tower)suit=true;
  (room?room.chest:p.chest).visible=false;save();
  if(track===p)track=null;
  msg(p===tower?'حصلت على بدلة طيران نادرة · انطلق من قمة جبل':'حصلت على '+prize);
 }
 // Choose a clear landing on the opposite side, away from perpendicular walls.
 function barrier(origin=S,choices=walls){
  for(const a of choices){
   const side=a.w<a.d,dx=origin.x-a.x,dz=origin.z-a.z;
   if(Math.abs(side?dz:dx)>((side?a.d:a.w)/2-.33)||Math.abs(side?dx:dz)>1.55)continue;
   const step=-Math.sign(side?dx:dz)*1.36;
   const x=side?a.x+step:origin.x,z=side?origin.z:a.z+step;
   if(walls.some(b=>Math.abs(x-b.x)<b.w/2+.52&&Math.abs(z-b.z)<b.d/2+.52))continue;
   if(ctx.OB.some(([u,v,r])=>Math.hypot(x-u,z-v)<r+.53))continue;
   return {wall:a,x,z,h:a.h,angle:Math.atan2(x-origin.x,z-origin.z)};
  }
 }
 function cross(a){
  const hanging=trip?.hang;
  reset();
  trip={...a,age:0,sx:S.x,sy:S.y,sz:S.z,span:hanging?.87:a.h>1.6?1.26:.76,
   floor:surface(a.x,a.z)};
  S.grounded=false;
 }
 function grab(a,transfer=false){
  const {wall:w,angle}=a;
  const floor=surface(w.x,w.z),side=w.w<w.d;
  const x=side?w.x-Math.sin(angle)*(w.w/2+.40):a.x;
  const z=side?a.z:w.z-Math.cos(angle)*(w.d/2+.40);
  moveReset();stance=lean=0;
  trip={target:a,sx:S.x,sy:S.y,sz:S.z,x,z,y:floor+w.h-1.70,angle,age:0,
   span:transfer?Math.hypot(x-S.x,z-S.z)/7:.42,transfer};
  S.grounded=false;
 }
 function wallJump(){
  if(!active()||room||roll||glide||m.wet)return false;
  if(trip?.pole){trip=null;S.vy=3;return true}
  if(seated){seated=0;return true}
  if(trip){
   if(!trip.hang)return false;
   // Search across the open courtyard for an opposing parallel ledge.
   const from=trip.target.wall,side=from.w<from.d;
   let best=null,range=7.5;
   for(const w of walls){
    if(w===from||w.h<1.8||(w.w<w.d)!==side)continue;
    const delta=side?w.x-S.x:w.z-S.z;
    if(delta*(side?Math.sin(S.fa):Math.cos(S.fa))>=0||Math.abs(delta)>=range)continue;
    const origin=side?{x:w.x-Math.sign(delta),z:S.z}:{x:S.x,z:w.z-Math.sign(delta)};
    const next=barrier(origin,[w]);
    if(next){best=next;range=Math.abs(delta)}
   }
   if(best)grab(best,true);else cross(trip.target);
   return true;
  }
  const a=barrier();
  if(!a||Math.cos(a.angle-S.fa)<.35||Math.abs(S.y-surface(a.x,a.z))>1.15)return false;
  if(a.h>1.82)grab(a);else if(S.grounded)cross(a);else return false;
  return true;
 }
 function offer(){
  if(room){
   const p=room.p;
   if(ready(p)&&distance(p.x,p.z-6.4)<2.25)return ['فتح الصندوق',()=>claim(p)];
   if(distance(p.x,p.z+8)<3)return ['الخروج',leave];
   return;
  }
  if(glide)return;
  if(trip?.pole)return ['إفلات',()=>{trip=null;S.vy=0}];
  if(trip?.hang)return ['تسلّق للأعلى',()=>cross(trip.target)];
  if(trip)return trip.line?['إفلات الحبل',()=>{trip=null;fix()}]:null;
  if(m.wet){
   if(ready(ship)&&distance(ship.cx,ship.cz)<2.9&&Math.abs(S.y-ship.y)<2.3)return ['كنز السفينة',()=>claim(ship)];
   if(dive||depth>.4)return ['الصعود للسطح',()=>{dive=false}];
   if(hAt(S.x,S.z)<waterLevel()-2)return ['غوص',()=>{if(air>5)dive=true;else msg('انتظر حتى تستعيد أنفاسك')}];
   return;
  }
  if(!S.grounded||roll)return;
  if(window.landmarkLift?.roof&&near(tower,4.9))return ['فتحة سرية',()=>enter(tower)];
  for(const p of gates)if(near(p,4.7)){
   if(p.type==='cave'&&!lamp)return ['تشغيل الكشّاف',light];
   return [p.type==='cave'?'دخول الكهف':'نزول للقاعدة',()=>enter(p)];
  }
  for(const p of chests)if(p!==ship&&ready(p)&&distance(p.cx,p.cz)<2.55)return [p===crash?'تفتيش الحطام':'فتح كنز القرية',()=>claim(p)];
  const a=barrier();
  if(a)return [a.h>1.6?'تسلّق الجدار':'تخطّي الحاجز',()=>cross(a)];
  if(suit&&peaks.some(p=>near(p,7)))return ['طيران شراعي',()=>{
   reset();suit=false;save();S.grounded=false;glide=.001;S.fa=S.face=S.yaw+Math.PI;
   msg('وجّه البدلة بعصا الحركة · الهبوط تلقائي');
  }];
  for(const l of lines){
   const down=near(l.to,3);
   if(down||near(l.from,3))return [down?'نزول بالحبل':'صعود بالحبل',()=>{
    reset();trip={line:l,down,age:0,span:19};S.grounded=false;
   }];
  }
 }
 function act(){if(active())offer()?.[1]()}
 function move(dt,f,r){
  upright();
  if(!S.grounded||m.wet||S.over)stance=seated=restMix=0;
  if(seated){
   if(Math.hypot(f,r)>.12)seated=0;
   else return true;
  }
  const mag=Math.max(1,Math.hypot(f,r)),sn=Math.sin(S.yaw),cs=Math.cos(S.yaw);
  const dx=(cs*r-sn*f)/mag,dz=(-sn*r-cs*f)/mag;
  if(room){
   const {p,y}=room,x=clamp(S.x+dx*dt*(speed()||2.65),p.x-3.75,p.x+3.75);
   const z=clamp(S.z+dz*dt*(speed()||2.65),p.z-7.1,p.z+7.88);
   m.speed=Math.hypot(x-S.x,z-S.z)/dt;
   const delta=Math.atan2(dx,dz)-S.fa;
   const facing=m.speed>.01?S.fa+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*13)):S.fa;
   if(!room.chest.visible||Math.hypot(x-p.x,z-p.z+6.4)>.96)position(x,y,z,facing);
   return true;
  }
  if(!trip&&!room&&!glide&&!roll&&!m.wet&&m.jumpHeld){
   const pole=ctx.poles?.find(p=>distance(p.x,p.z)<1.45&&S.y<p.y+p.height);
   if(pole){
    const angle=Math.atan2(pole.x-S.x,pole.z-S.z);
    moveReset();S.grounded=false;
    trip={pole,angle,age:0,span:1};
    position(pole.x-.44*Math.sin(angle),Math.max(S.y,pole.y+.25),pole.z-.44*Math.cos(angle),angle);
    msg('حرّك للأمام للصعود وللخلف للنزول · قفز للإفلات');
   }else if(!S.grounded&&S.vy<3&&S.vy>-6)wallJump();
  }
  if(trip){
   const a=trip,u=Math.min(1,(a.age+=dt)/a.span);
   if(a.pole){
    const p=a.pole,y=clamp(S.y+f*dt*2.35,p.y,p.y+p.height);
    position(S.x,y,S.z,a.angle);
    if(y<=p.y){trip=null;fix()}
    return true;
   }
   if(a.target){
    if(a.hang){
     const w=a.target.wall,side=w.w<w.d,key=side?'z':'x',extent=(side?w.d:w.w)/2-.5;
     const next=clamp(S[key]+r*dt*1.65*(side?-Math.sign(Math.sin(a.angle)):Math.sign(Math.cos(a.angle))),w[key]-extent,w[key]+extent);
     const origin={x:S.x,z:S.z,[key]:next},goal=barrier(origin,[w]);
     if(goal){a.target=goal;position(origin.x,S.y,origin.z,a.angle)}
     if(a.age>a.span+.25&&(f<-.65||dx*Math.sin(a.angle)+dz*Math.cos(a.angle)<-.6)){trip=null;S.vy=0}
     return true;
    }
    const k=u*u*(3-2*u);
    position(a.sx+(a.x-a.sx)*k,a.sy+(a.y-a.sy)*k+(a.transfer?1.22:.18)*Math.sin(Math.PI*u),
     a.sz+(a.z-a.sz)*k,a.angle);
    if(u>=1){a.hang=true;msg('قفز للجدار المقابل إن وجد · ارجع للإفلات')}
    return true;
   }
   if(a.line){
    const d=a.down?8+168*u:176-168*u,v=a.line.at(d),b=a.line.at(d+(a.down?1:-1));
    position(v.x-.42,v.y+.15,v.z,Math.atan2(b.x-v.x,b.z-v.z));
   }else{
    const t=clamp((u-.28)/.44,0,1),k=t*t*(3-2*t);
    const peak=a.floor+a.h+.24,base=u<.5?a.sy:a.floor;
    const rise=Math.min(1,Math.min(u,1-u)/.41);
    position(a.sx+(a.x-a.sx)*k,base+(peak-base)*rise*(2-rise),a.sz+(a.z-a.sz)*k,a.angle);
   }
   if(u>=1){trip=null;fix();position(S.x,S.y,S.z);m.land=.65}
   return true;
  }
  if(glide){
   glide+=dt;
   const turn=(Math.hypot(dx,dz)>.15?Math.atan2(dx,dz):S.yaw+Math.PI)-S.fa;
   const angle=S.fa+clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-1.6*dt,1.6*dt);
   const x=window.PrehistoricIsland?.worldX(S.x+Math.sin(angle)*17*dt)??clamp(S.x+Math.sin(angle)*17*dt,-limit,limit),z=clamp(S.z+Math.cos(angle)*17*dt,-limit,limit);
   const floor=Math.max(surface(x,z),-.8),y=S.y+(glide<.72?6:-5.4)*dt;
   position(x,Math.max(y,floor),z,angle);
   if(y<=floor){glide=0;fix();landed(10);msg('هبوط ناجح · استُخدمت البدلة')}
   return true;
  }
  return false;
 }
 const waterLevel=()=>ctx.waterLevelAt?.(S.x,S.z)??window.PrehistoricIsland?.riverLevel?.(S.x,S.z)??0;
 function waterY(dt,t){
  const max=Math.max(0,waterLevel()-hAt(S.x,S.z)-1.34);
  depth=Math.min(max,Math.max(0,depth+(dive?2.65:-4.2)*dt));
  if(depth>max-.05&&max<.35)dive=false;
  air=clamp(air+(depth>.36?-1:5)*dt,0,30);
  if(!air&&dive){dive=false;msg('نفد الأكسجين · صعود اضطراري')}
  return waterLevel()-.95-depth+Math.sin(t*2+S.x*.3)*.07;
 }
 function landed(v){if(v>9.4&&!m.wet){roll=.68;stance=0}}
 function speed(){return stance===2?.82:stance===1?1.42:0}
 function poseStep(dt,t){
  if(trip||roll||glide||m.wet||stance)restMix=0;
  if(seated)restPose=seated;
  restMix=clamp(restMix+dt*(seated?3.2:-4.5),0,1);
  if(restMix){
   const mix=restMix*restMix*(3-2*restMix);
   change=Math.min(1,change+dt*3);
   const fade=change*change*(3-2*change);
   function transition(name,x,y,z){
    const from=previousPose?.get(name);
    const angles=[x,y,z];
    if(from&&fade<1)for(let i=0;i<3;i++)angles[i]=from[i]+(angles[i]-from[i])*fade;
    restAngles.set(name,angles);
    return angles;
   }
   const sitBone=(bone,x,y,z)=>pose(bone,...transition(bone,x,y,z),mix);
   adjusted=true;
   const back=restPose===4,crossed=restPose===2,side=restPose===3;
   const angle=transition('tilt',back?-1.54:0,0,0)[0]*mix,breath=.015*Math.sin(t*2.6);
   rig.rotation.x=angle;
   rig.position.set(0,.84-mix*(back?.62:.66)-.84*Math.cos(angle),-.84*Math.sin(angle));
   sitBone('Body',back?breath:side?-.15:.08+breath,side?.22:0,side?.19:0);
   sitBone('Head',back?.13:-.06,.07*Math.sin(t*.72),0);
   for(const [name,s] of [['L',1],['R',-1]]){
    const bent=side&&s>0;
    sitBone('Thigh.'+name,back?.03:crossed?1.51:bent?2.13:1.48,0,s*(crossed?.89:.12));
    sitBone('Shin.'+name,back?-.09:crossed?-.32:bent?-1.42:-.13,0,crossed?-s*1.95:0);
    sitBone('Foot.'+name,back?.18:.12,0,0);
    sitBone('Arm.'+name,back?.08:side&&s<0?-.52:.42,0,s*(back?.35:.21));
    sitBone('Forearm.'+name,back?.17:side&&s<0?.15:.92,0,-s*.18);
   }
   return;
  }
  lean+=(stance-lean)*(1-Math.exp(-(stance>lean?10:8)*dt));
  if(lean<.01)lean=0;
  if(!lean&&!trip&&!glide&&!roll&&!m.wet)return;
  adjusted=true;
  if(m.wet&&!trip&&!glide&&!roll){
   wings.visible=false;
   window.poseSwimmer(rig,pose,t,m.speed>.25,depth);
   return;
  }
  const prone=clamp(lean-1,0,1),crouch=Math.min(lean,2-lean),swim=m.wet;
  const spin=roll?1-roll/.68:0,tuck=Math.sin(Math.PI*spin);
  const angle=roll?2*Math.PI*spin:glide?1.38:swim?1.05+Math.min(depth,.46):trip?trip.line?.27:trip.target ? .06 : .55:1.5*prone;
  const lowWalk=crouch&&!trip&&!roll&&!glide&&!swim;
  const phase=m.phase||0,pace=clamp(m.speed/1.42,0,1);
  const shift=lowWalk?Math.sin(phase)*pace*crouch:0;
  const center=roll?.8-.34*tuck:swim?.82:glide?.95:.8-.25*crouch-.52*prone-.022*shift*shift;
  rig.rotation.x=angle;rig.position.set(0,center-.8*Math.cos(angle),-.8*Math.sin(angle)-(lowWalk?.075*crouch:0));
  wings.visible=!!glide;
  const w=Math.sin(t*(trip?9:5))*(trip||swim?1:Math.min(1,m.speed));
  const weight=trip||roll||glide||swim?1:Math.min(1,lean);
  pose('Body',.36*crouch+.58*tuck,.10*shift,lowWalk?.045*shift:.07*w,weight);
  pose('Head',-.29*crouch-.51*(prone+(swim||glide?1:0))+.38*tuck,0,0,weight);
  for(const [name,s] of [['L',1],['R',-1]]){
   const wave=w*s;
   let hip=crouch*(.99+.28*wave)+prone*(.13+.09*wave),knee=crouch*1.71+prone*(.25+.16*wave);
   let reach=crouch*(.37-.21*wave)+prone*(2.03-.32*wave),elbow=.62,spread=.18;
   if(lowWalk){
    const step=s*Math.cos(phase)*pace;
    const lift=Math.max(0,-s*Math.sin(phase))**2*pace;
    hip+=crouch*(.30*step-.28*wave+.20*lift);
    knee+=crouch*(.31*lift-.07*step);
    reach+=crouch*(.21*wave-.26*step);
    elbow=.78-.15*step;
   }
   if(trip){hip=.87+.53*wave;knee=1.21+.4*wave;reach=2.1-.47*wave;elbow=.64}
   if(trip?.pole){hip=.75+.48*wave;knee=1.1+.42*wave;reach=2.12-.5*wave;elbow=.68;spread=.08}
   else if(trip&&!trip.line){
    const u=Math.min(1,trip.age/trip.span);
    const tuck=trip.target ? .55 : Math.sin(Math.PI*u);
    hip=.35+tuck*(1.18+s*.35);knee=.48+tuck*(1.38+s*.24);
    reach=trip.target?2.24:1.12+.75*Math.cos(Math.PI*u);elbow=trip.target ? .28 : .52;spread=.24;
    if(!trip.target&&trip.h<=1.82){
     const plant=Math.sin(Math.PI*u);
     reach=s<0?.35-.68*plant:1.12;spread=s<0?.12:.86;elbow=s<0?.16:.58;
     pose('Body',.42,0,-.42*plant,1);
    }
   }
   if(roll){hip=1.89*tuck;knee=2.22*tuck;reach=2.15*tuck;elbow=1.18*tuck}
   if(swim){hip=.27*wave;knee=.25+.19*wave;reach=1.57+1.28*wave;elbow=.39;spread=.56}
   if(glide){hip=0;knee=.16;reach=0;elbow=.05;spread=1.09}
   pose('Thigh.'+name,hip,0,s*(glide?.16:.07),weight);
   pose('Shin.'+name,-knee,0,0,weight);pose('Foot.'+name,knee-hip,0,0,weight);
   pose('Arm.'+name,reach,0,s*spread,weight);pose('Forearm.'+name,elbow,0,0,weight);
  }
  // During the support phase keep the right palm fixed on the cap, even on a sloped approach.
  if(trip?.wall&&trip.h<=1.82){
   const u=trip.age/trip.span,contact=clamp((.26-Math.abs(u-.5))/.15,0,1);
   const palm=rig.getObjectByName('Hand.R');
   if(palm&&contact>0){
    const w=trip.wall,k=contact*contact*(3-2*contact);
    const hand=player.worldToLocal(palm.getWorldPosition(new T.Vector3()));
    const along=(w.x-S.x)*Math.sin(S.fa)+(w.z-S.z)*Math.cos(S.fa);
    rig.position.y+=k*(trip.floor+trip.h+.05-S.y-hand.y);
    rig.position.z+=k*(along-hand.z);
    rig.position.x+=k*.19;
   }
  }
  roll=Math.max(0,roll-dt);
 }
 function tick(dt,t){
  if(!m.wet){depth=0;dive=false;air=30}
  if(S.car||window.landmarkLift?.riding||ctx.passenger()||S.over){
   upright();roll=stance=lean=seated=restMix=0;
  }
  if(t-lastCheck>.2){
   lastCheck=t;world.update();
   for(const p of chests)p.chest.visible=ready(p);
   if(room)room.chest.visible=ready(room.p);
  }
  const enabled=active(),option=enabled&&offer();
  hidden(poseKey,!enabled||!!trip||!!glide||m.wet||!S.grounded);
  const next=seated?restNames[(seated+1)%restNames.length]:['انحناء','زحف','وقوف'][stance];
  if(poseKey.dataset.label!==next){
   poseKey.innerHTML=(window.fieldIcon?.(['crouch','crawl','stand'][stance])||'');
   poseKey.setAttribute('aria-label',next);poseKey.title=next+' · اضغط مطولاً للجلسات · J';
   poseKey.dataset.label=next;
  }
  hidden(action,!option);
  if(option){
   const name=option[0]+(window.frontierMobile?'':' [X]');
   if(action.dataset.label!==name){action.textContent=name;action.dataset.label=name}
  }
  hidden(meter,!enabled||!m.wet);
  if(enabled&&m.wet){
   airFill.style.transform='scaleX('+air/30+')';airFill.style.background=air<7?'#ff7657':'#64dbff';
   meter.setAttribute('aria-valuenow',Math.round(100*air/30));
  }
  shade.visible=!!(S.grounded&&!S.dead&&!S.over&&!S.car&&!m.wet&&!trip&&!glide&&!blocked());
  shade.scale.z=1+Math.max(0,lean-1)+restMix*(restPose===4?1.2:.4);
 }
 function guide(grid){
  grid.append(card(lamp?'إطفاء الكشّاف':'تشغيل الكشّاف','L للكشّاف · C للانحناء والزحف · X للتفاعل','target',()=>{close();light()},lamp));
  grid.append(card('جلسات واستلقاء','اضغط مطولاً على الانحناء أو J ثم اضغط للتبديل · تحرّك للوقوف','pin',()=>{close();rest()}));
  for(const p of [...gates,...chests,tower,...lines]){
   if(!Number.isFinite(p.x))continue;
   const hint=p===ship?'اغطس عند العوامة البرتقالية':p===tower?(suit?'البدلة جاهزة عند القمم':'اصعد بالمصعد واقترب من العلم'):p.type==='cave'?'يتطلب كشّافًا':p===crash?'يتغيّر موقعه كل ٢٠ دقيقة':p.from?'اصعد من المرساة البرتقالية':'تتبّعه على الخريطة';
   const wait=Math.ceil((taken[p.name]-Date.now())/60000);
   grid.append(card(p.name+' · '+Math.round(distance(p.x,p.z))+' م',wait>0?'يعود الصندوق بعد '+wait+' د':hint,'pin',()=>{
    track=track===p?null:p;close();if(track){map();msg(hint)}
   },track===p));
  }
 }
 function draw(c,X,Z){
  if(!track||room||!Number.isFinite(track.x))return;
  const mid=c.canvas.width/2,x=X(track.cx??track.x)-mid,z=Z(track.cz??track.z)-mid;
  const k=Math.min(1,(mid-14)/Math.max(1,Math.hypot(x,z)));
  c.save();c.beginPath();c.arc(mid+x*k,mid+z*k,7,0,Math.PI*2);c.fillStyle='#38ffe2';c.fill();c.strokeStyle='#092830';c.lineWidth=2;c.stroke();c.restore();
 }
 function render(R){
  const underwater=m.wet&&depth>.46&&!S.dead&&!S.car;
  const eye=first(),height=seated?(seated===4?.34:.91):lean>1?1.12-.74*(lean-1):1.57-.45*lean;
  if(room||underwater){
   const dy=underwater?.86:height-.25,sn=Math.sin(S.yaw),cs=Math.cos(S.yaw);
   player.visible=!eye;
   if(eye)cam.position.set(S.x,S.y+(underwater?.99:height),S.z);
   else{
    let d=room?3.7:3.3;
    if(room){
     const p=room.p;
     if(Math.abs(sn)>.001)d=Math.min(d,(Math.sign(sn)*5.18+p.x-S.x)/sn);
     if(Math.abs(cs)>.001)d=Math.min(d,(Math.sign(cs)*8.22+p.z-S.z)/cs);
    }
    const x=S.x+sn*d,z=S.z+cs*d,y=S.y+dy+Math.sin(S.pitch)*d;
    cam.position.set(x,underwater?Math.min(waterLevel()-.16,Math.max(hAt(x,z)+.34,y)):clamp(y,room.y+.46,room.y+4.6),z);
    cam.lookAt(S.x,S.y+dy,S.z);
   }
  }else if(eye&&(lean||seated))cam.position.y=S.y+height;
  if(room||lamp&&active()){
   const beam=room?room.beam:head;
   beam.intensity=lamp?5.8:0;
   beam.position.set(S.x,S.y+(underwater?.89:height-.12),S.z);
   beam.target.position.set(S.x-9*Math.sin(S.yaw),beam.position.y-6*Math.sin(S.pitch),S.z-9*Math.cos(S.yaw));
  }
  if(room){R.render(room.hall,cam);return}
  if(!underwater){R.render(scene,cam);return}
  const {fog,background}=scene,sv=sky.visible,wv=water.visible;
  scene.fog=seaFog;scene.background=seaFog.color;sky.visible=water.visible=false;
  const far=cam.far;
  cam.far=Math.min(far,42);cam.updateProjectionMatrix();
  try{R.render(scene,cam)}finally{
   cam.far=far;cam.updateProjectionMatrix();
   scene.fog=fog;scene.background=background;sky.visible=sv;water.visible=wv}
 }
 return {tick,poseStep,move,render,guide,draw,cycle,rest,wallJump,act,light,waterY,landed,reset,walls,
  get resting(){return seated>0},stand(){seated=restMix=0;upright()},
  get swimDepth(){return depth},
  get busy(){return !!(trip||room||glide)},get room(){return !!room},get speed(){return speed()},
  get lowerCamera(){return seated?(seated===4?1.14:.66):Math.min(lean,1)*.27+Math.max(0,lean-1)*.39},
  get special(){return !!(trip||glide||room||seated||lean||roll||m.wet)}};
};
