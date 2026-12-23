// Vehicle prototypes are shared by parked vehicles and the showroom.
window.installFreeModels=async function(api){
 const {THREE,scene,loadGLBFile,hAt,roadInfo,roadDist,isW,nearSite,OB,mkVeh,VEH,POI,CITY,PS,HALF}=api;
 const mobile=!!window.frontierMobile;
 const cars=[['blazer','شيفروليه بليزر'],['corvette','شيفروليه كورفيت'],['porsche','بورش 911'],['kodiak','شيفروليه كودياك']];
 const places=[
  ['parking','مواقف السيارات',22],['supermarket','السوبرماركت',24],['office','مبنى المكاتب',20],['buildify','مبنى المدينة',23],
  ['banyan','شجرة البانيان',13],['dead-oak','شجرة البلوط',8],['palm','نخلة',9],['mossy-tree','شجرة طحلبية',8],['stones','تكوين الصخور',3]
 ];
 const placed=[],active=new Map(),loading=new Set(),failed=new Set();
 const url=id=>'./assets/models'+(mobile?'-mobile':'')+'/'+id+'.glb';
 if(mobile&&!window.frontierPlaying)await new Promise(resolve=>window.addEventListener('frontier-enter',resolve,{once:true}));
 function prepare(gltf){
  const model=gltf.scene,box=new THREE.Box3().setFromObject(model);
  if(box.isEmpty())throw Error('Empty model');
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),root=new THREE.Group();
  model.position.x-=center.x;model.position.z-=center.z;model.position.y-=box.min.y;root.add(model);
  model.traverse(o=>{if(o.isMesh){o.castShadow=!mobile;o.receiveShadow=!mobile}});
  return {root,size};
 }
 function dispose(root){
  const geometries=new Set(),materials=new Set(),textures=new Set();
  root.traverse(o=>{
   if(o.geometry)geometries.add(o.geometry);
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m)materials.add(m);
  });
  for(const m of materials)for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
  for(const g of geometries)g.dispose();
  for(const m of materials)m.dispose();
  for(const t of textures){t.dispose();t.image?.close?.()}
 }
 // Sample road locations once, then reuse them for every vehicle type.
 const candidates=[];
 for(let x=-HALF+10;x<HALF-10;x+=12)for(let z=-HALF+10;z<HALF-10;z+=12){
  const r=roadInfo(x,z);
  if(r&&!r.bridge&&r.distance<=r.width-1.8&&!isW(x,z))candidates.push({x,z,r,d:Math.hypot(x-PS[0],z-PS[1])});
 }
 candidates.sort((a,b)=>a.d-b.d);
 function roadSite(){return candidates.find(p=>!VEH.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<13))}
 for(const [id,label] of cars){
  try{
   const {root,size}=prepare(await loadGLBFile(url(id)));
   const proto=new THREE.Group();proto.userData.worldModelId=id;
   if(size.x>size.z)root.rotation.y=Math.PI/2;
   if(id==='corvette'||id==='porsche')root.rotation.y+=Math.PI;
   proto.add(root);api.registerVehicle(id,label,proto);
   for(let i=0;i<3;i++){
    const site=roadSite();if(!site)break;
    const v=mkVeh(proto,site.x,site.z,Math.atan2(site.r.tx,site.r.tz));
    if(id==='kodiak')v.big=true;
   }
  }catch(error){console.warn('Vehicle could not be loaded: '+id,error)}
 }
 function target(i){return [CITY.x-175-(i%3)*25,CITY.z-100-Math.floor(i/3)*35]}
 function findSite(radius,tx,tz,flatness){
  const candidates=[];
  for(let x=-HALF+30;x<HALF-30;x+=12)for(let z=-HALF+30;z<HALF-30;z+=12){
   if(isW(x,z)||nearSite(x,z,radius+3)||roadDist(x,z)<radius+12)continue;
   if(placed.some(p=>Math.hypot(x-p.x,z-p.z)<radius+p.radius+4)||OB.some(p=>Math.hypot(x-p[0],z-p[1])<radius+p[2]+1))continue;
   candidates.push({x,z,d:Math.hypot(x-tx,z-tz)});
  }
  candidates.sort((a,b)=>a.d-b.d);
  for(const {x,z} of candidates){
   const heights=[hAt(x,z)];
   for(let k=0;k<8;k++){
    const a=k*Math.PI/4,xx=x+Math.cos(a)*radius,zz=z+Math.sin(a)*radius;
    heights.push(isW(xx,zz)?-1000:hAt(xx,zz));
   }
   const low=Math.min(...heights),high=Math.max(...heights);
   if(high-low<=flatness)return {x,z,low,high,radius};
  }
  return null;
 }
 async function placeModel(i){
  if(active.has(i)||loading.has(i)||failed.has(i))return;
  loading.add(i);
  try{
   const [id,label]=places[i],{root,size}=prepare(await loadGLBFile(url(id)));
   const radius=Math.max(1,Math.hypot(size.x,size.z)/2),building=i<4,tree=i>=4&&i<=7;
   const [tx,tz]=target(i),site=findSite(radius,tx,tz,building?2:3);
   if(!site){dispose(root);failed.add(i);return}
   const y=building?site.high+.05:hAt(site.x,site.z)-.08,objects=[root];
   root.position.set(site.x,y,site.z);scene.add(root);
   if(building){
    const depth=Math.max(.25,site.high-site.low+.3);
    const base=new THREE.Mesh(new THREE.BoxGeometry(size.x+.2,depth,size.z+.2),new THREE.MeshLambertMaterial({color:0x928c7e}));
    base.position.set(site.x,y-depth/2,site.z);scene.add(base);objects.push(base);
   }
   placed.push(site);
   const obstacle=id==='parking'?null:[site.x,site.z,tree?Math.min(1.2,radius*.3):radius*.8];
   const poi=[label,site.x,site.z];if(obstacle)OB.push(obstacle);POI.push(poi);
   active.set(i,{site,objects,obstacle,poi});
  }catch(error){failed.add(i);console.warn('Could not place '+places[i][0],error)}
  finally{loading.delete(i)}
 }
 if(!mobile){for(let i=0;i<places.length;i++)await placeModel(i)}
 let last=0,busy=false;
 window.updateFreeModels=(x,z,now)=>{
  if(!mobile||busy||now-last<1500)return;last=now;
  for(const [i,item] of active){
   const [tx,tz]=target(i);if(Math.hypot(x-tx,z-tz)<360)continue;
   for(const object of item.objects){scene.remove(object);dispose(object)}
   for(const [list,value] of [[placed,item.site],[OB,item.obstacle],[POI,item.poi]]){
    const index=list.indexOf(value);if(index>=0)list.splice(index,1);
   }
   active.delete(i);
  }
  for(let i=0;i<places.length;i++){
   if(active.has(i)||failed.has(i))continue;
   const [tx,tz]=target(i);if(Math.hypot(x-tx,z-tz)>190)continue;
   busy=true;placeModel(i).finally(()=>{busy=false});break;
  }
 };
 return {count:active.size};
};
