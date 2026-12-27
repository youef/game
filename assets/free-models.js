// Vehicle prototypes are shared by parked vehicles and the showroom.
window.installFreeModels=async function(api){
 const {THREE,loadGLBFile,roadInfo,isW,mkVeh,VEH,PS,HALF}=api;
 const mobile=!!window.frontierMobile;
 const cars=[['blazer','شيفروليه بليزر'],['corvette','شيفروليه كورفيت'],['porsche','بورش 911'],['kodiak','شيفروليه كودياك']];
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
 // Sample road locations once, then reuse them for every vehicle type.
 const candidates=[];
 for(let x=-HALF+10;x<HALF-10;x+=12)for(let z=-HALF+10;z<HALF-10;z+=12){
  const r=roadInfo(x,z);
  if(r&&!r.bridge&&r.distance<=r.width-1.8&&!isW(x,z))candidates.push({x,z,r,d:Math.hypot(x-PS[0],z-PS[1])});
 }
 candidates.sort((a,b)=>a.d-b.d);
 function roadSite(){return candidates.find(p=>!VEH.some(v=>Math.hypot(v.x-p.x,v.z-p.z)<13))}
 let count=0;
 for(const [id,label] of cars){
  try{
   const {root,size}=prepare(await loadGLBFile(url(id)));
   const proto=new THREE.Group();proto.userData.worldModelId=id;
   if(size.x>size.z)root.rotation.y=Math.PI/2;
   if(id==='corvette'||id==='porsche')root.rotation.y+=Math.PI;
   proto.add(root);api.registerVehicle(id,label,proto);count++;
   for(let i=0;i<3;i++){
    const site=roadSite();if(!site)break;
    const v=mkVeh(proto,site.x,site.z,Math.atan2(site.r.tx,site.r.tz));
    if(id==='kodiak')v.big=true;
   }
  }catch(error){console.warn('Vehicle could not be loaded: '+id,error)}
 }
 return {count};
};
