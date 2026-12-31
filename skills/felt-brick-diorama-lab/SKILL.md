---
name: felt-brick-diorama-lab
description: Production Three.js-first vertical 9:16 Dual-Profile (`Draft 1080x1920 @ 30fps` -> `Final Master 2K 1440x2560 @ 60fps`) v7.2 Universal Studio Engine Viral Shorts skill. Biome-agnostic 4-Pillar architecture (`studioShell.js` + `universalBiomeKit.js` + `cameraDirectorUniversal.js` + `mocapRetargeter.js` real humanoid skeletal mocap engine with 46 bundled CC0 Quaternius UAL clips, zero-slip `measureClipGroundSpeed()`, `fetchMocapClip.mjs` 2,500+ CMU-Mocap BVH CLI & Mixamo/MDM drop-in + `actingDirectorUniversal.js` pendulum props) + `sculptedTrees3D.js` TRUE 3D botanical trees, V6.4 3D Seamless Plush Puppets (43 expressions, 17 ERR-54 flush mouths, zero separate fingers), V6.5 Hollow-Cabin Cars & Zero-Clip Ocean, 59 real ElevenLabs SFX (`0% BGM`, `-14.0 LUFS`), `ERR-01`–`ERR-64`, AND mandatory hard-exit CLI compliance gates (`preflightGate.mjs` + `verifyFinalVideo.mjs`).
---

# Tactile Diorama Studio (`felt-brick-diorama-lab` — V7.1 Universal Studio Engine • 2K 60fps)

