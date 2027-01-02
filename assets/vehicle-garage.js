/* Vehicle Garage: local cosmetic profiles; never changes physics or wheel pivots. */
(function(g){
'use strict';
const ids=['gmc','qafar-truck','nissan','corolla','police-corolla','hilux','blazer','corvette','porsche','kodiak','caprice','gulf-pickup','gulf-suv','gulf-hilux-vigo','trail-bike'];
const Stripe=g.FrontierGulfStripes;
const key='frontier-vehicle-garage-v1',defaults={color:'',finish:'gloss',tint:0,front:0,rear:0,frontText:'',rearText:'',sideText:'',stripeStyle:'',stripeColor:'',stripeAccent:''};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+n)?+n:0));
const clean=s=>typeof s==='string'?[...s.normalize('NFC').replace(/[^\p{L}\p{N}\p{M} ._!+\-]/gu,'')].slice(0,22).join('').trim():'';
const sanitize=(p,id)=>{p=p&&typeof p==='object'?p:{};const bike=id==='trail-bike';return {color:typeof p.color==='string'&&/^#[a-f0-9]{6}$/i.test(p.color)?p.color.toLowerCase():'',finish:['gloss','matte','metallic'].includes(p.finish)?p.finish:'gloss',tint:bike?0:Math.round(clamp(p.tint,0,80)),front:bike?0:Math.round(clamp(p.front,-12,15)),rear:bike?0:Math.round(clamp(p.rear,-12,15)),frontText:bike?'':clean(p.frontText),rearText:bike?'':clean(p.rearText),sideText:clean(p.sideText),...(Stripe?.sanitize(p,id)||{stripeStyle:'',stripeColor:'',stripeAccent:''})}};
function createStorage(storage){let all={},dirty=false;const state={persisted:true};
 function refresh(){if(dirty)return;try{const raw=JSON.parse(storage.getItem(key)||'{}'),next={};for(const id of Object.keys(raw||{}))if(/^[a-z0-9-]{1,32}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id)&&raw[id])next[id]=sanitize(raw[id],id);all=next}catch{state.persisted=false}}
 function write(){try{storage.setItem(key,JSON.stringify(all));dirty=false;state.persisted=true}catch{dirty=true;state.persisted=false}}
 return Object.assign(state,{get(id){refresh();return sanitize(all[id],id)},has(id){refresh();return Object.hasOwn(all,id)},save(id,p){if(!ids.includes(id))return;refresh();all[id]=sanitize(p,id);write();return all[id]},reset(id){if(!ids.includes(id))return;refresh();all[id]=sanitize({},id);write()}})}

const nameOf=m=>String(m.name||'').toLowerCase(),glass=/^(glass|window[s]?|r_glass|d_glass|windshield|other_glasses_than_windshield|windowglass)$/i;
function role(id,m,o){const n=nameOf(m),on=o.name||'';if(/wheel|tyre|tire/i.test(on))return '';
 if(id==='trail-bike')return m.isMeshPhysicalMaterial?'paint':'';
 if(id==='qafar-truck')return /^window glass$/i.test(n)?'glass':/^qafar orange paint$/i.test(n)?'paint':'';
 if(glass.test(n)||id==='hilux'&&n==='01_-_default'||id==='kodiak'&&n==='chevrolet_kodiak_c70_glass_mat')return 'glass';
 if(id==='nissan'&&n==='ddsen'&&/car_body/i.test(on))return 'atlas-nissan';
 if(id==='hilux'&&n==='material_126')return 'atlas-hilux';
 if(id==='kodiak'&&/^chevrolet_kodiak_c70_(cab_)?mat$/.test(n))return 'atlas-kodiak';
 if(id==='gmc'&&/^(fontbody_17|boot_1)$/.test(n))return 'paint';
 if(({corolla:/^(body|door)$/,blazer:/^carpaint(_2)?$/,corvette:/^body_color$/,porsche:/^paint$/,caprice:/^carpaint$/,kodiak:/body|paint|cab.*mat|hood/i}[id]||/paint|body/).test(n)&&!/glass|wheel|tire|interior|light|trim|chrome|rubber/.test(n))return 'paint';
 return '';
}
const states=new WeakMap();
function atlasMaterial(T,m,p,kind){
 const n=m.isMeshLambertMaterial?toStandard(T,m):m.clone(),hex=new T.Color(p.color||'#ffffff').convertSRGBToLinear(),amount=p.color?1:0,tint=p.tint/100,base=m.onBeforeCompile;
 n.onBeforeCompile=function(s,r){if(base)base.call(this,s,r);s.uniforms.garagePaint={value:hex};s.uniforms.garageAmount={value:amount};s.uniforms.garageTint={value:tint};s.fragmentShader='uniform vec3 garagePaint; uniform float garageAmount; uniform float garageTint;\n'+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\n'+
 'float gHi=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b); float gLo=min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b); float gMask='+ (kind==='atlas-hilux'?'(1.0-smoothstep(0.018,0.045,gHi))*step(0.003,gLo)*(1.0-smoothstep(0.003,0.018,gHi-gLo))*(1.0-step(0.78,vUv.y))':kind==='atlas-kodiak'?'smoothstep(0.025,0.12,diffuseColor.r-max(diffuseColor.g,diffuseColor.b))*smoothstep(0.025,0.11,diffuseColor.r)':'smoothstep(0.25,0.56,gLo)*(1.0-smoothstep(0.10,0.27,gHi-gLo))')+'; diffuseColor.rgb=mix(diffuseColor.rgb,garagePaint*mix(0.76,1.0,gHi),gMask*garageAmount);'+(kind==='atlas-nissan'?' diffuseColor.rgb*=1.0-garageTint*0.7*(1.0-smoothstep(0.012,0.07,gHi));':'')+'\n#endif\n');
 };
 n.customProgramCacheKey=()=> 'garage-atlas-v1-'+kind;return n;
}
function toStandard(T,m){const n=new T.MeshStandardMaterial({color:m.color,map:m.map,transparent:m.transparent,opacity:m.opacity,side:m.side,alphaTest:m.alphaTest,vertexColors:m.vertexColors,emissive:m.emissive,roughness:.46,metalness:.08});n.name=m.name;return n}
function paint(T,m,p,kind){let n=kind.startsWith('atlas')?atlasMaterial(T,m,p,kind):m.isMeshLambertMaterial&&kind!=='glass'?toStandard(T,m):m.clone();
 if(kind==='glass'){if(!p.tint)return null;n.color?.multiplyScalar(1-p.tint*.009);if(n.transparent)n.opacity=Math.min(.98,n.opacity+(1-n.opacity)*p.tint*.012);return n}
 if(p.color&&!kind.startsWith('atlas')){n.color?.set(p.color).convertSRGBToLinear();if(n.map){n.map=null}}
 if(p.color||p.finish!=='gloss'){n.roughness=p.finish==='matte'?.79:p.finish==='metallic'?.29:.23;n.metalness=p.finish==='metallic'?.64:.12;if('clearcoat'in n)n.clearcoat=p.finish==='matte'?0:.85}
 return n;
}
function section(T,root,id){
 const st={materials:[],decals:[],modified:[],chassis:null,front:0,rear:0,decalAnchors:new Map(),decalSignature:'',appearanceSignature:''};
 if(id!=='trail-bike'){
 const pivots=root.children.filter(o=>o.userData.frontierWheel);
 if(pivots.length>=4){const children=root.children.filter(o=>!o.userData.frontierWheel);st.chassis=new T.Group();st.chassis.name='Garage cosmetic chassis';root.add(st.chassis);for(const o of children)st.chassis.add(o);const f=pivots.filter(o=>o.userData.frontierWheel.front),r=pivots.filter(o=>!o.userData.frontierWheel.front);st.front=f.reduce((a,o)=>a+o.position.z,0)/f.length;st.rear=r.reduce((a,o)=>a+o.position.z,0)/r.length}
 }
 const holder=st.chassis||root;root.updateMatrixWorld(true);const inv=holder.matrixWorld.clone().invert();
 holder.traverse(o=>{if(!o.isMesh||!o.material)return;const mats=Array.isArray(o.material)?o.material:[o.material];if(mats.some(m=>role(id,m,o)))st.materials.push({o,original:o.material,mats,stripeMatrix:inv.clone().multiply(o.matrixWorld)})});
 states.set(root,st);return st;
}
function decal(T,holder,st,root,id,text,which){
 if(!text||typeof document==='undefined'||id==='trail-bike')return;
 let anchor=st.decalAnchors.get(which);
 if(!anchor){
  root.updateMatrixWorld(true);
  const inverse=root.matrixWorld.clone().invert(),local=new T.Box3(),meshes=[];
  holder.traverse(o=>{if(!o.isMesh||o.userData.garageDecal)return;meshes.push(o);if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();if(o.geometry.boundingBox)local.union(o.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)))});
  const w=local.max.x-local.min.x,h=local.max.y-local.min.y,d=local.max.z-local.min.z;
  if(!(w>.3&&h>.3&&d>.5))return;
  const side=which==='sideText',dir=side?new T.Vector3(-1,0,0):new T.Vector3(0,0,which==='frontText'?-1:1),ray=new T.Raycaster();
  const forward=dir.clone().transformDirection(root.matrixWorld),normalMatrix=new T.Matrix3();let hit;
  for(const y of (side?[.56,.48,.64]:[.77,.70,.83,.64,.88])){
   const pos=side?new T.Vector3(local.max.x+2,local.min.y+h*y,local.min.z+d*.50):new T.Vector3(0,local.min.y+h*y,which==='frontText'?local.max.z+2:local.min.z-2);
   ray.set(pos.applyMatrix4(root.matrixWorld),forward);const hits=ray.intersectObjects(meshes,false);const glazing=hits.find(k=>role(id,Array.isArray(k.object.material)?k.object.material[k.face.materialIndex]:k.object.material,k.object)==='glass');hit=side?hits[0]:glazing||hits[0];if(hit)break
  }
  if(!hit)return;
  const normal=hit.face.normal.clone().applyMatrix3(normalMatrix.getNormalMatrix(hit.object.matrixWorld)).normalize();if(normal.dot(forward)>0)normal.negate();
  const n=normal.clone().transformDirection(holder.matrixWorld.clone().invert()),up=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(up,n).normalize(),yaxis=new T.Vector3().crossVectors(n,x).normalize();if(x.lengthSq()<.01)return;
  const width=Math.min(side?d*.28:w*.69,1.25);
  anchor={width,height:width*.195,position:holder.worldToLocal(hit.point.clone().addScaledVector(normal,.017)),rotation:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,yaxis,n))};
  st.decalAnchors.set(which,anchor);
 }
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=100;const ctx=canvas.getContext('2d');if(!ctx)return;ctx.font='bold 62px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#101923';ctx.lineWidth=5;ctx.fillStyle='#fff';ctx.strokeText(text,256,50,488);ctx.fillText(text,256,50,488);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace||'srgb';if('encoding'in tex&&T.sRGBEncoding)tex.encoding=T.sRGBEncoding;
 const material=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
 const mesh=new T.Mesh(new T.PlaneGeometry(anchor.width,anchor.height),material);mesh.userData.garageDecal=true;mesh.renderOrder=5;mesh.position.copy(anchor.position);mesh.quaternion.copy(anchor.rotation);holder.add(mesh);st.decals.push(mesh);
}

