/* Game-only tire effects. Fixed-size geometry pools, no new physics bodies or network state. */
(function(root){
'use strict';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
// A procedural four-cell smoke atlas: soft turbulent silhouettes instead of circles.
function makeSmokeAtlas(T){
 const side=96,cells=4,w=side*cells,data=new Uint8Array(w*side*4);
 const fract=x=>x-Math.floor(x),hash=(x,y,s)=>fract(Math.sin(x*127.1+y*311.7+s*73.9)*43758.5453);
 function noise(x,y,s){const ix=Math.floor(x),iy=Math.floor(y);let a=x-ix,b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b);
  const n=hash(ix,iy,s)*(1-a)+hash(ix+1,iy,s)*a,m=hash(ix,iy+1,s)*(1-a)+hash(ix+1,iy+1,s)*a;return n*(1-b)+m*b}
 for(let cell=0;cell<cells;cell++)for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  const nx=(x+.5)/side*2-1,ny=(y+.5)/side*2-1,r=Math.hypot(nx,ny);
  const f=noise(nx*3.4+5,ny*3.4+6,cell)*.58+noise(nx*7.5+10,ny*7.5+11,cell+3)*.29+noise(nx*15+20,ny*15+18,cell+9)*.13;
  const lobes=.74+.19*Math.sin(Math.atan2(ny,nx)*4+cell*2)+.09*Math.cos(Math.atan2(ny,nx)*7+cell);
  const softness=clamp((lobes+.23+f*.12-r)/.58,0,1),edge=clamp((1-r)*4.5,0,1);
  const a=softness*softness*(3-2*softness)*edge*(.49+.51*f);
  const j=(y*w+x+cell*side)*4,shade=Math.round(178+77*f);data[j]=shade;data[j+1]=shade;data[j+2]=shade;data[j+3]=Math.round(a*255);
 }
 const tex=new T.DataTexture(data,w,side,T.RGBAFormat);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.generateMipmaps=false;tex.needsUpdate=true;return tex;
}
function createTireSmoke(T,scene,mobile,random,wind,surface){
 const cap=mobile?116:220,slots=Array.from({length:cap},()=>({life:0})),active=[],order=[];
 const pos=new Float32Array(cap*3),size=new Float32Array(cap),opacity=new Float32Array(cap),roll=new Float32Array(cap),tile=new Float32Array(cap),tone=new Float32Array(cap);
 const geo=new T.BufferGeometry();for(const [n,a,k] of [['position',pos,3],['aSize',size,1],['aOpacity',opacity,1],['aRoll',roll,1],['aTile',tile,1],['aTone',tone,1]])geo.setAttribute(n,new T.BufferAttribute(a,k).setUsage(T.DynamicDrawUsage));geo.setDrawRange(0,0);
 const atlas=makeSmokeAtlas(T),material=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,
 uniforms:{uAtlas:{value:atlas},uHeight:{value:720},uLimit:{value:mobile?150:240}},
 vertexShader:'attribute float aSize,aOpacity,aRoll,aTile,aTone;uniform float uHeight,uLimit;varying float vOpacity,vRoll,vTile,vTone;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*uHeight*projectionMatrix[1][1]/max(1.,-p.z),1.,uLimit);vOpacity=aOpacity;vRoll=aRoll;vTile=aTile;vTone=aTone;}',
 fragmentShader:'uniform sampler2D uAtlas;varying float vOpacity,vRoll,vTile,vTone;void main(){vec2 p=gl_PointCoord-.5;float s=sin(vRoll),c=cos(vRoll);p=mat2(c,-s,s,c)*p+.5;if(min(min(p.x,p.y),min(1.-p.x,1.-p.y))<.012)discard;vec4 q=texture2D(uAtlas,vec2((vTile+clamp(p.x,.012,.988))/4.,p.y));float a=q.a*vOpacity;if(a<.005)discard;float grey=clamp(q.r*.82+.18+vTone,0.,1.);gl_FragColor=vec4(grey,grey,grey*.99,a);}'});
 const mesh=new T.Points(geo,material);mesh.name='Rear tire volumetric smoke plume';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3;scene.add(mesh);
 const screen=new T.Vector2();let cursor=0,total=0,lastEmission=null,viewMatrix=null;
 function emit(p,v,slip,index){
  const q=slots[cursor++%cap],speed=Math.hypot(v.vx,v.vz),headX=Math.sin(v.th),headZ=Math.cos(v.th),jx=(random()-.5),jz=(random()-.5);
  // Ground patch inside the rotating tire: wheel-centre X/Z, just above the asphalt.
  q.x=p.x-headX*.055+jx*p.radius*.28;q.y=p.y+Math.max(.075,p.radius*.23);q.z=p.z-headZ*.055+jz*p.radius*.28;
  q.floor=p.y;q.life=q.max=(mobile?1.75:2.05)+random()*(mobile?1.20:1.45)+slip*.32;
  q.vx=-v.vx*.045+jx*.72-headX*.28;q.vz=-v.vz*.045+jz*.72-headZ*.28;q.vy=.25+random()*.47;
  q.base=Math.max(.26,p.radius*(.90+random()*.78));q.growth=(.53+slip*.56+random()*.43)*(mobile?.90:1);
  q.density=.22+slip*.25+random()*.10;q.spin=(random()-.5)*1.5;q.rotation=random()*6.28;q.tile=Math.min(3,Math.floor(random()*4));q.shade=(random()-.5)*.12;q.phase=random()*6.28;q.wheel=index;
  total++;lastEmission={x:q.x,y:q.y,z:q.z,wheel:index};mesh.visible=true;
 }
 function tick(dt){
  const breeze=clamp(Number(wind?.())||0,0,2),wx=.23+breeze*.65,wz=.08+breeze*.21;active.length=0;
  for(const q of slots){
   if(q.life<=0)continue;q.life=Math.max(0,q.life-dt);if(!q.life)continue;
   const age=q.max-q.life;q.x+=(q.vx+wx+Math.sin(age*2.1+q.phase)*.18)*dt;q.z+=(q.vz+wz+Math.cos(age*1.7+q.phase)*.18)*dt;
   q.y+=(q.vy+q.growth*.24)*dt;q.vx*=Math.exp(-dt*.75);q.vz*=Math.exp(-dt*.75);q.vy*=Math.exp(-dt*.18);
   // Smoke rises and expands from the rear contact patch rather than following the car.
   q.rotation+=q.spin*dt;active.push(q);
  }
  mesh.visible=active.length>0;geo.setDrawRange(0,active.length);pack();
 }
 function pack(){
  const m=viewMatrix;order.length=0;for(const q of active){q.depth=m?m[2]*q.x+m[6]*q.y+m[10]*q.z+m[14]:0;order.push(q)}if(m)order.sort((a,b)=>a.depth-b.depth);
  for(let i=0;i<order.length;i++){const q=order[i],age=q.max-q.life,t=age/q.max;
   pos[3*i]=q.x;size[i]=q.base+age*q.growth;pos[3*i+1]=Math.max(q.y,q.floor+size[i]*.83);pos[3*i+2]=q.z;opacity[i]=q.density*Math.min(1,age/.055)*Math.pow(Math.max(0,1-t),1.45);roll[i]=q.rotation;tile[i]=q.tile;tone[i]=q.shade+.045*t;
  }
  for(const a of Object.values(geo.attributes))a.needsUpdate=true;
 }
 mesh.onBeforeRender=(renderer,sc,camera)=>{if(renderer?.getDrawingBufferSize){renderer.getDrawingBufferSize(screen);material.uniforms.uHeight.value=screen.y}viewMatrix=camera.matrixWorldInverse.elements};
 return {emit,tick,inspect:()=>({count:active.length,cap,total,lastEmission,particles:active.map(q=>({x:q.x,y:q.y,z:q.z,wheel:q.wheel,age:q.max-q.life,life:q.life,size:q.base+(q.max-q.life)*q.growth}))})};
}
function create(T,scene,{mobile=false,surface,smoke,wind=()=>0,notify=()=>{},random=Math.random,getRig=()=>[]}={}){
 const states=new WeakMap(), drops=[];let selected=null;
 const tireSmoke=createTireSmoke(T,scene,mobile,random,wind,surface);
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
 vertexShader:'attribute float aAlpha;attribute float aSize;attribute vec3 aTint;varying float vAlpha;varying vec3 vTint;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aSize*350./max(1.,-p.z),1.,38.);vAlpha=aAlpha;vTint=aTint;}',fragmentShader:'varying float vAlpha;varying vec3 vTint;void main(){vec2 uv=gl_PointCoord-.5;float hot=step(vTint.g,.35);float radial=length(uv)*2.;float streak=length(vec2((uv.x+uv.y)*2.6,(uv.x-uv.y)*.90))*2.;float d=mix(streak,radial,hot);float a=pow(max(0.,1.-d),.8)*vAlpha;gl_FragColor=vec4(vTint,a);}' }));
 sparkMesh.frustumCulled=false;sparkMesh.visible=false;scene.add(sparkMesh);
 const particles=Array.from({length:maxSparks},()=>({life:0})),point=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();
 const rubber=new T.MeshStandardMaterial({color:0x191a1b,roughness:.95}),
 rim=new T.MeshStandardMaterial({color:0x90979b,metalness:.88,roughness:.34}),
 innerRim=new T.MeshStandardMaterial({color:0x4c5053,metalness:.78,roughness:.48});
 const tyreGeo=new T.TorusGeometry(.75,.25,8,20);
 // Shared, open barrel, rolled lips, centre and six thick spokes for integrated wheel meshes.
 const barrelGeo=new T.LatheGeometry([[.93,-.49],[1,-.49],[1,-.38],[.95,-.32],[.94,.32],[1,.38],[1,.49],[.93,.49],[.88,.38],[.88,-.38],[.93,-.49]].map(([r,h])=>new T.Vector2(r,h)),32).rotateZ(Math.PI/2);
 const hubGeo=new T.CylinderGeometry(.27,.27,.7,24).rotateZ(Math.PI/2),discGeo=new T.CylinderGeometry(.70,.70,.12,24).rotateZ(Math.PI/2),
 spokeGeo=new T.BoxGeometry(.24,.15,.70);
 const tyreName=/^(?:tire|tyre)(?:[_ .-]|$)|^rubber(?:[_ .-]|$)/i,metalName=/rim|alloy|chrome|silver|brake.?disc/i;
 function geometryExtent(mesh,roll){
  const a=mesh.geometry?.attributes.position;if(!a)return null;
  const m=roll.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  let radius=0,minX=Infinity,maxX=-Infinity;const v=new T.Vector3();
  for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m);radius=Math.max(radius,Math.hypot(v.y,v.z));minX=Math.min(minX,v.x);maxX=Math.max(maxX,v.x)}
  return {radius,minX,maxX};
 }
 function exposeRim(w){
  const {roll,pivot,radius}=w;roll.updateWorldMatrix(true,true);
  const meshList=[];roll.traverse(o=>{if(o.isMesh&&!o.userData.driftRim)meshList.push(o)});
  if(!meshList.length)return null;
  const extent=meshList.map(o=>({o,e:geometryExtent(o,roll),names:[].concat(o.material).map(m=>m?.name||'')}));
  const tyres=extent.filter(q=>q.names.length&&q.names.every(n=>tyreName.test(n))&&q.e?.radius>radius*.83);
  const metal=extent.filter(q=>q.names.length&&q.names.every(n=>metalName.test(n))&&q.e?.radius<radius*.90&&q.e.radius>radius*.45);
  const explicit=tyres.length>0&&metal.length>0&&!extent.some(q=>!tyres.includes(q)&&!q.names.every(n=>metalName.test(n))&&q.e?.radius>radius*.92);
  const hidden=[];let generated=null,rimRadius=radius*.69;
  if(explicit){
   rimRadius=Math.max(...metal.map(q=>q.e.radius));
   for(const {o} of extent.filter(q=>tyres.includes(q)||(q.names.every(n=>metalName.test(n))&&q.e?.radius>rimRadius*1.10))){hidden.push([o,o.visible]);o.visible=false}
  }else{
   for(const o of meshList){hidden.push([o,o.visible]);o.visible=false}
   const width=clamp(Math.max(...extent.filter(q=>q.e).map(q=>q.e.maxX))-Math.min(...extent.filter(q=>q.e).map(q=>q.e.minX)),radius*.45,radius*.92);
   generated=new T.Group();generated.name='Frontier exposed alloy rim';generated.userData.driftRim=true;
   const add=(geo,mat)=>{const m=new T.Mesh(geo,mat);m.castShadow=true;m.receiveShadow=true;generated.add(m);return m};
   const barrel=add(barrelGeo,rim);barrel.scale.set(width,rimRadius,rimRadius);
   const disc=add(discGeo,innerRim);disc.scale.set(width,rimRadius,rimRadius);
   const hub=add(hubGeo,rim);hub.scale.set(width,rimRadius,rimRadius);
   const side=Math.sign(pivot.position.x)||1;
   for(let i=0;i<6;i++){const spoke=add(spokeGeo,rim),a=i*Math.PI/3;spoke.scale.set(width,rimRadius,rimRadius);spoke.position.set(side*width*.34,-Math.sin(a)*rimRadius*.48,Math.cos(a)*rimRadius*.48);spoke.rotation.x=a}
   roll.add(generated);
  }
  const originalY=pivot.position.y;
  // Move only the damaged wheel down by the missing radial rubber thickness; other tires keep contact.
  pivot.position.y-=clamp(radius-rimRadius,.02,.24);
  return {wheel:w,hidden,generated,originalY,rimRadius,explicit};
 }
 function restoreRim(b){
  if(!b)return;for(const [o,visible] of b.hidden)o.visible=visible;if(b.generated)b.generated.parent?.remove(b.generated);b.wheel.pivot.position.y=b.originalY;
 } 
 let markIndex=0,sparkIndex=0,markCount=0,sparkCount=0;
 function state(v){let st=states.get(v);if(!st){st={wear:0,heat:0,slip:0,emit:0,spark:0,prev:[null,null],broken:null,brokenIndex:-1,damage:0};states.set(v,st)}return st}
 function rear(v){
  v.g.updateMatrixWorld(true);const rig=getRig(v.g).filter(w=>!w.front);
  if(rig.length>=2)return rig.slice(0,2).map(w=>{
   w.pivot.getWorldPosition(point);w.pivot.getWorldScale(scale);return {x:point.x,z:point.z,y:surface(point.x,point.z),radius:w.radius*Math.abs(scale.y),contactY:point.y-w.radius*Math.abs(scale.y),wheel:w};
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
  q.life=q.max=hot?.27+random()*.23:.14+random()*.29;q.x=p.x;q.y=p.y+.055;q.z=p.z;q.vx=-v.vx*.13+(random()-.5)*3;q.vz=-v.vz*.13+(random()-.5)*3;q.vy=hot?.35+random()*1.2:.24+random()*1.05;q.hot=hot;
 }
 function applyBroken(v,st){
  if(!st.damage||st.broken)return;
  const rig=getRig(v.g).filter(w=>!w.front),w=rig[st.brokenIndex];
  if(w)st.broken=exposeRim(w);
 }
 function select(v){
  if(!v||!v.g)return;
  if(selected===v){applyBroken(v,state(v));return}
  const prev=selected,old=prev&&state(prev);
  if(prev&&prev.modelId===v.modelId&&!v.wheels&&!prev.wheels&&old?.damage){
   const st=state(v),brokenIndex=old.brokenIndex;repair(prev);
   Object.assign(st,{damage:1,wear:1,heat:0,brokenIndex,prev:[null,null]});
   applyBroken(v,st);
  }else if(prev)repair(prev);
  selected=v;
 }
 function detach(p,v,st,index,onRoad){
  const broken=p.wheel&&exposeRim(p.wheel);if(!broken)return;
  const g=new T.Group(),r=clamp(p.radius,.23,.75),t=new T.Mesh(tyreGeo,rubber);
  t.rotation.y=Math.PI/2;t.scale.set(r,r,r*.74);g.add(t);g.position.set(p.x,p.y+r,p.z);g.rotation.y=v.th;scene.add(g);
  st.broken=broken;st.brokenIndex=index;
  if(drops.length>=4){const last=drops.shift();scene.remove(last.g)}
  drops.push({g,r,life:2.6,vx:v.vx*.36+Math.cos(v.th)*2.2,vz:v.vz*.36-Math.sin(v.th)*2.2});
  st.damage=1;st.wear=1;
  if(onRoad)for(let i=0;i<12;i++)spark(p,v,i%3===0);
  notify('⚠️ انفجر الإطار الخلفي • الجنط مستمر • غيّر السيارة للإصلاح');window.FrontierGameSound?.event('burst',{strength:1});
 }
 function billow(v,st,wheels,dt,speed,damaged=-1){
  if(speed<3.2||st.slip<.24){st.emit=0;return}
  // Use independent rear emission points; high slip builds dense, overlapping puffs.
  const rate=(mobile?7:10)+st.slip*(mobile?18:26)+Math.min(speed,24)*(mobile?.18:.24);
  st.emit=Math.min(5,st.emit+dt*rate);
  const n=Math.min(4,Math.floor(st.emit));if(!n)return;st.emit-=n;
  for(let index=0;index<wheels.length;index++)if(index!==damaged)for(let j=0;j<n;j++)tireSmoke.emit(wheels[index],v,st.slip,index);
 }
 function step(v,dt,input={}){
  if(!v||v.wheels||!v.g||!Number.isFinite(dt)||dt<=0)return;
  if(selected!==v)select(v);dt=Math.min(.2,dt);const st=state(v),speed=Math.hypot(v.vx,v.vz),turn=Math.abs(input.steer||0),slide=Math.abs(input.lateral||0);
  // Friction is a cosmetic gameplay metric, using actual lateral movement and handbrake.
  const raw=speed>3?clamp(Math.max(slide/7,input.brake?clamp(speed/13,0,1)*(.57+turn*.43):0),0,1):0;
  st.slip+=(raw-st.slip)*(1-Math.exp(-dt*13));
  if(st.damage){
   applyBroken(v,st);
   // The exposed rim only sparks when actually moving across hard ground.
   // Flames are brief additive accents on a skid, never sustained fire.
   if(input.onRoad&&speed>1.5&&st.broken){
    const wheels=rear(v),p=wheels[st.brokenIndex];
    if(st.slip>.24)billow(v,st,wheels,dt,speed,st.brokenIndex);else st.emit=0;
    if(p){st.spark+=dt*(13+Math.min(speed,15)*1.25+st.slip*24);
     if(st.spark>=1){const n=Math.min(3,Math.floor(st.spark));st.spark-=n;for(let j=0;j<n;j++)spark(p,v,st.slip>.45&&speed>4&&random()<.28)}
    }
   }else {st.spark=0;st.emit=0;}
   return;
  }
  if(st.slip<.22||!input.onRoad){st.prev=[null,null];st.heat=Math.max(0,st.heat-dt*.12);st.emit=st.spark=0;if(st.slip<.22)return;}
  if(st.damage||st.slip<.19)return;
  const wheels=rear(v);st.heat=clamp(st.heat+dt*(st.slip>.65?.14*st.slip:-.08),0,1);
  st.wear=clamp(st.wear+dt*st.slip*(st.heat>.67?.065:.024)*(input.onRoad?1:.35),0,1);
  if(input.onRoad)billow(v,st,wheels,dt,speed);
  else if(speed>3.2&&st.slip>.25){ // Preserve light dust from loose terrain using the existing world emitter.
   st.emit+=dt*(4+st.slip*9);if(st.emit>=1){st.emit%=1;for(const p of wheels)smoke?.(p.x,p.y+.12,p.z,-v.vx*.3,-v.vz*.3)}
  }
  for(let i=0;i<2;i++){
   const p=wheels[i],prev=st.prev[i];
   if(input.onRoad&&prev&&Math.hypot(p.x-prev.x,p.z-prev.z)>.25){stripe(prev,p,.105+clamp(p.radius,.2,.75)*.10,Math.min(.7,.24+st.slip*.37));st.prev[i]=p}
   else if(!prev)st.prev[i]=p;
  }
  if(input.onRoad&&st.heat>.68&&st.slip>.62){st.spark+=dt*24;if(st.spark>=1){st.spark%=1;for(const p of wheels)spark(p,v,st.heat>.89&&random()>.45)}}
  if(st.wear>=1&&st.heat>.84){const index=st.slip>.8&&random()>.5?1:0;detach(wheels[index],v,st,index,input.onRoad);}
 }
 function repair(v){const st=state(v);restoreRim(st.broken);Object.assign(st,{damage:0,wear:0,heat:0,broken:null,brokenIndex:-1,prev:[null,null],spark:0,emit:0});}
 function handling(v){const st=states.get(v);return st?.damage?{speed:.30,steer:.65}: {speed:1,steer:1}}
 function tick(dt,current){
  dt=clamp(dt||0,0,.2);tireSmoke.tick(dt);
  // The chosen car keeps its burst tire while parked or unoccupied. Selection is explicit on successful entry.
  if(markCount){for(let i=0;i<maxTrails;i++){if(markLives[i]<=0)continue;markLives[i]-=dt;if(markLives[i]<8){for(let j=i*6;j<i*6+6;j++)alpha[j]*=Math.max(0,1-dt*.5);markGeometry.attributes.aAlpha.needsUpdate=true}if(markLives[i]<=0){alpha.fill(0,i*6,i*6+6);markCount--;}}marks.visible=markCount>0;}
  if(sparkCount){for(let i=0;i<particles.length;i++){const q=particles[i];if(q.life>0){q.life=Math.max(0,q.life-dt);q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=dt*6;sparkP.set([q.x,q.y,q.z],i*3);sparkA[i]=q.life/q.max;sparkS[i]=q.hot?.76:.32;sparkC.set(q.hot?[1,.24,.01]:[1,.73,.15],i*3);if(!q.life)sparkCount--;}else sparkA[i]=0;}for(const a of Object.values(sparkGeo.attributes))a.needsUpdate=true;sparkMesh.visible=sparkCount>0;}
  for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.life-=dt;d.g.position.x+=d.vx*dt;d.g.position.z+=d.vz*dt;d.vx*=Math.exp(-dt*.8);d.vz*=Math.exp(-dt*.8);d.g.position.y=surface(d.g.position.x,d.g.position.z)+d.r+Math.max(0,Math.sin(d.life*7)*d.life*.12);d.g.rotation.x+=Math.hypot(d.vx,d.vz)*dt/d.r;d.g.rotation.z+=(Math.PI/2-d.g.rotation.z)*dt*.8;if(d.life<=0){scene.remove(d.g);drops.splice(i,1)}}
 }
 return {step,tick,select,handling,audioState:v=>{const s=states.get(v);return {slip:s?.slip||0,damaged:!!s?.damage}},inspect:v=>({...state(v),markCount,sparkCount,drops:drops.length,smoke:tireSmoke.inspect()})};
}
root.FrontierDriftFX={create};
if(typeof module==='object')module.exports={create};
})(typeof window==='undefined'?globalThis:window);
