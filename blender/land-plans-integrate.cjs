const fs=require('fs');
function integrate(s){
 const edits=[
  ['<script src="./vendor/three.min.js">','<script src="./assets/land-plans.js"></script>\n<script src="./vendor/three.min.js">'],
  ["const roadWidth=R=>R.kind==='highway'?7:R.kind==='urban'?4.6:2.8", "const roadWidth=R=>R.kind==='highway'?12:R.kind==='urban'?9:6"],
  ['for(let it=0;it<3;it++){const o=[pts[0]];', `// Prefer long, traversable straight sections before rounding corners.
 const clearLine=(a,b)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/4);let prev=hAt(a[0],a[1]);
  for(let k=1;k<=n;k++){const x=lerp(a[0],b[0],k/n),z=lerp(a[1],b[1],k/n),h=hAt(x,z);
   if(seaR(x,z)<=1.12||h<=-8||Math.abs(h-prev)>1.6)return false;prev=h}return true};
 const simple=[pts[0]];for(let i=0;i<pts.length-1;){let j=Math.min(pts.length-1,i+16);while(j>i+1&&!clearLine(pts[i],pts[j]))j--;simple.push(pts[j]);i=j}pts=simple;
 for(let it=0;it<3;it++){const o=[pts[0]];`],
  ['photoDisplays=window.createPhotoDisplays(', 'window.createLandPlans({THREE,scene,roads,roadWidth,hAt,city:CITY,half:HALF,tp,close:()=>setMenuOpen(false)});\nphotoDisplays=window.createPhotoDisplays(']
 ];
 for(const [a,b] of edits){if(s.split(a).length!==2)throw Error('Unexpected source: '+a);s=s.replace(a,b)}
 return s;
}
module.exports=integrate;
if(require.main===module){const p=require('path').resolve(__dirname,'../index.html');fs.writeFileSync(p,integrate(fs.readFileSync(p,'utf8')))}
