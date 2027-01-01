/* Read-only milestone dashboard; local voyage flags are cosmetic, never currency. */
(function(root){
 'use strict';
 const PREFIX='frontier-adventure-journal-v1:',JOB_KINDS=['checkin','luggage','shop','taxi'];
 const roomKey=r=>/^(solo|public-[123]|private-[A-Z0-9]{6})$/.test(r||'')?r:'public-1';
 const safeCount=(v,max)=>Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
 const blank=()=>({v:1,sea:{home:false,island:false},air:{home:false,regional:false}});
 function sanitise(raw){
  const out=blank();if(raw?.v!==1)return out;
  for(const kind of ['sea','air'])for(const d of Object.keys(out[kind]))out[kind][d]=raw[kind]?.[d]===true;
  return out;
 }
 const countFlags=o=>Object.values(o).filter(v=>v===true).length;
 function create({storage,room=()=> 'solo',passport=()=>null,marine=()=>null,photos=()=>null,jobLedger=()=>null,lang=()=> 'ar',doc=root.document,icon=()=>'',notice=()=>{}}){
  let active=null,state=blank();
  const scope=()=>roomKey(room());
  function sync(){
   const key=scope();if(key!==active){active=key;state=blank()}
   try{if(storage)state=sanitise(JSON.parse(storage.getItem(PREFIX+key)||'null'))}catch{}
  }
  function record(kind,dest,expectedScope){
   sync();if(expectedScope!==undefined&&expectedScope!==active)return false;
   if(!Object.hasOwn(state,kind)||!['sea','air'].includes(kind)||!Object.hasOwn(state[kind],dest)||state[kind][dest])return false;
   const next=sanitise(state);next[kind][dest]=true;
   try{if(!storage)return false;storage.setItem(PREFIX+active,JSON.stringify(next))}catch{return false}
   state=next;notice(kind,dest);return true;
  }
  function snapshot(){
   sync();const p=passport(),m=marine(),a=photos(),jobs=jobLedger();
   const placesTotal=safeCount(p?.total,100),places=safeCount(p?.count?.(),placesTotal),speciesData=m?.counts?.()||{};
   const fish=['silver','azure','gold'].filter(k=>Number.isInteger(speciesData[k])&&speciesData[k]>0).length;
   const photoCount=safeCount(a?.count?.(),10),jobTypes=JOB_KINDS.filter(k=>Number.isSafeInteger(jobs?.[k])&&jobs[k]>0).length;
   return {places,placesTotal,fish,photoCount,jobTypes,sea:countFlags(state.sea),air:countFlags(state.air),seaFlags:{...state.sea},airFlags:{...state.air}};
  }
  function milestones(s=snapshot()){
   const cards=[];
   const add=(id,ar,en,descAr,descEn,value,goal,section,glyph,svg)=>cards.push({id,ar,en,descAr,descEn,value:Math.min(value,goal),goal,done:value>=goal,section,glyph,svg});
   add('first-landmark','أول خطوة','First steps','اكتشف أول معلم عام','Discover a public landmark',s.places,1,'passport','◇','map-pin');
   add('explorer','مستكشف البر','Trail explorer','اكتشف خمسة معالم','Discover five landmarks',s.places,5,'passport','△','compass');
   add('world','رحّال العالم','World traveller','اكتشف جميع معالم الجواز','Discover every passport landmark',s.places,Math.max(1,s.placesTotal),'passport','✦','map');
   add('sea-trip','ربّان الرحلة','Sea voyager','أكمل رحلة بين المرسَيين','Complete a voyage between the piers',s.sea,1,'ferry','⚓','anchor');
   add('sea-return','عبّار البحر','Round-trip sailor','أتم الوصول إلى المرسَيين','Reach both piers by voyage',s.sea,2,'ferry','≈','ship');
   add('air-trip','رحلة في السحاب','Cloud traveller','أكمل رحلة جوية إلى وجهتك','Complete a flight to your destination',s.air,1,'flight','✈','plane');
   add('air-return','مسافر بين المطارين','Airport traveller','أكمل رحلة إلى كل من المطارين','Complete a flight to each airport',s.air,2,'flight','↔','plane-arrival');
   add('marine','صديق البحر','Ocean friend','اكتشف الأنواع البحرية الثلاثة','Discover all three marine species',s.fish,3,'marine','♧','fish');
   add('photo','مصور المغامرات','Travel photographer','احتفظ بثلاث صور في الألبوم','Keep three photos in your album',s.photoCount,3,'photos','◉','camera');
   add('first-job','بداية العمل','First airport job','أتم وظيفة مدنية مدفوعة','Complete a paid civic job',s.jobTypes,1,'jobs','▣','briefcase');
   add('jobs','خدمة المسافرين','Passenger service','جرّب أنواع الوظائف الأربعة','Complete all four job types',s.jobTypes,4,'jobs','★','users');
   return cards;
  }
  function render(body,{navigate=()=>{},back=()=>{}}={}){
   const ar=lang()==='ar',tr=(a,b)=>ar?a:b,s=snapshot(),all=milestones(s),done=all.filter(m=>m.done).length;
   const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
   const page=el('section','journal-page');page.setAttribute('dir',ar?'rtl':'ltr');
   const head=el('header','journal-head'),medal=el('span','journal-medal','✦'),titles=el('div','journal-title');
   medal.setAttribute('aria-hidden','true');titles.append(el('h2','',tr('سجل المغامرات','Adventure journal')),el('p','',done===all.length?tr('رحّال أسطوري','Legendary traveller'):done>=7?tr('مغامر خبير','Expert adventurer'):done>=3?tr('مستكشف نشط','Active explorer'):tr('بداية المغامرة','Adventure begins')));
   head.append(medal,titles,el('strong','journal-total',done+' / '+all.length));page.append(head);
   const bar=el('progress','journal-bar');bar.max=all.length;bar.value=done;bar.setAttribute('aria-label',tr('تقدم الإنجازات','Achievement progress'));page.append(bar);
   page.append(el('p','journal-note',tr('تقدم محلي للرحلات والاكتشاف، وصور هذا المتصفح والوظائف المكتملة في حسابك الحالي. لا يمنح السجل عملات أو يغيّر بيانات اللعب.','Local travel and discovery progress, photos in this browser, and completed jobs in the current account. The journal grants no coins and does not change gameplay data.')));
   const tiles=el('div','journal-summary');for(const [a,b,n,total] of [['الوجهات','Landmarks',s.places,s.placesTotal],['البحر','Sea routes',s.sea,2],['الجو','Air routes',s.air,2],['الوظائف','Job types',s.jobTypes,4]]){const tile=el('div','journal-stat');tile.append(el('strong','',n+' / '+total),el('small','',tr(a,b)));tiles.append(tile)}page.append(tiles);
   const next=all.find(m=>!m.done);
   if(next){const b=el('button','journal-next');b.type='button';const text=el('span','');text.append(el('strong','',tr('تحديك التالي','Your next challenge')),el('small','',ar?next.ar:next.en));b.append(text,el('span','journal-arrow',ar?'‹':'›'));b.onclick=()=>navigate(next.section);page.append(b)}
   const list=el('div','journal-list');
   for(const c of all){
    const b=el('button','journal-card'+(c.done?' earned':''));b.type='button';b.onclick=()=>navigate(c.section);b.setAttribute('aria-label',(ar?c.ar:c.en)+' '+c.value+'/'+c.goal);
    const symbol=el('span','journal-icon');const svg=icon(c.svg);if(c.done)symbol.textContent='✓';else if(svg)symbol.innerHTML=svg;else symbol.textContent=c.glyph;symbol.setAttribute('aria-hidden','true');
    const text=el('div','journal-detail');text.append(el('strong','',ar?c.ar:c.en),el('small','',ar?c.descAr:c.descEn));
    const meter=el('progress','journal-mini');meter.max=c.goal;meter.value=c.value;meter.setAttribute('aria-label',tr('تقدم','Progress'));text.append(meter);
    b.append(symbol,text,el('span','journal-count',c.value+'/'+c.goal));list.append(b);
   }
   page.append(list);
   const footer=el('button','journal-back',tr('رجوع','Back'));footer.type='button';footer.onclick=back;page.append(footer);body.replaceChildren(page);
  }
  return {scope,record,snapshot,milestones,render};
 }
 root.FrontierAdventureJournal={create,PREFIX,roomKey};
})(typeof window!=='undefined'?window:globalThis);
