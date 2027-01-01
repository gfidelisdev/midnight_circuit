# Midnight Circuit Core Scripts (`js/`)

## Overview

The `js/` package implements the entire client-side runtime for **Midnight Circuit**, a Three.js r128 3D arcade street-racing game. All nine files are loaded as classic browser scripts in a fixed global scope by [index.html](../index.html) (no ES module bundler), sharing top-level `const`/`let`/`function` declarations in strict load order:

1. `constants.js` — math utilities, deterministic PRNG, track/race constants, car/paint presets, and shared texture/shader helpers.
2. `assets.js` — embedded base64 CC0 audio, vehicle mesh, and building mesh bundle with decoders.
3. `audio.js` — Web Audio engine/SFX synthesizer, sample playback, and per-circuit 16th-note procedural music sequencer.
4. `particles.js` — fixed-capacity ring-buffer particle system and camera-space speed lines.
5. `tracks.js` — closed-loop Catmull-Rom spline track data, spatial queries, road/curb/gantry geometry, and streetlamps.
6. `scenery.js` — PMREM environment maps, procedural skies, terrain heightfield, and per-circuit world builders (`city`, `alps`, `desert`, `paz`, `paris`, `hawaii`).
7. `vehicles.js` — cached vehicle mesh assembly, decal canvas rendering, lighting/underglow, and player style/model selectors.
8. `mechanics.js` — race state machine, 6-car grid placement, player physics, 3-zone off-road containment, AI rivals, minimap, HUD, chase/orbit camera, and keyboard/touch input.
9. `main.js` — WebGL renderer, `EffectComposer` post-processing pipeline, `requestAnimationFrame` loop, world lifecycle, circuit switching, and `window.__mc` debug API.

## Interface

### `constants.js`
- `[constants.js:$]` — `document.getElementById(id)` wrapper.
- `[constants.js:clamp]`, `[constants.js:lerp]`, `[constants.js:wrapAng]`, `[constants.js:sstep]` — scalar and angle math helpers.
- `[constants.js:seed]`, `[constants.js:srnd]` — mutable global PRNG seed (initial `20261020`) and Park-Miller LCG returning `(0, 1)`.
- `[constants.js:fatal]` — writes error text to `#errMsg` and displays `#err`.
- `[constants.js:M]` (`640`), `[constants.js:HALF]` (`9`), `[constants.js:LIMIT]` (`8.3`), `[constants.js:CURB_MAX]` (`10.2`), `[constants.js:OFFROAD_MAX]` (`14.8`), `[constants.js:LAPS]` (`3`), `[constants.js:NCARS]` (`6`) — track geometry and race rule constants.
- `[constants.js:PAINTS]`, `[constants.js:CAR_MODELS]`, `[constants.js:AI_STYLE]`, `[constants.js:GB]` — 4 player paint presets, 6 vehicle model definitions, 5 AI style configs, and 5 gear-shift speed thresholds (`[12, 23, 33, 43, 52]`).
- `[constants.js:hexCss]`, `[constants.js:fmt]` — hex color (`#rrggbb`) and lap-time (`m:ss.cc`) formatters.
- `[constants.js:canvasTex]`, `[constants.js:addDetail]`, `[constants.js:glowK]`, `[constants.js:glowTex]` — 2D canvas `THREE.CanvasTexture` factory, world-space procedural detail shader patcher (`onBeforeCompile`), global glow multiplier, and shared 128x128 radial glow texture.

### `assets.js`
- `[assets.js:ASSETS]` — embedded base64 CC0 dictionary:
  - `ASSETS.audio`: `engine`, `accelerate`, `motor`, `skid`, `impact`.
  - `ASSETS.vehicles`: 6 models (`sedan-sports`, `race-future`, `race`, `hatchback-sports`, `police`, `suv-luxury`).
  - `ASSETS.buildings`: 20 building meshes (`sky0`–`sky4`, `com0`–`com4`, `sub0`–`sub3`, `ind0`–`ind1`, `tow0`–`tow3`).
