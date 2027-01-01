# VFX & Example Shot Encyclopedia (100% Pure 3D Volumetric VFX Rule!)

## 1. Pure-3D Cinema VFX Art-Direction Rule (ZERO Flat 2D Pixel Stickers!)

| Visual Role | Tool to Use | Examples |
|---|---|---|
| **Curated V8.6 Pure-3D VFX Library + Scene Director** (high-speed horizontal/diagonal `crescent_slash` + `createHeroBlade()`, `0.05s` `chain_lightning`, Giant Meteor Fall `meteor_crater`, Dragon Ball 3D Disintegration `disintegration_ash` + `gl.js` `uSil: 2→3`, plus `vfx_plaza.js` Grand Battle Plaza) | **`aura/vfx_templates.js`, `aura/vfx_director.js` & `aura/vfx_plaza.js`** (see **[./vfx-templates.md](./vfx-templates.md)**!) | `createVfxTemplate("crescent_slash" \| "chain_lightning" \| "meteor_crater" \| "disintegration_ash")`, `createHeroBlade()`, `createVfxDirector(X)` with white-hot preserving `tint` recoloring, auto `ERR-21` floor clearance, `getCameraImpulse(ts)`, and `exportSfxCues()`! |
| **Built-In Procedural 3D Cinema VFX** (shockwaves, lens flares, sky swirls, snow/leaves/embers, comets, planet breaking, freezing ice waves, 3-frame B&W impact ink) | **`aura/` Native Engine (`X` helpers & shaders)** | `flare()`, `rg()`, `X.vor`, `X.comet`, `X.leaf`, `X.flakes`, `X.E.sp`, `X.E.du`, `X.land()`, `ICE` front, `space.js`, `uSil` B&W ink frames |
| **Realistic Midpoint-Fractal Lightning, Skeleton-Anchored Harness & Arena VFX** | **`aura/cinema_vfx.js` & `aura/forbidden_vfx.js`** | `createLightningHarness()` (5-layer Dragon -> Y-fork -> BOTH open palms -> tight arm coils -> floor-crawling arcs, `y >= floorTop + 0.12`, ZERO apex sphere!), `createBlueLightning()`, `createGoldenShockwave()`, `createDragonMouthFlames()`, `createSummoningBonds({ showBeam: false, radiusA })`, `createDarkTendrils()`, `createHyperCounterBeam()` |
| **Volumetric 3D World Impacts & Elements** (smooth fiery explosions, frost punches, fireballs, lightning, portals, sword slashes, smoke plumes, water splashes) | **`intelfy-vfx`** (NAAG Studio — 5,000 smooth `1024×1024` 8×8 flipbooks via `naag_import.py vfx`) | Works in BOTH Engine A (`AuraFlipbook3D`) & Engine B (`RobloxFlipbookVFX`) with HDR bloom! |

*(Flat 2D pixel-art overlays and `/pixelfx` stickers are permanently retired from this studio — every effect MUST exist organically in 3D space with real depth, bloom, and physical reaction!)*

---

## 2. Aura Example Shot Index (`aura/ex_*.js` & `aura/film_guard.js`)
Search `// ---- <shot#>` inside `aura/` to study any technique (borrow mechanics, NEVER copy scenes!):

| Effect / Technique | File (`aura/`) | Shot # |
|---|---|---|
| Hook, hero in front of crowd, seamless Frame 0 loop | `ex_king.js`, `ex_ending.js` | `1`, `2`, `40` |
| Face close-up, physics object in mouth | `ex_king.js` | `3` |
| Heavy walk with dust & camera shake per step | `ex_king.js` | `8` |
| Shouting close-up + wind blowing clothes | `ex_king.js` | `9`, `10`, `12` |
| Gentle character gesturing on spoken words | `ex_king.js` | `11` |
| Slow touch: ring waves, sparks, wobbling impact | `ex_king.js` | `14` |
| Character sliding across entire field leaving track | `ex_king.js` | `15` |
| Sky mood shift + comet breaking through clouds | `ex_comet.js` | `18`, `19` |
| Slow jump against sky with open IK hand | `ex_comet.js` | `21` |
| Sky explosion + hole in sky + raining debris | `ex_comet.js` | `22` |
| Snowfall turning entire terrain white | `ex_comet.js` | `23`, `24` |
| Giant shadow + house-sized foot landing | `ex_giant.js` | `25` |
| Giant roaring with head in clouds + breath storm | `ex_giant.js` | `26`, `27` |
| Slow-motion eyes opening + ground-breaking take-off | `ex_giant.js` | `30`, `30b` |
| Above-the-clouds 95° FOV finger tap on forehead | `ex_giant.js` | `31` |
| **Exactly 3 distinct B&W ink impact frames** | `ex_giant.js` | `32` |
| Sky-opening light ring + slow landing (coat drops last) | `ex_giant.js` | `33`, `34` |
| Horned monster rising behind town + fire sky | `ex_wild.js` | `1` |
| Handshake shockwave splitting a planet in space | `ex_wild.js` | `2` |
| Footsteps flattening grass, tossing houses & mountains | `ex_wild.js` | `3` |
| Indoor museum + sleep bubble + feather on nose | `film_guard.js` | `1`, `2` |
| Slow inhale -> sneeze shattering window + camera blowback | `film_guard.js` | `3` |
| Freezing ice wave racing down city street over cars | `film_guard.js` | `4` |

---

## 3. Core Aura `X` Helpers (`aura/library.js` & `aura/setup.js`)
- **`X.base(mood, "b"|"f"|"none", ...visibleObjects)`**: Full per-shot reset (`"b"` looks toward hills, `"f"` toward castle, `"none"` empty stage for custom rooms/sets; `X.gr.visible = false` hides terrain).
- **`X.own(name, object)`**: Register custom hero, room, NAAG Creature (`dragon.root`), or 3D Flipbook (`blast.mesh`).
- **`X.camAt(worldPt, [screenX, screenY], dist, yaw, pitch, fov, aperture)`**: Places a world point at exact `(0..1)` screen coordinates (never eyeball framing!).
- **`X.mixCam(ts, [[t, cam, ease?], ...])`**: Smooth camera interpolation across keyframes.
- **`X.arm(char, side, target, fingers, palm, { h: "open"|"fist"|"relax"|"point"|"cup" })`** & **`X.rod(...)`**: 2-bone IK arms gripping props cleanly without poking through.
- **`X.jump(char, ts, { a, T, h })`** & **`X.land(ts, time, pt, size)`**: Arc jump + landing dust/shockwave.
- **`X.leaf` / `X.flakes` / `X.steam` / `X.E.sp`** (Kind `0` sparks, `1` smoke/dust, `2` soft flakes) + **`flare()`**, **`rg()`** (light rings), **`X.kick()`** (impact shake), **`X.vor`** (sky swirl).
- **Moods:** `X.GB` (gold), `X.GF` (warm back), `X.KB` (crimson gold), `X.CB` (ice blue), `X.SB` (winter), `X.PB` (purple night), `X.SUN` (pink sunset), `mood(X.GB, {...})`, `X.lerpM(a, b, k)`.
- **Slow Motion (`slow: [[realT, speed], ...]`):** Inside `pose(s, ts, q)`, `ts` is slow-mo story time (bodies, cloth, creatures, particles) while `X.rt` is real wall-clock time (camera keeps moving!). Run `node slow.mjs <t0> <t1> "<slow>" <storyHitT>` to get exact real-time hit second for `sound.json`!
