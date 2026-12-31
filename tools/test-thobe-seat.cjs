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
for(const h of [.16,.235,.305,.43,.56,.65]){
 const parent=new T.Group(),r=FrontierCrew.rig(),bones=j.skins[0].joints.map(i=>r.getObjectByName(j.nodes[i].name.replace('_','.')));
 r.updateWorldMatrix(true,true);
 const inv=bones.map(o=>o.matrixWorld.clone().invert()),rest=bones.map(o=>o.quaternion.clone());parent.add(r);parent.position.y=h;const kind=h>.27?'curbHigh':'curb';r.position.y=motionSeatOffset(kind);
 motionPose(kind,(name,x,y,z)=>{const i=bones.findIndex(o=>o.name===name);bones[i].quaternion.copy(rest[i]).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)))},0);
 const ground=(x,z)=>z<.13?h:0;motionPlantFeet(r,ground,kind,1,0);r.updateWorldMatrix(true,true);const matrices=bones.map((o,i)=>o.matrixWorld.clone().multiply(inv[i])),origin=r.getWorldPosition(new V()),contact=r.userData.seatCloth;
 let min=Infinity,n=0,hemCount=0,below=0,frontMin=Infinity,frontMax=-Infinity;
 for(let i=0;i<pos.length;i++){
  if(pos[i][1]>.6)continue;
  let out=new V();for(let k=0;k<4;k++)if(weights[i][k]>0)out.addScaledVector(new V(...pos[i]).applyMatrix4(matrices[ids[i][k]]),weights[i][k]);
  out=drape(pos[i],contact,out.sub(origin)).add(origin);
  const gap=out.y-ground(out.x,out.z);min=Math.min(gap,min);n++;if(gap<-.015)below++;
  if(pos[i][1]<.19&&out.z>.16){hemCount++;frontMin=Math.min(frontMin,out.y);frontMax=Math.max(frontMax,out.y)}
 }
 assert.equal(below,0,'curved garment penetrates curb '+h);assert(min>-.016);assert(hemCount>100);
 assert(frontMin>.12&&frontMin<.36,'full hem should hang near shoes, not bunch at knee '+h+' '+frontMin);assert(frontMax<.48,'hem excessively lifted');
 console.log('PASS actual curved thobe '+h+'m: '+n+' vertices; hem '+frontMin.toFixed(3)+'–'+frontMax.toFixed(3)+'m; '+below+' clipped');
}
const shader=fs.readFileSync(path.join(root,'assets/frontier-crew.js'),'utf8');assert(shader.includes('void seatClothFrame'));assert(shader.includes('transformed=mix(transformed,draped'));assert(shader.includes('objectNormal=normalize(mix(objectNormal,clothNormal'));
