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
   if(kind==='twill')c=.82+.11*Math.sin((x+2*y)*Math.PI/4)+.035*noise();
   if(kind==='wool'){const zig=(Math.floor(x/16)%2?x+y:x-y);c=.79+.14*Math.cos(zig*Math.PI/4)+.045*noise()}
   if(kind==='strand')c=.78+.12*Math.cos(x*Math.PI/2+Math.sin(y*.15))+.03*noise();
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
 // Shared approved photographic PBR textile maps. Albedos are dye-neutral grayscale
 // derived from original archive cloth photographs; they never replace authored face/eye art.
 const archive=new Map(),finishStates=new WeakMap();
 const family=kind=>kind==='wool'?'wool':kind==='twill'||kind==='denim'?'twill':'cotton';
 const plain=new Set(['cotton','twill','wool','denim']);
 function archiveMap(kind,channel){
  const key=kind+'-'+channel;if(archive.has(key))return archive.get(key);
  const T=window.THREE,entry={texture:null,failed:false,listeners:new Set()};
  archive.set(key,entry);
  const fail=()=>{entry.failed=true;entry.listeners.clear()};
  if(typeof document==='undefined'||!T.TextureLoader){fail();return entry}
  try{
   new T.TextureLoader().load('./assets/character-textures/'+key+(window.frontierMobile&&key.endsWith('-normal')?'-mobile':'')+'.webp?v=clothArchive1',tex=>{
    if(!tex?.image||!(tex.image.width>0)||!(tex.image.height>0)){fail();return}
    tex.name='Archive textile '+key;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(channel==='normal'?2:1,channel==='normal'?2:1);
    // Color maps are neutral reflectance masks; keep linear values so RGB dye remains exact.
    if(T.LinearEncoding!==undefined)tex.encoding=T.LinearEncoding;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;
    entry.texture=tex;for(const fn of entry.listeners)try{fn(tex)}catch{}entry.listeners.clear();
   },undefined,fail);
  }catch{fail()}
  return entry;
 }
 function watch(entry,fn){
  if(entry.texture){fn(entry.texture);return ()=>{}}if(entry.failed)return ()=>{};
  entry.listeners.add(fn);return ()=>entry.listeners.delete(fn);
 }
 function finishFabric(mat,kind='cotton',opts={}){
  if(!mat)return mat;
  const replaceColor=opts.replaceColor!==false,group=family(kind),tag=kind+':'+replaceColor;
  const previous=finishStates.get(mat);
  if(previous?.tag===tag)return mat;
  if(previous){for(const off of previous.off)off()}
  const state={tag,off:[]};finishStates.set(mat,state);
  if(!previous)mat.addEventListener('dispose',()=>{const live=finishStates.get(mat);if(live){for(const off of live.off)off();finishStates.delete(mat)}});
  mat.userData.frontierDetail='fabric';mat.userData.frontierFabric=kind;
  if(replaceColor)mat.map=textile(kind);
  mat.normalMap=null;mat.bumpMap=textile(group);mat.bumpScale=kind==='wool'?.0032:.0018;
  mat.roughness=kind==='wool'?.91:kind==='twill'||kind==='denim'?.79:.84;mat.metalness=.015;
  if(replaceColor&&plain.has(kind))state.off.push(watch(archiveMap(group,'color'),tex=>{
   if(finishStates.get(mat)!==state)return;mat.map=tex;mat.needsUpdate=true;
  }));
  state.off.push(watch(archiveMap(group,'normal'),tex=>{
   if(finishStates.get(mat)!==state)return;mat.normalMap=tex;mat.normalScale.set(kind==='wool'?.36:.27,kind==='wool'?.36:.27);mat.bumpMap=null;mat.needsUpdate=true;
  }));
  mat.needsUpdate=true;return mat;
 }
 let pores=null;
 function skinPores(){
  if(pores)return pores;const T=window.THREE,n=128,pix=new Uint8Array(n*n*4);let seed=9271;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const points=[];for(let i=0;i<520;i++)points.push([rnd()*n,rnd()*n,.6+rnd()*1.6,.18+rnd()*.22]);
  const values=new Float32Array(n*n);for(let i=0;i<values.length;i++)values[i]=.56+(rnd()-.5)*.08;
  for(const [cx,cy,r,depth] of points)for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
   const ix=Math.floor(cx)+x,iy=Math.floor(cy)+y,d2=((ix-cx)**2+(iy-cy)**2)/(r*r);
   const k=((ix+n)%n)+((iy+n)%n)*n;values[k]-=Math.exp(-2*d2)*depth;
  }
  for(let i=0;i<values.length;i++){const v=Math.round(Math.max(0,Math.min(1,values[i]))*255);pix.set([v,v,v,255],i*4)}
  pores=new T.DataTexture(pix,n,n,T.RGBAFormat);pores.name='Procedural skin microrelief';pores.wrapS=pores.wrapT=T.RepeatWrapping;pores.repeat.set(8,8);
  pores.magFilter=T.LinearFilter;pores.minFilter=T.LinearMipmapLinearFilter;pores.generateMipmaps=true;pores.needsUpdate=true;return pores;
 }
 function finishSkin(mat){
  if(!mat||mat.userData.frontierDetail==='skin'&&mat.bumpMap===skinPores())return;mat.userData.frontierDetail='skin';mat.roughness=.64;mat.metalness=0;mat.bumpMap=skinPores();mat.bumpScale=.0009;mat.needsUpdate=true;
 }
 // A second, shared and tileable micro-surface for the approved Yusuf model.
 // Its original albedo, vertex colors, facial geometry and eye material remain
 // untouched. Linear roughness data varies between drier and slightly oily
 // skin; subtle millimetre-scale pores avoid wax/plastic highlights.
 let yusufDetail=null;
 function yusufSkinDetail(){
  if(yusufDetail)return yusufDetail;
  const T=window.THREE,n=256,rough=new Uint8Array(n*n*4),height=new Uint8Array(n*n*4);
  let state=0x61a91c2d;const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const pore=new Float32Array(n*n);
  for(let i=0;i<1350;i++){
   const px=rnd()*n,py=rnd()*n,r=.38+rnd()*1.05,depth=.08+.20*rnd();
   for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
    const x=Math.floor(px)+dx,y=Math.floor(py)+dy,d=(x-px)**2+(y-py)**2;
    pore[((y+n)%n)*n+(x+n)%n]+=Math.exp(-2*d/(r*r))*depth;
   }
  }
  const tau=Math.PI*2;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=y*n+x,k=i*4;
   const patch=.5+.19*Math.sin(tau*x/n*3+Math.cos(tau*y/n*2))+.14*Math.cos(tau*y/n*4+Math.sin(tau*x/n*2));
   const fine=.5+.018*Math.sin(tau*x/n*27+tau*y/n*13)+.05*(rnd()-.5)-pore[i];
   const rv=Math.round(255*Math.max(.57,Math.min(.96,.74+.20*(patch-.5)+.02*(rnd()-.5)+pore[i]*.11)));
   const hv=Math.round(255*Math.max(0,Math.min(1,fine)));
   rough.set([rv,rv,rv,255],k);height.set([hv,hv,hv,255],k);
  }
  function texture(pix,name,repeat){
   const t=new T.DataTexture(pix,n,n,T.RGBAFormat);t.name=name;
   t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);
   t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
   // Data maps intentionally remain linear, never sRGB.
   if('colorSpace'in t&&T.NoColorSpace!==undefined)t.colorSpace=T.NoColorSpace;
   return t;
  }
  return yusufDetail={bump:texture(height,'Yusuf skin pores — linear microrelief',9),roughness:texture(rough,'Yusuf natural skin roughness — linear',3)};
 }
 function finishYusufSkin(mat){
  if(!mat)return;
  const d=yusufSkinDetail();
  if(mat.userData.frontierDetail==='yusuf-skin'&&mat.bumpMap===d.bump)return;
  mat.userData.frontierDetail='yusuf-skin';
  mat.metalness=0;mat.roughness=.84;mat.roughnessMap=d.roughness;mat.bumpMap=d.bump;mat.bumpScale=.00065;
  if('clearcoat'in mat){mat.clearcoat=0;mat.clearcoatRoughness=.7}
  mat.needsUpdate=true;
 }
 function finishHair(mat){
  if(!mat||mat.userData.frontierDetail==='hair'&&mat.bumpMap===textile('strand'))return;mat.userData.frontierDetail='hair';mat.roughness=.86;mat.metalness=0;mat.bumpMap=textile('strand');mat.bumpScale=.0011;mat.needsUpdate=true;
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
  for(const key of ['skin','brows','beard','beardBase','beardStubble','moustache','moustacheBase']){
   const mesh=a.pieces[key],base=a.design[key]?.geo;if(!mesh||!base)continue;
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
   p.needsUpdate=true;mesh.geometry.computeVertexNormals();
  }
 }
 function prepareSkinRest(geo){
  if(!geo?.attributes?.position||!geo.attributes.normal)return;
  if(!geo.attributes.qafarSkinRest)geo.setAttribute('qafarSkinRest',geo.attributes.position.clone());
  if(!geo.attributes.qafarSkinRestNormal)geo.setAttribute('qafarSkinRestNormal',geo.attributes.normal.clone());
 }
 function stubble(mat,amount,anatomy=false){
  if(!mat.userData.beard){
   const strength=mat.userData.beard={value:0};
   mat.onBeforeCompile=shader=>{
    shader.uniforms.beardStrength=strength;
    shader.vertexShader=(anatomy?'attribute vec3 qafarSkinRest; attribute vec3 qafarSkinRestNormal;\n':'')+'varying vec3 skinPoint; varying vec3 skinNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skinPoint=position; skinNormal=normal;'+(anatomy?'\n if(qafarSkinRest.y<1.35){skinPoint=qafarSkinRest; skinNormal=qafarSkinRestNormal;}':''));
    shader.fragmentShader='varying vec3 skinPoint; varying vec3 skinNormal; uniform float beardStrength;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     vec3 p=skinPoint;
     float ax=abs(p.x);
     float edge=1.498+0.049*smoothstep(.022,.063,ax);
     float jaw=1.-smoothstep(edge-.013,edge+.006,p.y);
     float moustache=(1.-smoothstep(.001,.006,abs(p.y-1.525+ax*.24)))*(1.-smoothstep(.02,.032,ax));
     float grain=fract(sin(dot(floor(p*1180.),vec3(17.79,59.53,87.13)))*43758.5453);
     float mask=max(jaw,moustache)*smoothstep(1.432,1.472,p.y)*smoothstep(.005,.066,p.z);
     diffuseColor.rgb*=1.-mask*beardStrength*(.46+.48*grain);
     float faceWarm=smoothstep(.035,.092,p.z)*(1.-smoothstep(.055,.09,abs(ax-.05)))*(1.-smoothstep(.027,.078,abs(p.y-1.565)));
     float noseU=p.x/.025,noseV=(p.y-1.555)/.024;
     float noseWarm=exp(-noseU*noseU-noseV*noseV)*smoothstep(.05,.105,p.z);
     float warmth=clamp(faceWarm*.55+noseWarm*.55,0.,1.);
     diffuseColor.rgb*=vec3(1.+.035*warmth,1.-.018*warmth,1.-.032*warmth);
     ${anatomy?`     // The masks are in the exported avatar's bind coordinates, so the
     // nail plates and crease landmarks stay attached in all skinned poses.
     float handZone=smoothstep(.19,.213,ax)*(1.-smoothstep(.816,.835,p.y));
     float outer=smoothstep(-.08,.49,skinNormal.x*sign(p.x));
     float palm=(1.-smoothstep(-.73,-.15,skinNormal.x*sign(p.x)));
     // Five separate existing digits: pinky, ring, middle, index, thumb.
     vec2 f=vec2(p.z,p.y);
     vec2 q0=(f-vec2(-.010,.708))/vec2(.0045,.0065);
     vec2 q1=(f-vec2(.014,.681))/vec2(.0053,.0071);
     vec2 q2=(f-vec2(.049,.670))/vec2(.0056,.0075);
     vec2 q3=(f-vec2(.092,.687))/vec2(.0054,.0074);
     vec2 q4=(f-vec2(.109,.742))/vec2(.0048,.0064);
     float d=min(min(dot(q0,q0),dot(q1,q1)),min(min(dot(q2,q2),dot(q3,q3)),dot(q4,q4)));
     float nd=handZone*outer;
     float nail=nd*(1.-smoothstep(.73,1.00,d));
     float nailRim=nd*smoothstep(.62,.80,d)*(1.-smoothstep(.86,1.08,d));
     // Fine fingertip fold bands follow each existing finger's length,
     // rather than drawing stripes across adjacent finger or palm.
     float c0=exp(-pow(abs((p.z+.004)/.012),2.))*exp(-pow(abs((p.y-.730)/.0013),2.));
     float c1=exp(-pow(abs((p.z-.018)/.010),2.))*max(exp(-pow(abs((p.y-.707)/.0012),2.)),.65*exp(-pow(abs((p.y-.726)/.0011),2.)));
     float c2=exp(-pow(abs((p.z-.049)/.010),2.))*max(exp(-pow(abs((p.y-.697)/.0013),2.)),.65*exp(-pow(abs((p.y-.719)/.0013),2.)));
     float c3=exp(-pow(abs((p.z-.083)/.011),2.))*max(exp(-pow(abs((p.y-.713)/.0013),2.)),.65*exp(-pow(abs((p.y-.735)/.0012),2.)));
     float c4=exp(-pow(abs((p.z-.103)/.012),2.))*exp(-pow(abs((p.y-.765)/.0012),2.));
     float digitFold=handZone*max(max(c0,c1),max(max(c2,c3),c4));
     float palmArea=handZone*smoothstep(.018,.030,p.z)*(1.-smoothstep(.074,.093,p.z))*smoothstep(.737,.748,p.y)*(1.-smoothstep(.799,.817,p.y));
     float life=p.y-(.803-.75*(p.z-.035)+8.*pow(abs(p.z-.055),2.));
     float heart=p.y-(.758+.29*(p.z-.048)+3.*pow(abs(p.z-.05),2.));
     float head=p.y-(.776-.34*(p.z-.05));
     float palmFold=palmArea*palm*max(exp(-pow(abs(life/.0015),2.)),max(.82*exp(-pow(abs(heart/.0012),2.)),.72*exp(-pow(abs(head/.0011),2.))));
     float knuckle=handZone*outer*exp(-pow(abs((p.y-.745)/.016),2.))*(.5+.5*cos(p.z*225.));
     float legZone=(1.-smoothstep(.19,.21,ax))*smoothstep(.40,.45,p.y)*(1.-smoothstep(.55,.61,p.y));
     float kneeFront=legZone*smoothstep(.13,.74,skinNormal.z);
     float kneeBack=legZone*(1.-smoothstep(-.76,-.17,skinNormal.z));
     // The knee creases taper toward the sides and aren't perfectly
     // mirrored stripes. A diffuse patch describes the patella.
     float kneeSpan=exp(-pow(abs((ax-.115)/.042),2.));
     float kneeArc=p.y-.495-2.4*pow(abs(ax-.12),2.)+.0016*sin(ax*137.+sign(p.x)*.8);
     float kneeFold=kneeSpan*(kneeFront*(exp(-pow(abs(kneeArc/.0017),2.))+.48*exp(-pow(abs((kneeArc-.008)/.0015),2.)))+kneeBack*.72*exp(-pow(abs((p.y-.488+.003*cos(ax*82.))/.0018),2.)));
     // Actual elbow and wrist centres in the approved rig. These masks
     // are in original bind space before morph targets and skinning:
     // bends and finger articulation carry the surface landmarks.
     float armZone=smoothstep(.205,.232,ax)*smoothstep(.82,.87,p.y)*(1.-smoothstep(1.19,1.27,p.y));
     float elbowArea=armZone*exp(-pow(abs((p.y-1.072)/.047),2.))*exp(-pow(abs((ax-.267)/.045),2.));
     float elbowInside=elbowArea*smoothstep(.03,.75,skinNormal.z);
     float elbowTip=elbowArea*(1.-smoothstep(-.83,-.15,skinNormal.z));
     float elbowArc=p.y-1.068+.19*(ax-.267)-.0022*sin(ax*143.+sign(p.x)*.6);
     float elbowFold=elbowInside*(exp(-pow(abs(elbowArc/.0015),2.))+.44*exp(-pow(abs((elbowArc+.0075)/.0013),2.)))+elbowTip*.48*exp(-pow(abs((elbowArc-.006)/.0016),2.));
     float wristArea=handZone*smoothstep(.807,.816,p.y)*(1.-smoothstep(.831,.840,p.y))*palm;
     float wristArc=p.y-.823+.13*(p.z-.034)+.0009*cos(p.z*132.);
     float wristFold=wristArea*(exp(-pow(abs(wristArc/.0010),2.))+.48*exp(-pow(abs((wristArc+.004)/.00085),2.)));
     // Fine bind-coordinate pigment/relief variation on arms and shins.
     // It is intentionally neutral and does not change the approved face.
     float exposedLeg=(1.-smoothstep(.193,.21,ax))*smoothstep(.202,.23,p.y)*(1.-smoothstep(.75,.8,p.y));
     float limb=max(max(armZone,handZone),exposedLeg);
     float mottled=limb*(sin(p.y*117.+p.z*83.+sin(p.x*91.))*.013+cos(p.z*191.+p.x*121.)*.008);
     float dryJoint=max(elbowTip,kneeFront*.8);
     float jointTint=max(max(knuckle*.067,kneeFront*.054),elbowTip*.06);
     diffuseColor.rgb*=vec3(1.+.04*jointTint,1.-jointTint,1.-jointTint*.9)*(1.+mottled);
     diffuseColor.rgb*=1.-.15*digitFold-.18*palmFold-.12*kneeFold-.12*elbowFold-.10*wristFold-.032*nailRim;
     // Natural translucent nail tone, not opaque white or painted nails.
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.28,1.34)+vec3(.017,.012,.010),nail*.83);
`:''}
    `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     roughnessFactor=clamp(roughnessFactor-.06*noseWarm+.025*faceWarm,.52,.78);
     ${anatomy?'roughnessFactor=mix(roughnessFactor,.43,nail); roughnessFactor=clamp(roughnessFactor+.065*max(max(digitFold,palmFold),max(max(kneeFold,elbowFold),wristFold))+.055*dryJoint,.39,.89);':''}
    `).replace('#include <normal_fragment_maps>', `
    #include <normal_fragment_maps>
    ${anatomy?`
    #ifdef USE_BUMPMAP
    // Fractional millimetre relief follows the original crease mask;
    // derivatives respect the visible animated/skinned geometry.
    float skinGrain=grain-.5;
    float fadeGrain=1.-smoothstep(.00045,.0012,max(length(dFdx(p)),length(dFdy(p))));
    float relief=-.00013*(digitFold+palmFold+kneeFold+elbowFold+wristFold)+.00009*nail+.000009*limb*skinGrain*fadeGrain;
    normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief)),faceDirection);
    #endif
    `:''}
    `);
   };
   mat.customProgramCacheKey=()=>anatomy?'frontier-skin-yusuf-anatomy-v3-rest':'frontier-skin-stubble';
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
  if(profile.id==='yusuf')finishYusufSkin(v.skin?.material);else finishSkin(v.skin?.material);
  if(!v.shirt){for(const key of ['cloth','vest','bag','chute','sash'])if(v[key])finishFabric(v[key].material,key==='cloth'?look.fabric:'cotton',{replaceColor:false});finishHair(v.crown?.material);stubble(v.skin.material,look.stubble);return}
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
  for(const key of ['bag','armor','vest','chute','trousers','shorts','shirt','helmet','sash','trainers']){
   const piece=v[key];if(!piece)continue;const mat=piece.material;
   if(key==='helmet'){mat.bumpMap=textile('cotton');mat.bumpScale=.001;mat.roughness=.42;mat.metalness=.28;continue}
   if(key==='armor'){mat.bumpMap=textile('cotton');mat.bumpScale=.0016;continue} // existing equipment finish levels remain authoritative
   if(key==='trainers'){mat.bumpMap=textile('cotton');mat.bumpScale=.0018;mat.roughness=.76;mat.metalness=.02;mat.userData.frontierDetail='shoe';continue}
   const kind=key==='shirt'?look.fabric:(key==='shorts'||key==='trousers')&&look.bottom==='denim'?'denim':key==='sash'&&look.fabric==='wool'?'wool':'cotton';
   finishFabric(mat,kind,{replaceColor:!piece.userData.textured});
  }
  for(const mesh of Object.values(v)){
   const slot=mesh.userData.slot;
   if(slot&&mesh.userData.dye){
    tint(mesh,slot==='top'?look.shirt:look.pants);
    const kind=slot==='top'&&look.top!=='thobe'?look.fabric:slot==='bottom'&&look.bottom==='denim'?'denim':'cotton';
    finishFabric(mesh.material,kind,{replaceColor:!mesh.userData.textured});
   }
   if(/frontier-(Shemagh|Selvedge|Agal)$/.test(mesh.name)){
    const isAgal=mesh.name==='frontier-Agal';finishFabric(mesh.material,isAgal?'wool':'cotton',{replaceColor:!mesh.userData.textured&&!isAgal});
   }
   if(mesh.material.name==='Hardware'){mesh.material.metalness=.42;mesh.material.roughness=.39}
  }
  const skin=v.skin.material;
  if(look.skin){
   const ref={rakan:[.75,.4,.26],nawaf:[.62,.35,.23],mazin:[.116,.054,.028],yusuf:[.57,.37,.24]}[profile.id];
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
  finishHair(v.crown.material);finishHair(v.brows.material);
  v.iris.material.roughness=profile.id==='yusuf'?.115:.28;v.iris.material.metalness=0;
  if(profile.id==='yusuf'&&'clearcoat' in v.iris.material){v.iris.material.clearcoat=.9;v.iris.material.clearcoatRoughness=.055;}
  eyes(v.iris.material,look.iris);
  if(profile.id==='yusuf'){for(const mesh of [v.skin,v.legs,v.sleeves])if(mesh?.material===skin)prepareSkinRest(mesh.geometry);}
  stubble(skin,look.stubble,profile.id==='yusuf');
  sculpt(a,look);
 }
 window.FrontierAtelier={prepareSkinRest,prepareCloth,dress,textile,finishFabric,finishSkin,archiveMap};
})();
