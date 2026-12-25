# v5.0 Hybrid 60/40 Worlds & 3D Seamless Plush Felt Character Architecture

This manual codifies the two **user-approved v5.0 visual breakthroughs** engineered to break the `v4.0` (`63/80`) ceiling and push `/felt-brick-diorama-lab` shorts into true **`75+/80 SHIP`** territory (`R3 Sets >= 9/10`, `R4 People >= 9/10`, `R5 Motion >= 9/10`).

---

## Part A — Adaptive 60/40 Hybrid World Doctrine (`hybridAssetKit.js` + `sculpt-assets.mjs`)

Pure toy-brick primitives look charming at wide distance, yet hit a hard `R3 = 6/10` realism ceiling on organic nature, draped fabric, pottery, boats, and carved timber. v5.0 solves this permanently via an **Adaptive 60/40 Hybrid Architecture** (proven on the *Mediterranean Harbor* benchmark: **`3,590` brick parts • `37` draw calls • `gridOverlaps: 0` • `consoleErrors: 0` • `8/8` watertight Sculta `.glb` hero assets**):

### 1. The 60 / 40 Material & Geometry Ratio
- **60% Glossy Interlocking Toy-Brick Architecture (`StrictBrickBuilder`, `Overlaps: 0`):**
  - Walls, piers, quay ledges, arches, parapets, stepped rooftops, terracotta brick tiles, streetlamps, bollards, and studded plazas remain genuine beveled ABS/polycarbonate interlocking bricks with plain smooth blank studs.
  - This anchors the unmistakable tactile toy-diorama DNA and guarantees crisp silhouette readability.
- **40% High-Craft Sculpted PBR Assets & Organic Layers (`templates/hybridAssetKit.js` + `templates/sculpt-assets.mjs`):**
  - **Sculta WASM Watertight `.glb` Hero Props** (`npx -y sculta-3d`, ~15–35 ms/asset, zero GPU): wooden harbor skiffs, amphora trios, gnarled olive tree trunks/roots, spice market carts, carved timber arch doors, ornate brass lanterns, woven wicker baskets, bound harbor crates & iron-banded barrels.
  - **Dense Botanical Foliage (`InstancedMesh`):** Never use flat-shaded low-poly icosahedron blobs for trees or flowers! Build indexed high-count botanical leaf sprigs (`4,000–6,500` instanced dual-tone leaves with natural sunlight translucency) and papery multi-petal floral bracts (e.g., `340+` bougainvillea bracts) over visible raised dark soil mounds.
  - **Draped Cloth Awnings & Helical Rope:** Curved scalloped catenary fabric canopies anchored on **welded iron wall brackets** (zero floating scroll rings!) and smooth helically-wrapped mooring ropes landing cleanly on water-facing bollard crests.
  - **Multi-Layer Rippled Physical Water Over Submerged Studs:** Transparent physical ripple surface with subtle shoreline foam, caustics glint, and visible submerged glossy toy-brick studs underneath.
  - **Painted Cloud Skybox, Receding Horizon & Volumetric Sun Shafts:** Scene-reactive painted sky domes (`daylight_med`, `golden_harbor`, `dusk_harbor`) with soft cumulus clouds positioned in the visible `0.37–0.48` horizon band, layered distant receding skyline beyond arches/alleys, soft **Contact AO planes** grounding every crate/pot/cart/wall seam, and bold additive volumetric sunlight shafts strictly placed *behind* foreground character Z-planes (`flaw_scan`-safe).

### 2. Battle-Tested Sculta DSL Rules (`templates/sculpt-assets.mjs`)
1. **UTF-8 Without BOM (Windows Critical):** Always write `.sculta` source files with `fs.writeFileSync(path, src, 'utf8')` (Node) or `write_file` — NEVER PowerShell `Set-Content -Encoding UTF8` (which inserts `\uFEFF` and crashes Sculta).
2. **Single-Expression Macros:** Every `def f(...) = ...` macro must return a single expression (wrap multi-part returns in `add([...])`).
3. **List Concatenation:** Combine base parts and list comprehensions via `[a, b] + [c for i in range(...)]`.
4. **Zero Coplanar Loft Z-Fighting:** Never overlay two lofted shells on identical radii (e.g., boat hull + painted gunwale trim). Offset exterior trim rails proud by **`+0.11u`** (`_rail_outer | cut(_rail_inner)`) so depth precision is rock-solid at every camera angle.
5. **Organic Bark Noise Budget:** Keep bark displacement gentle on narrow roots/twigs so `sculta-3d eval --strict` stays 100% watertight with zero self-intersections.
6. **Hardware Anchor Alignment:** Wall lanterns and signs must face cleanly outward from the masonry (`anchorZ: 'back'` with offset backplate `x` clearance so mounting brackets never Z-fight or invert inside walls).

---

## Part B — 3D Seamless Plush Felt Character Doctrine (`templates/plushFeltPuppet3D.js`)

While `templates/feltPuppet25D.js` remains available for ultra-fast legacy 2.5D mode and distant background crowds, **v5.0's flagship hero character engine is `templates/plushFeltPuppet3D.js`**: full **360° sculpted stuffed wool-felt & chunky V-stitch knit miniature dolls** capable of true Over-The-Shoulder (OTS), 3/4-turn, and walking-away shots with zero flat-card edge artifacts!

