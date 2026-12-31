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
assert.equal(Object.keys(profiles).length,9);assert(profiles.dawn.az!==profiles.sunset.az);assert(profiles.mist.ff<profiles.clouds.ff);assert(profiles.nightRain.night&&profiles.nightRain.rain);
const uniforms={uTop:{value:new T.Color()},uHor:{value:new T.Color()}},mesh=a.make(T,uniforms,true);
assert.equal(mesh.material.uniforms,uniforms);assert.equal(uniforms.uTier.value,1);assert.equal(a.tier('low',false),0);assert.equal(a.tier('auto',false),2);assert(w.includes('rg2.setDrawRange(0,2*'));assert(w.includes('SKYU.uNight.value=A.night'));assert(w.includes('displayFog(A.fc,A.ex,scene.fog.color)'));assert(fx.includes('skyU.uFlash.value=flash.value'));assert(fx.includes('windAudio(inside)'));assert(w.indexOf('assets/atmosphere.js')<w.indexOf('FrontierAtmosphere.make'));console.log(checks+' atmospheric profiles + integration checks passed');
