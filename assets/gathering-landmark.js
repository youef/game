// Pearl Tower district. The plaza stays on dry land and connects to a
// two-way roundabout and the existing road network.
(function(){
 const TAU=Math.PI*2,PLAZA=54,OUTER=18.5,ROAD_OUTER=16.5,ROAD_INNER=8,ENTRY=6,ENTRY_WALK=1.35;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const mix=(a,b,t)=>a+(b-a)*t;
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function segmentDistance(x,z,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
 }
 window.findGatheringSite=function({hAt,roadInfo,isW,sea,roads}){
  const points=[];
  roads.forEach((road,ri)=>{
   for(let i=1;i<road.length-1;i+=3){
    const p=road[i];if(!p.bridge&&Number.isFinite(p.x)&&Number.isFinite(p.z))points.push({x:p.x,z:p.z,ri,i});
   }
  });
  let best=null;
  // Search inland of the bay. Sample both the plaza and roundabout footprint.
  for(let x=-340;x<=-90;x+=10)for(let z=35;z<=190;z+=10){
   if(isW(x,z))continue;
   let road=null,rd=Infinity;
   for(const p of points){const d=Math.hypot(p.x-x,p.z-z);if(d<rd){rd=d;road=p}}
   if(!road||rd<108||rd>230)continue;
   const angle=Math.atan2(road.z-z,road.x-x),ux=Math.cos(angle),uz=Math.sin(angle);
   const ringDist=Math.min(82,rd-26),ring={x:x+ux*ringDist,z:z+uz*ringDist};
   let lo=hAt(x,z),hi=lo,rlo=hAt(ring.x,ring.z),rhi=rlo,valid=true;
   for(const r of [27,PLAZA+1]){
    for(let k=0;k<24;k++){
     const a=k*TAU/24,xx=x+r*Math.cos(a),zz=z+r*Math.sin(a),roadAt=roadInfo(xx,zz);
     if(isW(xx,zz)||(roadAt&&roadAt.distance<roadAt.width+4)){valid=false;break}
     const h=hAt(xx,zz);lo=Math.min(lo,h);hi=Math.max(hi,h);
    }
    if(!valid)break;
   }
   if(!valid||hi-lo>10)continue;
   for(let k=0;k<24;k++){
    const a=k*TAU/24,xx=ring.x+OUTER*Math.cos(a),zz=ring.z+OUTER*Math.sin(a),r=roadInfo(xx,zz);
    if(isW(xx,zz)||(r&&r.distance<r.width+3)){valid=false;break}
    const h=hAt(xx,zz);rlo=Math.min(rlo,h);rhi=Math.max(rhi,h);
   }
   if(!valid||rhi-rlo>8)continue;
   for(let k=1;k<12;k++){
    const t=k/12;if(isW(mix(ring.x,road.x,t),mix(ring.z,road.z,t))){valid=false;break}
   }
   if(!valid)continue;
   // Grade the feeder using a footprint that also covers sidewalks.
   const feeder={x:road.x,z:road.z},length=dist(feeder,ring);
   if(length<OUTER+18)continue;
   for(let t=0;t<1;t+=.08)for(const side of [-1,1]){
    const xx=mix(ring.x,road.x,t)-uz*side*(ENTRY+ENTRY_WALK),zz=mix(ring.z,road.z,t)+ux*side*(ENTRY+ENTRY_WALK);
    if(isW(xx,zz))valid=false;
   }
   if(!valid)continue;
   // Prefer a view of the bay while keeping the whole plaza on land.
   const toward=Math.atan2(sea.z-z,sea.x-x);let shore=220;
   for(let d=55;d<=220;d+=5)if(isW(x+Math.cos(toward)*d,z+Math.sin(toward)*d)){shore=d;break}
   const score=Math.hypot(x+214,z-115)*.35+Math.abs(shore-90)*.5+(hi-lo)*3+(rhi-rlo)*2+Math.abs(rd-140)*.12;
   if(!best||score<best.score)best={x,z,lo,hi,ring,ringY:rhi+.18,ringDist,angle,road,score,
    seaAngle:toward,plazaY:hi+.14};
  }
  return best;
 };
 window.inGatheringDistrict=function(site,x,z,margin=0){
  if(!site)return false;
  const p={x,z},m=Math.max(0,margin);
  return dist(p,site)<PLAZA+3+m||dist(p,site.ring)<OUTER+5+m||
   segmentDistance(x,z,site,site.ring)<8+m||segmentDistance(x,z,site.ring,site.road)<23+m;
 };
 window.installGatheringLandmark=function({THREE:T,scene,loadGLBFile,site,roads,hAt,surfaceAt,isW,roadInfo,roadFinish,OB,tp,POI,S,nightLighting}){
  if(!site)return;
  const {x,z,ring,ringY,ringDist,angle,seaAngle,plazaY:y,lo,road}=site;
  const ux=Math.cos(angle),uz=Math.sin(angle),group=new T.Group();
  group.position.set(x,y,z);scene.add(group);
  const mat=(color,opts={})=>new T.MeshStandardMaterial({color,roughness:.75,side:T.DoubleSide,...opts});
  const stone=mat(0xb5a48a),pave=mat(0xc1b39b),light=mat(0xe3d5b6),asphalt=roadFinish||mat(0x434b50),
   bronze=mat(0xbc914f,{metalness:.45,roughness:.4}),dark=mat(0x35464a),
   green=mat(0x587744),wood=mat(0x886342),water=mat(0x348c98,{metalness:.25,roughness:.25}),
   glow=mat(0xffd992,{emissive:0xb97932,emissiveIntensity:.6});
  if(nightLighting){for(const material of [stone,pave,asphalt])nightLighting.ground(material);nightLighting.glow(glow);}
  // A repeatable stone paving pattern, shared by the plaza and sidewalks.
  const tile=document.createElement('canvas');tile.width=tile.height=256;
  const ctx=tile.getContext('2d');ctx.fillStyle='#97938a';ctx.fillRect(0,0,256,256);
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){
   const v=218+((i*17+j*31+i*j*7)%23);
   ctx.fillStyle='rgb('+v+','+(v-2)+','+(v-6)+')';
   ctx.fillRect(i*32+1,j*32+1,30,30);
  }
  const tileTex=new T.CanvasTexture(tile);tileTex.wrapS=tileTex.wrapT=T.RepeatWrapping;
  tileTex.encoding=T.sRGBEncoding;pave.map=tileTex;
  function mesh(parent,geo,material){
   if(!geo.attributes.uv){
    const p=geo.attributes.position,uv=[];
    for(let i=0;i<p.count;i++)uv.push(p.getX(i)/4,p.getZ(i)/4);
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   }
   const o=new T.Mesh(geo,material);o.receiveShadow=true;parent.add(o);return o
  }
  const cube=new T.BoxGeometry(1,1,1),batches=new Map(),dummy=new T.Object3D();
  function box(material,px,py,pz,w,h,d,a=0){
   if(!batches.has(material))batches.set(material,[]);
   dummy.position.set(px,py,pz);dummy.rotation.set(0,-a,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
   batches.get(material).push(dummy.matrix.clone());
  }
  function band(parent,cx,cz,r0,r1,a0,a1,h,material,n=96){
   const v=[],idx=[];
   for(let i=0;i<=n;i++){
    const a=mix(a0,a1,i/n);
    for(const r of [r0,r1])v.push(cx+Math.cos(a)*r,h,cz+Math.sin(a)*r);
    if(i){const k=i*2;idx.push(k-2,k-1,k,k-1,k+1,k)}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();
   return mesh(parent,geo,material);
  }
  const depth=Math.max(.6,y-lo+1);
  const base=mesh(group,new T.CylinderGeometry(PLAZA,PLAZA+.35,depth,96),stone);base.position.y=-depth/2;
  band(group,0,0,0,PLAZA,0,TAU,.52,pave,128);
  band(group,0,0,52.7,53.15,0,TAU,.54,light,128);
  band(group,0,0,51.7,51.9,0,TAU,.55,bronze,128);
  for(let i=0;i<96;i++){
   const a=i*TAU/96;
   box(stone,Math.cos(a)*34.5,.54,Math.sin(a)*34.5,34,.018,.045,a);
  }
  for(const r of [18,25,33,41,48])band(group,0,0,r,r+.06,0,TAU,.55,stone);
  // Seating and planted terraces flank the pedestrian entrance.
  const treeSites=[];
  for(const offset of [-2.45,-1.85,-1.25,-.68,.68,1.25,1.85,2.45]){
   const a=angle+offset,px=Math.cos(a)*47,pz=Math.sin(a)*47;
   box(stone,px,.76,pz,3.4,.5,3.4,a);box(green,px,1.04,pz,2.8,.15,2.8,a);
   treeSites.push([px,1.12,pz]);
   const bx=Math.cos(a+.09)*44,bz=Math.sin(a+.09)*44;
   box(dark,bx,.72,bz,.5,.4,2.9,a);
   for(let j=-2;j<=2;j++)box(wood,bx+Math.cos(a)*j*.14,.98,bz+Math.sin(a)*j*.14,.11,.15,2.9,a);
   box(glow,Math.cos(a)*51,.98,Math.sin(a)*51,.22,.8,.22,a);
   nightLighting?.register(x+Math.cos(a)*51,y+1.2,z+Math.sin(a)*51,10,"plaza",.56);
  }
  // Two paved viewing terraces face the bay, well inside the land boundary.
  for(const a of [seaAngle-.42,seaAngle+.42]){
   band(group,0,0,36,50,a-.18,a+.18,.57,light,24);
   band(group,0,0,38,47,a-.15,a+.15,.59,water,24);
   for(let k=0;k<7;k++){
    const b=a-.18+k*.06;box(bronze,Math.cos(b)*50,.98,Math.sin(b)*50,.12,.9,.12,b);
   }
   for(let k=0;k<12;k++){
    const b=a-.18+(k+.5)*.36/12;
    box(bronze,Math.cos(b)*50,1.43,Math.sin(b)*50,.10,.10,1.5,b);
   }
  }
  for(const [m,transforms] of batches){
   const batch=new T.InstancedMesh(cube,m,transforms.length);
   transforms.forEach((v,i)=>batch.setMatrixAt(i,v));batch.receiveShadow=true;group.add(batch);
  }
  // Connected circular road and pedestrian plaza.
  const world=new T.Group();scene.add(world);
  band(world,ring.x,ring.z,ROAD_INNER,ROAD_OUTER,0,TAU,ringY,asphalt).userData.roadSurface="roundabout";
  const island=mesh(world,new T.CylinderGeometry(7.9,8.1,.45,64),stone);
  island.position.set(ring.x,ringY+.02,ring.z);
  band(world,ring.x,ring.z,0,6.7,0,TAU,ringY+.26,green);
  band(world,ring.x,ring.z,7.2,7.8,0,TAU,ringY+.27,light);
  band(world,ring.x,ring.z,2.4,2.7,0,TAU,ringY+.28,bronze,64);
  band(world,ring.x,ring.z,5.8,6.05,0,TAU,ringY+.28,light,64);
  OB.push([ring.x,ring.z,ROAD_INNER-.25]);
  const ringAngle=Math.atan2(road.z-ring.z,road.x-ring.x);
  const delta=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  function ringPieces(pieces,material){
   const v=[],idx=[];
   for(const [r0,r1,a0,a1,h,n] of pieces){
    const start=v.length/3;
    for(let i=0;i<=n;i++){
     const a=mix(a0,a1,i/n);
     for(const r of [r0,r1])v.push(ring.x+Math.cos(a)*r,h,ring.z+Math.sin(a)*r);
     if(i){const k=start+i*2;idx.push(k-2,k-1,k,k-1,k+1,k)}
    }
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();
   mesh(world,geo,material);
  }
  const marks=[];
  // Each curb boundary ends exactly at the outside edge of the feeder sidewalk.
  const curbVertices=[],curbIndices=[];
  for(let i=0;i<=120;i++){
   for(const r of [ROAD_OUTER,OUTER]){
    const gap=Math.asin((ENTRY+ENTRY_WALK)/r),a=ringAngle+mix(gap,TAU-gap,i/120);
    curbVertices.push(ring.x+Math.cos(a)*r,ringY+.18,ring.z+Math.sin(a)*r);
   }
   if(i){const k=i*2;curbIndices.push(k-2,k-1,k,k-1,k+1,k)}
  }
  const curbGeo=new T.BufferGeometry();
  curbGeo.setAttribute('position',new T.Float32BufferAttribute(curbVertices,3));curbGeo.setIndex(curbIndices);curbGeo.computeVertexNormals();
  mesh(world,curbGeo,pave).userData.roadSurface="roundabout-curb";
  for(let i=0;i<42;i++){
   const a=i*TAU/42;
   if(delta(a,ringAngle)<.72)continue;
   marks.push([12.1,12.23,a,a+.065,ringY+.025,3]);
  }
  ringPieces(marks,light);
  const lampPosts=new T.InstancedMesh(cube,dark,36),lampHeads=new T.InstancedMesh(cube,glow,36);
  let lampCount=0;
  for(let i=0;i<36;i++){
   const a=i*TAU/36;
   if(delta(a,ringAngle)<Math.asin((ENTRY+ENTRY_WALK+1.3)/17.5)||delta(a,ringAngle+Math.PI)<.32)continue;
   const xx=ring.x+Math.cos(a)*17.5,zz=ring.z+Math.sin(a)*17.5;
   dummy.position.set(xx,ringY+.56,zz);dummy.rotation.set(0,0,0);dummy.scale.set(.13,.72,.13);dummy.updateMatrix();
   lampPosts.setMatrixAt(lampCount,dummy.matrix);
   dummy.position.y=ringY+.97;dummy.scale.set(.22,.15,.22);dummy.updateMatrix();
   lampHeads.setMatrixAt(lampCount++,dummy.matrix);
  }
  lampPosts.count=lampHeads.count=lampCount;world.add(lampPosts,lampHeads);
  if(nightLighting)for(let i=0;i<10;i++){
   const a=(i+.5)*TAU/10;
   if(delta(a,ringAngle)<.60||delta(a,ringAngle+Math.PI)<.35)continue;
   const xx=ring.x+Math.cos(a)*17.85,zz=ring.z+Math.sin(a)*17.85;
   nightLighting.pole({x:xx,z:zz,base:ringY+.18,dx:-Math.cos(a),dz:-Math.sin(a),height:4.9,arm:1.8,range:15,kind:'roundabout'});
   OB.push([xx,zz,.28]);
  }
  const surfaceLines=[];
  function ribbon(points,left,right,material,raise=0){
   const v=[],idx=[];
   points.forEach((p,i)=>{
    const prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
    const len=Math.hypot(next.x-prev.x,next.z-prev.z)||1,nx=-(next.z-prev.z)/len,nz=(next.x-prev.x)/len;
    for(const w of [left,right])v.push(p.x+nx*w,p.y+raise,p.z+nz*w);
    if(i){const k=2*i;idx.push(k-2,k-1,k,k-1,k+1,k)}
   });
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();
   return mesh(world,geo,material);
  }
  const walkStart={x:x+ux*52.5,z:z+uz*52.5,y:y+.53};
  const walkEnd={x:ring.x-ux*OUTER,z:ring.z-uz*OUTER,y:ringY+.21};
  const walk=Array.from({length:17},(_,i)=>({x:mix(walkStart.x,walkEnd.x,i/16),z:mix(walkStart.z,walkEnd.z,i/16),y:mix(walkStart.y,walkEnd.y,i/16)}));
  ribbon(walk,-4,4,pave);ribbon(walk,-4,-3.7,bronze,.015);ribbon(walk,3.7,4,bronze,.015);
  const posts=new T.InstancedMesh(cube,bronze,20);
  let postIndex=0;
  for(let k=0;k<10;k++)for(const side of [-1,1]){
   const p=walk[Math.round(k*16/9)];
   dummy.position.set(p.x-uz*side*3.8,p.y+.40,p.z+ux*side*3.8);
   dummy.rotation.set(0,0,0);dummy.scale.set(.15,.8,.15);dummy.updateMatrix();
   posts.setMatrixAt(postIndex++,dummy.matrix);
  }
  world.add(posts);
  surfaceLines.push({points:walk,width:4});
  // One two-way road meets the existing road and the circular carriageway.
  // The last cross section follows the exact circular boundary at each offset.
  const length=Math.hypot(road.x-ring.x,road.z-ring.z);
  const ex=(road.x-ring.x)/length,ez=(road.z-ring.z)/length,nx=-ez,nz=ex;
  const existing=roadInfo(road.x,road.z),startY=existing.height+.14+.08;
  function feederY(d){const t=clamp((d-ROAD_OUTER)/(length-ROAD_OUTER),0,1);return mix(ringY,startY,t*t*(3-2*t))}
  function feederStrip(left,right,material,raise=0,sidewalk=false){
   const v=[],indices=[],uv=[],steps=40,cols=Math.max(2,Math.ceil((right-left)/.5));
   for(let i=0;i<=steps;i++)for(let j=0;j<=cols;j++){
    const w=mix(left,right,j/cols),start=Math.sqrt(ROAD_OUTER*ROAD_OUTER-w*w),d=mix(start,length,i/steps);
    const xx=ring.x+ex*d+nx*w,zz=ring.z+ez*d+nz*w;
    v.push(xx,feederY(d)+raise,zz);uv.push(xx/4,zz/4);
   }
   for(let i=0;i<steps;i++)for(let j=0;j<cols;j++){
    const a=i*(cols+1)+j,b=a+cols+1;
    if(sidewalk){
     if([a,a+1,b,b+1].some(k=>{const r=roadInfo(v[3*k],v[3*k+2]);return r&&r.distance<r.width+1.2}))continue;
    }
    indices.push(a,b,a+1,a+1,b,b+1);
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
   return mesh(world,geo,material);
  }
  const entryMat=asphalt.clone();nightLighting?.ground(entryMat);entryMat.polygonOffset=true;entryMat.polygonOffsetFactor=-1;
  feederStrip(-ENTRY,ENTRY,entryMat).userData.roadSurface="feeder";
  feederStrip(-ENTRY-ENTRY_WALK,-ENTRY,pave,.18,true);feederStrip(ENTRY,ENTRY+ENTRY_WALK,pave,.18,true);
  // Alternate compact fixtures on the feeder sidewalks.
  if(nightLighting)for(let d=ROAD_OUTER+6,i=0;d<length-9;d+=16,i++){
   const side=i%2?1:-1,w=(ENTRY+ENTRY_WALK-.25)*side;
   const xx=ring.x+ex*d+nx*w,zz=ring.z+ez*d+nz*w,r=roadInfo(xx,zz);
   if(r&&r.distance<r.width+1.5||nightLighting.nearPole(xx,zz,2))continue;
   nightLighting.pole({x:xx,z:zz,base:feederY(d)+.18,dx:-nx*side,dz:-nz*side,height:4.8,arm:1.3,range:15,kind:'feeder'});
   OB.push([xx,zz,.26]);
  }
  // Clear yield line, short centre dashes and continuous boundaries.
  for(let d=ROAD_OUTER+4;d<length-9;d+=7){
   const points=[{x:ring.x+ex*d,z:ring.z+ez*d,y:feederY(d)},{x:ring.x+ex*(d+3),z:ring.z+ez*(d+3),y:feederY(d+3)}];
   if(roadInfo(points[0].x,points[0].z)?.distance<existing.width+3)continue;
   ribbon(points,-.075,.075,light,.018);
  }
  const yieldD=ROAD_OUTER+1.8,yp=feederY(yieldD)+.018;
  for(let n=0;n<5;n++){
   const w=-ENTRY+.65+n*1.05,px=ring.x+ex*yieldD+nx*w,pz=ring.z+ez*yieldD+nz*w;
   const m=mesh(world,new T.BoxGeometry(.55,.025,.26),light);
   m.position.set(px,yp,pz);m.rotation.y=Math.atan2(-nz,nx);
  }
  const points=Array.from({length:41},(_,i)=>{const d=mix(ROAD_OUTER,length,i/40);return{x:ring.x+ex*d,z:ring.z+ez*d,y:feederY(d)}});
  surfaceLines.push({points,width:ENTRY+ENTRY_WALK,feeder:true});
  window.landmarkPavement=(xx,zz)=>{
   const dx=xx-ring.x,dz=zz-ring.z,d=dx*ex+dz*ez,w=Math.abs(dx*nx+dz*nz),r=Math.hypot(dx,dz);
   return r>=ROAD_INNER&&r<=ROAD_OUTER||d>=0&&d<=length&&w<=ENTRY&&r>=ROAD_INNER;
  };
  function lineHeight(xx,zz,line){
   let best=Infinity,height=0;
   for(let i=1;i<line.points.length;i++){
    const a=line.points[i-1],b=line.points[i],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((xx-a.x)*dx+(zz-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
    const d=Math.hypot(xx-a.x-dx*t,zz-a.z-dz*t);
    if(d<best){best=d;height=mix(a.y,b.y,t)}
   }
   return best<=line.width?height+.03:null;
  }
  window.landmarkSurface=(xx,zz)=>{
   const d=Math.hypot(xx-x,zz-z),dr=Math.hypot(xx-ring.x,zz-ring.z);
   if(window.landmarkLift?.roof&&d<20)return y+39*2.1+.2;
   if(d<=PLAZA){
    if(d<6*2.1)return y+1.33*2.1;
    if(d<6.7*2.1)return y+1.05*2.1;
    if(d<7.3*2.1)return y+.82*2.1;
    if(d<8*2.1)return y+.58*2.1;
    return y+.53;
   }
   if(dr<=OUTER){
    const w=Math.abs((xx-ring.x)*nx+(zz-ring.z)*nz),along=(xx-ring.x)*ex+(zz-ring.z)*ez;
    return ringY+(dr>ROAD_OUTER&&!(along>0&&w<=ENTRY)?.18:dr<ROAD_INNER?.27:0);
   }
   const dx=xx-ring.x,dz=zz-ring.z,along=dx*ex+dz*ez,across=Math.abs(dx*nx+dz*nz);
   if(along>=0&&along<=length&&across<=ENTRY+ENTRY_WALK){
    const h=feederY(along);
    return h+(across>ENTRY?.18:0);
   }
   if(d>PLAZA+12&&dr>OUTER+30&&segmentDistance(xx,zz,ring,road)>30)return null;
   for(const line of surfaceLines){if(line.feeder)continue;const h=lineHeight(xx,zz,line);if(h!==null)return h}
   return null;
  };
  OB.push([x,z,6*2.1]);
  const entry={x:x+ux*55,z:z+uz*55};
  POI.push(['برج اللؤلؤة · ساحة الإطلالة',entry.x,entry.z]);
  // The source models are shared across planters and landscape clusters.
  function loadLandscape(){
   const districtPath=window.frontierMobile?'./assets/district-mobile/':'./assets/district/';
   loadGLBFile(districtPath+'district-tree.glb').then(g=>{
    for(const [xx,yy,zz] of treeSites){const o=g.scene.clone(true);o.scale.setScalar(.55);o.position.set(xx,yy,zz);o.rotation.y=xx;group.add(o)}
    const centerTree=g.scene.clone(true);centerTree.position.set(ring.x,ringY+.27,ring.z);
    centerTree.scale.setScalar(.8);world.add(centerTree);
   }).catch(console.warn);
   loadGLBFile(districtPath+'saudi-road-sign.glb').then(g=>{
    for(const side of [-1,1]){
     const o=g.scene.clone(true);
     o.position.set(walkStart.x-uz*side*5,y+.53,walkStart.z+ux*side*5);
     o.rotation.y=-angle+Math.PI/2;scene.add(o);
    }
   }).catch(console.warn);
  }
  loadGLBFile('./assets/GatheringLandmark.glb').then(g=>{
   g.scene.scale.setScalar(2.1);group.add(g.scene);
   g.scene.traverse(o=>{if(o.isMesh){o.castShadow=!window.frontierMobile;o.receiveShadow=!window.frontierMobile}});
   loadLandscape();
   installLift();
   if(S.car||S.over||Math.hypot(S.x-x-40,S.z-z)>1)return;
   tp(entry.x,entry.z);S.yaw=Math.atan2(entry.x-x,entry.z-z);S.face=S.fa=S.yaw+Math.PI;S.dist=window.frontierMobile?5.6:7.5;S.pitch=.24;
  }).catch(e=>console.warn('Pearl Tower could not be loaded',e));
  function installLift(){
   const a=angle+.28,lx=x+Math.cos(a)*17.5,lz=z+Math.sin(a)*17.5;
   const floor=y+.65,top=y+39*2.1+.2,shaft=new T.Group();shaft.position.set(lx,floor,lz);scene.add(shaft);
   const glass=mat(0x71aeb5,{transparent:true,opacity:.48,roughness:.18});
   function part(parent,m,px,py,pz,w,h,d){const o=mesh(parent,cube,m);o.position.set(px,py,pz);o.scale.set(w,h,d);return o}
   for(const xx of [-1.7,1.7])for(const zz of [-1.7,1.7])part(shaft,bronze,xx,(top-floor)/2,zz,.14,top-floor,.14);
   const cabin=new T.Group();shaft.add(cabin);
   part(cabin,bronze,0,0,0,3.4,.18,3.4);part(cabin,bronze,0,3.1,0,3.4,.15,3.4);
   part(cabin,glass,-1.65,1.55,0,.07,3,3.3);part(cabin,glass,1.65,1.55,0,.07,3,3.3);
   const roof=mesh(scene,new T.CylinderGeometry(20,20,.25,64),light);roof.position.set(x,top-.13,z);
   const prompt=document.createElement('button');prompt.style.cssText='display:none;position:fixed;bottom:70px;left:50%;transform:translateX(-50%);z-index:1500;padding:12px 20px;background:#163f48;color:white;border:1px solid #c9a76a;border-radius:12px';document.body.append(prompt);
   let level=0,target=0,riding=false,last=performance.now();const state=window.landmarkLift={roof:false,top,x,z,get riding(){return riding},reset(){level=target=0;riding=false;state.roof=false;cabin.position.y=0}};
   function activate(){
    if(riding||S.paused||S.dead||S.towerFall||S.car||!S.grounded)return;
    target=target===0?1:0;riding=true;if(!target)state.roof=false;
    S.x=lx;S.z=lz;S.y=floor+(top-floor)*level;S.vy=0;
   }
   prompt.onclick=activate;
   addEventListener('keydown',e=>{if(e.code==='KeyE'&&prompt.style.display!=='none'&&!e.repeat){e.stopImmediatePropagation();activate()}},true);
   function tick(t){
    const dt=Math.min(.05,(t-last)/1000);last=t;
    if(window.frontierPlaying&&!S.paused){
     level+=Math.sign(target-level)*Math.min(Math.abs(target-level),dt/9);
     cabin.position.y=(top-floor)*level;
     if(riding&&target===1&&level>=.9999)state.roof=true;
     if(riding){S.x=lx;S.z=lz;S.y=floor+(top-floor)*level;S.vy=0;S.grounded=true}
     if(level===target)riding=false;
    }
    const near=window.frontierPlaying&&!S.dead&&!S.towerFall&&!S.car&&S.grounded&&!riding&&Math.abs(S.y-(state.roof?top:floor))<2&&Math.hypot(S.x-lx,S.z-lz)<4.5;
    prompt.style.display=near?'block':'none';
    if(near)prompt.textContent=target?'المصعد · النزول':'المصعد · إلى السطح';
    requestAnimationFrame(tick);
   }
   requestAnimationFrame(tick);
  }
 };
})();
