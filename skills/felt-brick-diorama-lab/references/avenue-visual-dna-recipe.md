# Pass-1 Visual DNA Recipe — Why `v63-360-avenue` Looks Cinema-Grade on the First Pass

> **Distilled directly from our proven `v63-360-avenue`, `Moonlit Sapphire Observatory`, and `Bakery Lane` breakthroughs + synthesized craft from `/3d-scene-life`, `/claymation-3d-studio`, `/threejs-scene-director`, `/camera-choreography`, and `/hyperframes`.**
> Follow these 5 concrete engineering rules on **EVERY** new environment so Pass 1 hits Pixar/Laika miniature quality immediately — without endless retries!

---

## 1. Enclosed 9:16 Canyon Framing (Never Wide Empty Voids!)
In vertical `9:16`, wide open squares or flat horizons look empty and amateurish.
- **Street/Courtyard Ratio:** Keep building height **`>= 1.0×` corridor width** (e.g. `13–15u` walls framing an `11–20u` street, or cozy `10×10u` interiors with beamed ceilings at `5.2u`).
- **Top-Third Framing:** Fill the upper 25% of the `9:16` frame with overhead catenary fairy-light garlands, arches, clocktowers, eaves, balcony overhangs, or 3D tree boughs (`sculptedTrees3D.js`).
- **Vanishing-Point Seal:** Always close North/South/East/West vistas with landmark arches, hillside silhouettes, or warm-windowed background blocks — NEVER let empty flat horizon sky dominate > 25% of the frame.

## 2. The 7-Layer Handcrafted Facade Formula (Zero Flat Beige Boxes!)
Every hero or flanking building MUST include all 7 tactile layers (copied/adapted from `templates/avenueWorld360.js`):
1. **Base Stone Plinth + Vertical AO (`applyVerticalAOGradient`):** Grounds every wall softly into the sidewalk.
2. **Carved Corner Stone Quoins:** Alternating chamfered stone blocks on vertical building edges.
3. **Horizontal Cornice & Floor-Belt Moldings:** Breaks vertical flatness between floors and rooflines.
4. **Recessed Warm-Glowing Mullioned Windows:** Multi-pane canvas texture (`emissiveIntensity 1.2–1.6`) + protruding stone sills + angled louvered wooden shutters.
5. **Striped Sloped Fabric Awnings & Carved Doorways:** Adds warm color rhythm and tactile overhang shadows.
6. **Projecting Wrought-Iron Balconies / Corbels + `sculptedTrees3D.js` Flower Boxes:** Real 3D depth protruding into the light.
7. **Pitched Terracotta/Slate Roof + Dormer + Chimney:** Rich jagged roofline silhouette against the sky.

## 3. Jewel-Tone Chiaroscuro Lighting (Avoid Washed-Out Midday Beige!)
Why did `v63-360-avenue` pop immediately while flat daylight looked plastic? **Warm-vs-Cool Contrast!**
- **Cool Ambient / Rich Sky (`#071B4C` sapphire night, golden-hour low sun, or warm hearth interior)** paired with **warm amber practicals (`2700K–3200K` glowing windows + streetlamp `PointLight`s + `SpotLight.map` Light Gobo)**.
- **Satin Specular Floors:** Give marble sidewalks (`roughness 0.56`, `envMapIntensity 0.72`) or damp porphyry/cobble roads (`roughnessMap` puddles) subtle sheen so lamps and windows reflect across the ground!
- **One Mood Per Scene (`ERR-58`):** Never reuse one `setupTactileLightingV6` rig across exterior + interior.

## 4. 3-Tier Depth & Zero Visual Clutter
- **FG / MG / BG Layering:** Place curbs/bollards/lamps (`FG`), heroes (`MG` at eyeline `y ≈ 0.42–0.45`), and warm illuminated architecture + sculpted 3D trees (`BG` softened by `BokehPass`).
- **Keep Frames Pure:** Avoid plastering huge floating UI/HUD icons over background crowds; show story HUD props cleanly ONLY on focus characters during key beats, never clipped by frame borders.

## 5. The "1-Zone Look-Lock First" Workflow (Fast Pass-1 Discipline!)
Never write a 3-minute, 10-act codebase before proving the look!
1. Run `scaffoldProject.mjs` (`1s`) -> adapt **ONE** hero zone (`<= 12s`) first.
2. Render a **6-frame `draft_1080p30` proof sheet (`~15s`)** + `preflightGate.mjs` (`EXIT 0`).
3. Verify look/lighting/scale/trees via `flash` Visual QA Critic (and user sign-off).
4. **ONLY AFTER** that single zone matches `v63-360-avenue` quality, scale out the remaining story shots (each mood/location as its own clean isolated module!).
