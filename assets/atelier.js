// Appearance changes are local to a rig. Geometry and fabric maps stay shared.
(function(){
 const W=window.FrontierWardrobe;
 const maps=new Map();
 function textile(kind){
  if(maps.has(kind))return maps.get(kind);
  const T=window.THREE,n=256,pix=new Uint8Array(n*n*4);
  let seed=143;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=(x+y*n)*4,u=x%64,v=y%64;
   const diagonal=(x+y)%5;
   let c=.91+.069*noise()+.038*Math.sin((x+2*y)*Math.PI/2);
   if(kind==='denim')c=.74+noise()*.21+(diagonal<2?.17:0);
   if(kind==='check'){
    if(u<26)c*=.61;
    if(v<26)c*=.61;
    if(u===11||v===11||u===47||v===47)c=.98;
    if(u===44||v===44)c=.18;
   }
   if(kind==='camo'){
    const a=x*Math.PI/128,b=y*Math.PI/128;
    const w=Math.cos(3*a+Math.sin(b*5))+Math.sin(6*b+Math.cos(a*5))+Math.cos(7*a-2*b)+.26*Math.sin(13*b+9*a);
    c*=w>1.24?.32:w>.3?.66:w>-.87?1:.49;
   }
   if(kind==='stripe'&&v<15)c*=v<3?.93:.4;
   const value=Math.round(Math.min(1,c)*255);
   pix.set([value,value,value,255],i);
  }
  const tex=new T.DataTexture(pix,n,n,T.RGBAFormat);
  tex.name=kind;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  maps.set(kind,tex);return tex;
 }
 // Add seam shadows and folds in bind space. The hem and sleeve borders keep
 // their original positions so there are no gaps during elbow bends.
 function cut(geo,key){
  const {position:p,normal,color,skinIndex}=geo.attributes;
  const T=window.THREE,uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
  const shades=new T.BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x);
   const arm=key==='sleeves'||[3,4,9,10].includes(skinIndex.getX(i));
   const theta=arm?Math.atan2(ax-.26,z):Math.atan2(x,z);
   const wave=Math.sin(y*133+4*Math.cos(x*18)+theta*4)+.38*Math.sin(y*185+theta*8);
   let shade=.96;
   if(key==='shirt'){
    const edge=arm?Math.abs(y-1.17):Math.abs(y-(1.409-.033*Math.cos(x*16)+.026*(z<0)+.11*ax));
    const border=Math.min(1,edge*70);
    const drape=arm?.48:Math.min(1,Math.max(.06,(1.26-y)*4));
    const pull=border*(.003+drape*(.006+.003*wave))*Math.min(1,Math.max(0,(y-.975)*24));
    p.setXYZ(i,x+normal.getX(i)*pull,y+normal.getY(i)*pull,z+normal.getZ(i)*pull);
    shade=(.925+wave*drape*.091)*(edge<.009?.61:1);
   }else if(key==='shorts'){
    shade=.91+wave*.063-(Math.abs(ax-.173)<.006?.18:0);
   }
   shades.setXYZ(i,shade,shade,shade);
   uv.setXY(i,(x+z*.52)*2.45,y*2.45);
  }
  geo.setAttribute('uv',uv);
  if(key!=='sleeves')geo.setAttribute('color',shades);
  if(key==='shirt')geo.computeVertexNormals();
 }
 // A mesh can use either skin or fabric on the forearms. Keep its skin UVs.
 function prepareCloth(design){
  for(const key of ['shirt','shorts']){
   cut(design[key].geo,key);
   design[key].material.vertexColors=true;
  }
  const sleeve=design.sleeves.geo.clone();
  cut(sleeve,'sleeves');
  design.sleeves.cloth=sleeve;
 }
 const faceFields=['jaw','nose','mouth','chin','brow'];
 function sculpt(a,look){
  const value=faceFields.map(k=>look[k]).join('/');
  if(a.face===value)return;
  a.face=value;
  const bell=(x,w)=>Math.exp(-((x/w)**2));
  for(const key of ['skin','brows']){
   const mesh=a.pieces[key],base=a.design[key].geo;
   if(!mesh.userData.ownGeometry){
    if(faceFields.every(k=>!look[k]))continue;
    mesh.geometry=base.clone();mesh.userData.ownGeometry=true;
   }
   const {position:p}=mesh.geometry.attributes,original=base.attributes.position;
   for(let i=0;i<p.count;i++){
    const x=original.getX(i),y=original.getY(i),z=original.getZ(i);
    if(y<1.435)continue;
    const front=Math.min(1,Math.max(0,(z-.016)/.065)),ax=Math.abs(x);
    const nose=bell(x,.019)*bell(y-1.553,.026)*front;
    const lip=bell(x,.038)*bell(y-1.516,.015)*front;
    const jaw=bell(y-1.5,.046)*bell(ax-.055,.031);
    const chin=bell(y-1.47,.03)*bell(x,.048)*front;
    const brows=key==='brows'?1:bell(y-1.602,.008)*front;
    p.setXYZ(i,x*(1+.0017*look.jaw*jaw+.0045*look.nose*nose+.0035*look.mouth*lip),
     y-.000105*look.chin*chin+.000063*look.brow*brows,z+.000071*look.nose*nose+.000045*look.chin*chin);
   }
   p.needsUpdate=true;
  }
 }
 function stubble(mat,amount){
  if(!mat.userData.beard){
   const strength=mat.userData.beard={value:0};
   mat.onBeforeCompile=shader=>{
    shader.uniforms.beardStrength=strength;
    shader.vertexShader='varying vec3 skinPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skinPoint=position;');
    shader.fragmentShader='varying vec3 skinPoint; uniform float beardStrength;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec3 p=skinPoint;
     float ax=abs(p.x);
     float edge=1.498+0.049*smoothstep(.022,.063,ax);
     float jaw=1.-smoothstep(edge-.013,edge+.006,p.y);
     float moustache=(1.-smoothstep(.001,.006,abs(p.y-1.525+ax*.24)))*(1.-smoothstep(.02,.032,ax));
     float grain=fract(sin(dot(floor(p*1180.),vec3(17.79,59.53,87.13)))*43758.5453);
     float mask=max(jaw,moustache)*smoothstep(1.432,1.472,p.y)*smoothstep(.005,.066,p.z);
     diffuseColor.rgb*=1.-mask*beardStrength*(.46+.48*grain);
    `);
   };
   mat.needsUpdate=true;
  }
  mat.userData.beard.value=amount/100;
 }
 function eyes(mat,hex){
  if(!mat.userData.iris){
   const tint=mat.userData.iris=new THREE.Vector4();
   mat.onBeforeCompile=shader=>{
    shader.uniforms.irisTint={value:tint};
    shader.fragmentShader='uniform vec4 irisTint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     vec4 eye = mapTexelToLinear(texture2D(map,vUv));
     float luma = dot(eye.rgb, vec3(.27,.61,.12));
     float chroma = max(max(eye.r,eye.g),eye.b)-min(min(eye.r,eye.g),eye.b);
     float mask = smoothstep(.018,.09,chroma)*(1.-smoothstep(.59,.9,luma));
     eye.rgb=mix(eye.rgb, irisTint.rgb*(.35+2.4*luma), mask*irisTint.a);
     diffuseColor*=eye;`);
   };
   mat.needsUpdate=true;
  }
  const color=new THREE.Color(hex||'#000000').convertSRGBToLinear();
  mat.userData.iris.set(color.r,color.g,color.b,hex?1:0);
 }
 function dress(a,profile,look){
  const v=a.pieces,base=a.design;
  const tint=(mesh,hex)=>mesh.material.color.set(hex).convertSRGBToLinear();
  tint(v.vest,look.accent);
  if(!v.shirt)return;
  const coat=!!v.top0,pants=look.bottom!=='shorts',external=!!v.bottom0;
  const vest=look.outer==='field'&&!coat;
  tint(v.shirt,look.shirt);tint(v.shorts,look.pants);tint(v.trousers,look.pants);
  tint(v.trim,look.accent);tint(v.trainers,look.shoes);
  v.shirt.visible=v.sleeves.visible=!coat;
  v.vest.visible=v.webbing.visible=vest;
  v.harness.visible=!vest&&!coat;
  v.straps.visible=vest||coat;
  if(v.sash){
   v.sash.visible=look.scarf==='on';
   tint(v.sash,look.neck);
  }
  if(v.cargo)v.cargo.visible=look.bottom==='cargo'&&!external;
  v.legs.visible=!pants&&!external;v.trousers.visible=pants&&!external;
  v.shorts.visible=v.waist.visible=!external;
  v.trim.visible=!external&&!pants;
  for(const key of ['bag','armor','vest','chute','trousers','shorts','shirt','helmet']){
   const piece=v[key];if(!piece)continue;
   const mat=piece.material;
   mat.bumpMap=textile('cotton');mat.bumpScale=key==='helmet'?.001:.0025;
   mat.roughness=key==='helmet'?.42:.81;
   if(key==='helmet')mat.metalness=.28;
  }
  v.shirt.material.map=textile(look.fabric);
  v.vest.material.map=textile('cotton');
  v.trousers.material.map=v.shorts.material.map=textile(look.bottom==='denim'?'denim':'cotton');
  for(const mesh of Object.values(v)){
   const slot=mesh.userData.slot;
   if(slot&&mesh.userData.dye){
    tint(mesh,slot==='top'?look.shirt:look.pants);
    if(!mesh.userData.textured)mesh.material.map=textile(slot==='top'?look.fabric:'cotton');
   }
  }
  const skin=v.skin.material;
  if(look.skin){
   const ref={rakan:[.75,.4,.26],nawaf:[.62,.35,.23],mazin:[.116,.054,.028]}[profile.id];
   skin.color.set(look.skin).convertSRGBToLinear();
   skin.color.r/=ref[0];skin.color.g/=ref[1];skin.color.b/=ref[2];
  }else skin.color.copy(base.skin.material.color);
  v.legs.material=skin;
  v.sleeves.material=look.top==='long'?v.shirt.material:skin;
  v.sleeves.geometry=look.top==='long'?base.sleeves.cloth:base.sleeves.geo;
  a.bare=look.hair==='bare';
  tint(v.crown,look.hairColor);
  v.crown.material.color.multiply(new THREE.Color(29,54,78));
  tint(v.brows,look.hairColor);
  v.brows.material.color.multiply(new THREE.Color(24,37,46));
  eyes(v.iris.material,look.iris);
  stubble(skin,look.stubble);
  sculpt(a,look);
 }
 window.FrontierAtelier={prepareCloth,dress,textile};
})();
