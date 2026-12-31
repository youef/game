// Pose vocabulary shared by the local rig and multiplayer replicas.
// Angles are calibrated against the actual explorer bone lengths (416mm thigh, 365mm shin).
const seatProfiles={
 seat:[1.35,-1.35,0,.10,0],
 seatTall:[1.15,-1.15,0,.10,0],
 seatVehicle:[1.35,-1.35,0,.10,0],
 curb:[1.90,-2.125,.225,.10,0],
 curbHigh:[1.65,-2.075,.425,.10,0],
 diwan:[1.25,-.20,.10,1.0,-2.10]
};
window.motionIsSeat=kind=>Object.prototype.hasOwnProperty.call(seatProfiles,kind);
window.motionSeatOffset=kind=>kind==='diwan'?-.82:-.805;
window.motionSeatKind=(seat,ground)=>{
 if(seat.low)return 'diwan';
 if(seat.vehicle)return 'seatVehicle';
 const floor=ground(seat.x+Math.sin(seat.angle)*.44,seat.z+Math.cos(seat.angle)*.44);
 const drop=seat.y-floor;
 return seat.curb?(drop>.27?'curbHigh':'curb'):(drop>.52?'seatTall':'seat');
};
// Plant feet against the real terrain under the shoes. The pelvis stays
// on the seat; two-bone inverse kinematics adapts the thigh and shin instead
// of moving the whole character up/down to fit an assumed curb height.
const seatRigCache=new WeakMap();
window.motionPlantFeet=function(root,ground,kind,blend=1,time=0,restHands=true){
 if(!window.motionIsSeat(kind)||kind==='diwan'||kind==='seatVehicle'||blend<.6){root.userData.seatCloth=null;return []}
 const T=window.THREE,V=T.Vector3,Q=T.Quaternion;
 let cache=seatRigCache.get(root);
 if(!cache){
  cache={legs:['L','R'].map(side=>['Thigh.','Shin.','Foot.'].map(n=>root.getObjectByName(n+side))),targets:[],time:-Infinity};
  seatRigCache.set(root,cache);
 }
 if(cache.legs.some(leg=>leg.some(b=>!b)))return [];
 root.updateWorldMatrix(true,false);
 const origin=root.getWorldPosition(new V()),orientation=root.getWorldQuaternion(new Q());
 const scale=root.getWorldScale(new V()).y||1;
 const forward=new V(0,0,1).applyQuaternion(orientation);forward.y=0;forward.normalize();
 const right=new V(forward.z,0,-forward.x),yaw=Math.atan2(forward.x,forward.z);
 const seatY=origin.y-window.motionSeatOffset(kind)*blend*scale;
 const curb=kind==='curb'||kind==='curbHigh';
 const fresh=!cache.origin||cache.origin.distanceToSquared(origin)>.0025||Math.abs(Math.atan2(Math.sin(yaw-cache.yaw),Math.cos(yaw-cache.yaw)))>.06||cache.kind!==kind||Math.abs(time-cache.time)>.45;
 if(fresh){
  cache.origin=origin.clone();cache.yaw=yaw;cache.kind=kind;cache.time=time;cache.targets=[];
  // Prefer support on a continuous patch of ground, not a foot straddling
  // the top of a curb and the road below. Check heel, midsole and toe.
  for(let i=0;i<2;i++){
   const hip=cache.legs[i][0].getWorldPosition(new V()),s=i===0?1:-1;
   let best=null;
   for(const f of [.39,.45,.51,.57,.63,.33]){
    const p=origin.clone().addScaledVector(forward,f*scale).addScaledVector(right,s*.155*scale);
    const sample=z=>ground(p.x+forward.x*z*scale,p.z+forward.z*z*scale);
    const heel=sample(-.069),mid=sample(.05),toe=sample(.175);
    if(![heel,mid,toe].every(Number.isFinite))continue;
    const spread=Math.max(heel,mid,toe)-Math.min(heel,mid,toe);
    if(curb&&Math.max(heel,mid,toe)>seatY-.055&&spread>.05)continue;
    const pitch=Math.max(-.20,Math.min(.20,-Math.atan2(toe-heel,.244*scale)));
    // Aim the ankle so neither end of the actual boot sole penetrates.
    p.y=Math.max(heel+scale*(.125*Math.cos(pitch)-.069*Math.sin(pitch)),mid+scale*(.125*Math.cos(pitch)+.05*Math.sin(pitch)),toe+scale*(.125*Math.cos(pitch)+.175*Math.sin(pitch)))+.008;
    const [thigh,shin,foot]=cache.legs[i],maxReach=(shin.position.length()+foot.position.length())*scale-.015;
    const score=Math.abs(f-.43)+spread*5+Math.max(0,p.distanceTo(hip)-maxReach)*9+(curb&&Math.max(heel,mid,toe)>seatY-.055?2:0);
    if(!best||score<best.score)best={p,pitch,score,heel,mid,toe};
   }
   if(best&&curb){
    const base=origin.clone().addScaledVector(right,s*.155*scale);
    const height=z=>ground(base.x+forward.x*z*scale,base.z+forward.z*z*scale);
    let edge=.13;
    for(let z=0;z<=.45;z+=.025){
     if(seatY-height(z)>.11){let lo=Math.max(0,z-.025),hi=z;
      for(let k=0;k<6;k++){const m=(lo+hi)/2;if(seatY-height(m)>.11)hi=m;else lo=m}
      edge=(lo+hi)/2;break;
     }
    }
    best.edge=edge;
   }
   cache.targets.push(best);
  }
 }
 if(cache.targets.every(Boolean)){
  const floor=t=>(Math.max(t.heel,t.mid,t.toe)-origin.y)/scale;
  root.userData.seatCloth={leftFloor:floor(cache.targets[0]),rightFloor:floor(cache.targets[1]),
   top:(seatY-origin.y)/scale,leftEdge:cache.targets[0].edge??.13,rightEdge:cache.targets[1].edge??.13,curb};
 }else root.userData.seatCloth=null;
 const blendIK=Math.min(1,Math.max(0,(blend-.60)/.40)),weight=blendIK*blendIK*(3-2*blendIK);
 function aim(bone,child,point){
  bone.parent.updateWorldMatrix(true,false);
  const desired=bone.parent.worldToLocal(point.clone()).sub(bone.position).normalize();
  const current=child.position.clone().applyQuaternion(bone.quaternion).normalize();
  if(desired.lengthSq()<.1||current.lengthSq()<.1)return;
  bone.quaternion.premultiply(new Q().setFromUnitVectors(current,desired));
  bone.updateWorldMatrix(true,true);
 }
 const contacts=[];
 for(let i=0;i<2;i++){
  const target=cache.targets[i];if(!target){contacts.push(false);continue}
  const [thigh,shin,foot]=cache.legs[i],initial=[thigh.quaternion.clone(),shin.quaternion.clone(),foot.quaternion.clone()];
  const hip=thigh.getWorldPosition(new V()),desired=target.p.clone();
  const l1=shin.position.length()*scale,l2=foot.position.length()*scale;
  const direction=desired.clone().sub(hip),raw=direction.length();
  if(raw<.03){contacts.push(false);continue}
  direction.divideScalar(raw);
  const distance=Math.max(Math.abs(l1-l2)+.025,Math.min(l1+l2-.008,raw)),ankle=hip.clone().addScaledVector(direction,distance);
  const along=(l1*l1-l2*l2+distance*distance)/(2*distance);
  const height=Math.sqrt(Math.max(0,l1*l1-along*along));
  // Anatomical knee pole: forward and gently outward, projected onto the
  // plane normal to the hip-ankle axis. Never bend the knee backwards.
  const pole=forward.clone().addScaledVector(right,i===0?.11:-.11);
  pole.addScaledVector(direction,-pole.dot(direction));
  if(pole.lengthSq()<1e-6)pole.set(0,1,0).addScaledVector(direction,-direction.y);
  pole.normalize();
  const knee=hip.clone().addScaledVector(direction,along).addScaledVector(pole,height);
  aim(thigh,shin,knee);aim(shin,foot,ankle);
  const soleRotation=new Q().setFromEuler(new T.Euler(target.pitch,yaw,Math.PI,'YXZ'));
  const parent=foot.parent.getWorldQuaternion(new Q());
  foot.quaternion.copy(parent.invert().multiply(soleRotation));
  const solved=[thigh.quaternion.clone(),shin.quaternion.clone(),foot.quaternion.clone()];
  for(let j=0;j<3;j++)cache.legs[i][j].quaternion.copy(initial[j]).slerp(solved[j],weight);
  thigh.updateWorldMatrix(true,true);
  contacts.push(Math.abs(raw-distance)<.012);
 }
 // Provide cloth with the actual local-space hip, knees and ankles,
 // after foot planting. The skirt can now follow a continuous bend rather
 // than being clamped flat on the top of the sidewalk.
 if(root.userData.seatCloth){
  const average=index=>root.worldToLocal(cache.legs[0][index].getWorldPosition(new V()).lerp(cache.legs[1][index].getWorldPosition(new V()),.5)).toArray();
  Object.assign(root.userData.seatCloth,{hip:average(0),knee:average(1),ankle:average(2)});
 }
 if(restHands&&weight>.01){
  for(let i=0;i<2;i++){
   const side=i===0?'L':'R',sign=i===0?1:-1,leg=cache.legs[i];
   const arm=root.getObjectByName('Arm.'+side),fore=root.getObjectByName('Forearm.'+side),hand=root.getObjectByName('Hand.'+side);
   if(!arm||!fore||!hand)continue;
   const hip=leg[0].getWorldPosition(new V()),knee=leg[1].getWorldPosition(new V()),tangent=knee.clone().sub(hip).normalize();
   const normal=tangent.clone().cross(right).normalize();
   if(normal.y<0)normal.negate();
   // The exported palm faces inward along local signed X, not +Z.
   // Put the wrist behind the knee, leaving room for the 17 cm hand and the
   // thickness of the draped garment; fingers extend forward across the thigh.
   const target=hip.clone().lerp(knee,.43).addScaledVector(normal,.225*scale).addScaledVector(right,sign*.025*scale);
   const shoulder=arm.getWorldPosition(new V()),elbow=fore.getWorldPosition(new V()),wrist=hand.getWorldPosition(new V());
   const l1=shoulder.distanceTo(elbow),l2=elbow.distanceTo(wrist),dir=target.clone().sub(shoulder),raw=dir.length();
   if(raw<.04)continue;dir.divideScalar(raw);
   const d=Math.min(l1+l2-.012,Math.max(Math.abs(l1-l2)+.022,raw));
   const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
   const pole=new V(0,-1,0).addScaledVector(right,sign*.45);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<.001)continue;pole.normalize();
   const old=[arm.quaternion.clone(),fore.quaternion.clone(),hand.quaternion.clone()];
   aim(arm,fore,shoulder.clone().addScaledVector(dir,along).addScaledVector(pole,height));aim(fore,hand,shoulder.clone().addScaledVector(dir,d));
   const palmX=normal.clone().multiplyScalar(-sign),fingerY=tangent.clone(),thumbZ=palmX.clone().cross(fingerY).normalize();
   const palm=new T.Matrix4().makeBasis(palmX,fingerY,thumbZ);
   hand.quaternion.copy(hand.parent.getWorldQuaternion(new Q()).invert().multiply(new Q().setFromRotationMatrix(palm)));
   const solved=[arm.quaternion.clone(),fore.quaternion.clone(),hand.quaternion.clone()];
   for(let j=0;j<3;j++)[arm,fore,hand][j].quaternion.copy(old[j]).slerp(solved[j],weight);
   arm.updateWorldMatrix(true,true);
  }
 }
 return contacts;
};
window.motionCarryPitch=-1.43;
// Shared cradle anchor: head on the carrier's left, chest facing upward, not behind the neck.
window.motionCarryAnchor=(x,y,z,yaw,scale=1,t=0)=>{
 const side=-.78*scale,front=.43,up=1.015+.008*Math.sin(t*5);
 return {x:x+side*Math.cos(yaw)+front*Math.sin(yaw),y:y+up,z:z-side*Math.sin(yaw)+front*Math.cos(yaw),yaw:yaw-Math.PI/2,pitch:window.motionCarryPitch};
};
// Match both carrier wrists to the actual casualty skeleton. Arm lengths
// remain constant; elbow poles point down and out, so hands never reach
// over the shoulder or through the victim's chest.
window.motionCarrySupport=function(carrier,victim,yaw,amount=1){
 const T=window.THREE,V=T.Vector3,Q=T.Quaternion;
 const get=(root,name)=>root?.getObjectByName(name)||root?.getObjectByName(name.replace('.','_'));
 const body=get(victim,'Body'),head=get(victim,'Head'),knees=['L','R'].map(side=>get(victim,'Shin.'+side));
 if(!body||!head||knees.some(k=>!k)||!carrier)return [];
 carrier.updateWorldMatrix(true,false);victim.updateWorldMatrix(true,false);
 const origin=carrier.getWorldPosition(new V()),forward=new V(Math.sin(yaw),0,Math.cos(yaw)),right=new V(Math.cos(yaw),0,-Math.sin(yaw));
 const bodyPosition=body.getWorldPosition(new V());
 if(origin.distanceTo(bodyPosition)>2.3)return [];
 const scale=victim.getWorldScale(new V()).y||1;
 const targets=[
  bodyPosition.clone().lerp(head.getWorldPosition(new V()),.48).add(new V(0,-.135*scale,0)).addScaledVector(forward,-.018),
  knees[0].getWorldPosition(new V()).lerp(knees[1].getWorldPosition(new V()),.5).add(new V(0,-.115*scale,0)).addScaledVector(forward,-.018)
 ];
 function aim(bone,child,target){
  bone.parent.updateWorldMatrix(true,false);
  const desired=bone.parent.worldToLocal(target.clone()).sub(bone.position).normalize(),current=child.position.clone().applyQuaternion(bone.quaternion).normalize();
  if(desired.lengthSq()>.01&&current.lengthSq()>.01){bone.quaternion.premultiply(new Q().setFromUnitVectors(current,desired));bone.updateWorldMatrix(true,true)}
 }
 const result=[],weight=Math.max(0,Math.min(1,amount));
 for(let i=0;i<2;i++){
  const side=i===0?'L':'R',s=i===0?1:-1,[arm,fore,hand]=['Arm.','Forearm.','Hand.'].map(n=>get(carrier,n+side));
  if(!arm||!fore||!hand){result.push(null);continue}
  const start=arm.getWorldPosition(new V()),l1=fore.getWorldPosition(new V()).distanceTo(start),l2=hand.getWorldPosition(new V()).distanceTo(fore.getWorldPosition(new V()));
  const direction=targets[i].clone().sub(start),raw=direction.length();
  if(raw<.03){result.push(null);continue}
  direction.divideScalar(raw);const d=Math.min(l1+l2-.012,Math.max(Math.abs(l1-l2)+.022,raw)),wrist=start.clone().addScaledVector(direction,d);
  const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
  const pole=new V(0,-1,0).addScaledVector(right,s*.42);pole.addScaledVector(direction,-pole.dot(direction)).normalize();
  const elbow=start.clone().addScaledVector(direction,along).addScaledVector(pole,height);
  const old=[arm.quaternion.clone(),fore.quaternion.clone(),hand.quaternion.clone()];
  aim(arm,fore,elbow);aim(fore,hand,wrist);
  // Palm plane is horizontal under the casualty; fingers point away from
  // the carrier. This also prevents the upturned wrist in the old pose.
  const palm=new T.Matrix4().makeBasis(right.clone().negate(),forward,new V(0,1,0));
  hand.quaternion.copy(hand.parent.getWorldQuaternion(new Q()).invert().multiply(new Q().setFromRotationMatrix(palm)));
  const solved=[arm.quaternion.clone(),fore.quaternion.clone(),hand.quaternion.clone()];
  for(let j=0;j<3;j++)[arm,fore,hand][j].quaternion.copy(old[j]).slerp(solved[j],weight);
  arm.updateWorldMatrix(true,true);
  result.push({target:targets[i],wrist:hand.getWorldPosition(new V()),error:hand.getWorldPosition(new V()).distanceTo(targets[i])});
 }
 return result;
};
window.motionBlendPose=function(from,to,amount,pose,t){
 const a={},b={};window.motionPose(from,(n,x,y,z)=>a[n]=[x,y,z],t);window.motionPose(to,(n,x,y,z)=>b[n]=[x,y,z],t);
 for(const n of new Set([...Object.keys(a),...Object.keys(b)])){const p=a[n]||[0,0,0],q=b[n]||[0,0,0];pose(n,...p.map((v,i)=>v+(q[i]-v)*amount))}
};
window.motionPose=function(kind,pose,t){
 const wave=Math.sin(8*t),breath=Math.sin(2.3*t);
 if(kind==='wave'){pose('Head',-.08,-.14,-.07);pose('Body',.03,-.11,.04)}
 if(kind==='stretch'){pose('Head',-.22,0,0);pose('Body',-.14+.04*breath,0,.08*breath)}
 if(kind==='scarf')pose('Head',.15,.08*breath,0);
 if(kind==='salute')pose('Head',-.08,0,0);
 if(['lounge','splash','startle'].includes(kind)){
  const kick=kind==='splash',shock=kind==='startle',pop=shock?Math.max(0,Math.sin(5*t)):0;
  pose('Root',0,0,0);pose('Body',-.99+.02*breath+.76*pop,0,.025*breath);
  pose('Head',.28+.1*pop,.12*breath,.04*wave);
  for(const sign of [1,-1]){
   const k=sign>0?'.L':'.R',lift=kick?.5+.5*sign*wave:0;
   pose('Thigh'+k,1.69+.56*lift+.3*pop,0,sign*.085);
   pose('Shin'+k,-.22-.45*lift-.22*pop,0,0);
   pose('Foot'+k,-.37+.19*lift,0,0);
   pose('Arm'+k,.32+1.86*pop+.24*lift,0,sign*(.19+.68*pop));
   pose('Forearm'+k,.28+.4*pop,0,-sign*.19);
   pose('Hand'+k,0,0,sign*.3*pop);
  }
  return;
 }
 if(window.motionIsSeat(kind)){
  const [thigh,shin,foot,spread,fold]=seatProfiles[kind];
  const low=kind==='diwan',curb=kind==='curb'||kind==='curbHigh';
  pose('Root',0,0,0);
  pose('Body',(curb?.17:.09)+.012*breath,0,.009*breath);
  pose('Head',-.07,.08*Math.sin(.9*t),0);
  for(const side of [1,-1]){
   const key=side>0?'.L':'.R';
   // The feet fold under the knees instead of jutting over the sidewalk.
   pose('Thigh'+key,thigh+(low?side*.04:0),0,side*spread);
   pose('Shin'+key,shin+(low?side*.08:0),0,side*fold);
   pose('Foot'+key,foot,0,0);
   pose('Arm'+key,.31,side*.38,side*.06);
   pose('Forearm'+key,.68,-side*.24,-side*.25);
   pose('Hand'+key,-.12,0,side*.06);
  }
  return;
 }
 // A bent-elbow cradle at waist/chest height. The opposite character rests on
 // the left forearm at the back and the right forearm near the knees.
 if(kind==='carry'){
  pose('Body',.045,0,0);pose('Head',.06,0,0);
  for(const side of [1,-1]){
   const key=side>0?'.L':'.R';
   pose('Arm'+key,.62,side*.27,side*.14);
   pose('Forearm'+key,.81,-side*1.07,-side*.11);
   pose('Hand'+key,.12,0,side*.08);
  }
  return;
 }
 if(kind==='downed'){
  pose('Root',0,0,0);pose('Body',0,0,0);pose('Head',0,0,0);
  for(const side of [1,-1]){
   const key=side>0?'.L':'.R';
   pose('Thigh'+key,.05,0,side*.08);pose('Shin'+key,-.10,0,0);pose('Foot'+key,.05,0,0);
   pose('Arm'+key,.08,0,side*.20);pose('Forearm'+key,.19,0,0);pose('Hand'+key,0,0,0);
  }
  return;
 }
 if(kind==='carried'){
  pose('Root',0,0,0);pose('Body',.14,0,0);pose('Head',.20,-.12,.035);
  for(const side of [1,-1]){
   const key=side>0?'.L':'.R';
   pose('Thigh'+key,.48+(side>0?.025:-.025),0,side*.045);
   pose('Shin'+key,-1.02,0,0);pose('Foot'+key,.30,0,0);
   // Rest the forearms across the abdomen, rather than reaching upward.
   pose('Arm'+key,side>0?.07:.08,side*.30,side*.01);
   pose('Forearm'+key,side>0?1.84:1.52,side*(side>0?.28:.36),-side*.80);
   pose('Hand'+key,-.12,side*.08,-side*.06);
  }
  return;
 }
 if(kind==='yawn')pose('Head',-.32,0,.09);
 if(kind==='hug')pose('Body',.15,0,0);
 for(const side of ['L','R']){
  const s=side==='L'?1:-1;
  let arm,elbow,spread=.15;
  switch(kind){
   case 'wave':if(s>0)continue;arm=1.97;elbow=.98;spread=.68+.16*wave;pose('Hand.R',.08,0,.42*wave);break;
   case 'salute':if(s>0)continue;arm=1.18;elbow=1.84;spread=.36;break;
   case 'pockets':arm=-.26;elbow=.75;spread=.09;break;
   case 'scarf':arm=1.64+.12*wave;elbow=1.57;spread=.25;break;
   case 'stretch':arm=2.91;elbow=.16;spread=.42;break;
   case 'yawn':if(s>0)continue;arm=1.01;elbow=2.07;break;
   case 'shake':if(s>0)continue;arm=.74+.12*wave;elbow=.83;spread=-.25;break;
   case 'hug':arm=1.62+.19*s;elbow=1.08;spread=.53;break;

   default:return;
  }
  pose('Arm.'+side,arm,0,s*spread);
  pose('Forearm.'+side,elbow,0,-s*(kind==='hug'?.76:kind==='scarf'?.49:.2));
 }
};
window.createMotion=function(c){
 const {S,m,mp,msg,ex,player,rig,pose,reset}=c;
 let seat=null,request=null,action='',gesture='',left=0,idle=0,last=-1000,boost=0,slide=0,rest=0,effort=0,stumble=0,cool=0;
 const names={wave:'تلويح',salute:'تحية',pockets:'الجيوب',stretch:'تمدد',yawn:'تثاؤب',scarf:'الشماغ',shake:'مصافحة',hug:'عناق',carry:'حمل المصاب',seat:'جلوس قريب',floor:'جلسات أرضية',stop:'إنهاء'};
 let scarfWheel,pending=null,fun='',funTime=0,nextFun=0,hand='both';
 const guide=[
 'مع الشماغ أو الغترة اضغط زر الرأس لتغيير التنسيفة أو تعديل العقال. على كرسي الشاطئ اختر استرخاء ثم حركات مرحة.',
 'المشي • تتبع العين والرأس، تثبيت القدمين والتوازن مع الرياح تلقائية. اترك الاتجاه بعد الركض للتوقف.',
 'اضغط ركض مرتين أو Shift مرتين للاندفاع. اضغط انحناء أو C أثناء الركض للانزلاق.',
 'استمر بالركض للإرهاق، ثم توقف لالتقاط النفس. النزول السريع قد يسبب تعثراً، والهبوط القوي يفعّل التدحرج.',
 'واجه الحاجز واقفز للتخطي. عند الجدار أمسك القفز، حرّك يميناً ويساراً، واقفز للمقابل أو ارجع للإفلات.',
 'قرية السراب • شمال الصندوق جداران، غربهما ماسورة وسور وشرقهما ممر انزلاق. أمسك القفز قرب الماسورة أو جذع الشجرة وحرّك للأمام أو الخلف.',
 'للثوب والشماغ • اركض أو اصعد درجة لرفع الطرف، وانتظر لتعديل الغطاء أو للتمدد والتثاؤب.',
 'اقترب من كرسي أو مسند مجلس أو رصيف أو كبوت واضغط جلوس أو N. اضغط قيام للمغادرة. للحركات الأرضية اضغط مطولاً على الانحناء أو J، وحرّك للوقوف.',
 'للتفاعل اقترب من لاعب ضمن ٣ أمتار واختارا نفس الحركة. للحمل يلزم مصاب صحته ٥٠ أو أقل. إنهاء أو قفز للإفلات.'
 ];
 const btn=document.createElement('button'),panel=document.createElement('div');
 btn.id='motionWheel';btn.innerHTML=window.HudIcons?.svg('motion')||'✥';btn.title='الحركات · Y';btn.setAttribute('aria-label',btn.title);
 btn.style.cssText='position:fixed;right:calc(var(--pad-x,22px) + var(--step,77px));bottom:calc(var(--pad-y,28px) + var(--step,77px));z-index:10;border-radius:50%;width:44px;height:44px;color:#ffda88;background:#102337dd;border:1px solid #ffe7ab;font-size:24px;display:none';
 panel.dir='rtl';panel.style.cssText='position:fixed;inset:0;z-index:120;background:#061626cf;color:white;display:none;align-items:center;justify-content:center;touch-action:pan-y';
 const wheel=document.createElement('div'),help=document.createElement('div');
 wheel.style.cssText='position:relative;width:min(94vw,135vh,560px);height:min(92vh,430px);border-radius:50%;background:radial-gradient(ellipse,#162c3eaa 48%,#dbb96a55 49%,#0c2234aa 51%,#14273688 64%,transparent 65%)';
 help.style.cssText='width:min(83vw,570px);max-height:76vh;overflow:auto;touch-action:pan-y;line-height:1.7;padding:18px;background:#132738;border-radius:18px';
 panel.append(wheel,help);document.body.append(btn,panel);
 function show(open){
  if(!open&&guideNodes.length&&help.firstChild!==guideNodes[0])help.replaceChildren(...guideNodes);
  panel.style.display=open?'flex':'none';wheel.hidden=false;help.hidden=true;
  if(open)c.clear();
 }
 function button(label,fn){
  const b=document.createElement('button');b.textContent=label;b.onclick=fn;
  b.style.cssText='background:#142c42;border:1px solid #e2b768;color:#fff0ca;border-radius:16px;padding:6px;font:bold 12px system-ui;min-height:37px';
  return b;
 }
 help.append(button('العودة للعجلة',()=>show(true)));
 for(const line of guide){const p=document.createElement('p');p.textContent=line;help.append(p)}
 const guideNodes=Array.from(help.childNodes||[]);
 const items=Object.keys(names);
 items.forEach((key,i)=>{
  const b=button(names[key],()=>{show(false);select(key)}),a=i*Math.PI*2/items.length;
  if(key==='scarf'){scarfWheel=b;b.onclick=openScarf}
  b.dataset.motion=key;
  b.style.cssText+=';position:absolute;width:21%;transform:translate(-50%,-50%);left:'+(50+39*Math.sin(a))+'%;top:'+(50-41*Math.cos(a))+'%';
  wheel.append(b);
 });
 const info=button('دليل الحركات',()=>{wheel.hidden=true;help.hidden=false});
 info.style.cssText+=';position:absolute;left:32%;top:42%;width:36%;height:16%;background:#92611c';wheel.append(info);
 panel.oncontextmenu=e=>e.preventDefault();
 panel.onclick=e=>{if(e.target===panel||e.target===wheel)show(false)};
 for(const el of [panel,btn])el.onpointerdown=e=>e.stopPropagation();
 btn.onclick=()=>show(true);
 const sit=button('جلوس',toggleSeat);
 sit.id='sitNearby';sit.style.display='none';
 sit.onpointerdown=e=>e.stopPropagation();
 window.addContextAction?.(sit);
 const context=(id,label,fn)=>{
  const b=button(label,fn);b.id=id;b.style.display='none';b.onpointerdown=e=>e.stopPropagation();
  window.addContextAction?.(b);return b;
 };
 const scarfButton=context('adjustScarf','الشماغ',openScarf);
 const joke=context('beachFun','حركات مرحة',()=>{
  if(!seat?.beach||rising)return;
  fun=nextFun++%2?'startle':'splash';funTime=2.6;
  msg(fun==='splash'?'سباحة على الناشف!':'فزّة من النوم!');
 });
 function openScarf(){
  if(!c.covered()||!c.ready())return;
  show(true);wheel.hidden=true;help.hidden=false;
  const look=c.look(),white=look.headwear==='ghutra';
  const grid=document.createElement('div');
  grid.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:7px';
  function choice(title,side,patch){
   const b=button(title,()=>{
    show(false);
    if(!c.covered()||!c.ready())return;
    select('scarf');
    if(gesture!=='scarf')return;
    hand=side;left=2.8;
    if(patch){
     const job=pending={patch,look};
     c.prepareScarf(patch.drape||look.drape).then(ok=>{
      if(job!==pending)return;
      if(!ok){pending=null;msg('تعذّر تحميل التنسيفة');return}
      job.loaded=true;
     });
    }
   });
   grid.append(b);return b;
  }
  for(const [id,[label]] of Object.entries(window.FrontierWardrobe.catalog.drape)){
   const b=choice(label,'both',{drape:id});
   if(id===look.drape){b.textContent='✓ '+label;b.style.background='#785522'}
  }
  choice(white?'شماغ أحمر':'غترة بيضاء','both',{headwear:white?'shemagh':'ghutra'});
  choice('طرف اليمين','R');choice('ضبط العقال','both');choice('طرف اليسار','L');
  help.replaceChildren(grid,button('إغلاق',()=>show(false)));
 }
 function handPose(){
  if(gesture!=='scarf'||!c.covered())return null;
  return {hand,phase:Math.max(0,1-left/2.8)};
 }
 let probe=0,origin=null,blend=0,poseTime=0,rising=false;
 function toggleSeat(){
  if(!seat)return select('seat');
  rising=true;gesture='';left=0;
 }
 function sitUI(){
  if(seat){sit.style.display='flex';if(sit.textContent!=='قيام')sit.textContent='قيام';return}
  if(!S.grounded||ex.special||m.wet||request){sit.style.display='none';probe=0;return}
  const now=performance.now();if(now<probe)return;
  probe=now+170;
  const near=c.seat();
  sit.style.display=near?'flex':'none';
  if(near)sit.textContent=near.beach?'استرخاء · الشاطئ':'جلوس · '+(near.label||'كرسي الشاطئ');
 }
 function cancel(){
  if(action==='slide')rig.position.set(0,0,0);
  if(seat&&origin){
   Object.assign(S,origin);player.position.set(S.x,S.y,S.z);player.rotation.set(0,S.fa,0);
   rig.position.set(0,0,0);rig.rotation.x=0;origin=null;probe=blend=0;rising=false;
  }else if(action==='carried'||(request?.accepted&&request.k==='carry'&&!request.lead)){rig.position.set(0,0,0);rig.rotation.x=0;S.y=c.ground(S.x,S.z);S.grounded=true}
  funTime=0;pending=null;request=seat=null;gesture=action='';left=slide=boost=0;
 }
 function select(k){
  pending=null;hand='both';
  if((seat||ex.resting)&&['wave','salute','stretch','yawn','scarf'].includes(k)){
   if(k==='scarf'&&!c.covered())return msg('ارتدِ الشماغ أو الغترة أولاً');
   gesture=k;left=2.8;return;
  }
  if(ex.resting&&k==='floor'){ex.rest();return}
  if(ex.resting)ex.stand();
  cancel();
  if(k==='stop')return;
  if(!c.ready()||!S.grounded||m.wet)return msg('قف على اليابسة أولاً');
  if(k==='floor')return ex.rest();
  if(ex.special)return msg('قف أولاً');
  idle=poseTime=0;
  if(k==='seat'){
   seat=c.seat();
   if(seat)seat.kind=window.motionSeatKind(seat,c.ground);
   if(!seat)return msg('اقترب من كرسي أو مجلس أو رصيف أو كبوت متوقف');
   origin={x:S.x,y:S.y,z:S.z,fa:S.fa,face:S.face};
   c.clear();reset();return;
  }
  if(['shake','hug','carry'].includes(k)){
   let limit=3;
   for(const [id,p] of mp.targets()){
    const q=p.target;if(!q||q.ride||q.vehicle||!q.hp||q.swim!=null)continue;
    const d=Math.hypot(S.x-q.x,S.y-q.y,S.z-q.z);
    const reply=q.partner===mp.id&&q.invite===k;
    if(d<limit||reply&&d<3){
     if(k==='carry'&&Math.min(q.hp,c.hp())>50)continue;
     request={id,k,until:performance.now()+10000};limit=d;if(reply)break;
    }
   }
   return msg(request?'بانتظار اختيار اللاعب نفس الحركة':k==='carry'?'اقترب من مصاب صحته ٥٠ أو أقل':'اقترب من لاعب آخر');
  }
  if(k==='scarf'&&!c.covered())return msg('ارتدِ الشماغ أو الغترة أولاً');
  gesture=k;left=k==='pockets'?12:2.6;
 }
 let notice='';
 function social(){
  const now=performance.now();
  let incoming='';
  for(const [,p] of mp.targets()){
   const q=p.target;
   if(q?.partner===mp.id&&['shake','hug','carry'].includes(q.invite)&&Math.hypot(q.x-S.x,q.z-S.z)<3){
    incoming=q.invite;break;
   }
  }
  if(incoming&&incoming!==notice)msg('طلب '+names[incoming]+' · اخترها من العجلة للموافقة');
  notice=incoming;
  if(!request)return;
  const p=new Map(mp.targets()).get(request.id),q=p?.target;
  if(!q||q.vehicle||q.ride||!q.hp||now-p.last>1500||now>request.until||Math.hypot(S.x-q.x,S.y-q.y,S.z-q.z)>3.2){cancel();return}
  if(q.partner!==mp.id||q.invite!==request.k){if(request.accepted)cancel();return}
  if(!request.accepted){
   request.accepted=true;request.until=now+(request.k==='carry'?60000:2700);
   request.lead=request.k==='carry'&&q.hp!==c.hp()?c.hp()>q.hp:mp.id<request.id;
   request.angle=Math.atan2(q.x-S.x,q.z-S.z);reset();
  }
  const lead=request.lead;
  action=request.k==='carry'?(lead?'carry':'carried'):request.k;
  if(action==='carry')return;
  const d=action==='hug'?.47:action==='shake'?.93:0;
  if(!lead){
   if(action==='carried'){
    const a=window.motionCarryAnchor(q.x,q.y,q.z,q.yaw,1,now/1000);
    S.x=a.x;S.y=a.y;S.z=a.z;S.fa=S.face=a.yaw;
   }else{
    S.x=q.x+d*Math.sin(q.yaw);S.z=q.z+d*Math.cos(q.yaw);
    S.y=c.ground(S.x,S.z);
   }
  }
  if(action!=='carried')S.fa=S.face=lead?request.angle:q.yaw+Math.PI;
  return true;
 }
 function before(dt,f,r){
  if(seat||action==='carried'||action==='slide'){rig.position.set(0,0,0);rig.rotation.x=0}
  action='';boost=Math.max(0,boost-dt);slide=Math.max(0,slide-dt);
  left=Math.max(0,left-dt);if(!left)gesture='';
  funTime=Math.max(0,funTime-dt);
  if(pending){
   if(gesture!=='scarf'||!c.ready()||pending.look!==c.look())pending=null;
   else if(left<1.7){
    if(!pending.loaded)left=1.7;
    else{const {patch}=pending;pending=null;c.changeScarf(patch)}
   }
  }
  if(ex.resting&&c.ready()&&!m.wet&&!seat)return false;
  if(!c.ready()||m.wet||ex.special){cancel();idle=0;return false}
  if(!S.grounded){cancel();idle=0;return false}
  if(rising){
   poseTime=Math.max(0,poseTime-dt*1.25);
   if(!poseTime){cancel();return false}
  }else poseTime=seat?Math.min(.45,poseTime+dt):poseTime+dt;
  if(seat&&(Math.hypot(f,r)>.16||seat.anchor&&!seat.anchor.parent))cancel();
  if(seat){
   if(seat.vehicle&&(!c.parked(seat.vehicle)||Math.hypot(seat.vehicle.x-seat.x,seat.vehicle.z-seat.z)>3)){cancel();return false}
   action=seat.beach?(funTime>0?fun:"lounge"):seat.kind||window.motionSeatKind(seat,c.ground);
   const u=Math.min(1,poseTime/.45);
   blend=u*u*(3-2*u);
   const yaw=seat.angle-origin.fa;
   S.fa=S.face=origin.fa+Math.atan2(Math.sin(yaw),Math.cos(yaw))*blend;
   for(const k of ['x','y','z'])S[k]=origin[k]+(seat[k]-origin[k])*blend;
  }
  if(seat||social()){
   player.position.set(S.x,S.y,S.z);player.rotation.set(0,S.fa,0);return true;
  }
  if(slide>0)action='slide';
  const run=m.speed>6&&S.grounded;
  effort=Math.max(0,effort+dt*(run?1:-.65));
  if(effort>=10){rest=3.4;effort=0;boost=0;msg('خذ نفساً')}
  rest=Math.max(0,rest-dt);cool-=dt;stumble=Math.max(0,stumble-dt);
  if(run&&m.grade<-.25&&cool<=0){stumble=.38;cool=3}
  idle=m.speed<.15?idle+dt:0;
  if(idle>9&&!request&&!gesture&&!window.arsenal?.equipped){selectIdle();idle=poseTime=0}

  return false;
 }
 let count=0;
 function selectIdle(){hand='both';gesture=[c.covered()?'scarf':'pockets','stretch','yawn'][count++%3];left=2.5}
 function after(t){
  if(!c.ready()||m.wet)return;
  const upper=()=>{
   if(gesture)window.motionPose(gesture,(name,x,y,z)=>pose(name,x,y,z,Math.min(1,(2.8-left)*5,left*5)),t);
  };
  if(ex.resting){upper();return}
  if(ex.special)return;
  if(seat){
   c.seatModel?.();
   rig.position.y=window.motionSeatOffset(action)*blend;
   if(seat.beach){
    rig.userData.seatCloth=null;
    const play=Math.max(0,Math.min(1,funTime*4,(2.6-funTime)*4));
    window.motionPose('lounge',(name,x,y,z)=>pose(name,x,y,z,blend),t);
    if(play)window.motionPose(fun,(name,x,y,z)=>pose(name,x,y,z,blend*play),t);
   }else{
    window.motionPose(action,(name,x,y,z)=>pose(name,x*blend,y*blend,z*blend),t);
    window.motionPlantFeet(rig,c.ground,action,blend,t);
   }
   upper();
   return;
  }
  if(action==='carried'){rig.rotation.x=window.motionCarryPitch;rig.position.set(0,0,0)}
  if(action==='slide'){
   rig.position.y=-.63;pose('Body',-.47,0,0);
   for(const s of ['L','R']){pose('Thigh.'+s,s==='L'?1.52:2,0,0);pose('Shin.'+s,s==='L'?-.14:-1,0,0)}
   return;
  }
  if(!action&&S.grounded&&(gesture||!window.arsenal?.armed)){
   action=gesture;
   const fatigue=rest>0?.47+.075*Math.sin(t*6):0,trip=.42*Math.sin(Math.PI*stumble/.38);
   const wind=Math.max(0,c.wind()-.62)*Math.min(1,m.speed/2);
   if(fatigue||trip||wind)pose('Body',fatigue+trip+.3*wind,0,.12*wind*Math.sin(t*4),.85);
   if(trip)for(const s of ['L','R'])pose('Arm.'+s,.42,0,(s==='L'?1:-1)*.94);
   if(c.robe()&&(m.speed>5||m.grade>.07))pose('Arm.R',.26,0,.16);
  }
  const weight=gesture===action?Math.min(1,poseTime*5,left*5):1;
  if(action)window.motionPose(action,(name,x,y,z)=>pose(name,x,y,z,weight),t);
  if(action==='carry'&&request?.accepted&&request.lead){
   const peer=new Map(mp.targets()).get(request.id);
   if(peer?.target?.gesture==='carried'&&peer.root)window.motionCarrySupport(rig,peer.root,S.fa,1);
  }
 }
 return {before,after,cancel,select,show,toggleSeat,handPose,
  get sitting(){return !!seat},get seatBlend(){return seat?blend:0},get carried(){return action==='carried'},get posing(){return !!(seat||action||gesture||slide||request?.accepted)},
  packet:()=>({scarfPose:handPose(),gesture:action,upper:seat?gesture:'',invite:request?.k||'',partner:request?.id||''}),
  ui(){const ok=c.ready(),covered=ok&&c.covered();
   scarfWheel.hidden=!covered;
   scarfButton.style.display=covered&&!request&&!m.wet&&!slide&&(!ex.special||ex.resting)?'flex':'none';
   const title=c.look?.()?.headwear==='ghutra'?'الغترة':'الشماغ';
   if(scarfButton.textContent!==title)scarfButton.textContent=title;
   joke.style.display=ok&&seat?.beach&&!rising?'flex':'none';
   btn.style.display=ok?'block':'none';if(ok)sitUI();else{sit.style.display='none';show(false);cancel()}},
  sprint(touch=false){const t=performance.now();if(t-last<330&&rest<=0){boost=.85;if(touch)S.run=true;last=-1000;return true}last=t},
  slide(){if(m.speed<4||m.wet||slide)return false;slide=.76;boost=0;return true},
  jump(){if(seat||request||slide){cancel();return true}return false},
  get sliding(){return slide>0},get factor(){return action==='carry'?.42:rest>0?.36:stumble?.64:boost?1.42:1}};
};
