# Humanoid Mocap Animation Pipeline & On-Demand Sourcing Guide (`V7.2`)

> **GOLDEN RULE — ZERO ROBOTIC `Math.sin` BODY WALKS:**
> NEVER animate full-body walking, running, jumping, dancing, kneeling, talking gestures, or physical acting with raw `Math.sin(t)` Euler loops!
> ALWAYS drive our original **`plushFeltPuppet3D.js`** characters with real 3D skeletal motion capture via **`templates/mocapRetargeter.js`** (zero Blender needed, 100% deterministic `mixer.setTime(t)` for 30/60fps video rendering, automatic 2-bone Arm IK collision guard + 2-bone Leg IK `0.00 cm` ground lock).

---

## The 4-Tier Animation Sourcing Ladder (How to Get or Create ANY Motion!)

Whenever a story calls for a character action, walk down these 4 tiers in strict order:

### Tier 1 — Instant Offline Core Pack (46 Bundled CC0 Quaternius UAL1 Clips — `0` Seconds!)
Every scaffolded project already ships with `public/anim/AnimationLibrary_Godot_Standard.gltf` + `.bin` (`4.0 MB`, CC0 1.0 Public Domain, **46 clean looping & action clips**):

| Category | Exact Clip Names (Copy-Paste into `evaluateMocapTimeline`) |
| :--- | :--- |
| **Locomotion** | `Walk_Loop`, `Walk_Formal_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Crouch_Fwd_Loop`, `Crouch_Idle_Loop`, `Swim_Fwd_Loop`, `Swim_Idle_Loop` |
| **Talking & Social** | `Idle_Loop`, `Idle_Talking_Loop`, `Idle_Torch_Loop`, `Sitting_Enter`, `Sitting_Idle_Loop`, `Sitting_Talking_Loop`, `Sitting_Exit` |
| **Props & World** | `Interact`, `PickUp_Table`, `Push_Loop`, `Fixing_Kneeling`, `Driving_Loop` |
| **Action & Drama** | `Jump_Start`, `Jump_Loop`, `Jump_Land`, `Roll`, `Roll_RM`, `Dance_Loop`, `Hit_Chest`, `Hit_Head`, `Death01` |
| **Combat & Magic** | `Punch_Enter`, `Punch_Jab`, `Punch_Cross`, `Sword_Idle`, `Sword_Attack`, `Spell_Simple_Enter`, `Spell_Simple_Idle_Loop`, `Spell_Simple_Shoot`, `Spell_Simple_Exit`, `Pistol_*` |

### Tier 2 — On-Demand 2,500+ Real Human Optical Mocap Clips (`una-dinosauria/cmu-mocap` via `fetchMocapClip.mjs` — `2` Seconds!)
When the story needs a **custom or rare action NOT in the 46 UAL clips** (e.g., climbing a ladder, carrying a heavy box, sweeping, boxing, limping, kicking a ball, opening a door, falling backwards, waving excitedly, crying/slumping):

```powershell
# 1. Search BOTH the 46 UAL clips AND 2,500+ CMU-Mocap clips (English OR Arabic keywords!)
node scripts/fetchMocapClip.mjs --search "climb ladder"
node scripts/fetchMocapClip.mjs --search "حمل صندوق"
node scripts/fetchMocapClip.mjs --search "wave"

# 2. Download the winning real .bvh directly into public/anim/ in 1 second:
node scripts/fetchMocapClip.mjs --cmu 13_29 --out public/anim

# 3. Load it in src/main.js with the EXACT same `loadMocapLibrary()` API!
```
**Pro Tip for Raw CMU `.bvh` Clips:** CMU captures often have 1–2s of standing T-pose at the beginning and end. Use `clipOffset` (e.g. `clipOffset: 1.4`) inside `evaluateMocapTimeline` to start right on the peak action, and mix UAL + CMU clips seamlessly on the **exact same timeline** using per-beat `retargeter`:
```js
const ual = await loadMocapLibrary('/anim/AnimationLibrary_Godot_Standard.gltf');
const climbBvh = await loadMocapLibrary('/anim/cmu_13_29.bvh', { clipName: 'CMU_Climb' });

const BEATS = [
  { start: 0.0, end: 2.8, clip: 'Walk_Loop',  retargeter: ual,      speed: 1.05 },
  { start: 2.8, end: 6.0, clip: 'CMU_Climb',  retargeter: climbBvh, clipOffset: 1.2, fadeIn: 0.35 },
];
```

