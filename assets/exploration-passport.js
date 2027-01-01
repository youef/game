/* Optional local travel journal: no inventory, currency, player or world mutation. */
(function(root){
 'use strict';
 const PREFIX='frontier-exploration-v1:',INTERVAL=400,DWELL=1800;
 const finite=Number.isFinite, validId=/^[a-z0-9-]{1,40}$/;
 const roomKey=r=>/^(solo|public-[123]|private-[A-Z0-9]{6})$/.test(r||'')?r:'public-1';
 function create({points,storage,room=()=> 'solo',clock=()=>Date.now(),announce=()=>{}}){
  const list=points.filter(p=>validId.test(p.id)&&finite(p.x)&&finite(p.z)&&finite(p.r)&&p.r>0);
  const byId=new Map(list.map(p=>[p.id,p]));
  let active=null,visited=Object.create(null),target=null,last=-Infinity,pending=null,since=0;
  function sync(){
   const next=roomKey(room());if(active===next)return;
   active=next;visited=Object.create(null);target=null;pending=null;last=-Infinity;
   try{
    const raw=JSON.parse(storage?.getItem(PREFIX+active)||'null');
    if(raw?.v!==1)return;
    for(const p of list){const t=raw.visited?.[p.id];if(finite(t)&&t>0)visited[p.id]=t}
    if(byId.has(raw.target))target=raw.target;
   }catch{}
  }
  function save(){
   try{storage?.setItem(PREFIX+active,JSON.stringify({v:1,visited,target}))}catch{}
  }
  function step(t,s,eligible){
   sync();if(!eligible||!finite(t)||!finite(s?.x)||!finite(s?.z)){pending=null;last=-Infinity;return null}
   if(t<last||t-last>1300)pending=null;
   if(t>=last&&t-last<INTERVAL)return null;last=t;
   let best=null,bestRatio=Infinity;
   for(const p of list){if(visited[p.id])continue;const ratio=Math.hypot(s.x-p.x,s.z-p.z)/p.r;if(ratio<=1&&ratio<bestRatio){best=p;bestRatio=ratio}}
   if(!best){pending=null;return null}
   if(pending!==best.id){pending=best.id;since=t;return null}
   if(t-since<DWELL)return null;
   visited[best.id]=Math.max(1,clock());if(target===best.id)target=null;
   pending=null;save();announce(best,Object.keys(visited).length,list.length);return best.id;
  }
  function entries(s){
   sync();return list.map(p=>({...p,visited:!!visited[p.id],tracked:target===p.id,distance:Math.hypot(p.x-(s?.x??p.x),p.z-(s?.z??p.z))}));
  }
  function track(id){
   sync();if(id!==null&&!byId.has(id))return false;
   target=target===id?null:id;save();return true;
  }
  function getTarget(){sync();return byId.get(target)||null}
  function draw(c,mapX,mapY,m){
   sync();c.save();
   for(const p of list){
    if(target===p.id)continue;
    const x=mapX(p.x),y=mapY(p.z);
    if(Math.hypot(x-m,y-m)>m-14)continue;
    c.beginPath();c.arc(x,y,visited[p.id]?5:3.5,0,Math.PI*2);c.fillStyle=visited[p.id]?'#73edba':'#b9d2d7';c.fill();
    c.strokeStyle='#102536';c.lineWidth=2;c.stroke();
   }
   const p=getTarget();
   if(p){let x=mapX(p.x)-m,y=mapY(p.z)-m;const d=Math.hypot(x,y),r=m-23;if(d>r){x*=r/d;y*=r/d}
    c.translate(m+x,m+y);c.rotate(Math.atan2(y,x)+Math.PI/2);
    c.fillStyle='#ffca69';c.strokeStyle='#162c40';c.lineWidth=3;c.beginPath();c.moveTo(0,-12);c.lineTo(8,7);c.lineTo(0,4);c.lineTo(-8,7);c.closePath();c.fill();c.stroke();
   }
   c.restore();
  }
  function render(body,s,{doc=root.document,lang='ar',onTrack=()=>{},back=()=>{}}={}){
   const ar=lang==='ar',tr=(a,b)=>ar?a:b;
   const rows=entries(s),count=rows.filter(p=>p.visited).length;
   const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
   const section=el('section','passport');section.setAttribute('dir',ar?'rtl':'ltr');
   const head=el('header','passport-head'),badge=el('span','passport-badge','✦');
   badge.setAttribute('aria-hidden','true');
   const h=el('div','passport-heading');h.append(el('h2','',tr('جواز الاستكشاف','Exploration passport')),el('p','',tr('اجمع أختام الرحلات واكتشف عالمك','Collect travel stamps and discover your world')));
   const score=el('strong','passport-score',count+' / '+rows.length);head.append(badge,h,score);section.append(head);
   const progress=el('progress','passport-progress');progress.max=Math.max(1,rows.length);progress.value=count;progress.setAttribute('aria-label',tr('تقدم الاستكشاف','Exploration progress'));section.append(progress);
   section.append(el('p','passport-caption',count===rows.length?tr('أحسنت! اكتملت رحلة الاستكشاف.','Congratulations! All destinations discovered.'):tr('ابقَ قرب معلم لمدة ثانيتين لتسجيله. اضغط على الوجهة لإرشادك على الخريطة دون انتقال مباشر.','Stay near a landmark for two seconds to stamp it. Select a destination to follow it on the map, without teleporting.')));
   const grid=el('div','passport-list');
   for(const p of rows){
    const b=el('button','passport-row'+(p.tracked?' tracked':'')+(p.visited?' visited':''));b.type='button';b.setAttribute('aria-pressed',String(p.tracked));
    const stamp=el('span','passport-stamp',p.visited?'✓':p.icon||'◇');stamp.setAttribute('aria-hidden','true');
    const text=el('span','passport-text');text.append(el('strong','',ar?p.ar:p.en),el('small','',p.tracked?tr('وجهتك الحالية','Tracked destination'):p.visited?tr('تم اكتشافه','Discovered'):tr('لم يُكتشف بعد','Not discovered')));
    const distance=p.distance>=1000?(p.distance/1000).toFixed(1)+tr(' كم',' km'):Math.round(p.distance)+tr(' م',' m');
    b.append(stamp,text,el('span','passport-distance',distance));b.onclick=()=>{track(p.id);onTrack(getTarget());render(body,s,{doc,lang,onTrack,back})};grid.append(b);
   }
   section.append(grid);
   const foot=el('footer','passport-footer');foot.append(el('span','',tr('محفوظ على هذا الجهاز لكل غرفة؛ أختام تجميلية فقط.','Saved on this device per room; cosmetic stamps only.')));
   const b=el('button','passport-back',tr('رجوع','Back'));b.type='button';b.onclick=back;foot.append(b);section.append(foot);
   body.replaceChildren(section);
  }
  return {step,entries,track,getTarget,draw,render,count:()=>{sync();return Object.keys(visited).length},total:list.length};
 }
 root.FrontierPassport={create,PREFIX,roomKey};
})(typeof window!=='undefined'?window:globalThis);
