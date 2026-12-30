# `v5.3` Nano Banana Look-Dev, Smart World Topology & Spatial Continuity Architecture

> **MANDATORY READ BEFORE GENERATING ANY NANO BANANA REFERENCE IMAGE OR BUILDING ANY MULTI-LOCATION WORLD!**
> **Core Mission:** Guarantee that every Nano Banana reference image is **(1) 100% faithful to our `60/40 Hybrid Brick + Plush Felt` style** (even inside kitchens & cottages — ZERO photorealism drift!), **(2) geometrically buildable in Three.js (`StrictBrickBuilder` + `Sculta` + `v5.2` Props)**, **(3) spatially consistent across connected locations without forcing fake adjacency on distant places**, and **(4) immersive from INSIDE the world at character eye-level** (never trapping the final video as a flat external tabletop specimen!).

---

## 1. Stage 0 — `WORLD_TOPOLOGY.json` (Smart Spatial Continuity Graph)

**NEVER generate Nano Banana images for locations independently before mapping the story's spatial logic!**
Otherwise, Shot 1 will show the hero stepping out of his house into a **Garden**, while Shot 2 shows the exact same front door opening straight onto a **Market Square**. Equally, NEVER glue logically distant places together (e.g., placing a tropical island next to a mountain bakery).

Before calling `image-generator`, classify EVERY story location into one of **3 Spatial Types** inside `WORLD_TOPOLOGY.json`:

```json
{
  "project": "story_slug",
  "style_dna": "60/40 Hybrid Glossy Blank-Stud Interlocking Toy-Brick Architecture + Tactile Sculpted PBR Wood/Copper/Foliage + 3D Wool-Felt & Chunky Knit Puppets",
  "clusters": [
    {
      "id": "village_core",
      "zone_type": "connected_campus",
      "supports_overhead_hook": true,
      "locations": ["boy_house_exterior", "front_garden", "bakery_square", "clock_tower_arch"],
      "compass_rules": [
        "boy_house front door faces SOUTH directly into front_garden",
        "front_garden stone gate opens EAST into bakery_square",
        "bakery sits NORTH of square with red-white striped awnings",
        "clock_tower and stone arch connect WEST of bakery"
      ],
      "master_blueprint_image": "refs/village_core_master_blueprint.png",
      "in_world_lookdev_images": ["refs/village_core_eyelevel_01.png"]
    }
  ],
  "standalone_locations": [
    {
      "id": "grandpa_cottage_river",
      "zone_type": "standalone_location",
      "reason": "Across the rainy bridge outside the town — visually independent geography, same 60/40 Style DNA",
      "blueprint_image": "refs/grandpa_bridge_blueprint.png",
      "in_world_lookdev_image": "refs/grandpa_bridge_eyelevel_9x16.png"
    }
  ],
  "linked_interiors": [
    {
      "id": "boy_kitchen_interior",
      "zone_type": "linked_interior",
      "interior_of": "boy_house_exterior",
      "window_and_door_sightlines": "Rear window looks out onto front_garden olive tree & brick wall; left door opens toward front porch",
      "blueprint_image": "refs/boy_kitchen_cutaway_blueprint.png",
      "in_world_lookdev_image": "refs/boy_kitchen_eyelevel_9x16.png"
    }
  ]
}
```

### Spatial Decision Rules:
1. **`connected_campus` (Connected Cluster):** Locations linked by walking, shared sightlines, doors, or a future **Overhead Bird's-Eye City Hook**.
   - Generate **1 Master Elevated `3/4` Zone Blueprint** showing ALL connected locations in ONE unified brick map!
   - Lock exact **compass adjacency rules** (`NORTH/SOUTH/EAST/WEST`) directly from that Master image.
   - Build this cluster in Three.js as **one continuous `StrictBrickBuilder` world (or seamlessly aligned chunks)** so an overhead camera Hook can literally swoop down from above the town right into the hero's doorway with ZERO teleporting!
2. **`standalone_location` (Distant Independent Place):** Separated by travel or time-skip (e.g., remote riverside cottage, tropical island, mountain cave).
   - Generates its own clean independent Look-Dev sharing ONLY the **Global `60/40 Hybrid` Style DNA** — ZERO forced proximity to unrelated zones!
3. **`linked_interior` (Indoor Room Linked to an Exterior):** Kitchen, bakery interior, grandpa's cottage room.
   - Explicitly declares **what is visible outside its windows/doors** (`window_and_door_sightlines`), AND strictly enforces **60% Glossy Interlocking Toy-Brick Interior Walls, Brick Hearth, and Tiled/Studded Trim** so interiors NEVER collapse into smooth realistic rooms!

---

## 2. The 2 Core Locked Nano Banana Prompt Templates (Zero Realism Drift, Zero Prop Starvation!)

> **Anti-Sparsity Rule:** Do **NOT** spend Nano Banana calls generating isolated single-prop asset sheets for every crate, pot, basket, or chair — that shrinks asset richness and produces empty sets. Rely on **rich, layered Macro/Meso/Micro environment Look-Dev** using ONLY the **2 templates below** (reserving an isolated character/prop sheet *only* for a rare 1-of-a-kind centerpiece machine or unique non-standard hero!).

