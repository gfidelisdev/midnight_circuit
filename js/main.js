'use strict';

/* ======================= renderer ======================= */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: false, powerPreference: 'high-performance' });
} catch (e) { fatal('Seu navegador não conseguiu iniciar o WebGL, que este jogo precisa.'); }
let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(pixelRatio);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x230a3a, 0.0016);
const camera = new THREE.PerspectiveCamera(66, 1, 0.3, 5000);
scene.add(camera);
let world = new THREE.Group(); scene.add(world);
let worldAnim = [];
const hemi = new THREE.HemisphereLight(0x8a7cff, 0x24103e, 1.15); scene.add(hemi);
const dirL = new THREE.DirectionalLight(0x9fb4ff, .7); scene.add(dirL); scene.add(dirL.target);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
dirL.shadow.mapSize.set(2048, 2048); dirL.shadow.bias = -.0004; dirL.shadow.normalBias = .35;
Object.assign(dirL.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 500 }); dirL.shadow.camera.updateProjectionMatrix();
let sunVec = new THREE.Vector3(0, 1, 0), useShadows = true;

let composer = null, bloom = null, finalPass = null, fxaaPass = null, useBloom = true;
function setupComposer() {
  if (!THREE.EffectComposer || !THREE.UnrealBloomPass || !THREE.ShaderPass || !THREE.RenderPass) return;
  composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(scene, camera));
  bloom = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.75, 0.6, 0.62);
  composer.addPass(bloom);
  finalPass = new THREE.ShaderPass({
    uniforms: { tDiffuse: { value: null }, aberr: { value: 0 }, exposure: { value: 1 }, gam: { value: .9 }, sat: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, vig: { value: .6 }, blur: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float aberr, exposure, gam, sat, vig, blur; uniform vec3 tint; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main(){
        vec2 d = vUv - 0.5; float r = dot(d, d);
        vec2 off = d * aberr * (0.4 + r * 2.0);
        vec3 c = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        float edgeBlur = blur * smoothstep(0.04, 0.32, r);
        if (edgeBlur > 0.0004) { vec3 acc = c; for (int i = 1; i < 6; i++) acc += texture2D(tDiffuse, vUv - d * edgeBlur * float(i)).rgb; c = acc / 6.0; }
        c = aces(c * exposure * tint);
        c = pow(c, vec3(gam));
        float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, sat);
        c *= 1.0 - smoothstep(0.08, 0.5, r) * vig;
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  composer.addPass(finalPass);
  if (THREE.FXAAShader) {
    fxaaPass = new THREE.ShaderPass(THREE.FXAAShader);
    composer.addPass(fxaaPass); fxaaPass.renderToScreen = true;
  } else finalPass.renderToScreen = true;
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h);
  if (composer) { composer.setPixelRatio && composer.setPixelRatio(pixelRatio); composer.setSize(w, h); if (fxaaPass) fxaaPass.material.uniforms.resolution.value.set(1 / (w * pixelRatio), 1 / (h * pixelRatio)); }
  camera.aspect = w / h; camera.updateProjectionMatrix();
}


/* ======================= main loop ======================= */
let last = 0, fpsAcc = 0, fpsN = 0, fpsT = 0;
function update(dt) {
  if (state === 'paused' || dt <= 0) return;
  if (state === 'countdown') {
    const prev = Math.ceil(countT); countT -= dt; const now = Math.ceil(countT);
    if (now !== prev && now > 0) { banner(String(now)); beep(520, .18); }
    if (countT <= 0) { state = 'race'; raceT = 0; banner('VAI!'); beep(1040, .5); }
  } else if (state === 'race') raceT += dt;
  else if (state === 'finished') raceT += 0;

  // Bound the distance travelled per physics step, even at 20 FPS.
  // Render wheels, HUD, audio and particles only once per frame.
  const steps = Math.max(1, Math.ceil(dt * 90)), step = dt / steps;
  for (let n = 0; n < steps; n++) {
    updatePlayer(step, n === steps - 1);
    for (const a of ais) { updateAI(a, step); updateAIVisual(a); }
  }
  updatePlayerVisual(dt);
  for (const a of ais) {
    const c = a.car;
    const yawRate = wrapAng(a.h - c.group.rotation.y) / dt;
    const steer = Math.atan2(2.5 * yawRate, Math.max(8, a.v));
    updateSuspension(c, dt, a.v, (a.v - a.prevV) / dt, yawRate * a.v,
      clamp(steer, -.45, .45), isCobbleZone(a.s) && a.v > 6 ? .22 : 0);
    c.group.position.set(a.x, heightAt(a.s), a.z);
    c.group.rotation.y = a.h; c.group.rotation.x = -Math.atan(slopeAt(a.s));
    brakeLights(c, a.v < a.prevV - .02); a.prevV = a.v;
  }
  updateParticles(dt); updateCamera(dt); updateSpeedLines(dt);
  if (state !== 'menu') updateHUD(dt);
  if (finalPass) finalPass.uniforms.blur.value += ((clamp((player.speed - 26) / 36, 0, 1) * .008 + (player.nitroOn ? .007 : 0)) - finalPass.uniforms.blur.value) * Math.min(1, dt * 4);
  worldAnim.forEach(f => f(dt));
  if (dirL.castShadow) { dirL.position.set(player.x + sunVec.x * 200, player.y + sunVec.y * 200, player.z + sunVec.z * 200); dirL.target.position.set(player.x, player.y, player.z); dirL.target.updateMatrixWorld(); }
  if (finalPass) finalPass.uniforms.aberr.value += ((player.nitroOn ? .006 : player.speed > 45 ? .0015 : 0) - finalPass.uniforms.aberr.value) * Math.min(1, dt * 5);
  const gi = gearInfo(player.speed);
  audioUpdate(gi.rpm, player.thr, Math.abs(player.vL), gi.g, player.curb);
}
function renderNow() { if (composer && useBloom) composer.render(); else renderer.render(scene, camera); }
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  update(dt);
  if (!window.__pause) renderNow();
  fpsAcc += dt; fpsN++; fpsT += dt;
  if (fpsT > 3) {
    const fps = fpsN / fpsAcc; fpsAcc = fpsN = fpsT = 0;
    if (fps < 26 && state !== 'menu') {
      if (useBloom && composer) { useBloom = false; toast('Desempenho baixo: bloom desligado (B reativa)'); }
      else if (pixelRatio > 1) { pixelRatio = 1; resize(); }
    }
  }
}
function toggleBloom() { if (!composer) return; useBloom = !useBloom; toast(useBloom ? 'Bloom ligado' : 'Bloom desligado'); }


