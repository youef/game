const T=require('../vendor/three.min.js');
require('../assets/marine-craft.js');
const root=MarineCraft.model(T,0);
function serialize(o){
 const attrs=o.geometry?.attributes;
 return {name:o.name,p:o.position.toArray(),q:o.quaternion.toArray(),material:o.material?.name,
 color:o.material?.color.toArray(),metal:o.material?.metalness,rough:o.material?.roughness,
 vertices:attrs&&Array.from(attrs.position.array),uv:attrs&&Array.from(attrs.uv.array),
 faces:o.geometry&&Array.from(o.geometry.index.array),children:o.children.map(serialize)};
}
process.stdout.write(JSON.stringify(serialize(root)));
