---
name: felt-brick-diorama-lab
description: Production Three.js-first vertical 9:16 Dual-Profile (`Draft 1080p30` -> `Master 2K 1440x2560 @ 60fps`) V7.2 / 10WH Universal Tactile Diorama Studio. Biome-agnostic 4-Pillar engine (`studioShell`, `universalBiomeKit`, `cameraDirectorUniversal`, `actingDirectorUniversal`), `sculptedTrees3D`, V6.4/10WH 3D Plush Puppets (`hairStyle`, 43 expressions, 17 flush mouths, 6-viseme `speechDirector` lip-sync), hollow-cabin cars & zero-clip ocean, turnkey CLI pipeline (`scaffoldProject`, `prepareVoice`, `studioRender`, `studioAudio`, `studioCaptions`), 0% BGM ElevenLabs SFX (`-14.0 LUFS`), and hard-exit CLI gates (`preflightGate`, `verifyFinalVideo` running `ffprobe` + `flaw_scan.py` + `/rea-video`).
---

# Tactile Diorama Studio (`felt-brick-diorama-lab` -- V7.2 / 10WH • 2K 60fps)

> **NON-NEGOTIABLE CORE LOCK:**
> 1. **Biome-Agnostic Tactile Diorama (`0%` Plastic Bricks):** Build ANY world (`courtyard`, `village`, `forest`, `interior`, `coastal`, `desert`) on the 4 Universal Pillars -- never reinvent plumbing or use bare uncalibrated lights (`ERR-55`).
> 2. **Exact API Keys ONLY:** Copy verified enums (`V6_LIGHTING_MOODS`, `archetype`, `headgear`, `hairStyle`, `beard`, **`handPoseL`/`handPoseR`**, 17 mouths, 6 visemes) verbatim from [`references/API_CONTRACTS.md`](./references/API_CONTRACTS.md).
> 3. **Speech-First Beats & Lip-Sync:** Build `voiceTimeline.json` BEFORE beats so cuts snap to pauses (zero mid-word cuts) and mouths lip-sync across all 17 flush `ERR-54` shapes.
> 4. **1-Zone Look-Lock + Hard Gates:** Prove ONE hero zone on `draft_1080p30` (`qa/proof_sheet.png` + close-up macros + `preflightGate.mjs` `EXIT 0`) BEFORE rendering `master_2k60` (`1440x2560 @ 60fps`), and NEVER mark COMPLETE before `verifyFinalVideo.mjs` exits `0` + `flash` QA Critic confirms `0` P0 defects.
> 5. **Locked Aesthetics:** Seamless plush mittens + thumb (`0` separate fingers, `ERR-52`); true 3D sculpted trees (`sculptedTrees3D.js`, `ERR-56`); `0% BGM` + ElevenLabs SFX ducked `-8 dB` under voice (`-14.0 LUFS / TP <= -1.5 dBFS`).

---

## 1. 6-Stage Turnkey 10WH / V7.2 Workflow

### Stage 1 -- Scaffold (`scaffoldProject.mjs`)
```powershell
node "C:\Users\sffm2\.gemini\config\skills\felt-brick-diorama-lab\templates\scaffoldProject.mjs" "<project-dir>"
```
Default `--starter=universal` initializes `window.__STUDIO__`, `src/lib/`, BOM-free `package.json`, `<link rel="icon" href="data:,">`, `scripts/`, and `PRODUCTION_CHECKPOINT.md` (use `--starter=avenue` ONLY for 360° city-avenue stories). Fill **Section 1.5 Pre-Code Sign-Off** (zero `PENDING` items -- `preflightGate.mjs` rejects incomplete checkpoints!).

### Stage 2 -- Speech-First Audio Prep (AR / EN)
Draft & lint the script with [`references/viral-story-scriptwriter.md`](./references/viral-story-scriptwriter.md), then extract real `faster-whisper` word timestamps + pause boundaries BEFORE writing camera beats:
```powershell
node scripts/prepareVoice.mjs --audio audio/vo.wav --out qa/voiceTimeline.json --lang ar --speed 1.15
```

