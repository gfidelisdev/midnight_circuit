# Midnight Circuit Blueprint

## System Overview

**Midnight Circuit** is a zero-build, browser-based 3D street-racing game built on Three.js r128. The application renders a full-bleed WebGL canvas (`#gl`) with post-processing (`EffectComposer`, `UnrealBloomPass`, custom ACES/chromatic-aberration/radial-blur/vignette shader, optional `FXAAShader`), procedural Web Audio synthesis and soundtrack sequencing, 6 selectable circuits (`city`, `alps`, `desert`, `paz`, `paris`, `hawaii`), 6 selectable vehicle models, and 5 AI rivals across 3-lap races.

Runtime code is organized as classic browser `<script>` tags loaded sequentially by [index.html](./index.html) into shared global scope, with binary vehicle/building/audio assets embedded in `js/assets.js` (sourced from CC0 assets cataloged under `assets/`).

## Local Interface & Invariants

- **Entry point (`[index.html]`)**:
  - **External CDN dependencies**: Loads Google Fonts (`Russo One`, `Rajdhani`), Three.js r128 (`cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`), and Three.js r128 post-processing shaders/passes (`CopyShader`, `LuminosityHighPassShader`, `FXAAShader`, `EffectComposer`, `RenderPass`, `ShaderPass`, `MaskPass`, `UnrealBloomPass` from `cdn.jsdelivr.net`).
  - **Script load order invariant**: Loads core scripts in strict dependency order: `js/constants.js` -> `js/assets.js` -> `js/audio.js` -> `js/particles.js` -> `js/tracks.js` -> `js/scenery.js` -> `js/vehicles.js` -> `js/mechanics.js` -> `js/main.js`. Reordering breaks global symbol initialization.
  - **DOM contract**: Exposes required element IDs consumed by `js/` modules: `#gl` (WebGL canvas), `#hud` (`#pos`, `#lap`, `#time`, `#best`, `#map`, `#gear`, `#spd`, `#tach`, `#nbar`, `#nfill`, `#pauseBtn`, `#banner`, `#toast`), `#menu` (`#circuits`, `#models`, `#swatches`, `#start`), `#result` (`#rTitle`, `#rTime`, `#rBest`, `#again`, `#toMenu`), `#pause` (`#resume`, `#restart`, `#quit`), `#touch` (pointer buttons with `data-k` attributes `l`, `r`, `hand`, `brk`, `nit`), and `#err` (`#errMsg`).

## Subdirectories & System Boundaries

- `js`: [js/README.md](./js/README.md) — Core game engine: shared constants/math/PRNG, embedded base64 CC0 asset decoders, Web Audio synth and procedural music sequencer, particle/speed-line pools, spline track geometry and queries, per-circuit scenery builders, vehicle assembly, race physics/AI/HUD/camera/input, and the WebGL/post-processing main loop.
- `assets`: [assets/CREDITS.md](./assets/CREDITS.md) — Source CC0 binary assets (`audio/*.ogg`, `buildings/*.glb`, `buildings/*.png`, `vehicles/*.glb`, `vehicles/*.png`) and attribution credits (no executable source code; runtime uses the pre-bundled base64 data in `js/assets.js`).

## Global Invariants

- **Global script scope & `window.THREE` guard**: All runtime scripts share a single browser global namespace and require `window.THREE` to be loaded prior to `js/constants.js`; missing Three.js invokes `fatal()` and halts UI startup.
- **Track resolution & spatial coupling**: Every circuit is sampled into `M = 640` uniform closed-loop spline segments (`LIMIT = 8.3 < HALF = 9 < CURB_MAX = 10.2 < OFFROAD_MAX = 14.8`). Paris bridge walls (`[352..394]`, `[606..639, 0..8]`) and Louvre cobblestone ranges (`[548..576]`/`577`) are coupled to `M = 640`.
- **Single-threaded scratch object reuse**: `frameAt()` (`_f`) and `terrainH()` (`_t`) reuse module-level mutable result objects; callers must read fields immediately before invoking either helper again.
- **Deterministic circuit rebuilds**: Switching circuits resets PRNG `seed = 20261020`, clears `worldAnim`, disposes all geometries/materials/textures in `world` except shared `glowTex`, and rebuilds track, environment, lighting, sky, road, scenery, minimap, and 6-car starting grid.
- **Bounded GPU & memory pools**: Particle emission uses a fixed 500-slot ring buffer, speed lines use 48 peripheral segments, and all scenery `InstancedMesh` builders enforce explicit capacity guards before matrix/color writes.
- **Adaptive frame quality**: The main loop clamps `dt <= 0.05s` and automatically disables bloom, then drops `pixelRatio` to `1`, if 3-second average FPS falls below `26` during active gameplay.

## Global Side Effects

- **WebGL & DOM**: Creates a `THREE.WebGLRenderer` bound to `#gl`, allocates offscreen `<canvas>` textures, mutates HUD/menu/pause/result/error DOM nodes, and registers global `keydown`, `keyup`, `blur`, `resize`, and touch/pointer listeners.
- **Web Audio & timers**: Lazily opens a browser `AudioContext` on race start, runs a continuous 30ms `setInterval(musicTick, 30)` music sequencer, and schedules UI/circuit-switch `setTimeout` callbacks.
- **Global debug handle**: Exposes `window.__mc` for inspection, camera override, and simulation stepping.
- **External network requests**: Opening [index.html](./index.html) fetches Three.js r128 libraries and Google Fonts from external CDNs.

## System Verification

- Run: `<test-command>` (no automated test suite manifest found; serve or open [index.html](./index.html) in a WebGL-capable browser).

## Race simulation checks

Run `node tests/race.cjs /path/to/three.min.js` with a local copy of Three.js r128. With `three@0.128.0` already installed, run `node tests/race.cjs`. This headless check exercises the six circuits, lapped and moving traffic, acceleration at different frame rates, braking, reverse, nitro depletion, drift recovery and bumper contact. It does not measure rendering performance.

See [visual asset candidates](assets/CANDIDATOS.md) for the next scenery pass.
