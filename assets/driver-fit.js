// Fit the posed driver to the cabin in vehicle-local coordinates.
window.measureDriverFit = function(THREE,player,car) {
  if(car?.modelId==='qafar-truck'||car?.g?.userData.worldModelId==='qafar-truck'){const f=window.FrontierQafarTruck?.seatFit(THREE,player,car);if(f)return f}
  const inv=new THREE.Matrix4(),matrix=new THREE.Matrix4(),v=new THREE.Vector3();
  car.g.updateMatrixWorld(true);
  inv.copy(car.g.matrixWorld).invert();
  const carBox=new THREE.Box3(),roofPoints=[];
  const localBox=new THREE.Box3();
  car.g.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes.position)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    matrix.multiplyMatrices(inv,o.matrixWorld);
    localBox.copy(o.geometry.boundingBox).applyMatrix4(matrix);carBox.union(localBox);
  });
  if(carBox.isEmpty())return {scale:.7,x:0,passengerX:0,y:.3,z:0};
  const size=carBox.getSize(new THREE.Vector3()),center=carBox.getCenter(new THREE.Vector3());
  car.g.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes.position)return;
    const p=o.geometry.attributes.position;
    matrix.multiplyMatrices(inv,o.matrixWorld);
    for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/1800))){
      v.fromBufferAttribute(p,i).applyMatrix4(matrix);
      if(v.y>carBox.min.y+size.y*.82&&Math.abs(v.x-center.x)<size.x*.42)
        roofPoints.push([v.y,v.z]);
    }
  });
  let roofY=carBox.max.y,roofZ=center.z;
  if(roofPoints.length){
    const ys=roofPoints.map(p=>p[0]).sort((a,b)=>a-b);
    roofY=ys[Math.floor(ys.length*.5)];
    const zs=roofPoints.map(p=>p[1]).sort((a,b)=>a-b);
    roofZ=(zs[Math.floor(zs.length*.1)]+zs[Math.floor(zs.length*.9)])/2;
  }
  player.position.set(0,0,0);player.quaternion.identity();player.scale.setScalar(1);
  player.updateMatrixWorld(true);
  const body=new THREE.Box3();
  player.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes.position||!o.visible)return;
    // Hidden clothing, weapons, backpacks, parachutes and helmet meshes never
    // constrain the seated body dimensions. Only visible avatar layers count.
    if(/bag|pack|rank|chute|armor|helmet|vest|webbing|harness|weapon|tool|strap|grip|glove/i.test(o.name))return;
    let ancestor=o.parent;while(ancestor&&ancestor!==player){if(!ancestor.visible)return;ancestor=ancestor.parent}
    const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/2500))){
      if(o.isSkinnedMesh)o.boneTransform(i,v);else v.fromBufferAttribute(p,i);
      body.expandByPoint(v.applyMatrix4(o.matrixWorld));
    }
  });
  if(body.isEmpty())return {scale:.7,x:center.x,passengerX:center.x,y:carBox.min.y+size.y*.23,z:roofZ};
  const b=body.getSize(new THREE.Vector3()),bc=body.getCenter(new THREE.Vector3());
  const floor=carBox.min.y+size.y*.19,ceiling=roofY-Math.max(.038,size.y*.028);
  const scale=Math.max(.15,Math.min(1,(ceiling-floor)/Math.max(.1,b.y),
    size.x*.44/Math.max(.1,b.x),size.z*.43/Math.max(.1,b.z))*.99);
  const wheel=window.HeroHandMotion?.wheel(THREE,car),steering=wheel?car.g.worldToLocal(wheel.object.localToWorld(wheel.center.clone())):null;
  const driverX=steering&&Math.abs(steering.x-center.x)<size.x*.44?steering.x:center.x+size.x*.19;
  const seatZ=steering?Math.max(carBox.min.z+size.z*.22,Math.min(carBox.max.z-size.z*.22,steering.z-scale*.34)):roofZ+size.z*.035;
  return {scale,x:driverX-bc.x*scale,
    passengerX:center.x-size.x*.19-bc.x*scale,
    y:floor-body.min.y*scale,z:seatZ-bc.z*scale};
};
