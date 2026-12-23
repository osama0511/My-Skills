# Brick Visual DNA, Physical Materials & Studio Lighting

Every environment built with `/felt-brick-diorama-lab` must look like **physical injection-molded interlocking ABS toy bricks lit in a crisp studio** — never flat untextured voxel cubes, never washed-out overexposed pastel meshes, and never carrying third-party trademarks.

---

## 1. True Interlocking Brick Proportions (LDU Ratios)

Maintain these exact mathematical constants (`1 stud pitch = 1.000 unit ≈ 8.0mm`):

| Dimension | Constant | Exact Value | Real-World Ratio |
| :--- | :--- | :--- | :--- |
| Horizontal stud pitch (X, Z) | `STUD_PITCH` | `1.000` | `8.0mm` |
| Plate height (Y) | `PLATE_H` | `0.400` | `3.2mm` (`2/5` pitch) |
| Full brick height (Y) | `BRICK_H` | `1.200` | `9.6mm` (`3 plates = 1 brick`) |
| Plain blank stud radius | `STUD_R` | `0.305` | `~4.88mm` diameter (chamfered top, zero logos/text!) |
| Stud height | `STUD_H` | `0.205` | `~1.64mm` |
| Inter-brick micro-seam gap | `SEAM_GAP` | `0.024` | `2.4%` clearance between adjacent bricks |
| Uniform edge bevel | `bevel` | `0.030` | Crisp injection-molded edge highlight catch |

### Interlocking Construction Discipline
- **Never stack 1×1 voxel grids:** Break walls, floors, and terrain into staggered `2×4`, `2×2`, `1×4`, `1×3`, `1×2`, `1×1` footprints alternating horizontal vs. vertical orientation per layer (`layer % 2 === 0`).
- **Smart stud occlusion:** Automatically hide studs covered by an opaque brick directly above, **while preserving studs underneath translucent polycarbonate water & glass** — seeing submerged studs through glossy translucent tiles is a signature hallmark of tactile brick art.
- **100% cohesive vocabulary:** Do NOT mix smooth non-brick `ConeGeometry` spires or giant smooth cylinders with studded walls. Build spires from concentric stepped beveled bricks, trunks from stacked alternating `3`-plate round brick logs, and canopies from sculpted 3-lobe scalloped botanical leaf plates (`createLeafClusterGeometry`).

---

## 2. Authentic Material Contrast: Glossy ABS vs. Matte 2.5D Felt

The viral scroll-stopping hook of this style is the **physical material contrast** between ultra-glossy molded plastic worlds and ultra-matte wool-felt & cardstock puppets:

1. **Opaque ABS Plastic (`opaquePlastic`):**
   - `MeshPhysicalMaterial`: `roughness: 0.20`, `metalness: 0.0`, `clearcoat: 0.80`, `clearcoatRoughness: 0.11`, `reflectivity: 0.88`, `envMapIntensity: 0.62`.
   - Paired with a subtle procedural `256×256` crossed micro-scratch & handling-wear bump map (`bumpScale: 0.010`) so macro close-ups show real molded toy-brick tactility.
   - Apply subtle per-instance tone micro-jitter (`±0.8%`) across `InstancedMesh` instances so walls feel physically assembled from individual pieces.
2. **Satin Foliage Plastic (`foliagePlastic`):**
   - `roughness: 0.26`, `clearcoat: 0.60`, `clearcoatRoughness: 0.16`, `envMapIntensity: 0.55`.
3. **Translucent Polycarbonate Water (`transWater`):**
   - `roughness: 0.06`, `ior: 1.49`, `clearcoat: 1.0`, `clearcoatRoughness: 0.04`, `transparent: true`, `opacity: 0.60`, `depthWrite: false`, animated procedural ripple bump map (`bumpScale: 0.025`), `envMapIntensity: 1.15`.
   - *Engineering note:* Using tuned physical clearcoat + `opacity: 0.60` + `depthWrite: false` (rather than heavy multi-pass `transmission`) keeps submerged studs razor-sharp AND stays 100% compatible with `EffectComposer` + `BokehPass` at 60fps!
4. **Clear Window Glass (`clearGlass`):**
   - `roughness: 0.05`, `ior: 1.50`, `clearcoat: 1.0`, `transparent: true`, `opacity: 0.34`, `depthWrite: false`, `envMapIntensity: 1.15`.
5. **Wet Shoreline Stone (`wetStone`) & Pearl Gold (`pearlGold`):**
   - Wet stone: `roughness: 0.12`, `clearcoat: 0.88`, `clearcoatRoughness: 0.06`.
   - Pearl gold (clock bezel, finials, doorknobs, wheel hubs): `roughness: 0.20`, `metalness: 0.68`, `clearcoat: 0.88`.
6. **Warm Emissive Practicals (`lanternGlow` & `interiorGlow`):**
   - `lanternGlow`: `#ffd570` / emissive `#ffa830` (`1.0` daylight -> `2.8` golden hour).
   - `interiorGlow`: `#f7b25a` / emissive `#f28b24` (`0.78` daylight -> `2.45` golden hour).
