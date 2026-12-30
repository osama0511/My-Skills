# V7.0 Avenue Cinema Standard — Tactile Diorama, 3D Sculpted Trees, Lighting, Fast Rhythm & Hard CLI QA Doctrine

> **Complete Unified Standard (`v6.0` → `v7.0`):**
> Every production built with `/felt-brick-diorama-lab` MUST start by cloning our proven **`v63-360-avenue` Gold Standard** via `templates/scaffoldProject.mjs` (`avenueWorld360.js` + **`sculptedTrees3D.js`** TRUE 3D botanical trees with ZERO sphere blobs or giant paddles + `tactileDioramaKit.js` + `setupTactileLightingV6` + Light Gobos + `GTAOPass halfRes` + opaque-depth `BokehPass` + `CinemaFilmicWhipShader`), fast viral camera choreography (`1.2–1.8s` beats / `8.5s` Fast One-Take, `ERR-59`), V6.4 3D Seamless Plush Puppets (`43` expressions, `ERR-54` flush mouths), V6.5 hollow-cabin vehicles & zero-clip GLSL ocean (`ERR-55`), 59+ real **ElevenLabs Sound Effects** (`0% BGM`, `-14.0 LUFS`), **Dual-Profile Export (`Draft 1080p30` → `Final Master 2K 1440×2560 @ 60fps`)**, AND hard-exit CLI compliance gates (`preflightGate.mjs` + `verifyFinalVideo.mjs` running `ffprobe` + `flaw_scan.py` + **`/rea-video`**).

---

## 1. Visual Identity & Story-Adaptive Worlds (ZERO Forced Style Lock!)

| Mode | Status | Material & World Language |
| :--- | :--- | :--- |
| **`tactile_diorama` (MANDATORY DEFAULT)** | **PRIMARY (`v6.5`)** | **0% forced plastic toy-bricks, 0% forced Ramadan domes/lanterns!** Adapts our handcrafted Laika / Aardman / Pixar tactile miniature craft (`createTactileMaterialPack`: hand-troweled plaster w/ `applyVerticalAOGradient`, veined travertine marble, chamfered carved timber, weathered stone/asphalt, woven striped awnings, layered organic foliage) to **ANY** story setting: modern European/coastal cities, maritime harbors, apartments, offices, villages, forests, or fantasy worlds. |
| **`legacy_60_40_brick`** | Opt-In Legacy ONLY | Preserved in `brickEngine.js` + `hybridAssetKit.js` exclusively if a user explicitly asks for interlocking toy-brick worlds. |

---

## 2. The 6 Non-Negotiable V6.5 Production Pillars

### Pillar 1 — Clone-First 360° Avenue Craft, True 3D Sculpted Trees (`ERR-56`) & `ERR-53` 1:1 Scale
- **Clone First (`scaffoldProject.mjs`):** Always inherit `avenueWorld360.js` craft (chamfered stone quoins, baked vertical AO plaster, veined marble, wrought-iron railings, warm glowing windows, horizon-closure arches).
- **True 3D Sculpted Trees ONLY (`sculptedTrees3D.js`, `ERR-56`):** Use `createPottedOliveTree3D`, `createPottedCypress3D`, `createStorybookStreetTree3D` (`olive|citrus|oak|maple|pine`), and `createSculptedFlowerBox3D` (`CatmullRomCurve3` branches + 300–600 micro-scale veined 3D leaves w/ inner-crown AO — **ZERO sphere blobs and ZERO giant `0.50u` flat paddles!**).
- **Dedicated Mood per Zone (`ERR-58`):** NEVER hide/show interior & exterior worlds inside ONE `setupTactileLightingV6` scene — each zone gets its own clean lighting init.
- **360° Horizon Seal:** Enclose North, South, East, and West vistas; extend floor planes `>= +20u` beyond the farthest camera frustum (`ERR-29`); close all interior ceilings.
- **3-Tier Set Dressing (`< 30%` empty flat surfaces):** Every shot MUST combine **Macro** (beveled architecture & terrain), **Meso** (3–5 story props: vehicles, tables, crates, awnings, signs), and **Micro** (Anti-Grid pebbles, grass tufts, flowerboxes, curb seams).
- **Mandatory `ERR-53` 1:1 Real-World Scale (`1u ≈ 0.95m`):**
  - `Hero = 1.62u (@ scale 0.58)` • `Elder = 1.84u (@ scale 0.64)`
  - `Car = 4.86×2.28×2.09u (@ scale 1.26, roof > Hero!)`
  - `Door >= 1.80× Hero (3.10u)` • `Balcony >= 2.75× Hero (4.90u)` • `Sidewalk >= 2.50× Hero (4.60u)`

