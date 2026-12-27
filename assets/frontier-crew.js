// Explorer clothing and equipment share the existing skeleton and motion controller.
(function(){
 const profiles=[
  {id:'rakan',name:'راكان',en:'Rakan',role:'دليل الصحراء',title:'Dune scout',color:'#ffb638',vest:0xf39920,shorts:0x202d44,scarf:0xcc4822,skin:0xc67b49,hair:0x35231e},
  {id:'nawaf',name:'نواف',en:'Nawaf',role:'رحّال الواحة',title:'Oasis ranger',color:'#5be0c3',vest:0x12877f,shorts:0xd7c49e,scarf:0x095352,skin:0xd89862,hair:0x201b22},
  {id:'mazin',name:'مازن',en:'Mazin',role:'كشّاف الليل',title:'Night tracker',color:'#c196ff',vest:0x823bba,shorts:0x241f32,scarf:0x552a82,skin:0x8f4c2e,hair:0x171523}
 ];
 const colors={desert:0xb38446,forest:0x4d713e,arctic:0xe2effb,night:0x293449};
 const actors=new WeakMap(),details=new Map();
 function accessories(T,id){
  if(details.has(id))return details.get(id);
  const profile=profiles.find(p=>p.id===id),set={},cloth=profile.scarf,ink=0x141e2a;
  const sphere=new T.SphereGeometry(1,22,14),block=new T.BoxGeometry(),materials=new Map();
  function part(bone,shape,color,x,y,z,w,h,d,shine=false){
   const group=set[bone]||(set[bone]=new T.Group());
   const key=color+'-'+shine;
   if(!materials.has(key))materials.set(key,new T.MeshStandardMaterial({color,roughness:shine?.2:.78,metalness:shine?.46:.04}));
   const mesh=new T.Mesh(shape,materials.get(key));
   mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.name='Explorer kit';group.add(mesh);return mesh;
  }
  const head=(...args)=>part('Head',sphere,...args);
  const torso=(...args)=>part('Body',sphere,...args);
  torso(ink,0,.365,0,.227,.338,.18);
  torso(cloth,0,.632,0,.315,.094,.237);
  torso(cloth,0,.57,.057,.295,.066,.225).rotation.z=.12;
  for(const s of [-1,1]){
   const side=s>0?'L':'R';
   part('Foot.'+side,sphere,0x302b2b,0,-.055,.057,.129,.15,.268);
   part('Foot.'+side,sphere,cloth,0,.032,0,.119,.11,.136);
   part('Body',block,profile.vest,.178*s,.318,.134,.139,.36,.129).rotation.z=-s*.07;
   part('Body',block,ink,.168*s,.322,.208,.1,.026,.015);
   part('Body',block,0xf5bd60,.17*s,.326,.22,.033,.042,.016,true);
   part('Hand.'+side,sphere,ink,0,-.02,0,.106,.12,.103);
  }
  if(id==='rakan'){
   head(ink,0,.594,0,.433,.064,.39);
   for(const s of [-1,1]){
    head(0x52391f,s*.158,.612,.346,.157,.121,.071,true);
    head(0xf7a121,s*.158,.614,.375,.129,.095,.063,true);
    head(0xffedbb,s*.16,.654,.43,.052,.012,.009);
   }
  }else if(id==='nawaf'){
   head(0x15393b,0,.613,-.012,.452,.262,.445);
   head(0x205156,0,.564,.333,.411,.046,.304);
   head(0x152829,0,.866,0,.05,.025,.05);
   for(const s of [-1,1])part('Head',block,0xe9eee8,s*.041,.7,.411,.032,.115,.013).rotation.z=.7*s;
  }else{
   head(ink,0,.404,.35,.345,.119,.103);
   head(0x8027bd,0,.414,.384,.328,.093,.096,true);
   head(0xc79cff,.064,.47,.451,.132,.009,.009);
   const band=new T.TorusGeometry(.438,.035,8,36,Math.PI);
   part('Head',band,ink,0,.375,.01,1,1,1);
   for(const s of [-1,1]){
    head(ink,.434*s,.36,0,.091,.166,.142);
    head(0x913ece,.49*s,.36,0,.049,.121,.105,true);
    head(0xcac1e3,.155*s,.68,.17,.077,.076,.129);
   }
  }
  details.set(id,set);return set;
 }
 function dress(root,id,skin='original',helmet=false){
  const profile=profiles.find(p=>p.id===id)||profiles[0];
  const T=window.THREE;
  let state=actors.get(root);
  if(!state){
   const parts=[],bones={};
   root.traverse(o=>{
    if(o.isBone)bones[o.name.replace(/\./g,'')]=o;
    if(!o.isMesh||!o.material?.name)return;
    const name=o.material.name;
    if(/straw|Healed scars/i.test(name)||/^Head.*Scarlet_vest/.test(o.name)){o.visible=false;return}
    if(!/Warm skin|hair|vest|denim|sash/i.test(name))return;
    // Never recolor the shared source model or other players.
    o.material=o.material.clone();parts.push({name,mat:o.material});
   });
   state={parts,bones,groups:[]};actors.set(root,state);
  }
  const vest=colors[skin]||profile.vest;
  for(const {name,mat} of state.parts){
   mat.color.setHex(/Warm skin/i.test(name)?profile.skin:/hair/i.test(name)?profile.hair:
    /denim/i.test(name)?profile.shorts:/sash|piping/i.test(name)?profile.scarf:vest);
  }
  if(state.id!==profile.id){
   for(const g of state.groups){
    g.parent?.remove(g);
    for(const part of g.children)if(part.userData.uniform)part.material.dispose();
   }
   state.groups=[];state.id=profile.id;
   for(const [key,source] of Object.entries(accessories(T,profile.id))){
    const bone=state.bones[key.replace(/\./g,'')];if(!bone)continue;
    const g=source.clone();
    if(key==='Body')for(const part of g.children){
     if(part.material.color.getHex()===profile.vest){
      part.material=part.material.clone();part.userData.uniform=true;
     }
    }
    g.name='frontier-'+key;bone.add(g);state.groups.push(g);
    if(key==='Head')state.head=g;
   }
  }
  for(const g of state.groups)for(const part of g.children)if(part.userData.uniform)part.material.color.setHex(vest);
  if(state.head)state.head.visible=!helmet;
 }
 function headgear(root,on){const head=actors.get(root)?.head;if(head)head.visible=!on}
 window.FrontierCrew={profiles,dress,headgear};
})();
