/* Original CC0 Blender Institute archive texture derivatives. See airport-textures/SOURCES.md.
   Deferred, shared texture maps. The existing procedural finishes remain until successful load. */
(function(global){
 'use strict';
 const catalogs=Object.freeze({
  metal:{normal:.18,roughness:.65},marble:{normal:.30,roughness:.68},floor:{normal:.47,roughness:.82},carpet:{normal:.41,roughness:.95}
 });
 const wet={value:0},pending=[],seen=new WeakMap(),caches=new WeakMap();let active=false;
 function paths(kind,mobile=!!global.frontierMobile){
  if(kind==='wet')return {color:'wet-color-512.webp'};
  if(!catalogs[kind])return {};
  return {color:kind+'-color-'+(mobile?512:1024)+'.webp',normal:kind+'-normal-'+(mobile?256:512)+'.webp',roughness:kind+'-roughness-'+(mobile?256:512)+'.webp'};
 }
 function cacheFor(T){let c=caches.get(T);if(!c){c={images:new Map(),maps:new Map()};caches.set(T,c)}return c}
 function image(T,name){
  const c=cacheFor(T);if(c.images.has(name))return c.images.get(name);
  const p=new Promise(resolve=>{
   if(!T.TextureLoader){resolve(null);return}
   const done=tex=>{if(!tex){resolve(null);return}tex.userData=tex.userData||{};tex.userData.airportShared=true;resolve(tex)};
   const fail=()=>resolve(null);
   try{new T.TextureLoader().load('./assets/airport-textures/'+name+'?v=cc0-1',done,undefined,fail)}catch(_){fail()}
  });c.images.set(name,p);return p;
 }
 function getMap(T,name,kind,rx,ry){
  const c=cacheFor(T),key=[name,kind,rx,ry].join('|');if(c.maps.has(key))return c.maps.get(key);
  const p=image(T,name).then(base=>{
   if(!base)return null;
   const t=base.clone();t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);
   t.encoding=kind==='color'?T.sRGBEncoding:T.LinearEncoding;
   t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=global.frontierMobile?2:4;
   t.userData=t.userData||{};t.userData.airportShared=true;t.userData.sourceName=name;t.needsUpdate=true;return t;
  });c.maps.set(key,p);return p;
 }
 function schedule(fn,immediate=false){if(active||immediate)fn();else pending.push(fn)}
 function activate(){if(active)return;active=true;while(pending.length)pending.shift()()}
 function apply(T,mat,kind,opts={}){
  if(!T||!mat||(!catalogs[kind]&&kind!=='wet'))return mat;
  let already=seen.get(mat);if(!already){already=new Set();seen.set(mat,already)}if(already.has(kind))return mat;already.add(kind);
  mat.userData=mat.userData||{};let disposed=false;mat.addEventListener?.('dispose',()=>{disposed=true});
  const rx=Math.max(.05,opts.repeatX??1),ry=Math.max(.05,opts.repeatY??rx),mobile=opts.mobile??!!global.frontierMobile;
  if(kind==='wet'){
   schedule(async()=>{if(disposed)return;const texture=await getMap(T,paths(kind,mobile).color,'mask',1,1);if(!texture||disposed)return;
    const compile=mat.onBeforeCompile,oldKey=mat.customProgramCacheKey?.bind(mat);
    mat.onBeforeCompile=function(sh,renderer){
     compile?.call(this,sh,renderer);sh.uniforms.uArchiveWetMask={value:texture};sh.uniforms.uArchiveWet={value:0};sh.uniforms.uArchiveWet=wet;
     sh.vertexShader='varying vec2 vArchiveWetPosition;\n'+sh.vertexShader;
     sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec4 archiveWetPoint=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       archiveWetPoint=instanceMatrix*archiveWetPoint;
     #endif
     vArchiveWetPosition=(modelMatrix*archiveWetPoint).xz;`);
     sh.fragmentShader=`uniform sampler2D uArchiveWetMask;
     uniform float uArchiveWet;
     varying vec2 vArchiveWetPosition;
     float archiveWetPatch(){vec2 uv=abs(fract(vArchiveWetPosition*.16*.5)*2.-1.);return texture2D(uArchiveWetMask,uv).r;}\n`+sh.fragmentShader;
     sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float archiveWetVariation=archiveWetPatch()*uArchiveWet;
      diffuseColor.rgb*=1.-.16*archiveWetVariation;`);
     sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=max(.13,roughnessFactor-.14*archiveWetVariation);`);
    };
    mat.customProgramCacheKey=()=> 'archive-wet-v1-'+(oldKey?.()||'');mat.userData.archiveWetTexture=texture.userData.sourceName;mat.needsUpdate=true;
   },!!opts.immediate);return mat;
  }
  const names=paths(kind,mobile),preset=catalogs[kind];
  schedule(async()=>{
   if(disposed)return;
   const requests=[opts.color===false?Promise.resolve(null):getMap(T,names.color,'color',rx,ry),opts.normal===false?Promise.resolve(null):getMap(T,names.normal,'normal',rx,ry),opts.roughnessMap===false?Promise.resolve(null):getMap(T,names.roughness,'roughness',rx,ry)];
   const [map,normal,rough]=await Promise.all(requests);if(disposed)return;
   if(map){mat.map=map;if(opts.tint!==undefined)mat.color?.setHex(opts.tint)}
   if(normal){mat.normalMap=normal;mat.normalScale?.setScalar?.(opts.normalStrength??preset.normal)}
   if(rough){mat.roughnessMap=rough;mat.roughness=opts.roughness??preset.roughness}
   if(map||normal||rough){mat.userData.archiveTextureKind=kind;mat.userData.archiveTextureTier=mobile?'mobile':'desktop';mat.needsUpdate=true}
  },!!opts.immediate);
  return mat;
 }
 function weather(state={}){wet.value=Math.min(1,Math.max(0,Number(state.wet)||0,Number(state.rain)||0))}
 global.FrontierAirportSurfaceTextures=Object.freeze({apply,activate,weather,paths,get active(){return active}});
})(typeof window!=='undefined'?window:globalThis);
