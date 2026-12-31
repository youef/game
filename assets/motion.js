// Pose vocabulary shared by the local rig and multiplayer replicas.
window.motionPose=function(kind,pose,t){
 const wave=Math.sin(8*t);
 if(kind==='yawn')pose('Head',-.32,0,.09);
 if(kind==='hug'||kind==='carry')pose('Body',.15,0,0);
 for(const side of ['L','R']){
  const s=side==='L'?1:-1;
  let arm,elbow,spread=.15;
  switch(kind){
   case 'wave':if(s>0)continue;arm=1.87;elbow=.94;spread=.58+.33*wave;break;
   case 'salute':if(s>0)continue;arm=1.18;elbow=1.84;spread=.36;break;
   case 'pockets':arm=-.26;elbow=.75;spread=.09;break;
   case 'scarf':arm=1.64+.12*wave;elbow=1.57;spread=.25;break;
   case 'stretch':arm=2.91;elbow=.16;spread=.42;break;
   case 'yawn':if(s>0)continue;arm=1.01;elbow=2.07;break;
   case 'shake':if(s>0)continue;arm=.74+.12*wave;elbow=.83;spread=-.25;break;
   case 'hug':arm=1.62+.19*s;elbow=1.08;spread=.53;break;
   case 'carry':arm=1.35;elbow=1.35;spread=.44;break;
   case 'carried':arm=.26;elbow=.34;pose('Shin.'+side,-1,0,0);break;
   case 'seat':arm=.44;elbow=.83;pose('Thigh.'+side,1.53,0,0);pose('Shin.'+side,-1.5,0,0);break;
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
 const guide=[
 'المشي • تتبع العين والرأس، تثبيت القدمين والتوازن مع الرياح تلقائية. اترك الاتجاه بعد الركض للتوقف.',
 'اضغط ركض مرتين أو Shift مرتين للاندفاع. اضغط انحناء أو C أثناء الركض للانزلاق.',
 'استمر بالركض للإرهاق، ثم توقف لالتقاط النفس. النزول السريع قد يسبب تعثراً، والهبوط القوي يفعّل التدحرج.',
 'واجه الحاجز واقفز للتخطي. عند الجدار أمسك القفز، حرّك يميناً ويساراً، واقفز للمقابل أو ارجع للإفلات.',
 'قرية السراب • شمال الصندوق جداران، غربهما ماسورة وسور وشرقهما ممر انزلاق. أمسك القفز قرب الماسورة أو جذع الشجرة وحرّك للأمام أو الخلف.',
 'للثوب والشماغ • اركض أو اصعد درجة لرفع الطرف، وانتظر لتعديل الغطاء أو للتمدد والتثاؤب.',
 'اختر جلوس قريب بجانب حافة رصيف أو كرسي شاطئ أو مقدمة سيارة متوقفة. للحركات الأرضية اضغط مطولاً على الانحناء أو J، وحرّك للوقوف.',
 'للتفاعل اقترب من لاعب ضمن ٣ أمتار واختارا نفس الحركة. للحمل يلزم مصاب صحته ٥٠ أو أقل. إنهاء أو قفز للإفلات.'
 ];
 const btn=document.createElement('button'),panel=document.createElement('div');
 btn.id='motionWheel';btn.textContent='✥';btn.title='الحركات · Y';btn.setAttribute('aria-label',btn.title);
 btn.style.cssText='position:fixed;right:calc(var(--pad-x,22px) + var(--step,77px));bottom:calc(var(--pad-y,28px) + var(--step,77px));z-index:10;border-radius:50%;width:44px;height:44px;color:#ffda88;background:#102337dd;border:1px solid #ffe7ab;font-size:24px;display:none';
 panel.dir='rtl';panel.style.cssText='position:fixed;inset:0;z-index:120;background:#061626cf;color:white;display:none;align-items:center;justify-content:center;touch-action:none';
 const wheel=document.createElement('div'),help=document.createElement('div');
 wheel.style.cssText='position:relative;width:min(93vh,95vw,420px);aspect-ratio:1';
 help.style.cssText='width:min(83vw,570px);max-height:76vh;overflow:auto;touch-action:pan-y;line-height:1.7;padding:18px;background:#132738;border-radius:18px';
 panel.append(wheel,help);document.body.append(btn,panel);
 function show(open){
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
 const items=Object.keys(names);
 items.forEach((key,i)=>{
  const b=button(names[key],()=>{show(false);select(key)}),a=i*Math.PI*2/items.length;
  b.style.cssText+=';position:absolute;width:24%;transform:translate(-50%,-50%);left:'+(50+38*Math.sin(a))+'%;top:'+(50-41*Math.cos(a))+'%';
  wheel.append(b);
 });
 const info=button('دليل الحركات',()=>{wheel.hidden=true;help.hidden=false});
 info.style.cssText+=';position:absolute;left:32%;top:42%;width:36%;height:16%;background:#92611c';wheel.append(info);
 panel.oncontextmenu=e=>e.preventDefault();
 panel.onclick=e=>{if(e.target===panel||e.target===wheel)show(false)};
 for(const el of [panel,btn])el.onpointerdown=e=>e.stopPropagation();
 btn.onclick=()=>show(true);
 function cancel(){
  if(action==='slide')rig.position.set(0,0,0);
  if(seat||action==='carried'||(request?.accepted&&request.k==='carry'&&!request.lead)){rig.position.set(0,0,0);rig.rotation.x=0;S.y=c.ground(S.x,S.z);S.grounded=true}
  request=seat=null;gesture=action='';left=slide=boost=0;
 }
 function select(k){
  cancel();
  if(k==='stop')return;
  if(!c.ready()||!S.grounded||m.wet)return msg('قف على اليابسة أولاً');
  if(k==='floor')return ex.rest();
  if(ex.special)return msg('قف أولاً');
  if(k==='seat'){
   seat=c.seat();
   if(!seat)return msg('اقترب من رصيف أو كرسي شاطئ أو كبوت متوقف');
   reset();return;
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
   S.x=q.x+d*Math.sin(q.yaw);S.z=q.z+d*Math.cos(q.yaw);
   S.y=action==='carried'?q.y+1.44:c.ground(S.x,S.z);
  }
  S.fa=S.face=lead?request.angle:q.yaw+(d?Math.PI:Math.PI/2);
  return true;
 }
 function before(dt,f,r){
  if(action==='seat'||action==='carried'||action==='slide'){rig.position.set(0,0,0);rig.rotation.x=0}
  action='';boost=Math.max(0,boost-dt);slide=Math.max(0,slide-dt);
  if(!c.ready()||m.wet||ex.special){cancel();idle=0;return false}
  if(!S.grounded){cancel();idle=0;return false}
  if(Math.hypot(f,r)>.16&&seat)cancel();
  if(seat){
   if(seat.vehicle&&(!c.parked(seat.vehicle)||Math.hypot(seat.vehicle.x-seat.x,seat.vehicle.z-seat.z)>3)){cancel();return false}
   action='seat';Object.assign(S,{x:seat.x,z:seat.z,y:seat.y,fa:seat.angle,face:seat.angle});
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
  if(idle>9){selectIdle();idle=0}
  left-=dt;if(left<=0)gesture='';
  return false;
 }
 let count=0;
 function selectIdle(){gesture=[c.covered()?'scarf':'pockets','stretch','yawn'][count++%3];left=2.5}
 function after(t){
  if(!c.ready()||ex.special||m.wet)return;
  if(action==='seat')rig.position.y=-.87;
  if(action==='carried'){rig.rotation.x=1.54;rig.position.z=-.84}
  if(action==='slide'){
   rig.position.y=-.63;pose('Body',-.47,0,0);
   for(const s of ['L','R']){pose('Thigh.'+s,s==='L'?1.52:2,0,0);pose('Shin.'+s,s==='L'?-.14:-1,0,0)}
   return;
  }
  if(!action&&S.grounded&&!window.arsenal?.armed){
   action=gesture;
   const fatigue=rest>0?.47+.075*Math.sin(t*6):0,trip=.42*Math.sin(Math.PI*stumble/.38);
   const wind=Math.max(0,c.wind()-.62)*Math.min(1,m.speed/2);
   if(fatigue||trip||wind)pose('Body',fatigue+trip+.3*wind,0,.12*wind*Math.sin(t*4),.85);
   if(trip)for(const s of ['L','R'])pose('Arm.'+s,.42,0,(s==='L'?1:-1)*.94);
   if(c.robe()&&(m.speed>5||m.grade>.07))pose('Arm.R',.26,0,.16);
  }
  window.motionPose(action,pose,t);
 }
 return {before,after,cancel,select,show,packet:()=>({gesture:action,invite:request?.k||'',partner:request?.id||''}),
  ui(){const ok=c.ready();btn.style.display=ok?'block':'none';if(!ok){show(false);cancel()}},
  sprint(touch=false){const t=performance.now();if(t-last<330&&rest<=0){boost=.85;if(touch)S.run=true;last=-1000;return true}last=t},
  slide(){if(m.speed<4||m.wet||slide)return false;slide=.76;boost=0;return true},
  jump(){if(seat||request||slide){cancel();return true}return false},
  get sliding(){return slide>0},get factor(){return action==='carry'?.42:rest>0?.36:stumble?.64:boost?1.42:1}};
};
