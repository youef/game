// The public client never receives admin credentials. Ownership is checked
// inside a single Postgres transaction using the Supabase Auth session.
window.FrontierLand=(()=>{
 if(window.QafarOffline?.active){
  const t=(a,b)=>window.GameI18n.t(a,b);
  const localName=()=>{try{return localStorage.getItem('world-player-name')||t('ضيف محلي','Local guest')}catch{return t('ضيف محلي','Local guest')}};
  return {account(button,setName){button.querySelector('strong').textContent=localName();button.querySelector('span').textContent=t('لاعب محلي · بدون إنترنت','OFFLINE PLAYER');setName(localName());button.onclick=()=>window.QafarOffline.open()},
   async enter(){if(!window.QafarOffline.safeStorage){window.QafarOffline.open();return false}return true},
   message:()=>t('اللعب الفردي محلي؛ الحساب يحتاج اتصالًا','Local single-player; account requires internet'),
   current:()=>({name:localName(),rev:0,parts:[]}),bind:fn=>fn(null,false),save:async()=>{throw Error('offline-local-only')},begin(){},end(){},team:async()=>window.QafarOffline.explain(),
   get name(){return localName()},get uid(){return undefined},get room(){return 'solo'},get target(){return ''},get online(){return false},get assisting(){return false},get busy(){return false},get solo(){return true},get modal(){return !!document.querySelector('#qafarOfflineMenu[open]')},get initial(){return []}};
 }

 const url='https://wzvoxuqveuawfrxykyke.supabase.co',key='sb_publishable_ClSBcWydFlpsLyXwjVdPcg_e4p__Bp0';
 const t=(a,b)=>window.GameI18n.t(a,b);
 const client=window.supabase.createClient(url,key,{auth:{storageKey:'df-world-auth',detectSessionInUrl:false}});
 let signingOut=false,user=null,room='',snapshot=null,target='',guest=false,applying=false,epoch=0,listener,accountButton;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const ready=client.auth.getSession().then(({data})=>{user=data.session?.user;accountButton?.()}).catch(()=>{});
 client.auth.onAuthStateChange((event,s)=>{
  if(room&&!signingOut&&user?.id!==s?.user?.id){location.reload();return}
  user=s?.user;accountButton?.();
 });
 const dialog=document.createElement('dialog');
 dialog.id='dfLand';dialog.dataset.noI18n='';dialog.setAttribute('aria-labelledby','landTitle');
 const field=s=>dialog.querySelector(s);
 function layout(title,html){
  if(!dialog.isConnected)document.body.append(dialog);
  dialog.dir=t('rtl','ltr');
  dialog.innerHTML='<header><h2 id="landTitle">'+title+'</h2><button type="button" class="land-x" aria-label="'+t('إغلاق','Close')+'">×</button></header>'+html+'<output role="status"></output>';
  field('.land-x').onclick=()=>dialog.close();
  if(!dialog.open)dialog.showModal();
 }
 for(const key of ['keydown','keyup'])window.addEventListener(key,e=>{
  if(dialog.open)e.stopImmediatePropagation();
 },true);
 function message(code){
  const messages={
   invalid:t('استخدم ٣ إلى ٢٠ حرفًا أو رقمًا أو _ وكلمة مرور من ٨ أحرف على الأقل','Use 3–20 letters, digits or _ and a password of at least 8 characters'),
   weak:t('اختر كلمة مرور أقوى','Choose a stronger password'),
   taken:t('اسم المستخدم محجوز','Username already taken'),
   credentials:t('تحقق من اسم المستخدم وكلمة المرور','Check your username and password'),
   slow:t('محاولات كثيرة، حاول لاحقًا','Too many attempts, please try later'),
   occupied:t('الموقع محجوز. اختر مساحة أخرى','Land already claimed. Choose a different spot'),
   denied:t('ليست لديك صلاحية البناء هنا','You do not have permission to build here'),
   stale:t('تغيّر البناء، حدّثناه لك. حاول مرة ثانية','The site changed. Refreshed, please try again'),
   expired:t('انتهت الجلسة. أعد تسجيل الدخول','Session expired. Please sign in again'),
   no_player:t('تأكد من اليوزر وأن اللاعب دخل العالم مرة على الأقل','Check the username. The player must enter the world once'),
   invalid_piece:t('تعذّر اعتماد القطعة أو تجاوزت حد البناء','Invalid piece or build limit reached'),
   retry:t('الاتصال غير متاح، لم يتم تأكيد الحفظ','Connection unavailable. Save not confirmed')
  };
  return messages[code]||messages.retry;
 }
 const normalize=s=>s.trim().normalize('NFC').toLowerCase();
 const valid=s=>/^[a-z0-9_ء-ي٠-٩]{3,20}$/.test(s);
 function report(code){const o=field('output');if(o)o.textContent=message(code)}
 async function email(name){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('frontier:'+name));
  return 'df.'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('').slice(0,48)+'@players.invalid';
 }
 function showAccount(register=false){
  if(user){
   layout(t('حساب اللاعب','Account'),'<h3 dir="auto"></h3><p>'+t('تُحفظ مبانيك في الغرفة التي بنيتها فيها.','Your buildings stay in the room where you built them.')+'</p><button class="land-action">'+t('تسجيل الخروج','Sign out')+'</button>');
   field('h3').textContent=user.app_metadata.frontier_name;
   field('.land-action').onclick=async()=>{
    signingOut=true;field('.land-action').disabled=true;
    try{
     const {error}=await client.auth.signOut({scope:'local'});
     if(error&&user)report('retry');else location.reload();
    }finally{signingOut=false}
   };
   return;
  }
  const title=register?t('إنشاء حساب','Create account'):t('تسجيل الدخول','Sign in');
  layout(title,'<form><label>'+t('اسم المستخدم','Username')+
   '<input name="handle" dir="auto" autocomplete="username" autocapitalize="off" spellcheck="false" required minlength="3" maxlength="20"></label>'+
   '<label>'+t('كلمة المرور','Password')+'<input name="password" type="password" minlength="8" maxlength="72" required autocomplete="'+(register?'new-password':'current-password')+'"></label>'+
   (register?'<label>'+t('تأكيد كلمة المرور','Confirm password')+'<input name="again" type="password" minlength="8" required autocomplete="new-password"></label><small>'+t('٣–٢٠ حرفًا عربيًا أو إنجليزيًا أو رقمًا أو _. احفظ بياناتك، لا يوجد استرجاع بالبريد.','3–20 Arabic or English letters, digits or _. Keep your credentials. No email recovery.')+'</small>':'')+
   '<button class="land-action" type="submit">'+title+'</button></form><button class="land-switch">'+(register?t('عندي حساب · دخول','Already registered? Sign in'):t('إنشاء حساب جديد','Create a new account'))+'</button>'+
   '<button class="land-local">'+t('لعب فردي · حفظ على هذا الجهاز','Solo play · local save')+'</button>');
  field('.land-switch').onclick=()=>showAccount(!register);
  field('.land-local').onclick=()=>{guest=true;dialog.close();accountButton?.();document.querySelector('#flPlay')?.click()};
  const form=field('form');
  form.onsubmit=async e=>{
   e.preventDefault();
   const name=normalize(form.elements.handle.value),password=form.elements.password.value;
   if(!valid(name)||new TextEncoder().encode(password).length>72)return report('invalid');
   if(register&&password!==form.elements.again.value){field('output').textContent=t('كلمتا المرور غير متطابقتين','Passwords do not match');return}
   field('output').textContent=t('جارٍ الاتصال…','Connecting…');
   const buttons=dialog.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
   try{
    if(register){
     const res=await fetch(url+'/functions/v1/frontier-register',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({username:name,password})});
     if(!res.ok){report((await res.json()).error);return}
    }
    const {data,error}=await client.auth.signInWithPassword({email:await email(name),password});
    if(error){report(error.status===429?'slow':error.status===400?'credentials':'retry');return}
    user=data.user;guest=false;form.reset();dialog.close();accountButton?.();
    if(window.frontierEntered)location.reload();
   }catch{report('retry')}finally{buttons.forEach(b=>b.disabled=false)}
  };
  form.elements.handle.focus();
 }
 dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()});
 function account(button,setName){
  accountButton=()=>{
   const name=user?.app_metadata?.frontier_name;
   button.querySelector('strong').textContent=name||(guest?t('لاعب محلي','Local player'):t('دخول أو إنشاء حساب','Sign in or register'));
   button.querySelector('span').textContent=name?t('حساب اللاعب','PLAYER ACCOUNT'):t('قفار','QAFAR');
   setName(name||(guest?t('ضيف','Guest'):''));
  };
  accountButton();button.onclick=async()=>{await ready;showAccount()};
 }
 async function rpc(args,world=room){
  const {data,error}=await client.rpc('frontier_world',{p_room:world,...args}).abortSignal(AbortSignal.timeout(14000));
  if(error)throw Error(error.message);
  if(data?.name&&data.name!==user?.app_metadata?.frontier_name)throw Error('expired');
  return data;
 }
 async function enter(chosen){
  await ready;
  if(!user){
   if(guest)return true;
   showAccount();return false;
  }
  if(room===chosen&&snapshot)return true;
  let data;
  try{data=await rpc({},chosen)}catch(e){
   if(e.message==='expired')await client.auth.signOut({scope:'local'});
   throw e;
  }
  room=chosen;snapshot=data;target=data.name;
  return true;
 }
 function current(){return snapshot.sites.find(v=>v.name===target)||{name:target,rev:0,parts:[]}}
 function accept(data,force=false){
  if(!data.sites||data.version<snapshot.version)return;
  const before=current();
  snapshot=data;
  if(target!==data.name&&!data.sites.some(s=>s.name===target&&s.assist))target=data.name;
  listener?.(snapshot,force||target!==before.name||current().rev!==before.rev);
 }
 let polling=false,editing=false;
 async function poll(){
  if(!snapshot||polling||editing||applying||document.hidden)return;
  polling=true;const turn=epoch;
  try{
   const data=await rpc({p_since:snapshot.version});
   if(epoch===turn&&!applying)accept(data);
  }catch(e){
   if(e.message==='expired'){await client.auth.signOut({scope:'local'});location.reload()}
  }finally{polling=false}
 }
 async function write(params){
  if(applying)throw Error('stale');
  applying=true;epoch++;
  try{accept(await rpc(params))}
  catch(error){
   try{accept(await rpc({}),true)}catch{}
   throw error;
  }finally{applying=false}
 }
 async function save(parts){
  const site=current(),help=target!==snapshot.name;
  if(help&&parts.length!==site.parts.length+1)throw Error('denied');
  await write({p_action:help?'append':'save',p_to:target,p_rev:site.rev,p_data:help?parts.at(-1):parts});
 }

 let oldParts=[];
 function team(){
  if(!snapshot){showAccount();return}
  const invitees=snapshot.sites.filter(s=>s.assist);
  layout(t('فريق البناء','Building team'),
   '<p>'+t('تبني الآن لصالح ','Building for ')+target+' · '+t('المساعد يضيف من موارده، والتفكيك للمالك فقط.','Helpers contribute their own resources. Only the owner can dismantle.')+'</p>'+
   '<form class="land-invite"><input dir="auto" name="handle" maxlength="20" autocomplete="off" required placeholder="'+t('يوزر المساعد','Helper username')+'"><button class="land-action">'+t('دعوة','Invite')+'</button></form>'+
   '<div class="land-people"></div><h3>'+t('موقع البناء','Active site')+'</h3><div class="land-sites"></div>'+
   (oldParts.length&&!current().rev&&!current().parts.length&&target===snapshot.name?'<button class="land-import">'+t('استيراد البناء المحلي','Import local buildings')+' · '+oldParts.length+'</button>':'')+
   '<small>'+t('تسري الصلاحيات في هذه الغرفة فقط. افتح الفريق من نفس الغرفة لاستلام الدعوة.','Permissions apply to this room only. Open this panel in the same room to see invitations.')+'</small>');
  const row=(selector,name,caption,action,chosen=false)=>{
   const line=document.createElement('div'),label=document.createElement('b'),btn=document.createElement('button');
   label.textContent=name;btn.textContent=caption;btn.onclick=action;btn.disabled=chosen;
   line.append(label,btn);field(selector).append(line);
  };
  async function change(params){
   if(applying)return;
   field('output').textContent=t('جارٍ الحفظ…','Saving…');
   try{await write(params);if(dialog.open)team()}
   catch(e){report(e.message)}
  }
  field('form').onsubmit=e=>{
   e.preventDefault();
   const to=normalize(e.target.elements.handle.value);
   if(!valid(to))return report('no_player');
   change({p_action:'invite',p_to:to});
  };
  for(const name of snapshot.helpers)
   row('.land-people',name,t('سحب الصلاحية','Revoke'),()=>change({p_action:'revoke',p_to:name}));
  for(const name of [snapshot.name,...invitees.map(i=>i.name)]){
   const active=name===target;
   row('.land-sites',name,active?t('الحالي','Active'):name===snapshot.name?t('العودة لملكي','My site'):t('مساعدة','Assist'),()=>{
    if(applying)return;
    target=name;listener?.(snapshot,true);dialog.close();
   },active);
  }
  if(field('.land-import'))field('.land-import').onclick=()=>{
   if(confirm(t('ربط جميع قطع البناء المحلية بهذا الحساب في هذه الغرفة؟ ستبقى النسخة المحلية.','Import your local site into this account and room? Your local copy will remain.')))
    change({p_action:'save',p_rev:0,p_data:oldParts});
  };
 }
 function bind(fn,legacy){
  listener=fn;oldParts=legacy;
  fn(snapshot,false);
  setInterval(poll,6000);
  document.addEventListener('visibilitychange',poll);
 }
 return {account,enter,message,current,bind,save,
  begin(){editing=true;epoch++},
  end(){editing=false},
  get name(){return user?.app_metadata?.frontier_name},
  get uid(){return user?.id},
  get room(){return room},
  get target(){return target},
  get online(){return !!snapshot},
  get assisting(){return !!snapshot&&target!==snapshot.name},
  get busy(){return applying},
  get solo(){return guest},
  get modal(){return dialog.open},
  async team(){await poll();team()},
  get initial(){return clone(current().parts)}
 };
})();
