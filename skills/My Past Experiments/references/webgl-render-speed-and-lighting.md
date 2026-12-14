# WebGL Render Speed, Shader Budget, Lighting & QA Calibration Lessons

How we fixed the `multisampling={0}` blank-frame WebGL feedback loop, cut full `1080×1920` CRF 16 render time nearly in half on an integrated **Intel UHD 630** (`~25+ min -> 13m 29s`), and brought washed-out milky lighting (`Luma 153`) right into the rich target zone (**`Luma 117.0/255`, `Sat 0.520`**).

---

## 1. Solving the `multisampling={0}` + `EffectComposer` Depth Feedback Loop

### Symptom
Switching `<EffectComposer multisampling={2}>` to `multisampling={0}` produces completely blank background-color frames (`Luma ≈ 0.15`) and logs in `--log=verbose`:
```text
GL_INVALID_OPERATION: glDrawArrays: Feedback loop formed between Framebuffer and active Texture.
```

### Root Cause
In `postprocessing`, when `multisampling === 0`, `EffectComposer` attaches `depthTexture` directly onto `bufA` (`inputBuffer`), while `bufB` (`outputBuffer`) has no depth texture. Because `@react-three/postprocessing` splits every `CONVOLUTION` effect into its own `EffectPass`, running **two** depth-reading `LensBlur` passes (`lens.pre` + `lens.main`) causes:
1. `RenderPass` -> writes `bufA` (owns `depthTexture`).
2. `InkPass` (`needsSwap = false`) -> writes `bufA` via `tmpRT`.
3. `EffectPass(lens.pre)` (`CONVOLUTION | DEPTH`) -> reads `bufA` + `bufA.depthTexture`, writes `bufB`, then **SWAPS** (`outputBuffer` is now `bufA`!).
4. `EffectPass(lens.main)` (`CONVOLUTION | DEPTH`, not `renderToScreen` because Bloom/Grade follow) -> **writes into `bufA` while sampling `bufA.depthTexture` -> instant WebGL2 feedback loop!**

### Verified Fix (Zero Feedback Loop + 1 Fewer Full-Screen Pass!)
1. Keep `InkPass.needsSwap = false` (composite into `tmpRT`, then copy color-only back into `inputBuffer` — `copyMat` only samples `tmpRT`, keeping `depthTexture` safely on `bufA`).
2. Merge DOF into a **SINGLE** `LensBlur.main` pass (`taps: 12, spread: 1.0, nearTaps: 4`):
   - Pass 2 (`lens.main`) reads `bufA` + `bufA.depthTexture` and writes to `bufB` (which has NO depth texture -> **100% legal**), then swaps.
   - Pass 3 (`Bloom + ToneMapping + Grade`, NO depth attribute, `renderToScreen = true`) reads `bufB` and writes to screen (`null`) -> **ZERO WebGL warnings!**

---

## 2. Cutting Shaders from `45+` to `3` & Optimizing GPU Fill-Rate

### Root Causes of Slow Renders on Laptop / Integrated GPUs
1. **Shader Compilation Storm:** Baking per-material floats (`rimK`, `metalK`, `specK`, `specPow`) as `#define` constants in `customProgramCacheKey` forced ANGLE/D3D11 to compile `45+` giant HLSL PBR shaders in every Chrome tab (`~50 s` cold startup stall + constant program switching).
2. **Overusing `MeshPhysicalMaterial`:** Putting `MeshPhysicalMaterial` + `clearcoat` + PMREM cubeUV lookups on `110` background/wood/ocean meshes crushed Intel UHD 630 pixel fill-rate.
3. **CPU Normal Recomputation:** Calling `computeVertexNormals()` on a subdivided ocean mesh every frame wasted CPU cycles with minimal visual gain.
4. **Full-Res 5-Level Bloom & Excess Ink Loop Radius:** Running `1920p` 5-level mipmap Bloom and `InkPass #define RMAX 9` (when `widthNear = 5.1 px` at `1080×1920` never exceeds `r = 6`) wasted GPU shader bandwidth.

