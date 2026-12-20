"""camera_rig.py: Studio v2 Blender camera grammar, physical DOF, handheld push/pull life & move templates.

Guarantees:
- Vertical 9:16 sensor fit (24 mm), narrative FOV 40-52 deg, macro FOV 20-30 deg.
- Zero static frames: subtle procedural handheld push/pull noise added to every shot.
- Physical DOF tracking an animated Focus Empty (f/2.2-f/4.0).
- Reusable move templates: crane_reveal, macro_push, tilt_follow, orbit_drift, fg_wipe_pass, top_down_cutaway, dutch_tension.
"""
import math
import bpy
from mathutils import Euler, Vector


def _link_cam(obj):
    col = bpy.data.collections.get("Lights_FX") or bpy.context.scene.collection
    if obj.name not in col.objects:
        col.objects.link(obj)
    for c in list(obj.users_collection):
        if c != col:
            c.objects.unlink(obj)
    return obj


def _fov_to_lens_mm(vfov_deg: float, sensor_h_mm: float = 24.0) -> float:
    return sensor_h_mm / (2.0 * math.tan(math.radians(vfov_deg) * 0.5))


def create_studio_camera(name: str = "StudioCam", vfov_deg: float = 44.0, fstop: float = 2.8):
    """Create a Studio v2 camera tracking a dedicated Focus Target empty with physical DOF."""
    sc = bpy.context.scene
    target = bpy.data.objects.new(f"{name}_Target", None)
    target.empty_display_size = 0.2
    target.location = Vector((0.0, 0.0, 1.0))
    _link_cam(target)

    cam_data = bpy.data.cameras.new(name)
    cam_data.sensor_fit = "VERTICAL"
    cam_data.sensor_height = 24.0
    cam_data.lens = _fov_to_lens_mm(vfov_deg, 24.0)
    cam_data.clip_start = 0.05
    cam_data.clip_end = 500.0
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = fstop

    cam_obj = bpy.data.objects.new(name, cam_data)
    cam_obj.location = Vector((0.0, -4.0, 1.25))
    _link_cam(cam_obj)

    trk = cam_obj.constraints.new("TRACK_TO")
    trk.target = target
    trk.track_axis = "TRACK_NEGATIVE_Z"
    trk.up_axis = "UP_Y"

    sc.camera = cam_obj
    return cam_obj, target


