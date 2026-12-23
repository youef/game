// Pearl Tower and its coastal public square.
window.findGatheringSite=function({hAt,roadInfo,isW,sea}){
 const target={x:-214,z:195},radius=32;
 let best=null;
 for(let x=target.x-4;x<=target.x+4;x+=2)for(let z=target.z-4;z<=target.z+4;z+=2){
  let lo=hAt(x,z),hi=lo,valid=true;
  for(const r of [8,16,24,32])for(let k=0;k<48;k++){
   const a=k*Math.PI/24,xx=x+r*Math.cos(a),zz=z+r*Math.sin(a),road=roadInfo(xx,zz),h=hAt(xx,zz);
   if(isW(xx,zz)||(road&&road.distance<road.width+2)){valid=false;break}
   lo=Math.min(lo,h);hi=Math.max(hi,h);
  }
  const road=roadInfo(x+42,z);
  if(!valid||!road||road.bridge||road.distance>road.width+4||isW(x+42,z)||hi-lo>6)continue;
  const score=Math.hypot(x-target.x,z-target.z)*.4+(hi-lo)*3+Math.abs(road.distance-road.width);
  if(!best||score<best.score)best={x,z,lo,hi,score,radius,entryY:road.height+.14,
   seaAngle:Math.atan2(sea.z-z,sea.x-x),entryAngle:0};
 }
 return best;
};

