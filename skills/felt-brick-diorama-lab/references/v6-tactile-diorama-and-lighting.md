# V7.2 / 10WH Tactile Diorama, Lighting & Craft Doctrine

> **Unified Standard:** Build ANY story biome (`courtyard`, `village`, `forest`, `interior`, `coastal`, `desert`) on the **4 Universal Pillars** via `scaffoldProject.mjs` (`--starter=universal` default; `--starter=avenue` optional for city streets). Copy exact signatures & enums from [`API_CONTRACTS.md`](./API_CONTRACTS.md).

## 1. Visual Identity (`0%` Plastic Bricks by Default)
- **`tactile_diorama` (DEFAULT):** Laika / Aardman / Pixar miniature craft (`createTactileMaterialPack`: troweled plaster w/ `applyVerticalAOGradient`, veined marble, chamfered timber, mossy stone, woven awnings, sculpted 3D foliage) adapted to ANY setting -- **0% forced toy studs or domes**.
- **Legacy opt-in ONLY:** `brickEngine.js` / `hybridAssetKit.js` are reserved strictly if the user explicitly requests toy bricks.

## 2. The 6 Non-Negotiable Production Pillars

### Pillar 1 -- Biome-Adaptive Worlds, Sculpted Trees (`ERR-56`) & `ERR-53` Scale
- **Shared Ground & Obstacles (`universalBiomeKit.js`):** Ground every prop/tree/boot at `world.getGroundY(x, z)` and register trunks/walls via `registerObstacle` & `registerSolidMesh`.
- **True 3D Trees (`sculptedTrees3D.js`, `ERR-56`):** `createSculptedTree3D` / `createStorybookStreetTree3D` (`olive|citrus|oak|maple|pine`), `createPottedOliveTree3D`, `createPottedCypress3D`, `createSculptedFlowerBox3D` (`CatmullRomCurve3` branches + micro veined leaves, `y=0` bottom-origin -- ZERO sphere blobs or giant paddles).
- **360° Seal & 3-Tier Dressing (`< 30%` empty):** Close all 4 compass vistas (ground `>= +20u` past frustum, `ERR-29`), seal interior ceilings (`interiorSeal: true`), and layer Macro + Meso + Micro clutter.
- **`ERR-53` 1:1 Scale (`1u ≈ 0.95m`):** Hero `0.58` (`1.62u`), Elder `0.64` (`1.84u`), Car `4.86x2.28x2.09u` (`scale 1.26`, roof `> Hero`), Door `>= 3.10u`, Balcony `>= 4.90u`, Sidewalk `>= 4.60u`.

### Pillar 2 -- Cinema Lighting, Gobos, `GTAOPass` & Opaque-Depth `BokehPass`
- Never bypass `createStudioShell` / `setupTactileLightingV6` (`ERR-55`), and keep **ONE mood per scene (`ERR-58`)**.
- **7 Calibrated Moods (`V6_LIGHTING_MOODS`):** `moonlit_sapphire_courtyard`, `golden_village`, `morning_sunlit`, `cozy_hearth_interior`, `twilight_lanterns`, `stormy_rain`, `crimson_dawn` -- with interior shadow-sealing + `puppetEmissiveScale`.
- **Post Chain:** `RenderPass(scene)` -> `GTAOPass(halfRes)` -> `RenderPass(atmosScene, clear=false)` -> `BokehPass(aperture: 0.00018, maxblur: 0.0052)` -> `UnrealBloomPass` -> `OutputPass` -> `CinemaFilmicWhipShader(clamped [0..1])`.
- **Gobo + `>= 2` Ambient Life Layers:** `SpotLight.map` (`canopy`|`window`) + all transparent motes (`nearExcludeDist > 1.95u`, `ERR-23`), shafts, smoke, rain, fireflies in `lighting.atmosScene` (`ERR-50`).

### Pillar 3 -- V6.4 / 10WH Plush Puppets, 6-Viseme Lip-Sync & Poised C2 Acting
- **Craft:** GLSL wool-fuzz Fresnel rim + night-safe skin SSS, glass-doll eyes + 3D eyelids, 6 `hairStyle` presets (`10WH-3`), 5 `PLUSH_BODY_PROFILES`, live scarves/cloaks, **seamless plush mittens + thumb (`0` separate fingers `ERR-52`, suffix keys `handPoseL`/`handPoseR`)**.
- **Faces & Lip-Sync:** 43 expressions (19 Core + 24 `8x3` `REACTION_FAMILIES`), 17 flush `ERR-54` `conformMouthObj` mouths (`0%` cheek poke-through), and 6-viseme `speechDirector` (`'closed'|'aa'|'ee'|'oo'|'fv'|'mbp'`) synced to `voiceTimeline.json`.
- **Poised Acting:** C1 `evaluatePathWalk` (`2.3–2.7 u/s`, `torsoLeanX <= 0.09`, exact `floorY` clamp), C2 `evaluateBlendedActingTimeline` (`evaluate(u, localT, globalT, baseRig)`), `applyPoisedLookAt`, `applySubtleBreathScale` (`ERR-61`), and `createPendulumLantern` (`ERR-62`). Dramatic beats use sincere `CryWelling`/`CryStreaming` (never slapstick stars).

### Pillar 4 -- Speech-Aligned Fast Viral Camera (`cameraDirectorUniversal.js`)
- `1.2–1.8s` mean beat (`<= 2.4s` cap), snapped to pauses via `snapBeatTimesToPauses` (zero mid-word cuts), `|Δθ| >= 30°`, `STILL <= 2%`, `PACE >= 12–25 px/f`, dynamic roll `±3–7°`, 35mm portrait `frameShot(...)`, Expo whip-entries, Back-Out Snap-Zooms, and auto Whoosh markers.
- Pre-render audited by `auditSceneRuntime.js` (`cameraCheckV63` + multi-actor `audit-overlap` per beat + `runSightlineAudit` + ground/solid checks -> `qa/math_audit.json`).

### Pillar 5 -- Hollow-Cabin Vehicles & Zero-Clip Ocean (`ERR-55`)
- **`objectPhysicsV65.js`:** Separate doors, floorboard, bench, dashboard/wheel, arched roof (`roofY >= 1.92`, `>= +18cm` driver headroom), popping hood, steam/smoke, ballistic debris, `48ms` Hit-Stop shards.
- **`oceanAndCoastalKit.js`:** Analytical waves (`evaluateWaveHeight`/`Normal`) + GLSL `uBoatPos/Yaw/Half` hull exclusion (`0%` water in deck) + `islandZones` shore wave damping.

### Pillar 6 -- Dual-Profile GPU Render, `0% BGM` Audio & Hard Gates
- **`studioRender.mjs`:** `draft_1080p30` (`1080x1920 @ 30fps`) proof sheet + macros + `preflightGate.mjs` (`EXIT 0`) -> `master_2k60` (`1440x2560 @ 60fps`, persistent Chrome workers + `h264_qsv` auto-probe, `--low-mem` optional, `H.264 High@L5.1`, `bt709`, `CRF 16`).
- **`studioAudio.mjs` & `studioCaptions.mjs`:** `0% BGM`, voice + 59 ElevenLabs SFX (`assets/sfx/`), sidechain `-8 dB` ducker + 2-pass `loudnorm` (`-14.0 LUFS / TP <= -1.5 dBFS`), headless Chrome RTL captions.
- **`verifyFinalVideo.mjs`:** MUST exit `0` (`ffprobe` + `ebur128` + real `flaw_scan.py` + fresh `--force --ocr off` `/rea-video`) + `flash` QA Critic review.
