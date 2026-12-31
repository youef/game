const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');global.window=global;require('../vendor/tabler-hud-icons.js');require('../assets/hud-icons.js');
const H=HudIcons;
for(const name of ['pack','fist','shot','jump','run','car','exit','brake','nitro','flame','menu','collect','throw','build','motion','scope'])assert.match(H.svg(name),/<svg.+aria-hidden="true"/);
for(const [label,expected] of [['اعتذار','message-heart'],['جلوس','hand-click'],['أخذ الزي','shirt'],['حمل','users'],['إنزال','arrow-down'],['المصعد · الساحة','elevator'],['تسوية الأرض','tools'],['حفر الأرض','shovel'],['قطع خشب','axe'],['كسر صخر','pick'],['فتح الباب','door-enter'],['إغلاق الباب','door-exit'],['غوص','swimming'],['تسلّق الجدار','ladder'],['بناء رجل ثلج','hand-click']]){
 assert.equal(H.contextIcon(label),expected);assert(H.mask(expected).startsWith('url("data:image/svg+xml,'));
}
assert.equal(H.contextIcon('قيام',{id:'sitNearby'}),'arrow-up');
assert.equal(H.contextIcon('جلوس',{id:'sitNearby'}),'armchair');
assert.equal(H.contextIcon('Apologize'),'message-heart');
const world=fs.readFileSync(path.join(root,'world.html'),'utf8'),css=fs.readFileSync(path.join(root,'assets/hud-icons.css'),'utf8');
assert(world.includes('tabler-hud-icons.js?v=3.31.0'));assert(world.includes('hud-icons.css?v=icons21'));
assert(css.includes('font-size:0!important'));assert(css.includes('focus-visible'));assert(css.includes('weapon-ammo'));
console.log('PASS 16 library icons, 18 context states, accessibility and cache revision');
