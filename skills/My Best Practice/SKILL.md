---
name: my-best-practice
description: >-
  Biome-agnostic 3D Environment, World-Building & Tactile Cinema Graphics Workflow (Three.js r175 WebGL2).
  Pure environment craft ONLY — strictly excludes characters, character animation, and camera choreography.
  Guides any AI agent through a 6-stage workflow (Biome Identity Lock -> Grounded Terrain -> Tactile PBR &
  Chamfered Craft -> 3-Tier Macro/Meso/Micro Dressing & True 3D Flora -> Dedicated Single-Mood Cinema Lighting,
  Gobos, GTAO, Opaque Bokeh & Filmic Grade -> Static Preflight & Multi-Angle Look-Dev Verification) so the agent
  crafts ANY requested biome (Desert, Forest, Village, Island, Snow, City, Canyon, Interior) at the same cinema
  fidelity without ever copy-pasting unrelated village buildings.
---

# My Best Practice — Biome-Agnostic 3D World & Cinema Graphics Workflow

> **Scope Boundary (STRICT):**
> This skill/repository folder contains **ONLY 3D Environment Design, Architecture, Terrain, Botanical Foliage, Tactile PBR Materials, Cinema Lighting, Atmosphere, and Post-Processing**.
> It **intentionally excludes** characters, puppets, character animation, and camera choreography rigs. Use your own preferred character/camera pipeline separately on top of the worlds built here.

---

## Core Philosophy: Reuse the Graphics Engine & Craft Workflow — NEVER Copy-Paste Unrelated Worlds!

When a user asks you to build an environment using **`My Best Practice`**, you MUST match the **graphics fidelity, lighting richness, material craftsmanship, 3-tier detail density, and zero-empty-space discipline** of our reference worlds — while keeping **100% native identity** for whatever biome the user asked for:

| User's Requested Biome | What to Import from `core/` | What to Do with `reference-biomes/` |
| :--- | :--- | :--- |
| **Desert / Oasis / Sandstone Ruins** | **ALL `core/*` modules** (`desert_golden_dunes` mood, `makeSandMat`, `makeAdobeMudbrickMat`, `createDesertPalmTree3D`, `createSculptedCactus3D`) | **DO NOT TOUCH `coastal-village/`!** Build 100% native dunes, adobe/sandstone architecture, nomad tents, oasis water & palms. |
| **Alpine Snow / Mountain Peak** | **ALL `core/*` modules** (`alpine_crisp_snow` mood, `makeSnowMat`, `createStorybookStreetTree3D('pine')`) | **DO NOT TOUCH `coastal-village/`!** Build 100% native snow ridges, timber chalets/stone ruins, frozen pines & snow drifts. |
| **Temperate / Enchanted Forest** | **ALL `core/*` modules** (`moonlit_sapphire_courtyard` or `morning_sunlit`, `createGroundedTerrainMesh`, `sculptedTrees3D.js`) | May optionally study/adapt `reference-biomes/forest/forestWorld.js`. |
| **Mediterranean Coastal Village / Harbor** | **ALL `core/*` modules** (`golden_village` / `morning_sunlit`, `oceanAndCoastalKit.js`) | **OK to reuse/adapt** `reference-biomes/coastal-village/`! |
| **Cozy Cottage Interior / Cluttered Workshop** | **ALL `core/*` modules** (`cozy_hearth_interior`, `tactileDioramaKit.js`) | **OK to study/adapt** `reference-biomes/interiors/interiorsWorld.js` (always keep real 3D exterior outside windows!). |
| **Island / Urban City / Canyon / Jungle / Sci-Fi / Any Other Biome** | **ALL `core/*` modules** + closest calibrated mood & procedural textures | **DO NOT copy buildings from `coastal-village/`!** Follow [biomes/BIOME_PLAYBOOK.md](./biomes/BIOME_PLAYBOOK.md) + Stages 0–5 below. |

---

## Mandatory 6-Stage Agent Workflow (Execute in Strict Order)

Read [WORKFLOW.md](./WORKFLOW.md) for full implementation recipes and code patterns, [biomes/BIOME_PLAYBOOK.md](./biomes/BIOME_PLAYBOOK.md) for 8 complete biome recipes, and [references/ENVIRONMENT_ANTI_REGRESSION.md](./references/ENVIRONMENT_ANTI_REGRESSION.md) before writing code.

