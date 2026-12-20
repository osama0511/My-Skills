"""blender_camera_rig.py: High-Energy Speed-Ramped Cinematic Camera Rig for Blender 5.2/5.3.

Empirically calibrated from /rea-video (reverse-video measure.py + compare.py + 30fps strips.py) across 7 clips:
- 3-Node Living Rig Hierarchy:
    * Camera_Root (Empty): 3D orbit/dolly/crane trajectory + subtle F-Curve NOISE micro-drift
    * Camera_Aim (Empty, child of Camera_Root): TRACK_TO aimed cleanly at Camera_Target (horizon-locked Z-up)
    * Camera (child of Camera_Aim): Independent local Z-axis Dynamic Roll (Dutch bank ±2..6 deg),
      Punch-In Focal Zoom (50-85mm), and automatic DoF focus locked to Camera_Target
- Custom Blender 5.x Slotted-Action Bezier Easing Engine:
    * True Expo-Out, Whip Speed-Ramp, Cut-the-Curve & 3-4 frame Back-Out Overshoot landings
    * Zero slow boring drifts, zero dead linear stops, zero nausea wobble
- Built-in Restrained EEVEE Motion Blur (shutter = 0.28) for silky peak-whip streaks while keeping hero crisp
"""

import json
import math
from pathlib import Path

import bpy
from mathutils import Euler, Vector

PRESETS_PATH = Path(__file__).resolve().parent.parent / "presets" / "camera_presets.json"


def load_camera_presets(presets_path: Path = None) -> dict:
    p = Path(presets_path) if presets_path else PRESETS_PATH
    return json.loads(p.read_text(encoding="utf-8"))


def _iter_fcurves(action):
    """Yield FCurves across both Blender 5.x Slotted Actions and Blender 4.x legacy actions."""
    if action is None:
        return
    if hasattr(action, "fcurves"):
        for fc in action.fcurves:
            yield fc
        return
    for layer in getattr(action, "layers", ()):
        for strip in getattr(layer, "strips", ()):
            for cb in getattr(strip, "channelbags", ()):
                for fc in getattr(cb, "fcurves", ()):
                    yield fc


def _link_obj(obj, col_name: str = None):
    if col_name and col_name in bpy.data.collections:
        col = bpy.data.collections[col_name]
    else:
        col = bpy.context.scene.collection
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def _orbit_pos(center: Vector, azim_deg: float, dist_m: float, elev_m: float) -> Vector:
    """Compute Blender Z-up camera world position around center (azim=0 is front -Y, +azim moves right +X)."""
    rad = math.radians(azim_deg)
    return Vector((center.x + dist_m * math.sin(rad), center.y - dist_m * math.cos(rad), elev_m))


def create_living_camera_rig(
    name: str = "StudioCam",
    lens_mm: float = 56.0,
    dof_fstop: float = 3.2,
    sensor_width: float = 36.0,
    enable_motion_blur: bool = True,
    shutter: float = 0.28,
    col_name: str = None,
) -> dict:
    """Create the 3-node High-Energy Rig: Camera_Root -> Camera_Aim (TRACK_TO) -> Camera (Dynamic Roll + DoF)."""
    root = bpy.data.objects.new("Camera_Root", None)
    root.empty_display_type = "PLAIN_AXES"
    root.empty_display_size = 0.35
    _link_obj(root, col_name)

    target = bpy.data.objects.new("Camera_Target", None)
    target.empty_display_type = "SPHERE"
    target.empty_display_size = 0.14
    target.location = Vector((0.0, 0.0, 1.00))
    _link_obj(target, col_name)

    # Intermediate aim empty lets TRACK_TO handle orientation while Camera applies clean local Z Dynamic Roll!
    aim = bpy.data.objects.new("Camera_Aim", None)
    aim.empty_display_type = "ARROWS"
    aim.empty_display_size = 0.20
    aim.parent = root
    aim.location = Vector((0.0, 0.0, 0.0))
    _link_obj(aim, col_name)

    trk = aim.constraints.new("TRACK_TO")
    trk.target = target
    trk.track_axis = "TRACK_NEGATIVE_Z"
    trk.up_axis = "UP_Y"
    trk.influence = 1.0

    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = max(50.0, min(85.0, float(lens_mm)))
    cam_data.sensor_width = sensor_width
    cam_data.clip_start = 0.08
    cam_data.clip_end = 150.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = max(2.4, min(5.6, float(dof_fstop)))
    cam_data.dof.aperture_blades = 7

    cam = bpy.data.objects.new(name, cam_data)
    cam.parent = aim
    cam.location = Vector((0.0, 0.0, 0.0))
    cam.rotation_mode = "XYZ"
    cam.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")
    _link_obj(cam, col_name)

    sc = bpy.context.scene
    sc.camera = cam
    if enable_motion_blur:
        sc.render.use_motion_blur = True
        sc.render.motion_blur_shutter = float(shutter)
        try:
            sc.render.motion_blur_position = "CENTER"
        except Exception:
            pass

    return {"root": root, "aim": aim, "target": target, "camera": cam}


