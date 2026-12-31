/* Original lightweight flight deck, passenger windows and world-locked cloud banks. */
(function(){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 const modes=['منظور خارجي','قمرة القيادة','شباك اليسار','شباك اليمين'];
 function create(T,scene,doc,residents=null){
  const root=new T.Group(),deck=new T.Group(),cabin=new T.Group();root.name='Aircraft interiors';root.add(deck,cabin);scene.add(root);root.visible=false;
  const mat=(c,r=.74,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const graphite=mat(0x202b33,.47,.08),dark=mat(0x10171d,.46,.09),shell=mat(0xcbd1d1,.52),trim=mat(0x697a82,.34,.28),fabric=mat(0x18384a,.35,.05),headrest=mat(0x254c5c,.43),carpet=mat(0x222d37,.92),metal=mat(0xa0adb4,.29,.65),warm=mat(0xe3dfd4,.52),glass=new T.MeshPhysicalMaterial({color:0xb9e7ff,transparent:true,opacity:.10,roughness:.12,metalness:.02,clearcoat:1,clearcoatRoughness:.12,depthWrite:false,side:T.DoubleSide});
  const seam=mat(0xa2a696,.52),piping=mat(0x1c6e65,.40),plastic=mat(0x38474e,.47,.10);
  function texture(kind,rx,ry){
   const n=96,data=new Uint8Array(n*n*4);let seed=719;
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=seed/4294967296;
    let c=kind==='leather'?(.78+v*.19+.032*Math.sin(x*2.35+y*3.21)):(.63+v*.16+.10*((x+y)%3===0)+.065*Math.sin(x*Math.PI*.5));
    const k=(y*n+x)*4;data[k]=data[k+1]=data[k+2]=Math.round(clamp(c,0,1)*255);data[k+3]=255}
   const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
  }
  const leatherGrain=texture('leather',5,5);for(const m of [fabric,headrest]){m.map=leatherGrain;m.bumpMap=leatherGrain;m.bumpScale=.011;m.roughnessMap=leatherGrain}
  const weave=texture('carpet',10,42);carpet.map=weave;carpet.bumpMap=weave;carpet.bumpScale=.012;
  const runner=mat(0x30444c,.88);runner.map=weave;runner.bumpMap=weave;runner.bumpScale=.013;
  const mesh=(p,g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);o.receiveShadow=true;return o};
  const box=(p,w,h,d,m,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  function rounded(w,h,d,r){
   r=Math.min(r,w/2,h/2,d/2);const geo=new T.BoxGeometry(w,h,d,5,5,5),p=geo.attributes.position,n=geo.attributes.normal;
   for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i),c=new T.Vector3(clamp(v.x,-w/2+r,w/2-r),clamp(v.y,-h/2+r,h/2-r),clamp(v.z,-d/2+r,d/2-r)),o=v.sub(c).normalize();p.setXYZ(i,c.x+o.x*r,c.y+o.y*r,c.z+o.z*r);n.setXYZ(i,o.x,o.y,o.z)}
   p.needsUpdate=n.needsUpdate=true;geo.computeBoundingSphere();return geo;
  }
  const cushionGeo=rounded(.48,.145,.63,.065),backGeo=rounded(.47,.83,.15,.064),headGeo=rounded(.44,.26,.19,.058),armGeo=rounded(.085,.10,.51,.038),shellGeo=rounded(.48,.84,.07,.025);
  function soft(p,w,h,d,r,m,x,y,z){return mesh(p,rounded(w,h,d,r),m,x,y,z)}
  function lightStrip(p,w,h,d,x,y,z,color=0xeaf4ff){return box(p,w,h,d,new T.MeshBasicMaterial({color,fog:false}),x,y,z)}
  function beam(p,a,b,width,m){const v=new T.Vector3(...b).sub(new T.Vector3(...a)),o=box(p,width,v.length(),width,m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o}
  function pane(p,a,b,c,d){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();mesh(p,g,glass,0,0,0);for(const [u,v] of [[a,b],[b,c],[c,d],[d,a]])beam(p,u,v,.065,graphite)}
  // Sculpted, matte anti-glare flight deck with sculpted side panels and an instrument face ahead of the pilot.
  box(deck,3.0,.13,5.6,carpet,0,3.46,17.35);
  soft(deck,3.03,.64,.64,.09,graphite,0,4.42,18.57);
  soft(deck,3.10,.17,.55,.065,dark,0,4.86,18.47);
  soft(deck,3.02,.21,2.3,.08,shell,0,6.02,17.9);
  soft(deck,2.22,.18,.77,.055,graphite,0,5.84,18.40);
  soft(deck,.49,.78,2.04,.07,graphite,0,3.95,17.15);soft(deck,.45,.11,1.5,.035,dark,0,4.40,17.15);
  for(const side of [-1,1]){
   soft(deck,.18,1.02,3.3,.055,shell,side*1.51,3.98,17.4);
   soft(deck,.46,.18,1.37,.06,graphite,side*1.28,4.53,16.7);
   const A=[side*1.43,4.69,18.55],B=[side*.07,4.69,20.15],C=[side*.07,5.88,19.75],D=[side*1.36,5.86,18.18];pane(deck,A,B,C,D);
   pane(deck,[side*1.51,4.63,16.2],A,D,[side*1.51,5.86,16.2]);
   soft(deck,.56,.19,.66,.08,fabric,side*.72,3.85,16.08);const seatBack=soft(deck,.56,.91,.19,.08,fabric,side*.72,4.35,15.75);seatBack.rotation.x=-.10;
   soft(deck,.38,.28,.20,.065,headrest,side*.72,4.91,15.70);
   for(const dx of [-.34,.34])soft(deck,.10,.13,.48,.035,dark,side*.72+dx,4.13,16.08);
   soft(deck,.13,.34,.13,.045,dark,side*1.30,4.80,17.32).rotation.x=-.22;
   soft(deck,.21,.105,.17,.04,metal,side*1.30,4.98,17.30);
   // Footwell rudder pedals, rails and side-console controls.
   for(const dx of [-.12,.12]){const pedal=soft(deck,.15,.20,.09,.025,metal,side*.72+dx,3.70,18.1);pedal.rotation.x=-.24}
  }
  // Throttle quadrant, gear lever, autopilot controls and overhead switches.
  for(const x of [-.105,.105]){const o=soft(deck,.075,.29,.07,.02,metal,x,4.56,17.35);o.rotation.x=-.35;soft(deck,.13,.09,.18,.035,dark,x,4.72,17.30)}
  soft(deck,.045,.25,.05,.015,metal,.92,4.69,18.10);soft(deck,.12,.10,.10,.025,headrest,.92,4.83,18.10);
  const controls=new T.InstancedMesh(rounded(.075,.026,.055,.011),plastic,72),mx=new T.Matrix4();let k=0;
  for(let row=0;row<4;row++)for(let col=0;col<18;col++){mx.makeTranslation(-1.25+col*.147,4.956,18.24+row*.07);controls.setMatrixAt(k++,mx)}controls.instanceMatrix.needsUpdate=true;controls.frustumCulled=false;deck.add(controls);
  for(let i=0;i<9;i++){const o=mesh(deck,new T.CylinderGeometry(.045,.045,.05,14),metal,-1.12+i*.28,4.305,18.044);o.rotation.x=Math.PI/2}
  for(let i=0;i<8;i++){const o=mesh(deck,new T.CylinderGeometry(.033,.033,.037,12),metal,-.70+(i%4)*.44,5.73,18.38+(i>3?.27:0));o.rotation.z=Math.PI/2}
  lightStrip(deck,2.45,.025,.045,0,4.88,18.18,0xffe7b0);lightStrip(deck,1.8,.035,.055,0,5.75,18.00,0xe7f1ff);
  const cockpitLamp=new T.PointLight(0xffedd0,.55,4.3,2);cockpitLamp.position.set(0,5.73,17.35);deck.add(cockpitLamp);
  const screens=[];
  function screen(x,y,z,type,w=.48,h=.43){
   soft(deck,w+.065,h+.065,.09,.038,dark,x,y,z+.055);
   let m=mat(0x164158);let ctx=null,tex=null;
   if(doc){const c=doc.createElement('canvas');c.width=320;c.height=256;ctx=c.getContext('2d');tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;m=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,fog:false})}
   const p=mesh(deck,new T.PlaneGeometry(w,h),m,x,y,z);p.rotation.y=Math.PI;screens.push({ctx,tex,type});return p;
  }
  for(const [x,type] of [[-1.14,'pfd'],[-.58,'nd'],[0,'ecam'],[.58,'nd'],[1.14,'pfd']])screen(x,4.61,18.178,type);
  screen(0,4.47,17.13,'fms',.34,.30).rotation.x=-Math.PI*.34;
  let last=-1;
  function instruments(st,now=0){
   if(now-last<90)return;last=now;
   for(const {ctx:g,tex,type} of screens){if(!g||!tex)continue;
    g.fillStyle='#07151c';g.fillRect(0,0,320,256);g.strokeStyle='#617d83';g.lineWidth=2;g.strokeRect(5,5,310,246);g.font='bold 16px monospace';g.fillStyle='#d2f7e8';g.textBaseline='middle';
    if(type==='pfd'){
     g.save();g.beginPath();g.rect(64,27,192,201);g.clip();g.translate(160,126);g.rotate(st.bank);const h=st.pitch*230;
     g.fillStyle='#3981b3';g.fillRect(-260,-260,520,260+h);g.fillStyle='#885c37';g.fillRect(-260,h,520,260);g.strokeStyle='#f5f9fa';g.beginPath();g.moveTo(-180,h);g.lineTo(180,h);g.stroke();
     for(let i=-3;i<=3;i++){g.beginPath();g.moveTo(i%2?-22:-39,h+i*25);g.lineTo(i%2?22:39,h+i*25);g.stroke()}g.restore();g.strokeStyle='#f9d75e';g.beginPath();g.moveTo(111,126);g.lineTo(147,126);g.lineTo(160,139);g.lineTo(173,126);g.lineTo(209,126);g.stroke();
     g.fillStyle='#153641';g.fillRect(8,31,53,193);g.fillRect(259,31,53,193);g.fillStyle='#c8ffdc';g.fillText(Math.round(st.speed*3.6),12,128);g.fillText(Math.round(st.y),261,128);g.fillText('SPD',11,19);g.fillText('ALT',264,19);
    }else if(type==='nd'){
     g.strokeStyle='#42a87a';for(const r of [40,80,112]){g.beginPath();g.arc(160,135,r,0,Math.PI*2);g.stroke()}
     g.strokeStyle='#9cf5de';g.beginPath();g.moveTo(160,140);g.lineTo(160+72*Math.sin(st.heading),135-72*Math.cos(st.heading));g.stroke();g.fillStyle='#d2f7e8';g.fillText('NAV',14,20);g.fillText('HDG '+Math.round((st.heading*180/Math.PI+360)%360),14,235);
    }else{
     g.fillStyle='#c2f7d6';g.fillText(type==='ecam'?'ENG  1   /   2':'FLIGHT COMPUTER',18,23);for(let i=0;i<2;i++){const x=82+i*155;g.strokeStyle='#385958';g.lineWidth=8;g.beginPath();g.arc(x,105,48,Math.PI,0);g.stroke();g.strokeStyle='#62e0a9';g.beginPath();g.arc(x,105,48,Math.PI,Math.PI+Math.PI*st.throttle);g.stroke();g.fillText(Math.round(st.throttle*100)+'%',x-19,110)}g.fillText('GEAR '+(st.gear?'DOWN':'UP'),16,202);g.fillText(st.landing?'APPROACH':'A321neo',16,232)
    }tex.needsUpdate=true;
   }
  }
  // Premium cabin: a contoured ceiling, rounded real window openings, upholstered seats and carpet runner.
  const cabinStart=-15.2,cabinEnd=16.2,FLOOR=3.50,TOP=3.985;
  box(cabin,3.45,.14,31.4,carpet,0,FLOOR-.07,.5);
  box(cabin,.88,.018,30.4,runner,0,FLOOR+.009,.2);
  for(const side of [-1,1])box(cabin,.024,.022,30.4,piping,side*.44,FLOOR+.012,.2);
  const roofPoints=[[-1.73,5.39],[-1.48,5.66],[-1.03,5.94],[-.51,6.045],[0,6.075],[.51,6.045],[1.03,5.94],[1.48,5.66],[1.73,5.39]];
  const roofPos=[],roofIdx=[];for(const z of [cabinStart,cabinEnd-.8])for(const [x,y] of roofPoints)roofPos.push(x,y,z);
  for(let i=0;i<roofPoints.length-1;i++){const j=i+roofPoints.length;roofIdx.push(i,i+1,j,i+1,j+1,j)}
  const roofGeo=new T.BufferGeometry();roofGeo.setAttribute('position',new T.Float32BufferAttribute(roofPos,3));roofGeo.setIndex(roofIdx);roofGeo.computeVertexNormals();const ceiling=warm.clone();ceiling.side=T.DoubleSide;mesh(cabin,roofGeo,ceiling,0,0,0);
  function roundRect(shape,w,h,r){const x=-w/2,y=-h/2;shape.moveTo(x+r,y);shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);shape.lineTo(x+r,y+h);shape.quadraticCurveTo(x,y+h,x,y+h-r);shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);shape.closePath()}
  const wallShape=new T.Shape();roundRect(wallShape,1.60,1.04,.045);const hole=new T.Path();roundRect(hole,.43,.59,.14);wallShape.holes.push(hole);
  const wallGeo=new T.ExtrudeGeometry(wallShape,{depth:.09,bevelEnabled:false,curveSegments:8});
  const frameShape=new T.Shape();roundRect(frameShape,.55,.71,.16);const inner=new T.Path();roundRect(inner,.42,.58,.135);frameShape.holes.push(inner);
  const frameGeo=new T.ExtrudeGeometry(frameShape,{depth:.055,bevelEnabled:true,bevelSize:.015,bevelThickness:.012,bevelSegments:2,curveSegments:12});
  const glassShape=new T.Shape();roundRect(glassShape,.425,.585,.134);const glassGeo=new T.ShapeGeometry(glassShape,12);
  const windowGlass=glass.clone();windowGlass.opacity=.15;
  const wallMat=warm.clone();wallMat.side=T.DoubleSide;const framesMat=shell.clone();framesMat.side=T.DoubleSide;
  let ilexTex=null;if(doc){const canvas=doc.createElement('canvas');canvas.width=256;canvas.height=160;const c=canvas.getContext('2d');c.fillStyle='#10282e';c.fillRect(0,0,256,160);c.fillStyle='#24775f';c.fillRect(0,0,256,18);c.fillStyle='#d4f2e9';c.font='bold 32px Arial';c.textAlign='center';c.fillText('SAUDIA',128,63);c.font='17px Arial';c.fillText('مرحباً بكم',128,99);c.fillStyle='#719e96';c.fillRect(22,126,212,2);ilexTex=new T.CanvasTexture(canvas);ilexTex.encoding=T.sRGBEncoding}
  const ifeMat=new T.MeshBasicMaterial({map:ilexTex,color:ilexTex?0xffffff:0x16453e,side:T.DoubleSide});
  // Batch repeating parts with instancing; many detailed seats remain light enough for iPhone.
  const batches=new Map(),instMatrix=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),scale=new T.Vector3(1,1,1);
  function batch(geo,m,x,y,z,rx=0,ry=0,rz=0){const key=geo.uuid+'-'+m.uuid;let a=batches.get(key);if(!a){a={geo,m,trans:[]};batches.set(key,a)}q.setFromEuler(new T.Euler(rx,ry,rz));instMatrix.compose(v.set(x,y,z),q,scale);a.trans.push(instMatrix.clone())}
  const armLeg=rounded(.07,.45,.32,.02),legGeo=rounded(.065,.41,.10,.018),seamGeo=rounded(.012,.012,.52,.005),ifeFrame=rounded(.32,.225,.045,.023),ifeGeo=new T.PlaneGeometry(.26,.16),trayGeo=rounded(.34,.20,.025,.018);
  const binGeo=rounded(.64,.34,1.55,.095),binLatch=rounded(.13,.035,.03,.009),wallBottom=new T.BoxGeometry(.13,1.10,28.95),wallTop=new T.BoxGeometry(.13,.54,28.95);
  for(const side of [-1,1]){
   const x=side*1.79;
   box(cabin,.13,1.10,29.0,warm,x,4.055,-.7);box(cabin,.13,.54,29.0,warm,x,5.74,-.7);
   lightStrip(cabin,.055,.035,28.9,side*1.18,5.78,-.7,0xbee9df);
   for(let z=-14;z<13.3;z+=1.6){
    batch(wallGeo,wallMat,side*1.745,4.92,z,0,side*Math.PI/2);
    batch(frameGeo,framesMat,side*1.69,4.92,z,0,side*Math.PI/2);
    batch(glassGeo,windowGlass,side*1.802,4.92,z,0,side*Math.PI/2);
    batch(binGeo,shell,side*1.40,5.68,z);batch(binLatch,trim,side*1.07,5.57,z);
    for(const sx of [side*.68,side*1.22]){
     batch(cushionGeo,fabric,sx,TOP-.0725,z-.025);
     batch(backGeo,fabric,sx,4.38,z-.32,-.115);
     batch(shellGeo,plastic,sx,4.36,z-.405,-.115);
     batch(headGeo,headrest,sx,4.88,z-.365,-.115);
     for(const dx of [-.238,.238]){batch(armGeo,plastic,sx+dx,4.16,z-.015);batch(armLeg,trim,sx+dx,3.82,z-.035);batch(seamGeo,seam,sx+dx*.82,TOP+.004,z-.025)}
     for(const dz of [-.21,.20])batch(legGeo,metal,sx,3.70,z+dz);
     batch(ifeFrame,graphite,sx,4.52,z-.493,-.115);batch(ifeGeo,ifeMat,sx,4.52,z-.519,0,Math.PI,0);
     batch(trayGeo,trim,sx,4.18,z-.47,-.115);
    }
   }
  }
  for(const a of batches.values()){const o=new T.InstancedMesh(a.geo,a.m,a.trans.length);a.trans.forEach((m,i)=>o.setMatrixAt(i,m));o.instanceMatrix.needsUpdate=true;o.frustumCulled=false;o.receiveShadow=true;cabin.add(o)}
  box(cabin,3.45,2.55,.12,shell,0,4.72,-15.2);
  for(const x of [-1.08,1.08])box(cabin,1.29,2.55,.12,shell,x,4.72,14.25);
  soft(cabin,.85,.20,.12,.025,graphite,0,5.89,14.25);
  for(const z of [14.45,16.15])soft(cabin,.14,2.4,.10,.02,trim,-1.70,4.69,z);soft(cabin,.14,.12,1.8,.025,trim,-1.70,5.86,15.30);
  box(cabin,.11,2.37,2.40,glass,1.70,4.69,15.1);
  lightStrip(cabin,.09,.035,29.8,0,5.98,.1,0xfff0d6);
  for(const z of [-7,7]){const l=new T.PointLight(0xfff0df,.60,9,2);l.position.set(0,5.78,z);cabin.add(l)}
  // Seated passengers use the same explorer rig and clothes as public NPCs.
  const seats=[];
  if(residents){const count=window.frontierMobile?4:8;
   for(let j=0;j<count;j++){
    const side=j%2?1:-1,z=8.4-Math.floor(j/2)*3.2,kind=j%4===3?'woman':'man';
    const look={shirt:['#eee9df','#bfa27d','#32445b','#635346'][j%4],outer:'off',scarf:'off'};
    const g=residents.create(kind,231+j*9,look);g.name='Seated passenger '+(j+1);g.userData.sit=true;g.userData.airlineSeat={floor:FLOOR,cushion:TOP};g.position.set(side*(j%3===0?.68:1.22),FLOOR,z-.085);cabin.add(g);seats.push(g);
   }
  }

  function apply(plane,view,st,now,walking=false){root.visible=view>0||walking;deck.visible=view===1||walking;cabin.visible=view>=2||walking;root.position.copy(plane.position);root.quaternion.copy(plane.quaternion);if(view===1||walking)instruments(st,now);for(let i=0;i<seats.length;i++)residents.animate(seats[i],0,now/1000,i*.7,cabin.visible&&root.visible?5:100,0)}
  function camera(T,view,pan=0,tilt=0){
   if(view===0)return {eye:new T.Vector3(0,15,-42),look:new T.Vector3(0,4.8,6),fov:57};
   const side=view===2?-1:1,eye=view===1?new T.Vector3(-.68,5.15,16.79):new T.Vector3(side*1.23,5.02,2.0);
   const dir=view===1?new T.Vector3(Math.sin(pan),Math.sin(tilt)*.9-.115,Math.cos(pan)):new T.Vector3(side*Math.cos(pan),Math.sin(tilt)*.85,Math.sin(pan)-.08);
   return {eye,look:eye.clone().addScaledVector(dir,65),fov:view===1?74:65};
  }
  return {root,deck,cabin,apply,camera,modes,seats,releasePassengers:now=>{for(let i=0;i<seats.length;i++)residents.animate(seats[i],0,now/1000,i*.7,100,0)}};
 }
 function clouds(T,scene,doc){
  const group=new T.Group();group.name='World cloud banks';scene.add(group);group.visible=false;
  let tex=null;
  if(doc){const c=doc.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');
   const puffs=[[95,96,86],[44,116,42],[145,107,44],[70,64,51],[121,64,50],[104,139,42],[57,83,37]];
   for(const [x,y,r] of puffs){const a=g.createRadialGradient(x,y,r*.17,x,y,r);a.addColorStop(0,'rgba(255,255,255,0.90)');a.addColorStop(.45,'rgba(247,250,255,0.62)');a.addColorStop(1,'rgba(222,236,248,0)');g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)}tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding}
  const sprites=[],locations=[],cell=280,hash=(x,z,k)=>{const n=Math.sin(x*127.1+z*311.7+k*77.17)*43758.5453;return n-Math.floor(n)};
  for(let i=0;i<147;i++){const m=new T.SpriteMaterial({color:0xf3f7ff,map:tex,opacity:.69,transparent:true,depthWrite:false,fog:false});const p=new T.Sprite(m);p.visible=false;group.add(p);sprites.push(p)}
  let gx=Infinity,gz=Infinity;
  function populate(x,z){
   const a=Math.floor(x/cell),b=Math.floor(z/cell);if(a===gx&&b===gz)return;gx=a;gz=b;locations.length=0;let n=0;
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const cx=a+i,cz=b+j;const px=(cx+.25+.5*hash(cx,cz,0))*cell,pz=(cz+.2+.6*hash(cx,cz,1))*cell,y=365+hash(cx,cz,2)*355,r=100+hash(cx,cz,3)*92;
    locations.push({x:px,z:pz,y,r});
    for(let k=0;k<3;k++){const o=sprites[n++];o.visible=true;o.position.set(px+(k-1)*r*.58,y+(hash(cx,cz,k+5)-.5)*42,pz+(hash(cx,cz,k+9)-.5)*r*.5);o.scale.set(r*(1.5+hash(cx,cz,k+12)*.52),r*(.54+hash(cx,cz,k+17)*.32),1)}
   }
  }
  function density(x,y,z){
   let d=0;for(const p of locations){const horizontal=Math.hypot(x-p.x,z-p.z)/(p.r*1.10),vert=Math.abs(y-p.y)/(p.r*.55);d=Math.max(d,1-sm(.30,1.2,Math.hypot(horizontal,vert)))}
   return d;
  }
  function update(x,y,z,light=.9,cover=.35){
   group.visible=y>110;populate(x,z);const c=clamp(light,.17,1);
   for(const s of sprites){s.material.color.setRGB(.94*c,.97*c,c);s.material.opacity=clamp(.55+cover*.22,.45,.78)}
   return density(x,y,z);
  }
  return {group,update,density,locations};
 }
 window.FrontierFlightInterior={create,clouds,modes};
})();