### 1. Zero-GC In-Place Seamless Continuous Bent Cloth Limbs
- **Problem Solved:** Separate upper/lower limb cylinders with knee/elbow spheres create ugly robotic cuts, ball-joint seams, and hollow inside-out gaps at macro zoom.
- **v5.0 Solution:** Every arm and leg is a **single continuous procedural plush cloth tube** pre-allocated once (`createSeamlessPlushTubeGeometry(22, 18)`) and deformed **in-place every frame at 60fps** (`updateSeamlessPlushTubeInPlace(geo, controlPts, rStart, rEnd)`) along a smooth Catmull-Rom shoulder→elbow→wrist or hip→knee→ankle spine:
  - **Zero garbage collection** during animation (`0` geometry re-allocations per frame).
  - **Zero ball-joint cuts or knee seams** — striped sailor sleeves and wool trousers bend organically like real stuffed cloth.
- **Strict `THREE.LatheGeometry` Winding Rule:** Whenever sculpting plush torsos, vests, or skirts with `LatheGeometry`, ALWAYS order profile points strictly **BOTTOM (`-Y`) to TOP (`+Y`)**. Ordering top-to-bottom flips all face normals inward and triggers back-face culling (making limbs/garments look hollow and inside-out!).
- **Three.js Arm Outward Sign Convention:** In character local space (`+Z` facing forward), the **Left Arm (`-X`) swings OUTWARD with `lShZ < 0`**, and the **Right Arm (`+X`) swings OUTWARD with `rShZ > 0`**. Inverting this jams arms straight into the vest/torso!

### 2. Balanced Chibi Proportions, Grounded Boots & Solid Props
- **Original Balanced Chibi Legs (User-Locked):** Keep `PELVIS_BASE_Y = 1.12`, `LEG_UPPER_LEN = 0.38`, `LEG_LOWER_LEN = 0.40` (do NOT artificially lengthen legs). Every boot sole lands mathematically at **`y = 0.000`** with chunky 3D welt stitches and a soft dynamic **Contact AO disc** tracking each foot.
- **Solid `DoubleSide` Handheld Props:** All gripped props (`brass_spice_scoop`, `spice_bowl`, `fresh_orange`, `hand_lantern`) MUST use thick double-sided cupped geometry + torus/beveled rims anchored cleanly inside the mitt hand's `propSocket` so props never appear paper-thin, sliced, or intersecting the wrist.

### 3. The 6-Point Nintendo / Animal Crossing Cute Face Standard (User-Approved)
Every v5.0 hero plush doll implements this exact facial architecture (proven on both clean-shaven and bearded/turbaned characters at `1080×1920 @ 30fps` macro zoom):

| Feature | Exact Engineering Spec (`templates/plushFeltPuppet3D.js`) |
| :--- | :--- |
| **1. Recessed Glossy Bead Eyes** | Vertical oval dark-espresso bead eyes (`eyeR = 0.078` — `25%` smaller than early Pixar/Aardman prototypes, scaled `0.76 × 1.18 × 0.70`, `envMapIntensity = 0.28` to avoid muddy gray double-glare) nested inside **sculpted concave orbital sockets** on a high-res `48×36` head mesh (`eyeY = -0.025`, `eyeX = ±0.178`, recess `0.058u`), paired with **1 crisp tiny white circular catchlight dot** (`catchDot`) at the upper corner. |
| **2. Curved Joy/Blink Arcs (Zero Heavy Lids)** | Eliminate thick horizontal eyelid slabs completely. For **`Happy`/`Laugh`**, swap eyes to embroidered curved **`^`** smiling arcs (`happyArc`). For **`Blink`**, swap to soft downward **`u`** closed arcs (`blinkArc`). Use a razor-thin blended upper lid dome (`r = eyeR + 0.005`, `lidTop <= 0.24`) ONLY gently for `Thinking`/`Smug`/`Angry` so the catchlight still gleams beneath it. |
| **3. Mid-Head Proportions & Curved Brows** | Position eyes (`y = -0.025`) and thin gracefully arched `TubeGeometry` brows (`y = 0.132`, `radius = 0.016`) near mid-head, leaving a clean, comfortable forehead below bangs/caps/turbans (`turban.y = 0.34` so bearded characters' brows read clearly too!). |
| **4. 50%-Smaller Soft Blended Nose** | Soft oval felt nose (`r = 0.046`, scaled `1.18 × 0.78 × 0.62`, `y = -0.108`) nestled gently between the eyes — never a giant protruding sphere. |
| **5. Airbrushed Cheek Blush (Zero 3D Discs)** | Zero protruding 3D cheek discs! Bake soft airbrushed rosy cheek gradients AND subtle warm orbital socket AO directly into `headGeo`'s `vertexColors` (`headSkinMat.vertexColors = true`) for silky, seamless felt blending with zero hard edges. |
| **6. Clean Rimless Nintendo Mouths** | Positioned cleanly below the nose (`y = -0.252`, `z = 0.484`): thin delicate closed smile (`radius = 0.0105`), **rimless** extruded rounded `D`-laugh mouth with cute rounded pink tongue (zero thick donut lip rim, zero blocky sharp teeth), smaller **rimless** `o`-surprised mouth with tiny tongue, plus thin `smirk` & `frown`. On bearded characters, cup chin beard tufts below (`y <= -0.50`, `z <= 0.27`) so the open `D`-mouth and pink tongue stay 100% unobstructed! |

### 4. Scene-Reactive Lighting (Mandatory)
- Character key, fill, rim, and ambient lights MUST adapt dynamically to the active shot's environment mood (`daylight_med`, `golden_harbor`, `dusk_harbor`, `torchlit_cave_chiaroscuro`, `crimson_dusk_silhouette`). Never render twilight or interior cave actors under bright midday studio lighting; when holding glowing practical props (`hand_lantern`), sync an attached warm local `PointLight` (`decay = 2`) casting cozy amber bounce onto the puppet's knitted tunic and face!
