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
const SL = 230, slData = [];
const slGeo = new THREE.BufferGeometry();
const slPos = new Float32Array(SL * 6);
slGeo.setAttribute('position', new THREE.BufferAttribute(slPos, 3));
const slMat = new THREE.LineBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
const slMesh = new THREE.LineSegments(slGeo, slMat);
slMesh.frustumCulled = false;

function resetLine(l, far) {
  let x, y;
  do { x = (Math.random() - .5) * 26; y = (Math.random() - .5) * 14; } while (Math.abs(x) < 3 && Math.abs(y) < 2.2);
  l.x = x; l.y = y; l.z = far ? -(8 + Math.random() * 80) : -90;
}
for (let i = 0; i < SL; i++) { const l = {}; resetLine(l, true); slData.push(l); }

function updateSpeedLines(dt) {
  const v = player.speed, op = clamp((v - 16) / 34, 0, 1) * .7 + (player.nitroOn ? .3 : 0);
  slMat.opacity += (op - slMat.opacity) * Math.min(1, dt * 6);
  const len = 1.5 + v * .09;
  for (let i = 0; i < SL; i++) {
    const l = slData[i]; l.z += v * dt * 1.7;
    if (l.z > -2) resetLine(l, false);
    slPos[i * 6] = l.x; slPos[i * 6 + 1] = l.y; slPos[i * 6 + 2] = l.z;
    slPos[i * 6 + 3] = l.x; slPos[i * 6 + 4] = l.y; slPos[i * 6 + 5] = l.z - len;
  }
  slGeo.attributes.position.needsUpdate = true;
}

function initParticles(scene, camera) {
  if (scene && pMesh && !pMesh.parent) scene.add(pMesh);
  if (camera && slMesh && !slMesh.parent) camera.add(slMesh);
}
