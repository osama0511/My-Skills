# 3D Physical Contacts, 2D-in-3D Staging & 2.5D Environment Detail Lessons

Hard-won staging, physics, and 2D-canvas invariants learned by auditing real rendered frames (`v1 -> v3`) until achieving **9/10 on R3 (Sets)**, **9/10 on R4 (People)**, and **9/10 on R5 (Motion)** with zero physical collisions.

---

## 1. Zero-Clipping Physical Contact Rules

### A. Boats, Decks, Water & Bobbing Feet
- **Hollow Boat Trap:** Extruded hull outlines without an explicit solid deck plane leave the water visible through the boat interior.
  - *Fix:* Add explicit opaque deck geometry (`solidDeck` box + `bowDeck` cylinder) with warm textured planks (`boatDeckHD`).
- **Tower/Pillar Overlap Trap:** Placing a passing boat too close in `Z` causes foreground/background pillars to slice through the hull.
  - *Fix:* Enforce generous depth separation (`BOAT_Z = 8.4` well in front of the fort cylinder) and match cast/splash Z accordingly (`sailor z = 8.50`, `fxSplash z = 9.4`).
- **Bobbing-Deck Foot Clipping Trap:** When a boat oscillates vertically (`boat.position.y = Math.sin(t * 3.4) * 0.12`), a character placed at a constant `y = 1.44` sinks `~3–6 cm` into the teak planks on wave crests.
  - *Fix:* Drive the standing character's `y` with the **exact same wave term** (`y = deckTop + Math.sin(t * 3.4) * 0.12`) so both shoes sit flush on the planks on every single frame.

### B. Exact Prop-to-Surface Impact Contacts
- **Flagpole Plant:** Extend the flagpole bottom down to `sole` at `phase = 1` on the exact impact spark/SFX frame (never floating mid-air) and add a small contact AO blob under the pole base.
- **Gavel Slam & Stamp Contact:** Verify the gavel head touches the wooden sound block on the slam frame, and center the rubber stamp coordinates directly over the hero passport (never beside it).
- **Locked Handshake & Stable Props:** Bring shaking characters close enough (`±0.38`) that their hands physically meet at ONE shared midpoint (`±1.88 * T.a`) with synchronized vertical pumping, and permanently lock secondary props (like a diplomat's briefcase) to the outer/LEFT hand (`arms[0]`) across `walk`, `stand`, and `handshake` so they never teleport between hands.
- **Fast Gravity on Dropping Objects:** Never float coins or objects slowly in mid-air. Use snappy quadratic gravity (`u = clamp01((f - f0) / 4); drop = u * u`) so coins drop briskly and stack flush on the table surface within 4 frames.

### C. Multi-Character Grounding, Furniture & Weapons
- **Arrest Marches & Furniture Clearance:** When marching characters past courtroom docks or desks, verify horizontal clearance (e.g., narrowing the march formation and shifting the dock rightwards `+0.8` to `+3.1` units) so no torso or legs clip into wood walls.
- **Level Shoes in Group Shots:** Place interacting characters on the **exact same `y` and `z`** (`y = 6.0, z = 1.25`) so perspective never makes one character look like they are hovering above the floor.
- **Weapon Clearance in `mode: "lunge"`:** Widen flanking guards outward and angle held rifles **diagonally UP and OUTWARD (`45°`)** so barrels never pierce an adjacent captive's chest.

---

## 2. 2D Character Canvas (`toon.ts`) Safety Invariants

### A. Anchor Facial FX Inside `drawFace` — NEVER Use Detached Billboards
- **Past Failure:** Placing `fxSweat` as a separate 3D billboard card caused the blue sweat drop to float awkwardly far away from the character's head when framed through prison bars or angled desk cameras.
- **Fix:** Delete `fxSweat` billboards entirely. Pass `sweat?: boolean` into `CharOpts` (and include `sweat` in the texture `Pool` cache key!) and draw the animated glossy blue sweat teardrop **directly on the upper temple corner inside `drawFace`** alongside laughing tears, rosy cheeks, and wide grins.

### B. Rotated Canvas-Edge Clipping Under `±18°` Lean (`mode: "lunge"`)
- **Past Failure:** `drawChar` rotates the `600×1000` canvas by `+18°` around the soles (`y = 975`) during an aggressive lunge. Any flagpole or flag drawn near the right hand (`x > 460`) rotates past `x = 600` (`300 + 160*cos(18°) + 695*sin(18°) ≈ 667 > 600`) and gets completely clipped off-canvas!
- **Fix:**
  1. Clamp the pole X inward (`px = Math.min(436, Math.max(164, rh[0] - 20 * u * dir))`),
  2. Raise `topY` above headgear (`Math.max(46, rh[1] - 218 * u)`),
  3. Stream the flag **backward (`fDir = -dir`)** above the crown so BOTH the full flag and all crown spikes stay 100% visible inside the rotated canvas.

### C. Headgear Z-Order
- Always draw crowns **after** windswept hair tufts so the crown never sinks behind hair layers.

---

## 3. High-Detail 2.5D Environments (Replacing Primitive Blobs)

- **No Primitive Green Spheres / Egg Flowerbeds / Blank Boxes:** Replace spheres and plain cubes with hand-painted procedural Canvas2D alpha-cutout textures (`flowerBedHD`, `gardenBushHD`, `gardenHorizonHD`, stenciled WWII `navalCrateHD`).
- **Camera-Angle Orientation Rule for 2.5D Cards:**
  - *Past failure:* Lining a fence with 2.5D flower cards rotated at `rotY = ±Math.PI / 2` made them nearly edge-on to the camera, rendering as thin paper slivers.
  - *Fix:* Angle border botanical cards **`±25°–35°` (`0.44–0.58 rad`)** toward the camera in staggered clusters so they read as lush volumetric flowerbeds from the shot camera.

---

## 4. Classic Three.js Parent-Mutation Bug (Never Repeat!)

```ts
// BUG: Group.add() returns the PARENT group `g`, NOT the child mesh!
// This silently teleports the ENTIRE parent group instead of the child!
g.add(mesh).position.set(1, 2, 3); // NEVER DO THIS!

// CORRECT: Always set transform on the child mesh before adding.
mesh.position.set(1, 2, 3);
g.add(mesh);
```
