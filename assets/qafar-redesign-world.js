/* Cinematic, bounded QAFAR world finish. The shared weather clock remains
   authoritative; no time-of-day is forced, no image replaces the actual map. */
(function(){
 const atmosphere=window.FrontierAtmosphere;
 const grades={
  sunset:{y:.135,sc:[1,.71,.39],si:1.86,hi:.61,hs:[.58,.68,.86],hg:[.46,.32,.20],
   top:[.055,.115,.235],hor:[.95,.51,.22],fc:[.95,.51,.22],cl:.61,cd:.13,
   fn:310,ff:2430,ex:.96,lamp:.38,L:.82},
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
 window.QafarRedesignWorld={step,bucket,skyPixels};
})();
