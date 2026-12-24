# Blocking, Staging & Camera Engineering Reference (`threejs-scene-director`)

> Engineering translation of Steven D. Katz, *Film Directing Shot by Shot* (1991), into exact Three.js right-handed Y-up vector math, dual-aspect framing (`9:16` Vertical Shorts & `16:9` Landscape), dual-character constraints (`3D Volumetric` & `2.5D Flat/Cutout/Inked`), and automated fixes for AI scene failure modes **#1 (Character Occlusion)** and **#4 (Badly Cropped / Disorienting Cameras)**.

---

## 1. Mandatory Three.js Math Contract & Frame Constants

### 1.1 Coordinate System & Character Scale (`H`)
- **World Frame:** Right-handed Y-Up, `WORLD_UP = new THREE.Vector3(0, 1, 0)`, ground plane `y = 0`.
- **Parameterized Height `H`:** Express all blocking distances and vertical crop targets in multiples of subject height `H` (default human `H = 1.75` units).

| Anatomical Landmark | Fraction of `H` | Default (`H = 1.75`) | Framing / Camera Use |
|---|---:|---:|---|
| Crown (Top of Head) | `1.00 * H` | `1.75 m` | `maxNdcY` & `headroomRatio` reference |
| Eye Level (`eyeY`) | `0.91 * H` | `1.60 m` | Neutral eye-level `C.y`, eyeline match |
| Chin / Jawline | `0.87 * H` | `1.52 m` | ECU bottom / CU lower-head reference |
| Neck Midpoint | `0.85 * H` | `1.49 m` | **FORBIDDEN crop zone** (`0.83H–0.87H`) |
| Shoulder Line | `0.82 * H` | `1.44 m` | OTS foreground mask height |
| Mid-Chest | `0.73 * H` | `1.28 m` | MCU aim / safe CU–MCU crop (`0.65H–0.77H`) |
| Elbow / Waist | `0.60 * H` / `0.58 * H` | `1.05 m` / `1.02 m` | **FORBIDDEN crop at elbow** (`0.58H–0.62H`); MS bottom `0.51H–0.54H` |
| Hip / Wrist | `0.48 * H` | `0.84 m` | **FORBIDDEN crop at wrist** (`0.46H–0.50H`) |
| Mid-Thigh | `0.36 * H` | `0.63 m` | Safe MWS / *Plan Américain* bottom (`0.34H–0.40H`) |
| Knee | `0.28 * H` | `0.49 m` | **FORBIDDEN crop zone** (`0.25H–0.31H`) |
| Ankle | `0.06 * H` | `0.11 m` | **FORBIDDEN crop zone** (`0.04H–0.09H`) |
| Shoulder Width (`W`) | `0.26 * H` | `0.46 m` | Bounding half-width w/ arm margin: `rW = 0.15 * H` (`0.26 m`) |
| Head Height / Radius | `0.13 * H` / `0.065 * H` | `0.23 m` / `0.114 m` | Tangent head-clearance circle |

### 1.2 Camera Basis Vectors & Unified Azimuth/Elevation
For camera position `C` and look-at target `T`:
```js
const WORLD_UP = new THREE.Vector3(0, 1, 0);

export function getCameraBasis(C, T) {
  const camForward = T.clone().sub(C).normalize();
  const toCam = C.clone().sub(T).normalize();
  const camForwardXZ = new THREE.Vector3(camForward.x, 0, camForward.z);
  if (camForwardXZ.lengthSq() < 1e-6) camForwardXZ.set(0, 0, -1); // pole guard
  camForwardXZ.normalize();
  const toCamXZ = camForwardXZ.clone().negate();

  // Right-handed Y-up: camForward x WORLD_UP = Screen Right (+X)
  const camRight = new THREE.Vector3().crossVectors(camForward, WORLD_UP).normalize();
  const camRightXZ = new THREE.Vector3().crossVectors(camForwardXZ, WORLD_UP).normalize();
  // Screen Up (+Y)
  const camUp = new THREE.Vector3().crossVectors(camRight, camForward).normalize();

  return { camForward, toCam, camForwardXZ, toCamXZ, camRight, camRightXZ, camUp };
}

// Unified spherical direction around subject S relative to camera axis toCamXZ:
// theta = 0 deg -> toCamXZ (front), +90 deg -> +camRightXZ, -90 deg -> -camRightXZ, +/-180 deg -> camForwardXZ (back)
export function dirFromSubject(thetaDeg, phiDeg, basis) {
  const th = THREE.MathUtils.degToRad(thetaDeg);
  const ph = THREE.MathUtils.degToRad(phiDeg);
  const dirXZ = basis.toCamXZ.clone().multiplyScalar(Math.cos(th))
    .addScaledVector(basis.camRightXZ, Math.sin(th));
  return dirXZ.multiplyScalar(Math.cos(ph)).addScaledVector(WORLD_UP, Math.sin(ph)).normalize();
}
```

### 1.3 PerspectiveCamera Frustum Math (`vFOV` Always Vertical)
`THREE.PerspectiveCamera.fov` is **always Vertical FOV (`vFOV`)** in degrees. Let `vRad = degToRad(vFOV)` and `aspect = width / height`:
- **Horizontal FOV:** `hFOV = radToDeg(2 * Math.atan(Math.tan(vRad / 2) * aspect))`
- **Visible Frustum Height at depth `d`** (where `d = (P - C) · camForward`): `visH(d) = 2 * d * Math.tan(vRad / 2)`
- **Visible Frustum Width at depth `d`:** `visW(d) = visH(d) * aspect`
- **Exact Distance to Fit Vertical Span `spanH` in Fraction `fV` of Frame:** `dV = (spanH / fV) / (2 * Math.tan(vRad / 2))`
- **Exact Distance to Fit Horizontal Span `spanW` in Fraction `fH` of Frame:** `dH = (spanW / fH) / (2 * Math.tan(vRad / 2) * aspect)`
- **Dual-Aspect Group Distance Invariant:** `d = Math.max(dV, dH)` (prevents side-clipping in narrow `9:16` frames).

### 1.4 Dual Aspect Ratio Safe Zones & NDC Audit Thresholds
NDC coordinates span `x ∈ [-1, +1]` (left to right) and `y ∈ [-1, +1]` (bottom to top). Convert between NDC delta and normalized screen units `[0, 1]` via `screenUnits = ndcDelta / 2`.

| Metric / Safe Boundary | `16:9` Landscape (`aspect = 1.7778`) | `9:16` Vertical Shorts (`aspect = 0.5625`) | Formula / Pass Rule |
|---|---|---|---|
| Top Safe Limit (`maxNdcY`) | `<= +0.88` (CU) / `<= +0.80` (MS/FS) | `<= +0.76` (top 12% UI bar) | `headroomRatio = (1 - maxNdcY) / 2` |
| Bottom Safe Limit (`minNdcY`) | `>= -0.90` (5% action safe) | `>= -0.50` (bottom 25% captions/UI) | Keep feet/waist above `-0.50` in `9:16` |
| Horizontal Safe Band (`ndcX`) | `[-0.90, +0.90]` (title `[-0.80, +0.80]`) | `[-0.84, +0.76]` (right 12% icons) | No character outer edge outside band |
| Non-OTS Character Overlap | `overlapRatio <= 0.10` (`0.00` target) | `overlapRatio <= 0.10` (`0.00` target) | `interArea / min(areaA, areaB)` |
| OTS Background Face Overlap | `overlapRatio == 0.00` | `overlapRatio == 0.00` | FG shoulder may occupy `15%–35%` outer edge |
| Visual Tangent Clearance | `>= 0.03` screen (`>= 0.06` NDC) | `>= 0.03` screen (`>= 0.06` NDC) | Head/silhouette vs edges, horizon, borders |
| 2.5D Cutout Viewing Angle | `α_edge >= 25°` (`0.436 rad`) | `α_edge >= 25°` (`0.436 rad`) | `|planeNormal · toCamXZ| >= 0.4226` |
| 2.5D Layer Z-Separation | `>= 0.05` units along `camForward` | `>= 0.05` units along `camForward` | Recommended `0.08–0.15` units |

---

## 2. Focal Length, Lens Perspective & Compression (Katz Ch. 13, 14, Appendix)

### 2.1 Three.js Focal Length ↔ `vFOV` / `hFOV` Conversion Table
> **Critical Three.js Gotcha:** `camera.setFocalLength(f)` uses `filmGauge = 35` mm along the **long edge** (`filmHeight = 35 / aspect` when `aspect >= 1`, `filmHeight = 35` when `aspect < 1`). Thus `9:16` rotates the sensor 90° and **swaps `vFOV` and `hFOV`** relative to `16:9`. If you instead keep `16:9`'s `vFOV` constant on a `9:16` viewport, `hFOV` collapses to an extreme telephoto slit (rightmost column — avoid unless intending extreme compression).

