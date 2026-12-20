---
name: 3d-scene-life
description: Enriches Blender 5.2+ (BLENDER_EEVEE + AgX) and 3D Tactile Diorama scenes with 3-tier Macro/Meso/Micro set dressing, Z-up organic placement, Intel Arc GPU instancing (Linked Data / Collection Instances / Geometry Nodes) scoped to Camera Frustum, beveled handmade PBR materials matching master_puppet, light Gobos, 50-85mm shallow DoF lenses, and subtle ambient life.
---

# 3D Environment Detailing & Life Skill (Blender 5.2+ Tactile Diorama Edition)

Whenever you generate or modify a 3D scene (Blender 5.2/5.3 `BLENDER_EEVEE` + `AgX`, or any secondary 3D engine), **NEVER** leave the environment as flat planes or basic blockout geometry. Apply all **5 mandatory passes** below while strictly matching the tactile handcrafted diorama language of `master_puppet_v1.blend` / `master_puppet_v2.blend` and the active Style Skill.

---

## Pass 1: The 3-Tier Asset Density Rule (Set Dressing)
Every visible camera frame MUST contain three clear physical scales of objects:
- **Macro (Architecture / Terrain / Diorama Stage):** Main ground, walls, curbs, sidewalks, hills, wooden floorboards, or architectural backdrops. Never use completely flat un-detailed planes: add subtle height relief, plank seams, curbs, baseboards, and beveled trims (`Bevel` on every exposed corner so rim lights catch soft highlights).
- **Meso (Storytelling Props — 3 to 5 hero anchors per shot):** Mid-sized handcrafted props that immediately communicate *where* we are (e.g., crafted streetlamps, wooden crates, park benches, stone lanterns, workshop tables, ceramic jars, miniature trees/bushes, signboards).
- **Micro (Clutter & Grounding Details):** Small scatter details clustered around the base of Macro/Meso boundaries (rounded pebbles, felt grass tufts, fallen cardstock leaves, coiled rope/cables, stacked notebooks, moss patches, miniature twigs) so every prop feels physically grounded instead of floating on a clean floor.

---

## Pass 2: Break Perfection — Blender Z-Up Organic Placement (CRITICAL AXIS RULE)
- **Blender Vertical Axis is `Z` (NEVER `Y`!):**
  - Apply random vertical yaw rotation strictly around the **`Z-axis`** (`±5°` to `±25°` for structured props like crates, chairs, lanterns, books; `0°` to `360°` for organic scatter like rocks, grass tufts, leaves).
  - Apply **very subtle tilt ONLY (`±1°` to `±3°`) on `X` and `Y`** exclusively for natural organic elements (rocks, pebbles, grass tufts, bushes, tree trunks) so nothing looks unnaturally tipped over.
  - Apply subtle organic scale variation (`0.85x` to `1.15x`) across repeated Meso/Micro instances.
- **Anti-Grid Placement:** Never align props in sterile straight grid lines unless the script explicitly depicts a laboratory or factory floor. Cluster Micro details naturally near wall corners, curb edges, tree bases, and prop feet.

---

## Pass 3: Intel Arc GPU & EEVEE Next Instancing Budget
To keep Blender 5.2/5.3 `BLENDER_EEVEE` rendering fast (`~2–4s/frame` at `1080p`) with zero VRAM stalls on Intel Arc GPUs:
- **Zero Duplicate Heavy Meshes:** Build each Meso/Micro prototype mesh **once**, then distribute instances using:
  1. **Linked Mesh Data** (`bpy.data.objects.new(name, shared_mesh)` — shares 100% of geometry/GPU buffers), OR
  2. **Collection Instances** (`empty.instance_type = 'COLLECTION'`), OR
  3. **Geometry Nodes Instancing** (`GeometryNodeInstanceOnPoints` + `SetScale`/`RotateInstances` around `Z`) for high-count Micro scatter (pebbles, leaves, grass tufts).
- **Camera Frustum + Shadow-Caster Scoping:** Populate Meso and Micro scatter **strictly inside the active camera frustum** (plus a tight `1.5–2.5m` border for parallax travel and direct Key-light shadow casters). Never scatter thousands of invisible micro props behind the camera or outside the set.
- **Shadow Budget Hygiene:** Only the primary Key Light (and at most 1 hero Rim/Gobo projector) casts real shadows (`shadow_pool_size = '512'`, `shadow_maximum_resolution = 0.015–0.03`). Secondary bounce/fill lights use `use_shadow = False`.

---

