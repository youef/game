const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window=global.self=global;const T=global.THREE=require('../vendor/three.min.js');require('../vendor/GLTFLoader.js');global.createImageBitmap=async()=>({width:1,height:1,close(){}});
const root=path.resolve(__dirname,'..');
T.GLTFLoader.prototype.loadAsync=function(url){return new Promise((ok,fail)=>{try{const b=fs.readFileSync(path.join(root,url));this.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,fail)}catch(e){fail(e)}})};
const data=new Map([['frontier-outfit','night']]);global.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
require('../assets/frontier-crew.js');require('../assets/wardrobe.js');require('../assets/atelier.js');
const F=FrontierCrew,W=FrontierWardrobe,part=(o,k)=>o.getObjectByName('frontier-'+k);
(async()=>{
 assert.equal(F.profiles.length,4);assert.equal(F.profiles[3].name,'يوسف');assert.equal(W.current('yusuf').top,'thobe');assert.equal(W.current('yusuf').headwear,'off');assert.equal(W.current('yusuf').hair,'bare');assert.equal(W.current('yusuf').drape,'daily');
 const a=F.rig();assert(await F.dress(a,'yusuf',W.current('yusuf')));assert(!a.userData.missingItem,'real assets failed');assert(!part(a,'crown').visible&&!part(a,'Shemagh'));assert(await F.dress(a,'yusuf',{...W.current('yusuf'),hair:'fade'}));assert(part(a,'crown').visible);assert(await F.dress(a,'yusuf',{...W.current('yusuf'),headwear:'ghutra'}));
 const beard=part(a,'beard'),stubble=part(a,'beardStubble'),moustache=part(a,'moustache'),face=part(a,'beardBase'),ghutra=part(a,'Shemagh'),selvedge=part(a,'Selvedge'),thobe=part(a,'top0');
 for(const o of [beard,stubble,moustache,face,ghutra,selvedge,thobe])assert(o?.isSkinnedMesh&&o.geometry.attributes.skinIndex&&o.geometry.attributes.skinWeight,o?.name);
 assert(!part(a,'moustacheBase').material.transparent);assert(face.material.map&&face.material.transparent,'beard volume must be textured and feathered');assert(beard.geometry.attributes.color);assert(ghutra.material.map);assert(part(a,'brows').visible&&!part(a,'crown').visible);assert(part(a,'skin').material.map);assert(!part(a,'faceIllustration'));assert(part(a,'watch').isSkinnedMesh&&part(a,'ring').isSkinnedMesh&&part(a,'pen').visible&&part(a,'collar').visible);
 for(const o of [ghutra,thobe])assert.equal(o.morphTargetInfluences.length,3);
 const before=ghutra.morphTargetInfluences.slice();F.clothMotion(a,2.5,2.3,.85,.1);assert(ghutra.morphTargetInfluences.some((x,i)=>Math.abs(x-before[i])>.001));
 const head=a.getObjectByName('Head'),hand=a.getObjectByName('Hand.L');head.rotation.y=.4;hand.rotation.x=.3;a.updateMatrixWorld(true);beard.skeleton.update();const v=new T.Vector3().fromBufferAttribute(beard.geometry.attributes.position,0);const transformed=beard.boneTransform(0,v.clone());assert(transformed.distanceTo(v)>.001);assert(hand.isBone);
 F.expression(a,.3,.001,.4,.6);for(const k of ['skin','beard','beardBase','beardStubble','moustache','moustacheBase']){const m=part(a,k);assert.equal(m.morphTargetInfluences[m.morphTargetDictionary.JawOpen],.4);assert.equal(m.morphTargetInfluences[m.morphTargetDictionary.Smile],.6)}
 F.naturalExpression(a,.8);const jaw1=part(a,'skin').morphTargetInfluences[part(a,'skin').morphTargetDictionary.JawOpen];F.naturalExpression(a,2.1);const jaw2=part(a,'skin').morphTargetInfluences[part(a,'skin').morphTargetDictionary.JawOpen];assert(jaw1!==jaw2&&jaw1>=0&&jaw2<.1);assert.equal(a.userData.frontierCharacter,'yusuf');
 F.grip(a,2);F.grip(a,0);assert(await F.dress(a,'yusuf',{...W.current('yusuf'),jaw:24,chin:30,brow:-12}));assert(!a.userData.missingItem);
 assert(await F.dress(a,'yusuf',W.preset('yusuf','travel')));assert(part(a,'beardBase').visible&&part(a,'beard').visible&&!part(a,'pen').visible&&!part(a,'collar').visible);assert(!part(a,'Shemagh'));
 const look=W.preset('yusuf','original');assert(W.apply('yusuf',look));assert.equal(W.unpack('yusuf',look.base,W.pack('yusuf',look)).headwear,'off');
 for(const p of F.profiles.slice(0,3)){const rig=F.rig();assert(await F.dress(rig,p.id,W.preset(p.id,'original')));assert(!rig.userData.missingItem);assert(!part(rig,'faceIllustration'));F.release(rig)}
 F.release(a);console.log('PASS fourth original GLB, shared 21-bone rig, real UV skin, modeled beard and facial morphs, cloth wind, hand grip, wardrobe and unaffected three explorers');
})().catch(e=>{console.error(e);process.exitCode=1});
