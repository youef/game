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
 window.openWeatherPanel=function({body,forecast,profiles,back}){
  const en=window.GameI18n.get()==='en',t=(ar,eng)=>en?eng:ar;
  const names={clear:'Clear',clouds:'Cloudy',snow:'Snow',blizzard:'Blizzard',mist:'Mist',rain:'Thunderstorm',sunset:'Sunset',night:'Night',nightRain:'Night rain',nightSnow:'Night snow',dawn:'Dawn',dust:'Dust storm'};
  const name=id=>en?names[id]:profiles[id].n.split(' ').slice(1).join(' ');
  const panel=document.createElement('section');panel.className='wx';panel.dir=en?'ltr':'rtl';panel.setAttribute('data-no-i18n','');
  panel.innerHTML=`
   <div class="wx-scene">
    <svg class="wx-range" aria-hidden="true" viewBox="0 0 480 92" preserveAspectRatio="none">
     <path fill="#9ddbee" opacity=".18" d="M0 66 61 46 107 58 155 35 166 40 204 21 234 41 249 36 296 56 339 46 370 53 427 29 480 53V92H0Z"/>
     <path fill="#0f2b46" opacity=".65" d="M0 76 90 57 151 68 230 36 251 50 259 48 297 61 310 59 348 72 415 55 480 68V92H0Z"/>
     <path fill="#bdeafa" opacity=".56" d="m230 36-31 13 21-3 4 3 6-6 12 5Z"/>
     <path fill="#091e33" d="M0 73Q70 62 132 77T309 73T480 72V92H0Z"/>
    </svg>
    <button type="button" class="wx-back" aria-label="${t('رجوع','Back')}"><svg viewBox="0 0 20 20"><path d="M7 4l6 6-6 6"/></svg></button>
    <div class="wx-now"></div>
    <div class="wx-next"><small></small><strong dir="ltr"></strong></div>
    <div class="wx-progress"><i></i></div>
   </div>
   <div class="wx-global">
    <span class="wx-globe" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/></svg></span>
    <div><strong>${t('طقس واحد لكل اللاعبين','One climate for all players')}</strong><small>${t('دورة تلقائية · ٣ دقائق لكل طقس · جميع الغرف','Automatic · 3 min per weather · all rooms')}</small></div>
    <span class="wx-sync"></span>
   </div>
   <div class="wx-schedule-head">${t('توقعات العالم','World forecast')}</div>
   <div class="wx-list" role="list"></div>
   <p class="wx-note">${t('يتغيّر تلقائياً حسب ساعة العالم، حتى عند الخروج أو العودة للعبة.','Follows the world clock even while you are away.')}</p>`;
  const timer=panel.querySelector('.wx-next strong'),upcoming=panel.querySelector('.wx-next small');
  const now=panel.querySelector('.wx-now'),fill=panel.querySelector('.wx-progress i'),list=panel.querySelector('.wx-list'),sync=panel.querySelector('.wx-sync');
  let prior=-Infinity;
  const timeText=seconds=>{const h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;return (h?String(h)+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')};
  function update(){
   const state=forecast.state(),{current,next,remaining,progress,index,slot}=state;
   if(prior!==slot){
    prior=slot;
    panel.style.setProperty('--wx-sky',profiles[current].night?'#353864':profiles[current].dust?'#916040':['dawn','sunset'].includes(current)?'#aa614a':'#266489');
    now.innerHTML=glyph(current)+'<div><small>'+t('الطقس الآن','Current weather')+'</small><strong>'+name(current)+'</strong></div>';
    upcoming.textContent=t('التالي · ','Next · ')+name(next);
    list.replaceChildren();
    for(let j=0;j<window.FrontierClimate.cycle.length;j++){
     const id=window.FrontierClimate.cycle[(index+j)%window.FrontierClimate.cycle.length],card=document.createElement('div');
     card.className='wx-slot';card.dataset.current=String(j===0);card.setAttribute('role','listitem');
     card.innerHTML=glyph(id)+'<b>'+name(id)+'</b><small></small>';card.dataset.offset=j;list.appendChild(card);
    }
   }
   timer.textContent=timeText(remaining);
   fill.style.transform='scaleX('+Math.max(0,1-progress)+')';
   sync.textContent=forecast.synchronized?t('متزامن','Synced'):t('توقيت مؤقت','Temporary time');
   sync.dataset.synced=String(forecast.synchronized);
   for(const card of list.children){const j=Number(card.dataset.offset),small=card.querySelector('small');
    small.textContent=j===0?t('الآن','Now'):j===1?timeText(remaining):timeText(remaining+(j-1)*window.FrontierClimate.SLOT/1000);
   }
  }
  panel.querySelector('.wx-back').onclick=back;
  update();body.appendChild(panel);return {update};
 };
})();
