# V7.1 Cinema Direction, Zero-Treadmill Motion & Pre-Render Compliance Standards
*(Distilled from `felt-brick-diorama-lab` V7.1 and fused natively into `aura/cinema_camera.js`, `aura/cinema_acting.js`, and `aura/audit_cinema.mjs`!)*

---

## 1. Zero-Treadmill Law (`ERR-14`) — NEVER Freeze or Run In Place!
Characters standing motionless or pumping their legs while stationary destroys cinematic credibility immediately.
- **Humanoids (`aura/cinema_acting.js` -> `evaluatePathWalk` + `poseAuraWalker`):**
  - Drive every walk/sprint through `evaluatePathWalk(waypoints, ts, { strideLength: N.step })` using a **C1-smooth trapezoidal velocity chain**.
  - `stridePhase = (distTraveled / strideLength) * PI` guarantees **0.00 cm foot sliding**. When `speed === 0`, `walkBlend` smoothly reaches `0` and feet plant naturally.
  - Always unlock hands (`N.bowl.visible = false; N.spoon.visible = false; N.pock.visible = false; N.arm.forEach(a => a.hand.visible = true)`) and swing arms naturally opposite legs while sprinting.
- **Quadrupeds & Creatures (`aura/naag_rig.js` + `evaluatePathWalk`):**
  - Drive `wolf_run`, `horse_gallop`, `lion_run`, etc. with `clipTime = walkState.distTraveled / clipStride` (`~14 Aura units/cycle` for Wolf), NEVER with blind raw `time: ts` while stationary!
- **Flying Creatures (`evaluateFlightPath`):**
  - Drive `Dragon`, `Eagle`, `Songbird` along 3D Catmull-Rom splines computing real velocity-aligned `yaw`, climb/dive `pitch`, centripetal banking `roll`, and climb-responsive wingbeat speed!
- **Eyes-First Tracking (`computeAuraLookAt`):**
  - Characters MUST genuinely look toward the active threat, moving vehicle/creature, or speaker (`±0.48 rad` yaw, `±0.36 rad` pitch) — never stare stiffly straight ahead!

## 2. Fast Viral 360° Cinema Camera Choreography (`aura/cinema_camera.js`, `ERR-59`)
- **Beat Rhythm:** Target **`1.2–2.0 s` mean beat duration** (hard cap `<= 2.4 s` unless deliberate slow-mo climax).
- **Kinetic Motion Floor:** **`STILL <= 6.0%`** across the entire film AND **`medianPx >= 10–12 px/f`** per beat (normalized 1080p@30fps equivalent).
- **360° Compass Coverage:** Cover **>= 4–6 distinct compass angles** (Chase North -> Side-Profile East -> Reverse Hero Face South -> Low Sky Crane / Snap-Zoom -> Impact Orbit -> Low Heroic Victory Arc).
- **Clean Cuts Only:** Every hard cut MUST jump **`>= 22°` viewing axis** OR **`>= 1.30×` focal ratio** — zero jump cuts!
- **Dynamic Curves & Optics:** Use `CURVES.expo_out`, `CURVES.cut_the_curve`, `CURVES.back_out_punch` (Snap-Zoom!), `CURVES.whip_ramp`, legal dynamic Dutch roll (`±2–6°`, hard cap `<= 14°`), and Rack-Focus optical DoF.
- **Auto Whip-Whoosh Sync:** Export `director.getTransitionAudioMarkers()` and wire real cinema Foley MP3s (`aura/assets/sfx/*.mp3`) onto every cut, landing, and impact!

## 3. Live 3D Cinema 16-Element Standard, Fractal Lightning Harness & Living Worlds
- **16 Live 3D Cinema Elements (Baked into `aura/gl.js`, `town.js`, `chars.js`, `cast.js`, `naag_rig.js`):**
  1. **Surface & Detail:** GPU Instancing (`instGeo`), chamfer/subdivision bevels (`chamferBox`), PBR surface imperfections (mortar/scratches/roughness/dust/wet stone), and GPU 3D Grooming strands (`strands`, `MAT==7`).
  2. **Lighting:** Low-angle side key light (`Elev 15–20°`) for dramatic chiaroscuro shadows, procedural HDRI IBL + GGX specular, Emission + live per-act `activeMood.look` grading.
  3. **Atmosphere & Color:** Height-stratified fog + drifting atmospheric motes, shadow-sampled Volumetric God-Rays (`G.uVol`/`G.uVolC`, restrained `0.18, 0.0010` in dark caverns), Rayleigh+Mie physical sky, and Stephen Hill ACES RRT+ODT tone mapping.
  4. **Camera & Motion:** Continuous depth camera + `48ms` Hit-Stop, 2-bone Walk Leg-IK + Arm-IK, gimbal-free Quaternion rotations, and center-protected 30fps Motion Blur (`uVel <= 0.0085`).
- **Grand Living 360° Environments (`aura/cinema_world.js`, `aura/arena_world.js`, `aura/vault_world.js`):** Build grand multi-tier worlds with GPU-instanced crowds, architectural bevels, lanterns/braziers, short grass (`scale.y = 0.40`), delicate foliage (`n <= 10`), and warm face fill (`G.uPL`). Strictly cap any subterranean world (`yTop <= -15`) and hide inactive worlds (`--hide-vault`)!
- **5-Layer Realistic Fractal Lightning Harness & Dais-Cleared Ground VFX (`aura/cinema_vfx.js`, `aura/forbidden_vfx.js`):**
  - Use recursive midpoint-subdivision fractal bolts (`createBlueLightning`, `createLightningHarness`) physically locked to live character skeleton points via `X.world` (BOTH raised open palms, elbows, shoulders, boots) — ZERO thick unattached cylinders, ZERO floating apex sphere blobs, ZERO straight vertical tether rods (`showBeam: false`)!
  - Always clear raised floor slabs/dais steps (`y >= floorTop + 0.10`, e.g., `y = 0.54` rings & `y = 0.56–0.58` floor arcs) and protect `Drape` capes with torso/hip barrier capsules + backward `-Z` wind (`ERR-21`, `ERR-22`).
- **Pure 3D Volumetric VFX ONLY (ZERO `/pixelfx` 2D stickers!):** Match impact VFX to energy type, keep `overlay: null` on pure silent cinema unless narration/captions are requested, and use `shutter: 0.14` on ultra-fast `--tier fast` whips (`ERR-13`).

## 4. Mandatory Zero-GPU Preflight Gates (`audit_cinema.mjs` + `audit_3d_raycast.mjs`) & Fast `render_ws.mjs`
Before spending a single second on GPU video rendering:
1. Keep pure-math choreography & camera direction in a clean module (`aura/cinema_demo_plan.js`, `aura/forbidden_plan.js`).
2. Run **2D Pacing & Cut Audit** (`node aura/audit_<slug>.mjs` -> `EXIT 0`: `STILL <= 6%`, `PACE >= 10 px/f`, clean cuts, real actor travel).
3. Run **3D BVH/OBB Raycast Occlusion Gate** (`node aura/audit_3d_raycast.mjs --emit-manifest out\<slug>\manifest.json` -> `EXIT 0` in `< 200ms`: `0` cross-world leaks, `0` camera-inside-solid, `0` sightline occlusions!).
4. Render rapid WebSocket proof stills (`node aura/render_ws.mjs still ... --cull --hide-vault --tier turbo`, ~3–5s/still) and inspect EVERY beat (including close-up feet/hands/cape checks!) via `read_file` BEFORE launching the full video render!
