const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const w=fs.readFileSync(path.join(__dirname,'../world.html'),'utf8'),before=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):null;
function extract(s){
 const a=s.match(/const routeTitles=(\[[\s\S]*?\]);/)[1],b=s.match(/const returns=(\[[^\n]+\]);/)[1];
 return [vm.runInNewContext(a),vm.runInNewContext(b)];
}
const routes=w.slice(w.indexOf('const roads=['),w.indexOf('for(const i of [2,4,5,7,8])'));
const count=(routes.match(/\b(?:route|bridgeRoute)\(/g)||[]).length+2; // existing cityHighway and cityStreet entries
assert.equal(count,15);
if(before){const [forward,back]=extract(before);assert.equal(forward.length,13);assert.equal(back.length,13);assert.throws(()=>{const translate=(ar,en)=>ar;translate(...forward[13])},TypeError);console.log('REPRODUCED original startup crash: route 14 spreads an undefined label')}
const [forward,back]=extract(w);assert.equal(forward.length,count);assert.equal(back.length,count);
const draw=w.match(/const localized=Array\.isArray\(label\)[^\n]+;\n\s*ctx\.fillText\(warning\?String\(label\?\?''\):L\.t\(localized\[0\],localized\[1\]\),474,79,356\);/)[0];
for(const lang of [0,1])for(let i=0;i<count;i++)for(const label of [forward[i],back[i],undefined,null]){
 let rendered;const ctx={fillText:t=>{rendered=t}},L={t:(a,b)=>[a,b][lang]};vm.runInNewContext(draw,{label,number:i+1,warning:false,L,ctx});assert.equal(typeof rendered,'string');assert(rendered.length>0);
}
assert(forward[13][1].includes('Arar International Airport'));assert(forward[14][1].includes('Al-Waha Regional Airport'));assert.equal(back[14][1],'East Highway');assert(w.includes("AIRPORT.grade(HM,N,CELL,HALF,LAND_Y)"));console.log('PASS 120 route-sign rendering cases in Arabic and English, including missing labels; new airport route retained');
