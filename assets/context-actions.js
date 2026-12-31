// Keep contextual controls in one touch-friendly area beside the movement pad.
window.addContextAction=function(button){
 let dock=document.getElementById('contextActions');
 if(!dock){
  dock=document.createElement('div');dock.id='contextActions';dock.dir='rtl';
  document.body.append(dock);
 }
 dock.append(button);
 window.HudIcons?.decorateContext(button);
 return button;
};