def apply_custom_bezier_easing(
    obj_or_data,
    segment_curves: list,
    data_paths=("location", "lens", "rotation_euler"),
):
    """Apply custom FREE Bezier handle curves per segment [(f_start, f_end, ease_spec_dict), ...]."""
    ad = getattr(obj_or_data, "animation_data", None)
    if not ad or not ad.action:
        return

    for fc in _iter_fcurves(ad.action):
        if data_paths and fc.data_path not in data_paths:
            continue
        kps = fc.keyframe_points
        n = len(kps)
        if n < 2:
            continue

        for kp in kps:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = "FREE"
            kp.handle_right_type = "FREE"

        for i in range(n - 1):
            kp0, kp1 = kps[i], kps[i + 1]
            f0, v0 = float(kp0.co.x), float(kp0.co.y)
            f1, v1 = float(kp1.co.x), float(kp1.co.y)
            df = max(1.0, f1 - f0)
            dv = v1 - v0

            spec = None
            for sf0, sf1, sp in segment_curves:
                if f0 >= sf0 - 1.5 and f1 <= sf1 + 1.5:
                    spec = sp
                    break
            if spec is None:
                spec = {"out_x": 0.36, "out_y": 0.0, "in_x": 0.45, "in_y": 0.0}

            ox = float(spec.get("out_x", 0.36))
            oy = float(spec.get("out_y", 0.0))
            ix = float(spec.get("in_x", 0.45))
            iy = float(spec.get("in_y", 0.0))

            kp0.handle_right = (f0 + df * ox, v0 + dv * oy)
            kp1.handle_left = (f1 - df * ix, v1 - dv * iy)

        fc.update()


def add_micro_drift(
    rig: dict,
    root_amp_m: float = 0.008,
    target_amp_m: float = 0.004,
    noise_scale_frames: float = 38.0,
    depth: int = 2,
    seed: int = 17,
):
    """Layer subtle living micro-drift via F-Curve NOISE modifiers on Camera_Root & Camera_Target."""
    pairs = [
        (rig["root"], root_amp_m, (1.0, 0.45, 0.85)),
        (rig["target"], target_amp_m, (0.70, 0.30, 0.75)),
    ]
    for obj, base_amp, axis_weights in pairs:
        if base_amp <= 0 or not obj.animation_data or not obj.animation_data.action:
            continue
        for fc in _iter_fcurves(obj.animation_data.action):
            if fc.data_path != "location":
                continue
            idx = fc.array_index
            amp = base_amp * axis_weights[idx]
            if amp <= 1e-5:
                continue
            mod = fc.modifiers.new(type="NOISE")
            mod.scale = float(noise_scale_frames) + idx * 7.0
            mod.strength = float(amp)
            mod.depth = int(depth)
            mod.phase = float(seed * 3.7 + idx * 11.3)
            mod.offset = float(seed * 1.9 + idx * 5.1)


