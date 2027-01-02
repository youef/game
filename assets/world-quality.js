// Rendering profiles and measured, reversible automatic detail. No world state changes.
window.frontierMobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>1||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
// Only the same-origin containing game shell may suspend a live iframe.
window.frontierIntroPlaying=false;
window.addEventListener('message',event=>{
 if(window.parent===window||event.source!==window.parent||event.origin!==location.origin||event.data?.type!=='qafar:intro-state'||typeof event.data.active!=='boolean')return;
 const active=event.data.active;
 if(window.frontierIntroPlaying===active)return;
 window.frontierIntroPlaying=active;
 window.dispatchEvent(new CustomEvent('frontier-intro-state',{detail:active}));
});
window.createWorldQuality=function(renderer){
  const touch=window.frontierMobile,allowed=['auto','low','medium','high','ultra'];
  let lost=false,recovering=false,stalls=0,lastStall=-Infinity;
  let mode=null,effective='auto',ratio=0,previous=null,nextRender=null,targetFPS=touch?30:60;
  let sum=0,samples=0,slow=0,elapsed=0,bad=0,good=0,lastTier=-Infinity;
  let measuredFPS=null,measuredSlow=null,lastPixelChange=-Infinity,autoHeadroom=false;
  let initial='auto';
  try{initial=localStorage.getItem('world-quality')||'auto'}catch{}
  if(new URLSearchParams(location.search).get('graphics')==='low')initial='low';
  if(!allowed.includes(initial))initial='auto';
  try{const savedFPS=localStorage.getItem('world-fps');if(savedFPS!==null)targetFPS=Number(savedFPS)===60?60:30}catch{}
  // Cap total render pixels even on a high-DPI landscape phone.
  const ceiling=()=>{
    const ultra=effective==='ultra',high=effective==='high',low=effective==='low';
    const boost=mode==='auto'&&effective==='auto'&&autoHeadroom;
    const budget=recovering?950000:touch?(low?980000:ultra?2900000:high?2000000:boost?(targetFPS===60?1800000:2050000):1450000):(low?1800000:ultra?8300000:4800000);
    return Math.min(devicePixelRatio||1,ultra?(touch?3:2.25):touch?(high?2.5:boost?2.3:2):1.75,
      Math.sqrt(budget/Math.max(1,innerWidth*innerHeight)));
  };
  const floor=()=>mode==='auto'?(touch?.85:.7):(touch?1:.7);
  function apply(n){ratio=Math.min(ceiling(),Math.max(floor(),n));if(Math.abs(renderer.getPixelRatio()-ratio)>.01)renderer.setPixelRatio(ratio)}
  function clearWindow(){sum=samples=slow=elapsed=0}
  function reset(){clearWindow();previous=null;bad=good=0;stalls=0;lastStall=-Infinity;lastPixelChange=-Infinity}
  function setDetail(m,now,force=false){
    const changed=effective!==m;effective=m;
    renderer.shadowMap.enabled=m==='ultra'||m==='high'||(!touch&&m!=='low');
    if(changed||force){lastTier=now;window.dispatchEvent(new CustomEvent('world-detail',{detail:m}))}
  }
  function setMode(m){
    if(!allowed.includes(m))return;
    if(m===mode&&!recovering)return;
    recovering=false;mode=m;autoHeadroom=false;
    try{localStorage.setItem('world-quality',m)}catch{}
    if(m!=='low'&&new URLSearchParams(location.search).get('graphics')==='low'){
      try{const next=new URL(location.href);next.searchParams.delete('graphics');history.replaceState(history.state,'',next.href)}catch{}
    }
    setDetail(m,-Infinity,true);
    apply(m==='low'?(touch?1:.8):m==='ultra'||m==='high'?ceiling():Math.min(ceiling(),touch?1.8:1.35));
    reset();nextRender=null;measuredFPS=measuredSlow=null;
  }
  // Three rebuilds its GPU caches on restore. Restore conservatively without
  // rewriting the saved preference; manually reselect quality to leave recovery.
  const canvas=renderer.domElement;
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();lost=true;reset();nextRender=null;measuredFPS=measuredSlow=null;
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    recovering=true;autoHeadroom=false;setDetail('low',-Infinity,true);apply(touch?.9:.8);
    reset();nextRender=null;lost=false;
  });
  function downgrade(now){
    if(effective!=='low'&&now-lastTier>=15000){
      autoHeadroom=false;setDetail('low',now);apply(Math.min(ratio,touch?1:.9));bad=good=0;return true;
    }return false;
  }
  function step(now){
    if(previous===null){previous=now;return}
    const delta=now-previous;previous=now;
    if(!Number.isFinite(delta)||delta<=0||delta>10000){reset();return}
    if(delta>150){
      // A short run of long frames indicates load pressure; a sleep gap does not.
      if(mode==='auto'&&!recovering){
        stalls=now-lastStall<5000?stalls+1:1;lastStall=now;
        if(stalls>=2&&now-lastPixelChange>=1800){autoHeadroom=false;apply(ratio-.25);lastPixelChange=now;stalls=0} // First reduce fill cost; avoid recompiling shaders during camera changes.
      }
    }
    sum+=delta;samples++;elapsed+=delta;
    if(delta>1.5*1000/targetFPS)slow++;
    if(elapsed<(touch?1800:2500))return;
    const ms=sum/samples,slowShare=slow/samples;
    measuredFPS=Math.round(1000/ms);measuredSlow=Math.round(slowShare*100);
    if(mode==='auto'&&!recovering){
      const overloaded=ms>1220/targetFPS||slowShare>.24;
      const smooth=ms<1080/targetFPS&&slowShare<.10;
      if(overloaded){
        bad++;good=0;if(now-lastPixelChange>=1800){autoHeadroom=false;apply(ratio-.12);lastPixelChange=now}
        // Lower the expensive visual tier only when render resolution cannot
        // materially help, or when sustained overload lasts several windows.
        if(bad>=3&&(ratio<=floor()+.025||bad>=4))downgrade(now);
      }else if(smooth){
        good++;bad=0;
        if(effective==='low'){
          // Hysteresis: at least four healthy windows AND a 15-second cooldown.
          if(good>=4&&now-lastTier>=15000){setDetail('auto',now);apply(Math.min(ratio,touch?1.25:1.15));good=0}
        }else if(good>=3&&now-lastPixelChange>=1800){
          // First increase only pixel resolution. After repeated stable
          // windows, a capable phone may use more of its native pixels
          // without switching costly shaders, shadows or geometry.
          if(touch&&effective==='auto'&&ratio>=ceiling()-.04&&good>=6)autoHeadroom=true;
          if(ratio<ceiling()-.015){apply(ratio+.06);lastPixelChange=now;good=0}
          else if(good>=6)good=0;
        }
      }else bad=good=0;
    }
    clearWindow();
  }
  function shouldRender(now){
    if(lost||document.hidden||window.frontierIntroPlaying||window.frontierPlaying===false){nextRender=null;reset();return false}
    // Keep a phase-aligned deadline, instead of rounding every cap to the next
    // refresh. This avoids 45fps on 90Hz screens when the selected cap is 60.
    const period=1000/targetFPS;
    if(nextRender===null||now>nextRender+period*4||now<nextRender-period*3){nextRender=now+period;return true}
    if(now<nextRender-1)return false;
    nextRender+=period;
    if(nextRender<=now-1)nextRender+=Math.ceil((now-nextRender+1)/period)*period;
    return true;
  }
  window.addEventListener('resize',()=>{apply(effective==='ultra'||effective==='high'?ceiling():ratio);reset();nextRender=null});
  setMode(initial);
  function setTargetFPS(value){
    const n=Number(value)===60?60:30;if(n===targetFPS)return;
    targetFPS=n;autoHeadroom=false;apply(Math.min(ratio,ceiling()));try{localStorage.setItem('world-fps',String(n))}catch{}
    reset();nextRender=null;measuredFPS=measuredSlow=null;
  }
  return {step,setMode,shouldRender,getMode:()=>mode,getEffectiveMode:()=>effective,setTargetFPS,getTargetFPS:()=>targetFPS,
    getStats:()=>({mode,effective,targetFPS,fps:measuredFPS,slowPercent:measuredSlow,ratio:Math.round(ratio*100)/100,autoHeadroom,recovering,lost})};
};
