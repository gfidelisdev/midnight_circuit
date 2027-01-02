// Run with three@0.128.0 installed or pass the path to three.min.js.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require(process.argv[2] ? path.resolve(process.argv[2]) : 'three');
const noop = () => {};
const ctx = vm.createContext({
  THREE, window: { THREE }, console, assert: require('node:assert/strict'),
  document: { createElement: () => ({ getContext: () => ({
    fillRect: noop, createRadialGradient: () => ({ addColorStop: noop })
  }) }) }
});
for (const name of ['constants', 'tracks', 'scenery']) {
  const file = path.join(__dirname, '..', 'js', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
}
vm.runInContext('(' + regression.toString() + ')()', ctx);
function regression() {
  const sample = () => {
    buildTrackData(circ);
    return [trackLen, px.slice(), pz.slice(), elev.slice(), slope.slice(), curv.slice(),
      Array.from(px, (_, i) => [isBridgeWall(i), isCobbleZone(i)])];
  };
  for (const def of Object.values(CIRCUITS)) {
    circ = def;
    const classic = sample(), scenes = sceneOptions(def);
    assert.equal(scenes.length, 2);
    assert.notEqual(scenes[0].title, scenes[1].title);
    assert.equal(sceneOptions({ id: 'custom', theme: def.id }), scenes);
    for (const [i, variant] of scenes.entries()) {
      circ = { ...def, variant, sceneIndex: i + 1 };
      assert.deepEqual(sample(), classic);
      const uniforms = sceneUniforms();
      assert.ok(Math.abs(uniforms.sunDir.value.length() - 1) < 1e-6);
      assert.ok(variant.haze > 0);
      assert.notEqual(variant.zenith, variant.horizon);
      assert.equal(uniforms.horizon.value.getHex(), variant.horizon);
    }
    console.log(def.name, 'OK', scenes.map(s => s.title).join(' / '));
  }
}
