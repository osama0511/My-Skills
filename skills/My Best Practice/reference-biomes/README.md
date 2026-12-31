# Reference Biomes (`reference-biomes/`) — OPTIONAL EXAMPLES ONLY

> ⚠️ **CRITICAL ANTI-COPY-PASTE WARNING FOR AI AGENTS**
>
> The files inside `reference-biomes/` are **finished example worlds** built with `core/`.
> They exist to demonstrate the **level of architectural craftsmanship, 3-tier detail density, and visual polish** you must achieve — **NOT** to be blindly pasted into unrelated scenes!

---

## Strict Reuse vs. Build-Native Matrix

| If the user asks for... | Action |
| :--- | :--- |
| **Mediterranean Coastal Village / Harbor Town** | ✅ You **MAY** reuse or adapt `coastal-village/` (`coastalHarborWorld.js`, `bespokePropsKit.js`, `foliageAndIslandKit.js`, `coastalContract.js`). |
| **Cozy Cottage Bedroom or Cluttered Boat/Wood Workshop** | ✅ You **MAY** reuse or adapt `interiors/interiorsWorld.js` (keeping real 3D exterior views outside windows). |
| **Enchanted / Temperate Woodland Clearing & Ranger Cabin** | ✅ You **MAY** reuse or adapt `forest/forestWorld.js`. |
| **Desert / Oasis / Sand Dunes / Canyon** | ❌ **NEVER** import or copy `coastal-village/`! Import ONLY `../../core/*`, read `../biomes/BIOME_PLAYBOOK.md` (Section 1 & 8), and build 100% native desert architecture, dunes, tents, palms & cacti. |
| **Snowy Mountain / Alpine Village / Arctic** | ❌ **NEVER** import or copy `coastal-village/`! Import ONLY `../../core/*`, read `../biomes/BIOME_PLAYBOOK.md` (Section 6), and build 100% native alpine snow terrain, timber chalets, frozen pines & snow drifts. |
| **Modern Urban City / Sci-Fi / Jungle / Japanese Shrine / Ancient Ruins / Any Other Biome** | ❌ **NEVER** import or copy `coastal-village/`! Import ONLY `../../core/*`, follow `../WORKFLOW.md` Stages 0–5, and build 100% biome-native assets at the exact same tactile cinema quality. |

---

## What You SHOULD Learn From These Reference Files (Even When Building a Totally Different Biome)

1. **`coastal-village/bespokePropsKit.js`:** Study *how* windows are recessed with lintels, sills, louvers, and inner glow (`createCraftedWindow`); how pitched roofs layer real tiled ridges (`addTiledPitchedRoof`); how walls receive plinths, corner quoins, and cornices (`addArchitecturalTrimToBuilding`); and how basic props (benches, workbenches, tool walls, lanterns, amphorae) are built from layered chamfered sub-parts instead of bare primitives.
2. **`coastal-village/foliageAndIslandKit.js`:** Study how an island is transformed from a bare rock into a living ecosystem (layered sandy beach, carved coastal cliffs, lighthouse, docks, perched wildlife, sculpted 3D trees & shrubs, zero bare stone).
3. **`interiors/interiorsWorld.js`:** Study how rooms avoid looking "boxy or empty": beadboard wainscoting + chair rail + ceiling joists + wide-plank floors + layered sculpted textiles + cluttered tabletops/shelves + a **100% real 3D animated world outside the window**.
4. **`forest/forestWorld.js`:** Study how a 100% natural non-urban biome uses `universalBiomeKit.js` (`getGroundY`, `createGroundedTerrainMesh`, `world.obstacles`), 34 sculpted 3D trees, stepping stones, 460 instanced 3D ferns, glowing mushrooms, mossy boulders, soft 360° woodland hills, and `atmosScene` fireflies.

*(Note: All characters, puppets, character animation, camera choreography, and story-specific scripts have been completely stripped from these reference worlds.)*