| Focal `f` (mm) | Lens Class | `16:9` `vFOV` / `hFOV` (`filmGauge=35`) | `9:16` `vFOV` / `hFOV` (`filmGauge=35`) | `9:16` `hFOV` if `vFOV` locked to `16:9` | Katz 1.85:1 Cinema Ref (`W` / `H`) | Optical Behavior & Three.js Usage |
|---:|---|---:|---:|---:|---:|---|
| `18` | Ultra-Wide | `57.3° / 88.4°` | `88.4° / 57.3°` | `34.2°` | — | Extreme depth stretch; establishing architecture only; **never** `< 1.5H` from faces |
| `24` | Wide | `44.6° / 72.2°` | `72.2° / 44.6°` | `26.0°` | `48° / 26°` (25mm) | ELS, cramped interiors, deep-focus Welles staging; strong Z-scale delta |
| `28` | Mod. Wide | `38.7° / 64.0°` | `64.0° / 38.7°` | `22.4°` | `39.5° / 21°` (30mm) | WS, in-the-action camera (`d < R_action`), dynamic diagonal depth |
| `35` | Wide-Normal | `31.4° / 53.1°` | `53.1° / 31.4°` | `18.0°` | `34° / 18°` | Default master/FS/group dialogue lens; minimal edge distortion |
| `50` | Normal | `22.3° / 38.6°` | `38.6° / 22.3°` | `12.6°` | `24° / 13°` | Natural perspective; MS, MWS, standard OTS two-shots |
| `75` | Short Tele | `15.0° / 26.3°` | `26.3° / 15.0°` | `8.4°` | `16° / 8.6°` | MCU, clean portrait proportions, mild background compression |
| `85` | Portrait Tele | `13.2° / 23.3°` | `23.3° / 13.2°` | `7.5°` | — | Flattering CU; keeps camera `>= 1.0H` (`1.8 m`) from face |
| `105` | Med Tele | `10.7° / 18.9°` | `18.9° / 10.7°` | `6.0°` | — | ECU, tight intimate OTS (Katz Ch. 9 low-angle 100mm OTS) |
| `135–200` | Telephoto | `8.3°–5.6° / 14.8°–10.0°` | `14.8°–10.0° / 8.3°–5.6°` | `4.7°–3.2°` | — | Long-lens OTS (Katz p. 180), crowd compression; **requires lateral blocking** |

### 2.2 Perspective Distortion & Depth Compression Rules
1. **Facial Distortion Guard:** Never shoot `CU`/`MCU` with `d < 0.90 * H` (`1.58 m`) or `f < 50 mm` (except intentional comic/anxiety exaggeration, e.g., Katz Pos 4 `30 mm` foreground distortion).
2. **Telephoto Blocking Constraint (`f >= 100 mm`):** Z-depth movement reads as near-zero scale change; translating camera along `camForward` feels flat. **Rule:** When `f >= 100 mm`, separate characters **laterally** along `camRight` (`>= 0.35 * H`) rather than relying on Z-depth alone, and use **lateral** camera translation along `camRight` to exploit parallax (Katz Ch. 13, p. 237).
3. **1-Point / 2-Point / 3-Point Perspective Threshold (Katz Ch. 14 & Appendix p. 337):**
   - `|yawToWall| <= 5°` and `|pitch| <= 5°`: **1-Point / Orthographic** (flat, static, deadpan).
   - `yawToWall ∈ [15°, 75°]` and `|pitch| < 25°`: **2-Point** (standard cinema volume, clean vertical lines).
   - `|pitch| >= 25°` (`0.436 rad`): **3-Point** (strong vertical line convergence; maximum depth tension).

---

## 3. Shot Sizes, Exact Framing Math & Camera Angles (Katz Ch. 6, 8, 14–16)

### 3.1 Dual-Aspect Master Shot Size Table (Verified to `H = 1.75 m`)
All `9:16` presets guarantee crown `maxNdcY <= +0.75` (below 12% top UI bar) and keep the primary subject body above `NDC y = -0.50` (top of 25% bottom UI bar) with **zero forbidden joint crops**.

| Shot | Crop Range (`H`) | `16:9` Lens / `vFOV` | `16:9` `visH` / `visW` | `16:9` `d` (`H` / `m`) | `16:9` `T.y` / `hr` | `9:16` Lens / `vFOV` | `9:16` `visH` / `visW` | `9:16` `d` (`H` / `m`) | `9:16` `T.y` / `hr` |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **ECU** | Eyes–Chin (`0.84H–0.96H`) | `105mm / 10.7°` | `0.14H / 0.25H` | `0.75H` (`1.31m`) | `0.89H` / `0.00` | `105mm / 18.9°` | `0.24H / 0.14H` | `0.72H` (`1.26m`) | `0.87H` / `0.14` |
| **CU** | Head & Collar (`0.78H–1.00H`) | `85mm / 13.2°` | `0.25H / 0.44H` | `1.08H` (`1.89m`) | `0.89H` / `0.06` | `85mm / 23.3°` | `0.42H / 0.24H` | `1.02H` (`1.79m`) | `0.85H` / `0.14` |
| **MCU** | Chest Up (`0.66H–1.00H`) | `75mm / 15.0°` | `0.38H / 0.68H` | `1.45H` (`2.53m`) | `0.84H` / `0.08` | `75mm / 26.3°` | `0.62H / 0.35H` | `1.33H` (`2.32m`) | `0.78H` / `0.15` |
| **MS** | Waist Up (`0.52H–1.00H`) | `50mm / 22.3°` | `0.54H / 0.96H` | `1.37H` (`2.40m`) | `0.78H` / `0.10` | `50mm / 38.6°` | `0.78H / 0.44H` | `1.11H` (`1.95m`) | `0.73H` / `0.15` |
| **MWS** | Mid-Thigh (*Plan Amér.*) | `50mm / 22.3°` | `0.72H / 1.28H` | `1.83H` (`3.20m`) | `0.71H` / `0.10` | `50mm / 38.6°` | `1.06H / 0.60H` | `1.51H` (`2.65m`) | `0.63H` / `0.15` |
| **FS / LS** | Full Body (`0.00H–1.00H`) | `35mm / 31.4°` | `1.25H / 2.22H` | `2.22H` (`3.89m`) | `0.50H` / `0.10` | `35mm / 53.1°` | `1.60H / 0.90H` | `1.60H` (`2.80m`) | `0.40H` / `0.125` |
| **WS / LS** | Body + Room (`0.00H–1.00H`) | `28mm / 38.7°` | `2.00H / 3.56H` | `2.84H` (`4.98m`) | `0.70H` / `0.35` | `28mm / 64.0°` | `2.40H / 1.35H` | `1.92H` (`3.36m`) | `0.54H` / `0.31` |
| **ELS** | Establishing / Vista | `24mm / 44.6°` | `5.00H / 8.89H` | `6.10H` (`10.67m`) | `1.50H` / `0.60` | `24mm / 72.2°` | `5.00H / 2.81H` | `3.43H` (`6.00m`) | `1.13H` / `0.525` |
| **OTS** | BG `MCU/MS` past FG Shoulder | `50–105mm / 22.3°–10.7°` | BG `0.38–0.54H` | FG `0.55H`, BG `1.6–2.4H` | BG `0.80H` / `0.08–0.10` | `50–85mm / 38.6°–23.3°` | BG `0.62–0.78H` | FG `0.55H`, BG `1.4–2.1H` | BG `0.75H` / `0.14–0.15` |