- `[assets.js:_b64ToBytes]` — decodes a base64 string into `Uint8Array`.
- `[assets.js:decodeAudioAsset]` — decodes `ASSETS.audio[key]` via `AudioContext.decodeAudioData` and invokes `cb(buf)`.
- `[assets.js:decodePartGeo]` — decodes quantized base64 geometry (`n`, `p`, `nr`, optional `c`, optional `u`) into a `THREE.BufferGeometry`.
- `[assets.js:_bldGeoCache]`, `[assets.js:assetBldGeo]` — geometry cache and cloning accessor for `ASSETS.buildings[key]` (scale `16000`, unit box fallback).

### `audio.js`
- `[audio.js:AC]`, `[audio.js:master]`, `[audio.js:eng]`, `[audio.js:nit]`, `[audio.js:squeal]`, `[audio.js:rumble]`, `[audio.js:noiseBuf]`, `[audio.js:musicGain]`, `[audio.js:mRev]`, `[audio.js:mDly]` — global Web Audio context, buses, synth/noise loops, and effects nodes.
- `[audio.js:muted]`, `[audio.js:mStep]`, `[audio.js:mNext]`, `[audio.js:smp]`, `[audio.js:lastGearAudio]`, `[audio.js:shiftDip]`, `[audio.js:curTrack]`, `[audio.js:TRACKS]` — audio state, decoded sample slots, and 6 per-circuit procedural music definitions (`city`, `alps`, `desert`, `paz`, `paris`, `hawaii`).
- `[audio.js:initAudio]`, `[audio.js:musicInit]`, `[audio.js:setMusic]`, `[audio.js:musicTick]`, `[audio.js:audioUpdate]` — audio bootstrap, circuit soundtrack switcher, 0.2s lookahead sequencer tick, and per-frame engine/skid/nitro/rumble updater.
- `[audio.js:makeDriveCurve]`, `[audio.js:mtof]`, `[audio.js:degNote]`, `[audio.js:mOut]`, `[audio.js:V]`, `[audio.js:Nz]`, `[audio.js:kick]`, `[audio.js:tom]`, `[audio.js:snare]`, `[audio.js:clap]`, `[audio.js:hat]`, `[audio.js:rim]`, `[audio.js:shaker]`, `[audio.js:crash]`, `[audio.js:pluck]`, `[audio.js:strum]` — synthesis primitives and percussion/melodic voices.
- `[audio.js:sfxHit]`, `[audio.js:sfxShift]`, `[audio.js:beep]` — collision, gear-shift, and countdown/UI sound effects.

### `particles.js`
- `[particles.js:PN]` (`500`), `[particles.js:pPos]`, `[particles.js:pCol]`, `[particles.js:pSize]`, `[particles.js:pVel]`, `[particles.js:pBase]`, `[particles.js:pLife]`, `[particles.js:pMax]`, `[particles.js:pGrow]`, `[particles.js:pS0]`, `[particles.js:pHead]`, `[particles.js:pGeo]`, `[particles.js:pMesh]` — ring-buffer particle pool and additive `THREE.Points` mesh.
- `[particles.js:SL]` (`48`), `[particles.js:slData]`, `[particles.js:slGeo]`, `[particles.js:slPos]`, `[particles.js:slMat]`, `[particles.js:slMesh]` — camera-space speed-line `THREE.LineSegments` pool.
- `[particles.js:initParticles]`, `[particles.js:emit]`, `[particles.js:updateParticles]`, `[particles.js:resetLine]`, `[particles.js:updateSpeedLines]` — scene attachment, emission, and per-frame updates.

