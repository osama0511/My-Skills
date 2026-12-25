# Project Status & Checkpoint — Felt-on-Bricks Diorama Studio (`My-Skills`)

> **Last Updated:** 2026-12-25
> **Current Phase:** **`v5.0` Core Visual Engine Locked & Approved** (60/40 Hybrid Worlds + 3D Seamless Plush Felt Puppets + 6-Point Nintendo Cute Face + `/toon-video-studio` CLI Integration) → **Ready for First Full 60s `v5.0` Multi-Shot Short (`Target: 75+/80 SHIP`)**
> **GitHub Repo:** `https://github.com/osama0511/My-Skills` (`felt-brick-diorama-lab` v`5.0.0`, plugin `2.6.0`)

---

## 1. Where We Stand Right Now (Current Checkpoint)

`/felt-brick-diorama-lab` has completed its full **`v5.0` Visual & Rigging Upgrade** across two user-approved visual proof phases, building directly on the `v4.0` (`63/80`, `flaw_scan: 0 PASS`, `10/10` audio, `9/10` captions) multi-shot studio foundation:

1. **v5.0 Phase 1 — Adaptive 60/40 Hybrid Environment (`APPROVED & PROMOTED`):**
   - Replaced pure primitive brick-only environments (which capped `R3 Sets` at `6/10`) with **60% Glossy Interlocking Toy-Brick Architecture (`StrictBrickBuilder`, `Overlaps: 0`) + 40% High-Craft Sculpted PBR Assets (`Sculta` `.glb` + `templates/hybridAssetKit.js`)**.
   - Verified on the *Mediterranean Harbor* benchmark (`v5_hybrid_harbor_proof.md` — **USER APPROVED**): **`3,590` brick parts • `37` draw calls • `gridOverlaps: 0` • `consoleErrors: 0` • `8/8` watertight Sculta `.glb` hero assets** (`amphora_set`, `harbor_skiff`, `olive_tree`, `spice_cart`, `carved_arch_door`, `brass_lantern`, `woven_basket`, `harbor_crates_barrels`), `6,210` instanced botanical olive leaves, `340` papery bougainvillea bracts, multi-layer rippled physical water over submerged studs, draped fabric awnings with welded brackets, helically wrapped mooring rope, receding terracotta skyline beyond arches, scene-reactive painted cloud skybox (`daylight_med`, `golden_harbor`, `dusk_harbor`), volumetric sun shafts, and Contact AO.
2. **v5.0 Phase 2 — 3D Seamless Plush Felt Puppets & 6-Point Nintendo Cute Face (`APPROVED & PROMOTED`):**
   - Replaced flat front-only 2.5D hero cards (which capped `R4/R5` at `7/10` and prevented true Over-The-Shoulder reverse angles) with **`templates/plushFeltPuppet3D.js`**: full **360° sculpted stuffed wool-felt & chunky V-stitch knit miniature dolls** (while retaining `templates/feltPuppet25D.js` for legacy 2.5D mode & dense background crowds).
   - **Zero-GC In-Place Seamless Continuous Bent Cloth Limbs** (`createSeamlessPlushTubeGeometry` + `updateSeamlessPlushTubeInPlace`) eliminated all hollow inside-out sleeves, cut cylinder seams, and ball-joint knees/elbows at 60fps.
   - **User-Locked Proportions & Craft:** Balanced chibi leg length (`PELVIS_BASE_Y = 1.12`, boots grounded at `y = 0.000` with 3D welt stitches + Contact AO), solid `DoubleSide` handheld props, and scene-reactive character lighting.
   - **User-Approved 6-Point Nintendo / Animal Crossing Cute Face** (`v5_face_cute_redesign_proof.md` + `sailor_face_v5_cute_2s.mp4` 30fps — **USER APPROVED**): `25%`-smaller glossy dark-espresso vertical oval bead eyes (`envMapIntensity = 0.28`) inside subtle recessed orbital sockets with 1 crisp white catchlight dot, embroidered curved `^` joy & `u` blink arcs (zero heavy horizontal lids), lowered mid-head thin curved brows with comfortable forehead clearance, `50%`-smaller soft oval nose, airbrushed `vertexColors` rosy cheek blush (zero 3D cheek discs), and clean rimless `D`/`o`/smile mouths cleanly framed with beard & turban clearance.
