'use strict';

/* ======================= standalone full-screen 2D + Live 3D circuit editor ======================= */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('ed3dCanvas'), antialias: true, powerPreference: 'high-performance' });
} catch (e) { fatal('WebGL indisponível para o preview 3D.'); }
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x230a3a, 0.0012);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 6000);
scene.add(camera);

let world = new THREE.Group();
scene.add(world);
let worldAnim = [];
const liveCustomGroup = new THREE.Group();
scene.add(liveCustomGroup);

// 3D selection ring highlighting active GLB object or track point
const selRing = new THREE.Mesh(
  new THREE.RingGeometry(4.5, 6.2, 24).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x2fffa0, side: THREE.DoubleSide, depthTest: false })
);
selRing.renderOrder = 999;
selRing.visible = false;
scene.add(selRing);

const hemi = new THREE.HemisphereLight(0x8a7cff, 0x24103e, 1.15); scene.add(hemi);
const dirL = new THREE.DirectionalLight(0xfff1d6, 1.2); scene.add(dirL); scene.add(dirL.target);
dirL.shadow.mapSize.set(1024, 1024);
Object.assign(dirL.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 800 });

function clearWorld3D() {
  world.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      ['map', 'emissiveMap', 'roughnessMap'].forEach(k => { if (m[k] && m[k] !== glowTex) m[k].dispose(); });
      m.dispose();
    });
  });
  scene.remove(world);
  world = new THREE.Group();
  scene.add(world);
}

function applyEditorLighting() {
  const n = circ.night, d = !!circ.desert;
  if (n) {
    scene.fog = new THREE.FogExp2(0x230a3a, 0.0011);
    hemi.color.setHex(0x8a7cff); hemi.groundColor.setHex(0x24103e); hemi.intensity = 1.25;
    dirL.color.setHex(0x9fb4ff); dirL.intensity = 0.85; dirL.position.set(-200, 350, -100);
  } else if (d) {
    scene.fog = new THREE.FogExp2(0xe39a63, 0.00075);
    hemi.color.setHex(0xffc59a); hemi.groundColor.setHex(0x7a4a30); hemi.intensity = 0.85;
    dirL.color.setHex(0xff9a55); dirL.intensity = 1.65; dirL.position.set(circ.sun[0] * 800, circ.sun[1] * 800, circ.sun[2] * 800);
  } else {
    scene.fog = new THREE.FogExp2(0xa9cdee, (circ.fog || 0.00085) * 0.75);
    hemi.color.setHex(0xb4d4ff); hemi.groundColor.setHex(0x6b6045); hemi.intensity = 0.85;
    dirL.color.setHex(0xfff1d6); dirL.intensity = 1.3; dirL.position.set(SUN[0] * 800, SUN[1] * 800, SUN[2] * 800);
  }
  glowK = n ? 1 : d ? .55 : .22;
}

