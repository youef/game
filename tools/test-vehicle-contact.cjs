const assert=require('assert'),{sweep}=require('../assets/vehicle-contact.js');
function check(to,blocked,from={x:0,z:0,th:0}){return sweep({from,to,offsets:[-1.5,1.5],radius:1.2,blocked});}
let hit=check({x:0,z:5,th:0},(p,_,r)=>Math.abs(p.z-4)<.05+r);assert(hit.hit&&hit.z<2);
assert.equal(check({x:0,z:5,th:0},()=>false).z,5);
hit=check({x:4,z:0,th:0},(p,_,r)=>Math.hypot(p.x-2,p.z)<r+.08);assert(hit.hit&&hit.x<1);
hit=check({x:0,z:0,th:Math.PI/2},(p,_,r)=>Math.hypot(p.x-2,p.z)<r+.08);assert(hit.hit&&hit.th<Math.PI/2);
assert(!check({x:0,z:-3,th:0},(p,_,r)=>Math.abs(p.z-4)<.05+r).hit);
console.log('PASS thin fence, tiny post, rotation clearance, reverse route, free motion');
