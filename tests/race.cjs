// Run with Node and three@0.128.0 installed, or pass the local three.min.js path.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const THREE = require(process.argv[2] ? path.resolve(process.argv[2]) : 'three');
const noop = () => {};
const element = {
  children: [], appendChild: noop, classList: { add: noop, remove: noop },
  getContext: () => ({ fillRect: noop, createRadialGradient: () => ({ addColorStop: noop }) })
};
const ctx = vm.createContext({
  console, THREE, window: { THREE }, camera: new THREE.PerspectiveCamera(),
  document: { createElement: () => element, getElementById: () => element },
  matchMedia: () => ({ matches: false }), addEventListener: noop,
  emit: noop, sfxHit: noop, assert: require('node:assert/strict')
});
for (const name of ['constants', 'tracks', 'mechanics']) {
  const file = path.join(__dirname, '..', 'js', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
}
vm.runInContext('(' + regression.toString() + ')()', ctx);

function regression() {
  state = 'race';
  for (const def of Object.values(CIRCUITS)) {
    circ = def;
    buildTrackData(circ);
    ais.length = 0;
    AI_STYLE.forEach(() => ais.push({}));
    placeOnGrid();
    // Leave the player parked on the grid. Rivals have to lap it three times.
    let time = 0, close = 0;
    while (finishOrder.length < ais.length && time < 600) {
      for (const a of ais) {
        updateAI(a, 1 / 90);
        updateAIVisual(a);
        if (Math.abs(trafficGap(a, player)) < 4 && Math.abs(a.lat - player.lat) < 2) close++;
        assert(Number.isFinite(a.x + a.z + a.v) && Math.abs(a.lat) < HALF - 1);
      }
      for (let i = 0; i < ais.length; i++) for (let j = i + 1; j < ais.length; j++) {
        const a = ais[i], b = ais[j];
        if (Math.abs(trafficGap(a, b)) < 4 && Math.abs(a.lat - b.lat) < 2) close++;
      }
      time += 1 / 90;
    }
    console.log(def.id, 'seconds', time.toFixed(1), 'overlap steps', close);
    assert.equal(new Set(finishOrder).size, AI_STYLE.length);
    assert.equal(close, 0);
  }

  // Synthetic flat straight isolates drivetrain and controls from bend geometry.
  ais.length = 0;
  circ = CIRCUITS.city;
  segLen = 5;
  for (let i = 0; i < M; i++) {
    px[i] = tx[i] = nz[i] = elev[i] = slope[i] = 0;
    tz[i] = nx[i] = 1; pz[i] = i * segLen;
  }
  function reset() {
    placeOnGrid();
    Object.assign(player, { x: 0, z: 80, idx: 16, lat: 0, frac: 0, lap: 0 });
    for (const k in keys) keys[k] = false;
    keys.KeyW = true;
  }
  // Approach a slower opponent across the lap boundary, then pass it.
  ais.push({});
  placeOnGrid();
  const rival = ais[0];
  Object.assign(rival, { s: M - 4, lat: 0, lap: 0, v: 36 });
  Object.assign(player, { idx: 3, frac: 0, lat: 0, lap: 1, vz: 21 });
  let closest = Infinity;
  for (let n = 0; n < 360; n++) {
    player.frac += player.vz / (90 * segLen);
    if (player.frac >= 1) { player.idx++; player.frac--; }
    updateAI(rival, 1 / 90);
    if (Math.abs(trafficGap(rival, player)) < 4) closest = Math.min(closest, Math.abs(rival.lat));
  }
  assert(closest >= 3 && Number.isFinite(closest));
  assert(aiProgress(rival) > playerProgress());
  ais.length = 0;
  const speeds = [];
  for (const fps of [20, 30, 60, 120]) {
    reset();
    const hz = fps * Math.ceil(90 / fps);
    let n = 0;
    while (player.speed < 100 / 3.6 && n < 6 * hz) { updatePlayer(1 / hz); n++; }
    assert(n / hz > 2 && n / hz < 4);
    console.log(fps, 'FPS, 0-100 km/h', (n / hz).toFixed(2));
    for (; n < 6 * hz; n++) updatePlayer(1 / hz);
    speeds.push(player.speed);
  }
  assert(Math.max(...speeds) - Math.min(...speeds) < .1);
  keys.ShiftLeft = true;
  const base = player.speed;
  for (let j = 0; j < 180; j++) updatePlayer(1 / 90);
  assert(player.speed > base + 15);
  for (let j = 0; j < 90; j++) updatePlayer(1 / 90);
  assert(!player.nitroOn && player.nitro > 0);
  keys.KeyS = true;
  for (let j = 0; j < 5 * 90; j++) updatePlayer(1 / 90);
  assert(player.vF < 0 && player.vF >= -12);
  reset();
  player.vz = 40;
  keys.Space = keys.KeyA = true;
  for (let j = 0; j < 45; j++) updatePlayer(1 / 90);
  assert(Math.abs(player.vL) > 4 && player.nitro > .6);
  keys.Space = keys.KeyA = false;
  for (let j = 0; j < 45; j++) updatePlayer(1 / 90);
  assert(Math.abs(player.vL) < 2);
  reset();
  player.vz = 45;
  ais.push({ x: 0, z: 84.5, h: 0, v: 44 });
  updatePlayer(1 / 90);
  assert(player.speed > 43 && ais[0].v > 44);
}
