/* Named land plans and a separate, empty desert region. */
window.createLandPlans=function({THREE,scene,roads,roadWidth,hAt,roadClearance,decorClear,city,half,tp,close}){
 const T=THREE, plans=[
  {id:'M01',name:'المدينة الحديثة',x:city.x,z:city.z,cols:8,rows:8,size:24},
  {id:'W01',name:'مخطط الوادي',x:-60,z:0,cols:6,rows:6,size:24},
  {id:'D01',name:'صحراء السكون',x:0,z:0,cols:20,rows:20,size:100,desert:true}
 ];
 let edits={},streets={};try{const data=JSON.parse(localStorage.getItem('land-plans-v1')||'{}');edits=data.names||data;streets=data.streets||{}}catch{}
 let show=false,selected=plans[0],parcel='',desert=false,view=null,position={x:0,z:0},keys=new Set();
 const save=()=>{try{localStorage.setItem('land-plans-v1',JSON.stringify({names:edits,streets}))}catch{}};
 const code=(p,i,j)=>p.id+'-'+String(j*p.cols+i+1).padStart(3,'0');
 const center=(p,i,j)=>({x:p.x+(i-(p.cols-1)/2)*p.size,z:p.z+(j-(p.rows-1)/2)*p.size});
 const btn=(s,f)=>{const b=document.createElement('button');b.textContent=s;b.onclick=f;return b};
 const panel=document.createElement('section');panel.id='land-plans-panel';
 panel.style.cssText='display:none;position:fixed;inset:5%;z-index:10000;background:#17272b;color:white;border:1px solid #71888c;border-radius:16px;padding:16px;overflow:auto;touch-action:pan-y;text-align:center';
 document.body.append(panel);
 const toggle=btn('المخططات والأراضي',()=>{close();panel.style.display='block';draw()});
 toggle.style.cssText='position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:1000;background:#193b42;color:white;border:1px solid #91aaaf;border-radius:12px;padding:9px;cursor:pointer';
 window.openLandPlans=()=>{close();panel.style.display='block';draw()};
 const overlay=new T.Group(),built=new T.Group();scene.add(overlay,built);
 function rebuild(){
  built.clear();
  for(const [id,dir] of Object.entries(streets)){
   const p=plans.find(p=>id.startsWith(p.id+'-'));if(!p||p.desert||!dir)continue;
   const n=Number(id.split('-')[1])-1,c=center(p,n%p.cols,Math.floor(n/p.cols));
   const verts=[],idx=[];
   for(let k=0;k<=12;k++)for(const side of [-1,1]){
    const d=(k/12-.5)*p.size,x=c.x+(dir==='ns'?side*3:d),z=c.z+(dir==='ns'?d:side*3);
    verts.push(x,hAt(x,z)+.55,z);
    if(k&&side===1){const a=k*2;idx.push(a-2,a-1,a,a-1,a+1,a)}
   }
   const g=new T.BufferGeometry();g.setIndex(idx);g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.computeVertexNormals();
   built.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0x414449,side:T.DoubleSide})));
  }
 }
 rebuild();
 function lines(){
  overlay.clear();if(!show)return;
  for(const p of plans.filter(p=>!p.desert)){
   const pts=[];
   const add=(x,z)=>pts.push(x,hAt(x,z)+.5,z);
   const x=p.x-p.cols*p.size/2,z=p.z-p.rows*p.size/2;
   for(let i=0;i<=p.cols;i++)for(let j=0;j<p.rows;j++){add(x+i*p.size,z+j*p.size);add(x+i*p.size,z+(j+1)*p.size)}
   for(let j=0;j<=p.rows;j++)for(let i=0;i<p.cols;i++){add(x+i*p.size,z+j*p.size);add(x+(i+1)*p.size,z+j*p.size)}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   overlay.add(new T.LineSegments(g,new T.LineBasicMaterial({color:0x54e3db,depthTest:false,transparent:true,opacity:.75})));
   for(let j=0;j<p.rows;j++)for(let i=0;i<p.cols;i++){
    const c=center(p,i,j),canvas=document.createElement('canvas');canvas.width=128;canvas.height=48;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#17383c';ctx.fillRect(0,0,128,48);ctx.fillStyle='white';ctx.font='bold 21px sans-serif';ctx.textAlign='center';ctx.fillText(code(p,i,j),64,32);
    const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthTest:false}));label.position.set(c.x,hAt(c.x,c.z)+2,c.z);label.scale.set(5,1.9,1);overlay.add(label);
   }
  }
 }
 function leaveDesert(){desert=false;if(view){view.remove();view=null}keys.clear()}
 function go(p,i,j){
  const c=center(p,i,j);panel.style.display='none';
  if(p.desert){position=c;enterDesert()}else{leaveDesert();tp(c.x,c.z)}
 }
 function draw(){
  panel.replaceChildren();
  const title=document.createElement('h2');title.textContent='المخططات وترقيم الأراضي';panel.append(title);
  panel.append(btn('إغلاق',()=>{panel.style.display='none';window.frontierReturnFromLand?.()}),btn(show?'إخفاء المخططات':'إظهار المخططات',()=>{show=!show;lines();draw()}));
  for(const p of plans)panel.append(btn(p.name+' · '+p.id,()=>{selected=p;parcel='';draw()}));
  const p=selected, info=document.createElement('p');info.textContent=p.name+' · '+p.cols+' × '+p.rows+' · '+p.size+' م للقطعة';panel.append(info);
  const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:repeat('+p.cols+',minmax(43px,1fr));gap:3px;overflow:auto;direction:ltr;max-height:55vh';panel.append(grid);
  for(let j=0;j<p.rows;j++)for(let i=0;i<p.cols;i++){
   const id=code(p,i,j),b=btn(id,()=>{parcel=id;draw()});
   b.style.cssText='padding:6px 2px;font-size:10px;background:'+(parcel===id?'#277b82':edits[id]?'#65532c':'#263c41');grid.append(b);
  }
  if(parcel){
   const i=(Number(parcel.split('-')[1])-1)%p.cols,j=Math.floor((Number(parcel.split('-')[1])-1)/p.cols);
   const row=document.createElement('p');row.textContent=parcel+' · '+(edits[parcel]||'أرض متاحة');panel.append(row);
   const input=document.createElement('input');input.placeholder='اسم أو ملاحظة القطعة';input.value=edits[parcel]||'';input.style.cssText='touch-action:auto;user-select:text';panel.append(input,
    btn('حفظ التسمية',()=>{edits[parcel]=input.value.trim();save();draw()}),btn('الانتقال للقطعة',()=>go(p,i,j)));
   for(const [label,dir] of [['طريق شمال جنوب','ns'],['طريق شرق غرب','ew'],['إزالة الطريق','']])
    panel.append(btn(label,()=>{streets[parcel]=dir;save();rebuild();draw()}));
  }else panel.append(btn('زيارة '+p.name,()=>go(p,Math.floor(p.cols/2),Math.floor(p.rows/2))));
 }
 function enterDesert(){
  leaveDesert();desert=true;view=document.createElement('div');view.style.cssText='position:fixed;inset:0;z-index:9000;background:#e6d2a8;touch-action:none';document.body.append(view);
  const r=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,1.5));view.append(r.domElement);
  r.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%';
  const s=new T.Scene(),cam=new T.PerspectiveCamera(65,1,.1,1200);s.background=new T.Color(0xe7d5b4);s.fog=new T.FogExp2(0xe7d5b4,.0014);
  const sand=document.createElement('canvas');sand.width=sand.height=256;
  const ctx=sand.getContext('2d'),pixels=ctx.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const k=(y*256+x)*4,v=5*Math.sin(y*Math.PI/8+2*Math.sin(x*Math.PI/64))+3*Math.sin(x*73+y*41);
   pixels.data.set([194+v,157+v,107+v,255],k);
  }ctx.putImageData(pixels,0,0);
  const sandMap=new T.CanvasTexture(sand);sandMap.colorSpace=T.SRGBColorSpace;sandMap.wrapS=sandMap.wrapT=T.RepeatWrapping;sandMap.repeat.set(100,100);
  const ground=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.MeshBasicMaterial({map:sandMap}));ground.rotation.x=-Math.PI/2;s.add(ground);
  s.add(new T.HemisphereLight(0xffe7bc,0xb69b78,2));const sun=new T.DirectionalLight(0xffe2ae,2);sun.position.set(30,60,20);s.add(sun);
  const grid=new T.GridHelper(2000,20,0x3baaa7,0x3baaa7);grid.position.y=.04;grid.visible=show;s.add(grid);
  for(const [id,dir] of Object.entries(streets)){
   if(!id.startsWith('D01-')||!dir)continue;
   const n=Number(id.split('-')[1])-1,c=center(plans[2],n%20,Math.floor(n/20));
   const road=new T.Mesh(new T.PlaneGeometry(dir==='ns'?6:100,dir==='ns'?100:6),new T.MeshStandardMaterial({color:0x414449}));
   road.rotation.x=-Math.PI/2;road.position.set(c.x,.06,c.z);s.add(road);
  }
  const hud=document.createElement('div');hud.style.cssText='position:absolute;top:12px;right:12px;color:#17272b;background:#ffffffbb;padding:12px;border-radius:12px';view.append(hud);
  const label=document.createElement('span');hud.append(label,btn('المخططات',()=>{panel.style.display='block';draw()}),btn('عودة للعالم',()=>{leaveDesert();r.dispose()}));
  let yaw=0,last=performance.now(),drag=null;
  r.domElement.onpointerdown=e=>{drag=[e.clientX,e.clientY];r.domElement.setPointerCapture(e.pointerId)};
  r.domElement.onpointermove=e=>{if(drag){yaw-=(e.clientX-drag[0])*.008;drag=[e.clientX,e.clientY]}};
  r.domElement.onpointerup=()=>drag=null;
  const active=view;
  function tick(t){if(view!==active){r.dispose();return}requestAnimationFrame(tick);
   const dt=Math.min(.05,(t-last)/1000);last=t;grid.visible=show;
   if(panel.style.display==='none'){
    const f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
    const d=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
    position.x=Math.max(-999,Math.min(999,position.x+(Math.sin(yaw)*f+Math.cos(yaw)*d)*dt*35));
    position.z=Math.max(-999,Math.min(999,position.z+(-Math.cos(yaw)*f+Math.sin(yaw)*d)*dt*35));
   }
   const i=Math.max(0,Math.min(19,Math.floor((position.x+1000)/100))),j=Math.max(0,Math.min(19,Math.floor((position.z+1000)/100)));
   label.textContent='صحراء السكون · '+code(plans[2],i,j)+' · WASD للحركة ';
   cam.position.set(position.x,1.7,position.z);cam.lookAt(position.x+Math.sin(yaw),1.7,position.z-Math.cos(yaw));
   if(r.domElement.width!==Math.floor(innerWidth*r.getPixelRatio())||r.domElement.height!==Math.floor(innerHeight*r.getPixelRatio())){r.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
   r.render(s,cam);
  }requestAnimationFrame(tick);
 }
 addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;keys.add(e.code);if(desert&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault()},true);
 addEventListener('keyup',e=>keys.delete(e.code),true);addEventListener('blur',()=>keys.clear());
 // Traffic signs and raised crossings along the existing road network.
 const signMat=new T.MeshStandardMaterial({color:0x2465a3}),white=new T.MeshStandardMaterial({color:0xeee5cf}),dark=new T.MeshStandardMaterial({color:0x34343a});
 const box=(w,h,d,m,x,y,z,angle)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.y=angle;scene.add(o)};
 for(const rd of roads){let distance=0,next=75;
  for(let k=1;k<rd.length;k++){
   const a=rd[k-1],b=rd[k],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);distance+=len;
   if(distance<next||!len)continue;next+=110;
   if(b.open||b.bridge)continue;
   const angle=Math.atan2(dx,dz),w=roadWidth(rd),x=b.x+Math.cos(angle)*(w+1.4),z=b.z-Math.sin(angle)*(w+1.4),y=hAt(x,z);
   if(decorClear(x,z,.35)) {box(.11,2.4,.11,dark,x,y+1.2,z,0);box(1.05,.85,.12,signMat,x,y+2.3,z,angle);}
   // Flat painted crossings only at town streets; keep highways unobstructed.
   if(rd.kind==='urban')for(let n=-2;n<=2;n++){
    const o=n*w*.28;
    box(w*.20,.015,.75,white,b.x+Math.cos(angle)*o,b.h+.14+.08*(1-Math.abs(o)/w)+.02,b.z-Math.sin(angle)*o,angle);
   }
  }
 }
 return {plans};
};
