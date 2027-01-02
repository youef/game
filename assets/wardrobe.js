// One catalogue drives the studio, the saved looks and remote appearance checks.
(function(){
 const F=window.FrontierCrew;
 const catalog={
  hair:{
   sweep:['مسرّح','Sweep'],fade:['تدريج','Fade'],knot:['مربوط','Knot'],curls:['مجعد','Curls'],bare:['حليق','Shaved']
  },
  top:{
   thobe:['ثوب سعودي','Saudi thobe','thobe.glb'],
   tee:['قميص قصير','T-shirt'],long:['كم طويل','Long sleeve'],
   summit:['جاكيت بسحّاب','Trail jacket','summit.glb'],undershirt:['فنيلة سعودية بيضاء','White Saudi undershirt','yusuf-undershirt.glb'],qafartee:['تيشيرت قفار ستريت','QAFAR Street tee','yusuf-qafar-street-tee.glb']
  },
  headwear:{off:['بدون','None'],shemagh:['شماغ أحمر وعقال','Red shemagh & agal'],ghutra:['غترة بيضاء وعقال','White ghutra & agal'],taqiyah:['طاقية بيضاء','White taqiyah'],qafarcap:['كاب قفار','QAFAR cap']},
  drape:{
   classic:['الكلاسيكية','Classic'],cobra:['الكوبرا','Cobra'],sheikh:['الشيوخ','Sheikhs'],
   knight:['الفارس','Knight'],daily:['العملية','Practical'],swords:['السيفين','Twin swords'],
   falcon:['الصقر','Falcon'],royal:['الملكية','Royal']
  },
  outer:{off:['بدون','None'],field:['سترة جيوب','Field vest']},
  bottom:{shorts:['شورت','Shorts'],cargo:['كارغو','Cargo'],denim:['جينز','Jeans'],sirwal:['سروال سعودي أبيض','White Saudi sirwal','yusuf-sirwal.glb'],qafarjeans:['جينز قفار ستريت','QAFAR Street denim','yusuf-qafar-street-jeans.glb']},
  fabric:{cotton:['قطن','Cotton'],twill:['نسيج قطري','Twill'],wool:['صوف متعرج','Herringbone wool'],check:['مربعات','Plaid'],camo:['تمويه','Camo'],stripe:['مخطط','Stripes']},
  scarf:{off:['بدون','None'],on:['وشاح','Scarf']},
  ring:{ringnone:['بدون خاتم','No ring'],silverband:['دبلة فضية','Silver wedding band'],goldband:['دبلة ذهبية','Gold wedding band'],silversignet:['خاتم فضي بفص','Silver signet']},
  watch:{factory:['الساعة الأصلية','Original watch'],silverclassic:['كلاسيكية فضية','Silver classic'],blacksport:['رياضية سوداء','Black sport'],brownleather:['جلد بني','Brown leather'],nowatch:['بدون ساعة','No watch']},
  pack:{on:['مع الحقيبة','Backpack on'],off:['بدون حقيبة','Backpack off']}
 };
 const yusufOnly=new Set(['undershirt','sirwal','taqiyah','qafarcap','qafarstreet','saudiunder','qafartee','qafarjeans','factory','silverclassic','blacksport','brownleather','nowatch','ringnone','silverband','goldband','silversignet']);
 const allowed=(id,value)=>id==='yusuf'||!yusufOnly.has(value);
 function choices(id,key,values=catalog[key]){return Object.fromEntries(Object.entries(values).filter(([k])=>allowed(id,k)))}
 const defaultHair={rakan:'sweep',nawaf:'knot',mazin:'curls',yusuf:'fade'};
 const faceKeys=['jaw','nose','mouth','brow','chin','stubble'];
 const paints=['hairColor','skin','iris','shirt','accent','pants','shoes','neck'];
 const has=(dict,v)=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(dict,v);
 const hex=n=>'#'+n.toString(16).padStart(6,'0');
 function preset(id,key='original'){
  const p=F.profiles.find(p=>p.id===id)||F.profiles[0];
  const base=F.isOutfit(key)&&allowed(p.id,key)?key:'original',custom=p.id==='yusuf'&&base==='original',look=custom?{...F.outfits.najd,headwear:'off'}:F.outfits[base];
  return {base,hair:custom?'bare':defaultHair[p.id],hairColor:custom?'#181313':'#302018',skin:'',iris:'',
   top:look.top||(look.thobe?'thobe':look.sleeves?'long':'tee'),headwear:look.headwear||'off',
   drape:custom?'daily':'classic',bottom:look.bottom||(custom?'sirwal':look.pants?'cargo':'shorts'),outer:look.vest?'field':'off',
   fabric:look.fabric||'cotton',watch:custom||p.id==='yusuf'?'factory':'',ring:p.id==='yusuf'?'ringnone':'',pack:'on',scarf:look.scarf&&p.id!=='mazin'?'on':'off',
   shirt:hex(look.shirt),accent:hex(look.accent??p.vest),pants:hex(look.shorts??p.shorts),
   shoes:custom?'#30231d':'#ffffff',neck:hex(p.scarf),jaw:0,nose:0,mouth:0,brow:0,chin:0,stubble:0};
 }
 function normalize(id,raw){
  if(!raw||typeof raw!=='object')return preset(id,raw);
  const result=preset(id,raw.base);
  for(const key of Object.keys(catalog))if(has(catalog[key],raw[key])&&allowed(id,raw[key]))result[key]=raw[key];
  for(const k of paints)if(typeof raw[k]==='string'&&/^#[0-9a-f]{6}$/i.test(raw[k]))result[k]=raw[k].toLowerCase();
  for(const k of faceKeys)if(Number.isFinite(raw[k]))result[k]=Math.max(k==='stubble'?0:-100,Math.min(100,Math.round(raw[k])));
  if(id==='yusuf'&&result.base==='qafarstreet'&&!Object.hasOwn(raw,'pack')){
   if(raw.top==='tee'&&result.shirt==='#232326')result.top='qafartee';
   if(raw.bottom==='denim'&&result.pants==='#252a30')result.bottom='qafarjeans';
  }
  return result;
 }
 // Presets change clothing only. A named snapshot also includes face and hair.
 function changeOutfit(id,raw,key){
  const next=preset(id,key),before=normalize(id,raw);
  for(const k of ['hair','skin','hairColor','iris','watch','ring',...faceKeys])next[k]=before[k];
  if(next.top==='thobe')next.drape=before.drape;
  return next;
 }
 // Only send non-default values. Never send snapshot names or storage contents.
 function pack(id,look){
  const defaults=preset(id,look.base),patch={};
  for(const k of Object.keys(defaults))if(look[k]!==defaults[k])patch[k]=look[k];
  return patch;
 }
 function unpack(id,base,patch){
  const look=normalize(id,patch);
  const safe=preset(id,base);
  if(patch&&typeof patch==='object')for(const k of Object.keys(safe)){
   if(k!=='base'&&Object.hasOwn(patch,k))safe[k]=look[k];
  }
  return safe;
 }
 const key='frontier-wardrobe-v1',currentById=new Map();
 let library=[];
 const cleanName=name=>typeof name==='string'?name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,32):'';
 let data,legacy;
 try{legacy=localStorage.getItem('frontier-outfit');data=JSON.parse(localStorage.getItem(key))}catch{}
 for(const {id} of F.profiles)currentById.set(id,normalize(id,data?.active?.[id]??(id==='yusuf'?undefined:legacy)));
 if(Array.isArray(data?.library)){
  for(const record of data.library){
   if(currentById.has(record?.id)&&cleanName(record.name)&&record.look)
    library.push({id:record.id,name:cleanName(record.name),look:normalize(record.id,record.look)});
  }
 }
 function persist(){
  try{
   localStorage.setItem(key,JSON.stringify({active:Object.fromEntries(currentById),library}));
   return true;
  }catch{return false}
 }
 function current(id){return {...currentById.get(id)}}
 function apply(id,look){
  if(!currentById.has(id))return false;
  const previous=currentById.get(id);
  currentById.set(id,normalize(id,look));
  if(!persist()){currentById.set(id,previous);return false}
  try{localStorage.setItem('frontier-outfit',currentById.get(id).base)}catch{}
  return true;
 }
 function save(id,label,look){
  const name=cleanName(label);
  if(!currentById.has(id)||!name)return false;
  library.unshift({id,name,look:normalize(id,look)});
  if(persist())return true;
  library.shift();return false;
 }
 function remove(index){
  if(!library[index])return false;
  const [old]=library.splice(index,1);
  if(persist())return true;
  library.splice(index,0,old);return false;
 }
 window.FrontierWardrobe={catalog,choices,defaultHair,normalize,preset,changeOutfit,pack,unpack,current,apply,save,remove,
  list:()=>library.map(r=>({...r,look:{...r.look}}))};
})();