### 3.2 Exact `frameSubject()` Three.js Camera Solver
Places camera `C` and target `T` for any `shotSize`, `aspect`, `headroomRatio`, `lookingRoomNdc`, and **camera elevation angle `phiDeg`** (matching `dirFromSubject`: `+` raises camera above target for High Angle so `lookPitch = -phiDeg < 0`; `-` lowers camera below target for Low Angle so `lookPitch = -phiDeg > 0`):
```js
const SHOT_SPECS = {
  ECU: { f: 105, topH: 0.96, visH16: 0.14, hr16: 0.00, visH9: 0.24, hr9: 0.14 },
  CU:  { f:  85, topH: 1.00, visH16: 0.25, hr16: 0.06, visH9: 0.42, hr9: 0.14 },
  MCU: { f:  75, topH: 1.00, visH16: 0.38, hr16: 0.08, visH9: 0.62, hr9: 0.15 },
  MS:  { f:  50, topH: 1.00, visH16: 0.54, hr16: 0.10, visH9: 0.78, hr9: 0.15 },
  MWS: { f:  50, topH: 1.00, visH16: 0.72, hr16: 0.10, visH9: 1.06, hr9: 0.15 },
  FS:  { f:  35, topH: 1.00, visH16: 1.25, hr16: 0.10, visH9: 1.60, hr9: 0.125 },
  WS:  { f:  28, topH: 1.00, visH16: 2.00, hr16: 0.35, visH9: 2.40, hr9: 0.31 },
  ELS: { f:  24, topH: 1.00, visH16: 5.00, hr16: 0.60, visH9: 5.00, hr9: 0.525 },
};

/**
 * Frames subject with exact shot scale, headroomRatio, lookingRoom, and camera elevation.
 * @param {number} [opts.phiDeg=0] Camera elevation around target (same sign as dirFromSubject):
 *   +phiDeg = camera ABOVE target (High Angle, camera looks DOWN: lookPitch = -phiDeg)
 *   -phiDeg = camera BELOW target (Low Angle,  camera looks UP:   lookPitch = -phiDeg)
 */
export function frameSubject(camera, subjectPos, {
  shot = 'MS', H = 1.75, aspect = camera.aspect,
  camDirXZ = new THREE.Vector3(0, 0, 1), // unit vector from subject toward camera (toCamXZ)
  phiDeg = 0,                            // camera elevation (+ = High Angle, - = Low Angle; lookPitch = -phiDeg)
  targetNdcX = 0,                        // desired subject NDC x (negative = left, positive = right)
  rollDeg = 0,
} = {}) {
  const s = SHOT_SPECS[shot];
  const isVert = aspect < 1;
  camera.aspect = aspect;
  camera.filmGauge = 35;
  camera.setFocalLength(s.f);
  camera.updateProjectionMatrix();

  const vRad = THREE.MathUtils.degToRad(camera.fov);
  const visH = (isVert ? s.visH9 : s.visH16) * H;
  const visW = visH * aspect;
  const hr = isVert ? s.hr9 : s.hr16;
  const maxNdcY = 1 - 2 * hr;
  const d = visH / (2 * Math.tan(vRad / 2));

  const ph = THREE.MathUtils.degToRad(phiDeg);
  // Target height sets exact headroomRatio at subject depth d (compensated for elevation cos(ph))
  const headY = subjectPos.y + s.topH * H;
  const targetY = headY - (maxNdcY * (visH / 2)) / Math.max(0.25, Math.cos(ph));

  const toCamXZ = camDirXZ.clone().setY(0).normalize();
  const camFwdXZ = toCamXZ.clone().negate();
  const camRightXZ = new THREE.Vector3().crossVectors(camFwdXZ, WORLD_UP).normalize();

  // Shift lookAt target OPPOSITE targetNdcX along camRight to open looking room
  const shiftRight = -targetNdcX * (visW / 2);
  const T = new THREE.Vector3(subjectPos.x, targetY, subjectPos.z)
    .addScaledVector(camRightXZ, shiftRight);

  const offset = toCamXZ.clone().multiplyScalar(d * Math.cos(ph))
    .addScaledVector(WORLD_UP, d * Math.sin(ph));
  const C = T.clone().add(offset);

  camera.position.copy(C);
  camera.up.copy(WORLD_UP);
  camera.lookAt(T);
  if (Math.abs(rollDeg) > 0.01) {
    camera.rotateZ(THREE.MathUtils.degToRad(rollDeg));
  }
  camera.updateMatrixWorld(true);
  return { C, T, d, visH, visW, headroomRatio: hr, elevationDeg: phiDeg, lookPitchDeg: -phiDeg };
}
```

### 3.3 Camera Vertical Elevation, Look Pitch, Roll & Narrative Angle Presets
> **Sign Convention:** `Elevation φ` is the camera's vertical placement angle around target `T` (direct input to `frameSubject({ phiDeg })` and `dirFromSubject(θ, φ)`): **`+φ` = High Angle** (camera raised above `T`), **`-φ` = Low Angle** (camera lowered below `T`). Camera **`Look Pitch = -φ = asin(camForward.y)`**: **`+` = tilting UP** (Low Angle), **`-` = tilting DOWN** (High Angle).

| Angle Preset | Camera Height `C.y` | Elevation `φ` (`frameSubject` / `dirFromSubject`) | Look Pitch `= -φ` (`asin(camForward.y)`) | Roll (deg / rad) | Perspective / Effect (Katz Ch. 9, 14) |
|---|---|---|---|---|---|
| **Eye-Level** | `0.91 * H` (`1.60 m`) | `0° ± 3°` (`±0.05 rad`) | `0° ± 3°` (`±0.05 rad`) | `0°` | Neutral baseline; 1-pt/2-pt; horizon passes through standing subjects' eyes |
| **Slightly Low (Heroic / OTS)** | `0.68–0.78 * H` (`1.20–1.36 m`) | `-6°` to `-12°` (`-0.10` to `-0.21 rad`) | `+6°` to `+12°` (`+0.10` to `+0.21 rad`) | `0°` | Subtle stature boost without 3-pt distortion |
| **Low-Angle / Over-the-Hip** | `0.35–0.52 * H` (`0.61–0.91 m`, Katz `3 ft`) | `-14°` to `-28°` (`-0.24` to `-0.49 rad`) | `+14°` to `+28°` (`+0.24` to `+0.49 rad`) | `0°` | Adversarial/monumental (Katz *Citizen Kane* rule: under massive ceilings, low angle diminishes subject) |
| **High-Angle** | `1.35–2.20 * H` (`2.36–3.85 m`) | `+14°` to `+32°` (`+0.24` to `+0.56 rad`) | `-14°` to `-32°` (`-0.24` to `-0.56 rad`) | `0°` | Geographic clarity, isolation, vulnerability; reveals floor blocking |
| **Bird's-Eye / Overhead** | `3.0–6.0 * H` (`5.2–10.5 m`) | `+65°` to `+88°` (`+1.13` to `+1.54 rad`) | `-65°` to `-88°` (`-1.13` to `-1.54 rad`) | `0°` | Avoid exact `±90°` gimbal lock (keep `|camForward.y| <= 0.999`) |
| **Dutch / Canted (Subtle)** | Any | Any | `-φ` | `±8°` to `±12°` (`±0.14` to `±0.21 rad`) | Charged unease; **never** `< 4°` (reads as broken horizon) |
| **Dutch / Canted (Extreme)** | Low or High | `±15°` to `±25°` | `∓15°` to `∓25°` | `±15°` to `±22°` (`±0.26` to `±0.38 rad`) | Chaos/disorientation; hard cap `|roll| <= 25°` (`0.436 rad`) |

### 3.4 Sight-Line Identification Spectrum (Katz Ch. 16) & Sequential Cut Rules (Katz Ch. 14, 19)
Let `δ` be the horizontal angle between character gaze vector `gazeXZ` and `toCamXZ`: `δ = radToDeg(acos(clamp(gazeXZ · toCamXZ, -1, 1)))`.
- **`δ = 0°` (`<= 3°`):** **1st-Person Subjective POV / Direct Address** — confrontational, breaks fourth wall unless preceded by look-cue.
- **`δ ∈ [5°, 12°]`:** **Modified Subjective** — maximum dramatic identification with offscreen listener (ideal for tight emotional CUs).
- **`δ ∈ [15°, 30°]`:** **Standard Continuity Reverse** — classic Hollywood dialogue eyeline (keep `|δ_A - δ_B| <= 2°` across reverse pairs).
- **`δ ∈ [35°, 55°]` (Katz `45°`):** **Third-Person Restricted** — objective observation without siding with either speaker.
- **`δ ∈ [80°, 90°]`:** **Profile** — detached, graphic opposition (Katz Pos 1 profile).
- **Minimum Cut Delta (Jump-Cut Guard, Katz Ch. 19 p. 303):** Between consecutive cuts on the same subject, enforce **either** horizontal camera azimuth jump `|Δθ| >= 30°` (hard floor `>= 20°`, `0.349 rad`) **or** shot-size `visH` ratio `>= 1.35×` (e.g., `MS → MCU/CU`), never a timid `5°–18°` nudge.

### 3.5 Open vs. Closed Framing & Framing Devices (Katz Ch. 15)
- **Closed Framing (Balanced / Observational):** Camera outside `R_action` (`d >= 1.8 * R_action`); every principal subject fits cleanly inside horizontal safe band (`16:9: [-0.80, +0.80]`, `9:16: [-0.78, +0.72]`), visual center-of-mass `|x_cm| <= 0.12`, zero edge-cropped actors.
- **Open Framing (Immersive / Documentary):** Camera inside `R_action` (`d <= 1.0 * R_action`); foreground framing elements or secondary actors may decisively cross frame boundaries (`|edgeNdc| >= 1.12`, never grazing `[0.94, 1.06]`) and mask `15%–30%` of outer frame area while keeping the primary speaker's face `100%` unoccluded (`overlap = 0.00`).
- **Frame-Within-Frame Devices (Doorways / Windows / Mirrors):** Position foreground portal at `d_fg ∈ [0.5 * d_subj, 0.7 * d_subj]` so aperture occupies `45%–70%` of screen width (`NDC x ∈ [-0.65, +0.65]`) with `>= 0.06` NDC clearance between inner portal edges and subject's head silhouette. For mirror reverse shots (Katz Fig. 15.4), orient mirror normal at `45° ± 10°` to `camForwardXZ` to show FG back and reflected face simultaneously without camera self-reflection.

