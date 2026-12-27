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
 window.installGatheringLandmark=function({THREE:T,scene,loadGLBFile,site,roads,hAt,surfaceAt,isW,roadInfo,roadFinish,OB,tp,POI,S,nightLighting,clearInput,canLift}){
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
   const a=angle+.28,u=Math.cos(a),v=Math.sin(a),yaw=Math.PI/2-a;
   const lx=x+u*17.5,lz=z+v*17.5,floor=y+.59,top=y+39*2.1+.2,rise=top-floor;
   const tower=new T.Group();tower.position.set(x,top,z);tower.rotation.y=yaw;scene.add(tower);
   const shaft=new T.Group();shaft.position.set(0,-rise,17.5);tower.add(shaft);
   const emerald=mat(0x075549,{emissive:0x00352a}),glow=new T.MeshBasicMaterial({color:0xa7ffe2});
   const glass=mat(0x8ac5cd,{transparent:true,opacity:.24,depthWrite:false,roughness:.14});
   function part(parent,m,px,py,pz,w,h,d){
    const o=mesh(parent,cube,m);o.position.set(px,py,pz);o.scale.set(w,h,d);return o
   }
   function ring(r,h,width,m){
    const o=mesh(tower,new T.TorusGeometry(r,width,6,96),m);o.rotation.x=Math.PI/2;o.position.y=h;
   }
   // Keep a real opening through the deck for the panoramic cabin.
   const plan=new T.Shape();plan.absarc(0,0,20,0,TAU,false);
   const hole=new T.Path();hole.moveTo(-1.76,-19.26);hole.lineTo(-1.76,-15.74);
   hole.lineTo(1.76,-15.74);hole.lineTo(1.76,-19.26);hole.closePath();plan.holes.push(hole);
   const slab=new T.ExtrudeGeometry(plan,{depth:.32,bevelEnabled:false,curveSegments:48});
   mesh(tower,slab.rotateX(-Math.PI/2),light).position.y=-.32;
   ring(19.88,-.27,.17,bronze);ring(19.94,-.09,.065,glow);
   ring(14.97,.012,.04,emerald);ring(13.6,.01,.055,bronze);
   ring(14.98,-1.55,.12,glow);ring(14.58,-9.6,.14,glow);
   // Diamond facade accented by eight narrow curved light strips.
   const path=[];
   for(let j=0;j<=24;j++){
    const t=j/24;path.push(new T.Vector3(2.1*(3.05+2.9*Math.pow(Math.abs(2*t-1),1.7))+.16,(1.3+32*t)*2.1+y-top,0));
   }
   const fins=new T.InstancedMesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),32,.052,4,false),glow,8);
   for(let i=0;i<8;i++)fins.setMatrixAt(i,new T.Matrix4().makeRotationY(i*TAU/8+.15));
   tower.add(fins);
   // Guide the player between the staggered plaza planters and the lift.
   const route=new T.InstancedMesh(cube,glow,44),marker=new T.Object3D();
   const middle=angle+.14,spacing=TAU/6,delta=middle-Math.round(middle/spacing)*spacing;
   const bend=Math.sign(delta||1)*Math.max(0,.155-Math.abs(delta));
   for(let i=0;i<22;i++){
    const q=i/21,r=51-30*q,bearing=angle+.28*ease(q)+bend*Math.sin(q*Math.PI)**2;
    for(let j=0;j<2;j++){
     const b=bearing+(j?1:-1)*.85/r;
     marker.position.set(x+r*Math.cos(b),y+.612,z+r*Math.sin(b));
     marker.rotation.y=Math.PI/2-b;marker.scale.set(.11,.025,.77);marker.updateMatrix();
     route.setMatrixAt(2*i+j,marker.matrix);
    }
   }
   scene.add(route);
   // The dial uses world axes, independent of the entry road orientation.
   const dial=document.createElement('canvas');dial.width=dial.height=1024;
   const ctx=dial.getContext('2d');ctx.translate(512,512);
   ctx.textAlign='center';ctx.direction='rtl';ctx.font='bold 46px system-ui';
   for(let j=0;j<32;j++){
    ctx.save();ctx.rotate(j*TAU/32);
    ctx.fillStyle=j===0?'#b38332':'#075549';
    ctx.fillRect(-3,-501,6,j%4?19:46);
    if(j%8===0){
     ctx.fillText(['شمال','شرق','جنوب','غرب'][j/8],0,-396);
     ctx.beginPath();ctx.moveTo(0,-365);ctx.lineTo(-19,-186);ctx.lineTo(0,-210);ctx.lineTo(19,-186);ctx.closePath();ctx.fill();
    }
    ctx.restore();
   }
   const dialMap=new T.CanvasTexture(dial);dialMap.encoding=T.sRGBEncoding;dialMap.anisotropy=4;
   const compass=mesh(scene,new T.PlaneGeometry(25,25).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:dialMap,transparent:true,depthWrite:false}));
   compass.position.set(x,top+.022,z);
   function column(r,h,mid,m){mesh(tower,new T.CylinderGeometry(r,r,h,32),m).position.y=mid}
   column(1.58,.38,.19,emerald);column(1.27,.16,.46,bronze);column(.31,17,8.5,bronze);
   ring(1.51,.39,.05,glow);mesh(tower,new T.SphereGeometry(.44,16,12),bronze).position.y=17;
   // Separate UVs keep the inscription readable from both directions.
   const cloth=new T.PlaneGeometry(12,8,24,8).translate(6,0,0),back=cloth.clone();
   const pos=cloth.attributes.position,uv=back.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i));
   back.setAttribute('position',pos);
   const flagMap=new T.TextureLoader().load('./assets/saudi-flag.svg');flagMap.encoding=T.sRGBEncoding;
   flagMap.anisotropy=4;
   for(const [geo,side] of [[cloth,T.FrontSide],[back,T.BackSide]]){
    const flag=mesh(tower,geo,new T.MeshBasicMaterial({map:flagMap,side,toneMapped:false}));
    flag.position.set(.27,12.3,0);flag.receiveShadow=false;
   }
   let lastWave=-1;
   function wave(t){
    if(t-lastWave<(window.frontierMobile?1/24:1/40))return;
    lastWave=t;
    for(let i=0;i<pos.count;i++){
     const q=pos.getX(i)/12;
     pos.setZ(i,q*(.83*Math.sin(8*q-2.9*t+pos.getY(i)*.14)+.23*Math.sin(15*q-4.2*t)));
    }
    pos.needsUpdate=true;
   }
   for(const side of [-1,1]){
    for(const k of [-1,1])part(shaft,bronze,side*1.77,(rise+3.3)/2,k*1.77,.13,rise+3.3,.13);
    part(shaft,glow,side*1.79,(rise+3.3)/2,1.85,.06,rise+3.3,.04);
   }
   const cabin=new T.Group();shaft.add(cabin);
   part(cabin,dark,0,-.09,0,3.44,.18,3.44);part(cabin,emerald,0,3.1,0,3.44,.18,3.44);
   part(cabin,glow,0,2.99,0,2.65,.045,2.65);
   const board=document.createElement('canvas');board.width=512;board.height=64;
   const ink=board.getContext('2d');
   ink.fillStyle='#093a35';ink.fillRect(0,0,512,64);
   ink.fillStyle='#edfff6';ink.direction='rtl';ink.textAlign='center';ink.font='bold 37px system-ui';
   ink.fillText('مصعد برج اللؤلؤة',256,45,480);
   const signMap=new T.CanvasTexture(board);signMap.encoding=T.sRGBEncoding;
   const signMat=new T.MeshBasicMaterial({map:signMap,toneMapped:false});
   const doors=[];
   for(const k of [-1,1]){
    part(cabin,glass,k*1.65,1.5,0,.06,3,3.3);
    part(cabin,bronze,k*1.54,1,0,.055,.06,3.1);
    part(cabin,glow,0,.065,k*1.68,3.32,.055,.04);
    const portal=k===1?0:rise;
    part(shaft,emerald,0,portal+3.17,k*1.81,3.68,.48,.18);
    const sign=mesh(shaft,new T.PlaneGeometry(3.4,.425),signMat);
    sign.position.set(0,portal+3.19,k*1.91);if(k<0)sign.rotation.y=Math.PI;
    part(shaft,glow,0,portal+2.98,k*1.92,3.42,.04,.04);
    for(const side of [-1,1]){
     const door=new T.Group();cabin.add(door);doors.push({door,side,k});
     door.position.set(side*.81,1.53,k*1.62);
     part(door,glass,0,0,0,1.62,2.95,.05);
     part(door,bronze,-side*.775,0,0,.065,2.95,.08);
     part(door,emerald,0,-.48,0,1.62,.095,.07);
    }
   }
   function openDoors(end,amount){
    for(const {door,side,k} of doors){
     const slide=k===(end?-1:1)?amount:0;
     door.scale.x=1-.86*slide;door.position.x=side*(1.62-.81*door.scale.x);
    }
   }
   const prompt=document.createElement('button'),status=document.createElement('div');
   const css='position:fixed;left:50%;transform:translateX(-50%);z-index:1500;direction:rtl;white-space:nowrap;background:rgba(5,39,43,.94);color:white;border:1px solid #c5ab73;border-radius:14px;font:600 13px system-ui;padding:11px 17px;';
   prompt.style.cssText=css+'display:none;bottom:calc(76px + env(safe-area-inset-bottom,0px));touch-action:manipulation';
   status.style.cssText=css+'display:none;bottom:calc(25px + env(safe-area-inset-bottom,0px));pointer-events:none;text-align:center';
   const caption=document.createElement('div'),bar=document.createElement('div');
   bar.style.cssText='height:3px;background:#70f6cc;margin-top:7px;transform-origin:right;border-radius:3px';
   status.append(caption,bar);document.body.append(prompt,status);
   function ease(t){t=clamp(t,0,1);return t*t*(3-2*t)};
   const travel=8,close=.75,open=.75,exit=.8,arrival=close+travel;
   let riding=false,elapsed=0,from=0,ready=false;
   const state=window.landmarkLift={roof:false,top,x,z,step,resolveDeck,get riding(){return riding},
    reset(){
     riding=ready=state.roof=false;elapsed=from=0;cabin.position.y=0;openDoors(0,1);
     prompt.style.display=status.style.display='none';
    }
   };
   state.reset();
   function resolveDeck(p,r){
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
    if(d<1.58+r){const k=(1.58+r)/(d||1);p.x=x+(d?dx*k:1.58+r);p.z=z+dz*k;return}
    let along=dx*u+dz*v-17.5,across=dx*v-dz*u;
    const limit=1.75+r;
    if(Math.abs(along)<limit&&Math.abs(across)<limit){
     if(Math.abs(along)>Math.abs(across))along=along>0?limit:-limit;
     else across=across>0?limit:-limit;
     p.x=lx+along*u+across*v;p.z=lz+along*v-across*u;
    }
   }
   function available(){
    return window.frontierPlaying&&!S.paused&&!S.dead&&!S.over&&!S.towerFall&&!S.car&&S.grounded&&!riding&&canLift()&&
     Math.abs(S.y-(state.roof?top:floor))<2&&Math.hypot(S.x-lx,S.z-lz)<4.9;
   }
   function activate(){
    if(!available())return;
    clearInput();from=state.roof?1:0;elapsed=0;riding=true;ready=false;
    prompt.style.display='none';S.vy=0;S.run=false;
    S.x=lx;S.z=lz;S.y=floor+rise*from;
    S.face=S.fa=yaw+(from?0:Math.PI);S.yaw=yaw+(from?Math.PI:0);S.pitch=.08;
   }
   prompt.onclick=activate;
   addEventListener('keydown',e=>{
    if(e.code==='KeyE'&&!e.repeat&&available()){e.stopImmediatePropagation();activate()}
   },true);
   function step(dt,t){
    const playing=window.frontierPlaying&&!S.paused;
    if(playing&&Math.hypot(S.x-x,S.z-z)<650)wave(t);
    if(riding&&S.dead)state.reset();
    if(riding&&playing){
     elapsed+=dt;
     const progress=ease((elapsed-close)/travel),level=from?1-progress:progress;
     const out=ease((elapsed-arrival-open)/exit),offset=(from?1:-1)*2.85*out;
     cabin.position.y=rise*level;
     S.x=lx+u*offset;S.z=lz+v*offset;S.y=floor+rise*level;S.vy=0;S.grounded=true;
     if(elapsed<arrival)openDoors(from,1-ease(elapsed/close));
     else{state.roof=!from;openDoors(1-from,ease((elapsed-arrival)/open))}
     const phase=elapsed<close?'إغلاق الأبواب':elapsed>=arrival?(from?'وصلت إلى الساحة':'وصلت إلى منصة الإطلالة'):(from?'↓  نزول':'↑  صعود');
     const label=phase+'  ·  '+Math.round(rise*level)+' م';
     if(caption.textContent!==label)caption.textContent=label;
     bar.style.transform='scaleX('+progress+')';
     if(elapsed>=arrival+open+exit){
      clearInput();riding=false;S.yaw=yaw+(from?Math.PI:0)+.83;S.pitch=.2;
     }
    }
    status.style.display=riding&&playing?'block':'none';
    const near=available();
    if(ready!==near){
     ready=near;prompt.style.display=near?'block':'none';
     if(near)prompt.textContent=(state.roof?'↓  المصعد · الساحة':'↑  المصعد · منصة الإطلالة')+(window.frontierMobile?'':'  [E]');
    }
   }
  }
 };
})();
