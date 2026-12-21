window.createHarbor = function({THREE,scene}) {
  const materials=new Map();
  function mat(c,extra={}) {
    const key=c+JSON.stringify(extra);
    if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color:c,roughness:.65,...extra}));
    return materials.get(key);
  }
  const hullMat=mat(0x294b62),deckMat=mat(0xbcb5a1),white=mat(0xe0dfd2);
  const glass=mat(0x284a60,{metalness:.45,roughness:.25}),rail=mat(0x9caeb1,{metalness:.6});
  const orange=mat(0xd37b34),wood=mat(0x9d8060),dark=mat(0x36454d);
  function mesh(g,m,x,y,z,parent) {
    const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  const cube=new THREE.BoxGeometry(1,1,1);
  function box(p,m,x,y,z,w,h,d){const o=mesh(cube,m,x,y,z,p);o.scale.set(w,h,d);return o}
  function ship(length,beam,ferry) {
    const p=new THREE.Group();scene.add(p);
    const sections=[[-.5,.72],[-.44,.95],[-.25,1],[.15,1],[.34,.76],[.46,.36],[.5,.025]];
    const v=[],side=[],top=[];
    for(const [z,w] of sections) {
      const b=beam*w/2;
      v.push(-b*.58,-3.2,z*length,-b,2.3,z*length,b,2.3,z*length,b*.58,-3.2,z*length);
    }
    for(let i=0;i<sections.length-1;i++){
      const a=i*4,b=a+4;
      side.push(a,b,a+1,a+1,b,b+1,a+2,b+2,a+3,a+3,b+2,b+3,a+3,b+3,a,a,b+3,b);
      top.push(a+1,b+1,a+2,a+2,b+1,b+2);
    }
    side.push(0,1,2,0,2,3);
    function surface(idx,material) {
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
      g.setIndex(idx);g.computeVertexNormals();mesh(g,material,0,0,0,p);
    }
    surface(side,hullMat);surface(top,deckMat);
    const cabinLength=length*(ferry?.66:.34),cabinZ=ferry?-length*.05:length*.13;
    const levels=ferry?3:4;
    for(let k=0;k<levels;k++){
      const y=2.35+k*2.05,w=beam*(.82-k*.055),d=cabinLength*(1-k*.055);
      box(p,white,0,y+.95,cabinZ,w,1.9,d);
      box(p,deckMat,0,y+1.96,cabinZ,w+.55,.15,d+.5);
      for(const side of [-1,1])for(let z=-d/2+.8;z<d/2-.5;z+=1.5)
        box(p,glass,side*(w/2+.015),y+1.05,cabinZ+z,.045,.72,1.05);
      box(p,glass,0,y+1.08,cabinZ+d/2+.015,w*.78,.75,.04);
    }
    const roof=2.35+levels*2.05;
    mesh(new THREE.CylinderGeometry(.8,1.05,2.2,12),orange,0,roof+1,cabinZ-length*.12,p);
    mesh(new THREE.CylinderGeometry(.85,.85,.35,12),dark,0,roof+2.1,cabinZ-length*.12,p);
    mesh(new THREE.CylinderGeometry(.06,.1,3.5,8),rail,0,roof+1.7,cabinZ+length*.08,p);
    for(const s of [-1,1]){
      const x=s*beam*.45;
      box(p,rail,x,3.25,-length*.08,.07,.07,length*.71);
      for(let z=-length*.42;z<length*.27;z+=2.5)box(p,rail,x,2.78,z,.07,.95,.07);
      for(let z=-length*.3;z<length*.12;z+=length*.15){
        const life=mesh(new THREE.SphereGeometry(1,10,6),orange,s*beam*.43,4.1,z,p);
        life.scale.set(.48,.52,1.1);
      }
    }
    const wake=mesh(new THREE.PlaneGeometry(beam*.8,length*.55).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({color:0xc8ece7,transparent:true,opacity:.17,depthWrite:false,side:THREE.DoubleSide}),
      0,.04,-length*.75,p);
    const boxes=new Map();
    for(const o of [...p.children])if(o.geometry===cube){
      let list=boxes.get(o.material);if(!list)boxes.set(o.material,list=[]);
      o.updateMatrix();list.push(o.matrix.clone());p.remove(o);
    }
    for(const [material,matrices] of boxes){
      const batch=new THREE.InstancedMesh(cube,material,matrices.length);
      matrices.forEach((m,i)=>batch.setMatrixAt(i,m));batch.instanceMatrix.needsUpdate=true;p.add(batch);
    }
    return p;
  }
  // Piers connect to the coastal walk.
  for(const z of [397,505]){
    box(scene,wood,614,1.48,z,48,.35,7);
    for(let x=594;x<=636;x+=7)for(const side of [-1,1]){
      mesh(new THREE.CylinderGeometry(.24,.32,5,8),dark,x,-.9,z+side*2.8,scene);
      box(scene,rail,x,2.05,z+side*3.35,.09,.95,.09);
    }
    for(const side of [-1,1])box(scene,rail,615,2.5,z+side*3.35,44,.07,.07);
  }
  for(const x of [402,525]){
    box(scene,wood,x,1.48,614,7,.35,48);
    for(let z=594;z<=636;z+=7)for(const side of [-1,1]){
      mesh(new THREE.CylinderGeometry(.24,.32,5,8),dark,x+side*2.8,-.9,z,scene);
      box(scene,rail,x+side*3.35,2.05,z,.09,.95,.09);
    }
    for(const side of [-1,1])box(scene,rail,x+side*3.35,2.5,615,.07,.07,44);
  }
  // Navigation buoys and lamps mark the harbor approaches.
  const buoyPositions=[[660,375],[660,425],[660,480],[660,535],[380,660],[430,660],[500,660],[550,660]];
  const red=mat(0xc65842),green=mat(0x39816e),lamp=mat(0xffdf93,{emissive:0xd7a64d,emissiveIntensity:.55});
  buoyPositions.forEach(([x,z],i)=>{
    const color=i%2?green:red;
    mesh(new THREE.CylinderGeometry(.65,1.15,.65,12),color,x,.25,z,scene);
    mesh(new THREE.CylinderGeometry(.1,.18,2,8),color,x,1.4,z,scene);
    mesh(new THREE.SphereGeometry(.19,8,6),lamp,x,2.45,z,scene);
  });
  for(const z of [397,505])for(let x=596;x<=634;x+=9)
    for(const side of [-1,1])box(scene,lamp,x,2.55,z+side*3.35,.14,.13,.14);
  for(const x of [402,525])for(let z=596;z<=634;z+=9)
    for(const side of [-1,1])box(scene,lamp,x+side*3.35,2.55,z,.14,.13,.14);
  const east=ship(32,8,true),south=ship(35,8,true);
  const cargo=ship(75,15,false),liner=ship(58,13,true);
  cargo.position.set(785,0,445);cargo.rotation.y=.12;
  liner.position.set(465,0,790);liner.rotation.y=Math.PI/2;
  function step(t){
    const a=t*.025,b=t*.021;
    const dx=-12*Math.sin(a),dz=95*Math.cos(a);
    east.position.set(687+12*Math.cos(a),Math.sin(t*1.3)*.06,450+95*Math.sin(a));
    east.rotation.y=Math.atan2(dx,dz);
    south.position.set(460+90*Math.sin(b),Math.sin(t*1.2)*.06,686+10*Math.cos(b));
    south.rotation.y=Math.atan2(90*Math.cos(b),-10*Math.sin(b));
  }
  step(0);return step;
};