---

## 4. The 180-Degree Rule, Triangle System & Eyeline Match (Katz Ch. 6, 9, 10)

### 4.1 Line of Action & Half-Plane Invariant
Given two interacting subjects at `P_A` and `P_B` (or a moving subject with velocity `V`), define the unit XZ axis:
- **Dialogue Axis:** `L = normalize((P_B - P_A).setY(0))`, midpoint `M = (P_A + P_B) * 0.5`.
- **Action/Motion Axis:** `L = normalize(V.setY(0))`, anchor `M = P_subj`.
- **2D Cross Side Function:** `sideOfAxis(C, M, L) = L.x * (C.z - M.z) - L.z * (C.x - M.x)`.
- **Strict Continuity Invariant:** Once Shot 1 establishes `activeSide = Math.sign(sideOfAxis(C_1, M, L))` (non-zero), **every subsequent camera `C_k` on that axis MUST satisfy `Math.sign(sideOfAxis(C_k, M, L)) === activeSide`**.
  - Consequence: `P_A` stays Screen Left (`ndcX < 0`) and `P_B` stays Screen Right (`ndcX > 0`), and `P_A` always looks Screen Right while `P_B` always looks Screen Left.

### 4.2 The 5 Triangle System Camera Setups (Katz Ch. 6, Fig. 6.9–6.12)
Let `N_side` be the unit XZ normal perpendicular to `L` pointing into the active `180°` semicircle (`sideOfAxis(M + N_side, M, L) === activeSide`), and `span = |P_B - P_A|` (typical `span ∈ [0.85*H, 1.50*H]` = `1.5–2.6 m`). All 5 setups share the same `activeSide`:

| Triangle Setup | Camera Position Formula (`C_A` shoots `P_B`; `C_C` shoots `P_A`; `C_B` shoots both) | Angle off Axis `L` | Typical Shot / Lens | Continuity Notes |
|---|---|---:|---|---|
| **1. Master Two-Shot (`B`)** | `C_B = M + N_side * d_master` (`C_B.y = 0.85–0.91*H`) | `90°` | `FS/MWS/MS` (`35–50mm`) | Establishes screen left/right geography |
| **2. Angular Singles (`A`, `C`)** | `C_A = P_B + (-L*cos(α) + N_side*sin(α)) * d`; `α ∈ [30°, 45°]` | `30°–45°` | `MCU/CU` (`75–85mm`) | Clean singles outside foreground actor |
| **3. Over-the-Shoulder (`A`, `C`)** | `C_A = P_A - L * (0.45*H) + N_side * (0.28*H)` (`α ∈ [15°, 25°]`) | `15°–25°` | `MS/MCU` (`50–105mm`) | FG shoulder masks `15%–35%` outer frame edge; BG face `overlap = 0.00`; FG `d >= 0.45*H` |
| **4. POV / Internal Reverse (`A`, `C`)** | `C_A = P_A + L * (0.20*H) + N_side * (0.12*H)` (`α ∈ [5°, 12°]`) | `5°–12°` | `CU` (`75–85mm`) | Hide non-photographed FG actor (`visible = false`) if inside near clip |
| **5. Profile Shots (`A`, `C`)** | `C_A = P_B + N_side * d`, `C_C = P_A + N_side * d` | `90°` | `MS/CU` (`50–85mm`) | Pure `90°` side profile; strong graphic opposition |

### 4.3 Eyeline Match Contract (Shot / Reverse-Shot Pairs)
For matched reverse pair (`Shot A` framing `P_A`, `Shot B` framing `P_B`):
1. **Mirrored Gaze Angle:** `|δ_A - δ_B| <= 2°` (`0.035 rad`), with opposite screen horizontal gaze signs (`sign(gazeA · camRight_A) === -sign(gazeB · camRight_B)`).
2. **Matched Eyeline Height (Equal-Height Subjects):** `|eyeNdcY_A - eyeNdcY_B| <= 0.04` (both on upper third `NDC y ∈ [+0.26, +0.38]`).
3. **Height-Differential Match (Katz Pos 10, e.g., Standing vs Seated `Δy ≠ 0`):** Invert vertical camera pitch across the cut: `pitch_B = -pitch_A ± 3°`, where `pitch = atan2(eyeY_target - eyeY_source, horizDist)`.
4. **Matched Shot Scale & Lens:** Keep `|visH_A - visH_B| / visH_A <= 0.15` and identical focal length `f` (unless intentionally escalating tension by stepping tighter on the listener).

### 4.4 Cross-Cutting Geometry (Parallel Action & Intercuts, Katz Ch. 6–7)
When intercutting two separate locations or moving subjects `A` and `B`:
- **Converging / Meeting Parallel Action:** Assign **opposite** screen horizontal motion vectors: `Math.sign(velA · camRight_A) === -Math.sign(velB · camRight_B)` (e.g., `A` travels Left→Right `+X`, `B` travels Right→Left `-X` so visual vectors converge toward intersection).
- **Pursuit / Chase Cross-Cutting:** Assign **identical** screen horizontal motion vectors: `Math.sign(velPursuer · camRight_P) === Math.sign(velTarget · camRight_T)` (both Left→Right or both Right→Left) so screen velocity implies pursuit along a single `L`.
- **Implied Sight-Line Override (Katz Fig. 6.19):** When two parallel moving vehicles/characters converse side-by-side, their lateral sight line `L_sight` temporarily overrides `L_motion` for tight OTS/CU shots (`visH <= 0.55 * H`) so background direction flips are minimized.

### 4.5 The 5 Legal Axis-Crossing Transitions (Katz Ch. 6 & 7)
1. **Pivot Shot / New Sight Line:** Character `A` turns head/gaze toward new subject `C` in-frame (`gaze_A → P_C`), defining `L_new = normalize(P_C - P_A)` and a new valid `180°` semicircle.
2. **In-Frame Player Cross:** Character `A` walks across `L` while visible in continuous shot until re-establishing eye contact with `B`; `L_new` replaces `L_old`.
3. **Uninterrupted Moving Camera Arc:** Camera orbits continuously along curved path `C(t)` through `sideOfAxis = 0` (`duration >= 1.5 s`) with `lookAt(M)` locked — viewer tracks the spatial flip continuously.
4. **Cutaway / Bridge Insert OR Clear-Frame Hold:** Cut to non-geographic detail insert (hands, prop, notebook), OR let subject exit frame and hold empty frame `>= 1.0–2.0 s` before entering from new side.
5. **On-the-Line Hinge Shot:** Cut to neutral camera positioned directly on the axis (`|angleToL| <= 8°`, dead-front or dead-back), then exit onto the opposite semicircle on the next cut.

---

## 5. Blocking & Staging Formations: I, L, A, Depth & Mobile Choreography (Katz Ch. 9–13, 17, 19–20)

### 5.1 Verified Multi-Character Staging Presets (`overlapRatio = 0.000`)
All coordinates below are in **camera-aligned stage space** (camera on `+Z` looking toward `-Z`, `X = +camRight`, `Z = +toCamXZ`, ground `y = 0`, `35 mm` lens: `16:9 vFOV = 31.4°`, `9:16 vFOV = 53.1°`). Every preset is projection-verified for `overlapRatio == 0.000`, inter-character gap `>= 0.053` screen units (`>= 0.106` NDC), and clean `16:9` / `9:16` UI safe bounds.

