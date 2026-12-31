# Environment & Graphics Anti-Regression Registry (`ENV-01` .. `ENV-18`)

> **Pure Environment, World-Building, Material, Foliage, Water & Lighting Guardrails.**
> Every rule below is distilled from real visual defects encountered and solved across production 3D worlds.
> *(Intentionally contains ZERO character, animation, or camera-choreography rules.)*

---

## I. Grounding, Spatial Overlap & Geometry Craft

### [ENV-01] Floating or Sunken Foundations & Props
- **Bug:** Placing buildings, trees, boulders, stairs, or furniture at hardcoded `y = 0` on sloped or undulating terrain causes corners to float in midair or props to sink halfway underground.
- **Mandatory Fix:** Share a single deterministic `world.getGroundY(x, z)` (`core/universalBiomeKit.js`) across terrain and EVERY placed asset. Seat foundations cleanly (`y = world.getGroundY(x, z) - 0.06..0.12` on sloped ground; exact `floorY` on flat pavements/decks).

### [ENV-02] Interpenetrating Buildings, Stairs, Trees & Props
- **Bug:** Placing flanking houses, stairways, trees, buoys, or streetlamps without spatial clearance checks causes walls to intersect staircases, foliage to poke through walls, or buoys to spawn inside beaches.
- **Mandatory Fix:** Register every solid footprint in `world.obstacles` and check `world.isSpotOccupied(x, z, clearanceRadius)` before placement. Keep streetlamps pulled well inside sidewalks away from curb edges.

### [ENV-03] `createChamferedBlockGeo` Bottom-Pivot Offset Trap
- **Bug:** `createChamferedBlockGeo(w, h, d, bevel)` builds geometry with its base resting at **`y = 0`**. Adding `+h / 2` elevates doors, crates, walls, and tables into midair!
- **Mandatory Fix:** Either place `createChamferedBlockGeo` meshes directly at `y = surfaceY`, OR use a centered helper `boxC(w, h, d, bevel)` that explicitly calls `geo.translate(0, -h * 0.5, 0)`.

### [ENV-04] Calling `applyVerticalAOGradient` Without `{ vertexColors: true }`
- **Bug:** Baking grounding crevice occlusion via `applyVerticalAOGradient(geo, ...)` has zero visual effect (or produces washed-out flat walls) if the material omits `vertexColors: true`.
- **Mandatory Fix:** Whenever a geometry calls `applyVerticalAOGradient`, ALWAYS pass `{ vertexColors: true }` to `mats.makePlasterMat / makeStoneMat / makeAdobeMudbrickMat / makeMarbleMat`.

### [ENV-05] Stretched Single-Slab Curb/Wall UVs & Blocky Ground Noise
- **Bug:** Stretching one box + texture across a `48u` street curb or giant wall turns stone textures into smeary horizontal stripes; painting random `ctx.fillRect` squares onto terrain roughness maps creates ugly Minecraft pixels up close.
- **Mandatory Fix:** Construct long curbs/parapets from individual beveled stone blocks (or match `tex.repeat` to real meters), and generate terrain roughness/bump maps exclusively with soft overlapping **`ctx.createRadialGradient`** dabs (`createGroundedTerrainMesh`).

---

## II. Botanical Foliage & Natural Water

### [ENV-06] Sphere-Blob Trees/Bushes & Giant Flat `0.50u` Leaf Paddles (HARD BAN!)
- **Bug:** Building trees, cypresses, hedges, or flowerboxes out of stacked `SphereGeometry` / `IcosahedronGeometry` balls makes the world look like crude plastic toys; oversized unshaded `0.50u` leaf planes look like giant cardboard paddles.
- **Mandatory Fix:** Use **`core/sculptedTrees3D.js`** (`createStorybookStreetTree3D`, `createPottedOliveTree3D`, `createPottedCypress3D`, `createSculptedFlowerBox3D`, `createDesertPalmTree3D`, `createSculptedCactus3D`) or follow the exact same pattern: tapered `CatmullRomCurve3` trunks/branches + `InstancedMesh` small curved 3D leaf/frond/needle blades with vein bump maps and inner-crown AO darkening. Enforced by `scripts/envPreflightCheck.mjs` (`EXIT 1` on violation!).

