'use strict';

/* ======================= race audio ======================= */
let AC = null, master, noiseBuf, musicGain, muted = false, mStep = 0, mNext = 0;
let engineBus, road, wind, nit, squeal, rumble, skid, impactBuf, lastGearAudio = 1;
const engines = {}, rivalVoices = [];
const levels = { engine: 84, rivals: 78, effects: 80, music: 55 };
const buses = {};
let previousMusic = levels.music;
const mixKey = 'midnight.circuit.mix.v1';

function updateMix(key, value) {
  levels[key] = value;
  const slider = $('mix-' + key);
  slider.value = value;
  slider.nextElementSibling.value = value + '%';
  if (key === 'music') {
    muted = !value;
    if (value) previousMusic = value;
  }
  if (buses[key]) buses[key].gain.setTargetAtTime(value / 100, AC.currentTime, .02);
}

function saveMix() {
  try { localStorage.setItem(mixKey, JSON.stringify({ ...levels, previousMusic })); } catch {}
}

function setupMix() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(mixKey)); } catch {}
  const valid = v => Number.isInteger(v) && v >= 0 && v <= 100;
  if (saved && valid(saved.previousMusic) && saved.previousMusic) previousMusic = saved.previousMusic;
  for (const key of Object.keys(levels)) {
    const slider = $('mix-' + key);
    updateMix(key, saved && valid(saved[key]) ? saved[key] : levels[key]);
    slider.addEventListener('input', () => {
      updateMix(key, slider.valueAsNumber);
      saveMix();
    });
  }
}

function toggleMusic() {
  updateMix('music', muted ? previousMusic : 0);
  saveMix();
  toast(muted ? 'Música desligada' : 'Música ligada');
}

// Peak firing frequency, exhaust mix, induction mix, filter ceiling and turbo vent.
// Same order as CAR_MODELS. These settings never feed back into acceleration.
const engineProfiles = [
  { peak: 390, body: .55, intake: .28, cutoff: 3900, turbo: .24 }, // GT Tuner
  { peak: 455, body: .30, intake: .41, cutoff: 4600, turbo: .12 }, // Cyber Hyper
  { peak: 530, body: .18, intake: .78, cutoff: 6400, turbo: 0 },   // Formula GT
  { peak: 310, body: .37, intake: .20, cutoff: 4300, turbo: .32 }, // Turbo Hatch
  { peak: 360, body: .91, intake: .09, cutoff: 3200, turbo: 0 },   // Interceptor
  { peak: 323, body: .80, intake: .12, cutoff: 2400, turbo: 0 }    // Street SUV
];

function audioLoop(buffer, type, hz, destination, pan = false) {
  const source = AC.createBufferSource(), filter = AC.createBiquadFilter(), gain = AC.createGain();
  source.buffer = buffer; source.loop = true;
  filter.type = type; filter.frequency.value = hz; filter.Q.value = .7;
  gain.gain.value = 0;
  const panner = pan && AC.createStereoPanner ? AC.createStereoPanner() : null;
  source.connect(filter); filter.connect(gain);
  if (panner) { gain.connect(panner); panner.connect(destination); }
  else gain.connect(destination);
  source.start(0, Math.random() * buffer.duration);
  return { level: gain.gain, rate: source.playbackRate, hz: filter.frequency, pan: panner && panner.pan };
}

function modulate(loop, volume, rate, hz, t, response = .05) {
  if (!loop) return;
  loop.level.setTargetAtTime(volume, t, response);
  loop.rate.setTargetAtTime(rate, t, .032);
  loop.hz.setTargetAtTime(hz, t, .055);
}

async function loadEngineLayer(name) {
  let buffer;
  try {
    const response = await fetch('assets/audio/powertrain/' + name + '.wav');
    if (!response.ok) throw Error(response.status);
    buffer = await AC.decodeAudioData(await response.arrayBuffer());
  } catch (err) {
    // The embedded samples also allow local previews without a web server.
    const key = name === 'idle' ? 'engine' : name === 'low' ? 'motor' : 'accelerate';
    if (name === 'load' || name === 'intake') return;
    decodeAudioAsset(AC, key, start);
    return;
  }
  start(buffer);

  function start(buf) {
    engines[name] = audioLoop(buf, 'lowpass', 2000, engineBus);
    if (name === 'exhaust') {
      for (let i = 0; i < AI_STYLE.length; i++) {
        rivalVoices.push(audioLoop(buf, 'lowpass', 1600, buses.rivals, true));
      }
    }
  }
}

