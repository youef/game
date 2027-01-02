// Live, read-only QAFAR field meters; no new gameplay state or input listeners.
(function(){
 const specs=[
  ['energy','طاقة الركض المتبقية (تعزيز مؤقت)','Running boost remaining','bolt',30],
  ['food','الشبع','Food','apple',100],
  ['water','الارتواء','Water','droplet',100],
  ['coins','رصيد العملات','Coins','coin',null]
 ];
 const assets={bolt:'icons/gold-icon-energy.png',apple:'icons/gold-icon-hunger.png',droplet:'icons/teal-icon-thirst.png',coin:'icons/gold-icon-coins.png'};
 const safe=(v,max)=>Number.isFinite(v)?Math.max(0,Math.min(max,v)):null;
 let root=null,parts={},last=-Infinity,lastLang='',dock=null,rim=null;
 const icon=key=>'<img src="./assets/qafar-redesign-ui-kit-v3-realistic/'+assets[key]+'" alt="" aria-hidden="true" decoding="async">';
 function mount(){
  if(root)return;
  root=document.createElement('section');root.id='qafarHudStats';root.hidden=true;root.setAttribute('role','group');root.setAttribute('data-no-i18n','');root.setAttribute('aria-label','مؤشرات حالة اللاعب');
  for(const [name,ar,en,key,max] of specs){
   const el=document.createElement('div');el.className='qf-stat qf-stat-'+name;
   el.innerHTML='<div class="qf-stat-head">'+icon(key)+'<span class="qf-stat-value">—</span></div><span class="qf-stat-caption"></span>'+(max===null?'':'<i class="qf-stat-track" aria-hidden="true"><span></span></i>');
   if(max!==null){el.setAttribute('role','meter');el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax',String(max))}
   root.append(el);parts[name]={el,value:el.querySelector('.qf-stat-value'),caption:el.querySelector('.qf-stat-caption'),fill:el.querySelector('.qf-stat-track span'),max,seen:null,label:''};
  }
  document.body.append(root);

 }
 function compact(v,ar){
  if(v===null)return '—';
  const suffix=v>=1e9?[1e9,ar?'مليار':'B']:v>=1e6?[1e6,ar?'م':'M']:v>=1e3?[1e3,ar?'ألف':'K']:null;
  return suffix?Number((v/suffix[0]).toFixed(1))+suffix[1]:String(Math.floor(v));
 }
 function render(name,v,label,ar){
  const p=parts[name],n=v===null?null:name==='energy'?Math.ceil(v):Math.floor(v);
  if(p.seen===n&&p.label===label)return;
  p.seen=n;p.label=label;p.el.setAttribute('aria-label',label);
  p.caption.textContent=ar?({energy:'تعزيز',food:'شبع',water:'ارتواء',coins:'عملات'})[name]:({energy:'Boost',food:'Food',water:'Water',coins:'Coins'})[name];
  const text=n===null?'—':name==='coins'?compact(n,ar):name==='energy'?n+(ar?'ث':'s'):String(n);
  if(p.value.textContent!==text)p.value.textContent=text;
  p.el.title=label+': '+(n===null?'—':name==='coins'?new Intl.NumberFormat(ar?'ar-SA':'en-US').format(n):text);
  if(p.fill){p.fill.style.width=(v===null?0:Math.round(v/p.max*100))+'%';if(n===null)p.el.removeAttribute('aria-valuenow');else p.el.setAttribute('aria-valuenow',String(n))}
  p.el.dataset.low=String((name==='food'||name==='water')&&n!==null&&n<20);
 }
 function step(now,state,energy,flight=false){
  const active=document.body.classList.contains('game-active')&&!flight;
  if(!active){if(root)root.hidden=true;if(dock)dock.hidden=true;if(rim)rim.hidden=true;return}
  if(now-last<250)return;
  last=now;mountDock();if(!state){if(root)root.hidden=true;return}
  mount();root.hidden=false;
  const ar=window.GameI18n?.get?.()!=='en',lang=ar?'ar':'en';
  if(lang!==lastLang){root.setAttribute('aria-label',ar?'مؤشرات حالة اللاعب':'Player status');lastLang=lang}
  const vals={energy:safe(energy,30),food:safe(state.hunger,100),water:safe(state.thirst,100),coins:safe(state.coins,Number.MAX_SAFE_INTEGER)};
  for(const [name,arabic,english] of specs)render(name,vals[name],ar?arabic:english,ar);
 }
 // Relocate the original buttons exactly once. Their event listeners, inline
 // visibility and contextual eligibility remain authoritative.
 function mountDock(){
  if(!dock){dock=document.createElement('div');dock.id='qafarSecondaryActions';document.body.append(dock)}
  dock.hidden=false;
  if(!rim){rim=document.createElement('div');rim.id='qafarMinimapRim';rim.setAttribute('aria-hidden','true');document.body.append(rim)}
  rim.hidden=false;
  for(const id of ['strike','motionWheel','stanceKey','contextActions']){
   const el=document.getElementById(id);if(!el)continue;
   if(el.parentNode!==dock)dock.append(el);
   if(id==='contextActions')continue;
   const fallback={strike:'ضرب',motionWheel:'الحركات',stanceKey:'انحناء'}[id];
   const name=id==='motionWheel'? (window.GameI18n?.get?.()==='en'?'Gestures':'الحركات') : (el.getAttribute('aria-label')||el.dataset.label||el.title||fallback);
   el.dataset.qfLabel=name.replace(/\s*[([][^)\]]*[)\]]\s*$/,'').trim();
  }
 }
 let footprintSource=null,footprintCount=-1,footprints=[];
 function mapCity(ctx,mapX,mapY,size,boxes){
  if(!Array.isArray(boxes))return;
  if(boxes!==footprintSource||boxes.length!==footprintCount){
   footprintSource=boxes;footprintCount=boxes.length;
   footprints=boxes.filter(b=>b.camera&&b.w>=5&&b.d>=5&&[b.x,b.z,b.w,b.d].every(Number.isFinite));
  }
  ctx.save();ctx.fillStyle='#c7aa7955';ctx.strokeStyle='#e5be7869';ctx.lineWidth=1;
  for(const b of footprints){const x=mapX(b.x-b.w/2),y=mapY(b.z+b.d/2),w=mapX(b.x+b.w/2)-x,h=mapY(b.z-b.d/2)-y;if(x>size||y>size||x+w<0||y+h<0)continue;ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h)}
  ctx.restore();
 }
 // Draw only validated, current peer coordinates from the existing room
 // state; the minimap is still generated from live world roads/position.
 function mapPeers(ctx,mapX,mapY,size,entries){
  if(!entries)return;const center=size/2,limit=center-12;let count=0;
  ctx.save();ctx.beginPath();
  for(const [,p] of entries){const t=p?.target;if(!t||t.hp<=0||!Number.isFinite(t.x)||!Number.isFinite(t.z))continue;
   const x=mapX(t.x),y=mapY(t.z);
   if(!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x-center,y-center)>limit)continue;
   ctx.moveTo(x+4,y);ctx.arc(x,y,4,0,Math.PI*2);if(++count>=32)break;
  }
  if(count){ctx.fillStyle='#6fe5d6';ctx.strokeStyle='#142524';ctx.lineWidth=1.4;ctx.fill();ctx.stroke()}
  ctx.restore();
 }
 window.QafarRedesignHUD={step,mapPeers,mapCity};
})();
