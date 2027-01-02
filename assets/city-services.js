// City planning, vehicle showroom and in-game paint store.
window.createCityServices = function(api) {
  const {THREE,scene,CITY,PS,S,VEH,OB,player,gmcP,nisP,mkVeh,enterCar,exitCar,
    isW,hAt,surfaceAt,resolve,resolveV,msg,menuCard} = api;
  const catalog=new Map([
    ['gmc',['جي إم سي',gmcP,'GMC','دفع رباعي']],
    ['qafar-truck',['وانيت قفار',null,'QAFAR Pickup','بيك أب']],
    ['nissan',['نيسان',nisP,'Nissan','مركبة برية']],
    ['corolla',['تويوتا كورولا',null,'Toyota Corolla','سيدان']],
    ['police-corolla',['كورولا دورية قفار',null,'QAFAR Patrol Corolla','دورية']],
    ['hilux',['تويوتا هايلكس 2014 غمارتين',null,'Toyota Hilux 2014 Double Cab','بيك أب']],
    ['gulf-hilux-vigo',['تويوتا هايلكس فيغو 2009 غمارة',null,'Toyota Hilux Vigo 2009 Single Cab','بيك أب']],
    ['blazer',['شيفروليه بليزر',null,'Chevrolet Blazer','SUV']],
    ['corvette',['شيفروليه كورفيت',null,'Chevrolet Corvette','رياضية']],
    ['porsche',['بورش 911',null,'Porsche 911','رياضية']],
    ['kodiak',['شيفروليه كودياك',null,'Chevrolet Kodiak','شاحنة']],
    ['caprice',['شيفروليه كابرس 2013',null,'Chevrolet Caprice 2013','سيدان']],
    ['gulf-pickup',['بيك أب غمارتين – البر',null,'Crew-Cab Desert Pickup','بيك أب']],
    ['gulf-suv',['دفع رباعي – الرحلات',null,'Touring SUV','دفع رباعي']],
    ['trail-bike',['دراجة جبلية',null,'Mountain bike','دراجة']]
  ]);
  const tuning=window.FrontierVehicleGarage,profiles=tuning?.createStorage(localStorage);let selectedTune='gmc';
  const customize=v=>{if(!v||!profiles?.has(v.modelId))return;v.garageProfile=tuning.apply(THREE,v.g,v.modelId,profiles.get(v.modelId));};
  function applySaved(id){const v=S.car?.modelId===id?S.car:summoned?.modelId===id?summoned:id==='trail-bike'?api.trailBike:null;if(v){v.garageProfile=tuning.apply(THREE,v.g,id,profiles.get(id));if(v===S.car)api.invalidateDriverFit?.();if(!profiles.has(id)){delete v.garageProfile;paintVehicle(v)}}}
  const unavailable=new Set();let gallery=null;
  const en=()=>window.GameI18n?.get?.()==='en',tr=(ar,english)=>en()?english:ar;
  const ready=id=>id==='trail-bike'?!!api.trailBike:!!catalog.get(id)?.[1];
  function updateTile(id){
    if(!gallery?.isConnected)return;
    const button=gallery.querySelector('[data-vehicle="'+id+'"]');if(!button)return;
    const status=button.querySelector('.garage-status'),action=button.querySelector('.garage-action');
    button.disabled=!ready(id);button.dataset.ready=String(ready(id));
    status.textContent=ready(id)?tr('جاهزة','Ready'):unavailable.has(id)?tr('تعذّر التحميل','Unavailable'):tr('جاري التحميل','Loading');
    action.textContent=ready(id)?(id==='trail-bike'?tr('استعادة وركوب','Recover & ride'):tr('استدعاء وقيادة','Summon & drive')):unavailable.has(id)?tr('غير متاحة مؤقتاً','Temporarily unavailable'):tr('تجهيز المجسم…','Preparing model…');
  }
  const paints=[
    ['sand','اللون الأصلي',0xc5ab79,0],['ocean','أزرق بحري',0x1674a4,100],
    ['forest','أخضر داكن',0x27785d,100],['ruby','أحمر ياقوتي',0xa92f42,150],
    ['pearl','أبيض لؤلؤي',0xe3e5df,150]
  ];
  let saved={credits:500,unlocked:['sand'],paint:'sand'};
  try {const old=JSON.parse(localStorage.getItem('desert-city-store'));if(old&&Array.isArray(old.unlocked))saved={...saved,...old}}catch{}
  function save(){try{localStorage.setItem('desert-city-store',JSON.stringify(saved))}catch{}}
  let summoned=null,travel=0,lastX=null,lastZ=null;
  function registerVehicle(id,label,prototype){
    tuning?.register(id);const old=catalog.get(id);catalog.set(id,[label,prototype,old?.[2]||label,old?.[3]||'مركبة']);
    unavailable.delete(id);updateTile(id);
  }
  function markVehicleFailed(id){unavailable.add(id);updateTile(id)}
  const originalMaterials=new WeakMap();
  function paintVehicle(v,paintId=saved.paint){
    const paint=paints.find(p=>p[0]===paintId);if(!paint)return;
    // Hilux uses a shared texture atlas (including lights/interior); preserve factory finish.
    if(v.modelId==='police-corolla'){v.paintId='sand';return}
    if(v.modelId==='qafar-truck'){v.paintId=paintId;v.g.traverse(o=>{if(!o.isMesh||!/^qafar orange paint$/i.test(o.material?.name||''))return;if(!originalMaterials.has(o))originalMaterials.set(o,o.material);const m=originalMaterials.get(o);o.material=paintId==='sand'?m:m.clone();if(paintId!=='sand')o.material.color.setHex(paint[2]).convertSRGBToLinear()});return}
    if(v.modelId==='hilux'||v.g.userData.worldModelId==='hilux'){v.paintId='sand';return}
    if(v.modelId==='gulf-hilux-vigo'||v.g.userData.worldModelId==='gulf-hilux-vigo'){
      v.paintId=paintId;v.g.traverse(o=>{if(!o.isMesh||!o.material)return;if(!originalMaterials.has(o))originalMaterials.set(o,o.material);const original=originalMaterials.get(o);const recolor=m=>{if(paintId==='sand'||!/^paint_body(?:\.\d+)?$/.test(m?.name||''))return m;const n=m.clone();n.color.setHex(paint[2]);return n};o.material=Array.isArray(original)?original.map(recolor):recolor(original)});return;
    }
    v.paintId=paintId;
    const candidates=[];
    v.g.traverse(o=>{
      if(!o.isMesh||!o.material)return;
      if(!originalMaterials.has(o))originalMaterials.set(o,o.material);
      o.material=originalMaterials.get(o);
      const m=Array.isArray(o.material)?o.material[0]:o.material;
      if(!m||m.transparent||!m.color||/glass|window|tire|tyre|wheel|light/i.test(m.name+' '+o.name))return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      const size=o.geometry.boundingBox?.getSize(new THREE.Vector3());
      if(size)candidates.push({o,score:size.x*size.y+size.y*size.z+size.x*size.z});
    });
    if(paint[0]==='sand')return;
    candidates.sort((a,b)=>b.score-a.score);
    const paintable=v.modelId==='corolla'||v.g.userData.worldModelId==='corolla'?/paint|body|carpaint|exterior|\bdoor\b/i:/paint|body|carpaint|exterior/i;
    const named=candidates.some(({o})=>paintable.test(o.name+' '+(Array.isArray(o.material)?o.material[0]:o.material).name));
    const fallback=new Set(candidates.slice(0,3).map(c=>c.o));
    v.g.traverse(o=>{
      if(!o.isMesh||!o.material)return;
      const recolor=m=>{
        if(!m||m.transparent||!m.color||(named?!paintable.test(m.name+' '+o.name):!fallback.has(o)))return m;
        const n=m.clone();n.color.setHex(paint[2]);return n;
      };
      o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
    });
  }
  function summon(id){
    const item=catalog.get(id);if(!item)return false;
    if(!ready(id)){msg(tr('المركبة ليست جاهزة بعد','Vehicle is not ready yet'));return false}
    if(api.canSummon?.()===false){msg(tr('أنهِ النشاط الحالي أولاً لاستدعاء مركبة','Finish the current activity before summoning a vehicle'));return false}
    const bike=id==='trail-bike'?api.trailBike:null;
    if(bike?.remoteBusy){msg(tr('الدراجة مستخدمة الآن','The bike is in use'));return false}
    if(bike&&S.car===bike){api.closeMenu();return true}
    const limit=Number.isFinite(api.mapLimit)&&api.mapLimit>0?api.mapLimit:630;
    const radius=bike?1.2:(id==='qafar-truck'?3.3:id==='gmc'||id==='kodiak'?3:2.2);
    const origin={x:S.x,z:S.z,y:S.y};
    if(![origin.x,origin.z].every(Number.isFinite)||Math.abs(origin.x)>limit+64||Math.abs(origin.z)>limit+64){
      msg(tr('استدعاء السيارة متاح على اليابسة داخل خريطة القيادة','Car summoning is available on land inside the driving map'));return false;
    }
    let spot=null;
    // Use the live driving bounds for every vehicle, not the former small city-only limit.
    // Search beyond the immediate courtyard if nearby parking is full.
    for(let r=7;r<=63&&!spot;r+=4)for(let k=0;k<16;k++){
      const a=k*Math.PI/8,x=origin.x+Math.sin(a)*r,z=origin.z+Math.cos(a)*r;
      if(Math.abs(x)>limit-radius||Math.abs(z)>limit-radius||isW(x,z)||VEH.some(v=>v!==bike&&Math.hypot(v.x-x,v.z-z)<radius+3.8))continue;
      const y=surfaceAt(x,z);
      if(!Number.isFinite(y))continue;
      let clear=true;
      for(const [dx,dz] of [[radius,0],[-radius,0],[0,radius],[0,-radius]]){
        const sideY=surfaceAt(x+dx,z+dz);
        if(isW(x+dx,z+dz)||!Number.isFinite(sideY)||Math.abs(sideY-y)>1.4){clear=false;break}
      }
      if(!clear||api.summonClear?.(origin,{x,y,z},radius)===false)continue;
      const p={x,y,z};resolve(p,radius);resolveV(p,radius,bike);
      if(Math.hypot(p.x-x,p.z-z)<.1){spot={x,z,y};break}
    }
    if(!spot){msg(bike?tr('لا توجد مساحة كافية لاستعادة الدراجة','No safe space to recover the bike'):tr('لا توجد مساحة آمنة قريبة لاستدعاء السيارة، اتجه إلى طريق أو ساحة مفتوحة','No safe parking nearby; move to an open road or plaza'));return false}
    if(api.isAboard()){api.leaveBoat();if(api.isAboard()){msg(tr('انزل عند المرسى أولاً لاستدعاء مركبة','Disembark at the pier before summoning a vehicle'));return false}}
    if(S.car)exitCar();
    const previous={x:S.x,y:S.y,z:S.z};
    if(bike){
      const old={x:bike.x,z:bike.z,th:bike.th,vx:bike.vx,vz:bike.vz,lean:bike.lean,cadence:bike.cadence};
      bike.x=spot.x;bike.z=spot.z;bike.th=S.fa;bike.vx=bike.vz=bike.lean=bike.cadence=0;
      api.place(bike.g,bike.x,bike.z,bike.th);
      S.x=spot.x;S.z=spot.z;S.y=spot.y;
      enterCar(bike);
      if(S.car!==bike){Object.assign(bike,old);api.place(bike.g,bike.x,bike.z,bike.th);Object.assign(S,previous);msg(tr('تعذّر الركوب الآن، حاول بعد إنهاء النشاط','Cannot ride now; finish the current activity and try again'));return false}
      customize(bike);api.closeMenu();msg(tr('تمت استعادة الدراجة','Bike recovered'));return true;
    }
    let next=null;
    try{
      next=mkVeh(item[1],spot.x,spot.z,S.yaw+Math.PI,null,'spawn-'+(window.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36)));
      if(!next)throw Error('Vehicle builder did not return an instance');
      if(id==='gmc'||id==='kodiak')next.big=true;
      if(profiles?.has(id))customize(next);else paintVehicle(next);
      S.x=spot.x;S.z=spot.z;S.y=spot.y;
      enterCar(next,id==='qafar-truck');
      if(id==='qafar-truck'&&S.car===next)window.FrontierQafarTruck?.board(THREE,next.g,null);
      if(S.car!==next)throw Error('Vehicle entry was blocked');
    }catch(error){
      if(next&&S.car!==next)api.removeVehicle(next);
      if(S.car!==next)Object.assign(S,previous);
      msg(tr('تعذّر استدعاء المركبة الآن، جرّب مرة أخرى','Vehicle summoning failed; try again'));return false;
    }
    // Keep the previous spawned vehicle until the new vehicle is successfully entered.
    if(summoned&&summoned!==next&&!summoned.remoteBusy)api.removeVehicle(summoned);
    summoned=next;api.closeMenu();msg(tr('تم استدعاء '+item[0],'Summoned '+item[2]));return true;
  }
  function step(){
    if(S.car){
      if(lastX!==null)travel+=Math.hypot(S.x-lastX,S.z-lastZ);
      lastX=S.x;lastZ=S.z;
      if(travel>=100){const earned=Math.floor(travel/100);saved.credits+=earned;travel%=100;save()}
    }else{lastX=null;lastZ=null}
  }
  function render(tab,body){
    if(tab==='tuning'&&tuning){tuning.render(body,{catalog,store:profiles,S,summon,applySaved,close:api.closeMenu,selected:selectedTune,onSelect:id=>selectedTune=id});return true}
    if(!['garage','store','plan'].includes(tab))return false;
    const title=document.createElement('div');title.className='menu-section-title';body.appendChild(title);
    const grid=document.createElement('div');grid.className='menu-grid';
    if(tab==='garage'){
      title.className='garage-title';title.innerHTML='<span class="garage-kicker">'+tr('مركبات العالم','WORLD VEHICLES')+'</span>';
      const heading=document.createElement('strong');heading.textContent=tr('معرض المركبات','Vehicle showroom');title.append(heading);
      const description=document.createElement('small');description.textContent=catalog.size+' '+tr('مركبات · اختر الشكل الذي يناسبك','vehicles · choose your ride');title.append(description);
      gallery=document.createElement('div');gallery.className='garage-gallery';gallery.dir=en()?'ltr':'rtl';
      for(const [id,[label,,english,type]] of catalog){
        const card=document.createElement('button');card.type='button';card.className='garage-card';card.dataset.vehicle=id;card.setAttribute('aria-label',tr('استدعاء '+label,'Summon '+english));card.onclick=()=>summon(id);
        const picture=document.createElement('div');picture.className='garage-image';
        const img=document.createElement('img');img.src=id==='police-corolla'?'./assets/qafar-redesign-ui-kit/icons-gold/icon-car.png':'./assets/showroom/'+id+'.webp?v=hilux20';img.alt=tr(label,english);img.loading='lazy';img.decoding='async';picture.append(img);
        const badge=document.createElement('span');badge.className='garage-status';picture.append(badge);
        if(id==='hilux'||id==='corolla'||id==='gulf-hilux-vigo'){const fresh=document.createElement('span');fresh.className='garage-new';fresh.textContent=tr('جديدة','NEW');picture.append(fresh)}
        const info=document.createElement('div');info.className='garage-info';
        const name=document.createElement('strong');name.className='garage-name';name.textContent=tr(label,english);
        const sub=document.createElement('small');sub.className='garage-model';sub.dir='ltr';sub.textContent=english;
        const foot=document.createElement('div');foot.className='garage-foot';
        const category=document.createElement('span');category.textContent=en()?({'دفع رباعي':'4×4','مركبة برية':'Off-road','سيدان':'Sedan','بيك أب':'Pickup','SUV':'SUV','رياضية':'Sports','شاحنة':'Truck','دراجة':'Bike'}[type]||'Vehicle'):type;
        const action=document.createElement('span');action.className='garage-action';foot.append(category,action);
        info.append(name,sub,foot);card.append(picture,info);gallery.append(card);
      }
      body.append(gallery);
      const credit=document.createElement('small');credit.className='garage-credit';credit.textContent=tr('مجسم هايلكس: sebodeweb · CC BY 4.0','Hilux model: sebodeweb · CC BY 4.0');
      const source=document.createElement('a');source.href='https://sketchfab.com/3d-models/toyota-hilux-low-poly-87dc5e8d45724fe6b4b68b1f432976fc';source.target='_blank';source.rel='noopener noreferrer';source.textContent=tr('المصدر','Source');credit.append(source);
      const license=document.createElement('a');license.href='https://creativecommons.org/licenses/by/4.0/';license.target='_blank';license.rel='noopener noreferrer';license.textContent=tr('الرخصة','License');credit.append(license);body.append(credit);const vigoCredit=document.createElement('small');vigoCredit.className='garage-credit';vigoCredit.textContent=tr('هايلكس فيغو 2009: Ayo850850 · CC BY 4.0','2009 Hilux Vigo: Ayo850850 · CC BY 4.0');const vigoSource=document.createElement('a');vigoSource.href='https://sketchfab.com/3d-models/2009-toyota-hilux-vigo-tuned-78f9605c7a5e48d4ac3bbaae94536d02';vigoSource.target='_blank';vigoSource.rel='noopener noreferrer';vigoSource.textContent=tr('المصدر','Source');vigoCredit.append(vigoSource);const vigoLicense=document.createElement('a');vigoLicense.href='https://creativecommons.org/licenses/by/4.0/';vigoLicense.target='_blank';vigoLicense.rel='noopener noreferrer';vigoLicense.textContent=tr('الرخصة','License');vigoCredit.append(vigoLicense);body.append(vigoCredit);for(const id of catalog.keys())updateTile(id);
      return true;
    }else if(tab==='store'){
      title.textContent='متجر الألوان · الرصيد '+saved.credits;
      for(const [id,label,,cost] of paints){
        const owned=saved.unlocked.includes(id),selected=saved.paint===id;
        grid.append(menuCard(label,selected?'اللون المختار':owned?'اختيار اللون':'شراء · '+cost,'car',()=>{
          if(!owned){if(saved.credits<cost){msg('الرصيد غير كافٍ');return}saved.credits-=cost;saved.unlocked.push(id)}
          saved.paint=id;save();if(S.car&&!profiles?.has(S.car.modelId))paintVehicle(S.car);msg('تم اختيار اللون');
          api.refreshMenu();
        },selected));
      }
      const hint=document.createElement('p');hint.className='menu-hint';
      hint.textContent='تُكتسب وحدة رصيد لكل 100 متر قيادة. تُطبق الألوان على السيارات المستدعاة.';body.append(hint);
    }else{
      title.textContent='المخطط العام للمدينة الحديثة';
      const plan=document.createElement('div');
      plan.style.cssText='direction:rtl;color:#e8f4ed;line-height:1.65';
      plan.innerHTML='<svg viewBox="0 0 340 260" role="img" aria-label="مخطط مناطق المدينة" style="width:100%;border-radius:12px;background:#267d9a"><rect x="8" y="8" width="266" height="210" rx="9" fill="#c2b29a"/><g fill="#66747a">'+
        Array.from({length:5},(_,i)=>'<rect x="'+(14+i*51)+'" y="13" width="6" height="200"/><rect x="14" y="'+(13+i*48)+'" width="260" height="6"/>').join('')+
        '</g>'+Array.from({length:16},(_,i)=>'<rect x="'+(23+(i%4)*51)+'" y="'+(22+Math.floor(i/4)*48)+'" width="39" height="36" rx="3" fill="'+['#d3aa69','#a78267','#74a47b','#7897ab'][((i%4)+Math.floor(i/4))%4]+'"/>').join('')+
        '<path d="M278 15V221H15" fill="none" stroke="#ead4a1" stroke-width="7"/><path d="M281 69H323M281 156H323" stroke="#e4c998" stroke-width="7"/><g fill="#fff" font-size="11" text-anchor="middle"><text x="310" y="35">البحر</text><text x="151" y="244">الكورنيش والميناء</text></g></svg>'+
        '<p>شبكة شوارع متعامدة تربط الأحياء بالممشى والميناء.</p><p>الألوان تشير إلى الاستخدامات المقترحة للسكن والتجارة والحدائق والمكاتب.</p><p>مراحل التطوير المستقبلية المقترحة</p><ol><li>توسعة النقل العام ومواقف السيارات.</li><li>زيادة الحدائق ومسارات المشاة.</li><li>توسعة الميناء ومحطات العبّارات.</li></ol>';
      body.append(plan);
    }
    if(tab!=='plan')body.append(grid);return true;
  }
  function earn(amount){if(Number.isFinite(amount)&&amount>0){saved.credits+=Math.floor(amount);save()}}
  return {registerVehicle,markVehicleFailed,render,step,summon,earn,paintVehicle,customize,balance:()=>saved.credits};
};
