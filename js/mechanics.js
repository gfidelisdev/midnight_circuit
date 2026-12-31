'use strict';

/* ======================= game state ======================= */
let state = 'menu', raceT = 0, lapStart = 0, countT = 0, goT = 0, shake = 0, camYaw = 0, bannerT = 0;
const player = { x: 0, z: 0, h: 0, vx: 0, vz: 0, steer: 0, idx: 0, lap: -1, nitro: .6, nitroOn: false, auto: false, car: null, speed: 0, vF: 0, vL: 0, thr: 0, brake: false, contact: 0, finished: false, finishT: 0, stuck: 0, lat: 0, frac: 0, y: 0, slope: 0, curb: 0, offRoadT: 0 };
const ais = [];
const lapTimes = [];
const finishOrder = [];
let paintIdx = 0;

function placeOnGrid() {
  const slots = [];
  for (let row = 0; row < 3; row++) for (const lat of [4.3, -4.3]) slots.push({ s: M - 5 - row * 3.4, lat });
  // slot 0..5: front rows first; player takes the last slot
  const p = slots[5];
  const f = frameAt(p.s);
  player.x = f.x + f.nx * p.lat; player.z = f.z + f.nz * p.lat; player.h = Math.atan2(f.tx, f.tz);
  player.vx = player.vz = 0; player.steer = 0; player.idx = sIdx(Math.round(p.s)); player.lap = -1; player.nitro = .6; player.nitroOn = false;
  player.auto = false; player.finished = false; player.contact = 0; player.stuck = 0;
  camYaw = player.h;
  ais.forEach((a, i) => {
    const sl = slots[i]; a.s = sl.s; a.lat = sl.lat; a.latT = sl.lat; a.lap = -1; a.v = 0; a.bump = 0; a.finished = false; a.laneT = 2 + Math.random() * 3;
    a.top = 50 + i * 0.9 + Math.random() * 3;
  });
  lapTimes.length = 0; finishOrder.length = 0; raceT = 0; lapStart = 0;
}
function updateAIVisual(a) {
  const f = frameAt(a.s);
  a.x = f.x + f.nx * a.lat; a.z = f.z + f.nz * a.lat;
  const dl = a.latRate || 0, vs = Math.max(a.v, .1);
  a.h = Math.atan2(f.tx * vs + f.nx * dl, f.tz * vs + f.nz * dl);
}
function aiProgress(a) { return a.lap * M + a.s; }
function playerProgress() { return player.lap * M + player.idx + player.frac; }

function updateAI(a, dt) {
  const racing = state === 'race' || state === 'finished';
  if (!racing) { a.v = 0; a.latRate = 0; return; }
  // corner speed with braking distance
  let lim = 999; const i0 = Math.floor(a.s);
  for (let k = 0; k < 26; k += 2) {
    const c = curv[sIdx(i0 + k)]; if (c < 1e-5) continue;
    lim = Math.min(lim, Math.sqrt(16.5 / c + 60 * k * segLen));
  }
  let target = Math.min(a.top, lim);
  const gap = (playerProgress() - aiProgress(a)) * segLen;   // >0: player is ahead
  if (!a.finished) { if (gap > 160) target *= 1.07; else if (gap < -160) target *= .92; }
  // traffic ahead
  const others = ais.concat([player]);
  for (const b of others) {
    if (b === a) continue;
    const bp = b === player ? playerProgress() : aiProgress(b), d = (bp - aiProgress(a)) * segLen;
    const bl = b === player ? player.lat || 0 : b.lat;
    if (d > 0 && d < 18 && Math.abs(bl - a.lat) < 2.8) target = Math.min(target, (b === player ? Math.max(player.speed, 10) : b.v) * .98);
  }
  if (a.finished) target = Math.min(target, 28);
  if (a.bump > 0) { a.bump -= dt; target *= .8; }
  if (a.v < target) a.v = Math.min(target, a.v + 22 * dt); else a.v = Math.max(target, a.v - 34 * dt);
  a.s += a.v * dt / segLen;
  if (a.s >= M) { a.s -= M; a.lap++; if (a.lap >= LAPS && !a.finished) { a.finished = true; finishOrder.push(a); } }
  a.laneT -= dt;
  if (a.laneT <= 0) { a.laneT = 2.5 + Math.random() * 4; a.latT = [-5.5, -2.8, 0, 2.8, 5.5][Math.floor(Math.random() * 5)]; }
  const rate = clamp((a.latT - a.lat) * 1.2, -3.5, 3.5);
  a.latRate = rate; a.lat += rate * dt;
  if (typeof isBridgeWall === 'function' && isBridgeWall(a.s)) a.lat = clamp(a.lat, -(HALF - 1.6), HALF - 1.6);
}

