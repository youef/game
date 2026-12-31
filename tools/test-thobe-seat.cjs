const path=require('node:path'),assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');global.window=global;global.THREE=require(path.join(root,'vendor/three.min.js'));require(path.join(root,'assets/frontier-crew.js'));require(path.join(root,'assets/motion.js'));const fs=require('fs');const T=THREE;const b=fs.readFileSync(path.join(root,'assets/characters/wardrobe/thobe.glb')),len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len)),bin=28+len,pr=j.meshes[0].primitives[0];
function read(idx){const a=j.accessors[idx],v=j.bufferViews[a.bufferView],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],sz={5121:1,5123:2,5126:4}[a.componentType],read={5121:'readUInt8',5123:'readUInt16LE',5126:'readFloatLE'}[a.componentType];return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,k)=>b[read](bin+(v.byteOffset||0)+(a.byteOffset||0)+i*(v.byteStride||n*sz)+k*sz)))}
const pos=read(pr.attributes.POSITION),weights=read(pr.attributes.WEIGHTS_0),ids=read(pr.attributes.JOINTS_0);const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
for(const h of [.16,.235,.305,.43,.56,.65]){let parent=new T.Group(),r=FrontierCrew.rig(); const bones=j.skins[0].joints.map(i=>r.getObjectByName(j.nodes[i].name.replace('_','.'))); r.updateWorldMatrix(true,true);
 // exported face names are irrelevant to this garment, but ensure the rig's inverse rest is used
 const inv=bones.map(o=>o.matrixWorld.clone().invert()),rest=bones.map(o=>o.quaternion.clone());parent.add(r);parent.position.y=h;const kind=h>.27?'curbHigh':'curb';r.position.y=motionSeatOffset(kind);
 motionPose(kind,(name,x,y,z)=>{const i=bones.findIndex(o=>o.name===name);bones[i].quaternion.copy(rest[i]).multiply(new T.Quaternion().setFromEuler(new T.Euler(x,y,z)))},0);
 const ground=(x,z)=>z<.13?h:0;motionPlantFeet(r,ground,kind,1,0);r.updateWorldMatrix(true,true);const matrices=bones.map((o,i)=>o.matrixWorld.clone().multiply(inv[i]));
 for(let style of ['clamp']){let min=Infinity,n=0,hem=0,below=0,front=Infinity;
  for(let i=0;i<pos.length;i++){let [x,y,z]=pos[i];if(y>.6)continue;const w=1-smooth(.18,.89,y);
   if(style==='old'){y+=w*(.12+.11*smooth(-.12,.15,z));x+=w*.024*Math.sign(x)}
   if(style==='new'||style==='clamp'){y+=w*(.22+.15*smooth(-.17,.16,z));x*=1-w*.055}
   if(style==='more'){y+=w*(.32+.18*smooth(-.17,.16,z));x*=1-w*.055}
   let out=new T.Vector3();for(let k=0;k<4;k++)if(weights[i][k]>0)out.addScaledVector(new T.Vector3(x,y,z).applyMatrix4(matrices[ids[i][k]]),weights[i][k]);
   if(style==='clamp'){const c=r.userData.seatCloth,side=smooth(-.13,.13,out.x),groundY=c.rightFloor+(c.leftFloor-c.rightFloor)*side+.035,edge=c.rightEdge+(c.leftEdge-c.rightEdge)*side;const localFloor=c.top+.013+(groundY-(c.top+.013))*smooth(edge,edge+.075,out.z);const worldFloor=localFloor+r.position.y+h;out.y=Math.max(out.y,worldFloor)}
   const gap=out.y-ground(out.x,out.z);min=Math.min(gap,min);n++;if(gap<-.03)below++;if(pos[i][1]<.19&&out.z>.13){hem++;front=Math.min(front,out.y)}
  }
  assert.equal(below,0,'garment penetrates terrain at curb '+h);assert(min>=-.01);assert(front>.15,'hem should reveal shoes');console.log('PASS actual thobe vertices at curb '+h+' · '+n+' vertices · min clearance '+min.toFixed(3)+'m')
 }
}
