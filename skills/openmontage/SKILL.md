---
name: openmontage
description: >-
  OpenMontage agentic video production brain, director pipelines, visual style playbooks,
  Ink Theater hand-drawn SVG+GSAP+CMU-mocap puppet engine, and 26 curated Layer-3 craft skills
  (Three.js worlds/lighting/shaders/materials/postprocessing, character rigging, SVG character
  animation, pose libraries, visual-style CREATE mode, motion graphics, Remotion best practices,
  Lottie/Framer Disney-12 principles, FFmpeg). Includes Taste Direction (3 dials) and Atelier
  Bespoke Composition doctrine (reuse engine knowledge, never creative components). Use via
  /openmontage for multi-stage studio direction, bespoke art direction, character rigging/mocap,
  or setting up the full OpenMontage Studio runtime.
---

# OpenMontage — Agentic Video Production Brain, Playbooks & Ink Theater (`/openmontage`)

A portable, lightweight distillation of **`OpenMontageInc/OpenMontage`** (AGPL-3.0 License), bundling OpenMontage's complete **3-layer director intelligence**, **13 YAML pipeline definitions**, **5 Visual Style Playbooks**, **Taste Direction & Atelier Bespoke Composition** meta-skills, the **Ink Theater** deterministic SVG/GSAP + real CMU Mocap puppet engine, and **26 curated Layer-3 craft skills** (with zero redundant duplicates of `/gsap-skills` or `/hyperframes`).

> **Full Tool Runtime (Optional):** This skill bundles the entire director brain, playbooks, `ink-theater/`, and craft knowledge (~3.9 MB). When you also want OpenMontage's **Backlot living storyboard web UI**, Python multi-provider tool registry (`tools/`), or Remotion/AI-provider execution engine, clone the full repository into a project workspace:
> ```powershell
> git clone https://github.com/OpenMontageInc/OpenMontage.git
> ```
> Then follow `./AGENT_GUIDE.md` & `./PROJECT_CONTEXT.md`.

---

## 1. Studio Direction & Architecture Map

Resolve `$OM_SKILL` to this skill's directory (`~/.gemini/config/skills/openmontage` or `<repo>/skills/openmontage`).

### A. Core Operating Doctrine & Meta-Skills (`./director-skills/meta/`)

| Skill | Path | What It Enforces |
|---|---|---|
| **Agent Guide & Index** | [./AGENT_GUIDE.md](./AGENT_GUIDE.md), [./director-skills/INDEX.md](./director-skills/INDEX.md) | Rule Zero (pipeline-first), Decision Communication Contract, Present Both Runtimes (Remotion vs HyperFrames), Templated vs Atelier |
| **Taste Direction** | [./director-skills/meta/taste-direction.md](./director-skills/meta/taste-direction.md) | Concrete `design_read` + **3 Integer Dials (1–10)**: `visual_variance`, `motion_intensity`, `information_density`, anti-default checklist |
| **Bespoke Composition (Atelier)** | [./director-skills/meta/bespoke-composition.md](./director-skills/meta/bespoke-composition.md) | *"Reuse engine knowledge, never creative components"* — scene distinctness check, anti-hero-spine rule, bespoke art direction (`art-direction.md` + `scenes.md`) |
| **Voice Performance Director** | [./director-skills/meta/voice-performance-director.md](./director-skills/meta/voice-performance-director.md) | Voice pacing, emotional inflection, pause sculpting & delivery notes |
| **Reviewer & Self-Audit** | [./director-skills/meta/reviewer.md](./director-skills/meta/reviewer.md) | Multi-gate quality audit, scene distinctness check, delivery promise verification |
| **Video Reference Analyst** | [./director-skills/meta/video-reference-analyst.md](./director-skills/meta/video-reference-analyst.md) | Turning a reference video into 2–3 differentiated concepts (pairs cleanly with `/rea-video` & `/style-short`!) |

### B. 13 Pipeline Manifests (`./pipeline_defs/`) & Stage Director Skills (`./director-skills/pipelines/`)

