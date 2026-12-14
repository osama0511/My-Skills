---
name: toon-video-studio
description: >-
  All-in-one master skill for producing viral 9:16 vertical animated cartoon story shorts
  ("2D inked flat characters in colourful 3D toon worlds", 30 fps) by combining three audited
  local pipelines in one workspace: Engine B (Three.js + Remotion + Python DSP from
  claude-animated-shorts — ready immediately, screen-space ink outlines, DOF, synthesized score &
  frame-by-frame QA), Engine A (Blender 5.2 EEVEE + Python from beta-version-toon-studio — fast
  2-file modern sets & 17 SFX cues), and Engine C (Blender 4.2+/5.2 procedural sets + custom cast
  + free offline Kokoro-82M multi-voice TTS + 2-pass -14 LUFS mastering + pop-in captions from
  stickman-whatif-studio), paired with Sculta (sculta-3d pure-Rust/WASM headless 3D prop/GLB
  generator, zero GPU) and a cross-engine Blind 8-Row Quality Rater (80-point gate).
  Use whenever the user invokes /toon-video-studio or asks to create a toon short, stick-figure
  history/what-if short, animated story reel, or cartoon 3D explainer (Arabic or English).
---

# Toon Video Studio — Unified All-in-One Production Skill (`/toon-video-studio`)

A single self-contained master skill combining **Three.js + Remotion** (Engine B), **Beta Version Toon Studio** (Engine A), **Stickman What-If Studio** (Engine C + Kokoro-82M multi-voice TTS + 2-pass mastering), **Sculta (`sculta-3d` WASM)** for instant zero-GPU 3D Hero Prop `.glb` modeling, and the **Cross-Engine Blind 8-Row Quality Rater** inside one portable package.

## 1. Portable Skill Structure & Runtime Paths

Resolve `$STUDIO_DIR` to the directory containing this `SKILL.md` (default global install: `~/.gemini/config/skills/toon-video-studio`, or `<repo>/skills/toon-video-studio`).

> **Workspace Rule:** Never run `npm install` or render heavy video outputs directly inside `~/.gemini/config/skills/toon-video-studio/`. Copy the chosen engine template (`./engines/remotion-shorts`, `./engines/blender-toon`, or `./engines/stickman-blender`) into a clean project folder in the user's active workspace or `~/.gemini/antigravity/scratch/<project-slug>` first!

| Component | Relative Path Inside Skill | Notes |
|---|---|---|
| **Engine B (Three.js + Remotion)** | `./engines/remotion-shorts/` | Runs with Node.js + Chrome ANGLE WebGL + FFmpeg + Python (no Blender needed) |
| **Engine A (Blender Modern Sets)** | `./engines/blender-toon/` | Python + FFmpeg + **Blender 5.2**; read `./engines/blender-toon/pipeline/toon/API.md` & `docs/SETUP.md` |
| **Engine C (Stickman Custom Cast + Kokoro TTS)** | `./engines/stickman-blender/` | Run `python kit/setup.py` to fetch optional portable Blender 5.2 + Kokoro-82M (~700 MB); read `stickman_guide.md` & `PROOF.md` |
| **Blind 8-Row Quality Rater (All Engines)** | `./rater/` | `rate_prep.py` + `RATER_PROMPT.md` (supports `--lang en\|ar\|auto`) |
| **3D Hero Prop Modeler (`Sculta`)** | `npx -y sculta-3d` (external WASM CLI, ~0.8 MB, GPL-3.0-or-later) | Zero GPU, ~15–35 ms `.glb` + 4-view `.png` studio preview |
| **Shared Python Venv** | `./.venv/` (or shared `../rea-video/.venv/`) | `pip install -r requirements.txt` (`numpy, scipy, pillow, opencv-python-headless, soundfile, faster-whisper`) |
| **System Prerequisites** | `node` (18+), `ffmpeg`/`ffprobe`, Chrome/Chromium (Engine B), Blender 5.2 (Engines A/C) | Redirect `REMOTION_TMP`, `TEMP`, `TMP` to a spacious drive if system drive space is tight |

> **Security & Originality Guardrails:** Always create 100% original stories, characters, and voices; keep API keys in `.env` only (never commit keys or put them in reel folders); keep folder slugs alphanumeric/hyphenated (`YYYY-MM-DD-slug`).