### [ENV-07] Ocean/Water Waves Clipping Through Islands, Beaches & Piers
- **Bug:** Running an undamped wave shader across the entire ocean causes water crests to slice upward through sandy islands, rocks, piers, and floating boat hulls.
- **Mandatory Fix:** Use `createGorgeousTactileOcean` (`core/oceanAndCoastalKit.js`), pass all landmass footprints in `islandZones: [[cx, cz, radius], ...]` so waves smoothly damp to `0.04u` + shoreline surf foam, keep decks/piers strictly above maximum wave crests (`PIER_Y >= OCEAN_Y + 2.0u`), and drive floating vessels with the shared analytical `evaluateWaveHeight(x, z, t)` & `evaluateWaveNormal(x, z, t)`.

---

## III. Lighting, Gobos, Atmosphere & Post-Processing

### [ENV-08] Multi-Zone Lighting Leak (`root.visible` Switching Under One Lighting Rig)
- **Bug:** Placing an outdoor daytime street, a moonlit night harbor, and a cozy warm interior inside ONE `setupTactileLightingV6` scene and toggling `root.visible` while patching `sunLight.color` causes blue night fog and exterior PMREM softbox reflections to bleed into cozy interiors (and vice versa!).
- **Mandatory Fix:** Every distinct environment/time-of-day MUST own its own dedicated `createEnvironmentShell({ mood })` instance (`lightingAndSkyV6.js`). Enforced by `scripts/envPreflightCheck.mjs` (`EXIT 1` on violation!).

### [ENV-09] HDR Negative-Channel Inversion (Grading Before `OutputPass`)
- **Bug:** Applying a filmic S-curve (`col * col * (3.0 - 2.0 * col)`) or split-tone shader BEFORE `OutputPass` (`ACESFilmicToneMapping`) on unclamped linear HDR values (`> 1.5`) inverts red channels into electric cyan/blue artifacts over warm windows and lanterns!
- **Mandatory Fix:** Always keep **`OutputPass` strictly BEFORE `FilmicGradeShader`**, and clamp `col = clamp(col, 0.0, 1.0)` inside the grading shader (automatically guaranteed by `core/environmentShell.js`).

### [ENV-10] Transparent Atmosphere Inside `GTAOPass` (`Dark Floating Squares`)
- **Bug:** Adding `THREE.Sprite` dust motes, volumetric sun-shaft planes, chimney smoke puffs, or fireflies to the main `scene` causes `GTAOPass` to treat their bounding quads as solid depth blockers and stamp dark floating squares into the sky and walls!
- **Mandatory Fix:** Add ALL transparent atmospheric elements strictly to **`lighting.atmosScene`**, which renders AFTER `GTAOPass` (`clear = false, clearDepth = false`) and BEFORE `BokehPass` / `UnrealBloomPass` / `OutputPass`. Also enforce `nearExcludeDist >= 2.0u` on airborne particles so no speck/mote bloats directly on the lens.

---

## IV. Composition Density, Architecture & Horizon Closure

### [ENV-11] Exposed Diorama Edges & Sharp Cone Horizon Spikes
- **Bug:** Leaving the perimeter of the ground plane open exposes an empty sky void; filling the distant horizon with sharp pointy `ConeGeometry` pyramids looks artificial and amateurish.
- **Mandatory Fix:** Seal all 360° around the playspace with organic undulating hills/dunes/cliffs/layered treeline ridges (`SphereGeometry` dome hills or `sculptOrganicGeo` ridges + layered silhouettes) harmonized with `scene.fog`.

