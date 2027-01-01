/* Construction-specific CC0 texture library. Only survival construction models call this;
 * no changes to shared equipment / weapon systems. Original geometry, material colors,
 * dimensions, interaction rules and UV art are preserved. */
window.FrontierBuildFinishes=(()=>{
 const sets=Object.freeze({
  timber:{color:'building-textures/timber-color-512.webp',bump:'building-textures/timber-bump-256.webp'},
  plaster:{color:'building-textures/plaster-color-512.webp',normal:'building-textures/plaster-normal-256.webp'},
  rock:{color:'building-textures/rock-color-512.webp',bump:'building-textures/rock-bump-256.webp'},
  metal:{color:'airport-textures/metal-color-512.webp',normal:'airport-textures/metal-normal-256.webp',rough:'airport-textures/metal-roughness-256.webp'},
  marble:{color:'airport-textures/marble-color-512.webp',normal:'airport-textures/marble-normal-256.webp',rough:'airport-textures/marble-roughness-256.webp'},
  tile:{color:'airport-textures/floor-color-512.webp',normal:'airport-textures/floor-normal-256.webp',rough:'airport-textures/floor-roughness-256.webp'},
  fabric:{color:'airport-textures/carpet-color-512.webp',normal:'airport-textures/carpet-normal-256.webp',rough:'airport-textures/carpet-roughness-256.webp'}
 });
 const caches=new WeakMap(),buildTools=new Set(['axe','pick','hammer','sickle','shovel','mallet','saw']);
 function prepare(T,loader=null){
  if(caches.has(T))return caches.get(T).ready;
  const state={maps:new Map(),ready:null};caches.set(T,state);
  let reader=loader;try{reader??=new T.TextureLoader()}catch{}
  if(!reader||(!loader&&typeof document==='undefined')){state.ready=Promise.resolve(false);return state.ready}
  const images=new Map();for(const [kind,channels] of Object.entries(sets))for(const [channel,path] of Object.entries(channels)){
   if(images.has(path))continue;
   images.set(path,new Promise(resolve=>{
    let done=false,timer;const settle=(t)=>{if(done)return;done=true;clearTimeout(timer);resolve(t||null)};
    timer=setTimeout(()=>settle(null),5000);
    try{reader.load('./assets/'+path,t=>{
     if(done){t.dispose?.();return;}
     t.wrapS=t.wrapT=T.RepeatWrapping;t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=2;
     if(channel==='color')t.encoding=T.sRGBEncoding;else t.encoding=T.LinearEncoding;
     t.needsUpdate=true;state.maps.set(path,t);settle(t);
    },undefined,()=>settle(null))}catch{settle(null)}
   }));
  }
  state.ready=Promise.all(images.values()).then(values=>values.some(Boolean));return state.ready;
 }
 function textures(T,style){const maps=caches.get(T)?.maps,set=sets[style];if(!maps||!set)return {};
  return Object.fromEntries(Object.entries(set).map(([channel,path])=>[channel,maps.get(path)||null]));
 }
 // Preserve any artist-authored UV layout. Blender objects without UVs get planar
 // metre-scale mapping using face normals, rather than stretching one image over an entire house.
 function ensureUV(T,geometry,scale=1){
  const p=geometry?.attributes?.position;if(!p||geometry.attributes.uv)return;
  const n=geometry.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=Math.abs(n?.getX(i)||0),ny=Math.abs(n?.getY(i)||0),nz=Math.abs(n?.getZ(i)||0);
   const u=nx>ny&&nx>nz?z:x,v=ny>=nx&&ny>=nz?z:y;
   uv[i*2]=u*scale;uv[i*2+1]=v*scale;
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
 }
 function applyMaterial(T,mat,style,options={}){
  if(!mat?.isMeshStandardMaterial)return false;
  const maps=textures(T,style),applied=[];
  // Vertex or painted colors remain intact for mixed-material Blender objects, and
  // cedar's original baked color textures remain intact; use archive microdetail.
  if(maps.color&&!options.detailOnly&&(!mat.map||options.replaceMap)){
   mat.map=maps.color;applied.push('color');
  }
  if(maps.bump){
   mat.bumpMap=maps.bump;mat.bumpScale=options.bumpScale??(style==='timber'?.015:.045);applied.push('bump');
  }
  if(maps.normal){
   mat.normalMap=maps.normal;mat.normalScale?.setScalar(options.normalScale??(style==='metal'?.27:style==='fabric'?.21:.36));applied.push('normal');
  }
  if(maps.rough&&!options.keepRoughness){mat.roughnessMap=maps.rough;applied.push('roughness');}
  if(!applied.length)return false;
  mat.userData={...mat.userData,frontierBuildTexture:{style,channels:applied}};mat.needsUpdate=true;return true;
 }
 function choose(id,name){
  const n=(name||'').toLowerCase(),tool=buildTools.has(id);
  if(tool){
   if(n==='oiled walnut')return ['timber',{replaceMap:true,bumpScale:.0015}];
   if(/steel|metal/.test(n))return ['metal',{replaceMap:true,normalScale:.22}];
   if(n==='woven and earthen')return ['fabric',{detailOnly:true,normalScale:.16,keepRoughness:true}];
   return null;
  }
  if(/cedar|charred timber/.test(n))return ['timber',{detailOnly:true,bumpScale:.012}];
  if(/wood|timber|walnut/.test(n))return ['timber',{detailOnly:true,bumpScale:.012}];
  if(/lime plaster/.test(n))return ['plaster',{replaceMap:true,normalScale:.38,keepRoughness:true}];
  if(/plaster|clay|limestone/.test(n))return ['plaster',{detailOnly:true,normalScale:.38,keepRoughness:true}];
  if(/granite|stone|steps/.test(n))return ['rock',{replaceMap:true,bumpScale:.03}];
  if(/tile/.test(n))return ['tile',{replaceMap:true,normalScale:.26}];
  if(/steel|metal|brass/.test(n))return ['metal',{detailOnly:true,normalScale:.23}];
  if(n==='woven and earthen'){
   if(['loungeChair','diwan','armchair','sadu','kingBed','kilim'].includes(id))return ['fabric',{detailOnly:true,normalScale:.20,keepRoughness:true}];
   if(['wardrobe','drawers','dining','books','kitchen','lattice','balustrade'].includes(id))return ['timber',{detailOnly:true,bumpScale:.009}];
   if(['qasr','villa','bayt','safari'].includes(id))return ['plaster',{detailOnly:true,normalScale:.22}];
  }
  return null;
 }
 function applyModel(T,model,id){
  let count=0;model?.traverse?.(o=>{
   if(!o.isMesh)return;
   for(const mat of Array.isArray(o.material)?o.material:[o.material]){
    const config=choose(id,mat?.name);if(!config)continue;
    if(applyMaterial(T,mat,...config)){ensureUV(T,o.geometry,buildTools.has(id)?4:1.2);count++;}
   }
  });return count;
 }
 return Object.freeze({prepare,applyModel,applyMaterial,ensureUV,textures,choose,sets});
})();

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
     window.FrontierBuildFinishes?.applyMaterial(T,mat,rib?'metal':'marble',{replaceMap:true,normalScale:rib?.22:.20});
    }
    if(name==='Graphite'||name==='Champagne')window.FrontierBuildFinishes?.applyMaterial(T,mat,'metal',{detailOnly:true,normalScale:.18});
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
