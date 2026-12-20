from pathlib import Path
# Trigger the production repair workflow on the default branch.

path = Path("index.html")
source = path.read_text(encoding="utf-8")
if "// ROADBED_V2: terrain and pavement share one final profile" in source:
    print("Roadbed patch already applied.")
    raise SystemExit(0)

start_marker = "roads.forEach(R=>{const raw=R.map(p=>hAt(p.x,p.z))"
end_marker = "roads.forEach(R=>{const width=roadWidth(R);for(let i=0;i<R.length-1;i++){"
start = source.find(start_marker)
end = source.find(end_marker, start + len(start_marker))
if start < 0 or end < 0:
    raise SystemExit("Could not find the expected road/terrain block; refusing to alter the file.")

replacement = r'''// ROADBED_V2: terrain and pavement share one final profile
const ROAD_CELL=24,ROAD_QUERY=48,ROAD_LIFT=.14,ROAD_CROWN=.08;
const roadWidth=R=>R.kind==='highway'?7:R.kind==='urban'?4.6:2.8,RG=new Map();

// First calculate the complete road profile against the original terrain.
// Only after road heights are final do we blend the terrain shoulders.
roads.forEach(rd=>{
 const raw=rd.map(p=>hAt(p.x,p.z)),w=roadWidth(rd);
 rd.forEach((p,k)=>{
  let sum=0,weight=0;
  for(let d=-5;d<=5;d++){
   const wt=6-Math.abs(d),h=raw[clamp(k+d,0,rd.length-1)];
   sum+=h*wt;weight+=wt;
  }
  const a=rd[Math.max(0,k-1)],b=rd[Math.min(rd.length-1,k+1)];
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1;
  let base=sum/weight;
  // Keep the road deck just above the highest terrain sample under its width.
  for(const f of [-1,-.75,-.5,-.25,0,.25,.5,.75,1]){
   const h=hAt(p.x+dz/len*w*f,p.z-dx/len*w*f);
   base=Math.max(base,h+.035-ROAD_LIFT-ROAD_CROWN*(1-Math.abs(f)));
  }
  p.h=base;
 });
 // Two-way grade limiting removes sudden steps without flattening long slopes.
 for(let pass=0;pass<2;pass++){
  const forward=pass===0;
  for(let n=1;n<rd.length;n++){
   const i=forward?n:rd.length-1-n,j=forward?i-1:i+1;
   const a=rd[j],b=rd[i],limit=Math.hypot(b.x-a.x,b.z-a.z)*.085;
   b.h=clamp(b.h,a.h-limit,a.h+limit);
  }
 });
});

// Blend the terrain into the finalized road profile with a soft shoulder.
// This avoids the old mismatch where the road was raised after the ground
// had already been graded to an earlier height.
roads.forEach(rd=>{
 const w=roadWidth(rd),edge=w+11;
 rd.forEach(p=>{
  const i0=Math.floor((p.x+HALF-edge)/CELL),i1=Math.ceil((p.x+HALF+edge)/CELL);
  const j0=Math.floor((p.z+HALF-edge)/CELL),j1=Math.ceil((p.z+HALF+edge)/CELL);
  for(let j=Math.max(0,j0);j<=Math.min(N-1,j1);j++){
   for(let i=Math.max(0,i0);i<=Math.min(N-1,i1);i++){
    const d=Math.hypot(-HALF+i*CELL-p.x,-HALF+j*CELL-p.z);
    if(d<edge){
     const blend=1-sst(w*.85,edge,d);
     const idx=j*N+i;
     HM[idx]=lerp(HM[idx],p.h,blend);
    }
   }
  }
 });
});'''
updated = source[:start] + replacement + "\n" + source[end:]
path.write_text(updated, encoding="utf-8")
print(f"Patched {path}: {len(source)} -> {len(updated)} characters")
