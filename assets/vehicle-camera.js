/* QAFAR local vehicle optics. Only real modeled cabins are exposed as cockpit views. */
(function(global){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const CABINS={'qafar-truck':[.45,1.50,.385],nissan:[.45,1.33,.03],corolla:[.40,1.27,-.12],'gulf-pickup':[.37,1.49,-.10],'gulf-suv':[.37,1.45,-.10]};
const labels={follow:['كاميرا خارجية','Follow camera'],cockpit:['كاميرا داخلية','Cockpit camera'],hood:['كاميرا الكبوت','Hood camera']};
const icons={follow:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M8 6l2-3h4l2 3"/><circle cx="12" cy="12.5" r="3"/>',cockpit:'<circle cx="12" cy="12" r="9"/><path d="M3 10h18M12 13v8M7 11l5 4 5-4"/>',hood:'<path d="M3 16V9l4-4h10l4 4v7M3 13h18M6 16v3M18 16v3M7 9h10"/>'};
function create(T,{camera,renderer,player,bones,button,translate=(a)=>a}){
 let current=null,mode='follow',yaw=0,pitch=.26,zoom=6.8,innerZoom=1,mask=[],glass=[],headPlane=new T.Plane(),savedClip,baseLens=null,uiKey='',headBone=null;
 const p=new T.Vector3(),dir=new T.Vector3(),up=new T.Vector3(),q=new T.Quaternion(),headPoint=new T.Vector3(),world=new T.Vector3();
 const label=()=>translate(...labels[mode]);
 const limited=()=>!!current&&!CABINS[current.modelId]&&!current.wheels;
 function buttonUI(show){if(!button)return;const key=String(show)+mode+String(current?.modelId)+translate('ع','E');if(key===uiKey)return;uiKey=key;button.hidden=!show;button.title=mode==='hood'&&limited()?translate('منظر الكبوت لأن المجسم لا يحتوي على مقصورة','Hood view: this model has no cabin'):label();button.setAttribute('aria-label',button.title+' · '+translate('تبديل الكاميرا','Cycle camera'));button.setAttribute('aria-pressed',String(mode!=='follow'));button.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[mode]+'</svg>'}
 function restoreMask(){headBone=null;for(const x of mask){if(x.o.material===x.assigned)x.o.material=x.original;x.c.forEach(m=>m.dispose())}mask=[];if(savedClip!==undefined){renderer.localClippingEnabled=savedClip;savedClip=undefined}}
 function restoreGlass(){for(const x of glass){if(x.g){if(x.o.geometry===x.g)x.o.geometry=x.original;x.g.dispose()}else{if(x.o.material===x.assigned)x.o.material=x.original;x.c.forEach(m=>m.dispose())}}glass=[]}
 function restoreLens(){if(!baseLens)return;camera.near=baseLens.near;camera.fov=baseLens.fov;camera.updateProjectionMatrix();baseLens=null}
 function restore(){restoreMask();restoreGlass();restoreLens()}
 function materials(o,fn,target){const original=o.material,originals=Array.isArray(original)?original:[original],c=[];const next=originals.map(m=>{const copy=fn(m,o);if(copy!==m)c.push(copy);return copy});if(!c.length)return;const assigned=Array.isArray(original)?next:next[0];o.material=assigned;target.push({o,original,assigned,c})}
 function cloneMat(m){const n=m.clone();n.onBeforeCompile=m.onBeforeCompile;n.customProgramCacheKey=m.customProgramCacheKey;return n}
 function maskHead(){const b=bones();if(!b?.Head)return;if(headBone&&headBone!==b.Head)restoreMask();if(savedClip===undefined){headBone=b.Head;savedClip=renderer.localClippingEnabled;renderer.localClippingEnabled=true;player.traverse(o=>{if(!o.isMesh||!o.material)return;materials(o,m=>{const n=cloneMat(m);n.clippingPlanes=[...(m.clippingPlanes||[]),headPlane];n.clipIntersection=false;n.clipShadows=false;n.needsUpdate=true;return n},mask)})}
  b.Head.getWorldPosition(headPoint);current.g.getWorldQuaternion(q);up.set(0,-1,0).applyQuaternion(q);headPlane.setFromNormalAndCoplanarPoint(up,headPoint);
 }
 function clearWindows(){if(glass.length||!current)return;current.g.traverse(o=>{if(!o.isMesh||!o.material)return;
  // Datsun original atlas: verified connected windshield and side-window islands, not body panels.
  if(current.modelId==='nissan'&&o.name==='Car_Body_Ddsen_0'&&o.geometry.index&&o.geometry.index.count>=27339){
   const original=o.geometry,indices=original.index.array,uv=original.attributes.uv;let valid=!!uv;
   const check=indices[8753*3];if(valid)valid=uv.getX(check)>.70&&uv.getX(check)<1&&uv.getY(check)>.38&&uv.getY(check)<.53;
   if(valid){const retained=[];for(let i=0;i<indices.length;i+=3){const face=i/3;if(face>=8719&&face<=8871||face>=9042&&face<=9112)continue;retained.push(indices[i],indices[i+1],indices[i+2])}const g=original.clone();g.setIndex(retained);o.geometry=g;glass.push({o,original,g});}
  }else materials(o,m=>{if(!/^(glass|d_glass|windshield|other_glasses_than_windshield|window glass)$/i.test(m.name||'')&&!/^glass_(windshield|side|rear)/i.test(o.name))return m;const n=cloneMat(m);n.transparent=true;n.opacity=Math.min(.22,m.opacity??1);n.depthWrite=false;n.needsUpdate=true;return n},glass)
 })}
 function enter(v,S){restore();current=v;mode='follow';yaw=0;pitch=.26;zoom=v?.wheels?5.1:7.2;innerZoom=1;if(S){S.dist=zoom;S.pitch=pitch;S.yaw=v.th+Math.PI}buttonUI(true)}
 function exit(){restore();current=null;mode='follow';buttonUI(false)}
 function accepts(){return !!current}
 function cycle(){if(!current)return;restore();mode=mode==='follow'?(CABINS[current.modelId]||current.wheels?'cockpit':'hood'):mode==='cockpit'&&!current.wheels?'hood':'follow';yaw=0;pitch=mode==='follow'?.26:.02;innerZoom=1;buttonUI(true);return mode}
 function drag(dx,dy,sensitivity=1,invert=false){const factor=.006*sensitivity;yaw=clamp(yaw-dx*factor,mode==='follow'?-Math.PI:mode==='cockpit'?-1.03:-.75,mode==='follow'?Math.PI:mode==='cockpit'?1.03:.75);pitch=clamp(pitch+(invert?-1:1)*dy*factor,mode==='follow'?-.12:-.50,mode==='follow'?.85:.48);}
 function adjust(delta){if(mode==='follow')zoom=clamp(zoom*Math.exp(delta),4.5,18);else innerZoom=clamp(innerZoom*Math.exp(delta),.87,1.24)}
 function sync(v,S,blocked){if(v!==current){if(v)enter(v,S);else exit()}buttonUI(!!v&&!blocked);if(blocked||!v){restore();return}if(mode==='follow'){S.yaw=v.th+Math.PI+yaw;S.pitch=pitch;S.dist=zoom}}
 function apply(v,blocked){if(blocked||!v||v!==current||mode==='follow'){restore();return false}
  if(!baseLens)baseLens={near:camera.near,fov:camera.fov};
  const fov=clamp(baseLens.fov*innerZoom,47,79);if(camera.near!==.045||Math.abs(camera.fov-fov)>.01){camera.near=.045;camera.fov=fov;camera.updateProjectionMatrix()}
  v.g.updateWorldMatrix(true,true);v.g.getWorldQuaternion(q);
  if(mode==='cockpit'){
   if(v.wheels){const b=bones();if(b?.Head){b.Head.getWorldPosition(p);p.y+=.13;p.add(dir.set(0,0,.10).applyQuaternion(q))}else p.set(0,1.65,0).applyMatrix4(v.g.matrixWorld);maskHead()}
   else{const eye=v.modelId==='qafar-truck'&&v.g.getObjectByName('EyePoint_Driver');if(eye)eye.getWorldPosition(p);else p.fromArray(CABINS[v.modelId]).applyMatrix4(v.g.matrixWorld);clearWindows();maskHead()}
  }else{
   // Real exterior hood camera, never an invented dashboard.
   restoreMask();restoreGlass();if(!v._vehicleOpticHood){
    // Dimensions cached from normalized source models where available, else conservative body-front placement.
    const preset=v.modelId==='qafar-truck'?[0,1.45,2.3]:CABINS[v.modelId]?[0,CABINS[v.modelId][1]+.08,1.48]:v.modelId==='gulf-hilux-vigo'||v.modelId==='hilux'?[0,1.40,1.51]:v.big?[0,1.88,2.0]:[0,1.42,1.52];v._vehicleOpticHood=preset;}p.fromArray(v._vehicleOpticHood).applyMatrix4(v.g.matrixWorld)
  }
  dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).applyQuaternion(q);
  camera.position.copy(p);camera.up.copy(up.set(0,1,0).applyQuaternion(q));camera.lookAt(world.copy(p).add(dir));camera.up.set(0,1,0);return true;
 }
 return {enter,exit,cycle,drag,adjust,sync,apply,accepts,label,limited,get mode(){return mode}};
}
global.FrontierVehicleCamera={create,CABINS};
})(window);
