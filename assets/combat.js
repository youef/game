// Damage is evaluated locally. Only movement and swing intent travel over the room channel.
window.createCombat=function({S,allowed,safe,die,network,clearLine,pose,mitigate=n=>n}){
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
 function damage(amount,reason){
  const t=now();if(!vulnerable()||t-lastHit<350||!Number.isFinite(amount)||amount<=0)return false;
  lastHit=t;const loss=Math.min(hp,mitigate(Math.round(amount)));hp-=loss;draw();note(reason+'  −'+loss);
  flash.style.opacity='1';recoil=1;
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
  if(!allowed()||safe()||!S.grounded||now()-swing<640||hp<=0)return;
  swing=now();spent=false;seq++;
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
  hit.hidden=!can;hit.classList.toggle('cooling',age<640);
  if(t>noticeEnd)notice.textContent='';
  if(recoil>0){recoil=Math.max(0,recoil-dt*2.3);flash.style.opacity=String(recoil)}
  if(!can){spent=true;return}
  if(!spent&&age>=155){
   spent=true;
   if(age<450&&!network().punch(seq))note('لا يوجد لاعب أمامك في المدى');
  }
  if(age<510)window.heroStrike(pose,age,seq);
  if(recoil>0)pose('Body',-.23*recoil,0,.1*recoil);
 }
 draw();
 return {tick,heal,down,revive,car,reach,attack,damage,vulnerable,get hp(){return hp}};
};
window.heroStrike=function(pose,age,seq){
 if(age<0||age>=510)return;
 const side=seq%2?'R':'L',sign=side==='L'?1:-1;
 const f=age<175?age/175:1-(age-175)/335;
 const k=f*f*(3-2*f);
 pose('Body',.10*k,-sign*.31*k,0);
 pose('Arm.'+side,1.44*k,0,-sign*.24);
 pose('Forearm.'+side,.14+.65*Math.sin(k*Math.PI),0,0);
 pose('Hand.'+side,-.08*k,0,0);
 pose('Forearm.'+(side==='R'?'L':'R'),.24+.86*k,0,0);
};
