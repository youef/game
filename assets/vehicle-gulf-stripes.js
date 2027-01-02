/* Original layered Gulf pickup artwork, inspired by period shapes, not OEM decals.
   Vector masks are rasterized once per design and projected directly in the
   vehicle's body shader; no external images, stickers, or hover geometry. */
(function(g){
'use strict';
const L=(role,path)=>({role,path});
const kits={
heritage90:{number:1,ar:'تراث التسعينيات',en:'90s double spear',color:'#a52b2a',accent:'#d19b43',layers:[
 L('shadow','M18 125 L320 113 L386 89 L640 95 L730 112 L952 121 L930 138 L714 134 L635 122 L389 115 L320 139 L18 137 Z'),
 L('primary','M24 126 L324 120 L392 96 L613 92 L738 116 L944 125 L928 135 L731 129 L610 116 L407 120 L331 142 L24 137 Z'),
 L('accent','M29 143 L328 143 L407 120 L613 115 L733 130 L918 139 L709 138 L609 128 L412 133 L338 152 L29 148 Z'),
 L('primary','M350 159 L456 117 L631 121 L728 147 L648 149 L552 142 L451 146 Z'),
 L('highlight','M49 132 L323 128 L399 104 L611 100 L726 121 L896 128 L718 124 L613 108 L407 109 L326 134 Z'),
 L('cut','M356 144 L373 131 L392 131 L375 142 Z'),
 L('accent','M730 116 L791 106 L905 115 L955 125 L894 124 L788 115 Z')
]},
classic2000:{number:2,ar:'كلاسيكي 2000',en:'2000 layered classic',color:'#ad242a',accent:'#d8a15e',layers:[
 L('shadow','M18 120 C122 111 244 112 351 119 L375 132 C250 137 137 135 18 131 Z'),
 L('primary','M23 116 C113 114 240 116 333 111 L365 124 L331 130 L30 126 Z'),
 L('highlight','M28 131 L329 128 L350 132 L325 136 L30 135 Z'),
 L('shadow','M342 151 C407 120 481 93 575 92 C656 91 721 107 775 127 C704 137 642 160 549 175 C478 183 409 174 342 151 Z'),
 L('primary','M342 152 C418 134 470 106 548 101 C617 96 691 107 756 129 C690 139 614 164 546 169 C472 174 408 164 342 152 Z'),
 L('accent','M368 153 C435 123 490 105 558 104 C617 103 682 112 731 128 C683 126 625 120 565 120 C498 120 439 136 368 153 Z'),
 L('primary','M376 96 C467 75 574 75 665 99 L725 120 C670 113 612 105 554 98 C485 92 425 104 376 96 Z'),
 L('highlight','M365 153 C430 131 489 116 548 115 C613 113 679 122 723 130 C662 126 613 123 554 126 C482 131 421 144 365 153 Z'),
 L('cut','M386 146 C449 122 491 112 544 106 C505 121 469 139 409 149 Z'),
 L('cut','M657 104 L694 107 L727 121 L694 114 Z'),
 L('shadow','M741 136 C796 103 873 91 980 122 C892 113 845 118 797 140 L746 154 Z'),
 L('primary','M758 132 C817 105 890 101 981 122 C905 115 854 124 804 147 L767 154 Z'),
 L('accent','M778 144 C836 116 902 115 970 122 C901 121 847 132 791 151 Z')
]},
touring2010:{number:3,ar:'خليجي 2010',en:'2010 sweeping touring',color:'#912c36',accent:'#b5aaa1',layers:[
 L('primary','M18 112 L308 103 L358 119 L311 131 L20 126 Z'),
 L('accent','M26 132 L306 129 L350 137 L305 140 L25 136 Z'),
 L('shadow','M314 148 C421 88 499 77 583 100 L718 147 C609 180 459 187 314 148 Z'),
 L('primary','M336 144 C436 96 504 91 578 111 L700 144 C595 165 466 176 336 144 Z'),
 L('accent','M336 143 C433 123 495 116 579 115 L671 137 C581 128 495 141 336 143 Z'),
 L('cut','M345 145 C420 126 464 123 516 125 C468 133 415 150 345 145 Z'),
 L('highlight','M365 150 C445 141 538 136 603 142 L637 147 C546 142 457 154 365 150 Z'),
 L('primary','M581 100 C675 97 731 92 803 109 L975 127 L798 126 L714 120 L679 130 L634 117 Z'),
 L('shadow','M740 117 L824 95 L975 122 L895 116 L825 109 L770 132 Z'),
 L('accent','M746 135 L825 116 L945 126 L826 124 L775 140 Z')
]},
modern:{number:4,ar:'حديث رياضي',en:'Modern split blades',color:'#264553',accent:'#d3a54d',layers:[
 L('shadow','M18 116 L286 102 L349 118 L328 135 L18 130 Z'),
 L('primary','M25 118 L286 109 L331 120 L318 130 L25 126 Z'),
 L('accent','M27 136 L298 131 L319 136 L299 142 L27 140 Z'),
 L('shadow','M317 155 L388 104 L531 88 L592 111 L679 105 L760 137 L712 165 L550 154 L428 181 Z'),
 L('primary','M330 151 L400 111 L529 96 L591 120 L675 113 L743 137 L706 156 L548 144 L427 170 Z'),
 L('accent','M365 146 L405 118 L528 105 L568 122 L528 119 L417 130 L388 151 Z'),
 L('highlight','M443 154 L548 133 L626 145 L700 148 L630 150 L551 140 L453 161 Z'),
 L('cut','M541 99 L561 104 L603 125 L583 124 Z'),
 L('cut','M450 148 L480 143 L471 153 L440 160 Z'),
 L('primary','M732 126 L812 102 L982 126 L899 125 L824 115 L771 139 Z'),
 L('accent','M774 144 L831 126 L946 130 L829 132 L788 151 Z')
]},
blade2015:{number:5,ar:'شفرات معدنية 2015',en:'2015 metallic blades',color:'#4d504c',accent:'#9f8664',layers:[
 L('shadow','M14 112 L302 107 L338 119 L310 132 L14 126 Z'),
 L('primary','M20 116 L299 111 L321 120 L295 126 L20 124 Z'),
 L('highlight','M31 129 L283 124 L312 128 L285 132 L31 133 Z'),
 L('shadow','M304 158 C386 102 473 82 563 87 L652 113 L575 138 L455 151 L381 178 Z'),
 L('primary','M320 156 L413 103 L561 92 L624 112 L560 128 L447 141 L386 166 Z'),
 L('accent','M338 156 L424 116 L548 105 L506 123 L433 136 L382 168 Z'),
 L('highlight','M376 126 L432 106 L546 96 L524 106 L435 119 Z'),
 L('cut','M425 147 L456 132 L501 125 L477 137 L443 153 Z'),
 L('primary','M499 82 L627 91 L722 116 L681 139 L607 124 L550 117 Z'),
 L('shadow','M524 91 L628 100 L713 119 L679 131 L604 115 Z'),
 L('accent','M528 116 L612 124 L679 139 L628 142 L565 130 Z'),
 L('highlight','M541 92 L626 102 L685 116 L627 108 L575 104 Z'),
 L('cut','M650 118 L677 124 L699 135 L677 132 Z'),
 L('shadow','M727 130 L814 89 L985 122 L889 119 L819 110 L772 143 Z'),
 L('primary','M742 128 L816 98 L965 120 L882 118 L822 113 L773 147 Z'),
 L('accent','M773 142 L830 118 L939 122 L828 128 L789 151 Z'),
 L('highlight','M788 118 L819 106 L894 115 L825 113 Z')
]},
desertwave:{number:6,ar:'عنابي وذهبي متداخل',en:'Maroon & champagne weave',color:'#a12b35',accent:'#c8a77b',layers:[
 L('shadow','M16 120 C120 111 231 114 347 109 L368 125 L332 137 C220 129 113 135 16 128 Z'),
 L('primary','M25 116 C124 118 242 106 331 115 L357 124 L328 130 C219 125 121 130 25 124 Z'),
 L('highlight','M27 133 L327 129 L353 134 L324 138 L28 137 Z'),
 L('shadow','M321 160 C403 126 459 86 557 80 C637 76 706 100 786 136 C699 152 628 184 546 183 C464 182 391 166 321 160 Z'),
 L('primary','M337 153 C427 126 484 87 567 89 C633 91 699 112 769 137 C686 145 615 174 548 176 C470 176 397 159 337 153 Z'),
 L('accent','M355 153 C451 130 513 103 573 104 C642 104 683 119 732 136 C662 127 618 123 571 125 C492 130 429 150 355 153 Z'),
 L('highlight','M365 154 C436 136 487 122 540 119 C596 115 637 122 696 133 C630 125 583 128 538 131 C483 136 432 152 365 154 Z'),
 L('primary','M367 87 C451 71 537 70 602 90 C652 104 690 124 741 141 C663 127 606 105 551 99 C486 91 422 101 367 87 Z'),
 L('cut','M382 147 C441 127 506 119 546 116 C503 135 447 151 395 154 Z'),
 L('cut','M659 106 L689 114 L722 131 L694 122 Z'),
 L('shadow','M740 141 C804 110 873 85 986 122 C911 111 866 118 825 143 C793 162 765 159 740 141 Z'),
 L('primary','M752 138 C819 105 891 99 985 122 C909 114 869 125 829 147 C796 162 772 154 752 138 Z'),
 L('accent','M782 149 C846 121 907 116 966 122 C899 123 852 134 810 153 Z')
]},
rally2005:{number:7,ar:'سبورت 2005',en:'2005 twin rally fins',color:'#b13624',accent:'#e5a84b',layers:[
 L('primary','M18 122 L299 113 L354 128 L311 143 L23 134 Z'),
 L('accent','M26 141 L302 138 L335 142 L303 147 L26 145 Z'),
 L('shadow','M311 163 L421 89 L553 83 L622 108 L758 140 L697 177 L564 156 L450 185 Z'),
 L('primary','M330 159 L424 101 L552 93 L609 117 L741 140 L691 166 L561 144 L448 173 Z'),
 L('accent','M355 150 L430 109 L549 101 L577 113 L482 115 L427 141 L399 158 Z'),
 L('primary','M431 174 L556 128 L636 140 L696 152 L630 167 L553 153 Z'),
 L('highlight','M443 171 L555 136 L623 145 L655 152 L620 151 L558 144 Z'),
 L('cut','M560 104 L579 108 L620 122 L598 122 Z'),
 L('cut','M390 149 L410 138 L432 135 L416 149 Z'),
 L('primary','M720 134 L810 99 L980 126 L875 124 L813 115 L768 145 Z'),
 L('accent','M748 153 L823 125 L953 130 L826 134 L771 158 Z')
]},
silverstorm:{number:8,ar:'عاصفة فضية',en:'Silver storm triple blade',color:'#58606a',accent:'#9baebb',layers:[
 L('shadow','M17 114 L307 108 L344 119 L311 133 L17 129 Z'),
 L('primary','M27 116 L307 112 L328 121 L302 128 L27 125 Z'),
 L('accent','M32 132 L302 128 L322 134 L296 137 L32 136 Z'),
 L('shadow','M307 150 C379 107 427 83 512 78 L624 100 L702 135 L637 155 L498 137 L417 183 Z'),
 L('primary','M326 148 C395 110 452 91 511 88 L611 108 L685 134 L634 146 L501 129 L418 170 Z'),
 L('accent','M337 147 C414 115 462 106 516 105 L589 117 L520 117 L463 126 L414 148 Z'),
 L('highlight','M390 119 L463 95 L514 89 L560 99 L515 96 L466 107 Z'),
 L('shadow','M510 151 L616 116 L740 135 L685 166 L614 146 Z'),
 L('primary','M534 151 L616 127 L724 136 L681 155 L615 139 Z'),
 L('accent','M544 151 L617 132 L698 138 L675 146 L618 138 Z'),
 L('cut','M604 104 L630 110 L658 124 L632 121 Z'),
 L('cut','M435 147 L466 136 L492 133 L462 144 Z'),
 L('primary','M727 123 L810 97 L982 120 L897 122 L815 111 L760 137 Z'),
 L('accent','M763 141 L824 118 L951 124 L824 126 L782 146 Z')
]}
};
const fit={hilux:{z0:-2.43,z1:2.29,y0:.565,dy:.72,side:.575},'gulf-pickup':{z0:-2.48,z1:2.34,y0:.68,dy:.75,side:.75},'gulf-hilux-vigo':{z0:-2.50,z1:2.40,y0:.48,dy:.72,side:.64}};
const supports=id=>Object.hasOwn(fit,id);
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s)?s.toLowerCase():'';
function sanitize(p,id){const style=supports(id)&&typeof p?.stripeStyle==='string'&&Object.hasOwn(kits,p.stripeStyle)?p.stripeStyle:'';return {stripeStyle:style,stripeColor:style?hex(p.stripeColor):'',stripeAccent:style?hex(p.stripeAccent):''}}
function eligible(id,kind,material){if(!supports(id))return false;if(id==='hilux')return kind==='atlas-hilux';return kind==='paint'&&/^paint_body(?:\.\d+)?$/i.test(material?.name||'')}
// A small deterministic vector rasterizer using even-odd scanline fills.
// Curved paths are sampled smoothly. Masks are shared by all vehicles.
const masks=new Map(),W=1024,H=256;
const rolePixels={primary:[255,0,0,255],accent:[0,255,0,255],shadow:[0,0,255,255],highlight:[255,255,255,255],cut:[0,0,0,0]};
function polygon(path){
 const a=path.match(/[MLCQZ]|-?\d+(?:\.\d+)?/g)||[],out=[];let i=0,x=0,y=0;
 while(i<a.length){const c=a[i++];if(c==='M'||c==='L'){x=+a[i++];y=+a[i++];out.push([x,y])}
 else if(c==='C'){const x0=x,y0=y,x1=+a[i++],y1=+a[i++],x2=+a[i++],y2=+a[i++],x3=+a[i++],y3=+a[i++];for(let j=1;j<=20;j++){const t=j/20,q=1-t;out.push([q*q*q*x0+3*q*q*t*x1+3*q*t*t*x2+t*t*t*x3,q*q*q*y0+3*q*q*t*y1+3*q*t*t*y2+t*t*t*y3])}x=x3;y=y3}
 else if(c==='Q'){const x0=x,y0=y,x1=+a[i++],y1=+a[i++],x2=+a[i++],y2=+a[i++];for(let j=1;j<=16;j++){const t=j/16,q=1-t;out.push([q*q*x0+2*q*t*x1+t*t*x2,q*q*y0+2*q*t*y1+t*t*y2])}x=x2;y=y2}
 else if(c!=='Z')throw Error('Invalid stripe path '+c)}
 return out;
}
function maskBytes(id){
 const kit=kits[id];if(!kit)return null;
 const data=new Uint8Array(W*H*4);
 for(const layer of kit.layers){
  const pts=polygon(layer.path),rgba=rolePixels[layer.role];if(pts.length<3)continue;
  for(let row=0;row<H;row++){
   const y=(H-row-.5)/H*260,xs=[];
   for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const a=pts[i],b=pts[j];if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]))
   }
   xs.sort((a,b)=>a-b);
   for(let k=0;k+1<xs.length;k+=2){const x0=Math.max(0,Math.ceil(xs[k]/1000*W-.5)),x1=Math.min(W-1,Math.floor(xs[k+1]/1000*W-.5));for(let x=x0;x<=x1;x++)data.set(rgba,(row*W+x)*4)}
  }
 }
 return data
}
function texture(T,id){let tex=masks.get(id);if(tex)return tex;const data=maskBytes(id);if(!data)return null;tex=new T.DataTexture(data,W,H,T.RGBAFormat,T.UnsignedByteType);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter||T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;masks.set(id,tex);return tex}
function attach(T,m,p,id,kind,matrix){
 const kit=kits[p.stripeStyle],f=fit[id];if(!kit||!f||!matrix)return m;const mask=texture(T,p.stripeStyle);if(!mask)return m;
 const base=m.onBeforeCompile,baseKey=m.customProgramCacheKey?.()||'',local=matrix.clone(),normal=new T.Matrix3().getNormalMatrix(local);
 const primary=new T.Color(p.stripeColor||kit.color).convertSRGBToLinear(),accent=new T.Color(p.stripeAccent||kit.accent).convertSRGBToLinear();
 const shade=primary.clone().multiplyScalar(.38),shine=accent.clone().lerp(new T.Color(0xf1eee1).convertSRGBToLinear(),.64);
 m.onBeforeCompile=function(s,r){
  base?.call(this,s,r);
  s.uniforms.gsLocal={value:local};s.uniforms.gsNormal={value:normal};s.uniforms.gsFit={value:new T.Vector4(f.z0,f.z1,f.y0,f.dy)};s.uniforms.gsSide={value:f.side};s.uniforms.gsStyle={value:kit.number};s.uniforms.gsPrimary={value:primary};s.uniforms.gsAccent={value:accent};s.uniforms.gsShade={value:shade};s.uniforms.gsShine={value:shine};s.uniforms.gsMask={value:mask};
  s.vertexShader='uniform mat4 gsLocal; uniform mat3 gsNormal; varying vec3 gsPos; varying vec3 gsN;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngsPos=(gsLocal*vec4(transformed,1.0)).xyz; gsN=normalize(gsNormal*objectNormal);');
  s.fragmentShader='varying vec3 gsPos; varying vec3 gsN; uniform vec4 gsFit; uniform float gsSide; uniform vec3 gsPrimary; uniform vec3 gsAccent; uniform vec3 gsShade; uniform vec3 gsShine; uniform sampler2D gsMask;\n'+s.fragmentShader;
  const atlas=kind==='atlas-hilux'?'\n#ifdef USE_MAP\n gsCoverage*=gMask;\n#endif\n':'';
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+
   'float gsU=(gsPos.z-gsFit.x)/(gsFit.y-gsFit.x);float gsV=(gsPos.y-gsFit.z)/gsFit.w;'+
   'float gsCoverage=smoothstep(gsSide,gsSide+0.075,abs(gsPos.x))*smoothstep(0.28,0.66,abs(normalize(gsN).x));'+
   'gsCoverage*=step(0.0,gsU)*step(gsU,1.0)*step(0.0,gsV)*step(gsV,1.0);'+atlas+
   'vec4 gsSample=texture2D(gsMask,clamp(vec2(gsU,gsV),0.0,1.0));float gsH=min(gsSample.r,min(gsSample.g,gsSample.b));vec3 gsW=max(gsSample.rgb-vec3(gsH),vec3(0.0));float gsTotal=max(0.0001,gsW.r+gsW.g+gsW.b+gsH);vec3 gsPaint=(gsPrimary*gsW.r+gsAccent*gsW.g+gsShade*gsW.b+gsShine*gsH)/gsTotal;diffuseColor.rgb=mix(diffuseColor.rgb,gsPaint,clamp(gsSample.a*gsCoverage,0.0,1.0));');
 };
 m.customProgramCacheKey=()=>baseKey+'|gulf-stripe-vector-v2-'+kind;m.needsUpdate=true;return m;
}
g.FrontierGulfStripes={kits,supports,sanitize,eligible,attach,maskBytes,maskWidth:W,maskHeight:H,texture};
})(typeof window!=='undefined'?window:globalThis);
