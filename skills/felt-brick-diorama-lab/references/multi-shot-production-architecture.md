# Multi-Shot Production & Export Architecture (v4.0)

This playbook upgrades `/felt-brick-diorama-lab` into a **multi-environment vertical studio pipeline** proven on our official v4.0 benchmark (*Ali Baba & The Forty Thieves `v7`*: **`63/80`**, 4 lighting-contrasted 3D environments, `29` isolated all-intra shots, `0%` still frames, `0` grid overlaps, `10/10` audio, `9/10` captions, **`flaw_scan: 0 real render faults — PASS`**):
- **100% Felt-on-Bricks Visual Identity:** Three.js `StrictBrickBuilder` (`Overlaps: 0`) glossy toy-brick floors/studs + per-set matte organic masonry/plaster walls + matte 2.5D layered mottled wool-felt puppets (heroes & cohesive felt crowds) + Nano Banana Reference + Side-by-Side Critic.
- **Multi-Environment Studio Architecture:** Sentence-by-sentence `production_sheet.md` spanning **3–4 distinct lighting moods**, zero-render `cameraCheck.js` (`STILL <= 8%`), per-shot active-actor `audit-overlap.js` (with hidden-prop `Box3` collapse), isolated all-intra renders (`shots/shot_XX.mp4`), **mandatory pre-stitch all-shots proof-sheet inspection**, Remotion 4 + GSAP `MotionSeam.tsx` editorial finishing, orphan-free `70%` captions, `0%` BGM pure tactile Foley `-14.5 LUFS` audio, and post-render `flaw_scan` + Blind 8-Row Quality Rater.

---

## 1. Six-Stage Decoupled Production Flow (v4.0)

1. **Voice, Foley & Production Sheet First (`R7 = 10/10` Formula):**
   - Generate crisp native-speed narration (`edge-tts` `RATE="+28%"`, `~208 WPM`, zero `atempo` distortion, 4-retry backoff, `0.00s` onset) -> extract exact word timestamps (`words.json`).
   - Design **0% BGM pure tactile Foley** + per-environment living natural ambient beds sidechain-ducked `-45%` under speech -> master to **`-14.5 LUFS`**, `0` silent gaps `> 0.4s`.
   - Write `production_sheet.md` (1 row per script beat) enforcing **3 scales per beat** (Wide/Full, Single-Actor Close-Up, Object Macro), **scale change before frame 40**, `<= 40%` straight push-ins (mix orbits, cranes, OTS, parallax reveals), and distinct per-set lighting moods (`daylight`, `golden`, `torchlit_cave_chiaroscuro`, `crimson_dusk_silhouette`) toggled cleanly via exposed `hemiLight`, `fillLight`, `rimLight`, and `bloomPass`.
2. **Pre-Render Mathematical Gates (`--audit-only`, `<1s`):**
   - `cameraCheck.js`: hard-fails if `stillPct > 8%`, `medianPx < 2.0 px/f` in any shot, `ROLL > 18°`, or `NaN`.
   - `audit-overlap.js`: runs per shot on **ONLY the active actors framed in that shot** (`[]` for pure object macro inserts, `[hero]` for solo close-ups, `[a, b, c]` for wide/group shots). Ensure all hidden hand props are scaled to `0.0001` (`feltPuppet25D.js` `attachHandProp`) so `Box3.setFromObject` never fires phantom `EDGE_CLIPPED`/`CHARACTER_OVERLAP`.
   - `StrictBrickBuilder`: hard-fails if `gridOverlaps > 0`.
3. **Nano Banana + Multi-Environment Critic Gate:**
   - Generate `9:16` Nano Banana look-dev references per primary biome -> render `--audit-only` hero stills across all environments (`Bokeh OFF` + `Bokeh ON` with calibrated `f/2.0` `BokehShader` aperture `0.0038`) -> compare side-by-side via Critic -> resolve all P0/P1 visual gaps BEFORE rendering video frames.
4. **Isolated Per-Shot Three.js Rendering (`templates/renderShots.mjs`):**
   - Stream each shot independently (`1080×1920 @ 30fps`) into FFmpeg as **all-intra H.264** (`-c:v libx264 -g 1 -crf 14 -pix_fmt yuv420p`) with `+4` frames `tail_pad_f` for transitions, writing `editorial/public/timeline.json` and orphan-free `1–3` word caption cues (`buildOrphanFreeCaptions`).
   - Supports comma-separated surgical patching (`node renderShots.mjs --only shot04,shot15,shot26`) in seconds!
5. **Mandatory Pre-Stitch All-Shots Visual Proof Sheet Gate (`all_shots_proof_sheet.png`):**
   - Automatically assemble a dynamic 7-column FFmpeg visual contact sheet showing mid-frames of EVERY shot in the film (`renderShots.mjs` does this automatically after rendering).
   - **Visually inspect EVERY tile BEFORE running Remotion 4!** Catching a foreground pillar overlapping a face, an opaque dust puff obscuring an actor, or a lighting hotspot on the proof sheet saves 8–12 minutes per iteration.
6. **Editorial Compositing (`Remotion 4 + GSAP MotionSeam`) + Post-Render QA Gate:**
   - Stitch `shots/shot_XX.mp4` via `<OffthreadVideo>` + deterministic paused GSAP `MotionSeam.tsx` (`cut`, `cut_the_curve`, `zoom_through`, `inverse_zoom`, `micro_dissolve`), optional `Inserts.tsx`, and `BilingualCaptions.tsx` anchored at **`top: "70%"`** (always exporting a clean `NoCaptions` master first!).
   - Mux audio explicitly (`-map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart`).
   - Run `flaw_scan.py` (mandatory **`0 real render faults — PASS`**) and `rate_prep.py` + Blind 8-Row Quality Rater (v4.0 verified floor `63/80`; v5.0 target **`75+/80 SHIP`** with every row `>= 8/10`). See [`ali-baba-lessons-and-75plus-playbook.md`](./ali-baba-lessons-and-75plus-playbook.md) for the exact 10 solved traps and `v5.0` roadmap.
