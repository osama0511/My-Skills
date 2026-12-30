# Pass-1 Visual DNA Recipe -- Cinema Miniature Quality on Pass 1

> Distilled from our `v63-360-avenue`, `Moonlit Sapphire Observatory`, and `Bakery Lane` visual benchmarks + `/3d-scene-life`, `/claymation-3d-studio`, `/threejs-scene-director`, `/camera-choreography`, and `/hyperframes`. Apply these 5 rules to **ANY biome** so Pass 1 hits Pixar/Laika quality immediately.

## 1. Enclosed 9:16 Canyon Framing
- **Vertical Ratio:** Frame streets/clearings with tall vertical walls, trees, or ceilings (`>= 1.0x` corridor width: `13–15u` facades on an `11–20u` street, arching forest boughs, or `5.2u` beamed interiors).
- **Top-Third Framing:** Fill the upper 25% with garlands, arches, eaves, rafters, or sculpted 3D boughs (`sculptedTrees3D.js`).
- **360° Horizon Seal:** Close all 4 compass vistas with arches, hills, tree lines, or illuminated blocks -- never let empty flat sky exceed `25%` of the frame (`ERR-29/63`).

## 2. 7-Layer Tactile Craft Formula (Zero Flat Beige Boxes)
Adapt all 7 detail layers to any biome's landmarks/architecture:
1. **Base Plinth + Vertical AO (`applyVerticalAOGradient`):** Softly grounds walls, trunks, and boulders into `world.getGroundY(x, z)`.
2. **Chamfered Edges & Corner Trim:** Beveled forms (`createChamferedBlockGeo`) and corner quoins/posts catching soft rim highlights.
3. **Horizontal Relief Bands:** Cornices, floor belts, wainscoting, or rock strata breaking flat vertical expanses.
4. **Warm Practical Focal Points:** Glowing mullioned windows (`emissiveIntensity 1.2–1.6`), lanterns, hearth flames, or glowing mushrooms.
5. **Tactile Overhangs & Fabrics:** Striped awnings, curtains, banners, or mossy eaves casting layered shadow depth.
6. **Projecting 3D Depth:** Wrought-iron balconies, corbels, stepping stones, or `sculptedTrees3D.js` flower boxes protruding into light.
7. **Rich Silhouette Crown:** Pitched terracotta/slate roofs + dormers/chimneys, or multi-tiered botanical canopies against the sky.

## 3. Jewel-Tone Chiaroscuro Lighting
- **Warm-vs-Cool Contrast:** Pair cool sapphire/sky fill with warm amber practicals (`2700K–3300K`) + animated `SpotLight.map` Gobo (`canopy`|`window`). Avoid flat washed-out midday beige.
- **Satin Floor Sheen:** Subtle specular response on marble (`roughness 0.56`), damp cobbles, or worn timber reflects practicals across the ground.
- **One Mood Per Scene (`ERR-58`):** Dedicated `createStudioShell` per mood (`interiorSeal: true` indoors; exact 7 keys in [`API_CONTRACTS.md`](./API_CONTRACTS.md)).

## 4. 3-Tier Depth & Clean Visual Focus
- **FG / MG / BG Layering:** Blurred foreground elements (`FG`), grounded heroes (`MG`, eyeline `y ≈ 0.42–0.45`), and warm illuminated backdrops (`BG`, opaque-depth `BokehPass` `aperture: 0.00018, maxblur: 0.0052`).
- **Clean Frames:** Show story HUD signifiers cleanly ONLY on focus characters during key beats -- never cluttered over background crowds or clipped by borders.

## 5. 1-Zone Look-Lock First
1. `scaffoldProject.mjs` (`--starter=universal`) -> build **ONE** hero zone (`<= 12s`) first.
2. Run `studioRender.mjs --profile draft --audit-only --proof-sheet qa/proof_sheet.png` + `preflightGate.mjs` (`EXIT 0`).
3. Verify look, lighting, scale, trees, mouths, and grips via `Model: "flash"` QA Critic (and user sign-off) BEFORE scaling to remaining acts!