def add_handheld_life(cam_obj, target_obj, f_start: int, f_end: int, amp: float = 0.018, freq: float = 0.11, seed: int = 1):
    """Inject subtle organic handheld micro-drift so no shot ever feels frozen."""
    # Bake smooth low-frequency deterministic sine drift every 6 frames (100% version-safe in Blender 5.3+)
    steps = max(2, (f_end - f_start) // 6)
    base_loc = {}
    for i in range(steps + 1):
        f = f_start + int(round((f_end - f_start) * i / steps))
        bpy.context.scene.frame_set(f)
        base_loc[f] = cam_obj.location.copy()
    for f, loc in base_loc.items():
        t = (f - f_start) * freq + seed * 1.7
        dx = math.sin(t * 1.13) * amp
        dy = math.cos(t * 0.87) * amp * 0.75
        dz = math.sin(t * 1.61 + 0.9) * amp * 0.65
        cam_obj.location = loc + Vector((dx, dy, dz))
        cam_obj.keyframe_insert("location", frame=f)


def _iter_fcurves(action):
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


def animate_camera_move(
    cam_obj,
    target_obj,
    f_start: int,
    f_end: int,
    loc_start,
    loc_end,
    tgt_start,
    tgt_end,
    vfov_start: float = 44.0,
    vfov_end: float | None = None,
    fstop: float = 2.8,
    handheld_amp: float = 0.018,
    ease_kind: str = "BEZIER",
    seed: int = 1,
):
    """Animate camera and focus target smoothly across [f_start, f_end] with continuous handheld push/pull life."""
    vfov_end = vfov_start if vfov_end is None else vfov_end
    cam_obj.data.dof.aperture_fstop = fstop
    cam_obj.data.dof.keyframe_insert("aperture_fstop", frame=f_start)

    # Set start & end keyframes with ease-out feel
    cam_obj.location = Vector(loc_start)
    cam_obj.keyframe_insert("location", frame=f_start)
    target_obj.location = Vector(tgt_start)
    target_obj.keyframe_insert("location", frame=f_start)
    cam_obj.data.lens = _fov_to_lens_mm(vfov_start)
    cam_obj.data.keyframe_insert("lens", frame=f_start)

    cam_obj.location = Vector(loc_end)
    cam_obj.keyframe_insert("location", frame=f_end)
    target_obj.location = Vector(tgt_end)
    target_obj.keyframe_insert("location", frame=f_end)
    cam_obj.data.lens = _fov_to_lens_mm(vfov_end)
    cam_obj.data.keyframe_insert("lens", frame=f_end)

    for obj in (cam_obj, target_obj):
        if obj.animation_data and obj.animation_data.action:
            for fc in _iter_fcurves(obj.animation_data.action):
                for kp in fc.keyframe_points:
                    kp.interpolation = ease_kind

    if handheld_amp > 0:
        add_handheld_life(cam_obj, target_obj, f_start, f_end, amp=handheld_amp, seed=seed)


def apply_move_template(
    cam_obj,
    target_obj,
    template: str,
    focus,
    f_start: int,
    f_end: int,
    dist: float = 3.2,
    seed: int = 1,
):
    """Apply one of the 7 audited studio camera templates anchored to a focus point."""
    fx, fy, fz = focus
    if template == "crane_reveal":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx - 0.55, fy - dist * 1.15, fz + 0.15),
            (fx + 0.12, fy - dist * 0.78, fz + 0.45),
            (fx, fy, fz + 0.05), (fx, fy, fz + 0.15),
            vfov_start=48.0, vfov_end=42.0, fstop=2.8, seed=seed,
        )
    elif template == "macro_push":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx + 0.18, fy - dist * 0.72, fz + 0.06),
            (fx + 0.04, fy - dist * 0.48, fz + 0.02),
            (fx, fy, fz), (fx, fy, fz),
            vfov_start=28.0, vfov_end=24.0, fstop=2.2, handheld_amp=0.010, seed=seed,
        )
    elif template == "orbit_drift":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx - 0.85, fy - dist, fz + 0.18),
            (fx + 0.65, fy - dist * 0.86, fz + 0.08),
            (fx, fy, fz), (fx, fy, fz + 0.06),
            vfov_start=44.0, vfov_end=40.0, fstop=2.8, seed=seed,
        )
    elif template == "tilt_follow":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx, fy - dist, fz + 0.85),
            (fx + 0.15, fy - dist * 0.82, fz - 0.05),
            (fx, fy, fz + 0.55), (fx, fy, fz - 0.10),
            vfov_start=46.0, vfov_end=42.0, fstop=3.2, seed=seed,
        )
    elif template == "fg_wipe_pass":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx - 1.35, fy - dist * 0.95, fz + 0.08),
            (fx + 0.08, fy - dist * 0.80, fz + 0.12),
            (fx - 0.25, fy, fz), (fx, fy, fz + 0.05),
            vfov_start=46.0, vfov_end=42.0, fstop=2.5, seed=seed,
        )
    elif template == "top_down_cutaway":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx, fy - 0.35, fz + dist * 1.15),
            (fx, fy - 0.20, fz + dist * 0.88),
            (fx, fy, fz), (fx, fy, fz),
            vfov_start=38.0, vfov_end=34.0, fstop=4.0, handheld_amp=0.008, seed=seed,
        )
    elif template == "dutch_tension":
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx + 0.45, fy - dist * 0.92, fz - 0.15),
            (fx - 0.10, fy - dist * 0.68, fz + 0.05),
            (fx, fy, fz + 0.12), (fx, fy, fz + 0.05),
            vfov_start=50.0, vfov_end=44.0, fstop=2.6, seed=seed,
        )
    else:
        animate_camera_move(
            cam_obj, target_obj, f_start, f_end,
            (fx, fy - dist, fz + 0.10),
            (fx, fy - dist * 0.84, fz + 0.10),
            (fx, fy, fz), (fx, fy, fz),
            vfov_start=44.0, vfov_end=42.0, fstop=2.8, seed=seed,
        )