### Pillar 2 — Mandatory V6 Cinema Lighting, Gobos, `GTAOPass` & `BokehPass` (`lightingAndSkyV6.js`, `ERR-49/50/55`)
- **NEVER bypass `setupTactileLightingV6(...)` with raw uncalibrated lights (`ERR-55`)!**
- **7 Calibrated Moods:**
  1. **`moonlit_sapphire_courtyard`** *(Flagship Signature Night Mood — rich sapphire-blue evening sky/shadows + glowing warm amber windows & practicals!)*
  2. **`golden_village`** *(Warm golden-hour Mediterranean chiaroscuro — ideal for sunlit towns & modern crossroads!)*
  3. **`morning_sunlit`** *(Crisp bright coastal & maritime daylight!)*
  4. **`cozy_hearth_interior`** *(Warm intimate indoor hearth lighting!)*
  5. **`twilight_lanterns`**, **`stormy_rain`**, **`crimson_dawn`**.
- **Exact Mandatory Post-Processing Order:**
  `RenderPass(scene)` → `GTAOPass(scene, gtaoHalfRes: profile.gtaoHalfRes)` → `RenderPass(lighting.atmosScene, clear=false, clearDepth=false)` → `BokehPass(scene, opaque depth only!)` → `UnrealBloomPass` → `OutputPass (ACESFilmic + sRGB)` → `CinemaFilmicWhipShader / FilmicGradeShaderPass (clamped [0..1])`.
- **Mandatory `SpotLight.map` Light Gobo (`canopy` or `window`)** breaking up bare ground/wall surfaces.
- **Mandatory `>= 2` Ambient Life Layers (`ambientLifeV6.js`):** Sunlit dust motes (`nearExcludeDist > 1.95u` per `ERR-23`), breeze sway, wisps/smoke, lamp/flame flicker, and deterministic `MarkerTrack` timestamps — all transparent FX strictly in `lighting.atmosScene` (`ERR-50`).

### Pillar 3 — V6.4 Cinema Plush Puppets, 43 Expressions & Smooth Fast Animation (`plushFeltPuppet3D.js` + `plushAnimator.js`)
- **Cinema Character Craft (`v6.2`):** Automatic GLSL `onBeforeCompile` macro wool-fuzz Fresnel rim halo + night-safe warm skin SSS, soulful glass-doll eyes (colored iris crescent + dual catchlights + 3D cocoa-stitched upper eyelids `lidTop`/`lidTilt`), `PLUSH_BODY_PROFILES`, live flowing capes/scarves, and **locked seamless plush mitten hands + soft opposable thumb (ZERO separate 5 fingers per `ERR-52`)**.
- **43 Expressions + `ERR-54` Flush Mouths (`v6.4`):** 19 Core + **24 `8×3` Low/Mid/High `REACTION_FAMILIES`** (`Energy`, `Anger`, `Confidence`, `Instability`, `Evil`, `Shy`, `Hmph`, `Fuwa!`), **17 adaptive-subdivided live-conforming flush 3D mouths** (`conformMouthObj` -> `0%` skin poke-through at any angle/openness), and 3D felt FX (`tears`, `sweat`, `sparkles`, `angerVein`, `angerSteam`, `gloomDrops`).
- **Fast Smooth Animation (`v6.1`):** C1-trapezoidal zero-glitch `evaluatePathWalk` (`2.6–3.4 u/s`, `negPhaseJumps === 0`, upward-only bounce — always read `w.pos.x/z` and `w.applyWalkToRig(...)` with exact `floorY`!), 3-DOF wrists, 10 composable Disney gestures (`layerGesture`), staggered Follow-Through (`evaluateWithOverlap`), `applyAutoLife`, `computeLookAtAngles`, and `Held Poses` + `Eyes First (2–4f)`.
- **Emotional Honesty:** Match expression & staging strictly to story tone — dramatic scenes use sincere `CryWelling`/`CryStreaming` (glossy open glass-doll eyes + crystal tears + shallow DoF), NEVER slapstick cartoon stars or goofy `> <` squeeze!

