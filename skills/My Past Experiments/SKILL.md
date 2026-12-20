---
name: my-past-experiments
description: >-
  Field-tested lessons, hard-won fixes, and production checklists distilled from real
  3D cartoon Shorts (Remotion + Three.js), offline Kokoro-82M narration (am_liam+am_puck 50/50),
  zero-music SFX design (0% BGM + 50-77 SFX), WebGL shader/render optimization, and visual/audio QA.
  Use alongside /toon-video-studio, /style-short, or any Remotion/Three.js short video build
  to avoid past regressions and hit 75+/80 quality on the first pass.
---

# My Past Experiments — Production Playbook & Regression Guardrails

Reusable engineering lessons earned across full production iterations (taking a 58.7 s 3D cartoon Short from initial prototype through **v3: 77/80 GOOD** on the Blind 8-Row Quality Rater). Consult this playbook before building scenes, writing shaders, generating Kokoro audio, or launching a full `1080×1920` render.

## Reference Manuals (Progressive Disclosure)

Load only the reference file relevant to your current phase:

1. **Audio, Kokoro-82M (`am_liam+am_puck` 50/50), 0% BGM & Frame-Locked Voice Swaps**
   Read [audio-kokoro-sfx-lessons.md](./references/audio-kokoro-sfx-lessons.md) before synthesizing narration, swapping a narrator voice without re-rendering video, or mixing zero-music SFX/ambience.
2. **3D Physical Contacts, 2D-in-3D Character Staging & 2.5D Environment Detail**
   Read [3d-contacts-and-25d-staging.md](./references/3d-contacts-and-25d-staging.md) before placing cast, props, boats, weapons, falling coins, facial sweat/tears, or 2.5D foliage cards.
3. **WebGL Speed Optimization (`multisampling={0}`), Shader Budget & Lighting/Ocean Calibration (Legacy UHD 630 Tier)**
   Read [webgl-render-speed-and-lighting.md](./references/webgl-render-speed-and-lighting.md) before configuring WebGL `<EffectComposer>` on low-power integrated GPUs (Intel UHD 630).
4. **Studio GPU Tier (Intel Arc / Discrete GPU + Blender 5.x EEVEE Next + Hybrid Remotion Editorial)**
   Read [studio-gpu-blender-tier.md](./references/studio-gpu-blender-tier.md) when running on Intel Arc or discrete GPUs with `/toon-video-studio` Engine S (`studio-v2`): lifts the old UHD-630 WebGL compromises into full Blender 5.x EEVEE Next raytracing, AgX color management, volumetric god-rays, Arabic RTL Pillow font shaping, and all-intra MP4 handoff to Remotion.
5. **Felt-on-Bricks Style & Calibrated Lighting Lab Notes (`Blender 5.3.1 EEVEE + Intel Arc`)**
   Read [felt-on-bricks-style-lab.md](./references/felt-on-bricks-style-lab.md) whenever building interlocking glossy plastic toy-brick worlds (`M_Brick_ABS_Master` via `Object Info -> Color`, blank smooth studs, micro-scratches, Dual-Path Sky, non-glare calibrated lighting from our 7-clip empirical study) or staging `/felt-chibi-characters` inside glossy brick dioramas without cross-shadows or Intel Arc shader hangs.

## Non-Negotiable Pre-Flight Gate (Every Video)

1. **Zero-Music Audio Architecture (when 0% BGM is requested):**
   Delete BGM 100% (never merely lower it). Replace it with scene-matched living natural ambient beds (sidechain-ducked `-30%` under speech) + **50–77 kinetic & comedic SFX cues** + 3-frame (`0.075 s`) micro-silences right before major shock impacts. Master with 2-pass linear FFmpeg `loudnorm` to **`-14.0 LUFS` / `<= -1.1 dBFS`**, `SILENCES none`.
2. **Offline Kokoro-82M Narrator Standard:**
   Use offline `kokoro-onnx` (`kokoro-v1.0.onnx` + `voices-v1.0.bin`) with pure **50/50 `am_liam+am_puck`** (`pitch = 0.0` — zero `rubberband` pitch-shifting on the main narrator). Reserve distinct voices (`bm_george`, `bm_lewis`) for character quotes only. Use gentle opening trim (`threshold 0.004`, `30–45 ms` lead-in, `6 ms` fade-in) and avoid speeds `>= 1.33` where Kokoro phoneme timing jumps abruptly.
3. **Mandatory Direct Audio Self-Audit:**
   After remixing, slice `mix.wav` into lightweight MP3 halves and **listen directly via `read_file`** before delivery to catch clipped opening syllables (`In`, `The`, `He`, `Freed`) or rushed lines — never trust LUFS/sync logs alone.
4. **WebGL Zero-Feedback & 3-Shader Budget:**
   Use `<EffectComposer multisampling={0}>` with `InkPass.needsSwap = false` + **single-pass** `LensBlur.main` (`12 + 4` taps) + half-res 3-level `BloomEffect` (`InkPass #define RMAX 6`, `dpr={1}`). Restrict `MeshPhysicalMaterial + clearcoat` strictly to **`<= 6` hero assets**; drive all other satin/ocean/metal shaders via uniforms (**`<= 3` compiled GPU shader programs total**) and scroll UVs on 2-triangle ocean planes (never per-frame `computeVertexNormals()`).
5. **Color, Ocean & Luma Calibration:**
   Keep non-metallic water/floors free of `clearcoat` and PMREM sky washout so oceans stay deep saturated blue rather than milky pale. Verify `short_qa.py` **Mean Luma `115–125 / 255` (`0.45–0.49`)**, **Mean Saturation `~0.50`**, lifted indigo foot contact AO (`#252244`, opacity `~0.35`, never `#000000`), and `0` black/frozen frames.
6. **Physical Contact & 2D-Canvas Invariants:**
   - Never call `group.add(child).position.set(...)` (`add()` returns `group` and silently moves the entire parent!).
   - Sync characters standing on bobbing boats/platforms to the exact wave Y formula (`deckTop + Math.sin(...)`).
   - Draw facial sweat drops, tears, and blush **directly inside `drawFace`** (never detached 3D billboards).
   - Under `±18°` lunge lean, clamp held poles (`px <= 436`), raise `topY` above headgear, and stream flags backward (`-dir`) so nothing clips off the `600×1000` canvas.
   - Angle 2.5D border foliage/flower cards `±25°–35°` toward the camera (never edge-on `±90°`).
7. **Preview-First QA Gate Before Full 1080×1920 Render:**
   Always run `--log=verbose` diagnostic stills (confirming zero `GL_INVALID_OPERATION` warnings), render a fast preview (`--scale=0.5 --crf=24`), visually inspect every tricky timestamp via `read_file`, check `short_qa.py` Luma/Sat, and run the independent **Blind 8-Row Quality Rater** (`rate_prep.py`, target `>= 70/80 GOOD`) before final delivery.
