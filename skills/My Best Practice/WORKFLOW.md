# Step-by-Step World-Building Execution Workflow (`Stages 0 -> 5`)

Follow this exact engineering sequence whenever building a new 3D environment with **`My Best Practice`**.
This workflow produces **pure, cinema-grade 3D worlds** (architecture, terrain, flora, water, props, materials, lighting, atmosphere, and post-processing) with **zero character rigs, zero character animation, and zero camera choreography**.

---

## Stage 0 — Biome Identity Lock & Architecture Plan (Mandatory Pre-Code Gate)

Before creating a single Three.js mesh, write out a **Biome Spec Card** in your plan or scene file header:

```markdown
### BIOME SPEC CARD
- Target Biome: <e.g., Golden Desert Oasis & Sandstone Caravanserai>
- Reference Reuse Check: <NONE — build 100% native from core/ | OR adapt reference-biomes/coastal-village/ ONLY if biome is Mediterranean coastal village>
- Single Lighting Mood: <e.g., desert_golden_dunes>
- Light Gobo Style: <canopy | palm_fronds | window | archway>
- Ground Elevation Formula getGroundY(x,z): <e.g., wind-carved dunes flanking a recessed turquoise oasis basin>
- Native Material Palette (4-6 materials): <wind-rippled golden sand, sun-baked ochre adobe, weathered cedar beams, indigo/crimson woven tent wool, hammered brass>
- Native Botanical / Geological Elements: <createDesertPalmTree3D, createSculptedCactus3D, sculpted sandstone boulders, oasis reeds>
- 360° Horizon Closure: <layered distant sand dunes + sunlit mesa silhouettes — zero empty void>
- Macro Landmarks (3-5): <sandstone archway gate, central oasis pool, shaded merchant pavilion, watchtower ruin>
- Meso Hero Props (6-10): <nomad canvas tents w/ ropes & poles, low brass tea tables, carpet stacks, ceramic water amphorae, timber well pulley, hanging brass lanterns>
- Micro Grounding Clutter (10+): <sandstone pebbles, scrub grass tufts, woven floor cushions, spice bowls, coiled ropes, palm frond litter, lantern pedestals, clay jugs>
```

### Hard Anti-Copy-Paste Rule
- **NEVER** import `reference-biomes/coastal-village/` into a desert, snow mountain, jungle, modern city, sci-fi base, or canyon scene!
- **ONLY** import `core/*` in every biome; treat `reference-biomes/` purely as architectural *craftsmanship references* showing the minimum density, beveling, window depth, and prop richness expected in your own biome-native builders.

---

## Stage 1 — Initialize the Clean Cinema Shell & Grounding Contract

Create your scene entry point using `core/environmentShell.js` and `core/universalBiomeKit.js`:

```js
import * as THREE from 'three';
import { createEnvironmentShell } from './core/environmentShell.js';
import { createBiomeWorld, createGroundedTerrainMesh } from './core/universalBiomeKit.js';

const shell = createEnvironmentShell({
  profileId: 'draft_1080p30',     // Switch to 'master_2k60' for final 2K look-dev/export
  mood: 'desert_golden_dunes',    // Pick ONE dedicated mood matching your biome!
  goboStyle: 'palm_fronds',       // 'canopy' | 'palm_fronds' | 'window' | 'archway'
  goboTarget: [0, 0.4, -2],
  shadowExtent: 34,
});

const { scene, lighting, mats, ambientLife } = shell;

// Deterministic elevation contract shared by EVERY asset in the world
const world = createBiomeWorld({
  pathCenterXFn: (z) => Math.sin(z * 0.11) * 1.8,
  pathHalfWidth: 2.4,
  groundFn: (x, z) => {
    const dune = Math.sin(x * 0.12 + z * 0.08) * 1.15 + Math.cos(x * 0.07 - z * 0.14) * 0.75;
    const oasisDist = Math.hypot(x - 0, z + 10);
    const basin = oasisDist < 9.0 ? -1.45 * Math.pow(1 - oasisDist / 9.0, 1.8) : 0;
    return dune * Math.min(1, oasisDist / 10.0) + basin;
  },
});

// Displaced, vertex-colored tactile terrain with custom biome coloration
const terrain = createGroundedTerrainMesh(world, {
  width: 140,
  depth: 140,
  segsX: 120,
  segsZ: 120,
  colorFn: (x, z, y, dPath, noise) => {
    // Example: sunlit golden crests, warm ochre troughs, damp dark sand near oasis edge
    const c = new THREE.Color(0xdba868);
    c.lerp(new THREE.Color(0xb87a42), Math.max(0, Math.min(1, (0.6 - y) * 0.45)) * 0.55);
    c.lerp(new THREE.Color(0xecc68a), noise * 0.25);
    if (y < -0.25) c.lerp(new THREE.Color(0x7c5a38), 0.72); // wet oasis shoreline sand
    return c;
  },
});
scene.add(terrain);
```

