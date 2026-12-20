# Studio GPU Tier: Intel Arc / Discrete GPU + Blender 5.x EEVEE Next + Remotion Hybrid

When running on **Intel Arc Graphics** or a discrete GPU (instead of legacy Intel UHD 630), lift the old WebGL shader compromises in `webgl-render-speed-and-lighting.md` and run the **Studio v2 Hybrid** architecture (`skills/toon-video-studio/engines/studio-v2/`):

## 1. Blender 5.x EEVEE Next Studio Lighting Bar (Verified on Blender 5.3.1)

- **Engine Resolution:** Inspect `scene.render.bl_rna.properties["engine"].enum_items` dynamically (`BLENDER_EEVEE` in Blender 5.0+, `BLENDER_EEVEE_NEXT` in Blender 4.2-4.5).
- **Color Management:** Use `AgX` (`AgX - Medium High Contrast`) with exposure `-0.25` to `+0.05` so frames land cleanly in the audited studio brightness band (`0.33-0.43`) and rich saturation (`0.40-0.55`).
- **Tinted Non-Black Shadows:** Pair directional/practical key lights (`2700-3200K`) with a low shadowless colored fill Area Light (`#25284D` indigo, `#383148` plum, or `#151111` espresso) so shadows never turn muddy gray.
- **Blender 5 Compositor Bloom:** Use `scene.compositing_node_group` (`CompositorNodeTree` + `CompositorNodeGlare` `BLOOM` + `CompositorNodeHueSat`) with fallback to `scene.use_nodes` on 4.x.
- **Volumetric God-Rays Without Artifacts:** Use Fresnel-faded additive beam cones + drifting dust motes (`add_god_ray_cone`) for fast, crisp volumetric cones in both EEVEE and Cycles without blocky voxel marching.

## 2. Layered Felt & Heavy Cardstock 3D Puppet Invariants

- **Dual-Material Cardstock Edge:** Always set `Solidify.material_offset = 0` (fuzzy felt/paint face with Blender 5 `Principled BSDF` `Sheen Weight = 0.85`) and `Solidify.material_offset_rim = 1` (warm cream/kraft cardstock edge catching rim light).
- **Zero Facial Z-Fighting:** Keep layered facial meshes spaced in local Y by `>= 2.5 mm` (`head_base -> cheeks -> mouth -> eye_white -> iris -> pupil -> catchlights -> eyelids -> brows -> nose`).
- **Rigid vs IK Split:** Parent rigid cardstock torso/head meshes directly to bones (`parent_type = 'BONE'`) to prevent Solidify/Bevel shear, while driving legs via 2-bone `IK` (`chain_count = 2`) targeted to Root-parented `Foot_IK_L/R` bones so planted feet drift `< 1 mm`.
- **Clean Headless Exit on Windows:** Flush stdout and exit with `os._exit(0)` at the end of Blender scripts so background `blender.exe` processes never hang on Windows shutdown.

## 3. Bilingual Arabic RTL Signage & All-Intra Remotion Handoff

- **Arabic RTL in Pillow Without `libraqm`:** Variable fonts like `ReadexPro.ttf` rely on OpenType GSUB tables and render boxes (`□□□`) under `arabic-reshaper` + `python-bidi` in Pillow without `raqm`. Pre-bake 3D world sign PNGs with bold Presentation-Forms-B Arabic fonts (`tahomabd.ttf` / `arialbd.ttf`) via `diegetic_sign.py` in `toon-video-studio/.venv`, while keeping `ReadexPro.ttf` in Remotion HTML/CSS `<div dir="rtl">` where Chromium HarfBuzz shapes OpenType GSUB natively.
- **All-Intra MP4 Handoff:** Always render resume-safe Blender frame sequences and encode all-intra MP4s (`ffmpeg -c:v libx264 -crf 14 -g 1 -pix_fmt yuv420p`) into `editorial/public/shots/` so Remotion `<OffthreadVideo>` seeks any frame instantaneously. Add 4 tail pad frames on any shot followed by a `micro_dissolve`.
- **Synchronous GSAP Seams in Remotion:** Evaluate paused GSAP timelines synchronously during React render against a plain JS state object (`tl.seek(t, false)`) returning inline styles — never mutate DOM refs inside `useEffect` during headless Remotion capture.
