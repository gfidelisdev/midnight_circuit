'use strict';

// Visual variants only. Keep the editor and saved circuit definitions unchanged.
// Each pair has its own sky, lighting, fog, prop sequence and local decorations.
const circuitScenes = {
  paris: [
    { title: 'Primavera', zenith: 0x579be5, horizon: 0xffded3, light: 0xffe1c2, sun: [.68,.52,.36], haze: .0010 },
    { title: 'Outono', zenith: 0x40568d, horizon: 0xffb673, light: 0xffb065, sun: [-.62,.22,-.66], haze: .00135 }
  ],
  paz: [
    { title: 'Feira andina', zenith: 0x1649b8, horizon: 0xffcd91, light: 0xffc578, sun: [.75,.38,-.38], haze: .00065 },
    { title: 'Névoa nos Andes', zenith: 0x496680, horizon: 0xbbcdd4, light: 0xdae6f8, sun: [-.3,.78,.42], haze: .00155, cloudy: true }
  ],
  city: [
    { title: 'Lua azul', zenith: 0x010321, horizon: 0x186cba, light: 0x8acfff, haze: .0012 },
    { title: 'Festival', zenith: 0x13042c, horizon: 0xda373e, light: 0xf58788, haze: .00195 }
  ],
  alps: [
    { title: 'Bosque dourado', zenith: 0x495fae, horizon: 0xffc78d, light: 0xffce8a, sun: [.47,.33,-.7], haze: .0009 },
    { title: 'Nevasca', zenith: 0x425b77, horizon: 0xb3c7de, light: 0xd6e6ff, sun: [-.5,.62,.33], haze: .0024, cloudy: true }
  ],
  desert: [
    { title: 'Sol a pino', zenith: 0x1b67cf, horizon: 0xffdfaf, light: 0xfff4d9, sun: [-.18,.96,.11], haze: .00082 },
    { title: 'Crepúsculo', zenith: 0x0b1248, horizon: 0xdb5681, light: 0xfa8496, sun: [.4,.085,-.83], haze: .0014 }
  ],
  hawaii: [
    { title: 'Regata', zenith: 0x0a7fd1, horizon: 0xabfffa, light: 0xfff7ce, sun: [.62,.8,-.14], haze: .00055 },
    { title: 'Pôr do sol', zenith: 0x633d91, horizon: 0xff9054, light: 0xff9964, sun: [.12,.19,-.87], haze: .0013 }
  ]
};
function sceneOptions(def) {
  return circuitScenes[def.theme || def.id] || [];
}
function sceneUniforms() {
  const variant = circ.variant;
  return {
    sunDir: { value: new THREE.Vector3(...(variant?.sun || circ.sun || SUN)).normalize() },
    zenith: { value: new THREE.Color(variant?.zenith ?? 0x1a54c7) },
    horizon: { value: new THREE.Color(variant?.horizon ?? 0xa8cced) },
    cloud: { value: variant?.cloudy ? 1 : 0 }
  };
}

// Replacing the scenery must also free the previous PMREM render target.
let circuitEnvironment;
function setCircuitEnvironment(texture) {
  texture.mapping = THREE.EquirectangularReflectionMapping;
  const old = circuitEnvironment;
  let pm;
  try {
    pm = new THREE.PMREMGenerator(renderer);
    circuitEnvironment = pm.fromEquirectangular(texture);
    scene.environment = circuitEnvironment.texture;
    if (old) old.dispose();
  } catch (e) { /* reflections are optional */ }
  finally { if (pm) pm.dispose(); texture.dispose(); }
}

function makeEnvNight() {
  const tex = canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#07040f'); gr.addColorStop(.42, '#2a1052'); gr.addColorStop(.5, '#b02a9a');
    gr.addColorStop(.56, '#160a2c'); gr.addColorStop(1, '#04030a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cols = ['#19f0ff', '#ff2bd6', '#ffb42e', '#ffffff'];
    for (let i = 0; i < 70; i++) {
      g.globalAlpha = .55 + srnd() * .45; g.fillStyle = cols[i % 4];
      g.fillRect(srnd() * w, h * (.28 + srnd() * .22), 8 + srnd() * 70, 2 + srnd() * 16);
    }
    g.globalAlpha = 1;
  });
  setCircuitEnvironment(tex);
}

/* ======================= sky ======================= */
const SUN = [-.5, .5, .42];
function makeEnv() {
  if (circ.night) return makeEnvNight();
  if (circ.desert && !circ.variant) {
    const dt = canvasTex(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#1d2260'); gr.addColorStop(.35, '#8a4a7a'); gr.addColorStop(.48, '#ff9a4a'); gr.addColorStop(.52, '#ffc27a'); gr.addColorStop(.56, '#7a4a35'); gr.addColorStop(1, '#2e2018');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const sg = g.createRadialGradient(w * .3, h * .46, 0, w * .3, h * .46, 120);
      sg.addColorStop(0, 'rgba(255,245,210,1)'); sg.addColorStop(.3, 'rgba(255,190,110,.8)'); sg.addColorStop(1, 'rgba(255,150,70,0)');
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
    });
    setCircuitEnvironment(dt);
    return;
  }
  const tex = canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, circ.variant ? '#' + circ.variant.zenith.toString(16).padStart(6, '0') : '#2b66cc');
    gr.addColorStop(.45, circ.variant ? '#' + circ.variant.horizon.toString(16).padStart(6, '0') : '#a9cdf0'); gr.addColorStop(.5, '#e6f0fa'); gr.addColorStop(.56, '#6f7466'); gr.addColorStop(1, '#3b3d36');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sg = g.createRadialGradient(w * .3, h * .22, 0, w * .3, h * .22, 90);
    sg.addColorStop(0, 'rgba(255,250,230,1)'); sg.addColorStop(.3, 'rgba(255,240,200,.7)'); sg.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = sg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 30; i++) g.fillRect(srnd() * w, h * (.12 + srnd() * .3), 40 + srnd() * 120, 5 + srnd() * 12);
  });
  setCircuitEnvironment(tex);
}
function buildSky() {
  if (circ.night) return buildSkyNight();
  if (circ.desert && !circ.variant) return buildSkyDesert();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: sceneUniforms(),
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform vec3 sunDir, zenith, horizon; uniform float cloud;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
        float fb(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p *= 2.03; a *= .5; } return s; }
        void main(){
          vec3 d = normalize(vP); float h = d.y;
          vec3 zen = zenith, hor = horizon;
          vec3 c = mix(hor, zen, pow(clamp(h, 0., 1.), .45));
          float sd = max(dot(d, normalize(sunDir)), 0.);
          c += (1. - cloud * .92) * vec3(1., .85, .6) * (pow(sd, 8.) * .3 + pow(sd, 1400.) * 2.2);
          if (h > .02) { vec2 uv = d.xz / (h + .25) * 1.3; float cl = smoothstep(.5 - cloud * .24, .78 - cloud * .14, fb(uv * 1.2 + vec2(3., 1.))); c = mix(c, mix(vec3(1.), hor, .5 * cloud), cl * .85 * smoothstep(.02, .2, h)); }
          if (h < 0.) c = hor * mix(1., .8, clamp(-h * 8., 0., 1.));
          gl_FragColor = vec4(c, 1.0); }`
    })
  );
  sky.renderOrder = -10; sky.frustumCulled = false; world.add(sky);
}
function buildSkyDesert() {
  const sv = circ.sun;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sunDir: { value: new THREE.Vector3(sv[0], sv[1], sv[2]).normalize() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform vec3 sunDir;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
        float fb(vec2 p){ float s = 0.0, a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p *= 2.03; a *= .5; } return s; }
        void main(){
          vec3 d = normalize(vP); float h = d.y;
          vec3 zen = vec3(.08,.10,.36), mid = vec3(.52,.28,.46), hor = vec3(1.0,.56,.26);
          vec3 c = mix(hor, mid, smoothstep(0., .22, h));
          c = mix(c, zen, smoothstep(.15, .75, h));
          float sd = max(dot(d, normalize(sunDir)), 0.);
          c += vec3(1., .62, .3) * (pow(sd, 6.) * .4 + pow(sd, 50.) * .45) + vec3(1., .95, .8) * pow(sd, 2600.) * 3.;
          if (h > .02) { vec2 uv = vec2(d.x, d.z) / (h + .22) * vec2(1.6, .7); float cl = smoothstep(.48, .8, fb(uv * 1.3 + vec2(5., 2.)));
            vec3 cc = mix(vec3(1., .5, .35), vec3(.55, .3, .5), smoothstep(.1, .5, h)); c = mix(c, cc, cl * .8 * smoothstep(.02, .15, h)); }
          if (h < 0.) c = hor * mix(.95, .7, clamp(-h * 8., 0., 1.));
          gl_FragColor = vec4(c, 1.0); }`
    })
  );
  sky.renderOrder = -10; sky.frustumCulled = false; world.add(sky);
}
function buildSkyNight() {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(3000, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: sceneUniforms(),
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform vec3 horizon, zenith; void main(){
        float h = normalize(vP).y;
        vec3 top = ${circ.variant ? 'zenith' : 'vec3(.012,.008,.04)'};
        vec3 hor = ${circ.variant ? 'horizon' : 'vec3(.42,.08,.44)'};
        vec3 mid = ${circ.variant ? 'mix(top, hor, .36)' : 'vec3(.15,.04,.30)'};
        vec3 c = mix(hor, mid, smoothstep(0.0, .16, h));
        c = mix(c, top, smoothstep(.1, .65, h));
        if (h < 0.0) c = mix(hor * .5, vec3(.05,.02,.08), smoothstep(0.0, -.08, h));
        gl_FragColor = vec4(c, 1.0); }`
    })
  );
  sky.renderOrder = -10; sky.frustumCulled = false;
  world.add(sky);
  const n = 700, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = srnd() * Math.PI * 2, e = Math.asin(.12 + srnd() * .88), r = 2800;
    pos[i * 3] = Math.cos(a) * Math.cos(e) * r; pos[i * 3 + 1] = Math.sin(e) * r; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd0ff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: .8, depthWrite: false }));
  stars.frustumCulled = false; world.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xb8c4ff, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  moon.scale.set(300, 300, 1); moon.position.set(-1500, 900, -1800); world.add(moon);
  return sky;
}


/* ======================= city ======================= */
const SIGNS = [['DRIFT', '#19f0ff'], ['NITRO', '#ff2bd6'], ['24H', '#ffb42e'], ['BAR', '#ff3b5c'], ['GARAGEM', '#7dff6a'], ['NEON', '#b36bff'], ['TUNING', '#19f0ff'], ['RAMEN', '#ffb42e'], ['CLUBE', '#ff2bd6'], ['PNEUS', '#7dff6a']];
function signTex(txt, col) {
  return canvasTex(512, 192, (g, w, h) => {
    g.fillStyle = 'rgba(6,4,16,.88)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = col; g.lineWidth = 8; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(14, 14, w - 28, h - 28);
    g.font = '400 italic 92px "Russo One", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.shadowBlur = 26; g.fillText(txt, w / 2, h / 2 + 6);
  });
}
function windowTex() {
  return canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#0b0a17'; g.fillRect(0, 0, w, h);
    const cols = 8, rows = 16, cw = w / cols, ch = h / rows;
    const pal = ['#ffd27a', '#ffe9b0', '#ffd27a', '#7fe8ff', '#ff6fd8', '#ffffff', '#9b8cff'];
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) {
      const lit = srnd() < .36;
      g.fillStyle = lit ? pal[Math.floor(srnd() * pal.length)] : '#15122a';
      g.globalAlpha = lit ? .55 + srnd() * .45 : 1;
      g.fillRect(c * cw + cw * .18, r * ch + ch * .2, cw * .64, ch * .55);
    }
    g.globalAlpha = 1;
  }, true);
}
function bldGeo(w, h, d, uOff) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    const side = f < 2 ? d : (f < 4 ? 0 : w);
    const su = side / 20, sv = f >= 2 && f < 4 ? 0 : h / 40;
    for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * su + (su ? uOff : .01), uv.getY(i) * sv); }
  }
  return g;
}
// partial ribbon between sample indices (used for tunnel walls / ceiling)
function ribbonRange(i0, i1, offA, hA, offB, hB, vScale, mat) {
  const pos = [], uv = [], idx = [], n = i1 - i0;
  for (let t = 0; t <= n; t++) {
    const k = sIdx(i0 + t), v = t * segLen / vScale;
    pos.push(px[k] + nx[k] * offA, elev[k] + hA, pz[k] + nz[k] * offA, px[k] + nx[k] * offB, elev[k] + hB, pz[k] + nz[k] * offB); uv.push(0, v, 1, v);
  }
  for (let t = 0; t < n; t++) { const a = 2 * t, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}
// night facade: windows, shopfronts and office-floor bands computed in the shader, tiled in world metres whatever the building size
function cityFacadeMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: .25 });
  m.extensions = { derivatives: true };
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vS; varying vec3 vNL; varying float vSeed; varying vec3 vTint;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
        #else
        vTint = vec3(1.0);
        #endif
        vL = position; vNL = normal;
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vL; varying vec3 vS; varying vec3 vNL; varying float vSeed; varying vec3 vTint;
      float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float bs(float a, float x, float w){ return smoothstep(a - w, a + w, x); }
      vec3 wpal(float h){ h = fract(h * 5.0); return h < .4 ? vec3(1.0, .78, .42) : h < .6 ? vec3(1.0, .93, .78) : h < .75 ? vec3(.42, .9, 1.0) : h < .88 ? vec3(1.0, .42, .82) : vec3(.62, .5, 1.0); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 cityEmit = vec3(0.0);
        vec3 an = abs(vNL);
        if (an.y > .5) { diffuseColor.rgb *= vNL.y > 0.0 ? .25 : 1.0; }
        else {
          float across = an.x > .5 ? vS.z : vS.x;
          float um = ((an.x > .5 ? vL.z : vL.x) + .5) * across;
          float vm = vL.y * vS.y;
          float sd = vSeed * 91.7 + (an.x > .5 ? 3.1 : 0.0) + sign(vNL.x + vNL.z) * 7.3;
          if (vm < 4.6) {
            float cell = floor(um / 5.5); float h = ch(vec2(cell, sd));
            vec2 f = vec2(fract(um / 5.5), vm / 4.6);
            float fw = fwidth(um) / 5.5 + 1e-4, fh = fwidth(vm) / 4.6 + 1e-4;
            float win = bs(.07, f.x, fw) * (1.0 - bs(.93, f.x, fw)) * bs(.1, f.y, fh) * (1.0 - bs(.82, f.y, fh));
            float bar = bs(.84, f.y, fh) * (1.0 - bs(.96, f.y, fh)) * bs(.05, f.x, fw) * (1.0 - bs(.95, f.x, fw));
            vec3 c = wpal(h * 3.1 + .2);
            vec3 e = (win * (.4 + .5 * ch(vec2(cell + 3.0, sd))) + bar * .55) * c * .8;
            float fk = smoothstep(.35, 1.4, fwidth(um) / 5.5 * 5.5 * .55);
            cityEmit = mix(e, c * .32, fk);
            diffuseColor.rgb *= mix(1.0, .35, win * (1.0 - fk));
          } else {
            vec2 g = vec2(um / 3.4, (vm - 4.6) / 3.7); vec2 cell = floor(g); vec2 f = fract(g);
            vec2 fwv = fwidth(g) + 1e-4;
            float win = bs(.2, f.x, fwv.x) * (1.0 - bs(.8, f.x, fwv.x)) * bs(.18, f.y, fwv.y) * (1.0 - bs(.82, f.y, fwv.y));
            float rowLit = step(.62, ch(vec2(cell.y, sd)));
            float hh = ch(cell + sd);
            float lit = max(step(.72, hh), rowLit * step(.25, hh));
            vec3 c = wpal(ch(cell + sd + 9.0) + rowLit * .3);
            cityEmit = win * lit * c * (.8 + .4 * ch(cell - sd));
            float farK = max(smoothstep(.28, .85, max(fwv.x, fwv.y)), smoothstep(90.0, 320.0, length(vViewPosition)));
            cityEmit = mix(cityEmit, vec3(.2, .17, .14) * (.35 + 1.3 * rowLit) * (.6 + .8 * ch(vec2(cell.y, sd + 4.0))), farK);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.04, .05, .1), win * (1.0 - lit) * .85);
            diffuseColor.rgb *= 1.0 - .22 * step(.5, fract(g.y * .5)) * (1.0 - win);
          }
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n        vec3 tintC = vTint / max(max(vTint.r, max(vTint.g, vTint.b)), .02);\n        totalEmissiveRadiance += cityEmit * mix(vec3(1.0), tintC * 1.2, .65);');
  };
  return m;
}
function buildCity() {
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const rr = () => srnd(), insts = [];
  const inst = (g, mat, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.n = 0; insts.push(m); world.add(m); return m; };
  const put = (m, x, y, z, yaw, sx, sy, sz, c) => {
    if (m.n >= m.instanceMatrix.count) return;
    q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, y, z), q, sc.set(sx, sy, sz)); m.setMatrixAt(m.n, m4);
    if (c) { col.setRGB(c[0], c[1], c[2]); m.setColorAt(m.n, col); } m.n++;
  };
  const neon = [[3, .5, 2.6], [.4, 2.6, 3], [3, 1.8, .3], [1.2, 3, .8], [3, .6, .5], [1.6, .8, 3]];
  if (circ.sceneIndex === 1) neon.splice(0, 3, [.2, 2.3, 3], [.65, .4, 3], [.35, 3, 2]);
  if (circ.sceneIndex === 2) neon.splice(0, 3, [3, .35, .23], [3, 1.85, .18], [3, .3, 1.3]);
  const Z = [[0, .13, 'down'], [.13, .25, 'strip'], [.25, .35, 'park'], [.35, .44, 'tunnel'], [.44, .6, 'harbor'], [.6, .72, 'over'], [.72, .88, 'arena'], [.88, 1.01, 'down']];
  const zoneOf = i => { const u = i / M; for (const z of Z) if (u >= z[0] && u < z[1]) return z[2]; return 'down'; };
  const clear = (x, z, r, skipI) => { for (let k = 0; k < M; k += 2) if (Math.hypot(x - px[k], z - pz[k]) < r) return false; return true; };
  const sideOfPoint = (i, sd, off) => [px[i] + nx[i] * sd * off, pz[i] + nz[i] * sd * off];
  // ---- buildings (16 distinct 3D low-poly Kenney models across skyscrapers, commercial & industrial, with shader facade) ----
  const cMat = cityFacadeMat();
  const skyKeys = ['sky0', 'sky1', 'sky2', 'sky3', 'sky4', 'tow0', 'tow1', 'tow2', 'tow3'];
  const comKeys = ['com0', 'com1', 'com2', 'com3', 'com4'];
  const indKeys = ['ind0', 'ind1'];
  const skyMeshes = skyKeys.map(k => inst(assetBldGeo(k), cMat, 260));
  const comMeshes = comKeys.map(k => inst(assetBldGeo(k), cMat, 220));
  const indMeshes = indKeys.map(k => inst(assetBldGeo(k), cMat, 140));
  const pickBldMesh = (zone, h) => {
    if (zone === 'harbor') return indMeshes[Math.floor(rr() * indMeshes.length)];
    if (zone === 'strip' || h < 26) return comMeshes[Math.floor(rr() * comMeshes.length)];
    return skyMeshes[Math.floor(rr() * skyMeshes.length)];
  };
  const trimG = new THREE.BoxGeometry(1, 1, 1); trimG.translate(0, .5, 0);
  const crowns = inst(trimG, new THREE.MeshBasicMaterial({ color: 0xffffff }), 300);
  const mastG = new THREE.BoxGeometry(.5, 1, .5); mastG.translate(0, .5, 0);
  const masts = inst(mastG, new THREE.MeshStandardMaterial({ color: 0x221d3a, roughness: .6, metalness: .6 }), 200);
  const beacons = [];
  const redGlow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a2a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const signMats = SIGNS.map(([t, c]) => new THREE.MeshBasicMaterial({ map: signTex(t, c), transparent: true, depthWrite: false }));
  const walls = [[.1, .09, .16], [.14, .1, .2], [.09, .1, .15], [.16, .12, .2], [.08, .08, .12]];
  const zoneWalls = {
    down: [[.07, .12, .19], [.09, .14, .2], [.06, .1, .16]],               // steel-blue financial towers
    strip: [[.2, .07, .14], [.19, .1, .08], [.16, .06, .18]],              // hot pink / amber nightlife
    harbor: [[.17, .12, .06], [.12, .15, .1], [.15, .1, .07]],             // sodium-lit industrial
    over: [[.14, .08, .22], [.12, .07, .19], [.17, .1, .24]],              // violet residential
    arena: [[.06, .15, .15], [.08, .17, .12], [.05, .12, .18]],            // electric teal
    back: [[.1, .09, .16], [.07, .12, .19], [.14, .08, .2], [.06, .15, .15]]
  };
  const addB = (x, z, yaw, w, h, d, side, zone) => {
    const zw = zoneWalls[zone] || walls;
    const bm = pickBldMesh(zone, h);
    put(bm, x, 0, z, yaw, w, h, d, zw[Math.floor(rr() * zw.length)]);
    if (h > 55 && rr() < .6) { const c = neon[Math.floor(rr() * neon.length)]; put(crowns, x, h - .6, z, yaw, w + .5, .6, d + .5, c); }
    if (h > 70 && rr() < .75) {
      const mh = 14 + rr() * 22; put(masts, x, h, z, 0, 1, mh, 1);
      const sp = new THREE.Sprite(redGlow); sp.scale.set(7, 7, 1); sp.position.set(x, h + mh, z); world.add(sp); beacons.push([sp, rr() * 6]);
    }
    if (zone !== 'harbor' && rr() < (zone === 'strip' ? .95 : .55)) {
      const sw = Math.min(5 + rr() * 6, d - 3), sm = signMats[Math.floor(rr() * signMats.length)];
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * .375), sm);
      sign.position.set(x + (Math.sin(yaw + Math.PI / 2)) * 0, 0, z);
      // face the road: local -side axis
      const lx = Math.cos(yaw), lz = -Math.sin(yaw);
      const sy = clamp(7 + rr() * (zone === 'strip' ? 14 : 18), 6, h - 3), lat = (rr() - .5) * (d - sw - 1);
      sign.position.set(x - side * lx * (w / 2 + .15) + Math.sin(yaw) * lat, sy, z - side * lz * (w / 2 + .15) + Math.cos(yaw) * lat);
      sign.rotation.y = yaw - side * Math.PI / 2; sign.renderOrder = 2; world.add(sign);
    }
    if (zone === 'strip' && rr() < .6) {   // tall vertical blade sign on the corner
      const bs = new THREE.Mesh(new THREE.BoxGeometry(.5, 6 + rr() * 6, 2.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(...neon[Math.floor(rr() * neon.length)]) }));
      const lx = Math.cos(yaw), lz = -Math.sin(yaw);
      bs.position.set(x - side * lx * (w / 2 + 1.2), 9 + rr() * 6, z - side * lz * (w / 2 + 1.2)); bs.rotation.y = yaw; world.add(bs);
    }
  };
  let shopLots = 0;
  // street walls, zone by zone
  for (const side of [-1, 1]) {
    let i = 0;
    while (i < M) {
      const zn = zoneOf(i);
      if (zn === 'tunnel' || (zn === 'park' && rr() < .8)) { i += 4; continue; }
      let w = 18 + rr() * 12, h, d = 16 + rr() * 14, gap = 3 + rr() * 6, setback = 9 + rr() * 5;
      if (zn === 'down') { h = 45 + Math.pow(rr(), 1.4) * 110; w = 20 + rr() * 16; }
      else if (zn === 'strip') { h = 14 + rr() * 22; w = 11 + rr() * 8; gap = 1 + rr() * 2; setback = 8 + rr() * 2; }
      else if (zn === 'harbor') { h = 7 + rr() * 8; w = 36 + rr() * 30; d = 22 + rr() * 14; gap = 8 + rr() * 14; setback = 14 + rr() * 10; }
      else if (zn === 'over') { h = 24 + rr() * 40; }
      else if (zn === 'arena') { h = 18 + rr() * 45; if (rr() < .4) { i += 6; continue; } }
      else { h = 20 + rr() * 30; }
      const steps = Math.max(1, Math.round((w + gap) / segLen)), jc = i + Math.round(w / segLen / 2), j = sIdx(jc);
      const off = HALF + setback + d / 2, [x, z] = sideOfPoint(j, side, off), rad = Math.hypot(w, d) / 2;
      let ok = true;
      for (let k = 0; k < M; k += 2) { if (Math.abs(sIdx(k - j)) < 30 || Math.abs(M - Math.abs(sIdx(k - j))) < 30) continue; if (Math.hypot(x - px[k], z - pz[k]) < HALF + 7 + rad) { ok = false; break; } }
      if (ok && zn === 'strip' && shopLots++ % 6 === 0) {
        buildingLot('downtown', x, -.08, z, Math.atan2(tx[j], tz[j]) - side * Math.PI / 2, w, Math.min(31, h), d);
      } else if (ok) addB(x, z, Math.atan2(tx[j], tz[j]), d, h, w, side, zn);   // (x = across, z = along the road)
      i += steps;
    }
  }
  // second row: taller blocks behind, for depth
  for (let k = 0; k < 230; k++) {
    const i = Math.floor(rr() * M), zn = zoneOf(i); if (zn === 'tunnel' || zn === 'harbor' || zn === 'park') continue;
    const side = rr() < .5 ? -1 : 1, w = 22 + rr() * 22, d = 22 + rr() * 22, off = HALF + 46 + rr() * 60, [x, z] = sideOfPoint(i, side, off), rad = Math.hypot(w, d) / 2;
    if (!clear(x, z, HALF + 40 + rad)) continue;
    addB(x, z, Math.atan2(tx[i], tz[i]) + (rr() < .2 ? .5 : 0), d, 60 + Math.pow(rr(), 1.5) * 170, w, side, 'back');
  }
  // distant skyline
  for (let k = 0; k < 110; k++) { const a = rr() * Math.PI * 2, r = 950 + rr() * 550, h = 120 + rr() * 300; put(skyMeshes[k % skyMeshes.length], Math.cos(a) * r, 0, Math.sin(a) * r, rr() * 3, 40 + rr() * 50, h, 40 + rr() * 50, walls[k % walls.length]); }
  // ---- neon gateways across the road ----
  {
    const arcM = [0, 1].map(k => new THREE.MeshBasicMaterial({ color: new THREE.Color(neon[k][0] * .5, neon[k][1] * .5, neon[k][2] * .5) }));
    const archAt = (i, k) => {
      const g = new THREE.Group(), R = HALF + 3.2, ring = new THREE.Mesh(new THREE.TorusGeometry(R, .22, 8, 40, Math.PI), arcM[k % 2]); ring.position.y = .0; g.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R - 1.2, .16, 6, 40, Math.PI), arcM[(k + 1) % 2]); g.add(ring2);
      g.rotation.y = Math.atan2(tx[i], tz[i]); g.position.set(px[i], elev[i], pz[i]); world.add(g);
    };
    [.03, .1, .17, .22, .3, .5, .55, .66, .8, .93].forEach((u, k) => archAt(Math.floor(u * M), k));
  }
  // ---- strip: lantern lines across the street ----
  {
    const lan = inst(new THREE.SphereGeometry(.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 500);
    const cab = inst(new THREE.BoxGeometry(1, .06, .06), new THREE.MeshBasicMaterial({ color: 0x2b2440 }), 60);
    const festival = circ.sceneIndex === 2;
    for (let i = Math.floor(M * (festival ? .01 : .13)); i < M * .25; i += festival ? 6 : 10) {
      const half = HALF + 9; put(cab, px[i], elev[i] + 10.5, pz[i], Math.atan2(nx[i], nz[i]) + Math.PI / 2 * 0 + Math.PI / 2, 1, 1, 1);
      // cable runs along the normal: use a box scaled on its x axis
      m4.compose(ps.set(px[i], elev[i] + 10.5, pz[i]), q.setFromAxisAngle(up, Math.atan2(-nz[i], nx[i])), sc.set(half * 2, 1, 1)); cab.setMatrixAt(cab.n - 1, m4);
      for (let k = -4; k <= 4; k++) { const f = k / 4, sag = 1 - f * f; put(lan, px[i] + nx[i] * f * half, elev[i] + 10.2 - sag * 1.1, pz[i] + nz[i] * f * half, 0, 1, festival ? 1.9 : 1.25, 1, k % 2 ? [3, .6, .3] : [3, 1.9, .4]); }
    }
  }
  // ---- park: glowing trees, plaza ring, fountain ----
  {
    const trunk = inst(new THREE.CylinderGeometry(.3, .45, 1, 6), new THREE.MeshStandardMaterial({ color: 0x1d1530, roughness: 1 }), 200); trunk.geometry.translate(0, .5, 0);
    const leaf = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 400);
    const lawn = new THREE.MeshStandardMaterial({ color: 0x0a2a24, roughness: 1, emissive: 0x052018 });
    for (const sd of [-1, 1]) { world.add(ribbonRange(Math.floor(M * .245), Math.floor(M * .355), sd * (HALF + 2), .06, sd * (HALF + 90), .06, 20, lawn)); }
    const pc = [[.2, 1, .8], [1, .3, .9], [.3, .9, 1], [.5, 1, .5]];
    for (let i = Math.floor(M * .25); i < M * .35; i += 3) for (const sd of [-1, 1]) {
      if (rr() < .25) continue;
      const [x, z] = sideOfPoint(i, sd, HALF + 6 + rr() * 38), h = 3 + rr() * 3, r = 3 + rr() * 2.5, c = pc[Math.floor(rr() * pc.length)];
      put(trunk, x, elev[i] - .8, z, 0, 1, h); put(leaf, x, elev[i] - .8 + h + r * .5, z, rr() * 6, r, r * .8, r, [c[0] * .6, c[1] * .6, c[2] * .6]);
    }
    // fountain on the inside of the middle of the park
    const fi = Math.floor(M * .3), fs = rr() < .5 ? 1 : -1, [fx, fz] = sideOfPoint(fi, fs, HALF + 30);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.6, 1.2, 28), new THREE.MeshStandardMaterial({ color: 0x1b2744, roughness: .5, metalness: .4 })); basin.position.set(fx, elev[fi] + .2, fz); world.add(basin);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, .1, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(.2, 1.2, 2.2) })); water.position.set(fx, elev[fi] + .85, fz); world.add(water);
    const jets = []; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28, r = k ? 5 : 0, jt = new THREE.Mesh(new THREE.ConeGeometry(.5, 1, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 2.2, 3), transparent: true, opacity: .7 })); jt.geometry.translate(0, .5, 0); jt.position.set(fx + Math.cos(a) * r, elev[fi] + .9, fz + Math.sin(a) * r); world.add(jt); jets.push(jt); }
    let tm = 0; worldAnim.push(dt => { tm += dt; jets.forEach((j, k) => { const hh = (k ? 3.4 : 7.5) * (.8 + .2 * Math.sin(tm * 3 + k)); j.scale.set(1, hh, 1); }); });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(.3, 1, 1.4), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); halo.rotation.x = -Math.PI / 2; halo.position.set(fx, elev[fi] + .3, fz); world.add(halo);
  }
  // ---- tunnel ----
  {
    const i0 = Math.floor(M * .365), i1 = Math.floor(M * .435), tw = HALF + 2.2, th = 8.2;
    const tile = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#17142b'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,100,230,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(rr() * w, 0, 8, h); } }, true);
    const wm = new THREE.MeshStandardMaterial({ map: tile, roughness: .45, metalness: .4, side: THREE.DoubleSide });
    world.add(ribbonRange(i0, i1, tw, 0, tw, th, 10, wm), ribbonRange(i0, i1, -tw, 0, -tw, th, 10, wm), ribbonRange(i0, i1, -tw, th, tw, th, 10, wm));
    const strip = inst(new THREE.BoxGeometry(.5, .2, 3.4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 260);
    for (let i = i0; i < i1; i += 2) {
      const yaw = Math.atan2(tx[i], tz[i]), c = (i >> 1) % 6 === 0 ? [3, .5, 2.6] : [2.2, 2.6, 3];
      for (const o of [-5.5, 0, 5.5]) put(strip, px[i] + nx[i] * o, elev[i] + th - .2, pz[i] + nz[i] * o, yaw, 1, 1, 1, c);
      for (const sd of [-1, 1]) put(strip, px[i] + nx[i] * sd * (tw - .2), elev[i] + 1.1, pz[i] + nz[i] * sd * (tw - .2), yaw, 1, 1, 1, sd < 0 ? [3, .5, 2.6] : [.4, 2.6, 3]);
    }
    const pt = (i, dirn) => {   // portal frame + sign
      const g = new THREE.Group(), fm = new THREE.MeshStandardMaterial({ color: 0x120f26, roughness: .6, metalness: .5 });
      const l = new THREE.Mesh(new THREE.BoxGeometry(2, th + 2, 3), fm); l.position.set(-tw - 1, (th + 2) / 2, 0); const r = l.clone(); r.position.x = tw + 1; const t = new THREE.Mesh(new THREE.BoxGeometry(tw * 2 + 4, 3, 3), fm); t.position.y = th + 1.5;
      const sg = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: signTex('TÚNEL', '#19f0ff'), transparent: true })); sg.position.set(0, th + 1.5, 1.6 * dirn);
      g.add(l, r, t, sg); if (dirn < 0) sg.rotation.y = Math.PI;
      g.rotation.y = Math.atan2(tx[i], tz[i]); g.position.set(px[i], elev[i], pz[i]); world.add(g);
    };
    pt(i0, 1); pt(i1, -1);
    // the tunnel runs through the base of a huge neon hotel-tower complex: two side wings plus a slab bridging over the roadway, ends left open
    {
      const bodyG = new THREE.BoxGeometry(1, 1, 1); bodyG.translate(0, .5, 0);
      const bm2 = new THREE.InstancedMesh(bodyG, cityFacadeMat(), 90); let nb2 = 0; const m4b = new THREE.Matrix4(), qb = new THREE.Quaternion(), pb = new THREE.Vector3(), sb = new THREE.Vector3(), cb = new THREE.Color(), upb = new THREE.Vector3(0, 1, 0);
      const add = (x, y, z, yaw, w, h, d, t) => { qb.setFromAxisAngle(upb, yaw); m4b.compose(pb.set(x, y, z), qb, sb.set(w, h, d)); bm2.setMatrixAt(nb2, m4b); cb.setRGB(t[0], t[1], t[2]); bm2.setColorAt(nb2, cb); nb2++; };
      const SW = 26, step = 3;
      for (let i = i0 - 1; i < i1 + 2; i += step) {
        const yaw = Math.atan2(tx[i], tz[i]), len = segLen * step * 1.25, e = elev[i], u = (i - i0) / (i1 - i0), hh = 34 + 56 * Math.abs(Math.sin(u * 7.3 + 1)) + (u > .4 && u < .6 ? 40 : 0);
        for (const sd of [-1, 1]) {
          const o = sd * (tw + .3 + SW / 2), hs = hh * (sd < 0 ? 1 : .8 + .3 * Math.sin(u * 5));
          add(px[i] + nx[i] * o, e - 4, pz[i] + nz[i] * o, yaw, SW, hs + 4, len, sd < 0 ? [.7, .6, .85] : [.55, .72, .88]);
        }
        // bridging slab above the ceiling (leaves the portals open)
        add(px[i], e + th + .35, pz[i], yaw, (tw + .3 + SW) * 2, 18 + (hh > 80 ? 24 : 0), len, [.6, .58, .75]);
      }
      bm2.count = nb2; bm2.frustumCulled = false; bm2.castShadow = true; world.add(bm2);
      // lit crown on the tallest part
      const crown = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(.4, 2.4, 3) })), ci = Math.floor((i0 + i1) / 2); crown.position.set(px[ci], elev[ci] + 118, pz[ci]); world.add(crown);
    }
  }
  // ---- overpasses ----
  {
    const deck = new THREE.MeshStandardMaterial({ color: 0x1a1730, roughness: .5, metalness: .5 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 3) }), glow2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, 2.6) });
    const cars = [];
    [.06, .29, .53, .66, .84].forEach((u, k) => {
      const i = Math.floor(u * M), zn = zoneOf(i); if (zn === 'tunnel') return;
      const g = new THREE.Group(), span = HALF + 16, dk = new THREE.Mesh(new THREE.BoxGeometry(span * 2, 1.6, 16), deck); dk.position.y = 11; g.add(dk);
      for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(3, 11, 4), deck); p.position.set(sd * (HALF + 5), 5.5, 0); g.add(p); const rl = new THREE.Mesh(new THREE.BoxGeometry(span * 2, .3, .3), k % 2 ? glow : glow2); rl.position.set(0, 12.4, sd * 8); g.add(rl); }
      const un = new THREE.Mesh(new THREE.BoxGeometry(span * 2 - 4, .2, .5), k % 2 ? glow2 : glow); un.position.set(0, 10.1, 0); g.add(un);
      g.rotation.y = Math.atan2(tx[i], tz[i]); g.position.set(px[i], elev[i], pz[i]); world.add(g);
      for (let c = 0; c < 5; c++) { const l = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, 1.1), new THREE.MeshBasicMaterial({ color: c % 2 ? new THREE.Color(3, 3, 2.4) : new THREE.Color(3, .3, .3) })); g.add(l); cars.push([l, c / 5 * span * 2, c % 2 ? 1 : -1, span]); l.position.set(0, 12.2, (c % 2 ? 3 : -3)); }
    });
    worldAnim.push(dt => { cars.forEach(c => { c[1] = (c[1] + dt * 14 * c[2] + c[3] * 2) % (c[3] * 2); c[0].position.x = c[1] - c[3]; }); });
  }
  // ---- harbour: containers, cranes, stacks ----
  {
    const cont = inst(new THREE.BoxGeometry(12, 2.6, 2.5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6, metalness: .3 }), 500);
    const cc = [[.7, .12, .1], [.1, .3, .65], [.85, .6, .1], [.1, .5, .3], [.55, .55, .6], [.5, .1, .5], [.9, .9, .85]];
    const i0 = Math.floor(M * .45), i1 = Math.floor(M * .59);
    for (const sd of [-1, 1]) for (let i = i0; i < i1; i += 5) {
      if (rr() < .35) continue;
      const rows = 1 + Math.floor(rr() * 3), off = HALF + 12 + rr() * 22, [x, z] = sideOfPoint(i, sd, off);
      if (!clear(x, z, HALF + 9, i)) continue;
      const yaw = Math.atan2(tx[i], tz[i]) + Math.PI / 2, cnt = 2 + Math.floor(rr() * 3);
      for (let a = 0; a < cnt; a++) for (let r = 0; r < rows; r++) put(cont, x + tx[i] * a * 2.7, elev[i] - .8 + 1.3 + r * 2.6, z + tz[i] * a * 2.7, yaw, 1, 1, 1, cc[Math.floor(rr() * cc.length)]);
    }
    const cm = new THREE.MeshStandardMaterial({ color: 0xc9392f, roughness: .6, metalness: .4 });
    const crane = (i, sd) => {
      const g = new THREE.Group(), [x, z] = sideOfPoint(i, sd, HALF + 36);
      for (const lx of [-9, 9]) for (const lz of [-6, 6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.2, 44, 1.2), cm); l.position.set(lx, 22, lz); g.add(l); }
      const bm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 90), cm); bm.position.set(0, 44, -14); g.add(bm);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(22, 2, 16), cm); tp.position.set(0, 43, 0); g.add(tp);
      const lt = new THREE.Sprite(redGlow); lt.scale.set(8, 8, 1); lt.position.set(0, 47, -56); g.add(lt); beacons.push([lt, rr() * 6]);
      g.rotation.y = Math.atan2(tx[i], tz[i]); g.position.set(x, elev[i] - .8, z); world.add(g);
    };
    [.47, .52, .565].forEach((u, k) => crane(Math.floor(u * M), k % 2 ? 1 : -1));
    const stackM = new THREE.MeshStandardMaterial({ color: 0x2b2844, roughness: .7, metalness: .4 });
    [[.48, 1], [.55, -1], [.58, 1]].forEach(([u, sd]) => { const i = Math.floor(u * M), [x, z] = sideOfPoint(i, sd, HALF + 60 + rr() * 20); if (!clear(x, z, HALF + 30)) return; const s = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 62, 12), stackM); s.position.set(x, 31, z); world.add(s); const sp = new THREE.Sprite(redGlow); sp.scale.set(9, 9, 1); sp.position.set(x, 63, z); world.add(sp); beacons.push([sp, rr() * 6]); const pl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x8a7cc0, transparent: true, opacity: .35, depthWrite: false })); pl.scale.set(60, 40, 1); pl.position.set(x + 8, 76, z); world.add(pl); });
  }
  // ---- arena with floodlights ----
  {
    let best = null;
    for (let i = Math.floor(M * .74); i < M * .86 && !best; i += 4) for (const sd of [-1, 1]) { const [x, z] = sideOfPoint(i, sd, HALF + 105); if (clear(x, z, 120)) { best = [x, z, i, sd]; break; } }
    if (best) {
      const [x, z, i] = best, R = 62, tex = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#0d0a1c'; g.fillRect(0, 0, w, h); for (let k = 0; k < 64; k++) { g.fillStyle = k % 2 ? '#ff2bd6' : '#19f0ff'; g.globalAlpha = .9; g.fillRect(k * 8 + 1, 8, 6, 8); g.fillRect(k * 8 + 1, 40, 6, 8); } g.globalAlpha = 1; }, true);
      tex.repeat.set(3, 1);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 8, 26, 56, 1, true), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: .6, side: THREE.DoubleSide })); wall.position.set(x, 13, z); world.add(wall);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, .7, 8, 56), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, 2.6) })); rim.rotation.x = Math.PI / 2; rim.position.set(x, 26, z); world.add(rim);
      const pit = new THREE.Mesh(new THREE.CircleGeometry(R - 2, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, .75, .45) })); pit.rotation.x = -Math.PI / 2; pit.position.set(x, 1.5, z); world.add(pit);
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + .3, fx = x + Math.cos(a) * (R + 14), fz = z + Math.sin(a) * (R + 14); const pole = new THREE.Mesh(new THREE.CylinderGeometry(.5, .8, 58, 6), masts.material); pole.position.set(fx, 29, fz); world.add(pole); const head = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 2.7) })); head.position.set(fx, 59, fz); head.lookAt(x, 20, z); world.add(head); const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff1cc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); fl.scale.set(40, 40, 1); fl.position.set(fx, 59, fz); world.add(fl); }
      // giant screen facing the road
      const sc2 = new THREE.Mesh(new THREE.PlaneGeometry(34, 12), new THREE.MeshBasicMaterial({ map: signTex('FINAL 24H', '#ff2bd6'), transparent: true })); sc2.position.set(x + (px[i] - x) * .55, 36, z + (pz[i] - z) * .55); sc2.lookAt(px[i], 20, pz[i]); world.add(sc2);
    }
  }
  // ---- giant rooftop screens in the downtown ----
  for (let k = 0; k < 14; k++) {
    const i = Math.floor(rr() * M), zn = zoneOf(i); if (zn !== 'down' && zn !== 'strip') continue;
    const sd = rr() < .5 ? -1 : 1, [x, z] = sideOfPoint(i, sd, HALF + 40 + rr() * 30); if (!clear(x, z, HALF + 24)) continue;
    const h = 38 + rr() * 30, pole = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 1.5), masts.material); pole.position.set(x, h / 2, z); world.add(pole);
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), signMats[Math.floor(rr() * signMats.length)]); bb.position.set(x, h + 5, z); bb.lookAt(px[i], h, pz[i]); world.add(bb);
    const bb2 = bb.clone(); bb2.rotateY(Math.PI); world.add(bb2);
  }
  // ---- feature towers: stepped crowns, cylinders with neon rings, pyramid-capped glass ----
  {
    const cylTex = windowTex(); cylTex.repeat.set(9, 3.4);
    const cyl = inst(new THREE.CylinderGeometry(1, 1, 1, 28, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ map: cylTex, emissiveMap: cylTex, emissive: 0xffffff, emissiveIntensity: .95, roughness: .5, metalness: .3 }), 40);
    const ring = inst(new THREE.TorusGeometry(1, .035, 6, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }), 140);
    const cap = inst(new THREE.ConeGeometry(.72, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0x1a1635, roughness: .4, metalness: .6, emissive: 0x1c0a40, emissiveIntensity: .8 }), 60);
    const edge = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 160);
    let placed = 0;
    for (let tries = 0; tries < 700 && placed < 34; tries++) {
      const i = Math.floor(rr() * M), zn = zoneOf(i); if (zn === 'tunnel' || zn === 'harbor' || zn === 'park') continue;
      const side = rr() < .5 ? -1 : 1, off = HALF + 34 + rr() * 75, [x, z] = sideOfPoint(i, side, off), R = 12 + rr() * 9;
      if (!clear(x, z, HALF + 22 + R)) continue;
      placed++; const kind = placed % 3, yaw = Math.atan2(tx[i], tz[i]), c = neon[Math.floor(rr() * neon.length)], H = 90 + rr() * 90;
      if (kind === 0) {   // stepped tower: three tiers, glowing edge lines on each setback
        const w0 = R * 2.2, d0 = R * 2, h1 = H * .5, h2 = H * .3, h3 = H * .2, bM = skyMeshes[placed % skyMeshes.length];
        put(bM, x, 0, z, yaw, w0, h1, d0, walls[Math.floor(rr() * walls.length)]); put(bM, x, h1, z, yaw, w0 * .7, h2, d0 * .7, walls[Math.floor(rr() * walls.length)]); put(bM, x, h1 + h2, z, yaw, w0 * .42, h3, d0 * .42, walls[Math.floor(rr() * walls.length)]);
        put(crowns, x, h1 - .3, z, yaw, w0 + .6, .6, d0 + .6, c); put(crowns, x, h1 + h2 - .3, z, yaw, w0 * .7 + .6, .6, d0 * .7 + .6, c); put(crowns, x, H - .3, z, yaw, w0 * .42 + .6, .6, d0 * .42 + .6, c);
        put(masts, x, H, z, 0, 1, 28, 1); const sp = new THREE.Sprite(redGlow); sp.scale.set(7, 7, 1); sp.position.set(x, H + 28, z); world.add(sp); beacons.push([sp, rr() * 6]);
      } else if (kind === 1) {   // round tower with neon bands
        put(cyl, x, 0, z, 0, R, H, R, [.9, .9, 1]);
        for (let b = 1; b <= 5; b++) put(ring, x, H * b / 5.2, z, 0, R + .35, 1, R + .35, c);
        put(ring, x, H + .2, z, 0, R * .5, 1, R * .5, [3, .5, 2.6]); put(cap, x, H, z, 0, R * .9, 18, R * .9);
        put(masts, x, H + 18, z, 0, 1, 20, 1); const sp = new THREE.Sprite(redGlow); sp.scale.set(6, 6, 1); sp.position.set(x, H + 38, z); world.add(sp); beacons.push([sp, rr() * 6]);
      } else {   // glass obelisk with pyramid top and vertical light blades
        const w0 = R * 1.7, bM = skyMeshes[placed % skyMeshes.length]; put(bM, x, 0, z, yaw, w0, H * .85, w0, walls[Math.floor(rr() * walls.length)]); put(cap, x, H * .85, z, yaw + Math.PI / 4, w0 * 1.36, 26, w0 * 1.36);
        for (const [ox, oz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) put(edge, x + ox * w0 / 2, 0, z + oz * w0 / 2, 0, .5, H * .85, .5, c);
      }
    }
  }
  // ---- sky bridges high across the road ----
  {
    const deck = new THREE.MeshStandardMaterial({ color: 0x15122c, roughness: .4, metalness: .6 }), glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(.8, 2.2, 3) }), glass2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .6, 2.4) });
    [.17, .21, .78, .91].forEach((u, k) => {
      const i = Math.floor(u * M), yaw = Math.atan2(tx[i], tz[i]), span = HALF + 16, hy = 52 + (k % 2) * 16, g = new THREE.Group();
      const dk = new THREE.Mesh(new THREE.BoxGeometry(span * 2, 5, 7), deck); dk.position.y = hy; g.add(dk);
      const win = new THREE.Mesh(new THREE.BoxGeometry(span * 2 - 6, 1.6, 7.2), k % 2 ? glass2 : glass); win.position.y = hy + .4; g.add(win);
      for (const sd of [-1, 1]) { const tw = new THREE.Mesh(new THREE.BoxGeometry(7, hy + 20, 9), deck); tw.position.set(sd * (span + 2), (hy + 20) / 2, 0); g.add(tw); const lt = new THREE.Mesh(new THREE.BoxGeometry(.5, hy + 18, .5), k % 2 ? glass : glass2); lt.position.set(sd * (span - 1.6), (hy + 18) / 2, 3.8); g.add(lt); }
      g.rotation.y = yaw; g.position.set(px[i], elev[i], pz[i]); world.add(g);
    });
  }
  // ---- monorail gliding above the road ----
  {
    const i0 = Math.floor(M * .6), i1 = Math.floor(M * .74), rh = 18;
    const beam = new THREE.MeshStandardMaterial({ color: 0x241f45, roughness: .4, metalness: .7, side: THREE.DoubleSide }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 3), side: THREE.DoubleSide });
    world.add(ribbonRange(i0, i1, -1.5, rh, 1.5, rh, 8, beam), ribbonRange(i0, i1, -1.5, rh - 1.1, 1.5, rh - 1.1, 8, beam), ribbonRange(i0, i1, -.2, rh + .02, .2, rh + .02, 8, glow));
    const pyl = inst(new THREE.BoxGeometry(1.1, 1, 1.1).translate(0, .5, 0), beam, 40), arm = inst(new THREE.BoxGeometry(1, .8, .9), beam, 40);
    for (let i = i0; i <= i1; i += 7) { const yaw = Math.atan2(tx[i], tz[i]), sd = (i / 7 | 0) % 2 ? 1 : -1; put(pyl, px[i] + nx[i] * sd * (HALF + 3.5), 0, pz[i] + nz[i] * sd * (HALF + 3.5), yaw, 1, elev[i] + rh - 1, 1); put(arm, px[i] + nx[i] * sd * ((HALF + 3.5) / 2), elev[i] + rh - .6, pz[i] + nz[i] * sd * ((HALF + 3.5) / 2), yaw + Math.PI / 2, HALF + 3.5, 1, 1); }
    const hull = new THREE.MeshStandardMaterial({ color: 0xcfd6ff, roughness: .25, metalness: .7, emissive: 0x241a55, emissiveIntensity: .8 }), win = new THREE.MeshBasicMaterial({ color: new THREE.Color(.9, 2.4, 3) });
    const geo = new THREE.BoxGeometry(3.4, 2.8, 11).translate(0, 0, 0); const cars = [];
    for (let k = 0; k < 4; k++) { const g = new THREE.Group(), b = new THREE.Mesh(geo, hull), w1 = new THREE.Mesh(new THREE.BoxGeometry(3.5, .8, 9.6), win); w1.position.y = .35; g.add(b, w1); g.frustumCulled = false; world.add(g); cars.push(g); }
    let head = i0 + 10; const gap = 11.6 / segLen;
    worldAnim.push(dt => { head += 26 * dt / segLen; if (head > i1 + 4 * gap) head = i0; cars.forEach((g, k) => { const s = head - k * gap; if (s < i0 || s > i1) { g.visible = false; return; } g.visible = true; const f = frameAt(s); g.position.set(f.x, heightAt(s) + rh + 1.8, f.z); g.rotation.y = Math.atan2(f.tx, f.tz); }); });
  }

  // ---- viaduct: deck, pillars and glowing edges where the road is lifted ----
  {
    const deckM = new THREE.MeshStandardMaterial({ color: 0x1b1836, roughness: .45, metalness: .6 });
    const dkG = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), plG = new THREE.CylinderGeometry(.85, 1.15, 1, 10).translate(0, .5, 0);
    const dk = inst(dkG, deckM, 320), pil = inst(plG, deckM, 160), cap = inst(dkG, deckM, 80);
    let a0 = -1, a1 = -1;
    for (let i = 0; i < M; i++) {
      if (elev[i] < .7) continue; if (a0 < 0) a0 = i; a1 = i;
      const yaw = Math.atan2(tx[i], tz[i]);
      put(dk, px[i], elev[i] - 2.1, pz[i], yaw, (HALF + 1.6) * 2, 2, segLen * 1.12);
      if (i % 7 === 0 && elev[i] > 2.5) {
        for (const sd of [-1, 1]) put(pil, px[i] + nx[i] * sd * (HALF - 3), 0, pz[i] + nz[i] * sd * (HALF - 3), 0, 1.15, elev[i] - 2, 1.15);
        put(cap, px[i], elev[i] - 3.2, pz[i], yaw, (HALF + 3) * 2, 1.2, 2.4);
      }
    }
    if (a0 >= 0) {
      const gl = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 3), side: THREE.DoubleSide }), gl2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, 2.6), side: THREE.DoubleSide });
      world.add(ribbonRange(a0, a1, HALF + 1.6, -2.2, HALF + 1.6, -1.9, 6, gl), ribbonRange(a0, a1, -HALF - 1.6, -2.2, -HALF - 1.6, -1.9, 6, gl2));
    }
  }
  // ---- neon ferris wheel in the park ----
  {
    const fi = Math.floor(M * .275); let fx = 0, fz = 0, found = false;
    for (const sd of [1, -1]) for (const off of [86, 100, 74, 115]) { if (found) break; const [x, z] = sideOfPoint(fi, sd, HALF + off); if (clear(x, z, 44)) { fx = x; fz = z; found = true; } }
    if (found) {
      const R = 34, hub = 40, g = new THREE.Group(), wheel = new THREE.Group();
      const m1 = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .5, 2.6) }), m2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 3) }), m3 = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.2, 1.5) });
      wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, .45, 6, 64), m1), new THREE.Mesh(new THREE.TorusGeometry(R * .62, .3, 6, 48), m2));
      const gon = [];
      for (let k = 0; k < 20; k++) {
        const a = k / 20 * Math.PI * 2, sp = new THREE.Mesh(new THREE.BoxGeometry(.28, R, .28), m3); sp.position.set(Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0); sp.rotation.z = -a; wheel.add(sp);
        const gd = new THREE.Group(), cab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.6, 3), new THREE.MeshBasicMaterial({ color: k % 2 ? new THREE.Color(2.6, 1.6, .4) : new THREE.Color(.6, 2.2, 2.8) })); cab.position.y = -1.9; gd.add(cab);
        gd.position.set(Math.sin(a) * R, Math.cos(a) * R, 0); wheel.add(gd); gon.push(gd);
      }
      wheel.position.y = hub; g.add(wheel);
      const lg = new THREE.MeshStandardMaterial({ color: 0x2a2548, roughness: .5, metalness: .6 });
      for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, hub + 4, 1.6), lg); leg.position.set(sd * 11, hub / 2, 0); leg.rotation.z = -sd * .26; g.add(leg); }
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff55e0, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halo.scale.set(110, 110, 1); halo.position.y = hub; g.add(halo);
      const i = fi; g.rotation.y = Math.atan2(nx[i], nz[i]); g.position.set(fx, 0, fz); world.add(g);
      worldAnim.push(dt => { wheel.rotation.z -= dt * .09; gon.forEach(d => { d.rotation.z = -wheel.rotation.z; }); });
    }
  }
  // ---- ad blimps drifting over the skyline ----
  {
    const blimps = [];
    [['NEON', '#19f0ff'], ['24H', '#ff2bd6']].forEach(([t, c], k) => {
      const g = new THREE.Group(), hull = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: 0x2a2548, roughness: .5, metalness: .4, emissive: 0x120c30, emissiveIntensity: 1 })); hull.scale.set(34, 11, 11); g.add(hull);
      for (const sd of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshBasicMaterial({ map: signTex(t, c), transparent: true })); pl.position.set(0, 1, sd * 11.2); if (sd < 0) pl.rotation.y = Math.PI; g.add(pl); }
      const fin = new THREE.Mesh(new THREE.BoxGeometry(8, 9, .4), hull.material); fin.position.set(-33, 4, 0); g.add(fin); const fin2 = fin.clone(); fin2.rotation.x = Math.PI / 2; fin2.position.y = 0; g.add(fin2);
      const sp = new THREE.Sprite(redGlow); sp.scale.set(10, 10, 1); sp.position.set(33, 0, 0); g.add(sp); beacons.push([sp, k * 2]);
      world.add(g); blimps.push([g, 520 + k * 260, .02 + k * .006, k * 3.1, 190 + k * 40]);
    });
    let tb2 = 0; worldAnim.push(dt => { tb2 += dt; blimps.forEach(([g, R, w, ph, y]) => { const a = ph + tb2 * w; g.position.set(Math.cos(a) * R, y + Math.sin(tb2 * .3 + ph) * 4, Math.sin(a) * R); g.rotation.y = -a - Math.PI / 2 + Math.PI; }); });
  }
  // ---- rain falling around the camera ----
  if (!circ.variant) {
    const N = 900, pos = new Float32Array(N * 6), drops = [];
    for (let k = 0; k < N; k++) drops.push([(rr() - .5) * 70, rr() * 40 - 8, (rr() - .5) * 70]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9cc2ff, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rain.frustumCulled = false; rain.renderOrder = 6; world.add(rain);
    worldAnim.push(dt => {
      const cp = camera.position;
      for (let k = 0; k < N; k++) {
        const d = drops[k]; d[1] -= 52 * dt; if (d[1] < -9) d[1] += 40;
        const x = cp.x + ((d[0] + 35 - cp.x) % 70 + 70) % 70 - 35, z = cp.z + ((d[2] + 35 - cp.z) % 70 + 70) % 70 - 35, y = cp.y + d[1];
        pos[k * 6] = x; pos[k * 6 + 1] = y; pos[k * 6 + 2] = z; pos[k * 6 + 3] = x - .25; pos[k * 6 + 4] = y + 1.6; pos[k * 6 + 5] = z;
      }
      g.attributes.position.needsUpdate = true;
    });
  }
  // ---- flickering holo-signs ----
  {
    const fl = signMats.slice(0, 5); let tf = 0; fl.forEach(m => { m.transparent = true; });
    worldAnim.push(dt => { tf += dt; fl.forEach((m, k) => { const s = Math.sin(tf * (3 + k * 1.7) + k * 5); m.opacity = (Math.sin(tf * 41 + k) > .93 && s > .4) ? .25 : .85 + .15 * s; }); });
  }
  insts.forEach(m => { m.count = m.n; });
  let tb = 0; worldAnim.push(dt => { tb += dt; beacons.forEach(([s, ph]) => { s.material.opacity = 1; const on = Math.sin(tb * 2.2 + ph) > .3 ? 1 : .15; s.scale.setScalar(on > .5 ? 7 : 1.5); }); });
}


/* ======================= mountains (day circuit) ======================= */
function hash2(ix, iz) { let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash2(ix, iz), hash2(ix + 1, iz), u), lerp(hash2(ix, iz + 1), hash2(ix + 1, iz + 1), u), v);
}
function fbm(x, z) { let s = 0, a = .5, f = 1; for (let o = 0; o < 5; o++) { s += a * vnoise(x * f, z * f); f *= 2; a *= .5; } return s; }
// (sstep defined in constants.js)
// (nearestFast defined in tracks.js)
const _t = { y: 0, d: 0, hr: 0, i: 0 };
function terrainH(x, z) {
  const i = nearestFast(x, z), d = Math.hypot(x - px[i], z - pz[i]), hr = elev[i];
  const bed = hr - 1.2 - clamp(d - 9, 0, 13) * .1;
  const t = sstep(22, 130, d);
  _t.i = i;
  if (circ.hawaii) {
    const rr = Math.hypot(x - hwCx, z - hwCz);
    if (!pointInTrack(x, z)) _t.y = hr - 1.2 - sstep(14, 125, d) * (hr + 10) + fbm(x * .02, z * .02) * sstep(30, 80, d) * 1.2;      // beach shelving into the sea
    else {
      const vc = Math.max(0, 1 - rr / hwRin), far = hr + 4 + fbm(x * .008, z * .008) * 14 + sstep(40, 300, d) * (30 + fbm(x * .006 + 7, z * .006) * 60) + 175 * Math.pow(vc, 1.25) * sstep(60, 260, d) + fbm(x * .02 + 2, z * .02) * 8 * sstep(100, 300, d);
      _t.y = bed * (1 - t) + far * t;
    }
    _t.d = d; _t.hr = hr; return _t;
  }
  if (circ.paris) {
    let y = hr - .03 + sstep(60, 400, d) * fbm(x * .008, z * .008) * 2.5;
    y += 85 * Math.exp(-(Math.pow(x - PL.hill[0], 2) + Math.pow(z - PL.hill[1], 2)) / (2 * 170 * 170));
    const rx = riverX(z), rdx = Math.abs(x - rx), hw = riverHW(z), kr = 1 - sstep(hw - 2, hw + 11, rdx);
    let ik = 0;
    if (kr > 0) { const ie = (x - rx) / ISL.a, iz = z / ISL.b; ik = 1 - sstep(.8, 1.0, Math.sqrt(ie * ie + iz * iz)); y = lerp(y, -4.2, kr); y = lerp(y, 1.5, ik); }
    _t.y = y; _t.d = d; _t.hr = hr; _t.kr = kr; _t.ik = ik; return _t;
  }
  if (circ.paz) {
    const farP = hr + 6 + fbm(x * .006, z * .006) * 14 + 270 * Math.pow(sstep(60, 720, d), 1.15) + fbm(x * .003 + 4, z * .003) * 90 * sstep(300, 900, d);
    _t.y = bed * (1 - t) + farP * t; _t.d = d; _t.hr = hr;
    return _t;
  }
  if (circ.desert) {
    const dn = fbm(x * .004, z * .004), dn2 = fbm(x * .016 + 5, z * .016), mesa = sstep(.60, .64, fbm(x * .0011 + 30, z * .0011 + 9));
    const farD = hr + 4 + dn * 40 + dn2 * 5 + mesa * (70 + fbm(x * .01, z * .01) * 50) * sstep(150, 500, d);
    _t.y = bed * (1 - t) + farD * t; _t.d = d; _t.hr = hr;
    return _t;
  }
  const far = hr + 10 + fbm(x * .006, z * .006) * 45 + Math.pow(fbm(x * .0011 + 7, z * .0011 - 3), 1.8) * 1.9 * 340 * (.25 + .75 * sstep(120, 700, d));
  _t.y = bed * (1 - t) + far * t; _t.d = d; _t.hr = hr;
  return _t;
}
function detailTex(kind) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(236,236,236)'; g.fillRect(0, 0, w, h);
    const wrap = fn => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy); };
    const n = kind === 'sand' ? 900 : 2600;
    for (let i = 0; i < n; i++) {
      const x = srnd() * w, y = srnd() * h, v = Math.floor(150 + srnd() * 90), a = .15 + srnd() * .3;
      g.fillStyle = `rgba(${v},${v},${v},${a})`;
      if (kind === 'sand') { const ln = 10 + srnd() * 40; wrap((ox, oy) => g.fillRect(x + ox, y + oy, ln, 1 + srnd() * 1.5)); }
      else { const r = 1 + srnd() * (kind === 'grass' ? 3 : 5); wrap((ox, oy) => { g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); }); }
    }
  }, true);
}
function buildMountains() {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < M; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); z0 = Math.min(z0, pz[i]); z1 = Math.max(z1, pz[i]); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, size = Math.max(x1 - x0, z1 - z0) + (circ.paris ? 2300 : 3200), SEG = circ.paris ? 480 : 240;
  if (circ.paris) parisLayout();
  if (circ.hawaii) {
    hwCx = cx; hwCz = cz; let sr = 0;
    for (let i = 0; i < M; i++) { hwR[i] = Math.hypot(px[i] - cx, pz[i] - cz); sr += hwR[i]; }
    hwRin = sr / M * 1.15;
  }
  const geo = new THREE.PlaneGeometry(size, size, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k) + cx, z = pos.getZ(k) + cz, t = terrainH(x, z), y = t.y, d = t.d;
    pos.setXYZ(k, x, y, z);
    const n = fbm(x * .02, z * .02), n2 = vnoise(x * .15, z * .15);
    if (circ.hawaii) {
      const jungle = n > .52 ? 1 : 0, hi = sstep(120, 250, y), uu = t.i / M, lava = sstep(.53, .57, uu) * (1 - sstep(.70, .74, uu)) * sstep(12, 34, d);
      let r, g, b;
      if (y < .6) { r = .55 + n2 * .05; g = .56 + n2 * .04; b = .5; }
      else if (y < 2.4 && d > 14) { const w = sstep(.6, 1.6, y); r = lerp(.62, .93, w) + n2 * .03; g = lerp(.55, .84, w) + n2 * .03; b = lerp(.4, .62, w); }
      else if (d < 26) { r = .5 + n2 * .04; g = .46 + n2 * .03; b = .34; }
      else { r = lerp(lerp(.2, .09, jungle), .13, hi) + n2 * .04; g = lerp(lerp(.46, .3, jungle), .27, hi) + n2 * .05; b = lerp(lerp(.12, .09, jungle), .1, hi); }
      if (lava > .01) { const crack = n2 < .12 ? 1 : 0; r = lerp(r, .1 + n2 * .06 + crack * .5, lava); g = lerp(g, .09 + n2 * .05 + crack * .16, lava); b = lerp(b, .09 + n2 * .04, lava); }
      cols[k * 3] = r; cols[k * 3 + 1] = g; cols[k * 3 + 2] = b; continue;
    }
    if (circ.paris) {
      const eD = Math.hypot(x - PL.E[0], z - PL.E[1]), kD = Math.hypot(x - PL.K[0], z - PL.K[1]), pD = Math.hypot(x - PL.plaza[0], z - PL.plaza[1]);
      let r = .43 + n2 * .04, g = .41 + n2 * .04, b = .37 + n2 * .03;
      if (d < 26) { r = .37 + n2 * .03; g = .36 + n2 * .03; b = .34 + n2 * .03; }
      const lawn = Math.max((1 - sstep(125, 185, eD)) * sstep(20, 42, d), sstep(8, 55, y - t.hr) * sstep(15, 60, d) * (t.kr > 0 ? 0 : 1));
      r = lerp(r, .2 + n2 * .05, lawn); g = lerp(g, .42 + n2 * .06, lawn); b = lerp(b, .13, lawn);
      const grav = Math.max(1 - sstep(PL.plazaR * .75, PL.plazaR * 1.1, pD), 1 - sstep(PL.KR - 30, PL.KR - 6, kD));
      r = lerp(r, .62, grav); g = lerp(g, .56, grav); b = lerp(b, .45, grav);
      if (t.kr > .02) { const bed = sstep(.85, 1, t.kr); r = lerp(.62, .2, bed); g = lerp(.6, .27, bed); b = lerp(.54, .23, bed); if (t.ik > .3) { r = .52; g = .56; b = .44; } }
      cols[k * 3] = r; cols[k * 3 + 1] = g; cols[k * 3 + 2] = b; continue;
    }
    if (circ.paz) {
      const uu = t.i / M, dry = .9 + n2 * .12, scrub = n > .56 ? 1 : 0, hi = sstep(220, 400, y);
      const yungas = sstep(.18, .26, uu) * (1 - sstep(.42, .48, uu));
      const badlands = sstep(.66, .74, uu) * (1 - sstep(.96, 1.0, uu));
      let r, g, b;
      if (d < 26) { r = .42 + n2 * .04; g = .38 + n2 * .03; b = .34; }
      else {
        r = lerp(lerp(.52, .34, scrub) * dry, .5, hi);
        g = lerp(lerp(.37, .38, scrub) * dry, .44, hi);
        b = lerp(lerp(.25, .2, scrub) * dry, .4, hi);
        // Yungas: greener terraced slopes
        r = lerp(r, (.28 + n2 * .06) * (1 - hi * .4), yungas * .7);
        g = lerp(g, (.42 + n * .08) * (1 - hi * .2), yungas * .7);
        b = lerp(b, (.20 + n2 * .04), yungas * .6);
        // Valle de la Luna: eroded terracotta & cream clay strata
        const strata = .5 + .5 * Math.sin(y * .48 + n * 5.5);
        r = lerp(r, lerp(.58, .74, strata) * dry, badlands * .75);
        g = lerp(g, lerp(.36, .54, strata) * dry, badlands * .75);
        b = lerp(b, lerp(.24, .36, strata) * dry, badlands * .75);
      }
      cols[k * 3] = r; cols[k * 3 + 1] = g; cols[k * 3 + 2] = b; continue;
    }
    if (circ.desert) {
      const rock = sstep(30, 80, y - t.hr), st = .5 + .5 * Math.sin(y * .45 + n * 6), sand = .9 + n2 * .1 + n * .15;
      let r, g, b;
      if (d < 26) { r = .5 + n2 * .05; g = .42 + n2 * .04; b = .35; }
      else { r = lerp(.8 * sand, .55 * (.8 + st * .3), rock); g = lerp(.58 * sand, .28 * (.8 + st * .3), rock); b = lerp(.36 * sand, .17 * (.8 + st * .3), rock); }
      cols[k * 3] = r; cols[k * 3 + 1] = g; cols[k * 3 + 2] = b; continue;
    }
    let r, g, b;
    {   // snowbound alpine pass: deep snow almost everywhere, frosty earth and pine-green showing through at the lowest, windswept spots
      const sn = sstep(16, 70, y + (n - .5) * 70 + n2 * 10), earth = n > .52 ? 1 : 0, w = .93 + n2 * .07;
      const gr = lerp(.30, .22, earth), gg = lerp(.34, .26, earth), gb = lerp(.27, .2, earth);
      r = lerp(gr, .88 * w, sn); g = lerp(gg, .92 * w, sn); b = lerp(gb, 1.0 * w, sn);
      if (d < 26) { const sl = sstep(14, 26, d); r = lerp(.55, r, sl) + n2 * .02; g = lerp(.57, g, sl) + n2 * .02; b = lerp(.6, b, sl) + n2 * .02; }
    }
    cols[k * 3] = r; cols[k * 3 + 1] = g; cols[k * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  {   // bare rock on steep faces
    const nr = geo.attributes.normal, rc = circ.desert ? [.5, .27, .17] : circ.paz ? [.46, .38, .33] : circ.hawaii ? [.2, .17, .15] : [.4, .38, .36];
    for (let k = 0; k < nr.count; k++) {
      const f = clamp((.86 - nr.getY(k)) / .2, 0, 1) * .92; if (f <= 0) continue;
      const v = .8 + vnoise(pos.getX(k) * .13, pos.getZ(k) * .13) * .45;
      cols[k * 3] = lerp(cols[k * 3], rc[0] * v, f); cols[k * 3 + 1] = lerp(cols[k * 3 + 1], rc[1] * v, f); cols[k * 3 + 2] = lerp(cols[k * 3 + 2], rc[2] * v, f);
    }
  }
  const terrain = new THREE.Mesh(geo, addDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .3 }), { amp: circ.desert ? .8 : 1.1, bump: circ.desert ? 1.2 : 1, slope: true, rock: circ.desert ? [.52, .3, .2] : circ.hawaii ? [.22, .19, .16] : circ.paz ? [.46, .39, .34] : [.43, .41, .39], scale: circ.desert ? .8 : 1 }));
  groundScan(terrain.material, landscapeScan(), size, size, circ.paris ? 7 : circ.hawaii ? 14 : 10);
  terrain.frustumCulled = false; terrain.name = 'terrain'; world.add(terrain);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const ground = terrainSampler(pos, size, SEG, cx, cz), lots = hillsideLots(ground);
  if (circ.desert) { buildDesertProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps); buildDesertExtras(lots); }
  else if (circ.hawaii) { buildHawaiiProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps, size, lots); const hk = makeKit(); buildChevrons(hk); hk.finish(); buildBirds('gull'); }
  else if (circ.paris) { buildParisProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps); buildBirds('pigeon'); }
  else if (circ.paz) { buildPazProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps, ground, lots); const pk = makeKit(); buildChevrons(pk); pk.finish(); buildBirds('condor'); }
  else {
  // pines
  const NT = 900;
  const trunkG = new THREE.CylinderGeometry(.28, .42, 2.6, 6); trunkG.translate(0, 1.3, 0);
  const snowCone = (r, h, ty) => { const g = new THREE.ConeGeometry(r, h, 7, 4); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let v = 0; v < p.count; v++) { const t = (p.getY(v) + h / 2) / h, f = sstep(.12, .52, t), gv = .85 + vnoise(p.getX(v) * 3, p.getZ(v) * 3) * .3; c[v * 3] = lerp(.07, .94, f) * gv; c[v * 3 + 1] = lerp(.2, .96, f) * gv; c[v * 3 + 2] = lerp(.1, 1, f) * gv; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.translate(0, ty, 0); return g; };
  const lowG = snowCone(2.6, 7, 5.2);
  const upG = snowCone(1.9, 5.5, 9);
  const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), NT);
  const lows = new THREE.InstancedMesh(lowG, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .9, flatShading: true }), NT);
  const ups = new THREE.InstancedMesh(upG, lows.material, NT);
  let nt = 0; const col = new THREE.Color();
  for (let tries = 0; tries < 6000 && nt < NT; tries++) {
    const x = cx + (srnd() - .5) * (x1 - x0 + 700), z = cz + (srnd() - .5) * (z1 - z0 + 700);
    const t = terrainH(x, z);
    if (t.d < 15 || t.d > 330 || t.y > 190) continue;
    if (fbm(x * .004 + 11, z * .004) < .42 && t.d > 40) continue;
    const s = .8 + srnd() * 1.1; q.setFromAxisAngle(up, srnd() * 6.28);
    m4.compose(ps.set(x, t.y - .2, z), q, sc.set(s, s * (.9 + srnd() * .5), s));
    trunks.setMatrixAt(nt, m4); lows.setMatrixAt(nt, m4); ups.setMatrixAt(nt, m4);
    const tv = .9 + srnd() * .12; col.setRGB(tv, tv, tv * 1.02);
    lows.setColorAt(nt, col); ups.setColorAt(nt, col); nt++;
  }
  trunks.count = lows.count = ups.count = nt;
  trunks.frustumCulled = lows.frustumCulled = ups.frustumCulled = false;
  world.add(trunks, lows, ups);

  // roadside rocks
  const NR = 140, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.3, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), NR);
  for (let k = 0; k < NR; k++) {
    const i = Math.floor(srnd() * M), side = srnd() < .5 ? -1 : 1, off = HALF + 3 + srnd() * 30;
    const x = px[i] + nx[i] * side * off, z = pz[i] + nz[i] * side * off, t = terrainH(x, z), s = .5 + srnd() * 1.6;
    q.setFromAxisAngle(up, srnd() * 6.28);
    m4.compose(ps.set(x, t.y + s * .3, z), q, sc.set(s * (1 + srnd() * .6), s * .8, s));
    rocks.setMatrixAt(k, m4); const g = .3 + srnd() * .15; col.setRGB(g, g * .95, g * .9); rocks.setColorAt(k, col);   // snow-dusted boulders (white cap added below)
  }
  rocks.frustumCulled = false; world.add(rocks);
  buildAlpsExtras(lots);
  }
  // yellow curve markers on the tight bends
  const posts = [];
  for (let i = 0; i < M; i += 6) if (curv[i] > 1 / 95) posts.push(i);
  if (posts.length) {
    const pg = new THREE.BoxGeometry(.9, 1.2, .12), pmesh = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.2, .1) }), posts.length * 2);
    let k = 0;
    posts.forEach(i => { for (const sd of [-1, 1]) { q.setFromAxisAngle(up, Math.atan2(tx[i], tz[i])); m4.compose(ps.set(px[i] + nx[i] * sd * (HALF + 2.2), elev[i] + .9, pz[i] + nz[i] * sd * (HALF + 2.2)), q, sc.set(1, 1, 1)); pmesh.setMatrixAt(k++, m4); } });
    pmesh.frustumCulled = false; world.add(pmesh);
  }
  lots.finish();
}

function buildHawaiiProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps, size, lots) {
  const col = new THREE.Color();
  // ---- sea: depth-shaded vertex colours (white surf -> turquoise shallows -> deep blue), animated ripples ----
  {
    const SZ = 6400, N = 200, wg = new THREE.PlaneGeometry(SZ, SZ, N, N); wg.rotateX(-Math.PI / 2);
    const wp = wg.attributes.position, wc = new Float32Array(wp.count * 3);
    for (let k = 0; k < wp.count; k++) {
      const x = wp.getX(k) + cx, z = wp.getZ(k) + cz; wp.setXYZ(k, x, 0, z);
      const dep = -terrainH(x, z).y;
      const f = sstep(0, 1.1, dep), sh = sstep(.8, 7, dep), dp = sstep(6, 40, dep);
      let r = lerp(.95, .12, f), g = lerp(.98, .8, f), b = lerp(.95, .76, f);
      r = lerp(r, .02, sh * .7); g = lerp(g, .45, sh * .55); b = lerp(b, .62, sh * .5);
      r = lerp(r, .01, dp); g = lerp(g, .2, dp); b = lerp(b, .42, dp);
      wc[k * 3] = r; wc[k * 3 + 1] = g; wc[k * 3 + 2] = b;
    }
    wg.setAttribute('color', new THREE.BufferAttribute(wc, 3));
    const rip = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) { const x = srnd() * w, y = srnd() * h, l = 6 + srnd() * 22, v = srnd() > .5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},.28)`; g.lineWidth = 1 + srnd() * 1.4; for (const ox of [-w, 0, w]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + l / 2, y + 2 - srnd() * 4, x + ox + l, y); g.stroke(); } }
    }, true);
    rip.repeat.set(SZ / 24, SZ / 24);
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, bumpMap: rip, bumpScale: .5, roughness: .3, metalness: 0, envMapIntensity: .35, transparent: true, opacity: .96 });
    const sea = new THREE.Mesh(wg, wm); sea.frustumCulled = false; sea.name = 'sea'; world.add(sea);
    worldAnim.push(dt => { rip.offset.x += dt * .004; rip.offset.y += dt * .0025; });
  }
  // ---- palms: curved trunk + drooping fronds ----
  const frond = []; {
    const SEGS = 5, L = 5.2;
    for (let f = 0; f < 9; f++) {
      const a = f / 9 * Math.PI * 2 + (f % 2) * .2, ca = Math.cos(a), sa = Math.sin(a), pos = [];
      for (let k = 0; k <= SEGS; k++) {
        const u = k / SEGS, r = u * L, y = 1.3 * Math.sin(u * 2.1) - u * u * 2.6, wd = .75 * Math.sin(Math.min(1, u * 1.15 + .12) * Math.PI) * (1 - u * .35);
        pos.push([ca * r - sa * wd, y, sa * r + ca * wd], [ca * r + sa * wd, y, sa * r - ca * wd]);
      }
      for (let k = 0; k < SEGS; k++) { const a0 = pos[k * 2], b0 = pos[k * 2 + 1], a1 = pos[k * 2 + 2], b1 = pos[k * 2 + 3]; frond.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1); }
    }
  }
  const crownG = new THREE.BufferGeometry(); crownG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(frond), 3)); crownG.computeVertexNormals();
  const trunkG = new THREE.CylinderGeometry(.2, .36, 1, 6, 4); trunkG.translate(0, .5, 0);
  { const tp = trunkG.attributes.position; for (let k = 0; k < tp.count; k++) { const y = tp.getY(k); tp.setX(k, tp.getX(k) + y * y * 1.3); } trunkG.computeVertexNormals(); }
  const NP = 800;
  const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x8a6d4c, roughness: 1 }), NP);
  const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8, side: THREE.DoubleSide }), NP);
  let np = 0;
  const addPalm = (x, y, z) => {
    if (np >= NP) return; const h = 7 + srnd() * 7, yaw = srnd() * 6.28, sc1 = .8 + srnd() * .5;
    q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, y - .3, z), q, sc.set(1, h, 1)); trunks.setMatrixAt(np, m4);
    // trunk leans toward +x of its own frame by about .12*h
    const tip = new THREE.Vector3(1.3 * Math.cos(yaw), h, -1.3 * Math.sin(yaw));
    m4.compose(ps.set(x + tip.x, y - .3 + h - .3, z + tip.z), q.setFromAxisAngle(up, srnd() * 6.28), sc.set(sc1, sc1, sc1)); crowns.setMatrixAt(np, m4);
    col.setRGB(.1 + srnd() * .1, .36 + srnd() * .14, .08 + srnd() * .06); crowns.setColorAt(np, col); np++;
  };
  for (const sd of [-1, 1]) for (let i = 2; i < M; i += 5) { if (srnd() < .35) continue; const off = HALF + 3 + srnd() * 6; addPalm(px[i] + nx[i] * sd * off, elev[i] - 1.2, pz[i] + nz[i] * sd * off); }
  for (let tries = 0; tries < 9000 && np < NP; tries++) {
    const x = cx + (srnd() - .5) * (x1 - x0 + 900), z = cz + (srnd() - .5) * (z1 - z0 + 900), t = terrainH(x, z);
    if (t.d < 16 || t.d > 260 || t.y < 1.5 || t.y > 120 || fbm(x * .006 + 5, z * .006) < .35) continue; addPalm(x, t.y, z);
  }
  trunks.count = np; crowns.count = np; trunks.frustumCulled = crowns.frustumCulled = false; world.add(trunks, crowns);

  // ---- tropical bushes with hibiscus, boulders of black lava, beach umbrellas ----
  const NBH = 420, bushG = new THREE.IcosahedronGeometry(1, 1), bushes = new THREE.InstancedMesh(bushG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), NBH);
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(.35, 6, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), NBH * 3);
  let nb = 0, nf = 0; const fcols = [[.95, .12, .2], [1, .45, .7], [1, .8, .1], [1, 1, 1], [1, .35, .1]];
  for (let tries = 0; tries < 6000 && nb < NBH; tries++) {
    const i = Math.floor(srnd() * M), sd = srnd() < .5 ? -1 : 1, off = HALF + 2.5 + srnd() * 14;
    const x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off, t = terrainH(x, z); if (t.y < 1.6) continue;
    const s = .9 + srnd() * 1.1; q.setFromAxisAngle(up, srnd() * 6.28); m4.compose(ps.set(x, t.y + s * .35, z), q, sc.set(s * 1.3, s * .8, s * 1.3)); bushes.setMatrixAt(nb, m4);
    col.setRGB(.1 + srnd() * .08, .32 + srnd() * .14, .07 + srnd() * .05); bushes.setColorAt(nb, col); nb++;
    if (srnd() < .55) { const fc = fcols[Math.floor(srnd() * fcols.length)]; for (let k = 0; k < 3; k++) { m4.compose(ps.set(x + (srnd() - .5) * s * 1.8, t.y + s * (.7 + srnd() * .4), z + (srnd() - .5) * s * 1.8), q.identity(), sc.set(1, 1, 1)); flowers.setMatrixAt(nf, m4); col.setRGB(fc[0], fc[1], fc[2]); flowers.setColorAt(nf, col); nf++; } }
  }
  bushes.count = nb; flowers.count = nf; bushes.frustumCulled = flowers.frustumCulled = false; world.add(bushes, flowers);
  const NRK = 160, lava = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.2, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), NRK);
  for (let k = 0; k < NRK; k++) {
    const i = Math.floor(srnd() * M), sd = srnd() < .5 ? -1 : 1, off = HALF + 3 + srnd() * 22, x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off, t = terrainH(x, z), s = .5 + srnd() * 1.8;
    q.setFromAxisAngle(up, srnd() * 6.28); m4.compose(ps.set(x, Math.max(t.y, -.3) + s * .05, z), q, sc.set(s * 1.2, s * .8, s)); lava.setMatrixAt(k, m4); const g = .12 + srnd() * .1; col.setRGB(g, g * .95, g * .92); lava.setColorAt(k, col);
  }
  lava.frustumCulled = false; world.add(lava);
  const NU = 60, poleU = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .04, 2.4, 4), new THREE.MeshStandardMaterial({ color: 0xeeeeee }), NU), topU = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, .6, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 }), NU);
  let nu = 0; const ucol = [[1, .2, .25], [.1, .65, .95], [1, .85, .1], [1, .45, .1], [.95, .95, .95], [.2, .8, .5]];
  for (let tries = 0; tries < 5000 && nu < NU; tries++) {
    const i = Math.floor(srnd() * M), sd = srnd() < .5 ? -1 : 1, off = HALF + 12 + srnd() * 50, x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off, t = terrainH(x, z);
    if (t.y < .6 || t.y > 2.2) continue;
    q.setFromAxisAngle(up, 0); m4.compose(ps.set(x, t.y + 1.2, z), q, sc.set(1, 1, 1)); poleU.setMatrixAt(nu, m4);
    m4.compose(ps.set(x, t.y + 2.55, z), q, sc.set(1, 1, 1)); topU.setMatrixAt(nu, m4); const c = ucol[Math.floor(srnd() * ucol.length)]; col.setRGB(c[0], c[1], c[2]); topU.setColorAt(nu, col); nu++;
  }
  poleU.count = topU.count = nu; poleU.frustumCulled = topU.frustumCulled = false; world.add(poleU, topU);

  buildHawaiiExtras(cx, cz, m4, q, up, sc, ps, lots);
  // ---- hazy islands on the horizon ----
  [[.5, 2700, 190, 420], [2.4, 3000, 150, 360]].forEach(([a, dist, hgt, rad]) => {
    const g = new THREE.ConeGeometry(rad, hgt, 12, 4); g.translate(0, hgt / 2, 0);
    const pp = g.attributes.position, cc = new Float32Array(pp.count * 3);
    for (let k = 0; k < pp.count; k++) { const nz = fbm(pp.getX(k) * .006 + a, pp.getZ(k) * .006); const yy = pp.getY(k) / hgt; if (yy < .95) { pp.setX(k, pp.getX(k) + (nz - .5) * 120); pp.setZ(k, pp.getZ(k) + (nz - .5) * 120); } cc[k * 3] = .45; cc[k * 3 + 1] = .62; cc[k * 3 + 2] = .7; }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.position.set(cx + Math.cos(a) * dist, -4, cz + Math.sin(a) * dist); m.frustumCulled = false; world.add(m);
  });
}
function buildHawaiiExtras(cx, cz, m4, q, up, sc, ps, lots) {
  const col = new THREE.Color(), rr = () => srnd();
  const inner = new Int8Array(M);
  for (let i = 0; i < M; i++) inner[i] = pointInTrack(px[i] + nx[i] * 30, pz[i] + nz[i] * 30) ? 1 : -1;   // +1: the land side of the road, -1: the sea side
  const at = (i, sd, off) => [px[i] + nx[i] * sd * off, pz[i] + nz[i] * sd * off];
  const U = i => i / M;
  const insts = [], inst = (g, mat, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.n = 0; insts.push(m); world.add(m); return m; };
  const put = (m, x, y, z, yaw, sx, sy, sz, c) => { q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, y, z), q, sc.set(sx, sy, sz)); if (m.n >= m.instanceMatrix.count) return; m.setMatrixAt(m.n, m4); if (c) { col.setRGB(c[0], c[1], c[2]); m.setColorAt(m.n, col); } m.n++; };
  // ---- resort strip: 3D low-poly Kenney hotel towers & coastal villas along the beach straight ----
  {
    const tex = canvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 16; r++) for (let c = 0; c < 6; c++) { g.fillStyle = '#5f87a8'; g.fillRect(c * 21 + 4, r * 16 + 3, 13, 9); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(c * 21 + 4, r * 16 + 3, 13, 3); }
      for (let r = 0; r < 16; r++) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, r * 16 + 13, w, 2); }
    }, true);
    const hMat = new THREE.MeshStandardMaterial({ map: tex, roughness: .78 });
    const hPools = ['sky1', 'sky3', 'tow0', 'tow2', 'com1', 'com3'].map(k => inst(assetBldGeo(k), hMat, 30));
    const vMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .85 });
    const vPools = ['sub0', 'sub1', 'sub2', 'sub3'].map(k => inst(assetBldGeo(k), vMat, 40));
    for (let i = Math.floor(M * .03); i < M * .22; i += 10) {
      const sd = inner[i], [x, z] = at(i, sd, HALF + 38 + rr() * 8), t = terrainH(x, z), h = 28 + rr() * 54, w = 22 + rr() * 9;
      const hm = hPools[Math.floor(rr() * hPools.length)];
      const tint = circ.sceneIndex === 2 ? [[1, .65, .55], [.48, .76, .87], [1, .88, .62]][i % 3]
        : [1, .98 - rr() * .1, .92 - rr() * .1];
      if ((i - Math.floor(M * .03)) % 30 === 20) lots.put('hotel', x, z, Math.atan2(tx[i], tz[i]) + sd * Math.PI / 2, 20, 36, 20);
      else put(hm, x, t.y - 1, z, Math.atan2(tx[i], tz[i]), w, h, 16, tint);
    }
    for (let i = Math.floor(M * .74); i < M * .97; i += 7) {
      const sd = inner[i], [x, z] = at(i, sd, HALF + 24 + rr() * 14), t = terrainH(x, z);
      if (t.y < 1.5) continue;
      const vm = vPools[Math.floor(rr() * vPools.length)];
      put(vm, x, t.y - .5, z, Math.atan2(tx[i], tz[i]) + (rr() - .5) * .4, 10 + rr() * 4, 7 + rr() * 3.5, 9 + rr() * 3, [1, .96, .9]);
    }
  }
  // ---- jungle tunnel: broad canopies leaning over the climb ----
  {
    const trunk = inst(new THREE.CylinderGeometry(.5, .9, 1, 6), new THREE.MeshStandardMaterial({ color: 0x4d3a2a, roughness: 1 }), 400); trunk.geometry.translate(0, .5, 0);
    const crown = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, flatShading: true }), 1200);
    for (let i = Math.floor(M * .34); i < M * .52; i += 3) for (const sd of [-1, 1]) {
      if (rr() < .15) continue;
      const [x, z] = at(i, sd, HALF + 3 + rr() * 4), y = elev[i] - 1, h = 9 + rr() * 6;
      put(trunk, x, y, z, 0, 1, h, 1);
      for (let k = 0; k < 3; k++) { const ex = (rr() - .5) * 4 - sd * nx[i] * 3.5, ez = (rr() - .5) * 4 - sd * nz[i] * 3.5, r = 4.5 + rr() * 3; put(crown, x + (ex), y + h + rr() * 2, z + (ez), rr() * 6, r, r * .6, r, [.06 + rr() * .06, .26 + rr() * .1, .07 + rr() * .04]); }
    }
  }
  // ---- lava field: black rubble, glowing vents ----
  {
    const rub = inst(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), 420);
    for (let k = 0; k < 420; k++) {
      const i = Math.floor(M * (.55 + rr() * .17)), sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, HALF + 3 + rr() * 40), t = terrainH(x, z), s = .5 + rr() * 2;
      put(rub, x, Math.max(t.y, -.2) + s * .1, z, rr() * 6, s * 1.3, s * .8, s, [.07 + rr() * .06, .065 + rr() * .05, .06 + rr() * .05]);
    }
    const vents = [], glow = new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    for (let k = 0; k < 14; k++) {
      const i = Math.floor(M * (.56 + k * .01)), sd = k % 2 ? 1 : -1, [x, z] = at(i, sd, HALF + 6 + rr() * 12), t = terrainH(x, z);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.8, 7), new THREE.MeshStandardMaterial({ color: 0x1a1412, roughness: 1, emissive: 0xff4a10, emissiveIntensity: .6 })); cone.position.set(x, t.y + .7, z); world.add(cone);
      const sp = new THREE.Sprite(glow); sp.scale.set(9, 9, 1); sp.position.set(x, t.y + 2, z); world.add(sp); vents.push(sp);
    }
    let tm = 0; worldAnim.push(dt => { tm += dt; vents.forEach((v, k) => { const s = 8 + Math.sin(tm * 2 + k) * 1.5; v.scale.set(s, s, 1); }); });
  }
  // ---- lighthouse on the cape, with sailboats and a pier near the resort ----
  {
    const i = Math.floor(M * .33), sd = inner[i] * -1, [x, z] = at(i, sd, HALF + 14), y = elev[i] - 1;
    const g = new THREE.Group(), mw = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: .8 }), mr = new THREE.MeshStandardMaterial({ color: 0xd92b2b, roughness: .8 });
    for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(3.3 - k * .35, 3.6 - k * .35, 5, 12), k % 2 ? mr : mw); c.position.y = 2.5 + k * 5; g.add(c); }
    const lant = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3, 10), new THREE.MeshStandardMaterial({ color: 0xffe9a0, emissive: 0xffd060, emissiveIntensity: .8 })); lant.position.y = 26.5; g.add(lant);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3, 10), mr); cap.position.y = 29.5; g.add(cap);
    g.position.set(x, y, z); world.add(g);
    // pier
    const j = Math.floor(M * .1), sj = inner[j] * -1, [x0, z0] = at(j, sj, HALF + 8), wood = new THREE.MeshStandardMaterial({ color: 0x8a6a46, roughness: 1 });
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, .4, 110), wood); pier.position.set(x0 + nx[j] * sj * 55, 1.1, z0 + nz[j] * sj * 55); pier.rotation.y = Math.atan2(nx[j] * sj, nz[j] * sj); world.add(pier);
    for (let k = 0; k < 14; k++) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 3, 5), wood); post.position.set(x0 + nx[j] * sj * (k * 8 + 6) + (k % 2 ? 1.6 : -1.6) * tz[j], 0, z0 + nz[j] * sj * (k * 8 + 6) - (k % 2 ? 1.6 : -1.6) * tx[j]); world.add(post); }
    const boats = [];
    const regatta = circ.sceneIndex === 1;
    for (let k = 0; k < 16; k++) {
      const ii = regatta ? 16 + k * 7 : Math.floor(rr() * M), sk = inner[ii] * -1, off = regatta ? 72 + (k % 3) * 15 : 80 + rr() * 260, [bx, bz] = at(ii, sk, off); if (terrainH(bx, bz).y > -5) continue;
      const b = new THREE.Group(), hull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 })); hull.position.y = .3; b.add(hull);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 9, 4), mw); mast.position.y = 5; b.add(mast);
      const sails = regatta ? [0xff6337, 0xffbb22, 0x0077dd, 0xe83087] : [0xffffff, 0xffe0a0, 0xffb0a0, 0xa0d8ff];
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1.2, .2, 0, 8.6, .2, 0, 1.2, -3.4]), 3)); sg.computeVertexNormals();
      b.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: sails[k % 4], side: THREE.DoubleSide, roughness: .9 })));
      b.position.set(bx, 0, bz); b.rotation.y = regatta ? Math.atan2(tx[ii], tz[ii]) + .45 : rr() * 6.28;
      if (regatta) b.scale.setScalar(1.65);
      world.add(b); boats.push([b, rr() * 6]);
    }
    let tm = 0; worldAnim.push(dt => { tm += dt; boats.forEach(([b, ph]) => { b.position.y = Math.sin(tm * 1.3 + ph) * .25; b.rotation.z = Math.sin(tm * 1.1 + ph) * .05; }); });
  }
  // ---- waterfall down the mountain flank ----
  {
    const i = Math.floor(M * .47), sd = inner[i], [x1, z1] = at(i, sd, 70), [x2, z2] = at(i, sd, 150), t1 = terrainH(x1, z1), t2 = terrainH(x2, z2);
    const tex = canvasTex(32, 256, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.0)'; g.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${.25 + rr() * .6})`; g.fillRect(rr() * w, rr() * h, 1 + rr() * 3, 10 + rr() * 50); } }, true);
    tex.wrapT = THREE.RepeatWrapping;
    const topY = t2.y + 6, len = Math.hypot(Math.hypot(x2 - x1, z2 - z1), topY - t1.y);
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(9, len), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: true }));
    wf.position.set((x1 + x2) / 2, (t1.y + topY) / 2 + 1, (z1 + z2) / 2);
    wf.lookAt(x1 + nx[i] * -sd * 40 * 0 + (x1 - x2) * 3, wf.position.y + (topY - t1.y) * .3, z1 + (z1 - z2) * 3); world.add(wf);
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xdff4ff, transparent: true, opacity: .7, depthWrite: false })); mist.scale.set(36, 18, 1); mist.position.set(x1, t1.y + 5, z1); world.add(mist);
    worldAnim.push(dt => { tex.offset.y -= dt * .9; });
  }
  // ---- rainbow over the bay ----
  {
    const g = new THREE.Group(), cols = [0xff4a4a, 0xff9a3a, 0xffe14a, 0x5ad96a, 0x4ab0ff, 0x6a5aff, 0xb05aff];
    cols.forEach((c, k) => { const m = new THREE.Mesh(new THREE.RingGeometry(900 - k * 22, 922 - k * 22, 64, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .26, fog: false, depthWrite: false, side: THREE.DoubleSide })); g.add(m); });
    const i = Math.floor(M * .08), sd = inner[i] * -1, [bx, bz] = at(i, sd, 1700);
    g.position.set(bx, -30, bz); g.lookAt(px[i], -30, pz[i]); g.renderOrder = -5; world.add(g);
  }
  // ---- beach huts, surfboards, canoes in the village stretch ----
  {
    const hut = inst(new THREE.CylinderGeometry(1.8, 2.2, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 60); hut.geometry.translate(0, 1.2, 0);
    const roof = inst(new THREE.ConeGeometry(3.4, 2.4, 8), new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 1 }), 60); roof.geometry.translate(0, 3.6, 0);
    const boards = inst(new THREE.BoxGeometry(.5, 2.6, .08), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4 }), 120); boards.geometry.translate(0, 1.3, 0);
    const canoe = inst(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7 }), 20);
    const bc = [[1, .3, .3], [.2, .7, 1], [1, .85, .2], [.2, .9, .6], [1, 1, 1], [1, .5, .8]];
    for (let i = Math.floor(M * .78); i < M * .96; i += 8) {
      const sd = inner[i], [x, z] = at(i, sd, HALF + 12 + rr() * 10), t = terrainH(x, z);
      if (t.y < 1.5) continue;
      const c = [.75 + rr() * .2, .62 + rr() * .2, .42];
      put(hut, x, t.y, z, rr() * 6, 1, 1, 1, c); put(roof, x, t.y, z, rr() * 6, 1, 1, 1, [.7 + rr() * .1, .55, .3]);
      for (let k = 0; k < 4; k++) { const cc = bc[Math.floor(rr() * bc.length)]; put(boards, x + (rr() - .5) * 7, t.y, z + (rr() - .5) * 7, rr() * 6, 1, 1, 1, cc); boards.setMatrixAt(boards.n - 1, m4.compose(ps.set(x + (rr() - .5) * 7, t.y, z + (rr() - .5) * 7), q.setFromEuler(new THREE.Euler(.12, rr() * 6, .08)), sc.set(1, 1, 1))); }
    }
    for (let k = 0; k < 12; k++) { const i = Math.floor(M * (.8 + rr() * .15)), sd = inner[i] * -1, [x, z] = at(i, sd, HALF + 20 + rr() * 30), t = terrainH(x, z); if (t.y < .8 || t.y > 3) continue; const cc = bc[k % bc.length]; put(canoe, x, t.y + .3, z, rr() * 6, .9, .5, 4.5, cc); }
  }
  insts.forEach(m => { m.count = m.n; });
}
/* ---------- Paris layout: avenues, a roundabout around the Arc de Triomphe, the Seine with an island, bridges ---------- */
const PR = { x: -75, a: 15, k: .01, ph: .5, w: 29 };
const riverX = z => PR.x + PR.a * Math.sin(z * PR.k + PR.ph);
const riverHW = z => PR.w + 9 * Math.exp(-Math.pow(z / 75, 2));
const ISL = { a: 26, b: 70 };
const PL = { E: [80, 0], K: [-452, 0], KR: 93, plaza: [640, -60], plazaR: 45, hill: [-150, -1050] };
const nearRiver = (x, z, m) => Math.abs(x - riverX(z)) < riverHW(z) + m;
// (pointInTrack defined in tracks.js)
function parisLayout() {
  let best = 0, bp = null;
  for (let x = 400; x <= 800; x += 10) for (let z = -300; z <= 300; z += 10) {
    if (!pointInTrack(x, z)) continue;
    const i = nearestFast(x, z), d = Math.hypot(x - px[i], z - pz[i]);
    if (d > best) { best = d; bp = [x, z]; }
  }
  if (bp) { PL.plaza = bp; PL.plazaR = clamp(best - 16, 22, 50); }
}
function buildParisProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps) {
  const col = new THREE.Color(), sq = v => v * v, GL2 = !!renderer.capabilities.isWebGL2;
  const rnd = () => srnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const baseY = elev.reduce((a, b) => a + b, 0) / M - 5;
  // ---------- facade atlases: 6 architectural styles (shop / balcony floor / plain floor / attic, one bay each) ----------
  const speck = (g, n, w, h, lo, hi, a) => {
    for (let i = 0; i < n; i++) {
      const v = lo + rnd() * (hi - lo);
      g.fillStyle = `rgba(${v},${v - 6},${v - 18},${a})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  };

  // win helper: draws authentic Parisian French casement windows
  // style: 0=Haussmann Classique, 1=Louis XIII Brique & Pierre, 2=Imperial Grand Boulevard, 3=Montmartre/Marais, 4=Art Nouveau, 5=Rive Gauche Chic
  const win = (g, x, y, w, h, style) => {
    // Window reveal & stone surround
    if (style === 1) { // Louis XIII: stone quoin surround around window
      g.fillStyle = '#f0e8d6'; g.fillRect(x - 9, y - 10, w + 18, h + 18);
      g.fillStyle = 'rgba(100,85,70,.4)'; g.fillRect(x - 11, y - 12, w + 22, 4);
    } else if (style === 2) { // Imperial: grand molded pediment
      g.fillStyle = 'rgba(110,95,70,.5)'; g.fillRect(x - 12, y - 15, w + 24, 6);
      g.fillStyle = '#f3e6ca'; g.fillRect(x - 8, y - 9, w + 16, h + 15);
      g.fillStyle = '#dec08a'; g.fillRect(x + w / 2 - 6, y - 12, 12, 10);
    } else if (style === 4) { // Art Nouveau: sculpted organic curve arch
      g.fillStyle = '#fbf6ec'; g.fillRect(x - 7, y - 8, w + 14, h + 14);
      g.fillStyle = '#dfd2bc'; g.beginPath(); g.arc(x + w / 2, y + 2, w / 2 + 6, Math.PI, 0); g.fill();
    } else {
      g.fillStyle = 'rgba(110,98,80,.45)'; g.fillRect(x - 10, y - 13, w + 20, 5);
      g.fillStyle = style === 5 ? '#f5f3ee' : 'rgba(255,253,244,.8)'; g.fillRect(x - 7, y - 8, w + 14, h + 12);
    }

    // Glass recess with sky reflection
    g.fillStyle = '#222b3d'; g.fillRect(x, y, w, h);
    const gr = g.createLinearGradient(0, y, 0, y + h);
    if (style === 4) {
      gr.addColorStop(0, '#588b78'); gr.addColorStop(.2, '#485e78'); gr.addColorStop(1, '#1b2230');
    } else {
      gr.addColorStop(0, '#8298be'); gr.addColorStop(.4, '#425475'); gr.addColorStop(1, '#202838');
    }
    g.fillStyle = gr; g.fillRect(x + 2, y + 2, w - 4, h - 4);

    // Window mullions & French casement frame
    const frameCol = (style === 1 || style === 3) ? '#f2ede2' : (style === 5 ? '#363d47' : '#ece4d4');
    g.fillStyle = frameCol;
    g.fillRect(x + w / 2 - 2, y, 4, h);
    g.fillRect(x, y + h * .38, w, 3.5);
    g.fillRect(x, y, 2.5, h); g.fillRect(x + w - 2.5, y, 2.5, h);

    // Stone sill
    g.fillStyle = style === 1 ? '#e8dfca' : (style === 2 ? '#dec795' : 'rgba(100,90,72,.6)');
    g.fillRect(x - 9, y + h, w + 18, 7);

    // Shutters (persiennes) for Louis XIII and Montmartre
    if (style === 1 || style === 3) {
      const shutCol = style === 1 ? '#274435' : ((x * 13 + y) % 2 === 0 ? '#5e7d69' : '#576c8c');
      g.fillStyle = shutCol;
      g.fillRect(x - 24, y - 2, 21, h + 4);
      g.fillRect(x + w + 3, y - 2, 21, h + 4);
      g.fillStyle = 'rgba(0,0,0,.28)';
      for (let k = 0; k < h; k += 6) {
        g.fillRect(x - 24, y + k, 21, 1.5);
        g.fillRect(x + w + 3, y + k, 21, 1.5);
      }
      g.fillStyle = '#111';
      g.fillRect(x - 24, y + 6, 5, 3); g.fillRect(x - 24, y + h - 10, 5, 3);
      g.fillRect(x + w + 19, y + 6, 5, 3); g.fillRect(x + w + 19, y + h - 10, 5, 3);
    }
  };

  const atlas = style => canvasTex(512, 512, (g, W, H) => {
    // 0=Haussmann Classique, 1=Louis XIII Brique, 2=Grand Boulevard, 3=Montmartre Ocre, 4=Art Nouveau, 5=Rive Gauche
    const stoneCols = ['#eae2cd', '#ba503b', '#ebd9ab', '#dfc49e', '#f4ede0', '#e6e1d9'];
    const stone = stoneCols[style];
    const cell = (cx_, cy_, fn) => {
      g.save();
      g.translate(cx_ * 512, (.5 - cy_) * 512);
      g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
      g.fillStyle = stone; g.fillRect(0, 0, 256, 256);
      fn();
      g.restore();
    };

    const wall = () => {
      if (style === 1) { // Louis XIII terracotta brick with light mortar
        for (let r = 0; r < 44; r++) {
          for (let c = -1; c < 22; c++) {
            const v = 145 + rnd() * 45;
            g.fillStyle = `rgb(${v + 28},${v - 52},${v - 75})`;
            g.fillRect(c * 12 + (r % 2) * 6, r * 6, 11, 5);
          }
        }
        // Cream limestone corner quoins along the sides
        g.fillStyle = '#ede5d0';
        for (let q = 0; q < 256; q += 28) {
          const wq = (q % 56 === 0) ? 22 : 14;
          g.fillRect(0, q, wq, 26);
          g.fillRect(256 - wq, q, wq, 26);
        }
      } else if (style === 0 || style === 2) { // Haussmann horizontal rustication lines
        speck(g, 700, 256, 256, 205, 245, .22);
        g.fillStyle = 'rgba(110,95,75,.28)';
        for (let y = 14; y < 256; y += 24) g.fillRect(0, y, 256, 2);
      } else if (style === 3) { // Montmartre aged plaster
        speck(g, 900, 256, 256, 180, 235, .28);
        g.fillStyle = 'rgba(140,110,80,.15)';
        g.fillRect(15, 60, 90, 140);
      } else { // Fine ashlar stone
        speck(g, 500, 256, 256, 220, 250, .18);
        g.fillStyle = 'rgba(120,115,105,.2)';
        for (let y = 20; y < 256; y += 32) g.fillRect(0, y, 256, 1.5);
      }
    };

    // cell(0, .5) -> Plain floor
    cell(0, .5, () => {
      wall();
      win(g, 83, 28, 90, 170, style);
      // Floor divider cornice
      g.fillStyle = 'rgba(110,98,80,.45)'; g.fillRect(0, 246, 256, 10);
      // Small Juliet wrought-iron rail at window base
      g.fillStyle = '#22252a';
      g.fillRect(78, 178, 100, 3); g.fillRect(78, 198, 100, 3);
      for (let bx = 81; bx <= 175; bx += 8) g.fillRect(bx, 178, 2, 20);
      if (style === 0 || style === 3) { // Scarlet geraniums in window box
        g.fillStyle = '#1e5e2e'; g.fillRect(80, 192, 96, 6);
        for (let f = 0; f < 8; f++) {
          g.fillStyle = f % 2 === 0 ? '#d91e36' : '#ea3960';
          g.fillRect(82 + f * 12, 187, 8, 8);
        }
      }
    });

    // cell(.5, 0) -> Balcony floor
    cell(.5, 0, () => {
      wall();
      win(g, 83, 18, 90, 170, style);
      // Balcony stone slab & corbel brackets
      g.fillStyle = 'rgba(100,88,70,.6)';
      g.fillRect(0, 236, 256, 20);
      g.fillRect(45, 240, 24, 16); g.fillRect(187, 240, 24, 16); // corbels
      // Black wrought-iron balcony
      g.fillStyle = '#1c1e24';
      g.fillRect(0, 192, 256, 6); // top handrail
      g.fillRect(0, 232, 256, 4); // bottom rail
      for (let x = 3; x < 256; x += 8) g.fillRect(x, 196, 2.5, 37); // balusters
      // Decorative medallions / scrollwork
      if (style === 2) {
        g.fillStyle = '#d4af37'; // gold accents on Imperial balconies
        for (let x = 16; x < 256; x += 32) {
          g.beginPath(); g.arc(x, 214, 5, 0, 7); g.fill();
        }
      }
      // Lush balcony flowerboxes with blooming geraniums
      g.fillStyle = '#194d28'; g.fillRect(10, 204, 236, 6); // foliage
      for (let fl = 12; fl < 240; fl += 14) {
        g.fillStyle = (fl % 28 === 0) ? '#d91e36' : ((fl % 3 === 0) ? '#e63946' : '#f72585');
        g.fillRect(fl, 198, 9, 8);
      }
    });

    // cell(.5, .5) -> Attic floor
    cell(.5, .5, () => {
      wall();
      win(g, 93, 62, 70, 118, style);
      // Top main building cornice with modillions
      g.fillStyle = 'rgba(80,70,56,.65)'; g.fillRect(0, 0, 256, 20);
      g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, 20, 256, 5);
      for (let k = 8; k < 256; k += 20) {
        g.fillStyle = 'rgba(60,50,40,.5)'; g.fillRect(k, 6, 8, 14);
      }
      g.fillStyle = 'rgba(110,98,80,.45)'; g.fillRect(0, 246, 256, 10);
    });

    // cell(0, 0) -> Ground floor (Authentic Parisian Boutiques, Bistros & Portes-Cochères)
    cell(0, 0, () => {
      wall();
      // Stone pilasters on sides
      g.fillStyle = 'rgba(110,98,78,.65)';
      g.fillRect(0, 0, 16, 256); g.fillRect(240, 0, 16, 256);

      if (style === 1) { // Place des Vosges limestone arched arcade
        g.fillStyle = '#e8dfca';
        g.beginPath(); g.arc(128, 150, 96, Math.PI, 0); g.lineTo(240, 256); g.lineTo(16, 256); g.fill();
        // Voussoirs
        g.strokeStyle = 'rgba(90,75,55,.5)'; g.lineWidth = 3;
        for (let a = 0; a <= Math.PI; a += Math.PI / 10) {
          g.beginPath(); g.moveTo(128 + Math.cos(a) * 78, 150 - Math.sin(a) * 78);
          g.lineTo(128 + Math.cos(a) * 98, 150 - Math.sin(a) * 98); g.stroke();
        }
        // Dark timber shopfront recessed inside arcade
        g.fillStyle = '#222830'; g.fillRect(40, 148, 176, 96);
        const grArc = g.createLinearGradient(0, 150, 0, 244);
        grArc.addColorStop(0, '#e8b868'); grArc.addColorStop(1, '#251b14');
        g.fillStyle = grArc; g.fillRect(48, 154, 160, 90);
      } else if (style === 2) { // Imperial Porte-Cochère & Haute Horlogerie
        // Heavy oak double carriage doors
        g.fillStyle = '#341f14'; g.fillRect(30, 40, 95, 200);
        g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(30, 40, 4, 200); g.fillRect(121, 40, 4, 200);
        // Iron studs & lion knocker
        g.fillStyle = '#c5a044';
        g.beginPath(); g.arc(78, 120, 10, 0, 7); g.fill();
        for (let st = 50; st < 240; st += 30) {
          g.fillStyle = '#111'; g.fillRect(42, st, 6, 6); g.fillRect(112, st, 6, 6);
        }
        // Boutique display window on other side
        g.fillStyle = '#121922'; g.fillRect(135, 40, 95, 200);
        const grVit = g.createLinearGradient(0, 70, 0, 230);
        grVit.addColorStop(0, '#f2d591'); grVit.addColorStop(1, '#2b2118');
        g.fillStyle = grVit; g.fillRect(140, 68, 85, 168);
        g.fillStyle = '#d4af37'; g.fillRect(135, 40, 95, 24); // gold fascia
      } else { // Classic Paris Brasserie, Art Nouveau Cafe, or Saint-Germain Boutique
        const shopThemes = [
          { wood: '#163224', fascia: '#11241a', text: '#e9c46a' }, // Emerald Bistro
          { wood: '#561a20', fascia: '#421217', text: '#f4ede0' }, // Bordeaux Brasserie
          { wood: '#152945', fascia: '#0e1d33', text: '#f3d278' }, // Navy Boulangerie
          { wood: '#20242b', fascia: '#16191f', text: '#d8b24a' }  // Anthracite Luxury Boutique
        ];
        const th = shopThemes[style === 4 ? 0 : (style === 5 ? 3 : (style === 3 ? 2 : 1))];

        // Painted wood storefront casing
        g.fillStyle = th.wood; g.fillRect(16, 20, 224, 220);

        // Signboard / Fascia with gold moldings
        g.fillStyle = th.fascia; g.fillRect(20, 24, 216, 42);
        g.strokeStyle = th.text; g.lineWidth = 2.5; g.strokeRect(23, 27, 210, 36);

        // Gold lettering representation
        g.fillStyle = th.text;
        for (let k = 0; k < 8; k++) g.fillRect(38 + k * 23, 36, 14, 18);

        // Large plate glass display windows with warm interior glow & curtains
        const grShop = g.createLinearGradient(0, 78, 0, 234);
        grShop.addColorStop(0, '#f9e2af');
        grShop.addColorStop(.4, '#c99b50');
        grShop.addColorStop(1, '#231812');
        g.fillStyle = '#14171d'; g.fillRect(24, 76, 208, 162);
        g.fillStyle = grShop; g.fillRect(28, 80, 200, 154);

        // Timber mullion dividers & door frame
        g.fillStyle = th.wood;
        g.fillRect(124, 76, 8, 162); // central door jamb
        g.fillRect(24, 180, 208, 6);  // kickplate rail
        g.fillStyle = th.fascia;
        g.fillRect(28, 186, 200, 48); // lower wood stallriser / lambris
      }
      g.fillStyle = 'rgba(100,90,72,.65)'; g.fillRect(0, 240, 256, 16);
    });
  });

  // Shader: facades tiled in world metres, preserving realistic 3.6m bay intervals
  const facadeMat = map => {
    const m = new THREE.MeshStandardMaterial({ map, roughness: .93 });
    m.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vS; varying vec3 vNL;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vL = position; vNL = normal;
          vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vS; varying vec3 vNL;')
        .replace('#include <map_fragment>', `
          vec3 an = abs(vNL);
          if (an.y > .5) { diffuseColor.rgb *= .8; }
          else {
            float acrossM = an.x > .5 ? vS.z : vS.x;
            float uu = an.x > .5 ? vL.z + .5 : vL.x + .5;
            float bays = max(1.0, floor(acrossM / 3.6 + .5));
            float uc = uu * bays;
            float vm = vL.y * vS.y;
            float nf = floor((vS.y - 4.6) / 3.4 + .5);
            vec2 org; float vv;
            if (vm < 4.6) { org = vec2(0.0, 0.0); vv = vm / 4.6; }
            else {
              float fk = min(floor((vm - 4.6) / 3.4), nf - 1.0);
              vv = clamp((vm - 4.6 - fk * 3.4) / 3.4, 0.0, 1.0);
              if (fk > nf - 1.5) org = vec2(.5, .5);
              else if (fk < .5 || (nf > 5.5 && abs(fk - (nf - 3.0)) < .5)) org = vec2(.5, 0.0);
              else org = vec2(0.0, .5);
            }
            vec2 f = vec2(fract(uc), vv);
            vec2 uvc = org + f * (254.0 / 512.0) + 1.0 / 512.0;
            ${GL2 ? 'vec2 gd = vec2(uc, (vm - 4.6) / 3.4); vec4 tc = textureGrad(map, uvc, dFdx(gd) * (254.0 / 512.0), dFdy(gd) * (254.0 / 512.0));' : 'vec4 tc = texture2D(map, uvc);'}
            diffuseColor *= tc;
          }`);
    };
    return m;
  };

  const NStyle = 1200, NTotalB = 5200;
  // Clean unit box anchored at y=0..1 so facadeMat 3.6m bays and mansard roofs sit flush with zero clipping
  const parisBoxG = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const bm = [0, 1, 2, 3, 4, 5].map(v => new THREE.InstancedMesh(parisBoxG, facadeMat(atlas(v)), NStyle));
  const cnt = [0, 0, 0, 0, 0, 0];

  const rv = [], C = [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]], T = [[-.43, .37], [.43, .37], [.43, -.37], [-.43, -.37]];
  for (let k = 0; k < 4; k++) { const a = C[k], b = C[(k + 1) % 4], tb = T[(k + 1) % 4], ta = T[k]; rv.push(a[0], 0, a[1], b[0], 0, b[1], tb[0], 1, tb[1], a[0], 0, a[1], tb[0], 1, tb[1], ta[0], 1, ta[1]); }
  rv.push(T[0][0], 1, T[0][1], T[1][0], 1, T[1][1], T[2][0], 1, T[2][1], T[0][0], 1, T[0][1], T[2][0], 1, T[2][1], T[3][0], 1, T[3][1]);
  const roofG = new THREE.BufferGeometry(); roofG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rv), 3)); roofG.computeVertexNormals();
  const roofs = new THREE.InstancedMesh(roofG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55, metalness: .2, side: THREE.DoubleSide }), NTotalB);

  const mergeG = parts => {
    const P = [], N = [], Cc = [];
    parts.forEach(([w, h, d, x, y, z, c]) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, y, z);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); }
      for (let i = 0; i < p.length / 3; i++) Cc.push(c[0], c[1], c[2]);
    });
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    G.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    return G;
  };

  const NDm = 4800, dormG = mergeG([[1.3, 1.5, 1.2, 0, .75, 0, [.9, .86, .76]], [.8, 1.0, .08, 0, .85, .62, [.12, .15, .24]], [1.6, .22, 1.5, 0, 1.6, 0, [.3, .33, .38]]]);
  const dorms = new THREE.InstancedMesh(dormG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), NDm);
  const chimG = mergeG([[1.1, 2.6, .9, 0, 1.3, 0, [.62, .34, .27]], [1.3, .2, 1.1, 0, 2.7, 0, [.45, .42, .4]]]);
  const NCh = 2200, chims = new THREE.InstancedMesh(chimG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), NCh);

  // ---------- Modular 3D Parisian Block Assets (Balconies, Arcades, Rotundas, Grand Magasin Domes, Portals, Marquees, Flags) ----------
  const NBAL = 1400, balG = mergeG([
    [1, .22, .72, 0, 0, .36, [.82, .78, .68]],
    [1, .06, .06, 0, .92, .68, [.14, .16, .19]],
    [1, .05, .05, 0, .18, .68, [.14, .16, .19]],
    [1, .72, .03, 0, .55, .68, [.18, .2, .24]]
  ]);
  const balconies = new THREE.InstancedMesh(balG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .25 }), NBAL);
  let nbal = 0;

  const NARC = 420, arcG = mergeG([
    [.68, 4.3, .68, -1.46, 2.15, 1.05, [.88, .84, .74]],
    [.68, 4.3, .68, 1.46, 2.15, 1.05, [.88, .84, .74]],
    [.82, .32, .82, -1.46, .16, 1.05, [.76, .72, .62]],
    [.82, .32, .82, 1.46, .16, 1.05, [.76, .72, .62]],
    [3.6, .78, 1.5, 0, 4.25, .65, [.86, .82, .72]],
    [3.66, .22, 1.65, 0, 4.68, .72, [.78, .74, .64]],
    [3.6, .18, 2.2, 0, 4.55, 0, [.72, .68, .6]]
  ]);
  const arcades = new THREE.InstancedMesh(arcG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 }), NARC);
  let narc = 0;

  const NROT = 90;
  const rotBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xeae2cd, roughness: .88 }), NROT);
  const rotDome = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: .48, metalness: .35 }), NROT);
  const rotFin = new THREE.InstancedMesh(new THREE.ConeGeometry(.22, 2.8, 6).translate(0, 1.4, 0), new THREE.MeshStandardMaterial({ color: 0xd9a93a, roughness: .35, metalness: .8 }), NROT);
  let nrot = 0;

  const NMAG = 36;
  const magDrum = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.06, 2.6, 16).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: .85 }), NMAG);
  const magDome = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x62b4c8, roughness: .18, metalness: .55, emissive: 0x164a5a, emissiveIntensity: .35 }), NMAG);
  let nmag = 0;

  const NPOR = 80, porG = mergeG([
    [3.8, 4.6, .9, -4.6, 2.3, 0, [.88, .84, .74]],
    [3.8, 4.6, .9, 4.6, 2.3, 0, [.88, .84, .74]],
    [13.0, 1.4, 1.1, 0, 5.1, 0, [.84, .79, .69]],
    [13.4, .35, 1.3, 0, 5.95, 0, [.76, .71, .62]],
    [5.4, 3.8, .3, 0, 1.9, -.15, [.2, .14, .1]],
    [.35, .5, .35, -2.9, 3.6, .6, [1, .9, .55]],
    [.35, .5, .35, 2.9, 3.6, .6, [1, .9, .55]]
  ]);
  const portals = new THREE.InstancedMesh(porG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), NPOR);
  let npor = 0;

  const NMAR = 40, marG = mergeG([
    [1, .75, 2.2, 0, 0, 1.1, [.62, .1, .14]],
    [1.02, .14, 2.28, 0, .4, 1.12, [.86, .7, .24]],
    [.96, .1, 2.0, 0, -.36, 1.05, [1, .93, .72]]
  ]);
  const marquees = new THREE.InstancedMesh(marG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .25, emissive: 0x331408, emissiveIntensity: .4 }), NMAR);
  let nmar = 0;

  const NTRI = 90, triG = mergeG([
    [.06, .06, 2.4, 0, 0, 1.2, [.82, .72, .32]],
    [.04, .95, .45, 0, -.52, 1.25, [.08, .22, .62]],
    [.04, .95, .45, 0, -.52, 1.7, [.96, .96, .95]],
    [.04, .95, .45, 0, -.52, 2.15, [.82, .14, .18]]
  ]);
  const triFlags = new THREE.InstancedMesh(triG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, side: THREE.DoubleSide }), NTRI);
  let ntri = 0;

  // ---------- Striped Parisian cafe awnings (Stores bannes rayés) ----------
  const makeAwnTex = (colA, colB) => canvasTex(128, 128, (g, w, h) => {
    for (let s = 0; s < 8; s++) {
      g.fillStyle = s % 2 === 0 ? colA : colB;
      g.fillRect(s * 16, 0, 16, h);
    }
    // Drop shadow at front valance
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, h - 14, w, 3);
    // Scalloped valance fringe
    for (let s = 0; s < 8; s++) {
      g.fillStyle = s % 2 === 0 ? colA : colB;
      g.beginPath(); g.arc(s * 16 + 8, h - 8, 8, 0, Math.PI); g.fill();
    }
    g.fillStyle = '#edd285'; g.fillRect(0, h - 2, w, 2); // gold decorative braid
  });
  const awnG = new THREE.BoxGeometry(1, .07, 1.7);
  const awnThemes = [
    ['#9e1b1b', '#f5ede0'], // Crimson & Cream
    ['#184e2e', '#f5ede0'], // Forest Green & Cream
    ['#1b345c', '#f7f7f5'], // Navy & White
    ['#b57a18', '#f5ede0']  // Mustard Gold & Cream
  ];
  const awns = awnThemes.map(([ca, cb]) => new THREE.InstancedMesh(awnG, new THREE.MeshStandardMaterial({ map: makeAwnTex(ca, cb), roughness: .75 }), 250));
  const nAw = [0, 0, 0, 0];

  // ---------- Flower boxes with vibrant scarlet geraniums on balconies ----------
  const flowerG = mergeG([
    [1.9, .2, .24, 0, 0, 0, [.14, .24, .16]],
    [1.8, .16, .26, 0, .14, 0, [.16, .45, .18]],
    [.38, .22, .22, -.65, .24, .02, [.92, .12, .24]],
    [.4, .24, .24, -.2, .26, -.02, [.96, .22, .38]],
    [.38, .22, .22, .25, .24, .02, [.88, .08, .18]],
    [.36, .2, .2, .68, .23, -.01, [1.0, .3, .48]]
  ]);
  const NFL = 750, flowers = new THREE.InstancedMesh(flowerG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), NFL);
  let nfl = 0;

  // ---------- Enamel street name signs (Plaques de rue émaillées) ----------
  const STREETS = [
    'RUE DE RIVOLI', 'BD SAINT-GERMAIN', 'AV. MONTAIGNE', 'RUE DE LA PAIX',
    'QUAI DE SEINE', 'BD DES CAPUCINES', 'RUE ST-HONORÉ', 'RUE DU BAC'
  ];
  const stPlaques = STREETS.map(stName => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const c2 = cv.getContext('2d');
    c2.fillStyle = '#0f2942'; c2.fillRect(0, 0, 256, 160);
    c2.strokeStyle = '#284732'; c2.lineWidth = 10; c2.strokeRect(5, 5, 246, 150);
    c2.strokeStyle = '#ffffff'; c2.lineWidth = 4; c2.strokeRect(14, 14, 228, 132);
    c2.fillStyle = '#ffffff'; c2.font = 'bold 22px Georgia, serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
    c2.fillText('PARIS', 128, 42);
    c2.font = 'bold 26px "Trebuchet MS", sans-serif';
    c2.fillText(stName, 128, 95, 215);
    const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding;
    const mm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, .8), new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide }), 50);
    mm.userData.n = 0; return mm;
  });

  // ---------- Wallace Drinking Fountains (Fontaines Wallace) ----------
  const wallaceG = mergeG([
    [.7, .7, .7, 0, .35, 0, [.08, .24, .14]],
    [.12, .85, .12, -.18, 1.15, -.18, [.07, .22, .13]],
    [.12, .85, .12, .18, 1.15, -.18, [.07, .22, .13]],
    [.12, .85, .12, -.18, 1.15, .18, [.07, .22, .13]],
    [.12, .85, .12, .18, 1.15, .18, [.07, .22, .13]],
    [.06, .7, .06, 0, 1.1, 0, [.35, .7, .8]],
    [.65, .32, .65, 0, 1.75, 0, [.08, .25, .15]],
    [.14, .25, .14, 0, 2.02, 0, [.07, .22, .13]]
  ]);
  const NWL = 28, wallaces = new THREE.InstancedMesh(wallaceG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 }), NWL);
  let nwl = 0;
  const addWallace = (x, y, z) => {
    if (nwl >= NWL) return;
    m4.compose(ps.set(x, y, z), q.identity(), sc.set(1.1, 1.1, 1.1));
    wallaces.setMatrixAt(nwl++, m4);
  };

  // ---------- Parisian Newsstands (Kiosques de presse) ----------
  const kiosqueG = mergeG([
    [1.9, .8, 1.9, 0, .4, 0, [.09, .25, .15]],
    [2.1, .12, 2.1, 0, .86, 0, [.82, .78, .68]],
    [1.7, 1.15, 1.7, 0, 1.5, 0, [.78, .32, .24]],
    [2.3, .22, 2.3, 0, 2.18, 0, [.08, .23, .14]],
    [1.7, .65, 1.7, 0, 2.6, 0, [.28, .34, .38]],
    [.14, .45, .14, 0, 3.15, 0, [.8, .68, .28]]
  ]);
  const NKS = 22, kiosques = new THREE.InstancedMesh(kiosqueG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .2 }), NKS);
  let nks = 0;
  const addKiosque = (x, y, z, yaw) => {
    if (nks >= NKS) return;
    q.setFromAxisAngle(up, yaw || 0);
    m4.compose(ps.set(x, y, z), q, sc.set(1, 1, 1));
    kiosques.setMatrixAt(nks++, m4);
  };

  // ---------- Riverbank Bookstalls (Bouquinistes de la Seine) ----------
  const bouquinisteG = mergeG([
    [1.9, .42, .75, 0, .21, 0, [.08, .26, .15]],
    [1.85, .04, .7, 0, .58, -.18, [.09, .28, .16]],
    [1.7, .18, .55, 0, .28, .04, [.88, .84, .74]],
    [.4, .2, .54, -.5, .29, .04, [.75, .25, .2]],
    [.4, .2, .54, .35, .29, .04, [.2, .4, .65]]
  ]);
  const NBQ = 60, bouquins = new THREE.InstancedMesh(bouquinisteG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 }), NBQ);
  let nbq = 0;
  const addBouquiniste = (x, y, z, yaw) => {
    if (nbq >= NBQ) return;
    q.setFromAxisAngle(up, yaw);
    m4.compose(ps.set(x, y, z), q, sc.set(1, 1, 1));
    bouquins.setMatrixAt(nbq++, m4);
  };

  // ---------- Cafe Chalkboard Easels (Ardoises de menu) ----------
  const ardoiseG = mergeG([
    [.55, 1.0, .08, 0, .5, 0, [.26, .18, .12]],
    [.46, .82, .1, 0, .52, 0, [.14, .15, .16]],
    [.34, .04, .11, 0, .78, 0, [.94, .92, .88]],
    [.28, .03, .11, 0, .66, 0, [.9, .88, .82]],
    [.3, .03, .11, 0, .54, 0, [.85, .84, .8]],
    [.22, .03, .11, 0, .42, 0, [.85, .84, .8]]
  ]);
  const NAR = 120, ardoises = new THREE.InstancedMesh(ardoiseG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), NAR);
  let nar = 0;

  // Bistro tables & woven bistro chairs
  const tabG = mergeG([
    [.84, .04, .84, 0, .74, 0, [.85, .72, .3]], // brass rim
    [.78, .05, .78, 0, .76, 0, [.95, .94, .92]], // white marble top
    [.28, .06, .28, 0, .03, 0, [.15, .16, .17]], // cast iron tripod base
    [.07, .7, .07, 0, .38, 0, [.15, .16, .17]]
  ]);
  const chrG = mergeG([
    [.42, .04, .42, 0, .46, 0, [.18, .12, .08]], // rattan frame
    [.38, .05, .38, 0, .47, 0, [.78, .28, .22]], // woven seat
    [.42, .42, .05, 0, .7, -.2, [.78, .28, .22]], // woven back
    [.44, .44, .04, 0, .71, -.21, [.18, .12, .08]], // bentwood border
    [.04, .45, .04, .17, .22, .17, [.14, .1, .06]],
    [.04, .45, .04, -.17, .22, .17, [.14, .1, .06]]
  ]);

  const SIGNW = [['CAFÉ','#7a1c1c'],['BAR','#16324f'],['BRASSERIE','#1f4d2e'],['BOULANGERIE','#8a5a14'],['TABAC','#5a1a4a'],['HÔTEL','#1d2b4a'],['BISTRO','#6b2a14'],['CRÊPERIE','#144b55']];
  const signs = SIGNW.map(([wd, bg]) => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const c2 = cv.getContext('2d');
    c2.fillStyle = bg; c2.fillRect(0, 0, 512, 112); c2.strokeStyle = '#e9c46a'; c2.lineWidth = 6; c2.strokeRect(5, 5, 502, 102);
    c2.fillStyle = '#fff3d0'; c2.font = 'bold 66px Georgia, serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(wd, 256, 60, 470);
    const tx2 = new THREE.CanvasTexture(cv); tx2.encoding = THREE.sRGBEncoding; tx2.anisotropy = 4;
    const mm = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.4, 1.4), new THREE.MeshBasicMaterial({ map: tx2, color: 0xdddddd }), 90); mm.userData.n = 0; return mm;
  });
  const blades = SIGNW.map(([wd, bg]) => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c2 = cv.getContext('2d');
    c2.fillStyle = bg; c2.fillRect(0, 0, 256, 128); c2.strokeStyle = '#e9c46a'; c2.lineWidth = 8; c2.strokeRect(6, 6, 244, 116);
    c2.fillStyle = '#fff3d0'; c2.font = 'bold 56px Georgia, serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(wd, 128, 68, 220);
    const tx2 = new THREE.CanvasTexture(cv); tx2.encoding = THREE.sRGBEncoding; tx2.anisotropy = 4;
    const mm = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: tx2, color: 0xdddddd, side: THREE.DoubleSide }), 70); mm.userData.n = 0; return mm;
  });

  const NTb = 700, parG = new THREE.ConeGeometry(1.9, .6, 12), parM = new THREE.InstancedMesh(parG, new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }), NTb), polG = new THREE.CylinderGeometry(.04, .04, 2.2, 5), pols = new THREE.InstancedMesh(polG, new THREE.MeshStandardMaterial({ color: 0x333333 }), NTb); let npar = 0;
  const tabs = new THREE.InstancedMesh(tabG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), NTb), chrs = new THREE.InstancedMesh(chrG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), NTb * 2);
  let nr = 0, nd = 0, nch = 0, ntb = 0, nch2 = 0;
  const zincs = [[.3, .34, .4], [.38, .42, .48], [.24, .27, .32], [.34, .38, .42]];
  const tints = [[.98, .94, .85], [.94, .92, .88], [.99, .95, .82], [.96, .91, .85], [.92, .92, .93], [1, .98, .94]];

  const addB = (x, base, z, yaw, w, nf, dd, style, shop, opts) => {
    if (cnt[style] >= NStyle - 1 || nr >= NTotalB - 1) return;
    opts = opts || {};
    const H = 4.6 + nf * 3.4; q.setFromAxisAngle(up, yaw);
    m4.compose(ps.set(x, base, z), q, sc.set(w, H, dd)); bm[style].setMatrixAt(cnt[style], m4);
    const c = style === 1 ? [1, 1, 1] : pick(tints), k = .96 + rnd() * .08; col.setRGB(c[0] * k, c[1] * k, c[2] * k);
    bm[style].setColorAt(cnt[style], col); cnt[style]++;

    // Mansard roofs: slate/zinc or terracotta for Louis XIII / Montmartre
    const rh = (opts.lowRoof ? 3.2 : 4.2) + rnd() * 1.6;
    const zc = ((style === 1 || style === 3) && rnd() < .55) ? [.52, .3, .22] : pick(zincs);
    m4.compose(ps.set(x, base + H, z), q, sc.set(w, rh, dd)); roofs.setMatrixAt(nr, m4);
    col.setRGB(zc[0], zc[1], zc[2]); roofs.setColorAt(nr, col); nr++;

    const fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), B = Math.max(1, Math.round(w / 3.6));

    // Mansard dormers
    for (let j = (rnd() < .5 ? 0 : 1); j < B && nd < NDm; j += 2) {
      const lx = -w / 2 + (j + .5) * (w / B), dz = dd * .447 + .2;
      m4.compose(ps.set(x + rx * lx + fx * dz, base + H + rh * .38, z + rz * lx + fz * dz), q, sc.set(1, 1, 1)); dorms.setMatrixAt(nd++, m4);
    }

    // Chimneys
    if (nch < NCh) {
      const lx = (rnd() - .5) * w * .7;
      m4.compose(ps.set(x + rx * lx - fx * dd * .12, base + H + rh * .92, z + rz * lx - fz * dd * .12), q, sc.set(1, 1, 1));
      chims.setMatrixAt(nch++, m4);
    }

    // Grand Magasin Belle Époque glass dome on top of selected prestige blocks
    if (opts.magasin && nmag < NMAG && w >= 12) {
      const rad = Math.min(w, dd) * .34;
      m4.compose(ps.set(x, base + H + rh * .75, z), q.identity(), sc.set(rad, 1, rad)); magDrum.setMatrixAt(nmag, m4);
      m4.compose(ps.set(x, base + H + rh * .75 + 2.5, z), q.identity(), sc.set(rad * .98, rad * 1.15, rad * .98)); magDome.setMatrixAt(nmag, m4);
      nmag++;
    }

    // 3D protruding continuous wrought-iron & stone balconies (2nd & 5th floors)
    if (shop && !opts.noBalcony && nbal < NBAL && (style === 0 || style === 2 || style === 4 || style === 5)) {
      m4.compose(ps.set(x + fx * (dd / 2), base + 4.6 + 3.4 * .98, z + fz * (dd / 2)), q, sc.set(w * .94, 1, 1));
      balconies.setMatrixAt(nbal++, m4);
      if (nf >= 6 && nbal < NBAL) {
        m4.compose(ps.set(x + fx * (dd / 2), base + 4.6 + 3.4 * (nf - 2.02), z + fz * (dd / 2)), q, sc.set(w * .94, 1, 1));
        balconies.setMatrixAt(nbal++, m4);
      }
    }

    // 3D Stone Colonnade Arcades (Rue de Rivoli / Place des Vosges)
    if (shop && opts.arcade && narc < NARC) {
      const nBays = Math.max(2, Math.floor(w / 3.6));
      for (let j = 0; j < nBays && narc < NARC; j++) {
        const lx = -w / 2 + (j + .5) * (w / nBays);
        m4.compose(ps.set(x + rx * lx + fx * (dd / 2 + 1.05), base, z + rz * lx + fz * (dd / 2 + 1.05)), q, sc.set((w / nBays) / 3.6, 1, 1));
        arcades.setMatrixAt(narc++, m4);
      }
    }

    // Tricolore boulevard flags (Champs-Élysées / Étoile)
    if (shop && opts.tricolore && ntri < NTRI && rnd() < .55) {
      m4.compose(ps.set(x + fx * (dd / 2 + .05), base + 4.9, z + fz * (dd / 2 + .05)), q, sc.set(1, 1, 1));
      triFlags.setMatrixAt(ntri++, m4);
    }

    // 2nd floor balcony flower boxes (scarlet geraniums)
    if (shop && nfl < NFL && rnd() < .55) {
      for (let j = 0; j < B && nfl < NFL; j++) {
        if (rnd() < .65) {
          const lx = -w / 2 + (j + .5) * (w / B);
          m4.compose(ps.set(x + rx * lx + fx * (dd / 2 + .42), base + 4.95, z + rz * lx + fz * (dd / 2 + .42)), q, sc.set(1, 1, 1));
          flowers.setMatrixAt(nfl++, m4);
        }
      }
    }

    // Shopfronts, theater marquees, cafe awnings, bistro terraces (varied by district — no endless repetition)
    if (shop && !opts.arcade) {
      if (rnd() < .32) {
        const st = pick(stPlaques);
        if (st.userData.n < 50) {
          const sdx = rnd() < .5 ? -1 : 1;
          m4.compose(ps.set(x + fx * (dd / 2 + .06) + rx * sdx * (w / 2 - 1.2), base + 4.2, z + fz * (dd / 2 + .06) + rz * sdx * (w / 2 - 1.2)), q, sc.set(1, 1, 1));
          st.setMatrixAt(st.userData.n++, m4);
        }
      }

      if (opts.marquee && nmar < NMAR) {
        m4.compose(ps.set(x + fx * (dd / 2 + .05), base + 3.9, z + fz * (dd / 2 + .05)), q, sc.set(Math.min(w * .78, 12), 1, 1));
        marquees.setMatrixAt(nmar++, m4);
      } else if (rnd() < (opts.signProb !== undefined ? opts.signProb : .58)) {
        const sg = signs[Math.floor(rnd() * signs.length)];
        if (sg.userData.n < 90) {
          const qs = new THREE.Quaternion().setFromAxisAngle(up, yaw);
          m4.compose(ps.set(x + fx * (dd / 2 + .12), base + 4.7, z + fz * (dd / 2 + .12)), qs, sc.set(Math.min(1, w / 7), Math.min(1, w / 7), 1));
          sg.setMatrixAt(sg.userData.n++, m4);
        }
        const bl = blades[signs.indexOf(sg)];
        if (bl.userData.n < 70 && rnd() < .55) {
          const sdx = rnd() < .5 ? -1 : 1, qb = new THREE.Quaternion().setFromAxisAngle(up, yaw + Math.PI / 2);
          m4.compose(ps.set(x + fx * (dd / 2 + 1.5) + rx * sdx * (w / 2 - 1.2), base + 3.3, z + fz * (dd / 2 + 1.5) + rz * sdx * (w / 2 - 1.2)), qb, sc.set(1, 1, 1));
          bl.setMatrixAt(bl.userData.n++, m4);
        }

        // Striped awning (only ~55% of signed shops)
        if (rnd() < .55) {
          const aIdx = Math.floor(rnd() * 4);
          if (nAw[aIdx] < 250) {
            const aw = Math.min(w * .7, 3.6 * Math.max(1, B - 1));
            const qa = new THREE.Quaternion().setFromAxisAngle(up, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .32));
            m4.compose(ps.set(x + fx * (dd / 2 + .8), base + 3.5, z + fz * (dd / 2 + .8)), qa, sc.set(aw, 1, 1));
            awns[aIdx].setMatrixAt(nAw[aIdx]++, m4);
          }
        }

        // Sidewalk bistro terrace: concentrated at true cafes (~24% default instead of ~80%)
        const bistroProb = opts.bistroProb !== undefined ? opts.bistroProb : .28;
        if (ntb < NTb - 3 && rnd() < bistroProb) {
          if (nar < NAR && rnd() < .75) {
            const qAr = new THREE.Quaternion().setFromAxisAngle(up, yaw + (rnd() - .5) * .4);
            m4.compose(ps.set(x + fx * (dd / 2 + 1.2) + rx * (rnd() - .5) * (w * .4), base + .1, z + fz * (dd / 2 + 1.2) + rz * (rnd() - .5) * (w * .4)), qAr, sc.set(1, 1, 1));
            ardoises.setMatrixAt(nar++, m4);
          }
          const nTab = w < 9 ? 2 : 3;
          for (let t = 0; t < nTab; t++) {
            const lx = (t - (nTab - 1) / 2) * Math.min(4.2, w * .34), tx_ = x + rx * lx + fx * (dd / 2 + 2.3), tz_ = z + rz * lx + fz * (dd / 2 + 2.3);
            m4.compose(ps.set(tx_, base + .15, tz_), q.identity(), sc.set(1.25, 1, 1.25)); tabs.setMatrixAt(ntb, m4);
            if (rnd() < .6 && npar < NTb) {
              const pc = [[.72, .13, .12], [.1, .38, .22], [.12, .2, .45], [.85, .65, .12], [.6, .6, .58]][Math.floor(rnd() * 5)];
              m4.compose(ps.set(tx_, base + 2.35, tz_), q.identity(), sc.set(1, 1, 1)); parM.setMatrixAt(npar, m4);
              col.setRGB(pc[0], pc[1], pc[2]); parM.setColorAt(npar, col);
              m4.compose(ps.set(tx_, base + 1.2, tz_), q.identity(), sc.set(1, 1, 1)); pols.setMatrixAt(npar, m4); npar++;
            }
            ntb++;
            for (let ch = 0; ch < 2 && nch2 < NTb * 2; ch++) {
              m4.compose(ps.set(tx_ + (ch ? .95 : -.95), base + .15, tz_), q.setFromAxisAngle(up, ch ? -Math.PI / 2 : Math.PI / 2), sc.set(1, 1, 1));
              chrs.setMatrixAt(nch2++, m4);
            }
          }
        }
      }
    }
  };

  // ---------- trees, lamps, Morris columns, Metro entrances, Wallace fountains, Kiosques ----------
  const NTR = 900;
  const trunkG = new THREE.CylinderGeometry(.22, .34, 5.5, 6); trunkG.translate(0, 2.75, 0);
  const crownG = new THREE.IcosahedronGeometry(2.8, 2);
  // Displace by direction so coincident vertices on adjacent facets stay together.
  const foliage = crownG.attributes.position;
  for (let i = 0; i < foliage.count; i++) {
    const x = foliage.getX(i), y = foliage.getY(i), z = foliage.getZ(i);
    const f = 1 + .13 * Math.sin(x * 3 + z) * Math.cos(z * 4 - y * 2);
    foliage.setXYZ(i, x * f, y * f * .84, z * f);
  }
  crownG.computeVertexNormals();
  const trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x6c6254, roughness: 1 }), NTR);
  const crowns = new THREE.InstancedMesh(crownG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, flatShading: true }), NTR * 2);
  let ntr = 0, ncr = 0;
  const addTree = (x, y, z, s) => {
    if (ntr >= NTR) return; s = s || (.85 + rnd() * .35); q.setFromAxisAngle(up, rnd() * 6.28); m4.compose(ps.set(x, y, z), q, sc.set(s, s, s)); trunks.setMatrixAt(ntr++, m4);
    const g = rnd(), fall = rnd() < .07;
    // Group neighbouring trees in groves instead of alternating colours per tree.
    const grove = .5 + .5 * Math.sin(x * .028 + Math.sin(z * .041) * 2.1);
    const autumn = circ.sceneIndex === 2, blossom = circ.sceneIndex === 1 && grove > .41;
    const slim = circ.variant && grove < .27;
    for (let c = 0; c < 2; c++) {
      const w = s * (1 - c * .15) * (slim ? .62 : 1);
      m4.compose(ps.set(x + (c ? .9 : -.5) * s, y + 6.2 * s + c * 1.4,
        z + (c ? -.6 : .7) * s), q, sc.set(w, s * (slim ? 1.52 : 1), w));
      crowns.setMatrixAt(ncr, m4);
      if (autumn) col.setRGB(.38 + .38 * g, .055 + .35 * grove, .018 + .04 * g);
      else if (blossom) col.setRGB(.79 + .12 * g, .23 + .19 * g, .34 + .24 * g);
      else if (fall) col.setRGB(.55 + g * .2, .38 + g * .1, .1);
      else col.setRGB(.2 + g * .1, .38 + g * .12, .1 + g * .05);
      if (circ.variant && !c) col.multiplyScalar(.77);
      crowns.setColorAt(ncr++, col);
    }
  };
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x1f3b2d, roughness: .5, metalness: .5 });
  // Cast-iron bases and lantern cornices share one lathed profile per avenue lamp.
  const poleG = new THREE.LatheGeometry([
    [.34, 0], [.34, .22], [.23, .3], [.2, 1], [.13, 1.17], [.085, 5.6],
    [.24, 5.86], [.39, 5.91], [.39, 6], [.07, 6], [.07, 6.61],
    [.5, 6.61], [.5, 6.68], [.15, 6.96], [.05, 7.2], [0, 7.2]
  ].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const headG = new THREE.CylinderGeometry(.44, .29, .68, 8).translate(0, 6.3, 0);
  const banners = makeKit();
  const bannerColor = circ.sceneIndex === 1 ? '#5c2448' : circ.sceneIndex === 2 ? '#843416' : '#102653';
  const bannerMap = canvasTex(256, 512, g => {
    g.fillStyle = bannerColor; g.fillRect(0, 0, 256, 512);
    g.strokeStyle = '#f7c669'; g.lineWidth = 5; g.strokeRect(10, 10, 236, 492);
    g.fillStyle = '#fff5d7'; g.font = 'bold 64px serif'; g.textAlign = 'center';
    g.fillText('PARIS', 128, 92, 212);
    g.fillStyle = '#ffcc6d'; g.beginPath(); g.arc(128, 234, 92, 0, Math.PI * 2); g.fill();
    g.fillStyle = bannerColor;
    g.fill(new Path2D('M125 152 H131 Q134 278 211 367 H171 Q128 288 85 367 H45 Q122 278 125 152'));
    g.fillRect(78, 291, 100, 10); g.fillRect(100, 249, 56, 7);
    g.fillStyle = '#ffcc6d'; g.fill(new Path2D('M128 251 L112 289 H144 Z'));
    ['#285cd3', '#fff7e5', '#e33047'].forEach((c, i) => {
      g.fillStyle = c; g.fillRect(20 + i * 72, 398, 72, 94);
    });
  });
  const cloth = banners.inst(new THREE.PlaneGeometry(1.36, 2.72),
    new THREE.MeshBasicMaterial({ map: bannerMap, side: THREE.DoubleSide }), 256);
  const rods = banners.inst(new THREE.BoxGeometry(1.65, .09, .09), lampMat, 256);
  const hangBanner = (i, side, offset, top) => {
    const [x, z] = banners.at(i, side, offset - .81);
    const yaw = Math.atan2(tx[i], tz[i]) + Math.PI;
    banners.put(rods, x, top, z, yaw, 1, 1, 1);
    banners.put(cloth, x, top - 1.36, z, yaw, 1, 1, 1);
  };
  const NL = 420, poles = new THREE.InstancedMesh(poleG, lampMat, NL), heads = new THREE.InstancedMesh(headG, new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffe9b0, emissiveIntensity: .6, roughness: .4 }), NL);
  let nl = 0; const addLamp = (x, y, z) => { if (nl >= NL) return; m4.compose(ps.set(x, y, z), q.identity(), sc.set(1, 1, 1)); poles.setMatrixAt(nl, m4); heads.setMatrixAt(nl, m4); nl++; };
  const posterTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = ['#c0392b', '#2c5aa0', '#e0a800', '#222', '#3a8a5a'][i % 5]; g.fillRect(i * 14 + 1, 4 + (i % 3) * 3, 12, h - 10 - (i % 3) * 5); } });
  const morrisBody = new THREE.Mesh(new THREE.CylinderGeometry(.85, .9, 2.6, 14), new THREE.MeshStandardMaterial({ map: posterTex, roughness: .8 })), NM = 30;
  const morris = new THREE.InstancedMesh(morrisBody.geometry, morrisBody.material, NM), morCap = new THREE.InstancedMesh(new THREE.CylinderGeometry(.55, 1, .9, 12), lampMat, NM);
  let nm = 0; const addMorris = (x, y, z) => { if (nm >= NM) return; m4.compose(ps.set(x, y + 1.3, z), q.identity(), sc.set(1, 1, 1)); morris.setMatrixAt(nm, m4); m4.compose(ps.set(x, y + 3.05, z), q.identity(), sc.set(1, 1, 1)); morCap.setMatrixAt(nm, m4); nm++; };
  const metroG = mergeG([[.14, 3.0, .14, -1.1, 1.5, 0, [.1, .35, .22]], [.14, 3.0, .14, 1.1, 1.5, 0, [.1, .35, .22]], [2.4, .16, .16, 0, 2.9, 0, [.1, .35, .22]], [1.5, .55, .1, 0, 3.3, 0, [1, .85, .2]], [2.0, .9, .14, 0, 1.1, 0, [.08, .28, .18]]]);
  const NMt = 16, metros = new THREE.InstancedMesh(metroG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4 }), NMt); let nmt = 0;
  const addMetro = (x, y, z, yaw) => { if (nmt >= NMt) return; q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, y, z), q, sc.set(1, 1, 1)); metros.setMatrixAt(nmt++, m4); };

  // ---------- landmark anchors ----------
  const E = PL.E, K = PL.K, KR = PL.KR, PZ = PL.plaza, PZR = PL.plazaR, LMK = [[25, 133, 60], [20, -140, 54], [150, -137, 64], [330, 236, 40], [755, -78, 34]];
  const inLMK = (x, z, m) => LMK.some(l => Math.hypot(x - l[0], z - l[1]) < l[2] + (m || 0));
  let nStrip = 0; const asphaltM = new THREE.MeshStandardMaterial({ color: 0x4a4b52, roughness: .95 });
  const strip = (x, y, z, yaw, len, wid) => { if (nStrip > 70) return; nStrip++; const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), asphaltM); m.rotation.x = -Math.PI / 2; m.rotation.z = yaw; m.position.set(x, y, z); m.receiveShadow = true; world.add(m); };

  const addRotunda = (x, base, z, H, r) => {
    if (nrot >= NROT) return;
    m4.compose(ps.set(x, base, z), q.identity(), sc.set(r, H, r)); rotBody.setMatrixAt(nrot, m4);
    m4.compose(ps.set(x, base + H, z), q.identity(), sc.set(r * 1.06, r * 1.25, r * 1.06)); rotDome.setMatrixAt(nrot, m4);
    m4.compose(ps.set(x, base + H + r * 1.22, z), q.identity(), sc.set(1, 1, 1)); rotFin.setMatrixAt(nrot, m4);
    nrot++;
  };

  // ---------- continuous street walls with 5 distinct Parisian districts (quartiers) & modular block silhouettes ----------
  const STEP = 3; let slot = 0;
  for (const sd of [-1, 1]) {
    let prevGap = true;
    for (let i = 0; i < M; i += STEP, slot++) {
      const j = (i + STEP) % M, off = HALF + 8, dd = 14 + rnd() * 3;
      const ax = px[i] + nx[i] * sd * off, az = pz[i] + nz[i] * sd * off, bx = px[j] + nx[j] * sd * off, bz = pz[j] + nz[j] * sd * off;
      let cxv = bx - ax, czv = bz - az; const L = Math.hypot(cxv, czv) || 1; cxv /= L; czv /= L;
      let fx = czv, fz = -cxv; if (fx * -nx[i] * sd + fz * -nz[i] * sd < 0) { fx = -fx; fz = -fz; }
      const mx = (ax + bx) / 2 - fx * dd / 2, mz = (az + bz) / 2 - fz * dd / 2, gy = (elev[i] + elev[j]) / 2 - .5;
      const yaw = Math.atan2(fx, fz), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      // geometry-based skips
      const turn = nx[i] * (tx[j] - tx[i]) + nz[i] * (tz[j] - tz[i]), inner = Math.sign(turn) === sd;
      if (inner && curv[i] > 1 / 48) { prevGap = true; continue; }
      if (nearRiver(mx, mz, 20)) { prevGap = true; continue; }
      if ((mx > -345 && mx < -120 && Math.abs(mz) < 92) || Math.hypot(mx + 235, mz - 215) < 55) { prevGap = true; continue; }
      if (inLMK(mx, mz, 0)) { prevGap = true; continue; }
      const dK = Math.hypot(mx - K[0], mz - K[1]); if (dK < KR + 14) { prevGap = true; continue; }
      const dE = Math.hypot(mx - E[0], mz - E[1]), tE = Math.hypot(px[i] - E[0], pz[i] - E[1]); if (dE < 190 && dE < tE) { prevGap = true; continue; }
      if (Math.hypot(mx - PZ[0], mz - PZ[1]) < PZR + 40) { prevGap = true; continue; }
      // radial avenues leaving the roundabout
      if (dK < KR + 60 && mx < K[0] + 5) { const a = Math.atan2(mz - K[1], mx - K[0]) * 180 / Math.PI, m30 = ((a % 30) + 30) % 30; if (m30 < 5.5 || m30 > 24.5) { if (nStrip < 6 && Math.min(m30, 30 - m30) < 1.5) strip(K[0] + Math.cos(a * Math.PI / 180) * (KR + 88), elev[i] - .02, K[1] + Math.sin(a * Math.PI / 180) * (KR + 88), Math.atan2(Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)) - 0, 150, 15); prevGap = true; continue; } }
      const r = rnd();
      if (r < .075) { // side street
        if (nStrip < 50) strip(px[i] + nx[i] * sd * (off + 40), elev[i] - .02, pz[i] + nz[i] * sd * (off + 40), Math.atan2(nx[i] * sd, nz[i] * sd), 96, 10);
        prevGap = true; continue;
      }
      if (r < .105) { // little square: a Morris column or Kiosque, Wallace fountain and trees
        if (rnd() < .5) {
          addMorris(px[i] + nx[i] * sd * (off + 3), elev[i] - .03, pz[i] + nz[i] * sd * (off + 3));
        } else {
          addKiosque(px[i] + nx[i] * sd * (off + 3.5), elev[i] - .03, pz[i] + nz[i] * sd * (off + 3.5), Math.atan2(-nx[i] * sd, -nz[i] * sd));
        }
        if (rnd() < .6) addWallace(px[i] + nx[i] * sd * (off + 7), elev[i] - .03, pz[i] + nz[i] * sd * (off + 7));
        for (let t = 0; t < 3; t++) addTree(px[i] + nx[i] * sd * (off + 5 + t * 5), elev[i] - .03, pz[i] + nz[i] * sd * (off + 5 + t * 5) + (t - 1) * 4);
        prevGap = true; continue;
      }

      // 5 Parisian districts by circuit progress u = i / M
      const u = i / M, rr = rnd(), W = L * 1.03 + .3;
      const dist = u < .19 ? 0 : u < .44 ? 1 : u < .65 ? 2 : u < .84 ? 3 : 4;
      const isCorner = prevGap || curv[i] > 1 / 95;
      prevGap = false;

      if (slot % 13 === 1 && L > 12 && L < 19 && curv[i] < .01) {
        buildingLot('paris', mx, gy + .38, mz, yaw, L * .99, 21, dd);
        continue;
      }
      if (dist === 0) {
        // District 0: Grands Boulevards, Opéra & Pigalle (Grand Magasins, theater marquees, staggered Montmartre townhouses)
        if (rr < .36 && W > 12) {
          // Staggered narrow townhouses (2 parcels with distinct styles & heights)
          const w1 = W * (.45 + rnd() * .1), w2 = W - w1;
          addB(mx - rx * (w2 / 2), gy, mz - rz * (w2 / 2), yaw, w1, 4 + Math.floor(rnd() * 3), dd - 1, pick([3, 4, 0]), true, { bistroProb: .38, lowRoof: true });
          addB(mx + rx * (w1 / 2), gy, mz + rz * (w1 / 2), yaw, w2, 5 + Math.floor(rnd() * 3), dd, pick([2, 3, 4]), true, { bistroProb: .22 });
        } else {
          const style = pick([2, 2, 4, 3, 0]), nf = 5 + Math.floor(rnd() * 3);
          const isMarquee = rnd() < .26, isMag = !isMarquee && rnd() < .22;
          addB(mx, gy, mz, yaw, W, nf, dd, style, true, { marquee: isMarquee, magasin: isMag, bistroProb: .32 });
          if (isCorner && rnd() < .65) addRotunda(mx + fx * (dd / 2 - 1.2) - rx * (W / 2 - 1.2), gy, mz + fz * (dd / 2 - 1.2) - rz * (W / 2 - 1.2), 4.6 + nf * 3.4, 3.6);
        }
      } else if (dist === 1) {
        // District 1: Le Marais, Place des Vosges & Bastille (Louis XIII brick, 3D stone arcades, U-shaped Hôtels Particuliers)
        if (rr < .22 && npor < NPOR) {
          // Hôtel Particulier: recessed main corps + courtyard screen portal + courtyard tree
          const nf = 4 + Math.floor(rnd() * 2);
          addB(mx - fx * 6.5, gy, mz - fz * 6.5, yaw, W * .95, nf, dd * .75, pick([1, 0, 5]), false, { lowRoof: true });
          q.setFromAxisAngle(up, yaw);
          m4.compose(ps.set(mx + fx * (dd / 2 - .5), gy, mz + fz * (dd / 2 - .5)), q, sc.set(W / 13.0, 1, 1));
          portals.setMatrixAt(npor++, m4);
          addTree(mx + fx * 1.5, gy + .3, mz + fz * 1.5, .75);
        } else {
          const style = pick([1, 1, 1, 3, 0]), nf = 4 + Math.floor(rnd() * 2);
          const hasArc = style === 1 || rnd() < .45;
          addB(mx, gy, mz, yaw, W, nf, dd, style, true, { arcade: hasArc, bistroProb: .22, lowRoof: true });
        }
      } else if (dist === 2) {
        // District 2: Rive Gauche & Quartier Latin (Art Nouveau, Rive Gauche, staggered townhouses, bookshops & Hôtels Particuliers)
        if (rr < .32 && W > 12) {
          const w1 = W * .5, w2 = W - w1;
          addB(mx - rx * (w2 / 2), gy, mz - rz * (w2 / 2), yaw, w1, 4 + Math.floor(rnd() * 3), dd, pick([5, 4, 3]), true, { bistroProb: .3 });
          addB(mx + rx * (w1 / 2), gy, mz + rz * (w1 / 2), yaw, w2, 5 + Math.floor(rnd() * 2), dd - 1, pick([4, 5, 0]), true, { bistroProb: .18 });
        } else if (rr < .46 && npor < NPOR) {
          const nf = 5;
          addB(mx - fx * 6, gy, mz - fz * 6, yaw, W * .94, nf, dd * .75, pick([5, 0]), false);
          q.setFromAxisAngle(up, yaw);
          m4.compose(ps.set(mx + fx * (dd / 2 - .5), gy, mz + fz * (dd / 2 - .5)), q, sc.set(W / 13.0, 1, 1));
          portals.setMatrixAt(npor++, m4);
        } else {
          const style = pick([5, 5, 4, 4, 0, 3]), nf = 5 + Math.floor(rnd() * 2);
          addB(mx, gy, mz, yaw, W, nf, dd, style, true, { bistroProb: .26 });
          if (isCorner && rnd() < .5) addRotunda(mx + fx * (dd / 2 - 1.2) - rx * (W / 2 - 1.2), gy, mz + fz * (dd / 2 - 1.2) - rz * (W / 2 - 1.2), 4.6 + nf * 3.4, 3.4);
        }
      } else if (dist === 3) {
        // District 3: Place de l'Étoile & Champs-Élysées (Imperial Haussmann, uniform 6-8 storeys, rotundas, tricolore flags, luxury fronts)
        const style = pick([2, 2, 0, 0, 4]), nf = 6 + Math.floor(rnd() * 3);
        const isMag = rnd() < .16;
        addB(mx, gy, mz, yaw, W, nf, dd + 1.5, style, true, { tricolore: true, magasin: isMag, signProb: .45, bistroProb: .15 });
        if (isCorner && rnd() < .8) addRotunda(mx + fx * (dd / 2 - 1.0) - rx * (W / 2 - 1.2), gy, mz + fz * (dd / 2 - 1.0) - rz * (W / 2 - 1.2), 4.6 + nf * 3.4, 3.9);
      } else {
        // District 4: Palais du Louvre, Rue de Rivoli & Quais de Seine (rhythmic 3D stone colonnade arcades & classical limestone)
        const style = pick([0, 0, 2, 5]), nf = 5 + Math.floor(rnd() * 2);
        addB(mx, gy, mz, yaw, W, nf, dd, style, true, { arcade: rnd() < .75, bistroProb: .18 });
        if (isCorner && rnd() < .55) addRotunda(mx + fx * (dd / 2 - 1.2) - rx * (W / 2 - 1.2), gy, mz + fz * (dd / 2 - 1.2) - rz * (W / 2 - 1.2), 4.6 + nf * 3.4, 3.5);
      }
      if (rnd() < .035) addMetro(px[i] + nx[i] * sd * (HALF + 5.2), elev[i] - .03, pz[i] + nz[i] * sd * (HALF + 5.2), Math.atan2(-nx[i] * sd, -nz[i] * sd));
    }
  }

  // ---------- the blocks behind: heights and styles mixed by district, parks left open ----------
  const taken = new Set();
  const totalBCount = () => cnt.reduce((a, b) => a + b, 0);
  for (let tries = 0; tries < 24000 && totalBCount() < 4600; tries++) {
    const x = cx + (rnd() - .5) * (x1 - x0 + 1300), z = cz + (rnd() - .5) * (z1 - z0 + 1300), t = terrainH(x, z);
    if (t.d < 38 || t.d > 580 || rnd() > clamp(1.25 - t.d / 520, .1, 1)) continue;
    if (t.kr > 0 || nearRiver(x, z, 26) || Math.hypot(x - E[0], z - E[1]) < 215 || Math.hypot(x - K[0], z - K[1]) < KR + 50 || Math.hypot(x - PZ[0], z - PZ[1]) < PZR + 60 || Math.hypot(x - PL.hill[0], z - PL.hill[1]) < 260 || Math.hypot(x + 235, z) < 150 || Math.hypot(x + 235, z - 215) < 55 || inLMK(x, z, 40)) continue;
    const key = Math.floor(x / 19) * 100003 + Math.floor(z / 19); if (taken.has(key)) continue; taken.add(key);
    const u = t.i / M;
    const bgStyle = (u >= .19 && u < .44) ? pick([1, 1, 3, 0]) : (u >= .65 && u < .84) ? pick([2, 0, 0, 4]) : pick([0, 0, 1, 2, 3, 4, 5]);
    const yaw = Math.atan2(tx[t.i], tz[t.i]) + (rnd() < .5 ? 0 : Math.PI / 2) + (rnd() < .12 ? (rnd() - .5) * .7 : 0), B = 3 + Math.floor(rnd() * 4), rr = rnd();
    addB(x, t.y - .6, z, yaw, B * 3.6, rr < .1 ? 4 : rr < .35 ? 5 : rr < .65 ? 6 : rr < .88 ? 7 : 9, 14 + rnd() * 7, bgStyle, false);
  }

  bm.forEach((m, v) => { m.count = cnt[v]; m.frustumCulled = false; world.add(m); });
  awns.forEach((m, v) => { m.count = nAw[v]; m.frustumCulled = false; world.add(m); });
  [[roofs, nr], [dorms, nd], [chims, nch], [balconies, nbal], [arcades, narc], [rotBody, nrot], [rotDome, nrot], [rotFin, nrot], [magDrum, nmag], [magDome, nmag], [portals, npor], [marquees, nmar], [triFlags, ntri], [flowers, nfl], [tabs, ntb], [chrs, nch2], [parM, npar], [pols, npar], [wallaces, nwl], [kiosques, nks], [bouquins, nbq], [ardoises, nar]].forEach(([m, n]) => {
    m.count = n; m.frustumCulled = false; world.add(m);
  });
  signs.concat(blades).concat(stPlaques).forEach(m => { m.count = m.userData.n; m.frustumCulled = false; world.add(m); });

  const planters = circ.variant && banners.inst(new THREE.BoxGeometry(1.35, .74, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x344338, roughness: .9 }), 96);
  const blooms = circ.variant && banners.inst(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ roughness: .88 }), 480);
  // ---------- street trees and lamps along every avenue, avoiding the river and the plazas ----------
  for (const sd of [-1, 1]) for (let i = 1; i < M; i += 4) {
    const off = HALF + 3.6, x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off;
    if (rnd() < .1 || nearRiver(x, z, 6)) continue;
    const dK = Math.hypot(x - K[0], z - K[1]); if (dK < KR - 8) continue;
    addTree(x, elev[i] - .03, z);
    // Keep lanterns between crowns and leave bridge lighting to the parapets.
    if (i % 8 !== 1) continue;
    const k = i + 2, offLamp = HALF + 1.9;
    const [lx, lz] = banners.at(k, sd, offLamp);
    if (nearRiver(lx, lz, 6) || isBridgeWall(k)) continue;
    addLamp(lx, elev[k] - .03, lz);
    if (planters && i % 16 === 1 && !isCobbleZone(k) && curv[k] < .014) {
      const [bx, bz] = banners.at(k, sd, 15.65), yaw = Math.atan2(tx[k], tz[k]);
      banners.put(planters, bx, elev[k] + .4, bz, yaw, 1, 1, 1);
      for (let j = -2; j <= 2; j++) {
        const flower = circ.sceneIndex === 1 ? [.94, .15, .36] : [.95, .42, .04];
        banners.put(blooms, bx + tx[k] * j * .66, elev[k] + .92, bz + tz[k] * j * .66,
          j, .65, .46, .6, j % 2 ? flower : [.05, .26, .075]);
      }
    }
    if (i % 16 === 1) hangBanner(k, sd, offLamp, elev[k] + 5.48);
  }
  // Champ-de-Mars lawns: tree-lined alleys flanking the tower
  for (let k = -6; k <= 6; k++) for (const sd of [-1, 1]) { const x = E[0] + k * 24, z = E[1] + sd * 112; if (Math.abs(k) > 1 || true) { const t = terrainH(x, z); if (t.d > 20 && !nearRiver(x, z, 10)) addTree(x, t.y, z); } }
  for (let k = 0; k < 90; k++) { const a = rnd() * 6.28, r = 70 + rnd() * 110, x = E[0] + Math.cos(a) * r, z = E[1] + Math.sin(a) * r, t = terrainH(x, z); if (t.d > 24 && !nearRiver(x, z, 12) && r > 78) addTree(x, t.y, z); }
  // Concorde plaza and the Arc's garden
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28, x = PZ[0] + Math.cos(a) * (PZR + 6), z = PZ[1] + Math.sin(a) * (PZR + 6), t = terrainH(x, z); if (t.d > 20) { addTree(x, t.y, z, .9); addLamp(PZ[0] + Math.cos(a + .2) * (PZR - 2), t.y, PZ[1] + Math.sin(a + .2) * (PZR - 2)); } }
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28, r = KR - 14; const lx = K[0] + Math.cos(a) * r, lz = K[1] + Math.sin(a) * r, lt = terrainH(lx, lz); if (lt.d > HALF + 4) addLamp(lx, lt.y, lz); }
  for (let z = -330; z <= 330; z += 20) for (const sd of [-1, 1]) {
    const hw = riverHW(z), x = riverX(z) + sd * (hw + 14), t = terrainH(x, z);
    if (t.d > 16 && t.kr < .02) {
      addTree(x, t.y, z, .95);
      if (z % 60 === 0) addLamp(x - sd * 6, t.y, z);
      if (Math.abs(z) < 220 && z % 40 === 0) addBouquiniste(x - sd * 3.5, t.y, z, sd > 0 ? -Math.PI / 2 : Math.PI / 2);
    }
  }
  for (let k = 0; k < 6; k++) { const i = Math.floor(rnd() * M), sd = rnd() < .5 ? -1 : 1; addMorris(px[i] + nx[i] * sd * (HALF + 5), elev[i] - .03, pz[i] + nz[i] * sd * (HALF + 5)); }
  trunks.count = ntr; crowns.count = ncr; poles.count = heads.count = nl; morris.count = morCap.count = nm; metros.count = nmt;
  [trunks, crowns, poles, heads, morris, morCap, metros].forEach(m => { m.frustumCulled = false; world.add(m); });

  // ---------- the Seine ----------
  {
    const rip = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) { const x = rnd() * w, y = rnd() * h, l = 6 + rnd() * 20, v = rnd() > .5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},.26)`; g.lineWidth = 1 + rnd(); for (const ox of [-w, 0, w]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + l / 2, y + 2 - rnd() * 4, x + ox + l, y); g.stroke(); } }
    }, true);
    rip.repeat.set(20, 70);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 3600), new THREE.MeshStandardMaterial({ color: 0x1c5256, roughness: .5, metalness: 0, envMapIntensity: .1, bumpMap: rip, bumpScale: .45, transparent: true, opacity: .95 }));
    sea.rotation.x = -Math.PI / 2; sea.position.set(PR.x, -1.3, cz); sea.frustumCulled = false; sea.name = 'river'; world.add(sea);
    worldAnim.push(dt => { rip.offset.y += dt * .004; rip.offset.x += dt * .0015; });
  }
  // ---------- bridges: stone arches under the road, protective stone mureta (parapets) & gold lamps ----------
  {
    const archTex = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#a99e84"; g.fillRect(0, 0, w, h);
      for (let r = 0; r < 16; r++) { g.fillStyle = "rgba(90,80,62,.22)"; g.fillRect(0, r * 16, w, 1.5); for (let c = 0; c < 8; c++) g.fillRect(c * 32 + (r % 2) * 16, r * 16, 1.5, 16); }
      speck(g, 600, w, h, 150, 210, .2);
      g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000"; g.beginPath(); g.moveTo(34, h); g.lineTo(34, h * .5); g.quadraticCurveTo(w / 2, -h * .12, w - 34, h * .5); g.lineTo(w - 34, h); g.closePath(); g.fill(); g.globalCompositeOperation = "source-over";
      g.fillStyle = "#7d7358"; g.fillRect(0, 0, w, 14);
    }, true);
    const faceM = new THREE.MeshStandardMaterial({ map: archTex, alphaTest: .5, roughness: .95, side: THREE.DoubleSide }), under = new THREE.MeshStandardMaterial({ color: 0x8c836d, roughness: 1, side: THREE.DoubleSide });

    // Parisian limestone parapet texture (ashlar blocks, classical stone balustrade panels and coping)
    const parapetTex = canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = "#ddd5c0"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#c5ba9e"; g.fillRect(0, 0, w, 18);
      g.fillStyle = "rgba(70,60,45,.35)"; g.fillRect(0, 18, w, 3);
      for (let r = 0; r < 4; r++) {
        const y = 21 + r * 26;
        g.fillStyle = "rgba(90,80,62,.28)"; g.fillRect(0, y, w, 2);
        for (let c = 0; c < 5; c++) g.fillRect(c * 54 + (r % 2) * 27, y, 2, 26);
      }
      for (let c = 0; c < 4; c++) {
        g.fillStyle = "rgba(90,80,62,.12)"; g.fillRect(c * 64 + 10, 32, 44, 76);
        g.strokeStyle = "rgba(80,70,55,.25)"; g.lineWidth = 1.5; g.strokeRect(c * 64 + 10, 32, 44, 76);
      }
      speck(g, 700, w, h, 160, 220, .2);
    }, true);
    blendScan(parapetTex, 'sandstone_blocks_05', 1, 1, .6);
    const wallM = new THREE.MeshStandardMaterial({ map: parapetTex, roughness: .85, metalness: .06, side: THREE.DoubleSide });
    const pilasterM = new THREE.MeshStandardMaterial({ color: 0xd4caa9, roughness: .88, metalness: .05 });

    const goldM = new THREE.MeshStandardMaterial({ color: 0xd9a93a, roughness: .35, metalness: .8 });
    const gPole = new THREE.CylinderGeometry(.1, .17, 4.4, 8); gPole.translate(0, 2.2, 0);
    const gLamp = new THREE.SphereGeometry(.45, 8, 6); gLamp.translate(0, 4.7, 0);
    const lamps = new THREE.InstancedMesh(gPole, goldM, 90);
    const globes = new THREE.InstancedMesh(gLamp, new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffe9b0, emissiveIntensity: .7 }), 90);
    let ngl = 0;

    const pierG = new THREE.BoxGeometry(1, 1, 1);
    const postG = new THREE.BoxGeometry(.62, 1, .62);

    // Two bridges across the Seine:
    // Span 1: 352..394 (water at 364..382; begins ~55m on road before river)
    // Span 2: 606..647 (wrapping across 0 to 8; water at 618..636; begins ~55m on road before river)
    const spans = [
      Array.from({ length: 394 - 352 + 1 }, (_, idx) => 352 + idx),
      Array.from({ length: 647 - 606 + 1 }, (_, idx) => (606 + idx) % M)
    ];

    spans.forEach((span, spanIdx) => {
      const n = span.length;
      // Distinct monumental bridge accents: Bridge 1 = Pont Alexandre III gilded pylons; Bridge 2 = Pont Neuf stone balconies
      if (spanIdx === 0) {
        for (const jEnd of [4, n - 5]) {
          const k = span[jEnd], ay = Math.atan2(tx[k], tz[k]);
          for (const sd of [-1, 1]) {
            const px_ = px[k] + nx[k] * sd * (HALF + 2.9), pz_ = pz[k] + nz[k] * sd * (HALF + 2.9), g = new THREE.Group();
            const ped = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.2, 2.8), pilasterM); ped.position.y = 1.6; g.add(ped);
            const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 12.5, 2.1), pilasterM); shaft.position.y = 9.4; g.add(shaft);
            const cap = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.0, 2.7), pilasterM); cap.position.y = 16.1; g.add(cap);
            const stat = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.2, 6), goldM); stat.position.y = 18.2; g.add(stat);
            const wings = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, .35), goldM); wings.position.y = 18.4; g.add(wings);
            g.position.set(px_, elev[k] - .1, pz_); g.rotation.y = ay; world.add(g);
          }
        }
      } else {
        for (const jMid of [Math.floor(n * .35), Math.floor(n * .65)]) {
          const k = span[jMid];
          for (const sd of [-1, 1]) {
            const px_ = px[k] + nx[k] * sd * (HALF + 2.1), pz_ = pz[k] + nz[k] * sd * (HALF + 2.1);
            const bal = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.8, 1.4, 12), pilasterM);
            bal.position.set(px_, elev[k] + .2, pz_); world.add(bal);
          }
        }
      }
      // 1. Stone arches and deck slab where the bridge crosses the water and riverbanks
      const archIdx = [];
      for (let j = 0; j < n; j++) {
        const k = span[j];
        if (nearRiver(px[k], pz[k], 16)) archIdx.push(j);
      }
      if (archIdx.length > 1) {
        const aJ = archIdx[0], bJ = archIdx[archIdx.length - 1];
        const fp = [], fu = [], sp = [];
        let dist = 0;
        for (let j = aJ; j <= bJ; j++) {
          const k = span[j];
          if (j > aJ) { const pk = span[j - 1]; dist += Math.hypot(px[k] - px[pk], pz[k] - pz[pk]); }
          for (const sd of [-1, 1]) {
            const bx = px[k] + nx[k] * sd * (HALF + 1.1), bz = pz[k] + nz[k] * sd * (HALF + 1.1), top = elev[k] - .05;
            fp.push(bx, top, bz, bx, -3.4, bz); fu.push(dist / 22, (top + 3.4) / 13, dist / 22, 0);
          }
          const lx = px[k] - nx[k] * (HALF + 1.1), lz = pz[k] - nz[k] * (HALF + 1.1), rx_ = px[k] + nx[k] * (HALF + 1.1), rz_ = pz[k] + nz[k] * (HALF + 1.1);
          sp.push(lx, elev[k] - 2.5, lz, rx_, elev[k] - 2.5, rz_);
        }
        const an = bJ - aJ + 1;
        const lp = [], rp = [], lu = [], ru = [], idxL = [];
        for (let k = 0; k < an; k++) {
          lp.push(fp[k * 12], fp[k * 12 + 1], fp[k * 12 + 2], fp[k * 12 + 3], fp[k * 12 + 4], fp[k * 12 + 5]);
          rp.push(fp[k * 12 + 6], fp[k * 12 + 7], fp[k * 12 + 8], fp[k * 12 + 9], fp[k * 12 + 10], fp[k * 12 + 11]);
          const u = fu[k * 8]; lu.push(u, 1, u, 0); ru.push(u, 1, u, 0);
        }
        for (let k = 0; k < an - 1; k++) { const v = k * 2; idxL.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
        const mkMesh = (pp, uu, ii, mat) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pp, 3));
          g.setAttribute("uv", new THREE.Float32BufferAttribute(uu, 2));
          g.setIndex(ii); g.computeVertexNormals();
          const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; world.add(m);
        };
        mkMesh(lp, lu, idxL, faceM); mkMesh(rp, ru, idxL, faceM);
        const slabI = []; for (let k = 0; k < an - 1; k++) { const v = k * 2; slabI.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
        mkMesh(sp, new Array(an * 4).fill(0), slabI, under);
        // Stone piers standing in the Seine river
        let acc = 0;
        for (let j = aJ; j <= bJ; j++) {
          const k = span[j];
          if (j > aJ) { const pk = span[j - 1]; acc += Math.hypot(px[k] - px[pk], pz[k] - pz[pk]); }
          if (Math.floor((acc + 1) / 22) !== Math.floor(acc / 22) || j === aJ) {
            const hh = elev[k] - 2.5 + 4.6;
            q.setFromAxisAngle(up, Math.atan2(tx[k], tz[k]));
            m4.compose(ps.set(px[k], (elev[k] - 2.5 - 4.6) / 2, pz[k]), q, sc.set(2 * (HALF + .4), hh, 3.4));
            const pm = new THREE.Mesh(pierG, under); pm.applyMatrix4(m4); world.add(pm);
          }
        }
      }

      // 2. Continuous protective stone mureta (guardrail / parapet wall) on both sides
      // Initiates on the road BEFORE the river and continues onto the road AFTER
      for (const sd of [-1, 1]) {
        const wp = [], wu = [], wi = [];
        let wDist = 0;
        for (let j = 0; j < n; j++) {
          const k = span[j];
          if (j > 0) { const pk = span[j - 1]; wDist += Math.hypot(px[k] - px[pk], pz[k] - pz[pk]); }
          const dStart = j, dEnd = n - 1 - j, blend = Math.min(dStart, dEnd);
          const taper = Math.min(1, blend / 4);
          const h = lerp(.55, 1.05, taper);
          const offIn = lerp(HALF + 1.8, HALF + .95, taper);
          const offOut = offIn + .42;
          const yTop = elev[k] + h;
          const yInBase = elev[k] - .02;
          const yOutBase = nearRiver(px[k], pz[k], 12) ? elev[k] - .4 : elev[k] - .08;

          const pInTopX = px[k] + nx[k] * sd * offIn, pInTopZ = pz[k] + nz[k] * sd * offIn;
          const pOutTopX = px[k] + nx[k] * sd * offOut, pOutTopZ = pz[k] + nz[k] * sd * offOut;

          // 4 vertices per cross-section: [InBase, InTop, OutTop, OutBase]
          wp.push(
            pInTopX, yInBase, pInTopZ,
            pInTopX, yTop, pInTopZ,
            pOutTopX, yTop, pOutTopZ,
            pOutTopX, yOutBase, pOutTopZ
          );
          const u = wDist / 8;
          wu.push(u, 0, u, .5, u, .7, u, 1);

          // Classical stone pilasters & Parisian gold lamps atop the mureta
          if ((j % 4 === 2 || blend === 0) && ngl < 90) {
            const postH = h + .14;
            const postY = elev[k] + postH / 2;
            const postX = (pInTopX + pOutTopX) / 2, postZ = (pInTopZ + pOutTopZ) / 2;
            q.setFromAxisAngle(up, Math.atan2(tx[k], tz[k]));
            m4.compose(ps.set(postX, postY, postZ), q, sc.set(.62, postH, .62));
            const post = new THREE.Mesh(postG, pilasterM); post.applyMatrix4(m4); post.castShadow = true; world.add(post);

            // Mount gold lamp post squarely atop the pilaster
            if (blend > 0) {
              m4.compose(ps.set(postX, elev[k] + postH, postZ), q.identity(), sc.set(1, 1, 1));
              if (j % 8 === 2 && blend >= 4) hangBanner(k, sd, offIn + .21, elev[k] + postH + 3.95);
              lamps.setMatrixAt(ngl, m4); globes.setMatrixAt(ngl, m4); ngl++;
            }
          }
        }

        // Triangles for inner face, top coping, outer face
        for (let j = 0; j < n - 1; j++) {
          const v0 = j * 4, v1 = (j + 1) * 4;
          // Inner face (facing road / car)
          wi.push(v0, v1, v0 + 1, v1, v1 + 1, v0 + 1);
          // Top coping rail
          wi.push(v0 + 1, v1 + 1, v0 + 2, v1 + 1, v1 + 2, v0 + 2);
          // Outer face (facing river)
          wi.push(v0 + 2, v1 + 2, v0 + 3, v1 + 2, v1 + 3, v0 + 3);
        }
        // End caps at start and end of wall
        const vFirst = 0, vLast = (n - 1) * 4;
        wi.push(vFirst, vFirst + 1, vFirst + 2, vFirst, vFirst + 2, vFirst + 3);
        wi.push(vLast, vLast + 2, vLast + 1, vLast, vLast + 3, vLast + 2);

        const wg = new THREE.BufferGeometry();
        wg.setAttribute("position", new THREE.Float32BufferAttribute(wp, 3));
        wg.setAttribute("uv", new THREE.Float32BufferAttribute(wu, 2));
        wg.setIndex(wi); wg.computeVertexNormals();
        const wm = new THREE.Mesh(wg, wallM); wm.frustumCulled = false; wm.castShadow = true; wm.receiveShadow = true; world.add(wm);
      }
    });

    banners.finish();
    lamps.count = globes.count = ngl; lamps.frustumCulled = globes.frustumCulled = false; world.add(lamps, globes);
  }

  // ---------- Notre-Dame on the island ----------
  {
    const gx = riverX(0), gz = 0, stoneM = new THREE.MeshStandardMaterial({ color: 0xa89d84, roughness: .95 }), slateM = new THREE.MeshStandardMaterial({ color: 0x4f5a66, roughness: .6, metalness: .2 });
    const grp = new THREE.Group(), bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || stoneM); o.position.set(x, y, z); o.castShadow = true; grp.add(o); return o; };
    const prism = (w, h, len, x, y, z, rotY) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(w / 1.55, w / 1.55, len, 3), slateM); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(1, 1, h / (w / 1.55 * 1.5)); o.position.set(x, y, z); grp.add(o); };
    bx(13, 28, 54, 0, 14, -8); prism(13, 7, 54, 0, 31, -8);                      // nave
    bx(34, 24, 12, 0, 12, -4);
    const fac = canvasTex(256, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const tower = x => { g.fillStyle = '#d8cfb6'; g.fillRect(x, 0, 70, h); g.fillStyle = '#6a604b'; for (let k = 0; k < 3; k++) { g.fillRect(x + 12 + k * 20, 40, 8, 90); g.fillRect(x + 12 + k * 20, 150, 8, 70); } g.fillStyle = '#b8ae94'; g.fillRect(x, 0, 70, 16); for (let k = 0; k < 8; k++) g.fillRect(x + k * 9, 0, 5, 26); };
      tower(0); tower(186);
      g.fillStyle = '#d8cfb6'; g.fillRect(70, h - 300, 116, 300);
      g.fillStyle = '#b8ae94'; g.fillRect(70, h - 300, 116, 14); for (let k = 0; k < 14; k++) g.fillRect(72 + k * 8, h - 300, 4, 22);
      g.fillStyle = '#c4baa0'; g.fillRect(70, h - 172, 116, 22); g.fillStyle = '#8c8266'; for (let k = 0; k < 18; k++) g.fillRect(74 + k * 6, h - 168, 3, 14);
      g.fillStyle = '#7d735a'; g.beginPath(); g.arc(128, h - 220, 34, 0, 7); g.fill(); g.fillStyle = '#3b4f78'; g.beginPath(); g.arc(128, h - 220, 27, 0, 7); g.fill(); g.strokeStyle = '#c6b88a'; g.lineWidth = 2; for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(128, h - 220); g.lineTo(128 + Math.cos(k / 12 * 6.28) * 27, h - 220 + Math.sin(k / 12 * 6.28) * 27); g.stroke(); } g.fillStyle = '#c9a23a'; g.beginPath(); g.arc(128, h - 220, 6, 0, 7); g.fill();
      [[78, 28], [114, 28], [150, 28]].forEach(([x, wd], k) => { g.fillStyle = '#2a2520'; const hh = k === 1 ? 92 : 78; g.beginPath(); g.moveTo(x, h); g.lineTo(x, h - hh + 24); g.lineTo(x + wd / 2, h - hh); g.lineTo(x + wd, h - hh + 24); g.lineTo(x + wd, h); g.fill(); });
    }, true);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(32, 69), new THREE.MeshStandardMaterial({ map: fac, color: 0xaea38a, alphaTest: .5, roughness: .95, side: THREE.DoubleSide })); face.position.set(0, 34.5, 29.2); grp.add(face);
    bx(32, 40, 6, 0, 20, 26); bx(8.75, 69, 6, -11.6, 34.5, 26); bx(8.75, 69, 6, 11.6, 34.5, 26);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 30, 6), slateM); spire.position.set(0, 52, -4); grp.add(spire);
    for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { const b = bx(.9, 15, .9, sd * 10.2, 12, -28 + k * 9); b.rotation.z = -sd * .5; }
    grp.position.set(gx, 1.2, gz); grp.rotation.y = 0; world.add(grp);
  }
  // ---------- Arc de Triomphe in the middle of the roundabout ----------
  {
    const stone = new THREE.MeshStandardMaterial({ color: 0xb8ac8f, roughness: .95 }), dark = new THREE.MeshStandardMaterial({ color: 0xb9ad92, roughness: 1 }), grp = new THREE.Group();
    const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || stone); o.position.set(x, y, z); o.castShadow = true; grp.add(o); return o; };
    bx(14, 30, 22, -15, 15, 0); bx(14, 30, 22, 15, 15, 0); bx(44, 12, 22, 0, 36, 0); bx(46, 3, 23.5, 0, 43.5, 0); bx(44, 6, 22, 0, 47, 0); bx(44.5, 1.6, 22.5, 0, 39, 0, dark);
    bx(4, 14, 4, -22.2, 7, 11.2); bx(4, 14, 4, 22.2, 7, 11.2); bx(10, 14, 1, -15, 12, 11.3, dark); bx(10, 14, 1, 15, 12, 11.3, dark); bx(10, 14, 1, -15, 12, -11.3, dark); bx(10, 14, 1, 15, 12, -11.3, dark);
    for (let k = 0; k < 20; k++) { bx(1.1, 3, .6, -19 + k * 2, 47, 11.4, dark); bx(1.1, 3, .6, -19 + k * 2, 47, -11.4, dark); }
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 22, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8a7f66, roughness: 1, side: THREE.DoubleSide })); vault.rotation.set(Math.PI / 2, 0, Math.PI / 2); vault.position.set(0, 30, 0); grp.add(vault);
    const kY = terrainH(K[0], K[1]).y; grp.position.set(K[0], kY - .2, K[1]); grp.rotation.y = Math.PI / 2; grp.scale.set(1.5, 1.15, 1.5); world.add(grp);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + .3, r = 62, x = K[0] + Math.cos(a) * r, z = K[1] + Math.sin(a) * r; const f = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, .5, 14), new THREE.MeshStandardMaterial({ color: 0x2a6e3a, roughness: 1 })); f.position.set(x, kY + .1, z); world.add(f); }
  }
  // ---------- Concorde: obelisk, fountains, Ferris wheel ----------
  {
    const stoneM = new THREE.MeshStandardMaterial({ color: 0xb5a687, roughness: .8 }), gold = new THREE.MeshStandardMaterial({ color: 0xe6b73a, roughness: .3, metalness: .8 }), water = new THREE.MeshStandardMaterial({ color: 0x4fb3c8, roughness: .1, metalness: .1 });
    const y0 = terrainH(PZ[0], PZ[1]).y;
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(.75, 1.6, 23, 4), stoneM); ob.rotation.y = Math.PI / 4; ob.position.set(PZ[0], y0 + 14, PZ[1]); ob.castShadow = true; world.add(ob);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.6, 4), gold); tip.rotation.y = Math.PI / 4; tip.position.set(PZ[0], y0 + 26.8, PZ[1]); world.add(tip);
    const pb = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3, 6.4), stoneM); pb.position.set(PZ[0], y0 + 1.5, PZ[1]); world.add(pb);
    [-1, 1].forEach(sd => {
      const fx = PZ[0], fz = PZ[1] + sd * Math.min(PZR * .6, 24);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7, 1.3, 20), stoneM); bowl.position.set(fx, y0 + .65, fz); world.add(bowl);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, .2, 20), water); w.position.set(fx, y0 + 1.35, fz); world.add(w);
      const col2 = new THREE.Mesh(new THREE.CylinderGeometry(.5, .9, 4.5, 8), stoneM); col2.position.set(fx, y0 + 3.2, fz); world.add(col2);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(.6, 5, 8), new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: .55, roughness: .2 })); jet.position.set(fx, y0 + 7.4, fz); world.add(jet);
    });
    // Ferris wheel
    const R = 32, wx = -235, wz = 215, wy = terrainH(wx, wz).y;
    const wheel = new THREE.Group(), rimM = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: .5, metalness: .3, emissive: 0x99aabb, emissiveIntensity: .35 }), cabM = [0xd9382c, 0x2b6cc4, 0xf2c230, 0x2fa56a, 0xf2f2f2];
    for (const zz of [-1.3, 1.3]) { const r = new THREE.Mesh(new THREE.TorusGeometry(R, .28, 6, 48), rimM); r.position.z = zz; wheel.add(r); }
    const spokeG = new THREE.BoxGeometry(.12, R, .12); for (let k = 0; k < 20; k++) { const s2 = new THREE.Mesh(spokeG, rimM); const a = k / 20 * Math.PI * 2; s2.position.set(Math.sin(a) * R / 2, Math.cos(a) * R / 2, 0); s2.rotation.z = -a; wheel.add(s2); }
    const cabs = []; for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 2.2), new THREE.MeshStandardMaterial({ color: cabM[k % 5], roughness: .5 })); b.position.y = -1.3; g.add(b); g.position.set(Math.sin(a) * R, Math.cos(a) * R, 0); wheel.add(g); cabs.push(g); }
    wheel.position.set(wx, wy + R + 3, wz); world.add(wheel);
    for (const zz of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.7, R + 4, .7), rimM); leg.position.set(wx + zz * 3.5, wy + (R + 3) / 2, wz); leg.rotation.z = zz * .1; world.add(leg); }
    worldAnim.push(dt => { wheel.rotation.z += dt * .1; cabs.forEach(c => { c.rotation.z = -wheel.rotation.z; }); });
  }
  // ---------- Louvre: the track drives through the west gate into the Cour Napoléon, past the glass pyramid ----------
  {
    const LX = -245, y0 = terrainH(-225, -10).y, grp = new THREE.Group();
    const mkTex = (rx, ry) => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c2 = cv.getContext('2d'); c2.fillStyle = '#d8cdb0'; c2.fillRect(0, 0, 256, 256);
      c2.fillStyle = '#c4b793'; c2.fillRect(0, 0, 256, 20); c2.fillRect(0, 118, 256, 8); c2.fillRect(0, 230, 256, 26);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const x = 10 + c * 62, y = 30 + r * 108; c2.fillStyle = '#39404d'; c2.fillRect(x, y, 38, 72); c2.fillStyle = '#e9dfc4'; c2.fillRect(x - 5, y - 9, 48, 9); c2.fillRect(x + 17, y, 4, 72); c2.fillRect(x - 3, y + 36, 44, 3);
        if (r === 0) { c2.fillStyle = '#e9dfc4'; c2.beginPath(); c2.moveTo(x - 5, y - 9); c2.lineTo(x + 19, y - 22); c2.lineTo(x + 43, y - 9); c2.fill(); } }
      const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
    const slate = new THREE.MeshStandardMaterial({ color: 0x4b5666, roughness: .5, metalness: .3 }), gold = new THREE.MeshStandardMaterial({ color: 0xe0b23a, roughness: .35, metalness: .8 });

    // Classical French palace limestone courtyard pavement (large slabs, decorative border insets)
    const louvrePaveTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#baa98e'; g.fillRect(0, 0, w, h);
      const sz = 64;
      for (let y = 0; y < h; y += sz) {
        for (let x = 0; x < w; x += sz) {
          const v = 180 + ((x * 17 + y * 23) % 28);
          g.fillStyle = `rgb(${v + 10},${v + 4},${v - 18})`;
          g.fillRect(x + 2, y + 2, sz - 4, sz - 4);
          g.strokeStyle = 'rgba(85,72,55,.25)'; g.lineWidth = 1.2;
          g.strokeRect(x + 5, y + 5, sz - 10, sz - 10);
        }
      }
      g.fillStyle = 'rgba(65,54,40,.35)';
      for (let y = 0; y < h; y += sz) g.fillRect(0, y, w, 2);
      for (let x = 0; x < w; x += sz) g.fillRect(x, 0, 2, h);
      speck(g, 1600, w, h, 160, 230, .14);
    }, true);
    louvrePaveTex.repeat.set(10, 6);
    const paveM = new THREE.MeshStandardMaterial({ map: louvrePaveTex, roughness: .85, metalness: .04 });

    // Authentic Parisian granite cobblestones (pavés de Paris / calçamento histórico)
    const cobbleTex = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#3c3a42'; g.fillRect(0, 0, w, h);
      const rows = 28, cols = 14, rh = h / rows, cw = w / cols;
      const stoneTones = [
        '#68646e', '#5a5660', '#746f7a', '#504c56', '#7c7682',
        '#615d67', '#55515c', '#6c6773', '#49464e', '#726d79'
      ];
      for (let r = 0; r < rows; r++) {
        const y = r * rh, xOff = (r % 2) * (cw / 2) + Math.sin(r * .35) * 4;
        for (let c = -1; c < cols + 2; c++) {
          const x = c * cw + xOff, tone = stoneTones[(r * 7 + c * 13 + (r * c)) % stoneTones.length];
          g.fillStyle = tone; g.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x + 3, y + 2.5, cw - 6, 1.5); g.fillRect(x + 2.5, y + 3, 1.5, rh - 6);
          g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(x + 3, y + rh - 3.5, cw - 6, 1.5); g.fillRect(x + cw - 3.5, y + 3, 1.5, rh - 6);
        }
      }
      for (const lx of [.25, .75]) {
        const gr = g.createLinearGradient((lx - .15) * w, 0, (lx + .15) * w, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)');
        gr.addColorStop(.5, 'rgba(255,255,255,.07)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect((lx - .15) * w, 0, .3 * w, h);
      }
      speck(g, 2200, w, h, 140, 210, .12);
    }, true);
    blendScan(cobbleTex, 'cobblestone_pavement', 3, 1, .86);
    const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: .74, metalness: .08, side: THREE.DoubleSide });

    // Granite curb borders along the cobblestone section
    const cobbleCurbTex = canvasTex(256, 128, (g, w, h) => {
      g.fillStyle = '#625d68'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 42) {
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, 0, 2.5, h);
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 2.5, 0, 2, h);
      }
      speck(g, 600, w, h, 150, 220, .15);
    }, true);
    const cobbleCurbMat = new THREE.MeshStandardMaterial({ map: cobbleCurbTex, roughness: .78, metalness: .06, side: THREE.DoubleSide });
    const part = (W, H, D, cx, cy, cz, rx, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshStandardMaterial({ map: mkTex(rx, ry), roughness: .9 })); m.position.set(cx, cy, cz); m.castShadow = true; grp.add(m); return m; };
    const roofOn = (W, D, cx, cz, H0) => { const roof = new THREE.Mesh(new THREE.BoxGeometry(W - 2.4, 6, D - 2.4), slate); roof.position.set(cx, y0 + H0 + 3, cz); grp.add(roof); const top = new THREE.Mesh(new THREE.BoxGeometry(W - 9, 2.2, D - 9), slate); top.position.set(cx, y0 + H0 + 7, cz); grp.add(top); const rg = new THREE.Mesh(new THREE.BoxGeometry(W - 3, .5, .5), gold); rg.position.set(cx, y0 + H0 + 6.2, cz + D / 2 - 1.3); grp.add(rg); };
    const H = 21;
    // north and south wings (open to the east), west wing split by the gate
    for (const zc of [62, -62]) { part(170, H + 6, 26, LX, y0 + (H - 6) / 2 + 1, zc, 12, 1); roofOn(170, 26, LX, zc, H); }
    part(26, H + 6, 59, -317, y0 + (H - 6) / 2 + 1, 32.5, 3.6, 1); roofOn(26, 59, -317, 32.5, H);
    part(26, H + 6, 39, -317, y0 + (H - 6) / 2 + 1, -42.5, 2.8, 1); roofOn(26, 39, -317, -42.5, H);
    // gate pavilion: two piers and a bridging lintel above the roadway at z=-10
    part(34, 34, 20, -317, y0 + 12.5, 13, 2.4, 1.4); part(34, 34, 20, -317, y0 + 12.5, -33, 2.4, 1.4); part(34, 16, 26, -317, y0 + 26, -10, 2.4, 1);
    const gr = new THREE.Mesh(new THREE.ConeGeometry(30, 15, 4), slate); gr.rotation.y = Math.PI / 4; gr.position.set(-317, y0 + 37.5 + 2, -10); gr.scale.set(1, 1, 1); grp.add(gr);
    const gstat = new THREE.Mesh(new THREE.BoxGeometry(2, 4, 2), gold); gstat.position.set(-317, y0 + 47, -10); grp.add(gstat);
    // corner and mid pavilions with mansard pyramids
    for (const [px_, pz_] of [[-165, 62], [-165, -62], [-325, 62], [-325, -62], [LX, 62], [LX, -62]]) {
      part(34, 34, 34, px_, y0 + 12.5, pz_, 2.4, 1.4);
      const pr = new THREE.Mesh(new THREE.ConeGeometry(26, 14, 4), slate); pr.rotation.y = Math.PI / 4; pr.position.set(px_, y0 + 36.5, pz_); grp.add(pr);
      const pg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5, 1.2), gold); pg.position.set(px_, y0 + 45, pz_); grp.add(pg);
    }
    // Courtyard plazas flanking the roadway (preventing clipping over the track)
    const northPave = new THREE.Mesh(new THREE.BoxGeometry(172, .3, 50), paveM); northPave.position.set(LX, y0 - .3, 26); northPave.receiveShadow = true; grp.add(northPave);
    const southPave = new THREE.Mesh(new THREE.BoxGeometry(172, .3, 30), paveM); southPave.position.set(LX, y0 - .3, -36); southPave.receiveShadow = true; grp.add(southPave);
    const underSlab = new THREE.Mesh(new THREE.BoxGeometry(174, .2, 106), paveM); underSlab.position.set(LX, y0 - .45, 0); underSlab.receiveShadow = true; grp.add(underSlab);

    // Historic Parisian cobblestone roadway ribbon through the Louvre west gate and Cour Napoléon
    const cobbleRoad = ribbonRange(548, 577, HALF, .026, -HALF, .026, 6, cobbleMat);
    cobbleRoad.name = 'cobbleRoad'; cobbleRoad.receiveShadow = true; cobbleRoad.castShadow = true; world.add(cobbleRoad);
    const curbL = ribbonRange(548, 577, HALF, .028, HALF + 1.4, .016, 6, cobbleCurbMat);
    const curbR = ribbonRange(548, 577, -HALF, .028, -HALF - 1.4, .016, 6, cobbleCurbMat);
    curbL.receiveShadow = curbR.receiveShadow = true; world.add(curbL, curbR);

    // Granite transition threshold crossbars at gate entry and courtyard exit
    const threshG = new THREE.BoxGeometry(HALF * 2 + 3.2, .06, 2.6);
    const threshM = new THREE.MeshStandardMaterial({ color: 0x58535e, roughness: .72, metalness: .08 });
    for (const ti of [548, 577]) {
      const qT = new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(tx[ti], tz[ti]));
      const m4T = new THREE.Matrix4().compose(new THREE.Vector3(px[ti], elev[ti] + .028, pz[ti]), qT, new THREE.Vector3(1, 1, 1));
      const tm = new THREE.Mesh(threshG, threshM); tm.applyMatrix4(m4T); tm.receiveShadow = true; world.add(tm);
    }
    const glass = new THREE.MeshStandardMaterial({ color: 0x62bad6, roughness: .06, metalness: .6, transparent: true, opacity: .72, emissive: 0x1f7a9a, emissiveIntensity: .6 });
    const pyr = (r, h, x, z) => { const g = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), glass); g.rotation.y = Math.PI / 4; g.position.set(x, y0 + .4 + h / 2, z); grp.add(g); const e = new THREE.LineSegments(new THREE.EdgesGeometry(g.geometry), new THREE.LineBasicMaterial({ color: 0xe8f6fa })); e.rotation.copy(g.rotation); e.position.copy(g.position); grp.add(e); };
    pyr(19, 25, -225, 22); for (const [dx, dz] of [[-24, 3], [24, 3], [0, 19]]) pyr(5, 6.5, -225 + dx, 22 + dz);
    for (const fx of [-275, -175]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, .6, 16), new THREE.MeshStandardMaterial({ color: 0x4fb3c8, roughness: .1 })); f.position.set(fx, y0 + .2, 36); grp.add(f); }
    world.add(grp);
  }
  // ---------- landmarks on the street line: Opéra Garnier, Panthéon, Grand Palais, Moulin Rouge ----------
  {
    const mk = (c, r = .9, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r }, o));
    const lmTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b4a78a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,58,40,.28)'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 1.6); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) g.fillRect(x + (y % 64 ? 16 : 0), y, 1.6, 16); g.fillStyle = 'rgba(45,52,66,.55)'; g.fillRect(40, 40, 18, 40); g.fillRect(78, 40, 18, 40); }, true); lmTex.repeat.set(5, 2);
    const stone = mk(0xffffff, .9, { map: lmTex }), stoneD = mk(0xe6dcc4, .9, { map: lmTex }), gold = mk(0xe0b23a, .35, { metalness: .8 }), copper = mk(0x5fa08a, .5, { metalness: .3 }), grey = mk(0x9aa0a8, .6, { metalness: .2 });
    const place = (x, z, faceSouth, build) => { const g = new THREE.Group(); build(g); g.position.set(x, terrainH(x, z).y - .25, z); g.rotation.y = faceSouth ? Math.PI : 0; world.add(g); return g; };
    const box = (g, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const cyl = (g, m, r0, r1, h, x, y, z, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
    const colonnade = (g, m, n, span, r, h, y, z) => { for (let k = 0; k < n; k++) cyl(g, m, r, r * 1.1, h, -span / 2 + k * span / (n - 1), y + h / 2, z, 10); };
    // Opéra Garnier: front toward -z (the track at z=95 is south of it)
    place(25, 133, true, g => {
      box(g, stone, 66, 22, 44, 0, 11, 0); box(g, stoneD, 68, 2, 46, 0, 23, 0); box(g, stone, 40, 14, 30, 0, 31, -2);
      colonnade(g, stone, 12, 56, .9, 11, 11, 22.5); box(g, stoneD, 60, 1.6, 4, 0, 22.8, 22.5);
      for (let k = 0; k < 6; k++) box(g, mk(0x31394a), 3.4, 6, .3, -22 + k * 8.8, 8, 22.2);
      const d = new THREE.Mesh(new THREE.SphereGeometry(14, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), copper); d.position.set(0, 38, -2); d.castShadow = true; g.add(d);
      cyl(g, gold, 1.6, 2.4, 6, 0, 54, -2, 8); const ap = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), gold); ap.position.set(0, 58.5, -2); g.add(ap);
      for (const sx of [-1, 1]) { cyl(g, copper, 2.4, 2.4, 3, sx * 31, 25, 21, 10); const ps2 = new THREE.Mesh(new THREE.SphereGeometry(2.4, 8, 6), gold); ps2.position.set(sx * 31, 27.3, 21); g.add(ps2); }
    });
    // Panthéon: portico, drum and dome; the track at z=-95 is north of it
    place(20, -140, false, g => {
      box(g, stone, 48, 24, 36, 0, 12, 0); colonnade(g, stone, 6, 30, 1.2, 20, 0, 19);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 36, 3), stoneD); ped.rotation.set(0, 0, 0); ped.scale.set(1, 1, 1); box(g, stoneD, 34, 3, 6, 0, 21.5, 19);
      const tri = new THREE.Mesh(new THREE.ConeGeometry(18, 7, 3), stoneD); tri.rotation.set(Math.PI / 2, 0, Math.PI); tri.scale.set(1, .22, 1); tri.position.set(0, 26, 19); g.add(tri);
      cyl(g, stone, 12, 12.5, 14, 0, 31, -2, 20); colonnade(g, stone, 1, 0, .1, .1, 0, 0);
      for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; cyl(g, stone, .55, .6, 11, Math.cos(a) * 12.4, 31, Math.sin(a) * 12.4 - 2, 6); }
      const d = new THREE.Mesh(new THREE.SphereGeometry(11, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), grey); d.position.set(0, 38, -2); d.castShadow = true; g.add(d);
      cyl(g, stone, 2.2, 3, 5, 0, 49.5, -2, 10); const lc = new THREE.Mesh(new THREE.ConeGeometry(2.4, 4, 10), gold); lc.position.set(0, 54, -2); g.add(lc);
    });
    // Grand Palais: stone base, glass barrel vault, corner pavilions; the track at z≈-100 is north of it
    place(150, -137, false, g => {
      box(g, stone, 96, 16, 38, 0, 8, 0); box(g, stoneD, 98, 2, 40, 0, 17, 0);
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 80, 20, 1, true, 0, Math.PI), mk(0x7fd0d8, .1, { metalness: .7, transparent: true, opacity: .55, side: THREE.DoubleSide, emissive: 0x1f6a78, emissiveIntensity: .5 }));
      vault.rotation.set(0, 0, Math.PI / 2); vault.rotation.order = 'XYZ'; vault.rotation.y = 0; vault.position.set(0, 18, 0); vault.scale.set(1, 1, 1); g.add(vault);
      vault.rotation.set(Math.PI / 2, 0, Math.PI / 2); vault.rotation.x = 0; vault.rotation.set(0, Math.PI / 2, Math.PI / 2);
      for (let k = 0; k < 9; k++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(17, .35, 5, 20, Math.PI), mk(0xe8f0f0, .4, { metalness: .5 })); rib.rotation.y = Math.PI / 2; rib.position.set(-36 + k * 9, 18, 0); g.add(rib); }
      for (const sx of [-1, 1]) { box(g, stone, 18, 26, 38, sx * 49, 13, 0); colonnade(g, stone, 5, 14, .7, 14, 2, 19.8); const rf = new THREE.Mesh(new THREE.ConeGeometry(15, 8, 4), mk(0x4d6a60, .5, { metalness: .3 })); rf.rotation.y = Math.PI / 4; rf.position.set(sx * 49, 30, 0); g.add(rf); }
      colonnade(g, stone, 14, 66, .7, 12, 4, 19.8);
    });
    // Moulin Rouge: red windmill over a cabaret frontage with a neon sign; the track at z=200 is south of it
    const mr = place(330, 236, true, g => {
      box(g, mk(0xb8191c), 34, 12, 20, 0, 6, 0); box(g, mk(0x7a1013), 36, 1.4, 22, 0, 12.5, 0); box(g, mk(0xb8191c), 12, 7, 12, 0, 15.5, 0);
      cyl(g, mk(0xb8191c), 5.5, 7.5, 18, 0, 22, -2, 10); const cap = new THREE.Mesh(new THREE.ConeGeometry(6, 5, 10), mk(0x4a0d10)); cap.position.set(0, 33.5, -2); g.add(cap);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c2 = cv.getContext('2d'); c2.fillStyle = '#12060a'; c2.fillRect(0, 0, 512, 128); c2.strokeStyle = '#ff3b3b'; c2.lineWidth = 6; c2.strokeRect(6, 6, 500, 116); c2.fillStyle = '#ff6a5a'; c2.font = 'italic bold 66px Georgia, serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('Moulin Rouge', 256, 68, 470);
      const tx2 = new THREE.CanvasTexture(cv); tx2.encoding = THREE.sRGBEncoding; const sg2 = new THREE.Mesh(new THREE.PlaneGeometry(26, 6.5), new THREE.MeshBasicMaterial({ map: tx2, color: new THREE.Color(1.5, 1.2, 1.2) })); sg2.position.set(0, 8.8, 10.4); g.add(sg2);
      const sails = new THREE.Group(); sails.position.set(0, 24, 8.2); g.add(sails); for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(3.4, 22, .4), mk(0xf0e6d2)); bl.position.y = 11 * (k % 2 ? -1 : 1); const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; arm.add(bl); bl.position.set(k % 2 ? 0 : 0, 0, 0); bl.position.y = 11; sails.add(arm); }
      worldAnim.push(dt => { sails.rotation.z -= dt * .5; });
    });
    // Colonne de Juillet (Place de la Bastille): monumental bronze column anchoring the eastern turnaround
    place(755, -78, false, g => {
      const bronze = mk(0x284038, .45, { metalness: .65 }), marble = mk(0xede6d6, .8);
      cyl(g, marble, 9.5, 10.5, 2.6, 0, 1.3, 0, 16);
      box(g, marble, 11, 8, 11, 0, 6.6, 0);
      box(g, stoneD, 12, 1.4, 12, 0, 11.2, 0);
      cyl(g, bronze, 2.1, 2.5, 34, 0, 28.5, 0, 16);
      for (const ry of [18, 28, 38]) cyl(g, gold, 2.55, 2.55, .65, 0, ry, 0, 16);
      cyl(g, bronze, 3.6, 2.3, 3.2, 0, 47.0, 0, 16);
      const gen = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.5, 8), gold); gen.position.set(0, 51.2, 0); g.add(gen);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.6, .35), gold); wing.position.set(0, 51.5, 0); g.add(wing);
    });
  }
  // ---------- boats on the Seine ----------
  {
    const boats = [], hullM = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: .5 }), glassM = new THREE.MeshStandardMaterial({ color: 0x88b8cc, roughness: .1, metalness: .6, transparent: true, opacity: .7 });
    for (const [z0, z1, off, ph] of [[-340, 6, -9, 0], [-340, 6, 11, .5], [88, 330, -12, .2], [88, 330, 9, .75]]) {
      const b = new THREE.Group(), h = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 15), hullM); h.position.y = .3; b.add(h);
      const bow = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.4, 4), hullM); bow.rotation.set(Math.PI / 2, Math.PI / 4, 0); bow.position.set(0, .3, 9.2); bow.scale.set(1, 1, .76); b.add(bow);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.7, 10), glassM); cab.position.y = 1.9; b.add(cab); const rf = new THREE.Mesh(new THREE.BoxGeometry(3.8, .25, 10.4), hullM); rf.position.y = 2.85; b.add(rf);
      b.userData = { z0, z1, off, t: ph, v: (z1 - z0) / 70 }; world.add(b); boats.push(b);
    }
    worldAnim.push(dt => boats.forEach(b => { const u = b.userData; u.t += dt / 60; const f = u.t % 1, z = u.z0 + (u.z1 - u.z0) * f; b.position.set(riverX(z) + u.off, -1.15 + Math.sin(u.t * 90) * .06, z); b.rotation.y = Math.atan2(PR.a * PR.k * Math.cos(z * PR.k + PR.ph), 1); }));
  }
  // ---------- Eiffel Tower ----------
  {
    const key = [[0, 62], [57, 40], [115, 25], [180, 12.5], [276, 5], [300, 2.6], [324, 1]], rAt = h => { for (let k = 0; k < key.length - 1; k++) if (h <= key[k + 1][0]) return lerp(key[k][1], key[k + 1][1], (h - key[k][0]) / (key[k + 1][0] - key[k][0])); return 1; };
    const lv = [0, 19, 38, 57, 76, 96, 115, 140, 165, 190, 220, 250, 276, 300, 324], S = .9, base = terrainH(E[0], E[1]).y - 1, ex = E[0], ez = E[1];
    const segs = [], P = (sx, sz, h) => new THREE.Vector3(ex + sx * rAt(h) * S, base + h * S, ez + sz * rAt(h) * S), cor = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let k = 0; k < lv.length - 1; k++) {
      const h0 = lv[k], h1 = lv[k + 1], th = lerp(5, 1.1, h0 / 324) * S;
      for (let c = 0; c < 4; c++) {
        segs.push([P(cor[c][0], cor[c][1], h0), P(cor[c][0], cor[c][1], h1), th]); const n = (c + 1) % 4;
        if (h0 > 0) segs.push([P(cor[c][0], cor[c][1], h0), P(cor[n][0], cor[n][1], h0), th * .45]);
        if (h0 < 300) { segs.push([P(cor[c][0], cor[c][1], h0), P(cor[n][0], cor[n][1], h1), th * .3]); segs.push([P(cor[n][0], cor[n][1], h0), P(cor[c][0], cor[c][1], h1), th * .3]); }
      }
    }
    const iron = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x7d6a55, roughness: .6, metalness: .35 }), segs.length), dir = new THREE.Vector3(), mid = new THREE.Vector3();
    segs.forEach((sg, k) => { dir.subVectors(sg[1], sg[0]); const len = dir.length(); mid.addVectors(sg[0], sg[1]).multiplyScalar(.5); dir.normalize(); q.setFromUnitVectors(up, dir); m4.compose(mid, q, sc.set(sg[2], len, sg[2])); iron.setMatrixAt(k, m4); });
    iron.frustumCulled = false; iron.castShadow = true; world.add(iron);
    const pm = new THREE.MeshStandardMaterial({ color: 0x8a7660, roughness: .7, metalness: .3 });
    [[57, 88, 4], [115, 56, 3], [276, 13, 3]].forEach(([h, w, t]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w * S, t * S, w * S), pm); m.position.set(ex, base + h * S, ez); world.add(m); });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6 * S, 52 * S, 6), pm); spire.position.set(ex, base + 304 * S, ez); world.add(spire);
    [0, 1].forEach(a => { const m = new THREE.Mesh(new THREE.TorusGeometry(31 * S, 1.4 * S, 6, 20, Math.PI), pm); m.position.set(ex, base + 3 * S, ez); m.rotation.y = a * Math.PI / 2; world.add(m); });
  }
  // ---------- Montmartre: Sacré-Cœur on its hill, Montparnasse tower, and the horizon of rooftops ----------
  {
    const wh = new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: .8, fog: true }), hy = terrainH(PL.hill[0], PL.hill[1]).y, grp = new THREE.Group();
    const bx = (w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wh); o.position.set(x, y, z); grp.add(o); };
    bx(46, 16, 32, 0, 8, 0); bx(14, 10, 18, 0, 5, 20);
    const dome = (r, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), wh); m.scale.y = 1.6; m.position.set(x, y, z); grp.add(m); const l = new THREE.Mesh(new THREE.ConeGeometry(r * .22, r * .9, 6), wh); l.position.set(x, y + r * 1.6 + r * .4, z); grp.add(l); };
    dome(12, 0, 16, 0); [[-15, -8], [15, -8], [-15, 8], [15, 8]].forEach(([x, z]) => dome(5, x, 16, z)); dome(6, 0, 10, 20);
    bx(8, 40, 8, 26, 20, -6);
    grp.position.set(PL.hill[0], hy, PL.hill[1]); grp.rotation.y = .3; world.add(grp);
    const mp = new THREE.Mesh(new THREE.BoxGeometry(34, 210, 24), new THREE.MeshStandardMaterial({ color: 0x2f3744, roughness: .5, metalness: .3 })); mp.position.set(560, baseY + 105 + 5, 980); world.add(mp);
    // endless rooftops beyond the streets
    const NS = 500, sky = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), NS);
    for (let k = 0; k < NS; k++) { const a = rnd() * 6.28, r = 1750 + rnd() * 1100, w = 20 + rnd() * 40, h = 20 + rnd() * 18 + (rnd() < .06 ? 40 : 0); q.setFromAxisAngle(up, rnd() * 3); m4.compose(ps.set(cx + Math.cos(a) * r, baseY + h / 2 + 1, cz + Math.sin(a) * r), q, sc.set(w, h, 18 + rnd() * 20)); sky.setMatrixAt(k, m4); const g = .62 + rnd() * .16; col.setRGB(g, g * .98, g * .94); sky.setColorAt(k, col); }
    sky.frustumCulled = false; world.add(sky);
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshStandardMaterial({ color: 0x75726a, roughness: 1 })); gp.rotation.x = -Math.PI / 2; gp.position.set(cx, -6, cz); gp.name = 'terrain-skirt'; world.add(gp);
  }
}

// Sample the rendered triangles. On switchbacks the nearest road changes abruptly
// between terrain vertices, so terrainH alone can leave buildings in mid-air.
function terrainSampler(pos, size, segments, cx, cz) {
  return (x, z) => {
    const u = clamp(((x - cx) / size + .5) * segments, 0, segments - 1e-6);
    const v = clamp(((z - cz) / size + .5) * segments, 0, segments - 1e-6);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const k = j * (segments + 1) + i;
    const right = pos.getY(k + 1), down = pos.getY(k + segments + 1);
    return a + b <= 1
      ? pos.getY(k) * (1 - a - b) + right * a + down * b
      : pos.getY(k + segments + 2) * (a + b - 1) + right * (1 - b) + down * (1 - a);
  };
}

// Eroded clay spires with fluted sides, narrow necks and exposed strata.
function lunarSpire() {
  const rings = [[0, 1.25, .52], [.32, .86, .78], [.37, .8, .56],
    [.41, .83, .94], [.73, .39, .82], [.84, .22, .64], [.89, .31, 1], [1, .07, 1.15]];
  const verts = [], colors = [], indices = [];
  rings.forEach(([y, radius, light], row) => {
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5, r = radius * (j % 2 ? .72 : 1);
      verts.push(Math.cos(a) * r + y * y * .26, y + .022 * Math.sin(a * 2 + y), Math.sin(a) * r);
      colors.push(light, light * .96, light * .89);
      if (!row) continue;
      const k = row * 10 + j, next = row * 10 + (j + 1) % 10;
      indices.push(k - 10, k, next, k - 10, next, next - 10);
    }
  });
  const cap = (rings.length - 1) * 10;
  for (let j = 1; j < 9; j++) indices.push(cap, cap + j + 1, cap + j);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildYungas(ground) {
  const kit = makeKit();
  // Local sequence keeps the cable cars and city layout stable.
  let seed = 372 + (circ.sceneIndex || 0) * 919;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const mat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 });
  const rock = kit.inst(new THREE.DodecahedronGeometry(1), mat, M);
  const leaf = kit.inst(new THREE.IcosahedronGeometry(1), mat, M * 4);
  for (let i = Math.ceil(.22 * M); i < .44 * M; i++) {
    for (const side of [-1, 1]) for (const distance of [22, 40]) {
      const [x, z] = kit.at(i, side, distance + rand() * 10);
      if (terrainH(x, z).d < 21 || rand() < .14) continue;
      const y = ground(x, z), h = 5 + rand() * 10;
      kit.put(rock, x, y - 1, z, rand() * 6, 4, h, 4, [.19, .17, .13]);
      for (let j = 0; j < 4; j++) {
        const a = j * 2.4, s = 2 + rand() * 2;
        const tint = .55 + rand() * .45;
        kit.put(leaf, x + Math.cos(a) * 2, y + h * (.26 + j * .19) - 1,
          z + Math.sin(a) * 2, a, s, s * .85, s, [.09 * tint, .29 * tint, .065 * tint]);
      }
    }
  }
  kit.finish();
}

function buildPazProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps, ground, lots) {
  buildYungas(ground);
  const col = new THREE.Color();
  // ---- Andean hillside city (4 NFS-style sectors): El Valle, Yungas, El Alto Cholets, Valle de la Luna ----
  const rnd = () => srnd(), pick = a => a[Math.floor(rnd() * a.length)];
  const VIVID = ['#e23b3b', '#f2c230', '#2fb36a', '#1fa3d8', '#ff5fa8', '#ff8a1f', '#8a4fd6', '#19c7b5'];
  const PASTEL = [[.97, .86, .62], [.62, .84, .86], [.95, .66, .7], [.74, .87, .64], [.96, .94, .86], [.9, .72, .45], [.7, .72, .92], [.98, .78, .55], [.58, .8, .72]];
  const facade = kind => canvasTex(256, 256, (g, w, h) => {
    const R = 4, C = 4, cw = w / C, ch = h / R;
    if (kind === 'brick') {
      g.fillStyle = '#a24a2c'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(40,18,10,.45)'; g.fillRect(0, y, w, 1.5); for (let x = ((y / 8) % 2) * 8; x < w; x += 16) g.fillRect(x, y, 1.5, 8); }
      for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,170,120,.13)' : 'rgba(0,0,0,.13)'; g.fillRect(rnd() * w, rnd() * h, 16, 8); }
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const x = c * cw, y = r * ch;
        if (rnd() < .2) { g.fillStyle = '#b6ada0'; g.fillRect(x + 3, y + 3, cw - 6, ch - 6); }
        g.fillStyle = pick(['#2a6f97', '#d8d2c4', '#3c8d4a', '#8a8f98', '#c4452c']); g.fillRect(x + 11, y + 12, cw - 22, ch - 22);
        g.fillStyle = '#1b2232'; g.fillRect(x + 15, y + 16, cw - 30, ch - 30);
        g.fillStyle = 'rgba(130,200,255,.38)'; g.fillRect(x + 15, y + 16, (cw - 30) * .5, ch - 30);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 11, y + ch - 10, cw - 22, 3);
      }
    } else if (kind === 'plaster') {
      g.fillStyle = '#f4ecd9'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < R; r++) {
        g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(0, r * ch, w, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, r * ch + 3, w, 3);
        const frame = pick(['#1b7f7a', '#7a2330', '#2a4f9a', '#f2f0e6', '#c46a1a']);
        for (let c = 0; c < C; c++) {
          const x = c * cw, y = r * ch;
          g.fillStyle = frame; g.fillRect(x + 12, y + 12, cw - 24, ch - 20);
          g.fillStyle = '#26324a'; g.fillRect(x + 17, y + 17, cw - 34, ch - 30);
          g.fillStyle = 'rgba(255,230,160,' + (rnd() < .25 ? .6 : .0) + ')'; g.fillRect(x + 17, y + 17, cw - 34, ch - 30);
          g.fillStyle = frame; g.fillRect(x + 9, y + 20, 5, ch - 28); g.fillRect(x + cw - 14, y + 20, 5, ch - 28);
          if (r > 0 && rnd() < .55) { g.fillStyle = '#15151b'; g.fillRect(x + 8, y + ch - 12, cw - 16, 2); for (let k = 0; k < 7; k++) g.fillRect(x + 10 + k * ((cw - 20) / 6), y + ch - 22, 1.5, 12); }
        }
      }
      g.fillStyle = 'rgba(70,50,30,.10)'; for (let i = 0; i < 160; i++) g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 10, 1 + rnd() * 3);
    } else if (kind === 'cholet') {
      g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
      const top = '#2a1140';
      g.fillStyle = top; g.fillRect(0, 0, w, ch);
      const pal = ['#ff2bd6', '#ffb42e', '#19f0ff', '#7dff6a', '#ff5a36'];
      for (let c = 0; c < C * 2; c++) {
        const x = c * cw / 2, col2 = pal[c % pal.length];
        g.fillStyle = col2; g.fillRect(x + 6, 8, cw / 2 - 12, ch - 16);
        g.fillStyle = top; g.fillRect(x + 14, 16, cw / 2 - 28, ch - 32);
        g.fillStyle = pal[(c + 2) % pal.length]; g.fillRect(x + 22, 26, cw / 2 - 44, ch - 52);
        g.fillRect(x + 18, 36, cw / 2 - 36, ch - 72);
      }
      for (let r = 1; r < R - 1; r++) for (let c = 0; c < C; c++) {
        const x = c * cw, y = r * ch;
        g.fillStyle = '#ffffff'; g.fillRect(x + 6, y + 8, cw - 12, ch - 12);
        const gl = g.createLinearGradient(x, y, x + cw, y + ch); gl.addColorStop(0, '#5fd7e6'); gl.addColorStop(.5, '#2e7fb8'); gl.addColorStop(1, '#8fe0ee');
        g.fillStyle = gl; g.fillRect(x + 11, y + 13, cw - 22, ch - 22);
        g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(x + 11, y + ch - 9); g.lineTo(x + cw * .55, y + 13); g.lineTo(x + cw * .7, y + 13); g.lineTo(x + 28, y + ch - 9); g.fill();
        g.fillStyle = pick(['#ff5fa8', '#ffb42e', '#19c7b5']); g.fillRect(x + 6, y + ch - 6, cw - 12, 4);
      }
      const y = (R - 1) * ch; g.fillStyle = '#e9e1d2'; g.fillRect(0, y, w, ch);
      for (let c = 0; c < C; c++) { g.fillStyle = pick(['#e23b3b', '#f2c230', '#2fb36a', '#1fa3d8']); g.beginPath(); g.moveTo(c * cw + 10, y + ch - 4); g.lineTo(c * cw + 10, y + 26); g.arc(c * cw + cw / 2, y + 26, cw / 2 - 10, Math.PI, 0); g.lineTo(c * cw + cw - 10, y + ch - 4); g.fill(); }
    } else if (kind === 'shop') {
      g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h);
      for (let r = 0; r < R - 1; r++) for (let c = 0; c < C; c++) {
        const x = c * cw, y = r * ch;
        g.fillStyle = '#d9c9a4'; g.fillRect(x + 10, y + 12, cw - 20, ch - 20);
        g.fillStyle = '#243049'; g.fillRect(x + 14, y + 16, cw - 28, ch - 28);
        g.fillStyle = 'rgba(255,220,150,' + (rnd() < .3 ? .55 : 0) + ')'; g.fillRect(x + 14, y + 16, cw - 28, ch - 28);
      }
      const y = (R - 1) * ch;
      for (let c = 0; c < C; c++) {
        g.fillStyle = pick(VIVID); g.fillRect(c * cw + 3, y + 8, cw - 6, ch - 8);
        g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 10; k++) g.fillRect(c * cw + 3, y + 14 + k * 5, cw - 6, 1.5);
      }
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y + 4, w, 4);
    } else {
      g.fillStyle = '#c99f68'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) { g.fillStyle = rnd() < .5 ? 'rgba(255,230,180,.14)' : 'rgba(90,50,20,.14)'; g.fillRect(rnd() * w, rnd() * h, 4 + rnd() * 18, 3 + rnd() * 10); }
      g.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 18; i++) g.fillRect(rnd() * w, 0, 3 + rnd() * 5, h * (.2 + rnd() * .5));
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const x = c * cw, y = r * ch;
        if ((r + c) % 2) continue;
        g.fillStyle = '#5a3a1e'; g.fillRect(x + 20, y + 18, cw - 40, ch - 36); g.fillStyle = '#1b1a24'; g.fillRect(x + 24, y + 22, cw - 48, ch - 44);
      }
      g.fillStyle = '#1f5fa8'; g.fillRect(w * .5 - 14, h - 56, 28, 56);
      g.fillStyle = '#ffd34d'; g.fillRect(w * .5 + 8, h - 28, 3, 3);
    }
  });
  const roofTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 6) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 0, 2, h); } for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(120,60,20,.2)'; g.fillRect(rnd() * w, rnd() * h, 3, 5); } }, true);

  // Clean unit BoxGeometry with 1:1 facade UVs on the 4 walls and neutral cap UVs on top/bottom
  const pazBox = () => {
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) {
      if (f === 2 || f === 3) for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, .02, .02);
    }
    return g;
  };
  const KINDS = ['brick', 'plaster', 'cholet', 'shop', 'adobe'], CAP = { brick: 420, plaster: 320, cholet: 140, shop: 210, adobe: 160 };
  const H = {};
  KINDS.forEach(k => {
    const fMat = new THREE.MeshStandardMaterial({ map: facade(k), color: 0xffffff, roughness: .9 });
    if (k === 'brick') blendScan(fMat.map, 'red_brick', 1, 2, .65);
    const m = new THREE.InstancedMesh(pazBox(), fMat, CAP[k] + 20);
    m.n = 0; m.frustumCulled = false; world.add(m);
    H[k] = { meshes: [m], total: 0 };
  });

  const NR = 1300;
  const flat = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .45, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), NR);
  const gableG = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2);
  const gable = new THREE.InstancedMesh(gableG, new THREE.MeshStandardMaterial({ map: roofTex, color: 0xffffff, roughness: .55, metalness: .3 }), 480);
  const chalet = new THREE.InstancedMesh(pazBox(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75 }), 160);
  const awning = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .16, 1.35).rotateX(.22), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85 }), 220);
  const rebar = new THREE.InstancedMesh(new THREE.CylinderGeometry(.08, .08, 1, 5).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0x3a2f2a, roughness: .9 }), NR * 2);
  const tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.85, .85, 1.7, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }), 600);
  const dishes = new THREE.InstancedMesh(new THREE.ConeGeometry(.55, .28, 10).rotateX(Math.PI * .8), new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: .5, metalness: .3 }), 300);
  const laundry = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .8, .06), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide }), 600);
  const lPost = new THREE.InstancedMesh(new THREE.CylinderGeometry(.04, .05, 1.8, 5).translate(0, .9, 0), new THREE.MeshStandardMaterial({ color: 0x453b34, roughness: .9 }), 320);
  const SIGNS = [['TIENDA', '#f2c230', '#7a1a1a'], ['FARMACIA', '#ffffff', '#1a8a3a'], ['PANADERÍA', '#ff8a1f', '#fff7e0'], ['SALTEÑAS', '#e23b3b', '#fff7d6'], ['CYBER', '#19c7b5', '#102a4a'], ['LIBRERÍA', '#8a4fd6', '#ffffff'], ['CHICHA', '#ffd34d', '#a3261b'], ['MERCADO', '#2fb36a', '#ffffff']];
  const signs = SIGNS.map(([t, bg, fg]) => ({ n: 0, mesh: new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(256, 96, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = fg; g.font = '400 52px "Russo One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h / 2 + 3, w - 24); }), side: THREE.DoubleSide, color: 0xdddddd }), 40) }));
  signs.forEach(s => { s.mesh.frustumCulled = false; world.add(s.mesh); });
  let nf = 0, ng = 0, nc = 0, naw = 0, nr = 0, nt = 0, nd = 0, nl = 0, nlp = 0;
  const tankCols = ['#1b4fd8', '#16161a', '#e8e8ea', '#d96c1a', '#1b4fd8'], roofCols = [[.7, .36, .22], [.45, .55, .62], [.5, .62, .42], [.72, .72, .74], [.7, .25, .2], [.35, .45, .75]];
  const taken = new Set(); let nh = 0;
  for (let tries = 0; tries < 20000 && nh < NR; tries++) {
    const x = cx + (srnd() - .5) * (x1 - x0 + 900), z = cz + (srnd() - .5) * (z1 - z0 + 900), t = terrainH(x, z);
    if (t.d < 15 || t.d > 270 || srnd() > clamp(1.2 - t.d / 230, .2, 1)) continue;
    const ty = ground(x, z), ti = t.i, td = t.d, u = ti / M;
    // Reserve pavement and market frontage in the two urban sectors.
    if ((u < .22 || (u >= .44 && u < .68)) && td < 25.5) continue;
    const key = Math.floor(x / 11) * 100003 + Math.floor(z / 11); if (taken.has(key)) continue;
    // Sector-driven architecture density & style
    const r = rnd(), near = td < 60;
    if (u >= .22 && u < .44 && td < 120 && rnd() < .42) continue; // Yungas canyon: sparser buildings, more cliffs/terraces
    if (u >= .68 && td < 140 && rnd() < .52) continue; // Valle de la Luna: open badlands & adobe villages
    let kind;
    if (u >= .44 && u < .68) { // El Alto / Cholet boulevard
      kind = near ? (r < .44 ? 'cholet' : r < .7 ? 'shop' : r < .88 ? 'brick' : 'plaster') : (r < .42 ? 'brick' : r < .68 ? 'cholet' : r < .88 ? 'plaster' : 'adobe');
    } else if (u >= .68) { // Valle de la Luna / Western descent
      kind = r < .55 ? 'adobe' : r < .82 ? 'plaster' : 'brick';
    } else if (u >= .22) { // Yungas climb
      kind = near ? (r < .4 ? 'shop' : r < .7 ? 'plaster' : 'brick') : (r < .45 ? 'brick' : r < .75 ? 'adobe' : 'plaster');
    } else { // El Valle / Mercado
      kind = near ? (r < .36 ? 'shop' : r < .6 ? 'plaster' : r < .84 ? 'brick' : 'cholet') : (r < .48 ? 'brick' : r < .76 ? 'plaster' : r < .9 ? 'adobe' : 'cholet');
    }
    if (td > 23 && td < 62 && (kind === 'brick' || kind === 'shop') && ti % 6 === 0) {
      const side = Math.sign((x - px[ti]) * nx[ti] + (z - pz[ti]) * nz[ti]);
      const yaw = Math.atan2(tx[ti], tz[ti]) + side * Math.PI / 2;
      lots.put(kind === 'shop' ? 'loja_esquina' : 'casa_terraco', x, z, yaw, 9, kind === 'shop' ? 6 : 10, 9);
      taken.add(key); nh++;
      continue;
    }
    const hs = H[kind]; if (hs.total >= CAP[kind]) continue;
    const hm = hs.meshes[0];
    if (hm.n >= hm.instanceMatrix.count) continue;
    taken.add(key);
    const w = 6.5 + rnd() * 4, dd = 6.5 + rnd() * 4;
    const h = kind === 'cholet' ? 16 + rnd() * 8 : kind === 'adobe' ? 4 + rnd() * 2.5 : kind === 'shop' ? 6.5 + rnd() * 5.5 : 6.5 + Math.pow(rnd(), 1.4) * 11;
    const yaw = Math.atan2(tx[ti], tz[ti]) + (kind !== 'shop' && rnd() < .18 ? (rnd() - .5) * .45 : 0);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, ty - 4, z), q, sc.set(w, h + 4, dd)); hm.setMatrixAt(hm.n, m4);
    const v = .9 + rnd() * .2;
    if (kind === 'brick' && circ.variant) {
      const clay = .5 + .5 * Math.sin(x * .045 + z * .024);
      col.setRGB(v, v * (.56 + .49 * clay), v * (.47 + .48 * clay));
    } else if (kind === 'brick') col.setRGB(v, v * .96, v * .93);
    else if (kind === 'cholet') col.setRGB(.92 + rnd() * .08, .92 + rnd() * .08, .92 + rnd() * .08);
    else if (kind === 'adobe') col.setRGB(v, v * .95, v * .88);
    else { const c = pick(PASTEL); col.setRGB(c[0] * v, c[1] * v, c[2] * v); }
    hm.setColorAt(hm.n, col); hm.n++; hs.total++; nh++;
    const top = ty + h;
    if (kind === 'cholet') {
      // Neo-Andean rooftop chalet & pitched gable cap
      if (nc < 160) {
        const chH = 3.2 + rnd() * 1.4;
        q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, top, z), q, sc.set(w * .74, chH, dd * .74)); chalet.setMatrixAt(nc, m4);
        col.set(pick(VIVID)); chalet.setColorAt(nc, col); nc++;
        if (ng < 480) {
          m4.compose(ps.set(x, top + chH + 1.1, z), q, sc.set(w * .52, 1.5, dd * .82)); gable.setMatrixAt(ng, m4);
          col.set(pick(VIVID)); gable.setColorAt(ng, col); ng++;
        }
      }
    } else if (kind === 'adobe' || kind === 'plaster') {
      // Pitched gable roofs only on adobe & plaster (no floating tanks/rebar/laundry)
      if (ng < 480) {
        const rh = 1.6 + rnd() * 1.3;
        q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, top + rh * .32, z), q, sc.set(w * .636 * 1.1, rh / 1.5, dd * 1.1)); gable.setMatrixAt(ng, m4);
        const c = pick(roofCols), vv = .85 + rnd() * .3; col.setRGB(c[0] * vv, c[1] * vv, c[2] * vv); gable.setColorAt(ng, col); ng++;
      }
    } else if (nf < NR) {
      // Flat concrete slab for brick & shop, with grounded rooftop details
      q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, top + .2, z), q, sc.set(w + .4, 1, dd + .4)); flat.setMatrixAt(nf, m4);
      const c = .46 + rnd() * .14; col.setRGB(c, c * .98, c * .94); flat.setColorAt(nf, col); nf++;
      if (kind === 'brick' && rnd() < .55 && nr + 4 <= NR * 2) for (let k = 0; k < 4; k++) {
        const ox = (k & 1 ? .5 : -.5) * (w - .9), oz = (k & 2 ? .5 : -.5) * (dd - .9);
        q.identity(); m4.compose(ps.set(x + ox * cy + oz * sy, top + .4, z - ox * sy + oz * cy), q, sc.set(1, 1.2 + rnd() * 1.3, 1)); rebar.setMatrixAt(nr++, m4);
      }
      if (rnd() < .42 && nt < 600) { m4.compose(ps.set(x + (rnd() - .5) * (w - 3), top + 1.2, z + (rnd() - .5) * (dd - 3)), q.identity(), sc.set(1, 1, 1)); tanks.setMatrixAt(nt, m4); col.set(pick(tankCols)); tanks.setColorAt(nt, col); nt++; }
      if (rnd() < .25 && nd < 300) { q.setFromAxisAngle(up, rnd() * 6.28); m4.compose(ps.set(x + (rnd() - .5) * (w - 2), top + .75, z + (rnd() - .5) * (dd - 2)), q, sc.set(1, 1, 1)); dishes.setMatrixAt(nd++, m4); }
      if (kind === 'brick' && rnd() < .22 && nl + 4 <= 600 && nlp + 2 <= 320) {
        const span = Math.min(w, dd) * .58;
        for (const s of [-1, 1]) {
          q.identity(); m4.compose(ps.set(x + s * (span * .5) * cy, top + .4, z - s * (span * .5) * sy), q, sc.set(1, 1, 1)); lPost.setMatrixAt(nlp++, m4);
        }
        for (let k = 0; k < 4; k++) {
          const o = (k - 1.5) * (span * .22); q.setFromAxisAngle(up, yaw);
          m4.compose(ps.set(x + o * cy, top + 1.65, z - o * sy), q, sc.set(1, .85 + rnd() * .45, 1)); laundry.setMatrixAt(nl, m4); col.set(pick(VIVID)); laundry.setColorAt(nl, col); nl++;
        }
      }
    }
    if (kind === 'shop') {
      const side = Math.sign((px[ti] - x) * nx[ti] + (pz[ti] - z) * nz[ti]) || 1, nxl = Math.cos(yaw), nzl = -Math.sin(yaw);
      if (naw < 220) {
        q.setFromAxisAngle(up, yaw + side * Math.PI / 2);
        m4.compose(ps.set(x + nxl * side * (w / 2 + .55), ty + 3.2, z + nzl * side * (w / 2 + .55)), q, sc.set(dd * .85, 1, 1));
        awning.setMatrixAt(naw, m4); col.set(pick(VIVID)); awning.setColorAt(naw, col); naw++;
      }
      const s = signs[Math.floor(rnd() * signs.length)];
      if (s.n < 40) {
        q.setFromAxisAngle(up, yaw + side * Math.PI / 2);
        m4.compose(ps.set(x + nxl * side * (w / 2 + .1), ty + 4.1 + rnd() * .5, z + nzl * side * (w / 2 + .1)), q, sc.set(dd * .78, 1.25, 1)); s.mesh.setMatrixAt(s.n++, m4);
      }
    }
  }
  KINDS.forEach(k => { H[k].meshes.forEach(m => { m.count = m.n; }); });
  signs.forEach(s => { s.mesh.count = s.n; });
  flat.count = nf; gable.count = ng; chalet.count = nc; awning.count = naw; rebar.count = nr; tanks.count = nt; dishes.count = nd; laundry.count = nl; lPost.count = nlp;
  [flat, gable, chalet, awning, rebar, tanks, dishes, laundry, lPost].forEach(m => { m.frustumCulled = false; world.add(m); });

  // Sector 1 & 3: festive banderines with catenary cables; Sector 1: street market stalls (tables + crates + parasols)
  {
    const fair = circ.sceneIndex === 1;
    const pm = new THREE.MeshStandardMaterial({ color: 0x58483a, roughness: .9 }), bo = fair ? 15.6 : HALF + 4.5;
    const flagG = new THREE.ConeGeometry(.32, .72, 3).rotateX(Math.PI).translate(0, -.36, 0), NFL = 260;
    const flags = new THREE.InstancedMesh(flagG, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), NFL);
    const poleG = new THREE.CylinderGeometry(.12, .16, 12, 6).translate(0, 6, 0), poleI = new THREE.InstancedMesh(poleG, pm, 60);
    const wirePts = [];
    let nfl = 0, np = 0;
    for (let i = fair ? 9 : 24; i < M - 20; i += fair ? 14 : 28) {
      const u = i / M;
      if (!((u < .20) || (u >= .46 && u < .66))) continue; // only in urban El Valle & El Alto
      const bx = px[i], bz = pz[i], ny = elev[i];
      for (const sd of [-1, 1]) { if (np < 60) { q.identity(); m4.compose(ps.set(bx + nx[i] * sd * bo, ny - 1, bz + nz[i] * sd * bo), q, sc.set(1, 1, 1)); poleI.setMatrixAt(np++, m4); } }
      const N = 13, ay = Math.atan2(tx[i], tz[i]);
      let prev = null;
      for (let k = 0; k <= N; k++) {
        const t = k / N, off = lerp(-bo, bo, t), sag = 3.2 * (1 - Math.pow(2 * t - 1, 2)), fy = ny + 10.8 - sag;
        const wx = bx + nx[i] * off, wz = bz + nz[i] * off;
        if (prev) wirePts.push(prev[0], prev[1], prev[2], wx, fy, wz);
        prev = [wx, fy, wz];
        if (k > 0 && k < N && nfl < NFL) {
          q.setFromAxisAngle(up, ay); m4.compose(ps.set(wx, fy, wz), q, sc.set(fair ? 1.8 : 1, fair ? 1.65 : 1, 1)); flags.setMatrixAt(nfl, m4); col.set(fair ? VIVID[(k + i) % VIVID.length] : pick(VIVID)); flags.setColorAt(nfl, col); nfl++;
        }
      }
    }
    poleI.count = np; flags.count = nfl; flags.frustumCulled = poleI.frustumCulled = false; world.add(flags, poleI);
    if (wirePts.length) {
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
      const wl = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x222026 })); wl.frustumCulled = false; world.add(wl);
    }

    const NP = fair ? 150 : 90;
    const shade = fair ? new THREE.ConeGeometry(1.98, .92, 4).rotateY(Math.PI / 4) : new THREE.ConeGeometry(1.55, .7, 10);
    const weave = fair ? canvasTex(128, 128, g => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 32) {
        g.fillStyle = '#532b47'; g.fillRect(0, y, 128, 4);
        for (let x = 0; x < 128; x += 16) {
          g.save(); g.translate(x + 8, y + 17); g.rotate(Math.PI / 4);
          g.fillRect(-5, -5, 10, 10); g.restore();
        }
      }
    }) : null;
    const canopy = new THREE.InstancedMesh(shade.translate(0, 2.45, 0),
      new THREE.MeshStandardMaterial({ map: weave, roughness: .8, side: THREE.DoubleSide }), NP);
    const stick = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .05, 2.5, 5).translate(0, 1.25, 0), pm, NP);
    const stall = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, .85, 2.2).translate(0, .42, 0), new THREE.MeshStandardMaterial({ color: 0x7b5434, roughness: .95 }), NP);
    let npa = 0;
    for (let k = 0; k < (fair ? 48 : 28) && npa + 3 <= NP; k++) {
      // Paired rows of booths at the valley market and on the El Alto boulevard.
      const i = fair ? (k < 24 ? 14 : 300) + Math.floor(k % 24 / 2) * 9 : Math.floor((.02 + rnd() * .17) * M);
      const side = fair ? (k % 2 ? 1 : -1) : (rnd() < .5 ? -1 : 1), off = OFFROAD_MAX + 2 + rnd() * .5;
      const ay = Math.atan2(tx[i], tz[i]);
      for (let j = 0; j < 3; j++) {
        const s = i + (j - 1) * 3.1 / segLen, f = frameAt(s);
        const x = f.x + f.nx * side * off, z = f.z + f.nz * side * off;
        q.setFromAxisAngle(up, ay); m4.compose(ps.set(x, heightAt(s) + .04, z), q, sc.set(1, 1, 1));
        stick.setMatrixAt(npa, m4); canopy.setMatrixAt(npa, m4); stall.setMatrixAt(npa, m4);
        col.set(pick(VIVID)); canopy.setColorAt(npa, col); npa++;
      }
    }
    canopy.count = stick.count = stall.count = npa; canopy.frustumCulled = stick.frustumCulled = stall.frustumCulled = false; world.add(canopy, stick, stall);
  }

  // Sector 1: 1 Main Colonial Cathedral on a validated gentle plateau with deep stone plinth; Sector 2/4: 2 small Andean chapels
  {
    const cream = new THREE.MeshStandardMaterial({ color: 0xf1e8d2, roughness: .9 }), tile = new THREE.MeshStandardMaterial({ color: 0xb4452a, roughness: .7 }), gold = new THREE.MeshStandardMaterial({ color: 0xe8b83a, roughness: .35, metalness: .7 }), stoneM = new THREE.MeshStandardMaterial({ color: 0x73695e, roughness: .95 });
    let best = null, bestSlope = 1e9;
    for (let tries = 0; tries < 800; tries++) {
      const i = Math.floor((.04 + rnd() * .15) * M), side = rnd() < .5 ? -1 : 1, off = 32 + rnd() * 34;
      const x = px[i] + nx[i] * side * off, z = pz[i] + nz[i] * side * off, t = terrainH(x, z);
      if (t.d < 30) continue;
      const sl = Math.max(Math.abs(terrainH(x + 8, z).y - t.y), Math.abs(terrainH(x - 8, z).y - t.y), Math.abs(terrainH(x, z + 8).y - t.y), Math.abs(terrainH(x, z - 8).y - t.y));
      if (sl < bestSlope) { bestSlope = sl; best = { x, z, y: t.y, i }; }
    }
    if (best) {
      const { x, z, y: ty, i: ti } = best, yaw = Math.atan2(tx[ti], tz[ti]), g = new THREE.Group(), side = Math.sign((px[ti] - x) * nx[ti] + (pz[ti] - z) * nz[ti]) || 1;
      const part = (geo, mat, X, Y, Z) => { const m = new THREE.Mesh(geo, mat); m.position.set(X, Y, Z); g.add(m); return m; };
      part(new THREE.BoxGeometry(25, 14, 16), stoneM, 0, -6.5, 0); // deep stone plinth so corners never float
      part(new THREE.BoxGeometry(22, 18, 13), cream, 0, 9, 0);
      part(new THREE.CylinderGeometry(0, 8.6, 5, 4).rotateY(Math.PI / 4), tile, 0, 20.5, 0).scale.set(1.35, 1, .78);
      for (const s of [-1, 1]) {
        part(new THREE.BoxGeometry(5, 29, 5), cream, side * 8.4, 13.5, s * 4.4);
        part(new THREE.CylinderGeometry(0, 3.8, 6, 4).rotateY(Math.PI / 4), tile, side * 8.4, 31, s * 4.4);
        part(new THREE.SphereGeometry(.5, 8, 6), gold, side * 8.4, 34.6, s * 4.4);
      }
      part(new THREE.CylinderGeometry(3.4, 3.8, 5, 12), cream, 0, 22, 0);
      part(new THREE.SphereGeometry(3.5, 14, 8, 0, 6.29, 0, 1.57), tile, 0, 24.5, 0);
      part(new THREE.BoxGeometry(.4, 2.6, .4), gold, 0, 29.2, 0);
      part(new THREE.BoxGeometry(1.8, .4, .4), gold, 0, 29.6, 0);
      g.position.set(x, ty, z); g.rotation.y = yaw; world.add(g);
    }
    // Two smaller single-tower Andean hillside chapels in Sector 2 & Sector 4
    for (const uRange of [[.26, .40], [.76, .92]]) {
      let cxp = null;
      for (let tries = 0; tries < 80; tries++) {
        const i = Math.floor(lerp(uRange[0], uRange[1], rnd()) * M), side = rnd() < .5 ? -1 : 1, off = 26 + rnd() * 22;
        const x = px[i] + nx[i] * side * off, z = pz[i] + nz[i] * side * off, t = terrainH(x, z);
        if (t.d >= 22) { cxp = { x, z, ty: t.y, i }; break; }
      }
      if (!cxp) continue;
      const { x, z, ty, i } = cxp;
      const g = new THREE.Group(), part = (geo, mat, X, Y, Z) => { const m = new THREE.Mesh(geo, mat); m.position.set(X, Y, Z); g.add(m); return m; };
      part(new THREE.BoxGeometry(11, 10, 8), stoneM, 0, -4.5, 0);
      part(new THREE.BoxGeometry(9, 7, 6), cream, 0, 3.5, 0);
      part(new THREE.CylinderGeometry(0, 4.2, 2.5, 4).rotateY(Math.PI / 4), tile, 0, 8.2, 0).scale.set(1.2, 1, .85);
      part(new THREE.BoxGeometry(2.6, 12, 2.6), cream, 3.2, 6, 0);
      part(new THREE.CylinderGeometry(0, 2, 2.6, 4).rotateY(Math.PI / 4), tile, 3.2, 13.3, 0);
      part(new THREE.BoxGeometry(.25, 1.4, .25), gold, 3.2, 15.1, 0);
      part(new THREE.BoxGeometry(.9, .25, .25), gold, 3.2, 15.4, 0);
      g.position.set(x, ty, z); g.rotation.y = Math.atan2(tx[i], tz[i]); world.add(g);
    }
  }

  // Sector 2 (Yungas) & Sector 4 (Valle de la Luna): agricultural terraces, retaining walls, canyon waterfall, hoodoos, trees & apachetas
  {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6c6256, roughness: .95 });
    const terraceMat = new THREE.MeshStandardMaterial({ color: 0x5c6838, roughness: 1 });
    const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, 3.5, 1), stoneMat, 260);
    const terrace = new THREE.InstancedMesh(new THREE.BoxGeometry(4.5, 2.4, 16), terraceMat, 140);
    let nw = 0, nter = 0;
    for (let i = Math.floor(.20 * M); i < Math.floor(.45 * M); i += 3) {
      if (curv[i] > 1 / 120 && nw < 260) {
        const inside = Math.sign(tx[i] * (nx[(i + 2) % M] - nx[i]) + tz[i] * (nz[(i + 2) % M] - nz[i])) || 1;
        const off = HALF + 3.2, x = px[i] + nx[i] * -inside * off, z = pz[i] + nz[i] * -inside * off;
        if (terrainH(x, z).d >= HALF + 2.5) {
          q.setFromAxisAngle(up, Math.atan2(tx[i], tz[i])); m4.compose(ps.set(x, elev[i] + .5, z), q, sc.set(1, 1, segLen * 3.1)); wall.setMatrixAt(nw++, m4);
        }
      }
      if (i % 15 === 0 && nter < 140) {
        const sd = rnd() < .5 ? -1 : 1, ay = Math.atan2(tx[i], tz[i]);
        for (let step = 0; step < 3 && nter < 140; step++) {
          const off = 22 + step * 9, x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off, t = terrainH(x, z);
          if (t.d < 18) continue;
          q.setFromAxisAngle(up, ay); m4.compose(ps.set(x, t.y - .4, z), q, sc.set(1, 1, 1)); terrace.setMatrixAt(nter++, m4);
        }
      }
    }
    wall.count = nw; terrace.count = nter; wall.frustumCulled = terrace.frustumCulled = false; world.add(wall, terrace);

    // Yungas mountain waterfall on outer hillside around u = 0.34
    const wi = Math.floor(.34 * M), wx = px[wi] - nx[wi] * 36, wz = pz[wi] - nz[wi] * 36, wy = terrainH(wx, wz).y;
    const wfTex = canvasTex(64, 128, (g, w, h) => {
      g.fillStyle = '#8ad8f0'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(255,255,255,${.2 + rnd() * .5})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 12 + rnd() * 26); }
    }, true);
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(7, 36), new THREE.MeshBasicMaterial({ map: wfTex, transparent: true, opacity: .85, side: THREE.DoubleSide }));
    wf.position.set(wx, wy + 12, wz); wf.lookAt(px[wi], wy + 12, pz[wi]); world.add(wf);
    worldAnim.push(dt => { wfTex.offset.y = (wfTex.offset.y + dt * 1.4) % 1; });

    // Valle de la Luna eroded hoodoo spires & Andean eucalyptus/queñua trees
    const hoodoo = new THREE.InstancedMesh(lunarSpire(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true }), 220);
    const hoodooCols = ['#b96e46', '#c9885b', '#9e5335', '#d5a176'];
    let nho = 0;
    for (let k = 0; k < 260 && nho < 220; k++) {
      const i = Math.floor((.68 + rnd() * .29) * M), sd = rnd() < .5 ? -1 : 1, off = 18 + rnd() * 95;
      const x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off, t = terrainH(x, z);
      if (t.d < 16) continue;
      const rad = Math.min(2.4 + rnd() * 3.2, (t.d - OFFROAD_MAX) / 1.5), hh = 6 + rnd() * 18;
      q.setFromAxisAngle(up, rnd() * 6.28); m4.compose(ps.set(x, ground(x, z) - 2, z), q, sc.set(rad, hh, rad * (.75 + rnd() * .5)));
      hoodoo.setMatrixAt(nho, m4); col.set(pick(hoodooCols)); hoodoo.setColorAt(nho, col); nho++;
    }
    hoodoo.count = nho; hoodoo.frustumCulled = false; world.add(hoodoo);

    const trk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .28, 3.6, 5).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 1 }), 260);
    const crn = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.7, 0).translate(0, 4.2, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, flatShading: true }), 260);
    let ntr = 0;
    for (let k = 0; k < 320 && ntr < 260; k++) {
      const i = Math.floor(rnd() * M), u = i / M;
      if (u >= .45 && u < .66) continue; // sparse trees on El Alto rim
      const sd = rnd() < .5 ? -1 : 1, off = 16 + rnd() * 60, x = px[i] + nx[i] * sd * off, z = pz[i] + nz[i] * sd * off, t = terrainH(x, z);
      if (t.d < 15) continue;
      const s = .7 + rnd() * .8;
      q.setFromAxisAngle(up, rnd() * 6.28); m4.compose(ps.set(x, ground(x, z) - .4, z), q, sc.set(s, s, s));
      trk.setMatrixAt(ntr, m4); crn.setMatrixAt(ntr, m4);
      col.setRGB(.24 + rnd() * .1, .36 + rnd() * .12, .18 + rnd() * .06); crn.setColorAt(ntr, col); ntr++;
    }
    trk.count = crn.count = ntr; trk.frustumCulled = crn.frustumCulled = false; world.add(trk, crn);
  }

  // Cable-car lines (Mi Teleférico) with covered terminal stations & bidirectional cabins (no teleporting)
  const upV = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), mid = new THREE.Vector3();
  const lines = [[0xe23b3b, .12], [0xf2c230, .45], [0x2fb36a, .78]];
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: .6, metalness: .4 });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x20232b });
  const concMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: .9 });
  lines.forEach(([hex, at]) => {
    const i0 = Math.floor(at * M), rl = Math.hypot(px[i0], pz[i0]) || 1, dx = px[i0] / rl, dz = pz[i0] / rl;
    const pts = [];
    for (let k = 0; k < 11; k++) {
      const d = 45 + k * 125, x = px[i0] + dx * d, z = pz[i0] + dz * d, t = terrainH(x, z);
      pts.push(new THREE.Vector3(x, Math.max(t.y + 34, t.hr + 48), z));
      const h = pts[k].y - t.y + 3, tw = new THREE.Mesh(new THREE.CylinderGeometry(.35, .7, h, 6), towerMat); tw.position.set(x, t.y - 3 + h / 2, z); world.add(tw);
      const cr = new THREE.Mesh(new THREE.BoxGeometry(5, .4, .4), towerMat); cr.position.set(x, pts[k].y, z); cr.rotation.y = Math.atan2(dx, dz) + Math.PI / 2; world.add(cr);
    }
    const cm = new THREE.MeshStandardMaterial({ color: hex, roughness: .5 });
    // Terminal stations at start and end towers
    [pts[0], pts[pts.length - 1]].forEach(pt => {
      const sg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(11, 5, 13), concMat); base.position.y = -2.5;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(12.5, 1.4, 14.5), cm); roof.position.y = .8;
      sg.add(base, roof); sg.position.copy(pt); sg.rotation.y = Math.atan2(dx, dz); world.add(sg);
    });
    const lens = [], rX = -dz * 1.4, rZ = dx * 1.4;
    for (let k = 0; k < pts.length - 1; k++) {
      dir.subVectors(pts[k + 1], pts[k]); const len = dir.length(); lens.push(len); mid.addVectors(pts[k], pts[k + 1]).multiplyScalar(.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(upV, dir.normalize());
      for (const sd of [-1, 1]) {
        const cab = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1, 4), cableMat);
        cab.position.set(mid.x + rX * sd, mid.y, mid.z + rZ * sd); cab.scale.set(1, len, 1); cab.quaternion.copy(quat); world.add(cab);
      }
    }
    const total = lens.reduce((a, b) => a + b, 0), cabins = [];
    for (let k = 0; k < 8; k++) {
      const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.7, 1.7), cm); b.position.y = -2.3;
      const st = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.2, .12), cableMat); st.position.y = -.7; g.add(b, st); world.add(g);
      cabins.push({ g, u: k / 8 * total * 2 });
    }
    worldAnim.push(dt => {
      cabins.forEach(c => {
        c.u = (c.u + 7 * dt) % (total * 2);
        const fwd = c.u < total, sd = fwd ? 1 : -1;
        let u = fwd ? c.u : (total * 2 - c.u), k = 0;
        while (k < lens.length - 1 && u > lens[k]) { u -= lens[k]; k++; }
        const f = u / lens[k];
        c.g.position.set(lerp(pts[k].x, pts[k + 1].x, f) + rX * sd, lerp(pts[k].y, pts[k + 1].y, f), lerp(pts[k].z, pts[k + 1].z, f) + rZ * sd);
      });
    });
  });

  // Snowy Cordillera Real peaks on the horizon, painted with aerial haze
  const az0 = Math.atan2(cz + 1, cx + 1) + 2.2;
  [[0, 1, 2500, 760, 720], [-.32, .7, 2650, 560, 560], [.3, .62, 2700, 520, 520]].forEach(([da, , dist, hgt, rad]) => {
    const g = new THREE.ConeGeometry(rad, hgt, 11, 5); g.translate(0, hgt / 2, 0);
    const pp = g.attributes.position, cc = new Float32Array(pp.count * 3);
    for (let k = 0; k < pp.count; k++) {
      const yy = pp.getY(k) / hgt, nz = fbm(pp.getX(k) * .004 + 9, pp.getZ(k) * .004);
      if (yy < .97) { pp.setX(k, pp.getX(k) + (nz - .5) * 160); pp.setZ(k, pp.getZ(k) + (nz - .5) * 160); pp.setY(k, pp.getY(k) + (nz - .5) * 70 * (1 - yy)); }
      const snow = sstep(.45, .62, yy + (nz - .5) * .25);
      const haze = .35;
      cc[k * 3] = lerp(lerp(.40, .95, snow), .66, haze); cc[k * 3 + 1] = lerp(lerp(.38, .96, snow), .8, haze); cc[k * 3 + 2] = lerp(lerp(.44, 1, snow), .92, haze);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, fog: false }));
    m.position.set(cx + Math.cos(az0 + da) * dist, 150, cz + Math.sin(az0 + da) * dist); m.frustumCulled = false; world.add(m);
  });
}
function buildDesertProps(cx, cz, x0, x1, z0, z1, m4, q, up, sc, ps) {
  const col = new THREE.Color(), loc = new THREE.Matrix4(), base = new THREE.Matrix4();
  // saguaro cacti: trunk + two arms
  const NC = circ.sceneIndex === 1 ? 285 : 170;
  const cm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95 });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.42, .5, 5.6, 8).translate(0, 2.8, 0), cm, NC);
  const armH = new THREE.InstancedMesh(new THREE.CylinderGeometry(.26, .26, 1.3, 6).rotateZ(Math.PI / 2), cm, NC * 2);
  const armV = new THREE.InstancedMesh(new THREE.CylinderGeometry(.26, .26, 1.9, 6).translate(0, .95, 0), cm, NC * 2);
  let nc = 0;
  for (let tries = 0; tries < 5000 && nc < NC; tries++) {
    const x = cx + (srnd() - .5) * (x1 - x0 + 800), z = cz + (srnd() - .5) * (z1 - z0 + 800), t = terrainH(x, z);
    if (t.d < 14 || t.d > 300 || t.y - t.hr > 20) continue;
    const s = .8 + srnd() * .9;
    q.setFromAxisAngle(up, srnd() * 6.28); base.compose(ps.set(x, t.y - .2, z), q, sc.set(s, s, s));
    trunk.setMatrixAt(nc, base);
    const g = .13 + srnd() * .06; col.setRGB(g * .8, g * 1.9, g * .8); trunk.setColorAt(nc, col); armH.setColorAt(nc * 2, col); armH.setColorAt(nc * 2 + 1, col); armV.setColorAt(nc * 2, col); armV.setColorAt(nc * 2 + 1, col);
    for (let a = 0; a < 2; a++) {
      const sd = a ? 1 : -1, hy = 2.0 + srnd() * 1.4;
      loc.makeTranslation(sd * .85, hy, 0); m4.multiplyMatrices(base, loc); armH.setMatrixAt(nc * 2 + a, m4);
      loc.makeTranslation(sd * 1.5, hy, 0); m4.multiplyMatrices(base, loc); armV.setMatrixAt(nc * 2 + a, m4);
    }
    nc++;
  }
  trunk.count = nc; armH.count = armV.count = nc * 2;
  trunk.frustumCulled = armH.frustumCulled = armV.frustumCulled = false;
  world.add(trunk, armH, armV);
  // dry bushes and red rocks
  const NB = 320, bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.8, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), NB);
  let nb = 0;
  for (let tries = 0; tries < 6000 && nb < NB; tries++) {
    const x = cx + (srnd() - .5) * (x1 - x0 + 800), z = cz + (srnd() - .5) * (z1 - z0 + 800), t = terrainH(x, z);
    if (t.d < 12 || t.d > 260 || t.y - t.hr > 20) continue;
    const s = .5 + srnd() * 1.1; q.setFromAxisAngle(up, srnd() * 6.28);
    m4.compose(ps.set(x, t.y + s * .2, z), q, sc.set(s * 1.4, s * .55, s * 1.2)); bushes.setMatrixAt(nb, m4);
    col.setRGB(.34 + srnd() * .1, .28 + srnd() * .08, .13); bushes.setColorAt(nb, col); nb++;
  }
  bushes.count = nb; bushes.frustumCulled = false; world.add(bushes);
  const NR = 150, rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.4, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), NR);
  for (let k = 0; k < NR; k++) {
    const i = Math.floor(srnd() * M), side = srnd() < .5 ? -1 : 1, off = HALF + 3 + srnd() * 40;
    const x = px[i] + nx[i] * side * off, z = pz[i] + nz[i] * side * off, t = terrainH(x, z), s = .5 + srnd() * 2;
    q.setFromAxisAngle(up, srnd() * 6.28); m4.compose(ps.set(x, t.y + s * .3, z), q, sc.set(s * (1 + srnd() * .6), s * .8, s));
    rocks.setMatrixAt(k, m4); const g = .3 + srnd() * .12; col.setRGB(g * 1.7, g * .85, g * .6); rocks.setColorAt(k, col);
  }
  rocks.frustumCulled = false; world.add(rocks);
  if (circ.variant) {
    // Layered sandstone stacks above the canyon. Leave the town and rail line clear.
    const kit = makeKit(), cap = circ.sceneIndex === 2;
    const strata = new THREE.CylinderGeometry(.83, 1, 1, 10, 4);
    const pos = strata.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
      const radius = 1 + .15 * Math.sin(5 * x - 2 * z) + .08 * Math.cos(7 * z + 3 * x);
      pos.setXYZ(j, x * radius + y * .12, y + .04 * x - .05 * z, z * radius);
    }
    strata.computeVertexNormals();
    const bands = canvasTex(256, 256, (g, w, h) => {
      for (let y = 0; y < h; y++) {
        const v = 202 + Math.round(18 * Math.sin(y * .18) + 12 * Math.cos(y * .45) + 9 * Math.sin(y * 2.31));
        g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, w, 1);
      }
    }, true);
    const layers = kit.inst(strata, new THREE.MeshStandardMaterial({ map: bands, roughness: 1, flatShading: true }), 180);
    for (let j = 0; j < 42; j++) {
      const i = Math.floor((j < 21 ? .24 : .68) * M) + (j % 21) * 4;
      const [x, z] = kit.at(i, j % 2 ? -1 : 1, 53 + (j * 23) % 67);
      const t = terrainH(x, z);
      if (t.d < 47) continue;
      let y = t.y - 12;
      const size = 7 + (j * 11) % 13;
      const variation = .65 + .35 * Math.cos(j * 1.98);
      for (let k = 0; k < 4; k++) {
        const r = size * (cap && k === 3 ? .94 : 1 - .14 * k);
        const h = k === 3 ? 3 + variation : size * variation + 7;
        kit.put(layers, x, y + h / 2, z, j + k * .14, r * 1.24, h, r * .85,
          k % 2 ? [.59, .24, .12] : [.39, .125, .058]);
        y += h - 2.2;
      }
    }
    kit.finish();
  }
  // telephone poles along the road
  const poles = [];
  for (let i = 4; i < M; i += 8) poles.push(i);
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .22, 11, 6).translate(0, 5.5, 0), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 }), poles.length);
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, .16, .16), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }), poles.length);
  poles.forEach((i, k) => {
    const ang = Math.atan2(tx[i], tz[i]); q.setFromAxisAngle(up, ang);
    const bx = px[i] - nx[i] * (HALF + 6), bz = pz[i] - nz[i] * (HALF + 6);
    m4.compose(ps.set(bx, elev[i] - 2.2, bz), q, sc.set(1, 1, 1)); pole.setMatrixAt(k, m4);
    m4.compose(ps.set(bx, elev[i] + 7.6, bz), q, sc.set(1, 1, 1)); arm.setMatrixAt(k, m4);
  });
  pole.frustumCulled = arm.frustumCulled = false; world.add(pole, arm);
}

/* ======================= shared scenery toolkit: instancing, chevrons, flocks, trains ======================= */
function makeKit() {
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const insts = [];
  const kit = {
    col, m4, q, up, sc, ps, insts, rr: () => srnd(),
    inst(g, mat, n) { const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.n = 0; insts.push(m); world.add(m); return m; },
    put(m, x, y, z, yaw, sx, sy, sz, c) {
      if (m.n >= m.instanceMatrix.count) return;
      q.setFromAxisAngle(up, yaw); m4.compose(ps.set(x, y, z), q, sc.set(sx, sy, sz)); m.setMatrixAt(m.n, m4);
      if (c) { col.setRGB(c[0], c[1], c[2]); m.setColorAt(m.n, col); } m.n++;
    },
    at(i, sd, off) { return [px[i] + nx[i] * sd * off, pz[i] + nz[i] * sd * off]; },
    finish() { insts.forEach(m => { m.count = m.n; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.instanceMatrix.needsUpdate = true; }); }
  };
  return kit;
}
// yellow/black chevron boards on the outside of every tight bend: the NFS way of saying "brake here"
function buildChevrons(kit) {
  const tex = flip => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#101014'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6c415'; g.fillRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#101014'; g.lineWidth = 14; g.strokeStyle = '#101014'; g.lineJoin = 'miter';
    for (const dx of [-24, 10]) { g.beginPath(); if (flip) { g.moveTo(w / 2 + dx + 18, 24); g.lineTo(w / 2 + dx - 14, h / 2); g.lineTo(w / 2 + dx + 18, h - 24); } else { g.moveTo(w / 2 + dx - 18, 24); g.lineTo(w / 2 + dx + 14, h / 2); g.lineTo(w / 2 + dx - 18, h - 24); } g.stroke(); }
  });
  const boardG = new THREE.PlaneGeometry(2.4, 2.4);
  const bR = kit.inst(boardG, new THREE.MeshBasicMaterial({ map: tex(false), side: THREE.DoubleSide }), 160);
  const bL = kit.inst(boardG.clone(), new THREE.MeshBasicMaterial({ map: tex(true), side: THREE.DoubleSide }), 160);
  const poleG = new THREE.CylinderGeometry(.07, .07, 3, 5); poleG.translate(0, 1.5, 0);
  const poles = kit.inst(poleG, new THREE.MeshStandardMaterial({ color: 0x777b82, roughness: .6, metalness: .5 }), 320);
  let last = -99;
  for (let i = 0; i < M; i += 3) {
    if (curv[i] < 1 / 85 || i - last < 3) continue;
    const j = (i + 1) % M, cr = tx[i] * tz[j] - tz[i] * tx[j];
    const inside = (tx[j] - tx[i]) * nx[i] + (tz[j] - tz[i]) * nz[i] > 0 ? 1 : -1;   // +1: the bend turns toward +n
    const outer = -inside, [x, z] = kit.at(i, outer, HALF + 3.1), yaw = Math.atan2(-tx[i], -tz[i]) + outer * .25, y = elev[i] + 1.9;
    kit.put(poles, x, y - 1.9, z, 0, 1, 1, 1);
    // left turn (+n) -> chevrons point to the viewer's left
    kit.put(inside > 0 ? bL : bR, x, y + 1.3, z, yaw, 1, 1, 1);
    last = i;
  }
}
// small flocks circling a point: wings flap by scaling the V on its span
function buildBirds(kind) {
  const col = kind === 'gull' ? [.96, .97, 1] : kind === 'pigeon' ? [.55, .56, .6] : [.1, .09, .1];
  const big = kind === 'condor' || kind === 'vulture' || kind === 'eagle';
  const g = new THREE.BufferGeometry(), V = [-1.1, 0, .5, 0, 0, -.3, 1.1, 0, .5, 0, .08, .9, -1.1, 0, .5, 1.1, 0, .5];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1.1, .25, .5, 0, 0, -.35, 0, 0, .55, 1.1, .25, .5, 0, 0, -.35, 0, 0, .55]), 3)); g.computeVertexNormals();
  const N = big ? 9 : 18, flocks = kind === 'pigeon' ? 3 : 4;
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(col[0], col[1], col[2]), side: THREE.DoubleSide }), N * flocks);
  mesh.frustumCulled = false; world.add(mesh);
  const F = [];
  for (let f = 0; f < flocks; f++) {
    const i = Math.floor((.08 + f * .24 + srnd() * .1) * M), sd = srnd() < .5 ? -1 : 1, off = 30 + srnd() * 90;
    F.push({ cx: px[i] + nx[i] * sd * off, cz: pz[i] + nz[i] * sd * off, cy: elev[i] + (kind === 'pigeon' ? 26 : big ? 55 : 38) + srnd() * 25, R: (kind === 'pigeon' ? 28 : 70) + srnd() * 60, w: (big ? .12 : .35) * (srnd() < .5 ? -1 : 1), ph: srnd() * 6.28 });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const sz = big ? 3.2 : 1.1; let tm = 0;
  worldAnim.push(dt => {
    tm += dt;
    for (let f = 0; f < flocks; f++) for (let k = 0; k < N; k++) {
      const F0 = F[f], a = F0.ph + F0.w * tm + k * .09, r = F0.R * (1 + Math.sin(k * 1.7) * .12);
      p.set(F0.cx + Math.cos(a) * r, F0.cy + Math.sin(tm * .6 + k) * 3 + (k % 5) * 2.2, F0.cz + Math.sin(a) * r);
      q.setFromAxisAngle(up, Math.atan2(-Math.sin(a) * Math.sign(F0.w), Math.cos(a) * Math.sign(F0.w)) + Math.PI);
      const flap = .7 + .45 * Math.sin(tm * (big ? 2.2 : 9) + k * 2.3);
      m4.compose(p, q, sc.set(sz * flap, sz, sz)); mesh.setMatrixAt(f * N + k, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
}
// a train gliding along a stretch of track, `off` metres to the side and `h` above the road
function buildTrain(i0, i1, off, h, nCars, carLen, geo, mats, speed) {
  const cars = [];
  for (let k = 0; k < nCars; k++) { const m = new THREE.Mesh(geo, mats[k % mats.length]); m.frustumCulled = false; world.add(m); cars.push(m); }
  let head = i0 + 20;
  const span = i1 - i0, tail = nCars * carLen / segLen;
  worldAnim.push(dt => {
    head += speed * dt / segLen; if (head > i1 + tail) head = i0;
    cars.forEach((m, k) => {
      const s = head - k * carLen / segLen; if (s < i0 || s > i1) { m.visible = false; return; }
      m.visible = true; const f = frameAt(s);
      m.position.set(f.x + f.nx * off, heightAt(s) + h, f.z + f.nz * off); m.rotation.y = Math.atan2(f.tx, f.tz);
    });
  });
}
// parallel rails with sleepers on a ballast bed
function buildRails(kit, i0, i1, off, drop) {
  const bed = new THREE.MeshStandardMaterial({ color: 0x5a5148, roughness: 1, side: THREE.DoubleSide }), steel = new THREE.MeshStandardMaterial({ color: 0x9a9ea6, roughness: .4, metalness: .7, side: THREE.DoubleSide });
  world.add(ribbonRange(i0, i1, off - 2.6, drop + .05, off + 2.6, drop + .05, 10, bed));
  world.add(ribbonRange(i0, i1, off - .85, drop + .22, off - .65, drop + .22, 10, steel), ribbonRange(i0, i1, off + .65, drop + .22, off + .85, drop + .22, 10, steel));
  const sl = kit.inst(new THREE.BoxGeometry(2.6, .14, .38), new THREE.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 1 }), i1 - i0 + 2);
  for (let i = i0; i <= i1; i++) kit.put(sl, px[i] + nx[i] * off, elev[i] + drop + .14, pz[i] + nz[i] * off, Math.atan2(tx[i], tz[i]), 1, 1, 1);
}

/* ======================= Serra Alta: village, tunnel, gallery, rock arch, ski lift, turbines, meadows ======================= */
function buildAlpsExtras(lots) {
  const kit = makeKit(), { col, m4, q, up, sc, ps, inst, put, at, rr } = kit;
  const U = u => Math.floor(u * M);
  const gh = (x, z) => terrainH(x, z).y;
  // ---- village: 3D low-poly Kenney chalets & lodges, a church, haystacks ----
  {
    const wallTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e9dcc4'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4a2e'; g.fillRect(0, 70, w, 58); for (let r = 0; r < 58; r += 6) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 70 + r, w, 1.5); } for (const x of [16, 78]) { g.fillStyle = '#3a2a1c'; g.fillRect(x, 16, 34, 42); g.fillStyle = '#8fb0c8'; g.fillRect(x + 3, 19, 28, 36); g.fillStyle = '#3a2a1c'; g.fillRect(x + 15, 19, 3, 36); g.fillStyle = '#b4372e'; g.fillRect(x - 4, 58, 42, 5); } });
    const chMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: .9 });
    const bodyPools = ['sub0', 'sub1', 'sub2', 'sub3', 'com4'].map(k => inst(assetBldGeo(k), chMat, 30));
    // gabled roof: triangular prism
    const rg = new THREE.BufferGeometry(); {
      const A = [-.62, 0, .55], B = [.62, 0, .55], C = [.62, 0, -.55], D = [-.62, 0, -.55], R1 = [0, 1, .6], R2 = [0, 1, -.6], v = [];
      [[A, D, R2], [A, R2, R1], [B, R1, R2], [B, R2, C], [A, B, R1], [D, R2, C]].forEach(t => t.forEach(p => v.push(...p)));
      rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); rg.computeVertexNormals(); }
    const roofs = inst(rg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }), 60);
    const hay = inst(new THREE.CylinderGeometry(1.1, 1.1, 1.3, 10).rotateZ(Math.PI / 2).translate(0, .65, 0), new THREE.MeshStandardMaterial({ color: 0xd8b74f, roughness: 1 }), 40);
    const fence = inst(new THREE.BoxGeometry(5, .12, .12), new THREE.MeshStandardMaterial({ color: 0x6f5238, roughness: 1 }), 200);
    const spots = [];
    for (let i = U(.04); i < U(.15); i += 6) for (const sd of [-1, 1]) { if (rr() < .25) continue; spots.push([i, sd, HALF + 9 + rr() * 22]); }
    const roofC = [[.55, .16, .1], [.4, .22, .14], [.3, .3, .32], [.5, .2, .12]], snowRoofs = inst(rg, new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 1, side: THREE.DoubleSide }), 60);
    spots.forEach(([i, sd, off], lot) => {
      const [x, z] = at(i, sd, off), y = gh(x, z), w = 7 + rr() * 4, d = 6 + rr() * 3, h = 4.5 + rr() * 2, yaw = Math.atan2(tx[i], tz[i]) + (rr() - .5) * .6;
      if (Math.hypot(x - px[i], z - pz[i]) < HALF + 6) return;
      if (lot % 3 === 0 && off > 21) {
        lots.put('casa_madeira_sul', x, z, yaw + sd * Math.PI / 2, w, 7.5, d);
        return;
      }
      const bm = bodyPools[Math.floor(rr() * bodyPools.length)];
      put(bm, x, y - 2.2, z, yaw, w, h + 2.2, d); const c = roofC[Math.floor(rr() * roofC.length)];
      const rh = 3 + rr() * 1.2; put(roofs, x, y + h, z, yaw, w + 1.6, rh, d + 1.6, c); put(snowRoofs, x, y + h + .22, z, yaw, (w + 1.6) * .9, rh * 1.02, (d + 1.6) * 1.0);
      if (rr() < .5) put(hay, x + 8, gh(x + 8, z + 4), z + 4, rr() * 3, 1, 1, 1);
      for (let f = 0; f < 3; f++) { const fx = x + Math.cos(yaw) * (-6 + f * 5) + Math.sin(yaw) * 9, fz = z - Math.sin(yaw) * (-6 + f * 5) + Math.cos(yaw) * 9; put(fence, fx, gh(fx, fz) + .7, fz, yaw); }
    });
    // church
    const ci = U(.095), [chx, chz] = at(ci, 1, HALF + 22), cy = gh(chx, chz), cyaw = Math.atan2(tx[ci], tz[ci]);
    const stone = new THREE.MeshStandardMaterial({ color: 0xf1ebdd, roughness: .9 }), slate = new THREE.MeshStandardMaterial({ color: 0x8a2d24, roughness: .8 });
    const cg = new THREE.Group(); cg.position.set(chx, cy - 1, chz); cg.rotation.y = cyaw;
    const nave = new THREE.Mesh(new THREE.BoxGeometry(9, 8, 16), stone); nave.position.set(0, 3, 0); cg.add(nave);
    const nr = new THREE.Mesh(rg, slate); nr.position.set(0, 7, 0); nr.scale.set(11, 4, 18); cg.add(nr);
    const tw = new THREE.Mesh(new THREE.BoxGeometry(4, 16, 4), stone); tw.position.set(0, 7, 9); cg.add(tw);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(3.1, 9, 8), slate); sp.position.set(0, 20.5, 9); cg.add(sp);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(.25, 2, .25), new THREE.MeshStandardMaterial({ color: 0xe6b73a, metalness: .8, roughness: .3 })); cross.position.set(0, 26, 9); cg.add(cross);
    world.add(cg);
  }
  // ---- pastures: cows and flower beds on the gentler slopes (disabled: the pass is snowbound) ----
  if (false) {
    const body = inst(new THREE.BoxGeometry(1.9, 1.05, .8).translate(0, 1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 70);
    const head = inst(new THREE.BoxGeometry(.55, .55, .5).translate(1.1, 1.25, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 70);
    const legs = inst(new THREE.BoxGeometry(1.5, .75, .5).translate(0, .38, 0), new THREE.MeshStandardMaterial({ color: 0x2a2220, roughness: 1 }), 70);
    const flo = inst(new THREE.SphereGeometry(.28, 5, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 700);
    const cc = [[.95, .95, .92], [.25, .2, .18], [.7, .45, .25], [.9, .88, .8]], fc = [[1, .85, .2], [.95, .3, .5], [.75, .45, 1], [1, 1, 1], [1, .55, .15]];
    for (let tries = 0; tries < 900 && body.n < 62; tries++) {
      const i = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, HALF + 14 + rr() * 90), t = terrainH(x, z);
      if (t.y - t.hr > 14 || t.y - t.hr < -6 || Math.abs(gh(x + 5, z) - gh(x - 5, z)) > 2.2) continue;
      const herd = 1 + Math.floor(rr() * 3), yaw0 = rr() * 6.28;
      for (let c = 0; c < herd; c++) {
        const cx2 = x + (rr() - .5) * 14, cz2 = z + (rr() - .5) * 14, cy2 = gh(cx2, cz2) - .1, yw = yaw0 + (rr() - .5) * 1.4, k = cc[Math.floor(rr() * cc.length)];
        put(body, cx2, cy2, cz2, yw, 1, 1, 1, k); put(head, cx2, cy2, cz2, yw, 1, 1, 1, k); put(legs, cx2, cy2, cz2, yw, 1, 1, 1);
      }
    }
    for (let tries = 0; tries < 400 && flo.n < 680; tries++) {
      const i = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, HALF + 4 + rr() * 40), t = terrainH(x, z);
      if (t.y - t.hr > 10 || fbm(x * .02 + 8, z * .02) < .5) continue;
      const c = fc[Math.floor(rr() * fc.length)]; for (let k = 0; k < 14; k++) { const fx = x + (rr() - .5) * 9, fz = z + (rr() - .5) * 9; put(flo, fx, gh(fx, fz) + .25, fz, 0, 1, 1, 1, c); }
    }
  }
  // ---- larch groves below the snow line ----
  if (circ.sceneIndex === 1) {
    const tr = inst(new THREE.CylinderGeometry(.22, .34, 2, 5).translate(0, 1, 0), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), 220);
    const cone = inst(new THREE.ConeGeometry(2.2, 9, 7).translate(0, 6, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, flatShading: true }), 220);
    for (let tries = 0; tries < 2500 && cone.n < 200; tries++) {
      const i = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, HALF + 12 + rr() * 140), t = terrainH(x, z);
      if (t.y > 150 || fbm(x * .006 + 21, z * .006) < .55) continue;
      const s = .8 + rr() * .9, g = rr(); put(tr, x, t.y - .2, z, 0, s, s, s); put(cone, x, t.y - .2, z, rr() * 6, s, s * (.9 + rr() * .4), s, [.9 + g * .1, .55 + g * .25, .08 + g * .1]);
    }
  }
  // ---- rock arch straddling the road ----
  {
    const i = U(.56), yaw = Math.atan2(tx[i], tz[i]), rock = new THREE.MeshStandardMaterial({ color: 0x8c8782, roughness: 1, flatShading: true });
    const g = new THREE.Group(); g.position.set(px[i], elev[i] - 1, pz[i]); g.rotation.y = yaw;
    const blob = (x, y, z, sx, sy, sz, c) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), c || rock); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rr() * 3, rr() * 3, rr() * 3); m.castShadow = true; g.add(m); };
    for (const sd of [-1, 1]) { const px0 = sd * (HALF + 8); blob(px0, 6, 0, 8, 9, 8); blob(px0 + sd * 1.5, 14, 1, 7, 8, 7); blob(px0 - sd * 3, 20, -1, 6, 6, 6.5); blob(px0 + sd * 3, 2, 4, 6, 4, 6); blob(px0 + sd * 2, 3, -5, 5, 4, 5); }
    for (let k = -3; k <= 3; k++) blob(k * 6.2, 25.5 + Math.cos(k * .5) * 1.5, rr() * 2 - 1, 7.5, 4.6, 6.4);
    blob(0, 29.5, 0, 9, 4, 6); world.add(g);
    // a few boulders at the base so it feels connected to the hillside
    for (let k = 0; k < 8; k++) { const sd = k % 2 ? 1 : -1, [x, z] = at(i, sd, HALF + 11 + rr() * 14); const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rock); const s = 3 + rr() * 5; m.scale.set(s, s * .8, s); m.position.set(x, gh(x, z) + s * .3, z); m.rotation.set(rr() * 3, rr() * 3, 0); world.add(m); }
  }
  // ---- rock tunnel and avalanche gallery ----
  {
    const rockTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6d6a66'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const v = 70 + rr() * 90; g.fillStyle = `rgba(${v},${v - 4},${v - 10},.35)`; g.fillRect(rr() * w, rr() * h, 3 + rr() * 14, 2 + rr() * 8); } }, true);
    const wm = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 1, side: THREE.DoubleSide });
    const i0 = U(.40), i1 = U(.44), tw = HALF + 2, th = 8.5;
    world.add(ribbonRange(i0, i1, tw, 0, tw, th, 12, wm), ribbonRange(i0, i1, -tw, 0, -tw, th, 12, wm), ribbonRange(i0, i1, -tw, th, tw, th, 12, wm));
    // mountain mass above the tunnel and around the mouths
    const mass = new THREE.MeshStandardMaterial({ color: 0x7b776f, roughness: 1, flatShading: true });
    for (let i = i0 - 6; i <= i1 + 6; i += 5) for (const sd of [-1, 0, 1]) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mass); const s = 7 + rr() * 6; const [x, z] = sd ? at(i, sd, HALF + 3 + s + rr() * 4) : [px[i], pz[i]]; m.scale.set(s, s * (sd ? 1.1 : .7), s); m.position.set(x, elev[i] + (sd ? s * .3 : th + s * .72), z); m.rotation.set(rr() * 3, rr() * 3, 0); world.add(m); }
    const strip = inst(new THREE.BoxGeometry(.4, .16, 2.4), new THREE.MeshBasicMaterial({ color: 0xffffff }), 160);
    for (let i = i0; i < i1; i += 3) for (const o of [-4.5, 4.5]) put(strip, px[i] + nx[i] * o, elev[i] + th - .3, pz[i] + nz[i] * o, Math.atan2(tx[i], tz[i]), 1, 1, 1, [2.6, 2.2, 1.4]);
    const gi0 = U(.66), gi1 = U(.705), roofM = new THREE.MeshStandardMaterial({ color: 0xa9a7a2, roughness: .95, side: THREE.DoubleSide });
    world.add(ribbonRange(gi0, gi1, -tw - 2, 7, tw, 7.8, 8, roofM), ribbonRange(gi0, gi1, tw, 0, tw, 7.8, 8, roofM));
    const col2 = inst(new THREE.BoxGeometry(1.1, 7.6, 1.1).translate(0, 3.8, 0), roofM, 80);
    for (let i = gi0; i <= gi1; i += 3) put(col2, px[i] - nx[i] * (tw + 1.6), elev[i], pz[i] - nz[i] * (tw + 1.6), Math.atan2(tx[i], tz[i]), 1, 1, 1);
  }
  // ---- ski lift on the slopes, chairs gliding ----
  {
    const i0 = U(.83), rl = Math.hypot(px[i0] - 0, pz[i0] - 0) || 1, dx = px[i0] / rl, dz = pz[i0] / rl;
    const pts = [], tm = new THREE.MeshStandardMaterial({ color: 0x9aa0ab, roughness: .6, metalness: .5 }), cab = new THREE.MeshBasicMaterial({ color: 0x20232b });
    for (let k = 0; k < 9; k++) { const d = 60 + k * 85, x = px[i0] + dx * d, z = pz[i0] + dz * d, t = terrainH(x, z); pts.push(new THREE.Vector3(x, t.y + 11, z)); const h = 14; const tw2 = new THREE.Mesh(new THREE.CylinderGeometry(.3, .5, h, 6), tm); tw2.position.set(x, t.y + 4, z); world.add(tw2); const ar = new THREE.Mesh(new THREE.BoxGeometry(5, .35, .35), tm); ar.position.set(x, t.y + 11, z); ar.rotation.y = Math.atan2(dx, dz) + Math.PI / 2; world.add(ar); }
    const lens = []; for (let k = 0; k < pts.length - 1; k++) { const dir = new THREE.Vector3().subVectors(pts[k + 1], pts[k]), len = dir.length(); lens.push(len); const c = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 4), cab); c.position.copy(pts[k]).addScaledVector(dir, .5); c.scale.set(1, len, 1); c.quaternion.setFromUnitVectors(up, dir.normalize()); world.add(c); }
    const total = lens.reduce((a, b) => a + b, 0), chairs = [], cm = [0xe23b3b, 0x2a6fd6, 0xf2c230].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .6 }));
    for (let k = 0; k < 14; k++) { const gg = new THREE.Group(), s = new THREE.Mesh(new THREE.BoxGeometry(1.3, .22, .8), cm[k % 3]); s.position.y = -2.4; const bk = new THREE.Mesh(new THREE.BoxGeometry(1.3, .8, .12), cm[k % 3]); bk.position.set(0, -2, -.4); const st = new THREE.Mesh(new THREE.BoxGeometry(.06, 2.2, .06), cab); st.position.y = -1.2; gg.add(s, bk, st); world.add(gg); chairs.push({ gg, u: k / 14 * total }); }
    worldAnim.push(dt => { chairs.forEach(c => { c.u = (c.u + 5 * dt) % total; let u = c.u, k = 0; while (k < lens.length - 1 && u > lens[k]) { u -= lens[k]; k++; } const f = u / lens[k]; c.gg.position.set(lerp(pts[k].x, pts[k + 1].x, f), lerp(pts[k].y, pts[k + 1].y, f), lerp(pts[k].z, pts[k + 1].z, f)); c.gg.rotation.y = Math.atan2(dx, dz); }); });
  }
  // ---- wind turbines on the ridges ----
  {
    const mast = new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: .5 }), rotors = [];
    let n = 0;
    for (let tries = 0; tries < 1500 && n < 11; tries++) {
      const i = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, 140 + rr() * 380), t = terrainH(x, z);
      if (t.y < t.hr + 25 || t.y > 230) continue; n++;
      const g = new THREE.Group(), tw3 = new THREE.Mesh(new THREE.CylinderGeometry(.5, .9, 48, 8), mast); tw3.position.y = 24; g.add(tw3);
      const hub = new THREE.Group(); hub.position.set(0, 48, 1.2); for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(1, 22, .3), mast); bl.position.y = 11; const arm = new THREE.Group(); arm.rotation.z = b * 2.094; arm.add(bl); hub.add(arm); }
      const nac = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 5), mast); nac.position.set(0, 48, -.5); g.add(nac, hub); g.position.set(x, t.y - 1, z); g.rotation.y = Math.atan2(-.5, -.8) + rr() * .3; world.add(g); rotors.push([hub, .5 + rr() * .5]);
    }
    worldAnim.push(dt => rotors.forEach(([h, s]) => { h.rotation.z += dt * s; }));
  }
  // ---- snowy alpine-road dressing: snowfall, snowbanks, marker poles, avalanche racks, snow fences, plough trucks, pass signs ----
  {
    // falling snow around the camera
    const N = circ.sceneIndex === 1 ? 0 : circ.sceneIndex === 2 ? 2100 : 1500, pos = new Float32Array(N * 3), fl = [];
    for (let k = 0; k < N; k++) fl.push([rr() * 90, rr() * 40, rr() * 90, .6 + rr() * .8, rr() * 6.28]);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = canvasTex(32, 32, (g, w, h) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const snowP = new THREE.Points(sg, new THREE.PointsMaterial({ map: dot, color: 0xffffff, size: .32, transparent: true, opacity: .9, depthWrite: false, fog: false })); snowP.frustumCulled = false; snowP.renderOrder = 6; world.add(snowP);
    let ts = 0; worldAnim.push(dt => {
      ts += dt; const cp = camera.position;
      for (let k = 0; k < N; k++) { const f = fl[k]; f[1] -= (circ.sceneIndex === 2 ? 6 : 3.2) * f[3] * dt; if (f[1] < -6) f[1] += 40;
        pos[k * 3] = cp.x + ((f[0] + (circ.sceneIndex === 2 ? ts * 8 : 0) + Math.sin(ts * .8 + f[4]) * 1.5 - cp.x) % 90 + 90) % 90 - 45; pos[k * 3 + 1] = cp.y + f[1] - 6; pos[k * 3 + 2] = cp.z + ((f[2] + Math.cos(ts * .6 + f[4]) * 1.5 - cp.z) % 90 + 90) % 90 - 45; }
      sg.attributes.position.needsUpdate = true;
    });
    // snowbanks lining both sides
    const bank = inst(new THREE.SphereGeometry(1, 8, 5), new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 1 }), 900);
    for (let i = 0; i < M; i += 2) for (const sd of [-1, 1]) { if (rr() < .12) continue; const [x, z] = at(i, sd, HALF + 2.6 + rr() * 1.4), yaw = Math.atan2(tx[i], tz[i]); put(bank, x, elev[i] - .25, z, yaw, 1.5 + rr() * 1.2, .8 + rr() * .7, 2.6 + rr() * 1.4); }
    // orange snow-marker poles with reflectors every ~24 m
    const pole = inst(new THREE.BoxGeometry(.12, 3.6, .12).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ color: 0xff6a12, roughness: .6 }), 260);
    const refl = inst(new THREE.BoxGeometry(.16, .5, .06).translate(0, 3.1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.8, 1.8) }), 260);
    for (let i = 3; i < M; i += 4) for (const sd of [-1, 1]) { const [x, z] = at(i, sd, HALF + 1.9), yaw = Math.atan2(tx[i], tz[i]); put(pole, x, elev[i] - .3, z, yaw, 1, 1, 1); put(refl, x, elev[i] - .3, z, yaw, 1, 1, 1); }
    // stone retaining wall (snow-capped) on the outer edge of the tight bends
    {
      const stoneW = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#8b8a86'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,40,40,.4)'; for (let r = 0; r < 4; r++) { g.fillRect(0, r * 16, w, 1.5); for (let c = 0; c < 4; c++) g.fillRect(c * 32 + (r % 2) * 16, r * 16, 1.5, 16); } }, true);
      const wm = new THREE.MeshStandardMaterial({ map: stoneW, roughness: 1, side: THREE.DoubleSide }), cm = new THREE.MeshStandardMaterial({ color: 0xf2f5ff, roughness: 1, side: THREE.DoubleSide });
      let i = 0;
      while (i < M) {
        if (curv[i] < 1 / 140) { i++; continue; }
        const j0 = i; while (i < M && curv[i] > 1 / 170) i++;
        if (i - j0 < 5) continue;
        const inside = (tx[(j0 + 4) % M] - tx[j0]) * nx[j0] + (tz[(j0 + 4) % M] - tz[j0]) * nz[j0] > 0 ? 1 : -1, sd = -inside, o = sd * (HALF + 3.1);
        world.add(ribbonRange(j0, i, o, -1.2, o, 1.0, 5, wm), ribbonRange(j0, i, o, 1.0, o + sd * 1.3, 1.0, 5, cm));
      }
    }
    // avalanche-protection racks and snow fences on the hillsides
    const rack = inst(new THREE.BoxGeometry(7, 3.4, .25), new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: .7, metalness: .35 }), 160), post = inst(new THREE.BoxGeometry(.25, 3.6, .25), new THREE.MeshStandardMaterial({ color: 0x4f5560, roughness: .6, metalness: .5 }), 320);
    for (let tries = 0; tries < 700 && rack.n < 150; tries++) {
      const i = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, HALF + 28 + rr() * 50), t = terrainH(x, z);
      if (t.y - elev[i] < 5 || t.y - elev[i] > 70 || t.d < 30) continue;
      const yaw = Math.atan2(-tz[i] * sd, tx[i] * sd) * 0 + Math.atan2(tx[i], tz[i]) + (rr() - .5) * .3;
      for (let k = 0; k < 3; k++) { const fx = x + Math.cos(yaw) * (k * 7.4), fz = z - Math.sin(yaw) * (k * 7.4), fy = gh(fx, fz); put(rack, fx, fy + 1.1, fz, yaw, 1, 1, 1); put(post, fx, fy, fz, yaw, 1, 1, 1); }
    }
    const fenceG = new THREE.BoxGeometry(4.6, 1.5, .1).translate(0, .85, 0), fen = inst(fenceG, new THREE.MeshStandardMaterial({ color: 0x8b6a45, roughness: 1 }), 220), fpost = inst(new THREE.BoxGeometry(.14, 1.9, .14).translate(0, .9, 0), new THREE.MeshStandardMaterial({ color: 0x5a4331 }), 220);
    for (let i = 8; i < M; i += 7) { if (rr() < .55) continue; const sd = rr() < .5 ? -1 : 1, [x, z] = at(i, sd, HALF + 9 + rr() * 4), yaw = Math.atan2(tx[i], tz[i]) + Math.PI / 2 * 0 ; put(fen, x, gh(x, z) - .1, z, yaw, 1, 1, 1); put(fpost, x - Math.sin(yaw) * -2.3, gh(x, z) - .1, z - Math.cos(yaw) * -2.3, yaw, 1, 1, 1); }
    // snow-ploughs parked in lay-bys
    for (const u of [.12, .38, .67, .9]) {
      const i = U(u), sd = u < .5 ? 1 : -1, [x, z] = at(i, sd, HALF + 8), y = gh(x, z), yaw = Math.atan2(tx[i], tz[i]) + (sd > 0 ? 0 : Math.PI), g = new THREE.Group();
      const orange = new THREE.MeshStandardMaterial({ color: 0xff7a14, roughness: .5 }), dk = new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: .8 });
      const body = (w, h, d, bx, by, bz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(bx, by, bz); o.castShadow = true; g.add(o); };
      body(2.6, .8, 7.5, 0, 1.1, 0, dk); body(2.5, 1.9, 2.4, 0, 2.5, 2.4, orange); body(2.5, 1.5, 4.4, 0, 2.2, -1.9, orange); body(2.2, 1, .1, 0, 3.0, 3.62, new THREE.MeshStandardMaterial({ color: 0x9ec8e8, roughness: .1, metalness: .6 }));
      const blade = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, .3), new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: .5 })); blade.position.set(0, 1.4, 4.7); blade.rotation.y = .35; g.add(blade);
      for (const wx of [-1.2, 1.2]) for (const wz of [-2.4, 2.4]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .5, 12), dk); w.rotation.z = Math.PI / 2; w.position.set(wx, .62, wz); g.add(w); }
      const bk = new THREE.Mesh(new THREE.BoxGeometry(.5, .25, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, .2) })); bk.position.set(0, 3.55, 2.4); g.add(bk);
      g.position.set(x, y - .1, z); g.rotation.y = yaw; world.add(g);
    }
    // altitude / pass signs on two posts at the roadside
    for (const [u, txt, sub] of [[.05, 'COL DE LA SERRA', '2 431 m'], [.46, 'ATENÇÃO', 'GELO NA PISTA'], [.78, 'CHAÎNES', 'OBRIGATÓRIAS']]) {
      const i = U(u), [x, z] = at(i, -1, HALF + 4.2), yaw = Math.atan2(tx[i], tz[i]);
      const tex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#143e7a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 34px Arial'; g.fillText(txt, w / 2, 56, 230); g.font = 'bold 40px Arial'; g.fillStyle = '#ffd24a'; g.fillText(sub, w / 2, 104, 230); });
      const sgm = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: tex })); sgm.position.set(x, elev[i] + 4.2, z); sgm.rotation.y = yaw + Math.PI;
      const pst = new THREE.Mesh(new THREE.BoxGeometry(.2, 4.4, .2), new THREE.MeshStandardMaterial({ color: 0x555b66 })); pst.position.set(x, elev[i] + 2, z);
      world.add(sgm, pst);
    }
  }
  buildChevrons(kit);
  kit.finish();
  buildBirds('eagle');
}

/* ======================= Vale Vermelho: ghost town, oil field, gas station, rock arch, railroad, windmills ======================= */
function buildDesertExtras(lots) {
  const kit = makeKit(), { col, m4, q, up, sc, ps, inst, put, at, rr } = kit;
  const U = u => Math.floor(u * M), gh = (x, z) => terrainH(x, z).y;
  const board = (txt, c1, c2, w, h) => canvasTex(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = c2; g.fillRect(0, 0, W, H); g.strokeStyle = c1; g.lineWidth = 10; g.strokeRect(10, 10, W - 20, H - 20); g.font = '400 italic ' + Math.round(H * .46) + 'px "Russo One","Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c1; g.fillText(txt, W / 2, H / 2 + 4); });
  // ---- ghost town: 3D low-poly Kenney buildings facing the road, a water tower, windmills ----
  {
    const tex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b08a60'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) { g.fillStyle = `rgba(60,36,18,${.25 + rr() * .2})`; g.fillRect(0, y, w, 1.6); } for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rr() > .5 ? 255 : 40},${rr() > .5 ? 230 : 30},${rr() > .5 ? 200 : 20},.08)`; g.fillRect(rr() * w, rr() * h, 3, 1.5); } g.fillStyle = '#24160d'; for (const x of [14, 82]) g.fillRect(x, 54, 30, 40); g.fillRect(52, 70, 24, 58); }, true);
    const gtMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
    const bodyPools = ['com0', 'com1', 'com3', 'ind0', 'ind1'].map(k => inst(assetBldGeo(k), gtMat, 30));
    const awn = inst(new THREE.BoxGeometry(1, .15, 1).translate(0, 0, .5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), 40);
    const posts = inst(new THREE.BoxGeometry(.25, 3.2, .25).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ color: 0x5a3f28, roughness: 1 }), 80);
    const pal = [[1, .86, .7], [.82, .62, .45], [.95, .75, .55], [.7, .5, .36], [.9, .8, .62]];
    const sgn = ['SALOON', 'HOTEL', 'BANCO', 'STORE', 'GARAGE', 'BARBER'], sc2 = ['#f6d36a', '#ff9a5a', '#cfe9ff'];
    let n = 0;
    for (let i = U(.12); i < U(.205); i += 3) for (const sd of [-1, 1]) {
      if (rr() < .18) continue;
      const w = 9 + rr() * 6, h = 6 + rr() * 3.5, d = 8 + rr() * 5, off = HALF + 8 + rr() * 3, [x, z] = at(i, sd, off + d / 2), yaw = Math.atan2(tx[i], tz[i]) + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), y = gh(x, z);
      const c = pal[Math.floor(rr() * pal.length)];
      if (n % 8 === 4) {
        lots.put('oficina', x, z, yaw, w, 6, d);
        n++;
        continue;
      }
      const bm = bodyPools[n % bodyPools.length];
      put(bm, x, y - 1, z, yaw, w, h + 1, d, c);
      // false front: a taller slab on the road side
      const fx = x - nx[i] * sd * (d / 2 - .2), fz = z - nz[i] * sd * (d / 2 - .2);
      put(bm, fx, y - 1, fz, yaw, w, h + 2.2, .5, c);
      put(awn, fx - nx[i] * sd * .3, y + 3.1, fz - nz[i] * sd * .3, yaw + Math.PI, w * .9, 1, 2.4, [.7 + rr() * .3, .3 + rr() * .3, .25]);
      for (const k of [-1, 1]) put(posts, fx - nx[i] * sd * 2.6 + tx[i] * k * w * .42, y - .5, fz - nz[i] * sd * 2.6 + tz[i] * k * w * .42, 0, 1, 1, 1);
      if (rr() < .8) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w * .75, w * .2), new THREE.MeshBasicMaterial({ map: board(sgn[n % sgn.length], sc2[n % 3], '#2a1a10', 4, 1), side: THREE.DoubleSide })); s.position.set(fx - nx[i] * sd * .45, y + h + .8, fz - nz[i] * sd * .45); s.rotation.y = yaw; world.add(s); }
      n++;
    }
    // water tower
    const wi = U(.165), [wx, wz] = at(wi, -1, HALF + 40), wy = gh(wx, wz), wood = new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1 });
    const tg = new THREE.Group(); tg.position.set(wx, wy - 1, wz);
    for (const a of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.25, .3, 14, 5), wood); l.position.set(a[0], 7, a[1]); l.rotation.set(a[1] * .02, 0, -a[0] * .02); tg.add(l); }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6, 14), wood); tank.position.y = 17; const lid = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.4, 14), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 })); lid.position.y = 21.2; tg.add(tank, lid); world.add(tg);
    // farm windmills (rotating)
    const rot = [], mm = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: .5, metalness: .6 });
    for (const [u, sd, off] of [[.14, 1, 36], [.19, -1, 52], [.7, 1, 40], [.31, -1, 60]]) {
      const i = U(u), [x, z] = at(i, sd, HALF + off), y = gh(x, z), g = new THREE.Group(); g.position.set(x, y - .5, z); g.rotation.y = rr() * 6;
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(.22, .7, 12, 4), mm); tw.position.y = 6; const hub = new THREE.Group(); hub.position.set(0, 12.5, .9);
      for (let b = 0; b < 12; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(.7, 3, .08), mm); const a = new THREE.Group(); a.rotation.z = b * Math.PI / 6; bl.position.y = 2; a.add(bl); hub.add(a); }
      const tail = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.8, 3), mm); tail.position.set(0, 12.6, -2.2); g.add(tw, hub, tail); world.add(g); rot.push(hub);
    }
    worldAnim.push(dt => rot.forEach((h, k) => { h.rotation.z += dt * (1.2 + k * .2); }));
  }
  // ---- oil field: nodding pump jacks and storage tanks ----
  {
    const jm = new THREE.MeshStandardMaterial({ color: 0xd9a82a, roughness: .6, metalness: .3 }), dk = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: .7, metalness: .4 }), jacks = [];
    for (let k = 0; k < 9; k++) {
      const i = U(.4 + k * .012), sd = k % 3 === 0 ? -1 : 1, [x, z] = at(i, sd, HALF + 16 + rr() * 60), y = gh(x, z), g = new THREE.Group(); g.position.set(x, y - .3, z); g.rotation.y = Math.atan2(tx[i], tz[i]) + Math.PI / 2 + (rr() - .5) * .4;
      const base = new THREE.Mesh(new THREE.BoxGeometry(2, .5, 5), dk); base.position.y = .25; const A = new THREE.Mesh(new THREE.BoxGeometry(.35, 4.2, .35), jm); A.position.set(0, 2.4, .6); A.rotation.x = .25; const A2 = A.clone(); A2.position.x = .9; A2.rotation.x = -.25; A2.position.z = -.7; A.position.x = -.9; A2.position.x = .9; 
      const beam = new THREE.Group(); beam.position.set(0, 4.5, 0); const bb = new THREE.Mesh(new THREE.BoxGeometry(.45, .55, 6.2), jm); const hd = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .5, 10, 1, false, 0, Math.PI), jm); hd.rotation.set(Math.PI / 2, 0, Math.PI / 2); hd.position.set(0, .2, 3.2); beam.add(bb, hd);
      const cw = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .3, 10), dk); cw.rotation.z = Math.PI / 2; cw.position.set(.8, 2.1, -2); g.add(base, A, A2, beam, cw); world.add(g); jacks.push([beam, rr() * 6, cw]);
    }
    let tm = 0; worldAnim.push(dt => { tm += dt; jacks.forEach(([b, ph, cw]) => { b.rotation.x = Math.sin(tm * 1.1 + ph) * .22; cw.rotation.x = tm * 1.1 + ph; }); });
    const tank = new THREE.MeshStandardMaterial({ color: 0xd0cdc4, roughness: .6, metalness: .4 });
    for (let k = 0; k < 4; k++) { const i = U(.44 + k * .02), [x, z] = at(i, 1, HALF + 80 + rr() * 30), t = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 8 + rr() * 3, 16), tank); t.position.set(x, gh(x, z) + 3, z); world.add(t); }
  }
  // ---- gas station with neon and a roadside billboard ----
  {
    const i = U(.3), sd = 1, [x, z] = at(i, sd, HALF + 20), y = gh(x, z), yaw = Math.atan2(tx[i], tz[i]), g = new THREE.Group(); g.position.set(x, y - .4, z); g.rotation.y = yaw + (sd > 0 ? -Math.PI / 2 : Math.PI / 2);
    const white = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: .6 }), red = new THREE.MeshStandardMaterial({ color: 0xc23a2c, roughness: .6 });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(22, .8, 12), white); roof.position.y = 6; const band = new THREE.Mesh(new THREE.BoxGeometry(22.2, 1, 12.2), red); band.position.y = 5.6; g.add(roof, band);
    for (const px2 of [-8, 8]) for (const pz2 of [-3.5, 3.5]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 6, 6), white); p.position.set(px2, 3, pz2); g.add(p); }
    for (const px2 of [-4, 4]) { const pu = new THREE.Mesh(new THREE.BoxGeometry(1, 2, .8), red); pu.position.set(px2, 1, 0); g.add(pu); }
    const shop = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 8), new THREE.MeshStandardMaterial({ color: 0xe4d6b8, roughness: .9 })); shop.position.set(0, 2.5, -13); g.add(shop);
    const sgn = new THREE.Mesh(new THREE.BoxGeometry(5, 3, .4), new THREE.MeshBasicMaterial({ map: board('GAS', '#ffd23a', '#c23a2c', 5, 3) })); sgn.position.set(0, 12, 5); const sp = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 11, 6), white); sp.position.set(0, 5.5, 5); g.add(sgn, sp);
    world.add(g);
    for (const [u, sd2] of [[.08, 1], [.27, -1], [.5, 1], [.8, -1]]) {
      const bi = U(u), [bx, bz] = at(bi, sd2, HALF + 14), by = gh(bx, bz), bg = new THREE.Group(); bg.position.set(bx, by - .5, bz); bg.rotation.y = Math.atan2(-tx[bi], -tz[bi]);
      const txt = ['NITRO', 'DRIFT', 'ROUTE 66', 'DESERT RUN'][Math.floor(rr() * 4)];
      const pa = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: board(txt, '#fff3c4', ['#b3382a', '#1d5a8a', '#2e6b3a', '#6b2a8a'][Math.floor(rr() * 4)], 16, 6), side: THREE.DoubleSide })); pa.position.y = 11; const l1 = new THREE.Mesh(new THREE.CylinderGeometry(.3, .35, 9, 6), dk2()); l1.position.set(-5, 4.5, -.3); const l2 = l1.clone(); l2.position.x = 5; bg.add(pa, l1, l2); world.add(bg);
    }
    function dk2() { return new THREE.MeshStandardMaterial({ color: 0x3a3a3e, roughness: .7, metalness: .4 }); }
  }
  // ---- natural bridge over the road, hoodoos and balanced rocks ----
  {
    const rockM = new THREE.MeshStandardMaterial({ color: 0xb35a38, roughness: 1, flatShading: true });
    const blob = (g, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockM); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rr() * 3, rr() * 3, rr() * 3); m.castShadow = true; g.add(m); };
    const i = U(.56), g = new THREE.Group(); g.position.set(px[i], elev[i] - 1.2, pz[i]); g.rotation.y = Math.atan2(tx[i], tz[i]);
    for (const sd of [-1, 1]) { const o = sd * (HALF + 9); for (let k = 0; k < 4; k++) blob(g, o + sd * (k % 2) * 2, 3 + k * 5.5, (rr() - .5) * 3, 8 - k, 6, 7 - k * .6); blob(g, o + sd * 4, 2, 5, 6, 4, 6); }
    for (let k = -3; k <= 3; k++) blob(g, k * 6.6, 25 + Math.cos(k * .55) * 1.6, (rr() - .5) * 2, 8, 4.8, 7);
    world.add(g);
    for (let k = 0; k < 16; k++) {   // hoodoos: stacked caps
      const j = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1, [x, z] = at(j, sd, HALF + 22 + rr() * 90), t = terrainH(x, z), hg = new THREE.Group(); hg.position.set(x, t.y - .5, z);
      const n = 3 + Math.floor(rr() * 3); let y = 0; for (let b = 0; b < n; b++) { const r = 2.2 - b * .22 + (b === n - 1 ? 1.2 : 0), hh = 2.4 + rr() * 1.6; const m = new THREE.Mesh(new THREE.CylinderGeometry(r * (b === n - 1 ? 1 : .8), r, hh, 7), rockM); m.position.y = y + hh / 2; m.rotation.y = rr() * 6; m.castShadow = true; hg.add(m); y += hh; }
      world.add(hg);
    }
  }
  // ---- railroad running beside the road, with a freight train ----
  {
    const i0 = U(.66), i1 = U(.9), off = HALF + 30;
    buildRails(kit, i0, i1, off, -1.1);
    const carG = new THREE.BoxGeometry(2.9, 3.2, 12).translate(0, 2.3, 0), loco = new THREE.BoxGeometry(3, 3.6, 13).translate(0, 2.5, 0);
    const mats = [0x8a2c22, 0x2a4a7a, 0x6a6a52, 0x7a5a2a, 0x3a3a3e, 0x8a2c22].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .8, metalness: .2 }));
    const cars = []; const nC = 11, spd = 24;
    for (let k = 0; k < nC; k++) { const m = new THREE.Mesh(k === 0 ? loco : carG, k === 0 ? new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: .5 }) : mats[k % mats.length]); m.frustumCulled = false; world.add(m); cars.push(m); }
    let head = i0 + 30; const gap = 14.2 / segLen;
    worldAnim.push(dt => { head += spd * dt / segLen; if (head > i1 + nC * gap) head = i0; cars.forEach((m, k) => { const s = head - k * gap; if (s < i0 || s > i1) { m.visible = false; return; } m.visible = true; const f = frameAt(s); m.position.set(f.x + f.nx * off, heightAt(s) - 1.1 + .65, f.z + f.nz * off); m.rotation.y = Math.atan2(f.tx, f.tz); }); });
    // level-crossing signs
    const cr = kit.inst(new THREE.BoxGeometry(2.4, 2.4, .1).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, .2) }), 4);
    kit.put(cr, px[i0] + nx[i0] * (HALF + 5), elev[i0] - 1, pz[i0] + nz[i0] * (HALF + 5), Math.atan2(-tx[i0], -tz[i0]), 1, 1, 1);
  }
  // ---- tumbleweeds blown across the dunes ----
  {
    const tw = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.8, 1), new THREE.MeshStandardMaterial({ color: 0x9a7b4a, roughness: 1, flatShading: true }), 26); tw.frustumCulled = false; world.add(tw);
    const T = []; for (let k = 0; k < 26; k++) { const i = Math.floor(rr() * M), sd = rr() < .5 ? -1 : 1; T.push({ i, sd, off: HALF + 6 + rr() * 50, ph: rr() * 100, s: .6 + rr() * 1.1 }); }
    let tm = 0; const m4b = new THREE.Matrix4(), qb = new THREE.Quaternion(), vb = new THREE.Vector3(), sb = new THREE.Vector3(), eul = new THREE.Euler();
    worldAnim.push(dt => { tm += dt; T.forEach((t, k) => { const j = (t.i + Math.floor(((tm * 4 + t.ph) % 200) / segLen * 1.2)) % M; const [x, z] = at(j, t.sd, t.off + Math.sin(tm + t.ph) * 4); const y = gh(x, z) + t.s * .8 + Math.abs(Math.sin(tm * 3 + t.ph)) * 1.4; eul.set(tm * 3 + t.ph, tm * 2, 0); qb.setFromEuler(eul); m4b.compose(vb.set(x, y, z), qb, sb.set(t.s, t.s, t.s)); tw.setMatrixAt(k, m4b); }); tw.instanceMatrix.needsUpdate = true; });
  }
  buildChevrons(kit);
  kit.finish();
  buildBirds('vulture');
}

