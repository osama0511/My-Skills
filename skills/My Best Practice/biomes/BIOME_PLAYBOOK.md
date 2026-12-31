# Biome Adaptation Playbook (`BIOME_PLAYBOOK.md`)

> **Golden Rule:** Every biome shares the **same cinema graphics DNA** (tactile chamfered PBR materials, raking warm/cool lighting + Light Gobos, GTAO + Opaque Bokeh + Filmic Grade, true 3D sculpted flora, grounded displaced terrain, and `< 25%` empty space) — while wearing **100% authentic native architecture, geology, palette, and props**!
> **NEVER** drop Mediterranean coastal buildings into a desert, snow mountain, jungle, canyon, or sci-fi scene.

---

## 1. Golden Desert, Dunes & Oasis (`desert_golden_dunes`)
- **Lighting Mood:** `desert_golden_dunes` (warm sandstone key `0xffd28c`, crisp violet-indigo shadow fill `0x5a72b8`, cerulean desert sky `0x164a8a`, subtle golden aerial haze).
- **Light Gobo:** `palm_fronds` (projects crisp arched palm shadows over sand & adobe walls) or `archway` (for sandstone courtyards).
- **Terrain Formula `getGroundY(x, z)`:**
  - Broad asymmetric wind-carved sand waves (`Math.sin(x * 0.11 + z * 0.07) * 1.4 + Math.cos(x * 0.06 - z * 0.13) * 0.85`), sculpted smoothly down into a shallow recessed basin (`y = -1.35`) where oasis water sits cleanly at `y = -0.55`.
  - Vertex color gradient (`colorFn`): sunlit warm gold on crests (`0xedc684`), rich amber-ochre in troughs (`0xc48044`), damp dark sand collar (`0x7d5836`) around the oasis rim, packed caravan trail (`0xb48c5c`) along `distanceToPath`.
- **Material Mix (`core/tactileDioramaKit.js`):**
  - `makeSandMat(0xe5b974)` (wind-rippled normal + soft silica sparkle roughness)
  - `makeAdobeMudbrickMat(0xd6a472)` (warm earthen plaster with sun-baked straw/brick relief + `applyVerticalAOGradient`)
  - `makeTimberMat(0x6b472c)` (sun-bleached cedar lintels & protruding roof vigas)
  - `makeBrassMat(0xdca23c)` (lanterns, tea trays, water vessels)
  - Woven striped nomadic tent fabric (`0x8e2c24` crimson / `0x1f415e` indigo / `0xe8d5b2` sand)
- **Native 3D Flora (`core/sculptedTrees3D.js`):**
  - `createDesertPalmTree3D` (ringed curved fibrous trunks + arched pinnate 3D fronds + hanging date clusters)
  - `createSculptedCactus3D` (fluted multi-arm saguaro & desert agave clusters)
  - Instanced dry scrub grass & oasis shoreline reeds (ZERO sphere bushes, ZERO European oaks/olives!).
- **3-Tier Set Dressing:**
  - **Macro:** Sun-baked adobe caravanserai walls with protruding timber vigas, scalloped horseshoe/pointed sandstone archways, wind-catcher towers (*badgir*), terraced mudbrick steps, distant sunlit sandstone mesas & sweeping 360° dune ridges.
  - **Meso:** Draped Bedouin/merchant fabric canopies on lashed wooden poles with taut guy-ropes & ground stakes, carved stone oasis well with wooden pulley & rope bucket, woven Persian/kilim floor carpets (`height >= 0.036u`), stacked terracotta spice & water amphorae, carved wooden cargo crates, low hammered-brass tea tables, hanging pierced-brass lanterns.
  - **Micro:** Sculpted sandstone cobbles & desert boulders (`sculptOrganicGeo`), fallen dry palm fronds, scattered desert scrub tufts, ceramic bowls, rolled rugs, leather waterskins, lanterns tucked into wall niches, and golden drifting sand/dust motes in `lighting.atmosScene` (`nearExcludeDist >= 2.2u`).

---

