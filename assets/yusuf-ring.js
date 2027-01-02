/* QAFAR fitted Yusuf ring finger accessories.
 * 3 x 40 exact skin triangle/ray intersections from the approved Yusuf GLB.
 * Positions are reconstructed from the CURRENT finger-deformed skin vertices,
 * then skinned by the actual Hand.L joint. No floating original torus.
 */
(function(g){'use strict';
const A=[[[2502,5739,2522,240066,324232],[2502,9032,5739,42701,194020],[9032,9074,5739,175433,674488],[2464,5907,9074,65911,471757],[5907,5741,9263,724138,255320],[5741,9049,9048,698400,208649],[5741,9048,9036,3492,827673],[9048,5705,2467,258797,550144],[9039,2467,5705,549412,26633],[2477,9039,9075,410250,316438],[2478,2480,5956,551662,159361],[5956,2788,2789,903545,16665],[5956,2788,2789,281079,249229],[2789,2788,9102,359272,266433],[9102,5760,2548,876414,79831],[9102,2548,2549,298541,134505],[2549,5725,5728,709949,175524],[2549,5725,5728,130778,229382],[5728,5725,2507,414680,190896],[5725,5726,2507,95049,32448],[5726,5756,2507,53337,457794],[5756,9375,9323,967503,2981],[5756,2539,9375,412521,459980],[2539,5949,9375,795903,196223],[2539,5950,5949,148959,692106],[5950,2786,5949,410851,575808],[2785,5704,2786,27815,285007],[5704,2486,9387,955555,43915],[5704,2486,9387,210227,749862],[2485,9047,9046,465424,524284],[2466,9047,2521,305014,655635],[2521,5911,2466,103808,183969],[5911,5913,2732,889864,93747],[5911,2732,9076,197095,147590],[9076,5696,5740,364719,235916],[5740,5696,2520,523192,141124],[5740,2520,2474,39283,714005],[2474,2520,9065,206712,258002],[5742,9065,2522,118117,771802],[9065,2502,2522,308057,115255]],[[2502,5739,2522,471522,335866],[2502,9032,5739,83902,352054],[9032,9074,5739,376351,598507],[2464,5907,9074,337536,371796],[9255,9049,5907,117914,231546],[5741,9049,9048,239420,620377],[9048,5705,2467,925940,62659],[9048,5705,2467,104237,862646],[9075,9039,5705,436870,244406],[2479,2477,9075,179493,347778],[2478,2480,5956,132037,499892],[5956,9297,2788,745674,237737],[5956,2788,2789,170180,544864],[2789,2788,9102,20535,494723],[9102,5760,2548,613752,219052],[9102,2548,2549,168879,395030],[2549,2548,5725,549010,86473],[2549,5725,5728,83567,507564],[5728,5725,2507,113812,460700],[5725,5726,2507,41757,375477],[5726,5756,2507,341263,493887],[9099,2539,5756,234488,9611],[9099,2539,5756,178710,620161],[2539,5955,5950,777231,146664],[2539,5955,5950,164530,168640],[5955,2786,5950,230835,474220],[2785,5704,2786,253307,171280],[2785,5702,5704,50832,180079],[5702,2486,5704,216981,677964],[9047,2485,9083,318340,461503],[2521,9047,9083,277857,688806],[2521,5911,2466,385624,111306],[5911,5913,2732,676603,205469],[5911,2732,9076,115484,376013],[9076,5696,5740,284917,424533],[5740,5696,2520,322369,289681],[5740,5696,2520,15101,1879],[2463,9065,2520,80269,562025],[9061,2502,9065,21294,137215],[9065,2502,2522,281570,355392]],[[2502,9032,5739,659403,36423],[2502,9032,5739,125113,510079],[9032,2464,9074,474442,129641],[2464,5907,9074,609164,271823],[9255,9049,5907,477627,48068],[9255,9031,9049,21233,203018],[9031,5705,9048,411013,134332],[9031,2465,5705,144693,186787],[9075,5705,2465,698550,152790],[2479,9075,5710,603134,390787],[2480,9297,5956,677125,146040],[2480,9297,5956,92560,467161],[5956,2788,2789,59279,840501],[2788,5760,9102,400715,331655],[9102,5760,2548,351089,358265],[9102,2548,2549,39210,655555],[2549,2548,5725,277559,265920],[2549,5725,5728,36347,785748],[5725,5726,2507,520396,221887],[5726,5756,2507,706047,11402],[5726,9099,5756,478100,134620],[9099,2539,5756,493919,7668],[9099,2537,2539,410544,31080],[2537,5955,2539,265661,144736],[2539,5955,5950,252073,415147],[5955,2786,5950,467725,366743],[2785,5704,2786,478799,57560],[2785,5702,5704,156844,304175],[5702,2528,2486,404251,47064],[9047,2485,9083,108218,446994],[2521,9047,9083,288521,461603],[2521,5911,2466,667439,38640],[5911,5913,2732,463343,317195],[5911,2732,9076,33879,604435],[9076,5696,5740,205124,613149],[5740,5696,2520,121550,438241],[2463,9065,2520,337899,62916],[2463,9061,9065,372889,58122],[9061,2502,9065,314159,186953],[9065,2502,2522,255093,595526]]];
const N=40,cache=new WeakMap(),state=new WeakMap(),GAP=.00055,THICK=.00125;
function anchor(T,skin,s,i){
 const [a,b,c,qa,qb]=A[s][(i+N)%N],wa=qa*1e-6,wb=qb*1e-6,wc=1-wa-wb;
 const p=skin.attributes.position,n=skin.attributes.normal;
 const value=new T.Vector3().fromBufferAttribute(p,a).multiplyScalar(wa).addScaledVector(new T.Vector3().fromBufferAttribute(p,b),wb).addScaledVector(new T.Vector3().fromBufferAttribute(p,c),wc);
 const normal=new T.Vector3().fromBufferAttribute(n,a).multiplyScalar(wa).addScaledVector(new T.Vector3().fromBufferAttribute(n,b),wb).addScaledVector(new T.Vector3().fromBufferAttribute(n,c),wc).normalize();
 return {p:value,n:normal};
}
function material(T,color,metalness,roughness,name){const m=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});if('skinning'in m)m.skinning=true;m.name=name;return m}
function skinAttrs(T,geo){const count=geo.attributes.position.count,j=new Uint16Array(count*4),w=new Float32Array(count*4);for(let i=0;i<count;i++){j[i*4]=11;w[i*4]=1}geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(j,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));return geo}
function bandGeometry(T){
 const count=3*2*N,p=new Float32Array(count*3),indices=[];const id=(s,l,i)=>s*2*N+l*N+(i+N)%N;
 function quad(a,b,c,d){indices.push(a,b,d,b,c,d)}
 for(let s=0;s<2;s++)for(let l=0;l<2;l++)for(let i=0;i<N;i++)quad(id(s,l,i),id(s,l,i+1),id(s+1,l,i+1),id(s+1,l,i));
 for(const s of [0,2])for(let i=0;i<N;i++)quad(id(s,0,i),id(s,0,i+1),id(s,1,i+1),id(s,1,i));
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setIndex(indices);o.userData.ringBand=true;return skinAttrs(T,o);
}
function localGeometry(T,geo,anchorOffset){geo.userData.ringFrame={position:Array.from(geo.attributes.position.array),normal:Array.from(geo.attributes.normal.array),anchorOffset};return skinAttrs(T,geo)}
function frame(T,skin){
 const a=anchor(T,skin,1,0),distal=anchor(T,skin,2,0).p.sub(anchor(T,skin,0,0).p).normalize();
 const tangent=anchor(T,skin,1,1).p.sub(anchor(T,skin,1,N-1).p).normalize();
 const x=distal.clone().cross(tangent).normalize();if(x.dot(a.n)<0)x.negate();
 const z=x.clone().cross(distal).normalize();return{p:a.p,x,y:distal,z};
}
function writeBand(T,geo,skin){
 const p=geo.attributes.position;let k=0;
 for(let s=0;s<3;s++)for(let layer=0;layer<2;layer++)for(let i=0;i<N;i++){
  const a=anchor(T,skin,s,i);a.p.addScaledVector(a.n,GAP+(layer?THICK:0));p.setXYZ(k++,a.p.x,a.p.y,a.p.z);
 }
 p.needsUpdate=true;geo.computeVertexNormals();geo.attributes.normal.needsUpdate=true;
}
function writeFrame(T,geo,skin){
 const f=frame(T,skin),d=geo.userData.ringFrame,origin=f.p.clone().addScaledVector(f.x,d.anchorOffset),pos=geo.attributes.position,nrm=geo.attributes.normal;
 for(let i=0;i<pos.count;i++){const k=i*3;const p=origin.clone().addScaledVector(f.x,d.position[k]).addScaledVector(f.y,d.position[k+1]).addScaledVector(f.z,d.position[k+2]);pos.setXYZ(i,p.x,p.y,p.z);
 const n=new T.Vector3().addScaledVector(f.x,d.normal[k]).addScaledVector(f.y,d.normal[k+1]).addScaledVector(f.z,d.normal[k+2]).normalize();nrm.setXYZ(i,n.x,n.y,n.z)}
 pos.needsUpdate=nrm.needsUpdate=true;
}
function design(style,skin){
 if(!skin||skin.attributes.position.count!==10629||!['silverband','goldband','silversignet'].includes(style))return {};
 let map=cache.get(skin);if(!map){map=new Map();cache.set(skin,map)}if(map.has(style))return map.get(style);
 const T=g.THREE,parts={},band=bandGeometry(T);writeBand(T,band,skin);
 const gold=style==='goldband',metal=material(T,gold?0xb98629:0xb7c0c4,.83,.26,gold?'QAFAR gold wedding band':'QAFAR silver wedding band');
 parts.fingerRingBand={geo:band,material:metal,slot:'ring'};
 if(style==='silversignet'){
  const caseGeo=new T.CylinderGeometry(.0053,.0050,.002,32);caseGeo.rotateZ(Math.PI/2);caseGeo.scale(1,1.02,.85);
  localGeometry(T,caseGeo,GAP+THICK+.00075);writeFrame(T,caseGeo,skin);
  parts.fingerRingBezel={geo:caseGeo,material:material(T,0xb4bdc5,.83,.23,'QAFAR signet bezel'),slot:'ring'};
  const gem=new T.CylinderGeometry(.0039,.0039,.0008,32);gem.rotateZ(Math.PI/2);gem.scale(1,1.02,.85);
  localGeometry(T,gem,GAP+THICK+.00205);writeFrame(T,gem,skin);
  parts.fingerRingStone={geo:gem,material:material(T,0x192836,.38,.21,'QAFAR signet stone'),slot:'ring'};
 }
 map.set(style,parts);return parts;
}
function update(pieces){
 const skin=pieces?.skin?.geometry;if(!skin||skin.attributes.position.count!==10629)return;
 const T=g.THREE,version=skin.attributes.position.version,nversion=skin.attributes.normal?.version;
 for(const [key,part] of Object.entries(pieces)){
  if(!key.startsWith('fingerRing'))continue;
  const prior=state.get(part);if(prior?.skin===skin&&prior.version===version&&prior.nversion===nversion)continue;
  if(!part.userData.ownGeometry){part.geometry=part.geometry.clone();part.userData.ownGeometry=true;part.geometry.attributes.position.setUsage?.(35048);part.geometry.attributes.normal?.setUsage?.(35048)}
  if(part.geometry.userData.ringBand)writeBand(T,part.geometry,skin);else if(part.geometry.userData.ringFrame)writeFrame(T,part.geometry,skin);
  state.set(part,{skin,version,nversion});
 }
}
g.FrontierRing={design,update};
})(typeof window!=='undefined'?window:globalThis);
