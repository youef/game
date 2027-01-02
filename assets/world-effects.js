// Local weather, surface contacts and camera. No extra world render passes.
window.createWorldEffects=function({THREE:T,scene,S,cam,player,A,sun,sky,water,asphalt,citySurface,locomotion:m,ground,surface=ground,materialAt,audioSurfaceAt,indoor,blocked,rainM,roofUniforms,hero,sharedWeather,audioBlocked=()=>false,voiceBlocked=audioBlocked}){
 const mobile=!!window.frontierMobile,rand=Math.random;
 const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 let first=false,audio,noise,master,effectsBus,ducked=false,muted=!!window.frontierPrefs?.muted,level=.58*(window.frontierPrefs?.volume??80)/80;
 const audioActive=()=>!!window.frontierPlaying&&!S.paused&&!document.hidden&&!muted&&level>0&&!audioBlocked();
 const voiceActive=()=>!!window.frontierPlaying&&!S.paused&&!document.hidden&&!muted&&level>0&&!voiceBlocked();
 const legacyShots=new Set(),legacyEvents={};
 const primed=window.FrontierGameplayAudio?.takeContext();
 const gameAudio=window.FrontierGameplayAudio?.create({audio:()=>audio,master:()=>effectsBus||master,noise:()=>noise,audible:audioActive,random:rand});
 const sharedSound={event:(name,data)=>gameAudio?.event(name,data),inspect:()=>({context:audio?.state||'locked',enabled:audioActive(),level,muted,ducked,legacyEvents:{...legacyEvents},...gameAudio?.inspect()}),isAudible:()=>audioActive()&&audio?.state==='running',isNotificationAudible:()=>voiceActive()&&audio?.state==='running',volume:()=>Math.min(1,level/.725),voiceContext:()=>audio&&master?{audio,master}:null,unlock:()=>unlock()};
 window.FrontierGameSound=sharedSound;
 function unlock(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio||muted)return;
  try{
   if(!master){
    audio=audio||primed||new Audio();master=audio.createGain();master.gain.value=0;effectsBus=audio.createGain();effectsBus.gain.value=1;effectsBus.connect(master);
    const limiter=audio.createDynamicsCompressor?.();
    if(limiter){limiter.threshold.value=-9;limiter.knee.value=12;limiter.ratio.value=6;limiter.attack.value=.004;limiter.release.value=.12;master.connect(limiter);limiter.connect(audio.destination)}else master.connect(audio.destination);
    noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*4),audio.sampleRate);
    const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=rand()*2-1;
   }
   if(audio.state!=='running')audio.resume()?.then(()=>syncAudio(true)).catch(()=>{});else syncAudio(true);
  }catch{}
 }
 for(const event of ['pointerdown','touchend','keydown'])window.addEventListener(event,unlock,{passive:true,capture:true});
 document.addEventListener('visibilitychange',()=>syncAudio(true));
 window.addEventListener('pagehide',()=>{if(master){master.gain.cancelScheduledValues(audio.currentTime);master.gain.setValueAtTime(0,audio.currentTime)}gameAudio?.stopAll();silenceBeds();});
 window.addEventListener('pageshow',()=>syncAudio(true));
 function burst(freq,length,volume,delay=0,type='lowpass'){
  if(!noise||!audioActive()||audio.state!=='running'||legacyShots.size>=14)return;
  const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
  src.buffer=noise;filter.type=type;filter.frequency.value=freq*(.91+.18*rand());filter.Q.value=.73;
  const t=audio.currentTime+delay;
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+Math.min(.06,length*.09));
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  src.connect(filter);filter.connect(gain);gain.connect(effectsBus||master);legacyShots.add(src);src.onended=()=>{legacyShots.delete(src);src.disconnect();filter.disconnect();gain.disconnect()};src.start(t,rand()*.35);src.stop(t+length);
 }
 // Effect voices share the game's audio context, mute switch and pause gain.
 let motor=null,nextPing=0;
 function supplyAudio(plane,signal){
  if(!noise||!audioActive()||audio.state!=='running')return;
  const now=audio.currentTime;
  if(signal>0&&!muted&&now>=nextPing){
   const beep=audio.createOscillator(),amp=audio.createGain();
   beep.frequency.value=680+signal*440;
   amp.gain.setValueAtTime(.0001,now);
   amp.gain.exponentialRampToValueAtTime(.045+signal*.038,now+.007);
   amp.gain.exponentialRampToValueAtTime(.0001,now+.089);
   beep.connect(amp);amp.connect(effectsBus||master);beep.onended=()=>{beep.disconnect();amp.disconnect()};beep.start(now);beep.stop(now+.095);
   nextPing=now+1.18-signal*.99;
  }
  if(!plane||muted){
   if(motor){
    motor.gain.gain.setTargetAtTime(0,now,.08);
    const b=motor;b.src.onended=()=>{for(const n of [b.src,b.filter,b.gain,b.prop,b.hum,b.pan])n?.disconnect()};b.src.stop(now+.35);b.prop.stop(now+.35);motor=null;
   }
   return;
  }
  if(!motor){
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   const prop=audio.createOscillator(),hum=audio.createGain();
   src.buffer=noise;src.loop=true;filter.type='lowpass';filter.Q.value=1.9;
   gain.gain.value=0;hum.gain.value=.16;prop.type='triangle';
   src.connect(filter);filter.connect(gain);prop.connect(hum);hum.connect(gain);
   const pan=audio.createStereoPanner?.();
   if(pan){gain.connect(pan);pan.connect(effectsBus||master)}else gain.connect(effectsBus||master);
   src.start();prop.start();motor={src,filter,gain,prop,hum,pan,last:now-1,distance:null};
  }
  const dt=now-motor.last;if(dt<.05)return;
  const dx=plane.x-S.x,dz=plane.z-S.z,d=Math.hypot(dx,dz,plane.y-S.y);
  const speed=motor.distance===null?0:Math.max(-38,Math.min(38,(motor.distance-d)/dt));
  const strength=1/(1+(d/175)**2);
  motor.gain.gain.setTargetAtTime((indoor() ? .26 : .68)*strength,now,.1);
  motor.prop.frequency.setTargetAtTime(84*343/(343-speed),now,.07);
  motor.filter.frequency.setTargetAtTime(200+strength*870,now,.12);
  motor.pan?.pan.setTargetAtTime((dx*Math.cos(S.yaw)-dz*Math.sin(S.yaw))/Math.max(1,d),now,.09);
  motor.last=now;motor.distance=d;
 }
 let rainBed;
 function rainfall(){
  if(!noise||!audioActive()||audio.state!=='running')return;
  if(!rainBed&&A.rain>.04){
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   src.buffer=noise;src.loop=true;filter.type='lowpass';filter.frequency.value=3300;
   gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(effectsBus||master);src.start();
   rainBed={src,gain,filter,level:0};
  }
  if(!rainBed)return;
  if(A.rain<.01){const b=rainBed;b.src.onended=()=>{b.src.disconnect();b.filter.disconnect();b.gain.disconnect()};b.src.stop();rainBed=null;return}
  const level=Math.round(A.rain*20)*(indoor() ? .00065 : .0025);
  if(rainBed.level!==level){rainBed.gain.gain.setTargetAtTime(level,audio.currentTime,.13);rainBed.level=level}
 }
 let windBed;
 function windAudio(inside){
  if(!noise||!audioActive()||audio.state!=='running')return;
  const now=audio.currentTime, strength=Math.max(A.dust,A.rain*.42,A.snow*.52+A.blizzard*.62);
  if(!windBed&&strength>.035&&!muted){
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   src.buffer=noise;src.loop=true;filter.type='bandpass';filter.frequency.value=420;filter.Q.value=.65;
   gain.gain.value=0;src.connect(filter);filter.connect(gain);gain.connect(effectsBus||master);src.start();windBed={src,filter,gain,last:-Infinity};
  }
  if(!windBed)return;
  if(strength<.012||muted){windBed.gain.gain.setTargetAtTime(0,now,.07);const b=windBed;b.src.onended=()=>{b.src.disconnect();b.filter.disconnect();b.gain.disconnect()};b.src.stop(now+.28);windBed=null;return}
  if(now-windBed.last<.12)return;windBed.last=now;
  const wxTime=sharedWeather?.()?.seconds??clock.value,gust=.65+.25*Math.sin(wxTime*.81)+.10*Math.sin(wxTime*2.6);
  windBed.gain.gain.setTargetAtTime(strength*gust*(inside?.022:.10),now,.20);
  windBed.filter.frequency.setTargetAtTime(inside?210:300+280*gust,now,.25);
 }
 const sounds={sand:[970,.24,.46],stone:[2400,.12,.28],road:[1520,.145,.33],wood:[520,.21,.62],water:[3700,.26,.19]};
 function footstep(kind,side=0,audioKind=kind){
  if(audioActive()&&audio?.state==='running')legacyEvents['foot-'+kind]=(legacyEvents['foot-'+kind]||0)+1;
  const material=A.cover>.38&&kind!=='water'&&!indoor()?'snow':kind==='road'&&A.wet>.45?'wet':kind;
  if(gameAudio?.footstep(material,Math.min(1.4,m.speed/5.2),side<0?-1:1,['snow','wet','water'].includes(material)?material:audioKind))return;
  if(A.cover>.38&&kind!=='water'&&!indoor()){
   burst(680,.19,.41,0,'bandpass');burst(3050,.115,.18,.024,'bandpass');return;
  }
  const [hz,duration,volume]=sounds[kind]||sounds.sand;
  const pace=Math.min(1,m.speed/6.4),v=.56+.44*pace;
  burst(hz,duration,volume*v,0,'bandpass');burst(kind==='wood'?225:140,.15,.42*v);
  if(kind==='sand'||kind==='water'||(kind==='road'&&A.wet>.45))burst(4250,.18,.095,.038,'bandpass');
 }
 const clock={value:0},wind={value:0},flash={value:0};
 // Deform after skinning. Each copied outfit material receives the same uniforms.
 const patched=new WeakSet();
 function bindWind(root){
  root?.traverse(o=>{
   if(!o.isMesh)return;
   for(const mat of [].concat(o.material||[])){
    const hair=/hair/i.test(mat.name);
    if(patched.has(mat)||(!hair&&!/sash/i.test(mat.name)))continue;
    patched.add(mat);
    const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+'|breeze-'+hair;
    mat.onBeforeCompile=function(sh,r){
     prev.call(this,sh,r);
     Object.assign(sh.uniforms,{fxTime:clock,fxWind:wind});
     sh.vertexShader='uniform float fxTime,fxWind;\n'+sh.vertexShader.replace('#include <project_vertex>',`
      vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
      float phase=wp.x*2.7+wp.z*1.4+wp.y*5.3-fxTime*5.;
      float flutter=(.45+.37*sin(phase)+.18*sin(phase*1.91))*fxWind*AMOUNT;
      transformed+=(vec3(flutter,flutter*.15,flutter*.31)*mat3(modelMatrix))/max(.0001,dot(modelMatrix[0].xyz,modelMatrix[0].xyz));
      #include <project_vertex>`.replace('AMOUNT',hair?'0.004':'0.008') );
    };mat.needsUpdate=true;
   }
  });
 }
 bindWind(hero());
 const skyU=sky.material.uniforms,reflectU={fxHorizon:skyU.uHor,fxTop:skyU.uTop,fxSun:skyU.uSun,fxFlash:flash,fxWet:{value:0},fxRain:{value:0},fxClock:clock,fxNight:skyU.uNight,fxCloudDark:skyU.uCDark,fxSunColor:skyU.uSC};
 const env=`uniform vec3 fxHorizon,fxTop,fxSun;
 uniform float fxFlash,fxWet,fxRain,fxClock,fxNight,fxCloudDark;
 uniform vec3 fxSunColor;
 vec3 fxSky(vec3 d){
  float h=clamp(d.y,0.,1.);
  vec3 col=mix(fxHorizon,fxTop,pow(h,.42));
  col=mix(col,fxHorizon,exp(-h*4.)*.32);
  float highlight=pow(max(dot(d,normalize(fxSun)),0.),96.);
  return col+mix(fxSunColor,vec3(.55,.68,1.),fxNight)*highlight*(1.-.92*fxCloudDark)*(1.-.66*fxWet)+vec3(.55,.68,1.)*fxFlash*.36;
 }`;
 Object.assign(water.material.uniforms,reflectU);
 water.material.fragmentShader=env+'\n'+water.material.fragmentShader;
 water.material.needsUpdate=true;
 for(const mat of new Set([asphalt,citySurface])){
  if(!mat)continue;
  const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'|wet-reflections';
  mat.onBeforeCompile=function(sh,r){
   prev.call(this,sh,r);Object.assign(sh.uniforms,reflectU);
   sh.fragmentShader=env+'\n'+sh.fragmentShader
    .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
     if(fxWet>.01){
      vec3 worldEye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 roadNormal=inverseTransformDirection(normal,viewMatrix);
      vec3 reflected=reflect(-worldEye,roadNormal);
      float pool=smoothstep(.68-.44*fxWet,.88-.29*fxWet,streetTex.r*.8+streetTex.b*.2);
      if(fxRain>.02&&pool>.18&&length(vViewPosition)<23.){
       vec2 cell=vStreetXZ*2.64;
       vec3 seed=fract(vec3(floor(cell).xy,floor(cell).x)*vec3(.1031,.103,.0973));
       seed+=dot(seed,seed.yzx+33.33);
       seed=fract((seed.xxy+seed.yzz)*seed.zyx);
       float age=fract(fxClock*(1.45+seed.x)+seed.z);
       vec2 local=fract(cell)-.28-.44*seed.xy;
       float wave=length(local)-age*.28;
       float ring=(1.-smoothstep(.008,.045,abs(wave)))*(1.-age)*pool*fxRain;
       reflected=normalize(reflected+vec3(local.x,.15,local.y)*ring*.45);
       outgoingLight+=vec3(.095,.12,.14)*ring;
      }
      float sheen=.10+.62*pow(1.-clamp(dot(roadNormal,worldEye),0.,1.),3.);
      vec2 lightUV=(vStreetXZ+reflected.xz*4.)/(2.*uStreetHalf)+.5;
      vec3 lamps=vec3(1.,.71,.34)*texture2D(uStreetMap,lightUV).r*uStreetLevel;
      outgoingLight=mix(outgoingLight*(1.-.21*fxWet),fxSky(reflected)+lamps,fxWet*sheen*(.35+.65*pool));
     }
     gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };mat.needsUpdate=true;
 }
 // A fixed ring of terrain-aligned quads. Unused slots are degenerate.
 const frost={value:0};
 const cap=mobile?144:320,track=new T.BufferGeometry(),points=new Float32Array(cap*18);
 const stamp=new Float32Array(cap*6).fill(-100),uvs=new Float32Array(cap*12);
 const attr=(name,array,n)=>track.setAttribute(name,new T.BufferAttribute(array,n).setUsage(T.DynamicDrawUsage));
 attr('position',points,3);attr('born',stamp,1);attr('uv',uvs,2);
 const marks=new T.Mesh(track,new T.ShaderMaterial({
  uniforms:{fxTime:clock,frost},side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  vertexShader:`attribute float born;uniform float fxTime;varying vec2 vMark;varying float fade;
   void main(){vMark=uv;fade=1.-smoothstep(8.,19.,fxTime-born);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float frost;varying vec2 vMark;varying float fade;
   void main(){
    float x=abs(vMark.x),y=vMark.y;
    float alpha=1.-smoothstep(.78,1.,x);
    if(y<2.){
     float shape=min(length(vec2(x,(y-.32)*1.53)),length(vec2(x*1.25,(y+.59)*2.65)));
     alpha=(1.-smoothstep(.83,1.,shape))*(.66+.34*step(.25,fract(y*5.)));
    }else alpha*=.54+.46*step(.35,fract(y*4.+x*.62));
    gl_FragColor=vec4(mix(vec3(.17,.092,.038),vec3(.21,.34,.47),frost),alpha*fade*.44);
   }`
 }));marks.frustumCulled=false;marks.visible=false;scene.add(marks);
 const corners=[-1,-1,1,-1,1,1,-1,-1,1,1,-1,1];
 let slot=0,lastMark=-99,dirty=false,prevPhase=-1,prevCar=null,px=0,pz=0;
 function mark(x,z,heading,width,length,tire){
  const sn=Math.sin(heading),cs=Math.cos(heading);
  for(let j=0;j<6;j++){
   const i=slot*6+j,u=corners[j*2],v=corners[j*2+1];
   const X=x+(cs*width*u+sn*length*v)*.5,Z=z+(-sn*width*u+cs*length*v)*.5;
   points[i*3]=X;points[i*3+1]=(A.cover>.2?surface(X,Z):ground(X,Z))+.018;points[i*3+2]=Z;
   stamp[i]=clock.value;uvs[2*i]=u;uvs[2*i+1]=v+(tire?4:0);
  }
  lastMark=clock.value;dirty=true;slot=(slot+1)%cap;
 }
 // One recycled particle buffer for both fine sand and droplets.
 const count=mobile?160:360,sprayGeo=new T.BufferGeometry();
 const sources=new Float32Array(count*3),velocity=new Float32Array(count*3),birth=new Float32Array(count).fill(-9),waterDrop=new Float32Array(count);
 for(const [key,a,n] of [['position',sources,3],['velocity',velocity,3],['birth',birth,1],['waterDrop',waterDrop,1]])
  sprayGeo.setAttribute(key,new T.BufferAttribute(a,n).setUsage(T.DynamicDrawUsage));
 const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{elapsed:clock,frost,lightLevel:{value:1}},
  vertexShader:`attribute vec3 velocity;attribute float birth,waterDrop;
   uniform float elapsed;varying float alpha,drop;
   void main(){
    float age=elapsed-birth;drop=waterDrop;
    float life=mix(.86,.53,drop);
    alpha=0.;gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);
    if(age>=0.&&age<life){
     vec3 p=position+velocity*age;
     p.y-=mix(.48,4.9,drop)*age*age;
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(mix(46.+age*200.,22.,drop)/max(.8,-eye.z),1.,48.);
     alpha=mix(.18,.67,drop)*(1.-smoothstep(.04,life,age))*smoothstep(.3,1.5,-eye.z);
    }
   }`,
  fragmentShader:`varying float alpha,drop;uniform float lightLevel,frost;
   void main(){
    vec3 tint=mix(mix(vec3(.94,.72,.46),vec3(.73,.88,1.),drop),vec3(.93,.97,1.),frost);
    float soft=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(tint*lightLevel,alpha*soft);
   }`
 }));
 spray.frustumCulled=false;spray.visible=false;scene.add(spray);
 let cursor=0,sprayEnd=0,changed=false;
 function scatter(kind,x,z,dir,speed,side){
  if(reduce||speed<(side?3.2:1.1))return;
  const snow=A.cover>.32&&kind!=='water';
  const wet=!snow&&kind==='road'&&A.wet>.25;
  if(!snow&&!wet&&(kind!=='sand'||A.wet>.32))return;
  const strength=Math.min(1,speed/(side?18:6));
  const amount=Math.ceil((side?5:4)*strength*(wet?A.wet*1.8:1));
  const sn=Math.sin(dir),cs=Math.cos(dir),height=wet||snow?surface(x,z):ground(x,z);
  for(let j=0;j<amount;j++){
   const i=cursor;cursor=(cursor+1)%count;
   const lateral=(side||rand()*2-1)*(.4+rand()*1.6)*strength;
   const trail=(.35+rand())*strength*(side?3.1:1);
   sources[3*i]=x;sources[3*i+1]=height+.06;sources[3*i+2]=z;
   velocity[3*i]=lateral*cs-trail*sn;
   velocity[3*i+1]=(wet?2.6:.96)*(.33+rand()*.67)*Math.sqrt(strength);
   velocity[3*i+2]=-lateral*sn-trail*cs;
   birth[i]=clock.value;waterDrop[i]=wet?1:0;
  }
  changed=true;sprayEnd=clock.value+.88;
 }
 function contacts(){
  const v=S.car;
  if(S.dead||S.over||S.towerFall||blocked()){prevCar=null;prevPhase=-1;return}
  if(v){
   prevPhase=-1;
   const d=Math.hypot(v.x-px,v.z-pz);
   if(prevCar===v&&d<.42)return;
   if(prevCar===v&&d<4){
    const a=Math.atan2(v.x-px,v.z-pz),sn=Math.sin(v.th),cs=Math.cos(v.th);
    const n=Math.ceil(d/.65);
    for(let i=0;i<n;i++)for(const side of [-1,1]){
     const u=(i+.5)/n,offset=side*(v.big?1.04:.82);
     const x=px+(v.x-px)*u+cs*offset-sn*1.36,z=pz+(v.z-pz)*u-sn*offset-cs*1.36;
     const kind=materialAt(x,z);
     if(!indoor()&&(kind==='sand'||A.cover>.32&&kind!=='water'))mark(x,z,a,.24,d/n+.025,true);
     if(i===n-1)scatter(kind,x,z,a,Math.hypot(v.vx||0,v.vz||0),Math.cos(a-v.th)>0?side:-side);
    }
   }
   prevCar=v;px=v.x;pz=v.z;return;
  }
  prevCar=null;
  const phase=m.phase>=Math.PI?1:0,hit=prevPhase!==phase;prevPhase=phase;
  if(!hit||m.speed<.42||!S.grounded||m.wet||m.slide>.25)return;
  const side=phase?-.115:.115,sn=Math.sin(S.fa),cs=Math.cos(S.fa);
  const x=S.x+sn*.3+cs*side,z=S.z+cs*.3-sn*side;
  const kind=materialAt(x,z);footstep(kind,side,audioSurfaceAt?.(x,z)||kind);
  if(!indoor())scatter(kind,x,z,S.fa,m.speed,0);
  if(!indoor()&&(kind==='sand'||A.cover>.32&&kind!=='water'))mark(x,z,S.fa,.145,.298,false);
 }
 // Camera-local dust wakes and discrete cloud-to-ground lightning.
 const dustGeo=new T.BufferGeometry(),dustPos=new Float32Array((mobile?360:900)*3);
 for(let i=0;i<dustPos.length;i++)dustPos[i]=rand()*40-20;
 dustGeo.setAttribute('position',new T.BufferAttribute(dustPos,3));
 const haze={value:0},dust=new T.Points(dustGeo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{...roofUniforms,fxTime:clock,fxDust:haze},
  vertexShader:`uniform float fxTime,fxDust;varying float opacity;varying vec3 dustPoint;
   void main(){vec3 p=position;p.x=mod(p.x+20.+fxTime*10.,40.)-20.;
   p.z=mod(p.z+20.+fxTime*2.,40.)-20.;p.y=p.y*.4+sin(fxTime*2.+p.x*.18);
   dustPoint=(modelMatrix*vec4(p,1.)).xyz;
   vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(50./max(1.,-eye.z),1.,13.);
   opacity=fxDust*.52*(1.-smoothstep(10.,20.,length(p)));}`,
  fragmentShader:window.FrontierWinter.exposure+`varying vec3 dustPoint;varying float opacity;void main(){gl_FragColor=vec4(.94,.68,.36,opacity*winterOpen(dustPoint)*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
 }));scene.add(dust);dust.frustumCulled=false;dust.visible=false;
 const line=new T.BufferGeometry(),xyz=new Float32Array(3*18);
 line.setAttribute('position',new T.BufferAttribute(xyz,3));
 const bolt=new T.Line(line,new T.LineBasicMaterial({color:0xe1ecff,transparent:true,depthWrite:false}));
 scene.add(bolt);bolt.frustumCulled=false;bolt.visible=false;
 let lastBolt=null,lastThunder=null,breeze=0,localBreeze=0;
 function weather(dt,inside){
  const climate=sharedWeather?.(),t=climate?.seconds??clock.value;
  reflectU.fxWet.value=A.wet;reflectU.fxRain.value=A.rain;
  haze.value=A.dust;dust.visible=!inside&&!S.over&&A.dust>.025;dust.position.copy(cam.position);
  rainM.visible=A.rain>.03&&!inside&&!S.over;
  const gust=1+.24*Math.sin(t*1.9);
  breeze=(.25+.4*A.rain+1.05*A.dust+.38*A.snow+.62*A.blizzard)*gust;
  localBreeze=inside?0:breeze;
  wind.value=inside?0:breeze+.045*Math.min(9,m.speed)*gust;
  const pulse=A.rain>.65?climate?.lightning:null;
  flash.value=(!reduce&&!inside&&!S.over&&pulse)?pulse.flash:0;
  if(pulse&&flash.value>0&&lastBolt!==pulse.id){
   lastBolt=pulse.id;
   // A shared storm cell uses the same world-space strike for everyone
   // nearby; distant players see the same flash and thunder cadence.
   const a=pulse.angle,dist=pulse.distance,x=Math.floor(S.x/350)*350+175+Math.sin(a)*dist,z=Math.floor(S.z/350)*350+175+Math.cos(a)*dist,y=ground(x,z);
   for(let i=0;i<18;i++){
    xyz[i*3]=x+Math.sin(i*2.17+pulse.id%17)*5+i*.7;
    xyz[i*3+1]=y+163-i*9.6;
    xyz[i*3+2]=z+Math.cos(i*1.73+pulse.id%23)*5;
   }
   line.attributes.position.needsUpdate=true;
  }
  if(pulse?.thunder&&dt>0&&lastThunder!==pulse.id){
   lastThunder=pulse.id;const volume=inside?.34:1;
   burst(170,1.35,volume);burst(85,3.5,volume*1.5,.12);burst(110,2.8,volume*.83,.56);
  }
  bolt.visible=flash.value>.04&&!inside&&!S.over;bolt.material.opacity=flash.value*1.8;
  sun.intensity=A.si+flash.value*2.2;
  skyU.uFlash.value=flash.value;
 }
 function eyes(){
  return first&&!S.dead&&!S.car&&!S.over&&!S.towerFall&&!blocked();
 }
 const near=cam.near;
 function silenceBeds(){
  const t=audio?.currentTime||0;
  function stop(sources,nodes){if(!sources.length)return;let n=sources.length;const done=()=>{if(--n<=0)for(const node of nodes)try{node?.disconnect()}catch{}};for(const src of sources){try{src.onended=done;src.stop(t+.03)}catch{done()}}}
  if(rainBed){stop([rainBed.src],[rainBed.src,rainBed.filter,rainBed.gain]);rainBed=null}
  if(windBed){stop([windBed.src],[windBed.src,windBed.filter,windBed.gain]);windBed=null}
  if(motor){stop([motor.src,motor.prop],[motor.src,motor.prop,motor.filter,motor.gain,motor.hum,motor.pan]);motor=null}
  if(marineBus){stop(marineBus.sources,marineBus.nodes);marineBus=null}
 }
 function syncAudio(force=false){
  if(!master)return;
  const enabled=audioActive(),voiceEnabled=voiceActive(),wasEnabled=master.enabled;
  if(!force&&wasEnabled===enabled&&master.voiceEnabled===voiceEnabled)return;
  master.enabled=enabled;master.voiceEnabled=voiceEnabled;
  master.gain.cancelScheduledValues(audio.currentTime);
  master.gain.setTargetAtTime(enabled||voiceEnabled?level:0,audio.currentTime,.025);
  if(!voiceEnabled||wasEnabled&&!enabled)window.dispatchEvent(new Event('frontier-audio-silenced'));
  if(!enabled){gameAudio?.stopAll();for(const src of legacyShots)try{src.stop(audio.currentTime+.008)}catch{}legacyShots.clear();silenceBeds()}
 }
 function updateDuck(){if(!effectsBus||!audio)return;const speaking=!!window.FrontierVoices?.inspect?.().active||!!window.speechSynthesis?.speaking;if(speaking===ducked)return;ducked=speaking;effectsBus.gain.setTargetAtTime(speaking?.47:1,audio.currentTime,speaking?.035:.18)}
 window.addEventListener('frontier-voice-play',updateDuck);
 function gameplayAudio(state){syncAudio();updateDuck();gameAudio?.update(state)}
 function applyView(){
  if(eyes()){
   const bob=reduce?0:.019*Math.min(m.speed*.5,1)*Math.sin(m.phase*2);
   cam.position.set(S.x,S.y+(m.wet?1.16:1.57)+bob,S.z);
   cam.rotation.set(-S.pitch,S.yaw,0,'YXZ');sky.position.copy(cam.position);
   player.visible=false;
  }
  const clip=eyes() ? .065 : near;
  if(cam.near!==clip){cam.near=clip;cam.updateProjectionMatrix()}
 }
 function step(dt){
  const active=window.frontierPlaying&&!S.paused&&!document.hidden;
  if(!active)dt=0;
  clock.value+=dt;
  syncAudio();
  const inside=indoor()||!!window.landmarkLift?.riding;
  if(active&&audioActive()){rainfall();windAudio(inside)}
  frost.value=Math.min(1,A.cover*2);
  weather(dt,inside);
  if(dt>0)contacts();
  if(changed){for(const a of Object.values(sprayGeo.attributes))a.needsUpdate=true;changed=false}
  spray.visible=clock.value<sprayEnd&&!S.over&&!S.dead&&!indoor();
  spray.material.uniforms.lightLevel.value=.44+.56*(A.L??1)+flash.value;
  if(dirty){for(const a of Object.values(track.attributes))a.needsUpdate=true;dirty=false}
  marks.visible=!S.over&&clock.value-lastMark<19;
 }
 // Synthesize two detuned firing orders, intake, spray and slipstream. Reuse
 // the existing context and mute bus. Position the sound at the transom.
 let marineBus;
 function marineAudio(b){
  if(gameAudio?.sampled())b=null;
  if(!b&&marineBus){
   const now=audio.currentTime;
   marineBus.bus.gain.setTargetAtTime(0,now,.05);
   const b=marineBus;let done=b.sources.length;for(const src of b.sources){src.onended=()=>{if(--done===0)for(const n of b.nodes)n.disconnect()};src.stop(now+.3)}marineBus=null;
  }
  if(!b||!noise||!audioActive()||audio.state!=='running')return;
  const now=audio.currentTime;
  if(!marineBus){
   const bus=audio.createGain(),pan=audio.createStereoPanner?.(),sources=[],nodes=[bus,...(pan?[pan]:[])];
   bus.gain.value=0;
   if(pan){bus.connect(pan);pan.connect(effectsBus||master)}else bus.connect(effectsBus||master);
   function layer(kind,band){
    const src=kind?audio.createOscillator():audio.createBufferSource();
    if(kind)src.type=kind;else{src.buffer=noise;src.loop=true}
    const filter=audio.createBiquadFilter(),gain=audio.createGain();
    filter.type=band;gain.gain.value=0;
    src.connect(filter);filter.connect(gain);gain.connect(bus);src.start(now,kind?0:rand()*2);
    sources.push(src);nodes.push(src,filter,gain);
    return (pitch,cutoff,amp)=>{
     if(kind)src.frequency.setTargetAtTime(pitch,nowTime(),.069);
     filter.frequency.setTargetAtTime(cutoff,nowTime(),.07);
     gain.gain.setTargetAtTime(amp,nowTime(),.055);
    };
   }
   const nowTime=()=>audio.currentTime;
   marineBus={bus,pan,sources,nodes,beat:0,gear:0,steer:0,wash:now,click:b.click,
    left:layer('triangle','lowpass'),right:layer('sawtooth','lowpass'),air:layer(null,'bandpass'),wake:layer(null,'lowpass'),intake:layer(null,'bandpass')};
  }
  const m=marineBus,p=Math.abs(b.power),rev=b.rpm/60,s=Math.abs(b.speed)/19,g=b.ignition;
  const dx=b.x-4*Math.sin(b.th)-cam.position.x,dz=b.z-4*Math.cos(b.th)-cam.position.z;
  const distance=Math.hypot(dx,dz,cam.position.y-b.g.position.y);
  m.bus.gain.setTargetAtTime(1/(1+.082*distance),now,.1);
  m.pan?.pan.setTargetAtTime((dx*cam.matrixWorld.elements[0]+dz*cam.matrixWorld.elements[2])/(distance+.1),now,.1);
  m.left(3*rev,260+rev*6,g*(.16+.06*p));
  m.right(3.025*rev,135+rev*4,g*(.096+.048*p));
  m.intake(0,114+rev*(b.power<0?7:4),g*(.17+.33*p));
  m.wake(0,620+1700*s,.012+.27*s+.092*p);
  m.air(0,1100+500*s,s*s*.105);
  if(m.run!==b.run){
   if(b.run){burst(460,.38,.29);burst(112,.53,.55,.16)}
   else if(m.run)burst(155,.47,.46);
   m.run=b.run;
  }
  const gear=p>.13?Math.sign(b.power):0;
  if(m.gear!==gear){burst(260,.102,.27);m.gear=gear}
  if(m.beat!==b.walkBeat){burst(234,.15,.64);burst(1540,.069,.11);m.beat=b.walkBeat}
  if(m.click!==b.click){burst(2700,.042,.105);m.click=b.click}
  if(Math.abs(b.steering-m.steer)>.29){burst(950,.1,.085);m.steer=b.steering}
  if(now>m.wash){burst(1750,.6,(.029+s*.16)*(b.sea||1));m.wash=now+.45+rand()*.75}
 }
 if(primed&&!muted)unlock();
 return {marineAudio,step,applyView,eyes,bindWind,supplyAudio,gameplayAudio,syncAudio,togglePatrolSiren:v=>gameAudio?.toggleSiren(v),patrolSirenOn:v=>gameAudio?.sirenOn(v),supportsPatrolSiren:v=>gameAudio?.supported(v),get first(){return first},get muted(){return muted},
  get breeze(){return breeze},get localBreeze(){return localBreeze},
  setAudio(value,silent){
   const wasMuted=muted;
   muted=!!silent;level=.58*Math.max(0,Math.min(100,value))/80;
   if(wasMuted&&!muted)unlock();
   syncAudio(true);
  },
  toggleSound(){muted=!muted;if(!muted)unlock();syncAudio(true)},
  toggleView(){
   first=!first;S.pitch=window.FrontierLook.pitch(S.pitch,"hero");
   if(!first&&!S.dead&&!blocked())player.visible=true;
  }
 };
};
