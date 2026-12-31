// Full vertical free-look for the third/first person game cameras.
// Positive pitch looks down; negative pitch looks towards the sky.
(function(){
 const maxPitch=Math.PI/2-.0175,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function pitch(value,mode){
  if(!Number.isFinite(value))value=.24;
  return mode==='map'?clamp(value,.4,1.35):clamp(value,-maxPitch,maxPitch);
 }
 function drag(value,delta,sensitivity,invert,mode){
  return pitch(value+delta*.005*sensitivity*(invert?-1:1),mode);
 }
 // An upward look must not move the orbit underground. Restrict the
 // physical boom independently of view direction, then tilt the lens.
 function orbit(x,y,z,yaw,viewPitch,distance,mode,shoulder=0){
  const p=mode==='map'?viewPitch:Math.max(-.09,viewPitch);
  const horizontal=Math.cos(p)*distance;
  const lift=mode==='hero'?Math.min(.52,Math.max(0,-viewPitch)*.44):0;
  return {x:x+Math.sin(yaw)*horizontal+Math.cos(yaw)*shoulder,
   y:y+.2+Math.sin(p)*distance+lift+(shoulder?.20:0),
   z:z+Math.cos(yaw)*horizontal-Math.sin(yaw)*shoulder};
 }
 function orient(camera,yaw,viewPitch,mode,aim,target){
  if(mode==='hero'||aim||(mode==='vehicle'&&viewPitch<0))camera.rotation.set(-viewPitch,yaw,0,'YXZ');
  else camera.lookAt(target.x,target.y,target.z);
 }
 function head(viewPitch){
  return clamp(viewPitch*.65,-.95,.67);
 }
 window.FrontierLook={maxPitch,pitch,drag,orbit,orient,head};
})();
