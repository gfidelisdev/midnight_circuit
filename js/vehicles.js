'use strict';

/* ======================= cars ======================= */
/* ---------- 3D low-poly vehicle models (Kenney Car Kit CC0 + custom shader decals) ---------- */
let CG = null;
let playerModelIdx = 0;

function carGeos() {
  if (CG) return CG;
  const models = (typeof ASSETS !== 'undefined' && ASSETS.vehicles ? ASSETS.vehicles : []).map((v, idx) => {
    const parts = {};
    for (const k of Object.keys(v.parts)) {
      parts[k] = decodePartGeo(v.parts[k], 4000);
    }
    const wheel = {
      tyre: v.wheel && v.wheel.tyre ? decodePartGeo(v.wheel.tyre, 4000) : new THREE.CylinderGeometry(.38, .38, .24, 20).rotateZ(Math.PI / 2),
      rim: v.wheel && v.wheel.rim ? decodePartGeo(v.wheel.rim, 4000) : new THREE.CylinderGeometry(.25, .25, .25, 16).rotateZ(Math.PI / 2)
    };
    const wpos = v.wpos || [[-.68, .4, 1.08], [.68, .4, 1.08], [-.68, .4, -1.08], [.68, .4, -1.08]];
    let bb = [2.0, 1.2, 4.2];
    if (parts.paint) {
      parts.paint.computeBoundingBox();
      const b = parts.paint.boundingBox;
      if (b) bb = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
    }
    return { id: v.id, name: v.name, parts, wheel, wpos, bb };
  });

  CG = {
    models,
    disc: new THREE.CylinderGeometry(.21, .21, .03, 18).rotateZ(Math.PI / 2),
    flame: new THREE.ConeGeometry(.13, 1.6, 8).rotateX(-Math.PI / 2).translate(0, 0, -.8),
    plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    lampBar: new THREE.BoxGeometry(.34, .06, .06),
    tailBar: new THREE.BoxGeometry(.44, .065, .05),
    centerTail: new THREE.BoxGeometry(1.15, .032, .04),
    exh: new THREE.CylinderGeometry(.06, .06, .22, 10).rotateX(Math.PI / 2)
  };
  return CG;
}

const darkMat = new THREE.MeshStandardMaterial({ color: 0x101218, metalness: .48, roughness: .52 });
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: .82, metalness: .1 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xdce2ef, metalness: .95, roughness: .2, envMapIntensity: 1.8 });
const discMat = new THREE.MeshStandardMaterial({ color: 0x6a6d75, metalness: .88, roughness: .42 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x05070e, metalness: .95, roughness: .05, envMapIntensity: 2.3 });
const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3, 3.2) });
const flameMat = new THREE.MeshBasicMaterial({ color: 0x66c8ff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false });
const blobTex = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,.85)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });

// paint decals: twin racing stripes (colour map) and neon pin-lines (emissive map) in planar (x, z) UV space
function drawDecals(car, glowHex, stripe) {
  const W = 128, H = 256, c1 = car.mapCanvas.getContext('2d'), c2 = car.emiCanvas.getContext('2d');
  c1.fillStyle = '#fff';
  c1.fillRect(0, 0, W, H);
  if (stripe) {
    c1.fillStyle = 'rgba(16,18,26,.88)';
    c1.fillRect(W * .5 - 10, 0, 7, H);
    c1.fillRect(W * .5 + 3, 0, 7, H);
  }
  c2.fillStyle = '#000';
  c2.fillRect(0, 0, W, H);
  c2.fillStyle = hexCss(glowHex);
  for (const u of [.06, .94, .41, .59]) c2.fillRect(u * W - 1.5, H * .08, 3, H * .84);
  car.paint.map.needsUpdate = true;
  car.paint.emissiveMap.needsUpdate = true;
}

