// Atmospheric sky: one dome, bounded shader cost, linear colour shared with fog.
(function(){
 const profiles={
  clear:{top:[.024,.135,.43],hor:[.48,.60,.68],fc:[.48,.60,.68],cl:.22,cd:0,si:1.95,hi:.76,sc:[1,.95,.86],hs:[.63,.77,.97],hg:[.50,.39,.25],ex:1.02,night:0,dust:0},
  blizzard:{top:[.09,.14,.20],hor:[.44,.55,.68],fc:[.44,.55,.68],cl:1,cd:.66,si:.34,hi:1.04,sc:[.8,.89,1],hs:[.69,.79,.93],hg:[.41,.52,.68],ex:1.05,night:0,dust:0},
  nightSnow:{top:[.003,.009,.033],hor:[.029,.055,.119],fc:[.029,.055,.119],cl:.63,cd:.63,si:.41,hi:.49,sc:[.49,.62,1],hs:[.28,.4,.72],hg:[.12,.17,.33],ex:1.08,night:1,dust:0},
  snow:{top:[.135,.22,.34],hor:[.56,.67,.79],fc:[.56,.67,.79],cl:.96,cd:.42,si:.71,hi:.91,sc:[.87,.925,1],hs:[.74,.84,1],hg:[.55,.64,.77],ex:1.01,night:0,dust:0},
  clouds:{top:[.19,.27,.38],hor:[.53,.59,.63],fc:[.53,.59,.63],cl:.81,cd:.46,si:1.04,hi:.92,ex:1.01,night:0,dust:0},
  rain:{top:[.027,.043,.078],hor:[.13,.18,.24],fc:[.13,.18,.24],cl:1,cd:.88,si:.38,hi:.69,ex:1.02,night:0,dust:0},
  dust:{top:[.30,.15,.053],hor:[.56,.30,.12],fc:[.56,.30,.12],cl:.54,cd:.70,si:.52,hi:.80,ex:.99,night:0,dust:1},
  sunset:{top:[.043,.085,.23],hor:[.76,.32,.12],fc:[.76,.32,.12],cl:.52,cd:.18,si:1.54,hi:.53,ex:1.03,night:0,dust:0},
  night:{top:[.003,.007,.023],hor:[.018,.033,.069],fc:[.018,.033,.069],cl:.28,cd:.64,si:.40,hi:.43,ex:1.08,night:1,dust:0},
  nightRain:{top:[.003,.008,.019],hor:[.015,.031,.055],fc:[.015,.031,.055],cl:1,cd:.95,si:.23,hi:.43,ex:1.08,night:1,dust:0},
  dawn:{top:[.07,.16,.34],hor:[.82,.48,.25],fc:[.82,.48,.25],cl:.38,cd:.12,si:1.26,hi:.69,ex:1.02,night:0,dust:0},
  mist:{top:[.22,.38,.57],hor:[.63,.70,.74],fc:[.63,.70,.74],cl:.56,cd:.32,si:.75,hi:.90,ex:1.01,night:0,dust:0}
 };
 const tiers={low:0,mobile:1,high:2,ultra:2};
 const vertexShader='varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
 const fragmentShader=`
 varying vec3 vD;
 uniform vec3 uSun,uSC,uTop,uHor;
 uniform float uCloud,uCDark,uStars,uT,uL,uNight,uDust,uTier,uFlash;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float clouds(vec2 p){
  float x=noise(p)*.53+noise(p*2.03+7.1)*.28;
  if(uTier>.5)x+=noise(p*4.13-9.2)*.14;
  if(uTier>1.5)x+=noise(p*8.27+3.6)*.05;
  return x/(uTier<.5?.81:uTier<1.5?.95:1.);
 }
 void main(){
  vec3 d=normalize(vD),lightDir=normalize(uSun);
  float h=clamp(d.y,0.,1.),sunDot=max(dot(d,lightDir),0.);
  // Horizon is the same linear colour as world fog, before tone mapping.
  vec3 c=mix(uHor,uTop,pow(h,.42));
  float horizon=exp(-h*(4.+uDust*7.));
  c=mix(c,uHor,horizon*.32);
  float day=1.-uNight;
  float dayVis=(1.-uCDark*.93)*(1.-uDust*.80);
  float disc=smoothstep(.99978,.99991,sunDot)*day*dayVis;
  float halo=pow(sunDot,24.)*.19+pow(sunDot,160.)*.33;
  c+=uSC*(halo*dayVis*day+disc*4.4);
  // Direction-stable stars, no camera-relative swimming.
  if(uStars>.01 && d.y>.05){
   vec2 uv=vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.1415926+.5)*vec2(630.,315.);
   vec2 cell=floor(uv);float r=hash(cell),size=.11+.12*hash(cell+17.);
   float star=(1.-smoothstep(size*.35,size,length(fract(uv)-.5)))*step(.989,r);
   c+=vec3(.69,.81,1.)*star*uStars*smoothstep(.04,.26,h)*(.35+.8*hash(cell+5.));
  }
  // Moon in the same direction as the nighttime directional illumination.
  if(uNight>.01){
   float m=smoothstep(.99945,.99958,sunDot);
   vec3 east=normalize(cross(lightDir,vec3(0.,1.,0.)));
   vec3 north=cross(east,lightDir);
   vec2 q=vec2(dot(d,east),dot(d,north))/.032;
   float shade=smoothstep(-.48,-.18,q.x+q.y*.14);
   float crater=.73+.21*noise(q*7.)+.06*noise(q*16.);
   c+=vec3(.70,.80,1.)*uNight*(1.-uCDark*.85)*(m*shade*crater*2.2+pow(sunDot,110.)*.06);
  }
  if(d.y>.012){
   // Perspective-projected cloud sheet, advected by wind with a high cirrus layer.
   vec2 plane=d.xz/(d.y+.17);
   float speed=.0023+.007*uDust+.003*uCDark;
   vec2 p=plane*2.55+vec2(uT*speed,uT*speed*.43);
   float n=clouds(p);
   float cutoff=mix(.73,.28,clamp(uCloud,0.,1.));
   float coverage=smoothstep(cutoff-.055,cutoff+.10,n);
   coverage*=smoothstep(.012,.12,h);
   float direct=(1.-uCDark*.83)*day;
   float lit=.65+.35*smoothstep(.31,.72,n);
   if(uTier>1.5 && coverage>.015){
    float neighbor=noise(p+normalize(lightDir.xz+vec2(.001))*.21)*.53+noise((p+normalize(lightDir.xz+vec2(.001))*.21)*2.03+7.1)*.28;
    lit=clamp(.70+(n-neighbor/.81)*2.1,.34,1.);
   }
   vec3 base=mix(vec3(.28,.34,.42),vec3(.055,.073,.10),uCDark);
   float warm=(1.-smoothstep(.12,.40,lightDir.y))*day;
   vec3 bright=mix(vec3(.78,.85,.94),uSC,.20+warm*.64);
   vec3 shade=mix(base,bright,lit*direct);
   shade=mix(shade,vec3(.018,.028,.055),uNight*.92);
   shade+=uSC*pow(sunDot,48.)*direct*.24;
   shade=mix(shade,uHor,clamp(exp(-h*5.)*.62+uDust*.84,0.,1.));
   if(uTier>.5 && uCDark<.91){
    vec2 cirrus=plane*vec2(3.8,10.)+vec2(uT*.0011,-uT*.0007);
    float wisps=smoothstep(.59,.79,noise(cirrus)*.66+noise(cirrus*2.1)*.34)*smoothstep(.12,.48,h);
    c=mix(c,mix(c,bright,.55),wisps*(1.-uCDark)*day*.32);
   }
   c=mix(c,shade,coverage*mix(.90,.99,uCDark)*(1.-uDust*.25));
  }
  c+=vec3(.55,.68,1.)*uFlash*.36;
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
 }`;
 function make(T,uniforms,mobile){
  Object.assign(uniforms,{uNight:{value:0},uDust:{value:0},uTier:{value:mobile?1:2},uFlash:{value:0}});
  return new T.Mesh(new T.SphereGeometry(3500,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms,vertexShader,fragmentShader}));
 }
 // r128 applies fog *after* tone mapping and encoding. Match the dome's
 // horizon in display space without changing the linear source used by water.
 function displayFog(c,ex,out){
  const scale=ex/.6,r=c.r*scale,g=c.g*scale,b=c.b*scale;
  const fit=x=>(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);
  const x=fit(.59719*r+.35458*g+.04823*b),y=fit(.076*r+.90834*g+.01566*b),z=fit(.0284*r+.13383*g+.83777*b);
  const encode=v=>{v=Math.max(0,Math.min(1,v));return v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055};
  return out.setRGB(encode(1.60475*x-.53108*y-.07367*z),encode(-.10208*x+1.10813*y-.00605*z),encode(-.00327*x-.07276*y+1.07602*z));
 }
 function grade(id){return profiles[id]||profiles.clear}
 function tier(mode,mobile){return tiers[mode==='auto'?(mobile?'mobile':'high'):mode]??1}
 window.FrontierAtmosphere={make,grade,tier,displayFog,vertexShader,fragmentShader};
})();
