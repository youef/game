/* A walkable terminal, raised boarding bridge, and independent passenger queues. */
(function(){
 const BASE=4.26,DECK=7.56,gate={x:-755.8,z:-588,doorX:-758.2,doorZ:-572.7,entryX:-832,entryZ:-550};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 function surface(x,z){
  if(Math.abs(z-gate.doorZ)<2.12&&x>=-806&&x<=gate.doorX+.15)return BASE+(DECK-BASE)*clamp((x+806)/14,0,1);
  return null;
 }
 const walls=[
  [-809,-578.5,29,.24],[-809,-521.5,29,.24],
  [-823.5,-565.5,.24,25],[-823.5,-534.5,.24,25],
  [-794.5,-575.8,.24,5.4],[-794.5,-546.5,.24,47.6],
  [-811,-625,14,13],
  [-776.5,gate.doorZ-2.15,35,.13],[-776.5,gate.doorZ+2.15,35,.13]
 ];
 function collide(p,r){
  // The thin elevated bridge side walls do not block pedestrians under the bridge.
  for(let i=0;i<walls.length;i++){
   if(i>=7&&surface(p.x,p.z)==null)continue;
   const [x,z,w,d]=walls[i],dx=p.x-x,dz=p.z-z,a=w/2+r-Math.abs(dx),b=d/2+r-Math.abs(dz);
   if(a>0&&b>0){if(a<b)p.x+=dx<0?-a:a;else p.z+=dz<0?-b:b}
  }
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
 function build(T,parent,doc){
  const g=new T.Group();g.name='Terminal and boarding gate A1';parent.add(g);
  const m=(c,r=.6,e=0)=>new T.MeshStandardMaterial({color:c,roughness:r,emissive:e});
  const pearl=m(0xd8dfe0),floor=m(0xbec5c7,.82),blue=m(0x17374e),glass=new T.MeshStandardMaterial({color:0x9bc6dd,transparent:true,opacity:.20,roughness:.18,depthWrite:false,side:T.DoubleSide}),grey=m(0x728691),chrome=m(0xa9bdc9,.34),wood=m(0xac9677),navy=m(0x263c59),lit=new T.MeshBasicMaterial({color:0xf0f8ff});
  const mesh=(p,geo,mat,x,y,z)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;p.add(o);return o};
  const box=(p,w,h,d,mat,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),mat,x,y,z);
  const b=(...a)=>box(g,...a);
  b(29,.09,57,floor,-809,BASE-.045,-550);
  b(30,.6,59,blue,-809,BASE+9.5,-550);
  // Transparent shell, real west entrance and east gate opening.
  for(let i=0;i<6;i++){const [x,z,w,d]=walls[i];b(w,7.8,d,glass,x,BASE+3.9,z)}
  for(const z of [-578.5,-521.5])for(let x=-823;x<=-795;x+=4)b(.32,8.9,.32,chrome,x,BASE+4.45,z);
  for(const x of [-823.5,-794.5])for(let z=-578;z<=-522;z+=4.4){
   if(x===-823.5&&Math.abs(z+550)<4)continue;if(x===-794.5&&Math.abs(z-gate.doorZ)<3)continue;b(.30,9,.30,chrome,x,BASE+4.5,z);
  }
  // West canopy, arrival doors and unmistakable departure signage.
  b(9,.35,15,pearl,-826.2,BASE+4.3,-550);
  for(const z of [-557,-543])b(.45,4.3,.45,chrome,-829.8,BASE+2.1,z);
  b(.25,4.2,7,glass,-823.55,BASE+2.1,-557.0);b(.25,4.2,7,glass,-823.55,BASE+2.1,-543.0);
  // Check-in counters on one side of the concourse.
  for(let j=0;j<5;j++){const z=-534-j*5;b(2.2,1.04,3.45,wood,-817,BASE+.52,z);b(2.3,.12,3.52,pearl,-817,BASE+1.1,z);b(.35,.55,.95,blue,-817.44,BASE+1.50,z);b(.11,.41,.77,lit,-817.21,BASE+1.52,z)}
  for(const z of [-537,-545,-555])for(const x of [-800,-804]){b(2.7,.15,.57,navy,x,BASE+.45,z);b(2.7,.64,.12,navy,x,BASE+.78,z-.29);for(const u of [-1,1])b(.12,.45,.10,chrome,x+u*1.18,BASE+.22,z)}
  for(let z=-574;z<-523;z+=7)b(19,.045,.09,lit,-809,BASE+8.85,z);
  b(17,.05,.23,blue,-813.8,BASE+.01,-550);
  // Sloped access ramp inside the concourse, then the level telescoping boarding bridge.
  const len=14,dy=DECK-BASE;
  const ramp=b(Math.hypot(len,dy),.12,4.2,floor,-799,BASE+dy/2-.06,gate.doorZ);ramp.rotation.z=Math.atan2(dy,len);
  const bridgeW=-758.2+794;
  b(bridgeW,.16,4.2,floor,(-794-758.2)/2,DECK-.08,gate.doorZ);
  b(bridgeW,.24,4.5,blue,(-794-758.2)/2,DECK+2.75,gate.doorZ);
  for(const side of [-1,1]){
   b(bridgeW,2.57,.12,glass,(-794-758.2)/2,DECK+1.3,gate.doorZ+side*2.1);
   for(let x=-793;x<-758;x+=3.1)b(.13,2.75,.13,chrome,x,DECK+1.37,gate.doorZ+side*2.1);
  }
  for(const x of [-790,-772])for(const z of [gate.doorZ-1.4,gate.doorZ+1.4])b(.32,dy,.32,chrome,x,BASE+dy/2,z);
  // Gate podium and apron markings.
  b(1.4,1.2,1,blue,-798,DECK+.6,gate.doorZ-1.7);
  if(doc){
   function label(t,x,y,z,w,h,rot=0){const c=doc.createElement('canvas');c.width=768;c.height=144;const ctx=c.getContext('2d');ctx.fillStyle='#102f4d';ctx.fillRect(0,0,768,144);ctx.fillStyle='#ffdf8b';ctx.font='bold 50px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,384,72);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const o=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),x,y,z);o.rotation.y=rot}
   label('مطار مغامرة البر الدولي  |  DEPARTURES',-829.5,BASE+4.1,-550,13,1.7,-Math.PI/2);
   label('تسجيل الركاب  •  CHECK-IN',-817,BASE+3.5,-545,12,1.45,Math.PI/2);
   label('A1   ✈   بوابة الركاب',-798,DECK+2.42,gate.doorZ,6.0,1.0,-Math.PI/2);
  }
  // NPCs are low-detail articulated figures with luggage, visibly queuing and boarding.
  const people=[],colors=[0x435e78,0xb0774d,0x586e5c,0x897987,0xd4c7b5,0x384851],skin=[0xd1a178,0xb98360,0xe7b68d].map(v=>m(v)),pants=m(0x283947),bag=m(0x987852);
  for(let i=0;i<16;i++){
   const p=new T.Group();p.name='Passenger '+(i+1);g.add(p);
   const shirt=m(colors[i%colors.length]);mesh(p,new T.SphereGeometry(.145,12,8),skin[i%3],0,1.52,0);
   mesh(p,new T.CylinderGeometry(.19,.24,.56,10),shirt,0,1.09,0);
   const legs=[];for(const side of [-1,1]){const leg=new T.Group();leg.position.set(side*.09,.81,0);p.add(leg);box(leg,.14,.61,.16,pants,0,-.30,0);box(leg,.15,.11,.25,blue,0,-.61,.05);legs.push(leg);const arm=box(p,.13,.47,.14,shirt,side*.24,1.08,.01);arm.rotation.z=side*.18}
   const suitcase=box(p,.27,.40,.20,bag,.34,.30,-.02);box(p,.07,.13,.05,chrome,.34,.55,-.02);
   people.push({p,legs,delay:i*3.0,phase:i*.47});
  }
  const points=[[-835,-550],[-821,-550],[-813,-550],[-810,-559],[-806,gate.doorZ],[-792,gate.doorZ],[gate.doorX,gate.doorZ]];
  const dist=[0];for(let i=1;i<points.length;i++)dist.push(dist.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  instances.set(parent,{g,people,points,dist,elapsed:0});return g;
 }
 function update(parent,dt,atGate,time){
  const a=instances.get(parent);if(!a)return;
  if(atGate)a.elapsed+=dt;else a.elapsed=0;
  const end=a.dist.at(-1);
  for(let i=0;i<a.people.length;i++){
   const q=a.people[i],progress=atGate?Math.max(0,(a.elapsed-q.delay)*1.48):0,walk=atGate&&a.elapsed>=q.delay;
   q.p.visible=atGate?(!walk||progress<end):i<8;
   if(!q.p.visible)continue;
   let x,z,angle=0;
   if(!walk){x=-831+(i%4)*1.4;z=-545-Math.floor(i/4)*1.3}
   else{let j=1;while(j<a.dist.length-1&&a.dist[j]<progress)j++;const f=clamp((progress-a.dist[j-1])/Math.max(.001,a.dist[j]-a.dist[j-1]),0,1),p=a.points[j-1],r=a.points[j];x=mix(p[0],r[0],f);z=mix(p[1],r[1],f);angle=Math.atan2(r[0]-p[0],r[1]-p[1])}
   q.p.position.set(x,surface(x,z)??BASE,z);q.p.rotation.y=angle;
   for(let j=0;j<2;j++)q.legs[j].rotation.x=walk?Math.sin(time*6.8+q.phase+j*Math.PI)*.40:0;
  }
 }
 window.FrontierTerminal={gate,surface,collide,taxi,build,update,path,length:total};
})();
