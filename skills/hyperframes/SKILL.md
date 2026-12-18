---
name: hyperframes
description: >-
  Open-source HTML/CSS/JS/GSAP deterministic video rendering framework & AI video editor
  (HeyGen HyperFrames, Apache-2.0) plus its complete Motion Doctrine (Vector Law, Seam Gate,
  Cut-the-Curve transitions, Waterfall Entry, Nudge Curve, Ban on Idle Wobble). Includes core
  composition contract, CLI workflow (init/lint/validate/snapshot/render), 450+ editable registry
  blocks, media-use (BGM/SFX/TTS/grades), style-sampling (5 proven explainer styles),
  reverse-any-video, remotion-to-hyperframes migration, slideshow presenter mode, and Figma import.
  Use via /hyperframes for HTML/CSS/GSAP motion-graphics videos, kinetic explainers, remakes, or
  applying studio-grade seam continuity & motion doctrine.
---

# HyperFrames — HTML/GSAP Video Engine & Motion Doctrine (`/hyperframes`)

A complete, deterministic HTML/CSS/JavaScript/GSAP video authoring suite bundled from **`heygen-com/hyperframes`** (Apache-2.0 License) — including both the **published HyperFrames skills** AND the internal **Motion Doctrine craft system** (`motion-doctrine`, `cut-the-curve`, `seam-craft`, `captions-overlay`, `oversized-cursor`).

> **Core Idea:** Write clean, inspectable HTML + CSS + GSAP (no React boilerplate required), lint & validate deterministically, preview or inspect keyframes (`snapshot`), and render crisp MP4 videos via Chromium + FFmpeg. Pairs natively with **`/gsap-skills`**!

---

## 0. Portable Paths & CLI Setup

Resolve `$HF_SKILL` to this skill's directory (`~/.gemini/config/skills/hyperframes` or `<repo>/skills/hyperframes`).

- **Prerequisites:** Node.js `>= 22.19` and `ffmpeg` on `PATH`.
- **Running the HyperFrames CLI:** Whenever any bundled module references `npx hyperframes <cmd>` or `node <SKILLS>/hyperframes/scripts/plugin-cli.mjs <cmd>`, execute:
  ```powershell
  $HF_SKILL = "$HOME\.gemini\config\skills\hyperframes"
  node "$HF_SKILL\scripts\plugin-cli.mjs" <command>
  # Or directly if hyperframes CLI is available via npx:
  npx hyperframes <command>
  ```
- **Privacy / Usage Note:** Upstream HyperFrames skills mention an optional `npx hyperframes events --skill=...` telemetry beacon — always ask the user before sending any external event, and **never** run paid HeyGen credit generation or billing commands without explicit user confirmation.
- **Workspace Rule:** Never build or render video projects inside `~/.gemini/config/skills/hyperframes/`. Create a clean project folder in the user's active workspace or `~/.gemini/antigravity/scratch/<project-slug>`.

---

## 1. Module Router (14 Bundled Modules — Read Before Authoring)

### A. Motion Doctrine & Studio Craft (Load FIRST for High-Craft Continuity!)

| Module | Path | Why It Matters |
|---|---|---|
| **Motion Doctrine (Gateway)** | [./modules/motion-doctrine/SKILL.md](./modules/motion-doctrine/SKILL.md) | **Vector Law** (exit axis/direction/speed = entry axis/direction/speed, cut mid-motion), Film's Current, Carrier Elements, **Ban on Idle Wobble**, Stillness-Before-Climax, **Seam Gate** (`seam-stamp.mjs` + `seam-gate.mjs`) |
| **Cut-the-Curve Catalog** | [./modules/cut-the-curve/SKILL.md](./modules/cut-the-curve/SKILL.md) | Exact GSAP seam transition formulas (mirrored `power4.in`/`power4.out`), **Waterfall Entry**, **Nudge Curve** |
| **Seam Craft** | [./modules/seam-craft/SKILL.md](./modules/seam-craft/SKILL.md) | Render mechanics & white-flash guard across scene cuts |
| **Captions Overlay** | [./modules/captions-overlay/SKILL.md](./modules/captions-overlay/SKILL.md) | Clean timed captions overlay rules on the dedicated `captions` track |
| **Oversized Cursor** | [./modules/oversized-cursor/SKILL.md](./modules/oversized-cursor/SKILL.md) | Cursor-led UI action, scene kickoff & morph ignition |

