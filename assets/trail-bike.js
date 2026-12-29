// Bicycle faces local +Z. Each wheel spins about its local X axle.
window.createTrailBike=function(T){
 const bike=new T.Group();bike.userData.worldModelId='trail-bike';
 const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const enamel=new T.MeshPhysicalMaterial({color:0x129e96,metalness:.42,roughness:.24,clearcoat:.92,clearcoatRoughness:.14}),rubber=finish(0x20272a,.05,.85),alloy=finish(0xcad4d7,.68,.21),gold=finish(0xe8ac47,.58,.34);
 const tube=new T.CylinderGeometry(1,1,1,14),up=new T.Vector3(0,1,0);
 function rod(parent,from,to,radius,mat){
  const a=new T.Vector3(...from),b=new T.Vector3(...to),delta=b.clone().sub(a);
  const mesh=new T.Mesh(tube,mat);mesh.position.copy(a).lerp(b,.5);
  mesh.scale.set(radius,delta.length(),radius);mesh.quaternion.setFromUnitVectors(up,delta.normalize());parent.add(mesh);
 }
 function pad(parent,x,y,z,w,h,d,mat){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 }
 const front=new T.Group();front.name='fork';front.position.set(0,.36,.61);bike.add(front);
 for(const [parent,z,name] of [[front,0,'front-rim'],[bike,-.62,'rear-rim']]){
  const wheel=new T.Group();wheel.name=name;wheel.position.set(0,parent===front?0:.36,z);parent.add(wheel);
  for(const [radius,width,mat] of [[.325,.036,rubber],[.288,.014,alloy]]){
   const ring=new T.Mesh(new T.TorusGeometry(radius,width,8,36),mat);ring.rotation.y=Math.PI/2;wheel.add(ring);
  }
  const tread=new T.InstancedMesh(new T.BoxGeometry(.034,.012,.028),rubber,64);
  const stamp=new T.Object3D();
  for(let i=0;i<64;i++){
   const angle=i*Math.PI/32,side=i%2?1:-1;
   stamp.position.set(side*.016,.356*Math.cos(angle),.356*Math.sin(angle));
   stamp.rotation.set(angle,side*.38,0);stamp.updateMatrix();tread.setMatrixAt(i,stamp.matrix);
  }
  wheel.add(tread);
  const rotor=new T.Mesh(new T.RingGeometry(.071,.092,24),alloy);
  rotor.rotation.y=Math.PI/2;rotor.position.x=.052;wheel.add(rotor);
  for(let n=0;n<6;n++){const a=n*Math.PI/3;rod(wheel,[.051,0,0],[.051,.08*Math.cos(a),.08*Math.sin(a)],.006,alloy)}
  pad(wheel,0,.22,.04,.018,.065,.018,gold);
  for(let i=0;i<12;i++){const a=i*Math.PI/6;rod(wheel,[i%2?.035:-.035,0,0],[0,.286*Math.cos(a),.286*Math.sin(a)],.0035,alloy)}
  rod(wheel,[-.075,0,0],[.075,0,0],.028,gold);
 }
 const bottom=[0,.34,-.05],seat=[0,.83,-.25],head=[0,.83,.36];
 rod(bike,bottom,seat,.032,enamel);rod(bike,seat,head,.027,enamel);rod(bike,bottom,head,.042,enamel);
 for(const side of [-1,1]){
  const rear=[side*.07,.36,-.62];rod(bike,rear,seat,.017,enamel);rod(bike,rear,bottom,.022,enamel);
  rod(front,[side*.07,0,0],[side*.055,.47,-.25],.024,alloy);
 }
 rod(bike,seat,[0,.98,-.30],.019,alloy);const saddle=new T.Mesh(new T.SphereGeometry(1,16,10),rubber);
 saddle.position.set(0,.99,-.31);saddle.scale.set(.094,.043,.16);bike.add(saddle);
 rod(bike,[0,.98,-.30],[0,.987,-.14],.033,rubber);
 rod(bike,[0,.56,.14],[0,.62,.19],.045,gold);
 rod(front,[0,.45,-.24],[0,.70,-.17],.024,enamel);
 rod(front,[-.30,.69,-.20],[.30,.69,-.20],.015,alloy);
 for(const side of [-1,1])rod(front,[side*.21,.69,-.20],[side*.33,.69,-.20],.022,rubber);
 const crank=new T.Group();crank.name='crank';crank.position.set(...bottom);bike.add(crank);
 for(const side of [-1,1]){rod(crank,[side*.10,0,0],[side*.1,.15*side,0],.016,alloy);pad(crank,side*.14,.15*side,0,.11,.026,.09,gold).name=side<0?"left-pedal":"right-pedal"}
 rod(bike,[.095,.29,-.05],[.095,.33,-.62],.008,rubber);rod(bike,[.095,.41,-.05],[.095,.40,-.62],.008,rubber);
 // Turn the assembly around the headset, keeping the handlebar attached to the frame.
 const pivot=new T.Group();pivot.name='steering';pivot.position.set(...head);bike.add(pivot);
 pivot.add(front);front.position.sub(pivot.position);
 return bike;
};