---

## 2. Engine Selection Matrix (Pick the Best Pipeline)

| User Goal / Requirement | Recommended Engine | Why |
|---|---|---|
| **Start producing immediately without installing Blender** | **Engine B (`remotion-shorts`)** | Runs via Node + Chrome ANGLE WebGL (no Blender required) |
| **Historical story, science explainer, bespoke outfits, painted worlds, screen-space ink + thin-lens DOF + original DSP score** | **Engine B (`remotion-shorts`)** | Full Canvas2D `Pen` character API, `InkPass`, `LensBlur`, bloom, color grade, procedural Python DSP music & Foley |
| **Fast modern-world explainer (`street, office, bank, trading, datacenter, factory, store, rooftop, sea, desert`) with minimal code** | **Engine A (`blender-toon`)** *(requires Blender 5.2)* | Only 2 short Python files (`sets.py` + `story.py`), 10 ready sets, 17 SFX cues |
| **Custom stick-figure cast (13 hats, 8 hair styles, 13 extras, 13 expressions, 11 gestures, 9 comic gags) + procedural Blender sets + free offline Kokoro-82M voice** | **Engine C (`stickman-blender`)** *(requires Blender 4.2+/5.2 & Kokoro)* | Rich declarative `cast.json` + `script.json` + `scene.py` (`T.at("word")`), 6 lighting moods, auto-WPM Kokoro narrator, 2-pass `-14 LUFS` mastering & pop-in captions |
| **Maximum Quality Hybrid (Recommended Power Combo)** | **Engine B + Rater + Kokoro/Mastering Tools** | Render visuals in Engine B (`remotion-shorts`), generate free EN voice with Engine C's Kokoro (`voice.py`) or user's Arabic voice, synthesize SFX/music with Engine B's DSP (`audio/`), apply 2-pass `-14 LUFS` loudnorm (+ optional pop-in captions from `finish.py`), verify frames with `short_qa.py`, and gate final delivery with the **Blind 8-Row Rater (`rater/rate_prep.py` + `RATER_PROMPT.md`)**! |
| **Pure lightweight 2D / Arabic kids educational / music beat-sync** | Pair or switch to `/2d-video`, `/lemo-opuscar`, `/librosa`, `/manim` | Faster on CPU when 3D sets are not required |

---

## 3. Viral Story Ideation, Fact-Checking & Script Formula (Arabic & English)

### 3.1 Story Pitch-and-Score Rubric (When the User Asks for an Idea)
Pitch **8** candidate true history stories or "what-if" scenarios and score each **1–5** on five criteria:
1. **Strange act or rule with a real reason** (looks crazy on the surface; mechanism is the payoff).
2. **Clear dramatic turn** (others doubted, laughed, or ignored a warning until reality proved the point).
3. **High physical visualizability** (streets, bridges, rooms, ships, crowds, cracks, splashes beat abstract money/laws).
4. **Checkable real facts** (verifiable from reliable web/museum/university/encyclopedia sources).
5. **One-sentence punchline ending.**

**Mandatory Fact-Check Rule:** Verify every factual claim before scripting and save a claim-to-source table in `sources.md`. Cut any claim that cannot be backed.

### 3.2 Proven 7-Beat Script Formula (50–66 s, Voice Starts at 0.0–0.3 s, Zero Intro/Outro/CTA)
1. **Hook (0–3 s, 10–16 words):** State the strange fact or paradox plainly — **no "Did you know?", no question, no "In this video"**.
2. **Pivot & Setup ("You see, ..." / "السر ببساطة..."):** Year, place, concrete numbers, named everyman, stakes.
3. **Doubt / Mocking Beat:** Onlookers laugh or dismiss it — include **one short quoted in-character dialogue line** (voiced by a second character voice when using TTS).
4. **Time-Marked Escalation (3–5 beats):** Short progressive steps ("Then...", "Weeks later...", "On the hottest day..."), plus 1–2 fact-based deadpan exaggerations.
5. **Climax / Snap:** The physical breaking point or reversal.
6. **Mechanism via Everyday Analogy:** Explain *why* in one concrete everyday picture (e.g., pushing a kid on a swing).
7. **Callback Punchline:** End immediately on the final punch word (video stops within `0.3–0.8 s` of the last word).

