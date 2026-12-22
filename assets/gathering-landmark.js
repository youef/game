window.findGatheringSite=function({hAt,roadDist,isW,spawn}){
 // Relocate the landmark tower to the quiet eastern pocket of the small beach.
 // Keep the entire 25 m platform on dry, gently sloping ground.
 const target={x:580,z:520};
 let best=null;
 for(let x=target.x-15;x<=target.x+15;x+=2.5)for(let z=target.z-15;z<=target.z+15;z+=2.5){
  if(roadDist(x,z)<29||isW(x,z))continue;
  let lo=Infinity,hi=-Infinity,valid=true;
  for(let a=0;a<24;a++){
   const angle=a*Math.PI/12,xx=x+25*Math.cos(angle),zz=z+25*Math.sin(angle);
   if(isW(xx,zz)||roadDist(xx,zz)<8){valid=false;break}
   const h=hAt(xx,zz);lo=Math.min(lo,h);hi=Math.max(hi,h);
  }
  if(!valid||hi-lo>3.5)continue;
  const score=Math.hypot(x-target.x,z-target.z)+14*(hi-lo);
  if(!best||score<best.score)best={x,z,lo,hi,score};
 }
 return best;
};
window.installGatheringLandmark=function({THREE:T,scene,loadGLBFile,site,OB,tp,POI,S}){
 if(!site)return;
 const {x,z,lo,hi}=site,y=hi+.12;
 const group=new T.Group();group.position.set(x,y,z);scene.add(group);
 const base=new T.Mesh(new T.CylinderGeometry(24.95,25.2,Math.max(.4,y-lo+.5),64),
  new T.MeshStandardMaterial({color:0xb49a72}));
 base.position.y=-Math.max(.4,y-lo+.5)/2+.03;group.add(base);
 window.landmarkSurface=(xx,zz)=>{
  const d=Math.hypot(xx-x,zz-z);
  if(d>25)return null;
  if(d<6)return y+1.33;
  if(d<6.7)return y+1.05;
  if(d<7.3)return y+.82;
  if(d<8)return y+.58;
  return y+.28;
 };
 OB.push([x,z,5.8]);
 const entry=[x-17,z-17];
 POI.push(['برج الشاطئ الصغير',entry[0],entry[1]]);
 // Place the player immediately; do not wait for the distant GLB request.
 tp(entry[0],entry[1]);S.yaw=Math.atan2(entry[0]-x,entry[1]-z);S.face=S.fa=S.yaw+Math.PI;S.dist=20;S.pitch=.1;
 return loadGLBFile('./assets/GatheringLandmark.glb').then(g=>{
  group.add(g.scene);g.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  const light=new T.PointLight(0x37ffdf,110,32);light.position.set(0,2,0);group.add(light);
 }).catch(e=>console.warn('Landmark could not be loaded',e));
};
