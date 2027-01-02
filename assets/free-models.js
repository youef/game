// Vehicle prototypes are shared by parked vehicles and the showroom.
window.installFreeModels=async function(api){
 const {THREE,loadGLBFile,roads,roadWidth,decorClear,nearSite,isW,hAt,OB,mkVeh,VEH,PS,HALF}=api;
 const mobile=!!window.frontierMobile;
 const cars=[['corolla','تويوتا كورولا'],['qafar-truck','وانيت قفار'],['hilux','تويوتا هايلكس 2014 غمارتين'],['gulf-hilux-vigo','تويوتا هايلكس فيغو 2009 غمارة'],['blazer','شيفروليه بليزر'],['corvette','شيفروليه كورفيت'],['porsche','بورش 911'],['kodiak','شيفروليه كودياك'],['caprice','شيفروليه كابرس 2013'],['gulf-pickup','بيك أب غمارتين – البر'],['gulf-suv','دفع رباعي – الرحلات']];
 const url=id=>'./assets/models'+(mobile?'-mobile':'')+'/'+id+'.glb'+(id.startsWith('gulf-')?'?v=gulf3-cockpit':'');
 if(mobile&&!window.frontierPlaying)await new Promise(resolve=>window.addEventListener('frontier-enter',resolve,{once:true}));
 function prepare(gltf){
  const model=gltf.scene,box=new THREE.Box3().setFromObject(model);
  if(box.isEmpty())throw Error('Empty model');
  const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),root=new THREE.Group();
  model.position.x-=center.x;model.position.z-=center.z;model.position.y-=box.min.y;root.add(model);
  model.traverse(o=>{if(o.isMesh){o.castShadow=!mobile;o.receiveShadow=!mobile}});
  return {root,size};
 }
 // Park next to accessible roads, with a full vehicle footprint outside the pavement.
 const candidates=[];
 for(const rd of roads){
  if(rd.kind==='highway')continue;
  let last=-100;
  for(const p of rd){
   if(p.bridge||p.open||p.s-last<16)continue;
   last=p.s;
   for(const side of [-1,1])if(!(p.rails&(side>0?1:2)))candidates.push({rd,p,side,d:Math.hypot(p.x-PS[0],p.z-PS[1])});
  }
 }
 candidates.sort((a,b)=>a.d-b.d);
 function roadSite(radius){
  for(const {rd,p,side} of candidates){
   const off=(roadWidth(rd)+radius+5)*side,x=p.x+p.tz*off,z=p.z-p.tx*off;
   if(Math.abs(x)>HALF-15||Math.abs(z)>HALF-15||isW(x,z)||!decorClear(x,z,radius+1)||nearSite(x,z,radius+2))continue;
   if(OB.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+radius+1)||VEH.some(v=>Math.hypot(v.x-x,v.z-z)<radius+8))continue;
   const heights=[hAt(x,z),hAt(x-radius,z),hAt(x+radius,z),hAt(x,z-radius),hAt(x,z+radius)];
   if(Math.max(...heights)-Math.min(...heights)>1.8)continue;
   return {x,z,r:p};
  }
  return null;
 }
 let count=0;
 for(const [id,label] of cars){
  try{
   const gltf=id==='corolla'?await api.loadPackedCorolla():await loadGLBFile(id==='hilux'?'./assets/hilux-2014.glb?v=hilux20':id==='caprice'?'./assets/chevrolet_caprice_2013.glb':url(id));
   window.FrontierVehicleMaterials?.apply(gltf.scene,id,{mobile});
   if(id==='qafar-truck'){const proto=window.FrontierQafarTruck.normalize(THREE,gltf);api.registerVehicle(id,label,proto);count++;continue}
   const {root,size}=prepare(gltf);
   const proto=new THREE.Group();proto.userData.worldModelId=id;
   if(size.x>size.z)root.rotation.y=Math.PI/2;
   if(id==='corvette'||id==='porsche')root.rotation.y+=Math.PI;
   proto.add(root);window.FrontierWheelMotion?.prepare(THREE,proto,id);api.registerVehicle(id,label,proto);count++;
   if(id==='corolla'){const police=window.FrontierPolice.dress(THREE,proto.clone(true));window.FrontierVehicleMaterials?.apply(police,'police-corolla',{mobile});api.registerVehicle('police-corolla','كورولا دورية قفار',police);api.registerPatrol?.(police);count++}
   for(let i=0;i<(['corolla','hilux','caprice','gulf-pickup','gulf-suv','gulf-hilux-vigo'].includes(id)?0:3);i++){
    const site=roadSite(Math.max(2,Math.hypot(size.x,size.z)*.5));if(!site)break;
    const v=mkVeh(proto,site.x,site.z,Math.atan2(site.r.tx,site.r.tz));
    if(id==='kodiak')v.big=true;
   }
  }catch(error){api.markVehicleFailed?.(id);console.warn('Vehicle could not be loaded: '+id,error)}
 }
 return {count};
};
