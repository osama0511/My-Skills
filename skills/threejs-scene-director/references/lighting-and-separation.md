# Lighting & Visual Separation Engineering Reference (Three.js)

> **Scope:** Concrete, quantitative Three.js lighting, visual shaping, figure-ground separation, shadow engineering, eye-guiding, and atmospheric depth rules distilled from animation lighting principles. Zero vague prose—every rule maps to an exact vector formula, degree/radian range, Kelvin/hex pair, luminance threshold, or executable Three.js snippet.

---

## 1. Shared Coordinate & Camera-Relative Light Placement Contract

All coordinates use **Three.js Standard Right-Handed Y-Up**:
- `WORLD_UP = new THREE.Vector3(0, 1, 0)`
- Ground plane: `y = 0`
- Subject anchor: `S = new THREE.Vector3(sx, sy, sz)` (typically torso/head center at `sy = 0.65 * H` for full body or `sy = 0.85 * H` for face/MCU; default character height `H = 1.75` units, eye level `eyeY = 0.91 * H ≈ 1.60`).

### 1.1 Camera Basis Vectors (Camera at `C`, LookAt Target at `T`)
```js
import * as THREE from 'three';

export const WORLD_UP = new THREE.Vector3(0, 1, 0);
export const rad = (deg) => (deg * Math.PI) / 180;

export function computeCameraBasis(C, T) {
  const camForward = T.clone().sub(C).normalize();
  const toCam = C.clone().sub(T).normalize();

  // Horizontal projections (guard against pure top-down/bottom-up degeneracy)
  const camForwardXZ = new THREE.Vector3(camForward.x, 0, camForward.z);
  if (camForwardXZ.lengthSq() < 1e-6) camForwardXZ.set(0, 0, -1);
  camForwardXZ.normalize();

  const toCamXZ = camForwardXZ.clone().negate();
  const camRight = new THREE.Vector3().crossVectors(camForward, WORLD_UP);
  if (camRight.lengthSq() < 1e-6) camRight.set(1, 0, 0);
  camRight.normalize();

  const camRightXZ = new THREE.Vector3(camRight.x, 0, camRight.z).normalize();
  const camUp = new THREE.Vector3().crossVectors(camRight, camForward).normalize();

  return { camForward, camForwardXZ, toCam, toCamXZ, camRight, camRightXZ, camUp };
}

// Shared symbol alias matching references/blocking-and-camera.md; note that
// scripts/audit-overlap.js also exports getCameraBasis(camera) with identical fields.
export const getCameraBasis = computeCameraBasis;
```

### 1.2 Unified Azimuth (`θ`) & Elevation (`φ`) Placement Formula
All light positions around subject `S` are parameterized relative to the camera-to-subject horizontal axis `toCamXZ`:

| Azimuth `θ` (deg) | Azimuth `θ` (rad) | World Direction Relative to Camera |
|---|---|---|
| `0°` | `0.000` | Directly on camera axis (`+toCamXZ`, frontal/flat) |
| `+45°` / `-45°` | `±0.785` | Camera Right / Left 3/4 Front (Rembrandt key zone) |
| `+90°` / `-90°` | `±1.571` | Pure Camera Right (`+camRightXZ`) / Camera Left (`-camRightXZ`) |
| `+135°` to `+165°` | `+2.356` to `+2.880` | Rear-Right Rim / Backlight zone |
| `-135°` to `-165°` | `-2.356` to `-2.880` | Rear-Left Rim / Backlight zone |
| `±180°` | `±3.142` | Directly behind subject (`camForwardXZ = -toCamXZ`) |

Elevation `φ`: `0°` (`0.000 rad`) = eye/anchor horizontal; `+90°` (`+1.571 rad`) = directly overhead (`+Y`); negative `φ` = below anchor (bounce / sinister under-light).

Exact canonical vector formulas (shared verbatim with `blocking-and-camera.md`):
- `dirXZ(θ) = toCamXZ.clone().multiplyScalar(Math.cos(rad(θ))).addScaledVector(camRightXZ, Math.sin(rad(θ))).normalize()`
- `dir(θ, φ) = dirXZ(θ).multiplyScalar(Math.cos(rad(φ))).addScaledVector(WORLD_UP, Math.sin(rad(φ))).normalize()`
- `lightPos = S.clone().addScaledVector(dir(θ, φ), distance)`

```js
export function dirXZ(basis, thetaDeg) {
  const t = rad(thetaDeg);
  return basis.toCamXZ
    .clone()
    .multiplyScalar(Math.cos(t))
    .addScaledVector(basis.camRightXZ, Math.sin(t))
    .normalize();
}

export function dir(basis, thetaDeg, phiDeg) {
  const p = rad(phiDeg);
  return dirXZ(basis, thetaDeg)
    .multiplyScalar(Math.cos(p))
    .addScaledVector(WORLD_UP, Math.sin(p))
    .normalize();
}

export const dirSpherical = dir;

export function placeLightAroundSubject(S, basis, thetaDeg, phiDeg, distance) {
  return S.clone().addScaledVector(dir(basis, thetaDeg, phiDeg), distance);
}
```

### 1.3 Three.js Physical Intensity Scaling Rule (`r155+` Physically Correct Units)
In modern Three.js (`r155+`), `DirectionalLight` and `HemisphereLight` use distance-independent irradiance (`intensity ∈ [0.05, 5.0]`), whereas `SpotLight` and `PointLight` default to `decay = 2` (inverse-square candela). Placing a `SpotLight` with `intensity = 3.0` at `distance = 8` delivers `3 / 64 = 0.047` (near-black!). Always scale `SpotLight`/`PointLight` intensity by `d²`:

```js
/**
 * Converts desired subject-surface irradiance E_target (same visual scale as DirectionalLight)
 * into candela intensity for PointLight / SpotLight with physical decay = 2.
 * Note: Three.js r155+ multiplies point/spot intensity by 1 / (d^2) directly in punctual light shader.
 */
export function physicalLightIntensity(targetIrradiance, distanceToSubject, decay = 2) {
  if (decay === 0) return targetIrradiance;
  return targetIrradiance * Math.pow(Math.max(distanceToSubject, 0.25), decay);
}
```

---

## 2. Three-Point Lighting & Animation Extensions

### 2.1 Master Role & Placement Matrix
Let `keySide = +1` (Key on Camera Right) or `-1` (Key on Camera Left). Opposite side is `-keySide`.

