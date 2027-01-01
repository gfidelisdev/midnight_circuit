'use strict';

/* ======================= helpers & math ======================= */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAng = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

let seed = 20261020;
const srnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function fatal(msg) {
  const msgEl = $('errMsg');
  const errEl = $('err');
  if (msgEl) msgEl.textContent = msg;
  if (errEl) errEl.style.display = 'grid';
}

if (!window.THREE) {
  fatal('Não foi possível carregar o three.js. Verifique a conexão e recarregue a página.');
}

/* ======================= constants ======================= */
const M = 640, HALF = 9, LIMIT = 8.3, CURB_MAX = 10.2, OFFROAD_MAX = 14.8, LAPS = 3, NCARS = 6;
const PAINTS = [
  { n: 'Ciano', paint: 0x0aa9c9, glow: 0x19f0ff, css: '#19f0ff' },
  { n: 'Magenta', paint: 0xc4157f, glow: 0xff2bd6, css: '#ff2bd6' },
  { n: 'Âmbar', paint: 0xf08200, glow: 0xffb42e, css: '#ffb42e' },
  { n: 'Lima', paint: 0x4fb81c, glow: 0x7dff6a, css: '#7dff6a' }
];
const CAR_MODELS = [
  { id: 'sedan-sports', name: 'GT Tuner', tag: 'Coupe Bi-Turbo', scale: 1.45 },
  { id: 'race-future', name: 'Cyber Hyper', tag: 'Protótipo Aero', scale: 1.48 },
  { id: 'race', name: 'Formula GT', tag: 'Monoposto Pista', scale: 1.52 },
  { id: 'hatchback-sports', name: 'Turbo Hatch', tag: 'Hot Hatch AWD', scale: 1.42 },
  { id: 'police', name: 'Interceptor', tag: 'Perseguição V8', scale: 1.42 },
  { id: 'suv-luxury', name: 'Street SUV', tag: 'V8 Supercharged', scale: 1.38 }
];
const AI_STYLE = [
  { paint: 0xe8e8f2, glow: 0x7a7cff, top: 61, skill: 0.97, st: { model: 1, h: 1, l: 1, wing: .02 } },
  { paint: 0xc81e2e, glow: 0xff3b5c, top: 64, skill: 0.94, st: { model: 2, h: 1, l: 1, w: 1.02, wing: .06 } },
  { paint: 0x2b43d9, glow: 0x3d8bff, top: 60, skill: 1.02, st: { model: 3, h: 1, l: 1 } },
  { paint: 0xf2d21c, glow: 0xffe14a, top: 63, skill: 0.98, st: { model: 4, h: 1, l: 1, wing: -.04 } },
  { paint: 0x6d28d9, glow: 0xb36bff, top: 62, skill: 1, st: { model: 5, h: 1, l: 1, w: 1.02, wing: .08 } }
];

const GB = [12, 23, 33, 43, 52];
const hexCss = h => '#' + h.toString(16).padStart(6, '0');
function fmt(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}

/* ======================= texture helpers ======================= */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// procedural surface detail in world space: no texture magnification, fades out with distance so it never shimmers
function addDetail(mat, o) {
  const rock = o.rock || [.45, .42, .4];
  mat.onBeforeCompile = sh => {
    sh.uniforms.dAmp = { value: o.amp == null ? 1 : o.amp };
    sh.uniforms.dBump = { value: o.bump == null ? .3 : o.bump };
    sh.uniforms.dRock = { value: new THREE.Vector3(rock[0], rock[1], rock[2]) };
    sh.uniforms.dSlope = { value: o.slope ? 1 : 0 };
    sh.uniforms.dScale = { value: o.scale || 1 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform float dAmp, dBump, dSlope, dScale; uniform vec3 dRock;
      float dh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float dn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(dh(i), dh(i+vec2(1.,0.)), f.x), mix(dh(i+vec2(0.,1.)), dh(i+vec2(1.,1.)), f.x), f.y); }
      float dH(vec2 p){ return dn(p*14.0)*.55 + dn(p*3.7)*.45; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float vd = length(vViewPosition);
      float fineW = 1.0 - smoothstep(8.0, 50.0, vd), midW = 1.0 - smoothstep(40.0, 260.0, vd);
      vec2 q = vWP.xz * dScale;
      float n1 = dn(q*22.0), n2 = dn(q*5.3), n3 = dn(q*.8);
      float g = (n1-.5)*.2*fineW + (n2-.5)*.15*midW + (n3-.5)*.14;
      diffuseColor.rgb *= 1.0 + g * dAmp;
      if (dSlope > .5) {
        float sl = 1.0 - clamp(normalize(vWN).y, 0.0, 1.0);
        float rk = smoothstep(.26, .52, sl + (n3-.5)*.22);
        diffuseColor.rgb = mix(diffuseColor.rgb, dRock * (.78 + n2*.45), rk);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec2 e = vec2(.06, 0.0); float h0 = dH(q); float gx = (dH(q+e.xy)-h0)/e.x, gz = (dH(q+e.yx)-h0)/e.x;
        normal = normalize(normal + dBump * fineW * (viewMatrix * vec4(-gx, 0.0, -gz, 0.0)).xyz * .08); }`);
  };
  mat.needsUpdate = true;
  return mat;
}

let glowK = 1;
const glowTex = canvasTex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(.25, 'rgba(255,255,255,.55)');
  gr.addColorStop(.6, 'rgba(255,255,255,.12)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
});
