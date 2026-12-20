---
name: felt-chibi-characters
description: Story-adaptive 2.5D Thick Layered Felt & Cardstock Chibi Character studio skill for Blender 5.2+ (BLENDER_EEVEE + AgX). Generates original, IP-safe, unnamed rigged characters tailored to any story context with Catmull-Rom smooth felt cutouts, spike-free deforming limbs, 3D running stitches, brass buttons, 8 instant 1-frame stepped expressions, 4 full-body reaction presets, in-plane bone animation math, and Z-locked camera-orbit protection. Use whenever creating, customizing, or animating 2.5D felt/cardstock chibi characters for animated shorts or dioramas.
---

# Felt Chibi Characters (2.5D Layered Felt & Cardstock Character Skill)

This skill encodes the exact geometry, material, rigging, and posing architecture for building **story-adaptive, 100% original 2.5D Layered Felt & Cardstock Chibi Characters** inside **Blender 5.2 / 5.3+ (`BLENDER_EEVEE` + `AgX`)**.

> **Core Creative Rule — Dynamic Cast, Zero Fixed Names:**
> Never treat characters as a fixed cast with hardcoded names. Every story invents the right characters for its context (e.g., an inventor, a curious traveler, a shopkeeper, a young student, a detective, a sailor) while preserving **one cohesive handcrafted studio style**: tactile wool felt with albedo-tinted sheen, matte warm cardstock skin, 3D cream running stitches, brass X-stitched buttons, thick beveled 2.5D planes, and glossy expressive dark bean-eyes.

---

## 1. Visual Style & Proportion Blueprint

- **Chibi Silhouette:** Standing height `~0.90m–1.30m` depending on hairstyle/hat, with head taking `~40%–45%` of core body height (`head_rx ≈ 0.21–0.24m`, `head_rz ≈ 0.195–0.21m`, squircle `power = 2.20` with `cheek_bulge = 0.06`).
- **Tactile Material Pairing (Blender 5.2+ Principled BSDF):**
  - **Felt (`make_felt_mat`):** Dual micro-bump (`68%` fine Noise `Scale 170` + `32%` Voronoi `Scale 56`), baked `Ambient Occlusion` (`Distance 0.13`, `Factor 0.58`) for rich layered contact shadows, `Roughness 0.90–0.92`, `Sheen Weight 0.56–0.64`, and **albedo-tinted `Sheen Tint`** (`rgb * 1.15 + 0.12`) so felt NEVER gets chalky white frost at grazing angles.
  - **Cardstock Skin (`make_cardstock_mat`):** Warm peach/tan/umber cardstock (`Roughness 0.83`, `Subsurface Weight 0.06`, fine paper-grain bump `Scale 220`, `Strength 0.18`).
  - **Glossy Eyes (`make_glossy_mat`):** Dark espresso-black glossy vertical oval eyes (`Roughness 0.025`, `Coat Weight 1.0`) with a warm chestnut lower glow disk and dual white emissive catchlights (`Emission 1.18`).
  - **Craft Accents:** Real 3D arched running stitches (`make_25d_stitches`) and beveled antique brass X-stitched buttons (`make_25d_button`).
- **IP Safety Rule:** Every character must combine original hair silhouettes, headgear/accessories, garments, and cohesive muted-vibrant studio palettes (`mustard`, `sage`, `terracotta`, `deep teal`, `slate blue`, `plum`, `cinnamon`, `walnut`, `oatmeal`). Never replicate trademarked silhouettes, logos, or brand color locks.

---

## 2. Hard-Won 2.5D Engineering Rules (NEVER Violate!)

Every rule below was empirically proven through multi-angle Blender 5.3 visual QA:

1. **Catmull-Rom Smooth Outlines Only:** Build every hair lock, collar, garment panel, eyebrow, mouth, and hand via `catmull_rom_2d(...)` (never raw sharp low-poly polygons that look like jagged origami shards).
2. **Exact Symmetric Y-Depth Plane Ladder (Back `+Y` -> Front `-Y`):**
   - `Y_HAIR_BACK = +0.018` (`thickness = 0.022`, spans `+0.007 .. +0.029`)
   - `Y_LEGS = +0.010` (`thickness = 0.018`)
   - `Y_CORE = 0.000` (`HeadBase` & `ShirtCore`, `thickness = 0.022–0.024`)
   - `Y_HAIR_FRONT = -0.007` (`thickness = 0.032`, spans `-0.023 .. +0.009` -> **meets `HairBack` solidly with ZERO 3/4 sandwich gap** while sitting flush around the face!)
   - `Y_OUTFIT = -0.014` (`thickness = 0.018–0.020`)
   - `Y_FACE_BASE = -0.015` (cheeks, eyes, brows, nose, mouths layered at `-0.017 .. -0.029`)
   - `Y_DETAIL = -0.023` (pockets, waistbands, drawstrings, buttons)
   - `Y_ARM = -0.026` (symmetric arm plane cleanly in front of torso so folded/clasped/hip/chin poses NEVER clip!)
   - `Y_HAT = -0.032` (headbands, beanie cuffs, hair clips, berets)
3. **Zero Chin Bleed-Through:** Place `Neck` behind the head bow at `Y_CORE + 0.018` (`thickness = 0.016`) so the neck bridges head-to-torso solidly from 3/4 views without ever poking through the front chin surface.
4. **Spike-Free Articulated Felt Limbs (Critical!):**
   - Build each arm (Shoulder -> Elbow -> Wrist) and leg (Hip -> Knee -> Ankle) as **ONE continuous 32-ring quad-grid strip** with smooth `smoothstep(0.25, 0.75, t)` elbow/knee vertex weights.
   - **Mandatory Modifier Order:**
     1. `Armature` (`use_deform_preserve_volume = True`) — FIRST!
     2. `Solidify` (`use_even_offset = False`) — **NEVER** `use_even_offset = True` on deforming limbs!
     3. `Subsurf` (`levels = 1, render_levels = 1`) — **NEVER** mitered `Bevel` on deforming limbs (even-offset + Bevel shoots infinite geometry spikes across the frame on >70° elbow bends!).
