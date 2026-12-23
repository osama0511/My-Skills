# Golden Minifigure Scale Standard & 9:16 Vertical Production Framing

One of the fastest ways a 3D miniature loses credibility is mismatched scale (puppets taller than doorways, chairs at ankle height, trees shorter than heads, or tiny dollhouse neighbor cottages on the horizon). Enforce these exact mathematical proportions across every scene!

---

## 1. The Golden Minifigure Scale Table (`1 stud = 1.0u`, `1 plate = 0.4u`, `1 brick = 1.2u`)

Anchor EVERY architectural and prop dimension to the **2.5D Felt Chibi Puppet** (`feltPuppet25D.js` at `scale = 0.50`):

| Scene Element | Exact Plate Span | World Height (`units`) | Logical Relation to Puppet (`~3.8–4.2u`) |
| :--- | :--- | :--- | :--- |
| **2.5D Felt Chibi Puppet** (`scale = 0.50`) | `9.5–10.5p` | **`3.8–4.2u`** (incl. hat) | **Reference anchor (`1.0×`)**; chibi head `~40%` of height for crisp mobile readability |
| **Arched Doorway Opening** | `0..11p` | **`4.4u`** | `~1.12×` puppet height — characters pass cleanly under arch! |
| **Overhead Striped Awning** | `12..14p` | **`4.8–5.6u`** | Generous overhead clearance above doorway |
| **Ground Floor Ceiling** | `0..15p` | **`6.0u`** (`5` courses) | `~1.5×` puppet height — grand cozy modular-set scale |
| **2nd Floor Story** | `15..27p` | **`4.8u`** (`4` courses) | Balanced 2-story silhouette (`total wall = 10.8u`) |
| **Pitched Roof & Ridge** | `27..37p` | **`10.8–14.8u`** | Steep charming storybook roofline |
| **Corner Clock-Turret & Spire** | `0..59p` | **`23.6u`** (clock @ `16.5u`) | Towering vertical focal landmark ideal for `9:16` Shorts! |
| **Cafe Chair Seat / Backrest** | `0..2p` / `0..6p` | **`0.8u` / `2.4u`** | Exact knee height (`0.8u`) & shoulder support (`2.4u`) |
| **Bistro Table Top** | `0..4p` | **`1.6u`** | Exact puppet waist/elbow dining height |
| **Market Flower Cart Bed / Canopy** | `1..4p` / `9..11p` | **`1.6u` / `3.6–4.4u`** | Waist-high push handle (`1.4u`), canopy clears puppet heads |
| **Bridge Deck / Parapet Rail** | `3p` / `5..6p` | **`1.2u` / `2.4u`** | Safe waist-high parapet (`+1.2u` above deck) |
| **Courtyard Streetlamp** | `0..14p` | **`5.6u`** (globe `4.0–4.8u`) | Towers warmly overhead above puppets |
| **Core Botanical Trees** | `12–15p` trunks | **`7.0–9.5u`** crown top | Towers majestically above puppets & frames 2nd-floor windows |
| **Open Horizon Neighbor Houses** | `14×10` studs, `0..29p` | **`11.6u`** (2 stories + chimney) | Matches hero building's true real-world scale — NEVER `6×5` mini-sheds! |
| **Open Horizon Trees** | `12–15p` trunks | **`8.0–10.5u`** crown top | Matches core tree scale seamlessly across the landscape |

---

## 2. 9:16 Vertical YouTube Shorts Framing (`1080×1920 @ 30fps`)

### Viewport & Aspect Math
- **Output Canvas:** Strictly `9:16` vertical (`aspect = 0.5625`, `1080×1920` production render, `FOV 40°–45°` default hero lens -> `30°–35°` on punch zooms).
- **Why vertical composition loves a `36×36` jewel-box core + tall landmark:**
  - At `aspect = 0.5625` and `FOV = 45°`, horizontal FOV is narrow (`~26.5°`).
  - Placing a tall asymmetric landmark (like a 2-story Clock-Bakery + attached corner Clock-Turret spire + drifting clouds) directly behind the puppet courtyard fills the vertical `9:16` frame from bottom to top while keeping the puppets' expressive faces in the safe center-lower third (`y = 35–55%` of frame height, safely clear of YouTube Shorts title/button overlays!).
- **Zero UI / Zero Demo Chrome:** Production renders mount the WebGL canvas full-bleed (`width: 100%; height: 100%`) with NO sidebars, NO badges, NO sliders, and NO debug props.

### Camera Eyeline & Choreography Targets
With puppets at `scale = 0.50` standing on `y = 0.0`, their face eyeline sits at **`y ≈ 2.5–2.6` units**:
- **Hero 3/4 Establishing Shot (`9:16`):** `pos: [-13.5, 22.0, 56.0]`, `target: [-1.2, 6.2, -3.5]`, `fov: 45`.
- **Snap Punch In (Reaction Close-Up):** `toPos: [-2.8, 4.6, 14.5]`, `toTarget: [-1.6, 2.5, 2.5]`, `toFov: 30`, `-2.6°` transient Dutch roll.
- **Whip Orbit Snap:** `orbitCenter: [-1.0, 3.8, 0.5]`, `radius: 34.0`, `72°` yaw sweep in `1.25s`, `-4.8°` bank roll (puppets' `78%` Z-locked partial tracking preserves full face readability + beveled 2.5D felt edge parallax!).
- **Cut-the-Curve Arrival:** Sweeps swiftly past foreground water/bridge into puppet eyeline (`y = 2.5`) with steep deceleration brake.
- **Crane Drop Punch:** Drops briskly from miniature tabletop overview (`y = 32`) down to `y = 6.8` eyeline.
- **Recoil Pull Reveal:** Pulls swiftly from tight puppet close-up (`FOV 30°`) back to the wide diorama (`FOV 45°`).

---

## 3. Deterministic Video Rendering Contract (`update(t, dt)`)

Every scene built with this skill exposes a **deterministic frame-stepping function** `renderFrame(frameIndex, fps = 30)` where `t = frameIndex / fps` and `dt = 1 / fps`:
- Drive **all** animations purely from `(t, dt)` (camera choreography beats, puppet expressions & squash-and-stretch pops, pond ripple UV offset, bobbing rowboat & foam studs, rising chimney smoke, drifting brick clouds, lantern flicker).
- Never rely on wall-clock `Date.now()` or unseeded `Math.random()` inside animation loops — this guarantees 100% frame-accurate, jitter-free exports whether rendered via headless Chromium + FFmpeg or wrapped inside Remotion!
