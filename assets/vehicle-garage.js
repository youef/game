/* Vehicle Garage: local cosmetic profiles; never changes physics or wheel pivots. */
(function(g){
'use strict';
const ids=['gmc','nissan','corolla','hilux','blazer','corvette','porsche','kodiak','caprice','trail-bike'];
const key='frontier-vehicle-garage-v1',defaults={color:'',finish:'gloss',tint:0,front:0,rear:0,frontText:'',rearText:'',sideText:''};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number.isFinite(+n)?+n:0));
const clean=s=>typeof s==='string'?[...s.normalize('NFC').replace(/[^\p{L}\p{N}\p{M} ._!+\-]/gu,'')].slice(0,22).join('').trim():'';
const sanitize=(p,id)=>{p=p&&typeof p==='object'?p:{};const bike=id==='trail-bike';return {color:typeof p.color==='string'&&/^#[a-f0-9]{6}$/i.test(p.color)?p.color.toLowerCase():'',finish:['gloss','matte','metallic'].includes(p.finish)?p.finish:'gloss',tint:bike?0:Math.round(clamp(p.tint,0,80)),front:bike?0:Math.round(clamp(p.front,-12,15)),rear:bike?0:Math.round(clamp(p.rear,-12,15)),frontText:bike?'':clean(p.frontText),rearText:bike?'':clean(p.rearText),sideText:clean(p.sideText)}};
function createStorage(storage){let all={},dirty=false;const state={persisted:true};
 function refresh(){if(dirty)return;try{const raw=JSON.parse(storage.getItem(key)||'{}'),next={};for(const id of Object.keys(raw||{}))if(/^[a-z0-9-]{1,32}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id)&&raw[id])next[id]=sanitize(raw[id],id);all=next}catch{state.persisted=false}}
 function write(){try{storage.setItem(key,JSON.stringify(all));dirty=false;state.persisted=true}catch{dirty=true;state.persisted=false}}
 return Object.assign(state,{get(id){refresh();return sanitize(all[id],id)},has(id){refresh();return Object.hasOwn(all,id)},save(id,p){if(!ids.includes(id))return;refresh();all[id]=sanitize(p,id);write();return all[id]},reset(id){if(!ids.includes(id))return;refresh();all[id]=sanitize({},id);write()}})}

const nameOf=m=>String(m.name||'').toLowerCase(),glass=/^(glass|window[s]?|r_glass|d_glass|windshield|other_glasses_than_windshield|windowglass)$/i;
function role(id,m,o){const n=nameOf(m),on=o.name||'';if(/wheel|tyre|tire/i.test(on))return '';
 if(id==='trail-bike')return m.isMeshPhysicalMaterial?'paint':'';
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
 const n=m.clone(),hex=new T.Color(p.color||'#ffffff'),amount=p.color?1:0,tint=p.tint/100,base=m.onBeforeCompile;
 n.onBeforeCompile=function(s,r){if(base)base.call(this,s,r);s.uniforms.garagePaint={value:hex};s.uniforms.garageAmount={value:amount};s.uniforms.garageTint={value:tint};s.fragmentShader='uniform vec3 garagePaint; uniform float garageAmount; uniform float garageTint;\n'+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n#ifdef USE_MAP\n'+
 'float gHi=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b); float gLo=min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b); float gMask='+ (kind==='atlas-hilux'?'(1.0-smoothstep(0.018,0.045,gHi))*step(0.003,gLo)*(1.0-smoothstep(0.003,0.018,gHi-gLo))*(1.0-step(0.78,vUv.y))':kind==='atlas-kodiak'?'smoothstep(0.025,0.12,diffuseColor.r-max(diffuseColor.g,diffuseColor.b))*smoothstep(0.025,0.11,diffuseColor.r)':'smoothstep(0.25,0.56,gLo)*(1.0-smoothstep(0.10,0.27,gHi-gLo))')+'; diffuseColor.rgb=mix(diffuseColor.rgb,garagePaint*mix(0.76,1.0,gHi),gMask*garageAmount);'+(kind==='atlas-nissan'?' diffuseColor.rgb*=1.0-garageTint*0.7*(1.0-smoothstep(0.012,0.07,gHi));':'')+'\n#endif\n');
 };
 n.customProgramCacheKey=()=> 'garage-atlas-v1-'+kind;return n;
}
function paint(T,m,p,kind){let n=kind.startsWith('atlas')?atlasMaterial(T,m,p,kind):m.clone();
 if(kind==='glass'){if(!p.tint)return null;n.color?.multiplyScalar(1-p.tint*.009);if(n.transparent)n.opacity=Math.min(.98,n.opacity+(1-n.opacity)*p.tint*.012);return n}
 if(p.color&&!kind.startsWith('atlas')){n.color?.set(p.color);if(n.map){n.map=null}}
 if(p.color){n.roughness=p.finish==='matte'?.79:p.finish==='metallic'?.29:.23;n.metalness=p.finish==='metallic'?.64:.12;if('clearcoat'in n)n.clearcoat=p.finish==='matte'?0:.85}
 return n;
}
function section(T,root,id){
 const st={materials:[],decals:[],modified:[],chassis:null,front:0,rear:0};
 if(id!=='trail-bike'){
 const pivots=root.children.filter(o=>o.userData.frontierWheel);
 if(pivots.length>=4){const children=root.children.filter(o=>!o.userData.frontierWheel);st.chassis=new T.Group();st.chassis.name='Garage cosmetic chassis';root.add(st.chassis);for(const o of children)st.chassis.add(o);const f=pivots.filter(o=>o.userData.frontierWheel.front),r=pivots.filter(o=>!o.userData.frontierWheel.front);st.front=f.reduce((a,o)=>a+o.position.z,0)/f.length;st.rear=r.reduce((a,o)=>a+o.position.z,0)/r.length}
 }
 (st.chassis||root).traverse(o=>{if(!o.isMesh||!o.material)return;const mats=Array.isArray(o.material)?o.material:[o.material];if(mats.some(m=>role(id,m,o)))st.materials.push({o,original:o.material,mats})});
 states.set(root,st);return st;
}
function decal(T,holder,st,root,id,text,which){
 if(!text||typeof document==='undefined'||id==='trail-bike')return;
 // Sample the visible body with rays, selecting glass whenever actually available.
 root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),bounds=new T.Box3().setFromObject(root),center=root.getWorldPosition(new T.Vector3()),local=new T.Box3();
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])local.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(inverse));
 const w=local.max.x-local.min.x,h=local.max.y-local.min.y,d=local.max.z-local.min.z;
 if(!(w>.3&&h>.3&&d>.5))return;
 const meshes=[];holder.traverse(o=>{if(o.isMesh&&!o.userData.garageDecal)meshes.push(o)});
 const side=which==='sideText',dir=side?new T.Vector3(-1,0,0):new T.Vector3(0,0,which==='frontText'?-1:1),ray=new T.Raycaster();
 const forward=dir.clone().transformDirection(root.matrixWorld),normalMatrix=new T.Matrix3();let hit;
 for(const y of (side?[.56,.48,.64]:[.77,.70,.83,.64,.88])){
 const pos=side?new T.Vector3(local.max.x+2,local.min.y+h*y,local.min.z+d*.50):new T.Vector3(0,local.min.y+h*y,which==='frontText'?local.max.z+2:local.min.z-2);
 ray.set(pos.applyMatrix4(root.matrixWorld),forward);const hits=ray.intersectObjects(meshes,false);const glazing=hits.find(k=>role(id,Array.isArray(k.object.material)?k.object.material[k.face.materialIndex]:k.object.material,k.object)==='glass');hit=side?hits[0]:glazing||hits[0];if(hit)break}
 if(!hit)return;
 const normal=hit.face.normal.clone().applyMatrix3(normalMatrix.getNormalMatrix(hit.object.matrixWorld)).normalize();if(normal.dot(forward)>0)normal.negate();
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=100;const ctx=canvas.getContext('2d');if(!ctx)return;ctx.font='bold 62px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#101923';ctx.lineWidth=5;ctx.fillStyle='#fff';ctx.strokeText(text,256,50,488);ctx.fillText(text,256,50,488);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace||'srgb';if('encoding'in tex&&T.sRGBEncoding)tex.encoding=T.sRGBEncoding;
 const material=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide});
 const width=Math.min(side?d*.28:w*.69,1.25),height=width*.195;
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),material);mesh.userData.garageDecal=true;mesh.renderOrder=5;mesh.position.copy(holder.worldToLocal(hit.point.clone().addScaledVector(normal,.017)));
 const n=normal.clone().transformDirection(holder.matrixWorld.clone().invert());const up=new T.Vector3(0,1,0);const x=new T.Vector3().crossVectors(up,n).normalize(),yaxis=new T.Vector3().crossVectors(n,x).normalize();if(x.lengthSq()<.01){mesh.geometry.dispose();material.dispose();tex.dispose();return}
 mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,yaxis,n));holder.add(mesh);st.decals.push(mesh);
}
function apply(T,root,id,raw){
 if(!root||!ids.includes(id))return null;const p=sanitize(raw,id),signature=JSON.stringify(p);const st=states.get(root)||section(T,root,id);if(st.signature===signature)return p;st.signature=signature;
 for(const m of st.modified)m.dispose();st.modified=[];
 for(const {o,original,mats} of st.materials){const updated=mats.map(m=>{const kind=role(id,m,o);if(!kind||(kind==='glass'?!p.tint:kind==='atlas-nissan'?!p.color&&!p.tint:!p.color))return m;const n=paint(T,m,p,kind);if(!n)return m;st.modified.push(n);return n});o.material=Array.isArray(original)?updated:updated[0]}
 for(const mesh of st.decals){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.dispose()}st.decals=[];
 const holder=st.chassis||root;
 if(st.chassis){const f=p.front/100,r=p.rear/100,span=st.front-st.rear||2;st.chassis.rotation.x=-Math.atan2(f-r,span);st.chassis.position.y=(r*st.front-f*st.rear)/span}
 for(const which of ['frontText','rearText','sideText'])decal(T,holder,st,root,id,p[which],which);
 return p;
}
const catalog=()=>new Map([
 ['gmc',['جي إم سي',null,'GMC']],['nissan',['نيسان',null,'Nissan']],['corolla',['تويوتا كورولا',null,'Toyota Corolla']],['hilux',['تويوتا هايلكس 2014 غمارتين',null,'Toyota Hilux 2014 Double Cab']],['blazer',['شيفروليه بليزر',null,'Chevrolet Blazer']],['corvette',['شيفروليه كورفيت',null,'Chevrolet Corvette']],['porsche',['بورش 911',null,'Porsche 911']],['kodiak',['شيفروليه كودياك',null,'Chevrolet Kodiak']],['caprice',['شيفروليه كابرس 2013',null,'Chevrolet Caprice 2013']],['trail-bike',['دراجة جبلية',null,'Mountain bike']]
 ]);
 g.FrontierVehicleGarage={ids,catalog,register:id=>{if(typeof id==='string'&&/^[a-z0-9-]{1,32}$/.test(id)&&!ids.includes(id))ids.push(id)},defaults,sanitize,createStorage,apply,role};
})(typeof window!=='undefined'?window:globalThis);
(function(g){
const G=g.FrontierVehicleGarage;
G.render=function(body,api){
 const {catalog,store,S={},summon,applySaved=()=>{},pregame=false}=api,en=g.GameI18n?.get?.()==='en',tr=(a,b)=>en?b:a;
 const wrap=document.createElement('section');wrap.className='vg-panel';wrap.dir=en?'ltr':'rtl';body.append(wrap);
 const put=(parent,tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;parent.append(x);return x};
 const head=put(wrap,'div','vg-header');put(head,'span','vg-kicker','✦ CUSTOM STUDIO');put(head,'h2','',tr('كراج السيارات','Vehicle Garage'));put(head,'p','',pregame?tr('جهّز مركبتك قبل اللعب. تُطبق التعديلات المحفوظة عند استدعائها داخل العالم.','Customize now. Your saved tuning is applied when you summon the vehicle in the world.'):tr('تعديل المظهر · حفظ مستقل لكل مركبة','Cosmetic tuning · saved independently for each vehicle'));
 const carbar=put(wrap,'div','vg-select');const select=put(carbar,'select','');select.setAttribute('aria-label',tr('اختر مركبة','Choose vehicle'));
 for(const [id,[label,,english]] of catalog){const op=put(select,'option','',tr(label,english));op.value=id}
 select.value=catalog.has(S.car?.modelId)?S.car.modelId:(api.selected||'gmc');
 const hero=put(wrap,'div','vg-hero');const img=put(hero,'img','');img.alt='';const meter=put(hero,'div','vg-meter');const colorSwatch=put(meter,'span','vg-swatch');const summary=put(meter,'span','');
 if(pregame)put(hero,'small','vg-preview-label',tr('صورة المركبة الأصلية · اختيار اللون في الأسفل','Original vehicle preview · choose color below'));
 const form=put(wrap,'div','vg-form');const actions=put(wrap,'div','vg-actions');const status=put(wrap,'p','vg-status','');status.setAttribute('role','status');let p,id;
 function button(parent,label,fn,cls=''){const b=put(parent,'button',cls,label);b.type='button';b.onclick=fn;return b}
 const savedMessage=()=>store.persisted===false?tr('التخزين غير متاح؛ لم تُحفظ التعديلات بشكل دائم','Storage unavailable; changes were not saved permanently'):pregame?tr('حُفظت للمركبة · ستظهر عند استدعائها داخل اللعب','Saved · applied when you summon this vehicle in the game'):tr('تم الحفظ للمركبة','Saved for this vehicle');
 const save=button(actions,tr('✓ حفظ التعديلات','✓ Save tuning'),()=>{p=store.save(id,p)||p;applySaved(id);status.textContent=savedMessage()},'vg-primary');
 if(!pregame)button(actions,tr('↗ حفظ واستدعاء','↗ Save & summon'),()=>{p=store.save(id,p)||p;applySaved(id);if(!summon(id))status.textContent=tr('تم الحفظ، لم يتم الاستدعاء','Saved; summon unavailable')});
 button(actions,tr('↺ استعادة المصنع','↺ Factory reset'),()=>{store.reset(id);applySaved(id);show();status.textContent=store.persisted===false?savedMessage():tr('استعيد مظهر المصنع','Factory appearance restored')});
 function row(text){return put(form,'fieldset','vg-group',undefined)}
 function group(label){const f=row();put(f,'legend','',label);return f}
 function update(){colorSwatch.style.background=p.color||'#b5c1c6';summary.textContent=(p.color||tr('لون المصنع','Factory color'))+' · '+(p.finish==='matte'?tr('مطفي','Matte'):p.finish==='metallic'?tr('معدني','Metallic'):tr('لامع','Gloss'))}
 function slider(parent,label,k,min,max,unit){const l=put(parent,'label','vg-range');const top=put(l,'span','vg-range-label');put(top,'span','',label);const out=put(top,'output','',p[k]+unit);const input=put(l,'input','');input.type='range';input.min=min;input.max=max;input.step=1;input.value=p[k];input.oninput=()=>{p[k]=+input.value;out.textContent=p[k]+unit};return {input,out}}
 function show(){id=select.value;api.onSelect?.(id);p=store.get(id);img.src='./assets/showroom/'+id+'.webp?v=hilux20';img.alt=catalog.get(id)?.[0]||id;form.replaceChildren();status.textContent='';
 const paint=group(tr('لون الهيكل والخامة','Body paint & finish'));const colors=put(paint,'div','vg-palette');
 for(const c of ['#f5f5f4','#171c23','#a9b6bf','#b71d37','#175b9b','#23674f','#d5a448','#d0bd98']){const b=button(colors,'',()=>{p.color=c;picker.value=c;update()});b.style.background=c;b.setAttribute('aria-label',c)}
 const picker=put(colors,'input','vg-color');picker.type='color';picker.value=p.color||'#b5c1c6';picker.setAttribute('aria-label',tr('لون مخصص','Custom color'));picker.oninput=()=>{p.color=picker.value;update()};
 button(paint,tr('لون المصنع','Factory color'),()=>{p.color='';update()});
 const finishes=put(paint,'div','vg-finishes');
 for(const [v,label] of [['gloss',tr('لامع','Gloss')],['matte',tr('مطفي','Matte')],['metallic',tr('معدني','Metallic')]]){const b=button(finishes,label,()=>{p.finish=v;for(const el of finishes.children)el.setAttribute('aria-pressed',String(el===b));update()});b.setAttribute('aria-pressed',String(v===p.finish))}
 if(id!=='trail-bike'){
 const tint=group(tr('تظليل النوافذ','Window tint'));slider(tint,tr('درجة التظليل','Tint level'),'tint',0,80,'%');
 const susp=group(tr('ارتفاع الهيكل عن الأرض','Cosmetic ride height'));const f=slider(susp,tr('المقدمة','Front'),'front',-12,15,' cm'),r=slider(susp,tr('المؤخرة','Rear'),'rear',-12,15,' cm');button(susp,tr('موازنة الارتفاع','Balance ride height'),()=>{const h=Math.round((p.front+p.rear)/2);p.front=p.rear=h;f.input.value=r.input.value=h;f.out.textContent=r.out.textContent=h+' cm'});
 const text=group(tr('ملصقات الزجاج والهيكل','Glass & body lettering'));for(const [k,label] of [['frontText',tr('الزجاج الأمامي','Front windshield')],['rearText',tr('الزجاج الخلفي','Rear windshield')],['sideText',tr('جانب الهيكل','Body side')]]){const l=put(text,'label','vg-letter',label);const input=put(l,'input','');input.type='text';input.maxLength=22;input.value=p[k];input.placeholder=tr('اكتب حتى ٢٢ حرفًا','Up to 22 characters');input.oninput=()=>{p[k]=input.value}}}
 else put(form,'p','vg-note',tr('تعديل لون وخامة إطار الدراجة. لا توجد نوافذ أو نظام ارتفاع مستقل لهذه الدراجة.','Customize the bicycle frame; no windows or adjustable ride height on this bike.'));
 update();
 }
 select.onchange=show;show();
}
})(typeof window!=='undefined'?window:globalThis);
