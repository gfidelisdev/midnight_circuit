'use strict';

/* ======================= particles ======================= */
const PN = 500;
const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pSize = new Float32Array(PN);
const pVel = new Float32Array(PN * 3), pBase = new Float32Array(PN * 3), pLife = new Float32Array(PN), pMax = new Float32Array(PN), pGrow = new Float32Array(PN), pS0 = new Float32Array(PN);
let pHead = 0;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3));
pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
const pMesh = new THREE.Points(pGeo, new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uScale: { value: 700 } },
  vertexShader: `uniform float uScale; attribute vec3 aCol; attribute float aSize; varying vec3 vC;
    void main(){ vC = aCol; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d); gl_FragColor = vec4(vC * a, 1.0); }`
}));
pMesh.frustumCulled = false;
for (let i = 0; i < PN; i++) pPos[i * 3 + 1] = -100;

function emit(x, y, z, vx, vy, vz, life, size, r, g, b, grow) {
  const i = pHead; pHead = (pHead + 1) % PN;
  pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
  pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
  pBase[i * 3] = r; pBase[i * 3 + 1] = g; pBase[i * 3 + 2] = b;
  pLife[i] = life; pMax[i] = life; pS0[i] = size; pGrow[i] = grow || 0; pSize[i] = size;
}

function updateParticles(dt) {
  pMesh.material.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  for (let i = 0; i < PN; i++) {
    if (pLife[i] <= 0) { pCol[i * 3] = pCol[i * 3 + 1] = pCol[i * 3 + 2] = 0; continue; }
    pLife[i] -= dt;
    const f = Math.max(0, pLife[i] / pMax[i]);
    pPos[i * 3] += pVel[i * 3] * dt; pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt; pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
    pVel[i * 3 + 1] -= 6 * dt * (pGrow[i] > 0 ? -.1 : 1);
    if (pPos[i * 3 + 1] < .05 && pGrow[i] === 0) { pPos[i * 3 + 1] = .05; pVel[i * 3 + 1] *= -.35; }
    pSize[i] = pS0[i] + pGrow[i] * (1 - f);
    pCol[i * 3] = pBase[i * 3] * f; pCol[i * 3 + 1] = pBase[i * 3 + 1] * f; pCol[i * 3 + 2] = pBase[i * 3 + 2] * f;
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.aCol.needsUpdate = true;
  pGeo.attributes.aSize.needsUpdate = true;
}

/* speed lines (camera space) */
const SL = 48, slData = [];
const slGeo = new THREE.BufferGeometry();
const slPos = new Float32Array(SL * 6);
slGeo.setAttribute('position', new THREE.BufferAttribute(slPos, 3));
const slMat = new THREE.LineBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const slMesh = new THREE.LineSegments(slGeo, slMat);
slMesh.frustumCulled = false;

// Project short streaks into the periphery at any camera FOV/aspect ratio.
// Keep the vanishing point, braking cues and car unobscured.
function resetLine(l, initial) {
  const angle = Math.random() * Math.PI * 2;
  l.x = Math.cos(angle); l.y = Math.sin(angle);
  const edge = Math.max(Math.abs(l.x), Math.abs(l.y));
  l.x /= edge; l.y /= edge;
  l.t = initial ? Math.random() : 0;
  l.rate = .7 + Math.random() * .6;
}
for (let i = 0; i < SL; i++) { const l = {}; resetLine(l, true); slData.push(l); }

function updateSpeedLines(dt) {
  const v = player.speed, intensity = sstep(28, 70, v);
  const op = intensity * .22 + (player.nitroOn ? .18 : 0);
  slMat.opacity += (op - slMat.opacity) * (1 - Math.exp(-7 * dt));
  slMesh.visible = slMat.opacity > .002;
  if (!slMesh.visible) return;
  const halfY = Math.tan(camera.fov * Math.PI / 360), halfX = halfY * camera.aspect;
  for (let i = 0; i < SL; i++) {
    const l = slData[i];
    l.t += v * dt * l.rate * .032;
    if (l.t >= 1) resetLine(l, false);
    const tail = .54 + .5 * l.t * l.t;
    const tip = tail + l.t * (.035 + intensity * .095);
    const x = l.x * halfX, y = l.y * halfY;
    slPos[i * 6] = x * tip; slPos[i * 6 + 1] = y * tip; slPos[i * 6 + 2] = -1;
    slPos[i * 6 + 3] = x * tail; slPos[i * 6 + 4] = y * tail; slPos[i * 6 + 5] = -1;
  }
  slGeo.attributes.position.needsUpdate = true;
}

function initParticles(scene, camera) {
  if (scene && pMesh && !pMesh.parent) scene.add(pMesh);
  if (camera && slMesh && !slMesh.parent) camera.add(slMesh);
}
