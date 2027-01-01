const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');global.createImageBitmap=async()=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
const memory=new Map();global.localStorage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');require('../assets/residents.js');
const F=FrontierCrew,W=FrontierWardrobe,material=key=>o=>o.getObjectByName('frontier-'+key).material,mesh=(o,k)=>o.getObjectByName('frontier-'+k),shader=()=>({uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 assert(F.isOutfit('travel')&&F.isOutfit('formal')&&F.isOutfit('workwear')&&F.isOutfit('winterwool'));
 assert.equal(W.preset('rakan','travel').fabric,'twill');assert.equal(W.preset('nawaf','winterwool').fabric,'wool');
 const customized={...W.preset('rakan','travel'),skin:'#ca9873',hairColor:'#3b2318',iris:'#527b65',jaw:20,stubble:55};
 const preserve=W.changeOutfit('rakan',customized,'formal');for(const k of ['skin','hairColor','iris','jaw','stubble'])assert.equal(preserve[k],customized[k]);
 assert.equal(W.normalize('rakan',{...customized,fabric:'wool'}).fabric,'wool');assert.equal(W.normalize('rakan',{fabric:'not-a-fabric'}).fabric,'cotton');
 for(const profile of F.profiles){
  const a=F.rig();assert(await F.dress(a,profile.id,W.preset(profile.id,'workwear')));
  const skin=mesh(a,'skin'),shirt=mesh(a,'shirt');
  assert(!a.userData.missingItem&&skin.isSkinnedMesh&&skin.geometry.getAttribute('skinIndex')&&skin.geometry.getAttribute('skinWeight'));
  assert(skin.material.map,'authored GLB face map absent');assert(skin.material.bumpMap?.isDataTexture);assert(skin.material.roughness>=.6&&skin.material.metalness===0);
  assert.equal(shirt.material.userData.frontierFabric,'twill');assert(shirt.material.map?.isDataTexture&&shirt.material.bumpMap?.isDataTexture);
  const bump=skin.material.bumpMap,cloth=shirt.material.bumpMap;F.fabric(a,new T.Texture(),new T.Texture());assert.equal(skin.material.bumpMap,bump);assert.equal(shirt.material.bumpMap,cloth);
  const s=shader();skin.material.onBeforeCompile(s);assert(s.uniforms.beardStrength&&s.fragmentShader.includes('faceWarm')&&s.fragmentShader.includes('roughnessFactor'));
  const bones=a.getObjectByName('Thigh.L');assert(bones?.isBone);const rest=bones.quaternion.clone();bones.rotation.x+=.25;assert(bones.quaternion.angleTo(rest)>.1);a.updateMatrixWorld(true);
  F.release(a);
 }
 const a=F.rig(),b=F.rig();assert(await F.dress(a,'rakan',customized));assert(await F.dress(b,'rakan',{...W.preset('rakan','night'),shirt:'#193152',skin:'#7f4936'}));
 const sa=mesh(a,'skin'),sb=mesh(b,'skin');assert.notEqual(sa.material,sb.material);assert.equal(sa.material.map,sb.material.map);assert.equal(sa.material.bumpMap,sb.material.bumpMap);
 assert.notEqual(sa.geometry,sb.geometry);const prev=sa.material.color.clone();const s=shader();sa.material.onBeforeCompile(s);assert.equal(s.uniforms.beardStrength.value,.55);
 assert(await F.dress(a,'rakan',{...customized,top:'thobe',headwear:'shemagh',drape:'classic',shirt:'#fffcf6'}));
 const thobe=mesh(a,'top0'),head=mesh(a,'Shemagh');assert(thobe.isSkinnedMesh&&thobe.material.userData.frontierDetail==='fabric');assert(head.material.map,'authored shemagh pattern must stay');
 assert(await F.dress(a,'rakan',{...customized,top:'summit',headwear:'off'}));assert(mesh(a,'top0').isSkinnedMesh);
 F.release(a);F.release(b);
 console.log('PASS actual three explorer GLB rigs, authored skin/eye textures, skin pore shader, per-actor dye and face slider, thobe/shemagh/jacket and immutable rig animation');
 // Resident generic uniform plus seated contact, and existing distance release.
 const residents=createResidents((m,t,dt,_a,_b,_c,_d,_e,rotate)=>{rotate('Thigh.L',Math.sin(t)*.2,0,0);return{height:0}});
 const civil=residents.create('man',852,{top:'long',shirt:'#344b44',bottom:'cargo',headwear:'off',outer:'off',scarf:'off'});
 for(let i=0;i<100&&!civil.userData.motion;i++){residents.animate(civil,0,i*.08,0,1,0);await sleep(10)}
 assert(civil.userData.motion);assert.equal(civil.userData.clothing.fabric,'twill');assert.equal(mesh(civil.userData.actor,'shirt').material.userData.frontierFabric,'twill');
 civil.userData.airlineSeat={floor:0,cushion:.48};residents.animate(civil,0,20,0,1,0);assert(Number.isFinite(civil.userData.actor.position.y));
 residents.animate(civil,0,21,0,100,0);assert(!civil.userData.actor);console.log('PASS actual resident generic work uniform, seated rig and distance resource release');
 // Successful async archive image delivery (standalone actual THREE materials); fallback lives
 // until load. A rapid style switch cannot receive stale color maps or overwrite shared dyes.
 delete require.cache[require.resolve('../assets/atelier.js')];global.document={};const pending=[];
 const originalLoader=T.TextureLoader;T.TextureLoader=class{load(url,done,_,fail){const t=new T.Texture({width:512,height:512});pending.push({url,done,fail,t});return t}};
 require('../assets/atelier.js');const A=FrontierAtelier,m=new T.MeshStandardMaterial({color:0x287aa0}),color=m.color.clone();
 A.finishFabric(m,'cotton');assert(m.map.isDataTexture);A.finishFabric(m,'check');assert(m.map.isDataTexture);
 for(const q of pending){assert(fs.existsSync(path.join(root,q.url.split('?')[0])));q.done(q.t)}
 assert(m.map.isDataTexture);assert(m.normalMap&&!m.bumpMap);assert(m.color.equals(color));assert.equal(m.userData.frontierFabric,'check');
 A.finishFabric(m,'cotton');assert(m.map.name.includes('Archive textile cotton-color'));assert(m.normalMap.name.includes('cotton-normal'));assert.equal(m.normalMap.encoding,T.LinearEncoding);
 const authored=new T.Texture();const preserved=new T.MeshStandardMaterial({map:authored});A.finishFabric(preserved,'wool',{replaceColor:false});
 for(const q of pending.filter(q=>q.url.includes('wool')))q.done(q.t);
 assert.equal(preserved.map,authored);assert(preserved.normalMap?.name.includes('wool-normal'));
 const disposed=new T.MeshStandardMaterial();A.finishFabric(disposed,'twill');const oldMap=disposed.map;disposed.dispose();for(const q of pending.filter(q=>q.url.includes('twill')))q.done(q.t);assert.equal(disposed.map,oldMap);
 // Explicit failure fallback with original normal coloring.
 delete require.cache[require.resolve('../assets/atelier.js')];T.TextureLoader=class{load(url,done,_,fail){fail(new Error('offline'));return new T.Texture()}};
 require('../assets/atelier.js');const failMat=new T.MeshStandardMaterial();FrontierAtelier.finishFabric(failMat,'wool');assert(failMat.map?.isDataTexture&&failMat.bumpMap?.isDataTexture&&!failMat.normalMap);
 T.TextureLoader=originalLoader;console.log('PASS archive texture async loading, generated fallback, original dyes, authored fabric pattern, rapid material switch and disposal');
 // Exercise existing studio choice event handlers with a minimal DOM adapter.
 class N{constructor(){this.innerHTML='';this.textContent='';this.scrollTop=0;this.children=[];this.selectors=new Map()}append(a){this.children.push(a)}querySelector(k){if(!this.selectors.has(k))this.selectors.set(k,new N());return this.selectors.get(k)}querySelectorAll(){return []}focus(){}setAttribute(){}remove(){}}
 global.document={createElement:()=>new N()};global.GameI18n={t:a=>a};global.requestAnimationFrame=fn=>{fn();return 0};global.cancelAnimationFrame=()=>{};
 require('../assets/studio.js');const shell=new N();let chosen=null,closed=null;
 const studio=createLookStudio(shell,F.profiles[0],{select:l=>chosen={...l},zoom(){},rotate(){},close:v=>{closed=v}});
 studio.start();const ui=shell.children[0],panel=ui.querySelector('.look-content');
 for(const key of ['travel','formal','workwear','winterwool','twill','wool'])assert(panel.innerHTML.includes('data-value="'+key+'"'),key+' missing from actual studio');
 const click=(act,key,value)=>{const b={dataset:{act,key,value},closest:()=>null};ui.onclick({target:{closest:()=>b}})};
 click('choose','base','travel');assert.equal(chosen.fabric,'twill');click('choose','fabric','wool');assert.equal(chosen.fabric,'wool');click('apply');assert.equal(closed,true);assert.equal(W.current('rakan').fabric,'wool');
 assert.equal(W.unpack('rakan','travel',W.pack('rakan',W.current('rakan'))).fabric,'wool');
 console.log('PASS new wardrobe materials and saved skin presets appear in actual studio UI and click/save/remote pack code');
})().catch(e=>{console.error(e);process.exitCode=1});
