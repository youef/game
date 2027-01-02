// Original compact layout for the western approach to Arar airport. All design coordinates in metres.
(function(G){
 const X=-1100,Z=-510,Y=4.2,deck=Y+.205,road=Y+.082;
 const xs=[-94,-31.5,31.5,94],zs=[-97,-35,35,97],avenues=[-125,-62.75,0,62.75,125],streets=[-128,-66,0,66,128];
 const blocks=[],lots=[],routes=[],lotColors=[];
 for(const x of xs)for(const z of zs){
  const type=Math.abs(x)>50||Math.abs(z)>50?'villa':x<0?z<0?'park':'mosque':z<0?'market':'school';
  blocks.push({x,z,type});
  for(const side of [-1,1]){
   for(const horizontal of [true,false]){
    routes.push([-22,22].map(t=>({x:X+x+(horizontal?t:side*25),y:deck,z:Z+z+(horizontal?side*25:t)})));
   }
   if(type==='villa')for(const a of [-1,1]){
    const col=2*xs.indexOf(x)+(a>0?1:0),row=2*zs.indexOf(z)+(side>0?1:0);
    lotColors.push(5*col+3*row);
    lots.push({kind:'dar24',x:X+x+12*a,y:deck,z:Z+z+12*side,r:side===1?0:2});
   }
  }
 }
 const contains=(x,z,r=0)=>Math.abs(z-Z)<=133+r&&Math.abs(x-X)<=130+r;
 const entry=(x,z,r=0)=>x>=X+126-r&&x<=-970+r&&Math.abs(z-Z)<9+r;
 const points=[['ضاحية الملك فهد',X+110,Z-5.9],['حديقة الضاحية',X-15,Z-14],['جامع الضاحية',X-31.5,Z+14],['سوق الضاحية',X+31.5,Z-13],['مدرسة الحسن بن علي',X+31.5,Z+14]];
 function map(c,mx,mz){
  c.save();c.fillStyle='#88765e';c.fillRect(mx(X-130),mz(Z+133),mx(X+130)-mx(X-130),mz(Z-133)-mz(Z+133));
  c.strokeStyle='#fff2ce';c.lineWidth=1.4;
  for(const x of avenues){c.beginPath();c.moveTo(mx(X+x),mz(Z-128));c.lineTo(mx(X+x),mz(Z+128));c.stroke()}
  for(const z of streets){c.lineWidth=z?1.4:3;c.beginPath();c.moveTo(mx(X-125),mz(Z+z));c.lineTo(mx(z?X+125:-965),mz(Z+z));c.stroke()}
  for(const b of blocks)if(b.type!=='villa'){
   c.fillStyle=({park:'#57b892',mosque:'#f5ca76',market:'#fd956a',school:'#70bdff'})[b.type];
   c.fillRect(mx(X+b.x)-3,mz(Z+b.z)-3,6,6);
  }
  c.restore();
 }
 function create({T,S,scene,asphalt,light,seatPoints,mobile}){
  const home=G.SaudiHome,root=new T.Group(),publicBoxes=[],homes=[],batches=new Map(),seats=[];
  root.name='ضاحية الملك فهد';root.position.set(X,deck,Z);scene.add(root);
  const mats={road:asphalt};
  function mat(k){
   if(mats[k])return mats[k];
   const color={paint:0xf2eee0,yellow:0xf7b940,grass:0x739044,palm:0x52723d,frond:0x91ab52,water:0x2f9ba8,teal:0x18716d,clay:0xc16643,blue:0x28668c}[k];
   return mats[k]=color?new T.MeshStandardMaterial({color:new T.Color(color).convertSRGBToLinear(),roughness:k==='water'?.13:.78,side:k==='palm'||k==='frond'?T.DoubleSide:T.FrontSide}):home.material(T,k);
  }
  // Bake all static objects sharing a finish into one indexed batch.
  function add(k,g,x,y,z,angle=0){
   if(!batches.has(k))batches.set(k,{pos:[],normal:[],uv:[],ix:[]});
   const b=batches.get(k),start=b.pos.length/3;
   g.rotateY(angle);g.translate(x,y,z);
   const a=g.attributes;
   for(let i=0;i<a.position.count;i++){
    const u=a.position.getX(i),v=a.position.getY(i),w=a.position.getZ(i);
    const nx=a.normal.getX(i),ny=a.normal.getY(i),nz=a.normal.getZ(i);
    b.pos.push(u,v,w);b.normal.push(nx,ny,nz);
    const s=k==='road'?4:k==='paving'?1.6:2.4;
    b.uv.push((Math.abs(nx)>.7?w:u)/s,(Math.abs(ny)>.7?w:v)/s);
   }
   for(const i of g.index.array)b.ix.push(i+start);
   g.dispose();
  }
  const box=(k,x,y,z,w,h,d)=>add(k,new T.BoxGeometry(w,h,d),x,y,z);
  function block(k,x,z,w,h,d,y=0){
   box(k,x,y+h/2,z,w,h,d);
   publicBoxes.push({x:X+x,z:Z+z,w:w/2,d:d/2,y:deck+y,h});
  }
  function sign(text,x,y,z,w,h,angle=0,color='#104a4d'){
   if(typeof document==="undefined")return;
   const c=document.createElement('canvas');c.width=768;c.height=192;
   const a=c.getContext('2d');a.fillStyle=color;a.fillRect(0,0,768,192);a.strokeStyle='#eccf95';a.lineWidth=5;a.strokeRect(9,9,750,174);
   a.textAlign='center';a.textBaseline='middle';a.direction='rtl';a.font='bold 83px Tahoma, Arial';a.fillStyle='#fff6dc';a.fillText(text,384,91,708);
   const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;map.anisotropy=4;
   const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));m.position.set(x,y,z);m.rotation.y=angle;root.add(m);
  }
  function palm(x,z,h=5){
   add('walnut',new T.CylinderGeometry(.155,.26,h,9),x,h/2,z);
   publicBoxes.push({x:X+x,z:Z+z,w:.18,d:.18,y:deck,h});
   for(let j=0;j<12;j++){
    const r=2.18+.32*Math.sin(j*1.8),rise=j%2?.9:.37,verts=[],ix=[];
    for(let i=0;i<=7;i++){
     const t=i/7,w=.27*Math.sin(Math.PI*t),v=rise*Math.sin(t*Math.PI)-t*t*(j%2?.12:.97);
     verts.push(-w,v,t*r,0,v+w*.5,t*r,w,v,t*r);
     if(i)for(let k=i*3;k<i*3+2;k++)ix.push(k-3,k,k+1,k+1,k-2,k-3);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(ix);g.computeVertexNormals();
    add(j%2?'frond':'palm',g,x,h,z,j*Math.PI/6+x);
   }
  }
  function bench(x,z,side){
   for(const d of [-.21,-.07,.07,.21])box('oak',x,.485,z+d,2.65,.09,.12);
   for(const d of [-1,1])box('bronze',x+d,.22,z,.11,.44,.48);
   box('walnut',x,.76,z-side*.29,2.65,.46,.09);
   for(const d of [-.79,0,.79])seats.push({x:X+x+d,z:Z+z,y:deck+.53,angle:side>0?0:Math.PI,label:'مقعد الضاحية'});
  }
  // One continuous asphalt base and a separate entrance apron ending inside the airport junction.
  box('road',0,road-deck-.071,0,260,.142,266);
  box('road',132.5,road-deck-.074,0,5,.142,18);
  const mark=road-deck+.009;
  for(const x of avenues)for(const z of zs)for(let i=-20;i<=20;i+=5)
   box('paint',x,mark,z+i,.11,.009,2.35);
  for(const z of streets)if(z)for(const x of xs)for(let i=-20;i<=20;i+=5)
   box('paint',x+i,mark,z,2.35,.009,.11);
  for(const b of blocks){
   const {x,z,type}=b;
   box('paving',x,-.103,z,52,.206,52);
   for(const s of [-1,1]){
    for(let i=-25;i<=25;i+=2){
     const k=i%4===1||i%4===-3?'white':'black';
     box(k,x+i,-.065,z+26*s,1.995,.125,.14);
     box(k,x+26*s,-.065,z+i,.14,.125,1.995);
    }
    for(const d of [-1,1]){
     box('paint',x+26.73*s,mark,z+11*d,.1,.009,21);
     box('paint',x+11*d,mark,z+26.73*s,21,.009,.1);
    }
    light.pole({x:X+x,z:Z+z+s*25.68,base:deck,dx:0,dz:s,height:6.5,range:20,kind:'fahd'});
    for(const q of [-1,1])palm(x+q*1.65,z+s*25.64,4.25+(x>0?.36:0));
   }
   if(type==='villa')continue;
   for(const s of [-1,1])for(const t of [-1,1])palm(x+21*s,z+21*t,6);
   if(type==='park'){
    for(const a of [-1,1])for(const c of [-1,1]){
     box('grass',x+a*14,.035,z+c*14,14,.065,14);
     for(let i=0;i<3;i++)palm(x+a*(9+i*5),z+c*16,4+i*.8);
     bench(x+a*11,z+c*6,-c);
    }
    for(const [r,h,k] of [[5.4,.38,'stone'],[5,.408,'water'],[1.2,.91,'bronze'],[2.4,1.14,'marble'],[2.24,1.17,'water'],[.33,2.2,'bronze']])add(k,new T.CylinderGeometry(r,r,h,48),x,h/2,z);
    publicBoxes.push({x:X+x,z:Z+z,w:5.08,d:5.08,h:1.15,y:deck});
    for(let i=0;i<12;i++){
     const a=i*Math.PI/6;
     const path=new T.CatmullRomCurve3([new T.Vector3(0,2.2,0),new T.Vector3(.92,2.65,0),new T.Vector3(1.76,1.13,0)]);
     add('water',new T.TubeGeometry(path,10,.038,5),x,0,z,a);
    }
    sign('حديقة الضاحية',x,1.1,z+21,5,1.21);
    block('stone',x,z+20.7,5.6,1.9,.56);
   }
   if(type==='market'){
    const labels=['مخبز','صيدلية','تموينات','قهوة'];
    for(let i=0;i<4;i++){
     const u=x-15+10*i;
     // Open shopfront, display shelving, a clear central entrance and side glazing.
     block('stone',u,z-13.25,9.97,5.55,.5);
     block('stone',u-4.85,z-5,.28,5.55,17);
     if(i===3)block('stone',u+4.85,z-5,.28,5.55,17);
     box('stone',u,5.47,z-5,10,.25,17);
     box('stone',u,4.72,z+3.38,10,1.48,.25);
     box('light',u,5.29,z-2,4,.15,.55);
     for(const side of [-1,1]){
      block('glass',u+side*3,z+3.56,3.67,3.98,.09);
      block('walnut',u+side*4.16,z-3,1,2.43,10);
      for(let j=0;j<3;j++){
       box('oak',u+side*3.52,.64+j*.72,z-3,.39,.09,10);
       for(let k=0;k<8;k++)box(['clay','teal','white','yellow'][(k+j+i)%4],u+side*3.55,.89+j*.72,z-7.3+k*1.24,.28,.4,.79);
      }
     }
     block('walnut',u-1.25,z-8.5,4,1,.8);
     box('marble',u-1.25,1.02,z-8.5,4.2,.09,.97);

     for(const j of [-4.75,-1.16,1.16,4.75])box('bronze',u+j,2,z+3.64,.085,3.87,.12);
     box('walnut',u,4,z+4.5,9.97,.16,2.4);
     sign(labels[i],u,4.75,z+3.54,6,1.19,0,['#743922','#106353','#154064','#4d372a'][i]);
     for(const j of [-1,1])box('paint',u+2.5*j,.01,z+15,.09,.018,5.5);
     bench(u,z+6.55,1);
    }
   }
   if(type==='school'){
    block('plaster',x,z+8,40,8,15);
    for(const a of [-1,1]){
     for(const h of [2.2,5.82])for(let i=0;i<5;i++){
      box('glass',x+a*(5+3*i),h,z+.42,2.44,2.12,.1);
      box('bronze',x+a*(5+3*i),h+1.17,z+.15,2.61,.13,.62);
     }
     block('stone',x+a*3,z-.6,.54,5.4,2.3);
    }
    box('stone',x,8.05,z+8,40.68,.38,15.57);
    box('teal',x,3.98,z+.16,40,.27,.82);
    for(const a of [-1,1]){
     for(let j=0;j<5;j++)box('stone',x+a*(6.5+j*3),4,z+.28,.23,8,.48);
     for(let j=0;j<3;j++)box('glass',x+a*20.06,5.44,z+4+j*4,.14,2.1,2.84);
    }
    box('walnut',x,2,z+.32,4.42,4,.28);box('teal',x,5.5,z-.75,9,1.64,2.7);
    sign('مدرسة الحسن بن علي',x,5.5,z-2.11,8.8,1.5,Math.PI);
    box('clay',x,.02,z-13,26,.044,13);
    for(const a of [-1,1]){
     box('paint',x,.05,z-13+a*6,25,.012,.11);
     box('paint',x+a*12.4,.05,z-13,.11,.012,12);
     for(const t of [-1,1])box('white',x+12.4*a,1,z-13+t*1.9,.1,2,.1);
     box('white',x+12.4*a,2,z-13,.1,.1,3.88);
    }
    box('paint',x,.05,z-13,.1,.012,12);
    add('paint',new T.RingGeometry(2.1,2.21,48).rotateX(-Math.PI/2),x,.06,z-13);
   }
   if(type==='mosque'){
    // Open prayer hall and colonnade facing the boulevard.
    block('plaster',x,z+16,30,6,.44);
    for(const a of [-1,1]){
     for(let j=0;j<3;j++){
      const u=x+a*(4+4.24*j);
      box('bronze',u,2.35,z-10.26,2.28,3.3,.11);
      box('teal',u,2.36,z-10.33,2.03,3.06,.08);
      for(let l=-2;l<=2;l++)box('bronze',u+l*.34,2.36,z-10.39,.046,3.06,.06);
      box('stone',u,.66,z-10.35,2.48,.14,.26);
     }
     for(let j=0;j<5;j++){
      const v=z-7+4.91*j;
      box('stone',x+15.04*a,3,v,.25,6,.49);
      box('glass',x+15.021*a,3.09,v+1.99,.07,3.43,2.31);
      box('bronze',x+15.07*a,3.09,v+1.99,.07,3.43,.083);
     }
    }
    for(const s of [-1,1]){
     block('plaster',x+14.8*s,z+3,.4,6,26);
     block('stone',x+s*8.5,z-10,13,6,.42);
     for(let i=0;i<4;i++){
      const u=x+s*(2.9+3.6*i);
      block('marble',u,z-13,.4,4.5,.4);
      box('bronze',u,4.31,z-13,.71,.38,.71);
     }
    }
    box('stone',x,4.59,z-11.8,30,.24,3.95);
    box('stone',x,6.1,z+3,30.6,.35,26.6);
    box('bronze',x,6.34,z+3,30.78,.13,26.78);
    for(let j=0;j<9;j++)box('light',x-12+j*3,5.88,z,1.18,.11,1.18);
    for(let j=0;j<4;j++){
     const a=j*Math.PI/4;
     add('bronze',new T.TorusGeometry(7.24,.046,5,48,Math.PI),x,6.2,z+3,a);
    }
    box('jade',x,.023,z+3,29,.05,25.5);
    for(let i=0;i<13;i++)box('linen',x,.055,z-9+2*i,29,.012,.085);
    sign('جامع الضاحية',x,5.38,z-10.24,6,1.16,Math.PI);
    add('teal',new T.SphereGeometry(7.2,36,16,0,2*Math.PI,0,Math.PI/2),x,6.2,z+3);
    add('bronze',new T.CylinderGeometry(.045,.32,2,12),x,14.2,z+3);
    const tx=x-17;
    block('stone',tx,z-10,3.75,7,3.75);
    for(const [h,r1,r2,t,k] of [[12,1.2,1.84,10,'plaster'],[16.55,2,1.55,.9,'bronze'],[19,.84,1.11,4,'stone'],[21,1.36,1.1,.4,'bronze'],[22.5,0,1.08,2.8,'teal']])
     add(k,new T.CylinderGeometry(r1,r2,t,12),tx,h,z-10);
   }
  }
  // Median pockets stop short of each intersection. Raised crossings leave a full lane on either side.
  for(const x of xs){
   box('stone',x,-.026,0,41,.19,2.16);
   box('grass',x,.08,0,40,.055,1.92);
   for(let i=-2;i<=2;i++)palm(x+i*8,0,5.64);
   publicBoxes.push({x:X+x,z:Z,w:20.45,d:1,h:.4,y:road});
   for(const side of [-1,1]){
    box('yellow',x,mark,1.36*side,41,.012,.13);
    for(const d of [-1,1])for(let i=0;i<8;i++)
     box('paint',x+22.7*d,mark,side*(1.57+.9*i),2.7,.017,.4);
   }
  }
  for(const side of [-1,1]){
   block('stone',119,side*10.6,.8,6.55,.8);
   box('light',119.414,3.45,side*10.6,.04,4,.28);
  }
  box('walnut',119,6.7,0,1.07,.59,22);
  box('bronze',119,7.84,0,.5,2.28,13.7);
  sign('ضاحية الملك فهد',119.27,7.8,0,13.46,2.11,Math.PI/2);
  sign('طريق مطار عرعر  ↑',118.73,7.8,0,13.46,2.11,-Math.PI/2);
  seatPoints.push(...seats);
  for(const [k,b] of batches){
   const g=new T.BufferGeometry();
   for(const [name,data,size] of [['position',b.pos,3],['normal',b.normal,3],['uv',b.uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
   g.setIndex(b.ix);
   const m=new T.Mesh(g,mat(k));m.name='Fahd '+k;m.receiveShadow=true;m.castShadow=!['road','paint','paving','yellow','grass'].includes(k);root.add(m);
  }
  batches.clear();
  const context={y:deck};
  const publicSite={area:{x:X,z:Z,w:130,d:133},p:{kind:'fahdPublic'},solids:[...publicBoxes,{x:X+31.5,z:Z-40,w:20,d:8.5,y:deck+5.34,h:.26},
   {x:X-31.5,z:Z+38,w:15.3,d:13.3,y:deck+5.92,h:.36}]};
  function* cameraSites(){
   yield publicSite;
   for(const v of homes)if(v.m&&!v.excluded)yield v;
  }
  const design=G.createDiyarBuild({S:context,edge:[],structures:cameraSites});
  const local=(p,x,z)=>p.r?[p.x-x,p.z-z]:[x-p.x,z-p.z];
  // Batch each finish channel across the entire district. Glazing stays neutral.
  function shell(channel){
   const pos=[],normal=[],color=[],ix=[],cube=new T.BoxGeometry();
   function panel(x,y,z,w,h,d,tint){
    if((tint===beige?1:tint===wood?2:tint===glass?3:0)!==channel)return;
    const offset=pos.length/3,a=cube.attributes,c=new T.Color(tint).convertSRGBToLinear();
    for(let i=0;i<a.position.count;i++){
     pos.push(x+w*a.position.getX(i),y+h*a.position.getY(i),z+d*a.position.getZ(i));
     normal.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));color.push(c.r,c.g,c.b);
    }
    for(const j of cube.index.array)ix.push(offset+j);
   }
   const beige=0xd6bea0,wood=0x815137,glass=0x527887;
   panel(0,-.04,0,24,.08,24,beige);panel(-2.5,3.98,-2.5,15,7.96,15,0xfff1de);
   for(const s of [-1,1]){
    panel(11.86*s,1.25,0,.25,2.5,24,beige);
    panel(0,1.25,11.84*s,24,2.5,.24,beige);
   }
   for(const x of [-2.63,8.48])panel(x,1.28,11.98,x>0?5.64:1.66,2.56,.05,wood);
   for(const h of [1.74,5.19]){
    for(const x of [-7.75,-2.5,2.7])panel(x,h,5.03,2.5,2,.1,glass);
    for(const x of [-9.88,-5.13,1.47,4.87])panel(x,h,5.18,.36,3.45,.46,beige);
    for(const x of [-10.01,5.01])for(const z of [-8,-2.8,2.5])panel(x,h,z,.12,1.9,1.55,glass);
    panel(-2.5,h+1.53,5.24,15.48,.29,.7,beige);
   }
   for(const x of [-7.75,2.7])for(const h of [1.74,5.19]){
    for(const side of [-1,1])panel(x+side*1.34,h,5.16,.27,2.11,.28,wood);
    panel(x,h+1,5.15,2.94,.14,.35,wood);
   }
   for(const x of [-3.5,3.3])for(const z of [-8.4,-3.75])panel(x,8.2,z,.18,2.6,.18,wood);
   panel(-.1,9.55,-6.09,7.24,.19,5.1,wood);
   panel(8.45,3.2,-3.8,6.25,.19,10.74,wood);
   panel(0,2.62,11.83,24,.13,.34,beige);
   for(const x of [-3.58,-1.68,5.55,11.42])panel(x,1.37,11.8,.23,2.74,.37,wood);
   for(const x of [-8.72,-5.95,1.1,3.86])panel(x,1.75,-10.015,1.6,2,.1,glass);
   for(const x of [5.45,11.46])for(const z of [-8.96,1.35])panel(x,1.6,z,.19,3.2,.19,wood);
   const g=new T.BufferGeometry();
   for(const [name,data] of [['position',pos],['normal',normal],['color',color]])g.setAttribute(name,new T.Float32BufferAttribute(data,3));
   g.setIndex(ix);cube.dispose();
   return g;
  }
  const far=[0,1,2,3].map(channel=>{
   const mesh=new T.InstancedMesh(shell(channel),new T.MeshStandardMaterial({vertexColors:true,roughness:.68}),lots.length);
   mesh.frustumCulled=false;mesh.receiveShadow=mesh.castShadow=true;root.add(mesh);
   return mesh;
  });
  const hidden=new T.Matrix4().makeScale(0,0,0),pool=[];
  for(const [i,p] of lots.entries()){
   const idx=lotColors[i]%home.finishes.length;
   const transform=new T.Matrix4().makeRotationY(p.r*Math.PI/2).setPosition(p.x-X,0,p.z-Z);
   far.forEach((mesh,j)=>{
    mesh.setMatrixAt(i,transform);
    if(j<3)mesh.setColorAt(i,new T.Color(home.finishes[idx][j]).convertSRGBToLinear());
   });
   homes.push({p,idx,i,transform,...design.shapes(p)});
  }
  const template=()=>home.model(T,'dar24');
  let master=null;
  function enter(v){
   if(!master)master=template();
   const m=pool.pop()||master.clone(true);
   home.style(m,v.idx);
   m.position.set(v.p.x-X,0,v.p.z-Z);m.rotation.y=v.p.r*Math.PI/2;
   root.add(m);v.m=m;
  }
  function step(dt){
   const actor=S.car||S,x=actor.x,z=actor.z;
   root.visible=S.over||contains(x,z,550);
   if(!root.visible)return;
   const limit=S.over?0:mobile?25:32;
   for(const v of homes){
    const dist=Math.hypot(x-v.p.x,z-v.p.z);
    const close=!v.excluded&&limit>0&&dist<limit+(v.m?3:0);
    if(close!==!!v.m||v.changed){
     if(close&&!v.m)enter(v);
     if(!close&&v.m){root.remove(v.m);pool.push(v.m);v.m=null}
     for(const mesh of far){
      mesh.setMatrixAt(v.i,close||v.excluded?hidden:v.transform);
      mesh.instanceMatrix.needsUpdate=true;
     }
     v.changed=false;
    }
    if(close){
    home.step(v,S,dt,local);
    // Upholstery and fixtures are occluded by two rows of stone walls from the street.
    for(const m of v.m.children)if(['linen','jade','white','steel','black'].includes(m.name))m.visible=dist<16;
   }
   }
  }
  // Saved private structures have priority over a public villa occupying their parcel.
  function reserve(records){
   const parcels=Array.from(records).filter(v=>contains(v.p.x,v.p.z,24));
   for(const v of homes){
    const excluded=parcels.some(r=>design.overlap(r.area,v.area,.05));
    if(!!v.excluded!==excluded){v.excluded=excluded;v.changed=true}
   }
  }
  const at=(x,z)=>homes.find(v=>!v.excluded&&design.inside(v.area,x,z,0));
  function inside(x,z){
   if(!contains(x,z))return false;
   const v=at(x,z);if(!v)return false;
   const [u,w]=local(v.p,x,z);return u>=-10&&u<=5&&w>=-10&&w<=5;
  }
  function surface(x,z,y){
   if(!contains(x,z))return null;
   const v=at(x,z);
   if(v){
    const [u,w]=local(v.p,x,z);
    return deck+home.surface(u,w,(y??deck)-deck);
   }
   return blocks.some(b=>Math.abs(x-X-b.x)<=26&&Math.abs(z-Z-b.z)<=26)?deck:road;
  }
  function collide(p,r,from){
   if(!contains(p.x,p.z,r))return false;
   const x=p.x,z=p.z;
   context.y=p.y??from?.y??deck;
   for(const v of homes)if(!v.excluded&&design.inside(v.area,p.x,p.z,r+.1))design.collide(p,r,v);
   for(const b of publicBoxes){
    if(context.y>=b.y+b.h||context.y+1.65<=b.y)continue;
    const u=b.w+r-Math.abs(p.x-b.x),w=b.d+r-Math.abs(p.z-b.z);
    if(u<=0||w<=0)continue;
    if(u<w)p.x+=Math.sign(p.x-b.x||1)*u;else p.z+=Math.sign(p.z-b.z||1)*w;
   }
   return x!==p.x||z!==p.z;
  }
  function nearby(check){
   if(!contains(S.x,S.z))return;
   const v=at(S.x,S.z);if(!v?.m)return;
   const side=v.p.r?-1:1;
   for(const [u,w,h,a] of home.plans.dar24.chairs)
    check({x:v.p.x+u*side,z:v.p.z+w*side,y:deck+h,angle:a+v.p.r*Math.PI/2,anchor:v.m,label:'كنبة الدار'});
  }
  function camera(x,y,z,ex,ey,ez){
   if(!contains(x,z,15))return 1;
   return design.camera(x,y,z,ex,ey,ez);
  }
  const publicRoofs=[
   {x:X-31.5,z:Z+38,w:30.6,d:26.6,base:deck,h:6.275},
   {x:X-31.5,z:Z+23.2,w:30,d:3.95,base:deck,h:4.71},
   {x:X+31.5,z:Z-40,w:40,d:17,base:deck,h:5.595},
   {x:X+31.5,z:Z+43,w:40,d:15,base:deck,h:8.24}
  ];
  const weatherShelters=[...publicRoofs,...homes.map(v=>({...home.cover(v.p),get disabled(){return v.excluded}}))];
  function sheltered(x,y,z){
   if(!contains(x,z))return false;
   if(y<deck+home.roof&&inside(x,z))return true;
   return publicRoofs.some(b=>y<b.base+b.h&&Math.abs(x-b.x)<=b.w/2&&Math.abs(z-b.z)<=b.d/2);
  }
  step(0);
  return {root,homes,step,inside,weatherShelters,sheltered,surface,collide,nearby,camera,reserve};
 }
 G.FahdDistrict={create,contains,entry,points,routes,map,lots,blocks};
})(window);
