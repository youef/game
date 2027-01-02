/* Snow-day social play. This module is intentionally isolated from combat:
 * no damage, weapon state, health, physics impulses, arrests, or score changes.
 */
(function(){
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 const finite=p=>p&&[p.x,p.y,p.z].every(Number.isFinite);
 const CAP=12,COST=4,RANGE=14,THROW_MS=900,BUILD_MS=1500,MAX_SCULPTURES=16;
 const hash=(x,z,s)=>{let a=(Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1274126177))>>>0;a=Math.imul(a^(a>>>13),1274126177)>>>0;return ((a^(a>>>16))>>>0)/4294967296};
 // Signed clearance from the city's asphalt union, including every grid
 // street, the 106 m city boundary and the circular clock junction.
 function urbanClearance(x,z,city,clock){
  const dx=x-city.x,dz=z-city.z,grid=v=>Math.abs(v-48*Math.round(v/48));
  const streets=Math.max(Math.abs(dx)-106,Math.abs(dz)-106,Math.min(grid(dx),grid(dz))-6);
  return Math.min(streets,Math.hypot(x-clock.x,z-clock.z)-13);
 }
 const SNOWMAN_RADIUS=1.05,PILE_RADIUS=.62;
 function roadSafe(x,z,r,road,city,clock,special){
  const margin=r+2.35;
  if(Math.min(road(x,z),urbanClearance(x,z,city,clock))<=margin)return false;
  if(!special)return true;
  if(special(x,z))return false;
  // Exact road clearance above plus a conservative swept disk for the
  // separately modelled landmark lanes, docks, trails and parking.
  for(const fraction of [.5,1])for(let i=0;i<16;i++){
   const a=i*Math.PI/8;if(special(x+Math.cos(a)*margin*fraction,z+Math.sin(a)*margin*fraction))return false;
  }
  return true;
 }
 const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function layoutSites(x,z,ground,open,reserved=[]){
  const men=[],balls=[];
  const point=(a,b)=>({x:a,z:b,y:ground(a,b)});
  const separated=(p,list,d)=>list.every(q=>horizontal(p,q)>=d);
  function find(i,j,size,salt,rad,others,gap,kind){
   // Fixed central-area candidates, then alternate offsets around the cell.
   // No candidate crosses a cell boundary; passing cars cannot move
   // a sculpture into a road. Failed cells remain empty.
   const offset=(hash(i,j,salt)-.5)*size*.22,offsetZ=(hash(i,j,salt+1)-.5)*size*.22;
   const baseX=(i+.5)*size,baseZ=(j+.5)*size,angle=hash(i,j,salt+2)*Math.PI*2;
   const candidates=[[baseX+offset,baseZ+offsetZ],[baseX,baseZ]];
   for(let a=0;a<8;a++){const t=angle+a*Math.PI/4;candidates.push([baseX+Math.cos(t)*size*.28,baseZ+Math.sin(t)*size*.28])}
   for(const [a,b] of candidates){const p=point(a,b);
    if(finite(p)&&separated(p,reserved,rad+1.5)&&separated(p,others,gap)&&open(p,rad,kind))return p;
   }
   return null;
  }
  const M=32,mx=Math.floor(x/M),mz=Math.floor(z/M);
  for(let i=mx-1;i<=mx+1;i++)for(let j=mz-1;j<=mz+1;j++){
   if(hash(i,j,32)<.22)continue;
   const p=find(i,j,M,34,SNOWMAN_RADIUS,men,6,'snowman');
   if(p)men.push({...p,key:'m:'+i+','+j,angle:hash(i,j,36)*Math.PI*2});
  }
  men.sort((a,b)=>horizontal(a,{x,z})-horizontal(b,{x,z}));men.length=Math.min(men.length,8);
  // Arrange two tidy piles off the snowman's sides, leaving the front and
  // the pedestrian approach open. All offsets pass the same safety check.
  for(const m of men){
   for(const side of [-1,1]){
    const p=point(m.x+Math.cos(m.angle)*side*2.65-Math.sin(m.angle)*.30,m.z-Math.sin(m.angle)*side*2.65-Math.cos(m.angle)*.30);
    if(finite(p)&&separated(p,reserved,2.2)&&separated(p,men,1.95)&&separated(p,balls,1.8)&&open(p,PILE_RADIUS,'pile'))
     balls.push({...p,key:m.key+':'+side,angle:m.angle+side*.35});
   }
  }
  const G=11,cx=Math.floor(x/G),cz=Math.floor(z/G);
  for(let i=cx-2;i<=cx+2;i++)for(let j=cz-2;j<=cz+2;j++){
   const p=find(i,j,G,11,PILE_RADIUS,[...men,...balls],2.5,'pile');
   if(p)balls.push({...p,key:'p:'+i+','+j,angle:hash(i,j,20)*Math.PI*2});
  }
  balls.sort((a,b)=>horizontal(a,{x,z})-horizontal(b,{x,z}));
  return {men,balls:balls.slice(0,24)};
 }
 function toolbarPlacement(view,vitals,tray,joy,panel){
  const gap=7,left=vitals.left,top=Math.max(vitals.bottom,tray?.bottom??0)+gap;
  const bottom=joy?.top??view.height-8;
  if(top+panel.height<=bottom-gap)return {left,top};
  // Very short landscape: move alongside the inventory rather than
  // overlapping it or the joystick, while leaving the right thumb free.
  const side=Math.max(vitals.right,tray?.right??0)+gap,high=vitals.bottom+gap;
  if(side+panel.width<=view.width*.64&&high+panel.height<=view.height-8)return {left:side,top:high};
  return {left,top:Math.max(vitals.bottom+gap,Math.min(top,bottom-panel.height-gap))};
 }
 function arc(a,b,t){const u=clamp(t,0,1),lift=.65+Math.min(1.9,dist(a,b)*.13);return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u+4*lift*u*(1-u),z:a.z+(b.z-a.z)*u}}
 function validPacket(v,p){
  if(!v||!p||!Number.isSafeInteger(v.seq)||v.seq<1||!finite(v.from)||!finite(v.to)||!finite(p)||p.hp<=0||p.vehicle||p.ride||p.swim!=null)return false;
  if(dist(v.from,{x:p.x,y:p.y+1.28,z:p.z})>3.25)return false;
  if(v.kind==='throw')return dist(v.from,v.to)<=RANGE+1.5&&typeof v.victim==='string'&&v.victim.length<=80;
  if(v.kind==='build')return dist(v.from,v.to)<=3.8;
  return false;
 }
 function selectTarget(origin,dir,targets){
  let best=null,score=Infinity;
  for(const t of targets){if(!finite(t))continue;const x=t.x-origin.x,z=t.z-origin.z,d=Math.hypot(x,z);if(d<.75||d>RANGE||Math.abs(t.y-origin.y)>3.2)continue;
   const dot=(x*dir.x+z*dir.z)/d;if(dot<.66)continue;
   const s=d/14+(1-dot)*3;if(s<score){best=t;score=s}
  }return best;
 }
 const flight=(a,b)=>clamp(dist(a,b)/16,.32,.95);
 function pose(kind,t,apply){
  t=clamp(t,0,1);
  // Smoothly blend onto and off the ordinary gait; never alter the root or legs.
  const w=Math.sin(Math.PI*t)**.6;
  if(kind==='throw'){
   const wind=Math.sin(Math.PI*clamp(t/.46,0,1));
   const follow=Math.sin(Math.PI*clamp((t-.22)/.78,0,1));
   apply('Body',.04,-.34*wind+.28*follow,.05,w);
   apply('Arm.R',.65+1.55*wind+.81*follow,-.35*wind,-.35,w);
   apply('Forearm.R',.7+1.1*wind-.38*follow,0,.16,w);
   apply('Hand.R',-.18,0,.15,w);apply('Arm.L',.5-.23*wind,0,.24,w);
   apply('Forearm.L',.62,0,-.18,w);
  }else if(kind==='react'){
   const shock=Math.sin(Math.PI*clamp(t/.6,0,1)),laugh=Math.sin(t*23)*.075;
   apply('Body',-.12*shock+Math.max(0,t-.45)*laugh,0,.09*shock,w);
   apply('Head',-.14*shock,.12*Math.sin(t*14),.07*Math.sin(t*9),w);
   for(const side of ['L','R']){
    const sign=side==='L'?1:-1;
    apply('Arm.'+side,.66+1.12*shock,0,sign*(.28+.25*shock),w);
    apply('Forearm.'+side,1.03+.36*shock,0,-sign*.32,w);
   }
  }else if(kind==='collect'||kind==='build'){
   apply('Body',.38,0,0,w);apply('Head',.2,0,0,w);
   for(const side of ['L','R']){const s=side==='L'?1:-1;apply('Arm.'+side,.65,0,s*.24,w);apply('Forearm.'+side,1.12,0,-s*.35,w)}
  }
 }
 function create(c){
  const T=c.T,root=new T.Group();root.name='Snow day playground';c.scene.add(root);
  const powder=new T.MeshStandardMaterial({color:0xe8f5ff,roughness:.94});
  const ice=new T.MeshStandardMaterial({color:0xc7e2f2,roughness:.63});
  const coal=new T.MeshStandardMaterial({color:0x263442,roughness:1});
  const carrot=new T.MeshStandardMaterial({color:0xf69336,roughness:.8});
  const scarf=new T.MeshStandardMaterial({color:0xb63e43,roughness:.87});
  const twig=new T.MeshStandardMaterial({color:0x6e5138,roughness:1});
  const sphere=new T.IcosahedronGeometry(1,2),tinySphere=new T.IcosahedronGeometry(1,1);
  const cylinder=new T.CylinderGeometry(1,1,1,12),cone=new T.ConeGeometry(1,1,12);
  const stickGeo=new T.CylinderGeometry(.025,.034,1,6),box=new T.BoxGeometry(1,1,1);
  function mesh(g,mat,parent,x,y,z,sx,sy,sz){const m=new T.Mesh(g,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.userData.noSnow=true;m.userData.ignoreShot=true;parent.add(m);return m}
  function group(){const g=new T.Group();g.userData.noSnow=true;g.userData.ignoreShot=true;root.add(g);return g}
  function stick(g,a,b){const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),m=mesh(stickGeo,twig,g,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,1,v.length(),1);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());}
 // Bake the decorations into a single vertex-coloured mesh per sculpture.
 function penguinFigure(T){
  const positions=[],normals=[],colors=[],indices=[];
  const frost=0xe3f4ff,coal=0x18253d,amber=0xff932c,gold=0xffd779;
  function part(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
   g.scale(w,h,d);g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
   const {position:p,normal:n}=g.attributes,base=positions.length/3,tint=new T.Color(c);
   for(let i=0;i<p.count;i++){
    const a=.88+.1*clamp(n.getY(i)+.2,0,1)+.02*Math.sin(i*37);
    positions.push(p.getX(i),p.getY(i),p.getZ(i));
    normals.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(tint.r*a,tint.g*a,tint.b*a);
   }
   for(let i=0;i<g.index.count;i++)indices.push(base+g.index.getX(i));
   g.dispose();
  }
  const orb=(...v)=>part(new T.SphereGeometry(1,v[4]>.2?20:9,v[4]>.2?14:7),...v);
  const tube=(...v)=>part(new T.CylinderGeometry(1,1,1,18),...v);
  const ring=(...v)=>part(new T.TorusGeometry(1,.15,7,28),...v);
  orb(0xc5dcea,0,.028,0,.60,.09,.49);

   orb(coal,0,.56,0,.405,.55,.34);
   orb(frost,0,.54,.14,.33,.46,.235);
   orb(coal,0,1.04,0,.335,.322,.313);
   for(const s of [-1,1]){
    orb(frost,s*.108,1.036,.208,.157,.19,.112);
    orb(amber,s*.17,.108,.171,.146,.069,.2,0,s*.25);
    orb(coal,s*.424,.644,0,.09,.31,.134,0,0,s*.47);
   }
   orb(amber,0,1,.317,.099,.054,.102);
  const hat=1.204,neck= .848,knit=0x008a90;
  for(const s of [-1,1]){
   const x=s*.102,y=1.08,z=.316;
   orb(coal,x,y,z,.035,.042,.026);orb(0xffffff,x-.008,y+.012,z+.022,.01,.01,.008);
  }
  ring(knit,0,neck,0,.305,.312,.58,Math.PI/2);
  ring(knit,0,neck+.051,0,.302,.308,.46,Math.PI/2);
  orb(knit,.146,neck-.128,.341,.077,.236,.044,-.26,0,.19);
  for(let i=0;i<2;i++)orb(gold,.19+i*.006,neck-.255-i*.034,.407,.069,.01,.019,0,0,.2);
  orb(knit,0,hat+.04,0,.284,.193,.276);
  tube(knit,0,hat,0,.313,.106,.304);
  for(let i=0;i<30;i++){
   const a=i*Math.PI/15;
   orb(i%5===0?gold:knit,.311*Math.sin(a),hat,.301*Math.cos(a),.018,.056,.018);
  }
  orb(frost,-.036,hat+.25,0,.084,.088,.084);
  const g=new T.BufferGeometry();
  for(const [key,v] of [['position',positions],['normal',normals],['color',colors]])g.setAttribute(key,new T.Float32BufferAttribute(v,3));
  g.setIndex(indices);return g;
 }
  function penguin(){
   const g=group(),m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
   mesh(penguinFigure(T),m,g,0,0,0,1,1,1);g.visible=false;return g;
  }
  function snowman(){
   const g=group();mesh(sphere,powder,g,0,.42,0,.56,.56,.55);mesh(sphere,powder,g,0,1.13,0,.43,.44,.43);mesh(sphere,powder,g,0,1.70,0,.33,.35,.33);
   for(const x of [-.115,.115])mesh(tinySphere,coal,g,x,1.79,.30,.037,.037,.037);
   const nose=mesh(cone,carrot,g,0,1.68,.42,.065,.24,.065);nose.rotation.x=Math.PI/2;
   for(let i=0;i<5;i++)mesh(tinySphere,coal,g,(i-2)*.043,1.57+.025*Math.abs(i-2),.305,.018,.018,.018);
   for(const y of [.93,1.1,1.26])mesh(tinySphere,coal,g,0,y,.397,.034,.034,.034);
   mesh(cylinder,scarf,g,0,1.48,0,.34,.105,.34);const tail=mesh(box,scarf,g,.20,1.28,.34,.14,.36,.055);tail.rotation.z=-.23;
   mesh(cylinder,coal,g,0,1.98,0,.40,.07,.40);mesh(cylinder,coal,g,0,2.10,0,.26,.24,.26);mesh(cylinder,scarf,g,0,2.025,0,.268,.06,.268);
   for(const k of [-1,1]){stick(g,[k*.33,1.14,0],[k*.85,1.47,.03]);stick(g,[k*.69,1.37,.02],[k*.76,1.59,.06]);stick(g,[k*.76,1.41,.02],[k*.91,1.37,.1]);}
   g.visible=false;return g;
  }
  function pile(){
   const g=group();mesh(sphere,ice,g,0,.065,0,.57,.10,.44);
   for(let i=0;i<7;i++){const a=i*2.39996,r=i<5?.29:.13;mesh(tinySphere,powder,g,Math.cos(a)*r,.17+(i>=5?.16:0),Math.sin(a)*r,.135,.135,.135)}
   g.visible=false;return g;
  }
  // Bake each sculpture into a handful of shared material batches; clone
  // the baked geometry, not dozens of meshes per snowman. This matters on iOS.
  function bake(g){
   const materialGroups=new Map(),p=new T.Vector3(),n=new T.Vector3(),normal=new T.Matrix3();
   for(const m of [...g.children]){
    m.updateMatrix();normal.getNormalMatrix(m.matrix);
    const geo=m.geometry,pa=geo.attributes.position,na=geo.attributes.normal,idx=geo.index;
    let bucket=materialGroups.get(m.material);if(!bucket)materialGroups.set(m.material,bucket={pos:[],norm:[]});
    for(let i=0;i<(idx?.count??pa.count);i++){
     const k=idx?idx.getX(i):i;p.fromBufferAttribute(pa,k).applyMatrix4(m.matrix);n.fromBufferAttribute(na,k).applyMatrix3(normal).normalize();
     bucket.pos.push(p.x,p.y,p.z);bucket.norm.push(n.x,n.y,n.z);
    }g.remove(m);
   }
   for(const [mat,b] of materialGroups){
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.norm,3));geo.computeBoundingSphere();
    const m=new T.Mesh(geo,mat);m.userData.noSnow=true;m.userData.ignoreShot=true;g.add(m);
   }return g;
  }
  function pool(factory,count){const seed=bake(factory()),list=[seed];for(let i=1;i<count;i++){const g=seed.clone(true);root.add(g);list.push(g)}return list}
  const piles=pool(pile,20),snowmen=pool(snowman,8+MAX_SCULPTURES),decor=snowmen.slice(0,8),made=snowmen.slice(8);
  const birds=penguin();
  for(const i of [1,4,7]){
   root.remove(decor[i]);decor[i]=birds.clone(true);root.add(decor[i]);
  }
  let replyAt=0;
  const balls=Array.from({length:24},()=>{const g=mesh(tinySphere,powder,root,0,0,0,.125,.125,.125);g.visible=false;return {g,age:0}});
  const held=mesh(tinySphere,powder,root,0,0,0,.125,.125,.125);held.visible=false;
  const bursts=new T.InstancedMesh(tinySphere,powder,160),dummy=new T.Object3D();bursts.count=0;bursts.frustumCulled=false;bursts.userData.noSnow=true;bursts.userData.ignoreShot=true;root.add(bursts);
  const particles=[],sculptures=[],available=[],picked=new Map(),animations=new Map(),npcAnimations=new Map();
  let inventory=0,lastCollect=-Infinity,lastThrow=-Infinity,lastBuild=-Infinity,seq=0,snowed=false,lastGrid='',localAnim=null,pending=null,now=0,near=null,active=false;
  const label=(ar,en)=>window.GameI18n?.t(ar,en)??ar;
  // One compact dedicated winter instrument, deliberately separate from
  // the movement/context dock. Keep three stable touch targets and one count.
  const toolbar=document.createElement('section');toolbar.id='snowToolbar';toolbar.hidden=true;toolbar.dataset.noI18n='';toolbar.setAttribute('aria-label','Snow play');
  const title=document.createElement('div');title.className='snow-toolbar-title';
  const titleText=document.createElement('span');titleText.className='snow-title';
  const stock=document.createElement('b');stock.className='snow-stock';stock.dir='ltr';stock.setAttribute('aria-live','polite');
  title.append(titleText,stock);
  const row=document.createElement('div');row.className='snow-toolbar-actions';
  const icons={
   collect:'<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 11l4-1-.8-4M20 13l-4 1 .8 4M4 13l4 1-.8 4M20 11l-4-1 .8-4"/>',
   throw:'<circle cx="15.2" cy="9.1" r="5.3"/><path d="M2 15h8M3 19h5M2 11h5"/>',
   build:'<circle cx="12" cy="6" r="3"/><circle cx="12" cy="15.4" r="6.1"/><path d="M9 2h6m-7 7 8 1m-5 4h2m-2 3h2M6.4 13l-3-3m14.2 3 3-3"/>'
  };
  const ui=(id,kind,fn)=>{
   const b=document.createElement('button');b.id=id;b.type='button';b.hidden=true;b.dataset.noI18n='';b.dataset.action=kind;b.onclick=fn;
   b.innerHTML=window.HudIcons?.svg(kind)||'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[kind]+'</svg>';
   const l=document.createElement('span');b.append(l);b.snowLabel=l;row.append(b);return b;
  };
  const gather=ui('snowCollect','collect',collect),throwButton=ui('snowThrow','throw',throwBall),build=ui('snowBuild','build',buildSnowman);
  toolbar.append(title,row);document.body.append(toolbar);
  let lastLayout=-Infinity;
  function layoutToolbar(){
   if(now-lastLayout<200||!document.getElementById||!toolbar.getBoundingClientRect)return;
   lastLayout=now;
   const read=id=>{const r=document.getElementById(id)?.getBoundingClientRect();return r&&r.width&&r.height?r:null};
   const vitals=read('vitals'),tray=read('weaponTray'),joy=read('joy'),panel=toolbar.getBoundingClientRect();
   if(!vitals||!panel.width)return;
   const p=toolbarPlacement({width:window.innerWidth,height:window.innerHeight},vitals,tray,joy,panel);
   toolbar.style.setProperty('--snow-left',Math.round(p.left)+'px');toolbar.style.setProperty('--snow-top',Math.round(p.top)+'px');
  }

  function control(b,labelText,description,key){
   text(b.snowLabel,labelText);
   const tooltip=description+(window.frontierMobile?'':' ['+key+']');
   if(b.title!==tooltip){b.title=tooltip;b.setAttribute('aria-label',description)}
  }
  function text(b,s){if(b.textContent!==s)b.textContent=s}
  function notify(ar,en,voiceOpts){c.msg(label(ar,en),voiceOpts)}
  function position(x,z){const y=c.ground(x,z);return {x,y,z}}
  function open(p,r,kind){return finite(p)&&c.open(p.x,p.y,p.z,r,kind)}
  function direction(){
   const q=c.camera.getWorldDirection(new T.Vector3()),d=Math.hypot(q.x,q.z),a=c.snapshot().yaw;
   return d>.05?{x:q.x/d,z:q.z/d}:{x:Math.sin(a),z:Math.cos(a)};
  }
  let arrangedMen=[];
  function placeGrid(){
   available.length=0;
   const layout=layoutSites(c.S.x,c.S.z,c.ground,open,sculptures);
   arrangedMen=layout.men;let i=0;
   for(const p of layout.balls){
    if(i>=piles.length)break;
    if((picked.get(p.key)||0)>now)continue;
    const g=piles[i++];g.visible=true;g.position.set(p.x,p.y,p.z);g.rotation.y=p.angle;available.push(p);
   }
   for(;i<piles.length;i++)piles[i].visible=false;
   i=0;for(const p of arrangedMen){const g=decor[i++];g.visible=true;g.position.set(p.x,p.y,p.z);g.rotation.y=p.angle}
   for(;i<decor.length;i++)decor[i].visible=false;
   for(const [key,end] of picked)if(end<=now)picked.delete(key);
  }
  let gatherCache={x:Infinity,z:Infinity,at:-Infinity,value:false};
  function gatherAllowed(force=false){
   if(force||now-gatherCache.at>240||horizontal(c.S,gatherCache)>.3){
    gatherCache={x:c.S.x,z:c.S.z,at:now,value:c.gatherAllowed?.(c.S.x,c.S.z)??open(position(c.S.x,c.S.z),.12,'gather')};
   }
   return gatherCache.value;
  }
  function canAct(){return active&&c.ready()}
  function collect(){
   if(!canAct()||!gatherAllowed(true)||pending||inventory>=CAP||now-lastCollect<550)return false;
   lastCollect=now;inventory=Math.min(CAP,inventory+(near?3:1));
   if(near){picked.set(near.key,now+14000);near=null;lastGrid=''}
   localAnim={kind:'collect',start:now,duration:550};notify('جمعت ثلجاً · '+inventory+'/'+CAP,'Snow collected · '+inventory+'/'+CAP);return true;
  }
  function origin(){const v=c.snapshot();return {x:v.x,y:v.y+1.28,z:v.z}}
  function throwBall(){
   if(!canAct()||!inventory||pending||now-lastThrow<THROW_MS)return false;
   inventory--;lastThrow=now;localAnim={kind:'throw',start:now,duration:780};pending={release:now+260};return true;
  }
  function releaseThrow(){
   const originPoint=origin(),hand=c.hand?.(),from=finite(hand)&&dist(hand,originPoint)<1.5?{x:hand.x,y:hand.y,z:hand.z}:originPoint;
   const dir=direction(),selection=selectTarget(from,dir,c.targets().filter(t=>!c.line||c.line(from,t)>.96));
   let to=selection?{x:selection.x,y:selection.y,z:selection.z}:position(from.x+dir.x*10,from.z+dir.z*10);
   if(!selection)to.y+=.13;
   if(dist(from,to)>RANGE+.8){const r=(RANGE+.8)/dist(from,to);to={x:from.x+(to.x-from.x)*r,y:from.y+(to.y-from.y)*r,z:from.z+(to.z-from.z)*r}}
   if(!finite(to)){inventory=Math.min(CAP,inventory+1);return false}
   if(!selection&&c.line){const fraction=clamp(c.line(from,to),.03,1);if(fraction<1){to={x:from.x+(to.x-from.x)*fraction,y:from.y+(to.y-from.y)*fraction,z:from.z+(to.z-from.z)*fraction}}}
   const v={kind:'throw',seq:++seq,from,to,victim:selection?.id||''};
   launch(v,selection?.npc||null,true);c.send(v);return true;
  }
  function addSculpture(p,angle){
   if(sculptures.some(q=>horizontal(q,p)<2.6)||arrangedMen.some(q=>horizontal(q,p)<2.6)||available.some(q=>horizontal(q,p)<1.8))return false;
   if(sculptures.length===made.length){const old=sculptures.shift();old.g.visible=false}
   const g=made.find(m=>!m.visible&&!sculptures.some(s=>s.g===m));if(!g)return false;
   g.position.set(p.x,p.y,p.z);g.rotation.y=angle;g.visible=true;sculptures.push({...p,g,expires:now+180000});
   lastGrid='';return true;
  }
  function buildSnowman(){
   if(!canAct()||pending||inventory<COST||now-lastBuild<BUILD_MS)return false;
   const from=origin(),dir=direction(),p=position(from.x+dir.x*2,from.z+dir.z*2);
   if(!open(p,SNOWMAN_RADIUS,'snowman')||dist(from,p)>3.4||!addSculpture(p,Math.atan2(-dir.x,-dir.z))){notify('ابنِ رجل الثلج في ساحة مفتوحة بعيداً عن الطريق','Build the snowman in an open area away from roads');return false}
   inventory-=COST;lastBuild=now;localAnim={kind:'build',start:now,duration:800};
   c.send({kind:'build',seq:++seq,from,to:p});burst(p,14);notify('بنيت رجل ثلج! ☃️','Snowman built! ☃️');return true;
  }
  function launch(v,npc,local){
   let b=balls.find(b=>!b.g.visible);if(!b)return false;
   b.from=v.from;b.to=v.to;b.npc=npc;b.victim=v.victim;b.local=local;b.age=0;b.duration=flight(v.from,v.to);
   b.g.visible=true;b.g.position.set(v.from.x,v.from.y,v.from.z);return true;
  }
  function burst(p,n=22){
   for(let i=0;i<n&&particles.length<160;i++){const a=Math.random()*6.28,v=.55+Math.random()*2.8;particles.push({x:p.x,y:p.y,z:p.z,vx:Math.sin(a)*v,vy:.7+Math.random()*2.5,vz:Math.cos(a)*v,age:0,life:.38+Math.random()*.49,r:.025+.055*Math.random()})}
  }
  function hit(b){
   burst(b.to);
   if(b.npc&&b.npc.visible&&Math.hypot(b.npc.position.x-b.to.x,b.npc.position.z-b.to.z)<1.4){
    const reply=now>=replyAt&&!b.npc.userData.sit&&!!b.npc.userData.motion;
    if(reply)replyAt=now+3200;
    npcAnimations.set(b.npc,{kind:'react',start:now,duration:1200,reply});
    const voiceOpts={profile:b.npc.userData.woman?'female':'male'};if(reply)notify('هههه! خذ هذي عاد 😄','Haha, catch this! 😄',voiceOpts);else notify('هههه! 😄','Haha! 😄',voiceOpts);
   }
   if(!b.local&&b.victim===c.id()&&c.ready()){
    const me=c.snapshot();if(dist(b.to,{x:me.x,y:me.y+1.13,z:me.z})<1.9){
     localAnim={kind:'react',start:now,duration:1250};notify('أصابك الثلج! 😄 بدون ضرر','Snowball hit! 😄 No damage');
    }
   }
   if(b.victim&&b.victim!==c.id()){
    const target=c.targets().find(t=>t.id===b.victim);
    if(target&&dist(b.to,target)<1.9)animations.set(b.victim,{kind:'react',start:now,duration:1250});
   }
  }
  function receive(v,id){
   if(v.kind==='throw'){
    animations.set(id,{kind:'throw',start:now-260,duration:780});launch(v,null,false);
   }else if(v.kind==='build'&&Math.abs(c.ground(v.to.x,v.to.z)-v.to.y)<.55&&open(v.to,SNOWMAN_RADIUS,'snowman')){
    addSculpture(v.to,Math.atan2(v.from.x-v.to.x,v.from.z-v.to.z));burst(v.to,14);
    animations.set(id,{kind:'build',start:now,duration:800});
   }
  }
  function peerPose(id,apply){const a=animations.get(id);if(!a)return;const q=(now-a.start)/a.duration;if(q>=1)animations.delete(id);else pose(a.kind,q,apply)}
  function clearRemote(){
   if(pending){inventory=Math.min(CAP,inventory+1);pending=null}held.visible=false;
   animations.clear();npcAnimations.clear();
   for(const b of balls)b.g.visible=false;
   for(const q of sculptures)q.g.visible=false;sculptures.length=0;lastGrid='';
   particles.length=0;bursts.count=0;
  }
  function step(dt,time){
   now=time*1000;active=c.cover()>.15&&c.ready()&&!c.indoor();
   const snow=c.cover()>.10;
   if(snow){const key=Math.floor(c.S.x/11)+','+Math.floor(c.S.z/11)+':'+Math.floor(now/2200);if(key!==lastGrid){lastGrid=key;placeGrid()}}
   else if(snowed){lastGrid='';for(const g of [...piles,...decor])g.visible=false;available.length=0;arrangedMen=[]}
   snowed=snow;near=null;let d=2.25;
   for(const p of available){const n=Math.hypot(p.x-c.S.x,p.z-c.S.z);if(n<d&&Math.abs(p.y-c.S.y)<.8){near=p;d=n}}
   for(let i=sculptures.length-1;i>=0;i--){const q=sculptures[i];if(now>q.expires||(!q.checked||now-q.checked>2200)&&(!open(q,SNOWMAN_RADIUS,'snowman')||Math.abs(c.ground(q.x,q.z)-q.y)>.25)){q.g.visible=false;sculptures.splice(i,1)}else if(!q.checked||now-q.checked>2200)q.checked=now}
   const offRoad=active&&gatherAllowed();
   toolbar.hidden=!active;
   gather.hidden=throwButton.hidden=build.hidden=!active;
   gather.disabled=!offRoad||inventory>=CAP||!!pending;
   throwButton.disabled=inventory<=0||!!pending;
   build.disabled=inventory<COST||!!pending;
   if(active){
    toolbar.dir=window.GameI18n?.get?.()==='en'?'ltr':'rtl';
    toolbar.dataset.road=String(!offRoad);
    const snowTitle=offRoad?label('اللعب بالثلج','Snow play'):label('ابتعد عن الطريق','Leave the road');
    if(titleText.title!==snowTitle){titleText.title=snowTitle;titleText.setAttribute('aria-label',snowTitle);titleText.innerHTML=window.HudIcons?.svg(offRoad?'snowflake':'alert-triangle')||snowTitle}
    text(stock,inventory+'/'+CAP);
    control(gather,near?label('جمع +٣','Gather +3'):label('جمع','Gather'),offRoad?label('جمع كرات الثلج','Collect snowballs'):label('ابتعد عن الطريق للجمع','Leave the road to gather'),'U');
    control(throwButton,label('رمي','Throw'),label('رمي كرة ثلج دون ضرر','Throw a harmless snowball'),'T');
    control(build,label('رجل ثلج','Snowman'),label('بناء رجل ثلج · ٤ كرات','Build a snowman · 4 balls'),'K');layoutToolbar();
   }
   for(const b of balls){if(!b.g.visible)continue;b.age+=dt;const p=arc(b.from,b.to,b.age/b.duration);b.g.position.set(p.x,p.y,p.z);if(b.age>=b.duration){b.g.visible=false;hit(b)}}
   let i=0;for(let k=particles.length-1;k>=0;k--){const p=particles[k];p.age+=dt;if(p.age>=p.life){particles.splice(k,1);continue}p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=6*dt;dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(p.r*(1-p.age/p.life));dummy.updateMatrix();bursts.setMatrixAt(i++,dummy.matrix)}
   bursts.count=i;bursts.instanceMatrix.needsUpdate=true;
   if(localAnim){const q=(now-localAnim.start)/localAnim.duration;if(q>=1)localAnim=null;else if(c.ready())pose(localAnim.kind,q,c.pose)}
   if(pending){
    if(!active){inventory=Math.min(CAP,inventory+1);pending=null;held.visible=false}
    else if(now>=pending.release){pending=null;held.visible=false;releaseThrow()}
    else {const hand=c.hand?.();held.visible=finite(hand)&&(c.visible?.()??true);if(held.visible)held.position.set(hand.x,hand.y,hand.z)}
   }else held.visible=false;
   for(const [g,a] of npcAnimations){const q=(now-a.start)/a.duration;if(q>=1||!g.parent||!g.visible){npcAnimations.delete(g);continue}if(!g.userData.encounter&&g.userData.rotate){
     pose(a.kind,q,(name,x,y,z)=>g.userData.rotate(name,x,y,z));
     if(a.reply&&q>.48&&active){
      const p=g.position,me=c.snapshot(),from={x:p.x,y:p.y+1.34*g.scale.y,z:p.z},to={x:me.x,y:me.y+1.13,z:me.z};
      if(dist(from,to)>RANGE||c.line&&c.line(from,to)<.96)continue;
      g.rotation.y=Math.atan2(me.x-p.x,me.z-p.z);
      pose('throw',(q-.48)/.52,(name,x,y,z)=>g.userData.rotate(name,x,y,z));
      if(q>.72&&!a.sent){a.sent=true;launch({from,to,victim:c.id()},null,false)}
     }
    }}
   for(const [id,a] of animations)if(now-a.start>a.duration+200)animations.delete(id);
  }
  window.addEventListener('keydown',e=>{if(e.repeat||e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
   const fn={KeyU:collect,KeyT:throwBall,KeyK:buildSnowman}[e.code];if(fn&&fn())e.preventDefault();
  });
  return {step,receive,peerPose,clearRemote,collect,throwBall,buildSnowman,get inventory(){return inventory},root};
 }
 window.FrontierSnowPlay={create,urbanClearance,roadSafe,layoutSites,toolbarPlacement,SNOWMAN_RADIUS,PILE_RADIUS,arc,flight,validPacket,selectTarget,pose,CAP,COST,RANGE,THROW_MS,BUILD_MS};
})();
