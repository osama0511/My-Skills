# V7.1 Cinema Direction, Zero-Treadmill Motion & Pre-Render Compliance Standards
*(Distilled from `felt-brick-diorama-lab` V7.1 and fused natively into `aura/cinema_camera.js`, `aura/cinema_acting.js`, and `aura/audit_cinema.mjs`!)*

---

## 1. Real Skeletal Mocap, Zero-Treadmill & Anti-Freeze Law (`ERR-14`, `ERR-38`)
NEVER freeze characters like statues or rely on robotic `Math.sin` loops when real mocap fits!
- **Humanoids in Engine A (`aura/aura_mocap.js` + `aura/assets/anim/AnimationLibrary_Godot_Standard.gltf`):**
  - **Primary (Proven):** Drive sculpted Aura humanoids (`N`, `King`, `Folk`) with the **46 bundled CC0 Quaternius `UAL1` clips** (`Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Punch_Jab`, `Punch_Cross`, `Sword_Attack`, `Spell_Simple_Shoot`, `Idle_Loop`, `Idle_Talking_Loop`, `Jump_Start/Loop/Land`, `Roll`, `Dance_Loop`...) + **Mixamo / UAL2 `.glb`** via `loadAuraMocap()` & `evaluateAuraMocapTimeline()`.
  - **Zero-Slip Ground Speed:** ALWAYS measure planted-foot velocity with `mocap.measureClipGroundSpeed(clip, { speed })` (multiply by `1.40–1.45×` for airborne `Jog`/`Sprint`) so feet NEVER slide!
  - **MANDATORY Anti-Freeze Rule (`ERR-38`):** `evaluateAuraMocapTimeline()` automatically crossfades non-looping one-shot clips (`loop: false`) into `fallbackIdle` (`"Idle_Loop"`) at `78%` of their real duration — AND `auditCharacterMotion()` rejects any character frozen motionless for `> 0.25s`!
  - **DO NOT force NAAG `R15` JSON clips onto `aura/` humanoids** (relative Motor6D deltas distort Aura arms — keep NAAG R15/R6 strictly for **Engine B `src/` `RobloxActor`**!). Use `CMU-Mocap .bvh` (`scripts/fetchMocapClip.mjs`) ONLY after verifying the actual peak-action timestamp visually in stills (never guess `clipOffset`!).