def choreograph_beats(
    rig: dict,
    beats: list,
    subject_center=(0.0, 0.0, 0.0),
    fps: int = 30,
    presets_data: dict = None,
    enable_micro_drift: bool = True,
    drift_seed: int = 17,
):
    """Choreograph high-energy speed-ramped multi-beat sequences (0.6-1.8s beats) with Back-Out overshoot & Dynamic Roll."""
    cfg = presets_data or load_camera_presets()
    presets = cfg["presets"]
    easing_lib = cfg["easing_curves"]
    defaults = cfg["diorama_defaults"]
    center = Vector(subject_center)

    root = rig["root"]
    target = rig["target"]
    cam = rig["camera"]

    root_segments = []
    target_segments = []
    lens_segments = []
    roll_segments = []

    for bi, b in enumerate(beats):
        pname = b.get("preset", "snap_punch_in")
        p = presets[pname]
        mot = p["motion"]

        f0 = max(1, int(round(float(b["start_s"]) * fps)) + 1)
        f1 = max(f0 + 6, int(round(float(b["end_s"]) * fps)) + 1)
        dur_f = f1 - f0

        az0, az1 = b.get("azim_deg", mot["azim_deg"])
        d0, d1 = b.get("dist_m", mot["dist_m"])
        z0, z1 = b.get("elev_m", mot["elev_m"])
        l0, l1 = b.get("lens_mm", p["lens_mm"])
        t_off0, t_off1 = b.get("target_offset", mot["target_offset"])
        roll_keys = b.get("dynamic_roll_deg", p.get("dynamic_roll_deg", [0.0, 0.0]))
        ease_key = b.get("easing", p.get("easing", "expo_back_overshoot"))
        ease_spec = easing_lib.get(ease_key, easing_lib["expo_back_overshoot"])
        lag_f = int(b.get("target_lag_frames", p.get("target_lag_frames", 3)))

        overshoot_pct = float(b.get("overshoot_pct", ease_spec.get("overshoot_pct", 0.0)))
        overshoot_f = int(b.get("overshoot_frames", ease_spec.get("overshoot_frames", 0)))

        if "dof_fstop" in b or "dof_fstop" in p:
            cam.data.dof.aperture_fstop = float(b.get("dof_fstop", p["dof_fstop"]))
            cam.data.dof.keyframe_insert("aperture_fstop", frame=f0)

        p_start = _orbit_pos(center, az0, d0, z0)
        p_end = _orbit_pos(center, az1, d1, z1)

        # Start pose
        if bi == 0 or b.get("hard_cut", False):
            root.location = p_start
            root.keyframe_insert("location", frame=f0)
            target.location = center + Vector(t_off0)
            target.keyframe_insert("location", frame=f0)
            cam.data.lens = max(50.0, min(85.0, float(l0)))
            cam.data.keyframe_insert("lens", frame=f0)
            cam.rotation_euler = Euler((0.0, 0.0, math.radians(float(roll_keys[0]))), "XYZ")
            cam.keyframe_insert("rotation_euler", frame=f0)

        # Split beat into: (1) High-energy kinetic surge + (2) Back-Out overshoot recoil + (3) residual micro-creep!
        # Matches reverse-video strips.py: peak in first 25-45% of beat, 3-4f overshoot, residual 2% drift (zero dead stop!)
        surge_ratio = float(b.get("surge_ratio", 0.52 if ease_key in ("expo_back_overshoot", "cut_the_curve") else 0.68))
        f_land = f0 + max(5, int(round(dur_f * surge_ratio)))
        has_creep = (f1 - f_land) >= 6

        # Curved orbital midpoint during rapid wide sweeps (>22 deg) so whip-orbit arcs cleanly around subject
        arc_span = abs(az1 - az0)
        if arc_span >= 22.0 and (f_land - f0) >= 10:
            f_mid = f0 + int(round((f_land - f0) * 0.48))
            az_m = 0.52 * az1 + 0.48 * az0
            d_m = 0.5 * (d0 + d1) + float(b.get("mid_arc_pull", 0.14))
            z_m = 0.5 * (z0 + z1) + float(b.get("mid_elev_bow", 0.04))
            root.location = _orbit_pos(center, az_m, d_m, z_m)
            root.keyframe_insert("location", frame=f_mid)
            root_segments.append((f0, f_mid, {"out_x": 0.26, "out_y": 0.06, "in_x": 0.30, "in_y": 0.38}))
            root_segments.append((f_mid, f_land, {"out_x": 0.25, "out_y": 0.38, "in_x": 0.62, "in_y": 0.0}))
        else:
            root_segments.append((f0, f_land, ease_spec))

        # Back-Out Overshoot on rapid landing (empirical 3-4f second bump from reverse-video strips!)
        if overshoot_pct > 0.005 and overshoot_f >= 2 and has_creep:
            az_ov = az1 + (az1 - az0) * overshoot_pct
            d_ov = d1 + (d1 - d0) * overshoot_pct
            z_ov = z1 + (z1 - z0) * overshoot_pct
            root.location = _orbit_pos(center, az_ov, d_ov, z_ov)
            root.keyframe_insert("location", frame=f_land)

            f_settle = min(f1 - 2, f_land + overshoot_f)
            root.location = p_end
            root.keyframe_insert("location", frame=f_settle)
            root_segments.append((f_land, f_settle, {"out_x": 0.35, "out_y": 0.0, "in_x": 0.45, "in_y": 0.0}))

            # Subtle residual creep to end of beat (zero dead freeze!)
            if f1 - f_settle >= 3:
                creep_d = d1 - 0.055 if d1 <= d0 else d1 + 0.04
                creep_az = az1 + (1.6 if az1 >= az0 else -1.6)
                root.location = _orbit_pos(center, creep_az, creep_d, z1 + 0.01)
                root.keyframe_insert("location", frame=f1)
                root_segments.append((f_settle, f1, {"out_x": 0.35, "out_y": 0.35, "in_x": 0.35, "in_y": 0.35}))
        else:
            root.location = p_end
            root.keyframe_insert("location", frame=f_land if has_creep else f1)
            if has_creep:
                creep_d = d1 - 0.06 if d1 <= d0 else d1 + 0.05
                creep_az = az1 + (1.8 if az1 >= az0 else -1.8)
                root.location = _orbit_pos(center, creep_az, creep_d, z1 + 0.012)
                root.keyframe_insert("location", frame=f1)
                root_segments.append((f_land, f1, {"out_x": 0.35, "out_y": 0.35, "in_x": 0.35, "in_y": 0.35}))

        # Smooth-damped Camera_Target tracking with fast snappy follow lag (2-3f)
        tf_land = min(f1, f_land + lag_f)
        target.location = center + Vector(t_off1)
        target.keyframe_insert("location", frame=tf_land)
        target_segments.append((f0, tf_land, easing_lib["smooth_ease_in_out"]))
        if tf_land < f1:
            target.location = center + Vector(t_off1) + Vector((0.0, 0.0, 0.008))
            target.keyframe_insert("location", frame=f1)
            target_segments.append((tf_land, f1, easing_lib["smooth_ease_in_out"]))

        # Focal Length Punch-In Zoom (clamped cleanly inside 50-85mm diorama optics!)
        l_target = max(50.0, min(85.0, float(l1)))
        if overshoot_pct > 0.01 and has_creep and abs(l1 - l0) >= 4.0:
            l_ov = max(50.0, min(85.0, l_target + (l1 - l0) * overshoot_pct * 1.4))
            cam.data.lens = l_ov
            cam.data.keyframe_insert("lens", frame=f_land)
            lens_segments.append((f0, f_land, ease_spec))
            f_ls = min(f1 - 1, f_land + max(3, overshoot_f))
            cam.data.lens = l_target
            cam.data.keyframe_insert("lens", frame=f_ls)
            lens_segments.append((f_land, f_ls, easing_lib["smooth_ease_in_out"]))
            if f1 > f_ls:
                cam.data.lens = min(85.0, l_target + 0.8)
                cam.data.keyframe_insert("lens", frame=f1)
                lens_segments.append((f_ls, f1, easing_lib["smooth_ease_in_out"]))
        else:
            cam.data.lens = l_target
            cam.data.keyframe_insert("lens", frame=f_land if has_creep else f1)
            lens_segments.append((f0, f_land if has_creep else f1, ease_spec))
            if has_creep:
                cam.data.lens = min(85.0, l_target + 0.8)
                cam.data.keyframe_insert("lens", frame=f1)
                lens_segments.append((f_land, f1, easing_lib["smooth_ease_in_out"]))

        # Dynamic Z-Roll (Dutch tilt bank peaking mid-whip and settling cleanly to 0 deg!)
        if len(roll_keys) >= 3:
            f_rpeak = f0 + max(3, int(round((f_land - f0) * 0.42)))
            cam.rotation_euler = Euler((0.0, 0.0, math.radians(float(roll_keys[1]))), "XYZ")
            cam.keyframe_insert("rotation_euler", frame=f_rpeak)
            roll_segments.append((f0, f_rpeak, {"out_x": 0.25, "out_y": 0.45, "in_x": 0.40, "in_y": 0.0}))
            cam.rotation_euler = Euler((0.0, 0.0, math.radians(float(roll_keys[2]))), "XYZ")
            cam.keyframe_insert("rotation_euler", frame=min(f1, f_land + 3))
            roll_segments.append((f_rpeak, min(f1, f_land + 3), easing_lib["smooth_ease_in_out"]))
        elif len(roll_keys) == 2:
            cam.rotation_euler = Euler((0.0, 0.0, math.radians(float(roll_keys[1]))), "XYZ")
            cam.keyframe_insert("rotation_euler", frame=min(f1, f_land + 2))
            roll_segments.append((f0, min(f1, f_land + 2), ease_spec))

    apply_custom_bezier_easing(root, root_segments, data_paths=("location",))
    apply_custom_bezier_easing(target, target_segments, data_paths=("location",))
    apply_custom_bezier_easing(cam.data, lens_segments, data_paths=("lens",))
    apply_custom_bezier_easing(cam, roll_segments, data_paths=("rotation_euler",))

    if enable_micro_drift and defaults["micro_drift"]["enabled"]:
        md = defaults["micro_drift"]
        add_micro_drift(
            rig,
            root_amp_m=md["root_pos_amp_m"],
            target_amp_m=md["target_pos_amp_m"],
            noise_scale_frames=md["noise_scale_frames"],
            depth=md["noise_depth"],
            seed=drift_seed,
        )

    return rig
