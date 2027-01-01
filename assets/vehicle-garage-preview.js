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
 let url=packed[id]?'./assets/packed/'+packed[id]:paths[id]||'./assets/models-mobile/'+id+'.glb';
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
  scene=new T.Scene();scene.background=new T.Color(0x111f2b);camera=new T.PerspectiveCamera(36,1,.08,100);
  studio=new T.Group();scene.add(studio);
  const mat=(c,metalness=.1,roughness=.6)=>new T.MeshStandardMaterial({color:c,metalness,roughness});
  const dark=mat(0x111a24,.24,.64),steel=mat(0x17242f,.5,.55),floor=mat(0x17212b,.13,.69),gold=new T.MeshBasicMaterial({color:0xe5b865}),light=new T.MeshBasicMaterial({color:0xe5f2ff}),black=mat(0x0b1118,.15,.7);
  const mesh=(geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);studio.add(o);return o};
  const plane=mesh(new T.PlaneGeometry(32,32),floor,0,-.13,0);plane.rotation.x=-Math.PI/2;
  mesh(new T.CylinderGeometry(4.6,4.7,.13,56),dark,0,-.065,0);
  mesh(new T.CylinderGeometry(4.54,4.54,.026,56),steel,0,.001,0);
  const ring=mesh(new T.RingGeometry(4.34,4.40,64),gold,0,.018,0);ring.rotation.x=-Math.PI/2;
  const grid=new T.GridHelper(26,26,0x3a4c59,0x293641);grid.position.y=-.118;grid.material.transparent=true;grid.material.opacity=.35;studio.add(grid);
  // Four-sided garage set well beyond the camera orbit, so no wall occludes the model.
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2,wall=new T.Group();wall.rotation.y=a;studio.add(wall);const box=(w,h,d,m,x,y,z)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);wall.add(o)};
   box(27,5.8,.18,dark,0,2.8,-12);
   box(26,.19,.24,gold,0,1,-11.86);
   box(26,.55,.32,steel,0,.16,-11.82);
   for(let j=-2;j<=2;j++){box(.15,5.5,.25,steel,j*5.1,2.7,-11.75);box(3.9,.10,.32,light,j*5.1,4.65,-11.68);box(3.7,2.65,.12,black,j*5.1+2.55,2.9,-11.76)}
  }
  for(const x of [-4.6,-2.3,0,2.3,4.6])mesh(new T.BoxGeometry(.3,.09,6.5),light,x,5.8,0);
  const sc=document.createElement('canvas');sc.width=sc.height=256;const ctx=sc.getContext('2d'),grad=ctx.createRadialGradient(128,128,15,128,128,128);grad.addColorStop(0,'rgba(0,0,0,.7)');grad.addColorStop(.65,'rgba(0,0,0,.37)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);
  shadow=mesh(new T.PlaneGeometry(6,6),new T.MeshBasicMaterial({map:new T.CanvasTexture(sc),transparent:true,depthWrite:false}),0,.025,0);shadow.rotation.x=-Math.PI/2;
  // Procedural studio softbox panorama gives real physical-material reflections.
  const pan=document.createElement('canvas');pan.width=1024;pan.height=512;const pc=pan.getContext('2d'),bg=pc.createLinearGradient(0,0,0,512);bg.addColorStop(0,'#52687a');bg.addColorStop(.48,'#364a5e');bg.addColorStop(.7,'#181f29');bg.addColorStop(1,'#344754');pc.fillStyle=bg;pc.fillRect(0,0,1024,512);
  for(let x=34;x<1024;x+=256){pc.fillStyle='#e8f6ff';pc.fillRect(x,78,145,86);pc.fillStyle='#fef2d5';pc.fillRect(x+15,196,100,25)}pc.fillStyle='#cedde9';pc.fillRect(0,8,1024,31);
  const eq=new T.CanvasTexture(pan);eq.mapping=T.EquirectangularReflectionMapping;eq.encoding=T.sRGBEncoding;
  const pmrem=new T.PMREMGenerator(renderer);environment=pmrem.fromEquirectangular(eq);scene.environment=environment.texture;eq.dispose();pmrem.dispose();
  const key=new T.DirectionalLight(0xfff2dd,1.25),fill=new T.DirectionalLight(0xcce8ff,.65),rim=new T.DirectionalLight(0xffffff,.85);
  key.position.set(4,7,5);fill.position.set(-4,4,1);rim.position.set(-1,5,-6);scene.add(key,fill,rim,new T.HemisphereLight(0xf0f8ff,0x44556d,.75));
 }catch(e){renderer?.dispose?.();renderer?.forceContextLoss?.();notify('fallback',e);return {show(){notify('fallback')},update(){},view(){},zoom(){},dispose(){}}}
 function draw(){frame=0;if(disposed||!host.isConnected)return;const width=Math.max(160,host.clientWidth),height=Math.max(120,host.clientHeight);if(width!==lastWidth||height!==lastHeight){lastWidth=width;lastHeight=height;const scale=Math.min(1,Math.sqrt((g.frontierMobile?180000:230000)/(width*height)));renderer.setSize(Math.round(width*scale),Math.round(height*scale),false)}camera.aspect=width/height;camera.updateProjectionMatrix();const d=baseDistance*distance*Math.max(1,1.2/camera.aspect);camera.position.set(target.x+Math.sin(angle)*Math.cos(elevation)*d,target.y+Math.sin(elevation)*d,target.z+Math.cos(angle)*Math.cos(elevation)*d);camera.lookAt(target);renderer.render(scene,camera)}
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(draw)}
 function releaseModel(){if(!root)return;G.apply(T,root,modelId,{});scene.remove(root);disposeTree(root,shared);root=null}
 async function show(id,p,prototype){
  if(disposed)return;const ticket=++revision;loader?.abort();loader=new AbortController();const request=loader;clearTimeout(changeTimer);releaseModel();modelId=id;profile=p;notify('loading',id);canvas.hidden=true;
  let next=null,borrowed=!!prototype;
  try{next=prototype?prototype.clone(true):await load(T,id,request.signal);
   if(disposed||revision!==ticket||request.signal.aborted){disposeTree(next,borrowed);return}
   shared=borrowed;root=next;root.position.set(0,.04,0);scene.add(root);
   root.traverse(o=>{if(o.isMesh)o.frustumCulled=true});
   const box=new T.Box3().setFromObject(root),s=box.getSize(new T.Vector3());target.set(0,Math.max(.32,s.y*.48),0);baseDistance=Math.max(2.25,Math.max(s.x,s.z)*1.18,s.y*2.42);distance=1;shadow.scale.set(Math.max(.42,s.x/3.1),Math.max(.42,s.z/4.8),1);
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
