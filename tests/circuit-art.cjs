'use strict';

// Validate the exact files served by Pages, including the assumptions made
// by the single-mesh instancing path in js/circuit-art.js.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2] || path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file));
const maps = ['asphalt', 'red_brick', 'sandstone_blocks_05', 'cobblestone_pavement',
  'aerial_grass_rock', 'rocky_terrain_02', 'sand_01'];
const models = ['paris', 'downtown', 'casa_terraco', 'loja_esquina', 'casa_madeira_sul', 'oficina', 'hotel'];
for (const html of ['index.html', 'editor.html']) {
  assert.match(read(html).toString(), /src="js\/circuit-art\.js"/);
}
assert.ok(read('js/circuit-art.js').length);
let bytes = 0;
for (const name of maps) {
  const data = read('assets/circuit/' + name + '.webp');
  assert.equal(data.toString('ascii', 8, 12), 'WEBP', name);
  assert.equal(data.readUInt32LE(4) + 8, data.length, name);
  bytes += data.length;
}
for (const name of models) {
  const data = read('assets/circuit/' + name + '.glb');
  assert.equal(data.toString('ascii', 0, 4), 'glTF', name);
  assert.equal(data.readUInt32LE(4), 2, name);
  assert.equal(data.readUInt32LE(8), data.length, name);
  const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
  const nodes = gltf.scenes[gltf.scene].nodes;
  assert.equal(nodes.length, 1, name);
  const primitives = gltf.meshes[gltf.nodes[nodes[0]].mesh].primitives;
  assert.equal(primitives.length, 1, name);
  assert.ok([...gltf.buffers, ...(gltf.images || [])].every(item => !item.uri), name);
  assert.ok(gltf.accessors[primitives[0].indices].count > 0, name);
  bytes += data.length;
}
console.log(maps.length, 'WebP,', models.length, 'GLB,', bytes, 'bytes');
