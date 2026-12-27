// Shared static street lighting, with a small reusable set of nearby lights.
window.createNightLighting=function({THREE:T,scene,half,mobile}){
 const sites=[],batches=[],materials=new Set(),level={value:0};
 const size=1024,data=new Uint8Array(size*size*4);
 const texture=new T.DataTexture(data,size,size,T.RGBAFormat);
 texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
 texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.needsUpdate=true;
 const grid=2*half/size;
 function ground(mat){
  if(!mat||materials.has(mat))return mat;
  materials.add(mat);
  const previous=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
  mat.onBeforeCompile=function(shader,renderer){
   previous.call(this,shader,renderer);
   shader.uniforms.uStreetMap={value:texture};shader.uniforms.uStreetLevel=level;shader.uniforms.uStreetHalf={value:half};
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vStreetXZ;')
    .replace('#include <project_vertex>',`#include <project_vertex>
     vec4 streetWorld=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      streetWorld=instanceMatrix*streetWorld;
     #endif
     vStreetXZ=(modelMatrix*streetWorld).xz;`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec2 vStreetXZ;uniform sampler2D uStreetMap;uniform float uStreetLevel,uStreetHalf;`)
    .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
      if(uStreetLevel>.002){
       vec2 streetUV=vStreetXZ/(2.*uStreetHalf)+.5;
       float street=texture2D(uStreetMap,streetUV).r*uStreetLevel;
       outgoingLight+=diffuseColor.rgb*vec3(1.20,.94,.62)*street*1.20;
      }
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  mat.customProgramCacheKey=()=>cache+'|street-bake-v1';mat.needsUpdate=true;
  return mat;
 }
 function register(x,y,z,range,kind='road',power=1){
  if(![x,y,z,range].every(Number.isFinite)||range<=0)return;
  sites.push({x,y,z,range,kind,power});
 }
 const poles=[];
 function pole({x,z,base,dx=0,dz=0,height=6,arm=1.7,range=19,kind='road'}){
  const n=Math.hypot(dx,dz)||1;dx/=n;dz/=n;
  const headX=x+dx*arm,headZ=z+dz*arm,y=base+height;
  poles.push({x,z,base,dx,dz,height,headX,headZ,y,arm,kind});
  register(headX,y-.10,headZ,range,kind,1);
 }
 const metal=new T.MeshStandardMaterial({color:0x4a5358,metalness:.45,roughness:.55});
 const cap=new T.MeshStandardMaterial({color:0x687179,metalness:.5,roughness:.43});
 const lens=new T.MeshStandardMaterial({color:0xccc4ad,emissive:0xffdb9a,emissiveIntensity:0,roughness:.32});
 const glowMaterials=new Set([lens]);
 function glow(mat){if(mat)glowMaterials.add(mat);return mat}
 let finished=false,halos=null;
 function finish(){
  if(finished)return;finished=true;
  const dummy=new T.Object3D(),cube=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,8);
  // One draw call per fixture part, with no per-lamp shadow maps.
  const shafts=new T.InstancedMesh(cylinder,metal,poles.length),bases=new T.InstancedMesh(cylinder,cap,poles.length);
  const arms=new T.InstancedMesh(cube,metal,poles.length),housings=new T.InstancedMesh(cube,cap,poles.length),leds=new T.InstancedMesh(cube,lens,poles.length);
  function set(mesh,i,x,y,z,w,h,d,angle=0){
   dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  }
  poles.forEach((p,i)=>{
   const angle=Math.atan2(p.dx,p.dz);
   set(shafts,i,p.x,p.base+p.height*.5,p.z,.105,p.height,.105);
   set(bases,i,p.x,p.base+.16,p.z,.28,.32,.28);
   set(arms,i,(p.x+p.headX)*.5,p.y-.10,(p.z+p.headZ)*.5,.13,.13,Math.max(.12,p.arm),angle);
   set(housings,i,p.headX,p.y-.08,p.headZ,.54,.23,.95,angle);
   set(leds,i,p.headX,p.y-.21,p.headZ,.42,.045,.80,angle);
  });
  for(const m of [shafts,bases,arms,housings,leds]){m.frustumCulled=false;m.receiveShadow=true;scene.add(m);batches.push(m)}
  // One instanced billboard batch gives the LEDs a restrained distant glow.
  const haloMat=new T.ShaderMaterial({uniforms:{uLevel:level},transparent:true,
   depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`
    varying vec2 vHaloUV;varying float vHaloFade;
    void main(){
     vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
     vHaloFade=1.-smoothstep(180.,850.,length(p.xyz));
     p.xy+=position.xy*2.6;
     vHaloUV=uv;gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`
    uniform float uLevel;varying vec2 vHaloUV;varying float vHaloFade;
    void main(){
     float r=length(vHaloUV-.5)*2.;
     float a=(exp(-r*r*9.)-exp(-9.))*uLevel*vHaloFade*.53;
     gl_FragColor=vec4(1.,.82,.52,max(0.,a));
    }`});
  halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),haloMat,poles.length);
  poles.forEach((p,i)=>set(halos,i,p.headX,p.y-.22,p.headZ,1,1,1));
  halos.frustumCulled=false;halos.visible=false;halos.renderOrder=3;scene.add(halos);
  // Baked light coverage follows actual fixture positions across the whole 2.56 km map.
  for(const s of sites){
   const cx=(s.x+half)/grid,cz=(s.z+half)/grid,r=s.range/grid;
   for(let j=Math.max(0,Math.floor(cz-r));j<=Math.min(size-1,Math.ceil(cz+r));j++)
   for(let i=Math.max(0,Math.floor(cx-r));i<=Math.min(size-1,Math.ceil(cx+r));i++){
    const t=Math.hypot(i+.5-cx,j+.5-cz)/r;if(t>=1)continue;
    const value=(1-t*t)**2*s.power*.78,k=(j*size+i)*4;
    data[k]=Math.min(255,data[k]+Math.round(value*255));data[k+1]=data[k+2]=data[k];data[k+3]=255;
   }
  }
  texture.needsUpdate=true;
 }
 const lights=Array.from({length:mobile?2:4},()=>{
  const light=new T.PointLight(0xffdba7,0,22,2);light.castShadow=false;scene.add(light);return light;
 });
 let chosen=[],lastX=Infinity,lastZ=Infinity,lastOver=false;
 function step(x,z,amount,over=false){
  level.value=Math.max(0,Math.min(1,amount));
  for(const m of glowMaterials)m.emissiveIntensity=level.value*2.7;
  if(halos)halos.visible=level.value>.01;
  if(Math.hypot(x-lastX,z-lastZ)>6||over!==lastOver){
   lastX=x;lastZ=z;lastOver=over;
   chosen=over?[]:sites.map(s=>({s,d:Math.hypot(s.x-x,s.z-z)}))
    .filter(p=>p.d<Math.max(25,p.s.range+5)).sort((a,b)=>a.d-b.d).slice(0,lights.length).map(p=>p.s);
  }
  for(let i=0;i<lights.length;i++){
   const p=chosen[i],light=lights[i];
   if(!p){light.intensity=0;continue;}
   light.position.set(p.x,p.y,p.z);light.distance=p.range+5;light.intensity=level.value*1.9*p.power;
  }
 }
 function nearPole(x,z,r){return poles.some(p=>Math.hypot(p.x-x,p.z-z)<r+.7)}
 return {ground,glow,register,pole,finish,step,nearPole,sites,poles,lights,level,texture};
};