### Grounding Checklist for Stage 1
1. Every placed structure/tree/rock/lantern queries `const gy = world.getGroundY(x, z)`.
2. Embed foundations slightly (`gy - 0.06` to `gy - 0.12`) on sloped terrain so corners never reveal an air gap underneath (`ENV-01`).
3. Before placing large props/trees, call `world.isSpotOccupied(x, z, radius)` and after placing call `world.registerObstacle({ id, x, z, radius, yMin, yMax })` (`ENV-02`).

---

## Stage 2 — Tactile PBR Materials & Chamfered Craftsmanship

Use `mats` from `createTactileMaterialPack(seed)` (`core/tactileDioramaKit.js`):
- **Architectural & Hard Surfaces:** `makePlasterMat`, `makeStoneMat`, `makeAdobeMudbrickMat`, `makeTimberMat`, `makeTerracottaMat`, `makeMarbleMat`, `makeWroughtIronMat`, `makeBrassMat`.
- **Natural Surfaces:** `makeSandMat`, `makeSnowMat`, `makeFeltFoliageMat`.
- **Craft Rules:**
  1. **Chamfered Edges Everywhere (`createChamferedBlockGeo`):** Note that `createChamferedBlockGeo(w, h, d, bevel)` rests with its bottom at **`y = 0`**! Wrap it with `boxC(w, h, d, bevel)` (translating `-h/2`) if you prefer centered placement, or place directly at `y = floorY` without adding `+h/2` (`ENV-03`).
  2. **Baked Contact Grounding (`applyVerticalAOGradient`):** Call `applyVerticalAOGradient(geo, { baseHex: 0xffffff, aoBottomHex: 0x766454, aoHeight: 1.6 })` on building bodies, cliffs, columns, and stone walls — and ALWAYS pass `{ vertexColors: true }` to the material (`ENV-04`).
  3. **Organic Silhouettes (`sculptOrganicGeo`):** Displace rocks, cliffs, mudbrick arches, pottery, pillows, quilts, and hillocks using `sculptOrganicGeo(geo, amp, freq, seed)` so no organic object looks CAD-sterile.
  4. **Proper Texture Density (`ENV-05`):** Never stretch a single texture across long curbs (`48u`), roads, or giant walls. Build individual beveled curb blocks or clone textures with proportional `tex.repeat.set(length / tileMeters, width / tileMeters)`.
  5. **Intel Arc / WebGL Shader Budget (`ENV-14`):** Stick to `MeshStandardMaterial` across architecture/props (reserve `MeshPhysicalMaterial` for `<= 4` small hero glass/water-cup accents to avoid GPU shader compilation stalls).

---

## Stage 3 — 3-Tier Set Dressing (Macro / Meso / Micro) & True 3D Flora

Apply the **3-Tier Asset Density Law** to EVERY vista so `< 25%` of any surface is bare:

### Tier 1: Macro (Architecture, Terrain Landmarks & 360° Closure)
- **No Blank Faces (`ENV-12`):** Every building/ruin/wall visible from ANY angle — including side alleys, stairway flanks, and background structures — must receive full trim: foundation plinth, corner quoins/pilasters, recessed 3D windows or arched alcoves (minimum `0.14u` recess depth!), lintels/sills, cornices/parapets, and overhanging pitched/domed/timbered roofs.
- **No Empty Horizon (`ENV-11`):** Surround the active playspace 360° with receding mid-distance landmarks + soft organic hills/dunes/cliffs/treelines (NEVER sharp pointy `ConeGeometry` pyramid spikes!).
- **Real 3D Window Views for Interiors (`ENV-13`):** Never paste a flat painting behind an interior window! Build actual 3D exterior geometry (ocean, dunes, trees, neighboring roofs, sky) outside the opening so depth parallax and sunlight look real.

### Tier 2: Meso (Hero Storytelling Props — 3 to 5 per Vista)
- Detail **even basic objects**:
  - **Table:** Chamfered tabletop + recessed apron + 4 tapered legs + cross-stretchers + cloth runner/dishware.
  - **Chair/Bench:** Slatted seat + backrest rails + carved/forged armrests + feet pads.
  - **Doorway:** Stone threshold step + molded frame + recessed stiles/rails + forged iron strap hinges + brass handle/knocker + glowing transom.
  - **Stall / Tent:** Timber poles + draped double-sided striped/woven canopy + tension ropes/stakes + interior crates/rugs/lanterns.

### Tier 3: Micro (Lived-in Grounding Clutter)
- Cluster micro elements around seams (where walls meet ground, around tree trunks, on tabletops, along curbs/paths):
  - Pebbles, fallen leaves/fronds, grass/scrub blades (`InstancedMesh`), clay amphorae, coiled ropes, books, spice bowls, baskets, hanging lanterns, chalkboards, rugs (`height >= 0.032u` to prevent Z-fighting per `ENV-15`!), cushions, tools.

