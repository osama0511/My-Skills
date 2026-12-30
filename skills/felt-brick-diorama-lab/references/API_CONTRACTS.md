# V7.2 / 10WH Single-Page API Contracts (`src/lib/` & `scripts/`)

> **Rule #1:** Copy exact keys & signatures below. **NEVER invent enum keys** (unknown keys silently fall back or render bald puppets / wrong moods!).

## 1. `studioShell.js`
```js
import { createStudioShell } from './lib/studioShell.js';
const shell = createStudioShell({
  container: document.body, profileId: 'draft_1080p30', // 'draft_1080p30'|'master_1080p60'|'master_2k60'
  mood: 'moonlit_sapphire_courtyard', goboStyle: 'canopy', // 'canopy'|'window'
  goboTarget: [0, 0.3, 0], shadowFrustum: 18, halfResBokeh: true,
  preserveDrawingBuffer: true, near: 0.20, far: 260, seed: 712026, grade: null,
});
// Returns: { profile, W, H, FPS, renderer, scene, camera, lighting, bokehPass, whipPass,
//            mats, ambientLife, applyCameraAndPost(camState, t), renderFrame() }
```
- **Post Chain:** `RenderPass(scene)` -> `GTAOPass(halfRes)` -> `RenderPass(lighting.atmosScene, clear=false)` -> `BokehPass(opaque depth, aperture: 0.00018, maxblur: 0.0052)` -> `UnrealBloomPass` -> `OutputPass(ACESFilmic+sRGB)` -> `CinemaFilmicWhipShader(clamped [0..1])`.
- **`shell.mats` (`tactileDioramaKit.js`):** `makePlasterMat`, `makeStoneMat`, `makeTimberMat`, `makeTerracottaMat`, `makeMarbleMat`, `makeFeltFoliageMat`, `makeWroughtIronMat`, `makeBrassMat`, `makeAwningMat`.

## 2. `lightingAndSkyV6.js`
- **EXACT 7 `V6_LIGHTING_MOODS` Keys** *(unknown mood falls back to `golden_village`!)*:
  `moonlit_sapphire_courtyard` (night, exp `0.84`) | `golden_village` (3300K golden, `0.96`) | `morning_sunlit` (daylight, `0.92`) | `cozy_hearth_interior` (indoor hearth, `0.98`) | `twilight_lanterns` (dusk, `0.98`) | `stormy_rain` (overcast, `0.96`) | `crimson_dawn` (sunrise, `0.96`).
- `setupTactileLightingV6({ renderer, scene, camera, width, height, mood, enableGTAO, gtaoHalfRes, goboStyle, goboTarget, interiorSeal, puppetEmissiveScale })` -- ONE mood per scene (`ERR-58`), interior shadow-sealing (`interiorSeal: true`), mood-scaled `puppetEmissiveScale`, and transparent FX strictly in `lighting.atmosScene` (`ERR-50`).

## 3. `universalBiomeKit.js`
```js
const world = createUniversalBiome({
  biome: 'courtyard', // 'courtyard'|'village'|'forest'|'interior'|'coastal'|'desert'
  groundFn: (x, z) => 0, pathCenterXFn: (z) => 0, pathHalfWidth: 2.0,
});
// API: getGroundY(x, z), registerObstacle({ id, x, z, radius, yMin, yMax, object }),
//      registerSolidMesh(mesh), solidMeshes, obstacles, checkCameraSightline(camPos, targetPos, opts)
```
- Helpers: `createBiomeWorld`, `createGroundedTerrainMesh`, `buildForestSteppingStones`, `buildForestFernsAndGrass`, `createGlowingMushroomCluster`, `createForestFirefliesAtmos`.

