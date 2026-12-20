"""puppet_acting.py: Disney-12 acting, pose_library animation, blinks, gaze, and bilingual lip-sync for Felt Puppets.

Implements:
- anticipation -> action -> overshoot -> settle keyframe curves
- follow-through lag on ScarfTail & Head
- crisp 4-frame eyelid blinks & directional pupil gaze
- CONSTANT-keyframed 9-shape mouth swaps synced to English or Arabic words.json
"""
import math
import bpy
from mathutils import Euler, Vector

# Built-in expressive studio poses (bone angles in degrees: (rx, ry, rz))
BUILTIN_POSES = {
    "neutral": {
        "bones": {
            "Spine": (0, 0, 0),
            "Head": (0, 0, 0),
            "ArmUpper_L": (0, 0, 8),
            "Forearm_L": (0, 0, -10),
            "ArmUpper_R": (0, 0, -8),
            "Forearm_R": (0, 0, 10),
        },
        "pelvis_dz": 0.0,
        "brows": {"L": (0.0, 0.0), "R": (0.0, 0.0)},  # (dz, rot_y_deg)
        "lid_open": 0.08,
        "mouth": "smile",
    },
    "curious": {
        "bones": {
            "Spine": (5, 0, -4),
            "Head": (-4, 0, 12),
            "ArmUpper_L": (10, 0, 18),
            "Forearm_L": (25, 0, -28),
            "ArmUpper_R": (-18, 0, -24),
            "Forearm_R": (-32, 0, 42),
        },
        "pelvis_dz": -0.02,
        "brows": {"L": (0.018, 12.0), "R": (-0.004, -6.0)},
        "lid_open": 0.14,
        "mouth": "smirk",
    },
    "shock": {
        "bones": {
            "Spine": (-10, 0, 0),
            "Head": (-8, 0, -4),
            "ArmUpper_L": (35, 0, 58),
            "Forearm_L": (28, 0, 35),
            "ArmUpper_R": (35, 0, -58),
            "Forearm_R": (28, 0, -35),
        },
        "pelvis_dz": 0.035,
        "brows": {"L": (0.028, 14.0), "R": (0.028, -14.0)},
        "lid_open": 0.03,
        "mouth": "wide_shock",
    },
    "explain": {
        "bones": {
            "Spine": (6, 0, 5),
            "Head": (2, 0, -6),
            "ArmUpper_L": (22, 0, 42),
            "Forearm_L": (35, 0, -22),
            "ArmUpper_R": (16, 0, -28),
            "Forearm_R": (24, 0, 36),
        },
        "pelvis_dz": 0.0,
        "brows": {"L": (0.012, 8.0), "R": (0.012, -8.0)},
        "lid_open": 0.10,
        "mouth": "talk_a",
    },
    "excited": {
        "bones": {
            "Spine": (-4, 0, 3),
            "Head": (-6, 0, 6),
            "ArmUpper_L": (42, 0, 72),
            "Forearm_L": (18, 0, 22),
            "ArmUpper_R": (42, 0, -72),
            "Forearm_R": (18, 0, -22),
        },
        "pelvis_dz": 0.045,
        "brows": {"L": (0.022, 10.0), "R": (0.022, -10.0)},
        "lid_open": 0.06,
        "mouth": "smile",
    },
    "suspicious": {
        "bones": {
            "Spine": (8, 0, -6),
            "Head": (6, 0, 8),
            "ArmUpper_L": (12, 0, 14),
            "Forearm_L": (40, 0, -48),
            "ArmUpper_R": (12, 0, -14),
            "Forearm_R": (40, 0, 48),
        },
        "pelvis_dz": -0.03,
        "brows": {"L": (-0.012, -14.0), "R": (-0.012, 14.0)},
        "lid_open": 0.42,
        "mouth": "frown",
    },
}


