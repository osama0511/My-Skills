# v5.1 Disney Animation, Open-Ended Facial Composer, Stair IK & Interactive Prop Doctrine

This manual codifies the **7 engine-level animation & facial laws** engineered and visually verified across **5 dedicated 1080×1920 @ 30fps MP4 demos + 90° exact side-profile check (`consoleErrors: 0`)** after diagnosing static-mannequin & treadmill-walk flaws on full-length v5.0 production footage (*Sami Viral Short*, 170.87s `/rea-video` forensic teardown).

**Core Modules:**
- [`templates/plushFeltPuppet3D.js`](../templates/plushFeltPuppet3D.js) — 3D Seamless Plush Puppet Rig (`composeExpression`, `applyRigState`, `headSurfaceZ` flush mouths, Torso/Head Collision-Safe 2-Bone Arm IK + `palmOffset` + `getHeadSurfacePoint`, 2-Bone Leg IK, Automatic Floor-Plane Sole Clamp, `createArticulatedStorybook`).
- [`templates/plushAnimator.js`](../templates/plushAnimator.js) — Disney 12-Principles Keyframe Animator (`EASE`, `evaluateKeyframeRig`, `evaluateKeyframeExpression`, Zero-Treadmill `evaluatePathWalk`, Zero-Clipping `evaluateStairWalk`, `computeArcReachPoint`, `applyAutoLife`, `computeSpeechEnvelope`, `computeLookAtAngles`).

---

## Law 1 — Zero-Treadmill Displacement-Driven Locomotion (`evaluatePathWalk`)
**NEVER call a time-driven walk cycle (`Math.sin(t * speed)`) on a stationary puppet!** Marching legs while `root.position` stands still instantly destroys immersion.
- Always move walking puppets via **`evaluatePathWalk(waypoints, t, { strideLength: 1.08, defaultFloorY, startYaw, endYaw })`**.
- **Mathematical Guarantee:**
  - `stridePhase = (distTraveled / strideLength) * 2 * Math.PI`
  - `walkBlend = smoothstep(0.04, 0.36, groundSpeed)`
  - Whenever `groundSpeed === 0`, `walkBlend === 0`: legs **automatically stop and plant solidly** with grounded weight-shift — it is mathematically impossible to walk in place!

---

## Law 2 — Open-Ended Contextual Facial Composer & 3D Facial FX (`composeExpression`)
**NEVER trap story emotions inside 8 fixed enum names.** When a story calls for sobbing tears, shy blushing whispers, clenched determination, nervous sweat, or star-struck wonder, **invent custom context-specific expressions directly** via `puppet.composeExpression(spec, t)` (or smoothly animate between them via `evaluateKeyframeExpression(exprKeys, t, EXPRESSION_PRESETS)`):

| Channel Group | Composable Parameters |
| :--- | :--- |
| **Independent Brows** | `browLiftL`, `browLiftR`, `browTiltL`, `browTiltR`, `browSqueeze` (`0..1` inward furrow!) |
| **Independent Eyes & Lids** | `eyeModeL/R`: `'open'` \| `'wide'` \| `'star'` \| `'happy'` (`^`) \| `'blink'` (`u`) \| `'squeeze'` (`> <`); `lidTopL/R` (`0..0.45`); `lidBotL/R` (`0..0.38` lower cheek-push lid for crying/squinting!); `eyeLookX/Y` |
| **10 Flush Mouth Shapes** | `'smile'`, `'warm_open'`, `'open_laugh'` (`D` + tongue), `'whisper_o'`, `'shock_o'`, `'tremble_cry'`, `'grit_teeth'`, `'pout'`, `'smirk'`, `'frown'`, plus continuous `mouthOpen`, `mouthWidth`, `mouthQuiver`, `mouthOffsetX` |
| **Real-Time Dynamic Blush** | `blush` (`0.0..2.0`, baked dynamically into `headGeo` vertex colors — pale shock `0.45` -> warm normal `1.0` -> deep shy/crying flush `1.7`, zero 3D cheek discs!) |
| **3D Diegetic Facial FX (`fx`)** | `tears: 'none' \| 'welling' \| 'streaming' \| 'burst'` (glossy translucent 3D pools + 6 curved-cheek falling droplets!), `sweat: 0..1`, `sparkles: 0..1`, `breathPuff: 0..1`, `headTremble: 0..1` |

- **Natural Speaking Cadence (`computeSpeechEnvelope`):** NEVER freeze an open `D` mouth across 3+ seconds of speech or whispers! Modulate `mouthOpenOverride` with `computeSpeechEnvelope(t, [[t0, t1], ...])` so mouths articulate rhythmic syllables and close gently on pauses.

---

## Law 3 — Surface-Conforming Flush Mouths (`headSurfaceZ` — Zero 90° Side-Profile Protrusion!)
- Every mouth line (`makeFlushLineMouth`) and open mouth cavity (`makeConformedPatchGeo`) is projected vertex-by-vertex onto the exact analytical ellipsoid `headSurfaceZ(x, y)` (anchored at `MOUTH_Z = 0.4523`, NOT floating at `0.484`!) with `polygonOffset`.
- Verified at exact **90° side profile** (`side_profile_mouth_sheet.jpg`) across Smile, Open Laugh `D`, and Surprised `o` — **0% protruding beak artifact from any camera angle `0°–360°`**.

