/* Online multiplayer for Youef's desert world.
 * Public Realtime room; no account, no chat, random per-tab player ID.
 */
(function () {
  'use strict';
  if (window.__youefMultiplayerLoaded) return;
  window.__youefMultiplayerLoaded = true;

  var SUPABASE_URL = 'https://qyzmlwtvzzgooccqxglq.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_Mcev7qFw9oLWgKO7GBT8Kg_nHvaQ3ES';
  var ROOM = 'youef-game-global-v1';
  var MAX_REMOTE = 5;
  var id = (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : 'p-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  var shortId = id.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase();
  var nickname = 'لاعب-' + shortId.slice(0, 4);
  var color = '#' + (Math.abs(hash(id)) & 0xffffff).toString(16).padStart(6, '0');
  var channel = null, client = null, timer = 0, sceneRef = null, playerRef = null;
  var remotes = new Map(), rendererHooked = false, lastSend = 0, online = false;

  function hash(s) { var h = 2166136261; for (var i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619); return h|0; }
  function status(text, count) {
    var el = document.getElementById('youef-mp-status');
    if (!el) {
      el = document.createElement('div');
      el.id = 'youef-mp-status';
      el.dir = 'rtl';
      el.style.cssText = 'position:fixed;z-index:11;top:calc(9px + env(safe-area-inset-top,0px));left:10px;max-width:calc(100vw - 80px);padding:7px 10px;border:1px solid rgba(255,255,255,.2);border-radius:12px;background:rgba(13,24,29,.78);color:#fff;font:600 11px/1.5 system-ui,sans-serif;box-shadow:0 3px 14px rgba(0,0,0,.22);pointer-events:none;backdrop-filter:blur(8px);';
      document.body.appendChild(el);
    }
    el.textContent = text + ' · ID ' + shortId + (typeof count === 'number' ? ' · ' + (count + 1) + ' لاعب' : '');
    el.style.borderColor = online ? 'rgba(105,220,155,.45)' : 'rgba(255,255,255,.2)';
  }
  function makeAvatar(idValue, label, tint, scene) {
    var T = window.THREE, root = new T.Group();
    var baseColor = new T.Color(tint || '#6bb6ca');
    var cloth = new T.MeshStandardMaterial({ color: baseColor, roughness: 1 });
    var skin = new T.MeshStandardMaterial({ color: 0xc58f6b, roughness: 1 });
    var dark = new T.MeshStandardMaterial({ color: 0x282b2d, roughness: 1 });
    var body = new T.Mesh(new T.CylinderGeometry(.22,.29,.92,7), cloth);
    body.position.y = .88; root.add(body);
    var head = new T.Mesh(new T.SphereGeometry(.22,8,6), skin);
    head.position.y = 1.53; root.add(head);
    [-1,1].forEach(function (side) {
      var leg = new T.Mesh(new T.CylinderGeometry(.075,.065,.48,6), dark);
      leg.position.set(side*.105,.24,0); root.add(leg);
      var arm = new T.Mesh(new T.CylinderGeometry(.055,.05,.55,6), cloth);
      arm.position.set(side*.29,1.0,0); arm.rotation.z=side*.12; root.add(arm);
    });
    var c = document.createElement('canvas'); c.width=256; c.height=64;
    var ctx=c.getContext('2d'); ctx.fillStyle='rgba(8,15,20,.78)';
    ctx.beginPath(); ctx.moveTo(18,4); ctx.lineTo(238,4); ctx.quadraticCurveTo(252,4,252,18); ctx.lineTo(252,46); ctx.quadraticCurveTo(252,60,238,60); ctx.lineTo(18,60); ctx.quadraticCurveTo(4,60,4,46); ctx.lineTo(4,18); ctx.quadraticCurveTo(4,4,18,4); ctx.closePath(); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle='#fff';ctx.font='bold 25px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(label).slice(0,18),128,32);
    var tex=new T.CanvasTexture(c); tex.minFilter=T.LinearFilter;
    var tag=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    tag.position.y=2.08; tag.scale.set(2.5,.62,1); root.add(tag);
    root.userData.__youefNameTag=tag; root.userData.__youefCaption=String(label);
    root.userData.__youefRemoteId=idValue;
    root.traverse(function(o){if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
    scene.add(root);
    return root;
  }
  function makeRemoteCar(scene, tint, label) {
    var T=window.THREE, g=new T.Group();
    var paint=new T.MeshStandardMaterial({color:tint||0x477d9b,roughness:.65,metalness:.12});
    var glass=new T.MeshStandardMaterial({color:0x243d4c,roughness:.25});
    var tire=new T.MeshStandardMaterial({color:0x17191b,roughness:1});
    var chassis=new T.Mesh(new T.BoxGeometry(1.75,.48,3.35),paint);chassis.position.y=.58;g.add(chassis);
    var cabin=new T.Mesh(new T.BoxGeometry(1.38,.58,1.62),glass);cabin.position.set(0,1.04,-.12);g.add(cabin);
    var hood=new T.Mesh(new T.BoxGeometry(1.68,.18,.88),paint);hood.position.set(0,.82,1.12);g.add(hood);
    [-1,1].forEach(function(x){[-1,1].forEach(function(z){
      var w=new T.Mesh(new T.CylinderGeometry(.34,.34,.2,12),tire);w.rotation.z=Math.PI/2;w.position.set(x*.88,.34,z*1.05);g.add(w);
    })});
    var c=document.createElement('canvas');c.width=320;c.height=64;
    var ctx=c.getContext('2d');ctx.fillStyle='rgba(8,15,20,.82)';ctx.fillRect(2,2,316,60);
    ctx.fillStyle='#fff';ctx.font='bold 25px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(label||'لاعب').slice(0,22),160,32);
    var tex=new T.CanvasTexture(c),tag=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
    tag.position.y=1.95;tag.scale.set(3.2,.64,1);g.add(tag);
    g.userData.__youefNameTag=tag;g.userData.__youefCaption=String(label||'لاعب');
    scene.add(g);return g;
  }
  function setRemoteCaption(root, label) {
    if(!root || root.userData.__youefCaption===label)return;
    var tag=root.userData.__youefNameTag, map=tag&&tag.material&&tag.material.map, canvas=map&&map.image;
    if(!canvas)return;
    var ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='rgba(8,15,20,.82)';ctx.fillRect(2,2,canvas.width-4,canvas.height-4);
    ctx.fillStyle='#fff';ctx.font='bold 25px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(String(label).slice(0,canvas.width>300?22:18),canvas.width/2,canvas.height/2);
    map.needsUpdate=true;root.userData.__youefCaption=label;
  }
  function removeRemote(remoteId) {
    var item=remotes.get(remoteId); if(!item)return;
    if(item.group.parent)item.group.parent.remove(item.group);
    if(item.car && item.car.parent)item.car.parent.remove(item.car);
    item.group.traverse(function(o){if(o.material){if(Array.isArray(o.material))o.material.forEach(function(m){m.dispose()});else o.material.dispose()}if(o.geometry)o.geometry.dispose()});
    remotes.delete(remoteId);
  }
  function acceptMove(p) {
    if(!sceneRef || !p || typeof p.id!=='string' || p.id===id || p.id.length>80) return;
    var nums=[p.x,p.y,p.z,p.yaw];
    if(!nums.every(Number.isFinite) || Math.abs(p.x)>700 || Math.abs(p.z)>700 || p.y < -30 || p.y > 150) return;
    var caption=(typeof p.name==='string'?p.name:'لاعب')+(typeof p.character==='string'?' · '+p.character:'');
    var item=remotes.get(p.id);
    if(!item) {
      if(remotes.size>=MAX_REMOTE)return;
      var tint=typeof p.color==='string'&&/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#6bb6ca';
      item={group:makeAvatar(p.id,caption,tint,sceneRef),car:null,target:{x:p.x,y:p.y,z:p.z,yaw:p.yaw,driving:!!p.driving}};
      remotes.set(p.id,item);
    }
    item.target={x:p.x,y:p.y,z:p.z,yaw:p.yaw,driving:!!p.driving};
    setRemoteCaption(item.group,caption);
    if(item.target.driving && !item.car) {
      item.car=makeRemoteCar(sceneRef,typeof p.color==='string'?p.color:'#477d9b',caption);
      item.car.position.set(p.x,p.y,p.z);item.car.rotation.y=p.yaw;
    }
    if(item.car)setRemoteCaption(item.car,caption);
    if(!item.target.driving && item.car){if(item.car.parent)item.car.parent.remove(item.car);item.car=null;}
  }
  function findPlayer(scene) {
    if(playerRef && playerRef.parent===scene)return playerRef;
    var found=null;
    for(var i=0;i<scene.children.length&&!found;i++) {
      var child=scene.children[i], hasRig=false;
      child.traverse(function(o){if(o.isSkinnedMesh)hasRig=true});
      if(hasRig)found=child;
    }
    playerRef=found; return found;
  }
  function tickRemotes() {
    if(!sceneRef)return;
    remotes.forEach(function(item) {
      var p=item.target,g=item.group;
      g.position.x+=(p.x-g.position.x)*.28;
      g.position.y+=(p.y-g.position.y)*.28;
      g.position.z+=(p.z-g.position.z)*.28;
      var d=Math.atan2(Math.sin(p.yaw-g.rotation.y),Math.cos(p.yaw-g.rotation.y));
      g.rotation.y+=d*.28;
      g.visible=!p.driving;
      if(item.car){
        item.car.position.x+=(p.x-item.car.position.x)*.28;
        item.car.position.y+=(p.y-item.car.position.y)*.28;
        item.car.position.z+=(p.z-item.car.position.z)*.28;
        var cd=Math.atan2(Math.sin(p.yaw-item.car.rotation.y),Math.cos(p.yaw-item.car.rotation.y));
        item.car.rotation.y+=cd*.28;
      }
    });
  }
  function sendPosition(now) {
    if(!online || !channel || !playerRef || now-lastSend<250)return;
    lastSend=now;
    var game=window.__youefGameState, vehicle=game&&game.car;
    var p=vehicle&&vehicle.g&&vehicle.g.position?vehicle.g.position:playerRef.position;
    var yaw=vehicle&&Number.isFinite(vehicle.th)?vehicle.th:playerRef.rotation.y;
    if(!p || ![p.x,p.y,p.z,yaw].every(Number.isFinite))return;
    var selected=document.querySelector('.character-selected .menu-card-label');
    var character=selected?selected.textContent.slice(0,24):'شخصية';
    try {
      var sent=channel.send({type:'broadcast',event:'move',payload:{
        id:id,name:nickname,color:color,character:character,driving:!!(vehicle&&vehicle.g),x:p.x,y:p.y,z:p.z,yaw:yaw
      }});
      if(sent && typeof sent.catch==='function')sent.catch(function(){});
    } catch(e) {}
  }
  function installRendererHook() {
    var T=window.THREE;
    if(!T || !T.WebGLRenderer || rendererHooked)return false;
    var proto=T.WebGLRenderer.prototype, original=proto.render;
    if(typeof original!=='function')return false;
    proto.render=function(scene,camera) {
      if(scene && scene.isScene) {
        if(sceneRef!==scene)sceneRef=scene;
        try {
          findPlayer(scene);
          tickRemotes();
          sendPosition(performance.now());
        } catch(e) { /* multiplayer must never interrupt the main game renderer */ }
      }
      return original.apply(this,arguments);
    };
    rendererHooked=true; return true;
  }
  function connect() {
    if(!window.supabase || !window.supabase.createClient) { status('تعذر تحميل الاتصال'); return; }
    try {
      client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
      channel=client.channel(ROOM,{config:{presence:{key:id}}});
      channel.on('broadcast',{event:'move'},function(message){acceptMove(message && message.payload)});
      channel.on('presence',{event:'leave'},function(message){
        var left=message && message.leftPresences || [];
        left.forEach(function(p){if(p && p.id)removeRemote(p.id)});
      });
      channel.on('presence',{event:'sync'},function(){
        var state=channel.presenceState(), active=new Set();
        Object.keys(state).forEach(function(key){
          (state[key]||[]).forEach(function(p){if(p && p.id && p.id!==id)active.add(p.id)});
        });
        remotes.forEach(function(_,key){if(!active.has(key))removeRemote(key)});
      });
      channel.subscribe(async function(state) {
        if(state==='SUBSCRIBED') {
          online=true; status('متصل باللعب الجماعي',remotes.size);
          try { await channel.track({id:id,name:nickname,color:color}); } catch(e) {}
          if(!timer)timer=setInterval(function(){status(online?'متصل باللعب الجماعي':'جارٍ الاتصال',remotes.size)},2500);
        } else if(state==='CHANNEL_ERROR'||state==='TIMED_OUT'||state==='CLOSED') {
          online=false;status('الاتصال غير متاح');
        }
      });
    } catch(e) { online=false;status('تعذر بدء اللعب الجماعي'); }
  }
  function loadClient() {
    var s=document.createElement('script');
    s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
    s.onload=connect;s.onerror=function(){status('تعذر تحميل خدمة اللعب الجماعي')};
    document.head.appendChild(s);
  }
  status('جارٍ الاتصال باللعب الجماعي');
  var tries=0,hook=setInterval(function(){tries++;if(installRendererHook()||tries>80)clearInterval(hook)},250);
  loadClient();
  window.addEventListener('pagehide',function(){
    if(timer)clearInterval(timer);
    if(channel && client)client.removeChannel(channel);
  });
})();