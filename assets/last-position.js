/* Local, per-room safe position checkpoints. Never serializes vehicle or flight state. */
(function(root){
 const PREFIX='frontier-position-v1:',VERSION=1,INTERVAL=900;
 const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
 const roomKey=room=>/^(solo|public-[123]|private-[A-Z0-9]{6})$/.test(room||'')?room:'public-1';
 const round=v=>Math.round(v*1000)/1000;
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
 function normalize(v){
  if(!v||v.v!==VERSION||![v.x,v.y,v.z,v.yaw,v.face,v.pitch,v.dist].every(finite))return null;
  if(Math.abs(v.x)>5000||Math.abs(v.z)>5000||v.y< -100||v.y>2000)return null;
  return {v:VERSION,x:round(v.x),y:round(v.y),z:round(v.z),yaw:wrap(v.yaw),face:wrap(v.face),pitch:clamp(v.pitch,-.75,1.1),dist:clamp(v.dist,2.2,24)};
 }
 function create({storage,room,state,canSave=()=>true,validate,apply,fallback,fallbackOnFirst=false,now=()=>Date.now()}){
  let active=null,lastWrite=-Infinity,lastAttempt=-Infinity,lastRecord=null;
  const key=r=>PREFIX+roomKey(r);
  function read(r){try{return normalize(JSON.parse(storage?.getItem(key(r))||'null'))}catch{return null}}
  function save(force=false){
   if(active===null||roomKey(room())!==active)return false;
   const t=now();if(!force&&t-lastAttempt<INTERVAL)return false;lastAttempt=t;if(!canSave())return false;
   const s=state();if(!s)return false;const record=normalize({v:VERSION,x:s.x,y:s.y,z:s.z,yaw:s.yaw,face:s.face,pitch:s.pitch,dist:s.dist});
   if(!record)return false;
   if(!force&&lastRecord&&Math.hypot(record.x-lastRecord.x,record.y-lastRecord.y,record.z-lastRecord.z)<.04&&Math.abs(wrap(record.yaw-lastRecord.yaw))<.025&&Math.abs(record.pitch-lastRecord.pitch)<.025&&Math.abs(wrap(record.face-lastRecord.face))<.025&&Math.abs(record.dist-lastRecord.dist)<.08)return false;
   try{storage?.setItem(key(active),JSON.stringify(record));lastWrite=t;lastRecord=record;return !!storage}catch{return false}
  }
  function enter(){
   const next=roomKey(room());if(next===active)return 'same';
   const old=active;active=next;lastWrite=-Infinity;lastAttempt=-Infinity;lastRecord=null;
   const saved=read(next);
   if(saved){const safe=validate(saved);if(safe){apply({...saved,...safe});lastRecord={...saved,...safe};return 'restored'}}
   if(old!==null||saved||fallbackOnFirst)fallback?.();
   return 'new';
  }
  return {save,enter,read,activeRoom:()=>active};
 }
 // Zero the first/restored frame and reject reversed or invalid timestamps.
 // A stale animation timestamp after a long startup must not make damping
 // exponentiate backwards and fling the player across the world.
 function frameDelta(previous,current){
  if(!finite(previous)||!finite(current))return 0;
  return clamp((current-previous)/1000,0,.05);
 }
 function chooseSpawn(seeds,validate){
  for(const seed of seeds){
   if(!seed||!finite(seed.x)||!finite(seed.z))continue;
   const exact=validate(seed.x,seed.z);
   if(exact)return {...seed,...exact};
   for(const radius of [1.2,2.5,5,8,12,18,25,36,48])for(let i=0;i<12;i++){
    const a=i*Math.PI/6,p=validate(seed.x+Math.cos(a)*radius,seed.z+Math.sin(a)*radius);
    if(p)return {...seed,...p};
   }
  }
  return null;
 }
 root.FrontierPosition={create,normalize,roomKey,PREFIX,frameDelta,chooseSpawn};
})(typeof window!=='undefined'?window:globalThis);
