---
name: toon-video-studio
description: >-
  All-in-one master skill for producing viral 9:16 vertical animated story shorts (Arabic & English,
  30 fps) led by Engine S (Studio v2 Hybrid: Blender 5.x EEVEE Next + optional Cycles hero rendering
  for Multi-Dialect Zero-Outline Stylized 3D PBR Worlds with 5 calibrated lighting moods, volumetric
  god-rays, and 100% original 3D Layered Felt & Heavy Cardstock Puppets with planted 2-bone IK +
  Remotion 4 + GSAP 3 + HyperFrames Motion Doctrine editorial finishing, 2D X-Ray/Corkboard/HUD
  inserts, bilingual AR/EN captions, and 0% BGM tactile Foley -14.0 LUFS audio), alongside legacy
  Engines B1/B2 (Three.js + Remotion), Engine A (Blender modern sets), Engine C (Stickman Blender +
  Kokoro-82M), Sculta zero-GPU .glb hero props, and the Cross-Engine Blind 8-Row Quality Rater. Use
  whenever the user invokes /toon-video-studio or asks to create a toon short, felt/storybook 3D
  short, history/what-if short, or animated story reel (Arabic or English).
---

# Toon Video Studio — Unified All-in-One Production Skill (`/toon-video-studio`)

A single self-contained master skill combining **Three.js + Remotion Look-Match** (Engine B1), **Cartoon Shorts Kit (`kit/` Two-Bone IK Characters, Ocean/Cloth/Ropes, Pre/Post Checkers & CC0 Audio Pipeline)** (Engine B2), **Beta Version Toon Studio** (Engine A), **Stickman What-If Studio** (Engine C + Kokoro-82M multi-voice TTS + 2-pass `-14 LUFS` mastering), **Sculta (`sculta-3d` WASM)** for instant zero-GPU `.glb` Hero Props, and the **Cross-Engine Blind 8-Row Quality Rater** inside one portable package.

## 1. Portable Skill Structure & Runtime Paths

Resolve `$STUDIO` to the directory containing this `SKILL.md` (default global install: `~/.gemini/config/skills/toon-video-studio`, or `<repo>/skills/toon-video-studio`).

> **Workspace Rule:** Never run `npm install` or render heavy video outputs directly inside `~/.gemini/config/skills/toon-video-studio/`. Copy the chosen engine template (`./engines/remotion-shorts`, `./engines/blender-toon`, or `./engines/stickman-blender`) into a clean project folder in the user's active workspace or `~/.gemini/antigravity/scratch/<project-slug>` first!

| Component | Relative Path Inside Skill | Notes |
|---|---|---|
| **Engine S — Studio v2 Hybrid (Recommended Flagship)** | `./engines/studio-v2/` (`blender/`, `editorial/`, `audio/`, `schemas/`, `examples/proof_demo/`) | **Blender 5.x EEVEE Next (+ Cycles hero)** for Dialect A/B/C 3D PBR worlds (5 audited moods, volumetric god-rays, wet reflectors, Arabic RTL signs) & original **3D Layered Felt & Heavy Cardstock Puppets** (Solidify rim slot 1, Bevel, stitched trim, 2-bone IK planted feet) + **Remotion 4 + GSAP 3 + HyperFrames Motion Doctrine** editorial finishing (`Cut-the-Curve`, `X-Ray`/`Corkboard`/`HUD`, bilingual AR/EN captions) + **`0% BGM` Tactile Foley `-14.0 LUFS`** mixer |
| **Engine B1 (Three.js + Remotion Look-Match)** | `./engines/remotion-shorts/src/videos/` | Runs with Node.js + Chrome ANGLE WebGL + FFmpeg + Python (no Blender needed) |
| **Engine B2 (Character-IK, Sea/Cloth/Ropes & `shorts/`)** | `./engines/remotion-shorts/kit/`, `examples/pirate_ship/`, `shorts/` | Two-bone IK skeleton, planted feet, cylinder-wrapped clothes, `applySiteLight`, `sea.ts`/`cloth.ts`/`rope.ts`; run `npm run fetch-assets` once per project for Poly Haven CC0 skies/textures |
| **Pre/Post Checkers (`camera_check`, `contacts`, `flaw_scan`, `hit_scan`)** | `./engines/remotion-shorts/checkers/` | Math gates before rendering (`PASS/FAIL`) + post-render flicker/pop/collision scanners |
| **Voice Prep & CC0 SFX Mixer (`voice_prep`, `sound`, `sfxlib`, `loudness`)** | `./engines/remotion-shorts/audio/kit/` | Fixed `-18 LUFS` voice prep + pause trim + `faster-whisper` timings + frame-exact CC0 SFX mixer |
| **Kit Measured Reference Sheets (9 guides)** | `./engines/remotion-shorts/references/kit/` | `script`, `production_sheet`, `look_and_light`, `character_sheet`, `character_techniques`, `acting_and_poses`, `camera_and_cuts`, `sound_and_subtitles`, `known_errors` |
| **Engine A (Blender Modern Sets)** | `./engines/blender-toon/` | Python + FFmpeg + **Blender 5.2**; read `./engines/blender-toon/pipeline/toon/API.md` & `docs/SETUP.md` |
| **Engine C (Stickman Custom Cast + Kokoro TTS)** | `./engines/stickman-blender/` | Run `python kit/setup.py` to fetch optional portable Blender 5.2 + Kokoro-82M (~700 MB); read `stickman_guide.md` & `PROOF.md` |
| **Blind 8-Row Quality Rater (All Engines)** | `./rater/` | `rate_prep.py` + `RATER_PROMPT.md` (supports `--lang en\|ar\|auto`) |
| **3D Hero Prop Modeler (`Sculta`)** | `npx -y sculta-3d` (external WASM CLI, ~0.8 MB, GPL-3.0-or-later) | Zero GPU, ~15–35 ms `.glb` + 4-view `.png` studio preview |
| **Shared Python Venv** | `./.venv/` (or shared `../rea-video/.venv/`) | `pip install -r requirements.txt` (`numpy, scipy, pillow, opencv-python-headless, soundfile, faster-whisper`) |
| **System Prerequisites** | `node` (18+), `ffmpeg`/`ffprobe`, Chrome/Chromium (Engine B), Blender 5.2 (Engines A/C) | Redirect `REMOTION_TMP`, `TEMP`, `TMP` to a spacious drive if system drive space is tight |

