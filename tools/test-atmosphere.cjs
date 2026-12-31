const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');global.window=global;const T=require(path.join(root,'vendor/three.min.js'));require(path.join(root,'assets/atmosphere.js'));
const a=FrontierAtmosphere,w=fs.readFileSync(path.join(root,'world.html'),'utf8'),fx=fs.readFileSync(path.join(root,'assets/world-effects.js'),'utf8');
const pre=w.slice(w.indexOf('const PRE={'),w.indexOf('const ORD='));
const profiles=Function('window',pre+';return PRE;')(global);
let checks=0;
for(const [id,p] of Object.entries(profiles)){
 assert(p.top&&p.hor&&p.fc&&p.n);assert(p.hor.every((n,i)=>n===p.fc[i]),'horizon and fog must match');assert(p.fn>=0&&p.ff>p.fn);assert(p.y>0&&p.y<1);assert(p.night>=0&&p.night<=1);assert(p.az>=-Math.PI&&p.az<=Math.PI);
 const color=a.displayFog(new T.Color(...p.fc),p.ex,new T.Color());assert([color.r,color.g,color.b].every(n=>Number.isFinite(n)&&n>=0&&n<=1));
 for(const mode of ['low','auto','high','ultra']){const tier=a.tier(mode,true);assert(tier>=0&&tier<=2)}
 console.log('PASS profile',id);checks++;
}
assert.equal(Object.keys(profiles).length,12);assert.equal(profiles.snow.snow,1);assert(profiles.nightSnow.snow&&profiles.nightSnow.night);assert(profiles.blizzard.ff<profiles.snow.ff);assert(profiles.dawn.az!==profiles.sunset.az);assert(profiles.mist.ff<profiles.clouds.ff);assert(profiles.nightRain.night&&profiles.nightRain.rain);
const uniforms={uTop:{value:new T.Color()},uHor:{value:new T.Color()}},mesh=a.make(T,uniforms,true);
assert.equal(mesh.material.uniforms,uniforms);assert.equal(uniforms.uTier.value,1);assert.equal(a.tier('low',false),0);assert.equal(a.tier('auto',false),2);assert(w.includes('rg2.setDrawRange(0,2*'));assert(w.includes('SKYU.uNight.value=A.night'));assert(w.includes('displayFog(A.fc,A.ex,scene.fog.color)'));assert(fx.includes('skyU.uFlash.value=flash.value'));assert(fx.includes('windAudio(inside)'));assert(w.indexOf('assets/atmosphere.js')<w.indexOf('FrontierAtmosphere.make'));console.log(checks+' atmospheric profiles + integration checks passed');
require('../assets/winter.js');
const winter=FrontierWinter;
assert.deepEqual([...winter.cycle].sort(),Object.keys(profiles).sort());
const clock=winter.forecast();
let current='clear';
for(const next of [...winter.cycle.slice(1),'clear']){
 assert.equal(clock.advance(299,current),undefined);
 assert.equal(clock.remaining,1);
 current=clock.advance(1,current);
 assert.equal(current,next);
}
clock.setMinutes(10);assert.equal(clock.minutes,10);
clock.setMinutes(0);assert.equal(clock.minutes,0);assert.equal(clock.advance(9000,current),undefined);
clock.setMinutes(2);assert.equal(clock.minutes,2);clock.advance(110,'snow');clock.reset();
assert.equal(clock.advance(119,'snow'),undefined);assert.equal(clock.advance(1,'snow'),'blizzard');
const roof=winter.shelterMap(T);
const player={x:2000,y:45,z:411};
roof.update(player,[{...player,base:45,w:10,d:4,yaw:Math.PI/2}],[{p:{x:1990,y:48,z:411,kind:'roof'}}]);
assert(roof.inside(2000,46,415));assert(!roof.inside(2004,46,411));
assert(!roof.inside(2000,49.5,411));assert(roof.inside(1990,47,411));assert(!roof.inside(1990,48,411));
roof.update(player,[],[]);assert(!roof.inside(1990,47,411));
const scene=new T.Scene(),cover={},cam=new T.PerspectiveCamera(),material=new T.MeshStandardMaterial();
const testMesh=new T.Mesh(new T.BoxGeometry(),material);
scene.add(testMesh);
const system=winter.create(T,scene,cover,[],true),flakes=scene.children.find(o=>o.isPoints);
const program={...T.ShaderLib.standard,uniforms:{}};
material.onBeforeCompile(program);
assert(program.fragmentShader.includes('winterOpen(wp)'));assert(program.vertexShader.includes('instanceMatrix*winterP'));
cover.snow=1;cover.cover=.63;
system.step(.05,player,cam,400,0,false);
assert.equal(program.uniforms.winterDepth.value,.63);
assert(flakes.visible);assert.equal(flakes.geometry.drawRange.count,1800);
system.step(.05,player,cam,400,1,true);assert(!flakes.visible);
const late=new T.Mesh(new T.BoxGeometry(),new T.MeshPhongMaterial());scene.add(late);
system.step(1,player,cam,400,2,false);assert(late.material.customProgramCacheKey().includes('winter'));
assert.equal(flakes.geometry.drawRange.count,5000);
cover.snow=cover.cover=0;system.step(.1,player,cam,400,1,false);
assert(!flakes.visible);assert.equal(program.uniforms.winterDepth.value,0);
console.log('PASS full automatic cycle, manual period, shelters, streamed materials and snowfall tiers');
