# Roblox Aura Studio — Curated Pure-3D VFX Library (`V8.6`)

Every agent invoking `roblox-aura-studio` has a **curated, user-approved, high-speed pure-3D GLSL3 VFX library** built natively for Aura's Monte-Carlo WebGL2 + ACES + 4-level HDR Bloom engine (ZERO 2D pixel stickers, ZERO slow sluggish animations, ZERO flat arcade HUD decals, 100% free 360° camera orbit, and 100% deterministic for Hit-Stop `ts` & `render_ws.mjs` chunks!).

> **Modules:** `aura/vfx_core.js` · `aura/vfx_combat.js` · `aura/vfx_world_magic.js` · `aura/vfx_templates.js` · `aura/vfx_director.js` · `aura/vfx_plaza.js` · `aura/gl.js` (`uSil: 2→3`)

## 0. Mandatory World Scale, Aura Cohesion & Kinetic Speed Laws (`ERR-27` – `ERR-29`)
1. **Spacious World + True Character Scale (`aura/vfx_plaza.js`, `ERR-27`):** NEVER place `1.0x` giant characters inside cramped alleys! Use `buildGrandBattlePlaza()` (`102u` open courtyard, `55–78u` towering halls) + `setupPlazaStage(X, mood, plaza, ...)` (`HERO_SCALE = 0.42`, `BOSS_SCALE = 0.54`, `HERO_STRIDE = 1.65`) and size Hero VFX to `scale: 0.65–0.90` / Boss VFX to `0.75–1.05`.
2. **Diegetic Aura Cohesion (`ERR-28`):** Every VFX obeys Aura's optical depth fog (`fxFog`), razor-core + delicate-corona HDR balance, and weapon-anchored casting (`createHeroBlade()` in `N.arm[1].hand` for slashes).
3. **Kinetic Action Speed Law (`ERR-29`):** Slashes MUST snap across 185° in **`<= 0.09s`** (`easeOutExpo`, `0.44s` total), lightning MUST whip across the gap in **`<= 0.05s`** (~1.5 frames @ 30fps!), and impacts MUST pair with `42–48ms` Hit-Stop (`applyHitStop()`).

---

## 1. Curated Approved VFX Catalog (4 Signature Templates + Native Aura Suite)

| # | Template ID | Family | Mode | Duration | Impact `hitAt` | Signature Look & Usage |
|---|---|---|---|---:|---:|---|
| 1 | `crescent_slash` | `combat` | `oneshot` | `0.44s` | `0.08s` | Fast `0.09s` `easeOutExpo` sapphire-cyan blade arc + white-hot razor + spark spray. **Always pair with `createHeroBlade()` and horizontal / diagonal X-Combo angles** (avoid vertical overhead slashes after lightning). |
| 2 | `chain_lightning` | `magic` | `chain` | `1.35s` | `0.05s` | Instantaneous `0.05s` point-to-point fractal lightning whip (`reach(t, triggerT, fromPt, toPt)`) -> violent crackle -> sagging molten wires. |
| 3 | `meteor_crater` | `impact` | `oneshot` | `2.45s` | `0.36s` | Cataclysmic valley impact crater (radial magma fissures + erupting basalt spikes + shockwave rings + flying rubble). **Pair with `X.comet()`, `X.vor()`, `createGoldenShockwave()`, and a far-away high-altitude sky camera (`dist: 145 → 92 → 128`).** |
| 4 | `disintegration_ash` | `impact` | `oneshot` | `2.10s` | `0.00s` | Dragon Ball white-screen 3D vaporization ash (`update`) + palm-clash energy dome (`updateClash`). **Pair with `gl.js` `G.uSil.value = 2.0 + powEase(disProg)`** for pitch-black + electric-blue 3D mesh erosion! |

*(Combine freely with all **Native Aura Benchmark VFX**: `cinema_vfx.js` 5-layer `createLightningHarness()`, `createBlueLightning()`, `createGoldenShockwave()`, `forbidden_vfx.js` `createHyperCounterBeam()`, `createDarkTendrils()`, `createDragonMouthFlames()`, `createSummoningBonds()`, plus `X.comet`, `X.vor`, `X.land`, `flare()`, `rg()`, `E.sp`, and `gl.js` 3-frame `uSil = 1.0` impact ink!)*

---

## 2. Universal Options (Supported By Every Template)

```js
{
  scale: 1.0,        // Hero VFX: 0.65–0.90 | Boss VFX: 0.75–1.05 | Meteor crater: 2.8
  speed: 1.0,        // Playback speed multiplier
  intensity: 1.0,    // HDR bloom/glow multiplier (0.55–0.75 in close-ups to prevent face blowout)
  tint: "#00e5ff",   // Optional recolor (hex string or [r,g,b]) — white-hot HDR cores stay white-hot
  tintAmount: 0.9,   // 0 = original palette, 1 = full recolor
  floorY: 0.14,      // Ground/plaza surface Y (`PLAZA_FLOOR_Y = 0.14`) — auto-lifts decals (ERR-21)
  detail: 1.0,       // 0.25..1.0 debris/spark density dial
  yaw: 0, pitch: 0, roll: 0,
  cam: cameraObj,    // Aura camera `{ p, t }` for crisp billboard flashes
}
```