function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = AC.createGain(); master.gain.value = .86;
  const limiter = AC.createDynamicsCompressor();
  limiter.threshold.value = -6; limiter.knee.value = 5; limiter.ratio.value = 10;
  limiter.attack.value = .003; limiter.release.value = .14;
  master.connect(limiter); limiter.connect(AC.destination);
  for (const key of Object.keys(levels)) {
    const bus = buses[key] = AC.createGain();
    bus.gain.value = levels[key] / 100;
    bus.connect(master);
  }
  engineBus = AC.createGain(); engineBus.connect(buses.engine);
  for (const name of ['idle', 'low', 'load', 'exhaust', 'intake']) loadEngineLayer(name);

  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  road = audioLoop(noiseBuf, 'bandpass', 400, buses.effects);
  wind = audioLoop(noiseBuf, 'lowpass', 700, buses.effects);
  nit = audioLoop(noiseBuf, 'bandpass', 1350, buses.effects);
  squeal = audioLoop(noiseBuf, 'bandpass', 2200, buses.effects);
  rumble = audioLoop(noiseBuf, 'lowpass', 140, buses.effects);
  decodeAudioAsset(AC, 'skid', buf => { skid = audioLoop(buf, 'bandpass', 2100, buses.effects); });
  decodeAudioAsset(AC, 'impact', buf => { impactBuf = buf; });

  musicInit(); if (!curTrack) curTrack = TRACKS.city; setMusic(circ.id);
  mNext = AC.currentTime + .1; setInterval(musicTick, 30);
}
/* ---------- music: one synthesized track per circuit ---------- */
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
const degNote = (sc, root, d) => { const L = sc.length, o = Math.floor(d / L); return root + sc[((d % L) + L) % L] + 12 * o; };
let mRev = null, mDly = null, curTrack = null;
function musicInit() {
  musicGain = AC.createGain(); musicGain.gain.value = .21;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 3.5; comp.attack.value = .008; comp.release.value = .2;
  musicGain.connect(comp); comp.connect(buses.music);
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
  if (impactBuf) {
    const sb = AC.createBufferSource(), sg = AC.createGain();
    sb.buffer = impactBuf; sb.playbackRate.value = .85 + Math.random() * .3;
    sg.gain.setValueAtTime(v * .65, t); sg.gain.exponentialRampToValueAtTime(.001, t + .42);
    sb.connect(sg); sg.connect(buses.effects); sb.start(t);
  }
  const s = AC.createBufferSource(); s.buffer = noiseBuf;
  const l = AC.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 650;
  const g = AC.createGain(); g.gain.setValueAtTime(v * .4, t); g.gain.exponentialRampToValueAtTime(.0001, t + .26);
  s.connect(l); l.connect(g); g.connect(buses.effects); s.start(t, Math.random()); s.stop(t + .28);
}
// Short filtered transients leave the sustained pitch to the engine loops.
function airBurst(t, start, end, duration, level) {
  const src = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = noiseBuf; bp.type = 'bandpass';
  bp.frequency.setValueAtTime(start, t); bp.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .006);
  g.gain.exponentialRampToValueAtTime(.0001, t + duration);
  src.connect(bp); bp.connect(g); g.connect(buses.engine); src.start(t, Math.random()); src.stop(t + duration);
}

function sfxShift(up, profile, throttle, t) {
  // Cut torque briefly, then bring it back. Downshifts get a throttle blip.
  const gain = engineBus.gain;
  gain.cancelScheduledValues(t);
  gain.setTargetAtTime(up ? .28 : 1.25, t, .012);
  gain.setTargetAtTime(1, t + (up ? .085 : .055), .036);
  airBurst(t, 410, 95, .115, .58);
  if (up && throttle) {
    airBurst(t + .045, 260, 85, .16, .65);
    if (profile.turbo) airBurst(t, 3600, 1050, .26, profile.turbo);
  }
}

function beep(f, d) {
  if (!AC) return;
  const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.19, t + .008);
  g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(buses.effects); o.start(t); o.stop(t + d + .02);
}

