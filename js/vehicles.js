'use strict';

/* ======================= cars ======================= */
/* ---------- 3D low-poly vehicle models (Kenney Car Kit CC0 + custom shader decals) ---------- */
let CG = null;
let playerModelIdx = 0;

// The source wheels are oval and have a rim on only one side. Build one
// round assembly per style, in axle-local space (+X faces outwards).
function wheelProfile(profile, segments = 32) {
  return new THREE.LatheGeometry(profile.map(([r, x]) => new THREE.Vector2(r, x)), segments)
    .rotateZ(-Math.PI / 2);
}

function makeAlloy(spokes) {
  const pieces = [
    wheelProfile([[.62, -.4], [.71, -.4], [.73, .38], [.71, .45], [.65, .45], [.62, .37], [.62, -.4]]),
    new THREE.CylinderGeometry(.18, .22, .16, 12).rotateZ(-Math.PI / 2).translate(.37, 0, 0)
  ];
  for (let i = 0; i < spokes; i++) {
    const angle = i * Math.PI * 2 / spokes;
    for (const side of [-1, 1]) {
      const spoke = new THREE.BoxGeometry(.085, .54, .072)
        .translate(0, .27, 0).rotateX(side * .21).translate(.365, .14, side * .035);
      pieces.push(spoke.rotateX(angle));
    }
  }
  // Batch the lip, hub and split spokes into one draw per wheel.
  const positions = [], normals = [];
  for (const piece of pieces) {
    const g = piece.toNonIndexed();
    positions.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
  }
  const alloy = new THREE.BufferGeometry();
  alloy.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  alloy.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return alloy;
}

function tyreTexture() {
  return canvasTex(512, 128, g => {
    g.fillStyle = '#24262b'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#363739'; g.fillRect(0, 40, 512, 48);
    g.strokeStyle = '#0c0d10'; g.lineWidth = 2;
    for (let x = -16; x < 528; x += 16) {
      g.beginPath(); g.moveTo(x, 36); g.lineTo(x + 10, 64); g.lineTo(x, 92); g.stroke();
    }
    g.fillStyle = '#565960';
    for (const y of [48, 59, 69, 80]) g.fillRect(0, y, 512, 1);
    g.fillStyle = '#101115';
    for (const y of [49, 60, 70, 81]) g.fillRect(0, y, 512, 2);
    g.fillStyle = '#47494c';
    for (const y of [15, 28, 99, 112]) g.fillRect(0, y, 512, 1);
    for (let x = 0; x < 512; x += 128) {
      for (let j = 0; j < 5; j++) g.fillRect(x + 4 * j, 18, 2, 7);
    }
  }, true);
}

function rotorTexture() {
  return canvasTex(128, 128, g => {
    g.fillStyle = '#767c86'; g.fillRect(0, 0, 128, 128);
    g.translate(64, 64);
    g.strokeStyle = '#565c66';
    for (let r = 24; r < 64; r += 4) {
      g.beginPath(); g.arc(0, 0, r, 0, 2 * Math.PI); g.stroke();
    }
    g.fillStyle = '#161922';
    for (let i = 0; i < 18; i++) {
      g.rotate(Math.PI / 9);
      for (const r of [41, 53]) { g.beginPath(); g.arc(r, 0, 2.6, 0, 2 * Math.PI); g.fill(); }
    }
  });
}

// The packed UVs come from several source atlases. Reserve the top 3/4 of
// the livery for the hood/roof/trunk and the bottom quarter for the flanks.
function mapBody(geo, bounds) {
  const { position: p, uv, normal } = geo.attributes;
  const { min, max } = bounds;
  for (let i = 0; i < p.count; i += 3) {
    const flank = Math.abs(normal.getX(i) + normal.getX(i + 1) + normal.getX(i + 2)) > 2;
    for (let j = i; j < i + 3; j++) {
      const x = (p.getX(j) - min.x) / (max.x - min.x);
      const z = (p.getZ(j) - min.z) / (max.z - min.z);
      if (flank) uv.setXY(j, z, .01 + .22 * clamp((p.getY(j) - min.y) / (max.y - min.y), 0, 1));
      else uv.setXY(j, x, .26 + .73 * z);
    }
  }
}