### `tracks.js`
- `[tracks.js:px]`, `[tracks.js:pz]`, `[tracks.js:tx]`, `[tracks.js:tz]`, `[tracks.js:nx]`, `[tracks.js:nz]`, `[tracks.js:curv]`, `[tracks.js:elev]`, `[tracks.js:slope]`, `[tracks.js:segLen]`, `[tracks.js:trackLen]` — sampled track geometry `Float32Array(M)` buffers and arc-length scalars.
- `[tracks.js:CIRCUITS]`, `[tracks.js:circ]`, `[tracks.js:harmShape]`, `[tracks.js:PAZ_PTS]`, `[tracks.js:PARIS_PTS]`, `[tracks.js:HW_PTS]` — circuit registry (`city`, `alps`, `desert`, `paz`, `paris`, `hawaii`), active circuit reference, and control-point definitions.
- `[tracks.js:hwCx]`, `[tracks.js:hwCz]`, `[tracks.js:hwRin]`, `[tracks.js:hwR]` — Hawaii radial layout globals populated during terrain build.
- `[tracks.js:buildTrackData]`, `[tracks.js:sIdx]`, `[tracks.js:_f]`, `[tracks.js:frameAt]`, `[tracks.js:heightAt]`, `[tracks.js:slopeAt]` — spline sampling and track-frame interpolation.
- `[tracks.js:isBridgeWall]`, `[tracks.js:bridgeWallLat]`, `[tracks.js:isCobbleZone]` — Paris bridge wall and cobblestone zone queries.
- `[tracks.js:nearest]`, `[tracks.js:nearestFast]`, `[tracks.js:nearestFull]`, `[tracks.js:pointInTrack]` — spatial track queries.
- `[tracks.js:ribbon]`, `[tracks.js:buildRoad]`, `[tracks.js:buildLamps]` — road, curb, apron, start gantry, and streetlamp builders.

### `scenery.js`
- `[scenery.js:SUN]`, `[scenery.js:makeEnv]`, `[scenery.js:makeEnvNight]`, `[scenery.js:buildSky]`, `[scenery.js:buildSkyDesert]`, `[scenery.js:buildSkyNight]` — PMREM environment maps and procedural sky domes.
- `[scenery.js:SIGNS]`, `[scenery.js:signTex]`, `[scenery.js:windowTex]`, `[scenery.js:bldGeo]`, `[scenery.js:ribbonRange]`, `[scenery.js:cityFacadeMat]`, `[scenery.js:buildCity]` — night-city scenery across 8 track zones (instanced buildings, neon signs, harbor, arena, viaduct, monorail, ferris wheel, blimps, rain).
- `[scenery.js:hash2]`, `[scenery.js:vnoise]`, `[scenery.js:fbm]`, `[scenery.js:_t]`, `[scenery.js:terrainH]`, `[scenery.js:detailTex]`, `[scenery.js:buildMountains]` — procedural noise, per-circuit terrain heightfield, and main non-city scenery dispatcher.
- `[scenery.js:buildHawaiiProps]`, `[scenery.js:buildHawaiiExtras]` — coastal Hawaii sea, palms, lava vents, resort/village, lighthouse, boats, waterfall, and rainbow.
- `[scenery.js:PR]`, `[scenery.js:ISL]`, `[scenery.js:PL]`, `[scenery.js:riverX]`, `[scenery.js:riverHW]`, `[scenery.js:nearRiver]`, `[scenery.js:parisLayout]`, `[scenery.js:buildParisProps]` — Paris Seine geometry, landmark anchors, Haussmann facades, bridges, Louvre cobblestones, boats, and street furniture.
- `[scenery.js:buildPazProps]`, `[scenery.js:buildDesertProps]`, `[scenery.js:buildAlpsExtras]`, `[scenery.js:buildDesertExtras]` — La Hoyada (Andean city + 3 cable-car lines), Desert (cacti, ghost town, pump jacks, freight train, tumbleweeds), and Alps (village, ski lift, turbines, snowfall, avalanche racks) builders.
- `[scenery.js:makeKit]`, `[scenery.js:buildChevrons]`, `[scenery.js:buildBirds]`, `[scenery.js:buildTrain]`, `[scenery.js:buildRails]` — shared instancing kit and reusable chevron, bird flock, rail, and animated train builders.