> **MANDATORY V7.1 UNIVERSAL STUDIO & HARD-GATE LOCK (NON-NEGOTIABLE — READ BEFORE WRITING ANY CODE!):**
> 1. **SCAFFOLD FIRST — WORKS FOR ANY STORY BIOME!** Start EVERY new video by running:
>    ```powershell
>    node "C:\Users\sffm2\.gemini\config\skills\felt-brick-diorama-lab\templates\scaffoldProject.mjs" "<project-dir>"
>    ```
>    *(Optional `--starter=avenue` only if the story specifically takes place on a 360° city avenue; default `universal` leaves `src/` clean so you build ANY world — forest, desert, harbor, home, office, space — directly on the **4 Universal Studio Pillars**!)*
> 2. **BUILD ON THE 4 UNIVERSAL PILLARS (NEVER RE-INVENT PLUMBING!):**
>    - **Pillar 1 — `src/lib/studioShell.js` (`createStudioShell`):** Auto-wires `setupTactileLightingV6` (7 moods, **ONE mood per scene** per `ERR-58`) + Light Gobos + `GTAOPass halfRes` + opaque-depth `BokehPass` + `CinemaFilmicWhipShader`.
>    - **Pillar 2 — `src/lib/universalBiomeKit.js` (`createBiomeWorld`):** Enforces shared **`world.getGroundY(x, z)`** (0% floating/sinking feet!) + **`world.obstacles`** registry checked by **`runSightlineAudit`** (0% tree-trunk or wall blocking the lens!).
>    - **Pillar 3 — `src/lib/cameraDirectorUniversal.js` (`createViralCameraDirector`):** Fast viral pacing (**`1.2–1.8s` mean beat**, hard cap `<= 2.4s`, `ERR-59`), `Expo` whip-entries, `Back-Out` Snap-Zooms, `Rack-Focus` DoF, and automatic Whoosh `MarkerTrack` cues.
>    - **Pillar 4 — `src/lib/mocapRetargeter.js` + `scripts/fetchMocapClip.mjs` + `src/lib/actingDirectorUniversal.js` (REAL HUMANOID MOCAP-FIRST ANIMATION — ZERO ROBOTIC `Math.sin` BODY WALKS!):** Drive original `plushFeltPuppet3D.js` characters with real 3D skeletal mocap (`46` bundled CC0 Quaternius UAL1 clips in `public/anim/` + **2,500+ on-demand CMU-Mocap `.bvh` clips** via `node scripts/fetchMocapClip.mjs --search "<EN or AR action>"` + Mixamo/UAL2/MDM drop-in!), exact zero-slip ground speed (`measureClipGroundSpeed()`), silky `evaluateMocapTimeline()` crossfading, `applyUpperBodyPropOverlay()` for props, and gravity-aligned `createPendulumLantern` (`ERR-62`). Read [`references/MOCAP_ANIMATION_PIPELINE.md`](./references/MOCAP_ANIMATION_PIPELINE.md) for the complete 4-Tier Sourcing & Creation Ladder!
> 3. **LOCK 1 HERO ZONE FIRST (`<= 10–12s` Look-Lock):** Read [`references/avenue-visual-dna-recipe.md`](./references/avenue-visual-dna-recipe.md) (enclosed 9:16 framing, warm-vs-cool chiaroscuro, rich layered craft, clean HUD), prove **ONE hero zone** with `preflightGate.mjs` + a 6-frame `draft_1080p30` proof sheet + close-up macros BEFORE scaling to a full multi-act film!
> 4. **ZERO SPHERE-BLOB TREES & ZERO GIANT PADDLES (`ERR-56`):** ALWAYS use **`templates/sculptedTrees3D.js`** (`createPottedOliveTree3D`, `createPottedCypress3D`, `createStorybookStreetTree3D`, `createSculptedFlowerBox3D`).
> 5. **HARD CLI GATES — ZERO EXCEPTIONS (`ERR-57`, `ERR-60`, `ERR-64`):**
>    - **BEFORE `2K 60fps` Render:** `node scripts/preflightGate.mjs --project . --audit-json qa/math_audit.json` MUST exit **`0`** (enforces `cameraCheckV63`, `runSightlineAudit`, multi-actor `auditScene` at EVERY beat midpoint without `.slice(0,1)`, fast beats `<= 2.4s`, zero sphere trees, zero `Math.sin` legs, zero direct `bodyRoot.scale.set`).
>    - **BEFORE Declaring COMPLETE:** `node scripts/verifyFinalVideo.mjs out/<final>.mp4` MUST exit **`0`** (runs `ffprobe` + `ebur128 LUFS/Peak` + `flaw_scan.py` + **`/rea-video` `measure.py`**) AND a `flash` Visual QA Critic inspects `pacing_map.png`, `hook_5s.jpg`, `shots_01.jpg`, and close-up macros with **0 P0 defects**!
> 6. **LOCKED USER PREFERENCES:** Seamless plush mittens + soft thumb (**ZERO separate fingers**, `ERR-52`); verified `plushFeltPuppet3D.js` headgear/beard keys (`ERR-63`); **`0% BGM` + ElevenLabs SFX (`-14.0 LUFS`)**; **`Draft 1080p30 → Master 2K 60fps`**.

---

## 1. Unified Companion Skills Ecosystem

