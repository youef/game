// Three fixed displays. Vehicles and roads do not receive repeated advertisements.
window.createPhotoDisplays=function({THREE,scene,hAt,isW,decorClear,OB}){
 const frame=new THREE.MeshLambertMaterial({color:0x344b54});
 const trim=new THREE.MeshLambertMaterial({color:0xb49b67});
 const cube=new THREE.BoxGeometry(1,1,1),loader=new THREE.TextureLoader();
 const sites=[[440,578,Math.PI],[490,581,Math.PI],[600,525,-Math.PI/2]];
 let count=0;
 function box(group,mat,x,y,z,w,h,d){
  const m=new THREE.Mesh(cube,mat);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);
 }
 sites.forEach(([x,z,angle],id)=>{
  if(!decorClear(x,z,3)||isW(x,z)||OB.some(p=>Math.hypot(x-p[0],z-p[1])<p[2]+2))return;
  const group=new THREE.Group();group.position.set(x,hAt(x,z),z);group.rotation.y=angle;
  const ratio=[1448/1086,1,900/1600][id],h=3.4,w=h*ratio,cy=2+h/2;
  for(const side of [-1,1])box(group,frame,side*w*.32,1,0,.16,2,.19);
  box(group,frame,0,cy,0,w+.3,h+.3,.19);
  box(group,trim,0,cy,.105,w+.12,h+.12,.04);
  const map=loader.load('./assets/photos/photo-'+(id+1)+'.jpg');map.encoding=THREE.sRGBEncoding;map.anisotropy=1;
  const mat=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
  const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);face.position.set(0,cy,.14);group.add(face);
  const back=new THREE.Mesh(face.geometry,mat);back.rotation.y=Math.PI;back.position.set(0,cy,-.11);group.add(back);
  scene.add(group);OB.push([x,z,Math.max(.6,w*.28)]);count++;
 });
 return {decorate(){},count};
};
