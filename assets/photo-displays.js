window.createPhotoDisplays = function({THREE,scene,CITY,roads,roadWidth,hAt,isW,OB}) {
  const ratios=[1448/1086,1,900/1600];
  const textures=ratios.map((_,i)=>{
    const t=new THREE.TextureLoader().load('./assets/photos/photo-'+(i+1)+'.jpg');
    t.encoding=THREE.sRGBEncoding;
    // Keep every billboard and vehicle ad visible; use lighter texture filtering on touch devices.
    const touchDevice=(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches)||/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    t.anisotropy=touchDevice?2:4;return t;
  });
  const photos=textures.map(map=>new THREE.MeshStandardMaterial({
    map,roughness:.72,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2
  }));
  const stickers=textures.map(map=>new THREE.MeshBasicMaterial({
    map,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3
  }));
  const frameMat=new THREE.MeshStandardMaterial({color:0x344b54,metalness:.48,roughness:.43});
  const trimMat=new THREE.MeshStandardMaterial({color:0xb49b67,metalness:.5,roughness:.4});
  const cube=new THREE.BoxGeometry(1,1,1);
  function box(parent,mat,x,y,z,w,h,d){
    const m=new THREE.Mesh(cube,mat);m.position.set(x,y,z);m.scale.set(w,h,d);
    parent.add(m);return m;
  }
  function board(x,z,angle,id,large){
    const y=hAt(x,z),group=new THREE.Group(),ratio=ratios[id];
    group.position.set(x,y,z);group.rotation.y=angle;scene.add(group);
    const maxW=large?6:3.1,maxH=large?4.2:3.4;
    const w=Math.min(maxW,maxH*ratio),h=w/ratio,bottom=large?2.7:1.05;
    const cy=bottom+h/2;
    for(const side of [-1,1]){
      box(group,frameMat,side*w*.32,bottom/2,0,.16,bottom,.19);
      box(group,frameMat,side*w*.32,.10,0,.55,.2,.55);
    }
    box(group,frameMat,0,cy,0,w+.36,h+.36,.19);
    box(group,trimMat,0,cy,.105,w+.13,h+.13,.04);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),photos[id]);
    face.position.set(0,cy,.13);group.add(face);
    const back=new THREE.Mesh(new THREE.PlaneGeometry(w,h),photos[id]);
    back.rotation.y=Math.PI;back.position.set(0,cy,-.105);group.add(back);
    OB.push([x,z,Math.max(.6,w*.28)]);
  }
  // Framed pictures along the corniche.
  [440,452,464].forEach((x,i)=>board(x,578,Math.PI,i,false));
  // Large, two-sided city advertisements.
  [365,490,555].forEach((x,i)=>board(x,581,Math.PI,i,true));
  [370,435,525].forEach((z,i)=>board(600,z,-Math.PI/2,(i+1)%3,true));
  let next=0;
  for(const rd of roads){
    for(const f of [.3,.67]){
      const p=rd[Math.floor((rd.length-1)*f)];if(!p||p.bridge||!Number.isFinite(p.tx))continue;
      const off=roadWidth(rd)+5,x=p.x+p.tz*off,z=p.z-p.tx*off;
      if(isW(x,z)||OB.some(q=>Math.hypot(x-q[0],z-q[1])<q[2]+4))continue;
      if(Math.abs(x)>620||Math.abs(z)>620)continue;
      board(x,z,Math.atan2(-p.tx,-p.tz),next++%3,true);
    }
  }
  const decorated=new WeakSet(),v=new THREE.Vector3(),matrix=new THREE.Matrix4();
  function decorate(car){
    if(decorated.has(car))return;
    car.updateMatrixWorld(true);
    const inv=car.matrixWorld.clone().invert(),bounds=new THREE.Box3(),glass=[],roof=[];
    car.traverse(o=>{
      if(!o.isMesh||!o.geometry?.attributes.position)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      matrix.multiplyMatrices(inv,o.matrixWorld);
      bounds.union(o.geometry.boundingBox.clone().applyMatrix4(matrix));
      const mats=Array.isArray(o.material)?o.material:[o.material];
      if(mats.some(m=>m&&/glass|window|glazing|windscreen/i.test(m.name)&&!/light|mirror|gauge|engine/i.test(m.name)))
        glass.push(o);
    });
    if(bounds.isEmpty())return;
    const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
    const sides=[[],[]];
    for(const o of glass){
      const p=o.geometry.attributes.position;matrix.multiplyMatrices(inv,o.matrixWorld);
      for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/1200))){
        v.fromBufferAttribute(p,i).applyMatrix4(matrix);
        if(v.y<bounds.min.y+size.y*.43||v.y>bounds.min.y+size.y*.94||
          Math.abs(v.x-center.x)<size.x*.29||Math.abs(v.z-center.z)>size.z*.43)continue;
        sides[v.x>center.x?1:0].push([v.x,v.y,v.z]);
      }
    }
    function getRoof(){
      if(roof.length)return roof;
      car.traverse(o=>{
        if(!o.isMesh||!o.geometry?.attributes.position)return;
        const p=o.geometry.attributes.position;matrix.multiplyMatrices(inv,o.matrixWorld);
        for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/600))){
          v.fromBufferAttribute(p,i).applyMatrix4(matrix);
          if(v.y>bounds.min.y+size.y*.83&&Math.abs(v.x-center.x)<size.x*.38)roof.push(v.z);
        }
      });
      roof.sort((a,b)=>a-b);
      return roof;
    }
    for(let side=0;side<2;side++){
      const pts=sides[side];
      const sign=side?1:-1;
      if(pts.length<8){
        getRoof();
        const z=roof.length?roof[Math.floor(roof.length*.5)]:center.z;
        const normal=new THREE.Vector3(sign,.18,0).normalize();
        const right=new THREE.Vector3(0,1,0).cross(normal).normalize();
        const up=normal.clone().cross(right).normalize();
        const id=(next+side)%3,ratio=ratios[id],w=Math.min(.42,size.z*.11,.24*ratio);
        const sticker=new THREE.Mesh(new THREE.PlaneGeometry(w,w/ratio),stickers[id]);
        sticker.position.set(center.x+sign*size.x*.40,bounds.min.y+size.y*.72,z-size.z*.035);
        sticker.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,normal));
        car.add(sticker);continue;
      }
      const ys=pts.map(p=>p[1]).sort((a,b)=>a-b),zs=pts.map(p=>p[2]).sort((a,b)=>a-b);
      const loY=ys[Math.floor(ys.length*.15)],hiY=ys[Math.floor(ys.length*.85)];
      const loZ=zs[Math.floor(zs.length*.15)],hiZ=zs[Math.floor(zs.length*.85)];
      const y=(loY+hiY)/2,z=(loZ+hiZ)/2;
      const subset=pts.filter(p=>p[1]>=loY&&p[1]<=hiY&&p[2]>=loZ&&p[2]<=hiZ);
      if(!subset.length)continue;
      let mx=0,my=0,mz=0;for(const p of subset){mx+=p[0];my+=p[1];mz+=p[2]}
      mx/=subset.length;my/=subset.length;mz/=subset.length;
      let yy=0,zz=0,yz=0,xy=0,xz=0;
      for(const p of subset){const dy=p[1]-my,dz=p[2]-mz,dx=p[0]-mx;
        yy+=dy*dy;zz+=dz*dz;yz+=dy*dz;xy+=dx*dy;xz+=dx*dz}
      const det=yy*zz-yz*yz;
      const ay=det>1e-8?Math.max(-1,Math.min(1,(xy*zz-xz*yz)/det)):0;
      const az=det>1e-8?Math.max(-1,Math.min(1,(xz*yy-xy*yz)/det)):0;
      const normal=new THREE.Vector3(sign,-sign*ay,-sign*az).normalize();
      const right=new THREE.Vector3(0,1,0).cross(normal).normalize();
      const up=normal.clone().cross(right).normalize();
      const basis=new THREE.Matrix4().makeBasis(right,up,normal);
      const id=(next+side)%3,ratio=ratios[id];
      const maxW=Math.min(.58,(hiZ-loZ)*.48),maxH=Math.min(.36,(hiY-loY)*.60);
      const w=Math.min(maxW,maxH*ratio),h=w/ratio;
      if(w<.12||h<.08){
        getRoof();
        const rz=roof.length?roof[Math.floor(roof.length*.5)] : center.z;
        const normal=new THREE.Vector3(sign,.18,0).normalize();
        const right=new THREE.Vector3(0,1,0).cross(normal).normalize();
        const up=normal.clone().cross(right).normalize();
        const width=Math.min(.42,size.z*.11,.24*ratio);
        const sticker=new THREE.Mesh(new THREE.PlaneGeometry(width,width/ratio),stickers[id]);
        sticker.position.set(center.x+sign*size.x*.40,bounds.min.y+size.y*.72,rz-size.z*.035);
        sticker.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,normal));
        car.add(sticker);continue;
      }
      const sticker=new THREE.Mesh(new THREE.PlaneGeometry(w,h),stickers[id]);
      sticker.position.set(mx+ay*(y-my)+az*(z-mz)+sign*.018,y,z);
      sticker.quaternion.setFromRotationMatrix(basis);car.add(sticker);
    }
    decorated.add(car);next++;
  }
  return {decorate};
};
