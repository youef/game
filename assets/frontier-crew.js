// The lobby, local player and peers use the same articulated explorers.
(function(){
 const profiles=[
  {id:'rakan',name:'عز',en:'Ezz',role:'دليل الصحراء',title:'Dune scout',color:'#ffb638',vest:0xe89331,shorts:0x202d44,scarf:0xcc4822,skin:0xc5794c,hair:0x35231e},
  {id:'nawaf',name:'زياد',en:'Ziyad',role:'رحّال الواحة',title:'Oasis ranger',color:'#5be0c3',vest:0x40786b,shorts:0xd7c49e,scarf:0x095352,skin:0xd38a55,hair:0x201b22},
  {id:'mazin',name:'فواز',en:'Fawaz',role:'كشّاف الليل',title:'Night tracker',color:'#c196ff',vest:0x8242a5,shorts:0x241f32,scarf:0x552a82,skin:0x995230,hair:0x171523},
  {id:'yusuf',name:'يوسف',en:'Yusuf',role:'رحّال الشمال',title:'Northern explorer',color:'#e3ceb1',vest:0x82786d,shorts:0x2d2830,scarf:0xedece6,skin:0xd18b60,hair:0x201815}
 ];
 const outfits={
  original:{ar:'الأصلية',en:'Original',shirt:0x252936,vest:true,scarf:true},
  najd:{ar:'ثوب أبيض',en:'Pearl thobe',thobe:true,shirt:0xf8f6ef,headwear:'shemagh'},
  nafood:{ar:'ثوب رملي',en:'Sand thobe',thobe:true,shirt:0xbb9770,headwear:'ghutra'},
  midnight:{ar:'ثوب كحلي',en:'Midnight thobe',thobe:true,shirt:0x233349,headwear:'shemagh'},
  desert:{ar:'الصحراء',en:'Desert',accent:0xb38446,shirt:0xbc935e,shorts:0x644938,pants:true,scarf:true},
  forest:{ar:'الغابة',en:'Forest',accent:0x4d713e,shirt:0x2e4334,shorts:0x313930,vest:true,sleeves:true},
  arctic:{ar:'الثلج',en:'Arctic',accent:0xe2effb,shirt:0xabc8df,shorts:0x52677d,vest:true,scarf:true,sleeves:true,pants:true},
  night:{ar:'الليل',en:'Night',accent:0x293449,shirt:0x181f31,shorts:0x182031,sleeves:true,pants:true},
  travel:{ar:'مسافر أنيق',en:'Weekend traveler',accent:0x807b71,shirt:0xd8c7b1,shorts:0x3b5366,sleeves:true,pants:true,bottom:'denim',fabric:'twill'},
  formal:{ar:'زي الضيافة',en:'Civilian hospitality',accent:0xb4a16e,shirt:0xf1efe5,shorts:0x24364a,sleeves:true,pants:true,bottom:'cargo',fabric:'cotton'},
  workwear:{ar:'زي العمل الميداني',en:'Everyday workwear',accent:0x6b6c51,shirt:0x546253,shorts:0x3e4542,sleeves:true,pants:true,bottom:'cargo',fabric:'twill',vest:true},
  qafarstreet:{ar:'قفار ستريت',en:'QAFAR Street',top:'qafartee',shirt:0x232326,shorts:0x252a30,bottom:'qafarjeans',pants:true,headwear:'qafarcap',fabric:'twill'},
  saudiunder:{ar:'الزي السعودي الداخلي',en:'Saudi underlayers',top:'undershirt',shirt:0xf8f6ef,shorts:0xf8f6ef,bottom:'sirwal',pants:true,headwear:'off'},
  winterwool:{ar:'الصوف الشتوي',en:'Winter wool',accent:0x55616b,shirt:0xadb9bc,shorts:0x333e4b,sleeves:true,pants:true,bottom:'denim',fabric:'wool',scarf:true}
 };
 const isOutfit=id=>typeof id==='string'&&Object.prototype.hasOwnProperty.call(outfits,id);
 const actors=new WeakMap(),designs=new Map();
 let ghutraWeave;
 function whiteWeave(){if(ghutraWeave)return ghutraWeave;const T=window.THREE,n=256,pixels=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const a=Math.max(0,Math.min(1,.92+.04*Math.cos(x*Math.PI/8)*Math.cos(y*Math.PI/8)+.016*Math.sin(x*Math.PI/2)));const i=(y*n+x)*4;pixels[i]=pixels[i+1]=Math.round(a*255);pixels[i+2]=Math.round(Math.min(1,a*1.025)*255);pixels[i+3]=255;}const tex=ghutraWeave=new T.DataTexture(pixels,n,n,T.RGBAFormat);tex.name='Yusuf white woven cotton';tex.encoding=T.sRGBEncoding;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex}
 const sides=[-1,1],tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x));
 // Rest coordinates in millimetres, looking along +Z. Limb frames have local +Y
 // pointing down the limb so a positive pitch moves the limb forward.
 const joints=[['Root',null,0,0,0],['Body','Root',0,906,0],['Head','Body',0,1446,0]];
 for(const s of sides){
  const k=s>0?'.L':'.R';
  joints.push(['Arm'+k,'Body',s*212,1350,0],['Forearm'+k,'Arm'+k,s*267,1070,-8],
   ['Hand'+k,'Forearm'+k,s*281,833,32],['Thigh'+k,'Root',s*97,906,0],
   ['Shin'+k,'Thigh'+k,s*123,490,12],['Foot'+k,'Shin'+k,s*140,125,0]);
 }
 // The face joints follow all 15 gameplay bones in the exported skins.
 for(const side of ['.R','.L']){
  for(const name of ['eye','orbicularis03','orbicularis04'])
   joints.push([name+side,'Head',side==='.R'?-31:31,1588,91]);
 }
 const index=Object.fromEntries(joints.map(([name],i)=>[name,i]));
 const rest=Object.fromEntries(joints.map(([name,,x,y,z])=>[name,[x,y,z]]));
 function rig(){
  const T=window.THREE,root=new T.Group(),bones=[];
  for(const [name,parent,x,y,z] of joints){
   const bone=new T.Bone(),up=parent?bones[index[parent]]:root;
   bone.name=name;up.add(bone);
   const [a,b,c]=rest[parent]||[0,0,0];
   const sign=/^(Arm|Forearm|Thigh|Shin)/.test(parent)?-1:1;
   bone.position.set(sign*(x-a)*.001,sign*(y-b)*.001,(z-c)*.001);
   if(/^(Thigh|Arm)/.test(name))bone.rotation.z=Math.PI;
   bones.push(bone);
  }
  root.updateMatrixWorld(true);
  actors.set(root,{bones,skeleton:new T.Skeleton(bones),pieces:{},gear:{}});
  return root;
 }

 // Build one indexed buffer per independently switchable layer. Details such
 // as laces, locks of hair and stitches add triangles, not extra draw calls.
 const pow=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
 function build(p,gearOnly){
  const T=window.THREE,night=p.id==='mazin',oasis=p.id==='nawaf',dune=p.id==='rakan';
  const bins={},palette=new Map();
  const skin=p.skin,hair=p.hair,leather=night?0x322835:0x603923,dark=0x231e21,
   edge=night?0x482657:oasis?0x234541:0x824421,ink=0x1e222b,strap=night?0x302533:0x4b3228,
   piping=night?0xbf72fd:oasis?0xb9c6a1:0xffc264,brass=0xcf9d63,cloth=p.shorts,
   sole=0x272327,boot=night?0x423244:0x855233,laces=night?0xc676ff:0xe6af6e;
  let layer,boneA,boneB,at,fade;
  function use(key,bone='Body',next=bone,joint=0,radius=1){
   layer=bins[key]||(bins[key]={v:[],color:[],index:[],skin:[],weight:[],uv:[]});
   boneA=index[bone];boneB=index[next];at=joint;fade=radius;
  }
  function vertex(x,y,z,color,occlusion=1){
   let rgb=palette.get(color);
   if(!rgb){rgb=new T.Color(color).convertSRGBToLinear();palette.set(color,rgb)}
   const f=boneA===boneB?0:clamp(.5+(at-y)/(fade*2)),w=f*f*(3-2*f);
   layer.v.push(x*.001,y*.001,z*.001);
   layer.color.push(rgb.r*occlusion,rgb.g*occlusion,rgb.b*occlusion);
   layer.skin.push(boneA,boneB,0,0);layer.weight.push(1-w,w,0,0);
   layer.uv.push((x+.47*z)/520,(y-.38*z)/520);
  }
  function quad(a,b,c,d){layer.index.push(a,b,c,a,c,d)}
  // Rings: height, horizontal and depth radii, x/z offset, ambient shade.
  // Partial arcs leave an opening for the front of the field jacket.
  function loft(color,rows,n=16,e=1,modify=null,start=0,span=tau){
   const closed=span===tau,cols=n+(closed?0:1);
   let last=-1;
   for(const [y,w,d,x=0,z=0,shade=1] of rows){
    const base=layer.v.length/3;
    for(let i=0;i<cols;i++){
     const a=start+i*span/n;
     let pt=[x+w*pow(Math.sin(a),e),y,z+d*pow(Math.cos(a),e),color,shade];
     if(modify)modify(pt,a,i);
     vertex(...pt);
     if(last>=0&&i<n){
      const j=(i+1)%cols;
      quad(last+i,last+j,base+j,base+i);
     }
    }
    last=base;
   }
  }
  function oval(color,x,y,z,w,h,d,n=12,m=8,tilt=0,shade=1){
   const rings=[];
   for(let i=0;i<=m;i++){
    const a=(i/m-.5)*Math.PI,r=Math.max(.001,Math.cos(a));
    rings.push([y+h*Math.sin(a),w*r,d*r,x,z,shade*(.9+.1*Math.sin(a))]);
   }
   loft(color,rings,n,1,tilt?pt=>{const u=pt[0]-x,v=pt[1]-y;pt[0]=x+u*Math.cos(tilt)-v*Math.sin(tilt);pt[1]=y+v*Math.cos(tilt)+u*Math.sin(tilt)}:null);
  }
  // Bevelled panels. Dimensions are half extents, yaw follows the surface.
  function pad(color,x,y,z,w,h,d,yaw=0,tilt=0,shade=1){
   const b=Math.min(w,h,d)*.38;
   loft(color,[[y-h,.01,.01,x,z,.5*shade],[y-h,w-b,d-b,x,z,.72*shade],
    [y-h+b,w,d,x,z,.92*shade],[y+h-b,w,d,x,z,shade],[y+h,w-b,d-b,x,z,shade],[y+h,.01,.01,x,z,shade]],12,.32,
    yaw||tilt?pt=>{
     const u=pt[0]-x,v=pt[1]-y,t=pt[2]-z,q=u*Math.cos(tilt)-v*Math.sin(tilt);
     pt[0]=x+q*Math.cos(yaw)+t*Math.sin(yaw);pt[1]=y+u*Math.sin(tilt)+v*Math.cos(tilt);
     pt[2]=z+t*Math.cos(yaw)-q*Math.sin(yaw);
    }:null);
  }
  // Parallel-transport a frame along each curved seam, tapered strand or cable.
  function tube(color,path,r,n=7){
   const points=path.map(q=>new T.Vector3(...q)),v=new T.Vector3(),u=new T.Vector3(),t=new T.Vector3();
   let last=-1;
   for(let k=0;k<points.length;k++){
    const q=points[k],radius=path[k][3]??r;
    t.subVectors(points[Math.min(k+1,points.length-1)],points[Math.max(0,k-1)]).normalize();
    if(!k)u.set(0,0,1);
    if(Math.abs(t.dot(u))>.98)u.set(0,1,0);
    v.crossVectors(t,u).normalize();u.crossVectors(v,t).normalize();
    const base=layer.v.length/3;
    for(let i=0;i<n;i++){
     const a=i*tau/n,f=Math.cos(a)*radius,g=Math.sin(a)*radius;
     vertex(q.x+u.x*f+v.x*g,q.y+u.y*f+v.y*g,q.z+u.z*f+v.z*g,color,.93+.07*Math.cos(a));
     const j=(i+1)%n;
     if(last>=0)quad(last+i,last+j,base+j,base+i);
    }
    last=base;
   }
  }
  function line(color,start,end,r){tube(color,[start,end],r,6)}
  function rim(color,x,y,z,w,h,r,n=20){
   const points=[];
   for(let i=0;i<=n;i++)points.push([x+w*Math.cos(i*tau/n),y+h*Math.sin(i*tau/n),z]);
   tube(color,points,r);
  }

  if(!gearOnly){
  // Keep a built-in body for failed downloads.
  use('skin','Head','Body',1446,50);
  loft(skin,[[1330,83,74],[1390,69,70,0,0,.65],[1445,60,64,0,-1,.47],[1500,67,73,0,-5,.57]],20);
  for(const s of sides){
   const k=s>0?'.L':'.R';
   use('skin','Thigh'+k,'Shin'+k,490,71);
   loft(skin,[[135,37,37,s*140,0,.55],[215,36,41,s*139,-6,.85],[270,41,46,s*138,-10],
    [341,53,60,s*135,-10],[384,56,63,s*132,-6],[433,49,51,s*129,3],
    [467,48,53,s*125,12,.9],[489,52,55,s*123,16,.95],[513,53,57,s*121,12],
    [555,62,66,s*117,10,.77],[631,73,79,s*114,9,.6],[766,76,82,s*109,0]],16);
   use('skin','Arm'+k,'Forearm'+k,1070,63);
   loft(skin,[[810,33,30,s*281,32,.54],[850,35,33,s*282,30,.73],[897,38,36,s*282,22,.88],
    [964,50,48,s*281,12],[1004,52,52,s*278,4],[1041,45,45,s*272,-4],
    [1067,43,45,s*267,-9,.93],[1093,44,47,s*262,-6],[1128,50,57,s*256,5],
    [1181,night?52:59,night?58:66,s*249,7],[1226,55,66,s*241,1,.92],[1250,57,66,s*236,0],
    [1300,70,79,s*224,-1],[1341,73,78,s*212,-1],[1375,59,68,s*202,0],
    [1396,33,50,s*188,0],[1401,1,1,s*180,0]],18);
   if(night){
    use('cloth','Arm'+k);
    loft(ink,[[1140,57,65,s*254,3],[1165,63,72,s*250,5],[1180,61,71,s*249,4,.7],
     [1190,62,73,s*247,3],[1204,60,74,s*243,2],[1245,66,76,s*236,1],[1300,75,86,s*224,0],
     [1345,81,89,s*212,0],[1386,56,72,s*198],[1403,25,46,s*175],[1406,1,1,s*170]],18);
   }
   // Split leather gloves with exposed fingers and articulated cuffs.
   use('cloth','Forearm'+k);
   loft(dark,[[819,42,41,s*281,33],[829,46,46,s*281,32],[866,45,44,s*282,26],[873,41,40,s*282,24]],14);
   pad(leather,s*283,848,68,31,12,5);
   pad(brass,s*300,848,74,6,8,3);
   use('cloth','Hand'+k);
   oval(ink,s*284,779,40,47,69,53);
   pad(oasis?0x42665a:leather,s*324,783,40,10,34,39);
   for(let j=0;j<4;j++){
    const z=5+23*j,y=731+Math.abs(1.4-j)*7;
    oval(ink,s*292,y+14,z,31,29,15,9,6);
    oval(skin,s*276,y-4,z,24,23,13,9,6,s*-.28);
   }
   oval(ink,s*260,777,83,22,40,21,10,7,-s*.58);
   oval(skin,s*244,750,84,16,20,16,10,6,-s*.58);

   // Cargo shorts with folded hems, strapped pockets and a contrast panel.
   use('cloth','Root','Thigh'+k,871,64);
   loft(cloth,[[567,80,85,s*117,8,.56],[582,87,90,s*117,8],[601,86,94,s*116,8,.85],
    [633,85,95,s*114,7],[690,87,98,s*111,4],[721,93,107,s*108,1,.78],
    [748,90,109,s*106,-1],[800,98,119,s*104,-3],[864,100,120,s*97,0,.84],
    [916,75,101,s*95,0],[938,56,84,s*93,0]],18,.84);
   loft(cloth,[[561,81,89,s*117,6,.62],[567,94,98,s*117,6],[601,92,101,s*117,7,1.18],
    [608,88,99,s*117,7,.68],[608,79,83,s*117,7,.55]],16,.77);
   const pocket=oasis?0xc6ac8d:night?0x302b3b:0x2a3345;
   pad(pocket,s*193,729,37,51,75,22,s*1.21,-s*.08);
   pad(oasis?0xe3cfaf:leather,s*204,772,43,56,24,20,s*1.21,-s*.08);
   pad(strap,s*223,743,49,10,22,6,s*1.21);
   oval(brass,s*229,745,51,4,6,5,8,4);
   if(dune)loft(strap,[[646,89,101,s*114,8],[674,91,103,s*113,6]],16,.82);

   // The entire boot is attached to the foot including both contact patches.
   use('cloth','Shin'+k,'Foot'+k,169,50);
   loft(ink,[[130,43,46,s*140],[197,43,45,s*140,-5],[236,44,48,s*138,-8],[241,41,43,s*138,-8]],14);
   use('cloth','Foot'+k);
   const x=s*140;
   loft(sole,[[0,64,122,x,53,.6],[7,74,133,x,53],[29,76,134,x,53],[42,75,132,x,53],[46,62,123,x,53]],20,.64);
   loft(boot,[[37,73,131,x,53,.69],[53,73,130,x,53],[79,69,124,x,52],[96,64,109,x,40],
    [107,60,91,x,22],[132,58,70,x,6],[174,59,65,x,-2],[190,60,66,x,-3],[194,48,58,x,-4]],20,.72);
   loft(dark,[[161,61,66,x,-2,.68],[168,66,69,x,-3],[192,65,68,x,-4],[198,56,61,x,-5],[197,39,36,x,-5],[176,1,1,x,-5,.5]],16,.82);
   oval(leather,x,57,140,70,31,48,14,6);
   pad(boot,x,143,73,34,59,12,0,0,.81);
   for(let j=0;j<4;j++){
    const y=97+j*20,z=115-29*Math.min(1,j*.79);
    for(const d of sides){
     oval(brass,x+35*d,y,z-4,8,8,6,7,4);
     line(laces,[x+35*d,y,z],[x-35*d,y+14,z-(j?3:20)],3.6);
    }
   }
   for(const d of sides)for(let j=0;j<4;j++)pad(sole,x+66*d,12,-30+j*47,10,10,12);
  }

  use('cloth','Root');
  loft(cloth,[[785,87,62],[803,157,94],[845,181,113],[914,168,114],[959,152,108]],22,.86);
  loft(strap,[[894,180,125],[899,183,128],[953,171,121],[959,166,119]],24,.86);
  pad(0xbca389,0,925,128,41,26,7);pad(leather,0,925,136,33,19,4);
  line(brass,[-33,925,141],[7,925,141],4);
  for(const s of sides){
   pad(leather,98*s,927,106,13,37,9,.44*s);
   pad(strap,s*169,899,52,34,54,38,s*.55);
   pad(edge,s*175,920,70,36,20,26,s*.55);
   oval(brass,s*184,909,94,7,7,5,8,5);
  }
  if(dune){
   use('cloth','Root','Thigh.R',856,62);
   for(const [z,h] of [[0,14],[8,11]]){
    tube(z?0x805032:leather,[[-201,786,48+z],[-167,809,109+z],[-109,834,132+z],
     [-52,872,137+z],[16,906,126+z]],h,9);
   }
  }
  use('cloth');
  loft(ink,[[911,143,101],[956,166,117,0,0,.8],[1000,148,107],[1096,142,104],[1170,167,118],
   [1260,189,123],[1320,197,114],[1364,187,100],[1396,112,85],[1410,60,64]],22,.87);
  }
  // Each opening is shaped around the sternum rather than a solid chest slab.
  use('vest');
  const hem=night?859:963;
  const panels=[[hem,185,139,0,0,.62],[hem+8,192,146],[hem+25,190,144,0,0,.87],
   [night?970:1009,180,134],[1088,168,129],[1160,183,136],[1228,195,146],
   [1282,202,146],[1330,206,137],[1370,199,118],[1399,161,99],[1411,100,86,0,0,.78]];
  function cut(pt,a){
   const gap=.13+.34*clamp((pt[1]-1160)/244);
   const u=(a/tau)*(tau-2*gap)+gap;
   const row=panels.find(q=>q[0]===pt[1]);
   pt[0]=row[1]*pow(Math.sin(u),.78);pt[2]=row[2]*pow(Math.cos(u),.78);
  }
  loft(0xffffff,panels,30,.78,cut,0,tau-1e-6);
  for(const s of sides){
   const trim=panels.map(([y,w,d])=>{
    const q=[0,y,0];cut(q,0);return [q[0]*s,y,q[2]];
   });
   use('webbing');
   tube(edge,trim,6);tube(brass,trim.map(([x,y,z])=>[x-4*s,y,z+4]),2.4,5);
   // Front bellows pockets, flap seams, press studs and shoulder buckles.
   for(const [x,y,z,w,h] of [[96,hem+86,125,57,63],[103,1226,129,43,47]]){
    if(night&&y===1226)continue;
    const a=s*.32;
    use('vest');
    pad(0xffffff,s*x,y,z,w,h,18,a,0,.79);
    pad(0xffffff,s*(x+4),y+h*.48,z+14,w+2,h*.39,11,a);
    use('webbing');
    oval(brass,(x+9)*s,y+h*.39,z+25,6,6,5,8,5);
    line(edge,[(x-w+6)*s,y-h+10,z+33],[(x+w-4)*s,y-h+10,z+3],1.7);
   }
   use(gearOnly?'straps':'webbing');
   const web=night?0x332839:oasis?0x493c32:strap;
   tube(web,[[s*151,1186,105,13],[s*152,1254,119],[s*148,1321,115],[s*144,1394,71],[s*137,1404,15],[s*135,1396,-67],[s*139,1336,-114],[s*111,1140,-138]],19,10);
   pad(0xafa397,150*s,1304,131,23,26,6,.43*s);
   pad(web,153*s,1304,137,16,19,5,.43*s);
   pad(0xb2a89c,155*s,1304,142,18,3,3,.43*s);
  }
  if(night){
   use('vest');
   loft(0xffffff,[[1310,122,130],[1380,111,103],[1440,128,126],[1464,145,142]],20,.78,null,.87,tau-1.74);
   use('webbing');tube(piping,[[-69,1325,137],[-99,1385,91],[-117,1462,98]],4);
   tube(piping,[[69,1325,137],[99,1385,91],[117,1462,98]],4);
  }
  if(!night||gearOnly){
   use('sash');
   const fold=(v,a)=>{v[1]-=(30*Math.cos(a)+14*Math.sin(a*2));v[2]+=13};
   loft(0xffffff,[[1328,98,108,0,0,.6],[1355,133,131],[1382,151,129,0,0,.82],
    [1399,153,126],[1420,141,124],[1449,136,113,0,0,.78],[1463,112,108],
    [1466,65,72,0,0,.68]],28,1,fold);
   tube(0xffffff,[[-133,1408,46],[-97,1370,111],[-31,1354,140],[38,1363,151],[104,1391,114],[136,1421,54]],16,10);
  }
  if(gearOnly){
   use('harness');
   pad(strap,0,1201,-114,108,138,30);
   // The light outfits carry the same pack without the field jacket.
   for(const s of sides){
    use('harness');
    tube(strap,[[105*s,1116,-144],[120*s,1129,-80],[147*s,1142,-14],[147*s,1156,33],[135*s,1206,76],
     [119*s,1266,108],[117*s,1314,92],[115*s,1370,50],[114*s,1401,-10],[116*s,1390,-68],[123*s,1324,-122],[106*s,1155,-145]],16,10);
    pad(0xaa997c,122*s,1268,119,21,21,5,.32*s);
    pad(strap,123*s,1268,124,15,16,5,.32*s);
    pad(0xbca784,124*s,1268,129,18,3,3,.32*s);
    // Separate trouser legs keep the knee bend free. The upper edge tucks
    // inside the shorts and the cuffs cover the tops of the trainers.
    const k=s>0?'.L':'.R';
    use('trousers','Thigh'+k,'Shin'+k,490,76);
    loft(0xffffff,[[179,41,48,145*s,-5,.63],[184,49,55,145*s,-5,.72],
     [206,49,55,145*s,-5],[212,45,53,145*s,-5,.72],[232,53,63,144*s,-6],
     [248,49,61,143*s,-6,.86],[344,61,73,135*s,-10],[391,64,73,132*s,-6],
     [448,60,65,128*s,3,.83],[472,64,71,126*s,12],[501,66,73,125*s,13],
     [545,67,74,121*s,8,.88],[621,74,84,114*s,7],[699,81,90,109*s,5],
     [737,82,92,106*s,4],[772,70,73,104*s,3,.6]],20,.92);
    use('cargo','Thigh'+k);
    pad(0xd9d9d9,171*s,658,28,37,53,15,1.12*s);
    pad(0xffffff,173*s,686,30,40,22,19,1.12*s);
    pad(0x666666,190*s,678,38,5,5,3,1.12*s);
   }
  }
  // Contoured rucksack, rank tape and an optional parachute in the same slot.
  const bag=oasis?0x39514a:night?0x33283e:0x714527;
  use('bag');
  pad(bag,0,1196,-177,140,167,75);
  pad(leather,0,1195,-226,127,136,42,0,0,.8);
  pad(bag,0,1143,-258,117,76,37);
  pad(bag,0,1300,-244,129,48,35);
  pad(edge,0,1260,-273,103,7,6);
  for(const s of sides){
   pad(strap,s*74,1195,-290,13,128,9);
   pad(brass,s*74,1231,-303,16,19,5);
   pad(dark,s*74,1231,-310,11,12,4);
   pad(strap,s*142,1140,-181,22,68,43);
  }
  // Reinforced webbing, zipper teeth, grab loop and stitched side pockets.
  tube(strap,[[-49,1354,-192],[-42,1397,-192],[42,1397,-192],[49,1354,-192]],9);
  for(const side of sides){
   for(const y of [1095,1123,1151,1179])pad(strap,side*78,y,-298,39,5,3);
   line(edge,[side*108,1079,-280],[side*108,1199,-280],2);
   for(let i=0;i<9;i++)pad(edge,side*(6+i*10),1250,-280,3,4,2);
   pad(brass,side*22,1241,-283,5,11,3);
  }
  use('rank');
  for(const s of sides)line(0xffffff,[s*35,1130,-300],[0,1154,-300],6);
  use('chute');
  pad(0x343944,0,1180,-204,156,213,91);
  pad(0x686755,0,1188,-280,140,182,35);
  for(const s of sides){
   pad(ink,s*90,1192,-319,18,190,8);
   line(0xff902f,[s*69,1256,-321],[0,1193,-322],12);
  }
  use('armor');
  loft(0x29343b,[[976,180,175],[1004,199,185],[1131,199,175],
   [1265,212,185],[1311,199,169],[1358,130,115]],22,.7,null,-1.65,3.3);
  pad(0x46535a,0,1187,174,139,103,23);
  for(const s of sides){
   pad(0x23303a,s*77,1062,197,68,58,33,s*.16);
   pad(0x596364,s*78,1084,221,64,21,12,s*.16);
   line(0x818985,[s*110,1170,202],[s*16,1170,202],5);
  }
  pad(brass,0,1223,200,34,10,5);

  if(!gearOnly){
  // Jaw, cheekbones and temples use different profiles for each explorer.
  use('skin','Head');
  const jaw=night?1.08:oasis?.94:1;
  loft(skin,[[1439,5,10,0,65,.58],[1446,49*jaw,56,0,51,.8],[1461,71*jaw,84,0,31],
   [1481,88*jaw,102,0,18],[1503,98*jaw,115,0,8],[1524,110,122,0,0],
   [1544,117,124,0,-3],[1564,116,122,0,-4],[1581,117,126,0,-4,.95],
   [1601,120,130,0,-4,.89],[1632,121,129,0,-6,.73],[1675,106,113,0,-7,.68],
   [1705,71,77,0,-9,.7],[1718,2,3]],32,.88,(v,a)=>{
    const x=Math.abs(v[0]),y=v[1];
    if(Math.cos(a)<=0)return;
    const cheek=Math.exp(-(((x-74)/33)**2+((y-1535)/21)**2));
    const socket=Math.exp(-(((x-49)/28)**2+((y-1566)/19)**2));
    v[2]+=cheek*6-socket*5;
    v[4]*=1-.31*socket;
    if(cheek>.36)v[3]=night?0x974829:oasis?0xd68150:0xc56e45;
   });
  for(const s of sides){
   oval(skin,s*115,1536,-2,26,38,20,14,9,s*-.27);
   oval(night?0x6d382b:0xb0603c,s*123,1537,15,12,21,6,10,7,s*-.24);
   oval(skin,s*118,1524,19,9,11,6);
  }
  // Nose bridge and tip taper back into the cheeks.
  loft(skin,[[1515,5,5,0,126,.66],[1520,17,13,0,129,.82],[1528,18,18,0,133],
   [1535,14,16,0,131],[1559,10,10,0,119],[1580,11,9,0,112]],14);
  for(const s of sides){
   oval(skin,s*14,1524,129,10,9,10);
   oval(night?0x48231d:0x814630,s*12,1519,138,5,2,2,7,4);
  }
  // Follow the face curvature with the lip line and a single inset smile.
  const lip=night?0x673025:0x973f2d;
  const smile=(x,dy=0)=>[x,1488+11*(x/55)**2+(dune?x/10:0)+dy,121-11*(x/55)**2];
  const width=dune?47:night?51:55;
  for(const [color,h,y,z] of [[lip,night?8:7,-5,1],[0x432323,dune?3:9,0,2],[0xfff8dc,dune?0:5.8,2,7]]){
   if(!h)continue;
   const path=[];
   for(let j=-6;j<=6;j++){
    const q=smile(j/6*width,y);
    q[2]+=z;q[3]=Math.max(.5,(1-(j/6)**2)*h);path.push(q);
   }
   tube(color,path,h,9);
  }
  if(night){
   loft(hair,[[1435,8,7,0,78],[1440,40,25,0,76],[1453,49,22,0,88],[1460,30,10,0,103]],14);
   for(const s of sides)tube(hair,[[s*4,1509,123,3],[s*24,1508,121,4],[s*42,1502,116,1]],4);
  }
  for(const s of sides){
   tube(hair,[[s*16,1592,126,3],[s*25,1595,124,8],[s*49,1603+(dune?3*s:0),119,8],
    [s*74,1605,105,6],[s*90,1597,91,1]],6,9);
   // Eye layers are rigid children of the skull. Blink and gaze move them
   // independently, without modifying shared buffers or other players.
   use('eyes','Head');
   oval(0x623223,s*49,1562,106,34,20,14,20,10,s*.11);
   oval(0xfff5e8,s*49,1560,109,31,17,14,22,10,s*.09);
   tube(hair,[[s*19,1561,122,1],[s*31,1575,122,2.5],[s*48,1580,118,3],
    [s*65,1579,110,3],[s*83,1569,97,1]],2,7);
   use('iris','Head');
   oval(0x351b15,s*45,1562,120,13,15,5,16,9);
   oval(0x884928,s*45,1560,123,10,11,4,14,8);
   oval(0x130f14,s*45,1563,126,8,10,3,14,8);
   oval(0xffffff,s*45-4,1568,129,3.4,3.6,1.2,8,6);
   use('skin','Head');
  }
  use('hair','Head');
  // Fitted hairline remains underneath all hats.
  loft(hair,[[1460,77,64,0,-57],[1496,102,90,0,-42],[1545,120,112,0,-26],
   [1608,125,128,0,-10],[1640,122,131,0,-8],[1700,84,98]],24,1,null,1.32,tau-2.64);
  for(const s of sides)tube(hair,[[s*101,1634,39,25],[s*114,1595,33,18],[s*116,1550,30,4]],12,10);
  use('crown','Head');
  oval(hair,0,1656,-13,134,93,140,24,12);
  const streak=night?0x34303b:dune?0x553328:0x36272a;
  // Layered, swept locks follow the skull and taper toward the ends.
  for(let i=0;i<18;i++){
   const a=tau*i/18,dx=Math.sin(a),dz=Math.cos(a);
   if(dz>.47)continue;
   const y=1540+56*dz+11*Math.cos(i*2.4);
   tube(i%3?hair:streak,[[dx*95,1664,dz*106,32],[dx*114,1618,dz*119-5,27],
    [dx*121+dz*14,Math.max(1530,y+16),dz*136-dx*14-7,19],[dx*101+dz*39,y,dz*133-dx*39-12,1]],22,8);
  }
  if(!oasis){
   for(let j=0;j<3;j++)for(let i=-3;i<=3;i++){
    const x=i*31,z=93-j*68-4*i*i,y=1670-i*i*3+(i%3)*4+(night?3:0);
    tube((i+j)%4?hair:streak,[[x-16,y-28,z-14,31],[x-13,y+12,z+12,39],
     [x+9,y+51,z+11,32],[x+29,y+68,z-2,18],[x+39,y+73+9*Math.sin(i*8+j),z-39,1]],28,9);
   }
   // Broken silhouette at the temples and back of the crown.
   for(let i=3;i<14;i++){
    const a=i*tau/16,dx=Math.sin(a),dz=Math.cos(a),y=1651+13*Math.sin(i*3.6);
    tube(i%3===0?streak:hair,[[dx*88,y+46,dz*99,30],[dx*121+dz*12,y+21,dz*125-dx*12,29],
     [dx*136+dz*17,y-4,dz*142-dx*17,15],[dx*147+dz*42,y,dz*145-dx*42,1]],18,8);
   }
   for(let i=-2;i<=2;i++){
    const x=i*41,z=111-i*i*5;
    tube(i%3?hair:streak,[[x+11,1688,z-1,26],[x-13,1653,z+12,24],[x-18,1628,z+12,12],
     [x-8,1611+7*i,z+16,1]],22,9);
   }
  }
  if(dune){
   loft(strap,[[1619,142,149,0,-6],[1658,144,153,0,-6]],28);
   pad(brass,0,1654,156,20,7,7);
   for(const s of sides){
    oval(dark,s*59,1653,143,61,48,22,18,10);
    rim(0xe6aa54,s*59,1654,161,53,40,7);
    oval(0x703913,s*59,1653,163,48,35,13,18,9);
    oval(0xe49727,s*59,1659,168,44,28,11,16,8);
    tube(0xffdc8d,[[s*59-33,1657,177,1],[s*59-24,1670,179,4],[s*59-7,1678,176,2]],3);
    pad(brass,s*124,1644,87,12,17,7,s*1.1);
   }
  }else if(oasis){
   loft(0x1c383d,[[1617,143,151,0,-6,.75],[1630,146,156,0,-6],[1697,138,148,0,-5],
    [1734,108,117,0,-7],[1752,64,79,0,-8],[1760,4,6,0,-11]],26,.84);
   oval(0x102930,0,1620,132,154,14,102,26,7);
   oval(0x21464b,0,1626,131,153,12,101,26,7);
   oval(ink,0,1761,-8,14,8,14);
   for(const s of sides){
    tube(0x476263,[[s*95,1630,124],[s*91,1694,122],[s*60,1740,86],[0,1763,-7]],2);
    tube(0xeef4ed,[[0,1706,142],[s*42,1656,154]],5);
    line(0xeef4ed,[0,1681,151],[s*19,1656,156],4);
   }
  }else{
   const arc=[];
   for(let i=0;i<=20;i++)arc.push([153*Math.cos(i*Math.PI/20),1551+192*Math.sin(i*Math.PI/20),-24]);
   tube(ink,arc,15,9);
   tube(piping,arc.map(([x,y,z])=>[x,y,z+15]),3);
   for(const s of sides){
    oval(dark,142*s,1548,-11,41,76,62,16,10);
    oval(0x7642ac,165*s,1548,-11,30,65,56,16,10);
    oval(0x272339,183*s,1548,-11,17,52,45,16,10);
    oval(piping,198*s,1548,-11,6,35,32,14,8);
    oval(0x502785,202*s,1548,-11,6,29,26,14,8);
    tube(0xbfc1c6,[[s*28,1700,108,20],[s*56,1723,90,20],[s*80,1752,58,9],[s*85,1753,29,2]],12,9);
   }
   use('visor','Head');
   pad(0x22192d,0,1567,136,25,10,9);
   for(const s of sides){
    pad(0x26162d,s*57,1563,117,61,33,19,.36*s,s*.11);
    pad(0x7223aa,s*61,1563,130,56,29,15,.36*s,s*.11);
    pad(0xaf42dc,s*62,1575,135,52,10,11,.36*s,s*.11);
    line(0xd893fd,[s*48-8,1585,151],[s*48+9,1567,151],3.2);
    line(dark,[s*114,1572,94],[s*134,1570,15],8);
   }
  }
  }
  use('helmet','Head');
  loft(0x36454f,[[1594,141,150,0,-7],[1601,151,158,0,-7],[1620,152,159,0,-7],
   [1683,144,154,0,-8],[1727,114,124,0,-10],[1756,64,78,0,-11],[1766,1,1]],28,.9);
  loft(0x202834,[[1595,153,162,0,-6],[1611,154,163,0,-6],[1617,152,161,0,-6]],26,.9);
  // Project the lip over the brow, blending back into the side rails.
  loft(0x202834,[[1596,152,160,0,-6],[1591,153,162,0,-6],
   [1599,154,163,0,-6],[1611,153,162,0,-6]],36,.9,(pt,a)=>{
    pt[2]+=Math.pow(Math.cos(a),4)*({1596:0,1591:38,1599:40,1611:0}[pt[1]]);
  },-Math.PI/2,Math.PI);
  pad(0x556874,0,1655,148,40,38,12);
  for(const s of sides){
   pad(0x202b35,s*133,1591,-33,19,36,66);
   pad(0x708087,s*150,1588,-39,5,17,49);
   for(const z of [-64,-30,4])oval(brass,s*156,1592,z,4,5,5,8,5);
   // Route the strap outside the cheek and underneath the jaw.
   tube(ink,[[s*143,1600,42],[s*130,1558,47],[s*110,1492,66],
    [s*87,1432,83],[s*59,1389,96],[s*35,1372,100],[0,1368,100]],7);
   pad(0x374047,s*106,1480,70,11,16,17);
   tube(0x67747a,[[s*68,1622,140],[s*67,1706,113],[s*42,1754,29],[s*59,1739,-75]],5);
   for(const z of [-56,-24,8])oval(ink,s*140,1669,z,6,7,10,10,6);
   line(brass,[0,1672,163],[s*23,1643,163],5);
  }

  for(let level=1;level<=4;level++){
   use('helmPlate'+level,'Head');
   for(const side of sides)pad(level===4?brass:0x82929d,side*(29+level*14),1658-level*4,146-level*3,13,34,8,side*.18);
   use('vestPlate'+level);
   for(const side of sides)pad(level===4?brass:0x81939e,side*68,1140+level*24,201,107,17,12,side*.12);
  }
  const data={};
  for(const [name,b] of Object.entries(bins)){
   const geo=new T.BufferGeometry(),rigid=name==='eyes'||name==='iris';
   geo.setAttribute('position',new T.Float32BufferAttribute(b.v,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(b.color,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
   if(!rigid){
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.skin,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(b.weight,4));
   }else geo.translate(0,-1.562,0);
   if(gearOnly&&(name==='helmet'||name.startsWith('helmPlate'))){
    geo.translate(0,-1.59,0);geo.scale(.78,.8,.86);geo.translate(0,1.613,.005);
   }
   geo.setIndex(b.index);geo.computeVertexNormals();geo.computeBoundingSphere();
   const shiny=/iris|eyes|visor/.test(name);
   const material=new T.MeshStandardMaterial({vertexColors:true,roughness:shiny?.22:name==='skin'?.59:.79,
    metalness:shiny?.19:.025,side:T.DoubleSide});
   if('skinning' in material)material.skinning=!rigid;
   material.name='Explorer '+({crown:'hair locks',sash:'sash',cloth:'field canvas'}[name]||name);
   data[name]={geo,material,rigid};
  }
  return data;
 }
 // The GLBs have already been fitted to this rest pose. Reuse their vertex
 // weights with the game's rig so locomotion, seating and equipment agree.
 function compatible(mesh){
  return mesh.skeleton.bones.length===joints.length&&
   joints.every(([name],i)=>mesh.skeleton.bones[i].name===name.replace('.','_'));
 }
 async function loadDesign(p){
  const path='./assets/characters/'+p.id+'.glb',refined='./assets/characters/'+p.id+'-refined.glb';
  const loader=new window.THREE.GLTFLoader();
  const {scene}=await loader.loadAsync(refined).catch(error=>{
   console.warn('Refined explorer asset unavailable; retaining original',p.id,error);
   return loader.loadAsync(path);
  });
  const design=build(p,true);
  scene.traverse(mesh=>{
   if(!mesh.isSkinnedMesh)return;
   const {geometry:geo,material}=mesh,key=material.name;
   if(!compatible(mesh))
    throw Error('Incompatible explorer skeleton');
   if(key==='crown'){
    material.name='Explorer hair';material.roughness=.84;
   }
   if(key==='iris'&&p.id!=='yusuf')material.color.multiplyScalar(.53);
   if(p.id==='yusuf'&&['skin','legs','sleeves'].includes(key))window.FrontierAtelier.prepareSkinRest?.(geo);
   design[key]={geo,material,morphNames:mesh.morphTargetDictionary,hands:key==='skin'?window.HeroHandMotion?.prepare(window.THREE,geo,mesh.morphTargetDictionary):null};
  });
  for(const key of ['skin','shirt','shorts','trim','sleeves','legs','crown','iris']){
   if(!design[key])throw Error('Missing explorer layer '+key);
  }
  window.FrontierAtelier.prepareCloth(design);
  return design;
 }
 function prepare(p){
  if(!designs.has(p.id)){
   designs.set(p.id,loadDesign(p).catch(error=>{
    console.warn('Explorer asset unavailable, using built-in model',p.id,error);
    return build(p,false);
   }));
  }
  return designs.get(p.id);
 }
 // Geometry is shared across players. Tintable layers belong to one instance.
 function discard(part){
  if(part.userData.ownMaterial)part.material.dispose();
  if(part.userData.ownGeometry)part.geometry.dispose();
 }
 function mount(root,a,design,extras){
  const T=window.THREE;
  for(const part of Object.values(a.pieces)){
   part.parent.remove(part);
   discard(part);
  }
  a.pieces={};a.grip=0;a.design=design;a.face=null;
  for(const [key,{geo,material,rigid,slot,dye,morphNames,hands}] of Object.entries({...design,...extras})){
   const own=!!dye||['helmet','armor','skin','vest','rank','shirt','shorts','trim','trousers','trainers','crown','brows','iris','sash','collar'].includes(key);
   const mat=own?material.clone():material;
   const part=rigid?new T.Mesh(geo,mat):new T.SkinnedMesh(geo,mat);if(morphNames)part.morphTargetDictionary={...morphNames};
   part.name='frontier-'+key;part.userData={ownMaterial:own,slot,dye,textured:!!material.map};
   if(hands)part.userData.handPrepared=hands;
   part.frustumCulled=false;part.castShadow=true;part.receiveShadow=true;
   if(rigid){
    a.bones[index.Head].add(part);part.position.y=.116;
   }else{
    part.bind(a.skeleton,new T.Matrix4());root.add(part);
   }
   a.pieces[key]=part;
  }
 }
 // Closed gloves replace the unarticulated fingers only on this actor. A single
 // sorted index buffer lets us switch between bare, tool and two-hand poses.
 function grip(root,count){
  const a=actors.get(root);
  if(!a||a.grip===count)return;
  a.grip=count;
  for(const part of [a.pieces.skin,a.design?.shirt?null:a.pieces.cloth]){
   if(!part)continue;
   if(!part.userData.cuffs){
    if(!count)continue;
    if(!part.userData.ownGeometry){
     part.geometry=part.geometry.clone();part.userData.ownGeometry=true;
    }
    const geo=part.geometry,{position,skinIndex}=geo.attributes;
    const groups=[[],[],[]],idx=geo.index.array;
    for(let i=0;i<idx.length;i+=3){
     let group=0;
     for(let j=i;j<i+3;j++){
      const v=idx[j],x=position.getX(v),y=position.getY(v);
      if(y<.827&&Math.abs(x)>.186&&(a.design.shirt||[5,11].includes(skinIndex.getX(v)))){
       group=x<0?2:1;break;
      }
     }
     groups[group].push(idx[i],idx[i+1],idx[i+2]);
    }
    idx.set(groups[0]);idx.set(groups[1],groups[0].length);
    idx.set(groups[2],groups[0].length+groups[1].length);geo.index.needsUpdate=true;
    part.userData.cuffs=[idx.length,groups[0].length+groups[1].length,groups[0].length];
   }
   part.geometry.setDrawRange(0,part.userData.cuffs[count]);
  }
 }
 // Measured 48-point wrist sections from the approved skin GLB.
 // Entries encode radius in 10 micrometres and Hand.L blend in thousandths;
 // the three sections are -7.5 mm, centre, +7.5 mm along the forearm axis.
 // The measured inner strap has only 1.0 mm clearance, with the exact
 // skin-weight interpolation at each sample: not a large rigid hand torus.
 const wristSections=[[[1987,264],[1933,288],[1889,312],[1857,317],[1831,348],[1841,356],[1889,370],[1927,400],[1978,422],[2093,423],[2190,428],[2288,420],[2400,407],[2504,392],[2587,380],[2638,360],[2674,339],[2664,331],[2621,315],[2568,294],[2472,278],[2371,246],[2272,223],[2170,211],[2085,199],[2022,193],[1978,153],[1968,111],[1961,90],[1980,74],[1989,65],[2036,63],[2077,48],[2137,51],[2199,67],[2253,86],[2277,89],[2299,95],[2318,110],[2325,127],[2323,145],[2309,154],[2282,169],[2250,197],[2222,205],[2179,219],[2114,238],[2043,255]],[[2115,170],[2035,207],[1987,223],[1952,228],[1935,227],[1942,242],[1938,305],[1965,355],[2024,318],[2134,328],[2212,343],[2293,344],[2391,336],[2494,313],[2576,304],[2625,293],[2654,265],[2645,233],[2610,230],[2544,222],[2456,208],[2367,181],[2277,158],[2193,143],[2121,133],[2054,120],[2018,108],[2000,89],[2007,69],[2018,47],[2049,37],[2091,39],[2126,36],[2187,39],[2238,49],[2282,58],[2310,63],[2327,68],[2342,69],[2347,72],[2362,75],[2350,102],[2332,118],[2305,155],[2289,142],[2256,169],[2223,167],[2164,178]],[[2200,113],[2140,122],[2078,143],[2036,149],[2017,148],[1992,199],[1983,255],[2006,306],[2065,253],[2162,235],[2234,259],[2300,267],[2389,262],[2486,240],[2564,226],[2611,218],[2632,201],[2621,181],[2585,173],[2517,167],[2448,163],[2359,154],[2292,135],[2217,123],[2153,109],[2115,91],[2086,78],[2080,63],[2083,49],[2088,46],[2127,36],[2163,34],[2214,32],[2279,28],[2344,35],[2380,36],[2398,40],[2410,49],[2414,54],[2421,60],[2410,63],[2398,67],[2379,71],[2361,115],[2343,117],[2310,138],[2293,121],[2255,120]]];
 const watchDesigns=new Map();
 function wristwatch(style){
  if(watchDesigns.has(style))return watchDesigns.get(style);
  const T=window.THREE,parts={},sets={factory:[0x25252a,0x1d242a,0x101419,0xd8dce0],silverclassic:[0x9fa8af,0xbac3ca,0x17242c,0xf5e7c6],blacksport:[0x101215,0x222a32,0x0a1a21,0x72e0c9],brownleather:[0x3a1c10,0xa67a41,0xf0e0bc,0x26231c]};
  const palette=sets[style];if(!palette)return {};
  const [strapColor,caseColor,dialColor,markColor]=palette;
  const center=new T.Vector3(.273,.852,.030),axis=new T.Vector3(-.058,.984,-.166).normalize();
  const u=new T.Vector3(1,0,0).addScaledVector(axis,-axis.x).normalize(),v=new T.Vector3().crossVectors(u,axis).normalize();
  const localToBody=new T.Matrix4().makeBasis(u,axis,v);localToBody.setPosition(center);
  const bins={},gap=.001,wall=.0018,caseBlend=wristSections[1][0][1]/1000;
  function mesh(key,geo,x,y,z,rx=0,ry=0,rz=0,blend=caseBlend){
   geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);geo.applyMatrix4(localToBody);
   if(geo.index)geo=geo.toNonIndexed();const b=bins[key]||(bins[key]={p:[],n:[],blend:[]});
   const pos=geo.attributes.position.array,norm=geo.attributes.normal.array,weights=geo.attributes.wristBlend;
   for(let i=0;i<pos.length;i++)b.p.push(pos[i]);for(let i=0;i<norm.length;i++)b.n.push(norm[i]);
   for(let i=0;i<pos.length/3;i++)b.blend.push(weights?weights.getX(i):blend);geo.dispose();
  }
  // Cross-section derived directly from the skin triangle/ray intersections:
  // outer and inner surfaces follow the anatomical wrist contour.
  const p=[],weights=[],ids=[],N=48;
  for(let section=0;section<3;section++)for(let layer=0;layer<2;layer++)for(let i=0;i<N;i++){
   const t=i*Math.PI/24,[r,h]=wristSections[section][i],radius=r/100000+gap+layer*wall;
   p.push(radius*Math.cos(t),(section-1)*.0075,radius*Math.sin(t));weights.push(h/1000);
  }
  const vertex=(s,l,i)=>s*2*N+l*N+(i+N)%N;
  function quad(a,b,c,d){ids.push(a,b,d,b,c,d)}
  for(let s=0;s<2;s++)for(let l=0;l<2;l++)for(let i=0;i<N;i++){
   quad(vertex(s,l,i),vertex(s,l,i+1),vertex(s+1,l,i+1),vertex(s+1,l,i));
  }
  for(const s of [0,2])for(let i=0;i<N;i++)quad(vertex(s,0,i),vertex(s,0,i+1),vertex(s,1,i+1),vertex(s,1,i));
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('wristBlend',new T.Float32BufferAttribute(weights,1));g.setIndex(ids);g.computeVertexNormals();mesh('band',g,0,0,0);
  // Fine steel links or leather edge stitches follow the measured radius,
  // each carrying a local forearm/hand weight instead of pivoting on a palm.
  for(let i=0;i<N;i+=2){const t=i*Math.PI/24,[raw,h]=wristSections[1][i],r=raw/100000+gap+wall,blend=h/1000;
   if(Math.cos(t)>.74)continue;
   if(style==='silverclassic')mesh('case',new T.BoxGeometry(.0058,.0138,.0012),(r+.0003)*Math.cos(t),0,(r+.0003)*Math.sin(t),0,Math.PI/2-t,0,blend);
   if(style==='brownleather')for(const s of [-1,1])mesh('mark',new T.BoxGeometry(.002,.0006,.0006),(r+.00018)*Math.cos(t),s*.0059,(r+.00018)*Math.sin(t),0,Math.PI/2-t,0,blend);
  }
  const sport=style==='blacksport',radius=sport?.017:style==='factory'?.0147:.0161;
  const faceX=wristSections[1][0][0]/100000+gap+wall+.00215;
  // Face is dorsal and perpendicular to the fitted forearm axis. The case
  // underside is flush with the strap centre, and shallow lugs fill the
  // transition along both sides of the curved wrist rather than float.
  mesh('case',new T.CylinderGeometry(radius,radius,.0046,48),faceX,0,0,0,0,Math.PI/2);
  function face(key,geo,uu,vv,lift,angle=0){geo.rotateZ(angle);mesh(key,geo,faceX+lift,vv,-uu,0,Math.PI/2)}
  face('dial',new T.CircleGeometry(radius-.0018,48),0,0,.0024);
  face('case',new T.TorusGeometry(radius-.00065,.00075,8,48),0,0,.0026);
  for(let i=0;i<12;i++){const t=i*Math.PI/6;face('mark',new T.BoxGeometry(i%3===0?.00145:.00065,i%3===0?.0026:.0018,.0004),(radius-.0036)*Math.sin(t),(radius-.0036)*Math.cos(t),.0028,-t)}
  for(const [angle,len,w] of [[-1.1,.0088,.00125],[.65,.011,.0009]])face('mark',new T.BoxGeometry(w,len,.00042),-Math.sin(angle)*len*.37,Math.cos(angle)*len*.37,.0031,angle);
  mesh('case',new T.CylinderGeometry(.0019,.0019,.0023,16),faceX,0,-radius-.0006,Math.PI/2);
  for(const side of [-1,1])mesh('case',new T.BoxGeometry(.004,.0128,.0042),faceX-.0021,0,side*(radius-.0003));
  const spec={band:[strapColor,style==='silverclassic'?.72:.02,style==='silverclassic'?.36:.68],case:[caseColor,.66,.29],dial:[dialColor,.1,.43],mark:[markColor,.12,.31]};
  for(const [key,b] of Object.entries(bins)){const geo=new T.BufferGeometry(),count=b.p.length/3;
   geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
   const joint=new Uint16Array(count*4),w=new Float32Array(count*4),indices=new Uint16Array(count);
   for(let i=0;i<count;i++){const h=b.blend[i];joint[i*4]=index['Forearm.L'];joint[i*4+1]=index['Hand.L'];w[i*4]=1-h;w[i*4+1]=h;indices[i]=i;}
   geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joint,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));geo.setIndex(new T.BufferAttribute(indices,1));
   const [color,metalness,roughness]=spec[key],material=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});if('skinning' in material)material.skinning=true;material.name='QAFAR fitted watch '+key;parts['wrist'+key]={geo,material,slot:'watch'};
  }
  watchDesigns.set(style,parts);return parts;
 }

 const extras=new Map();
 // Only paths from the local catalogue can reach the GLTF loader.
 function accessory(file){
  if(!extras.has(file)){
   const load=new THREE.GLTFLoader().loadAsync('./assets/characters/wardrobe/'+file).then(({scene})=>{
    const layers=[];
    scene.traverse(mesh=>{
     if(!mesh.isSkinnedMesh)return;
     // Blender orders joints by hierarchy. Convert the cached accessory once
     // so every actor can bind it directly to the shared explorer bone order.
     if(!compatible(mesh)){
      const order=mesh.skeleton.bones.map(b=>index[b.name.replace('_','.')]);
      if(order.length!==joints.length||order.includes(undefined)||new Set(order).size!==joints.length)
       throw Error('Incompatible wardrobe rig');
      const ids=mesh.geometry.attributes.skinIndex;
      for(let v=0;v<ids.count;v++)ids.setXYZW(v,order[ids.getX(v)],order[ids.getY(v)],order[ids.getZ(v)],order[ids.getW(v)]);
     }
     layers.push({geo:mesh.geometry,material:mesh.material,dye:mesh.material.name==='Dye'});
    });
    if(!layers.length)throw Error('Empty wardrobe item');
    return layers;
   }).catch(error=>{
    console.warn('Unavailable wardrobe item',file,error);extras.delete(file);return null;
   });
   extras.set(file,load);
  }
  return extras.get(file);
 }
 async function dress(root,id,outfit='original',helmet){
  const p=profiles.find(v=>v.id===id)||profiles[0],a=actors.get(root);
  if(!a)throw Error('Missing explorer skeleton');
  if(helmet!==undefined)a.gear.helmet=helmet;
  const request={};a.request=request;
  const W=window.FrontierWardrobe,look=W.normalize(p.id,outfit);
  const hair=look.headwear==='off'&&look.hair!=='bare'&&look.hair!==W.defaultHair[p.id]?look.hair+'.glb':null;
  const yusuf=p.id==='yusuf',scarfed=look.headwear==='shemagh'||look.headwear==='ghutra';
  const customGhutra=yusuf&&look.headwear==='ghutra'&&look.drape==='daily';
  const scarf=customGhutra?'yusuf-ghutra.glb':look.drape==='classic'?'shemagh.glb':'shemagh-'+look.drape+'.glb';
  const headwear=scarfed?scarf:look.headwear==='qafarcap'?'yusuf-qafar-cap.glb':look.headwear==='taqiyah'?'yusuf-taqiyah.glb':null;
  const inner=yusuf&&look.top==='thobe';
  const fittedPack=yusuf&&!inner&&!scarfed&&['qafartee','tee','long'].includes(look.top)&&look.outer!=='field';
  // Underlayers are real rigged geometry but are not drawn through an opaque
  // moving thobe. They can also be selected as standalone white garments.
  const files=[hair,yusuf&&look.top==='thobe'?'yusuf-thobe.glb':W.catalog.top[look.top][2],inner?null:W.catalog.bottom[look.bottom][2],headwear,inner?'yusuf-undershirt.glb':null,inner?'yusuf-sirwal.glb':null,yusuf&&scarfed?'yusuf-taqiyah.glb':null,fittedPack?'yusuf-qafar-fitted-backpack.glb':null];
  const [design,...options]=await Promise.all([prepare(p),...files.map(file=>file&&accessory(file))]);
  if(!actors.has(root)||a.request!==request)return false;
  const pieces={};
  if(design.shirt&&options[0]){
   pieces.crown={...options[0][0],material:design.crown.material};
  }
  if(design.shirt)for(const [i,slot] of [[1,'top'],[2,'bottom']]){
   options[i]?.forEach((layer,j)=>pieces[slot+j]={...layer,slot});
   if(files[i]&&!options[i])look[slot]=slot==='top'?'long':'shorts';
  }
  if(design.shirt)options[3]?.forEach((layer,j)=>{
   const name=layer.material.name;
   if(!scarfed){pieces['headwear'+j]={...layer,slot:'headwear'};return}
   if(customGhutra){pieces[name]=layer;}else if(look.headwear==='ghutra'&&p.id==='yusuf'&&(name==='Shemagh'||name==='Selvedge')){
    if(!layer.whiteYusuf){const m=layer.whiteYusuf=layer.material.clone();m.map=name==='Shemagh'?whiteWeave():null;m.color.setHex(name==='Shemagh'?0xffffff:0xd9dfe5).convertSRGBToLinear();m.needsUpdate=true}
    pieces[name]={...layer,material:layer.whiteYusuf};
   }else if(name==='Shemagh'&&look.headwear==='ghutra'){
    if(!layer.white){
     layer.white=layer.material.clone();
     layer.white.map=null;
     layer.white.color.setHex(0xfffbf1).convertSRGBToLinear();
    }
    pieces[name]={...layer,material:layer.white};
   }else pieces[name]=layer;
  });
  if(design.shirt)for(const [i,slot] of [[4,'underTop'],[5,'underBottom'],[6,'taqiyah'],[7,'pack']])options[i]?.forEach((layer,j)=>pieces[slot+j]={...layer,slot});
  if(yusuf&&design.watch)Object.assign(pieces,wristwatch(look.watch),window.FrontierRing?.design(look.ring,design.skin.geo)||{});
  const signature=files.map((file,i)=>options[i]?file:'').join('/')+':'+look.headwear+':'+(yusuf?look.watch+':'+look.ring:'');
  if(a.design!==design||a.signature!==signature){
   mount(root,a,design,pieces);a.signature=signature;
  }
  root.userData.frontierCharacter=p.id;
  root.userData.missingItem=!design.shirt||files.some((file,i)=>file&&!options[i]);
  window.FrontierAtelier.dress(a,p,look);
  const v=a.pieces;
  if(yusuf){for(const key of ['watch','watchDial','ring'])if(v[key])v[key].visible=false;window.FrontierRing?.update(v);}
  a.thobe=look.top==='thobe'&&!!v.top0;
  a.covered=!!v.Shemagh;
  a.headwear=a.covered||!!v.headwear0;
  a.underwear=look.top==='undershirt';
  a.street=look.top==='qafartee';a.customPack=!!v.pack0;a.packWanted=look.pack!=='off';
  // Control visibility after every dress call, including repeated tint changes.
  for(const [name,m] of Object.entries(v)){
   if(/^under(?:Top|Bottom)/.test(name))m.visible=!a.thobe;
   // The cap crown is physically present under the scarf but fully occluded.
   // Draw only the folded lower hem there, avoiding fabric intersections
   // during all eight drape movements. Standalone taqiyah renders both.
   if(/^taqiyah/.test(name))m.visible=m.material.name==='SaudiWhiteSeam';
  }
  if(a.underwear||a.street){for(const key of ['harness','straps','webbing','vest'])if(v[key])v[key].visible=false;if(v.sleeves)v.sleeves.visible=true}
  if(v.pen)v.pen.visible=a.thobe;if(v.collar){v.collar.visible=a.thobe;v.collar.material.color.set(look.shirt).convertSRGBToLinear();window.FrontierAtelier.finishFabric?.(v.collar.material,'cotton')}
  if(a.thobe){
   for(const name of ['shorts','legs','trousers','waist','trim','cargo','straps','sash']){
    if(v[name])v[name].visible=false;
   }
   window.FrontierAtelier.finishFabric?.(v.top0.material,'cotton',{replaceColor:!v.top0.userData.textured});
  }
  if(a.covered&&v.sash)v.sash.visible=false;
  a.cloth=[a.thobe&&v.top0,v.Shemagh,v.Selvedge].filter(part=>part?.morphTargetInfluences?.length===3);
  equipment(root,{});
  return true;
 }
 function equipment(root,options){
  const a=actors.get(root);if(!a)return;
  const v=a.pieces,g=Object.assign(a.gear,options);
  if(!v.helmet)return;
  v.helmet.visible=!!g.helmet&&!a.headwear;v.crown.visible=!g.helmet&&!a.bare&&!a.headwear;
  v.armor.visible=!!g.vest&&!a.rest;v.chute.visible=!!g.chute&&!a.rest;
  for(let level=1;level<=4;level++){
   if(v['helmPlate'+level])v['helmPlate'+level].visible=v.helmet.visible&&g.helmetLevel>=level;
   if(v['vestPlate'+level])v['vestPlate'+level].visible=v.armor.visible&&g.armorLevel>=level;
  }
  const finishes=[0xffffff,0x82d3be,0x79bafd,0xf4bc73,0xff856b];
  for(const [piece,level] of [[v.helmet,g.helmetLevel||0],[v.armor,g.armorLevel||0]]){
   piece.material.color.setHex(finishes[level]);
   piece.material.metalness=.12+level*.13;
   piece.material.roughness=.72-level*.08;
  }
  const bagShown=a.packWanted!==false&&!g.chute&&!a.thobe&&!a.covered&&!a.underwear;
  v.bag.visible=v.rank.visible=bagShown&&!a.customPack;
  // The fitted bag follows Body rather than either swinging arm. Remove it
  // while sitting/resting (the player keeps all inventory capacity).
  for(const [key,mesh] of Object.entries(v))if(/^pack\d+$/.test(key))mesh.visible=bagShown&&!a.rest;
  if(a.customPack||a.packWanted===false){if(v.harness)v.harness.visible=false;if(v.straps)v.straps.visible=false}
  if(a.covered||a.underwear||a.street){
   if(v.harness)v.harness.visible=false;
   if(v.straps)v.straps.visible=false;
  }
  v.rank.material.color.setHex(g.rank??0xf4c882).convertSRGBToLinear();
 }
 // The rig follows the pose. These three Blender shapes only displace loose
 // fabric. Keep weights per actor even when the GLB buffers are shared.
 // Keep shared skin buffers immutable. Only the dyed material owns the lift.
 function hemControl(mat){
  if(mat.userData.hemLift)return mat.userData.hemLift;
  const lift=mat.userData.hemLift={value:0},seat=mat.userData.hemSeat={value:0},carry=mat.userData.hemCarry={value:0},support=mat.userData.hemSupport={value:new window.THREE.Vector4(0,0,0,0)},edge=mat.userData.hemEdge={value:new window.THREE.Vector2(.13,.13)},hip=mat.userData.hemHip={value:new window.THREE.Vector3(0,.906,0)},knee=mat.userData.hemKnee={value:new window.THREE.Vector3(0,.9,.4)},ankle=mat.userData.hemAnkle={value:new window.THREE.Vector3(0,.45,.4)},prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'|seated-curved-drape-v5';
  mat.onBeforeCompile=function(sh,r){
   prior.call(this,sh,r);sh.uniforms.hemLift=lift;sh.uniforms.hemSeat=seat;sh.uniforms.hemCarry=carry;sh.uniforms.hemSupport=support;sh.uniforms.hemEdge=edge;sh.uniforms.hemHip=hip;sh.uniforms.hemKnee=knee;sh.uniforms.hemAnkle=ankle;
   sh.vertexShader='uniform float hemLift; uniform float hemSeat; uniform float hemCarry; uniform vec4 hemSupport; uniform vec2 hemEdge; uniform vec3 hemHip; uniform vec3 hemKnee; uniform vec3 hemAnkle;\n'+`
    void seatClothFrame(float height,out vec3 center,out vec2 section){
      float clothT=clamp((.906-height)/(.906-.118),0.,1.);
      vec3 hemEnd=hemAnkle+normalize(hemKnee-hemAnkle)*.095;
      vec3 kneeTangent=(hemEnd-hemHip)*.32;
      vec3 pa,pb,ma,mb;
      float u;
      if(clothT<=.53){
        pa=hemHip;pb=hemKnee;ma=hemKnee-hemHip;mb=kneeTangent;u=clothT/.53;
      }else{
        pa=hemKnee;pb=hemEnd;ma=kneeTangent;mb=hemEnd-hemKnee;u=(clothT-.53)/.47;
      }
      float u2=u*u,u3=u2*u;
      center=pa*(2.*u3-3.*u2+1.)+pb*(-2.*u3+3.*u2)+ma*(u3-2.*u2+u)+mb*(u3-u2);
      vec3 tangent=pa*(6.*u2-6.*u)+pb*(-6.*u2+6.*u)+ma*(3.*u2-4.*u+1.)+mb*(3.*u2-2.*u);
      section=vec2(tangent.z,-tangent.y)/max(.0001,length(tangent.yz));

    }
    `+sh.vertexShader.replace('#include <skinnormal_vertex>',`
    #include <skinnormal_vertex>
    if(hemSupport.w>0.5 && hemSeat>0.001){
      vec3 centerN;vec2 sectionN;seatClothFrame(position.y,centerN,sectionN);
      vec3 clothNormal=normalize(vec3(normal.x,sectionN.y*normal.y+sectionN.x*normal.z,-sectionN.x*normal.y+sectionN.y*normal.z));
      objectNormal=normalize(mix(objectNormal,clothNormal,hemSeat*(1.-smoothstep(.72,.89,position.y))));
    }`).replace('#include <morphtarget_vertex>',`
    #include <morphtarget_vertex>
    float skirtWeight=1.-smoothstep(.18,.89,position.y);
    transformed.y+=hemLift*skirtWeight*(.09+.14*smoothstep(-.18,.18,position.z)+.05*smoothstep(0.,.22,-position.x));
    // Preserve the original full-length garment. The curved drape is
    // evaluated after skinning; only a mild tuck is used when no contact
    // path is available (floor poses and seats on a vehicle).
    transformed.y+=hemSeat*(1.-step(.5,hemSupport.w))*skirtWeight*.055;
    // A horizontal thobe hangs nearer the relaxed legs instead of forming
    // a stiff fan. The garment stays full coverage.
    transformed.x*=1.-hemCarry*skirtWeight*.17;
    transformed.z*=1.-hemCarry*skirtWeight*.11;
    transformed.y+=hemCarry*skirtWeight*.085;`).replace('#include <skinning_vertex>',`
    #include <skinning_vertex>
    // Seat cloth uses an articulated center line, from pelvis through
    // knee to just above the shoe. Hermite tangents round the knee bend,
    // and the original cloth cross section remains a full-length tube.
    if(hemSupport.w>0.5 && hemSeat>0.001){
      vec3 center;vec2 section;seatClothFrame(position.y,center,section);
      vec3 draped=vec3(position.x*1.07,center.y+position.z*section.x,center.z+position.z*section.y);
      float side=smoothstep(-.13,.13,draped.x);
      float groundY=mix(hemSupport.y,hemSupport.x,side)+.035;
      float seatEdge=clamp(mix(hemEdge.y,hemEdge.x,side),.05,.25);
      float floorY=hemSupport.w>1.5?mix(hemSupport.z+.013,groundY,smoothstep(seatEdge,seatEdge+.07,draped.z)):groundY;
      draped.y=max(draped.y,floorY);
      transformed=mix(transformed,draped,hemSeat*(1.-smoothstep(.72,.89,position.y)));
    }`);

  };
  mat.needsUpdate=true;return lift;
 }
 // Solve shoulder and elbow in the moving torso frame, including when reclined.
 function adjustScarf(root,move){
  const a=actors.get(root);
  if(!move||!a?.covered)return;
  const T=window.THREE,V=T.Vector3,b=a.bones,head=b[index.Head],body=b[index.Body];
  const u=move.phase,f=Math.min(1,u*4,(1-u)*4),weight=f*f*(3-2*f);
  const tug=Math.sin(Math.PI*Math.max(0,Math.min(1,(u-.29)/.42)));
  const both=move.hand==='both';
  head.updateWorldMatrix(true,false);
  for(const side of ['L','R']){
   if(!both&&move.hand!==side)continue;
   const sign=side==='L'?1:-1,arm=b[index['Arm.'+side]],fore=b[index['Forearm.'+side]],hand=b[index['Hand.'+side]];
   const goal=body.worldToLocal(head.localToWorld(new V(sign*(.164+.028*tug),both?.14+.035*tug:.018-.145*tug,.055+.06*tug)));
   const axis=goal.sub(arm.position),upper=fore.position.length(),lower=hand.position.length();
   const d=Math.min(upper+lower-.001,Math.max(.01,axis.length()));
   axis.normalize();
   const along=(upper*upper-lower*lower+d*d)/(2*d);
   const pole=new V(.79*sign,-.45,.88);
   pole.addScaledVector(axis,-pole.dot(axis)).normalize();
   const elbow=axis.clone().multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,upper*upper-along*along)));
   const q=new T.Quaternion().setFromAxisAngle(new V(0,0,1),Math.PI);
   const from=fore.position.clone().normalize().applyQuaternion(q);
   q.premultiply(new T.Quaternion().setFromUnitVectors(from,elbow.clone().normalize()));
   const wrist=axis.multiplyScalar(d).sub(elbow).normalize().applyQuaternion(q.clone().invert());
   arm.quaternion.slerp(q,weight);
   fore.quaternion.slerp(new T.Quaternion().setFromUnitVectors(hand.position.clone().normalize(),wrist),weight);
   hand.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(.2,sign*.34,sign*.38)),weight);
  }
  for(const piece of [a.pieces.Shemagh,a.pieces.Selvedge]){
   const w=piece?.morphTargetInfluences;if(!w)continue;
   w[0]+=((move.hand==='L'?1:-1)*tug*(both?.12:.63)-w[0])*weight;
   w[1]+=(.32*tug-w[1])*weight;
   w[2]+=(Math.sin(17*u)*.63*tug-w[2])*weight;
  }
 }
 function handPose(root,time,mode='relaxed',hand='both',strength=1){const a=actors.get(root);if(a?.pieces?.ring)a.pieces.ring.visible=root.userData.frontierCharacter!=='yusuf'&&(mode==='relaxed'||mode==='open');const changed=window.HeroHandMotion?.step(a?.pieces?.skin,time,mode,hand,strength)||false;if(root.userData.frontierCharacter==='yusuf')window.FrontierRing?.update(a?.pieces);return changed;}
 function restGear(root,rest){
  const a=actors.get(root);if(!a||a.rest===rest)return;
  a.rest=rest;equipment(root,{});
 }
 function clothMotion(root,time,speed=0,breeze=0,yaw=0,grade=0,seated=0,contact=null,carried=0){
  const actor=actors.get(root);
  if(actor?.thobe){
   const lift=hemControl(actor.pieces.top0.material);
   const target=clamp(Math.max((speed-3)/4,grade*6));
   lift.value+=(target-lift.value)*(1-Math.exp(-12*Math.min(.12,Math.abs(time-(actor.hemTime??time-.033)))));
   const seat=actor.pieces.top0.material.userData.hemSeat;
   if(seat)seat.value+=(clamp(seated)-seat.value)*(1-Math.exp(-15*Math.min(.12,Math.abs(time-(actor.hemTime??time-.033)))));
   const carry=actor.pieces.top0.material.userData.hemCarry;
   if(carry)carry.value+=(clamp(carried)-carry.value)*(1-Math.exp(-14*Math.min(.12,Math.abs(time-(actor.hemTime??time-.033)))));
   const uniforms=actor.pieces.top0.material.userData,support=uniforms.hemSupport,edge=uniforms.hemEdge;
   if(support){
    if(contact&&contact.hip&&contact.knee&&contact.ankle&&seated>0){support.value.set(contact.leftFloor,contact.rightFloor,contact.top,contact.curb?2:1);
      edge?.value.set(contact.leftEdge,contact.rightEdge);
      uniforms.hemHip?.value.fromArray(contact.hip);uniforms.hemKnee?.value.fromArray(contact.knee);uniforms.hemAnkle?.value.fromArray(contact.ankle);
    }else support.value.w=0;
   }
   actor.hemTime=time;
  }
  const cloth=actors.get(root)?.cloth;
  if(!cloth?.length&&!actor?.pieces.beard)return;
  const travel=clamp(speed/8),wind=clamp(breeze*.72);
  const side=Math.cos(yaw)-.31*Math.sin(yaw);
  const headwind=-Math.sin(yaw)-.31*Math.cos(yaw);
  const wave=.72*Math.sin(time*6.2)+.28*Math.sin(time*11.3+.6);
  const cross=Math.max(-1,Math.min(1,wind*side*(.87+.13*wave)+travel*.12*Math.sin(time*5)));
  const wake=clamp(travel*.79+wind*(.29+.57*Math.max(0,headwind))+.1*travel*wave);
  const flutter=clamp(.69*travel+wind)*wave;
  for(const key of ['beard','beardStubble','moustache']){const beard=actor?.pieces[key],flex=beard?.morphTargetDictionary?.BeardFlutter;if(Number.isInteger(flex))beard.morphTargetInfluences[flex]=flutter*(key==='beard'?.35:.15);}
  for(const part of cloth||[]){
   const w=part.morphTargetInfluences;
   w[0]=cross;w[1]=wake;w[2]=flutter;
  }
 }
 function expression(root,closed,gaze,jaw=0,smile=0){
  const {bones,pieces:{eyes,iris,skin,beard,beardBase,beardStubble,moustache,moustacheBase,brows}}=actors.get(root);
  for(const m of [skin,beard,beardBase,beardStubble,moustache,moustacheBase])if(m?.morphTargetDictionary&&m.morphTargetInfluences){for(const [k,val] of [['JawOpen',jaw],['Smile',smile]]){const i=m.morphTargetDictionary[k];if(Number.isInteger(i))m.morphTargetInfluences[i]=clamp(val)}}
  if(brows?.morphTargetDictionary&&brows.morphTargetInfluences){const i=brows.morphTargetDictionary.BrowLift;if(Number.isInteger(i))brows.morphTargetInfluences[i]=clamp(smile*.35)}
  if(!iris)return;
  if(eyes){
   eyes.scale.y=iris.scale.y=1-.95*clamp(closed);
   iris.position.x=Math.max(-.005,Math.min(.005,gaze));
   iris.visible=closed<.82;
   return;
  }
  for(const side of ['.R','.L']){
   bones[index['eye'+side]].rotation.y=Math.max(-.32,Math.min(.32,gaze*40));
   bones[index['orbicularis03'+side]].rotation.x=.38*clamp(closed);
   bones[index['orbicularis04'+side]].rotation.x=-.12*clamp(closed);
  }
 }
 // Low-cost procedural micro-expressions; the existing skinned face
 // and its groom morph together without moving a texture or changing identity.
 function naturalExpression(root,t,closed,gaze){
  if(!Number.isFinite(t))return;
  const cycle=((t%12.7)+12.7)%12.7;
  const pulse=(c,d)=>{const phase=(cycle-c)/d;return phase>=0&&phase<1?Math.sin(Math.PI*phase)**2:0};
  const blink=closed??Math.max(pulse(.8,.19),pulse(4.1,.16),pulse(8.6,.18),pulse(8.94,.15));
  const look=gaze??(.0026*Math.sin(t*.67)+.0013*Math.sin(t*2.13));
  const jaw=.018+.022*(.5+.5*Math.sin(t*1.56));
  const smile=.065+.055*(.5+.5*Math.sin(t*.43+.8));
  expression(root,clamp(blink),look,jaw,smile);
 }
 function fabric(root,pores,weave){
  for(const [name,mesh] of Object.entries(actors.get(root).pieces)){
   const m=mesh.material;
   if(m.userData.frontierDetail)continue; // preserve upgraded shared PBR and skin microdetail
   if(name==='skin'){if(!m.bumpMap)m.needsUpdate=true;m.bumpMap=pores;m.bumpScale=.0016}
   else if(mesh.userData.dye||/^(vest|shirt|shorts|trousers|cloth|sash|bag|chute)$/.test(name)){
    if(!m.bumpMap)m.needsUpdate=true;
    m.bumpMap=weave;m.bumpScale=.0024;
   }
  }
 }
 function release(root){
  const a=actors.get(root);if(!a)return;
  for(const m of Object.values(a.pieces))discard(m);
  a.skeleton.dispose?.();actors.delete(root);
 }
 // Display poses use the same arm chains as gameplay. Aim in parent space to
 // keep wrist length and hand orientation consistent when a shoulder turns.
 function stance(root,id){
  const T=window.THREE,a=actors.get(root);
  function aim(name,tip,point){
   const bone=a.bones[index[name]];
   const rest=tip?a.bones[index[tip]].position.clone():new T.Vector3(0,.1,0);
   const current=rest.applyQuaternion(bone.quaternion).normalize();
   bone.parent.updateWorldMatrix(true,false);
   const dir=bone.parent.worldToLocal(root.localToWorld(new T.Vector3(...point))).sub(bone.position).normalize();
   bone.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(current,dir));
  }
  for(const s of sides){
   const k=s>0?'.L':'.R',arm='Arm'+k,fore='Forearm'+k,hand='Hand'+k;
   a.bones[index[arm]].rotation.set(0,0,Math.PI);
   a.bones[index[fore]].rotation.set(0,0,0);
   a.bones[index[hand]].rotation.set(0,0,0);
   if(id==='rakan'){
    aim(arm,fore,[.414*s,1.15,-.038]);
    aim(fore,hand,[.213*s,.985,.105]);
    aim(hand,null,[.143*s,.896,.122]);
   }else if(id==='mazin'){
    aim(arm,fore,[.172*s,1.152+.027*s,.216]);
    aim(fore,hand,[-.08*s,1.188+.055*s,.253]);
    aim(hand,null,[-.178*s,1.201+.055*s,.192]);
   }else{
    aim(arm,fore,[.291*s,1.082,-.048]);
    aim(fore,hand,[.283*s,.839,.065]);
   }
  }
 }
 function preload(id){return prepare(profiles.find(p=>p.id===id)||profiles[0])}
 const prepareScarf=drape=>accessory(drape==='classic'?'shemagh.glb':'shemagh-'+drape+'.glb');
 window.FrontierCrew={handPose,prepareScarf,adjustScarf,restGear,profiles,outfits,isOutfit,rig,grip,preload,dress,equipment,clothMotion,expression,naturalExpression,fabric,release,stance};
})();
