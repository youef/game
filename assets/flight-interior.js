/* Original lightweight flight deck, passenger windows and world-locked cloud banks. */
(function(){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 const modes=['منظور خلفي خارجي','قمرة القيادة','شباك اليسار','شباك اليمين','قمرة واسعة مع مساعد الطيار','مقعد مساعد الطيار','مقعد الراكب','الجناح الأيمن من الخارج','لقطة سينمائية أمامية','شاشة المقعد والطاولة','الجناح الأيسر من الخارج'];
 const isInteriorView=view=>[1,2,3,4,5,6,9].includes(view);
 function create(T,scene,doc,residents=null){
  const root=new T.Group(),deck=new T.Group(),cabin=new T.Group();
  const experience={cabinMode:'auto',cockpitMode:'auto',reading:false,recline:false,tray:false,screen:'map',weatherLight:1,destination:'',weather:'مستقر',distance:null,progress:0,service:'',serviceKind:'',flightPhase:''};root.name='Aircraft interiors';root.userData.noSnow=true;root.add(deck,cabin);scene.add(root);root.visible=false;
  const mat=(c,r=.74,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const graphite=mat(0x202b33,.47,.08),dark=mat(0x10171d,.46,.09),shell=mat(0xcbd1d1,.52),trim=mat(0x697a82,.34,.28),fabric=mat(0x183443,.68,.01),headrest=mat(0x244451,.68),carpet=mat(0x222d37,.92),metal=mat(0xa0adb4,.29,.65),warm=mat(0xe3dfd4,.52),glass=new T.MeshPhysicalMaterial({color:0xb9e7ff,transparent:true,opacity:.10,roughness:.12,metalness:.02,clearcoat:1,clearcoatRoughness:.12,depthWrite:false,side:T.DoubleSide});
  const seam=mat(0xa2a696,.52),piping=mat(0x1c6e65,.40),plastic=mat(0x38474e,.47,.10);
  function texture(kind,rx,ry){
   const n=96,data=new Uint8Array(n*n*4);let seed=719;
   for(let y=0;y<n;y++)for(let x=0;x<n;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=seed/4294967296;
    let c=kind==='leather'?(.91+v*.055+.012*Math.sin(x*2.35+y*3.21)):(.63+v*.16+.10*((x+y)%3===0)+.065*Math.sin(x*Math.PI*.5));
    const k=(y*n+x)*4;data[k]=data[k+1]=data[k+2]=Math.round(clamp(c,0,1)*255);data[k+3]=255}
   const t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
  }
  const leatherGrain=texture('leather',5,5);for(const m of [fabric,headrest]){if(window.FrontierAirportVisuals)window.FrontierAirportVisuals.material(T,m,'leather',{repeatX:4,repeatY:4});else{m.map=leatherGrain;m.bumpMap=leatherGrain;m.bumpScale=.0017}};window.FrontierAirportVisuals?.material(T,metal,'metal',{repeatX:3,repeatY:3})
  const weave=texture('carpet',10,42);carpet.map=weave;carpet.bumpMap=weave;carpet.bumpScale=.003;
  const runner=mat(0x30444c,.88);runner.map=weave;runner.bumpMap=weave;runner.bumpScale=.003;
  // Optional CC0 surface materials apply asynchronously; procedural maps stay as the fallback.
  window.FrontierAirportSurfaceTextures?.apply(T,carpet,'carpet',{repeatX:10,repeatY:42});
  window.FrontierAirportSurfaceTextures?.apply(T,metal,'metal',{repeatX:3,repeatY:3});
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
  const lining=warm.clone();lining.side=T.DoubleSide;
  function cover(p,a,b,c,d,m=lining){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();return mesh(p,geo,m,0,0,0)}
  for(const side of [-1,1]){
   const a=[side*1.51,4.63,16.2],b=[side*1.43,4.69,18.55],c=[side*.07,4.69,20.15];
   // Opaque lower sill and nose lining prevents the ground and engines being seen through missing panels.
   cover(deck,[side*1.51,3.52,16.2],[side*1.43,3.52,18.55],b,a).name='Cockpit lower sidewall';
   cover(deck,[side*1.43,3.52,18.55],[side*.07,3.52,20.15],c,b).name='Cockpit nose lining';
   cover(deck,[side*1.51,5.86,16.2],[side*1.36,5.86,18.18],[side*1.12,6.05,18.18],[side*1.25,6.05,16.2]).name='Cockpit upper side trim';
   cover(deck,[side*1.36,5.86,18.18],[side*.07,5.88,19.75],[side*.07,6.05,19.25],[side*1.12,6.05,18.18]).name='Cockpit windshield roof seal';
  }
  box(deck,3.00,.12,3.15,shell,0,6.04,17.61).name='Enclosed cockpit ceiling';
  box(deck,.14,1.11,.42,shell,0,4.12,20.05).name='Cockpit nose center seal';
  // Sculpted, matte anti-glare flight deck with sculpted side panels and an instrument face ahead of the pilot.
  box(deck,3.0,.13,5.6,carpet,0,3.46,17.35);
  soft(deck,3.03,.64,.64,.09,graphite,0,4.42,18.57);
  soft(deck,3.10,.17,.55,.065,dark,0,4.86,18.47);
  soft(deck,3.02,.21,2.3,.08,shell,0,6.02,17.9);
  soft(deck,2.22,.18,.77,.055,graphite,0,5.84,18.40);
  soft(deck,.49,.78,2.04,.07,graphite,0,3.95,17.15);soft(deck,.45,.11,1.5,.035,dark,0,4.40,17.15);
  const sticks=[],throttleLevers=[];
  for(const side of [-1,1]){
   soft(deck,.16,1.08,2.23,.04,shell,side*1.51,4.04,17.32);
   soft(deck,.46,.18,1.37,.06,graphite,side*1.28,4.53,16.7);
   const A=[side*1.43,4.69,18.55],B=[side*.07,4.69,20.15],C=[side*.07,5.88,19.75],D=[side*1.36,5.86,18.18];pane(deck,A,B,C,D);
   pane(deck,[side*1.51,4.63,16.2],A,D,[side*1.51,5.86,16.2]);
   soft(deck,.55,.18,.64,.075,fabric,side*.72,4.035,16.08).name='Pilot seat cushion';const seatBack=soft(deck,.54,.77,.17,.070,fabric,side*.72,4.49,15.75);seatBack.rotation.x=-.10;
   soft(deck,.42,.41,.48,.055,plastic,side*.72,3.74,16.08);
   soft(deck,.34,.23,.17,.055,headrest,side*.72,4.99,15.70);
   for(const dx of [-.34,.34])soft(deck,.10,.13,.48,.035,dark,side*.72+dx,4.31,16.08);
   const stick=new T.Group();stick.name='Animated sidestick';stick.position.set(side*1.30,4.62,17.32);deck.add(stick);sticks.push(stick);
   soft(stick,.13,.34,.13,.045,dark,0,.17,0);soft(stick,.21,.105,.17,.04,metal,0,.345,-.02);soft(stick,.056,.035,.065,.015,plastic,0,.40,.015);
   // Footwell rudder pedals, rails and side-console controls.
   for(const dx of [-.12,.12]){const pedal=soft(deck,.15,.20,.09,.025,metal,side*.72+dx,3.70,18.1);pedal.rotation.x=-.24}
  }
  // Throttle quadrant, gear lever, autopilot controls and overhead switches.
  for(const x of [-.105,.105]){const o=new T.Group();o.name='Moving throttle lever';o.position.set(x,4.42,17.35);deck.add(o);soft(o,.075,.29,.07,.02,metal,0,.145,0);soft(o,.13,.09,.18,.035,dark,0,.30,-.03);throttleLevers.push(o)}
  // Recessed backlit switches, engraved panels and side-console keys. They represent arcade game controls.
  const cockpitControls=[];const keyMat=new T.MeshStandardMaterial({color:0x22333a,roughness:.42,emissive:0x315f5b,emissiveIntensity:.65});
  const illuminated=new T.InstancedMesh(rounded(.065,.021,.046,.010),keyMat,84),im=new T.Matrix4();let ix=0;
  for(const side of [-1,1])for(let j=0;j<5;j++)for(let i=0;i<6;i++){im.makeTranslation(side*(.98+i*.071),4.64,16.44+j*.14);illuminated.setMatrixAt(ix++,im)}
  for(let j=0;j<3;j++)for(let i=0;i<8;i++){im.makeTranslation(-.42+i*.12,5.704,18.22+j*.14);illuminated.setMatrixAt(ix++,im)}
  illuminated.count=ix;illuminated.instanceMatrix.needsUpdate=true;illuminated.frustumCulled=false;illuminated.name='Backlit console keys';deck.add(illuminated);
  const lamps=[];for(let j=0;j<9;j++){const c=new T.MeshBasicMaterial({color:j%3===0?0x8ff5c8:0x274749,fog:false});const o=mesh(deck,new T.SphereGeometry(.018,9,6),c,-.52+j*.13,4.94,18.15);o.name='Instrument status light';lamps.push(o)}
  for(const side of [-1,1]){soft(deck,.21,.13,.62,.035,graphite,side*1.32,4.48,16.24);lightStrip(deck,.17,.018,.44,side*1.32,4.556,16.24,0x91d8cb)}
  for(const z of [16.1,17.0,18.0])for(const x of [-1.04,1.04])lightStrip(deck,.055,.035,.72,x,5.90,z,0xc6eced);
  for(const x of [-.65,.65]){const bezel=soft(deck,.60,.12,.46,.031,plastic,x,5.81,17.35);bezel.name='Overhead control panel'}
  soft(deck,.045,.25,.05,.015,metal,.92,4.69,18.10);soft(deck,.12,.10,.10,.025,headrest,.92,4.83,18.10);
  const controls=new T.InstancedMesh(rounded(.075,.026,.055,.011),plastic,72),mx=new T.Matrix4();let k=0;
  for(let row=0;row<4;row++)for(let col=0;col<18;col++){mx.makeTranslation(-1.25+col*.147,4.956,18.24+row*.07);controls.setMatrixAt(k++,mx)}controls.instanceMatrix.needsUpdate=true;controls.frustumCulled=false;deck.add(controls);
  for(let i=0;i<9;i++){const o=mesh(deck,new T.CylinderGeometry(.045,.045,.05,14),metal,-1.12+i*.28,4.305,18.044);o.rotation.x=Math.PI/2}
  for(let i=0;i<8;i++){const o=mesh(deck,new T.CylinderGeometry(.033,.033,.037,12),metal,-.70+(i%4)*.44,5.73,18.38+(i>3?.27:0));o.rotation.z=Math.PI/2}
  lightStrip(deck,2.45,.025,.045,0,4.88,18.18,0xffe7b0);lightStrip(deck,1.8,.035,.055,0,5.75,18.00,0xe7f1ff);
  // Touchable arcade cabin switches. The raised colored buttons are settings, not aircraft procedures.
  const controlNames=[['cockpit-light',-.96,0x9cd6ff],['cabin-light',-.72,0xffd8a0],['announce',-.48,0x86ebca],['wing-camera',-.24,0x99b4dd]];
  for(const [id,x,col] of controlNames){const buttonMat=new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.15,roughness:.38,metalness:.07});const o=soft(deck,.16,.055,.17,.025,buttonMat,x,4.971,18.10);o.name='Arcade cockpit setting '+id;o.userData.arcadeControl=id;cockpitControls.push(o);}
  const cockpitLamp=new T.PointLight(0xffedd0,.55,4.3,2);cockpitLamp.position.set(0,5.73,17.35);deck.add(cockpitLamp);
  const screens=[];
  function screen(x,y,z,type,w=.48,h=.43){
   soft(deck,w+.065,h+.065,.09,.038,dark,x,y,z+.055);
   let m=mat(0x164158);let ctx=null,tex=null;
   if(doc){const c=doc.createElement('canvas');c.width=320;c.height=256;ctx=c.getContext('2d');tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;m=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,fog:false})}
   const p=mesh(deck,new T.PlaneGeometry(w,h),m,x,y,z);p.name='Live flight display '+type;p.rotation.y=Math.PI;screens.push({ctx,tex,type,p});return p;
  }
  for(const [x,type] of [[-1.14,'pfd'],[-.58,'nd'],[0,'ecam'],[.58,'nd'],[1.14,'pfd']])screen(x,4.61,18.178,type);
  screen(0,4.47,17.13,'fms',.34,.30).rotation.x=-Math.PI*.34;
  let last=-Infinity,telemetry=null;
  const nightAccent=mat(0x265e71,.42,.08),cockpitAccent=new T.MeshBasicMaterial({color:0x92dfff,fog:false});
  box(deck,2.56,.025,.035,cockpitAccent,0,4.957,18.02).name='Dynamic instrument console glow';
  function instruments(st,now=0){
   if(now-last<90)return;last=now;
   const heading=((st.heading*180/Math.PI)%360+360)%360,speed=Math.max(0,st.speed*3.6),alt=Math.max(0,st.y-4.26);
   telemetry={heading,speed,alt,vertical:st.vs||0,bank:st.bank,pitch:st.pitch,throttle:st.throttle,door:st.doorProgress??0,gear:!!st.gear,destination:experience.destination,phase:st.grounded?(st.atGate?'GATE':st.speed<1?'PARK':'TAXI'):'FLIGHT'};
   for(const {ctx:g,tex,type} of screens){if(!g||!tex)continue;
    g.fillStyle='#07151c';g.fillRect(0,0,320,256);g.strokeStyle='#617d83';g.lineWidth=2;g.strokeRect(5,5,310,246);g.font='bold 16px monospace';g.fillStyle='#d2f7e8';g.textBaseline='middle';
    if(type==='pfd'){
     g.save();g.beginPath();g.rect(64,27,192,201);g.clip();g.translate(160,126);g.rotate(st.bank);const h=st.pitch*230;
     g.fillStyle='#3981b3';g.fillRect(-260,-260,520,260+h);g.fillStyle='#885c37';g.fillRect(-260,h,520,260);g.strokeStyle='#f5f9fa';g.beginPath();g.moveTo(-180,h);g.lineTo(180,h);g.stroke();
     for(let i=-3;i<=3;i++){g.beginPath();g.moveTo(i%2?-22:-39,h+i*25);g.lineTo(i%2?22:39,h+i*25);g.stroke()}g.restore();g.strokeStyle='#f9d75e';g.beginPath();g.moveTo(111,126);g.lineTo(147,126);g.lineTo(160,139);g.lineTo(173,126);g.lineTo(209,126);g.stroke();
     g.fillStyle='#153641';g.fillRect(8,31,53,193);g.fillRect(259,31,53,193);g.fillStyle='#c8ffdc';g.fillText(Math.round(speed),12,128);g.fillText(Math.round(alt),261,128);g.fillText('SPD',11,19);g.fillText('ALT',264,19);
     g.font='11px monospace';g.fillStyle='#e5ffe8';for(let i=-3;i<=3;i++){if(i===0)continue;const y=128+i*23;g.fillText(Math.max(0,Math.round(speed/10)*10-i*10),12,y);g.fillText(Math.max(0,Math.round(alt/20)*20-i*20),264,y)}
     g.font='bold 13px monospace';g.fillStyle='#91eec7';g.fillText('HDG '+String(Math.round(heading)%360).padStart(3,'0')+'°',96,241);
    }else if(type==='nd'){
     g.strokeStyle='#42a87a';for(const r of [40,79,109]){g.beginPath();g.arc(160,133,r,0,Math.PI*2);g.stroke()}
     g.save();g.translate(160,133);g.rotate(-st.heading);g.strokeStyle='#719e99';g.fillStyle='#bcebdc';g.font='13px monospace';g.textAlign='center';
     for(let k=0;k<36;k++){const a=k*Math.PI/18;g.save();g.rotate(a);g.beginPath();g.moveTo(0,-109);g.lineTo(0,k%3===0?-94:-102);g.stroke();if(k%3===0)g.fillText(k/1===0?'N':k===9?'E':k===18?'S':k===27?'W':String(k),0,-84);g.restore()}
     // Moving arcade-map grid is shifted by live game coordinates, not real navigation data.
     g.save();g.beginPath();g.arc(0,0,69,0,Math.PI*2);g.clip();g.strokeStyle='#294c50';for(let n=-3;n<4;n++){const a=n*24+(st.x||0)%24,b=n*24+(st.z||0)%24;g.beginPath();g.moveTo(a,-90);g.lineTo(a,90);g.moveTo(-90,b);g.lineTo(90,b);g.stroke()}g.restore();g.restore();
     g.strokeStyle='#86ffce';g.lineWidth=2;g.beginPath();g.moveTo(160,199);g.lineTo(160,66);g.stroke();g.fillStyle='#ffe39b';g.beginPath();g.moveTo(160,116);g.lineTo(150,145);g.lineTo(160,139);g.lineTo(170,145);g.closePath();g.fill();g.textAlign='left';g.font='bold 15px monospace';g.fillStyle='#d2f7e8';g.fillText('TRACK',13,20);g.fillText('HDG '+String(Math.round(heading)%360).padStart(3,'0')+'°',13,240);g.fillText(Math.round(speed)+' km/h',197,240);
    }else{
     g.fillStyle='#c2f7d6';g.fillText(type==='ecam'?'ENG  1   /   2':'FLIGHT COMPUTER',18,23);for(let i=0;i<2;i++){const x=82+i*155;g.strokeStyle='#385958';g.lineWidth=8;g.beginPath();g.arc(x,105,48,Math.PI,0);g.stroke();g.strokeStyle='#62e0a9';g.beginPath();g.arc(x,105,48,Math.PI,Math.PI+Math.PI*st.throttle);g.stroke();g.fillText(Math.round(st.throttle*100)+'%',x-19,110)}g.fillText((st.doorProgress??0)>0?'DOOR OPEN':'DOOR CLOSED',16,178);g.fillStyle=st.gear?'#91f2b7':'#d5b36c';g.fillText('WHEEL '+(st.gear?'OUT':'IN'),16,202);g.fillStyle='#c2f7d6';g.fillText(st.landing?'APPROACH':telemetry.phase+'  VS '+telemetry.vertical.toFixed(1),16,232)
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
  // Individual passenger-service units and numbered row plaques. All repeated parts
  // share geometry/materials; the labels share one atlas and a single draw call.
  const servicePanelGeo=rounded(.52,.052,.53,.025),plaqueGeo=rounded(.064,.155,.38,.022),ventGeo=new T.CylinderGeometry(.049,.044,.016,12);
  const lensGeo=new T.CylinderGeometry(.026,.031,.014,12),callGeo=rounded(.052,.018,.047,.009);
  const serviceMat=mat(0xe5e1d7,.51),ventMat=mat(0x65747e,.53,.14),lensMat=new T.MeshBasicMaterial({color:0xf4e8c8,fog:false}),callMat=new T.MeshBasicMaterial({color:0x75b9bb,fog:false});
  const labels=[],labelPositions=[],labelUV=[],labelIndices=[],atlasCols=4,atlasRows=16,cellW=128,cellH=64;
  function label(a,b,c,d,title,subtitle){
   const i=labels.length,col=i%atlasCols,row=Math.floor(i/atlasCols),u0=(col*cellW+2)/(atlasCols*cellW),u1=((col+1)*cellW-2)/(atlasCols*cellW),v0=1-((row+1)*cellH-2)/(atlasRows*cellH),v1=1-(row*cellH+2)/(atlasRows*cellH),n=labelPositions.length/3;
   labels.push({title,subtitle,col,row});labelPositions.push(...a,...b,...c,...d);labelUV.push(u0,v0,u1,v0,u1,v1,u0,v1);labelIndices.push(n,n+1,n+2,n,n+2,n+3);
  }
  function rowLabel(side,z,row){
   const x=side*1.016,half=.167,y=5.573,h=.063,l=z-side*half,r=z+side*half;
   label([x,y-h,l],[x,y-h,r],[x,y+h,r],[x,y+h,l],String(row),side<0?'A · B':'C · D');
  }
  function cabinSign(z,front,title,subtitle){
   const y=5.835,h=.085,w=.32,l=front?w:-w,r=-l;
   label([l,y-h,z],[r,y-h,z],[r,y+h,z],[l,y+h,z],title,subtitle);
  }
  function finishLabels(){
   let tex=null;
   if(doc){const canvas=doc.createElement('canvas');canvas.width=atlasCols*cellW;canvas.height=atlasRows*cellH;const g=canvas.getContext('2d');
    if(g){g.fillStyle='#152932';g.fillRect(0,0,canvas.width,canvas.height);
     for(const l of labels){const x=l.col*cellW,y=l.row*cellH;g.fillStyle='#263c48';g.fillRect(x+2,y+2,cellW-4,cellH-4);g.strokeStyle='#83babb';g.lineWidth=2;g.strokeRect(x+4,y+4,cellW-8,cellH-8);
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff0cb';g.font='bold '+(/^\d+$/.test(l.title)?'30px':'20px')+' Arial';g.fillText(l.title,x+cellW/2,y+23);g.fillStyle='#d9e8ed';g.font='bold 15px Arial';g.fillText(l.subtitle,x+cellW/2,y+47);
     }
     tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;
    }
   }
   if(!tex)return; // the physical plaques and panels remain when canvas is unavailable
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(labelPositions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(labelUV,2));geo.setIndex(labelIndices);geo.computeVertexNormals();geo.computeBoundingSphere();
   const o=mesh(cabin,geo,new T.MeshBasicMaterial({map:tex,fog:false,polygonOffset:true,polygonOffsetFactor:-1}),0,0,0);o.name='Bilingual passenger row and cabin signs';o.userData.labels=labels.map(l=>[l.title,l.subtitle]);o.receiveShadow=false;
  }

  for(const side of [-1,1]){
   const x=side*1.79;
   box(cabin,.13,1.10,29.0,warm,x,4.055,-.7);box(cabin,.13,.54,29.0,warm,x,5.74,-.7);
   lightStrip(cabin,.055,.035,28.9,side*1.18,5.78,-.7,0xbee9df);
   for(let z=-14;z<13.3;z+=1.6){
    batch(wallGeo,wallMat,side*1.745,4.92,z,0,side*Math.PI/2);
    batch(frameGeo,framesMat,side*1.69,4.92,z,0,side*Math.PI/2);
    batch(glassGeo,windowGlass,side*1.802,4.92,z,0,side*Math.PI/2);
    batch(binGeo,shell,side*1.40,5.68,z);batch(binLatch,trim,side*1.07,5.57,z);
    if(Math.abs(z-.4)<.1||Math.abs(z+14)<.1)continue;
    const row=11+Math.round((13.2-z)/1.6);
    batch(plaqueGeo,graphite,side*1.05,5.573,z);rowLabel(side,z,row);
    batch(servicePanelGeo,serviceMat,side*1.38,5.478,z);
    for(const dz of [-.125,.125]){batch(ventGeo,ventMat,side*1.51,5.440,z+dz);batch(lensGeo,lensMat,side*1.28,5.440,z+dz);}
    batch(callGeo,callMat,side*1.40,5.438,z);

    for(const sx of [side*.68,side*1.22]){
     batch(cushionGeo,fabric,sx,TOP-.0725,z-.025);
     if(!(side<0&&sx<-1&&Math.abs(z-8.4)<.05)){
      batch(backGeo,fabric,sx,4.38,z-.32,-.115);
      batch(shellGeo,plastic,sx,4.36,z-.405,-.115);
      batch(headGeo,headrest,sx,4.88,z-.365,-.115);
     }
     for(const dx of [-.238,.238]){batch(armGeo,plastic,sx+dx,4.16,z-.015);batch(armLeg,trim,sx+dx,3.82,z-.035);batch(seamGeo,seam,sx+dx*.82,TOP+.004,z-.025)}
     for(const dz of [-.21,.20])batch(legGeo,metal,sx,3.70,z+dz);
     if(!(side<0&&sx<-1&&Math.abs(z-10)<.05)){
      batch(ifeFrame,graphite,sx,4.52,z-.493,-.115);batch(ifeGeo,ifeMat,sx,4.52,z-.519,0,Math.PI,0);
      batch(trayGeo,trim,sx,4.18,z-.47,-.115);
     }
    }
   }
  }
  cabinSign(14.174,true,'المقصورة','CABIN');cabinSign(-15.132,false,'أهلاً بكم','WELCOME');finishLabels();
  for(const a of batches.values()){const o=new T.InstancedMesh(a.geo,a.m,a.trans.length);if(a.geo===servicePanelGeo)o.name='Passenger overhead service panels';else if(a.geo===plaqueGeo)o.name='Passenger row plaque frames';else if(a.geo===ventGeo)o.name='Passenger overhead air vents';else if(a.geo===lensGeo)o.name='Passenger overhead reading light lenses';else if(a.geo===callGeo)o.name='Passenger overhead call buttons';a.trans.forEach((m,i)=>o.setMatrixAt(i,m));o.instanceMatrix.needsUpdate=true;o.frustumCulled=false;o.receiveShadow=true;cabin.add(o)}
  // Dedicated seat 14A with an independently moving upholstered back, a fold-down tray and live seatback screen.
  const passengerSeat=new T.Group();passengerSeat.name='Reclining passenger seat 14A';passengerSeat.position.set(-1.22,4.025,8.095);cabin.add(passengerSeat);
  mesh(passengerSeat,backGeo,fabric,0,.355,-.005);mesh(passengerSeat,shellGeo,plastic,0,.335,-.09);mesh(passengerSeat,headGeo,headrest,0,.855,-.045);
  const seatTray=new T.Group();seatTray.name='Folding passenger seat tray';seatTray.position.set(-1.22,4.05,9.51);cabin.add(seatTray);
  const trayTop=soft(seatTray,.34,.025,.30,.012,shell,0,0,-.15);trayTop.name='Tray table usable surface';
  const trayInset=soft(seatTray,.285,.008,.23,.008,trim,0,.018,-.15);
  const cupWell=mesh(seatTray,new T.CylinderGeometry(.045,.045,.004,12),dark,.10,.022,-.22);
  const waterProp=new T.Group();waterProp.name='Delivered passenger refreshments';waterProp.position.set(-1.31,4.10,9.29);cabin.add(waterProp);waterProp.visible=false;
  const cupMat=new T.MeshStandardMaterial({color:0xeef8f8,roughness:.35,metalness:.05});
    const drinkCup=mesh(waterProp,new T.CylinderGeometry(.040,.028,.105,16),cupMat,0,.052,0),drinkTop=mesh(waterProp,new T.CylinderGeometry(.036,.036,.006,16),new T.MeshPhysicalMaterial({color:0x9fdaee,transparent:true,opacity:.82}),0,.107,0);
  const mealProp=new T.Group();mealProp.name='Delivered game meal';mealProp.position.set(-1.20,4.095,9.27);mealProp.visible=false;cabin.add(mealProp);
  const plateMat=mat(0xeff3eb,.43),breadMat=mat(0xe9c48b,.88),fillingMat=mat(0xb8a363,.78),greenMat=mat(0x4b7c48,.92);
  mesh(mealProp,new T.CylinderGeometry(.117,.117,.011,24),plateMat,0,.006,0);
  const sandwichProp=new T.Group();sandwichProp.name='Sandwich edible prop';mealProp.add(sandwichProp);
  for(const [y,mt,w] of [[.028,breadMat,.142],[.046,greenMat,.135],[.062,fillingMat,.132],[.082,breadMat,.142]])soft(sandwichProp,w,.022,.11,.012,mt,0,y,0);
  const snackProp=new T.Group();snackProp.name='Pastry edible prop';mealProp.add(snackProp);
  const pastry=mesh(snackProp,new T.TorusGeometry(.045,.033,8,16,Math.PI*1.55),breadMat,0,.04,0);pastry.rotation.x=-Math.PI/2;
  const screenFrame=mesh(cabin,ifeFrame,graphite,-1.22,4.52,9.507);screenFrame.rotation.x=-.115;screenFrame.name='Premium passenger display bezel';
  let passengerCtx=null,passengerTex=null,passengerMat=ifeMat;
  if(doc){const cv=doc.createElement('canvas');cv.width=512;cv.height=320;passengerCtx=cv.getContext('2d');passengerTex=new T.CanvasTexture(cv);passengerTex.encoding=T.sRGBEncoding;passengerMat=new T.MeshBasicMaterial({map:passengerTex,side:T.DoubleSide,fog:false})}
  const seatScreen=mesh(cabin,new T.PlaneGeometry(.285,.18),passengerMat,-1.22,4.52,9.475);seatScreen.rotation.y=Math.PI;seatScreen.rotation.x=-.115;seatScreen.name='Live passenger entertainment';
  const readingLamp=new T.PointLight(0xffecd2,.0,1.6,2);readingLamp.position.set(-1.23,5.62,8.61);cabin.add(readingLamp);
  const readingSpot=box(cabin,.15,.025,.12,new T.MeshBasicMaterial({color:0x64747b}),-1.23,5.61,8.61);readingSpot.name='Personal reading light';
  const cabinAccentMat=new T.MeshBasicMaterial({color:0xffdfbc,fog:false});
  for(const side of [-1,1])box(cabin,.022,.025,29.5,cabinAccentMat,side*1.08,5.72,.15);
  let seatLast=-Infinity,reclineAmount=0,trayAmount=0,lastApplyTime=null;
  function passengerScreen(st,now){
   if(!passengerCtx||!passengerTex||now-seatLast<140)return;seatLast=now;const p=passengerCtx,w=512,h=320;
   p.fillStyle='#091e2c';p.fillRect(0,0,w,h);p.fillStyle='#1b776d';p.fillRect(0,0,w,48);p.fillStyle='#edf7f1';p.font='bold 22px Arial';p.textAlign='left';p.fillText('SAUDIA  •  14A',18,30);
   p.textAlign='center';p.font='bold 26px Arial';p.fillStyle='#f4d59e';
   if(experience.screen==='weather'){p.fillText('طقس الرحلة',256,85);p.fillStyle='#dff7fa';p.font='23px Arial';p.fillText(experience.weather||'مستقر',256,158);p.font='18px Arial';p.fillText('توقيت اللعبة • المشهد المباشر',256,233)}
   else if(experience.screen==='service'){p.fillText('ضيافتك على متن الرحلة',256,86);p.fillStyle='#e3f7e9';p.font='20px Arial';p.fillText(experience.service||'اطلب الضيافة من قائمة الرحلة',256,156);p.font='18px Arial';p.fillText('رحلة سعيدة',256,225)}
   else if(experience.screen==='relax'){
    // Original silent animated ambient illustration, no external entertainment assets.
    p.fillText('هدوء فوق الغيوم',256,80);for(let j=0;j<5;j++){const x=58+j*106+Math.sin(now*.0003+j)*25,y=169+Math.cos(j+now*.0002)*18;p.fillStyle=j%2?'#335967':'#407b83';p.beginPath();p.arc(x,y,45+j*2,0,Math.PI*2);p.fill()}p.fillStyle='#e3f2d7';p.beginPath();p.arc(394,112,24,0,Math.PI*2);p.fill()
   }else{
    p.fillText(experience.destination||'رحلتك داخل عالم اللعبة',256,85);p.strokeStyle='#386a74';p.lineWidth=2;
    for(let i=0;i<8;i++){p.beginPath();p.moveTo(35+i*63,105);p.lineTo(35+i*63,228);p.stroke();p.beginPath();p.moveTo(12,110+i*16);p.lineTo(500,110+i*16);p.stroke()}
    p.strokeStyle='#8ce5c3';p.lineWidth=5;p.beginPath();p.moveTo(62,210);p.lineTo(250,160);p.lineTo(450,121);p.stroke();
    const d=clamp(Number(experience.progress)||0,0,1);p.fillStyle='#fce3a8';p.beginPath();p.arc(mix(62,450,d),mix(210,121,d),8,0,Math.PI*2);p.fill();p.fillStyle='#dff7fa';p.font='17px Arial';
    p.fillText(Math.round(st.speed*3.6)+' كم/س   •   '+Math.max(0,Math.round(st.y-4.26))+' م',256,258);
    if(Number.isFinite(experience.distance))p.fillText('المتبقي داخل اللعبة '+experience.distance+' م',256,284)
   }
   p.fillStyle='#439b93';p.fillRect(30,307,452,2);passengerTex.needsUpdate=true;
  }
  function setExperience(patch){for(const [key,value] of Object.entries(patch||{}))if(Object.prototype.hasOwnProperty.call(experience,key)&&experience[key]!==value){experience[key]=value;if(['screen','service','destination','weather'].includes(key))seatLast=-Infinity;}return {...experience}}
  // Visual hands in the existing AI pilot cabin. No aircraft behavior or input changes.
  function pilotHands(person,side,t){
   const a=person?.g?.userData?.actor;if(!a||!window.HeroHandMotion||!person.g.visible)return;
   const outer=side<0?'R':'L',inner=outer==='L'?'R':'L';
   const stick=sticks[side<0?0:1],lever=throttleLevers[side<0?0:1];
   window.HeroHandMotion.reach(T,a,outer,stick.localToWorld(new T.Vector3(0,.365,-.02)),.88);
   window.HeroHandMotion.reach(T,a,inner,lever.localToWorld(new T.Vector3(0,.30,-.03)),.76);
   window.FrontierCrew?.handPose(a,t,'drive');
  }
  function controlHit(ray){if(!ray||!deck.visible)return null;root.updateMatrixWorld(true);return ray.intersectObjects(cockpitControls,false)[0]?.object?.userData?.arcadeControl||null}
  box(cabin,3.45,2.55,.12,shell,0,4.72,-15.2);
  for(const x of [-1.08,1.08])box(cabin,1.29,2.55,.12,shell,x,4.72,14.25);
  soft(cabin,.85,.20,.12,.025,graphite,0,5.89,14.25);
  box(cabin,3.42,.12,1.94,warm,0,6.01,15.18).name='Front galley overhead lining';
  for(const side of [-1,1]){
   const x=side*1.70;
   if(side>0){
    soft(cabin,.13,2.48,2.0,.034,warm,x,4.75,15.23).name='Front galley solid wall';
   }else{
    box(cabin,.14,2.47,.42,shell,x,4.74,14.46);
    box(cabin,.14,2.47,.37,shell,x,4.74,16.015);
    box(cabin,.14,.33,1.18,shell,x,5.84,15.32);
    box(cabin,.13,.05,1.18,metal,x,3.525,15.32);
   }
  }
  const insideDoor=new T.Group();insideDoor.name='Interior boarding door';insideDoor.position.set(-1.66,4.58,15.315);cabin.add(insideDoor);
  soft(insideDoor,.13,2.10,1.17,.038,warm,0,0,0);
  soft(insideDoor,.142,.43,.35,.045,trim,.018,.49,0);
  soft(insideDoor,.155,.35,.27,.040,glass,.02,.49,0);
  soft(insideDoor,.19,.055,.20,.018,metal,.052,-.13,.29);
  lightStrip(insideDoor,.148,.042,.18,.018,.84,0,0x8ad9a1);
  // Solid bulkhead skirts and overhead joins around the cockpit access.
  for(const side of [-1,1])box(cabin,1.15,.35,.09,warm,side*1.01,5.97,14.25);
  // Two compact crew jump seats, kept folded at the gate and unfolded in motion.
  const jumpSeats=[];
  for(const [x,z,face] of [[1.00,15.35,Math.PI],[.90,-13.75,0]]){
   const o=new T.Group();o.name='Cabin crew jump seat';o.position.set(x,3.51,z);o.rotation.y=face;cabin.add(o);jumpSeats.push(o);
   soft(o,.45,.13,.49,.045,graphite,0,.385,0);soft(o,.44,.77,.12,.035,headrest,0,.79,-.23);soft(o,.34,.20,.13,.03,headrest,0,1.23,-.23);
   for(const s of [-1,1])soft(o,.072,.09,.35,.02,plastic,s*.25,.62,0);soft(o,.08,.66,.024,.01,trim,0,.78,-.145);
  }
  lightStrip(cabin,.09,.035,29.8,0,5.98,.1,0xfff0d6);
  const cabinLamps=[];for(const z of [-7,7]){const l=new T.PointLight(0xfff0df,.60,9,2);l.position.set(0,5.78,z);cabin.add(l);cabinLamps.push(l)}
  // Seated passengers use the same explorer rig and clothes as public NPCs.
  const seats=[];
  if(residents){const count=window.frontierMobile?4:8;
   for(let j=0;j<count;j++){
    const side=j%2?1:-1,z=8.4-Math.floor(j/2)*3.2,kind=j%4===3?'woman':'man';
    const look={shirt:['#eee9df','#bfa27d','#32445b','#635346'][j%4],outer:'off',scarf:'off'};
    const g=residents.create(kind,231+j*9,look);g.name='Seated passenger '+(j+1);g.userData.sit=true;g.userData.airlineSeat={floor:FLOOR,cushion:TOP};g.position.set(side*(j%3===0?.68:1.22),FLOOR,z-.085);cabin.add(g);seats.push(g);
   }
  }

  // Civilian crew use the same skinned player assets, tailored uniform and seat IK.
  const staff=[],uniformMat=mat(0x192d43,.57),goldMat=mat(0xd6ad59,.4,.32),shirtMat=mat(0xf3eee5,.6),silkMat=mat(0x367f77,.33);
  function makeStaff(role,kind,seed,look,x,z,seated=false){
   if(!residents)return null;const g=residents.create(kind,seed,{top:'long',bottom:'denim',headwear:'off',outer:'off',scarf:'off',fabric:'cotton',shoes:'#20242c',...look});g.name=role;g.userData.crewRole=role;g.userData.flatSupport=true;g.position.set(x,FLOOR,z);
   if(seated){g.userData.sit=true;g.userData.airlineSeat={floor:FLOOR,cushion:4.125,pilot:true};g.scale.multiplyScalar(1.045);deck.add(g)}else cabin.add(g);
   const p={g,role,kind,x,z,seated,speed:0,uniform:null};staff.push(p);return p;
  }
  const copilot=makeStaff('Co-pilot','man',672,{shirt:'#f4f2eb',pants:'#17273c',hair:'fade',stubble:0},.72,16.08,true);
  let aiCaptain=null;
  const welcome=makeStaff('Cabin attendant woman','woman',676,{shirt:'#243b55',pants:'#243b55',hair:'knot',stubble:0},1.00,15.5);
  const service=makeStaff('Cabin attendant man','man',681,{shirt:'#243b55',pants:'#243b55',hair:'sweep',stubble:0},.82,.4);
  const uniformGeos=new Map();
  const accessory=(a,bone,name,geo,m,x,y,z,rx=0)=>{const parent=a.getObjectByName(bone);if(!parent){geo.dispose();return}if(uniformGeos.has(name)){geo.dispose();geo=uniformGeos.get(name)}else uniformGeos.set(name,geo);const o=new T.Mesh(geo,m);o.name=name;o.position.copy(parent.worldToLocal(a.localToWorld(new T.Vector3(x,y,z))));o.rotation.x=rx;parent.add(o);return o};
  function dressUniform(p){
   const a=p.g.userData.actor;if(!a||!p.g.userData.motion||p.uniform===a)return;p.uniform=a;a.updateMatrixWorld(true);
   accessory(a,'Body','Crew name badge',rounded(.067,.028,.005,.002),goldMat,-.095,1.36,.105);
   if(!p.seated)accessory(a,'Body','Uniform front placket',rounded(.021,.16,.004,.002),shirtMat,0,1.30,.102);
   if(p.seated){
    accessory(a,'Body','Pilot tie',rounded(.035,.19,.005,.002),uniformMat,0,1.32,.116);
    for(const side of [-1,1])for(let i=0;i<3;i++)accessory(a,'Body','Pilot shoulder stripe',rounded(.046,.014,.070,.003),goldMat,side*(.175+i*.020),1.465,.025);
    accessory(a,'Head','Pilot peak cap',new T.CylinderGeometry(.104,.115,.045,24),uniformMat,0,1.712,.008);
    accessory(a,'Head','Pilot cap visor',rounded(.195,.017,.091,.008),uniformMat,0,1.689,.091);
    accessory(a,'Head','Pilot cap band',rounded(.108,.014,.006,.002),goldMat,0,1.705,.112);
   }else {
    accessory(a,'Body','Uniform neck scarf',rounded(.072,.085,.009,.004),silkMat,0,1.44,.104);
    accessory(a,'Body','Uniform scarf fold',rounded(.034,.10,.007,.003),silkMat,.024,1.37,.112);
   }
  }
  function aisleWidth(z){
   const galley=.25+.91*sm(14.48,14.85,z)*(1-sm(15.9,16.35,z));
   const passing=.25+.70*sm(-.4,-.02,z)*(1-sm(.78,1.18,z));
   const rear=.25+.70*sm(-14.15,-14,z)*(1-sm(-13.3,-12.95,z));return Math.max(.25,galley,passing,rear);
  }
  function crowd(external=[]){
   const people=staff.filter(p=>!p.seated&&!p.g.userData.airlineSeat).map(p=>({x:p.g.position.x,z:p.g.position.z,r:.27}));
   for(const p of external)if(Number.isFinite(p.x)&&Number.isFinite(p.z)&&Math.abs(p.x)<1.8&&p.z>=-15&&p.z<=18)people.push({x:p.x,z:p.z,r:.25});
   return people;
  }
  function resolveWalk(p,from,external=[]){
   p.z=clamp(p.z,-14.15,17.75);p.x=clamp(p.x,-aisleWidth(p.z),aisleWidth(p.z));const ax=from.x,az=from.z;
   for(const o of crowd(external)){
    const radius=.27+o.r,dx=p.x-ax,dz=p.z-az,ox=ax-o.x,oz=az-o.z,A=dx*dx+dz*dz,C=ox*ox+oz*oz-radius*radius;
    if(C<0){const d0=Math.hypot(ox,oz),d1=Math.hypot(p.x-o.x,p.z-o.z);if(d1<=d0){p.x=ax;p.z=az}continue}
    if(A<1e-9)continue;const B=ox*dx+oz*dz,D=B*B-A*C;if(D<0)continue;const t=(-B-Math.sqrt(D))/A;if(t>=0&&t<=1){const u=Math.max(0,t-.01);p.x=ax+dx*u;p.z=az+dz*u}
   }
   return p;
  }
  let crewTime=null,lastSpeech=-Infinity,dialogueIndex=0,caption=null;
  const greeting=['حياكم الله على متن الرحلة.','تفضلوا، الممر من هنا واستخدموا أماكن الانتظار.','اجلسوا براحة واستمتعوا بالرحلة.'];
  const passengerLines=['يا سلام، الأجواء جميلة اليوم.','وين وجهتك؟','متحمس أشوف الغيوم من الشباك.','رحلة ممتعة إن شاء الله.'];
  function moveCrew(st,now,walking,viewer,external=[],visible=true,role='captain'){
   const t=now/1000,dt=Math.min(.1,Math.max(0,crewTime===null?.025:t-crewTime));crewTime=t;
   const targets=[],secured=!(st.atGate||st.atRegional)||st.taxi||!st.grounded;
   for(const [p,x,z,face] of [[welcome,1.0,15.35,Math.PI],[service,.90,-13.75,0]])if(p){
    if(secured){p.g.position.set(x,FLOOR,z);p.g.rotation.y=face;p.g.userData.airlineSeat={floor:FLOOR,cushion:3.96};p.g.userData.flightGesture='';p.speed=0}
    else if(p.g.userData.airlineSeat){delete p.g.userData.airlineSeat;p.g.position.set(p===welcome?1.0:.82,FLOOR,p===welcome?15.5:.4)}
   }
   if(welcome){if(!secured){const q=welcome.g.position;const close=walking&&viewer&&Math.hypot(viewer.x-q.x,viewer.z-q.z)<2.4;const aim=close?Math.atan2(viewer.x-q.x,viewer.z-q.z):-Math.PI/2;welcome.g.rotation.y+=Math.atan2(Math.sin(aim-welcome.g.rotation.y),Math.cos(aim-welcome.g.rotation.y))*Math.min(1,dt*5);welcome.g.userData.flightGesture=close?'welcome':''}targets.push(welcome)}
   if(service&&!secured){
    const q=service.g.position,near=walking&&viewer&&Math.abs(viewer.z-q.z)<4.7;
    const cycle=t%24,stop=st.grounded&&st.speed>3||!st.grounded&&Math.abs(st.bank)>.13;
    const targetZ=near?(viewer.z>q.z+.2?-13.8:.4):stop?.4:cycle<7?.4:cycle<15?-6.0:.4;
    const targetX=(Math.abs(targetZ-.4)<.1||targetZ<-13)&&Math.abs(q.z-targetZ)<.22?.87:0;
    const tx=targetX-q.x,tz=targetZ-q.z,dist=Math.hypot(tx,tz),step=Math.min(dist,dt*.77);
    let nx=q.x+(dist>.01?tx/dist*step:0),nz=q.z+(dist>.01?tz/dist*step:0);
    // Move out into the widened service bay as a guest approaches; keep a clear lane.
    nx=clamp(nx,-aisleWidth(nz),aisleWidth(nz));let blocked=false;
    const obstacles=[...(viewer?[viewer]:[]),...external];for(const o of obstacles)if(Math.hypot(nx-o.x,nz-o.z)<.59&&Math.hypot(nx-o.x,nz-o.z)<Math.hypot(q.x-o.x,q.z-o.z))blocked=true;
    service.speed=blocked||dist<.025?0:step/Math.max(dt,.001);if(!blocked){q.x=nx;q.z=nz}if(service.speed>.04||near){const aim=service.speed>.04?Math.atan2(tx,tz):Math.atan2(viewer.x-q.x,viewer.z-q.z);service.g.rotation.y+=Math.atan2(Math.sin(aim-service.g.rotation.y),Math.cos(aim-service.g.rotation.y))*Math.min(1,dt*5)}service.g.userData.flightGesture=near&&service.speed<.1?'welcome':'';targets.push(service);
   }else if(service)targets.push(service);
   if(role!=='captain'&&!aiCaptain)aiCaptain=makeStaff('AI Captain','man',679,{shirt:'#f4f2eb',pants:'#17273c',hair:'fade',stubble:0},-.72,16.08,true);
   if(aiCaptain){aiCaptain.g.visible=role!=='captain';residents.animate(aiCaptain.g,0,t,.3,role!=='captain'&&visible?2:100,0);dressUniform(aiCaptain);pilotHands(aiCaptain,-1,t)}
   if(copilot){copilot.g.visible=role!=='copilot';copilot.g.userData.flightGesture='pilot';residents.animate(copilot.g,0,t,.3,visible&&role!=='copilot'?2:100,0);dressUniform(copilot);pilotHands(copilot,1,t)}
   for(const p of targets){residents.animate(p.g,p.speed,t,p.kind==='woman'?1:2,visible?4:100,0);dressUniform(p)}
  }
  function speak(x,z,st,now=0,force=false){
   const nearest=staff.filter(p=>!p.seated&&!p.g.userData.airlineSeat).map(p=>({p,d:Math.hypot(x-p.g.position.x,z-p.g.position.z)})).sort((a,b)=>a.d-b.d)[0];
   const seat=seats.map(g=>({g,d:Math.hypot(x-g.position.x,z-g.position.z)})).sort((a,b)=>a.d-b.d)[0];
   if(!force&&now-lastSpeech<6500)return caption&&now-caption.at<4200?caption:null;
   let name,line;
   if(nearest&&nearest.d<2.4&&nearest.d>.52){name=nearest.p.kind==='woman'?'مضيفة الطيران':'مضيف الطيران';line=(st.atGate||st.atRegional)?greeting[dialogueIndex++%greeting.length]:['رحلة ممتعة، يسعدنا خدمتكم.','يرجى إبقاء الممر خاليًا.'][dialogueIndex++%2]}
   else if(seat&&seat.d<2.5){name='راكب';line=passengerLines[dialogueIndex++%passengerLines.length];seat.g.userData.flightGesture='talk';seat.g.userData.talkUntil=now+3000}
   else if(force){name='طاقم الضيافة';line='اقترب من أحد الركاب أو طاقم الضيافة.'}else return null;
   lastSpeech=now;caption={name,line,at:now};return caption;
  }
  function apply(plane,view,st,now,walking=false,viewer=null,external=[],role='captain'){
   root.visible=isInteriorView(view)||walking;deck.visible=isInteriorView(view)||walking;cabin.visible=isInteriorView(view)||walking;root.position.copy(plane.position);root.quaternion.copy(plane.quaternion);const doorAmount=clamp(st.doorProgress??((st.atGate||st.atRegional)&&!st.taxi?1:0),0,1);for(const seat of jumpSeats)seat.visible=!(st.atGate||st.atRegional)||st.taxi||!st.grounded;insideDoor.position.z=15.315+doorAmount*1.24;insideDoor.visible=doorAmount<.97;
   if(root.visible){
    const elapsed=Math.min(.12,Math.max(0,(now-(lastApplyTime??now-16))/1000));lastApplyTime=now;reclineAmount=mix(reclineAmount,experience.recline?1:0,Math.min(1,elapsed*6));trayAmount=mix(trayAmount,experience.tray?1:0,Math.min(1,elapsed*6));passengerSeat.rotation.x=-.10-.23*reclineAmount;seatTray.rotation.x=mix(Math.PI/2,0,trayAmount);
    const serving=!!experience.service&&experience.tray&&trayAmount>.94,isMeal=['sandwich','croissant'].includes(experience.serviceKind);waterProp.visible=serving&&!isMeal;mealProp.visible=serving&&isMeal;sandwichProp.visible=experience.serviceKind==='sandwich';snackProp.visible=experience.serviceKind==='croissant';drinkTop.material.color.set(experience.serviceKind==='coffee'?0x694026:experience.serviceKind==='juice'?0xf6a826:0x9fdaee);
    readingLamp.intensity=experience.reading?.85:0;readingSpot.material.color.set(experience.reading?0xffedc1:0x64747b);
    const darkSky=experience.weatherLight<.42,cabinDim=experience.cabinMode==='dim'||experience.cabinMode==='auto'&&darkSky,cockpitDim=experience.cockpitMode==='dim'||experience.cockpitMode==='auto'&&darkSky;
    for(const l of cabinLamps){l.intensity=cabinDim?.24:.65;l.color.set(cabinDim?0x6e9df0:0xfff0df)}cabinAccentMat.color.set(cabinDim?0x649be0:0xffdfbc);cockpitLamp.intensity=cockpitDim?.20:(st.grounded?.68:.47);keyMat.emissiveIntensity=cockpitDim?1.28:.65;cockpitAccent.color.set(cockpitDim?0x5caec7:0xa9d7df);for(const o of cockpitControls)o.material.emissiveIntensity=cockpitDim?.65:.2;
    passengerScreen(st,now);
   }
   if(deck.visible){instruments(st,now);for(const o of throttleLevers)o.rotation.x=mix(.40,-.60,clamp(st.throttle,0,1));for(const o of sticks){o.rotation.x=clamp(st.pitch*1.5,-.4,.4);o.rotation.z=clamp(st.bank*1.5,-.42,.42)}for(let i=0;i<lamps.length;i++)lamps[i].material.color.set(i===0?(st.gear?0x7bfcc1:0xffc15a):i===1?(st.landing?0xffc15a:0x274749):i===2?((st.doorProgress??0)>0?0xffb867:0x7bfcc1):i<3+Math.round(st.throttle*5)?0x83f6c2:0x274749)}
   for(let i=0;i<seats.length;i++){const g=seats[i];if((g.userData.talkUntil||0)<now)g.userData.flightGesture='';residents.animate(g,0,now/1000,i*.7,cabin.visible&&root.visible&&(view!==1||walking)?5:100,0)}
   if(residents)moveCrew(st,now,walking,viewer,external,root.visible,role);
  }
  function camera(T,view,pan=0,tilt=0){
   if(view===0)return {eye:new T.Vector3(0,15,-42),look:new T.Vector3(0,4.8,6),fov:57,outside:true};
   if(view===7||view===10){const side=view===7?1:-1;return {eye:new T.Vector3(side*18.3,5.5,-11),look:new T.Vector3(side*6.1,2.8,1.5),fov:58,outside:true}}
   if(view===8){const a=pan*.65+.7;return {eye:new T.Vector3(Math.sin(a)*36,11+tilt*8,Math.cos(a)*40),look:new T.Vector3(0,4.7,1),fov:47,outside:true}}
   if(view===9)return {eye:new T.Vector3(-1.22,4.89-reclineAmount*.08,8.59-reclineAmount*.12),look:new T.Vector3(-1.22+pan*.12,4.60+tilt*.3,9.52),fov:69,outside:false};
   const side=view===2||view===6?-1:1,eye=view===5?new T.Vector3(.68,5.15,16.79):view===6?new T.Vector3(-1.22,4.95-reclineAmount*.10,8.65-reclineAmount*.14):view===4?new T.Vector3(0,5.48,14.83):view===1?new T.Vector3(-.68,5.15,16.79):new T.Vector3(side*1.09,5.13,2.64);
   const dir=view===6?new T.Vector3(-.96,-.12+Math.sin(tilt)*.48,-.14).applyAxisAngle(new T.Vector3(0,1,0),clamp(pan,-1.1,1.1)):view===1||view===4||view===5?new T.Vector3(Math.sin(pan),Math.sin(tilt)*.9-.115,Math.cos(pan)):new T.Vector3(side*.68,-.21+Math.sin(tilt)*.58,-.64).applyAxisAngle(new T.Vector3(0,1,0),clamp(pan,-1.25,1.25));
   return {eye,look:eye.clone().addScaledVector(dir,65),fov:view===4?83:view===1?74:65};
  }
  return {root,deck,cabin,apply,camera,modes,seats,staff,resolveWalk,speak,setExperience,controlHit,get experience(){return {...experience}},get telemetry(){return telemetry},releasePassengers:now=>{if(residents){for(let i=0;i<seats.length;i++)residents.animate(seats[i],0,now/1000,i*.7,100,0);for(const p of staff)residents.animate(p.g,0,now/1000,0,100,0)}}};

 }
 // Blender Institute Archive: Clouds big soft (CC0). One resized RGBA texture per quality tier,
 // shared across all sprite materials and all aircraft instances; no request before entering the sky.
 // Source: https://download.blender.org/archive/textures/clouds/clouds_big_soft/
 const cloudTextureCache=new WeakMap();
 function loadCloudTexture(T,size,ready){
  let tiers=cloudTextureCache.get(T);if(!tiers){tiers=new Map();cloudTextureCache.set(T,tiers)}
  let entry=tiers.get(size);
  if(entry){if(entry.status==='ready')ready(entry.tex);else if(entry.status==='loading')entry.listeners.push(ready);return}
  entry={status:'loading',tex:null,listeners:[ready]};tiers.set(size,entry);
  const fallback=()=>{entry.status='error';entry.listeners.length=0};
  try{
   const loader=new T.TextureLoader();
   loader.load('./assets/airport-textures/blender-clouds-big-soft-'+size+'.webp?v=clouds-cc0-1',tex=>{
    if(entry.status!=='loading')return;
    tex.name='Blender Institute • clouds big soft • '+size;tex.encoding=T.sRGBEncoding;
    if(T.SRGBColorSpace!==undefined)tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
    tex.needsUpdate=true;entry.status='ready';entry.tex=tex;
    for(const listener of entry.listeners.splice(0))listener(tex);
   },undefined,fallback);
  }catch{fallback()}
 }
 function clouds(T,scene,doc){
  const group=new T.Group();group.name='World cloud banks';scene.add(group);group.visible=false;
  let tex=null;
  if(doc){const c=doc.createElement('canvas');c.width=c.height=192;const g=c.getContext('2d');
   const puffs=[[95,96,86],[44,116,42],[145,107,44],[70,64,51],[121,64,50],[104,139,42],[57,83,37]];
   for(const [x,y,r] of puffs){const a=g.createRadialGradient(x,y,r*.17,x,y,r);a.addColorStop(0,'rgba(255,255,255,0.90)');a.addColorStop(.45,'rgba(247,250,255,0.62)');a.addColorStop(1,'rgba(222,236,248,0)');g.fillStyle=a;g.fillRect(x-r,y-r,r*2,r*2)}tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding}
  const sprites=[],locations=[],cell=280,hash=(x,z,k)=>{const n=Math.sin(x*127.1+z*311.7+k*77.17)*43758.5453;return n-Math.floor(n)};
  for(let i=0;i<147;i++){const m=new T.SpriteMaterial({color:0xf3f7ff,map:tex,opacity:.69,transparent:true,depthWrite:false,fog:false});const p=new T.Sprite(m);p.visible=false;group.add(p);sprites.push(p)}
  let gx=Infinity,gz=Infinity,cloudRequested=false,cloudSource='procedural';
  function requestPhotoCloud(){
   if(cloudRequested||!doc||typeof T.TextureLoader!=='function')return;
   cloudRequested=true;const size=window.frontierMobile?512:1024;
   loadCloudTexture(T,size,loaded=>{
    const fallback=tex;tex=loaded;cloudSource='blender-'+size;
    for(const sprite of sprites){sprite.material.map=loaded;sprite.material.needsUpdate=true}
    if(fallback&&fallback!==loaded)fallback.dispose();
   });
  }
  function populate(x,z){
   const a=Math.floor(x/cell),b=Math.floor(z/cell);if(a===gx&&b===gz)return;gx=a;gz=b;locations.length=0;let n=0;
   for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
    const cx=a+i,cz=b+j;const px=(cx+.25+.5*hash(cx,cz,0))*cell,pz=(cz+.2+.6*hash(cx,cz,1))*cell,y=365+hash(cx,cz,2)*355,r=100+hash(cx,cz,3)*92;
    locations.push({x:px,z:pz,y,r});
    for(let k=0;k<3;k++){const o=sprites[n++];o.visible=true;o.position.set(px+(k-1)*r*.58,y+(hash(cx,cz,k+5)-.5)*42,pz+(hash(cx,cz,k+9)-.5)*r*.5);o.scale.set(r*(1.5+hash(cx,cz,k+12)*.52),r*(.54+hash(cx,cz,k+17)*.32),1);o.material.rotation=(hash(cx,cz,k+24)-.5)*.32+(hash(cx,cz,k+28)>.56?Math.PI:0)}
   }
  }
  function density(x,y,z){
   let d=0;for(const p of locations){const horizontal=Math.hypot(x-p.x,z-p.z)/(p.r*1.10),vert=Math.abs(y-p.y)/(p.r*.55);d=Math.max(d,1-sm(.30,1.2,Math.hypot(horizontal,vert)))}
   return d;
  }
  function update(x,y,z,light=.9,cover=.35){
   group.visible=y>110;if(group.visible)requestPhotoCloud();populate(x,z);const c=clamp(light,.17,1);
   for(const s of sprites){s.material.color.setRGB(.94*c,.97*c,c);s.material.opacity=clamp(.55+cover*.22,.45,.78)}
   return density(x,y,z);
  }
  return {group,update,density,locations,get textureSource(){return cloudSource}};
 }
 window.FrontierFlightInterior={create,clouds,modes,isInteriorView};
})();