### Stage 0 — Biome Identity Lock (Before Writing Any Code)
Write a concise **Biome Spec Card** (see `WORKFLOW.md`) committing to:
1. **Target Biome & Native Architecture/Geology** (never defaulting to Mediterranean plaster houses unless the prompt asks for a coastal village!).
2. **Native Palette & Material Mix** (e.g. wind-rippled ochre sand + sun-baked adobe + hammered brass + woven indigo tent cloth for a Desert).
3. **Single Dedicated Lighting Mood** from `core/lightingAndSkyV6.js` + matching Light Gobo (`canopy`, `palm_fronds`, `window`, or `archway`).
4. **360° Horizon Closure Plan** (dunes, mountain ridges, forest treeline, ocean + headlands, or canyon rims — ZERO floating diorama edges!).
5. **3-Tier Set-Dressing List** (Macro landmarks, 5+ Meso hero anchors, 10+ Micro grounding clutter types).

### Stage 1 — Mathematical Grounding & Sculpted Terrain (`core/universalBiomeKit.js`)
- Define one deterministic `groundFn(x, z)` shared by **every** building, boulder, tree, lantern, rug, crate, and prop -> **`0.00 cm` floating or sunken bases** (`ENV-01`).
- Build terrain with `createGroundedTerrainMesh(world, { colorFn, ... })` using displaced vertices + radial organic roughness/bump maps (NEVER a flat single-color `PlaneGeometry` and NEVER blocky pixel noise!).
- Register every solid obstacle in `world.obstacles` and verify spatial clearances with `world.isSpotOccupied(x, z, radius)` so zero trees, rocks, stairs, or walls ever interpenetrate (`ENV-02`).

### Stage 2 — Tactile PBR Materials & Chamfered Craft (`core/tactileDioramaKit.js`)
- Use `createTactileMaterialPack(seed)` (`makePlasterMat`, `makeStoneMat`, `makeTimberMat`, `makeTerracottaMat`, `makeMarbleMat`, `makeSandMat`, `makeSnowMat`, `makeAdobeMudbrickMat`, `makeFeltFoliageMat`, `makeWroughtIronMat`, `makeBrassMat`).
- **Every hard structural edge** uses `createChamferedBlockGeo(w, h, d, bevel)` so rim lighting catches soft tactile highlights (ZERO razor-sharp primitive `BoxGeometry`!).
- **Every organic asset** (rocks, dunes, cliffs, pottery, cushions, quilts, foliage) uses `sculptOrganicGeo(...)` + `computeVertexNormals()`.
- **Every large vertical wall/cliff/plinth** uses `applyVerticalAOGradient(geo, ...)` WITH `{ vertexColors: true }` on its material (`ENV-04`).
- **Zero Stretched UVs (`ENV-05`):** Never stretch one texture across a long `48u` curb or wall — build modular beveled stone blocks or scale texture repeats proportionally to world dimensions.

### Stage 3 — 3-Tier Asset Density (Macro / Meso / Micro) & True 3D Flora
- **Macro (Architecture & 360° Enclosure):** Detail **EVERY visible face** of every structure — including side walls, rear facades near stairways, and background buildings (ZERO blank white/beige boxes!). Include recessed 3D frames, lintels, plinths, roof overhangs, trims, and steps.
- **Meso (Storytelling Props):** Detail even basic furniture and props (tables with beveled tops + legs + stretchers; benches with slats + wrought-iron scrolls; doors with recessed panels + iron straps + brass knobs; tents with wooden poles + tension ropes + layered rugs).
- **Micro (Zero Empty Space Law — `< 25%` bare surfaces):** Cluster biome-native micro clutter around wall bases, walkways, corners, and landmarks (pebbles, grass/scrub tufts, pottery, crates, barrels, lanterns, flowerboxes, ropes, rugs, tools, cushions, books).
- **True 3D Botanical Foliage (`core/sculptedTrees3D.js`):** Use tapered forked branches (`CatmullRomCurve3`) + `InstancedMesh` sculpted 3D leaves/fronds/needles (`createStorybookStreetTree3D`, `createPottedOliveTree3D`, `createPottedCypress3D`, `createDesertPalmTree3D`, `createSculptedCactus3D`, `createSculptedFlowerBox3D`). **STRICT BAN on `SphereGeometry` blob trees/bushes and giant `0.50u` flat paddles (`ENV-06`)!**
- **Zero-Clip Water (`core/oceanAndCoastalKit.js`):** When water exists (ocean, oasis, river, lake), share `evaluateWaveHeight(x, z, t)` with floating props and pass `islandZones` so waves attenuate cleanly at shorelines (`ENV-07`).

