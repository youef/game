// Run with node tools/check-modern.cjs. Inspect actual exported GLB node names.
const assert=require('node:assert/strict'),fs=require('node:fs');
global.window=global;
require('../assets/modern.js');
const glb=fs.readFileSync(__dirname+'/../assets/survival/modern.glb');
const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
const nodes=new Map(doc.nodes.map(o=>[o.name,o]));
const kit=modernKit(null,{getObjectByName:id=>nodes.get(id)});
for(const name of ['floor','door','window','wall','paving','roof','gate','fence']){
 assert(kit.supports(name),name);
 for(const family of ['stone','rib'])assert(nodes.has(family+'_'+(name==='gate'?'door':name)));
}
for(const family of ['stone','rib']){
 for(const part of ['leaf','landing'])assert(nodes.has(family+'_'+part));
 const node=nodes.get(family+'_leaf');
 assert(!node.translation,'Keep the leaf pivot at the hinge');
 const spans=doc.meshes[node.mesh].primitives.map(p=>doc.accessors[p.attributes.POSITION]);
 assert(Math.max(...spans.map(p=>p.max[0]))<=1.341);
 assert(Math.min(...spans.map(p=>p.min[0]))>=0);
}
for(const id of [0,-1,13,'1',1.5,null])assert(!kit.valid(id));
for(let id=1;id<=12;id++){
 assert(kit.valid(id));
 assert.equal(kit.price(id),id>6?120:80);
 assert.equal(kit.price(id,id),0);
 assert.equal(kit.price(0,id),0);
}
assert.equal(kit.price(1,6),15);
assert.equal(kit.price(12,7),15);
assert.equal(kit.price(7,6),120);
console.log('Modern kit: 8 pieces, door pivots, landings, finish IDs and pricing OK');