function clearWorld() {
  world.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { ['map', 'emissiveMap', 'roughnessMap', 'bumpMap'].forEach(k => { if (m[k] && m[k] !== glowTex) m[k].dispose(); }); m.dispose(); });
  });
  scene.remove(world); world = new THREE.Group(); scene.add(world);
}
function applyLighting() {
  const n = circ.night, d = !!circ.desert;
  if (n) {
    scene.fog = new THREE.FogExp2(0x230a3a, 0.0016);
    hemi.color.setHex(0x8a7cff); hemi.groundColor.setHex(0x24103e); hemi.intensity = 1.15;
    dirL.color.setHex(0x9fb4ff); dirL.intensity = .7; dirL.position.set(-200, 300, -100);
  } else if (d) {
    scene.fog = new THREE.FogExp2(0xe39a63, 0.00105);
    hemi.color.setHex(0xffc59a); hemi.groundColor.setHex(0x7a4a30); hemi.intensity = .75;
    dirL.color.setHex(0xff9a55); dirL.intensity = 1.7; dirL.position.set(circ.sun[0] * 800, circ.sun[1] * 800, circ.sun[2] * 800);
  } else {
    scene.fog = new THREE.FogExp2(0xa9cdee, circ.fog || 0.00085);
    hemi.color.setHex(0xb4d4ff); hemi.groundColor.setHex(0x6b6045); hemi.intensity = .7;
    dirL.color.setHex(0xfff1d6); dirL.intensity = 1.25; dirL.position.set(SUN[0] * 800, SUN[1] * 800, SUN[2] * 800);
  }
  const sky = circ.variant;
  if (sky) {
    const overcast = sky.cloudy;
    scene.fog = new THREE.FogExp2(sky.horizon, sky.haze);
    hemi.color.setHex(sky.zenith).lerp(new THREE.Color(sky.horizon), n ? .18 : .48);
    hemi.intensity = n ? 1.18 : overcast ? .82 : .68;
    dirL.color.setHex(sky.light);
    dirL.intensity = n ? .7 : overcast ? .48 : 1.15;
  }
  if (bloom) { bloom.strength = n ? .75 : d ? .4 : .22; bloom.threshold = n ? .62 : d ? .8 : .95; bloom.radius = n ? .6 : .45; }
  if (finalPass) { const g = circ.grade; finalPass.uniforms.exposure.value = g.exp; finalPass.uniforms.gam.value = g.gam; finalPass.uniforms.sat.value = g.sat; finalPass.uniforms.tint.value.set(g.tint[0], g.tint[1], g.tint[2]); finalPass.uniforms.vig.value = g.vig; }
  glowK = n ? 1 : d ? .55 : .22;
  setCarLighting(n, d);
  sunVec.set(...(sky?.sun || circ.sun || SUN)).normalize(); dirL.castShadow = !n && useShadows;
  if (player.car) { player.car.light.intensity = n ? 1.6 : d ? .6 : .15; player.car.spot.visible = n || d; player.car.spot.intensity = n ? 2.2 : 1.1; }
  ais.forEach(a => { a.car.glowMat.opacity = .95 * glowK; });
}
// Choices persist per track for this session. The editor always uses the classic scene.
const selectedScenes = new Map();
function showSceneChoices(def, selected) {
  const options = sceneOptions(def), wrap = $('scenarios');
  wrap.hidden = !options.length;
  wrap.replaceChildren();
  ['Clássico', ...options.map(o => o.title)].forEach((title, i) => {
    const button = document.createElement('button');
    button.textContent = title;
    button.setAttribute('aria-pressed', String(i === selected));
    button.addEventListener('click', () => {
      if ($('start').disabled || i === selected) return;
      selectedScenes.set(def.id, i);
      selectCircuit(def.id, true);
    });
    wrap.appendChild(button);
  });
}
function buildWorld(id) {
  const def = CIRCUITS[id], choice = selectedScenes.get(id) || 0;
  circ = choice ? { ...def, variant: sceneOptions(def)[choice - 1], sceneIndex: choice } : def;
  seed = 20261020; worldAnim = [];
  setMusic(circ.theme || id);
  buildTrackData(circ); clearWorld(); makeEnv(); applyLighting(); buildSky(); buildRoad();
  // Change scenery distribution only after generating track geometry and paint.
  if (choice) seed = choice === 1 ? 271828 : 314159;
  if (circ.night) { buildLamps(); buildCity(); } else buildMountains();   // mountains also builds the desert
  if (typeof spawnCustomObjects === 'function') spawnCustomObjects(circ);
  world.traverse(o => { if (o.isInstancedMesh && o.count === 0) o.visible = false; if (o.name === 'road' || o.name === 'terrain' || o.isInstancedMesh) o.receiveShadow = true; if (o.isInstancedMesh) o.castShadow = true; });
  buildMap(); placeOnGrid();
  showSceneChoices(def, choice);
  document.querySelectorAll('.circ').forEach(b => b.setAttribute('aria-checked', String(b.dataset.id === id)));
  const edLink = $('openEditor');
  if (edLink) edLink.href = 'editor.html?circuit=' + encodeURIComponent(id);
}
function selectCircuit(id, force) {
  if ((!force && circ.id === id) || state !== 'menu' || $('start').disabled) return;
  const b = $('start'); b.disabled = true; b.textContent = 'Carregando…';
  setTimeout(() => {
    try { buildWorld(id); } catch (e) { console.error(e); fatal('Erro ao montar o circuito: ' + e.message); }
    b.disabled = false; b.textContent = 'Largar';
  }, 40);
}

