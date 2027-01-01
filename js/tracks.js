'use strict';

/* ======================= track ======================= */
const px = new Float32Array(M), pz = new Float32Array(M), tx = new Float32Array(M), tz = new Float32Array(M);
const nx = new Float32Array(M), nz = new Float32Array(M), curv = new Float32Array(M);
let segLen = 1, trackLen = 1;
const elev = new Float32Array(M), slope = new Float32Array(M);
// closed circuit outline: a (super)ellipse whose radius is modulated by nine harmonics, so each circuit gets its own run of bends
function harmShape(a, b, pe, pz, A, P) {
  return th => {
    let m = 1; for (let i = 0; i < 9; i++) m += A[i] * Math.sin((i + 2) * th + P[i]);
    const c = Math.cos(th), sn = Math.sin(th), sg = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
    return [sg(c, pe) * a * m, sg(sn, pz) * b * m];
  };
}
const CIRCUITS = {
  city: {
    id: 'city', grade: { exp: 1.0, gam: .95, sat: 1.12, tint: [1, 1, 1.02], vig: .55 }, name: 'Neon Downtown', tag: 'Noite · cidade · 3,8 km', night: true, nc: 48, chip: '#ff2bd6',
    ctrl: harmShape(617.6, 357.1, 1, 1, [0.007, 0.051, 0.085, 0.124, 0.061, 0.039, 0.062, 0.032, 0.05], [5.54, 5.91, 2.12, 1.87, 5.03, 2.44, 0.39, 2.02, 3.06]),
    elev(u) { return 13 * (sstep(.575, .625, u) - sstep(.70, .745, u)); }   // the road climbs onto a viaduct through the middle of town
  },
  alps: {
    id: 'alps', grade: { exp: .9, gam: .92, sat: 1.08, tint: [1, 1, 1], vig: .25 }, name: 'Serra Alta', tag: 'Dia · montanha · 3,7 km', night: false, nc: 48, chip: '#ffb42e',
    ctrl: harmShape(700, 360, 1, 1, [0.103, 0.025, 0.025, 0, 0.019, 0, 0.073, 0.015, 0.037], [6.27, 1.82, 4.57, 2.78, 1.68, 1.08, 5.01, 0.35, 1.47]),
    elev(u) { const t = u * Math.PI * 2; return 46 + 14 * Math.sin(2 * t + .5) + 9 * Math.sin(3 * t + 2) + 5 * Math.sin(5 * t + 1); }
  }
};
CIRCUITS.desert = {
  id: 'desert', grade: { exp: .95, gam: .92, sat: 1.1, tint: [1.03, 1, .96], vig: .38 }, name: 'Vale Vermelho', tag: 'Pôr do sol · deserto · 4,4 km', night: false, desert: true, nc: 48, chip: '#ff7a3d', sun: [-.62, .13, .5],
  ctrl: harmShape(800, 360, 0.8, 0.9, [0, 0.097, 0.005, 0.083, 0.009, 0.105, 0.01, 0.024, 0], [4.45, 1.69, 5.15, 0.12, 1.93, 3.98, 5.01, 5.81, 0.52]),
  elev(u) { const t = u * Math.PI * 2; return 20 + 5 * Math.sin(2 * t + 1) + 3 * Math.sin(3 * t) + 2 * Math.sin(7 * t + .4); }
};
const PAZ_PTS = [
  [-520, -240], [-220, -270], [120, -260], [380, -210],
  [540, -110], [560, 20], [430, 80], [280, 30], [240, 120], [390, 210], [520, 310],
  [450, 420], [260, 430], [110, 350], [40, 220], [-40, 210], [-110, 340], [-260, 420],
  [-460, 400], [-610, 290], [-640, 150], [-510, 80], [-360, 110], [-310, 10], [-470, -60],
  [-620, -130], [-640, -220]
];
CIRCUITS.paz = {
  id: 'paz', grade: { exp: .92, gam: .92, sat: 1.12, tint: [1.02, 1, .98], vig: .25 }, name: 'La Hoyada', tag: 'Dia · serpentina andina · 4,3 km', night: false, paz: true, nc: PAZ_PTS.length, chip: '#e0603a', fog: .00055,
  rail: ['#e8b21c', '#2b2b30'],
  ctrl: th => PAZ_PTS[Math.round(th / (Math.PI * 2) * PAZ_PTS.length) % PAZ_PTS.length],
  elev(u) {
    // Climbs from La Hoyada valley floor (18m) up the Yungas switchbacks to El Alto rim (84m), across the Altiplano chicane, and plunges down the western hairpins
    const K = [
      [0, 18], [.11, 20], [.20, 34], [.29, 54], [.38, 76], [.45, 84],
      [.54, 72], [.62, 82], [.71, 68], [.80, 46], [.89, 28], [.95, 20], [1, 18]
    ];
    for (let k = 0; k < K.length - 1; k++) {
      if (u <= K[k + 1][0]) {
        const f = (u - K[k][0]) / (K[k + 1][0] - K[k][0]);
        return lerp(K[k][1], K[k + 1][1], f * f * (3 - 2 * f));
      }
    }
    return 18;
  }
};
const PARIS_PTS = [[56,95],[78,95],[100,95],[122,95],[143,101],[161,114],[173,133],[185,152],[197,170],[211,187],[231,197],[253,200],[275,200],[297,200],[319,200],[341,200],[364,200],[386,199],[406,191],[422,176],[437,159],[444,139],[436,119],[417,108],[396,101],[375,92],[363,75],[364,53],[379,38],[400,29],[420,20],[441,12],[461,4],[483,0],[505,0],[527,0],[550,0],[572,0],[594,0],[616,0],[638,-1],[658,-9],[675,-24],[691,-39],[705,-56],[710,-78],[704,-99],[689,-115],[670,-126],[650,-137],[631,-148],[612,-160],[593,-171],[574,-182],[553,-189],[531,-190],[509,-190],[486,-190],[464,-190],[442,-190],[420,-190],[398,-187],[379,-176],[364,-160],[349,-143],[334,-127],[317,-114],[295,-109],[273,-108],[251,-108],[228,-107],[206,-106],[184,-105],[162,-102],[140,-99],[118,-96],[96,-95],[74,-95],[52,-95],[30,-95],[7,-95],[-15,-95],[-37,-95],[-59,-95],[-81,-95],[-104,-95],[-126,-95],[-148,-97],[-167,-107],[-184,-122],[-201,-136],[-220,-147],[-242,-150],[-264,-150],[-285,-145],[-304,-133],[-320,-118],[-337,-104],[-352,-84],[-366,-60],[-382,-36],[-402,-16],[-426,-3],[-452,0],[-478,0],[-504,0],[-528,6],[-546,20],[-554,42],[-546,64],[-528,80],[-502,90],[-474,95],[-443,95],[-420,95],[-410,84],[-400,64],[-390,40],[-380,16],[-366,-2],[-346,-10],[-322,-10],[-290,-10],[-255,-10],[-220,-10],[-185,-10],[-160,-10],[-142,-8],[-130,2],[-124,20],[-122,45],[-120,68],[-113,87],[-100,95],[-78,95],[-55,95],[-33,95],[-11,95],[11,95],[33,95]];
CIRCUITS.paris = {
  id: 'paris', grade: { exp: .88, gam: .93, sat: 1.08, tint: [1.02, 1, .97], vig: .32 }, name: 'Paris', tag: 'Dia · Paris · 3,1 km', night: false, paris: true, nc: PARIS_PTS.length, chip: '#4f7bd9', fog: .0008,
  rail: ['#ddd6c4', '#2e3340'],
  ctrl: th => PARIS_PTS[Math.round(th / (Math.PI * 2) * PARIS_PTS.length) % PARIS_PTS.length],
  elev(u) { const t = u * Math.PI * 2; return 9 + 1.8 * Math.sin(2 * t + .5) + 1.2 * Math.sin(3 * t + 1); }
};
const HW_PTS = [[-354,404],[-201,399],[0,396],[189,392],[354,380],[439,368],[507,335],[557,271],[576,189],[564,113],[519,47],[439,9],[330,-5],[236,-35],[182,-99],[222,-158],[319,-175],[413,-196],[465,-253],[425,-316],[319,-337],[201,-361],[71,-404],[-83,-427],[-236,-408],[-366,-347],[-472,-264],[-537,-175],[-573,-83],[-555,2],[-489,61],[-465,132],[-420,201],[-441,267],[-448,337],[-420,389]];
CIRCUITS.hawaii = {
  id: 'hawaii', grade: { exp: .95, gam: .92, sat: 1.18, tint: [1.03, 1, .96], vig: .28 }, name: 'Havaí', tag: 'Dia · costa vulcânica · 3,8 km', night: false, hawaii: true, nc: HW_PTS.length, chip: '#16c5b0', fog: .0007,
  rail: ['#f4f1e8', '#10a9c4'],
  ctrl: th => HW_PTS[Math.round(th / (Math.PI * 2) * HW_PTS.length) % HW_PTS.length],
  elev(u) {
    const K = [[0, 7], [.2, 8], [.3, 10], [.38, 16], [.46, 34], [.53, 44], [.62, 42], [.7, 30], [.78, 16], [.86, 10], [1, 7]];
    for (let k = 0; k < K.length - 1; k++) if (u <= K[k + 1][0]) { const f = (u - K[k][0]) / (K[k + 1][0] - K[k][0]); return lerp(K[k][1], K[k + 1][1], f * f * (3 - 2 * f)); }
    return 7;
  }
};
let hwCx = 0, hwCz = 0, hwRin = 400; const hwR = new Float32Array(M);
let circ = CIRCUITS.city;
function buildTrackData(def) {
  const ctrl = [];
  for (let i = 0; i < def.nc; i++) { const q = def.ctrl(i / def.nc * Math.PI * 2); ctrl.push(new THREE.Vector3(q[0], 0, q[1])); }
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const sp = curve.getSpacedPoints(M);
  trackLen = curve.getLength(); segLen = trackLen / M;
  for (let i = 0; i < M; i++) { px[i] = sp[i].x; pz[i] = sp[i].z; elev[i] = def.elev ? def.elev(i / M, px[i], pz[i]) : 0; }
  for (let i = 0; i < M; i++) {
    const a = (i + 1) % M, b = (i - 1 + M) % M;
    const dx = px[a] - px[b], dz = pz[a] - pz[b], l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l; tz[i] = dz / l; nx[i] = tz[i]; nz[i] = -tx[i];
    slope[i] = (elev[a] - elev[b]) / (2 * segLen);
  }
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    curv[i] = Math.abs(Math.asin(clamp(tx[i] * tz[j] - tz[i] * tx[j], -1, 1))) / segLen;
  }
}
const sIdx = k => ((k % M) + M) % M;
function isBridgeWall(i) {
  if (!circ || !circ.paris) return false;
  const k = sIdx(typeof i === 'number' ? Math.floor(i) : i);
  return (k >= 352 && k <= 394) || (k >= 606 || k <= 8);
}
function bridgeWallLat(i) {
  if (!circ || !circ.paris) return OFFROAD_MAX;
  const k = sIdx(typeof i === 'number' ? Math.floor(i) : i);
  if (k >= 352 && k <= 394) {
    const dStart = k - 352, dEnd = 394 - k, blend = Math.min(dStart, dEnd);
    return blend < 4 ? lerp(HALF + 1.2, HALF + .4, blend / 4) : HALF + .4;
  }
  const isB2 = (k >= 606 && k < M) || (k <= 8);
  if (isB2) {
    const dStart = k >= 606 ? (k - 606) : (k + M - 606);
    const dEnd = k <= 8 ? (8 - k) : (8 + M - k);
    const blend = Math.min(dStart, dEnd);
    return blend < 4 ? lerp(HALF + 1.2, HALF + .4, blend / 4) : HALF + .4;
  }
  return OFFROAD_MAX;
}
function isCobbleZone(i) {
  if (!circ || !circ.paris) return false;
  const k = sIdx(typeof i === 'number' ? Math.floor(i) : i);
  return k >= 548 && k <= 576;
}
function nearest(x, z, hint) {
  let best = 1e18, bi = sIdx(hint);
  for (let k = hint - 8; k <= hint + 14; k++) {
    const i = sIdx(k), dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz;
    if (d < best) { best = d; bi = i; }
  }
  return bi;
}
function nearestFull(x, z) {
  let best = 1e18, bi = 0;
  for (let i = 0; i < M; i++) { const dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  return bi;
}
// interpolated track frame at fractional index s
const _f = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0 };
function frameAt(s) {
  const i = Math.floor(s), f = s - i, a = sIdx(i), b = sIdx(i + 1);
  _f.x = lerp(px[a], px[b], f); _f.z = lerp(pz[a], pz[b], f);
  let ttx = lerp(tx[a], tx[b], f), ttz = lerp(tz[a], tz[b], f); const l = Math.hypot(ttx, ttz) || 1;
  _f.tx = ttx / l; _f.tz = ttz / l; _f.nx = _f.tz; _f.nz = -_f.tx;
  return _f;
}

