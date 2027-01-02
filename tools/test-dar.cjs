const assert=require('node:assert/strict'),T=require('../vendor/three.min.js');
global.window=global;
require('../assets/diyar.js');
require('../assets/saudi-home.js');
require('../assets/diyar-build.js');
const S={y:0},build=createDiyarBuild({S,edge:[]});
for(const id of Object.keys(SaudiHome.plans)){
 const model=SaudiHome.model(T,id);
 assert(model.children.length);
 model.traverse(m=>{if(m.isMesh)assert(m.geometry.attributes.position.array.every(Number.isFinite))});
 assert(require('fs').existsSync('assets/survival/previews/'+id+'.webp'));
}
for(let r=0;r<4;r++){
 const p={x:0,y:0,z:0,kind:'dar24',r},m=SaudiHome.model(T,p.kind).clone(),record={p,m,...build.shapes(p)};
 const c=Math.round(Math.cos(r*Math.PI/2)),s=Math.round(Math.sin(r*Math.PI/2));
 const world=(u,v)=>({x:u*c+v*s,z:v*c-u*s});
 const local=(p,x,z)=>[x*c-z*s,z*c+x*s];
 for(const [x,z,radius] of [[8.48,11.82,1.45],[-2.63,11.82,.45],[-2.5,5,.45]]){
  const pos=world(x,z),a={...pos};
  build.collide(a,radius,record);assert.notDeepEqual(a,pos);
  SaudiHome.step(record,{...pos,y:0},1,local);
  const b={...pos};build.collide(b,radius,record);assert.deepEqual(b,pos);
 }
}
const p={x:0,y:0,z:0,kind:'dar24',r:0},boxes=build.shapes(p).solids.filter(b=>!b.door);
const queue=[[0,0,10]],seen=new Set();
for(let i=0;i<queue.length;i++){
 const [x,y,z]=queue[i];
 for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
  const u=x+a,v=z+b,X=u/10,Z=v/10,h=SaudiHome.surface(X,Z,y);
  const key=[u,Math.round(h*10),v].join();
  if(seen.has(key)||Math.abs(X)>11||Math.abs(Z)>11||Math.abs(h-y)>.3)continue;
  if(boxes.some(q=>q.y<h+1.7&&q.y+q.h>h&&Math.abs(q.x-X)<q.w+.45&&Math.abs(q.z-Z)<q.d+.45))continue;
  seen.add(key);queue.push([u,h,v]);
 }
}
for(const y of [0,3.45])for(const [x,z] of [[-7,3],[-6.7,-6.4],[-4.3,-6.3],[.3,-6.6],[2.4,-3.3],[3.6,.1],[2.1,3],[-2,0]]){
 assert(queue.some(([u,h,v])=>h===y&&Math.hypot(x-u/10,z-v/10)<.75),[x,y,z].join());
}
assert(queue.some(([u,h,v])=>h===SaudiHome.roof&&Math.abs(u)<8&&v< -35),"Reach rooftop majlis");
console.log('Dar routes passed',queue.length);
// Place on the owner's actual deck, never on the roof while standing downstairs.
for(const r of [0,1,2,3]){
 const house={...p,r,y:4.44},record={p:house,own:true,...build.shapes(house)};
 const a=r*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
 const builder=createDiyarBuild({S,edge:[],structures:()=>[record],ground:()=>4.2,water:()=>false,blocked:()=>false,nodes:[],t:a=>a});
 for(const level of [0,3.45,6.9]){
  S.y=house.y+level;S.x=0;S.z=0;S.fa=a;
  const target=builder.place('darPalm',r,2.25);
  assert(!target.reason,target.reason);
  assert.equal(target.p.y,S.y);
  assert(Math.hypot(target.p.x-2.25*s,target.p.z-2.25*c)<.001);
 }
 S.fa=a-Math.PI/2;
 assert(builder.place('darWard',r,6.4).reason,'stairs remain usable');
}
console.log('Dar 3 floors x 4 orientations, placement and stair protection passed');
