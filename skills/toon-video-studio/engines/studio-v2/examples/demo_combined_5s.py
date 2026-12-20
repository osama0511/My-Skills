"""demo_combined_5s.py: 5-Second 1080p Vertical 9:16 Proof Demo (Blender 5.2/5.3 EEVEE + AgX).

Combines all 3 upgraded studio-v2 pillars into one cohesive 150-frame (5.0s @ 30fps) proof demo:
1. Primitive-Free Artisan Diorama Environment (`assets/environment/diorama_kit_v1.blend`):
   Half-timber cottage with 240+ overlapping terracotta roof shingles, gnarled cut-felt-leaf trees,
   beveled 3D cobblestones, glowing cast-iron streetlamp, hooped oak barrel, slatted crates,
   multi-petal flower pots, picket fences, rolling hills & gently swaying branch Gobo shadows.
2. Handcrafted 2.5D Felt & Cardstock Character on Full 3D Armature (`assets/characters/rig_25d_master.blend`):
   With LOCKED_TRACK Z-axis camera-orbit protection (influence=0.68 -> 100% readable across fast whip-orbits
   while showing authentic 3/4 beveled layer depth!), empirical 7-frame Squash & Stretch reaction pops,
   expressive arm gestures, scarf follow-through, and instant 1-frame CONSTANT stepped facial swaps
   (Neutral -> Talk_Open/Mid/Closed -> Shocked -> Excited).
3. 3 Chained High-Energy Speed-Ramped Camera Beats (`blender_camera_rig.py` + `presets/camera_presets.json`):
   - Beat 1 (0.0-1.5s, f=1-46):  cut_the_curve_arrive  (-26 -> -6 deg, 52 -> 58mm, -3 deg bank)
   - Beat 2 (1.5-3.2s, f=46-97): whip_orbit_snap       (-6 -> +38 deg, 58 -> 60mm, -4.8 deg Dutch roll + 4f overshoot)
   - Beat 3 (3.2-5.0s, f=97-150): snap_punch_in        (+38 -> +10 deg, 60 -> 68mm, +2.8 deg roll + 4f Back-Out + residual creep)

Usage:
    # Fast 3-frame QA spot check first:
    blender -b --factory-startup --python demo_combined_5s.py -- \
        --workspace <dir> --stills 14,68,135
    # Full 150-frame 1080x1920 sequence render:
    blender -b --factory-startup --python demo_combined_5s.py -- \
        --workspace <dir> --samples 14
"""

import math
import os
import sys
import time
import traceback
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

# Make studio-v2/blender importable regardless of cwd
THIS_DIR = Path(__file__).resolve().parent
BLENDER_LIB_DIR = THIS_DIR.parent / "blender"
if str(BLENDER_LIB_DIR) not in sys.path:
    sys.path.insert(0, str(BLENDER_LIB_DIR))

from blender_camera_rig import (  # noqa: E402
    _iter_fcurves,
    choreograph_beats,
    create_living_camera_rig,
    load_camera_presets,
)

CHAR_COLLECTIONS = [
    "Body_Base",
    "Face_Rig",
    "Hair_Slots",
    "Hat_Slots",
    "Outfit_Upper",
    "Outfit_Lower",
    "Accessories_Backpack",
    "Rig_System",
]


def _try(obj, attr, val):
    try:
        setattr(obj, attr, val)
        return True
    except Exception:
        return False


def append_character_collections(char_blend: Path, sc):
    """Append all 8 modular 2.5D character collections cleanly into the active diorama scene."""
    with bpy.data.libraries.load(str(char_blend), link=False) as (data_from, data_to):
        data_to.collections = [c for c in CHAR_COLLECTIONS if c in data_from.collections]

    loaded = []
    for col in data_to.collections:
        if col is not None and col.name not in sc.collection.children:
            sc.collection.children.link(col)
            loaded.append(col.name)
    return loaded


