# Toon Video Studio

Unified local production skill bundling **four** open-source animated short pipelines, **Sculta** zero-GPU 3D hero prop authoring, **Pre/Post Checkers & CC0 Audio Tools**, and a **Cross-Engine Blind 8-Row Quality Rater**:

1. **`engines/remotion-shorts/` — Engine B1 + Engine B2 (Three.js + Remotion + Character-IK & Checkers)** *(combines `mromidev/claude-animated-shorts` + `WinkLore/cartoon-shorts-kit`, MIT)*
   - Runs via Node.js + Chrome ANGLE WebGL + FFmpeg + Python — no Blender required.
   - **Engine B1 (`src/videos/`):** Multi-shot historical/scientific stories (`bridge/` template), `EffectComposer` (`InkPass` -> `LensBlur` DOF -> `Bloom` -> `GradeEffect`), Canvas2D `Pen` billboard casts/crowds, procedural music + Foley DSP (`audio/`), and frame-by-frame QA (`scripts/short_qa.py`).
   - **Engine B2 (`kit/` + `examples/pirate_ship/` + `shorts/`):** 3D-rigged 2D-card characters with **Two-bone IK** and **planted non-sliding feet**, cylinder-wrapped turning clothes, light-following face shading (`applySiteLight`), syllable-synced mouths (`talk()`), animated ocean/wakes (`sea.ts`), cloth/ropes/painted-wood (`cloth.ts`, `rope.ts`, `painted_wood.ts`), HDRI sky presets (`scripts/fetch_assets.mjs`), **pre-render math checkers** (`checkers/camera_check.ts`, `checkers/contacts.ts` printing `PASS/FAIL`), **post-render flicker/collision scanners** (`checkers/flaw_scan.py`, `checkers/hit_scan.py`, `checkers/cam_dump.cjs`), **voice prep & CC0 SFX mixer** (`audio/kit/`), and 9 measured production guides (`references/kit/`).
2. **`engines/blender-toon/` (Engine A — Blender 5.2 EEVEE + Python)** *(from `BetaVersionHQ/beta-version-toon-studio`, MIT)*
   - Fast 2-file modern explainers (`sets.py` + `story.py`) across 10 ready sets (`street`, `desert`, `rooftop`, `sea`, `bank`, `trading`, `datacenter`, `factory`, `store`, `room_set`) with 17 SFX cues.
3. **`engines/stickman-blender/` (Engine C — Custom Cast Procedural Blender + Kokoro-82M TTS)** *(from `stickman-whatif-studio`, MIT)*
   - Declarative custom casts (`cast.json`: 13 hats, 8 hair styles, 13 extras, 13 expressions, 11 gestures, 9 comic gags), procedural textured Blender sets, free offline multi-voice **Kokoro-82M** TTS (`kit/voice.py`), 2-pass peak-limited `-14 LUFS` mastering, viral 1–3 word pop-in captions (`kit/finish.py`), and caption-masked QC (`kit/check.py`).
   - Run `python kit/setup.py` to fetch optional portable Blender 5.2 + Kokoro-82M + Whisper base (~700 MB total).
4. **`rater/` (Cross-Engine Blind 8-Row Quality Rater)**
   - Works on **any** `final.mp4` from Engine A, B1, B2, or C (`rate_prep.py` supports `--lang en|ar|auto` + `RATER_PROMPT.md`, 80-point gate: `GOOD >= 60/80` and every row `>= 7/10`).
5. **`Sculta` (`npx -y sculta-3d` — Zero-GPU 3D Hero Prop Generator)** *(from `wrong-nebula/sculta`, GPL-3.0-or-later, invoked externally via `npx`)*
   - Generates watertight `.glb` props + 4-view studio previews in ~15–35 ms for import into Three.js (`GLTFLoader`) or Blender.

## Quick Setup (Run Once)

See the repository root `install.ps1` (Windows) or `install.sh` (macOS/Linux), or set up manually:

```powershell
# Python environment for DSP, Voice Prep, Checkers & Blind Rater:
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Engine B1/B2 (Remotion + Three.js): copy engines/remotion-shorts into your project workspace, then:
npm install
npm run fetch-assets          # downloads 6 Poly Haven CC0 files (rough_linen + 3 HDRIs) for Engine B2
npm run check:pirate          # runs camera & contact math checks (must print RESULT: PASS)
npm run still:pirate          # test still at 540x960 (Engine B2)
node scripts/bridge-stills.mjs out/bridge/test_ 60,180 0.5 BridgeShort   # Engine B1
```