/* ---------- input ---------- */
const keys = {}, touch = { l: false, r: false, brk: false, nit: false, hand: false };
let isTouch = false;
addEventListener('keydown', e => {
  const ed = $('editorDialog');
  if (ed && ed.open) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (e.code === 'KeyR' && state === 'race') resetToTrack();
  if (e.code === 'KeyM') { muted = !muted; if (musicGain) musicGain.gain.value = muted ? 0 : .17; toast(muted ? 'Música desligada' : 'Música ligada'); }
  if (e.code === 'KeyB') toggleBloom();
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) togglePause();
  if ((e.code === 'Enter') && state === 'menu' && !$('start').disabled) startRace();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function readInput() {
  return {
    thr: !!(keys.KeyW || keys.ArrowUp || (isTouch && !touch.brk)),
    brk: !!(keys.KeyS || keys.ArrowDown || touch.brk),
    steer: ((keys.KeyA || keys.ArrowLeft || touch.l) ? 1 : 0) - ((keys.KeyD || keys.ArrowRight || touch.r) ? 1 : 0),
    hand: !!(keys.Space || touch.hand),
    nitro: !!(keys.ShiftLeft || keys.ShiftRight || touch.nit)
  };
}
function autopilot() {
  const i = nearest(player.x, player.z, player.idx), f = frameAt(i + 9);
  const want = Math.atan2(f.x - player.x, f.z - player.z), err = wrapAng(want - player.h);
  return { thr: player.speed < 30, brk: player.speed > 38, steer: clamp(err * 2.2, -1, 1), hand: false, nitro: false };
}
function resetToTrack() {
  const i = nearestFull(player.x, player.z), f = frameAt(i);
  player.x = f.x; player.z = f.z; player.h = Math.atan2(f.tx, f.tz); player.vx = player.vz = 0; player.idx = i; player.steer = 0; player.stuck = 0;
}

/* ---------- player physics ---------- */
function updatePlayer(dt) {
  const racing = state === 'race', inp = player.auto ? autopilot() : (racing ? readInput() : { thr: false, brk: false, steer: 0, hand: false, nitro: false });
  if (state === 'countdown') inp.brk = true;
  let fx = Math.sin(player.h), fz = Math.cos(player.h);
  let vF = player.vx * fx + player.vz * fz;
  const nitroOn = inp.nitro && player.nitro > .02 && vF > 5 && racing && !player.auto;
  player.nitroOn = nitroOn;
  if (nitroOn) player.nitro = Math.max(0, player.nitro - dt * .28);
  const maxV = 62 * (nitroOn ? 1.22 : 1);
  let acc = 0;
  if (inp.thr && state !== 'countdown') { acc = 40 * (1 - clamp(vF / maxV, 0, 1.05)); if (vF < 8) acc += 10; if (nitroOn) acc += 26; }
  else if (!inp.brk) acc -= Math.min(Math.abs(vF) / dt, 4) * Math.sign(vF);
  if (inp.brk && state !== 'countdown') { acc -= vF > 1 ? 60 : 14; if (vF > 0 && vF + acc * dt < 0) acc = -vF / dt; }
  acc -= Math.min(Math.abs(vF) / dt, 1.5 + .0004 * vF * vF) * Math.sign(vF);
  if (vF < -12 && acc < 0) acc = 0;
  acc -= player.slope * 7;
  if (state === 'countdown' || state === 'menu') { player.vx = player.vz = 0; acc = 0; vF = 0; }
  // world velocity along the OLD heading, then rotate heading, then split in the new frame
  player.vx += fx * acc * dt; player.vz += fz * acc * dt;
  const sp0 = Math.hypot(player.vx, player.vz);
  const dir = vF >= -0.5 ? 1 : -1;
  player.steer += (inp.steer - player.steer) * Math.min(1, dt * (inp.steer === 0 ? 10 : 7));
  let yaw = player.steer * 2.4 * clamp(sp0 / 7, 0, 1) / (1 + sp0 / 42);
  // tyre grip limits how fast the car can rotate at speed: go in too hot and it pushes wide
  const yawMax = (inp.hand ? 28 : 20) / Math.max(sp0, 9), excess = Math.max(0, Math.abs(yaw) - yawMax);
  yaw = clamp(yaw, -yawMax, yawMax);
  player.h += yaw * dir * dt;
  fx = Math.sin(player.h); fz = Math.cos(player.h);
  const lx = Math.cos(player.h), lz = -Math.sin(player.h);
  vF = player.vx * fx + player.vz * fz;
  let vL = player.vx * lx + player.vz * lz;
  let grip = 9 - 4.5 * Math.abs(player.steer) * clamp(sp0 / 45, 0, 1);
  if (inp.hand) { grip = 1.5; vF -= Math.sign(vF) * Math.min(Math.abs(vF), 9 * dt); }
  const keep = Math.exp(-grip * dt), removed = vL * (1 - keep);
  vL *= keep; vF += Math.abs(removed) * .05 * (vF >= 0 ? 1 : -1);
  vF *= 1 - Math.min(.6, Math.abs(yaw) * .22 + excess * .6) * dt;   // cornering scrubs speed
  if (vF > maxV) vF -= (vF - maxV) * Math.min(1, dt * 2);
  player.vx = fx * vF + lx * vL; player.vz = fz * vF + lz * vL;
  player.x += player.vx * dt; player.z += player.vz * dt;
  player.vF = vF; player.vL = vL; player.speed = Math.abs(vF); player.thr = inp.thr ? 1 : 0; player.brake = inp.brk && vF > 1;

  // drift charges nitro
  const slip = Math.abs(vL);
  if (slip > 4 && player.speed > 20 && racing) player.nitro = Math.min(1, player.nitro + dt * (.12 + slip * .012));
  else if (racing && !nitroOn) player.nitro = Math.min(1, player.nitro + dt * .015);

  // 3-Zone Progressive Off-Road Containment System (no visible guardrails blocking sightlines)
  const prevIdx = player.idx;
  let i = nearest(player.x, player.z, player.idx);
  const dx = player.x - px[i], dz = player.z - pz[i];
  player.lat = dx * nx[i] + dz * nz[i];
  player.frac = clamp((dx * tx[i] + dz * tz[i]) / segLen, -.5, .5);
  player.y = heightAt(i + player.frac); player.slope = slope[i];
  player.contact = Math.max(0, player.contact - dt);
  const absLat = Math.abs(player.lat), side = Math.sign(player.lat) || 1;
  const onBridge = typeof isBridgeWall === 'function' && isBridgeWall(i);
  const onCobble = typeof isCobbleZone === 'function' && isCobbleZone(i);
  const wallLat = onBridge ? bridgeWallLat(i) : OFFROAD_MAX;
  if (absLat <= LIMIT) {
    player.curb = onCobble && player.speed > 6 ? .22 * clamp(player.speed / 40, .25, 1) : 0;
    if (onCobble && player.speed > 8) shake = Math.max(shake, .032 * clamp(player.speed / 45, .25, 1));
    player.offRoadT = Math.max(0, player.offRoadT - dt * 2.5);
  } else if (absLat <= CURB_MAX && !onBridge) {
    // Zone 1: Flush Zebra / Rumble Strip (8.3m .. 10.2m) — tactile rumble & subtle vibration, full cornering freedom
    const zf = (absLat - LIMIT) / (CURB_MAX - LIMIT);
    player.curb = .3 + .55 * zf;
    player.offRoadT = Math.max(0, player.offRoadT - dt * 1.2);
    if (player.speed > 8) shake = Math.max(shake, .06 * player.curb * clamp(player.speed / 45, .2, 1));
    player.vx *= 1 - .14 * zf * dt; player.vz *= 1 - .14 * zf * dt;
  } else {
    // Zone 2: Off-Road Verge / Run-Off (10.2m .. 14.8m) — progressive drag, reduced traction, steering recovery pull
    const offDepth = clamp((absLat - CURB_MAX) / (wallLat - CURB_MAX), 0, 1);
    player.curb = .75 + .25 * offDepth;
    if (racing) player.offRoadT += dt * (.75 + offDepth * .85);
    const drag = (.85 + 2.15 * offDepth) * dt;
    player.vx *= Math.max(.5, 1 - drag);
    player.vz *= Math.max(.5, 1 - drag);
    // Progressive lateral restoring force & gentle heading alignment back toward the track
    const vN = (player.vx * nx[i] + player.vz * nz[i]) * side;
    if (vN > 0) {
      const damp = Math.min(1, (.45 + .55 * offDepth) * 8 * dt);
      player.vx -= nx[i] * side * vN * damp;
      player.vz -= nz[i] * side * vN * damp;
    }
    const pull = (3.6 + 9.5 * offDepth) * dt;
    player.vx -= nx[i] * side * pull;
    player.vz -= nz[i] * side * pull;
    const th = Math.atan2(tx[i], tz[i]);
    player.h += wrapAng(th - player.h) * Math.min(1, (.9 + 1.9 * offDepth) * dt) * (player.vF >= 0 ? 1 : 0);
    if (player.speed > 6) {
      shake = Math.max(shake, (.12 + .18 * offDepth) * clamp(player.speed / 40, .25, 1));
      const pCol = circ.night ? [.3, .85, 1] : (circ.desert || circ.paz) ? [.78, .58, .36] : [.38, .56, .28];
      if (Math.random() < .65) {
        emit(player.x + nx[i] * side * .8, player.y + .22, player.z + nz[i] * side * .8,
          (Math.random() - .5) * 4 - nx[i] * side * 1.5, 1.2 + Math.random() * 2.4, (Math.random() - .5) * 4,
          .45 + Math.random() * .25, .42, pCol[0], pCol[1], pCol[2], 1.6);
      }
    }
    if (racing && player.offRoadT > .35 && toastT <= 0) {
      toast(onBridge ? 'Atenção à mureta da ponte!' : 'Fora da pista — retorne ao traçado!');
    }
    // Zone 3: Outer Boundary (Bridge Protective Wall or Off-Road Elastic Limit)
    if (absLat >= wallLat) {
      const over = absLat - wallLat;
      player.x -= nx[i] * side * over;
      player.z -= nz[i] * side * over;
      player.lat = side * wallLat;
      if (vN > 0) {
        player.vx -= nx[i] * side * vN * (onBridge ? 1.35 : 1.0);
        player.vz -= nz[i] * side * vN * (onBridge ? 1.35 : 1.0);
        player.vx *= onBridge ? .96 : 1;
        player.vz *= onBridge ? .96 : 1;
      }
      if (vN > (onBridge ? 1 : 3) && player.contact <= 0) {
        shake = Math.min(1, shake + vN * (onBridge ? .05 : .03) + (onBridge ? .08 : 0));
        sfxHit(Math.min(1, vN * (onBridge ? .08 : .04) + (onBridge ? .2 : 0)));
        player.contact = .18;
      }
      if (onBridge) {
        player.h += wrapAng(th - player.h) * Math.min(1, 6 * dt);
        if (player.speed > 5 && Math.random() < .7) {
          emit(player.x + nx[i] * side * .8, player.y + .4, player.z + nz[i] * side * .8,
            (Math.random() - .5) * 5 - nx[i] * side * 2, 1.2 + Math.random() * 2.5, (Math.random() - .5) * 5,
            .35, .25, 1, .85, .3, 2.2);
        }
      }
    }
    if (racing && player.offRoadT > 2.3) {
      const f = frameAt(i), safeLat = side * (HALF - 2.6), keepV = Math.min(22, player.speed * .45);
      player.x = f.x + f.nx * safeLat;
      player.z = f.z + f.nz * safeLat;
      player.h = Math.atan2(f.tx, f.tz);
      player.vx = f.tx * keepV;
      player.vz = f.tz * keepV;
      player.lat = safeLat;
      player.offRoadT = 0;
      toast('Reposicionado na pista');
    }
  }
  // rivals
  for (const a of ais) {
    const ddx = player.x - a.x, ddz = player.z - a.z, d = Math.hypot(ddx, ddz);
    if (d < 2.7 && d > .001 && state !== 'menu') {
      const nxn = ddx / d, nzn = ddz / d, push = 2.7 - d;
      player.x += nxn * push * .6; player.z += nzn * push * .6;
      const rel = player.vx * -nxn + player.vz * -nzn;
      if (rel > 1) { player.vx += nxn * rel * 1.1; player.vz += nzn * rel * 1.1; player.vx *= .96; player.vz *= .96; shake = Math.min(1, shake + .25); sfxHit(.3); a.bump = .8; for (let k = 0; k < 4; k++) emit(player.x - nxn * 1.2, player.y + .6, player.z - nzn * 1.2, (Math.random() - .5) * 8, 2 + Math.random() * 3, (Math.random() - .5) * 8, .4, .16, 1, .8, .3, 0); }
    }
  }
  // lap tracking
  if (prevIdx > M * .75 && i < M * .25) {
    player.lap++;
    if (player.lap >= 1 && racing) { const t = raceT - lapStart; lapTimes.push(t); lapStart = raceT; $('best').textContent = fmt(Math.min(...lapTimes)); }
    if (player.lap === 0) lapStart = raceT;
    if (player.lap === LAPS - 1 && racing) banner('VOLTA FINAL');
    if (player.lap >= LAPS && !player.finished) finishRace();
  } else if (prevIdx < M * .25 && i > M * .75) player.lap--;
  player.idx = i;

  // stuck hint
  if (racing && player.speed < 3 && inp.thr) player.stuck += dt; else player.stuck = 0;
  if (player.stuck > 2.5) { toast('Preso? Aperte R para voltar à pista'); player.stuck = -6; }

  // visuals
  const car = player.car;
  car.group.position.set(player.x, player.y, player.z); car.group.rotation.y = player.h; car.group.rotation.x = -Math.atan(player.slope);
  const sf = clamp(player.speed / 55, 0, 1);
  car.body.rotation.z = player.steer * sf * .06 + clamp(vL * .004, -.08, .08);
  car.body.rotation.x = clamp(-acc * .0012, -.05, .05);
  car.front.forEach(p => { p.rotation.y = player.steer * .45; });
  car.wheels.forEach(w => { w.rotation.x += vF / .36 * dt; });
  brakeLights(car, player.brake);
  car.flames.forEach(f => { f.visible = nitroOn; if (nitroOn) f.scale.set(1, 1, .7 + Math.random() * .7); });
  car.glowMat.opacity = (.85 + Math.sin(performance.now() * .006) * .1) * glowK;
  // smoke & flames
  const rear = [-.95, .95];
  if ((slip > 3.5 || inp.hand) && player.speed > 10) {
    for (const s of rear) { const wx = player.x + lx * s - fx * 1.38, wz = player.z + lz * s - fz * 1.38; const c = PAINTS[paintIdx].glow; emit(wx, player.y + .25, wz, (Math.random() - .5) * 1.5, .6 + Math.random(), (Math.random() - .5) * 1.5, .9, .7, ((c >> 16) & 255) / 255 * .3 + .1, ((c >> 8) & 255) / 255 * .3 + .1, (c & 255) / 255 * .3 + .12, 3.2); }
  }
  if (nitroOn) {
    for (const s of [-.5, .5]) emit(player.x + lx * s - fx * 2.3, player.y + .5, player.z + lz * s - fz * 2.3, -fx * 12 + (Math.random() - .5) * 2, (Math.random() - .5), -fz * 12 + (Math.random() - .5) * 2, .3, .6, .2, .5, 1, .8);
  }
  return slip;
}

function finishRace() {
  player.finished = true; player.auto = true; state = 'finished';
  finishOrder.push(player);
  const rank = finishOrder.indexOf(player) + 1;
  $('rTitle').textContent = rank + 'º lugar';
  $('rTime').textContent = fmt(raceT);
  $('rBest').textContent = lapTimes.length ? fmt(Math.min(...lapTimes)) : '--';
  setTimeout(() => { $('result').hidden = false; }, 1400);
}

/* ======================= HUD ======================= */
const tach = $('tach'); for (let i = 0; i < 24; i++) tach.appendChild(document.createElement('i'));
const tachEls = [...tach.children];
// (fmt defined in constants.js)
let toastT = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); toastT = 2.4; }
function banner(txt) { const b = $('banner'); b.textContent = txt; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
let gearNow = 1;
function gearInfo(v) {
  while (gearNow < 6 && v > GB[gearNow - 1]) gearNow++;
  while (gearNow > 1 && v < GB[gearNow - 2] - 4) gearNow--;   // hysteresis: no flicker between gears
  const lo = gearNow > 1 ? GB[gearNow - 2] : 0, hi = gearNow < 6 ? GB[gearNow - 1] : 62;
  return { g: gearNow, rpm: clamp(lerp(.3, 1, (v - lo) / (hi - lo)), .2, 1) };
}
const map = $('map'), mctx = map.getContext('2d'); let mapBase = null, mb = null;
function buildMap() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < M; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); z0 = Math.min(z0, pz[i]); z1 = Math.max(z1, pz[i]); }
  const W = map.width, pad = 16, sc = (W - pad * 2) / Math.max(x1 - x0, z1 - z0);
  mb = { x0, z0, sc, ox: (W - (x1 - x0) * sc) / 2, oz: (W - (z1 - z0) * sc) / 2 };
  mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = W;
  const g = mapBase.getContext('2d'); g.lineJoin = 'round';
  g.beginPath(); for (let i = 0; i <= M; i++) { const k = i % M, p = mp(px[k], pz[k]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
  g.strokeStyle = 'rgba(25,240,255,.25)'; g.lineWidth = 9; g.stroke(); g.strokeStyle = '#19f0ff'; g.lineWidth = 2; g.stroke();
  const s = mp(px[0], pz[0]); g.fillStyle = '#fff'; g.fillRect(s[0] - 6, s[1] - 1.5, 12, 3);
}
function mp(x, z) { return [mb.ox + (x - mb.x0) * mb.sc, mb.oz + (z - mb.z0) * mb.sc]; }
function drawMap() {
  mctx.clearRect(0, 0, map.width, map.height); mctx.drawImage(mapBase, 0, 0);
  for (const a of ais) { const p = mp(a.x, a.z); mctx.fillStyle = '#' + (a.glow).toString(16).padStart(6, '0'); mctx.beginPath(); mctx.arc(p[0], p[1], 4, 0, 7); mctx.fill(); }
  const p = mp(player.x, player.z); mctx.fillStyle = '#fff'; mctx.shadowColor = '#fff'; mctx.shadowBlur = 8; mctx.beginPath(); mctx.arc(p[0], p[1], 6, 0, 7); mctx.fill(); mctx.shadowBlur = 0;
}
let hudT = 0, lastSpd = -1, lastPos = -1, lastRpm = -1;
function updateHUD(dt) {
  const kmh = Math.round(player.speed * 3.6);
  if (kmh !== lastSpd) { $('spd').textContent = kmh; lastSpd = kmh; }
  const gi = gearInfo(player.speed);
  $('gear').textContent = player.vF < -1 ? 'R' : gi.g;
  const lit = Math.round(gi.rpm * 24);
  if (lit !== lastRpm) { tachEls.forEach((e, i) => { e.className = i < lit ? 'on' + (i > 19 ? ' red' : i > 15 ? ' hot' : '') : ''; }); lastRpm = lit; }
  $('nfill').style.width = (player.nitro * 100).toFixed(0) + '%';
  $('nbar').classList.toggle('on', player.nitroOn);
  const pp = playerProgress(); let rank = 1; for (const a of ais) if (aiProgress(a) > pp + .5) rank++;
  const shown = player.finished ? finishOrder.indexOf(player) + 1 : rank;
  if (shown !== lastPos) { $('pos').textContent = shown; lastPos = shown; }
  $('lap').textContent = clamp(player.lap + 1, 1, LAPS) + '/' + LAPS;
  $('time').textContent = fmt(raceT);
  hudT += dt; if (hudT > .05) { hudT = 0; drawMap(); }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
}

/* ======================= camera ======================= */
let orbit = 0, fov = 66;
let camOv = null;
function updateCamera(dt, slip) { updateCameraBase(dt, slip); if (camOv) camOv(camera); }
function updateCameraBase(dt, slip) {
  if (state === 'menu') {
    orbit += dt * .22;
    const r = 8.5, c = player.car.group.position;
    camera.position.set(c.x + Math.sin(orbit + 2.2) * r, c.y + 2.1 + Math.sin(orbit * .7) * .5, c.z + Math.cos(orbit + 2.2) * r);
    camera.lookAt(c.x, c.y + 1, c.z);
    if (fov !== 56) { fov = 56; camera.fov = fov; camera.updateProjectionMatrix(); }
    return;
  }
  camYaw += wrapAng(player.h - camYaw) * (1 - Math.exp(-5 * dt));
  const sf = clamp(player.speed / 60, 0, 1.2), nb = player.nitroOn ? 1 : 0;
  const dist = 7 + sf * 1.6 + nb * 1.4, hgt = 2.5 - sf * .35;
  const sx = Math.sin(camYaw), sz = Math.cos(camYaw);
  const shk = shake * .35 + sf * sf * .05;
  camera.position.set(player.x - sx * dist + (Math.random() - .5) * shk, player.y + hgt + (Math.random() - .5) * shk, player.z - sz * dist + (Math.random() - .5) * shk);
  camera.lookAt(player.x + sx * 6, player.y + 1.3 + player.slope * 5, player.z + sz * 6);
  const tf = 64 + sf * 18 + nb * 14;
  fov += (tf - fov) * (1 - Math.exp(-4 * dt)); camera.fov = fov; camera.updateProjectionMatrix();
  shake = Math.max(0, shake - dt * 2.2);
}

/* ======================= race flow & touch ======================= */
function startRace() {
  initAudio();
  $('menu').hidden = true; $('result').hidden = true; $('pause').hidden = true; $('hud').hidden = false;
  placeOnGrid(); state = 'countdown'; countT = 3.99; lastPos = -1; lastSpd = -1;
  $('best').textContent = '--'; banner('3'); beep(520, .18); toast('ESC ou botão PAUSAR / SAIR: desistir e trocar de circuito');
}

function setupTouch() {
  isTouch = true; document.body.classList.add('touch');
  document.querySelectorAll('#touch button').forEach(b => {
    const k = b.dataset.k, set = v => e => { e.preventDefault(); touch[k] = v; b.classList.toggle('on', v); };
    b.addEventListener('pointerdown', set(true)); b.addEventListener('pointerup', set(false));
    b.addEventListener('pointercancel', set(false)); b.addEventListener('pointerleave', set(false));
  });
}
if (matchMedia('(pointer: coarse)').matches) setupTouch();
addEventListener('touchstart', () => { if (!isTouch) setupTouch(); }, { once: true, passive: true });

let prePause = 'race';
function togglePause() {
  if (state === 'paused') {
    state = prePause; $('pause').hidden = true; if (AC && AC.resume) AC.resume();
  } else if (state === 'race' || state === 'countdown') {
    prePause = state; state = 'paused'; $('pause').hidden = false; for (const k in keys) keys[k] = false;
    if (AC && AC.suspend) AC.suspend(); $('resume').focus();
  }
}

function toMenu() {
  state = 'menu'; $('hud').hidden = true; $('result').hidden = true; $('menu').hidden = false; placeOnGrid();
}

