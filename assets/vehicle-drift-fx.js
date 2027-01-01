/* Game-only tire effects. Fixed-size geometry pools, no new physics bodies or network state. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function create(T,scene,{mobile=false,surface,smoke,notify=()=>{},random=Math.random,getRig=()=>[]}={}){
 const states=new WeakMap(), active=new Set(), drops=[];
 const maxTrails=mobile?180:360,maxSparks=mobile?52:100;
 const positions=new Float32Array(maxTrails*18),alpha=new Float32Array(maxTrails*6),markLives=new Float32Array(maxTrails);
 const markGeometry=new T.BufferGeometry();
 markGeometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
 markGeometry.setAttribute('aAlpha',new T.BufferAttribute(alpha,1).setUsage(T.DynamicDrawUsage));
 const marks=new T.Mesh(markGeometry,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide,
 vertexShader:'attribute float aAlpha; varying float vAlpha; void main(){vAlpha=aAlpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float vAlpha; void main(){if(vAlpha<.005)discard;gl_FragColor=vec4(.045,.038,.032,vAlpha);}' }));
 marks.frustumCulled=false;marks.visible=false;scene.add(marks);
 const sparkP=new Float32Array(maxSparks*3),sparkA=new Float32Array(maxSparks),sparkS=new Float32Array(maxSparks),sparkC=new Float32Array(maxSparks*3);
 const sparkGeo=new T.BufferGeometry();
 for(const [n,a,len] of [['position',sparkP,3],['aAlpha',sparkA,1],['aSize',sparkS,1],['aTint',sparkC,3]])sparkGeo.setAttribute(n,new T.BufferAttribute(a,len).setUsage(T.DynamicDrawUsage));
 const sparkMesh=new T.Points(sparkGeo,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
 vertexShader:'attribute float aAlpha;attribute float aSize;attribute vec3 aTint;varying float vAlpha;varying vec3 vTint;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*350./max(1.,-p.z),1.,38.);vAlpha=aAlpha;vTint=aTint;}',fragmentShader:'varying float vAlpha;varying vec3 vTint;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.5)*vAlpha;gl_FragColor=vec4(vTint,a);}' }));
 sparkMesh.frustumCulled=false;sparkMesh.visible=false;scene.add(sparkMesh);
 const particles=Array.from({length:maxSparks},()=>({life:0})),point=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();
 const rubber=new T.MeshStandardMaterial({color:0x191a1b,roughness:.95}),rim=new T.MeshStandardMaterial({color:0x7a7e80,metalness:.7,roughness:.48});
 const tyreGeo=new T.TorusGeometry(.75,.25,8,20),rimGeo=new T.CylinderGeometry(.54,.54,.32,14).rotateZ(Math.PI/2); 
 let markIndex=0,sparkIndex=0,markCount=0,sparkCount=0;
 function state(v){let st=states.get(v);if(!st){st={wear:0,heat:0,repair:0,slip:0,emit:0,spark:0,prev:[null,null],broken:null,damage:0};states.set(v,st)}return st}
 function rear(v){
  v.g.updateMatrixWorld(true);const rig=getRig(v.g).filter(w=>!w.front);
  if(rig.length>=2)return rig.slice(0,2).map(w=>{
   w.pivot.getWorldPosition(point);w.pivot.getWorldScale(scale);return {x:point.x,z:point.z,y:surface(point.x,point.z),radius:w.radius*Math.abs(scale.y),wheel:w};
  });
  const s=Math.sin(v.th),c=Math.cos(v.th),z=v.big?1.82:1.35,x=v.big?1.05:.84;
  return [-1,1].map(k=>{const a=v.x-s*z+c*k*x,b=v.z-c*z-s*k*x;return {x:a,z:b,y:surface(a,b),radius:v.big?.47:.35,wheel:null}});
 }
 function stripe(a,b,width,opacity){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<.24||len>3.8)return;
  const x=dz/len*width,z=-dx/len*width,i=markIndex++%maxTrails,j=i*18;
  const corners=[[a.x+x,a.z+z],[a.x-x,a.z-z],[b.x+x,b.z+z],[b.x-x,b.z-z]];
  let k=j;for(const n of [0,1,2,2,1,3]){const [cx,cz]=corners[n];positions[k++]=cx;positions[k++]=surface(cx,cz)+.045;positions[k++]=cz}
  if(markLives[i]<=0)markCount++;markLives[i]=40;alpha.fill(opacity,i*6,i*6+6);markGeometry.attributes.position.needsUpdate=true;markGeometry.attributes.aAlpha.needsUpdate=true;marks.visible=true;
 }
 function spark(p,v,hot=false){
  const q=particles[sparkIndex++%maxSparks];if(!q.life)sparkCount++;
  q.life=q.max=hot?.27+random()*.23:.14+random()*.29;q.x=p.x;q.y=p.y+.14;q.z=p.z;q.vx=-v.vx*.13+(random()-.5)*3;q.vz=-v.vz*.13+(random()-.5)*3;q.vy=.6+random()*2;q.hot=hot;
 }
 function detach(p,v,st){
  // Only remove the cosmetic pivot when a genuine wheel rig is present.
  const g=new T.Group(),r=clamp(p.radius,.23,.75),t=new T.Mesh(tyreGeo,rubber),hub=new T.Mesh(rimGeo,rim);
  t.rotation.y=Math.PI/2;t.scale.setScalar(r);hub.scale.setScalar(r);g.add(t,hub);g.position.set(p.x,p.y+r,p.z);g.rotation.y=v.th;scene.add(g);
  if(p.wheel){st.broken=p.wheel.pivot;st.broken.visible=false}
  if(drops.length>=4){const last=drops.shift();scene.remove(last.g)}
  drops.push({g,r,life:2.6,vx:v.vx*.36+Math.cos(v.th)*2.2,vz:v.vz*.36-Math.sin(v.th)*2.2,vy:.4});
  st.damage=1;st.repair=0;st.wear=1;active.add(v);
  for(let i=0;i<12;i++)spark(p,v,i%3===0);
  notify('⚠️ تلف إطار خلفي • توقف لإصلاحه تلقائياً');
 }
 function step(v,dt,input={}){
  if(!v||v.wheels||!v.g||!Number.isFinite(dt)||dt<=0)return;
  dt=Math.min(.2,dt);const st=state(v),speed=Math.hypot(v.vx,v.vz),turn=Math.abs(input.steer||0),slide=Math.abs(input.lateral||0);
  // Friction is a cosmetic gameplay metric, using actual lateral movement and handbrake.
  const raw=speed>3?clamp(Math.max(slide/7,input.brake?clamp(speed/13,0,1)*(.57+turn*.43):0),0,1):0;
  st.slip+=(raw-st.slip)*(1-Math.exp(-dt*13));
  if(st.damage){
   if(speed<.75){st.repair+=dt;if(st.repair>=3){repair(v);notify('✓ تم إصلاح الإطار');}}
   else st.repair=0;
  }
  if(st.slip<.22||!input.onRoad){st.prev=[null,null];st.heat=Math.max(0,st.heat-dt*.12);st.emit=st.spark=0;if(st.slip<.22)return;}
  if(st.damage||st.slip<.19)return;
  const wheels=rear(v);st.heat=clamp(st.heat+dt*(st.slip>.65?.14*st.slip:-.08),0,1);
  st.wear=clamp(st.wear+dt*st.slip*(st.heat>.67?.065:.024)*(input.onRoad?1:.35),0,1);
  st.emit+=dt*(7+st.slip*19);
  if(st.emit>=1){const n=Math.min(2,Math.floor(st.emit));st.emit-=n;for(const p of wheels)for(let j=0;j<n;j++)smoke?.(p.x+(random()-.5)*.19,p.y+.12,p.z+(random()-.5)*.19,-v.vx*.36,-v.vz*.36);}
  for(let i=0;i<2;i++){
   const p=wheels[i],prev=st.prev[i];
   if(input.onRoad&&prev&&Math.hypot(p.x-prev.x,p.z-prev.z)>.25){stripe(prev,p,.105+clamp(p.radius,.2,.75)*.10,Math.min(.7,.24+st.slip*.37));st.prev[i]=p}
   else if(!prev)st.prev[i]=p;
  }
  if(st.heat>.68&&st.slip>.62){st.spark+=dt*24;if(st.spark>=1){st.spark%=1;for(const p of wheels)spark(p,v,st.heat>.89&&random()>.45)}}
  if(st.wear>=1&&st.heat>.84)detach(wheels[st.slip>.8&&random()>.5?1:0],v,st);
 }
 function repair(v){const st=state(v);if(st.broken)st.broken.visible=true;Object.assign(st,{damage:0,wear:0,heat:0,repair:0,broken:null,prev:[null,null]});active.delete(v)}
 function handling(v){const st=states.get(v);return st?.damage?{speed:.30,steer:.65}: {speed:1,steer:1}}
 function tick(dt,current){
  dt=clamp(dt||0,0,.2);
  // Parked vehicles are recovered on leaving, never remain permanently invisible.
  for(const v of active)if(v!==current)repair(v);
  if(markCount){for(let i=0;i<maxTrails;i++){if(markLives[i]<=0)continue;markLives[i]-=dt;if(markLives[i]<8){for(let j=i*6;j<i*6+6;j++)alpha[j]*=Math.max(0,1-dt*.5);markGeometry.attributes.aAlpha.needsUpdate=true}if(markLives[i]<=0){alpha.fill(0,i*6,i*6+6);markCount--;}}marks.visible=markCount>0;}
  if(sparkCount){for(let i=0;i<particles.length;i++){const q=particles[i];if(q.life>0){q.life=Math.max(0,q.life-dt);q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=dt*6;sparkP.set([q.x,q.y,q.z],i*3);sparkA[i]=q.life/q.max;sparkS[i]=q.hot?.95:.22;sparkC.set(q.hot?[1,.26,.018]:[1,.62,.16],i*3);if(!q.life)sparkCount--;}else sparkA[i]=0;}for(const a of Object.values(sparkGeo.attributes))a.needsUpdate=true;sparkMesh.visible=sparkCount>0;}
  for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.life-=dt;d.g.position.x+=d.vx*dt;d.g.position.z+=d.vz*dt;d.vx*=Math.exp(-dt*.8);d.vz*=Math.exp(-dt*.8);d.g.position.y=surface(d.g.position.x,d.g.position.z)+d.r+Math.max(0,Math.sin(d.life*7)*d.life*.12);d.g.rotation.x+=Math.hypot(d.vx,d.vz)*dt/d.r;d.g.rotation.z+=(Math.PI/2-d.g.rotation.z)*dt*.8;if(d.life<=0){scene.remove(d.g);drops.splice(i,1)}}
 }
 return {step,tick,repair,handling,inspect:v=>({...state(v),markCount,sparkCount,drops:drops.length})};
}
root.FrontierDriftFX={create};
if(typeof module==='object')module.exports={create};
})(typeof window==='undefined'?globalThis:window);
