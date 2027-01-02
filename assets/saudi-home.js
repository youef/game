// Local metres. The street faces +Z, parking is along the east boundary.
(function(G){
 const catalog={
  dar24:['فيلا الدار · دوران وسطح وحوش','Dar courtyard villa',24,24,9.7,145,185],
  darSofa:['كنبة بوكليه','Bouclé sofa',2.6,.92,.92,7,1],
  darBed:['سرير جوز مبطّن','Walnut bed',2,2.16,1.2,9,1],
  darTable:['طاولة رخام','Marble dining set',2.7,2,.99,6,4],
  darTV:['وحدة شاشة عائمة','Media console',2.45,.45,1.9,6,2],
  darWard:['خزانة شرائح','Slatted wardrobe',1.85,.6,2.45,7,1],
  darKitchen:['مطبخ بجزيرة تحضير','Kitchen suite',3.45,2.55,2.45,11,6],
  darBath:['مغسلة ومرآة','Vanity',1.15,.54,1.95,3,3],
  darLav:['كرسي حمام','Toilet',.55,.81,.82,1,3],
  darWash:['غسالة أمامية','Front load washer',.72,.72,.93,2,4],
  darDesk:['مكتب منزلي','Workstation',1.65,1.38,1.45,5,2],
  darPalm:['حوض نخيل','Palm planter',1,1,2.1,2,2],
  darStone:['لوح حجر مشطوف','Stone panel',3.96,.18,3,1,5],
  darGlass:['واجهة زجاج وبرونز','Bronze window',3.96,.18,3,2,3],
  darWood:['قاطع خشب','Timber screen',1.8,.14,2.8,5,0],
  darTile:['بلاط رخام','Marble inlay',1.98,1.98,0,0,2],
  darGate:['بوابة سيارة آلية','Automatic garage gate',6,.35,2.7,6,6],
  darDoor:['باب سحب آلي','Automatic entry',3.4,.3,2.7,4,2]
 };
 const plans={};
 const H=3.45,roof=2*H;
 // Separate openings above each flight. Slabs are also used to clip the camera.
 const lower=[[-1.24,-2.5,12.48,15],[-8.74,-6.8,2.52,6.4],[-8.74,3.16,2.52,3.68]];
 const upper=[[-8.74,-2.5,2.52,15],[-.16,-2.5,10.32,15],[-6.4,-6.8,2.16,6.4],[-6.4,3.16,2.16,3.68]];
 function plan(id){
  const pieces=[],solids=[],gates=[],chairs=[];
  let X=0,Z=0,Y=0,R=0;
  function part(m,x,y,z,w,h,d,round=0,door=''){
   const c=Math.cos(R),s=Math.sin(R);
   pieces.push({m,x:X+x*c+z*s,y:Y+y,z:Z+z*c-x*s,w,h,d,r:R,round,door});
  }
  function solid(x,z,w,d,h,y=0,door=''){solids.push([x,z,w,d,h,y,door])}
  function furnishing(k,x=0,z=0,y=0,q=0){
   X=x;Z=z;Y=y;R=q*Math.PI/2;
   const [,,w,d,h]=catalog[k];
   if(k==='darKitchen'){solid(x,z-.96,3.45,.64,2.45,y);solid(x,z+.9,2.21,.73,1.01,y)}else if(h)solid(x,z,q%2?d:w,q%2?w:d,h,y);
   const b=part;
   if(k==='darSofa'){
    b('walnut',0,.16,0,2.44,.22,.8,.06);
    for(let i=-1;i<=1;i++){
     b('linen',i*.765,.38,.065,.755,.26,.74,.105);
     b('linen',i*.765,.67,-.32,.753,.56,.24,.104);
     chairs.push([x+i*.765*Math.cos(R),z-i*.765*Math.sin(R),y+.51,R]);
    }
    for(const s of [-1,1]){b('linen',s*1.21,.44,0,.18,.55,.91,.075);b('jade',s*.973,.69,-.08,.36,.37,.19,.085)}
   }else if(k==='darBed'){
    b('walnut',0,.23,0,2,.32,2.13,.06);b('linen',0,.49,0,1.94,.26,2,.09);
    b('jade',0,.68,-1,2,1.05,.15,.07);b('jade',0,.65,.46,1.97,.1,1.04,.04);
    for(const s of [-1,1])b('white',s*.46,.7,-.63,.8,.18,.44,.085);
   }else if(k==='darTable'){
    b('marble',0,.8,0,2.51,.1,.92,.045);
    for(const s of [-1,1]){
     b('bronze',s*.78,.38,0,.23,.76,.6);
     for(let i=-1;i<=1;i++){b('walnut',i*.79,.25,s*.73,.43,.5,.44,.05);b('jade',i*.79,.69,s*.93,.49,.6,.105,.05)}
    }
   }else if(k==='darKitchen'){
    b('walnut',0,.46,-.96,3.4,.92,.6);b('marble',0,.95,-.96,3.45,.07,.64);
    for(let i=-2;i<=2;i++){b('white',i*.68,2.06,-1.06,.67,.78,.42,.012);b('bronze',i*.68,.73,-.64,.27,.025,.025)}
    b('black',.78,1,-.96,.79,.03,.51);b('steel',-.78,1,-.96,.67,.04,.42);
    b('steel',-.78,1.16,-1.18,.04,.34,.04);b('steel',-.78,1.32,-1.06,.04,.04,.26);
    b('jade',0,.46,.9,2.14,.92,.68);b('marble',0,.965,.9,2.21,.09,.73,.04);
   }else if(k==='darTV'||k==='darDesk'){
    const tv=k==='darTV',a=tv?.32:.74,t=tv?-.12:-.44;
    b('walnut',0,a,t,tv?2.44:1.64,tv?.38:.09,tv?.31:.48,.035);
    for(const s of [-1,1])b('bronze',s*w*.39,a/2,t,.06,a,.29);
    b('black',0,tv?1.25:1.1,t,tv?2:.87,tv?1.13:.56,.08,.035);
    b('steel',0,a+.16,t,.12,.34,.06);
    if(!tv)b('jade',0,.25,.36,.54,.5,.54,.1);
   }else if(k==='darBath'){
    b('walnut',0,.42,0,1.12,.82,.51);b('marble',0,.86,0,1.15,.09,.54);
    b('white',0,.97,0,.7,.15,.37,.07);b('steel',0,1.54,-.24,.95,.8,.05);
   }else if(k==='darWash'||k==='darLav'){
    if(k==='darWash'){b('white',0,.46,0,.72,.92,.72,.04);b('black',0,.41,.353,.49,.49,.06,.029);b('steel',0,.8,.36,.53,.09,.025)}
    else{b('white',0,.245,.06,.53,.49,.65,.17);b('white',0,.43,-.3,.54,.8,.19,.06)}
   }else if(k==='darPalm'){
    b('stone',0,.36,0,.91,.72,.91,.12);b('walnut',0,1,0,.13,1,.13);
    for(let i=0;i<14;i++){R=i*2.4;b('leaf',0,1.32,0,.17,.45+i%4*.09,.42+i%3*.036)}
   }else if(k==='darGlass'){
    b('glass',0,1.5,0,3.95,3,.06);
    for(let i=-2;i<=2;i++)b('bronze',i*.97,1.5,0,.06,3,.18);
   }else if(k==='darStone'||k==='darTile')b(k==='darTile'?'marble':'stone',0,h/2,0,w,h||.025,d);
   else{
    if(k==='darWard')b('walnut',0,h/2,0,w,h,d-.05);
    for(let i=0;i<19;i++)b('oak',(i-9)*w/19,h/2,(d-.14)/2,.068,h,.13);
   }
   X=Z=Y=R=0;
  }
  function gate(x,z,w,y=0,car=false){
   const key='slide'+gates.length;
   if(car)part('stone',x,2.73,z,w+.16,.36,.36);
   gates.push({x,z,w,y,car,key});solid(x,z,w,.22,2.55,y,key);
   for(const s of [-1,1]){
    const name=key+s;
    part('walnut',x+s*w/4,y+1.27,z,w/2-.02,2.54,.12,0,name);
    for(let j=0;j<8;j++)part('oak',x+s*(j+.5)*w/16,y+1.27,z+.075,.027,2.49,.036,0,name);
    part('bronze',x+s*.12,y+1.19,z+.13,.043,.82,.05,0,name);
   }
  }
  if(id==='darGate'||id==='darDoor')gate(0,0,id==='darGate'?5.6:1.65,0,id==='darGate');
  else if(id!=='dar24')furnishing(id);
  else{

   function wall(x,z,w,d,y=0,h=H,m='plaster'){
    part(m,x,y+h/2,z,w,h,d);solid(x,z,w,d,h,y);
   }
   function line(x,z,len,y,vertical=false,gaps=[]){
    let a=0;
    function span(start,end,h=H,base=y,m='plaster'){
     const l=end-start,c=(end+start)/2;
     if(l>.005)wall(x+(vertical?0:c),z+(vertical?c:0),vertical?.19:l,vertical?l:.19,base,h,m);
    }
    for(const [center,w,win] of gaps){
     const l=center-w/2,r=center+w/2;span(a,l);
     if(win){
      span(l,r,.79,y,'stone');span(l,r,1.88,y+.79,'glass');
      for(const p of [l,center,r])part('bronze',x+(vertical?0:p),y+1.73,z+(vertical?p:0),vertical?.24:.055,1.93,vertical?.055:.24);
     }
     span(l,r,H-2.67,y+2.67);a=r;
    }
    span(a,len);
   }
   part('paving',0,-.135,0,23.98,.25,23.98);
   // Travertine fascia, projecting wood reveals, shaded entrance and floating lintel.
   for(const [x,w] of [[-7.66,8.4],[1.93,7.46],[11.58,.56]]){
    part('bronze',x,2.63,11.82,w,.06,.34);
    part('stone',x,2.7,11.82,w,.11,.36);
    part('walnut',x,.21,11.95,w,.3,.05);
   }
   for(const x of [-7.75,2.72]){
    for(const y of [0,H]){
     part('stone',x,y+.75,5.19,2.92,.13,.49);
     part('walnut',x,y+2.75,5.19,2.92,.14,.49);
     for(const side of [-1,1])for(let k=0;k<3;k++)
      part('oak',x+side*(1.09+k*.14),y+1.75,5.264,.066,1.89,.29);
    }
   }
   for(const x of [-4.24,-.76]){
    wall(x,5.61,.21,.26,0,3.03,'walnut');
    part('light',x,1.9,5.75,.04,1.32,.04);
    for(let j=0;j<5;j++)part('oak',x+.13*(j-2),5.1,5.35,.064,3.11,.22);
   }
   part('walnut',-2.5,3.01,5.59,3.99,.17,1.37);
   part('light',-2.5,2.92,6,3.48,.024,.06);
   part('bronze',-2.5,6.75,5.24,15.54,.085,.72);
   for(const x of [5.45,11.46])for(const z of [-8.96,1.35])wall(x,z,.18,.18,0,3.15,'bronze');
   for(const x of [5.45,11.46])part('walnut',x,3.11,-3.8,.2,.2,10.74);
   for(let i=0;i<27;i++)part('oak',8.45,3.27,-9+i*.4,6.31,.13,.25);
   part('marble',-2.5,-.028,-2.5,15,.056,15);
   for(const x of [-11.86,11.86])wall(x,0,.24,24,0,2.5,'stone');
   wall(0,-11.86,23.6,.24,0,2.5,'stone');
   for(const [x,w] of [[-7.66,8.4],[1.93,7.46],[11.58,.56]])wall(x,11.82,w,.24,0,2.6,'stone');
   gate(-2.63,11.82,1.66);gate(8.48,11.82,5.64,0,true);
   for(const x of [-3.58,-1.68,5.55,11.42]){
    part('walnut',x,1.37,11.8,.23,2.74,.37);part('light',x,2.25,12,.08,.55,.04);
   }
   part('marble',-2.63,.002,8.3,2.35,.025,6.4);
   for(const y of [0,H]){
    line(-10,-10,15,y,false,[[2,1.8,1],[6.4,2,1],[12,2,1]]);
    for(const x of [-10,5])line(x,-10,15,y,true,[[2,1.5,1],[7.2,1.4,1],[12.5,2,1]]);
    line(-10,5,15,y,false,[[2.24,2.45,1],[7.5,2,y>0],[12.7,2.5,1]]);
    line(-10,-5.6,15,y,false,[[3.4,1.12],[5.64,1.15],[10.32,1.15]]);
    for(const x of [-5.5,-1])line(x,-10,4.4,y,true);
    line(1.52,-5.6,4.8,y,true,[[2.49,1.35]]);
    line(1.52,-.8,3.48,y);line(1.52,1.18,3.48,y);
    line(3.17,-.8,1.98,y,true,[[.76,1.15]]);
    line(1.52,-.8,1.98,y,true,[[.76,1.15]]);
    line(-7.48,-3.6,4.93,y,true);
    if(y)wall(-7.55,1.33,4.9,.19,H,2.84);else line(-10,1.33,4.9,0,false,[[1.27,1.66],[3.65,1.22]]);
    if(y)line(-5.32,-3.6,4.93,H,true);
    if(!y){
     line(-5.1,1.33,3.67,0,true,[[1.2,1.25]]);
     line(1.52,1.02,3.98,0,true,[[2.46,1.3]]);
     line(-1,-7.28,6,0,false,[[4.3,1.19]]);
     line(.8,-10,2.72,0,true,[[1.3,1.14]]);
    }else{
     line(-5.5,-4,4.5,H,false,[[1.2,1.48],[3.5,1.1]]);
     line(-5.5,-5.6,1.6,H,true,[[.8,1.25]]);
     line(-1,-5.6,1.6,H,true,[[.8,1.1]]);
    }
    for(const x of [-9.88,-5.13,1.47,4.87]){
     part('stone',x,y+1.72,5.17,.36,3.44,.46);
     part('light',x,y+2.26,5.411,.07,.66,.03);
    }
    part('stone',-2.5,y+3.31,5.23,15.45,.29,.71);
    for(const [x,z] of [[-7.7,-7.8],[-3.25,-7.8],[2.9,-8.2],[-2,0],[-7,3],[3,3]]){
     part('bronze',x,y+3.2,z,1.28,.11,.44);part('light',x,y+3.13,z,1.21,.05,.39);
    }
    furnishing('darKitchen',3.25,-3.21,y,0);
    furnishing('darBath',2.28,.79,y,2);furnishing('darLav',4.49,.1,y,3);
    furnishing('darBed',-8.42,-8.55,y);furnishing('darBed',-3.03,-8.55,y);
    furnishing('darWard',-5.99,-8.6,y,3);
    furnishing('darSofa',-2.4,-2.76,y);furnishing('darTV',-4.81,-.64,y,1);
    furnishing('darTable',3.28,3.01,y,1);furnishing('darSofa',-7.68,4.38,y,2);
   }
   gate(-2.5,5,2);
   furnishing('darWash',4.38,-9.39);furnishing('darWard',-.13,-9.5);
   furnishing('darBed',3.18,-8.55,H);furnishing('darDesk',-.26,3.6,H,2);
   furnishing('darWard',-1.48,-8.03,H,3);
   for(const y of [0,H]){
    for(const x of [-8.42,-3.03]){
     part('walnut',x,y+1.3,-9.78,2.51,2.6,.09);
     for(let j=-7;j<=7;j++)part('oak',x+j*.16,y+1.84,-9.7,.048,1.42,.045);
     part('light',x,y+1.15,-9.66,2.3,.038,.04);
    }
    for(const x of [-8.68,-6.68])part('bronze',x,y+2.98,3,.045,.58,.045);
    for(const x of [-8.68,-6.68])part('light',x,y+2.68,3,.36,.16,.36,.06);
   }

   wall(-8.74,-3.6,2.52,.16,0,2.95,'oak');
   for(const y of [0,H]){
    part('jade',-2.5,y+.009,-.45,3.4,.018,2.56);
    part('linen',-2.5,y+.019,-.45,3.23,.006,2.4);
    for(const side of [-1,1]){
     part('jade',-2.5,y+.024,-.45+side*1.04,3.1,.006,.09);
     part('walnut',-2.5,y+.024,-.45+side*.91,3.1,.006,.045);
     for(let j=-7;j<=7;j++){
      R=Math.PI/4;X=-2.5+j*.2;Z=-.45+side*.74;
      part(j%2?'jade':'walnut',0,y+.024,0,.105,.005,.105);
      R=X=Z=0;
     }
    }
    // Split coffee table and hand-thrown low planter.
    part('walnut',-2.64,y+.21,-.52,.68,.39,.97,.08);
    part('marble',-2.64,y+.44,-.52,.79,.08,1.11,.04);
    part('bronze',-2.63,y+.54,-.68,.24,.16,.24,.08);
    solid(-2.64,-.52,.79,1.11,.62,y);
   }
   for(const x of [-9,-5,.35,4])furnishing('darPalm',x,6.34);
   // Straight stair spanning a dedicated void. Upper landing opens at the rear.
   for(let i=0;i<19;i++){
    const h=H*(i+1)/19,z=1.21-(i+.5)*4.81/19;
    part('oak',-8.76,h-.09,z,2.34,.18,.26);
    part('light',-8.76,h-.044,z+.132,2.24,.015,.012);
    part('oak',-6.4,H+h-.09,-2.39-z,2.05,.18,.26);
    part('light',-6.4,H+h-.044,-2.522-z,2,.015,.012);
   }
   for(const [x,z,w,d] of lower)part('marble',x,H-.104,z,w,.208,d);
   for(const [x,z,w,d] of upper)part('paving',x,roof-.104,z,w,.208,d);
   // Protective parapets, stair guard and an open-air majlis.
   for(const x of [-9.88,4.88,-7.48,-5.32]){
    const guard=x===-7.48||x===-5.32,d=guard?4.92:15,z=guard?-1.14:-2.5;
    wall(x,z,.18,d,roof,1.06,guard?'glass':'stone');
    part('bronze',x,roof+1.085,z,.215,.055,d);
   }
   wall(-6.4,-3.6,2.16,.15,roof,1.07,'bronze');
   for(const z of [-9.9,4.9]){
    wall(-2.5,z,15,.2,roof,1.06,'stone');
    part('bronze',-2.5,roof+1.085,z,15,.055,.24);
   }
   for(const x of [-3.5,3.3]){
    for(const z of [-8.4,-3.75])wall(x,z,.16,.16,roof,2.54,'walnut');
    part('walnut',x,roof+2.53,-6.08,.19,.19,5.09);
   }
   for(let i=0;i<18;i++)part('oak',-.1,roof+2.68,-8.62+i*.3,7.22,.14,.19);
   furnishing('darSofa',-.2,-7.65,roof);
   furnishing('darSofa',2.56,-6.03,roof,3);
   furnishing('darPalm',-3,-7.72,roof);
   part('jade',-.25,roof+.013,-5.82,3.89,.026,2.45);
   part('walnut',-.25,roof+.18,-5.82,1.35,.32,.59,.06);
   part('marble',-.25,roof+.37,-5.82,1.55,.09,.82,.042);
   solid(-.25,-5.82,1.55,.82,.42,roof);
  }
  return {pieces,solids,gates,chairs};
 }
 const mats={},maps=new Map();
 let studio;
 // Low resolution sky and horizon for specular highlights in scenes without an HDR probe.
 function reflection(T){
  if(studio)return studio;
  const faces=[];
  for(let i=0;i<6;i++){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
   const ctx=canvas.getContext('2d'),sky=ctx.createLinearGradient(0,0,0,64);
   for(const [stop,color] of [[0,'#89b7d8'],[.45,'#e5eff5'],[.51,'#fff5e3'],[.54,'#847666'],[1,'#d9b891']])sky.addColorStop(stop,color);
   ctx.fillStyle=i===2?'#89b7d8':i===3?'#d9b891':sky;ctx.fillRect(0,0,64,64);
   faces.push(canvas);
  }
  studio=new T.CubeTexture(faces);studio.encoding=T.sRGBEncoding;studio.needsUpdate=true;return studio;
 }
 function tile(T,url,color){
  if(!maps.has(url)){
   const t=new T.TextureLoader().load('./assets/'+url+'.webp');
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
   if(color)t.encoding=T.sRGBEncoding;
   maps.set(url,t);
  }
  return maps.get(url);
 }
 function material(T,m){
  if(mats[m])return mats[m];
  const colors={stone:0xfffbf5,paving:0xe7d4bd,white:0xfff9ee,plaster:0xf3dfc8,marble:0xffffff,linen:0xfff1d3,oak:0xfff4e2,walnut:0xaf947f,jade:0x216264,bronze:0xb5884f,black:0x101a21,steel:0x93b4c3,glass:0x599aa9,leaf:0x416135,light:0xffdf91};
  const metal=['steel','bronze'].includes(m);
  const roughness=({glass:.09,marble:.59,oak:.84,walnut:.69,steel:.18,bronze:.22,black:.19,white:.31,stone:.83})[m]??.95;
  const a=new T.MeshStandardMaterial({name:m,color:new T.Color(colors[m]).convertSRGBToLinear(),metalness:metal?.84:.025,roughness});
  if(m==='leaf')a.side=T.DoubleSide;
  if(m==='light'){a.emissive.setHex(0xffc775);a.emissiveIntensity=1.45}
  if(m==='glass'){a.transparent=true;a.opacity=.49;a.depthWrite=false;a.metalness=.26}
  if(typeof document!=='undefined'){
   const file={stone:'fascia',oak:'walnut',walnut:'walnut',marble:'porcelain',paving:'porcelain',jade:'weave',linen:'weave'}[m];
   if(file){
    const path='dar/'+file;
    a.map=tile(T,path+'-albedo',true);
    a.normalMap=tile(T,path+'-normal');a.normalScale.setScalar(m==='marble'?.46:.85);
    a.roughnessMap=tile(T,path+'-rough');
   }else if(m==='plaster'){
    a.map=tile(T,'building-textures/plaster-color-512',true);
    a.normalMap=tile(T,'building-textures/plaster-normal-256');a.normalScale.setScalar(.2);
   }
   if(metal||['glass','marble','walnut','black','oak'].includes(m)){
    a.envMap=reflection(T);a.envMapIntensity=metal?.88:m==='glass'?.72:.36;
   }
  }
  return mats[m]=a;
 }
 function leafGeometry(T,h,d){
  const g=new T.BufferGeometry(),vertices=[],index=[];
  for(let j=0;j<=8;j++){
   const t=j/8,w=Math.sin(Math.PI*t)*.075,v=h*(1.43*t-.63*t*t)+.11*Math.sin(t*3.14);
   vertices.push(-w,v,t*d,0,v+.44*w,t*d,w,v,t*d);
   if(j)for(let i=j*3;i<j*3+2;i++)index.push(i-3,i,i+1,i+1,i-2,i-3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(index);g.computeVertexNormals();return g;
 }
 // Plaster, cut stone and stained timber. Keep a shared set per finish for pooled houses.
 const finishes=[
  [0xfffaf1,0xbad3da,0xa8c8d3], [0xd48666,0xffdec4,0xffd5a7],
  [0xb3c4a4,0xe2d7b7,0xb8cab2], [0xf5d595,0xc39974,0xd7b595],
  [0x91b8ca,0xe2ebf2,0x93bde0], [0xf2c5bc,0xb78583,0xeab4aa],
  [0xe4d9c4,0x82939e,0x8da9bd], [0x79b2a8,0xe0ece1,0x97d5c6],
  [0xc6b3cd,0xede2e9,0xbca8c4], [0xffebc6,0xca845e,0xffb986],
  [0xb59075,0xf2dbc2,0xceb499], [0xe8edee,0x83a99c,0xbccfbe]
 ];
 const finishMaterials=[];
 function style(model,index,grade=0){
  const palette=finishes[index],cache=finishMaterials[index]??=[];
  for(const mesh of model.children){
   const channel=mesh.name==='plaster'?0:mesh.name==='stone'?1:mesh.name.startsWith('slide')?2:-1;
   if(channel<0)continue;
   // Upgraded houses own their tinted copies. Keep the reinforcement when moving a house.
   if(grade&&mesh.material.userData.baseColor){
    const base=mesh.material.userData.baseColor.setHex(palette[channel]).convertSRGBToLinear();
    mesh.material.color.copy(base).multiplyScalar(Math.pow(.85,grade));
    continue;
   }
   if(!cache[channel]){
    const m=mesh.material.clone();
    m.color.setHex(palette[channel]).convertSRGBToLinear();
    cache[channel]=m;
   }
   mesh.material=cache[channel];
  }
 }
 // Only the enclosed 15 m square is roofed. The rest of the 24 m plot is open.
 function cover(p){
  const r=(p.r||0)&3;
  return {x:p.x+(r<2?-2.5:2.5),z:p.z+(r===0||r===3?-2.5:2.5),w:15,d:15,base:p.y,h:roof};
 }
 function model(T,id){
  const root=new T.Group(),groups=new Map();
  for(const p of plans[id].pieces){
   const key=p.door||p.m;
   let batch=groups.get(key);
   if(!batch)groups.set(key,batch={xyz:[],uv:[],idx:[],colors:[],mat:p.door?'gate':p.m});
   const {w,h,d,round:r}=p,geo=p.m==='leaf'?leafGeometry(T,h,d):new T.BoxGeometry(w,h,d,r?4:1,r?4:1,r?4:1),pos=geo.attributes.position;
   const half=new T.Vector3(w/2-r,h/2-r,d/2-r),neg=half.clone().negate(),v=new T.Vector3(),c=v.clone();
   const start=batch.xyz.length/3;
   for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    if(r){c.copy(v).clamp(neg,half);v.sub(c).normalize().multiplyScalar(r).add(c);pos.setXYZ(i,v.x,v.y,v.z)}
    if(p.door){
     const tint=p.m==='walnut'?[.49,.41,.36]:p.m==='bronze'?[1.8,1.53,1.27]:[1,1,1];
     batch.colors.push(...tint);
    }
    const n=geo.attributes.normal;
    const size=['jade','linen'].includes(p.m)?.64:['marble','paving'].includes(p.m)?1.6:2.4;
    batch.uv.push((n.getX(i)?v.z+p.z:v.x+p.x)/size,(n.getY(i)?v.z+p.z:v.y+p.y)/size);
   }
   geo.rotateY(p.r);geo.translate(p.x,p.y,p.z);
   for(const a of pos.array)batch.xyz.push(a);
   for(const a of geo.index.array)batch.idx.push(a+start);
   geo.dispose();
  }
  for(const [key,b] of groups){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.setIndex(b.idx);g.computeVertexNormals();
   if(b.mat==='gate'){
    if(!mats.gate){mats.gate=material(T,'oak').clone();mats.gate.vertexColors=true;mats.gate.name='gate'}
    g.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));
   }
   const m=new T.Mesh(g,material(T,b.mat));m.name=key;m.castShadow=m.receiveShadow=true;root.add(m);
  }
  return root;
 }
 function surface(u,v,y){
  if(u< -10||u>5||v< -10||v>5)return 0;
  if(v>=-3.6&&v<1.32){
   const stair=t=>Math.min(19,Math.max(0,Math.ceil(t*19/4.81)))*H/19;
   if(u< -7.48&&y<roof-.48)return stair(1.21-v);
   if(u>=-7.48&&u< -5.32&&y>=H-.48)return H+stair(v+3.6);
  }
  return y>=roof-.48?roof:y>=H-.48?H:0;
 }
 function step(record,S,dt,local){
  const {m,p,solids}=record,plan=plans[p.kind];
  if(!plan?.gates.length)return;
  const actor=S.car||S,[x,z]=local(p,actor.x,actor.z);
  if((Math.abs(x)>25||Math.abs(z)>25)&&!record.opening)return;
  record.opening=false;
  for(const gate of plan.gates){
   const {w,key,car}=gate;
   const open=Math.abs(x-gate.x)<w*.5+(car?1.65:.76)&&Math.abs(z-gate.z)<(car?8:2.75)&&Math.abs(S.y-p.y)<2.9;
   const b=solids.find(o=>o.door===key);
   b.progress=Math.max(0,Math.min(1,(b.progress||0)+(open?1:-1)*dt*(car?2.15:3.2)));
   b.h=b.progress>.89?0:2.55;
   if(b.progress)record.opening=true;
   for(const side of [-1,1]){
    const leaf=m.getObjectByName(key+side);
    if(leaf){if(car){leaf.scale.y=1-.999*b.progress;leaf.position.y=b.progress*2.54}else leaf.position.x=side*w*.52*b.progress}
   }
  }
 }
 for(const [id,[ar,en,w,d,h,wood,stone]] of Object.entries(catalog)){
  const data=plans[id]=plan(id);
  G.diyar[id]={ar,en,w,d,h,wood,stone,category:id==='dar24'?'ready':'decor',solids:data.solids};
 }
 function slabs(p,rect){
  return [lower,upper].flatMap((floor,i)=>floor.map(([x,z,w,d])=>({...rect(p,w,d,.208,x,z),y:p.y+H*(i+1)-.208})));
 }
 G.SaudiHome={finishes,style,cover,slabs,plans,step,surface,model,material,roof};
})(window);
