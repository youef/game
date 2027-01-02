/* QAFAR visual hand articulation. Shared immutable morph buffers, per actor weights.
   No skeletal changes: original 21 joint ordering, facial expression morphs,
   wrist fit, physics and held object logic are unchanged. */
(function(g){
"use strict";
const DIGITS=['thumb','index','middle','ring','little'];
const CLAMP=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=CLAMP(x);return x*x*(3-2*x)};
const cache=new WeakMap(), states=new WeakMap();
// Measured centers on the rest geometry, expressed in mirrored hand coordinates.
// Four fingers curl inward around their knuckles; thumb closes across the palm.
const F=[
 {root:[.254,.782,.088],tip:[.210,.734,.114],base:.782,angle:1.03,thumb:true},
 {root:[.267,.739,.081],tip:[.229,.675,.092],base:.739,angle:1.49},
 {root:[.266,.735,.049],tip:[.223,.662,.049],base:.735,angle:1.65},
 {root:[.270,.739,.016],tip:[.23,.674,.014],base:.739,angle:1.68},
 {root:[.273,.750,-.002],tip:[.249,.701,-.009],base:.750,angle:1.64}
];
function prepare(T,geometry,names={}){
 if(!geometry?.attributes?.skinIndex||!geometry.attributes.position)return null;
 if(cache.has(geometry))return cache.get(geometry);
 const p=geometry.attributes.position,ids=geometry.attributes.skinIndex,ws=geometry.attributes.skinWeight;
 const count=p.count, morph=geometry.morphAttributes.position||[], normals=geometry.morphAttributes.normal||[];
 const result={names:{...names},digits:[],base:geometry};
 // All published explorers have the same hand topology, with slight size variations.
 // Derive translation from wrist weighted hand centroid and fingertip extrema to adapt.
 const values=new Float32Array(count*3);for(let i=0;i<count;i++)values.set([p.getX(i),p.getY(i),p.getZ(i)],i*3);
 const handData=[];
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1,bone=side==='L'?5:11;
  let minY=Infinity,maxX=0,minZ=Infinity,n=0;const checks=[];
  for(let i=0;i<count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   // Bone naming in imported GLBs differs from mirrored spatial bone ordering;
   // use dominant Hand bone of either side, then actual spatial sign.
   const id=ids.getX(i);
   if(![5,11].includes(id)||ws.getX(i)<.18||sign*x<.17||y>.855)continue;
   minY=Math.min(minY,y);maxX=Math.max(maxX,Math.abs(x));minZ=Math.min(minZ,z);checks.push(i);n++;
  }
  if(n<200||minY>.72||minY<.55) return null; // procedural fallback stays intact
  handData.push({side,sign,checks,offset:[maxX-.29114,minY-.66053,minZ+.01635]});
 }
 const newPositions=[],newNormals=[];
 // Weld the exact rest mesh once; distal finger components are separate at
 // the measured cross-section below the webs. Classify each whole component
 // by its median Z, so no fingertips ever inherit a neighboring finger curl.
 const welded=new Map(),groups=[],vertexGroup=new Int32Array(count);
 for(let i=0;i<count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*100000)).join(',');let g=welded.get(key);if(g===undefined){g=groups.length;welded.set(key,g);groups.push({vs:[],adj:new Set()})}groups[g].vs.push(i);vertexGroup[i]=g}
 const idx=geometry.index.array;for(let i=0;i<idx.length;i+=3){const a=vertexGroup[idx[i]],b=vertexGroup[idx[i+1]],c=vertexGroup[idx[i+2]];groups[a].adj.add(b).add(c);groups[b].adj.add(a).add(c);groups[c].adj.add(a).add(b)}

 for(const {side,sign,checks,offset:off} of handData){
  const delta=DIGITS.map(()=>new Float32Array(count*3)),distal=new Map();
  const active=new Set(checks.filter(i=>p.getY(i)-off[1]<.721).map(i=>vertexGroup[i]));
  while(active.size){const a=active.values().next().value;active.delete(a);const todo=[a],component=[a];while(todo.length){const g=todo.pop();for(const k of groups[g].adj)if(active.delete(k)){todo.push(k);component.push(k)}}
   if(component.length<25)continue;const zs=component.map(g=>p.getZ(groups[g].vs[0])-off[2]).sort((a,b)=>a-b),z=zs[Math.floor(zs.length/2)];
   const digit=z>.064?1:z>.033?2:z>.003?3:4;for(const g of component)distal.set(g,digit);
  }

  for(const i of checks){
   const x=sign*p.getX(i)-off[0],y=p.getY(i)-off[1],z=p.getZ(i)-off[2];
   // Choose using transverse position at the measured finger's corresponding Y.
   const score=F.map((f,d)=>{
    const t=CLAMP((f.root[1]-y)/(f.root[1]-f.tip[1]));
    const c=f.root.map((v,k)=>v+(f.tip[k]-v)*t);
    const dz=(z-c[2])/(d===0?.020:.014),dx=(x-c[0])/.026;
    const penalty=y>f.base+.010?(y-f.base-.010)*100:0;
    return dz*dz+dx*dx+penalty*penalty;
   });
   // Weight across the skin web rather than introduce a discontinuity at
   // a coordinate boundary. Distal regions strongly follow their own digit.
   const best=Math.min(...score),seed=distal.get(vertexGroup[i]),thumb=z>.095&&x<.235&&y>.726&&y<.756;
   const weights=seed!==undefined?score.map((_,j)=>j===seed?1:0):thumb?score.map((_,j)=>j===0?1:0):score.map(q=>Math.exp(-(q-best)*3.2));
   const sum=weights.reduce((a,b)=>a+b,0);
   for(let j=0;j<5;j++){
    const f=F[j],share=weights[j]/sum;
    if(share<.004)continue;
    const root=new T.Vector3(...f.root),end=new T.Vector3(...f.tip),dir=end.clone().sub(root),L=dir.length();dir.normalize();
    const v=new T.Vector3(x,y,z).sub(root),along=v.dot(dir);
    if(along<0)continue;
    const section=v.clone().addScaledVector(dir,-along);
    const bend=new T.Vector3(f.thumb?-.50:-1,0,f.thumb?-.87:0);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    const length=Math.min(L*1.04,along),a=f.angle*(f.thumb?.92:1.28),theta=a*length/L;
    const curve=root.clone().addScaledVector(dir,L*Math.sin(theta)/a).addScaledVector(bend,L*(1-Math.cos(theta))/a);
    const q=new T.Quaternion().setFromUnitVectors(dir,dir.clone().multiplyScalar(Math.cos(theta)).addScaledVector(bend,Math.sin(theta)));
    const target=curve.add(section.applyQuaternion(q)).addScaledVector(dir,Math.max(0,along-length));
    const w=share*smooth(along/.018);
    const d=delta[j];d[3*i]=(target.x-x)*sign*w;d[3*i+1]=(target.y-y)*w;d[3*i+2]=(target.z-z)*w;
   }
  }
  // Weld equivalent seam vertices before Laplacian smoothing across the
  // original connected triangles. This preserves continuous knuckle/web mesh.
  for(const d of delta){
   let t=groups.map(g=>{const i=g.vs[0]*3;return [d[i],d[i+1],d[i+2]]});
   for(let n=0;n<3;n++)t=t.map((v,i)=>{if(!groups[i].adj.size||distal.has(i))return v;const a=[0,0,0];for(const j of groups[i].adj)for(let k=0;k<3;k++)a[k]+=t[j][k];return v.map((x,k)=>x*.60+.40*a[k]/groups[i].adj.size)});
   groups.forEach((g,i)=>g.vs.forEach(v=>d.set(t[i],v*3)));
  }
  for(let d=0;d<5;d++){
   const attr=new T.Float32BufferAttribute(delta[d],3);attr.name='Grip_'+side+'_'+DIGITS[d];newPositions.push(attr);
   // Preserve existing normal morph count, if authored asset has them. Compute
   // actual changed normals on a temporary geometry and store only differences.
   if(geometry.attributes.normal){
    const tmp=new T.BufferGeometry(),arr=values.slice();for(let i=0;i<arr.length;i++)arr[i]+=delta[d][i];
    tmp.setAttribute('position',new T.Float32BufferAttribute(arr,3));if(geometry.index)tmp.setIndex(geometry.index);tmp.computeVertexNormals();
    const n=tmp.attributes.normal.array,b=geometry.attributes.normal.array;
    const dn=new Float32Array(n.length);for(let i=0;i<n.length;i+=3){if(Math.abs(delta[d][i])+Math.abs(delta[d][i+1])+Math.abs(delta[d][i+2])>0){dn[i]=n[i]-b[i];dn[i+1]=n[i+1]-b[i+1];dn[i+2]=n[i+2]-b[i+2]}}
    newNormals.push(new T.Float32BufferAttribute(dn,3));tmp.dispose();
   }
  }
 }
 // Three r128 supports only a limited number of simultaneous hardware morph
 // targets. Keep original facial targets untouched and deform only hand vertices
 // on a per-actor clone using sparse CPU deltas (no added GPU attributes).
 for(let d=0;d<newPositions.length;d++){
  const arr=newPositions[d].array,norm=newNormals[d]?.array,indices=[];
  for(let i=0;i<count;i++)if(Math.abs(arr[i*3])+Math.abs(arr[i*3+1])+Math.abs(arr[i*3+2])>1e-8)indices.push(i);
  result.digits.push({indices:new Uint16Array(indices),delta:arr,normal:norm});
 }
 cache.set(geometry,result);return result;
}
function bind(part,prepared){
 if(!prepared||!part?.geometry)return false;if(states.has(part))return true;
 const old=part.geometry,geo=old.clone();part.geometry=geo;if(part.userData.ownGeometry)old.dispose();part.userData.ownGeometry=true;
 geo.attributes.position.setUsage?.(35048);geo.attributes.normal?.setUsage?.(35048);
 states.set(part,{prepared,w:new Float32Array(10),time:null});return true;
}
function apply(part,st,target){
 const pos=part.geometry.attributes.position,normal=part.geometry.attributes.normal;
 const base=st.prepared.base.attributes,src=base.position.array,bn=base.normal?.array;
 let changed=false;
 for(let d=0;d<10;d++){if(Math.abs(target[d]-st.w[d])>=.006){st.w[d]=target[d];changed=true}}
 if(changed){
  // Restore each affected vertex once then sum weighted per-finger deltas;
  // blended web vertices can legitimately have two neighboring influences.
  if(!st.affected)st.affected=Array.from(new Set(st.prepared.digits.flatMap(d=>Array.from(d.indices))));
  for(const i of st.affected){const k=i*3;pos.array[k]=src[k];pos.array[k+1]=src[k+1];pos.array[k+2]=src[k+2];if(normal){normal.array[k]=bn[k];normal.array[k+1]=bn[k+1];normal.array[k+2]=bn[k+2]}}
  for(let d=0;d<10;d++){
   const {indices,delta,normal:dn}=st.prepared.digits[d],w=st.w[d];if(w<.001)continue;
   for(const i of indices){const k=i*3;pos.array[k]+=delta[k]*w;pos.array[k+1]+=delta[k+1]*w;pos.array[k+2]+=delta[k+2]*w;
    if(dn&&normal){normal.array[k]+=dn[k]*w;normal.array[k+1]+=dn[k+1]*w;normal.array[k+2]+=dn[k+2]*w}}
  }pos.needsUpdate=true;if(normal)normal.needsUpdate=true
 }
 return true;
}
const poses={
 open:[0,0,0,0,0],relaxed:[.09,.13,.18,.23,.28],grip:[.80,.91,.98,.98,.94],drive:[.82,.87,.96,.98,.96],reach:[.1,.06,.07,.12,.19],handle:[.79,.85,.95,.96,.90],carry:[.66,.83,.9,.94,.94],point:[.36,.03,.68,.76,.87]
};
function step(part,time,mode='relaxed',hand='both',strength=1){
 if(!states.has(part))bind(part,part?.userData?.handPrepared);const st=states.get(part);if(!st)return false;
 const dt=st.time==null?.033:Math.max(0,Math.min(.12,time-st.time));if(st.time!=null&&dt<.035)return true;st.time=time;
 const alpha=1-Math.exp(-19*dt),wanted=poses[mode]||poses.relaxed,target=new Float32Array(10);
 for(let s=0;s<2;s++)for(let i=0;i<5;i++){
  const side=s===0?'L':'R',k=s*5+i,to=(hand==='both'||hand===side)?wanted[i]*CLAMP(strength):poses.relaxed[i];
  target[k]=st.w[k]+(to-st.w[k])*alpha;
 }
 return apply(part,st,target);
}
function direct(part,values,side='both'){
 if(!states.has(part))bind(part,part?.userData?.handPrepared);const st=states.get(part);if(!st)return false;const target=st.w.slice();
 for(let s=0;s<2;s++)if(side==='both'||side===(s===0?'L':'R'))for(let i=0;i<5;i++)target[s*5+i]=CLAMP(values[i]||0);
 return apply(part,st,target);
}
// Purely cosmetic two-joint wrist positioning toward a known in-game mesh anchor.
function reach(T,root,side,worldGoal,weight=1){
 if(!root||!worldGoal||weight<=0)return false;
 const arm=root.getObjectByName('Arm.'+side),fore=root.getObjectByName('Forearm.'+side),hand=root.getObjectByName('Hand.'+side);
 if(!arm||!fore||!hand||!arm.parent)return false;
 root.updateWorldMatrix(true,true);
 const V=T.Vector3,goal=arm.parent.worldToLocal(worldGoal.clone()),axis=goal.sub(arm.position);
 const u=fore.position.length(),l=hand.position.length(),raw=axis.length();
 if(raw<.02||raw>u+l+.195)return false;
 // Anchor is palm contact; reserve the actual wrist-to-palm offset.
 axis.multiplyScalar(Math.max(.015,raw-.070)/raw);const d=axis.length();
 if(d<.02||d>u+l+.12)return false;
 axis.normalize();const len=Math.min(u+l-.001,Math.max(Math.abs(u-l)+.001,d)),along=(u*u-l*l+len*len)/(2*len);
 const pole=new V(side==='L'?.7:-.7,-.72,.5);pole.addScaledVector(axis,-pole.dot(axis));if(pole.lengthSq()<.001)pole.set(1,0,0);pole.normalize();
 const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)));
 const q=arm.quaternion.clone();q.premultiply(new T.Quaternion().setFromUnitVectors(fore.position.clone().normalize().applyQuaternion(q),elbow.clone().normalize()));
 const tip=axis.clone().multiplyScalar(len).sub(elbow).normalize().applyQuaternion(q.clone().invert());
 arm.quaternion.slerp(q,weight);fore.quaternion.slerp(new T.Quaternion().setFromUnitVectors(hand.position.clone().normalize(),tip),weight);
 root.updateWorldMatrix(true,true);
 const aim=fore.worldToLocal(worldGoal.clone()).sub(hand.position).normalize();
 if(aim.lengthSq()>.1){const now=hand.quaternion.clone(),from=new V(0,1,0).applyQuaternion(now);now.premultiply(new T.Quaternion().setFromUnitVectors(from,aim));hand.quaternion.slerp(now,weight*.72)}
 return true;
}
// Exact steering mesh anchors: authored Datsun and Gulf nodes; the Corolla
// wheel is an independent glTF material primitive named stwheel. No exterior
// geometry is inferred or copied. Only the selected local vehicle is pivoted.
const wheelCache=new WeakMap();
function wheel(T,vehicle){
 const obj=vehicle?.g;if(!obj)return null;if(wheelCache.has(obj))return wheelCache.get(obj);
 let match=null,rank=99;
 obj.traverse(o=>{
  const name=o.name||'',mat=o.isMesh?(Array.isArray(o.material)?o.material: [o.material]):[];
  const r=/^Steering_new$/i.test(name)?0:/^steering[_ .-]?wheel$/i.test(name)?0:/^steering[_ .-]?wheel[_ .-]?mesh$/i.test(name)?1:mat.some(m=>/^stwheel$/i.test(m?.name||''))?2:99;
  if(r<rank){rank=r;match=o}
 });
 if(!match?.parent){wheelCache.set(obj,null);return null}
 match.updateWorldMatrix(true,true);obj.updateWorldMatrix(true,false);
 const inv=new T.Matrix4().copy(match.matrixWorld).invert(),points=[],v=new T.Vector3(),matrix=new T.Matrix4();
 match.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position||(match.isMesh&&o!==match))return;matrix.multiplyMatrices(inv,o.matrixWorld);const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(matrix);points.push(v.clone())}
 });
 if(points.length<25){wheelCache.set(obj,null);return null}
 const mean=new T.Vector3();for(const p of points)mean.add(p);mean.multiplyScalar(1/points.length);
 // Inverse covariance power iteration yields the measured normal of the
 // actual rim (including Corolla's tilted flattened primitive).
 let xx=0,xy=0,xz=0,yy=0,yz=0,zz=0;for(const p of points){const x=p.x-mean.x,y=p.y-mean.y,z=p.z-mean.z;xx+=x*x;xy+=x*y;xz+=x*z;yy+=y*y;yz+=y*z;zz+=z*z}
 const eps=Math.max(1e-12,(xx+yy+zz)*1e-8),cov=new T.Matrix3().set(xx+eps,xy,xz,xy,yy+eps,yz,xz,yz,zz+eps).invert();
 const toLocalDirection=(axis)=>{const o=match.worldToLocal(obj.localToWorld(new T.Vector3()));return match.worldToLocal(obj.localToWorld(axis)).sub(o).normalize()};
 const forward=toLocalDirection(new T.Vector3(0,0,1)),right=toLocalDirection(new T.Vector3(1,0,0)),upWorld=toLocalDirection(new T.Vector3(0,1,0));
 const axis=forward.clone();for(let i=0;i<12;i++)axis.applyMatrix3(cov).normalize();if(axis.dot(forward)<0)axis.negate();
 right.addScaledVector(axis,-right.dot(axis)).normalize();if(right.lengthSq()<.85){wheelCache.set(obj,null);return null}
 const up=new T.Vector3().crossVectors(axis,right).normalize();if(up.dot(upWorld)<0)up.negate();
 const ext=[right,up,axis].map(b=>{let lo=Infinity,hi=-Infinity;for(const p of points){const x=p.dot(b);lo=Math.min(lo,x);hi=Math.max(hi,x)}return [lo,hi]});
 const center=new T.Vector3();[right,up,axis].forEach((b,i)=>center.addScaledVector(b,(ext[i][0]+ext[i][1])/2));
 const rx=(ext[0][1]-ext[0][0])/2,ry=(ext[1][1]-ext[1][0])/2,depth=(ext[2][1]-ext[2][0])/2;
 const scale=match.getWorldScale(new T.Vector3()),worldDiameter=2*Math.max(rx,ry)*Math.max(scale.x,scale.y,scale.z);
 if(!Number.isFinite(worldDiameter)||worldDiameter<.15||worldDiameter>.9||Math.max(rx,ry)/Math.min(rx,ry)>1.9){wheelCache.set(obj,null);return null}
 // Centerline grip points are derived from the actual outer vertices, not
 // the car/body bounds. Slight inset keeps the palm on the leather rim.
 const contacts={};for(const side of ['L','R']){
  const a=side==='L'?Math.PI*.14:Math.PI*.86,c=Math.cos(a),sn=Math.sin(a);
  const candidates=[],rimDepth=[];for(const p of points){const d=p.clone().sub(center),x=d.dot(right)/rx,y=d.dot(up)/ry,dist=Math.hypot(x,y);if(dist>.65&&(x*c+y*sn)/dist>.94){candidates.push(dist);if(dist>.82)rimDepth.push(d.dot(axis))}}
  candidates.sort((a,b)=>a-b);const radial=candidates.length?Math.min(1.05,candidates[Math.floor(candidates.length*.72)])*.92:.92;
  rimDepth.sort((a,b)=>a-b);const frontSurface=rimDepth.length?rimDepth[Math.floor(rimDepth.length*.08)]:-depth;
  // Place the palm CENTER just in front of the leather surface, not inside
  // the rim. Curled phalanges wrap the circumference beyond the palm.
  const unit=Math.max(.000001,match.localToWorld(axis.clone()).distanceTo(match.localToWorld(new T.Vector3())));
  contacts[side]=right.clone().multiplyScalar(rx*c*radial).addScaledVector(up,ry*sn*radial).addScaledVector(axis,frontSurface-(.013+Math.min(.024,Math.max(.010,(worldDiameter-.28)*.075)))/unit);
 }
 // Introduce a centered pivot without changing a vertex, UV, material, or
 // the authored world transform at neutral. Parent scale is retained.
 const parent=match.parent,pivot=new T.Group();pivot.name='QAFAR actual steering rim pivot';
 pivot.position.copy(center.clone().multiply(match.scale).applyQuaternion(match.quaternion).add(match.position));pivot.quaternion.copy(match.quaternion);pivot.scale.copy(match.scale);parent.add(pivot);
 parent.remove(match);pivot.add(match);match.position.copy(center).negate();match.quaternion.identity();match.scale.setScalar(1);pivot.updateWorldMatrix(true,true);
 const data={object:pivot,mesh:match,center:new T.Vector3(),axis,right,up,contacts,rx,ry,depth,rest:pivot.quaternion.clone(),source:match.name};
 wheelCache.set(obj,data);return data;
}
// Fingers extend toward the hub and curl toward the vehicle front, so the
// thumb/fingers wrap the rim rather than float below the horn pad.
function reachGrip(T,root,side,worldGoal,fingerDir,bendDir){
 const arm=root?.getObjectByName('Arm.'+side),fore=root?.getObjectByName('Forearm.'+side),hand=root?.getObjectByName('Hand.'+side);
 if(!arm||!fore||!hand||!arm.parent)return false;
 root.updateWorldMatrix(true,true);const V=T.Vector3,Q=T.Quaternion;
 const y=fingerDir.clone().normalize(),x=bendDir.clone().multiplyScalar(side==='L'?1:-1);x.addScaledVector(y,-x.dot(y)).normalize();if(x.lengthSq()<.8)return false;
 const z=new V().crossVectors(x,y).normalize();x.crossVectors(y,z).normalize();
 const palmOrientation=new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 const scale=hand.getWorldScale(new V()),wristWorld=worldGoal.clone().addScaledVector(y,-.070*scale.y);
 const goal=arm.parent.worldToLocal(wristWorld),vector=goal.sub(arm.position),u=fore.position.length(),l=hand.position.length(),raw=vector.length();
 if(raw<.02||raw>u+l+.085)return false;
 const d=Math.min(u+l-.0005,Math.max(Math.abs(u-l)+.0005,raw));vector.normalize();
 const along=(u*u-l*l+d*d)/(2*d),pole=new V(side==='L'?.64:-.64,-.92,.24);pole.addScaledVector(vector,-pole.dot(vector)).normalize();
 const elbow=vector.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,u*u-along*along)));
 const q=arm.quaternion.clone();q.premultiply(new Q().setFromUnitVectors(fore.position.clone().normalize().applyQuaternion(q),elbow.clone().normalize()));
 const target=vector.clone().multiplyScalar(d).sub(elbow).normalize().applyQuaternion(q.clone().invert());
 arm.quaternion.copy(q);fore.quaternion.setFromUnitVectors(hand.position.clone().normalize(),target);
 root.updateWorldMatrix(true,true);
 hand.quaternion.copy(fore.getWorldQuaternion(new Q()).invert().multiply(palmOrientation));hand.updateWorldMatrix(true,false);
 return true
}
function wheelContact(T,vehicle,root,steer=0){
 const data=wheel(T,vehicle);if(!data)return false;
 const {object,axis,rest,contacts}=data;
 object.quaternion.copy(rest).multiply(new T.Quaternion().setFromAxisAngle(axis,Math.max(-1,Math.min(1,steer))*.76));
 object.updateWorldMatrix(true,true);
 const center=object.localToWorld(new T.Vector3()),forward=object.localToWorld(axis.clone()).sub(center).normalize();
 const result={};for(const side of ['L','R']){
  const q=contacts[side],worldGoal=object.localToWorld(q.clone()),radial=center.clone().sub(worldGoal);radial.addScaledVector(forward,-radial.dot(forward)).normalize();
  const up=object.localToWorld(data.up.clone()).sub(center).normalize();const tangent=up.addScaledVector(radial,-up.dot(radial)).normalize();
  // Fingers angle upward along the rim; avoid a perpendicular, kinked wrist.
  const dir=radial.multiplyScalar(.78).addScaledVector(tangent,.38).addScaledVector(forward,.31).normalize();
  result[side]=reachGrip(T,root,side,worldGoal,dir,forward);
 }
 data.grasp=result;return !!(result.L&&result.R)
}
function resetWheel(vehicle){const d=wheelCache.get(vehicle?.g);if(d)d.object.quaternion.copy(d.rest)}
g.HeroHandMotion={prepare,bind,step,direct,reach,wheel,wheelContact,resetWheel,poses,DIGITS};
})(typeof window!=='undefined'?window:globalThis);
