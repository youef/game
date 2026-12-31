const path=require('node:path'),assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');global.window=global;global.THREE=require(path.join(root,'vendor/three.min.js'));require(path.join(root,'assets/frontier-crew.js'));require(path.join(root,'assets/motion.js'));const fs=require('fs');const T=THREE;const b=fs.readFileSync(path.join(root,'assets/characters/wardrobe/thobe.glb')),len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len)),bin=28+len,pr=j.meshes[0].primitives[0];
function read(idx){const a=j.accessors[idx],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],sz={5121:1,5123:2,5126:4}[a.componentType],read={5121:'readUInt8',5123:'readUInt16LE',5126:'readFloatLE'}[a.componentType];return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,k)=>b[read](bin+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||n*sz)+k*sz)))}
const pos=read(pr.attributes.POSITION),weights=read(pr.attributes.WEIGHTS_0),ids=read(pr.attributes.JOINTS_0);const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
// CPU reference of the shader's post-skin curved section. The full garment
// must remain between knees and ankles, not get flattened onto the seat.
const V=T.Vector3;
function hermite(a,b,m0,m1,u){return a.clone().multiplyScalar(2*u*u*u-3*u*u+1).addScaledVector(b,-2*u*u*u+3*u*u).addScaledVector(m0,u*u*u-2*u*u+u).addScaledVector(m1,u*u*u-u*u)}
function derivative(a,b,m0,m1,u){return a.clone().multiplyScalar(6*u*u-6*u).addScaledVector(b,-6*u*u+6*u).addScaledVector(m0,3*u*u-4*u+1).addScaledVector(m1,3*u*u-2*u)}
function drape(p,contact,skin){
 const P=new V(...p),hip=new V(...contact.hip),knee=new V(...contact.knee),ankle=new V(...contact.ankle),end=ankle.clone().addScaledVector(knee.clone().sub(ankle).normalize(),.095),kt=end.clone().sub(hip).multiplyScalar(.32);
 const t=Math.max(0,Math.min(1,(.906-P.y)/(.906-.118)));
 let a,b,m0,m1,u;if(t<=.53){a=hip;b=knee;m0=knee.clone().sub(hip);m1=kt;u=t/.53}else{a=knee;b=end;m0=kt;m1=end.clone().sub(knee);u=(t-.53)/.47}
 const c=hermite(a,b,m0,m1,u),v=derivative(a,b,m0,m1,u),mag=Math.hypot(v.y,v.z)||1;
 const q=new V(P.x*1.07,c.y+P.z*v.z/mag,c.z-P.z*v.y/mag);
 const side=smooth(-.13,.13,q.x),floor=contact.rightFloor+(contact.leftFloor-contact.rightFloor)*side+.035,edge=Math.max(.05,Math.min(.25,contact.rightEdge+(contact.leftEdge-contact.rightEdge)*side));
 const floorY=contact.curb?contact.top+.013+(floor-contact.top-.013)*smooth(edge,edge+.07,q.z):floor;
 q.y=Math.max(q.y,floorY);return skin.clone().lerp(q,1-smooth(.72,.89,P.y));
}