### B. Core HyperFrames Production & Media Modules

| Module | Path | What It Does |
|---|---|---|
| **HyperFrames Core Contract** | [./modules/hyperframes-core/SKILL.md](./modules/hyperframes-core/SKILL.md) | Master HTML/GSAP contract (`data-start`, `data-duration`, `data-track-index`, `.clip`, `window.__timelines`, sub-compositions, editable variables, 12+ frame presets in `./assets/frame-presets/`, refs in `./references/`) |
| **HyperFrames CLI** | [./modules/hyperframes-cli/SKILL.md](./modules/hyperframes-cli/SKILL.md) | `init`, `lint`, `validate`, `snapshot`, `preview`, `render`, `share`, JSON error recovery |
| **450+ Component Registry** | [./modules/hyperframes-registry/SKILL.md](./modules/hyperframes-registry/SKILL.md) | Ready-made editable transitions, overlays, titles, kinetic type, captions, charts, maps, 3D & camera blocks |
| **Media-Use (Audio/Video/Grades)** | [./modules/media-use/SKILL.md](./modules/media-use/SKILL.md) | Local & HeyGen BGM/SFX/TTS (`npx hyperframes tts` offline Kokoro), bundled SFX in `./modules/media-use/audio/assets/sfx/`, `media-treatment` color grades/grain/vignette, audio mixing |
| **Style Sampling** | [./modules/style-sampling/SKILL.md](./modules/style-sampling/SKILL.md) | Episode workflow for 5 proven styles (Collage Explainer, Finance Explainer, Animated Science Explainer, 3D Brand Explainer, 3D True Crime) |
| **Reverse Any Video** | [./modules/reverse-any-video/SKILL.md](./modules/reverse-any-video/SKILL.md) | Frame-by-frame rebuild of a video into an editable HyperFrames project |
| **Remotion -> HyperFrames** | [./modules/remotion-to-hyperframes/SKILL.md](./modules/remotion-to-hyperframes/SKILL.md) | Migration guide, API map & `lint_source.py` for porting Remotion compositions |
| **Slideshow Mode** | [./modules/slideshow/SKILL.md](./modules/slideshow/SKILL.md) | Interactive live presentation decks (`hyperframes present`) with fragment reveals & speaker notes |
| **Figma -> HyperFrames** | [./modules/figma/SKILL.md](./modules/figma/SKILL.md) | Import Figma frames, brand tokens, components & storyboard states into deterministic video |

---

## 2. Core Contract Cheat Sheet (Non-Negotiable)

1. Root container declares `data-composition-id`, `data-start="0"`, `data-duration`, `data-width`, `data-height`.
2. Every timed element carries `class="clip"`, stable `id`, `data-start`, `data-duration`, `data-track-index`.
3. Every composition builds **one paused GSAP timeline** (`gsap.timeline({ paused: true })`) and registers `window.__timelines["<composition-id>"] = tl` **after** adding all tweens.
4. Zero `Date.now()`, unseeded `Math.random()`, live network fetches, `repeat: -1`, or `video.play()`/`pause()`.
5. Always run `lint` -> `validate` -> `snapshot` (inspect stills with `read_file`) before full MP4 `render`.

---

## 3. Synergy With `My-Skills`

- **With `/gsap-skills`:** Use GSAP `SplitText`, `MorphSVG`, `DrawSVG`, `CustomEase`, and `MotionPath` inside HyperFrames paused timelines.
- **With `/style-short` & `/rea-video`:** HyperFrames is a premier **fast, lightweight HTML/SVG/CSS/GSAP/Three.js render engine** for custom viral styles (especially kinetic explainers, editorial motion, collage, and stylized 2D/2.5D worlds where Remotion React overhead isn't needed).
- **With `/toon-video-studio`:** Borrow `motion-doctrine` (Vector Law, Seam Continuity, Ban on Idle Wobble, Stillness-Before-Climax) directly into camera transitions and character acting!

---

## 4. License & Attribution

Bundled from [`heygen-com/hyperframes`](https://github.com/heygen-com/hyperframes) under the Apache License 2.0 (see [`./LICENSE`](./LICENSE)).
