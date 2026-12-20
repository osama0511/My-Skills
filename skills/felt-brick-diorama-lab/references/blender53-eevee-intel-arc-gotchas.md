# Blender 5.3.1 EEVEE Next & Intel Arc GPU Gotchas

Every issue below was reproduced and verified directly on **Blender 5.3.1 (Windows x64)** with **Intel Arc Graphics**.

## 1. Blender 5.3 Node API Renames (Causes Instant Crashes If You Use 4.x Tutorials!)

### A. `ShaderNodeTexSky` (Nishita Physical Sky)
- `sky_type = "NISHITA"` **raises `TypeError`** in Blender 5.3!
  - Valid enums: `('SINGLE_SCATTERING', 'MULTIPLE_SCATTERING', 'PREETHAM', 'HOSEK_WILKIE')`.
  - Use **`sky.sky_type = "MULTIPLE_SCATTERING"`**.
- `sky.dust_density` **does not exist** in Blender 5.3!
  - Renamed to **`sky.aerosol_density`** (`0.15–0.25` clears beige/dust haze cleanly).
- Verified properties: `sun_disc`, `sun_size`, `sun_intensity`, `sun_elevation`, `sun_rotation`, `altitude`, `air_density`, `aerosol_density`, `ozone_density`.

### B. `Scene.compositing_node_group` & `CompositorNodeGlare`
- Use `ng = bpy.data.node_groups.new("Comp", "CompositorNodeTree")`, assign `sc.compositing_node_group = ng`, and add output socket:
  `ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")` with `NodeGroupOutput`.
- `CompositorNodeGlare` has **no `.glare_type` attribute** — all settings live on `node.inputs`:
  - `gl.inputs["Type"].default_value = "Fog Glow"` (title-case; `"FOG_GLOW"` raises `TypeError`!).
  - Valid types: `('Bloom', 'Ghosts', 'Streaks', 'Fog Glow', 'Simple Star', 'Sun Beams', 'Kernel')`.
  - Controls: `Quality`, `Threshold`, `Smoothness`, `Strength`, `Size`, `Tint`.

### C. `CompositorNodeColorBalance` (Duplicate Socket Names!)
- All controls live on `cb.inputs` (`cb.inputs["Type"].default_value = "Lift/Gamma/Gain"`).
- **Watch out:** `"Lift"`, `"Gamma"`, and `"Gain"` each appear **twice** — once as `VALUE` (scalar) and once as **`RGBA`** (color)!
  - Always select by `(inp.name == "Lift" and inp.type == "RGBA")` (indices `4`, `6`, `8` in Blender 5.3.1) and pass a 4-tuple `(R, G, B, 1.0)`.

### D. `Mist Pass` & Transparent Materials
- Enable with `sc.view_layers[0].use_pass_mist = True`, configure `world.mist_settings.use_mist = True`, `start`, `depth`, `height = 0.0`, `falloff = "QUADRATIC"`.
- Output socket is `rl.outputs["Mist"]`.
- For EEVEE transparent materials (glass, pond water, smoke, contact shadow decals), use `mat.surface_render_method = "BLENDED"`, `mat.use_transparency_overlap = False`, and `mat.use_transparent_shadow = True`.

---

## 2. Intel Arc EEVEE Next Performance Rules (`>120s` Hang -> `~20s` @ 1080p!)

1. **Single Master Opaque Shader (`Object Info -> Color`):**
   - Compiling `21` separate Principled BSDF materials each containing `AO + SSS + Coat + Noise Bump` stalled Intel Arc's shader compiler indefinitely (`>120s` stuck before frame 1).
   - Driving **all `35+` opaque brick hues** through **1 compiled shader (`M_Brick_ABS_Master`)** reading `ShaderNodeObjectInfo.outputs["Color"]` (`obj.color = (*hex_lin(hex), 1.0)`) cut shader compilation dramatically while keeping full PBR quality.
2. **Avoid `SUN` + `shadow_maximum_resolution = 0.008`:**
   - Ultra-fine infinite virtual shadow clipmaps overflow `shadow_pool_size = "512"` on Intel Arc.
   - Safe verified settings:
     - **Option A (`SPOT` key):** `shadow_maximum_resolution = 0.015`, `spot_size = 96°–136°`.
     - **Option B (`SUN` key):** `shadow_maximum_resolution = 0.025`, `shadow_cascade_max_distance = 32.0–38.0`, `angle = 2.6°–2.8°` (verified `~21s`/1080p frame on `4,999` bricks!).
3. **Eliminate Buried Invisible Studs:**
   - Using studded bricks for buried `gz = -1` foundation baseplates and hidden inner hill cores adds `>150,000` unseen vertices (`130s -> 22s`/frame drop when converted to studless `tile` cores + studded exposed rims only!).
4. **Linked Prototype Mesh Cache (`_BRICK_MESH_CACHE`):**
   - Share mesh datablocks by `(kind, sx, sy, h_plates, mat_bucket)`. In `v4`, **`4,999` brick objects share only `298` lightweight mesh prototypes**.
5. **Windows Clean Exit:** Flush `stdout` and call `os._exit(0)` at script end so headless `blender.exe` never hangs on Windows teardown.