---

## 3. Proven Signature Scene Recipes (Copy-Paste Ready!)

### A. High-Speed Sword X-Combo + Chain Lightning (`crescent_slash` + `chain_lightning`)
```js
import { createVfxDirector } from "./vfx_director.js";
import { createHeroBlade } from "./vfx_templates.js";
import { buildGrandBattlePlaza, setupPlazaStage, PLAZA_FLOOR_Y } from "./vfx_plaza.js";

const blade = createHeroBlade();
N.arm[1].hand.add(blade);
const vfx = createVfxDirector(X, "combat_vfx");

// Fast diagonal X-Combo slashes (0.09s snap!) + 0.05s chain lightning jump
vfx.addOneShot("crescent_slash", 0.90, [0, 4.2, 0], { scale: 0.78, pitch: 0.18, roll: 0.24, floorY: PLAZA_FLOOR_Y });
vfx.addOneShot("crescent_slash", 1.32, [0, 4.4, 0], { scale: 0.82, pitch: -0.14, roll: -0.28, tint: "#38d8ff", floorY: PLAZA_FLOOR_Y });
vfx.addChain("chain_lightning", 2.05, () => X.world(N.arm[1].hand, [0, 0, 0]), () => K.root.position.clone().add(V3(0, 5.2, 0)), { scale: 0.85, floorY: PLAZA_FLOOR_Y });
```

### B. High-Altitude Giant Meteor Fall (`X.comet` + `createGoldenShockwave` + `meteor_crater`)
1. **Far-Away Sky Camera:** Start high in the clouds (`camDist: 145 → 92`, `pitch: -0.18 → -0.34`, `fogD: 0.00055`) tracking `meteorPos = START_PT.lerp(IMPACT_PT, diveU*diveU*(0.35 + 0.65*diveU))` from `[125, 185, -195]` into `[0, 1.5, -18]`.
2. **Re-Entry Trail:** Render `X.vor(...)` + `X.comet(meteorPos, mix(11.5, 16.5, diveEase), ts*2.2, { tl, len: mix(6.5, 11.5, diveEase) })` + streaming `E.sp` ember sparks.
3. **Cataclysmic Impact (`HIT_T` + `48ms` Hit-Stop):** Trigger `shockDome.burst(shU, IMPACT_PT, 62.0)`, 3 horizontal `rg()` valley rings (`4 → 78`), `meteorCrater.update(ts, HIT_T - 0.32, IMPACT_PT, { scale: 2.8, floorY: PLAZA_FLOOR_Y, cam: c })`, `X.land()`, and pull camera wide (`dist: 86 → 128`).

### C. Dragon Ball Beam Travel, Brace-Collapse & 3D White-Screen Disintegration (`uSil: 2→3` + `disintegration_ash`)
1. **Shot 1 — Cupped-Hands Charge (`0.00–1.05s`):** Use `X.armW(N, 0/1, curOrbPt ± offset, ..., { h: "cup" })` so the glowing orb charges **outside the body between cupped palms**.
2. **Shot 2 — Full Beam Launch & Flight (`1.05–1.55s`):** Wide side-tracking camera across the plaza (`dist: 27.5 → 31.0`) showing Hero firing on the left, `hyperBeam.fire(...)` rocketing across the plaza, and Boss raising both hands on the right (ZERO continuity gap!).
3. **Shot 3 — Brace, Struggle & Guard-Break Collapse (`1.55–2.55s`):**
   - Stop the beam strictly at `palmWallPt = V3(bossX - 2.65, 4.9, 0)` (NEVER piercing Boss's body!) and call `ash.updateClash(ts, palmWallPt, { collapseK, cam: c })` + pulsing `rg()` shockwave rings + deflection sparks.
   - Animate Boss leaning **forward** (`tr: +0.26 → +0.04`) with outstretched palms while sliding backward (`bossX += 2.6 * eo(braceU)`), then **shatter his guard** (`BREAK_T`: torso snaps back `-0.50`, knees drop `-1.45`, arms flung wide).
4. **Shot 4 — White-Screen 3D Disintegration (`2.55–4.65s`, `uSil: 2.0 → 3.0`):**
   - Call **`hyperBeam.hide()`** (ZERO beam inside body!), keep camera on the **exact same Boss-side axis** with `dist <= 19` (required by `gl.js` `dCam` threshold `26→15`), set `G.uSil.value = 2.0 + powEase(disProg)`, and run `ash.update(realT, DIS_START, [bossX, 0, 0], { duration: DIS_END - DIS_START })`.
   - Stop `E.sp` early (`DIS_END - 0.72`) and call `E.sp.reset()` after `DIS_END` so the calm aftermath plaza has **ZERO** lingering white sparks!

---

## 4. Building Brand-New Custom VFX (`vfx_core.js`)
- Always wrap custom `BufferGeometry` with `withUVCol(geo)` (`aura/gl.js` reads `vC.xy`, NOT `uv` — `ERR-26`).
- Use `applyTint(mat, opts.tint, opts.tintAmount)` + `fxFog` + `safeFloorY(opts.floorY, 0.16)` (`ERR-21`).
- Keep every animation a **pure function of `dt = (t - triggerT) * speed`** — NEVER accumulate `+= delta` state!
