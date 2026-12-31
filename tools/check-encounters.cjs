const assert=require('node:assert/strict');
const buttons=[];
global.window={addContextAction:b=>buttons.push(b),motionPose(){},heroStrike(){}};
global.document={createElement:()=>({style:{},dataset:{}})};
require('../assets/encounters.js');
class V{
 set(x,y,z){Object.assign(this,{x,y,z});return this}
 copy(v){return this.set(v.x,v.y,v.z)}
 clone(){return new V().copy(this)}
}
const S={x:0,y:0,z:0,grounded:true,fa:0},g={visible:true,parent:{visible:true},position:new V().set(0,0,.4),rotation:{y:0,set(){}},scale:{y:1},userData:{motion:true}};
const npc={g},guards=[],camp=[npc];
let coins=0,damage=0,alerts=0,lines=0;
window.frontierSurvival={credit(v){coins+=v;return true}};
const e=window.createEncounters({S,guards,camp,paths:[],ground:()=>0,ready:()=>true,msg:()=>lines++,
 combat:{reach:()=>true,damage:n=>damage+=n},residents:{animate(){}},patrol:{alert:()=>alerts++}});
e.collide();assert(S.z<0);e.collide();assert.equal(lines,1);buttons[3].onclick();assert.equal(lines,2);
g.userData.child=true;assert(!e.punch());g.userData.child=false;
assert(e.punch());e.step(.6,1);e.step(.2,1.2);assert.equal(damage,8);
const random=Math.random;Math.random=()=>.5;
e.punch();e.punch();Math.random=random;e.step(.4,2);
assert(npc.down);assert(!e.punch());
const [search,,lift]=buttons;
search.onclick();search.onclick();assert.equal(coins,10);
lift.onclick();S.x=10;e.step(61,63);assert(e.carrying);assert(g.position.x>9);
lift.onclick();e.step(.1,64);assert(!e.carrying);assert.equal(g.position.x,10);
e.step(61,125);assert(!npc.down);assert.equal(g.position.x,0);
camp.pop();npc.role='gate';guards.push(npc);S.x=0;
for(let i=0;i<4;i++)e.punch();
assert(npc.down);assert(alerts>0);
console.log('Collision, retaliation, loot once, shoulder carry, recovery and guards OK');