### Stage 3 -- Build Scene (Any Biome on 4 Pillars)
- **Pillar 1 (`studioShell.js`):** Init **ONE** mood per scene (`ERR-58`) via `createStudioShell({ mood, goboStyle, shadowFrustum: 18, halfResBokeh: true })`; place all transparent FX in `lighting.atmosScene` (`ERR-50`).
- **Pillar 2 (`universalBiomeKit.js` + `sculptedTrees3D.js`):** Ground props/trees/boots at `world.getGroundY(x, z)`, register trunks/walls via `registerObstacle` & `registerSolidMesh`, and seal the 360° horizon (`interiorSeal: true` indoors).
- **Pillar 3 (`plushFeltPuppet3D.js` + `actingDirectorUniversal.js` + `speechDirector.js`):** Create cast via verified `API_CONTRACTS.md` keys (`scale: 0.58` hero / `0.64` elder, `ERR-53`), drive walks with `evaluatePathWalk` (`2.3–2.7 u/s`), blend acting with `evaluateBlendedActingTimeline` (`evaluate(u, localT, globalT, baseRig)`), protect `baseScale` via `applySubtleBreathScale`, hang lanterns with `createPendulumLantern`, and lip-sync via `createSpeechDirector(voiceTimeline)` + `applySpeechToRig`.
- **Pillar 4 (`cameraDirectorUniversal.js`):** Author fast viral beats (`1.2–1.8s` mean, `<= 2.4s` cap, `|Δθ| >= 30°`) using `frameShot(...)` and `snapBeatTimesToPauses(beats, voiceTimeline)`, auto-emitting Whoosh markers.

### Stage 4 -- Staged Proof-Sheet + Runtime Audit + Preflight Gate (BEFORE `2K 60fps`!)
```powershell
node scripts/studioRender.mjs --profile draft --audit-only --proof-sheet qa/proof_sheet.png
node scripts/preflightGate.mjs --project . --audit-json qa/math_audit.json
```
Inspect `qa/proof_sheet.png` + close-up macros (mouths, grips, cabins/boats, grounded feet) via read-only `Model: "flash"` QA Critic (`0` P0 defects). `preflightGate.mjs` MUST exit `0`.

### Stage 5 -- Fast GPU Render + 3-Stem Ducked Audio + Arabic RTL Captions
```powershell
node scripts/studioRender.mjs --profile master --out out/video_no_captions.mp4
node scripts/studioAudio.mjs --voice audio/vo.wav --markers qa/audio_markers.json --out out/mix.wav
node scripts/studioCaptions.mjs --video out/video_no_captions.mp4 --audio out/mix.wav --timeline qa/voiceTimeline.json --out out/final_2k60.mp4 --lang ar --rtl
```
- `studioRender.mjs --profile master`: `1440x2560 @ 60fps`, persistent Chrome worker pool + `h264_qsv` auto-probe (`--low-mem` if constrained).
- `studioAudio.mjs`: `0% BGM`, voice + ElevenLabs SFX (`assets/sfx/`), sidechain `-8 dB` ducker + 2-pass `loudnorm` (`-14.0 LUFS / TP <= -1.5 dBFS`).
- `studioCaptions.mjs`: Headless Chrome RTL overlay (connected Arabic script, zero `libass` mirroring `ERR-48`).

### Stage 6 -- Hard Final Verification Gate (`verifyFinalVideo.mjs`)
```powershell
node scripts/verifyFinalVideo.mjs out/final_2k60.mp4
```
MUST exit `0` (`ffprobe` + `ebur128` + real `flaw_scan.py` + fresh `--force --ocr off` `/rea-video`). Send `pacing_map.png`, `hook_5s.jpg`, `shots_01.jpg`, and `palette.jpg` to `Model: "flash"` Visual QA Critic (`0` P0 defects) before completing!

---

## 2. Companion Skills & Active Reference Manuals

- **Companions:** `/ytb-research` + `/youtube-agent` (hooks/lint) | `/3d-scene-life` + `/claymation-3d-studio` (3-tier dressing/Gobos/normals) | `/threejs-scene-director` + `/camera-choreography` + `/hyperframes` (blocking/speed-ramps/seams) | `/rea-video` + `/toon-video-studio` (forensics/Sculta `.glb`).
- **Active Hot-Path Docs** *(read ONLY these 5; `references/legacy/` is archive-only -- DO NOT read in normal runs!)*:
  1. [`references/API_CONTRACTS.md`](./references/API_CONTRACTS.md) -- Single-page copy-paste signatures, exact enums & CLI flags *(read first!)*.
  2. [`references/ACTIVE_PITFALLS_V7.md`](./references/ACTIVE_PITFALLS_V7.md) -- `ERR-01..ERR-64` gate enforcement map + Top 18 visual pitfalls.
  3. [`references/avenue-visual-dna-recipe.md`](./references/avenue-visual-dna-recipe.md) -- 5 rules for instant Pass-1 look-lock.
  4. [`references/v6-tactile-diorama-and-lighting.md`](./references/v6-tactile-diorama-and-lighting.md) -- Visual identity, 6 pillars, vehicles/ocean & export specs.
  5. [`references/viral-story-scriptwriter.md`](./references/viral-story-scriptwriter.md) -- 7-act Arabic/bilingual script blueprint & handoff.
