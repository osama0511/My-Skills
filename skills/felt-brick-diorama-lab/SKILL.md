---
name: felt-brick-diorama-lab
description: Production Three.js-first vertical 9:16 (1080x1920, 30fps) v4.0 studio skill for building viral IP-safe "2.5D Layered Mottled Wool-Felt & Cardstock Chibi Puppets inside Glossy Interlocking Toy-Brick Worlds" shorts. Proven on 4-environment multi-shot production (Ali Baba v7: 63/80, flaw_scan 0 PASS, 10/10 0% BGM Foley audio, 9/10 orphan-free 70% captions), combining Nano Banana reference + Side-by-Side Critic, StrictBrickBuilder (Overlaps 0), 4-mood studio lighting + f/2.0 BokehShader calibration, grounded waist-pivot 2.5D puppets & cohesive felt crowds, /threejs-scene-director audit-overlap.js gating, pre-stitch visual proof sheets, and 60fps InstancedMesh Interactive Physics/VFX — with an active v5.0 roadmap toward 75+/80 SHIP.
---

# Felt-on-Bricks Diorama Studio (Three.js-First, 9:16 Vertical — v4.0)

Build viral **9:16 vertical (`1080×1920`, `30fps`)** animated shorts combining **tactile matte 2.5D layered wool-felt & cardstock chibi puppets** with **museum-grade glossy injection-molded interlocking toy-brick worlds** and **interactive toy-brick physics/VFX** in **Three.js** — **graphics-first with ZERO HUD/UI chrome** and **100% IP-safe** (plain smooth blank chamfered studs; never reference third-party brick trademarks in generated assets, captions, code, or UI).

> **Project Status & Roadmap:** See [`CHECKPOINT.md`](./CHECKPOINT.md) for current verified milestones, exact stopping point, and upcoming development phases.

---

## 1. Companion Skills & Strict Role Separation

| Pillar | Skill / Module | Role |
| :--- | :--- | :--- |
| **World, Optics & Interactive FX (This Skill)** | `/felt-brick-diorama-lab` + `templates/` | Three.js-first `StrictBrickBuilder`, ABS/polycarbonate materials, PMREM studio softboxes, dual staging (`Plinth` & `Open Horizon`), Village & Urban Barcelona kits, and `InstancedMesh` Interactive Vehicles/Crash/Explosion VFX. |
| **Director Blocking, Lighting & Audit Gate** | `/threejs-scene-director` (`../threejs-scene-director/`) | Quantitative Katz `I/L/A` blocking (`0%` character overlap), `180°` Line-of-Action continuity, `9:16` UI safe zones, 3-point + 2.5D cylindrical normal rim lighting separation (`CR >= 3.0:1`), and mandatory pre-render `scripts/audit-overlap.js` gate. |
| **Characters** | `/felt-chibi-characters` + `templates/feltPuppet25D.js` | Story-adaptive, unnamed 2.5D layered felt & cardstock chibi puppets (`scale = 0.37–0.50`), `createCylindricalNormalMap(0.68)` + `shadowSide: DoubleSide`, wool bump + albedo-tinted sheen, 3D stitches, stepped 1-frame expressions, 7-frame squash-and-stretch pops, and hard `α_edge >= 25°` yaw clamping. |
| **Camera Rhythm** | `/camera-choreography` + `templates/cameraChoreography.js` | High-energy `0.6–1.8s` vertical `9:16` beats via a 3-node rig (`Camera_Root -> Camera_Aim -> Camera`), Expo/Back/Whip/Cut-the-Curve speed-ramps, legal `[8°, 22°]` mid-whip Dutch peak settling cleanly to `0°`, deterministic impact shake, and living micro-drift. |

---

## 2. Zero-Pause Reference-Guided Production Workflow (Any Biome!)

Because every video story demands a different world — **European city streets (e.g., Barcelona), cafes, factories, harbors, offices, rooftops, deserts, or storybook villages** — NEVER guess a new biome blindly in code. Follow this exact **4-Stage Zero-Pause Pipeline**:

1. **Stage 1 — Generate `9:16` Look-Dev Reference Image (`image-generator` / Nano Banana):**
   - Generate a clean `9:16` vertical Look-Dev reference image depicting the target toy-brick architecture, density, color harmony, lighting mood, plain smooth blank studs (zero logos/text), and tiny matte 2.5D felt characters showing true minifigure-to-architecture scale.
   - Stage the image into `<Artifact Directory Path>/browser_sandbox/references/<biome>_ref.jpg` so the visual critic can inspect it directly.
