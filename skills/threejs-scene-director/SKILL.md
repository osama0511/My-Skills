---
name: threejs-scene-director
description: >-
  Direct, block, frame, light, and audit programmatic Three.js video and
  animation scenes (9:16 vertical shorts or 16:9 landscape; 3D volumetric or
  2.5D flat/cutout/inked characters in 3D environments). Enforces quantitative
  blocking, camera lens/180-degree continuity, contrast/separation lighting,
  and a mandatory pre-render screen-space overlap/framing audit gate.
---

# Three.js Scene Director

Use this skill whenever building, directing, editing, or troubleshooting **programmatic Three.js video/animation scenes** (vanilla Three.js, React Three Fiber, or Remotion + Three.js), in either **9:16 vertical (`aspect = 0.5625`)** or **16:9 landscape (`aspect = 1.7778`)**, with **3D volumetric** or **2.5D flat/cutout/inked** characters.

Skip this skill for pure 2D Canvas/SVG graphics, static UI layouts, or non-Three.js renders.

---

## Non-Negotiable Shared Math Contract

All three components (`references/blocking-and-camera.md`, `references/lighting-and-separation.md`, and `scripts/audit-overlap.js`) share one exact coordinate convention:

- **Coordinate System:** Three.js Standard Right-Handed Y-Up (`WORLD_UP = (0, 1, 0)`), ground plane `y = 0`.
- **Character Scale:** Parameterize height as `H` (default human `H = 1.75` units, eye level `eyeY = 0.91 * H ≈ 1.60`, shoulder half-width `rW = 0.15 * H`).
- **Camera Basis (`getCameraBasis(camera)` exported from `scripts/audit-overlap.js`):**
  - `camForward` = unit camera look direction (`T - C`), horizontal `camForwardXZ`
  - `toCam = -camForward` (`C - T`), horizontal `toCamXZ = -camForwardXZ`
  - `camRight = normalize(cross(camForward, WORLD_UP))` (Screen Right `+X`), horizontal `camRightXZ`
  - `camUp = normalize(cross(camRight, camForward))` (Screen Up `+Y`)
- **Unified Azimuth (`θ`) & Elevation (`φ`) Around Subject `S`:**
  - `θ = 0°` along `toCamXZ` (front/camera axis), `+90°` along `+camRightXZ`, `-90°` along `-camRightXZ`, `±180°` along `camForwardXZ` (directly behind subject).
  - `dirXZ(θ) = toCamXZ * cos(θ) + camRightXZ * sin(θ)`
  - `dir(θ, φ) = dirXZ(θ) * cos(φ) + WORLD_UP * sin(φ)`
  - **Sign Guard:** `+φ` raises a light or camera **above** target (`High Angle` camera has `elevation φ > 0`, `lookPitch = -φ < 0`; `Low Angle` has `elevation φ < 0`, `lookPitch = -φ > 0`).
- **FOV Rule:** `THREE.PerspectiveCamera.fov` is **always Vertical FOV (`vFOV`)** in degrees. Compute `hFOV = 2 * atan(tan(vFOV / 2) * aspect)`, `visH(d) = 2 * d * tan(vFOV / 2)`, `visW(d) = visH(d) * aspect`. Use `filmGauge = 35` with `setFocalLength(f)` so `9:16` does not collapse into a slit.

---

## Mandatory 3-Step Execution Workflow

Execute these three steps **strictly in order** for every shot or camera cut. Never invent subjective prose rules—read the target reference file and apply exact numbers/formulas.

### Step 1 — Blocking, Staging & Camera
**Read:** `references/blocking-and-camera.md`

1. **Lock Aspect & Safe Zones:**
   - `16:9`: horizontal safe `ndcX ∈ [-0.90, +0.90]`, `headroomRatio = (1 - maxNdcY) / 2 ∈ [0.05, 0.12]` (`CU–FS`).
   - `9:16`: horizontal safe `ndcX ∈ [-0.84, +0.76]` (clears right 12% icons), `headroomRatio >= 0.12` (`maxNdcY <= +0.76`, clears top 12% UI), keep eyes above `ndcY = -0.56` (bottom 22% UI) and body crop above `ndcY = -0.50` (bottom 25% UI).
