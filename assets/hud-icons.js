// HUD controls use locally bundled, version-pinned Tabler outline artwork.
// Labels remain available to assistive technology and desktop tooltips.
(function(){
 const icons=window.TablerHUDIcons||{};
 const mapped={pack:'backpack',hand:'hand-stop',fist:'hand-grab',shot:'crosshair',dye:'palette',jump:'arrow-bar-up',run:'run',car:'car',exit:'door-exit',brake:'hand-stop',nitro:'bolt',flame:'flame',menu:'menu',collect:'snowflake',throw:'circle-arrow-up-right',build:'snowman',motion:'hand-move',scope:'crosshair'};
 const svgBuilt=name=>{const path=icons[name];return path?'<svg class="hud-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>':''};
 function svg(name){return svgBuilt(mapped[name]||name)}
 function contextIcon(label,button={}){
  const text=String(label||'').toLowerCase(),id=button.id||'',loot=button.dataset?.loot;
  if(loot)return {weapon:'hand-grab',optic:'crosshair',ammo:'box'}[loot]||'hand-click';
  if(id==='bf')return 'flame';
  if(id==='adjustScarf')return 'shirt';
  if(id==='beachFun')return 'mood-smile';
  if(id==='sitNearby')return /قيام|stand/.test(text)?'arrow-up':'armchair';
  if(/اعتذار|apolog|sorry/.test(text))return 'message-heart';
  if(/ركوب|مقعد|ride|passenger/.test(text))return 'car';
  if(/المصعد|elevator|lift platform/.test(text))return 'elevator';
  if(/إنزال|drop person|put down/.test(text))return 'arrow-down';
  if(/حمل|carry/.test(text))return 'users';
  if(/أخذ الزي|outfit|wear|شماغ|غترة/.test(text))return 'shirt';
  if(/تفتيش|search|inspect/.test(text))return 'search';
  if(/تسوية|level ground|تدوير|rotate/.test(text))return 'tools';
  if(/حفر|احفر|dig|buried/.test(text))return 'shovel';
  if(/قطع خشب|chop/.test(text))return 'axe';
  if(/كسر صخر|mine/.test(text))return 'pick';
  if(/زراعة|plant|حصاد|harvest/.test(text))return 'plant';
  if(/ري المحصول|water crops|تعبئة ماء|refill/.test(text))return 'droplet';
  if(/جمع ثمار|gather/.test(text))return 'apple';
  if(/فتح الباب|open door|الخروج|leave/.test(text))return 'door-enter';
  if(/إغلاق الباب|close door|exit/.test(text))return 'door-exit';
  if(/مفتاح|key/.test(text))return 'key';
  if(/كنز|صندوق|الإيردروب|treasure|crate|chest|airdrop|loot/.test(text))return 'box';
  if(/تسل|climb|الحبل|rope|تخطّي|vault/.test(text))return 'ladder';
  if(/كشّاف|كشاف|flashlight/.test(text))return 'bolt';
  if(/غوص|dive|الصعود للسطح|surface/.test(text))return 'swimming';
  if(/طيران شراعي|glide|paraglid/.test(text))return 'parachute';
  if(/التقاط|pick up|collect/.test(text))return 'hand-grab';
  if(/سوق|market|بيع|sell/.test(text))return 'box';
  if(/تفكيك|break structure/.test(text))return 'tools';
  return 'hand-click';
 }
 const maskCache=new Map();
 function mask(name){
  name=icons[name]?name:'hand-click';
  if(!icons[name])return '';
  if(!maskCache.has(name)){const s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';maskCache.set(name,'url("data:image/svg+xml,'+encodeURIComponent(s)+'")')}
  return maskCache.get(name);
 }
 const watched=new WeakMap();
 function decorateContext(b){
  if(!b||!b.style||watched.has(b))return;
  let previous='';
  const refresh=()=>{
   const label=(b.textContent||b.getAttribute('aria-label')||b.title||'').trim();
   if(!label||label===previous)return;
   previous=label;
   const name=contextIcon(label,b),image=mask(name);
   if(!image)return;
   b.classList.add('hud-context-icon');b.dataset.qfIcon=name;b.style.setProperty('--context-icon',image);
   if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
   if(b.title!==label)b.title=label;
  };
  refresh();const observer=new MutationObserver(refresh);observer.observe(b,{childList:true,characterData:true,subtree:true});watched.set(b,observer);
 }
 window.HudIcons={svg,contextIcon,decorateContext,mask};
})();