function heightAt(s) { const i = Math.floor(s), f = s - i; return lerp(elev[sIdx(i)], elev[sIdx(i + 1)], f); }
function slopeAt(s) { return slope[sIdx(Math.floor(s))]; }
function ribbon(offA, hA, offB, hB, vScale, mat, include) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= M; i++) {
    const k = i % M, v = i * segLen / vScale;
    pos.push(px[k] + nx[k] * offA, elev[k] + hA, pz[k] + nz[k] * offA, px[k] + nx[k] * offB, elev[k] + hB, pz[k] + nz[k] * offB);
    uv.push(0, v, 1, v);
  }
  for (let i = 0; i < M; i++) {
    if (include && !include(i)) continue;
    const a = 2 * i, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}

function buildRoad() {
  const night = circ.night;
  const asphalt = canvasTex(1024, 1024, (g, w, h) => {
    const S = w / 512, base = night ? [36, 33, 48] : circ.desert ? [88, 82, 80] : circ.paz ? [74, 74, 80] : circ.paris ? [82, 82, 88] : circ.hawaii ? [70, 70, 76] : [78, 78, 86];
    g.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`; g.fillRect(0, 0, w, h);
    // large soft patches (repairs, worn areas)
    for (let i = 0; i < 70; i++) {
      const x = srnd() * w, y = srnd() * h, pw = (30 + srnd() * 140) * S, ph = (30 + srnd() * 200) * S, v = srnd() < .5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${.02 + srnd() * .05})`; g.fillRect(x, y, pw, ph);
    }
    // aggregate grain
    for (let i = 0; i < 9000; i++) { const v = srnd() > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${.02 + srnd() * .05})`; g.fillRect(srnd() * w, srnd() * h, 1, 1); }
    // wheel tracks, polished by traffic
    for (const lane of [1 / 6, 3 / 6, 5 / 6]) for (const o of [-.05, .05]) {
      const gr = g.createLinearGradient((lane + o - .025) * w, 0, (lane + o + .025) * w, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.5, 'rgba(0,0,0,' + (night ? .3 : .2) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect((lane + o - .025) * w, 0, .05 * w, h);
    }
    // transverse expansion joints and tar-filled cracks
    g.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < h; y += 170 * S) g.fillRect(0, y, w, 2 * S);
    g.strokeStyle = 'rgba(0,0,0,.32)'; g.lineWidth = .8 * S;
    for (let i = 0; i < 9; i++) { let x = srnd() * w, y = srnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (srnd() - .5) * 14 * S; y += (srnd() - .2) * 16 * S; g.lineTo(x, y); } g.stroke(); }
    // lane lines, worn and slightly broken up
    g.fillStyle = 'rgba(238,238,248,.93)'; g.fillRect(.025 * w, 0, 9 * S, h); g.fillRect(.975 * w - 9 * S, 0, 9 * S, h);
    g.fillStyle = 'rgba(238,238,248,.88)'; for (const u of [1 / 3, 2 / 3]) g.fillRect(u * w - 4 * S, 0, 8 * S, h * .42);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${base[0]},${base[1]},${base[2]},${.3 + srnd() * .5})`; const u = [.025, .975 - 9 / 512, 1 / 3 - 4 / 512, 2 / 3 - 4 / 512][i & 3]; g.fillRect(u * w + srnd() * 8 * S, srnd() * h * ((i & 3) > 1 ? .42 : 1), 1 + srnd() * 3 * S, 2 + srnd() * 5 * S); }
  }, true);
  blendScan(asphalt, 'asphalt', 2, 3, night ? .60 : .66);
  asphalt.wrapS = THREE.ClampToEdgeWrapping;
  let roadMat;
  if (night) {
    const rough = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = 'rgb(120,120,120)'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        const x = srnd() * w, y = srnd() * h, r = 14 + srnd() * 46;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(15,15,15,.95)'); gr.addColorStop(1, 'rgba(15,15,15,0)');
        g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${srnd() > .5 ? 255 : 0},${srnd() > .5 ? 255 : 0},0,.05)`; g.fillRect(srnd() * w, srnd() * h, 2, 2); }
    }, true);
    rough.wrapS = THREE.ClampToEdgeWrapping;
    roadMat = addDetail(new THREE.MeshStandardMaterial({ map: asphalt, roughnessMap: rough, roughness: 1, metalness: .4, envMapIntensity: 1.3, side: THREE.DoubleSide }), { amp: .5, bump: .1, scale: 1 });
  } else {
    roadMat = addDetail(new THREE.MeshStandardMaterial({ map: asphalt, roughness: .88, metalness: 0, envMapIntensity: .35, side: THREE.DoubleSide }), { amp: .55, bump: .25, scale: 1 });
  }
  const roadMesh = ribbon(HALF, .02, -HALF, .02, 24, roadMat); roadMesh.name = 'road'; world.add(roadMesh);

  if (night) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000),
      new THREE.MeshStandardMaterial({
        color: 0xffffff, roughness: .9, metalness: 0,
        map: (() => { const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#0a0817'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,80,255,.22)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h); }, true); t.repeat.set(400, 400); return t; })()
      }));
    blendScan(ground.material.map, 'asphalt', 1, 1, .7);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.06; world.add(ground);
  }

  // Flush ground-level rumble curbs (zebras) & sloping roadside shoulders (no raised guardrails blocking visibility)
  const curbTex = (c1, c2) => blendScan(canvasTex(128, 512, (g, w, h) => {
    g.fillStyle = c2; g.fillRect(0, 0, w, h);
    g.fillStyle = c1; g.fillRect(0, 0, w, h / 2);
    // Ribbed concrete, edge wear and tyre scuffs. Keep the track RNG untouched.
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, y, w, 3);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, y + 3, w, 2);
    }
    for (let i = 0; i < 170; i++) {
      const x = (i * i * 7 + i * 23) % w, y = (i * 89) % h;
      g.fillStyle = i % 3 ? 'rgba(52,48,43,.23)' : 'rgba(200,192,173,.35)';
      g.fillRect(x, y, 2 + i % 6, 2 + i % 9);
    }
    const shade = g.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, 'rgba(28,24,24,.45)'); shade.addColorStop(.1, 'rgba(40,34,31,.08)');
    shade.addColorStop(.7, 'rgba(20,18,16,0)'); shade.addColorStop(1, 'rgba(18,14,12,.43)');
    g.fillStyle = shade; g.fillRect(0, 0, w, h);
    // Subtle bevel lines between concrete blocks
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, h / 2 - 2, w, 3); g.fillRect(0, h - 2, w, 2);
    if (night) {
      g.fillStyle = 'rgba(255,255,255,.88)';
      g.fillRect(0, 0, 10, h);
    }
  }, true), 'asphalt', 1, 3, .64);
  const cPrimaryL = night ? '#19d8ff' : (circ.rail ? circ.rail[0] : circ.desert ? '#e8731c' : '#d62d2d');
  const cPrimaryR = night ? '#ff2bd6' : cPrimaryL;
  const cSecondary = night ? '#141126' : (circ.rail ? circ.rail[1] : circ.desert ? '#f4ead8' : '#f1f1f4');
  const curbL = new THREE.MeshStandardMaterial({ map: curbTex(cPrimaryL, cSecondary), roughness: .75, metalness: night ? .25 : .05, emissive: night ? 0x0b3a4a : 0x000000, emissiveIntensity: night ? .45 : 0, side: THREE.DoubleSide });
  const curbR = new THREE.MeshStandardMaterial({ map: curbTex(cPrimaryR, cSecondary), roughness: .75, metalness: night ? .25 : .05, emissive: night ? 0x4a0b3a : 0x000000, emissiveIntensity: night ? .45 : 0, side: THREE.DoubleSide });
  const apronCol = night ? 0x0e0c1d : circ.desert ? 0xb57448 : circ.paz ? 0x7a6552 : circ.paris ? 0x565a62 : circ.hawaii ? 0x486e3a : 0x4a6638;
  const apronMat = new THREE.MeshStandardMaterial({ color: apronCol, roughness: .92, metalness: 0, side: THREE.DoubleSide });
  if (!night && !circ.paris) groundScan(apronMat, landscapeScan(), 2, 16, 3);
  const cIn = HALF, cOut = HALF + 1.25, aOut = HALF + 3.2;
  const apronDrop = circ.paris ? -.03 : -1.25;
  world.add(
    ribbon(cIn, .022, cOut, .008, 7, curbL),
    ribbon(-cIn, .022, -cOut, .008, 7, curbR),
    ribbon(cOut, .008, aOut, apronDrop, 16, apronMat),
    ribbon(-cOut, .008, -aOut, apronDrop, 16, apronMat)
  );

  if (night || circ.paris || circ.paz) {
    const paving = new THREE.MeshStandardMaterial({
      map: sidewalkMap(night), roughness: night ? .42 : .92,
      color: night ? 0xffffff : circ.paz ? 0x896f5f : 0x858585,
      envMapIntensity: night ? 1 : .28, metalness: night ? .24 : 0, side: THREE.DoubleSide
    });
    // Pave El Valle and El Alto only. Keep the Paris bridges and Louvre clear.
    const urban = i => circ.paz ? i < .22 * M || (i >= .44 * M && i < .68 * M)
      : !isBridgeWall(i) && !isCobbleZone(i);
    const outside = night ? 18 : circ.paz ? 18.5 : 17.1;
    for (const side of [-1, 1]) {
      const walk = ribbon(side * cOut, .05, side * outside, .05, 6, paving, urban);
      walk.name = 'sidewalk'; walk.receiveShadow = true; world.add(walk);
      if (circ.paz) world.add(ribbon(side * outside, .05, side * outside, -3.2, 16, apronMat, urban));
    }
  }

  // Low-profile (6 cm) reflective cat's-eye road studs (olhos de gato) along outer curb edge
  {
    const step = 3, nStuds = Math.floor(M / step) * 2;
    const studG = new THREE.BoxGeometry(.22, .055, .32).translate(0, .028, 0);
    const studM = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const studs = new THREE.InstancedMesh(studG, studM, nStuds);
    const sm = new THREE.Matrix4(), sq = new THREE.Quaternion(), ssc = new THREE.Vector3(1, 1, 1), sp = new THREE.Vector3(), sup = new THREE.Vector3(0, 1, 0);
    const colL = new THREE.Color(night ? 0x19f0ff : 0xffaa22);
    const colR = new THREE.Color(night ? 0xff2bd6 : 0xff3b30);
    const colSharp = new THREE.Color(0xffee55);
    let idx = 0;
    for (let i = 0; i < M; i += step) {
      const yaw = Math.atan2(tx[i], tz[i]), sharp = curv[i] > .012;
      sq.setFromAxisAngle(sup, yaw);
      ssc.set(1, sharp ? 1.35 : 1, sharp ? 1.25 : 1);
      for (const sd of [-1, 1]) {
        const off = sd * (cOut - .1);
        sp.set(px[i] + nx[i] * off, elev[i] + .01, pz[i] + nz[i] * off);
        sm.compose(sp, sq, ssc);
        studs.setMatrixAt(idx, sm);
        studs.setColorAt(idx, sharp ? colSharp : (sd > 0 ? colL : colR));
        idx++;
      }
    }
    studs.count = idx;
    studs.frustumCulled = false;
    world.add(studs);
  }

  // start / finish
  const a = Math.atan2(tx[0], tz[0]);
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 2.4),
    new THREE.MeshBasicMaterial({
      map: canvasTex(128, 16, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#111'; g.fillRect(i * 8, j * 8, 8, 8); } }),
      transparent: true, opacity: .75
    }));
  chk.rotation.x = -Math.PI / 2;
  const chkG = new THREE.Group(); chkG.add(chk); chkG.rotation.y = a; chkG.position.set(px[0], elev[0], pz[0]); chk.position.set(0, .05, 0);
  world.add(chkG);
  const gantry = new THREE.Group();
  const pm = new THREE.MeshStandardMaterial({ color: night ? 0x15122a : 0x3a3d48, roughness: .5, metalness: .7 });
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 11, .7), pm); p.position.set(sd * (HALF + 1.6), 5.5, 0); gantry.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 4, 2.6, .8), pm); beam.position.y = 10.5; gantry.add(beam);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 2, 2.2), new THREE.MeshBasicMaterial({
    map: canvasTex(512, 96, (g, w, h) => {
      g.fillStyle = '#0b0818'; g.fillRect(0, 0, w, h);
      g.font = '400 italic 58px "Russo One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = '#19f0ff'; g.shadowBlur = 22; g.fillStyle = '#d8fdff'; g.fillText('LARGADA / CHEGADA', w / 2, h / 2 + 3);
    })
  }));
  board.position.set(0, 10.5, .42); const board2 = board.clone(); board2.rotation.y = Math.PI; board2.position.z = -.42;
  gantry.add(board, board2);
  const neon = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 4, .18, .18), new THREE.MeshBasicMaterial({ color: night ? new THREE.Color(3, .5, 2.6) : new THREE.Color(2.2, .5, .4) })); neon.position.set(0, 9.1, 0); gantry.add(neon);
  gantry.rotation.y = a; gantry.position.set(px[0], elev[0], pz[0]); world.add(gantry);
}

function buildLamps() {
  const n = Math.floor(M / 10);
  const poleG = new THREE.CylinderGeometry(.13, .2, 10, 6); poleG.translate(0, 5, 0);
  const poles = new THREE.InstancedMesh(poleG, new THREE.MeshStandardMaterial({ color: 0x1a1830, roughness: .6, metalness: .6 }), n);
  const heads = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, .26, .6), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
  const poolG = new THREE.PlaneGeometry(1, 1); poolG.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolG, new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false }), n);
  const gpos = new Float32Array(n * 3), gcol = new Float32Array(n * 3);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const warm = new THREE.Color(0xffa95a), cool = new THREE.Color(0x7ac8ff);
  for (let k = 0; k < n; k++) {
    const i = k * 10, side = k % 2 ? 1 : -1, off = side * (HALF + 2.3);
    const bx = px[i] + nx[i] * off, bz = pz[i] + nz[i] * off, ang = Math.atan2(tx[i], tz[i]);
    q.setFromAxisAngle(up, ang);
    m.compose(p.set(bx, elev[i], bz), q, sc); poles.setMatrixAt(k, m);
    const hx = bx - nx[i] * side * 1.1, hz = bz - nz[i] * side * 1.1;
    m.compose(p.set(hx, elev[i] + 10, hz), q, sc); heads.setMatrixAt(k, m);
    const col = side > 0 ? warm : cool;
    heads.setColorAt(k, col);
    m.compose(p.set(bx - nx[i] * side * 5, elev[i] + .06, bz - nz[i] * side * 5), q, sc.set(30, 1, 30)); pools.setMatrixAt(k, m); sc.set(1, 1, 1);
    pools.setColorAt(k, col);
    gpos[k * 3] = hx; gpos[k * 3 + 1] = elev[i] + 9.8; gpos[k * 3 + 2] = hz; gcol[k * 3] = col.r; gcol[k * 3 + 1] = col.g; gcol[k * 3 + 2] = col.b;
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(gpos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
  const glow = new THREE.Points(gg, new THREE.PointsMaterial({ map: glowTex, size: 6, sizeAttenuation: true, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.frustumCulled = false;
  poles.frustumCulled = heads.frustumCulled = pools.frustumCulled = false;
  world.add(poles, heads, pools, glow);
}



function nearestFast(x, z) {
  let best = 1e18, bi = 0;
  for (let i = 0; i < M; i += 4) { const dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  let b2 = bi;
  for (let k = -4; k <= 4; k++) { const i = sIdx(bi + k), dx = x - px[i], dz = z - pz[i], d = dx * dx + dz * dz; if (d < best) { best = d; b2 = i; } }
  return b2;
}

function pointInTrack(x, z) {
  let c = false;
  for (let i = 0, j = M - 1; i < M; j = i++) if ((pz[i] > z) !== (pz[j] > z) && x < (px[j] - px[i]) * (z - pz[i]) / (pz[j] - pz[i]) + px[i]) c = !c;
  return c;
}
