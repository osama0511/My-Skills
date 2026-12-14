---
name: style-short
description: >-
  End-to-end Antigravity video reverse-engineering, intelligent planning, and custom-style recreation
  studio. Give it 1 video or 3-5 videos from any channel (YouTube, Reels, TikTok, X, or local file)
  plus your own idea/style: it deeply analyzes the video(s) via /rea-video (hard numbers, pacing map,
  animation strips, AST+CLAP audio, 11-class production taxonomy, multi-video STEADY vs VARIES style
  comparison, and direct multimodal sight & Arabic/English hearing), creates an intelligent director
  plan (STYLE.md + Two-Piles PILES.md keeping load-bearing mechanics while replacing 100% of identity
  with YOURS + brand clash check + validated original script + PRODUCTION_PLAN.md), and then produces
  EITHER a complete Custom-Style Production Blueprint (MY_STYLE_BLUEPRINT.md) OR a full code-rendered
  video with closed-loop measurement QA (REVISIONS.md) using the best local engine (built-in Remotion 4
  + Three.js 3D kit, /2d-video + /lemo-opuscar + /manim, /toon-video-studio, /video-shotcraft, or
  /openfilm). Use via /style-short or whenever the user wants to reverse-engineer a video, plan all
  critical rules, and build a video or blueprint in their own style ("أحولها بالستايل الخاص فيني",
  "in the style of", "recreate in my style", "run the overnight loop").
---

# style-short — Reverse-Engineer -> Smart Plan -> Video or Blueprint in YOUR Style (`/style-short`)

Take **any video** (or **3–5 videos from a channel**) -> dissect every load-bearing mechanic -> build an **intelligent director plan** noting every rule, trap, and brand clash -> produce either a **ready-to-execute Blueprint (`MY_STYLE_BLUEPRINT.md`)** OR a **full code-rendered video improved in closed-loop QA rounds (`REVISIONS.md`)** — **100% in the user's own style**.

> **Core Ethic — Learn the Style, Never Copy the Video:** Structure, hook timing, beat map, pacing, camera grammar, caption rhythm, and mix balance belong in the **`KEEP` pile**. Characters, host, world, colors, fonts, music, voice, story, and every single word belong in the **`YOURS` pile**. Zero third-party footage, logos, characters, music, or lines ever enter the output.

> **Language Rule:** Reply and write `STYLE.md`, `PILES.md`, `PRODUCTION_PLAN.md`, `MY_STYLE_BLUEPRINT.md`, and scripts in the **user's language** (Arabic when the user writes in Arabic; English when in English).

---

## 0. Portable Paths, Runtimes & Guardrails (Windows PowerShell & macOS/Linux)

Resolve `$SKILL_DIR` to the directory containing this `SKILL.md` and `$REA_DIR` to the sibling `rea-video` skill directory (default global install: `~/.gemini/config/skills/`).

**Windows (PowerShell):**
```powershell
$SKILLS_ROOT = "$HOME\.gemini\config\skills"                 # Or "<repo>\skills" / plugin skills dir
$REA_DIR     = "$SKILLS_ROOT\rea-video"
$REA_S       = "$REA_DIR\scripts"
$PY          = "$REA_DIR\.venv\Scripts\python.exe"           # Shared Python venv for ALL scripts (always -I)
$SKILL_DIR   = "$SKILLS_ROOT\style-short"
$KIT_SRC     = "$SKILL_DIR\kit"                              # Clean Remotion 4 + Three.js starter kit (NEVER edit/npm-install here!)
```

**macOS / Linux (Bash/Zsh):**
```bash
SKILLS_ROOT="${SKILLS_ROOT:-$HOME/.gemini/config/skills}"
REA_DIR="$SKILLS_ROOT/rea-video"
REA_S="$REA_DIR/scripts"
PY="$REA_DIR/.venv/bin/python"
SKILL_DIR="$SKILLS_ROOT/style-short"
KIT_SRC="$SKILL_DIR/kit"
```