def _set_bone_rot(rig, bone_name: str, deg_xyz, frame: int):
    pb = rig.pose.bones.get(bone_name)
    if not pb:
        return
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = Euler(tuple(math.radians(a) for a in deg_xyz), "XYZ")
    pb.keyframe_insert("rotation_euler", frame=frame)


def _set_pelvis_z(rig, dz: float, frame: int):
    pb = rig.pose.bones.get("Pelvis")
    if not pb:
        return
    pb.location = Vector((0.0, dz, 0.0))  # Local +Y is world +Z along vertical Pelvis bone
    pb.keyframe_insert("location", frame=frame)


def _iter_fcurves(action):
    """Yield FCurves across both Blender 4.x (action.fcurves) and Blender 5.x Slotted Actions."""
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


def set_mouth(puppet: dict, shape: str, frame: int):
    """Switch active swap mouth mesh cleanly using CONSTANT interpolation keyframes."""
    mouths = puppet["mouths"]
    if shape not in mouths:
        shape = "closed"
    for k, mobj in mouths.items():
        hidden = (k != shape)
        for obj in (mobj, *mobj.children):
            obj.hide_render = hidden
            obj.hide_viewport = hidden
            obj.keyframe_insert("hide_render", frame=frame)
            obj.keyframe_insert("hide_viewport", frame=frame)
            if obj.animation_data and obj.animation_data.action:
                for fc in _iter_fcurves(obj.animation_data.action):
                    if fc.data_path in ("hide_render", "hide_viewport"):
                        for kp in fc.keyframe_points:
                            kp.interpolation = "CONSTANT"


def _set_lid_state(lid, val: float, frame: int):
    """Keyframe eyelid scale and cleanly hide the lid mesh whenever eyes are open (val <= 0.15)."""
    hidden = (val <= 0.15)
    lid.scale = (1.0, 1.0, max(0.01, float(val)))
    lid.hide_render = hidden
    lid.hide_viewport = hidden
    lid.keyframe_insert("scale", frame=frame)
    lid.keyframe_insert("hide_render", frame=frame)
    lid.keyframe_insert("hide_viewport", frame=frame)
    if lid.animation_data and lid.animation_data.action:
        for fc in _iter_fcurves(lid.animation_data.action):
            if fc.data_path in ("hide_render", "hide_viewport"):
                for kp in fc.keyframe_points:
                    kp.interpolation = "CONSTANT"


def blink(puppet: dict, frame: int):
    """Crisp 4-frame storybook blink (open -> shut -> shut -> open)."""
    for side in ("L", "R"):
        lid = puppet["face"]["lids"][side]
        rest = float(lid.get("rest_lid_open", 0.08))
        for df, val in ((0, rest), (1, 0.96), (2, 0.96), (4, rest)):
            _set_lid_state(lid, val, frame + df)


def gaze(puppet: dict, dx: float, dz: float, frame: int):
    """Shift pupils within sclera bounds (dx in [-0.018, 0.018], dz in [-0.020, 0.020])."""
    dx = max(-0.018, min(0.018, dx))
    dz = max(-0.020, min(0.020, dz))
    for side, sx in (("L", -1.0), ("R", 1.0)):
        p_ctrl = puppet["face"]["pupils"][side]
        p_ctrl.location = Vector((sx * 0.088 + dx, 0.0, 0.018 + dz))
        p_ctrl.keyframe_insert("location", frame=frame)


