const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
let scripts=0;
for(const match of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)){
 if(match[1].trim()){new vm.Script(match[1]);scripts++}
}
for(const dir of ['assets/models-mobile','assets/packed']){
 for(const file of fs.readdirSync(path.join(root,dir))){
  const raw=fs.readFileSync(path.join(root,dir,file));
  const glb=dir.endsWith('packed')?zlib.gunzipSync(raw):raw;
  if(glb.readUInt32LE(0)!==0x46546c67||glb.readUInt32LE(4)!==2||glb.readUInt32LE(8)!==glb.length)throw Error('Invalid GLB: '+file);
  const length=glb.readUInt32LE(12),json=JSON.parse(glb.subarray(20,20+length));
  for(const a of json.accessors||[])if(a.bufferView!==undefined&&!json.bufferViews[a.bufferView])throw Error('Invalid accessor: '+file);
 }
}
console.log('Validated '+scripts+' inline scripts and mobile/packed GLBs.');