setupMix();
$('start').addEventListener('click', startRace);
$('again').addEventListener('click', startRace);

$('pauseBtn').addEventListener('click', togglePause);
$('resume').addEventListener('click', togglePause);
$('restart').addEventListener('click', () => { $('pause').hidden = true; if (AC && AC.resume) AC.resume(); startRace(); });
$('quit').addEventListener('click', () => { $('pause').hidden = true; if (AC && AC.resume) AC.resume(); toMenu(); });
$('toMenu').addEventListener('click', toMenu);

(function swatches() {
  const wrap = $('swatches');
  PAINTS.forEach((p, i) => {
    const b = document.createElement('button'); b.className = 'sw'; b.style.setProperty('--c', p.css);
    b.setAttribute('role', 'radio'); b.setAttribute('aria-label', p.n); b.setAttribute('aria-checked', String(i === 0));
    b.addEventListener('click', () => { paintIdx = i; setPlayerStyle(i); });
    wrap.appendChild(b);
  });
})();

(function vehicleButtons() {
  const wrap = $('models');
  if (!wrap || typeof CAR_MODELS === 'undefined') return;
  CAR_MODELS.forEach((m, i) => {
    const b = document.createElement('button'); b.className = 'veh';
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === 0));
    const t1 = document.createElement('b'), t2 = document.createElement('span');
    b.title = m.tag;
    t1.textContent = m.name; t2.textContent = m.tag;
    b.appendChild(t1); b.appendChild(t2);
    b.addEventListener('click', () => setPlayerModel(i));
    wrap.appendChild(b);
  });
})();


