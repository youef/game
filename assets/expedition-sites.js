// The same site data drives scenery, proximity prompts, traversal and the map.
window.createExpeditionSites=function({T,scene,S,peaks,trailX,hAt,sites,OB}){
 const lists=[],walls=[],gates=[],lines=[],chests=[],cache=new Map(),rooms=new Map();
 const boxGeo=new T.BoxGeometry(),stoneGeo=new T.DodecahedronGeometry(1,0);
 const drumGeo=new T.CylinderGeometry(1,1,1,16),hullGeo=new T.SphereGeometry(1,20,12);
 const sand=0xb98961,iron=0x38474a,wood=0x745039,cream=0xd6c4a2,orange=0xe46e31,
   gold=0xf0b854,glass=0x2d6571,light=0x65ffde,dark=0x18262c;
 // Tileable grain for ochre masonry, streaked timber and worn paint.
 const maps={};
 for(const type of ['stone','wood','metal']){
  const n=128,pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=i*Math.PI/64,y=j*Math.PI/64;
   const wave=type==='wood'?21*Math.sin(y*14+Math.sin(x*2)+1.6*Math.sin(y*3)):
    type==='stone'?13*Math.sin(x*5+Math.sin(y*4))*Math.cos(3*y):5*Math.cos(x*24);
   const c=Math.round(207+wave+Math.random()*26);
   pixels.set([c,c,c,255],(j*n+i)*4);
  }
  const t=maps[type]=new T.DataTexture(pixels,n,n,T.RGBAFormat);
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);t.needsUpdate=true;
 }
 function material(color){
  if(!cache.has(color)){
   const metal=[iron,dark,glass,gold,orange].includes(color);
   const map=maps[metal?'metal':color===wood?'wood':'stone'];
   cache.set(color,color===light?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({
    color,map,bumpMap:map,bumpScale:metal?.008:.046,metalness:metal?.38:.015,roughness:metal?.43:.91
   }));
  }
  return cache.get(color);
 }
 function part(g,geo,c,x,y,z,w,h,d,rz=0){
  const m=new T.Mesh(geo,material(c));m.scale.set(w,h,d);m.position.set(x,y,z);
  m.rotation.z=rz;m.castShadow=c!==light;m.receiveShadow=true;g.add(m);return m;
 }
 const box=(g,c,...args)=>part(g,boxGeo,c,...args);
 function site(name,x,z,range=185){
  const g=new T.Group();g.position.set(x,hAt(x,z),z);scene.add(g);g.visible=false;
  const p={name,x,z,y:g.position.y,g,range};lists.push(p);return p;
 }
 function crate(g,x,y,z){
  const a=new T.Group();g.add(a);a.position.set(x,y,z);
  for(let i=0;i<4;i++)box(a,wood,0,.09+.155*i,0,1.32,.15,.78);
  for(const side of [-1,1]){
   box(a,iron,0,.07,side*.395,1.36,.085,.04);
   for(const x of [-.59,.59])box(a,iron,x,.36,side*.39,.09,.55,.05);
   part(a,drumGeo,gold,side*.42,.69,0,.085,.22,.085);
  }
  part(a,drumGeo,light,0,1.11,0,.095,.19,.095,Math.PI/4);
  box(a,iron,0,.68,0,1.38,.16,.82);
  for(const k of [-1,1])box(a,gold,k*.42,.39,0,.09,.79,.84);
  box(a,light,0,.45,.43,.31,.14,.045);
  return a;
 }
 function treasure(p,x,z){
  p.chest=crate(p.g,x,0,z);p.cx=p.x+x;p.cz=p.z+z;chests.push(p);
 }
 function wall(p,x,z,w,d,h,c){
  const a={x:p.x+x,z:p.z+z,w,d,h};
  walls.push(a);box(p.g,c,x,h/2-.15,z,w,h+.3,d);
  box(p.g,cream,x,h-.06,z,w+.045,.12,d+.045);
 }
 // Batch fixed details per local group. Moving chests and lights stay independent.
 function batch(group){
  const pairs=new Map();
  for(const m of group.children){
   if(!m.isMesh||m.isInstancedMesh)continue;
   const key=m.geometry.uuid+m.material.uuid;
   if(!pairs.has(key))pairs.set(key,[]);
   pairs.get(key).push(m);
  }
  for(const parts of pairs.values()){
   if(parts.length<3)continue;
   const a=parts[0],mesh=new T.InstancedMesh(a.geometry,a.material,parts.length);
   mesh.frustumCulled=false;mesh.castShadow=a.castShadow;mesh.receiveShadow=true;
   parts.forEach((m,i)=>{m.updateMatrix();mesh.setMatrixAt(i,m.matrix);group.remove(m)});
   group.add(mesh);
  }
 }
 const village=site('قرية السراب',...sites[0].slice(0,2),260);
 // Broken mudbrick courtyards. A clear central aisle leads to the cache.
 for(const k of [-1,1])for(let i=0;i<3;i++){
  const x=k*13,z=(i-1)*15,g=village.g;
  wall(village,x,z-4,9,.55,2.55,sand);
  wall(village,x+4.25*k,z,.5,8,2.55,sand);
  wall(village,x-4.25*k,z-2,.5,4,1.38,sand);
  wall(village,x+2*k,z+4,5,.5,1.15+i*.41,sand);
  for(let t=0;t<=i+1;t++)box(g,wood,x+3*k,2.65,z-3+t*1.15,3,.16,.19);
  for(const u of [-1,1])box(g,wood,x+u,1.14,z-3.65,.13,2.3,.13);
  box(g,wood,x,2.22,z-3.64,2.4,.18,.23);
  if(i===2)box(g,wood,x,1.12,z-3.63,1.8,2.15,.07);
 }
 for(const k of [-1,1]){
  wall(village,k*4,8,5,.55,1.12,sand);
  box(village.g,wood,k*1.17,1.21,-5,.18,2.6,.18);
 }
 box(village.g,wood,0,2.44,-5,3.2,.23,.25);
 treasure(village,0,-5);
 // Open-ended parallel training walls north of the village cache.
 for(const k of [-1,1])wall(village,k*2.35,-15,.5,10,k<0?2.28:2.6,sand);
 // West of the training lane: pipe and slatted fence. East: slide gate.
 part(village.g,drumGeo,iron,-5,2.25,-16,.15,4.5,.15);
 for(let j=0;j<8;j++)part(village.g,drumGeo,gold,-5,.35+j*.55,-16,.18,.06,.18);
 for(let j=0;j<=14;j++)box(village.g,wood,-7+j*.28,1.08,-22,.24,2.16,.16);
 for(const y of [.45,1.83])box(village.g,iron,-5,y,-22,4.3,.12,.25);
 walls.push({x:village.x-5,z:village.z-22,w:4.3,d:.25,h:2.16});
 for(const k of [-1,1])box(village.g,iron,5+k*1.65,.75,-15,.18,1.5,.2);
 for(let j=0;j<11;j++)box(village.g,j%2?dark:gold,3.5+j*.3,1.23,-15,.3,.38,.24);
 const base=site('قاعدة الرادار',sites[1][0],sites[1][1]);
 base.type='base';gates.push(base);
 box(base.g,iron,0,.06,0,4,.14,3);
 for(let i=-5;i<6;i++)box(base.g,i%2?dark:gold,i*.31,.145,1.2,.31,.03,.27);
 box(base.g,light,0,.15,-.95,2.3,.04,.065);
 for(const k of [-1,1]){
  wall(base,k*4,0,.58,6,1.45,iron);
  box(base.g,iron,k*2.35,2,-2,.19,4,.19);
  box(base.g,light,k*2.35,4,-2,.2,.22,.2);
 }
 part(base.g,drumGeo,iron,0,3.25,-4,.14,6.5,.14);
 const dish=part(base.g,hullGeo,cream,0,6.1,-4,2.1,.34,2.1,.76);
 dish.rotation.x=.25;OB.push([base.x,base.z-4,.45]);
 for(const p of peaks){
  const a=site('كهف '+p.name,trailX(p,63)-6,p.z+63);
  a.type='cave';gates.push(a);
  box(a.g,dark,0,1.42,-1,3.85,3.6,.48);
  for(let i=0;i<=8;i++){
   const t=i*Math.PI/8;
   part(a.g,stoneGeo,i%2?sand:wood,2.6*Math.cos(t),.4+3.35*Math.sin(t),-.8,1.25,1.75,2.05,t);
  }
  OB.push([a.x,a.z-1.15,1.46]);
  const at=d=>{const x=trailX(p,d)+5,z=p.z+d;return new T.Vector3(x,hAt(x,z),z)};
  const from=at(176),to=at(8),g=new T.Group(),points=[];
  for(let d=8;d<=176;d+=2){
   const v=at(d);v.y+=1.03;points.push(v);
   if((d-8)%12===0){
    box(g,iron,v.x,v.y-.65,v.z,.12,1.6,.12);
    box(g,orange,v.x,v.y+.1,v.z,.2,.24,.2);
    box(g,light,v.x,v.y+.26,v.z,.14,.08,.14);
   }
  }
  g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),168,.065,6,false),material(gold)));
  scene.add(g);g.visible=false;
  lines.push({from,to,at,g,name:'حبل '+p.name,x:from.x,z:from.z});
 }
 for(const l of lines)batch(l.g);
 const ship=site('حطام السفينة',-258,340,135);
 const wreck=new T.Group();ship.g.add(wreck);wreck.rotation.z=-.28;
 part(wreck,hullGeo,wood,0,.67,-2,3.1,1.85,8);
 box(wreck,wood,0,2.22,-2,4.5,.25,10);
 box(wreck,iron,0,3.1,-4,3.2,1.8,3);
 box(wreck,glass,0,3.42,-2.48,2.75,.64,.06);
 for(const k of [-1,1])for(let i=-3;i<=2;i++)
  box(wreck,cream,k*2.1,2.71,i*1.7-1,.09,.9,.09);
 part(wreck,drumGeo,wood,-1,3.52,-1,.085,5.65,.085);
 part(ship.g,drumGeo,orange,0,.23-ship.y,7,.54,.67,.54);
 box(ship.g,light,0,.65-ship.y,7,.19,.24,.19);
 treasure(ship,0,7);
 // Keep the recovery buoy and chest accessible from the bow.
 for(const z of [-6,-3,0,2.7])OB.push([ship.x,ship.z+z,2.36]);
 batch(wreck);
 const crash=site('حطام الطائرة',sites[2][0],sites[2][1],230);
 const jet=new T.Group();crash.g.add(jet);jet.rotation.z=-.16;jet.rotation.x=.13;
 part(jet,hullGeo,cream,0,1.03,-1,1.53,1.58,7.6);
 part(jet,hullGeo,glass,0,1.68,3.3,1.28,1.19,2.34);
 box(jet,iron,0,1.1,0,18,.26,2.85);
 for(const k of [-1,1]){
  box(jet,orange,k*8,1.1,0,.94,.28,2.88);
  part(jet,drumGeo,dark,k*3.5,.92,.6,.85,3.3,.85).rotation.x=Math.PI/2;
  box(jet,orange,k*1.5,1,-2,.11,1.32,.36);
 }
 box(jet,orange,0,2.62,-6,.32,3.32,2.86).rotation.x=-.45;
 box(jet,cream,0,2.7,-6,7,.24,1.68);
 treasure(crash,0,9);
 batch(jet);
 for(const p of lists)batch(p.g);
 const debris=[-4,-1,2,4.5].map(d=>{const o=[0,0,1.66];OB.push(o);return {o,d}});
 let slot=-1;
 // Shared 20 minute windows. Keep the current wreck in place during a visit.
 const index=n=>{let a=Math.imul(n^(n>>>16),0x45d9f3b);return ((a^(a>>>16))>>>0)%(sites.length-2)};
 function relocate(){
  const n=Math.floor(Date.now()/1200000);
  if(n===slot||slot>=0&&Math.hypot(S.x-crash.x,S.z-crash.z)<120)return;
  slot=n;
  // Alternate disjoint sets, so consecutive slots cannot repeat a pad.
  const parity=n%2,id=parity+2*(index(n)%Math.floor((sites.length-1-parity)/2));
  const [x,z]=sites[2+id];
  Object.assign(crash,{x,z,y:hAt(x,z),cx:x,cz:z+9});crash.g.position.set(x,crash.y,z);
  for(const {o,d} of debris){o[0]=x;o[1]=z+d}
 }
 relocate();
 const tower={type:'tower',name:'غرفة البرج',get x(){return window.landmarkLift?.x},get z(){return window.landmarkLift?.z}};
 function interior(type){
  if(rooms.has(type))return rooms.get(type);
  const hall=new T.Scene(),g=new T.Group(),cave=type==='cave',tower=type==='tower';
  hall.add(g);hall.background=new T.Color(cave?0x100e10:0x102330);
  hall.fog=new T.Fog(hall.background,4,cave?15:28);
  const wallMat=cave?wood:tower?glass:iron;
  box(g,cave?wood:iron,0,-.16,0,13,.32,19);
  box(g,wallMat,0,5.4,0,13,.4,19);
  for(const k of [-1,1]){
   box(g,wallMat,6*k,2.6,0,.4,5.2,19);
   box(g,wallMat,0,2.6,9*k,12,5.2,.4);
   if(cave){
    for(let j=-4;j<=4;j++){
     part(g,stoneGeo,j%2?wood:sand,k*5.6,1.74,j*2,1.4+(j%3)*.24,3.75,1.9,j*.12);
     part(g,stoneGeo,wood,k*2.5,5.21,j*2,1.05,.78+Math.abs(j%3)*.59,.68);
    }
   }else{
    for(let j=-3;j<=3;j++){
     box(g,iron,k*5.55,2.46,j*2.6,.46,5.2,.35);
     box(g,light,k*5.27,3.35,j*2.6,.1,1.6,.11);
     box(g,tower?gold:orange,k*3.3,.018,j*2.6,.08,.02,2.1);
    }
    if(tower){
     for(let j=0;j<8;j++)box(g,j%2?iron:gold,k*(1.65+j*.44),2.43,-8.55,.21,4.86,.18);
     box(g,glass,k*5,1.56,0,.6,3.12,9);
    }else{
     for(let j=0;j<3;j++){
      box(g,wood,k*4.85,.55,j*2-3,1.38,1.1,1.6);
      box(g,iron,k*4.85,1.1,j*2-3,1.43,.12,1.66);
     }
     box(g,iron,k*3,.65,-7.9,3,1.3,1.54);
     box(g,glass,k*3,1.82,-8,2.35,1.36,.36);
     for(let j=0;j<4;j++)box(g,light,k*3,1.57+j*.18,-7.8,1.75-j*.26,.035,.025);
    }
   }
   box(g,light,k*1.18,1.55,8.52,.08,3.1,.06);
  }
  box(g,dark,0,1.55,8.63,2.42,3.1,.12);
  box(g,light,0,3.08,8.53,2.4,.08,.08);
  const chest=crate(g,0,0,-6.4);
  const beam=new T.SpotLight(0xffe6be,4.8,23,.56,.45,1.1);
  hall.add(beam,beam.target);
  const fill=new T.HemisphereLight(0xf5eddf,0x69523d,cave?.11:.82);
  const key=new T.PointLight(tower?0xffd895:0xafffeb,cave?.26:2.5,22,1.4);
  key.position.set(0,4,-4);g.add(fill,key);
  batch(g);
  const room={hall,g,beam,chest};rooms.set(type,room);return room;
 }
 function update(){
  relocate();
  for(const p of lists)p.g.visible=Math.hypot(S.x-p.x,S.z-p.z)<p.range;
  for(const l of lines)l.g.visible=Math.hypot(S.x-l.x,S.z-l.z+84)<260;
 }
 return {walls,gates,lines,chests,tower,ship,crash,interior,update};
};
