# Strict 3D Occupancy Grid, Zero-Floating Gravity & Structural Craft Rules

Every rule in this manual was earned through ruthless close-up visual QA (`Bokeh DoF` OFF) and eliminates the classic procedural 3D brick failures permanently.

---

## 1. Single Authoritative Occupancy Grid (`Overlaps: 0`)

**Root cause of all Z-fighting / texture flicker:** Letting multiple independent builders (terrain, road, rotated cottages, props) place bricks onto overlapping coordinates or relying on floating-point `offset` hacks.

### Mandatory Pattern
1. Instantiate **ONE** `StrictBrickBuilder` for the entire core diorama:
   ```js
   const coreBB = new BrickBuilder(materials, 'CoreDiorama', {
     strict: true,
     bounds: { minX: -18, maxX: 18, minZ: -18, maxZ: 18 },
   });
   ```
2. Build in **strict priority order** so hero structures claim exact integer `(gx, gy, gz)` cells first:
   - **Phase A — Water & Reserves:** Carve organic pond/brook bed (`gy = -2`), call `reserveSpace(gx, -1, gz, 1, 1, 2, 'water_air')`, place translucent water tiles (`gy = -1`). Zero terrain, curb, or road brick can ever enter water!
   - **Phase B — Bridges & Landmarks:** Build arched bridges (footings down to `gy = -2`, approach stairs at both ends, arch clear above water).
   - **Phase C — Solid Chimneys BEFORE Roofs, then Enclosed Buildings:** Claim floor slabs, enclosed warm room cores, walls, windows, chimneys (starting from *inside* the roof all the way through the ridge), then roof slope tiles & ridge caps with `skipIfOccupied: true`.
   - **Phase D — Town Square & Crafted Props:** Claim plaza tiles, streetlamps, furniture, flower carts, mooring posts.
   - **Phase E — Shoreline & Interlocking Grass Fill (`skipIfOccupied: true`):** Fill only unclaimed cells with greedy staggered `2×4`/`2×2`/`1×2`/`1×1` grass bricks, gentle stepped rear knolls (tapering to `gy = 0` before the plinth border — NEVER a sheer cliff wall against the plinth!), natural shoreline rocks/sand/cattails, and grounded botanical trees.
3. **Never rotate a sub-builder into orthogonal grid terrain.** Create architectural richness with asymmetric L-plans, attached corner turrets, bay windows, cantilevered timber overhangs, balconies, arched bridges, and organic curved shorelines on the exact integer grid.
4. **Verify `coreBB.rejectedCount === 0`** on every build. Never use `skipIfOccupied: true` on structural masonry (like chimneys) where skipping a bottom brick would cause upper courses to float!

---

## 2. Zero-Floating Gravity Invariants

### A. Exact Round Brick Heights (`_getRoundGeo(size, hPlates)`)
- **Fatal trap avoided:** Never map `hPlates < 3` to a hardcoded 1-plate cylinder and `hPlates >= 3` to a hardcoded 3-plate cylinder! That caused 100% of 2-plate lantern globes, 2-plate tree roots, and 6-plate horizon tree trunks to leave literal mid-air gaps.
- Always use `BrickBuilder._getRoundGeo(size, hPlates)` which caches exact `createRoundBrickGeometry(radius, hPlates * PLATE_H)`.

### B. 100% Grounded Multi-Tier Botanical Trees (Core & Horizon)
- **Never use offset circular root discs, boxy cube stacks, or smooth cone pines.**
- Every tree follows one unified botanical language:
  1. **Sunk Multi-Segment Tapered Brick Trunk:** Start trunk at `basePlate - 1` (core) or `baseH - 2` (sloping horizon hills) using stacked alternating `3`-plate `barkBrown` / `cedarBrown` round segments (wider `2×2` base tapering into upper shaft on tall trees).
  2. **4-Sided Stud-Locked Sloped Root Flares:** Place `1×1` (or `2×1`) `darkBrown` `slope` bricks hugging all 4 sides (`N/S/E/W`) flush at `basePlate`, accented with tucked moss leaf pads and wildflowers.
  3. **Visible Internal Brick Branch Forks:** Place horizontal dark-brown brick branch plates & angled slopes right under the canopy (`topPlate - 2`) so low eye-level angles show real structural limbs supporting the foliage.
  4. **Lush 3-to-4-Tier Rounded Dome Canopy (`16–24` Scalloped Leaf Clusters):** Overlap `createLeafClusterGeometry()` plates across 3–4 vertical tiers (`pineDark`/`darkGreen` shadowy underside -> `meadow`/`brightGreen` mid-crown -> `olive`/`lime`/`sunLime` or `pinkLotus` sunlit apex) seated solidly onto the branch forks — never a flat single-ring mushroom cap!

### C. 100% Connected Lantern Fixtures (Streetlamps, Wall Sconces, Bridge Bollards)
- Always use `addConnectedLanternHead(bb, gx, baseGy, gz)`:
  - Exact `2`-plate glowing globe (`baseGy .. baseGy + 2`).
  - **4 thin dark wrought-iron vertical cage corner posts** spanning `baseGy .. baseGy + 2` connecting base solidly to cap.
  - Conical dark cap seated **100% flush** at `baseGy + 2` (`capBottomY === globeTopY`).
