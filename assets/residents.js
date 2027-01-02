// Camp residents share the explorer assets, never the saved player wardrobe.
window.createResidents=function(pose){
 const F=window.FrontierCrew,T=window.THREE;
 const tones=['#f7f2e7','#ba9569','#263a51','#d1d4cd','#655444'];
 const dresses=['#182430','#372538','#202024','#274341','#47392e'];
 const kids=['#398b85','#cb6945','#467bb3','#ae5679','#8860a5','#efb252'];
 function create(kind,seed,lookOverride=null){
  const g=new T.Group();
  const child=kind==='boy'||kind==='girl',woman=kind==='woman';
  const h=(child?.62:woman?.9:.98)+seed%4*.025;
  g.scale.set(h*(woman?.84:child?.87:1),h,h*(woman?.93:1));
  g.userData={kind,seed,child,woman,lookOverride};
  return g;
 }
 async function load(g,u){
  const {seed:s,child,woman,kind}=u;
  const actor=u.actor=F.rig();
  const id=F.profiles[s%3].id;
  const robe=woman||kind==='girl'||(child?s%3===0:s%4!==3);
  let look=FrontierWardrobe.preset(id,robe?'najd':'night');
  Object.assign(look,{
   jaw:(woman?-75:child?-40:25)+s*37%61-30,
   nose:(woman||child?-58:0)+s*29%81-40,
   mouth:s*57%141-70,chin:child?-80:woman?-48:s*53%161-80,brow:s*43%121-60,
   stubble:child||woman?0:20+s*29%81,
   iris:['#71442b','#3c291e','#786344','#46281b'][s%4],
   shirt:woman?dresses[s%5]:child?kids[s%6]:tones[s%5],
   shoes:s%2?'#ede8dc':'#544133',pants:s%2?'#343e55':'#524739',
   headwear:woman?'ghutra':child||!robe?'off':s%2?'ghutra':'shemagh',
   drape:woman?'knight':['daily','classic','royal','sheikh','falcon'][s%5]
  });
  if(kind==='girl')look.hair='knot';
  if(!robe)look.top=child||s%3===0?'summit':s%2?'long':'tee';
  if(u.lookOverride){const uniform=u.lookOverride.top==='long'&&u.lookOverride.bottom==='cargo';look=FrontierWardrobe.normalize(id,{...look,...(uniform&&!u.lookOverride.fabric?{fabric:'twill'}:{}),...u.lookOverride})}
  u.profile=id;u.clothing=look;
  const dressed=await F.dress(actor,id,look);if(u.actor!==actor)return;if(!dressed){release(g);return}
  const bones={},rest={};
  actor.traverse(o=>{
   if(o.isBone){bones[o.name]=o;rest[o.name]=o.quaternion.clone()}
   if(!o.isMesh)return;
   o.castShadow=false;o.receiveShadow=false;
   if(/^frontier-(bag|rank|harness|straps|webbing|Agal)$/.test(o.name)&&
      (o.name!=='frontier-Agal'||woman))o.visible=false;
   if(woman&&/^frontier-(Shemagh|Selvedge)$/.test(o.name)){
    o.material=o.material.clone();o.userData.ownMaterial=true;
    o.material.color.set(['#29242a','#87665e','#242833','#425956','#74554b'][s%5]).convertSRGBToLinear();
    window.FrontierAtelier?.finishFabric?.(o.material,'cotton',{replaceColor:!o.userData.textured});
   }
  });
  if(child){
   bones.Head.scale.set(1.54,1.3,1.34);
   for(const k of ['.L','.R'])bones['Arm'+k].scale.y=.9;
  }
  if(woman)bones.Head.scale.set(1.16,1.035,1.06);
  if(child||woman){
   // Reshape only the private sculpted skin. Keep eye and mouth alignment.
   const skin=actor.getObjectByName('frontier-skin');
   if(skin?.userData.ownGeometry){
    const p=skin.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
     const y=p.getY(i),x=p.getX(i);
     if(y<1.45||y>1.58)continue;
     const jaw=Math.sin((y-1.45)*Math.PI/.13);
     p.setX(i,x*(1-jaw*(woman?.13:.05)));
     if(child)p.setY(i,y+.014*jaw);
    }
    p.needsUpdate=true;skin.geometry.computeVertexNormals();
   }
  }
  const e=new T.Euler(),q=new T.Quaternion();
  u.rotate=(name,x,y,z)=>bones[name].quaternion.copy(rest[name]).multiply(q.setFromEuler(e.set(x,y,z)));
  u.motion={phase:s,blend:0,sprint:0,air:0,swim:0,slide:0,land:0,turn:0};
  g.add(actor);
 }
 // Airline passengers sit on a defined cushion rather than the camp/diwan pose.
 // Solve feet and wrists in the aircraft-local frame, so bank/pitch never twist them into the floor.
 function airlinePose(g,u,time){
  const a=u.actor,seat=u.airlineSeat,T=window.THREE,V=T.Vector3,Q=T.Quaternion;
  const scale=g.scale.y||1,offset=(seat.cushion-seat.floor+.070)/scale-.906;
  a.position.set(0,offset,0);u.rotate('Root',0,0,0);u.rotate('Body',.035,0,0);u.rotate('Head',-.025,.028*Math.sin(time*.65+u.seed),0);
  function joint(name){return a.getObjectByName(name)}
  const p=b=>a.worldToLocal(b.getWorldPosition(new V()));
  function aim(b,child,target){b.parent.updateWorldMatrix(true,false);const dir=b.parent.worldToLocal(a.localToWorld(target.clone())).sub(b.position).normalize();const cur=child.position.clone().applyQuaternion(b.quaternion).normalize();b.quaternion.premultiply(new Q().setFromUnitVectors(cur,dir));a.updateMatrixWorld(true)}
  function solve(b,j,e,target,hint){
   const origin=p(b),d=target.clone().sub(origin),la=j.position.length(),lb=e.position.length(),length=Math.max(.025,Math.min(la+lb-.003,d.length()));d.normalize();
   const along=(la*la-lb*lb+length*length)/(2*length),h=Math.sqrt(Math.max(0,la*la-along*along));
   hint.addScaledVector(d,-hint.dot(d));if(hint.lengthSq()<.001)hint.set(0,0,1);hint.normalize();
   const knee=origin.clone().addScaledVector(d,along).addScaledVector(hint,h),end=origin.clone().addScaledVector(d,length);
   aim(b,j,knee);aim(j,e,end);
  }
  for(const s of [-1,1]){
   const k=s>0?'.L':'.R';u.rotate('Thigh'+k,1.45,0,.045*s);u.rotate('Shin'+k,-1.42,0,0);u.rotate('Foot'+k,-.03,0,0);u.rotate('Arm'+k,.30,0,.08*s);u.rotate('Forearm'+k,.88,0,0);u.rotate('Hand'+k,0,0,0);
  }
  a.updateMatrixWorld(true);
  const legs=[];
  for(const s of [-1,1]){
   const k=s>0?'.L':'.R',hip=joint('Thigh'+k),knee=joint('Shin'+k),foot=joint('Foot'+k);
   const target=new V(s*.117,.128-offset,.405);
   solve(hip,knee,foot,target,new V(0,0,1));
   // The boot's bind frame is flipped around Z by the explorer leg rig.
   const desired=a.getWorldQuaternion(new Q()).multiply(new Q().setFromAxisAngle(new V(0,0,1),Math.PI));
   foot.quaternion.copy(foot.parent.getWorldQuaternion(new Q()).invert().multiply(desired));
   a.updateMatrixWorld(true);legs.push([p(hip),p(knee),p(foot)]);
   const arm=joint('Arm'+k),elbow=joint('Forearm'+k),hand=joint('Hand'+k);
   solve(arm,elbow,hand,new V(s*.165,1.005,.285),new V(s*.70,-.2,-.72));
  }
  const average=i=>legs[0][i].clone().add(legs[1][i]).multiplyScalar(.5).toArray();
  return {leftFloor:-offset,rightFloor:-offset,top:(seat.cushion-seat.floor)/scale-offset,leftEdge:.16,rightEdge:.16,curb:false,hip:average(0),knee:average(1),ankle:average(2)};
 }
 // A seated river guest holds an actual cup and raises it to drink. Solve the right
 // elbow and wrist on the existing character rig, rather than drawing floating cups.
 const drinkAssets=new Map();
 function drinkProp(tea){
  const key=tea?'tea':'coffee';if(drinkAssets.has(key))return drinkAssets.get(key).clone(true);
  const group=new T.Group(),r=tea?.037:.041,h=tea?.079:.052;
  const shell=new T.Mesh(new T.LatheGeometry([[r*.67,0],[r*.68,.008],[r,h]].map(p=>new T.Vector2(...p)),18),tea?new T.MeshPhongMaterial({color:0xe8eee5,transparent:true,opacity:.58,shininess:95,side:T.DoubleSide}):new T.MeshStandardMaterial({color:0xf1e5ca,roughness:.3,side:T.DoubleSide}));group.add(shell);
  const liq=new T.Mesh(new T.CircleGeometry(r*.85,18).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:tea?0x98521b:0x6c4824,roughness:.35}));liq.position.y=h*.84;group.add(liq);
  group.name=tea?'Maela_Tea_Glass':'Maela_Coffee_Cup';drinkAssets.set(key,group);return group.clone(true)
 }
 function riverDrink(g,u,t){
  const a=u.actor,arm=a.getObjectByName('Arm.R'),elbow=a.getObjectByName('Forearm.R'),hand=a.getObjectByName('Hand.R'),head=a.getObjectByName('Head');
  if(!arm||!elbow||!hand||!head)return;
  const V=T.Vector3,Q=T.Quaternion;const phase=(t+u.riverTea.phase)%9.2;
  const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
  const sip=smooth((phase-1.1)/1.25)*(1-smooth((phase-3.8)/1.15));
  a.updateMatrixWorld(true);
  const local=b=>a.worldToLocal(b.getWorldPosition(new V())),origin=local(arm),rest=local(hand),mouth=local(head).add(new V(-.075,-.075,.14));
  const target=rest.clone().lerp(mouth,sip),d=target.clone().sub(origin),la=elbow.position.length(),lb=hand.position.length(),len=Math.max(.035,Math.min(la+lb-.008,d.length()));
  d.normalize();const along=(la*la-lb*lb+len*len)/(2*len),height=Math.sqrt(Math.max(0,la*la-along*along)),hint=new V(-.8,-.65,.1);hint.addScaledVector(d,-hint.dot(d));if(hint.lengthSq()<1e-5)hint.set(0,0,1);hint.normalize();
  const k=origin.clone().addScaledVector(d,along).addScaledVector(hint,height),end=origin.clone().addScaledVector(d,len);
  function aim(b,ch,w){b.parent.updateWorldMatrix(true,false);const v=b.parent.worldToLocal(a.localToWorld(w.clone())).sub(b.position).normalize(),cur=ch.position.clone().applyQuaternion(b.quaternion).normalize();b.quaternion.premultiply(new Q().setFromUnitVectors(cur,v));a.updateMatrixWorld(true)}
  aim(arm,elbow,k);aim(elbow,hand,end);
  if(!u.riverCup||u.riverCup.parent!==a){u.riverCup=drinkProp(u.riverTea.tea);a.add(u.riverCup)}
  const wrist=local(hand),direction=wrist.clone().sub(local(elbow)).normalize();
  u.riverCup.position.copy(wrist).addScaledVector(direction,.038).add(new V(0,.014,.025));
  // Cup remains upright between sips; a small tilt is tied to the drinking phase.
  u.riverCup.rotation.set(-.32*sip,0,.08*sip);
 }
 let lastLoad=-1;
 function release(g){
  const u=g.userData;if(u.actor){const actor=u.actor;if(u.riverCup?.parent)u.riverCup.parent.remove(u.riverCup);g.remove(actor);F.release(actor)}
  u.actor=u.rotate=u.motion=null;u.riverCup=null;u.time=undefined;g.visible=false;
 }
 function animate(g,speed,t,phase,distance,breeze){
  const u=g.userData;
  if(distance>85&&u.actor)release(g);
  g.visible=distance<68;
  if(!g.visible)return;
  if(!u.actor){
   if(t-lastLoad<.045||t<(u.retryAt||0))return;
   lastLoad=t;
   const pending=load(g,u),requested=u.actor;pending.catch(err=>{console.warn('Resident',err);if(u.actor===requested){g.remove(requested);F.release(requested);u.actor=u.rotate=u.motion=null;u.retryAt=t+2}});
   return;
  }
  if(!u.motion)return;
  const dt=Math.min(.15,t-(u.time??t-.033));
  if(Number.isFinite(u.time)&&(distance>30||u.airlineSeat)&&dt<.095)return;
  u.time=t;
  const m=u.motion,a=u.actor;
  m.speed=speed/g.scale.y;
  m.focus=.18*Math.sin(t*.74+phase);
  const state=pose(m,t,dt,true,m.speed>3,false,0,false,u.rotate);
  a.position.y=state.height;
  let seatContact=null;
  if(u.airlineSeat)seatContact=airlinePose(g,u,t);
  else if(u.sit){
   a.position.y=-.72;
   u.rotate('Body',.13+.02*Math.sin(t+phase),0,0);
   for(const sign of [-1,1]){
    const k=sign>0?'.L':'.R';
    u.rotate('Thigh'+k,2.19,0,.32*sign);
    u.rotate('Shin'+k,-2.65,0,0);
    u.rotate('Foot'+k,.46,0,0);
    u.rotate('Arm'+k,.55,0,.11*sign);
    u.rotate('Forearm'+k,.79,0,-.34*sign);
   }
  }
  if(u.riverTea&&u.sit)riverDrink(g,u,t);
  if(u.flightGesture==='welcome'&&speed<.15&&!u.airlineSeat){u.rotate('Body',.025,0,0);u.rotate('Head',.035*Math.sin(t*1.25),.07*Math.sin(t*.9+phase),0);u.rotate('Arm.L',.12,0,-.12);u.rotate('Forearm.L',.60+.13*Math.sin(t*2.2),0,0)}
  else if(u.flightGesture==='ticket'&&!u.airlineSeat){u.rotate('Arm.L',.31,0,-.16);u.rotate('Forearm.L',1.25,0,0);u.rotate('Head',.045,.08,0)}
  else if(u.flightGesture==='talk'||u.flightGesture==='pilot'){u.rotate('Head',.045*Math.sin(t*1.8+phase),.16*Math.sin(t*.65+phase),0)}
  // Crew walking on a flat cabin floor use ankle contacts in the cabin frame.
  if(u.flatSupport&&!u.airlineSeat&&!u.sit){let min=Infinity;g.updateWorldMatrix(true,true);for(const side of ['.L','.R']){const foot=a.getObjectByName('Foot'+side);if(!foot)continue;for(const z of [-.069,.175]){const p=g.worldToLocal(foot.localToWorld(new T.Vector3(0,.125,z)));min=Math.min(min,p.y)}}if(Number.isFinite(min))a.position.y-=Math.max(-.45,Math.min(.45,min-.008))}
  F.clothMotion(a,t,u.carriedPose?0:speed,u.carriedPose?0:breeze,g.rotation.y,0,u.airlineSeat?1:0,seatContact,u.carriedPose||0);
  const blink=(t+phase)%4.2;
  F.expression(a,blink<.2?Math.sin(blink*15.7):0,0);
 }
 return {create,animate,release};
};
