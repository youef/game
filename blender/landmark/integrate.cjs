const fs=require('fs');
function integrate(s){
 const changes=[
  ['<script src="./assets/land-plans.js">','<script src="./assets/gathering-landmark.js"></script>\n<script src="./assets/land-plans.js">'],
  ['function surfaceAt(x,z){','function surfaceAt(x,z){const lm=window.landmarkSurface?.(x,z);if(lm!=null)return lm;'],
  ['window.createLandPlans({THREE,scene,roads,roadWidth,hAt,city:CITY,half:HALF,tp,close:()=>setMenuOpen(false)});',
   'window.installGatheringLandmark({THREE,scene,loadGLBFile,site:landmarkSite,OB,tp,POI,S});\nwindow.createLandPlans({THREE,scene,roads,roadWidth,hAt,city:CITY,half:HALF,tp,close:()=>setMenuOpen(false)});'],
  ['const nearSite=(x,z,m)=>','const landmarkSite=window.findGatheringSite({hAt,roadDist,isW,spawn:PS});\nconst inLandmark=(x,z)=>landmarkSite&&Math.hypot(x-landmarkSite.x,z-landmarkSite.z)<28;\nconst nearSite=(x,z,m)=>!inLandmark(x,z)&&('],
  ['<18+m;\nfunction mergeG','<18+m);\nfunction mergeG'],
  ['||nearSite(x,z,-14))continue','||inLandmark(x,z)||nearSite(x,z,-14))continue'],
  ['GROUND_SITES.filter(([x,z])=>!isW(x,z))','GROUND_SITES.filter(([x,z])=>!isW(x,z)&&!inLandmark(x,z))'],
  ['const rim=new THREE.InstancedMesh(rg,','for(let i=rocks.length-1;i>=0;i--)if(inLandmark(rocks[i][0],rocks[i][1]))rocks.splice(i,1);\nconst rim=new THREE.InstancedMesh(rg,']
 ];
 for(const [a,b] of changes){if(s.split(a).length!==2)throw Error('Unexpected source: '+a);s=s.replace(a,b)}
 return s;
}
module.exports=integrate;
if(require.main===module){const p=require('path').resolve(__dirname,'../../index.html');fs.writeFileSync(p,integrate(fs.readFileSync(p,'utf8')))}
