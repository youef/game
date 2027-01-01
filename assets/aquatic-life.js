/* Original decorative fish schools. Spatial streaming and LOD affect visuals only. */
(function(root){
 'use strict';
 const CELL=64,COLORS=[0x96c3c7,0x9dbbcb,0xcbb598,0x78a5b8,0xa7d4c0];
 const PROFILES={
  mobile:{low:[27,60,20,30,36],auto:[43,100,36,55,48],high:[55,135,54,78,60],ultra:[75,170,80,105,70]},
  desktop:{low:[35,80,32,45,50],auto:[72,180,80,120,75],high:[88,210,110,145,85],ultra:[110,250,150,180,105]}
 };
 const MAX_NEAR=150,MAX_FAR=180;
 const valid=f=>f&&[f.x,f.y,f.z,f.phase,f.scale].every(Number.isFinite)&&f.scale>0;
 const cellKey=(x,z)=>Math.floor(x/CELL)+':'+Math.floor(z/CELL);
 function index(points){
  const bins=new Map();let n=0;
  for(const f of points){if(!valid(f))continue;const item={...f,id:n++},key=cellKey(f.x,f.z);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(item)}
  return {bins,total:n};
 }
 function query(grid,camera,profile){
  const [nearRange,farRange,nearLimit,farLimit,vertical]=profile,near=[],far=[];
  if(!camera||![camera.x,camera.y,camera.z].every(Number.isFinite))return {near,far,scanned:0};
  const minX=Math.floor((camera.x-farRange)/CELL),maxX=Math.floor((camera.x+farRange)/CELL),minZ=Math.floor((camera.z-farRange)/CELL),maxZ=Math.floor((camera.z+farRange)/CELL);
  let scanned=0;const found=[];
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
   for(const f of grid.bins.get(x+':'+z)||[]){
    scanned++;const dy=camera.y-f.y;if(dy>vertical||dy< -vertical)continue;
    const d=Math.hypot(camera.x-f.x,camera.z-f.z);if(d<farRange)found.push({f,d});
   }
  }
  found.sort((a,b)=>a.d-b.d||a.f.id-b.f.id);
  for(const item of found){if(item.d<nearRange&&near.length<nearLimit)near.push(item.f);else if(far.length<farLimit)far.push(item.f)}
  return {near,far,scanned};
 }
 function fishShape(T,detail){
  const rings=detail?[[-.52,.02,.04],[-.38,.075,.10],[-.20,.13,.19],[.035,.15,.22],[.28,.12,.17],[.43,.065,.09],[.52,.012,.024]]:[[-.50,.025,.04],[-.25,.115,.17],[.03,.14,.20],[.36,.09,.12],[.51,.012,.024]];
  const sides=detail?14:7,p=[],colors=[],idx=[];
  function color(y,z){const belly=y<0?.98:.69+.26*(1-y);const head=z>.24?1.04:1;return [Math.min(1,belly*head),Math.min(1,belly*1.06),Math.min(1,belly*1.12)]}
  for(let i=0;i<rings.length;i++)for(let j=0;j<sides;j++){
   const a=j*2*Math.PI/sides,[z,rx,ry]=rings[i],x=Math.cos(a)*rx,y=Math.sin(a)*ry;p.push(x,y,z);colors.push(...color(Math.sin(a),z));
   if(i<rings.length-1){const a0=i*sides+j,b=i*sides+(j+1)%sides,c=a0+sides,d=b+sides;idx.push(a0,b,c,b,d,c)}
  }
  function triangle(a,b,c,tint){const start=p.length/3;p.push(...a,...b,...c);colors.push(...tint,...tint,...tint);idx.push(start,start+1,start+2)}
  if(detail){
   // Thin dorsal, ventral and paired side fins; dark eye accents on both faces.
   triangle([0,.14,-.20],[0,.37,-.03],[0,.18,.18],[.68,.8,.83]);
   triangle([0,-.12,-.27],[0,-.28,-.16],[0,-.18,.01],[.76,.86,.82]);
   for(const side of [-1,1]){
    triangle([side*.09,-.06,.13],[side*.34,-.24,-.08],[side*.10,-.10,-.16],[.71,.85,.85]);
    const x=side*.124;triangle([x,.058,.33],[x,.02,.28],[x,.075,.27],[.11,.14,.15]);triangle([x,.058,.33],[x,.075,.27],[x,.102,.32],[.11,.14,.15]);
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function tailShape(T,detail){
  const p=[0,0,0,0,.25,-.38,0,.045,-.26,0,-.25,-.38,0,-.035,-.27],idx=[0,1,2,0,4,3,0,2,4];
  if(detail){p.push(.018,.13,-.25,-.018,-.13,-.25);idx.push(0,5,1,0,3,6)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function create({T,scene,points,mobile=false}){
  const grid=index(points),profiles=mobile?PROFILES.mobile:PROFILES.desktop;
  let mode='auto',profile=profiles.auto,group=null,nearMeshes=null,farMeshes=null,selection={near:[],far:[],scanned:0},lastSelect=-Infinity,lastNear=-Infinity,lastFar=-Infinity,lastX=Infinity,lastY=Infinity,lastZ=Infinity,emptySince=null,updates=0,releases=0;
  const dummy=new T.Object3D(),color=new T.Color();
  function allocate(){
   if(group)return;
   group=new T.Group();group.name='Distance-streamed aquatic life';group.visible=false;scene.add(group);
   function batch(detail,max){
    const body=new T.InstancedMesh(fishShape(T,detail),new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.42,metalness:.12,side:detail?T.DoubleSide:T.FrontSide}),max);
    const tail=new T.InstancedMesh(tailShape(T,detail),new T.MeshStandardMaterial({color:0xffffff,roughness:.56,metalness:.05,side:T.DoubleSide}),max);
    for(const m of [body,tail]){m.name=(detail?'Near':'Far')+' aquatic '+(m===body?'body':'tail');m.setColorAt(0,color);m.count=0;m.visible=false;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m)}
    return {body,tail}
   }
   nearMeshes=batch(true,MAX_NEAR);farMeshes=batch(false,MAX_FAR);
  }
  function release(){
   if(!group)return;
   for(const batch of [nearMeshes,farMeshes])for(const m of [batch.body,batch.tail]){m.geometry.dispose();m.material.dispose();m.dispose?.()}
   scene.remove(group);group=nearMeshes=farMeshes=null;releases++;
  }
  function setQuality(q){if(!profiles[q]||mode===q)return;mode=q;profile=profiles[q];lastSelect=-Infinity}
  function resetSelection(){lastSelect=-Infinity;lastX=lastY=lastZ=Infinity}
  function hide(t){
   if(group)group.visible=false;selection={near:[],far:[],scanned:0};resetSelection();
   if(emptySince===null)emptySince=t;
   if(group&&t-emptySince>=15)release();
  }
  function updateBatch(batch,list,t,camera,far,forceColors){
   const max=profile[1];
   for(let i=0;i<list.length;i++){
    const f=list[i],a=t*.36+f.phase,x=f.x+Math.sin(a)*1.1,z=f.z+Math.cos(a)*.7,y=f.y+Math.sin(a*2)*.06;
    const th=Math.atan2(Math.cos(a)*1.1,-Math.sin(a)*.7),distance=Math.hypot(camera.x-f.x,camera.z-f.z);
    // Fade only at the outer visibility radius: near/far model changes keep size.
    const opacityScale=Math.max(.06,Math.min(1,(max-distance)/Math.max(6,max*.12))),sc=f.scale*opacityScale;
    dummy.position.set(x,y,z);dummy.rotation.set(Math.sin(a*2)*.025,th,Math.sin(a*3)*.04,'YXZ');dummy.scale.setScalar(sc);dummy.updateMatrix();batch.body.setMatrixAt(i,dummy.matrix);
    dummy.position.set(x-Math.sin(th)*.48*sc,y,z-Math.cos(th)*.48*sc);
    dummy.rotation.set(0,th+Math.sin(t*7+f.phase)*.31,0,'YXZ');dummy.updateMatrix();batch.tail.setMatrixAt(i,dummy.matrix);
    if(forceColors){color.setHex(COLORS[f.id%COLORS.length]);batch.body.setColorAt(i,color);color.multiplyScalar(.76);batch.tail.setColorAt(i,color)}
   }
   for(const m of [batch.body,batch.tail]){
    m.count=list.length;m.visible=list.length>0;
    if(list.length){m.instanceMatrix.updateRange.offset=0;m.instanceMatrix.updateRange.count=list.length*16;m.instanceMatrix.needsUpdate=true;if(forceColors&&m.instanceColor){m.instanceColor.updateRange.offset=0;m.instanceColor.updateRange.count=list.length*3;m.instanceColor.needsUpdate=true}}
   }
   updates+=list.length*2;
  }
  function step(t,camera,{overview=false,hidden=false}={}){
   if(!Number.isFinite(t)||!camera||![camera.x,camera.y,camera.z].every(Number.isFinite))return;
   if(overview||hidden){hide(t);return}
   const changed=t<lastSelect||t-lastSelect>.24||Math.hypot(camera.x-lastX,camera.y-lastY,camera.z-lastZ)>7;
   if(changed){selection=query(grid,camera,profile);lastSelect=t;lastX=camera.x;lastY=camera.y;lastZ=camera.z}
   if(!selection.near.length&&!selection.far.length){
    if(group)group.visible=false;if(emptySince===null)emptySince=t;
    if(group&&t-emptySince>=15)release();return;
   }
   emptySince=null;allocate();group.visible=true;
   if(changed||t<lastNear||t-lastNear>=.030){updateBatch(nearMeshes,selection.near,t,camera,false,changed);lastNear=t}
   if(changed||t<lastFar||t-lastFar>=.09){updateBatch(farMeshes,selection.far,t,camera,true,changed);lastFar=t}
  }
  return {step,setQuality,dispose:release,stats:()=>({total:grid.total,mode,near:selection.near.length,far:selection.far.length,scanned:selection.scanned,allocated:!!group,updates,releases}),get group(){return group}};
 }
 root.FrontierAquaticLife={create,index,query,profiles:PROFILES,fishShape};
})(typeof window!=='undefined'?window:globalThis);