**Pacing & TTS-Clean Writing Rules:**
- **English:** `198–238 words` total at **`200–225 WPM` (~3.5–3.8 words/s)**, minimal pauses (`> 0.25 s` gaps `< 1 s` total).
- **Arabic:** `135–190 words` total at **`155–190 WPM` (~2.6–3.2 words/s)**, crisp spoken MSA or requested dialect.
- **TTS-safe punctuation:** Use **commas and full stops only** (avoid em-dashes, semicolons, and parentheses which confuse TTS rhythm). Spell spoken numbers out when needed ("seventy-four", while years like "1831" stay digits).
- **Show, don't duplicate:** Every sentence must give the scene something concrete to show; never narrate what is already obvious.
- **Visual beat sync:** Reactions, expression flips, prop pops, and camera kicks land **0–3 frames before their trigger word**.

---

## 4. Voice, Mastering & Viral Captions Standards (Cross-Engine)

### 4.1 Free Offline Multi-Voice Narrator (English — `Kokoro-82M`)
When producing English shorts without a recorded voice, Engine C's `./engines/stickman-blender/kit/voice.py` provides free offline TTS via `kokoro-onnx` (Apache-2.0, zero API keys):
- **Blended Narrator Voice:** `"am_liam+am_puck"` (50/50 lively male storyteller; supports weighted mixes like `"a:0.7+b:0.3"`).
- **Character Dialogue Voices:** Male (`bm_george`, `am_michael`, `am_fenrir`, `bm_lewis`), Female (`af_heart`, `bf_emma`, `af_bella`).
- **Auto-WPM Calibration:** Automatically adjusts narrator speed to land inside `200–225 WPM` (hard-capped at `<= 1.35x` so speech never sounds chipmunked; trim words instead if too long).
- **Dual-Pass Word Alignment:** Runs `faster-whisper` with `initial_prompt=text` vs `None` and picks the higher word-match alignment.
- *(For Arabic voice tracks: use the user's recording or Arabic TTS saved as 48 kHz `voice.wav`, and run `faster-whisper` multilingual `small` or `medium` model for word timestamps.)*

### 4.2 2-Pass Peak-Limited Linear Loudness Mastering (`-14 LUFS`, `<= -1.5 dBTP`)
TTS voices often peak near `0 dBTP` at `-20 LUFS`, causing single-pass `loudnorm` to fall short (`-15.6 LUFS`). Always use this **2-pass chain** (implemented in `./engines/stickman-blender/kit/finish.py`):
1. Apply peak limiter first: `alimiter=limit=0.3:attack=2:release=50:level=disabled` (optional music mixed at `-18 dB` under voice with `1.5 s` tail fade, or use Engine B's ducked DSP mix at `-15 LUFS`).
2. **Pass 1 (Measure):** `loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json` to `-f null -`.
3. **Pass 2 (Apply):** Feed `measured_I`, `measured_TP`, `measured_LRA`, `measured_thresh`, `offset`, `linear=true` + `aresample=48000` into final encode (`libx264 -pix_fmt yuv420p -movflags +faststart`, AAC `192k`).

### 4.3 Viral Pop-In Captions Spec (Optional — Off by Default in Engine B, On in Engines A & C)
When captions are requested:
- **Chunking:** `1–3 words` per chunk, **`<= 14 characters` max**, breaking at punctuation.
- **Typography:** Heavy rounded bold font (`Nunito Black` / `Poppins Bold` for EN; bold Arabic sans like `Readex Pro` / `Cairo Black` / `Tajawal ExtraBold` with RTL shaping for AR), white fill `#FFFFFF`, thick dark outline (`8 px` `#0A0A0C`) + subtle drop shadow (`+3, +5 px`, alpha `110`).
- **Placement & Motion:** Centered horizontally at **`69.5%` of frame height** (never covering faces, clear of TikTok/Reels bottom UI), capital letter height `~3%` of frame (`84 px` at `1080x1920`), with a crisp **`1.14x -> 1.0x` landing pop** over the first `0.10 s`.

---

## 5. Engine B Playbook — Three.js + Remotion (`engines/remotion-shorts`)

### 5.1 Architecture (`src/videos/<name>/`)
Copy `./engines/remotion-shorts/` into your project workspace, run `npm install`, then copy `src/videos/bridge/` to `src/videos/<name>/` and register `<Composition>` (`1080x1920`, `30 fps`) in `src/Root.tsx`:
- `story.ts` — `TOTAL`, `SHOTS` (`{id, a, b, light, crowd, tau}`), `XFADE`, `FLASH_AT`, `CAMS`, `KICKS`, `DOF`/`dofAt`, `FOREGROUND`.
- `lights.ts` + `shade.ts` + `grade.ts` — `LIGHTS`/`LOOK` presets (`day`, `golden`), `twoTone`/`untone`, `GradeEffect`.
- `paint.ts` + `build.ts` — Procedural Canvas2D HD textures with dark seams, buildings/sets, optional Kenney CC0 GLBs (`public/<name>/kenney/*.glb` — auto-skipped if absent), **sight-line camera ray culling**.
- `world.ts` — 5-stop sky shader, horizon-matched fog, ground/water/props, `update(id, f, camera, scene)`, camera-relative sun frozen per shot.
- `toon.ts` + `cast.ts` + `cardshade.ts` — Canvas2D `Pen` API (`600x1000`, soles at `y = 975`), camera-facing billboard pool on `NOINK` layer, blinks, walk cycles, lit card shading (no emissive paste-on).
- `<Name>.tsx` + `ink.ts` + `lensblur.ts` — `EffectComposer` (MSAA 4) strictly in order:
  `InkPass -> LensBlur.pre -> LensBlur.main -> BloomEffect (thr 1.0, int 0.5, 6 levels, radius 0.6) -> ToneMappingEffect (NEUTRAL) -> GradeEffect` (`GrainEffect` **OFF**).

### 5.2 Calibrated Visual Look Values
- **Daylight (`day`):** sun `az 75° / el 48°`, lit `[1.58, 1.50, 1.33]`, shade `[0.30, 0.29, 0.36]`, lift `[0.05, 0.06, 0.11]`, sky `#3e7fd2 -> #b8d0ec`, fog = horizon (`25 -> 300 m`), `uSat 1.08`, median luma `~0.57`, non-ink p5 `~0.23`.
- **Golden (`golden`):** backlit low sun `az 6° / el 7°`, key `#FFB36B × 1.5`, violet-blue shadow (`#444380`), sky `#ffc47c -> #8a6f8a`, peach fog past `50 m`, sun disc `#ffcf9e` + bloom.
- **Albedos:** Muted brick / cream / ochre / terracotta (`C* ~51–58`), stone desaturated `-35%`, dark iron. Never neon lemon or lavender lit faces.
- **World Ink (`ink.ts`):** `#030303`, `5.1 px` near (`6 m`) -> `3.3 px` far (`90 m`) at 1080p, creases `×0.8` from `35°`, depth jump `1%`. Character billboards on layer `NOINK`.
- **Characters (`toon.ts`):** Bean head (`h/w 0.94`), plum outline `#241726` (thicker on shadow/bottom), eyes `0.26 W` apart, no blush/catchlights, 14 expressions, adults `3.5` head-heights, stick limbs `0.055 ×` head width, walk bob `5%`, lean `1–7°`, blinks every `0.5–2.3 s` (`4 f`), tight ground contact shadow, golden rim **inner head/torso only**.
- **DOF (`dofAt` at 1080p):** Hook/CU `12–16 px`, MS `10–12 px`, mid/park `5–7 px`, wides `0`. Focus on front-row eyes; scale pixel params by `outputHeight / 1920`.
- **Camera (`story.ts`):** Cuts on big jumps; smootherstep glides `18–40 f` (peak <= 25 px/f at 720p); **every hold creeps `0.15–0.35 %/f`** (`0.6 %/f` on punch words — zero static holds >= 4 f); 7 f alternating impact kicks (`KICKS`); `4–4.6°` rolls; foreground props in ~1/3 of shots.

### 5.3 Engine B Commands (Inside Your Copied Project Folder)
```powershell
$STUDIO = "$HOME\.gemini\config\skills\toon-video-studio"
$py     = "$STUDIO\.venv\Scripts\python.exe"              # macOS/Linux: "$STUDIO/.venv/bin/python"
# Optional: set $env:REMOTION_TMP = "<spacious-drive>/remotion-tmp" if system drive space is low

npx tsc --noEmit
node scripts/bridge-stills.mjs out/<name>/s_ 60,180,450 0.5 <CompName>

# Optional DSP soundtrack synthesis
Push-Location audio/<name>; & $py mix.py; Pop-Location

# Render (1080x1920 default; add --scale 1.3333 for 2K 1440x2560)
npx remotion render src/index.ts <CompName> out/<name>/video.mp4 --codec h264 --crf 16 --gl=angle

# Mux audio explicitly (Remotion outputs a silent audio track)
ffmpeg -y -i out/<name>/video.mp4 -i audio/<name>/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k out/<name>/final.mp4

# Technical QA + Blind Rater Gate
& $py scripts/bridge_shots.py src/videos/<name>/story.ts out/<name>/shots.json
& $py scripts/short_qa.py out/<name>/final.mp4 out/<name>/qa out/<name>/shots.json
& $py "$STUDIO\rater\rate_prep.py" out/<name>/final.mp4 --lang en
```

### 5.4 Multi-Agent Sandbox Look-Match Loop & Readability Traps
- Sandboxes: `src/videos/<name>_{cam,world,mat,char,post}` (`cam`: `story.ts`; `world`: `world/lights/shade/grade.ts`; `mat`: `paint/build.ts`; `char`: `toon/cast/cardshade.ts`; `post`: `ink/<Name>.tsx/lensblur.ts`). Merge safely via `& $py scripts/bridge_merge.py cam,world,mat,char,post <name>`.
- **Traps to inspect in stills (including right after cuts & mid-fast-moves, not only shot midpoints!):**
  - Swings = two ropes + wide plank + A-frame (never a single rope).
  - Keep props `> 2 m` from lens; foreground bushes must be recognizable or gone.
  - Signs under side sun go dull grey-blue -> unlit sign faces.
  - Golden rim = inner rim on head/torso only (never offset outer duplicate).
  - Raise camera (`~2.5 m`) near railings so rails cross legs, not chests.
  - Keep `InkPass` strictly before `LensBlur`; never merge ink into DOF.

---

## 6. Engine A Playbook — Blender 5.2 Modern Sets (`engines/blender-toon`)

Copy `./engines/blender-toon/` into your project workspace, read `./engines/blender-toon/pipeline/toon/API.md`, copy `pipeline\toon\template\` -> `reels\<date>-<slug>\`, and edit `sets.py` + `story.py`:
- **10 ready sets (60 m apart along X):** `street_set`, `desert_set`, `rooftop_set`, `sea_set`, `bank_set`, `trading_set`, `datacenter_set`, `factory_set`, `store_set`, `room_set`.
- **Props & Plates:** `plate(..., font_='slab'|'serif'|'chalk'|'type'|'black')`, `bx`, `cyl`, `image_plane`, `crowd`, `grandstand`, vehicles (`car/van/bus/train_car/cargo_ship/forklift/truck/traffic`), `phone`, `calendar(..., period=True)`, `newspaper`, `sign_board`.
- **Shots & Acting:** `LEN`, `SHOTS`, `JOINS`, `shot(set, **dolly/wide_push/track/arc/crane/hero_cam, cards=[...])`, `acting(a,b)` / `acted(...)`, poses (`idle laptop cheer shock shrug slump happy explain think point_r sit turn high reach`), FX `burst(kind, ...)` (`smoke fire boom sparks dust debris money confetti steam sweat impact`).
- **Audio Cues (`cues.csv`):** 17 SFX kinds (`tap click pop whoosh thud ding paper bell alarm boing stab ticks roll slam buzz blip zip rise`).

```powershell
# Run inside <project>\blender-toon\pipeline\toon (requires Blender 5.2 configured in env.ps1 or on PATH)
$py = "$HOME\.gemini\config\skills\toon-video-studio\.venv\Scripts\python.exe"
$reel = "..\..\reels\2026-12-12-my-short"
& $py toon_words.py $reel            # or toon_fake_words.py $reel
& $py toon_story.py $reel            # validate overlaps & framing
.\toon_look.ps1 -Reel $reel -Name look1 -Frames "20,90,180" -World
.\toon_render_all.ps1 -Reel $reel -Name full_v1 -Res 100 -Samples 16 -N 2
& $py toon_mix.py $reel --voice voice.wav --cues cues.csv
```
**Traps:** Always pass `-World` after `sets.py` edits; bump `-Name` or delete `_cards`/`_frames` when re-rendering; `-Frames` requires a comma (`"100,100"` for 1 frame); no PIL imports inside `sets.py`/`story.py`.

---

## 7. Engine C Playbook — Stickman Procedural Blender + Kokoro TTS (`engines/stickman-blender`)

Bundled at `./engines/stickman-blender/` (`kit/` + `examples/smoke/` + `examples/bridge/` + `stickman_guide.md` + `PROOF.md`). Ideal when you want custom stick-figure characters with hats/expressions/gags inside procedural Blender sets with zero paid tools.

- **One-time setup (when user wants Blender + Kokoro):** Copy `./engines/stickman-blender/` into your project workspace and run `python kit/setup.py` (checks existing Python/Blender first; optionally fetches portable Blender 5.2, Kokoro-82M `~350 MB`, Whisper `base.en`, Nunito font, writes `kit/env.json`).
- **3 Authoring Files per Story (`<story>/`):**
  1. `script.json` — `{"title", "voice": "am_liam+am_puck", "speed": 1.22, "pause": 0.08, "lines": [{"text", "voice"?, "who"?}]}`
  2. `cast.json` — Declarative `chars`, `groups`, `crowd` supporting **13 hats** (`flat_cap bowler top_hat shako crown hard_hat police_cap chef beret helmet tricorn straw_hat headscarf`), **8 hairstyles**, **facial hair** (`mustache beard stubble`), **glasses**, **13 extras** (`buttons belt cross_straps vest tie bowtie apron lab_coat sash collar badge epaulettes dress stripes`), `height` (`1.0` adult / `0.72` child).
  3. `scene.py` (`from studio import *`) — Sets **1000 m apart** (`V(0,0,0), V(1000,0,0), ...`); outdoor sets always include `terrain` + `house_row`/trees + foreground props + `scatter` + `mountains()` + `clouds()`; **6 looks** (`day golden dusk night overcast indoor`); `M(hex, kind)` (`planks wood brick stone cobble grass metal gold water glow`); strict word timing `T.at("word", after=...)` (errors instead of guessing ambiguous repeats); `char("name", at, face=1|-1)` verbs (`walk march move bounce turn expr say gesture tilt gag hide show`) with **13 expressions**, **11 gestures**, **9 gags** (`steam sweat question exclaim zzz stars sparkle heart notes cross`); `shot(t0, t1, target, yaw, pitch, dist, lens, look, fstop, shake)` with cut every `1.5–2.5 s` and continuous movement.
- **Commands:**
  ```powershell
  # Replace $PY and $BLENDER from kit/env.json
  & $PY kit/chars.py story                                            # draws cast + story/cast/lineup.jpg
  & $PY kit/voice.py story                                            # Kokoro WAV + word timing.json
  & $BLENDER -b --factory-startup --python kit/render.py -- story --stills auto
  & $BLENDER -b --factory-startup --python kit/render.py -- story --stills 2.1,7.5   # check after cuts/fast moves!
  & $BLENDER -b --factory-startup --python kit/render.py -- story     # resume-safe frames (delete old JPGs before --frames re-render!)
  & $PY kit/finish.py story                                           # pop-in captions + 2-pass -14 LUFS + optional story/music.*
  & $PY kit/check.py story                                            # caption-masked cut/flash/freeze/loudness gate
  ```
- **Known Engine C Quirks (from `PROOF.md`):** Keep `beard` subtle or skip at small phone scale (reads as grey patch); `cast/lineup.jpg` shows first 14 people; always delete old frame JPGs in `story/frames/` before re-rendering a range with `--frames a-b`; inspect stills right after cuts and mid-fast-pans, not only shot midpoints.

---

## 8. 3D Hero Prop & Asset Authoring with Sculta (`sculta-3d`)

Use **Sculta** (`wrong-nebula/sculta`, invoked via `npx -y sculta-3d`) whenever a scene needs detailed, watertight **3D Hero Props or multi-part objects** (e.g., barrels, cannons, wooden carts, boats, gears, antique clocks, lamps, arches, chests, furniture, machinery) without hand-coding tedious Three.js vertex arrays or launching Blender.

- **Role split:** Sculta builds crisp, watertight **geometry + base PBR materials** (`.glb`, `.obj`, `.stl`) in **~15–35 ms with zero GPU**; **Three.js (Engine B)** or **Blender (Engines A/C)** handles scene lighting, shadows, reflections, ink outlines, DOF, camera animation, and video rendering.
- **Output folder:** Export `.glb` props into `public/<name>/props/<prop>.glb` (loaded in Three.js with `GLTFLoader` + `staticFile("<name>/props/<prop>.glb")`, re-styled with `twoTone()` / `lam()` in `build.ts` so they match the painted toon world and receive `InkPass` outlines), or import into Blender with `bpy.ops.import_scene.gltf(filepath=...)`.

### 8.1 Sculta-Pipe Quick Reference
- **Syntax:** `part = primitive | op | op` (`#` comments; prefix temp cutters with `_tmp` so they stay excluded from `--scene` exports).
- **Units & Axes:** Sculta modeling coordinates are **Z-up** in meters (`.glb` exports automatically convert to glTF 2.0 **Y-up** in meters).
- **Primitives:** `box(sx,sy,sz)`, `cyl(r,h,segs=16,axis=x|y|z)`, `cone(r0,r1,h)`, `sphere(r,segs=16)`, `icosphere(r,subdiv=1)`, `torus(R,r,segs=16,rings=8)`, `pipe(ro,ri,h,segs=16)`, `gear(teeth,module,h,bore)`, `extrude2d([(x,y),...], z0, z1)`, `revolve([(r,z),...], segs=24)`, `loft(...)`, `arc_tube(...)`, `tube([(x,y,z),...], r)`, `sheet(...)`, `text3d("TXT", height, depth)`.
- **Ops & Selectors:**
  - Booleans: `add(b, at=)`, `cut(b, at=)`, `intersect(b)` (`at=[...]` runs fast batch CSG).
  - Detail & Poly-count control: `bevel(top_rim|bottom_rim|vertical|outer_rim|sharp|all, w, segs=1)`, `shell(t, open_top=true)`, `subsurf(levels=1, crease=true)`, `mirror(x|y|z)`, `pattern_linear(n, step=(dx,dy,dz))`, `pattern_radial(n, r=, axis=z)`, **`decimate(0.5)`** (reduces polygon count for lightweight Three.js scenes while keeping watertightness).
  - Placement: `move(x,y,z)`, `rot(rx,ry,rz)`, `scale(sx,sy,sz)`, `on(base)`, `align(x|y|z, min|center|max, val)`, `z0=Z`.
  - Materials: `mat("name", color=(r,g,b), metallic=0.0, roughness=0.6)` (use unique material names per color).

### 8.2 Windows Authoring Command (CRITICAL: No UTF-8 BOM!)
> **Windows PowerShell Gotcha:** PowerShell 5.1's `Set-Content -Encoding UTF8` writes a UTF-8 BOM (`\uFEFF`) which causes Sculta to fail (`ERR: line 1: unexpected character`). Always write `.sculta` files via `write_file` or `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))`.

```powershell
# Always pass --scene for multi-part props (omitting --scene exports only the last part!)
npx -y sculta-3d eval --strict --critique --scene `
  --out "public/<name>/props/hero.glb" `
  --render "out/<name>/hero_preview.png" `
  "out/<name>/hero.sculta"
```
Inspect `hero_preview.png` (4-view studio PNG rendered in ~3 ms) via `read_file` before importing `hero.glb` into `build.ts` / `world.ts`.

---

## 9. Cross-Engine Blind 8-Row Quality Rater Gate (MANDATORY Before Final Delivery)

Run on **every** finished `final.mp4` from **any** engine (`remotion-shorts`, `blender-toon`, or `stickman-blender`):

1. **Prepare inspection bundle:**
   ```powershell
   $STUDIO = "$HOME\.gemini\config\skills\toon-video-studio"
   $py     = "$STUDIO\.venv\Scripts\python.exe"
   & $py "$STUDIO\rater\rate_prep.py" <path\to\final.mp4> --lang en
   # Use --lang ar for Arabic videos or --lang auto
   ```
   Generates: `first_frame.jpg` (auto-skips black fade-in), `feed_thumb.jpg` (360 px phone feed test), `hook_1s.jpg` (0 / 0.25 / 0.5 / 0.75 s), `hook.jpg` (first 3 s), `detail_1..4.jpg` (full-res at 20/40/60/80%), `sheet.jpg` (1 fps), `ending.jpg` (last 6 s), and `metrics.md` (`LUFS`, true peak, cuts/10s, still stretches > 1.5 s, silent gaps > 0.4 s, WPM, `first_word_s`, `clarity_mean_word_prob`).
2. **Run a blind evaluation** (ideally via a fresh `research` subagent that hasn't seen your build history) using `./rater/RATER_PROMPT.md` across **8 rows (0–10 each, total /80)**:
   - **R1 Hook (first 1 s):** Frame 1 mid-action, camera moving, strange fact spoken by `0.3 s`.
   - **R2 Story:** True/verified arc with stakes, turn, mechanism, punchline ending.
   - **R3 Sets:** Full 3D worlds, saturated color, depth, zero render faults (each fault `-2 pts`).
   - **R4 People:** Clean flat 2D cut-outs facing camera, distinct hats/outfits, expressions changing on key words, grounded shadows.
   - **R5 Motion:** Continuous camera moves, weighted animation, zero pop-ins or teleports.
   - **R6 Captions:** If captions are enabled, 1–3 words (`<= 14 chars`), `~70%` down, thick outline, synced, never covering faces *(if the user explicitly requested no captions, note N/A and evaluate out of 70 with proportional >= 53/70 bar)*.
   - **R7 Voice & Sound:** Starts `<= 0.3 s`, ends within `<= 0.8–1.0 s` of video end, `-16 to -12 LUFS`, peak `<= -1 dBTP`, no silent gap `> 0.6 s`, clarity `>= 0.85`.
   - **R8 Pacing:** New framing every `<= 3 s`, zero frozen stretches `> 1 s`, `54–70 s` sweet spot.
3. **Pass Threshold:** **`GOOD` = `>= 60 / 80` AND every scored row `>= 7 / 10`.** If `WEAK`, fix the Top 3 findings at the source (scene/camera/audio — never paint over defects), re-render only affected frames, and re-rate (up to 3 rounds).

---

## 10. Standard Delivery Checklist
1. Story verified in `sources.md` (if historical/scientific) and script approved.
2. Stills inspected via `read_file` — including **first frame, right after cuts, and mid-fast-moves**.
3. Final MP4 rendered & explicitly muxed (`-map 0:v:0 -map 1:a:0`) at `30 fps`, `-14` to `-15 LUFS`, true peak `<= -1 dBTP`.
4. Technical QA (`short_qa.py` / `check.py`) AND Blind 8-Row Rater (`rate_prep.py` + `RATER_PROMPT.md`) pass `GOOD`.
5. Deliver final video path + `posting_pack.md` (title, 2-line caption, 3–5 hashtags).

---

## 11. Bundled Documentation & References (Read On Demand)

| File | Purpose |
|---|---|
| [./rater/RATER_PROMPT.md](./rater/RATER_PROMPT.md) | Blind 8-Row Quality Rater rubric (80-point gate) |
| [./engines/blender-toon/pipeline/toon/API.md](./engines/blender-toon/pipeline/toon/API.md) | Engine A full API (sets, poses, props, cameras, 17 SFX cues) |
| [./engines/blender-toon/docs/SETUP.md](./engines/blender-toon/docs/SETUP.md) | Engine A Blender 5.2 setup guide |
| [./engines/stickman-blender/stickman_guide.md](./engines/stickman-blender/stickman_guide.md) | Engine C complete authoring guide (cast, sets, timing, voice, mastering) |
| [./engines/stickman-blender/PROOF.md](./engines/stickman-blender/PROOF.md) | Engine C verified smoke checks & known quirks |