| Light Role | Three.js Type | Azimuth `θ` (deg / rad) | Elevation `φ` (deg / rad) | Distance (`H = 1.75`) | `castShadow` | Relative Target `E` (`I_key = 1.0`) | Purpose & Color Rule |
|---|---|---|---|---|---|---|---|
| **Key (Standard 3/4 / Rembrandt)** | `DirectionalLight` or `SpotLight` | `keySide * [35°, 50°]` (`0.61–0.87 rad`; canonical `45°` / `0.785 rad`) | `[30°, 48°]` (`0.52–0.84 rad`; canonical `40°–45°`) | `4H–7H` (`7–12 m`) | **`true`** | `1.00` (baseline `2.4–4.2`) | Primary form shaper & dominant shadow. Tinted by source Kelvin (never raw `#FFFFFF`). |
| **Key (Dramatic / Cross)** | `SpotLight` or `DirectionalLight` | `keySide * [65°, 95°]` (`1.13–1.66 rad`) | `[18°, 35°]` (`0.31–0.61 rad`) | `3.5H–6H` (`6–10.5 m`) | **`true`** | `1.00` (`3.2–4.5`) | High-contrast side falloff, elongated shadows. |
| **Key (Rim-Key / Silhouette)** | `SpotLight` or `DirectionalLight` | `keySide * [145°, 175°]` (`2.53–3.05 rad`) | `[20°, 45°]` (`0.35–0.79 rad`) | `4H–7H` (`7–12 m`) | **`true`** | `1.00` (`3.5–5.0`) | Backlit sunset, small distant subject, or hand-gesture silhouette pop. |
| **Key (Under-Light / Sinister)** | `SpotLight` or `PointLight` | `keySide * [15°, 45°]` (`0.26–0.79 rad`) | `[-35°, -15°]` (`-0.61` to `-0.26 rad`) | `1.2H–2.5H` (`2.1–4.4 m`) | **`true`** | `1.00` (`2.5–3.8`) | Villain / campfire / flashlight; upward shadows break natural sky expectation. |
| **Fill (Directional / Broad)** | `DirectionalLight` (or wide `SpotLight`) | `-keySide * [40°, 70°]` (`0.70–1.22 rad`) | `[8°, 25°]` (`0.14–0.44 rad`) | `4H–6H` (`7–10.5 m`) | **`false`** | `0.03–0.38` (by mood table) | Lifts shadow side above dead black. Tinted to opposite temperature of Key (e.g., sky blue `#8AB4F8` for warm sun). |
| **Hemisphere Base (Sky + Ground)** | `HemisphereLight` | N/A (vertical `+Y / -Y` axis) | `+90°` / `-90°` | N/A | **`false`** | `0.03–0.28` (**HARD CAP!**) | Replaces flat `AmbientLight`. Supplies colored sky fill + ground bounce gradient without flattening form. |
| **Rim / Back Light** | `DirectionalLight` or tight `SpotLight` | `-keySide * [135°, 165°]` (`2.36–2.88 rad`; canonical `150°` / `2.618 rad`) | `[25°, 50°]` (`0.44–0.87 rad`; canonical `35°` / `0.611 rad`) | `3H–5H` (`5.2–8.8 m`) | **`false`** | `0.35–0.85` (never exceeds Key unless Rim-Key) | Separates silhouette, hands & hair from BG. Uses exact unified `dirSpherical` formula. |
| **Kick Light (Specular/Edge Accent)** | `SpotLight` (tight cone) | `-keySide * [95°, 125°]` (`1.66–2.18 rad`) | `[0°, 18°]` (`0.00–0.31 rad`) | `2.5H–4H` (`4.4–7.0 m`) | **`false`** | `0.20–0.45` | Breaks up flat diffuse fill areas with low-angle grazing specular variation. |
| **Bounce Light (Floor/Wall Return)** | `PointLight` or wide `SpotLight` | `keySide * [0°, 35°]` (`0.00–0.61 rad`) | `[-55°, -25°]` (`-0.96` to `-0.44 rad`) | `1.0H–1.8H` (`1.75–3.15 m`) | **`false`** | `0.10–0.25` (+25% if key/volumetric boosted) | Lifts underside of chin/jaw/torso. Color MUST match floor/ground albedo (grass, wood, sand, water). |
| **Practical / Utility Light** | `PointLight` or `SpotLight` | Diegetic prop position | Diegetic prop height | `distance = 2.5×–4.5×` reach | `false` (max 1 `true` if hero) | `0.40–1.20` at prop; `decay = 2` | Lamps, candles, screens, fire; localizes pools and integrates character into set. |

### 2.2 Three.js Light Class Concrete Parameter Ranges

| Light Class | Mandatory Parameters & Safe Production Ranges |
|---|---|
| `THREE.DirectionalLight` | `intensity`: Key `2.2–4.5`, Fill `0.10–0.90`, Rim `0.90–2.60`. Always attach `light.target` to `scene` (`scene.add(light.target)`) and aim at `S`. Use for sun, moon, broad directional fill, or stage-wide rim. |
| `THREE.SpotLight` | `angle`: Tight pool `15°–25°` (`0.26–0.44 rad`), Character key `28°–42°` (`0.49–0.73 rad`), Wide fill/bounce `45°–65°` (`0.79–1.13 rad`). `penumbra`: Hard theatrical `0.15–0.30`, Natural cinematic `0.45–0.75`, Soft pool/bounce `0.75–1.00`. `decay`: **`2`** (physical). `distance`: `1.8 * d_to_subject` to `3.0 * d_to_subject` (never `0` for local practicals/pools so falloff stays bounded). `intensity`: `physicalLightIntensity(targetE, d, 2)`. |
| `THREE.HemisphereLight` | `skyColor` + `groundColor` MUST be distinct hues/luminances (never identical gray). **Hard Intensity Caps**: Noir `<= 0.12`, Dramatic `<= 0.25`, Natural `<= 0.50`, High-Key `<= 0.70`. Never combine with `AmbientLight > 0.10`. |
| `THREE.PointLight` | Strictly for on-screen/nearby practicals (candle, bulb, phone, fireplace) or localized floor bounce. `decay = 2`, `distance = 2.5–8.0` units (candle `2.5–3.5`, table lamp `4.5–7.0`, streetlamp `9.0–14.0`), `intensity = physicalLightIntensity(targetE, d_reach, 2)`, `castShadow = false` (cubemap shadows cost 6× draw calls—use `SpotLight` instead if shadows are needed). |
| `THREE.AmbientLight` | **BANNED as primary fill.** Default `0.0` (hard ceiling `<= 0.12` ONLY if lifting dead black inside closed caves with no HemisphereLight). |

### 2.3 Deterministic Rig Build Order (Preventing Blowouts & Flatness)
1. **Color Management First:** Configure `ACESFilmicToneMapping`, `SRGBColorSpace`, and `toneMappingExposure` before tuning any light.
2. **Never Light Over Pure Black:** Place a mid-tone or actual background behind `S` before evaluating character edge values.
3. **Establish Subtle Ambient Base (`HemisphereLight`):** Set sky/ground color pair at mood cap; confirm scene has gentle vertical shaping (`top > bottom`) without washing shadows.
4. **Place & Verify Key Alone:** Aim Key at `S` (`θ = ±45°`, `φ = 40°` baseline). Check that peak key highlight on skin/clothing stays `L_linear <= 0.75` (leaves headroom so Fill + Rim + Bounce do not clip to flat white `1.0`). Verify hat/brow shadow does **not** slice across eyeballs.
5. **Add Opposite Fill (`-keySide`):** Lift shadow side to target Key:Fill contrast ratio. Tint fill to sky/environment hue (`S_hsl ∈ [0.15, 0.35]`).
6. **Add Ground Bounce (`φ < 0°`):** Tint to ground plane albedo (`10%–25%` of Key) to rescue underside of chin/collar.
7. **Add Rim (`-keySide`, `θ ∈ [±135°, ±165°]`, `φ ∈ [25°, 50°]`) & Optional Kick:** Separate head, shoulders, and active hand props from BG.
8. **Add Practicals / Pools / Eye Catchlight:** Ground diegetic sources (`decay = 2`) and place single eye catchlight ("eye ding") at 10 o'clock (`θ ≈ -35°` to `-45°`) or 2 o'clock (`θ ≈ +35°` to `+45°`) on the key side, never dead center; keep sclera linear luminance `L ∈ [0.55, 0.75]` with subtle upper-lid contact darkening.

