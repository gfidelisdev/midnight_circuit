// Run against the working tree or the exact Pages staging directory.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.argv[2] || path.resolve(__dirname, '..');
for (const name of ['idle', 'low', 'load', 'exhaust', 'intake']) {
  const data = fs.readFileSync(path.join(root, 'assets/audio/powertrain', name + '.wav'));
  assert.equal(data.toString('ascii', 8, 12), 'WAVE');
  assert.equal(data.readUInt32LE(4), data.length - 8);
  assert.equal(data.readUInt16LE(20), 1); // PCM
  assert.equal(data.readUInt16LE(22), 1); // mono
  assert.equal(data.readUInt16LE(34), 16);
  assert.ok(data.length > 2 * data.readUInt32LE(24));
  assert.ok(Math.abs(data.readInt16LE(44) - data.readInt16LE(data.length - 2)) < 3000, name);
}
const noop = () => {};
const el = { addEventListener: noop, appendChild: noop, nextElementSibling: {}, children: [], getContext: () => ({ fillRect: noop, createRadialGradient: () => ({ addColorStop: noop }) }) };
const ctx = vm.createContext({
  assert, console, THREE: { CanvasTexture: class {} }, window: { THREE: {} }, addEventListener: noop, matchMedia: () => ({ matches: false }),
  document: { getElementById: () => el, createElement: () => el }
});
for (const name of ['constants', 'audio', 'mechanics']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8'), ctx);
}
vm.runInContext('(' + checks.toString() + ')()', ctx);
function checks() {
  setupMix();
  updateMix('music', 39);
  updateMix('music', 0);
  assert.equal(previousMusic, 39);
  assert.equal(muted, true);
  assert.equal(engineProfiles.length, CAR_MODELS.length);
  assert.equal(gearInfo(0).g, 1);
  GB.forEach((v, i) => {
    const before = gearInfo(v), after = gearInfo(v + .01);
    assert.equal(before.g, i + 1);
    assert.equal(after.g, i + 2);
    assert.ok(after.rpm > .5 && after.rpm < before.rpm);
    assert.equal(gearInfo(v - 1).g, after.g);
  });
  const param = () => ({ setTargetAtTime(v) { assert.ok(Number.isFinite(v)); this.value = v; } });
  const voice = { rate: param(), level: param(), hz: param(), pan: param() };
  rivalVoices.push(voice);
  const a = { x: -3, z: -4, v: 30, h: 0, car: { modelIdx: 0, group: { position: { y: 0 } } } };
  ais.push(a);
  updateRivalAudio(0, true);
  const approaching = voice.rate.value;
  assert.ok(voice.pan.value > 0 && voice.level.value > 0);
  a.x = 3; a.z = 4;
  updateRivalAudio(.1, true);
  assert.ok(voice.pan.value < 0 && voice.rate.value < approaching);
  a.z = 80;
  updateRivalAudio(.2, true);
  assert.equal(voice.level.value, 0);
  console.log('Audio OK: five loops, six profiles, shifts, mute, stereo and Doppler');
}
