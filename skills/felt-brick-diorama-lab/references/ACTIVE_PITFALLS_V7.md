# Active Pitfalls & Gate Map (`V7.2 / 10WH` -- `ERR-01` -> `ERR-64`)

> Replaces the 121 KB error log on the hot path. Full historical post-mortems live in `references/legacy/error-registry-archive-v1-v7.md` *(archive-only -- DO NOT read during normal runs)*.

## Part A -- Auto-Enforced by Hard CLI Gates

| Tool | Auto-Blocked Rules (`EXIT 1` on Violation) |
| :--- | :--- |
| **`preflightGate.mjs`** | Incomplete/`PENDING` `PRODUCTION_CHECKPOINT.md`, missing `createStudioShell` / V6 lighting/Bokeh/Whip (`ERR-55`), sphere-blob trees (`ERR-56`), `Math.sin` treadmill legs (`ERR-52`), direct `bodyRoot.scale.set` (`ERR-61`), `.slice(0,1)` single-actor audit cheats (`ERR-57`), multi-zone `root.visible` + `sunLight` leaks (`ERR-58`), sluggish beats `> 2.4s` / mean `> 2.2s` (`ERR-59`), non-throwing audits (`ERR-60`), and failed `qa/math_audit.json`. |
| **`auditSceneRuntime.js`** *(+ `cameraCheckV63`, `audit-overlap`, `runSightlineAudit`)* | Multi-actor 9:16 overlap/headroom across EVERY beat (`ERR-08/57`), camera wall/lamp/car near-clips & axis jumps `|Δθ| >= 30°` (`ERR-43`), `STILL <= 2%`, `PACE >= 10 px/f`, obstacle sightline occlusion (`ERR-08/63`), boot ground contact vs `getGroundY(x, z)` (`ERR-15/57`), solid mesh penetration (`ERR-36/47`). |
| **`verifyFinalVideo.mjs`** | `ffprobe` stream/`moov atom` integrity (`1440x2560 @ 60fps` master or `1080x1920 @ 30fps` draft, `ERR-46`), `ebur128` (`-15.5..-13.0 LUFS`, `TP <= -0.8 dBFS`, `ERR-64`), real `flaw_scan.py` flicker/pop scan (`ERR-43`), fresh `--force --ocr off` `/rea-video` `measure.py` (`ERR-42/59/60`). |

## Part B -- Top 18 Active Human / Visual Judgment Pitfalls

### World, Scale & Lighting
1. **`0%` Plastic Bricks (`ERR-25/55`):** Default `tactile_diorama` only (plaster w/ `applyVerticalAOGradient`, marble, chamfered timber, mossy stone) -- never glossy studs or bare lights.
2. **Strict `ERR-53` 1:1 Scale (`1u ≈ 0.95m`):** Hero `0.58` (`1.62u`), Elder `0.64` (`1.84u`), Car roof `>= 2.09u > Hero`, Door `>= 3.10u`, Balcony `>= 4.90u`, Sidewalk `>= 4.60u`.
3. **One Mood Per Scene + Interior Shadow-Sealing (`ERR-29/58`):** Dedicated `createStudioShell` per mood; `interiorSeal: true` + full ceiling indoors; 360° horizon seal outdoors.
4. **Daylight Chiaroscuro Contrast (`ERR-09/55`):** Warm key/practicals vs cool shadows + `SpotLight.map` Gobo + satin floor sheen; reject flat washed-out beige (`brightness > 0.62`, `saturation < 0.28`).
5. **Sculpted 3D Trees ONLY (`ERR-56`):** Use `sculptedTrees3D.js` (`CatmullRomCurve3` branches + micro veined leaves, `y = 0` bottom-origin) -- zero sphere blobs or giant paddles.
6. **Hollow-Cabin Cars & Zero-Clip Ocean (`ERR-55`):** `objectPhysicsV65.js` (`>= +18cm` headroom above driver's cap) and `oceanAndCoastalKit.js` (GLSL `uBoatPos` exclusion + `islandZones` damping).
7. **Isolated `atmosScene` (`ERR-23/44/50`):** Keep dust motes, shafts, smoke, rain, fireflies in `lighting.atmosScene` with `nearExcludeDist > 1.95u` (zero GTAO dark squares, zero lens blockers).

### Cast, Grounding, Lip-Sync & Props
8. **Grounded Feet (`ERR-15/16/57`):** Seat every puppet/prop/tree at `world.getGroundY(x, z)` and pass `floorY` to `applyRigState(..., { floorY, preventFloorPenetration: true })`.
9. **Exact Verified Keys (`ERR-52/63`):** Use ONLY `API_CONTRACTS.md` enums (`archetype`, `headgear`, `hairStyle`, `beard`) and **suffix-only `handPoseL`/`handPoseR`**; keep seamless mittens + thumb (`0` separate fingers).
10. **`baseScale` Guard (`ERR-61`):** NEVER call `bodyRoot.scale.set()` directly (wipes `0.58` -> `1.0` giant bug); use `applySubtleBreathScale` or `rig.squashY`.
11. **Poised C2 Acting (`ERR-14/52/61`):** C1 `evaluatePathWalk` (`2.3–2.7 u/s`, `torsoLeanX <= 0.09`), C2 `evaluateBlendedActingTimeline` (`blendDur: 0.42–0.45s`), calm `applyPoisedLookAt` (`maxYaw <= 0.34`, `maxPitch <= 0.22`).
12. **Gravity Pendulum Props (`ERR-17/62`):** Seat lantern handles inside palm (`[0, -0.095, 0.02]`, `handPoseR: 'fist'`) via `createPendulumLantern`, calling `updatePendulum` AFTER `applyRigState` + `root.updateMatrixWorld(true)`.
13. **6-Viseme Lip-Sync on 17 Flush Mouths (`ERR-12/54`):** Drive speaking cast via `speechDirector` (`'closed'|'aa'|'ee'|'oo'|'fv'|'mbp'` + `mouthOpen`); macro-verify `0%` cheek poke-through.

### Camera, Audio, Captions & Pipeline
14. **No Mid-Word Cuts (`ERR-42/59`):** Snap cuts to pauses via `snapBeatTimesToPauses(beats, voiceTimeline)`, targeting `1.2–1.8s` mean beat (`<= 2.4s` max) and `|Δθ| >= 30°`.
15. **Full-Path Clearance & Continuity (`ERR-06/07/40/43/47`):** Audit full trajectories, preserve cut continuity (no `Dive Rewind`), open doors `> 35°` clear of actors, avoid flat `90°` profile dialogue.
16. **`0% BGM` + `-14.0 LUFS` Audio (`ERR-64`):** Mix voice + ElevenLabs SFX via `studioAudio.mjs` (sidechain `-8 dB` ducker + 2-pass `loudnorm`, `TP <= -1.5 dBFS`).
17. **Connected Arabic RTL Captions (`ERR-44/48`):** Burn via `studioCaptions.mjs` (headless Chrome RTL overlay, `1–3` words/card at `top: 70%`, zero mirrored punctuation).
18. **Windows / GPU Hygiene (`ERR-45/46/64`):** Write JSON BOM-free via Node, include `<link rel="icon" href="data:,">`, use `studioRender.mjs` (`--low-mem` if needed), and inspect `qa/proof_sheet.png` + macros via `Model: "flash"` BEFORE `master_2k60`!