### 2.4 Executable Three.js Character Rig Builder
```js
export const LIGHTING_PRESETS = {
  highKey: {
    keyTheta: 30, keyPhi: 35, keyE: 2.5, keyColor: 0xfff4e0,
    fillTheta: -45, fillPhi: 18, fillE: 0.90, fillColor: 0xcce0ff,
    hemiSky: 0xdbeaff, hemiGround: 0x9c8b78, hemiI: 0.65,
    rimTheta: -145, rimPhi: 38, rimE: 1.05, rimColor: 0xfff8eb,
    bounceTheta: 15, bouncePhi: -40, bounceE: 0.40, bounceColor: 0xe2c7a4,
    exposure: 1.12,
  },
  natural: {
    keyTheta: 45, keyPhi: 42, keyE: 3.1, keyColor: 0xffe8c8,
    fillTheta: -55, fillPhi: 15, fillE: 0.45, fillColor: 0x8bb6f0,
    hemiSky: 0x9ec5f8, hemiGround: 0x5c4d3c, hemiI: 0.45,
    rimTheta: -150, rimPhi: 35, rimE: 1.65, rimColor: 0xdbeeff,
    bounceTheta: 25, bouncePhi: -42, bounceE: 0.45, bounceColor: 0xc8a47c,
    exposure: 1.05,
  },
  dramatic: {
    keyTheta: 72, keyPhi: 30, keyE: 3.7, keyColor: 0xffc88a,
    fillTheta: -65, fillPhi: 12, fillE: 0.22, fillColor: 0x4b74b8,
    hemiSky: 0x3b588c, hemiGround: 0x241d1a, hemiI: 0.22,
    rimTheta: -155, rimPhi: 32, rimE: 2.15, rimColor: 0xaad4ff,
    bounceTheta: 35, bouncePhi: -45, bounceE: 0.35, bounceColor: 0x8c6042,
    exposure: 0.98,
  },
  noir: {
    keyTheta: 95, keyPhi: 24, keyE: 4.2, keyColor: 0xffe2be,
    fillTheta: -70, fillPhi: 10, fillE: 0.10, fillColor: 0x2f4978,
    hemiSky: 0x1d2d4a, hemiGround: 0x0f1014, hemiI: 0.10,
    rimTheta: -160, rimPhi: 28, rimE: 2.60, rimColor: 0xcfe4ff,
    bounceTheta: 40, bouncePhi: -45, bounceE: 0.20, bounceColor: 0x4a3d35,
    exposure: 0.92,
  },
};

export function buildCharacterLightRig(scene, S, basis, presetName = 'natural', {
  H = 1.75,
  keySide = 1, // +1 = Camera Right, -1 = Camera Left
  useSpotKey = false,
  groundBounceColor = null,
} = {}) {
  const p = LIGHTING_PRESETS[presetName] || LIGHTING_PRESETS.natural;
  const rig = new THREE.Group();
  rig.name = `LightRig_${presetName}`;

  // 1. Hemisphere base (replaces AmbientLight)
  const hemi = new THREE.HemisphereLight(p.hemiSky, groundBounceColor ?? p.hemiGround, p.hemiI);
  hemi.name = 'Hemi_SkyGround';
  rig.add(hemi);

  // 2. Key light (ONLY default shadow caster)
  const keyDist = 5.5 * H;
  const keyPos = placeLightAroundSubject(S, basis, keySide * p.keyTheta, p.keyPhi, keyDist);
  let key;
  if (useSpotKey) {
    key = new THREE.SpotLight(
      p.keyColor,
      physicalLightIntensity(p.keyE, keyDist, 2),
      keyDist * 2.4,
      rad(32),
      0.55,
      2
    );
  } else {
    key = new THREE.DirectionalLight(p.keyColor, p.keyE);
  }
  key.name = 'Key_Primary';
  key.position.copy(keyPos);
  key.target.position.copy(S);
  key.castShadow = true;
  rig.add(key, key.target);

  // 3. Opposite-side Fill (no shadows)
  const fillDist = 5.0 * H;
  const fill = new THREE.DirectionalLight(p.fillColor, p.fillE);
  fill.name = 'Fill_Secondary';
  fill.position.copy(placeLightAroundSubject(S, basis, keySide * p.fillTheta, p.fillPhi, fillDist));
  fill.target.position.copy(S);
  fill.castShadow = false;
  rig.add(fill, fill.target);

  // 4. Opposite-side Rim using exact unified dirSpherical formula
  const rimDist = 4.0 * H;
  const rim = new THREE.DirectionalLight(p.rimColor, p.rimE);
  rim.name = 'Rim_Separation';
  rim.position.copy(placeLightAroundSubject(S, basis, keySide * p.rimTheta, p.rimPhi, rimDist));
  rim.target.position.copy(S);
  rim.castShadow = false;
  rig.add(rim, rim.target);

  // 5. Localized Ground Bounce (PointLight with physical decay)
  const bounceDist = 1.4 * H;
  const bounce = new THREE.PointLight(
    groundBounceColor ?? p.bounceColor,
    physicalLightIntensity(p.bounceE, bounceDist, 2),
    bounceDist * 3.0,
    2
  );
  bounce.name = 'Bounce_Ground';
  bounce.position.copy(placeLightAroundSubject(S, basis, keySide * p.bounceTheta, p.bouncePhi, bounceDist));
  bounce.position.y = Math.max(0.15, bounce.position.y); // stay above ground plane y = 0
  bounce.castShadow = false;
  rig.add(bounce);

  scene.add(rig);
  return { rig, hemi, key, fill, rim, bounce, exposure: p.exposure };
}
```

---

## 3. Lighting Contrast Ratios & Anti-Flat-Lighting Rules (Solving AI Failure Mode #2)

### 3.1 Contrast Ratio & Ansel Adams Zone Budgets
Effective lighting contrast ratio is defined as `K:F_eff = E_lit_side / E_shadow_side`, measured in stops as `log2(K:F_eff)`. Ansel Adams Zones (`0–10`) map linear luminance via `L_lin ≈ (Zone / 10)^2.2` (`Zone ≈ 10 * L_lin^(1/2.2)`):

| Mood / Genre | Effective `K:F_eff` Ratio | Stop Delta | Key `θ` (deg) | Key `φ` (deg) | `I_key` | `I_fill` | `I_hemi` | Max `(I_fill + I_hemi) / I_key` | Target Zone Span |
|---|---|---|---|---|---|---|---|---|---|
| **High-Key / Comedy / Kids / Explainer** | `1.5:1` – `2.2:1` | `0.6 – 1.1` | `±22°–35°` | `30°–42°` | `2.2–2.8` | `0.75–1.05` | `0.55–0.70` | `<= 0.65` | Zones `3 – 9` (`L ∈ [0.07, 0.80]`) |
| **Natural / Daylight / Character Beauty** | `3:1` – `4.5:1` | `1.6 – 2.2` | `±38°–52°` | `35°–46°` | `2.8–3.5` | `0.35–0.55` | `0.35–0.50` | `<= 0.35` | Zones `2 – 9` (`L ∈ [0.03, 0.80]`) |
| **Dramatic / Thriller / Golden Dusk** | `6:1` – `9:1` | `2.6 – 3.2` | `±62°–85°` | `20°–36°` | `3.4–4.2` | `0.18–0.30` | `0.18–0.28` | `<= 0.16` | Zones `1 – 9` (`L ∈ [0.01, 0.82]`) |
| **Noir / Low-Key / Villain / Mystery** | `12:1` – `18:1+` | `3.6 – 4.2+` | `±85°–125°` | `15°–30°` | `3.8–4.8` | `0.06–0.14` | `0.06–0.12` | `<= 0.07` | Zones `0 – 9` (`L ∈ [0.004, 0.85]`) |

