/* One on-demand 3D vehicle preview. The real showroom models are never replaced.
   A pre-game studio needs no world initialization, auth, or multiplayer state. */
(function(g){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const packed={gmc:'G_TRUCK.bin',nissan:'G_NISSAN.bin',corolla:'G_COROLLA.bin','police-corolla':'G_COROLLA.bin'};
const paths={hilux:'./assets/hilux-2014.glb?v=hilux20',caprice:'./assets/chevrolet_caprice_2013.glb'};
function disposeTree(root,shared=false){if(!root)return;const geos=new Set(),mats=new Set(),tex=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)tex.add(v)}});if(!shared){for(const t of tex)t.dispose();for(const m of mats)m.dispose();for(const geo of geos)geo.dispose()}}
async function load(T,id,signal){
 if(id==='trail-bike'){const bike=g.createTrailBike(T);g.FrontierVehicleMaterials?.apply(bike,id,{studio:true,mobile:!!g.frontierMobile});return bike}
 let url=packed[id]?'./assets/packed/'+packed[id]:paths[id]||'./assets/'+(!g.frontierMobile&&(id.startsWith('gulf-')||id==='qafar-truck')?'models/':'models-mobile/')+id+'.glb'+(id.startsWith('gulf-')?'?v=gulf3-cockpit':'');
 const r=await fetch(url,{signal});if(!r.ok)throw Error('Preview asset '+r.status);let data;
 if(packed[id]){if(typeof DecompressionStream!=='function')throw Error('Compressed preview unavailable');data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
 else data=await r.arrayBuffer();
 if(signal.aborted)throw new DOMException('Aborted','AbortError');
 const gltf=await new Promise((ok,fail)=>new T.GLTFLoader().parse(data,'',ok,fail));g.FrontierVehicleMaterials?.apply(gltf.scene,id,{studio:true,mobile:!!g.frontierMobile});
 if(id==='qafar-truck')return g.FrontierQafarTruck.normalize(T,gltf);
 const model=gltf.scene;
 // Avoid the transmission render pass in a cosmetic-only studio; keep original
 // geometry and textures, using its existing transparent glass instead.
 model.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.transmission>0){m.transmission=0;m.transparent=true;m.opacity=Math.min(m.opacity??1,.76);m.needsUpdate=true}});
 const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),body=new T.Group(),root=new T.Group();
 if(box.isEmpty())throw Error('Empty preview model');
 model.position.set(-center.x,-box.min.y,-center.z);
 if(id==='gmc'||id==='nissan')root.add(model);else{body.add(model);if(size.x>size.z)body.rotation.y=Math.PI/2;if(id==='corvette'||id==='porsche')body.rotation.y+=Math.PI;root.add(body)}
 root.userData.worldModelId=id;g.FrontierWheelMotion?.prepare(T,root,id==='police-corolla'?'corolla':id);if(id==='police-corolla'){g.FrontierPolice.dress(T,root);g.FrontierVehicleMaterials?.apply(root,id,{studio:true,mobile:!!g.frontierMobile})}return root
}
function create(host,notify){
 const T=g.THREE,G=g.FrontierVehicleGarage;let renderer,scene,camera,environment,shadow,studio,root=null,modelId='',shared=false,loader=null,disposed=false,revision=0,frame=0,changeTimer=0,profile={},angle=.96,elevation=.17,distance=1,baseDistance=7,target=T?new T.Vector3(0,.9,0):null,canvas,lastWidth=0,lastHeight=0,lastTruckFrame=0,wheelContacts=[],bounds=null,fitPoints=null,shapeSignature='',renderW=0,renderH=0,settleTimer=0,interactionUntil=0,truckFitDirty=false;
 if(!T||!G){notify('fallback');return {show(){notify('fallback')},update(){},view(){},zoom(){},dispose(){}}}
 try{
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:false});
  renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.97;
  renderer.setPixelRatio(1);
  canvas=renderer.domElement;canvas.className='vg-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive 3D vehicle');canvas.tabIndex=0;host.append(canvas);
  scene=new T.Scene();scene.background=new T.Color(0x111a22);camera=new T.PerspectiveCamera(36,1,.08,100);
  studio=new T.Group();scene.add(studio);
  const mat=(c,metalness=.1,roughness=.6)=>new T.MeshStandardMaterial({color:new T.Color(c).convertSRGBToLinear(),metalness,roughness});
  const graphite=mat(0x18252a,.48,.63),dark=mat(0x0b1013,.34,.66),steel=mat(0x52666a,.82,.32),gunmetal=mat(0x25343a,.72,.42),floor=mat(0x263135,.41,.30),red=mat(0x53352a,.62,.35),black=mat(0x0e1518,.18,.74);
  const lum=c=>new T.MeshBasicMaterial({color:new T.Color(c).convertSRGBToLinear(),toneMapped:false});const gold=lum(0xe1b16c),light=lum(0xffead0),cool=lum(0x9ad3ce),amber=lum(0xe4a36a),edgeTeal=lum(0x77c9bf);
  const mesh=(geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);studio.add(o);return o};
  const box=(w,h,d,m,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z);
  function textureCanvas(width,height,paint){const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');paint(ctx,width,height);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t}
  // Seamless fine-aggregate concrete, scored control joints and rubbed paths.
  let seed=9127;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const concrete=textureCanvas(512,512,(c,w,h)=>{
   const pixels=c.createImageData(w,h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const broad=Math.sin(x*.013+y*.009)*2.4+Math.cos(y*.023-x*.013)*2.4+Math.sin((x+y)*.052)*1.8;const a=106+broad+Math.sin(y*.24)*1.2+(rng()-.5)*21;pixels.data[i]=a;pixels.data[i+1]=a+2;pixels.data[i+2]=a+4;pixels.data[i+3]=255}
   c.putImageData(pixels,0,0);
   for(let n=0;n<1800;n++){const x=rng()*w,y=rng()*h;c.fillStyle=n%3?'rgba(198,201,199,.13)':'rgba(16,20,22,.13)';c.fillRect(x,y,1+rng()*2,1+rng()*2)}
   c.strokeStyle='rgba(12,19,24,.15)';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(w,0);c.lineTo(w,h);c.stroke();
   c.strokeStyle='rgba(190,199,204,.05)';c.lineWidth=1;c.beginPath();c.moveTo(0,3);c.lineTo(w-3,3);c.lineTo(w-3,h);c.stroke();
  });concrete.wrapS=concrete.wrapT=T.RepeatWrapping;concrete.repeat.set(8,8);floor.map=concrete;floor.envMapIntensity=.55;
  const rough=textureCanvas(256,256,(c,w,h)=>{let pixels=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;const a=162+10*Math.sin(x*.031+y*.017)+7*Math.cos(y*.075-x*.022)+(rng()-.5)*12;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=a;pixels.data[i+3]=255}c.putImageData(pixels,0,0)});rough.encoding=T.LinearEncoding;rough.wrapS=rough.wrapT=T.RepeatWrapping;rough.repeat.set(5,5);floor.roughnessMap=rough;floor.roughness=.74;
  const plane=mesh(new T.PlaneGeometry(34,34),floor,0,-.055,0);plane.rotation.x=-Math.PI/2;
  // Circular exhibition dais, flush with the tires. Physically based
  // reflective materials and low-cost light streak decals, not a second
  // mirrored scene or a flattened reference screenshot.
  const bay=mat(0x202d31,.51,.22);bay.map=concrete;bay.envMapIntensity=.72;bay.roughnessMap=rough;bay.roughness=.56;
  const trim=mat(0x6f5a42,.78,.28),deck=mat(0x243238,.48,.31);
  mesh(new T.CylinderGeometry(3.94,3.98,.040,80),trim,0,-.049,0);
  mesh(new T.CylinderGeometry(3.82,3.82,.012,80),bay,0,-.024,0);
  const ring=(r,w,m,y=-.014)=>{const q=mesh(new T.RingGeometry(r-w,r,80),m,0,y,0);q.rotation.x=-Math.PI/2;return q};
  ring(3.91,.022,amber);ring(3.79,.018,edgeTeal);ring(3.60,.02,deck);ring(3.51,.015,steel);
  for(let i=0;i<16;i++){const q=mesh(new T.RingGeometry(3.66,3.70,8,1,0,.19),i%4===0?amber:edgeTeal,0,-.012,0);q.rotation.set(-Math.PI/2,0,i*Math.PI/8)}
  const floorMark=textureCanvas(512,96,(c,w,h)=>{c.clearRect(0,0,w,h);c.font='italic 800 62px sans-serif';c.fillStyle='#edc48b';c.textAlign='center';c.fillText('QAFAR',w/2,68);c.strokeStyle='#82e7d7';c.lineWidth=2;c.beginPath();c.moveTo(18,83);c.lineTo(w-18,83);c.stroke()});
  const brandFloor=mesh(new T.PlaneGeometry(2.1,.394),new T.MeshBasicMaterial({map:floorMark,transparent:true,depthWrite:false}),0,-.008,3.32);brandFloor.rotation.x=-Math.PI/2;
  const reflection=(rgb)=>textureCanvas(128,512,(c,w,h)=>{const grad=c.createLinearGradient(0,0,w,0);grad.addColorStop(0,'rgba('+rgb+',0)');grad.addColorStop(.5,'rgba('+rgb+',.17)');grad.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=grad;c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-in';const edge=c.createLinearGradient(0,0,0,h);edge.addColorStop(0,'rgba(0,0,0,0)');edge.addColorStop(.24,'rgba(0,0,0,1)');edge.addColorStop(.77,'rgba(0,0,0,1)');edge.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=edge;c.fillRect(0,0,w,h)});
  for(const [rgb,x] of [['114,199,187',-4.85],['244,175,98',4.85]]){const tex=reflection(rgb),m=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.76,toneMapped:false});for(const z of [-2.8,2.8]){const q=mesh(new T.PlaneGeometry(1.85,6.2),m,x,-.043,z);q.rotation.x=-Math.PI/2}}
  const glowMat=new T.MeshBasicMaterial({color:new T.Color(0x6bb4a9).convertSRGBToLinear(),transparent:true,opacity:.075,depthWrite:false,toneMapped:false});ring(3.86,.19,glowMat,-.011);
  const tireMat=mat(0x090b0e,.02,.94),rimMat=mat(0x818d98,.72,.36),cabinet=mat(0x353d3e,.50,.43),shutter=mat(0x243037,.61,.44);
  const signage=(title,sub,code)=>textureCanvas(512,128,(c,w,h)=>{c.fillStyle='#111b23';c.fillRect(0,0,w,h);c.fillStyle='#ff6900';c.fillRect(12,14,5,100);c.fillStyle='#edf1f4';c.font='bold 31px sans-serif';c.fillText(title,32,48);c.fillStyle='#afbac3';c.font='19px sans-serif';c.fillText(sub,33,82);c.fillStyle='#ffb45b';c.font='bold 24px monospace';c.textAlign='right';c.fillText(code,w-22,110)});
  const signMat=new T.MeshBasicMaterial({map:signage('QAFAR','MOTOR STUDIO','BAY 01')});
  const panelMat=new T.MeshBasicMaterial({map:signage('WORKSHOP','VEHICLE SERVICE','QF / 01')});
  // Deep architectural bays, shadow recesses, brushed ribs, glazed mezzanine
  // and warm red steel beams. Repeated walls are symmetric to support orbit.
  for(let i=0;i<4;i++){
   const wall=new T.Group();wall.rotation.y=i*Math.PI/2;studio.add(wall);
   const b=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);wall.add(o);return o};
   b(28,7.1,.4,graphite,0,3.55,-13.7);b(28,.45,.5,gunmetal,0,.225,-13.35);
   for(let j=-6;j<=6;j++)b(.035,6.5,.045,steel,j*2.16,3.45,-13.42);
   b(11.1,4.9,.44,black,0,2.65,-13.22);b(9.92,4.6,.13,shutter,0,2.51,-12.97);
   for(let j=0;j<19;j++){b(9.9,.035,.07,gunmetal,0,.34+j*.235,-12.86);b(9.9,.014,.08,steel,0,.39+j*.235,-12.84)}
   for(const x of [-5.45,5.45]){b(.52,6.0,.48,red,x,3,-12.65);b(.79,.24,.79,gunmetal,x,.12,-12.49);b(.10,4.3,.08,cool,x,2.75,-12.36)}
   b(11.5,.52,.66,red,0,5.34,-12.68);b(10.0,.055,.21,amber,0,4.98,-12.25);
   b(11.7,.34,.54,gunmetal,0,6.5,-12.73);
   const sign=new T.Mesh(new T.PlaneGeometry(5.1,1.28),signMat);sign.position.set(0,6,-13.04);wall.add(sign);
   // Real workbench details and shadow-gap cabinets, perforated wall pattern.
   for(const x of [-10.25,-8.55]){
    b(1.55,1.26,1.0,cabinet,x,.68,-12.61);b(1.61,.08,1.12,steel,x,1.35,-12.58);
    for(let row=0;row<4;row++){b(1.42,.245,.052,black,x,.28+row*.275,-12.08);b(.63,.04,.075,steel,x,.29+row*.275,-12.04)}
    for(const xx of [-.57,.57])b(.105,.12,.13,black,x+xx,.06,-12.22)
   }
   b(3.5,1.8,.09,gunmetal,-9.4,2.48,-13.08);b(3.45,.07,.24,amber,-9.4,3.25,-12.88);b(3.45,.035,.045,cool,-9.4,.12,-12.05);
   for(let col=0;col<8;col++)for(let row=0;row<4;row++)b(.035,.035,.026,black,-10.83+col*.4,1.88+row*.34,-13);
   for(let j=0;j<6;j++){b(.085,.44,.065,steel,-10.55+j*.42,2.45+(j%2)*.15,-12.94);b(.065,.11,.09,red,-10.55+j*.42,2.18+(j%2)*.15,-12.93)}
   for(const x of [7.3,12.0]){b(.15,3.75,.74,gunmetal,x,1.9,-12.55);b(.055,3.75,.075,red,x,1.9,-12.15)}
   for(const y of [.35,1.55,2.75]){b(4.75,.12,.92,gunmetal,9.65,y,-12.55);for(let j=0;j<4;j++){const x=7.9+j*1.13,ty=y+.52;const tire=new T.Mesh(new T.TorusGeometry(.39,.14,8,24),tireMat);tire.position.set(x,ty,-12.5);wall.add(tire);const rim=new T.Mesh(new T.RingGeometry(.19,.27,24),rimMat);rim.position.set(x,ty,-12.34);wall.add(rim);b(.055,.43,.05,steel,x,ty,-12.35);b(.43,.055,.05,steel,x,ty,-12.35)}}
   const sideSign=new T.Mesh(new T.PlaneGeometry(3.6,.9),panelMat);sideSign.position.set(-9.4,4.05,-13.05);wall.add(sideSign);
   for(const x of [-13.2,13.2])b(.39,7.0,.6,gunmetal,x,3.5,-13.22);
   b(27,.15,.20,amber,0,6.92,-13.28);
  }
  // High ceiling with portal-frame steelwork, separate lighting rails and
  // large diffused softboxes. Panels are geometry, not overlay graphics.
  box(28,.28,28,dark,0,7.2,0);
  for(const z of [-9,-3,3,9]){box(26,.38,.43,red,0,6.55,z);box(25.5,.10,.16,steel,0,6.28,z)}
  for(const x of [-6.8,6.8]){box(.38,.46,26,gunmetal,x,6.42,0);for(const z of [-9,-3,3,9]){box(.58,.22,4.4,black,x,6.08,z);box(.41,.045,4.1,cool,x,5.95,z)}}
  for(const x of [-3.6,3.6]){box(1.18,.20,9.2,gunmetal,x,5.95,0);box(1.03,.06,8.94,light,x,5.81,0)}
  box(1.64,.20,4.4,gunmetal,0,6.1,0);box(1.48,.045,4.18,light,0,5.95,0);
  // Broad rim-light panels, placed beyond the maximum orbit radius.
  for(const x of [-9.25,9.25])for(const z of [-6.2,6.2]){box(.22,3.4,1.15,gunmetal,x,2.35,z);box(.048,3.20,.07,edgeTeal,x+(x<0?.134:-.134),2.35,z-.43);box(.048,3.20,.07,light,x+(x<0?.134:-.134),2.35,z+.43)}
  // Batch static props by material and primitive shape; this keeps the richer
  // workshop to a small number of draw calls even on a phone.
  studio.updateMatrixWorld(true);
  const batches=new Map();studio.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const q=o.geometry?.parameters;if(!q)return;
   let kind,matrix=o.matrixWorld.clone(),geom;
   if(o.geometry.type==='BoxGeometry'){kind='box';matrix.multiply(new T.Matrix4().makeScale(q.width,q.height,q.depth));geom=null}
   else if(o.geometry.type==='TorusGeometry'){kind='torus:'+q.radius+':'+q.tube+':'+q.radialSegments+':'+q.tubularSegments;geom=o.geometry}
   else if(o.geometry.type==='RingGeometry'){kind='ring:'+q.innerRadius+':'+q.outerRadius+':'+q.thetaSegments+':'+q.thetaStart+':'+q.thetaLength;geom=o.geometry}
   else return;
   const key=kind+':'+o.material.uuid;let batch=batches.get(key);if(!batch){batch={items:[],mat:o.material,geom:geom||new T.BoxGeometry(1,1,1),kind};batches.set(key,batch)}batch.items.push({o,matrix});
  });
  for(const batch of batches.values()){const inst=new T.InstancedMesh(batch.geom,batch.mat,batch.items.length);inst.name='Workshop static '+batch.kind;inst.frustumCulled=false;batch.items.forEach(({o,matrix},i)=>{inst.setMatrixAt(i,matrix);o.parent?.remove(o);if(o.geometry!==batch.geom)o.geometry.dispose()});inst.instanceMatrix.needsUpdate=true;studio.add(inst)}
  // Elliptic multilayer contact shadow tracks the vehicle footprint. The
  // contact core is darker, while soft edges join naturally into the floor.
  const shadowTex=textureCanvas(256,256,(c,w,h)=>{const grad=c.createRadialGradient(128,128,18,128,128,127);grad.addColorStop(0,'rgba(0,0,0,.88)');grad.addColorStop(.42,'rgba(0,0,0,.66)');grad.addColorStop(.72,'rgba(0,0,0,.24)');grad.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=grad;c.fillRect(0,0,w,h)});
  shadow=mesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.66,depthWrite:false}),0,-.01,0);shadow.rotation.x=-Math.PI/2;
  const wheelShadow=new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.71,depthWrite:false});for(let i=0;i<4;i++){const c=mesh(new T.PlaneGeometry(.80,.88),wheelShadow,0,-.004,0);c.rotation.x=-Math.PI/2;c.visible=false;wheelContacts.push(c)}
  // Wide rectangular studio luminaires in a neutral-to-warm panorama.
  // PMREM converts this one procedural map into physically-based reflections.
  const eq=textureCanvas(1024,512,(pc,w,h)=>{
   const bg=pc.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#8c9c9c');bg.addColorStop(.24,'#465c60');bg.addColorStop(.52,'#14252b');bg.addColorStop(.70,'#101a1c');bg.addColorStop(1,'#333b3b');pc.fillStyle=bg;pc.fillRect(0,0,w,h);
   for(let x=15;x<w;x+=256){const gradient=pc.createLinearGradient(x,0,x+190,0);gradient.addColorStop(0,'#9da9b0');gradient.addColorStop(.14,'#eff7ff');gradient.addColorStop(.86,'#fff4da');gradient.addColorStop(1,'#9da9b0');pc.fillStyle=gradient;pc.fillRect(x,58,190,96);pc.fillStyle='#8bece0';pc.fillRect(x+16,182,156,13);pc.fillStyle='#f3ae6e';pc.fillRect(x+25,222,18,122)}
   pc.fillStyle='#fff1d9';pc.fillRect(0,0,w,40);
  });eq.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);environment=pmrem.fromEquirectangular(eq);scene.environment=environment.texture;eq.dispose();pmrem.dispose();
  const key=new T.DirectionalLight(0xffe6c6,1.85),fill=new T.DirectionalLight(0xd0ece7,.46),rim=new T.DirectionalLight(0xffb67c,1.25);
  key.position.set(3,7,4);fill.position.set(-5,4,1);rim.position.set(-2,6,-6);scene.add(key,fill,rim,new T.HemisphereLight(0xd7e8e8,0x463a31,.48));
 }catch(e){renderer?.dispose?.();renderer?.forceContextLoss?.();notify('fallback',e);return {show(){notify('fallback')},update(){},view(){},zoom(){},dispose(){}}}
 // Projection fit in world units, against the exact safe rectangle instead
 // of the whole canvas. Bounds include roof gear, flag and the tires.
 function measureBounds(){
  if(!root)return;
  root.updateMatrixWorld(true);const box=new T.Box3().setFromObject(root);
  if(box.isEmpty())return;
  const s=box.getSize(new T.Vector3());bounds=box;target.copy(box.getCenter(new T.Vector3()));target.y=box.min.y+s.y*.47;
  // Reduce excessive empty-space fitting: gather real silhouette support
  // points from the visible transformed mesh vertices, once per model/body
  // shape. A single full bounding box includes empty air beside the flag.
  const meshes=[];let total=0;root.traverse(o=>{if(o.isMesh&&o.visible&&o.geometry?.attributes?.position){let visible=true;for(let q=o.parent;q&&q!==root;q=q.parent)if(!q.visible){visible=false;break}if(visible){meshes.push(o);total+=o.geometry.attributes.position.count}}});
  const dirs=[];for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1])if(x||y||z)dirs.push({x,y,z,value:-Infinity,p:null});
  const v=new T.Vector3(),step=Math.max(1,Math.ceil(total/12000));
  for(const o of meshes){const a=o.geometry.attributes.position,skip=Math.min(step,Math.max(1,Math.floor(a.count/8)));for(let i=0;i<a.count;i+=skip){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);for(const dir of dirs){const val=v.x*dir.x+v.y*dir.y+v.z*dir.z;if(val>dir.value){dir.value=val;if(!dir.p)dir.p=new T.Vector3();dir.p.copy(v)}}}}
  fitPoints=dirs.filter(dir=>dir.p).map(dir=>dir.p.sub(target).multiplyScalar(1.035));if(fitPoints.length<6)fitPoints=null;shapeSignature=String(profile.front||0)+'/'+String(profile.rear||0);
  shadow.position.x=target.x;shadow.position.z=target.z;shadow.scale.set(Math.max(.30,s.x/4.25),Math.max(.35,s.z/4.8),1);
  const pivots=root.children.filter(o=>o.userData?.frontierWheel),point=new T.Vector3();wheelContacts.forEach((contact,i)=>{contact.visible=!!pivots[i];if(contact.visible){pivots[i].getWorldPosition(point);contact.position.set(point.x,-.004,point.z)}});
 }
 function cameraFit(width,height,fitWidth,fitHeight,centerX,centerY){
  const n=new T.Vector3(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation));
  const right=new T.Vector3(Math.cos(angle),0,-Math.sin(angle)),up=new T.Vector3().crossVectors(n,right);
  let fov=36,required=baseDistance;
  if(bounds){
   // A 9% margin on each edge and a small reserve for animated doors.
   const halfX=fitWidth/height*.94,halfY=fitHeight/height*.94;
   const corners=fitPoints?.length?fitPoints:[];
   if(!corners.length)for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])corners.push(new T.Vector3(x,y,z).sub(target));
   const solve=degree=>{const tangent=Math.tan(degree*Math.PI/360);let d=1.5;for(const v of corners)d=Math.max(d,n.dot(v)+Math.max(Math.abs(right.dot(v))/(tangent*halfX),Math.abs(up.dot(v))/(tangent*halfY)));return d};
   required=solve(fov);
   while(required*distance>11.3&&fov<78){fov+=3;required=solve(fov)}
  }
  const d=clamp(required*distance,1.2,12.6);
  camera.fov=fov;camera.aspect=width/height;camera.clearViewOffset();
  camera.setViewOffset(width,height,width/2-centerX,height/2-centerY,width,height);
  camera.position.copy(target).addScaledVector(n,d);camera.lookAt(target);camera.updateProjectionMatrix();
 }
 function draw(){
  frame=0;if(disposed||!host.isConnected)return;
  const width=Math.max(160,host.clientWidth),height=Math.max(120,host.clientHeight);lastWidth=width;lastHeight=height;
  const now=performance.now(),interacting=now<interactionUntil,budget=g.frontierMobile?(interacting?360000:720000):(interacting?690000:1250000);
  const scale=Math.min(Math.min(g.devicePixelRatio||1,1.8),Math.sqrt(budget/(width*height))),rw=Math.round(width*scale),rh=Math.round(height*scale);
  if(rw!==renderW||rh!==renderH){renderW=rw;renderH=rh;renderer.setSize(rw,rh,false)}
  const fitWidth=Math.max(1,Number(host.dataset.fitWidth)||width),fitHeight=Math.max(1,Number(host.dataset.fitHeight)||height),centerX=Number(host.dataset.fitCenterX)||width/2,centerY=Number(host.dataset.fitCenterY)||height/2;
  if(root&&modelId==='qafar-truck'){const active=g.FrontierQafarTruck.update(T,root,lastTruckFrame?Math.min(.1,(now-lastTruckFrame)/1000):0);lastTruckFrame=now;if(active){truckFitDirty=true;schedule()}else if(truckFitDirty){truckFitDirty=false;measureBounds()}}
  cameraFit(width,height,fitWidth,fitHeight,centerX,centerY);renderer.render(scene,camera)
 }
 function interaction(){interactionUntil=performance.now()+150;clearTimeout(settleTimer);settleTimer=setTimeout(schedule,175);schedule()}
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
 function releaseModel(){if(!root)return;if(modelId==='qafar-truck')g.FrontierQafarTruck.dispose(root);G.apply(T,root,modelId,{});scene.remove(root);disposeTree(root,shared);root=null;bounds=null;fitPoints=null;wheelContacts.forEach(c=>c.visible=false)}
 async function show(id,p,prototype){
  if(disposed)return;const ticket=++revision;loader?.abort();loader=new AbortController();const request=loader;clearTimeout(changeTimer);releaseModel();modelId=id;profile=p;notify('loading',id);canvas.hidden=true;
  let next=null,borrowed=!!prototype;
  try{next=prototype?prototype.clone(true):await load(T,id,request.signal);
   if(disposed||revision!==ticket||request.signal.aborted){disposeTree(next,borrowed);return}
   shared=borrowed;root=next;lastTruckFrame=0;truckFitDirty=false;root.position.set(0,0,0);scene.add(root);
   root.traverse(o=>{if(o.isMesh)o.frustumCulled=true});
   distance=1;G.apply(T,root,id,profile);measureBounds();canvas.hidden=false;draw();const size=bounds?.getSize(new T.Vector3());notify('ready',id,size?{width:size.x,length:size.z,height:size.y}:null);
  }catch(e){if(disposed||revision!==ticket||request.signal.aborted)return;if(next&&next!==root)disposeTree(next,borrowed);releaseModel();canvas.hidden=true;notify('fallback',e)}
 }
 function update(p){profile={...p};clearTimeout(changeTimer);changeTimer=setTimeout(()=>{if(disposed||!root)return;G.apply(T,root,modelId,profile);if(shapeSignature!==String(profile.front||0)+'/'+String(profile.rear||0))measureBounds();schedule()},80)}
 const view=mode=>{angle=mode==='front'?0:mode==='rear'?Math.PI:mode==='side'?Math.PI/2:.96;elevation=mode==='side'?.11:.17;distance=1;schedule()};
 const zoom=amount=>{distance=clamp(distance+amount,.72,1.65);interaction()};
 const pointers=new Map();const gap=()=>{const [a,b]=pointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 canvas.style.touchAction='none';
 canvas.addEventListener('pointerdown',e=>{if(pointers.size>=2||e.button>0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture?.(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{const p=pointers.get(e.pointerId);if(!p)return;const before=gap(),dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;if(pointers.size===2){const after=gap();if(before>4&&after>4)distance=clamp(distance*before/after,.72,1.65)}else{angle-=dx*.009;elevation=clamp(elevation+dy*.006,.07,.72)}interaction()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY*.0012)},{passive:false});
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.2:.2;schedule()}else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();elevation=clamp(elevation+(e.key==='ArrowUp'?.07:-.07),.07,.72);schedule()}else if(e.key==='+'||e.key==='-'){e.preventDefault();zoom(e.key==='+'?-.1:.1)}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!disposed){notify('fallback',e);dispose()}});
 const resize=new ResizeObserver(schedule);resize.observe(host);
 // Closing the lobby/menu or re-rendering another tab releases the second GPU context.
 const observer=new MutationObserver(()=>{if(!host.isConnected||host.closest('[aria-hidden=true]')||host.closest('[hidden]'))dispose()});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden']});
 function dispose(){if(disposed)return;disposed=true;revision++;loader?.abort();clearTimeout(changeTimer);clearTimeout(settleTimer);if(frame)cancelAnimationFrame(frame);observer?.disconnect();resize?.disconnect();canvas.remove();setTimeout(()=>{try{releaseModel();environment?.dispose();disposeTree(studio);renderer.dispose();renderer.forceContextLoss?.()}catch{}},g.frontierMobile?0:800)}
 const doors=()=>{if(root&&modelId==='qafar-truck'){lastTruckFrame=performance.now();const open=g.FrontierQafarTruck.allDoors(T,root);if(open&&bounds){bounds.expandByVector(new T.Vector3(.48,.015,.12));fitPoints=null;}truckFitDirty=true;schedule();return open}return false};
 const recline=()=>{if(root&&modelId==='qafar-truck'){lastTruckFrame=performance.now();const value=g.FrontierQafarTruck.recline(T,root);schedule();return value}return false};
 draw();return {show,update,view,zoom,doors,recline,layout:schedule,dispose};
}
g.FrontierGaragePreview={create};
})(typeof window!=='undefined'?window:globalThis);