| Pattern | Aspect | Camera `C` (`H`) | Target `T` (`H`) | Character Positions `[x, y, z]` in `H` | Max Overlap | Min Gap (Screen) | NDC `X` Span | `headroomRatio` |
|---|---|---|---|---|---:|---:|---|---|
| **I (2-Shot Lateral)** | `16:9` | `[0, 0.85, 2.50]` | `[0, 0.55, 0]` | `A:[-0.55,0,0]`, `B:[+0.55,0,0]` | `0.000` | `0.301` | `[-0.59,+0.59]` | `0.17` |
| **I (2-Shot Diag Z)** | `16:9` | `[0, 0.85, 2.65]` | `[0, 0.55, 0]` | `A:[-0.50,0,+0.40]`, `B:[+0.55,0,-0.45]` | `0.000` | `0.283` | `[-0.62,+0.47]` | `0.17–0.21` |
| **I (2-Shot Stagger)** | `9:16` | `[0, 0.85, 2.35]` | `[0, 0.42, 0]` | `A:[-0.28,0,+0.30]`, `B:[+0.32,0,-0.45]` | `0.000` | `0.204` | `[-0.80,+0.63]` | `0.24–0.26` |
| **A (3-Shot Apex BG)** | `16:9` | `[0, 0.85, 3.00]` | `[0, 0.55, 0]` | `A:[-0.65,0,+0.45]`, `B:[0,0,-0.65]`, `C:[+0.65,0,+0.45]` | `0.000` | `0.143` | `[-0.66,+0.66]` | `0.21–0.25` |
| **A (3-Shot Deep V)** | `9:16` | `[0, 0.90, 3.10]` | `[0, 0.35, 0]` | `A:[-0.42,0,+0.40]`, `B:[0,0,-0.95]`, `C:[+0.44,0,+0.20]` | `0.000` | `0.097` | `[-0.79,+0.76]` | `0.28–0.30` |
| **L (3-Shot Asym)** | `16:9` | `[0, 0.85, 3.00]` | `[0, 0.55, 0]` | `A:[-0.75,0,+0.30]`, `B:[+0.15,0,-0.55]`, `C:[+0.85,0,-0.15]` | `0.000` | `0.125` | `[-0.69,+0.66]` | `0.22–0.24` |
| **L (3-Shot Diag Z)** | `9:16` | `[0, 0.90, 3.15]` | `[0, 0.35, 0]` | `A:[-0.45,0,+0.35]`, `B:[+0.05,0,-0.75]`, `C:[+0.52,0,-0.25]` | `0.000` | `0.089` | `[-0.80,+0.73]` | `0.29–0.30` |
| **4-Player (2×2 Z)** | `16:9` | `[0, 0.90, 3.40]` | `[0, 0.55, 0]` | `[-1.05,0,+0.45]`, `[-0.35,0,-0.55]`, `[+0.40,0,-0.45]`, `[+1.10,0,+0.45]` | `0.000` | `0.111` | `[-0.84,+0.88]` | `0.25–0.27` |
| **4-Player (2×2 Z)** | `9:16` | `[0, 0.95, 3.80]` | `[0, 0.30, 0]` | `[-0.58,0,+0.45]`, `[-0.22,0,-1.10]`, `[+0.24,0,-1.25]`, `[+0.56,0,+0.25]` | `0.000` | `0.053` | `[-0.81,+0.74]` | `0.31–0.32` |

### 5.2 Katz's 10 I-Pattern Positions (Two-Subject Orientation Grammar, Ch. 9)
Orientation `yaw` is measured relative to `toCamXZ` (`0°` = facing camera, `+90°` = facing Screen Right, `-90°` = facing Screen Left, `±180°` = back to camera). **Dominance Rule (Katz p. 190):** Whoever's eyes are closer to `0°` (most visible to camera) AND closer to foreground (`+Z`) dominates the frame.

| Pos | Name / Dramatic Function | `A` (Left/FG) Yaw | `B` (Right/BG) Yaw | Relative Offset `P_B - P_A` (`H`) | Optimal Camera Setup |
|---:|---|---:|---:|---|---|
| **1** | **Face-to-Face** (Direct conflict/dialogue) | `+90°` (`+75°` cheat) | `-90°` (`-75°` cheat) | `[+1.0H, 0, 0]` | Profile master + matched OTS / long-lens OTS / low over-the-hip |
| **2** | **Shoulder-to-Shoulder** (Shared task/frontal) | `0°` (head turns `+70°`) | `0°` (head turns `-70°`) | `[+0.65H, 0, 0]` | Single frontal master, or angular 2-shot + reverse CUs |
| **3** | **Right-Angle `90°`** (Casual, loose) | `+45°` | `-45°` | `[+0.75H, 0, -0.35H]` | Equal frontal master (`θ=0°`), or favor one at `±30°` |
| **4** | **Turned Away in Depth** (Tension, secrecy) | `0°` to `-25°` (FG) | `+15°` (BG looks at A) | `[+0.50H, 0, -1.10H]` | Frontal in-depth single setup (`30–35mm`), **no reverses** (preserves privileged POV of FG) |
| **5** | **Confrontational / Refusal** (Power imbalance) | `+20°` (FG refuses look) | `-35°` (BG confronts) | `[+0.60H, 0, -0.75H]` | High-angle wide establishing + tight angular reverses |
| **6** | **In-Depth Frontality** (FG anchor, BG paces) | `0°` (FG fixed) | `-20°` (BG mobile) | `[+0.45H, 0, -1.30H]` | Single deep master (`28–35mm`); BG has lateral room to pace |
| **7** | **Divided Offscreen Look** (BG looks past FG) | `-35°` (FG) | `-25°` (BG looks past FG) | `[+0.55H, 0, -0.90H]` | Relaxed deep master; BG sightline unifies eye toward FG |
| **8** | **Right-Angle Divergent** (Both look away) | `0°` (FG favored) | `+90°` (BG looks away) | `[+0.65H, 0, -0.80H]` | Angular `±35°` balances both; `0°` favors FG |
| **9** | **Back-to-Back Opposed** (Defiant / spy thriller) | `-90°` (faces left) | `+90°` (faces right) | `[+0.65H, 0, -0.25H]` | Tighter `MS`/`MCU` reduces theatricality; head-turn cue = aural cut on look |
| **10** | **Height Differential** (Standing vs seated/stairs) | `0°` to `+60°` (`y=0`) | `-60°` (`y=+0.4H..1.0H`) | `[+0.70H, +0.5H, -0.4H]` | Up/down reverse pitch (`±12°–22°`) in tight shots; neutral level in wide |

### 5.3 Three-Player (`A` vs `L`) & 4+ Group Consolidation Rules (Katz Ch. 10–11)
- **`A` Pattern (Flanked Opposition):** Lone subject `B` framed **between** `A` and `C` (`ndcX_A < ndcX_B < ndcX_C`). Use for interviews, interrogations, symmetrical authority. Reuse **one** general viewing side; pivot `L` between `(A,B)` and `(C,B)` without jumping behind `A` or `C` (Katz Fig. 10.3).
- **`L` Pattern (Isolated Opposition):** Lone subject `A` isolated on one side facing `B` and `C` grouped together on the opposite leg (`ndcX_A < ndcX_B < ndcX_C` with `|ndcX_C - ndcX_B| < 0.65 * |ndcX_B - ndcX_A|`). Collapse the pair `(B, C)` into a **single virtual unit** at midpoint `M_BC` and apply standard `I`-pattern triangle cameras!
- **4+ Player Consolidation (Katz Ch. 11):**
  - Never establish `> 4` active sightlines in one scene (prefer `1–2` master lines). Identify the 2 principal speakers (`I` line) or 3 principals (`A`/`L`), and stage secondary actors in the same `180°` hemisphere.
  - **Anti-Proscenium Rule (Katz p. 215):** Never line 4+ characters horizontally at equal `Z` (`z_1 == z_2 == ...`). Stage them **along the lens axis** (staggered hallway/diagonal Z-tiers with alternating `±X` offsets) so depth replaces flat theater staging.

### 5.4 Depth Tiers & Dramatic Circle of Action (Katz Ch. 13)
Define `R_action` as the bounding XZ radius of all active characters' movement paths around scene centroid `M`:
- **Three Depth Tiers** (distance `d` along `camForward` from camera `C`):
  - **Foreground (`FG`):** `d ∈ [0.6 * H, 1.8 * H]` (`1.0–3.2 m`) — framing devices, OTS shoulders, intimate anchor.
  - **Midground (`MG`):** `d ∈ [1.8 * H, 4.5 * H]` (`3.2–7.9 m`) — primary dialogue/action zone.
  - **Background (`BG`):** `d ∈ [4.5 * H, 12.0 * H+]` (`7.9–21 m+`) — architectural context, secondary motion, depth reveals.
- **In-the-Action vs. Out-of-the-Action:**
  - **Inside (`dist(C, M) <= 1.0 * R_action`):** Wide/normal lens (`24–35 mm`), immersive identification, large scale change as subjects move, requires panning up to `120°–180°`.
  - **Outside (`dist(C, M) >= 1.8 * R_action`):** Normal/telephoto lens (`50–135 mm`), observational distance, uniform character scale, minimal panning.