### Tier 3 — External Humanoid Libraries & AI Text-to-Motion Drop-In (Zero Code Changes!)
`mocapRetargeter.js` auto-detects Rigify (`DEF-*`), Mixamo (`mixamorig*`), UE5 Mannequin (`upperarm_l`), and CMU/SMPL BVH bone names, auto-aligns `+Z/-Z` forward facing, and auto-matches `-X/+X` left/right limbs! So any of these drop right into `public/anim/` and work immediately:
1. **Quaternius Universal Animation Library 2 (`UAL2_Standard.glb`, CC0, 130+ additional clips):** Download free from `https://quaternius.itch.io/universal-animation-library` -> place in `public/anim/` -> inspect clip names with `node scripts/fetchMocapClip.mjs --list public/anim/UAL2_Standard.glb`.
2. **Mixamo / ActorCore (`.glb`):** Export any Mixamo animation ("With Skin" or "Without Skin", convert `.fbx` -> `.glb` or download `.glb`) -> drop in `public/anim/` -> load with `loadMocapLibrary('/anim/mixamo_clip.glb')`.
3. **AI Text-to-Motion (`MDM` — Motion Diffusion Model, or `MoMask`):** For bespoke fantasy/stylized actions that exist in NO mocap database, generate a standard `.bvh` from text (e.g. via HuggingFace Space / Colab running MDM or MoMask) -> drop `.bvh` into `public/anim/` -> load directly with `loadMocapLibrary('/anim/ai_motion.bvh', { clipName: 'AI_Custom' })`!

### Tier 4 — Directorial Layering on Top of Real Mocap (Props, Look-At & Expressions!)
Never throw away real mocap body weight just because a character holds a prop or looks at another character! Layer them cleanly:
1. **Holding Props While Walking/Talking (`applyUpperBodyPropOverlay`):**
   ```js
   const { rig } = evaluateMocapTimeline(ual, BEATS, t, { torsoW: 0.90, torsoH: 0.90 });
   // Override ONLY the right hand to hold a lantern forward while legs, hips, torso & left arm stay 100% real mocap!
   applyUpperBodyPropOverlay(rig, {
     side: 'R',
     targetLocal: [0.56, 0.54, 0.56],
     poleDir: [0.7, -0.5, -0.3],
     handPose: 'fist',
     blend: 1.0,
   });
   puppet.applyRigState(rig, { floorY: groundY, preventFloorPenetration: true });
   ```
2. **Head Look-At & Facial Expressions:** Pass `headLookYaw` / `headLookPitch` inside `opts` (adds smoothly on top of natural mocap head sway!), then call `puppet.applyExpression(expr, { t, mouthOpen, eyeMode })` for all 43 plush expressions + blinks + lip-sync!

---

## MANDATORY ZERO-SLIP GROUND SPEED LAW (No Treadmill / Foot-Skating!)

NEVER invent an arbitrary `z = lerp(startZ, endZ, u)` speed for walking or jogging! ALWAYS measure the exact planted-foot velocity straight from the clip using **`retargeter.measureClipGroundSpeed()`**:

```js
const WALK_SPEED = 1.06;
const JOG_SPEED  = 1.24; // slightly brisk, energetic natural jog

// Exact zero-slip world units/sec matching the puppet's scale & legStrideScale:
const walkUps = ual.measureClipGroundSpeed('Walk_Loop', {
  speed: WALK_SPEED, scale: puppetScale, legStrideScale: 1.08,
});
// Running/jogging has an airborne flight phase -> multiply mid-stance speed by 1.38–1.45!
const jogUps = ual.measureClipGroundSpeed('Jog_Fwd_Loop', {
  speed: JOG_SPEED, scale: puppetScale, legStrideScale: 1.22,
}) * 1.42;

// Integrate world travel strictly from measured ground speed (with 0.20s smooth accel/brake):
const endZ = startZ - jogUps * activeRunSeconds;
```

**Verify every new mocap clip with `node scripts/fetchMocapClip.mjs --list <file>` and a 6-frame `proof_sheet.png` before full 60fps/2K60 export!**