### 3.2 Hard Bans Against Flat Lighting (AI Failure Mode #2)
1. **No High Ambient Wash:** NEVER set `AmbientLight.intensity > 0.12` or `HemisphereLight.intensity > 0.70` (or `> 0.35 * I_key` outside High-Key). Excessive ambient destroys form falloff across spheres, faces, and cubes.
2. **No On-Axis Frontal Key:** NEVER place Key within `|θ_key| < 22°` (`0.384 rad`) unless deliberately lighting a flat graphic comedy gag—and even then enforce a rim or specular kicker.
3. **No Identical Pure-White Lights (`#FFFFFF`):** Every light MUST carry a Kelvin/hue tint (`Key` and `Fill` separated by `>= 1800 K`). Uniform `#FFFFFF` lights collapse chromatic shaping.
4. **No Uniform Flat Walls/Floors:** Any wall or floor larger than `3H × 3H` MUST exhibit a luminance gradient of `>= 25%` across its visible span—achieved via `SpotLight` cone falloff (`penumbra >= 0.45`, `decay = 2`), corner darkening (`PointLight` reach stopping before room corners), or procedural gobo shadow breakups.
5. **Specular Shaping Over Diffuse Flooding:** When a shadow side or matte prop looks flat, **do not** raise diffuse Fill above the table ceiling. Instead, vary material `roughness` (`0.35–0.55` specular parts vs `0.80–0.95` matte parts) or add a low-angle **Kick Light** (`θ = -keySide * [95°, 120°]`, `φ = [5°, 15°]`, `E = 0.25 * I_key`).
6. **Multi-Character Hierarchy:** When 2+ characters share the frame, keep a **consistent Key azimuth sign** across the scene (`Δθ_key <= 15°`), give the primary speaker/hero `+15% to +25%` higher local key/pool irradiance than secondary characters, and never allow a secondary character's rim to outshine the hero's face.

---

## 4. Figure-Ground / Subject-Background Separation (Solving AI Failure Mode #3)

Every shot MUST pass **at least two** of the three separation axes below (Luminance is **mandatory** unless executing an intentional camouflage gag).

### 4.1 Axis 1: Value / Luminance Separation (Rec. 709 Linear sRGB)
Compute linear sRGB relative luminance from linear-space RGB (`[0, 1]`):
$$L = 0.2126 \cdot R_{\text{lin}} + 0.7152 \cdot G_{\text{lin}} + 0.0722 \cdot B_{\text{lin}}$$
Approximate perceived sRGB lightness and Ansel Adams Zone:
$$Y_{\text{srgb}} = L^{1/2.2}, \qquad \text{Zone} = 10 \cdot Y_{\text{srgb}}$$
Luminance Contrast Ratio (subject head/torso average `L_subj` vs immediate background behind subject `L_bg`):
$$\text{CR} = \frac{\max(L_{\text{subj}}, L_{\text{bg}}) + 0.05}{\min(L_{\text{subj}}, L_{\text{bg}}) + 0.05}, \qquad \Delta L = |L_{\text{subj}} - L_{\text{bg}}|$$

| Separation Grade | Min Linear `ΔL` | Min Perceptual `ΔY_srgb` | Min `ΔZone` | Min Contrast Ratio `CR` | Action |
|---|---|---|---|---|---|
| **FAIL (Blending)** | `< 0.12` | `< 0.18` | `< 1.8` | `< 2.2 : 1` | **REJECT.** Darken BG, add gobo shadow behind `S`, boost key pool, or flip to Dark-over-Light. |
| **PASS (Minimum)** | `>= 0.12` | `>= 0.20` | `>= 2.0` | `>= 2.2 : 1` | Acceptable only if paired with strong Color Temp split (`ΔK >= 2200 K`) AND Rim. |
| **TARGET (Strong)** | `>= 0.20` | `>= 0.28` | `>= 2.8` | `>= 3.0 : 1` | Standard production separation for clear 1-second visual reads. |
| **HIGH-IMPACT** | `>= 0.35` | `>= 0.40` | `>= 4.0` | `>= 4.5 : 1` | Hero spotlight / backlit silhouette / dramatic focus shots. |

**Two Legal Polarity Modes:**
- **Light-over-Dark (Default Hero Read):** Lit Subject `L_subj ∈ [0.28, 0.65]` (Zones `6–8`) over Immediate Background `L_bg ∈ [0.02, 0.11]` (Zones `1–3.5`).
- **Dark-over-Light (Silhouette / Window Read):** Subject `L_subj ∈ [0.02, 0.10]` (Zones `1–3`) over Immediate Background `L_bg ∈ [0.42, 0.85]` (Zones `7–9`). Keep subject shadow floor `L_subj >= 0.02` so dark clothing retains form instead of crushing to `#000000`.

### 4.2 Axis 2: Color Temperature, Hue & Saturation Separation

| Source / Atmosphere | Kelvin (`K`) | Linear-Friendly Hex | Typical Role |
|---|---|---|---|
| Candle / Match / Fire | `1900 K` | `#FF9329` | Warm practical pool / intense accent |
| Tungsten Lamp / Warm Bulb | `2700 K` | `#FFC58F` | Interior warm key / cozy window glow |
| Golden Hour Sun (Low `φ = 10°–20°`) | `3400 K` | `#FFD4A1` | Dramatic warm key / rim-key |
| Morning / Afternoon Sun | `4800 K` | `#FFEBD2` | Clean warm-neutral daylight key |
| Neutral Midday Sun | `5600 K` | `#FFF6EA` | High-key neutral sun |
| Overcast Sky / Window Fill | `6800 K` | `#D4E5FF` | Soft cool fill / neutral exterior |
| Clear Blue Sky Shadow Fill | `8500 K` | `#9EC0FA` | Outdoor shadow fill / Hemisphere sky |
| Moonlight / Deep Night Ambient | `10000 K` | `#6E95D8` | Nocturnal rim / cool background wash |
| Industrial Fluorescent | `4200 K + G` | `#D8F5E0` | Sterile/alienating interior wash |

**Quantitative Color Separation Rules:**
1. **Warm-vs-Cool Split:** Maintain `|K_key - K_fill_or_bg| >= 1800 K` (target `2500–4500 K`, e.g., `3400 K` warm hero key `#FFD4A1` against `8000 K` cool BG/fill `#8FB4ED`, or cool hero key `7500 K` against warm tungsten BG `2700 K`).
2. **Complementary Palette Pop:** Place subject hero hue separated by `ΔH ∈ [150°, 210°]` from dominant background hue (e.g., warm red/orange character `H = 12°` over muted blue-green foliage `H = 175°`).
3. **Saturation-over-Desaturated Rule:** Cap Background material/light HSL saturation at `S_bg <= 0.40` (and keep `S_subj - S_bg >= 0.20`). Mute bright distracting props away from the focal point.
4. **Hero Color Protection:** Never let a complementary Fill/Hemisphere light gray out a character's iconic hero color (e.g., blue fill turning warm skin cadaverous). Keep Fill/Hemisphere light HSL saturation inside `[0.15, 0.35]` and avoid pure grayscale shadow fills (`S_fill >= 0.12`).

