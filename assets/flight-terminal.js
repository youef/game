/* A walkable terminal, raised boarding bridge, and independent passenger queues. */
(function(){
 const BASE=4.26,DECK=7.56,gate={x:-755.8,z:-588,doorX:-758.2,doorZ:-572.7,entryX:-832,entryZ:-550,exitX:-832,exitZ:-532};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 // The deck, ramp, visible bridge and collision corridor share exactly the same geometry.
 const BRIDGE={start:-806,join:-794,end:gate.doorX,half:2.10,z:gate.doorZ};
 const level=x=>BASE+(DECK-BASE)*clamp((x-BRIDGE.start)/(BRIDGE.join-BRIDGE.start),0,1);
 function surface(x,z,y){
  if(x<BRIDGE.start||x>BRIDGE.end+.035||Math.abs(z-BRIDGE.z)>BRIDGE.half+.015)return null;
  const h=level(x);
  // A pedestrian walking on the apron beneath the elevated bridge stays on the apron.
  if(Number.isFinite(y)&&y<h-.58)return null;
  return h;
 }
 function onBridge(x,z,y){
  const h=surface(x,z,y);return h!==null&&(!Number.isFinite(y)||y<h+3.4);
 }
 const walls=[
  [-809,-578.5,29,.24],[-809,-521.5,29,.24],
  [-823.5,-565.75,.24,25.5],[-823.5,-541,.24,12],[-823.5,-525.5,.24,7],
  // The gate opening now lines up with the bridge's center, not the edge.
  [-794.5,(-578.5+BRIDGE.z-BRIDGE.half)/2,.24,BRIDGE.z-BRIDGE.half+578.5],
  [-794.5,(BRIDGE.z+BRIDGE.half-521.5)/2,.24,-521.5-(BRIDGE.z+BRIDGE.half)],
  [-811,-625,14,13]
 ];
 function protect(p,r,from=null){
  const safeHalf=Math.max(.35,BRIDGE.half-r-.085),end=BRIDGE.end-r-.06;
  const before=from&&onBridge(from.x,from.z,from.y),entered=onBridge(p.x,p.z,from?.y);
  if(!before&&!entered)return false;
  const x=p.x,z=p.z;
  // Leaving toward the concourse is allowed; lateral exit and the open aircraft end are not.
  if(p.x>=BRIDGE.start-.06||before&&from.x>BRIDGE.start+1){
   p.x=Math.min(p.x,end);
   p.z=clamp(p.z,BRIDGE.z-safeHalf,BRIDGE.z+safeHalf);
   if(before&&p.x<BRIDGE.start&&from.x>BRIDGE.start+1)p.x=BRIDGE.start;
  }
  return x!==p.x||z!==p.z;
 }
 function collide(p,r,from=null){
  let hit=false;
  for(const [x,z,w,d] of walls){
   const dx=p.x-x,dz=p.z-z,a=w/2+r-Math.abs(dx),b=d/2+r-Math.abs(dz);
   if(a>0&&b>0){if(a<b)p.x+=dx<0?-a:a;else p.z+=dz<0?-b:b;hit=true}
  }
  return protect(p,r,from)||hit;
 }
 function cameraClip(tx,tz,ex,ez,y){
  if(!onBridge(tx,tz,y))return 1;
  let k=1;const half=BRIDGE.half-.09,dx=ex-tx,dz=ez-tz;
  if(Math.abs(dz)>1e-6){const edge=BRIDGE.z+Math.sign(dz)*half;const t=(edge-tz)/dz;if(t>=0)k=Math.min(k,t)}
  if(dx>1e-6)k=Math.min(k,(BRIDGE.end-.06-tx)/dx);
  return clamp(k,.045,1);
 }
 const path=[[-755.8,-588],[-755.8,-410]];
 function quad(a,b,c){for(let i=1;i<=30;i++){const t=i/30,u=1-t;path.push([u*u*a[0]+2*u*t*b[0]+t*t*c[0],u*u*a[1]+2*u*t*b[1]+t*t*c[1]])}}
 quad(path.at(-1),[-755.8,-376],[-730,-376]);quad(path.at(-1),[-712,-376],[-712,-400]);
 let total=0;const lengths=[0];for(let i=1;i<path.length;i++){total+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);lengths.push(total)}
 function taxi(s,dt,input){
  if(!s.atGate)return false;
  if(input.power>0||s.taxi)s.taxi=true;
  if(!s.taxi){s.speed=0;return true}
  const desired=s.brake?0:15;s.speed+=clamp(desired-s.speed,-10*dt,4*dt);
  s.taxiDistance=Math.min(total,(s.taxiDistance||0)+s.speed*dt);
  let i=1;while(i<lengths.length-1&&lengths[i]<s.taxiDistance)i++;
  const f=(s.taxiDistance-lengths[i-1])/Math.max(.001,lengths[i]-lengths[i-1]);
  s.x=mix(path[i-1][0],path[i][0],f);s.z=mix(path[i-1][1],path[i][1],f);
  s.heading=Math.atan2(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);s.y=BASE;s.pitch=0;s.bank=0;s.vs=0;s.gear=true;s.throttle=s.speed/42;
  if(s.taxiDistance>=total){s.atGate=false;s.taxi=false;s.speed=0;s.throttle=0;s.heading=Math.PI}
  return true;
 }
 const instances=new WeakMap();
 function build(T,parent,doc,residents=null){
  const g=new T.Group();g.name='Terminal and boarding gate A1';parent.add(g);
  const m=(c,r=.6,e=0)=>new T.MeshStandardMaterial({color:c,roughness:r,emissive:e});
  const pearl=m(0xd8dfe0),floor=m(0xbec5c7,.52),blue=m(0x17374e),glass=new T.MeshStandardMaterial({color:0x9bc6dd,transparent:true,opacity:.20,roughness:.18,depthWrite:false,side:T.DoubleSide}),grey=m(0x728691),chrome=m(0xa9bdc9,.34),wood=m(0xac9677),navy=m(0x263c59,.86),lit=new T.MeshBasicMaterial({color:0xf0f8ff});
  if(doc){
   const tile=doc.createElement('canvas');tile.width=tile.height=128;const ctx=tile.getContext('2d');
   ctx.fillStyle='#dce0df';ctx.fillRect(0,0,128,128);ctx.fillStyle='#c3cbcc';ctx.fillRect(0,0,2,128);ctx.fillRect(0,0,128,2);
   ctx.fillStyle='#f1f4f3';ctx.fillRect(2,2,124,1);ctx.fillRect(2,2,1,124);
   const map=new T.CanvasTexture(tile);map.encoding=T.sRGBEncoding;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(16,30);floor.map=map;
  }
  const mesh=(p,geo,mat,x,y,z)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;p.add(o);return o};
  const box=(p,w,h,d,mat,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),mat,x,y,z);
  const b=(...a)=>box(g,...a);
  b(29,.09,57,floor,-809,BASE-.045,-550);
  b(30,.6,59,blue,-809,BASE+9.5,-550);
  // Transparent shell, real west entrance and east gate opening.
  for(let i=0;i<7;i++){const [x,z,w,d]=walls[i];b(w,7.8,d,glass,x,BASE+3.9,z)}
  for(const z of [-578.5,-521.5])for(let x=-823;x<=-795;x+=4)b(.32,8.9,.32,chrome,x,BASE+4.45,z);
  for(const x of [-823.5,-794.5])for(let z=-578;z<=-522;z+=4.4){
   if(x===-823.5&&(Math.abs(z+550)<4||Math.abs(z+532)<4))continue;if(x===-794.5&&Math.abs(z-gate.doorZ)<3)continue;b(.30,9,.30,chrome,x,BASE+4.5,z);
  }
  // West canopy, arrival doors and unmistakable departure signage.
  b(9,.35,15,pearl,-826.2,BASE+4.3,-550);b(9,.35,12,pearl,-826.2,BASE+4.3,-532);
  for(const z of [-538,-526])b(.33,4.3,.33,chrome,-829.8,BASE+2.1,z);
  for(const z of [-557,-543])b(.45,4.3,.45,chrome,-829.8,BASE+2.1,z);
  b(.25,4.2,7,glass,-823.55,BASE+2.1,-557.0);b(.25,4.2,7,glass,-823.55,BASE+2.1,-543.0);
  // Check-in counters on one side of the concourse.
  for(let j=0;j<4;j++){const z=-565-j*3.6;b(2.2,1.04,3.45,wood,-817,BASE+.52,z);b(2.3,.12,3.52,pearl,-817,BASE+1.1,z);b(.35,.55,.95,blue,-817.44,BASE+1.50,z);b(.11,.41,.77,lit,-817.21,BASE+1.52,z)}
  for(const z of [-537,-545,-555])for(const x of [-800,-804]){b(2.7,.15,.57,navy,x,BASE+.45,z);b(2.7,.64,.12,navy,x,BASE+.78,z-.29);for(const u of [-1,1])b(.12,.45,.10,chrome,x+u*1.18,BASE+.22,z)}
  for(let z=-574;z<-523;z+=7)b(19,.045,.09,lit,-809,BASE+8.85,z);
  b(17,.05,.23,blue,-813.8,BASE+.01,-550);b(17,.05,.23,m(0x238879),-813.8,BASE+.01,-532);
  // Sloped access ramp inside the concourse, then the level telescoping boarding bridge.
  const len=BRIDGE.join-BRIDGE.start,dy=DECK-BASE;
  const ramp=b(Math.hypot(len,dy),.12,4.2,floor,(BRIDGE.start+BRIDGE.join)/2,BASE+dy/2-.06,gate.doorZ);ramp.rotation.z=Math.atan2(dy,len);
  const bridgeW=BRIDGE.end-BRIDGE.join;
  b(bridgeW,.16,4.2,floor,(BRIDGE.join+BRIDGE.end)/2,DECK-.08,gate.doorZ);
  b(bridgeW,.24,4.5,blue,(BRIDGE.join+BRIDGE.end)/2,DECK+2.75,gate.doorZ);
  for(const side of [-1,1]){
   const rail=b(Math.hypot(len,dy),.13,.10,chrome,(BRIDGE.start+BRIDGE.join)/2,BASE+dy/2+.98,BRIDGE.z+side*BRIDGE.half);rail.rotation.z=Math.atan2(dy,len);
   for(let x=BRIDGE.start;x<=BRIDGE.join;x+=2)b(.10,1.05,.10,chrome,x,level(x)+.525,BRIDGE.z+side*BRIDGE.half);
   b(bridgeW,2.57,.12,glass,(BRIDGE.join+BRIDGE.end)/2,DECK+1.3,gate.doorZ+side*2.1);
   for(let x=-793;x<-758;x+=3.1)b(.13,2.75,.13,chrome,x,DECK+1.37,gate.doorZ+side*2.1);
  }
  for(const x of [-790,-772])for(const z of [gate.doorZ-1.4,gate.doorZ+1.4])b(.32,dy,.32,chrome,x,BASE+dy/2,z);
  // Gate podium and apron markings.
  b(1.4,1.2,1,blue,-798,DECK+.6,gate.doorZ-1.7);
  if(doc){
   function label(t,x,y,z,w,h,rot=0){const c=doc.createElement('canvas');c.width=768;c.height=144;const ctx=c.getContext('2d');ctx.fillStyle='#102f4d';ctx.fillRect(0,0,768,144);ctx.fillStyle='#ffdf8b';ctx.font='bold 50px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,384,72);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const o=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),x,y,z);o.rotation.y=rot}
   label('مطار عرعر الدولي  |  ARAR INTERNATIONAL',-829.5,BASE+5.2,-541,21,2.0,-Math.PI/2);
   label('المغادرة · DEPARTURES',-829.5,BASE+3.8,-550,11,1.45,-Math.PI/2);
   label('الوصول والخروج · ARRIVALS / EXIT',-829.5,BASE+3.8,-532,12,1.45,-Math.PI/2);
   label('تسجيل الركاب  •  CHECK-IN',-817,BASE+3.5,-570,12,1.45,Math.PI/2);
   label('A1   ✈   بوابة الركاب',-798,DECK+2.42,gate.doorZ,6.0,1.0,-Math.PI/2);
  }
  // Reuse the actual fully rigged game characters, not primitive mannequin meshes.
  const people=[],bagColors=[0x263b55,0x834c3f,0x687b79,0xcec2a9,0x34343f,0x915d49];
  const colors=['#f7f2e6','#c5b293','#465469','#324e42','#725b48','#7195ac','#382b4a','#d5d7d9'];
  function suitcase(p,i){
   const g=new T.Group();g.position.set(.43,0,-.20);p.add(g);g.name='Rolling suitcase';
   const ABS=new T.MeshStandardMaterial({color:bagColors[i%bagColors.length],roughness:i%3===0?.76:.28,metalness:i%3===0?0:.18});
   const rim=m(0x2a3035,.66),alloy=m(0xa6acac,.29),rubber=m(0x1e2225,.88);
   const shape=new T.Shape(),w=.35,h=.49,r=.065;
   shape.moveTo(-w/2+r,0);shape.lineTo(w/2-r,0);shape.quadraticCurveTo(w/2,0,w/2,r);shape.lineTo(w/2,h-r);shape.quadraticCurveTo(w/2,h,w/2-r,h);shape.lineTo(-w/2+r,h);shape.quadraticCurveTo(-w/2,h,-w/2,h-r);shape.lineTo(-w/2,r);shape.quadraticCurveTo(-w/2,0,-w/2+r,0);
   const geo=new T.ExtrudeGeometry(shape,{depth:.21,bevelEnabled:true,bevelThickness:.025,bevelSize:.02,bevelSegments:2,steps:1});
   mesh(g,geo,ABS,0,.085,-.10);
   for(let j=0;j<4;j++)box(g,.018,.36,.014,rim,-.105+j*.07,.33,.14);
   box(g,.365,.023,.23,rim,0,.14,0);box(g,.365,.023,.23,rim,0,.55,0);
   for(const x of [-.085,.085])box(g,.025,.36,.025,alloy,x,.73,-.08);
   box(g,.23,.047,.07,rim,0,.92,-.08);
   const wheels=[];for(const x of [-.125,.125])for(const z of [-.075,.075]){const wheel=mesh(g,new T.CylinderGeometry(.056,.056,.045,12),rubber,x,.055,z);wheel.rotation.z=Math.PI/2;wheels.push(wheel)}
   return {g,wheels};
  }
  const kinds=['man','woman','man','man','boy','woman','man','man','man','woman','man','girl','man','woman','man','man'];
  for(let i=0;i<16;i++){
   const kind=kinds[i],seed=137+i*7,traditional=i%4!==2;
   const look=kind==='woman'?{shirt:colors[(i+3)%colors.length],outer:'off',scarf:'off'}:traditional?{top:'thobe',shirt:colors[i%colors.length],headwear:i%3===0?'ghutra':i%3===1?'shemagh':'off',outer:'off',scarf:'off'}:{top:i%2?'long':'tee',shirt:colors[i%colors.length],bottom:i%3?'denim':'cargo',pants:'#273747',headwear:'off',outer:'off',scarf:'off'};
   const p=residents?residents.create(kind,seed,look):new T.Group();p.name='Passenger '+(i+1);g.add(p);
   const luggage=suitcase(p,i);if(residents)luggage.g.visible=false;
   people.push({p,luggage,arrival:i>=8,delay:(i%8)*3.5,phase:i*.47,pace:1.15+(i%4)*.10,loaded:false});
  }
  if(residents)for(let i=0;i<3;i++){
   const p=residents.create(i===1?'woman':'man',401+i*17,{shirt:colors[i+2],outer:'off',scarf:'off'});
   p.name='Lounge passenger '+(i+1);p.userData.sit=true;p.userData.airlineSeat={floor:BASE,cushion:BASE+.525};p.position.set(-800-(i%2)*4,BASE,-537-Math.floor(i/2)*8);g.add(p);
   const luggage=suitcase(p,i+16);luggage.g.position.set(.69,0,.38);luggage.g.visible=false;
   people.push({p,luggage,seated:true,phase:i*.83,pace:0,loaded:false});
  }
  const dep=[[-835,-550],[-821,-550],[-813,-550],[-810,-559],[-806,gate.doorZ-.65],[-792,gate.doorZ-.65],[gate.doorX,gate.doorZ-.65]];
  const arr=[[gate.doorX,gate.doorZ+.65],[-792,gate.doorZ+.65],[-806,gate.doorZ+.65],[-811,-562],[-813,-544],[-811,-532],[-824,-532],[-835,-532]];
  const depWait=dep.slice(0,4),arrHall=arr.slice(3);
  function route(points){const dist=[0];for(let i=1;i<points.length;i++)dist.push(dist.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));return {points,dist,end:dist.at(-1)}}
  instances.set(parent,{g,people,residents,dep:route(dep),arr:route(arr),depWait:route(depWait),arrHall:route(arrHall),elapsed:0,wasGate:null});return g;
 }
 function update(parent,dt,atGate,time,viewer=null){
  const a=instances.get(parent);if(!a)return;
  if(a.wasGate!==atGate){a.elapsed=0;a.wasGate=atGate}
  a.elapsed+=dt;
  const candidates=[];
  for(const q of a.people){
   if(q.seated){const {x,y,z}=q.p.position;q.distance=viewer?Math.hypot(x-viewer.x,z-viewer.z,y-viewer.y):0;if(q.distance<70)candidates.push(q);continue}
   const route=q.arrival?(atGate?a.arr:a.arrHall):(atGate?a.dep:a.depWait);
   const clock=(a.elapsed+120-q.delay)%120,walk=clock<route.end/q.pace,progress=Math.min(route.end,clock*q.pace);
   if(!walk){q.p.visible=false;continue}
   let j=1;while(j<route.dist.length-1&&route.dist[j]<progress)j++;
   const f=clamp((progress-route.dist[j-1])/Math.max(.001,route.dist[j]-route.dist[j-1]),0,1),p=route.points[j-1],r=route.points[j];
   const x=mix(p[0],r[0],f),z=mix(p[1],r[1],f),y=surface(x,z)??BASE;
   q.p.position.set(x,y,z);const target=Math.atan2(r[0]-p[0],r[1]-p[1]),angle=target-q.p.rotation.y;q.p.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*9);
   const distance=viewer?Math.hypot(x-viewer.x,z-viewer.z,y-viewer.y):0;q.distance=distance;q.p.visible=true;
   if(distance<70)candidates.push(q);
  }
  // Match the existing pedestrian budget: 8 nearby mobile characters, 16 desktop.
  const limit=window.frontierMobile?8:16,keep=new Set(candidates.sort((p,q)=>(p.distance-(p.loaded?6:0))-(q.distance-(q.loaded?6:0))).slice(0,limit));
  for(const q of a.people){
   const show=keep.has(q);q.loaded=show;
   if(a.residents){a.residents.animate(q.p,show?q.pace:0,time,q.phase,show?q.distance:100,0);q.luggage.g.visible=show&&!!q.p.userData.motion}
   else q.p.visible=show;
   if(show)for(const wheel of q.luggage.wheels)wheel.rotation.x+=dt*q.pace/.056;
  }
 }

 window.FrontierTerminal={gate,BRIDGE,surface,onBridge,protect,collide,cameraClip,taxi,build,update,path,length:total};
})();
