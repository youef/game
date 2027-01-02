// Shared winter visuals: weather state and phase come from the global climate.
(function(){
 const cycle=window.FrontierClimate.cycle;
 const next=id=>cycle[(cycle.indexOf(id)+1)%cycle.length];
 // Geometry is in metres, using the same yaw and world position as the placed part.
 let revision=0;
 function invalidate(){revision++}
 function coverFor(p){
  const {kind,x,y:base,z}=p;
  if(kind==='roof')return {x,z,w:4,d:4,base,h:0};
  if(kind==='dar24')return window.SaudiHome.cover(p);
  const spec=window.diyar?.[kind];
  if(spec?.category!=='ready')return null;
  const b={x,z,base,w:spec.w,d:spec.d,yaw:(p.r||0)*Math.PI/2,h:spec.h};
  // The parapets are higher than the actual slabs. Tent heights follow the sewn panels.
  if(kind==='qasr')b.h=3.374;
  if(kind==='villa')b.h=3.707;
  if(kind==='bayt'||kind==='safari'){
   b.w=8.32;b.d=8.17;
   b.heightAt=(u,v)=>{
    const t=Math.abs(u)/4.16;
    return base+(kind==='safari'?4.797-1.951*t-.16*Math.abs(v/4.085):
      3.805-1.03*t-.254*Math.sin(Math.PI*t)-.116*Math.sin(v*Math.PI/4.085)**2);
   };
  }
  return b;
 }
 function underRoof(b,x,y,z){
  const dx=x-b.x,dz=z-b.z;
  if(b.disabled||Math.abs(dx)+Math.abs(dz)>b.w+b.d)return false;
  const c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0),u=dx*c-dz*s,v=dx*s+dz*c;
  if(Math.abs(u)>b.w/2||Math.abs(v)>b.d/2)return false;
  const ceiling=b.heightAt?b.heightAt(u,v):b.base+(b.h??4.5);
  return ceiling!=null&&y<ceiling;
 }
 // A single 128 m neighbourhood mask for ceilings and player-built roofs.
 // Heights are encoded relative to the local ground, in quarter metres.
 function shelterMap(T){
  const size=256,bytes=new Uint8Array(size*size*4);
  const map=new T.DataTexture(bytes,size,size,T.RGBAFormat);
  map.magFilter=map.minFilter=T.NearestFilter;map.needsUpdate=true;
  const origin=new T.Vector3();
  function update(S,buildings,parts){
   origin.set(Math.floor(S.x/16)*16-56,Math.floor(S.y/8)*8-20,Math.floor(S.z/16)*16-56);
   bytes.fill(0);
   function paint(x,z,w,d,top,yaw=0,heightAt=null){
    const u=(x-origin.x)*2,v=(z-origin.z)*2,r=Math.hypot(w,d);
    if(u+r<0||u-r>=size||v+r<0||v-r>=size)return;
    const h=Math.min(255,Math.round((top-origin.y)*4));
    if(h<1)return;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(let j=Math.max(0,Math.floor(v-r));j<Math.min(size,v+r);j++){
     for(let i=Math.max(0,Math.floor(u-r));i<Math.min(size,u+r);i++){
      const dx=i+.5-u,dz=j+.5-v;
      if(Math.abs(dx*c-dz*s)>w||Math.abs(dx*s+dz*c)>d)continue;
      const ceil=heightAt?heightAt((dx*c-dz*s)/2,(dx*s+dz*c)/2):top;
      if(ceil===null||!Number.isFinite(ceil))continue;const nh=heightAt?Math.min(255,Math.round((ceil-origin.y)*4)):h;if(nh<1)continue;
      const k=4*(j*size+i);bytes[k]=Math.max(bytes[k],nh);
     }
    }
   }
   function stamp(b){
    if(!b||b.disabled)return;
    paint(b.x,b.z,b.weatherHalfExtents?b.w*2:b.w,b.weatherHalfExtents?b.d*2:b.d,b.base+(b.h??4.5),b.yaw,b.heightAt);
   }
   for(const b of buildings)stamp(b);
   if(parts)for(const record of parts)stamp(record.cover===undefined?coverFor(record.p):record.cover);
   map.needsUpdate=true;
  }
  function inside(x,y,z){
   const i=Math.floor((x-origin.x)*2),j=Math.floor((z-origin.z)*2);
   if(i<0||i>=size||j<0||j>=size)return false;
   const h=bytes[4*(j*size+i)];
   return h>0&&y<origin.y+h*.25-.14;
  }
  return {map,origin,update,inside};
 }
 const exposure=`
 uniform sampler2D winterRoofs;
 uniform vec3 winterOrigin;
 float winterOpen(vec3 p){
  vec2 uv=(p.xz-winterOrigin.xz)/128.;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return 1.;
  float h=texture2D(winterRoofs,uv).r;
  return h<.001?1.:step(winterOrigin.y+h*63.75-.14,p.y);
 }`;
 // Instancing, wind and skinning have already placed the vertex by this point.
 const surfaceVertex=`
 vec4 winterP=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  winterP=instanceMatrix*winterP;
 #endif
 vWinter=vec4((modelMatrix*winterP).xyz,(normalize(transformedNormal)*mat3(viewMatrix)).y);
 #include <fog_vertex>`;
 // Seamless noise octaves, built once. Mipmaps keep the fine crystals stable at distance.
 function powderTile(T){
  const size=256,bytes=new Uint8Array(size*size*4);
  let seed=417;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const layers=[4,8,16,32,64].map(n=>{
   const field=Float32Array.from({length:n*n},random);
   const sample=(x,y)=>field[(x%n)+n*(y%n)];
   return (i,j)=>{
    const x=i*n/size,y=j*n/size,a=Math.floor(x),b=Math.floor(y);
    const u=x-a,v=y-b,t=u*u*(3-2*u),f=v*v*(3-2*v);
    return ((1-t)*sample(a,b)+t*sample(a+1,b))*(1-f)+((1-t)*sample(a,b+1)+t*sample(a+1,b+1))*f;
   };
  });
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   const k=(i+size*j)*4;
   bytes[k]=255*(layers[0](i,j)*.52+layers[1](i,j)*.3+layers[2](i,j)*.18);
   bytes[k+1]=255*(layers[3](i,j)*.54+layers[4](i,j)*.46);
   bytes[k+2]=255*random();bytes[k+3]=255;
  }
  const tile=new T.DataTexture(bytes,size,size,T.RGBAFormat);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.magFilter=T.LinearFilter;
  tile.minFilter=T.LinearMipmapLinearFilter;tile.generateMipmaps=true;tile.needsUpdate=true;
  return tile;
 }
 const surfaceFragment=`
 #include <alphatest_fragment>
 float coating=0.;
 if(winterDepth>.001){
  vec3 wp=vWinter.xyz;
  float up=vWinter.w;
  #ifdef DOUBLE_SIDED
   if(!gl_FrontFacing)up=-up;
  #endif
  vec2 winterUV=wp.xz+wp.y*vec2(.37,.17);
  vec3 drift=texture2D(winterPowder,winterUV*.043).rgb-.5;
  vec3 flecks=texture2D(winterPowder,winterUV*vec2(.18,.39)+drift.r*.21).rgb-.5;
  float ridge=drift.r+.36*drift.g+.32*flecks.r;
  float deposit=clamp(winterDepth*1.13+.55*ridge+.21*flecks.g,0.,1.);
  float slope=smoothstep(.09,.84,up+.42*ridge+.19*flecks.g);
  coating=winterOpen(wp)*smoothstep(0.,.12,winterDepth)*deposit*(.05+.91*slope);
  vec3 powder=mix(vec3(.27,.39,.57),vec3(.85,.92,1.),clamp(.28+.41*up+.76*ridge+.27*flecks.g+.19*flecks.b,0.,1.));
  #ifdef WINTER_STREET
   #ifdef WINTER_CITY
    vec2 centre=abs(mod(wp.xz-winterCity+24.,48.)-24.);
    float radial=length(wp.xz-winterCity+vec2(0.,48.));
    if(radial<13.)centre=vec2(radial-10.+2.96);
   #else
    vec2 centre=vec2(abs(vWinterLane));
   #endif
   // Composite both wheel paths through crossings, including the clock circle.
   vec2 offset=abs(centre-2.96+drift.r*.46+drift.g*.12);
   vec2 rims=abs(offset-.87);
   float groove=1.-smoothstep(.095,.38,min(rims.x,rims.y)+flecks.g*.15);
   float traffic=(1.-smoothstep(.8,2.46,min(offset.x,offset.y)))*(.79-drift.r*.31);
   float compact=clamp(.17+traffic*.39+groove*.48+.16*flecks.g,0.,.97);
   powder*=1.-compact*.52;
   coating*=1.-compact*.72;
  #endif
  #ifdef WINTER_PAVING
   coating*=.79+.18*flecks.r;
  #endif
  #ifdef WINTER_MARK
   coating*=.49;
  #endif
  // Thin sheets of wind-blown spindrift, strongest across flat exposed snow.
  if(winterStorm>.02){
   vec2 flow=vec2(wp.x+.28*wp.z,wp.z-.28*wp.x);
   vec2 gustUV=vec2(flow.x-winterTravel,flow.y);
   float streak=texture2D(winterPowder,gustUV*vec2(.055,.37)+drift.r*.09).r;
   float veil=smoothstep(.38,.77,streak)*slope*winterStorm;
   powder+=vec3(.24,.28,.31)*veil;
   coating=mix(coating,1.,veil*.62*winterOpen(wp));
  }
  diffuseColor.rgb=mix(diffuseColor.rgb,powder,coating);
 }`;
 function bindSurface(m,uniforms){
  if(!(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial)||
     m.transparent||m.skinning||!m.depthWrite||m.userData.noSnow||/glass|water|lens|screen|glove/i.test(m.name))return;
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey();
  const style=m.userData.powder||'';
  const prefix={lane:'varying float vWinterLane;\n#define WINTER_STREET\n',city:'uniform vec2 winterCity;\n#define WINTER_STREET\n#define WINTER_CITY\n',paving:'#define WINTER_PAVING\n',mark:'#define WINTER_MARK\n'}[style]||'';
  m.customProgramCacheKey=()=>key+'|winter-v2-'+style;
  m.onBeforeCompile=function(sh,r){
   compile.call(this,sh,r);
   if(!sh.vertexShader.includes('#include <fog_vertex>')||!sh.fragmentShader.includes('#include <alphatest_fragment>'))return;
   Object.assign(sh.uniforms,uniforms);
   sh.vertexShader='varying vec4 vWinter;\n'+sh.vertexShader.replace('#include <fog_vertex>',surfaceVertex);
   if(style==='lane')sh.vertexShader='attribute float winterLane;varying float vWinterLane;\n'+sh.vertexShader.replace('#include <fog_vertex>','vWinterLane=winterLane;\n#include <fog_vertex>');
   sh.fragmentShader=prefix+exposure+`
    varying vec4 vWinter;
    uniform sampler2D winterPowder;
    uniform float winterDepth,winterStorm,winterTravel;
   `+sh.fragmentShader.replace('#include <alphatest_fragment>',surfaceFragment)
    .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
     roughnessFactor=mix(roughnessFactor,.94,coating);
     metalnessFactor*=1.-coating;`);
  };
  m.needsUpdate=true;
 }
 function snowfall(T,shared,mobile,lighting,half){
  const capacity=mobile?5000:10500,g=new T.BufferGeometry(),points=new Float32Array(capacity*3);
  for(let i=0;i<points.length;i++)points[i]=Math.random();
  g.setAttribute('position',new T.BufferAttribute(points,3));
  const uniforms={...shared,lamps:{value:lighting?.texture||null},streetScale:{value:1/(2*half)},lampLevel:lighting?.level||{value:0},seconds:{value:0},lens:{value:1},strength:{value:0},light:{value:1}};
  const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   vertexShader:`
    uniform float seconds,lens,strength,winterTravel,winterStorm;
    varying float alpha;
    varying vec3 flakePos;
    void main(){
     float t=seconds,seed=position.z*100.;
     float speed=.9+position.x*1.15;
     vec3 box=vec3(36.,21.,36.);
     vec3 travel=vec3(.84*t+1.45*sin(t*.64)+.45*sin(seed+t*1.6),-t*speed,.33*t+.59*cos(t+seed));
     travel+=vec3(1.,-.085,.28)*winterTravel+vec3(.0,sin(seed+t*2.2)*.58,cos(t*2.+seed)*.41)*winterStorm;
     vec3 p=mod(position*box+travel-cameraPosition+box*.5,box)-box*.5;
     flakePos=cameraPosition+p;
     vec4 eye=viewMatrix*vec4(flakePos,1.);
     float dist=length(p);
     alpha=strength*(.59+.40*position.y)*smoothstep(.5,1.8,dist)*(1.-smoothstep(11.,18.,dist))*(1.-smoothstep(8.,10.5,abs(p.y)));
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(lens*(.023+.08*position.y)/max(1.,-eye.z),1.35,12.);
    }`,
   fragmentShader:exposure+`
    varying float alpha;
    varying vec3 flakePos;
    uniform float light,streetScale,lampLevel,winterStorm;
    uniform sampler2D lamps;
    void main(){
     vec2 q=gl_PointCoord-.5;
     float d=length(q);
     vec3 tint=vec3(.89,.95,1.)*light;
     if(lampLevel>.15){
      vec2 uv=flakePos.xz*streetScale+.5;
      float glow=texture2D(lamps,clamp(uv,.001,.999)).r*lampLevel;
      tint+=min(1.,glow*3.)*vec3(.67,.47,.21);
     }
     gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.12,.5,d))*winterOpen(flakePos));
    }`
  });
  const flakes=new T.Points(g,m);
  flakes.frustumCulled=false;flakes.renderOrder=6;flakes.visible=false;
  flakes.userData.ignoreShot=true;
  return {flakes,uniforms,capacity};
 }
 function create(T,scene,A,shelters,mobile,city={x:0,z:0},lighting,half=1280){
  const roof=shelterMap(T);
  const shared={winterTravel:{value:0},winterStorm:{value:0},winterPowder:{value:powderTile(T)},winterCity:{value:new T.Vector2(city.x,city.z)},winterDepth:{value:0},winterRoofs:{value:roof.map},winterOrigin:{value:roof.origin}};
  const {flakes,uniforms,capacity}=snowfall(T,shared,mobile,lighting,half);
  scene.add(flakes);
  const seen=new WeakSet();
  function patch(m){
   if(!m||seen.has(m))return;
   seen.add(m);bindSurface(m,shared);
  }
  function visit(o){
   if(!o.isMesh||o.isSkinnedMesh||o.userData.noSnow)return;for(let p=o.parent;p;p=p.parent)if(p.userData?.noSnow)return;
   if(Array.isArray(o.material))o.material.forEach(patch);else patch(o.material);
  }
  // Bind the initial world before the first render, and catch streamed districts
  // and new construction at a bounded rate while snow is present.
  scene.traverse(visit);
  let check=0,refresh=0,seenRevision=-1;
  A.snow??=0;A.cover??=0;A.blizzard??=0;
  function step(dt,S,cam,height,tier,inside,parts,climate){
   const snowy=A.snow>.002||A.cover>.001;
   shared.winterDepth.value=A.cover;
   flakes.visible=A.snow>.01&&!S.over&&!inside;
   if(!snowy&&!(A.rain>.01||A.dust>.01)){check=refresh=0;return}
   if(seenRevision!==revision||(refresh-=dt)<=0||Math.abs(S.x-roof.origin.x-64)>24||Math.abs(S.z-roof.origin.z-64)>24||
      Math.abs(S.y-roof.origin.y-20)>10){
    roof.update(S,shelters,parts?.());refresh=1;seenRevision=revision;
   }
   if(!snowy){check=0;return}
   if((check-=dt)<=0){scene.traverseVisible(visit);check=.85}
   uniforms.seconds.value=climate?.seconds??(uniforms.seconds.value+dt);
   const t=uniforms.seconds.value;
   const gust=.78+.18*Math.sin(t*1.17)+.13*Math.sin(t*.56);
   shared.winterStorm.value=A.blizzard*gust;
   shared.winterTravel.value=climate?.drift??(shared.winterTravel.value+dt*shared.winterStorm.value*8.5);
   if(!flakes.visible)return;
   uniforms.strength.value=A.snow*(1+A.blizzard*.31);
   uniforms.light.value=.38+.72*A.L;
   uniforms.lens.value=height*cam.projectionMatrix.elements[5]*.5;
   const baseline=tier===0?1800:tier===1?3400:capacity;
   flakes.geometry.setDrawRange(0,Math.min(capacity,Math.round(baseline*(1+.42*A.blizzard))));
  }
  return {step,inside:roof.inside,roofUniforms:{winterRoofs:shared.winterRoofs,winterOrigin:shared.winterOrigin}};
 }
 window.FrontierWinter={create,cycle,next,shelterMap,bindSurface,exposure,underRoof,coverFor,invalidate};
})();