### 4.3 Axis 3: Edge / Silhouette Rim & Shadow-Swath Separation
- **Rim Geometry:** Place Rim at `θ_rim = -keySide * [135°, 165°]` (`2.36–2.88 rad`), `φ_rim ∈ [25°, 50°]` (`0.44–0.87 rad`), raising silhouette edge luminance by `>= +0.15` linear (`>= +1.5` Zones) above the immediate background pixel.
- **Shadow Swaths for Separation:** Aim key/gobo shadow patches directly onto the wall/ground *behind* a bright character to manufacture a Zone `1.5–3` dark backdrop, or cast a clean shadow diagonal *between* two opposing characters to visualize conflict.
- **Lighting Tangent Ban:** Never allow a hard cast-shadow boundary to slice vertically through a character's head centerline or across the eyeball; shift `θ_key` by `±8°–15°` or soften `penumbra` (`>= 0.50`) until the shadow edge clears the silhouette by `>= 0.03` normalized screen width.

### 4.4 Automated Luminance & Contrast Audit Helper
```js
export function hexToLinearLuminance(hex, lightIntensity = 1.0, lightHex = 0xffffff) {
  const mat = new THREE.Color(hex); // Three.js r152+ auto-converts sRGB hex -> linear
  const lit = new THREE.Color(lightHex);
  const r = Math.min(1, mat.r * lit.r * lightIntensity);
  const g = Math.min(1, mat.g * lit.g * lightIntensity);
  const b = Math.min(1, mat.b * lit.b * lightIntensity);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function auditFigureGroundSeparation(L_subj, L_bg) {
  const deltaL = Math.abs(L_subj - L_bg);
  const cr = (Math.max(L_subj, L_bg) + 0.05) / (Math.min(L_subj, L_bg) + 0.05);
  const zoneSubj = 10 * Math.pow(Math.max(L_subj, 0), 1 / 2.2);
  const zoneBg = 10 * Math.pow(Math.max(L_bg, 0), 1 / 2.2);
  const deltaZone = Math.abs(zoneSubj - zoneBg);
  return {
    passed: deltaL >= 0.12 && cr >= 2.2 && deltaZone >= 2.0,
    strong: deltaL >= 0.20 && cr >= 3.0 && deltaZone >= 2.8,
    polarity: L_subj >= L_bg ? 'light-over-dark' : 'dark-over-light',
    deltaL: +deltaL.toFixed(3),
    contrastRatio: +cr.toFixed(2),
    deltaZone: +deltaZone.toFixed(2),
  };
}
```

---

## 5. Dual Character Lighting Engineering: 3D Volumetric vs 2.5D Flat/Cutout/Inked

### 5.1 Parameter Comparison Matrix

| Property | Mode A: **3D Volumetric Characters** | Mode B: **2.5D Flat / Cutout / Inked Characters** |
|---|---|---|
| **Surface Normals** | Curved 3D mesh normals (`dot(N, L)` varies continuously across silhouette) | Uniform planar normal `N ≈ toCamXZ` (**Flat-Normal Trap!**) |
| **Key Azimuth `θ_key`** | `±35°–95°` (`0.61–1.66 rad`) | Clamp `±25°–55°` (`0.44–0.96 rad`) unless using cylindrical normal bend |
| **Rim Light Mechanics** | Real `DirectionalLight`/`SpotLight` at `θ ∈ [±135°, ±165°]` grazes curved edges | Rear directional rim yields `dot(N, L_rim) <= 0` (**ZERO effect on flat card!**) — requires 2.5D solutions below |
| **Material Type** | `MeshStandardMaterial` (`roughness ∈ [0.35, 0.85]`) or `MeshToonMaterial` | `MeshStandardMaterial` (`roughness: 0.88–0.95`, `metalness: 0`) + cylindrical normal map, OR `MeshToonMaterial` / custom rim shader |
| **`castShadow`** | `true` | `true` (MANDATORY: `material.shadowSide = THREE.DoubleSide` + `material.alphaTest = 0.5`) |
| **`receiveShadow`** | `true` | `false` for pre-inked flat cel cards (avoids shadow banding), OR `true` only with ultra-low `normalBias` |
| **`shadow.bias`** | `-0.0005` to `-0.0001` (default `-0.0003`) | `-0.0004` to `-0.0001` (default `-0.0002`) |
| **`shadow.normalBias`** | `0.02` to `0.05` (default `0.03`) | **`0.005` to `0.015`** (default `0.008` — prevents peter-panning off thin plane!) |

### 5.2 Mode A: 3D Volumetric Characters
- Rely on curved geometry normals so the Key (`θ = ±45°`, `φ = 40°`) creates smooth terminator roll-off and the Rim (`θ = ∓150°`, `φ = 35°`) catches a crisp grazing band (`0 < dot(N, V) < 0.45` while `dot(N, L_rim) > 0.25`).
- Differentiate surface roughness across body materials: skin/matte cloth `roughness = 0.65–0.85`, hair/shoes/leather `roughness = 0.30–0.48`, metal props `roughness = 0.20–0.38`, `metalness = 0.75–0.95`.
- Keep `castShadow = true` and `receiveShadow = true` on all opaque body meshes.

### 5.3 Mode B: Solving the Flat-Normal Trap for 2.5D Flat/Cutout/Inked Characters
On a flat 2.5D card whose front normal faces the camera (`N ≈ toCamXZ`):
1. A rear Rim Light (`θ = ±150°`) produces `dot(N, L_rim) = cos(150°) * cos(35°) = -0.709 < 0`, which Lambert/PBR clamps to **`0.0` (completely invisible!)**.
2. A dramatic side Key (`θ = 80°`) produces `cos(80°) = 0.174` uniformly across the entire card—flattening and darkening the whole character instead of sculpting half of it.

**Apply this 5-Part 2.5D Engineering Solution:**
1. **Cylindrical Normal Bend (Best-in-Class Real-Light Shaping + Rim on Flat Planes):** Assign a procedural `DataTexture` normal map (or bent vertex normals) that curves `N.x` horizontally across UV X (`N.z = sqrt(1 - N.x²)`). Use `bendStrength = 0.55` (`±33°` edge normal tilt) for gentle cross-body Key shaping (`±45°–65°`) + high-side Kicker (`-keySide * [75°, 115°]`), or `bendStrength = 0.85` (`±58°` edge tilt) so a rear Rim up to `±145°` catches a real grazing edge highlight (`dot(N_edge, L_rim) > 0.12`) while leaving the center unlit!
2. **Angled High-Side Kicker (If Unbent Flat Plane):** Keep kicker azimuth inside `θ = -keySide * [72°, 86°]` (`1.26–1.50 rad`, just in front of the plane so `dot(N, L) > 0.07`) or layer multi-plane parts with `>= 0.05` Z-offset.
3. **2D Alpha-Offset Edge-Rim Shader / Ink Outline:** For unbent sprites/billboards, pair a `2–4 px` dark ink outline (`#141118`, `L <= 0.015`) against bright backgrounds, OR add a directional alpha-offset rim in fragment shader (`float rimMask = alpha * (1.0 - texture2D(map, vUv - rimDirUV * pxWidth).a);` added as `rimColor * rimMask * 0.85`) along the `-keySide` silhouette against dark backgrounds (`L_bg <= 0.12`).
4. **Background Luminance Drop + BG Halo Pool:** Aim a dedicated low-intensity separation `SpotLight` (`angle = 26°`, `penumbra = 0.85`, `castShadow = false`) at the **3D background wall behind `S`** (Dark-over-Light halo when hero is dark/inked), OR drop BG wall irradiance by `50%–70%` via shadow/gobo while keeping the 2.5D character lit to `L ∈ [0.30, 0.65]` (Light-over-Dark).
5. **Cutout Shadow Integrity:** ALWAYS set `material.shadowSide = THREE.DoubleSide` (so cards still cast shadows when the key is angled past `±80°`), `material.alphaTest = 0.5` (prevents solid rectangle shadows!), `shadow.normalBias = 0.008`, and place a grounded contact-shadow decal at `y = 0.005` under the feet.