### [ENV-12] Blank Un-Detailed Walls, Side Facades & Empty Walkways (`> 25%` Bare Area)
- **Bug:** Polishing only one hero storefront while leaving neighboring houses, stairway-facing side walls, harbor warehouses, or long sidewalks completely blank destroys cinematic immersion immediately.
- **Mandatory Fix:** Generalize architectural trim across **EVERY** visible building and side wall (plinth, quoins, recessed 3D windows with shutters/sills/lintels, overhanging roofs, cornices). Dress every walkway/ground expanse with 3-tier Macro/Meso/Micro storytelling props and cast a **Light Gobo** (`SpotLight.map`, `decay = 0`) across open ground planes.

### [ENV-13] Flat Painted Image Behind Interior Windows
- **Bug:** Placing a flat painted sky/ocean plane right behind an interior window looks like a cardboard poster with zero depth.
- **Mandatory Fix:** Construct a real 3D exterior diorama outside every interior window (real animated water/terrain, sculpted trees/dunes, distant landmarks, sky dome) with proper exterior depth.

---

## V. Shaders, Materials, Text & Anti-Copy-Paste Hygiene

### [ENV-14] GPU Shader Compilation Stalls (`MeshPhysicalMaterial` Overuse)
- **Bug:** Assigning `MeshPhysicalMaterial + clearcoat` to dozens of repeated architectural trims or props stalls WebGL2/D3D11 shader compilation on integrated/Intel Arc GPUs.
- **Mandatory Fix:** Standardize on `MeshStandardMaterial` across `createTactileMaterialPack` (using procedural normal + roughness maps for tactile sheen) and restrict `MeshPhysicalMaterial` strictly to `<= 4` small glass accents.

### [ENV-15] Coplanar Z-Fighting Flicker (Rugs, Puddles, Quilts, Signage)
- **Bug:** Placing flat `PlaneGeometry` rugs, puddles, quilts, or sign faces at the exact same Y/Z coordinate as floors, mattresses, or walls causes severe shimmering/flickering (`Z-fighting`).
- **Mandatory Fix:** Give rugs/blankets real 3D thickness (`>= 0.032u`) or lift planar decals cleanly by `+0.015u..+0.025u` with `polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4`, and enforce non-overlapping footprints on puddles (`dist >= (r1 + r2) * 1.04`).

### [ENV-16] Blown-Out `PointLight` Hotspots & Flat `AmbientLight` Wash
- **Bug:** Using `THREE.AmbientLight` flattens all shadow relief into muddy gray; placing strong `PointLight` orbs within `< 1.0u` of flat walls burns harsh circular orange spots onto plaster or wood.
- **Mandatory Fix:** **ZERO `AmbientLight`** (use mood-capped `HemisphereLight 0.18–0.40` + PMREM softbox IBL + warm/cool directional split). Keep strong non-flame `PointLight` bulbs `>= 2.5u–3.5u` from flat surfaces (or calibrate low localized `decay = 2` intensity).

### [ENV-17] Broken RTL Arabic Signage & Over-Exposed White Paper/Plaster
- **Bug:** Rendering Arabic text onto Canvas without `ctx.direction = 'rtl'` disconnects letters; using pure `#ffffff` plaster/sidewalk/parchment clips to blown-out white under ACESFilmic + warm lights.
- **Mandatory Fix:** Use `core/signTextureKit.js` (`ctx.direction = 'rtl'` for Arabic, warm antique parchment `#e4d3b2` instead of `#ffffff`, and weathered sandstone/cream `#dfd2bc` instead of pure white sidewalks).

### [ENV-18] Biome Copy-Paste Contamination (Pasting Village Buildings Into Non-Village Biomes!)
- **Bug:** Importing `reference-biomes/coastal-village/` into a Desert, Snow Mountain, Canyon, Jungle, or Sci-Fi prompt drops European coastal shops into unrelated worlds.
- **Mandatory Fix:** Lock the target biome in Stage 0 BEFORE coding. Import ONLY `core/*` for non-village biomes and verify via `node scripts/envPreflightCheck.mjs --project <dir> --biome <target-biome>` (`EXIT 0`).
