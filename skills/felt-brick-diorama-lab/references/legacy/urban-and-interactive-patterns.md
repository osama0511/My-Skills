# Urban City Architecture, Director Blocking & Interactive World FX Reference

Hard-won architectural, directorial, and physics craft rules proved during the **Barcelona Mediterranean Street Canyon** stress test (`8,663 parts • 141 draws • Grid Overlaps: 0 • Director 7/7: PASS • 0 console errors`).

---

## 1. Vertical `9:16` Urban Street Canyon Geometry Rules

1. **Intimate Canyon Width for Portrait `9:16` (`vFOV` Trap):**
   - `PerspectiveCamera.fov` is always **vertical FOV**. At `9:16` (`aspect = 0.5625`), `vFOV = 48°` yields only `28°` horizontal FOV — cropping out both flanking walls on wide `22`-stud streets!
   - **Proven Formula:** Build urban canyons at **`16` studs open width (`x ∈ [-8, +8]`)** (`4`-stud raised sidewalks + `8`-stud sunken dark roadway) with `filmGauge = 35` / `f = 28mm` (`vFOV = 64°`, `hFOV = 38.7°`) so **3–4 story flanking facades sweep dramatically across both left & right ~28% edges of `9:16`** while anchoring a 4-story landmark (e.g., Corner Cafe) at the street vista end.
2. **Zero-Overlap Ground-Floor Arches & Wall Sconces (`Overlaps: 0`):**
   - When placing curved brick archways (`addArch`, `gy = 7..10`) above ground-floor windows (`gy = 1..7`), **skip bay openings for all courses `gy < 10`** (`0..3, 3..6, 6..10`) and resume solid wall courses at `gy = 10..12`.
   - Remember `addConnectedLanternHead` spans **`4` plates tall** (`2`-plate globe + `2`-plate flush cone cap). When mounting wall sconces beneath a curved storefront awning at `gy = 10..12`, seat the wall bracket at `gy = 5` and the lantern head at `gy = 6..10` (`6..9` occupied -> **strictly below `gy = 10` awning**, zero overlap!).
   - Mount residential street wall sconces **centered on solid masonry piers between doors/windows**, never centered over an archway where a 2nd-floor balcony slab overhangs!
3. **Facade Detail & Color Discipline (Avoiding Washed-Out Daylight):**
   - **Roadway Figure-Ground Contrast:** Never alternate light gray/white `2×2` tiles on city roads (creates distracting bathroom-tile checkerboard). Use **staggered `1×2` sunken dark charcoal/slate cobblestones** (`0x373c44`, `0x444a54`, `0x2f343b`, `0x4e5560`) contrasting crisply against **warm tan/cream raised sidewalks** (`0xf2e6ce` / `0xe2cca2`) and stone curbs (`0x8c877c`). This automatically creates **Light-over-Dark contrast (`CR = 4.27:1`, `ΔL = 0.36`, `ΔZone = 3.96`)** behind brightly clad 2.5D felt puppets!
   - **Balconies:** Every projecting balcony MUST include **left & right side-return wrought-iron rails** connecting the front bar cleanly back into the facade wall, and **recessed terracotta planter boxes tucked INSIDE the railing** (never balancing flowers on top of the narrow front handrail).
   - **Awnings & Bistro Clearance:** Join multi-bay cafe awnings into one **continuous striped curved canopy** with scalloped front valance; push sidewalk bistro tables & conical octagonal parasols `4–5` studs forward onto the terrace apron so parasols clear the awnings cleanly; use slender 4-legged bistro chairs (never thick L-shaped slabs).
   - **Arched Doorways & Louvers:** Frame ground doors with stone arches, glowing arched fanlight transoms, recessed paneled double cedar doors, central vertical stile, and twin brass handles; center thin horizontal louver slats across the full width of shutters.
   - **Street Trees & Vehicles:** Hug street-tree trunks with flush dark wood root collars (zero detached corner tiles) and build tall 5-tier multi-clustered rounded foliage crowns (never flat pancake disks). Anchor catenary festoon string-light ends into **solid wrought-iron wall brackets embedded in the left & right facades** (zero floating cables!). Give parked scooters sculpted fenders + recessed wheel wells + flush cowl-mounted headlights (zero floating headlight gaps or tire clipping!).

---

## 2. Integrating `/threejs-scene-director` for Chibi 2.5D Puppets

