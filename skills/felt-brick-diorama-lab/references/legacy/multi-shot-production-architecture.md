# Multi-Shot Production & Export Architecture (v5.0)

This playbook documents `/felt-brick-diorama-lab`'s **multi-environment vertical studio pipeline**, combining:
- **v5.0 Visual Engine (100% Felt-on-Bricks Identity):** Adaptive **60/40 Hybrid Worlds** (`StrictBrickBuilder` glossy interlocking toy bricks `Overlaps: 0` + Sculta watertight `.glb` PBR hero assets + botanical foliage + rippled water + volumetric shafts + painted cloud skybox) + **3D Seamless Plush Felt Puppets** (`templates/plushFeltPuppet3D.js` with Zero-GC continuous bent cloth limbs & 6-point Nintendo/Animal Crossing cute faces, alongside legacy `templates/feltPuppet25D.js` for crowds/2.5D mode) + Nano Banana Look-Dev Reference + Side-by-Side Critic.
- **`/toon-video-studio` Production Backbone (Adopted Architecture & QA Gates):** Sentence-by-sentence `production_sheet.md`, native voice + `0%` BGM pure tactile Foley `-14.0/-14.5 LUFS` mastering, Sculta `.glb` asset authoring, zero-render `cameraCheck.js` (`STILL <= 8%`), per-shot active-actor `audit-overlap.js`, isolated all-intra renders (`shots/shot_XX.mp4`), **mandatory pre-stitch all-shots proof-sheet inspection**, Remotion 4 + GSAP `MotionSeam.tsx` editorial finishing, orphan-free `70%` captions, and `/toon-video-studio`'s `flaw_scan.py` (`0 real render faults — PASS`) + Blind 8-Row Quality Rater (`rate_prep.py` + `RATER_PROMPT.md`).

---

## 1. Six-Stage Decoupled Production Flow (v5.0)

