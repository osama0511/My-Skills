# `v5.2` Non-Character Object, Vehicle, Destruction & Smart-Weather Animation Doctrine

> **MANDATORY READ BEFORE ANIMATING ANY PROP, VEHICLE, DOOR, LIQUID, MECHANISM, OR WEATHER ELEMENT!**
> **Core Philosophy — Principles-First, Story-Adaptive Invention (NOT a Closed Prop List):**
> Never restrict a story to the 6 reference props inside `templates/interactivePropsV52.js`. Just as `v5.1` teaches an open-ended 14-channel facial composer so agents invent bespoke expressions for every emotional beat, **`v5.2` teaches universal mechanical rigging rules + deterministic physics primitives (`templates/objectPhysics.js`) so the agent invents believable, zero-clipping animation for ANY object a story demands** — collapsing bridges, exploding treasure chests, spinning windmill sails, pouring teapots, rocking pirate ships, cracking ice, tipping potion cauldrons, fluttering scrolls, swinging chandeliers, or runaway cargo carts!

---

## 1. The 5 Non-Negotiable Mechanical Laws (Born from Forensic `30fps` Teardowns)

### Law 1 — The Anti-Monolith Rule (`NEVER Fuse Moving or Breakable Parts`)
Static monolithic `.glb` props (`delivery_cart.glb`, `copper_soup_pot.glb`, `carved_arch_door.glb`) look great as background set dressing, **but fail catastrophically the moment a beat requires mechanical motion or destruction**:
- **Failure prevented:** Carts sliding downhill with `0°/s` frozen wheels; duplicate wheels teleporting out of thin air beside intact wheels; intact carts causing air-explosions without touching untouched crates; frozen pot lids & fireboxes; solid slab doors that cannot vibrate on knocks or swing on hinges.
- **Rule:** Before authoring or staging ANY prop that moves, opens, spins, rattles, pours, swings, cracks, or breaks in the script, **decompose it into articulated sub-groups**:
  - **Vehicles:** Separate `chassisPivot`, `chassisBody`, 4 independent wheels (`FL/FR/RL/RR`), detachable sideboards/cargo, and real broken axle stub.
  - **Architectural Openings (Doors/Gates/Chests/Shutters):** Separate frame/jamb, real `hingePivot` at the exact hinge edge, separate `handlePivot`/latch/knocker, glowing interior backdrop, and volumetric light spill.
  - **Cooking / Alchemy / Liquid Props:** Separate stove/hearth open firebox (never seal flames behind a solid box front!), 3D animated flames + embers, pot body, separate hinged/rattling `lidGroup`, bubbling liquid surface, separate ladle/spoon clear of the lid arc, and organic swirling steam.
  - **Clocks & Mechanisms:** Separate dial, independent `hourPivot`, `minutePivot`, and `pendulumPivot` (or gears/sails/pulleys).
  - **Destructible Targets (Crates/Bridges/Barriers/Medallions):** Build from real individual planks, slats, stones, barrels, or faceted 3D ceramic/glass shards — NEVER spawn generic confetti around an undamaged prop!

