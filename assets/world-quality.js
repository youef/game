/* Adaptive rendering for desktop and touch devices. */

/* Startup loading experience: keep the world hidden until the first scene is ready. */
(function(){
  const tips=[
    'يتم تجهيز التضاريس والمباني والشخصيات.',
    'نصيحة: اختر الجودة التلقائية للحصول على توازن أفضل.',
    'يتم تحميل تفاصيل البيئة لأول مرة على هذا الجهاز.',
    'اترك اللعبة مفتوحة حتى يكتمل تجهيز العالم.'
  ];
  let timer=null,tipIndex=0,started=false,finished=false;
  function mount(){
    if(started||finished)return;started=true;
    const el=document.getElementById('load');if(!el)return;
    const style=document.createElement('style');
    style.textContent=`
      #load{position:fixed!important;inset:0!important;z-index:9999!important;display:flex!important;align-items:center!important;justify-content:center!important;box-sizing:border-box!important;padding:22px!important;background:radial-gradient(ellipse at 50% 35%,#30484a 0%,#17282b 55%,#0b1518 100%)!important;color:#fff!important;direction:rtl!important;text-align:center!important;font:14px system-ui,sans-serif!important;opacity:1;transition:opacity .45s ease}
      #load .gl-load-card{width:min(390px,100%);box-sizing:border-box;padding:28px 24px 22px;border:1px solid #ffffff24;border-radius:22px;background:linear-gradient(145deg,#1c3032ed,#101a1ded);box-shadow:0 24px 80px #0009;backdrop-filter:blur(18px)}
      #load .gl-load-logo{width:58px;height:58px;margin:0 auto 18px;display:grid;place-items:center;border-radius:18px;background:linear-gradient(145deg,#f7d58a,#c88c3c);color:#17211e;font-size:29px;box-shadow:0 8px 25px #d9a34c35}
      #load .gl-load-title{font-size:20px;font-weight:850}
      #load .gl-load-sub{margin-top:8px;color:#b4c2be;font-size:12px;line-height:1.8}
      #load .gl-load-track{height:7px;margin:23px 0 11px;border-radius:99px;background:#ffffff17;overflow:hidden}
      #load .gl-load-bar{height:100%;width:34%;border-radius:99px;background:linear-gradient(90deg,#bd8138,#f8dc9a);box-shadow:0 0 17px #e4b15b77;animation:glLoadMove 1.55s ease-in-out infinite}
      #load .gl-load-state{display:flex;justify-content:center;align-items:center;gap:9px;color:#e3e8e2;font-size:11px}
      #load .gl-load-spin{width:14px;height:14px;border:2px solid #ffffff35;border-top-color:#f3ca7b;border-radius:50%;animation:glLoadSpin .8s linear infinite}
      #load .gl-load-tip{margin-top:20px;padding-top:14px;border-top:1px solid #ffffff18;color:#9eaeaa;font-size:11px;line-height:1.8;min-height:38px}
      @keyframes glLoadSpin{to{transform:rotate(360deg)}}
      @keyframes glLoadMove{0%{transform:translateX(210%)}100%{transform:translateX(-310%)}}
      @media(prefers-reduced-motion:reduce){#load .gl-load-bar,#load .gl-load-spin{animation:none}}
    `;
    document.head.append(style);
    el.innerHTML='<div class="gl-load-card"><div class="gl-load-logo">✦</div><div class="gl-load-title">جارٍ تجهيز عالم مغامرة البر</div><div class="gl-load-sub">نحمّل العالم والمجسمات ونجهّز تجربة اللعب…</div><div class="gl-load-track"><div class="gl-load-bar"></div></div><div class="gl-load-state"><span class="gl-load-spin"></span><span>يرجى الانتظار، لا تغلق اللعبة</span></div><div class="gl-load-tip" id="glLoadTip"></div></div>';
    const tip=document.getElementById('glLoadTip');if(tip)tip.textContent=tips[0];
    timer=setInterval(()=>{tipIndex=(tipIndex+1)%tips.length;if(tip)tip.textContent=tips[tipIndex]},4200);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
  window.finishGameLoading=function(){
    finished=true;
    if(timer){clearInterval(timer);timer=null}
    const el=document.getElementById('load');if(!el)return;
    const sub=el.querySelector('.gl-load-sub');if(sub)sub.textContent='اكتمل تجهيز العالم، استمتع برحلتك!';
    const state=el.querySelector('.gl-load-state');if(state)state.textContent='العالم جاهز';
    const bar=el.querySelector('.gl-load-bar');if(bar){bar.style.animation='none';bar.style.transform='none';bar.style.width='100%'}
    setTimeout(()=>{el.style.opacity='0';setTimeout(()=>el.remove(),480)},420);
  };
})();

window.frontierMobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>1||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
window.createWorldQuality=function(renderer){
  const touch=window.frontierMobile;
  let mode='auto',ratio=0,average=0,samples=0,elapsed=0,previous=0,stable=0,lastRender=0,targetFPS=touch?30:60;
  try{mode=localStorage.getItem('world-quality')||'auto'}catch{}
  if(!['auto','low','high','ultra'].includes(mode))mode='auto';try{const savedFPS=localStorage.getItem('world-fps');if(savedFPS!==null)targetFPS=Number(savedFPS)===60?60:30}catch{}
  // Cap total render pixels even on high-DPI landscape phones.
  const ceiling=()=>{
    const ultra=mode==='ultra',high=mode==='high';
    const budget=touch?(ultra?2900000:high?2000000:1450000):(ultra?8300000:4800000);
    return Math.min(devicePixelRatio||1,ultra?(touch?3:2.25):touch?(high?2.5:2):1.75,
      Math.sqrt(budget/Math.max(1,innerWidth*innerHeight)));
  };
  function apply(n){ratio=Math.min(ceiling(),Math.max(touch?1:.7,n));if(Math.abs(renderer.getPixelRatio()-ratio)>.01)renderer.setPixelRatio(ratio)}
  function reset(){average=0;samples=0;elapsed=0;previous=0;stable=0}
  function setMode(m){
    if(!['auto','low','high','ultra'].includes(m))return;
    mode=m;try{localStorage.setItem('world-quality',m)}catch{}
    renderer.shadowMap.enabled=m==='ultra'||m==='high'||(!touch&&m!=='low');
    apply(m==='low'?(touch?1:.8):m==='ultra'||m==='high'?ceiling():Math.min(ceiling(),touch?1.8:1.35));reset();
    window.dispatchEvent(new CustomEvent('world-detail',{detail:m}));
  }
  function step(now){
    if(!previous){previous=now;return}
    const delta=now-previous;previous=now;
    if(mode!=='auto'||delta<=0||delta>150)return;
    average+=delta;samples++;elapsed+=delta;
    if(elapsed<2500)return;
    const ms=average/samples;
    if(ms>1250/targetFPS){apply(ratio-.1);stable=0}
    else if(ms<1060/targetFPS){if(++stable>=3){apply(ratio+.05);stable=0}}
    else stable=0;
    average=0;samples=0;elapsed=0;
  }
  function shouldRender(now){
    if(document.hidden||window.frontierPlaying===false){lastRender=0;reset();return false}
    if(lastRender&&now-lastRender<1000/targetFPS-1)return false;
    lastRender=now;return true;
  }
  window.addEventListener('resize',()=>apply(mode==='ultra'||mode==='high'?ceiling():ratio));
  setMode(mode);
  function setTargetFPS(value){targetFPS=Number(value)===60?60:30;try{localStorage.setItem('world-fps',String(targetFPS))}catch{}lastRender=0}return {step,setMode,shouldRender,getMode:()=>mode,setTargetFPS,getTargetFPS:()=>targetFPS};
};
