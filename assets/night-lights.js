// Shared static street lighting, with a small reusable set of nearby lights.
window.createNightLighting=function({THREE:T,scene,half,mobile}){
 const sites=[],batches=[],materials=new Set(),level={value:0};
 // Spatial lookup is also populated during construction, so decoration tests
 // can use it before finish() without changing the collision or bake layout.
 const cell=96,siteCells=new Map(),poleCells=new Map();
 const key=(x,z)=>x+':'+z;
 function insert(map,x,z,value){
  const k=key(Math.floor(x/cell),Math.floor(z/cell));
  let bucket=map.get(k);if(!bucket)map.set(k,bucket=[]);bucket.push(value);
 }
 function nearby(map,x,z,r,visit){
  for(let iz=Math.floor((z-r)/cell);iz<=Math.floor((z+r)/cell);iz++)
   for(let ix=Math.floor((x-r)/cell);ix<=Math.floor((x+r)/cell);ix++){
    const bucket=map.get(key(ix,iz));if(bucket)for(const item of bucket)visit(item);
   }
 }
 let maxReach=25;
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
  const site={x,y,z,range,kind,power,index:sites.length};sites.push(site);insert(siteCells,x,z,site);maxReach=Math.max(maxReach,range+5);
 }
 const poles=[];
 function pole({x,z,base,dx=0,dz=0,height=6,arm=1.7,range=19,kind='road'}){
  const n=Math.hypot(dx,dz)||1;dx/=n;dz/=n;
  const headX=x+dx*arm,headZ=z+dz*arm,y=base+height;
  const p={x,z,base,dx,dz,height,headX,headZ,y,arm,kind,index:poles.length};poles.push(p);insert(poleCells,x,z,p);
  register(headX,y-.10,headZ,range,kind,1);
 }
 // Refine the original fixtures: galvanized tapered poles, powder-coated
 // head and foot, diffusing lens. Identical dimensions and illumination.
 const metal=new T.MeshStandardMaterial({name:'Original street fixture | galvanized steel',color:0x626970,metalness:.67,roughness:.45});
 const cap=new T.MeshStandardMaterial({name:'Original street fixture | enamel',color:0x505b63,metalness:.54,roughness:.39});
 const lens=new T.MeshStandardMaterial({name:'Original street fixture | diffuser',color:0xe5decb,emissive:0xffdb9a,emissiveIntensity:0,roughness:.24});
 const glowMaterials=new Set([lens]);
 function glow(mat){if(mat)glowMaterials.add(mat);return mat}
 let finished=false,halos=null,matrixSource=[],lastVisibleX=Infinity,lastVisibleZ=Infinity,lastVisibleOver=false,visibleIndices=null;
 // Keep the original six draw batches, but upload only nearby fixtures.
 // The extra range covers the halo shader's 850m fade and camera offset.
 const visibleRange=mobile?1050:1500,refreshDistance=32;
 function updateVisible(x,z,over){
  if(!finished||!matrixSource.length)return;
  if(Math.hypot(x-lastVisibleX,z-lastVisibleZ)<=refreshDistance&&over===lastVisibleOver)return;
  lastVisibleX=x;lastVisibleZ=z;lastVisibleOver=over;
  let visible;
  const capacity=matrixSource[0].length/16;
  if(over)visible=poles.slice(0,capacity);
  else{
   visible=[];const radius=visibleRange+refreshDistance;
   nearby(poleCells,x,z,radius,p=>{if(p.index<capacity&&Math.hypot(p.x-x,p.z-z)<=radius)visible.push(p)});
   visible.sort((a,b)=>a.index-b.index);
  }
  if(visibleIndices&&visibleIndices.length===visible.length&&visible.every((p,i)=>p.index===visibleIndices[i]))return;
  visibleIndices=visible.map(p=>p.index);
  const meshes=[...batches,halos];
  for(let b=0;b<meshes.length;b++){
   const m=meshes[b],src=matrixSource[b],dst=m.instanceMatrix.array;
   for(let j=0;j<visible.length;j++){
    const offset=visible[j].index*16;dst.set(src.subarray(offset,offset+16),j*16);
   }
   m.count=visible.length;
   if(visible.length){
    const attr=m.instanceMatrix;
    if(attr.updateRange){attr.updateRange.offset=0;attr.updateRange.count=visible.length*16;}
    attr.needsUpdate=true;
   }
  }
 }
 function finish(){
  if(finished)return;finished=true;
  const dummy=new T.Object3D(),cube=new T.BoxGeometry(1,1,1);
  // Same original five fixture component meshes, same six total batches and
  // instance matrices. Only the original shapes' own taper/edges are refined.
  // Mobile retains the simple arm and lens; no added draw modes or distance
  // passes, and the geometry stays inside its old normalized bounds.
  const segments=mobile?6:8;
  const shaftGeometry=new T.CylinderGeometry(.76,1,1,segments);
  const footProfile=(mobile?[[0,-.5],[1,-.5],[1,-.25],[.79,-.25],[.62,.5],[0,.5]]:
   [[0,-.5],[1,-.5],[1,-.30],[.90,-.30],[.90,-.16],[.72,-.16],[.61,.5],[0,.5]]);
  const footGeometry=new T.LatheGeometry(footProfile.map(([r,y])=>new T.Vector2(r,y)),segments);
  function chamferedHead(bevel){
   const ring=[[-.36,-.5],[.36,-.5],[.5,-.36],[.5,.36],[.36,.5],[-.36,.5],[-.5,.36],[-.5,-.36]];
   const levels=bevel?[[-.5,.91],[-.30,1],[.30,1],[.5,.92]]:[[-.5,.96],[.5,1]];
   const vertices=[],indices=[];
   for(const [y,k] of levels)for(const [x,z] of ring)vertices.push(x*k,y,z*k);
   const n=ring.length,top=(levels.length-1)*n;
   for(let a=1;a<n-1;a++){indices.push(0,a,a+1,top,top+a+1,top+a)}
   for(let l=0;l<levels.length-1;l++)for(let a=0;a<n;a++){
    const j=(a+1)%n,b=l*n+a,c=l*n+j;indices.push(b,b+n,c,c,b+n,c+n);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
  }
  const housingGeometry=chamferedHead(!mobile);
  const armGeometry=mobile?cube:chamferedHead(false),lensGeometry=mobile?cube:chamferedHead(false);
  // One draw call per fixture part, with no per-lamp shadow maps.
  const shafts=new T.InstancedMesh(shaftGeometry,metal,poles.length),bases=new T.InstancedMesh(footGeometry,cap,poles.length);
  const arms=new T.InstancedMesh(armGeometry,metal,poles.length),housings=new T.InstancedMesh(housingGeometry,cap,poles.length),leds=new T.InstancedMesh(lensGeometry,lens,poles.length);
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
  matrixSource=[...batches,halos].map(m=>{
   m.instanceMatrix.setUsage(T.DynamicDrawUsage);
   return m.instanceMatrix.array.slice();
  });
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
 function step(x,z,amount,over=false,view=null){
  level.value=Math.max(0,Math.min(1,amount));
  for(const m of glowMaterials)m.emissiveIntensity=level.value*2.7;
  if(halos)halos.visible=level.value>.01;
  const vx=Number.isFinite(view?.x)?view.x:x,vz=Number.isFinite(view?.z)?view.z:z;
  updateVisible(vx,vz,over);
  if(Math.hypot(x-lastX,z-lastZ)>6||over!==lastOver){
   lastX=x;lastZ=z;lastOver=over;
   const candidates=[];
   if(!over)nearby(siteCells,x,z,maxReach,s=>{
    const d=Math.hypot(s.x-x,s.z-z);if(d<Math.max(25,s.range+5))candidates.push({s,d});
   });
   chosen=candidates.sort((a,b)=>a.d-b.d||a.s.index-b.s.index).slice(0,lights.length).map(p=>p.s);
  }
  for(let i=0;i<lights.length;i++){
   const p=chosen[i],light=lights[i];
   if(!p){light.intensity=0;continue;}
   light.position.set(p.x,p.y,p.z);light.distance=p.range+5;light.intensity=level.value*1.9*p.power;
  }
 }
 function nearPole(x,z,r){
  let found=false;if(!Number.isFinite(r)||r+.7<=0)return false;
  nearby(poleCells,x,z,r+.7,p=>{if(!found&&Math.hypot(p.x-x,p.z-z)<r+.7)found=true});
  return found;
 }
 return {ground,glow,register,pole,finish,step,nearPole,sites,poles,lights,level,texture};
};
