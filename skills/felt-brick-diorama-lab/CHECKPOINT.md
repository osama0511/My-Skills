# Project Status & Checkpoint — Felt-on-Bricks Diorama Studio (`My-Skills`)

> **Last Updated:** 2026-12-25
> **Current Phase:** `v4.0` Multi-Environment Studio Verified (`63/80`, `flaw_scan: 0 PASS`) → **Active R&D Toward `v5.0` (`75+/80 SHIP`)**
> **GitHub Repo:** `https://github.com/osama0511/My-Skills` (`felt-brick-diorama-lab` v`4.0.0`)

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
| **7. `v4.0` Multi-Environment Production Benchmark — *Ali Baba & The Forty Thieves* (`v7`)** | **DONE (`v4.0` Official Benchmark)** | **Blind 8-Row Quality Rater: `63/80`** (`R1=8, R2=8, R3=6, R4=7, R5=7, R6=9, R7=10, R8=8`) • **`flaw_scan: 0 real render faults — PASS`**. `1080×1920 @ 30fps`, `61.92s`, **`29` isolated all-intra shots across 4 lighting-contrasted 3D environments** (Daylight Desert Canyon, Torchlit Cave Chiaroscuro, Baghdad Golden Courtyard, Crimson Dusk Silhouette), `0%` still frames, `0` grid overlaps. Proved **`10/10` audio** (native `edge-tts` `+28%` + `0%` BGM Foley + 4 sidechain-ducked beds at `-14.5 LUFS`), **`9/10` orphan-free `70%` captions**, cohesive mottled wool-felt crowds, grounded waist-pivot rig + hidden-prop `Box3` collapse, fixed `f/2.0` `BokehShader.js` DoF (`0.0038`), per-set matte organic masonry vs glossy `24`-seg studs, and mandatory pre-stitch visual proof-sheet gate. *(Early Prototype #1 Backpack Hara formally retired/deprecated).* |

---

## 3. Exact Stopping Point & Active `v5.0` R&D Roadmap (Target: `75+/80 SHIP`)

We achieved a major leap from `v1 (51/80)` to verified `v4.0` (**`63/80`**, `flaw_scan: 0 PASS`, `R7 Audio = 10/10`, `R6 Captions = 9/10`, `R1/R2/R8 = 8/10`), and codified all reusable fixes directly into `templates/` and `references/ali-baba-lessons-and-75plus-playbook.md`. **Skill development is NOT finished yet** — the user explicitly wants an even bigger quality breakthrough beyond `63/80` into true **`75+/80 SHIP`** territory (every row `>= 8/10`).

Next sessions should directly attack the **3 exact score ceilings** identified by the Ali Baba `v7` teardown:

### Priority 1 — Break the `R3 Sets` Ceiling (`6/10 -> 9/10`, +3 pts — #1 Blocker)
Pure Three.js primitive boxes/cylinders/cones cap environment realism around `6/10`. To reach `9/10`:
- [ ] **Hybrid Sculpted Hero `.glb` Props on Interlocking Brick Floors:** Integrate **Sculta / Blender** baked-PBR hero `.glb` assets (gnarled desert/storybook trees, hand-carved rocky cliff faces, woven rugs/baskets, curved terracotta pottery, ornate carved timber doors) seamlessly anchored onto glossy studded interlocking toy-brick plinths and floors.
- [ ] **True Contact AO & Soft Architectural Shadows:** Add soft shadow-catcher planes and baked contact ambient occlusion under jars, chests, furniture, rugs, and wall-floor seams so every prop feels physically heavy.
- [ ] **Volumetric Depth Haze & Painted Skyboxes:** Replace flat single-gradient sky domes with rich painted cloud/horizon skyboxes + layered volumetric sunlight shafts / warm cave dust beams placed strictly *behind* actor Z-planes (preserving `flaw_scan: 0 PASS`).
- [ ] **360° Enclosed Interior Set Dressing:** Dress every rear alcove, shelf, wall niche, and corner with warm practical kickers — zero shadowed empty void corners.

### Priority 2 — Break the `R4 People` & `R5 Motion` Ceiling (`7/10 -> 9/10`, +4 pts)
Front-only 2.5D cutouts cannot turn away from camera to act physically on doors/threats, and repetitive push-in moves cap `R5` at `7/10`:
- [ ] **Dual-Sided / 3/4-Profile & Back-View Felt Cutout Rig (`feltPuppet25D.js v5`):** Sculpt true rear-facing layered felt backs (back of turban/hair/hood, rear cloak stitches, boot heels) so puppets smoothly rotate `0° -> 180°` for authentic **Over-The-Shoulder (OTS)** reverse shots, door-pounding beats, and running-away action without ever exposing a blank flat back!
- [ ] **Real Physical Verb Contact Animation:** Upgrade arm cycles from generic waves to contact-driven physical action (chopping a brick log with flying splinters, chalking an X onto a door, pouring steaming oil into jars, prying open a heavy chest) with reciprocal prop recoil and weight transfer.
- [ ] **Expanded 3D Camera Vocabulary:** Enforce a strict **`<= 40%` straight push-in cap** across shot lists; mandate true **90° lateral arc orbits**, **vertical crane-ups/downs**, **low-angle hero reveals**, **foreground parallax wipes**, and **OTS shot/reverse-shot pairs**.

### Priority 3 — Elevate `R2 Story` (`8/10 -> 9–10/10`, +1–2 pts)
- [ ] **Surprising Factual / Twist-Driven Hooks:** Favor counterintuitive true-history or twist-laden stories with an irresistible `0–2s` curiosity gap.
- [ ] **1:1 Concrete Noun-to-Hero-Prop Binding + Cold-Punch Endings:** Visually surface a bespoke macro/foreground prop for every key script noun and cut cold on the climax reveal (zero redundant trailing moralizing lines).

### Priority 4 — Interactive World Depth & Reusable Multi-Biome Library
- [ ] **Multi-Object Brick Destruction & Spline Traffic:** Expand `interactiveWorldFX.js` to destructible cafe tables/lamps/awnings, multi-lane turning vehicles, and chunky interlocking toy-brick flame/smoke clusters.
- [ ] **Reusable Interior & Workshop Biome Kits:** Add ready-to-clone Cafe/Bakery, Industrial Toy-Brick Workshop, and Harbor Market templates following the hybrid `.glb` + interlocking brick standard.
