window.createFrontierLobby=function({name,room,connection,switchRoom,saveName,quality,player,play,pause}){
 const el=document.createElement('section');el.id='frontierLobby';el.dir='ltr';
 el.innerHTML=`
 <header class="fl-top"><div class="fl-brand"><i>✦</i><span>DESERT FRONTIER<small>OPEN WORLD EXPERIENCE</small></span></div><div><button id="flCharacters">Character</button> <button id="flSettings">⚙ &nbsp; Settings</button></div></header>
 <main class="fl-main"><div class="fl-kicker"><i></i> WORLD ONLINE</div><h1>DESERT<br><em>FRONTIER</em></h1>
 <p>Explore the coast, drive across the desert, and discover the city with friends.</p>
 <button id="flPlay" class="fl-play">▶ &nbsp; ENTER WORLD</button></main>
 <footer class="fl-foot"><div><small>GAME MODE</small><b>Open World</b></div><div><small>SESSION</small><b id="flRoom"></b><span id="flStatus"></span></div><div class="fl-hint">WASD · Move &nbsp; E · Interact &nbsp; M · Menu</div></footer>
 <aside id="flPanel" hidden><div class="fl-panel-head"><div><small>CONTROL CENTER</small><h2>Settings</h2></div><button id="flClose">✕</button></div>
 <nav class="fl-tabs"><button data-section="character">Character</button><button data-section="general">General</button><button data-section="graphics">Graphics</button><button data-section="world">World tools</button></nav>
 <section data-page="character" hidden><h3>Choose character</h3><div id="flProfiles" class="fl-options"></div><h3>Outfit skin</h3><div id="flOutfits" class="fl-options"></div><p id="flCharacterStatus"></p></section>
 <section data-page="general"><h3>Player profile</h3><label>Display name<input id="flName" maxlength="20"></label>
 <h3>Multiplayer</h3><label>Public session<select id="flServer"><option value="public-1">Server 01</option><option value="public-2">Server 02</option><option value="public-3">Server 03</option></select></label>
 <label>Private room code<input id="flCode" maxlength="6" placeholder="6 letters or numbers"></label><button id="flJoin">Join private room</button><p id="flNote"></p></section>
 <section data-page="graphics" hidden><h3>Display</h3><label>Quality<select id="flQuality"><option value="low">Low</option><option value="auto">Automatic</option><option value="high">High</option></select></label>
 <label>Frame rate<select id="flFPS"><option value="30">30 FPS</option><option value="60">60 FPS</option></select></label></section>
 <section data-page="world" hidden><h3>World tools</h3><p>Manage land parcels and road plans.</p><button id="flLand">Land plans & parcels →</button></section>
 <button id="flSave" class="fl-play">SAVE SETTINGS</button></aside>`;
 document.body.append(el);
 const q=id=>el.querySelector('#'+id);
 let playing=false;
 window.frontierPlaying=false;
 const skins=[['original','Original'],['desert','Desert'],['forest','Forest'],['arctic','Arctic'],['night','Night']];
 function wardrobe(){
  const game=player();if(!game)return;
  const profiles=q('flProfiles'),outfits=q('flOutfits');profiles.replaceChildren();outfits.replaceChildren();
  for(const p of game.profiles()){
   const b=document.createElement('button');b.textContent=({rayan:'Ziyad',noor:'Fawaz',az:'Ezz',salem:'Wateen',luffy:'Luffy'})[p.id]||p.name;
   b.classList.toggle('active',game.selected()===p.id);
   b.onclick=async()=>{q('flCharacterStatus').textContent='Loading character…';await game.choose(p.id);q('flCharacterStatus').textContent='';wardrobe()};profiles.append(b);
  }
  for(const [id,label] of skins){
   const b=document.createElement('button');b.textContent=label;b.classList.toggle('active',game.outfit()===id);
   b.onclick=()=>{game.setOutfit(id);wardrobe()};outfits.append(b);
  }
 }
 function sync(){
  const data=typeof name==='function'?name():name,r=room();
  q('flName').value=data;q('flRoom').textContent=r.startsWith('public-')?'Server '+r.slice(7):'Private '+r.slice(8);
  q('flStatus').textContent=connection()==='متصل'?'Connected':'Connecting';
  if(r.startsWith('public-'))q('flServer').value=r;
  q('flQuality').value=quality()?.getMode?.()||'auto';q('flFPS').value=String(quality()?.getTargetFPS?.()||30);
 }
 function section(s){el.querySelectorAll('[data-page]').forEach(p=>p.hidden=p.dataset.page!==s);el.querySelectorAll('[data-section]').forEach(b=>b.classList.toggle('active',b.dataset.section===s))}
 function settings(tab='general'){el.hidden=false;q('flPanel').hidden=false;section(typeof tab==='string'?tab:'general');sync();wardrobe();pause()}
 function close(){q('flPanel').hidden=true;if(playing){el.hidden=true;play()}}
 q('flSettings').onclick=()=>settings();q('flCharacters').onclick=()=>settings('character');q('flClose').onclick=close;
 q('flPlay').onclick=()=>{playing=true;window.frontierPlaying=true;el.hidden=true;play();close()};
 el.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>section(b.dataset.section));
 q('flJoin').onclick=()=>{const c=q('flCode').value.trim().toUpperCase();if(/^[A-Z0-9]{6}$/.test(c)){switchRoom('private-'+c);q('flNote').textContent='Joined private room';sync()}else q('flNote').textContent='Enter a six-character code.'};
 q('flLand').onclick=()=>{q('flPanel').hidden=true;el.hidden=true;window.frontierReturnFromLand=()=>{el.hidden=false;section('world');q('flPanel').hidden=false;window.frontierReturnFromLand=null};window.openLandPlans?.()};
 q('flSave').onclick=()=>{saveName(q('flName').value);if(room().startsWith('public-'))switchRoom(q('flServer').value);
 quality()?.setMode?.(q('flQuality').value);quality()?.setTargetFPS?.(q('flFPS').value);close();sync()};
 const menu=document.querySelector('#gameMenu .menu-head');
 if(menu){const b=document.createElement('button');b.className='gl-ingame-settings';b.textContent='⚙';b.title='Settings';b.onclick=()=>settings();menu.append(b)}
 document.addEventListener('keydown',e=>{if(!window.frontierPlaying&&!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)){e.stopImmediatePropagation()}},true);
 document.addEventListener('keyup',e=>{if(!window.frontierPlaying)e.stopImmediatePropagation()},true);
 sync();section('general');return {sync};
};
