// Four-metre bays and three-metre storeys. Local Z points towards the front.
window.startSurvival=async function({scene,S,ground,water,blocked,damage,hand,active,notify}){
 const T=THREE,{recipes,tools,edges:edge}=window.survivalCatalog;
 const names={wood:'خشب',stone:'حجر',food:'ثمار',water:'ماء'};
 const models={},root=new T.Group();root.name='Survival settlement';scene.add(root);
 const loader=new T.GLTFLoader();
 await Promise.all([...Object.keys(recipes),...Object.keys(tools),'leaf','landing','tree','ore','spring','bush'].map(async id=>{
  const {scene:model}=await loader.loadAsync('./assets/survival/'+id+'.glb');models[id]=model;
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 }));
 const key='frontier-settlement-v1';
 let saved={};try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const state=Object.assign({wood:0,stone:0,food:0,water:0,hunger:90,thirst:90,owned:[],tool:'',parts:[],depleted:{},origin:[S.x,S.z]},saved);
 const parts=[],nodes=[];
 let hitNode=null;
 let kind='',rotation=0,level=0,ghost=null,held=null,cool=0,elapsed=0,saveTime=0,panel=false,warning=false;
 function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{if(!warning){notify('تعذّر حفظ المستوطنة في المتصفح');warning=true}}}
 function mesh(id,x,y,z,r=0){
  const m=models[id].clone(true);m.position.set(x,y,z);m.rotation.y=r*Math.PI/2;root.add(m);return m;
 }
 function attach(p){
  const m=mesh(p.kind,p.x,p.y,p.z,p.r),record={p,m};
  if(p.kind==='door'){
   const hinge=models.leaf.clone(true);hinge.position.set(-.67,0,-.09);m.add(hinge);record.hinge=hinge;hinge.rotation.y=p.open?-Math.PI/2:0;
  }
  if(p.grade)reinforce(record);
  parts.push(record);
 }
 function stairBelow(p){
  return state.parts.find(q=>q.kind==='stairs'&&q.cellX===p.cellX&&q.cellZ===p.cellZ&&q.level===p.level-1);
 }
 function refreshLandings(){
  for(const record of parts.filter(v=>v.p.kind==='roof')){
   const {p}=record,stair=stairBelow(p),variant=stair?'landing':'roof',rotation=stair?.r??p.r;
   if(record.variant===variant&&record.rotation===rotation)continue;
   root.remove(record.m);record.m=mesh(variant,p.x,p.y,p.z,rotation);
   record.variant=variant;record.rotation=rotation;if(p.grade)reinforce(record);
  }
 }
 function reinforce({m}){
  m.traverse(o=>{if(o.isMesh){const tint=mat=>{const v=mat.clone();v.color.multiplyScalar(.70);v.metalness=Math.max(.22,v.metalness);return v};o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material)}})
 }
 state.parts.filter(p=>recipes[p.kind]).forEach(attach);refreshLandings();
 const distance=(x,z)=>Math.hypot(S.x-x,S.z-z);
 const nearest=(arr,limit)=>arr.filter(v=>v.m.visible&&Math.abs(S.y-v.m.position.y)<3.2&&distance(v.m.position.x,v.m.position.z)<limit).sort((a,b)=>distance(a.m.position.x,a.m.position.z)-distance(b.m.position.x,b.m.position.z))[0];
 for(let i=0;i<84;i++){
  const a=i*2.39996,r=4+Math.pow(i,.85)*2.5,x=state.origin[0]+Math.sin(a)*r,z=state.origin[1]+Math.cos(a)*r;
  if(water(x,z)||blocked(x,z,.9))continue;
  const type=['tree','ore','bush','spring','tree','ore','bush'][i%7];
  const m=mesh(type,x,ground(x,z),z,i%4);m.userData.resource=type;nodes.push({m,id:i,type,hits:0});m.visible=!(state.depleted[i]>Date.now());
 }
 function equip(id){
  if(held)held.removeFromParent?held.removeFromParent():hand.remove(held);
  held=null;state.tool=id;
  if(id&&models[id]){held=models[id].clone(true);held.rotation.set(1.45,0,.2);held.position.set(0,.065,0);hand.add(held)}
 }
 equip(state.tool);
 const ui=document.createElement('section');ui.id='survivalUI';ui.dir='rtl';document.body.append(ui);
 ui.innerHTML='<div class="sv-bar"><button data-a="menu">البقاء والبناء</button><button data-a="use">تفاعل</button></div><div class="sv-placing" hidden><button data-a="place">تثبيت</button><button data-a="rotate">تدوير</button><button data-a="level">الطابق</button><button data-a="cancel">إلغاء</button></div><section class="sv-menu" hidden></section>';
 const list=ui.querySelector('.sv-menu'),placing=ui.querySelector('.sv-placing'),use=ui.querySelector('[data-a=use]');
 function button(action,text){return '<button data-a="'+action+'">'+text+'</button>'}
 function render(){
  list.hidden=!panel;placing.hidden=!kind;
  if(!panel)return;
  const rows=(catalog,action)=>Object.entries(catalog).map(([k,[name,w,s]])=>button(action+k,name+'<small>'+(action==='tool-'&&state.owned.includes(k)?(state.tool===k?'مجهّز':'تجهيز'):w+' خشب · '+s+' حجر')+'</small>')).join('');
  list.innerHTML='<header><strong>مخيم البقاء</strong>'+button('menu','إغلاق')+'</header><p>الشبع '+Math.ceil(state.hunger)+'٪ · الارتواء '+Math.ceil(state.thirst)+'٪</p><p>'+Object.keys(names).map(k=>names[k]+' '+state[k]).join(' · ')+'</p><div>'+button('eat','أكل الثمار')+button('drink','شرب الماء')+'</div><h4>قطع البناء</h4><div>'+rows(recipes,'build-')+'</div><h4>صناعة الأدوات</h4><div>'+rows(tools,'tool-')+'</div><p>اقترب من شجرة أو صخرة واجمع بيدك. المنشار ومطرقة النجار يحتاجان منضدة قريبة.</p><div>'+button('upgrade','تقوية أقرب قطعة')+button('remove','تفكيك أقرب قطعة')+'</div>';
 }
 function closeBuild(){if(ghost)root.remove(ghost);ghost=null;kind='';level=0;render()}
 const ghostMat=new T.MeshBasicMaterial({color:0x72edac,transparent:true,opacity:.47,depthWrite:false});
 function pick(id){closeBuild();kind=id;ghost=mesh(id,0,0,0);ghost.traverse(o=>{if(o.isMesh)o.material=ghostMat});panel=false;render();preview()}
 function target(){
  const ax=S.x+Math.sin(S.fa)*3.3,az=S.z+Math.cos(S.fa)*3.3;
  const x=Math.round(ax/4)*4,z=Math.round(az/4)*4;
  const base=state.parts.find(p=>p.kind==='floor'&&p.x===x&&p.z===z);
  const neighbor=state.parts.find(p=>p.kind==='floor'&&Math.abs(p.x-x)+Math.abs(p.z-z)===4);
  const y=base?.y??neighbor?.y??ground(x,z)+.31;
  const deck=kind==='roof'?level+1:level;
  const p={kind,x,y:y+3*deck,z,r:rotation,cellX:x,cellZ:z,level:deck,grade:0};
  if(edge.includes(kind)){p.x+=2*Math.sin(rotation*Math.PI/2);p.z+=2*Math.cos(rotation*Math.PI/2)}
  let reason='';
  if(water(x,z)||blocked(x,z,1.9)||Math.abs(ground(x,z)-y)>1.12)reason='اختر أرضًا خالية ومستوية';
  if(kind!=='floor'&&!base)reason='ابنِ أساسًا هنا أولًا';
  if(kind==='floor'&&level)reason='الأساس في الطابق الأرضي';
  if(level&&!state.parts.some(q=>q.kind==='roof'&&q.cellX===x&&q.cellZ===z&&q.level===level))reason='ابنِ أرضية الطابق أولًا';
  if(kind==='roof'&&!state.parts.some(q=>edge.includes(q.kind)&&q.cellX===x&&q.cellZ===z&&q.level===level))reason='السطح يحتاج جدارًا تحته';
  if(state.parts.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<.12&&Math.abs(q.y-p.y)<.15&&(edge.includes(kind)?edge.includes(q.kind):q.kind===kind||(['stairs','bench'].includes(kind)&&['stairs','bench'].includes(q.kind)))))reason='المكان مشغول';
  if(distance(p.x,p.z)>7||Math.abs(S.y-p.y)>6.5)reason='اقترب من مكان البناء';
  return {p,reason};
 }
 function preview(){if(!ghost)return;const {p,reason}=target();ghost.position.set(p.x,p.y,p.z);ghost.rotation.y=p.r*Math.PI/2;ghostMat.color.setHex(reason?0xfb766d:0x72edac);placing.querySelector('[data-a=level]').textContent='الطابق '+level}
 function pay(w,s){if(state.wood<w||state.stone<s){notify('تحتاج '+w+' خشب و'+s+' حجر');return false}state.wood-=w;state.stone-=s;return true}
 function strike(part){
  const hp=part.p.hp??(part.p.grade?10:5);
  part.p.hp=hp-(state.tool==='mallet'?3:2);
  if(part.p.hp>0){notify('متانة القطعة '+part.p.hp);save();return}
  dismantle(part);save();render();
 }
 function dismantle(v){
  if(edge.includes(v.p.kind)&&state.parts.some(p=>p.kind==='roof'&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level===v.p.level+1)&&
   !state.parts.some(p=>p!==v.p&&edge.includes(p.kind)&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level===v.p.level)){
   v.p.hp=1;notify('فكك السطح قبل آخر جدار داعم');return
  }
  if(['floor','roof'].includes(v.p.kind)&&state.parts.some(p=>p!==v.p&&p.cellX===v.p.cellX&&p.cellZ===v.p.cellZ&&p.level>=v.p.level)){
   v.p.hp=1;notify('فكك القطع فوقها أولًا');return
  }
  state.wood+=Math.floor(recipes[v.p.kind][1]*(v.p.grade?.75:.5));state.stone+=v.p.grade?1:0;
  root.remove(v.m);parts.splice(parts.indexOf(v),1);state.parts.splice(state.parts.indexOf(v.p),1);
  refreshLandings();notify('فُككت القطعة واستعدت بعض المواد');
 }
 function gather(){
  if(cool>0)return;
  const n=nearest(nodes,4),d=nearest(parts.filter(v=>v.hinge),2.7);
  if(d&&(!n||distance(d.p.x,d.p.z)<distance(n.m.position.x,n.m.position.z))){d.p.open=!d.p.open;d.hinge.rotation.y=d.p.open?-Math.PI/2:0;save();return}
  if(!n&&['hammer','mallet'].includes(state.tool)){const part=nearest(parts,3);if(part){cool=.38;strike(part);return}}
  if(!n){notify('اقترب من شجرة أو صخرة أو شجيرة أو نبع');return}
  cool=.38;n.hits++;hitNode=n.m;const tool=state.tool;
  const [res,boost]=({tree:['wood',['axe','saw']],ore:['stone',['pick','shovel']],spring:['water',[]],bush:['food',['sickle']]})[n.type];
  const count=boost.includes(tool)?(tool==='saw'?4:3):1;state[res]+=count;
  if(n.type!=='spring'&&n.hits*(boost.includes(tool)?2:1)>=4){n.m.visible=false;state.depleted[n.id]=Date.now()+90000;n.hits=0}
  notify('+'+count+' '+names[res]);save();render();
 }
 function action(a){
  if(!active())return;
  if(a==='menu'){panel=!panel;if(panel)closeBuild();render();return}
  if(a==='use'){gather();return}
  if(a.startsWith('build-')){pick(a.slice(6));return}
  if(a==='cancel'){closeBuild();return}
  if(a==='rotate'){rotation=(rotation+1)%4;preview();return}
  if(a==='level'){level=(level+1)%4;preview();return}
  if(a==='place'&&kind){
   const {p,reason}=target();if(reason){notify(reason);return}
   const [,w,s]=recipes[kind];if(!pay(w,s))return;
   attach(p);state.parts.push(p);refreshLandings();notify('اكتمل بناء '+recipes[kind][0]);
  }else if(a.startsWith('tool-')){
   const id=a.slice(5),[,w,s]=tools[id];
   if(!state.owned.includes(id)){
    if(['saw','mallet'].includes(id)&&!nearest(parts.filter(v=>v.p.kind==='bench'),5)){notify('اقترب من منضدة الصناعة');return}
    if(!pay(w,s))return;state.owned.push(id);
   }equip(id);
  }else if(a==='upgrade'||a==='remove'){
   const v=nearest(parts,4);if(!v){notify('اقترب من القطعة');return}
   if(a==='upgrade'){if(!['hammer','mallet'].includes(state.tool)||v.p.grade){notify('جهز مطرقة واختر قطعة غير مقوّاة');return}if(!pay(1,state.tool==='mallet'?1:2))return;v.p.grade=1;v.p.hp=10;reinforce(v)}
   else dismantle(v)
  }else if(a==='eat'||a==='drink'){
   const food=a==='eat',resource=food?'food':'water';if(!state[resource]){notify('اجمع '+names[resource]+' أولًا');return}
   state[resource]--;const k=food?'hunger':'thirst';state[k]=Math.min(100,state[k]+30)
  }
  save();render();preview();
 }
 ui.onclick=e=>{const b=e.target.closest('button');if(b)action(b.dataset.a)};
 window.addEventListener('keydown',e=>{if(e.repeat||!active()||e.target.matches('input,textarea,select'))return;
  const a={KeyB:'menu',KeyF:'use',KeyR:kind&&'rotate',Enter:kind&&'place',Escape:kind?'cancel':panel?'menu':''}[e.code];if(a){e.preventDefault();e.stopImmediatePropagation();action(a)}},true);
 function local(p,x,z){const a=p.r*Math.PI/2,c=Math.cos(a),s=Math.sin(a),dx=x-p.x,dz=z-p.z;return [dx*c-dz*s,dx*s+dz*c]}
 return {tick(dt){
  ui.hidden=!active();if(ui.hidden)return;
  cool=Math.max(0,cool-dt);
  if(hitNode){hitNode.rotation.x=.045*Math.sin(cool*38)*cool/.38;if(!cool)hitNode=null}
  if(held)held.rotation.x=1.45-.85*Math.sin(Math.PI*cool/.38);
  elapsed+=dt;saveTime+=dt;preview();
  if(elapsed>=1){state.hunger=Math.max(0,state.hunger-elapsed*.035);state.thirst=Math.max(0,state.thirst-elapsed*.055);elapsed=0;
   if((!state.hunger||!state.thirst)&&saveTime>=5)damage(3,'الإرهاق');
   nodes.forEach(n=>{if(!n.m.visible&&Date.now()>=state.depleted[n.id])n.m.visible=true});
   const n=nearest(nodes,4);use.textContent=nearest(parts.filter(v=>v.hinge),2.7)?'الباب':n?({tree:'قطع خشب',ore:'كسر صخر',bush:'جمع ثمار',spring:'تعبئة ماء'})[n.type]:'تفاعل';
   if(saveTime>=5){saveTime=0;
    if(state.hunger<18||state.thirst<18)notify(state.thirst<18?'العطش مرتفع · اجمع الماء واشرب':'الجوع مرتفع · اجمع الثمار وكُل');save();if(panel)render()}
  }
 },surface(x,z,y,base){let h=base;
  for(const {p} of parts){if(!['stairs','floor','roof'].includes(p.kind)||Math.abs(x-p.x)>2.03||Math.abs(z-p.z)>2.03)continue;
   const [u,v]=local(p,x,z);let top=p.y;
   if(p.kind==='roof'){
    const stair=stairBelow(p);
    if(stair){const [sx,sz]=local(stair,x,z);if(Math.abs(sx)<.86&&sz> -1.53)continue}
   }
   if(p.kind==='stairs'){if(Math.abs(u)>.79)continue;top+=Math.min(3,Math.max(0,Math.ceil((2-v)*3.5)*3/14))}
   if(top<=y+.48)h=Math.max(h,top);
  }return h;
 },collide(pos,rad){
  for(const {p} of parts){if(!edge.includes(p.kind)||Math.abs(S.y-p.y)>3||S.y>=p.y+2.95)continue;
   const [x,z]=local(p,pos.x,pos.z);if(Math.abs(x)>2+rad||Math.abs(z)>.11+rad||p.kind==='door'&&p.open&&Math.abs(x)<.68-rad*.45)continue;
   const shift=(z<0?-1:1)*(.11+rad)-z;pos.x+=shift*Math.sin(p.r*Math.PI/2);pos.z+=shift*Math.cos(p.r*Math.PI/2);
  }
 },action,state};
};
