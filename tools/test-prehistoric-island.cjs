const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;const root=path.resolve(__dirname,'..'),T=require(path.join(root,'vendor/three.min.js'));require(path.join(root,'assets/prehistoric-island.js'));const I=PrehistoricIsland;
let n=0;function test(name,fn){fn();console.log('PASS '+name);n++}
test('entire land separated from original map by open sea',()=>{assert(I.MINX>1280);assert(I.height(1400,I.Z)<-5);assert(I.height(I.X,I.Z)>5);assert(I.MAXX-I.MINX>1200)});
test('every destination is accessible dry land',()=>{for(const [,x,z] of I.points)assert(I.height(x,z)>1.5)});
test('dinosaur habitats are large, level and clear',()=>{for(const zone of I.zones){assert(zone.r>=65);for(let a=0;a<Math.PI*2;a+=.3){const x=I.X+zone.x+Math.cos(a)*zone.r*.75,z=I.Z+zone.z+Math.sin(a)*zone.r*.75;assert(Math.abs(I.height(x,z)-zone.y)<.8)}}});
let data=I.placements();test('thousands of tall deterministic trees with open trails',()=>{assert(data.trees.length>1900);assert(data.trees.some(t=>t.h>60));for(const t of data.trees){assert(t.y===I.height(t.x,t.z));assert(I.pathDist(t.x,t.z)>12);for(const z of I.zones)assert(Math.hypot(t.x-I.X-z.x,t.z-I.Z-z.z)>z.r)}});
test('walk collision avoids trunks and handles coincident positions',()=>{for(const t of data.trees.slice(0,20)){let p={x:t.x,z:t.z};assert(I.collide(p,.45));assert(Math.hypot(p.x-t.x,p.z-t.z)>=t.r*.95+.44)}});
test('pier accessible, boat in navigable water',()=>{const d=I.dock;assert(I.deckHeight(d.boatX,d.z)===d.y);assert(I.height(d.boatX,d.boatZ)<-.6);assert(I.height(d.x1,d.z)>0);assert(I.worldX(I.X)===I.X)});
test('terrain uses the same triangulated contact heights',()=>{const g=I.terrain(T);const p=g.attributes.position;assert(p.count===I.NX*I.NZ&&p.count<65536);for(let i=0;i<p.count;i+=97){assert(Math.abs(I.height(p.getX(i),p.getZ(i))-p.getY(i))<.0001);assert(p.getY(i)<160)}assert(g.index.count===(I.NX-1)*(I.NZ-1)*6);assert(g.attributes.normal.getY(0)>0);g.dispose()});
test('mesh interpolation stays exactly on triangles between grid vertices',()=>{const g=I.terrain(T),p=g.attributes.position;for(let i=0;i<100;i++){const a=i*211%(I.NX*I.NZ-I.NX-5);if(a%I.NX===I.NX-1)continue;const u=.31,v=.24,x=p.getX(a)+I.STEP*u,z=p.getZ(a)+I.STEP*v;const expected=p.getY(a)+(p.getY(a+1)-p.getY(a))*u+(p.getY(a+I.NX)-p.getY(a))*v;assert(Math.abs(I.height(x,z)-expected)<.0001)}g.dispose()});
test('distance streaming releases instances and quality changes rebuild',()=>{const scene=new T.Scene(),a=I.create(T,scene,true);for(let i=0;i<6;i++)a.step(I.X,I.Z);let instances=0;a.root.traverse(o=>{if(o.isInstancedMesh)instances+=o.count});assert(instances>500);const loaded=a.root.children.length;a.setQuality('low');a.step(I.X,I.Z);a.step(0,0);assert(!a.root.visible&&a.root.children.length<loaded);});
test('forest has sevenfold density and preserves original giants and rocks',()=>{assert(data.trees.length>=14000);assert(data.trees.filter(t=>t.layer===0).length===2147);assert(data.trees.filter(t=>t.layer===1).length>3800);assert(data.trees.filter(t=>t.layer===2).length>8100);assert(data.rocks.length===133);for(const layer of [1,2])for(const t of data.trees.filter(t=>t.layer===layer).filter((_,i)=>i%91===0)){const p={x:t.x,z:t.z};assert(I.collide(p,.45));assert(Number.isFinite(p.x)&&Number.isFinite(p.z))}});
test('dense forest uses real view culling and lightweight distant meshes',()=>{const a=I.create(T,new T.Scene(),true),c=new T.PerspectiveCamera(60,16/9,.3,5000);c.position.set(I.X,I.height(I.X,I.Z)+2,I.Z);c.lookAt(I.X+100,c.position.y,I.Z);for(let i=0;i<45;i++)a.step(I.X,I.Z,false,0,.15,c);let draws=0,tri=0;a.root.traverseVisible(o=>{if(o.isInstancedMesh){draws++;tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)*o.count/3}});assert(draws>0&&draws<140);assert(tri>0&&tri<1800000);const prior=a.root.children.filter(x=>x.visible).length;c.lookAt(I.X-100,c.position.y,I.Z);a.step(I.X,I.Z,false,1,.15,c);assert(prior>0);assert(a.root.children.some(x=>!x.visible));a.setQuality('low');for(let i=0;i<45;i++)a.step(I.X,I.Z,false,2,.15,c);let low=0;a.root.traverseVisible(o=>{if(o.isInstancedMesh)low+=(o.geometry.index?.count??o.geometry.attributes.position.count)*o.count/3});assert(low<tri);a.step(0,0);assert(!a.root.visible)});
test('integration uses shared coordinates for movement, minimap and water',()=>{const w=fs.readFileSync(path.join(root,'world.html'),'utf8'),m=fs.readFileSync(path.join(root,'assets/world-multiplayer.js'),'utf8');for(const k of ['return lostIsland.height(x,z)','lostIsland.worldX(S.x+locomotion.vx*dt)','lostIsland.mapDraw(c,mapX,mapY,scale)','lostIsland.depthTexture(THREE)','POI.push(...lostIsland.points)','makeBoat(lostIsland.dock.boatX','prehistoric.step(x,z,S.over','lostIsland.deckHeight(x,z)','lostIsland.collide(p,rad)'])assert(w.includes(k),k);assert(m.includes('window.PrehistoricIsland?.MAXX'));});
test('both plunge pools drain into one swimmable lake',()=>{
 for(let z=-165;z<=165;z++){
  const x=I.X+I.riverX(z),w=I.riverLevel(x,I.Z+z);
  assert.equal(w,8);assert(I.height(x,I.Z+z)<w-1.4);
 }
 assert.equal(I.riverLevel(I.dock.boatX,I.dock.boatZ),0);
 for(const t of data.trees)assert(!I.riverLevel(t.x,t.z));
});
test('viewpoints are dry, stable and collision free',()=>{
 for(const [,x,z] of I.outlooks){
  assert(I.height(x,z)>I.riverLevel(x,z)+1);
  assert(Math.hypot(I.height(x+2,z)-I.height(x-2,z),I.height(x,z+2)-I.height(x,z-2))/4<.48);
  assert(!I.collide({x,z},.5));
 }
});
test('Blender gorge contains colored stone and undergrowth meshes',()=>{
 const glb=fs.readFileSync(path.join(root,'assets/island/gorge.glb'));
 const gltf=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 for(const key of ['Gorge','MossBoulder','BirdNestFern']){
  const mesh=gltf.meshes.find(m=>m.name===key);
  assert(Number.isInteger(mesh.primitives[0].attributes.COLOR_0));
 }
});
console.log(n+' offshore island checks passed');