- **21 Rigged 3D Animals & Creatures (`aura/naag_rig.js` — Proven #1!):**
  - Drive `Dragon`, `Eagle`, `Lion`, `Horse`, `Wolf`, `Bear`, `Shark`, etc. with real `/roblox-animations` clips at crisp `1.25×–1.38×` speed (`clipTime = distTraveled / clipStride` for ground runners, `evaluateFlightPath` for flyers!).
- **Eyes-First Tracking (`computeAuraLookAt` + `headLookYaw/Pitch`):**
  - Characters MUST genuinely look toward the active threat, moving vehicle/creature, or speaker (`±0.48 rad` yaw, `±0.36 rad` pitch) — never stare stiffly straight ahead!

## 2. V9 Three-Engine Cinema Camera System (`aura/cinema_camera.js`, `ERR-27`, `ERR-35..ERR-37`)

Choose the **exact camera engine** per scene/act using this plain-language Agent Selection Guide (NEVER guess or invent raw uncontrolled `lerp` coordinates!):

| Camera Engine | Plain-Language Visual Result (What the Viewer Sees) | When the Agent MUST Pick It | API in `aura/cinema_camera.js` |
|---|---|---|---|
| **Engine A — `VIRAL_CUTS`** *(Multi-Angle Cuts + Stone-Fear DNA)* | Fast, high-impact cuts (`1.0–2.0s` beats) jumping cleanly across angles (`0.5x` Ultra-Wide → `180°` Low Hero Reveal → `Telephoto Snap-Zoom` → `Top-Down 90°` / `Worm's-Eye` → `48ms Hit-Stop` + Impact Shake) with **Vector Law** (`exitSwing` pre-cut momentum so cuts feel seamlessly connected). | **0–5s viral hooks, intense combat clashes, dialogue/reaction ping-pong, sudden twists, boss attacks, and staccato ECU climaxes.** | `createCameraEngineA(beats)` / `createViralCameraDirector(beats)` |
| **Engine B — `ONER_SMOOTH`** *(User's Favorite — Unbroken 360° Smooth One-Take!)* | **Zero cuts!** One silky, luxurious `C2 smootherstep` continuous 360° Polar Orbit + Crane Boom + gentle focal breathe (`22–34mm`), keeping BOTH hero and monster/environment locked squarely inside the 9:16 frame (`roll <= 3.5°`, smooth `45–80 px/f`). | **Epic hero entrances, grand world/plaza showcases, uninterrupted duel or chase orbits, aura awakenings, and emotional/dramatic breathing beats (`3–8s`) where cutting would break immersion.** | `createCameraEngineB({ duration, anchorFn, ... })` |
| **Engine C — `ONER_WHIP_RAMP`** *(Unbroken Speed-Ramp + Snap-Zoom One-Take)* | **Zero cuts**, visually distinct from Engine B: alternates **slow tension lock-on** → **explosive bounded Whip-Sweep** (`Dutch Roll ±6°`) → **`back_out_punch` Snap-Zoom (`0.5x` → Telephoto)** → **rapid `0.5x` Recoil Pull-Back**, strictly capped by our Speed Ceiling (`p90 <= 190 px/f`, ZERO dizzy blur!). | **High-adrenaline chases/parkour, power-up speed-ramps, rapid multi-target battlefield sweeps (Hero → Monster → Sky Launch in one rushing breath), and phonk beat-drop rushes.** | `createCameraEngineC({ duration, anchorFn, ... })` |

### Mandatory Camera Craft & Anti-Regression Laws:
- **12 Proven `Stone-Fear` Camera Moves (Combine inside Engine A or across Acts):** Vertical Crane-Tilt Follow, Low OTS Impact + Decaying Shake (`impactShake`, strictly `<= 6%` of film), `180°` Reverse Low Hero Reveal, Aerial Town Flyover, Flat-On Insert Cutaway, Progressive Two-Shot, Foreground-Blocked OTS Authority, Two-Depth Horror Reveal, Sakuga Whip-Track (`uVel <= 0.0085`), `360°` Orbit, Strict `90°` Top-Down (with safe `up`), Worm's-Eye Ankle Level, and Staccato ECU Snap-Zoom + `48ms Hit-Stop`.
- **Per-Act Breathing Curve + Speed Ceiling (`ERR-35`):** NEVER force every beat into one blind hyper-speed! Use **`boundedRamp()`** instead of raw `expo_in_out` (`Math.pow(2, 14u-7)` spikes to `1500+ px/f` dizzy blur!). Enforce BOTH a **Speed Floor** (`STILL <= 6%`, `median >= 8–10 px/f`) AND a **Speed Ceiling** (`p90 <= 220 px/f`, `roll <= 9°`).
- **Active-Subject Coupling & Anti-Flat-Pan Law (`ERR-27`):** NEVER pan flat left-to-right across a frozen monster/character! Every camera move MUST be coupled with live subject action (sprint, leap, roar, clash, dodge, lightning, cape whip).
- **3D NDC Frustum Framing Gate (`projectNDC`):** Verify mathematically in Zero-GPU preflight that **BOTH Hero AND active Monster/Target stay inside the 9:16 portrait frame** (`heroOffFrames === 0`, `|NDC| <= 0.85`) — use `duelAnchor(heroPos, bossPos)` on wide/orbit shots!
- **Monumental True-Scale Worlds (`aura/grand_plaza_world.js`, `ERR-27`):** Hero is `13.5u` (`~1.75m`). Open battle plazas MUST be **`>= 75–84u` wide**, flanking medieval/fantasy buildings **`56–78u` wall height (`80–106u` with roofs = `5×–7×` Hero height!)** with `16–18u` doors so scale NEVER looks cramped or toy-sized!
- **Real Skeleton VFX Anchoring & Zero Flashbangs (`ERR-36`, `ERR-37`):** NEVER guess creature mouth coordinates (they clip into walls!). Always anchor breath/lightning to the live rig bone via **`creature.getPartWorldPos("Jaw", [0, 0.15, 0.65])`**. Keep `look.bloom <= 0.36–0.45`, `flare` intensity `<= 0.35`, `flash: 0` (no blinding whiteout flashbangs erasing faces!).
- **Auto Whip-Whoosh Sync:** Export `director.getTransitionAudioMarkers()` and wire quiet cinema Foley MP3s (`aura/assets/sfx/*.mp3`, `gain 0.06–0.16`) onto every cut, landing, and impact!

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