7. **2.5D Matte Wool-Felt & Cardstock Puppets (Contrast Anchor):**
   - Wool felt: `roughness: 0.92`, `metalness: 0.0`, `sheen: 0.65`, `sheenRoughness: 0.84`, **albedo-tinted `sheenColor`** (`rgb * 1.15 + 0.12` -> zero chalky white frost!), procedural wool-fiber bump (`bumpScale: 0.025`), `envMapIntensity: 0.35`.
   - Cardstock skin: `roughness: 0.86`, fine paper-grain bump (`bumpScale: 0.012`), `envMapIntensity: 0.38`.
   - Glossy espresso bean eyes: `roughness: 0.03`, `clearcoat: 1.0` with dual white catchlights.

---

## 3. Curated Storybook & Display Brick Palette (`BRICK_COLORS`)

Use curated molded-plastic colors rather than harsh arbitrary RGB:
- **Walls & Masonry:** Cream `#f5e9ce`, Warm Cream `#f2e4c4`, Sand `#dbc398`, Tan `#e6ce9a`, Dark Tan `#9d8a64`, Pale Stone `#cfc8ba`, Warm Gray `#9b958b`, Dark Stone `#585f66`, Sage Wall `#c4d4b2`, Peach Wall `#eec7ab`, Butter Soft `#ebd37c`, White Pure `#f5f2e8`.
- **Roofs & Accents:** Coral `#c93b2c`, Terracotta `#a83e26`, Brick Red `#882820`, Tangerine `#e27422`, Amber Roof `#cf601d`, Slate Roof `#43607a`, Slate Dark `#354d63`, Azure `#1f76c9`, Teal `#1d8a92`, Teal Deep `#0f6b80`, Pink Lotus `#e85678`, Lotus Soft `#f69eb2`, Pearl Gold `#d8a832`.
- **Water:** Deep Blue `#0b2e59`, Pond Bed Aqua `#27a3bd`, Pond Bed Sand `#6fb8b0`, Pond Water `#14bdd9`, Trans-Med Blue `#1e8ec4`, Trans-Light Blue `#5cd2eb`, Foam White `#f4f9fc`.
- **Botanical Foliage:** Pine Dark `#154026`, Dark Green `#1a5632`, Meadow `#2c7d3c`, Bright Green `#4cb04c`, Olive `#648f2c`, Lime `#84bc32`, Sun Lime `#a4d442`.
- **Timber & Plinth:** Dark Brown `#3d2010`, Bark Brown `#583119`, Cedar Brown `#8a4e21`, Warm Wood `#a86832`, Charcoal `#272b30`, Display Plinth Black `#1a1d21`.

---

## 4. Studio Softboxes, Exposure Calibration & Post-Processing

A common Three.js mistake is letting `sunLight + hemiLight + rimLight + bright PMREM + exposure 1.05` sum together and blow out white trims, cream tiles, and white felt sleeves. Use these verified calibrated numbers:

- **Tone Mapping:** `ACESFilmicToneMapping`, `SRGBColorSpace`.
- **PMREM Studio Softboxes (`buildStudioSoftboxEnv`):** Bake 3 luminous emissive studio panels (warm key, overhead wide softbox `RGB(1.75, 1.88, 2.0)`, cool fill) so every blank stud rim and beveled edge catches crisp studio specular glints even in wide shots.
- **Shadows:** `2048×2048` `PCFSoftShadowMap`, frustum tightly fitted (`±26` units around a `36×36` core), `bias = -0.0004`, `normalBias = 0.032`.
- **Preset 1 — Studio Daylight (Default):**
  - `exposure: 0.78`, sun `#fff2d2` (`intensity: 2.35`, dir `[30, 34, 24]`), hemisphere `#7ac2ff / #b89668` (`0.48`), cool opposite rim `#6ac0ff` (`0.36`), bloom `strength: 0.06` (`threshold: 1.45`), Open Horizon fog `#b6def9` (`near: 40, far: 92`).
- **Preset 2 — Warm Golden Hour:**
  - `exposure: 0.82`, low golden sun `#ffb85c` (`intensity: 2.85`, dir `[36, 17, 22]`), hemisphere `#8ea0d6 / #b56d38` (`0.45`), practical lights `2.15×`, `lanternEmissive: 2.8`, `interiorEmissive: 2.45`, bloom `strength: 0.16`, Open Horizon fog `#efa56e` (`near: 38, far: 90`).
- **Miniature Tilt-Shift Bokeh (`EffectComposer`):**
  - `RenderPass` -> `BokehPass` (dynamic `focus` distance updated every frame to `camera.position.distanceTo(focusTarget)`, subtle default miniature aperture `~0.00013` / `f/2.8`, `maxblur: 0.0055`) -> `UnrealBloomPass` -> `OutputPass`.

---

## 5. Living Toy-Brick Motion (`update(t)`)

Keep every frame subtly alive with strictly brick-native motion (never smooth organic cloth/fluid distortion on rigid plastic):
- Bobbing `1×1` translucent white ripple/foam studs on water + gentle UV ripple offset.
- Softly rocking brick-built wooden rowboat (`±0.05u` heave, `±2.3°` roll).
- Gentle translucent-white round brick smoke puffs rising softly from chimneys.
- Slowly drifting brick-built clouds high in the sky dome.
- Subtle warm lantern intensity flicker (`±4%`).