## 4. `plushFeltPuppet3D.js` & `plushAnimator.js` (Exact Valid Enums!)
- **`archetype`:** `'spice_merchant'` | `'harbor_sailor'`
- **`bodyType` (`PLUSH_BODY_PROFILES`):** `'standard'` | `'youth'` | `'wise_elder'` | `'plump_jolly'` | `'slim_agile'`
- **`headgear`:** `'turban'` (`turbanColor`, `turbanBandColor`) | `'sailor_cap'` (`capColor`, `capCuffColor`) | `'none'`
- **`hairStyle` *(10WH-3)*:** `'none'` | `'curly_tuft'` | `'parted_neat'` | `'spiky_short'` | `'bob_wavy'` | `'braided_bun'` (`hairColor`)
- **`beard`:** `'full_tufted'` | `'none'`
- **Scale & Outfit:** `scale` (`0.58` hero, `0.64` elder `ERR-53`), `hasVest`, `hasCloak`, `hasScarf`, `stripedSweater`, `skinColor`, `cheekColor`, `tunicColor`, `vestColor`, `vestTrimColor`, `cloakColor`, `sashColor`, `pantsColor`, `bootColor`, `stitchColor`, `irisColor`, `scarfColor`.
- **Hand Pose Keys (`applyRigState`):** **`handPoseL`** / **`handPoseR`** *(suffix `L`/`R` ONLY -- NEVER `l`/`r`-prefixed keys!)*
  - Valid poses: `'relaxed'` | `'open_welcome'` | `'point'` | `'fist'` | `'wave'` | `'pinch_explain'` | `'stop_palm'` *(seamless mittens + thumb; 0 separate fingers)*.
- **All 17 Flush 3D Mouths (`ERR-54`):** `'smile'`, `'warm_open'`, `'open_laugh'`, `'whisper_o'`, `'shock_o'`, `'tremble_cry'`, `'grit_teeth'`, `'pout'`, `'smirk'`, `'frown'`, `'flat_line'`, `'cat_smug'`, `'hmph_pinch'`, `'mischief_grin'`, `'manic_grin'`, `'wavy_fluster'`, `'angry_sneer'`.
- **6 Speech Visemes *(10WH-3)*:** `'closed'` | `'aa'` | `'ee'` | `'oo'` | `'fv'` | `'mbp'` + `mouthOpen` (`0..1`), `mouthWidth`, `mouthQuiver`.
- **Eye Modes:** `'open'`, `'wide'`, `'happy'`, `'blink'`, `'squeeze'`, `'star'`, `'flat_line'`, `'pinpoint'`, `'huge_glossy'`.
- **43 Expressions (`EXPRESSION_PRESETS`):** 19 Core (`Neutral`, `WarmTalk`, `Happy`, `Laugh`, `AweSparkle`, `Surprised`, `Gasp`, `Thinking`, `Smug`, `Angry`, `Determined`, `Worried`, `CryWelling`, `CryStreaming`, `CrySqueeze`, `NervousSweat`, `ShyWhisper`, `Relieved`, `Pout`) + 24 `REACTION_FAMILIES` (`Energy|Anger|Confidence|Instability|Evil|Shy|Hmph|Fuwa` × `Low|Mid|High`).
- **3D FX (`fx`):** `tears: 'none'|'welling'|'streaming'|'burst'`, `sweat`, `sparkles`, `breathPuff`, `headTremble`, `angerVein`, `angerSteam`, `gloomDrops`.
- **Methods:** `applyRigState(rig, { floorY, preventFloorPenetration: true })`, `composeExpression(spec, t)`, `applyExpression(name, opts)`, `attachProp('L'|'R', obj, { pos, rot, scale })`, `reachHandToWorld('L'|'R', vec3, opts)`, `setLightingMood(mood)`, `setEyeLook(dx, dy)`, `setBlush(0..2)`.
- **Animator (`plushAnimator.js`):** `createBaseRigState`, `evaluatePathWalk`, `layerGesture` (`'open_welcome'|'explain_talk'|'point_reveal'|'excited_wave'|'awe_cheeks'|'gasp_mouth'|'shrug_palms_up'|'hand_on_heart'|'hero_fist_pump'|'thinking_chin'`), `applyAutoLife`, `evaluateStairWalk`.