### Verified Fast Architecture
- **Uniform-Driven 3-Shader Pipeline (`shade.ts`):**
  1. `matSatin` & `matOcean` (~100 meshes): **1 shared `MeshLambertMaterial`** program (`customProgramCacheKey = () => "slamb3_shared"`) with per-material uniforms (`uSpecK`, `uSpecPow`, `uRimK`, `uLiftK`) computing crisp two-tone diffuse + Blinn-Phong specular catchlight + Fresnel rim light + local warm `PointLight` bounce — **zero PMREM cubeUV lookups!**
  2. `matMetal` (railings, drums, iron bars): **1 shared `MeshStandardMaterial`** program (`spbr3_MeshStandardMaterial`) with studio HDR `envMap`.
  3. `matHeroMetal` & `matGlass` (**strictly `<= 6` hero elements**: helicopter bubble canopy, gold coins, brass portholes/foghorn/Scales, silver teapot, hero livery stripe): `MeshPhysicalMaterial` + `clearcoat` (`spbr3_MeshPhysicalMaterial`).
- **2-Triangle UV-Scrolling Ocean:** Use `PlaneGeometry(420, 420, 1, 1)` and scroll `map.offset.x / y` per frame (zero `computeVertexNormals()`).
- **Post-Processing Budget:** `<EffectComposer multisampling={0}>`, `BloomEffect({ resolutionScale: 0.5, levels: 3 })`, single-pass `LensBlur.main (12 + 4 taps)`, `InkPass #define RMAX 6`, `<ThreeCanvas dpr={1}>` (prevents Windows 125%/150% DPI scaling from silently rendering `2.25×` pixels!).
- **Remotion Concurrency on Integrated GPUs:** Use `--concurrency=2` or `3` (higher concurrency like `4–6` causes VRAM thrashing and GPU serialization on 1 GB shared-memory Intel iGPUs). Always set `REMOTION_TMP`, `TEMP`, and `TMP` to a drive with plenty of free space (`D:/remotion-tmp`) and pass `--gl=angle`.

---

## 3. Fixing Washed-Out Lighting & Milky Pale Oceans (`Luma 153 -> 117/255`)

- **Why Oceans Turn Milky White:** `clearcoat` + high `envMapIntensity` on flat horizontal sea/deck planes turns them into bright mirrors reflecting the light sky dome directly into the camera, washing out deep blues and pushing mean Luma to `150+`.
- **Calibration Recipe:**
  1. Remove `clearcoat` and PMREM sky reflection from water and floors (`matOcean` / `matSatin`).
  2. Deepen ocean Canvas2D texture albedo to rich North Sea sapphire/cerulean (`#0f4984` / `#175e9e`).
  3. Calibrate `GradeEffect` midtone curve (`ky[3] ≈ 0.50`) and saturation (`sat ≈ [1.07, 1.15, 1.08]`) to hit:
     - **Mean Luma:** `0.45–0.49` (`115–125 / 255`) — verified final: **`0.459` (`117.0 / 255`)**,
     - **Mean Saturation:** `~0.50` — verified final: **`0.520`**,
     - **Foot Contact AO:** Soft lifted indigo (`#252244`, opacity `~0.35`, never pure `#000000` which drops `P2/P5` into crushed black).

---

## 4. Preview-First Visual QA Gate (Never Render Blind!)

1. **Still Sanity Check (`~20 s`):** Run `npx remotion still ... debug.png --frame=300 --log=verbose` and verify **zero** WebGL/console warnings and visually inspect via `read_file`.
2. **Half-Res Preview & Checkpoint Audit:** Render `--scale=0.5 --crf=24`, extract every high-risk timestamp (`boat`, `courtroom`, `coins`, `weapons`, `lunge flag`, `sweat`, `2.5D garden`) with FFmpeg, inspect **every single PNG via `read_file`**, and check `short_qa.py` Luma/Sat before launching the final `1080×1920` CRF 16 render.
3. **Final Blind 8-Row Quality Rater:** Run `rate_prep.py` on the muxed final MP4 and invoke an independent read-only `research` subagent against `RATER_PROMPT.md` to confirm **`>= 70/80 GOOD`** (all 8 rows `>= 7/10`).
