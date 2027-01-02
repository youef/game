/* Original civilian game vessels. Arcade-only motion and fictional routes; not real-world sailing guidance. */
(function(global){
 'use strict';
 if(typeof module!=='undefined'&&module.exports){
  require('./marine-hands.js');require('./marine-craft.js');require('./marine-dynamics.js');require('./marine-fx.js');
 }
 const craft=global.MarineCraft,drive=global.MarineDynamics,foam=global.MarineFX;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const MODE=Object.freeze({ship:{length:14.8,beam:4.65,draft:.66,top:25,reverse:8,steer:.88,boardRange:15,name:'سفينة المستكشف'},boat:{length:8.65,beam:2.86,draft:.59,top:19,reverse:7,steer:1.25,boardRange:6.5,name:'قارب الرحلات'}});
 const DOCKS=Object.freeze({home:{id:'home',name:'مرسى المدينة',x:646,z:405,exitX:634,exitZ:397},island:{id:'island',name:'جزيرة الديناصورات',x:1570,z:516.8,exitX:1570,exitZ:510}});
 const OUTBOUND=[[665,405],[651,332],[715,332],[910,462],[1235,505],[1490,516.8],[1548,516.8],[1570,516.8]];
 const INBOUND=[[1548,516.8],[1490,516.8],[1235,505],[910,462],[715,332],[651,332],[665,405],[646,405]];
 const cache=new WeakMap();
 function dataTexture(T,kind){
  const w=kind==='wake'?64:128,h=kind==='wake'?128:128,buf=new Uint8Array(w*h*4);
  let seed=68443;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   seed=(1664525*seed+1013904223)>>>0;const v=seed/4294967296,k=(y*w+x)*4;
   if(kind==='wake'){const u=x/(w-1)*2-1,t=y/(h-1),tail=Math.pow(Math.sin(Math.PI*t),.55),band=Math.exp(-Math.pow(Math.abs(u)-(.2+.61*t),2)/.024),center=Math.exp(-u*u/.095)*(1-t)*.43;buf[k]=232;buf[k+1]=251;buf[k+2]=247;buf[k+3]=Math.round(clamp((band*.72+center)*tail*(.38+.58*v),0,1)*210)}
   else{const wave=Math.sin(x*.48+Math.sin(y*.12)*1.4)*.08,grain=.55+wave+.15*v;buf[k]=Math.round(grain*255);buf[k+1]=Math.round(grain*205);buf[k+2]=Math.round(grain*149);buf[k+3]=255}
  }
  const tx=new T.DataTexture(buf,w,h,T.RGBAFormat);tx.encoding=T.sRGBEncoding;tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearFilter;
  if(kind!=='wake'){tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(2,5)}
  tx.needsUpdate=true;return tx;
 }
 function vesselPrototype(T,kind){
  let by=cache.get(T);if(!by){by=new Map();cache.set(T,by)}
  if(by.has(kind))return by.get(kind);
  const spec=MODE[kind]||MODE.boat,L=spec.length,B=spec.beam,ferry=kind==='ship',deckY=ferry?1.22:.48;
  const materials={};
  const mat=(name,color,r=.55,m=0,extra={})=>materials[name]=new T.MeshStandardMaterial({color,roughness:r,metalness:m,...extra});
  const hull=mat('hull',ferry?0x17566e:0xe6e8de,.38,.35),keel=mat('keel',0x20303a,.76,.10),trim=mat('trim',0xefe8cb,.44,.11),gold=mat('gold',0xd2ad65,.46,.22);
  const floor=mat('floor',0xd8c7aa,.78,0),wood=dataTexture(T,'wood');floor.map=wood;floor.bumpMap=wood;floor.bumpScale=.012;
  const white=mat('white',0xe8ece6,.48,.12),steel=mat('metal',0xb2c2cc,.37,.65),rubber=mat('rubber',0x202c34,.91),navy=mat('navy',0x294455,.65,.08);
  const glass=mat('glass',0x61a1ba,.18,.15,{transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide});
  const cushion=mat('seat',ferry?0x397e82:0x407881,.61,.02),dark=mat('dash',0x192a35,.57,.10);
  const orange=mat('lifering',0xe79036,.58,.03),warm=mat('light',0xf6e4b0,.32,.04,{emissive:0xf2c780,emissiveIntensity:.65});
  const shadow=mat('shadow',0x111e28,.84,.02),whiteGlow=mat('marking',0xf4efdf,.70,.03);
  const root=new T.Group();root.name=ferry?'مستكشف البحار • Ferry':'قارب الرحلات • Explorer boat';
  const boxes=new Map(),unit=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,16,9),cyl=new T.CylinderGeometry(1,1,1,16);
  function mesh(p,g,m,x,y,z,sx=1,sy=1,sz=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);p.add(o);o.receiveShadow=true;return o}
  function box(p,m,x,y,z,w,h,d,rotation=0,batched=true){
   if(!batched||p!==root){const o=mesh(p,unit,m,x,y,z,w,h,d);o.rotation.y=rotation;return o}
   const a=boxes.get(m)||[];a.push([x,y,z,w,h,d,rotation]);boxes.set(m,a);
  }
  function tube(p,m,x,y,z,r,h){return mesh(p,cyl,m,x,y,z,r,h,r)}
  function rod(p,a,b,r,m){
   const f=new T.Vector3(...a),g=new T.Vector3(...b),d=g.clone().sub(f),o=mesh(p,cyl,m,...f.clone().add(g).multiplyScalar(.5).toArray(),r,d.length(),r);
   o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
  }
  // Smooth curved hull cross-sections, welded-looking band, distinct submerged shell and deck.
  const stations=[[-.5,.62],[-.46,.85],[-.34,.98],[-.14,1],[.13,1],[.29,.88],[.39,.67],[.46,.36],[.50,.018]],cross=[[-1,1],[-.96,.68],[-.77,.26],[-.38,.04],[0,0],[.38,.04],[.77,.26],[.96,.68],[1,1]];
  const verts=[],uv=[],side=[],bottom=[],deck=[];
  for(const [z,w] of stations)for(const [s,u] of cross){verts.push(s*B*.5*w,-spec.draft+(deckY+spec.draft)*u,z*L);uv.push((s+1)/2,z+.5)}
  for(let j=0;j<stations.length-1;j++)for(let i=0;i<cross.length-1;i++){
   const a=j*cross.length+i,b=a+cross.length,idx=i<2||i>5?side:bottom;idx.push(a,b,a+1,a+1,b,b+1)
  }
  for(let j=0;j<stations.length-1;j++){const a=j*cross.length,b=a+cross.length;deck.push(a,a+cross.length-1,b,b,a+cross.length-1,b+cross.length-1)}
  for(let j=1;j<cross.length-1;j++)side.push(0,j,j+1);
  function surf(indices,m,offset=0){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();const o=mesh(root,g,m,0,offset,0);return o}
  for(const m of [hull,keel,floor])m.side=T.DoubleSide;
  surf(bottom,keel).name='Smooth submerged curved hull';surf(side,hull).name='Premium painted curved hull';surf(deck,floor,.018).name='Marine deck';
  for(const side of [-1,1]){
   // Narrow waterline trim follows the same curved hull stations.
   const stripe=stations.map(([z,w])=>[side*B*.465*w,deckY-.21,z*L]);
   for(let i=0;i<stripe.length-1;i++)rod(root,stripe[i],stripe[i+1],.024,white);
   const points=stations.map(([z,w])=>[side*B*.49*w,deckY-.10,z*L]);
   for(let i=0;i<points.length-1;i++)rod(root,points[i],points[i+1],ferry?.046:.035,gold);
  }
  // Stern and foredeck rail structures.
  const railY=deckY+(ferry?.86:.49),railExtent=L*(ferry?.35:.26);
  for(const s of [-1,1]){
   const x=s*B*.43;
   const rear=-L*.40,front=ferry?L*.25:L*.29;
   rod(root,[x,railY,rear],[x,railY,front],.037,steel);
   rod(root,[x,railY-.29,rear],[x,railY-.29,front],.025,steel);
   for(let p=rear;p<=front+.01;p+=ferry?1.45:1.05)tube(root,steel,x,(deckY+railY)/2,p,.032,railY-deckY);
  }
  // Civillian wheelhouse: actually transparent windshield and detailed seat/controls.
  const cabinB=ferry?B*.78:B*.72,cabinD=ferry?L*.38:L*.25,cabinZ=ferry?.55:.22,wallY=deckY+.73,upper=ferry?3.55:1.78;
  if(ferry){
   box(root,white,0,deckY+.42,cabinZ,cabinB,.8,cabinD);
   const glassHeight=upper-(deckY+.81),glassY=(upper+deckY+.81)/2;
   box(root,glass,0,glassY,cabinZ+cabinD*.5+.015,cabinB-.16,glassHeight,.035,0,false);
   box(root,glass,0,glassY,cabinZ-cabinD*.5-.015,cabinB-.16,glassHeight,.035,0,false);
   for(const side of [-1,1]){
    for(let j=-1;j<=1;j++){box(root,glass,side*(cabinB*.5-.016),glassY,cabinZ+j*cabinD*.31,.035,glassHeight,cabinD*.29,0,false)}
    for(let j=-2;j<=2;j++)box(root,steel,side*cabinB*.5,glassY,cabinZ+j*cabinD*.235,.075,glassHeight+.09,.085);
   }
   for(const x of [-cabinB/2,0,cabinB/2]){
    box(root,steel,x,glassY,cabinZ+cabinD/2,.075,glassHeight+.13,.075);box(root,steel,x,glassY,cabinZ-cabinD/2,.075,glassHeight+.13,.075);
   }
   box(root,white,0,upper+.11,cabinZ,cabinB+.35,.21,cabinD+.40);
   const roof=mesh(root,sphere,white,0,upper+.21,cabinZ,cabinB*.56,.16,cabinD*.53);
   // Raised open flybridge: a real visible driving platform, clear behind the helm.
   box(root,steel,0,upper+.39,cabinZ,cabinB*.88,.14,cabinD*.83);
   box(root,floor,0,upper+.48,cabinZ,cabinB*.83,.045,cabinD*.78);
   const flyY=upper+.50,flyW=cabinB*.42,flyBack=cabinZ-cabinD*.39,flyFront=cabinZ+cabinD*.39;
   for(const side of [-1,1]){
    const x=side*flyW;
    rod(root,[x,flyY+.91,flyBack],[x,flyY+.91,flyFront],.032,steel);
    rod(root,[x,flyY+.48,flyBack],[x,flyY+.48,flyFront],.023,steel);
    for(const z of [flyBack,flyBack+1.15,flyFront-1.15,flyFront])tube(root,steel,x,flyY+.45,z,.029,.9);
   }
   // Open center rear and transparent windscreen preserve a clear view of the driver.
   const wind=box(root,glass,0,flyY+1.37,flyFront-.15,cabinB*.78,.62,.045,0,false);wind.rotation.x=-.15;
   for(const x of [-flyW,flyW])rod(root,[x,flyY+.95,flyFront],[x,flyY+1.68,flyFront-.12],.027,steel);
   tube(root,steel,flyW-.12,flyY+.90,flyFront+.10,.06,1.73);box(root,white,flyW-.12,flyY+1.81,flyFront+.10,.66,.095,.16);
   ballLight(root,flyW-.12,flyY+1.91,flyFront+.10,.085,warm);
   // Ladder from the stern deck, with non-slip steps and tubular handrails.
   for(let i=0;i<9;i++){const z=flyBack-.12-(8-i)*.17,y=deckY+.23+i*(flyY-deckY-.23)/8;box(root,steel,0,y,z,.68,.08,.23)}
   for(const x of [-.38,.38])rod(root,[x,deckY+.85,flyBack-1.5],[x,flyY+.72,flyBack],.035,steel);
   // Stowage and two deck benches, no weapons.
   for(const side of [-1,1]){box(root,white,side*B*.31,deckY+.26,-L*.33,.54,.51,1.60);box(root,cushion,side*B*.31,deckY+.55,-L*.33,.57,.15,1.65);box(root,cushion,side*B*.415,deckY+.80,-L*.33,.15,.52,1.61)}
  }else{
   box(root,white,0,deckY+.46,cabinZ+cabinD*.37,cabinB*.82,.88,.52);
   const pane=box(root,glass,0,deckY+.88,cabinZ+cabinD*.42,cabinB,.50,.035,0,false);pane.rotation.x=-.23;
   for(const x of [-cabinB*.5,cabinB*.5])rod(root,[x,deckY+.55,cabinZ+cabinD*.4],[x,deckY+1.10,cabinZ+cabinD*.27],.035,steel);
   for(const z of [-L*.28])box(root,cushion,0,deckY+.28,z,B*.72,.27,.54);
   box(root,dark,0,deckY+.1,-L*.42,.53,.58,.65);
  }
  const driverY=ferry?upper+.503:deckY+.022,driverZ=ferry?cabinZ+.15:cabinZ-.52;
  const controlZ=driverZ+.77,controlY=driverY+1.02,helmRadius=ferry?.225:.175;
  if(ferry){
   box(root,white,0,driverY+.48,controlZ,cabinB*.64,.92,.48);
   box(root,rubber,0,driverY+.014,driverZ,.82,.025,.76);
  }
  const panel=mesh(root,unit,dark,0,controlY,controlZ,cabinB*(ferry?.69:.73),.18,.32);panel.rotation.x=-.14;
  const wheel=new T.Group();wheel.name='Turning ship helm';wheel.position.set(0,driverY+1.16,driverZ+.43);root.add(wheel);
  mesh(wheel,new T.TorusGeometry(helmRadius,.032,10,32),rubber,0,0,0);
  mesh(wheel,new T.TorusGeometry(helmRadius-.033,.012,6,32),steel,0,0,.002);
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3,o=mesh(wheel,unit,steel,Math.sin(a)*helmRadius*.46,Math.cos(a)*helmRadius*.46,0,.027,helmRadius*.90,.026);o.rotation.z=-a}
  mesh(wheel,sphere,steel,0,0,.03,.058,.058,.035);
  const screen=new T.Group();screen.name='Ship route display';screen.position.set(-cabinB*.23,controlY+.15,controlZ-.14);root.add(screen);mesh(screen,unit,shadow,0,0,.02,.41,.28,.07);mesh(screen,new T.PlaneGeometry(.36,.22),warm,0,0,-.026).name='Chart display surface';
  // Console detail: recessed dials, grip throttle and small illuminated keys.
  for(const x of [cabinB*.14,cabinB*.28]){
   const g=mesh(root,cyl,steel,x,controlY+.115,controlZ-.16,.087,.022,.087);g.rotation.x=Math.PI/2;
   const n=mesh(root,cyl,shadow,x,controlY+.115,controlZ-.177,.066,.017,.066);n.rotation.x=Math.PI/2;
   box(root,warm,x,controlY+.115,controlZ-.188,.012,.082,.008);
  }
  for(let i=0;i<5;i++)box(root,i%2?warm:navy,cabinB*.10+i*.044,controlY+.035,controlZ-.175,.027,.028,.013);
  const lever=rod(root,[cabinB*.32,controlY+.10,controlZ+.04],[cabinB*.32,controlY+.32,controlZ-.04],.024,steel);
  mesh(root,sphere,rubber,cabinB*.32,controlY+.33,controlZ-.046,.058,.038,.045);
  const marker=new T.Object3D();marker.name='Driver deck anchor';marker.position.set(0,driverY,driverZ);root.add(marker);
  // Deck trim and orange liferings.
  for(const side of [-1,1]){
   const x=side*B*.46,z=ferry?-L*.31:-L*.31;
   const ring=mesh(root,new T.TorusGeometry(ferry?.28:.21,.07,8,20),orange,x,deckY+.55,z);ring.rotation.y=side*Math.PI/2;
   for(let j=0;j<4;j++){const a=j*Math.PI/2,o=mesh(root,unit,whiteGlow,x,deckY+.55+Math.sin(a)*(ferry?.28:.21),z+Math.cos(a)*(ferry?.28:.21),.045,.11,.12);o.rotation.x=a}
   tube(root,rubber,x,deckY-.08,-L*.19,.10,.45);
  }
  function ballLight(p,x,y,z,r,m){return mesh(p,sphere,m,x,y,z,r,r,r)}
  ballLight(root,0,ferry?upper+.29:deckY+.8,L*.32,.075,warm);
  const red=mat('port lens',0xbf3138,.31,.1,{emissive:0x9b2029,emissiveIntensity:.75}),green=mat('starboard lens',0x3eac83,.31,.1,{emissive:0x217c51,emissiveIntensity:.75});
  for(const side of [-1,1]){
   const x=side*B*.43,z=L*.19;box(root,dark,x,deckY+.67,z,.18,.20,.23);
   ballLight(root,x+side*.08,deckY+.69,z,.074,side<0?red:green);
  }
  for(const z of [-L*.41,L*.31])for(const x of [-B*.25,B*.25]){
   box(root,shadow,x,deckY+.065,z,.21,.11,.28);
   tube(root,steel,x,deckY+.19,z,.076,.22);
   box(root,steel,x,deckY+.30,z,.30,.08,.13);
  }
  // Shared static geometry is batched by material. Animated helm and transparent glass remain meshes.
  const matrix=new T.Matrix4(),p3=new T.Vector3(),q=new T.Quaternion(),sz=new T.Vector3(),axis=new T.Vector3(0,1,0);
  for(const [m,items] of boxes){const batch=new T.InstancedMesh(unit,m,items.length);for(let i=0;i<items.length;i++){const a=items[i];p3.set(a[0],a[1],a[2]);sz.set(a[3],a[4],a[5]);q.setFromAxisAngle(axis,a[6]);matrix.compose(p3,q,sz);batch.setMatrixAt(i,matrix)}batch.instanceMatrix.needsUpdate=true;batch.frustumCulled=false;batch.receiveShadow=true;root.add(batch)}
  const result={root,materials,spec,deckY,controlY,controlZ,upper,driverY,driverZ,helmRadius,textureApplied:false,wakeTexture:dataTexture(T,'wake')};
  by.set(kind,result);return result;
 }
 function create(T,doc,{kind='boat',routeCapable=false}={}){
  if(kind==='boat')return craft.create(T,doc,MODE.boat,routeCapable);
  kind=kind==='ship'?'ship':'boat';const proto=vesselPrototype(T,kind),g=proto.root.clone(true);g.name=MODE[kind].name;
  const wakeMat=new T.MeshBasicMaterial({map:proto.wakeTexture,color:0xe7fbfa,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const wake=new T.Mesh(new T.PlaneGeometry(proto.spec.beam*1.9,proto.spec.length*1.8),wakeMat);wake.name='Animated wake foam';wake.rotation.x=-Math.PI/2;wake.position.set(0,.025,-proto.spec.length*1.18);g.add(wake);
  const sprayMat=new T.MeshBasicMaterial({map:proto.wakeTexture,color:0xe5f6f6,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
  const sprayGeometry=new T.PlaneGeometry(proto.spec.beam*.76,proto.spec.length*.54),sprays=[];
  for(const side of [-1,1]){const m=new T.Mesh(sprayGeometry,sprayMat);m.name='Bow water foam '+side;m.rotation.set(-Math.PI/2,0,side*.26);m.position.set(side*proto.spec.beam*.39,.04,proto.spec.length*.36);m.visible=false;g.add(m);sprays.push(m)}
  let screenCtx=null,screenTex=null,labelTex=null;
  if(doc&&kind==='ship'){
   try{
    const canvas=doc.createElement('canvas');canvas.width=256;canvas.height=160;screenCtx=canvas.getContext('2d');if(screenCtx){screenTex=new T.CanvasTexture(canvas);screenTex.encoding=T.sRGBEncoding;const screen=g.getObjectByName('Chart display surface');screen.material=new T.MeshBasicMaterial({map:screenTex,side:T.DoubleSide})}
    const c=doc.createElement('canvas');c.width=512;c.height=120;const p=c.getContext('2d');if(p){p.fillStyle='#1c4d64';p.fillRect(0,0,512,120);p.fillStyle='#f6e3b9';p.textAlign='center';p.font='bold 43px Arial';p.fillText('سفينة المستكشف',256,56);p.font='23px Arial';p.fillText('DINO ISLAND EXPLORER',256,94);labelTex=new T.CanvasTexture(c);labelTex.encoding=T.sRGBEncoding;for(const side of [-1,1]){const o=new T.Mesh(new T.PlaneGeometry(2.1,.48),new T.MeshBasicMaterial({map:labelTex,side:T.DoubleSide}));o.position.set(side*proto.spec.beam*.395,proto.upper+.01,.38);o.rotation.y=side*Math.PI/2;g.add(o)}}
   }catch{}
  }
  return {g,wake,sprays,sprayMat,sprayGeometry,kind,routeCapable:!!routeCapable,length:proto.spec.length,beam:proto.spec.beam,deckY:proto.deckY,proto,screenCtx,screenTex,labelTex,screenAt:-Infinity,helm:g.getObjectByName('Turning ship helm'),speed:0,steering:0,assist:null,cameraMode:'chase'};
 }
 function prepareTexture(T,b){
  const p=b.proto;if(!p||p.textureApplied||!global.FrontierAirportSurfaceTextures?.apply)return;p.textureApplied=true;
  global.FrontierAirportSurfaceTextures.apply(T,p.materials.metal,'metal',{repeatX:3,repeatY:3,immediate:true,normalStrength:.14});
  const build=global.FrontierBuildFinishes;build?.prepare(T).then(()=>build.applyMaterial(T,p.materials.floor,'timber',{replaceMap:true,bumpScale:.008})).catch(()=>{});
 }
 function beginRoute(b,target=null){
  if(!b.routeCapable)return false;
  if(target!=='home'&&target!=='island')target=b.x>1100?'home':'island';
  // Separate approach and berth from the ferry and the waiting return boat.
  let path=target==='island'?OUTBOUND:INBOUND;
  if(b.kind==='boat')path=target==='island'?
   [...OUTBOUND.slice(0,-2),[1546,504.7],[1564,504.7]]:
   [...INBOUND.slice(0,-2),[665,397],[643,397]];
  const near=path.map((point,i)=>({i,d:Math.hypot(b.x-point[0],b.z-point[1])})).sort((a,c)=>a.d-c.d)[0];
  // At a dock choose the first offshore waypoint; from open game sea join the next nearest point.
  const i=target==='island'&&Math.hypot(b.x-DOCKS.home.x,b.z-DOCKS.home.z)<65||target==='home'&&Math.hypot(b.x-DOCKS.island.x,b.z-DOCKS.island.z)<65?0:Math.min(path.length-1,near.i);
  const departure=target==='island'?DOCKS.home:DOCKS.island,goalSign=target==='island'?1:-1;
  // In the game, a vessel facing a pier backs out into the open sea before making a turn.
  const backout=Math.hypot(b.x-departure.x,b.z-departure.z)<26&&Math.sin(b.th)*goalSign<-.1?{heading:target==='island'?-Math.PI/2:Math.PI/2,until:target==='island'?657:1545,sign:goalSign}:null;
  b.assist={target,path,index:i,blocked:0,done:false,backout};b.arrival=null;return true;
 }
 function stopRoute(b){b.assist=null}
 function validWater(b,x,z,th,env){
  const spec=MODE[b.kind]||MODE.boat;if(!env.isW(x,z)||env.height(x,z)>-.6||x<=env.minX||x>=env.maxX||Math.abs(z)>=env.maxZ)return false;

  const sx=Math.sin(th),sz=Math.cos(th),rx=Math.cos(th),rz=-Math.sin(th),a=spec.length*.38,c=spec.beam*.40;
  for(const [f,r] of [[0,0],[a,0],[-a,0],[0,c],[0,-c],[a*.60,c*.67],[a*.60,-c*.67],[-a*.60,c*.67],[-a*.60,-c*.67]]){
   const px=x+sx*f+rx*r,pz=z+sz*f+rz*r;
   if(!env.isW(px,pz)||env.height(px,pz)>-spec.draft||env.deck?.(px,pz)!=null||px<=env.minX||px>=env.maxX||Math.abs(pz)>=env.maxZ)return false;
  }
  return true;
 }
 function advance(b,dt,f,r,env){
  const spec=MODE[b.kind]||MODE.boat;dt=clamp(dt,0,.10);f=clamp(Number(f)||0,-1,1);r=clamp(Number(r)||0,-1,1);
  let assisted=!!b.assist&&!b.assist.done,desired=f>=0?f*spec.top:f*spec.reverse,turn=-r,notice='';
  if(assisted&&(Math.abs(f)>.34||Math.abs(r)>.34)){stopRoute(b);assisted=false;notice='تحكم يدوي بالسفينة'}
  if(assisted){
   const a=b.assist,path=a.path;
   if(a.backout&&a.backout.sign*(b.x-a.backout.until)>=0)a.backout=null;
   if(a.backout){
    const delta=wrap(a.backout.heading-b.th);turn=clamp(delta*1.5,-1,1);desired=Math.abs(delta)<.12?-Math.min(5.8,spec.reverse):0;
   }else{
    let wp=path[a.index],distance=Math.hypot(wp[0]-b.x,wp[1]-b.z);
    while(distance<11&&a.index<path.length-1){wp=path[++a.index];distance=Math.hypot(wp[0]-b.x,wp[1]-b.z)}
    const final=a.index===path.length-1;
    if(final&&distance<1.35&&Math.abs(b.speed)<.7){b.speed=0;const aligned=a.target==='island'?Math.PI/2:-Math.PI/2;if(validWater(b,b.x,b.z,aligned,env))b.th=aligned;a.done=true;b.arrival=a.target;notice='وصلت إلى '+DOCKS[a.target].name+' · يمكنك النزول';return {notice,arrived:true}}
    const delta=wrap(Math.atan2(wp[0]-b.x,wp[1]-b.z)-b.th);
    turn=clamp(delta*1.45,-1,1);
    desired=Math.min(spec.top*.88,final?Math.max(.2,distance*.66):Math.max(4,distance*.6))*clamp(1-Math.abs(delta)/1.45,0,1);
    if(Math.abs(delta)>.95)desired=0;
   }
  }
  if(b.kind==='boat'&&b.fuel<=0){stopRoute(b);assisted=false}
  if(b.kind==='boat'&&!assisted){
   const result=drive.simulate(b,dt,b.pedal||f,r,env,validWater);
   if(result.blocked&&!b.blocked)notice='مياه ضحلة · ارجع للخلف';
   b.blocked=result.blocked;
   return {...result,notice};
  }
  if(b.kind==='boat'){
   b.run=true;b.ignition=lerp(b.ignition,1,1-Math.exp(-dt*3));b.power=desired/spec.top;
  }
  if(b.braking)desired=0;
  const old=b.speed||0;b.speed=lerp(old,desired,1-Math.exp(-dt*(b.braking?3.7:Math.abs(desired)>Math.abs(old)?1.15:1.65)));
  if(Math.abs(b.speed)<.04&&Math.abs(desired)<.05)b.speed=0;
  const steeringScale=assisted?.94:clamp(Math.abs(b.speed)/3,.28,1);
  const nextTH=wrap(b.th+turn*spec.steer*steeringScale*dt*(assisted?1:b.speed<-.1?-1:1));
  const legalTurn=validWater(b,b.x,b.z,nextTH,env),turnBlocked=!legalTurn&&Math.abs(turn)>.1;
  if(legalTurn)b.th=nextTH;
  const x=b.x+Math.sin(b.th)*b.speed*dt,z=b.z+Math.cos(b.th)*b.speed*dt;
  const valid=validWater(b,x,z,b.th,env);
  if(valid){b.x=x;b.z=z;if(assisted){if(turnBlocked&&Math.abs(b.speed)<.25)b.assist.blocked+=dt;else b.assist.blocked=0;if(b.assist.blocked>2.8){stopRoute(b);notice='المسار مسدود هنا · استخدم التحكم اليدوي'}}}
  else{
   b.speed*=.25;
   if(assisted){b.assist.blocked+=dt;if(b.assist.blocked>2.8){stopRoute(b);notice='المسار مسدود هنا · استخدم التحكم اليدوي'}}
  }
  b.steering=lerp(b.steering||0,turn,Math.min(1,dt*6));
  return {notice,arrived:false,blocked:!valid};
 }
 function exitPoint(b,env,force=false){
  const dHome=Math.hypot(b.x-DOCKS.home.x,b.z-DOCKS.home.z),dIsland=Math.hypot(b.x-DOCKS.island.x,b.z-DOCKS.island.z);
  if(!force&&Math.abs(b.speed)>.9&&b.routeCapable)return null;
  if(b.routeCapable){
   const dock=dHome<dIsland?DOCKS.home:DOCKS.island;
   if(b.kind==='boat'&&Math.abs(b.x-642)<3&&Math.abs(b.z-394)<6){
    const x=637.7,z=clamp(b.z,394,400),y=env.deck?.(x,z);
    if(y!=null)return {x,y,z,dock:'home'};
   }
   if(Math.min(dHome,dIsland)<(b.kind==='ship'?21:15)){
    const x=dock.id==='island'?clamp(b.x,1560,1608):dock.exitX,z=dock.exitZ,y=env.deck?.(x,z);
    if(y!=null)return {x,y,z,dock:dock.id};
   }
   if(b.kind==='ship'&&!force)return null;
  }
  const side=b.kind==='ship'?b.beam/2+1.3:2.2,x=b.x+Math.cos(b.th)*side,z=b.z-Math.sin(b.th)*side;
  return {x,z,y:env.isW(x,z)&&env.deck?.(x,z)==null?-.9:env.surface(x,z)};
 }
 function waterEffects(b,signedSpeed,steer){
  const speed=Math.abs(signedSpeed||0);
  b.wake.material.opacity=clamp(speed*.031,0,.48);b.wake.scale.y=.63+clamp(speed/18,0,1.2);b.wake.scale.x=.78+clamp(speed/28,0,.35);
  b.sprayMat.opacity=clamp((speed-2)*.018,0,.31);
  for(let i=0;i<b.sprays.length;i++){const m=b.sprays[i],side=i===0?-1:1;m.visible=speed>2;m.position.x=side*b.beam*(.37+speed*.002);m.position.z=Math.sign(signedSpeed)*b.length*.36;m.rotation.z=side*.26+steer*.12;m.scale.setScalar(.75+Math.min(.35,speed*.013))}
 }
 function updateVisual(T,b,dt,t,waterY=0,visible=true){
  if(!b.g)return;
  if(b.kind==='boat'){drive.visual(T,b,dt,t,waterY);foam.foam(T,b);return}
  if(visible)prepareTexture(T,b);
  const speed=Math.abs(b.speed),ship=b.kind==='ship';b.g.position.set(b.x,waterY+Math.sin(t*1.7+b.x*.1)*(ship?.095:.065),b.z);
  b.g.rotation.order='YXZ';b.g.rotation.set(Math.sin(t*1.45)*.018+Math.sign(b.speed)*Math.min(.035,speed*.0015),b.th,Math.sin(t*1.18)*.028-(b.steering||0)*Math.min(.11,speed*.004));
  waterEffects(b,b.speed,b.steering||0);
  if(b.helm)b.helm.rotation.z=-(b.steering||0)*.65;
  if(b.screenCtx&&b.screenTex&&t-b.screenAt>.22){b.screenAt=t;const c=b.screenCtx;c.fillStyle='#0a232c';c.fillRect(0,0,256,160);c.strokeStyle='#4a98a5';c.lineWidth=1;for(let x=16;x<256;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x,160);c.stroke()}c.fillStyle='#e1f6e3';c.font='bold 21px Arial';c.fillText(Math.round(speed*3.6)+' km/h',12,31);c.fillStyle='#f6d79c';c.font='bold 16px Arial';c.fillText(b.assist?DOCKS[b.assist.target].name:'رحلة بحرية',12,65);c.fillStyle='#86ddcb';c.fillRect(14,115,228,3);c.beginPath();c.arc(128+Math.sin(b.th)*35,110,6,0,Math.PI*2);c.fill();b.screenTex.needsUpdate=true}
 }
 // Plant the actor on the actual animated hull and solve both wrists to the
 // rotating wheel. This is cosmetic only; movement and world state stay external.
 function poseDriver(T,b,actor,rig=actor){
  if(!b?.g||!actor||!rig||!b.helm)return false;
  const p=b.proto,V=T.Vector3,Q=T.Quaternion;
  const anchor=new V(0,p.driverY,p.driverZ);
  b.g.updateWorldMatrix(true,false);b.helm.updateWorldMatrix(true,false);
  const world=b.g.localToWorld(anchor),orientation=b.g.getWorldQuaternion(new Q());
  if(actor.parent){actor.parent.updateWorldMatrix(true,false);actor.position.copy(actor.parent.worldToLocal(world));actor.quaternion.copy(actor.parent.getWorldQuaternion(new Q()).invert().multiply(orientation))}
  else{actor.position.copy(world);actor.quaternion.copy(orientation)}
  actor.scale.setScalar(1);
  const steer=b.steering||0;
  if(b.rig!==rig){b.rig=rig;b.bones={};rig.traverse(o=>{if(o.isBone)b.bones[o.name]=o})}
  const bones=b.bones;
  const body=bones.Body;if(!body)return true;
  const rot=(key,x=0,y=0,z=0)=>{const bone=bones[key];if(!bone)return;const rest=/^(Arm|Thigh)\./.test(key)?Math.PI:0;bone.quaternion.setFromAxisAngle(new V(0,0,1),rest).multiply(new Q().setFromEuler(new T.Euler(x,y,z)))};
  rot('Root');const tilt=b.kind==='boat'?clamp((b.accel||0)*-.009,-.058,.058)+.008*Math.sin((b.clock||0)*2.8):0;
  rot('Body',.035+tilt,steer*.065,-steer*.045-(b.bank||0)*.25);
  rot('Head',-.035-tilt,steer*.28,steer*.025);
  for(const side of ['L','R']){rot('Thigh.'+side);rot('Shin.'+side);rot('Foot.'+side)}
  if(b.kind==='boat'){
   // Solve two-link leg compression symmetrically about each planted ankle.
   const q=.031+Math.abs(b.heave)*.32+Math.abs(tilt)*.41;
   for(const side of ['L','R']){
    const thigh=bones['Thigh.'+side],shin=bones['Shin.'+side],foot=bones['Foot.'+side];
    if(!thigh||!shin||!foot)continue;
    const l=shin.position.length(),r=foot.position.length();
    const knee=Math.asin(clamp(l*Math.sin(q)/r,-1,1));
    rot('Thigh.'+side,q);rot('Shin.'+side,-q-knee);rot('Foot.'+side,knee);
    if(bones.Root){bones.Root.userData.baseY??=bones.Root.position.y;bones.Root.position.y=bones.Root.userData.baseY-l*(1-Math.cos(q))-r*(1-Math.cos(knee))}
   }
  }
  actor.updateWorldMatrix(true,true);
  for(const side of ['L','R']){
   const sign=side==='L'?1:-1,arm=bones['Arm.'+side],fore=bones['Forearm.'+side],hand=bones['Hand.'+side];
   if(!arm||!fore||!hand)continue;
   // Wrist target lies just behind the rim; the actual wheel transform includes steering.
   const angle=sign*Math.PI*.39,goal=body.worldToLocal(b.helm.localToWorld(new V(Math.sin(angle)*p.helmRadius,Math.cos(angle)*p.helmRadius,-.044)));
   if(side==='R'&&b.reach>0&&b.parts?.Throttle){
    b.parts.Throttle.updateWorldMatrix(true,false);
    goal.lerp(body.worldToLocal(b.parts.Throttle.localToWorld(new V(0,.21,-.078))),b.reach);
   }
   const finish=b.piloted&&global.MarineHands?.solve(T,b,body,side,arm,hand,goal);
   const axis=goal.sub(arm.position),upper=fore.position.length(),lower=hand.position.length(),len=axis.length();
   if(len<.001)continue;
   const d=clamp(len,Math.abs(upper-lower)+.001,upper+lower-.001);axis.normalize();
   const along=(upper*upper-lower*lower+d*d)/(2*d),pole=new V(sign*.82,-.61,.05);
   pole.addScaledVector(axis,-pole.dot(axis));if(pole.lengthSq()<.001)pole.set(0,-1,0);pole.normalize();
   const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
   const q=new Q().setFromAxisAngle(new V(0,0,1),Math.PI);
   q.premultiply(new Q().setFromUnitVectors(fore.position.clone().normalize().applyQuaternion(q),elbow.clone().normalize()));
   const wrist=axis.multiplyScalar(d).sub(elbow).normalize().applyQuaternion(q.clone().invert());
   arm.quaternion.copy(q);fore.quaternion.setFromUnitVectors(hand.position.clone().normalize(),wrist);
   hand.quaternion.setFromEuler(new T.Euler(.13,sign*.20,sign*.15));if(finish)finish();
  }
  actor.updateWorldMatrix(true,true);return true;
 }
 function camera(T,cam,b,dt=0){
  if(b?.kind==='boat')return drive.camera(T,cam,b,dt);
  if(!b)return false;if(b.cameraMode==='orbit'){if(Number.isFinite(b.normalFov)&&cam.fov!==b.normalFov){cam.fov=b.normalFov;cam.updateProjectionMatrix()}return false}
  const p=b.proto,bridge=b.cameraMode==='bridge',side=b.cameraMode==='side',ship=b.kind==='ship';
  const eye=bridge?[0,p.driverY+1.59,p.driverZ+.09]:side?[p.spec.beam*2.2,p.driverY+2.25,-p.spec.length*.15]:[0,p.driverY+(ship?5.0:2.7),-p.spec.length*(ship?1.12:1.48)];
  const look=bridge?[0,p.driverY+1.35,p.spec.length*1.6]:[0,p.driverY+.60,p.driverZ+.30];
  b.g.updateMatrixWorld(true);const pos=b.g.localToWorld(new T.Vector3(...eye)),target=b.g.localToWorld(new T.Vector3(...look));
  cam.position.copy(pos);cam.up.set(0,1,0);cam.lookAt(target);const fov=bridge?65:side?50:56;
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}return true;
 }
 // Optional v2 move-packet visual data. It never grants control, seats, damage or rewards.
 function networkRef(kind,x,z){return 'sea-'+(kind==='ship'?'ship':'boat')+'-'+Math.round(x*10)+'-'+Math.round(z*10)}
 function decodeNetwork(raw){
  if(!raw||!['boat','ship'].includes(raw.kind)||typeof raw.ref!=='string'||!/^sea-(boat|ship)--?\d{1,6}--?\d{1,6}$/.test(raw.ref)||!raw.ref.startsWith('sea-'+raw.kind+'-'))return null;
  if(![raw.y,raw.speed,raw.steer,raw.pitch,raw.bank].every(Number.isFinite)||raw.y< -10||raw.y>120||Math.abs(raw.speed)>30||Math.abs(raw.steer)>1.1||Math.abs(raw.pitch)>.2||Math.abs(raw.bank)>.3)return null;
  const spec=MODE[raw.kind];return {kind:raw.kind,ref:raw.ref,y:raw.y,speed:clamp(raw.speed,-spec.reverse,spec.top),steer:clamp(raw.steer,-1,1),pitch:raw.pitch,bank:raw.bank};
 }
 function networkState(b){
  if(!b?.g)return null;
  const g=b.g;return decodeNetwork({kind:b.kind,ref:b.worldId,y:g.position.y,speed:b.speed||0,steer:b.steering||0,pitch:g.rotation.x,bank:g.rotation.z});
 }
 function remoteModel(T,kind,driver=null){
  const b=create(T,null,{kind});if(kind==='ship')prepareTexture(T,b);const g=b.g;
  if(driver){g.add(driver);poseDriver(T,b,driver)}
  g.remoteVesselVisual=(data,dt=0)=>{
   if(!data)return;const target=data.steer||0,steer=dt>0?lerp(b.steering||0,target,1-Math.exp(-12*dt)):target;
   if(kind==='boat'){
    b.speed=data.speed;b.steering=steer;b.power=b.speed/19;
    drive.animate(T,b,performance.now()/1000,dt);foam.foam(T,b);
   }else waterEffects(b,data.speed,steer);
   if(b.helm)b.helm.rotation.z=-steer*.65;
   b.steering=steer;if(driver)poseDriver(T,b,driver);
  };
  // Prototype hull materials, meshes and textures are shared; only dispose the
  // per-instance wake when a remote player leaves or changes their model.
  g.setKit=mask=>driver?.setKit?.(mask);g.releaseActor=()=>{driver?.releaseActor?.();b.wake?.geometry.dispose();b.wake?.material.dispose();b.sprayGeometry?.dispose();b.sprayMat?.dispose()};
  return g;
 }
 function createHud({doc,msg=()=>{}}){
  if(!doc)return {attach(){},detach(){},update(){}};
  const root=doc.createElement('section');root.id='shipHud';root.hidden=true;root.setAttribute('aria-label','لوحة قيادة الرحلة البحرية');
  root.innerHTML='<div class="ship-heading"><strong id="shipTitle">رحلة بحرية</strong><span id="shipSpeed">0 كم/س</span></div><div id="shipNav" aria-live="polite"></div><div class="ship-controls"><button id="shipCamera" type="button">◉ الكاميرا</button><button id="shipRoute" type="button">◆ مسار الجزيرة</button><button id="shipBrake" type="button">■ توقف</button></div><small id="shipHelp">الذراع أو الأسهم: تحكم يدوي داخل اللعبة</small>';doc.body.append(root);
  const style=doc.createElement('style');style.textContent='#shipHud{position:fixed;z-index:51;bottom:calc(7px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);box-sizing:border-box;width:min(46vw,410px);padding:9px 12px;direction:rtl;color:#f2f7eb;background:linear-gradient(140deg,#193e50eb,#102b3bed);border:1px solid #a4c5c7;border-radius:13px;box-shadow:0 4px 16px #0008;font:600 12px system-ui;pointer-events:auto}#shipHud[hidden],#shipHud button[hidden]{display:none!important}.ship-heading{display:flex;justify-content:space-between;gap:9px;font-weight:800;color:#f7dcac}.ship-controls{display:flex;gap:5px;margin:6px 0}.ship-controls button{flex:1;min-height:36px;border:1px solid #8bacae;border-radius:8px;background:#315763;color:#f2fbf9;font:600 11px system-ui;padding:4px 5px;touch-action:manipulation;pointer-events:auto}.ship-controls button.on{background:#4c6c4e;color:#fce0ac;border-color:#e7c585}#shipNav{font-size:11px;color:#cae5df;line-height:1.3;margin-top:4px}#shipHelp{font-size:10px;color:#aec9d1}@media(max-width:550px){#shipHud{width:min(64vw,355px);bottom:calc(105px + env(safe-area-inset-bottom,0px));padding:6px 7px}#shipHelp{display:none}}@media(max-height:430px) and (orientation:landscape){#shipHud{padding:5px 8px}#shipHelp{display:none}.ship-controls button{min-height:32px}}';(doc.head||doc.body).append(style);
  const el=id=>doc.getElementById(id),names={chase:'خلف السفينة',bridge:'قمرة القيادة',side:'منظر جانبي',orbit:'حرّة'};
  let vessel=null,cameraFov=null,last=-Infinity,arrivalKey=null;
  el('shipCamera').onclick=()=>{if(!vessel)return;const modes=['chase','bridge','side','orbit'];vessel.cameraMode=modes[(modes.indexOf(vessel.cameraMode)+1)%modes.length];msg(names[vessel.cameraMode]);last=-Infinity};
  el('shipRoute').onclick=()=>{if(!vessel?.routeCapable)return;if(vessel.assist&&!vessel.assist.done){stopRoute(vessel);msg('التحكم اليدوي مفعّل')}else if(beginRoute(vessel)){vessel.braking=false;msg('المسار التلقائي إلى '+DOCKS[vessel.assist.target].name)}last=-Infinity};
  el('shipBrake').onclick=()=>{if(!vessel)return;stopRoute(vessel);vessel.braking=!vessel.braking;msg(vessel.braking?'فرملة السفينة داخل اللعبة':'تم تحرير الفرملة');last=-Infinity};
  return {attach(b,cam){vessel=b;arrivalKey=null;cameraFov=cam?.fov??null;b.normalFov=cameraFov;root.hidden=false;last=-Infinity;el('shipTitle').textContent=MODE[b.kind].name;el('shipRoute').hidden=!b.routeCapable},
   detach(cam){if(cam&&cameraFov!=null&&cam.fov!==cameraFov){cam.fov=cameraFov;cam.updateProjectionMatrix()}vessel=null;cameraFov=null;arrivalKey=null;root.hidden=true},
   update(b,t){if(!b||vessel!==b||t-last<.12)return;last=t;el('shipSpeed').textContent=Math.round(Math.abs(b.speed)*3.6)+' كم/س';const route=b.assist&&!b.assist.done?b.assist.target:b.x>1100?'home':'island',dock=DOCKS[route];el('shipNav').textContent=b.routeCapable?(b.assist?.done?'وصلت إلى '+DOCKS[b.assist.target].name+' · يمكنك النزول':(b.assist?'المسار التلقائي':'الوجهة')+' · '+dock.name+' · '+Math.round(Math.hypot(b.x-dock.x,b.z-dock.z))+'م'):'تحكم بالقارب داخل المياه';const arrived=b.routeCapable&&b.assist?.done?b.assist.target:null;if(arrived&&arrived!==arrivalKey)window.FrontierVoices?.notify(el('shipNav').textContent);arrivalKey=arrived;el('shipCamera').textContent='◉ '+names[b.cameraMode];el('shipRoute').textContent=b.assist&&!b.assist.done?'◇ يدوي':'◆ '+(route==='island'?'مسار الجزيرة':'العودة للمرسى');el('shipRoute').classList.toggle('on',!!b.assist&&!b.assist.done);el('shipBrake').classList.toggle('on',!!b.braking);el('shipBrake').textContent=b.braking?'▶ تحرك':'■ توقف'}
  };
 }
 global.FrontierShip=Object.freeze({create,beginRoute,stopRoute,advance,validWater,exitPoint,updateVisual,poseDriver,camera,createHud,networkRef,networkState,decodeNetwork,remoteModel,MODE,DOCKS});
})(typeof window!=='undefined'?window:globalThis);
