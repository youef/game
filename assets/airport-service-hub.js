/* Original fictional public-service campuses for the two airports in Frontier.
 * Not based on any real airport layout. Geometry, doorway bounds and navigation use the same data. */
(function(global){
 'use strict';
 const BASE=4.26,DOOR=4.1;
 const TYPES=[
  {id:'transport',ar:'مركز النقل',en:'TRANSPORT CENTRE',icon:'🚕',desc:'السيارات ومواقف المسافرين',accent:0x216d86,html:'التنقل بين مباني المطار والمواقف والطريق العام.'},
  {id:'services',ar:'خدمات المسافرين',en:'TRAVEL SERVICES',icon:'✈',desc:'معلومات الرحلات ومخطط المطار',accent:0x214a80,html:'استعلم عن حالة طائرة اللعبة، والوجهات المتاحة، ومكان تسجيل المسافرين.'},
  {id:'lounge',ar:'دار الاستراحة',en:'TRAVELLERS’ LOUNGE',icon:'☕',desc:'جلسات مكيفة واستراحة',accent:0x9a6e32,html:'استرح على المقاعد الفعلية داخل الصالة. اقترب من الكنبة واضغط زر الجلوس في اللعبة.'},
  {id:'market',ar:'سوق المسافرين',en:'AIRPORT MARKET',icon:'🛍',desc:'مشروبات ووجبات للسفر',accent:0x317762,html:'اشترِ احتياجات الرحلة من الرصيد نفسه الموجود في المقهى، وتظهر في حقيبة اللاعب.'}
 ];
 const AIRPORTS=Object.freeze({
  home:{name:'مطار عرعر',other:'مطار الواحة الإقليمي',spine:-802,start:-436,end:-366,z:[-409,-381],left:-817,right:-787,terminal:{x:-827,z:-550},parking:{x:-801,z:-435},check:{x:-814,z:-565},road:{x:-834,z:-510}},
  regional:{name:'مطار الواحة الإقليمي',other:'مطار عرعر',spine:887,start:-511,end:-588,z:[-544,-573],left:869,right:905,terminal:{x:891,z:-490},parking:{x:915,z:-480},check:{x:875,z:-504},road:{x:927,z:-490}}
 });
 const buildings=[];
 for(const [site,p] of Object.entries(AIRPORTS))for(let i=0;i<TYPES.length;i++){
  const side=i%2===0?1:-1;buildings.push(Object.freeze({...TYPES[i],site,key:site+'-'+TYPES[i].id,x:side===1?p.left:p.right,z:p.z[Math.floor(i/2)],w:20,d:18,h:6.15,side,base:BASE}));
 }
 const at=(b,u,v)=>({x:b.x+b.side*v,z:b.z-b.side*u});
 const local=(b,x,z)=>({u:(b.z-z)*b.side,v:(x-b.x)*b.side});
 const inside=(b,x,z,inset=0)=>{const {u,v}=local(b,x,z);return Math.abs(u)<b.w/2-inset&&Math.abs(v)<b.d/2-inset};
 const angle=b=>b.side*Math.PI/2;
 const fixtures={
  transport:[[-5,-5,5,2,'desk'],[4,-5,5,2,'desk'],[-7,2,2,4,'bench']],
  services:[[-4,-5,7,2,'desk'],[5,-5,3.4,2,'desk'],[7,2,2,5,'bench']],
  lounge:[[-6,-5,5.0,1.4,'sofa'],[5,-5,5.0,1.4,'sofa'],[-6,.5,5,1.5,'sofa'],[6,.5,4,1.5,'sofa'],[-5,-2,2.7,1.0,'table'],[5,-2,2.7,1,'table']],
  market:[[-5,-5,6,1.8,'desk'],[4,-5,5,1.7,'shelf'],[-7,1.5,2,4.3,'shelf'],[7,1.5,2,4.3,'shelf']]
 };
 const colliders=[],seats=[];
 function rect(b,u,v,w,d,kind='wall'){const q=at(b,u,v);colliders.push({key:b.key,site:b.site,kind,x:q.x,z:q.z,w:d,d:w});}
 for(const b of buildings){
  rect(b,0,-b.d/2,b.w,.32);for(const u of [-b.w/2,b.w/2])rect(b,u,0,.32,b.d);
  const w=(b.w-DOOR)/2;for(const u of [-1,1])rect(b,u*(DOOR/2+w/2),b.d/2,w,.32);
  rect(b,1.1,-1.9,.65,.19,'kiosk');
  for(const [u,v,w,d,type] of fixtures[b.id]){
   rect(b,u,v,w,d,type);
   if(type==='sofa')for(let n=0;n<Math.floor(w);n++){const p=at(b,u-w/2+.65+n,v+.1);seats.push({site:b.site,key:b.key,x:p.x,z:p.z,y:BASE+.65,angle:angle(b),radius:.3,label:b.ar,kind:'lounge'});}
  }
 }
 const weatherShelters=()=>buildings.map(b=>({x:b.x,z:b.z,w:b.d/2,d:b.w/2,base:b.base,h:b.h,weatherHalfExtents:true}));
 const sheltered=(x,y,z)=>buildings.some(b=>inside(b,x,z,-.02)&&y>=b.base-.3&&y<b.base+b.h-.15);
 function collide(p,r=.38,from=null){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
  // Broad phase before the swept wall checks, important for distant world traffic and NPCs.
  const fx=Number.isFinite(from?.x)?from.x:p.x,fz=Number.isFinite(from?.z)?from.z:p.z,
    minX=Math.min(fx,p.x)-r,maxX=Math.max(fx,p.x)+r,minZ=Math.min(fz,p.z)-r,maxZ=Math.max(fz,p.z)+r;
  if(!buildings.some(b=>minX<b.x+b.d/2+.3&&maxX>b.x-b.d/2-.3&&minZ<b.z+b.w/2+.3&&maxZ>b.z-b.w/2-.3))return false;
  let hit=false;
  if(from&&Number.isFinite(from.x)&&Number.isFinite(from.z)){
   const dx=p.x-from.x,dz=p.z-from.z,range=Math.hypot(dx,dz);if(range>1e-6){
    let earliest=1;
    for(const c of colliders){
     const a=c.x-c.w/2-r,b=c.x+c.w/2+r,d=c.z-c.d/2-r,e=c.z+c.d/2+r;
     if(from.x>a&&from.x<b&&from.z>d&&from.z<e)continue;
     let lo=0,hi=earliest;
     for(const [origin,delta,min,max] of [[from.x,dx,a,b],[from.z,dz,d,e]]){
      if(Math.abs(delta)<1e-8){if(origin<=min||origin>=max){lo=2;break;}continue;}
      const h=(min-origin)/delta,k=(max-origin)/delta;lo=Math.max(lo,Math.min(h,k));hi=Math.min(hi,Math.max(h,k));if(lo>hi)break;
     }
     if(lo<=hi&&lo>=0&&lo<earliest){earliest=lo;hit=true;}
    }
    if(hit){const t=Math.max(0,earliest-.015/range);p.x=from.x+dx*t;p.z=from.z+dz*t;}
   }
  }
  for(const c of colliders){if(Math.abs(p.x-c.x)>c.w/2+r||Math.abs(p.z-c.z)>c.d/2+r)continue;
   const dx=p.x-c.x,dz=p.z-c.z,a=c.w/2+r-Math.abs(dx),b=c.d/2+r-Math.abs(dz);
   if(a>0&&b>0){if(a<b)p.x+=dx<0?-a:a;else p.z+=dz<0?-b:b;hit=true}
  }
  return hit;
 }
 function nearSeats(check,S=null){for(const s of seats){if(S&&!inside(buildings.find(b=>b.key===s.key),S.x,S.z,.18))continue;check({...s});}}
 function targetAt(b){const q=at(b,0,b.d/2+2.2);return {...q,label:b.ar};}
 function servicePoint(b){return at(b,0,-1.9);}
 function nearService(S,range=2.6){return buildings.find(b=>inside(b,S.x,S.z,.3)&&Math.abs((S.y??BASE)-BASE)<1.7&&Math.hypot(S.x-servicePoint(b).x,S.z-servicePoint(b).z)<range)||null;}
 function options(b,flight){
  const a=AIRPORTS[b.site],st=flight?.state;
  if(b.id==='transport')return [{label:'مواقف السيارات',...a.parking},{label:'مدخل الطريق العام',...a.road},{label:'مبنى المطار الرئيسي',...a.terminal}];
  if(b.id==='services')return [{label:'تسجيل / ركوب الرحلة',...a.check},{label:'مدخل مبنى المطار',...a.terminal}];
  return buildings.filter(v=>v.site===b.site&&v.key!==b.key).map(targetAt).concat([{label:'المطار الرئيسي',...a.terminal}]);
 }
 function flightStatus(b,flight){
  const s=flight?.state;if(!s)return 'معلومات الرحلات تظهر عند تشغيل نظام الطيران.';
  const atThis=b.site==='home'?s.atGate:s.atRegional;
  if(atThis&&!s.taxi&&s.grounded)return 'الطائرة متوقفة في هذا المطار • وجهتك التالية: '+AIRPORTS[b.site].other;
  if(s.landing||s.parkingHome||s.parkingRegional)return 'الطائرة في مرحلة الوصول داخل اللعبة.';
  if(!s.grounded)return 'الطائرة في الجو • تابع حالة الرحلة من لوحة اللعبة.';
  if(s.taxi)return 'الطائرة تتحرك داخل عالم اللعبة.';
  return 'الطائرة حالياً في المطار الآخر أو في منطقة المواقف.';
 }
 function build(T,parent,doc,site='home',ground=()=>BASE){
  if(!AIRPORTS[site])throw Error('Unknown fictional hub site');
  const G=new T.Group();G.name='Public Service Campus • '+site;parent.add(G);
  const mat=(c,rough=.7,extra={})=>new T.MeshStandardMaterial({color:c,roughness:rough,...extra});
  const wall=mat(0xe3ded0,.83),frame=mat(0x314353,.35,{metalness:.42}),glass=mat(0x7bb7ce,.21,{metalness:.1,transparent:true,opacity:.39,depthWrite:false,side:T.DoubleSide}),roof=mat(0xd8e1e1,.39,{metalness:.55}),floor=mat(0xd8d3c4,.44),wood=mat(0x99714d,.6),light=mat(0xffeed0,.26,{emissive:0xffddb1,emissiveIntensity:.85}),dark=mat(0x1e2d38,.6),leather=mat(0x4a626a,.76),concrete=mat(0xc6bca9,.9),stripe=mat(0xe7f2e8,.75),green=mat(0x637e51,.83),soil=mat(0x9d8768,.9),gold=mat(0xe2b456,.48);
  const archive=global.FrontierAirportSurfaceTextures;
  archive?.apply(T,floor,'floor',{repeatX:5,repeatY:5,tint:0xf7f5ed,normalStrength:.36});
  archive?.apply(T,roof,'metal',{color:false,repeatX:4,repeatY:4});
  global.FrontierAirportVisuals?.material(T,concrete,'concrete',{repeatX:.8,repeatY:.8});archive?.apply(T,concrete,'wet');
  const colors=new Map([['transport',mat(TYPES[0].accent,.47)],['services',mat(TYPES[1].accent,.47)],['lounge',mat(TYPES[2].accent,.52)],['market',mat(TYPES[3].accent,.52)]]);
  const batches=new Map(),geos={box:new T.BoxGeometry(1,1,1),cylinder:new T.CylinderGeometry(.5,.5,1,12),sphere:new T.IcosahedronGeometry(.5,1)};
  function add(g,m,x,y,z,w,h,d,ry=0){const key=g.uuid+'|'+m.uuid;const a=batches.get(key)||{g,m,v:[]};a.v.push([x,y,z,w,h,d,ry]);batches.set(key,a);}
  function box(m,x,y,z,w,h,d,ry=0){add(geos.box,m,x,y,z,w,h,d,ry);}
  function board(b,u,y,v,ar,en,w,h,bg='#162e42'){
   if(!doc?.createElement)return;const c=doc.createElement('canvas');c.width=768;c.height=192;const ctx=c.getContext?.('2d');if(!ctx)return;
   ctx.fillStyle=bg;ctx.fillRect(0,0,768,192);ctx.fillStyle='#d7b36d';ctx.fillRect(0,0,7,192);ctx.fillRect(0,188,768,4);
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#f5f7f5';ctx.font='bold 55px Arial';ctx.fillText(ar,384,65,730);ctx.fillStyle='#f1d6a9';ctx.font='33px Arial';ctx.fillText(en,384,141,730);
   const tx=new T.CanvasTexture(c);tx.encoding=T.sRGBEncoding;const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));const p=at(b,u,v);mesh.position.set(p.x,y,p.z);mesh.rotation.y=angle(b);mesh.name='Bilingual public signage • '+b.key;G.add(mesh);
  }
  const p=AIRPORTS[site],pathLength=Math.abs(p.end-p.start);
  // Flush pedestrian spine joining existing public pavement/parking to the service buildings.
  box(concrete,p.spine,BASE+.018,(p.start+p.end)/2,7.2,.038,pathLength+2);
  box(stripe,p.spine,BASE+.043,(p.start+p.end)/2,.16,.012,pathLength);
  for(const z of p.z)box(concrete,p.spine,BASE+.023,z,Math.abs(p.right-p.left),.046,4.8);
  if(site==='regional')box(concrete,891,BASE+.018,-510,14,.04,4.5);
  for(const z of p.z){
   for(const side of [-1,1]){const x=p.spine+side*2.85;box(frame,x,BASE+2.0,z+7,.16,4,.16);box(light,x,BASE+4.04,z+7,1.0,.18,.35);}
  }
  // Each building has a true open foyer. The full visible wall segments match rect() above.
  for(const b of buildings.filter(q=>q.site===site)){
   const y=Number.isFinite(ground?.(b.x,b.z))?ground(b.x,b.z):BASE,accent=colors.get(b.id);
   const loc=(m,u,h,v,w,hh,d,geo=geos.box)=>{const q=at(b,u,v);add(geo,m,q.x,y+h,q.z,w,hh,d,angle(b))};
   const B=(m,u,h,v,w,hh,d)=>loc(m,u,h,v,w,hh,d);
   B(floor,0,.018,0,b.w,.036,b.d);
   B(concrete,0,.016,b.d/2+1.7,b.w+1.2,.032,3.4);
   B(wall,0,2.75,-b.d/2,b.w,5.5,.32);
   for(const u of [-b.w/2,b.w/2]){
    B(wall,u,.7,0,.32,1.4,b.d);B(wall,u,4.99,0,.32,1.04,b.d);B(frame,u,2.9,-b.d/2+.28,.31,4.8,.55);B(frame,u,2.9,b.d/2-.28,.31,4.8,.55);
    B(glass,u,2.93,0,.14,3.26,b.d-.9);
    for(let v=-7;v<=7;v+=3.5)B(frame,u,2.9,v,.24,3.6,.11);
   }
   const fw=(b.w-DOOR)/2;
   for(const s of [-1,1]){const u=s*(DOOR/2+fw/2);
    B(wall,u,.43,b.d/2,fw,.86,.32);B(glass,u,2.37,b.d/2,fw,3.02,.13);B(wall,u,4.72,b.d/2,fw,1.5,.32);
    for(let iu=0;iu<3;iu++)B(frame,s*(DOOR/2+iu*fw/2.8),2.38,b.d/2,.17,4.8,.35);
   }
   B(frame,0,4.45,b.d/2,DOOR+.24,2.13,.48);
   for(const u of [-DOOR/2,DOOR/2])B(accent,u,1.8,b.d/2,.24,3.6,.6);
   B(roof,0,5.72,0,b.w+.75,.44,b.d+.7);
   B(accent,0,5.79,b.d/2+.45,b.w+.92,.43,.27);
   B(frame,0,4.58,b.d/2+1.15,b.w-.7,.27,2.65);
   B(light,0,4.40,b.d/2+2.0,b.w-1.2,.10,.18);
   // Varied architectural roof profiles / materials with enclosed weather shelter.
   if(b.id==='transport'){
    const shape=new T.Shape();for(let i=0;i<=24;i++){let x=-10.45+i*20.9/24,h=5.88+1.35*Math.cos(x/10.45*Math.PI/2);i?shape.lineTo(x,h):shape.moveTo(x,h);}
    for(let i=24;i>=0;i--){let x=-10.45+i*20.9/24,h=5.63+1.35*Math.cos(x/10.45*Math.PI/2);shape.lineTo(x,h);}shape.closePath();
    const cap=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:b.d+.8,bevelEnabled:false}),roof);const q=at(b,0,-b.d/2-.4);cap.position.set(q.x,y,q.z);cap.rotation.y=angle(b);G.add(cap);
   }else if(b.id==='services'){B(roof,0,6.14,-1.8,b.w-3.6,.42,b.d-4.1);B(glass,0,6.35,-1.8,b.w-7.4,.12,4.8);}
   else if(b.id==='lounge'){for(let i=-7;i<=7;i+=1.4)B(wood,i,6.17,3,.22,.22,10.1);}
   else {B(accent,0,6.05,0,b.w-1,.35,b.d-4);}
   for(let u=-8;u<=8;u+=4){B(light,u,5.33,0,.15,.10,b.d-2);B(stripe,u,.04,0,.04,.012,b.d-1);}
   board(b,0,y+5.06,b.d/2+.34,b.ar,b.en,11,1.25);
   board(b,0,y+3.9,-b.d/2+.19,b.ar,b.desc,10,1.4);
   for(const [u,v,w,d,type] of fixtures[b.id]){
    if(type==='desk'){
     B(wood,u,.64,v,w,1.28,d);B(stripe,u,1.30,v,w+.15,.1,d+.13);
     for(let a=-w/2+.9;a<w/2;a+=2.1){B(frame,u+a,1.64,v+.35,.69,.54,.14);B(accent,u+a,1.66,v+.44,.58,.36,.035);B(frame,u+a,1.37,v+.42,.10,.12,.22);}
    }else if(type==='shelf'){
     B(wood,u,.98,v,w,1.96,d);for(const h of [.35,.95,1.55]){B(frame,u,h,v+d/2+.065,w+.03,.09,.14);for(let a=-w/2+.35;a<w/2;a+=.55)B(h===.95?accent:gold,u+a,h+.21,v+d/2+.12,.25,.34,.15);}
    }else if(type==='sofa'||type==='bench'){
     B(frame,u,.28,v,w,.40,d);B(leather,u,.51,v,w,.28,d);B(leather,u,.96,v-d/2+.15,w,.70,.30);
     for(const a of [-w/2,w/2])B(leather,u+a,.78,v,.18,.5,d);
    }else{B(wood,u,.47,v,w,.12,d);for(const a of [-w/2+.15,w/2-.15])B(frame,u+a,.24,v,.09,.48,d-.2);}
   }
   // Actual interaction station is placed at the same point used by proximity logic.
   loc(accent,1.1,.5,-1.9,.42,1.0,.18);loc(light,1.1,1.14,-1.9,.65,.3,.19);
   // Stand beside the kiosk to interact; the actual post has a matching collider.
   for(const u of [-8.5,8.5]){loc(soil,u,.31,b.d/2+1.6,1.35,.62,1.35,geos.cylinder);loc(green,u,.98,b.d/2+1.6,1.16,.95,1.16,geos.sphere);}
   B(gold,0,.049,b.d/2+.65,2.8,.025,.26);
  }
  const M=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),s=new T.Vector3(),axis=new T.Vector3(0,1,0);
  for(const {g,m,v:data} of batches.values()){const mesh=new T.InstancedMesh(g,m,data.length);data.forEach(([x,y,z,w,h,d,ry],i)=>{q.setFromAxisAngle(axis,ry);M.compose(v.set(x,y,z),q,s.set(w,h,d));mesh.setMatrixAt(i,M);});mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;mesh.frustumCulled=false;G.add(mesh);}
  G.userData.hubSite=site;return G;
 }
 function create(c){
  const {T,scene,S,ground=()=>BASE,ready=()=>true}=c,doc=c.doc||global.document;
  let chosen=null,target=null,modal=false,lastBalance=null,lastStatus='';
  const open=doc?.createElement?.('button'),panel=doc?.createElement?.('section'),guide=doc?.createElement?.('div');
  let closeBtn=null,body=null,heading=null,statusEl=null,balanceEl=null,buyButtons=[];
  const style=(el,props)=>Object.assign(el.style,props);
  if(open&&panel&&guide){
   open.id='airportHubInteract';open.type='button';open.hidden=true;style(open,{position:'fixed',bottom:'max(23%, 105px)',left:'50%',transform:'translateX(-50%)',zIndex:'71',background:'#173a4b',color:'#fff',padding:'12px 18px',border:'1px solid #dbbb7d',borderRadius:'14px',font:'bold 15px Arial',boxShadow:'0 4px 20px #0008',touchAction:'manipulation',direction:'rtl'});
   panel.id='airportHubPanel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','خدمات المطار');panel.dir='rtl';style(panel,{position:'fixed',inset:'0',zIndex:'1200',background:'#07131dba',alignItems:'center',justifyContent:'center',padding:'12px',touchAction:'pan-y'});
   const card=doc.createElement('div');style(card,{background:'#112c40',border:'1px solid #d4b57c',borderRadius:'18px',color:'#fff',padding:'18px',width:'min(440px, 95vw)',maxHeight:'85dvh',overflowY:'auto',boxShadow:'0 10px 28px #0009',font:'15px Arial'});
   heading=doc.createElement('h2');style(heading,{margin:'0 0 12px',fontSize:'23px'});
   closeBtn=doc.createElement('button');closeBtn.type='button';closeBtn.textContent='إغلاق ✕';style(closeBtn,{border:'0',borderRadius:'9px',padding:'8px',background:'#325263',color:'#fff',float:'left'});closeBtn.onclick=close;
   body=doc.createElement('div');card.append(closeBtn,heading,body);panel.append(card);
   guide.id='airportHubGuide';guide.hidden=true;style(guide,{position:'fixed',top:'max(11%, 85px)',left:'50%',transform:'translateX(-50%)',zIndex:'69',background:'#102f45e8',border:'1px solid #d7b36d',color:'#fff',borderRadius:'12px',padding:'9px 14px',font:'bold 13px Arial',direction:'rtl',pointerEvents:'none'});
   doc.body.append(open,panel,guide);open.onclick=()=>{const b=ready()&&!c.flight?.()?.active?nearService(S):null;if(b)show(b)};
  }
  const marker=T&&scene?new T.Group():null;
  if(marker){marker.name='Airport campus destination marker';const ring=new T.Mesh(new T.TorusGeometry(.55,.08,8,24),new T.MeshStandardMaterial({color:0xe6b45a,emissive:0xe6b45a,emissiveIntensity:.95}));ring.rotation.x=Math.PI/2;marker.add(ring);const beacon=new T.Mesh(new T.ConeGeometry(.28,.8,12),new T.MeshBasicMaterial({color:0x8ef7dd}));beacon.rotation.z=Math.PI;beacon.position.y=1.2;marker.add(beacon);marker.visible=false;scene.add(marker);}
  function close(){modal=false;chosen=null;if(panel){panel.hidden=true;panel.style.display='none'}c.clear?.();}
  function button(title,fn){const q=doc.createElement('button');q.type='button';q.textContent=title;style(q,{display:'block',width:'100%',border:'1px solid #436377',borderRadius:'8px',background:'#244a5b',color:'#fff',padding:'12px',margin:'7px 0',textAlign:'right',font:'bold 14px Arial',touchAction:'manipulation'});q.onclick=fn;body.append(q);return q}
  function paragraph(t){const e=doc.createElement('p');e.textContent=t;style(e,{margin:'10px 0',color:'#c5e0ea',lineHeight:'1.6'});body.append(e);return e;}
  function setTarget(q){target=q;close();c.msg?.('تم تحديد المسار: '+q.label);return {...q};}
  function show(b){
   if(!b||!ready()||c.flight?.()?.active||nearService(S)?.key!==b.key)return false;
   chosen=b;modal=true;c.clear?.();lastBalance=null;lastStatus='';buyButtons=[];
   if(panel){panel.hidden=false;panel.style.display='flex';heading.textContent=b.icon+' '+b.ar;body.replaceChildren();paragraph(AIRPORTS[b.site].name+' • '+b.html);
    if(b.id==='services'){lastStatus=flightStatus(b,c.flight?.());statusEl=paragraph(lastStatus);global.FrontierVoices?.notify(lastStatus,{group:'airport_services'})}
    if(b.id==='market'){
     balanceEl=paragraph('جاري قراءة الرصيد...');
     for(const item of global.FrontierTerminal?.SHOP||[])buyButtons.push([item,button(item.icon+' '+item.name+' • '+item.price+' عملة',()=>purchase(item.id))]);
    }
    if(b.id!=='market'||!(global.FrontierTerminal?.SHOP||[]).length)paragraph('اختر وجهة لتظهر علامة الإرشاد والمسافة في العالم.');
    for(const q of options(b,c.flight?.()))button('↗ '+q.label,()=>setTarget(q));
    if(target)button('إلغاء الإرشاد',()=>{target=null;close()});
   }
   return true;
  }
  function purchase(id){
   if(!modal||chosen?.id!=='market'||nearService(S)?.key!==chosen.key||!ready())return {ok:false,reason:'اقترب من السوق'};
   const item=(global.FrontierTerminal?.SHOP||[]).find(q=>q.id===id);if(!item||!c.buyFood)return {ok:false,reason:'غير متاح'};
   if((c.foodBalance?.()??0)<item.price){c.msg?.('رصيد غير كافٍ');return {ok:false,reason:'رصيد غير كافٍ'};}
   const result=c.buyFood(id);c.msg?.(result?.ok?'تم شراء '+item.name+' وإضافته للحقيبة':result?.reason||'تعذر إتمام الشراء');lastBalance=null;return result;
  }
  function update(dt,time){
   const b=!modal&&!c.flight?.()?.active&&ready()?nearService(S):null;
   if(open){open.hidden=!b;open.textContent=b?b.icon+' استخدام '+b.ar:''}
   if(modal&&(!ready()||c.flight?.()?.active||nearService(S)?.key!==chosen?.key)){close();}
   if(modal&&chosen?.id==='market'){
    const balance=c.foodBalance?.()??0;if(lastBalance!==balance){lastBalance=balance;if(balanceEl)balanceEl.textContent='رصيدك: '+Math.floor(balance)+' عملة';for(const [item,x] of buyButtons)x.disabled=balance<item.price;}
   }
   if(modal&&chosen?.id==='services'){const line=flightStatus(chosen,c.flight?.());if(lastStatus!==line){lastStatus=line;if(statusEl)statusEl.textContent=line;global.FrontierVoices?.notify(line,{group:'airport_services'});}}
   const distance=target?Math.hypot(S.x-target.x,S.z-target.z):Infinity,visible=!!target&&!c.flight?.()?.active&&distance<480;
   if(marker){marker.visible=visible;if(visible){marker.position.set(target.x,ground(target.x,target.z)+1.3+.16*Math.sin((time||0)*2.7),target.z);}}
   if(guide){guide.hidden=!visible;guide.textContent=visible?'↗ '+target.label+' • '+Math.round(distance)+' م':'';}
   if(target&&distance<2.4){c.msg?.('وصلت إلى '+target.label);target=null;}
  }
  return {update,show,close,purchase,setTarget,get target(){return target},get modal(){return modal}};
 }
 global.FrontierAirportServiceHub=Object.freeze({build,collide,weatherShelters,sheltered,nearSeats,nearService,options,flightStatus,buildings,colliders,servicePoint,at,inside,create});
})(typeof window!=='undefined'?window:globalThis);