window.installGatheringLandmark=function({THREE:T,scene,loadGLBFile,site,OB,POI}){
 if(!site)return;
 const {x,z,lo,hi,seaAngle,entryAngle,entryY}=site,y=hi+.12;
 const group=new T.Group();group.position.set(x,y,z);scene.add(group);
 const material=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.75,...extra});
 const stone=material(0xb8a17c),pave=material(0x766b5b),ivory=material(0xe2d4b6);
 const bronze=material(0xc69a54,{metalness:.58,roughness:.34});
 const dark=material(0x34454a),water=material(0x248a93,{metalness:.28,roughness:.18});
 const glow=material(0x71dcca,{emissive:0x16867a,emissiveIntensity:.7});
 const glass=material(0x75bcbf,{transparent:true,opacity:.38,roughness:.2,side:T.DoubleSide});
 const planting=material(0x66844c);
 function add(geo,mat){const mesh=new T.Mesh(geo,mat);mesh.receiveShadow=true;group.add(mesh);return mesh}
 const depth=Math.max(.5,y-lo+.7);
 const foundation=add(new T.CylinderGeometry(31.95,32.25,depth,96),stone);
 foundation.position.y=.08-depth/2;
 for(const h of [-.42,-1.25]){
  const trim=add(new T.CylinderGeometry(32.13,32.13,.14,96,1,true),bronze);trim.position.y=h;
 }
 function band(r0,r1,a0,a1,h,mat,segments=64){
  const p=[],idx=[];
  for(let k=0;k<=segments;k++){
   const a=a0+(a1-a0)*k/segments;
   for(const r of [r0,r1])p.push(r*Math.cos(a),h,r*Math.sin(a));
   if(k){const i=k*2;idx.push(i-2,i-1,i,i-1,i+1,i)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();
  return add(geo,mat);
 }
 const double=m=>{m.side=T.DoubleSide;return m};
 [stone,pave,ivory,bronze,water,glow,dark,planting].forEach(double);
 band(24.45,32,0,Math.PI*2,.28,pave,128);
 band(31.45,31.85,0,Math.PI*2,.30,ivory,128);
 band(31.14,31.25,0,Math.PI*2,.31,bronze,128);
 band(24.7,24.95,0,Math.PI*2,.31,bronze,128);
 // Batches keep the plaza's small architectural details inexpensive to draw.
 const batches=new Map(),cube=new T.BoxGeometry(1,1,1),dummy=new T.Object3D();
 function box(mat,px,py,pz,w,h,d,angle=0){
  if(!batches.has(mat))batches.set(mat,[]);
  dummy.position.set(px,py,pz);dummy.rotation.set(0,-angle,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
  batches.get(mat).push(dummy.matrix.clone());
 }
 function radial(a,r){return [Math.cos(a)*r,Math.sin(a)*r]}
 for(let k=0;k<72;k++){
  const a=k*Math.PI*2/72,[xx,zz]=radial(a,28);
  box(bronze,xx,.305,zz,5.8,.025,.035,a);
 }
 for(let k=0;k<64;k++){
  const a=k*Math.PI/32,[xx,zz]=radial(a,32.1);
  box(stone,xx,-depth/2+.08,zz,.26,depth,.30,a);
 }
 // Paired reflecting pools frame the sea-facing viewing terrace.
 for(const a of [seaAngle-.55,seaAngle+.55]){
  const a0=a-.18,a1=a+.18;
  band(25.8,30.5,a0,a1,.38,ivory,24);
  band(26.1,30.15,a0+.012,a1-.012,.43,water,24);
  band(26.2,26.3,a0+.02,a1-.02,.45,glow,24);
  band(29.95,30.05,a0+.02,a1-.02,.45,glow,24);
  for(let k=0;k<=6;k++){const [xx,zz]=radial(a0+(a1-a0)*k/6,28.1);OB.push([x+xx,z+zz,1.7])}
 }
 // Low seating, planted beds and lanterns around the landward edge.
 for(const a of [2.35,2.95,3.55,4.15,4.75,5.35]){
  const [xx,zz]=radial(a,28.2);
  box(stone,xx,.48,zz,2.5,.4,2.5,a);
  box(planting,xx,.79,zz,1.9,.28,1.9,a);
  const [bx,bz]=radial(a+.11,27.8);
  box(bronze,bx,.54,bz,.38,.5,.72,a);
  box(ivory,bx,.83,bz,.7,.16,2.4,a);
 }
 for(let k=0;k<36;k++){
  const a=k*Math.PI*2/36;
  const diff=(u,v)=>Math.abs(Math.atan2(Math.sin(u-v),Math.cos(u-v)));
  if(diff(a,entryAngle)<.22||diff(a,seaAngle)<.23)continue;
  const [xx,zz]=radial(a,31);
  box(dark,xx,.66,zz,.18,.74,.18,a);
  box(glow,xx,1.05,zz,.22,.18,.22,a);
 }
 // The entry connects to the existing road shoulder.
 function deck(a,r0,r1,w0,w1,h0,h1,mat){
  const c=Math.cos(a),s=Math.sin(a),p=[];
  for(const [r,w,h] of [[r0,w0,h0],[r1,w1,h1]])for(const side of [-1,1])
   p.push(c*r-s*w*side,h,s*r+c*w*side);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex([0,1,2,1,3,2]);geo.computeVertexNormals();add(geo,mat);
 }
 deck(entryAngle,30.8,42,3.2,3.2,.28,entryY-y,pave);
 for(let k=0;k<=12;k++){
  const r=32+k*.78,[xx,zz]=radial(entryAngle,r);
  const h=.28+(entryY-y-.28)*Math.max(0,Math.min(1,(r-30.8)/11.2));
  box(bronze,xx,h+.018,zz,.045,.035,6.15,entryAngle);
 }
 // A broad, supported viewing pier points toward the open water.
 deck(seaAngle,29.5,44,3.5,4.2,.28,.28,ivory);
 const c=Math.cos(seaAngle),s=Math.sin(seaAngle);
 const point=(r,w)=>[c*r-s*w,s*r+c*w];
 for(let k=0;k<=18;k++){
  const r=32+k*.64,[xx,zz]=point(r,0);
  box(pave,xx,.30,zz,.06,.035,7.0+(r-32)*.09,seaAngle);
 }
 for(const r of [35,40,43])for(const side of [-1,1]){
  const [xx,zz]=point(r,side*2.9);
  box(stone,xx,-3.2,zz,.65,6.8,.65,seaAngle);
 }
 for(const side of [-1,1]){
  for(let k=0;k<=6;k++){
   const r=32.2+k*1.9,w=side*(3.5+(r-32)*.048),[xx,zz]=point(r,w);
   box(bronze,xx,.9,zz,.13,1.24,.13,seaAngle);
  }
  const [xx,zz]=point(38,side*3.8);
  box(bronze,xx,1.52,zz,11.8,.13,.13,seaAngle);
  box(glass,xx,.94,zz,11.8,.93,.055,seaAngle);
 }
 const [tipX,tipZ]=point(44,0);
 box(bronze,tipX,1.52,tipZ,.13,.13,8.4,seaAngle);
 box(glass,tipX,.94,tipZ,.055,.93,8.4,seaAngle);
 box(stone,34.2,.48,-5.7,.8,.4,4.7);
 for(const zz of [-7.2,-4.2])box(bronze,34.2,1.03,zz,.14,1.1,.14);
 for(const [mat,matrices] of batches){
  const inst=new T.InstancedMesh(cube,mat,matrices.length);
  matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.receiveShadow=true;group.add(inst);
 }
 // Sign faces the road, so the entrance is easy to find.
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=160;
 const ctx=canvas.getContext('2d');function draw(){ctx.fillStyle='#263b40';ctx.fillRect(0,0,512,160);
 ctx.strokeStyle='#d6ad68';ctx.lineWidth=8;ctx.strokeRect(6,6,500,148);
 ctx.fillStyle='#f2dfb9';ctx.font='bold 54px system-ui';ctx.textAlign='center';ctx.fillText(window.GameI18n.t('ساحة اللؤلؤة','Pearl Plaza'),256,100)}
 const texture=window.GameI18n.bindCanvas(new T.CanvasTexture(canvas),draw);
 const sign=add(new T.PlaneGeometry(4.5,1.4),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));
 sign.position.set(34.25,1.55,-5.7);sign.rotation.y=Math.PI/2;
 window.landmarkSurface=(xx,zz)=>{
  const dx=xx-x,dz=zz-z,d=Math.hypot(dx,dz);
  const along=dx*Math.cos(entryAngle)+dz*Math.sin(entryAngle),across=-dx*Math.sin(entryAngle)+dz*Math.cos(entryAngle);
  if(along>=30.8&&along<=42&&Math.abs(across)<=3.2)
   return y+.28+(entryY-y-.28)*(along-30.8)/11.2;
  const seaAlong=dx*c+dz*s,seaAcross=-dx*s+dz*c;
  if(seaAlong>=29.5&&seaAlong<=44&&Math.abs(seaAcross)<=3.5+(seaAlong-29.5)*.7/14.5)return y+.28;
  if(d>32)return null;
  if(d<6)return y+1.33;
  if(d<6.7)return y+1.05;
  if(d<7.3)return y+.82;
  if(d<8)return y+.58;
  return y+.28;
 };
 OB.push([x,z,5.8]);POI.push(['برج اللؤلؤة · ساحة الإطلالة',x+40,z]);
 return loadGLBFile('./assets/GatheringLandmark.glb').then(g=>{
  group.add(g.scene);g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  const light=new T.PointLight(0x37ffdf,110,32);light.position.set(0,2,0);group.add(light);
 }).catch(e=>console.warn('Landmark could not be loaded',e));
};
