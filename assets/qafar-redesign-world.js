/* Cinematic, bounded QAFAR world finish. The shared weather clock remains
   authoritative; no time-of-day is forced, no image replaces the actual map. */
(function(){
 const atmosphere=window.FrontierAtmosphere;
 const grades={
  sunset:{y:.115,sc:[1,.56,.24],si:2.05,hi:.68,hs:[.39,.55,.82],hg:[.35,.24,.15],
   top:[.018,.048,.125],hor:[.95,.35,.085],fc:[.90,.34,.115],cl:.67,cd:.20,
   fn:240,ff:2200,ex:.90,lamp:.54,L:.77},
  dawn:{y:.155,sc:[1,.78,.51],si:1.43,hi:.75,hs:[.57,.70,.9],hg:[.44,.34,.24],
   top:[.075,.18,.34],hor:[.87,.55,.30],fc:[.87,.55,.30],cl:.41,cd:.10,
   fn:180,ff:1700,ex:1.02,L:.86}
 };
 if(atmosphere?.grade){const baseline=atmosphere.grade.bind(atmosphere);atmosphere.grade=id=>grades[id]?{...baseline(id),...grades[id]}:baseline(id)}
 const palettes={
  // Low-radiance linear colors. Direct lighting stays authoritative, while
  // metal and wet asphalt receive a soft sky reflection in the premium tiers.
  clear:{zen:[.12,.23,.39],horizon:[.43,.47,.47],ground:[.06,.047,.032],sun:[.78,.69,.53],az:-1.07},
  sunset:{zen:[.095,.15,.25],horizon:[.54,.29,.12],ground:[.051,.034,.021],sun:[.98,.61,.27],az:-1.07},
  dawn:{zen:[.11,.20,.34],horizon:[.50,.32,.17],ground:[.055,.039,.025],sun:[.88,.65,.38],az:2.07},
  overcast:{zen:[.17,.22,.28],horizon:[.29,.32,.34],ground:[.045,.043,.04],sun:[.40,.43,.44],az:-1.07},
  night:{zen:[.007,.012,.035],horizon:[.026,.044,.077],ground:[.006,.008,.014],sun:[.13,.19,.32],az:-1.07}
 };
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 // Existing facade batches retain every proxy/instance and physics bound.
 // One shared low-resolution masonry texture, no additional meshes, draw
 // calls, shadows or external downloads. Subtle seams are visible close-up.
 function cityFinish(T,facades,glass,trim,pave){
  if(!T?.DataTexture||!facades?.length)return;
  const w=128,data=new Uint8Array(w*w*4);let seed=4819;
  for(let y=0;y<w;y++)for(let x=0;x<w;x++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const seam=(y%32===0||((x+(y>>5)*16)%64===0))?.77:1;
   const damp=.92+((seed>>>24)/255)*.08;
   const i=(y*w+x)*4,v=Math.round(255*damp*seam);
   data[i]=v;data[i+1]=v;data[i+2]=Math.min(255,v+3);data[i+3]=255;
  }
  const texture=new T.DataTexture(data,w,w,T.RGBAFormat,T.UnsignedByteType);
  texture.encoding=T.sRGBEncoding;texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  const hues=[0xb7ae99,0xc7b28b,0x798997,0xaeaa99,0x687a82];
  facades.forEach((m,i)=>{if(!m.map){m.map=texture;m.color.setHex(hues[i%hues.length]);m.roughness=.77;m.metalness=.06;m.needsUpdate=true}});
  if(glass){glass.color.setHex(0x465e6d);glass.roughness=.22;glass.metalness=.46;glass.emissive.setHex(0x132b39);glass.emissiveIntensity=.24}
  if(trim){trim.color.setHex(0x59666d);trim.roughness=.44}
  if(pave){pave.color.setHex(0x9a9587);pave.roughness=.87}
 }

 function bucket(state){
  const id=(state?.blend??1)<.54?state.previous:state?.current;
  if(id==='sunset'||id==='dawn')return id;
  if(/^night/.test(id||''))return 'night';
  return id==='clear'?'clear':'overcast';
 }
 function skyPixels(id,w=128,h=64){
  const p=palettes[id]||palettes.overcast,data=new Uint8Array(w*h*4);
  const sy=id==='night'?.55:id==='clear'?.75:id==='sunset'?.135:id==='dawn'?.155:.48;
  const hz=Math.sqrt(1-sy*sy),sx=Math.sin(p.az)*hz,sz=Math.cos(p.az)*hz;
  for(let y=0;y<h;y++){
   const elev=(y/(h-1)-.5)*Math.PI,dy=Math.sin(elev),horizontal=Math.cos(elev);
   const t=dy>0?Math.pow(dy,.48):Math.pow(-dy,.28);
   const edge=dy>=0?p.zen:p.ground;
   for(let x=0;x<w;x++){
    const az=(x/(w-1)-.5)*Math.PI*2,dx=Math.sin(az)*horizontal,dz=Math.cos(az)*horizontal;
    const dot=Math.max(0,dx*sx+dy*sy+dz*sz),glow=dy>-.035?Math.pow(dot,72)*.52+Math.pow(dot,11)*.08:0;
    const i=(y*w+x)*4;
    for(let k=0;k<3;k++)data[i+k]=Math.round(255*clamp(p.horizon[k]*(1-t)+edge[k]*t+p.sun[k]*glow));
    data[i+3]=255;
   }
  }
  return data;
 }
 let currentScene=null,currentRenderer=null,owner=null,scheduled=false,desired=null,disabled=false,shadowSetup=false,epoch=0;
 const cached=new Map();
 function clear(scene){
  if(owner&&scene?.environment===owner.texture)scene.environment=null;
  owner=null;desired=null;scheduled=false;++epoch;
  for(const target of cached.values())target?.dispose();cached.clear();
 }
 function request(){
  if(scheduled||!desired||disabled||!currentRenderer||!currentScene)return;
  if(cached.has(desired)){const target=cached.get(desired);if(target&&(!currentScene.environment||currentScene.environment===owner?.texture)){currentScene.environment=target.texture;owner=target}return}
  const token=epoch;scheduled=true;
  const build=deadline=>{
   if(token!==epoch)return;scheduled=false;
   if(!desired||disabled||currentRenderer.getContext?.().isContextLost?.()||document.hidden)return;
   if(deadline&&!deadline.didTimeout&&deadline.timeRemaining()<7){request();return}
   const key=desired;
   if(cached.has(key)){request();return}
   let src=null,gen=null,target=null;
   try{
    const T=window.THREE;if(!T?.PMREMGenerator||!T?.DataTexture){disabled=true;return}
    src=new T.DataTexture(skyPixels(key),128,64,T.RGBAFormat,T.UnsignedByteType);
    src.mapping=T.EquirectangularReflectionMapping;src.encoding=T.LinearEncoding;src.needsUpdate=true;
    gen=new T.PMREMGenerator(currentRenderer);target=gen.fromEquirectangular(src);
    cached.set(key,target);
    if(desired===key&&(!currentScene.environment||currentScene.environment===owner?.texture)){currentScene.environment=target.texture;owner=target}
   }catch(error){
    target?.dispose();disabled=true;
    console.warn('QAFAR optional sky reflection skipped',error);
   }finally{gen?.dispose();src?.dispose()}
  };
  if(typeof requestIdleCallback==='function')requestIdleCallback(build,{timeout:2100});
  else setTimeout(()=>build(null),350);
 }
 function step(renderer,scene,sun,road,cityRoad,weather,state,quality){
  if(!renderer||!scene||!weather)return;
  if(currentScene!==scene||currentRenderer!==renderer){
   clear(currentScene);currentScene=scene;currentRenderer=renderer;disabled=false;shadowSetup=false;
   renderer.domElement?.addEventListener('webglcontextlost',()=>{clear(scene);disabled=true});
   renderer.domElement?.addEventListener('webglcontextrestored',()=>{disabled=false;shadowSetup=false});
  }
  if(sun?.shadow&&!shadowSetup){
   // Maintain the existing shadow camera/map size and draw calls. Reduce
   // floating contact edges without switching render techniques.
   sun.shadow.normalBias=.044;sun.shadow.bias=-.00043;sun.shadow.radius=2;
   shadowSetup=true;
  }
  // Dry asphalt remains matte. The established rain layer alone brings up
  // the brighter real directional / environmental specular response.
  const wet=clamp(Number(weather.wet)||0),rough=.85-.50*wet;
  if(road)road.roughness=rough;
  if(cityRoad)cityRoad.roughness=rough;
  const mode=quality?.getEffectiveMode?.()||'auto',pref=quality?.getMode?.()||'auto';
  // Keep low/auto phone profiles shader-light. Optional prefiltered sky
  // reflections only on desktop normal or deliberately chosen premium mobile.
  const stats=quality?.getStats?.();
  const desktopAuto=!window.frontierMobile&&pref==='auto'&&(!!owner||stats?.fps>=(stats?.targetFPS||60)*.88&&stats?.slowPercent<=12);
  const enabled=mode!=='low'&&(pref==='high'||pref==='ultra'||desktopAuto||!window.frontierMobile&&pref==='medium');
  if(!enabled||disabled){
   desired=null;
   if(owner&&scene.environment===owner.texture)scene.environment=null;
   owner=null;return;
  }
  if(scene.environment&&scene.environment!==owner?.texture)return;
  const next=bucket(state);if(!next)return;
  if(next!==desired)desired=next;
  if(!owner||cached.get(next)!==owner)request();
 }
 window.QafarRedesignWorld={step,bucket,skyPixels,cityFinish};
})();
