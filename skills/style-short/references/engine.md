# The 3D Code Engine (`kit/` — Remotion 4 + Three.js on Windows)

Use this reference when **Mode B1** is chosen (animated story Shorts with flat cartoon characters standing in painted 3D sets, 1080×1920 @ 30 fps).

- `kit/src/films/starter` — clean 8.5 s template (1 place, 1 actor, 4 shots, `StarterDay` & `StarterNight`, ~650 lines). Copy this to start every new film.
- `kit/src/films/mill` — complete 54 s worked example ("Why flour mills banned lanterns", ~4,400 lines) to borrow rooms, lamp light, camera paths, snap zooms, and particle effects from.

---

## 1. Cross-Platform Project Setup & Disk Guard (CRITICAL!)

1. **NEVER render or run `npm install` inside `~/.gemini/config/skills/style-short/kit/`!** Always copy `kit/` cleanly into a new project directory (in your active workspace or `~/.gemini/antigravity/scratch/<project-slug>`) excluding `node_modules`, `out`, `work`, `__pycache__`:
   ```powershell
   $SKILLS  = "$HOME\.gemini\config\skills"
   $PY      = "$SKILLS\rea-video\.venv\Scripts\python.exe"
   $KIT_SRC = "$SKILLS\style-short\kit"
   $PROJ    = "<NEW_PROJECT_DIR>"
   & $PY -I -c "import shutil,sys; shutil.copytree(sys.argv[1], sys.argv[2], dirs_exist_ok=True, ignore=shutil.ignore_patterns('node_modules','out','work','__pycache__'))" $KIT_SRC $PROJ
   Set-Location $PROJ
   npm install
   npm run typecheck
   ```
   > **Do NOT run `npm audit fix --force`:** it breaks the pinned Remotion 4 + Three.js setup!
2. **Optional Disk Guard (`REMOTION_TMP`):** If your primary drive has limited free space, redirect temp bundles before running `stills.mjs` or `render.mjs`:
   ```powershell
   $TMP_DIR = if ($env:REMOTION_TMP) { $env:REMOTION_TMP } else { Join-Path ([System.IO.Path]::GetTempPath()) "remotion-tmp" }
   New-Item -ItemType Directory -Force $TMP_DIR | Out-Null
   $env:REMOTION_TMP = $env:TEMP = $env:TMP = $TMP_DIR
   ```
3. **Verify WebGL / ANGLE GPU first:**
   ```powershell
   node scripts\stills.mjs 450 --id Mill
   ```
   Open `out\stills\f0450.png` with `read_file`. If it renders black or times out, inspect `remotion.config.ts` (`chromiumOptions.gl = 'angle'`), reduce `--concurrency 1`, or inform the user honestly if GPU WebGL is too slow and offer switching to **Mode B2 (`/2d-video` + `/lemo-opuscar`)**!

---

## 2. Kit Architecture

```text
<project>/
  src/
    Root.tsx          Remotion compositions generated from films/index.ts
    Film.tsx          FilmPlayer: runs engine per frame + Captions + SpeedLines
    Captions.tsx      Word-timed captions from words.json (configured via FilmDef.captions)
    SpeedLines.tsx    Comic panic bursts (FilmDef.bursts)
    types.ts          FilmDef, FilmEngine, Word, Burst
    films/
      index.ts        FILMS registry
      starter/        Starter template (film.ts, looks.ts, world.ts, index.ts, words.json)
      mill/           Worked 54 s example (borrow looks, rooms, camera helpers, effects)
    engine/
      core.ts         Renderer: passes, ink, DOF, bloom, motion-blur accumulation, dissolves, grade
      cast.ts         Actor: 2D canvas-drawn inked character stood as a 3D billboard
      paint.ts        Procedural painted surfaces (brick, plaster, cobbles, wood, stone...) + canvasTexture
      sky.ts          Night/day sky dome, moon & clouds
      fx2.ts          Snow, Motes, FlourCloud, Spark, Flames, RuinEmbers
      vfx.ts          buildBlast, PuffSystem, Debris, Embers, Rain, Flash
      fireball.ts     Raymarched fireball shader
      util.ts         easing, rng, noise1, keyed
  public/<film>/      voice.wav, music.mp3, sfx/*.wav
  scripts/            render.mjs, stills.mjs, sheet.py, side.py, detail.py, cutspots.py, look.py,
                      voice.py, words.py, tighten.py, tone.py, music.py, sfx.py, mix.py
  out/<film>/         Rendered frames, MP4s & final mixes
```

