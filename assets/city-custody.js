/* Fictional, local-only QAFAR pursuit and short scripted custody sequence.
   No real police arrest methods: the player exits, stands and transitions to the existing game cell. */
(function(g){
'use strict';
function create(api){
 const {T,scene,player:S,ground,notify,stopPlayer,surrender,transfer,blocked,available,paused,detained,collide}=api;
 let stage='clear',unit=null,heat=0,wait=0,hold=0,officer=null;
 const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const state=()=>({stage,wanted:stage!=='clear',unit:unit?.worldId||null});
 function reset(){
  if(unit&&officer)g.FrontierGameSound?.event('patrol-door',{position:{x:unit.x,y:unit.g?.position.y,z:unit.z}});
  if(unit){unit.patrolHold=false;g.FrontierPatrolDriver?.officerReturn(unit);unit.siren=false}
  unit=null;officer=null;heat=wait=hold=0;stage='clear';
 }
 function releaseUnit(){
  if(unit&&officer)g.FrontierGameSound?.event('patrol-door',{position:{x:unit.x,y:unit.g?.position.y,z:unit.z}});
  if(unit){unit.patrolHold=false;g.FrontierPatrolDriver?.officerReturn(unit);unit.siren=false}unit=null;officer=null;wait=hold=0;
 }
 function backToChase(){releaseUnit();stage='chase'}
 function text(ar,en){return g.GameI18n?.get?.()==='en'?en:ar}
 function update(dt,candidates,choice){
  dt=Math.min(.15,Math.max(0,dt));
  if(S.dead){reset();return state()}
  if(paused?.())return state()
  if(stage==='detention'){if(!detained()){reset();notify(text('تم الإفراج عنك','Released from game custody'))}return state()}
  if(!available()){if(stage==='approach'||stage==='surrender')backToChase();return state()}
  const car=S.car,disturb=car&&!car.patrolVehicle&&!car.wheels&&!car.sunk&&car.qafarDrift>0;
  if(stage==='clear'){
   // Only observed in-game drifting can initiate a wanted state.
   heat=Math.min(2,Math.max(0,heat+(disturb&&choice?dt*2:dt*-1.5)));
   if(heat>=.85&&choice){stage='chase';unit=choice;const pos={x:choice.x,y:choice.g?.position.y,z:choice.z};g.FrontierGameSound?.event('patrol-dispatch',{position:pos,range:90});g.FrontierGameSound?.event('patrol-stop-request',{position:pos,range:90});notify(text('دورية قفار لاحظت التفحيط · توقّف','QAFAR patrol observed drifting · stop safely'));const V=g.FrontierVoices;V?.play('patrol_officer.drift_stop',{profile:V.actorProfile('patrol_officer',choice)})}
  }
  if(stage==='chase'){
   if(!unit||!candidates.includes(unit)||d(unit,S)>150){releaseUnit();unit=choice||candidates[0]||null}
   else if(choice&&choice!==unit&&d(choice,S)+18<d(unit,S)){releaseUnit();unit=choice}
   if(!unit)return state();
   const speed=car?Math.hypot(car.vx||0,car.vz||0):0;
   const stopped=!car||speed<.65;
   if(stopped&&d(unit,S)<16){
    unit.patrolHold=true;
    if((unit.ai?.speed||0)<1.1){hold+=dt;if(hold>.65){stage='approach';wait=0;notify(text('توقّفت الدورية · انتظر وصول الضابط','Patrol has stopped · wait for the officer'))}}
   }else{unit.patrolHold=false;hold=0}
  }
  if(stage==='approach'){
   if(!unit||d(unit,S)>38||car&&Math.hypot(car.vx||0,car.vz||0)>2.5){backToChase();return state()}
   unit.patrolHold=true;wait+=dt;
   if(!officer){
    const p={x:unit.x+Math.cos(unit.th)*2.65,z:unit.z-Math.sin(unit.th)*2.65};
    collide?.(p,.4,{x:unit.x,z:unit.z});
    officer=g.FrontierPatrolDriver?.officerExit(T,unit,scene,ground,p);if(officer)g.FrontierGameSound?.event('patrol-door',{position:{x:unit.x,y:unit.g?.position.y,z:unit.z}});
    if(!officer&&wait>9){backToChase();return state()}
   }
   if(officer){
    const goal=car?{x:car.x+Math.cos(car.th)*3.25,z:car.z-Math.sin(car.th)*3.25}:{x:S.x,z:S.z};
    const dist=g.FrontierPatrolDriver.officerWalk(T,unit,dt,goal,ground,collide);
    if(dist<1.25&&(!car||Math.hypot(car.vx||0,car.vz||0)<.8)){
     stopPlayer();stage='surrender';wait=0;notify(text('تم إيقافك · مشهد استسلام داخل اللعبة','Stopped · scripted in-game surrender'));
    }else if(wait>18){backToChase();return state()}
   }
  }
  if(stage==='surrender'){
   wait+=dt;stopPlayer();surrender?.(officer,dt);
   if(wait>=2.5){
    const ok=transfer();
    releaseUnit();stage=ok?'detention':'clear';heat=0;
   }
  }
  return state()
 }
 // Brief non-graphic game cutaway frames both characters and the parked cars.
 function film(cam){
  if((stage!=='approach'&&stage!=='surrender')||!unit||paused?.())return;
  const o=officer?.position||unit.g?.position;if(!o)return;
  const x=(S.x+o.x)*.5,z=(S.z+o.z)*.5,y=ground(x,z),dx=o.x-S.x,dz=o.z-S.z,len=Math.hypot(dx,dz);
  const s=len>.5?dx/len:Math.sin(unit.th),c=len>.5?dz/len:Math.cos(unit.th),dist=stage==='surrender'?4.7:Math.min(10,5+len*.40);
  cam.position.set(x+c*dist,y+(stage==='surrender'?2.25:3.3),z-s*dist);cam.lookAt(x,y+.9,z);
 }
 return {update,reset,film,get state(){return state()},get unit(){return unit},get locked(){return stage==='surrender'}};
}
g.FrontierCityCustody={create};
})(typeof window!=='undefined'?window:globalThis);