## 2. Enchanted / Temperate Forest & Woodland Clearing (`moonlit_sapphire_courtyard` / `morning_sunlit`)
- **Reference Available:** `reference-biomes/forest/forestWorld.js` (optional study/adaptation).
- **Lighting Mood:** `moonlit_sapphire_courtyard` (nocturnal magical woodland with warm amber lanterns) OR `morning_sunlit` (sun-dappled forest trail with `createSunlitAtmosphereV6` volumetric god-rays).
- **Light Gobo:** `canopy` (crisp leaf-and-branch dappled forest floor!).
- **Terrain Formula `getGroundY(x, z)`:** Smooth rolling woodland trail rising into mossy canyon banks outside `|dPath| > 2.4u`, flattened gently around clearings/cabins.
- **Material Mix:** Mossy displaced terrain (`createGroundedTerrainMesh`), `makeTimberMat(0x523420)`, `makeStoneMat(0x6e787e)`, `makePlasterMat(0xdfd0b4)` (if half-timbered cottage), `makeWroughtIronMat`.
- **Native 3D Flora:** `createStorybookStreetTree3D` (`pine`, `oak`, `maple` — 25–40+ trees in two depth rings for zero sky gaps!) + `buildForestFernsAndGrass` (400+ instanced curved 3D fronds) + `createGlowingMushroomCluster`.
- **3-Tier Set Dressing:**
  - **Macro:** Two-tier sculpted forest canopy walls, winding stepping-stone trail, half-timbered stone-plinth ranger cabin or wooden footbridge, soft rounded misty woodland hills & tiered pine silhouettes sealing 360° (NEVER sharp cone spikes!).
  - **Meso:** Carved timber trail lanterns on crooked brackets (`withPointLight` + gentle `ambientLife.registerFlicker`), mossy fallen logs, sculpted moss boulders (`sculptOrganicGeo`), rustic stone cairns, split-rail wooden fences.
  - **Micro:** Clustered ferns along path margins, mushroom rings beside boulders/logs, pebbles, twigs, hearth chimney smoke + glowing golden fireflies (`createForestFirefliesAtmos`) inside `lighting.atmosScene`.

---

## 3. Mediterranean Coastal Village & Harbor (`golden_village` / `morning_sunlit`)
- **Reference Available:** `reference-biomes/coastal-village/` (safe to reuse/adapt when prompt asks for a coastal village/harbor!).
- **Lighting Mood:** `golden_village` (warm golden dawn with cobalt sky & crisp cool shadows) OR `twilight_lanterns` / `moonlit_sapphire_courtyard` (night harbor).
- **Light Gobo:** `canopy` (sunlit olive-branch shadows across cobblestones & warm plaster).
- **Material Mix:** Weathered warm sandstone/terracotta-inlaid flagstones (NEVER bright white!), individual beveled stone curb blocks (ZERO stretched 48u curbs!), hand-laid rounded cobblestones, warm mottled lime plaster (`makePlasterMat` + `applyVerticalAOGradient`), dark cedar timber (`makeTimberMat`), terracotta barrel tiles (`makeTerracottaMat`), wrought iron & brass.
- **Native 3D Flora:** `createPottedOliveTree3D`, `createPottedCypress3D`, `createSculptedFlowerBox3D`, climbing bougainvillea vines (`createClimbingBougainvilleaVine`) — planted inside carved octagonal stone tree wells (not cheap orange plastic tubs).
- **3-Tier Set Dressing:**
  - **Macro:** Full architectural craft on EVERY building face (recessed 3D mullioned windows + louvered shutters + stone corbels, paneled doors + glowing transoms + stone thresholds, corner quoins, stringcourse cornices, copper downspouts, balconies, tiled roofs), terraced hillside stone stairway, timber harbor pier (`PIER_Y >= OCEAN_Y + 2.0u`), coastal headlands sealing 360°.
  - **Meso:** Multi-tier sculpted town fountain, café bistro tables & chairs with striped awnings, wrought-iron street benches, vintage bicycles, chalkboard A-frames, market produce crates, hooped barrels, timber harbor crane, moored handcrafted sailboats (`createHandcraftedSailboat`), boathouse with Z-braced barn doors.
  - **Micro:** Inset iron streetlamps set well back from curb edges, draped curved laundry lines, ceramic amphora clusters, coiled harbor ropes, forged iron anchors, lobster traps, strapped lifebuoys, chimney smoke & sunlit dust motes in `atmosScene`.

---