### `vehicles.js`
- `[vehicles.js:CG]`, `[vehicles.js:playerModelIdx]`, `[vehicles.js:carGeos]` — cached car bodies, shared radial tyres, split-spoke wheels, rotors and active player model index.
- `[vehicles.js:darkMat]`, `[vehicles.js:tyreMat]`, `[vehicles.js:rimMat]`, `[vehicles.js:discMat]`, `[vehicles.js:glassMat]`, `[vehicles.js:lampMat]`, `[vehicles.js:flameMat]`, `[vehicles.js:blobTex]`, `[vehicles.js:blobMat]` — shared vehicle materials and shadow blob texture.
- `[vehicles.js:drawDecals]`, `[vehicles.js:populateCarModel]`, `[vehicles.js:buildCar]`, `[vehicles.js:brakeLights]`, `[vehicles.js:setPlayerStyle]`, `[vehicles.js:setPlayerModel]` — car construction, dynamic decal painting, brake-light toggling, and menu style/model switching.

- `setCarLighting` builds one prefiltered environment for all cars on circuit change and releases the previous render target. The headlight pools use a shared texture.
- `updateSuspension` animates pitch, roll and curb travel on the body. Wheel hubs stay in vehicle space. Run `node tests/vehicles.cjs /path/to/three.min.js` with Three.js r128 for geometry and motion checks.

### `mechanics.js`
- `[mechanics.js:state]`, `[mechanics.js:raceT]`, `[mechanics.js:lapStart]`, `[mechanics.js:countT]`, `[mechanics.js:goT]`, `[mechanics.js:shake]`, `[mechanics.js:camYaw]`, `[mechanics.js:bannerT]`, `[mechanics.js:prePause]`, `[mechanics.js:paintIdx]` — race state machine (`'menu' | 'countdown' | 'race' | 'paused' | 'finished'`) and timers.
- `[mechanics.js:player]`, `[mechanics.js:ais]`, `[mechanics.js:lapTimes]`, `[mechanics.js:finishOrder]` — player, 5 AI rivals, and race timing/ranking state.
- `[mechanics.js:placeOnGrid]`, `[mechanics.js:updateAIVisual]`, `[mechanics.js:aiProgress]`, `[mechanics.js:playerProgress]`, `[mechanics.js:updateAI]` — grid setup, braking profiles, passing and traffic control. `planCircuit` prepares the racing line and corner speeds at grid setup.
- `[mechanics.js:keys]`, `[mechanics.js:touch]`, `[mechanics.js:isTouch]`, `[mechanics.js:readInput]`, `[mechanics.js:autopilot]`, `[mechanics.js:resetToTrack]`, `[mechanics.js:updatePlayer]`, `[mechanics.js:finishRace]` — input handling, player vehicle dynamics, off-road containment, collisions, and lap/finish logic.
- `[mechanics.js:tach]`, `[mechanics.js:tachEls]`, `[mechanics.js:toastT]`, `[mechanics.js:toast]`, `[mechanics.js:banner]`, `[mechanics.js:gearNow]`, `[mechanics.js:gearInfo]`, `[mechanics.js:map]`, `[mechanics.js:mctx]`, `[mechanics.js:mapBase]`, `[mechanics.js:mb]`, `[mechanics.js:buildMap]`, `[mechanics.js:mp]`, `[mechanics.js:drawMap]`, `[mechanics.js:hudT]`, `[mechanics.js:lastSpd]`, `[mechanics.js:lastPos]`, `[mechanics.js:lastRpm]`, `[mechanics.js:updateHUD]` — HUD, tachometer, minimap, banners, and toasts.
- `[mechanics.js:orbit]`, `[mechanics.js:fov]`, `[mechanics.js:camOv]`, `[mechanics.js:updateCamera]`, `[mechanics.js:updateCameraBase]` — menu orbit and chase camera controllers.
- `[mechanics.js:startRace]`, `[mechanics.js:setupTouch]`, `[mechanics.js:togglePause]`, `[mechanics.js:toMenu]` — race lifecycle and pause/menu transitions.

