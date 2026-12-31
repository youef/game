(function(){
 const sun='M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z';
 const moon='M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z';
 const cloud='M6 15a4 4 0 1 1 .5-8 6 6 0 0 1 11.5 1.5 3.3 3.3 0 1 1 .3 6.5Z';
 const wind='M2 8h11a3 3 0 1 0-3-3M3 12h16a2.4 2.4 0 1 0-2.4-2.4M5 16h9a3 3 0 1 1-3 3';
 const horizon='M2 17h20M5 21h14M7 17a5 5 0 0 1 10 0M2 12l1.6.6M22 12l-1.6.6M5 7l1.4 1.4M19 7l-1.4 1.4';
 const icons={
  clear:[sun,'#ffce65'],clouds:[cloud+'M8 19h9','#c4def1'],
  snow:['M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3 7l18 10M3 11l4-1.8L6 5M18 19l-1-4.2 4-1.8M3 17 21 7M3 13l4 1.8L6 19M18 5l-1 4.2 4 1.8','#99efff'],
  blizzard:[wind+'M3 3v3M1.5 4.5h3M20 17v4m-2-2h4','#b7f1ff'],
  mist:['M3 8h12M18 8h3M1 12h6m3 0h12M4 16h10m3 0h3M6 20h12M10 4h6','#bbd0dd'],
  rain:[cloud+'M13 12l-3 6h4l-3 5M6 18l-1 3m14-3-1 3','#a6bcff'],
  sunset:[horizon+'M12 2v6M9 5l3 3 3-3','#ff9d72'],
  night:[moon+'M17 2v6m-3-3h6m0 5v2m-1-1h2','#ffe3a7'],
  nightRain:[cloud+'M7 18l-1 4m6-4-1 4m6-4-1 4','#99baff'],
  nightSnow:[moon+'M18 2v8m-3-6 6 4m-6 0 6-4M5 17v5m-2-2.5h4','#c6c1ff'],
  dawn:[horizon+'M12 8V2M9 5l3-3 3 3','#f5b889'],dust:[wind,'#e4b889']
 };
 function glyph(id){
  const [d,color]=icons[id];
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" style="stroke:'+color+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
 }
 window.openWeatherPanel=function({body,forecast,profiles,current,choose,back}){
  const en=window.GameI18n.get()==='en',t=(ar,eng)=>en?eng:ar;
  const name=id=>window.GameI18n.translate(profiles[id].n.split(' ').slice(1).join(' '));
  const panel=document.createElement('section');
  panel.className='wx';panel.dir=en?'ltr':'rtl';panel.setAttribute('data-no-i18n','');
  panel.style.setProperty('--wx-sky',profiles[current].night?'#353864':profiles[current].dust?'#916040':['dawn','sunset'].includes(current)?'#aa614a':'#266489');
  panel.innerHTML=`
   <div class="wx-scene">
    <svg class="wx-range" aria-hidden="true" viewBox="0 0 480 92" preserveAspectRatio="none">
     <path fill="#9ddbee" opacity=".18" d="M0 66 61 46 107 58 155 35 166 40 204 21 234 41 249 36 296 56 339 46 370 53 427 29 480 53V92H0Z"/>
     <path fill="#0f2b46" opacity=".65" d="M0 76 90 57 151 68 230 36 251 50 259 48 297 61 310 59 348 72 415 55 480 68V92H0Z"/>
     <path fill="#bdeafa" opacity=".56" d="m230 36-31 13 21-3 4 3 6-6 12 5Z"/>
     <path fill="#091e33" d="M0 73Q70 62 132 77T309 73T480 72V92H0Z"/>
    </svg>
    <button type="button" class="wx-back" aria-label="${t('رجوع','Back')}"><svg viewBox="0 0 20 20"><path d="M7 4l6 6-6 6"/></svg></button>
    <div class="wx-now">${glyph(current)}<div><small>${t('الطقس الآن','Current weather')}</small><strong>${name(current)}</strong></div></div>
    <div class="wx-next"><small></small><strong dir="ltr"></strong></div>
    <div class="wx-progress"><i></i></div>
   </div>
   <div class="wx-period" role="group" aria-label="${t('مدة الطقس','Weather duration')}"><b>${t('تبديل الطقس','Change every')}</b></div>
   <div class="wx-list"></div>`;
  const timer=panel.querySelector('.wx-next strong'),upcoming=panel.querySelector('.wx-next small');
  const fill=panel.querySelector('.wx-progress i'),period=panel.querySelector('.wx-period');
  function update(){
   const seconds=forecast.remaining,auto=forecast.minutes>0;
   upcoming.textContent=auto?t('التالي · ','Next · ')+name(window.FrontierWinter.next(current)):t('التبديل التلقائي','Auto change');
   timer.textContent=auto?String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0'):t('متوقف','Off');
   fill.style.transform='scaleX('+(auto?seconds/(forecast.minutes*60):0)+')';
  }
  function button(label,action,selected){
   const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(selected));b.onclick=action;b.textContent=label;return b;
  }
  for(const n of window.FrontierWinter.periods){
   const b=button(n?n+t(' د',' min'):t('يدوي','Manual'),()=>{
    forecast.setMinutes(n);
    try{localStorage.setItem('frontier-weather-minutes',String(n))}catch{}
    for(const option of period.querySelectorAll('button'))option.setAttribute('aria-pressed',String(b===option));
    update();
   },n===forecast.minutes);
   b.dataset.minutes=n;period.appendChild(b);
  }
  const list=panel.querySelector('.wx-list');
  for(const id of window.FrontierWinter.cycle){
   const b=button(name(id),()=>choose(id),id===current);
   b.dataset.weather=id;b.insertAdjacentHTML('afterbegin',glyph(id));list.appendChild(b);
  }
  panel.querySelector('.wx-back').onclick=back;
  update();body.appendChild(panel);return {update};
 };
})();