(function runStandaloneEditor() {
  loadSavedCircuits();

  const body = $('edBody');
  const cv = $('edCanvas'), ctx = cv.getContext('2d');
  const ecv = $('edElevCanvas'), ectx = ecv.getContext('2d');
  const cv3 = $('ed3dCanvas'), el3dStatus = $('ed3dStatus');
  const selLoad = $('edLoad'), inName = $('edName'), selTheme = $('edTheme'), inChip = $('edChip');
  const inX = $('edPtX'), inZ = $('edPtZ'), inY = $('edPtY'), elYVal = $('edPtYVal'), elPtIdx = $('edPtIdx');
  const elLen = $('edLen'), elCount = $('edCount'), elElevRange = $('edElevRange'), elMinR = $('edMinR'), elWarn = $('edWarn');
  const elIO = $('edIO'), btnUndo = $('edUndo'), btnRedo = $('edRedo'), btnRestore = $('edRestore');
  const chkShowWorld = $('edShowWorld'), inGlbFile = $('edGlbFile'), selGlb = $('edGlbSelect'), btnPlaceMode = $('edPlaceMode');
  const elObjCount = $('edObjCount'), elObjProps = $('edObjProps'), elObjName = $('edObjName');
  const inObjX = $('edObjX'), inObjZ = $('edObjZ'), inObjY = $('edObjY'), inObjS = $('edObjS'), inObjRot = $('edObjRot'), elObjRotVal = $('edObjRotVal');
  const linkPlay = $('edPlay');

  let curId = 'city';
  let pts = [];
  let customObjs = [];
  let liveMeshes = []; // parallel array of THREE.Group in liveCustomGroup for instant 3D feedback
  let sel = 0;
  let selObj = -1;
  let placeMode = false;
  let artifacts = { blds: [], props: [], landmarks: [] };
  let camX = 0, camZ = 0, zoom = 0.45;
  let metrics = null;
  let undoStack = [], redoStack = [];
  let dragMode = null, panStart = null, spaceHeld = false;

  // 3D Orbit Camera State
  const orb = { tx: 0, ty: 12, tz: 0, yaw: 0.6, pitch: 0.42, dist: 140, drag: null, sx: 0, sy: 0 };
  function updateOrbitCamera() {
    orb.pitch = clamp(orb.pitch, 0.04, 1.52);
    orb.dist = clamp(orb.dist, 8, 1800);
    const cp = Math.cos(orb.pitch), sp = Math.sin(orb.pitch);
    camera.position.set(
      orb.tx + Math.sin(orb.yaw) * cp * orb.dist,
      orb.ty + sp * orb.dist,
      orb.tz + Math.cos(orb.yaw) * cp * orb.dist
    );
    camera.lookAt(orb.tx, orb.ty, orb.tz);
  }
  function focus3DOn(x, y, z, dist, pitch) {
    orb.tx = x; orb.ty = y; orb.tz = z;
    if (dist !== undefined) orb.dist = dist;
    if (pitch !== undefined) orb.pitch = pitch;
    updateOrbitCamera();
  }
  function focusDriverView() {
    // Place camera at car-eye height on the track looking toward the selected GLB or selected control point
    let targetX, targetZ, targetY;
    if (selObj >= 0 && customObjs[selObj]) {
      const o = customObjs[selObj];
      targetX = o.x; targetZ = o.z; targetY = groundHeightAt(o.x, o.z) + 4;
    } else if (pts[sel]) {
      targetX = pts[sel].x; targetZ = pts[sel].z; targetY = pts[sel].y + 2;
    } else {
      targetX = px[0]; targetZ = pz[0]; targetY = elev[0] + 2;
    }
    const ni = nearestFast(targetX, targetZ);
    const back = sIdx(ni - 8);
    const camPosX = px[back], camPosZ = pz[back], camPosY = elev[back] + 2.6;
    orb.tx = targetX; orb.ty = targetY; orb.tz = targetZ;
    const dx = camPosX - targetX, dy = camPosY - targetY, dz = camPosZ - targetZ;
    orb.dist = Math.max(18, Math.hypot(dx, dy, dz));
    orb.yaw = Math.atan2(dx, dz);
    orb.pitch = clamp(Math.asin(clamp(dy / orb.dist, -0.9, 0.9)), 0.04, 1.2);
    updateOrbitCamera();
  }

  function syncSelectionRing() {
    if (selObj >= 0 && customObjs[selObj]) {
      const o = customObjs[selObj], gy = groundHeightAt(o.x, o.z);
      selRing.visible = true;
      selRing.material.color.setHex(0x2fffa0);
      selRing.position.set(o.x, gy + (o.yOff || 0) + 0.35, o.z);
      const rs = Math.max(1, (o.scale || 4) * 0.45);
      selRing.scale.set(rs, rs, rs);
    } else if (pts[sel]) {
      selRing.visible = true;
      selRing.material.color.setHex(0xff2bd6);
      selRing.position.set(pts[sel].x, pts[sel].y + 0.4, pts[sel].z);
      selRing.scale.set(1.4, 1.4, 1.4);
    } else {
      selRing.visible = false;
    }
  }

  // Live 3D custom GLB meshes (instant position/rotation/scale update without world rebuild)
  function clearLiveCustomMeshes() {
    while (liveCustomGroup.children.length) liveCustomGroup.remove(liveCustomGroup.children[0]);
    liveMeshes = [];
  }
  function updateLiveMeshTransform(idx) {
    const m = liveMeshes[idx], o = customObjs[idx];
    if (!m || !o) return;
    const s = Number(o.scale) || 1;
    const gy = groundHeightAt(o.x, o.z);
    m.position.set(o.x, gy + (Number(o.yOff) || 0), o.z);
    m.rotation.y = ((Number(o.rotY) || 0) * Math.PI) / 180;
    m.scale.set(s, s, s);
  }
  function syncAllLiveCustomMeshes() {
    clearLiveCustomMeshes();
    customObjs.forEach((o, idx) => {
      const slot = new THREE.Group();
      liveCustomGroup.add(slot);
      liveMeshes[idx] = slot;
      updateLiveMeshTransform(idx);
      loadGlbAsset(o.assetKey).then(asset => {
        if (liveMeshes[idx] !== slot) return;
        const clone = asset.scene.clone(true);
        clone.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
        slot.add(clone);
      }).catch(err => console.warn('GLB preview error:', o.assetKey, err));
    });
    syncSelectionRing();
  }

  function rebuild3DWorld() {
    const data = currentPayload(curId);
    circ = buildCircuitDef(data);
    seed = 20261020;
    worldAnim = [];
    el3dStatus.textContent = 'Reconstruindo cenário 3D…';
    setTimeout(() => {
      try {
        buildTrackData(circ);
        clearWorld3D();
        makeEnv();
        applyEditorLighting();
        buildSky();
        buildRoad();
        if (circ.night) { buildLamps(); buildCity(); } else buildMountains();
        world.traverse(o => { if (o.isInstancedMesh && o.count === 0) o.visible = false; });
        artifacts = extractWorldArtifacts();
        syncAllLiveCustomMeshes();
        render();
        el3dStatus.textContent = `3D pronto (${artifacts.blds.length} prédios, ${customObjs.length} GLBs) · Arraste esq. orbita · Dir. desloca · Scroll zoom`;
      } catch (e) {
        console.error(e);
        el3dStatus.textContent = 'Erro no preview 3D: ' + e.message;
      }
    }, 20);
  }

  const clonePts = a => a.map(p => ({ x: p.x, z: p.z, y: p.y }));
  const cloneObjs = a => a.map(o => Object.assign({}, o));
  function pushUndo() {
    undoStack.push({ pts: clonePts(pts), customObjs: cloneObjs(customObjs), sel, selObj });
    if (undoStack.length > 40) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    btnUndo.disabled = undoStack.length === 0;
    btnRedo.disabled = redoStack.length === 0;
  }

  async function refreshGlbSelectOptions() {
    const savedGlbs = await idbListGlbs();
    Array.from(selGlb.querySelectorAll('option[data-imported="1"]')).forEach(o => o.remove());
    savedGlbs.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.key;
      opt.textContent = `${item.name} [Importado]`;
      opt.dataset.imported = '1';
      selGlb.insertBefore(opt, selGlb.firstChild);
    });
  }

  function populateLoadSelect() {
    selLoad.innerHTML = '';
    const saved = readSavedMap();
    Object.values(CIRCUITS).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      const isMod = BUILTIN_IDS.includes(c.id) && !!saved[c.id];
      const isCustom = !BUILTIN_IDS.includes(c.id);
      opt.textContent = c.name + (isCustom ? ' [Custom]' : isMod ? ' [Modificado]' : '');
      selLoad.appendChild(opt);
    });
    if (CIRCUITS[curId]) selLoad.value = curId;
    linkPlay.href = './?circuit=' + encodeURIComponent(curId);
  }

  function updateRestoreButton() {
    const isBuiltin = BUILTIN_IDS.includes(curId);
    const saved = readSavedMap();
    if (isBuiltin) {
      btnRestore.textContent = 'Restaurar Original';
      btnRestore.disabled = !saved[curId];
    } else {
      btnRestore.textContent = 'Excluir Custom';
      btnRestore.disabled = false;
    }
  }

  function syncObjectFields() {
    elObjCount.textContent = `(${customObjs.length})`;
    if (selObj >= 0 && customObjs[selObj]) {
      const o = customObjs[selObj];
      elObjProps.style.display = 'grid';
      elObjName.textContent = `#${selObj + 1}: ${o.name || o.assetKey}`;
      inObjX.value = Math.round(o.x);
      inObjZ.value = Math.round(o.z);
      inObjY.value = Math.round(o.yOff || 0);
      inObjS.value = o.scale || 6;
      inObjRot.value = Math.round(o.rotY || 0);
      elObjRotVal.textContent = `${Math.round(o.rotY || 0)}°`;
    } else {
      elObjProps.style.display = 'none';
    }
    syncSelectionRing();
  }

  function setPlaceMode(on) {
    placeMode = !!on;
    btnPlaceMode.textContent = placeMode ? 'Posicionar: ON' : 'Posicionar: OFF';
    btnPlaceMode.classList.toggle('pri', placeMode);
    cv.style.cursor = placeMode ? 'copy' : 'crosshair';
  }

  function currentPayload(targetId) {
    return {
      id: targetId || curId,
      name: (inName.value || 'Circuito Custom').trim(),
      theme: selTheme.value,
      chip: inChip.value || '#19f0ff',
      pts: clonePts(pts),
      customObjects: cloneObjs(customObjs)
    };
  }

  function loadIntoEditor(id) {
    const def = CIRCUITS[id] || CIRCUITS.city;
    curId = def.id;
    pts = sampleCircuitPoints(def);
    customObjs = Array.isArray(def.customObjects) ? cloneObjs(def.customObjects) : [];
    sel = 0; selObj = -1;
    setPlaceMode(false);
    inName.value = def.name;
    selTheme.value = detectTheme(def);
    inChip.value = def.chip || '#19f0ff';
    undoStack = []; redoStack = [];
    updateHistoryButtons();
    populateLoadSelect();
    updateRestoreButton();
    recompute();
    fitView();
    syncPointFields();
    syncObjectFields();
    rebuild3DWorld();
    focus3DOn(pts[0].x, pts[0].y + 8, pts[0].z, 130, 0.35);
    render();
  }

  function createOval(theme) {
    pushUndo();
    curId = 'custom_' + Date.now().toString(36);
    pts = []; customObjs = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      pts.push({ x: Math.round(Math.cos(a) * 520), z: Math.round(Math.sin(a) * 280), y: 12 });
    }
    sel = 0; selObj = -1;
    inName.value = 'Novo Circuito';
    selTheme.value = theme || 'city';
    inChip.value = '#19f0ff';
    updateRestoreButton();
    recompute(); fitView(); syncPointFields(); syncObjectFields(); rebuild3DWorld(); render();
  }

  function recompute() {
    metrics = computeSplineMetrics(pts);
    elLen.textContent = (metrics.len / 1000).toFixed(2).replace('.', ',') + ' km';
    elCount.textContent = String(pts.length);
    elElevRange.textContent = `${Math.round(metrics.minY)}–${Math.round(metrics.maxY)} m`;
    elMinR.textContent = `${metrics.minR} m`;
    const warns = [];
    if (metrics.selfHit) warns.push('Aviso: o traçado se cruza (auto-interseção).');
    if (metrics.minR < 22) warns.push('Curva muito fechada (< 22 m).');
    if (metrics.len < 1200) warns.push('Circuito muito curto (< 1,2 km).');
    elWarn.textContent = warns.join(' ');
  }

  function syncPointFields() {
    const p = pts[sel];
    if (!p) return;
    elPtIdx.textContent = `#${sel + 1} / ${pts.length}`;
    inX.value = Math.round(p.x);
    inZ.value = Math.round(p.z);
    inY.value = Math.round(p.y);
    elYVal.textContent = `${Math.round(p.y)} m`;
    $('edDelete').disabled = pts.length <= 6;
    syncSelectionRing();
  }

  function resizeAll() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [cv, ecv]) {
      const r = c.parentElement.getBoundingClientRect();
      c.width = Math.max(1, Math.floor(r.width * dpr));
      c.height = Math.max(1, Math.floor(r.height * dpr));
      c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const r3 = cv3.parentElement.getBoundingClientRect();
    if (r3.width > 2 && r3.height > 2) {
      renderer.setSize(r3.width, r3.height, false);
      camera.aspect = r3.width / r3.height;
      camera.updateProjectionMatrix();
    }
    render();
  }

  function fitView() {
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height || !pts.length) return;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
    camX = (x0 + x1) / 2; camZ = (z0 + z1) / 2;
    zoom = Math.min(r.width / Math.max(200, x1 - x0 + 180), r.height / Math.max(200, z1 - z0 + 180)) * 0.88;
  }

  function worldToScreen(wx, wz) {
    const r = cv.parentElement.getBoundingClientRect();
    return [r.width / 2 + (wx - camX) * zoom, r.height / 2 + (wz - camZ) * zoom];
  }
  function screenToWorld(sx, sy) {
    const r = cv.parentElement.getBoundingClientRect();
    return [camX + (sx - r.width / 2) / zoom, camZ + (sy - r.height / 2) / zoom];
  }

  function render() {
    const r = cv.parentElement.getBoundingClientRect();
    const W = r.width, H = r.height;
    if (W < 4 || H < 4 || !metrics) return;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070512'; ctx.fillRect(0, 0, W, H);

    const step = zoom < 0.25 ? 250 : zoom < 0.6 ? 100 : 50;
    const [wx0, wz0] = screenToWorld(0, 0), [wx1, wz1] = screenToWorld(W, H);
    ctx.strokeStyle = 'rgba(170,150,255,0.08)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(wx0 / step) * step; x <= wx1; x += step) { const [sx] = worldToScreen(x, 0); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); }
    for (let z = Math.floor(wz0 / step) * step; z <= wz1; z += step) { const [, sy] = worldToScreen(0, z); ctx.moveTo(0, sy); ctx.lineTo(W, sy); }
    ctx.stroke();

    if (chkShowWorld.checked && artifacts) {
      ctx.fillStyle = 'rgba(72, 185, 115, 0.34)';
      for (const p of artifacts.props) {
        const [sx, sy] = worldToScreen(p.x, p.z);
        if (sx < -10 || sx > W + 10 || sy < -10 || sy > H + 10) continue;
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.5, p.r * zoom), 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(148, 134, 210, 0.32)';
      ctx.strokeStyle = 'rgba(186, 174, 245, 0.35)';
      ctx.lineWidth = 0.8;
      for (const b of artifacts.blds) {
        const [sx, sy] = worldToScreen(b.x, b.z), bw = b.w * zoom, bd = b.d * zoom;
        if (sx + bw < 0 || sx - bw > W || sy + bd < 0 || sy - bd > H) continue;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(-b.yaw);
        ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
        if (bw > 4 && bd > 4) ctx.strokeRect(-bw / 2, -bd / 2, bw, bd);
        ctx.restore();
      }
      for (const l of artifacts.landmarks) {
        const [sx, sy] = worldToScreen(l.x, l.z), lw = Math.max(5, l.w * zoom), ld = Math.max(5, l.d * zoom);
        if (sx + lw < 0 || sx - lw > W || sy + ld < 0 || sy - ld > H) continue;
        ctx.fillStyle = l.big ? 'rgba(255, 180, 46, 0.24)' : 'rgba(255, 180, 46, 0.14)';
        ctx.strokeStyle = l.big ? 'rgba(255, 180, 46, 0.78)' : 'rgba(255, 180, 46, 0.45)';
        ctx.lineWidth = l.big ? 1.5 : 1;
        ctx.fillRect(sx - lw / 2, sy - ld / 2, lw, ld); ctx.strokeRect(sx - lw / 2, sy - ld / 2, lw, ld);
      }
    }

    const sp = metrics.sp;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = Math.max(4, HALF * 2 * zoom);
    ctx.beginPath();
    for (let i = 0; i <= M; i++) { const p = sp[i % M], [sx, sy] = worldToScreen(p.x, p.z); if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy); }
    ctx.stroke();

    ctx.lineWidth = Math.max(2, 3 * zoom);
    for (let i = 0; i < M; i++) {
      const a = sp[i], b = sp[(i + 1) % M], [ax, ay] = worldToScreen(a.x, a.z), [bx, by] = worldToScreen(b.x, b.z);
      const c = metrics.curvs[i];
      ctx.strokeStyle = c > 1 / 35 ? '#ff3358' : c > 1 / 75 ? '#ffb42e' : '#19f0ff';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }

    // Start marker
    {
      const p0 = sp[0], p1 = sp[4], [x0, y0] = worldToScreen(p0.x, p0.z), [x1, y1] = worldToScreen(p1.x, p1.z);
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.atan2(y1 - y0, x1 - x0));
      ctx.fillStyle = '#fff'; ctx.fillRect(-2, -10, 4, 20);
      ctx.fillStyle = '#ff2bd6'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(5, -6); ctx.lineTo(5, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // 3D camera position indicator on 2D map
    {
      const [cx2, cy2] = worldToScreen(camera.position.x, camera.position.z);
      const [tx2, ty2] = worldToScreen(orb.tx, orb.tz);
      ctx.strokeStyle = 'rgba(255,180,46,0.45)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(cx2, cy2); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ffb42e'; ctx.beginPath(); ctx.arc(cx2, cy2, 4, 0, Math.PI * 2); ctx.fill();
    }

    // Custom GLB objects
    customObjs.forEach((o, idx) => {
      const [sx, sy] = worldToScreen(o.x, o.z), isSel = idx === selObj;
      const sz = Math.max(10, (o.scale || 6) * 3.2 * zoom);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-((o.rotY || 0) * Math.PI) / 180);
      ctx.fillStyle = isSel ? 'rgba(47, 255, 160, 0.5)' : 'rgba(47, 210, 140, 0.32)';
      ctx.strokeStyle = isSel ? '#ffffff' : '#2fffa0';
      ctx.lineWidth = isSel ? 2.5 : 1.6;
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz); ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.fillStyle = isSel ? '#fff' : '#2fffa0';
      ctx.beginPath(); ctx.moveTo(0, sz / 2 + 6); ctx.lineTo(-4, sz / 2); ctx.lineTo(4, sz / 2); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = isSel ? '#fff' : '#8ef7c8'; ctx.font = '600 11px Rajdhani, sans-serif';
      ctx.fillText(o.name || 'GLB', sx + sz / 2 + 4, sy + 3);
    });

    // Control handles
    const dense = pts.length > 60;
    pts.forEach((p, idx) => {
      const [sx, sy] = worldToScreen(p.x, p.z);
      const isSel = idx === sel && selObj < 0, isStart = idx === 0;
      const rad = isSel ? 7 : dense ? 4 : 5.5;
      ctx.fillStyle = isSel ? '#ff2bd6' : isStart ? '#ffb42e' : '#0b081b';
      ctx.strokeStyle = isSel ? '#ffffff' : isStart ? '#fff' : '#19f0ff';
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    renderElevation();
  }

  function renderElevation() {
    const r = ecv.parentElement.getBoundingClientRect();
    const W = r.width, H = r.height;
    if (W < 4 || H < 4 || !pts.length) return;
    ectx.clearRect(0, 0, W, H);
    const padL = 32, padR = 14, padT = 22, padB = 14, gw = W - padL - padR, gh = H - padT - padB;
    const maxH = Math.max(120, Math.ceil(metrics.maxY / 20) * 20);
    ectx.strokeStyle = 'rgba(170,150,255,0.12)'; ectx.fillStyle = 'rgba(141,132,184,0.8)'; ectx.font = '600 10px Rajdhani, sans-serif';
    for (const v of [0, maxH / 2, maxH]) {
      const y = padT + gh * (1 - v / maxH);
      ectx.beginPath(); ectx.moveTo(padL, y); ectx.lineTo(W - padR, y); ectx.stroke();
      ectx.fillText(`${Math.round(v)}m`, 4, y + 3);
    }
    const elevFn = buildSmoothElevFn(pts), S = 180;
    ectx.beginPath();
    for (let k = 0; k <= S; k++) {
      const u = k / S, x = padL + u * gw, y = padT + gh * (1 - clamp(elevFn(u), 0, maxH) / maxH);
      if (k === 0) ectx.moveTo(x, y); else ectx.lineTo(x, y);
    }
    ectx.lineTo(padL + gw, padT + gh); ectx.lineTo(padL, padT + gh); ectx.closePath();
    ectx.fillStyle = 'rgba(25,240,255,0.16)'; ectx.fill();
    ectx.beginPath();
    for (let k = 0; k <= S; k++) {
      const u = k / S, x = padL + u * gw, y = padT + gh * (1 - clamp(elevFn(u), 0, maxH) / maxH);
      if (k === 0) ectx.moveTo(x, y); else ectx.lineTo(x, y);
    }
    ectx.strokeStyle = '#19f0ff'; ectx.lineWidth = 2; ectx.stroke();
    let totalL = 0; const cumU = [0];
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; totalL += Math.hypot(b.x - a.x, b.z - a.z) || 1; cumU.push(totalL); }
    pts.forEach((p, i) => {
      const x = padL + (cumU[i] / totalL) * gw, y = padT + gh * (1 - clamp(p.y, 0, maxH) / maxH);
      ectx.fillStyle = i === sel ? '#ff2bd6' : '#fff';
      ectx.beginPath(); ectx.arc(x, y, i === sel ? 5 : 2.5, 0, Math.PI * 2); ectx.fill();
    });
  }

  // 2D Pointer interactions
  function findHitPoint(sx, sy) {
    let best = -1, bestD = 14;
    pts.forEach((p, i) => { const [pxs, pys] = worldToScreen(p.x, p.z); const d = Math.hypot(pxs - sx, pys - sy); if (d < bestD) { bestD = d; best = i; } });
    return best;
  }
  function findHitObject(sx, sy) {
    let best = -1, bestD = 18;
    customObjs.forEach((o, i) => { const [ox, oy] = worldToScreen(o.x, o.z); const d = Math.hypot(ox - sx, oy - sy); if (d < bestD) { bestD = d; best = i; } });
    return best;
  }
  function findInsertIndex(wx, wz) {
    let bestI = 0, bestD = 1e18;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = clamp(((wx - a.x) * dx + (wz - a.z) * dz) / l2, 0, 1);
      const d = Math.hypot(wx - (a.x + dx * t), wz - (a.z + dz * t));
      if (d < bestD) { bestD = d; bestI = i; }
    }
    return { idx: bestI, dist: bestD };
  }

  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    cv.setPointerCapture(e.pointerId);
    if (e.button === 1 || spaceHeld) { dragMode = 'pan'; panStart = { sx, sy, camX, camZ }; return; }
    const [wx, wz] = screenToWorld(sx, sy);
    if (placeMode && e.button === 0) {
      const assetKey = selGlb.value;
      const optLabel = selGlb.options[selGlb.selectedIndex] ? selGlb.options[selGlb.selectedIndex].textContent.replace(/\s*\[.*?\]\s*|\s*\(projeto\)\s*/g, '') : 'GLB';
      pushUndo();
      customObjs.push({ assetKey, name: optLabel, x: Math.round(wx), z: Math.round(wz), yOff: 0, rotY: 0, scale: 6 });
      selObj = customObjs.length - 1; dragMode = 'obj';
      syncAllLiveCustomMeshes();
      syncObjectFields();
      focus3DOn(wx, groundHeightAt(wx, wz) + 6, wz, 75, 0.32);
      render();
      return;
    }
    const hitObj = findHitObject(sx, sy);
    if (hitObj >= 0) {
      if (e.button === 2) { pushUndo(); customObjs.splice(hitObj, 1); selObj = -1; syncAllLiveCustomMeshes(); syncObjectFields(); render(); return; }
      selObj = hitObj; dragMode = 'obj'; pushUndo(); syncObjectFields();
      const o = customObjs[selObj]; focus3DOn(o.x, groundHeightAt(o.x, o.z) + 6, o.z);
      render(); return;
    }
    const hit = findHitPoint(sx, sy);
    if (e.button === 2) {
      if (hit >= 0 && pts.length > 6) { pushUndo(); pts.splice(hit, 1); sel = Math.min(sel, pts.length - 1); recompute(); syncPointFields(); render(); }
      return;
    }
    if (hit >= 0) {
      selObj = -1; sel = hit; dragMode = 'pt'; pushUndo(); syncPointFields(); syncObjectFields();
      focus3DOn(pts[sel].x, pts[sel].y + 6, pts[sel].z);
      render(); return;
    }
    const ins = findInsertIndex(wx, wz);
    if (ins.dist * zoom < 18) {
      pushUndo();
      const a = pts[ins.idx], b = pts[(ins.idx + 1) % pts.length];
      pts.splice(ins.idx + 1, 0, { x: Math.round(wx), z: Math.round(wz), y: Math.round((a.y + b.y) / 2) });
      selObj = -1; sel = ins.idx + 1; dragMode = 'pt'; recompute(); syncPointFields(); syncObjectFields(); render();
    } else {
      selObj = -1; syncObjectFields(); dragMode = 'pan'; panStart = { sx, sy, camX, camZ }; render();
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!dragMode) return;
    const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    if (dragMode === 'pan' && panStart) {
      camX = panStart.camX - (sx - panStart.sx) / zoom; camZ = panStart.camZ - (sy - panStart.sy) / zoom; render();
    } else if (dragMode === 'pt') {
      const [wx, wz] = screenToWorld(sx, sy);
      pts[sel].x = Math.round(wx); pts[sel].z = Math.round(wz);
      recompute(); syncPointFields(); render();
    } else if (dragMode === 'obj' && selObj >= 0 && customObjs[selObj]) {
      const [wx, wz] = screenToWorld(sx, sy);
      customObjs[selObj].x = Math.round(wx); customObjs[selObj].z = Math.round(wz);
      updateLiveMeshTransform(selObj); syncObjectFields(); render();
    }
  });
  cv.addEventListener('pointerup', () => { dragMode = null; panStart = null; });
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = cv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const [wx, wz] = screenToWorld(sx, sy);
    zoom = clamp(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), 0.08, 3.5);
    const [wx2, wz2] = screenToWorld(sx, sy);
    camX += wx - wx2; camZ += wz - wz2; render();
  }, { passive: false });

  // Elevation strip pointer events
  function handleElevPointer(e, isDown) {
    const rect = ecv.getBoundingClientRect(), sx = e.clientX - rect.left, sy = e.clientY - rect.top;
    const padL = 32, padR = 14, padT = 22, padB = 14, gw = rect.width - padL - padR, gh = rect.height - padT - padB;
    const maxH = Math.max(120, Math.ceil(metrics.maxY / 20) * 20);
    if (isDown) {
      const u = clamp((sx - padL) / gw, 0, 1);
      let totalL = 0, bestI = 0, bestD = 1e9; const cum = [0];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; totalL += Math.hypot(b.x - a.x, b.z - a.z) || 1; cum.push(totalL); }
      for (let i = 0; i < pts.length; i++) { const d = Math.abs(cum[i] / totalL - u); if (d < bestD) { bestD = d; bestI = i; } }
      sel = bestI; pushUndo(); dragMode = 'elev';
    }
    if (dragMode === 'elev') {
      pts[sel].y = Math.round(clamp(1 - (sy - padT) / gh, 0, 1) * maxH);
      recompute(); syncPointFields(); render();
    }
  }
  ecv.addEventListener('pointerdown', e => { ecv.setPointerCapture(e.pointerId); handleElevPointer(e, true); });
  ecv.addEventListener('pointermove', e => { if (dragMode === 'elev') handleElevPointer(e, false); });
  ecv.addEventListener('pointerup', () => { if (dragMode === 'elev') dragMode = null; });

  // 3D Orbit Canvas Pointer Events
  cv3.addEventListener('contextmenu', e => e.preventDefault());
  cv3.addEventListener('pointerdown', e => {
    cv3.setPointerCapture(e.pointerId);
    orb.drag = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
    orb.sx = e.clientX; orb.sy = e.clientY;
  });
  cv3.addEventListener('pointermove', e => {
    if (!orb.drag) return;
    const dx = e.clientX - orb.sx, dy = e.clientY - orb.sy;
    orb.sx = e.clientX; orb.sy = e.clientY;
    if (orb.drag === 'orbit') {
      orb.yaw -= dx * 0.007; orb.pitch += dy * 0.007;
    } else {
      const panSpd = orb.dist * 0.0018;
      const rx = Math.cos(orb.yaw), rz = -Math.sin(orb.yaw);
      const fx = Math.sin(orb.yaw), fz = Math.cos(orb.yaw);
      orb.tx -= (dx * rx + dy * fx) * panSpd;
      orb.tz -= (dx * rz + dy * fz) * panSpd;
    }
    updateOrbitCamera();
    render();
  });
  cv3.addEventListener('pointerup', () => { orb.drag = null; });
  cv3.addEventListener('wheel', e => {
    e.preventDefault();
    orb.dist *= e.deltaY > 0 ? 1.14 : 1 / 1.14;
    updateOrbitCamera(); render();
  }, { passive: false });

  // 3D Camera Preset Buttons
  $('camDriver').addEventListener('click', () => { focusDriverView(); render(); });
  $('camFocusObj').addEventListener('click', () => {
    const o = customObjs[selObj] || customObjs[0];
    if (o) { focus3DOn(o.x, groundHeightAt(o.x, o.z) + 6, o.z, 55, 0.28); render(); }
  });
  $('camFocusPt').addEventListener('click', () => {
    const p = pts[sel] || pts[0];
    if (p) { focus3DOn(p.x, p.y + 6, p.z, 90, 0.35); render(); }
  });
  $('camAerial').addEventListener('click', () => { focus3DOn(camX, 20, camZ, 680, 1.15); render(); });

  // View mode switching (2D+3D / 2D / 3D)
  function setViewMode(mode) {
    body.classList.remove('mode-2d', 'mode-3d');
    if (mode === '2d') body.classList.add('mode-2d');
    if (mode === '3d') body.classList.add('mode-3d');
    $('edModeSplit').classList.toggle('on', mode === 'split');
    $('edMode2D').classList.toggle('on', mode === '2d');
    $('edMode3D').classList.toggle('on', mode === '3d');
    resizeAll();
  }
  $('edModeSplit').addEventListener('click', () => setViewMode('split'));
  $('edMode2D').addEventListener('click', () => setViewMode('2d'));
  $('edMode3D').addEventListener('click', () => setViewMode('3d'));

  // GLB Import & Live Object Controls
  inGlbFile.addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const key = 'idb:' + Date.now().toString(36) + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const baseName = file.name.replace(/\.(glb|gltf)$/i, '');
      await idbPutGlb(key, baseName, buf);
      await loadGlbAsset(key);
      await refreshGlbSelectOptions();
      selGlb.value = key;
      setPlaceMode(true);
      elWarn.textContent = `Asset "${baseName}" importado! Clique no mapa 2D para posicionar na pista.`;
    } catch (err) {
      elWarn.textContent = 'Erro ao importar GLB: ' + (err && err.message ? err.message : err);
    }
    inGlbFile.value = '';
  });
  btnPlaceMode.addEventListener('click', () => setPlaceMode(!placeMode));
  chkShowWorld.addEventListener('change', () => render());

  inObjX.addEventListener('change', () => { if (selObj >= 0) { pushUndo(); customObjs[selObj].x = Number(inObjX.value) || 0; updateLiveMeshTransform(selObj); syncSelectionRing(); render(); } });
  inObjZ.addEventListener('change', () => { if (selObj >= 0) { pushUndo(); customObjs[selObj].z = Number(inObjZ.value) || 0; updateLiveMeshTransform(selObj); syncSelectionRing(); render(); } });
  inObjY.addEventListener('change', () => { if (selObj >= 0) { pushUndo(); customObjs[selObj].yOff = Number(inObjY.value) || 0; updateLiveMeshTransform(selObj); syncSelectionRing(); } });
  inObjS.addEventListener('change', () => { if (selObj >= 0) { pushUndo(); customObjs[selObj].scale = clamp(Number(inObjS.value) || 1, 0.1, 50); updateLiveMeshTransform(selObj); syncSelectionRing(); render(); } });
  inObjRot.addEventListener('pointerdown', () => { if (selObj >= 0) pushUndo(); });
  inObjRot.addEventListener('input', () => {
    if (selObj < 0) return;
    customObjs[selObj].rotY = Number(inObjRot.value) || 0;
    elObjRotVal.textContent = `${customObjs[selObj].rotY}°`;
    updateLiveMeshTransform(selObj); render();
  });
  $('edObjDup').addEventListener('click', () => {
    if (selObj < 0) return;
    pushUndo();
    const c = Object.assign({}, customObjs[selObj]); c.x += 16; c.z += 16;
    customObjs.push(c); selObj = customObjs.length - 1;
    syncAllLiveCustomMeshes(); syncObjectFields(); render();
  });
  $('edObjDel').addEventListener('click', () => {
    if (selObj < 0) return;
    pushUndo(); customObjs.splice(selObj, 1); selObj = -1;
    syncAllLiveCustomMeshes(); syncObjectFields(); render();
  });

  // Circuit & Track Controls
  selLoad.addEventListener('change', () => loadIntoEditor(selLoad.value));
  selTheme.addEventListener('change', () => rebuild3DWorld());
  $('edNew').addEventListener('click', () => createOval(selTheme.value));
  $('edFit').addEventListener('click', () => { fitView(); render(); });
  $('edRebuild3D').addEventListener('click', () => rebuild3DWorld());

  btnUndo.addEventListener('click', () => {
    if (!undoStack.length) return;
    redoStack.push({ pts: clonePts(pts), customObjs: cloneObjs(customObjs), sel, selObj });
    const prev = undoStack.pop(); pts = prev.pts; customObjs = prev.customObjs || [];
    sel = Math.min(prev.sel, pts.length - 1); selObj = prev.selObj < customObjs.length ? prev.selObj : -1;
    updateHistoryButtons(); recompute(); syncAllLiveCustomMeshes(); syncPointFields(); syncObjectFields(); render();
  });
  btnRedo.addEventListener('click', () => {
    if (!redoStack.length) return;
    undoStack.push({ pts: clonePts(pts), customObjs: cloneObjs(customObjs), sel, selObj });
    const next = redoStack.pop(); pts = next.pts; customObjs = next.customObjs || [];
    sel = Math.min(next.sel, pts.length - 1); selObj = next.selObj < customObjs.length ? next.selObj : -1;
    updateHistoryButtons(); recompute(); syncAllLiveCustomMeshes(); syncPointFields(); syncObjectFields(); render();
  });

  inX.addEventListener('change', () => { pushUndo(); pts[sel].x = Number(inX.value) || 0; recompute(); syncSelectionRing(); render(); });
  inZ.addEventListener('change', () => { pushUndo(); pts[sel].z = Number(inZ.value) || 0; recompute(); syncSelectionRing(); render(); });
  inY.addEventListener('input', () => { pts[sel].y = Number(inY.value) || 0; elYVal.textContent = `${pts[sel].y} m`; recompute(); syncSelectionRing(); render(); });
  inY.addEventListener('pointerdown', () => pushUndo());

  $('edInsert').addEventListener('click', () => {
    pushUndo();
    const a = pts[sel], b = pts[(sel + 1) % pts.length];
    pts.splice(sel + 1, 0, { x: Math.round((a.x + b.x) / 2), z: Math.round((a.z + b.z) / 2), y: Math.round((a.y + b.y) / 2) });
    sel = sel + 1; recompute(); syncPointFields(); render();
  });
  $('edDelete').addEventListener('click', () => {
    if (pts.length <= 6) return;
    pushUndo(); pts.splice(sel, 1); sel = Math.min(sel, pts.length - 1); recompute(); syncPointFields(); render();
  });
  $('edSmoothXZ').addEventListener('click', () => {
    pushUndo();
    const n = pts.length, out = clonePts(pts);
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      out[i].x = Math.round(p1.x * .5 + (p0.x + p2.x) * .25); out[i].z = Math.round(p1.z * .5 + (p0.z + p2.z) * .25);
    }
    pts = out; recompute(); syncPointFields(); render();
  });
  $('edSmoothY').addEventListener('click', () => {
    pushUndo();
    const n = pts.length, out = clonePts(pts);
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      out[i].y = Math.round((p1.y * .5 + (p0.y + p2.y) * .25) * 10) / 10;
    }
    pts = out; recompute(); syncPointFields(); render();
  });
  $('edSimplify').addEventListener('click', () => {
    if (pts.length < 12) return;
    pushUndo(); pts = pts.filter((_, i) => i % 2 === 0); sel = Math.min(sel, pts.length - 1);
    recompute(); syncPointFields(); render();
  });
  $('edReverse').addEventListener('click', () => {
    pushUndo(); pts.reverse(); sel = (pts.length - 1) - sel; recompute(); syncPointFields(); render();
  });

  function saveCircuit(asNew) {
    const id = asNew ? ('custom_' + Date.now().toString(36)) : curId;
    curId = id;
    const data = currentPayload(id);
    CIRCUITS[id] = buildCircuitDef(data);
    const saved = readSavedMap(); saved[id] = data; writeSavedMap(saved);
    populateLoadSelect(); updateRestoreButton();
    elWarn.textContent = `Circuito "${data.name}" salvo!`;
  }
  $('edSave').addEventListener('click', () => { saveCircuit(false); rebuild3DWorld(); });
  $('edSaveNew').addEventListener('click', () => saveCircuit(true));
  linkPlay.addEventListener('click', () => saveCircuit(false));

  btnRestore.addEventListener('click', () => {
    const saved = readSavedMap();
    if (BUILTIN_IDS.includes(curId)) {
      delete saved[curId]; writeSavedMap(saved);
      CIRCUITS[curId] = BUILTIN_SNAPSHOT[curId];
      loadIntoEditor(curId);
    } else {
      delete saved[curId]; writeSavedMap(saved);
      delete CIRCUITS[curId];
      loadIntoEditor('city');
    }
  });

  $('edExportJSON').addEventListener('click', () => { elIO.value = JSON.stringify(currentPayload(curId)); elIO.select(); });
  $('edExportJS').addEventListener('click', () => {
    const d = currentPayload(curId);
    const ptsStr = d.pts.map(p => `[${Math.round(p.x)},${Math.round(p.z)}]`).join(',');
    const elevStr = d.pts.map((p, i) => `[${(i / d.pts.length).toFixed(3)},${Math.round(p.y)}]`).join(',');
    elIO.value = `// ${d.name} (${d.theme})\nconst CUSTOM_PTS = [${ptsStr}];\nconst CUSTOM_ELEV = [${elevStr}];\nconst CUSTOM_OBJS = ${JSON.stringify(d.customObjects || [])};`;
    elIO.select();
  });
  $('edCopy').addEventListener('click', () => {
    if (!elIO.value) return;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(elIO.value).catch(() => {});
    else { elIO.select(); document.execCommand('copy'); }
  });
  $('edImport').addEventListener('click', () => {
    try {
      const data = JSON.parse(elIO.value);
      if (!data || !Array.isArray(data.pts) || data.pts.length < 6) throw new Error('JSON precisa de "pts" com ao menos 6 pontos.');
      pushUndo();
      if (data.name) inName.value = String(data.name).slice(0, 32);
      if (data.theme && THEME_LABELS[data.theme]) selTheme.value = data.theme;
      if (data.chip) inChip.value = data.chip;
      pts = data.pts.map(p => ({ x: Number(p.x) || 0, z: Number(p.z) || 0, y: Number(p.y) || 0 }));
      customObjs = Array.isArray(data.customObjects) ? cloneObjs(data.customObjects) : [];
      sel = 0; selObj = -1; recompute(); fitView(); syncPointFields(); syncObjectFields(); rebuild3DWorld(); render();
    } catch (err) {
      elWarn.textContent = 'Erro ao importar JSON: ' + err.message;
    }
  });

  addEventListener('keydown', e => {
    if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') { spaceHeld = true; e.preventDefault(); }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); btnUndo.click(); }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') { e.preventDefault(); btnRedo.click(); }
    if ((e.code === 'Delete' || e.code === 'Backspace') && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
      e.preventDefault(); if (selObj >= 0) $('edObjDel').click(); else $('edDelete').click();
    }
  });
  addEventListener('keyup', e => { if (e.code === 'Space') spaceHeld = false; });
  addEventListener('resize', resizeAll);

  // 3D animation loop
  let lastT = performance.now();
  function animate3D(now) {
    requestAnimationFrame(animate3D);
    const dt = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
    worldAnim.forEach(fn => fn(dt));
    renderer.render(scene, camera);
  }

  // Boot
  (async () => {
    await refreshGlbSelectOptions();
    resizeAll();
    const qId = new URLSearchParams(location.search).get('circuit');
    loadIntoEditor(qId && CIRCUITS[qId] ? qId : 'city');
    requestAnimationFrame(animate3D);
  })();
})();