| Stage / Pillar | Skill / Module | Exact Role in Workflow |
| :--- | :--- | :--- |
| **1. Viral Ideation, Hooks & Script** | `/ytb-research` + `/youtube-agent` + `references/viral-story-scriptwriter.md` | Outlier topic discovery, 0–5s viral hook scoring, tight dead-air-free Arabic/English scriptwriting (`1.15–1.20×` pace). |
| **2. Core V7.1 Universal Studio Engine (This Skill)** | `/felt-brick-diorama-lab` (`templates/` + `assets/sfx/`) | **4 Universal Pillars** (`studioShell.js`, `universalBiomeKit.js`, `cameraDirectorUniversal.js`, `actingDirectorUniversal.js`), **`sculptedTrees3D.js`**, **V6.4 Plush Cast & 43 Reactions**, **V6.5 Hollow Cars & Zero-Clip Ocean**, **59 ElevenLabs SFX**, **Hard CLI Gates (`preflightGate.mjs`, `verifyFinalVideo.mjs`)**. |
| **3. 3-Tier Set Dressing & Gobo Craft** | `/3d-scene-life` | Macro/Meso/Micro Anti-Grid richness (`< 30%` empty flat surfaces), Light Gobo shadow rhythm, `>= 2` Ambient Life layers. |
| **4. Tactile PBR & Stop-Motion Craft** | `/claymation-3d-studio` | Hand-kneaded clay/plaster/wood/knit normal maps, chamfered craft, miniature softbox IBL. |
| **5. World Continuity & Shaders** | `/openmontage` | Coarse-to-fine `world_spec` spatial coherence, Atelier shot composition, custom WebGL shaders. |
| **6. Blocking, 9:16 Framing & Overlap Gate** | `/threejs-scene-director` + `templates/audit-overlap.js` | Katz `I/L/A` blocking (`0%` character overlap), `180°` continuity, `9:16` safe zones, multi-actor + obstacle framing audit. |
| **7. Fast Viral Camera & Editorial Seams** | `/camera-choreography` + `/hyperframes` | Snappy `0.6–1.8s` beats, Expo/Back-Out/Whip/Cut-the-Curve speed-ramps, legal dynamic Dutch roll (`±4–8.5°`), Vector Law seams. |
| **8. Quantitative Forensics & Final QA** | `/rea-video` + `/toon-video-studio` | Mandatory post-render `/rea-video` (`measure.py` pacing/brightness/saturation + `pacing_map.png` + `shots_01.jpg`), `flaw_scan.py`, Sculta `.glb` props, Blind 8-Row Quality Rater (`target >= 75/80`). |

---

## 2. Complete Enforced Production Workflow (`Stage 0` → `Stage 6`)

### Stage 0 — Universal Scaffold, Checkpoint, Script & `WORLD_TOPOLOGY.json`
1. Run `node "...\templates\scaffoldProject.mjs" "<project-dir>"` (creates `src/lib/` with all 19 engine modules, BOM-free `package.json`, `<link rel="icon" href="data:,">` `index.html`, `scripts/`, and full `PRODUCTION_CHECKPOINT.md`).
2. Fill **Section 1.5 Pre-Code Sign-Off Gate** in `PRODUCTION_CHECKPOINT.md` (NEVER overwrite with a short summary!).
3. Lock viral script, energetic narration (`1.15–1.20×`), and `WORLD_TOPOLOGY.json` — assigning **each distinct lighting mood/interior/exterior its own clean `createStudioShell` scene init (`ERR-58`)**.

### Stage 1 — Biome-Adaptive World Build (`universalBiomeKit.js` + `sculptedTrees3D.js`)
1. Define **`world = createBiomeWorld({ groundFn, pathCenterXFn, pathHalfWidth })`** matching the story's true setting (forest, desert, city, harbor, village, interior, space — zero hardcoded bias!).
2. Place EVERY prop, landmark, tree, and character boot strictly at **`world.getGroundY(x, z)`** (`0%` floating or sunken feet!) and register EVERY tall obstacle (trunks, lamps, columns, walls) into **`world.registerObstacle(...)`**.
3. Enforce **`ERR-53` 1:1 Scale**, **360° Horizon Seal (`ERR-29`)** with organic rolling silhouettes (zero sharp low-poly pyramid cones `ERR-63`), radial-gradient tactile terrain maps (`ERR-63`), **`sculptedTrees3D.js`** for all trees/flowers (`ERR-56`), **`objectPhysicsV65.js`** for hollow-cabin vehicles (`ERR-55`), and **`oceanAndCoastalKit.js`** for zero-clip oceans (`ERR-55`).

### Stage 2 — Universal Cinema Lighting & Ambient Life (`studioShell.js` + `ambientLifeV6.js`)
- Call **`createStudioShell({ profileId, mood, goboStyle, goboTarget })`** cleanly per scene/mood (7 calibrated moods led by `moonlit_sapphire_courtyard`, `golden_village`, `morning_sunlit`, `cozy_hearth_interior`).
- Place ALL dust motes (`nearExcludeDist > 1.95u` per `ERR-23`), shafts, fireflies, smoke, and rain strictly in **`shell.lighting.atmosScene`** (`ERR-50`).

