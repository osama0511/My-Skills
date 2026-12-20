---
name: camera-choreography
description: High-Energy Cinematic 3D Camera & 2.5D Character Choreography skill for Blender 5.2+ (BLENDER_EEVEE + AgX). Empirically extracted via /rea-video (reverse-video measure.py, compare.py & 30fps strips.py) across 7 viral reference clips (403.2s). Enforces snappy 0.6-1.8s beats, Expo/Back/Cut-the-Curve speed-ramps, Snap-In Punch Zooms, Whip-Orbits with Dynamic Roll (±2-6 deg), restrained Motion Blur (0.28 shutter), 2-4f Back-Out overshoot landings, and Z-Locked-Track 2.5D character orbit protection.
---

# High-Energy Camera & 2.5D Character Choreography Skill (Blender 5.2+)

**Slow, sleepy cameras are BANNED.** Every 3D Tactile Diorama shot is driven by snappy, speed-ramped kinetic beats derived directly from frame-accurate `reverse-video` (`measure.py` + `compare.py` + `strips.py`) analysis across all 7 viral reference clips (`403.2s` @ `30fps`).

---

## 1. Empirical `reverse-video` Findings (`7 Clips / 403.2s / 30fps`)

### A. High-Energy Camera DNA (Measured)
- **Cut / Beat Tempo:** Median **`14.6 cuts/min`** (peaking at **`21.8/min`** in `job_japan` and **`17.6/min`** in `storm_oil`), **`21.7%` of shots under `1.0s`**, **`78.9%` of cuts synced to spoken word starts (`±0.12s`)**, up to **`5` cuts in the first `5s`**.
- **Inside-Shot Snap Zooms:** **`51` snap zooms** measured in `japan_window` (`66.6%` of runtime), **`23`** in `job_japan` (`15.7%/s` median push rate), **`11`** in `storm_oil`.
- **Exact Beat Timings (`strips.py` 30fps):**
  - **Beat Duration:** **`0.6s – 1.8s`** (`18–54 frames`) per kinetic impulse — NEVER leave the camera cruising passively for > 2s!
  - **Snap-In Punch Zoom (`7–9f` / `0.23–0.30s`):** `2f` ease-in -> `4f` peak focal punch (`1.25×–2.5×` tighter) -> `3f` Expo/Back overshoot brake (`+2%–5%` Back-Out recoil) settling into residual `1–3%` creep.
  - **Rapid Whip-Orbit (`12–15f` / `0.40–0.50s`):** Front-loaded `3–4f` surge -> `7–8f` peak sweep (`35°–85°` yaw at `200–300°/s`) -> `4–7f` silky Expo-Out settle.
  - **Dynamic Roll (Dutch Bank):**
    - Reaction punch-ins: transient **`±2°–3°`** kick during the `4f` punch, returning cleanly to `0°`.
    - Fast 35°–85° Whip-Orbits: **`-3.5° to -5.5°`** bank into the sweep, leveling smoothly to `0°` on landing (S-curve counter-bank on 180° pivots).
  - **Restrained Motion Blur & Rack-Focus:** Enable EEVEE `use_motion_blur = True` with crisp **`motion_blur_shutter = 0.25–0.32`** so fast FG/BG elements streak cleanly ONLY during the `2–4` peak whip frames while the hero puppet stays sharp.
  - **Overshoot & Zero-Dead-Stop:** `6/7` measured strips exhibit a **`2–4f` overshoot/rebound bounce** on landing, followed by a subtle **`1–3%` living drift** (cameras NEVER hit a dead static brick wall).

### B. Style-Agnostic 2.5D Character Motion Blueprint (ZERO Visual Copying!)
*Borrow ONLY proportions, timing, and kinetic mechanics — replace 100% of visual appearance with our handcrafted Felt & Cardstock identity:*
- **Proportions (`Head = 1.0H`):** Standing height **`2.6H – 2.9H`** (Head = `33–38%` of full height for instant 9:16 mobile expression readability), Head W:H **`~1.15:1`**, Torso `~1.0H`, Compact Legs `~0.65–0.75H`.
- **Squash & Stretch (`7f` reaction pop at 30fps):**
  1. `2f` Anticipation Squash (`Scale Z = 0.92`, `Scale X = 1.06`)
  2. `2f` Stretch Pop Overshoot (`Scale Z = 1.13`, `Scale X = 0.91`)
  3. `1f` Land Squash (`Scale Z = 0.94`, `Scale X = 1.05`)
  4. `2f` Elastic Settle (`1.03 -> 1.00`)