| Pipeline | Manifest | Stage Directors Folder | Best For |
|---|---|---|---|
| **Character Animation** | `character-animation.yaml` | `director-skills/pipelines/character-animation/` | Reusable rigged cartoon characters, pose libraries, action timelines (`character_design` + `rig_plan` stages!) |
| **Animated Explainer** | `animated-explainer.yaml` | `director-skills/pipelines/explainer/` | 8-stage research -> proposal -> script -> scene -> assets -> edit -> compose -> publish |
| **Animation (Motion Graphics)** | `animation.yaml` | `director-skills/pipelines/animation/` | Mode-aware motion graphics (Manim / Remotion / HyperFrames / diagrams) |
| **Cinematic** | `cinematic.yaml` | `director-skills/pipelines/cinematic/` | Emotional pacing, hero-frame planning, color grade & layered sound |
| **Documentary Montage** | `documentary-montage.yaml` | `director-skills/pipelines/documentary-montage/` | Footage-led narrative & montage pacing |
| **Hybrid** | `hybrid.yaml` | `director-skills/pipelines/hybrid/` | Mixing live/AI footage with procedural motion overlays |
| **Clip Factory / Podcast / Talking Head / Screen Demo / Avatar / Localization** | `clip-factory.yaml`, `podcast-repurpose.yaml`, `talking-head.yaml`, `screen-demo.yaml`, `avatar-spokesperson.yaml`, `localization-dub.yaml` | Corresponding folders in `director-skills/pipelines/` | Specialized multi-stage studio workflows |

### C. Visual Style Playbooks (`./styles/`)

Five ready YAML style playbooks (`anime-ghibli.yaml`, `clean-professional.yaml`, `flat-motion-graphics.yaml`, `minimalist-diagram.yaml`, `premium-minimalist.yaml`) + `playbook_loader.py` + `styles/custom/` schema for authoring your own signature viral style!

### D. Ink Theater — Hand-Drawn SVG + GSAP + Real CMU Mocap Engine (`./ink-theater/`)

Read [./ink-theater/README.md](./ink-theater/README.md):
- **`ink-theater.js`:** Tapered hand-drawn brush ribbons (`inkRibbon`), seek-safe `feTurbulence` boil (~9 fps), closed-form analytic spring physics (`springEase`), 2D FABRIK IK mascot arms, parametric contraptions (`crank`, `gauge`, `hopper`, `slot`, `lever`), and comic speech balloons.
- **`ink-puppet.js` + `mocap/`:** Real **CMU Motion Capture** retargeted onto vector hand-drawn figures (12 built-in clips: `walk`, `run`, `climb`, `march`, `shuffle`, `jump`, `kick`, `sit`, `wave`, `dance_spin`, `dance_glide`, `twist` + `add-motion.mjs` self-extending converter from any BVH!).
- **Handwriting Font Fix:** Ships full SIL OFL `assets/patrickhand.ttf` (avoiding the Google Fonts unicode-range subset trap!).

### E. 26 Curated Layer-3 Craft Skills (`./craft-skills/`)

Read on demand when engineering studio-grade visuals:
- **Character & 2D Acting:** `character-rigging`, `svg-character-animation`, `pose-library-design`, `character-animation-qa`, `canvas-procedural-animation`, `framer-motion` (Disney 12 principles), `lottie-bodymovin`
- **3D & Three.js Mastery (11 guides + asset gen):** `threejs-fundamentals`, `threejs-geometry`, `threejs-materials`, `threejs-lighting`, `threejs-textures`, `threejs-shaders`, `threejs-postprocessing`, `threejs-animation`, `threejs-interaction`, `threejs-loaders`, `threejs-world-generation`, `3d-asset-generation`
- **Art Direction, Motion & Finishing:** `visual-style`, `motion-graphics`, `remotion-best-practices`, `d3-viz`, `ffmpeg`, `video-edit`, `sound-effects`

*(For GSAP and HyperFrames Layer-3 knowledge, use the dedicated `/gsap-skills` and `/hyperframes` skills in this suite.)*

---

## 2. Synergy With `My-Skills`

- **With `/toon-video-studio`:** Supercharges `/toon-video-studio` with **Taste Direction**, **Atelier Scene Distinctness**, **Character Rig Plan & Pose Library discipline**, **Three.js Lighting/Shaders/Postprocessing craft**, and **Ink Theater / CMU Mocap**!
- **With `/style-short`:** Pair `/rea-video` measurements + `/style-short` Two-Piles (`KEEP` vs `YOURS`) with OpenMontage's **`taste-direction.md`** + **`visual-style`** + custom `styles/<my-style>.yaml` playbook to design a genuinely unmistakable viral brand style!

---

## 3. License & Attribution

Bundled from [`OpenMontageInc/OpenMontage`](https://github.com/OpenMontageInc/OpenMontage) under the **GNU Affero General Public License v3.0 (AGPL-3.0)** — see [`./LICENSE`](./LICENSE) and [`./ink-theater/THIRD_PARTY_NOTICES.md`](./ink-theater/THIRD_PARTY_NOTICES.md). All files inside `skills/openmontage/` retain their upstream AGPL-3.0 license and third-party notices.
