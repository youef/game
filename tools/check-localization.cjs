const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const storage=new Map(),document={
 readyState:'loading',documentElement:{lang:'',dir:''},body:null,
 addEventListener(){},getElementById(){return null},querySelector(){return null}
};
class CanvasContext{fillText(){}strokeText(){}}
const context={document,navigator:{language:'ar-SA'},CanvasRenderingContext2D:CanvasContext,
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
 CustomEvent:class{constructor(type,init){this.type=type;this.detail=init.detail}}};
context.window={dispatchEvent(){}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/english-ui.js'),'utf8'),context);
const L=context.window.GameI18n;
assert.equal(L.get(),'ar');assert.equal(document.documentElement.dir,'rtl');
let draws=0;const texture={};L.bindCanvas(texture,()=>draws++);
L.set('en');assert.equal(document.documentElement.dir,'ltr');assert.equal(storage.get('frontier-language'),'en');
assert.equal(L.translate('معرض السيارات'),'Vehicle showroom');
assert.equal(L.translate('ركوب مع السائق [E]'),'Ride with driver [E]');
L.set('ar');assert.equal(L.translate('Confirm character',true),'اعتماد الشخصية');
assert.equal(L.translate('معرض السيارات'),'معرض السيارات');assert.equal(draws,3);assert.equal(texture.needsUpdate,true);
console.log('Localization checks passed.');
