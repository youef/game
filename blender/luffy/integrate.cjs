const fs = require('fs');

function integrateLuffy(source) {
  const replacements = [
    ['const CHARACTER_OPTIONS=[', "const CHARACTER_OPTIONS=[{id:'luffy',name:'لوفي',subtitle:'قبعة القش',file:'Luffy_Rigged.glb'},"],
    ['const CHARACTER_DATA={rayan:', 'const CHARACTER_DATA={luffy:true,rayan:'],
    ['request=loadGLB(data).catch', "request=(id==='luffy'?loadGLBFile('./assets/characters/Luffy_Rigged.glb'):loadGLB(data)).catch"]
  ];
  for (const [before, after] of replacements) {
    if (source.split(before).length !== 2) throw new Error('Unexpected game source: ' + before);
    source = source.replace(before, after);
  }
  return source;
}

module.exports = integrateLuffy;
if (require.main === module) {
  const path = require('path').resolve(__dirname, '../../index.html');
  fs.writeFileSync(path, integrateLuffy(fs.readFileSync(path, 'utf8')));
}