### 5.5 Mobile Staging & Camera Choreography Formulas (Katz Ch. 12, 17, 19–20)
Replace redundant cuts with continuous camera/subject geometry:
1. **Subject-Driven Reveal (Static Camera):** BG character walks from `d_start = 3.5*H` to `d_end = 1.2*H` while FG back-turned character turns `180°` to match → yields `OTS → CU → Frontal Two-Shot` in 1 unbroken shot (Katz Fig. 12.2).
2. **Counter-Move (Katz Fig. 12.3, 20.11):** Camera translates opposite subject velocity (`V_cam = -k * V_subj`, `k ∈ [0.5, 1.0]`) while panning to hold target → swaps foreground/background dominance and smoothly crosses the 180° line without cutting.
3. **3-Plane Parallax Tracking (Katz Ch. 19):** Match speed `V_cam = V_subj` yields static-equivalent composition (2 motion planes); set `V_cam = (0.70..0.85) * V_subj` (subject overtakes camera) or `V_cam = (1.15..1.35) * V_subj` (camera pulls ahead) to activate 3 distinct motion planes (FG, subject, BG).
4. **S-Bend Choreography (Katz Fig. 20.4–20.7):** Combine 3 phases in one continuous shot: `Approach (FS frontal) → Parallel Track (MS profile) → Departure (WS back)`.
5. **Retracking Pause Rule (Katz Fig. 20.12):** Never reverse camera travel direction mid-motion; bring `|V_cam| → 0` for `>= 0.5 s` (motivated by subject beat) before reversing.
6. **Distance-Driven Dynamic Angle Shift (Katz Fig. 19.4):** Keep camera height fixed below eyes (`C.y = 0.65 * H`). At `d = 3.5 * H`, `pitch = atan2(0.26H, 3.5H) = +4.2°` (reads eye-level); bring subject to `d = 0.9 * H`, `pitch = atan2(0.26H, 0.9H) = +16.1°` (automatically becomes dramatic low-angle without changing `C.y`!).

---

## 6. 2.5D Flat / Cutout / Inked Character Rules in 3D Worlds

Flat planes, layered inked cards, and paper-cutout characters standing in 3D environments fail catastrophically if treated like volumetric 3D meshes. Enforce these **4 hard constraints**:

1. **Viewing-Angle Edge-Collapse Clamp (`α_edge >= 25°`):**
   - Let `planeNormal` be the character card's XZ front normal (`length = 1`) and `toCamXZ = normalize((C - P).setY(0))`.
   - Grazing angle off card edge: `α_edge = asin(|planeNormal · toCamXZ|)`; angle off normal: `β = 90° - α_edge`.
   - **Hard Clamp:** `α_edge >= 25°` (`0.436 rad`) ⇔ `|planeNormal · toCamXZ| >= Math.sin(25°) = 0.4226` ⇔ `β <= 65°` (`1.134 rad`).
   - **Ergonomic Inked Art Sweet Spot:** `α_edge >= 45°` (`|planeNormal · toCamXZ| >= 0.7071`, apparent width `>= 71%` true width).
2. **Minimum Depth Layer Separation (`>= 0.05` world units):**
   - For any two cutouts `A`, `B` (or multi-layer cutout sub-parts like torso/arm/prop), enforce `|(P_B - P_A) · camForward| >= 0.05` units (recommended `0.08–0.15` units between separate characters, `0.005–0.02` units between sub-limbs with `renderOrder` + `polygonOffset` if closer).
   - Never place two 2.5D characters on the same world Z plane (`z_A == z_B`) if their screen bounding boxes can intersect during animation.
3. **Facing Mode Selection Matrix:**
   - **Y-Axis Cylindrical Billboard** (`yaw = atan2(C.x - P.x, C.z - P.z)`, pitch = `0`, roll = `0`): Guarantees `α_edge = 90°` (`100%` width, zero foreshortening). Use for `WS/FS/MS` masters, moving cameras, and `9:16` shorts. Flip horizontal `scale.x = ±1` (or swap left/right art) to control gaze direction.
   - **Clamped-Yaw Fixed Facing:** Character keeps scripted world yaw `yawDesired` until `|planeNormal · toCamXZ| < 0.4226`, then smoothly clamps yaw to `±65°` off `toCamXZ`. Use for angled dialogue and OTS (when `planeNormal · toCamXZ < 0`, render dedicated back-of-head/shoulder card or `THREE.DoubleSide` back sprite).
   - **FORBIDDEN:** Full spherical billboard (`mesh.lookAt(camera.position)`) on grounded characters — pitching toward elevated/low cameras lifts feet off `y = 0` or clips them into the floor!
4. **Drop-In 2.5D Constraint Enforcer:**
```js
export function enforce25DCutoutConstraints(cutouts, camera, {
  mode = 'clamped-yaw', // 'cylindrical-billboard' | 'clamped-yaw'
  minEdgeAngleDeg = 25, // hard minimum off plane edge (rad: 0.4363)
  minDepthSep = 0.05,   // minimum separation along camForward (world units)
} = {}) {
  const camFwd = new THREE.Vector3();
  camera.getWorldDirection(camFwd);
  const maxBeta = THREE.MathUtils.degToRad(90 - minEdgeAngleDeg); // 65 deg max off normal

  // 1. Enforce viewing-angle clamp (no edge-on razor collapse)
  for (const c of cutouts) {
    const dx = camera.position.x - c.mesh.position.x;
    const dz = camera.position.z - c.mesh.position.z;
    const camYaw = Math.atan2(dx, dz); // yaw where local +Z faces camera
    if (mode === 'cylindrical-billboard') {
      c.mesh.rotation.set(0, camYaw, 0);
    } else {
      const desired = c.desiredYaw ?? c.mesh.rotation.y;
      // Fold angle difference onto front OR back normal (supports back-facing OTS cards)
      let diff = Math.atan2(Math.sin(desired - camYaw), Math.cos(desired - camYaw));
      const isBack = Math.abs(diff) > Math.PI / 2;
      const refYaw = isBack ? camYaw + Math.PI : camYaw;
      let err = Math.atan2(Math.sin(desired - refYaw), Math.cos(desired - refYaw));
      err = THREE.MathUtils.clamp(err, -maxBeta, maxBeta);
      c.mesh.rotation.set(0, refYaw + err, 0);
    }
  }

  // 2. Enforce minimum camera-depth layer separation (prevents Z-fighting)
  const sorted = [...cutouts].sort((a, b) =>
    a.mesh.position.clone().sub(camera.position).dot(camFwd) -
    b.mesh.position.clone().sub(camera.position).dot(camFwd)
  );
  for (let i = 1; i < sorted.length; i++) {
    const prevZ = sorted[i - 1].mesh.position.clone().sub(camera.position).dot(camFwd);
    const currZ = sorted[i].mesh.position.clone().sub(camera.position).dot(camFwd);
    const dz = currZ - prevZ;
    if (dz < minDepthSep) {
      sorted[i].mesh.position.addScaledVector(camFwd, minDepthSep - dz);
    }
  }
}
```

---

## 7. Composition, Framing Math & Visual Tangent Avoidance

### 7.1 Headroom, Looking Room, Thirds & Golden Intersections
- **Headroom Formula:** `headroomRatio = (1 - maxNdcY) / 2`.
  - `16:9`: `ECU = 0.00` (crown cropped), `CU = 0.05–0.07`, `MCU = 0.07–0.09`, `MS/MWS/FS = 0.09–0.12`, `WS = 0.25–0.38`, `ELS = 0.50–0.65`.
  - `9:16`: Always `>= 0.12` (top UI bar clearance): `ECU/CU = 0.13–0.15`, `MCU/MS/MWS = 0.14–0.17`, `FS = 0.125–0.16`, `WS = 0.28–0.35`, `ELS = 0.48–0.58`.
- **Looking Room / Lead Room (`targetNdcX`):** Let `gazeX = gazeXZ · camRightXZ`. If `|gazeX| >= 0.25`:
  - `targetNdcX = -Math.sign(gazeX) * offset` (character sits opposite their gaze/motion direction).
  - **`16:9` Offsets:** `CU = 0.22–0.28`, `MCU/MS = 0.30–0.36` (sweet spot `0.333` = Rule of Thirds), `WS/Moving Lead = 0.35–0.45`.
  - **`9:16` Offsets:** `CU/MCU = 0.10–0.16`, `MS = 0.14–0.20`, `FS/WS/Lead = 0.18–0.24` (clamped so back shoulder stays inside `[-0.84, +0.76]`).
  - **Sequential Rhythm (Katz Ch. 6, Fig. 6.2):** In alternating close-ups, mirror `targetNdcX` (`-0.30` then `+0.30` in `16:9`; `-0.15` then `+0.15` in `9:16`) so the viewer's eye reads dynamic left/right opposition instead of static dead-center cuts.
- **Anchor Grid Coordinates (NDC):**
  - **Rule of Thirds:** `x = ±0.333`, `y = ±0.333` (`±1/3`). Place primary eyes on `y = +0.333` (`16:9`) or `y ∈ [+0.24, +0.36]` (`9:16`).
  - **Golden Section (`φ = 0.618`):** `x = ±0.236`, `y = ±0.236` (`±(2 * 0.618 - 1)`). Preferred in `9:16` for less extreme edge pull.
- **Visual Weight Balance Equation:** For `N` key subjects with NDC x-centers `x_i` and screen bounding areas `A_i`, compute horizontal center of mass `x_cm = Σ(x_i * A_i) / Σ(A_i)`. Balanced closed framing satisfies `|x_cm| <= 0.12` (`16:9`) or `|x_cm| <= 0.08` (`9:16`).