### Stage 3 — V6.4 Plush Cast & Real Humanoid Mocap Animation (`plushFeltPuppet3D.js` + `mocapRetargeter.js` + `fetchMocapClip.mjs`)
1. Use verified original `createPlushFeltPuppet` keys (`archetype: 'harbor_sailor'|'spice_merchant'`, `headgear: 'sailor_cap'|'turban'|'none'`, `capColor`/`capCuffColor`, `beard: 'full_tufted'|'none'` per `ERR-63`) + seamless plush mittens (`0` separate fingers) + `43` expressions + `17` `ERR-54` flush mouths.
2. **Follow the 4-Tier Mocap Sourcing Ladder ([`references/MOCAP_ANIMATION_PIPELINE.md`](./references/MOCAP_ANIMATION_PIPELINE.md)):**
   - **Tier 1 (Instant Offline):** Use any of the **46 bundled CC0 Quaternius UAL1 clips** in `public/anim/AnimationLibrary_Godot_Standard.gltf` (`Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Idle_Talking_Loop`, `Jump_Start/Loop/Land`, `Dance_Loop`, `Fixing_Kneeling`, `Sitting_*`, `Push_Loop`, `Hit_Chest`, `Death01`, `Interact`, `PickUp_Table`, `Swim_*`, `Driving_Loop`).
   - **Tier 2 (On-Demand 2,500+ Clips — 2s CLI):** When the story needs ANY action outside the 46 UAL clips, run `node scripts/fetchMocapClip.mjs --search "<EN or AR action>"` -> `node scripts/fetchMocapClip.mjs --cmu <id> --out public/anim` -> load straight into `loadMocapLibrary('/anim/cmu_<id>.bvh')`!
   - **Tier 3 (Drop-In External / AI Text-to-Motion):** Drop any **Quaternius UAL2** (130+ clips), **Mixamo / ActorCore** `.glb`, or **MDM / MoMask** `.bvh` into `public/anim/` — `mocapRetargeter.js` auto-detects Rigify/Mixamo/UE5/BVH bones & forward/side axes!
   - **Tier 4 (Prop & Expression Layering):** Layer `applyUpperBodyPropOverlay()` (holding a lantern/book/cup while walking/talking!), `headLookYaw/Pitch`, `createPendulumLantern`, and 43 plush expressions on top of real mocap!
3. **MANDATORY ZERO-SLIP GROUND SPEED:** Always measure real planted-foot ground speed with `retargeter.measureClipGroundSpeed(clip, { speed, scale, legStrideScale })` (multiply by `~1.42` for jogging/running flight phase) so world travel matches footsteps with `0%` treadmill slip!

### Stage 4 — Fast Viral Camera Choreography (`cameraDirectorUniversal.js`)
- Build beats via **`createViralCameraDirector(beats)`** (`1.2–1.8s` mean beat, hard cap `<= 2.4s`, `STILL <= 2–6%`, `PACE >= 12–25 px/f`, clean axis jumps `|Δθ| >= 30°`, automatic Whoosh markers via `director.getTransitionAudioMarkers()`).

### Stage 5 — HARD PREFLIGHT GATE + `Draft 1080p30` Visual & Macro QA (`ERR-57`, `ERR-60`)
1. Run `--profile=draft_1080p30 --audit-only` running **`runCameraCheckV63`**, **`runSightlineAudit`**, and **multi-actor `auditScene` at EVERY beat midpoint** -> write `qa/math_audit.json`, `qa_no_characters_depth.jpg`, `proof_sheet.png`, and close-up macros (mouths, prop grips, cabins/boats, stair/ground contact).
2. Run **`node scripts/preflightGate.mjs --project . --audit-json qa/math_audit.json`** -> MUST return **`EXIT 0`**.
3. Visually verify proof sheet + close-up macros via read-only `flash` QA Critic (`0` P0 defects) BEFORE running `2K 60fps`!

