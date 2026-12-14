# Toon Video Studio

Unified local production skill bundling **three** open-source animated short pipelines, **Sculta** zero-GPU 3D hero prop authoring, and a **Cross-Engine Blind 8-Row Quality Rater**:

1. **`engines/remotion-shorts/` (Engine B — Three.js + Remotion + Python DSP)** *(from `mromidev/claude-animated-shorts`, MIT)*
   - Runs via Node.js + Chrome ANGLE WebGL + FFmpeg + Python — no Blender required.
   - Best for custom historical/scientific stories, custom 2D bean-head outfits (`toon.ts`), painted 3D worlds (`build.ts`/`paint.ts`), screen-space black ink outlines (`ink.ts`), thin-lens DOF (`lensblur.ts`), procedural music + Foley SFX (`audio/`), and frame-by-frame QA (`scripts/short_qa.py`).
2. **`engines/blender-toon/` (Engine A — Blender 5.2 EEVEE + Python)** *(from `BetaVersionHQ/beta-version-toon-studio`, MIT)*
   - Best for fast 2-file modern explainers (`sets.py` + `story.py`) across 10 ready sets (`street`, `desert`, `rooftop`, `sea`, `bank`, `trading`, `datacenter`, `factory`, `store`, `room_set`) with 17 SFX cues.
3. **`engines/stickman-blender/` (Engine C — Custom Cast Procedural Blender + Kokoro-82M TTS)** *(from `stickman-whatif-studio`, MIT)*
   - Adds declarative custom casts (`cast.json`: 13 hats, 8 hair styles, 13 extras, 13 expressions, 11 gestures, 9 comic gags), procedural textured Blender sets, free offline multi-voice **Kokoro-82M** TTS (`kit/voice.py`), 2-pass peak-limited `-14 LUFS` mastering, viral 1–3 word pop-in captions (`kit/finish.py`), and caption-masked QC (`kit/check.py`).
   - Run `python kit/setup.py` to fetch optional portable Blender 5.2 + Kokoro-82M + Whisper base (~700 MB total).
4. **`rater/` (Cross-Engine Blind 8-Row Quality Rater)**
   - Works on **any** `final.mp4` from Engine A, B, or C (`rate_prep.py` supports `--lang en|ar|auto` + `RATER_PROMPT.md`, 80-point gate: `GOOD >= 60/80` and every row `>= 7/10`).
5. **`Sculta` (`npx -y sculta-3d` — Zero-GPU 3D Hero Prop Generator)** *(from `wrong-nebula/sculta`, GPL-3.0-or-later, invoked externally via `npx`)*
   - Generates watertight `.glb` props + 4-view studio previews in ~15–35 ms for import into Three.js (`GLTFLoader`) or Blender.

## Quick Setup (Run Once)

See the repository root `install.ps1` (Windows) or `install.sh` (macOS/Linux), or set up manually:

```powershell
# Python environment for DSP, QA & Blind Rater:
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Engine B (Remotion + Three.js): copy engines/remotion-shorts into your project workspace, then:
npm install
node scripts/bridge-stills.mjs out/bridge/test_ 60,180 0.5 BridgeShort
```
