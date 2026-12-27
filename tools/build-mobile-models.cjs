// Rebuild browser-friendly GLBs from the original models on Windows.
// Geometry and base colour are preserved. Secondary PBR maps are omitted.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),src=process.argv[2]?path.resolve(process.argv[2]):path.join(root,'assets/models'),out=process.argv[3]?path.resolve(process.argv[3]):path.join(root,'assets/models-mobile');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'frontier-textures-'));
fs.mkdirSync(out,{recursive:true});
try {
 const files=fs.readdirSync(src).filter(f=>f.endsWith('.glb')&&f!=='arabic-grocery.glb'),jobs=[];
 for(const file of files){
  const raw=fs.readFileSync(path.join(src,file)),len=raw.readUInt32LE(12);
  const json=JSON.parse(raw.subarray(20,20+len)),bin=raw.subarray(28+len);
  if(json.buffers.length!==1)throw Error('Expected one buffer: '+file);
  const textureIds=new Map(),imageIds=new Map(),images=[],textures=[];
  function useTexture(info){
   if(!info)return;
   const old=info.index;
   if(!textureIds.has(old)){
    const tex={...json.textures[old]},source=tex.source;
    if(source===undefined)throw Error('Unsupported texture source');
    if(!imageIds.has(source)){
     const image={...json.images[source]},view=json.bufferViews[image.bufferView];
     const key=jobs.length+'-'+images.length,filename=path.join(tmp,key+'.image');
     fs.writeFileSync(filename,bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength));
     imageIds.set(source,images.length);images.push({image,filename});
    }
    tex.source=imageIds.get(source);delete tex.extensions;
    textureIds.set(old,textures.length);textures.push(tex);
   }
   info.index=textureIds.get(old);
  }
  for(const mat of json.materials||[]){
   const p=mat.pbrMetallicRoughness;
   if(p){useTexture(p.baseColorTexture);delete p.metallicRoughnessTexture;p.metallicFactor=0;p.roughnessFactor=.85}
   delete mat.normalTexture;delete mat.occlusionTexture;delete mat.emissiveTexture;
   delete mat.extensions;
  }
  const imageViews=new Set((json.images||[]).map(i=>i.bufferView));
  jobs.push({file,json,bin,images,textures,imageViews});
 }
 cp.execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'resize-mobile-textures.ps1'),'-Folder',tmp],{stdio:'inherit',windowsHide:true});
 for(const job of jobs){
  const {file,json,bin,images,textures,imageViews}=job,parts=[],views=[],map=new Map();let offset=0;
  function append(data,original={}){
   const pad=(4-offset%4)%4;if(pad){parts.push(Buffer.alloc(pad));offset+=pad}
   const view={...original,buffer:0,byteOffset:offset,byteLength:data.length};
   parts.push(data);offset+=data.length;views.push(view);return views.length-1;
  }
  for(let i=0;i<(json.bufferViews||[]).length;i++){
   if(imageViews.has(i))continue;
   const v=json.bufferViews[i],start=v.byteOffset||0;
   map.set(i,append(bin.subarray(start,start+v.byteLength),v));
  }
  for(const a of json.accessors||[]){
   if(a.bufferView!==undefined)a.bufferView=map.get(a.bufferView);
   if(a.sparse){a.sparse.indices.bufferView=map.get(a.sparse.indices.bufferView);a.sparse.values.bufferView=map.get(a.sparse.values.bufferView)}
  }
  json.images=images.map(({image,filename})=>({...image,bufferView:append(fs.readFileSync(filename+'.png')),mimeType:'image/png'}));
  json.textures=textures;json.bufferViews=views;json.buffers=[{byteLength:offset}];
  // Texture transforms remain in use on base-colour texture infos.
  const transformed=JSON.stringify(json.materials||[]).includes('KHR_texture_transform');
  if(transformed){json.extensionsUsed=['KHR_texture_transform'];json.extensionsRequired=['KHR_texture_transform']}
  else{delete json.extensionsUsed;delete json.extensionsRequired}
  const js=Buffer.from(JSON.stringify(json)),jp=Buffer.alloc((4-js.length%4)%4,32),bp=Buffer.alloc((4-offset%4)%4);
  const binary=Buffer.concat([...parts,bp]),jsonChunk=Buffer.concat([js,jp]),header=Buffer.alloc(12),jh=Buffer.alloc(8),bh=Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(28+jsonChunk.length+binary.length,8);
  jh.writeUInt32LE(jsonChunk.length,0);jh.writeUInt32LE(0x4e4f534a,4);
  bh.writeUInt32LE(binary.length,0);bh.writeUInt32LE(0x004e4942,4);
  fs.writeFileSync(path.join(out,file),Buffer.concat([header,jh,jsonChunk,bh,binary]));
  console.log(file,Math.round((28+jsonChunk.length+binary.length)/1024)+' KiB');
 }
} finally {fs.rmSync(tmp,{recursive:true,force:true})}
