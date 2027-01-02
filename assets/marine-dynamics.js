(function(G){
 'use strict';
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=(v,end,k,dt)=>v+(end-v)*(1-Math.exp(-k*dt));
 const waves=[[.36,.55,.085,2.54],[.91,-.29,.049,3.06],[-.44,1.33,.028,3.71]];
 function swell(x,z,t,strength){
  let y=0;
  for(const [a,b,h,w] of waves)y+=h*Math.sin(a*x+b*z-w*t);
  return y*strength;
 }
 // Same wave vectors, periods and heights are shared with the hull probes.
 function ocean(T,water){
  const div=G.frontierMobile?72:116,geo=new T.PlaneGeometry(2,2,div,div).rotateX(-Math.PI/2),p=geo.attributes.position;
  function stretch(v){
   const a=Math.abs(v);
   return Math.sign(v)*(a>.999?12000:26*a+70*a**6+1240*a**30);
  }
  for(let i=0;i<p.count;i++)p.setXYZ(i,stretch(p.getX(i)),0,stretch(p.getZ(i)));
  // Keep the eight-triangle horizon when no boat is in view.
  water.userData.seaGrid={flat:water.geometry,waves:geo};
  const mat=water.material,U=mat.uniforms;
  U.seaFocus={value:new T.Vector3()};U.shipPos={value:new T.Vector4()};U.shipLight={value:0};U.wash={value:new T.Vector2()};
  mat.vertexShader=`uniform vec3 seaFocus;uniform vec4 shipPos;uniform vec2 wash;uniform float uT;varying vec3 vW;
  void main(){
   vec3 p=position;p.xz+=seaFocus.xy;
   float amp=seaFocus.z*(1.-smoothstep(22.,65.,length(position.xz)));
   vec2 pt=p.xz;
   ${waves.map(([a,b,h,w],i)=>'vec2 dir'+i+'=vec2('+a+','+b+');float q'+i+'=dot(pt,dir'+i+')-'+w+'*uT;p.y+=amp*'+h+'*sin(q'+i+');p.xz+=normalize(dir'+i+')*amp*'+h+'*.26*cos(q'+i+');').join('\n')}
   if(amp>0.){
    vec2 d=p.xz-shipPos.xy;
    float side=abs(dot(d,vec2(shipPos.w,-shipPos.z))),aft=-dot(d,shipPos.zw);
    float radius=length(vec2(side/1.34,aft/4.12));
    p.y+=.036*exp(-12.*abs(radius-1.))-.056*(1.-smoothstep(.7,1.1,radius));
    p.y+=wash.x*.14*exp(-3.*abs(side-1.18-.27*aft))*smoothstep(-1.,3.,aft)*(1.-smoothstep(4.,21.,aft));
   }
   vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
  mat.fragmentShader='uniform vec2 wash;uniform vec4 shipPos;uniform float shipLight;uniform vec3 seaFocus;\n'+mat.fragmentShader.replace('if(fxRain>.02){',`
  if(seaFocus.z>.0 && distance(p,seaFocus.xy)<65.){
    vec2 slope=vec2(0.);
    ${waves.map(([a,b,h,w])=>'slope+=vec2('+a+','+b+')*'+h+'*cos(dot(p,vec2('+a+','+b+'))-'+w+'*t);').join('\n')}
    vec2 ripple=vec2(seaNoise(p*5.1+t*.34),seaNoise(p*9.7-t*.56))-.5;
    n=normalize(n-vec3(slope.x+ripple.x*.19,0.,slope.y+ripple.y*.19)*seaFocus.z*(1.-smoothstep(22.,65.,distance(p,seaFocus.xy))));
  }
  if(fxRain>.02){`).replace('float a=clamp(smoothstep(-.05',`
  vec2 offset=p-shipPos.xy;
  if(dot(offset,offset)<900.&&dot(shipPos.zw,shipPos.zw)>.5){
   vec2 local=vec2(dot(offset,vec2(shipPos.w,-shipPos.z)),dot(offset,shipPos.zw));
   float hull=length(local/vec2(1.31,4.12));
   c*=1.-.38*(1.-smoothstep(.92,1.55,hull));
   c=mix(c,vec3(.79,.93,.96),.46*lace*(1.-smoothstep(.0,.18,abs(hull-.99+.073*sin(t*3.+p.y*5.)))));
   float churn=abs(abs(local.x)-.44+.14*sin(t*8.+local.y*7.));
   float froth=exp(-churn*2.4)*smoothstep(3.7,4.5,-local.y)*(1.-smoothstep(4.,10.,-local.y));
   float shoulder=abs(abs(local.x)-1.22+.21*local.y);
   froth+=.61*exp(-shoulder*6.)*(1.-smoothstep(.0,5.,abs(local.y)));
   c=mix(c,vec3(.77,.94,.97)*(.22+.78*(1.-fxNight)),clamp((wash.x+.24*wash.y)*froth*(.25+lace),0.,.84));
   float lit=abs(shipLight);
   vec2 lamp=vec2(abs(local.x)-1.17,local.y-2.18);
   c+=lit*mix(vec3(.02,.81,.47),vec3(1.,.05,.025),step(0.,local.x))*.33*lace/(.22+dot(lamp,lamp));
   vec2 transom=vec2(local.x,local.y+4.17);
   c+=vec3(.015,.45,.63)*lit/(.64+dot(transom,transom));
   if(shipLight>0.&&local.y>3.)c+=vec3(.9,.87,.66)*lit*smoothstep(3.,7.,local.y)*(1.-smoothstep(.12,.27,abs(local.x)/local.y))*exp(-.13*local.y)*(.7+lace);
  }
  float a=clamp(smoothstep(-.05`);
  mat.needsUpdate=true;
 }
 function simulate(b,elapsed,throttle,turn,env,valid){
  let blocked=false;
  const prev=b.speed,dt=Math.min(.1,elapsed),n=Math.ceil(dt*60);
  for(let i=0;i<n;i++){
   const h=dt/n;
   if(b.fuel<=0)b.run=false;
   b.ignition=ease(b.ignition,b.run?1:0,b.run?3:5,h);
   const demand=b.run&&!b.braking&&b.ignition>.68?throttle:0;
   b.power=ease(b.power,demand,Math.abs(demand)<.01?6:2.9,h);
   b.steering=ease(b.steering,-turn,6,h);
   const s=Math.abs(b.speed),draft=-env.height(b.x,b.z);
   const shallow=clamp((draft-.57)/1.2,.24,1);
   const thrust=(b.power>0?6.8:4.4)*b.power*shallow;
   const reverse=b.speed*b.power<0;
   const drag=.107+(b.speed<0?.068:.013)*s+(b.braking?2.7:reverse?.52:Math.abs(demand)<.05?.39:0);
   b.speed=clamp(b.speed*Math.exp(-drag*h)+thrust*h,-7,19);
   if(Math.abs(b.speed)<.045&&Math.abs(demand)<.01)b.speed=0;
   b.yawRate=ease(b.yawRate,b.steering*clamp(b.speed/3.6,-1,1)*1.08/(1+.054*s),3.7,h);
   const angle=b.th+b.yawRate*h;
   if(!valid(b,b.x,b.z,angle,env)){b.yawRate=0;blocked=true}
   else b.th=Math.atan2(Math.sin(angle),Math.cos(angle));
   const x=b.x+Math.sin(b.th)*b.speed*h,z=b.z+Math.cos(b.th)*b.speed*h;
   if(valid(b,x,z,b.th,env)){b.x=x;b.z=z}
   else{blocked=true;b.speed=0;b.power=0}
  }
  b.accel=ease(b.accel||0,clamp((b.speed-prev)/Math.max(.001,dt),-10,7),5,dt);
  return {notice:'',blocked,arrived:false};
 }
 function animate(T,b,t,dt){
  b.clock=t;const p=b.parts,s=Math.abs(b.speed),load=Math.min(1,.62*Math.abs(b.power)+s*.023);
  b.rpm=ease(b.rpm,b.ignition*(735+5210*load),5,dt);
  b.temp=ease(b.temp,26+49*b.ignition+14*load,.032,dt);
  b.fuel=Math.max(0,b.fuel-b.ignition*dt*(.0009+load*.008));
  const lock=b.piloted?Math.PI*1.25:.65;
  b.helm.rotation.z=b.piloted?(b.wheelAngle=(b.wheelAngle||0)+clamp(-b.steering*lock-(b.wheelAngle||0),-3.4*dt,3.4*dt)):-b.steering*lock;
  if(p.Locker)p.Locker.rotation.y=ease(p.Locker.rotation.y,b.open?1.22:0,7,dt);
  b.volts=ease(b.volts||12.6,b.run?13.9+.42*load:12.6,2,dt);
  p.Throttle.rotation.x=.58*b.power;
  for(const side of [-1,1]){
   p['Cowl'+side].position.y=Math.sin(t*41+side)*.0024*b.ignition;
   p['Drive'+side].rotation.y=.44*b.steering;p['Drive'+side].rotation.x=-.075*load;
   p['Prop'+side].rotation.z+=dt*side*Math.sign(b.power)*b.rpm*.016;
  }
  if(p.Pennant){
   p.Pennant.rotation.y=.18*Math.sin(t*7)+.15*Math.cos(t*(10+.2*s));
   p.Pennant.rotation.x=-.48/(1+s)+.07*Math.cos(t*9);
   p.Ladder.rotation.x=ease(p.Ladder.rotation.x,s<.25&&!b.run?0:-1.58,4,dt);
  }
  if(b.ctx&&(b.run||b.displayOn!==false)&&(t<b.screenAt||t-b.screenAt>.14)){
   b.displayOn=b.run;
   b.screenAt=t;const c=b.ctx;
   c.fillStyle='#041824';c.fillRect(0,0,768,210);
   if(b.run){
    c.fillStyle='#143746';c.fillRect(0,0,268,210);
    c.lineWidth=2;c.strokeStyle='#285366';c.beginPath();
    for(let i=0;i<270;i+=34){c.moveTo(i,0);c.lineTo(i,210);c.moveTo(0,i);c.lineTo(268,i)}c.stroke();
    const compass=Math.round((540-b.th*180/Math.PI)%360)%360;
    c.save();c.beginPath();c.rect(0,0,268,210);c.clip();
    if(b.nav){
     c.fillStyle='#bca47b';
     for(let z=-7;z<=7;z++)for(let x=-9;x<=9;x++)if(!b.nav(b.x+x*19,b.z+z*19))c.fillRect(134+x*15,105+z*15,15,15);
    }
    c.translate(134,105);c.rotate(Math.PI-b.th);c.fillStyle='#ffbb55';c.beginPath();c.moveTo(0,-21);c.lineTo(12,12);c.lineTo(0,7);c.lineTo(-12,12);c.fill();c.restore();
    for(const [i,v] of [s*3.6,b.rpm,b.fuel,b.temp].entries()){
     const x=328+i*123;c.lineWidth=8;c.strokeStyle='#294958';c.beginPath();c.arc(x,94,46,2.4,7.02);c.stroke();
     c.strokeStyle=i===2?'#ffc667':'#52e9ce';c.beginPath();c.arc(x,94,46,2.4,2.4+4.62*v/[69,6200,100,110][i]);c.stroke();
     c.textAlign='center';c.fillStyle='#ffffff';c.font='bold 26px sans-serif';c.fillText(Math.round(v),x,102);
     c.font='bold 17px sans-serif';c.fillText(['KM/H','RPM','FUEL %','°C'][i],x,154);
    }
    c.fillStyle='#bdeeff';c.font='bold 19px monospace';c.fillText('GPS  '+Math.round(b.x)+' / '+Math.round(b.z)+'     HDG '+compass+'°   '+b.volts.toFixed(1)+' V',515,193);
   }
   b.map.needsUpdate=true;
  }
 }
 function visual(T,b,dt,t,waterY){
  const s=Math.abs(b.speed),sin=Math.sin(b.th),cos=Math.cos(b.th);
  const wave=(x,z)=>swell(b.x+x*cos+z*sin,b.z-x*sin+z*cos,t,b.sea??.74);
  const bow=wave(0,3),stern=wave(0,-3),left=wave(1.14,0),right=wave(-1.14,0);
  const motion=(b.piloted?1:0)*.024,load=(b.accel||0)*.006;
  b.heave=ease(b.heave,(bow+stern+left+right+2*wave(0,0))/6-motion+.003*s,6,dt);
  b.pitch=ease(b.pitch,clamp((stern-bow)/6-load-.0041*s,-.163,.12),5,dt);
  b.bank=ease(b.bank,clamp((left-right)/2.28-b.steering*s*.009,-.23,.23),5.3,dt);
  b.g.position.set(b.x,waterY+b.heave,b.z);b.g.rotation.set(b.pitch,b.th,b.bank,'YXZ');
  animate(T,b,t,dt);
 }
 function camera(T,cam,b,dt){
  const mode=b.cameraMode,bridge=mode==='bridge',s=Math.abs(b.speed);
  const base=b.g.position,axis=new T.Vector3(0,1,0),yaw=b.th;
  const range=clamp(1.58/cam.aspect,1,2);
  let eye=new T.Vector3(...({chase:[4.32,3.94,-9.34],side:[10,2.39,.36],engine:[-2.39,1.87,-7.31],high:[0,14,-6.3],bridge:[0,2.15,-.256],orbit:[0,0,0]}[mode]||[0,4,-11]));
  let target=new T.Vector3(0,1.04,.08);
  if(mode==='orbit'){
   eye.copy(cam.position).sub(base);if(eye.length()<7.7)eye.setLength(7.7);
  }else if(bridge){
   b.g.updateMatrixWorld(true);eye=b.g.localToWorld(eye).sub(base);
   target.set(0,.26,4.7).applyAxisAngle(axis,yaw);
   eye.y+=.0015*Math.sin(b.rpm*.073);
  }else{
   eye.multiplyScalar(range);eye.applyAxisAngle(axis,yaw);
   if(mode==='engine')target.set(0,.88,-3.11).applyAxisAngle(axis,yaw);
  }
  eye.add(base);target.add(base);
  if(b.clip){const fraction=b.clip(target,eye);if(fraction<1)eye.lerpVectors(target,eye,clamp(fraction,.27,1))}
  const k=1-Math.exp(-Math.min(.1,dt)*9);
  if(!b.view||b.view.eye.distanceToSquared(eye)>225||mode!==b.view.mode&&(!b.piloted||bridge||b.view.mode==='bridge'))b.view={eye,target,mode};
  else{
   const v=b.view;v.mode=mode;v.eye.lerp(eye,k);v.target.lerp(target,k);
   const offset=v.eye.clone().sub(base);
   if(!bridge&&offset.length()<5.7)v.eye.copy(base).add(offset.setLength(5.7));
  }
  cam.position.copy(b.view.eye);cam.up.set(0,1,0);cam.lookAt(b.view.target);
  const f=bridge?78:mode==='side'?47:mode==='orbit'?b.normalFov||56:55+s*.42;
  cam.fov=ease(b.view.fov||f,f,6,dt);b.view.fov=cam.fov;cam.updateProjectionMatrix();
  return true;
 }
 G.MarineDynamics={ocean,swell,simulate,visual,animate,camera};
})(typeof window==='undefined'?globalThis:window);
