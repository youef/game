/* Al-Waha Regional Airport — an original fictional game destination.
 * Standalone, distance-streamed world scene. No real airport layout is represented. */
(function (global) {
  'use strict';
  const DEFAULT={x:800,z:-590,minZ:-820,maxZ:-360,runwayWidth:32,minX:765,maxX:927,y:4.26};
  const TERMINAL={x:875,z:-490,w:26,d:42};
  const STAND={x:842,z:-490};
  const AID={x:899,z:-471};
  const COLLIDERS=Object.freeze([
    // Door gaps in both long façades; open pedestrian corridor through terminal.
    {x:862,z:-501.9,w:.45,d:18.2}, {x:862,z:-478.1,w:.45,d:18.2},
    {x:888,z:-501.9,w:.45,d:18.2}, {x:888,z:-478.1,w:.45,d:18.2},
    {x:875,z:-511,w:26,d:.45}, {x:875,z:-469,w:26,d:.45},
    {x:875,z:-506,w:8.5,d:1.4},
    {x:858.5,z:-435,w:5.8,d:5.8},
    {x:908,z:-466,w:2.8,d:5.9},
    {x:899,z:-471,w:1.1,d:.55},
    {x:894.5,z:-504,w:3.2,d:1.2},
    {x:894.5,z:-476,w:3.2,d:1.2}, {x:876,z:-477,w:4.9,d:2.15}
  ]);
  const SHELTERS=Object.freeze([
    {x:875,z:-490,w:29,d:44,minY:4.26,maxY:13.3},
    {x:858.5,z:-435,w:6.4,d:6.4,minY:4.26,maxY:17}
  ]);
  function texture(T,doc,kind){
    if(!doc||typeof doc.createElement!=='function')return null;
    const c=doc.createElement('canvas');c.width=c.height=256;
    const p=c.getContext('2d');if(!p)return null;
    let seed=65793;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
    p.fillStyle=kind==='asphalt'?'#a3a4a0':'#d4d3ca';p.fillRect(0,0,256,256);
    for(let i=0;i<12500;i++){
      const v=Math.round(kind==='asphalt'?72+rnd()*150:161+rnd()*72);
      p.fillStyle='rgb('+v+','+v+','+(v+(kind==='asphalt'?0:-5))+')';p.fillRect(rnd()*256,rnd()*256,rnd()<.05?3:1,rnd()<.07?2:1);
    }
    if(kind==='concrete'){p.fillStyle='rgba(60,64,62,.18)';p.fillRect(0,0,1.5,256);p.fillRect(0,0,256,1.5);}
    const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    if(T.sRGBEncoding!==undefined)tex.encoding=T.sRGBEncoding;
    if(T.SRGBColorSpace!==undefined)tex.colorSpace=T.SRGBColorSpace;
    return tex;
  }
  function build(T,doc,site={}){
    const S={...DEFAULT,...site},y=Number.isFinite(S.y)?S.y:DEFAULT.y;
    const rMin=Number.isFinite(S.runwayMin)?S.runwayMin:S.minZ,rMax=Number.isFinite(S.runwayMax)?S.runwayMax:S.maxZ;
    const x=S.x,z=(rMin+rMax)/2,len=rMax-rMin,rw=S.runwayWidth||32;
    const G=new T.Group();G.name='Regional • Al-Waha Airport';G.userData.regional=true;
    const core=new T.Group();core.name='Regional airport • core';G.add(core);
    const detail=new T.Group();detail.name='Regional airport • near detail';G.add(detail);
    const mats=new Map(),batch=new Map(),allTextures=new Set();
    const steel=(key,color,roughness,metalness,extra={})=>{
      if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color,roughness,metalness,...extra}));
      return mats.get(key);
    };
    const dark=steel('asphalt',0x3b4145,.91,.04),shoulder=steel('shoulder',0x767b78,.94,0);
    const concrete=steel('concrete',0xb1b6b4,.87,0),walk=steel('promenade',0xd7cab6,.83,.01);
    const paint=steel('paint-white',0xf0f2ed,.85,.02),yellow=steel('paint-gold',0xf8c547,.83,.02);
    const silver=steel('roof',0xafbcc3,.34,.67),brushed=steel('roof-frames',0xc4d2d6,.38,.48);
    const wall=steel('wall',0xd8d8c7,.51,.08),darkSteel=steel('dark-steel',0x293d48,.37,.53);
    const glass=steel('glass',0x578c9e,.17,.18,{transparent:true,opacity:.32,depthWrite:false,side:T.DoubleSide});
    const glassDark=steel('glass-dark',0x203d56,.21,.19,{transparent:true,opacity:.6,depthWrite:false});
    const floor=steel('interior-floor',0xe5e2d8,.37,.08),cream=steel('cream',0xf1d1a4,.57,.06);
    const archive=global.FrontierAirportSurfaceTextures;
    archive?.apply(T,floor,'marble',{repeatX:8,repeatY:14,tint:0xffffff,normalStrength:.25});
    archive?.apply(T,silver,'metal',{color:false,repeatX:4,repeatY:6});archive?.apply(T,brushed,'metal',{color:false,repeatX:2,repeatY:2});
    archive?.apply(T,dark,'wet');archive?.apply(T,concrete,'wet');
    const teal=steel('teal',0x357b89,.46,.19),leather=steel('seat-leather',0x465c60,.7,.015);
    const wood=steel('wood',0x906c47,.7,.02),green=steel('foliage',0x47744c,.91,.01);
    const sand=steel('planter-soil',0xb4a080,.91,0),metal=steel('metal',0x8997a1,.38,.7);
    const black=steel('rubber',0x242629,.94,.02),tireRim=steel('hub',0xc4cbd0,.32,.67);
    const vanWhite=steel('van',0xe6eee9,.37,.28),vanGreen=steel('aid-teal',0x138b85,.52,.08);
    const lamp=steel('lamp-white',0xeafaff,.4,.24,{emissive:0xbfe7ff,emissiveIntensity:1.3});
    const taxiLamp=steel('lamp-blue',0x77beff,.4,.2,{emissive:0x387bdf,emissiveIntensity:1.15});
    const beaconMat=steel('beacon',0x60ddd1,.34,.14,{emissive:0x36cfc2,emissiveIntensity:.7});
    const rubberMark=steel('runway-wear',0x26312f,.95,0,{transparent:true,opacity:.13,depthWrite:false});
    // Shared surface textures across road and apron, scaled per plane rather than per object.
    const at=texture(T,doc,'asphalt'),ct=texture(T,doc,'concrete');if(at)allTextures.add(at);if(ct)allTextures.add(ct);
    const tileMats=new Map();
    function tiled(material,tex,w,d){
      if(!tex)return material;
      const key=material.uuid+':'+w+':'+d;
      if(tileMats.has(key))return tileMats.get(key);
      const tx=tex.clone();tx.repeat.set(Math.max(1,w/3.8),Math.max(1,d/3.8));tx.needsUpdate=true;allTextures.add(tx);
      const m=material.clone();m.map=tx;m.bumpMap=tx;m.bumpScale=.008;
      if(material===concrete||material===walk)global.FrontierAirportVisuals?.material(T,m,'concrete',{repeatX:.85,repeatY:.85});
      if(material===concrete||material===walk||material===dark)archive?.apply(T,m,'wet');
      tileMats.set(key,m);return m;
    }
    function mesh(geo,mat,px,py,pz,parent=core){
      const m=new T.Mesh(geo,mat);m.position.set(px,py,pz);m.receiveShadow=true;parent.add(m);return m;
    }
    function slab(px,pz,w,d,mat,h=.026,tex=null){
      const m=mesh(new T.PlaneGeometry(w,d),tiled(mat,tex,w,d),px,y+h,pz);m.rotation.x=-Math.PI/2;return m;
    }
    function box(px,py,pz,w,h,d,mat,rot=0,near=false){
      if(typeof rot==='boolean'){near=rot;rot=0;}
      const key=mat.uuid+':'+near, b=batch.get(key)||{mat,near,items:[]};
      b.items.push([px,py,pz,w,h,d,rot]);batch.set(key,b);
    }
    function cyl(px,py,pz,r,h,mat,near=false,r2=r,segments=16){
      return mesh(new T.CylinderGeometry(r,r2,h,segments),mat,px,py,pz,near?detail:core);
    }
    function sign(label,sub,w,h,px,py,pz,ry=0,near=false){
      if(!doc)return;
      const c=doc.createElement('canvas');c.width=1024;c.height=256;const p=c.getContext('2d');if(!p)return;
      p.fillStyle='#102c40';p.fillRect(0,0,1024,256);p.fillStyle='#30b3b1';p.fillRect(0,0,16,256);
      p.textAlign='center';p.textBaseline='middle';p.fillStyle='#edf9f3';p.font='bold 72px Arial,sans-serif';p.fillText(label,512,92,950);
      p.font='42px Arial,sans-serif';p.fillStyle='#f8d38d';p.fillText(sub,512,190,950);
      const tx=new T.CanvasTexture(c);if(T.sRGBEncoding!==undefined)tx.encoding=T.sRGBEncoding;if(T.SRGBColorSpace!==undefined)tx.colorSpace=T.SRGBColorSpace;
      allTextures.add(tx);const m=new T.MeshBasicMaterial({map:tx,side:T.DoubleSide});
      const o=mesh(new T.PlaneGeometry(w,h),m,px,py,pz,near?detail:core);o.rotation.y=ry;
    }
    // Main surface, aprons and taxiways; all low-resolution plates with shared textures.
    slab(x,z,rw+8,len+8,shoulder,.010);
    slab(x,z,rw,len,dark,.021,at);
    slab(829,-490,30,20,concrete,.023,ct);
    slab(840,-490,58,48,concrete,.027,ct);
    slab(842,-590,21,433,dark,.023,at);
    slab(825,-750,55,12,dark,.023,at);
    slab(825,-580,55,12,dark,.023,at);
    slab(825,-390,55,12,dark,.023,at);
    slab(896.4,-490,61.2,42,walk,.020,ct);
    slab(913,-490,28,18,dark,.035,at);
    slab(921,-480,12,18,dark,.035,at); // meet game road at the east edge
    slab(902,-463,24,12,concrete,.030,ct);
    const mark=(px,pz,w,d,mat=paint)=>box(px,y+.047,pz,w,.012,d,mat);
    for(const side of [-1,1])mark(914,-490+side*8.55,25,.15);
    for(let px=902;px<=925;px+=5)mark(px,-490,2.6,.15);
    for(let pz=rMin+33;pz<rMax-23;pz+=22)mark(x,pz,.47,10.0);
    for(const side of [-1,1]) {
      mark(x+side*(rw/2-1.0),z,.32,len-7);
      for(const end of [rMin+9,rMax-9]) {
        for(let i=0;i<3;i++)mark(x+side*(3.5+i*3.5),end,1.45,7.8);
        for(let i=0;i<2;i++)mark(x+side*6.8,end+(end<z?19:-19),2,7.2);
      }
    }
    // Faint worn tire stripes, purely decorative.
    for(let i=0;i<11;i++){
      const e=i%2?rMin+60:rMax-60,dx=i%3-1;
      const strip=slab(x+dx*2.2,e,1.6+(i%3)*.45,45+(i%4)*7,rubberMark,.036);strip.rotation.z=(i%3-1)*.008;
    }
    mark(842,-590,.22,421,yellow);mark(840,-490,56,.21,yellow);
    for(let pz=-510;pz<=-470;pz+=10){mark(852,pz,9,.18,yellow);mark(856,pz+3,.18,6,yellow)}
    for(const side of [-1,1])for(let pz=rMin+11;pz<rMax;pz+=16){
      box(x+side*(rw/2+1.7),y+.15,pz,.25,.28,.25,lamp);
      box(x+side*(rw/2+1.7),y+.043,pz,.33,.06,.33,darkSteel);
    }
    for(let pz=-795;pz<-385;pz+=16){box(834.5,y+.14,pz,.18,.20,.18,taxiLamp);box(849.5,y+.14,pz,.18,.20,.18,taxiLamp)}
    // Passenger stand: markings and a low boarding kerb, not an obstruction in game.
    mark(STAND.x,-490,4,.2,yellow);mark(STAND.x-2.1,-490,.2,11,yellow);mark(STAND.x+2.1,-490,.2,11,yellow);
    for(let i=0;i<6;i++)mark(850+i*1.4,-490,.72,2.4);
    // Terminal shell: spanning arch + slender steel seams, glass facades and open entrances.
    const cx=TERMINAL.x,cz=TERMINAL.z;
    box(cx,y+.09,cz,26,.18,42,floor);
    // Two long sides are mostly glazing, broken around the public entrance.
    for(const side of [-1,1]){
      const px=cx+side*13;
      for(const pz of [-508.1,-502.3,-496.5,-483.5,-477.7,-471.9]){
        box(px,y+3.38,pz,.14,5.55,5.55,glass);
        box(px,y+.55,pz,.30,.64,5.6,wall);
        box(px,y+3.37,pz+2.86,.35,5.95,.17,darkSteel);
        box(px,y+2.72,pz,.20,.10,5.75,brushed);
      }
      box(px,y+5.46,cz,.88,1.42,5.1,darkSteel);
      box(px,y+2.7,cz-2.4,.55,5.1,.34,darkSteel);box(px,y+2.7,cz+2.4,.55,5.1,.34,darkSteel);
      for(const pz of [-507,-495,-485,-473])box(px-side*.60,y+2.95,pz,.36,5.9,.36,brushed);
      // Shelter canopy, tensile-looking sloped fascia.
      box(px+side*2.0,y+5.55,cz,4.1,.30,8.8,silver);
      box(px+side*4.0,y+2.8,cz-3.8,.25,5.4,.25,brushed);box(px+side*4.0,y+2.8,cz+3.8,.25,5.4,.25,brushed);
      box(px+side*4.1,y+5.18,cz,.15,.14,8.7,lamp,true);
      sign('مطار الواحة','AL-WAHA • REGIONAL',11,1.9,px+side*.68,y+6.76,cz,side*Math.PI/2);
    }
    for(const pz of [cz-21,cz+21]){
      box(cx,y+3.2,pz,26,6.4,.34,wall);
      box(cx,y+4.65,pz+(pz<cz?-.20:.20),16.6,2.2,.18,glassDark);
      for(let i=-4;i<=4;i++)box(cx+1.9*i,y+4.65,pz+(pz<cz?-.31:.31),.10,2.25,.08,brushed);
    }
    // Roof shape is genuinely curved (faceted at 36 segments), with separate rib pattern.
    function roofShape(half=14.4,base=6.25,crest=2.5,thick=.33){
      const sh=new T.Shape();
      for(let i=0;i<=36;i++){const a=-half+2*half*i/36,b=base+crest*Math.cos(a/half*Math.PI/2);if(i===0)sh.moveTo(a,b);else sh.lineTo(a,b);}
      for(let i=36;i>=0;i--){const a=-half+2*half*i/36,b=base+crest*Math.cos(a/half*Math.PI/2)-thick;sh.lineTo(a,b);}sh.closePath();return sh;
    }
    mesh(new T.ExtrudeGeometry(roofShape(),{depth:44,bevelEnabled:false,curveSegments:8}),silver,cx,y,cz-22);
    for(let pz=cz-20;pz<=cz+21;pz+=7){
      mesh(new T.ExtrudeGeometry(roofShape(14.5,6.43,2.51,.14),{depth:.105,steps:1,bevelEnabled:false}),brushed,cx,y,pz,detail);
    }
    // Interior: warm benches, passenger service counter, information, lighting and dividers.
    box(875,y+.77,-506,8.5,1.3,1.4,wood,true);box(875,y+1.47,-506,8.7,.12,1.5,cream,true);
    for(let px=872;px<=878;px+=3){box(px,y+1.70,-506.15,.65,.35,.12,darkSteel,true);box(px,y+1.72,-506.23,.56,.27,.025,glassDark,true);}
    sign('خدمة المسافرين','PASSENGER SERVICES',8,1.4,875,y+4.7,-510.7,0,true);
    for(const px of [869,881])for(const pz of [-501,-495,-481,-475]){
      box(px,y+.42,pz,3.6,.12,.71,metal,true);
      box(px-1.3,y+.24,pz,.23,.4,.65,darkSteel,true);box(px+1.3,y+.24,pz,.23,.4,.65,darkSteel,true);
      for(let j=-1;j<=1;j++){box(px+j*1.16,y+.60,pz,1.08,.23,.73,leather,true);box(px+j*1.16,y+1.02,pz+.34,1.08,.68,.14,leather,true);}
    }
    // Arrivals carousel, linked to the fictional regional baggage claim point.
    const carousel=new T.Group();carousel.name='Regional passenger baggage carousel';carousel.position.set(876,y,-477);detail.add(carousel);
    const oval=new T.Shape();oval.absarc(-1.36,0,.94,Math.PI/2,Math.PI*1.5,false);oval.absarc(1.36,0,.94,-Math.PI/2,Math.PI/2,false);oval.closePath();
    const beltGeometry=new T.ExtrudeGeometry(oval,{depth:.30,bevelEnabled:true,bevelThickness:.065,bevelSize:.065,bevelSegments:2,curveSegments:20});
    const belt=mesh(beltGeometry,metal,0,.37,0,carousel);belt.rotation.x=-Math.PI/2;
    const beltTop=mesh(new T.ShapeGeometry(oval,24),black,0,.74,0,carousel);beltTop.rotation.x=-Math.PI/2;
    const center=mesh(new T.BoxGeometry(2.65,.10,.68),darkSteel,0,.78,0,carousel);
    const bagGeo=new T.BoxGeometry(.52,.28,.34),bagMats=[teal,wood,darkSteel,cream];
    const bags=[];for(let i=0;i<4;i++){const bag=mesh(bagGeo,bagMats[i],0,.90,0,carousel);bag.name='Regional luggage '+(i+1);const handle=mesh(new T.BoxGeometry(.19,.04,.065),metal,0,.16,0,bag);bags.push(bag)}
    G.userData.carousel=bags;
    sign('استلام الأمتعة','BAGGAGE CLAIM',4.6,.9,876,y+2.7,-479.2,0,true);
    for(const pz of [-506,-498,-490,-482,-474]){box(875,y+6.10,pz,17,.14,.26,brushed,true);box(875,y+6.00,pz,16.8,.09,.16,lamp,true);}
    for(const px of [865,885])for(const pz of [-504,-476]){
      box(px,y+.40,pz,1.40,.80,1.35,cream,true);box(px,y+.81,pz,1.16,.12,1.11,sand,true);cyl(px,y+1.27,pz,.12,.85,wood,true);const shrub=mesh(new T.IcosahedronGeometry(.55,1),green,px,y+1.77,pz,detail);shrub.scale.set(1,1.3,1);
    }
    // Tower. Original tapered round pavilion rather than a real counterpart.
    const tx=858.5,tz=-435;
    cyl(tx,y+3.9,tz,2.15,7.8,wall,false,2.9,24);
    cyl(tx,y+8.2,tz,3.25,.80,silver,false,2.35,24);
    cyl(tx,y+10.05,tz,3.03,2.9,glassDark,false,3.03,24);
    cyl(tx,y+11.72,tz,3.4,.43,silver,false,3.4,24);
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;box(tx+Math.cos(a)*3.02,y+10.05,tz+Math.sin(a)*3.02,.17,2.9,.17,brushed,true);}
    cyl(tx,y+12.52,tz,.10,1.25,metal,true);cyl(tx,y+13.18,tz,.27,.18,lamp,true);
    // Promenade and parking forecourt.
    for(const pz of [-504,-476]){
      box(894.5,y+.4,pz,3.2,.65,1.2,cream,true);box(894.5,y+.75,pz,2.98,.10,.99,sand,true);
      for(let i=-1;i<=1;i++){const bush=mesh(new T.IcosahedronGeometry(.52,1),green,894.5+i*.93,y+1.08,pz,detail);bush.scale.set(1,.85,.75)}
    }
    for(const pz of [-501,-480])for(let px=904;px<=925;px+=7){
      box(px,y+2.45,pz,.13,4.9,.13,metal,true);box(px,y+4.95,pz,.82,.19,.40,lamp,true);
    }
    for(let px=897;px<924;px+=3.2)mark(px,-460,.10,5.7,paint);
    for(let i=0;i<8;i++)mark(892+i*1.1,-490,.55,3.5,paint);
    sign('الوصول • المغادرة','ARRIVALS  /  DEPARTURES',6.5,1.3,891,y+2.8,-490,Math.PI/2);
    // Civilian first aid van and assistance point (fictional game mission scenery).
    const vx=908,vz=-466;
    box(vx,y+.91,vz,2.40,.82,5.55,vanWhite);box(vx,y+1.92,vz+.25,2.40,1.54,4.6,vanWhite);
    box(vx,y+1.79,vz-2.22,2.13,.72,.18,glassDark);
    box(vx,y+1.66,vz-2.74,2.11,.13,.18,vanGreen);
    for(const side of [-1,1]){
      box(vx+side*1.207,y+1.30,vz+.14,.045,.38,4.4,vanGreen);
      box(vx+side*1.209,y+2.14,vz-1.53,.04,.62,.99,glassDark);
      box(vx+side*1.208,y+2.14,vz+.14,.04,.62,.87,glassDark);
      for(const dz of [-1.65,1.62]){const wheel=cyl(vx+side*1.23,y+.5,vz+dz,.48,.30,black,false,.48,18);wheel.rotation.z=Math.PI/2;const hub=cyl(vx+side*1.39,y+.5,vz+dz,.26,.045,tireRim,true,.26,14);hub.rotation.z=Math.PI/2}
      box(vx+side*.76,y+.95,vz-2.81,.35,.21,.06,lamp);
    }
    box(vx,y+2.78,vz-1.6,1.19,.18,.22,vanGreen);
    sign('مساعدة','AID',1.45,.46,vx+1.24,y+1.9,vz+.75,Math.PI/2);
    const firstAid=new T.Group();firstAid.name='Aid station • mission prop';core.add(firstAid);
    box(AID.x,y+.63,AID.z,1.1,1.25,.55,vanWhite);box(AID.x,y+.74,AID.z-.295,.76,.62,.05,vanGreen);
    box(AID.x,y+.74,AID.z-.328,.15,.43,.025,vanWhite);box(AID.x,y+.74,AID.z-.328,.43,.15,.025,vanWhite);
    sign('مركز المساعدة','ASSISTANCE POINT',3.7,.90,AID.x,y+2.0,AID.z,0);
    const marker=mesh(new T.TorusGeometry(.47,.075,8,20),beaconMat,AID.x,y+2.7,AID.z);marker.rotation.x=Math.PI/2;marker.name='Aid mission marker';G.userData.missionMarker=marker;
    // Consolidate every rectangular component into material batches. Only close details are toggled.
    const boxGeo=new T.BoxGeometry(1,1,1),m4=new T.Matrix4(),p3=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),axisY=new T.Vector3(0,1,0);
    for(const b of batch.values()){
      const im=new T.InstancedMesh(boxGeo,b.mat,b.items.length);
      for(let i=0;i<b.items.length;i++){const a=b.items[i];p3.set(a[0],a[1],a[2]);scale.set(a[3],a[4],a[5]);q.setFromAxisAngle(axisY,a[6]||0);m4.compose(p3,q,scale);im.setMatrixAt(i,m4);}
      im.instanceMatrix.needsUpdate=true;im.receiveShadow=true;im.frustumCulled=false;b.near?detail.add(im):core.add(im);
    }
    const drill=new T.Group();drill.name='Fictional fire training marker';drill.position.set(915,DEFAULT.y,-455);const drillBase=new T.Mesh(new T.CylinderGeometry(.65,.76,.13,16),new T.MeshStandardMaterial({color:0x374249,roughness:.8}));drillBase.position.y=.08;drill.add(drillBase);const drillSignal=new T.Mesh(new T.ConeGeometry(.34,.72,12),new T.MeshStandardMaterial({color:0xffa94a,emissive:0xe06b24,emissiveIntensity:.65,roughness:.5}));drillSignal.position.y=.5;drill.add(drillSignal);core.add(drill);
    if(global.FrontierTerminal?.buildBoundary)global.FrontierTerminal.buildBoundary(T,core,global.FrontierTerminal.REGIONAL_FENCES,()=>y);
    global.FrontierAirportServiceHub?.build(T,G,doc,'regional',()=>y);
    G.userData.near=detail;G.userData.resources={allTextures,mats,tileMats};G.userData.colliders=COLLIDERS;G.userData.shelters=SHELTERS;
    return G;
  }
  function update(group,dt,time,detailLevel=true){
    if(!group||!group.userData.regional)return;
    const close=typeof detailLevel==='boolean'?detailLevel:typeof detailLevel==='number'?(detailLevel<=1?detailLevel>.4:detailLevel<210):detailLevel?.distance<210;
    if(group.userData.near)group.userData.near.visible=!!close;
    if(close&&group.userData.carousel)for(let i=0;i<group.userData.carousel.length;i++){const t=(Number.isFinite(time)?time:0)*.20+i*Math.PI/2,b=group.userData.carousel[i];b.position.set(1.86*Math.cos(t),.90,.68*Math.sin(t));b.rotation.y=Math.atan2(-1.86*Math.sin(t),.68*Math.cos(t))}

    const marker=group.userData.missionMarker;
    if(marker){const t=Number.isFinite(time)?time:0;marker.position.y=DEFAULT.y+2.7+Math.sin(t*2.1)*.09;marker.rotation.z=t*.65;marker.visible=!!close;}
  }
  function dispose(group){
    if(!group)return;
    const geometries=new Set(),materials=new Set(),textures=new Set(group.userData?.resources?.allTextures||[]);
    group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material){for(const m of (Array.isArray(o.material)?o.material:[o.material])){materials.add(m);for(const key in m)if(m[key]?.isTexture)textures.add(m[key]);}}});
    for(const m of group.userData?.resources?.mats?.values()||[])materials.add(m);
    for(const m of group.userData?.resources?.tileMats?.values()||[])materials.add(m);
    for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)if(!t.userData?.airportShared)t.dispose();
    if(group.parent)group.parent.remove(group);
    while(group.children.length)group.remove(group.children[0]);
  }
  global.FrontierRegionalScene=Object.freeze({build,update,dispose,collisionRects:COLLIDERS,weatherShelters:SHELTERS,terminal:TERMINAL,stand:STAND,aid:AID});
})(typeof window!=='undefined'?window:globalThis);
