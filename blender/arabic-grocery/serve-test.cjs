const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..');
http.createServer((req,res)=>{
  let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(file===root)file=path.join(root,'index.html');
  if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  fs.readFile(file,(err,data)=>{
    if(err){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript',
      '.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
    res.end(data);
  });
}).listen(8765,'127.0.0.1',()=>console.log('Local game: http://127.0.0.1:8765'));