- **Disk Guard for Remotion / Video Renders:** Remotion bundles and temporary frames can consume several GB. If your system drive is tight on space, redirect temp files to a drive with plenty of free space before rendering:
  ```powershell
  # Optional: point to a larger drive (e.g. D:\remotion-tmp) when system drive space is low
  $TMP_DIR = if ($env:REMOTION_TMP) { $env:REMOTION_TMP } else { Join-Path ([System.IO.Path]::GetTempPath()) "remotion-tmp" }
  New-Item -ItemType Directory -Force $TMP_DIR | Out-Null
  $env:REMOTION_TMP = $env:TEMP = $env:TMP = $TMP_DIR
  ```
- **Zero-Surprise Cost Gate:** Local pipelines (recording + `words.py`, Kokoro-82M EN TTS, CC0/DSP audio, `reverse-video` measurements, code rendering) are **100% free**. If ElevenLabs (`ELEVENLABS_API_KEY` or `<project>\.env`) is requested, **always quote estimated credits and wait for explicit YES before every API call**, then report actual credits used (`./references/sound.md`).
- **Project Folder Rule:** Create a clean project folder in the user's active workspace or `~/.gemini/antigravity/scratch/<project-slug>` — **never** inside `~/.gemini/config/skills/`.

---

## 1. End-to-End 4-Phase Director Pipeline

### Phase 1 — Deep Multi-Layer Reverse Engineering (Powered by `/rea-video`)