3. **`/toon-video-studio` Integration Fully Documented:**
   - Added `/toon-video-studio` explicitly to `SKILL.md` Companion Skills and wrote exact runnable Windows PowerShell CLI playbooks in `references/multi-shot-production-architecture.md` covering `npx -y sculta-3d`, `voice_prep.py` / Kokoro-82M, `flaw_scan.py`, and `rate_prep.py` + Blind 8-Row Quality Rater.

---

## 2. Verified Milestones Achieved

| Milestone | Status | Verified Quantitative Metrics |
|---|---|---|
| **1. Core `StrictBrickBuilder` & ABS/Softbox Visual DNA** | **DONE** | Zero Z-fighting, exact LDU bevels & blank smooth studs, `_getRoundGeo` exact plate heights, PMREM studio softboxes, `ACESFilmicToneMapping`, `0` IP trademark hits. |
| **2. Biomes #1 & #2 (Storybook Clock-Bakery + Barcelona Street Canyon)** | **DONE** | Clock-Bakery: `43,071 parts • Overlaps: 0`. Barcelona: `8,663 parts • Director 7/7 PASS • CR = 4.27:1 • 0.0% overlap`. |
| **3. Interactive Toy-Brick World Physics & VFX (`interactiveWorldFX.js`)** | **DONE** | 60fps `InstancedMesh` pooled vehicles, runaway taxi crash (`48ms` hit-stop), 110+ ballistic bouncing bricks/oranges, stylized 3-stage glossy fireball + dynamic blast light + camera shake. |
| **4. `v4.0` Multi-Environment Short Benchmark (*Ali Baba v7*)** | **DONE (`v4.0` Floor)** | **Blind 8-Row Rater: `63/80`** (`R1=8, R2=8, R3=6, R4=7, R5=7, R6=9, R7=10, R8=8`) • **`flaw_scan: 0 real render faults — PASS`** • `29` isolated all-intra shots across 4 moods • `10/10` 0% BGM Foley (`-14.5 LUFS`) • `9/10` orphan-free `70%` captions. |
| **5. `v5.0` Phase 1: 60/40 Hybrid Harbor World (`hybridAssetKit.js` + `sculpt-assets.mjs`)** | **DONE & APPROVED** | **`3,590` brick parts • `37` draws • `gridOverlaps: 0` • `consoleErrors: 0` • `8/8` watertight Sculta `.glb` props** • `6,210` botanical olive leaves • `340` floral bracts • rippled water over submerged studs • painted cloud skybox (`daylight_med` / `golden_harbor` / `dusk_harbor`) • volumetric sun shafts • Contact AO. |
| **6. `v5.0` Phase 2: 3D Seamless Plush Felt Cast & Cute Face (`plushFeltPuppet3D.js`)** | **DONE & APPROVED** | Full 360° stuffed wool-felt & chunky knit dolls • Zero-GC in-place continuous bent cloth sleeves/trousers (0 ball-joint seams) • balanced chibi legs (`PELVIS_BASE_Y = 1.12`, soles `y = 0.000`) • solid `DoubleSide` props • scene-reactive lighting • **6-Point Nintendo/Animal Crossing Cute Face** verified via 2.0s `1080×1920 @ 30fps` smooth face animation MP4 (`consoleErrors: 0`) & 6-tile macro proof sheet across Sailor & Merchant. |

---

## 3. Next Production Milestones (Putting `v5.0` to the Full-Film Test)

Now that both the **60/40 Hybrid World** and **3D Seamless Plush Felt Character** engines are approved and promoted into `templates/`:

- [ ] **Milestone 7 — First Full 60-Second `v5.0` Multi-Shot Story Short (`Target: 75+/80 SHIP`):**
  - Pick a high-curiosity twist-driven story (`R2 >= 9/10`), build 3–4 lighting-contrasted 60/40 Hybrid environments (`R3 >= 9/10`), direct full 360° OTS + physical verb contact acting with `plushFeltPuppet3D.js` (`R4/R5 >= 9/10`), retain `10/10` 0% BGM Foley audio & `9/10` orphan-free `70%` captions, and verify `flaw_scan: 0 PASS` + Blind 8-Row Quality Rater `>= 75/80`.
- [ ] **Milestone 8 — Expanded Multi-Biome Sculta & Plush Archetype Library:**
  - Add turnkey 60/40 Sculta prop packs + plush doll wardrobe archetypes (medieval workshop, cozy Parisian bakery, desert bazaar, ancient ship deck, snowy mountain village) plus multi-object destructible physics presets in `interactiveWorldFX.js`.