def apply_pose(
    puppet: dict,
    pose_name: str,
    frame: int,
    dur: int = 10,
    anticipation: bool = True,
    overshoot: bool = True,
    stepped_feel: bool = False,
):
    """Apply a named pose with Disney-12 anticipation, overshoot, settle, and ScarfTail follow-through."""
    rig = puppet["rig"]
    custom_poses = puppet.get("spec", {}).get("poses", {})
    pose = custom_poses.get(pose_name) or BUILTIN_POSES.get(pose_name) or BUILTIN_POSES["neutral"]

    bones = pose.get("bones", {})
    pelvis_dz = float(pose.get("pelvis_dz", 0.0))

    # 1. Anticipation beat (2 frames before move)
    if anticipation and frame > 3:
        f_ant = max(1, frame - 2)
        _set_pelvis_z(rig, -0.028, f_ant)
        for bname, ang in bones.items():
            ant_ang = tuple(-0.14 * a for a in ang)
            _set_bone_rot(rig, bname, ant_ang, f_ant)

    # 2. Overshoot peak (70% of dur)
    f_over = frame + max(2, int(round(dur * 0.65)))
    f_end = frame + max(4, dur)

    if overshoot:
        _set_pelvis_z(rig, pelvis_dz * 1.18, f_over)
        for bname, ang in bones.items():
            over_ang = tuple(1.16 * a for a in ang)
            _set_bone_rot(rig, bname, over_ang, f_over)
        # Follow-through drag on ScarfTail (+3 frames lag)
        _set_bone_rot(rig, "ScarfTail", (0, 0, -16 if pelvis_dz >= 0 else 12), f_over + 2)
        _set_bone_rot(rig, "ScarfTail", (0, 0, 4), f_end + 4)

    # 3. Final settled pose
    _set_pelvis_z(rig, pelvis_dz, f_end)
    for bname, ang in bones.items():
        _set_bone_rot(rig, bname, ang, f_end)

    # 4. Eyebrows, eyelids & mouth
    for side, sx in (("L", -1.0), ("R", 1.0)):
        brow = puppet["face"]["brows"][side]
        bdz, brot = pose.get("brows", {}).get(side, (0.0, 0.0))
        brow.location = Vector((sx * 0.088, 0.0, 0.018 + 0.095 + bdz))
        brow.rotation_euler = Euler((0.0, math.radians(brot), 0.0))
        brow.keyframe_insert("location", frame=f_over if overshoot else f_end)
        brow.keyframe_insert("rotation_euler", frame=f_over if overshoot else f_end)

        lid = puppet["face"]["lids"][side]
        lid_val = float(pose.get("lid_open", 0.08))
        lid["rest_lid_open"] = lid_val
        _set_lid_state(lid, lid_val, f_over if overshoot else f_end)

    if "mouth" in pose:
        set_mouth(puppet, pose["mouth"], frame)

    # Optional stepped stop-motion feel on pose bones (snappy tactile paper-puppet energy over 30fps camera)
    if stepped_feel and rig.animation_data and rig.animation_data.action:
        for fc in _iter_fcurves(rig.animation_data.action):
            mod = fc.modifiers.new("STEPPED")
            mod.frame_step = 2.0


def lip_sync_words(puppet: dict, words: list, fps: int = 30):
    """Drive 9-shape swap mouths from bilingual AR/EN words.json entries ({word/t, start/s, end/e})."""
    vowel_cycle = ("talk_a", "talk_e", "open_o", "talk_m", "talk_a")
    idx = 0
    for w in words:
        s = float(w.get("start", w.get("s", 0.0)))
        e = float(w.get("end", w.get("e", s + 0.25)))
        f0 = max(1, int(round(s * fps)) + 1)
        f1 = max(f0 + 2, int(round(e * fps)) + 1)
        txt = str(w.get("word", w.get("t", ""))).lower()
        # Simple syllable/phoneme heuristic working cleanly for both Arabic and English
        if any(c in txt for c in ("o", "u", "و")):
            shape = "open_o"
        elif any(c in txt for c in ("m", "b", "p", "م", "ب")):
            shape = "talk_m"
        elif any(c in txt for c in ("e", "i", "ي")):
            shape = "talk_e"
        else:
            shape = vowel_cycle[idx % len(vowel_cycle)]
        set_mouth(puppet, shape, f0)
        if f1 - f0 >= 6:
            set_mouth(puppet, vowel_cycle[(idx + 1) % len(vowel_cycle)], (f0 + f1) // 2)
        set_mouth(puppet, "closed", f1)
        idx += 1
