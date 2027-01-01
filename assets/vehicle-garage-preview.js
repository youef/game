/* One on-demand 3D vehicle preview. The real showroom models are never replaced.
   A pre-game studio needs no world initialization, auth, or multiplayer state. */
(function(g){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const packed={gmc:'G_TRUCK.bin',nissan:'G_NISSAN.bin',corolla:'G_COROLLA.bin'};
const paths={hilux:'./assets/hilux-2014.glb?v=hilux20',caprice:'./assets/chevrolet_caprice_2013.glb'};
function disposeTree(root,shared=false){if(!root)return;const geos=new Set(),mats=new Set(),tex=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)tex.add(v)}});if(!shared){for(const t of tex)t.dispose();for(const m of mats)m.dispose();for(const geo of geos)geo.dispose()}}
async function load(T,id,signal){
 if(id==='trail-bike')return g.createTrailBike(T);
 let url=packed[id]?'./assets/packed/'+packed[id]:paths[id]||'./assets/'+(!g.frontierMobile&&id.startsWith('gulf-')?'models/':'models-mobile/')+id+'.glb'+(id.startsWith('gulf-')?'?v=gulf2':'');
 const r=await fetch(url,{signal});if(!r.ok)throw Error('Preview asset '+r.status);let data;
 if(packed[id]){if(typeof DecompressionStream!=='function')throw Error('Compressed preview unavailable');data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
 else data=await r.arrayBuffer();
 if(signal.aborted)throw new DOMException('Aborted','AbortError');
 const model=(await new Promise((ok,fail)=>new T.GLTFLoader().parse(data,'',ok,fail))).scene;
 // Avoid the transmission render pass in a cosmetic-only studio; keep original
 // geometry and textures, using its existing transparent glass instead.
 model.traverse(o=>{if(o.isMesh)for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.transmission>0){m.transmission=0;m.transparent=true;m.opacity=Math.min(m.opacity??1,.76);m.needsUpdate=true}});
 const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),body=new T.Group(),root=new T.Group();
 if(box.isEmpty())throw Error('Empty preview model');
 model.position.set(-center.x,-box.min.y,-center.z);
 if(id==='gmc'||id==='nissan')root.add(model);else{body.add(model);if(size.x>size.z)body.rotation.y=Math.PI/2;if(id==='corvette'||id==='porsche')body.rotation.y+=Math.PI;root.add(body)}
 root.userData.worldModelId=id;g.FrontierWheelMotion?.prepare(T,root,id);return root
}
function create(host,notify){
 const T=g.THREE,G=g.FrontierVehicleGarage;let renderer,scene,camera,environment,shadow,studio,root=null,modelId='',shared=false,loader=null,disposed=false,revision=0,frame=0,changeTimer=0,profile={},angle=.70,elevation=.24,distance=1,baseDistance=7,target=T?new T.Vector3(0,.9,0):null,canvas,lastWidth=0,lastHeight=0;
 if(!T||!G){notify('fallback');return {show(){notify('fallback')},update(){},view(){},zoom(){},dispose(){}}}
 try{
  renderer=new T.WebGLRenderer({antialias:!g.frontierMobile,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:true});
  renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  renderer.setPixelRatio(Math.min(g.devicePixelRatio||1,g.frontierMobile?1.15:1.6));
  canvas=renderer.domElement;canvas.className='vg-canvas';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Interactive 3D vehicle');canvas.tabIndex=0;host.append(canvas);
  scene=new T.Scene();scene.background=new T.Color(0x1d211f);camera=new T.PerspectiveCamera(36,1,.08,100);
  studio=new T.Group();scene.add(studio);
  const mat=(c,metalness=.1,roughness=.6)=>new T.MeshStandardMaterial({color:c,metalness,roughness});
  const dark=mat(0x242824,.18,.72),steel=mat(0x515653,.42,.63),floor=mat(0x353936,.12,.72),red=mat(0x7e241c,.28,.5),gold=new T.MeshBasicMaterial({color:0xe3b85f}),light=new T.MeshBasicMaterial({color:0xffecd1}),black=mat(0x141b1e,.05,.87);
  const mesh=(geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);studio.add(o);return o};
  // Textured concrete service floor, with a real bay instead of a showroom pedestal.
  const floorCanvas=document.createElement('canvas');floorCanvas.width=floorCanvas.height=128;const floorCtx=floorCanvas.getContext('2d');floorCtx.fillStyle='#555854';floorCtx.fillRect(0,0,128,128);
  let seed=19;for(let i=0;i<1300;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed%128;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=seed%128;floorCtx.fillStyle=i%3?'rgba(210,209,187,.07)':'rgba(0,0,0,.10)';floorCtx.fillRect(x,y,1+(seed%3),1)}
  const concrete=new T.CanvasTexture(floorCanvas);concrete.wrapS=concrete.wrapT=T.RepeatWrapping;concrete.repeat.set(12,12);concrete.encoding=T.sRGBEncoding;floor.map=concrete;
  const plane=mesh(new T.PlaneGeometry(32,32),floor,0,-.045,0);plane.rotation.x=-Math.PI/2;
  const line=(x,z,w,d)=>mesh(new T.BoxGeometry(w,.009,d),gold,x,-.025,z);
  for(let z=-4;z<=4;z+=.9){line(-2.45,z,.075,.55);line(2.45,z,.075,.55)}line(0,-4.5,4.9,.085);
  const grid=new T.GridHelper(30,15,0x3e413d,0x353b36);grid.position.y=-.042;grid.material.transparent=true;grid.material.opacity=.23;studio.add(grid);
  // Warm industrial workshop: ribbed roller shutters, red steel portal beams,
  // tool cabinets and tire racks. All scenery is original procedural geometry.
  const tireMat=mat(0x0c1010,0,.95),rimMat=mat(0x69726f,.54,.43),cabinet=mat(0x85281e,.22,.67),shutter=mat(0x626763,.44,.57);
  const signCanvas=document.createElement('canvas');signCanvas.width=512;signCanvas.height=96;const signCtx=signCanvas.getContext('2d');signCtx.fillStyle='#1b2429';signCtx.fillRect(0,0,512,96);signCtx.fillStyle='#e9bb70';signCtx.fillRect(10,10,5,76);signCtx.font='bold 34px sans-serif';signCtx.textAlign='center';signCtx.fillText('DESERT FRONTIER',265,43);signCtx.fillStyle='#d0d5cf';signCtx.font='18px sans-serif';signCtx.fillText('SERVICE BAY',265,73);const signTex=new T.CanvasTexture(signCanvas);signTex.encoding=T.sRGBEncoding;
  const signMat=new T.MeshBasicMaterial({map:signTex});
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2,wall=new T.Group();wall.rotation.y=a;studio.add(wall);
   const box=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);wall.add(o);return o};
   const doorZ=-11.7;
   box(27,6.4,.28,dark,0,3.15,-12);
   box(26,.55,.34,steel,0,.25,-11.82);
   // Broad segmented service shutter behind the car, with narrow steel ribs.
   box(8.75,4.75,.16,black,0,2.42,doorZ);
   for(let j=0;j<16;j++)box(8.32,.253,.10,shutter,0,.36+j*.276,doorZ+.16);
   for(const x of [-4.53,4.53]){box(.34,5.45,.53,red,x,2.65,-11.37);box(.64,.22,.65,steel,x,.11,-11.28)}
   box(9.6,.52,.60,red,0,5.18,-11.38);box(7.4,.11,.29,light,0,4.87,-10.99);
   const sign=new T.Mesh(new T.PlaneGeometry(3.15,.59),signMat);sign.position.set(0,5.79,-11.67);wall.add(sign);
   // Workbench/cabinets along the left side. Visible raised drawer faces and handles.
   for(const x of [-8.5,-6.9]){box(1.5,1.14,.95,cabinet,x,.58,-10.94);box(1.58,.12,1.02,steel,x,1.21,-10.94);for(let row=0;row<4;row++){box(1.34,.19,.045,black,x,.23+row*.245,-10.44);box(.45,.035,.065,steel,x,.22+row*.245,-10.39)}}
   box(3.15,1.65,.12,steel,-7.7,2.13,-11.7);
   for(let j=0;j<8;j++){box(.06,.46,.07,red,-9.05+j*.37,2.05+(j%2)*.15,-11.58)}
   // Tire rack with actual circular rubber tires and simple hubs.
   for(const x of [6.25,10.5])box(.11,3.75,.65,steel,x,1.86,-10.9);
   for(const y of [.35,1.54,2.73]){box(4.3,.11,.74,steel,8.35,y,-10.9);for(let j=0;j<4;j++){
    const x=6.8+j*1.04,ty=y+.50;const tire=new T.Mesh(new T.TorusGeometry(.35,.13,8,24),tireMat);tire.position.set(x,ty,-10.87);wall.add(tire);const rim=new T.Mesh(new T.RingGeometry(.18,.27,24),rimMat);rim.position.set(x,ty,-10.72);wall.add(rim)
   }}
   for(const x of [-11.8,11.8])box(.34,6.35,.45,red,x,3.1,-11.5);
  }
  for(const x of [-5.2,5.2])mesh(new T.BoxGeometry(.23,4.7,.27),red,x,2.35,-7.6);mesh(new T.BoxGeometry(10.7,.30,.32),red,0,4.60,-7.6);mesh(new T.BoxGeometry(8.4,.09,.15),light,0,4.38,-7.35);
  // Cross-braced red steel roof structure, with warm suspended work lights.
  for(const z of [-6,0,6])mesh(new T.BoxGeometry(23,.32,.40),red,0,6.1,z);
  for(const x of [-5,5]){mesh(new T.BoxGeometry(.32,.35,23),red,x,6.1,0);for(const z of [-5,0,5])mesh(new T.BoxGeometry(.48,.10,3.1),light,x,5.75,z)}
  mesh(new T.BoxGeometry(.48,.10,4.8),light,0,5.75,0);
  // Batch static props by material and primitive shape; this keeps the richer
  // workshop to a small number of draw calls even on a phone.
  studio.updateMatrixWorld(true);
  const batches=new Map();studio.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const q=o.geometry?.parameters;if(!q)return;
   let kind,matrix=o.matrixWorld.clone(),geom;
   if(o.geometry.type==='BoxGeometry'){kind='box';matrix.multiply(new T.Matrix4().makeScale(q.width,q.height,q.depth));geom=null}
   else if(o.geometry.type==='TorusGeometry'){kind='torus:'+q.radius+':'+q.tube+':'+q.radialSegments+':'+q.tubularSegments;geom=o.geometry}
   else if(o.geometry.type==='RingGeometry'){kind='ring:'+q.innerRadius+':'+q.outerRadius+':'+q.thetaSegments;geom=o.geometry}
   else return;
   const key=kind+':'+o.material.uuid;let batch=batches.get(key);if(!batch){batch={items:[],mat:o.material,geom:geom||new T.BoxGeometry(1,1,1),kind};batches.set(key,batch)}batch.items.push({o,matrix});
  });
  for(const batch of batches.values()){const inst=new T.InstancedMesh(batch.geom,batch.mat,batch.items.length);inst.name='Workshop static '+batch.kind;inst.frustumCulled=false;batch.items.forEach(({o,matrix},i)=>{inst.setMatrixAt(i,matrix);o.parent?.remove(o);if(o.geometry!==batch.geom)o.geometry.dispose()});inst.instanceMatrix.needsUpdate=true;studio.add(inst)}
  const sc=document.createElement('canvas');sc.width=sc.height=256;const ctx=sc.getContext('2d'),grad=ctx.createRadialGradient(128,128,15,128,128,128);grad.addColorStop(0,'rgba(0,0,0,.7)');grad.addColorStop(.65,'rgba(0,0,0,.37)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
  shadow=mesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}),0,-.02,0);shadow.rotation.x=-Math.PI/2;
  // Procedural studio softbox panorama gives real physical-material reflections.
  const pan=document.createElement('canvas');pan.width=1024;pan.height=512;const pc=pan.getContext('2d'),bg=pc.createLinearGradient(0,0,0,512);bg.addColorStop(0,'#786b54');bg.addColorStop(.48,'#5d5546');bg.addColorStop(.7,'#282a27');bg.addColorStop(1,'#484944');pc.fillStyle=bg;pc.fillRect(0,0,1024,512);
  for(let x=34;x<1024;x+=256){pc.fillStyle='#fff1d5';pc.fillRect(x,78,145,86);pc.fillStyle='#fef2d5';pc.fillRect(x+15,196,100,25)}pc.fillStyle='#f7e4bf';pc.fillRect(0,8,1024,31);
  const eq=new T.CanvasTexture(pan);eq.mapping=T.EquirectangularReflectionMapping;eq.encoding=T.sRGBEncoding;
  const pmrem=new T.PMREMGenerator(renderer);environment=pmrem.fromEquirectangular(eq);scene.environment=environment.texture;eq.dispose();pmrem.dispose();
  const key=new T.DirectionalLight(0xfff2dd,1.25),fill=new T.DirectionalLight(0xffe0b6,.65),rim=new T.DirectionalLight(0xffffff,.85);
  key.position.set(4,7,5);fill.position.set(-4,4,1);rim.position.set(-1,5,-6);scene.add(key,fill,rim,new T.HemisphereLight(0xffecd2,0x393e39,.75));
 }catch(e){renderer?.dispose?.();renderer?.forceContextLoss?.();notify('fallback',e);return {show(){notify('fallback')},update(){},view(){},zoom(){},dispose(){}}}
 function draw(){frame=0;if(disposed||!host.isConnected)return;const width=Math.max(160,host.clientWidth),height=Math.max(120,host.clientHeight);if(width!==lastWidth||height!==lastHeight){lastWidth=width;lastHeight=height;const scale=Math.min(1,Math.sqrt((g.frontierMobile?180000:230000)/(width*height)));renderer.setSize(Math.round(width*scale),Math.round(height*scale),false)}camera.aspect=width/height;camera.updateProjectionMatrix();const d=Math.min(10.5,baseDistance*distance*Math.max(1,1.2/camera.aspect));camera.position.set(target.x+Math.sin(angle)*Math.cos(elevation)*d,target.y+Math.sin(elevation)*d,target.z+Math.cos(angle)*Math.cos(elevation)*d);camera.lookAt(target);renderer.render(scene,camera)}
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
 function releaseModel(){if(!root)return;G.apply(T,root,modelId,{});scene.remove(root);disposeTree(root,shared);root=null}
 async function show(id,p,prototype){
  if(disposed)return;const ticket=++revision;loader?.abort();loader=new AbortController();const request=loader;clearTimeout(changeTimer);releaseModel();modelId=id;profile=p;notify('loading',id);canvas.hidden=true;
  let next=null,borrowed=!!prototype;
  try{next=prototype?prototype.clone(true):await load(T,id,request.signal);
   if(disposed||revision!==ticket||request.signal.aborted){disposeTree(next,borrowed);return}
   shared=borrowed;root=next;root.position.set(0,0,0);scene.add(root);
   root.traverse(o=>{if(o.isMesh)o.frustumCulled=true});
   const box=new T.Box3().setFromObject(root),s=box.getSize(new T.Vector3());target.set(0,Math.max(.32,s.y*.48),0);baseDistance=Math.max(2.25,Math.max(s.x,s.z)*1.0,s.y*2.25);distance=1;shadow.scale.set(Math.max(.42,s.x/3.1),Math.max(.42,s.z/4.8),1);
   G.apply(T,root,id,profile);canvas.hidden=false;draw();notify('ready',id);
  }catch(e){if(disposed||revision!==ticket||request.signal.aborted)return;if(next&&next!==root)disposeTree(next,borrowed);releaseModel();canvas.hidden=true;notify('fallback',e)}
 }
 function update(p){profile={...p};clearTimeout(changeTimer);changeTimer=setTimeout(()=>{if(disposed||!root)return;G.apply(T,root,modelId,profile);schedule()},100)}
 const view=mode=>{angle=mode==='front'?0:mode==='rear'?Math.PI:mode==='side'?Math.PI/2:.70;elevation=mode==='side'?.14:.24;distance=1;schedule()};
 const zoom=amount=>{distance=clamp(distance+amount,.72,1.65);schedule()};
 let pointer=null;
 canvas.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId)});
 canvas.addEventListener('pointermove',e=>{if(pointer?.id!==e.pointerId)return;angle-=(e.clientX-pointer.x)*.009;elevation=clamp(elevation+(e.clientY-pointer.y)*.006,.07,.72);pointer.x=e.clientX;pointer.y=e.clientY;schedule()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>pointer=null);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY*.0012)},{passive:false});
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();angle+=e.key==='ArrowLeft'?-.2:.2;schedule()}else if(e.key==='+'||e.key==='-'){e.preventDefault();zoom(e.key==='+'?-.1:.1)}});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!disposed){notify('fallback',e);dispose()}});
 const resize=new ResizeObserver(schedule);resize.observe(host);
 // Closing the lobby/menu or re-rendering another tab releases the second GPU context.
 const observer=new MutationObserver(()=>{if(!host.isConnected||host.closest('[aria-hidden=true]')||host.closest('[hidden]'))dispose()});observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','aria-hidden']});
 function dispose(){if(disposed)return;disposed=true;revision++;loader?.abort();clearTimeout(changeTimer);if(frame)cancelAnimationFrame(frame);observer?.disconnect();resize?.disconnect();canvas.remove();setTimeout(()=>{try{releaseModel();environment?.dispose();disposeTree(studio);renderer.dispose();renderer.forceContextLoss?.()}catch{}},g.frontierMobile?0:800)}
 draw();return {show,update,view,zoom,dispose};
}
g.FrontierGaragePreview={create};
})(typeof window!=='undefined'?window:globalThis);