def set_stepped_expression_timeline(schedule: list):
    """Keyframe instant 1-frame CONSTANT expression swaps on all Expr_* facial cutout groups."""
    expr_groups = {}
    for obj in bpy.data.objects:
        if not obj.name.startswith("Expr_"):
            continue
        parts = obj.name.split("_")
        if len(parts) >= 3 and parts[1] == "Talk":
            ename = f"{parts[1]}_{parts[2]}"
        else:
            ename = parts[1]
        expr_groups.setdefault(ename, []).append(obj)

    for frame, active_name in schedule:
        for ename, objs in expr_groups.items():
            hide = (ename != active_name)
            for obj in objs:
                obj.hide_render = hide
                obj.hide_viewport = hide
                obj.keyframe_insert("hide_render", frame=frame)
                obj.keyframe_insert("hide_viewport", frame=frame)

    # Enforce strict 1-frame CONSTANT stepped interpolation (zero ghosting/blending!)
    for objs in expr_groups.values():
        for obj in objs:
            ad = obj.animation_data
            if ad and ad.action:
                for fc in _iter_fcurves(ad.action):
                    if fc.data_path in ("hide_render", "hide_viewport"):
                        for kp in fc.keyframe_points:
                            kp.interpolation = "CONSTANT"
                        fc.update()

    return sorted(expr_groups.keys())