function apply(T,root,id,raw){
 if(!root||!ids.includes(id))return null;const p=sanitize(raw,id),signature=JSON.stringify(p);const st=states.get(root)||section(T,root,id);if(st.signature===signature)return p;st.signature=signature;
 const appearanceSignature=JSON.stringify([p.color,p.finish,p.tint,p.stripeStyle,p.stripeColor,p.stripeAccent]);if(st.appearanceSignature!==appearanceSignature){st.appearanceSignature=appearanceSignature;for(const m of st.modified)m.dispose();st.modified=[];
 for(const {o,original,mats,stripeMatrix} of st.materials){const updated=mats.map(m=>{const kind=role(id,m,o),useStripe=!!p.stripeStyle&&Stripe?.eligible(id,kind,m);if(!kind||(!useStripe&&(kind==='glass'?!p.tint:kind==='atlas-nissan'?!p.color&&!p.tint&&p.finish==='gloss':!p.color&&p.finish==='gloss')))return m;const n=paint(T,m,p,kind);if(!n)return m;if(useStripe)Stripe.attach(T,n,p,id,kind,stripeMatrix);st.modified.push(n);return n});o.material=Array.isArray(original)?updated:updated[0]}}
 const decalSignature=JSON.stringify([p.frontText,p.rearText,p.sideText]);
 const holder=st.chassis||root;
 if(st.chassis){const f=p.front/100,r=p.rear/100,span=st.front-st.rear||2;st.chassis.rotation.x=-Math.atan2(f-r,span);st.chassis.position.y=(r*st.front-f*st.rear)/span}
 if(st.decalSignature!==decalSignature){for(const mesh of st.decals){mesh.parent?.remove(mesh);mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose()}st.decals=[];st.decalSignature=decalSignature;for(const which of ['frontText','rearText','sideText'])decal(T,holder,st,root,id,p[which],which)}
 return p;
}
const catalog=()=>new Map([
 ['gmc',['جي إم سي',null,'GMC']],['qafar-truck',['وانيت قفار',null,'QAFAR Pickup']],['nissan',['نيسان',null,'Nissan']],['corolla',['تويوتا كورولا',null,'Toyota Corolla']],['police-corolla',['كورولا دورية قفار',null,'QAFAR Patrol Corolla']],['hilux',['تويوتا هايلكس 2014 غمارتين',null,'Toyota Hilux 2014 Double Cab']],['gulf-hilux-vigo',['تويوتا هايلكس فيغو 2009 غمارة',null,'Toyota Hilux Vigo 2009 Single Cab']],['blazer',['شيفروليه بليزر',null,'Chevrolet Blazer']],['corvette',['شيفروليه كورفيت',null,'Chevrolet Corvette']],['porsche',['بورش 911',null,'Porsche 911']],['kodiak',['شيفروليه كودياك',null,'Chevrolet Kodiak']],['caprice',['شيفروليه كابرس 2013',null,'Chevrolet Caprice 2013']],['gulf-pickup',['بيك أب غمارتين – البر',null,'Crew-Cab Desert Pickup']],['gulf-suv',['دفع رباعي – الرحلات',null,'Touring SUV']],['trail-bike',['دراجة جبلية',null,'Mountain bike']]
 ]);
 g.FrontierVehicleGarage={ids,catalog,register:id=>{if(typeof id==='string'&&/^[a-z0-9-]{1,32}$/.test(id)&&!ids.includes(id))ids.push(id)},defaults,sanitize,createStorage,apply,role,stripes:Stripe};
})(typeof window!=='undefined'?window:globalThis);
(function(g){
'use strict';
const G=g.FrontierVehicleGarage;
G.render=function(body,api){
 const {catalog,store,S={},summon,applySaved=()=>{},pregame=false}=api,en=g.GameI18n?.get?.()==='en',tr=(a,b)=>en?b:a;
 const wrap=document.createElement('section');wrap.className='vg-panel vg-studio';wrap.dir=en?'ltr':'rtl';body.append(wrap);
 const put=(parent,tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;parent.append(x);return x};
 const button=(parent,label,fn,cls='')=>{const b=put(parent,'button',cls,label);b.type='button';b.onclick=fn;return b};
 const glyphs={cube:'M3 7l9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10',paint:'M12 2c-1 5-7 9-7 13a7 7 0 0 0 14 0c0-4-6-8-7-13z',glass:'M3 5h18l-2 14H5zm4 3h4',susp:'M3 17h18M5 12h14M7 7h10M12 3v4m0 10v4',text:'M5 6h14M12 6v13m-4 0h8',stripe:'M3 18 21 6M3 13 16 4M8 20 21 12',reset:'M3 12a9 9 0 1 1 3 6M3 5v7h7',orbit:'M12 3a9 9 0 1 1-9 9M4 5v6h6',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',play:'m5 5 7 7-7 7m8-14 7 7-7 7',back:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5'};
 function icon(k){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',glyphs[k]);s.append(p);return s}
 let id=catalog.has(S.car?.modelId)?S.car.modelId:catalog.has(api.selected)?api.selected:'gmc',p=store.get(id),preview=null,active='paint',editing=false;
 const head=put(wrap,'div','vg-header');const heading=put(head,'div','vg-head-main');put(heading,'span','vg-kicker','QAFAR • CUSTOM STUDIO');put(heading,'h2','',tr('كراج السيارات','Vehicle Garage'));const topActions=put(head,'div','vg-top-actions');if(api.close){const exit=button(topActions,tr('رجوع','Back'),()=>{preview?.dispose();api.close()},'vg-exit-button');exit.prepend(icon('back'));exit.setAttribute('aria-label',tr('إغلاق الكراج','Close garage'))}const badge=put(topActions,'span','vg-header-badge');badge.append(icon('cube'));put(badge,'span','',catalog.size+' '+tr('مركبات','vehicles'));
 const editButton=button(topActions,tr('تعديل','Customize'),()=>toggleEdit(!editing),'vg-edit-button');editButton.prepend(icon('paint'));editButton.setAttribute('aria-pressed','false');
 const launchButton=button(topActions,tr('انطلق','Play'),()=>launch(),'vg-launch-button');launchButton.append(icon('play'));
 launchButton.title=pregame?tr('حفظ التعديلات والانتقال إلى دخول العالم','Save tuning and continue to world entry'):tr('حفظ واستدعاء السيارة داخل العالم','Save and summon this vehicle');
 const layout=put(wrap,'div','vg-layout'),view=put(layout,'section','vg-view'),controls=put(layout,'section','vg-controls');
 const hero=put(view,'div','vg-hero');const surface=put(wrap,'div','vg-preview vg-full-stage');const img=put(surface,'img','vg-preview-img');img.alt='';
 const overlay=put(hero,'div','vg-hero-over');const vehicleName=put(overlay,'h3','');const vehicleSub=put(overlay,'small','');const live=put(hero,'span','vg-live-badge',tr('تجهيز النموذج','Loading model'));live.setAttribute('role','status');
 const spec=put(hero,'aside','vg-live-spec');spec.setAttribute('aria-label',tr('أبعاد المجسم الفعلية','Actual model dimensions'));const specRows=new Map();for(const [key,label] of [['length',tr('الطول','Length')],['width',tr('العرض','Width')],['height',tr('الارتفاع','Height')]]){const row=put(spec,'div','vg-spec-row');put(row,'strong','vg-spec-label',label);const track=put(row,'i','vg-spec-track');const fill=put(track,'i','vg-spec-fill');const value=put(row,'span','vg-spec-value','—');specRows.set(key,{fill,value})}const specFinish=put(spec,'div','vg-spec-finish','');
 const camera=put(hero,'div','vg-camera');const viewButtons=[];const doorButton=button(camera,tr('الأبواب','Doors'),()=>{const open=preview?.doors?.();doorButton.setAttribute('aria-pressed',String(!!open))});doorButton.hidden=true;doorButton.dataset.view='doors';doorButton.title=tr('فتح أو إغلاق الأبواب الأربعة','Open or close all four doors');
 for(const [key,label] of [['front',tr('أمامي','Front')],['side',tr('جانبي','Side')]]){const b=button(camera,label,()=>{preview?.view(key);for(const x of viewButtons)x.setAttribute('aria-pressed',String(x===b))});b.setAttribute('aria-label',label);b.dataset.view=key;b.setAttribute('aria-pressed','false');viewButtons.push(b)}
 const details=put(view,'div','vg-details');const drag=put(details,'span','vg-drag');drag.append(icon('orbit'));put(drag,'span','',tr('اسحب للتدوير · قرّب بإصبعين','Drag to orbit · pinch to zoom'));const meter=put(details,'span','vg-meter');const chip=put(meter,'span','vg-swatch');const summary=put(meter,'span','');
 const rail=put(view,'div','vg-rail vg-picker');rail.setAttribute('role','group');rail.setAttribute('aria-label',tr('تبديل المركبة','Switch vehicle'));rail.dir='ltr';
 const thumbs=put(view,'div','vg-thumb-strip');thumbs.setAttribute('role','group');thumbs.setAttribute('aria-label',tr('مركبات قريبة في القائمة','Nearby vehicles in catalog'));thumbs.dir='ltr';
 const carIds=[...catalog.keys()];
 function cycle(step){const i=Math.max(0,carIds.indexOf(id));switchCar(carIds[(i+step+carIds.length)%carIds.length])}
 const previous=button(rail,'',()=>cycle(-1),'vg-cycle vg-cycle-prev');previous.append(icon('left'));previous.setAttribute('aria-label',tr('المركبة السابقة','Previous vehicle'));previous.title=tr('المركبة السابقة','Previous vehicle');
 const pickerInfo=put(rail,'div','vg-picker-info');pickerInfo.setAttribute('aria-live','polite');pickerInfo.setAttribute('aria-atomic','true');const pickerName=put(pickerInfo,'strong','vg-picker-name');pickerName.dir='auto';const pickerIndex=put(pickerInfo,'span','vg-picker-index');pickerIndex.dir='ltr';
 const next=button(rail,'',()=>cycle(1),'vg-cycle vg-cycle-next');next.append(icon('right'));next.setAttribute('aria-label',tr('المركبة التالية','Next vehicle'));next.title=tr('المركبة التالية','Next vehicle');
 function gallery(){thumbs.replaceChildren();const current=carIds.indexOf(id);for(const offset of [-2,-1,0,1,2]){const k=carIds[(current+offset+carIds.length)%carIds.length],entry=catalog.get(k),b=button(thumbs,'',()=>switchCar(k),'vg-thumb');b.setAttribute('aria-label',tr(entry[0],entry[2]));b.setAttribute('aria-pressed',String(k===id));if(k==='police-corolla'){b.append(icon('cube'));put(b,'span','vg-thumb-police',tr('دورية','Patrol'))}else{const pic=put(b,'img','');pic.src='./assets/showroom/'+k+'.webp?v=hilux20';pic.alt='';pic.loading='lazy';pic.decoding='async'}}}
 wrap.addEventListener('keydown',e=>{if(editing||e.target?.closest?.('input,textarea,select,[contenteditable=true]')||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();e.stopPropagation();cycle(e.key==='ArrowLeft'?-1:1)},true);
 const controlHead=put(controls,'div','vg-control-head');put(controlHead,'strong','',tr('تخصيص المركبة','Customize vehicle'));const saveHint=put(controlHead,'small','',pregame?tr('الحفظ للاستخدام داخل العالم','Save for use in the world'):tr('تعديل المظهر فقط','Cosmetic changes only'));
 const nav=put(controls,'div','vg-nav');nav.setAttribute('role','group');nav.setAttribute('aria-label',tr('أقسام التعديل','Tuning categories'));const tabs=new Map();
 for(const [key,label] of [['paint',tr('الطلاء','Paint')],['glass',tr('الزجاج','Glass')],['susp',tr('الارتفاع','Height')],['text',tr('الكتابة','Decals')],['stripe',tr('الخطوط','Stripes')]]){const b=button(nav,'',()=>{active=key;renderForm()});b.append(icon(key));put(b,'span','',label);b.dataset.tab=key;tabs.set(key,b)}
 const form=put(controls,'div','vg-form');const status=put(controls,'p','vg-status','');status.setAttribute('role','status');
 const actions=put(controls,'div','vg-actions');controls.hidden=true;wrap.classList.add('vg-browse');
 const savedMessage=()=>store.persisted===false?tr('لم يُحفظ بشكل دائم؛ التخزين غير متاح','Storage unavailable; not saved permanently'):pregame?tr('محفوظ · يُطبّق عند الاستدعاء داخل اللعب','Saved · applied on summon in the game'):tr('تم الحفظ للمركبة','Saved for this vehicle');
 const save=button(actions,tr('✓ حفظ التعديلات','✓ Save tuning'),()=>{p=store.save(id,p)||p;applySaved(id);status.textContent=savedMessage();update()},'vg-primary');
 button(actions,tr('رجوع للمعرض','Back to showroom'),()=>toggleEdit(false),'vg-back');

 const reset=button(actions,'',()=>{store.reset(id);p=store.get(id);applySaved(id);renderForm();update();status.textContent=store.persisted===false?savedMessage():tr('استعيد مظهر المصنع','Factory appearance restored')},'vg-reset');reset.append(icon('reset'));reset.setAttribute('aria-label',tr('استعادة المصنع','Factory reset'));reset.title=tr('استعادة المصنع','Factory reset');
 function update(){chip.style.background=p.color||'#a9b8c4';summary.textContent=(p.color||tr('لون المصنع','Factory'))+' · '+(p.finish==='matte'?tr('مطفي','Matte'):p.finish==='metallic'?tr('معدني','Metallic'):tr('لامع','Gloss'));specFinish.textContent=summary.textContent;preview?.update(p)}
 function slider(parent,label,key,min,max,unit,aria){const l=put(parent,'label','vg-range');const top=put(l,'span','vg-range-label');put(top,'span','',label);const out=put(top,'output','',p[key]+unit);const input=put(l,'input','');input.type='range';input.min=min;input.max=max;input.step=1;input.value=p[key];input.setAttribute('aria-label',aria||label);input.oninput=()=>{p[key]=+input.value;out.textContent=p[key]+unit;update()};return {input,out}}
 function group(label,note){const f=put(form,'fieldset','vg-group');put(f,'legend','',label);if(note)put(f,'small','vg-note',note);return f}
 function renderForm(){form.replaceChildren();if(id==='trail-bike'&&active!=='paint'||active==='stripe'&&!G.stripes?.supports(id))active='paint';nav.classList.toggle('vg-five-tabs',!!G.stripes?.supports(id));nav.classList.toggle('vg-single-tab',id==='trail-bike');for(const [key,b] of tabs){b.hidden=key==='stripe'&&!G.stripes?.supports(id);b.disabled=id==='trail-bike'&&key!=='paint';if(id==='trail-bike'&&key!=='paint')b.hidden=true;b.setAttribute('aria-pressed',String(active===key))}
  if(active==='paint'){
   const paint=group(tr('لون الهيكل','Body paint'),tr('اختر لوناً أو أنشئ لونك الخاص','Choose a preset or your own color'));
   const colors=put(paint,'div','vg-palette'),swatches=[];
   const selectColor=c=>{p.color=c;picker.value=c||'#b5c1c6';for(const b of swatches)b.setAttribute('aria-pressed',String(b.dataset.color===c));update()};
   for(const [c,label] of [['#f5f5f4',tr('أبيض','White')],['#171c23',tr('أسود','Black')],['#a9b6bf',tr('فضي','Silver')],['#b71d37',tr('أحمر','Red')],['#175b9b',tr('أزرق','Blue')],['#23674f',tr('أخضر','Green')],['#d5a448',tr('ذهبي','Gold')],['#d0bd98',tr('رملي','Sand')]]){const b=button(colors,'',()=>selectColor(c));b.dataset.color=c;b.style.background=c;b.style.setProperty('--vg-paint',c);b.setAttribute('aria-label',label);b.setAttribute('aria-pressed',String(p.color===c));swatches.push(b)}
   const custom=put(paint,'label','vg-custom');put(custom,'span','',tr('لون مخصص','Custom color'));const picker=put(custom,'input','vg-color');picker.type='color';picker.value=p.color||'#b5c1c6';picker.setAttribute('aria-label',tr('لون مخصص','Custom color'));picker.oninput=()=>selectColor(picker.value);
   button(paint,tr('لون المصنع','Factory color'),()=>selectColor(''),'vg-secondary');
   const finish=group(tr('خامة الطلاء','Paint finish')),finishes=put(finish,'div','vg-finishes');
   for(const [v,label] of [['gloss',tr('لامع','Gloss')],['matte',tr('مطفي','Matte')],['metallic',tr('معدني','Metallic')]]){const b=button(finishes,'',()=>{p.finish=v;for(const e of finishes.children)e.setAttribute('aria-pressed',String(e===b));update()});b.dataset.finish=v;const sample=put(b,'i','vg-finish-sample '+v);put(b,'span','',label);b.setAttribute('aria-pressed',String(v===p.finish))}
  }else if(active==='glass'){
   const gr=group(tr('تظليل النوافذ','Window tint'),tr('درجة التظليل داخل اللعبة','In-game tint level'));
   const sg=slider(gr,tr('درجة التظليل','Tint level'),'tint',0,80,'%');
   const presets=put(gr,'div','vg-segments');for(const [n,l] of [[0,tr('صافي','Clear')],[30,tr('خفيف','Light')],[55,tr('متوسط','Medium')],[80,tr('داكن','Dark')]])button(presets,l,()=>{p.tint=n;sg.input.value=n;sg.out.textContent=n+'%';update()});
  }else if(active==='susp'){
   const gr=group(tr('ارتفاع الهيكل','Ride height'),tr('تعديل بصري دون تغيير القيادة والتصادم','Visual only; driving and collision unchanged'));
   if(id==='qafar-truck')button(gr,tr('إمالة مقعد السائق','Driver seat recline'),()=>preview?.recline?.(),'vg-segments');
   const f=slider(gr,tr('المقدمة','Front'),'front',-12,15,' cm'),r=slider(gr,tr('المؤخرة','Rear'),'rear',-12,15,' cm');
   const presets=put(gr,'div','vg-segments');const set=(a,b)=>{p.front=a;p.rear=b;f.input.value=a;r.input.value=b;f.out.textContent=a+' cm';r.out.textContent=b+' cm';update()};
   button(presets,tr('منخفض','Low'),()=>set(-10,-10));button(presets,tr('قياسي','Stock'),()=>set(0,0));button(presets,tr('مرتفع','Raised'),()=>set(12,12));button(gr,tr('موازنة الارتفاع','Balance ride height'),()=>{const h=Math.round((p.front+p.rear)/2);set(h,h)},'vg-secondary');
  }else if(active==='stripe'){
   const gr=group(tr('خطوط البيك أب الخليجية','Gulf pickup stripes'),tr('ثمانية تصاميم أصلية متعددة الطبقات · على الجانبين','Eight original layered designs · applied on both sides'));
   const cards=put(gr,'div','vg-stripe-kits');const all=G.stripes.kits;
   const choose=key=>{p.stripeStyle=key;p.stripeColor='';p.stripeAccent='';renderForm();update();preview?.view('side');preview?.zoom(.16);for(const b of viewButtons)b.setAttribute('aria-pressed',String(b.dataset.view==='side'))};
   for(const [key,kit] of [['',null],...Object.entries(all)]){
    const b=button(cards,'',()=>choose(key),'vg-stripe-card');b.dataset.stripe=key||'none';b.setAttribute('aria-pressed',String(p.stripeStyle===key));
    if(kit){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 55 1000 155');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');const mix=(color,to,t)=>{const v=parseInt(color.slice(1),16),q=parseInt(to.slice(1),16);return '#'+[16,8,0].map(shift=>Math.round(((v>>shift)&255)*(1-t)+((q>>shift)&255)*t).toString(16).padStart(2,'0')).join('')};const primary=p.stripeStyle===key?p.stripeColor||kit.color:kit.color,accent=p.stripeStyle===key?p.stripeAccent||kit.accent:kit.accent;const colors={primary,accent,shadow:mix(primary,'#000000',.39),highlight:mix(accent,'#f1eee1',.58),cut:p.stripeStyle===key?'#494334':'#203a49'};for(const l of kit.layers){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',l.path);path.setAttribute('fill',colors[l.role]);svg.append(path)}b.append(svg)}else put(b,'span','vg-stripe-none','—');
    put(b,'span','',kit?tr(kit.ar,kit.en):tr('بدون خط','No stripe'));
   }
   if(p.stripeStyle){const kit=all[p.stripeStyle],palette=put(gr,'div','vg-stripe-colors');
    for(const [field,label,fallback] of [['stripeColor',tr('لون الخط','Stripe color'),kit.color],['stripeAccent',tr('لون الحافة','Accent color'),kit.accent]]){
     const l=put(palette,'label','vg-custom');put(l,'span','',label);const picker=put(l,'input','vg-color');picker.type='color';picker.value=p[field]||fallback;picker.setAttribute('aria-label',label);picker.oninput=()=>{p[field]=picker.value;update()}
    }
   }
  }else{
   const gr=group(tr('كتابات الهيكل والزجاج','Body & glass decals'),tr('حتى ٢٢ حرفاً لكل موضع','Up to 22 characters per position'));
   for(const [key,label] of [['frontText',tr('الزجاج الأمامي','Front windshield')],['rearText',tr('الزجاج الخلفي','Rear windshield')],['sideText',tr('جانب الهيكل','Body side')]]){const l=put(gr,'label','vg-letter',label);const input=put(l,'input','');input.type='text';input.maxLength=22;input.value=p[key];input.placeholder=tr('اكتب هنا','Type here');input.oninput=()=>{p[key]=input.value;update()}}
  }
 }
 function toggleEdit(next){editing=!!next;wrap.classList.toggle('vg-browse',!editing);wrap.classList.toggle('vg-edit',editing);controls.hidden=!editing;thumbs.hidden=editing;editButton.setAttribute('aria-pressed',String(editing));editButton.querySelector('span')?.remove();editButton.replaceChildren(icon(editing?'reset':'paint'),document.createTextNode(editing?tr('عرض','Showroom'):tr('تعديل','Customize')));if(editing){renderForm();tabs.get(active)?.focus({preventScroll:true})}else editButton.focus({preventScroll:true});requestAnimationFrame(syncStage)}
 function launch(){p=store.save(id,p)||p;applySaved(id);if(store.persisted===false){status.textContent=savedMessage();toggleEdit(true);return}if(pregame){preview?.dispose();(api.launch||api.close)?.()}else if(!summon?.(id)){toggleEdit(true);status.textContent=tr('حُفظت التعديلات، الاستدعاء غير متاح الآن','Saved; summon unavailable')}}
 function notify(state,actual,metrics){hero.dataset.state=state;hero.dataset.loadedVehicle=state==='ready'&&typeof actual==='string'?actual:'';img.hidden=state==='ready';live.textContent=state==='ready'?tr('معاينة 3D مباشرة','LIVE 3D'):state==='loading'?tr('جارٍ تحميل المجسم','LOADING MODEL'):tr('صورة المجسم · المعاينة غير متاحة','MODEL IMAGE · 3D UNAVAILABLE');for(const [key,row] of specRows){const value=metrics?.[key];row.value.textContent=Number.isFinite(value)?value.toFixed(1)+' '+tr('م','m'):'—';row.fill.style.setProperty('--vg-spec-level',Number.isFinite(value)?Math.min(100,value/(key==='length'?8:4)*100)+'%':'0%')}}
 function switchCar(key){if(!catalog.has(key))return;id=key;doorButton.hidden=id!=='qafar-truck';doorButton.setAttribute('aria-pressed','false');api.onSelect?.(id);p=store.get(id);const [label,proto,english]=catalog.get(id);vehicleName.textContent=tr(label,english);vehicleSub.textContent=en?tr('',label):english;if(id==='gulf-hilux-vigo'){vehicleSub.append(document.createTextNode(' · '));const credit=document.createElement('a');credit.href='https://sketchfab.com/3d-models/2009-toyota-hilux-vigo-tuned-78f9605c7a5e48d4ac3bbaae94536d02';credit.target='_blank';credit.rel='noopener noreferrer';credit.textContent='Ayo850850 · CC BY 4.0';vehicleSub.append(credit)}img.src='./assets/showroom/'+(id==='police-corolla'?'corolla':id)+'.webp?v=hilux20';img.alt=id==='police-corolla'?tr('صورة مرجعية لكورولا','Corolla reference photo'):tr(label,english);pickerName.textContent=tr(label,english);pickerIndex.textContent=String(carIds.indexOf(id)+1).padStart(2,'0')+' / '+String(carIds.length).padStart(2,'0');wrap.dataset.selectedVehicle=id;gallery();status.textContent='';for(const b of viewButtons)b.setAttribute('aria-pressed','false');renderForm();update();notify('loading',id);img.hidden=false;if(preview)preview.show(id,p,proto);else notify('fallback')}
 // The live canvas spans the scene plus the two overlay bands. Resize from
 // the actual responsive layout, not hard-coded header heights. The editing
 // panel and carousel remain separate opaque interaction surfaces.
 // The scene extends under the header, picker and (on wide screens) the
 // tuning panel. The camera targets the separate, genuinely unobstructed
 // hero rectangle. On portrait the panel scrolls below the scene.
 function syncStage(){
  if(!wrap.isConnected)return;
  const w=wrap.getBoundingClientRect(),h=hero.getBoundingClientRect(),panel=controls.getBoundingClientRect(),d=details.getBoundingClientRect();
  if(h.width<1||h.height<1||w.width<1)return;
  const sidePanel=editing&&panel.width>0&&panel.left>=h.right-2&&panel.top<h.bottom;
  const fullHeight=(!editing||sidePanel)?w.height:Math.min(w.height,Math.max(h.bottom,d.bottom)-w.top+6);
  Object.assign(surface.style,{left:'0px',top:'0px',width:w.width+'px',height:fullHeight+'px'});
  const wideBrowse=!editing&&window.innerWidth>760&&h.width>=640&&h.height>=160;
  const edge=wideBrowse?Math.min(105,h.width*.11):Math.min(7,h.width*.015),vertical=0,bottomReserve=editing?Math.min(24,h.height*.09):0;
  surface.dataset.fitWidth=String(Math.max(1,h.width-2*edge));surface.dataset.fitHeight=String(Math.max(1,h.height-2*vertical-bottomReserve+(editing?10:18)));
  surface.dataset.fitCenterX=String(h.left-w.left+h.width/2);surface.dataset.fitCenterY=String(h.top-w.top+h.height/2-bottomReserve/2);
  surface.style.setProperty('--vg-fit-width',(h.width-2*edge)+'px');surface.style.setProperty('--vg-fit-left',(h.left-w.left+edge)+'px');
  wrap.classList.add('vg-stage-ready');preview?.layout?.()
 }
 const stageResize=new ResizeObserver(syncStage);for(const area of [wrap,head,hero,details,rail,thumbs,controls])stageResize.observe(area);
 const stageCleanup=new MutationObserver(()=>{if(!wrap.isConnected){stageResize.disconnect();stageCleanup.disconnect()}});stageCleanup.observe(document.body,{childList:true,subtree:true});syncStage();
 // The preview is initialized when this panel actually opens, never when the lobby first loads.
 if(g.FrontierGaragePreview)preview=g.FrontierGaragePreview.create(surface,notify);
 else notify('fallback');
 switchCar(id);
}
})(typeof window!=='undefined'?window:globalThis);
