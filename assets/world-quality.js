/* Adaptive rendering for desktop and touch devices. */
window.createWorldQuality=function(renderer){
  const touch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>1;
  let mode='auto',ratio=0,average=0,samples=0,elapsed=0,previous=0,stable=0,lastRender=0;
  try{mode=localStorage.getItem('world-quality')||'auto'}catch{}
  if(!['auto','low','high'].includes(mode))mode='auto';
  const ceiling=()=>Math.min(devicePixelRatio||1,touch?1.5:2);
  function apply(n){ratio=Math.max(.7,Math.min(ceiling(),n));renderer.setPixelRatio(ratio)}
  function reset(){average=0;samples=0;elapsed=0;previous=0;stable=0}
  function setMode(m){
    if(!['auto','low','high'].includes(m))return;
    mode=m;try{localStorage.setItem('world-quality',m)}catch{}
    renderer.shadowMap.enabled=m==='high'||(!touch&&m!=='low');
    apply(m==='low'?.85:m==='high'?ceiling():Math.min(ceiling(),touch?1.1:1.5));reset();
  }
  function step(now){
    if(!previous){previous=now;return}
    const delta=now-previous;previous=now;
    if(mode!=='auto'||delta<=0||delta>150)return;
    average+=delta;samples++;elapsed+=delta;
    if(elapsed<2500)return;
    const ms=average/samples;
    if(ms>39){apply(ratio-.15);stable=0}
    else if(ms<23){if(++stable>=3){apply(ratio+.1);stable=0}}
    else stable=0;
    average=0;samples=0;elapsed=0;
  }
  function shouldRender(now){
    if(touch&&mode!=='high'&&lastRender&&now-lastRender<32.5)return false;
    lastRender=now;return true;
  }
  setMode(mode);
  return {step,setMode,shouldRender,getMode:()=>mode};
};