function refreshCircuitButtons() {
  const wrap = $('circuits');
  if (!wrap) return;
  wrap.innerHTML = '';
  const activeId = circ ? circ.id : 'city';
  Object.values(CIRCUITS).forEach(c => {
    const b = document.createElement('button'); b.className = 'circ'; b.dataset.id = c.id; b.style.setProperty('--c', c.chip);
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(c.id === activeId));
    b.title = c.tag;
    const t1 = document.createElement('b'), t2 = document.createElement('span'); t1.textContent = c.name; t2.textContent = c.tag; b.appendChild(t1); b.appendChild(t2);
    b.addEventListener('click', () => selectCircuit(c.id));
    wrap.appendChild(b);
  });
}
refreshCircuitButtons();

function init() {
  try {
    if (typeof loadSavedCircuits === 'function') { loadSavedCircuits(); refreshCircuitButtons(); }
    setupComposer();
    initParticles(scene, camera);
    player.car = buildCar(PAINTS[0].paint, PAINTS[0].glow, true);
    AI_STYLE.forEach(s => { const a = { car: buildCar(s.paint, s.glow, false, s.st), glow: s.glow, s: 0, lat: 0, latT: 0, lap: -1, v: 0, top: 50, bump: 0, passT: 0, prevV: 0, x: 0, z: 0, h: 0 }; ais.push(a); });
    const qCirc = new URLSearchParams(location.search).get('circuit');
    const id = qCirc && Object.prototype.hasOwnProperty.call(CIRCUITS, qCirc) ? qCirc : 'city';
    const variant = Number(new URLSearchParams(location.search).get('scene'));
    if (sceneOptions(CIRCUITS[id])[variant - 1]) selectedScenes.set(id, variant);
    buildWorld(id);
    resize(); addEventListener('resize', resize);
    const b = $('start'); b.disabled = false; b.textContent = 'Largar';
    requestAnimationFrame(frame);
  } catch (e) {
    console.error(e); fatal('Erro ao montar a cena: ' + (e && e.message ? e.message : e));
  }
}
window.__mc = { PL, update, renderNow, setCam: f => { camOv = f; }, scene, camera, buildWorld, elev, slope, keys, player, ais, get state() { return state; }, M, curv, segLen, trackLen, startRace, px, pz, tx, tz, lapTimes };
Promise.race([
  (document.fonts && document.fonts.load ? document.fonts.load('48px "Russo One"') : Promise.resolve()),
  new Promise(r => setTimeout(r, 1500))
]).catch(() => {}).then(init);

