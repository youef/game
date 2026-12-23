// Place the browser-sized models exported by blender/import-free-models.ps1.
window.installFreeModels = async function installFreeModels(api) {
  const {THREE, scene, loadGLBFile, hAt, surfaceAt, roadInfo, roadDist, isW,
    nearSite, OB, mkVeh, VEH, POI, CITY, PS, HALF} = api;
  const placed = [], models = [];
  const entries = [
    ['parking','مواقف السيارات',22], ['supermarket','السوبرماركت',24],
    ['office','مبنى المكاتب',20], ['buildify','مبنى المدينة',23],
    ['banyan','شجرة البانيان',13], ['dead-oak','شجرة البلوط',8],
    ['palm','نخلة جوز الهند',9], ['mossy-tree','الشجرة الطحلبية',8],
    ['stones','تكوين الصخور',3], ['blazer','شيفروليه بليزر',4.8],
    ['corvette','شيفروليه كورفيت',4.7], ['porsche','بورش 911',4.5],
    ['kodiak','شيفروليه كودياك',8]
  ];
  function findSite(radius, tx, tz, flatness) {
    const candidates = [];
    for (let x=-HALF+30; x<HALF-30; x+=12)
      for (let z=-HALF+30; z<HALF-30; z+=12)
        candidates.push({x,z,d:Math.hypot(x-tx,z-tz)});
    candidates.sort((a,b)=>a.d-b.d);
    for (const {x,z} of candidates) {
      if (isW(x,z)||nearSite(x,z,radius+3)||roadDist(x,z)<radius+12) continue;
      if (placed.some(p=>Math.hypot(x-p.x,z-p.z)<radius+p.radius+4)) continue;
      if (OB.some(p=>Math.hypot(x-p[0],z-p[1])<radius+p[2]+1)) continue;
      const heights=[hAt(x,z)];
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4,xx=x+Math.cos(a)*radius,zz=z+Math.sin(a)*radius;
        if(isW(xx,zz)){heights.push(-1000);continue}
        heights.push(hAt(xx,zz));
      }
      const low=Math.min(...heights),high=Math.max(...heights);
      if(high-low>flatness)continue;
      return {x,z,low,high,radius};
    }
    return null;
  }
  function roadCarSite(index) {
    const candidates=[];
    for(let x=-HALF+10;x<HALF-10;x+=4)for(let z=-HALF+10;z<HALF-10;z+=4){
      const r=roadInfo(x,z);
      if(!r||r.bridge||r.distance>r.width-1.8||isW(x,z))continue;
      if(VEH.some(v=>Math.hypot(v.x-x,v.z-z)<10))continue;
      candidates.push({x,z,r,d:Math.hypot(x-PS[0],z-PS[1])+index*2});
    }
    candidates.sort((a,b)=>a.d-b.d);return candidates[0]||null;
  }
  for (let index=0; index<entries.length; index++) {
    const [file,label] = entries[index];
    try {
      const gltf=await loadGLBFile('./assets/models/'+file+'.glb');
      const model=gltf.scene;
      const box=new THREE.Box3().setFromObject(model);
      if(box.isEmpty())throw Error('Empty model');
      const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
      const root=new THREE.Group();
      model.position.x-=center.x;model.position.z-=center.z;model.position.y-=box.min.y;
      root.add(model);
      model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
      if(index>=9) {
        const site=roadCarSite(index);
        if(!site)throw Error('No vehicle space');
        const proto=new THREE.Group();
        proto.userData.worldModelId=file;
        if(size.x>size.z)root.rotation.y=Math.PI/2;
        // These two models face -Z in their source files. Driving uses +Z.
        if(file==='corvette'||file==='porsche')root.rotation.y+=Math.PI;
        proto.add(root);
        if(api.registerVehicle)api.registerVehicle(file,label,proto);
        const v=mkVeh(proto,site.x,site.z,Math.atan2(site.r.tx,site.r.tz));
        if(file==='kodiak')v.big=true;
        models.push(v.g);
      } else {
        const radius=Math.max(1,Math.hypot(size.x,size.z)/2);
        const building=index<4,tree=index>=4&&index<=7;
        const site=findSite(radius,CITY.x-175-(index%3)*25,CITY.z-100-Math.floor(index/3)*35,building?2:3);
        if(!site)throw Error('No suitable site');
        const y=building?site.high+.05:hAt(site.x,site.z)-.08;
        root.position.set(site.x,y,site.z);
        scene.add(root);models.push(root);
        if(building) {
          const depth=Math.max(.25,site.high-site.low+.3);
          const base=new THREE.Mesh(new THREE.BoxGeometry(size.x+.2,depth,size.z+.2),
            new THREE.MeshStandardMaterial({color:0x928c7e,roughness:1}));
          base.position.set(site.x,y-depth/2,site.z);scene.add(base);
        }
        placed.push(site);
        if(file!=='parking'){
          const collision=tree?Math.min(1.2,radius*.3):radius*.8;
          OB.push([site.x,site.z,collision]);
        }
        POI.push([label,site.x,site.z]);
      }
    } catch(error) { console.warn('Could not place '+file,error); }
  }
  return {count:models.length};
};
