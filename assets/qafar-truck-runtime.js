/* Runtime integration for the actual user-provided QAFAR pickup GLB.
 * Original source + 26 clips preserved; static draw calls batched, animated pivots remain. */
(function(g){
'use strict';
const ID='qafar-truck',TAU=Math.PI*2,states=new WeakMap(),clipBank=new Map(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const doors=['FL','FR','RL','RR'];
function batch(T,scene){
 const groups=new Map(),inv=new T.Matrix4(),m=new T.Matrix4();let count=0;
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{if(!o.isMesh||!o.parent||o.children.length||o.isSkinnedMesh||Array.isArray(o.material)||o.morphTargetInfluences?.length||Object.keys(o.geometry.morphAttributes||{}).length)return;count++;
  const attrs=Object.keys(o.geometry.attributes).sort().join(',');if(!/^normal,position(,uv)?$/.test(attrs))return;
  const key=o.parent.uuid+'|'+o.material.uuid+'|'+attrs;let a=groups.get(key);if(!a){a=[];groups.set(key,a)}a.push(o)
 });
 if(count<300)return;
 for(const a of groups.values()){
  if(a.length<2)continue;const parent=a[0].parent,material=a[0].material,attrs=Object.keys(a[0].geometry.attributes),sizes=attrs.map(k=>a[0].geometry.attributes[k].itemSize);
  const n=a.reduce((sum,o)=>sum+o.geometry.attributes.position.count,0),indices=a.reduce((sum,o)=>sum+(o.geometry.index?.count||o.geometry.attributes.position.count),0);
  const arrays=attrs.map((k,i)=>new Float32Array(n*sizes[i])),ix=n<=65535?new Uint16Array(indices):new Uint32Array(indices);let start=0,at=0;
  inv.copy(parent.matrixWorld).invert();
  for(const o of a){const geo=o.geometry.clone();m.multiplyMatrices(inv,o.matrixWorld);geo.applyMatrix4(m);const v=geo.attributes.position.count;
   for(let i=0;i<attrs.length;i++){const src=geo.attributes[attrs[i]],dst=arrays[i],size=sizes[i];for(let j=0;j<v;j++){const q=(start+j)*size;dst[q]=src.getX(j);if(size>1)dst[q+1]=src.getY(j);if(size>2)dst[q+2]=src.getZ(j);if(size>3)dst[q+3]=src.getW(j)}}
   const len=geo.index?.count||v;for(let j=0;j<len;j++)ix[at++]=start+(geo.index?geo.index.getX(j):j);start+=v;geo.dispose();
  }
  const geom=new T.BufferGeometry();attrs.forEach((k,i)=>geom.setAttribute(k,new T.BufferAttribute(arrays[i],sizes[i])));geom.setIndex(new T.BufferAttribute(ix,1));geom.computeBoundingBox();geom.computeBoundingSphere();
  const o=new T.Mesh(geom,material);o.name=parent.name+'_'+material.name;o.castShadow=a.some(x=>x.castShadow);o.receiveShadow=a.some(x=>x.receiveShadow);parent.add(o);
  for(const old of a)parent.remove(old)
 }
}
function normalize(T,gltf){
 const scene=gltf.scene;for(const c of gltf.animations||[])clipBank.set(c.name,c);batch(T,scene);
 const box=new T.Box3().setFromObject(scene),center=box.getCenter(new T.Vector3()),root=new T.Group(),body=new T.Group();
 if(box.isEmpty())throw Error('Empty QAFAR pickup');
 scene.position.set(-center.x,-box.min.y,-center.z);body.add(scene);body.rotation.y=-Math.PI/2;root.add(body);root.userData.worldModelId=ID;
 root.updateMatrixWorld(true);
 const names=['Wheel_FL','Wheel_FR','Wheel_RL','Wheel_RR'],wheelNodes=names.map(n=>root.getObjectByName(n));
 if(wheelNodes.some(n=>!n))throw Error('QAFAR truck wheel anchors missing');
 // The uploaded mudflaps extend below the wheels; ground the real tire contact, not the flap.
 const tireGround=Math.min(...wheelNodes.map(n=>new T.Box3().setFromObject(n).min.y));body.position.y-=tireGround;root.updateMatrixWorld(true);
 wheelNodes.forEach((n,i)=>{const v=root.worldToLocal(n.getWorldPosition(new T.Vector3())),r=clamp(v.y-new T.Box3().setFromObject(n).min.y,.32,.43),roll=g.FrontierWheelMotion.createPivot(T,root,v.x,v.y,v.z,r,i<2,i);root.updateMatrixWorld(true);roll.attach(n)});
 root.userData.frontierWheelRig={id:ID,wheels:4,named:true};
 root.updateMatrixWorld(true);return root
}
function ensure(T,root){
 let s=states.get(root);if(s)return s;
 const body=root.getObjectByName('BodyRig'),mixer=new T.AnimationMixer(root);
 s={body,rest:body?.position.clone(),rotation:body?.quaternion.clone(),mixer,door:null,doorActions:new Map(),open:false,remaining:0,flag:false,roll:0,pitch:0,heave:0,bounce:0};states.set(root,s);return s
}
function play(T,root,name,loop=false){
 const s=ensure(T,root),clip=clipBank.get(name);if(!clip)return false;
 const action=s.mixer.clipAction(clip);action.reset().setLoop(loop?T.LoopRepeat:T.LoopOnce,loop?Infinity:1);action.clampWhenFinished=!loop;action.play();return action;
}
function door(T,root,which,open){
 const s=ensure(T,root),old=s.doorActions.get(which);if(old)old.stop();
 const a=play(T,root,'Door_'+which+'_'+(open?'Open':'Close'));if(a)s.doorActions.set(which,a);s.remaining=Math.max(s.remaining,1.1);return !!a
}
function allDoors(T,root){const s=ensure(T,root);s.open=!s.open;for(const d of doors)door(T,root,d,s.open);return s.open}
function recline(T,root){const s=ensure(T,root),clip=clipBank.get('Seat_Driver_Recline');if(!clip)return false;s.reclined=!s.reclined;const a=s.mixer.clipAction(clip);a.stop();a.reset().setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.timeScale=s.reclined?1:-1;if(!s.reclined)a.time=clip.duration;a.play();s.remaining=Math.max(s.remaining,clip.duration+.1);return s.reclined}
function board(T,root,callback){const s=ensure(T,root);if(s.board)return false;door(T,root,'FL',true);s.board={time:.92,callback};return true}
function exit(T,root){door(T,root,'FL',true);const s=ensure(T,root);s.board={time:1.05,callback:null}}
function update(T,root,dt,{steer=0,throttle=0,speed=0,world=false}={}){
 if(!root||root.userData.worldModelId!==ID)return false;
 const s=ensure(T,root);dt=clamp(dt,0,.1);
 if(world&&!s.flag){s.flag=!!play(T,root,'FlagWave',true)}
 s.mixer.update(dt);s.remaining=Math.max(0,s.remaining-dt);
 if(s.board){s.board.time-=dt;if(s.board.time<=0){const b=s.board;s.board=null;b.callback?.();door(T,root,'FL',false)}}
 if(world&&s.body){const blend=1-Math.exp(-7*dt),roll=-steer*clamp(speed/28,0,1)*.065,pitch=throttle*.032;s.roll+=(roll-s.roll)*blend;s.pitch+=(pitch-s.pitch)*blend;
  s.bounce+=dt*Math.min(18,speed*.8);s.body.position.copy(s.rest);s.body.position.y+=Math.sin(s.bounce)*Math.min(.012,speed*.0006);s.body.quaternion.copy(s.rotation).multiply(new T.Quaternion().setFromEuler(new T.Euler(s.roll,0,s.pitch)));
 }
 return s.remaining>0||!!s.board;
}
function dispose(root){const s=states.get(root);if(s){s.mixer.stopAllAction();s.mixer.uncacheRoot(root);states.delete(root)}}
function exitPoint(T,root){const anchor=root.getObjectByName('EntryPoint_Driver');if(!anchor)return null;root.updateWorldMatrix(true,true);const p=root.worldToLocal(anchor.getWorldPosition(new T.Vector3()));p.x+=.38;return root.localToWorld(p)}
function seatFit(T,player,car){
 const root=car.g,seat=root.getObjectByName('SeatPoint_Driver'),pass=root.getObjectByName('SeatPoint_Passenger'),eye=root.getObjectByName('EyePoint_Driver');
 if(!seat||!eye)return null;
 const L=player.getObjectByName('Thigh.L'),R=player.getObjectByName('Thigh.R'),head=player.getObjectByName('Head');if(!L||!R||!head)return null;
 player.position.set(0,0,0);player.quaternion.identity();player.scale.setScalar(1);player.updateMatrixWorld(true);
 const hip=player.worldToLocal(L.getWorldPosition(new T.Vector3())).add(player.worldToLocal(R.getWorldPosition(new T.Vector3()))).multiplyScalar(.5);
 const e=player.worldToLocal(head.getWorldPosition(new T.Vector3()));e.y+=.145;
 root.updateMatrixWorld(true);const target=root.worldToLocal(seat.getWorldPosition(new T.Vector3())),eyes=root.worldToLocal(eye.getWorldPosition(new T.Vector3())),passenger=pass?root.worldToLocal(pass.getWorldPosition(new T.Vector3())):target.clone().setX(-target.x);
 const scale=clamp((eyes.y-target.y)/Math.max(.1,e.y-hip.y),.74,.96);
 return {scale,x:target.x-hip.x*scale,passengerX:passenger.x-hip.x*scale,y:target.y-hip.y*scale,z:target.z-hip.z*scale+.035,seatBase:target.toArray()}
}
function seatPosition(T,car,f){const root=car.g,p=new T.Vector3(f.x,f.y,f.z),seat=root.getObjectByName('SeatPoint_Driver');if(seat&&f.seatBase){root.updateWorldMatrix(true,true);p.add(root.worldToLocal(seat.getWorldPosition(new T.Vector3())).sub(new T.Vector3().fromArray(f.seatBase)))}return p}
g.FrontierQafarTruck={ID,normalize,batch,door,allDoors,recline,board,exit,update,dispose,exitPoint,seatFit,seatPosition,clips:()=>[...clipBank.keys()]};
})(typeof window!=='undefined'?window:globalThis);
