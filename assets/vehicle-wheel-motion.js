/* Cosmetic wheel rigs for original in-game models. Prepare the rigid visual prototype exactly once;
 * no changes to collisions, driving physics, network data or other vehicle mechanics. */
(function(global){
'use strict';
const P='FrontierWheelPivot ',SPIN='FrontierWheelRoll ',cache=new WeakMap(),TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const sym=(x,y,f,b,r,half=.19)=>[[x,y,f,r,half],[-x,y,f,r,half],[x,y,b,r,half],[-x,y,b,r,half]];
const MODELS={
 gmc:{slots:sym(1.006,.469,2.062,-1.636,.469,.21),exact:/^wheel(?:_\d+)?_/i},
 nissan:{slots:sym(.834,.373,1.722,-1.334,.373,.19),exact:/^(FL|FR|RL|RR)_2_/i},
 hilux:{slots:sym(.633,.371,1.784,-1.385,.371,.18),exact:/^Cylinder(?:05|06|02|07)_/i},
 corolla:{slots:[[.749,.334,1.346,.334,.19],[-.755,.334,1.346,.334,.19],[.749,.334,-1.332,.334,.19],[-.755,.334,-1.332,.334,.19]],materials:/^(material|silver|chrome)$/i},
 blazer:{slots:sym(.903,.421,1.514,-1.262,.421,.20),materials:/^(tire|material)$/i},
 corvette:{slots:[[.829,.321,1.3,.321,.19],[-.829,.321,1.3,.321,.19],[.826,.338,-1.459,.338,.19],[-.826,.338,-1.459,.338,.19]],materials:/^(Tire_Treads|Tire_Sidewall|material|Brake_Disc)$/i},
 porsche:{slots:[[.656,.292,1.091,.292,.19],[-.656,.292,1.09,.292,.19],[.660,.293,-1.041,.302,.25],[-.652,.292,-1.105,.302,.25]],materials:/^(rubber|silver)$/i},
 caprice:{slots:sym(.684,.300,1.490,-1.124,.300,.14),materials:/^(material|material__7207|black__spec|chrome|gold)$/i},
 kodiak:{slots:[[.976,.486,3.309,.486,.20],[-.976,.486,3.309,.486,.20],[.982,.504,-1.339,.486,.35],[-.982,.504,-1.339,.486,.35]],materials:/^(ford_clt9000_wheel_mat|GMC9500_wheels_mat)$/i}
};
function indices(geo){return geo.index?geo.index.array:Array.from({length:geo.attributes.position.count},(_,i)=>i)}
function compact(T,geo,ind,transform,center){
 const g=new T.BufferGeometry(),map=new Map(),verts=[],out=[];
 for(const i of ind){let n=map.get(i);if(n===undefined){n=verts.length;map.set(i,n);verts.push(i)}out.push(n)}
 for(const [name,a] of Object.entries(geo.attributes)){
  if(a.isInterleavedBufferAttribute)return null;
  const ar=new a.array.constructor(verts.length*a.itemSize);
  for(let i=0;i<verts.length;i++){const o=verts[i]*a.itemSize;for(let j=0;j<a.itemSize;j++)ar[i*a.itemSize+j]=a.array[o+j]}
  g.setAttribute(name,new T.BufferAttribute(ar,a.itemSize,a.normalized));
 }
 if(transform.determinant()<0)for(let i=0;i<out.length;i+=3){const b=out[i+1];out[i+1]=out[i+2];out[i+2]=b}
 g.setIndex(out);g.applyMatrix4(transform);g.translate(-center[0],-center[1],-center[2]);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function remaining(T,geo,ind){
 const g=new T.BufferGeometry();for(const [k,a] of Object.entries(geo.attributes))g.setAttribute(k,a);
 g.setIndex(ind);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function getParts(T,geo,m,ind){
 const p=geo.attributes.position,parents=new Int32Array(p.count),points=new Float64Array(p.count*3),seen=new Map(),v=new T.Vector3();
 for(let i=0;i<p.count;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(m);points[i*3]=v.x;points[i*3+1]=v.y;points[i*3+2]=v.z;
  // Merge duplicated UV seam vertices for connectivity only. Geometry/UV data are never welded.
  const k=Math.round(v.x*10000)+','+Math.round(v.y*10000)+','+Math.round(v.z*10000);
  const j=seen.get(k);parents[i]=j===undefined?i:j;if(j===undefined)seen.set(k,i)
 }
 function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}return i}
 function merge(a,b){a=root(a);b=root(b);if(a!==b)parents[b]=a}
 for(let i=0;i<ind.length;i+=3){merge(ind[i],ind[i+1]);merge(ind[i],ind[i+2])}
 const parts=new Map();
 for(let i=0;i<ind.length;i+=3){const a=root(ind[i]);let q=parts.get(a);if(!q){q={ind:[],bounds:new T.Box3()};parts.set(a,q)}
  for(let j=0;j<3;j++){const k=ind[i+j],n=k*3;q.ind.push(k);q.bounds.expandByPoint(v.set(points[n],points[n+1],points[n+2]))}
 }
 return parts.values()
}
function assign(T,b,slots,exact){
 const c=b.getCenter(new T.Vector3());let best=-1,dist=Infinity;
 for(let i=0;i<slots.length;i++){
  const [x,y,z,r,w]=slots[i],d=Math.hypot(c.x-x,c.y-y,c.z-z);
  if(d>=dist)continue;
  if(exact){if(d>.38)continue}
  else {
   const pad=.045;
   if(b.min.x<x-w-pad||b.max.x>x+w+pad||b.min.y<y-r-pad||b.max.y>y+r+pad||b.min.z<z-r-pad||b.max.z>z+r+pad)continue;
   if(Math.abs(c.x-x)>w+.02||Math.hypot(c.y-y,c.z-z)>r*.95)continue;
  }
  best=i;dist=d;
 }
 return best;
}
function createPivot(T,root,x,y,z,r,front,index){
 const group=new T.Group();group.name=P+index;group.position.set(x,y,z);group.userData.frontierWheel={radius:r,front:!!front};
 const roll=new T.Group();roll.name=SPIN+index;group.add(roll);root.add(group);return roll;
}
function prepareNamed(T,root,id){
 const names=['wheel_FL','wheel_FR','wheel_RL','wheel_RR'],nodes=names.map(n=>root.getObjectByName(n));
 if(nodes.some(n=>!n))return null;
 root.updateMatrixWorld(true);
 const specs=nodes.map(n=>{const pos=root.worldToLocal(n.getWorldPosition(new T.Vector3()));const box=new T.Box3().setFromObject(n),size=box.getSize(new T.Vector3());return {pos,radius:Math.max(size.y,size.z)*.5}});
 if(specs.some(q=>!(q.radius>.15&&q.radius<.8)))return null;
 nodes.forEach((n,i)=>{const q=specs[i],roll=createPivot(T,root,q.pos.x,q.pos.y,q.pos.z,q.radius,i<2,i);root.updateMatrixWorld(true);roll.attach(n)});
 const info={id,wheels:4,named:true};root.userData.frontierWheelRig=info;root.updateMatrixWorld(true);return info;
}
function prepare(T,root,id){
 if(!root||root.userData.frontierWheelRig)return root?.userData.frontierWheelRig||null;
 if(id.startsWith('gulf-'))return prepareNamed(T,root,id);
 const spec=MODELS[id];if(!spec)return null;
 root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),plans=[],totals=[0,0,0,0],meshList=[];
 root.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&o.geometry?.attributes.position&&!Array.isArray(o.material))meshList.push(o)});
 for(const mesh of meshList){
  const name=mesh.name||'',mat=mesh.material?.name||'',geo=mesh.geometry,exact=!!spec.exact?.test(name);
  if(!exact&&!spec.materials?.test(mat))continue;
  if(Object.values(geo.attributes).some(a=>a.isInterleavedBufferAttribute))continue;
  const m=inv.clone().multiply(mesh.matrixWorld),ind=indices(geo);if(!ind.length||ind.length%3!==0)continue;
  const buckets=[[],[],[],[],[]];
  if(exact){
   if(!geo.boundingBox)geo.computeBoundingBox();
   const at=assign(T,geo.boundingBox.clone().applyMatrix4(m),spec.slots,true);if(at<0)continue;for(const v of ind)buckets[at].push(v);
  }else for(const part of getParts(T,geo,m,ind)){const n=assign(T,part.bounds,spec.slots,false);for(const v of part.ind)buckets[n<0?4:n].push(v)}
  if(buckets.slice(0,4).every(a=>!a.length))continue;
  const parts=buckets.slice(0,4).map((a,i)=>a.length?compact(T,geo,a,m,spec.slots[i]):null);
  if(parts.some((g,i)=>!g&&buckets[i].length)){parts.forEach(g=>g?.dispose());continue}
  for(let i=0;i<4;i++)totals[i]+=buckets[i].length/3;
  plans.push({mesh,parts,rem:buckets[4].length?remaining(T,geo,buckets[4]):null});
 }
 // A changed/unknown asset must fail safely, never lose a wheel or quarter of its body.
 if(totals.some(n=>n===0)){for(const p of plans){p.parts.forEach(g=>g?.dispose());p.rem?.dispose()}return null}
 const pivots=spec.slots.map(([x,y,z,r],i)=>createPivot(T,root,x,y,z,r,i<2,i));
 for(const p of plans){
  for(let i=0;i<4;i++)if(p.parts[i]){const m=new T.Mesh(p.parts[i],p.mesh.material);m.name=p.mesh.name+' wheel';m.castShadow=p.mesh.castShadow;m.receiveShadow=p.mesh.receiveShadow;m.renderOrder=p.mesh.renderOrder;pivots[i].add(m)}
  if(p.rem)p.mesh.geometry=p.rem;else p.mesh.parent?.remove(p.mesh);
 }
 const info={id,wheels:4,triangles:totals};root.userData.frontierWheelRig=info;root.updateMatrixWorld(true);return info;
}
function rig(root){
 let items=cache.get(root);if(items)return items;
 items=[];root.traverse(o=>{if(o.userData.frontierWheel){const roll=o.children.find(q=>q.name.startsWith(SPIN));if(roll)items.push({pivot:o,roll,radius:o.userData.frontierWheel.radius,front:o.userData.frontierWheel.front})}});
 // Only cache valid rigs; external fallback groups can receive a loaded model later.
 if(items.length)cache.set(root,items);return items;
}
function step(root,distance,steer,dt){
 if(!root||!Number.isFinite(distance)||!Number.isFinite(steer)||!Number.isFinite(dt))return 0;
 const items=rig(root),ease=1-Math.exp(-12*clamp(dt,0,.2));
 if(Math.abs(distance)>8)distance=0; // teleport/recover/summon should not cause an impossible spin
 for(const w of items){w.roll.rotation.x=(w.roll.rotation.x+distance/(w.radius*Math.max(.001,Math.abs(root.scale.x))))%TAU;if(w.front)w.pivot.rotation.y+=(clamp(steer,-.48,.48)-w.pivot.rotation.y)*ease;}
 return items.length;
}
function motion(root,dx,dz,oldHeading,newHeading,dt,steer=null){
 if(![dx,dz,oldHeading,newHeading,dt].every(Number.isFinite))return 0;
 const turn=Math.atan2(Math.sin(newHeading-oldHeading),Math.cos(newHeading-oldHeading)),mid=oldHeading+turn/2;
 const distance=dx*Math.sin(mid)+dz*Math.cos(mid);
 const target=steer===null?(Math.abs(distance)>.008?clamp(Math.atan2(turn*2.4*Math.sign(distance),Math.abs(distance)),-.46,.46):0):steer;
 return step(root,distance,target,dt)
}
global.FrontierWheelMotion={prepare,step,motion,rig,createPivot,models:[...Object.keys(MODELS),'gulf-pickup','gulf-suv','gulf-hilux-vigo']};
})(typeof window!=='undefined'?window:globalThis);
