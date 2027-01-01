const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const T=require('../vendor/three.min.js'),source=fs.readFileSync(require.resolve('../assets/airport-landscape.js'),'utf8');
function api(doc=false){const box={window:{},...(doc?{document:{}}:{})};vm.runInNewContext(source,box);return box.window.FrontierAirportVisuals}
const shader=()=>({uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader});
const near={x:-826,y:4.26,z:-548},far={x:-826,y:4.26,z:-690},remote={x:0,y:4,z:0};
const fallback=api(),scene=new T.Scene(),g=fallback.create(T,scene,{ground:()=>4.26,mobile:true});
g.update(.016,remote,{},1);assert(!g.stats.loaded);
g.update(.016,near,{},2);assert(g.stats.loaded);assert.equal(g.stats.highLeaflets,2016);assert(g.stats.nearTrees>=2);
const nearCount=g.stats.grassBlades;g.update(.016,far,{rain:1,snow:1},3);assert.equal(g.stats.nearTrees,0);assert(g.stats.distantTrees>0);assert.equal(g.stats.imageDistantTrees,0);assert(g.stats.grassBlades<nearCount);
const concrete=fallback.material(T,new T.MeshStandardMaterial({color:0xa0a0a0}),'concrete',{repeatX:.8}),c=shader();concrete.onBeforeCompile(c);
assert(c.fragmentShader.includes('concretePhoto'));assert(c.fragmentShader.includes('0.8000'));assert.equal(c.uniforms.uConcreteReady.value,0);
assert(c.uniforms.uConcreteColor.value.isDataTexture);assert.equal(c.uniforms.uAirportWet.value,1);
const asphalt=fallback.material(T,new T.MeshStandardMaterial(),'asphalt'),a=shader();asphalt.onBeforeCompile(a);assert(!a.uniforms.uConcreteColor);assert(a.fragmentShader.includes('airportGrain'));
const failed=fallback.archiveTexture(T,'grassColor');assert(failed.failed&&!failed.ready.value);
g.update(.016,remote,{},5);assert(!g.stats.loaded);assert.equal(g.root.children.length,0);
// Simulate successful async Three.TextureLoader callback and verify actual THREE texture assignments,
// shader sampler switchover, no near-palm replacement, and distant-card geometry/fallback.
const requests=[];const savedLoader=T.TextureLoader;
T.TextureLoader=class {load(url,done,_,fail){const t=new T.Texture({width:512,height:url.includes('palm')?1024:512});requests.push({url,done,fail,t});return t}};
try{
 const V=api(true),garden=V.create(T,new T.Scene(),{ground:()=>4.26,mobile:true});
 const mat=V.material(T,new T.MeshStandardMaterial(),'concrete'),sh=shader();mat.onBeforeCompile(sh);
 assert.equal(sh.uniforms.uConcreteReady.value,0);
 garden.update(.016,far,{},1);assert(garden.stats.distantTrees>0);assert.equal(garden.stats.imageDistantTrees,0);
 assert(requests.some(r=>r.url.includes('ground_grass_01-normal.webp')));
 for(const r of requests){assert(fs.existsSync(require('node:path').resolve(__dirname,'..',r.url.split('?')[0])));r.done(r.t)}
 garden.update(.016,far,{rain:1,blizzard:1},1.1); // stationary async LOD swap
 assert(garden.stats.imageDistantTrees>0);assert.equal(garden.stats.distantTrees,garden.stats.imageDistantTrees);
 const cards=garden.root.getObjectByName('Archive palm cutout remote LOD');assert(cards.material.map);assert(cards.material.alphaTest>0);assert(cards.geometry.getAttribute('uv'));assert.equal(cards.material.map.wrapS,T.ClampToEdgeWrapping);
 const cs=shader();cards.material.onBeforeCompile(cs);assert(cs.vertexShader.includes('uGardenWind'));assert(cs.fragmentShader.includes('uGardenSnow'));assert.equal(cs.uniforms.uGardenSnow.value,1);
 const grass=garden.root.getObjectByName('Garden bed ground cover');assert(grass.material.map);assert(grass.material.normalMap);assert.equal(grass.material.map.encoding,T.sRGBEncoding);assert.equal(grass.material.normalMap.encoding,T.LinearEncoding);assert.equal(grass.material.map.wrapS,T.RepeatWrapping);
 const gs=shader();grass.material.onBeforeCompile(gs);assert(gs.fragmentShader.includes('uGardenSnow'));
 assert.equal(sh.uniforms.uConcreteReady.value,1);assert.equal(sh.uniforms.uConcreteSpecReady.value,1);assert.equal(sh.uniforms.uConcreteColor.value.wrapS,T.MirroredRepeatWrapping);
 garden.update(.016,near,{},3);assert.equal(garden.stats.highLeaflets,2016);assert(garden.stats.nearTrees>=2);assert.equal(garden.root.getObjectByName('Palm canopy detail 2').geometry.userData.leaflets,2016);assert.equal(garden.stats.imageDistantTrees,0);
 garden.update(.016,remote,{},5);assert(!garden.stats.loaded);assert(sh.uniforms.uConcreteReady.value);
 garden.update(.016,far,{},7);assert(garden.stats.imageDistantTrees>0);assert(garden.stats.loaded);assert.equal(requests.length,5); // texture cache reused, no extra loading
 // Error fallback includes only procedural leaf geometry; failed texture remains inert.
 T.TextureLoader=class {load(url,done,_,fail){fail(new Error('offline'));return new T.Texture()}};
 const E=api(true),eg=E.create(T,new T.Scene(),{ground:()=>4.26,mobile:true});eg.update(.016,far,{},1);assert(eg.stats.distantTrees>0);assert.equal(eg.stats.imageDistantTrees,0);assert(!eg.root.getObjectByName('Garden bed ground cover').material.map);
 const em=E.material(T,new T.MeshStandardMaterial(),'concrete'),es=shader();em.onBeforeCompile(es);assert.equal(es.uniforms.uConcreteReady.value,0);assert(es.uniforms.uConcreteColor.value.isDataTexture);
}finally{T.TextureLoader=savedLoader}
console.log('PASS original source-map paths, no-image fallback and async load, 2,016 real near palm leaves, far alpha LOD, grass color+normal, concrete color+spec shader wetness, asphalt remains separate, distance unload/cache reuse');