### `main.js`
- `[main.js:renderer]`, `[main.js:pixelRatio]`, `[main.js:scene]`, `[main.js:camera]`, `[main.js:world]`, `[main.js:worldAnim]`, `[main.js:hemi]`, `[main.js:dirL]`, `[main.js:sunVec]`, `[main.js:useShadows]` — core Three.js scene, lighting, and world animation registry.
- `[main.js:composer]`, `[main.js:bloom]`, `[main.js:finalPass]`, `[main.js:fxaaPass]`, `[main.js:useBloom]`, `[main.js:setupComposer]`, `[main.js:resize]`, `[main.js:toggleBloom]` — post-processing pipeline (`RenderPass`, `UnrealBloomPass`, custom ACES/aberration/vignette `ShaderPass`, optional `FXAAShader`).
- `[main.js:last]`, `[main.js:fpsAcc]`, `[main.js:fpsN]`, `[main.js:fpsT]`, `[main.js:update]`, `[main.js:renderNow]`, `[main.js:frame]` — main simulation tick, rendering dispatch, and adaptive quality monitor.
- `[main.js:clearWorld]`, `[main.js:applyLighting]`, `[main.js:buildWorld]`, `[main.js:selectCircuit]`, `[main.js:init]` — circuit teardown/rebuild and application bootstrap.
- `[main.js:window.__mc]` — debug/inspection handle exposing `PL`, `update`, `renderNow`, `setCam`, `scene`, `camera`, `buildWorld`, `elev`, `slope`, `keys`, `player`, `ais`, `state`, `M`, `curv`, `segLen`, `trackLen`, `startRace`, `px`, `pz`, `tx`, `tz`, and `lapTimes`.

## Invariants

- **Three.js prerequisite & script order**: `[constants.js:window.THREE]` requires `window.THREE` to be loaded before execution; scripts rely on classic global scope in the order declared by [index.html](../index.html).
- **Track lateral zone ordering**: `[constants.js:LIMIT]` (`8.3`) `< [constants.js:HALF]` (`9`) `< [constants.js:CURB_MAX]` (`10.2`) `< [constants.js:OFFROAD_MAX]` (`14.8`). `[mechanics.js:updatePlayer]` enforces 3-zone off-road containment and repositions the player to `side * (HALF - 2.6)` after `offRoadT > 2.3` while racing.
- **Fixed track sample count (`M = 640`)**: `[tracks.js:buildTrackData]` always samples `M` uniform closed-loop segments (`segLen = trackLen / M`, right-hand normal `nx = tz, nz = -tx`). Paris bridge walls (`[352..394]`, `[606..M-1, 0..8]`) and Louvre cobblestone ranges (`[548..576]` in `[tracks.js:isCobbleZone]` / `548..577` in `[scenery.js:buildParisProps]`) assume `M = 640`.
- **Shared mutable scratch returns**: `[tracks.js:frameAt]` mutates and returns singleton `_f`, and `[scenery.js:terrainH]` mutates and returns singleton `_t`; callers must consume returned fields before calling either function again.
- **Circuit-specific initialization order**: `[scenery.js:terrainH]` requires `hwCx`/`hwCz`/`hwRin` (under `circ.hawaii`) and `parisLayout()` / `PL` (under `circ.paris`) to be initialized by `[scenery.js:buildMountains]` before sampling.
- **Deterministic world builds**: `[main.js:buildWorld]` resets `[constants.js:seed]` to `20261020` and empties `[main.js:worldAnim]` before constructing a circuit. `[main.js:clearWorld]` explicitly preserves `[constants.js:glowTex]` from disposal.
- **InstancedMesh capacity guards**: All instanced scenery builders (`[scenery.js:buildCity]`, `[scenery.js:buildHawaiiExtras]`, `[scenery.js:buildParisProps]`, `[scenery.js:buildPazProps]`, `[scenery.js:makeKit]`) guard writes against `instanceMatrix.count`, set `frustumCulled = false`, and set `mesh.count = mesh.n` after population.
- **Asset decoding & cache protection**: `[assets.js:decodePartGeo]` decodes quantized Int16 positions (divided by `scalePos || 4000`) and Uint8 normals mapped `[0, 255] -> [-1, 1]`. `[assets.js:assetBldGeo]` always returns `.clone()` of cached `_bldGeoCache[key]`.
- **Vehicle & grid invariants**: `[constants.js:NCARS]` (`6`) equals 1 player + 5 `AI_STYLE` entries. `[vehicles.js:buildCar]` sets `car.group.rotation.order = 'YXZ'` and attaches `PointLight`, `SpotLight`, and flames only for `isPlayer`. `[mechanics.js:placeOnGrid]` places AI in slots `0..4`, player in slot `5`, all starting at `lap = -1`.
- **Player, AI & gear bounds**: `[mechanics.js:updatePlayer]` caps forward speed at `62` (`75.64` with nitro), clamps `nitro` to `[0, 1]`, and triggers rival separation at planar distance `< 2.7`. `[mechanics.js:gearInfo]` clamps gears to `1..6` with `4 m/s` downshift hysteresis and `rpm` to `[0.2, 1]`. `[mechanics.js:togglePause]` only pauses from `'race'` or `'countdown'`.
- **Frame timing & adaptive quality**: `[main.js:frame]` clamps `dt <= 0.05s` and skips rendering when `window.__pause` is truthy. `[main.js:pixelRatio]` starts capped at `1.5` and downgrades bloom first, then `pixelRatio` to `1`, if 3-second average FPS drops below `26` outside `'menu'`.
- **Audio idempotency & loop bounds**: `[audio.js:initAudio]` is idempotent on `AC` (resuming if suspended). `[audio.js:musicTick]` loops full arrangement by resetting `mStep` from `16 * tr.bars * 6` to `16 * tr.bars * 2`.
- **Particle ring buffer**: `[particles.js:emit]` overwrites oldest entries in a fixed `PN = 500` ring buffer via `pHead = (pHead + 1) % PN`.

