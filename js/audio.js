'use strict';

/* ======================= audio ======================= */
let AC = null, master, eng, nit, squeal, rumble, noiseBuf, musicGain, muted = false, mStep = 0, mNext = 0;
let smp = { eng: null, acc: null, mot: null, skid: null, impactBuf: null }, lastGearAudio = 1, shiftDip = 0;

function makeDriveCurve(amount) {
  const n = 256, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; c[i] = Math.tanh(x * amount); }
  return c;
}

function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = .82; master.connect(AC.destination);

  // Warm multi-harmonic sub-layer + waveshaper saturation (blends under real engine sample loops)
  const o1 = AC.createOscillator(); o1.type = 'sawtooth';
  const o2 = AC.createOscillator(); o2.type = 'triangle';
  const o3 = AC.createOscillator(); o3.type = 'sawtooth';
  const shaper = AC.createWaveShaper(); shaper.curve = makeDriveCurve(2.4);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 1.4;
  const bodyEq = AC.createBiquadFilter(); bodyEq.type = 'peaking'; bodyEq.frequency.value = 140; bodyEq.Q.value = 1.2; bodyEq.gain.value = 6;
  const g = AC.createGain(); g.gain.value = 0;
  const gSub = AC.createGain(); gSub.gain.value = .65;
  o1.connect(shaper); o3.connect(shaper); o2.connect(gSub); gSub.connect(shaper);
  shaper.connect(lp); lp.connect(bodyEq); bodyEq.connect(g); g.connect(master);
  o1.start(); o2.start(); o3.start();
  eng = { o1, o2, o3, lp, g };

  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loopNoise = (type, f, q) => {
    const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q;
    const gg = AC.createGain(); gg.gain.value = 0; s.connect(bp); bp.connect(gg); gg.connect(master); s.start(); return { g: gg, f: bp };
  };
  nit = loopNoise('bandpass', 1350, .8);
  squeal = loopNoise('bandpass', 2400, 6.5);
  rumble = loopNoise('lowpass', 120, 2.2);

  // Decode and start real CC0 recorded vehicle audio loops (engine idle/low, accelerate high-rev, mechanical motor, tire skid, crash impact)
  if (typeof decodeAudioAsset === 'function') {
    const startLoop = (assetKey, slotKey, filterType, freq, qVal) => {
      decodeAudioAsset(AC, assetKey, buf => {
        const s = AC.createBufferSource(); s.buffer = buf; s.loop = true;
        const f = AC.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = qVal;
        const g = AC.createGain(); g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(master); s.start(0);
        smp[slotKey] = { s, f, g };
      });
    };
    startLoop('engine', 'eng', 'lowpass', 1800, .7);
    startLoop('accelerate', 'acc', 'lowpass', 3200, .9);
    startLoop('motor', 'mot', 'bandpass', 650, .6);
    startLoop('skid', 'skid', 'bandpass', 2100, .8);
    decodeAudioAsset(AC, 'impact', buf => { smp.impactBuf = buf; });
  }

  musicInit(); if (!curTrack) curTrack = TRACKS.city; setMusic(circ.id);
  mNext = AC.currentTime + .1; setInterval(musicTick, 30);
}
/* ---------- music: one synthesized track per circuit ---------- */
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
const degNote = (sc, root, d) => { const L = sc.length, o = Math.floor(d / L); return root + sc[((d % L) + L) % L] + 12 * o; };
let mRev = null, mDly = null, curTrack = null;
function musicInit() {
  musicGain = AC.createGain(); musicGain.gain.value = muted ? 0 : .17;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3.5; comp.attack.value = .008; comp.release.value = .2;
  musicGain.connect(comp); comp.connect(AC.destination);
  const len = Math.floor(AC.sampleRate * 1.9), ir = AC.createBuffer(2, len, AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
  mRev = AC.createConvolver(); mRev.buffer = ir; const rg = AC.createGain(); rg.gain.value = .55; mRev.connect(rg); rg.connect(musicGain);
  mDly = AC.createDelay(1); mDly.delayTime.value = .3; const fb = AC.createGain(); fb.gain.value = .34; const df = AC.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 2400;
  mDly.connect(df); df.connect(fb); fb.connect(mDly); df.connect(musicGain);
}
function mOut(node, rv, dl) {
  node.connect(musicGain);
  if (rv) { const s = AC.createGain(); s.gain.value = rv; node.connect(s); s.connect(mRev); }
  if (dl) { const s = AC.createGain(); s.gain.value = dl; node.connect(s); s.connect(mDly); }
}
// generic synth voice
function V(o) {
  const type = o.type || 'sawtooth', t = o.t, dur = o.dur, vol = o.vol == null ? .2 : o.vol, a = o.a == null ? .005 : o.a, rel = o.rel == null ? .06 : o.rel;
  const g = AC.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
  if (o.decay) g.gain.exponentialRampToValueAtTime(.0001, t + dur + rel);
  else { g.gain.setValueAtTime(vol, t + Math.max(a, dur - .01)); g.gain.exponentialRampToValueAtTime(.0001, t + dur + rel); }
  let tail = g;
  if (o.lpf) { const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = o.q || 1; l.frequency.setValueAtTime(o.lpf, t); l.frequency.exponentialRampToValueAtTime(Math.max(60, o.lpf2 || o.lpf), t + dur); l.connect(g); tail = l; }
  const fs = o.det ? [o.f * Math.pow(2, o.det / 1200), o.f * Math.pow(2, -o.det / 1200)] : [o.f], end = t + dur + rel + .05;
  let lfo = null;
  if (o.vib) { lfo = AC.createOscillator(); lfo.frequency.value = o.vr || 5.5; lfo.start(t); lfo.stop(end); }
  fs.forEach(f => {
    const os = AC.createOscillator(); os.type = type; os.frequency.value = f;
    if (o.bend) { os.frequency.setValueAtTime(f * Math.pow(2, o.bend / 12), t); os.frequency.exponentialRampToValueAtTime(f, t + .06); }
    if (lfo) { const lg = AC.createGain(); lg.gain.value = f * (Math.pow(2, o.vib / 1200) - 1); lfo.connect(lg); lg.connect(os.frequency); }
    os.connect(tail); os.start(t); os.stop(end);
  });
  mOut(g, o.rv, o.dl);
}
function Nz(t, dur, vol, type, f, q, rv) {
  const s = AC.createBufferSource(); s.buffer = noiseBuf; const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || .7;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(fl); fl.connect(g); mOut(g, rv, 0); s.start(t, Math.random()); s.stop(t + dur + .02);
}
function kick(t, v = .85, p = 150, len = .2) {
  const o = AC.createOscillator(); o.frequency.setValueAtTime(p, t); o.frequency.exponentialRampToValueAtTime(42, t + len * .55);
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); mOut(g, 0, 0); o.start(t); o.stop(t + len + .02);
  Nz(t, .015, v * .25, 'highpass', 3000);
}
function tom(t, f, v, len = .22) {
  const o = AC.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + .05);
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g); mOut(g, .1, 0); o.start(t); o.stop(t + len + .02);
}
function snare(t, v = .35, rv = .15) { Nz(t, .17, v, 'bandpass', 1900, .8, rv); V({ type: 'triangle', f: 190, t, dur: .1, vol: v * .5, decay: 1, bend: 7 }); }
function clap(t, v = .3) { for (let k = 0; k < 3; k++) Nz(t + k * .011, .09, v, 'bandpass', 1500, 1.1, .25); Nz(t + .033, .22, v * .7, 'bandpass', 1500, 1.1, .3); }
function hat(t, v = .12, open) { Nz(t, open ? .22 : .04, v, 'highpass', 7500); }
function rim(t, v = .25) { V({ type: 'square', f: 880, t, dur: .03, vol: v * .5, decay: 1 }); Nz(t, .03, v, 'bandpass', 2500, 2); }
function shaker(t, v = .08) { Nz(t, .05, v, 'bandpass', 5800, 1.5); }
function crash(t, v = .2) { Nz(t, 1.2, v, 'highpass', 5000, .5, .3); }
function pluck(f, t, dur, vol, o) { V(Object.assign({ type: 'triangle', f, t, dur, vol, decay: 1, lpf: 3200, lpf2: 700, rv: .2 }, o || {})); }
function strum(notes, t, dur, vol, gap, up, o) { const ns = up ? notes.slice().reverse() : notes; ns.forEach((n, i) => pluck(mtof(n), t + i * gap, dur, vol, o)); }