### Law 2 — 100% Deterministic, Frame-Scrub-Safe Physics (`templates/objectPhysics.js`)
Every Remotion frame, Playwright screenshot, and scrub timestamp `evaluateAt(t)` must yield identical results **without stateful `dt` accumulation**:
- **`computeWheelAngle(distanceTraveled, wheelRadius)` (Zero-Treadmill Vehicle Law):** Exact no-slip rolling ($\Delta\theta = \Delta s / R$). Add a subtle contrasting spoke/rim detail so rolling motion reads cleanly at `30fps`.
- **`applyHitStop(t, impactTime, 0.048)`:** Freezes physics time for `48ms` (`~1.5` frames) at heavy impact to give collisions Pixar/Spider-Verse weight.
- **`evaluateBouncingBody(t, t0, opts)`:** Analytical multi-bounce projectile solver with gravity, restitution `e`, ground friction, angular spin damping, optional flat-rest settling (`restRotX`, `restRotZ`), and **strict `pos.y >= floorY + halfHeight` clamping (0.00 cm floor clipping)**.
- **`evaluateDetachedWheel(t, tSnap, opts)`:** Gyroscopic wobbling detached wheel that pops off the *actual* hub (no duplicate wheel!), rolls forward with growing precession, bounces, and lands flush on `floorY + wheelThickness * 0.5`.
- **`evaluateRollingBarrel(t, tCrash, opts)`:** Cylinder tip-over + no-slip rolling along momentum vector (`clearance = (H/2)*cos(tip) + R*sin(tip)`).
- **`evaluateSpringImpulse(t, hitTimes, { freq, damping, amp })`:** Damped harmonic spring response for door knocks, boiling lid pops, chassis bumps, and impact tremors.
- **`evaluateWindSway(t, { windStrength, baseFreq, phase, gustFreq })`:** Multi-harmonic breeze-to-storm gusts for hanging signs, lanterns, banners, laundry, sails, and loose paper.
- **`evaluateTimeLapseClock(t, opts)`:** Smooth real-time ticking transitioning into cinematic time-lapse spin synchronized with lighting/sun progression.
- **`evaluateCameraShake(t, shakeEvents)`:** Damped positional micro-shake tied to exact mechanical impact timestamps.

### Law 3 — Real Physical Contact & Real-Geometry Fracture
- If a script says *"the cart smashed into the market crates"*, the cart's front bumper **must physically reach and collide with the crates** (`cartFrontZ === stackFrontZ`).
- On impact, the crates themselves splinter into individual planks, barrels tip and roll, cargo spills, and a soft volumetric dust cloud expands at the exact contact zone.
- For magical/diegetic UI objects (e.g., floating word-counters, seals, glowing crystals): never hard-cut a static 2D canvas swap (`1 -> 0`). Pair **live progressive procedural cracks** + high-frequency tremor + **real 3D faceted tumbling shards (`evaluateBouncingBody`)** that bounce on `floorY` and cool in color + wispy rising smoke!
- **UV Orientation Check:** Always map numerals/icons onto upright `CircleGeometry` / `PlaneGeometry` faces (`z = ±thickness/2`) — NEVER onto rotated `CylinderGeometry` top caps whose UVs rotate 90°!

### Law 4 — Mechanical Clearance & Single-Axis Hinge Safety (`0.00 cm` Prop-to-Prop Clipping)
- **Hanging / Swinging Props (Signs, Chandeliers, Swings, Lanterns):** Guarantee explicit geometric clearance between the swinging body and its wall bracket/brace at maximum storm deflection (`>= +0.14u` horizontal clearance from diagonal braces, `>= +0.20u` drop chains below horizontal arms), and constrain hinged signs to pure single-axis rotation around the support bar (`rotation.x` only, `rotation.z = 0`).
- **Open Fireboxes & Recessed Openings:** Never block internal 3D flames/objects with a solid `BoxGeometry` front face — construct recesses from a backplate + left/right cheeks + lintel/lip so flames and logs sit visibly inside the opening.
- **Ladles & Rattling Lids:** Hinge rattling pot lids away from the ladle/spoon side so neither intersects during boil hops.
- **Foreground Isolation:** Never place one showcase prop along the camera-to-subject line of sight of another active prop.

### Law 5 — Camera-Safe Smart Weather & Zero Coplanar Z-Fighting Puddles
- **Camera Near-Exclusion Rain/Snow (`distFromCam > 1.85u`):** In every particle/rain loop, hide or scale-zero any streak closer than `1.85u` to `camera.position` so thick gray rain bars NEVER slice across a character's face or foreground prop!
- **Zero Coplanar Puddle Flicker (`Anti-Z-Fight Guardrail`):**
  - Never place two overlapping translucent puddle sheets at the same `Y` coordinate! Enforce a strict separation filter (`dist >= (r1 + r2) * 1.04`) + staggered micro-Y (`+0.003 * idx`) + `depthWrite: false` + `polygonOffset: true` (`polygonOffsetFactor: -1, polygonOffsetUnits: -2`).
  - Elevate concentric raindrop ripple rings (`+0.014u` above puddle, `renderOrder = 3`, stronger `polygonOffset`) so rings shimmer crisply with zero flickering.
  - Trigger **translucent azure 3D Splash Crowns (`opacity ~0.58`, small droplets `0.026–0.048u`)** whenever wheels or boots cross a puddle — never opaque milky-white spheres!

