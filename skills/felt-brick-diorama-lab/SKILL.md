---
name: felt-brick-diorama-lab
description: Production Three.js-first vertical 9:16 (1080x1920, 30fps) studio skill for building viral IP-safe "2.5D Layered Felt & Cardstock Chibi Puppets inside a Glossy Interlocking Toy-Brick World" shorts. Embeds complete injection-molded ABS & polycarbonate brick visual DNA (LDU proportions, blank smooth studs, beveled micro-seams, PMREM studio softboxes, clearcoat optics), a mathematically zero-overlap StrictBrickBuilder 3D occupancy grid, exact minifigure-to-architecture scale standards, dual staging (Collector's Black Tiled Display Plinth & Seamless Open Horizon with full-scale 2-story neighboring houses), 4-tier grounded botanical brick trees, 4-sided recessed framed windows with enclosed glowing interiors, and clean graphics-first 9:16 vertical camera choreography with zero HUD/UI clutter.
---

# Felt-on-Bricks Diorama Studio (Three.js-First, 9:16 Vertical)

Build viral **9:16 vertical (`1080×1920`, `30fps`)** animated shorts combining **tactile matte 2.5D layered wool-felt & cardstock chibi puppets** with **museum-grade glossy injection-molded interlocking toy-brick environments** in **Three.js** — **graphics-first with ZERO HUD/UI chrome** and **100% IP-safe** (plain smooth blank chamfered studs; never reference third-party brick trademarks in generated assets, captions, code, or UI).

---

## 1. Companion Skills & Strict Role Separation

| Pillar | Skill / Module | Role |
| :--- | :--- | :--- |
| **World, Optics & Staging (This Skill)** | `/felt-brick-diorama-lab` + `templates/` | Three.js-first `StrictBrickBuilder`, ABS/polycarbonate materials, PMREM studio softboxes, dual staging (`Plinth` & `Open Horizon`), golden minifigure scale, zero-overlap & zero-floating architecture/nature. |
| **Characters** | `/felt-chibi-characters` + `templates/feltPuppet25D.js` | Story-adaptive, unnamed 2.5D layered felt & cardstock chibi puppets (`scale = 0.50` -> `3.8–4.2u` tall), matte wool bump + albedo-tinted sheen, 3D running stitches, brass buttons, radial contact-shadow AO decals, stepped 1-frame expressions, 7-frame squash-and-stretch pops, and `78%` Z-locked camera tracking. |
| **Camera Rhythm** | `/camera-choreography` + `templates/cameraChoreography.js` | High-energy `0.6–1.8s` vertical `9:16` beats via a 3-node rig (`Camera_Root -> Camera_Aim -> Camera`), Expo/Back/Whip/Cut-the-Curve speed-ramps, `±2°–5°` dynamic Dutch roll, punch FOV zooms, and living micro-drift (zero dead stops). |

---

## 2. Production Architecture & Clean Reusable Modules (`templates/`)

Start every new vertical short by assembling a clean **graphics-first Three.js scene** (no Look-Dev HUD, no sidebar buttons, no debug brick stacks) from these battle-tested ES modules:

1. [`templates/brickEngine.js`](./templates/brickEngine.js) — `StrictBrickBuilder` with an authoritative integer 3D occupancy map (`occupied: Map<string, string>`), exact LDU proportions (`1 stud = 1.0`, `1 plate = 0.4`, `1 brick = 1.2`, `SEAM_GAP = 0.024`, uniform `0.03` bevels), blank smooth studs, exact height-matched `_getRoundGeo(size, hPlates)`, sculpted arches, curved slopes, balusters, 4-sided recessed framed mullioned windows with thin `0.18` flush louvered shutters, scalloped 3-lobe botanical leaf clusters, subtle ABS micro-wear bump texture, and `InstancedMesh` batching.
2. [`templates/lightingAndSky.js`](./templates/lightingAndSky.js) — Procedural sky dome shader, `PMREMGenerator` overhead + angled studio softbox reflections, `2048×2048` `PCFSoftShadowMap`, balanced **Studio Daylight** (`exposure: 0.78`) and **Warm Golden Hour** (`exposure: 0.82`) presets, seamless Open Horizon fog (`fogNear: 40, fogFar: 92`), and `EffectComposer` (`RenderPass` -> dynamic-focus `BokehPass` -> restrained `UnrealBloomPass` -> `OutputPass` with `ACESFilmicToneMapping`).
3. [`templates/environmentPatterns.js`](./templates/environmentPatterns.js) — Reusable, zero-overlap world-building primitives:
   - `buildCollectorPlinth` (sleek black/charcoal tiled display plinth strictly outside core bounds)
   - `buildOpenHorizonBase` (flush `gy = -2, hPlates = h + 2` rolling brick meadow extending `±102` studs past `fogFar` with zero border step, full-scale `14×10` 2-story neighboring houses, and grounded 4-tier horizon trees)
   - `addBotanicalTree` & `addDetailedHorizonTree` (multi-segment tapered trunks sunk into ground, 4-sided sloped root flares + moss/flowers, visible dark brick branch forks, lush 4-tier rounded canopies of 20+ overlapping scalloped leaf clusters)
   - `addConnectedLanternHead` (exact 2-plate glowing globe + 4 dark iron corner cage struts + 100% flush cone cap)
   - `buildBobbingRowboat` (strict zero-overlap tapered hull, gunwales, distinct raised seat plank, oars) & `buildArchedStoneBridge` (deep footings, 6-stud curved stone arch, 3-step approach stairs at both ends, flush lantern bollards)
4. [`templates/feltPuppet25D.js`](./templates/feltPuppet25D.js) — Parametric 2.5D felt & cardstock puppet builder calibrated to `scale = 0.50` (`~3.8–4.2` units tall) with procedural wool-felt & paper bump maps, albedo-tinted sheen, stepped 1-frame expressions, squash-and-stretch reactions, and `78%` Z-locked orbit protection.
5. [`templates/cameraChoreography.js`](./templates/cameraChoreography.js) — Clean 3-node vertical `9:16` camera rig with all 6 kinetic presets (`snap_punch_in`, `whip_orbit_snap`, `cut_the_curve_arrive`, `crane_drop_punch`, `recoil_pull_reveal`, `micro_creep_beat`), deterministic `update(t, dt)` stepping, and zero UI dependencies.

---

## 3. Reference Manuals (Progressive Disclosure)

Load the specific reference manual when tuning visuals, building new biomes, or running QA:

1. **[Brick Visual DNA, Materials & Studio Lighting](./references/brick-visual-dna-and-materials.md)** — Exact LDU geometry ratios, interlocking staggered courses, ABS/polycarbonate/foliage/gold physical material constants, curated palette, PMREM studio softbox setup, Daylight vs. Golden Hour calibration, and living toy-brick motion.
2. **[Strict Occupancy Grid, Zero-Floating Gravity & Craft Rules](./references/strict-grid-and-gravity-rules.md)** — Single-builder priority build order, exact round-height rules, 4-sided recessed windows with enclosed warm interiors, solid roof-piercing chimneys, brick-built stepped spires, grounded 4-tier trees, flush Open Horizon alignment, and mandatory Bokeh-OFF close-up QA protocol.
3. **[Golden Minifigure Scale & 9:16 Vertical Framing](./references/scale-and-vertical-framing.md)** — Exact mathematical ratio table linking 2.5D puppets (`3.8–4.2u`) to doors (`4.4u`), ceilings (`6.0u`), furniture (`0.8–1.6u`), streetlamps (`5.6u`), trees (`12–15p`), and full-scale Open Horizon neighbor homes (`14×10` 2-story), plus `9:16` (`1080×1920 @ 30fps`) framing and deterministic rendering guidelines.

---

## 4. Non-Negotiable Production Rules (Hard-Won Standards)

1. **Always Build Three.js-First, Graphics-First, Vertical `9:16`:** Default canvas resolution is `1080×1920` (`aspect = 9/16`, `FOV 40°–45°`, `30fps` deterministic `update(t)`). Never ship Look-Dev HUD panels, debug sliders, or oversized scale-test brick piles in rendered videos.
2. **Mathematically Zero Overlaps (`Overlaps: 0`):** Every brick inside the core diorama MUST go through ONE unified `StrictBrickBuilder` with `strict: true` and explicit `bounds`. High-priority structures (water -> bridge -> chimney -> enclosed building -> props) claim cells FIRST; background grass & terrain fill LAST with `skipIfOccupied: true`. Never place rotated sub-builders overlapping orthogonal terrain.
3. **Zero Floating Parts (Gravity Invariant):**
   - Always use `_getRoundGeo(size, hPlates)` so round cylinders match their exact requested plate height.
   - Sink every tree trunk `1–2` plates below terrain top and anchor with 4 stud-locked sloped root flares + internal brick branch forks.
   - Seat every lantern cap 100% flush on `globeTopY` with 4 vertical cage struts; anchor wall sconces with a brick L-bracket.
   - Build chimneys continuously from inside the roof *before* laying roof tiles and ridge caps.
4. **No Hollow Boxes & No Bulky Block Shutters:** Always enclose buildings with solid floor/ceiling slabs and warm interior room backing boxes behind every window so Golden Hour windows glow richly and zero empty sky leaks through. Always use 4-sided recessed framed mullioned windows (`addFramedWindow`) with edge-to-edge glass and thin (`0.18`) flush louvered shutters.
5. **Respect the Golden Minifigure Scale:** Puppets (`~3.8–4.2u` tall) must comfortably clear arched doorways (`4.4u`), sit naturally at waist-high tables (`1.6u`), stand beneath overhead streetlamps (`5.6u`) and towering 4-tier botanical trees (`12–15p` trunks), and inhabit neighborhoods with full-scale `14×10` 2-story neighbor homes in Open Horizon mode.
6. **Choose Staging Per Story Topic:**
   - **Tabletop Collector Plinth Mode (`36×36` core + black tiled plinth):** Ideal for tight story dioramas, explainers, and cozy interiors/squares with zero horizon seam.
   - **Open Horizon Mode (flush `±102` stud rolling brick hills + fog `40..92`):** Ideal for villages, roads, outdoor journeys, and sweeping whip-orbits — core grass (`gy = -1, h = 1`) and outer horizon (`gy = -2, h = h + 2`) MUST meet flush at `y = 0.0` with zero curb step and terrain extending well past `fogFar`.
7. **Mandatory Visual QA Pass Before Final Render:** Inspect close-ups with **Bokeh DoF temporarily OFF** across: (a) all tree roots & under-canopy branches, (b) all lamp caps & brackets, (c) roof ridge, chimney & turret clock clearance, (d) all 4 building facades & interior warmth in Golden Hour, (e) water/boat/bridge seams, and (f) exact `9:16` vertical hero composition.