2. **Place Characters via Verified Formations (§5):** Use the projection-verified `I`, `A`, `L`, or `4-Player 2×2 Z` coordinate presets (`overlapRatio = 0.000`). In `9:16`, rely on Z-staggering rather than flat horizontal lines. Separate depth tiers into `FG (0.6–1.8H)`, `MG (1.8–4.5H)`, and `BG (4.5–12H+)`.
3. **Solve Camera & Continuity (§2–§4, §7):**
   - Place camera with `frameSubject()` using the `16:9` / `9:16` shot-size table (`ECU`–`ELS`, `OTS`). Avoid forbidden joint crops (`neck 0.83–0.87H`, `elbow 0.58–0.62H`, `wrist 0.46–0.50H`, `knee 0.25–0.31H`, `ankle 0.04–0.09H`).
   - Lock the **180° Line of Action** (`sideOfAxis(C, M, L)` sign invariant across cuts), reverse eyeline match (`|δ_A - δ_B| <= 2°`, `|eyeNdcY_A - eyeNdcY_B| <= 0.04`), and jump-cut guard (`|Δθ| >= 30°`, floor `20°`, OR `>= 1.35×` scale change).
   - Clear **Visual Tangents** (`>= 0.03` screen units = `>= 0.06` NDC from head/neck/silhouette to horizon, poles, and borders).
4. **2.5D Cutout Constraints (§6, if applicable):** Clamp viewing angle `α_edge >= 25°` (`|planeNormal · toCamXZ| >= 0.4226`, sweet spot `>= 45°`), enforce `>= 0.05` world-unit camera-depth layer separation, and never use full spherical `lookAt` billboarding on grounded actors.

### Step 2 — Lighting, Separation & Atmospheric Depth
**Read:** `references/lighting-and-separation.md`

1. **Color & Shadow Pipeline First (§7–§8):** Enable `THREE.ColorManagement.enabled = true`, `renderer.outputColorSpace = THREE.SRGBColorSpace`, `renderer.toneMapping = THREE.ACESFilmicToneMapping`, `renderer.shadowMap.enabled = true`, `renderer.shadowMap.type = THREE.PCFSoftShadowMap`.
2. **Build Camera-Relative Light Rig (§1–§3):** Pass the Step 1 camera `basis` (`getCameraBasis(camera)`) into `buildCharacterLightRig`:
   - **Key** (`castShadow = true`): `θ = keySide * [35°, 50°]` (`[65°, 95°]` dramatic), `φ ∈ [30°, 48°]`, never `|θ_key| < 22°`.
   - **Fill** (`castShadow = false`): `-keySide * [40°, 70°]`, `φ ∈ [8°, 25°]`, scaled to target mood contrast ratio (`High-Key 1.5–2.2:1`, `Natural 3–4.5:1`, `Dramatic 6–9:1`, `Noir 12–18:1+`).
   - **Rim** (`castShadow = false`): `-keySide * [135°, 165°]` (`2.36–2.88 rad`), `φ ∈ [25°, 50°]`.
   - **Anti-Flat Bans:** `AmbientLight <= 0.12` (default `0`), cap `HemisphereLight` by mood (`0.12 / 0.25 / 0.50 / 0.70`), zero raw `#FFFFFF` lights, and scale all `SpotLight`/`PointLight` intensities with `physicalLightIntensity(E, d, 2) = E * d²`.
3. **Enforce Figure-Ground Separation (§4):** Pass `auditFigureGroundSeparation(L_subj, L_bg)` (`ΔL >= 0.12` min / `>= 0.20` target, `CR >= 2.2:1` min / `>= 3.0:1` target, `ΔZone >= 2.0`), warm/cool `|K_key - K_bg| >= 1800 K`, and cap `S_bg <= 0.40`.
4. **2.5D Lighting & Shadow Discipline (§5, §7):** For 2.5D planes, never rely on rear directional rim alone (`dot(N, L_rim) <= 0`); apply `createCylindricalNormalMap(0.55|0.85)` or 2D alpha-offset edge-rim + BG luminance drop/halo, plus `shadowSide = THREE.DoubleSide`, `alphaTest = 0.5`, and `shadow.normalBias = 0.008` (`0.03` for 3D). Keep key shadow frustum `<= 0.012 m/texel` (`2048` map, `<= 2` casters) and ground feet with a `y = 0.005` contact decal.
5. **Atmospheric Depth (§8):** Calibrate `Fog` / `FogExp2` via `calibrateSceneFog` so hero haze `<= 7%` (explicitly passing rear actor `dMidgroundFar` in `9:16` Z-staggered shots) and BG haze `∈ [35%, 65%]` with lifted BG black floor (`L_min >= 0.08`).

### Step 3 — Mandatory Pre-Render Audit Gate
**Run:** `scripts/audit-overlap.js`

Before approving or rendering **any** shot or keyframe cut, execute `auditScene(camera, characters, backgroundProps, options)` on the live Three.js scene objects:

