(function(G){
 'use strict';
 function ribbon(T,b){
  const mat=b.sprayMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,side:T.DoubleSide,opacity:0});
  const geo=b.sprayGeometry=new T.PlaneGeometry(1,1,2,20),p=geo.attributes.position,cols=[];
  for(let i=0;i<p.count;i++){
   const u=Math.floor(i/3)/20,v=i%3;
   p.setXYZ(i,.89+Math.sin(Math.PI*u)*.322+.06*v,.037+.042*v+.08*Math.cos(u*5),3.1-4.1*u);
   cols.push(.86,.98,1);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  b.sprays=[-1,1].map(s=>{
   const o=new T.Mesh(geo,mat);o.renderOrder=4;o.scale.x=s;b.g.add(o);return o;
  });
 }
 function foam(T,b){
  if(!b.sprays)ribbon(T,b);
  const s=Math.abs(b.speed);
  b.sprayMat.opacity=Math.min(.38,Math.max(0,(s-1)*.032));
  for(const o of b.sprays){o.visible=s>1;o.position.y=-b.heave;o.rotation.x=-b.pitch;o.rotation.z=-b.bank}
 }
 function create(T,scene,water,sky,renderer){
  const waterU=water.material.uniforms,lib=G.MarineCraft.library(T),m=lib.paint;
  const amount=G.frontierMobile?180:368,ps=new Float32Array(amount*3),sizes=new Float32Array(amount),cloud=[];
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(ps,3));geo.setAttribute('size',new T.BufferAttribute(sizes,1));
  const spray=new T.Points(geo,new T.ShaderMaterial({
   transparent:true,depthWrite:false,uniforms:{bright:{value:1},screen:{value:600}},
   vertexShader:'attribute float size;uniform float screen;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(screen*size/max(1.,-p.z),1.,28.);}',
   fragmentShader:'uniform float bright;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.83,.95,1.)*bright,.74*(1.-smoothstep(.11,.5,r)));}'
  }));
  spray.renderOrder=5;spray.frustumCulled=false;spray.userData.ignoreShot=true;scene.add(spray);
  const marks=G.frontierMobile?82:148,slots=Array.from({length:marks},()=>({life:0})),dummy=new T.Object3D();
  const data=new Uint8Array(128*128*4);
  for(let j=0;j<128*128;j++){
   const x=j%128/64-1,y=Math.floor(j/128)/64-1;
   data.set([227,249,255,Math.max(0,1-x*x-y*y)*Math.random()*215],j*4);
  }
  const map=new T.DataTexture(data,128,128,T.RGBAFormat);map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const trails=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({transparent:true,map,depthWrite:false}),marks);
  trails.count=0;trails.renderOrder=3;trails.frustumCulled=false;trails.userData.ignoreShot=true;scene.add(trails);
  let cursor=0,last=0,acc=0,nextProbe=-10,probe,env,previousLevel;
  const rain=new Uint8Array(128*128*4);
  for(let i=0;i<127;i++){
   const cx=Math.random()*128,cy=Math.random()*128,r=.6+Math.random()*2.3;
   for(let j=0;j<128*128;j++){
    const dx=(j%128-cx)/r,dy=(Math.floor(j/128)-cy)/r;
    if(dx*dx+dy*dy<1)rain.set([128+110*dx,128+110*dy,210,255],j*4);
   }
  }
  for(let i=0;i<rain.length;i+=4)if(!rain[i+3])rain.set([128,128,255,255],i);
  const drops=new T.DataTexture(rain,128,128,T.RGBAFormat);
  drops.wrapS=drops.wrapT=T.RepeatWrapping;drops.repeat.set(2,1);drops.needsUpdate=true;
  m.Glass.normalMap=drops;
  // Small sky and sea reflection probe, never render a second copy of the city.
  function reflect(t,mode){
   if(t<nextProbe&&t>=nextProbe-9&&previousLevel===mode)return;
   nextProbe=t+9;previousLevel=mode;
   if(!probe){
    const res=G.frontierMobile?32:64;
    const hdr=!G.frontierMobile&&renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float');
    const rt=new T.WebGLCubeRenderTarget(res,{type:hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    probe=new T.CubeCamera(.1,6500,rt);env=new T.Scene();
    const dome=new T.Mesh(sky.geometry,sky.material);dome.frustumCulled=false;dome.scale.copy(sky.scale);env.add(dome);
    const sea=new T.Mesh(new T.PlaneGeometry(9500,9500).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x103449}));sea.position.y=-1;sea.renderOrder=4;env.add(sea);
    for(const a of [m.Steel,m.Aluminium,m.Graphite,m.Atlantic,m.Pearl,m.Glass]){
     a.envMap=rt.texture;a.envMapIntensity=a===m.Steel?1.58:1.05;a.needsUpdate=true;
    }
   }
   probe.update(renderer,env);
  }
  function update(list,aboard,S,A,t,dt,mode){
   const U=waterU,active=aboard?.kind==='boat'?aboard:null;
   let near=Infinity,focus;
   for(const b of list)if(b.kind==='boat'&&!b.remoteBusy){
    const d=Math.hypot(b.x-S.x,b.z-S.z);
    if(d<near){near=d;focus=b}
    b.sea=.69+A.rain*.49+A.blizzard*.58+A.dust*.28;
    if(b.tier!==3||d<345)G.MarineCraft.tier(T,b,d>100?3:d>43?2:d>17||mode==='low'||G.frontierMobile&&mode!=='ultra'?1:0);
   }
   const b=active||focus,engaged=b&&near<55;
   const grid=water.userData.seaGrid;
   water.geometry=engaged?grid.waves:grid.flat;
   if(engaged){
    G.MarineCraft.load(T,renderer,mode);reflect(t,mode);
    U.seaFocus.value.set(Math.floor(b.x),Math.floor(b.z),b.sea);
    U.shipPos.value.set(b.x,b.z,Math.sin(b.th),Math.cos(b.th));U.shipLight.value=b.search?Math.max(.36,A.lamp):-A.lamp;
    const speed=Math.abs(b.speed),s=Math.sin(b.th),c=Math.cos(b.th),effort=speed/19;
    U.wash.value.set(effort,Math.abs(b.power));
    b.wet=Math.max(A.rain,effort*.75,b.wet-dt*.035);
    m.Teak.roughness=.9-b.wet*.52;m.Pearl.clearcoatRoughness=.17-.1*b.wet;m.Atlantic.roughness=.82-.41*b.wet;
    m.Glass.normalScale.setScalar(.36*b.wet);drops.offset.y=-t*(.022+.044*b.wet);
    for(const a of [m.Port,m.Starboard,m.LED,m.Deck])a.emissiveIntensity=.21+A.lamp*1.72;
    function at(x,z){return [b.x+c*x+s*z,b.z-s*x+c*z]}
    if((t-last>.07||last>t)&&speed>.32&&dt>0){
     last=t;
     for(const side of [-1,0,1]){
      const [x,z]=at(side*1.06,speed&&b.speed<0?2.53:side?-1.13:-4.18);
      Object.assign(slots[cursor++%marks],{x,z,side,dx:side*(c-s*b.steering*.2),dz:-side*s,yaw:b.th,life:1,power:Math.min(1,.15+effort)});
     }
    }
    const impact=Math.min(1,Math.abs((b.pitch||0)+.0041*speed)*18);
    acc+=dt*(effort*(166+84*impact)+Math.abs(b.power)*46+b.ignition*14)*(1+.28*b.sea);
    while(acc>=1){
     acc--;
     if(cloud.length>=amount)break;
     const side=Math.random()>.5?1:-1,jet=Math.random()<.19||speed<.5,bow=!jet&&Math.random()<.6;
     const [x,z]=at(side*(jet?.52:bow?1.14:.47),jet?-4.05:bow?1.86+Math.random():-4.26);
     const w=side*(jet?.86:Math.random()*3*(1+side*b.steering*.37)),v=bow?speed*.38:-3*effort;
     cloud.push({x,z,y:jet?.37:bow?.12:-.096,vy:jet?.14:1+Math.random()*(3+.75*impact)*effort,vx:w*c+v*s,vz:-w*s+v*c,life:.37+Math.random()*.35,r:jet?.031:.04+.153*Math.random()*effort});
    }
   }else{U.seaFocus.value.set(0,0,0);U.shipPos.value.setScalar(0);U.shipLight.value=0}
   let count=0;
   for(const q of slots)if(q.life>0){
    q.life=Math.max(0,q.life-dt/(1.8+q.power*1.87));q.x+=q.dx*dt*(1+q.power);q.z+=q.dz*dt*(1+q.power);
    dummy.position.set(q.x,.028+G.MarineDynamics.swell(q.x,q.z,t,U.seaFocus.value.z),q.z);
    dummy.rotation.y=q.yaw-.32*q.side;dummy.scale.set((q.side?1.58:2.17)*q.life*q.power,1,(1.6+q.power)*q.life);
    dummy.updateMatrix();trails.setMatrixAt(count++,dummy.matrix);
   }
   trails.count=count;trails.visible=!!count;if(count)trails.instanceMatrix.needsUpdate=true;
   trails.material.opacity=.7-.43*A.lamp;
   count=0;
   for(let i=cloud.length-1;i>=0;i--){
    const q=cloud[i];q.life-=dt;q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;q.vy-=dt*9.81;
    if(q.life<0||q.y<-.22){cloud.splice(i,1);continue}
    ps[3*count]=q.x;ps[3*count+1]=q.y;ps[3*count+2]=q.z;sizes[count++]=q.r*q.life*1.8;
   }
   spray.visible=count>0;
   if(count){
    geo.setDrawRange(0,count);geo.attributes.position.needsUpdate=geo.attributes.size.needsUpdate=true;
    spray.material.uniforms.screen.value=renderer.domElement.height;spray.material.uniforms.bright.value=1-.57*A.lamp;
   }
  }
  return {update};
 }
 G.MarineFX={create,foam};
})(typeof window==='undefined'?globalThis:window);
