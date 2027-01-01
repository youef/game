/* Original procedural airport public gardens and surface finishes.
   Geometry, textures and fictional garden placements are generated in code. */
(function(){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const terrainWeather={wet:{value:0},snow:{value:0},wind:{value:.25},time:{value:0}};
 const texCache=new WeakMap();
 function texture(T,kind){
  let cache=texCache.get(T);if(!cache){cache=new Map();texCache.set(T,cache)}
  if(cache.has(kind))return cache.get(kind);
  const n=128,data=new Uint8Array(n*n*4),r=rand(21539+kind.length*7919);
  const seeds=Array.from({length:256},()=>r());const smooth=t=>t*t*(3-2*t);
  function grain(x,y,scale){
   x=x/scale;y=y/scale;const x0=Math.floor(x),y0=Math.floor(y),tx=smooth(x-x0),ty=smooth(y-y0);
   const f=(a,b)=>seeds[((a+64)&15)+(((b+64)&15)<<4)];
   return mix(mix(f(x0,y0),f(x0+1,y0),tx),mix(f(x0,y0+1),f(x0+1,y0+1),tx),ty);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const a=grain(x,y,8),b=grain(x,y,2),c=r();let v;
   if(kind==='leather'){
    const gx=(x%8)/8-.5,gy=(y%8)/8-.5;
    v=.56+.27*b+.11*a-.075*Math.exp(-30*(gx*gx+gy*gy))+.07*c;
   }else if(kind==='metal'||kind==='paint'){
    const brushing=grain(x,y,8)*.55+.45*grain(x,y*8,2);
    v=.70+.20*brushing+.10*c;
   }else if(kind==='bark'){
    v=.35+.32*grain(x,y/7,2)+.15*a+.18*c;
   }else{
    // Coarse stone fragments separated by smaller dark bituminous grains.
    const chips=Math.pow(clamp((b-.38)*1.6,0,1),.6);
    v=.27+.36*chips+.18*a+.16*c;
   }
   const k=(y*n+x)*4;data[k]=data[k+1]=data[k+2]=Math.round(clamp(v,0,1)*255);data[k+3]=255;
  }
  const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;cache.set(kind,t);return t;
 }
 // Approved archive photographs loaded from same-origin optimized game files. Failed or
 // unavailable images leave the original procedural appearance intact (including Node mode).
 const archiveCache=new WeakMap();
 const ARCHIVE=Object.freeze({
  grassColor:{file:'ground_grass_01-color.webp',color:true,repeat:true,scale:2},
  grassNormal:{file:'ground_grass_01-normal.webp',repeat:true,scale:2},
  concreteColor:{file:'concrete_ground_01-color.webp',mirror:true},
  concreteSpecular:{file:'concrete_ground_01-specular.webp',mirror:true},
  palmColor:{file:'palm_tree_01-color.webp',color:true}
 });
 function archiveTexture(T,id){
  const spec=ARCHIVE[id];if(!spec)return null;
  let cache=archiveCache.get(T);if(!cache){cache=new Map();archiveCache.set(T,cache)}
  if(cache.has(id))return cache.get(id);
  const entry={sampler:{value:texture(T,'concrete')},ready:{value:0},failed:false,texture:null,listeners:new Set(),
   subscribe(fn){if(this.texture){fn(this.texture);return ()=>{}}if(this.failed)return ()=>{};this.listeners.add(fn);return ()=>this.listeners.delete(fn)}};
  cache.set(id,entry);
  const fail=()=>{entry.failed=true;entry.listeners.clear()};
  if(typeof document==='undefined'||!T.TextureLoader){fail();return entry}
  try{
   const file=window.frontierMobile?spec.file.replace('.webp','-mobile.webp'):spec.file;
   new T.TextureLoader().load('./assets/airport-textures/'+file+'?v=archive1',t=>{
    if(!t?.image||!(t.image.width>0)||!(t.image.height>0)){fail();return}
    t.wrapS=t.wrapT=spec.mirror?T.MirroredRepeatWrapping:spec.repeat?T.RepeatWrapping:T.ClampToEdgeWrapping;
    if(spec.color&&T.sRGBEncoding!==undefined)t.encoding=T.sRGBEncoding;
    if(spec.scale)t.repeat.set(spec.scale,spec.scale);
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=window.frontierMobile?2:4;t.needsUpdate=true;
    entry.texture=t;entry.sampler.value=t;entry.ready.value=1;
    for(const fn of entry.listeners)try{fn(t)}catch{}entry.listeners.clear();
   },undefined,fail);
  }catch{fail()}
  return entry;
 }
 function concreteMaterial(T,mat,opts){
  // This photo is not advertised as tileable: mirror wrapping prevents hard repeating seams.
  // Use world-space sampling on UV-less public paving; do not apply the concrete map to asphalt.
  const color=archiveTexture(T,'concreteColor'),spec=archiveTexture(T,'concreteSpecular'),
   grain=texture(T,'concrete'),previous=mat.onBeforeCompile,cacheKey=mat.customProgramCacheKey?.bind(mat);
  const scale=Number(opts.repeatX||.75).toFixed(4);
  mat.roughness=.78;mat.metalness=.01;mat.extensions={...mat.extensions,derivatives:true};
  mat.onBeforeCompile=function(sh,renderer){
   previous?.call(this,sh,renderer);
   sh.uniforms.uAirportGrain={value:grain};sh.uniforms.uAirportWet=terrainWeather.wet;
   sh.uniforms.uConcreteColor=color.sampler;sh.uniforms.uConcreteReady=color.ready;
   sh.uniforms.uConcreteSpecular=spec.sampler;sh.uniforms.uConcreteSpecReady=spec.ready;
   sh.vertexShader='varying vec3 vAirportSurface;\n'+sh.vertexShader;
   sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 airportSamplePoint=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        airportSamplePoint=instanceMatrix*airportSamplePoint;
      #endif
      vAirportSurface=(modelMatrix*airportSamplePoint).xyz;`);
   sh.fragmentShader=`uniform sampler2D uAirportGrain,uConcreteColor,uConcreteSpecular;
    uniform float uAirportWet,uConcreteReady,uConcreteSpecReady;
    varying vec3 vAirportSurface;\n`+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 concreteUV=vAirportSurface.xz*${scale};
      vec3 concretePhoto=texture2D(uConcreteColor,concreteUV).rgb;
      float proceduralHeight=texture2D(uAirportGrain,concreteUV).r;
      float photoHeight=dot(concretePhoto,vec3(0.299,0.587,0.114));
      float airportHeight=mix(proceduralHeight,photoHeight,uConcreteReady);
      vec3 concreteColorLinear=pow(max(concretePhoto,vec3(0.0)),vec3(2.2));
      diffuseColor.rgb=mix(diffuseColor.rgb*mix(0.77,1.22,proceduralHeight),mix(diffuseColor.rgb,concreteColorLinear,0.82),uConcreteReady)*(1.0-0.28*uAirportWet);`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float archivedShine=texture2D(uConcreteSpecular,concreteUV).r*uConcreteSpecReady;
      roughnessFactor=clamp(roughnessFactor+(airportHeight-0.5)*0.18-archivedShine*0.11-uAirportWet*0.38,0.23,1.0);`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 apDx=dFdx(-vViewPosition),apDy=dFdy(-vViewPosition);
      vec3 apR1=cross(apDy,normal),apR2=cross(normal,apDx);
      float apDet=dot(apDx,apR1);
      vec3 apGrad=sign(apDet)*(dFdx(airportHeight)*apR1+dFdy(airportHeight)*apR2)*0.018;
      normal=normalize(abs(apDet)*normal-apGrad+normal*0.000001);`);
  };
  mat.customProgramCacheKey=()=>`airport-archive-concrete-${scale}-${cacheKey?cacheKey():''}`;mat.needsUpdate=true;return mat;
 }
 function grassGroundMaterial(T,unsub){
  const mat=new T.MeshStandardMaterial({color:0x547b2d,roughness:.95});
  const color=archiveTexture(T,'grassColor'),normal=archiveTexture(T,'grassNormal');
  unsub.push(color.subscribe(t=>{mat.map=t;mat.color.set(0xffffff);mat.needsUpdate=true}));
  unsub.push(normal.subscribe(t=>{mat.normalMap=t;mat.normalScale.set(.42,.42);mat.needsUpdate=true}));
  mat.onBeforeCompile=function(sh){
   sh.uniforms.uGardenWet=terrainWeather.wet;sh.uniforms.uGardenSnow=terrainWeather.snow;
   sh.fragmentShader='uniform float uGardenWet,uGardenSnow;\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=1.0-0.21*uGardenWet;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.82,0.88,0.93),uGardenSnow*0.92);`);
  };
  mat.customProgramCacheKey=()=> 'airport-ground-grass-archive';return mat;
 }
 // Two crossed, subdivided alpha-cutout cards only for the farthest trees. The original
 // archive photograph includes the trunk, so a duplicate 3D trunk is not drawn beside it.
 function distantPalmGeometry(T){
  const pos=[],uv=[],normal=[],color=[],index=[],width=4.05,height=5.6,rows=6;
  for(let plane=0;plane<2;plane++){
   const base=pos.length/3;
   for(let y=0;y<=rows;y++)for(let x=0;x<=1;x++){
    const side=(x-.5)*width,h=y/rows*height;
    pos.push(plane?0:side,h,plane?side:0);uv.push(x,y/rows);
    normal.push(plane?1:0,0,plane?0:1);color.push(1,1,1);
   }
   for(let y=0;y<rows;y++){const k=base+y*2;index.push(k,k+1,k+2,k+1,k+3,k+2)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(index);g.computeBoundingSphere();return g;
 }
 function material(T,mat,kind,opts={}){
  if(!mat||mat.userData.airportFinish===kind)return mat;
  mat.userData.airportFinish=kind;
  if(kind==='concrete')return concreteMaterial(T,mat,opts);
  const tex=texture(T,kind),outdoor=kind==='asphalt'||kind==='concrete';
  if(kind==='leather'||kind==='bark'){
   const t=tex.clone();t.repeat.set(opts.repeatX??(kind==='leather'?3:2),opts.repeatY??(kind==='leather'?3:7));t.needsUpdate=true;
   mat.map=t;mat.bumpMap=t;mat.roughnessMap=t;mat.bumpScale=kind==='leather'?.008:.022;mat.roughness=kind==='leather'?.73:.96;mat.metalness=.015;mat.needsUpdate=true;return mat;
  }
  const isMetal=kind==='metal',isPaint=kind==='paint';
  if(isMetal){mat.metalness=.65;mat.roughness=.34}
  if(isPaint){mat.metalness=.28;mat.roughness=.27}
  if(outdoor){mat.roughness=kind==='asphalt'?.91:.78;mat.metalness=.01}
  // Surface-coordinate texture works even on UV-less custom runway ribbons and aircraft skins.
  const previous=mat.onBeforeCompile,cacheKey=mat.customProgramCacheKey?.bind(mat),strength=outdoor?.030:isMetal?.006:.002;
  mat.extensions={...mat.extensions,derivatives:true};
  mat.onBeforeCompile=function(sh,renderer){
   previous?.call(this,sh,renderer);
   sh.uniforms.uAirportGrain={value:tex};sh.uniforms.uAirportWet=terrainWeather.wet;
   sh.vertexShader='varying vec3 vAirportSurface;\n'+sh.vertexShader;
   sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 airportSamplePoint=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        airportSamplePoint=instanceMatrix*airportSamplePoint;
      #endif
      vAirportSurface=${outdoor?'(modelMatrix*airportSamplePoint).xyz':'airportSamplePoint.xyz'};`);
   sh.fragmentShader=`uniform sampler2D uAirportGrain;
    uniform float uAirportWet;
    varying vec3 vAirportSurface;
    float airportGrain(){
      ${outdoor?`return texture2D(uAirportGrain,vAirportSurface.xz*${Number(opts.repeatX||.75).toFixed(4)}).r;`:`vec3 n=abs(normalize(cross(dFdx(vAirportSurface),dFdy(vAirportSurface))));
      vec2 uv=n.x>n.y&&n.x>n.z?vAirportSurface.yz:n.y>n.z?vAirportSurface.xz:vAirportSurface.xy;
      return texture2D(uAirportGrain,uv*${Number(opts.repeatX||2.0).toFixed(4)}).r;`}
    }\n`+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float airportHeight=airportGrain();
      diffuseColor.rgb*= ${outdoor?'mix(0.77,1.22,airportHeight)*(1.0-0.28*uAirportWet)':isMetal?'mix(0.85,1.08,airportHeight)':'mix(0.96,1.035,airportHeight)'};`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(airportHeight-0.55)*${outdoor?'0.22':'0.12'}${outdoor?'-uAirportWet*0.43':''},0.16,1.0);`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 apDx=dFdx(-vViewPosition),apDy=dFdy(-vViewPosition);
      vec3 apR1=cross(apDy,normal),apR2=cross(normal,apDx);
      float apDet=dot(apDx,apR1);
      vec3 apGrad=sign(apDet)*(dFdx(airportHeight)*apR1+dFdy(airportHeight)*apR2)*${strength.toFixed(3)};
      normal=normalize(abs(apDet)*normal-apGrad+normal*0.000001);`);
  };
  mat.customProgramCacheKey=()=>`airport-surface-${kind}-${opts.repeatX||'default'}-${cacheKey?cacheKey():''}`;
  mat.needsUpdate=true;return mat;
 }
 function weather(state={},time){
  terrainWeather.wet.value=clamp(Math.max(state.wet||0,state.rain||0),0,1);
  terrainWeather.snow.value=clamp(Math.max(state.snow||0,(state.blizzard||0)*1.18),0,1);
  terrainWeather.wind.value=clamp(Math.max(.18,state.wind||0,.28+(state.rain||0)*.50+(state.blizzard||0)*1.4+(state.dust||0)*.95),.12,2);
  if(Number.isFinite(time))terrainWeather.time.value=time;
 }
 function windMaterial(T,kind){
  const mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide,roughness:.88,metalness:0});
  const previous=mat.onBeforeCompile,base=kind==='grass'?.28:kind==='palm'?5:1;
  mat.onBeforeCompile=function(sh,renderer){
   previous?.call(this,sh,renderer);
   sh.uniforms.uGardenTime=terrainWeather.time;sh.uniforms.uGardenWind=terrainWeather.wind;sh.uniforms.uGardenWet=terrainWeather.wet;sh.uniforms.uGardenSnow=terrainWeather.snow;
   sh.vertexShader='uniform float uGardenTime,uGardenWind; varying float vGardenSnow;\n'+sh.vertexShader;
   sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 gardenOrigin=vec3(0.0);
      #ifdef USE_INSTANCING
        gardenOrigin=instanceMatrix[3].xyz;
      #endif
      float phase=gardenOrigin.x*0.17+gardenOrigin.z*0.13;
      float gardenFlex=clamp(position.y/${base.toFixed(2)},0.0,1.0);
      float gust=sin(uGardenTime*1.6+phase)+0.45*sin(uGardenTime*3.1+phase*2.7+position.z*2.0);
      ${kind==='palm'?'gardenFlex*=clamp(length(position.xz)/1.9,0.0,1.0);':''}
      transformed.x+=gust*uGardenWind*gardenFlex*gardenFlex*${kind==='grass'?'0.12':kind==='palm'?'0.16':'0.11'};
      transformed.z+=cos(uGardenTime*1.35+phase)*uGardenWind*gardenFlex*0.075;
      vGardenSnow=clamp(gardenFlex*0.7+abs(normal.y)*0.3,0.0,1.0);`);
   sh.fragmentShader='uniform float uGardenWet,uGardenSnow; varying float vGardenSnow;\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=1.0-0.26*uGardenWet;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.82,0.88,0.93),uGardenSnow*smoothstep(0.23,0.95,vGardenSnow)*0.93);`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor-(uGardenWet*0.28),0.42,1.0);`);
  };
  mat.customProgramCacheKey=()=>`airport-vegetation-${kind}`;return mat;
 }
 function meshData(T){
  const pos=[],colors=[],index=[];
  function leaf(p0,p1,p2,p3,p4,shade){
   const k=pos.length/3;for(let i=0;i<5;i++){
    const p=[p0,p1,p2,p3,p4][i];pos.push(...p);
    const f=i===0?.75:i===4?1.12:i===2?.9:1;
    colors.push(shade[0]*f,shade[1]*f,shade[2]*f);
   }
   index.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
  }
  function geometry(){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  return {leaf,geometry};
 }
 function palmGeometry(T,detail){
  const g=meshData(T),r=rand(1217),fronds=detail===0?9:detail===1?15:28,pairs=detail===0?6:detail===1?17:36;
  for(let j=0;j<fronds;j++){
   const a=j*2.399963+r()*.27,layer=j%3,len=1.65+layer*.23+r()*.30,dx=Math.cos(a),dz=Math.sin(a),sx=-dz,sz=dx;
   const rootY=4.63+layer*.11,bend=.81+layer*.16,lift=.54+layer*.34;
   const point=t=>[dx*t*len,rootY+Math.sin(t*Math.PI)*lift-t*t*bend,dz*t*len];
   const shade=[.20+r()*.05,.38+r()*.12,.08+r()*.05];
   for(let i=0;i<pairs;i++){
    const t=.09+(i/pairs)*.89,p=point(t),wa=(.10+.38*Math.sin(t*Math.PI))*(1.1-.32*t),w=detail===0?.065:.045,along=.10+.16*t;
    for(const side of [-1,1]){
     const tip=[p[0]+dx*along+sx*wa*side,p[1]-.11-wa*.23,p[2]+dz*along+sz*wa*side],mid=[mix(p[0],tip[0],.52),mix(p[1],tip[1],.52)+.035,mix(p[2],tip[2],.52)];
     g.leaf(p,[mid[0]-dx*w,mid[1]-.014,mid[2]-dz*w],mid,[mid[0]+dx*w,mid[1]-.014,mid[2]+dz*w],tip,shade);
    }
   }
   for(let i=0;i<12;i++){
    const p=point(i/12),q=point((i+1)/12),mid=p.map((v,k)=>(v+q[k])*.5),w=.015;
    g.leaf(p,[mid[0]+sx*w,mid[1],mid[2]+sz*w],mid,[mid[0]-sx*w,mid[1],mid[2]-sz*w],q,[.38,.43,.13]);
   }
  }
  const geo=g.geometry();geo.userData.leaflets=fronds*pairs*2;return geo;
 }
 function shrubGeometry(T,detail){
  const g=meshData(T),r=rand(8853),count=detail===0?50:detail===1?175:460;
  for(let i=0;i<count;i++){
   const a=r()*Math.PI*2,phi=Math.acos(r()*2-1),rr=.68+.32*r(),x=Math.sin(phi)*Math.cos(a)*.5*rr,z=Math.sin(phi)*Math.sin(a)*.44*rr,y=.36+Math.cos(phi)*.30*rr;
   const l=.085+.095*r(),b=r()*6.283,dx=Math.cos(b),dz=Math.sin(b),ly=.025+r()*.065;
   const tip=[x+dx*l,y+ly,z+dz*l],mid=[x+dx*l/2,y+ly/2+.011,z+dz*l/2],wd=.025+.013*r(),c=[.12+r()*.12,.28+r()*.22,.055+r()*.055];
   g.leaf([x,y,z],[mid[0]-dz*wd,mid[1]-.014,mid[2]+dx*wd],mid,[mid[0]+dz*wd,mid[1]-.014,mid[2]-dx*wd],tip,c);
  }
  return g.geometry();
 }
 function bladeGeometry(T){
  const g=meshData(T);
  for(let a=0;a<2;a++){const b=a*Math.PI/2,x=Math.cos(b),z=Math.sin(b),p=[0,0,0],m=[x*.037,.14,z*.037],tip=[x*.095,.27,z*.095];g.leaf(p,[m[0]+z*.014,m[1]-.025,m[2]-x*.014],m,[m[0]-z*.014,m[1]-.025,m[2]+x*.014],tip,[.23,.44,.10])}
  return g.geometry();
 }
 function create(T,parent,opts={}){
  const mobile=!!opts.mobile,ground=typeof opts.ground==='function'?opts.ground:()=>4.26;
  // Existing game's public planting beds only; no aviation/security infrastructure.
  const beds=opts.beds||[
   ...[-576,-562,-541,-520].map(z=>({x:-827.3,z,w:1.95,d:3.35,palm:true})),
   ...Array.from({length:7},(_,j)=>({x:-814+j*4.3,z:-438,w:2.66,d:1.97,shrubs:true})),
   {x:-827,z:-488,w:3.5,d:3.5,round:true,shrubs:true}
  ];
  const root=new T.Group();root.name='Airport landscaped public gardens';root.visible=false;parent.add(root);
  const trees=[],shrubs=[],patches=[];let resources=[],unsub=[],forceLOD=false,level=-1,lastCheck=-Infinity,lastView=null,loaded=false,lastAt=0,buildCount=0;
  for(const b of beds){
   if(b.palm)trees.push({x:b.x,z:b.z,h:4.9});
   if(b.shrubs){if(b.round){for(let j=0;j<3;j++){const a=j*2.094;shrubs.push({x:b.x+Math.cos(a)*.78,z:b.z+Math.sin(a)*.78})}}
    else for(const side of [-1,1])shrubs.push({x:b.x+side*.65,z:b.z})}
   if(b.palm)for(const dir of [-1,1])shrubs.push({x:b.x,z:b.z+dir*1.25});
   patches.push(b);
  }
  const center={x:opts.centerX??-816,z:opts.centerZ??-519};
  const dummy=new T.Object3D(),high=mobile?43:67,medium=mobile?100:145,far=mobile?205:300;
  const distance=(viewer,p)=>Math.hypot(viewer.x-p.x,viewer.z-p.z,((Number.isFinite(viewer.y)?viewer.y:ground(p.x,p.z))-ground(p.x,p.z))*.65);
  function instance(geom,mat,count,name){
   const obj=new T.InstancedMesh(geom,mat,count);obj.count=0;obj.frustumCulled=false;obj.receiveShadow=true;obj.name=name;root.add(obj);resources.push(obj);return obj;
  }
  function set(obj,list,fn){for(let i=0;i<list.length;i++){fn(list[i],i);dummy.updateMatrix();obj.setMatrixAt(i,dummy.matrix)}obj.count=list.length;obj.instanceMatrix.needsUpdate=true;obj.visible=list.length>0}
  let palmLOD,palmCards,palmPhoto,shrubLOD,trunks,grassNear,grassFar,grassBase,grassMat;
  function build(){
   if(loaded)return;loaded=true;buildCount++;
   const pm=windMaterial(T,'palm'),sm=windMaterial(T,'shrub');grassMat=windMaterial(T,'grass');
   palmLOD=[0,1,2].map(d=>instance(palmGeometry(T,d),pm,trees.length,'Palm canopy detail '+d));
   palmPhoto=archiveTexture(T,'palmColor');
   const palmCardMat=windMaterial(T,'palm');palmCardMat.alphaTest=.25;palmCardMat.roughness=.90;
   palmCards=instance(distantPalmGeometry(T),palmCardMat,trees.length,'Archive palm cutout remote LOD');
   unsub.push(palmPhoto.subscribe(t=>{palmCardMat.map=t;palmCardMat.needsUpdate=true;forceLOD=true}));

   shrubLOD=[0,1,2].map(d=>instance(shrubGeometry(T,d),sm,shrubs.length,'Native shrubs detail '+d));
   const trunkMat=material(T,new T.MeshStandardMaterial({color:0xcabb98,roughness:.9}),'bark');
   const pts=[new T.Vector2(.2,0),new T.Vector2(.19,.10)];
   for(let k=2;k<=49;k++){const y=k*.1,r=.135+.035*(1-y/5)+(k%2?.014:0);pts.push(new T.Vector2(r,y))}
   trunks=instance(new T.LatheGeometry(pts,mobile?10:16),trunkMat,trees.length,'Ringed palm trunks');
   grassNear=instance(bladeGeometry(T),grassMat,patches.length*(mobile?520:1020),'Dense grass blades');
   grassFar=instance(grassNear.geometry,grassMat,patches.length*64,'Distant grass blades');
   // Opaque thin carpet provides continuous ground cover at all LODs, separate from the soil.
   grassBase=instance(new T.PlaneGeometry(1,1),grassGroundMaterial(T,unsub),patches.length,'Garden bed ground cover');
  }
  function dispose(){
   if(!loaded)return;for(const u of unsub)u();unsub=[];const geos=new Set(),mats=new Set();
   for(const obj of resources){geos.add(obj.geometry);mats.add(obj.material);root.remove(obj);obj.dispose?.()}
   for(const g of geos)g.dispose();for(const m of mats){if(m.userData.airportFinish==='bark')m.map?.dispose();m.dispose()}
   resources=[];loaded=false;forceLOD=false;level=-1;lastView=null;root.visible=false;
  }
  function refresh(viewer,now){
   const grouped=(items)=>[items.filter(p=>distance(viewer,p)>=medium&&distance(viewer,p)<far),items.filter(p=>distance(viewer,p)>=high&&distance(viewer,p)<medium),items.filter(p=>distance(viewer,p)<high)];
   const tr=grouped(trees),sh=grouped(shrubs);
   const place=(p,i)=>{dummy.position.set(p.x,ground(p.x,p.z)+.07,p.z);const v=.94+((Math.sin(p.x*2.4+p.z*4.71)+1)*.065);dummy.scale.set(v,v,v);dummy.rotation.set(0,(p.x+p.z)*.391,0)};
   const photoReady=!!palmPhoto?.ready.value;
   for(let d=0;d<3;d++){set(palmLOD[d],d===0&&photoReady?[]:tr[d],place);set(shrubLOD[d],sh[d],place)}
   set(palmCards,photoReady?tr[0]:[],place);
   set(trunks,photoReady?tr.slice(1).flat():tr.flat(),place);
   const nearby=patches.filter(p=>distance(viewer,p)<far);
   const greens=nearby.filter(b=>!b.round);
   set(grassBase,greens,(p)=>{dummy.position.set(p.x,ground(p.x,p.z)+.059,p.z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(p.w*.94,p.d*.93,1)});
   grassBase.material.roughness=mix(.96,.65,terrainWeather.wet.value);
   const near=[],distant=[];
   for(const p of nearby){
    const d=distance(viewer,p),random=rand((Math.abs(p.x)*193+Math.abs(p.z)*113)|0);
    const count=d<high?mobile?520:1020:64,target=d<high?near:distant;
    for(let i=0;i<count;i++){
     const dx=(random()-.5)*p.w*.94,dz=(random()-.5)*p.d*.92;
     // Rounded corners and central trunk stay clear; all other blades remain inside the bed.
     if(p.round&&(dx*dx+dz*dz)>1.64*1.64||p.palm&&dx*dx+dz*dz<.075)continue;
     if(!p.round&&Math.abs(dx)>.39*p.w&&Math.abs(dz)>.39*p.d)continue;
     target.push({x:p.x+dx,z:p.z+dz,h:.30+random()*.77,rot:random()*6.283});
    }
   }
   const blade=p=>{dummy.position.set(p.x,ground(p.x,p.z)+.063,p.z);dummy.scale.set(.72,p.h,.72);dummy.rotation.set(0,p.rot,0)};
   set(grassNear,near,blade);set(grassFar,distant,blade);
   forceLOD=false;lastCheck=now;lastView={x:viewer.x,y:viewer.y||0,z:viewer.z};
  }
  function update(dt,viewer,state={},time){
   const now=Number.isFinite(time)?time:lastAt+Math.max(0,dt||0);lastAt=now;weather(state,now);
   if(!viewer||!Number.isFinite(viewer.x)||!Number.isFinite(viewer.z))return;
   const d=distance(viewer,center);
   if(d>far+160){dispose();return}
   if(d>far+70){root.visible=false;return}
   if(!loaded)build();root.visible=true;
   if(forceLOD||now<lastCheck||level===-1||now-lastCheck>.28&&(!lastView||Math.hypot(viewer.x-lastView.x,(viewer.y||0)-lastView.y,viewer.z-lastView.z)>5)){refresh(viewer,now);level=1}
   // Weather colours follow continuously while instance transforms remain untouched if stationary.
   grassBase.material.roughness=mix(.96,.65,terrainWeather.wet.value);
  }
  return {root,update,dispose,get stats(){return {loaded,buildCount,trees:trees.length,shrubs:shrubs.length,highLeaflets:loaded?palmLOD[2].geometry.userData.leaflets:0,nearTrees:loaded?palmLOD[2].count:0,midTrees:loaded?palmLOD[1].count:0,distantTrees:loaded?palmLOD[0].count+palmCards.count:0,imageDistantTrees:loaded?palmCards.count:0,grassBlades:loaded?grassNear.count+grassFar.count:0,drawCalls:loaded?resources.filter(o=>o.visible&&o.count>0).length:0}}};
 }
 window.FrontierAirportVisuals={create,material,weather,texture,archiveTexture};
})();
