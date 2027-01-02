(function(G){
 'use strict';
 const modes=['chase','bridge','side','engine','orbit','high'];
 const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 function create({exit,msg,ship,blocked}){
  const ui=document.createElement('section');
  ui.id='marineControls';ui.hidden=true;ui.dir='rtl';
  ui.innerHTML='<div class="dial" dir="ltr"><strong>0</strong><small>km/h</small><span></span><i></i></div><div class="switches"></div><div class="pedals"></div>';
  document.body.appendChild(ui);
  const dial=ui.firstChild,buttons={},held=new Map();
  const speed=dial.querySelector("strong"),rpm=dial.querySelector("span"),fuel=dial.querySelector("i");
  let b=null,cam,transfer,previous=0,elapsed=0,hand=0;
  function key(id,icon,ar,en,action){
   const node=buttons[id]=document.createElement('button');
   node.type='button';node.id='marine-'+id;
   node.title=document.documentElement.lang==='en'?en:ar;
   node.setAttribute('aria-label',node.title);
   node.innerHTML=G.HudIcons.svg(icon);
   ui.querySelector(action?'.switches':'.pedals').append(node);
   node.onpointerdown=e=>{
    e.stopPropagation();
    if(!action&&b&&!blocked()&&!transfer){
     e.preventDefault();node.setPointerCapture(e.pointerId);held.set(e.pointerId,id);ship.stopRoute(b);
    }
   };
   node.onlostpointercapture=node.onpointerup=node.onpointercancel=e=>held.delete(e.pointerId);
   if(action)node.onclick=()=>{
    if(!b||blocked()||transfer||node.hidden)return;
    b.click=(b.click||0)+1;action();
   };
  }
  key('exit','exit','النزول E','Leave E',()=>exit(false));
  key('camera','camera','تغيير المنظور V','Camera V',()=>{b.cameraMode=modes[(modes.indexOf(b.cameraMode)+1)%modes.length]});
  key('engine','key','تشغيل أو إطفاء المحرك I','Ignition I',()=>{
   ship.stopRoute(b);b.run=!b.run&&b.fuel>0;
   if(!b.run)held.clear();
  });
  key('light','bolt','كشاف المقدمة L','Searchlight L',()=>{b.search=!b.search});
  key('route','compass','الملاحة التلقائية','Auto route',()=>{
   held.clear();
   if(b.assist&&!b.assist.done)ship.stopRoute(b);
   else if(!b.fuel)msg('نفد الوقود');
   else if(ship.beginRoute(b)){b.run=true;msg('المسار التلقائي إلى '+ship.DOCKS[b.assist.target].name)}
  });
  key('forward','arrow-up','تسارع W','Throttle W');
  key('reverse','arrow-down','فرملة ثم رجوع S','Brake / reverse S');
  key('deck','walk','ترك المقود والمشي على السطح','Walk on deck',()=>{
   clear();ship.stopRoute(b);b.roam=true;b.cameraMode='chase';b.walk={x:0,z:-.38,yaw:0,phase:0};
   G.MarineHands.reset(b);refresh();
  });
  key('use','steering-wheel','تفاعل مع أقرب تجهيز','Use nearby fixture',()=>{
   const w=b.walk;
   if(w.seated){w.seated=false;w.z=-2.03}
   else if(w.z<-1.72){w.seated=true;w.z=-2.59;w.x=Math.round(w.x/.66)*.66;w.yaw=0}
   else if(w.z<.04){b.roam=false;b.open=false;b.reach=0;clear()}
   else b.open=!b.open;
   refresh();
  });
  function refresh(){
   buttons.use.hidden=!b.roam;
   for(const k of ['deck','forward','reverse','engine','route'])buttons[k].hidden=b.roam||k==='route'&&!b.routeCapable;
   if(!b.roam)return;
   const w=b.walk,icon=w.seated?'walk':w.z<-1.72?'armchair':w.z<.04?'steering-wheel':'box';
   if(buttons.use.dataset.icon!==icon){
    buttons.use.dataset.icon=icon;buttons.use.innerHTML=G.HudIcons.svg(icon);
    buttons.use.title={walk:'وقوف',armchair:'جلوس',box:'فتح أو إغلاق الخزانة','steering-wheel':'تولّي القيادة'}[icon];
    buttons.use.setAttribute('aria-label',buttons.use.title);
   }
   buttons.use.hidden=w.z>1.1;
  }
  function walk(dt,f,r){
   const w=b.walk;
   if(!w.seated){
    const k=dt*1.72/Math.max(1,Math.hypot(f,r));
    const valid=(x,z)=>Math.abs(x)<(z>1.2?.97:1.04)&&z>=-2.29&&z<=2.27&&!(z>1.33&&Math.abs(x)<.87)&&
     !(z>-.03&&z<1.16&&Math.abs(x)<.77)&&!(z<-.91&&z>-1.95&&Math.abs(x)>.46);
    if(valid(w.x-r*k,w.z))w.x-=r*k;
    if(valid(w.x,w.z+f*k))w.z+=f*k;
    if(Math.abs(f)+Math.abs(r)>.08){w.yaw=Math.atan2(-r,f);w.phase+=dt*9}else w.phase=0;
   }
   refresh();
  }
  function deckPose(actor){
   const w=b.walk,B=b.bones;
   actor.position.set(w.x,w.seated?.053:b.deckY,w.z);
   b.g.localToWorld(actor.position);actor.quaternion.copy(b.g.quaternion);actor.rotateY(w.yaw);
   const set=(id,x,z=0)=>B[id]?.rotation.set(x,0,z,'ZXY');
   set('Body',.03);set('Head',0);
   for(const id of ['L','R']){
    const s=id==='L'?1:-1,a=s*Math.sin(w.phase)*.43;
    set('Arm.'+id,w.seated?.55:-a*.72,Math.PI);set('Forearm.'+id,.28);
    set('Hand.'+id,0);set('Thigh.'+id,w.seated?1.49:a,Math.PI);
    set('Shin.'+id,w.seated?-1.49:-Math.abs(a));set('Foot.'+id,0);
   }
  }
  function clear(){held.clear();if(b){b.braking=false;b.pedal=0}}
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  function start(point,out){
   clear();ship.stopRoute(b);b.run=false;b.speed=b.power=b.yawRate=0;
   b.walkBeat=0;b.steering=b.accel=0;transfer={point:cam.position.clone().copy(point),out,u:0,swim:point.y<.15};
  }
  function attach(boat,camera,point){
   b=boat;cam=camera;previous=elapsed=hand=0;
   b.view=null;b.cameraMode='chase';b.normalFov=cam.fov;b.piloted=true;b.ignition=0;
   ui.hidden=false;document.body.classList.add('sailing');buttons.route.hidden=!b.routeCapable;
   b.roam=false;refresh();start(point,false);
  }
  function detach(){
   if(!b)return;
   G.MarineHands.reset(b);b.roam=b.open=false;clear();b.piloted=b.run=b.search=false;b.power=b.reach=0;
   cam.fov=b.normalFov;cam.updateProjectionMatrix();
   transfer=b=null;ui.hidden=true;document.body.classList.remove('sailing');
  }
  function leave(point){
   if(!transfer){b.roam=false;start(point,true)}
  }
  function step(dt,f,brake,r){
   if(b.roam)walk(dt,f,r);
   if(transfer){
    transfer.u+=dt/(transfer.swim?3.1:1.45);b.release=smooth((transfer.out?transfer.u:1-transfer.u)*4);
    b.walkBeat=Math.min(3,Math.floor(transfer.u*4));
    if(transfer.u>=1){
     if(transfer.out){exit(true);return false}
     transfer=null;b.release=0;b.run=b.fuel>0;
    }
   }
   elapsed+=dt;
   const pressed=[...held.values()],back=pressed.includes('reverse');
   b.braking=!!(brake||back&&b.speed>.25);
   b.pedal=back?-1:pressed.includes('forward')?1:0;
   const input=b.roam?0:b.pedal||f;
   if(b.run&&Math.abs(input-previous)>.32){hand=1.08;previous=input}
   hand=Math.max(0,hand-dt);b.reach=smooth(Math.min(hand,1.08-hand)/.34);
   if(elapsed>.1){
    elapsed=0;
    dial.style.setProperty('--rpm',Math.round(b.rpm/62)+'%');
    speed.textContent=Math.round(Math.abs(b.speed)*3.6);
    rpm.textContent=Math.round(b.rpm)+' RPM';
    fuel.textContent='⛽ '+Math.round(b.fuel)+'%';
    for(const [id,state] of Object.entries({engine:b.run,light:b.search,route:b.assist&&!b.assist.done,forward:input>0,reverse:input<0||brake})){
     buttons[id].setAttribute('aria-pressed',String(!!state));
    }
   }
   return true;
  }
  function pose(actor){
   if(b.roam&&!transfer){deckPose(actor);return}
   if(!transfer)return;
   const {point,out,u}=transfer,v=out?1-u:u;
   const edge=b.g.worldToLocal(point.clone()),side=edge.x<0?-1:1;
   const path=actor.position.clone().set(side*.19,b.deckY,-2.074);
   b.g.localToWorld(path);
   if(transfer.swim){
    const at=(x,y,z)=>b.g.localToWorld(point.clone().set(x,y,z));
    const foot=at(-.963,-.86,-4.49),top=at(-.963,.46,-4.01);
    if(v<.29)actor.position.lerpVectors(point,foot,smooth(v/.29));
    else if(v<.56)actor.position.lerpVectors(foot,top,smooth((v-.29)/.27));
    else if(v<.79){
     actor.position.lerpVectors(top,path,smooth((v-.56)/.23));
     actor.position.y+=.94*Math.sin(Math.PI*(v-.56)/.23);
    }else actor.position.lerpVectors(path,actor.position.clone(),smooth((v-.79)/.21));
   }else if(v<.47){
    actor.position.lerpVectors(point,path,smooth(v/.47));
    actor.position.y+=Math.sin(Math.PI*v/.47)*(1.01+.34*Math.max(0,-point.y));
   }else actor.position.lerpVectors(path,actor.position.clone(),smooth((v-.47)/.46));
   const swing=Math.sin(v*18),mix=1-smooth((v-.69)/.31);
   actor.rotateY(transfer.swim?0:side*mix*(out?1.45:-.78));
   for(const s of ['L','R']){
    const leg=(s==='L'?1:-1)*swing*mix;
    b.bones?.['Thigh.'+s]?.rotateX(.46*leg);
    b.bones?.['Shin.'+s]?.rotateX(-Math.abs(.36*leg));
    b.bones?.['Arm.'+s]?.rotateX(.7*mix-.21*leg);
   }
  }
  return {attach,detach,leave,step,pose,clear,press:id=>buttons[id]?.click()};
 }
 G.MarineConsole={create};
})(window);
