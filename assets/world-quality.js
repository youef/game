// Rendering profiles. The lobby owns the startup progress display.
window.frontierMobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>1||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
window.createWorldQuality=function(renderer){
  const touch=window.frontierMobile;
  let lost=false,recovering=false,stalls=0,lastStall=0;
  let mode='auto',ratio=0,average=0,samples=0,elapsed=0,previous=0,stable=0,lastRender=0,targetFPS=touch?30:60;
  try{mode=localStorage.getItem('world-quality')||'auto'}catch{}
  if(new URLSearchParams(location.search).get('graphics')==='low')mode='low';
  if(!['auto','low','high','ultra'].includes(mode))mode='auto';try{const savedFPS=localStorage.getItem('world-fps');if(savedFPS!==null)targetFPS=Number(savedFPS)===60?60:30}catch{}
  // Cap total render pixels even on high-DPI landscape phones.
  const ceiling=()=>{
    const ultra=mode==='ultra',high=mode==='high';
    const budget=recovering?950000:touch?(ultra?2900000:high?2000000:1450000):(ultra?8300000:4800000);
    return Math.min(devicePixelRatio||1,ultra?(touch?3:2.25):touch?(high?2.5:2):1.75,
      Math.sqrt(budget/Math.max(1,innerWidth*innerHeight)));
  };
  function apply(n){ratio=Math.min(ceiling(),Math.max(touch?1:.7,n));if(Math.abs(renderer.getPixelRatio()-ratio)>.01)renderer.setPixelRatio(ratio)}
  function reset(){average=0;samples=0;elapsed=0;previous=0;stable=0}
  function setMode(m){
    if(!['auto','low','high','ultra'].includes(m))return;
    recovering=false;
    mode=m;try{localStorage.setItem('world-quality',m)}catch{}
    if(m!=='low'&&new URLSearchParams(location.search).get('graphics')==='low'){
      try{const next=new URL(location.href);next.searchParams.delete('graphics');history.replaceState(history.state,'',next.href)}catch{}
    }
    renderer.shadowMap.enabled=m==='ultra'||m==='high'||(!touch&&m!=='low');
    apply(m==='low'?(touch?1:.8):m==='ultra'||m==='high'?ceiling():Math.min(ceiling(),touch?1.8:1.35));reset();
    window.dispatchEvent(new CustomEvent('world-detail',{detail:m}));
  }
  // Three rebuilds its GPU caches on restore. Reduce the next allocation
  // before drawing the scene again, without replacing the saved preference.
  const canvas=renderer.domElement;
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    lost=true;
    reset();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    recovering=true;
    renderer.shadowMap.enabled=false;
    apply(touch?1:.8);
    window.dispatchEvent(new CustomEvent('world-detail',{detail:'low'}));
    reset();lastRender=0;lost=false;
  });
  function step(now){
    if(!previous){previous=now;return}
    const delta=now-previous;previous=now;
    if(mode!=='auto'||recovering||delta<=0)return;
    if(delta>150){
      if(touch&&delta<2000){
        stalls=now-lastStall<5000?stalls+1:1;
        lastStall=now;
        if(stalls>=3){apply(ratio-.35);reset();stalls=0}
      }
      return;
    }
    average+=delta;samples++;elapsed+=delta;
    if(elapsed<2500)return;
    const ms=average/samples;
    if(ms>1250/targetFPS){apply(ratio-.1);stable=0}
    else if(ms<1060/targetFPS){if(++stable>=3){apply(ratio+.05);stable=0}}
    else stable=0;
    average=0;samples=0;elapsed=0;
  }
  function shouldRender(now){
    if(lost||document.hidden||window.frontierPlaying===false){lastRender=0;reset();return false}
    if(lastRender&&now-lastRender<1000/targetFPS-1)return false;
    lastRender=now;return true;
  }
  window.addEventListener('resize',()=>apply(mode==='ultra'||mode==='high'?ceiling():ratio));
  setMode(mode);
  function setTargetFPS(value){targetFPS=Number(value)===60?60:30;try{localStorage.setItem('world-fps',String(targetFPS))}catch{}lastRender=0}return {step,setMode,shouldRender,getMode:()=>mode,setTargetFPS,getTargetFPS:()=>targetFPS};
};
