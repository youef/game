// Each recipe key names a GLB exported from the Blender kit in assets/survival.
(function(){
 const recipes={
  floor:['أساس',4,2],wall:['جدار',3,0],door:['مدخل وباب',4,1],window:['جدار بشباك',3,1],
  najdWall:['جدار نجدي مشرف',2,5],najdDoor:['مدخل نجدي',4,4],rawshan:['روشان حجازي',7,3],
  stairs:['درج',5,1],roof:['سطح / أرضية علوية',4,1],bench:['منضدة صناعة',4,2],fence:['سور',3,1],gate:['بوابة السور',5,2],farm:['حوض زراعة',3,1],pool:['مسبح',6,16],paving:['بلاط حديقة',0,4],cabana:['جناح الحديقة',12,6],pergola:['جلسة مظللة',8,2]
 };
 const tools={axe:['فأس',2,1],pick:['معول',2,2],hammer:['مطرقة',2,1],sickle:['منجل',2,1],shovel:['مجرفة',2,2],mallet:['مطرقة نجار',3,1],saw:['منشار',3,2]};
 const edges=['najdWall','najdDoor','rawshan','wall','window','door','fence','gate'];
 for(const [id,spec] of Object.entries(window.diyar)){
  recipes[id]=[spec.ar,spec.wood,spec.stone];
  if(spec.category==='edge')edges.push(id);
 }
 window.survivalCatalog={recipes,tools,edges};
})();
