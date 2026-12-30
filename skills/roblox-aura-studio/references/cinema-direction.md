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

## 3. Grand Living Village (`cinema_world.js`), Pure 3D Blue/Gold VFX (`cinema_vfx.js`) & Physical Boss Recoil (`ERR-20`)
- **Grand Living 360° Environments (`aura/cinema_world.js`):** Build towering 2–3 story townhouses (`2.2–2.5×` scale), grand archway gates with flaming braziers, glowing street lanterns, layered sculpted 3D trees, rising chimney smoke (`E.sm`), and live reacting villagers (`updateVillagers` culled beyond `58u` for fast GPU shadows). Keep grass neat & short (`scale.y = 0.40`), autumn leaves minimal & delicate (`n <= 10`, `Sz <= 0.45`), and add warm street-lantern face fill (`G.uPL`) whenever tall buildings shadow the Hero!
- **Colossal Boss Scale & True Physical Recoil (`ERR-09`):** Boss creatures (`Dragon`, `Creature/Beast`) MUST tower over houses (`scale: 2.6–3.0×`), fire dynamic 3D volumetric attacks (`createBlueLightning()` in `aura/cinema_vfx.js` using `MAT==10` HDR core + `MAT==30` translucent plasma sheath + electric cyan `G.uPL`), and visibly **tumble, pitch skyward, roll, shudder & shed golden shock sparks (`E.sp2`)** right after `48ms` Hit-Stop (`applyHitStop`)!
- **Pure 3D Volumetric VFX ONLY (ZERO 2D Pixel Stickers & ZERO Unwanted Dark-Smoke Fire!):** Match impact VFX to energy type (e.g., pure golden-yellow concentric rings + star flares + 900 golden streaks + sunlit gold dust for Aura impacts). NEVER overlay flat 2D `/pixelfx` stickers, and NEVER put giant generic text titles over pure silent action reels (`overlay: null`)!
- **Crisp Action Shutter (`ERR-13`):** Use `shutter: 0.14` on high-speed camera whips & wingbeats at `--tier fast` so fast motion stays razor-sharp with zero stepped double-ghosts!

## 4. Mandatory Zero-GPU Pre-Render Math Audit (`node aura/audit_cinema.mjs`)
Before spending a single second on GPU video rendering:
1. Keep your film's pure-math choreography & camera director in a clean module (like `aura/cinema_demo_plan.js`).
2. Run `node aura/audit_cinema.mjs` (`< 50ms`, zero GPU) — MUST return **`EXIT 0` (`passed: true`)** verifying `STILL`, `PACE`, `Clean Cuts`, `360° Compass`, `Obstacle Sightline Guard`, and `Real Actor World Travel`!
3. Render a **6-beat mid-frame proof sheet** (1 still per beat) and inspect EVERY single frame via `read_file` BEFORE launching the full 240+ frame video render!