const TRACKS = {};
// ----- Neon Downtown: night synthwave, A minor, 118 bpm
TRACKS.city = {
  bpm: 118, sw: 0, dl: .75, bars: 8,
  root: [45, 41, 48, 43, 45, 41, 43, 40], q: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
  mel: [[4, -9, 7, -9, 6, 4, -9, 2], [3, -9, 5, -9, 7, 5, -9, 3], [2, -9, 4, -9, 7, 4, -9, 2], [1, -9, 2, 4, -9, 6, -9, 1], [4, -9, 7, -9, 9, 7, -9, 6], [8, -9, 7, -9, 5, -9, 3, 5], [6, -9, 4, -9, 2, -9, 1, 2], [4, -9, -9, 3, 4, -9, 2, -9]],
  play(s, bar, t, sd, sec) {
    const r = this.root[bar], ch = this.q[bar], beat = sd * 4;
    if (s % 4 === 0) kick(t, .8, 140);
    if (s === 4 || s === 12) { clap(t, .22); snare(t, .16, .35); }
    if (s % 2 === 0) hat(t, s % 4 === 2 ? .1 : .06, s % 4 === 2 && sec > 0);
    if (bar === 7 && s >= 12) snare(t, .12 + (s - 12) * .03);
    const p = [0, 0, 12, 0, 0, 12, 0, 7][s >> 1];
    if (s % 2 === 0) V({ f: mtof(r - 12 + p), t, dur: sd * 1.7, vol: .3, lpf: 520, lpf2: 260, q: 4, a: .003 });
    if (s === 0) ch.forEach(i => V({ f: mtof(r + 12 + i), t, dur: beat * 4, vol: .05, a: .3, rel: .4, det: 14, lpf: 1500, lpf2: 900, rv: .35 }));
    if (sec >= 1) { const idx = [0, 1, 2, 3, 2, 1, 2, 3][s % 8], n = idx === 3 ? 12 : ch[idx % 3]; V({ type: 'square', f: mtof(r + 24 + n), t, dur: sd * .9, vol: .04, decay: 1, lpf: 3200, lpf2: 1200, dl: .45, rv: .1 }); }
    if (sec >= 2 && s % 2 === 0) { const d = this.mel[bar][s >> 1]; if (d !== -9) V({ f: mtof(degNote([0, 2, 3, 5, 7, 8, 10], 69, d)), t, dur: sd * 3, vol: .075, a: .01, det: 9, lpf: 3000, lpf2: 1800, vib: 12, vr: 5.5, rv: .3, dl: .5 }); }
  }
};
// ----- Serra Alta: heroic mountain rock, D major / B minor, 128 bpm
TRACKS.alps = {
  bpm: 128, sw: 0, dl: .75, bars: 8,
  root: [47, 43, 50, 45, 47, 43, 45, 50], q: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
  mel: [[5, -9, 7, 6], [7, -9, 9, 7], [9, -9, 11, 9], [8, 7, 6, 4], [5, -9, 7, 8], [9, -9, 8, 7], [6, -9, 8, 6], [7, -9, -9, -9]],
  play(s, bar, t, sd, sec) {
    const r = this.root[bar], ch = this.q[bar];
    if (s === 0 || s === 6 || s === 8 || (s === 10 && bar % 2)) kick(t, .85, 130);
    if (s === 4 || s === 12) snare(t, .34, .2);
    if (s % 2 === 0) hat(t, s === 14 ? .13 : .07, s === 14);
    if (s === 0 && bar % 4 === 0) crash(t, .12);
    if (bar === 7 && s >= 8 && s % 2 === 0) tom(t, [200, 160, 130, 100][(s - 8) >> 1], .45);
    if (s % 2 === 0) V({ f: mtof(r - 12), t, dur: sd * 1.5, vol: .27, lpf: 700, lpf2: 350, q: 2, a: .004 });
    if (s === 0 || s === 6 || s === 8 || s === 14 || (s % 4 === 0)) { const long = s === 0 || s === 8; [0, 7, 12].forEach(i => V({ f: mtof(r + i), t, dur: sd * (long ? 3.2 : 1.2), vol: .045, det: 10, lpf: 1700, lpf2: 700, rv: .1 })); }
    if (s === 0) ch.forEach(i => V({ f: mtof(r + 12 + i), t, dur: sd * 16, vol: .04, a: .4, rel: .5, det: 12, lpf: 2000, lpf2: 1400, rv: .45 }));
    if (sec >= 1 && s % 4 === 0) { const d = this.mel[bar][s >> 2]; if (d !== -9) V({ f: mtof(degNote([0, 2, 4, 5, 7, 9, 11], 62, d)), t, dur: sd * (bar === 7 ? 14 : 3.6), vol: .085, a: .04, det: 7, lpf: 2400, lpf2: 1500, vib: 14, vr: 5.2, rv: .35, dl: .25 }); }
  }
};
// ----- Vale Vermelho: sunset desert, E phrygian dominant, 102 bpm
TRACKS.desert = {
  bpm: 102, sw: 0, dl: .75, bars: 8,
  root: [40, 40, 41, 40, 40, 40, 41, 40],
  mel: [[7, 6, 5, -9, 4, 2, 1, 2], [1, 0, -9, 1, 2, -9, -9, -9], [4, -9, 5, 4, 2, 1, 2, -9], [1, 2, 1, 0, -9, -9, -9, -9], [7, 6, 5, -9, 6, 5, 4, 2], [4, 2, 1, -9, 2, 1, 0, -9], [5, 4, 2, 4, 5, -9, 6, 7], [8, -9, -9, 6, 5, 4, 2, 0]],
  play(s, bar, t, sd, sec) {
    const r = this.root[bar], PD = [0, 1, 4, 5, 7, 8, 10];
    if (s === 0 || s === 8) { kick(t, .6, 120); }
    const dar = { 0: 'D', 4: 'T', 6: 'T', 8: 'D', 10: 'D', 12: 'T', 2: 'k', 14: 'k' }[s];
    if (dar === 'D') tom(t, 105, .55, .26); else if (dar === 'T') { tom(t, 320, .3, .1); Nz(t, .04, .12, 'bandpass', 3200, 2); } else if (dar === 'k') tom(t, 430, .1, .06);
    shaker(t, .05 + (s % 4 === 2 ? .03 : 0));
    if (sec >= 2 && (s === 4 || s === 12)) clap(t, .13);
    if (s === 0) V({ f: mtof(r - 12), t, dur: sd * 16, vol: .16, a: .1, lpf: 220, rv: .1 });
    if ([0, 3, 6, 10].includes(s)) V({ type: 'triangle', f: mtof(r), t, dur: sd * 2, vol: .3, decay: 1, lpf: 500 });
    if (s === 0) [0, 7, 12].forEach(i => V({ type: 'triangle', f: mtof(r + 12 + i), t, dur: sd * 16, vol: .035, a: .6, rel: .6, det: 16, vib: 18, vr: 4.6, rv: .6 }));
    if (sec >= 1 && s % 2 === 0) { const d = this.mel[bar][s >> 1]; if (d !== -9) V({ f: mtof(degNote(PD, 64, d)), t, dur: sd * 3.2, vol: .12, decay: 1, a: .004, lpf: 2600, lpf2: 500, q: 3, rv: .3, dl: .5, bend: d % 2 ? 1 : 0 }); }
    if (sec >= 3 && s === 0) V({ type: 'sine', f: mtof(degNote(PD, 76, [4, 3, 2, 1][bar % 4])), t, dur: sd * 14, vol: .06, a: .25, rel: .5, vib: 22, vr: 5, rv: .6 });
  }
};
// ----- La Hoyada: Andean huayno, A minor pentatonic, 112 bpm
TRACKS.paz = {
  bpm: 112, sw: 0, dl: .75, bars: 8,
  root: [45, 43, 41, 40, 45, 43, 41, 40], q: [[0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
  mel: [[5, -9, 4, -9, 3, -9, 1, 3], [4, -9, 3, -9, 2, -9, 0, 2], [2, -9, 1, -9, 0, -9, 1, 2], [3, -9, -9, -9, 1, -9, 0, -9], [7, -9, 6, -9, 5, -9, 3, 5], [6, -9, 5, -9, 4, -9, 2, 4], [4, -9, 3, -9, 2, -9, 3, 4], [5, -9, -9, 3, 1, -9, 0, -9]],
  play(s, bar, t, sd, sec) {
    const r = this.root[bar], ch = this.q[bar], PN = [0, 3, 5, 7, 10];
    if (s === 0 || s === 8) tom(t, 78, .9, .3); if (s === 6 || s === 14) tom(t, 90, .45, .2);
    if (s === 4 || s === 12) { rim(t, .22); tom(t, 190, .2, .08); } if (s === 10) tom(t, 210, .1, .06);
    if (s % 2 === 0) shaker(t, s % 4 === 0 ? .09 : .06);
    if (s % 2 === 0) strum([r + 24 + ch[0], r + 24 + ch[1], r + 24 + ch[2], r + 36 + ch[0]].map(n => n > 88 ? n - 12 : n), t, sd * 1.8, .045, .011, s % 4 === 2, { type: 'square', lpf: 4200, lpf2: 900 });
    if (s === 0 || s === 8) V({ type: 'triangle', f: mtof(r - 12), t, dur: sd * 3, vol: .34, decay: 1, lpf: 420 });
    if (s === 6 || s === 14) V({ type: 'triangle', f: mtof(r - 5), t, dur: sd * 2, vol: .26, decay: 1, lpf: 420 });
    if (s === 0) ch.forEach(i => V({ type: 'sine', f: mtof(r + 24 + i), t, dur: sd * 16, vol: .03, a: .5, rel: .5, vib: 10, rv: .5 }));
    if (sec >= 1 && s % 2 === 0) { const d = this.mel[bar][s >> 1]; if (d !== -9) { const f = mtof(degNote(PN, 69 + (sec >= 2 ? 0 : -12), d + 2)); V({ type: 'sine', f, t, dur: sd * 2.8, vol: .11, a: .04, vib: 18, vr: 5.4, det: 5, rv: .45, dl: .3 }); Nz(t, .09, .06, 'bandpass', f * 2, 3, .3); } }
  }
};
// ----- Paris: swinging musette / electro-swing, F major, 120 bpm
TRACKS.paris = {
  bpm: 120, sw: .1, dl: .75, bars: 8,
  root: [41, 38, 43, 36, 41, 38, 43, 36], q: [[0, 4, 7], [0, 3, 7], [0, 3, 7], [0, 4, 7, 10], [0, 4, 7], [0, 4, 7, 10], [0, 3, 7], [0, 4, 7, 10]],
  mel: [[4, -9, 2, 4, 5, -9, 4, 2], [5, -9, 3, 5, 7, -9, 5, 3], [4, -9, 1, 2, 4, -9, 2, 1], [2, -9, 1, 0, -1, -9, 0, -9], [4, -9, 7, 5, 4, -9, 2, 4], [5, -9, 3, 2, 5, -9, 3, -9], [4, -9, 2, 1, 2, -9, 4, 5], [4, -9, 2, -9, 0, -9, -9, -9]],
  play(s, bar, t, sd, sec) {
    const r = this.root[bar], ch = this.q[bar], FM = [0, 2, 4, 5, 7, 9, 11];
    if (s === 0 || s === 8) kick(t, .5, 110, .16);
    if (s === 4 || s === 12) { Nz(t, .13, .13, 'bandpass', 3400, .6, .1); snare(t, .09, .1); }
    if (s % 4 === 0 || s % 4 === 2) hat(t, s % 4 === 0 ? .06 : .09);
    if (s % 4 === 0) { const w = [0, ch[1], 7, 9][s >> 2]; V({ type: 'triangle', f: mtof(r - 12 + w + (w > 9 ? -12 : 0)), t, dur: sd * 3.4, vol: .42, decay: 1, lpf: 520, a: .004 }); }
    if (s === 4 || s === 12 || (sec >= 1 && s === 14)) { const off = s === 14 ? 0 : 0; V({ type: 'sawtooth', f: mtof(r + 12 + ch[0] + off), t, dur: sd * 1.9, vol: .045, det: 16, lpf: 1800, vib: 25, vr: 6.2, rv: .15 }); [1, 2].forEach(k => V({ type: 'sawtooth', f: mtof(r + 12 + ch[k]), t, dur: sd * 1.9, vol: .045, det: 16, lpf: 1800, vib: 25, vr: 6.2, rv: .15 })); }
    if (s === 0 && bar % 2 === 0 && sec >= 2) ch.forEach(i => V({ type: 'sawtooth', f: mtof(r + 24 + i), t, dur: sd * 7, vol: .02, a: .2, det: 18, vib: 30, vr: 6.4, lpf: 1600, rv: .3 }));
    if (sec >= 1 && s % 2 === 0) { const d = this.mel[bar][s >> 1]; if (d !== -9) V({ type: 'square', f: mtof(degNote(FM, 72, d)), t, dur: sd * 1.8, vol: .06, a: .025, lpf: 2200, lpf2: 1500, vib: 20, vr: 5.8, rv: .25, dl: .22 }); }
    if (Math.random() < .12) Nz(t + Math.random() * sd, .012, .05, 'highpass', 4000);
  }
};
// ----- Havaí: island groove, C major, 100 bpm
TRACKS.hawaii = {
  bpm: 100, sw: .05, dl: .75, bars: 8,
  root: [48, 45, 41, 43, 48, 43, 41, 43], q: [[0, 4, 7], [0, 3, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7], [0, 4, 7]],
  mel: [[2, -9, 3, 2, 1, -9, 2, -9], [4, -9, 3, -9, 2, 1, 0, -9], [1, -9, 2, -9, 4, 3, -9, 2], [3, 2, 1, -9, 2, -9, -9, -9], [2, -9, 3, 4, 5, -9, 4, 3], [2, -9, 1, -9, 0, -9, 1, 2], [4, 3, -9, 2, 1, -9, 2, -9], [3, -9, 1, -9, 0, -9, -9, -9]],
  play(s, bar, t, sd, sec) {
    const r = this.root[bar], ch = this.q[bar], PC = [0, 2, 4, 7, 9];
    if (s === 0 || s === 8) kick(t, .62, 120, .18);
    if (s === 4 || s === 12) rim(t, .2);
    if (s === 3 || s === 6 || s === 10) tom(t, 330, .2, .12); if (s === 11 || s === 14) tom(t, 220, .22, .14);
    shaker(t, s % 2 ? .035 : .06);
    if ([0, 4, 6, 10, 12, 14].includes(s)) strum([r + 12 + ch[0], r + 12 + ch[1], r + 12 + ch[2], r + 24 + ch[0]], t, sd * 2.2, .075, .008, [6, 10, 14].includes(s), { type: 'triangle', lpf: 3600, lpf2: 900, rv: .18 });
    if (s === 0) V({ type: 'sine', f: mtof(r - 12), t, dur: sd * 3, vol: .42, decay: 1, a: .004 });
    if (s === 6) V({ type: 'sine', f: mtof(r - 5), t, dur: sd * 2, vol: .3, decay: 1 });
    if (s === 8) V({ type: 'sine', f: mtof(r - 12), t, dur: sd * 2, vol: .36, decay: 1 });
    if (s === 14) V({ type: 'sine', f: mtof(r), t, dur: sd * 2, vol: .26, decay: 1 });
    if (sec >= 1 && s % 2 === 0) { const d = this.mel[bar][s >> 1]; if (d !== -9) { const f = mtof(degNote(PC, 72, d)); [[1, .12], [2.01, .05], [3.9, .02]].forEach(([m, v]) => V({ type: 'sine', f: f * m, t, dur: .5 / m + .1, vol: v, decay: 1, a: .002, rv: .35, dl: .25 })); } }
    if (s === 0 && bar % 4 === 0 && sec >= 1) { const sw = AC.createBufferSource(); sw.buffer = noiseBuf; sw.loop = true; const fl = AC.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = .6; fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(1500, t + sd * 8); fl.frequency.linearRampToValueAtTime(300, t + sd * 16);
      const g = AC.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05, t + sd * 8); g.gain.linearRampToValueAtTime(.0001, t + sd * 16); sw.connect(fl); fl.connect(g); mOut(g, .3, 0); sw.start(t); sw.stop(t + sd * 16 + .1); }
  }
};
function setMusic(id) {
  curTrack = TRACKS[id] || TRACKS.city; mStep = 0;
  if (AC) { mNext = AC.currentTime + .15; if (mDly) mDly.delayTime.value = 60 / curTrack.bpm * curTrack.dl; }
}
function musicTick() {
  if (!AC || !curTrack) return;
  if (muted) { mNext = AC.currentTime + .1; return; }
  const tr = curTrack, sd = 60 / tr.bpm / 4;
  while (mNext < AC.currentTime + .2) {
    const s = mStep % 16, bar = Math.floor(mStep / 16) % tr.bars, sec = Math.min(3, Math.floor(mStep / (16 * tr.bars)) % 5);
    const secE = sec === 4 ? 3 : sec;
    tr.play(s, bar, mNext + (tr.sw && s % 4 === 2 ? tr.sw * sd * 4 : 0), sd, mStep < 16 * tr.bars ? 0 : mStep < 32 * tr.bars ? 1 : mStep < 48 * tr.bars ? 2 : 3);
    mNext += sd; mStep++;
    if (mStep >= 16 * tr.bars * 6) mStep = 16 * tr.bars * 2;   // after the build-up, keep looping the full arrangement
  }
}
function sfxHit(strength) {
  if (!AC) return;
  const t = AC.currentTime, v = clamp(strength, .12, .9);
  if (smp.impactBuf) {
    const sb = AC.createBufferSource(), sg = AC.createGain();
    sb.buffer = smp.impactBuf; sb.playbackRate.value = .85 + Math.random() * .3;
    sg.gain.setValueAtTime(v * .65, t); sg.gain.exponentialRampToValueAtTime(.001, t + .42);
    sb.connect(sg); sg.connect(master); sb.start(t);
  }
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 650;
  const g = AC.createGain(); g.gain.setValueAtTime(v * .4, t); g.gain.exponentialRampToValueAtTime(.0001, t + .26);
  s.connect(l); l.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + .28);
}
function sfxShift(up) {
  if (!AC || state === 'menu') return;
  const t = AC.currentTime;
  // Exhaust pop + turbo blow-off hiss on gear change
  const o = AC.createOscillator(), og = AC.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(up ? 115 : 150, t); o.frequency.exponentialRampToValueAtTime(38, t + .09);
  og.gain.setValueAtTime(.11, t); og.gain.exponentialRampToValueAtTime(.0001, t + .1);
  o.connect(og); og.connect(master); o.start(t); o.stop(t + .11);
  if (up && noiseBuf) {
    const ns = AC.createBufferSource(), bp = AC.createBiquadFilter(), ng = AC.createGain();
    ns.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.setValueAtTime(2900, t); bp.frequency.exponentialRampToValueAtTime(1400, t + .13); bp.Q.value = 3.5;
    ng.gain.setValueAtTime(.045, t); ng.gain.exponentialRampToValueAtTime(.0001, t + .14);
    ns.connect(bp); bp.connect(ng); ng.connect(master); ns.start(t, Math.random()); ns.stop(t + .15);
  }
}
function beep(f, d) {
  if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(); o.type = 'square'; o.frequency.value = f;
  const g = AC.createGain(); g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02);
}
function audioUpdate(rpm, thr, slip, gear, curb) {
  if (!AC) return;
  const t = AC.currentTime, inMenu = state === 'menu';
  const r = clamp(rpm || 0, 0, 1.05), th = clamp(thr || 0, 0, 1);
  if (gear && gear !== lastGearAudio) {
    if (lastGearAudio > 0) sfxShift(gear > lastGearAudio);
    lastGearAudio = gear;
  }
  // Multi-layer real engine samples crossfaded across RPM & throttle load
  if (smp.eng) {
    smp.eng.s.playbackRate.setTargetAtTime(.7 + r * 1.45, t, .04);
    const idleW = clamp(1.15 - r * .75, .2, 1);
    smp.eng.g.gain.setTargetAtTime(inMenu ? .04 : (.14 + .08 * (1 - th)) * idleW, t, .06);
  }
  if (smp.acc) {
    smp.acc.s.playbackRate.setTargetAtTime(.65 + r * 1.35 + th * .15, t, .04);
    const loadW = clamp(.2 + r * .65 + th * .45, 0, 1.15);
    smp.acc.g.gain.setTargetAtTime(inMenu ? .01 : .20 * loadW, t, .05);
  }
  if (smp.mot) {
    smp.mot.s.playbackRate.setTargetAtTime(.75 + r * 1.25, t, .05);
    smp.mot.g.gain.setTargetAtTime(inMenu ? .008 : .08 + .07 * r, t, .06);
  }
  // Sub-bass & harmonic body resonance
  const f = 38 + r * 128;
  eng.o1.frequency.setTargetAtTime(f, t, .04);
  eng.o2.frequency.setTargetAtTime(f * .5, t, .04);
  eng.o3.frequency.setTargetAtTime(f * 1.5, t, .04);
  eng.lp.frequency.setTargetAtTime(240 + r * 1350 + th * 650, t, .06);
  eng.g.gain.setTargetAtTime(inMenu ? .008 : .028 + .038 * th + .018 * r, t, .06);
  nit.g.gain.setTargetAtTime(player.nitroOn ? .18 : 0, t, .09);
  // Real tire screech sample + high-freq resonant layer
  const skAmt = slip > 3.2 ? clamp((slip - 3.2) * .045, 0, .26) : 0;
  if (smp.skid) {
    smp.skid.s.playbackRate.setTargetAtTime(.88 + clamp((slip - 3) * .025, 0, .35), t, .05);
    smp.skid.g.gain.setTargetAtTime(inMenu ? 0 : skAmt, t, .05);
  }
  squeal.g.gain.setTargetAtTime(inMenu ? 0 : skAmt * .22, t, .06);
  // Curb / off-road rumble vibration
  const cbAmt = (!inMenu && curb > 0) ? clamp(curb * .16, 0, .2) : 0;
  rumble.f.frequency.setTargetAtTime(75 + (player.speed || 0) * 1.4, t, .05);
  rumble.g.gain.setTargetAtTime(cbAmt, t, .04);
}

