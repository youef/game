// The grocery's model uses Blender's original origin. All collision coordinates
// are in glTF X/Z units before the district scale is applied.
window.addArabicGrocery = function addArabicGrocery({THREE, city, loadGLBFile,
  cityBoxes, cityDoors, cityPlaces, standard}, x, z, base) {
  const sx=22/8.1119, sy=1.65, sz=21/8.1383;
  const ox=x+.118*sx, oz=z-.295*sz;
  const X=v=>ox+v*sx, Z=v=>oz+v*sz;
  const collider=(cx,cz,w,d,camera=true)=>
    cityBoxes.push({x:X(cx),z:Z(cz),w:w*sx,d:d*sz,camera});
  // Exterior walls leave the entrance clear.
  collider(-3.95,-.28,.16,6.98);
  collider(3.74,-.28,.16,6.98);
  collider(-.098,-3.70,7.84,.15);
  collider((-4.03-1.103)/2,3.208,4.03-1.103,.15);
  collider((.907+3.82)/2,3.208,3.82-.907,.15);
  // Keep the third-person camera in front of the projecting fascia.
  cityBoxes.push({x:X(-.1),z:Z(3.21),w:7.9*sx,d:.16*sz,camera:true,cameraOnly:true});

  const width=2.01*sx, hx=X(-1.103), doorZ=Z(3.129);
  const frame=standard(0xc9a15b,.32,.55);
  const glass=new THREE.MeshPhongMaterial({color:0x9bc6c2,transparent:true,
    opacity:.27,shininess:65,side:THREE.DoubleSide,depthWrite:false});
  const hinge=new THREE.Group();
  hinge.position.set(hx,base,doorZ);
  function part(mat,px,py,pz,w,h,d) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
    mesh.position.set(px,py,pz);hinge.add(mesh);
  }
  const height=1.51*sy;
  part(glass,width/2,height/2,0,width-.12,height-.12,.045);
  for(const px of [.035,width/2,width-.035])part(frame,px,height/2,0,.07,height,.09);
  for(const py of [.045,height-.045])part(frame,width/2,py,0,width,.09,.09);
  part(frame,width-.18,height*.48,0,.09,.55,.23);
  city.add(hinge);
  cityDoors.push({x:hx+width/2,z:doorZ,hx,width,mesh:hinge,angle:0,
    open:false,swing:1,name:'بقالة الواحة'});
  window.grocerySpawn={x:hx+width/2,z:doorZ+2.3};
  cityPlaces.unshift(['بقالة الواحة',window.grocerySpawn.x,window.grocerySpawn.z]);

  function fallback() {
    const wall=standard(0xc6b7a1,.85), wood=standard(0x846044,.7);
    const g=new THREE.Group();g.position.set(ox,base,oz);g.scale.set(sx,sy,sz);
    function block(mat,px,py,pz,w,h,d) {
      const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
      m.position.set(px,py,pz);g.add(m);
    }
    block(wall,-3.95,1.5,-.28,.16,3,6.98);
    block(wall,3.74,1.5,-.28,.16,3,6.98);
    block(wall,-.098,1.5,-3.70,7.84,3,.15);
    block(wall,(-4.03-1.103)/2,1.5,3.208,4.03-1.103,3,.15);
    block(wall,(.907+3.82)/2,1.5,3.208,3.82-.907,3,.15);
    block(wall,-.098,2.3,3.208,2.01,1.4,.15);
    block(wall,-.098,2.95,0,7.84,.1,7.5);
    for(const px of [-2.3,0,2.3])for(const py of [.2,.65,1.1])
      block(wood,px,py,0,.65,.12,3);
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');function draw(){ctx.fillStyle='#104438';ctx.fillRect(0,0,512,128);
    ctx.direction='rtl';ctx.textAlign='center';ctx.font='bold 62px sans-serif';
    ctx.fillStyle='#ffe8b6';ctx.fillText(window.GameI18n.t('بقالة الواحة','Oasis Grocery'),256,85)}
    const texture=window.GameI18n.bindCanvas(new THREE.CanvasTexture(c),draw);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.2,.55),
      new THREE.MeshBasicMaterial({map:texture}));
    sign.position.set(-.1,2.06,3.31);g.add(sign);city.add(g);
  }
  let started=false;
  window.updateArabicGrocery=(px,pz)=>{
    if(started||Math.hypot(px-x,pz-z)>150)return;
    started=true;
    // The detailed shop has hundreds of thousands of triangles. Touch devices
    // use the built-in storefront and the same collision layout.
    if(window.frontierMobile){
      fallback();
      fetch('./assets/models/arabic-grocery-colliders.json').then(r=>r.json())
        .then(rects=>{for(const [cx,cz,w,d] of rects)collider(cx,cz,w,d,true)})
        .catch(()=>{for(const px of [-2.3,0,2.3])collider(px,0,.65,3)});
      return;
    }
    Promise.all([
    loadGLBFile('./assets/models/arabic-grocery.glb'),
    fetch('./assets/models/arabic-grocery-colliders.json').then(r=>{
      if(!r.ok)throw Error('Grocery collisions: '+r.status);
      return r.json();
    })
  ]).then(([gltf,rects])=>{
    const model=gltf.scene;
    model.position.set(ox,base,oz);model.scale.set(sx,sy,sz);
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    city.add(model);
    for(const [cx,cz,w,d] of rects)collider(cx,cz,w,d,true);
    }).catch(error=>{
    console.warn('Grocery model could not be loaded',error);
    fallback();
    for(const px of [-2.3,0,2.3])collider(px,0,.65,3);
    });
  };
};