- Anchor every wall sconce into the facade with a solid `charcoal` L-bracket brick at `baseGy - 1`.

### D. Solid Roof-Piercing Chimneys & Unobstructed Turret Clocks
- Build chimney stacks continuously from inside the roof attic (`gy = roofBase`) up through the ridge **before** placing roof tiles & ridge caps.
- When mounting a circular turret clock face on `+Z`, ensure `clockCenterY - bezelRadius > ridgeTopY + 0.5` so the roof ridge never clips the bottom arc of the dial! Use a true 1:1 circular `CylinderGeometry` bezel + white dial + 12 dark hour-marker pips + distinct hour/minute hands.
- Build turret spires from concentric stepped beveled bricks (`6×6 -> 5×5 -> 4×4 -> 3×3 -> 2×2 -> 1×1` + pearl-gold finial), never smooth non-brick cones.

---

## 3. Museum-Grade Windows, Enclosed Interiors & Crafted Props

1. **Zero Hollow See-Through Boxes:** Every building MUST have solid internal floor & ceiling slabs plus warm enclosed interior room boxes (`warmWallIn`) and closely seated `interiorGlow` emissive backing panels behind **every** window on all 4 facades (front, right, left, rear). In Golden Hour, every window radiates warm cozy amber light!
2. **Zero Bulky Protruding Shutter Blocks:** Never stick `1×1` solid colored pillars outside walls as shutters. Always use `bb.addFramedWindow({ ... })` which builds:
   - Full 4-sided recessed wooden outer casing + centered `+` cross-muntin bars.
   - Exact edge-to-edge `clearGlass` pane filling 100% of the frame.
   - Optional **thin (`0.18`-thick) louvered slatted shutters** hugging the masonry flush beside the casing without touching timber beams.
3. **All 4 Facades Crafted:** Never leave rear or side walls barren — add rear service doors + stone steps, framed shuttered windows, flowerboxes, timber framing, and turret lancet windows so 360° whip-orbits hold up from every angle.
4. **Physical Joinery on All Props:**
   - **Balconies:** Always add dark stepped corbel brackets underneath + a real glazed French balcony door behind.
   - **Awnings:** Add thin dark-iron side support brackets beneath cantilevered curved awnings.
   - **Rowboats:** Build with `strict: true` — keel (`gy = 0`), tapered bow/stern slopes, side gunwales (`gy = 1`), and distinct raised seat bench (`gy = 2`, ZERO coplanar Z-fighting!) + wooden oar + shore mooring post.
   - **Bridges:** Include 3-step stone approach stairs + low wing walls at BOTH ends, deep stone footings down to `gy = -2`, and curved stone arch clearance above water.
   - **Carts & Cafe Furniture:** Carts need real undercarriage axles, stud hubs, 4 structural corner canopy posts, and a rear push handle; chairs need seats AND solid backrests.

---

## 4. Seamless Dual Staging Rules

- **Collector's Black Tiled Display Plinth (`buildCollectorPlinth`):** Sits strictly OUTSIDE core bounds (e.g., `[-19, 18]` framing a `[-18, 17]` core) with a stepped `charcoal` lower lip (`gy = -3`), solid `black` border (`gy = -2`), smooth `black` tile rim + `darkStone` corner tiles (`gy = -1`), resting flush on the studio tabletop plane (`y = -1.22`).
- **Seamless Open Horizon (`buildOpenHorizonBase`):**
  - Align outer `4×4` grid blocks cleanly to the core bounds (`-18` to `+18` = `9 × 4` studs -> start outer grid at `-102` stepping by `4`).
  - Match core grass top (`y = 0.0`) **to the millimeter** (`gy: -2, hPlates: Math.max(2, h + 2)` when `h = 0`!) so ZERO raised border curb appears around the core lot.
  - Extend brick terrain out to `±102` studs — strictly beyond `fogFar` (`90–92` units) — and match `scene.fog.color` to the horizon sky tint so no untextured void drop-off is EVER visible from any camera angle!

---

## 5. Mandatory Close-Up Visual QA Checklist (Bokeh OFF!)

Before accepting ANY new scene for vertical video rendering, inspect with **`Bokeh DoF` OFF**:
1. `metrics` / console check: **0 console/WebGL errors**, **`Overlaps: 0 (Grid Verified)`**.
2. Eye-level macro on **every tree** (core + horizon): trunk grounded flush with 4 root slopes, branch forks visible under canopy, zero floating caps.
3. Macro on **every lamp/bollard/sconce**: zero air gap between globe and cone cap, 4 cage struts intact, wall bracket anchored.
4. Macro on **chimney, roof ridge & turret clock**: chimney pierces roof solidly, zero ridge clipping on circular clock dial.
5. Orbit **all 4 building facades** in both Daylight & Golden Hour: zero hollow voids, framed mullioned glass, glowing warm amber windows.
6. Macro on **water, rowboat & bridge**: submerged studs visible, zero rowboat Z-fighting, approach stairs at both bridge ends.
7. Open Horizon low-angle check: flush grass seam, full-scale 2-story neighbor homes, seamless fog fade with zero void edge.