## 5. `cameraDirectorUniversal.js` & `actingDirectorUniversal.js`
- **UNIFIED SIGNATURE (BOTH):** **`evaluate(u, localT, globalT, ctxOrBaseRig)`** -- normalized `u` (`0..1`) FIRST, `localT` SECOND!
- **`cameraDirectorUniversal.js`:** `frameShot({ targetPos, targetHeight, shotSize, azimuthDeg, elevationDeg, lensMm })` *(exact 35mm portrait `9:16` FOV: `2*atan(35/(2*lensMm))`)*, `createViralCameraDirector(beats)` -> `{ beats, evaluate(t, ctx), getBeats(), getCutTimestamps(), getTransitionAudioMarkers() }`, `makeCamState`, `runSightlineAudit`.
- **`actingDirectorUniversal.js`:** `evaluateBlendedActingTimeline(phases, t, baseRig, { blendDur: 0.42 })`, `applyPoisedLookAt(rig, actorPos, actorYaw, targetFn, t, { leadSec, maxYaw: 0.34, maxPitch: 0.22, blend })`, `applySubtleBreathScale(puppet, t, { amp: 0.014, freq: 2.1 })`, `createPendulumLantern(mats, { scale, lightIntensity })` -> attach `[0, -0.095, 0.02]`, `handPoseR: 'fist'`, call `updatePendulum(t, { actorYaw, swingFwd, swingSide })` AFTER `applyRigState` + `root.updateMatrixWorld(true)`.

## 6. `speechDirector.js`, `sculptedTrees3D.js` & `auditSceneRuntime.js`
- **`speechDirector.js`:** `createSpeechDirector(voiceTimeline)` -> `evaluate(t)` (`{ speaking, viseme, mouthOpen, word, energy, browBoost, headNod, gestureEnergy }`), `applySpeechToRig(rig, speechState, opts)`, `snapBeatTimesToPauses(beats, voiceTimeline, { maxShiftSec })`.
- **`sculptedTrees3D.js`:** `createSculptedTree3D` / `createStorybookStreetTree3D(mats, { species: 'olive'|'citrus'|'oak'|'maple'|'pine', seed, scale, withStoneWell })`, `createPottedOliveTree3D`, `createPottedCypress3D`, `createSculptedFlowerBox3D(mats, { width, height, depth, flowerHex, seed })` *(merged geometry, bottom-origin `y=0`, 0 sphere blobs)*.
- **`auditSceneRuntime.js`:** `runSceneAudit({ scene, camera, actors, getGroundY, solidMeshes, beats, duration, evalAtTime })` -> `qa/math_audit.json`.

## 7. Turnkey CLI Scripts
- `scaffoldProject.mjs <dir> [--starter=universal|avenue]`
- `prepareVoice.mjs --audio vo.wav --out qa/voiceTimeline.json [--lang ar|en] [--speed 1.15] [--model small]`
- `studioRender.mjs --profile draft|master [--audit-only] [--proof-sheet qa/proof_sheet.png] [--workers 2] [--low-mem] [--out out/video.mp4]`
- `studioAudio.mjs --voice vo.wav --markers qa/audio_markers.json --out out/mix.wav [--duck-db -8] [--lufs -14.0]`
- `studioCaptions.mjs --video out/video.mp4 --audio out/mix.wav --timeline qa/voiceTimeline.json --out out/final_2k60.mp4 [--lang ar|en] [--rtl]`
- `preflightGate.mjs --project . --audit-json qa/math_audit.json [--allow-slow-cinematic]` *(EXIT 0 required)*
- `verifyFinalVideo.mjs out/final_2k60.mp4 [--draft] [--allow-slow-cinematic]` *(EXIT 0 required)*