function updateRivalAudio(t, racing) {
  const sx = Math.sin(camYaw), sz = Math.cos(camYaw);
  for (let i = 0; i < rivalVoices.length; i++) {
    const a = ais[i], voice = rivalVoices[i];
    if (!a || !racing) { voice.level.setTargetAtTime(0, t, .07); continue; }
    const dx = a.x - player.x, dz = a.z - player.z, distance = Math.hypot(dx, dz, a.car.group.position.y - player.y);
    if (distance > 65) {
      voice.level.setTargetAtTime(0, t, .07);
      continue;
    }
    // In the chase camera +Z points ahead, so screen right is -X at yaw zero.
    const pan = (dz * sx - dx * sz) / Math.max(4, distance);
    const closing = ((player.vx - a.v * Math.sin(a.h)) * dx +
      (player.vz - a.v * Math.cos(a.h)) * dz) / Math.max(distance, 1);
    const doppler = clamp(343 / (343 - closing), .82, 1.23);
    const near = 1 / (1 + (distance / 10) ** 2);
    const profile = engineProfiles[a.car.modelIdx];
    let gear = 0;
    while (gear < GB.length && a.v > GB[gear]) gear++;
    const rpm = clamp(a.v / (GB[gear] || CRUISE_MAX), .24, 1);
    modulate(voice, near * (.05 + .18 * rpm), profile.peak * rpm * doppler / 253,
      600 + 2700 * near, t, .04);
    if (voice.pan) voice.pan.setTargetAtTime(pan * .9, t, .028);
  }
}

function audioUpdate(rpm, thr, slip, gear, curb) {
  if (!AC) return;
  const t = AC.currentTime, racing = state === 'race', grid = state === 'countdown';
  const model = engineProfiles[player.car.modelIdx];
  const throttle = racing ? thr : 0;
  if (racing && gear !== lastGearAudio) sfxShift(gear > lastGearAudio, model, throttle, t);
  lastGearAudio = gear;

  const r = grid ? .15 : Math.max(rpm, .32 * throttle);
  const hz = Math.max(53, model.peak * r);
  const volume = racing ? .44 + .33 * throttle : grid ? .39 : 0;
  const cutoff = 540 + model.cutoff * (.25 + .75 * throttle) * r;
  const pickup = sstep(63, 113, hz), power = sstep(130, 240, hz);
  const high = engines.intake ? model.intake * sstep(.42, .93, r) : 0;
  const body = !engines.load ? 1 : !engines.exhaust ? 0 : model.body;
  const loaded = volume * Math.sqrt(power);
  modulate(engines.idle, volume * .88 * Math.sqrt(1 - pickup), hz / 53, 1200, t);
  modulate(engines.low, volume * Math.sqrt(pickup * (1 - power)), hz / 110, cutoff, t);
  modulate(engines.load, loaded * Math.sqrt((1 - body) * (1 - high)), hz / 234, cutoff, t);
  modulate(engines.exhaust, loaded * Math.sqrt(body * (1 - high)), hz / 253, cutoff, t);
  modulate(engines.intake, loaded * Math.sqrt(high) * (.45 + .46 * throttle), hz / 372.5, cutoff, t);
  updateRivalAudio(t, racing);

  const speed = racing ? player.speed : 0, pace = clamp(speed / CRUISE_MAX, 0, 1.2);
  const gravel = Math.abs(player.lat) > CURB_MAX && curb > 0;
  const boost = racing && player.nitroOn;
  modulate(road, (.08 + (gravel ? .17 : 0)) * pace, 1, gravel ? 1250 : 420 + 360 * pace, t);
  modulate(wind, .19 * pace * pace, 1, 360 + 710 * pace, t, .14);
  modulate(nit, boost ? .22 : 0, 1, 1100 + 900 * pace, t, .085);
  modulate(rumble, curb * .75 * sstep(0, 16, speed), 1, 85 + speed * 2, t, .025);
  const scrub = gravel ? 0 : sstep(2.7, 10, slip) * sstep(3, 14, speed);
  modulate(skid, .31 * scrub, .84 + .28 * scrub, 1700 + scrub * 700, t);
  modulate(squeal, .09 * scrub, 1, 1550 + scrub * 700, t);
}
