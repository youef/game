// node tools/check-diyar.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
global.window=global;
require('../assets/diyar.js');
require('../assets/diyar-build.js');
require('../assets/survival-catalog.js');
const {recipes,edges,tools}=survivalCatalog;
const S={x:0,y:.24,z:-8,fa:0};
let sites=[],nodes=[],obstructed=false,wet=false,slope=0;
const kit=createDiyarBuild({S,edge:edges,structures:()=>sites,ground:x=>slope*x,water:()=>wet,blocked:()=>obstructed,nodes,t:(_,en)=>en});
const site=(kind,x=0,z=0,r=0,y=.24)=>{
 const p={kind,x,z,r,y,level:0,cellX:x,cellZ:z};
 return {p,own:true,...kit.shapes(p)};
};
const move=(x,z)=>Object.assign(S,{x,z});
const aim=(id,x,z,moving=null)=>{
 move(x,z-2.25);
 return kit.place(id,0,2.25,moving);
};
const ids=Object.keys(diyar);
for(const id of ids.concat(Object.keys(tools))){
 const dir=path.join(__dirname,'../assets/survival');
 const buf=fs.readFileSync(path.join(dir,id+'.glb'));
 assert.equal(buf.toString('ascii',0,4),'glTF',id);
 assert.equal(buf.readUInt32LE(8),buf.length,id);
 const json=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
 assert(json.meshes.length>0&&json.meshes.every(m=>m.primitives.every(p=>p.attributes.COLOR_0!=null)),id);
 assert.equal(fs.readFileSync(path.join(dir,'previews',id+'.webp')).toString('ascii',8,12),'WEBP',id);
 if(diyar[id]){
  assert.deepEqual(recipes[id],[diyar[id].ar,diyar[id].wood,diyar[id].stone]);
  assert.equal(edges.includes(id),diyar[id].category==='edge');
 }
}
const houses=ids.filter(kit.ready);
assert.equal(houses.length,4);
assert.equal(ids.filter(kit.decor).length,17);
for(const id of houses){
 for(let r=0;r<4;r++){
  const v=site(id,0,0,r);
  sites=[v];
  const axis=[0,1,0,-1][r],zaxis=[1,0,-1,0][r];
  const at=(x,z)=>({x:x*zaxis+z*axis,z:z*zaxis-x*axis});
  for(let i=50;i>=0;i--){
   const pos=at(0,i/10),expected={...pos};
   kit.collide(pos,.45,v);assert.deepEqual(pos,expected,id+' entrance');
  }
  for(const sign of [-1,1]){
   const wall=at(2.5*sign,4),before={...wall};
   kit.collide(wall,.45,v);assert.notDeepEqual(wall,before,id+' wall');
  }
  const rear=at(0,-7);
  assert(kit.camera(0,1.4,0,rear.x,1.4,rear.z)<.6,id+' rear camera');
  assert(kit.camera(0,1.4,0,0,6,0)<.5,id+' ceiling');
  assert.equal([...kit.plots()].length,id==='villa'?3:1);
  assert(kit.conflicts(site('floor').p),id+' overlap');
 }
}
sites=[site('villa')];
assert.match(aim('loungeChair',0,3).reason,/entrance/);
assert(aim('kingBed',4,-2).reason,'embedded bed must block additions');
assert.equal(aim('loungeChair',1.5,1.25).reason,'');
sites[0].own=false;
assert(kit.reserved(site('floor',8,0).p),'terrain margin of a remote villa');
assert(!kit.reserved(site('floor',12,0).p),'independent plots may meet at the boundary');
assert(kit.reserved(site('loungeChair',1,1).p),'occupied even when the owner left');
assert(aim('loungeChair',1.5,1.25).reason,'visitor property');
sites=[site('floor'),site('loungeChair',-1,0)];
assert.equal(aim('loungeChair',1,0).reason,'');
assert(aim('loungeChair',-1,0).reason);
assert.equal(aim('loungeChair',-1,0,sites[1]).reason,'');
assert(aim('kingBed',1.5,1).reason,'overhang');
assert.equal(aim('kilim',0,0).reason,'');
sites=[site('roof',0,0,0,3.24),site('floor')];S.y=3.24;
assert.equal(aim('armchair',0,0).p.y,3.24);
sites=[];S.y=0;move(0,-8);
const villa=()=>kit.place('villa',0,8).reason;
assert.equal(villa(),'');
obstructed=true;assert(villa());obstructed=false;
wet=true;assert(villa());wet=false;
slope=.5;assert(villa());slope=0;
nodes.push({m:{visible:true,position:{x:5,z:0}}});assert(villa());
console.log('Diyar OK: materials, previews, recipes, 16 entrances, collisions, placement, grading, camera and ownership');
