/* A walkable terminal, raised boarding bridge, and independent passenger queues. */
(function(){
 let crowdMode='auto';
 const crowdProfiles={mobile:{low:[48,6,4],auto:[65,8,8],high:[66,11,11],ultra:[67,14,14]},desktop:{low:[53,10,8],auto:[67,16,16],high:[67,20,20],ultra:[67,24,24]}};
 const crowdProfile=()=>crowdProfiles[window.frontierMobile?'mobile':'desktop'][crowdMode];
 function setQuality(mode){if(['low','auto','high','ultra'].includes(mode))crowdMode=mode}
 const BASE=4.26,DECK=7.56,gate={x:-755.8,z:-588,doorX:-758.2,doorZ:-572.7,entryX:-832,entryZ:-550,exitX:-832,exitZ:-532};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 const ROOF={x:-809,z:-550,rx:24,rz:35.5};
 function terminalRoofHeight(dx,dz){
  const x=dx/ROOF.rx,z=dz/ROOF.rz,r=Math.pow(Math.abs(x)**6+Math.abs(z)**6,1/6);if(r>1)return null;
  return BASE+9.3+2.35*(1-r*r)+.48*(1-(r>0?x/r:0)**2)*r+.36;
 }
 function weatherShelters(){return [
  {x:ROOF.x,z:ROOF.z,w:ROOF.rx,d:ROOF.rz,base:BASE,h:12,weatherHalfExtents:true,heightAt:terminalRoofHeight},
  {x:-776.1,z:gate.doorZ,w:17.9,d:2.26,base:DECK,h:2.87,weatherHalfExtents:true},
  {x:-826,z:-470,w:7.3,d:6.9,base:BASE,h:4.3,weatherHalfExtents:true}
 ]}
 function sheltered(x,y,z){
  for(const b of weatherShelters()){const dx=x-b.x,dz=z-b.z;if(Math.abs(dx)>b.w||Math.abs(dz)>b.d)continue;const top=b.heightAt?b.heightAt(dx,dz):b.base+b.h;if(top!==null&&y<top-.22)return true}
  return false;
 }
 const DOORS=[{x:-823.5,z:-550},{x:-823.5,z:-532}];let activeDoors=null;
 function doorCollision(p,r,from=null){
  if(!activeDoors)return false;let hit=false;
  for(const d of activeDoors){
   // Large vehicle colliders cannot enter these pedestrian doors.
   const open=r>.9?0:d.open,offset=1.43+2.85*open;
   for(const side of [-1,1]){
    const center=d.z+side*offset,lo=center-1.43-r,hi=center+1.43+r,margin=.11+r;
    if(from&&Math.abs(from.x-d.x)>margin&&Math.sign(from.x-d.x)*(p.x-d.x)<margin){
     const edge=d.x+Math.sign(from.x-d.x)*margin,den=p.x-from.x,t=Math.abs(den)>.0001?(edge-from.x)/den:-1;
     if(t>=0&&t<=1){const z=from.z+(p.z-from.z)*t;if(z>lo&&z<hi){p.x=edge+Math.sign(from.x-d.x)*.003;hit=true}}
    }
    if(Math.abs(p.x-d.x)<margin&&p.z>lo&&p.z<hi){const sideX=from&&Math.abs(from.x-d.x)>.001?Math.sign(from.x-d.x):p.x<d.x?-1:1;p.x=d.x+sideX*(margin+.003);hit=true}
   }
  }return hit;
 }
 function updateDoors(a,dt,viewer,others=[]){
  activeDoors=a.doors;for(const d of a.doors){
   const near=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&!p.car&&Math.abs(p.x-d.x)<4.65&&Math.abs(p.z-d.z)<4.05&&Math.abs((p.y??BASE)-BASE)<2.4;
   const detected=near(viewer)||others.some(near)||!!a.residents&&a.people.some(q=>q.p.visible&&q.loaded&&q.p.userData.motion&&near(q.p.position));
   if(detected)d.hold=1.45;else d.hold=Math.max(0,d.hold-dt);
   const target=d.hold>0?1:0;d.open=clamp(d.open+(target?3.8:-2.4)*dt,0,1);
   const offset=1.43+2.85*d.open;for(const {leaf,side} of d.leaves)leaf.position.z=d.z+side*offset;
   if(d.sensor)d.sensor.material.color.set(d.open>.8?0x72f6b7:target?0xffd58a:0xa7c5de)
  }
 }
 // The deck, ramp, visible bridge and collision corridor share exactly the same geometry.
 const BRIDGE={start:-806,join:-794,end:gate.doorX,half:2.10,z:gate.doorZ};
 const DROP={arrive:19,stop:9,depart:22,cycle:170,x:-832.85,z:-550,entryX:-831.47,entryZ:-550};
 function protectPlayerGate(p,r,from,allowed){
  if(allowed||!from||!Number.isFinite(from.x)||!Number.isFinite(from.z))return false;
  const threshold=BRIDGE.start-r-.11,within=z=>Math.abs(z-BRIDGE.z)<BRIDGE.half+r;
  if(from.x<=threshold&&p.x>threshold){const f=(threshold-from.x)/Math.max(.00001,p.x-from.x),z=mix(from.z,p.z,clamp(f,0,1));if(within(z)){p.x=threshold;return true}}
  if(from.x<BRIDGE.join&&Math.abs(from.z-BRIDGE.z)>BRIDGE.half+r&&p.x>threshold&&p.x<BRIDGE.join&&within(p.z)&&Math.abs((from.y??BASE)-BASE)<1.5){p.x=threshold;return true}
  return false;
 }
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
 // Render and collision are sourced from the exact same fictional public rail segments.
 // Game-only abstract boundaries: outside the generated airfields and a public/airside divider.
 // These are fictional gameplay barriers, not surveyed real airport arrangements.
 const HOME_FENCES=[[-839.3,-863,-839.3,-520.5],[-839.3,-499.5,-839.3,-317],[-839.3,-863,-641,-863],[-641,-863,-641,-317],[-839.3,-317,-641,-317],[-773.5,-863,-773.5,-317]];
 const REGIONAL_FENCES=[[760,-836,760,-344],[760,-836,932,-836],[760,-344,932,-344],[932,-836,932,-501],[932,-479,932,-344],[850,-836,850,-344]];
 const FENCES=[...HOME_FENCES,...REGIONAL_FENCES];
 function buildBoundary(T,parent,segments,ground=()=>BASE){
  const g=new T.Group();g.name='Fictional airport perimeter barrier';parent.add(g);
  const frame=new T.MeshStandardMaterial({color:0x78868c,roughness:.62,metalness:.42});
  const baseMat=new T.MeshStandardMaterial({color:0xb0b5ad,roughness:.88});
  const n=32,rgba=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=(y*n+x)*4,a=(x+y)%n,b=(x-y+n)%n,wire=Math.min(a,n-a,b,n-b)<2.2;
   rgba[i]=169;rgba[i+1]=181;rgba[i+2]=185;rgba[i+3]=wire?255:0;
  }
  const tex=new T.DataTexture(rgba,n,n,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.repeat.set(15,7);tex.needsUpdate=true;
  const screen=new T.MeshStandardMaterial({color:0x9eaeb1,map:tex,alphaTest:.42,side:T.DoubleSide,roughness:.75});
  const mats=[[],[],[]],postGeo=new T.BoxGeometry(1,1,1),panelGeo=new T.PlaneGeometry(1,1),M=new T.Matrix4(),P=new T.Vector3(),Q=new T.Quaternion(),S=new T.Vector3(),up=new T.Vector3(0,1,0);
  const yAt=(x,z)=>{const y=ground(x,z);return Number.isFinite(y)?y:BASE};
  function matrix(list,x,y,z,w,h,d,a=0){Q.setFromAxisAngle(up,a);P.set(x,y,z);S.set(w,h,d);M.compose(P,Q,S);list.push(M.clone())}
  for(const [ax,az,bx,bz] of segments){
   const len=Math.hypot(bx-ax,bz-az),count=Math.ceil(len/4.8),dx=(bx-ax)/count,dz=(bz-az)/count,span=len/count,a=Math.atan2(-dz,dx);
   for(let i=0;i<count;i++){
    const x=ax+i*dx,z=az+i*dz,xx=x+dx/2,zz=z+dz/2,y=yAt(x,z),mid=yAt(xx,zz);
    matrix(mats[0],x,y+1.44,z,.13,2.88,.13);
    matrix(mats[1],x,y+.12,z,.22,.24,.23);
    matrix(mats[2],xx,mid+1.43,zz,span-.07,2.44,1,a);
    for(const h of [.18,2.70])matrix(mats[0],xx,mid+h,zz,span,.07,.08,a);
   }
   matrix(mats[0],bx,yAt(bx,bz)+1.44,bz,.13,2.88,.13);
  }
  for(let i=0;i<3;i++){const mesh=new T.InstancedMesh(i===2?panelGeo:postGeo,[frame,baseMat,screen][i],mats[i].length);mats[i].forEach((m,j)=>mesh.setMatrixAt(j,m));mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;mesh.receiveShadow=i!==2;mesh.name=['Boundary metal posts and top rails','Boundary post bases','Boundary woven fence panels'][i];g.add(mesh)}
  return g;
 }
 function protectFence(p,r,from=null){
  if(!FENCES.some(([a,b,c,d])=>Math.max(p.x,from?.x??p.x)>=Math.min(a,c)-r-.2&&Math.min(p.x,from?.x??p.x)<=Math.max(a,c)+r+.2&&Math.max(p.z,from?.z??p.z)>=Math.min(b,d)-r-.2&&Math.min(p.z,from?.z??p.z)<=Math.max(b,d)+r+.2))return false;
  const margin=Math.max(.03,r)+.075,ox=from?.x??p.x,oz=from?.z??p.z,dx=p.x-ox,dz=p.z-oz;let first=1,hit=false;
  // Swept circle versus each axis-aligned rail, so a running/jumping avatar or fast car cannot tunnel through it.
  for(const [a,b,c,d] of FENCES){
   // The raised game jetbridge passes above the divider; the ground beneath remains blocked.
   const bridgeY=Number.isFinite(from?.y)?from.y:p.y;
   if(a===-773.5&&c===a&&from&&bridgeY>=DECK-.35&&onBridge(ox,oz,bridgeY)&&onBridge(p.x,p.z,bridgeY))continue;
   const loX=Math.min(a,c)-margin,hiX=Math.max(a,c)+margin,loZ=Math.min(b,d)-margin,hiZ=Math.max(b,d)+margin;
   const inside=(x,z)=>x>loX&&x<hiX&&z>loZ&&z<hiZ;
   if(!from||inside(ox,oz)){
    if(inside(p.x,p.z)){const gaps=[p.x-loX,hiX-p.x,p.z-loZ,hiZ-p.z],i=gaps.indexOf(Math.min(...gaps));
     if(i===0)p.x=loX-.002;else if(i===1)p.x=hiX+.002;else if(i===2)p.z=loZ-.002;else p.z=hiZ+.002;hit=true}
    // A spawn overlapping a rail may leave on its original side, never pass to the opposite side.
    else if(from&&a===c&&(ox-a)*(p.x-a)<0&&oz>=loZ&&oz<=hiZ){p.x=ox<=a?loX-.002:hiX+.002;hit=true}
    else if(from&&b===d&&(oz-b)*(p.z-b)<0&&ox>=loX&&ox<=hiX){p.z=oz<=b?loZ-.002:hiZ+.002;hit=true}
    continue
   }
   let enter=0,exit=1,valid=true;
   for(const [o,v,lo,hi] of [[ox,dx,loX,hiX],[oz,dz,loZ,hiZ]]){
    if(Math.abs(v)<1e-9){if(o<=lo||o>=hi){valid=false;break}}
    else{const t1=(lo-o)/v,t2=(hi-o)/v;enter=Math.max(enter,Math.min(t1,t2));exit=Math.min(exit,Math.max(t1,t2));if(enter>exit){valid=false;break}}
   }
   if(valid&&enter>=0&&enter<=exit&&enter<first){first=enter;hit=true}
  }
  if(first<1){const t=Math.max(0,first-.003/Math.max(.003,Math.hypot(dx,dz)));p.x=ox+dx*t;p.z=oz+dz*t}
  return hit;
 }
 const walls=[
  [-809,-578.5,29,.24],[-809,-521.5,29,.24],
  [-823.5,-565.75,.24,25.5],[-823.5,-541,.24,12],[-823.5,-525.5,.24,7],
  // The gate opening now lines up with the bridge's center, not the edge.
  [-794.5,(-578.5+BRIDGE.z-BRIDGE.half)/2,.24,BRIDGE.z-BRIDGE.half+578.5],
  [-794.5,(BRIDGE.z+BRIDGE.half-521.5)/2,.24,-521.5-(BRIDGE.z+BRIDGE.half)],
  [-811,-625,14,13],
  // Fictional public furniture and independent pavilion, not real-site coordinates.
  [-826,-470,13,12],[-817,-565,2.5,3.3],[-817,-568.6,2.5,3.3],[-817,-572.2,2.5,3.3],[-817,-575.8,2.5,3.3]
 ];
 for(const z of [-577,-565,-552,-539,-525])for(const x of [-829.7,-820,-798])walls.push([x,z,.84,.84]);
 for(const z of [-537,-545,-555])for(const x of [-800,-804])walls.push([x,z-.02,3.05,.69]);
 for(let row=0;row<3;row++)for(let i=0;i<9;i++)if((i+row*3)%5!==1)walls.push([-812.1+i*2.8,-476+row*13.3,2.38,5.18]);
 // Lounge furniture footprints match the visible models.
 for(const zz of [-531.3,-528.0])walls.push([-796.2,zz,1.14,2.58],[-798.5,zz,.94,.88]);
 walls.push([-837.1,-519,.70,.70],[-837.1,-501,.70,.70],[-812,-501,12.6,1.15],[-827,-488,3.4,3.4],[-816,-525,4.65,1.17],[-805,-524.4,6.1,2.3],[-809,-569.1,1.3,.87]);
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
  let hit=protectFence(p,r,from)||doorCollision(p,r,from);
  for(const [x,z,w,d] of walls){
   const dx=p.x-x,dz=p.z-z,a=w/2+r-Math.abs(dx),b=d/2+r-Math.abs(dz);
   if(a>0&&b>0){if(a<b)p.x+=dx<0?-a:a;else p.z+=dz<0?-b:b;hit=true}
  }
  return protectFence(p,r,from)||doorCollision(p,r,from)||protect(p,r,from)||hit;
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
 const SHOP=Object.freeze([
  {id:'water',name:'مياه معدنية',price:5,resource:'water',quantity:1,icon:'💧',detail:'عبوة 500 مل'},
  {id:'juice',name:'عصير برتقال',price:12,resource:'water',quantity:2,icon:'🍊',detail:'عصير بارد'},
  {id:'coffee',name:'قهوة ساخنة',price:10,resource:'water',quantity:1,icon:'☕',detail:'كوب ورقي'},
  {id:'sandwich',name:'ساندويتش دجاج',price:22,resource:'food',quantity:3,icon:'🥪',detail:'وجبة طازجة'},
  {id:'croissant',name:'كرواسون زبدة',price:14,resource:'food',quantity:2,icon:'🥐',detail:'مخبوزات'}
 ].map(Object.freeze));
 function buyShopItem(state,id){
  const item=SHOP.find(p=>p.id===id);if(!item)return {ok:false,reason:'منتج غير متوفر'};
  if(!Number.isFinite(state.coins)||state.coins<item.price)return {ok:false,reason:'رصيدك غير كافٍ'};
  const stock=state.airportFood&&typeof state.airportFood==='object'?state.airportFood:{};
  state.airportFood=stock;state.coins-=item.price;stock[id]=Math.max(0,Number(stock[id])||0)+1;
  return {ok:true,balance:state.coins,name:item.name,quantity:stock[id]};
 }
 function consumeShopItem(state,id){const item=SHOP.find(p=>p.id===id);if(!item||!(state.airportFood?.[id]>0))return false;state.airportFood[id]--;const key=item.resource==='food'?'hunger':'thirst';state[key]=Math.min(100,(Number(state[key])||0)+item.quantity*20);return true}
 function build(T,parent,doc,residents=null,vehicleProvider=null,groundProvider=null){
  const g=new T.Group();g.name='Terminal and boarding gate A1';parent.add(g);
  const m=(c,r=.6,e=0)=>new T.MeshStandardMaterial({color:c,roughness:r,emissive:e});
  const pearl=new T.MeshStandardMaterial({color:0xe1e5e4,roughness:.29,metalness:.32}),floor=m(0xcdd5d6,.28),blue=m(0x17374e),glass=new T.MeshPhysicalMaterial({color:0x338ace,transparent:true,opacity:.30,roughness:.10,metalness:.17,clearcoat:1,clearcoatRoughness:.07,depthWrite:false,side:T.DoubleSide}),grey=m(0x728691),chrome=new T.MeshStandardMaterial({color:0xbac6ce,roughness:.27,metalness:.75}),wood=m(0xb2a18c),navy=new T.MeshPhysicalMaterial({color:0x183f77,roughness:.39,clearcoat:.33,clearcoatRoughness:.38}),lit=new T.MeshBasicMaterial({color:0xfff5db});
  const stone=m(0xb2b8b5,.52),rubber=m(0x222c32,.91),fascia=new T.MeshStandardMaterial({color:0xbeb8ac,metalness:.66,roughness:.31}),soffit=m(0xc2cbd0,.59),dark=m(0x202b33,.34),white=m(0xf3f5ef,.36),gold=m(0xf2c441,.6);
  // Interior finishes never take the outdoor precipitation tint.
  const visuals=window.FrontierAirportVisuals;
  visuals?.material(T,navy,'leather',{repeatX:2,repeatY:2});
  visuals?.material(T,chrome,'metal',{repeatX:2.5});
  visuals?.material(T,fascia,'metal',{repeatX:.6});
  floor.color.setHex(0xe6e5df);
  floor.userData.noSnow=true;floor.emissive.setHex(0x839298);floor.emissiveIntensity=.095;soffit.emissive.setHex(0x7c8990);soffit.emissiveIntensity=.10;
  // A compact procedural stone tile; subtle veins, polished finish and narrow joints.
  if(doc){
   const tile=doc.createElement('canvas');tile.width=tile.height=256;const ctx=tile.getContext('2d');
   ctx.fillStyle='#dddcd5';ctx.fillRect(0,0,256,256);
   let seed=85;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
   for(let i=0;i<2200;i++){const v=rand(),x=rand()*256,y=rand()*256;ctx.fillStyle=v>.5?'rgba(255,255,255,.075)':'rgba(83,108,119,.042)';ctx.fillRect(x,y,1+rand()*16,1+rand()*4)}
   for(let i=0;i<9;i++){ctx.beginPath();ctx.moveTo(-10,rand()*256);ctx.bezierCurveTo(95,rand()*256,165,rand()*256,270,rand()*256);ctx.strokeStyle='rgba(87,113,126,.055)';ctx.lineWidth=1+rand()*2;ctx.stroke()}
   ctx.fillStyle='#a9b1b4';ctx.fillRect(0,0,256,2);ctx.fillRect(0,0,2,256);ctx.fillStyle='#f1f4f3';ctx.fillRect(2,2,252,1);ctx.fillRect(2,2,1,252);
   const map=new T.CanvasTexture(tile);map.encoding=T.sRGBEncoding;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(24,45);map.anisotropy=4;floor.map=map;floor.roughness=.32;
  }
  // Source marble applied after the original procedural fallback has been created.
  const archive=window.FrontierAirportSurfaceTextures;archive?.apply(T,floor,"marble",{repeatX:8,repeatY:18,tint:0xffffff,normalStrength:.23,roughness:.59});
  archive?.apply(T,chrome,"metal",{color:false,repeatX:2,repeatY:2,normalStrength:.12});archive?.apply(T,fascia,"metal",{color:false,repeatX:7,repeatY:7,normalStrength:.14});
  const mesh=(p,geo,mat,x,y,z)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.receiveShadow=true;p.add(o);return o};
  const box=(p,w,h,d,mat,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),mat,x,y,z);
  const b=(...a)=>box(g,...a);
  const groups=new Map(),vec=new T.Vector3(),q=new T.Quaternion(),scale=new T.Vector3(),M=new T.Matrix4(),up=new T.Vector3(0,1,0);
  const unitBox=new T.BoxGeometry(1,1,1),unitCyl=new T.CylinderGeometry(.5,.5,1,12);
  let slotCapture=null;
  function instance(geo,mat,x,y,z,sx,sy,sz,rot=null){let by=groups.get(geo);if(!by)groups.set(geo,by=new Map());let list=by.get(mat);if(!list)by.set(mat,list=[]);vec.set(x,y,z);scale.set(sx,sy,sz);M.compose(vec,rot||q.identity(),scale);const idx=list.length;list.push(M.clone());if(slotCapture)slotCapture.push({list,idx})}
  const ib=(w,h,d,mat,x,y,z,rot=null)=>instance(unitBox,mat,x,y,z,w,h,d,rot);
  const ic=(w,h,mat,x,y,z)=>instance(unitCyl,mat,x,y,z,w,h,w);
  function beam(a,c,diam,mat){const v=new T.Vector3().subVectors(c,a),mid=new T.Vector3().addVectors(a,c).multiplyScalar(.5);instance(unitCyl,mat,mid.x,mid.y,mid.z,diam,v.length(),diam,new T.Quaternion().setFromUnitVectors(up,v.normalize()))}
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function rounded(w,h,d,r){const s=new T.Shape(),x=w/2,y=h/2;r=Math.min(r,w/2-.005,h/2-.005);
   s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
   const geo=new T.ExtrudeGeometry(s,{depth:Math.max(.005,d-.035),bevelEnabled:true,bevelThickness:.0175,bevelSize:.0175,bevelSegments:2,curveSegments:5});geo.translate(0,0,-(d-.035)/2);return geo}
  // Sweeping roof shell: superellipse outline, gently vaulted metal surface, underside, and raised skylight.
  const cx=-809,cz=-550,rx=24,rz=35.5,N=72,R=12;
  function roofPoint(t,r=1,offset=0){const c=Math.cos(t),s=Math.sin(t),a=Math.sign(c)*Math.pow(Math.abs(c),1/3),d=Math.sign(s)*Math.pow(Math.abs(s),1/3);
   return v(cx+rx*r*a,BASE+9.3+2.35*(1-r*r)+.48*(1-a*a)*r+offset,cz+rz*r*d)}
  function roofShell(offset,mat,name,reverse=false){const vertices=[],indices=[],uv=[];
   for(let k=0;k<=R;k++)for(let i=0;i<=N;i++){const p=roofPoint(i/N*Math.PI*2,k/R,offset);vertices.push(...p.toArray());uv.push((p.x-cx)/48+.5,(p.z-cz)/71+.5)}
   for(let k=0;k<R;k++)for(let i=0;i<N;i++){const a=k*(N+1)+i,b=a+N+1;indices.push(...(reverse?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b]))}
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();mat.side=T.DoubleSide;const o=mesh(g,geo,mat,0,0,0);o.name=name;return o}
  roofShell(.36,fascia,'Vaulted aluminium roof');roofShell(-.37,soffit,'Continuous curved canopy soffit',true);
  const edge=[],ix=[];for(let i=0;i<=N;i++){for(const offset of [-.37,.36])edge.push(...roofPoint(i/N*Math.PI*2,1,offset).toArray());if(i<N){const a=i*2;ix.push(a,a+1,a+2,a+2,a+1,a+3)}}
  const border=new T.BufferGeometry();border.setAttribute('position',new T.Float32BufferAttribute(edge,3));border.setIndex(ix);border.computeVertexNormals();mesh(g,border,pearl,0,0,0).name='Sweeping silver fascia';
  for(let i=0;i<N;i++){const a=i/N*Math.PI*2,c=(i+1)/N*Math.PI*2;beam(roofPoint(a,1,.37),roofPoint(c,1,.37),.12,chrome);if(i%3===0)beam(roofPoint(a,1,-.42),roofPoint(a,1,.4),.045,chrome)}
  const skyMat=new T.MeshPhysicalMaterial({color:0x254963,metalness:.48,roughness:.18,clearcoat:1});const skylight=mesh(g,new T.SphereGeometry(1,40,12,0,Math.PI*2,0,Math.PI/2),skyMat,cx,BASE+11.65,cz);skylight.scale.set(7.8,1.3,15.5);skylight.name='Raised elliptical skylight';
  for(let j=-6;j<=6;j++){const z=cz+j*2.1,w=7.8*Math.sqrt(Math.max(.01,1-(j*2.1/15.5)**2));beam(v(cx-w,BASE+11.78,z),v(cx+w,BASE+12.10,z),.07,chrome)}
  b(29,.09,57,floor,cx,BASE-.045,cz).name='Polished terminal stone floor';
  // Render the same collision wall segments as framed individual glass panes. Doors remain genuinely open.
  for(let i=0;i<7;i++){
   const [x,z,w,d]=walls[i],alongX=w>d,L=alongX?w:d,span=Math.max(1,Math.ceil(L/3.6)),step=L/span;
   for(let j=0;j<span;j++){const a=-L/2+(j+.5)*step,px=x+(alongX?a:0),pz=z+(alongX?0:a);
    ib(alongX?step-.043:.15,7.75,alongX?.15:step-.043,glass,px,BASE+3.92,pz);
    ib(alongX?.10:.23,8.9,alongX?.23:.10,chrome,x+(alongX?a-step/2:0),BASE+4.45,z+(alongX?0:a-step/2));
   }
   for(const h of [.35,2.9,5.45,7.85])ib(alongX?L:.23,.105,alongX?.23:L,chrome,x,BASE+h,z);
  }
  // A continuous clerestory finishes the gap above the original glazed façade.
  // Panels are in the sheltered upper volume; no existing gate or walking surface is moved.
  const clerestory=new T.MeshPhysicalMaterial({color:0x79aac0,transparent:true,opacity:.32,roughness:.21,metalness:.14,clearcoat:.65,depthWrite:false,side:T.DoubleSide});
  const upperTrim=m(0xd7dce0,.38),ceramic=m(0x9faeb4,.39);
  for(const [x,z,w,d] of [[cx,cz-28.5,29,.24],[cx,cz+28.5,29,.24],[cx-14.5,cz,.24,57],[cx+14.5,cz,.24,57]]){
   const alongX=w>d,L=alongX?w:d,n=Math.ceil(L/3.05),step=L/n;
   for(let j=0;j<n;j++){
    const a=-L/2+(j+.5)*step,px=x+(alongX?a:0),pz=z+(alongX?0:a);
    const roofY=terminalRoofHeight(px-cx,pz-cz);
    if(roofY===null)continue;
    const bottom=BASE+7.85,top=roofY-.69,h=top-bottom;
    if(h<.1)continue;
    ib(alongX?step-.09:.13,h,alongX?.13:step-.09,clerestory,px,bottom+h/2,pz);
    ib(alongX?.09:.19,h+.08,alongX?.19:.09,upperTrim,px-(alongX?step/2:0),bottom+h/2,pz-(alongX?0:step/2));
    ib(alongX?step:.22,.12,alongX?.22:step,upperTrim,px,top-.04,pz);
   }
   ib(alongX?L:.22,.19,alongX?.22:L,ceramic,x,BASE+7.88,z);
  }
  // White cylindrical columns with branched supports, exposed trusses and recessed light fittings.
  for(const z of [-577,-565,-552,-539,-525]){
   const x=-829.7;ic(.84,7.15,white,x,BASE+3.58,z);ic(.91,.65,chrome,x,BASE+.325,z);
   for(const dz of [-2.2,2.2])for(const dx of [-1.7,1.7])beam(v(x,BASE+6.95,z),v(x+dx,BASE+9.15,z+dz),.13,chrome);
   for(const xx of [-820,-798]){ic(.68,8.5,white,xx,BASE+4.25,z);ic(.77,.82,chrome,xx,BASE+.41,z);
    for(const dz of [-1.9,1.9])beam(v(xx,BASE+7.7,z),v(xx+(xx<-809?1.6:-1.6),BASE+9.15,z+dz),.10,chrome)}
   beam(v(-820,BASE+9.0,z),v(-798,BASE+9.0,z),.17,pearl);beam(v(-820,BASE+9.0,z),v(-809,BASE+10.7,z),.14,pearl);beam(v(-798,BASE+9.0,z),v(-809,BASE+10.7,z),.14,pearl);
  }
  for(let z=-577;z<-523;z+=3.3){for(const x of [-830.8,-816,-809,-802])ic(.30,.045,lit,x,BASE+8.94,z)}
  // Slim suspended acoustic baffles, recessed LED strips and warm canopy lighting.
  // Shared geometries keep the added details to a handful of material batches.
  const acoustic=m(0xc3c3bc,.83),lightHousing=m(0x46545b,.32),warmLed=new T.MeshBasicMaterial({color:0xffe8bf});
  for(const zz of [-571,-559,-547,-535,-526]){
   for(const xx of [-816,-809,-802]){
    ib(4.5,.23,1.10,upperTrim,xx,BASE+8.60,zz);
    ib(4.28,.08,.91,acoustic,xx,BASE+8.45,zz);
    ib(4.15,.045,.13,warmLed,xx,BASE+8.38,zz);
    for(const end of [-1,1])beam(v(xx+end*1.95,BASE+8.70,zz),v(xx+end*1.95,BASE+9.38,zz),.045,chrome);
   }
  }
  for(const zz of [-575,-563,-551,-539,-527]){
   ib(1.2,.12,3.05,lightHousing,-830,BASE+7.94,zz);
   ib(.98,.045,2.85,warmLed,-830,BASE+7.86,zz);
  }
  // Entrance portals flank open centre lanes; slatted floor mats and metal surrounds.
  for(const z of [-550,-532]){
   b(.26,.20,8.6,chrome,-823.5,BASE+4.05,z);
   for(const side of [-1,1]){b(.32,4.12,.26,pearl,-823.5,BASE+2.06,z+side*3.75);b(.20,3.65,1.15,glass,-823.50,BASE+1.825,z+side*3.05)}
   b(2.8,.025,4.5,rubber,-824.6,BASE+.014,z);
   for(let j=0;j<15;j++)ib(2.7,.018,.026,chrome,-824.6,BASE+.026,z-2.1+j*.30);
  }
  // Two generic glass sliding entrances, driven by pedestrian proximity in both directions.
  const doors=DOORS.map(d=>({...d,open:0,hold:0,leaves:[],sensor:null}));
  for(const d of doors){
   const x=d.x,z=d.z;
   b(.31,.15,6.2,chrome,x,BASE+3.76,z);b(.25,.085,6.1,metalLikeDoor(),x,BASE+.043,z);
   const signal=new T.MeshBasicMaterial({color:0xa7c5de});d.sensor=b(.18,.08,.42,signal,x-.20,BASE+3.72,z);
   for(const side of [-1,1]){
    const leaf=new T.Group();leaf.name='Automatic sliding glass door';leaf.position.set(x,BASE,z+side*1.43);g.add(leaf);
    box(leaf,.09,3.53,2.78,glass,0,1.81,0);
    for(const dz of [-1.40,1.40])box(leaf,.13,3.62,.085,chrome,0,1.83,dz);
    for(const y of [.07,3.59])box(leaf,.13,.075,2.85,chrome,0,y,0);
    box(leaf,.145,.065,2.78,chrome,0,1.11,0);box(leaf,.15,.32,.06,dark,-.02,1.37,-side*1.27);
    leaf.userData.noSnow=true;d.leaves.push({leaf,side});
   }
  }
  function metalLikeDoor(){return chrome}
  // Rounded check-in desks; toe kick, brushed trim, display, queue posts.
  const deskBody=rounded(2.2,1.1,3.1,.16),deskTop=rounded(2.30,.16,3.35,.07),deskSkirt=rounded(2.05,.16,2.95,.06);
  for(let j=0;j<4;j++){const z=-565-j*3.6;
   instance(deskBody,wood,-817,BASE+.57,z,1,1,1);instance(deskTop,pearl,-817,BASE+1.16,z,1,1,1);instance(deskSkirt,chrome,-817,BASE+.10,z,1,1,1);
   ib(.12,.52,1.05,dark,-817.15,BASE+1.50,z);ib(.035,.43,.91,blue,-817.075,BASE+1.51,z);
   ib(.20,.08,1.0,chrome,-817.15,BASE+1.27,z);
   ib(.64,.08,.40,dark,-816.35,BASE+1.23,z+.48);ib(.50,.025,.27,lit,-816.35,BASE+1.28,z+.48);
   ib(.34,.20,.32,blue,-817.6,BASE+1.30,z-.90);ib(.19,.015,.31,pearl,-817.6,BASE+1.42,z-.76);
  }
  // Check-in stations have branded fascia, real layered monitor housing and baggage scales.
  const deskBadge=rounded(.025,.37,1.65,.04),screenFrame=rounded(.12,.78,1.75,.09),screenPanel=m(0x183849,.26);
  for(let j=0;j<4;j++){
   const z=-565-j*3.6;
   instance(deskBadge,blue,-815.88,BASE+.65,z,1,1,1);
   instance(screenFrame,dark,-817.16,BASE+2.22,z,1,1,1);
   ib(.025,.60,1.55,screenPanel,-817.075,BASE+2.22,z);
   ib(.12,.70,.10,chrome,-817.16,BASE+2.70,z);
   ib(.20,.13,1.80,lightHousing,-817.16,BASE+1.78,z);
   ib(.025,.055,1.57,warmLed,-815.87,BASE+.94,z);
   if(doc){const c=doc.createElement('canvas');c.width=384;c.height=160;const ct=c.getContext('2d');
    ct.fillStyle='#102f48';ct.fillRect(0,0,384,160);ct.fillStyle='#46bda3';ct.fillRect(0,0,384,8);
    ct.textAlign='center';ct.fillStyle='#f3d585';ct.font='bold 48px Arial';ct.fillText('0'+(j+1),58,70);
    ct.fillStyle='#fff';ct.font='bold 28px Arial';ct.fillText('تسجيل الركاب',232,53);ct.font='22px Arial';ct.fillText('CHECK-IN',232,91);
    ct.fillStyle='#b5dcca';ct.font='17px Arial';ct.fillText('OPEN  •  أهلاً بكم',192,136);
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const screen=mesh(g,new T.PlaneGeometry(1.55,.62),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),-817.058,BASE+2.22,z);screen.rotation.y=Math.PI/2;screen.name='Check-in counter screen '+(j+1);
   }
  }
  for(let z=-576;z<=-563;z+=3.25){ic(.30,.06,chrome,-814.9,BASE+.03,z);ic(.055,.94,chrome,-814.9,BASE+.49,z);ic(.085,.12,grey,-814.9,BASE+.97,z);if(z<-565)ib(.06,.115,3.25,navy,-814.9,BASE+.91,z+1.625)}
  // Shaped individual upholstered chairs; correct cushion height and open passenger legroom.
  const cushionGeo=rounded(.76,.15,.60,.065),backGeo=rounded(.76,.63,.11,.095),armGeo=rounded(.12,.11,.46,.045);
  for(const z of [-537,-545,-555])for(const x of [-800,-804]){
   for(let j=-1;j<=1;j++){const sx=x+j*.89;instance(cushionGeo,navy,sx,BASE+.45,z,1,1,1);instance(backGeo,navy,sx,BASE+.79,z-.285,1,1,1,new T.Quaternion().setFromAxisAngle(v(1,0,0),-.12));
    ib(.57,.018,.035,pearl,sx,BASE+.524,z+.25);
    ib(.36,.035,.04,dark,sx,BASE+.59,z-.30);
    instance(armGeo,chrome,sx-.43,BASE+.68,z,1,1,1);ib(.055,.26,.055,chrome,sx-.43,BASE+.53,z+.14)}
   instance(armGeo,chrome,x+1.32,BASE+.68,z,1,1,1);
   ib(2.95,.13,.12,chrome,x,BASE+.27,z-.12);
   for(const side of [-1,1]){beam(v(x+side*1.09,BASE+.24,z-.1),v(x+side*1.15,BASE+.045,z+.25),.085,chrome);beam(v(x+side*1.09,BASE+.24,z-.1),v(x+side*1.15,BASE+.045,z-.30),.085,chrome)}
  }
  // Premium window lounge, in a fictional public corner away from doors and queues.
  const loungeMat=m(0x335649,.72),loungePiping=m(0x8a9f8c,.63),loungeRug=m(0x43585b,.91);
  visuals?.material(T,loungeMat,'leather',{repeatX:2,repeatY:2});
  const sofaSeat=rounded(1.12,.24,.94,.12),sofaBack=rounded(1.12,.61,.25,.12),sofaArm=rounded(.19,.56,.98,.075),teaTable=rounded(.94,.10,.88,.08);
  archive?.apply(T,loungeRug,"carpet",{repeatX:3,repeatY:4,normalStrength:.35});
  const carpet=b(4.35,.025,5.9,loungeRug,-797.6,BASE+.017,-529.6);carpet.name='Premium lounge carpet';
  for(const zz of [-531.3,-528.0]){
   for(const z of [zz-.57,zz+.57]){
    const rot=new T.Quaternion().setFromAxisAngle(up,Math.PI/2);
    instance(sofaSeat,loungeMat,-796.2,BASE+.47,z,1,1,1,rot);
    instance(sofaBack,loungeMat,-795.76,BASE+.85,z,1,1,1,rot);
    ib(.035,.04,1.0,loungePiping,-796.63,BASE+.59,z);
    for(const dx of [-.26,.26])for(const dz of [-.37,.37])ic(.09,.24,chrome,-796.2+dx,BASE+.12,z+dz);
   }
   for(const z of [zz-1.20,zz+1.20])instance(sofaArm,loungeMat,-796.2,BASE+.64,z,1,1,1,new T.Quaternion().setFromAxisAngle(up,Math.PI/2));
   instance(teaTable,wood,-798.5,BASE+.57,zz,1,1,1);
   ic(.13,.52,chrome,-798.5,BASE+.28,zz);ic(.42,.05,chrome,-798.5,BASE+.045,zz);
   ic(.12,.15,white,-798.64,BASE+.70,zz+.13);ic(.16,.02,pearl,-798.64,BASE+.63,zz+.13);
   ib(.33,.025,.23,pearl,-798.35,BASE+.64,zz-.12);
   for(const dz of [-.82,.82])ib(.12,.032,.035,warmLed,-795.70,BASE+.65,zz+dz);
  }
  // Warm suspended lounge ceiling marker and reading lights (no dynamic shadow cost).
  ib(1.8,.12,5.3,wood,-797,BASE+3.85,-529.6);
  ib(1.6,.04,5.1,warmLed,-797,BASE+3.76,-529.6);
  for(const zz of [-531.4,-527.8]){beam(v(-797,BASE+3.88,zz),v(-797,BASE+8.35,zz),.045,chrome)}
  // Overhead signs and finish strips; clear aisle routing remains unchanged.
  b(17,.021,.23,blue,-813.8,BASE+.014,-550);b(17,.021,.23,m(0x238879),-813.8,BASE+.014,-532);
  // Sloped access ramp inside the concourse, then the level telescoping boarding bridge.
  const len=BRIDGE.join-BRIDGE.start,dy=DECK-BASE;
  const ramp=b(Math.hypot(len,dy),.12,4.2,floor,(BRIDGE.start+BRIDGE.join)/2,BASE+dy/2-.06,gate.doorZ);ramp.rotation.z=Math.atan2(dy,len);
  const bridgeW=BRIDGE.end-BRIDGE.join;
  b(bridgeW,.16,4.2,floor,(BRIDGE.join+BRIDGE.end)/2,DECK-.08,gate.doorZ);
  b(bridgeW,.24,4.5,fascia,(BRIDGE.join+BRIDGE.end)/2,DECK+2.75,gate.doorZ);
  for(const side of [-1,1]){
   const rail=b(Math.hypot(len,dy),.13,.10,chrome,(BRIDGE.start+BRIDGE.join)/2,BASE+dy/2+.98,BRIDGE.z+side*BRIDGE.half);rail.rotation.z=Math.atan2(dy,len);
   for(let x=BRIDGE.start;x<=BRIDGE.join;x+=2)b(.10,1.05,.10,chrome,x,level(x)+.525,BRIDGE.z+side*BRIDGE.half);
   b(bridgeW,2.57,.12,glass,(BRIDGE.join+BRIDGE.end)/2,DECK+1.3,gate.doorZ+side*2.1);
   for(const h of [.17,1.08,2.56])ib(bridgeW,.085,.09,chrome,(BRIDGE.join+BRIDGE.end)/2,DECK+h,gate.doorZ+side*2.1);
   for(let x=-793;x<-761;x+=6.2)beam(v(x,DECK+.15,BRIDGE.z+side*2.12),v(x+3.1,DECK+2.52,BRIDGE.z+side*2.12),.075,chrome);
   for(let x=-793;x<-758;x+=3.1)b(.13,2.75,.13,chrome,x,DECK+1.37,gate.doorZ+side*2.1);
  }
  for(const x of [-790,-772])for(const z of [gate.doorZ-1.4,gate.doorZ+1.4])b(.32,dy,.32,chrome,x,BASE+dy/2,z);
  for(let x=-792;x<-759;x+=3.4)ib(1.6,.035,.16,lit,x,DECK+2.60,BRIDGE.z);
  // Gate podium and apron markings.
  // Ground-supported public A1 podium and an original arcade pass-reader.
  softGate(-809,-569.1);
  const passLeaves=[];for(const side of [-1,1]){
   const leaf=new T.Group();leaf.name='Arcade boarding pass gate';leaf.position.set(BRIDGE.start-.06,BASE,BRIDGE.z+side*1.06);g.add(leaf);
   box(leaf,.14,1.16,2.08,glass,0,.65,0);for(const z of [-1.03,1.03])box(leaf,.16,1.22,.08,chrome,0,.65,z);box(leaf,.17,.09,2.11,chrome,0,1.27,0);passLeaves.push({leaf,side})
  }
  const passSignal=b(.22,.11,.28,new T.MeshBasicMaterial({color:0xe5bd66}),BRIDGE.start-.12,BASE+1.28,BRIDGE.z-2.13);

  function softGate(x,z){const body=rounded(1.2,1.04,.78,.13);instance(body,blue,x,BASE+.54,z,1,1,1);instance(rounded(1.30,.1,.87,.045),pearl,x,BASE+1.11,z,1,1,1);ib(.34,.16,.38,graphiteGate(),x+.34,BASE+1.23,z-.12);ib(.26,.02,.27,lit,x+.34,BASE+1.32,z-.12);ib(.065,.26,.12,gold,x+.50,BASE+1.12,z+.25)}
  function graphiteGate(){return dark}
  // Rubber vestibule meets the open plane door; threshold is nearly level with its floor.
  const end=BRIDGE.end;
  b(.62,.16,1.27,rubber,end+.27,DECK-.015,BRIDGE.z);
  for(const side of [-1,1]){b(.52,1.98,.16,rubber,end+.20,DECK+1.04,BRIDGE.z+side*.65);b(.42,2.05,.065,chrome,end+.19,DECK+1.04,BRIDGE.z+side*.76)}
  b(.55,.18,1.58,rubber,end+.20,DECK+2.10,BRIDGE.z);
  // Fictional bridge-end sliding leaves, visibly close with the aircraft's arcade door state.
  const bridgeDoors=[];for(const side of [-1,1]){
   const leaf=new T.Group();leaf.name='Boarding bridge door '+side;leaf.position.set(end+.02,DECK+1.03,BRIDGE.z+side*.95);g.add(leaf);
   box(leaf,.12,2.05,.62,pearl,0,0,0);box(leaf,.135,.59,.39,glass,0,.37,0);box(leaf,.15,.06,.20,chrome,-.025,-.12,0);bridgeDoors.push({leaf,side});
  }
  if(doc){
   function label(t,x,y,z,w,h,rot=0){const c=doc.createElement('canvas');c.width=768;c.height=144;const ctx=c.getContext('2d');ctx.fillStyle='#102f4d';ctx.fillRect(0,0,768,144);ctx.fillStyle='#ffdf8b';ctx.font='bold 50px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t,384,72);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const o=mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),x,y,z);o.rotation.y=rot}
   label('مطار عرعر الدولي  |  ARAR INTERNATIONAL',-823.75,BASE+6.6,-541,24,1.45,-Math.PI/2);
   label('المغادرة · DEPARTURES',-823.78,BASE+4.55,-550,7.4,1.1,-Math.PI/2);
   label('الوصول والخروج · ARRIVALS / EXIT',-823.78,BASE+4.55,-532,7.4,1.1,-Math.PI/2);
   label('تسجيل الركاب  •  CHECK-IN',-817,BASE+3.5,-570,12,1.45,Math.PI/2);
   label('A1   ✈   بوابة الركاب',-808,BASE+3.22,gate.doorZ,6.0,1.0,-Math.PI/2);
   label('صالة الضيافة  ·  PREMIUM LOUNGE',-801.1,BASE+3.25,-529.7,5.1,.82,Math.PI/2);
   label('بطاقة الرحلة  ·  BOARDING PASS',-809,BASE+1.72,-569.1,2.0,.35,Math.PI/2);
  }
  // A suspended public information display and bright ceiling bands.
  for(const z of [-558,-541]){ib(8.5,.10,.55,pearl,-809,BASE+8.18,z);ib(8.2,.045,.37,lit,-809,BASE+8.10,z)}
  b(7.2,1.72,.18,dark,-811,BASE+4.95,-561).name='Public departure information';
  for(const x of [-813.5,-808.5])beam(v(x,BASE+5.85,-561),v(x,BASE+8.72,-561),.07,chrome);
  let refreshBoard=null;
  if(doc){
   const c=doc.createElement('canvas');c.width=1024;c.height=256;const a=c.getContext('2d');
   const paintBoard=(atGate,flight)=>{
   a.fillStyle='#102e4c';a.fillRect(0,0,1024,256);a.fillStyle='#f3d585';a.font='bold 34px Arial';a.textAlign='center';a.fillText('المغادرة  •  DEPARTURES',512,44);
   const route=flight?.destination==='regional'?'AL WAHA':flight?.destination==='home'?'ARAR':'SCENIC';
   const status=atGate?'BOARDING':flight?.grounded?(flight?.taxi?'TAXI':flight?.atRegional?'ARRIVED':'PARKED'):'IN FLIGHT';
   const rows=[['SV 251',route,'A1',status],['SV 178','SCENIC','A1',atGate?'AVAILABLE':'WAIT'],['SV 512','ARAR','—',flight?.atRegional?'RETURN':'—']];
   rows.forEach((r,i)=>{a.fillStyle=i%2?'#204664':'#173953';a.fillRect(16,61+i*61,992,57);a.font='bold 29px Arial';a.fillStyle='#e9f1f5';r.forEach((t,j)=>{a.textAlign='left';a.fillText(t,[38,245,610,745][j],99+i*61)})});
   };paintBoard(true);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;refreshBoard=(atGate,flight)=>{paintBoard(atGate,flight);tex.needsUpdate=true};const m1=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide});mesh(g,new T.PlaneGeometry(7.08,1.60),m1,-811,BASE+4.95,-560.89);
  }
  // Departure café and waiting area, original geometry unrelated to any real layout.
  const cafe=m(0x315348,.52),counter=rounded(4.5,1.08,1.05,.16),table=rounded(.88,.08,.88,.10);
  instance(counter,cafe,-816,BASE+.55,-525.0,1,1,1);instance(rounded(4.65,.13,1.17,.07),pearl,-816,BASE+1.14,-525.0,1,1,1);
  for(const x of [-814,-818]){instance(table,wood,x,BASE+.79,-529.1,1,1,1);ic(.10,.72,chrome,x,BASE+.37,-529.1);ic(.46,.07,chrome,x,BASE+.035,-529.1)}
  for(const x of [-814.9,-817.1]){ic(.36,.09,navy,x,BASE+.47,-529.9);ic(.09,.43,chrome,x,BASE+.22,-529.9);ic(.30,.065,chrome,x,BASE+.04,-529.9)}
  // Handcrafted display products with labels, layered ingredients and packaging.
  const productGroup=new T.Group();productGroup.name='Airport cafe product display';g.add(productGroup);
  const orange=m(0xf6a527,.36),bread=m(0xdba35d,.68),crust=m(0x9f5b2c,.76),lettuce=m(0x578542,.62),coffeePaper=m(0xe9dec2,.69),bottle=new T.MeshPhysicalMaterial({color:0xb0dbea,roughness:.17,metalness:.06,transparent:true,opacity:.77});
  const dispenser=m(0x253c42,.38);box(g,1.22,.62,.51,dispenser,-817.52,BASE+1.49,-524.99);box(g,1.13,.13,.50,chrome,-817.52,BASE+1.83,-525);
  for(let i=0;i<3;i++){const x=-815.9+i*.26;mesh(productGroup,new T.CylinderGeometry(.079,.092,.26,20),bottle,x,BASE+1.35,-525.22);mesh(productGroup,new T.CylinderGeometry(.045,.06,.065,16),bottle,x,BASE+1.51,-525.22);mesh(productGroup,new T.CylinderGeometry(.052,.052,.035,18),navy,x,BASE+1.56,-525.22);mesh(productGroup,new T.CylinderGeometry(.093,.093,.095,20),navy,x,BASE+1.36,-525.22)}
  for(let i=0;i<3;i++){const x=-814.92+i*.24;mesh(productGroup,new T.CylinderGeometry(.09,.09,.25,20),orange,x,BASE+1.34,-525.18);mesh(productGroup,new T.CylinderGeometry(.054,.072,.06,16),orange,x,BASE+1.49,-525.18);mesh(productGroup,new T.CylinderGeometry(.06,.06,.03,20),white,x,BASE+1.535,-525.18);mesh(productGroup,new T.CylinderGeometry(.092,.092,.11,20),white,x,BASE+1.36,-525.18)}
  for(let i=0;i<2;i++){const x=-817.7+i*.28;mesh(productGroup,new T.CylinderGeometry(.09,.062,.20,24),coffeePaper,x,BASE+1.33,-525.51);mesh(productGroup,new T.CylinderGeometry(.095,.095,.033,24),dark,x,BASE+1.445,-525.51);mesh(productGroup,new T.CylinderGeometry(.086,.072,.075,24),crust,x,BASE+1.34,-525.51)}
  const triangle=new T.Shape();triangle.moveTo(-.15,-.12);triangle.lineTo(.15,-.12);triangle.lineTo(-.15,.15);triangle.closePath();
  for(let i=0;i<2;i++){for(const [dy,mat,h] of [[0,crust,.04],[.04,bread,.035],[.075,lettuce,.025],[.1,coffeePaper,.043],[.143,bread,.04]]){const sandwich=mesh(productGroup,new T.ExtrudeGeometry(triangle,{depth:h,bevelEnabled:false}),mat,-814.35-i*.32,BASE+1.245+dy,-525.45);sandwich.rotation.x=-Math.PI/2}}
  for(let i=0;i<2;i++)for(let j=0;j<7;j++){const ang=-1.03+j*.343,x=-815.63+i*.38+Math.sin(ang)*.13,z=-525.54+Math.cos(ang)*.11;const pastry=mesh(productGroup,new T.SphereGeometry(.08,12,8),j%2?bread:crust,x,BASE+1.30,z);pastry.scale.set(.82,Math.sin(Math.PI*(j+1)/8)*.8+.34,1.24);pastry.rotation.y=-ang}
  if(doc){const canvas=doc.createElement('canvas');canvas.width=768;canvas.height=256;const ctx=canvas.getContext('2d');ctx.fillStyle='#173e37';ctx.fillRect(0,0,768,256);ctx.fillStyle='#f4db9e';ctx.font='bold 59px Arial';ctx.textAlign='center';ctx.fillText('مقهى الرحلة  •  SKY CAFÉ',384,75);ctx.fillStyle='#f1f8ed';ctx.font='34px Arial';ctx.fillText('قهوة  ·  عصائر  ·  وجبات خفيفة',384,139);ctx.fillText('COFFEE  /  FRESH FOOD',384,197);const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;mesh(g,new T.PlaneGeometry(4.42,1.47),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),-816,BASE+2.8,-524.94)}
  // A real menu priced from the same product catalog the player purchases from.
  if(doc){
   const c=doc.createElement('canvas');c.width=768;c.height=512;const ct=c.getContext('2d');
   ct.fillStyle='#162d2c';ct.fillRect(0,0,768,512);ct.fillStyle='#dbb976';ct.fillRect(0,0,768,6);
   ct.font='bold 40px Arial';ct.textAlign='center';ct.fillText('قائمة المقهى  •  MENU',384,60);
   SHOP.forEach((item,i)=>{
    const y=82+i*81;ct.fillStyle=i%2?'#27433d':'#1f3834';ct.fillRect(20,y,728,72);
    ct.textAlign='right';ct.fillStyle='#fff';ct.font='bold 31px Arial';ct.fillText(item.name,712,y+47);
    ct.textAlign='left';ct.fillStyle='#f5d58b';ct.font='bold 34px Arial';ct.fillText(String(item.price)+'  ◈',48,y+46);
   });
   const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
   const panel=mesh(g,new T.PlaneGeometry(3.04,2.03),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),-819.0,BASE+2.85,-524.85);panel.name='Live café catalog price board';
  }
  const belt=new T.Group();belt.name='Public arrivals luggage carousel';belt.position.set(-805,BASE,-524.4);g.add(belt);
  mesh(belt,rounded(6.1,.64,2.3,.28),pearl,0,.32,0);
  mesh(belt,rounded(5.85,.10,2.08,.24),rubber,0,.69,0);mesh(belt,rounded(3.2,.10,.88,.14),chrome,0,.77,0);
  const luggageBelt=[];for(let i=0;i<5;i++){const bag=new T.Group();bag.name='Moving baggage '+i;mesh(bag,rounded(.66,.34,.43,.075),[navy,cafe,crust,grey,dark][i],0,.18,0);for(const x of [-.19,.19])box(bag,.035,.35,.45,dark,x,.18,0);box(bag,.22,.055,.07,chrome,0,.38,0);belt.add(bag);luggageBelt.push(bag)}
  if(doc){const c=doc.createElement('canvas');c.width=640;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#153247';ctx.fillRect(0,0,640,128);ctx.font='bold 38px Arial';ctx.fillStyle='#f4cf81';ctx.textAlign='center';ctx.fillText('استلام الأمتعة   BAGGAGE 01',320,80);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;mesh(g,new T.PlaneGeometry(4.1,.82),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),-805,BASE+2.3,-522.7)}
  // Low-height greenery adds scale and softer corners without blocking doors.
  const planter=m(0x65726d,.43),foliage=m(0x547c4b,.84),plantGeo=new T.SphereGeometry(1,12,7);
  for(const [x,z] of [[-821.8,-561],[-820.5,-524],[-796.1,-541]]){ic(.65,.52,planter,x,BASE+.26,z);ic(.09,.75,wood,x,BASE+.78,z);for(let j=0;j<5;j++){const k=j*Math.PI*2/5;instance(plantGeo,foliage,x+Math.cos(k)*.24,BASE+1.08,z+Math.sin(k)*.24,.32,.39,.28)}}

  // Original public forecourt. No real-world airport operational map is reconstructed.
  const road=m(0x343d43,.89),pavement=m(0xb8b8b0,.62),plantSoil=m(0xc1ad8b,.96),leaf=m(0x4e7248,.84),leaf2=m(0x77965e,.78),trunk=m(0x89775a,.95);
  window.FrontierAirportVisuals?.material(T,road,'asphalt',{repeatX:.9,repeatY:8});window.FrontierAirportVisuals?.material(T,pavement,'concrete',{repeatX:.8,repeatY:5});archive?.apply(T,road,'wet');archive?.apply(T,pavement,'wet');
  const lotX=-801,lotZ=-462;
  function roundedPad(x,z,w,d,r,mat,y=BASE+.012){
   const s=new T.Shape();s.moveTo(-w/2+r,-d/2);s.lineTo(w/2-r,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);
   s.lineTo(w/2,d/2-r);s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);s.lineTo(-w/2+r,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);s.lineTo(-w/2,-d/2+r);s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
   const o=mesh(g,new T.ShapeGeometry(s,8),mat,x,y,z);o.rotation.x=-Math.PI/2;return o;
  }
  function ribbon(points,w,mat,y=BASE+.028,offset=0,dashed=false){
   const curve=new T.CatmullRomCurve3(points.map(p=>v(p[0],y,p[1])),false,'centripetal');const n=Math.max(20,Math.ceil(curve.getLength()/1.5)),verts=[],index=[];
   for(let i=0;i<=n;i++){const p=curve.getPoint(i/n),t=curve.getTangent(i/n),dx=t.z*w/2,dz=-t.x*w/2;const x=p.x+t.z*offset,z=p.z-t.x*offset;verts.push(x+dx,y,z+dz,x-dx,y,z-dz);if(i<n&&(!dashed||Math.floor(i/3)%2===0)){const k=2*i;index.push(k,k+1,k+2,k+1,k+3,k+2)}}
   const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));geom.setIndex(index);geom.computeVertexNormals();mat.side=T.DoubleSide;return mesh(g,geom,mat,0,0,0);
  }
  // The existing game road ends at the left-hand junction; street and plaza meet it at grade.
  const dropDrive=[[-838,-510],[-834.8,-510],[-834.3,-520],[-834.5,-540],[-834.5,-560],[-834.4,-578]];
  const parkingApproach=[[-834,-510],[-832,-496],[-832,-485],[-825,-484],[-819,-484]];
  const parkingLoop=[[-832,-485],[-832,-458],[-826,-443],[-815,-439],[-795,-439],[-780,-443],[-778,-459],[-781,-477],[-795,-484],[-819,-484]];
  for(const [points,width,name] of [[dropDrive,9.2,'Public terminal drop-off drive'],[parkingApproach,8.8,'Public car park approach'],[parkingLoop,7.3,'Original continuous parking loop']]){
   ribbon(points,width,road).name=name;
   for(const side of [-1,1])ribbon(points,.12,white,BASE+.047,side*(width/2-.31)).name=name+' edge marking';
   ribbon(points,.13,white,BASE+.049,0,true).name=name+' lane divider';
  }
  roundedPad(-826.3,-550,6.7,65,2.0,pavement,BASE+.033).name='Pedestrian frontage';
  roundedPad(lotX,lotZ,42,42,5,road,BASE+.021).name='Rounded public parking court';
  const ring=mesh(g,new T.RingGeometry(2.5,7.8,64),road,-827,BASE+.039,-488);ring.rotation.x=-Math.PI/2;ring.name='Fictional public roundabout';
  roundedPad(-827,-488,4.5,4.5,2.2,plantSoil,BASE+.052);
  for(let i=0;i<24;i++){const a=i*Math.PI/12;const rot=new T.Quaternion().setFromAxisAngle(up,-a);ib(.24,.13,.57,i%2?gold:rubber,-827+2.39*Math.cos(a),BASE+.09,-488+2.39*Math.sin(a),rot)}
  ic(.23,3.8,chrome,-818.2,BASE+1.9,-492.1);b(4.8,1.6,.16,blue,-818.2,BASE+3.9,-492.1);
  if(doc){const c=doc.createElement('canvas');c.width=768;c.height=256;const ct=c.getContext('2d');ct.fillStyle='#165d47';ct.fillRect(0,0,768,256);ct.fillStyle='#fff';ct.textAlign='center';ct.font='bold 46px Arial';ct.fillText('المدينة  •  CITY',384,68);ct.font='bold 35px Arial';ct.fillText('← المطار   AIRPORT',384,157);ct.strokeStyle='#fff';ct.lineWidth=5;ct.strokeRect(8,8,752,240);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;mesh(g,new T.PlaneGeometry(4.7,1.5),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}),-818.2,BASE+3.9,-492.0)}
  // Alternating curb units and dashed directional markings, instanced rather than separate draw calls.
  for(let z=-579;z<=-519;z+=1.35)ib(.28,.11,1.30,(Math.round((z+579)/1.35)%2)?gold:rubber,-829.7,BASE+.08,z);
  for(const z of [-550,-532])for(let j=0;j<7;j++)ib(8.3,.012,.25,white,-834.2,BASE+.052,z-2.1+j*.70);
  for(let row=0;row<3;row++){
   const z=-476+row*13.3;
   for(let i=0;i<=9;i++)ib(.065,.012,5.3,white,-813.5+i*2.8,BASE+.035,z);
   for(let i=0;i<9;i++)ib(2.8,.012,.065,white,-812.1+i*2.8,BASE+.035,z-2.65);
   if(row<2)for(let i=0;i<6;i++)ib(2.3,.012,.08,white,-812+i*5,BASE+.035,z+6.5)
  }
  const parking=[],parkKinds=['gmc','nissan','corolla','hilux','blazer','corvette','porsche'];
  const carGeo=rounded(1.87,.66,4.05,.19),cabGeo=rounded(1.64,.56,1.96,.14),glassCar=new T.MeshPhysicalMaterial({color:0x2c4a63,metalness:.5,roughness:.18,clearcoat:1}),tyreGeo=new T.CylinderGeometry(.35,.35,.19,14),rimGeo=new T.CylinderGeometry(.2,.2,.205,12);
  const carMats=[0xd6d9d7,0x243d56,0x7b8183,0xe5c39c,0x792e34].map(c=>new T.MeshPhysicalMaterial({color:c,roughness:.26,metalness:.42,clearcoat:1,clearcoatRoughness:.16}));
  const frontLight=m(0xf9f3d4,.26),redLight=m(0xb6212b,.22);
  for(let row=0;row<3;row++)for(let i=0;i<9;i++){
   if((i+row*3)%5===1)continue;const x=-812.1+i*2.8,z=-476+row*13.3,mat=carMats[(i*3+row)%carMats.length],dir=row%2===0?1:-1;
   const slot={x,z,dir,id:parkKinds[parking.length%parkKinds.length],tokens:[],model:null,shown:false};parking.push(slot);slotCapture=slot.tokens;
   // Lightweight, distinct silhouettes remain visible while detailed models load or are far away.
   const suv=['gmc','nissan','blazer'].includes(slot.id),pickup=slot.id==='hilux',sport=['porsche','corvette'].includes(slot.id);
   const width=suv||pickup?1.12:sport?1.06:1,length=suv||pickup?1.22:sport?1.06:1,bodyH=suv||pickup?1.24:sport?.69:1;
   const cabH=suv||pickup?1.42:sport?.67:1,cabL=pickup?.76:suv?1.28:sport?.86:1;
   const bodyY=BASE+.36+.33*bodyH,cabY=bodyY+.33*bodyH+.28*cabH,cabZ=z+(pickup?.83:-.18)*dir;
   instance(carGeo,mat,x,bodyY,z,width,bodyH,length);
   instance(cabGeo,glassCar,x,cabY,cabZ,width,cabH,cabL);
   ib(1.61*width,.055,1.82*cabL,mat,x,cabY+.30*cabH,cabZ);
   if(pickup){ib(1.60,.13,1.42,dark,x,bodyY+.35,z-dir*1.27);for(const side of [-1,1])ib(.11,.26,1.45,mat,x+side*.86,bodyY+.43,z-dir*1.27)}
   for(const side of [-1,1]){
    for(const dz of [-1.25,1.26]){const rot=new T.Quaternion().setFromAxisAngle(v(0,0,1),Math.PI/2),wh=suv||pickup?1.12:sport?.94:1;instance(tyreGeo,rubber,x+side*.89*width,BASE+.35*wh,z+dz*length,wh,1,wh,rot);instance(rimGeo,chrome,x+side*.995*width,BASE+.35*wh,z+dz*length,wh,1,wh,rot)}
    ib(.38,.15,.06,frontLight,x+side*.63*width,bodyY+.13,z+2.03*length*dir);ib(.38,.13,.06,redLight,x+side*.63*width,bodyY+.11,z-2.03*length*dir);
    ib(.16,.12,.24,mat,x+side*.98*width,cabY-.05,cabZ+dir*.56*cabL);
   }
   ib(1.64*width,.1,.15,dark,x,BASE+.40,z+2.02*length*dir);slotCapture=null;
  }
  // Plant beds, native desert landscaping, decorative barriers and parking lamps.
  const globeGeo=new T.SphereGeometry(1,12,8),frondGeo=new T.SphereGeometry(1,10,5);
  function shrub(x,z,k){instance(globeGeo,k%2?leaf:leaf2,x,BASE+.35,z,.51,.35,.48)}
  function palm(x,z,h=4.7){ic(.24,h,trunk,x,BASE+h/2,z);ic(.33,.48,trunk,x,BASE+h-.20,z);
   for(let k=0;k<8;k++){const a=k*Math.PI/4;const rot=new T.Quaternion().setFromAxisAngle(up,-a);instance(frondGeo,k%2?leaf:leaf2,x+Math.cos(a)*.82,BASE+h+.18,z+Math.sin(a)*.82,1.40,.13,.32,rot)}}
  for(const z of [-576,-562,-541,-520]){roundedPad(-827.3,z,2.3,3.8,.7,plantSoil,BASE+.047);if(!window.FrontierAirportVisuals){palm(-827.3,z,5.0);for(const dz of [-1.35,1.35])shrub(-827.3,z+dz,1)}}
  for(let j=0;j<7;j++){const x=-814+j*4.3;roundedPad(x,-438,3.1,2.4,.65,plantSoil);if(!window.FrontierAirportVisuals){shrub(x-.65,-438,j);shrub(x+.65,-438,j+1)}}
  for(const [x,z] of [[-820,-477],[-820,-454],[-783,-477],[-783,-454],[-829,-503],[-831,-581]]){
   ic(.22,6.6,chrome,x,BASE+3.3,z);ic(.41,.24,grey,x,BASE+.12,z);ib(1.6,.16,.28,chrome,x,BASE+6.55,z);ib(.62,.035,.28,lit,x-.43,BASE+6.45,z);ib(.62,.035,.28,lit,x+.43,BASE+6.45,z)
  }
  // Side pavilion is an original convenience structure with curved canopy and textured metal/glass.
  b(13,.20,12,stone,-826,BASE+.10,-470);
  b(13,3.7,12,pearl,-826,BASE+1.9,-470).name='Commercial pavilion';
  b(14.6,.28,13.8,fascia,-826,BASE+4.02,-470);
  const pavilionRoof=mesh(g,new T.SphereGeometry(1,24,8,0,Math.PI*2,0,Math.PI/2),fascia,-826,BASE+4.08,-470);pavilionRoof.scale.set(7.1,1.45,6.8);
  for(let k=0;k<4;k++){ib(2.6,2.3,.08,glass,-830+k*2.6,BASE+1.88,-463.96);ib(.085,2.45,.15,chrome,-831.3+k*2.6,BASE+1.88,-463.90)}
  for(const x of [-832,-820])ic(.30,3.8,chrome,x,BASE+1.9,-463);
  // Continuous fictional perimeter rendered from the same swept collision segments.
  buildBoundary(T,g,HOME_FENCES,groundProvider||(()=>BASE));
  // The single public entrance is framed by an original welcoming gateway, not a checkpoint.
  for(const z of [-519,-501]){ic(.46,3.8,pearl,-837.1,BASE+1.9,z);ic(.70,.22,chrome,-837.1,BASE+.11,z)}
  b(1.0,.35,19.0,fascia,-837.1,BASE+3.95,-510);
  if(doc){
   const c=doc.createElement('canvas');c.width=768;c.height=120;const a=c.getContext('2d');a.fillStyle='#274258';a.fillRect(0,0,768,120);a.textAlign='center';a.fillStyle='#fff';a.font='bold 42px Arial';a.fillText('أهلاً بكم  •  WELCOME',384,74);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const o=mesh(g,new T.PlaneGeometry(13.6,.85),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}),-837.67,BASE+3.52,-510);o.rotation.y=-Math.PI/2;
  }
  const signStone=m(0x202a32,.27);
  b(12.6,.28,1.15,pearl,-812,BASE+.14,-501).name='Airport name monument plinth';
  b(12.3,2.3,.75,signStone,-812,BASE+1.43,-501).name='Bilingual public name monument';
  if(doc){
   const c=doc.createElement('canvas');c.width=1024;c.height=210;const ct=c.getContext('2d');ct.fillStyle='#283238';ct.fillRect(0,0,1024,210);
   for(let i=0;i<12;i++){ct.strokeStyle='rgba(205,214,211,.12)';ct.beginPath();ct.moveTo(i*91,-5);ct.lineTo(i*91+45,100);ct.lineTo(i*91+20,220);ct.stroke()}
   ct.textAlign='center';ct.textBaseline='middle';ct.fillStyle='#eae3d4';ct.font='bold 58px Arial';ct.fillText('مطار عرعر الدولي',512,64);ct.font='bold 33px Arial';ct.fillText('ARAR INTERNATIONAL AIRPORT',512,150);
   const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const im=mesh(g,new T.PlaneGeometry(12.05,2.22),new T.MeshBasicMaterial({map:tex}),-812,BASE+1.43,-500.61);im.name='Airport bilingual name plaque';
  }
  // Batch static elements for mobile. Transparent panes are intentionally kept in a distinct material.
  for(const [geo,by] of groups)for(const [mat,list] of by){const o=new T.InstancedMesh(geo,mat,list.length);for(let i=0;i<list.length;i++)o.setMatrixAt(i,list[i]);o.instanceMatrix.needsUpdate=true;o.receiveShadow=true;o.name='Terminal detail batch';list.batch=o;g.add(o)}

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
  const ticketGeo=new T.BoxGeometry(.14,.20,.009),ticketMat=m(0xf4f2e7,.66),badgeGeo=new T.BoxGeometry(.073,.034,.012);
  const kinds=['man','woman','man','man','boy','woman','man','man','man','woman','man','girl','man','woman','man','man'];
  for(let i=0;i<16;i++){
   const kind=kinds[i],seed=137+i*7,traditional=i%4!==2;
   const look=kind==='woman'?{shirt:colors[(i+3)%colors.length],outer:'off',scarf:'off'}:traditional?{top:'thobe',shirt:colors[i%colors.length],headwear:i%3===0?'ghutra':i%3===1?'shemagh':'off',outer:'off',scarf:'off'}:{top:i%2?'long':'tee',shirt:colors[i%colors.length],bottom:i%3?'denim':'cargo',pants:'#273747',headwear:'off',outer:'off',scarf:'off'};
   const p=residents?residents.create(kind,seed,look):new T.Group();p.name='Passenger '+(i+1);g.add(p);
   const luggage=suitcase(p,i);if(residents)luggage.g.visible=false;
   people.push({p,luggage,arrival:i>=8,dropIndex:Math.floor(i/4),exitDelay:1.2+(i%4)*1.5,delay:(i%8)*3.5,phase:i*.47,pace:1.15+(i%4)*.10,loaded:false});
  }
  if(residents)for(let i=0;i<3;i++){
   const p=residents.create(i===1?'woman':'man',401+i*17,{shirt:colors[i+2],outer:'off',scarf:'off'});
   p.name='Lounge passenger '+(i+1);p.userData.sit=true;p.userData.airlineSeat={floor:BASE,cushion:BASE+.525};p.position.set(-800-(i%2)*4,BASE,-537-Math.floor(i/2)*8);g.add(p);
   const luggage=suitcase(p,i+16);luggage.g.position.set(.69,0,.38);luggage.g.visible=false;
   people.push({p,luggage,seated:true,phase:i*.83,pace:0,loaded:false});
  }
  if(residents)for(let i=0;i<2;i++){
   const p=residents.create('man',654+i*17,{top:'long',shirt:'#263e54',bottom:'cargo',pants:'#283541',headwear:'off',outer:'off',scarf:'off'});
   p.name='Airport welcome attendant '+(i+1);p.position.set(-820.1,BASE,-546.0+i*8.5);p.rotation.y=-Math.PI/2;g.add(p);
   people.push({p,luggage:{g:{visible:false},wheels:[]},stationary:true,phase:i*.73,pace:0,loaded:false});
  }
  if(residents)for(let i=0;i<5;i++){
   const p=residents.create(i%2?'woman':'man',731+i*9,{top:'long',shirt:'#24445a',bottom:'denim',pants:'#263442',headwear:'off',outer:'off',scarf:'off',hair:i%2?'knot':'fade',shoes:'#24272c',stubble:0});
   p.name=i===4?'A1 boarding-pass agent':'Check-in agent '+(i+1);p.position.set(i===4?-809.8:-818.7,BASE,i===4?-567.8:-565-i*3.6);p.rotation.y=Math.PI/2;p.userData.flightGesture='welcome';g.add(p);
   people.push({p,luggage:{g:{visible:false},wheels:[]},stationary:true,staff:true,phase:i*.73,pace:0,loaded:false});
  }
  if(residents)for(let i=0;i<3;i++){
   const p=residents.create('man',852+i*7,{top:'long',shirt:i%2?'#526150':'#3c4c46',bottom:'cargo',pants:'#394640',headwear:'off',outer:'off',scarf:'off',shoes:'#202426',hair:'fade',fabric:'cotton'});
   p.name='Fictional airport civil security '+(i+1);p.position.set(-815+(i%2)*3,BASE,-543-i*2.8);p.rotation.y=i%2?-Math.PI/2:Math.PI/2;g.add(p);
   people.push({p,luggage:{g:{visible:false},wheels:[]},stationary:true,staff:true,phase:i*.85,pace:0,loaded:false});
  }
  let seller=null,delivery=null;
  if(residents){seller=residents.create('man',917,{top:'long',shirt:'#e7e1ce',pants:'#263e3a',bottom:'cargo',headwear:'off',outer:'off',scarf:'off',hair:'fade'});seller.name='Airport cafe seller';seller.position.set(-816,BASE,-524.0);seller.rotation.y=Math.PI;g.add(seller);people.push({p:seller,luggage:{g:{visible:false},wheels:[]},stationary:true,staff:true,phase:.8,pace:0,loaded:false});delivery=new T.Group();delivery.name='Cafe purchase delivery';delivery.visible=false;box(delivery,.22,.27,.13,coffeePaper,0,.135,0);mesh(delivery,new T.TorusGeometry(.075,.012,6,16,Math.PI),crust,0,.276,0);delivery.position.set(-816,BASE+1.25,-525.55);g.add(delivery)}
  const dropCars=[];
  const inCurve=new T.CatmullRomCurve3([[-965,-510],[-914,-510],[-865,-510],[-841,-510],[-834,-511],[-832.85,-520],[DROP.x,DROP.z]].map(([x,z])=>v(x,0,z)),false,'centripetal');
  const outCurve=new T.CatmullRomCurve3([[DROP.x,DROP.z],[-832.85,-560],[-833.1,-571],[-834.7,-572],[-836.3,-568],[-836.3,-540],[-836.1,-520],[-834,-510],[-841,-510],[-866,-510],[-965,-510]].map(([x,z])=>v(x,0,z)),false,'centripetal');
  for(let i=0;i<2;i++){
   const car=new T.Group();car.name='Airport passenger drop-off vehicle '+(i+1);car.visible=false;g.add(car);
   const fallback=new T.Group();car.add(fallback);const mat=carMats[(i+1)%carMats.length];
   mesh(fallback,carGeo,mat,0,.63,0);mesh(fallback,cabGeo,glassCar,0,1.17,-.18);
   let wheelIndex=0;
   for(const x of [-.90,.90])for(const z of [-1.25,1.25]){
    const pivot=new T.Group(),roll=new T.Group(),side=Math.sign(x);pivot.name='FrontierWheelPivot '+wheelIndex;roll.name='FrontierWheelRoll '+wheelIndex++;pivot.position.set(x,.35,z);pivot.userData.frontierWheel={radius:.35,front:z>0};pivot.add(roll);fallback.add(pivot);
    const wheel=mesh(roll,tyreGeo,rubber,0,0,0);wheel.rotation.z=Math.PI/2;
    const rim=mesh(roll,rimGeo,chrome,side*.1,0,0);rim.rotation.z=Math.PI/2;
    // Asymmetric hub spokes make rotation visible even on a procedural shuttle.
    for(let k=0;k<3;k++){const spoke=box(roll,.018,.26,.028,rubber,side*.12,0,0);spoke.rotation.x=k*Math.PI/3}
   }
   for(const x of [-.63,.63]){box(fallback,.35,.14,.05,frontLight,x,.75,2.04);box(fallback,.35,.14,.05,redLight,x,.75,-2.04)}
   dropCars.push({car,fallback,model:null,id:i?'gmc':'corolla',time:-i*57,stopped:false,visible:false,heading:0});
  }
  // Marked public drop-off curb outside the fictional terminal doors.
  b(3.1,.016,6.2,pavement,-830.8,BASE+.056,-550).name='Passenger unloading kerb';
  for(const x of [-831.0,-830.4])b(.09,.018,6.0,gold,x,BASE+.071,-550);
  if(doc){const c=doc.createElement('canvas');c.width=768;c.height=144;const t=c.getContext('2d');t.fillStyle='#315665';t.fillRect(0,0,768,144);t.fillStyle='#fff';t.font='bold 49px Arial';t.textAlign='center';t.fillText('إنزال الركاب   DROP OFF',384,90);const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;const sign=mesh(g,new T.PlaneGeometry(3.5,.65),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),-829.6,BASE+2.9,-549.5);sign.rotation.y=-Math.PI/2}
  const dep=[[DROP.entryX,DROP.entryZ],[-829.0,-550],[-821,-550],[-813,-550],[-814.0,-565],[-813.3,-566.4],[-808.6,-567.2],[-806,gate.doorZ-.65],[-792,gate.doorZ-.65],[gate.doorX,gate.doorZ-.65]];
  const arr=[[gate.doorX,gate.doorZ+.65],[-792,gate.doorZ+.65],[-806,gate.doorZ+.65],[-811,-562],[-813,-544],[-811,-532],[-824,-532],[-835,-532]];
  const depWait=dep.slice(0,6),arrHall=arr.slice(3);
  function route(points){const dist=[0];for(let i=1;i<points.length;i++)dist.push(dist.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));return {points,dist,end:dist.at(-1)}}
  instances.set(parent,{g,people,residents,refreshBoard,luggageBelt,seller,delivery,deliveryUntil:0,doors,bridgeDoors,passLeaves,passSignal,passOpen:0,dropCars,inCurve,outCurve,parking,vehicleProvider,groundProvider,T,ticketGeo,ticketMat,badgeGeo,badgeMat:gold,parkChanged:-Infinity,dep:route(dep),arr:route(arr),depWait:route(depWait),arrHall:route(arrHall),elapsed:0,wasGate:null});return g;
 }
 function updateParking(a,time,viewer){
  if(!a.vehicleProvider||!viewer||time-a.parkChanged<.45)return;a.parkChanged=time;
  const T=a.T,keep=new Set(a.parking.filter(s=>Math.hypot(s.x-viewer.x,s.z-viewer.z)<(s.shown?120:105)&&a.vehicleProvider(s.id)).sort((p,q)=>Math.hypot(p.x-viewer.x,p.z-viewer.z)-Math.hypot(q.x-viewer.x,q.z-viewer.z)).slice(0,crowdProfile()[2]));
  const hidden=new T.Matrix4().makeScale(.00001,.00001,.00001);
  for(const s of a.parking){
   if(keep.has(s)&&!s.model){
    const proto=a.vehicleProvider(s.id);if(!proto)continue;
    const holder=new T.Group(),model=proto.clone(true);holder.add(model);model.position.set(0,0,0);model.rotation.set(0,0,0);
    const b=new T.Box3().setFromObject(holder),size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
    if(b.isEmpty()||!Number.isFinite(size.x)||size.x<.1||size.z<.1)continue;
    model.position.set(-center.x,-b.min.y,-center.z);const fit=Math.min(1,2.24/size.x,5.02/size.z);
    holder.scale.setScalar(fit);holder.position.set(s.x,BASE+.005,s.z);holder.rotation.y=s.dir>0?0:Math.PI;holder.name='Airport parked '+s.id;holder.userData.parkedModelId=s.id;holder.traverse(o=>{if(o.isMesh)o.castShadow=!window.frontierMobile});a.g.add(holder);s.model=holder;
   }
   const shown=keep.has(s)&&!!s.model;if(s.model&&!shown){a.g.remove(s.model);s.model=null}if(s.model)s.model.visible=shown;if(shown===s.shown)continue;s.shown=shown;
   for(const {list,idx} of s.tokens){list.batch.setMatrixAt(idx,shown?hidden:list[idx]);list.batch.instanceMatrix.needsUpdate=true}
  }
 }
 function updateDropCars(a,dt,viewer){
  const T=a.T;
  for(const q of a.dropCars){
   const previous=q.time,wasVisible=q.visible,oldX=q.car.position.x,oldZ=q.car.position.z,oldHeading=q.heading;let next=previous+dt;if(next>DROP.cycle)next-=DROP.cycle;
   const phase=t=>t<0?'wait':t<DROP.arrive?'arrive':t<DROP.arrive+DROP.stop?'stop':t<DROP.arrive+DROP.stop+DROP.depart?'leave':'wait';
   const sample=t=>{const mode=phase(t);if(mode==='stop')return {p:new T.Vector3(DROP.x,0,DROP.z),h:Math.PI,mode};
    if(mode==='wait')return {p:new T.Vector3(-965,0,-510),h:Math.PI/2,mode};
    const curve=mode==='arrive'?a.inCurve:a.outCurve,u=clamp((mode==='arrive'?t:t-DROP.arrive-DROP.stop)/(mode==='arrive'?DROP.arrive:DROP.depart),0,1);
    const ease=u*u*(3-2*u),p=curve.getPointAt(ease),d=curve.getTangentAt(ease);return {p,h:Math.atan2(d.x,d.z),mode}};
   let pos=sample(next);
   // A shuttle slows rather than pushing people; parked players already off the lane do not block it.
   if(pos.mode!=='wait'&&pos.mode!=='stop'&&viewer&&Math.abs(viewer.y-(a.groundProvider?.(pos.p.x,pos.p.z)??BASE))<2&&Math.hypot(pos.p.x-viewer.x,pos.p.z-viewer.z)<2.65&&Math.hypot(pos.p.x-viewer.x,pos.p.z-viewer.z)<Math.hypot(q.car.position.x-viewer.x,q.car.position.z-viewer.z)){next=previous;pos=sample(next)}
   q.time=next;q.stopped=pos.mode==='stop';q.visible=pos.mode!=='wait';q.car.visible=q.visible;
   q.car.position.set(pos.p.x,(a.groundProvider?.(pos.p.x,pos.p.z)??BASE)+.015,pos.p.z);q.car.rotation.y=q.heading=pos.h;
   if(q.visible&&!q.model&&a.vehicleProvider?.(q.id)&&(!viewer||Math.hypot(pos.p.x-viewer.x,pos.p.z-viewer.z)<220)){
    const model=a.vehicleProvider(q.id).clone(true),box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());if(size.x>.1&&size.z>.1){model.position.set(-center.x,-box.min.y,-center.z);model.scale.multiplyScalar(Math.min(1,2.30/size.x,5.12/size.z));q.car.add(model);q.model=model;q.fallback.visible=false}
   }
   if(q.model&&viewer&&Math.hypot(pos.p.x-viewer.x,pos.p.z-viewer.z)>265){q.car.remove(q.model);q.model=null;q.fallback.visible=true}
   if(q.visible&&wasVisible)window.FrontierWheelMotion?.motion(q.model||q.fallback,q.car.position.x-oldX,q.car.position.z-oldZ,oldHeading,q.heading,dt);
  }
 }
 function deliver(parent){const a=instances.get(parent);if(!a?.seller)return;a.deliveryUntil=performance.now()/1000+3;a.seller.userData.flightGesture='ticket';a.delivery.visible=true;const hand=a.seller.userData.actor?.getObjectByName('Hand.L');if(hand){hand.add(a.delivery);a.delivery.position.set(.02,.04,.10);a.delivery.rotation.set(0,0,.2)}else{a.g.add(a.delivery);a.delivery.position.set(-816,BASE+1.25,-525.55);a.delivery.rotation.set(0,0,0)}}
 function clearResidentDecorations(a,q){
  if(q.ticketCard?.parent)q.ticketCard.parent.remove(q.ticketCard);q.ticketCard=q.ticketActor=q.badgeActor=null;
  if(q.p===a.seller&&a.delivery){if(a.delivery.parent!==a.g)a.g.add(a.delivery);a.delivery.visible=false;q.p.userData.flightGesture=''}
 }
 // Suspend expensive visual actors and imported parking clones while the
 // fictional terminal is out of range. Procedural distant cars stay intact.
 function suspend(parent,time=0){
  const a=instances.get(parent);if(!a||a.suspended)return;a.suspended=true;
  for(const q of a.people){clearResidentDecorations(a,q);if(a.residents?.release)a.residents.release(q.p);else a.residents?.animate(q.p,0,time,q.phase,100,0);q.p.visible=false;q.loaded=false;q.luggage.g.visible=false}
  for(const s of a.parking){
   if(s.model){a.g.remove(s.model);s.model=null}
   if(s.shown){s.shown=false;for(const {list,idx} of s.tokens){list.batch.setMatrixAt(idx,list[idx]);list.batch.instanceMatrix.needsUpdate=true}}
  }
  for(const q of a.dropCars){if(q.model){q.car.remove(q.model);q.model=null;q.fallback.visible=true}q.car.visible=false;q.visible=false}
  a.parkChanged=-Infinity;
 }
 function update(parent,dt,atGate,time,viewer=null,openProgress=null,others=[],gateAccess=false,flightState=null){
  const a=instances.get(parent);if(!a)return;a.suspended=false;updateDoors(a,dt,viewer,others);updateParking(a,time,viewer);updateDropCars(a,dt,viewer);const opening=clamp(openProgress??(atGate?1:0),0,1);for(const {leaf,side} of a.bridgeDoors)leaf.position.z=BRIDGE.z+side*(.30+.66*opening);
  const authorizedNPC=atGate&&a.people.some(q=>!q.stationary&&!q.seated&&q.p.visible&&q.loaded&&Math.abs(q.p.position.x-BRIDGE.start)<2.4&&Math.abs(q.p.position.z-BRIDGE.z)<2.5);
  const passTarget=atGate&&(gateAccess||authorizedNPC)?1:0;a.passOpen=clamp(a.passOpen+(passTarget?3.2:-2.6)*dt,0,1);
  for(const {leaf,side} of a.passLeaves)leaf.position.z=BRIDGE.z+side*(1.06+a.passOpen*1.95);a.passSignal.material.color.set(gateAccess&&atGate?0x80e9b0:0xe5bd66);
  if(a.wasGate!==atGate){a.elapsed=0;a.wasGate=atGate}
  const boardKey=[atGate,flightState?.destination,flightState?.grounded,flightState?.taxi,flightState?.atRegional].join('|');if(a.boardKey!==boardKey){a.boardKey=boardKey;a.refreshBoard?.(atGate,flightState)}
  if(!viewer||Math.hypot(viewer.x+805,viewer.z+524.4)<90)for(let i=0;i<a.luggageBelt.length;i++){const ang=time*.21+i*Math.PI*2/a.luggageBelt.length,b=a.luggageBelt[i];b.position.set(2.34*Math.cos(ang),.74,.80*Math.sin(ang));b.rotation.y=Math.atan2(-2.34*Math.sin(ang),.8*Math.cos(ang))}
  a.elapsed+=dt;if(a.delivery&&a.delivery.visible&&time>=a.deliveryUntil){a.delivery.visible=false;if(a.delivery.parent!==a.g)a.g.add(a.delivery);a.seller.userData.flightGesture=""}
  const candidates=[],[range,limit]=crowdProfile();
  for(const q of a.people){
   if(q.seated||q.stationary){const {x,y,z}=q.p.position;q.distance=viewer?Math.hypot(x-viewer.x,z-viewer.z,y-viewer.y):0;if(q.distance<range)candidates.push(q);continue}
   const route=q.arrival?(atGate?a.arr:a.arrHall):(atGate?a.dep:a.depWait);
   const clock=q.arrival?(a.elapsed+120-q.delay)%120:a.dropCars[q.dropIndex].time-DROP.arrive-q.exitDelay,queueAt=!q.arrival?route.dist[4]/q.pace:Infinity,wait=Number.isFinite(queueAt)&&clock>=queueAt&&clock<queueAt+2.4;
   if(clock<0){q.p.visible=false;continue}
   const travelClock=clock>queueAt?Math.max(queueAt,clock-2.4):clock,walk=travelClock<route.end/q.pace,progress=Math.min(route.end,travelClock*q.pace);q.waiting=wait;if(wait)q.p.userData.flightGesture='ticket';else if(q.p.userData.flightGesture==='ticket')q.p.userData.flightGesture='';
   if(!walk){q.p.visible=false;continue}
   let j=1;while(j<route.dist.length-1&&route.dist[j]<progress)j++;
   const f=clamp((progress-route.dist[j-1])/Math.max(.001,route.dist[j]-route.dist[j-1]),0,1),p=route.points[j-1],r=route.points[j];
   const x=mix(p[0],r[0],f),z=mix(p[1],r[1],f),y=surface(x,z)??BASE;
   q.p.position.set(x,y,z);const target=Math.atan2(r[0]-p[0],r[1]-p[1]),angle=target-q.p.rotation.y;q.p.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*9);
   const distance=viewer?Math.hypot(x-viewer.x,z-viewer.z,y-viewer.y):0;q.distance=distance;q.p.visible=true;
   if(distance<range)candidates.push(q);
  }
  // Match the existing pedestrian budget: 8 nearby mobile characters, 16 desktop.
  const keep=new Set(candidates.sort((p,q)=>((p.distance<6?0:1)-(q.distance<6?0:1))||(p.distance-(p.loaded?6:0)-(p.staff?9:0))-(q.distance-(q.loaded?6:0)-(q.staff?9:0))).slice(0,limit));
  for(const q of a.people){
   const show=keep.has(q);q.loaded=show;
   if(a.residents){if(!show&&q.p.userData.actor)clearResidentDecorations(a,q);a.residents.animate(q.p,show&&!q.waiting?q.pace:0,time,q.phase,show?q.distance:100,0);q.luggage.g.visible=show&&!!q.p.userData.motion;
    if(q.waiting&&q.p.userData.motion&&q.p.userData.actor!==q.ticketActor){const actor=q.p.userData.actor,hand=actor.getObjectByName('Hand.L');if(hand){const card=new a.T.Mesh(a.ticketGeo,a.ticketMat);card.name='Passenger game boarding card';card.position.set(.03,.05,.015);card.rotation.z=.25;hand.add(card);q.ticketCard=card;q.ticketActor=actor}}
    if(q.ticketCard)q.ticketCard.visible=show&&!!q.waiting;
    if(q.staff&&q.p.userData.motion&&q.badgeActor!==q.p.userData.actor){const actor=q.p.userData.actor,body=actor.getObjectByName('Body');if(body){actor.updateMatrixWorld(true);const badge=new a.T.Mesh(a.badgeGeo,a.badgeMat);badge.name='Airport staff name badge';badge.position.copy(body.worldToLocal(actor.localToWorld(new a.T.Vector3(-.105,1.36,.136))));body.add(badge);q.badgeActor=actor}}}
   else q.p.visible=show;
   if(show)for(const wheel of q.luggage.wheels)wheel.rotation.x+=dt*q.pace/.056;
  }
 }

 // The existing game sitting interaction can target four actual lounge cushions.
 function nearSeats(check){if(typeof check!=='function')return;for(const zz of [-531.3,-528.0])for(const z of [zz-.57,zz+.57])check({x:-796.35,z,y:BASE+.59,angle:-Math.PI/2,label:'مقعد صالة الضيافة'});}
 function peopleCollision(parent,p,r,from){const a=instances.get(parent);if(!a||!from)return false;let hit=false;for(const q of a.dropCars){if(!q.visible||Math.abs((from.y??BASE)-q.car.position.y)>1.6)continue;for(const d of [-1.2,0,1.2]){const x=q.car.position.x+Math.sin(q.heading)*d,z=q.car.position.z+Math.cos(q.heading)*d,dx=p.x-from.x,dz=p.z-from.z,ox=from.x-x,oz=from.z-z,rr=r+1.02,aa=dx*dx+dz*dz,cc=ox*ox+oz*oz-rr*rr;if(cc<0){if(Math.hypot(p.x-x,p.z-z)<Math.hypot(ox,oz)){p.x=from.x;p.z=from.z;hit=true}continue}if(aa<1e-8)continue;const bb=ox*dx+oz*dz,disc=bb*bb-aa*cc;if(disc>=0){const t=(-bb-Math.sqrt(disc))/aa;if(t>=0&&t<=1){p.x=from.x+dx*Math.max(0,t-.01);p.z=from.z+dz*Math.max(0,t-.01);hit=true}}}}
 for(const q of a.people){if(!q.loaded||!q.p.visible||q.seated||a.residents&&!q.p.userData.motion)continue;
  const o=q.p.position;if(Math.abs((from.y??BASE)-o.y)>1.1)continue;const dx=p.x-from.x,dz=p.z-from.z,ox=from.x-o.x,oz=from.z-o.z,rr=r+.23,C=ox*ox+oz*oz-rr*rr,A=dx*dx+dz*dz;
  if(C<0){if(Math.hypot(p.x-o.x,p.z-o.z)<Math.hypot(ox,oz)){p.x=from.x;p.z=from.z;hit=true}continue}if(A<1e-9)continue;const B=ox*dx+oz*dz,D=B*B-A*C;if(D<0)continue;const t=(-B-Math.sqrt(D))/A;if(t>=0&&t<=1){const k=Math.max(0,t-.01);p.x=from.x+dx*k;p.z=from.z+dz*k;hit=true}
 }return hit}
 window.FrontierTerminal={SHOP,buyShopItem,consumeShopItem,deliver,gate,BRIDGE,DROP,protectPlayerGate,ROOF,weatherShelters,sheltered,DOORS,doorCollision,nearSeats,peopleCollision,FENCES,HOME_FENCES,REGIONAL_FENCES,buildBoundary,protectFence,surface,onBridge,protect,collide,cameraClip,taxi,build,update,suspend,setQuality,path,length:total};
})();
