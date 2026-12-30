# Building Characters, Creatures, Worlds & VFX (Unified Engine A + Engine B Bible)

---

## PART I — ENGINE A: Aura Monte-Carlo WebGL2 Engine (`aura/`) — PRIMARY

**Scale:** `1 Aura unit ≈ 14 cm`. Human height `≈ 13`, Giant `≈ 22`, House `≈ 20–30`. (`1 Roblox stud ≈ 2.3 Aura units`!)

### 1. Custom GLSL3 Materials (`mat(number, { cA:[r,g,b], kA, kB, kC, ... })`)
| ID | Surface | Notes |
|---|---|---|
| `1` | Knitted wool | Micro-stitch columns (`uF`), soft fuzz |
| `2` | Skin + procedural SDF face | `kB`: `0` large eyes/thin mouth, `1` dot eyes/flat mouth, `2` huge round eyes, `3` big friendly eyes (`-1` is Nox's cheek plaster — NEVER copy for new heroes!) |
| `3` | Sculpted grooved hair | Two-tone directional grooves |
| `4` | Dark engraved armor | Metallic trim + optional snow dusting (`kB`) |
| `5` | Gold | Metallic softbox specular |
| `6` | Sparkling snow | Ground footprints (`uFoot`) + crystal glints |
| `9` | Plain cloth / plastic / stone | `kA` roughness, `kB` wrap softness |
| `10` | Emissive Neon glow | `cA * kA` triggers 4-level Gaussian HDR bloom |
| `12` | Translucent Ice | Refracted sky environment + crisp Fresnel |
| `21` | Custom GLSL3 surface | `code: "{ s.a=...; s.r=...; s.m=...; s.e=...; }"` |
| `23` | Toy/Roblox vertex-flagged PBR | `col` alpha flag: `1` cloth, `2` gold, `3` leather, `4` glossy SmoothPlastic/enamel, `5` skin/matte |
| `24` | Combed beard / mustache | Directional hair streaks |
| `25` | Animated open 3D mouth | Teeth + tongue + smile curve |
| `30` | Custom unlit VFX / Flipbook | Skips shadow pass (`uPass==1` discard); used by `vfx_sheets.js`! |

- **Houses & Props:** `townMat()` from `aura/town.js` (`1` wood, `2` cloth, `3` iron, `4` glowing lamp, `5` plaster/stone). Batch boxes via `merge([[geometry, matrix, [r,g,b,kind]], ...])`.
- **Faces:** `H.expr({ eye: 0..1, brow, slant, smile, mouth: 0..1, look, wide })` — animate `mouth` ONLY while that character speaks!
- **New Original Character:** Copy `aura/guard.js` -> `aura/<name>.js` and `aura/parts_guard.mjs` -> `aura/parts_<name>.mjs`, give shapes new names, bake with `node bake.mjs <prefix>`, register in `look.js`, and inspect 6 angles (`front`, `3/4`, `side`, `back`, `face`, `expression`) at `S=0.6 Q=1.0` via `read_file` BEFORE animating shots!
- **New Indoor Room:** See `aura/museum.js`. Cut a window/door opening on the sun side (else pitch dark), mark outer walls & roof `{ noCast: 1 }`, add warm practical point light `G.uPL.value.set(x,y,z,34); G.uPLc.value.set(1,.58,.26)` AFTER `X.base()`, and float dust motes instead of leaves!
- **Spreading Elemental Front (Ice/Fire Wave):** See `ICE` shader snippet in `aura/museum.js` (`addU(mat(21, ...), { uIce: 0 })`). Give flat walls beveled edges, icicles, and shadow relief so ice never reads like flat wallpaper.

### 2. Adding ANY of the 21 NAAG Studio 3D Animals & Creatures Inside `aura/` (`aura/naag_rig.js` — Aura-Sculpt Unified!)
Supported rigs: `Dragon`, `Creature` (Beast), `Wolf`, `Horse`, `Lion`, `Bear`, `Dog`, `Cat`, `Fox`, `Deer`, `Eagle`, `Songbird`, `Shark`, `Snake`, `Spider`, `Fish`, `Cow`, `Pig`, `Chicken`, `Duck`, `Rabbit`.

**Automatic Style Unification (`style: "aura"` default — NEVER mixed styles!):**
- `aura/naag_rig.js` automatically resculpts every raw Roblox `.rbxm` box part by semantic role (`head`, `snout`, `body`, `limb`, `neck`, `tail`, `paw`, `claw`, `horn`, `fang`, `crest`, `ear`, `membrane`, `eye`) into **weld-smoothed Aura superellipsoid pillows, tapered organic capsules with joint overlap, curved ivory horns/claws/fangs, scalloped arched wing membranes, and glossy dome eyeballs**.
- Applies custom **Aura GLSL3 Creature Shaders (`MAT==21`)**: combed velvety fur + live GPU 3D fur ruff strands (`MAT==7`) for Wolf/Lion/Bear/Fox/Dog/Cat/Beast; overlapping sculpted diamond scales + backlit SSS leather wings for Dragon/Snake/Shark; layered feathers for Birds; hammered chitin for Spider; expressive slit/round glowing Aura eyes + **Aura Cinematic Palette Harmonizer** matching Nox, the King, and the Giant!
```powershell
$PY = "C:\Users\LENOVO\.gemini\config\skills\rea-video\.venv\Scripts\python.exe"
& $PY -I scripts\naag_import.py anim --aura --preview dragon_fly wolf_run
```
```js
import { loadNaagCreature, loadJson } from "./naag_rig.js";
// Default `style: "aura"` automatically sculpts, shaders & harmonizes palette! (Pass `style: "raw"` only for retro blocky episodes)
const dragon = await loadNaagCreature("/assets/rigs/Dragon.json", { scale: 1.35 });
const wolf   = await loadNaagCreature("/assets/rigs/Wolf.json", { scale: 0.95, furStrands: true });
const dragonFly = await loadJson("/assets/anims/dragon_fly.json");
X.own("dragon", dragon.root);
X.own("wolf", wolf.root);
// Inside shot pose(s, ts, q): pass X.base(mood, "b", N, dragon.root, wolf.root) and animate on story time `ts`!
dragon.pose({ pos: [0, 20, 20], yaw: PI - 0.5, clip: dragonFly, time: ts });
```

### 3. Adding 5,000 Pure-3D `intelfy-vfx` Volumetric Flipbooks Inside `aura/` (`aura/vfx_sheets.js`)
*(Pure 3D volumetric cinema VFX ONLY — flat 2D pixel stickers are permanently excluded!)*
```powershell
& $PY -I scripts\naag_import.py vfx --aura 101
```
```js
import { loadFlipbook3D } from "./vfx_sheets.js";
const blast = await loadFlipbook3D("/assets/vfx/vfx_101.json");
X.own("blast", blast.mesh);
// Inside shot pose():
blast.burstAt(ts, HIT, clashPos, auraCam.cam, { scale: 28, glow: 2.1 });
```

### 4. Arabic RTL & English Captions Inside `aura/` (`aura/captions.js`)
- `ReadexPro` and `Marhey` (SIL OFL) load automatically in `aura/film.js` before Frame 0!
- Arabic strings are auto-detected (`dir="rtl"`, unbroken shaping, bold `ReadexPro`). English strings use classic bold Palatino Serif.
- Styles: `w("text", 88)` white-blue, `g("EMPHASIS", 114)` gold, `it("soft", 92)` warm italic, `hr("HERO.", 132)` giant blue-white.
- Placement: `y = 365..398` for opening Hook; `y = 1322..1395` for dialogue; max width `965 px`; **zero caption on the biggest VFX hit shot**!

---

## PART II — ENGINE B: Classic Roblox Studs Remotion 4 Engine (`src/`) — COMPANION

Use Engine B (`src/films/<slug>/`, copied from `src/films/roblox_starter/`) when the video calls for **classic studded Roblox Brookhaven/Obby/Tycoon aesthetics, fast 30 fps renders, talking-head Arabic/English lip-sync (`words.json`), or NAAG R6/R15 humanoid animations on `RobloxActor`**:
- **`src/engine/robloxMaterials.ts`**: `ROBLOX_COLORS`, `robloxMat('SmoothPlastic' | 'StudPlastic' | 'Grass' | 'WoodPlanks' | 'Brick' | 'Concrete' | 'Neon' | 'Glass' | 'Metal' | 'Gold')`, `studBoxMats`, `bevelBox`.
- **`src/engine/robloxCast.ts`**: `RobloxActor` (classic rounded-cylinder Roblox head, `512×512` decal faces, 11 expressions, automatic blink, word-synced lip-sync visemes `talk: mouth(t)`, outfits, hair, hats, back accessories, hand props, procedural poses + **NAAG R6/R15 `clip` playback**!).
- **`src/engine/robloxCreature.ts`**: `RobloxRigActor` (all 21 NAAG rigged creatures via `scripts/naag_import.py anim --film <slug>`).
- **`src/engine/robloxFlipbookVfx.ts`**: `RobloxFlipbookVFX` (pure-3D volumetric NAAG `intelfy-vfx` 8×8 flipbooks!).
- **`src/engine/robloxWorld.ts`**: `ROBLOX_DAY`, `ROBLOX_SUNSET`, `ROBLOX_NIGHT`, `ROBLOX_NEON_OBBY`, `buildStudBaseplate`, `studBlock`, `robloxPart`, `buildRobloxRoad`, `buildRobloxBuilding` (Arabic/English neon signs!), `buildRobloxTree`, `buildRobloxObbyPad`, `buildRobloxLampPost`, `buildRobloxCar`, `buildRobloxCrate`, `buildRobloxCloud`.
