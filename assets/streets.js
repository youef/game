// Shared surface uniforms, plus instanced Blender street furniture.
window.createStreets=function(T,lighting){
 const loader=new T.TextureLoader();
 function tile(file,rgba){
  // The geometry can arrive before PNG decoding on mobile.
  const base=new T.DataTexture(new Uint8Array(rgba),1,1,T.RGBAFormat);
  base.needsUpdate=true;
  const slot={value:base};
  const t=loader.load('./assets/streets/'+file+'.png',ready=>{
   slot.value=ready;base.dispose();
  });
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return slot;
 }
 const uniforms={dfStone:tile('limestone',[165,154,140,255]),dfGrain:tile('aggregate',[128,128,128,255]),dfDust:{value:0},dfWater:{value:0},dfTime:{value:0}};
 const finished=new WeakSet();
 function surface(material,kind){
  if(finished.has(material))return material;
  finished.add(material);
  const m=lighting.ground(material),prior=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'|street-'+kind;
  m.onBeforeCompile=(sh,r)=>{
   prior.call(m,sh,r);Object.assign(sh.uniforms,uniforms);
   const stone=kind==='stone',road=kind==='road';
   sh.fragmentShader='uniform float dfWater,dfDust,dfTime;uniform sampler2D dfGrain,dfStone;\n'+sh.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    vec3 streetTex=texture2D(dfGrain,vStreetXZ*.075).rgb;
    float sand=dfDust*(1.-dfWater*.8);
    float damp=dfWater*(.52+.48*smoothstep(.26,.65,streetTex.r));
    ${stone?'vec3 limestone=texture2D(dfStone,vStreetXZ/2.8).rgb;diffuseColor.rgb=limestone*limestone*.78;':''}
    ${road?'diffuseColor.rgb*=.68+.32*streetTex.g+.19*streetTex.b;':''}
    diffuseColor.rgb*=1.-damp*.28;
    if(sand>.001){
     vec2 driftUV=vStreetXZ*vec2(.022,.17)-dfTime*vec2(.12,.048);
     float drift=texture2D(dfGrain,driftUV).b;
     float cover=smoothstep(.32,.8,streetTex.b*.52+drift*.48);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.32,.15),sand*(.08+.43*cover));
    }`)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor*(.88+.15*streetTex.g)-damp*.31+sand*.33,.115,.98);`);
   if(stone)sh.fragmentShader=sh.fragmentShader.replace('#include <tonemapping_fragment>',`
    float glancing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    gl_FragColor.rgb+=vec3(.16,.21,.25)*glancing*glancing*damp*min(1.,length(outgoingLight)*2.);
    #include <tonemapping_fragment>`);
  };
  return m;
 }
 const groups=[];
 let lastX=Infinity,lastZ=Infinity;
 function near(x,z){
  if(Math.abs(x-lastX)+Math.abs(z-lastZ)<6)return;
  lastX=x;lastZ=z;
  for(const {list,parts,radius} of groups){
   let count=0;
   for(const matrix of list){
    const e=matrix.elements;
    if((x-e[12])**2+(z-e[14])**2>radius*radius)continue;
    for(const batch of parts)batch.setMatrixAt(count,matrix);
    count++;
   }
   for(const batch of parts){
    batch.visible=count>0;batch.count=count;
    if(count)batch.instanceMatrix.needsUpdate=true;
   }
  }
 }
 async function cityKit(parent,X,Y,Z,ring,load){
  const {scene}=await load('./assets/streets/street.glb');
  const transforms={Kerb:[],Tactile:[],Cover:[],Drain:[],Marker:[]};
  const o=new T.Object3D();
  function add(type,x,y,z,angle=0,width=1){
   o.position.set(x,Y+y,z);o.rotation.y=angle;o.scale.set(width,1,1);o.updateMatrix();
   transforms[type].push(o.matrix.clone());
  }
  const clear=(x,z)=>Math.hypot(x-ring.x,z-ring.z)>14.15;
  for(const i of [-72,-24,24,72])for(const j of [-72,-24,24,72]){
   for(let k=0;k<4;k++){
    const angle=k*Math.PI/2,s=Math.sin(angle),c=Math.cos(angle);
    function place(type,t,d,y,width=1){
     const x=X+i+c*t+s*d,z=Z+j-s*t+c*d;
     if(clear(x,z))add(type,x,y,z,angle,width);
    }
    for(let a=-17;a<=17;a+=2){
     const cap=Math.abs(a)===17;
     place('Kerb',cap?a-Math.sign(a)*.276:a,18,0,cap?.723:1);
    }
    for(const side of [-1,1]){
     place('Drain',side*11,18.29,.045);
     for(const offset of [-.6,0,.6])place('Tactile',side*16.3+offset,17.1,.35);
    }
    if(k<2||i===-72&&k===3||j===-72&&k===2){
     place('Cover',6,20.25,.045);
     for(let t=-12.5;t<=12.5;t+=5)place('Marker',t,24,.045);
    }
   }
  }
  for(const [name,list] of Object.entries(transforms)){
   const root=scene.getObjectByName(name),parts=[];
   const range={Kerb:94,Tactile:39,Drain:47,Cover:49,Marker:68};
   groups.push({list,parts,radius:range[name]*(window.frontierMobile?.72:1)});
   root.traverse(piece=>{
    if(!piece.isMesh)return;
    const m=piece.material;
    if(m.name==='Amber'){m.emissive.setHex(0xff980c);m.emissiveIntensity=.28}
    const batch=new T.InstancedMesh(piece.geometry,m,list.length);
    batch.name='Street '+name;
    batch.visible=false;parts.push(batch);
    batch.receiveShadow=true;parent.add(batch);
   });
  }
 }
 return {surface,cityKit,update(A,t,camera){
  if(groups.length)near(camera.x,camera.z);
  uniforms.dfDust.value=A.dust;uniforms.dfWater.value=A.wet;uniforms.dfTime.value=t;
 }};
};