### Pillar 4 — Fast Viral Shorts Camera Rhythm (`cameraDirectorV63.js` + `cameraCheckV63.js`)
- **FAST VIRAL PACING IS THE DEFAULT (`ERR-42`):**
  - Average cut beat **`0.6–1.8s`**, bold camera axis changes (`|Δθ| >= 40°`), `STILL <= 1–2%`, canonical `PACE >= 12–25 px/f`, dynamic Dutch roll `±3–8.5°`, `35mm` focal optics (`24–85mm`), `Expo-In-Out` whip ramps, `Back-Out` Snap-Zooms, `Rack-Focus` DoF, `Bumper-Cam` & `Falling-POV` mounts (`camera.up.set(0,0,-1)` for top-down POVs!).
  - Supports **Mode 1 (`Snappy Viral Cut Choreography`)** AND **Mode 2 (`Continuous Unbroken One-Take ONER` — Fast `8.5s` default or `13s` cinematic)**.
  - Verified pre-render by FPS/resolution-invariant **`cameraCheckV63.js`** (`NEAR_CLIPS=0`, `CAR_CLIPS=0`) and **`audit-overlap.js`** (`0` errors).

### Pillar 5 — V6.5 Articulated Object Physics, Hollow-Cabin Vehicles & Zero-Clip Ocean (`objectPhysicsV65.js` + `oceanAndCoastalKit.js`, `ERR-55`)
- **True Hollow 3D Car Cabins (`ERR-55`):** Separate sculpted door walls, recessed floorboard, leather bench seat, varnished wood dashboard & steering wheel, raised arched roof (`roofY >= 1.92`, **`+18cm` headroom above seated driver's cap**), articulated popping hood, wispy translucent radiator steam & tire skid smoke, ballistic bouncing bumper/suitcase, spinning hubcap, and `48ms` Hit-Stop glass shards.
- **Zero-Clip 3D Ocean (`ERR-55`):** Analytical shared Gerstner/multi-sine wave height & normal (`evaluateWaveHeight`, `evaluateWaveNormal`) powering wave-coupled boat buoyancy PLUS **GLSL Live Boat-Hull Water Exclusion (`uBoatPos/uBoatYaw/uBoatHalf`)** (`0.00%` water inside boat decks!) AND **Coastal Island Wave-Damping (`islandZones`)** (`0.00%` waves slicing through cliffs/beaches!).
- **Action & Accident Primitives:** Articulated industrial harbor crane (live cable strain sparks → violent SNAP whip recoil → boom spring-back), edge-only 3D anime falling speed-lines (`>= 55%` clear center oval), and multi-body zero-treadmill rolling barrels/spools (`Δθ = Δs / R`).

### Pillar 6 — ElevenLabs Sound Effects (`0% BGM`) + Dual-Profile `2K 60fps` Export (`exportProfiles.js`)
- **59 Pre-Generated ElevenLabs `.mp3` SFX Ready in `assets/sfx/`:**
  - `assets/sfx/reactions/` (`43` expression SFX + `manifest.json`)
  - `assets/sfx/objects/` (`16` vehicle/crash/crane/ocean/debris SFX + `manifest.json`)
  - Generate any additional story-specific SFX on demand via ElevenLabs `/v1/sound-generation` (`ELEVENLABS_API_KEY` from `.env`).
  - Strictly **`0% BGM`** (voiceover + ElevenLabs SFX + `MarkerTrack` procedural Foley) mastered to **`-14.0 LUFS / True Peak <= -1.5 dBFS`**.
- **Dual-Profile Export (`templates/exportProfiles.js`):**
  1. **`draft_1080p30` (`1080×1920 @ 30fps`):** Fast iteration, `qa_no_characters_depth.jpg`, `all_shots_proof_sheet.png`, and **mandatory close-up `*_macro.jpg` audits** (mouths `ERR-54`, car cabins & boats `ERR-55`, crying/emotion close-ups) via read-only `flash` QA subagent (`ERR-46`) until **`>= 9.4/10`**.
  2. **`master_2k60` (`1440×2560 @ 60fps`):** Final delivery (`H.264 High@L5.1`, `bt709`, `CRF 16`, `gtaoHalfRes: true`, `2–4` staggered GPU Chrome workers `900ms` spacing per `ERR-45`) — triggers YouTube Shorts high-bitrate `VP9/AV1` transcoding to preserve every wool stitch!
  3. **HARD CLI Gates (`ERR-57`, `ERR-59`, `ERR-60`):**
     - **Pre-Render:** `node scripts/preflightGate.mjs --project . --audit-json qa/math_audit.json` MUST exit `0` (enforces `ERR-52..60`, multi-actor `audit-overlap` across all beats, `cameraCheckV63`, beat length `<= 2.4s`, zero sphere trees, zero multi-zone lighting leaks).
     - **Post-Render:** `node scripts/verifyFinalVideo.mjs out/<final_2k60>.mp4` MUST exit `0` (automates `ffprobe`, `-14 LUFS`, `flaw_scan.py`, and **`/rea-video` `measure.py`**) + mandatory `flash` Visual QA Critic review of `pacing_map.png`, `hook_5s.jpg`, `shots_01.jpg`, and `palette.jpg`!