### Stage 6 — Final `2K 60fps` Master, ElevenLabs SFX (`0% BGM`) & HARD `/rea-video` Gate
1. Render `--profile=master_2k60` (`1440×2560 @ 60fps`, `H.264 High@L5.1`, `bt709`, `CRF 16`, `gtaoHalfRes: true`, `2–3` staggered GPU Chrome workers `900ms` spacing per `ERR-45`).
2. Mix voiceover + **59 pre-generated ElevenLabs SFX** (`assets/sfx/reactions/` + `assets/sfx/objects/`) + on-demand ElevenLabs API SFX (`0% BGM`, short-clip safe limiter `loudnorm=I=-14.0:TP=-1.5:LRA=7,volume=1.6dB,alimiter=limit=0.78:attack=3:release=40:level=disabled` per `ERR-64`).
3. Run **`node scripts/verifyFinalVideo.mjs out/<final_2k60>.mp4`** -> MUST return **`EXIT 0`** (`ffprobe` + `ebur128` + `flaw_scan.py` + **`/rea-video` `measure.py`**) and verify `pacing_map.png`, `hook_5s.jpg`, `shots_01.jpg` before marking COMPLETE!

---

## 3. Core Reusable Modules (`templates/` & `assets/sfx/`)

### Flagship V7.1 Universal Studio Pillars (Auto-Copied by `scaffoldProject.mjs`!)
1. **[`templates/studioShell.js`](./templates/studioShell.js)** — Biome-agnostic Cinema Scene Shell (`setupTactileLightingV6` + Gobo + `GTAOPass halfRes` + `BokehPass` + `CinemaFilmicWhipShader`).
2. **[`templates/universalBiomeKit.js`](./templates/universalBiomeKit.js)** — Shared `getGroundY(x, z)` grounding contract, `world.obstacles` + `checkCameraSightline`, displaced terrain mesh, and organic micro-scatter primitives.
3. **[`templates/cameraDirectorUniversal.js`](./templates/cameraDirectorUniversal.js)** — Fast viral multi-beat camera director, automatic Whoosh audio markers, and frame-by-frame `runSightlineAudit`.
4. **[`templates/mocapRetargeter.js`](./templates/mocapRetargeter.js)** + **[`templates/fetchMocapClip.mjs`](./templates/fetchMocapClip.mjs)** + **`assets/animations/`** — Universal Three.js runtime skeletal mocap retargeter (46 bundled CC0 UAL1 clips + 2,500+ on-demand CMU-Mocap `.bvh` CLI + Mixamo/UAL2/MDM drop-in + zero-slip `measureClipGroundSpeed()` + `applyUpperBodyPropOverlay()`).
5. **[`templates/actingDirectorUniversal.js`](./templates/actingDirectorUniversal.js)** — `C2` cross-faded poised acting timeline, `applyPoisedLookAt`, `applySubtleBreathScale`, and true gravity-aligned `createPendulumLantern`.
5. **[`templates/sculptedTrees3D.js`](./templates/sculptedTrees3D.js)** — True 3D sculpted olive/cypress/oak/maple/citrus/pine trees & 5-petal flower boxes (ZERO sphere blobs, ZERO giant flat paddles).
6. **[`templates/scaffoldProject.mjs`](./templates/scaffoldProject.mjs)** + **[`templates/preflightGate.mjs`](./templates/preflightGate.mjs)** + **[`templates/verifyFinalVideo.mjs`](./templates/verifyFinalVideo.mjs)** + **[`templates/audit-overlap.js`](./templates/audit-overlap.js)** — One-command universal bootstrapper + hard-exit compliance CLIs.
7. **[`templates/tactileDioramaKit.js`](./templates/tactileDioramaKit.js)** + **[`templates/lightingAndSkyV6.js`](./templates/lightingAndSkyV6.js)** + **[`templates/ambientLifeV6.js`](./templates/ambientLifeV6.js)** — Tactile PBR materials, 7 lighting moods, isolated `atmosScene`, `MarkerTrack`.
8. **[`templates/plushFeltPuppet3D.js`](./templates/plushFeltPuppet3D.js)** + **[`templates/plushAnimator.js`](./templates/plushAnimator.js)** — V6.4 3D Seamless Plush Puppets (43 expressions, 17 `ERR-54` flush mouths, zero separate fingers, C1 `evaluatePathWalk`, 10 Disney gestures).
9. **[`templates/cameraDirectorV63.js`](./templates/cameraDirectorV63.js)** + **[`templates/cameraCheckV63.js`](./templates/cameraCheckV63.js)** + **[`templates/exportProfiles.js`](./templates/exportProfiles.js)** — 360° camera math, `CinemaFilmicWhipShader`, and `draft_1080p30 -> master_2k60` profiles.
10. **[`templates/objectPhysics.js`](./templates/objectPhysics.js)** + **[`templates/objectPhysicsV65.js`](./templates/objectPhysicsV65.js)** + **[`templates/oceanAndCoastalKit.js`](./templates/oceanAndCoastalKit.js)** + **[`templates/interactivePropsV52.js`](./templates/interactivePropsV52.js)** — Hollow-cabin crashable cars (`ERR-55`), zero-clip GLSL ocean, harbor crane, ballistic debris.
11. **[`templates/reactionSfxCatalog.js`](./templates/reactionSfxCatalog.js)** + **[`templates/generateElevenLabsSfx.mjs`](./templates/generateElevenLabsSfx.mjs)** + **[`templates/generateV65ObjectSfx.mjs`](./templates/generateV65ObjectSfx.mjs)** + **`assets/sfx/`** — **59 Pre-Generated ElevenLabs `.mp3` SFX**.
12. *Optional City Avenue Reference Starter (`--starter=avenue`):* `avenueWorld360.js`, `worldContract.js`, `vehiclesAndCast.js`, `v63AvenueDemoScene.js`, `renderV63AvenueDemo.mjs`.