## Pass 4: Tactile Diorama Cohesion, Gobos & Studio Optics
Every environment must feel like it belongs in the exact same physical stop-motion miniature box as `master_puppet_v1.blend` / `master_puppet_v2.blend`:
- **Mandatory Beveled Edges:** Every hard architectural or prop edge uses a real `Bevel` (`width = 0.004–0.028m`, `segments = 2–3`) so 3-point lighting paints delicate warm rim highlights. Zero razor-sharp 90° CG edges.
- **Cohesive Tactile PBR Materials (Blender 5.2+ Principled BSDF sockets only):**
  - Use modern sockets (`Sheen Weight`, `Sheen Roughness`, `Coat Weight`, `Subsurface Weight`, `Roughness`, `Metallic`, `Normal`) + `ShaderNodeAmbientOcclusion` multiplied into `Base Color` to carve grounded contact crevices.
  - **Wood / Planks:** Warm grain stretched noise bump, `Roughness 0.55–0.72`, muted walnut/cedar/oak tones.
  - **Stone / Plaster / Terracotta:** Dual-scale Voronoi + Noise bump, `Roughness 0.78–0.92`, earthy warm grays/sandstones.
  - **Felt Foliage / Moss / Grass:** High wool `Sheen Weight (0.75–0.90)`, `Roughness 0.88–0.95`, olive/sage/ochre palette matching the puppet's felt wardrobe.
  - **Heavy Cardstock / Paper Accents:** Fine paper fiber micro-bump, `Roughness 0.80–0.88`, subtly lighter beveled edges.
- **Light Gobos (Anti-Flat-Ground Rule):** Project soft dappled shadow patterns across the floor and background walls using physical silhouette Gobo blockers (e.g., overhanging tree branches/leaves or window mullions positioned cleanly between the Key Spot/Area Light and the stage, or a procedural `ShaderNodeTexNoise` / window-bar mask on a Spot light node tree) to break up large open surfaces with living light-and-shadow rhythm.
- **Diorama Miniature Optics:**
  - **Focal Length:** `50mm` to `85mm` (sweet spot `55mm–72mm` for establishing/parallax shots, `75mm–85mm` for intimate hero close-ups — preserves charming miniature proportion without wide-angle fishbowl distortion).
  - **Soft Depth of Field (DoF):** Enable `cam.data.dof.use_dof = True`, focused directly on `Camera_Target` (`focus_object`), with `aperture_fstop = 2.8` to `4.5` (gentle velvety blur on foreground framing branches/props and distant background without smearing the puppet).
  - **Atmospheric Depth & 3-Plane Separation:** Always dress **Foreground** (softly blurred framing element near lens edges), **Midground** (hero puppet + Meso props in crisp focus), and **Background** (depth silhouette structures + gentle distance mist/haze matching the horizon tint).

---

## Pass 5: Ambient Life (Micro-Motion)
A completely frozen 3D frame looks dead. Every animated shot MUST include at least **two** subtle, non-distracting ambient motions:
1. **Floating Miniature Atmosphere:** Gently drifting dust motes, warm pollen specks, or subtle embers animated along slow sine drift paths inside light shafts (never harsh glowing streaks).
2. **Secondary Environmental Sway:** Gentle low-frequency wind sway (`±1.5° to ±4°` around `X/Y` using smooth sine F-Curves or `NOISE` modifiers) on felt leaves, overhanging Gobo branches, hanging lanterns, flags, or rising tea/chimney steam.
3. **Living Camera Micro-Drift:** Driven by `/camera-choreography` (`blender_camera_rig.py`) — subtle organic handheld drift layered on top of purposeful eased camera moves.

---

## Mandatory Self-Audit Before Rendering
Before launching final frame renders, verify all 5 gates:
1. **Empty-Surface Gate:** Is more than `30%` of the frame bare flat ground or blank wall? If yes -> add Meso/Micro grounding props AND/OR cast a soft branch/window **Gobo** shadow pattern across it.
2. **Grounding & Contact Shadow Gate:** Do every puppet boot and Meso prop rest solidly at ground `Z` with real contact shadows and Micro clutter tucked around their bases?
3. **Blender Z-Up Axis Gate:** Are all prop yaw variations strictly around `Z` (`±5°..±25°`) with only tiny `±1°..±3°` X/Y tilts on natural scatter?
4. **GPU Instancing Gate:** Are repeated Meso/Micro assets sharing Linked Mesh Data / Collection Instances / Geometry Nodes and restricted to the camera frustum?
5. **Tactile Diorama Harmony Gate:** Do all edges have real Bevels, do PBR materials harmonize with `master_puppet`, and is the lens in `50mm–85mm` with gentle DoF (`f/2.8–f/4.5`)?
