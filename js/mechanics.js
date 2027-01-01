'use strict';

/* ======================= game state ======================= */
let state = 'menu', raceT = 0, lapStart = 0, countT = 0, goT = 0, shake = 0, camYaw = 0, bannerT = 0;
const player = { x: 0, z: 0, h: 0, vx: 0, vz: 0, steer: 0, idx: 0, lap: -1, nitro: .6, nitroOn: false, auto: false, car: null, speed: 0, vF: 0, vL: 0, thr: 0, brake: false, contact: 0, finished: false, finishT: 0, stuck: 0, lat: 0, frac: 0, y: 0, slope: 0, curb: 0, offRoadT: 0 };
const ais = [];
const lapTimes = [];
const finishOrder = [];
let paintIdx = 0;

function placeOnGrid() {
  planCircuit();
  const slots = [];
  for (let row = 0; row < 3; row++) for (const lat of [4.3, -4.3]) slots.push({ s: M - 5 - row * 3.4, lat });
  // slot 0..5: front rows first; player takes the last slot
  const p = slots[5];
  const f = frameAt(p.s);
  player.x = f.x + f.nx * p.lat; player.z = f.z + f.nz * p.lat; player.h = Math.atan2(f.tx, f.tz);
  player.vx = player.vz = 0; player.steer = 0; player.idx = sIdx(Math.round(p.s)); player.lap = -1; player.nitro = .6; player.nitroOn = false;
  player.auto = false; player.finished = false; player.contact = 0; player.stuck = 0;
  player.lat = p.lat; player.frac = p.s - Math.round(p.s);
  player.y = heightAt(p.s); player.slope = slopeAt(p.s);
  player.speed = player.vF = player.vL = player.curb = player.offRoadT = player.yawRate = 0;
  player.nitroLock = false; player.hand = false;
  camYaw = player.h; boostCam = shake = 0; gearNow = 1;
  ais.forEach((a, i) => {
    const sl = slots[i]; a.s = sl.s; a.lat = sl.lat; a.latT = sl.lat; a.lap = -1; a.v = 0; a.bump = 0; a.finished = false; a.passT = a.latRate = a.prevV = 0;
    a.top = AI_STYLE[i].top; a.skill = AI_STYLE[i].skill;
    updateAIVisual(a);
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

// Average heading change over ~20 m to avoid reacting to individual spline knots.
// A positive turn points towards the track's positive normal.
const raceLine = new Float32Array(M), cornerSpeed = new Float32Array(M);
function planCircuit() {
  const span = Math.max(1, Math.round(10 / segLen));
  for (let i = 0; i < M; i++) {
    const l = sIdx(i - span), r = sIdx(i + span);
    const turn = Math.asin(clamp(nx[l] * tx[r] + nz[l] * tz[r], -1, 1)) / (2 * span * segLen);
    raceLine[i] = clamp(turn * 200, -4.6, 4.6);
    cornerSpeed[i] = Math.sqrt((isCobbleZone(i) ? 15 : 17) / Math.max(.003, Math.abs(turn)));
  }
  // Back-propagate braking distances, including turns just after the finish.
  for (let k = 2 * M - 1; k >= 0; k--) {
    const i = k % M;
    cornerSpeed[i] = Math.min(cornerSpeed[i], Math.sqrt(cornerSpeed[(i + 1) % M] ** 2 + 2 * 15 * segLen));
  }
}

const CRUISE_MAX = 66;
function driveForce(v, top) {
  // Arcade acceleration with less torque available near maximum speed.
  return 11.8 - 9.3 * clamp(v / top, 0, 1) ** 1.65;
}
function resistance(v) { return .65 + .00043 * v * v; }

// Physical proximity wraps at the start line, even for lapped traffic.
function trafficGap(a, b) {
  const ds = (b === player ? b.idx + b.frac : b.s) - a.s;
  return (ds > M / 2 ? ds - M : ds < -M / 2 ? ds + M : ds) * segLen;
}
function roadSpeed(b) {
  return b === player ? b.vx * tx[b.idx] + b.vz * tz[b.idx] : b.v;
}

// Check the corridor swept by a lane change, including faster cars behind.
function clearPath(a, dest) {
  const left = Math.min(a.lat, dest) - 3, right = Math.max(a.lat, dest) + 3;
  for (let j = 0; j <= ais.length; j++) {
    const b = ais[j] || player;
    if (a === b || b.lat <= left || b.lat >= right) continue;
    if ((dest - a.lat) * (a.lat - b.lat) > 0) continue;
    const gap = trafficGap(a, b);
    const closing = a.v - roadSpeed(b);
    // Do not merge into a slower lane inside the stopping distance.
    if (gap > 0 && closing > 0 && gap < 8 + closing * closing / 36) return false;
    const future = gap - closing * .65;
    if (Math.min(gap, future) < 6 && Math.max(gap, future) > -6) return false;
  }
  return true;
}

function updateAI(a, dt) {
  if (state !== 'race' && state !== 'finished') { a.v = a.latRate = 0; return; }
  const i = Math.floor(a.s), next = sIdx(i + 1), t = a.s - i;
  const gap = (playerProgress() - aiProgress(a)) * segLen;
  const pace = a.top + clamp(gap / 100, -2.5, 2.5);
  const limit = lerp(cornerSpeed[i], cornerSpeed[next], t) * a.skill;
  let target = Math.min(a.finished ? 28 : pace, limit);
  const preview = sIdx(i + Math.round((22 + a.v * .85) / segLen));
  const apex = sIdx(i + Math.round(a.v * .25 / segLen));
  // Set up wide on entry, clip the apex and unwind on exit.
  const line = clamp(raceLine[apex] * 1.25 - raceLine[preview] * .8, -5, 5);
  let lead = null, distance = 120;
  for (let j = 0; j <= ais.length; j++) {
    const b = ais[j] || player;
    if (a === b || Math.abs(b.lat - a.lat) >= 3) continue;
    const d = trafficGap(a, b);
    if (d > 0 && d < distance) { distance = d; lead = b; }
  }
  a.passT = Math.max(0, a.passT - dt);
  if (lead && roadSpeed(lead) < 5 && Math.abs(a.latT - lead.lat) < 3) a.passT = 0;
  if (!a.passT) {
    a.latT = line;
    if (lead && distance < 16 + a.v * .95 && target > roadSpeed(lead) + .6) {
      const preferred = line > lead.lat ? 1 : -1;
      for (let n = 0; n < 2; n++) {
        const side = n ? -preferred : preferred;
        const dest = lead.lat + side * 4.1;
        if (Math.abs(dest) <= 6.6 && clearPath(a, dest)) {
          a.latT = dest;
          a.passT = 1.65;
          break;
        }
      }
    }
  }
  if (lead) {
    // Match the leader if blocked. Leave room to brake behind a stopped car.
    const v = Math.max(0, roadSpeed(lead));
    const margin = v < 5 ? 13 : 7;
    const safe = Math.sqrt(v * v + 2 * 16 * Math.max(0, distance - margin));
    // Keep room to steer around stationary traffic instead of stopping nose to tail.
    const creep = a.passT && distance > 5 ? Math.min(4, distance - 5) : 0;
    target = Math.min(target, Math.max(safe, creep));
  }
  if (a.bump > 0) { a.bump -= dt; target *= .8; }
  const accel = driveForce(a.v, a.top) * a.skill - resistance(a.v) - slope[i] * 8;
  a.v = Math.max(0, a.v + clamp(target - a.v, -(lead ? 24 : 19) * dt, Math.max(.5, accel) * dt));
  const desired = clamp((a.latT - a.lat) * 2.4, -5.5, 5.5) * clamp(a.v / 8, 0, 1);
  a.latRate += (desired - a.latRate) * (1 - Math.exp(-8 * dt));
  const dest = a.lat + a.latRate * dt;
  if (clearPath(a, dest)) a.lat = clamp(dest, -6.6, 6.6);
  else a.latRate = 0;
  a.s += a.v * dt / segLen;
  if (a.s >= M) { a.s -= M; a.lap++; if (a.lap >= LAPS && !a.finished) { a.finished = true; finishOrder.push(a); } }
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
  player.lat = player.frac = player.yawRate = player.offRoadT = player.speed = player.vF = player.vL = 0;
  player.slope = slope[i]; camYaw = Math.atan2(f.tx, f.tz);
  player.x = f.x; player.z = f.z; player.h = Math.atan2(f.tx, f.tz); player.vx = player.vz = 0; player.idx = i; player.steer = 0; player.stuck = 0;
}

/* ---------- player physics ---------- */
function updatePlayer(dt, emitDust = true) {
  const racing = state === 'race', inp = player.auto ? autopilot() : (racing ? readInput() : { thr: false, brk: false, steer: 0, hand: false, nitro: false });
  if (state === 'countdown') inp.brk = true;
  let fx = Math.sin(player.h), fz = Math.cos(player.h);
  let vF = player.vx * fx + player.vz * fz;
  const moving = state !== 'countdown' && state !== 'menu';
  const nitroOn = inp.nitro && inp.thr && !inp.brk && !inp.hand && player.nitro > 0 &&
    !player.nitroLock && vF > 5 && racing && !player.auto;
  player.nitroOn = nitroOn;
  if (nitroOn) {
    player.nitro = Math.max(0, player.nitro - dt * .28);
    if (!player.nitro) player.nitroLock = true;
  } else if (!inp.nitro || player.nitro >= .15) player.nitroLock = false;

  const speed = Math.hypot(player.vx, player.vz);
  const dirt = !isBridgeWall(player.idx) && Math.abs(player.lat) > CURB_MAX;
  const surface = dirt ? .63 : isCobbleZone(player.idx) ? .89 : 1;
  const braking = inp.brk && vF > 0;
  const throttle = inp.thr && !inp.brk && !inp.hand;
  const steerRate = inp.steer === 0 || player.steer * inp.steer < 0 ? 12 : 8;
  player.steer += (inp.steer - player.steer) * (1 - Math.exp(-dt * steerRate));
  const load = Math.abs(player.steer) * clamp(speed / 38, 0, 1);
  // Share tyre capacity between braking/acceleration and turning.
  let acc = -player.slope * 8;
  if (braking) acc -= 23 * surface * (1 - .25 * load);
  else if (inp.brk) acc -= 7 * surface;
  else if (throttle) acc += (driveForce(vF, CRUISE_MAX) + (nitroOn ? 13 : 0)) * surface * (1 - .22 * load);
  const drag = resistance(vF) + (inp.hand ? 8 : !throttle && !inp.brk ? 1.7 : 0);
  let forward = vF + acc * dt;
  forward -= Math.sign(forward) * Math.min(Math.abs(forward), drag * dt);
  if (braking) forward = Math.max(0, forward);
  if (!moving) { player.vx = player.vz = forward = acc = vF = 0; }
  forward = clamp(forward, -12, 82);
  if (!nitroOn && forward > CRUISE_MAX) forward -= (forward - CRUISE_MAX) * (1 - Math.exp(-1.35 * dt));
  acc = (forward - vF) / dt;
  player.vx += fx * (forward - vF); player.vz += fz * (forward - vF);
  const yawMax = (inp.hand ? 30 : braking ? 17 : 22) * surface / Math.max(speed, 10);
  const yaw = Math.min(2.25 / (1 + speed / 40), yawMax) * player.steer * clamp(forward / 6, -1, 1);
  player.yawRate += (yaw - player.yawRate) * (1 - Math.exp(-dt * (inp.hand ? 8 : 14)));
  player.h += player.yawRate * dt;
  fx = Math.sin(player.h); fz = Math.cos(player.h);
  const lx = fz, lz = -fx;
  vF = player.vx * fx + player.vz * fz;
  let vL = player.vx * lx + player.vz * lz;
  const grip = surface * (inp.hand ? 1.8 : 11 - 4 * load);
  vL *= Math.exp(-grip * dt);
  vF *= Math.exp(-Math.abs(player.yawRate) * (.045 + .006 * Math.abs(vL)) * dt);
  player.vx = fx * vF + lx * vL; player.vz = fz * vF + lz * vL;
  player.x += player.vx * dt; player.z += player.vz * dt;
  player.vF = vF; player.vL = vL; player.speed = Math.abs(vF); player.hand = inp.hand; player.thr = throttle ? 1 : 0; player.brake = inp.brk && vF > 1;

  // drift charges nitro
  const slip = Math.abs(vL);
  if (slip > 4 && player.speed > 20 && racing && !nitroOn && !dirt) player.nitro = Math.min(1, player.nitro + dt * (.12 + slip * .012));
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
    const offDepth = onBridge ? 0 : clamp((absLat - CURB_MAX) / (wallLat - CURB_MAX), 0, 1);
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
      if (emitDust && Math.random() < .65) {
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
        if (emitDust && player.speed > 5 && Math.random() < .7) {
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
    const dx = player.x - a.x, dz = player.z - a.z;
    if (dx * dx + dz * dz > 25 || state === 'menu') continue;
    // An elongated contact patch catches the bumpers without widening the doors.
    const ax = Math.sin(a.h), az = Math.cos(a.h);
    const along = dx * ax + dz * az, across = dx * az - dz * ax;
    const length = 4.4, width = 2.25;
    const distance = Math.hypot(along / length, across / width);
    if (distance < 1 && distance > .001) {
      const u = along / (length * length), v = across / (width * width);
      const norm = Math.hypot(u, v);
      const nxn = (ax * u + az * v) / norm, nzn = (az * u - ax * v) / norm;
      const push = (1 - distance) * distance / norm;
      player.x += nxn * push * .6; player.z += nzn * push * .6;
      // Resolve only closing velocity. A tap at racing speed should not stop both cars.
      const rel = (a.v * ax - player.vx) * nxn + (a.v * az - player.vz) * nzn;
      if (rel > 0) {
        const impulse = rel * .58;
        player.vx += nxn * impulse; player.vz += nzn * impulse;
        a.v = clamp(a.v - impulse * (ax * nxn + az * nzn), 0, 82);
      }
      if (rel > 2 && player.contact <= 0) {
        const impact = Math.min(1, rel / 22);
        shake = Math.min(1, shake + impact * .7); sfxHit(impact);
        player.contact = .18; a.bump = impact * .5;
        for (let k = 0; k < 4; k++) emit(player.x - nxn * 1.2, player.y + .6, player.z - nzn * 1.2, (Math.random() - .5) * 8, 2 + Math.random() * 3, (Math.random() - .5) * 8, .4, .16, 1, .8, .3, 0);
      }
    }
  }
  // Include tyre drag and impacts in speedometer, audio and chase camera.
  fx = Math.sin(player.h); fz = Math.cos(player.h);
  player.vF = player.vx * fx + player.vz * fz;
  player.vL = player.vx * fz - player.vz * fx;
  player.speed = Math.hypot(player.vx, player.vz);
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

  player.acc = acc;
}

function updatePlayerVisual(dt) {
  const { car, acc, vF, vL, nitroOn } = player;
  const fx = Math.sin(player.h), fz = Math.cos(player.h), lx = fz, lz = -fx;
  const slip = Math.abs(vL);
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
  if ((slip > 3.5 || player.hand) && player.speed > 10) {
    for (const s of rear) { const wx = player.x + lx * s - fx * 1.38, wz = player.z + lz * s - fz * 1.38; const c = PAINTS[paintIdx].glow; emit(wx, player.y + .25, wz, (Math.random() - .5) * 1.5, .6 + Math.random(), (Math.random() - .5) * 1.5, .9, .7, ((c >> 16) & 255) / 255 * .3 + .1, ((c >> 8) & 255) / 255 * .3 + .1, (c & 255) / 255 * .3 + .12, 3.2); }
  }
  if (nitroOn) {
    for (const s of [-.5, .5]) emit(player.x + lx * s - fx * 2.3, player.y + .5, player.z + lz * s - fz * 2.3, -fx * 12 + (Math.random() - .5) * 2, (Math.random() - .5), -fz * 12 + (Math.random() - .5) * 2, .3, .6, .2, .5, 1, .8);
  }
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
  const lo = gearNow > 1 ? GB[gearNow - 2] : 0, hi = gearNow < 6 ? GB[gearNow - 1] : CRUISE_MAX;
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
let orbit = 0, fov = 66, boostCam = 0;
let camOv = null;
function updateCamera(dt) { updateCameraBase(dt); if (camOv) camOv(camera); }
function updateCameraBase(dt) {
  if (state === 'menu') {
    orbit += dt * .22;
    const r = 8.5, c = player.car.group.position;
    camera.position.set(c.x + Math.sin(orbit + 2.2) * r, c.y + 2.1 + Math.sin(orbit * .7) * .5, c.z + Math.cos(orbit + 2.2) * r);
    camera.lookAt(c.x, c.y + 1, c.z);
    if (fov !== 56) { fov = 56; camera.fov = fov; camera.updateProjectionMatrix(); }
    return;
  }
  const sf = clamp(player.speed / CRUISE_MAX, 0, 1.2);
  boostCam += ((player.nitroOn ? 1 : 0) - boostCam) * (1 - Math.exp(-6 * dt));
  // Follow the direction of travel during slides without flipping in reverse.
  const drift = clamp(Math.atan2(player.vL, Math.max(player.vF, 10)), -.48, .48);
  camYaw += wrapAng(player.h + drift * .55 - camYaw) * (1 - Math.exp(-7 * dt));
  const dist = 7 + sf * .75 + boostCam * .65, hgt = 2.65 - sf * .52;
  const sx = Math.sin(camYaw), sz = Math.cos(camYaw);
  const shk = shake * .35 + sf * sf * .025;
  const lead = 6 + sf * 7;
  const bank = clamp(player.yawRate * sf * .045, -.025, .025);
  camera.position.set(player.x - sx * dist + (Math.random() - .5) * shk,
    player.y + hgt - player.slope * dist + (Math.random() - .5) * shk,
    player.z - sz * dist + (Math.random() - .5) * shk);
  camera.lookAt(player.x + sx * lead, player.y + 1.2 + player.slope * lead, player.z + sz * lead);
  camera.rotateZ(bank);
  const tf = 62 + sf * 21 + boostCam * 8;
  fov += (tf - fov) * (1 - Math.exp(-5 * dt)); camera.fov = fov; camera.updateProjectionMatrix();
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

