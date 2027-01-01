/* Local, opt-in game screenshots. No screen capture permission, account data, or upload. */
(function(root){
 'use strict';
 const KEY='frontier-travel-photo-v1',MAX=10,MAX_LENGTH=180000,BUDGET=1805000;
 const JPEG=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
 const kinds={land:['العالم','World'],car:['رحلة برية','Road trip'],plane:['رحلة جوية','Flight'],ship:['رحلة بحرية','Sea voyage'],island:['جزيرة الديناصورات','Dinosaur island']};
 const valid=p=>p&&typeof p.id==='string'&&/^p[0-9-]{1,30}$/.test(p.id)&&Number.isFinite(p.time)&&p.time>0&&Object.hasOwn(kinds,p.kind)&&Number.isInteger(p.w)&&p.w>0&&p.w<=960&&Number.isInteger(p.h)&&p.h>0&&p.h<=960&&typeof p.data==='string'&&p.data.length<=MAX_LENGTH&&JPEG.test(p.data);
 function create({canvas,doc=root.document,storage,ready=()=>true,kind=()=> 'land',lang=()=> 'ar',now=()=>Date.now(),icon=()=>'',onNotice=()=>{}}){
  let pending=null,seq=0,lastCapture=-Infinity,toastTimer=null;
  const t=(a,b)=>lang()==='ar'?a:b;
  const notice=doc.createElement('div');notice.id='travelPhotoNotice';notice.hidden=true;notice.setAttribute('role','status');doc.body.append(notice);
  function say(a,b){
   const message=t(a,b);notice.textContent=message;notice.hidden=false;onNotice(message);
   if(toastTimer!==null)root.clearTimeout?.(toastTimer);
   toastTimer=root.setTimeout?.(()=>{notice.hidden=true;toastTimer=null},2600)??null;
  }
  function read(){
   try{if(!storage)return null;const raw=storage.getItem(KEY);if(raw===null||raw===undefined)return [];
    const data=JSON.parse(raw);if(data?.v!==1||!Array.isArray(data.photos))return [];
    const seen=new Set();return data.photos.filter(p=>{if(!valid(p)||seen.has(p.id))return false;seen.add(p.id);return true}).slice(0,MAX);
   }catch{return null}
  }
  function write(photos){
   try{if(!storage)return false;const payload=JSON.stringify({v:1,photos});if(payload.length>BUDGET)return false;storage.setItem(KEY,payload);return true}catch{return false}
  }
  function request(){
   if(!ready()||pending!==null||now()-lastCapture<700)return false;
   const photos=read();
   if(!photos){say('تعذّر الوصول إلى الألبوم المحلي','Local album is unavailable');return false}
   if(photos.length>=MAX){say('الألبوم ممتلئ؛ نزّل صورة ثم احذفها','Album full; download and remove a photo');return false}
   pending=now();return true;
  }
  function cancel(){pending=null}
  // Called synchronously following the WebGL draw. Copying before the browser
  // clears the drawing buffer avoids preserveDrawingBuffer and its ongoing cost.
  function afterRender(){
   if(pending===null)return false;
   const requested=pending;pending=null;
   if(!ready()||now()-requested>1200)return false;
   const photos=read();if(!photos||photos.length>=MAX){say('لا توجد مساحة كافية في الألبوم','Album is unavailable or full');return false}
   try{
    if(!canvas.width||!canvas.height)throw Error('empty render');
    const copy=doc.createElement('canvas'),scale=Math.min(1,960/Math.max(canvas.width,canvas.height));
    copy.width=Math.max(1,Math.round(canvas.width*scale));copy.height=Math.max(1,Math.round(canvas.height*scale));
    const ctx=copy.getContext('2d',{alpha:false});if(!ctx)throw Error('no canvas');
    ctx.drawImage(canvas,0,0,copy.width,copy.height);
    let data='';
    for(const quality of [.84,.7,.55,.4]){data=copy.toDataURL('image/jpeg',quality);if(data.length<=MAX_LENGTH&&JPEG.test(data))break}
    const time=Math.max(1,now());let id;do{id='p'+time+'-'+(++seq)}while(photos.some(p=>p.id===id));
    const k=kind(),item={id,time,kind:Object.hasOwn(kinds,k)?k:'land',w:copy.width,h:copy.height,data};
    copy.width=copy.height=1;
    if(!valid(item)||!write([item,...photos])){say('تعذّر حفظ الصورة؛ تحقّق من مساحة التخزين','Could not save photo; check local storage space');return false}
    lastCapture=time;say('حُفظت الصورة في ألبوم الرحلات','Photo saved to travel album');return true;
   }catch{say('تعذّر التقاط الصورة من هذا المشهد','Could not capture this scene');return false}
  }
  function remove(id){const photos=read();if(!photos||!photos.some(p=>p.id===id))return false;return write(photos.filter(p=>p.id!==id))}
  const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
  function smallButton(label,name,fallback,action){
   const b=el('button','photo-icon');b.type='button';b.title=label;b.setAttribute('aria-label',label);const svg=icon(name);if(svg)b.innerHTML=svg;else b.textContent=fallback;b.onclick=action;return b;
  }
  function render(body,{take=()=>{},back=()=>{}}={}){
   const ar=lang()==='ar',photos=read(),page=el('section','travel-photos');page.setAttribute('dir',ar?'rtl':'ltr');
   const head=el('header','photo-head'),titles=el('div','photo-title');
   titles.append(el('h2','',t('ألبوم الرحلات','Travel album')),el('p','',t('احتفظ بلحظات مغامرتك','Save your adventure moments')));
   head.append(titles,el('strong','photo-count',photos?photos.length+' / '+MAX:'—'));page.append(head);
   const controls=el('div','photo-actions'),camera=smallButton(t('التقاط صورة','Take a photo'),'camera','◉',take);
   camera.className+=' photo-take';camera.append(el('span','',t('التقاط صورة','Take photo')));camera.disabled=!photos||photos.length>=MAX;
   const b=el('button','photo-back',t('رجوع','Back'));b.type='button';b.onclick=back;controls.append(camera,b);page.append(controls);
   page.append(el('p','photo-hint',t('صور اللعبة فقط، محفوظة على هذا المتصفح. نزّل اللقطات قبل حذفها أو مسح بيانات الموقع.','Game images only, saved on this browser. Download photos before deleting them or clearing site data.')));
   if(!photos){page.append(el('p','photo-empty',t('التخزين المحلي غير متاح.','Local storage is unavailable.')))}
   else if(!photos.length){page.append(el('p','photo-empty',t('ألبومك جاهز! التقط أول صورة أثناء رحلتك.','Your album is ready. Take your first travel photo.')))}
   else {
    const list=el('div','photo-grid');
    for(const item of photos){
     const card=el('article','photo-card'),img=el('img','photo-image');img.src=item.data;img.alt=kinds[item.kind][ar?0:1];img.loading='lazy';img.width=item.w;img.height=item.h;card.append(img);
     const row=el('div','photo-row'),detail=el('div','photo-meta'),label=el('strong','',kinds[item.kind][ar?0:1]);
     let date='';try{date=new Date(item.time).toLocaleString(ar?'ar-SA':'en-GB',{dateStyle:'short',timeStyle:'short'})}catch{}
     detail.append(label,el('small','',date+' · '+item.w+'×'+item.h));row.append(detail);
     const download=el('a','photo-icon');download.href=item.data;download.download='adventure-'+item.id+'.jpg';download.setAttribute('aria-label',t('تنزيل الصورة','Download photo'));download.title=t('تنزيل الصورة','Download photo');const d=icon('download');if(d)download.innerHTML=d;else download.textContent='↓';row.append(download);
     let armed=false;const del=smallButton(t('حذف الصورة','Delete photo'),'trash','×',()=>{
      if(!armed){armed=true;del.setAttribute('aria-label',t('تأكيد حذف الصورة','Confirm delete photo'));del.title=t('تأكيد الحذف','Confirm deletion');del.textContent='✓';del.classList.add('confirm');return}
      if(remove(item.id)){render(body,{take,back});say('حُذفت الصورة','Photo deleted')}else say('تعذّر حذف الصورة','Could not delete photo');
     });row.append(del);card.append(row);list.append(card);
    }
    page.append(list);
   }
   body.replaceChildren(page);
  }
  return {request,cancel,afterRender,render,remove,read,count:()=>read()?.length??0};
 }
 root.FrontierTravelPhoto={create,KEY,MAX,MAX_LENGTH};
})(typeof window!=='undefined'?window:globalThis);