## 4. Tropical / Lighthouse Island & Zero-Clip Ocean (`morning_sunlit` / `golden_village`)
- **Reference Available:** `createLivingLighthouseIsland` in `reference-biomes/coastal-village/foliageAndIslandKit.js` + `core/oceanAndCoastalKit.js`.
- **Lighting Mood:** `morning_sunlit` (bright turquoise-to-sapphire ocean contrast) or `crimson_dawn`.
- **Light Gobo:** `palm_fronds` (tropical island) or `canopy` (Mediterranean island).
- **Water Integration (CRITICAL):**
  - Build ocean with `createGorgeousTactileOcean({ yLevel, islandZones: [[cx, cz, radius], ...] })` so waves gently damp to `0.04u` + white surf foam around beaches — **0% water clipping through sand or rocks!**
  - Synchronize moored boats & rocking buoys with `evaluateWaveHeight(x, z, t)` & `evaluateWaveNormal(x, z, t)`.
- **3-Tier Set Dressing:**
  - **Macro:** Sculpted multi-tier rocky cliffs (`sculptOrganicGeo` — NEVER a single bare sphere/cone rock!), curved wet-to-dry sandy beach apron, striped coastal lighthouse with glowing Fresnel lens OR thatched stilted lagoon huts, distant archipelago silhouettes closing the ocean horizon.
  - **Meso:** Timber jetty & mooring bollards, beached wooden rowboat with oars, weathered wooden beach shack / coastal windmill, `createDesertPalmTree3D` or coastal olive/pine clusters, hammocks/fishing nets draped on posts.
  - **Micro:** Tidepool boulders, driftwood logs, seashells/pebbles, perched coastal birds (pelicans, seagulls), coastal crabs, lanterns, wooden crates, lobster traps, soaring sky birds in `atmosScene`.

---