### 7.2 Visual Tangent Detection & Exact Resolution (`>= 0.03` Screen Units = `>= 0.06` NDC)
A **Visual Tangent** occurs whenever a background edge, horizon line, frame border, or second silhouette touches or comes within `0.03` normalized screen units (`0.06` NDC) of a character's head or body silhouette, flattening 3D depth into a 2D collision.

| Tangent Type | Exact Detection Condition (NDC `[-1, 1]`) | Exact Three.js Mathematical Fix |
|---|---|---|
| **1. Horizon Slicing Head/Neck** | Horizon `y_h = -Math.tan(pitch) / Math.tan(vRad / 2)` satisfies `|y_h - crownNdcY| < 0.06` OR `|y_h - neckNdcY| < 0.06` | Raise/lower `C.y` (or tilt pitch by `Δpitch`) so `y_h` sits cleanly in chest/waist band (`0.45H–0.75H`) or `>= +0.08` NDC above crown |
| **2. Vertical Edge / Pole Piercing Head** | Background vertical edge at `edgeNdcX` satisfies `|edgeNdcX - headNdcX| < headHalfW_ndc + 0.06` | **Lateral Parallax Truck:** Shift camera along `camRight` by `Δx_cam = sign * (clearWorld * d_bg) / (d_bg - d_subj)`, where `clearWorld = (headHalfW_ndc + 0.08 - |edgeNdcX - headNdcX|) * (visW(d_subj) / 2)` (keep `T` fixed or re-aim at subject) |
| **3. Frame-Border Kiss / Joint Chop** | `|edgeNdc| ∈ [0.94, 1.00]` without clean margin (`<= 0.92`) or decisive crop (`>= 1.08`), OR bottom crop falls in forbidden joint bands (`neck 0.83–0.87H`, `elbow 0.58–0.62H`, `wrist 0.46–0.50H`, `knee 0.25–0.31H`, `ankle 0.04–0.09H`) | Adjust `d` by `±8%–15%` or shift `T.y` by `±0.05 * H` into safe crop band (`0.77H`, `0.65H`, `0.52H`, `0.36H`, or `<= -0.05H` full feet) |
| **4. Character Silhouette Kissing** | Non-OTS screen-X edge gap `g_ndc = max(minX_B - maxX_A, minX_A - maxX_B)` lies in `[-0.04, +0.06]` | Push characters apart along `camRight` (or orbit camera `±5°–12°`) until `g_ndc >= 0.06` (`>= 0.03` screen units) |
| **5. Wall Corner / Roof Line on Crown** | 2D point-to-segment distance in NDC from head center `(headNdcX, headNdcY)` to projected architectural edge `< headRad_ndc + 0.06` | Truck camera laterally `±0.15–0.35 * H` along `camRight` OR vertically `±0.10–0.20 * H` along `WORLD_UP` |

---

## 8. Direct Engineering Fixes for AI Failure Modes #1 and #4

### 8.1 Fixing AI Failure Mode #1: Characters Standing Behind / Occluding Each Other
**Why AI Scenes Fail:** AI generators place actors at round world coords `(0,0,0), (0,0,-2)` collinear with `camForward`, pack 3+ actors horizontally inside `9:16`'s narrow `visW = 0.5625 * visH`, or switch to telephoto lenses without adding lateral spread.

**Hard Prevention & Auto-Resolution Solver (`resolveCharacterOcclusion`):**
1. **Never** place two non-OTS characters within `|atan2(dx, dz)| < 10°` of the camera-to-subject ray.
2. **Enforce `overlapRatio <= 0.10`** (`0.00` preferred) and inter-silhouette gap `>= 0.03` screen units (`0.06` NDC) for all non-OTS pairs, and **`overlapRatio == 0.00` on the background character's head/face box** in OTS shots.
3. Run this deterministic screen-space solver after blocking and before rendering:
```js
export function projectCharNdcBox(camera, pos, H = 1.75, rW = 0.15 * H, yStart = 0, yEnd = H) {
  camera.updateMatrixWorld(true);
  const { camRight, camForward } = getCameraBasis(camera.position,
    camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3())));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const p = new THREE.Vector3();
  const v = new THREE.Vector3();
  let behindCount = 0;
  for (const dx of [-rW, rW]) {
    for (const dy of [yStart, yEnd]) {
      for (const dz of [-0.08 * H, 0.08 * H]) {
        p.copy(pos).addScaledVector(camRight, dx).addScaledVector(camForward, dz);
        p.y += dy;
        // Guard against near-plane NDC sign inversion (Three.js camera looks down -Z)
        if (v.copy(p).applyMatrix4(camera.matrixWorldInverse).z >= -camera.near) {
          behindCount++;
          continue;
        }
        p.project(camera);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
    }
  }
  const depth = pos.clone().sub(camera.position).dot(camForward);
  return { minX, maxX, minY, maxY, depth, behindCamera: behindCount === 8, headroomRatio: (1 - maxY) / 2 };
}

export function computeOverlapRatio(a, b) {
  const ox = Math.max(0, Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX));
  const oy = Math.max(0, Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY));
  const areaA = Math.max(1e-6, (a.maxX - a.minX) * (a.maxY - a.minY));
  const areaB = Math.max(1e-6, (b.maxX - b.minX) * (b.maxY - b.minY));
  return (ox * oy) / Math.min(areaA, areaB);
}

// Automatically separates occluded non-OTS characters laterally along camRight
// and pulls camera back if group exceeds aspect safe horizontal bounds.
export function resolveCharacterOcclusion(camera, target, chars, {
  H = 1.75, maxOverlap = 0.10, minGapNdc = 0.06, maxIter = 12,
} = {}) {
  const basis = getCameraBasis(camera.position, target);
  const vRad = THREE.MathUtils.degToRad(camera.fov);
  const safeMinX = camera.aspect < 1 ? -0.84 : -0.90;
  const safeMaxX = camera.aspect < 1 ?  0.76 :  0.90;

  for (let iter = 0; iter < maxIter; iter++) {
    camera.updateMatrixWorld(true);
    const boxes = chars.map(c => projectCharNdcBox(camera, c.position, c.H ?? H));
    let dirty = false;

    for (let i = 0; i < chars.length; i++) {
      for (let j = i + 1; j < chars.length; j++) {
        if (chars[i].isOtsFg || chars[j].isOtsFg) continue;
        const a = boxes[i], b = boxes[j];
        const ov = computeOverlapRatio(a, b);
        const gapNdc = Math.max(a.minX - b.maxX, b.minX - a.maxX);
        if (ov > maxOverlap || gapNdc < minGapNdc) {
          dirty = true;
          const centerA = (a.minX + a.maxX) * 0.5;
          const centerB = (b.minX + b.maxX) * 0.5;
          const dir = centerB >= centerA ? 1 : -1;
          const needNdc = (gapNdc < minGapNdc ? (minGapNdc - gapNdc) : 0.08) * 0.55;
          const visWA = 2 * a.depth * Math.tan(vRad / 2) * camera.aspect;
          const visWB = 2 * b.depth * Math.tan(vRad / 2) * camera.aspect;
          chars[i].position.addScaledVector(basis.camRightXZ, -dir * needNdc * visWA * 0.5);
          chars[j].position.addScaledVector(basis.camRightXZ,  dir * needNdc * visWB * 0.5);
        }
      }
    }

    // If spreading pushed anyone outside aspect safe horizontal limits, pull camera back along toCamXZ
    const minXAll = Math.min(...boxes.map(b => b.minX));
    const maxXAll = Math.max(...boxes.map(b => b.maxX));
    if (minXAll < safeMinX || maxXAll > safeMaxX) {
      dirty = true;
      camera.position.addScaledVector(basis.toCamXZ, 0.18 * H);
      camera.lookAt(target);
    }
    if (!dirty) break;
  }
}
```

### 8.2 Fixing AI Failure Mode #4: Disorienting / Badly Cropped Camera Angles
Run `validateCameraShot()` as a mandatory pre-render gate on every cut. Any `FAIL` triggers the paired deterministic fix:

```js
export function validateCameraShot({
  camera, target, chars, H = 1.75,
  axisMid = null, axisDir = null, expectedAxisSide = null,
  prevCameraPos = null, bgVerticalEdgePoints = [], // Array<THREE.Vector3> at head height
  isCutout25D = false, isOts = false,
}) {
  camera.updateMatrixWorld(true);
  const issues = [];
  const isVert = camera.aspect < 1;
  const basis = getCameraBasis(camera.position, target);
  const pitchRad = Math.asin(THREE.MathUtils.clamp(basis.camForward.y, -0.999, 0.999));
  const pitchDeg = THREE.MathUtils.radToDeg(pitchRad);

  // 1. Roll / Dutch guard (forbid accidental 1-5 deg tilt or extreme > 25 deg)
  const camUpActual = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const rollDeg = THREE.MathUtils.radToDeg(
    Math.atan2(camUpActual.dot(basis.camRight), camUpActual.dot(basis.camUp))
  );
  if ((Math.abs(rollDeg) > 1 && Math.abs(rollDeg) < 5) || Math.abs(rollDeg) > 25) {
    issues.push({ code: 'BAD_ROLL', value: rollDeg, fix: 'Zero roll or clamp |roll| to [8, 22] deg' });
  }

  // 2. Vertical FOV sanity (prevents H-vs-V FOV confusion)
  if ((isVert && (camera.fov < 16 || camera.fov > 80)) || (!isVert && (camera.fov < 8 || camera.fov > 60))) {
    issues.push({ code: 'EXTREME_VFOV', value: camera.fov, fix: 'Set focal length 24-105mm via filmGauge=35' });
  }

  // 3. 180-degree Line-of-Action invariant
  if (axisMid && axisDir && expectedAxisSide) {
    const s = axisDir.x * (camera.position.z - axisMid.z) - axisDir.z * (camera.position.x - axisMid.x);
    if (Math.sign(s) !== expectedAxisSide) {
      issues.push({ code: 'CROSSED_180_AXIS', value: s, fix: 'Mirror camera across axisDir or insert legal transition' });
    }
  }

  // 4. Jump-cut azimuth guard (>= 20 deg delta on same target if scale unchanged)
  if (prevCameraPos) {
    const vPrev = prevCameraPos.clone().sub(target).setY(0).normalize();
    const vCurr = camera.position.clone().sub(target).setY(0).normalize();
    const yawDelta = THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(vPrev.dot(vCurr), -1, 1)));
    const distRatio = camera.position.distanceTo(target) / Math.max(1e-4, prevCameraPos.distanceTo(target));
    if (yawDelta > 1 && yawDelta < 20 && distRatio > 0.74 && distRatio < 1.35) {
      issues.push({ code: 'JUMP_CUT_RISK', value: yawDelta, fix: 'Increase |Δθ| >= 30 deg OR scale ratio >= 1.35x' });
    }
  }

  // 5. Per-character headroom, UI safe zone, joint-crop, tangents & 2.5D viewing angle
  const vRad = THREE.MathUtils.degToRad(camera.fov);
  const horizonNdcY = -Math.tan(pitchRad) / Math.tan(vRad / 2);
  const minHr = isVert ? 0.12 : 0.05;
  const forbiddenJoints = [
    ['neck', 0.83, 0.87], ['elbow', 0.58, 0.62], ['wrist', 0.46, 0.50],
    ['knee', 0.25, 0.31], ['ankle', 0.04, 0.09],
  ];
  const boxes = chars.map(c => projectCharNdcBox(camera, c.position, c.H ?? H));
  const headBoxes = chars.map(c => {
    const chH = c.H ?? H;
    return projectCharNdcBox(camera, c.position, chH, 0.065 * chH, 0.84 * chH, chH);
  });

  chars.forEach((c, idx) => {
    const b = boxes[idx];
    const hb = headBoxes[idx];
    const chH = c.H ?? H;
    if (!c.isOtsFg && b.headroomRatio < minHr) {
      issues.push({ code: 'LOW_HEADROOM', char: idx, value: b.headroomRatio, fix: `Raise T.y or pull back so headroomRatio >= ${minHr}` });
    }
    if (!c.isOtsFg && isVert && b.maxY > 0.76) {
      issues.push({ code: 'TOP_UI_COLLISION', char: idx, value: b.maxY, fix: 'Keep maxNdcY <= 0.76 in 9:16' });
    }
    if (!c.isOtsFg && (b.minX < (isVert ? -0.84 : -0.92) || b.maxX > (isVert ? 0.76 : 0.92))) {
      issues.push({ code: 'EDGE_TANGENT_OR_UI', char: idx, value: [b.minX, b.maxX], fix: 'Pull camera back or adjust targetNdcX' });
    }
    // Bottom-edge joint-crop check (when bottom of frame cuts across body)
    if (!c.isOtsFg && b.minY < -1.0 && b.maxY > -1.0) {
      const fracAtBottom = (-1.0 - b.minY) / Math.max(1e-4, b.maxY - b.minY);
      for (const [joint, lo, hi] of forbiddenJoints) {
        if (fracAtBottom >= lo && fracAtBottom <= hi) {
          issues.push({ code: 'JOINT_CROP', char: idx, joint, value: fracAtBottom, fix: 'Shift T.y +/-0.05*H or adjust d +/-10% off joint' });
        }
      }
    }
    // Horizon slicing crown or neck within 0.06 NDC (0.03 screen units)
    const neckP = c.position.clone().add(new THREE.Vector3(0, 0.85 * chH, 0)).project(camera);
    if (Math.abs(horizonNdcY - b.maxY) < 0.06 || Math.abs(horizonNdcY - neckP.y) < 0.06) {
      issues.push({ code: 'HORIZON_TANGENT', char: idx, value: horizonNdcY, fix: 'Shift C.y by +/-0.15*H so horizon misses head/neck by >= 0.06 NDC' });
    }
    // Background vertical edge / pole piercing head (< 0.06 NDC = 0.03 screen units)
    const headCenterX = (hb.minX + hb.maxX) * 0.5;
    const headHalfW = (hb.maxX - hb.minX) * 0.5;
    for (const edgePt of bgVerticalEdgePoints) {
      const ep = edgePt.clone().project(camera);
      if (Math.abs(ep.x - headCenterX) < headHalfW + 0.06) {
        issues.push({ code: 'BG_POLE_HEAD_TANGENT', char: idx, value: ep.x - headCenterX, fix: 'Truck camera laterally along camRight via parallax formula' });
      }
    }
    // 2.5D edge-collapse angle check (>= 25 deg off plane edge)
    if (isCutout25D && c.planeNormalXZ) {
      const toCam = camera.position.clone().sub(c.position).setY(0).normalize();
      const sinAlpha = Math.abs(c.planeNormalXZ.dot(toCam));
      if (sinAlpha < 0.4226) {
        issues.push({ code: 'CUTOUT_EDGE_COLLAPSE', char: idx, value: THREE.MathUtils.radToDeg(Math.asin(sinAlpha)), fix: 'Clamp cutout yaw within 65 deg of toCamXZ or orbit camera' });
      }
    }
  });

  // 6. Pairwise character overlap check (<= 0.10 non-OTS; 0.00 on BG face in OTS)
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const aOts = isOts && chars[i].isOtsFg, bOts = isOts && chars[j].isOtsFg;
      if (aOts || bOts) {
        const fgBox = aOts ? boxes[i] : boxes[j];
        const bgHead = aOts ? headBoxes[j] : headBoxes[i];
        if (computeOverlapRatio(fgBox, bgHead) > 0.0) {
          issues.push({ code: 'OTS_FACE_OCCLUDED', pair: [i, j], fix: 'Shift camera laterally along camRight so BG face overlap == 0.00' });
        }
        continue;
      }
      const ov = computeOverlapRatio(boxes[i], boxes[j]);
      if (ov > 0.10) {
        issues.push({ code: 'CHARACTER_OCCLUSION', pair: [i, j], value: ov, fix: 'Run resolveCharacterOcclusion() or switch to Z-staggered I/L/A preset' });
      }
    }
  }

  return { pass: issues.length === 0, pitchDeg, rollDeg, horizonNdcY, issues };
}
```

### 8.3 Quick Pre-Render Checklist (Zero-Vagueness Gate)
- [ ] **FOV:** `camera.fov` set as **Vertical FOV** (or `setFocalLength(f)` with `filmGauge = 35`); `visW(d)` checked for `9:16` (`0.5625 * visH`).
- [ ] **No Occlusion (Failure #1):** Every non-OTS character pair has `overlapRatio <= 0.10` (`0.00` preferred) and gap `>= 0.06` NDC (`0.03` screen units); OTS background face has `overlapRatio == 0.00`.
- [ ] **Clean Framing (Failure #4):** `headroomRatio` in-spec (`>= 0.12` for `9:16`, `>= 0.05–0.10` for `16:9`), zero joint crops (`neck/elbow/wrist/knee/ankle`), zero horizon/pole/border tangents (`>= 0.06` NDC clearance).
- [ ] **Continuity:** `sideOfAxis` sign preserved across cuts; reverse pairs match `|δ_A - δ_B| <= 2°` and `|eyeNdcY_A - eyeNdcY_B| <= 0.04`; same-subject cuts obey `|Δθ| >= 30°` (floor `20°`) or `>= 1.35×` scale change.
- [ ] **2.5D Cutouts (if present):** `|planeNormal · toCamXZ| >= 0.4226` (`α_edge >= 25°`), camera-depth separation `>= 0.05` units, zero spherical billboarding on grounded actors.
