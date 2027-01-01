/* Original Gulf-inspired graphic treatments; no OEM artwork or hovering decals. */
(function(g){
'use strict';
const kits={
 heritage90:{number:1,ar:'تراث التسعينيات',en:'90s heritage',color:'#a92c27',accent:'#e4a244',preview:'M4 19L36 19 52 10 116 10 112 15 54 15 38 24 4 24Z'},
 classic2000:{number:2,ar:'كلاسيكي 2000',en:'2000 classic inspired',color:'#b4232b',accent:'#d99b42',preview:'M4 19L25 19 40 12 87 10 116 13 107 18 43 17 31 25 4 25Z'},
 touring2010:{number:3,ar:'خليجي 2010',en:'2010s touring',color:'#9d262c',accent:'#a9a29b',preview:'M4 22L29 19 48 10 85 8 116 11 98 17 49 15 34 25 4 26Z'},
 modern:{number:4,ar:'حديث رياضي',en:'Modern sport',color:'#263f50',accent:'#d7a347',preview:'M4 25L24 13 47 13 55 7 116 7 98 15 60 15 53 21 27 21 12 28Z'}
};
const fit={hilux:{z0:-2.43,z1:2.30,y0:.76,dy:.25,side:.575},'gulf-pickup':{z0:-2.48,z1:2.34,y0:.875,dy:.31,side:.75}};
const supports=id=>Object.hasOwn(fit,id);
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s)?s.toLowerCase():'';
function sanitize(p,id){const style=supports(id)&&typeof p?.stripeStyle==='string'&&Object.hasOwn(kits,p.stripeStyle)?p.stripeStyle:'';return {stripeStyle:style,stripeColor:style?hex(p.stripeColor):'',stripeAccent:style?hex(p.stripeAccent):''}}
function eligible(id,kind,material){if(!supports(id))return false;if(id==='hilux')return kind==='atlas-hilux';return kind==='paint'&&/^paint_body(?:\.\d+)?$/i.test(material?.name||'')}
function attach(T,m,p,id,kind,matrix){
 const kit=kits[p.stripeStyle],f=fit[id];if(!kit||!f||!matrix)return m;
 const base=m.onBeforeCompile,baseKey=m.customProgramCacheKey?.()||'',local=matrix.clone(),normal=new T.Matrix3().getNormalMatrix(local);
 const primary=new T.Color(p.stripeColor||kit.color).convertSRGBToLinear(),accent=new T.Color(p.stripeAccent||kit.accent).convertSRGBToLinear();
 m.onBeforeCompile=function(s,r){
  base?.call(this,s,r);
  s.uniforms.gsLocal={value:local};s.uniforms.gsNormal={value:normal};s.uniforms.gsFit={value:new T.Vector4(f.z0,f.z1,f.y0,f.dy)};s.uniforms.gsSide={value:f.side};s.uniforms.gsStyle={value:kit.number};s.uniforms.gsPrimary={value:primary};s.uniforms.gsAccent={value:accent};
  s.vertexShader='uniform mat4 gsLocal; uniform mat3 gsNormal; varying vec3 gsPos; varying vec3 gsN;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngsPos=(gsLocal*vec4(transformed,1.0)).xyz; gsN=normalize(gsNormal*objectNormal);');
  s.fragmentShader='varying vec3 gsPos; varying vec3 gsN; uniform vec4 gsFit; uniform float gsSide; uniform float gsStyle; uniform vec3 gsPrimary; uniform vec3 gsAccent;\nfloat gsBand(float y,float center,float width){return 1.0-smoothstep(width,width+0.018,abs(y-center));}\n'+s.fragmentShader;
  const atlas=kind==='atlas-hilux'?'\n#ifdef USE_MAP\n gsCoverage*=gMask;\n#endif\n':'';
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+
    'float gsU=clamp((gsPos.z-gsFit.x)/(gsFit.y-gsFit.x),0.0,1.0); float gsV=(gsPos.y-gsFit.z)/gsFit.w;'+
    'float gsCoverage=smoothstep(gsSide,gsSide+0.075,abs(gsPos.x))*smoothstep(0.28,0.66,abs(normalize(gsN).x));'+
    'gsCoverage*=smoothstep(gsFit.x,gsFit.x+0.10,gsPos.z)*(1.0-smoothstep(gsFit.y-0.14,gsFit.y,gsPos.z));'+atlas+
    'float gsTaper=smoothstep(0.0,0.045,gsU)*(1.0-smoothstep(0.92,1.0,gsU)); float gsMain=0.0; float gsDetail=0.0;'+
    'if(gsStyle<1.5){float mid=0.42+0.20*(1.0-smoothstep(0.23,0.41,gsU));gsMain=gsBand(gsV,mid,0.135*gsTaper);gsDetail=gsBand(gsV,mid+0.185,0.046*gsTaper)+gsBand(gsV,mid-0.185,0.025*gsTaper);}'+
    'else if(gsStyle<2.5){float mid=0.45+0.19*(1.0-smoothstep(0.22,0.43,gsU))-0.055*smoothstep(0.77,1.0,gsU);float width=(0.10+0.12*(1.0-smoothstep(0.50,1.0,gsU)))*gsTaper;gsMain=gsBand(gsV,mid,width);gsDetail=gsBand(gsV,mid-width-0.060,0.038*gsTaper)+gsBand(gsV,mid+width+0.039,0.022*gsTaper);}'+
    'else if(gsStyle<3.5){float mid=0.39+0.27*(1.0-smoothstep(0.27,0.62,gsU));float width=(0.10+0.14*sin(gsU*3.14159))*gsTaper;gsMain=gsBand(gsV,mid,width);gsDetail=gsBand(gsV,mid-width-0.095,0.060*gsTaper)*(1.0-smoothstep(0.88,1.0,gsU));}'+
    'else{float mid=0.31+0.27*(1.0-smoothstep(0.36,0.49,gsU));float width=(0.11+0.12*(1.0-gsU))*gsTaper;float gap=1.0-smoothstep(0.0,0.025,abs(gsU-0.49));gsMain=gsBand(gsV,mid,width)*(1.0-gap);gsDetail=gsBand(gsV,mid+width+0.07,0.045*gsTaper);}'+
    'diffuseColor.rgb=mix(diffuseColor.rgb,gsPrimary,clamp(gsMain*gsCoverage,0.0,1.0)); diffuseColor.rgb=mix(diffuseColor.rgb,gsAccent,clamp(gsDetail*gsCoverage,0.0,1.0));');
 };
 m.customProgramCacheKey=()=>baseKey+'|gulf-stripe-v1-'+kind;m.needsUpdate=true;return m;
}
g.FrontierGulfStripes={kits,supports,sanitize,eligible,attach};
})(typeof window!=='undefined'?window:globalThis);