// Map each lamp pair independently so the LED pattern follows its housing.
function mapLens(geo, front, continuous = false) {
  const { position: p, uv } = geo.attributes;
  let x0 = Infinity, x1 = 0, y0 = Infinity, y1 = 0;
  for (let i = 0; i < p.count; i++) {
    if ((p.getZ(i) > 0) !== front) continue;
    const x = Math.abs(p.getX(i)), y = p.getY(i);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  for (let i = 0; i < p.count; i++) {
    const u = continuous ? .5 + p.getX(i) / (2 * x1) : (Math.abs(p.getX(i)) - x0) / Math.max(.01, x1 - x0);
    uv.setXY(i, u,
      (p.getY(i) - y0) / Math.max(.01, y1 - y0));
  }
}

const headLens = canvasTex(128, 64, g => {
  g.fillStyle = '#080c11'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#bfe6ff'; g.fillRect(4, 5, 118, 7); g.fillRect(116, 10, 6, 46);
  for (const x of [28, 65, 97]) {
    const lens = g.createRadialGradient(x, 35, 3, x, 35, 18);
    lens.addColorStop(0, '#ffffff'); lens.addColorStop(.55, '#75bfff');
    lens.addColorStop(.82, '#192836'); lens.addColorStop(1, '#070c15');
    g.fillStyle = lens; g.fillRect(x - 17, 17, 34, 36);
  }
});
const tailLens = canvasTex(128, 64, g => {
  g.fillStyle = '#0c0e18'; g.fillRect(0, 0, 128, 64);
  g.fillStyle = '#962525'; g.fillRect(0, 6, 126, 5);
  g.fillStyle = '#ffb798';
  for (let x = 10; x < 125; x += 16) {
    g.fillRect(x, 18, 11, 16); g.fillRect(x, 40, 11, 9);
  }
});
const sedanLens = canvasTex(256, 64, g => {
  g.fillStyle = '#070c14'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#dd4050'; g.fillRect(0, 35, 256, 3);
  for (const x of [0, 188]) {
    g.fillStyle = '#ffb597';
    for (let j = 0; j < 6; j++) g.fillRect(x + 12 * j, 40, 8, 12);
    g.fillRect(x, 24, 68, 6);
  }
});
const glassTint = canvasTex(16, 128, g => {
  const tint = g.createLinearGradient(0, 0, 0, 128);
  tint.addColorStop(0, '#101e2d'); tint.addColorStop(.25, '#7192af');
  tint.addColorStop(.75, '#152133'); tint.addColorStop(1, '#080f18');
  g.fillStyle = tint; g.fillRect(0, 0, 16, 128);
});

function carGeos() {
  if (CG) return CG;
  const models = ASSETS.vehicles.map(v => {
    const parts = {};
    for (const k of Object.keys(v.parts)) {
      parts[k] = decodePartGeo(v.parts[k], 4000);
    }
    const wpos = v.wpos || [[-.68, .4, 1.08], [.68, .4, 1.08], [-.68, .4, -1.08], [.68, .4, -1.08]];
    let bb = [2.0, 1.2, 4.2];
    if (parts.paint) {
      parts.paint.computeBoundingBox();
      const b = parts.paint.boundingBox;
      mapBody(parts.paint, b);
      if (parts.headlight) mapLens(parts.headlight, true);
      if (parts.taillight) mapLens(parts.taillight, false, v.id === 'sedan-sports');
      if (parts.glass) {
        const { position, uv } = parts.glass.attributes;
        for (let i = 0; i < position.count; i++) {
          const height = (position.getY(i) - b.min.y) / (b.max.y - b.min.y);
          uv.setXY(i, .5, clamp((height - .39) * 1.85, 0, 1));
        }
      }
      bb = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
    }
    return { id: v.id, name: v.name, parts, wpos, bb };
  });

  CG = {
    models,
    tyre: wheelProfile([[.67, -.4], [.85, -.47], [.94, -.45], [1, -.34],
      [1, .34], [.94, .45], [.85, .47], [.67, .4]]),
    alloys: [5, 6, 8].map(makeAlloy),
    disc: new THREE.CylinderGeometry(.59, .59, .06, 28).rotateZ(-Math.PI / 2),
    flame: new THREE.ConeGeometry(.13, 1.6, 8).rotateX(-Math.PI / 2).translate(0, 0, -.8),
    plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    plate: new THREE.PlaneGeometry(.53, .166).rotateY(Math.PI),
    lampBar: new THREE.BoxGeometry(.34, .06, .06),
    tailBar: new THREE.BoxGeometry(.44, .065, .05),
    centerTail: new THREE.BoxGeometry(1.15, .032, .04),
    exh: wheelProfile([[.072, -.16], [.072, .06], [.053, .06], [.053, -.15], [0, -.15]], 14).rotateY(Math.PI / 2)
  };
  return CG;
}

const darkMat = new THREE.MeshStandardMaterial({ color: 0x101218, metalness: .48, roughness: .52 });
const tyreMat = new THREE.MeshStandardMaterial({ map: tyreTexture(), roughness: .9, metalness: 0 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xb7c0cd, metalness: .87, roughness: .25, envMapIntensity: 1.2 });
const discMat = new THREE.MeshStandardMaterial({ map: rotorTexture(), metalness: .63, roughness: .42 });
const plateMat = new THREE.MeshStandardMaterial({
  map: canvasTex(256, 80, g => {
    g.fillStyle = '#090d16'; g.fillRect(0, 0, 256, 80);
    g.strokeStyle = '#c7c9b6'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 70);
    g.fillStyle = '#ffcc5e'; g.textAlign = 'center';
    g.font = 'bold 52px sans-serif'; g.fillText('MIDNIGHT', 128, 59, 218);
  }), roughness: .45
});
const glassMat = new THREE.MeshStandardMaterial({ map: glassTint, metalness: .78, roughness: .115, envMapIntensity: .78 });
const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.55, 1.78, 2), map: headLens });
const flameMat = new THREE.MeshBasicMaterial({ color: 0x66c8ff, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false });
const blobTex = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,.85)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });

// Shared, prefiltered reflections. No extra scene render or cube camera per car.
let carEnvironment = null;
function setCarLighting(night, sunset) {
  const source = canvasTex(1024, 512, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    const colors = night ? ['#080a1c', '#302161', '#ae3c91', '#151024', '#040412']
      : sunset ? ['#404576', '#b9747a', '#ffcc87', '#392e36', '#120d15']
      : ['#416ca0', '#85b5df', '#f3f6ff', '#424656', '#181a23'];
    [0, .34, .49, .52, 1].forEach((t, i) => sky.addColorStop(t, colors[i]));
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      const y = 176 + 62 * Math.abs(Math.sin(x * .073));
      g.fillStyle = night ? '#090d20' : '#253349';
      g.fillRect(x, y, 31, 266 - y);
      g.fillStyle = night ? (x % 64 ? '#00cdff' : '#ff2090') : '#94a5bd';
      for (let row = y + 5; row < 248; row += 12) g.fillRect(x + 3, row, 22, 3);
    }
    for (let x = 20; x < w; x += 256) {
      g.fillStyle = night ? '#83e4ff' : '#ffffff';
      g.fillRect(x, 107, 150, 11); g.fillRect(x, 125, 150, 4);
      g.fillStyle = night ? '#fb36ad' : '#c7d5eb';
      g.fillRect(x + 80, 235, 70, 6);
    }
  });
  const old = carEnvironment;
  carEnvironment = null;
  let pm;
  try {
    pm = new THREE.PMREMGenerator(renderer);
    source.mapping = THREE.EquirectangularReflectionMapping;
    carEnvironment = pm.fromEquirectangular(source);
  } catch (e) { console.warn('Reflexos dos carros indisponíveis', e); }
  finally { if (pm) pm.dispose(); source.dispose(); }
  const env = carEnvironment ? carEnvironment.texture : scene.environment;
  glassMat.envMap = rimMat.envMap = env;
  glassMat.needsUpdate = rimMat.needsUpdate = true;
  glassMat.envMapIntensity = night ? 1.25 : .78;
  beamMat.opacity = night ? .48 : .18;
  for (const car of [player.car, ...ais.map(a => a.car)]) {
    car.paint.envMap = env;
    car.paint.needsUpdate = true;
    car.paint.envMapIntensity = night ? 1.55 : 1.1;
    car.paint.emissiveIntensity = night ? .65 : .18;
    car.headGlow.opacity = night ? .6 : sunset ? .32 : .12;
    car.beam.visible = night || sunset;
  }
  if (old) old.dispose();
}