5. **Clean Flat Cutouts (`WeightedNormal` + Clamped Bevel):** On non-deforming flat cutouts (hands, coats, hair, hats, mouths), ALWAYS set `Bevel.use_clamp_overlap = True`, `miter_outer = 'MITER_ARC'`, and append `WeightedNormal (mode='FACE_AREA', weight=100)` to eliminate shading streaks across concave notches.
6. **Zero Self-Intersecting Hands:** Mirror ALL hand control points (including both wrist-base vertices!) by `ms = -sx`, and reverse winding when `ms < 0`. This guarantees thumbs always point inward toward the body with spotless planar palms on both left and right hands.
7. **Pivot-Centered Rotation for Hats & Cuffs:** Always rotate 2D contour points around their explicit local pivot (`rotate_pts_2d(pts, pivot_xz, deg)`) — NEVER apply `obj.rotation_euler` to a world-origin mesh, which orbits the piece off the head/wrist!
8. **World-Y In-Plane Bone Posing (`pose_in_plane`):** Because Blender armature bones have local `+Y` along the bone length, NEVER rotate arm pose bones directly around local `Y` (which twists flat 2.5D cutouts edge-on!). Always project world `(0, 1, 0)` into `bone.matrix_local.to_3x3().inverted()` so every gesture swings purely inside the 2.5D XZ paper plane:
   - `UpperArm_L / Forearm_L`: **positive** `+deg` raises arm outward/upward; **negative** `-deg` folds inward toward chest/hip.
   - `UpperArm_R / Forearm_R`: **negative** `-deg` raises arm outward/upward; **positive** `+deg` folds inward toward chest/hip.
9. **Camera-Orbit Protection:** Parent `Rig_25D_Master` under `Puppet_Orbit_Pivot` at foot center `(0, 0, 0)` and constrain `Puppet_Orbit_Pivot` with `LOCKED_TRACK` (`target = Camera_Root`, `track_axis = 'TRACK_NEGATIVE_Y'`, `lock_axis = 'LOCK_Z'`, `influence = 0.68–0.80`). Characters stay 100% readable across fast whip-orbits while revealing authentic 3/4 beveled felt depth!

---

## 3. Standard Expressions & Reactions (Every Character)

Every generated character automatically includes **8 instant 1-frame `CONSTANT` stepped facial expression sets** (`Expr_<Name>_*`) inside `Face_Rig`:
- **5 Core Emotional States:** `Neutral`, `Happy` (`^ ^` crescent eyes + big smile), `Shocked` (wide white sclera + tiny pupils + O-mouth), `Angry` (V-furrowed thick brows + gritted shout mouth), `Thinking` (sideways glancing pupils + asymmetric brows + squiggle mouth).
- **3 Lip-Sync Phoneme States:** `Talk_Open`, `Talk_Mid`, `Talk_Closed` (snapped via `CONSTANT` keyframes synced to narration words).

And **4 Full-Body Reaction Presets** (`REACTION_PRESETS` in `felt_chibi_factory.py`):
- `Happy` (wide Y-cheer + `0.96 / 1.06` joyful stretch + `+2cm` hop)
- `Shocked` (hands thrown up beside cheeks + `0.91 / 1.11` recoil stretch + `+2.8cm` hop)
- `Angry` (hands planted on hips + `1.06 / 0.94` stomp squash + forward nod)
- `Thinking` (left hand on hip + right hand raised thoughtfully + `-8°` head tilt)

---

## 4. Parametric Story-Driven Generation Workflow

Use the bundled parametric factory [`scripts/felt_chibi_factory.py`](scripts/felt_chibi_factory.py) to generate any character from a JSON recipe tailored to the current story:

```powershell
# 1. Generate a bespoke character from a custom story recipe JSON:
blender -b --factory-startup --python "<skill_dir>/scripts/felt_chibi_factory.py" -- \
  --recipe "my_story_hero.json" \
  --out-blend "assets/characters/hero.blend" \
  --preview "renders/hero_preview.png" \
  --reaction-sheet "renders/hero_reactions.png"

# 2. Or start from a built-in archetype key (explorer | storyteller | inventor | narrator) and override palette/parts:
blender -b --factory-startup --python "<skill_dir>/scripts/felt_chibi_factory.py" -- \
  --archetype inventor \
  --out-blend "assets/characters/gadget_kid.blend" \
  --preview "renders/gadget_kid_preview.png"
```

### Extending for New Stories
To invent a completely fresh character role (e.g., chef, scientist, astronaut, medieval baker, desert traveler):
1. Start from [`references/recipe_schema_and_archetypes.json`](references/recipe_schema_and_archetypes.json).
2. Customize `palette` (pick 1 warm neutral + 1 hero hue + 1 contrasting accent), `head_rx/head_rz`, `body_w`, `nose_style`, `hair_style`, `outfit_style`, and optional story props (glasses, scarf, backpack, hat, tool badge).
3. If the story needs a new hair/hat/outfit module not yet in `felt_chibi_factory.py`, add a small builder block following the exact **Y-Depth Plane Ladder** and **Catmull-Rom + WeightedNormal** rules in Section 2, render a 2-angle (front + `-35°` 3/4) + 4-reaction QA sheet, and visually verify ZERO spikes, ZERO sandwich gaps, and ZERO clipping before animating!