---

## 4. Reference Manuals

1. **[Pass-1 Visual DNA Recipe](./references/avenue-visual-dna-recipe.md)** *(MANDATORY FIRST READ!)*
2. **[Humanoid Mocap Animation Pipeline & 4-Tier Sourcing Guide](./references/MOCAP_ANIMATION_PIPELINE.md)** *(MANDATORY FOR ALL CHARACTER ANIMATION & SOURCING NEW MOTIONS!)*
3. **[Error Registry & Anti-Regression Playbook (`ERR-01` → `ERR-64`)](./references/error-registry-and-anti-regression.md)** *(MANDATORY PRE-FLIGHT & PRE-DELIVERY GATE!)*
3. **[V7.0/V7.1 Tactile Diorama, Lighting, Fast Rhythm & QA Doctrine](./references/v6-tactile-diorama-and-lighting.md)**
4. **[Viral Story Scriptwriter Sub-Skill](./references/viral-story-scriptwriter.md)**
5. **[v5.3 Nano Banana Look-Dev & Smart World Topology](./references/v53-nano-banana-world-topology.md)**
6. **[v5.2 Open-Ended Object, Vehicle, Destruction & Smart-Weather Engine](./references/v52-object-and-destruction-engine.md)**
7. **[v5.1 Disney Animation, Open-Ended Facial Composer & Stair IK](./references/v51-animation-and-expressions-engine.md)**
8. **[v5.0 3D Seamless Plush Character & Sculta DSL Guide](./references/v5-hybrid-and-plush-architecture.md)**
9. **[Multi-Shot Production, Export & `/toon-video-studio` Integration](./references/multi-shot-production-architecture.md)**
10. **[Project Status & Checkpoint](./CHECKPOINT.md)**
