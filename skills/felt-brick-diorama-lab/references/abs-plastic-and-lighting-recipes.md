# Approved ABS Plastic Shader, Lighting Rig & Optical Water Recipes

## 1. Approved `M_Brick_ABS_Master` (Kept Across v2 -> v3 -> v4!)

The user consistently approved this macro material look (`brick_world_v4_closeup_abs.png`):

- **Color + Seam AO:** `ShaderNodeObjectInfo -> Color` multiplied by `ShaderNodeAmbientOcclusion` (`samples = 6`, `Distance = 0.055`, cool shadow tint `(0.34, 0.33, 0.37)`, `Factor = 0.45`).
- **Crossed Anisotropic Micro-Scratches + Play Wear:**
  - Layer 1: `Mapping Scale (4.5, 68.0, 6.0)`, `Noise Scale 2.6`, `Detail 6.0`, `ValToRGB 0.63..0.75`.
  - Layer 2: `Mapping Scale (58.0, 4.0, 5.5)`, `Noise Scale 2.8`, `Detail 5.0`, `ValToRGB 0.65..0.77`.
  - Combined via `MAXIMUM`; broad handling wear via `Noise Scale 18.0`, `MapRange -> [0.128, 0.202]`; final `Roughness = wear + 0.16 * scratch_mask`.
  - Indented scratch `Bump`: `Height = -0.90 * scratch_mask + 0.12 * wear`, `Strength = 0.048`, `Distance = 0.0012`.
- **Optical Constants (Blender 5.3 Principled BSDF):**
  - `IOR = 1.54` (real ABS)
  - `Specular IOR Level = 0.52`
  - `Coat Weight = 0.38`, `Coat Roughness = 0.11` (soft broad highlights, zero blinding glare)
  - `Subsurface Weight = 0.10`, `Subsurface Scale = 0.018`, `Subsurface Radius = (1.0, 0.72, 0.42)`, `mat.use_sss_translucency = True` (warm plastic edge glow).
- **Injection-Molded `bmesh` Shading (Zero Pillowy Walls):**
  ```python
  for f in bm.faces:
      area = f.calc_area()
      is_flat_cap = (abs(f.normal.z) > 0.995 and area > 0.0010)
      is_large_flat = (area > 0.0018)
      f.smooth = not (is_flat_cap or is_large_flat)
  ```
- **Plain Smooth Blank Studs (Zero Logos/Text):** `P = 0.120m`, `HP = 0.048m`, `HB = 0.144m`, `STUD_R = 0.036m`, `STUD_H = 0.0216m` (`16`-seg cylinder, `0.0028m` top chamfer), `SEAM = 0.0020m`, `BEVEL_W = 0.0036m`.

---

## 2. Clear Blue-Sky Daylight Lighting (`MULTIPLE_SCATTERING` + Warm Sun + Cool Shadows)

- **Color Management:** `AgX` + `AgX - Punchy`, `exposure = -0.34`.
- **World Shader (Dual-Path via `Light Path -> Is Camera Ray`):**
  - `ShaderNodeTexSky`: `sky_type = "MULTIPLE_SCATTERING"`, `sun_disc = False`, `air_density = 1.0`, `aerosol_density = 0.18`, `ozone_density = 3.5`, `sun_elevation = 37°`, `sun_rotation = 128°`.
  - **Measured HDR note:** Raw `MULTIPLE_SCATTERING` mid-sky linear RGB is roughly `[0.97, 1.78, 3.20]` (`B ≈ 3.3× R`).
  - Camera Ray: `HueSaturation (Sat = 1.42, Val = 0.62)` -> `Background Strength = 0.96`.
  - Ambient/Shadow Ray: `Background Strength = 0.22` (keeps cool blue shadows readable without turning sunlit lawns teal).
- **Primary Sun Light (`Key_CrispDaylightSun`, `SUN`):**
  - `energy = 5.0`, `color = (1.0, 0.935, 0.82)` (warm-white daylight), `angle = 2.6°`, `elevation = 37°`.
- **Shadow Lift & Ground Bounce:**
  - `Fill_CoolSkyShadowLift`: shadowless `10×5.5m` `AREA` at `(-9.2, -6.5, 3.8)`, `energy = 155`, `(0.72, 0.87, 1.0)`.
  - `Bounce_WarmCourtyardUp`: shadowless `3.2×1.2m` `AREA` at `(0.0, -1.65, 0.14)`, `energy = 28`, `(1.0, 0.86, 0.62)` gently bouncing warm tile light onto lower felt puppets.
- **Practical `2700K` Lights:** Kept restrained (`48W` streetlamp with shadow, `24–34W` cozy rooms behind `clear_glass`, `7W` sconces) so warmth complements daylight instead of overpowering it.
- **Compositor Chain (`RLayers -> Mist -> ColorBalance -> Glare -> Output`):**
  - `Mist Pass`: `start = 16.5`, `depth = 24.0`, `QUADRATIC`, mixed at `0.20` with **`#9ECBF8`**.
  - `Color Balance (Lift/Gamma/Gain)`: Lift `(0.96, 0.99, 1.04)`, Gamma `(0.99, 1.00, 1.015)`, Gain `(1.03, 1.01, 0.98)`.
  - `Fog Glow`: `Threshold = 2.40`, `Smoothness = 0.30`, `Strength = 0.08`, `Size = 0.55` (zero yellow fog).

---

## 3. Pond Water & Puppet Contact Grounding

- **`M_Brick_PondWater`:** `surface_render_method = "BLENDED"`, `IOR = 1.333`, `Roughness = 0.022`, `Specular = 0.78`, `Coat Weight = 1.0`, `Coat Roughness = 0.012`, `Alpha = 0.34`, `#14D4EE`, `Emission 0.24`, gentle `Noise Scale 12` `Bump Strength 0.028`.
- **Pond Bed & Rim:** Bright alternating `#2EAEC4` / `#7CC0B8` studded bed at `gz = -1.6`, wet stone rim (`#7F8380`, `Roughness 0.13`, `Coat 0.68`), notched `lily_pad` meshes + 2-tier blooming lotus.
- **Felt-Puppet Contact Shadow AO Decal:** Soft feathered `QUADRATIC_SPHERE` radial plane directly at `Z = HP + 0.0018m` under each puppet's boots (`#19263D`, max `Alpha = 0.56`, `visible_shadow = False`).
