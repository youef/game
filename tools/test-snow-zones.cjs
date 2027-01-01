const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global;const root=path.resolve(__dirname,'..'),T=require(path.join(root,'vendor/three.min.js'));
require(path.join(root,'assets/airport.js'));require(path.join(root,'assets/snow-play.js'));require(path.join(root,'assets/gathering-landmark.js'));const F=FrontierSnowPlay,w=fs.readFileSync(path.join(root,'world.html'),'utf8');
const cut=(a,b,start=0)=>{const i=w.indexOf(a,start),j=w.indexOf(b,i+1);assert(i>=0&&j>i,a);return w.slice(i,j)};
const network=new Function('THREE',`
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,hAt=()=>5;
 ${cut('function route(...nodes){','const PS=')}
 ${cut('const PS=','CITY.h=LAND_Y;')}
 CITY.h=5;
 ${cut('const bridges=[];','// First calculate the complete road profile')}
 ${cut('roads.forEach(rd=>{\n const raw=','// Grade each terrain vertex')}
 ${cut('roads.forEach(R=>{const width=roadWidth(R);','// Rivers cross the valleys')}
 ${cut('function roadInfo(x,z){','function padHeight(x,z){')}
 return {roads,CITY,clockRing,cityLane,roadClearance,roadWidth,junctionPads};
`)(T);
const {roads,CITY,clockRing,cityLane,roadClearance,roadWidth,junctionPads}=network;
let n=0;function test(name,f){f();console.log('PASS '+name);n++}
const special=(x,z)=>false,clearanceWithAirport=(x,z)=>Math.min(roadClearance(x,z),FrontierAirport.signed(x,z)),roadSafe=(p,r)=>F.roadSafe(p.x,p.z,r,clearanceWithAirport,CITY,clockRing,special);
test('actual world road network has all routes and rounded intersections',()=>{assert.equal(roads.length,15);assert(junctionPads.length>=10);for(const R of roads)for(const p of [R[0],R[Math.floor(R.length/2)],R.at(-1)])assert(roadClearance(p.x,p.z)<=0)});
test('Airport access joins the existing highway and all runways remain clear of roads and snow objects',()=>{const spur=roads[13];assert.equal(roads[14].kind,'airport');assert.equal(spur[0].x,-965);assert.equal(spur[0].z,-510);assert.equal(spur.at(-1).x,-838);assert.equal(spur.at(-1).z,-510);for(const R of roads)for(const p of R)assert(!FrontierAirport.runway(p.x,p.z,12));for(const R of roads.slice(13))for(const p of R)assert(!roadSafe(p,F.SNOWMAN_RADIUS));for(let z=-850;z<=-330;z+=10)for(let x=-838;x<=-640;x+=10)assert(!roadSafe({x,z},F.SNOWMAN_RADIUS))});
test('city grid, clock junction, road edges and road pads rejected at full footprint',()=>{
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  const x=CITY.x+i*48,z=CITY.z+j*48;
  for(const [dx,dz] of [[0,0],[5.95,17],[6.7,17],[17,6.7],[17,0]])if(Math.max(Math.abs(x+dx-CITY.x),Math.abs(z+dz-CITY.z))<=106)assert(!roadSafe({x:x+dx,z:z+dz},F.SNOWMAN_RADIUS));
 }
 for(let i=0;i<24;i++){const a=i*Math.PI/12;assert(!roadSafe({x:clockRing.x+Math.cos(a)*14,z:clockRing.z+Math.sin(a)*14},F.PILE_RADIUS))}
 for(const p of junctionPads)assert(!roadSafe(p,F.PILE_RADIUS));
});
test('special road/dock/trail footprint rejects objects even when their centres are outside',()=>{
 const far=()=>Infinity,city={x:470,z:450},clock={x:470,z:402};
 const strip=(x,z)=>Math.abs(z)<=3&&Math.abs(x)<50;
 assert(!F.roadSafe(0,4.5,F.PILE_RADIUS,far,city,clock,strip));
 assert(!F.roadSafe(0,5,F.SNOWMAN_RADIUS,far,city,clock,strip));
 assert(F.roadSafe(0,8,F.SNOWMAN_RADIUS,far,city,clock,strip));
});
test('Pearl Tower real ring, feeder, curbs and approach are reserved independently of road grid',()=>{
 const site={x:100,z:100,ring:{x:180,z:100},road:{x:260,z:140}};
 const clearance=(x,z)=>gatheringSnowClearance(site,x,z);
 const n=(p,r)=>F.roadSafe(p.x,p.z,r,clearance,CITY,clockRing);
 for(let d=0;d<=20.5;d+=.5)for(let i=0;i<36;i++){const a=i*Math.PI/18;assert(!n({x:180+Math.cos(a)*d,z:100+Math.sin(a)*d},F.PILE_RADIUS));}
 for(let k=0;k<=20;k++){const f=k/20,x=180+80*f,z=100+40*f;for(let side=-9;side<=9;side+=1)assert(!n({x:x-side*.4472,z:z+side*.8944},F.SNOWMAN_RADIUS))}
 for(let x=100;x<=180;x+=2)assert(!n({x,z:100},F.PILE_RADIUS));
 assert(n({x:130,z:137},F.SNOWMAN_RADIUS));
 const test=F.layoutSites(180,100,()=>5,n);
 for(const p of [...test.men,...test.balls])assert(clearance(p.x,p.z)>2.35+F.PILE_RADIUS);
});
test('real-map sampling of every road, junction and urban block has no overlapping snow objects',()=>{
 const locations=[];for(const R of roads)for(let i=0;i<R.length;i+=Math.max(1,Math.floor(R.length/12)))locations.push(R[i]);
 locations.push(...junctionPads);for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)locations.push({x:CITY.x+48*i,z:CITY.z+48*j});
 let count=0,minimum=Infinity;for(const loc of locations){
  const L=F.layoutSites(loc.x,loc.z,()=>5,roadSafe);
  for(const [list,r] of [[L.men,F.SNOWMAN_RADIUS],[L.balls,F.PILE_RADIUS]])for(const p of list){
   count++;const clearance=Math.min(roadClearance(p.x,p.z),F.urbanClearance(p.x,p.z,CITY,clockRing));minimum=Math.min(minimum,clearance-r);
   assert(clearance>r+2.35-1e-8);
   for(const fraction of [0,.5,1])for(let i=0;i<16;i++){
    const angle=i*Math.PI/8,v=r*fraction,px=p.x+Math.cos(angle)*v,pz=p.z+Math.sin(angle)*v;
    assert(!cityLane(px,pz));assert(roadClearance(px,pz)>0);
   }
  }
  for(const p of L.balls)for(const q of L.men)assert(Math.hypot(p.x-q.x,p.z-q.z)>=1.95-1e-8);
  for(let i=0;i<L.balls.length;i++)for(let j=i+1;j<L.balls.length;j++)assert(Math.hypot(L.balls[i].x-L.balls[j].x,L.balls[i].z-L.balls[j].z)>=1.8-1e-8);
 }
 assert(count>1500);console.log('  '+locations.length+' actual-map locations; '+count+' prop placements; min edge gap '+minimum.toFixed(2)+'m');
});
test('stable spots, paired side piles, impossible cells and reservations',()=>{
 const always=()=>true;
 const a=F.layoutSites(100,100,()=>1,always),b=F.layoutSites(101,101,()=>1,always);
 assert(a.men.length&&a.balls.length);const paired=a.balls.filter(p=>p.key.startsWith('m:'));assert(paired.length);
 for(const p of a.men){const q=b.men.find(q=>q.key===p.key);if(q)assert.deepEqual(q,p)}
 const no=F.layoutSites(100,100,()=>1,()=>false);assert.equal(no.men.length+no.balls.length,0);
 const r=a.men[0],reserved=F.layoutSites(100,100,()=>1,always,[r]);for(const q of [...reserved.men,...reserved.balls])assert(Math.hypot(q.x-r.x,q.z-r.z)>1.8);
});
test('real game uses same safety path for decorative props, ground collection and remote build',()=>{
 const snow=fs.readFileSync(path.join(root,'assets/snow-play.js'),'utf8'),i=w.indexOf('window.snowPlay=window.FrontierSnowPlay.create');
 const block=w.slice(i,w.indexOf('worldMP.bindGame',i));
 for(const key of ['snowDistrictClearance,CITY,clockRing','landmarkPavement','portDeckHeight','trailAt','lostIsland.pathDist','cityDoors.some','seatPoints.some','frontierSurvival.structures','resolveV','Math.abs(y2-y)'])assert(block.includes(key),key);
 assert(snow.includes("open(v.to,SNOWMAN_RADIUS,'snowman')"));assert(snow.includes("open(p,SNOWMAN_RADIUS,'snowman')"));assert(snow.includes('!gatherAllowed(true)'));
});
console.log(n+' road-safe snow placement checks passed')