// Twin pools taper along the road. Only the player's existing spotlight
// illuminates other meshes, keeping the light count independent of the grid.
const beamMat = new THREE.MeshBasicMaterial({
  map: canvasTex(256, 256, g => {
    for (const side of [-1, 1]) {
      for (let y = 0; y < 256; y++) {
        const t = 1 - y / 256, x = 128 + side * (49 - t * 25), r = 108 - 94 * t;
        const grad = g.createLinearGradient(x - r, 0, x + r, 0);
        grad.addColorStop(0, 'rgba(172,206,255,0)');
        grad.addColorStop(.5, 'rgba(211,233,255,' + (t * Math.min(1, (1 - t) * 12)) + ')');
        grad.addColorStop(1, 'rgba(172,206,255,0)');
        g.fillStyle = grad; g.fillRect(x - r, y, r * 2, 1);
      }
    }
  }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
});

function drawDecals(car, glowHex, stripe) {
  const ink = car.mapCanvas.getContext('2d'), glow = car.emiCanvas.getContext('2d');
  ink.fillStyle = '#ededed'; ink.fillRect(0, 0, 256, 512);
  glow.fillStyle = '#000'; glow.fillRect(0, 0, 256, 512);
  glow.fillStyle = hexCss(glowHex);
  if (stripe) {
    for (const x of [101, 133]) {
      ink.fillStyle = '#171b24'; ink.fillRect(x, 0, 22, 384);
      ink.fillStyle = '#464b57'; ink.fillRect(x + 2, 0, 2, 384);
      glow.fillRect(x === 101 ? 96 : 158, 0, 2, 384);
    }
  }
  const side = ink.createLinearGradient(0, 384, 0, 512);
  side.addColorStop(0, '#ededed'); side.addColorStop(.78, '#b8b8b8'); side.addColorStop(1, '#353a40');
  ink.fillStyle = side; ink.fillRect(0, 384, 256, 128);
  ink.fillStyle = '#1d2433'; ink.fillRect(0, 482, 256, 11);
  glow.fillRect(0, 479, 256, 2);
  for (let x = 80; x < 106; x += 10) {
    ink.beginPath(); ink.moveTo(x, 482); ink.lineTo(x - 14, 462);
    ink.lineTo(x - 8, 462); ink.lineTo(x + 6, 482); ink.fill();
  }
  car.paint.map.needsUpdate = car.paint.emissiveMap.needsUpdate = true;
}

// Optical centres in local metres, independent of bounding boxes and spoilers.
// Each pair is [lateral, height, longitudinal] for headlights and tail lights.
const optics = {
  'sedan-sports': [[.65, .87, 1.86], [.69, .86, -2.03]],
  'race-future': [[.81, .4, 2.15], [.48, .93, -2.15]],
  race: [[.65, .28, 2.1], [.48, .81, -2.1]],
  'hatchback-sports': [[.64, .74, 1.92], [.69, 1.12, -1.92]],
  police: [[.61, .7, 1.92], [.63, .86, -2.1]],
  'suv-luxury': [[.62, .89, 1.95], [.61, .92, -2.1]]
};

function populateCarModel(car, modelIdx, st) {
  const G = carGeos();
  const M = G.models[modelIdx % G.models.length] || G.models[0];
  while (car.shell.children.length) car.shell.remove(car.shell.children[0]);
  while (car.wheelGroup.children.length) car.wheelGroup.remove(car.wheelGroup.children[0]);
  car.wheels.length = 0;
  car.front.length = 0;

  car.shell.scale.set((st && st.w) || 1, (st && st.h) || 1, (st && st.l) || 1);

  car.tailMat.map = M.id === 'sedan-sports' ? sedanLens : tailLens;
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

  const [[hx, hy, hz], [tx, ty, tz]] = optics[M.id];
  const xL = M.bb[0] * .32;
  const [exY, zR] = ({
    'hatchback-sports': [.49, -2.07], police: [.49, -2.22],
    'suv-luxury': [.51, -2.04], 'sedan-sports': [.31, -2.03]
  })[M.id] || [.33, M.parts.paint.boundingBox.min.z];
  for (const s of [-1, 1]) {
    if (!M.parts.headlight) {
      const hl = new THREE.Mesh(G.lampBar, lampMat);
      hl.position.set(s * hx, hy, hz);
      hl.scale.x = .46;
      car.shell.add(hl);
    }
    if (!M.parts.taillight) {
      const tl = new THREE.Mesh(G.tailBar, car.tailMat);
      tl.position.set(s * tx, ty, tz);
      tl.scale.x = .36;
      car.shell.add(tl);
    }

    const ex = new THREE.Mesh(G.exh, rimMat);
    ex.position.set(s * (xL * .75), exY, zR - .04);
    car.shell.add(ex);

    const hg = new THREE.Sprite(car.headGlow);
    hg.scale.set(1.05, 1.05, 1);
    hg.position.set(s * hx, hy, hz + .045);
    car.shell.add(hg);

    const tg = new THREE.Sprite(car.tailGlow);
    tg.scale.set(1.45, 1.15, 1);
    tg.position.set(s * tx, ty, tz - .045);
    car.shell.add(tg);
  }
  if (!M.parts.taillight) {
    const cBar = new THREE.Mesh(G.centerTail, car.tailMat);
    cBar.position.set(0, ty, tz);
    car.shell.add(cBar);
  }
  const platePosition = {
    'sedan-sports': [.32, -2.12], 'hatchback-sports': [.44, -2.16],
    police: [.43, -2.30], 'suv-luxury': [.73, -2.11]
  }[M.id];
  if (platePosition) {
    const plate = new THREE.Mesh(G.plate, plateMat);
    plate.position.set(0, ...platePosition);
    car.shell.add(plate);
  }
  car.suspensionTravel = M.id === 'suv-luxury' ? 1.16 : M.id.startsWith('race') ? .62 : 1;
  car.radius = M.wpos[0][1];
  M.wpos.forEach(([x, y, z]) => {
    const pivot = new THREE.Group();
    const track = Math.max(Math.abs(x), M.bb[0] * .5 - .5 * y);
    pivot.position.set(Math.sign(x) * track * car.shell.scale.x, y, z * car.shell.scale.z);
    const spin = new THREE.Group();
    spin.scale.set(Math.sign(x) * y, y, y);
    const tyreMesh = new THREE.Mesh(G.tyre, tyreMat);
    const rimMesh = new THREE.Mesh(G.alloys[modelIdx % G.alloys.length], rimMat);
    const discMesh = new THREE.Mesh(G.disc, discMat);
    discMesh.position.x = .24;
    tyreMesh.castShadow = rimMesh.castShadow = true;
    spin.add(tyreMesh, rimMesh, discMesh);
    pivot.add(spin);
    car.wheelGroup.add(pivot);
    car.wheels.push(spin);
    if (z > 0) car.front.push(pivot);
  });

  if (car.flames) {
    car.flames.forEach((f, idx) => {
      f.position.set((idx === 0 ? -1 : 1) * (xL * .75), exY, zR - .1);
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
  car.mapCanvas.width = car.emiCanvas.width = 256;
  car.mapCanvas.height = car.emiCanvas.height = 512;
  const mapT = new THREE.CanvasTexture(car.mapCanvas), emiT = new THREE.CanvasTexture(car.emiCanvas);
  car.paint = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    vertexColors: true,
    map: mapT,
    emissive: 0xffffff,
    emissiveMap: emiT,
    emissiveIntensity: .85,
    metalness: .68,
    roughness: .245,
    clearcoat: 1,
    clearcoatRoughness: .13,
    envMapIntensity: 1.55
  });
  drawDecals(car, glowHex, st.stripe !== false);

  car.tailMat = new THREE.MeshBasicMaterial({ color: 0x6a0814, map: tailLens });
  car.headGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xcfe8ff, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false });
  car.tailGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff2030, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false });

  if (isPlayer) {
    car.light = new THREE.PointLight(glowHex, 1.6, 12, 2); car.light.position.set(0, .45, 0); car.group.add(car.light);
    car.spot = new THREE.SpotLight(0xdff2ff, 2.2, 120, .5, .6, 1.2);
    car.spot.position.set(0, .8, 1.5); car.spot.target.position.set(0, 0, 30);
    car.group.add(car.spot, car.spot.target);
    car.flames = [-.45, .45].map(x => { const f = new THREE.Mesh(G.flame, flameMat); f.position.set(x, .32, -2.0); f.visible = false; body.add(f); return f; });
  }

  car.beam = new THREE.Mesh(G.plane, beamMat);
  car.beam.scale.set(7.6, 1, 12);
  car.beam.position.set(0, .055, 8);
  car.group.add(car.beam);
  car.springs = { roll: 0, pitch: 0, lift: 0 };
  populateCarModel(car, modelIdx, st);

  car.glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: glowHex, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(G.plane, car.glowMat); glow.scale.set(3.4, 1, 6.0); glow.position.y = .07; car.group.add(glow);
  const blob = new THREE.Mesh(G.plane, blobMat); blob.scale.set(2.5, 1, 4.8); blob.position.y = .04; car.group.add(blob);

  scene.add(car.group);
  return car;
}