> **Security & Originality Guardrails:** Always create 100% original stories, characters, and voices; keep API keys in `.env` only (never commit keys or put them in reel folders); keep folder slugs alphanumeric/hyphenated (`YYYY-MM-DD-slug`). Also pair with `/my-past-experiments` (when installed) for battle-tested WebGL shader/luma/Kokoro guardrails.

---

## 2. Engine Selection Matrix (Pick or Combine the Best Pipeline)

| User Goal / Requirement | Recommended Engine | Why |
|---|---|---|
| **Flagship Studio-Grade 9:16 Short (Arabic or English) with original Layered Felt & Cardstock 3D Puppets, true EEVEE Next PBR lighting/god-rays, Motion Doctrine seams & 0% BGM Foley** | **Engine S — Studio v2 Hybrid (`engines/studio-v2/`)** *(Default Flagship)* | Run `studio_setup.py --install` once; pair `/openmontage` (`taste_profile.json` + `cast_rig.json`) + `/youtube-agent` (`hookscore.py` + `title.py`) + `/plan-critique` pre-flight -> render Dialect A/B/C 3D shots in Blender 5.x (`render_shots.py` all-intra MP4) -> finish with Remotion 4 + GSAP 3 Motion Doctrine (`Cut-the-Curve`, `Inserts.tsx`, `BilingualCaptions.tsx`) + `foley_mixer.py` (`0% BGM`, `-14.0 LUFS`) -> verify via `short_qa.py` & Blind Rater |
| **Full multi-shot historical/science story immediately without Blender, with screen-space ink + thin-lens DOF + color grade + procedural DSP audio** | **Engine B1 (`src/videos/<name>/`)** | Full `EffectComposer` (`InkPass -> LensBlur -> Bloom -> NEUTRAL -> GradeEffect`), `Pen` billboard casts/crowds, multi-shot `SHOTS`/`XFADE` |
| **Rigged 2D-card characters with Two-bone IK, non-sliding planted feet, cylinder-wrapped turning clothes, animated sea/cloth/ropes, & strict pre-render contact math** | **Engine B2 (`kit/` + `shorts/<name>/`)** | Copy `examples/pirate_ship/` -> `shorts/<name>/`; `skeleton.ts` IK + `applySiteLight` + `talk()` syllable mouths + `sea.ts`/`cloth.ts`/`rope.ts` + `checkers/` (`PASS/FAIL`) |
| **Maximum Quality Merged Hybrid (Recommended Power Combo)** | **Engine B1/B2 + `kit/` + `checkers/` + Audio + Sculta + Rater** | Mix `kit/sea.ts`, `kit/cloth.ts`, `kit/rope.ts`, `kit/character/*`, and `sculta-3d` `.glb` props inside `remotion-shorts` (`src/videos/` or `shorts/`); prep voice with `audio/kit/voice_prep.py` (user/AR voice) or `stickman-blender/kit/voice.py` (Kokoro EN); mix with `audio/kit/sound.py` (CC0 SFX) or Engine B DSP (`audio/`); gate BEFORE long render with `camera_check.ts` + `contacts.ts`, AFTER render with `short_qa.py` + `flaw_scan.py` (+ `hit_scan.py`), and final sign-off with **Blind 8-Row Rater**! |
| **Fast modern-world explainer (`street, office, bank, trading, datacenter, factory, store, rooftop, sea, desert`) with minimal code** | **Engine A (`blender-toon`)** *(requires Blender 5.2)* | Only 2 short Python files (`sets.py` + `story.py`), 10 ready sets, 17 SFX cues |
| **Custom stick-figure cast (13 hats, 8 hair styles, 13 extras, 13 expressions, 11 gestures, 9 comic gags) + procedural Blender sets + free offline Kokoro-82M voice** | **Engine C (`stickman-blender`)** *(requires Blender 4.2+/5.2 & Kokoro)* | Declarative `cast.json` + `script.json` + `scene.py` (`T.at("word")`), 6 lighting moods, auto-WPM Kokoro narrator, 2-pass `-14 LUFS` mastering & pop-in captions |
| **Pure lightweight 2D / Arabic kids educational / music beat-sync** | Pair or switch to `/2d-video`, `/lemo-opuscar`, `/librosa`, `/manim` | Faster on CPU when 3D sets are not required |