1. **Voice, Foley & Production Sheet First (`R7 = 10/10` Formula):**
   - Generate crisp native-speed narration (`edge-tts` `RATE="+28%"`, `~208 WPM`, `0.00s` onset — OR `/toon-video-studio`'s `voice_prep.py` / offline Kokoro-82M `am_liam+am_puck`) -> extract exact word timestamps (`words.json`).
   - Design **0% BGM pure tactile Foley** + per-environment living natural ambient beds sidechain-ducked `-45%` under speech -> master to **`-14.5 LUFS`**, `0` silent gaps `> 0.4s`.
   - Write `production_sheet.md` (1 row per script beat) enforcing **3 scales per beat** (Wide/Full, Single-Actor Close-Up, Object Macro), **scale change before frame 40**, `<= 40%` straight push-ins (mix true 3D orbits, vertical cranes, 360° OTS shot/reverse-shot pairs, parallax reveals), and distinct scene-reactive lighting moods (`daylight_med`, `golden_harbor`, `dusk_harbor`, `torchlit_cave_chiaroscuro`, `crimson_dusk_silhouette`).
2. **Hero Asset Compilation (`Sculta`) + Pre-Render Mathematical Gates (`--audit-only`, `<1s`):**
   - Compile bespoke 40%-layer watertight hero `.glb` props with `templates/sculpt-assets.mjs` (`npx -y sculta-3d eval --strict --critique --scene`) and inspect 4-view preview PNGs before importing into `hybridAssetKit.js`.
   - `cameraCheck.js`: hard-fails if `stillPct > 8%`, `medianPx < 2.0 px/f` in any shot, `ROLL > 18°`, or `NaN`.
   - `audit-overlap.js`: runs per shot on **ONLY the active actors framed in that shot** (`[]` for pure object macro inserts, `[hero]` for solo close-ups, `[a, b, c]` for wide/group shots). Ensure all hidden hand props are collapsed (`scale.setScalar(0.0001)`).
   - `StrictBrickBuilder`: hard-fails if `gridOverlaps > 0`.
3. **Nano Banana + Multi-Environment Visual Proof Gate:**
   - Generate `9:16` Nano Banana look-dev references per primary biome -> render `--audit-only` hero stills across all environments (`Bokeh OFF` + `Bokeh ON` with calibrated `f/2.0` `BokehShader` aperture `0.0038`) -> verify side-by-side -> resolve all P0/P1 visual gaps BEFORE rendering video frames.
4. **Isolated Per-Shot Three.js Rendering (`templates/renderShots.mjs`):**
   - Stream each shot independently (`1080×1920 @ 30fps`) into FFmpeg as **all-intra H.264** (`-c:v libx264 -g 1 -crf 14 -pix_fmt yuv420p`) with `+4` frames `tail_pad_f` for transitions, writing `editorial/public/timeline.json` and orphan-free `1–3` word caption cues (`buildOrphanFreeCaptions`).
   - Supports comma-separated surgical patching (`node renderShots.mjs --only shot04,shot15,shot26`) in seconds!
5. **Mandatory Pre-Stitch All-Shots Visual Proof Sheet Gate (`all_shots_proof_sheet.png`):**
   - Automatically assemble a dynamic 7-column FFmpeg visual contact sheet showing mid-frames of EVERY shot in the film (`renderShots.mjs` does this automatically).
   - **Visually inspect EVERY tile BEFORE running Remotion 4!** Catching an overlapping prop, clipped beard/mouth, or lighting mismatch on the proof sheet saves 8–12 minutes per iteration.
6. **Editorial Compositing (`Remotion 4 + GSAP MotionSeam`) + `/toon-video-studio` Post-Render QA Gate:**
   - Stitch `shots/shot_XX.mp4` via `<OffthreadVideo>` + deterministic paused GSAP `MotionSeam.tsx` (`cut`, `cut_the_curve`, `zoom_through`, `inverse_zoom`, `micro_dissolve`), optional `Inserts.tsx`, and `BilingualCaptions.tsx` anchored at **`top: "70%"`** (always exporting a clean **`NoCaptions` master** first for `flaw_scan.py`!).
   - Mux audio explicitly (`-map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart`).
   - Run `/toon-video-studio`'s **`flaw_scan.py`** (mandatory **`0 real render faults — PASS`**) and **`rate_prep.py` + Blind 8-Row Quality Rater** (v4.0 verified floor `63/80`; v5.0 target **`75+/80 SHIP`** with every row `>= 8/10`).

---

## 2. How to Use `/toon-video-studio` Tools Inside `/felt-brick-diorama-lab`

`/felt-brick-diorama-lab` adopts `/toon-video-studio`'s proven **studio architecture, Sculta asset pipeline, audio standards, and QA checkers** while keeping **100% of the visual rendering inside our Three.js Hybrid 60/40 Brick + 3D Seamless Plush Felt engine** (no Blender scenes or flat 2D ink cards required).

Resolve `$TOON` to your installed `/toon-video-studio` skill directory (`$HOME\.gemini\config\skills\toon-video-studio`) and `$PY` to its Python venv (`$TOON\.venv\Scripts\python.exe`):

### A. Authoring Sculpted Watertight `.glb` Hero Props via Sculta (`sculta-3d`)
```powershell
# Single bespoke hero prop (writes .glb + 4-view studio PNG preview in ~25ms, zero GPU)
npx -y sculta-3d eval --strict --critique --scene `
  --out "public\models\hero_prop.glb" `
  --render "qa\asset_previews\hero_prop.png" `
  "sculta_src\hero_prop.sculta"

# Or batch-compile an entire biome's 40% organic prop library using our v5.0 harness:
node scripts/sculpt-assets.mjs
```
> **Windows UTF-8 Gotcha:** Never save `.sculta` files with PowerShell `Set-Content -Encoding UTF8` (adds UTF-8 BOM `\uFEFF` that breaks Sculta). Always write via Node `fs.writeFileSync(..., 'utf8')` or `write_file`.

### B. Voice Preparation & Offline Multi-Voice Narration (Optional Alternative to `edge-tts`)
```powershell
$TOON = "$HOME\.gemini\config\skills\toon-video-studio"
$PY   = "$TOON\.venv\Scripts\python.exe"

# Path 1 — Clean & time-align user-recorded Arabic/English voice (-18 LUFS + faster-whisper words.json):
& $PY "$TOON\engines\remotion-shorts\audio\kit\voice_prep.py" take.mp3 --out voice.wav --lang ar --model small --wps 2.9 --text script.txt

# Path 2 — Free offline English storyteller (Kokoro-82M am_liam+am_puck 50/50 blend):
& $PY "$TOON\engines\stickman-blender\kit\voice.py" "<project_story_dir>"
```

### C. Post-Render Flicker, Pop & Fault Scanner (`flaw_scan.py` — Run on `NoCaptions` Master!)
Always run `flaw_scan.py` on the **clean `NoCaptions` MP4** (so changing caption words are not flagged as visual pops):
```powershell
$TOON = "$HOME\.gemini\config\skills\toon-video-studio"
$PY   = "$TOON\.venv\Scripts\python.exe"

& $PY "$TOON\engines\remotion-shorts\checkers\flaw_scan.py" "out\master_no_captions.mp4" "out\flaws" --meta "editorial\public\shots.json"
```
- Inspect every flagged `out\flaws\flaw_XX.jpg` strip; verify **0 genuine render faults** (pop-ins, Z-fighting, camera teleports, clipping dust/props) before shipping.

### D. Blind 8-Row Quality Rater (`rate_prep.py` + `RATER_PROMPT.md`)
Extract neutral review strips, audio metrics, and transcript from the final captioned + muxed MP4:
```powershell
$TOON = "$HOME\.gemini\config\skills\toon-video-studio"
$PY   = "$TOON\.venv\Scripts\python.exe"

& $PY "$TOON\rater\rate_prep.py" "out\final_short.mp4" --lang en   # use --lang ar for Arabic, or --lang auto
```
Evaluate the generated `rate_prep` package strictly against `$TOON\rater\RATER_PROMPT.md` across all 8 rows (`R1 Hook`, `R2 Story`, `R3 Sets`, `R4 People`, `R5 Motion`, `R6 Captions`, `R7 Voice & Sound`, `R8 Pacing` — out of `80`).
- **v4.0 Verified Floor:** `63/80` (`flaw_scan: 0 PASS`).
- **v5.0 Target Bar:** **`75+/80 SHIP`** (every row `>= 8/10`) powered by our approved **60/40 Hybrid Worlds** (`R3 -> 9/10`) and **3D Seamless Plush Felt Puppets + Cute Faces** (`R4/R5 -> 9/10`). See [`v5-hybrid-and-plush-architecture.md`](./v5-hybrid-and-plush-architecture.md) and [`ali-baba-lessons-and-75plus-playbook.md`](./ali-baba-lessons-and-75plus-playbook.md) for full details.