function populateCarModel(car, modelIdx, st) {
  const G = carGeos();
  const M = G.models[modelIdx % G.models.length] || G.models[0];
  while (car.shell.children.length) car.shell.remove(car.shell.children[0]);
  while (car.wheelGroup.children.length) car.wheelGroup.remove(car.wheelGroup.children[0]);
  car.wheels.length = 0;
  car.front.length = 0;

  car.shell.scale.set((st && st.w) || 1, (st && st.h) || 1, (st && st.l) || 1);

  const matMap = {
    paint: car.paint,
    glass: glassMat,
    trim: darkMat,
    chrome: rimMat,
    headlight: lampMat,
    taillight: car.tailMat
  };
  for (const [k, geo] of Object.entries(M.parts)) {
    const mesh = new THREE.Mesh(geo, matMap[k] || car.paint);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    car.shell.add(mesh);
  }

  const zF = M.bb[2] * .485, zR = -M.bb[2] * .485;
  const xL = M.bb[0] * .32, yH = Math.max(.44, M.bb[1] * .38);

  // Ensure crisp emissive headlights, brake light strips, dual exhausts, and light halos on every model
  for (const s of [-1, 1]) {
    if (!M.parts.headlight) {
      const hl = new THREE.Mesh(G.lampBar, lampMat);
      hl.position.set(s * xL, yH * .88, zF);
      car.shell.add(hl);
    }
    const tl = new THREE.Mesh(G.tailBar, car.tailMat);
    tl.position.set(s * xL, yH * .95, zR);
    car.shell.add(tl);

    const ex = new THREE.Mesh(G.exh, rimMat);
    ex.position.set(s * (xL * .75), .28, zR - .04);
    car.shell.add(ex);

    const hg = new THREE.Sprite(car.headGlow);
    hg.scale.set(1.05, 1.05, 1);
    hg.position.set(s * xL, yH * .9, zF + .12);
    car.shell.add(hg);

    const tg = new THREE.Sprite(car.tailGlow);
    tg.scale.set(1.45, 1.15, 1);
    tg.position.set(s * xL, yH * .95, zR - .12);
    car.shell.add(tg);
  }
  const cBar = new THREE.Mesh(G.centerTail, car.tailMat);
  cBar.position.set(0, yH * .95, zR - .01);
  car.shell.add(cBar);

  // 4 detailed 3D wheels with tyres, metallic rims, and brake discs
  M.wpos.forEach(([x, y, z], k) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const spin = new THREE.Group();
    const tyreMesh = new THREE.Mesh(M.wheel.tyre, tyreMat);
    const rimMesh = new THREE.Mesh(M.wheel.rim, rimMat);
    const discMesh = new THREE.Mesh(G.disc, discMat);
    discMesh.position.x = x < 0 ? .05 : -.05;
    tyreMesh.castShadow = rimMesh.castShadow = true;
    spin.add(tyreMesh, rimMesh, discMesh);
    pivot.add(spin);
    car.wheelGroup.add(pivot);
    car.wheels.push(spin);
    // In Kenney car models, indices 0 and 1 are front-right and front-left wheels
    if (k < 2 || z > 0) car.front.push(pivot);
  });

  if (car.flames) {
    car.flames.forEach((f, idx) => {
      f.position.set((idx === 0 ? -1 : 1) * (xL * .75), .28, zR - .12);
    });
  }
}

function buildCar(paintHex, glowHex, isPlayer, style) {
  const G = carGeos(), st = style || {};
  const modelIdx = st.model != null ? st.model : (isPlayer ? playerModelIdx : 0);
  const car = { group: new THREE.Group(), wheels: [], front: [], modelIdx };
  car.group.rotation.order = 'YXZ';
  const body = new THREE.Group(); car.body = body; car.group.add(body);
  car.shell = new THREE.Group(); body.add(car.shell);
  car.wheelGroup = new THREE.Group(); car.group.add(car.wheelGroup);

  car.mapCanvas = document.createElement('canvas');
  car.emiCanvas = document.createElement('canvas');
  car.mapCanvas.width = car.emiCanvas.width = 128;
  car.mapCanvas.height = car.emiCanvas.height = 256;
  const mapT = new THREE.CanvasTexture(car.mapCanvas), emiT = new THREE.CanvasTexture(car.emiCanvas);
  car.paint = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    vertexColors: true,
    map: mapT,
    emissive: 0xffffff,
    emissiveMap: emiT,
    emissiveIntensity: .85,
    metalness: .52,
    roughness: .32,
    clearcoat: 1,
    clearcoatRoughness: .06,
    envMapIntensity: 1.55
  });
  drawDecals(car, glowHex, st.stripe !== false);

  car.tailMat = new THREE.MeshBasicMaterial({ color: 0x6a0814 });
  car.headGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xcfe8ff, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false });
  car.tailGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff2030, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false });

  if (isPlayer) {
    car.light = new THREE.PointLight(glowHex, 1.6, 12, 2); car.light.position.set(0, .45, 0); car.group.add(car.light);
    car.spot = new THREE.SpotLight(0xdff2ff, 2.2, 120, .5, .6, 1.2);
    car.spot.position.set(0, .8, 1.5); car.spot.target.position.set(0, 0, 30);
    car.group.add(car.spot, car.spot.target);
    car.flames = [-.45, .45].map(x => { const f = new THREE.Mesh(G.flame, flameMat); f.position.set(x, .32, -2.0); f.visible = false; body.add(f); return f; });
  }

  populateCarModel(car, modelIdx, st);

  car.glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: glowHex, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(G.plane, car.glowMat); glow.scale.set(3.4, 1, 6.0); glow.position.y = .07; car.group.add(glow);
  const blob = new THREE.Mesh(G.plane, blobMat); blob.scale.set(2.5, 1, 4.8); blob.position.y = .04; car.group.add(blob);

  scene.add(car.group);
  return car;
}

function brakeLights(car, on) {
  car.tailMat.color.setRGB(on ? 3 : .45, on ? .1 : .03, on ? .25 : .06);
  car.tailGlow.opacity = on ? .95 : .3;
}

function setPlayerStyle(i) {
  const s = PAINTS[i];
  player.car.paint.color.setHex(s.paint);
  player.car.glowMat.color.setHex(s.glow);
  player.car.light.color.setHex(s.glow);
  drawDecals(player.car, s.glow, true);
  document.querySelectorAll('.sw').forEach((b, k) => b.setAttribute('aria-checked', String(k === i)));
}

function setPlayerModel(i) {
  playerModelIdx = i;
  if (player && player.car) {
    player.car.modelIdx = i;
    populateCarModel(player.car, i, { stripe: true });
  }
  document.querySelectorAll('.veh').forEach((b, k) => b.setAttribute('aria-checked', String(k === i)));
}