1. **Collect inputs:** 1 video URL/file (works great — state honestly that 1 video mixes style & topic) OR **3–5 videos from a channel** (ideal — separates `STEADY` creator style from `VARIES` per-topic choices).
2. **Run quantitative + audio measurement into `<project>\teardown\work\`:**
   ```powershell
   # Per video (use work\<id> for multiple videos)
   & $PY -I "$REA_S\fetch.py" "<URL_OR_FILE>" "<project>\teardown\work\<id>"
   & $PY -I "$REA_S\measure.py" "<project>\teardown\work\<id>" --stems auto --model medium   # Add --lang ar or --lang en if known
   & $PY -I "$REA_S\listen.py" "<project>\teardown\work\<id>"
   ```
   - If **3–5 videos**, run multi-video style comparison:
     ```powershell
     & $PY -I "$REA_S\compare.py" "<project>\teardown\work\<id1>" "<project>\teardown\work\<id2>" "<project>\teardown\work\<id3>" --out "<project>\teardown\compare.md"
     ```
   - Run `$PY -I "$REA_S\strips.py"` on key transitions, caption pops, zooms, and SFX hits.
   - If production class provenance (Live Action vs AI vs 3D vs 2D vs Code vs Screen Capture) needs deeper forensic proof, also run `rea-video --lang en decompose` (`/rea-video` Step 3).
3. **Inspect with eyes AND ears (`read_file` — Antigravity Advantage!):**
   - Read `summary.md`, `transcript.txt`, `onscreen_text.txt`, and `compare.md` (read all warnings!).
   - Open `img\pacing_map.png`, `img\hook_5s.jpg`, `img\shots_*.jpg`, `img\text_crops.jpg`, `img\palette.jpg`, and motion strips via `read_file`.
   - Open `video.mp4` (and/or Demucs audio stems) via `read_file` to **hear the real voice (especially Arabic dialects/MSA), delivery energy, music feel, and lighting/camera nuance directly**.
4. **Write `<project>\STYLE.md`** (and `<project>\teardown\style.json`): every load-bearing rule tagged `(measured)`, `(heard)`, `(seen m:ss)`, or `(inferred)` (`./references/smart-plan.md` Section 1).

---

### Phase 2 — Intelligent Director Plan & Two-Piles Architecture (`PILES.md` + `PRODUCTION_PLAN.md`)

**Read `./references/smart-plan.md`, `./references/yours.md`, and `./references/story.md` before this phase.**

1. **Brand Memory & Clash Check:** Check `brand/about_me/`, `brand/style.md`, `brand/hook_rubric.md`, `brand/outro.txt` inside the user's current workspace if present. Pre-fill known user preferences and explicitly flag any clashes with the reference style (the user's brand rules always win!).
2. **Present the Top 5 Load-Bearing Mechanics + Two Piles (`KEEP` vs `YOURS`):**
   - **`KEEP`:** Hook timing & 4-layer mechanics, story beat map, WPM & talking %, cut rhythm & camera energy, caption cadence & safe zones, mix balance (`bed_under`, SFX rate), visual finish bar.
   - **`YOURS`:** Topic/story, characters/host, world & visual medium, color palette (or reference images), Arabic/English open fonts, music mood (or pure Foley / no music), voice & language.
3. **Concise Creative Interview (Ask ONLY what isn't known):**
   - Topic / idea (or offer 3 scored ideas tailored to the beat map).
   - Missing `YOURS` items (for any blank, suggest **3 distinct options clearly unlike the reference** — never fill `YOURS` from the reference!).
   - **Deliverable Choice:**
     - **Mode A — Custom-Style Production Blueprint (`MY_STYLE_BLUEPRINT.md`)** *(works for ANY medium: live action, Veo/Kling/Seedance AI video, CapCut/Premiere/Resolve, or team handoff)*.
     - **Mode B — Full Code-Rendered Video + Closed-Loop QA** *(smartly routed via the Engine Selection Matrix in `./references/smart-plan.md`: built-in Remotion 4 + Three.js 3D `kit/`, `/toon-video-studio`, `/2d-video` + `/lemo-opuscar` + `/manim` + `/librosa` for fast CPU 2D & Arabic, `/video-shotcraft`, or `/openfilm`)*.
   - **Honest Fit Disclosure:** State upfront if the chosen code engine cannot match a visual trait (e.g., photoreal humans or soft 3D Pixar characters in a flat-2D-cast kit) or if WebGL 3D rendering will be heavy on the user's GPU.
4. **Write Original Script + `<project>\PILES.md` + `<project>\PRODUCTION_PLAN.md`:**
   - Write the original script to the exact Beat Map, word budget (calibrated for EN or AR WPM), and ending form; fact-check real claims; validate with `$KIT_SRC\scripts\script_check.py <script.md> --short`.
   - Include a concrete **Critical Checklist & Pitfalls to Avoid** in `PRODUCTION_PLAN.md`.
   - **STOP AND WAIT FOR USER APPROVAL** before generating final production code, rendering, or calling any paid API!

---

### Phase 3 — Execute Deliverable in YOUR Style

#### Mode A — Custom-Style Production Blueprint (`<project>\MY_STYLE_BLUEPRINT.md`)
Write **`<project>\MY_STYLE_BLUEPRINT.md`** strictly following `./templates/MY_STYLE_BLUEPRINT_TEMPLATE.md` (zero generic filler, every timestamp and metric tied to `STYLE.md` & `PILES.md`), accompanied by `style.json`, `PILES.md`, and `PRODUCTION_PLAN.md`:
- Complete validated original script (clean recording copy + 0–5 s 4-layer Hook breakdown).
- Full Shot-by-Shot Master Table in YOUR style (visuals, camera, lighting, palette, dialogue, captions, SFX).
- Practical Execution Kit matched to the user's real workflow (Character/World Bible, CapCut/Premiere/Resolve/Remotion numeric settings, Keyframe + Video AI prompts OR live-action lighting/lens shooting plan, TTS/Suno/SFX blueprint).

#### Mode B — Full Code-Rendered Video (Version 1)
- **Mode B1 — Built-in 3D Remotion + Three.js `kit/`** (read `./references/engine.md` & `./references/sound.md`):
  1. Copy `$KIT_SRC` into `<project>` (excluding `node_modules`, `out`, `work`, `__pycache__`), run `npm install`, `npm run typecheck`, configure `REMOTION_TMP` if needed, and smoke-render `node scripts\stills.mjs 450 --id Mill` + check `out\stills\f0450.png` with `read_file`.
  2. Prepare voice (`words.py` on user's recording / Kokoro-82M, OR approved `voice.py` -> `tighten.py` check + direct `read_file` ear check!).
  3. Copy `src\films\starter` -> `src\films\<name>`, register in `src\films\index.ts`, anchor every timing to `W` (`at('<word>')`), build `world.ts` + original `Actor` cast + `looks.ts` + joined camera moves (`joinAt`) from `PILES.md`, configure captions (`KEEP` timing + `YOURS` font/colors, RTL if Arabic), add music & word-anchored SFX in `sound.json`.
  4. Render full-size v1 + mix (`-14 LUFS`, `-1.0 dBTP`), keeping `v1_mix.mp4` as the baseline!
- **Mode B2 / B3 / B4 — Pure 2D, Product Promo, Toon Studio, or OpenFilm:**
  - Read and invoke the matched skill (`/toon-video-studio`, `/2d-video` + `/lemo-opuscar` + `/manim` + `/librosa`, `/video-shotcraft`, or `/openfilm`), passing `STYLE.md`, `PILES.md`, `PRODUCTION_PLAN.md`, and the approved script as the strict production spec, and save the rendered mixed output as `<project>\out\v1_mix.mp4`!

Show the user Version 1 beside the reference (or `PILES.md`) with honest initial gaps before starting the polish loop.

---

### Phase 4 — Closed-Loop Measure, Watch/Listen & Polish (`REVISIONS.md`)

**Read `./references/loop.md` before running polish rounds.** (Works on ANY Mode B engine's MP4!)

1. **Measure identically:** Copy our mixed MP4 into a **fresh** work folder (`<project>\teardown\work\ours_rN`) and run `$PY -I "$REA_S\fetch.py"`, `measure.py --stems on`, and `listen.py`.
2. **Inspect frames & listen directly (`read_file`):**
   - Compare key beats side-by-side (`scripts\side.py`), check edge detail (`detail.py`), check false cuts (`cutspots.py`), check per-3s brightness (`look.py`), AND **watch/listen to our mixed MP4 via `read_file`**!
3. **Fix ONE biggest gap per round** in the **`KEEP` pile** while strictly **protecting the `YOURS` pile** (never drift user colors/cast/world/fonts/music back toward the reference!). Revert any fix that fails to improve its target.
4. **Log every round** in `<project>\REVISIONS.md` with before/after numbers, 6-dimension scores (Look, Motion, Pace, Captions, Sound, Story), and a **"For You To Judge"** list (human ear/taste/cost decisions).
5. **Loop duration:** Ask how many rounds or how long to iterate (for a long unattended overnight run, suggest the user invoke **`/goal`**!).
6. **Final Hand-Back:** Deliver clickable links to the final video (`final_mix.mp4`) beside `v1_mix.mp4` (or `MY_STYLE_BLUEPRINT.md` in Mode A), `REVISIONS.md`, `STYLE.md`, `PILES.md`, `PRODUCTION_PLAN.md`, honest remaining gaps, and items for the user to judge by ear/eye.

---

## 2. Non-Negotiable Rules

1. **Never skip the Smart Plan & Approval Gate** before writing production code, rendering, or spending credits.
2. **Strict Two-Piles Wall:** `KEEP` targets match the reference range; `YOURS` items match ONLY the user's identity and NEVER drift back toward the reference.
3. **Same meter, full size, fresh work folder:** Always measure mixed full-size renders with `/rea-video` into a brand-new work folder.
4. **Eyes & ears always verify numbers:** Never ship audio stretched past `1.15x` or EQ'd past `±3 dB` without listening (`read_file`) AND getting user approval; keep raw originals (`voice_orig.wav`, raw music) intact.
5. **Respect hardware & honest limits:** Redirect `REMOTION_TMP` to a spacious drive if system disk space is tight, prefer lightweight 2D engines for 2D/Arabic styles, and disclose engine limits upfront.

---

## 3. Reference Manuals & Templates (Read On Demand)

| File | When to Read |
|---|---|
| [./references/smart-plan.md](./references/smart-plan.md) | Phase 1–2: distilling `STYLE.md`, brand clash check, multi-engine router, `PRODUCTION_PLAN.md` |
| [./references/yours.md](./references/yours.md) | Phase 2: Two-Piles (`PILES.md`) interview & rebuilding a finished film in a new look |
| [./references/story.md](./references/story.md) | Phase 2: beat map -> original EN/AR script, fact-check, `script_check.py` lint |
| [./templates/MY_STYLE_BLUEPRINT_TEMPLATE.md](./templates/MY_STYLE_BLUEPRINT_TEMPLATE.md) | Phase 3 (Mode A): full Custom-Style Production Blueprint deliverable |
| [./references/engine.md](./references/engine.md) | Phase 3 (Mode B1): Remotion 4 + Three.js `kit/` setup, traps & rendering |
| [./references/sound.md](./references/sound.md) | Phase 3 (Mode B): voice recording / Kokoro / ElevenLabs, tightening, music, SFX & `-14 LUFS` mix |
| [./references/loop.md](./references/loop.md) | Phase 4: closed-loop measurement, `REVISIONS.md`, steady vs noisy metrics, unattended guardrails |
