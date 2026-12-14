# Closed-Loop Measurement & Iterative Polish (`REVISIONS.md`)

This loop works on **ANY rendered video** — whether built with `style-short`'s Remotion+Three.js `kit/` (Mode B1) OR `/2d-video` + `/lemo-opuscar` + `/manim` (Mode B2), `/video-shotcraft` (Mode B3), `/toon-video-studio`, or `/openfilm` (Mode B4).

```powershell
$SKILLS = "$HOME\.gemini\config\skills"
$REA_S  = "$SKILLS\rea-video\scripts"
$PY     = "$SKILLS\rea-video\.venv\Scripts\python.exe"   # macOS/Linux: $HOME/.gemini/config/skills/rea-video/.venv/bin/python
```

---

## 1. One Round (Strict Scientific Loop)

1. **Render what changed:**
   - Fast layout/look changes -> stills (`scripts\stills.mjs` or engine frame preview) or a short frame range (`--from --to`).
   - Every few rounds (and before logging a milestone) -> **full-size (`1080x1920`), full-quality render WITH mixed audio**, so measurements come from the real final video.
2. **Measure ours with the EXACT same tool & settings as the reference:**
   Always create a **brand-new work folder** per measured render (`teardown\work\ours_r1`, `ours_r2`, ...) — never reuse a cached work folder!
   ```powershell
   & $PY -I "$REA_S\fetch.py" "<OUR_MIXED_MP4>" "<project>\teardown\work\ours_r1"
   & $PY -I "$REA_S\measure.py" "<project>\teardown\work\ours_r1" --stems on --model medium
   & $PY -I "$REA_S\listen.py" "<project>\teardown\work\ours_r1"
   ```
   - Always measure the **mixed** MP4 (silent renders return empty audio rows).
   - Compare against `STYLE.md`'s **range** across the reference videos — a value inside the range is **DONE** (don't over-optimize noise!).
3. **Look & Listen Directly (`read_file`):**
   - **KEEP Pile Visual Check:** Put our frame beside the reference frame at the same beat using `side.py` (at full size, or `--crop` for textures/outlines/captions) and inspect with `read_file`. Also check `hook_5s.jpg` (first 5 s frame-by-frame) and the contact sheet.
   - **YOURS Pile Visual Check:** Judge colors, cast, world, and typography strictly against the user's choices & reference images in `PILES.md` — **NEVER against the reference creator's look!**
   - **Direct Audio & Motion Ear/Eye Check (Antigravity Advantage):** Open our mixed MP4 (or clip) via `read_file` to judge voice naturalness, Arabic/English pronunciation, music feel, and real motion flow — NOT just numbers!
   - Also run `detail.py` (edge-pixel density above captions) and `cutspots.py` (find false cuts on fast camera moves/joins) when diagnosing visual density or cut-rate gaps.
4. **Name the SINGLE biggest gap** (what a real viewer notices first) in one concrete line.
5. **Fix ONLY that one gap** (so you know with certainty what moved the metric/look).
6. **Verify no regression:** Re-check brightness, blacks, and side-effects (any lighting/prop/ink change shifts brightness!). If a fix didn't move its target or hurt another dimension, **undo it** — never stack failed hacks.
7. **Log the round in `<project>/REVISIONS.md`** (gap, fix, visual/audio check path, before/after measured table on full renders).
8. **Score 6 Dimensions (out of 10)** every few rounds: **Look, Motion, Edit Pace, Captions, Sound, Story** — always printed next to the hard measured table so self-scores stay honest.

**Stop Condition:** Stop when the user's round/time budget is reached, OR all `KEEP` targets are inside range & visual/audio scores hit ≥ 9.0, OR scores plateau and the remaining gap cannot be closed in code (state plainly why!). If the user wants a multi-hour unattended run, recommend using **`/goal`**!

---

## 2. `REVISIONS.md` Format

```markdown
# <Film Title> — Revision Log

Reference: <channel / source(s)> (`teardown/`) | Identity: `PILES.md` (100% original story, cast, world, look).
Measured identically with `/rea-video` (`measure.py` + `listen.py`) + Antigravity multimodal review.

## Round 4: Hook opens too wide (14:10 – 14:22)
- **Gap (KEEP — Hook Framing):** Ref 1 0:00 opens tight medium on character + hero prop; ours opens full-body wide for 0.4 s.
- **Fix (`film.ts`, shot 1):** Start at `fov 38`, knees-up framing with prop centered in frame 0.
- **Verified:** `out/<name>/r4_hook.jpg` (first 2 s @ 10 fps side-by-side).

## Full Render `full2` (Rounds 1–4)
| Metric (KEEP Pile) | Reference Range | v1 | full2 | Status |
|---|---|---|---|---|
| Cuts / min | 10–18 | 29.4 | 15.2 | In range |
| Talking coverage (%) | 92–99% | 84% | 96% | In range |
| Bed under voice (dB) | -18 to -22 | -28.5 | -20.1 | In range |
| Caption words / chunk | 1–2 | 1 | 1 | Match |

## Scores Now (Agent Assessment — Always Pair With Table Above)
- Look (vs YOURS): 8.5/10 | Motion: 8.0/10 | Edit Pace: 9.0/10 | Captions: 9.0/10 | Sound: 8.5/10 | Story: 9.0/10
- **Open Gaps:** ...
- **For You To Judge (Human Ear/Taste/Cost):** ...
```

---

## 3. Rules That Save Hours (Learned From 132 Real Rounds)

- **Same meter, same stem, same flags:** Never mix meters (e.g., setting `bed_under` by LUFS while reference was measured by `measure.py`'s Demucs bed-under-voice).
- **Full size only:** Half-size renders exaggerate brightness and sharpness; never calibrate color or detail on `--scale 0.5`.
- **Check per-3-second sections (`look.py`), not just global averages:** An average can look fine while hiding a dark 9-second opening.
- **Protect the `YOURS` pile ruthlessly:** Never shift the user's palette, font, cast, world, or music mood back toward the reference just to chase a number.
- **Keep raw originals (`voice_orig.wav`, raw music):** Always save processed copies separately so any edit is reversible in 1 second.
- **Trust steady metrics, handle noisy ones with care:**
  - **Steady:** brightness, blacks, whites, saturation, cuts/min, shot lengths, camera-move share, caption words/hold/Y-pos, WPM, talking %, pauses, LUFS/dBTP.
  - **Noisy:** `cuts_at_word_start_pct` (shifts with music bed), `music_heard_pct` (trades off against `bed_under`), individual SFX labels (judge patterns + listen directly!).
- **Unattended guardrails:** Never exceed `1.15x` voice stretch, `±3 dB` voice EQ, or trigger paid API re-takes without user consent. Put those items in **"For You To Judge"** at the bottom of `REVISIONS.md` with exact cost estimates.
- **Log dead ends too:** Recording what was tried and reverted stops future rounds from wasting time retrying it.