---

## 2. How to Apply `v5.2` to Any New Story (Composition Matrix)

When reading a new script, map every non-character story beat directly onto `objectPhysics.js` primitives rather than copying old props verbatim:

| Story Event (Any Genre / Biome) | Mechanical Decomposition | `objectPhysics.js` Primitives to Combine |
| :--- | :--- | :--- |
| **Vehicle / Cart / Chariot / Train / Wheel Failure** | Separate chassis + 4 spoked wheels + breakable sideboards + axle stub | `computeWheelAngle` + `evaluateDetachedWheel` + `evaluateSpringImpulse` + `applyHitStop` + `evaluateBouncingBody` |
| **Crash / Collapse (Crates, Bridge, Wall, Tower)** | Real individual planks / bricks / barrels / cargo | `applyHitStop(48ms)` + `evaluateBouncingBody` + `evaluateRollingBarrel` + `evaluateCameraShake` |
| **Cooking / Magic Cauldron / Forge / Campfire** | Open recessed hearth + 3D flames + embers + hinged rattling lid + bubbles + swirling steam | `evaluateSpringImpulse` (lid pops) + sinusoidal flame/bubble loops |
| **Knocking / Opening Door, Gate, Vault, Chest** | Frame + exact-edge `hingePivot` + separate `handlePivot` / knocker + glowing interior + floor light spill | `evaluateSpringImpulse` (knocks + seam dust) + elastic `easeOutBack` hinge open |
| **Passage of Time (Clock, Sundial, Windmill, Gears)** | Independent hands / pendulum / rotor blades + dynamic sun color & angle | `evaluateTimeLapseClock` (smooth tick → spin ramp) |
| **Cracking / Shattering Seal, Ice, Glass, Medallion** | Upright face + progressive canvas cracks + 12–16 real 3D faceted shards + smoke / reassembly sparkles | `evaluateBouncingBody` + tremor + `evaluateCameraShake` |
| **Storm / Wind / Rain / Puddles / Splashes** | Camera-safe rain (`>1.85u`) + non-overlapping `polygonOffset` puddles + ripple rings + clearance-safe hanging signs/flags | `evaluateWindSway` + `evaluateBouncingBody` (translucent splash droplets) |

---

## 3. Verified `v5.2` Visual Benchmarks (`1080×1920 @ 30fps`, `consoleErrors: 0`)

All 6 mechanical families and all 5 laws were visually proven across 3 dedicated `1080×1920 @ 30fps` test demos (`18/18` inspected keyframe tiles + user approval):
1. **`Obj-1` (`obj_01_cart_wheel_snap_crash.mp4`, `5.0s`):** Zero-Treadmill spoked wheels → puddle splash crown → real FR axle snap + wood splinters + chassis drop + gyroscopic wheel topple flat onto stone → physical crate/barrel collision (`48ms` Hit-Stop) → 24 planks + 6 sideboards + oranges + glossy bricks + rolling barrels + dust cloud.
2. **`Obj-2` (`obj_02_pot_door_clock.mp4`, `4.8s`):** Open brick firebox with roaring 3D flames & embers + hammered copper pot + hinged rattling lid + clearance-safe wooden ladle + swirling steam → 3-knock vibrating oak door + dust puffs + turning brass lever + inward hinge swing + golden light spill → Roman-numeral Town Clock racing in Time-Lapse (`3:30 → 8:08`) with dawn sunrise shift.
3. **`Obj-3` (`obj_03_counter_shatter_weather.mp4`, `4.2s`):** Upright glowing `1` → progressive glowing crack web → 14 real 3D ceramic shards bouncing & cooling onto a single Z-fight-free rippling puddle + burnout smoke + charred `0` → golden `1000` dawn reassembly + storm-swaying clearance-safe hanging `المخبز / BAKERY` sign + camera-safe smart rain (`0%` near-lens bars).