---

## Law 4 — Disney 5-Phase Keyframe Acting, Floor-Plane Sole Clamp & Auto-Life
**NEVER hold a single static enum pose (`ActionDive`, `PanicReach`, `Idle`) across an entire shot!**
1. **5-Phase Action Structure (`evaluateKeyframeRig`):** Every major physical beat MUST animate through `Anticipation (crouch/squash) -> Launch (stretch 1.20+) -> Dynamic Mid-Air/Peak Action (every joint evolving!) -> Impact Squash (0.75–0.80 + radial dust + camera jolt) -> Overshoot Recovery & Settle`.
2. **Automatic Exact Floor-Plane Sole Clamp (`preventFloorPenetration = true` in `applyRigState`):** Evaluates the world Y of heel, mid-sole, and toe bottom points of BOTH boots after squash/pitch and lifts `pelvis.position.y` automatically whenever any sole would dip below `floorY` -> **mathematically 0.00 cm boot-into-floor clipping** during deep crouches & impact landings!
3. **Auto-Life Living Layer (`applyAutoLife`) + Eye Contact (`computeLookAtAngles`):** Run `applyAutoLife` on **EVERY actor in EVERY frame** (including background actors — zero frozen statues!) for asynchronous breathing, grounded hip weight shift (when stationary), varied-interval curved `u` blinks, and real Eye Contact tracking between speakers and props.

---

## Law 5 — Collision-Safe 2-Bone Arm IK (`Torso/Head Keep-Out` + `palmOffset` + `getHeadSurfacePoint`)
- `armL` & `armR` automatically push elbows and wrists outside BOTH the plush torso ellipsoid AND the **live-rotated head ellipsoid** (accounting for real-time `headPitch`/`headYaw`/`headRoll`!).
- **Outward Arcing Reach (`computeArcReachPoint`):** Whenever a hand transitions between rest and a cross-body/forehead target, bow the trajectory slightly outward (`+Z` / outward `X`) and **always hand off using the nearest side arm** so arms NEVER cut across the chest.
- **Forehead/Cheek/Chin Gestures (`puppet.getHeadSurfacePoint(hx, hy, clearance)`):** Compute forehead wipes (`hy = 0.22, clearance = 0.17`), chin touches, or throat grabs directly outside the live-rotated felt skin -> **0.00 cm head penetration**.
- **Exterior Prop Grasping (`palmOffset = 0.095`):** Because `wrist` sits at the sleeve cuff (`0.095u` behind palm center), pass `palmOffset: 0.095` to `reachHandToWorld` / `solveIKToLocalTarget` when touching prop exteriors so the **plush palm surface** kisses the cover/object cleanly instead of sinking inside it!

---

## Law 6 — Zero-Clipping Brick Stair Climbing (`evaluateStairWalk` + `2-Bone Leg IK`)
Standard sine walks sink boots straight into stair risers and float on landings. Always climb stairs with **`evaluateStairWalk(stairs, t, opts)`**:
1. **Chibi Boot Tread-Depth Law:** Because plush boots extend `+0.417u` ahead of the ankle (`0.59u` total length), stair treads MUST satisfy **`stepDepth >= 0.84u`** (`0.88u` recommended, `stepHeight = 0.26–0.30u`) with ankle landing at `dStep * 0.34`, guaranteeing **`>= +0.16u` clean air clearance** in front of every vertical riser!
2. **Lift-First Swing Trajectory:** Swinging foot lifts vertically (`0.0–0.34`) *before* advancing horizontally (`0.26–0.94`) so toes clear every stair nose cleanly.
3. **Pythagorean Max-Reach Pelvis Clamp:** Analytically caps world pelvis height via `maxPelY = footY + 0.34 + sqrt(0.755^2 - horizDist^2)` for BOTH feet so planted rear boots **NEVER hover even 1 mm** on any step or the top platform!
4. **2-Step Pivot Turn at Top Landing:** When turning toward `endYaw` after finishing stairs, rotate BOTH planted world foot positions around the landing center with a subtle alternating lift -> **0% leg crossing or boot stacking**!

---

## Law 7 — Logical Prop Orientation, Interactive Tools & 3/4 Dialogue Framing
1. **Books Open Toward the Reader's Eyes (`rotation.y = readerYaw + Math.PI`):** Never open a book facing the camera while the character stares at the back cover! Use **`createArticulatedStorybook()`** oriented toward the reader's face (`rotation.x = -0.82`) viewed from an **elevated side-3/4 reading camera**, with exterior cover grips (`palmOffset: 0.095`) and real 3D curved page-flipping (`getTurningPageCornerWorld()`).
2. **Under-Palm Hanging Tools (`hand_lantern`):** Hang tall-bail lanterns strictly **below the bottom curve of the plush palm (`palmWorld.y - 0.105`)** with damped gravity-pendulum swing -> **0.00 cm palm-to-cap intersection** and cozy dynamic face bounce light!
3. **Open 3/4 Front-Biased Dialogue Camera:** When two characters converse or exchange props (Demo 2), stage them open 3/4 toward camera (`±0.44..±0.48 rad`, NEVER flat 90° profile!) so BOTH adorable faces, eye contact, and facial expressions read clearly throughout the interaction.