> **Cross-Kit Compatibility Note (`InkPass` vs `kit/character/`):** If you use `kit/character/build.ts` (`Character3`) inside an Engine B1 `EffectComposer` scene that runs `InkPass`, put the `kit/character/` group on layer `NOINK` (`obj.traverse(o => o.layers.enable(1))`) because `kit/character/` already draws its own ink shells (`inkMat`).

---

## 3. Viral Story Ideation, Fact-Checking, Production Sheet & Script Formula (Arabic & English)

### 3.1 Story Pitch-and-Score Rubric (When the User Asks for an Idea)
Pitch **8** candidate true history stories or "done wrong, wins by physics" fables and score each **1–5** on five criteria:
1. **Strange act or rule with a real reason** (looks crazy on the surface; mechanism is the payoff).
2. **Clear dramatic turn** (mocker laughs or warns until reality proves the point).
3. **High physical visualizability** (streets, bridges, ships, rooms, cracks, splashes beat abstract money/laws).
4. **Checkable real facts** (verifiable from reliable web/museum/university/encyclopedia sources).
5. **One-sentence punchline ending** (ideally returning to frame 0's framing for a clean loop).

**Mandatory Fact-Check Rule:** Verify every factual claim before scripting and save a claim-to-source table in `sources.md`. Cut any claim that cannot be backed.

### 3.2 Proven 7-Beat Script Formula (50–66 s, Voice Starts at 0.0–0.3 s, Zero Intro/Outro/CTA)
*(Read `./engines/remotion-shorts/references/kit/script.md` for the full 24-item G checklist and `production_sheet.md` for sentence-by-sentence planning.)*
1. **Hook (0–3 s, 10–15 words):** State the strange fact or paradox plainly (`"He + past-tense verb + object + absurd detail"`) — **no "Did you know?", no question, no "In this video"**.
2. **Pivot & Setup ("You see, ..." / "السر ببساطة..."):** Concrete numbers, stakes, visible action (`>= 60%` physical verbs).
3. **Doubt / Mocking Beat:** Onlookers laugh or dismiss it — include **0–4 short quoted character lines** (`<= 10 words` each, never a multi-line conversation, none after 72%).
4. **Time-Marked Escalation (3–5 beats):** Progressive beats + **false alarm** + **viewer's question aloud** (2–9 words like `"But why?"`) right before the mechanism.
5. **Climax / Big Exaggeration:** Physical breaking point or reversal (`stillness 6–15 f -> ignition 1–2 f -> hold 20–54 f -> anticlimax`), ground/sky reacting.
6. **Mechanism via Everyday Analogy:** Explain *why* in one concrete everyday picture (`"like a..."`, ideally cutaway/X-ray/macro).
7. **Callback Punchline & Loop:** End immediately on a concrete image/measurement (`0.10–0.45 s` after last word, zero outro/CTA), returning to frame 0's subject and framing when looping.

**Pacing & TTS-Clean Writing Rules:**
- **English:** `205–235 words` total (`198–238` max) at **`200–225 WPM` (~3.4–4.0 words/s)**, minimal pauses (`> 0.25 s` gaps `< 1 s` total).
- **Arabic:** `135–190 words` total at **`155–190 WPM` (~2.6–3.2 words/s)**, crisp spoken MSA or requested dialect.
- **TTS-safe punctuation:** Use **commas and full stops only** (avoid em-dashes, semicolons, and parentheses which confuse TTS rhythm). Spell spoken numbers out when needed ("seventy-four", while years like "1831" stay digits).
- **Show, don't duplicate:** Every sentence must give the scene something concrete to show; never narrate what is already obvious.
- **Visual beat sync:** Reactions, expression flips, prop pops, and camera kicks land **0–3 frames before their trigger word** (anchored to `words_<lang>.json` / `timing.json`).

### 3.3 The Four User Checkpoints & Living `RULES.md`
1. **Idea** (user picks from scored candidates) -> **2. Script + Voice** (user approves script & records/generates voice) -> **3. One Set Still** (approved at `540x960`/`1080` before animating) -> **4. Final Video**.
- **Notes become tests:** Whenever the user gives a revision note on a short, write it as a numbered rule in `<short>/RULES.md` and, wherever measurable, add a `PASS/FAIL` assertion in `<short>/checks.ts`. Never declare done on a `FAIL`.

---

## 4. Voice, Mastering, CC0 SFX & Viral Captions Standards (Cross-Engine)

### 4.1 Path A: User-Recorded or External Voice Prep (`audio/kit/voice_prep.py`)
When the user provides a recorded take (English, Arabic, or any language — e.g. `voice_en.mp3` / `voice_ar.wav`):
```powershell
$STUDIO = "$HOME\.gemini\config\skills\toon-video-studio"
$py     = "$STUDIO\.venv\Scripts\python.exe"              # macOS/Linux: "$STUDIO/.venv/bin/python"
& $py audio/kit/voice_prep.py take_en.mp3 --out voice_en.wav --lang en --text script_en.txt
# Outputs 48 kHz mono float WAV at -18 LUFS fixed gain (never per-take loudnorm!),
# trims >0.22s pauses with 4ms fades, optional WSOLA atempo speed-up (--wps 3.75),
# and extracts words_<lang>.json via faster-whisper word timestamps!
# For Arabic: pass --lang ar --model small --wps 2.9
```

### 4.2 Path B: Free Offline Multi-Voice Narrator (English — `Kokoro-82M`)
When producing English shorts without a recorded voice, Engine C's `./engines/stickman-blender/kit/voice.py` provides free offline TTS via `kokoro-onnx` (Apache-2.0, zero API keys):
- **Blended Narrator Voice:** `"am_liam+am_puck"` (50/50 lively male storyteller; supports weighted mixes like `"a:0.7+b:0.3"`).
- **Character Dialogue Voices:** Male (`bm_george`, `am_michael`, `am_fenrir`, `bm_lewis`), Female (`af_heart`, `bf_emma`, `af_bella`).
- **Auto-WPM Calibration:** Automatically adjusts narrator speed to land inside `200–225 WPM` (hard-capped at `<= 1.35x` so speech never sounds chipmunked; trim words instead if too long).
- **Dual-Pass Word Alignment:** Runs `faster-whisper` with `initial_prompt=text` vs `None` and picks the higher word-match alignment.

### 4.3 Sound Mixing & Mastering (`audio/kit/sound.py` vs Engine B DSP vs `finish.py`)
- **Option 1 — CC0 Sound Library + Frame-Exact Mixer (`audio/kit/`):**
  Index your CC0 SFX folder once (`sfxlib.py build-index my_sfx`), then mix voice (untouched) + `cues.json` (`{"f": 43, "sfx": "whoosh fast", "db": -9, "pan": -0.3}`) + ducked music (`-15` to `-20 LU`, `-8 dB` voice ducking) + optional ambience to `-14 LUFS / <= -1 dBTP`:
  ```powershell
  & $py audio/kit/sfxlib.py build-index my_sfx
  & $py audio/kit/sound.py --voice voice_en.wav --cues cues.json --sfx-lib my_sfx --music bed.mp3 --music-lu 20 --out mix_en.wav
  ```
- **Option 2 — Procedural Python DSP (Zero External Files):** Engine B1's `audio/<name>/mix.py` synthesizes custom Foley + score in Python (`numpy`/`scipy`).
- **Option 3 — FFmpeg 2-Pass Peak-Limited Linear Loudness Mastering (`./engines/stickman-blender/kit/finish.py`):** Always apply peak limiter (`alimiter=limit=0.3:attack=2:release=50:level=disabled`) + 2-pass `loudnorm=I=-14:TP=-1.5:LRA=11` + `aresample=48000` (`libx264 -pix_fmt yuv420p -movflags +faststart`, AAC `192k`).

### 4.4 Viral Captions Spec
- **Engine B2 (`examples/pirate_ship/`) / Engine A / Engine C:** Word-by-word or `1–3 words` (`<= 14–18 chars`), placed at **`69.5–70%` of frame height** (`y ~1344` on `1080x1920`), thick dark outline (`8–10 px`), crisp active-word pop (`1.08–1.14x`), never covering eyes/mouths (`67–75%` safe band). Render a **no-captions master** (`PirateShipNoCaptions` or `captions={false}`) before running `flaw_scan.py` (otherwise word changes count as pops), and reuse the clean video render across languages!
- *(For Arabic: bold Arabic sans like `Readex Pro` / `Cairo Black` / `Tajawal ExtraBold` with RTL shaping.)*

---

## 4.5 Engine S — Studio v2 Hybrid Playbook (`engines/studio-v2/`)

Use **Engine S (`engines/studio-v2/`)** as the flagship studio pipeline for original viral Shorts (Arabic & English) on Intel Arc / discrete GPUs:

1. **Pre-Production Gates:**
   - Score 5 opening hooks with `/youtube-agent` (`hookscore.py`) and pair-lint title + cover text (`title.py`).
   - Lock `taste_profile.json` (`/openmontage` `taste-direction.md`: `world_dialect` `dialect_a` default, `mood_preset` from `world_moods.py`, 3 dials) and `cast_rig.json` (Layered Felt & Heavy Cardstock 3D Puppet colors, stitched layers, hat/scarf, poses).
   - For complex multi-shot builds, validate the shot plan with `/plan-critique` before rendering.
2. **Bootstrap & Bilingual Signs:**
   ```powershell
   $V2 = "$HOME\.gemini\config\skills\toon-video-studio\engines\studio-v2"
   $PY = "$HOME\.gemini\config\skills\toon-video-studio\.venv\Scripts\python.exe"
   & $PY "$V2\blender\studio_setup.py" --install --out "<project>\studio_config.json" --init-fonts "<project>\editorial\public\fonts"
   & $PY "$V2\blender\diegetic_sign.py" --text "استوديو القصص" --lang ar --subtitle "STORY STUDIO" --style neon --out "<project>\assets\signs\sign_ar.png"
   ```
3. **Render 3D Worlds & Layered Felt Puppets (Blender 5.x EEVEE Next / optional Cycles hero):**
   ```powershell
   # Fast 540x960 hero stills first (never render blind!)
   & $BLENDER -b --factory-startup --python "$V2\blender\render_shots.py" -- "<project>" --stills auto --preview
   # Full 1080x1920 all-intra (-g 1, CRF 14) per-shot MP4s + editorial/public/timeline.json + shots_qa.json
   & $BLENDER -b --factory-startup --python "$V2\blender\render_shots.py" -- "<project>"
   ```
4. **Editorial Finishing (Remotion 4 + GSAP 3 + HyperFrames Motion Doctrine) & 0% BGM Tactile Foley:**
   - Copy `$V2\editorial\*` into `<project>\editorial\`, run `npm install` + `npx tsc --noEmit`.
   - Render `StudioV2Short` (Arabic RTL / English captions), `StudioV2ShortEN`, and `StudioV2NoCaptions` (clean master for `flaw_scan.py`).
   - Mix `0% BGM` living scene ambience + tactile paper/felt Foley + voice (`voice_prep.py` AR or Kokoro `am_liam+am_puck` EN) via `foley_mixer.py` (`-14.0 LUFS / <= -1.1 dBTP`), mux via FFmpeg, and pass `short_qa.py` (`shots_qa.json`) + Blind 8-Row Quality Rater.
   - *(Pure 2D/editorial shots without Blender clips may route directly to `/hyperframes` CLI.)*

---

## 5. Engine B1 Playbook — Classic Three.js + Remotion Look-Match (`engines/remotion-shorts/src/videos/`)

### 5.1 Architecture (`src/videos/<name>/`)
Copy `./engines/remotion-shorts/` into your project workspace, run `npm install`, then copy `src/videos/bridge/` to `src/videos/<name>/` and register `<Composition>` (`1080x1920`, `30 fps`) in `src/Root.tsx`:
- `story.ts` — `TOTAL`, `SHOTS` (`{id, a, b, light, crowd, tau}`), `XFADE`, `FLASH_AT`, `CAMS`, `KICKS`, `DOF`/`dofAt`, `FOREGROUND`.
- `lights.ts` + `shade.ts` + `grade.ts` — `LIGHTS`/`LOOK` presets (`day`, `golden`), `twoTone`/`untone`, `GradeEffect`.
- `paint.ts` + `build.ts` — Procedural Canvas2D HD textures with dark seams, buildings/sets, optional Kenney/Sculta GLBs (`public/<name>/kenney/*.glb`), sight-line camera ray culling.
- `world.ts` — 5-stop sky shader, horizon-matched fog, ground/water/props, `update(id, f, camera, scene)`, camera-relative sun frozen per shot.
- `toon.ts` + `cast.ts` + `cardshade.ts` — Canvas2D `Pen` API (`600x1000`, soles at `y = 975`), camera-facing billboard pool on `NOINK` layer, blinks, walk cycles, lit card shading (no emissive paste-on).
- `<Name>.tsx` + `ink.ts` + `lensblur.ts` — `EffectComposer` strictly in order:
  `InkPass -> LensBlur.pre -> LensBlur.main -> BloomEffect (thr 1.0, int 0.5, 6 levels, radius 0.6) -> ToneMappingEffect (NEUTRAL) -> GradeEffect` (`GrainEffect` **OFF**; see `/my-past-experiments` for `multisampling={0}` performance optimization on integrated GPUs).

### 5.2 Calibrated Visual Look Values & Traps
- **Daylight (`day`):** sun `az 75° / el 48°`, lit `[1.58, 1.50, 1.33]`, shade `[0.30, 0.29, 0.36]`, lift `[0.05, 0.06, 0.11]`, sky `#3e7fd2 -> #b8d0ec`, fog = horizon (`25 -> 300 m`), `uSat 1.08`, median luma `~0.57`.
- **Golden (`golden`):** backlit low sun `az 6° / el 7°`, key `#FFB36B × 1.5`, violet-blue shadow (`#444380`), sky `#ffc47c -> #8a6f8a`, peach fog past `50 m`, sun disc `#ffcf9e` + bloom.
- **Traps:** Swings = two ropes + wide plank + A-frame; props `> 2 m` from lens; unlit emissive signs; golden rim on inner head/torso only; raise camera (`~2.5 m`) near railings; keep `InkPass` strictly before `LensBlur`.
- **Multi-Agent Sandboxes:** `src/videos/<name>_{cam,world,mat,char,post}` merged via `scripts/bridge_merge.py`.

---

## 6. Engine B2 Playbook — Character-IK, Physical Sets & Checkers Kit (`engines/remotion-shorts/kit/` + `shorts/`)

Use Engine B2 whenever you want **articulated Two-Bone IK 2D-card characters**, **planted non-sliding feet**, **cylinder-wrapped turning clothes**, **light-following face shading**, **ocean/cloth/ropes/painted-wood shaders**, or **math-verified contact checks** (`examples/pirate_ship/` + `references/kit/`).

### 6.1 Setup & Structure (`shorts/<name>/` — Copy `examples/pirate_ship/`)
Inside your copied `remotion-shorts` workspace, run `npm install` and `npm run fetch-assets` once (downloads 6 CC0 Poly Haven files into `public/tex/` and `public/sky/`). Copy `examples/pirate_ship/` -> `shorts/<name>/` (same depth so `../../kit/` and `../../checkers/` resolve):
- `layout.ts` — **Single source of truth** for all world dimensions (`D_SCALE` m per head width `D`), object shapes, anchor marks, word timings, and pure camera function `cam(F)` (read by BOTH the scene and `checks.ts`!).
- `cast.ts` — Declarative `Style3` (`clothes` layers, `hat`, `hair`, `mark`, `hangings`, `coatTail`, `furCollar`, `hook`, `ponytail`, `earring`) + resting `Face`.
- `acting.ts` — Pure frame function `pose(F)` using `kit/character/motion.ts` (`stance()`, `stepWalk()`, `talk()` syllable mouths from `words_<lang>.json`, `blinkAt()`, `faceChange()`, `ramp()`, `mix3()`).
- `world.ts` / `lights.ts` / `props.ts` — Reusable `kit/` modules:
  - `kit/light.ts`: `palette()`, `mountLight()` (4096 PCF shadow fitted per frame with `L.fit(cam)`), `paintedSky()`, `setSky()` / `skyBlend()` (Poly Haven 2k HDRIs with sun-disc capped out of `scene.environment` so directional shadows stay crisp!), `contactShadow()`, `worldMat()`.
  - `kit/sea.ts`: `Sea` (4-wave groundswell mesh + shader with painted wave commas, foam capsules, and hull V-wakes; `sea.height(x,z,t)` + `sea.floatHull(...)`).
  - `kit/ink.ts`: `inkOutline(root, { width, min, max })` (smoothed-normal inverted-hull outlines).
  - `kit/cloth.ts`, `kit/rope.ts`, `kit/painted_wood.ts`, `kit/builder.ts`, `kit/materials.ts` (`pbrSet`, `roundedBox`).
- `checks.ts` — Pre-render geometry & camera math verification (`checkCamera` + `checkContacts` + `solvePose`).
- `<Name>.tsx` + `Root.tsx` + `index.ts` — Expose normal, `NoCaptions` (for `flaw_scan.py`), and `Skeleton` (`addSkeletonOverlay` / `setSkeletonDebug(true)`) compositions.

### 6.2 Commands Inside Your Copied `remotion-shorts` Workspace
```powershell
$STUDIO = "$HOME\.gemini\config\skills\toon-video-studio"
$py     = "$STUDIO\.venv\Scripts\python.exe"              # macOS/Linux: "$STUDIO/.venv/bin/python"
# Optional: set $env:REMOTION_TMP = "<spacious-drive>/remotion-tmp" if system drive space is low

# 1. Typecheck entire project (src/ + kit/ + examples/ + checkers/ + shorts/)
npx tsc --noEmit

# 2. Pre-render Camera & Physical Contact Gate (runs in ~1s, prints PASS/FAIL with exact numbers!)
npx esbuild shorts/<name>/checks.ts --bundle --platform=node --outfile=out/<name>_checks.cjs --log-level=error
if ($LASTEXITCODE -eq 0) { node out/<name>_checks.cjs }

# 3. Test still at 540x960 (--scale=0.5) & 10-frame render cost check BEFORE full render
npx remotion still shorts/<name>/index.ts <CompName> out/<name>/still_120.png --frame=120 --scale=0.5 --gl=angle --timeout=120000
# (For Engine B1: node scripts/bridge-stills.mjs out/<name>/s_ 60,180,450 0.5 <CompName>)

# 4. Measure 10 frames first; compute total ETA = (sec_for_10 / 10) * TOTAL_FRAMES * 1.3
npx remotion render shorts/<name>/index.ts <CompName>NoCaptions out/<name>/clean_test.mp4 --frames=0-9 --scale=0.5 --gl=angle --concurrency=2 --timeout=120000

# 5. Full render (1080x1920, 30 fps; remotion.config.ts auto-detects Chrome/Chromium)
npx remotion render shorts/<name>/index.ts <CompName> out/<name>/video.mp4 --crf=16 --gl=angle --concurrency=2 --timeout=120000

# 6. Mux audio explicitly (Remotion outputs a silent audio track)
ffmpeg -y -i out/<name>/video.mp4 -i out/<name>/mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest out/<name>/final.mp4

# 7. Post-Render QA Suite (Technical QA + Flicker/Pop Scan + Collision Scan + Blind Rater)
& $py scripts/short_qa.py out/<name>/final.mp4 out/<name>/qa out/<name>/shots.json
& $py checkers/flaw_scan.py out/<name>/clean.mp4 out/<name>/flaws --meta out/<name>/shots.json
# Optional if scene logs HIT lines:
node checkers/cam_dump.cjs out/<name>/camera.cjs --out out/<name>/cam.json
& $py checkers/hit_scan.py out/<name>/check.log --cam out/<name>/cam.json
# Mandatory Blind 8-Row Rater:
& $py "$STUDIO\rater\rate_prep.py" out/<name>/final.mp4 --lang en
```
> **Engine B2 Render Rules (`known_errors.md`):** Use `Math.floor` on frame/step array indices when retiming a second language (`canon(f)`); render one language at a time; start batched renders 5 frames early and trim the first 5 frames so Chrome tab warm-up lighting stays consistent; inspect stills at `f0`, right after cuts, mid-fast-moves, and the loop strip (last 12 frames + first 6).

---

## 7. Engine A Playbook — Blender 5.2 Modern Sets (`engines/blender-toon`)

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

## 8. Engine C Playbook — Stickman Procedural Blender + Kokoro TTS (`engines/stickman-blender`)

Bundled at `./engines/stickman-blender/` (`kit/` + `examples/smoke/` + `examples/bridge/` + `stickman_guide.md` + `PROOF.md`). Ideal when you want custom stick-figure characters with hats/expressions/gags inside procedural Blender sets with zero paid tools.

- **One-time setup (when user wants Blender + Kokoro):** Copy `./engines/stickman-blender/` into your project workspace and run `python kit/setup.py` (checks existing Python/Blender first; optionally fetches portable Blender 5.2, Kokoro-82M `~350 MB`, Whisper `base.en`, Nunito font, writes `kit/env.json`).
- **3 Authoring Files per Story (`<story>/`):**
  1. `script.json` — `{"title", "voice": "am_liam+am_puck", "speed": 1.22, "pause": 0.08, "lines": [{"text", "voice"?, "who"?}]}`
  2. `cast.json` — Declarative `chars`, `groups`, `crowd` supporting **13 hats** (`flat_cap bowler top_hat shako crown hard_hat police_cap chef beret helmet tricorn straw_hat headscarf`), **8 hairstyles**, **facial hair** (`mustache beard stubble`), **glasses**, **13 extras** (`buttons belt cross_straps vest tie bowtie apron lab_coat sash collar badge epaulettes dress stripes`), `height` (`1.0` adult / `0.72` child).
  3. `scene.py` (`from studio import *`) — Sets **1000 m apart** (`V(0,0,0), V(1000,0,0), ...`); outdoor sets include `terrain` + `house_row`/trees + foreground props + `scatter` + `mountains()` + `clouds()`; **6 looks** (`day golden dusk night overcast indoor`); `M(hex, kind)`; strict word timing `T.at("word", after=...)`; `char("name", at, face=1|-1)` verbs with **13 expressions**, **11 gestures**, **9 gags**; `shot(...)` with cut every `1.5–2.5 s` and continuous movement.
- **Commands:**
  ```powershell
  & $PY kit/chars.py story
  & $PY kit/voice.py story
  & $BLENDER -b --factory-startup --python kit/render.py -- story --stills auto
  & $BLENDER -b --factory-startup --python kit/render.py -- story --stills 2.1,7.5
  & $BLENDER -b --factory-startup --python kit/render.py -- story
  & $PY kit/finish.py story
  & $PY kit/check.py story
  ```
- **Known Engine C Quirks (from `PROOF.md`):** Keep `beard` subtle or skip at small phone scale; delete old frame JPGs in `story/frames/` before `--frames a-b` re-renders.

---

## 9. 3D Hero Prop & Asset Authoring with Sculta (`sculta-3d`)

Use **Sculta** (`wrong-nebula/sculta`, invoked via `npx -y sculta-3d`) whenever any Engine (B1, B2, A, or C) needs detailed, watertight **3D Hero Props or multi-part objects** (barrels, cannons, carts, boats, gears, antique clocks, lamps, arches, chests, furniture, machinery) in **~15–35 ms with zero GPU**.
- **Output folder:** Export `.glb` props into `public/<name>/props/<prop>.glb` (loaded via `GLTFLoader` + `staticFile("<name>/props/<prop>.glb")`, re-styled with `twoTone()`/`lam()` or `worldMat()`), or import into Blender with `bpy.ops.import_scene.gltf(filepath=...)`.
- **Syntax:** `part = primitive | op | op` (`#` comments; prefix temp cutters with `_tmp`; Z-up in `.sculta` auto-converts to Y-up `.glb`; pass `--scene` for multi-part props and `decimate(0.5)` to keep Three.js lightweight).
- **Windows PowerShell Gotcha (CRITICAL):** Never use `Set-Content -Encoding UTF8` (writes UTF-8 BOM `\uFEFF`, breaking Sculta). Always write `.sculta` files via `write_file` or `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))`.
```powershell
npx -y sculta-3d eval --strict --critique --scene `
  --out "public/<name>/props/hero.glb" `
  --render "out/<name>/hero_preview.png" `
  "out/<name>/hero.sculta"
```
Inspect `hero_preview.png` via `read_file` before importing `hero.glb`.

---

## 10. Multi-Stage QA & Cross-Engine Blind 8-Row Quality Rater Gate

### 10.1 Stage 1 — Pre-Render & Post-Render Code Checkers (`checkers/`)
1. **Before rendering (`shorts/<name>/checks.ts`):** `camera_check.ts` (`NaN`, `CUTS`, `STILL <= 8%`, `ROLL <= 18°`, `FIELD <= 112°`, `LOOP`) + `contacts.ts` (`TOUCH <= 1 cm` gap / `<= 3 mm` bite, `PLANTED` feet never floating/sliding, `CLEAR >= 3 cm` air). Must exit `0` (`RESULT: PASS`).
2. **After test/clean render (captions OFF):** `short_qa.py` + `flaw_scan.py` (with `--meta shots.json`) + `cam_dump.cjs` + `hit_scan.py` (if logging `HIT` lines). Inspect every flagged `flaw_XX.jpg` sheet; mark intended pops in `flaw_meta.json`.

### 10.2 Stage 2 — Mandatory Blind 8-Row Quality Rater (All Engines)
Run on **every** finished `final.mp4` from **any** engine (`remotion-shorts`, `shorts/`, `blender-toon`, or `stickman-blender`):
```powershell
$STUDIO = "$HOME\.gemini\config\skills\toon-video-studio"
$py     = "$STUDIO\.venv\Scripts\python.exe"
& $py "$STUDIO\rater\rate_prep.py" <path\to\final.mp4> --lang en
# Use --lang ar for Arabic videos or --lang auto
```
Run a blind evaluation (ideally via a fresh `research` subagent) using `./rater/RATER_PROMPT.md` across **8 rows (`/80`)**:
- **R1 Hook (first 1 s):** Frame 1 mid-action, camera moving, strange fact spoken by `0.3 s`.
- **R2 Story:** Verified arc with stakes, turn, mechanism, punchline ending (ideally looping into f0).
- **R3 Sets:** Full 3D worlds, saturated color, depth, zero render faults (each fault `-2 pts`).
- **R4 People:** Clean flat 2D cut-outs facing camera, distinct hats/outfits, expressions changing on key words, grounded shadows, zero sliding/floating feet or clipping hands.
- **R5 Motion:** Continuous camera moves, weighted animation, zero pop-ins or teleports.
- **R6 Captions:** If enabled, `1–3` words (`<= 14–18 chars`), `~70%` down, thick outline, synced, never covering faces *(if explicitly disabled, note N/A and evaluate out of 70 with `>= 53/70` bar)*.
- **R7 Voice & Sound:** Starts `<= 0.3 s`, ends within `<= 0.8–1.0 s` of video end, `-16 to -12 LUFS`, peak `<= -1 dBTP`, no silent gap `> 0.6 s`, clarity `>= 0.85`.
- **R8 Pacing:** New framing every `<= 3 s`, zero frozen stretches `> 1 s`, `54–70 s` sweet spot.
- **Pass Threshold:** **`GOOD` = `>= 60 / 80` AND every scored row `>= 7 / 10`.** If `WEAK`, fix Top 3 findings at the source (at most 2–3 focused rounds).

---

## 11. Standard Delivery Checklist
1. Story verified in `sources.md` (if historical/scientific), script + `production_sheet.md` approved.
2. Pre-render `checks.ts` (`camera_check` + `contacts`) prints `RESULT: PASS` (when using Engine B2 / `kit/`).
3. Stills inspected via `read_file` at `540x960` — including **first frame, right after cuts, mid-fast-moves, and loop strip**.
4. Final MP4 rendered & explicitly muxed (`-map 0:v:0 -map 1:a:0`) at `30 fps`, `-14` to `-15 LUFS`, true peak `<= -1 dBTP`.
5. Technical QA (`short_qa.py` / `check.py` + `flaw_scan.py`) AND Blind 8-Row Rater (`rate_prep.py` + `RATER_PROMPT.md`) pass `GOOD`.
6. Deliver final video path + `posting_pack.md` (title, 2-line caption, 3–5 hashtags, optional pinned dividing question). Never upload or publish automatically.

---

## 12. Bundled Documentation & References (Read On Demand)

| File | Purpose |
|---|---|
| [./rater/RATER_PROMPT.md](./rater/RATER_PROMPT.md) | Blind 8-Row Quality Rater rubric (80-point gate) |
| [./engines/remotion-shorts/references/kit/script.md](./engines/remotion-shorts/references/kit/script.md) | Script formula & 24-item G checklist |
| [./engines/remotion-shorts/references/kit/production_sheet.md](./engines/remotion-shorts/references/kit/production_sheet.md) | Sentence-by-sentence production sheet format |
| [./engines/remotion-shorts/references/kit/look_and_light.md](./engines/remotion-shorts/references/kit/look_and_light.md) | Measured LAB brightness, hue families, lighting & ink targets |
| [./engines/remotion-shorts/references/kit/character_sheet.md](./engines/remotion-shorts/references/kit/character_sheet.md) | Measured 2D card character proportions in head widths (`D`) |
| [./engines/remotion-shorts/references/kit/character_techniques.md](./engines/remotion-shorts/references/kit/character_techniques.md) | Light-following face shade, cylinder clothes, IK planted feet |
| [./engines/remotion-shorts/references/kit/acting_and_poses.md](./engines/remotion-shorts/references/kit/acting_and_poses.md) | Pose timing, faces, chain reactions, big exaggeration |
| [./engines/remotion-shorts/references/kit/camera_and_cuts.md](./engines/remotion-shorts/references/kit/camera_and_cuts.md) | Lens FOV, continuous drift, hook cuts, transitions, loop |
| [./engines/remotion-shorts/references/kit/sound_and_subtitles.md](./engines/remotion-shorts/references/kit/sound_and_subtitles.md) | `voice_prep`, `sfxlib`, `sound.py`, word-by-word captions, `flaw_scan`/`hit_scan` |
| [./engines/remotion-shorts/references/kit/known_errors.md](./engines/remotion-shorts/references/kit/known_errors.md) | Symptom -> cause -> fix troubleshooting table |
| [./engines/blender-toon/pipeline/toon/API.md](./engines/blender-toon/pipeline/toon/API.md) | Engine A full API (sets, poses, props, cameras, 17 SFX cues) |
| [./engines/blender-toon/docs/SETUP.md](./engines/blender-toon/docs/SETUP.md) | Engine A Blender 5.2 setup guide |
| [./engines/stickman-blender/stickman_guide.md](./engines/stickman-blender/stickman_guide.md) | Engine C complete authoring guide (cast, sets, timing, voice, mastering) |
| [./engines/stickman-blender/PROOF.md](./engines/stickman-blender/PROOF.md) | Engine C verified smoke checks & known quirks |
