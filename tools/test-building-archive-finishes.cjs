'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
global.window=global;global.self=global;const T=global.THREE=require('../vendor/three.min.js');
global.createImageBitmap=async()=>({width:1,height:1,close(){}});
require('../vendor/GLTFLoader.js');require('../assets/field-grips.js');require('../assets/modern.js');
const F=FrontierBuildFinishes,atlas=path.join(__dirname,'../assets');
const files=new Map(),count=new Map();
const fixtureDir=fs.existsSync(path.join(atlas,'survival','shovel.glb'))?path.join(atlas,'survival'):path.join(__dirname,'../models');
function getFile(id){return path.join(fixtureDir,id+'.glb');}
function loadActual(id){const b=fs.readFileSync(getFile(id));return new Promise((res,rej)=>new T.GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',x=>res(x.scene),rej));}
const inputLoader={load(url,ok,progress,fail){count.set(url,(count.get(url)||0)+1);const texture=new T.Texture();texture.name=url;files.set(url,texture);ok(texture);return texture}};
function mats(model){const a=[];model.traverse(o=>{if(o.isMesh)a.push(...(Array.isArray(o.material)?o.material:[o.material]))});return a;}
function extents(model){const b=new T.Box3().setFromObject(model);return [...b.min.toArray(),...b.max.toArray()];}
function el(){const selectors=new Map();return {style:{},dataset:{},classList:{toggle(){}},append(){},after(){},remove(){},focus(){},setAttribute(){},addEventListener(){},contains(){return false},closest(){return this},querySelector(s){if(s==='small')return null;if(!selectors.has(s))selectors.set(s,el());return selectors.get(s)}}}
(async()=>{
 assert(await F.prepare(T,inputLoader));assert(await F.prepare(T,inputLoader));assert([...count.values()].every(n=>n===1));
 for(const channels of Object.values(F.sets))for(const [channel,name] of Object.entries(channels)){
  const t=files.get('./assets/'+name);assert(t);assert.equal(t.wrapS,T.RepeatWrapping);assert.equal(t.encoding,channel==='color'?T.sRGBEncoding:T.LinearEncoding);
 }
 for(const id of ['axe','pick','hammer','sickle','shovel','mallet','saw']){
  const model=await loadActual(id);const before=extents(model);
  FieldGrips.finish(T,model,true);const n=F.applyModel(T,model,id);assert(n>=2,id);assert.deepEqual(extents(model),before);
  const wood=mats(model).find(m=>m.name==='Oiled walnut'),metal=mats(model).find(m=>m.name==='Brushed metal');
  assert.equal(wood.map,F.textures(T,'timber').color);assert.equal(wood.bumpMap,F.textures(T,'timber').bump);
  assert.equal(metal.map,F.textures(T,'metal').color);assert.equal(metal.normalMap,F.textures(T,'metal').normal);
  model.traverse(o=>{if(o.isMesh&&o.material.userData.frontierBuildTexture)assert(o.geometry.attributes.uv?.count===o.geometry.attributes.position.count)});
 }
 const wall=await loadActual('najdWall');assert(F.applyModel(T,wall,'najdWall')>=2);assert(mats(wall).some(m=>m.name==='Lime plaster'&&m.map===F.textures(T,'plaster').color));
 const house=await loadActual('villa'),hbox=extents(house);assert(F.applyModel(T,house,'villa')>=2);assert.deepEqual(extents(house),hbox);
 const painted=mats(house).find(m=>m.name==='Woven and earthen');assert(painted.vertexColors&&painted.normalMap===F.textures(T,'plaster').normal);
 const floor=await loadActual('floor'),b=extents(floor),cedar=mats(floor).find(m=>m.name==='Oiled cedar 0'),original=cedar.map;
 assert(F.applyModel(T,floor,'floor')>0);assert.equal(cedar.map,original);assert.equal(cedar.bumpMap,F.textures(T,'timber').bump);assert.deepEqual(extents(floor),b);
 const pack=await loadActual('modern'),kit=modernKit(T,pack),marble=kit.model('floor',1),metal=kit.model('floor',7);
 assert(marble&&metal&&kit.supports('floor'));assert(mats(marble).some(m=>m.name==='Finish'&&m.normalMap===F.textures(T,'marble').normal));
 assert(mats(metal).some(m=>m.name==='Finish'&&m.map===F.textures(T,'metal').color));assert.equal(kit.price(1),80);assert.equal(kit.price(7),120);
 const Q=Object.create(T);assert.equal(await F.prepare(Q,{load(url,yes,p,no){no(new Error('missing'))}}),false);
 const fallback=new T.MeshStandardMaterial({map:new T.Texture()});const old=fallback.map;
 assert(!F.applyMaterial(Q,fallback,'timber',{replaceMap:true}));assert.strictEqual(fallback.map,old);
 // Run real survival setup and action dispatch. The actual shovel, floor, modern pack
 // are loaded; unrelated resource/decor assets are simple stand-ins to isolate construction.
 require('../assets/diyar.js');require('../assets/survival-catalog.js');require('../assets/diyar-build.js');
 const actual={shovel:await loadActual('shovel'),floor:await loadActual('floor'),modern:await loadActual('modern')};
 T.GLTFLoader.prototype.loadAsync=async function(url){const n=String(url).split('/').at(-1).split('.')[0];if(actual[n])return {scene:actual[n].clone(true)};
  const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(.5,.5,.5),new T.MeshStandardMaterial({name:n==='glove'?'Glove':'Woven and earthen'})));return {scene:g};};
 global.document={createElement:el,body:el(),activeElement:null};global.addEventListener=()=>{};
 global.GameI18n={t:(a,b)=>a};global.fieldIcon=()=>'<i></i>';
 const originalSave={wood:100,stone:100,food:80,water:80,coins:200,owned:[],parts:[{kind:'floor',x:20,y:0,z:20,r:0,finish:1,level:0,cellX:20,cellZ:20}],tool:'',communityGiftVersion:1,origin:[200,200]};
 const storage=new Map([['frontier-settlement-v1',JSON.stringify(originalSave)]]);global.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 const scene=new T.Scene(),hand=new T.Group(),S={x:0,y:0,z:0,fa:0};let edited=null;
 require('../assets/survival.js');const game=await startSurvival({scene,S,ground:()=>0,water:()=>false,blocked:()=>false,damage(){},hand,active:()=>true,notify(){},editTerrain:p=>edited=p});
 assert.equal(game.state.parts.length,1);const restored=[...game.structures()][0];assert(mats(restored.m).some(m=>m.name==='Finish'&&m.normalMap===F.textures(T,'marble').normal));
 await game.action('tool-shovel');assert.equal(game.state.tool,'shovel');assert(game.state.owned.includes('shovel'));assert(game.carrying);
 assert(mats(hand).some(m=>m.name==='Oiled walnut'&&m.bumpMap===F.textures(T,'timber').bump));
 await game.action('dig');assert(edited&&edited.y===-.25);assert(game.state.terrain.length===1);
 await game.action('hands');assert(!game.carrying);
 const source=fs.readFileSync(path.join(atlas,'survival.js'),'utf8');assert(source.includes('creditAirportJob'));assert(source.includes('await finishesReady;buildFinishes?.applyModel'));
 console.log('PASS: actual seven construction tools, villa/floor GLB geometry, existing cedar color preserved, marble/metal studio, shared texture cache and fallback, real survival restore/equip/dig action.');
})().catch(e=>{console.error(e);process.exitCode=1});