2. **Stage 2 — Build Zero-Overlap Three.js Biome + Apply `/threejs-scene-director`:**
   - Build modular, strictly grid-aligned Three.js geometry (`Overlaps: 0 (Grid Verified)`, exact `_getRoundGeo` heights, enclosed glowing interiors, grounded 4-tier/5-tier botanical trees, Golden Minifigure Scale).
   - Stage characters using verified **Katz `I`-Pattern / `A`-Pattern / `L`-Pattern** formations (`0%` overlap, never one actor standing behind another!), lock all camera cuts to the **180° Line-of-Action**, apply **2.5D cylindrical normal map + opposite-side Rim + `>= 3500K` Warm-Key/Cool-Fill separation**, and wire any required interactive vehicles/debris/explosions via `templates/interactiveWorldFX.js`.
3. **Stage 3 — Dual Automated + Side-by-Side Visual Critic Audit:**
   - **Gate A (Automated Math Gate):** Execute `auditScene(...)` from `../threejs-scene-director/scripts/audit-overlap.js` across `Hero` + ALL camera presets (`allPassed === true`, `totalErrors === 0`, `maxOverlapRatio === 0`, `auditFigureGroundSeparation` `CR >= 3.0:1`).
   - **Gate B (Side-by-Side Visual Critic — `browser` subagent with `Gemini Neon (High)`):** Instruct the critic to read `<biome>_ref.jpg` via `read_file`, audit `9:16` Hero + Bokeh-OFF close-ups + Golden Hour + Interactive FX states, and grade **(A) Structural Integrity** (`Overlaps: 0`, zero floating/clipping parts) and **(B) Side-by-Side Artistic Fidelity vs. Nano Banana Reference**.
4. **Stage 4 — Targeted Polish & Final Verification (Max 2 Loops):**
   - Resolve every P0 structural issue, audit-gate error, and major P1 artistic gap, rebuild, re-verify `7/7 PASS` + `Overlaps: 0`, and deliver the verified `9:16` scene alongside the Nano Banana reference.

---

## 3. Production Architecture & Clean Reusable Modules (`templates/`)

Start every new vertical short by assembling a clean **graphics-first Three.js scene** (no Look-Dev HUD or debug clutter in final renders) from these battle-tested ES modules:

1. [`templates/brickEngine.js`](./templates/brickEngine.js) — `StrictBrickBuilder` with integer 3D occupancy map (`Overlaps: 0`), exact LDU ratios (`SEAM_GAP = 0.024`, uniform `0.03` bevels), blank smooth studs, exact `_getRoundGeo(size, hPlates)`, sculpted arches, curved slopes, balusters, 4-sided recessed framed mullioned windows with thin `0.18` flush shutters, scalloped botanical leaf clusters, ABS micro-wear bump, and `InstancedMesh` batching.
2. [`templates/lightingAndSky.js`](./templates/lightingAndSky.js) — Procedural multi-mood sky dome + `PMREMGenerator` softbox reflections + `2048×2048` `PCFSoftShadowMap`, exposing `hemiLight`, `fillLight`, `rimLight`, and `bloomPass` for **4+ lighting-contrasted moods** (`daylight`, `golden`, `torchlit_cave_chiaroscuro`, `crimson_dusk_silhouette`), opposite Silhouette Rim (`θ = -150°`), physical `decay = 2` practicals, `auditFigureGroundSeparation`, calibrated linear `THREE.Fog`, and `EffectComposer` with the **v4.0 `BokehShader.js` `f/2.0` aperture fix** (`aperture = t*t*0.0082`, `maxblur = 0.004 + t*0.0175`, default slider `68`) + `UnrealBloomPass` + `ACESFilmicToneMapping`.
3. [`templates/environmentPatterns.js`](./templates/environmentPatterns.js) — Reusable Storybook Village & Dual-Staging primitives (`buildCollectorPlinth`, `buildOpenHorizonBase` with full-scale 2-story neighbor homes & 4-tier horizon trees, `addBotanicalTree`, `addConnectedLanternHead`, `buildBobbingRowboat`, `buildArchedStoneBridge`, `buildBrickClouds`).
4. [`templates/urbanStreetPatterns.js`](./templates/urbanStreetPatterns.js) — Reusable Urban City / Mediterranean Street Canyon builders (`buildBarcelonaBuilding`, `addSidewalkTree`, `addCafeTableSet`, `buildVintageScooter`, `buildFestoonStringLights`, `buildBarcelonaStreet` — verified `Overlaps: 0`).
5. [`templates/feltPuppet25D.js`](./templates/feltPuppet25D.js) — Parametric v4.0 2.5D layered wool-felt & cardstock puppet factory featuring exported mottled wool-felt `makeFeltMat(hex)` (reusable across hero & cohesive crowd puppets), neutral charcoal-umber contact AO (`rgba(12,8,6,0.94)`), smooth `64`-seg `squircleShape` + `bevelSegments: 5`, **Grounded Waist-Pivot (`feetBounce -> waistPivot`)** keeping boots planted during `leanZ` tilts, `createCylindricalNormalMap(0.68)`, `shadowSide: THREE.DoubleSide`, hard `α_edge >= 25°` yaw clamping, no-blink `Angry` guard, stepped 1-frame expressions, 7-frame pops, and `attachHandProp(..., { gravityLock })` with mandatory **`scale.setScalar(0.0001)` hidden-prop `Box3` collapse**.
6. [`templates/cameraChoreography.js`](./templates/cameraChoreography.js) — Deterministic 3-node vertical `9:16` camera rig with both `VERTICAL_CAMERA_PRESETS` (Village) and `URBAN_CANYON_CAMERA_PRESETS` (180°-locked Barcelona `7/7 PASS`), plus deterministic `shakeEvents` for 30fps video exports.
7. [`templates/interactiveWorldFX.js`](./templates/interactiveWorldFX.js) — Pure Three.js `InstancedMesh`-pooled interactive physics & VFX engine: articulated toy-brick vehicles (4 spinning wheels, suspension bob, pop-open hood, detachable bumper), destructible crate barricades, 110+ ballistic rigid-body bouncing bricks/studs, chunky interlocking toy-brick explosion clusters, cobblestone shockwave rings, dynamic blast `PointLight`, `48ms` hit-stop, and orchestrated action timelines.
8. [`templates/cameraCheck.js`](./templates/cameraCheck.js) — Zero-render pre-flight camera motion gate (`STILL <= 8%`, `PACE >= 2.0 px/f` per shot, `ROLL <= 18°`, `NaN`) guaranteeing true 3D cinematic movement (never tripod-locked shots!).
9. [`templates/renderShots.mjs`](./templates/renderShots.mjs) — Generic v4.0 multi-environment production runner: `--audit-only` + multi-set Critic hero stills, comma-separated `--only shotA,shotB` surgical patching, **orphan-free phrase-aware `1–3` word caption chunker** (`buildOrphanFreeCaptions` with atomic proper-name & dangling-preposition guards), isolated all-intra FFmpeg encoding, and **automatic dynamic 7-column all-shots visual proof sheet (`all_shots_proof_sheet.png`)**.
10. [`templates/editorial/`](./templates/editorial/) — Decoupled Remotion 4 + GSAP 3 editorial finishing layer (`MotionSeam.tsx` `cut_the_curve`/`zoom_through`/`inverse_zoom`/`micro_dissolve`, `Inserts.tsx`, and `BilingualCaptions.tsx` verified at **`top: "70%"`**) stitching isolated per-shot all-intra Three.js clips (`shots/shot_XX.mp4`) from `timeline.json`.

---

## 4. Reference Manuals (Progressive Disclosure)

1. **[Brick Visual DNA, Materials & Studio Lighting](./references/brick-visual-dna-and-materials.md)** — LDU geometry ratios, per-set matte plaster/rock vs glossy `24`-seg studded floors, anti-glare thresholds, mottled wool-felt, 4-mood multi-environment lighting, `PointLight >= 3.5u` rule, and calibrated `f/2.0` `BokehShader.js` optics.
2. **[Strict Occupancy Grid, Zero-Floating Gravity & Craft Rules](./references/strict-grid-and-gravity-rules.md)** — Single-builder priority build order, exact round-height rules, 4-sided recessed windows with enclosed glowing interiors, roof-piercing chimneys, grounded 4-tier trees, flush Open Horizon alignment, and Bokeh-OFF QA protocol.
3. **[Golden Minifigure Scale & 9:16 Vertical Framing](./references/scale-and-vertical-framing.md)** — Mathematical scale ratios linking 2.5D puppets to doors, ceilings, furniture, streetlamps, trees, and neighbor homes, plus `9:16` (`1080×1920 @ 30fps`) framing.
4. **[Urban City Architecture, Director Blocking & Interactive World FX](./references/urban-and-interactive-patterns.md)** — `16`-stud portrait street canyon math, zero-overlap arches/sconces below awnings, dark cobblestone `CR > 4:1` contrast, chibi `I`-pattern blocking, cylindrical 2.5D lighting, `InstancedMesh` debris pooling, hit-stop, camera shake, and reset hygiene.
5. **[Multi-Shot Production & Export Architecture (v4.0)](./references/multi-shot-production-architecture.md)** — End-to-end 6-stage decoupled workflow across 4 lighting-contrasted environments: `10/10` native `edge-tts` + `0%` BGM Foley -> `--audit-only` gates -> multi-set Critic -> isolated all-intra renders -> **mandatory pre-stitch visual proof sheet** -> Remotion 4 + GSAP `MotionSeam` + `70%` captions -> `flaw_scan` (`0 PASS`) + Blind 8-Row Rater.
6. **[Ali Baba v4.0 Production Playbook & Road to 75+/80 SHIP (`v5.0`)](./references/ali-baba-lessons-and-75plus-playbook.md)** — Verified `63/80` (`flaw_scan: 0 PASS`) Ali Baba benchmark metrics, the exact `10/10` audio & `9/10` caption recipes, **all 10 solved Three.js production traps**, and the active `v5.0` R&D plan (`R3 Sets 6->9`, `R4/R5 7->9`, `R2 8->9+`).
7. **[Project Status & Checkpoint](./CHECKPOINT.md)** — Current standing (`v4.0`), verified milestones, and active `v5.0` development roadmap.