// Exercise actual exported hand skin against the curved robe triangle surface.
const body=fs.readFileSync(path.join(root,'assets/characters/rakan.glb')),bl=body.readUInt32LE(12),bj=JSON.parse(body.subarray(20,20+bl)),bb=28+bl;
function br(idx){const a=bj.accessors[idx],v=bj.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],sz={5121:1,5123:2,5125:4,5126:4}[a.componentType],read={5121:'readUInt8',5123:'readUInt16LE',5125:'readUInt32LE',5126:'readFloatLE'}[a.componentType];return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,k)=>body[read](bb+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||n*sz)+k*sz)))}
const skinPr=bj.meshes.find(m=>m.name==='skin').primitives[0],bp=br(skinPr.attributes.POSITION),bw=br(skinPr.attributes.WEIGHTS_0),bi=br(skinPr.attributes.JOINTS_0);
const fingerVerts=bp.map((p,i)=>({p,i})).filter(({p,i})=>p[1]<.805&&bw[i].reduce((a,w,k)=>a+([5,11].includes(bi[i][k])?w:0),0)>.8);
const idx=read(pr.indices).flat();
for(const h of [.16,.235,.305,.43,.56,.65]){
 const r=FrontierCrew.rig(),parent=new T.Group();r.updateWorldMatrix(true,true);
 const boneList=nodes=>nodes.map(n=>r.getObjectByName(n.replace('_','.')));
 const rb=boneList(j.skins[0].joints.map(i=>j.nodes[i].name)),hb=boneList(bj.skins[0].joints.map(i=>bj.nodes[i].name));
 const inverse=bs=>bs.map(b=>b.matrixWorld.clone().invert()),ri=inverse(rb),hi=inverse(hb);
 const rest=new Map();r.traverse(o=>{if(o.isBone)rest.set(o.name,o.quaternion.clone())});
 parent.add(r);parent.position.y=h; const kind=h>.27?'curbHigh':'curb';r.position.y=motionSeatOffset(kind);
 motionPose(kind,(name,x,y,z)=>r.getObjectByName(name).quaternion.copy(rest.get(name)).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z))),0);
 motionPlantFeet(r,(x,z)=>z<.13?h:0,kind,1,0);r.updateWorldMatrix(true,true);
 const mats=(bs,is)=>bs.map((o,i)=>o.matrixWorld.clone().multiply(is[i])),rm=mats(rb,ri),hm=mats(hb,hi),origin=r.getWorldPosition(new V());
 const skin=(p,w,ids,mat)=>{let v=new V();for(let k=0;k<4;k++)if(w[k]>0)v.addScaledVector(new V(...p).applyMatrix4(mat[ids[k]]),w[k]);return v};
 const cloth=pos.map((p,i)=>drape(p,r.userData.seatCloth,skin(p,weights[i],ids[i],rm).sub(origin)).add(origin));
 // A vertical ray onto the draped lower garment; only skirt triangles, not cuffs or torso.
 const triangles=[];for(let i=0;i<idx.length;i+=3){const a=idx[i],b=idx[i+1],c=idx[i+2];if(Math.max(pos[a][1],pos[b][1],pos[c][1])>.88)continue;triangles.push([cloth[a],cloth[b],cloth[c]])}
 let overlap=0,hit=0,min=Infinity,max=-Infinity;const ray=new T.Ray(new V(),new V(0,-1,0)),out=new V();
 for(const {p,i} of fingerVerts){const v=skin(p,bw[i],bi[i],hm);ray.origin.set(v.x,3,v.z);let top=-Infinity;
  for(const [a,b,c] of triangles){if(ray.intersectTriangle(a,b,c,false,out))top=Math.max(top,out.y)}
  if(!Number.isFinite(top))continue;hit++;const gap=v.y-top;min=Math.min(min,gap);max=Math.max(max,gap);if(gap<-.005)overlap++;
 }
 assert(hit>3900,'both hands should rest over the garment');assert.equal(overlap,0,'hand vertices penetrate the garment at curb '+h);assert(min>=-.005&&min<.025,'palms must rest close to cloth');
 console.log('PASS '+h+'m: '+hit+' hand vertices over garment; '+overlap+' penetrating; closest gap '+min.toFixed(3)+'m');
 for(const side of ['L','R']){const hand=r.getObjectByName('Hand.'+side),q=hand.getWorldQuaternion(new T.Quaternion()),a=new V(side==='L'?1:-1,0,0).applyQuaternion(q);assert(a.y<-.65,'palm must face downward, not sideways');const finger=new V(0,1,0).applyQuaternion(q);assert(finger.z>.65,'fingers must extend toward the knee');}
}