1. **Chibi Bounding-Box Width Reality:** Unlike thin realistic humans (`W = 0.26 * H`), chibi felt puppets have expressive wide heads, space buns, and swung-out arms (`W ≈ 0.65 * H`, ~`5.2–5.6` local units wide!).
   - **Verified `9:16` Katz `I`-Pattern (`Pos 3` Right-Angle Dialogue):** Place co-star puppets on the open street promenade with Explorer Screen Left (`[-1.65, 0, 9.2], yaw +22°`) and Storyteller Screen Right (`[+1.35, 0, 7.6], yaw -24°`) at `scale = 0.37` (`0%` character overlap across all 7 shots, `ndcX ∈ [-0.84, +0.76]`, `eyeNdcY > -0.56` above the bottom `22%` Shorts caption zone).
   - Separate `shadowDecal` onto `root` and pass `puppet.bodyGroup` to `auditScene(...)` so contact decals do not artificially double bounding-box width.
2. **2.5D Flat-Normal Trap Fix:** Apply a linear **`createCylindricalNormalMap(0.68)` (`NoColorSpace`)** + `shadowSide: THREE.DoubleSide` to wool-felt & cardstock materials so Three.js Key (`+45°`), Cool Fill (`-55°`), and Dedicated Opposite Rim (`-150°`) produce genuine cross-body cylindrical shading and silhouette edge highlights on layered 2.5D cutouts. Always enforce `α_edge >= 25°` (`maxBeta <= 65°`, sweet spot `<= 38°` with Z-Lock) and NEVER apply spherical pitch billboarding to grounded characters.
3. **180° Continuity & Roll Hygiene:** Lock all dialogue/action camera presets onto ONE active half-plane (`+Z` side of `L`), raise `controls.maxPolarAngle >= 0.56 * Math.PI` when using heroic slight low-angle framing, and ALWAYS reset `camera.up.set(0, 1, 0)` and `camera.rotation.z = 0` inside orbit handoff so zero residual Dutch bank roll leaks between cuts.
4. **Prop Tangents & Occlusion Guard:** Never park tall props directly behind a character's shoulder/head sightline or between a camera preset and a character (`PROP_OCCLUSION` / `VISUAL_TANGENT`). Run `auditAllShots()` across `Hero` + all 6 presets and mirror JSON to `data-audit` for automated verification (`7/7 PASS`, `0` errors).

---

## 3. Interactive Toy-Brick World Physics & VFX (`templates/interactiveWorldFX.js`)

For viral action beats (moving vehicles, collisions, crate shatters, comic explosions), keep **100% pure Three.js at 60 FPS** with **zero per-frame allocations**:

1. **InstancedMesh Object Pooling:** Pre-allocate `THREE.InstancedMesh` pools with `THREE.DynamicDrawUsage` (`debrisBricks`, `debrisStuds`, `fireSpheres`, `smokePuffs`), scaling inactive entries to `(0, 0, 0)` — adds only `~4–5` draw calls total for `280+` rigid-body bricks & `200` stylized VFX puffs!
2. **Articulated Toy-Brick Vehicles:**
   - Separate 4 independently spinning wheel groups (`rotation.x += distDelta / wheelRadius`), subtle high-frequency engine suspension bob, a hinged `hoodPivot` that flips upward on impact, and a detachable `frontBumper` that joins flying brick debris on crash.
   - Give crashed vehicles a **comic `~20°` (`0.34 rad`) 3/4 sideways skid-yaw** and continuous rising hood smoke wisps so the silhouette reads dramatically in narrow `9:16` frames.
3. **Ballistic Toy-Brick Shatter Physics:**
   - Apply gravity (`-26 u/s²`), exact multi-elevation floor bounces (sunken cobblestone `y = 0.0` vs raised sidewalks `y = 0.4` when `|x| > 4.0`), facade/cafe wall elastic rebounds, foreground lens-safe `maxZ` clamp (`<= 13.6` so bricks never roll oversized into the camera), angular spin damping, and auto-sleep (`vel.lengthSq() < 0.04`) so resting bricks sit rock-still.
4. **Stylized Toy-Brick Explosions & Impact Juice:**
   - **Hit-Stop (`45–48ms` freeze frame)** right on crash/detonation frame for snappy cartoon punch.
   - **3-Stage Fireball + Shockwave + Dynamic Light:** Additive glowing icosahedron fireball clusters (`white -> yellow -> tangerine -> crimson`) + expanding flat ground `RingGeometry` shockwave + physical `decay = 2` `PointLight` blast flash illuminating surrounding wet cobblestones & facades + billowing rising gray/charcoal smoke spheres + fiery bouncing shrapnel studs.
   - **Camera Shake + Synchronized Puppet Reactions:** Fire decaying camera root jolt (`triggerShake(0.36..0.52, 0.45..0.58)`) + simultaneous `Shocked` squash-and-stretch puppet jumps.
   - **Clean Reset Hygiene:** Resetting an interactive scene MUST cancel pending action-sequence timers AND call **both** `puppet.setExpression('Neutral')` **and** `puppet.setPoseInstant('Neutral')` so both facial expressions AND raised arms return cleanly to calm idle!