---

## 5. Non-Negotiable Production Rules

1. **Three.js-First, Graphics-First, Vertical `9:16`:** Default render resolution `1080×1920`, `30fps` deterministic `update(t)` / `evaluateAt(t)`; zero Look-Dev HUD in exported videos; zero third-party brick trademarks anywhere.
2. **Mathematically Zero Overlaps (`Overlaps: 0`):** One unified `StrictBrickBuilder` (`strict: true`, explicit `bounds`), priority build order (structures first, terrain fill last with `skipIfOccupied: true`).
3. **Zero Floating Parts:** Exact `_getRoundGeo(size, hPlates)`, sunk trunks + flush root flares/collars, 100% flush lantern caps (`4p` total head height), continuous chimneys built before roof slopes, wall-bracket-anchored festoon cables.
4. **Hard Director Pre-Render Gate (`/threejs-scene-director`):** Never render a shot where `auditScene` fails (`LOS_OCCLUSION`, `CHARACTER_OVERLAP > 10%`, `PROP_OCCLUSION`, `HEAD_CLIPPED`, `EDGE_CLIPPED`, `EDGE_ON_25D < 12°`). Enforce `I`-pattern separation so one character NEVER stands hidden behind another.
5. **Dual-Axis Visual Separation:** Enforce `Light-over-Dark` or `Dark-over-Light` (`CR >= 3.0:1`), `>= 3500K` Warm-Key vs Cool-Fill split, opposite Silhouette Rim (`-150°`), 2.5D cylindrical normal map, and calibrated linear `THREE.Fog` (`0%` hero haze).
6. **60 FPS Pooled Interactive Physics & `flaw_scan`-Safe VFX (v4.0):** Use pre-allocated `InstancedMesh` debris/VFX pools (`DynamicDrawUsage`), exact cobble/sidewalk bounce planes, foreground lens `maxZ` clamping, `48ms` hit-stop + decaying camera shake, and dual `setExpression('Neutral')` + `setPoseInstant('Neutral')` reset hygiene. NEVER pass opaque dust blobs across puppet faces or arc low-roughness coins through actor torsos (use translucent floor-hugging dust and satin `roughness >= 0.38` coins arced `>= 1.5u` away from actors).
7. **v4.0 Multi-Environment Material, Optical & Rigging Hygiene:** Clone `opaquePlastic` per environment (matte organic plaster/mineral mottling on cliffs & walls vs glossy `24`-seg smooth studded floors; matte dark slate doorway thresholds `roughness: 0.94`; `PlaneGeometry` top/front overlays for woven rugs/carved doors; `PointLight >= 3.5u` from flat walls). Always use Grounded Waist-Pivot boots + `scale.setScalar(0.0001)` hidden-prop `Box3` collapse + cohesive `makeFeltMat` wool-felt crowds + calibrated `f/2.0` `BokehShader.js` aperture (`0.0038`).
8. **v4.0 Audio (`10/10`), Orphan-Free Captions (`9/10`) & Pre-Stitch Proof-Sheet Gate:** Deliver native neural `edge-tts` (`+28%`, `~208 WPM`, `0.00s` onset) + **0% BGM pure tactile Foley** + sidechain-ducked natural ambient beds (`-14.5 LUFS`), orphan-free `1–3` word captions anchored at `top: 70%`, and **ALWAYS visually inspect the dynamic all-shots proof sheet (`all_shots_proof_sheet.png`) BEFORE running Remotion 4 compositing**.
