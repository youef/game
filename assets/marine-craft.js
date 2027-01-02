// Sahl 85. Metres, Y up, bow toward +Z. One cached hull per detail tier.
(function(G){
 'use strict';
 const libs=new WeakMap();
 function library(T){
  if(libs.has(T))return libs.get(T);
  const paint={},templates=[],tiles=new Map();
  function finish(id,color,roughness=.45,metalness=0,tile=-1,opts={}){
   const C=opts.clearcoat?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
   const m=new C({name:id,color,roughness,metalness,...opts});
   m.color.convertSRGBToLinear();m.userData.noSnow=true;
   if(tile>=0)tiles.set(m,tile);
   return paint[id]=m;
  }
  finish('Pearl',0xfffefa,.66,.12,2,{clearcoat:1,clearcoatRoughness:.12});
  finish('Atlantic',0x092441,.68,.23,2,{clearcoat:1,clearcoatRoughness:.13});
  finish('Graphite',0x212934,.64,.36,2,{clearcoat:.95,clearcoatRoughness:.14});
  finish('Teak',0xffffff,.85,0,0);
  finish('Ivory',0xffffff,.85,0,1);
  finish('Steel',0xe6f2ff,.72,.84,3);
  finish('Aluminium',0xc1d3db,1,.64,3);
  finish('Rubber',0x101b25,.78);
  finish('Canvas',0x10243e,.82);
  finish('Amber',0xed6c22,.53);
  finish('Cord',0xc6b999,.92);
  finish('Glass',0x6fb7c0,.089,.15,-1,{transparent:true,opacity:.33,depthWrite:false,side:T.DoubleSide,clearcoat:.96});
  for(const [key,c] of Object.entries({Port:0xff3318,Starboard:0x19ff8c,Deck:0xffdd9a,LED:0xa6eaff}))
   finish(key,c,.28,0,-1,{emissive:c,emissiveIntensity:.6});
  const lib={paint,templates,tiles};libs.set(T,lib);return lib;
 }
 function model(T,level){
  const {paint:m,templates,tiles}=library(T);
  if(templates[level])return templates[level];
  const V=T.Vector3,g=new T.Group(),buckets=new Map(),fine=level<2,close=level===0,mid=level<3;
  const round=[16,12,8,6][level],steps=[56,35,20,12][level],PI=Math.PI;
  // Merge indexed attributes in local space, preserving sharp material boundaries.
  function part(mat,geo,p=[0,0,0],angle=[0,0,0],parent=g){
   const key=parent.id+'-'+mat.name;
   if(!buckets.has(key))buckets.set(key,{parent,mat,xyz:[],norm:[],uv:[],idx:[]});
   const b=buckets.get(key),base=b.xyz.length/3,tile=tiles.get(mat)||0;
   geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...angle))).translate(...p);
   const {position,normal,uv}=geo.attributes;
   for(let j=0;j<position.count;j++){
    b.xyz.push(position.getX(j),position.getY(j),position.getZ(j));b.norm.push(normal.getX(j),normal.getY(j),normal.getZ(j));
    b.uv.push((tile%2)*.5+.002+.496*Math.max(0,Math.min(1,uv.getX(j))),Math.floor(tile/2)*.5+.002+.496*Math.max(0,Math.min(1,uv.getY(j))));
   }
   if(geo.index)for(const i of geo.index.array)b.idx.push(base+i);
   else for(let i=0;i<position.count;i++)b.idx.push(base+i);
   geo.dispose();
  }
  function group(name,x,y,z,parent=g){
   const obj=new T.Group();obj.name=name;obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function pad(mat,p,size,rad=.04,angle,parent){
   const segments=rad>.015?[5,3,2,1][level]:close?2:1;
   const geo=new T.BoxGeometry(...size,segments,segments,segments),pos=geo.attributes.position,n=geo.attributes.normal;
   const r=Math.min(rad,...size.map(v=>v*.495)),q=new V(),c=new V(),bound=new V(...size).multiplyScalar(.5).addScalar(-r);
   for(let i=0;i<pos.count;i++){
    q.fromBufferAttribute(pos,i);
    c.copy(q).clamp(bound.clone().negate(),bound);
    q.sub(c).normalize();if(segments>1)n.setXYZ(i,q.x,q.y,q.z);
    c.addScaledVector(q,r);pos.setXYZ(i,c.x,c.y,c.z);
   }
   part(mat,geo,p,angle,parent);
  }
  function oval(mat,p,size,parent,angle){
   part(mat,new T.SphereGeometry(1,round,Math.ceil(round*.65)).scale(...size),p,angle,parent);
  }
  function bar(mat,a,b,r,parent,r2=r){
   const v=new V(...a),w=new V(...b),axis=w.clone().sub(v);
   const geo=new T.CylinderGeometry(r2,r,axis.length(),r<.04?fine?8:5:round);
   geo.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.normalize())));
   part(mat,geo,v.lerp(w,.5).toArray(),undefined,parent);
  }
  function pipe(mat,pts,r,parent,n=pts.length*2){
   const curve=new T.CatmullRomCurve3(pts.map(p=>new V(...p)));
   part(mat,new T.TubeGeometry(curve,n,r,fine?7:4,false),undefined,undefined,parent);
  }
  function rim(mat,p,r,t,rot,parent,arc=PI*2){
   part(mat,new T.TorusGeometry(r,t,close?10:6,Math.max(5,Math.ceil(round*2*arc/(2*PI))),arc),p,rot,parent);
  }
  function surface(mat,n,k,point,flip=false,parent=g){
   const xyz=[],uv=[],idx=[];
   for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
    xyz.push(...point(i/n,j/k));uv.push(i/n,j/k);
    if(i&&j){const d=j*(n+1)+i,c=d-1,b=d-n-1,a=b-1;
     idx.push(...(flip?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
    }
   }
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
   geo.computeVertexNormals();part(mat,geo,undefined,undefined,parent);
  }
  const width=u=>1.423*Math.pow(Math.max(.00008,1-u**4.35),.68)*(.917+.083*Math.sin(PI*u));
  const rail=u=>.849+.325*u**3;
  const z=u=>-3.55+7.77*u;
  const edge=(s,u,y,inset=0)=>[s*width(u)*(1-inset),rail(u)+y,z(u)];
  for(const s of [-1,1]){
   // Deep V, reverse chine, lifting strakes, flared topside and rounded cap.
   const profile=(u,i)=>{
    const h=rail(u),keel=-.62+.21*u+.9*u**5,k=Math.min(1,(h-.62-keel)/.51);
    const points=[[0,keel],[.67,keel+.365*k],[.84,keel+.506*k],[.895,keel+.484*k],
     [.953,h-.61],[.96,h-.55],[.963,h-.526],[.989,h-.273],[1,h-.111],[1,h-.067],[.992,h-.016],[.962,h],[.855,h],[.834,h-.032],[.81,u>.844?h-.042:.48]];
    const [a,y]=points[i];
    return [s*width(u)*a,y,z(u)-Math.max(0,h-y)*(.19+.31*u**4)];
   };
   const strips=[[0,1,m.Atlantic],[1,2,m.Atlantic],[2,3,m.Steel],[3,5,m.Atlantic],[5,6,m.Steel],[6,8,m.Pearl],[8,9,m.Rubber],[9,10,m.Steel],[10,12,m.Pearl],[12,14,m.Pearl]];
   for(const [a,b,mat] of strips)surface(mat,steps,b-a,(u,v)=>profile(u,Math.round(a+v*(b-a))),s>0);
   for(const [a,b,mat] of [[0,5,m.Atlantic],[5,14,m.Pearl]]){
    for(const end of [0,1])surface(mat,1,b-a,(t,v)=>{
     const p=profile(end,Math.round(a+v*(b-a)));p[0]*=t;return p;
    },(s===1)!==!!end);
   }
   const railPoints=Array.from({length:12},(_,i)=>edge(s,.12+.875*i/11,.326,.061));
   pipe(m.Steel,railPoints,.023,g,steps);
   for(const u of [.12,.31,.5,.685,.84,.937,.99]){
    const a=edge(s,u,0,.061),b=edge(s,u,.326,.061);
    bar(m.Steel,a,b,.016);if(fine)bar(m.Steel,a,[a[0],a[1]+.024,a[2]],.044);
   }
   if(mid){
    pipe(m.Steel,Array.from({length:9},(_,i)=>edge(s,.135+.843*i/8,.137,.062)),.011);
    for(const u of [.15,.54,.83]){
     const [x,y,Z]=edge(s,u,0,.114);
     pad(m.Aluminium,[x,y+.013,Z],[.095,.024,.235],.01);
     for(const j of [-1,1])bar(m.Steel,[x,y,Z+j*.057],[x,y+.063,Z+j*.057],.019);
     bar(m.Steel,[x,y+.066,Z-.142],[x,y+.066,Z+.142],.018);
    }
    const [x,y,Z]=edge(s,.73,.022,.078);
    pad(m.Graphite,[x,y,Z],[.122,.067,.24],.031);
    oval(s>0?m.Port:m.Starboard,[x+s*.035,y+.026,Z],[.046,.034,.086]);
    for(const u of [.23,.32,.41]){
     const [x,y,Z]=edge(s,u,-.336,.012);
     oval(m.Steel,[x,y,Z],[.036,.096,.227]);oval(m.Glass,[x+s*.021,y,Z],[.032,.076,.203]);
    }
   }
  }
  surface(m.Teak,10,steps,(v,u)=>[(v*2-1)*width(u*.844)*.823,.482,z(u*.844)-.09],true);
  surface(m.Pearl,4,12,(v,t)=>{
   const u=.825+.175*t;
   return [(v*2-1)*width(u)*.86,rail(u)-.034,z(u)];
  },true);
  surface(m.Pearl,4,1,(v,t)=>[(v*2-1)*width(.825)*.84,.481+t*(rail(.825)-.515),z(.825)],true);
  // Upholstered bow sun pad and aft bench with piped bolsters.
  pad(m.Pearl,[0,.567,2.28],[1.56,.18,1.65],.083);
  for(const s of [-1,1]){
   pad(m.Ivory,[s*.384,.717,2.26],[.756,.17,1.63],.081);
   pad(m.Ivory,[s*.384,.82,1.69],[.745,.122,.36],.06,[.11,0,0]);
   if(mid)pad(m.Canvas,[s*.384,.764,1.69],[.75,.027,.35],.012);
  }
  pad(m.Pearl,[0,.635,-2.81],[2.02,.31,.71],.094);
  pad(m.Ivory,[0,1.05,-3.076],[2.08,.54,.184],.09,[-.13,0,0]);
  for(let i=-1;i<=1;i++){
   pad(m.Ivory,[i*.66,.852,-2.74],[.65,.138,.629],.067);
   if(fine)pad(m.Ivory,[i*.66,1.129,-2.956],[.648,.328,.11],.054,[-.13,0,0]);
  }
  pad(m.Canvas,[0,1.302,-3.101],[2.03,.067,.189],.031);
  // Transom, separate swim platforms, twin hinged powerheads.
  pad(m.Pearl,[0,.47,-3.46],[2.28,.697,.208],.093);
  for(const s of [-1,1]){
   pad(m.Pearl,[s*.99,.315,-3.853],[.58,.22,.925],.105);
   pad(m.Teak,[s*.99,.434,-3.85],[.504,.029,.83],.014);
   pad(m.Graphite,[s*.409,.294,-3.668],[.425,.57,.255],.082);
   if(mid){
    bar(m.Steel,[s*.409,.46,-3.75],[s*.409,.059,-3.936],.06);
    bar(m.Aluminium,[s*.409,.1,-3.708],[s*.409,.454,-3.978],.035);
    bar(m.Steel,[s*.16,.526,-3.754],[s*.68,.526,-3.754],.025);
   }
   const motor=group('Drive'+s,s*.409,.385,-3.797);
   const cowl=group('Cowl'+s,0,0,0,motor);
   if(mid){
    // Loft superelliptic stations around the power head, tapering to the intake.
    const stations=[[.11,.64],[.17,.89],[.24,.97],[.39,1],[.57,.985],[.67,.95],[.77,.79],[.813,.55],[.839,.22],[.843,0]];
    const curve=x=>Math.sign(x)*Math.pow(Math.abs(x),.61);
    surface(m.Graphite,round*2,stations.length-1,(u,v)=>{
     const [y,r]=stations[Math.round(v*(stations.length-1))],a=u*2*PI;
     return [.296*r*curve(Math.sin(a)),y,-.145-y*.135+.382*r*curve(Math.cos(a))];
    },false,cowl);
    for(const flank of [-1,1]){
     bar(m.Steel,[.29*flank,.369,-.332],[.29*flank,.461,-.018],.009,cowl);
     bar(m.Atlantic,[.29*flank,.341,-.332],[.29*flank,.436,-.018],.014,cowl);
    }
   }else pad(m.Graphite,[0,.387,-.199],[.592,.91,.712],.241,[-.12,0,0],cowl);
   pad(m.Atlantic,[0,.102,-.176],[.57,.262,.676],.116,undefined,cowl);
   pad(m.Steel,[0,.194,-.187],[.594,.029,.689],.014,undefined,cowl);
   if(mid){
    pad(m.Rubber,[0,.617,-.548],[.375,.15,.068],.032,[-.12,0,0],cowl);
    for(let j=0;j<4;j++)pad(m.Aluminium,[0,.575+j*.031,-.59],[.303,.009,.016],.004,undefined,cowl);
    pad(m.Steel,[0,.428,-.578],[.158,.052,.012],.005,undefined,cowl);
   }
   oval(m.Graphite,[0,-.449,-.202],[.118,.585,.235],motor);
   pad(m.Graphite,[0,-.591,-.218],[.354,.042,.52],.019,undefined,motor);
   bar(m.Graphite,[0,-.823,-.493],[0,-.823,.143],.101,motor,.034);
   const prop=group('Prop'+s,0,-.823,-.502,motor);
   bar(m.Steel,[0,0,-.1],[0,0,.044],.061,prop);
   for(let j=0;j<3;j++){
    const a=2*PI*j/3;
    oval(m.Aluminium,[.112*Math.sin(a),.112*Math.cos(a),-.043],[.074,.118,.026],prop,[.52,.15,-a]);
   }
  }
  group('Driver deck anchor',0,.486,-.38);
  pad(m.Pearl,[0,.938,.596],[1.284,.922,.695],.148);
  pad(m.Graphite,[0,1.509,.598],[1.369,.447,.713],.114,[-.146,0,0]);
  pad(m.Rubber,[0,1.711,.697],[1.304,.153,.609],.076);
  pad(m.Graphite,[0,1.778,.357],[1.063,.366,.105],.049,[.33,0,0]);
  group('Chart display surface',0,1.798,.298).rotation.x=.33;
  bar(m.Steel,[0,1.635,.318],[0,1.635,.064],.06);
  const wheel=group('Turning ship helm',0,1.638,.051);
  rim(m.Rubber,[0,0,0],.173,.0165,undefined,wheel);
  for(let i=0;i<12;i++){
   const a=i*PI/6;
   group('Socket'+i,.173*Math.sin(a),.173*Math.cos(a),0,wheel);
   if(fine&&i%2===0){
    const x=.032*Math.sin(a),y=.032*Math.cos(a);
    bar(m.Steel,[x,y,-.049],[x,y,-.042],.005,wheel);
    bar(m.Rubber,[x,y,-.05],[x,y,-.049],.002,wheel);
   }
  }
  if(fine){
   for(let i=0;i<12;i++){
    const a=i*PI/6;
    bar(m.Steel,[.582+.04*Math.cos(a),1.42+.04*Math.sin(a),.234],[.582+.04*Math.cos(a),1.42+.04*Math.sin(a),.212],.004);
   }
   for(const s of [-1,1]){
    for(let j=0;j<6;j++)bar(m.Steel,[s*.706,1.68+j*.095,.427-j*.03],[s*.733,1.68+j*.095,.427-j*.03],.007);
    pipe(m.Rubber,[[s*.64,.43,-3.54],[s*.76,.62,-3.69],[s*.63,.55,-3.81],[s*.45,.51,-3.88]],.021);
   }
  }
  for(let j=0;j<3;j++){
   const a=PI*(1+2*j/3);
   bar(m.Steel,[0,0,0],[.161*Math.sin(a),.161*Math.cos(a),0],.025,wheel,.013);
  }
  bar(m.Steel,[0,0,-.038],[0,0,.046],.054,wheel);
  bar(m.Graphite,[0,0,-.044],[0,0,-.038],.041,wheel);
  const lever=group('Throttle',-.337,1.447,.077);
  bar(m.Steel,[0,0,0],[0,.205,-.078],.016,lever);
  pad(m.Rubber,[0,.21,-.078],[.069,.045,.092],.021,undefined,lever);
  pad(m.Aluminium,[-.337,1.444,.124],[.16,.073,.25],.031);
  if(mid){
   for(let i=0;i<5;i++)pad(i===0?m.Port:m.LED,[.222+i*.052,1.536,.196],[.031,.04,.023],.009);
   bar(m.Steel,[.495,1.52,.218],[.495,1.52,.16],.039);
   pad(m.Rubber,[.495,1.52,.14],[.018,.062,.052],.007);
   pad(m.Rubber,[.326,1.35,.216],[.345,.148,.115],.035);
   for(let j=0;j<4;j++)bar(m.Aluminium,[.312,1.311+.02*j,.155],[.433,1.311+.02*j,.155],.004);
   pad(m.LED,[.233,1.347,.155],[.1,.052,.015],.007);
   const hatch=group('Locker',-.47,.955,.226);
   pad(m.Pearl,[.47,0,0],[.94,.56,.068],.028,undefined,hatch);
   bar(m.Steel,[.35,.178,-.055],[.59,.178,-.055],.014,hatch);
   for(const x of [.35,.59])bar(m.Steel,[x,.178,-.055],[x,.178,0],.012,hatch);

  }
  // Laminated screen with wraparound returns and polished cap.
  const glass=(u,v,d=0)=>[.708*Math.sin((u-.5)*PI),1.63+.607*v,.44+(.529+d)*Math.cos((u-.5)*PI)-v*.19];
  for(const d of [0,.011])surface(m.Glass,steps,2,(u,v)=>glass(u,v,d),d>0);
  for(const y of [0,1])pipe(y?m.Steel:m.Rubber,Array.from({length:13},(_,i)=>glass(i/12,y)),.022,g,steps);
  for(const x of [0,1])bar(m.Steel,glass(x,0),glass(x,1),.023);
  // Cambered canvas Bimini and anchors, open at the pilot's sides.
  if(fine){
   // Twin piping seams on each lounger, aft bolster and double-stitched helm grip.
   for(const s of [-1,1]){
    for(const x of [.083,.674])bar(m.Cord,[s*x,.798,1.92],[s*x,.798,2.989],.003);
    pipe(m.Cord,[[s*.635,1.145,-1.68],[s*.662,1.45,-1.667],[s*.81,1.459,-1.665],[s*.958,1.45,-1.667],[s*.988,1.145,-1.68]],.005);
   }
   if(close)for(let j=0;j<54;j++){
    const a=j*PI/27;
    bar(m.Cord,[.173*Math.sin(a),.173*Math.cos(a),-.016],[.173*Math.sin(a+.055),.173*Math.cos(a+.055),-.016],.001,wheel);
   }
  }
  const arch=(u,v)=>[(u-.5)*2.14,2.614-.129*(2*u-1)**2-.028*(2*v-1)**2,v*2.12-1.23];
  surface(m.Canvas,round,5,arch,true);surface(m.Canvas,round,5,(u,v)=>{const p=arch(u,v);p[1]-=.037;return p});
  for(const t of [0,1])pipe(m.Aluminium,Array.from({length:9},(_,i)=>arch(i/8,t)),.022);
  for(const s of [-1,1]){
   bar(m.Steel,[s*1.028,.486,.282],[s*1.052,2.467,.844],.033);
   bar(m.Steel,[s*1.027,.486,-.746],[s*1.052,2.467,-1.17],.033);
   bar(m.Aluminium,[s*1.054,2.468,-1.225],[s*1.054,2.468,.89],.027);
   if(mid){
    for(const Z of [-.746,.282])pad(m.Aluminium,[s*1.027,.502,Z],[.152,.054,.152],.022);
    bar(m.Steel,[s*.959,1.968,.706],[s*1.054,2.468,-.001],.016);
    bar(m.Steel,[s*1.054,2.468,-.001],[s*1.033,1.922,-1.044],.016);
    oval(m.Deck,[s*.826,2.477,.477],[.047,.021,.069]);
    pad(m.Deck,[s*1.137,.659,-1.274],[.036,.046,.39],.016);
    pad(m.LED,[s*.951,.18,-4.262],[.153,.052,.058],.017);
   }
  }
  if(mid){
   const ringPos=[1.225,1.144,-2.102];
   rim(m.Amber,ringPos,.253,.067,[0,PI/2,0]);
   for(let j=0;j<4;j++)rim(m.Ivory,ringPos,.254,.069,[0,PI/2,j*PI/2],g,.31);
   for(const s of [-1,1]){
    pad(m.Pearl,[s*.81,.71,-1.42],[.41,.454,.837],.068);
    pad(m.Ivory,[s*.81,.982,-1.438],[.431,.145,.823],.066);
    pad(m.Ivory,[s*.81,1.232,-1.771],[.448,.528,.16],.07,[-.12,0,0]);
    rim(m.Steel,[s*1.212,.899,-.967],.047,.008,[PI/2,0,0]);
    bar(m.Rubber,[s*1.212,.89,-.967],[s*1.212,.897,-.967],.047);
    bar(m.Steel,[s*1.161,.859,-2.57],[s*1.17,1.217,-2.706],.043);
    bar(m.Rubber,[s*1.17,1.214,-2.706],[s*1.17,1.221,-2.71],.034);
    pad(m.Amber,[s*.687,.673,-2.36],[.36,.319,.096],.048);
    for(const j of [-1,1])pad(m.Rubber,[s*.687+j*.088,.673,-2.354],[.041,.31,.115],.015);
    bar(m.LED,[s*.69,2.549,.774],[s*.69,2.594,.782],.051);
   }
   bar(m.Steel,[0,2.604,.68],[0,2.725,.68],.042);
   bar(m.Graphite,[0,2.731,.558],[0,2.731,.825],.084);
   bar(m.Deck,[0,2.731,.825],[0,2.731,.838],.073);
   bar(m.Steel,[-.858,2.51,-1],[-.858,3.032,-1.189],.012,g,.005);
   bar(m.Steel,[0,1.263,-3.14],[0,1.991,-3.14],.015);
   oval(m.Deck,[0,1.995,-3.14],[.04,.05,.04]);
   const pennant=group('Pennant',0,1.915,-3.14);
   for(const side of [-1,1]){
    const geo=new T.PlaneGeometry(.48,.32,24,6),a=geo.attributes.position;
    for(let i=0;i<a.count;i++){
     const u=.5+side*a.getX(i)/.48;
     a.setXYZ(i,.042*u*Math.sin(8*u+a.getY(i)*4),a.getY(i)-.16,-.48*u);
    }
    geo.computeVertexNormals();
    if(!m.Saudi){
     const map=typeof document==='undefined'?null:new T.TextureLoader().load('./assets/saudi-flag.svg');
     if(map)map.encoding=T.sRGBEncoding;
     m.Saudi=new T.MeshStandardMaterial({map,roughness:.89,name:'Saudi'});
    }
    const flag=new T.Mesh(geo,m.Saudi);flag.name='Flag'+side;pennant.add(flag);
   }
   const ladder=group('Ladder',-.963,.444,-4.217);
   for(const s of [-1,1])bar(m.Steel,[s*.163,0,0],[s*.163,-.84,0],.02,ladder);
   for(let j=0;j<4;j++)bar(m.Steel,[-.167,-.21*j,0],[.167,-.21*j,0],.022,ladder);
   // Roller, shank, two flukes and short chain.
   bar(m.Steel,[0,1.14,4.027],[0,.66,4.304],.025);
   for(const s of [-1,1])bar(m.Aluminium,[0,.702,4.304],[s*.193,.786,4.265],.033,g,.061);
   pad(m.Pearl,[0,1.047,3.411],[.508,.096,.542],.047);
   bar(m.Steel,[0,1.066,3.33],[0,1.154,3.33],.084);
   for(let j=0;j<(fine?18:6);j++)rim(m.Steel,[0,1.143,3.36+j*(fine?.04:.117)],.026,.007,[PI/2*(j%2),PI/2,0]);
   if(fine){
    for(let j=0;j<5;j++)rim(m.Cord,[-.686,.517+.025*j,1.288],.172,.015,[PI/2,0,0]);
    pipe(m.Cord,[[-.86,.59,1.28],[-1,.53,1.1],[-1.137,.803,.887],[-1.198,.98,.65]],.014);
    for(const s of [-1,1]){
     for(let i=0;i<6;i++)pad(m.Rubber,[s*.857,.499,-2.074+i*.03],[.121,.012,.014],.005);
     for(let j=0;j<3;j++)bar(m.Steel,[s*.367,.871+j*.101,.182],[s*.367,.871+j*.101,.192],.012);
    }
   }
  }
  for(const {mat,parent,xyz,norm,uv,idx} of buckets.values()){
   const geo=new T.BufferGeometry();geo.setIndex(idx);
   for(const [name,v,d] of [['position',xyz,3],['normal',norm,3],['uv',uv,2]])geo.setAttribute(name,new T.Float32BufferAttribute(v,d));
   geo.setAttribute('uv2',geo.attributes.uv);
   const o=new T.Mesh(geo,mat);o.castShadow=mid&&!mat.transparent;o.receiveShadow=true;o.name=mat.name;
   o.userData.noSnow=true;parent.add(o);
  }
  return templates[level]=g;
 }
 function load(T,renderer,mode){
  const lib=library(T),size=G.frontierMobile||mode==='low'?1024:mode==='ultra'?4096:2048;
  if(!lib.streaming&&T.GLTFLoader&&!G.frontierMobile&&mode!=='low'){
   lib.streaming=true;
   model(T,0);
   new T.GLTFLoader().load('./assets/marine/Sahl.glb',asset=>{
    const root=asset.scene.children[0];
    root.traverse(o=>{
     if(o.name==='Turning_ship_helm')o.name='Turning ship helm';
     if(o.name==='Chart_display_surface')o.name='Chart display surface';
     if(o.name==='Driver_deck_anchor')o.name='Driver deck anchor';
     if(!o.isMesh)return;
     const mat=lib.paint[o.material.name];
     if(mat){o.material.dispose();o.material=mat}
     const uv=o.geometry.attributes.uv;
     if(uv)o.geometry.setAttribute('uv2',uv)
     o.castShadow=!o.material.transparent;o.receiveShadow=true;
    });
    if(root.getObjectByName('Turning ship helm')&&root.getObjectByName('Chart display surface'))lib.templates[0]=lib.asset=root;
   });
  }
  if(lib.size===size)return;
  lib.size=size;
  const names=['color','normal','surface'];
  async function textures(){
   const basis=T.BasisTextureLoader&&new T.BasisTextureLoader().setTranscoderPath('./vendor/basis/').setWorkerLimit(1);
   const partial=[];
   if(basis)try{
    basis.detectSupport(renderer);
    const maps=partial;
    for(const name of names)maps.push(await basis.loadAsync('./assets/marine/'+name+size+'.basis'));
    return maps;
   }catch(e){partial.forEach(m=>m.dispose());console.warn('Marine textures using WebP',e.message)}
   finally{basis.dispose()}
   return Promise.all(names.map(k=>new T.TextureLoader().loadAsync('./assets/marine/'+k+'.webp')));
  }
  textures().then(maps=>{
   if(lib.size!==size){maps.forEach(m=>m.dispose());return}
   maps[0].encoding=T.sRGBEncoding;
   for(const map of maps){map.flipY=false;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());map.needsUpdate=true}
   for(const [m,i] of lib.tiles){
    m.map=maps[0];m.normalMap=maps[1];m.aoMap=m.roughnessMap=maps[2];m.normalScale.setScalar(i===1?.67:i===0?.54:.26);
    if(i===3)m.metalnessMap=maps[2];
    m.needsUpdate=true;
   }
   lib.maps?.forEach(m=>m.dispose());lib.maps=maps;
  }).catch(()=>{lib.size=0});
 }
 function tier(T,b,n){
  const source=model(T,n);if(b.source===source)return;b.source=source;
  if(b.body)b.g.remove(b.body);
  const body=b.body=source.clone(true);b.g.add(body);b.tier=n;
  b.helm=body.getObjectByName('Turning ship helm');
  b.parts={};for(const id of ['Locker','Throttle','Pennant','Ladder','Prop1','Prop-1','Drive1','Drive-1','Cowl1','Cowl-1'])b.parts[id]=body.getObjectByName(id);
  if(b.monitor)body.getObjectByName('Chart display surface').add(b.monitor);
 }
 function create(T,doc,spec,routeCapable){
  const g=new T.Group();g.name='Sahl 85';
  const proto={spec,driverY:.486,driverZ:-.38,deckY:.482,helmRadius:.173,materials:library(T).paint};
  const b={g,proto,kind:'boat',routeCapable,length:spec.length,beam:spec.beam,deckY:proto.deckY,speed:0,steering:0,assist:null,cameraMode:'chase',
   rpm:0,temp:27,fuel:100,power:0,run:true,ignition:1,bank:0,pitch:0,heave:0,yawRate:0,wet:0,screenAt:-1};
  const c=doc?.createElement?.('canvas');
  if(c?.getContext){
   c.width=768;c.height=210;b.ctx=c.getContext('2d');b.map=new T.CanvasTexture(c);b.map.encoding=T.sRGBEncoding;
   b.monitor=new T.Mesh(new T.PlaneGeometry(.976,.272),new T.MeshBasicMaterial({map:b.map,toneMapped:false}));
   b.monitor.rotation.y=Math.PI;b.monitor.userData.noSnow=true;
  }
  tier(T,b,doc?3:1);
  return b;
 }
 G.MarineCraft={library,model,create,tier,load};
})(typeof window==='undefined'?globalThis:window);
