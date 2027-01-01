// Equipment shares two small grain maps, a static reflection probe and one glove mesh.
window.FieldGrips=(()=>{
 let glove,probe,wood,satin,renderT,archivePaint;
 let light=1;
 const reflective=new Map();
 function reflect(mat,intensity){
  reflective.set(mat,intensity);
  mat.envMapIntensity=intensity*light;
 }
 function daylight(value){
  if(Math.abs(light-value)<.01)return;
  light=value;
  reflective.forEach((intensity,mat)=>{mat.envMapIntensity=intensity*light});
 }
 function load(loader){
  if(!glove)glove=loader.loadAsync('./assets/arsenal/glove.glb?v=1').then(({scene})=>{
   scene.traverse(o=>{if(o.isMesh)o.castShadow=true});
   return scene;
  });
  return glove;
 }
 function grain(T,timber){
  const size=256,data=new Uint8Array(size*size*4);
  let seed=719;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let y=0;y<size;y++){
   const v=y*Math.PI/128,streak=random();
   for(let x=0;x<size;x++){
    const u=x*Math.PI/128;
    let value=224+31*streak+13*random()+6*Math.cos(v*95+Math.sin(u*4));
    if(timber){
     const knot=1/(1+6*(1-Math.cos(u-1.19))+24*(1-Math.cos(v-.42)));
     const ring=13*v+2*Math.sin(u+v)+1.7*Math.cos(3*v-u)+.36*Math.sin(4*u+7*v)+12*knot;
     const pore=Math.max(0,Math.cos(ring+.31*Math.sin(5*ring)));
     value=178+34*Math.sin(ring)-62*pore**8+19*Math.sin(ring*5)+32*random()-62*knot;
    }
    const c=Math.min(255,Math.round(value)),i=(y*size+x)*4;
    data[i]=c;data[i+1]=c;data[i+2]=timber?Math.round(c*.89):c;data[i+3]=255;
   }
  }
  const map=new T.DataTexture(data,size,size,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
 }
 function reflections(T){
  // Sky, a break at the horizon and warm sand, in world space. No scene re-render.
  const size=32,faces=[];
  for(let face=0;face<6;face++){
   const data=new Uint8Array(size*size*4);
   for(let i=0;i<size*size;i++){
    const u=2*(i%size+.5)/size-1,v=2*(Math.floor(i/size)+.5)/size-1;
    const h=(face===2?1:face===3?-1:-v)/Math.hypot(1,u,v);
    const light=230*Math.exp(-((h-.26)**2)*90)+75*Math.exp(-((h+.21)**2)*50);
    const sky=h>0?[9+90*h,10+124*h,19+180*h]:[43,24,13];
    for(let k=0;k<3;k++)data[4*i+k]=Math.min(255,sky[k]+light);
    data[4*i+3]=255;
   }
   faces.push(new T.DataTexture(data,size,size,T.RGBAFormat));
  }
  const env=new T.CubeTexture(faces);env.needsUpdate=true;return env;
 }
 function finish(T,model,tool=false){
  renderT=T;probe??=reflections(T);wood??=grain(T,true);satin??=grain(T,false);
  model.traverse(o=>{
   if(!o.isMesh)return;
   const mat=o.material,name=mat.name,timber=name==='Oiled walnut';
   if(!timber&&!['Machined steel','Brushed metal','Trim','Skin','Carbon','Lens'].includes(name))return;
   const geo=o.geometry,p=geo.attributes.position;
   const uv=new T.BufferAttribute(new Float32Array(2*p.count),2);
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // Project along the shaft and across the horizontal grain of the gun stock.
    const vertical=tool||timber&&y<.065&&z>-.04;
    uv.setXY(i,vertical?y*2:z*2,((vertical?z:y)+x*.81)*5);
   }
   geo.setAttribute('uv',uv);
   if(timber){
    mat.map=mat.bumpMap=wood;mat.bumpScale=.00065;mat.roughness=.39;
    if(tool)mat.color.multiplyScalar(1.18);
   }else{
    mat.envMap=probe;reflect(mat,name==='Carbon'?.35:name==='Skin'?.78:1.22);
    mat.map=mat.roughnessMap=satin;
    mat.metalness=name==='Skin'?.70:name==='Carbon'?.59:.88;
    mat.roughness=name==='Trim'||name==='Lens'?.21:name==='Carbon'?.36:.27;
    if(name==='Brushed metal')mat.color.multiplyScalar(1.32);
    if(name==='Lens'){mat.roughness=.13;mat.color.setRGB(.014,.24,.54)}
   }
  });
 }
 // The glove origin is the centre of the closed fingers. Wrist coordinates
 // in this frame are shared by the Blender export and both IK constraints.
 function wrist(target,left=false){
  return target.set(left?.028:-.028,-.006,-.069);
 }
 function mountTool(T,model,hand,mitten,id){
  const carrier=new T.Group();
  carrier.name='Held '+id;
  carrier.rotation.set(-Math.PI/2,0,Math.PI);
  // Hand frame +Y is down the limb and +Z points towards the thumb.
  carrier.position.copy(wrist(new T.Vector3()).applyQuaternion(carrier.quaternion)).negate();
  const center={hammer:.107,mallet:.118,axe:.13,pick:.146,shovel:.153,sickle:.098,saw:.087}[id];
  model.position.y=-center;
  model.rotation.y=-Math.PI/2;
  carrier.add(model,mitten.clone());hand.add(carrier);
  return carrier;
 }
 function animateTool(pose,id,phase,motion){
  const stride=motion?motion.blend*Math.cos(motion.phase):0;
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const lift=smooth(phase/.36)*(1-smooth((phase-.39)/.28));
  const drive=smooth((phase-.36)/.3)*(1-smooth((phase-.69)/.31));
  const work=lift+drive,heavy=id==='pick'||id==='shovel'||id==='mallet';
  const carry=(heavy?.12:0)+stride*.17*(1-work);
  let upper=-.2+carry+.67*lift+.97*drive;
  let elbow=.49+1.02*lift-.23*drive;
  let flex=-.42+.46*lift-.18*drive;
  if(id==='saw'){
   upper=-.19+carry+.4*lift+1.34*drive;
   elbow=.52+.95*lift-.22*drive;
   flex=.07+.04*lift-.07*drive;
  }
  pose('Arm.R',upper,0,-.07+.1*drive);
  pose('Forearm.R',elbow,0,.08);
  pose('Hand.R',flex,.34*(1-Math.min(work,1)),.04);
  if(work>0){
   const blend=Math.min(1,work);
   pose('Body',.03+.22*drive,.18*lift-.24*drive,.06*drive,blend);
   pose('Arm.L',.57*lift-.4*drive,0,.22,blend);
   pose('Forearm.L',.61+.28*lift,0,-.09,blend);
  }
 }
 // Optional original CC0 cosmetic paint surface. Loaded only on first displayed skin;
 // keeps every saved tint and has no effect on any equipment gameplay settings.
 function photographicPaint(){
  if(archivePaint)return archivePaint;
  const T=renderT;if(!T||!T.TextureLoader)return Promise.resolve([]);
  const size=window.frontierMobile?256:512;
  function photo(channel){return new Promise(resolve=>{try{
   new T.TextureLoader().load('./assets/airport-textures/metal-'+channel+'-'+size+'.webp?v=cc0-1',t=>{
    if(!t?.image){resolve(null);return}
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);t.encoding=T.LinearEncoding;
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;resolve(t);
   },undefined,()=>resolve(null));
  }catch{resolve(null)}})}
  archivePaint=Promise.all([photo('normal'),photo('roughness')]);return archivePaint;
 }
 // Keep the painted finish independent of the nearby pickup.
 function paintLayer(material){
  const copy=material.clone();let disposed=false;
  reflect(copy,reflective.get(material));
  copy.addEventListener('dispose',()=>{disposed=true;reflective.delete(copy)});
  photographicPaint().then(([normal,rough])=>{
   if(disposed)return;
   if(normal){copy.normalMap=normal;copy.normalScale?.setScalar(.16)}
   if(rough){copy.roughnessMap=rough;copy.roughness=.56}
   if(normal||rough){copy.userData.cosmeticArchivePaint=true;copy.needsUpdate=true}
  });
  return copy;
 }
 return {environment:T=>(probe??=reflections(T)),load,finish,wrist,mountTool,animateTool,daylight,paintLayer};
})();
