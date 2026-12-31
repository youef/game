/* Frontier civilian airport and arcade flight system. Original geometry, not a converted game mod. */
(function(){
 const X=-712,Z=-590,MINZ=-850,MAXZ=-330,Y=4.2,RW=38,END=MAXZ-28;
 const site={x:X,z:Z,minX:-838,maxX:-640,minZ:MINZ,maxZ:MAXZ,y:Y,runwayX:X,runwayWidth:RW,spawnX:X-13,spawnZ:END,planeZ:END};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),lerp=(a,b,t)=>a+(b-a)*t,approach=(a,b,k)=>a+(b-a)*Math.min(1,k);
 const signed=(x,z)=>Math.max(site.minX-x,x-site.maxX,site.minZ-z,z-site.maxZ);
 const contains=(x,z,pad=0)=>signed(x,z)<=pad;
 const runway=(x,z,pad=0)=>Math.abs(x-X)<=RW*.5+pad&&z>=MINZ-pad&&z<=MAXZ+pad;
 function grade(hm,n,cell,half,height=Y){
  const pad=19;
  for(let j=Math.max(0,Math.floor((MINZ+half-pad)/cell));j<=Math.min(n-1,Math.ceil((MAXZ+half+pad)/cell));j++)
  for(let i=Math.max(0,Math.floor((site.minX+half-pad)/cell));i<=Math.min(n-1,Math.ceil((site.maxX+half+pad)/cell));i++){
   const d=Math.max(0,signed(i*cell-half,j*cell-half)),t=clamp(d/pad,0,1),k=j*n+i;
   hm[k]=lerp(height,hm[k],t*t*(3-2*t));
  }
 }
 const groundHeight=Y+.06;
 const buildings=[{x:-809,z:-550,w:29,d:57},{x:-811,z:-625,w:15,d:13}];
 function collide(p,rad){for(const b of buildings){const dx=p.x-b.x,dz=p.z-b.z,ax=b.w/2+rad-Math.abs(dx),az=b.d/2+rad-Math.abs(dz);if(ax>0&&az>0){if(ax<az)p.x+=dx<0?-ax:ax;else p.z+=dz<0?-az:az}}}
 const fresh=()=>({x:X,z:END,y:groundHeight,heading:Math.PI,pitch:0,bank:0,speed:0,throttle:0,vs:0,grounded:true,gear:true,landing:false,stage:0,brake:false});
 function step(s,dt,input,ground){
  dt=clamp(dt,0,.08);if(!dt)return s;let steer=clamp(input.turn||0,-1,1),pitch=clamp(input.pitch||0,-1,1);
  if(input.power)s.throttle=clamp(s.throttle+input.power*dt*.56,0,1);
  let auto=s.landing&&!s.grounded;
  if(auto){
   // Capture a south-side approach point, then track the northbound centreline.
   const tz=MAXZ+245;
   if(s.stage===0){
    const dx=X-s.x,dz=tz-s.z;
    steer=clamp(wrap(Math.atan2(dx,dz)-s.heading)*1.6,-1,1);
    pitch=clamp((Math.max(62,ground(s.x,s.z)+30)-s.y)*.10,-.75,.8);
    s.throttle=.38;
    if(Math.hypot(dx,dz)<42)s.stage=1;
   }else{
    const desired=wrap(Math.PI+clamp((s.x-X)*.021,-.65,.65));
    steer=clamp(wrap(desired-s.heading)*2,-1,1);
    const lined=Math.abs(s.x-X)<12&&Math.abs(wrap(s.heading-Math.PI))<.23;
    const h=groundHeight+clamp((s.z-(MAXZ-112))*.145,0,62);
    pitch=lined?clamp((h-s.y)*.19-.34,-.9,.65):clamp((Math.max(40,h)-s.y)*.10,-.45,.65);
    s.throttle=.18;
    if(s.z<MINZ+90&&!s.grounded){s.stage=0;pitch=.8;s.throttle=.6}
   }
   s.gear=true;
  }
  const east=Math.max(1190,(Number(window.PrehistoricIsland?.MAXX)||1280)-90);
  if(!s.grounded&&!auto&&(s.x < -1080||s.x>east-110||Math.abs(s.z)>1080)){
   const req=Math.atan2((east-1190)*.45-s.x,-s.z);
   steer=clamp(wrap(req-s.heading)*1.8,-1,1);pitch=Math.max(pitch,.15);
  }
  const onRunway=runway(s.x,s.z,2);
  const max=s.grounded?onRunway?56:14:68;
  const target=s.brake?0:(s.grounded?max*s.throttle:26+42*s.throttle);
  const gain=s.grounded?(s.brake?13:6.8):(s.brake?8:4.7);
  s.speed+=clamp(target-s.speed,-gain*dt,gain*dt);s.speed=Math.max(0,s.speed);
  s.heading=wrap(s.heading+steer*(s.grounded?.69:1.04)*dt*clamp(s.speed/9,0,1));
  s.bank=approach(s.bank,s.grounded?0:-steer*.38,dt*4.5);
  s.pitch=approach(s.pitch,s.grounded?0:pitch*.18,dt*3.8);
  if(s.grounded&&onRunway&&s.speed>=31&&pitch>.25&&!s.brake){
   s.grounded=false;s.vs=3.5;s.pitch=.10;
  }
  if(!s.grounded){
   const terrain=Math.max(0,ground(s.x,s.z)),floor=terrain+5;
   const stall=s.speed<29?-4:0;
   s.vs=approach(s.vs,pitch*12+stall,dt*1.65);
   if(s.y>146&&s.vs>0)s.vs=0;
   if(s.y<floor&&!(s.gear&&runway(s.x,s.z,0)&&s.speed<43))s.vs=Math.max(3.8,s.vs);
   s.y=Math.min(148,s.y+s.vs*dt);
  }
  let nx=s.x+Math.sin(s.heading)*s.speed*dt,nz=s.z+Math.cos(s.heading)*s.speed*dt;
  // Keep ground taxi within the airport perimeter and avoid driving into buildings.
  if(s.grounded&&(!contains(nx,nz,-4)||buildings.some(b=>Math.abs(nx-b.x)<b.w/2+9&&Math.abs(nz-b.z)<b.d/2+12))){s.speed=0;s.throttle=0;nx=s.x;nz=s.z}
  if(!s.grounded){nx=clamp(nx,-1190,east);nz=clamp(nz,-1190,1190)}
  s.x=nx;s.z=nz;
  if(s.grounded){s.y=groundHeight;s.pitch=0;s.vs=0;if(s.landing){s.throttle=0;s.brake=true;if(s.speed<.2){s.landing=false;s.brake=false}}}
  else {
   const floor=Math.max(0,ground(s.x,s.z))+5;
   if(s.gear&&runway(s.x,s.z,-1)&&s.y<=groundHeight+.55&&s.vs<=0&&s.speed<43){
    s.y=groundHeight;s.grounded=true;s.pitch=0;s.bank=0;s.vs=0;s.throttle=0;s.brake=true;s.landing=true;
   }else if(s.y<floor&&!(runway(s.x,s.z)&&s.gear&&s.speed<43)){s.y=floor;s.vs=Math.max(2,s.vs)}
  }
  return s;
 }
 function geometry(T,paint,doc){
  const g=new T.Group(),m=(c,rough=.55,metal=0)=>new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});
  const white=m(0xf4f6f9,.27,.24),navy=m(0x091d42,.32,.25),wing=m(0xb7c0cb,.39,.48),dark=m(0x172432,.42,.17),black=m(0x191b20,.8),metal=m(0x797f86,.35,.8),glass=m(0x13283d,.17,.34),gold=m(0xd9b54c,.36,.34);
  const mesh=(geo,mat,x=0,y=0,z=0,parent=g)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
  const box=(a,b,c,mt,x,y,z,p=g)=>mesh(new T.BoxGeometry(a,b,c),mt,x,y,z,p);
  const lathe=(profile,mat,x,y,z,parent=g)=>{const o=mesh(new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),48),mat,x,y,z,parent);o.rotation.x=Math.PI/2;return o};
  // A321neo proportions: 44.5m fuselage, 35.8m span. Forward is local +Z.
  lathe([[.08,-22.2],[.55,-21.3],[1.1,-19.8],[1.65,-17.5],[1.96,-14.4],[2.02,-12],[2.02,14.7],[1.96,17.1],[1.7,19.1],[1.25,20.8],[.65,21.9],[.02,22.35]],white,0,4.2,0);
  // Belly fairing and tail cone, with sculpted airfoil meshes.
  const fair=mesh(new T.SphereGeometry(1,24,14),white,0,2.92,-1);fair.scale.set(2.28,1.1,8.2);
  function foil(points,mt,thick=.18,parent=g){
   const shape=new T.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
   const o=mesh(new T.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:true,bevelThickness:.06,bevelSize:.13,bevelSegments:1,steps:1}),mt,0,0,0,parent);
   o.rotation.x=-Math.PI/2;return o;
  }
  for(const side of [-1,1]){
   const wingGroup=new T.Group();wingGroup.position.y=2.8;wingGroup.rotation.z=side*.035;g.add(wingGroup);
   foil([[side*1.6,5],[side*17.6,-7.8],[side*17.6,-9.3],[side*5,-5.4],[side*1.6,-6.4]],wing,.26,wingGroup);
   foil([[side*3,-4.7],[side*12.3,-8],[side*12,-8.65],[side*3,-6]],navy,.035,wingGroup);
   const tip=box(.16,1.45,1.5,navy,side*17.7,3.55,-8.5);tip.rotation.z=side*.23;
   const stab=foil([[side*.65,-16.2],[side*6.5,-19.2],[side*6.5,-20.4],[side*.65,-20.7]],wing,.14);stab.position.y=4.7;
   // Engine pylons, separate nacelle ring, spinner, and fan disk.
   box(.48,1.18,2.9,wing,side*5.1,2.6,1.6);
   lathe([[1.27,-2.25],[1.40,-1.65],[1.45,1.45],[1.34,2.1],[1.15,2.18],[1.08,1.88],[1.09,-1.55],[1.05,-2.25],[1.27,-2.25]],white,side*5.1,1.88,1.6);
   const inner=mesh(new T.CircleGeometry(1.10,32),dark,side*5.1,1.88,3.35);inner.material=dark;
   const fan=mesh(new T.CircleGeometry(.96,36),metal,side*5.1,1.88,3.39);
   const rotor=new T.Group();rotor.position.set(side*5.1,1.88,3.43);g.add(rotor);
   for(let i=0;i<15;i++){const a=i*Math.PI*2/15,o=box(.12,.73,.022,dark,Math.sin(a)*.50,Math.cos(a)*.50,0,rotor);o.rotation.z=-a+.2}
   mesh(new T.SphereGeometry(.22,16,10),navy,side*5.1,1.88,3.46).scale.z=.8;
   const nav=mesh(new T.SphereGeometry(.13,12,8),new T.MeshStandardMaterial({color:side<0?0xe53535:0x31cf62,emissive:side<0?0xb52424:0x23a34c,emissiveIntensity:1.4}),side*17.7,3.8,-8.2);nav.castShadow=false;
  }
  // Tall swept vertical stabilizer in Lufthansa navy.
  const tail=new T.Shape();tail.moveTo(-16.6,4.9);tail.lineTo(-19.8,12.45);tail.lineTo(-22,12.45);tail.lineTo(-21.1,5.1);tail.closePath();
  const fin=mesh(new T.ExtrudeGeometry(tail,{depth:.3,bevelEnabled:true,bevelSize:.08,bevelThickness:.06,bevelSegments:1}),navy,.15,0,0);fin.rotation.y=-Math.PI/2;
  // Window rows are placed on the cylindrical body; count and exit spacing match the long cabin silhouette.
  const windows=new T.InstancedMesh(new T.BoxGeometry(.045,.24,.30),glass,88),matrix=new T.Matrix4();let wi=0;
  for(const side of [-1,1])for(let i=0;i<44;i++){const z=-14.6+i*.69;if(Math.abs(z+9.1)<.4||Math.abs(z-9.2)<.4)continue;matrix.makeTranslation(side*1.97,4.68,z);windows.setMatrixAt(wi++,matrix)}
  windows.count=wi;windows.instanceMatrix.needsUpdate=true;windows.frustumCulled=false;g.add(windows);
  for(const side of [-1,1]){
   for(const z of [-15,-8.8,8.8,15.3]){const door=box(.055,1.27,.71,wing,side*1.91,4.24,z);box(.06,1.17,.61,white,side*1.949,4.24,z);box(.07,.19,.26,glass,side*1.99,4.6,z)}
   function cockpitPane(points){
    const vertices=[];for(const [z,y] of points){const radius=z<19.1?1.96+(z-17.1)*(1.7-1.96)/2:1.7+(z-19.1)*(1.25-1.7)/1.7;
     vertices.push(side*(Math.sqrt(Math.max(.04,radius*radius-(y-4.2)**2))+.025),y,z)}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();glass.side=T.DoubleSide;mesh(geo,glass);
   }
   cockpitPane([[17.55,4.72],[18.5,4.76],[18.48,5.28],[17.65,5.24]]);
   cockpitPane([[18.58,4.76],[19.35,4.72],[19.28,5.19],[18.57,5.28]]);
   cockpitPane([[19.43,4.72],[20.1,4.61],[19.99,5.02],[19.37,5.18]]);

  }
  const gear=new T.Group();g.add(gear);
  for(const [x,z] of [[0,15.8],[-2.45,-2.4],[2.45,-2.4]]){
   box(.18,1.49,.18,metal,x,1.12,z,gear);
   for(const a of [-.24,.24]){const wheel=mesh(new T.CylinderGeometry(.48,.48,.29,18),black,x+a,.49,z,gear);wheel.rotation.z=Math.PI/2;const hub=mesh(new T.CylinderGeometry(.24,.24,.31,12),metal,x+a,.49,z,gear);hub.rotation.z=Math.PI/2}
  }
  if(doc){
   const decal=(w,h,draw,x,y,z,side)=>{
    const c=doc.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
    const material=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3});
    if(Math.abs(x)>1){
     const positions=[],uv=[],indices=[],cols=36,rows=8;
     for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const yy=y+(j/rows-.5)*h/100,zz=z-(i/cols-.5)*w/100*side;
      const radius=Math.max(.01,Math.sqrt(2.025**2-(yy-4.2)**2));
      positions.push(side*radius,yy,zz);uv.push(i/cols,j/rows);
      if(i<cols&&j<rows){const a=j*(cols+1)+i,b=a+cols+1;indices.push(a,a+1,b,b,a+1,b+1)}
     }
     const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
     return mesh(geo,material);
    }
    const o=mesh(new T.PlaneGeometry(w/100,h/100),material,x,y,z);o.rotation.y=side*Math.PI/2;return o;
   };
   for(const side of [-1,1]){
    decal(1050,126,(ctx,w,h)=>{ctx.font='800 80px Arial';ctx.fillStyle='#091d42';ctx.textBaseline='middle';ctx.fillText('Lufthansa',4,52);ctx.fillStyle='#af8a22';ctx.font='bold 35px Arial';ctx.fillText('100 YEARS  •  1926 – 2026',6,106);},side*2.035,5.03,8.4,side);
    decal(1190,128,(ctx)=>{ctx.fillStyle='#0b214b';ctx.font='700 34px Arial';ctx.fillText('MADE BY MANY. REMEMBERED BY ALL.',12,40);for(let i=0;i<7;i++){const x=15+i*164;ctx.strokeStyle='#caa84c';ctx.lineWidth=4;ctx.strokeRect(x,53,144,65);ctx.fillStyle=['#254a76','#bc984e','#6a92b2'][i%3];ctx.beginPath();ctx.arc(x+34,85,14,0,7);ctx.fill();ctx.fillRect(x+56,80,65,9);ctx.fillRect(x+56,97,43,6)}},side*2.04,4.19,-5.7,side);
    decal(250,150,(ctx)=>{ctx.font='bold 97px Arial';ctx.fillStyle='#fff';ctx.fillText('100',8,95);ctx.font='bold 29px Arial';ctx.fillText('1926 / 2026',7,137)},side*.28,9.65,-20.0,side);
   }
  }
  gear.name='landing-gear';g.userData.worldModelId='a321neo';return g;
 }
 function build(T,scene,doc){
  const root=new T.Group();root.name='Frontier International Airport';scene.add(root);
  const m=(c,rough=1,extra={})=>new T.MeshStandardMaterial({color:c,roughness:rough,...extra});
  const asphalt=m(0x303941,.86),concrete=m(0xa1a7a9,.91),shoulder=m(0x747d7c),white=m(0xf5f6ef),yellow=m(0xe7b84e),roof=m(0xd8dfe1,.42),glass=m(0x597a8d,.18,{metalness:.45}),pillar=m(0xc1c9cf),dark=m(0x223a4c),warm=m(0xf7d299,.42,{emissive:0xffb956,emissiveIntensity:.45});
  const mesh=(geo,mat,x,y,z)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;root.add(o);return o};
  const box=(w,h,d,mat,x,y,z)=>mesh(new T.BoxGeometry(w,h,d),mat,x,y,z);
  const pad=(x,z,w,d,mat,y=groundHeight)=>box(w,.08,d,mat,x,y-.04,z);
  pad(X,Z,RW+9,MAXZ-MINZ+8,shoulder,groundHeight-.02);pad(X,Z,RW,MAXZ-MINZ,asphalt,groundHeight+.024);
  pad(-783,-550,72,122,concrete,groundHeight+.004);pad(-753,-590,47,480,asphalt,groundHeight+.012);pad(-747,END,68,17,asphalt,groundHeight+.018);
  pad(-827,-510,22,20,asphalt,groundHeight+.01);pad(-805,-510,28,22,concrete,groundHeight+.014);
  // Painted centerline, edge stripes, threshold bars, distance markers, and taxi guidance.
  for(let z=MINZ+43;z<MAXZ-34;z+=22)pad(X,z,.48,11,white,groundHeight+.045);
  for(const a of [-1,1])pad(X+a*(RW/2-1),Z,.43,MAXZ-MINZ-5,white,groundHeight+.045);
  for(const e of [MINZ+9,MAXZ-9])for(let i=-3;i<=3;i++)if(i!==0)pad(X+i*3.5,e,1.8,10,white,groundHeight+.046);
  for(const z of [MINZ+61,MAXZ-61])for(const a of [-1,1])pad(X+a*7,z,2.8,15,white,groundHeight+.05);
  pad(-753,-590,.28,472,yellow,groundHeight+.05);pad(-747,END,66,.28,yellow,groundHeight+.05);
  // Taxi perimeter and parking stands.
  for(let k=0;k<3;k++){const z=-590+k*37;pad(-783,z,57,.25,yellow,groundHeight+.05);pad(-785,z-9,.22,18,yellow,groundHeight+.05)}
  const lights=new T.InstancedMesh(new T.CylinderGeometry(.15,.19,.2,8),m(0xe7f6ff,.5,{emissive:0xbadfff,emissiveIntensity:1.6}),72),mat=new T.Matrix4();let j=0;
  for(const x of [X-RW/2-1.5,X+RW/2+1.5])for(let z=MINZ+10;z<MAXZ;z+=15){mat.makeTranslation(x,groundHeight+.11,z);lights.setMatrixAt(j++,mat)}lights.count=j;lights.frustumCulled=false;root.add(lights);
  const taxiLights=new T.InstancedMesh(new T.CylinderGeometry(.105,.15,.16,8),m(0x448dff,.4,{emissive:0x245dff,emissiveIntensity:1.2}),70);j=0;
  for(const x of [-776,-732])for(let z=MINZ+20;z<MAXZ-12;z+=17){mat.makeTranslation(x,groundHeight+.09,z);taxiLights.setMatrixAt(j++,mat)}taxiLights.count=j;taxiLights.frustumCulled=false;root.add(taxiLights);
  // Terminal, glazing divisions, weather canopy, service pier and control tower.
  box(29,8.5,57,roof,-809,Y+4.25,-550);
  box(.38,6.5,55,glass,-794.35,Y+4.6,-550);box(28.7,.7,60,dark,-809,Y+8.6,-550);
  box(8,.55,60,roof,-793,Y+6.7,-550);
  for(let k=0;k<12;k++)box(.35,7,.35,pillar,-794.1,Y+3.5,-577+k*5);
  for(let k=0;k<3;k++){const z=-573+k*22;box(13,3,4,glass,-786,Y+3.6,z);box(13.2,.3,4.4,roof,-786,Y+5.3,z);box(.6,3.4,.6,pillar,-780,Y+1.7,z)}
  box(11,13,10,pillar,-811,Y+6.5,-625);box(15,4.5,13,dark,-811,Y+15.0,-625);box(14.3,3.1,12.4,glass,-811,Y+15.2,-625);box(16,.65,14,roof,-811,Y+17.7,-625);box(.2,4,.2,metalLike(),-811,Y+20,-625);
  function metalLike(){return m(0x87929f,.4,{metalness:.65})}
  const red=m(0xc63838,.45,{emissive:0xd91228,emissiveIntensity:1.9});mesh(new T.SphereGeometry(.36,12,8),red,-811,Y+22,-625);
  for(const z of [-583,-517,-616])for(const x of [-785,-825]){box(.24,8,.24,pillar,x,Y+4,z);box(2.4,.25,.65,warm,x,Y+8,z)}
  if(doc){
   function sign(text,x,y,z,w,h,rot=0,back='#122b48',color='#f7e9b8'){
    const c=doc.createElement('canvas');c.width=1024;c.height=192;const ct=c.getContext('2d');ct.fillStyle=back;ct.fillRect(0,0,c.width,c.height);ct.fillStyle=color;ct.textAlign='center';ct.textBaseline='middle';ct.font='bold 74px Arial';ct.fillText(text,512,96);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}),x,y,z);o.rotation.y=rot;return o;
   }
   sign('مطار مغامرة البر الدولي  •  FRONTIER INTL',-794,Y+7.7,-550,47,2.2,Math.PI/2);
   for(const [num,z,rot] of [['36',MAXZ-29,0],['18',MINZ+29,Math.PI]]){const s=sign(num,X,groundHeight+.072,z,8,4,0,'#303941','#fff');s.rotation.set(-Math.PI/2,0,rot)}
  }
  return root;
 }
 function create(c){
  const {T,scene,S,player,cam,ground,clear,msg,ready}=c,doc=document;
  const airport=build(T,scene,doc),plane=geometry(T,true,doc);scene.add(plane);
  let st=fresh(),active=false,view=0,lastPhase='',key=Object.create(null),held=Object.create(null);
  const gear=plane.getObjectByName('landing-gear');
  function pose(){plane.position.set(st.x,st.y,st.z);plane.rotation.order='YXZ';plane.rotation.set(-st.pitch,st.heading,st.bank);gear.visible=st.gear||st.grounded}
  pose();
  const board=doc.createElement('button');board.type='button';board.id='airportBoard';board.className='airport-board';board.hidden=true;board.title='ركوب الطائرة';board.setAttribute('aria-label',board.title);board.innerHTML=c.icon('plane')||c.icon('door-enter');doc.body.append(board);
  const panel=doc.createElement('section');panel.id='flightHUD';panel.hidden=true;panel.setAttribute('aria-label','Flight instruments');
  panel.innerHTML='<div class="flight-instruments"><div class="flight-title"><span>A321neo</span><strong id="flightPhase"></strong></div><div class="flight-values"><div><span>SPD</span><b id="flightSpeed">0</b><small>km/h</small></div><div><span>ALT</span><b id="flightAlt">0</b><small>m</small></div><div><span>THR</span><b id="flightThrottle">0%</b></div><div><span>HDG</span><b id="flightHeading">000°</b></div></div><div class="flight-tape"><i id="flightPower"></i></div></div><div class="flight-left"></div><div class="flight-right"></div><div class="flight-top"></div>';
  doc.body.append(panel);
  const el=id=>doc.getElementById(id);
  function button(group,action,icon,label,hold=false,fn=null){
   const b=doc.createElement('button');b.type='button';b.dataset.flight=action;b.title=label;b.setAttribute('aria-label',label);b.innerHTML=c.icon(icon)||c.icon('arrow-up');panel.querySelector(group).append(b);
   if(hold){b.onpointerdown=e=>{e.preventDefault();e.stopPropagation();held[action]=true;b.setPointerCapture?.(e.pointerId)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{held[action]=false}}
   else b.onclick=fn;
   b.addEventListener('pointerdown',e=>e.stopPropagation());return b;
  }
  button('.flight-left','left','arrow-left','يسار · A',true);button('.flight-left','right','arrow-right','يمين · D',true);
  button('.flight-right','up','arrow-up','رفع المقدمة · W',true);button('.flight-right','down','arrow-down','خفض المقدمة · S',true);
  button('.flight-right','plus','plus','زيادة الدفع · E',true);button('.flight-right','minus','minus','تقليل الدفع · Q',true);
  button('.flight-left','brake','hand-stop','فرامل · Space',true);
  const gearBtn=button('.flight-top','gear','circle-dashed','عجلات الهبوط · G',false,()=>{if(!st.grounded)st.gear=!st.gear});
  const landBtn=button('.flight-top','land','plane-arrival','الهبوط المساعد · L',false,()=>{if(!st.grounded){st.landing=!st.landing;st.stage=0;msg(st.landing?'تفعيل العودة للمدرج':'إلغاء الهبوط المساعد')}});
  button('.flight-top','camera','camera','تبديل الكاميرا · C',false,()=>view=(view+1)%2);
  const exitBtn=button('.flight-top','exit','door-exit','النزول بعد التوقف · F',false,()=>leave());
  function boardable(){return !active&&st.grounded&&st.speed<.5&&ready()&&Math.hypot(S.x-st.x,S.z-st.z)<24}
  function enter(){if(!boardable())return;active=true;view=0;clear();key={};held={};st.brake=false;player.visible=false;S.grounded=st.grounded;S.vy=0;doc.body.classList.add('flight-active');panel.hidden=false;board.hidden=true;msg('A321neo · زد الدفع ثم ارفع المقدمة للإقلاع') }
  function leave(force=false){if(!active)return;if(!force&&(!st.grounded||st.speed>1)){msg('أوقف الطائرة على الأرض أولاً');return}active=false;panel.hidden=true;doc.body.classList.remove('flight-active');key={};held={};clear();st.brake=false;st.throttle=0;st.speed=0;S.x=st.x-11;S.z=st.z;S.y=ground(S.x,S.z);S.vy=0;S.grounded=true;S.dist=5.2;S.pitch=.32;S.fa=st.heading;S.yaw=wrap(st.heading+Math.PI);player.position.set(S.x,S.y,S.z);player.visible=true;msg('تم النزول من الطائرة')}
  board.onclick=enter;
  const controlCodes=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','KeyQ','Space','KeyG','KeyL','KeyC','KeyF','Escape']);
  window.addEventListener('keydown',e=>{if(!active){if(e.code==='KeyF'&&boardable()){e.preventDefault();e.stopImmediatePropagation();enter()}return}
   if(!controlCodes.has(e.code))return;e.preventDefault();e.stopImmediatePropagation();key[e.code]=true;
   if(e.repeat)return;if(e.code==='KeyG')gearBtn.click();if(e.code==='KeyL')landBtn.click();if(e.code==='KeyC')view=(view+1)%2;if(e.code==='KeyF'||e.code==='Escape')leave();
  },true);
  window.addEventListener('keyup',e=>{if(active&&controlCodes.has(e.code)){key[e.code]=false;e.preventDefault();e.stopImmediatePropagation()}},true);
  window.addEventListener('blur',()=>{key={};held={}});doc.addEventListener('visibilitychange',()=>{if(doc.hidden){key={};held={}}});
  const down=(...k)=>k.some(x=>key[x]||held[x])?1:0;
  function update(dt){
   board.hidden=!boardable();airport.visible=active||Math.hypot(S.x-X,S.z-Z)<900;plane.visible=active||Math.hypot(S.x-st.x,S.z-st.z)<850;
   if(!active)return false;
   if(S.dead||!window.frontierPlaying){st=fresh();pose();leave(true);return false}
   const input={turn:down('right','KeyD','ArrowRight')-down('left','KeyA','ArrowLeft'),pitch:down('up','KeyW','ArrowUp')-down('down','KeyS','ArrowDown'),power:down('plus','KeyE')-down('minus','KeyQ')};
   if(!st.landing||!st.grounded)st.brake=!!down('brake','Space');
   if(!S.paused)step(st,dt,input,ground);
   pose();S.x=st.x;S.z=st.z;S.y=st.y+4.2;S.fa=st.heading;S.yaw=wrap(st.heading+Math.PI);S.vy=0;S.grounded=st.grounded;player.position.set(S.x,S.y,S.z);player.visible=false;
   const phase=st.grounded?(st.speed<1?'PARK':st.speed>=30?'ROTATE':'TAXI'):(st.landing?'APPROACH':'FLIGHT');
   if(lastPhase!==phase){lastPhase=phase;el('flightPhase').textContent=phase}
   el('flightSpeed').textContent=Math.round(st.speed*3.6);el('flightAlt').textContent=Math.max(0,Math.round(st.y-groundHeight));el('flightThrottle').textContent=Math.round(st.throttle*100)+'%';el('flightHeading').textContent=String(Math.round((st.heading*180/Math.PI+360)%360)).padStart(3,'0')+'°';el('flightPower').style.width=(st.throttle*100)+'%';
   gearBtn.classList.toggle('on',st.gear);landBtn.classList.toggle('on',st.landing);landBtn.disabled=st.grounded;exitBtn.disabled=!st.grounded||st.speed>1;
   return true;
  }
  function camera(dt){
   if(!active)return false;const v=new T.Vector3(0,view?5.25:15,view?18.5:-42).applyQuaternion(plane.quaternion).add(plane.position);cam.position.lerp(v,Math.min(1,dt*8));
   const target=new T.Vector3(0,view?5:4.8,view?70:6).applyQuaternion(plane.quaternion).add(plane.position);cam.lookAt(target);player.visible=false;return true;
  }
  return {airport,plane,update,camera,enter,leave,get active(){return active},get state(){return st}};
 }
 window.FrontierAirport={site,grade,contains,runway,signed,collide,fresh,step,geometry,build,create,groundHeight};
})();
