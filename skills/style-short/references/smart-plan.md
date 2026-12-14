# Intelligent Director Plan & Multi-Engine Router

After `/rea-video` finishes measuring and inspecting the reference video(s), **never jump straight into writing code or prompts.** First think like a Creative Director: understand *why* the video holds attention, separate universal mechanics from creator identity, check the user's brand & hardware, choose the right delivery mode, and present a crystal-clear plan for approval.

---

## 1. Distill the Reference Into `<project>/STYLE.md`

Combine the hard numbers from `measures.json` / `compare.md` (`STEADY` rows for 3–5 videos), `listen.json`, `strips.py`, `rea-video` taxonomy, and your direct multimodal inspection (`read_file`) into a concise target sheet. Tag every target `(measured)`, `(heard)`, `(seen m:ss)`, or `(inferred)`:

1. **Production Verdict & Visual Grammar:** Live action / AI video / 3D cartoon / 2D motion graphics / screen capture / mixed; shot taxonomy & time share.
2. **Hook Architecture (0–5 s):** All 4 layers (Verbal, Visual, Audio, On-Screen Text), first-word timestamp, words in first 3 s, first cut timestamp, scroll-stop trigger, and promise/open loop.
3. **Story Shape & Retention Engine:** Archetype, beat map with timestamps, where the turn/payoff lands, re-hook cadence, ending form (statement / twist / loop / CTA), WPM *while talking*, talking coverage %, and word budget.
4. **Pacing & Editing:** Cuts/min (overall + by quarter), shot-length spread (mean/median/p10/p90), cut types (new / jump / punch-in scale / transition), transition durations in frames, cuts-on-word-start %.
5. **Camera & Composition:** Camera style (locked / handheld / gimbal / flying 3D / screen zoom), push-in rate, snap zooms, face size & eyeline %, vertical `9:16` safe zones.
6. **Motion Graphics & Captions:** Animated elements (entrance, frames @ fps, easing/overshoot, hold, exit), caption words/chunk, hold time, lead/lag vs voice, Y-position %, height %, case, font family match, highlight rule.
7. **Lighting, Color & Texture:** Key/Fill/Rim/Practical lighting, brightness, black floor, saturation, warmth, Lab palette roles, light vs dark frame share, edge-pixel detail (`detail.py` if video rendering).
8. **Sound & Mix:** Voice character & tone, music bed presence/genre/mood/BPM, bed-under-voice dB, SFX count/min & placement triggers, master target (`-14 LUFS`, `<= -1.0 dBTP`).

> **Single-Video Honesty Rule:** If the user supplied only **1 video** instead of 3–5 from a channel, state plainly in `STYLE.md` which rules are universal structural mechanics vs choices that might belong only to that single topic.

---

## 2. Check Creator Brand Memory & Clashes

Before asking the user questions, silently check if any creator profile exists in the current workspace under `brand/`:
- `brand/about_me/who_i_am.md`, `voice.md`, `bullseye.md`, `how_you_work.md`
- `brand/style.md`, `brand/hook_rubric.md`, `brand/outro.txt`