### Template A — `Master Zone Blueprint / 2-Wall Interior Cutaway` *(Geometry, Layout, Brick Courses & Overhead Hook Map)*
Use this FIRST to lock the exact spatial layout, brick courses, walkable corridors, and dense 40% sculpted set dressing — **WITH ZERO CHARACTERS INSIDE** (so walkways, doors, and floor tiles stay 100% unobstructed for `(gx, gy, gz)` grid translation!).

```text
Isometric 3/4 architectural diorama cutaway blueprint of [CLUSTER OR LOCATION + EXACT COMPASS LAYOUT FROM WORLD_TOPOLOGY.json: e.g. a connected village cluster with a small brick cottage facing south into a walled garden, a stone gate opening east into a cobblestone bakery square with striped red-white awnings and a clock tower archway], strictly built in a 60/40 hybrid handcrafted miniature style: 60% glossy injection-molded interlocking toy-brick architecture (visible brick courses, stepped terracotta brick roofs, brick arches, recessed framed windows, brick interior walls and brick hearth for indoor rooms, smooth flat-tiled walking paths with exposed smooth blank round studs along curbs, roofs, and borders — ZERO brand logos or text on studs, NEVER smooth realistic plaster, NEVER uniform matte clay), richly dressed with 40% dense, distinct handcrafted sculpted miniature props (weathered oak crates, baskets, hammered copper cookware, terracotta jars, wrought-iron lanterns, botanical olive trees, woven rugs, barrels) clearly readable for 3D modeling. For interiors, open two-wall cutaway showing the full floor plan, furniture layout, and exterior sightline through windows/doors. NO characters inside. Clean orthographic 3/4 elevated angle, crisp even softbox studio lighting, clear material boundaries, isolated on a solid plain light gray background, no harsh shadows, no bokeh, high geometric clarity suitable for 3D brick-grid reconstruction.
```

### Template B — `Reference-Conditioned In-World 9:16 Cinematic Look-Dev` *(Living INSIDE the World + Exact Action & Gaze Blocking!)*
**ALWAYS pass Template A's Master Blueprint image as an image reference (`Reference-Conditioned`)** when generating an eye-level `9:16` shot inside a cluster or interior! This kills BOTH the "external tabletop spectator" problem AND spatial contradictions:

```text
Vertical 9:16 cinematic film still shot FROM INSIDE this exact 60/40 hybrid miniature world (matching the architecture, colors, and spatial layout of the attached Master Blueprint reference) at miniature character eye-level (38mm lens, camera grounded inside the street/room — NO tabletop edges, NO cut-off square diorama slab, NO plain gray studio background). Camera Position & Sightline: [EXACT POSITION + COMPASS DIRECTION: e.g. standing on the cottage front porch looking south across the garden gate with the bakery and clock tower receding in the upper-right distance]. Maintain strict 60/40 hybrid materials: glossy interlocking toy-brick walls, arches, and curb studs (zero logos, never photorealistic) paired with rich tactile sculpted wood, copper, fabric, and botanical props. Characters & Strict Blocking: [EXACT DIRECTION OF TRAVEL & GAZE: e.g. handcrafted 3D plush wool-felt & chunky knit mother walking away toward the cottage doorway on the right carrying a woven basket, while the small knit-cap boy stands in foreground-left looking strictly toward his mother's back — NEVER looking at the camera], cute stylized Nintendo/Animal Crossing faces with simple glossy dark bead eyes and tiny white catchlight. Lighting & Mood: [EXACT MOOD: e.g. 3100K warm lantern key vs 8500K cool twilight rain fill, soft volumetric light rays, realistic wet tile reflections, receding painted sky or warm interior window rays], shallow f/2.0 miniature depth of field softening the receding background, zero text, zero UI chrome.
```

---

## 3. Lean Image Budget & `Image → SCENE_BLUEPRINT.json` Compiler Workflow

Keep every multi-location short lean and cohesive (**3–5 linked images total**, NOT 12 contradictory posters):
1. **Per `connected_campus`:** `1` Template A (`Master Zone Blueprint`) + `1–2` Template B (`In-World 9:16` shots conditioned on Template A).
2. **Per `standalone_location` or `linked_interior`:** `1` Template A (`Cutaway Blueprint`) + `1` Template B (`In-World 9:16` only when dramatic lighting/atmosphere needs locking).

### Mandatory Pre-Code Extraction (`SCENE_BLUEPRINT.json`)
Before writing Three.js code, inspect the generated Nano Banana pair and extract:
1. **Palette Lock:** Exact 6–8 Hex colors (brick wall primary/secondary, roof terracotta, ground travertine/cobble, accent wood/fabric, sky/fog, key/fill Kelvin).
2. **60% Brick Grid Spec:** Building footprints `(gx, gz)`, heights in `hPlates`, arch/window/doorway coordinates, and guaranteed **smooth flat-tiled walkable corridors** (zero studs inside walking lanes!).
3. **40% Hero & Dressing Manifest:** Split cleanly into:
   - *Static Sculta `.glb` props* (trees, amphorae, baskets, carved facades, static barrels).
   - *Interactive / Breakable `v5.2` props* (rolling carts, breakable crates, boiling pots, hinged doors, Time-Lapse clocks, wind signs, rippling puddles).
4. **Ref vs Three.js Visual Match Gate:** After rendering the first Three.js `Hero` + `Elevated` stills, compare side-by-side against Template A (spatial layout & 60/40 density) and Template B (eye-level immersion, lighting mood, palette, and zero cut-off tabletop void) BEFORE starting full animation!
