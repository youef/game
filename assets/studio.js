// The lobby owns one renderer. The studio edits a draft on its preview rig.
(function(){
 const W=window.FrontierWardrobe,F=window.FrontierCrew;
 const paths={
  clothes:'M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z',
  hair:'M5 19C0 12 5 3 13 3c5 0 7 4 7 9-4-1-6-3-7-5-2 4-6 5-8 5m2 0c-1 12 10 12 11 1M5 9l5-3',
  face:'M5 8c0-8 14-8 14 0v5c0 4-5 9-7 9s-7-5-7-9ZM8 10h1m6 0h1m-6 6q2 1 4 0',
  library:'M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
  done:'m4 12 5 5 11-11',close:'m6 6 12 12M6 18 18 6',plus:'M5 12h14M12 5v14',
  bin:'M3 6h18M9 3h6m-9 3 1 14h10l1-14m-8 4v6m4-6v6',
  zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'
 };
 const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
 const palette=['#1a222d','#f4ebd9','#6e8072','#a94f32','#dab35d','#345788','#723e64','#902e42'];
 const colors={
  skin:['','#e5b88e','#cd956d','#bb7853','#a76949','#885138','#693e2c','#47291e'],
  hairColor:['#151317','#302018','#5a3826','#89452f','#9e7352','#d6ae73','#a4a19e','#503751'],
  iris:['','#543423','#986036','#667843','#30605d','#426e94','#8796a8','#312626']
 };
 window.createLookStudio=function(shell,profile,view){
  const id=profile.id,t=(ar,en)=>window.GameI18n.t(ar,en);
  const tabs={clothes:t('الملابس','Clothes'),hair:t('الشعر','Hair'),face:t('الملامح','Face'),library:t('سكناتي','Saved')};
  const ui=document.createElement('section');ui.className='look';shell.append(ui);
  const $=selector=>ui.querySelector(selector);
  const btn=(action,label,glyph='',attrs='')=>`<button type="button" data-act="${action}" ${attrs}>${glyph?icon(glyph):''}${label}</button>`;
  const sym=(action,label,glyph)=>btn(action,'',glyph,`aria-label="${label}" title="${label}"`);
  const initial=W.current(id);
  let draft={...initial},tab='clothes',ended=false,frame=0,deleteIndex=-1;
  let name='';
  ui.innerHTML=`
   <div class="look-view">
    ${sym('left',t('تدوير لليسار','Rotate left'),'left')}
    <div class="look-camera">${['full','torso','face'].map((key,i)=>btn('zoom',[t('الجسم','Full'),t('الجزء العلوي','Torso'),t('الوجه','Face')][i],'',`data-zoom="${key}"`)).join('')}</div>
    ${sym('right',t('تدوير لليمين','Rotate right'),'right')}
   </div>
   <div class="look-panel">
    <header><div><small>${t('تخصيص الشخصية','CUSTOMIZE')}</small><h2>${t(profile.name,profile.en)}</h2></div>
     ${btn('reset',t('إعادة ضبط','Reset'),'reset')}${sym('cancel',t('إلغاء','Cancel'),'close')}
    </header>
    <nav>${Object.entries(tabs).map(([key,label])=>btn('tab',label,key,`data-tab="${key}"`)).join('')}</nav>
    <div class="look-content"></div>
    <div class="look-note" role="status"></div>
    <footer>${btn('bookmark',t('حفظ كسكن','Save look'),'library')}${btn('apply',t('تطبيق وحفظ','Apply & save'),'done')}</footer>
   </div>`;
  const panel=$('.look-content'),message=$('.look-note');
  const storageError=t('تعذّر الحفظ على الجهاز. نزّل نسخة من سكناتك.','Local storage unavailable. Download a copy instead.');
  function note(text){message.textContent=text}
  function camera(mode){

   ui.querySelectorAll('[data-zoom]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.zoom===mode));
   view.zoom(mode);
  }
  function update(){
   if(frame)return;
   frame=requestAnimationFrame(()=>{frame=0;view.select(draft)});
  }
  function field(title,body,extra=''){
   return `<section class="look-field ${extra}"><h3>${title}</h3><div>${body}</div></section>`;
  }
  function choice(key,title,values=W.catalog[key]){
   return field(title,Object.entries(W.choices(id,key,values)).map(([k,labels],i)=>{
    const name=t(...labels),on=draft[key]===k&&(key!=='drape'||draft.headwear!=='off');
    const thumb=key==='drape'?`<span class="look-drape" aria-hidden="true" style="background-position:${100*i/7}% 0"></span>`:'';
    return btn('choose',thumb+name,'',`data-key="${key}" data-value="${k}" aria-pressed="${on}"`);
   }).join(''),'look-options');
  }
  function paint(key,title){
   const value=draft[key],aria=t('لون مخصص','Custom color');
   const items=(colors[key]||palette).map(c=>btn('choose','','',`data-key="${key}" data-value="${c}" style="--swatch:${c||'transparent'}" aria-pressed="${c===value}" aria-label="${title} ${c||t('الطبيعي','Natural')}"`)).join('');
   return field(title,items+`<label class="look-custom" title="${aria}"><input type="color" data-paint="${key}" value="${value||'#b37957'}" aria-label="${title} · ${aria}"></label>`,'look-paint');
  }
  function slider(key,title,min=-100){
   return `<label class="look-slider"><span>${title}</span><output dir="ltr">${draft[key]}</output><input type="range" min="${min}" max="100" value="${draft[key]}" data-morph="${key}"></label>`;
  }
  function clothes(){
   const external=!!W.catalog.top[draft.top][2];
   const presets=Object.fromEntries(Object.entries(F.outfits).map(([k,v])=>[k,[v.ar,v.en]]));
   const thobe=draft.top==='thobe',covered=draft.headwear==='shemagh'||draft.headwear==='ghutra',otherHeadwear=draft.headwear!=='off'&&!covered;
   const main=choice('base',t('أطقم جاهزة','Outfit presets'),presets)
    +choice('headwear',t('غطاء الرأس','Headwear'))
    +((covered||thobe)&&!otherHeadwear?choice('drape',t('تنسيفة الشماغ والغترة','Shemagh & ghutra drape')):'')
    +(covered?'<p>'+t('يخفي غطاء الرأس الخوذة والحقيبة مع بقاء الحماية وسعة التخزين.','Headwear hides the helmet and backpack. Protection and capacity stay the same.')+'</p>':
      thobe?'<p>'+t('تختفي الحقيبة مع الثوب وتبقى سعتها كما هي.','The thobe hides the backpack without changing capacity.')+'</p>':'')
    +(id==='yusuf'&&thobe?'<p>'+t('تحت الثوب فنيلة وسروال قطني أبيض، بدون تداخل مع القماش.','White cotton undershirt and sirwal are fitted under the thobe without overlap.')+'</p>':'')
    +choice('top',t('اللباس','Garment'))+(['undershirt','qafartee'].includes(draft.top)?'':paint('shirt',thobe?t('لون الثوب','Thobe color'):t('لون القماش','Fabric color')));
   const shoes=paint('shoes',t('لون الحذاء','Shoes'))+(id==='yusuf'?choice('watch',t('الساعات','Wristwatches'))+choice('ring',t('الخواتم والدبل','Rings & bands')):'');
   if(thobe)return main+shoes;
   return main+(draft.top==='qafartee'?'':choice('fabric',t('النقشة','Pattern')))
    +(external?'':choice('outer',t('السترة','Vest')))
    +((!external&&draft.outer==='field')||draft.bottom==='shorts'?paint('accent',t('السترة والحواف','Vest & trim')):'')
    +choice('bottom',t('القطعة السفلية','Bottoms'))+(['sirwal','qafarjeans'].includes(draft.bottom)?'':paint('pants',t('لون البنطال','Bottom color')))
    +(id==='yusuf'&&!covered&&draft.top!=='undershirt'?choice('pack',t('حقيبة الظهر','Backpack')):'')
    +(covered?'':choice('scarf',t('إكسسوارات','Accessories'))+(draft.scarf==='on'?paint('neck',t('لون الوشاح','Scarf color')):''))
    +shoes;
  }
  function library(){
   panel.innerHTML=`<div class="look-new"><input maxlength="32" autocomplete="off" placeholder="${t('اسم السكن','Look name')}" aria-label="${t('اسم السكن','Look name')}">${btn('save',t('حفظ نسخة','Save copy'),'plus')}</div>
    <div class="look-files">${btn('download',t('تنزيل الإطلالة','Export look'))}${btn('upload',t('استيراد من ملف','Import file'))}<input type="file" hidden accept=".json,application/json"></div>
    <p>${t('تُحفظ السكنات في هذا المتصفح. اختر أي سكن لتجربته على شخصيتك.','Saved in this browser. Try any look on your current explorer.')}</p>`;
   $('.look-new input').value=name;
   W.list().forEach((row,i)=>{
    const who=F.profiles.find(p=>p.id===row.id);
    const entry=document.createElement('div');entry.className='look-entry';
    const chips=['hairColor','shirt','pants'].map(k=>`<i style="background:${row.look[k]}"></i>`).join('');
    entry.innerHTML=btn('load',`<div>${chips}</div><span><b dir="auto"></b><small>${t(who.name,who.en)}</small></span>`)+
     (deleteIndex===i?btn('delete',t('تأكيد الحذف','Confirm delete'))+sym('keep',t('إلغاء','Cancel'),'close'):sym('remove',t('حذف','Delete'),'bin'));
    entry.querySelector('b').textContent=row.name;
    entry.dataset.index=i;panel.append(entry);
   });
   if(!W.list().length)panel.insertAdjacentHTML('beforeend',`<div class="look-empty">${icon('library')}${t('احفظ أول إطلالة عشان ترجع لها هنا','Save your first look to find it here')}</div>`);
  }
  function render(reset=false){
   const y=panel.scrollTop;
   ui.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
   if(tab==='library')library();
   if(tab==='clothes')panel.innerHTML=clothes();
   if(tab==='hair')panel.innerHTML=choice('hair',t('التسريحة','Hairstyle'))+
    (draft.hair==='bare'?'':paint('hairColor',t('الشعر والحواجب','Hair & brows')))+
    slider('stubble',t('كثافة اللحية الخفيفة','Stubble'),0)+slider('brow',t('ارتفاع الحاجبين','Brow height'));
   if(tab==='face')panel.innerHTML=paint('skin',t('درجة البشرة','Skin tone'))+paint('iris',t('لون العينين','Eye color'))+
    slider('jaw',t('عرض الفك','Jaw width'))+slider('chin',t('طول الذقن','Chin length'))+
    slider('nose',t('حجم الأنف','Nose size'))+slider('mouth',t('عرض الفم','Mouth width'));
   panel.scrollTop=reset?0:y;
  }
  function switchTab(next){
   tab=next;deleteIndex=-1;render(true);camera(['hair','face'].includes(tab)?'face':'full');
  }
  function finish(ok){
   if(ended)return;
   ended=true;cancelAnimationFrame(frame);ui.remove();view.close(ok);
  }
  function download(){
   const blob=new Blob([JSON.stringify({format:'frontier-look-v1',name,look:draft},null,2)],{type:'application/json'});
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=id+'-look.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  async function upload(file){
   if(!file)return;
   try{
    if(file.size>16384)throw Error();
    const info=JSON.parse(await file.text());
    if(ended)return;
    if(info.format!=='frontier-look-v1'||!F.isOutfit(info.look?.base))throw Error();
    name=typeof info.name==='string'?info.name.slice(0,32):'';
    draft=W.normalize(id,info.look);render();update();
    note(t('تم الاستيراد. احفظ نسخة لإضافتها إلى سكناتك.','Imported. Save a copy to add it to your library.'));
   }catch{note(t('اختر ملف سكن صالح من اللعبة','Choose a valid exported look'))}
  }
  ui.oninput=e=>{
   const el=e.target,k=el.dataset.morph||el.dataset.paint;
   if(el.matches('.look-new input')){name=el.value;return}
   if(!k)return;
   if(el.dataset.paint){
    draft[k]=el.value;
    el.closest('.look-field').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.value===el.value));
   }else{draft[k]=Number(el.value);el.parentElement.querySelector('output').textContent=el.value}
   update();
  };
  ui.onchange=e=>{if(e.target.type==='file'){upload(e.target.files[0]);e.target.value=''}};
  ui.onclick=e=>{
   const b=e.target.closest('button');
   if(!b)return;
   const {act,key,value}=b.dataset,i=Number(b.closest('[data-index]')?.dataset.index);
   note('');
   switch(act){
    case 'left':case 'right':view.rotate(act==='left'?-.55:.55);break;
    case 'zoom':camera(b.dataset.zoom);break;
    case 'tab':switchTab(b.dataset.tab);break;
    case 'cancel':finish(false);break;
    case 'reset':draft=W.preset(id);render(true);update();break;
    case 'choose':
     if(key==='base')draft=W.changeOutfit(id,draft,value);
     else if(key==='top'&&value==='thobe'&&draft.top!=='thobe'){
      draft.top=value;draft.shirt='#f8f6ef';
     }
     else if(key==='top'&&value==='qafartee'){draft.top=value;draft.shirt='#232326';draft.outer='off';draft.scarf='off'}
     else if(key==='top'&&value==='undershirt'){draft.top=value;draft.shirt='#f8f6ef';draft.outer='off';draft.scarf='off'}
     else if(key==='bottom'&&value==='qafarjeans'){draft.bottom=value;draft.pants='#252a30'}
     else if(key==='bottom'&&value==='sirwal'){draft.bottom=value;draft.pants='#f8f6ef'}
     else draft[key]=value;
     if(key==='drape'&&draft.headwear!=='shemagh'&&draft.headwear!=='ghutra')draft.headwear='shemagh';
     render();update();
     if((key==='base'||key==='top')&&draft.top==='thobe'){
      const styles=panel.querySelector('[data-key=drape]')?.closest('section');
      if(styles)panel.scrollTop+=styles.getBoundingClientRect().top-panel.getBoundingClientRect().top;
     }
     panel.querySelector(`[data-key="${key}"][data-value="${value}"]`)?.focus({preventScroll:true});break;
    case 'bookmark':switchTab('library');$('.look-new input').focus();break;
    case 'save':
     if(!name.trim()){note(t('اكتب اسم السكن أولًا','Enter a look name'));$('.look-new input').focus();break}
     if(!W.save(id,name,draft)){note(storageError);break}
     name='';deleteIndex=-1;render(true);note(t('حُفظ السكن في مكتبتك','Saved to your library'));break;
    case 'load':draft=W.list()[i].look;update();note(t('جرّب السكن ثم اضغط تطبيق وحفظ','Previewing. Apply to keep this look.'));break;
    case 'remove':deleteIndex=i;render();break;
    case 'keep':deleteIndex=-1;render();break;
    case 'delete':if(!W.remove(i))note(storageError);deleteIndex=-1;render();break;
    case 'download':download();break;
    case 'upload':$('input[type=file]').click();break;
    case 'apply':
     if(W.apply(id,draft))finish(true);
     else note(storageError);
     break;
   }
  };
  return {start(){switchTab('clothes');update();$('[data-tab=clothes]').focus()},
   loaded(missing){if(missing)note(t('تعذّر تحميل قطعة. ظهرت القطعة البديلة مؤقتًا.','An item failed to load. Showing its fallback.'))},
   cancel(){finish(false)}};
 };
})();
