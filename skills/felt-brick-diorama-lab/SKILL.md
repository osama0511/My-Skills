---
name: felt-brick-diorama-lab
description: Production Three.js-first vertical 9:16 (1080x1920, 30fps) studio skill for building viral IP-safe "2.5D Layered Felt & Cardstock Chibi Puppets inside a Glossy Interlocking Toy-Brick World" shorts. Combines a Zero-Pause Nano Banana reference + Side-by-Side Critic workflow, StrictBrickBuilder (Overlaps 0), ABS/softbox visual DNA, /threejs-scene-director quantitative blocking/lighting/audit-overlap.js pre-render gating, Storybook Village & Urban Barcelona Street architectural kits, and 60fps InstancedMesh Interactive Physics/Vehicles/Crash-Shatter/Explosion VFX — graphics-first with zero HUD/UI clutter.
---

# Felt-on-Bricks Diorama Studio (Three.js-First, 9:16 Vertical)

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
2. [`templates/lightingAndSky.js`](./templates/lightingAndSky.js) — Procedural pastel Mediterranean / Golden Hour sky dome, `PMREMGenerator` softbox reflections, `2048×2048` `PCFSoftShadowMap`, zero `AmbientLight`, mood-capped `HemisphereLight`, `>= 3500K` Key-vs-Fill split, dedicated opposite Silhouette Rim (`θ = -150°`), physical `decay = 2` practicals & ground bounce (`physicalLightIntensity`), `auditFigureGroundSeparation`, calibrated linear `THREE.Fog`, and `EffectComposer` (`BokehPass` + `UnrealBloomPass` + `ACESFilmicToneMapping`).
3. [`templates/environmentPatterns.js`](./templates/environmentPatterns.js) — Reusable Storybook Village & Dual-Staging primitives (`buildCollectorPlinth`, `buildOpenHorizonBase` with full-scale 2-story neighbor homes & 4-tier horizon trees, `addBotanicalTree`, `addConnectedLanternHead`, `buildBobbingRowboat`, `buildArchedStoneBridge`, `buildBrickClouds`).
4. [`templates/urbanStreetPatterns.js`](./templates/urbanStreetPatterns.js) — Reusable Urban City / Mediterranean Street Canyon builders (`buildBarcelonaBuilding`, `addSidewalkTree`, `addCafeTableSet`, `buildVintageScooter`, `buildFestoonStringLights`, `buildBarcelonaStreet` — verified `Overlaps: 0`).
5. [`templates/feltPuppet25D.js`](./templates/feltPuppet25D.js) — Parametric 2.5D layered wool-felt & cardstock puppet factory with `createCylindricalNormalMap(0.68)`, `shadowSide: THREE.DoubleSide`, hard `α_edge >= 25°` yaw clamping, separated `bodyGroup` for clean `auditScene` bounds, stepped 1-frame expressions, and 7-frame squash-and-stretch pops.
6. [`templates/cameraChoreography.js`](./templates/cameraChoreography.js) — Deterministic 3-node vertical `9:16` camera rig with both `VERTICAL_CAMERA_PRESETS` (Village) and `URBAN_CANYON_CAMERA_PRESETS` (180°-locked Barcelona `7/7 PASS`), plus deterministic `shakeEvents` for 30fps video exports.
7. [`templates/interactiveWorldFX.js`](./templates/interactiveWorldFX.js) — Pure Three.js `InstancedMesh`-pooled interactive physics & VFX engine: articulated toy-brick vehicles (4 spinning wheels, suspension bob, pop-open hood, detachable bumper), destructible crate barricades, 110+ ballistic rigid-body bouncing bricks/studs, stylized 3-stage glossy fireball explosions, cobblestone shockwave rings, dynamic blast `PointLight`, `48ms` hit-stop, and orchestrated action timelines.

---

## 4. Reference Manuals (Progressive Disclosure)

1. **[Brick Visual DNA, Materials & Studio Lighting](./references/brick-visual-dna-and-materials.md)** — LDU geometry ratios, ABS/polycarbonate/foliage/gold material constants, curated palette, PMREM softboxes, and Daylight vs. Golden Hour calibration.
2. **[Strict Occupancy Grid, Zero-Floating Gravity & Craft Rules](./references/strict-grid-and-gravity-rules.md)** — Single-builder priority build order, exact round-height rules, 4-sided recessed windows with enclosed glowing interiors, roof-piercing chimneys, grounded 4-tier trees, flush Open Horizon alignment, and Bokeh-OFF QA protocol.
3. **[Golden Minifigure Scale & 9:16 Vertical Framing](./references/scale-and-vertical-framing.md)** — Mathematical scale ratios linking 2.5D puppets to doors, ceilings, furniture, streetlamps, trees, and neighbor homes, plus `9:16` (`1080×1920 @ 30fps`) framing.
4. **[Urban City Architecture, Director Blocking & Interactive World FX](./references/urban-and-interactive-patterns.md)** — `16`-stud portrait street canyon math, zero-overlap arches/sconces below awnings, dark cobblestone `CR > 4:1` contrast, chibi `I`-pattern blocking, cylindrical 2.5D lighting, `InstancedMesh` debris pooling, hit-stop, camera shake, and reset hygiene.
5. **[Project Status & Checkpoint](./CHECKPOINT.md)** — Current standing, verified metrics, completed biomes/features, and next R&D roadmap.

---

## 5. Non-Negotiable Production Rules

1. **Three.js-First, Graphics-First, Vertical `9:16`:** Default render resolution `1080×1920`, `30fps` deterministic `update(t)` / `evaluateAt(t)`; zero Look-Dev HUD in exported videos; zero third-party brick trademarks anywhere.
2. **Mathematically Zero Overlaps (`Overlaps: 0`):** One unified `StrictBrickBuilder` (`strict: true`, explicit `bounds`), priority build order (structures first, terrain fill last with `skipIfOccupied: true`).
3. **Zero Floating Parts:** Exact `_getRoundGeo(size, hPlates)`, sunk trunks + flush root flares/collars, 100% flush lantern caps (`4p` total head height), continuous chimneys built before roof slopes, wall-bracket-anchored festoon cables.
4. **Hard Director Pre-Render Gate (`/threejs-scene-director`):** Never render a shot where `auditScene` fails (`LOS_OCCLUSION`, `CHARACTER_OVERLAP > 10%`, `PROP_OCCLUSION`, `HEAD_CLIPPED`, `EDGE_CLIPPED`, `EDGE_ON_25D < 12°`). Enforce `I`-pattern separation so one character NEVER stands hidden behind another.
5. **Dual-Axis Visual Separation:** Enforce `Light-over-Dark` or `Dark-over-Light` (`CR >= 3.0:1`), `>= 3500K` Warm-Key vs Cool-Fill split, opposite Silhouette Rim (`-150°`), 2.5D cylindrical normal map, and calibrated linear `THREE.Fog` (`0%` hero haze).
6. **60 FPS Pooled Interactive Physics:** Use pre-allocated `InstancedMesh` debris/VFX pools (`DynamicDrawUsage`), exact cobble/sidewalk bounce planes, foreground lens `maxZ` clamping, `48ms` hit-stop + decaying camera shake, and dual `setExpression('Neutral')` + `setPoseInstant('Neutral')` reset hygiene.
