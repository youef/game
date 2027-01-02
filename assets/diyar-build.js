// Quarter-turns keep all Blender footprints axis aligned. Coordinates are
// metres, relative to the centre of the walkable slab.
window.createDiyarBuild=function({S,edge,structures,ground,water,blocked,nodes,t}){
 const kit=window.diyar;
 const ready=id=>kit[id]?.category==='ready';
 const decor=id=>kit[id]?.category==='decor';
 const overlap=(a,b,gap=0)=>Math.abs(a.x-b.x)<a.w+b.w+gap&&Math.abs(a.z-b.z)<a.d+b.d+gap;
 const inside=(b,x,z,pad=0)=>Math.abs(x-b.x)<=b.w+pad&&Math.abs(z-b.z)<=b.d+pad;
 function rect(p,w,d,h,x=0,z=0){
  const c=[1,0,-1,0][p.r],s=[0,1,0,-1][p.r];
  return {x:p.x+x*c+z*s,z:p.z+z*c-x*s,w:(s?d:w)/2,d:(s?w:d)/2,y:p.y,h};
 }
 function footprint(p){
  const spec=kit[p.kind];
  if(spec)return rect(p,spec.w,spec.d,spec.h);
  if(edge.includes(p.kind))return rect(p,4,.24,3);
  if(p.kind==='stairs')return rect(p,1.6,4,3);
  if(p.kind==='bench')return rect(p,1.94,1,1.35);
  return rect(p,4,4,3);
 }
 // Mirror the database's horizontal reservation including graded terrain.
 function claim(p){
  const b=footprint(p);
  if(ready(p.kind)||p.kind==='floor'||p.kind==='pool'){
   b.w=Math.ceil(b.w/4)*4;b.d=Math.ceil(b.d/4)*4;
  }else if(['stairs','bench'].includes(p.kind))b.w=b.d=2;
  return b;
 }
 function reserved(p){
  const b=claim(p);
  for(const v of structures())if(!v.own&&overlap(b,v.claim,-.001))return true;
  return false;
 }
 function shapes(p){
  const spec=kit[p.kind],area=footprint(p);
  let solids=[];
  if(spec?.solids)solids=spec.solids.map(([x,z,w,d,h,base=0,door])=>({...rect(p,w,d,h,x,z),y:p.y+base,door}));
  else if(p.kind==='arcade')solids=[rect(p,1,.32,3,-1.5),rect(p,1,.32,3,1.5)];
  else if(spec?.h>0)solids=[area];
  return {area,solids,claim:claim(p)};
 }
 // One 4 m heightmap sample levels the eight metres surrounding it.
 function* plots(){
  for(const v of structures()){
   if(!ready(v.p.kind)){yield v;continue}
   const {area,p}=v;
   const rx=Math.ceil((area.w-4)/4)*4,rz=Math.ceil((area.d-4)/4)*4;
   for(let i=-rx;i<=rx;i+=4)for(let j=-rz;j<=rz;j+=4)
    yield {p:{kind:'floor',x:p.x+i,z:p.z+j,y:p.y}};
  }
 }
 function height(v){
  if(v.p.kind==='dar24'&&S.y-v.p.y>2.9){
   const p=v.p,angle=p.r*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
   const h=window.SaudiHome.surface((S.x-p.x)*c-(S.z-p.z)*s,(S.x-p.x)*s+(S.z-p.z)*c,S.y-p.y);
   if(h===3.45||h===window.SaudiHome.roof)return p.y+h;
  }
  if(ready(v.p.kind)||v.p.kind==='floor'||v.p.kind==='roof')return v.p.y;
  if(v.p.kind==='paving')return v.p.y+.12;
 }
 const busy=()=>t('المكان مشغول','Space occupied');
 function place(kind,r,range,moving){
  const house=ready(kind),step=house?4:.25;
  const snap=v=>Math.round(v/step)*step;
  const x=snap(S.x+Math.sin(S.fa)*range),z=snap(S.z+Math.cos(S.fa)*range);
  const p={kind,x,z,y:ground(x,z)+(house?.24:0),r,cellX:x,cellZ:z,level:0,grade:moving?.p.grade||0};
  const box=footprint(p),all=Array.from(structures()).filter(v=>v!==moving);
  const fail=reason=>({p,reason});
  if(house){
   if(inside(box,S.x,S.z,.6))return fail(t('تراجع خطوة عن المبنى','Step away from the building'));
   if(all.some(v=>overlap(box,v.area,1.95)))return fail(busy());
   if(kind!=="dar24"&&nodes.some(n=>n.m.visible&&inside(box,n.m.position.x,n.m.position.z,1.8)))return fail(t('أزل الموارد من الموقع أولاً','Clear the resources first'));
   const rx=Math.ceil(box.w/4)*4,rz=Math.ceil(box.d/4)*4;
   for(let a=-rx;a<=rx;a+=4)for(let b=-rz;b<=rz;b+=4){
    if(blocked(x+a,z+b,3.1)||water(x+a,z+b))return fail(t('ابتعد عن الطرق والماء والمباني','Avoid roads, water and buildings'));
    if(Math.abs(ground(x+a,z+b)-p.y+.24)>1.8)return fail(t('اختر أرضًا أقل انحدارًا','Choose a gentler slope'));
   }
   return {p,reason:''};
  }
  // Pick the closest floor to the player's feet, not the roof overhead.
  const supports=all.filter(v=>v.own&&height(v)!=null&&inside(v.area,x,z)&&Math.abs(height(v)-S.y)<1.25);
  supports.sort((a,b)=>Math.abs(height(a)-S.y)-Math.abs(height(b)-S.y));
  const floor=supports[0];
  if(floor){
   p.y=height(floor);p.level=floor.p.level||0;
   p.cellX=floor.p.cellX;p.cellZ=floor.p.cellZ;
   for(const dx of [-box.w,box.w])for(const dz of [-box.d,box.d]){
    if(!all.some(v=>v.own&&Math.abs(height(v)-p.y)<.015&&inside(v.area,x+dx,z+dz,.005)))
     return fail(t('ضع القطعة بالكامل فوق الأرضية','Keep the entire item on the floor'));
   }
  }else{
   const radius=Math.hypot(box.w,box.d);
   if(blocked(x,z,radius+.3)||water(x,z)||nodes.some(n=>n.m.visible&&inside(box,n.m.position.x,n.m.position.z,1.35)))return fail(busy());
   for(const dx of [-box.w,box.w])for(const dz of [-box.d,box.d])
    if(water(x+dx,z+dz)||Math.abs(ground(x+dx,z+dz)-p.y)>.13)return fail(t('اختر أرضًا مستوية أو بلاطًا','Choose level ground or paving'));
   if(Math.abs(S.y-p.y)>1.35)return fail(t('اقترب من الأرضية','Move closer to the floor'));
  }
  if(box.h&&inside(box,S.x,S.z,.46))return fail(t('أبعد القطعة عن اللاعب','Move the item away from you'));
  for(const v of all){
   const q=v.p;
   if(q.kind==='dar24'&&overlap(box,v.area,.025)){
    if(!v.own||!floor||v.solids.some(b=>b.y<p.y+box.h&&b.y+b.h>p.y&&overlap(box,b,.04))||
     overlap(box,rect(q,4.78,5.7,4,-7.66,-1.16))||overlap(box,rect(q,2,7,3,-2.5,8.5)))return fail(busy());
    if(p.y-q.y>3&&!inside(rect(q,15,15,1,-2.5,-2.5),x,z,-Math.max(box.w,box.d)))return fail(busy());
    continue;
   }
   if(!overlap(box,v.area,.025)||Math.abs(q.y-p.y)>2.7)continue;
   if(!v.own)return fail(busy());
   if(ready(q.kind)){
    if(!floor||Math.abs(p.y-q.y)>.02||v.solids.some(b=>overlap(box,b,.016)))return fail(busy());
    // Leave the main threshold usable, even when placing a large wardrobe.
    if(box.h&&overlap(box,rect(q,1.5,1.5,2,0,3.25)))return fail(t('اترك المدخل مفتوحًا','Keep the entrance clear'));
   }else if(height(v)!=null){
    if(height(v)>p.y+.01)return fail(busy());
   }else if(decor(q.kind)&&!!box.h!==!!v.area.h)continue; // rugs under furniture
   else if(q.kind!=='arcade'||v.solids.some(b=>overlap(box,b,.02))||box.h)return fail(busy());
  }
  return {p,reason:''};
 }
 function conflicts(p){
  const area=footprint(p);
  for(const v of structures()){
   if(ready(v.p.kind)&&overlap(area,v.area,['floor','pool'].includes(p.kind)?1.98:.01))return true;
   if(decor(v.p.kind)&&Math.abs(v.p.y-p.y)<2.75&&overlap(area,v.area,.01))return true;
  }
  return false;
 }
 function push(pos,r,b){
  if(!b.h||S.y>=b.y+b.h||S.y+1.7<=b.y)return;
  const dx=pos.x-b.x,dz=pos.z-b.z;
  const u=b.w+r-Math.abs(dx),v=b.d+r-Math.abs(dz);
  if(u<=0||v<=0)return;
  if(u<v)pos.x+=Math.sign(dx||1)*u;
  else pos.z+=Math.sign(dz||1)*v;
 }
 function collide(pos,r,record){
  if(!inside(record.area,pos.x,pos.z,r+.1))return;
  for(const b of record.solids)push(pos,r,b);
 }
 // Slab intersection for the third-person camera. Openings are gaps between
 // solids; a short camera distance activates the game's first-person view.
 function camera(x,y,z,ex,ey,ez){
  let end=1;
  const dx=ex-x,dy=ey-y,dz=ez-z;
  function clip(b){
   let lo=0,hi=end;
   for(const [a,v,min,max] of [[x,dx,b.x-b.w-.12,b.x+b.w+.12],[z,dz,b.z-b.d-.12,b.z+b.d+.12],[y,dy,b.y-.1,b.y+b.h+.1]]){
    if(Math.abs(v)<1e-6){if(a<min||a>max)return;continue}
    const n=(min-a)/v,f=(max-a)/v;
    lo=Math.max(lo,Math.min(n,f));hi=Math.min(hi,Math.max(n,f));
    if(hi<lo)return;
   }
   if(lo>.002)end=Math.min(end,Math.max(.025,lo-.025));
  }
  for(const {p,area,solids,m} of structures()){
   if(m?.visible===false)continue;
   if(!inside(area,x,z,Math.max(Math.abs(dx),Math.abs(dz))+.6))continue;
   for(const b of solids)if(b.h>1)clip(b);
   if(p.kind==='dar24'){
    for(const b of window.SaudiHome.slabs(p,rect))clip(b);
   }else if(ready(p.kind))clip({...area,y:p.y+(['bayt','safari'].includes(p.kind)?2.53:3.08),h:1.6});
   else if(edge.includes(p.kind)&&!p.open&&!kit[p.kind])clip(area);
   else if(p.kind==='roof'&&!p.landing&&y<p.y)clip({...area,y:p.y-.17,h:.17});
  }
  return end;
 }
 return {ready,decor,shapes,inside,overlap,height,plots,place,reserved,conflicts,collide,camera};
};
