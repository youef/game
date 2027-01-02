// Wrist-local driving gloves. X points outwards across the rim, Y follows its tangent.
(function(G){
 const clamp=x=>Math.min(1,Math.max(0,x));
 function build(T,hand){
  const root=new T.Group();root.name='Marine grip';hand.add(root);
  const rubber=new T.MeshStandardMaterial({color:0x282a2b,roughness:.68});
  const leather=new T.MeshStandardMaterial({color:0x825335,roughness:.52});
  const parts=[];
  function lobe(parent,x,y,z,w,h,d,m){
   const geo=new T.SphereGeometry(1,12,9);geo.scale(w,h,d);
   const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);parent.add(mesh);
  }
  lobe(root,0,0,.005,.035,.044,.022,leather);
  lobe(root,0,0,-.012,.032,.039,.009,rubber);
  for(let i=0;i<5;i++){
   const thumb=i===4,s=thumb?-1:1;
   const chain=[];let parent=root;
   for(let j=0;j<4;j++){
    const joint=new T.Bone();joint.name=['Index','Middle','Ring','Little','Thumb'][i]+j;
    parent.add(joint);
    const len=(thumb?.024:.022)*[1,1.03,.98,.89,1][i]*(j===3?.71:1);
    joint.position.set(j?s*chain[j-1].len:0,j?0:thumb?.022:.029-i*.019,j?0:.015);
    chain.push({joint,len});parent=joint;
   }
   parts.push(chain);
  }
  // Blend successive cross sections across each hinge in one skinned draw.
  const xyz=[],color=[],indices=[],links=[],weights=[],bones=[];
  for(let i=0;i<5;i++){
   const sign=i===4?-1:1,chain=parts[i];
   let x=0;
   for(let j=0;j<4;j++){
    const {joint,len}=chain[j];bones.push(joint);
    const k=i*4+j;
    for(const t of [0,.21,.54,.83,...(j===3?[.96,1]:[])]){
     const first=xyz.length/3;
     const width=(i===4?.011:.0094)*(1-.053*j)*(j===3&&t>.8?Math.sqrt(Math.max(.002,1-((t-.8)/.2)**2)):1);
     const mix=t<.21&&j>0?.5:t>.8&&j<3?.14:0;
     for(let h=0;h<10;h++){
      const a=h*Math.PI/5;
      xyz.push(sign*(x+len*t),chain[0].joint.position.y+width*Math.cos(a),.015+width*Math.sin(a)*sign);
      const c=j>1?rubber.color:leather.color,shade=t===0?.58:1;
      color.push(c.r*shade,c.g*shade,c.b*shade);
      links.push(k,mix?k+(t<.21?-1:1):k,0,0);weights.push(1-mix,mix,0,0);
      if(j||t){const p=first+h,q=first+(h+1)%10;indices.push(p-10,q-10,p,p,q-10,q)}
     }
    }
    x+=len;
   }
  }
  const geo=new T.BufferGeometry();
  for(const [name,array] of Object.entries({position:xyz,color,skinWeight:weights}))geo.setAttribute(name,new T.Float32BufferAttribute(array,name==='skinWeight'?4:3));
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(links,4));geo.setIndex(indices);geo.computeVertexNormals();
  const skin=new T.SkinnedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,skinning:true,roughness:.67}));
  skin.frustumCulled=false;root.add(skin);root.updateWorldMatrix(true,true);
  skin.bind(new T.Skeleton(bones));
  root.userData.pose=(curl,side)=>{
   for(let i=0;i<5;i++){
    const thumb=i===4,s=thumb?-1:1;
    for(let j=0;j<4;j++){
     const bone=parts[i][j].joint;
     const a=[.19,.86,.87,.72][j]+(i===3?.045:0);
     bone.rotation.y=-s*(a*curl+(1-curl)*.087);
     if(!j){bone.position.y=side*(thumb?.023:.029-i*.019);bone.rotation.z=thumb?.39*side:.025*(1.5-i)*side}
    }
   }
  };
  return root;
 }
 function reset(b){
  for(const id of ['L','R']){
   const h=b.bones?.['Hand.'+id]?.getObjectByName('Marine grip');if(h)h.visible=false;
  }
 }
 function solve(T,b,body,side,arm,hand,goal){
  const s=side==='L'?1:-1,w=b.helm,r=w.rotation.z;
  // Alternating 60 degree regrips. Only one wrist leaves the rim at a time.
  const step=Math.PI/3,travel=Math.abs(r)/step;
  const phase=travel+(s===1?.25:-.25),n=Math.floor(phase),u=clamp((phase-n-.31)/.38);
  const released=Math.sin(Math.PI*u),shift=n+u*u*(3-2*u);
  const reach=side==='R'?b.reach||0:0;
  const angle=s*1.32+Math.sign(r)*step*shift;
  const radial=angle-r;
  const v=new T.Vector3(Math.sin(angle)*.173,Math.cos(angle)*.173,-.044-.086*released);
  goal.copy(body.worldToLocal(w.localToWorld(v)));
  if(reach){
   const lever=b.parts.Throttle;
   goal.lerp(body.worldToLocal(lever.localToWorld(new T.Vector3(0,.21,-.125))),reach);
   goal.z-=.054*Math.sin(reach*Math.PI);
  }
  const glove=hand.getObjectByName('Marine grip')||build(T,hand);
  glove.visible=true;
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2-radial);
  q.slerp(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2),reach);
  glove.userData.pose(1-Math.max(released,Math.sin(reach*Math.PI),b.release||0),s);
  return ()=>{hand.updateWorldMatrix(true,false);glove.quaternion.copy(hand.getWorldQuaternion(new T.Quaternion()).invert()).multiply(b.g.getWorldQuaternion(new T.Quaternion())).multiply(q)};
 }
 G.MarineHands={solve,reset};
})(typeof window==='undefined'?globalThis:window);
