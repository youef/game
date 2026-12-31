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
 function segment(px,pz,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.sqrt((px-a[0]-dx*t)**2+(pz-a[1]-dz*t)**2)}
 // The three habitat spurs never move. Resolve the nearest junctions
 // once instead of searching the whole trail for every placement sample.
 const route=trails.slice(1).map((b,i)=>[trails[i],b]);
 for(const {x,z} of zones){
  const d=([u,v])=>(u-x)**2+(v-z)**2;
  route.push([trails.reduce((a,b)=>d(a)<d(b)?a:b),[x,z]]);
 }
 function pathDist(x,z){
  let d=Infinity;
  for(const [a,b] of route)d=Math.min(d,segment(x-X,z-Z,a,b));
  return d;
 }
 function radial(x,z){const a=Math.atan2(z/RZ,x/RX),shape=1+.065*Math.sin(a*3+.5)+.04*Math.sin(a*7-1.1)+.025*Math.cos(a*11);return Math.hypot(x/RX,z/RZ)/shape}
 // Two spring-fed channels drain into a deep central lake. Relative metres.
 const lakeY=8,riverX=z=>17+12*Math.sin(z/35)+6*Math.sin(z/16)+14*smooth(88,145,z);
 const width=z=>10+29*Math.exp(-((z/44)**2))+14*Math.exp(-(((Math.abs(z)-154)/23)**2))+1.6*Math.cos(z*.16);
 const falls=[-1,1].map(sign=>({sign,x:X+riverX(sign*170),z:Z+sign*180,h:sign<0?52:38}));
 const outlooks=falls.map(({sign,x})=>[sign<0?'شلال التاج':'شلال السرخس',X+(sign<0?-6:53),Z+sign*119,sign]);
 function riverLevel(wx,wz){
  const z=wz-Z;
  return Math.abs(z)<=180&&Math.abs(wx-X-riverX(z))<width(z)+9?lakeY:0;
 }
 function gorge(x,z,y){
  const az=Math.abs(z),dx=Math.abs(x-riverX(z)),bank=dx-width(z);
  if(az<=188&&bank<23){
   const bed=lakeY-2.5-3*Math.exp(-((z/42)**2))*smooth(-10,12,x-riverX(z))+.55*noise(x/7,z/8,6);
   const profile=mix(bed,lakeY+2.3,smooth(-7,6,bank));
   y=mix(profile,y,smooth(6,23,bank));
  }
  for(const {x:cx,sign,h} of falls){
   const side=Math.abs(x-(cx-X)),u=z*sign;
   if(side<75&&u>145&&u<222){
    const ramp=smooth(173,182,u)*(1-smooth(191,221,u));
    const spur=smooth(30,48,side)*smooth(152,186,u)*(1-smooth(189,216,u));
    y=mix(y,lakeY+h-2+smooth(15,42,side)*(14+19*noise(x/9,z/11,32)),Math.max(ramp,spur)*(1-smooth(42,75,side)));
   }
  }
  return y;
 }
 function raw(wx,wz){
  const x=wx-X,z=wz-Z,r=radial(x,z),shore=1-r;
  if(shore<=0)return Math.max(-13,shore*48);
  const inland=smooth(0,.22,shore);
  let y=shore<.09?shore*65:5.85;
  y+=inland*(5.5+noise(x/95,z/95,101)*7+noise(x/31,z/31,103)*2.1+noise(x/12,z/12,109)*.65);
  y+=inland*(57*gaussian(x,z,78,-260,142,83)+30*gaussian(x,z,242,-157,95,110)+27*gaussian(x,z,-180,290,100,65));
  // Folded volcanic ridges outside the trail ring. Keep the ridge tops broken.
  const peaks=123*gaussian(x,z,-104,-318,105,60)+82*gaussian(x,z,125,-315,113,57)
     +117*gaussian(x,z,363,-91,69,91)+113*gaussian(x,z,-367,-117,67,90)
     +137*gaussian(x,z,69,313,147,61)+97*gaussian(x,z,-303,217,87,59);
  const fold=1-Math.abs(2*noise((x+z*.38)/45,z/61,84)-1);
  y=Math.min(154,y+smooth(.025,.16,shore)*peaks*(.53+.46*fold+.19*noise(x/14,z/15,91)));
  y=gorge(x,z,y);
  // A coastal inlet; inland habitat flats remain well above the tide.
  y=mix(y,-5,gaussian(x,z,442,143,90,68)*.96);
  for(const v of zones){const d=Math.hypot(x-v.x,z-v.z);y=mix(y,v.y,1-smooth(v.r*.78,v.r+28,d))}
  const d=pathDist(wx,wz);
  if(d<18&&shore>.045){const gentle=6+inland*(5.5+noise(x/95,z/95,101)*7);y=mix(gentle,y,smooth(6,18,d))}
  for(const v of zones){const d=Math.hypot(x-v.x,z-v.z);y=mix(y,v.y,1-smooth(v.r*.84,v.r+24,d))}
  const arrival=gaussian(x,z,-420,0,42,33);y=mix(y,3.6,arrival*.98);
  for(const [,a,b,sign] of outlooks){
   const distance=Math.hypot(wx-a,wz-b);
   if(distance<10)y=mix(sign<0?11.4:12.9,y,smooth(4,10,distance));
  }
  return y;
 }
 // Lazily materialize once; hAt must never sample a different mathematical surface.
 let grid;
 function heights(){if(grid)return grid;grid=new Float32Array(NX*NZ);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++)grid[j*NX+i]=raw(MINX+i*STEP,MINZ+j*STEP);return grid}
 function inside(x,z){return x>=MINX&&x<=MAXX&&z>=MINZ&&z<=MAXZ}
 function height(x,z){if(!inside(x,z))return -13;const h=heights(),fx=(x-MINX)/STEP,fz=(z-MINZ)/STEP,i=Math.min(NX-2,Math.floor(fx)),j=Math.min(NZ-2,Math.floor(fz)),u=fx-i,v=fz-j,a=h[j*NX+i],b=h[j*NX+i+1],c=h[(j+1)*NX+i],d=h[(j+1)*NX+i+1];return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)}
 const points=[['جزيرة الديناصورات · المرسى',X-420,Z],...zones.map(v=>[v.name,X+v.x,Z+v.z]),['مطل الغابة الشاهقة',X+78,Z-260],['خليج الغابة',X+350,Z+210],...outlooks.map(v=>v.slice(0,3)),['بحيرة الزمرد',X-30,Z]];
 const dock={x0:1558,x1:1610,z:Z,width:6,y:2.6,boatX:1575,boatZ:Z+5};
 const deckHeight=(x,z)=>x>=dock.x0&&x<=dock.x1&&Math.abs(z-dock.z)<=dock.width/2?dock.y:null;
 const land=(x,z)=>inside(x,z)&&height(x,z)>-.25;
 const area=(x,z)=>x>1280&&x<=MAXX+48&&Math.abs(z)<=1280;
 const worldX=x=>clamp(x,-1276,MAXX+44);
 function clear(x,z,buffer=0){return !riverLevel(x,z)&&!falls.some(f=>Math.abs(x-f.x)<48&&Math.abs(z-f.z)<23)
   &&!outlooks.some(([,a,b])=>Math.hypot(x-a,z-b)<7+buffer)
   &&Math.hypot(x-X+30,z-Z)>8+buffer&&pathDist(x,z)>11+buffer&&!zones.some(v=>Math.hypot(x-X-v.x,z-Z-v.z)<v.r+buffer)&&Math.hypot(x-(X-420),z-Z)>40+buffer}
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
  fill(-1,133,85);fill(0,2147,86);
  for(const [layer,step,minH,maxH,spacing,salt] of [[1,8.5,13,33,4.2,171],[2,5.5,4.5,12,2.5,212]]){
   if(layer===2)fill(1,4250,87);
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
  // Replant displaced groves on suitable slopes away from swimming and paths.
  function fill(layer,count,salt){
   let remaining=count-(layer<0?rocks:trees.filter(v=>v.layer===layer)).length;
   for(let i=0;i<150000&&remaining>0;i++){
    const x=MINX+hash(i,salt,341)*(MAXX-MINX),z=MINZ+hash(i,salt,547)*(MAXZ-MINZ),y=height(x,z);
    if(y<4.5||y>65||!clear(x,z,3)||Math.abs(height(x+2,z)-y)>1.6||Math.abs(height(x,z+2)-y)>1.6)continue;
    const h=layer<0?3:layer===0?28+21*hash(i,8,7):layer===1?14+11*hash(i,8,54):5+5*hash(i,48,5),r=layer<0?2:h*.029;
    if(!room(x,z,r,layer<=0?7:layer===1?4:2.3))continue;
    const t={x,z,y,h,r,species:i%2,layer,rot:i*2.4,tint:hash(i,salt,3)};
    if(layer<0){rocks.push(t);chunk(x,z).rocks.push(t)}else{trees.push(t);chunk(x,z).trees.push(t)}
    collider(x,z,r);remaining--;
   }
  }
  fill(2,8463,88);
  for(let i=0;i<trees.length;i+=2){
   const t=trees[i],x=t.x+(t.r+1.3)*Math.sin(t.rot),z=t.z+(t.r+1.3)*Math.cos(t.rot);
   if(!clear(x,z,1))continue;
   const o={x,z,y:height(x,z),h:1.2+hash(i,62)*2.8,rot:t.rot,tint:t.tint};
   ferns.push(o);chunk(x,z).ferns.push(o);
  }
  return layout={chunks:[...map.values()],trees,rocks,ferns,colliders};
 }
 function collide(p,radius){
  if(!inside(p.x,p.z))return false;let hit=false;
  for(const f of falls){
   const dz=(p.z-f.z)*f.sign,dx=Math.abs(p.x-f.x);
   if(dx<46&&dz>-13-radius&&dz<0&&dx>9-radius){p.z=f.z-f.sign*(13+radius);hit=true}
  }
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
   if(riverLevel(x,z))col.lerp(new T.Color(0x536e5b),.8);
   if(y>60)col.lerp(new T.Color(0x968879),smooth(60,144,y)*.8);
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
   if(detail){
    for(let i=0;i<6;i++){
     const a=i*2.4,dx=Math.sin(a),dz=Math.cos(a),y=.24+.07*i;
     let start=[dx*.022,y,dz*.022];
     for(let j=1;j<=5;j++){
      const end=[dx*(.022+.006*Math.sin(j*.9)),y-j*.038,dz*(.024+.007*Math.sin(j*.9))];
      cylinder(trunk,start,end,.0017,.0014,[.14,.22,.055],3);start=end;
      tuft(leaf,...end,.006,.011,.005,i+j,0,[.31,.62,.12]);
     }
    }
   }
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
 // The river uses the terrain's exact diagonals. Interpolated bed depth
 // controls the shallow jade fringe and the foam along the shoreline.
 function waterways(T,root,clock,mobile){
  const water=new T.Group();water.name='Emerald watershed';root.add(water);
  const verts=[],colors=[],indices=[];
  for(let z=-180;z<=180;z+=5)for(let x=-50;x<=90;x+=5){
   if(Math.abs(x+2.5-riverX(z+2.5))>width(z+2.5)+7)continue;
   const i=verts.length/3;
   for(const [dx,dz] of [[0,0],[5,0],[0,5],[5,5]]){
    const wx=X+x+dx,wz=Z+z+dz;
    verts.push(wx,lakeY,wz);
    const d=lakeY-height(wx,wz),pool=Math.max(...falls.map(f=>1-Math.hypot(wx-f.x,wz-f.z+f.sign*14)/22));
    colors.push(d,Math.max(0,pool),Math.abs(z+dz)/180);
   }
   indices.push(i,i+2,i+1,i+1,i+2,i+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);
  geo.setAttribute('flow',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const emerald=new T.MeshStandardMaterial({color:0xffffff,roughness:.24,side:T.DoubleSide,transparent:true,opacity:.91});
  emerald.onBeforeCompile=s=>{
   s.uniforms.riverTime=clock;
   s.vertexShader='attribute vec3 flow;varying vec3 vFlow,vRiver;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFlow=flow;vRiver=position;');
   s.fragmentShader='uniform float riverTime;varying vec3 vFlow,vRiver;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    vec2 p=vRiver.xz-vec2(2120.,510.);
    float t=riverTime;
    p+=.33*vec2(sin(p.y*1.86+p.x*.32+t),sin(p.x*.74-p.y*1.25+t*.8));
    float wave=sin(p.x*2.1+sin(p.y*.9+t)+t)+sin(p.x*.87+abs(p.y)*4.1+t*3.5);
    float rake=sin(p.y*9.5+wave*2.+sin(p.x*3.18+t*2.)+sin(p.x*2.)+t*2.);
    float fres=pow(1.-abs(normalize(cameraPosition-vRiver).y),4.);
    float foam=(1.-smoothstep(.0,.56,vFlow.x+wave*.12))*.55+smoothstep(.12,.65,vFlow.y+wave*.09+rake*.09);
    vec3 tint=mix(vec3(.024,.19,.14),vec3(.003,.058,.077),smoothstep(0.,4.,vFlow.x));
    tint=mix(tint,vec3(.11,.27,.26),fres*(.46+.07*wave+.11*rake));
    tint+=vec3(.14)*smoothstep(2.7,3.,wave+rake);
    diffuseColor.rgb=mix(tint,vec3(.75,.91,.88),min(1.,foam));
    diffuseColor.a=mix(.58,.96,smoothstep(0.,1.4,vFlow.x));
   `);
  };
  const river=new T.Mesh(geo,emerald);river.renderOrder=1;water.add(river);
  const curtain=new T.MeshStandardMaterial({roughness:.32,side:T.DoubleSide,transparent:true,depthWrite:false});
  curtain.onBeforeCompile=s=>{
   s.uniforms.flowTime=clock;
   s.vertexShader='varying vec2 cascade;uniform float flowTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    cascade=uv;
    transformed.x+=.19*sin(uv.x*31.+uv.y*7.+flowTime*2.4)*uv.y;
    transformed.z+=.22*sin(uv.x*45.+uv.y*4.-flowTime*2.)*uv.y;
   `);
   s.fragmentShader='varying vec2 cascade;uniform float flowTime;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    float v=cascade.y,u=cascade.x+.004*sin(v*17.+flowTime);
    float stripe=.5+.22*sin(114.*u+sin(54.*u))+.17*sin(u*266.+v*5.)+.1*sin(899.*u);
    float streak=sin(43.*v-9.*flowTime+sin(u*154.))+sin(127.*v-18.*flowTime+165.*u);
    float edge=smoothstep(.0,.12,min(u,1.-u)+.024*streak);
    diffuseColor.rgb=mix(vec3(.10,.37,.37),vec3(.88,1.,1.),clamp(stripe+.085*streak+v*.33,.0,1.));
    diffuseColor.a=edge*clamp(stripe+.23+.13*streak,.1,.97);
   `);
  };
  const groups=[];
  for(const f of falls){
   const g=new T.Group();g.position.set(f.x,lakeY,f.z);g.rotation.y=f.sign>0?Math.PI:0;water.add(g);
   for(const [cx,w,reach,drop] of [[0,17,14,0],[-10,4,12,1.5],[10,3.6,13,2],[1,21,15,.25]]){
    const sheet=new T.PlaneGeometry(1,1,40,32),{position,uv}=sheet.attributes;
    for(let i=0;i<position.count;i++){
     const u=uv.getX(i)-.5,v=1-uv.getY(i);
     position.setXYZ(i,cx+u*w*(1+v*.24),f.h-drop-(f.h+2)*v*v,-3.8+reach*1.3*v+Math.sin(u*24)*.43);
     uv.setY(i,v);
    }
    sheet.computeVertexNormals();const mesh=new T.Mesh(sheet,curtain);mesh.renderOrder=2;g.add(mesh);
   }
   const spray=new T.BufferGeometry(),points=[];
   for(let i=0;i<(mobile?180:450);i++)points.push(hash(i,1,78)*26-13,hash(i,2,77),hash(i,3,55)*9+12);
   spray.setAttribute('position',new T.Float32BufferAttribute(points,3));
   const material=new T.PointsMaterial({color:0xd5ffff,size:2.5,transparent:true,opacity:.46,depthWrite:false});
   material.onBeforeCompile=s=>{
    s.uniforms.sprayTime=clock;
    s.vertexShader='uniform float sprayTime;varying float life;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     life=fract(position.y+sprayTime*(.38+.15*sin(position.x)));
     transformed.y=life*(5.+3.*sin(position.z*2.));
     transformed.z+=life*5.;
     transformed.x+=life*sin(position.z*4.)*3.;
    `);
    s.fragmentShader='varying float life;\n'+s.fragmentShader.replace('#include <color_fragment>',
     'diffuseColor.a*=(1.-life)*(1.-smoothstep(.0,.5,length(gl_PointCoord-.5)));');
   };
   const mist=new T.Points(spray,material);mist.renderOrder=3;g.add(mist);groups.push({f,g,mist});
  }
  let loading=false,retryAt=0;
  function dress({scene}){
   const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92});
   mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vBlock;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBlock=position;');
    shader.fragmentShader='varying vec3 vBlock;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     float seam=vBlock.y+.16*vBlock.x+.23*sin(vBlock.z*2.)+.06*sin(vBlock.x*5.);
     float ridges=.34*sin(seam*7.)+.32*sin(seam*19.)+.22*sin(seam*3.+vBlock.z);
     diffuseColor.rgb*=.79+.21*ridges+.11*sin(seam*71.+vBlock.x*54.);
    `);
   };
   for(const {g,f} of groups){
    const crag=new T.Mesh(scene.getObjectByName('Gorge').geometry,mat);
    crag.scale.y=f.h/52;crag.receiveShadow=true;g.add(crag);
   }
   const d=new T.Object3D();
   for(const kind of ['BirdNestFern','MossBoulder']){
    const fern=kind==='BirdNestFern',n=fern?880:215;
    const m=new T.InstancedMesh(scene.getObjectByName(kind).geometry,mat,n);
    let k=0;
    for(let i=0;i<n;i++){
     const z=hash(i,1,n)*328-164,x=X+riverX(z)+(i%2?1:-1)*(width(z)+(fern?2:-2)+hash(i,3,n)*(fern?11:6));
     const y=height(x,Z+z),h=(fern?.42:.28)+hash(i,8,n)**2*(fern?1.95:1.4);
     if(y<lakeY-(fern?0:1)||y>20||outlooks.some(([,a,b])=>Math.hypot(x-a,Z+z-b)<3))continue;
     d.position.set(x,y-.18,Z+z);d.rotation.y=hash(i,9,n)*6.28;d.scale.set(h,h*(fern?1:.63),h);
     d.updateMatrix();m.setMatrixAt(k++,d.matrix);
    }
    m.count=k;m.frustumCulled=false;m.receiveShadow=true;water.add(m);
   }
  }
  return (x,z,over,quality)=>{
   const dist=Math.hypot(x-X,z-Z);
   water.visible=dist<1100||over;
   if(!water.visible)return;
   if(!loading&&T.GLTFLoader&&clock.value>=retryAt){
    loading=true;
    new T.GLTFLoader().loadAsync('./assets/island/gorge.glb?v=2').then(dress).catch(e=>{
     loading=false;retryAt=clock.value+30;console.warn('Gorge detail',e);
    });
   }
   for(const {f,mist} of groups)mist.visible=quality!=='low'&&!over&&Math.hypot(x-f.x,z-f.z)<230;
  };
 }
 function create(T,scene,mobile){
  const root=new T.Group();root.name='Prehistoric island';scene.add(root);
  const grain=new Uint8Array(128*128*4);
  for(let j=0;j<128;j++)for(let i=0;i<128;i++){const v=Math.round(172+39*hash(i,j,86)+36*noise(i/5,j/5,89));grain.set([v,v,v,255],(j*128+i)*4)}
  const tex=new T.DataTexture(grain,128,128,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:tex,roughness:.98});
  // Layered rock strata on cliffs; irregular leaf litter on the flats.
  mat.onBeforeCompile=s=>{
   s.vertexShader='varying vec3 vCrag;varying float vSlope;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvCrag=position;vSlope=1.-normal.y;');
   s.fragmentShader=s.fragmentShader.replace('#include <map_pars_fragment>',`
    #include <map_pars_fragment>
    varying vec3 vCrag;varying float vSlope;
    float grainAt(vec2 p){return texture2D(map,p).r;}
   `).replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=vCrag-vec3(2120.,0.,510.);
    vec2 face=vec2(p.x+.71*p.z,p.y+.065*p.x+.45*sin(p.z*.43)+.18*sin(p.x*2.));
    float strata=grainAt(face*vec2(.021,.23));
    float mottled=grainAt(p.xz*.006+face*.004);
    float band=sin(face.y*3.2+sin(face.x*.7)+strata*13.);
    float slope=smoothstep(.12,.53,vSlope);
    vec3 floorC=diffuseColor.rgb*vec3(.143,.238,.118)*clamp((mottled-.67)*6.,.35,1.29);
    vec3 cliff=vec3(.082,.08,.075)*(.85+.09*band)*clamp((strata-.64)*6.,.24,1.65);
    floorC*=.68+.4*smoothstep(.76,.88,grainAt(p.xz*.045));
    cliff=mix(cliff,vec3(.04,.106,.033),smoothstep(.82,.91,mottled)*.65);
    diffuseColor.rgb=mix(mix(diffuseColor.rgb*.55,floorC,smoothstep(2.,6.,p.y)),cliff,slope);
   `);
  };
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
  const bark=new T.MeshStandardMaterial({color:0x6f623f,vertexColors:true,roughness:.94}),leaf=new T.MeshStandardMaterial({color:0x405832,vertexColors:true,roughness:.85,side:T.DoubleSide}),rockMat=new T.MeshStandardMaterial({color:0x7a796c,roughness:.98,flatShading:true});
  // Bark micro-grain is evaluated in tree-local coordinates: vertical
  // irregular grooves continue along the tapered trunk at any scale.
  bark.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vBarkLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBarkLocal=position;');
   shader.fragmentShader='varying vec3 vBarkLocal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float angle=atan(vBarkLocal.z,vBarkLocal.x);
    float cracks=sin(angle*38.+sin(vBarkLocal.y*75.)*1.9)+.47*sin(angle*91.+vBarkLocal.y*46.);
    float grain=smoothstep(.15,.80,cracks+.5*sin(angle*87.+vBarkLocal.y*19.));
    diffuseColor.rgb*=.73+.27*grain+.12*sin(vBarkLocal.y*310.+angle*8.);
   `);
  };
  const timeUniform={value:0},windUniform={value:.15};
  const updateFalls=waterways(T,root,timeUniform,mobile);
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
   updateFalls(x,z,over,quality);timeUniform.value=time;windUniform.value=.45+Math.min(2,Math.max(0,wind));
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
  c.beginPath();
  for(const side of [1,-1])for(let i=-170;i<=170;i+=3){
   const z=i*side;c.lineTo(mx(X+riverX(z)+side*width(z)),mz(Z+z));
  }
  c.closePath();c.fillStyle='#3dc6c4';c.fill();
  c.beginPath();trails.forEach(([x,z],i)=>i?c.lineTo(mx(X+x),mz(Z+z)):c.moveTo(mx(X+x),mz(Z+z)));c.strokeStyle='#c4ae78';c.lineWidth=2;c.stroke();
  for(const z of zones){c.beginPath();c.arc(mx(X+z.x),mz(Z+z.z),Math.max(2,z.r*scale),0,Math.PI*2);c.fillStyle='#78a958';c.fill()}
 }
 const habitats=zones.map(v=>({name:v.name,x:X+v.x,z:Z+v.z,radius:v.r,y:v.y}));
 window.PrehistoricIsland={riverLevel,riverX,width,falls,outlooks,habitats,X,Z,RX,RZ,MINX,MINZ,MAXX,MAXZ,NX,NZ,STEP,points,zones,trails,dock,deckHeight,inside,area,land,height,pathDist,placements,collide,worldX,terrain,depthTexture,create,mapDraw};
})();
