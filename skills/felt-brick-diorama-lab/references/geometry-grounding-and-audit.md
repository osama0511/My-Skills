# Zero-Overlap Architecture, Grounded Foundations & Optics

## 1. Explicit Non-Overlapping Depth Ladder (Prevents Z-Fighting During Camera Pans)

1. **Roof Slope Tiles vs White Bargeboards vs Gable Walls:**
   - Colored roof `slope_tile` bricks span strictly **`hx0 .. hx1 - 1`**.
   - White gable `bargeboard` slopes sit strictly **OUTSIDE** at **`hx0 - 1`** and **`hx1`** (`±0.0025m` outward offset).
   - Gable masonry courses span **`gy_f + 2 .. gy_b - 2`** so walls never clip inside slope bricks.
   - Keep `roof_tiers` so the final front/back `slope_tile` rows do NOT share the center ridge stud row (bridge the peak cleanly with a `2`-stud ridge cap tile).
   - Start chimneys strictly **at or above** the ridge cap (`peak_gz + 1`) so no dark brick corner pokes through the sloped roof face.
2. **Facade / Window / Mullion / Glass Ladder (`-Y` Exterior -> `+Y` Interior):**
   - Shutters, sills, flowerboxes, awning: `gy = hy0 - 1`, offset `-0.0025m` in `Y`.
   - Facade masonry wall: `gy = hy0`.
   - Mullions: `gy = hy0 + 1`, thin `scale_y = 0.28`, offset `-0.025m`.
   - Clear glass pane: `gy = hy0 + 1.65`, thin `scale_y = 0.14` (`~1.5cm` air gap behind mullions!).
   - Interior dark walnut backwall (`#6C3F1E`) & focused `interior_glow` hearth panel: `gy = hy1 - 3` / `hy1 - 4`.
3. **Doorway Awning vs Upstairs Flowerboxes:** Keep single-tier ground awning at `gz = 26..29` so it clears the upstairs cornice (`gz = 31`) and flowerboxes cleanly.
4. **Parent-Local Overlap Audit (`audit_coplanar_overlaps`):**
   - **Critical pitfall:** Auditing world-space `bound_box` of rotated cottages (`±26°..±38°`) triggers thousands of false-positive overlaps!
   - Always compute AABBs in **parent-LOCAL space** (swapping X/Y extents only for `90°` local Z rotations), shrinking by `eps = 0.0025m` and ignoring `22mm` top studs. Verified result in `v4`: **`BW_Roof = 0 true local overlaps (146 bricks)`**.

---

## 2. 100% Grounded Hillside Cottages (9-Point Elevation + Deep Skirt)

Never sample hill height only at a cottage's center point!
1. Sample exact `compute_hill_height_plates(wx, wy, hill_mounds)` at **9 rotated footprint points** (center + 4 corners + 4 edge midpoints) accounting for `rot_z_deg` and `scale`.
2. Place a flat paved stone terrace (`+3` studs margin around the cottage footprint) at `z_terrace_top = z_max + 1.0`.
3. Build a multi-course retaining foundation wall (`warm_gray` / `dark_stone` alternating courses) extending down to **`z_min - 8.0` plates** (`21–53` plates deep on sloped hills in `v4`).
4. Sink tree trunks `3–4` plates and bush bases `2` plates into curved hillsides (`tz_p > 1`).

---

## 3. Rounded Multi-Dome Trees & Miniature DoF Math

- **Broadleaf Trees (No Flat Tabletops):** Stack **3 asymmetric overlapping rounded sub-crowns** using a rounded sine-taper profile across 4 green hues (`pine_dark`/`forest` base -> `meadow` mid -> `olive` upper -> `sun_lime` sunlit apex) plus irregular protruding side leaf tabs.
- **Real Miniature Bokeh in Blender 5.3 EEVEE:** Blur strength scales with `lens^2 / (fstop * focus_dist)`.
  - `42mm @ f/2.6` at `~10m` looks almost totally sharp (`678` index).
  - **`50–58mm @ f/1.4`** (`1785–2403` index, `aperture_blades = 7`, `bokeh_max_size = 48`, `bokeh_overblur = 5`) yields genuine creamy tilt-shift bokeh on distant cottages & rolling hills while keeping foreground puppets & hero facade razor sharp.
