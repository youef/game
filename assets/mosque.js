window.addArarMosque=function({city,cityDoors,cityBoxes,cityPlaces,loadGLBFile},x,y,z){
 const name='جامع الأمير عبدالله بن مساعد';
 cityPlaces.push([name,x,z+15]);
 const T=THREE;
 const scale=.77;
 loadGLBFile('./assets/arar-mosque.glb?v=parcel').then(({scene:hall})=>{
  hall.scale.setScalar(scale);
  let plan;
  hall.position.set(x,y,z);
  hall.traverse(o=>{
   if(o.userData.sitePlan)plan=JSON.parse(o.userData.sitePlan);
   if(!o.isMesh)return;
   if(o.material.name==='fff7d6')o.material.emissive.setHex(0xffedc5);
   if(o.material.name==='c69237')o.material.metalness=.42;
   o.receiveShadow=true;
  });
  const plate=document.createElement('canvas');
  plate.width=1024;plate.height=384;
  const ctx=plate.getContext('2d');
  ctx.direction='rtl';ctx.textAlign='center';ctx.fillStyle='#361d18';
  ctx.font='bold 74px sans-serif';
  ctx.fillText('جامع سمو الأمير',512,145,950);
  ctx.fillText('عبدالله بن عبدالعزيز بن مساعد',512,265,966);
  const sign=new T.Mesh(new T.PlaneGeometry(7.7,2.9),new T.MeshBasicMaterial({map:new T.CanvasTexture(plate),transparent:true}));
  sign.position.set(0,6.15,13.19);hall.add(sign);
  city.add(hall);
  const wall=(a,b,w,d)=>cityBoxes.push({x:x+a*scale,z:z+b*scale,w:w*scale,d:d*scale,camera:true});
  wall(0,-11,31,.4);wall(2.8,-9.5,1.32,2);
  const [outline,blocks]=plan;
  for(const block of blocks)wall(...block);
  // Approximate angled walls with short overlapping camera and movement blockers.
  for(let i=1;i<outline.length;i++){
   const [a,b]=outline[i-1],[u,v]=outline[i];
   const n=Math.ceil(Math.hypot(u-a,v-b)/.55);
   for(let j=0;j<n;j++){
    const t=(j+.5)/n;
    wall(a+(u-a)*t,b+(v-b)*t,.48+Math.abs(u-a)/n,.48+Math.abs(v-b)/n);
   }
  }
  for(const s of [-1,1]){
   wall(s*4,15,.72,.72);
   wall(s*15.5,0,.42,22);wall(s*8.5,11,14,.42);
   wall(s*10,11,3.1,3.1);wall(s*3.55,12.7,.8,.8);
   for(const a of [5.6,12.8])for(const b of [-5.6,5.6])wall(s*a,b,1.28,1.28);
  }
  const hinge=new T.Group();
  hinge.scale.setScalar(scale);
  hinge.position.set(x-1.5*scale,y,z+11*scale);
  const part=(a,b,w,h,d,color)=>{
   const p=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));
   p.position.set(a,b,0);hinge.add(p);
  };
  part(1.5,2,2.98,4,.14,0x54291c);
  for(const a of [.78,2.22])for(const b of [1,3]){
   part(a,b,1.23,1.74,.17,0xc29143);
   part(a,b,1.15,1.66,.19,0x804226);
  }
  part(2.74,1.47,.08,.53,.35,0xe9b852);
  city.add(hinge);
  cityDoors.push({x,z:hinge.position.z,hx:hinge.position.x,width:3*scale,mesh:hinge,angle:0,open:false,name,swing:1});
 }).catch(error=>console.warn('Mosque loading failed',error));
};
