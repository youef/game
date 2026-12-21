const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const glb = fs.readFileSync(path.join(root, 'assets/characters/Luffy_Rigged.glb'));
assert.equal(glb.toString('ascii', 0, 4), 'glTF');
assert.equal(glb.readUInt32LE(4), 2);
assert.equal(glb.readUInt32LE(8), glb.length);
const model = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
const names = new Set(model.skins[0].joints.map(i => model.nodes[i].name));
for (const name of ['Root', 'Body', 'Head', ...['L', 'R'].flatMap(side =>
  ['Arm', 'Forearm', 'Hand', 'Thigh', 'Shin', 'Foot'].map(part => part + '.' + side))]) {
  assert(names.has(name), 'Missing joint ' + name);
}
for (const node of model.nodes.filter(node => node.mesh !== undefined)) {
  assert.equal(node.skin, 0, 'Unskinned mesh');
  for (const primitive of model.meshes[node.mesh].primitives) {
    assert('JOINTS_0' in primitive.attributes && 'WEIGHTS_0' in primitive.attributes);
  }
}
const game = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(game.includes("id:'luffy'"));
assert(game.includes("loadGLBFile('./assets/characters/Luffy_Rigged.glb')"));
console.log('Luffy model, skin, joints and game integration verified.');