```js
import { auditScene, applySuggestedOffsets, getCameraBasis } from './scripts/audit-overlap.js';

// Run on every camera cut / key blocking beat (pass { object, id, role, is25D, isOtsFg } or raw Object3D)
let report = auditScene(camera, characters, backgroundProps, {
  aspectPreset: 'auto', // auto-detects '9:16' (<=0.75) or '16:9' (>=1.2)
  shotType: 'standard', // 'standard' | 'closeup' | 'medium' | 'wide' | 'establishing'
});

for (let attempt = 0; !report.passed && attempt < 3; attempt++) {
  if (report.suggestedOffsets.length > 0) {
    applySuggestedOffsets(characters, report); // shifts actors in world space via camRight / camForwardXZ
  } else {
    // Handle BEHIND_CAMERA, EDGE_ON_25D, or severe camera framing issues by adjusting camera/yaw
    break;
  }
  report = auditScene(camera, characters, backgroundProps, { aspectPreset: 'auto', shotType: 'standard' });
}

if (!report.passed) {
  throw new Error(`Pre-render audit failed (${report.summary.errorCount} errors): ${JSON.stringify(report.violations)}`);
}
```

---

## Hard Pre-Render Gate Policy (No Bypass)

- **DO NOT approve, export, or render a scene if `report.passed === false` (`errorCount > 0`).**
- **Mandatory Remediation Loop:** When `auditScene` reports errors (`LOS_OCCLUSION`, `CHARACTER_OVERLAP`, `PROP_OCCLUSION`, `HEAD_CLIPPED`, `EDGE_CLIPPED`, `OUT_OF_FRAME`, `BEHIND_CAMERA`, critical `EDGE_ON_25D` `< 12°`), you MUST apply `suggestedOffsets` (or fix the camera, blocking formation, prop placement, or 2.5D yaw) and **re-run `auditScene` until `report.passed === true`**.
- **Warning Discipline:** Resolve `VISUAL_TANGENT`, `BOTTOM_UI_OVERLAP` (`9:16`), `EXCESSIVE_HEADROOM`, and `EDGE_ON_25D` (`< 25°`) warnings before final render unless explicitly justified by shot intent (or set `failOnWarnings: true` for strict production renders).
- **OTS Shots:** Tag foreground shoulder actors with `{ object, isOtsFg: true }` (or `role: 'ots_fg'`); the auditor permits outer-edge crop and lower-torso overlap while still hard-failing if the BG character's `headTop` (`0.92H`) or `eye` (`0.91H`) is occluded.

---

## 4 Core AI Failure Modes — Direct Prevention Map

| AI Failure Mode | Quantitative Rule | Authoritative Reference | Automated Gate |
|---|---|---|---|
| **1. Characters behind / occluding each other** | Verified `I/L/A/2×2 Z` presets (`0.000` overlap); non-OTS `overlapRatio <= 0.10`, gap `>= 0.06` NDC; OTS BG face `0.00` | `references/blocking-and-camera.md` (§5, §8.1) | `auditScene` → `LOS_OCCLUSION`, `CHARACTER_OVERLAP`, `PROP_OCCLUSION` + `suggestedOffsets` |
| **2. Flat, lifeless lighting** | `AmbientLight <= 0.12` (default `0`), `HemisphereLight` mood cap, `|θ_key| >= 22°`, K:F contrast table, `decay = 2`, zero `#FFFFFF` lights | `references/lighting-and-separation.md` (§2, §3) | `buildCharacterLightRig` + §9 checklist |
| **3. Subject blending into background** | Linear `ΔL >= 0.12` (`>= 0.20` target), `CR >= 2.2:1`, `ΔZone >= 2.0`, `|K_key - K_bg| >= 1800 K`, `S_bg <= 0.40`, Rim `θ = -keySide*[135°,165°]`, 2.5D cylindrical normal/edge-rim, BG fog `35%–65%` | `references/lighting-and-separation.md` (§4, §5, §8) | `auditFigureGroundSeparation` + `calibrateSceneFog` |
| **4. Disorienting / badly cropped camera** | `vFOV` via `filmGauge = 35`, 180° `sideOfAxis` lock, jump-cut `|Δθ| >= 30°`, safe `headroomRatio`, forbidden joint-crop ban, tangents `>= 0.03` screen (`0.06` NDC), 2.5D `α_edge >= 25°` | `references/blocking-and-camera.md` (§1–§4, §6–§8) | `auditScene` → `HEAD_CLIPPED`, `EDGE_CLIPPED`, `OUT_OF_FRAME`, `VISUAL_TANGENT`, `BOTTOM_UI_OVERLAP`, `EDGE_ON_25D` + `validateCameraShot` |
