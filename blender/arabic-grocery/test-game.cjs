const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const THREE=require(path.join(root,'vendor/three.min.js'));
const window={GameI18n:{t:a=>a,bindCanvas:(texture,draw)=>{draw();return texture}}};
const document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
vm.runInNewContext(read('assets/arabic-grocery.js'),{window,THREE,document,console});
for(const mobile of [false,true]){
 window.frontierMobile=mobile;
 const city=new THREE.Group(),cityBoxes=[],cityDoors=[],cityPlaces=[];
 window.addArabicGrocery({THREE,city,cityBoxes,cityDoors,cityPlaces,
    standard:()=>new THREE.MeshBasicMaterial(),loadGLBFile:()=>{throw Error('Unexpected model load')}},494,522,4.56);
 assert.equal(cityDoors.length,1);
 assert.equal(cityPlaces.length,1);
 const door=cityDoors[0];
 assert.equal(door.swing,1);
 assert.ok(Math.abs(window.grocerySpawn.z-door.z)<3.1);
 assert.ok(cityBoxes.some(b=>b.cameraOnly));
 assert.equal(cityBoxes.length,9);
 assert.equal(city.children.length,2);
 const entrance=cityBoxes.filter(b=>!b.cameraOnly&&
    Math.abs(b.x-door.x)<b.w/2+.45&&Math.abs(b.z-(door.z+1))<b.d/2+.45);
 assert.equal(entrance.length,0,'Entrance must remain walkable');
 assert.equal(cityBoxes.filter(b=>b.w>1.6&&b.w<2&&b.d>7&&b.d<8).length,3);
}
let scripts=0;
for(const m of read('index.html').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(/src=|type=[^ >]*module|type=[^ >]*json/i.test(m[1]))continue;
 new vm.Script(m[2]);scripts++;
}
assert.ok(scripts>0);
console.log('Lightweight grocery, entrance, shelf collisions and game scripts passed.');
