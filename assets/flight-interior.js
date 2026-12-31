/* Original lightweight flight deck, passenger windows and world-locked cloud banks. */
(function(){
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 const modes=['منظور خارجي','قمرة القيادة','شباك اليسار','شباك اليمين'];
 function create(T,scene,doc,residents=null){
  const root=new T.Group(),deck=new T.Group(),cabin=new T.Group();root.name='Aircraft interiors';root.add(deck,cabin);scene.add(root);root.visible=false;
  const mat=(c,r=.74,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const graphite=mat(0x29343d),dark=mat(0x101923),shell=mat(0xc6cdd0),trim=mat(0x82939b),fabric=mat(0x244261,.94),headrest=mat(0xe4e6e7),carpet=mat(0x343b45,.94),metal=mat(0x77848a,.4,.42),warm=mat(0xe5dccc),glass=new T.MeshBasicMaterial({color:0xb9e7ff,transparent:true,opacity:.075,depthWrite:false,side:T.DoubleSide});
  const mesh=(p,g,m,x,y,z)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
  const box=(p,w,h,d,m,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  function beam(p,a,b,width,m){const v=new T.Vector3(...b).sub(new T.Vector3(...a)),o=box(p,width,v.length(),width,m,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o}
  function pane(p,a,b,c,d){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();mesh(p,g,glass,0,0,0);for(const [u,v] of [[a,b],[b,c],[c,d],[d,a]])beam(p,u,v,.065,graphite)}
  // The physical windscreen is transparent; frames, glare shield and consoles sit in world space.
  box(deck,3.0,.13,5.6,carpet,0,3.46,17.35);
  box(deck,3.05,.22,2.7,graphite,0,4.23,19.05);
  box(deck,3.08,.17,1.7,dark,0,4.57,18.68);
  box(deck,3.0,.68,.28,graphite,0,4.18,18.65);
  box(deck,3.02,.2,3.5,shell,0,6.05,17.9);
  box(deck,2.25,.16,.85,graphite,0,5.88,18.4);
  box(deck,.44,.78,2.1,graphite,0,3.95,17.15);box(deck,.45,.13,1.5,dark,0,4.41,17.15);
  for(const side of [-1,1]){
   box(deck,.16,1.02,3.3,shell,side*1.51,3.98,17.4);
   box(deck,.48,.16,1.35,graphite,side*1.28,4.53,16.7);
   const A=[side*1.43,4.69,18.55],B=[side*.07,4.69,20.15],C=[side*.07,5.88,19.75],D=[side*1.36,5.86,18.18];pane(deck,A,B,C,D);
   pane(deck,[side*1.51,4.63,16.2],A,D,[side*1.51,5.86,16.2]);
   box(deck,.56,.16,.62,fabric,side*.72,3.73,16.08);box(deck,.58,.92,.16,fabric,side*.72,4.20,15.79);box(deck,.34,.27,.17,headrest,side*.72,4.79,15.77);
   for(const dx of [-.35,.35])box(deck,.09,.13,.45,dark,side*.72+dx,4.05,16.06);
   const stick=box(deck,.12,.32,.12,dark,side*1.30,4.78,17.32);stick.rotation.x=-.22;
   box(deck,.20,.10,.17,metal,side*1.30,4.95,17.30);
  }
  // Throttle quadrant, gear lever and rows of switch caps.
  for(const x of [-.105,.105]){const o=box(deck,.075,.29,.07,metal,x,4.56,17.35);o.rotation.x=-.35;box(deck,.13,.09,.18,dark,x,4.72,17.30)}
  box(deck,.045,.25,.05,metal,.92,4.72,18.20);box(deck,.12,.10,.10,headrest,.92,4.86,18.20);
  const controls=new T.InstancedMesh(new T.BoxGeometry(.075,.036,.055),metal,72),mx=new T.Matrix4();let k=0;
  for(let row=0;row<4;row++)for(let col=0;col<18;col++){mx.makeTranslation(-1.25+col*.147,4.68,18.92+row*.09);controls.setMatrixAt(k++,mx)}controls.instanceMatrix.needsUpdate=true;controls.frustumCulled=false;deck.add(controls);
  const screens=[];
  function screen(x,y,z,type,w=.48,h=.37){
   box(deck,w+.06,h+.06,.06,dark,x,y,z+.025);
   let m=mat(0x164158);let ctx=null,tex=null;
   if(doc){const c=doc.createElement('canvas');c.width=320;c.height=256;ctx=c.getContext('2d');tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;m=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,fog:false})}
   const p=mesh(deck,new T.PlaneGeometry(w,h),m,x,y,z);p.rotation.y=Math.PI;screens.push({ctx,tex,type});return p;
  }
  for(const [x,type] of [[-1.14,'pfd'],[-.58,'nd'],[0,'ecam'],[.58,'nd'],[1.14,'pfd']])screen(x,4.43,18.48,type);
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
  // Real openings in cabin side walls. Two translucent windows per row, padded seats and overhead bins.
  const cabinStart=-15.2,cabinEnd=16.2;
  box(cabin,3.45,.14,31.4,carpet,0,3.43,.5);box(cabin,3.4,.18,30.5,warm,0,5.98,.05);
  for(const side of [-1,1]){
   const x=side*1.78;
   box(cabin,.13,1.08,29.0,warm,x,4.04,-.7);box(cabin,.13,.64,29.0,warm,x,5.64,-.7);
   box(cabin,.60,.33,28.9,shell,side*1.37,5.66,-.7);
   for(let z=-14;z<13.3;z+=1.6){
    box(cabin,.15,.74,.74,warm,x,4.95,z-.67);
    pane(cabin,[x,4.59,z-.39],[x,4.59,z+.39],[x,5.28,z+.39],[x,5.28,z-.39]);
    for(const dx of [side*.66,side*1.22]){
     box(cabin,.47,.16,.61,fabric,dx,3.83,z-.02);const back=box(cabin,.46,.88,.13,fabric,dx,4.28,z-.36);back.rotation.x=-.10;
     box(cabin,.40,.26,.14,headrest,dx,4.80,z-.40);box(cabin,.06,.10,.50,graphite,dx-side*.24,4.05,z);
    }
   }
  }
  box(cabin,3.45,2.55,.12,shell,0,4.72,-15.2);
  // Cockpit bulkhead with a central door opening. Entry vestibule stays open near the jet bridge.
  for(const x of [-1.08,1.08])box(cabin,1.29,2.55,.12,shell,x,4.72,14.25);
  box(cabin,.85,.20,.12,graphite,0,5.89,14.25);
  for(const z of [14.45,16.15])box(cabin,.14,2.4,.10,trim,-1.70,4.69,z);box(cabin,.14,.12,1.8,trim,-1.70,5.86,15.30);
  const doorGlass=new T.MeshBasicMaterial({color:0xc9e5f2,transparent:true,opacity:.10,side:T.DoubleSide,depthWrite:false});
  box(cabin,.11,2.37,2.40,doorGlass,1.70,4.69,15.1);
  const lights=new T.MeshBasicMaterial({color:0xeefbff});box(cabin,.075,.035,29.8,lights,0,5.87,.1);
  // Seated passengers use the same explorer rig and clothes as public NPCs.
  const seats=[];
  if(residents){const count=window.frontierMobile?4:8;
   for(let j=0;j<count;j++){
    const side=j%2?1:-1,z=8.4-Math.floor(j/2)*3.2,kind=j%4===3?'woman':'man';
    const look={shirt:['#eee9df','#bfa27d','#32445b','#635346'][j%4],outer:'off',scarf:'off'};
    const g=residents.create(kind,231+j*9,look);g.name='Seated passenger '+(j+1);g.userData.sit=true;g.position.set(side*(j%3===0?.66:1.22),3.66,z-.1);cabin.add(g);seats.push(g);
   }
  }

  function apply(plane,view,st,now,walking=false){root.visible=view>0||walking;deck.visible=view===1||walking;cabin.visible=view>=2||walking;root.position.copy(plane.position);root.quaternion.copy(plane.quaternion);if(view===1||walking)instruments(st,now);for(let i=0;i<seats.length;i++)residents.animate(seats[i],0,now/1000,i*.7,cabin.visible&&root.visible?5:100,0)}
  function camera(T,view,pan=0,tilt=0){
   if(view===0)return {eye:new T.Vector3(0,15,-42),look:new T.Vector3(0,4.8,6),fov:57};
   const side=view===2?-1:1,eye=view===1?new T.Vector3(-.70,5.18,17.35):new T.Vector3(side*1.23,5.02,2.0);
   const dir=view===1?new T.Vector3(Math.sin(pan),Math.sin(tilt)*.9,Math.cos(pan)):new T.Vector3(side*Math.cos(pan),Math.sin(tilt)*.85,Math.sin(pan)-.08);
   return {eye,look:eye.clone().addScaledVector(dir,65),fov:view===1?72:65};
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
