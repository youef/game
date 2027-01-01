/* Terrain-only visual enrichment. Blender Institute Archive CC0 texture derivatives.
 * No change to heights, geometry topology, road/airport collisions, or water and build rules. */
(function(global){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 function ss(a,b,v){const u=clamp((v-a)/(b-a));return u*u*(3-2*u)}
 function biome(density,rock,dune,slope,height,roadClear=Infinity,hardscape=false){
  if(hardscape)return [0,0,0];
  density=clamp(density);rock=clamp(rock);dune=clamp(dune);slope=clamp(slope);
  const land=ss(-.6,2.8,height),edge=hardscape?0:ss(.5,7,roadClear);
  const grass=land*edge*ss(.09,.70,density)*(1-ss(.13,.62,rock))*(1-ss(.22,.85,dune))*(1-ss(.055,.24,slope));
  const exposed=land*edge*Math.max(ss(.27,.89,rock)*.68,ss(.045,.34,slope))*(1-ss(.32,.92,dune)*.63);
  const sand=land*(1-Math.max(exposed,grass)*.72)*(.62+.38*dune);
  return [clamp(grass),clamp(exposed),clamp(sand)];
 }
 const paths=mobile=>({sand:'./assets/world-archive/sand-color-'+(mobile?512:1024)+'.webp?v=land1',rock:'./assets/world-archive/rock-color-'+(mobile?512:1024)+'.webp?v=land1',grass:'./assets/airport-textures/ground_grass_01-color'+(mobile?'-mobile':'')+'.webp?v=archive1'});
 function create({T,mobile=false,loader=null,archive=null}={}){
  if(!T)return null;
  const list=paths(mobile),fallback=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1,T.RGBAFormat);fallback.needsUpdate=true;
  const uniforms={uLandscapeSand:{value:fallback},uLandscapeRock:{value:fallback},uLandscapeGrass:{value:fallback},uLandscapeSandReady:{value:0},uLandscapeRockReady:{value:0},uLandscapeGrassReady:{value:0},uLandscapeWet:{value:0},uLandscapeSnow:{value:0},uLandscapeWind:{value:.3},uLandscapeRange:{value:new T.Vector2(mobile?105:210,mobile?360:720)},uLandscapeAmount:{value:1}};
  const loaded=new Map(),textures=new Set(),materials=new Set();let started=false,disposed=false;
  function configure(t,kind){
   if(!t||!t.image||!(t.image.width>0)||!(t.image.height>0))return false;
   t.wrapS=t.wrapT=kind==='rock'?T.MirroredRepeatWrapping:T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=mobile?2:4;t.needsUpdate=true;return true;
  }
  function load(kind){
   const suffix=kind[0].toUpperCase()+kind.slice(1),sample=uniforms['uLandscape'+suffix],ready=uniforms['uLandscape'+suffix+'Ready'];
   const deliver=(t,owned)=>{if(disposed){if(owned)t?.dispose?.();return}if(!configure(t,kind)){loaded.set(kind,false);return}if(owned)textures.add(t);sample.value=t;ready.value=1;loaded.set(kind,true)};
   // Share the already-cached airport grass photograph when that module is present.
   // Its sampler uses a different UV transform, but world terrain samples world metres directly.
   if(kind==='grass'){
    const entry=archive?.archiveTexture?.(T,'grassColor');
    if(entry&&!entry.failed){entry.subscribe(t=>deliver(t,false));return}
   }
   try{(loader||new T.TextureLoader()).load(list[kind],t=>deliver(t,true),undefined,()=>loaded.set(kind,false))}catch{loaded.set(kind,false)}
  }
  function activate(){if(started||disposed)return;started=true;for(const kind of ['sand','rock','grass'])load(kind)}
  function wire(mat,kind,hook){
   if(!mat||materials.has(mat))return mat;
   materials.add(mat);const previous=mat.onBeforeCompile,key=mat.customProgramCacheKey?.()||'';
   mat.onBeforeCompile=function(sh,renderer){previous?.call(this,sh,renderer);hook(sh)};
   mat.customProgramCacheKey=()=>key+'|world-landscape-'+kind+'-v1';mat.needsUpdate=true;return mat;
  }
  function terrain(mat){return wire(mat,'terrain',sh=>{
   // Existing ground shader defines vW2/vRockInfo and already handles base image, pool discard,
   // cliffs and coast. Add our biome vector and blend before lighting without replacing those hooks.
   for(const name of Object.keys(uniforms))if(name!=='uLandscapeWind')sh.uniforms[name]=uniforms[name];
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 aWorldBiome;varying vec3 vWorldBiome;').replace('#include <begin_vertex>','#include <begin_vertex>\nvWorldBiome=aWorldBiome;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 vWorldBiome;
    uniform sampler2D uLandscapeSand,uLandscapeRock,uLandscapeGrass;
    uniform float uLandscapeSandReady,uLandscapeRockReady,uLandscapeGrassReady,uLandscapeWet,uLandscapeSnow,uLandscapeAmount;
    uniform vec2 uLandscapeRange;`);
   sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float archiveFade=(1.-smoothstep(uLandscapeRange.x,uLandscapeRange.y,length(vViewPosition)))*uLandscapeAmount;
    float snowMask=clamp(uLandscapeSnow,0.,1.);
    // Tile real photographed surfaces at metre scales, fade to original map before the horizon.
    if(archiveFade>.005){
     float aSand=vWorldBiome.z*uLandscapeSandReady*archiveFade;
     float aGrass=vWorldBiome.x*uLandscapeGrassReady*archiveFade;
     float aRock=max(vWorldBiome.y,smoothstep(.1,.3,vRockInfo.y)*vWorldBiome.z*.58)*uLandscapeRockReady*archiveFade;
     float wetStrength=1.-uLandscapeWet*.36;
     if(aSand>.01){
      vec3 photo=pow(max(texture2D(uLandscapeSand,vW2*.31).rgb,vec3(.0001)),vec3(2.2));
      vec3 sandTint=photo*vec3(1.12,.92,.70)*wetStrength;
      diffuseColor.rgb=mix(diffuseColor.rgb,sandTint,.51*aSand*(1.-snowMask*.35));
     }
     if(aRock>.01){
      vec2 ru=mix(vW2,vec2(vW2.x*.76+vW2.y*.65,vRockInfo.x*.86),smoothstep(.03,.28,vRockInfo.y));
      vec3 photo=pow(max(texture2D(uLandscapeRock,ru*.12).rgb,vec3(.0001)),vec3(2.2));
      float gray=dot(photo,vec3(.299,.587,.114));
      vec3 sandstone=mix(photo,gray*vec3(1.28,1.,.74),.54)*wetStrength;
      diffuseColor.rgb=mix(diffuseColor.rgb,sandstone,.58*aRock*(1.-snowMask*.35));
     }
     if(aGrass>.01){
      vec3 photo=pow(max(texture2D(uLandscapeGrass,vW2*.39).rgb,vec3(.0001)),vec3(2.2));
      vec3 groundCover=mix(photo,photo*vec3(1.12,.91,.76),.35)*wetStrength;
      diffuseColor.rgb=mix(diffuseColor.rgb,groundCover,.60*aGrass*(1.-snowMask*.52));
     }
     roughnessFactor=clamp(roughnessFactor-uLandscapeWet*.19*max(aSand,aRock),.58,1.);
    }`);
  })}
  function rock(mat){return wire(mat,'rock',sh=>{
   sh.uniforms.uLandscapeRock=uniforms.uLandscapeRock;sh.uniforms.uLandscapeRockReady=uniforms.uLandscapeRockReady;sh.uniforms.uLandscapeWet=uniforms.uLandscapeWet;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vLandscapeStone;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLandscapeStone=position;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uLandscapeRock;uniform float uLandscapeRockReady,uLandscapeWet;varying vec3 vLandscapeStone;').replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    if(uLandscapeRockReady>.5&&length(vViewPosition)<380.){
     vec2 st=vec2(vLandscapeStone.x*.77+vLandscapeStone.z*.65,vLandscapeStone.y)*.72;
     vec3 stone=pow(max(texture2D(uLandscapeRock,st).rgb,vec3(.0001)),vec3(2.2));
     float detail=dot(stone,vec3(.299,.587,.114));
     vec3 grain=vec3(.62+1.30*detail)*mix(vec3(1.),vec3(1.16,1.04,.83),.38);
     diffuseColor.rgb*=grain*(1.-uLandscapeWet*.21);
    }`);
  })}
  function grass(mat){return wire(mat,'grass',sh=>{
   sh.uniforms.uLandscapeWet=uniforms.uLandscapeWet;sh.uniforms.uLandscapeSnow=uniforms.uLandscapeSnow;sh.uniforms.uLandscapeWind=uniforms.uLandscapeWind;
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uLandscapeWind;varying float vLandscapeBlade;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLandscapeBlade=clamp(position.y,0.,1.);');
   // Existing instanced, anchored blade animation: only its amplitude and gust timing change.
   sh.vertexShader=sh.vertexShader.replace('.16*kk*hh','(.11+.16*uLandscapeWind+.025*sin(uT*.7))*kk*hh');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uLandscapeWet,uLandscapeSnow;varying float vLandscapeBlade;').replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.87,.82),uLandscapeWet*.65);
    float frozen=clamp(uLandscapeSnow*smoothstep(.22,.95,vLandscapeBlade),0.,.90);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.82,.87),frozen);`);
  })}
  function update(a){
   if(disposed)return;
   uniforms.uLandscapeWet.value=clamp(Math.max(+a?.wet||0,(+a?.rain||0)*.6));
   uniforms.uLandscapeSnow.value=clamp(Math.max(+a?.cover||0,(+a?.snow||0)*.65,(+a?.blizzard||0)*.5));
   uniforms.uLandscapeWind.value=clamp(.28+(+a?.rain||0)*.35+(+a?.dust||0)*.56+(+a?.snow||0)*.18+(+a?.blizzard||0)*.44,0,1.45);
   activate();
  }
  function setQuality(mode){const low=mode==='low',ultra=mode==='ultra';uniforms.uLandscapeRange.value.set(low?65:mobile?105:210,low?200:ultra?950:mobile?360:720);uniforms.uLandscapeAmount.value=low?.72:1}
  function dispose(){disposed=true;for(const t of textures)t.dispose();textures.clear();fallback.dispose()}
  return {terrain,rock,grass,activate,update,setQuality,dispose,uniforms,loaded};
 }
 global.FrontierWorldLandscape=Object.freeze({create,biome,paths});
})(typeof window!=='undefined'?window:globalThis);