## Side Effects

- **Top-level script initialization**:
  - `[constants.js:window.THREE]` calls `fatal()` (mutating `#errMsg`/`#err`) if Three.js is missing; `[constants.js:glowTex]` creates an offscreen `<canvas>` texture.
  - `[particles.js:pMesh]` allocates typed arrays and Three.js geometries/materials/meshes at load.
  - `[vehicles.js:blobTex]` allocates a 64x64 canvas texture and 8 global `THREE.Material` instances at load.
  - `[mechanics.js:keydown]` registers `keydown`, `keyup`, and `blur` listeners; `[mechanics.js:tach]` appends 24 `<i>` nodes to `#tach`; `[mechanics.js:setupTouch]` binds touch/pointer listeners and adds `body.touch` on coarse-pointer devices.
  - `[main.js:renderer]` creates `THREE.WebGLRenderer` on `#gl` and populates `scene`; IIFEs populate `#swatches`, `#models`, `#circuits` and attach click handlers; `[main.js:window.__mc]` attaches global debug API and schedules `init()` after `document.fonts.ready` or a 1500ms timeout.
- **Scene & GPU memory mutations**: `[tracks.js:buildRoad]`, `[tracks.js:buildLamps]`, and all `scenery.js` builders add meshes, instanced meshes, lights, and sprites to `world`, push per-frame callbacks onto `worldAnim`, assign `scene.environment` via `THREE.PMREMGenerator`, and allocate offscreen `<canvas>` textures. `[main.js:clearWorld]` disposes geometries, materials, and non-shared textures when switching circuits.
- **Web Audio & timers**: `[audio.js:initAudio]` opens an `AudioContext` connected to `AC.destination`, starts continuous oscillators/noise sources, asynchronously decodes 5 embedded audio assets into `smp`, and starts an uncanceled `setInterval(musicTick, 30)`. `[mechanics.js:finishRace]` schedules a 1400ms `setTimeout` for `#result`; `[main.js:selectCircuit]` schedules a 40ms `setTimeout` for `buildWorld`.
- **DOM & canvas updates**: `[mechanics.js:updateHUD]`, `[mechanics.js:startRace]`, `[mechanics.js:togglePause]`, `[mechanics.js:toMenu]`, `[vehicles.js:setPlayerStyle]`, `[vehicles.js:setPlayerModel]`, and `[main.js:buildWorld]` mutate HUD/overlay text, `hidden` flags, `aria-checked` attributes, and `#map` 2D canvas pixels.
- **Global PRNG progression**: `[constants.js:srnd]` mutates global `seed` across road, terrain, texture, and scenery builders.

## Verification

- Run: `<test-command>` (no automated test suite manifest found; verify interactively by opening [index.html](../index.html) in a WebGL-capable browser).
