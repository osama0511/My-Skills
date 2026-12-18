---
name: gsap-skills
description: >-
  Official GreenSock (GSAP 3) AI animation skills covering core tweens, timelines, ScrollTrigger,
  100% free formerly-Club plugins (SplitText, MorphSVG, DrawSVG, MotionPath, Flip, CustomEase,
  Physics2D, Inertia, Observer, ScrollSmoother), gsap.utils math helpers, React useGSAP cleanup,
  Vue/Svelte lifecycle, and GPU-composited performance. Essential for deterministic paused-timeline
  motion inside HyperFrames, Remotion, Three.js, SVG character animation, and web apps. Use via
  /gsap-skills or whenever authoring GSAP animations, kinetic typography, or timeline choreography.
---

# GSAP AI Skills — Official GreenSock Animation Reference (`/gsap-skills`)

Official AI skills from **`greensock/gsap-skills`** (MIT License). **GSAP is 100% free** — including every formerly paid Club GSAP plugin (**SplitText**, **MorphSVGPlugin**, **DrawSVGPlugin**, **MotionPathPlugin**, **CustomEase**, **CustomBounce**, **CustomWiggle**, **Flip**, **Physics2DPlugin**, **ScrambleTextPlugin**, **ScrollSmoother**) directly from the public `gsap` npm package, including commercial use.

---

## 1. Module Router (Read Matching Module Before Authoring GSAP Code)

All 8 official GreenSock modules and `llms.txt` index are bundled in `./modules/`:

| Need / Domain | Module File | Key Topics |
|---|---|---|
| **Tweens, eases, stagger, defaults** | [./modules/gsap-core/SKILL.md](./modules/gsap-core/SKILL.md) | `gsap.to`/`from`/`fromTo`/`set`, `autoAlpha`, transform aliases (`x`, `y`, `scale`, `rotation`), `stagger`, `gsap.quickTo`, `gsap.quickSetter` |
| **Timelines & choreography** | [./modules/gsap-timeline/SKILL.md](./modules/gsap-timeline/SKILL.md) | `gsap.timeline()`, position parameter (`"<"`, `"+=0.2"`, `"-=0.1"`, labels), nesting, `seek()`, `progress()`, deterministic scrub |
| **Free GSAP Plugins** | [./modules/gsap-plugins/SKILL.md](./modules/gsap-plugins/SKILL.md) | `SplitText`, `MorphSVGPlugin`, `DrawSVGPlugin`, `MotionPathPlugin`, `Flip`, `CustomEase`, `CustomBounce`, `CustomWiggle`, `ScrambleTextPlugin`, `Observer`, `Draggable`, `Physics2D` |
| **Math & utility helpers** | [./modules/gsap-utils/SKILL.md](./modules/gsap-utils/SKILL.md) | `clamp`, `mapRange`, `normalize`, `interpolate`, `snap`, `wrap`, `pipe`, `distribute`, `random` (seeded!), `selector`, `toArray` |
| **Performance & GPU compositing** | [./modules/gsap-performance/SKILL.md](./modules/gsap-performance/SKILL.md) | Transform-only animation (never `left`/`top`/`width`/`height`), `force3D`, `will-change`, batching, cleanup |
| **React (`useGSAP` & Remotion)** | [./modules/gsap-react/SKILL.md](./modules/gsap-react/SKILL.md) | `useGSAP()` hook, `gsap.context()`, scoped selectors, StrictMode cleanup, SSR safety |
| **ScrollTrigger** | [./modules/gsap-scrolltrigger/SKILL.md](./modules/gsap-scrolltrigger/SKILL.md) | Scroll-linked `scrub`, `pin`, `start`/`end`, `ScrollTrigger.refresh()`, `matchMedia()` |
| **Vue, Svelte, Angular & others** | [./modules/gsap-frameworks/SKILL.md](./modules/gsap-frameworks/SKILL.md) | Lifecycle hooks, scoped selectors, unmount cleanup |
| **Compact Index & Demos** | [./llms.txt](./llms.txt), `./examples/` | Trigger index + `vanilla`, `react`, `vue`, `nuxt` reference demos |

---

## 2. Critical Rules for Deterministic Video Rendering (HyperFrames, Remotion & Three.js)

When using GSAP inside **`/hyperframes`**, **`/toon-video-studio`**, **`/style-short`**, or **`/openmontage`**:

1. **Always build a `paused: true` master timeline** and drive it deterministically from frame time:
   - **HyperFrames:** register `window.__timelines["<composition-id>"] = tl;` after adding all tweens (no `repeat: -1`, no `Date.now()`, no unseeded `Math.random()`).
   - **Remotion / Three.js:** drive `tl.seek(frame / fps, false)` inside render/useMemo — never `requestAnimationFrame` or live timers.
2. **Animate GPU transforms & opacity, never layout geometry:** prefer `x`, `y`, `scale`, `rotation`, `skewX`, `opacity` / `autoAlpha` (and in HyperFrames, never tween `autoAlpha`/`visibility` directly on `.clip` containers — tween a child element!).
3. **Never mix CSS `transform` with GSAP transforms** on the same DOM element; initialize with `gsap.set()` so GSAP owns the transform matrix cleanly.
4. **Upgrade motion feel with `CustomEase` + `SplitText` + `MorphSVG`:** replace robotic linear/power2 tweens with tactile anticipation, overshoot, whip-pan curves (`power4.in` -> `power4.out`), and kinetic text/shape morphs.

---

## 3. License & Attribution

Bundled from [`greensock/gsap-skills`](https://github.com/greensock/gsap-skills) under the MIT License (see [`./LICENSE`](./LICENSE)).