### Stage 4 — Dedicated Single-Mood Cinema Lighting, Gobos, Post-Processing & Ambient Life
- Initialize every scene with **`core/environmentShell.js`** (`createEnvironmentShell`), which locks the exact proven cinema pipeline:
  1. **ONE dedicated lighting mood per environment/zone (`ENV-08`):** NEVER toggle interior/exterior visibility under one lighting rig!
  2. **Zero `AmbientLight`** + mood-capped `HemisphereLight (0.18–0.40)` + raking `DirectionalLight` Key (`2048×2048 PCFSoftShadowMap`) + Cool Fill + opposite Silhouette Rim + 4-Panel PMREM Miniature Softbox IBL.
  3. **High-Contrast Light Gobo (`SpotLight.map`, `decay = 0`):** Breaks up flat ground and wall planes with living dappled shadows (`canopy`, `palm_fronds`, `window`, `archway`).
  4. **Exact Post-Processing Chain (`ENV-09`, `ENV-10`):**
     `RenderPass(opaque scene)` -> `GTAOPass(halfRes)` -> `RenderPass(atmosScene, clear=false)` -> `BokehPass(opaque depth)` -> `UnrealBloomPass` -> `OutputPass(ACESFilmic + sRGB)` -> `FilmicGradeShader(clamped [0..1])`.
  5. **Isolated `atmosScene`:** Place ALL sun shafts, bokeh dust motes (`nearExcludeDist >= 2.0u`), chimney smoke, sand drift, snow flurries, and fireflies inside `lighting.atmosScene` so `GTAOPass` NEVER stamps dark squares on transparent quads.
  6. **Living Ambient Micro-Motion (`core/ambientLifeV6.js`):** Subtle breeze sway on foliage/banners/hanging lamps + warm lantern flicker + drifting smoke/dust/water ripples.

### Stage 5 — Mandatory Preflight CLI & Multi-Angle Look-Dev Verification
Before declaring any environment finished:
1. Run the static environment compliance gate:
   ```bash
   node "<path-to-My-Best-Practice>/scripts/envPreflightCheck.mjs" --project <your-project-dir> --biome <target-biome>
   ```
   **MUST return `EXIT 0`** (`0` errors).
2. Capture **6–8 static look-dev inspection stills** (hero wide vista, ground/foundation seam macro, architecture & prop detail close-up, foliage/water close-up, opposite 180° reverse view, elevated overview) and inspect EVERY image for:
   - Zero floating or sunken props, zero overlapping meshes, zero blank walls, zero empty walkways, zero texture stretching or Z-fighting, zero sphere-blob flora, rich chiaroscuro lighting contrast, and 100% authentic biome identity.

---

## Directory Map

```text
skills/My Best Practice/
├── SKILL.md                               # This master guide & workflow contract
├── WORKFLOW.md                            # Deep step-by-step Stages 0-5 execution manual
├── biomes/
│   └── BIOME_PLAYBOOK.md                  # Material, lighting, terrain, flora & prop recipes for 8 biomes
├── references/
│   └── ENVIRONMENT_ANTI_REGRESSION.md     # 18 hard-won environment/graphics rules (ENV-01 .. ENV-18)
├── core/                                  # 100% BIOME-AGNOSTIC ENGINE (use in EVERY project!)
│   ├── environmentShell.js                # WebGL2 + lighting + GTAO + atmosScene + Bokeh + Bloom + Output + FilmicGrade
│   ├── tactileDioramaKit.js               # Procedural PBR material factories + chamfer/sculpt/AO geometry helpers
│   ├── lightingAndSkyV6.js                # 9 calibrated single-mood cinema lighting presets + Gobos + Sky + PMREM
│   ├── universalBiomeKit.js               # Shared getGroundY(x,z), obstacle registry, displaced terrain & micro-scatter
│   ├── sculptedTrees3D.js                 # True 3D olive, cypress, oak, maple, pine, flowerbox, desert palm & cactus
│   ├── oceanAndCoastalKit.js              # Zero-clip GLSL water shader + boats, buoys, lighthouse, windmill
│   ├── ambientLifeV6.js                   # Sun shafts, optical bokeh motes, smoke puffs, sway & flicker controller
│   ├── signTextureKit.js                  # Generic RTL Arabic / LTR English wooden sign & parchment textures
│   └── exportProfiles.js                  # Draft 1080p / Master 2K resolution & GTAO profiles
├── reference-biomes/                      # ⚠️ OPTIONAL EXAMPLES ONLY — NEVER force onto other biomes!
│   ├── README.md                          # Strict reuse vs build-native policy
│   ├── coastal-village/                   # Mediterranean coastal town & harbor reference
│   ├── interiors/                         # Cozy bedroom & cluttered workshop interior reference
│   └── forest/                            # Moonlit enchanted forest clearing reference
└── scripts/
    └── envPreflightCheck.mjs              # Mandatory CLI compliance scanner (EXIT 0 required)
```
