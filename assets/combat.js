// Damage is evaluated locally. Only movement and swing intent travel over the room channel.
window.createCombat=function({S,allowed,safe,die,network,clearLine,pose,mitigate=n=>n,vehicleAllowed=()=>false}){
 const bar=document.getElementById('vitals'),fill=document.getElementById('lifeFill'),number=document.getElementById('lifeValue'),hit=document.getElementById('strike'),flash=document.getElementById('hurtFx'),notice=document.getElementById('hitNote');
 let hp=100,guard=0,lastHit=-Infinity,swing=-Infinity,seq=0,spent=true,recoil=0,noticeEnd=0;
 const contacts=new WeakSet();
 const now=()=>performance.now();
 function draw(){
  fill.style.width=hp+'%';number.textContent=hp+' / 100';bar.setAttribute('aria-valuenow',String(hp));
  bar.dataset.level=hp<=25?'critical':hp<=50?'low':'ok';
 }
 function note(text){notice.textContent=text;noticeEnd=now()+1100}
 function vulnerable(){return hp>0&&allowed()&&!safe()&&now()>=guard}
 function damage(amount,reason,vehicle=false){
  const t=now();if(!(vehicle?hp>0&&vehicleAllowed()&&!safe()&&t>=guard:vulnerable())||t-lastHit<350||!Number.isFinite(amount)||amount<=0)return false;
  lastHit=t;const loss=Math.min(hp,mitigate(Math.round(amount)));hp-=loss;draw();note(reason+'  −'+loss);
  flash.style.opacity='1';recoil=1;window.FrontierGameSound?.event('hit',{strength:Math.min(1.3,.6+loss/40)});
  if(!hp)die();
  return true;
 }
 function heal(n){
  if(S.dead||hp<=0||!Number.isFinite(n)||n<=0)return 0;
  const gain=Math.min(100-hp,Math.floor(n));hp+=gain;draw();return gain;
 }
 function down(){hp=0;draw();spent=true;swing=-Infinity;flash.style.opacity='0';notice.textContent='';recoil=0}
 function revive(){hp=100;guard=now()+5000;lastHit=-Infinity;draw();note('تعافيت · حماية مؤقتة')}
 function car(key,x,y,z,yaw,speed,big){
  const dx=S.x-x,dz=S.z-z,c=Math.cos(yaw),s=Math.sin(yaw);
  const across=Math.abs(dx*c-dz*s),along=Math.abs(dx*s+dz*c);
  const length=big?3.85:3.23,width=big?1.86:1.66;
  if(along>length+.8||across>width+.7||Math.abs(S.y-y)>2.1){contacts.delete(key);return}
  if(along>length||across>width||S.y-y>1.55||contacts.has(key)||speed<2.4||!Number.isFinite(speed))return;
  contacts.add(key);damage(Math.min(100,Math.round(speed*4.4)),'صدمة سيارة');
 }
 function attack(){
  if(window.encounters?.carrying||!allowed()||safe()||!S.grounded||now()-swing<640||hp<=0)return;
  swing=now();spent=false;seq++;window.FrontierGameSound?.event('action',{strength:.65});
  window.frontierSurvival?.swingTool?.();
 }
 hit.onpointerdown=e=>{e.preventDefault();e.stopPropagation();attack()};
 hit.onclick=e=>{if(e.detail===0)attack()};
 addEventListener('keydown',e=>{if(e.code==='KeyQ'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName))attack()});
 function reach(a,b,range){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  return Math.abs(b.y-a.y)<1.35&&d<=range&&(d<.28||dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw)>d*.28)&&clearLine(a,b);
 }
 function tick(dt){
  const t=now(),age=t-swing,can=allowed()&&!safe()&&hp>0;
  hit.hidden=!can||!!window.encounters?.carrying;hit.classList.toggle('cooling',age<640);
  if(t>noticeEnd)notice.textContent='';
  if(recoil>0){recoil=Math.max(0,recoil-dt*2.3);flash.style.opacity=String(recoil)}
  if(!can){spent=true;return}
  if(!spent&&age>=155){
   spent=true;
   if(age<450&&!window.encounters?.punch()&&!network().punch(seq))note('لا يوجد شخص أمامك في المدى');
  }
  if(age<510&&!window.frontierSurvival?.carrying)window.heroStrike(pose,age,seq);
  if(recoil>0)pose('Body',-.23*recoil,0,.1*recoil);
 }
 draw();
 return {tick,heal,down,revive,car,reach,attack,damage,vehicleImpact:amount=>damage(amount,'اصطدام بالمركبة',true),vulnerable,get hp(){return hp}};
};
window.heroStrike=function(pose,age,seq){
 if(age<0||age>=510)return;
 const side=seq%2?'R':'L',sign=side==='L'?1:-1;
 // Wind up, extend at the damage frame, then return to guard.
 const smooth=n=>{const u=Math.max(0,Math.min(1,n));return u*u*(3-2*u)};
 const guard=smooth(age/85)*(1-smooth((age-285)/225));
 const drive=smooth((age-45)/110)*(1-smooth((age-165)/195));
 const wind=smooth(age/55)*(1-smooth((age-55)/90));
 const turn=sign*(.13*wind-.39*drive);
 const other=side==='R'?'L':'R';
 pose('Root',0,turn*.30,0,guard);
 pose('Body',.08+.13*drive,turn,sign*.045*drive,guard);
 pose('Head',-.07-.09*drive,-turn*.65,0,guard);
 pose('Arm.'+side,.29-.24*wind+1.21*drive,0,-sign*(.14+.11*drive),guard);
 pose('Forearm.'+side,1.29+.26*wind-1.17*drive,0,-sign*.08,guard);
 pose('Hand.'+side,-.06,sign*.13*drive,0,guard);
 pose('Arm.'+other,.38-.16*drive,0,sign*.18,guard);
 pose('Forearm.'+other,1.35+.25*drive,0,sign*.22,guard);
};
