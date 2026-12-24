# Project Status & Checkpoint — Felt-on-Bricks Diorama Studio (`My-Skills`)

> **Last Updated:** 2026-12-24
> **Current Phase:** Active R&D → Production Foundation Ready (Interactive Environments & Multi-Biome Expansion)
> **GitHub Repo:** `https://github.com/osama0511/My-Skills` (`plugin.json` v`2.4.0`)

---

## 1. Where We Stand Right Now (Current Checkpoint)

We have successfully migrated the project from experimental Blender prototypes (`v1–v4`) to a **production-verified Three.js-First 9:16 Vertical Studio Pipeline** backed by two integrated core skills:
1. **`/felt-brick-diorama-lab`** (`skills/felt-brick-diorama-lab/`) — Glossy interlocking toy-brick worlds (`StrictBrickBuilder`, `Overlaps: 0`), 2.5D layered wool-felt & cardstock chibi puppets, Zero-Pause Nano Banana reference + Side-by-Side Critic workflow, Urban & Village architecture kits, and `InstancedMesh` Interactive Physics/Vehicles/Explosions.
2. **`/threejs-scene-director`** (`skills/threejs-scene-director/`) — Book-distilled quantitative blocking (Katz `I/L/A` formations), `180°` Line-of-Action camera continuity, `filmGauge = 35` dual-aspect framing, 3-point + 2.5D cylindrical normal-map separation lighting, and the automated pre-render `audit-overlap.js` gate.

Local Look-Dev sandbox (`brick-diorama-preview/`) serves as our live interactive browser workbench (`http://127.0.0.1:5173/`) to prototype, stress-test, and visually critique every new biome, camera preset, and interactive physics feature before promoting clean, HUD-free ES modules into `skills/felt-brick-diorama-lab/templates/`.

---

## 2. Verified Milestones Achieved

| Milestone | Status | Verified Quantitative Metrics |
|---|---|---|
| **1. Core `StrictBrickBuilder` & ABS/Softbox Visual DNA** | **DONE** | Zero Z-fighting, exact LDU bevels & blank smooth studs, `_getRoundGeo` exact plate heights (0 floating caps/roots), PMREM studio softboxes, `ACESFilmicToneMapping`, `0` IP trademark hits. |
| **2. Biome #1: Storybook Clock-Bakery & Canal Bridge** | **DONE** | `43,071 parts • 144 draws • Grid Overlaps: 0 • 0 console errors`. Dual staging (`Collector Black Plinth` & flush `±102` `Open Horizon` with full-scale 2-story neighbor homes & 4-tier botanical trees). |
| **3. Zero-Pause Nano Banana + Side-by-Side Critic Workflow** | **DONE** | Stage 1 Nano Banana `9:16` reference → Stage 2 Three.js build → Stage 3 `Gemini Neon (High)` browser critic comparing live render side-by-side against staged reference → Stage 4 auto-polish. |
| **4. Biome #2: Barcelona Mediterranean Street Canyon** | **DONE** | `8,101` static parts (`8,663` w/ interactive FX) • `Grid Overlaps: 0 • 0 console errors`. 16-stud portrait canyon, 4-story Apricot-Peach Corner Cafe, Spanish terracotta barrel-tile roof + twin chimneys, continuous striped awning, grounded sconces, balconies with side-return rails & recessed planters, wall-anchored festoons, glossy dark cobbles, vintage mint scooter. |
| **5. `/threejs-scene-director` Full Integration** | **DONE** | **`Director 7/7: PASS` (`0 errors`, `0.0%` character overlap across `Hero` + all 6 presets)**. Katz `I`-pattern (`Pos 3`) chibi blocking, `180°` lock, `2.5D` cylindrical normal map (`0.68`) + opposite Silhouette Rim (`-150°`), `Figure-Ground Separation` `CR = 4.27:1` (`ΔL = 0.36`, `ΔZone = 3.96`), zero residual Dutch roll. |
| **6. Interactive Toy-Brick World Physics & VFX (v1 Proof-of-Concept)** | **DONE (v1 — Ready for Deeper Expansion)** | Pure Three.js `InstancedMesh` pooled 60fps engine (`interactiveWorldFX.js`): live cruising compact car (spinning wheels + suspension), runaway Barcelona Taxi crash (`48ms` hit-stop, `20°` skid-yaw, popped hood + smoke, detached bumper), 110+ ballistic rigid-body bouncing bricks/oranges with cobble/sidewalk/wall rebounds & `maxZ` clamp, stylized 3-stage glossy fireball explosion + cobblestone shockwave + dynamic flash `PointLight`, camera shake, synchronized puppet `Shocked` jumps, 6s action sequence & clean reset. |

---

## 3. Exact Stopping Point & What Needs Further Development Next

The user evaluated the v1 interactive world test as **"جيد جداً، نحتاج إلى المزيد من التطوير"** (very good foundation, ready for deeper development). Next sessions should resume directly from here:

### Priority 1 — Deeper Interactive World & Physics Realism (Next Immediate Focus)
- [ ] **Multi-Object Structural Destruction:** Extend beyond single crate stacks to destructible street furniture (tipping cafe tables/parasols, shattering brick lamp posts, popping awning segments, knockable street bollards, or multi-car fender-benders).
- [ ] **Richer Vehicle Choreography & Path Splines:** Upgrade ambient traffic from simple oval patrols to multi-lane spline paths (turning around street corners, braking dynamically for obstacles/puppets, blinking turn signals, horn/headlight flash reactions, and multi-vehicle queues).
- [ ] **Stylized Toy-Brick VFX Upgrade:** Upgrade explosion fireballs & smoke puffs from smooth icosahedrons to **chunky interlocking toy-brick cloud/flame clusters** (translucent glossy orange/yellow round brick pieces & studded smoke clouds) so VFX feel 100% physically built from the same toy-brick universe!
- [ ] **Character-World Physical Interaction:** Let 2.5D puppets dodge/duck/walk along sidewalks, react dynamically to nearby props (e.g., picking up a fallen brick or orange, waving at a passing car, recoil leaning away from blast center).

### Priority 2 — Additional Story Biomes (Using Zero-Pause Nano Banana Pipeline)
- [ ] **Cozy Interior Cafe / Bakery / Office Studio** (interior lighting pools, gobos, framed windows looking out onto city street, interactive tabletop props).
- [ ] **Industrial Toy-Brick Factory / Workshop** (moving conveyor belts, rotating brick gears, steam puffs, falling assembly bricks).
- [ ] **Harbor / Waterfront Market or Modern Rooftop** (animated glossy brick waves, bobbing boats, dynamic cranes).

### Priority 3 — End-to-End Headless `9:16` Video Render & Audio/SFX Pipeline
- [ ] **Deterministic `1080×1920 @ 30fps` Headless Frame Capture (Playwright/Remotion + FFmpeg):** Step `evaluateAt(frame / 30)` + `fx.update(t, 1/30)` deterministically with zero HUD chrome to export lossless/H.264 Shorts (`final.mp4`).
- [ ] **Synchronized Tactile Foley & SFX Layer:** Pair plastic brick clacks/rattles, car tires/brakes, cartoon wood crash, muffled comic blast boom, and puppet pop/whoosh cues timed frame-accurately to physics impact timestamps + `-14 LUFS` mastering.
- [ ] **Arabic/English Kinetic Captions:** Clean vertical-safe word-timed captions respecting the `9:16` bottom `22%` safe zone verified by `audit-overlap.js`.
