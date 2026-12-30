// A finish is an appearance only. Structural kinds and collision volumes stay unchanged.
window.modernKit=function(T,pack){
 const palette=['#eee8d9','#424952','#bf986d','#356a62','#456990','#863e39'];
 const family=id=>id>6?'rib':'stone';
 const valid=id=>Number.isInteger(id)&&id>=1&&id<=12;
 const supports=kind=>!!pack?.getObjectByName('stone_'+(kind==='gate'?'door':kind))&&!['landing','leaf'].includes(kind);
 const price=(id,old=0)=>!id||id===old?0:old&&family(old)===family(id)?15:id>6?120:80;
 const cache=new Map();
 function grain(rib){
  const n=256,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
   const x=(i%n)*Math.PI/128,y=Math.floor(i/n)*Math.PI/128;
   const line=x+y+.43*Math.sin(3*x+y)+.13*Math.sin(6*y+4*x)+.035*Math.cos(19*x+14*y);
   const vein=Math.abs(Math.sin(line+.025*Math.sin(x*51+y*40)));
   const v=rib?210+16*Math.sin(119*y)+Math.random()*18:232+9*Math.cos(line*4)-92*Math.exp(-vein*38)-32*Math.exp(-vein*5)+Math.random()*10;
   data.fill(v,i*4,i*4+3);data[i*4+3]=255;
  }
  const map=new T.DataTexture(data,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
 }
 const textures={};
 function model(kind,id){
  if(!valid(id))return;
  const source=pack?.getObjectByName(family(id)+'_'+(kind==='gate'?'door':kind));
  if(!source)return;
  const m=source.clone(),rib=id>6;
  m.traverse(o=>{
   if(!o.isMesh)return;
   o.castShadow=o.receiveShadow=true;
   const name=o.material.name,key=name==='Finish'?id:name;
   if(!cache.has(key)){
    const mat=o.material.clone();
    mat.envMap=FieldGrips.environment(T);mat.envMapIntensity=.65;
    if(name==='Finish'){
     mat.color.set(palette[(id-1)%6]).convertSRGBToLinear();
     mat.map=textures[rib]??=grain(rib);
     mat.metalness=rib?.54:.11;mat.roughness=rib?.32:.2;
    }
    if(name==='Smoked'){mat.transparent=true;mat.opacity=.46;mat.depthWrite=false;mat.side=T.DoubleSide}
    cache.set(key,mat);
   }
   o.material=cache.get(key);
  });
  return m;
 }
 let renderer;
 function preview(host,object){
  renderer??=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.outputEncoding=T.sRGBEncoding;renderer.setSize(512,384,false);
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-3.25,3.25,2.44,-2.44,.05,50);
  const sun=new T.DirectionalLight(0xfff2d9,1.36);
  sun.position.set(-3,5,4);
  object.position.set(0,0,0);object.rotation.set(0,0,0);
  const bounds=new T.Box3().setFromObject(object),flat=bounds.max.y<1;
  object.position.sub(bounds.getCenter(new T.Vector3()));
  scene.add(object,sun,new T.HemisphereLight(0xe4f4ff,0x9e8776,1.15));
  camera.position.set(3,flat?6:2,7);camera.lookAt(0,0,0);
  host.append(renderer.domElement);renderer.render(scene,camera);
 }
 return {palette,valid,supports,price,model,preview};
};
