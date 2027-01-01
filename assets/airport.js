/* Frontier civilian airport and arcade flight system. Original geometry, not a converted game mod. */
(function(){
 const X=-712,Z=-590,MINZ=-850,MAXZ=-330,Y=4.2,RW=38,END=MAXZ-28,MAX_ALT=1200;
 const Terminal=window.FrontierTerminal, Interior=window.FrontierFlightInterior,Hub=window.FrontierAirportServiceHub;
 const site={x:X,z:Z,minX:-838,maxX:-640,minZ:MINZ,maxZ:MAXZ,y:Y,runwayX:X,runwayWidth:RW,spawnX:Terminal?.gate.entryX??X-13,spawnZ:Terminal?.gate.entryZ??END,planeZ:END};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),lerp=(a,b,t)=>a+(b-a)*t,approach=(a,b,k)=>a+(b-a)*Math.min(1,k);
 const regional={id:'regional',name:'مطار الواحة الإقليمي',x:800,z:-590,minX:765,maxX:927,minZ:-832,maxZ:-346,runwayX:800,runwayWidth:32,runwayMin:-820,runwayMax:-360,standX:842,standZ:-490,spawnX:902,spawnZ:-490,y:Y+.06};
 const home={id:'home',name:'مطار عرعر الدولي',x:X,z:Z,runwayX:X,runwayWidth:RW,runwayMin:MINZ,runwayMax:MAXZ};
 const rectSigned=(b,x,z)=>Math.max(b.minX-x,x-b.maxX,b.minZ-z,z-b.maxZ);
 const signed=(x,z)=>Math.min(rectSigned(site,x,z),rectSigned(regional,x,z));
 const atRegional=(x,z,pad=0)=>rectSigned(regional,x,z)<=pad;
 const DESTINATIONS=[home,regional];
 const destination=id=>id==='regional'?regional:home;
 const contains=(x,z,pad=0)=>signed(x,z)<=pad;
 const runway=(x,z,pad=0)=>DESTINATIONS.some(d=>Math.abs(x-d.runwayX)<=d.runwayWidth*.5+pad&&z>=d.runwayMin-pad&&z<=d.runwayMax+pad);
 function grade(hm,n,cell,half,height=Y){
  const pad=19;
  for(const b of [site,regional])
  for(let j=Math.max(0,Math.floor((b.minZ+half-pad)/cell));j<=Math.min(n-1,Math.ceil((b.maxZ+half+pad)/cell));j++)
  for(let i=Math.max(0,Math.floor((b.minX+half-pad)/cell));i<=Math.min(n-1,Math.ceil((b.maxX+half+pad)/cell));i++){
   const d=Math.max(0,rectSigned(b,i*cell-half,j*cell-half)),t=clamp(d/pad,0,1),k=j*n+i;
   hm[k]=lerp(height,hm[k],t*t*(3-2*t));
  }
 }
 const groundHeight=Y+.06;
 const buildings=[{x:-809,z:-550,w:29,d:57},{x:-811,z:-625,w:15,d:13}];
 function surface(x,z,y){return atRegional(x,z)?groundHeight:Terminal?.surface(x,z,y)??groundHeight}
 function onBridge(x,z,y){return !!Terminal?.onBridge(x,z,y)}
 function protectFence(p,r,from){return !!Terminal?.protectFence(p,r,from)}
 const regionalShelters=[{x:875,z:-490,w:14.5,d:22,base:Y+.06,h:9.04,weatherHalfExtents:true},{x:858.5,z:-435,w:3.2,d:3.2,base:Y+.06,h:12.74,weatherHalfExtents:true}];
 function sheltered(x,y,z){return !!Terminal?.sheltered(x,y,z)||!!Hub?.sheltered(x,y,z)||regionalShelters.some(b=>Math.abs(x-b.x)<=b.w&&Math.abs(z-b.z)<=b.d&&y<b.base+b.h-.22)}
 function weatherShelters(){return [...(Terminal?.weatherShelters()||[]),...regionalShelters,...(Hub?.weatherShelters()||[])]}
 function protectBridge(p,r,from){return !!Terminal?.protect(p,r,from)}
 function cameraClip(tx,tz,ex,ez,y){return Terminal?.cameraClip(tx,tz,ex,ez,y)??1}
 const regionalWalls=[[862,-501.9,.45,18.2],[862,-478.1,.45,18.2],[888,-501.9,.45,18.2],[888,-478.1,.45,18.2],[875,-511,26,.45],[875,-469,26,.45],[875,-506,8.5,1.4],[858.5,-435,5.8,5.8],[908,-466,2.8,5.9],[899,-471,1.1,.55],[894.5,-504,3.2,1.2],[894.5,-476,3.2,1.2],[876,-477,4.9,2.15]];
 function collideBase(p,rad,from){if(atRegional(p.x,p.z,rad+2)){let hit=!!Terminal?.protectFence(p,rad,from);for(const [x,z,w,d] of regionalWalls){const dx=p.x-x,dz=p.z-z,ax=w/2+rad-Math.abs(dx),az=d/2+rad-Math.abs(dz);if(ax>0&&az>0){if(ax<az)p.x+=dx<0?-ax:ax;else p.z+=dz<0?-az:az;hit=true}}return hit}if(Terminal)return Terminal.collide(p,rad,from);for(const b of buildings){const dx=p.x-b.x,dz=p.z-b.z,ax=b.w/2+rad-Math.abs(dx),az=b.d/2+rad-Math.abs(dz);if(ax>0&&az>0){if(ax<az)p.x+=dx<0?-ax:ax;else p.z+=dz<0?-az:az}}}
 function collide(p,rad,from){const base=collideBase(p,rad,from),hub=Hub?.collide(p,rad,from);return !!base||!!hub}
 const fresh=()=>({x:X,z:END,y:groundHeight,heading:Math.PI,pitch:0,bank:0,speed:0,throttle:0,vs:0,grounded:true,gear:true,landing:false,stage:0,brake:false,doorProgress:0});
 const gateFresh=()=>Terminal?{...fresh(),x:Terminal.gate.x,z:Terminal.gate.z,heading:0,atGate:true,taxi:false,taxiDistance:0,doorProgress:1}:fresh();
 function apronMove(s,dt,depart){
  if(!s.regionalPath){
   const connector=[-750,-580,-390].reduce((a,b)=>Math.abs(b-s.z)<Math.abs(a-s.z)?b:a);s.regionalPath=depart?[[842,-390],[800,-390]]:[[800,connector],[842,connector],[842,regional.standZ]];
   s.regionalIndex=0;
  }
  const p=s.regionalPath[s.regionalIndex],dx=p[0]-s.x,dz=p[1]-s.z,d=Math.hypot(dx,dz),pace=Math.min(d,dt*12);
  if(d>.02){s.heading=Math.atan2(dx,dz);s.x+=dx/d*pace;s.z+=dz/d*pace;s.speed=pace/dt;s.throttle=.22}else if(++s.regionalIndex>=s.regionalPath.length){s.regionalPath=null;s.regionalIndex=0;s.speed=0;s.throttle=0;s.heading=depart?Math.PI:0;s.taxi=false;s.atRegional=!depart;s.parkingRegional=false;s.doorProgress=depart?0:1;s.landing=false;s.brake=false}
  s.y=groundHeight;s.vs=0;s.pitch=s.bank=0;s.grounded=true;return s;
 }
 function homePark(s,dt){
  if(!s.homePath){s.homePath=[[-752,s.z],[-752,-588],[-755.8,-588]];s.homeIndex=0}
  const p=s.homePath[s.homeIndex],dx=p[0]-s.x,dz=p[1]-s.z,d=Math.hypot(dx,dz),pace=Math.min(d,dt*12);
  if(d>.02){s.heading=Math.atan2(dx,dz);s.x+=dx/d*pace;s.z+=dz/d*pace;s.speed=pace/dt;s.throttle=.22}
  else if(++s.homeIndex>=s.homePath.length){s.homePath=null;s.homeIndex=0;s.speed=0;s.throttle=0;s.heading=0;s.taxi=false;s.atGate=true;s.taxiDistance=0;s.parkingHome=false;s.doorProgress=1;s.landing=false;s.brake=false}
  s.y=groundHeight;s.vs=0;s.pitch=s.bank=0;s.grounded=true;return s;
 }
 function step(s,dt,input,ground){
  dt=clamp(dt,0,.08);if(!dt)return s;
  if(s.parkingHome)return homePark(s,dt);
  if(s.parkingRegional)return apronMove(s,dt,false);
  if(s.atRegional&&(s.taxi||input.power>0)){s.taxi=true;s.doorProgress=Math.max(0,(s.doorProgress??1)-dt/.95);if(s.doorProgress>1e-5){s.speed=0;s.throttle=0;return s}s.doorProgress=0;return apronMove(s,dt,true)}
  if(s.atRegional){s.speed=0;return s}
  // The game aircraft cannot start moving until the boarding aperture has fully closed.
  if(s.atGate&&(s.taxi||input.power>0)){s.taxi=true;s.doorProgress=Math.max(0,(s.doorProgress??1)-dt/.95);if(s.doorProgress>1e-5){s.speed=0;s.throttle=0;s.vs=0;return s}s.doorProgress=0}
  else if(!s.atGate)s.doorProgress=0;
  if(Terminal?.taxi(s,dt,input))return s;let steer=clamp(input.turn||0,-1,1),pitch=clamp(input.pitch||0,-1,1);
  if(input.power)s.throttle=clamp(s.throttle+input.power*dt*.56,0,1);
  let auto=s.landing&&!s.grounded;const arrival=destination(s.destination);
  if(auto){
   // Capture a south-side approach point, then track the northbound centreline.
   const tz=arrival.runwayMax+245;
   if(s.stage===0){
    const dx=arrival.x-s.x,dz=tz-s.z;
    steer=clamp(wrap(Math.atan2(dx,dz)-s.heading)*1.6,-1,1);
    pitch=clamp((Math.max(62,ground(s.x,s.z)+30)-s.y)*.10,-.75,.8);
    s.throttle=.38;
    if(Math.hypot(dx,dz)<42&&s.y<95)s.stage=1;else if(Math.hypot(dx,dz)<125&&s.y>=95)steer=.73;
   }else{
    const desired=wrap(Math.PI+clamp((s.x-arrival.x)*.021,-.65,.65));
    steer=clamp(wrap(desired-s.heading)*2,-1,1);
    const lined=Math.abs(s.x-arrival.x)<12&&Math.abs(wrap(s.heading-Math.PI))<.23;
    const h=groundHeight+clamp((s.z-(arrival.runwayMax-112))*.145,0,62);
    pitch=lined?clamp((h-s.y)*.19-.34,-.9,.65):clamp((Math.max(40,h)-s.y)*.10,-.45,.65);
    s.throttle=.18;
    if(s.z<arrival.runwayMin+90&&!s.grounded){s.stage=0;pitch=.8;s.throttle=.6}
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
   const rate=s.landing?(s.y>130?26:12):26;
   s.vs=approach(s.vs,pitch*rate+stall,dt*1.65);
   if(s.y>MAX_ALT-2&&s.vs>0)s.vs=0;
   if(s.y<floor&&!(s.gear&&runway(s.x,s.z,0)&&s.speed<43))s.vs=Math.max(3.8,s.vs);
   s.y=Math.min(MAX_ALT,s.y+s.vs*dt);
  }
  let nx=s.x+Math.sin(s.heading)*s.speed*dt,nz=s.z+Math.cos(s.heading)*s.speed*dt;
  // Keep ground taxi within the airport perimeter and avoid driving into buildings.
  if(s.grounded&&(!contains(nx,nz,-4)||buildings.some(b=>Math.abs(nx-b.x)<b.w/2+9&&Math.abs(nz-b.z)<b.d/2+12)||atRegional(nx,nz)&&Math.abs(nx-875)<22&&Math.abs(nz+490)<33)){s.speed=0;s.throttle=0;nx=s.x;nz=s.z}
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
 const ROLES=[['passenger','راكب','استمتع بالرحلة من مقعدك','plane'],['captain','كابتن','قد الطائرة بنفسك','steering-wheel'],['crew','مضيف طيران','خدمة الركاب والتجول','message-heart'],['copilot','مساعد طيار','تابع الرحلة من القمرة','camera']];
 function autoFlightStep(s,dt,trip,ground){
  if(trip.done)return s;
  if(trip.destination)s.destination=trip.destination;
  if((s.atGate||s.atRegional)&&!trip.airborne){step(s,dt,{power:1},ground);return s}
  if(s.grounded&&!trip.airborne){step(s,dt,{power:1,pitch:.8},ground);return s}
  if(s.grounded&&trip.airborne){
   if(s.parkingRegional||s.parkingHome){step(s,dt,{},ground);if(s.atRegional||s.atGate)trip.done=true;return s}
   if(s.speed>.5){step(s,dt,{power:-1},ground);return s}
   s.speed=0;s.throttle=0;
   if(atRegional(s.x,s.z)&&!s.atRegional){s.parkingRegional=true;return s}
   if(trip.from==='regional'&&rectSigned(site,s.x,s.z)<=0&&!s.atGate){s.parkingHome=true;return s}
   trip.done=true;return s;
  }
  trip.airborne=true;trip.elapsed=(trip.elapsed||0)+dt;
  const dest=destination(trip.destination);
  const travel=trip.destination==='regional'||trip.destination==='home'&&trip.from==='regional';
  const targetX=travel?dest.x:0,targetZ=travel?dest.runwayMax+245:0;
  if(s.landing||trip.elapsed>42||travel&&trip.elapsed>12&&Math.hypot(targetX-s.x,targetZ-s.z)<260){if(!s.landing){s.landing=true;s.stage=0}return step(s,dt,{},ground)}
  const targetHeading=Math.atan2(targetX-s.x,targetZ-s.z),alt=Math.max(travel?195:150,ground(s.x,s.z)+65);
  return step(s,dt,{power:s.throttle>.64?-1:1,turn:clamp(wrap(targetHeading-s.heading)*.85,-.7,.7),pitch:clamp((alt-s.y)*.04,-.55,.78)},ground)
 }
 function geometry(T,paint,doc){
  const g=new T.Group(),m=(c,rough=.55,metal=0)=>new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal});
  const white=m(0xf4f6f9,.27,.24),navy=m(0x075d42,.32,.25),wing=m(0xb7c0cb,.39,.48),dark=m(0x172432,.42,.17),black=m(0x191b20,.8),metal=m(0x797f86,.35,.8),glass=m(0x13283d,.17,.34),gold=m(0xd9b54c,.36,.34);
  const visual=window.FrontierAirportVisuals;for(const mat of [white,navy])visual?.material(T,mat,'paint',{repeatX:4,repeatY:2});for(const mat of [wing,metal])visual?.material(T,mat,'metal',{repeatX:3,repeatY:3});
  const archive=window.FrontierAirportSurfaceTextures;
  // Preserve the painted livery; use the original metallic micro-surface under it.
  for(const mat of [white,navy])archive?.apply(T,mat,'metal',{color:false,repeatX:4,repeatY:12,normalStrength:.07,roughness:.43});
  for(const mat of [wing,metal])archive?.apply(T,mat,'metal',{repeatX:3,repeatY:3,tint:0xffffff,normalStrength:.19,roughness:.68});
  const mesh=(geo,mat,x=0,y=0,z=0,parent=g)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o};
  const box=(a,b,c,mt,x,y,z,p=g)=>mesh(new T.BoxGeometry(a,b,c),mt,x,y,z,p);
  const lathe=(profile,mat,x,y,z,parent=g)=>{const o=mesh(new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),48),mat,x,y,z,parent);o.rotation.x=Math.PI/2;return o};
  // A321neo proportions: 44.5m fuselage, 35.8m span. Forward is local +Z.
  // Original fuselage shell with a genuine openable passenger doorway; no flat false door.
  const profile=[[.08,-22.2],[.55,-21.3],[1.1,-19.8],[1.65,-17.5],[1.96,-14.4],[2.02,-12],[2.02,14.7],[1.96,17.1],[1.7,19.1],[1.25,20.8],[.65,21.9],[.02,22.35]];
  const doorZ0=14.70,doorZ1=15.93,angle0=3.99,angle1=5.075;
  const zs=[...new Set([...profile.map(a=>a[1]),doorZ0,doorZ1])].sort((a,b)=>a-b),angles=[...new Set([...Array.from({length:65},(_,i)=>i*Math.PI*2/64),angle0,angle1])].sort((a,b)=>a-b);
  function rad(z){let i=1;while(i<profile.length-1&&profile[i][1]<z)i++;const [a,l]=profile[i-1],[b,h]=profile[i];return lerp(a,b,clamp((z-l)/(h-l),0,1))}
  function skinPoint(z,a,offset=0){const r=rad(z)+offset;return [r*Math.sin(a),4.2-r*Math.cos(a),z]}
  const pts=[],skinUV=[],outer=[],doorFaces=[];for(const z of zs)for(const a of angles){pts.push(...skinPoint(z,a));skinUV.push(a/(Math.PI*2),(z-zs[0])/(zs.at(-1)-zs[0]));}
  for(let j=0;j<zs.length-1;j++)for(let i=0;i<angles.length-1;i++){
   const a=j*angles.length+i,b=a+angles.length,door=zs[j]>=doorZ0-1e-6&&zs[j+1]<=doorZ1+1e-6&&angles[i]>=angle0-1e-6&&angles[i+1]<=angle1+1e-6;
   (door?doorFaces:outer).push(a,a+1,b,a+1,b+1,b);
  }
  function shellGeom(indices){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(skinUV,2));geo.setIndex(indices);geo.computeVertexNormals();return geo}
  white.side=T.DoubleSide;const fuselage=mesh(shellGeom(outer),white);fuselage.name='Fuselage with real boarding opening';fuselage.userData.innerHide=true;
  const boardingDoor=new T.Group();boardingDoor.name='boarding-door';boardingDoor.userData.innerHide=true;g.add(boardingDoor);mesh(shellGeom(doorFaces),white,0,0,0,boardingDoor);
  function doorTrim(a,b,mat,parent=g,r=.025){const av=new T.Vector3(...a),bv=new T.Vector3(...b),d=bv.clone().sub(av),o=mesh(new T.CylinderGeometry(r,r,d.length(),8),mat,0,0,0,parent);o.position.copy(av.add(bv).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());o.userData.innerHide=true}
  for(const z of [doorZ0,doorZ1])for(let i=0;i<12;i++){const a=lerp(angle0,angle1,i/12),b=lerp(angle0,angle1,(i+1)/12);doorTrim(skinPoint(z,a,.025),skinPoint(z,b,.025),dark)}
  for(const a of [angle0,angle1])doorTrim(skinPoint(doorZ0,a,.025),skinPoint(doorZ1,a,.025),dark);
  box(.09,.08,.34,metal,-1.975,4.48,15.23,boardingDoor);
  box(.055,.22,.28,glass,-1.94,4.76,15.32,boardingDoor);
  // Belly fairing and tail cone, with sculpted airfoil meshes.
  const fair=mesh(new T.SphereGeometry(1,24,14),white,0,2.92,-1);fair.scale.set(2.28,1.1,8.2);fair.userData.innerHide=true;
  function foil(points,mt,thick=.18,parent=g){
   const shape=new T.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
   const o=mesh(new T.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:true,bevelThickness:.06,bevelSize:.13,bevelSegments:1,steps:1}),mt,0,0,0,parent);
   o.rotation.x=-Math.PI/2;return o;
  }
  for(const side of [-1,1]){
   const wingGroup=new T.Group();wingGroup.name='Animated wing '+side;wingGroup.userData.side=side;wingGroup.position.y=2.8;wingGroup.rotation.z=side*.035;g.add(wingGroup);
   foil([[side*1.6,5],[side*17.6,-7.8],[side*17.6,-9.3],[side*5,-5.4],[side*1.6,-6.4]],wing,.26,wingGroup);
   foil([[side*3,-4.7],[side*12.3,-8],[side*12,-8.65],[side*3,-6]],navy,.035,wingGroup);
   const flap=new T.Group();flap.name='Decorative moving wing panel '+side;flap.position.set(side*5,-.025,-5.45);wingGroup.add(flap);
   foil([[0,.04],[side*7.3,-2.45],[side*7.2,-3.06],[0,-.85]],wing,.055,flap);
   const tip=box(.16,1.45,1.5,navy,side*17.7,3.55,-8.5);tip.rotation.z=side*.23;
   const stab=foil([[side*.65,-16.2],[side*6.5,-19.2],[side*6.5,-20.4],[side*.65,-20.7]],wing,.14);stab.position.y=4.7;
   // Engine pylons, separate nacelle ring, spinner, and fan disk.
   box(.48,1.18,2.9,wing,side*5.1,2.6,1.6);
   lathe([[1.27,-2.25],[1.40,-1.65],[1.45,1.45],[1.34,2.1],[1.15,2.18],[1.08,1.88],[1.09,-1.55],[1.05,-2.25],[1.27,-2.25]],white,side*5.1,1.88,1.6);
   const inner=mesh(new T.CircleGeometry(1.10,32),dark,side*5.1,1.88,3.35);inner.material=dark;
   const fan=mesh(new T.CircleGeometry(.96,36),metal,side*5.1,1.88,3.39);
   const rotor=new T.Group();rotor.name='Animated turbofan '+side;rotor.position.set(side*5.1,1.88,3.43);g.add(rotor);
   for(let i=0;i<15;i++){const a=i*Math.PI*2/15,o=box(.12,.73,.022,dark,Math.sin(a)*.50,Math.cos(a)*.50,0,rotor);o.rotation.z=-a+.2}
   mesh(new T.SphereGeometry(.22,16,10),navy,side*5.1,1.88,3.46).scale.z=.8;
   const blur=mesh(new T.RingGeometry(.23,.97,36),new T.MeshBasicMaterial({color:0x607b8a,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),side*5.1,1.88,3.442);blur.name='Turbofan motion shimmer '+side;blur.castShadow=false;
   const nav=mesh(new T.SphereGeometry(.13,12,8),new T.MeshStandardMaterial({color:side<0?0xe53535:0x31cf62,emissive:side<0?0xb52424:0x23a34c,emissiveIntensity:1.4}),side*17.7,3.8,-8.2);nav.castShadow=false;nav.name='Wing position glow '+side;
  }
  // Tall swept vertical stabilizer in Lufthansa navy.
  const tail=new T.Shape();tail.moveTo(-16.6,4.9);tail.lineTo(-19.8,12.45);tail.lineTo(-22,12.45);tail.lineTo(-21.1,5.1);tail.closePath();
  const fin=mesh(new T.ExtrudeGeometry(tail,{depth:.3,bevelEnabled:true,bevelSize:.08,bevelThickness:.06,bevelSegments:1}),navy,.15,0,0);fin.rotation.y=-Math.PI/2;
  // Window rows are placed on the cylindrical body; count and exit spacing match the long cabin silhouette.
  const hideStart=g.children.length;
  const windows=new T.InstancedMesh(new T.BoxGeometry(.045,.24,.30),glass,88),matrix=new T.Matrix4();let wi=0;
  for(const side of [-1,1])for(let i=0;i<44;i++){const z=-14.6+i*.69;if(Math.abs(z+9.1)<.4||Math.abs(z-9.2)<.4||(side<0&&Math.abs(z-15.3)<.85))continue;matrix.makeTranslation(side*1.97,4.68,z);windows.setMatrixAt(wi++,matrix)}
  windows.count=wi;windows.instanceMatrix.needsUpdate=true;windows.frustumCulled=false;g.add(windows);
  for(const side of [-1,1]){
   for(const z of [-15,-8.8,8.8,15.3]){if(side<0&&z>15)continue;const door=box(.055,1.27,.71,wing,side*1.91,4.24,z);box(.06,1.17,.61,white,side*1.949,4.24,z);box(.07,.19,.26,glass,side*1.99,4.6,z)}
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
  for(const [i,[x,z]] of [[0,[0,15.8]],[1,[-2.45,-2.4]],[2,[2.45,-2.4]]]){
   box(.18,1.49,.18,metal,x,1.12,z,gear);
   const axle=new T.Group();axle.name='Animated ground wheels '+i;axle.position.set(x,.49,z);gear.add(axle);
   for(const a of [-.24,.24]){const wheel=mesh(new T.CylinderGeometry(.48,.48,.29,18),black,a,0,0,axle);wheel.rotation.z=Math.PI/2;const hub=mesh(new T.CylinderGeometry(.24,.24,.31,12),metal,a,0,0,axle);hub.rotation.z=Math.PI/2;box(.014,.065,.26,metal,a+(a<0?-.16:.16),.11,0,axle)}
  }
  const beacon=mesh(new T.SphereGeometry(.095,10,7),new T.MeshStandardMaterial({color:0xde4141,emissive:0xda2323,emissiveIntensity:1}),0,6.25,7.4);beacon.name='Aircraft exterior beacon';beacon.castShadow=false;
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
    decal(1220,146,(ctx,w,h)=>{
     ctx.font='800 86px Arial';ctx.fillStyle='#075d42';ctx.textBaseline='middle';ctx.fillText('SAUDIA',9,50);ctx.font='bold 68px Arial';ctx.fillText('السعودية',545,53);
     ctx.fillStyle='#c5a15e';ctx.fillRect(3,120,w-6,8);ctx.fillStyle='#13835c';ctx.fillRect(3,130,w-6,8);
    },side*2.035,5.12,8.2,side);
    decal(1650,45,(ctx,w,h)=>{ctx.fillStyle='#c6a269';ctx.fillRect(0,0,w,12);ctx.fillStyle='#087554';ctx.fillRect(0,17,w,28)},side*2.04,3.59,-5.2,side);
    decal(250,245,(ctx)=>{
     // Original vector rendering of the airline's national palm and crossed-swords motif.
     ctx.strokeStyle='#e4c47e';ctx.fillStyle='#e4c47e';ctx.lineWidth=9;ctx.lineCap='round';
     ctx.beginPath();ctx.moveTo(125,55);ctx.lineTo(125,158);ctx.stroke();
     for(let i=0;i<7;i++){const a=(i-3)*.35;ctx.beginPath();ctx.moveTo(125,57);ctx.quadraticCurveTo(125+Math.sin(a)*75,43-Math.cos(a)*30,125+Math.sin(a)*100,87-Math.cos(a)*44);ctx.stroke()}
     ctx.beginPath();ctx.moveTo(38,171);ctx.quadraticCurveTo(126,212,210,164);ctx.moveTo(210,171);ctx.quadraticCurveTo(125,212,38,164);ctx.stroke();
     ctx.font='bold 31px Arial';ctx.textAlign='center';ctx.fillText('SAUDIA',125,236);
    },side*.28,9.55,-20.0,side);

   }
  }
  for(const o of g.children.slice(hideStart))if(o!==gear&&!o.position.equals(new T.Vector3(0,9.55,-20.0)))o.userData.innerHide=true;
  gear.name='landing-gear';g.userData.worldModelId='a321neo';return g;
 }
 // Cosmetic animation follows the existing arcade state; it does not change vehicle physics.
 const planeVisualState=new WeakMap();
 function animatePlaneVisual(plane,s,dt=0,now=0){
  let v=planeVisualState.get(plane);if(!v){
   const find=name=>plane.getObjectByName(name);
   v={gear:find('landing-gear'),wheels:[0,1,2].map(i=>find('Animated ground wheels '+i)).filter(Boolean),wings:[-1,1].map(i=>[i,find('Animated wing '+i),find('Decorative moving wing panel '+i)]),rotors:[-1,1].map(i=>find('Animated turbofan '+i)).filter(Boolean),blur:[-1,1].map(i=>find('Turbofan motion shimmer '+i)).filter(Boolean),beacon:find('Aircraft exterior beacon'),gearAmount:(s.gear||s.grounded)?1:0,spool:0};
   planeVisualState.set(plane,v);
  }
  dt=clamp(dt,0,.10);const target=s.gear||s.grounded?1:0;
  v.gearAmount=lerp(v.gearAmount,target,1-Math.exp(-dt*3.8));if(Math.abs(v.gearAmount-target)<.012)v.gearAmount=target;
  if(v.gear){v.gear.visible=v.gearAmount>.01;v.gear.position.y=(1-v.gearAmount)*1.9;v.gear.scale.y=.35+.65*v.gearAmount}
  for(const axle of v.wheels){if(s.grounded)axle.rotation.x=(axle.rotation.x+s.speed*dt*2.1)%(Math.PI*2)}
  v.spool=lerp(v.spool,(s.atGate||s.atRegional)&&!s.taxi?.05:.18+.82*clamp(s.throttle||0,0,1),1-Math.exp(-dt*2.5));
  for(const rotor of v.rotors)rotor.rotation.z=(rotor.rotation.z+dt*(.7+v.spool*28))%(Math.PI*2);
  for(const blur of v.blur)blur.material.opacity=clamp((v.spool-.16)*.25,0,.22);
  const drift=!s.grounded?Math.sin(now*.0024)*.009*Math.min(1,s.speed/40):0;
  for(const [side,wing,flap] of v.wings){if(wing)wing.rotation.z=side*.035+drift*side;if(flap)flap.rotation.x=lerp(flap.rotation.x,(s.landing||s.grounded&&s.speed>12)?.16:0,1-Math.exp(-dt*3.5))}
  if(v.beacon)v.beacon.material.emissiveIntensity=.35+Math.pow(Math.max(0,Math.sin(now*.0053)),12)*2.2;
  return {gearAmount:v.gearAmount,spool:v.spool}
 }
 // Original movie-style camera montage around the game aircraft; does not steer or move the plane.
 function flightFilmShot(seconds,stage='departure'){
  const t=clamp(seconds,0,11),e=(x)=>{x=clamp(x,0,1);return x*x*(3-2*x)},b=(a,c,u)=>a.map((x,i)=>lerp(x,c[i],e(u)));
  if(stage==='departure'&&t<3.35)return {eye:b([-7,6.7,17.8],[-6,5.5,13.3],t/3.35),look:[-1.7,4.4,15.3],fov:52,label:'إغلاق باب المقصورة'};
  if(t<6.9){const u=stage==='departure'?(t-3.35)/3.55:t/6.9;return {eye:b([13,4.0,-10],[17.8,6.4,-8],u),look:[5.1,2.25,1.6],fov:49,label:'الجناح والمحرك • حركة حية'}}
  return {eye:b([32,12,-34],[-31,16,-42],(t-6.9)/4.1),look:[0,4.8,1.5],fov:52,label:stage==='departure'?'لحظات بدء الرحلة':'فوق عالم اللعبة'};
 }
 function build(T,scene,doc,residents=null,vehicleProvider=null,groundProvider=null){
  const root=new T.Group();root.name='Arar International Airport';scene.add(root);
  const m=(c,rough=1,extra={})=>new T.MeshStandardMaterial({color:c,roughness:rough,...extra});
  const asphalt=m(0x303941,.86),concrete=m(0xa1a7a9,.91),shoulder=m(0x747d7c),white=m(0xf5f6ef),yellow=m(0xe7b84e),roof=m(0xd8dfe1,.42),glass=m(0x597a8d,.18,{metalness:.45}),pillar=m(0xc1c9cf),dark=m(0x223a4c),warm=m(0xf7d299,.42,{emissive:0xffb956,emissiveIntensity:.45});
  const visual=window.FrontierAirportVisuals;visual?.material(T,asphalt,'asphalt',{repeatX:.85,repeatY:24});visual?.material(T,concrete,'concrete',{repeatX:.9,repeatY:14});
  const archive=window.FrontierAirportSurfaceTextures;for(const mat of [asphalt,concrete])archive?.apply(T,mat,'wet');archive?.apply(T,roof,'metal',{color:false,repeatX:4,repeatY:4,normalStrength:.13});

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
  // A fictional public assistance point for the game delivery drill.
  box(2.2,.12,2.2,warm,-822,Y+.07,-480).name='Public assistance mission marker';box(.14,2.2,.14,dark,-823.2,Y+1.1,-480);
  // Terminal, glazing divisions, weather canopy, service pier and control tower.
  if(Terminal)Terminal.build(T,root,doc,residents,vehicleProvider,groundProvider);else box(29,8.5,57,roof,-809,Y+4.25,-550);
  Hub?.build(T,root,doc,'home',groundProvider||(()=>groundHeight));
  box(11,13,10,pillar,-811,Y+6.5,-625);box(15,4.5,13,dark,-811,Y+15.0,-625);box(14.3,3.1,12.4,glass,-811,Y+15.2,-625);box(16,.65,14,roof,-811,Y+17.7,-625);box(.2,4,.2,metalLike(),-811,Y+20,-625);
  function metalLike(){return m(0x87929f,.4,{metalness:.65})}
  const red=m(0xc63838,.45,{emissive:0xd91228,emissiveIntensity:1.9});mesh(new T.SphereGeometry(.36,12,8),red,-811,Y+22,-625);
  for(const z of [-583,-517,-616])for(const x of [-785,-825]){box(.24,8,.24,pillar,x,Y+4,z);box(2.4,.25,.65,warm,x,Y+8,z)}
  if(doc){
   function sign(text,x,y,z,w,h,rot=0,back='#122b48',color='#f7e9b8'){
    const c=doc.createElement('canvas');c.width=1024;c.height=192;const ct=c.getContext('2d');ct.fillStyle=back;ct.fillRect(0,0,c.width,c.height);ct.fillStyle=color;ct.textAlign='center';ct.textBaseline='middle';ct.font='bold 74px Arial';ct.fillText(text,512,96);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const o=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}),x,y,z);o.rotation.y=rot;return o;
   }

   for(const [num,z,rot] of [['36',MAXZ-29,0],['18',MINZ+29,Math.PI]]){const s=sign(num,X,groundHeight+.072,z,8,4,0,'#303941','#fff');s.rotation.set(-Math.PI/2,0,rot)}
  }
  return root;
 }
 // Arcade-only boarding credential; deliberately independent of real-world security procedures.
 // The same fictional ground exit is used by voluntary disembarkation and safe local saves.
 function parkedExit(f,ground,force=false){
  if(!f||![f.x,f.y,f.z,f.speed,f.heading].every(Number.isFinite))return null;
  if(!force&&(!f.grounded||Math.abs(f.speed)>1||f.taxi||f.parkingRegional||f.parkingHome))return null;
  const gate=!f.atRegional&&f.atGate&&Terminal?.gate,x=f.atRegional?f.x+12:gate?gate.doorX-2:f.x-11,z=gate?gate.doorZ:f.z;
  const y=ground(x,z,gate?7.56:undefined);
  return [x,y,z].every(Number.isFinite)?{x,y,z}:null;
 }
 function boardingAction(s,atGate,hasPass,canBoard,ready,verified=true){
  if(!ready)return 'none';
  if(atGate&&!hasPass&&Math.hypot(s.x+814,s.z+565)<3.6&&Math.abs(s.y-groundHeight)<1.5)return 'collect';
  if(atGate&&hasPass&&!verified&&Math.hypot(s.x+809,s.z+569)<3.5&&Math.abs(s.y-groundHeight)<1.7)return 'verify';
  if(canBoard)return atGate&&!hasPass?'needPass':atGate&&!verified?'needVerify':'board';
  return 'none';
 }
 function boardingScene(seconds){
  const t=clamp(seconds,0,30),ler=(a,b,k)=>lerp(a,b,clamp(k,0,1)),e=(v)=>{v=clamp(v,0,1);return v*v*(3-2*v)};
  if(t<7){const f=e(t/7);return {x:ler(-4.2,-2.20,f),y:ler(3.30,3.5,f),z:15.3,yaw:Math.PI/2,eye:[ler(-5.8,-3.3,f),5.05,13.85],look:[ler(-4.2,-2.0,f),4.5,15.3],outside:true,phase:'مرحباً بكم على متن الرحلة'}}
  if(t<14){const f=e((t-7)/7);return {x:ler(-2.2,0,f),y:3.5,z:15.3,yaw:Math.PI/2,eye:[ler(-.18,0,f),5.30,15.64],look:[ler(-1.7,.35,f),4.55,15.3],outside:false,phase:'طاقم الضيافة يرحّب بالركاب'}}
  if(t<23){const f=e((t-14)/9);return {x:0,y:3.5,z:ler(15.3,11.2,f),yaw:Math.PI,eye:[0,5.32,ler(13.7,9.75,f)],look:[0,4.6,ler(15.1,11.2,f)],outside:false,phase:'داخل مقصورة الخطوط السعودية'}}
  const f=e((t-23)/7);return {x:0,y:3.5,z:11.2,yaw:Math.PI,eye:[0,ler(5.4,5.15,f),ler(12.55,11.2,f)],look:[0,ler(4.5,5.1,f),ler(9.5,7.0,f)],outside:false,phase:'رحلة ممتعة · استكمل التجول بنفسك'}
 }
 function regionalStreamer(T,scene,doc){
  let group=null,loading=false,retryAt=0,lastDistance=Infinity,buildCount=0;
  function ensure(){
   const api=window.FrontierRegionalScene;
   if(api&&lastDistance<780&&!group){group=api.build(T,doc,regional);scene.add(group);buildCount++;return}
   if(!api&&!loading&&doc.head&&performance.now()>=retryAt){
    loading=true;const script=doc.createElement('script');script.src='./assets/regional-airport-scene.js?v=regional35-pro1-cc0';script.async=true;
    script.onload=()=>{loading=false;ensure()};script.onerror=()=>{loading=false;retryAt=performance.now()+10000;script.remove?.()};doc.head.append(script)
   }
  }
  return {update(dt,viewer){
   lastDistance=Math.hypot(viewer.x-regional.x,viewer.z-regional.z);
   if(lastDistance<690&&!group)ensure();
   if(group){group.visible=lastDistance<780;window.FrontierRegionalScene?.update?.(group,dt,performance.now()/1000,lastDistance<210);if(lastDistance>930){scene.remove(group);window.FrontierRegionalScene?.dispose?.(group);group=null}}
  },get group(){return group},get buildCount(){return buildCount}};
 }
 function create(c){
  const {T,scene,S,player,cam,ground,clear,msg,ready}=c,doc=document;
  let airport=null,landscape=null,interiors=null,clouds=null;
  const groundCrew=window.FrontierAirportGroundCrew?.create({T,scene,residents:c.residents,ground,onCaption:text=>msg(text)});
  const plane=geometry(T,true,doc);scene.add(plane);
  const regionalWorld=regionalStreamer(T,scene,doc);
  function ensureAirport(){if(!airport){airport=build(T,scene,doc,c.residents,c.vehicleProvider,c.ground);landscape=window.FrontierAirportVisuals?.create(T,airport,{ground,mobile:!!window.frontierMobile})}}
  function ensureInteriors(){if(!interiors&&Interior){interiors=Interior.create(T,scene,doc,c.residents);clouds=Interior.clouds(T,scene,doc)}}
  if(Math.hypot(S.x-X,S.z-Z)<820)ensureAirport();
  let coPilotSpeech=-Infinity,coPilotCaption=null;
  let st=gateFresh(),active=false,boarding=false,walkX=-1.25,walkZ=15.25,walkYaw=0,walkTilt=0,lastWalkTime=0,view=0,lastPhase='',key=Object.create(null),held=Object.create(null),lastView=-1,lookPan=0,lookTilt=0,drag=null,normalFov=cam.fov,normalNear=cam.near,boardingPass=false,gateVerified=false,lastBoardAction='none',cinematic=null,walkSpeed=0,role='captain',autoTrip=null,manualSpeech=null,routeChoice='regional',origin='home',mission=null,serviceCount=0,rated=false,rescueStage=0;
  const door=plane.getObjectByName('boarding-door');let doorOpen=0;
  let preferences={cabinMode:'auto',cockpitMode:'auto',reading:false,recline:false,tray:false,screen:'map',voice:true},film=null,departureFilmed=false,airFilmed=false,lastVoice=-Infinity,lastPhaseAnnounced='',seatService='',seatServiceKind='',tripStartDistance=1,lastBoardingWelcome=false;
  const insideMode=v=>Interior?.isInteriorView?Interior.isInteriorView(v):v>0;
  function pose(dt=0){plane.position.set(st.x,st.y,st.z);plane.rotation.order='YXZ';plane.rotation.set(-st.pitch,st.heading,st.bank);animatePlaneVisual(plane,st,dt,performance.now());if(door){doorOpen=clamp(st.doorProgress??((st.atGate||st.atRegional)&&!st.taxi?1:0),0,1);door.position.set(-doorOpen*.22,0,doorOpen*1.33)}}
  pose();
  const board=doc.createElement('button');board.type='button';board.id='airportBoard';board.className='airport-board';board.hidden=true;board.title='ركوب الطائرة';board.setAttribute('aria-label',board.title);board.innerHTML=c.icon('plane')||c.icon('door-enter');doc.body.append(board);
  const picker=doc.createElement('section');picker.id='flightRolePicker';picker.hidden=true;picker.setAttribute('aria-label','اختر دورك في الرحلة');
  picker.innerHTML='<div class="airport-dialog"><header><div><small>A321neo • A1</small><h2>كيف ترغب بالسفر؟</h2><p>اختر دورك قبل صعود الطائرة</p></div><button type="button" id="flightRoleClose" aria-label="إغلاق">×</button></header><div class="airport-route-title">وجهة الرحلة</div><div id="flightRouteList" class="airport-route-list"></div><div id="flightRoleList" class="airport-role-list"></div></div>';
  doc.body.append(picker);doc.getElementById('flightRoleClose').onclick=()=>{picker.hidden=true;clear()};
  const routeButtons=[];
  function routeOptions(){
   for(const [id,b] of routeButtons){b.hidden=id===origin||(id==='scenic'&&origin==='regional');b.classList.toggle('selected',routeChoice===id);b.setAttribute('aria-pressed',String(routeChoice===id))}
  }
  for(const d of DESTINATIONS){const b=doc.createElement('button');b.type='button';b.className='airport-route';b.textContent=d.name;b.onclick=()=>{routeChoice=d.id;routeOptions()};doc.getElementById('flightRouteList').append(b);routeButtons.push([d.id,b])}
  const scenic=doc.createElement('button');scenic.type='button';scenic.className='airport-route';scenic.textContent='جولة فوق الجبال';scenic.onclick=()=>{routeChoice='scenic';routeOptions()};doc.getElementById('flightRouteList').append(scenic);routeButtons.push(['scenic',scenic]);
  for(const [id,title,desc,icon] of ROLES){const b=doc.createElement('button');b.type='button';b.className='airport-role';b.innerHTML='<span>'+c.icon(icon)+'</span><strong>'+title+'</strong><small>'+desc+'</small>';b.onclick=()=>chooseRole(id);doc.getElementById('flightRoleList').append(b)}
  function chooseRole(id){if(picker.hidden||!ROLES.some(q=>q[0]===id)||!boardable())return false;picker.hidden=true;enter(id);return active}
  const shop=doc.createElement('button');shop.id='airportCafe';shop.className='airport-board airport-cafe';shop.type='button';shop.hidden=true;shop.title='اسأل بائع المقهى';shop.setAttribute('aria-label',shop.title);shop.innerHTML=c.icon('backpack')||'☕';doc.body.append(shop);
  const menu=doc.createElement('section');menu.id='airportShop';menu.hidden=true;menu.setAttribute('aria-label','مقهى الرحلة');
  menu.innerHTML='<div class="airport-dialog"><header><div><small>SKY CAFÉ • مقهى الرحلة</small><h2>وش تحب تطلب؟</h2><p>أهلاً بك، هذه قائمة المنتجات المتوفرة.</p></div><button id="airportShopClose" type="button" aria-label="إغلاق">×</button></header><div id="airportBalance"></div><div id="airportProducts"></div><div id="airportReceipt" aria-live="polite"></div></div>';
  doc.body.append(menu);const shopProducts=[];
  function nearShop(){return !!c.foodBalance&&ready()&&!active&&Math.hypot(S.x+816,S.z+526.8)<2.7&&Math.abs(S.y-ground(S.x,S.z))<1.5}
  function refreshShop(){const balance=c.foodBalance?.()??0;doc.getElementById('airportBalance').textContent='الرصيد المتاح  •  '+Math.floor(balance).toLocaleString('en-US')+' عملة';for(const [item,b] of shopProducts)b.disabled=balance<item.price}
  for(const item of Terminal?.SHOP||[]){const b=doc.createElement('button');b.type='button';b.className='airport-product';b.innerHTML='<span class="product-icon">'+item.icon+'</span><span><strong>'+item.name+'</strong><small>'+item.detail+'</small></span><b>'+item.price+' <small>عملة</small></b>';b.onclick=()=>{if(!nearShop()||menu.hidden)return;const result=c.buyFood?.(item.id);if(result?.ok){Terminal.deliver(airport);doc.getElementById('airportReceipt').textContent='تفضل طلبك! '+item.name+' · تمت الإضافة للحقيبة';msg('تم شراء '+item.name+' بـ '+item.price+' عملة')}else doc.getElementById('airportReceipt').textContent=result?.reason||'تعذّر إتمام الطلب';refreshShop()};doc.getElementById('airportProducts').append(b);shopProducts.push([item,b])}
  shop.onclick=()=>{if(!nearShop())return;clear();menu.hidden=false;doc.getElementById('airportReceipt').textContent=(c.foodBalance?.()??0)<5?'رصيدك غير كافٍ للشراء':'اختر منتجًا للدفع والاستلام';refreshShop()};
  doc.getElementById('airportShopClose').onclick=()=>{menu.hidden=true;clear()};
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
  const gearBtn=button('.flight-top','gear','circle-dashed','عجلات الهبوط · G',false,()=>{if(role==='captain'&&!st.grounded)st.gear=!st.gear});
  const landBtn=button('.flight-top','land','plane-arrival','الهبوط المساعد · L',false,()=>{if(role==='captain'&&!st.grounded){st.landing=!st.landing;st.stage=0;msg(st.landing?'تم تفعيل الهبوط المساعد نحو '+destination(st.destination).name:'إلغاء الهبوط المساعد')}});
  const cameraBtn=button('.flight-top','camera','camera','تبديل الكاميرا · C',false,cycleView);
  const pilotBtn=button('.flight-top','pilot','steering-wheel','اجلس في مقعد الكابتن',false,takePilotSeat);pilotBtn.hidden=true;
  const taxiBtn=button('.flight-top','taxi','plane-departure','التحرك من البوابة للمدرج',false,()=>{if(role==='captain'&&(st.atGate||st.atRegional)){st.taxi=true;msg('جاري التحرك إلى المدرج')}});
  function cameraModes(){return role==='passenger'?[6,9,2,3,7,10,8,0]:role==='copilot'?[5,4,1,2,3,7,10,8,0]:[1,4,0,8,7,10,2,3]}
  function selectView(v,notice=true){if(!active||boarding||!cameraModes().includes(v))return false;stopFilm();view=v;lastView=-1;lookPan=lookTilt=0;cameraBtn.title=Interior?.modes[view]||'تبديل الكاميرا';cameraBtn.setAttribute('aria-label',cameraBtn.title);if(notice)msg(cameraBtn.title);refreshComfort();return true}
  function cycleView(){const modes=cameraModes();selectView(modes[(modes.indexOf(view)+1)%modes.length])}
  const travelUI=doc.createElement('div');travelUI.id='flightJourney';travelUI.hidden=true;panel.append(travelUI);
  const rating=doc.createElement('section');rating.id='flightRating';rating.hidden=true;rating.innerHTML='<div class="airport-dialog"><header><div><small>رحلة مكتملة</small><h2>كيف كانت رحلتك؟</h2></div><button id="flightRatingClose" type="button">×</button></header><div id="flightStars" class="airport-route-list"></div><p id="flightRatingReceipt"></p></div>';doc.body.append(rating);
  doc.getElementById('flightRatingClose').onclick=()=>{rating.hidden=true};
  for(let i=1;i<=5;i++){const b=doc.createElement('button');b.type='button';b.className='airport-route';b.textContent='★ '+i;b.onclick=()=>{if(rated)return;rated=true;try{localStorage.setItem('frontier.lastFlightRating',String(i))}catch{}doc.getElementById('flightRatingReceipt').textContent='شكراً! تم تسجيل تقييمك '+i+'/5';msg('تم تقييم الرحلة')};doc.getElementById('flightStars').append(b)}
  const rescue=doc.createElement('button');rescue.id='airportRescue';rescue.type='button';rescue.hidden=true;rescue.title='مهمة مساعدة المطار';rescue.innerHTML=c.icon('message-heart')||'✚';doc.body.append(rescue);
  const rescuePoints=[{x:-822,z:-480},{x:899,z:-471}];let rescueOrigin=null,drillDone=false;
  const drill={x:915,z:-455};
  const missionHint=doc.createElement('div');missionHint.id='airportMissionHint';missionHint.hidden=true;doc.body.append(missionHint);
  function nearDrill(){return Math.hypot(S.x-drill.x,S.z-drill.z)<4.8}
  function nearDelivery(){return rescueOrigin&&Math.hypot(S.x-(rescueOrigin.x-7),S.z-rescueOrigin.z)<4.0}
  function rescueNear(){return rescuePoints.find(p=>Math.hypot(S.x-p.x,S.z-p.z)<4.5)||null}
  rescue.onclick=()=>{if(active||!ready())return;if(!drillDone&&nearDrill()){drillDone=true;msg('اكتمل تمرين الإطفاء الافتراضي في اللعبة · شكراً لمساعدتك');c.reward?.(10);return}const p=rescueNear();if(!rescueStage&&p){rescueStage=1;rescueOrigin=p;msg('مهمة مساعدة مدنية: استلم حقيبة الخدمات ثم سلّمها عند مقعد الانتظار');return}if(rescueStage===1&&nearDelivery()){rescueStage=2;msg('تم تسليم حقيبة الخدمات للمسافرين · شكراً لك');c.reward?.(15)}};
  // One touch-first comfort drawer keeps the cabin controls off the crowded game HUD.
  const comfort=doc.createElement('section');comfort.id='flightComfort';comfort.hidden=true;comfort.setAttribute('aria-label','تجربة الرحلة');
  comfort.innerHTML='<div class="airport-dialog flight-comfort-card"><header><div><small>SAUDIA • تجربة الدرجة المميزة</small><h2>رحلتك على متن الطائرة</h2><p id="flightComfortSub">المقعد والإضاءة والكاميرات</p></div><button id="flightComfortClose" type="button" aria-label="إغلاق">×</button></header><div class="flight-comfort-heading">المشاهد المباشرة</div><div id="flightCameraGrid" class="flight-comfort-grid"></div><div class="flight-comfort-heading" id="flightSeatTitle">راحة المقعد والشاشة</div><div id="flightComfortGrid" class="flight-comfort-grid"></div><div id="flightOnboardMenu"><div class="flight-comfort-heading">ضيافة الرحلة</div><p id="flightMealBalance"></p><div id="flightMealGrid" class="flight-comfort-grid"></div></div><p id="flightComfortReceipt" aria-live="polite"></p></div>';
  doc.body.append(comfort);const comfortOptions=[],cameraOptions=[],mealOptions=[];
  function addOption(parent,id,label,icon,action,list){const b=doc.createElement('button');b.type='button';b.className='flight-comfort-option';b.dataset.option=id;b.innerHTML='<span>'+icon+'</span><strong>'+label+'</strong>';b.onclick=action;doc.getElementById(parent).append(b);list?.push([id,b]);return b}
  for(const v of [0,1,4,5,6,9,2,3,7,10,8])addOption('flightCameraGrid',v,Interior?.modes[v]||'كاميرا',v===9?'▣':v===1||v===4||v===5?'◉':v===7||v===10?'✈':'◈',()=>{if(selectView(v))closeComfort()},cameraOptions);
  if(c.photo)addOption('flightCameraGrid','photo','التقاط صورة للرحلة',c.icon('camera')||'◉',()=>{if(!active||cinematic)return;closeComfort();c.photo()});
  function closeComfort(){comfort.hidden=true;clear()}
  el('flightComfortClose').onclick=closeComfort;
  const preferenceLabels={cockpitMode:['إضاءة القمرة','◉'],cabinMode:['إضاءة المقصورة','✧'],reading:['إضاءة القراءة','☀'],recline:['إمالة المقعد','◤'],tray:['طاولة المقعد','▤'],screen:['اختيار محتوى الشاشة','▣'],voice:['صوت طاقم اللعبة','♪']};
  const screenNames={map:'خريطة الرحلة',weather:'الطقس',service:'الضيافة',relax:'مشهد هادئ'},modeNames={auto:'تلقائي',bright:'مضيء',dim:'ليلي'};
  function preferenceText(id){const v=preferences[id];return (id==='screen'?screenNames[v]:id==='cabinMode'||id==='cockpitMode'?modeNames[v]:v?'مفعّل':'غير مفعّل')||''}
  function toggleComfort(id){if(!active||cinematic)return false;if(['reading','recline','tray','screen'].includes(id)&&role!=='passenger')return false;if(id==='cockpitMode'&&!['captain','copilot'].includes(role))return false;
   if(id==='screen'){const modes=['map','weather','service','relax'];preferences.screen=modes[(modes.indexOf(preferences.screen)+1)%modes.length]}
   else if(id==='cabinMode'||id==='cockpitMode'){const modes=['auto','bright','dim'];preferences[id]=modes[(modes.indexOf(preferences[id])+1)%modes.length]}
   else if(['reading','recline','tray','voice'].includes(id))preferences[id]=!preferences[id];else return false;if(id==='voice'&&!preferences.voice)stopFlightVoices();
   if((id==='screen'||id==='tray')&&role==='passenger'&&!boarding){selectView(9,false)}interiors?.setExperience(preferences);refreshComfort();msg(preferenceLabels[id][0]+' · '+preferenceText(id));return true
  }
  for(const [id,[label,icon]] of Object.entries(preferenceLabels))addOption('flightComfortGrid',id,label,icon,()=>toggleComfort(id),comfortOptions);
  addOption('flightComfortGrid','announce','تحدث إلى طاقم الرحلة','✦',()=>{chatBtn.click();el('flightComfortReceipt').textContent=manualSpeech?.line||'طاقم الرحلة جاهز لمساعدتك';if(!manualSpeech&&preferences.voice)window.FrontierVoices?.play('airport_services.crew_ready')},comfortOptions);
  addOption('flightComfortGrid','film','عرض سينمائي','▷',()=>{closeComfort();startFilm(st.grounded?'departure':'flight',true)},comfortOptions);
  addOption('flightMealGrid','water','ماء مجاني','◈',()=>{serviceButton.click();el('flightComfortReceipt').textContent=seatService||'طلب الضيافة مسجل'},mealOptions);
  for(const item of (Terminal?.SHOP||[]).filter(x=>x.id!=='water'))addOption('flightMealGrid',item.id,item.name+' • '+item.price+' عملات',item.icon||'✦',()=>requestMeal(item),mealOptions);
  function requestMeal(item){if(!active||role!=='passenger'||cinematic||!c.buyFood)return false;const r=c.buyFood(item.id);if(!r||!r.ok){el('flightComfortReceipt').textContent=r?.reason||'لم يتم الطلب';refreshComfort();return false}
   seatService='وصل طلبك: '+item.name;seatServiceKind=item.id;manualSpeech={name:'طاقم الضيافة',line:'تفضل طلبك '+item.name+'، نتمنى لك رحلة ممتعة.',until:performance.now()+5500};say(manualSpeech);el('flightComfortReceipt').textContent=seatService+' · أضيف إلى الحقيبة';msg(seatService);interiors?.setExperience({service:seatService,serviceKind:seatServiceKind});refreshComfort();return true
  }
  function refreshComfort(){
   for(const [id,b] of cameraOptions){b.hidden=boarding||!cameraModes().includes(id);b.classList.toggle('selected',id===view);b.setAttribute('aria-pressed',String(id===view))}
   for(const [id,b] of comfortOptions){const personal=['reading','recline','tray','screen'].includes(id),pilot=id==='cockpitMode';b.hidden=personal&&role!=='passenger'||pilot&&!['captain','copilot'].includes(role)||id==='film'&&boarding;if(preferenceLabels[id])b.innerHTML='<span>'+preferenceLabels[id][1]+'</span><strong>'+preferenceLabels[id][0]+'</strong><small>'+preferenceText(id)+'</small>'}
   el('flightOnboardMenu').hidden=role!=='passenger';el('flightMealBalance').textContent='رصيدك: '+Math.floor(c.foodBalance?.()??0)+' عملة';
   for(const [id,b] of mealOptions){const item=(Terminal?.SHOP||[]).find(x=>x.id===id);b.disabled=id==='water'?serviceCount>0:!c.buyFood||!item||(c.foodBalance?.()??0)<item.price}
  }
  const comfortBtn=button('.flight-top','comfort','settings','المقعد والشاشة والإضاءة والكاميرات',false,()=>{if(!active||cinematic)return;stopFilm();clear();refreshComfort();el('flightComfortReceipt').textContent=seatService||'';comfort.hidden=false});comfortBtn.hidden=true;
  const filmCaption=doc.createElement('div');filmCaption.id='flightFilmCaption';filmCaption.hidden=true;panel.append(filmCaption);
  function startFilm(stage='departure',manual=false){if(!active||boarding||!interiors||cinematic)return false;film={stage,start:performance.now(),manual};panel.classList.add('flight-film');filmCaption.hidden=false;return true}
  function stopFilm(){film=null;filmCaption.hidden=true;panel.classList.remove('flight-film')}
  const filmSkip=button('.flight-top','film-skip','arrow-right','تخطي التصوير السينمائي',false,stopFilm);filmSkip.hidden=true;
  let speechSerial=0,shownVoiceKey='';const voicedEvents=new WeakSet();
  function legacySay(q,automatic=false){if(!q||!preferences.voice||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;if(automatic&&performance.now()-lastVoice<6500)return;try{const u=new window.SpeechSynthesisUtterance(q.line);u.lang='ar-SA';u.rate=.94;lastVoice=performance.now();window.speechSynthesis.cancel();window.speechSynthesis.speak(u)}catch{}}
  function stopFlightVoices(){for(const name of ['cabin_crew','passenger','captain','copilot','airport_services'])window.FrontierVoices?.stopGroup(name);try{window.speechSynthesis?.cancel()}catch{}shownVoiceKey=''}
  function say(q,automatic=false,allowFallback=true){
   if(!q||!preferences.voice||voicedEvents.has(q))return;voicedEvents.add(q);const V=window.FrontierVoices,who=V?.speaker(q.name);
   if(!who){if(allowFallback)legacySay(q,automatic);return}
   const opts={...who,eventId:'flight-dialogue-'+(++speechSerial),fallback:allowFallback?()=>legacySay(q,automatic):undefined};
   if(q.voiceSequence)V.sequence(q.voiceSequence,opts);else V.playText(q.line,opts)
  }
  const serviceButton=button('.flight-top','service','message-heart','طلب ضيافة أو خدمة راكب',false,()=>{if(!active||cinematic)return;if(role==='crew'&&boarding){if(serviceCount>=3){msg('اكتملت طلبات الضيافة');return}const target=[8.4,5.2,2][serviceCount];if(Math.abs(walkZ-target)>1.6){msg('اقترب من الراكب التالي في صف '+(serviceCount+1));return}serviceCount++;manualSpeech={name:'راكب',line:'شكرًا على الضيافة!',until:performance.now()+4000};msg('تم تقديم الضيافة · '+serviceCount+'/3');if(serviceCount===3)c.reward?.(8)}else if(role==='passenger'){if(serviceCount){msg('وصل طلبك مسبقاً');return}if(c.refreshment&&c.refreshment()!==true){msg('انتظر لحظة ثم حاول الطلب');return}serviceCount=1;seatService='ماء بارد • وصل إلى مقعدك';seatServiceKind='water';interiors?.setExperience({service:seatService,serviceKind:seatServiceKind});msg('طاقم الضيافة: تفضل ماءً باردًا، تمت إضافته للحقيبة');manualSpeech={name:'طاقم الضيافة',line:'تفضل ماءً باردًا. رحلة ممتعة!',until:performance.now()+5500,voiceSequence:[{clip_id:'cabin_crew.water_hud'},{clip_id:'cabin_crew.water_service'}]};say(manualSpeech)}});serviceButton.hidden=true;
  const parkBtn=button('.flight-top','regional-park','plane-arrival','الانتقال إلى موقف الوصول',false,()=>{if(role==='captain'&&st.grounded&&st.speed<.5){if(atRegional(st.x,st.z)&&!st.atRegional)st.parkingRegional=true;else if(origin==='regional'&&rectSigned(site,st.x,st.z)<=0&&!st.atGate)st.parkingHome=true;msg('الانتقال إلى موقف الوصول داخل اللعبة')}});parkBtn.hidden=true;
  const speech=doc.createElement('div');speech.id='flightSpeech';speech.hidden=true;panel.append(speech);
  function showSpeech(q){speech.hidden=!q;if(q){speech.textContent=q.name+' · '+q.line;const key=q.name+'\u0000'+q.line;if(key!==shownVoiceKey){shownVoiceKey=key;say(q,false,false)}}else shownVoiceKey=''}
  const chatBtn=button('.flight-top','chat','message-heart','تحدث مع طاقم الضيافة',false,()=>{const q=role==='copilot'?{name:'الكابتن',line:st.grounded?'أهلاً بك في القمرة، استمتع بالرحلة.':'نتابع الرحلة داخل عالم اللعبة، والمنظر رائع.'}:role==='captain'&&!boarding?{name:'مساعد الطيار',line:st.grounded?'أهلاً بك يا كابتن. جاهز لمشاركتك رحلتك داخل اللعبة.':'وجهتنا '+destination(st.destination).name+'، والمنظر من القمرة جميل.'}:interiors?.speak(role==='passenger'?-1.22:walkX,role==='passenger'?8.4:walkZ,st,performance.now(),true);manualSpeech=q?Object.assign(q,{until:performance.now()+5500}):null;say(q);showSpeech(q)});chatBtn.hidden=true;
  function finishCinema(){cinematic=null;panel.classList.remove('cinematic-mode');skipBtn.hidden=true;walkX=0;walkZ=11.2;walkYaw=Math.PI;walkTilt=0;clear();key={};held={};if(role!=='captain'){autoTrip={elapsed:0,airborne:false,done:false,destination:routeChoice==='scenic'?'home':routeChoice,from:origin};if(role!=='crew'){boarding=false;doc.body.classList.remove('boarding-active');panel.classList.remove('boarding-mode');view=role==='passenger'?6:5;lastView=-1}else{panel.classList.add('crew-mode')}msg('رحلة تلقائية · يمكنك الاستمتاع بالمشاهد والتفاعل')}}
  const skipBtn=button('.flight-top','skip','arrow-right','تخطي المشهد',false,finishCinema);skipBtn.hidden=true;
  function localPeers(){if(!boarding||!st.atGate)return [];plane.updateMatrixWorld(true);return (c.cabinPeers?.()||[]).map(p=>{const v=plane.worldToLocal(new T.Vector3(p.x,p.y,p.z));return {x:v.x,z:v.z,y:v.y}}).filter(p=>Math.abs(p.y-3.5)<1.2&&Math.abs(p.x)<1.7&&p.z>=-15&&p.z<=18)}
  const exitBtn=button('.flight-top','exit','door-exit','النزول بعد التوقف · F',false,()=>leave());
  function boardable(){if(active||!st.grounded||st.taxi||st.speed>=.5||!ready())return false;if(st.atRegional)return Math.hypot(S.x-st.x,S.z-st.z)<18;if(st.atGate&&Terminal)return Math.hypot(S.x-Terminal.gate.doorX,S.z-Terminal.gate.doorZ)<4.2&&Math.abs(S.y-7.56)<1.8;return Math.hypot(S.x-st.x,S.z-st.z)<24}
  function takePilotSeat(){
   if(role!=='captain'||!boarding||cinematic||walkZ<16.2)return;boarding=false;doc.body.classList.remove('boarding-active');panel.classList.remove('boarding-mode');pilotBtn.hidden=true;clear();key={};held={};view=1;lastView=-1;lookPan=lookTilt=0;
   msg('أنت الكابتن الآن · اضغط أيقونة التحرك للمدرج'); 
  }
  function enter(chosen=null){
   if(!boardable())return;if(st.atGate&&!boardingPass){msg('خذ بطاقة اللعب من كاونتر تسجيل الركاب أولاً');return}if(st.atGate&&!gateVerified){msg('فعّل بطاقة الرحلة عند موظف البوابة A1');return}if(Interior&&!chosen){origin=atRegional(st.x,st.z)?'regional':'home';routeChoice=origin==='regional'?'home':'regional';routeOptions();picker.hidden=false;clear();return}c.saveCheckpoint?.();ensureInteriors();role=chosen||'captain';st.destination=routeChoice==='scenic'?'home':routeChoice;mission={airborne:false,arrived:false,scored:false,journaled:false,journalScope:c.journeyScope?.()};rated=false;serviceCount=0;seatService='';seatServiceKind='';lastBoardingWelcome=false;tripStartDistance=Math.max(1,Math.hypot(st.x-destination(st.destination).x,st.z-destination(st.destination).z));departureFilmed=airFilmed=false;lastPhaseAnnounced='';coPilotSpeech=-Infinity;stopFilm();comfort.hidden=true;preferences.tray=false;preferences.recline=false;preferences.reading=false;interiors?.setExperience({...preferences,service:'',serviceKind:''});travelUI.hidden=false;autoTrip=null;manualSpeech=null;panel.classList.toggle('observer-mode',role!=='captain');active=true;boarding=!!((st.atGate||st.atRegional)&&interiors);view=interiors?1:0;lastView=-1;normalFov=cam.fov;normalNear=cam.near;lookPan=lookTilt=0;clear();key={};held={};st.brake=false;player.visible=false;S.grounded=st.grounded;S.vy=0;doc.body.classList.add('flight-active');panel.hidden=false;board.hidden=true;
   if(boarding){walkX=-1.12;walkZ=15.25;walkYaw=0;walkTilt=0;cinematic={started:performance.now()-(st.atRegional?14000:0),elapsed:st.atRegional?14:0};panel.classList.add('cinematic-mode');skipBtn.hidden=false;exitBtn.disabled=false;doc.body.classList.add('boarding-active');panel.classList.add('boarding-mode');msg('ادخل المقصورة، اتجه إلى وسط الطائرة لرؤية الركاب أو امشِ للأمام لمقعد الكابتن')}
   else{if(role!=='captain'){autoTrip={elapsed:0,airborne:false,done:false,destination:st.destination,from:origin};view=role==='passenger'?6:role==='copilot'?5:2}msg('A321neo · رحلة داخل عالم اللعبة')}
  }
  function leave(force=false){if(!active)return;const exit=parkedExit(st,ground,force);if(!exit){if(!force)msg('أوقف الطائرة على الأرض أولاً');return}stopFlightVoices();active=false;boarding=false;cinematic=null;stopFilm();comfort.hidden=true;autoTrip=null;manualSpeech=null;role='captain';picker.hidden=true;travelUI.hidden=true;panel.classList.remove('observer-mode','crew-mode');panel.classList.remove('cinematic-mode');skipBtn.hidden=true;doc.body.classList.remove('boarding-active');panel.classList.remove('boarding-mode');pilotBtn.hidden=true;panel.hidden=true;if(interiors){interiors.root.visible=false;interiors.releasePassengers?.(performance.now())}if(clouds)clouds.group.visible=false;for(const o of plane.children)if(o.userData.innerHide)o.visible=true;cam.up.set(0,1,0);cam.fov=normalFov;cam.near=normalNear;cam.updateProjectionMatrix();doc.body.classList.remove('flight-active');key={};held={};clear();st.brake=false;st.throttle=0;st.speed=0;S.x=exit.x;S.z=exit.z;S.y=exit.y;S.vy=0;S.grounded=true;S.dist=5.2;S.pitch=.32;S.fa=st.heading;S.yaw=wrap(st.heading+Math.PI);player.position.set(S.x,S.y,S.z);player.visible=true;if(!force)c.saveCheckpoint?.();msg('تم النزول من الطائرة');if(!force&&mission?.arrived){rating.hidden=false;doc.getElementById('flightRatingReceipt').textContent='رحلة إلى '+destination(st.destination).name+' · '+(serviceCount?'ضيافة مستلمة · ':'')+'اختر من نجمة إلى خمس نجوم'}}
  function currentBoardAction(){return boardingAction(S,!!st.atGate,boardingPass,boardable(),!active&&!S.dead&&ready(),gateVerified)}
  function interactBoard(){const act=currentBoardAction();if(act==='collect'){boardingPass=true;msg('تم استلام بطاقة صعود الرحلة داخل اللعبة · اتجه إلى البوابة A1');return}if(act==='needPass'){msg('خذ بطاقة اللعب من كاونتر تسجيل الركاب أولاً');return}if(act==='verify'){gateVerified=true;msg('تم التحقق من بطاقة رحلة اللعبة · البوابة A1');return}if(act==='needVerify'){msg('فعّل بطاقة الرحلة عند موظف البوابة A1 أولاً');return}if(act==='board')enter()}
  board.onclick=interactBoard;
  const controlCodes=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','KeyQ','Space','KeyG','KeyL','KeyC','KeyF','Escape']);
  window.addEventListener('keydown',e=>{if(!window.frontierPlaying||e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;if((e.code==='Space'||e.code==='Enter')&&e.target?.closest?.('button,a[href],[role=button]')&&e.target.matches?.(':focus-visible'))return;if(!active){if(!rating.hidden){if(e.code==='Escape')rating.hidden=true;return}if(!picker.hidden){if(e.code==='Escape'){picker.hidden=true;clear()}return}if(e.code==='KeyF'&&currentBoardAction()!=='none'){e.preventDefault();e.stopImmediatePropagation();interactBoard()}return}
   if(!comfort.hidden){if(e.code==='Escape')closeComfort();if(controlCodes.has(e.code)){e.preventDefault();e.stopImmediatePropagation()}return}
   if(cinematic){if(e.code==='Escape'||e.code==='KeyF'){finishCinema();e.preventDefault();e.stopImmediatePropagation()}return}if(!controlCodes.has(e.code))return;e.preventDefault();e.stopImmediatePropagation();key[e.code]=true;
   if(e.repeat)return;if(e.code==='KeyG')gearBtn.click();if(e.code==='KeyL')landBtn.click();if(e.code==='KeyC')cycleView();if(e.code==='KeyF'&&boarding&&walkZ>=16.2)takePilotSeat();else if(e.code==='KeyF'||e.code==='Escape')leave();
  },true);
  window.addEventListener('keyup',e=>{if(active&&controlCodes.has(e.code)){key[e.code]=false;if(e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;e.preventDefault();e.stopImmediatePropagation()}},true);
  window.addEventListener('blur',()=>{key={};held={}});doc.addEventListener('visibilitychange',()=>{if(doc.hidden){key={};held={}}});
  doc.addEventListener('focusin',e=>{if(e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])')){key={};held={};drag=null}});
  const canvas=doc.getElementById('cv');
  window.addEventListener('pointerdown',e=>{if(!active||e.target!==canvas)return;if(!comfort.hidden)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};e.preventDefault();e.stopImmediatePropagation();canvas.setPointerCapture?.(e.pointerId)},true);
  window.addEventListener('pointermove',e=>{if(!active||cinematic||!drag||e.pointerId!==drag.id)return;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>7)drag.moved=true;if(boarding){walkYaw=wrap(walkYaw-(e.clientX-drag.x)*.006);walkTilt=clamp(walkTilt+(e.clientY-drag.y)*.004,-.65,.65)}else{lookPan=clamp(lookPan-(e.clientX-drag.x)*.005,-1.65,1.65);lookTilt=clamp(lookTilt+(e.clientY-drag.y)*.004,-.60,.60)}drag.x=e.clientX;drag.y=e.clientY;e.stopImmediatePropagation()},true);
  function handleArcadeSwitch(e){if(!active||boarding||cinematic||film||![1,4,5].includes(view)||!['captain','copilot'].includes(role)||!canvas?.getBoundingClientRect)return false;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return false;const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const hit=interiors?.controlHit(ray);if(hit==='cockpit-light')return toggleComfort('cockpitMode');if(hit==='cabin-light')return toggleComfort('cabinMode');if(hit==='announce'){chatBtn.click();return true}if(hit==='wing-camera')return selectView(7);return false}
  for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{if(drag?.id===e.pointerId){const hit=type==='pointerup'&&!drag.moved&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<7;if(hit)handleArcadeSwitch(e);drag=null;e.stopImmediatePropagation()}},true);
  const down=(...k)=>k.some(x=>key[x]||held[x])?1:0;
  function progressJourney(){
   if(!mission)return;
   if(!st.grounded)mission.airborne=true;
   if(mission.airborne&&st.grounded&&st.speed<.5&&!st.parkingRegional&&!st.parkingHome&&(!atRegional(st.x,st.z)||st.atRegional)&&(!(origin==='regional')||st.atGate)){
    if(!mission.arrived){mission.arrived=true;const matched=atRegional(st.x,st.z)===(st.destination==='regional');msg('وصلت إلى '+(atRegional(st.x,st.z)?regional.name:home.name)+(matched?' · اكتملت الوجهة':' · هبوط في وجهة أخرى'));if(matched&&!mission.scored){mission.scored=true;c.reward?.(12)}}
   }
   // Cosmetic journal stamp requires a completed flight parked at the chosen game destination.
   if(mission.airborne&&!mission.journaled&&st.grounded&&st.speed<.5&&!st.parkingRegional&&!st.parkingHome&&(st.destination==='regional'?st.atRegional:st.atGate)){
    mission.journaled=true;c.journey?.(st.destination,mission.journalScope);c.saveCheckpoint?.();
   }
   const dest=destination(st.destination),distance=Math.round(Math.hypot(st.x-dest.x,st.z-dest.z));
   const phase=mission.arrived?'وصلت بسلام':(st.parkingRegional||st.parkingHome)?'موقف الوصول':st.atGate||st.atRegional?'بوابة السفر':st.grounded?'التحرك داخل اللعبة':st.landing?'الاقتراب من الوجهة':'رحلة فوق عالم اللعبة';
   const journeyText='برج اللعبة • '+dest.name+' · '+phase+' · '+(mission.arrived?'رحلة مكتملة':distance+' م')+' · '+((c.weather?.()?.rain||0)>.4?'مطر':(c.weather?.()?.snow||0)>.4?'ثلج':'طقس مستقر')+(role==='crew'?' · ضيافة '+serviceCount+'/3':'');if(travelUI.textContent!==journeyText)travelUI.textContent=journeyText;
  }
  function update(dt){
   const homeDistance=Math.hypot(S.x-X,S.z-Z);if(homeDistance<820||Math.hypot(S.x-regional.x,S.z-regional.z)<690||active)window.FrontierAirportSurfaceTextures?.activate();if(homeDistance<820&&!airport)ensureAirport();
   regionalWorld.update(dt,S);groundCrew?.update(dt,st,S,performance.now()/1000);const weather=c.weather?.()||{};landscape?.update(dt,S,weather,performance.now()/1000);window.FrontierAirportVisuals?.weather(weather);window.FrontierAirportSurfaceTextures?.weather(weather);
   const missionNearby=(!drillDone&&nearDrill())||rescueStage===0&&rescueNear()||rescueStage===1&&nearDelivery();
   rescue.hidden=active||!ready()||!missionNearby;
   missionHint.hidden=rescue.hidden;
   missionHint.textContent=!drillDone&&nearDrill()?'تمرين إطفاء افتراضي · اضغط لإكمال المهمة':rescueStage===0?'مساعدة المسافرين · استلم حقيبة الخدمات':'سلّم حقيبة الخدمات عند نقطة الانتظار';
   const drillMarker=regionalWorld.group?.getObjectByName('Fictional fire training marker');if(drillMarker){drillMarker.visible=!drillDone}
   shop.hidden=!nearShop()||!menu.hidden;if(!menu.hidden){if(!nearShop())menu.hidden=true;else refreshShop()}
   const boardAction=currentBoardAction();board.hidden=boardAction==='none'||!picker.hidden;if(!picker.hidden&&boardAction!=='board')picker.hidden=true;
   if(boardAction!==lastBoardAction){lastBoardAction=boardAction;board.title=boardAction==='collect'?'استلام بطاقة صعود اللعبة':boardAction==='needPass'?'تحتاج بطاقة صعود من كاونتر التسجيل':boardAction==='verify'?'تأكيد بطاقة الرحلة عند البوابة':boardAction==='needVerify'?'تحتاج تأكيد بطاقة الرحلة':'ركوب الطائرة';board.setAttribute('aria-label',board.title);
    board.innerHTML=boardAction==='collect'||boardAction==='needPass'||boardAction==='verify'||boardAction==='needVerify'?(c.icon('key')||c.icon('door-enter')||c.icon('plane')):(c.icon('plane')||c.icon('door-enter'))}
   if(airport){airport.visible=homeDistance<930;const now=performance.now()/1000;if(airport.visible)Terminal?.update(airport,dt,st.atGate&&!st.taxi,now,S,st.doorProgress,c.doorPeople?.()||[],gateVerified,st);else Terminal?.suspend?.(airport,now)}plane.visible=active||Math.hypot(S.x-st.x,S.z-st.z)<850;
   if(!active)return false;
   if(S.dead||!window.frontierPlaying){st=gateFresh();boardingPass=false;gateVerified=false;pose();leave(true);return false}
   chatBtn.hidden=!!cinematic;comfortBtn.hidden=!!cinematic;filmSkip.hidden=!film;serviceButton.hidden=!!cinematic||!['passenger','crew'].includes(role);parkBtn.hidden=role!=='captain'||!st.grounded||st.speed>.5||st.atRegional||st.atGate||st.parkingRegional||st.parkingHome||(!atRegional(st.x,st.z)&&!(origin==='regional'&&rectSigned(site,st.x,st.z)<=0));
   if(boarding){
    if(cinematic){cinematic.elapsed=(performance.now()-cinematic.started)/1000;if(cinematic.elapsed>=30)finishCinema();else{const shot=boardingScene(cinematic.elapsed);walkX=shot.x;walkZ=shot.z;walkYaw=shot.yaw;walkSpeed=cinematic.elapsed<23?.65:0;const local=new T.Vector3(shot.x,shot.y,shot.z).applyQuaternion(plane.quaternion).add(plane.position);S.x=local.x;S.y=local.y;S.z=local.z;S.vy=0;S.grounded=true;S.fa=S.face=st.heading+shot.yaw;player.position.copy(local);player.rotation.y=S.fa;player.visible=true;c.animateBoarding?.(performance.now()/1000,cinematic.elapsed<23,dt,local.y);el('flightPhase').textContent=shot.phase+' · '+Math.ceil(30-cinematic.elapsed);pilotBtn.hidden=true;taxiBtn.hidden=true;const welcomeLine=cinematic.elapsed>=7&&cinematic.elapsed<16?{name:'طاقم الضيافة',line:'حياكم الله على متن رحلتنا. تفضلوا واستمتعوا بتجربة الضيافة.'}:null;if(welcomeLine&&!lastBoardingWelcome){lastBoardingWelcome=true;say(welcomeLine,true)}showSpeech(welcomeLine);return true}}
    if(!boarding)return true;if(autoTrip&&!S.paused){autoFlightStep(st,dt,autoTrip,ground);pose(dt);progressJourney()}exitBtn.disabled=!st.grounded||st.speed>1||st.taxi||st.parkingRegional||st.parkingHome;
    const j=c.walkInput?.()||{x:0,y:0},f=clamp((j.y||0)+down('up','KeyW','ArrowUp')-down('down','KeyS','ArrowDown'),-1,1),r=clamp((j.x||0)+down('right','KeyD','ArrowRight')-down('left','KeyA','ArrowLeft'),-1,1);
    const before={x:walkX,z:walkZ};walkX+=dt*1.65*(Math.sin(walkYaw)*f+Math.cos(walkYaw)*r);walkZ+=dt*1.65*(Math.cos(walkYaw)*f-Math.sin(walkYaw)*r);
    const pos=interiors.resolveWalk({x:walkX,z:walkZ},before,localPeers());walkX=pos.x;walkZ=pos.z;walkSpeed=Math.hypot(walkX-before.x,walkZ-before.z)/Math.max(dt,.001);showSpeech(manualSpeech&&manualSpeech.until>performance.now()?manualSpeech:interiors.speak(walkX,walkZ,st,performance.now()));
    const local=new T.Vector3(walkX,3.52,walkZ).applyQuaternion(plane.quaternion).add(plane.position);S.x=local.x;S.y=local.y;S.z=local.z;S.vy=0;S.grounded=true;player.position.copy(local);player.visible=false;
    pilotBtn.hidden=role!=='captain'||walkZ<16.2;taxiBtn.hidden=true;el('flightPhase').textContent=walkZ>=16.2?'COCKPIT':'CABIN';return true;
   }
   const input={turn:down('right','KeyD','ArrowRight')-down('left','KeyA','ArrowLeft'),pitch:down('up','KeyW','ArrowUp')-down('down','KeyS','ArrowDown'),power:down('plus','KeyE')-down('minus','KeyQ')};
   if(role==='captain'&&(!st.landing||!st.grounded))st.brake=!!down('brake','Space');
   if(!S.paused){if(autoTrip)autoFlightStep(st,dt,autoTrip,ground);else step(st,dt,input,ground)}
   if(!boarding&&role!=='captain'&&!departureFilmed&&st.taxi&&!film){departureFilmed=true;startFilm('departure')}
   if(!boarding&&role!=='captain'&&!airFilmed&&!st.grounded&&!film){airFilmed=true;startFilm('flight')}
   if(film&&performance.now()-film.start>=11000)stopFilm();filmSkip.hidden=!film;
   progressJourney();pose(dt);S.x=st.x;S.z=st.z;S.y=st.y+4.2;S.fa=st.heading;S.yaw=wrap(st.heading+Math.PI);S.vy=0;S.grounded=st.grounded;player.position.set(S.x,S.y,S.z);player.visible=false;
   const phase=st.grounded?((st.atGate||st.atRegional)?(st.taxi?(st.doorProgress>0?'DOOR':'TAXI'):'GATE'):st.speed<1?'PARK':st.speed>=30?'ROTATE':'TAXI'):(st.landing?'APPROACH':'FLIGHT');
   if(lastPhase!==phase){lastPhase=phase;el('flightPhase').textContent=phase}
   if(role==='passenger'&&phase!==lastPhaseAnnounced){lastPhaseAnnounced=phase;const line=phase==='DOOR'?'أهلاً بكم، نتمنى لكم رحلة ممتعة داخل عالم اللعبة.':phase==='FLIGHT'?'يمكنكم الاستمتاع بمشاهد الغيوم واختيار الضيافة.':phase==='APPROACH'?'نقترب من وجهتكم. شكراً لرفقتكم.':null;if(line){manualSpeech={name:'طاقم الضيافة',line,until:performance.now()+5500};say(manualSpeech,true)}}
   const speechNow=performance.now();
   if(manualSpeech&&speechNow<manualSpeech.until)showSpeech(manualSpeech);else if(view===1||view===4){if(speechNow-coPilotSpeech>18000){coPilotSpeech=speechNow;coPilotCaption={name:'مساعد الطيار',line:st.grounded?'نحن على الأرض، اللوحة تعرض حركة الطائرة.':'المنظر من القمرة جميل، وجهتنا '+destination(st.destination).name};say(coPilotCaption,true)}showSpeech(speechNow-coPilotSpeech<3800?coPilotCaption:null)}
   else if(view===2||view===3)showSpeech(interiors?.speak(0,2,st,speechNow));else showSpeech(null);
   el('flightSpeed').textContent=Math.round(st.speed*3.6);el('flightAlt').textContent=Math.max(0,Math.round(st.y-groundHeight));el('flightThrottle').textContent=Math.round(st.throttle*100)+'%';el('flightHeading').textContent=String(Math.round((st.heading*180/Math.PI+360)%360)).padStart(3,'0')+'°';el('flightPower').style.width=(st.throttle*100)+'%';
   taxiBtn.hidden=!st.atGate&&!st.atRegional;taxiBtn.classList.toggle('on',!!st.taxi);gearBtn.classList.toggle('on',st.gear);landBtn.classList.toggle('on',st.landing);landBtn.disabled=st.grounded;exitBtn.disabled=!st.grounded||st.speed>1||st.taxi||st.parkingRegional||st.parkingHome;
   return true;
  }
  function camera(dt){
   if(!active)return false;
   if(interiors){const weather=c.weather?.()||{},dest=destination(st.destination);interiors.setExperience({...preferences,weatherLight:Number.isFinite(weather.light)?weather.light:.9,weather:(weather.rain||0)>.4?'ممطر':(weather.snow||0)>.4?'ثلوج':(weather.light??.9)<.4?'ليلي':'مستقر',destination:dest.name,distance:Math.round(Math.hypot(st.x-dest.x,st.z-dest.z)),progress:mission?.arrived?1:clamp(1-Math.hypot(st.x-dest.x,st.z-dest.z)/tripStartDistance,0,1),service:seatService,serviceKind:seatServiceKind,flightPhase:lastPhase})}
   if(film&&!cinematic&&interiors){const shot=flightFilmShot((performance.now()-film.start)/1000,film.stage);interiors.apply(plane,0,st,performance.now(),false,null,[],role);for(const o of plane.children)if(o.userData.innerHide)o.visible=true;cam.position.copy(new T.Vector3(...shot.eye).applyQuaternion(plane.quaternion).add(plane.position));cam.up.set(0,1,0);cam.lookAt(new T.Vector3(...shot.look).applyQuaternion(plane.quaternion).add(plane.position));cam.near=normalNear;cam.fov=shot.fov;cam.updateProjectionMatrix();filmCaption.textContent=shot.label;player.visible=false;return true}
   if(cinematic&&interiors){const shot=boardingScene(cinematic.elapsed);interiors.apply(plane,1,st,performance.now(),true,{x:shot.x,z:shot.z},localPeers(),role);for(const o of plane.children)if(o.userData.innerHide)o.visible=shot.outside;cam.position.copy(new T.Vector3(...shot.eye).applyQuaternion(plane.quaternion).add(plane.position));cam.up.set(0,1,0);cam.lookAt(new T.Vector3(...shot.look).applyQuaternion(plane.quaternion).add(plane.position));cam.near=.075;cam.fov=68;cam.updateProjectionMatrix();player.visible=cinematic.elapsed<27;return true}
   if(boarding&&interiors){
    interiors.apply(plane,1,st,performance.now(),true,{x:walkX,z:walkZ},localPeers(),role);for(const o of plane.children)if(o.userData.innerHide)o.visible=false;
    const eye=new T.Vector3(walkX,5.10,walkZ).applyQuaternion(plane.quaternion).add(plane.position),dir=new T.Vector3(Math.sin(walkYaw)*Math.cos(walkTilt),Math.sin(walkTilt),Math.cos(walkYaw)*Math.cos(walkTilt)).applyQuaternion(plane.quaternion);cam.position.copy(eye);cam.up.set(0,1,0);cam.lookAt(eye.clone().add(dir));if(cam.fov!==72||cam.near!==.075){cam.fov=72;cam.near=.075;cam.updateProjectionMatrix()}
   }else if(interiors){
    const v=interiors.camera(T,view,lookPan,lookTilt);interiors.apply(plane,view,st,performance.now(),false,null,[],role);
    for(const o of plane.children)if(o.userData.innerHide)o.visible=!insideMode(view);
    const eye=v.eye.applyQuaternion(plane.quaternion).add(plane.position),target=v.look.applyQuaternion(plane.quaternion).add(plane.position);
    if(lastView!==view||view>0)cam.position.copy(eye);else cam.position.lerp(eye,Math.min(1,dt*8));
    cam.up.set(0,1,0);if(insideMode(view))cam.up.applyQuaternion(plane.quaternion);cam.lookAt(target);
    const near=insideMode(view)?.075:normalNear;if(cam.fov!==v.fov||cam.near!==near){cam.fov=v.fov;cam.near=near;cam.updateProjectionMatrix()}lastView=view;
   }else{const v=new T.Vector3(0,view?5.25:15,view?18.5:-42).applyQuaternion(plane.quaternion).add(plane.position);cam.position.lerp(v,Math.min(1,dt*8));cam.lookAt(plane.position.x,plane.position.y+4.8,plane.position.z)}
   if(clouds){
    const weather=c.weather?.()||{light:.9,cover:.35};const density=clouds.update(st.x,st.y,st.z,weather.light,weather.cover);
    if(scene.fog&&density>.001){scene.fog.near=lerp(scene.fog.near,4,density);scene.fog.far=lerp(scene.fog.far,100,density);const c0=clamp(weather.light,.23,1);scene.fog.color.lerp(new T.Color(.89*c0,.93*c0,c0),density*.82)}
    panel.dataset.cloud=String(density>.28);
   }
   player.visible=false;return true;
  }

  return {get airport(){return airport},regionalWorld,plane,update,camera,enter,chooseRole,leave,get role(){return role},get modal(){return !picker.hidden||!menu.hidden||!rating.hidden||!comfort.hidden},collidePeople:(p,r,from)=>airport&&Terminal?.peopleCollision?.(airport,p,r,from),protectGate:(p,r,from)=>Terminal?.protectPlayerGate?.(p,r,from,gateVerified&&st.atGate),get active(){return active},get boarding(){return boarding},get interiorView(){return active&&!film&&(boarding||insideMode(view))},get view(){return view},get preferences(){return {...preferences}},get filming(){return !!film},get interiors(){return interiors},get walking(){return boarding&&!cinematic},get walkSpeed(){return walkSpeed},get walkYaw(){return walkYaw},get state(){return st}};
 }
 window.FrontierAirport={site,regional,DESTINATIONS,regionalStreamer,grade,contains,runway,signed,surface,collide,onBridge,protectBridge,protectFence,sheltered,weatherShelters,cameraClip,fresh,gateFresh,step,autoFlightStep,ROLES,geometry,animatePlaneVisual,flightFilmShot,build,create,boardingAction,boardingScene,parkedExit,groundHeight,MAX_ALT};
})();