// Damped load transfer on the sprung body only. Wheel hubs stay on the road.
function updateSuspension(car, dt, speed, acceleration, lateral, steer, curb) {
  const spring = car.springs, body = car.body;
  const travel = car.suspensionTravel;
  const pitch = clamp(-acceleration * .0019, -.038, .045) * travel;
  const roll = clamp(lateral * .0026, -.059, .059) * travel;
  const turn = speed * dt / car.radius;
  const lift = curb * Math.sin(car.wheels[0].rotation.x * 1.6) * .045;
  // Keep the explicit spring stable even on a long frame.
  const steps = Math.max(1, Math.ceil(dt * 90)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    spring.roll += ((roll - body.rotation.z) * 210 - spring.roll * 20) * h;
    spring.pitch += ((pitch - body.rotation.x) * 245 - spring.pitch * 22) * h;
    spring.lift += ((lift - body.position.y) * 680 - spring.lift * 31) * h;
    body.rotation.z += spring.roll * h;
    body.rotation.x += spring.pitch * h;
    body.position.y += spring.lift * h;
  }
  for (const pivot of car.front) pivot.rotation.y = steer;
  for (const wheel of car.wheels) wheel.rotation.x += turn;
}

function brakeLights(car, on) {
  car.tailMat.color.setRGB(on ? 3 : .82, on ? .15 : .035, on ? .18 : .045);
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