### True 3D Sculpted Botanical Foliage (`core/sculptedTrees3D.js`)
- **NEVER** use `SphereGeometry` or `IcosahedronGeometry` green blobs for trees, bushes, hedges, or flowerboxes (`ENV-06`).
- **NEVER** use giant unshaded `0.50u` flat planes for leaves (`ENV-06`).
- **ALWAYS** use `core/sculptedTrees3D.js` (`createStorybookStreetTree3D`, `createPottedOliveTree3D`, `createPottedCypress3D`, `createSculptedFlowerBox3D`, `createDesertPalmTree3D`, `createSculptedCactus3D`) or build new biome-native flora using the exact same technique: `CatmullRomCurve3` tapered branches + `InstancedMesh` small curved 3D leaf/frond/needle blades with vein bump maps and inner-crown AO darkening.

---

## Stage 4 — Dedicated Cinema Lighting, Gobos, Post-Processing & Ambient Life

1. **Single-Mood Isolation (`ENV-08`):** Each distinct location/time-of-day (e.g., Daytime Exterior vs Nighttime Courtyard vs Warm Interior) MUST have its own dedicated `createEnvironmentShell({ mood })` instance. NEVER fake an interior by hiding exterior groups under a daylight/night sky dome and changing `sunLight.color`!
2. **Calibrated Mood Selection (`core/lightingAndSkyV6.js`):**
   - `golden_village` — Warm Mediterranean golden dawn/afternoon with cobalt sky & crisp cool shadows.
   - `morning_sunlit` — Crisp sunlit coastal/meadow morning with vivid azure sky.
   - `desert_golden_dunes` — Sculptural warm sandstone sun key + cool violet-indigo desert shadows + deep cerulean sky.
   - `alpine_crisp_snow` — Luminous high-altitude sunlight + vibrant cobalt-blue snow shadows.
   - `cozy_hearth_interior` — Intimate amber-lit indoor room/workshop with soft cool window fill.
   - `moonlit_sapphire_courtyard` — Silvery-sapphire nocturnal moonlight (zero muddy yellow cast!) + warm practical lanterns.
   - `twilight_lanterns` — Blue-hour dusk sky + glowing street/village lanterns.
   - `crimson_dawn` — Dramatic warm terracotta sunrise raking shadows.
   - `stormy_rain` — Moody overcast slate sky + rain sheen highlights.
3. **Practical Lights (`ENV-16`):** Keep non-flame `PointLight` sources `>= 2.5u–3.5u` away from flat walls (or use low intensity with `decay = 2`) to prevent blown-out orange hotspots.
4. **Isolated `atmosScene` (`ENV-10`):** Add ALL volumetric sun shafts (`createSunlitAtmosphereV6`), bokeh dust motes (`nearExcludeDist >= 2.0u`), chimney smoke (`createChimneySmokePuffs`), fireflies (`createForestFirefliesAtmos`), and sky stars/moons strictly to `lighting.atmosScene` — NEVER to `scene`!
5. **Ambient World Life (`core/ambientLifeV6.js`):** Register swaying trees/banners/hanging lamps with `ambientLife.registerSway(...)` and warm lanterns/torches with `ambientLife.registerFlicker(...)` so the environment breathes organically.

---

## Stage 5 — Mandatory Preflight CLI & Multi-Angle Look-Dev Audit

Never deliver an environment without passing BOTH gates:

### Gate A — Automated Static Compliance Check (`EXIT 0` Mandatory)
```bash
node "<path-to-My-Best-Practice>/scripts/envPreflightCheck.mjs" --project <project-dir> --biome <target-biome>
```
Checks automatically:
- Uses `setupTactileLightingV6` / `createEnvironmentShell` + `createTactileMaterialPack` + `BokehPass` + `FilmicGradeShader`.
- **0** `AmbientLight` injections.
- **0** `SphereGeometry` blob trees/bushes/flowerboxes.
- **0** multi-zone `root.visible` + `sunLight.color` lighting hacks.
- **0** `applyVerticalAOGradient` calls missing `{ vertexColors: true }`.
- **0** illegal imports from `reference-biomes/coastal-village` when `--biome` is not `village`/`coastal`/`harbor`/`town`.

### Gate B — Multi-Angle Static Look-Dev Inspection (6–8 Views)
Use `shell.setStaticView(pos, target, focalMm, focusDist)` + `shell.renderFrame()` to capture static PNG/JPG stills from:
1. **Establishing Hero Vista** (checks composition, 3-plane depth, lighting chiaroscuro, sky/horizon harmony).
2. **Low Ground-Seam Macro** (checks foundation contact, zero floating/sunken props, sidewalk/curb/dune texture fidelity, zero Z-fighting).
3. **Architecture & Prop Detail Close-Up** (checks chamfered bevels, recessed windows, prop richness, no blank walls).
4. **Foliage & Water Close-Up** (checks true 3D leaves/fronds, zero blobs/paddles, clean wave-to-shore contact).
5. **Opposite 180° Reverse Vista** (checks 360° closure — zero empty void or unpainted rear facades!).
6. **Elevated 3/4 Overview** (checks overall density, zero bare dead zones, zero interpenetrating structures/trees).

Fix **every** visual defect before finalizing!