## 5. Cozy Lived-In Interior & Cluttered Workshop (`cozy_hearth_interior`)
- **Reference Available:** `reference-biomes/interiors/interiorsWorld.js` (safe to study/adapt!).
- **Lighting Mood:** `cozy_hearth_interior` (dedicated interior mood ONLY — NEVER reuse an exterior scene's lighting!).
- **Light Gobo:** `window` (crisp sunlit mullion shadow rectangles projected across floorboards and rugs!).
- **Real 3D Window Exterior Rule (`ENV-13`):** NEVER fake the window view with a flat image texture! Place real 3D sky, terrain/ocean, trees, or neighboring roofs outside the open window frame.
- **3-Tier Set Dressing:**
  - **Macro:** Wide-plank timber floorboards (procedural plank texture with joints), molded beadboard lower wainscoting + chair rail + upper crown molding + exposed timber ceiling joists, deeply recessed shuttered windows with cloth curtains, paneled door with brass hardware.
  - **Meso:** Sculpted layered furniture (e.g., four-poster bed with organically contoured quilt & plump pillows, scalloped nightstand, carved foot chest, Shaker wall peg rail with hung hat/coat, wall bookshelf, OR scarred heavy timber workbench with cast-iron vise, detailed mechanical project, shadow-board tool wall, timber shelves, sawhorse project).
  - **Micro:** Woven fringed rugs (`thickness >= 0.036u`), vintage book stacks, ceramic lamps with warm emissive shades, tea/lavender pitcher, framed artwork, brass wall/mantle clock, hanging tools/wrenches/clamps, curled wood shavings, paint tins, baskets, warm sunlit shafts & dust motes in `lighting.atmosScene`.

---

## 6. Alpine Snow & Mountain Village (`alpine_crisp_snow`)
- **Lighting Mood:** `alpine_crisp_snow` (crisp winter sun `0xfff0d6`, vibrant luminous cobalt-blue snow shadows `0x5688dc` — NEVER muddy gray!, pale icy horizon `0xdceeff`).
- **Light Gobo:** `canopy` (crisp alpine spruce bough shadows across snowbanks).
- **Terrain Formula `getGroundY(x, z)`:** Steep alpine valley slopes flanking a packed winding snow path, with smooth snowdrifts banked against building plinths and boulders.
- **Material Mix:** `makeSnowMat(0xf4f8ff)` (crisp micro-frost sheen + wind-drift normal), `makeTimberMat(0x5c3a22)` (dark charred/weathered alpine log beams), `makeStoneMat(0x6d7580)` (granite chimney masonry), `makeBrassMat` / warm amber emissive windows (`0xffb84c` contrasting brilliantly against cool blue snow!).
- **Native 3D Flora:** `createStorybookStreetTree3D(mats, { species: 'pine' })` with snow-dusted upper bough accents + alpine granite boulders.
- **3-Tier Set Dressing:**
  - **Macro:** Steep-pitched Swiss/Nordic timber chalets with thick snow-blanketed overhanging roofs, carved balcony railings, stone hearth chimneys with rising cozy woodsmoke in `atmosScene`, towering 360° snow-capped mountain ridges (`sculptOrganicGeo` — sculpted ridges, NOT sharp cones!).
  - **Meso:** Snow-dusted wooden bridge over a crisp dark-blue rocky stream, stacked firewood logs under sheltered eaves, vintage wooden sled, wrought-iron streetlamps glowing warm gold against blue dusk snow, carved wooden signpost.
  - **Micro:** Icicles along roof eaves (`ConeGeometry` crystal translucency), snow-topped fence posts, stone stepping path cleared through snow, pine cones, lanterns on porch steps, gentle drifting snow flurries in `lighting.atmosScene` (`nearExcludeDist >= 2.1u`).

---

## 7. Stylized Urban City, Alleyway or Courtyard (`golden_village` / `moonlit_sapphire_courtyard` / `twilight_lanterns`)
- **Lighting Mood:** `twilight_lanterns` (vibrant neon/lantern dusk) OR `morning_sunlit` (crisp daytime boulevard) OR `moonlit_sapphire_courtyard` (dressed travertine night plaza).
- **Light Gobo:** `archway` or `canopy`.
- **Material Mix:** `makeMarbleMat` (travertine courtyard slabs with matte grout seams) OR weathered asphalt/cobblestone, chamfered dressed stone/brick facades (`applyVerticalAOGradient`), wrought iron, brushed brass, warm glowing shopfronts.
- **3-Tier Set Dressing:**
  - **Macro:** Multi-story articulated storefronts with colonnades/arcades, recessed display windows with interior depth, balconies, rooftop water towers/chimneys/parapets, background mid-rise skyline closing 360°.
  - **Meso:** Recessed streetlamps, carved stone planters with `createPottedOliveTree3D` / `createPottedCypress3D`, wrought-iron benches, newsstands/café patios, vintage street signage (`core/signTextureKit.js`), bollards, arched footbridges.
  - **Micro:** Inset drainage grates, newspaper bundles, café cups, flowerboxes, potted shrubs, draped festoon string lights overhead, subtle street puddles (strictly non-overlapping with `polygonOffset` per `ENV-15`!), atmospheric haze/steam vents in `atmosScene`.

---

## 8. Ancient Canyon, Temple Ruins & Red-Rock Valley (`crimson_dawn` / `desert_golden_dunes`)
- **Lighting Mood:** `crimson_dawn` (dramatic low terracotta raking sunlight casting long sculptural shadows across stratified rock walls!).
- **Light Gobo:** `archway` (sunbeams slicing through broken temple colonnades!).
- **Terrain Formula `getGroundY(x, z)`:** Terraced stepped canyon floor rising steeply into sculpted stratified mesa cliffs on East & West flanks.
- **Material Mix:** Layered red/terracotta sandstone (`makeTerracottaMat(0xb85e3c)` + `makeStoneMat(0x9c6e52)` + `applyVerticalAOGradient`), `makeSandMat(0xdca068)`, weathered bronze/brass (`makeBrassMat(0x9a7a42)`), dusty moss cracks (`makeFeltFoliageMat(0x4c623c)`).
- **3-Tier Set Dressing:**
  - **Macro:** Stratified terraced canyon cliffs (`sculptOrganicGeo` stacked horizontal strata shelves — NOT flat boxes!), monumental carved temple portal with fluted broken columns, sunken stone courtyard stairs, collapsed lintel archways, distant canyon buttes sealing 360°.
  - **Meso:** Carved stone braziers with flickering embers, weathered obelisks with geometric relief trim, fallen column drums half-buried in sand, ancient stone water basin, tattered canvas archaeologist tent or rope pulley scaffold.
  - **Micro:** Chiseled rubble blocks, windblown sand drifts banked cleanly against column bases, desert agave/scrub tufts, broken terracotta pottery shards, stone lanterns, dramatic angled volumetric god-rays & golden dust motes in `lighting.atmosScene`.