---

## 3. Building a New Film (`src/films/<name>/`)

1. Copy `src/films/starter` -> `src/films/<name>`. Register one `FilmDef` with a new `id` (e.g. `Lighthouse`) in `src/films/index.ts`.
2. Add `script.txt`, produce `voice.wav` + `words.json` (`./sound.md`), and set `voice: '<name>/voice.wav'` + `captions` style (from `PILES.md`: timing/position from `KEEP`, font/colors from `YOURS`; for Arabic, bundle an open Arabic font in `public/fonts/` and add `dir="rtl"` in `Captions.tsx`!).
3. **Word-Anchored Timing (`W`):** In `film.ts`, define `W` using `at('<word>')` (throws if missing from `words.json`) and `end = last + 0.45`. Every shot (`a`, `b`) and animation time reads `W`, NEVER hardcoded seconds — so any voice re-take automatically shifts the whole film!
4. **World, Cast & Looks:** Build `world.ts` (`buildWorld(scene)`), design 100% original cast via `new Actor({...})` from `PILES.md`, create/adjust `Look` presets in `looks.ts`, and **join shots into smooth camera moves with `joinAt()`** so cuts/min stay in the `KEEP` target (cutting every sentence creates ~36 cuts/min!).
5. **Typecheck & Still-Check First:**
   ```powershell
   npm run typecheck
   node scripts\stills.mjs 0 75 150 --id <Id>
   & $PY -I scripts\sheet.py out\stills out\sheet.jpg
   ```
   Inspect `out\sheet.jpg` with `read_file` BEFORE rendering video!

---

## 4. Key Engine Traps & Calibration Lessons (Saved From 132 Real Rounds)

- **Sky castle trap:** `engine/sky.ts` draws `mill`'s castle silhouette (`uRanges`) — set `uRanges = 0` for any other world! Day mode sets `stars`, `moon`, `bands` to `0` with a blue gradient (`DAY.sky`).
- **Moon light vs disc:** Scene light comes from `keyDir` + night environment; visible disc comes from `uMoonDir`. Place moon behind set to shade front walls.
- **Billboard lighting:** `Actor` canvases aren't lit by 3D lights; night reaches them via the look's `tint`.
- **Narrow vertical FOV (9:16):** At `fov 52`, horizontal view is only ~15° each side — stage action **in depth**, not side by side.
- **UVs in metres:** Always use `boxUVs` / `planeUVs`; `ExtrudeGeometry` side UVs rotate bricks 90°. Call `core.collect(scene)` after building the entire scene, and `camera.updateProjectionMatrix()` on FOV changes.
- **Brightness & blacks:** Adjust overall brightness with **`gamma`** (post-tone-curve), NOT `exposure` (pre-tone-curve flattens changes). Adjust black floor with **`lift`**. Measure ONLY on **full-size renders (`--scale 1`)** — half-size drafts inflate brightness and sharpness!
- **DOF vs labels:** Depth of field (`aperture`) blurs anything with `depthWrite: false`. Give in-world signs `depthWrite: true` (or keep them off DOF shots) and scale signs to camera distance.
- **Mouth shapes:** `talk` uses `1` closed smile, `2` small open, `3` teeth, `4` "O". Drive speech with `mouth(t)` (changes every 2 frames); reserve held `3`/`4` strictly for shouting.
- **Joins vs false cuts:** Keep `join()` `blend` at `0.7–1.4 s`, use `lift` to crane over heads, use `turn` for ≥100° camera swings, and verify joins with `& $PY -I scripts\cutspots.py <work_folder> <time>` on the measured render.

---

## 5. Render Commands (PowerShell)

```powershell
# Quick stills (quality 0 = fast, 1 subframe)
node scripts\stills.mjs 0 90 180 --id <Id> --quality 0

# Short motion range (30 fps)
node scripts\render.mjs --id <Id> --name draft1 --from 0 --to 300 --concurrency 2

# Full-size production render + audio mix (ALWAYS stop if render fails!)
node scripts\render.mjs --id <Id> --name full1 --quality 1 --scale 1 --concurrency 2
if ($LASTEXITCODE -eq 0) {
  & $PY -I scripts\mix.py --film <name> "out\<name>\full1.mp4" "out\<name>\full1_mix.mp4"
}
```
- Annotate tuned constants in code with the round number (`// round 12: 8 frames to match ref 7-9`) so later rounds don't undo fixes.