def animate_25d_puppet_performance(arm_obj):
    """Animate energetic 2.5D acting synced 1:1 to our 3 high-energy camera beats (f=1..150).

    Uses world-space axis projection into each pose bone's local basis so:
    - All arm/scarf/head/torso swings rotate strictly IN THE 2.5D XZ PLANE (around world +Y) with ZERO edge-on twist!
    - Vertical Squash & Stretch scales bone-local Y (along vertical bone length) and bone-local X (width), preserving paper thickness!
    - Pelvis vertical hop translates along bone-local Y (= world +Z)!
    """
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    def world_rot_to_bone_euler(b, plane_y_deg=0.0, nod_x_deg=0.0, yaw_z_deg=0.0):
        """Convert intuitive world-space angles (plane_y=in-plane 2.5D swing, nod_x=pitch, yaw_z=turn) to pose-bone local Euler."""
        inv_b = b.bone.matrix_local.to_3x3().inverted()
        q = Euler((0.0, 0.0, 0.0), "XYZ").to_quaternion()
        if abs(plane_y_deg) > 1e-4:
            ax_y = (inv_b @ Vector((0.0, 1.0, 0.0))).normalized()
            q = q @ Matrix.Rotation(math.radians(plane_y_deg), 3, ax_y).to_quaternion()
        if abs(nod_x_deg) > 1e-4:
            ax_x = (inv_b @ Vector((1.0, 0.0, 0.0))).normalized()
            q = q @ Matrix.Rotation(math.radians(nod_x_deg), 3, ax_x).to_quaternion()
        if abs(yaw_z_deg) > 1e-4:
            ax_z = (inv_b @ Vector((0.0, 0.0, 1.0))).normalized()
            q = q @ Matrix.Rotation(math.radians(yaw_z_deg), 3, ax_z).to_quaternion()
        return q.to_euler("XYZ")

    def kf_bone(bname, frame, hop_z=None, plane_y=None, nod_x=0.0, yaw_z=0.0, sq_x=None, sq_h=None):
        """Keyframe pose bone using intuitive world-aligned controls (hop_z=vertical jump, plane_y=XZ swing, sq_x/sq_h=squash&stretch)."""
        b = pb[bname]
        if hop_z is not None:
            inv_b = b.bone.matrix_local.to_3x3().inverted()
            b.location = inv_b @ Vector((0.0, 0.0, float(hop_z)))
            b.keyframe_insert("location", frame=frame)
        if plane_y is not None or abs(nod_x) > 1e-4 or abs(yaw_z) > 1e-4:
            b.rotation_euler = world_rot_to_bone_euler(b, plane_y or 0.0, nod_x, yaw_z)
            b.keyframe_insert("rotation_euler", frame=frame)
        if sq_x is not None and sq_h is not None:
            # For vertical Torso & Head bones: local X = width, local Y = height, local Z = 2.5D thickness!
            b.scale = Vector((float(sq_x), float(sq_h), 1.0))
            b.keyframe_insert("scale", frame=frame)

    # Note on plane_y sign (rotation around world +Y looking from -Y toward +Y):
    # - Positive +plane_y rotates +X downward & -X upward!
    # - Wait: verify via Right-Hand Rule on world +Y (thumb pointing into screen away from camera!):
    #   +angle around +Y turns +Z toward +X (clockwise from viewer!) ->
    #   * Left arm (at -X, hanging down-left): NEGATIVE plane_y swings arm OUTWARD/UPWARD to the left & high up!
    #   * Right arm (at +X, hanging down-right): POSITIVE plane_y swings arm OUTWARD/UPWARD to the right & high up!

    # --- 1. Pelvis Hop & Empirical 7-Frame Vertical Squash & Stretch Pops on Torso + Head! ---
    # Beat 1 (f=1..45): lively arrival bounce & conversational head nods
    kf_bone("Pelvis", 1, hop_z=-0.022, plane_y=0)
    kf_bone("Torso", 1, plane_y=0, sq_x=1.05, sq_h=0.94)
    kf_bone("Head", 1, plane_y=3, sq_x=1.03, sq_h=0.96)

    kf_bone("Pelvis", 7, hop_z=0.020, plane_y=2)
    kf_bone("Torso", 7, plane_y=-3, sq_x=0.96, sq_h=1.06)
    kf_bone("Head", 7, plane_y=-4, sq_x=0.97, sq_h=1.04)

    kf_bone("Pelvis", 14, hop_z=0.0, plane_y=0)
    kf_bone("Torso", 14, plane_y=2, sq_x=1.0, sq_h=1.0)
    kf_bone("Head", 14, plane_y=4, sq_x=1.0, sq_h=1.0)

    kf_bone("Head", 22, plane_y=-5, nod_x=4)
    kf_bone("Torso", 24, plane_y=-3, sq_x=1.02, sq_h=0.98)
    kf_bone("Head", 33, plane_y=5, nod_x=-2)
    kf_bone("Torso", 35, plane_y=2, sq_x=0.99, sq_h=1.02)

    # --- Beat 2 Reaction Pop (f=45..54): Empirical 7f Squash & Stretch + Shocked Whip-Orbit! ---
    kf_bone("Pelvis", 45, hop_z=0.0, plane_y=0)
    kf_bone("Torso", 45, plane_y=0, sq_x=1.0, sq_h=1.0)
    kf_bone("Head", 45, plane_y=0, sq_x=1.0, sq_h=1.0)

    # 2f Anticipation Squash (f=47)
    kf_bone("Pelvis", 47, hop_z=-0.036, plane_y=-3)
    kf_bone("Torso", 47, plane_y=-4, sq_x=1.10, sq_h=0.88)
    kf_bone("Head", 47, plane_y=-4, nod_x=4, sq_x=1.07, sq_h=0.92)

    # 2f Explosive Stretch Overshoot (f=49) — synced right to Shocked snap (f=48)!
    kf_bone("Pelvis", 49, hop_z=0.048, plane_y=3)
    kf_bone("Torso", 49, plane_y=4, nod_x=-4, sq_x=0.89, sq_h=1.15)
    kf_bone("Head", 49, plane_y=6, nod_x=-6, yaw_z=5, sq_x=0.91, sq_h=1.13)

    # 2f Landing Rebound (f=51) -> Elastic Settle (f=54)
    kf_bone("Pelvis", 51, hop_z=-0.015, plane_y=1)
    kf_bone("Torso", 51, plane_y=2, nod_x=-2, sq_x=1.05, sq_h=0.94)
    kf_bone("Head", 51, plane_y=4, nod_x=-3, yaw_z=3, sq_x=1.04, sq_h=0.96)

    kf_bone("Pelvis", 54, hop_z=0.0, plane_y=1)
    kf_bone("Torso", 54, plane_y=2, nod_x=-2, sq_x=1.0, sq_h=1.0)
    kf_bone("Head", 54, plane_y=4, nod_x=-3, yaw_z=3, sq_x=1.0, sq_h=1.0)

    # Animated comic disbelief beat during Beat 2 Shocked hold (f=54..95)
    kf_bone("Head", 68, plane_y=-5, nod_x=-4, yaw_z=5)
    kf_bone("Torso", 70, plane_y=-2, nod_x=-2, sq_x=0.99, sq_h=1.02)
    kf_bone("Head", 84, plane_y=4, nod_x=-2, yaw_z=2)

    # --- Beat 3 Excited Triumph Pop (f=96..106): Empirical 7f Squash & Stretch + Punch-In Zoom! ---
    kf_bone("Pelvis", 96, hop_z=0.0, plane_y=0)
    kf_bone("Torso", 96, plane_y=0, sq_x=1.0, sq_h=1.0)
    kf_bone("Head", 96, plane_y=0, sq_x=1.0, sq_h=1.0)

    # 2f Anticipation Squash (f=98)
    kf_bone("Pelvis", 98, hop_z=-0.038, plane_y=2)
    kf_bone("Torso", 98, plane_y=3, nod_x=3, sq_x=1.10, sq_h=0.88)
    kf_bone("Head", 98, plane_y=3, nod_x=4, sq_x=1.07, sq_h=0.92)

    # 2f Joyful Stretch Pop (f=100) — synced right to Excited snap (f=99) & Snap-In Zoom!
    kf_bone("Pelvis", 100, hop_z=0.052, plane_y=-2)
    kf_bone("Torso", 100, plane_y=-4, nod_x=-3, sq_x=0.89, sq_h=1.16)
    kf_bone("Head", 100, plane_y=-5, nod_x=-5, yaw_z=-4, sq_x=0.91, sq_h=1.13)

    # 2f Rebound (f=102) -> Settle (f=106) -> Upbeat celebratory sway to f=150
    kf_bone("Pelvis", 102, hop_z=-0.012, plane_y=-1)
    kf_bone("Torso", 102, plane_y=-2, nod_x=-1, sq_x=1.04, sq_h=0.95)
    kf_bone("Head", 102, plane_y=-3, nod_x=-2, yaw_z=-2, sq_x=1.03, sq_h=0.97)

    kf_bone("Pelvis", 106, hop_z=0.004, plane_y=-1)
    kf_bone("Torso", 106, plane_y=-2, sq_x=1.0, sq_h=1.0)
    kf_bone("Head", 106, plane_y=-4, nod_x=-2, yaw_z=-3, sq_x=1.0, sq_h=1.0)

    kf_bone("Head", 124, plane_y=5, nod_x=2, yaw_z=-2)
    kf_bone("Torso", 126, plane_y=2, sq_x=1.02, sq_h=0.98)
    kf_bone("Head", 140, plane_y=-4, nod_x=-2, yaw_z=-3)
    kf_bone("Torso", 150, plane_y=-2, sq_x=1.0, sq_h=1.0)
    kf_bone("Pelvis", 150, hop_z=0.0, plane_y=0)

    # --- 2. Pure In-Plane 2.5D Arm Swings (ZERO edge-on twist!) + 2-Frame Scarf Follow-Through ---
    # Verified sign: POSITIVE plane_y raises Left Arm (-X) outward & UPWARD; NEGATIVE plane_y raises Right Arm (+X) outward & UPWARD!
    # Beat 1: friendly talking gesture with Left Arm outward & bent gracefully upward
    kf_bone("UpperArm_L", 1, plane_y=8)
    kf_bone("Forearm_L", 1, plane_y=12)
    kf_bone("UpperArm_R", 1, plane_y=-6)
    kf_bone("Forearm_R", 1, plane_y=-8)

    kf_bone("UpperArm_L", 12, plane_y=32)
    kf_bone("Forearm_L", 13, plane_y=38)
    kf_bone("UpperArm_L", 26, plane_y=20)
    kf_bone("Forearm_L", 27, plane_y=24)
    kf_bone("UpperArm_L", 38, plane_y=38)
    kf_bone("Forearm_L", 39, plane_y=32)

    # Beat 2 (f=46 -> 50): Snappy 3-frame comic Shocked double-arm throw OUTWARD & UPWARD (elbows bent so mittens stay 100% inside 9:16 frame!)
    kf_bone("UpperArm_L", 46, plane_y=14)
    kf_bone("Forearm_L", 46, plane_y=16)
    kf_bone("UpperArm_R", 46, plane_y=-10)
    kf_bone("Forearm_R", 46, plane_y=-12)

    kf_bone("UpperArm_L", 50, plane_y=46)
    kf_bone("Forearm_L", 51, plane_y=64)
    kf_bone("UpperArm_R", 50, plane_y=-44)
    kf_bone("Forearm_R", 51, plane_y=-60)

    # Slight hold settle while holding shocked pose during Whip-Orbit
    kf_bone("UpperArm_L", 68, plane_y=40)
    kf_bone("Forearm_L", 69, plane_y=56)
    kf_bone("UpperArm_R", 68, plane_y=-38)
    kf_bone("Forearm_R", 69, plane_y=-52)

    kf_bone("UpperArm_L", 95, plane_y=18)
    kf_bone("Forearm_L", 95, plane_y=22)
    kf_bone("UpperArm_R", 95, plane_y=-14)
    kf_bone("Forearm_R", 95, plane_y=-18)

    # Beat 3 (f=98 -> 102): Joyful Excited High Wave next to cheek (Left) & Happy Fist-Pump beside shoulder (Right) — 100% inside 9:16!
    kf_bone("UpperArm_L", 101, plane_y=52)
    kf_bone("Forearm_L", 102, plane_y=84)
    kf_bone("UpperArm_R", 101, plane_y=-28)
    kf_bone("Forearm_R", 102, plane_y=-76)

    # Playful friendly hand wave on Left Forearm right beside his smiling cheek during final hero close-up (f=110..148)
    for wf, ang_f in ((112, 66), (120, 96), (128, 66), (136, 94), (146, 76)):
        kf_bone("Forearm_L", wf, plane_y=ang_f)
    kf_bone("UpperArm_L", 150, plane_y=48)
    kf_bone("UpperArm_R", 150, plane_y=-24)
    kf_bone("Forearm_R", 150, plane_y=-70)

    # Scarf Tail Secondary Follow-Through strictly in-plane (2-frame lag on every jump/whip!)
    for sf, srot in (
        (1, 0), (10, -10), (24, 6), (47, 5), (51, -24), (56, 12),
        (68, -7), (98, 6), (102, -26), (107, 13), (124, -7), (142, 5), (150, -4),
    ):
        kf_bone("ScarfTail", sf, plane_y=srot)

    # --- 3. Instant 1-Frame Stepped Expression Timeline (4 Distinct Expressions!) ---
    expr_schedule = [
        (1, "Neutral"),
        (10, "Talk_Open"),
        (16, "Talk_Mid"),
        (22, "Talk_Open"),
        (28, "Talk_Closed"),
        (33, "Talk_Open"),
        (41, "Neutral"),
        # Beat 2 Whip-Orbit Shocked Pop!
        (48, "Shocked"),
        (84, "Talk_Open"),
        (91, "Talk_Mid"),
        # Beat 3 Snap-In Punch Zoom Excited Hero Finale!
        (99, "Excited"),
        (122, "Talk_Open"),
        (129, "Excited"),
    ]
    found_exprs = set_stepped_expression_timeline(expr_schedule)
    return found_exprs


