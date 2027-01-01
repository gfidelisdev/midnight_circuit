// Same Three.js r128 argument as tests/race.cjs. Canvas pixels are checked separately in WebGL.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require(process.argv[2] ? path.resolve(process.argv[2]) : 'three');
const noop = () => {};
const gradient = () => ({ addColorStop: noop });
const canvas = new Proxy({ createLinearGradient: gradient, createRadialGradient: gradient }, {
  get: (target, key) => target[key] || noop
});
const ctx = vm.createContext({
  THREE, assert, atob, console, scene: new THREE.Scene(), window: { THREE }, player: {},
  document: { createElement: () => ({ getContext: () => canvas }), querySelectorAll: () => [] }
});
for (const name of ['constants', 'assets', 'vehicles']) {
  const file = path.join(__dirname, '..', 'js', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
}
vm.runInContext('(' + regression.toString() + ')()', ctx);

function regression() {
  const car = player.car = buildCar(PAINTS[0].paint, PAINTS[0].glow, true);
  for (let i = 0; i < CAR_MODELS.length; i++) {
    setPlayerModel(i);
    setPlayerStyle(i % PAINTS.length);
    assert.equal(car.wheels.length, 4);
    assert.equal(car.front.length, 2);
    const rest = car.wheelGroup.children.map(pivot => pivot.position.clone());
    car.wheels.forEach((spin, j) => {
      assert(spin.scale.x * rest[j].x > 0, 'rim should point out');
      assert.equal(spin.scale.y, rest[j].y);
    });
    car.group.traverse(m => {
      if (!m.geometry) return;
      for (const a of Object.values(m.geometry.attributes)) assert(a.array.every(Number.isFinite));
    });
    for (let n = 0; n < 18; n++) updateSuspension(car, 1 / 30, 36, -18, 16, .24, .5);
    assert(car.body.rotation.x > 0 && car.body.rotation.z > 0);
    assert(car.front.every(pivot => pivot.rotation.y === .24));
    assert(car.wheelGroup.children.every((p, j) => p.position.equals(rest[j])));
    for (let n = 0; n < 60; n++) updateSuspension(car, 1 / 30, 0, 0, 0, 0, 0);
    assert(Math.abs(car.body.rotation.x) + Math.abs(car.body.rotation.z) + Math.abs(car.body.position.y) < .0001);
    brakeLights(car, false);
    const red = car.tailMat.color.r;
    brakeLights(car, true);
    assert(car.tailMat.color.r > red);
    console.log(CAR_MODELS[i].name, 'OK');
  }
  assert.equal(scene.children.length, 1);
}
