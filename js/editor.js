'use strict';

/* ======================= circuit editor shared runtime ======================= */
const ED_STORAGE_KEY = 'mc_custom_circuits_v1';
const ED_GLB_DB_NAME = 'mc_glb_assets_db';
const BUILTIN_IDS = Object.keys(CIRCUITS);
const BUILTIN_SNAPSHOT = {};
BUILTIN_IDS.forEach(id => { BUILTIN_SNAPSHOT[id] = CIRCUITS[id]; });

const THEME_LABELS = {
  city: 'Noite · cidade',
  alps: 'Dia · montanha',
  desert: 'Pôr do sol · deserto',
  paz: 'Dia · serpentina andina',
  paris: 'Dia · Paris',
  hawaii: 'Dia · costa vulcânica'
};

/* ---------- IndexedDB storage & GLTFLoader cache for imported .glb assets ---------- */
const GLB_CACHE = {}; // key -> Promise<{ scene, bw, bd, bh }>
let _glbDbPromise = null;
function openGlbDb() {
  if (_glbDbPromise) return _glbDbPromise;
  _glbDbPromise = new Promise(resolve => {
    if (!window.indexedDB) return resolve(null);
    const req = indexedDB.open(ED_GLB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return _glbDbPromise;
}
async function idbPutGlb(key, name, buffer) {
  const db = await openGlbDb();
  if (!db) return;
  return new Promise(resolve => {
    const tx = db.transaction('assets', 'readwrite');
    tx.objectStore('assets').put({ key, name, buffer });
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}
async function idbGetGlb(key) {
  const db = await openGlbDb();
  if (!db) return null;
  return new Promise(resolve => {
    const tx = db.transaction('assets', 'readonly');
    const req = tx.objectStore('assets').get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => resolve(null);
  });
}
async function idbListGlbs() {
  const db = await openGlbDb();
  if (!db) return [];
  return new Promise(resolve => {
    const tx = db.transaction('assets', 'readonly');
    const req = tx.objectStore('assets').getAll();
    req.onsuccess = () => resolve((req.result || []).map(r => ({ key: r.key, name: r.name })));
    req.onerror = () => resolve([]);
  });
}

function normalizeGltfRoot(gltf) {
  const root = gltf.scene || (gltf.scenes && gltf.scenes[0]) || new THREE.Group();
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(), center = new THREE.Vector3();
  box.getSize(size); box.getCenter(center);
  const wrap = new THREE.Group();
  root.position.set(-center.x, -box.min.y, -center.z);
  wrap.add(root);
  return { scene: wrap, bw: Math.max(1, size.x), bh: Math.max(1, size.y), bd: Math.max(1, size.z) };
}

function loadGlbAsset(key) {
  if (GLB_CACHE[key]) return GLB_CACHE[key];
  GLB_CACHE[key] = new Promise(async (resolve, reject) => {
    if (!THREE.GLTFLoader) return reject(new Error('THREE.GLTFLoader não carregado.'));
    const loader = new THREE.GLTFLoader();
    if (key.startsWith('idb:')) {
      const rec = await idbGetGlb(key);
      if (!rec || !rec.buffer) return reject(new Error('Asset GLB não encontrado no navegador: ' + key));
      loader.parse(rec.buffer.slice(0), '', gltf => resolve(normalizeGltfRoot(gltf)), err => reject(err));
    } else {
      loader.load(key, gltf => resolve(normalizeGltfRoot(gltf)), undefined, err => reject(err));
    }
  });
  return GLB_CACHE[key];
}

function groundHeightAt(x, z) {
  if (circ && !circ.night && typeof terrainH === 'function') return terrainH(x, z).y;
  if (typeof nearestFast === 'function' && typeof elev !== 'undefined') return elev[nearestFast(x, z)] || 0;
  return 0;
}

function spawnCustomObjects(def, targetGroup) {
  if (!def || !Array.isArray(def.customObjects) || !def.customObjects.length) return;
  const host = targetGroup || world;
  const checkWorld = world;
  def.customObjects.forEach(obj => {
    loadGlbAsset(obj.assetKey).then(asset => {
      if (!targetGroup && world !== checkWorld) return;
      const inst = asset.scene.clone(true);
      const s = Number(obj.scale) || 1;
      const gy = groundHeightAt(obj.x, obj.z);
      inst.position.set(obj.x, gy + (Number(obj.yOff) || 0), obj.z);
      inst.rotation.y = ((Number(obj.rotY) || 0) * Math.PI) / 180;
      inst.scale.set(s, s, s);
      inst.name = 'custom-glb:' + (obj.name || obj.assetKey);
      inst.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      host.add(inst);
    }).catch(err => console.warn('Falha ao carregar GLB', obj.assetKey, err));
  });
}

function detectTheme(def) {
  if (!def) return 'city';
  if (def.theme) return def.theme;
  if (def.night) return 'city';
  if (def.desert) return 'desert';
  if (def.paz) return 'paz';
  if (def.paris) return 'paris';
  if (def.hawaii) return 'hawaii';
  return 'alps';
}

function sampleCircuitPoints(def) {
  if (def._editorPts && def._editorPts.length >= 6) {
    return def._editorPts.map(p => ({ x: p.x, z: p.z, y: p.y }));
  }
  const n = Math.max(6, def.nc || 48);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const q = def.ctrl(i / n * Math.PI * 2);
    const y = def.elev ? def.elev(i / n, q[0], q[1]) : 0;
    pts.push({ x: Math.round(q[0] * 10) / 10, z: Math.round(q[1] * 10) / 10, y: Math.round(y * 10) / 10 });
  }
  return pts;
}

function computeSplineMetrics(pts) {
  const vecs = pts.map(p => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(vecs, true, 'centripetal');
  const sp = curve.getSpacedPoints(M);
  const len = curve.getLength(), sLen = len / M;
  let maxCurv = 0, minY = 1e9, maxY = -1e9;
  const curvs = new Float32Array(M);
  for (let i = 0; i < pts.length; i++) { minY = Math.min(minY, pts[i].y); maxY = Math.max(maxY, pts[i].y); }
  for (let i = 0; i < M; i++) {
    const a = (i + 1) % M, b = (i - 1 + M) % M;
    const dx = sp[a].x - sp[b].x, dz = sp[a].z - sp[b].z, l = Math.hypot(dx, dz) || 1;
    const tx0 = dx / l, tz0 = dz / l;
    const a2 = (a + 1) % M, dx2 = sp[a2].x - sp[i].x, dz2 = sp[a2].z - sp[i].z, l2 = Math.hypot(dx2, dz2) || 1;
    const c = Math.abs(Math.asin(clamp(tx0 * (dz2 / l2) - tz0 * (dx2 / l2), -1, 1))) / (sLen || 1);
    curvs[i] = c;
    if (c > maxCurv) maxCurv = c;
  }
  let selfHit = false;
  const stride = 8, segN = Math.floor(M / stride);
  const ccw = (ax, az, bx, bz, cx, cz) => (cz - az) * (bx - ax) > (bz - az) * (cx - ax);
  const cross = (a, b, c, d) => ccw(a.x, a.z, c.x, c.z, d.x, d.z) !== ccw(b.x, b.z, c.x, c.z, d.x, d.z) && ccw(a.x, a.z, b.x, b.z, c.x, c.z) !== ccw(a.x, a.z, b.x, b.z, d.x, d.z);
  for (let i = 0; i < segN && !selfHit; i++) {
    const a = sp[i * stride], b = sp[((i + 1) % segN) * stride];
    for (let j = i + 2; j < segN; j++) {
      if (i === 0 && j === segN - 1) continue;
      if (cross(a, b, sp[j * stride], sp[((j + 1) % segN) * stride])) { selfHit = true; break; }
    }
  }
  return { sp, curvs, len, minR: maxCurv > 1e-4 ? Math.round(1 / maxCurv) : 999, minY, maxY, selfHit };
}

// Periodic Fritsch-Carlson monotone cubic Hermite spline (C1-smooth, arc-length parameterized, zero staircase & zero overshoot)
function buildSmoothElevFn(pts) {
  const n = pts.length;
  const U = new Float64Array(n + 1);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    total += Math.hypot(b.x - a.x, b.z - a.z) || 1;
    U[i + 1] = total;
  }
  for (let i = 1; i <= n; i++) U[i] /= total;
  const h = new Float64Array(n), delta = new Float64Array(n), m = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    h[i] = Math.max(1e-6, U[i + 1] - U[i]);
    delta[i] = (pts[(i + 1) % n].y - pts[i].y) / h[i];
  }
  for (let i = 0; i < n; i++) {
    const prev = (i - 1 + n) % n, d0 = delta[prev], d1 = delta[i];
    if (d0 * d1 <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[prev], w2 = h[i] + 2 * h[prev];
      m[i] = (w1 + w2) / (w1 / d0 + w2 / d1);
    }
  }
  return u => {
    const uu = ((u % 1) + 1) % 1;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (U[mid] <= uu) lo = mid; else hi = mid - 1;
    }
    const k = lo, t = clamp((uu - U[k]) / h[k], 0, 1), t2 = t * t, t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = (t3 - 2 * t2 + t) * h[k];
    const h01 = -2 * t3 + 3 * t2;
    const h11 = (t3 - t2) * h[k];
    return h00 * pts[k].y + h10 * m[k] + h01 * pts[(k + 1) % n].y + h11 * m[(k + 1) % n];
  };
}

function buildCircuitDef(data) {
  const theme = data.theme || 'city';
  const base = BUILTIN_SNAPSHOT[theme] || BUILTIN_SNAPSHOT.city;
  const pts = data.pts.map(p => ({ x: +p.x, z: +p.z, y: +p.y }));
  const n = pts.length;
  const km = (computeSplineMetrics(pts).len / 1000).toFixed(1).replace('.', ',');
  const elevFn = buildSmoothElevFn(pts);
  return {
    id: data.id,
    name: data.name || 'Circuito Custom',
    tag: `${THEME_LABELS[theme] || 'Custom'} · ${km} km`,
    theme,
    grade: Object.assign({}, base.grade, { tint: base.grade.tint.slice() }),
    night: !!base.night,
    desert: !!base.desert,
    paz: !!base.paz,
    paris: !!base.paris,
    hawaii: !!base.hawaii,
    fog: base.fog,
    sun: base.sun ? base.sun.slice() : undefined,
    rail: base.rail ? base.rail.slice() : undefined,
    chip: data.chip || base.chip || '#19f0ff',
    nc: n,
    _editorPts: pts,
    customObjects: Array.isArray(data.customObjects) ? data.customObjects.map(o => Object.assign({}, o)) : [],
    ctrl: th => {
      const idx = Math.round((((th % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * n) % n;
      return [pts[idx].x, pts[idx].z];
    },
    elev: elevFn
  };
}

function readSavedMap() {
  try { return JSON.parse(localStorage.getItem(ED_STORAGE_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function writeSavedMap(map) {
  try { localStorage.setItem(ED_STORAGE_KEY, JSON.stringify(map)); } catch (e) { console.warn('localStorage save failed', e); }
}
function loadSavedCircuits() {
  const saved = readSavedMap();
  Object.keys(saved).forEach(id => {
    const d = saved[id];
    if (d && Array.isArray(d.pts) && d.pts.length >= 6) CIRCUITS[id] = buildCircuitDef(d);
  });
}

function extractWorldArtifacts() {
  const blds = [], props = [], landmarks = [];
  if (!world) return { blds, props, landmarks };
  const mat4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
  const euler = new THREE.Euler(), box3 = new THREE.Box3(), sz = new THREE.Vector3(), ctr = new THREE.Vector3();
  const skipNames = new Set(['terrain', 'terrain-skirt', 'road', 'cobbleRoad', 'river', 'sea']);

  // The 2D plan is built before GLB downloads finish. Use reserved footprints.
  const batches = circuitLots.get(world);
  if (batches) for (const lots of batches.values()) {
    for (const { x, z, width, depth, yaw } of lots) blds.push({ x, z, w: width, d: depth, yaw });
  }
  for (const child of world.children) {
    if (!child.visible || skipNames.has(child.name) || child.name.startsWith('lots-')) continue;
    if (child.name && child.name.startsWith('custom-glb:')) continue;
    if (child.isPoints || child.isLineSegments || child.isSprite) continue;

    if (child.isInstancedMesh && child.count > 0 && child.geometry) {
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      const bb = child.geometry.boundingBox;
      if (!bb) continue;
      const gx = bb.max.x - bb.min.x, gy = bb.max.y - bb.min.y, gz = bb.max.z - bb.min.z;
      const matCol = child.material && child.material.color ? '#' + child.material.color.getHexString() : '#8b84a8';
      const step = child.count > 1600 ? Math.ceil(child.count / 1600) : 1;
      for (let i = 0; i < child.count; i += step) {
        child.getMatrixAt(i, mat4);
        mat4.decompose(pos, quat, scl);
        const w = Math.abs(gx * scl.x), h = Math.abs(gy * scl.y), d = Math.abs(gz * scl.z);
        if (w > 180 || d > 180 || (w < 0.4 && d < 0.4)) continue;
        if (w >= 4.2 && d >= 4.2 && h >= 3.0) {
          if (blds.length < 2800) {
            euler.setFromQuaternion(quat, 'YXZ');
            blds.push({ x: pos.x, z: pos.z, w, d, yaw: euler.y });
          }
        } else if (w >= 1.0 && d >= 1.0) {
          if (props.length < 1800) props.push({ x: pos.x, z: pos.z, r: Math.min(4, Math.max(w, d) * 0.5), col: matCol });
        }
      }
    } else if (child.isGroup || child.isMesh) {
      box3.setFromObject(child);
      if (box3.isEmpty()) continue;
      box3.getSize(sz); box3.getCenter(ctr);
      if (sz.x > 450 || sz.z > 450 || (sz.x < 1.5 && sz.z < 1.5)) continue;
      if (landmarks.length < 220) landmarks.push({ x: ctr.x, z: ctr.z, w: sz.x, d: sz.z, big: Math.max(sz.x, sz.z) >= 18 });
    }
  }
  return { blds, props, landmarks };
}
