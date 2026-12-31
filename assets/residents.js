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
  if(u.lookOverride)look=FrontierWardrobe.normalize(id,{...look,...u.lookOverride});
  u.profile=id;u.clothing=look;
  if(!await F.dress(actor,id,look)||u.actor!==actor)return;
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
 let lastLoad=-1;
 function animate(g,speed,t,phase,distance,breeze){
  const u=g.userData;
  if(distance>85&&u.actor){
   g.remove(u.actor);F.release(u.actor);
   u.actor=u.rotate=u.motion=null;
  }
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
  if(distance>30&&dt<.095)return;
  u.time=t;
  const m=u.motion,a=u.actor;
  m.speed=speed/g.scale.y;
  m.focus=.18*Math.sin(t*.74+phase);
  const state=pose(m,t,dt,true,m.speed>3,false,0,false,u.rotate);
  a.position.y=state.height;
  if(u.sit){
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
  F.clothMotion(a,t,u.carriedPose?0:speed,u.carriedPose?0:breeze,g.rotation.y,0,0,null,u.carriedPose||0);
  const blink=(t+phase)%4.2;
  F.expression(a,blink<.2?Math.sin(blink*15.7):0,0);
 }
 return {create,animate};
};