```js
/**
 * Procedural cylindrical normal map for 2.5D flat/cutout characters:
 * Converts a flat billboard normal into a subtle horizontal cylinder so real
 * Three.js Key, Fill, and Rim/Kicker lights produce authentic cross-body shading!
 */
export function createCylindricalNormalMap(bendStrength = 0.55, width = 64) {
  const data = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const u = (i / (width - 1)) * 2 - 1; // [-1, +1] left to right
    const nx = u * bendStrength;
    const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx));
    data[i * 4 + 0] = Math.round((nx * 0.5 + 0.5) * 255); // R = X
    data[i * 4 + 1] = 128;                                // G = Y (0)
    data[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255); // B = Z
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace; // linear data!
  tex.needsUpdate = true;
  return tex;
}

export function configure25DCutoutMesh(mesh, albedoTex, { receiveShadow = false } = {}) {
  albedoTex.colorSpace = THREE.SRGBColorSpace;
  mesh.material = new THREE.MeshStandardMaterial({
    map: albedoTex,
    normalMap: createCylindricalNormalMap(0.55),
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.90,
    metalness: 0.0,
    alphaTest: 0.5,                  // crisp silhouette shadow, zero quad-box shadow
    side: THREE.DoubleSide,
    shadowSide: THREE.DoubleSide,    // casts shadow from any key azimuth
  });
  mesh.castShadow = true;
  mesh.receiveShadow = receiveShadow;
}
```

---

## 6. Guiding the Viewer's Eye with Light (Hierarchy, Pools, Gobos, Framing & Volumetrics)

### 6.1 Focal Luminance Hierarchy (The Quantitative Squint Test)
1. **Primary Focus (Character Head/Eyes or Hero Prop):** Highest contrast and/or brightness in frame (Light-over-Dark: `L_head = 1.15–1.25 × L_torso`; sclera `L ∈ [0.55, 0.75]`, never clipped `> 0.92`).
2. **Secondary Focus / Travel-Path Breadcrumbs:** If a shot contains 2–3 story points (e.g., character + exit door/goal), step spotlight pool intensities monotonically:
   - Primary pool: `1.00 × E_key`
   - Secondary pool: `0.55–0.70 × E_key`
   - Tertiary background pool: `0.30–0.45 × E_key`
3. **Non-Focal Background Ceiling:** In Light-over-Dark shots, keep average background luminance `L_bg <= 0.60 × L_focal` and background saturation `S_bg <= 0.40`.

### 6.2 Pools of Light & Procedural Gobo Projection (`THREE.SpotLight`)
Use `THREE.SpotLight` with `spotLight.map` (natively supported in Three.js r150+) to carve focal light pools and project offscreen geometry (blinds, foliage, mullions, clouds) with zero extra meshes:

```js
/**
 * Generates an in-memory procedural gobo texture (SRGBColorSpace) for SpotLight.map.
 * mode: 'blinds' | 'foliage' | 'window' | 'vignettePool'
 */
export function createProceduralGobo(mode = 'window', size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  if (mode === 'blinds') {
    ctx.fillStyle = '#ffffff';
    const slats = 8;
    const step = size / slats;
    for (let i = 0; i < slats; i++) ctx.fillRect(0, i * step + step * 0.28, size, step * 0.44);
  } else if (mode === 'window') {
    ctx.fillStyle = '#ffffff';
    const m = size * 0.14;
    const bar = size * 0.06;
    ctx.fillRect(m, m, size - 2 * m, size - 2 * m);
    ctx.fillStyle = '#000000';
    ctx.fillRect(size * 0.5 - bar * 0.5, 0, bar, size);
    ctx.fillRect(0, size * 0.5 - bar * 0.5, size, bar);
  } else if (mode === 'foliage') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#181818';
    // Deterministic dappled leaf blotches (no Math.random drift)
    for (let i = 0; i < 42; i++) {
      const x = ((i * 73) % 100) / 100 * size;
      const y = ((i * 137) % 100) / 100 * size;
      const r = size * (0.06 + ((i * 29) % 10) * 0.008);
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.4, r * 0.8, (i * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.5);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.65, '#bbbbbb');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function addFocalPoolSpot(scene, origin, target, {
  color = 0xffe4bd,
  targetE = 3.2,
  angleDeg = 26,
  penumbra = 0.65,
  goboMode = null,
  castShadow = true,
} = {}) {
  const dist = origin.distanceTo(target);
  const spot = new THREE.SpotLight(
    color,
    physicalLightIntensity(targetE, dist, 2),
    dist * 2.2,
    rad(angleDeg),
    penumbra,
    2
  );
  spot.position.copy(origin);
  spot.target.position.copy(target);
  spot.castShadow = castShadow;
  if (goboMode) spot.map = createProceduralGobo(goboMode);
  scene.add(spot, spot.target);
  return spot;
}
```

