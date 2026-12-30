// One dial texture for all four elevations. Redraw only when Riyadh's minute changes.
window.installArar=function({T,world,ring,ringY,loadGLBFile,OB,POI,nightLighting,angle}){
 const root=new T.Group();
 root.position.set(ring.x,ringY,ring.z);
 root.rotation.y=-angle+Math.PI/4;
 world.add(root);
 const entry={x:ring.x+Math.cos(angle+Math.PI)*17.65,z:ring.z+Math.sin(angle+Math.PI)*17.65};
 POI.push(['دوار الساعة · عرعر',entry.x,entry.z]);
 OB.push([ring.x,ring.z,1.37]);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4+Math.PI/8+root.rotation.y;
  const x=ring.x+6.69*Math.sin(a),z=ring.z+6.69*Math.cos(a);
  OB.push([x,z,.145]);
  nightLighting?.register(x,ringY+2.84,z,7,'arar',.8);
 }
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d'),map=new T.CanvasTexture(canvas);
 map.encoding=T.sRGBEncoding;map.anisotropy=4;
 const dial=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffdfac});
 let minute=-1;
 function tick(light,now=Date.now()){
  dial.emissiveIntensity=.18+light*1.25;
  const t=Math.floor(now/60000)+180;
  if(t===minute)return;
  minute=t;
  ctx.save();ctx.translate(256,256);
  ctx.fillStyle='#ede6cf';ctx.fillRect(-256,-256,512,512);
  ctx.strokeStyle=ctx.fillStyle='#181d25';
  for(const r of [245,214,146,139]){
   ctx.lineWidth=r===245?9:3;ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke();
  }
  ctx.font='bold 46px Georgia,serif';ctx.textAlign='center';ctx.textBaseline='middle';
  for(let i=0;i<60;i++){
   const a=i*Math.PI/30;
   ctx.save();ctx.rotate(a);ctx.fillRect(-2,-235,i%5?4:8,i%5?11:21);ctx.restore();
   if(i%5===0)ctx.fillText(i/5||12,181*Math.sin(a),-181*Math.cos(a));
  }
  function hand(a,h,w){
   ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(0,-h);ctx.lineTo(w,-h*.69);
   ctx.lineTo(w*.46,31);ctx.lineTo(-w*.46,31);ctx.lineTo(-w,-h*.69);ctx.fill();ctx.restore();
  }
  hand(t%720*Math.PI/360,134,14);hand(t%60*Math.PI/30,206,9);
  ctx.fillStyle='#b68539';ctx.beginPath();ctx.arc(0,0,13,0,7);ctx.fill();ctx.restore();
  map.needsUpdate=true;
 }
 tick(0);
 const ready=loadGLBFile('./assets/Arar.glb').then(({scene})=>{
  for(const name of ["DisplayRoad","DisplayDial"])scene.remove(scene.getObjectByName(name));
  root.add(scene);
  scene.traverse(o=>{
   if(!o.isMesh)return;
   const m=o.material;
   o.receiveShadow=true;o.castShadow=!window.frontierMobile;
   if(m.name==='Arar light'){m.emissive.setHex(0xffba58);nightLighting?.glow(m)}
   if(m.name==='Arar stone')nightLighting?.ground(m);
  });
  const face=new T.PlaneGeometry(1.01,1.04);
  for(let i=0;i<4;i++){
   const panel=new T.Mesh(face,dial),a=i*Math.PI/2;
   panel.rotation.y=a;panel.position.set(1.44*Math.sin(a),9.93,1.44*Math.cos(a));root.add(panel);
  }
  const sign=document.createElement('canvas');sign.width=256;sign.height=512;
  const c=sign.getContext('2d');c.fillStyle='#f3d188';c.textAlign='center';
  c.strokeStyle='#dbac53';c.lineWidth=5;c.strokeRect(10,10,236,492);
  c.font='bold 48px sans-serif';c.fillText('ميدان',128,115);c.fillText('الملك',128,195);
  c.fillText('عبدالعزيز',128,272);c.font='bold 68px sans-serif';c.fillText('عرعر',128,422);
  const plaque=new T.Mesh(new T.PlaneGeometry(.62,1.39),new T.MeshBasicMaterial({map:new T.CanvasTexture(sign),transparent:true}));
  plaque.position.set(0,1.88,1.101);root.add(plaque);
  const back=plaque.clone();back.rotation.y=Math.PI;back.position.z*=-1;root.add(back);
 }).catch(e=>console.warn('Arar landmark',e));
 return {tick,ready,entry,ring,root};
};