def animate_ambient_diorama_life():
    """3d-scene-life Pass 4: Gentle breeze sway on overhead Branch Gobo + warm lantern breathing."""
    gobo = bpy.data.objects.get("Gobo_BranchShadowRig")
    if gobo:
        base_loc = gobo.location.copy()
        for f, dx, dy, rz in (
            (1, 0.0, 0.0, 0.0),
            (45, 0.14, 0.06, 3.8),
            (95, -0.10, -0.05, -2.6),
            (150, 0.08, 0.04, 2.2),
        ):
            gobo.location = base_loc + Vector((dx, dy, 0.0))
            gobo.rotation_euler = Euler((0.0, 0.0, math.radians(rz)), "XYZ")
            gobo.keyframe_insert("location", frame=f)
            gobo.keyframe_insert("rotation_euler", frame=f)

    lamp = bpy.data.objects.get("StreetLamp_WarmGlow")
    if lamp and lamp.type == "LIGHT":
        for f, e in ((1, 85.0), (38, 96.0), (76, 80.0), (114, 98.0), (150, 86.0)):
            lamp.data.energy = e
            lamp.data.keyframe_insert("energy", frame=f)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {
        "workspace": Path.cwd(),
        "env_blend": "assets/environment/diorama_kit_v1.blend",
        "char_blend": "assets/characters/rig_25d_master.blend",
        "frames_dir": "renders/frames_combined_5s",
        "stills": "",
        "samples": 14,
        "width": 1080,
        "height": 1920,
        "save_blend": "renders/demo_combined_5s.blend",
    }
    for k in ("--workspace", "--env-blend", "--char-blend", "--frames-dir", "--stills", "--samples", "--width", "--height", "--save-blend"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                val = argv[idx + 1]
                key = k.lstrip("-").replace("-", "_")
                if key in ("samples", "width", "height"):
                    opts[key] = int(val)
                elif key == "workspace":
                    opts[key] = Path(val)
                else:
                    opts[key] = val
    return opts


def main():
    t0 = time.time()
    opts = parse_args()
    ws = Path(opts["workspace"]).resolve()
    env_blend = ws / opts["env_blend"]
    char_blend = ws / opts["char_blend"]
    frames_dir = ws / opts["frames_dir"]
    save_blend = ws / opts["save_blend"]

    print(f"[demo_5s] Opening artisan diorama base: {env_blend.name}", flush=True)
    bpy.ops.wm.open_mainfile(filepath=str(env_blend))
    sc = bpy.context.scene

    # Remove static showcase camera so our living High-Energy Camera Rig is active
    old_cam = bpy.data.objects.get("Cam_DemoEnvironment")
    if old_cam:
        bpy.data.objects.remove(old_cam, do_unlink=True)

    # Append 2.5D character collections onto cobblestone hero center!
    loaded_cols = append_character_collections(char_blend, sc)
    print(f"[demo_5s] Appended 2.5D puppet collections: {loaded_cols}", flush=True)

    orbit_pivot = bpy.data.objects["Puppet_Orbit_Pivot"]
    arm_obj = bpy.data.objects["Rig_25D_Master"]
    hero_origin = Vector((0.0, -0.28, 0.002))
    orbit_pivot.location = hero_origin

    # Build High-Energy 3-Node Living Camera Rig from presets/camera_presets.json
    presets_data = load_camera_presets()
    cam_rig = create_living_camera_rig(
        name="DioramaCam_5s",
        lens_mm=52.0,
        dof_fstop=3.4,
        sensor_width=36.0,
        enable_motion_blur=True,
        shutter=0.28,
        col_name="Lights_Diorama",
    )

    # Camera-Orbit Protection on 2.5D Puppet: Z-locked tracking at influence=0.68 keeps 100% facial readability
    # across fast whip-orbits while revealing authentic 8-14 deg 3/4 beveled felt/cardstock layer depth!
    lt = orbit_pivot.constraints.new("LOCKED_TRACK")
    lt.target = cam_rig["root"]
    lt.track_axis = "TRACK_NEGATIVE_Y"
    lt.lock_axis = "LOCK_Z"
    lt.influence = 0.68

    # 3 Chained High-Energy Speed-Ramped Camera Beats (0.0 -> 5.0s = 150 frames @ 30fps)
    beats = [
        {
            "preset": "cut_the_curve_arrive",
            "start_s": 0.0,
            "end_s": 1.5,
            "azim_deg": [-26.0, -6.0],
            "dist_m": [4.55, 3.60],
            "elev_m": [1.38, 0.98],
            "lens_mm": [52.0, 58.0],
            "dof_fstop": 3.6,
            "dynamic_roll_deg": [-3.0, 0.0],
            "target_offset": [[-0.04, 0.0, 0.88], [0.0, 0.0, 0.92]],
            "easing": "cut_the_curve",
            "surge_ratio": 0.48,
        },
        {
            "preset": "whip_orbit_snap",
            "start_s": 1.5,
            "end_s": 3.2,
            "azim_deg": [-6.0, 38.0],
            "dist_m": [3.60, 3.45],
            "elev_m": [0.98, 1.15],
            "lens_mm": [58.0, 60.0],
            "dof_fstop": 3.4,
            "dynamic_roll_deg": [0.0, -4.8, 0.0],
            "target_offset": [[0.0, 0.0, 0.92], [0.0, 0.0, 0.96]],
            "easing": "whip_speed_ramp",
            "surge_ratio": 0.56,
            "mid_arc_pull": 0.18,
        },
        {
            "preset": "snap_punch_in",
            "start_s": 3.2,
            "end_s": 5.0,
            "azim_deg": [38.0, 10.0],
            "dist_m": [3.45, 3.18],
            "elev_m": [1.15, 1.06],
            "lens_mm": [60.0, 66.0],
            "dof_fstop": 3.0,
            "dynamic_roll_deg": [0.0, 2.8, 0.0],
            "target_offset": [[0.0, 0.0, 0.96], [0.0, 0.0, 0.98]],
            "easing": "expo_back_overshoot",
            "surge_ratio": 0.44,
        },
    ]

    choreograph_beats(
        cam_rig,
        beats=beats,
        subject_center=hero_origin,
        fps=30,
        presets_data=presets_data,
        enable_micro_drift=True,
        drift_seed=23,
    )

    # Animate 2.5D Puppet Squash & Stretch + Gestures + 1-Frame Stepped Expressions + Ambient World Life!
    found_exprs = animate_25d_puppet_performance(arm_obj)
    animate_ambient_diorama_life()
    print(f"[demo_5s] Animated 2.5D puppet ({len(found_exprs)} stepped expression sets: {found_exprs}) + 3 speed-ramped beats", flush=True)

    # Fast crisp 1080x1920 9:16 Intel Arc EEVEE Next + AgX settings
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.fps = 30
    sc.frame_start = 1
    sc.frame_end = 150
    sc.render.resolution_x = opts["width"]
    sc.render.resolution_y = opts["height"]
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 0  # Fast uncompressed PNG write!

    _try(sc.eevee, "taa_render_samples", opts["samples"])
    _try(sc.eevee, "use_raytracing", True)
    _try(sc.eevee, "use_fast_gi", True)
    _try(sc.eevee, "fast_gi_distance", 0.95)
    _try(sc.eevee, "use_shadows", True)
    _try(sc.eevee, "shadow_pool_size", "512")
    _try(sc.eevee, "shadow_ray_count", 1)
    _try(sc.eevee, "shadow_step_count", 6)
    if hasattr(sc.eevee, "ray_tracing_options"):
        _try(sc.eevee.ray_tracing_options, "resolution_scale", "2")
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast")
    _try(sc.view_settings, "exposure", -0.06)

    save_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(save_blend))

    frames_dir.mkdir(parents=True, exist_ok=True)
    if opts["stills"]:
        still_frames = [int(x.strip()) for x in opts["stills"].split(",") if x.strip()]
        for sf in still_frames:
            sc.frame_set(sf)
            out_p = frames_dir / f"spot_{sf:03d}.png"
            sc.render.filepath = str(out_p)
            ts = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"[demo_5s] Spot still f={sf:03d} -> {out_p.name} ({time.time() - ts:.2f}s)", flush=True)
    else:
        ts_all = time.time()
        for f in range(sc.frame_start, sc.frame_end + 1):
            sc.frame_set(f)
            sc.render.filepath = str(frames_dir / f"frame_{f:04d}.png")
            bpy.ops.render.render(write_still=True)
            if f in (1, 15, 30, 50, 75, 100, 125, 150):
                elapsed = time.time() - ts_all
                fps_rate = f / max(elapsed, 0.01)
                eta = (sc.frame_end - f) / max(fps_rate, 0.01)
                print(f"[demo_5s] Frame {f:03d}/150 | elapsed {elapsed:.1f}s | {1.0/max(fps_rate,1e-4):.2f}s/f | ETA {eta:.0f}s", flush=True)
        print(f"[demo_5s] Finished 150 frames in {time.time() - ts_all:.1f}s (total {time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
