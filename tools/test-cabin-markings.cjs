const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
const T=require('../vendor/three.min.js');require('../assets/flight-interior.js');
let canvases=[],drawn=[];
const doc={createElement:()=>{let c={width:0,height:0};c.getContext=()=>new Proxy({},{
 get:(o,k)=>k==='fillText'?(text,x,y)=>drawn.push({c,text,x,y}):o[k]??(()=>{}),
 set:(o,k,v)=>(o[k]=v,true)
});canvases.push(c);return c}};
const inside=FrontierFlightInterior.create(T,new T.Scene(),doc,null);
const cabin=inside.cabin,sign=cabin.getObjectByName('Bilingual passenger row and cabin signs');
assert(sign&&sign.isMesh&&!sign.isInstancedMesh);const atlas=sign.material.map.image;
assert.equal(atlas.width,512);assert.equal(atlas.height,1024);
const labels=sign.userData.labels,rows=labels.slice(0,-2);
assert.equal(rows.length,32);assert.equal(labels.length,34);
assert.equal(new Set(rows.map(r=>r.join(':'))).size,32);
assert(rows.some(r=>r[0]==='14'&&r[1]==='A · B'));
assert(rows.some(r=>r[0]==='14'&&r[1]==='C · D'));
assert(!rows.some(r=>r[0]==='19'||r[0]==='28')); // no plaque in widened service gap or rear bulkhead
assert.deepEqual(labels.slice(-2),[['المقصورة','CABIN'],['أهلاً بكم','WELCOME']]);
assert.equal(drawn.filter(d=>d.c===atlas).length,68);
assert.equal(sign.geometry.index.count,34*6);
assert.equal(sign.geometry.attributes.uv.count,34*4);
for(const x of sign.geometry.attributes.uv.array)assert(x>0&&x<1);
for(const [name,n] of [['Passenger overhead service panels',32],['Passenger row plaque frames',32],['Passenger overhead air vents',64],['Passenger overhead reading light lenses',64],['Passenger overhead call buttons',32]]){
 const g=cabin.getObjectByName(name);assert(g?.isInstancedMesh,name);assert.equal(g.count,n);assert(g.instanceMatrix.array.every(Number.isFinite));
}
inside.root.updateMatrixWorld(true);
// Read row 14 from the aisle on each side. The one-sided meshes must face into the cabin.
for(const side of [-1,1]){
 const hits=new T.Raycaster(new T.Vector3(0,5.573,8.4),new T.Vector3(side,0,0),0,1.2).intersectObject(sign);
 assert(hits.length>0,'row label faces wrong way');
 assert(Math.abs(hits[0].point.x-side*1.016)<.002);
}
// Cabin view close range stays free of new details, including the user-adjusted look angles.
for(const mode of [2,3,6,9])for(const pan of [-1.25,-.8,0,.8,1.25])for(const tilt of [-.6,0,.6]){
 const v=inside.camera(T,mode,pan,tilt),dir=v.look.clone().sub(v.eye).normalize();
 assert.equal(new T.Raycaster(v.eye,dir,.001,.11).intersectObject(cabin,true).length,0,'camera occlusion '+[mode,pan,tilt]);
}
const noCanvas=FrontierFlightInterior.create(T,new T.Scene(),null,null);
assert(!noCanvas.cabin.getObjectByName(sign.name));assert.equal(noCanvas.cabin.getObjectByName('Passenger overhead service panels').count,32);
assert(fs.readFileSync(require.resolve('../world.html'),'utf8').includes('flight-interior.js?v=airport35-pro1-cc0-cabinmarks1'));
console.log('PASS 34 atlas signs, 32 row service panels and 5 instanced batches, bilingual glyph placement, aisle-facing row 14, 60 near-camera checks and canvas-free fallback');