### 6.3 Foreground Framing Darks & Edge Vignetting
- **Foreground Framing Elements:** Position dark foreground silhouettes (archway, doorframe, foliage, pillar, or foreground listener's shoulder) at depth `d_fg ∈ [0.35, 0.55] * d_subj` with luminance in **Zone `1.5–2.5` (`L_linear ∈ [0.015, 0.055]`)**—dark enough to funnel the eye inward, never crushed to `0.000` flat black.
- **In-3D Lighting Vignette:** Size the primary key `SpotLight` cone so its penumbra begins falling off at `65%–75%` of frame radius, dropping corner irradiance by `30%–55%`.
- **Subtle Post/Overlay Vignette (if added):** Corner darkening factor `0.18–0.32` (never `> 0.45`), smooth radial ramp from normalized screen radius `r = 0.50` to `r = 1.05`, and reduce strength by `50%` on fast camera pans so the darkened ring does not feel pasted onto the glass.

### 6.4 GPU-Cheap Fake Volumetric Light Shafts (Zero Raymarching Cost)
Use a single additive `ConeGeometry` aligned with the spotlight beam and faded by Fresnel + axial length (costs `< 0.1 ms` on CPU/WebGL):

```js
export function createFakeVolumetricCone(spotLight, {
  length = 8.0,
  opacity = 0.14,
  color = null,
} = {}) {
  const radius = Math.tan(spotLight.angle) * length;
  const geo = new THREE.ConeGeometry(radius, length, 32, 1, true);
  // Shift cone so apex is at origin (0,0,0) and extends along +Z for lookAt alignment
  geo.translate(0, -length / 2, 0);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color ?? spotLight.color) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edgeFade = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.8);
        float axialFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.92, vUv.y) * pow(vUv.y, 1.35);
        float alpha = edgeFade * axialFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const cone = new THREE.Mesh(geo, mat);
  cone.position.copy(spotLight.position);
  cone.lookAt(spotLight.target.position);
  cone.renderOrder = 10;
  return cone;
}
```

---

## 7. Shadow Engineering (Zero Acne, Zero Peter-Panning, Crisp Grounding)

### 7.1 Renderer & Shadow Map Configuration
```js
export function configureRendererShadowsAndColor(renderer, exposure = 1.05) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
}
```

- **Active Shadow-Caster Cap:** `1` shadow-casting light (Key) by default; hard maximum `2` (Key + 1 hero practical `SpotLight`). Fill, Hemisphere, Rim, Kick, and Bounce MUST have `castShadow = false`.
- **Shadow Map Resolution:** `2048 × 2048` for Key light (`1024 × 1024` for mobile/low-spec or secondary practical spot). Never use `512` on medium/close shots.
- **Texel Density Target:** Keep `2 * stageRadius / mapSize <= 0.012 m/texel` (i.e., `>= 80–150 texels/m` across the active stage). For a `2048` map, keep orthographic shadow frustum half-extent `R_stage <= 12.0` units!

### 7.2 Tight Shadow Frustum & Bias Calibration
```js
export function tuneKeyShadow(keyLight, stageCenter, stageRadius = 6.0, {
  mapSize = 2048,
  characterMode = '3d', // '3d' | '2.5d'
} = {}) {
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(mapSize, mapSize);

  const dist = keyLight.position.distanceTo(stageCenter);
  if (keyLight.isDirectionalLight) {
    const cam = keyLight.shadow.camera;
    cam.left = -stageRadius;
    cam.right = stageRadius;
    cam.top = stageRadius;
    cam.bottom = -stageRadius;
    cam.near = Math.max(0.5, dist - stageRadius * 2.5);
    cam.far = dist + stageRadius * 2.5;
    cam.updateProjectionMatrix();
  } else if (keyLight.isSpotLight) {
    const cam = keyLight.shadow.camera;
    cam.near = Math.max(0.5, dist - stageRadius * 1.5);
    cam.far = Math.max(keyLight.distance || dist * 2.2, dist + stageRadius * 2.0);
    keyLight.shadow.focus = 1.0;
    cam.updateProjectionMatrix();
  }

  if (characterMode === '2.5d') {
    keyLight.shadow.bias = -0.0002;       // range: -0.0004 to -0.0001
    keyLight.shadow.normalBias = 0.008;   // range: 0.005 to 0.015 (tight for flat planes!)
  } else {
    keyLight.shadow.bias = -0.0003;       // range: -0.0005 to -0.0001
    keyLight.shadow.normalBias = 0.03;    // range: 0.02 to 0.05 (curved 3D surfaces)
  }
}
```

### 7.3 Shadow Artifact Diagnostic & Contact Grounding
| Symptom | Root Cause | Concrete Fix |
|---|---|---|
| **Moiré stripes / surface speckles (Shadow Acne)** | `bias` too close to `0` or `normalBias` too small on sloped faces | Set `shadow.bias = -0.0003` (down to `-0.0005`) and increase `shadow.normalBias` (`+0.01` steps up to `0.05` for 3D; `0.015` max for 2.5D). |
| **Detached floating shadow (Peter-Panning)** | `normalBias` too large or `bias` too negative (`< -0.001`) | Reduce `normalBias` (`0.02` for 3D, `0.006` for 2.5D), tighten `shadow.camera.near/far`, and add contact-shadow decal below. |
| **Blocky jagged shadow stairs** | Orthographic frustum too huge (e.g., `±50` units) | Shrink `left/right/top/bottom` to `±stageRadius` (`4–10` units) and use `2048` + `PCFSoftShadowMap`. |
| **2.5D character casts rectangular box shadow or zero shadow** | Missing `alphaTest` or single-sided shadow pass | Set `material.alphaTest = 0.5` and `material.shadowSide = THREE.DoubleSide`. |

**Contact Grounding Decal (Guarantees Floor Anchoring at `y = 0`):**
Place a soft radial gradient dark plane (`opacity = 0.35–0.50`, `radius = 0.32 * H ≈ 0.56 m`) at `y = 0.005` under each character's feet (`depthWrite: false`, `receiveShadow: false`) to simulate ambient occlusion contact shadows where shoes meet ground.

---

## 8. Atmospheric Depth, Aerial Perspective & Color Management (`9:16` vs `16:9`)

### 8.1 FG / MG / BG Depth Plane Value & Black-Point Lift Rules
Darkest blacks MUST sit closest to the camera and progressively lift with depth; dark objects in the far background with `L < 0.04` visually punch forward and break depth perception.

| Depth Plane | Distance Relative to Subject `d_s` | Black-Point Linear Floor (`L_min`) | Dynamic Range (Zones) | Saturation Multiplier | Atmospheric Fog Blend `f(d)` |
|---|---|---|---|---|---|
| **Foreground (FG)** | `0.35 – 0.60 × d_s` | `0.012 – 0.025` (Zone `1.3–1.8`) | `7 – 8` Zones | `1.00×` | `0.00` (`0%`) |
| **Midground / Subject (MG)** | `0.85 – 1.25 × d_s` | `0.025 – 0.055` (Zone `1.8–2.6`) | `6 – 7` Zones | `0.90 – 1.00×` | `0.00 – 0.06` (`<= 6%`!) |
| **Background (BG)** | `2.0 – 5.0 × d_s` | `0.080 – 0.180` (Zone `3.2–4.6`) | `2.5 – 4` Zones | `0.35 – 0.60×` | `0.35 – 0.65` (`35%–65%`) |

### 8.2 Exact `THREE.Fog` & `THREE.FogExp2` Calibration Formulas
- **Linear `THREE.Fog(color, near, far)`** (`f(d) = clamp((d - near) / (far - near), 0, 1)`):
  - Set `near` past the farthest active midground character (`d_mg_far`) so NO character is washed out:
    $$\text{near} = d_{\text{mg\_far}} + 0.18 \cdot (d_{\text{bg}} - d_{\text{mg\_far}})$$
  - Solve `far` for target background haze `f_bg ∈ [0.35, 0.60]` (default `0.48`) at distance `d_bg`:
    $$\text{far} = \text{near} + \frac{d_{\text{bg}} - \text{near}}{f_{\text{bg}}}$$
- **Squared-Exponential `THREE.FogExp2(color, density)`** (Three.js GLSL: `f(d) = 1 - exp(-(density * d)²)`):
  - Exact closed-form density for target haze `f_bg` at `d_bg`:
    $$\text{density} = \frac{\sqrt{-\ln(1 - f_{\text{bg}})}}{d_{\text{bg}}}$$
  - Quick constants: `f_bg = 0.35 → 0.656 / d_bg`, `f_bg = 0.45 → 0.773 / d_bg`, `f_bg = 0.50 → 0.833 / d_bg`, `f_bg = 0.60 → 0.957 / d_bg`.
  - **Hero Safety Check:** Confirm `1 - Math.exp(-Math.pow(density * d_mg_far, 2)) <= 0.08`. If `> 0.08` (common on shallow interiors), switch to linear `THREE.Fog` so hero haze stays exactly `0%`.

### 8.3 Dual Aspect Ratio Calibration: `9:16` Vertical vs `16:9` Landscape
| Staging Parameter | **9:16 Vertical Shorts (`aspect = 0.5625`)** | **16:9 Landscape (`aspect = 1.7778`)** |
|---|---|---|
| **Typical Blocking Geometry** | Narrow horizontal frustum forces **deep Z-staggering** between speakers (`d_mg_near = d_s`, `d_mg_far = d_s + 1.8H–3.0H`). | Wide lateral spread keeps speakers near one focal Z plane (`d_mg_far ≈ d_s + 0.6H`). |
| **Typical Depth Ratios (`d_s` = hero dist)** | `d_fg ≈ 0.50 d_s`, `d_mg ∈ [1.0, 1.5] d_s`, `d_bg ∈ [2.6, 5.0] d_s` | `d_fg ≈ 0.45 d_s`, `d_mg ∈ [0.9, 1.15] d_s`, `d_bg ∈ [1.8, 3.5] d_s` |
| **Preferred Fog Type** | **`THREE.Fog` (Linear)** when `d_mg_far > 1.35 * d_s` (protects rear Z-staggered character from graying out!); `FogExp2` safe when `d_bg >= 3.5 * d_mg_far`. | **`THREE.FogExp2`** for outdoor vistas (`d_bg >= 2.8 * d_s`); **`THREE.Fog`** for shallow interiors (`d_bg < 2.8 * d_s`). |
| **Example (`d_s = 6 m`, `H = 1.75 m`)** | `d_mg_far = 9.5 m`, `d_bg = 24 m`, `f_bg = 0.45`: `Fog(c, near = 12.1, far = 38.5)` | `d_mg_far = 7.0 m`, `d_bg = 18 m`, `f_bg = 0.48`: `Fog(c, near = 9.0, far = 27.8)` or `FogExp2(c, 0.045)` |
| **Rim & Key Elevation Adjustment** | Keep `φ_key <= 42°` so long vertical cast shadows don't clutter bottom `22%` caption safe zone; boost Rim `+15%` to separate Z-staggered characters along vertical axis. | Classic `φ_key = 35°–48°`; wide horizontal pools & leading shadow lines across screen left-to-right. |

```js
export function calibrateSceneFog(scene, {
  fogColor = 0xa8c2de,
  dSubject = 6.0,
  dMidgroundFar = null, // pass rear active actor distance in 9:16 Z-staggered shots!
  dBackground = 22.0,
  targetFogAtBG = 0.48,
  aspect = 16 / 9,
} = {}) {
  const isVertical = aspect <= 0.75;
  const dMgFar = dMidgroundFar ?? (isVertical ? dSubject * 1.45 : dSubject * 1.15);

  // Check if FogExp2 would wash out the farthest midground character (> 7% haze)
  const density = Math.sqrt(-Math.log(1 - THREE.MathUtils.clamp(targetFogAtBG, 0.15, 0.85))) / dBackground;
  const heroHazeExp2 = 1 - Math.exp(-Math.pow(density * dMgFar, 2));

  if (heroHazeExp2 <= 0.07 && dBackground >= dMgFar * 2.5) {
    scene.fog = new THREE.FogExp2(fogColor, density);
  } else {
    const near = dMgFar + 0.18 * Math.max(1.0, dBackground - dMgFar);
    const far = near + Math.max(2.0, (dBackground - near) / targetFogAtBG);
    scene.fog = new THREE.Fog(fogColor, near, far);
  }
  scene.background = new THREE.Color(fogColor);
  return scene.fog;
}
```

### 8.4 Complete Scene Palette & Color Management Presets (ACES Filmic + SRGB)
Always configure:
- `THREE.ColorManagement.enabled = true`
- `renderer.outputColorSpace = THREE.SRGBColorSpace`
- `renderer.toneMapping = THREE.ACESFilmicToneMapping`
- Albedo / diffuse / emissive / gobo textures: `tex.colorSpace = THREE.SRGBColorSpace`
- Normal / roughness / metalness / AO textures: `tex.colorSpace = THREE.NoColorSpace`

| Scenario Preset | Key Hex (`K`) | Fill Hex (`K`) | Hemi Sky / Ground | Rim Hex | Fog / BG Horizon | `exposure` |
|---|---|---|---|---|---|---|
| **Crisp Daylight Exterior** | `#FFEBD2` (`4800 K`) | `#8FB8F5` (`8500 K`) | `#9BC3FA` / `#6B5B45` | `#FFF6E5` | `#B7D0EA` | `1.05` |
| **Golden Hour / Magic Hour** | `#FFC478` (`3100 K`) | `#6B86C4` (`9000 K`) | `#8DA4D9` / `#5A3E2B` | `#FFD99E` | `#CFA282` | `1.02` |
| **Overcast / Soft Melancholy** | `#DAE8FA` (`6800 K`) | `#8FA4BF` (`8000 K`) | `#B9CBE0` / `#4E565E` | `#EEF5FF` | `#9FB1C4` | `1.00` |
| **Warm Interior + Cool Window** | `#FFBE78` (`2700 K`) | `#7CA8E6` (`7800 K`) | `#6382B0` / `#4D3828` | `#9EC5FF` | `#232C3D` | `1.00` |
| **Moonlit Night / Film Noir** | `#AFCBFF` (`9500 K`) | `#2D4573` (`10000 K`) | `#1E2F4F` / `#101218` | `#DCEBFF` | `#121B2E` | `0.92` |
| **Stylized Warm-vs-Teal Drama** | `#FFB067` (`2600 K`) | `#3C8494` (`8500 K`) | `#2D6575` / `#382820` | `#FFE0B2` | `#1C3742` | `0.98` |

---

## 9. Pre-Render Quantitative Lighting Verification Checklist

Run every check before finalizing a Three.js scene:
- [ ] **Coordinate Alignment:** Key, Fill, Rim, Kick, and Bounce positions computed via `dirSpherical(basis, θ, φ)` using `toCamXZ`, `camRightXZ`, and `WORLD_UP = (0, 1, 0)`; Rim placed on `-keySide` within `θ ∈ [±135°, ±165°]`, `φ ∈ [25°, 50°]`.
- [ ] **Anti-Flat Check (Failure Mode #2):** `AmbientLight <= 0.12` (prefer `0`), `HemisphereLight <= 0.70` (and within mood ceiling), `|θ_key| >= 22°`, `(I_fill + I_hemi) / I_key` within mood budget, and zero raw `#FFFFFF` lights across the entire rig.
- [ ] **Figure-Ground Separation (Failure Mode #3):** `auditFigureGroundSeparation(L_subj, L_bg)` passes `ΔL >= 0.12` (`>= 0.20` target), `CR >= 2.2:1` (`>= 3.0:1` target), `ΔZone >= 2.0`, `|K_key - K_bg| >= 1800 K`, and `S_bg <= 0.40`.
- [ ] **Physical Units Check:** Every `SpotLight` and `PointLight` uses `decay = 2`, finite `distance`, and `physicalLightIntensity(targetE, d, 2)`.
- [ ] **Shadow Integrity:** `renderer.shadowMap.type = THREE.PCFSoftShadowMap`, `<= 2` shadow casters, `mapSize >= 1024` (`2048` for Key), orthographic frustum tightly fitted (`<= 0.012 m/texel`), `bias ∈ [-0.0005, -0.0001]`, `normalBias ∈ [0.02, 0.05]` (3D) or `[0.005, 0.015]` (2.5D), and contact-shadow decal at `y = 0.005`.
- [ ] **2.5D Safeguards (if 2.5D characters present):** `shadowSide = THREE.DoubleSide`, `alphaTest = 0.5`, cylindrical normal map or 2D edge-rim + BG luminance drop applied (never relying on a rear directional light alone on a flat billboard normal).
- [ ] **Atmospheric Depth & Color:** `ACESFilmicToneMapping` + `SRGBColorSpace` enabled; Fog calibrated via `calibrateSceneFog` so hero haze `<= 7%` (respecting 9:16 Z-staggered `dMidgroundFar`) and BG haze `∈ [35%, 65%]` with lifted BG black point (`L_min >= 0.08`).
- [ ] **Visual Clarity:** No hard cast-shadow tangent bisecting character head/eyes; focal head/eyes `10%–25%` brighter than torso without clipping (`L <= 0.75` on sclera/skin highlights).
