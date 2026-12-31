// A separately streamed biome beyond the original 2.56 km square.
// All coordinates are real world-space metres; the mesh, navigation and
// water depth use the same deterministic height grid.
(function(){
 const X=2120,Z=510,RX=540,RZ=425,STEP=5,MINX=1490,MINZ=-65,NX=253,NZ=231;
 const MAXX=MINX+(NX-1)*STEP,MAXZ=MINZ+(NZ-1)*STEP,CHUNK=160;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
 const smooth=(a,b,v)=>{const n=clamp((v-a)/(b-a),0,1);return n*n*(3-2*n)};
 function hash(x,z,s=0){let n=(Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(s,1274126177))>>>0;n=Math.imul(n^(n>>>13),1274126177)>>>0;return ((n^(n>>>16))>>>0)/4294967296}
 function noise(x,z,s){const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);return mix(mix(hash(i,j,s),hash(i+1,j,s),u),mix(hash(i,j+1,s),hash(i+1,j+1,s),u),v)}
 const trails=[[-445,0],[-320,0],[-270,-122],[-155,-226],[38,-240],[215,-171],[296,-45],[255,119],[116,238],[-95,240],[-260,145],[-320,0]];
 const zones=[{name:'وادي العمالقة',x:-120,z:-95,r:77,y:10},{name:'سهل الديناصورات',x:134,z:85,r:90,y:13},{name:'مرج السرخس',x:-85,z:166,r:66,y:9}];
 const gaussian=(x,z,a,b,rx,rz)=>Math.exp(-(((x-a)/rx)**2+((z-b)/rz)**2));
 function segment(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(px-a[0]-dx*t,pz-a[1]-dz*t)}
 function pathDist(x,z){x-=X;z-=Z;let d=Infinity;for(let i=1;i<trails.length;i++)d=Math.min(d,segment(x,z,trails[i-1],trails[i]));for(const v of zones)d=Math.min(d,segment(x,z,trails.reduce((a,b)=>Math.hypot(a[0]-v.x,a[1]-v.z)<Math.hypot(b[0]-v.x,b[1]-v.z)?a:b),[v.x,v.z]));return d}
 function radial(x,z){const a=Math.atan2(z/RZ,x/RX),shape=1+.065*Math.sin(a*3+.5)+.04*Math.sin(a*7-1.1)+.025*Math.cos(a*11);return Math.hypot(x/RX,z/RZ)/shape}
 function raw(wx,wz){
  const x=wx-X,z=wz-Z,r=radial(x,z),shore=1-r;
  if(shore<=0)return Math.max(-13,shore*48);
  const inland=smooth(0,.22,shore);
  let y=shore<.09?shore*65:5.85;
  y+=inland*(5.5+noise(x/95,z/95,101)*7+noise(x/31,z/31,103)*2.1+noise(x/12,z/12,109)*.65);
  y+=inland*(57*gaussian(x,z,78,-260,142,83)+30*gaussian(x,z,242,-157,95,110)+27*gaussian(x,z,-180,290,100,65));
  // A coastal inlet; inland habitat flats remain well above the tide.
  y=mix(y,-5,gaussian(x,z,442,143,90,68)*.96);
  for(const v of zones){const d=Math.hypot(x-v.x,z-v.z);y=mix(y,v.y,1-smooth(v.r*.78,v.r+28,d))}
  const d=pathDist(wx,wz);
  if(d<11&&shore>.045){const gentle=6+inland*(5.5+noise(x/95,z/95,101)*7);y=mix(gentle,y,smooth(6,18,d))}
  for(const v of zones){const d=Math.hypot(x-v.x,z-v.z);y=mix(y,v.y,1-smooth(v.r*.84,v.r+24,d))}
  const arrival=gaussian(x,z,-420,0,42,33);y=mix(y,3.6,arrival*.98);
  return y;
 }
 // Lazily materialize once; hAt must never sample a different mathematical surface.
 let grid;
 function heights(){if(grid)return grid;grid=new Float32Array(NX*NZ);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)grid[j*NX+i]=raw(MINX+i*STEP,MINZ+j*STEP);return grid}
 function inside(x,z){return x>=MINX&&x<=MAXX&&z>=MINZ&&z<=MAXZ}
 function height(x,z){if(!inside(x,z))return -13;const h=heights(),fx=(x-MINX)/STEP,fz=(z-MINZ)/STEP,i=Math.min(NX-2,Math.floor(fx)),j=Math.min(NZ-2,Math.floor(fz)),u=fx-i,v=fz-j,a=h[j*NX+i],b=h[j*NX+i+1],c=h[(j+1)*NX+i],d=h[(j+1)*NX+i+1];return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)}
 const points=[['جزيرة الديناصورات · المرسى',X-420,Z],...zones.map(v=>[v.name,X+v.x,Z+v.z]),['مطل الغابة الشاهقة',X+78,Z-260],['خليج الغابة',X+350,Z+210]];
 const dock={x0:1558,x1:1610,z:Z,width:6,y:2.6,boatX:1575,boatZ:Z+5};
 const deckHeight=(x,z)=>x>=dock.x0&&x<=dock.x1&&Math.abs(z-dock.z)<=dock.width/2?dock.y:null;
 const land=(x,z)=>inside(x,z)&&height(x,z)>-.25;
 const area=(x,z)=>x>1280&&x<=MAXX+48&&Math.abs(z)<=1280;
 const worldX=x=>clamp(x,-1276,MAXX+44);
 function clear(x,z,buffer=0){return pathDist(x,z)>11+buffer&&!zones.some(v=>Math.hypot(x-X-v.x,z-Z-v.z)<v.r+buffer)&&Math.hypot(x-(X-420),z-Z)>40+buffer}
 let layout;
 function placements(){
  if(layout)return layout;
  const map=new Map(),trees=[],rocks=[],ferns=[],colliders=new Map();
  function chunk(x,z){const a=Math.floor(x/CHUNK),b=Math.floor(z/CHUNK),key=a+','+b;if(!map.has(key))map.set(key,{x:a*CHUNK,z:b*CHUNK,trees:[],rocks:[],ferns:[]});return map.get(key)}
  function collider(x,z,r){const a=Math.floor(x/16),b=Math.floor(z/16),key=a+','+b;if(!colliders.has(key))colliders.set(key,[]);colliders.get(key).push({x,z,r})}
  for(let j=Math.floor(MINZ/15);j<=MAXZ/15;j++)for(let i=Math.floor(MINX/15);i<=MAXX/15;i++){
   const x=i*15+hash(i,j,31)*11,z=j*15+hash(i,j,37)*11,y=height(x,z);
   if(y<5.1||!clear(x,z,2)||Math.max(Math.abs(height(x+3,z)-y),Math.abs(height(x,z+3)-y))>2.0)continue;
   if(noise(x/45,z/45,72)<.19&&hash(i,j,11)<.65)continue;
   const species=hash(i,j,55)<.69?0:1,h=26+hash(i,j,59)*25+(hash(i,j,61)>.94?15:0),r=species===0?h*.032:h*.025;
   const t={x,z,y,h,r,species,layer:0,rot:hash(i,j,65)*Math.PI*2,tint:hash(i,j,67)};
   trees.push(t);chunk(x,z).trees.push(t);collider(x,z,r*.95);
  }
  // Layered succession: preserve the original giant trees, then fill
  // the gaps with mid-canopy trees and young growth. The spatial index
  // leaves walkable gaps and keeps all original paths and habitats clear.
  function room(x,z,r,spacing){
   const a=Math.floor(x/16),b=Math.floor(z/16);
   for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const v of colliders.get(i+','+j)||[])
    if(Math.hypot(v.x-x,v.z-z)<Math.max(spacing,v.r+r+1.5))return false;
   return true;
  }
  for(let i=0;i<5200;i++){
   const x=MINX+hash(i,1,81)*(MAXX-MINX),z=MINZ+hash(i,2,81)*(MAXZ-MINZ),y=height(x,z);
   if(y<1.2||!clear(x,z,2))continue;
   if(i<1800&&hash(i,4,81)<.19){const r=1+hash(i,5,81)*3.6;const o={x,z,y,r,h:r*(.8+hash(i,6,81)),rot:hash(i,7,81)*6.28,tint:hash(i,9,81)};rocks.push(o);chunk(x,z).rocks.push(o);collider(x,z,r*.78)}
   else if(y>3.4){const o={x,z,y,h:1.1+hash(i,5,81)*3.6,rot:hash(i,7,81)*6.28,tint:hash(i,9,81)};ferns.push(o);chunk(x,z).ferns.push(o)}
  }
  for(const [layer,step,minH,maxH,spacing,salt] of [[1,8.5,13,33,4.2,171],[2,5.5,4.5,12,2.5,212]]){
   for(let j=Math.floor(MINZ/step);j<=MAXZ/step;j++)for(let i=Math.floor(MINX/step);i<=MAXX/step;i++){
    const x=i*step+hash(i,j,salt)*step*.93,z=j*step+hash(i,j,salt+1)*step*.93,y=height(x,z);
    if(y<4.2||!clear(x,z,layer===1?3:2)||Math.max(Math.abs(height(x+2,z)-y),Math.abs(height(x,z+2)-y))>1.6)continue;
    const patch=noise(x/26,z/26,salt+2);
    if(patch<.23||hash(i,j,salt+3)<(layer===1?.08:.17))continue;
    const h=mix(minH,maxH,hash(i,j,salt+4)),species=hash(i,j,salt+5)<.62?0:1,r=h*(species===0?.029:.023);
    if(!room(x,z,r,spacing))continue;
    const t={x,z,y,h,r,species,layer,rot:hash(i,j,salt+6)*Math.PI*2,tint:hash(i,j,salt+7)};
    trees.push(t);chunk(x,z).trees.push(t);collider(x,z,r*.95);
   }
  }
  return layout={chunks:[...map.values()],trees,rocks,ferns,colliders};
 }
 function collide(p,radius){
  if(!inside(p.x,p.z))return false;let hit=false;
  const a=Math.floor(p.x/16),b=Math.floor(p.z/16),cells=placements().colliders;
  for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const t of cells.get(i+','+j)||[]){
   const dx=p.x-t.x,dz=p.z-t.z,d=Math.hypot(dx,dz),r=radius+t.r;
   if(d<r){if(d<.0001)p.x=t.x+r;else{p.x=t.x+dx*r/d;p.z=t.z+dz*r/d}hit=true}
  }return hit;
 }
 function depthTexture(T){const data=new Uint8Array(NX*NZ),h=heights();for(let i=0;i<h.length;i++)data[i]=Math.round(clamp((2-h[i])/12,0,1)*255);const t=new T.DataTexture(data,NX,NZ,T.LuminanceFormat,T.UnsignedByteType);t.unpackAlignment=1;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
 function terrain(T){
  const h=heights(),p=new Float32Array(h.length*3),c=new Float32Array(p.length),uv=new Float32Array(h.length*2),idx=new Uint16Array((NX-1)*(NZ-1)*6);
  const col=new T.Color(),sand=new T.Color(0x9d8b61),deep=new T.Color(0x354628),meadow=new T.Color(0x597b37),stone=new T.Color(0x716c62),track=new T.Color(0x8d7550);
  let k=0;
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const n=j*NX+i,x=MINX+i*STEP,z=MINZ+j*STEP,y=h[n];p.set([x,y,z],n*3);uv.set([x*.14,z*.14],n*2);
   const variation=noise(x/27,z/27,96),slope=Math.hypot(height(x+2,z)-height(x-2,z),height(x,z+2)-height(x,z-2))/4;
   col.copy(sand).lerp(deep,smooth(1.4,6.0,y)).lerp(meadow,smooth(.36,.76,variation)*.58).lerp(stone,smooth(.44,.95,slope)*smooth(7,18,y));
   if(y>2.7)col.lerp(track,(1-smooth(3.9,9.5,pathDist(x,z)))*.88);
   col.multiplyScalar(.67+.42*variation+.15*hash(i,j,25));c.set(col.toArray(),n*3);
   if(i<NX-1&&j<NZ-1){idx.set([n,n+NX,n+1,n+1,n+NX,n+NX+1],k);k+=6}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();return g;
 }
 // Shared tree variants: tapered buttress roots and branching trunks plus
 // irregular layered crowns. Instance data is the only per-tree allocation.
 function models(T,mobile){
  const Y=new T.Vector3(0,1,0),dummy=new T.Object3D();
  function mesh(parts){
   const p=[],n=[],c=[];
   for(const {g,color} of parts){const q=g.index?g.toNonIndexed():g,pa=q.getAttribute('position'),na=q.getAttribute('normal'),ca=q.getAttribute('color');for(let i=0;i<pa.count;i++){p.push(pa.getX(i),pa.getY(i),pa.getZ(i));n.push(na.getX(i),na.getY(i),na.getZ(i));const v=.87+.23*hash(i,p.length,9);c.push((ca?.getX(i)??color[0])*v,(ca?.getY(i)??color[1])*v,(ca?.getZ(i)??color[2])*v)}q.dispose();if(q!==g)g.dispose()}
   const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(p,3));out.setAttribute('normal',new T.Float32BufferAttribute(n,3));out.setAttribute('color',new T.Float32BufferAttribute(c,3));out.computeBoundingSphere();return out;
  }
  function cylinder(parts,a,b,ra,rb,col,sides){const f=new T.Vector3(...a),t=new T.Vector3(...b),v=t.clone().sub(f),g=new T.CylinderGeometry(rb,ra,v.length(),sides,1);dummy.position.copy(f.add(t).multiplyScalar(.5));dummy.quaternion.setFromUnitVectors(Y,v.normalize());dummy.scale.set(1,1,1);dummy.updateMatrix();g.applyMatrix4(dummy.matrix);parts.push({g,color:col})}
  function trunkForm(parts,detail,species){
   const rings=detail?15:5,sides=detail?14:6,positions=[],indices=[],colors=[];
   const radius=species===0?.031:.025;
   for(let i=0;i<=rings;i++){const y=i/rings,ox=Math.sin(y*5.1)*.008*y,oz=Math.sin(y*3.4+1.7)*.009*y;
    for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,flute=1+.12*Math.sin(a*5)+.055*Math.sin(y*34+a*3);const r=(radius*Math.pow(1-y,.81)+.0017)*(1+.52*Math.exp(-y*21))*flute;positions.push(ox+Math.cos(a)*r,y*.95,oz+Math.sin(a)*r);const b=.76+.31*hash(j,1,88)+.13*Math.sin(y*79+j);colors.push(.31*b,.218*b,.126*b)}
   }
   for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides,c=a+sides,d=b+sides;indices.push(a,c,b,b,c,d)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();parts.push({g,color:[1,1,1]})
  }
  function tuft(parts,x,y,z,sx,sy,sz,seed,detail,col){
   const g=new T.IcosahedronGeometry(1,detail),a=g.getAttribute('position'),n=g.getAttribute('normal'),v=new T.Vector3();
   for(let i=0;i<a.count;i++){const u=a.getX(i),w=a.getY(i),q=a.getZ(i),k=1+.17*Math.sin(u*13+seed)*Math.cos(w*8+q*7)+.055*Math.sin(q*23+u*10);a.setXYZ(i,u*k*sx+x,w*k*sy+y,q*k*sz+z);v.set(u/sx,w/sy,q/sz).normalize();n.setXYZ(i,v.x,v.y,v.z)}
   parts.push({g,color:col})
  }
  function tree(species,detail){
   const trunk=[],leaf=[],brown=[.33,.225,.13],bark=[.24,.17,.105],green=species===0?[.23,.47,.17]:[.17,.36,.20];
   trunkForm(trunk,detail,species);
   for(let i=0;i<(detail?6:3);i++){const a=i*6.283/(detail?6:3),x=Math.cos(a),z=Math.sin(a),length=.049+.019*hash(i,2,90);
    cylinder(trunk,[x*length,-.002,z*length],[x*.038,.023,z*.038],.003,.011,bark,detail?7:4);
    cylinder(trunk,[x*.038,.023,z*.038],[x*.018,.095,z*.018],.011,.016,brown,detail?7:4)}
   const amount=species===0?(detail?13:6):(detail?11:5);
   for(let i=0;i<amount;i++){
    const a=i*2.39996,r=species===0?.085+.09*hash(i,4,19):.15*(1-i/amount)+.02;
    const h=species===0?.66+.24*hash(i,1,18):.43+.49*i/(amount-1),x=Math.cos(a)*r,z=Math.sin(a)*r;
    cylinder(trunk,[0,h-.14,0],[x,h,z],.0065,.0018,brown,detail?5:4);
    const s=species===0?.085+.035*hash(i,9,22):.095*(1-i/amount)+.035;
    tuft(leaf,x,h+.027,z,s,s*(species===0?.63:.43),s*(.80+.28*hash(i,7,21)),i,detail?1:0,green.map(v=>v*(.77+.35*hash(i,2,9))));
    if(detail)for(let j=0;j<4;j++){const b=j*2.1+a;tuft(leaf,x+Math.cos(b)*s*.66,h+.022+hash(i,j,8)*s*.4,z+Math.sin(b)*s*.6,s*.54,s*.34,s*.52,19+i+j,mobile?0:1,green.map(v=>v*(.88+.30*hash(i,j,29))))}
   }
   tuft(leaf,0,.94,0,species===0?.10:.055,.065,species===0?.10:.055,32,detail?1:0,green);
   return {trunk:mesh(trunk),leaves:mesh(leaf)}
  }
  // Very cheap distant silhouettes, still genuine 3D geometry with
  // individual trunk/crown positions. Never draw saplings at horizon.
  function distant(species){
   const trunk=[],leaf=[],brown=[.28,.20,.12],green=species===0?[.23,.47,.17]:[.17,.36,.20];
   cylinder(trunk,[0,0,0],[0,.93,0],.031,.007,brown,4);
   if(species===0){
    tuft(leaf,-.08,.80,.01,.20,.12,.16,1,0,green);
    tuft(leaf,.095,.85,-.03,.18,.12,.16,7,0,green);
    tuft(leaf,0,.94,.01,.13,.075,.13,9,0,green);
   }else{
    for(let i=0;i<3;i++){const r=.165-i*.043;tuft(leaf,0,.54+i*.18,0,r,.105,r,3+i,0,green)}
   }
   return {combined:mesh([...trunk,...leaf])};
  }
  const fernParts=[];
  // Fronds are a curved central rib with paired leaflets, not billboards.
  for(let f=0;f<9;f++){
   const a=f*2.39996,dx=Math.cos(a),dz=Math.sin(a);
   function fr(t,side){return [dx*t*.55-dz*side,Math.sin(t*Math.PI*.84)*.47+.03,dz*t*.55+dx*side]}
   for(let j=1;j<8;j++){
    const t=j/8,b=fr(t,0),next=fr(t+.10,0),w=.085*Math.sin(t*Math.PI);
    for(const side of [-1,1]){const tip=fr(t+.085,w*side),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([...b,...tip,...next],3));g.computeVertexNormals();fernParts.push({g,color:[.30,.54,.15]})}
   }
  }
  const rock=new T.DodecahedronGeometry(1,0),ra=rock.getAttribute('position');for(let i=0;i<ra.count;i++)ra.setXYZ(i,ra.getX(i)*(1+.19*Math.sin(ra.getY(i)*8)),ra.getY(i),ra.getZ(i)*(1+.16*Math.cos(ra.getX(i)*7)));rock.computeVertexNormals();
  return {distant:[distant(0),distant(1)],coarse:[tree(0,false),tree(1,false)],fine:[tree(0,true),tree(1,true)],fern:mesh(fernParts),rock};
 }
 function create(T,scene,mobile){
  const root=new T.Group();root.name='Prehistoric island';scene.add(root);
  const grain=new Uint8Array(128*128*4);
  for(let j=0;j<128;j++)for(let i=0;i<128;i++){const v=Math.round(172+39*hash(i,j,86)+36*noise(i/5,j/5,89));grain.set([v,v,v,255],(j*128+i)*4)}
  const tex=new T.DataTexture(grain,128,128,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:tex,roughness:.98});
  const ground=new T.Mesh(terrain(T),mat);ground.receiveShadow=true;root.add(ground);
  const wood=new T.MeshStandardMaterial({color:0x846545,roughness:.91}),posts=new T.MeshStandardMaterial({color:0x55462f,roughness:.92});
  const n=Math.ceil((dock.x1-dock.x0)/.42),plank=new T.InstancedMesh(new T.BoxGeometry((dock.x1-dock.x0)/n-.014,.19,dock.width),wood,n),dmy=new T.Object3D();
  for(let i=0;i<n;i++){dmy.position.set(dock.x0+(i+.5)*(dock.x1-dock.x0)/n,dock.y-.095,dock.z);dmy.updateMatrix();plank.setMatrixAt(i,dmy.matrix)}
  plank.receiveShadow=true;root.add(plank);
  for(let x=dock.x0+1;x<dock.x1;x+=5)for(const side of [-1,1]){
   const post=new T.Mesh(new T.CylinderGeometry(.12,.18,dock.y+2.8,7),posts);post.position.set(x,(dock.y-2.8)/2,dock.z+side*2.8);root.add(post);
  }
  root.visible=false;
  const data=placements(),p=new T.Object3D(),color=new T.Color(),frustum=new T.Frustum(),projectionView=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),178);let assets,quality=mobile?'auto':'high',lastX=Infinity,lastZ=Infinity,queue=[];
  const bark=new T.MeshStandardMaterial({vertexColors:true,roughness:.94}),leaf=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}),rockMat=new T.MeshStandardMaterial({color:0x7a796c,roughness:.98,flatShading:true});
  // Bark micro-grain is evaluated in tree-local coordinates: vertical
  // irregular grooves continue along the tapered trunk at any scale.
  bark.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vBarkLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBarkLocal=position;');
   shader.fragmentShader='varying vec3 vBarkLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float angle=atan(vBarkLocal.z,vBarkLocal.x);
    float cracks=sin(angle*38.+sin(vBarkLocal.y*75.)*1.9)+.47*sin(angle*91.+vBarkLocal.y*46.);
    float grain=smoothstep(.15,.80,cracks);
    diffuseColor.rgb*=.73+.27*grain+.12*sin(vBarkLocal.y*310.+angle*8.);
   `);
  };
  const timeUniform={value:0},windUniform={value:.15};
  leaf.onBeforeCompile=shader=>{
   shader.uniforms.forestT=timeUniform;shader.uniforms.forestWind=windUniform;
   shader.vertexShader='uniform float forestT,forestWind;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #ifdef USE_INSTANCING
     float shift=instanceMatrix[3].x*.036+instanceMatrix[3].z*.051;
     float sway=sin(forestT*1.65+shift)*.006*forestWind;
     transformed.x+=sway*pow(max(0.,transformed.y),2.);
     transformed.z+=sway*.63*max(0.,transformed.y);
    #endif
    #include <project_vertex>`);
  };
  function instanced(g,mat,list,scale,place,shadow){
   const m=new T.InstancedMesh(g,mat,list.length);m.castShadow=shadow&&!mobile;m.receiveShadow=shadow&&!mobile;
   list.forEach((v,i)=>{p.position.set(v.x,v.y+(place?place(v):0),v.z);p.rotation.set(0,v.rot,0);const s=scale(v);p.scale.set(...s);p.updateMatrix();m.setMatrixAt(i,p.matrix);color.setScalar(.74+.38*v.tint);m.setColorAt(i,color)});m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;m.frustumCulled=false;return m
  }
  function build(c,level){
   assets??=models(T,mobile);const group=new T.Group(),fine=level==='fine';
   // Detailed giants, simplified mid-canopy, and cheap saplings. This
   // keeps local silhouettes dense without multiplying expensive meshes.
   for(let i=0;i<2;i++)for(const lod of ['fine','coarse','distant']){
    const list=c.trees.filter(v=>v.species===i&&!(level==='distant'&&v.layer===2)&&
     (level==='distant'?'distant':v.layer===0?level:v.layer===1?(fine?'coarse':'distant'):'distant')===lod);
    if(!list.length)continue;
    const g=assets[lod][i],shadow=fine&&lod==='fine',scale=v=>[v.h,v.h,v.h];
    if(lod==='distant')group.add(instanced(g.combined,leaf,list,scale,null,false));
    else group.add(instanced(g.trunk,bark,list,scale,null,shadow),instanced(g.leaves,leaf,list,scale,null,shadow));
   }
   if(fine&&c.ferns.length)group.add(instanced(assets.fern,leaf,mobile?c.ferns.filter((_,i)=>i%2===0):c.ferns,v=>[v.h,v.h,v.h],null,false));
   if(c.rocks.length)group.add(instanced(assets.rock,rockMat,c.rocks,v=>[v.r,v.h,v.r],v=>v.h*.52,fine));
   root.add(group);return group;
  }
  function release(g){root.remove(g);g.traverse(m=>{if(m.isInstancedMesh)m.dispose()})}
  function step(x,z,over=false,time=0,wind=.15,camera=null){
   timeUniform.value=time;windUniform.value=.45+Math.min(2,Math.max(0,wind));
   const distance=Math.hypot(x-X,z-Z);root.visible=distance<1900||over;if(!root.visible){if(queue.length)queue=[];for(const c of data.chunks)if(c.group){release(c.group);c.group=null}lastX=Infinity;return}
   if(Math.hypot(x-lastX,z-lastZ)>18||over!==step.over){lastX=x;lastZ=z;step.over=over;queue=[];
    const far=quality==='low'?650:mobile?1050:1450,near=quality==='low'?0:mobile?85:155,mid=quality==='low'?155:mobile?145:285;
    const ranked=data.chunks.map(c=>({c,d:Math.hypot(x-clamp(x,c.x,c.x+CHUNK),z-clamp(z,c.z,c.z+CHUNK))})).sort((a,b)=>a.d-b.d);
    const fineSet=new Set(ranked.filter(o=>o.d<near).slice(0,mobile?2:5).map(o=>o.c));
    for(const {c,d} of ranked){const wanted=over?'distant':fineSet.has(c)?'fine':d<mid?'coarse':d<far?'distant':null;
     if(!wanted&&c.group){release(c.group);c.group=null}
     if(wanted&&(!c.group||c.detail!==wanted))queue.push({c,wanted,d});
    }queue.sort((a,b)=>b.d-a.d)
   }
   for(let i=0;i<2&&queue.length;i++){const {c,wanted}=queue.pop();const g=build(c,wanted);if(c.group)release(c.group);c.group=g;c.detail=wanted}
   // Instanced geometry's own bounding sphere describes only a single
   // tree; use conservative world-space chunk bounds for view culling.
   if(camera){camera.updateMatrixWorld(true);frustum.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
   for(const c of data.chunks)if(c.group){
    sphere.center.set(c.x+CHUNK/2,56,c.z+CHUNK/2);
    c.group.visible=!camera||frustum.intersectsSphere(sphere);
   }
  }
  function setQuality(q){quality=q;lastX=Infinity}
  return {root,step,setQuality,stats:{trees:data.trees.length,giants:data.trees.filter(t=>t.layer===0).length,midCanopy:data.trees.filter(t=>t.layer===1).length,youngTrees:data.trees.filter(t=>t.layer===2).length,rocks:data.rocks.length,ferns:data.ferns.length}}
 }
 function mapDraw(c,mx,mz,scale){
  c.beginPath();for(let i=0;i<=100;i++){const a=i*Math.PI*2/100,shape=1+.065*Math.sin(a*3+.5)+.04*Math.sin(a*7-1.1)+.025*Math.cos(a*11),x=mx(X+Math.cos(a)*RX*shape),z=mz(Z+Math.sin(a)*RZ*shape);i?c.lineTo(x,z):c.moveTo(x,z)}c.closePath();c.fillStyle='#366746';c.fill();c.strokeStyle='#d6c18f';c.lineWidth=3;c.stroke();
  c.beginPath();trails.forEach(([x,z],i)=>i?c.lineTo(mx(X+x),mz(Z+z)):c.moveTo(mx(X+x),mz(Z+z)));c.strokeStyle='#c4ae78';c.lineWidth=2;c.stroke();
  for(const z of zones){c.beginPath();c.arc(mx(X+z.x),mz(Z+z.z),Math.max(2,z.r*scale),0,Math.PI*2);c.fillStyle='#78a958';c.fill()}
 }
 const habitats=zones.map(v=>({name:v.name,x:X+v.x,z:Z+v.z,radius:v.r,y:v.y}));
 window.PrehistoricIsland={habitats,X,Z,RX,RZ,MINX,MINZ,MAXX,MAXZ,NX,NZ,STEP,points,zones,trails,dock,deckHeight,inside,area,land,height,pathDist,placements,collide,worldX,terrain,depthTexture,create,mapDraw};
})();