- **Stepped Expression Swaps:** **`1-frame` instant `CONSTANT` swaps** (`Neutral`, `Excited`, `Shocked`, `Talk_Open`, `Talk_Mid`, `Talk_Closed`) held cleanly for `6–15f` (`0.20–0.50s`); blinks take `3–4f`.
- **Camera-Orbit Angle Protection (CRITICAL for 2.5D Layers!):**
  - Never allow a 2.5D layered character to turn edge-on (`>30°`) during rapid whip-orbits!
  - Bind the character root pivot with a **`LOCKED_TRACK` constraint** (`Track Axis: TRACK_NEGATIVE_Y`, `Lock Axis: LOCK_Z`) aimed at the active camera with **`influence = 0.78–0.85`** (clamped partial billboarding). This guarantees `0%` vanishing paper-edge collapse while STILL showing a gorgeous **`10°–18°` 3/4 parallax glimpse** of our beveled `4–6mm` cardstock/felt depth layers and real inter-layer shadows!
  - Reserve `3f` Paper-Flips (`Scale X: 1 -> 0.05 -> -1`) strictly for intentional character 180° reversals, never passive camera orbits.

---

## 2. High-Energy Camera Presets (`presets/camera_presets.json`)

| Preset | Duration | Curve | Dynamic Roll | Core Kinetic Signature |
| :--- | :--- | :--- | :--- | :--- |
| **`snap_punch_in`** | `0.7–1.4s` | `expo_back_overshoot` | `-2.5° -> 0°` | Front-loaded `6–9f` dolly + focal punch (`54mm -> 72mm`), `3f` Back-Out overshoot recoil, residual micro-creep |
| **`whip_orbit_snap`** | `1.1–1.8s` | `whip_speed_ramp` | `-4.5° -> 0°` | High-speed `40°–65°` arc around subject (`12–15f` core sweep) with bank roll + motion blur + cushioned Expo-Out lock |
| **`cut_the_curve_arrive`** | `0.8–1.6s` | `cut_the_curve` | `+3.0° -> 0°` | Launches at high lateral/dolly velocity clearing FG prop -> rapid brake onto hero eyeline (`y = 0.44`) |
| **`crane_drop_punch`** | `1.0–1.7s` | `expo_back_overshoot` | `-2.0° -> 0°` | Brisk high-to-eye-level vertical crane drop + push-in revealing diorama ground & cobblestone depth |
| **`recoil_pull_reveal`** | `1.0–1.8s` | `whip_speed_ramp` | `+2.5° -> 0°` | Energetic speed-ramped pull-back + slight rise exposing surrounding architecture/props after close-up |
| **`micro_creep_beat`** | `0.6–1.3s` | `smooth_ease_in_out` | `0°` | Active `5%–10%` living push-in + subtle `NOISE` micro-drift holding a punchline without ever freezing |

---

## 3. Blender 5.2+ Rig Architecture (`blender_camera_rig.py`)

- **3-Node Hierarchy:** `Camera_Root` (3D orbit/dolly/crane + `NOISE` micro-drift) -> `Camera_Aim` (Empty with `TRACK_TO` aimed at `Camera_Target`) -> `Camera` (carries local Z-axis **Dynamic Roll** + `lens` Punch-In Zoom + DoF `focus_object = Camera_Target`)!
  *Why this 3-node split matters:* Placing `TRACK_TO` on `Camera_Aim` and parenting `Camera` underneath lets us animate clean local `rotation_euler.z` **Dynamic Roll (Dutch tilt)** on `Camera` without fighting the `TRACK_TO` constraint!
- **Blender 5.x Slotted Actions Bezier Engine:** Custom `FREE` handles implementing true **Expo-Out**, **Back-Out Overshoot**, **Whip Speed-Ramp**, and **Cut-the-Curve** — zero rigid Linear motion.
- **Restrained Motion Blur:** Automatically sets `sc.render.use_motion_blur = True` and `sc.render.motion_blur_shutter = 0.28` (`motion_blur_position = 'CENTER'`).
