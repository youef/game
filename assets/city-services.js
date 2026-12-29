// City planning, vehicle showroom and in-game paint store.
window.createCityServices = function(api) {
  const {THREE,scene,CITY,PS,S,VEH,OB,player,gmcP,nisP,mkVeh,enterCar,exitCar,
    isW,hAt,surfaceAt,resolve,resolveV,msg,menuCard} = api;
  const catalog=new Map([['gmc',['جي إم سي',gmcP]],['nissan',['نيسان',nisP]],['trail-bike',['بسكليت جبلي',null]]]);
  const paints=[
    ['sand','اللون الأصلي',0xc5ab79,0],['ocean','أزرق بحري',0x1674a4,100],
    ['forest','أخضر داكن',0x27785d,100],['ruby','أحمر ياقوتي',0xa92f42,150],
    ['pearl','أبيض لؤلؤي',0xe3e5df,150]
  ];
  let saved={credits:500,unlocked:['sand'],paint:'sand'};
  try {const old=JSON.parse(localStorage.getItem('desert-city-store'));if(old&&Array.isArray(old.unlocked))saved={...saved,...old}}catch{}
  function save(){try{localStorage.setItem('desert-city-store',JSON.stringify(saved))}catch{}}
  let summoned=null,travel=0,lastX=null,lastZ=null;
  function registerVehicle(id,label,prototype){catalog.set(id,[label,prototype])}
  const originalMaterials=new WeakMap();
  function paintVehicle(v,paintId=saved.paint){
    const paint=paints.find(p=>p[0]===paintId);if(!paint)return;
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
    const named=candidates.some(({o})=>/paint|body|carpaint|exterior/i.test(o.name+' '+(Array.isArray(o.material)?o.material[0]:o.material).name));
    const fallback=new Set(candidates.slice(0,3).map(c=>c.o));
    v.g.traverse(o=>{
      if(!o.isMesh||!o.material)return;
      const recolor=m=>{
        if(!m||m.transparent||!m.color||(named?!/paint|body|carpaint|exterior/i.test(m.name+' '+o.name):!fallback.has(o)))return m;
        const n=m.clone();n.color.setHex(paint[2]);return n;
      };
      o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
    });
  }
  function summon(id){
    const item=catalog.get(id);if(!item)return;
    const bike=id==='trail-bike'?api.trailBike:null;
    if(bike?.remoteBusy){msg('الدراجة مستخدمة الآن');return}
    if(bike&&S.car===bike){api.closeMenu();return}
    let spot=null;
    for(let r=7;r<=23&&!spot;r+=4)for(let k=0;k<16;k++){
      const a=k*Math.PI/8,x=S.x+Math.sin(a)*r,z=S.z+Math.cos(a)*r;
      if(Math.abs(x)>(bike?api.mapLimit:630)||Math.abs(z)>(bike?api.mapLimit:630)||isW(x,z)||VEH.some(v=>v!==bike&&Math.hypot(v.x-x,v.z-z)<6))continue;
      const p={x,z};resolve(p,2);resolveV(p,2,bike);
      if(Math.hypot(p.x-x,p.z-z)<.1){spot=p;break}
    }
    if(!spot){msg(bike?'لا توجد مساحة كافية لاستعادة الدراجة':'لا توجد مساحة كافية لاستدعاء السيارة');return}
    if(api.isAboard())api.leaveBoat();
    if(S.car)exitCar();
    if(bike){
      bike.x=spot.x;bike.z=spot.z;bike.th=S.fa;bike.vx=bike.vz=bike.lean=bike.cadence=0;
      api.place(bike.g,bike.x,bike.z,bike.th);
      S.x=bike.x;S.z=bike.z;S.y=surfaceAt(bike.x,bike.z);
      enterCar(bike);api.closeMenu();msg('تمت استعادة الدراجة');return;
    }
    if(summoned){api.removeVehicle(summoned);summoned=null}
    summoned=mkVeh(item[1],spot.x,spot.z,S.yaw+Math.PI,null,'spawn-'+(window.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36)));
    if(id==='gmc'||id==='kodiak')summoned.big=true;
    paintVehicle(summoned);
    S.x=spot.x;S.z=spot.z;S.y=surfaceAt(spot.x,spot.z);
    enterCar(summoned);api.closeMenu();msg('تم استدعاء '+item[0]);
  }
  function step(){
    if(S.car){
      if(lastX!==null)travel+=Math.hypot(S.x-lastX,S.z-lastZ);
      lastX=S.x;lastZ=S.z;
      if(travel>=100){const earned=Math.floor(travel/100);saved.credits+=earned;travel%=100;save()}
    }else{lastX=null;lastZ=null}
  }
  function render(tab,body){
    if(!['garage','store','plan'].includes(tab))return false;
    const title=document.createElement('div');title.className='menu-section-title';body.appendChild(title);
    const grid=document.createElement('div');grid.className='menu-grid';
    if(tab==='garage'){
      title.textContent='معرض السيارات';
      for(const [id,[label]] of catalog)grid.append(menuCard(label,id==='trail-bike'?'استعادة وركوب':'استدعاء والركوب','car',()=>summon(id)));
    }else if(tab==='store'){
      title.textContent='متجر الألوان · الرصيد '+saved.credits;
      for(const [id,label,,cost] of paints){
        const owned=saved.unlocked.includes(id),selected=saved.paint===id;
        grid.append(menuCard(label,selected?'اللون المختار':owned?'اختيار اللون':'شراء · '+cost,'car',()=>{
          if(!owned){if(saved.credits<cost){msg('الرصيد غير كافٍ');return}saved.credits-=cost;saved.unlocked.push(id)}
          saved.paint=id;save();if(S.car)paintVehicle(S.car);msg('تم اختيار اللون');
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
  return {registerVehicle,render,step,summon,earn,paintVehicle,balance:()=>saved.credits};
};