If found:
- Pre-fill known user preferences (do NOT re-ask what is already documented — just confirm them!).
- Explicitly list **Brand Clashes** (e.g., reference uses frantic 45 cuts/min + aggressive music, while user's brand is calm editorial with pure Foley). **The user's brand rules always win unless they explicitly choose to adopt a clash.**

---

## 3. Separate Into Two Piles (`<project>/PILES.md`) & Interview Concisely

Read `./yours.md`. Sort every rule in `STYLE.md` into:
- **`KEEP` Pile (What Makes It Work):** Hook timing & 4-layer structure, story beat map, WPM & talking %, cut rhythm, camera energy, caption cadence & safe-zone placement, mix balance (`bed_under`, SFX placement), visual finish bar.
- **`YOURS` Pile (100% Owned by the User — NEVER Copied):** Characters / host / persona, world / setting / visual medium, color palette (or reference images the user drops in), Arabic/English open fonts, music mood/track (or pure Foley / no music), voice (user's own recording, free offline Kokoro-82M for EN, or ElevenLabs), and original topic/story.

Ask ONLY the missing questions in one clean, compact turn (offer **3 distinct options clearly unlike the reference** for anything the user wants help choosing):
1. **Your Topic / Idea** (or let me pitch 3 scored ideas fitted to the beat map).
2. **Your Style (`YOURS` Pile)** — visual aesthetic / character / world / colors / voice / language (Arabic or English) — or drop reference images!
3. **Deliverable Mode** — Do you want:
   - **Option A — Custom-Style Production Blueprint (`MY_STYLE_BLUEPRINT.md`)** *(fast, works for ANY medium: live action, AI video, CapCut/Premiere/Resolve, or team production)*, OR
   - **Option B — Full Code-Rendered Video + Closed-Loop QA** *(rendered directly on this machine using the best matching engine below)*?

---

## 4. Multi-Engine Selection Matrix (Honest Fit + Hardware Guardrail)

Match the user's **YOURS visual style** and machine hardware (GPU/CPU & free disk space) to the right engine:

| User's Chosen Style / Goal | Best Engine | Why & Honest Caveat |
|---|---|---|
| **Live Action / Talking Head / Vlog / Real-World Film / Photoreal AI Video** | **Mode A — `MY_STYLE_BLUEPRINT.md`** (+ Shooting/Lighting Guide, CapCut/Premiere/Resolve settings, Veo/Kling/Seedance/Nano Banana prompts) | Code rendering cannot replicate real human video or photoreal cinema; deliver a forensic Blueprint + validated script instead. |
| **Flat 2D Inked Cartoon Cast in Painted 3D Sets (Story Shorts / "In the style of" loop)** | **Mode B1 — Built-in `style-short` Remotion 4 + Three.js `kit/`** *(or `/toon-video-studio` if Kokoro-82M free EN TTS / Blender sets / Blind 8-Row Rater are wanted)* | Full flying camera, dissolves, motion blur, ink pass, word-anchored timing (`W`), and closed-loop QA! **Honest caveat:** Test `stills.mjs` first to verify WebGL/ANGLE speed on the user's GPU, and redirect `REMOTION_TMP` if system drive space is low. Built for flat 2D characters in 3D sets; soft 3D humans require custom engine work. |
| **Pure 2D Stylized Short, Motion Graphics, Editorial, Watercolor, Whiteboard, Data Story, or Arabic Educational** | **Mode B2 — `/2d-video` + `/lemo-opuscar`** (85+ pure 2D styles) + `/manim` + `/librosa` + `/pixelfx` + `/munira-otaibi` | Fast CPU rendering (respects `2d-video-skills-guide.md`), rich Arabic RTL typography, zero WebGL bottleneck — and still verified with `/rea-video`'s closed-loop `measure.py` + `listen.py`! |
| **App, Website, or SaaS Product Promo** | **Mode B3 — `/video-shotcraft`** (Remotion + real UI captures + 124 shot cards + beat sync) | Captures real screens rather than faking UI; aligns SFX & rhythm to `STYLE.md`. |
| **HTML / Web-Native Motion Graphic Film** | **Mode B4 — `/openfilm`** | Clean browser-native animation scenes with full CSS/SVG/Canvas typography control. |

**Mandatory Honesty Check:** If the reference video's look cannot be matched cleanly by the chosen code engine (e.g., photoreal 3D Pixar characters in a flat-2D-cast kit), **tell the user upfront in the Plan**, never after hours of rendering!

---

## 5. Write `<project>/PRODUCTION_PLAN.md` & Gate Before Building

Before building v1 or spending any API credits, write `<project>/PRODUCTION_PLAN.md` containing:
1. **Top 5 Load-Bearing Mechanics** (what MUST be preserved from the reference so the video actually works).
2. **Critical Rules & Pitfalls Checklist** (concrete checkboxes: first-second action, hook timing, cut cadence, safe zones, Arabic RTL / font clarity, audio ducking / `-14 LUFS`, zero copied assets, brand-clash resolutions).
3. **Two Piles Summary** (`KEEP` targets vs `YOURS` creative choices).
4. **Chosen Execution Path & Engine** (Mode A Blueprint or Mode B Engine + honest hardware/style notes).
5. **Original Script (`script.md` / `script.txt`)** mapped to the Beat Map with exact word count, target WPM, estimated runtime, and `script_check.py` lint status.
6. **Zero-Surprise Cost Estimate** (Free local options listed first; exact credit estimate if ElevenLabs is chosen).

Present the Plan concisely to the user and **wait for their OK** before executing Phase 3!
