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
    if(!b||blocked()||transfer)return;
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
  function clear(){held.clear();if(b){b.braking=false;b.pedal=0}}
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  function start(point,out){
   clear();ship.stopRoute(b);b.run=false;b.speed=b.power=b.yawRate=0;
   b.walkBeat=0;b.steering=b.accel=0;transfer={point:cam.position.clone().copy(point),out,u:0};
  }
  function attach(boat,camera,point){
   b=boat;cam=camera;previous=elapsed=hand=0;
   b.view=null;b.cameraMode='chase';b.normalFov=cam.fov;b.piloted=true;b.ignition=0;
   ui.hidden=false;document.body.classList.add('sailing');buttons.route.hidden=!b.routeCapable;
   start(point,false);
  }
  function detach(){
   if(!b)return;
   clear();b.piloted=b.run=b.search=false;b.power=b.reach=0;
   cam.fov=b.normalFov;cam.updateProjectionMatrix();
   transfer=b=null;ui.hidden=true;document.body.classList.remove('sailing');
  }
  function leave(point){
   if(!transfer)start(point,true);
  }
  function step(dt,f,brake){
   if(transfer){
    transfer.u+=dt/1.45;
    b.walkBeat=Math.min(3,Math.floor(transfer.u*4));
    if(transfer.u>=1){
     if(transfer.out){exit(true);return false}
     transfer=null;b.run=b.fuel>0;
    }
   }
   elapsed+=dt;
   const pressed=[...held.values()],back=pressed.includes('reverse');
   b.braking=!!(brake||back&&b.speed>.25);
   b.pedal=back?-1:pressed.includes('forward')?1:0;
   const input=b.pedal||f;
   if(b.run&&Math.abs(input-previous)>.32){hand=.68;previous=input}
   hand=Math.max(0,hand-dt);b.reach=hand>0?Math.sin(Math.PI*hand/.68):0;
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
   if(!transfer)return;
   const {point,out,u}=transfer,v=out?1-u:u;
   const edge=b.g.worldToLocal(point.clone()),side=edge.x<0?-1:1;
   const path=actor.position.clone().set(side*.19,b.deckY,-2.074);
   b.g.localToWorld(path);
   if(v<.47){
    actor.position.lerpVectors(point,path,smooth(v/.47));
    actor.position.y+=Math.sin(Math.PI*v/.47)*(1.01+.34*Math.max(0,-point.y));
   }else actor.position.lerpVectors(path,actor.position.clone(),smooth((v-.47)/.46));
   const swing=Math.sin(v*18),mix=1-smooth((v-.69)/.31);
   actor.rotateY(side*mix*(out?1.45:-.78));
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
