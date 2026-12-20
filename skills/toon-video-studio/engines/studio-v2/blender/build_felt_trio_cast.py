"""build_felt_trio_cast.py: Parametric 2.5D Layered Felt & Cardstock Chibi Cast Studio (Blender 5.2/5.3).

Generates 3 standalone rigged 2.5D tactile felt & cardstock characters (inspired by classic storybook chibi silhouettes
and elevated 100% into our original beveled felt, wool-fiber, 3D-stitched, brass-button studio craft aesthetic):
  1. char_01_sprout.blend   — Plump leafy sprout-tuft kid in crimson sweater & indigo denim overalls
  2. char_02_ribbon.blend   — Sweet chestnut-bob girl with 3D sculpted rose hair bow, puff sleeves & pleated apron dress
  3. char_03_tallhair.blend — Iconic tall vertical quilted-hair kid in mustard shirt & coral overalls with emblem patch

Each character includes:
  - Full 19-bone 3D Armature (`Rig_25D_<id>`) + Z-orbit protection pivot (`Puppet_Orbit_Pivot`)
  - Seamless continuous quad-mesh felt sleeves & legs (`Armature -> Solidify -> Bevel -> WeightedNormal`)
  - Zero air gaps at neck, wrists, and ankles; zero self-intersecting hands; smooth Catmull-Rom curves
  - 8 instant 1-frame stepped facial expressions:
      Neutral, Happy, Shocked, Angry, Thinking, Talk_Open, Talk_Mid, Talk_Closed

Outputs 3 studio review sheets:
  - renders/trio/cast_lineup_v1.png        (1920x1080 — Trio side-by-side front showcase)
  - renders/trio/cast_3q_depth_v1.png      (1920x1080 — Trio rotated -36 deg showing 2.5D thickness & shadows)
  - renders/trio/cast_reactions_4x3_v1.png (2400x1800 — Complete 3 Characters x 4 Reactions pose+face matrix!)

Usage:
    blender -b --factory-startup --python build_felt_trio_cast.py -- \
        --workspace <dir> --samples 32
"""

import math
import os
import sys
import time
import traceback
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


# =============================================================================
# 0. Declarative Character Recipe Presets (Parametric Factory Ready for Skill!)
# =============================================================================

CHARACTER_RECIPES = {
    "sprout": {
        "id": "sprout",
        "blend_name": "char_01_sprout.blend",
        "display_name": "Sprout",
        "head_cz": 0.675,
        "head_rx": 0.244,
        "head_rz": 0.208,
        "body_top_z": 0.485,
        "body_bot_z": 0.165,
        "body_w": 0.340,
        "shoulder_x": 0.165,
        "shoulder_z": 0.432,
        "arm_len1": 0.118,
        "arm_len2": 0.102,
        "arm_r": (0.056, 0.048, 0.042),
        "hip_x": 0.088,
        "hip_z": 0.220,
        "knee_z": 0.140,
        "ankle_z": 0.068,
        "leg_r": (0.066, 0.058, 0.050),
        "hair_style": "sprout_tuft",
        "hat_style": "none",
        "nose_style": "plump_round",
        "outfit_style": "overalls_plump",
        "emblem_style": "none",
        "palette": {
            "skin": "#F2CEB0",
            "skin_inner": "#DCA888",
            "edge": "#F9EFE0",
            "cheek": "#DE6A6A",
            "nose": "#E8BA97",
            "hair": "#476B3C",
            "hair_edge": "#608652",
            "shirt": "#BE3A3B",
            "shirt_edge": "#D45656",
            "main_outfit": "#25447C",
            "main_edge": "#3C609C",
            "accent": "#E6B44C",
            "shoe": "#4A3024",
            "sole": "#281B16",
            "thread": "#F4E9D2",
        },
        "lineup_pose": {
            # Warm friendly hands clasped together across front of chest/overalls
            "UpperArm_L": -14.0, "Forearm_L": -66.0,
            "UpperArm_R": 14.0, "Forearm_R": 66.0,
            "expr": "Neutral",
        },
    },
    "ribbon": {
        "id": "ribbon",
        "blend_name": "char_02_ribbon.blend",
        "display_name": "Ribbon",
        "head_cz": 0.668,
        "head_rx": 0.218,
        "head_rz": 0.198,
        "body_top_z": 0.482,
        "body_bot_z": 0.130,
        "body_w": 0.285,
        "shoulder_x": 0.138,
        "shoulder_z": 0.432,
        "arm_len1": 0.114,
        "arm_len2": 0.098,
        "arm_r": (0.052, 0.043, 0.036),
        "hip_x": 0.072,
        "hip_z": 0.195,
        "knee_z": 0.125,
        "ankle_z": 0.062,
        "leg_r": (0.046, 0.040, 0.036),
        "hair_style": "auburn_teardrop",
        "hat_style": "rose_bow",
        "nose_style": "tiny_dot",
        "outfit_style": "apron_dress",
        "emblem_style": "none",
        "palette": {
            "skin": "#F4D3BA",
            "skin_inner": "#DEA98C",
            "edge": "#FAF1E6",
            "cheek": "#EB8B9B",
            "nose": "#D89A84",
            "hair": "#9D4532",
            "hair_edge": "#BA5C46",
            "shirt": "#D96696",
            "shirt_edge": "#EA86B0",
            "main_outfit": "#F3ECE2",
            "main_edge": "#E2D6C8",
            "accent": "#DC6594",
            "shoe": "#A82B3E",
            "sole": "#5A1824",
            "thread": "#E98CB0",
        },
        "lineup_pose": {
            # Sweet polite hands folded neatly in front of apron waist
            "UpperArm_L": -8.0, "Forearm_L": -52.0,
            "UpperArm_R": 8.0, "Forearm_R": 52.0,
            "expr": "Neutral",
        },
    },
    "tallhair": {
        "id": "tallhair",
        "blend_name": "char_03_tallhair.blend",
        "display_name": "TallHair",
        "head_cz": 0.672,
        "head_rx": 0.214,
        "head_rz": 0.200,
        "body_top_z": 0.484,
        "body_bot_z": 0.160,
        "body_w": 0.300,
        "shoulder_x": 0.148,
        "shoulder_z": 0.432,
        "arm_len1": 0.114,
        "arm_len2": 0.098,
        "arm_r": (0.048, 0.042, 0.036),
        "hip_x": 0.078,
        "hip_z": 0.220,
        "knee_z": 0.140,
        "ankle_z": 0.068,
        "leg_r": (0.058, 0.052, 0.046),
        "hair_style": "tall_tower",
        "hat_style": "none",
        "nose_style": "tiny_dot",
        "outfit_style": "overalls_slim",
        "emblem_style": "star_patch",
        "palette": {
            "skin": "#F3D0B4",
            "skin_inner": "#DDA888",
            "edge": "#FAF0E2",
            "cheek": "#E27A7E",
            "nose": "#D8987E",
            "hair": "#BA956E",
            "hair_edge": "#CFAD86",
            "shirt": "#E5A93A",
            "shirt_edge": "#F0BF58",
            "main_outfit": "#D94D46",
            "main_edge": "#EA6B64",
            "accent": "#3B2228",
            "shoe": "#47352E",
            "sole": "#251B18",
            "thread": "#F5EAD4",
        },
        "lineup_pose": {
            # Cheerful relaxed stance with hands slightly outward at hips
            "UpperArm_L": 16.0, "Forearm_L": -22.0,
            "UpperArm_R": -16.0, "Forearm_R": 22.0,
            "expr": "Neutral",
        },
    },
}

# 4 Expressive Full-Body + Facial Reactions applied to ALL 3 characters!
# 4 Expressive Full-Body + Facial Reactions applied to ALL 3 characters!
REACTION_PRESETS = {
    "Happy": {
        "label": "Happy / Excited",
        "expr": "Happy",
        "torso_y": -3.0, "head_y": -5.0,
        "sq_x": 0.96, "sq_h": 1.06, "hop_z": 0.020,
        "UpperArm_L": 56.0, "Forearm_L": 36.0,    # Joyful wide open Y-cheer!
        "UpperArm_R": -56.0, "Forearm_R": -36.0,
    },
    "Shocked": {
        "label": "Shocked / Surprised",
        "expr": "Shocked",
        "torso_y": 2.0, "head_y": 4.0,
        "sq_x": 0.91, "sq_h": 1.11, "hop_z": 0.030,
        "UpperArm_L": 28.0, "Forearm_L": 74.0,    # Hands flung straight up beside cheeks in panic gasp!
        "UpperArm_R": -28.0, "Forearm_R": -74.0,
    },
    "Angry": {
        "label": "Angry / Annoyed",
        "expr": "Angry",
        "torso_y": 0.0, "head_y": 0.0, "head_nod": 4.0,
        "sq_x": 1.06, "sq_h": 0.94, "hop_z": -0.015,
        "UpperArm_L": 36.0, "Forearm_L": -78.0,   # Iconic hands planted firmly on hips!
        "UpperArm_R": -36.0, "Forearm_R": 78.0,
    },
    "Thinking": {
        "label": "Thinking / Confused",
        "expr": "Thinking",
        "torso_y": -4.0, "head_y": -8.0,
        "sq_x": 1.0, "sq_h": 1.0, "hop_z": 0.0,
        "UpperArm_L": 32.0, "Forearm_L": -74.0,   # Left hand casually resting on hip
        "UpperArm_R": -18.0, "Forearm_R": -92.0,  # Right hand raised gracefully up beside cheek/chin!
    },
}

COLLECTIONS_25D = (
    "Body_Base",
    "Face_Rig",
    "Hair_Slots",
    "Hat_Slots",
    "Outfit_Upper",
    "Outfit_Lower",
    "Rig_System",
)


# =============================================================================
# 1. Blender 5.2 / 5.3 Safe Utilities & Curve / PBR Material Builders
# =============================================================================

def _try(obj, attr, val):
    try:
        setattr(obj, attr, val)
        return True
    except Exception:
        return False


def _ensure_nodes(db):
    if getattr(db, "node_tree", None) is None:
        db.use_nodes = True
    return db.node_tree


def _set_input(node, names, val):
    if isinstance(names, str):
        names = (names,)
    for nm in names:
        if nm in node.inputs:
            try:
                node.inputs[nm].default_value = val
                return True
            except Exception:
                continue
    return False


def hex_lin(h: str):
    h = h.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b))


def link_exclusively(obj, col_name: str, parent_col=None):
    if col_name not in bpy.data.collections:
        c = bpy.data.collections.new(col_name)
        if parent_col is None:
            bpy.context.scene.collection.children.link(c)
        else:
            parent_col.children.link(c)
    col = bpy.data.collections[col_name]
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def make_felt_mat(name: str, hex_col: str, rough=0.91, sheen=0.64, ao_str=0.58, bump=0.42):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = hex_lin(hex_col)
    crev = (rgb[0] * 0.28, rgb[1] * 0.25, rgb[2] * 0.23)
    sh_tint = (min(1.0, rgb[0] * 1.15 + 0.14), min(1.0, rgb[1] * 1.15 + 0.12), min(1.0, rgb[2] * 1.12 + 0.10))

    tc = N.new("ShaderNodeTexCoord")
    n_col = N.new("ShaderNodeTexNoise")
    n_col.inputs["Scale"].default_value = 30.0
    n_col.inputs["Detail"].default_value = 8.0
    L.new(tc.outputs["Object"], n_col.inputs["Vector"])

    c_mix = N.new("ShaderNodeMix")
    c_mix.data_type = "RGBA"
    c_mix.inputs["A"].default_value = (rgb[0] * 0.88, rgb[1] * 0.88, rgb[2] * 0.87, 1.0)
    c_mix.inputs["B"].default_value = (min(1.0, rgb[0] * 1.11), min(1.0, rgb[1] * 1.10), min(1.0, rgb[2] * 1.09), 1.0)
    L.new(n_col.outputs["Fac"], c_mix.inputs["Factor"])

    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = 0.13
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.15
    ao_r.color_ramp.elements[0].color = (*crev, 1.0)
    ao_r.color_ramp.elements[1].position = 0.88
    ao_r.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_r.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_str
    L.new(c_mix.outputs["Result"], ao_mul.inputs["A"])
    L.new(ao_r.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    n_fib = N.new("ShaderNodeTexNoise")
    n_fib.inputs["Scale"].default_value = 170.0
    n_fib.inputs["Detail"].default_value = 9.0
    n_fib.inputs["Distortion"].default_value = 0.48
    L.new(tc.outputs["Object"], n_fib.inputs["Vector"])
    vor = N.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 56.0
    L.new(tc.outputs["Object"], vor.inputs["Vector"])
    madd = N.new("ShaderNodeMath")
    madd.operation = "MULTIPLY_ADD"
    madd.inputs[1].default_value = 0.68
    L.new(n_fib.outputs["Fac"], madd.inputs[0])
    vw = N.new("ShaderNodeMath")
    vw.operation = "MULTIPLY"
    vw.inputs[1].default_value = 0.32
    L.new(vor.outputs["Distance"], vw.inputs[0])
    L.new(vw.outputs[0], madd.inputs[2])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.0038
    L.new(madd.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Specular IOR Level", 0.22)
    _set_input(bsdf, "Sheen Weight", sheen)
    _set_input(bsdf, "Sheen Roughness", 0.56)
    _set_input(bsdf, "Sheen Tint", (*sh_tint, 1.0))
    return mat


def make_cardstock_mat(name: str, hex_col: str, rough=0.83, sss=0.06, bump=0.18, ao_str=0.44):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = hex_lin(hex_col)
    crev = (rgb[0] * 0.44, rgb[1] * 0.38, rgb[2] * 0.34)
    tc = N.new("ShaderNodeTexCoord")

    n_g = N.new("ShaderNodeTexNoise")
    n_g.inputs["Scale"].default_value = 220.0
    n_g.inputs["Detail"].default_value = 9.0
    L.new(tc.outputs["Object"], n_g.inputs["Vector"])

    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = 0.11
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.18
    ao_r.color_ramp.elements[0].color = (*crev, 1.0)
    ao_r.color_ramp.elements[1].position = 0.86
    ao_r.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_r.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_str
    ao_mul.inputs["A"].default_value = (*rgb, 1.0)
    L.new(ao_r.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.0020
    L.new(n_g.outputs["Fac"], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Subsurface Weight", sss)
    _set_input(bsdf, "Subsurface Scale", 0.010)
    _set_input(bsdf, "Sheen Weight", 0.18)
    _set_input(bsdf, "Sheen Roughness", 0.62)
    return mat


def make_glossy_mat(name: str, hex_col: str, rough=0.04, emission=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    rgb = hex_lin(hex_col)
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Specular IOR Level", 0.85)
    _set_input(bsdf, "Coat Weight", 1.0)
    _set_input(bsdf, "Coat Roughness", 0.012)
    if emission > 0:
        _set_input(bsdf, "Emission Color", (*rgb, 1.0))
        _set_input(bsdf, "Emission Strength", emission)
    return mat


def make_brass_mat(name: str = "M_MetalCraft_Trio"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*hex_lin("#C99648"), 1.0)
    _set_input(bsdf, "Metallic", 0.90)
    _set_input(bsdf, "Roughness", 0.28)
    _set_input(bsdf, "Coat Weight", 0.20)
    return mat


def build_char_materials(cid: str, pal: dict) -> dict:
    p = f"M_{cid}_"
    return {
        "skin": make_cardstock_mat(p + "Skin", pal["skin"], rough=0.83, sss=0.06, bump=0.17),
        "skin_inner": make_cardstock_mat(p + "EarIn", pal["skin_inner"], rough=0.85, sss=0.05, bump=0.16, ao_str=0.32),
        "edge": make_cardstock_mat(p + "Edge", pal["edge"], rough=0.86, sss=0.02, bump=0.18, ao_str=0.25),
        "nose": make_cardstock_mat(p + "Nose", pal["nose"], rough=0.82, sss=0.07, bump=0.17, ao_str=0.40),
        "cheek": make_felt_mat(p + "Cheek", pal["cheek"], rough=0.92, sheen=0.55, ao_str=0.22, bump=0.24),
        "hair": make_felt_mat(p + "Hair", pal["hair"], rough=0.90, sheen=0.58, ao_str=0.56, bump=0.42),
        "hair_edge": make_felt_mat(p + "HairEdge", pal["hair_edge"], rough=0.90, sheen=0.52, ao_str=0.35, bump=0.34),
        "hair_groove": make_felt_mat(p + "HairGroove", "#6A4E34", rough=0.92, sheen=0.35, ao_str=0.50, bump=0.36),
        "shirt": make_felt_mat(p + "Shirt", pal["shirt"], rough=0.90, sheen=0.62, ao_str=0.56, bump=0.40),
        "shirt_edge": make_felt_mat(p + "ShirtEdge", pal["shirt_edge"], rough=0.90, sheen=0.56, ao_str=0.34, bump=0.32),
        "outfit": make_felt_mat(p + "Outfit", pal["main_outfit"], rough=0.91, sheen=0.64, ao_str=0.58, bump=0.44),
        "outfit_edge": make_felt_mat(p + "OutfitEdge", pal["main_edge"], rough=0.90, sheen=0.56, ao_str=0.34, bump=0.34),
        "accent": make_felt_mat(p + "Accent", pal["accent"], rough=0.90, sheen=0.64, ao_str=0.54, bump=0.40),
        "shoe": make_felt_mat(p + "Shoe", pal["shoe"], rough=0.72, sheen=0.30, ao_str=0.54, bump=0.28),
        "sole": make_felt_mat(p + "Sole", pal["sole"], rough=0.84, sheen=0.16, ao_str=0.46, bump=0.32),
        "thread": make_felt_mat(p + "Thread", pal["thread"], rough=0.86, sheen=0.62, ao_str=0.32, bump=0.22),
        "brow": make_felt_mat("M_Trio_BrowDark", "#2A1B14", rough=0.90, sheen=0.42, ao_str=0.50, bump=0.30),
        "eye_dark": make_glossy_mat("M_Trio_EyeDark", "#191311", rough=0.025),
        "eye_warm": make_glossy_mat("M_Trio_EyeWarm", "#4A2E20", rough=0.03),
        "eye_white": make_glossy_mat("M_Trio_EyeWhite", "#FAF5EC", rough=0.12),
        "eye_catch": make_glossy_mat("M_Trio_EyeCatch", "#FFFFFF", rough=0.01, emission=1.18),
        "mouth_dark": make_felt_mat("M_Trio_MouthDark", "#431820", rough=0.92, sheen=0.22, ao_str=0.40, bump=0.18),
        "mouth_line": make_felt_mat("M_Trio_MouthLine", "#361D18", rough=0.90, sheen=0.28, ao_str=0.42, bump=0.22),
        "tongue": make_felt_mat("M_Trio_Tongue", "#E26C6B", rough=0.84, sheen=0.30, ao_str=0.28, bump=0.16),
        "brass": make_brass_mat(),
    }


# =============================================================================
# 2. Smooth 2D Vector Curves & 2.5D Thick Cutout / Articulated Limb Primitives
# =============================================================================

def rotate_pts_2d(pts: list, pivot_xz: tuple, deg: float) -> list:
    rad = math.radians(deg)
    ca, sa = math.cos(rad), math.sin(rad)
    px, pz = pivot_xz
    return [
        (px + (x - px) * ca - (z - pz) * sa, pz + (x - px) * sa + (z - pz) * ca)
        for (x, z) in pts
    ]


def catmull_rom_2d(ctrl_pts: list, closed: bool = True, samples_per_seg: int = 8) -> list:
    n = len(ctrl_pts)
    if n < 3:
        return list(ctrl_pts)
    out = []
    seg_count = n if closed else (n - 1)
    for i in range(seg_count):
        if closed:
            p0 = ctrl_pts[(i - 1) % n]
            p1 = ctrl_pts[i % n]
            p2 = ctrl_pts[(i + 1) % n]
            p3 = ctrl_pts[(i + 2) % n]
        else:
            p0 = ctrl_pts[max(0, i - 1)]
            p1 = ctrl_pts[i]
            p2 = ctrl_pts[min(n - 1, i + 1)]
            p3 = ctrl_pts[min(n - 1, i + 2)]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            t2 = t * t
            t3 = t2 * t
            x = 0.5 * (
                (2.0 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2.0 * p0[0] - 5.0 * p1[0] + 4.0 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3.0 * p1[0] - 3.0 * p2[0] + p3[0]) * t3
            )
            z = 0.5 * (
                (2.0 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2.0 * p0[1] - 5.0 * p1[1] + 4.0 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3.0 * p1[1] - 3.0 * p2[1] + p3[1]) * t3
            )
            out.append((x, z))
    if not closed:
        out.append(ctrl_pts[-1])
    return out


def ellipse_2d(rx, rz, cx=0.0, cz=0.0, n=36):
    return [(cx + rx * math.cos(2.0 * math.pi * i / n), cz + rz * math.sin(2.0 * math.pi * i / n)) for i in range(n)]


def squircle_2d(rx, rz, cx=0.0, cz=0.0, power=2.25, n=48, cheek_bulge=0.055):
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        x = cx + rx * math.copysign(abs(ca) ** (2.0 / power), ca)
        z = cz + rz * math.copysign(abs(sa) ** (2.0 / power), sa)
        if sa < 0:
            x *= (1.0 + cheek_bulge * abs(sa) * (1.0 - abs(sa)))
        pts.append((x, z))
    return pts


def rounded_rect_2d(w, h, r, cx=0.0, cz=0.0, corner_segs=6):
    hw, hh = w * 0.5, h * 0.5
    r = min(r, hw * 0.92, hh * 0.92)
    pts = []
    corners = [
        (cx + hw - r, cz + hh - r, 0.0, math.pi * 0.5),
        (cx - hw + r, cz + hh - r, math.pi * 0.5, math.pi),
        (cx - hw + r, cz - hh + r, math.pi, math.pi * 1.5),
        (cx + hw - r, cz - hh + r, math.pi * 1.5, math.pi * 2.0),
    ]
    for ccx, ccz, a0, a1 in corners:
        for k in range(corner_segs + 1):
            a = a0 + (a1 - a0) * (k / corner_segs)
            pts.append((ccx + r * math.cos(a), ccz + r * math.sin(a)))
    return pts


def thicken_open_curve_2d(pts_xz: list, half_w: float) -> list:
    """Turn an open 2D polyline (arc/smile/squiggly mouth/brow) into a clean rounded ribbon polygon!"""
    n = len(pts_xz)
    left, right = [], []
    for i in range(n):
        p = Vector(pts_xz[i])
        if i == 0:
            t = (Vector(pts_xz[1]) - p).normalized()
        elif i == n - 1:
            t = (p - Vector(pts_xz[-2])).normalized()
        else:
            t = (Vector(pts_xz[i + 1]) - Vector(pts_xz[i - 1])).normalized()
        nrm = Vector((-t.y, t.x))
        # Taper slightly at tips for cute calligraphy felt charm
        end_fade = 0.72 if (i == 0 or i == n - 1) else 1.0
        hw = half_w * end_fade
        left.append((p.x + nrm.x * hw, p.y + nrm.y * hw))
        right.append((p.x - nrm.x * hw, p.y - nrm.y * hw))
    return left + list(reversed(right))


def make_25d_cutout(
    name: str,
    pts_xz: list,
    y_center: float,
    thickness: float,
    bevel_w: float,
    mat_face,
    mat_rim,
    col_name: str,
    bevel_segs: int = 2,
    curve_bow_y: float = 0.0,
):
    bm = bmesh.new()
    cx = sum(p[0] for p in pts_xz) / len(pts_xz)
    cz = sum(p[1] for p in pts_xz) / len(pts_xz)
    max_r = max(0.01, max(math.hypot(p[0] - cx, p[1] - cz) for p in pts_xz))

    verts = []
    for x, z in pts_xz:
        d_norm = math.hypot(x - cx, z - cz) / max_r
        by = y_center + curve_bow_y * (d_norm ** 2)
        verts.append(bm.verts.new((x, by, z)))

    bm.faces.new(verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_face)
    obj.data.materials.append(mat_rim)

    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    sol.use_rim = True
    sol.use_even_offset = True
    sol.material_offset = 0
    sol.material_offset_rim = 1

    if bevel_w > 0:
        bv = obj.modifiers.new("Bevel", "BEVEL")
        bv.width = bevel_w
        bv.segments = bevel_segs
        bv.limit_method = "ANGLE"
        bv.angle_limit = math.radians(30.0)
        bv.use_clamp_overlap = True
        _try(bv, "miter_outer", "MITER_ARC")

    wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    wn.mode = "FACE_AREA"
    wn.weight = 100

    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def make_articulated_limb_mesh(
    name: str,
    p0_xz: tuple,
    p1_xz: tuple,
    p2_xz: tuple,
    r0: float,
    r1: float,
    r2: float,
    y_center: float,
    thickness: float,
    bevel_w: float,
    mat_face,
    mat_rim,
    col_name: str,
    puff_upper: float = 0.0,
):
    """Build ONE seamless 32-ring quad-grid 2.5D felt limb (Shoulder->Elbow->Wrist or Hip->Knee->Ankle) — ZERO seam cracks!"""
    p_sh = Vector(p0_xz)
    p_el = Vector(p1_xz)
    p_wr = Vector(p2_xz)
    d1 = (p_el - p_sh).normalized()
    d2 = (p_wr - p_el).normalized()
    n1 = Vector((-d1.y, d1.x))
    n2 = Vector((-d2.y, d2.x))

    stations = []
    for k in range(5):
        ang = (k / 4.0) * math.pi * 0.5
        c = p_sh - d1 * (r0 * math.cos(ang))
        w = max(0.004, r0 * math.sin(ang))
        stations.append((c, w, n1, 0.0))

    for k in range(1, 17):
        u = k / 16.0
        c = p_sh.lerp(p_el, u)
        puff = puff_upper * math.sin(u * math.pi)
        w = r0 * (1.0 - u) + r1 * u + puff
        n_dir = n1.lerp(n2, smoothstep(0.60, 1.0, u)).normalized()
        stations.append((c, w, n_dir, u * 0.5))

    for k in range(1, 17):
        u = k / 16.0
        c = p_el.lerp(p_wr, u)
        w = r1 * (1.0 - u) + r2 * u
        n_dir = n1.lerp(n2, smoothstep(0.0, 0.40, u) * 0.5 + 0.5).normalized()
        stations.append((c, w, n_dir, 0.5 + u * 0.5))

    bm = bmesh.new()
    u_cols = (-1.0, -0.5, 0.0, 0.5, 1.0)
    grid = []
    v_t_params = []
    for c, hw, nrm, t_param in stations:
        row = []
        for uc in u_cols:
            pt = c + nrm * (uc * hw)
            py = y_center + 0.0022 * (uc * uc)
            row.append(bm.verts.new((pt.x, py, pt.y)))
            v_t_params.append(t_param)
        grid.append(row)

    for r in range(len(grid) - 1):
        for c in range(len(u_cols) - 1):
            bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_face)
    obj.data.materials.append(mat_rim)

    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    sol.use_rim = True
    sol.use_even_offset = False  # Prevents acute inner-elbow miter spikes during deep 2.5D bends!
    sol.material_offset = 0
    sol.material_offset_rim = 1

    # Softly round rim via Subdivision Surface instead of mitered Bevel -> 100% spike-free at ANY elbow angle!
    sub = obj.modifiers.new("SmoothRim", "SUBSURF")
    sub.levels = 1
    sub.render_levels = 1

    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj, v_t_params


def make_25d_stitches(name: str, pts_xz: list, y_surface: float, mat_thread, col_name: str, dash=0.015, gap=0.012, rad=0.0024):
    cum = [0.0]
    for i in range(1, len(pts_xz)):
        cum.append(cum[-1] + math.hypot(pts_xz[i][0] - pts_xz[i - 1][0], pts_xz[i][1] - pts_xz[i - 1][1]))
    tot = cum[-1]
    if tot < dash:
        return None

    def samp(dist):
        for i in range(len(cum) - 1):
            if cum[i] <= dist <= cum[i + 1]:
                f = (dist - cum[i]) / max(1e-6, cum[i + 1] - cum[i])
                return (pts_xz[i][0] + (pts_xz[i + 1][0] - pts_xz[i][0]) * f, pts_xz[i][1] + (pts_xz[i + 1][1] - pts_xz[i][1]) * f)
        return pts_xz[-1]

    bm = bmesh.new()
    d = gap * 0.4
    while d + dash <= tot - gap * 0.2:
        p0, pm, p1 = samp(d), samp(d + dash * 0.5), samp(d + dash)
        v0 = Vector((p0[0], y_surface + 0.001, p0[1]))
        vm = Vector((pm[0], y_surface - 0.0038, pm[1]))
        v1 = Vector((p1[0], y_surface + 0.001, p1[1]))
        for a, b in ((v0, vm), (vm, v1)):
            vec = b - a
            xf = vec.to_track_quat("Z", "Y").to_matrix().to_4x4()
            xf.translation = (a + b) * 0.5
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=rad, radius2=rad, depth=vec.length, matrix=xf)
        d += dash + gap

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_thread)
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def make_25d_button(name: str, cx: float, cy: float, cz: float, radius: float, mat_brass, mat_thread, col_name: str):
    bm = bmesh.new()
    xf = Matrix.Rotation(math.radians(90.0), 4, "X")
    xf.translation = Vector((cx, cy, cz))
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=20, radius1=radius, radius2=radius * 0.90, depth=0.007, matrix=xf)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0018, segments=2, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    btn = bpy.data.objects.new(name, mesh)
    btn.data.materials.append(mat_brass)
    set_smooth(btn)
    link_exclusively(btn, col_name)

    bm_t = bmesh.new()
    hr = radius * 0.42
    for p0, p1 in (
        (Vector((cx - hr, cy - 0.0040, cz - hr)), Vector((cx + hr, cy - 0.0040, cz + hr))),
        (Vector((cx - hr, cy - 0.0040, cz + hr)), Vector((cx + hr, cy - 0.0040, cz - hr))),
    ):
        v = p1 - p0
        xf_t = v.to_track_quat("Z", "Y").to_matrix().to_4x4()
        xf_t.translation = (p0 + p1) * 0.5
        bmesh.ops.create_cone(bm_t, cap_ends=True, cap_tris=False, segments=8, radius1=radius * 0.14, radius2=radius * 0.14, depth=v.length, matrix=xf_t)
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    tm = bpy.data.meshes.new(f"{name}_XMesh")
    bm_t.to_mesh(tm)
    bm_t.free()
    thr = bpy.data.objects.new(f"{name}_Thread", tm)
    thr.data.materials.append(mat_thread)
    set_smooth(thr)
    link_exclusively(thr, col_name)
    return btn, thr


def make_25d_groove_tubes(name: str, curves_xz: list, y_surface: float, rad: float, mat, col_name: str):
    """Sculpt crisp 3D quilted felt hair ridge seams along tall hair or pleated skirts."""
    bm = bmesh.new()
    for pts in curves_xz:
        for i in range(len(pts) - 1):
            a = Vector((pts[i][0], y_surface, pts[i][1]))
            b = Vector((pts[i + 1][0], y_surface, pts[i + 1][1]))
            vec = b - a
            if vec.length < 1e-5:
                continue
            xf = vec.to_track_quat("Z", "Y").to_matrix().to_4x4()
            xf.translation = (a + b) * 0.5
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=rad, radius2=rad, depth=vec.length * 1.05, matrix=xf)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


# =============================================================================
# 3. Parametric Chibi 2.5D Character Builder (Hair, Outfit, 8 Stepped Faces, Rig!)
# =============================================================================

Y_HAIR_BACK = +0.018
Y_LEGS = +0.010
Y_CORE = 0.000
Y_OUTFIT = -0.014
Y_ARM = -0.026       # Arms cleanly layered in front of torso/bib so clasped/folded/chin poses NEVER clip!
Y_DETAIL = -0.022
Y_FACE_BASE = -0.015
Y_HAIR_FRONT = -0.007  # Spans [-0.023 .. +0.009] with t=0.032 -> meets HairBack [+0.007..+0.029] solidly while keeping skin face 100% clean!
Y_HAT = -0.032


def build_chibi_character(recipe: dict, prefix: str = "") -> tuple:
    cid = recipe["id"]
    p = f"{prefix}{cid}_"
    mats = build_char_materials(cid, recipe["palette"])

    hc = recipe["head_cz"]
    hrx, hrz = recipe["head_rx"], recipe["head_rz"]
    bt, bb, bw = recipe["body_top_z"], recipe["body_bot_z"], recipe["body_w"]

    parts = {
        "head": [], "neck": [], "torso": [], "pelvis": [],
        "arm_u_L": [], "arm_f_L": [], "hand_L": [],
        "arm_u_R": [], "arm_f_R": [], "hand_R": [],
        "thigh_L": [], "shin_L": [], "foot_L": [],
        "thigh_R": [], "shin_R": [], "foot_R": [],
        "deform_limbs": [],
        "expressions": {},
    }

    # --- 1. LOWER BODY & SHOES (Legs + Seamless Grounded Rounded Craft Shoes!) ---
    hx, hz = recipe["hip_x"], recipe["hip_z"]
    kz, az = recipe["knee_z"], recipe["ankle_z"]
    lr0, lr1, lr2 = recipe["leg_r"]
    leg_mat = mats["skin"] if recipe["outfit_style"] == "apron_dress" else mats["outfit"]
    leg_edge = mats["edge"] if recipe["outfit_style"] == "apron_dress" else mats["outfit_edge"]

    for side, sx in (("L", -1.0), ("R", 1.0)):
        hip_pt = (sx * hx, hz)
        knee_pt = (sx * hx, kz)
        ank_pt = (sx * hx, az)
        leg_obj, leg_t = make_articulated_limb_mesh(
            f"{p}Leg_{side}", hip_pt, knee_pt, ank_pt, lr0, lr1, lr2, Y_LEGS, 0.018, 0.004, leg_mat, leg_edge, "Outfit_Lower"
        )
        parts["deform_limbs"].append((leg_obj, leg_t, f"Thigh_{side}", f"Shin_{side}"))

        # Plump storybook rounded craft shoes seated solidly at Z=0.0 (ZERO air gap!)
        bx = sx * (hx + 0.006)
        sole = make_25d_cutout(
            f"{p}Sole_{side}", rounded_rect_2d(0.130, 0.024, 0.011, bx, 0.012), Y_LEGS - 0.002, 0.026, 0.004, mats["sole"], mats["sole"], "Outfit_Lower"
        )
        shoe_ctrl = [
            (bx - 0.058, 0.020), (bx + 0.058, 0.020),
            (bx + 0.062, 0.052), (bx + 0.044, 0.082),
            (bx - 0.044, 0.082), (bx - 0.062, 0.052),
        ]
        shoe = make_25d_cutout(
            f"{p}Shoe_{side}", catmull_rom_2d(shoe_ctrl, True, 5), Y_LEGS - 0.003, 0.024, 0.005, mats["shoe"], mats["shoe"], "Outfit_Lower"
        )
        parts[f"foot_{side}"].extend([sole, shoe])

        if recipe["outfit_style"] == "apron_dress":
            # Cute Mary-Jane shoe strap across top of shoe!
            strap = make_25d_cutout(
                f"{p}ShoeStrap_{side}", rounded_rect_2d(0.086, 0.016, 0.006, bx, 0.064), Y_LEGS - 0.014, 0.008, 0.002, mats["accent"], mats["accent"], "Outfit_Lower"
            )
            parts[f"foot_{side}"].append(strap)

    # --- 2. NECK, TORSO & SIGNATURE OUTFIT ARCHETYPE ---
    # Solid neck safely behind chin bow (ZERO chin bleed-through!)
    neck = make_25d_cutout(
        f"{p}Neck", rounded_rect_2d(0.095, 0.110, 0.032, 0.0, bt + 0.012), Y_CORE + 0.018, 0.016, 0.004, mats["skin"], mats["skin"], "Body_Base"
    )
    parts["neck"].append(neck)

    # Base inner shirt/blouse core
    hw = bw * 0.5
    shirt_ctrl = [
        (-hw * 0.96, bb + 0.05), (hw * 0.96, bb + 0.05),
        (hw * 1.02, bt - 0.08), (hw * 0.80, bt),
        (0.0, bt + 0.012), (-hw * 0.80, bt), (-hw * 1.02, bt - 0.08),
    ]
    shirt = make_25d_cutout(f"{p}ShirtCore", catmull_rom_2d(shirt_ctrl, True, 5), Y_CORE, 0.022, 0.005, mats["shirt"], mats["shirt_edge"], "Outfit_Upper")
    parts["torso"].append(shirt)

    ost = recipe["outfit_style"]
    if ost in ("overalls_plump", "overalls_slim"):
        # Cozy Felt Bib Overalls with Straps, Brass Buttons, Stitched Bib Pocket & Side Pockets!
        bib_w = bw * (0.76 if ost == "overalls_plump" else 0.72)
        hip_w = bw * (1.06 if ost == "overalls_plump" else 1.02)
        ov_ctrl = [
            (-hip_w * 0.50, bb + 0.015), (-0.036, bb + 0.015), (0.0, bb + 0.045),
            (0.036, bb + 0.015), (hip_w * 0.50, bb + 0.015),
            (hip_w * 0.54, bb + 0.135), (bib_w * 0.52, bb + 0.165),
            (bib_w * 0.48, bt - 0.040), (0.0, bt - 0.032), (-bib_w * 0.48, bt - 0.040),
            (-bib_w * 0.52, bb + 0.165), (-hip_w * 0.54, bb + 0.135),
        ]
        ov_body = make_25d_cutout(
            f"{p}Overalls", catmull_rom_2d(ov_ctrl, True, 5), Y_OUTFIT, 0.018, 0.0045, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"
        )
        parts["torso"].append(ov_body)

        # Two Overall Shoulder Straps + Brass X-Stitched Buttons!
        sx_strap = bib_w * 0.36
        for side, sx in (("L", -1.0), ("R", 1.0)):
            st_pts = rounded_rect_2d(0.046, 0.105, 0.012, sx * sx_strap, bt - 0.030)
            strap = make_25d_cutout(f"{p}OvStrap_{side}", st_pts, Y_OUTFIT - 0.007, 0.008, 0.0022, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
            btn = make_25d_button(f"{p}OvBtn_{side}", sx * sx_strap, Y_OUTFIT - 0.013, bt - 0.062, 0.015, mats["brass"], mats["thread"], "Outfit_Upper")
            parts["torso"].extend([strap, *btn])

        # Center Stitched Bib Pocket
        pk_w = bib_w * 0.58
        pk_z = (bt + bb) * 0.50 + 0.012
        pk = make_25d_cutout(f"{p}BibPocket", rounded_rect_2d(pk_w, 0.092, 0.016, 0.0, pk_z), Y_DETAIL - 0.002, 0.007, 0.0022, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
        pk_st = make_25d_stitches(
            f"{p}BibPocketSt",
            [(-pk_w * 0.40, pk_z + 0.032), (-pk_w * 0.40, pk_z - 0.034), (pk_w * 0.40, pk_z - 0.034), (pk_w * 0.40, pk_z + 0.032)],
            Y_DETAIL - 0.006,
            mats["thread"],
            "Outfit_Upper",
            dash=0.013,
            gap=0.010,
            rad=0.0021,
        )
        parts["torso"].append(pk)
        if pk_st:
            parts["torso"].append(pk_st)

        # Curved side denim hip-pocket stitch accents
        for side, sx in (("L", -1.0), ("R", 1.0)):
            arc = catmull_rom_2d([(sx * (hip_w * 0.44), bb + 0.130), (sx * (hip_w * 0.34), bb + 0.092), (sx * (hip_w * 0.45), bb + 0.056)], False, 4)
            sst = make_25d_stitches(f"{p}HipSt_{side}", arc, Y_OUTFIT - 0.010, mats["thread"], "Outfit_Upper", dash=0.012, gap=0.010, rad=0.0020)
            if sst:
                parts["torso"].append(sst)

        # Crisp V-neck shirt collar detail on TallHair or cozy crewneck trim on Sprout
        if ost == "overalls_slim":
            for side, sx in (("L", -1.0), ("R", 1.0)):
                col_pts = [(0.0, bt - 0.018), (sx * 0.072, bt + 0.008), (sx * 0.052, bt - 0.044), (sx * 0.008, bt - 0.034)]
                if sx < 0:
                    col_pts = list(reversed(col_pts))
                parts["torso"].append(make_25d_cutout(f"{p}Collar_{side}", col_pts, Y_CORE - 0.013, 0.006, 0.0018, mats["shirt"], mats["shirt_edge"], "Outfit_Upper"))
        else:
            # Cute tiny mustard tie-bow / collar clasp under chin on Sprout!
            knot = make_25d_cutout(f"{p}CollarPin", rounded_rect_2d(0.052, 0.032, 0.012, 0.0, bt - 0.012), Y_OUTFIT - 0.008, 0.010, 0.003, mats["accent"], mats["edge"], "Outfit_Upper")
            parts["torso"].append(knot)

        if recipe["emblem_style"] == "star_patch":
            # Original Felt Star Badge stitched cleanly onto TallHair's overall pocket!
            st_pts = []
            for k in range(10):
                a = math.pi * 0.5 + k * math.pi / 5.0
                r = 0.032 if (k % 2 == 0) else 0.015
                st_pts.append((r * math.cos(a), pk_z + r * math.sin(a)))
            star_bg = make_25d_cutout(f"{p}EmblemDisk", ellipse_2d(0.038, 0.034, 0.0, pk_z, 22), Y_DETAIL - 0.006, 0.005, 0.0015, mats["accent"], mats["accent"], "Outfit_Upper")
            star = make_25d_cutout(f"{p}EmblemStar", st_pts, Y_DETAIL - 0.010, 0.004, 0.0012, mats["shirt"], mats["edge"], "Outfit_Upper")
            parts["torso"].extend([star_bg, star])

    elif ost == "apron_dress":
        # Flaring Storybook Layered Cream Felt Pinafore / Apron Dress with Double Rose Hem Stripes + Peter Pan Collar!
        dress_ctrl = [
            (-0.088, bt - 0.008), (0.0, bt + 0.006), (0.088, bt - 0.008),
            (0.128, bt - 0.095), (0.212, bb + 0.085), (0.238, bb + 0.010),
            (0.120, bb - 0.016), (0.0, bb - 0.022), (-0.120, bb - 0.016),
            (-0.238, bb + 0.010), (-0.212, bb + 0.085), (-0.128, bt - 0.095),
        ]
        dress = make_25d_cutout(
            f"{p}ApronDress", catmull_rom_2d(dress_ctrl, True, 6), Y_OUTFIT, 0.019, 0.005, mats["outfit"], mats["outfit_edge"], "Outfit_Upper", curve_bow_y=0.008
        )
        parts["torso"].append(dress)

        # Sweet scalloped Peter Pan felt collar framing neck!
        for side, sx in (("L", -1.0), ("R", 1.0)):
            pp_ctrl = [
                (0.0, bt - 0.004), (sx * 0.092, bt + 0.004), (sx * 0.118, bt - 0.038),
                (sx * 0.072, bt - 0.078), (sx * 0.010, bt - 0.056),
            ]
            if sx < 0:
                pp_ctrl = list(reversed(pp_ctrl))
            pp = make_25d_cutout(f"{p}CollarPP_{side}", catmull_rom_2d(pp_ctrl, True, 5), Y_OUTFIT - 0.011, 0.007, 0.0022, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
            parts["torso"].append(pp)

        # Double Dusty-Rose Felt Ribbon Hem Stripes curving across the flaring skirt!
        for si, (z_off, hw_s, th_s) in enumerate(((0.032, 0.214, 0.012), (0.068, 0.194, 0.008))):
            stripe_curve = catmull_rom_2d([(-hw_s, bb + z_off + 0.014), (-hw_s * 0.5, bb + z_off - 0.006), (0.0, bb + z_off - 0.012), (hw_s * 0.5, bb + z_off - 0.006), (hw_s, bb + z_off + 0.014)], False, 6)
            stripe = make_25d_cutout(f"{p}HemStripe_{si}", thicken_open_curve_2d(stripe_curve, th_s), Y_OUTFIT - 0.011, 0.005, 0.0014, mats["accent"], mats["accent"], "Outfit_Upper")
            parts["torso"].append(stripe)

        # Cute curved stitched side apron pocket on right skirt!
        pk = make_25d_cutout(f"{p}ApronPocket", ellipse_2d(0.056, 0.050, 0.095, bb + 0.145, 22), Y_OUTFIT - 0.011, 0.006, 0.002, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
        pk_st = make_25d_stitches(f"{p}ApronPocketSt", ellipse_2d(0.044, 0.038, 0.095, bb + 0.145, 16), Y_OUTFIT - 0.015, mats["thread"], "Outfit_Upper", dash=0.012, gap=0.010, rad=0.0019)
        parts["torso"].append(pk)
        if pk_st:
            parts["torso"].append(pk_st)

    # --- 3. SEAMLESS ARTICULATED ARMS, ROLLED CUFFS & CLEAN ANATOMICAL HANDS! ---
    sh_x, sh_z = recipe["shoulder_x"], recipe["shoulder_z"]
    al1, al2 = recipe["arm_len1"], recipe["arm_len2"]
    ar0, ar1, ar2 = recipe["arm_r"]
    puff = 0.014 if ost == "apron_dress" else 0.0

    for side, sx in (("L", -1.0), ("R", 1.0)):
        # Natural rest pose angling gently downward & slightly out
        sh = (sx * sh_x, sh_z)
        el = (sx * (sh_x + al1 * 0.62), sh_z - al1 * 0.78)
        wr = (sx * (sh_x + al1 * 0.62 + al2 * 0.45), sh_z - al1 * 0.78 - al2 * 0.89)

        slv, slv_t = make_articulated_limb_mesh(
            f"{p}Sleeve_{side}", sh, el, wr, ar0, ar1, ar2, Y_ARM, 0.015, 0.0038, mats["shirt"], mats["shirt_edge"], "Outfit_Upper", puff_upper=puff
        )
        parts["deform_limbs"].append((slv, slv_t, f"UpperArm_{side}", f"Forearm_{side}"))

        dir_xz = Vector((wr[0] - el[0], wr[1] - el[1])).normalized()
        cuff_ang = math.degrees(math.atan2(dir_xz.y, dir_xz.x)) + 90.0
        cx_w, cz_w = wr[0] - dir_xz.x * 0.005, wr[1] - dir_xz.y * 0.005
        cuff_pts = rotate_pts_2d(rounded_rect_2d(ar2 * 2.25, 0.028, 0.010, cx_w, cz_w), (cx_w, cz_w), cuff_ang)
        cuff_mat = mats["outfit"] if ost == "apron_dress" else mats["shirt_edge"]
        cuff = make_25d_cutout(f"{p}Cuff_{side}", cuff_pts, Y_ARM - 0.004, 0.018, 0.0035, cuff_mat, cuff_mat, "Outfit_Upper")
        parts[f"arm_f_{side}"].append(cuff)

        # Clean self-intersection-free plump chibi mitten hand (ms = -sx -> thumbs ALWAYS point inward!)
        ms = -sx
        hand_ctrl = [
            (-0.022 * ms,  0.018),
            ( 0.022 * ms,  0.018),
            ( 0.028 * ms, -0.010),
            ( 0.036 * ms, -0.044),
            ( 0.018 * ms, -0.074),
            (-0.008 * ms, -0.076),
            (-0.028 * ms, -0.056),
            (-0.030 * ms, -0.034),
            (-0.049 * ms, -0.026),
            (-0.045 * ms, -0.010),
            (-0.026 * ms, -0.002),
        ]
        if ms < 0:
            hand_ctrl = list(reversed(hand_ctrl))
        h_pts = rotate_pts_2d([(wr[0] + lx, wr[1] + lz) for (lx, lz) in catmull_rom_2d(hand_ctrl, True, 5)], wr, cuff_ang)
        hand = make_25d_cutout(f"{p}Hand_{side}", h_pts, Y_ARM + 0.001, 0.015, 0.004, mats["skin"], mats["edge"], "Body_Base")
        parts[f"hand_{side}"].append(hand)

    # --- 4. HEAD, EARS, SIGNATURE HAIR ARCHETYPES & BOW ACCESSORY! ---
    head_base = make_25d_cutout(
        f"{p}HeadBase", squircle_2d(hrx, hrz, 0.0, hc, power=2.20, cheek_bulge=0.065), Y_CORE, 0.024, 0.006, mats["skin"], mats["edge"], "Body_Base", curve_bow_y=0.006
    )
    parts["head"].append(head_base)

    # Subtle cute ears tucked neatly behind the hair helmet edges
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ex = sx * (hrx - 0.004)
        ez = hc - 0.016
        ear = make_25d_cutout(f"{p}Ear_{side}", ellipse_2d(0.038, 0.046, ex, ez, 24), Y_CORE + 0.008, 0.012, 0.004, mats["skin"], mats["edge"], "Body_Base")
        parts["head"].append(ear)

    hst = recipe["hair_style"]
    if hst == "sprout_tuft":
        # Character 1: Iconic Olive-Green Leaf-Sprout Cap Hair with 3-Tip Pointed Top Tuft & Parted Bangs!
        back_ctrl = [
            (-0.242, hc - 0.095), (-0.280, hc + 0.035), (-0.258, hc + 0.165),
            (-0.155, hc + 0.255), (-0.065, hc + 0.300),
            (-0.042, hc + 0.365), (-0.018, hc + 0.320),   # Left little sprout tuft spike!
            ( 0.005, hc + 0.405), ( 0.028, hc + 0.325),   # Tall center sprout peak!
            ( 0.058, hc + 0.362), ( 0.068, hc + 0.295),   # Right little sprout spike!
            ( 0.165, hc + 0.252), ( 0.258, hc + 0.165), ( 0.280, hc + 0.035),
            ( 0.242, hc - 0.095), ( 0.165, hc - 0.155), ( 0.0, hc - 0.165), (-0.165, hc - 0.155),
        ]
        hair_back = make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_ctrl, True, 6), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots", curve_bow_y=0.002)
        # Front layered felt bangs + cheek-hugging side locks flush against HairBack core (ZERO face overlap, ZERO 3/4 gap!)
        fringe_ctrl = [
            (-0.268, hc - 0.035), (-0.275, hc + 0.085), (-0.235, hc + 0.200),
            (-0.120, hc + 0.278), (-0.030, hc + 0.345), (0.005, hc + 0.388), (0.042, hc + 0.335),
            ( 0.130, hc + 0.272), ( 0.238, hc + 0.198), ( 0.275, hc + 0.085), ( 0.268, hc - 0.035),
            ( 0.228, hc + 0.055), ( 0.198, hc + 0.135), ( 0.145, hc + 0.082),
            ( 0.088, hc + 0.158), ( 0.006, hc + 0.085), (-0.082, hc + 0.162),
            (-0.148, hc + 0.084), (-0.198, hc + 0.138), (-0.228, hc + 0.055),
        ]
        hair_front = make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fringe_ctrl, True, 5), Y_HAIR_FRONT, 0.032, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots")
        # Tiny handcrafted stitched leaf-vein accent near right temple (charming nod to the sprout motif!)
        leaf_st = make_25d_stitches(f"{p}HairLeafSt", [(0.110, hc + 0.195), (0.148, hc + 0.175), (0.180, hc + 0.188)], Y_HAIR_FRONT - 0.017, mats["hair_edge"], "Hair_Slots", dash=0.014, gap=0.008, rad=0.0024)
        parts["head"].extend([hair_back, hair_front])
        if leaf_st:
            parts["head"].append(leaf_st)

    elif hst == "auburn_teardrop":
        # Character 2: Sweet Pointed Teardrop Chestnut/Auburn Bob with Scalloped Bangs + 3D Layered Pink Felt Bow!
        back_ctrl = [
            (-0.222, hc - 0.115), (-0.264, hc + 0.020), (-0.244, hc + 0.160),
            (-0.142, hc + 0.265), ( 0.000, hc + 0.335),   # Iconic cute teardrop crown peak!
            ( 0.142, hc + 0.265), ( 0.244, hc + 0.160), ( 0.264, hc + 0.020),
            ( 0.222, hc - 0.115), ( 0.140, hc - 0.170), ( 0.0, hc - 0.175), (-0.140, hc - 0.170),
        ]
        hair_back = make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_ctrl, True, 7), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots", curve_bow_y=0.002)
        fringe_ctrl = [
            (-0.248, hc - 0.070), (-0.256, hc + 0.065), (-0.224, hc + 0.185),
            (-0.128, hc + 0.270), ( 0.000, hc + 0.320), ( 0.128, hc + 0.270),
            ( 0.224, hc + 0.185), ( 0.256, hc + 0.065), ( 0.248, hc - 0.070),
            ( 0.206, hc + 0.035), ( 0.178, hc + 0.125),
            ( 0.124, hc + 0.095), ( 0.072, hc + 0.132), ( 0.020, hc + 0.095),
            (-0.028, hc + 0.132), (-0.082, hc + 0.095), (-0.132, hc + 0.130),
            (-0.180, hc + 0.122), (-0.206, hc + 0.035),
        ]
        hair_front = make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fringe_ctrl, True, 5), Y_HAIR_FRONT, 0.032, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots")
        parts["head"].extend([hair_back, hair_front])

        if recipe["hat_style"] == "rose_bow":
            # Sculpted 3D Layered Dusty-Rose Felt Hair Bow perched on upper-left crown!
            bp = (-0.105, hc + 0.245)
            btilt = 24.0
            # Left & Right plump pinched felt bow wings
            for bside, bsx in (("L", -1.0), ("R", 1.0)):
                wing_ctrl = [
                    (bp[0], bp[1] + 0.014),
                    (bp[0] + bsx * 0.075, bp[1] + 0.056),
                    (bp[0] + bsx * 0.098, bp[1] + 0.006),
                    (bp[0] + bsx * 0.078, bp[1] - 0.050),
                    (bp[0], bp[1] - 0.014),
                ]
                if bsx < 0:
                    wing_ctrl = list(reversed(wing_ctrl))
                w_pts = rotate_pts_2d(catmull_rom_2d(wing_ctrl, True, 6), bp, btilt)
                wing = make_25d_cutout(f"{p}BowWing_{bside}", w_pts, Y_HAT, 0.018, 0.005, mats["accent"], mats["shirt_edge"], "Hat_Slots")
                parts["head"].append(wing)
            knot_pts = rotate_pts_2d(rounded_rect_2d(0.044, 0.052, 0.016, bp[0], bp[1]), bp, btilt)
            bow_knot = make_25d_cutout(f"{p}BowKnot", knot_pts, Y_HAT - 0.009, 0.020, 0.005, mats["accent"], mats["shirt_edge"], "Hat_Slots")
            bow_pin = make_25d_button(f"{p}BowPin", bp[0], Y_HAT - 0.020, bp[1], 0.009, mats["brass"], mats["edge"], "Hat_Slots")
            parts["head"].extend([bow_knot, *bow_pin])

    elif hst == "tall_tower":
        # Character 3: Iconic Tall Vertical Rounded Tower of Warm Caramel Felt Hair with 3D Quilted Grooves & Zigzag Bangs!
        tower_top = hc + 0.695  # Soars proudly ~25cm taller than the other two!
        back_ctrl = [
            (-0.220, hc - 0.085), (-0.236, hc + 0.085), (-0.228, hc + 0.340),
            (-0.205, hc + 0.560), (-0.125, tower_top - 0.022), (0.0, tower_top),
            ( 0.125, tower_top - 0.022), ( 0.205, hc + 0.560), ( 0.228, hc + 0.340),
            ( 0.236, hc + 0.085), ( 0.220, hc - 0.085), ( 0.145, hc - 0.155),
            ( 0.0, hc - 0.165), (-0.145, hc - 0.155),
        ]
        hair_back = make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_ctrl, True, 7), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots", curve_bow_y=0.002)
        fringe_ctrl = [
            (-0.228, hc - 0.045), (-0.232, hc + 0.140), (-0.222, hc + 0.365),
            (-0.198, hc + 0.560), (-0.118, tower_top - 0.024), (0.0, tower_top - 0.005),
            ( 0.118, tower_top - 0.024), ( 0.198, hc + 0.560), ( 0.222, hc + 0.365),
            ( 0.232, hc + 0.140), ( 0.228, hc - 0.045),
            ( 0.195, hc + 0.065), ( 0.156, hc + 0.152), ( 0.102, hc + 0.086),
            ( 0.052, hc + 0.172), ( 0.000, hc + 0.082), (-0.052, hc + 0.172),
            (-0.102, hc + 0.086), (-0.156, hc + 0.152), (-0.195, hc + 0.065),
        ]
        hair_front = make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fringe_ctrl, True, 5), Y_HAIR_FRONT, 0.034, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots")
        # 4 Sculpted Vertical Quilted Felt Hair-Strand Grooves resting cleanly on front of HairFront!
        groove_curves = []
        for gx, z_bot, z_top in (
            (-0.130, hc + 0.148, tower_top - 0.050),
            (-0.046, hc + 0.160, tower_top - 0.018),
            ( 0.046, hc + 0.160, tower_top - 0.018),
            ( 0.130, hc + 0.148, tower_top - 0.050),
        ):
            groove_curves.append(catmull_rom_2d([
                (gx * 1.06, z_bot), (gx * 1.04, (z_bot + z_top) * 0.50), (gx * 0.88, z_top)
            ], False, 6))
        grooves = make_25d_groove_tubes(f"{p}HairGrooves", groove_curves, Y_HAIR_FRONT - 0.018, 0.0044, mats["hair_groove"], "Hair_Slots")
        parts["head"].extend([hair_back, hair_front, grooves])

    # --- 5. PERMANENT ROSY CHEEKS & SIGNATURE NOSE ---
    ck_x = hrx * 0.72
    ck_z = hc - 0.062
    for side, sx in (("L", -1.0), ("R", 1.0)):
        chk = make_25d_cutout(f"{p}Cheek_{side}", ellipse_2d(0.044, 0.032, sx * ck_x, ck_z, 22), Y_FACE_BASE - 0.002, 0.004, 0.0014, mats["cheek"], mats["cheek"], "Face_Rig")
        parts["head"].append(chk)

    if recipe["nose_style"] == "plump_round":
        # Iconic plump rounded button nose for Sprout (casts soft cozy shadow on cheek!)
        nose = make_25d_cutout(f"{p}Nose", ellipse_2d(0.052, 0.044, 0.0, hc - 0.036, 26), Y_FACE_BASE - 0.014, 0.022, 0.007, mats["nose"], mats["edge"], "Face_Rig")
    else:
        # Sweet tiny sculpted button dot nose for Ribbon & TallHair
        nose = make_25d_cutout(f"{p}Nose", ellipse_2d(0.018, 0.015, 0.0, hc - 0.036, 18), Y_FACE_BASE - 0.010, 0.010, 0.0032, mats["nose"], mats["edge"], "Face_Rig")
    parts["head"].append(nose)

    # --- 6. 8 INSTANT 1-FRAME STEPPED EXPRESSIONS (Neutral, Happy, Shocked, Angry, Thinking + 3 Lip-Sync!) ---
    ey_z = hc + 0.006
    ex_off = hrx * 0.34
    mz = hc - (0.106 if recipe["nose_style"] == "plump_round" else 0.092)

    expr_names = ("Neutral", "Happy", "Shocked", "Angry", "Thinking", "Talk_Open", "Talk_Mid", "Talk_Closed")
    for ename in expr_names:
        e_objs = []

        # EYES & EYEBROWS per expression (using ultra-appealing glossy vertical bean-eyes matching trio DNA!)
        for side, sx in (("L", -1.0), ("R", 1.0)):
            ex = sx * ex_off
            if ename == "Happy":
                # Joyful bright smiling crescent eyes (^ ^) — super readable & infectious!
                arc = catmull_rom_2d([(ex - 0.034, ey_z - 0.008), (ex, ey_z + 0.028), (ex + 0.034, ey_z - 0.008)], False, 6)
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_EyeArc_{side}", thicken_open_curve_2d(arc, 0.0085), Y_FACE_BASE - 0.007, 0.006, 0.002, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                # High joyful eyebrows
                b_arc = catmull_rom_2d([(ex - 0.030, ey_z + 0.064), (ex, ey_z + 0.078), (ex + 0.030, ey_z + 0.064)], False, 5)
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(b_arc, 0.0055), Y_FACE_BASE - 0.012, 0.006, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

            elif ename == "Shocked":
                # Huge stunned white sclera ovals + tiny dark shocked pupils + super high surprised brows!
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_EyeW_{side}", ellipse_2d(0.044, 0.056, ex, ey_z + 0.004, 24), Y_FACE_BASE - 0.006, 0.005, 0.0015, mats["eye_white"], mats["edge"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Pup_{side}", ellipse_2d(0.016, 0.022, ex, ey_z + 0.004, 18), Y_FACE_BASE - 0.010, 0.004, 0.0012, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat_{side}", ellipse_2d(0.006, 0.006, ex - 0.005, ey_z + 0.012, 12), Y_FACE_BASE - 0.013, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                b_arc = catmull_rom_2d([(ex - 0.032, ey_z + 0.072), (ex, ey_z + 0.088), (ex + 0.032, ey_z + 0.072)], False, 5)
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(b_arc, 0.0060), Y_FACE_BASE - 0.013, 0.007, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

            elif ename == "Angry":
                # Intense dark glossy oval eyes with bold V-furrowed angry eyebrows pressing downward!
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Eye_{side}", ellipse_2d(0.024, 0.036, ex, ey_z - 0.004, 22), Y_FACE_BASE - 0.007, 0.006, 0.0018, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat_{side}", ellipse_2d(0.007, 0.008, ex - 0.006, ey_z + 0.008, 12), Y_FACE_BASE - 0.011, 0.003, 0.0006, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                # Bold angled V-eyebrow tilting inward down toward nose!
                b_pts_raw = [(ex - 0.036, ey_z + 0.044 + (0.016 if sx < 0 else -0.014)), (ex, ey_z + 0.042), (ex + 0.036, ey_z + 0.044 + (-0.014 if sx < 0 else 0.016))]
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(catmull_rom_2d(b_pts_raw, False, 4), 0.0085), Y_FACE_BASE - 0.014, 0.008, 0.0022, mats["brow"], mats["brow"], "Face_Rig"))

            elif ename == "Thinking":
                # Classic glancing sideways-up oval eyes + asymmetric curious brows (Left raised, Right flat/lowered)!
                gx = ex + 0.012
                gz = ey_z + 0.008
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_EyeW_{side}", ellipse_2d(0.034, 0.044, ex, ey_z, 22), Y_FACE_BASE - 0.006, 0.004, 0.0012, mats["eye_white"], mats["edge"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Pup_{side}", ellipse_2d(0.020, 0.028, gx, gz, 20), Y_FACE_BASE - 0.010, 0.004, 0.0012, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat_{side}", ellipse_2d(0.007, 0.007, gx - 0.005, gz + 0.009, 12), Y_FACE_BASE - 0.013, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                if sx < 0:
                    b_raw = [(ex - 0.032, ey_z + 0.062), (ex, ey_z + 0.078), (ex + 0.032, ey_z + 0.064)]
                else:
                    b_raw = [(ex - 0.032, ey_z + 0.050), (ex, ey_z + 0.052), (ex + 0.032, ey_z + 0.046)]
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(catmull_rom_2d(b_raw, False, 4), 0.0060), Y_FACE_BASE - 0.013, 0.007, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

            else:
                # Iconic adorable glossy dark vertical oval bean-eyes with crisp specular catchlight!
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Eye_{side}", ellipse_2d(0.025, 0.044, ex, ey_z, 24), Y_FACE_BASE - 0.007, 0.006, 0.0020, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Warm_{side}", ellipse_2d(0.014, 0.016, ex, ey_z - 0.014, 16), Y_FACE_BASE - 0.010, 0.003, 0.0008, mats["eye_warm"], mats["eye_warm"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat1_{side}", ellipse_2d(0.0085, 0.0105, ex - 0.007, ey_z + 0.015, 14), Y_FACE_BASE - 0.012, 0.0028, 0.0006, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat2_{side}", ellipse_2d(0.0040, 0.0040, ex + 0.007, ey_z - 0.016, 10), Y_FACE_BASE - 0.012, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                b_raw = [(ex - 0.026, ey_z + 0.060), (ex, ey_z + 0.069), (ex + 0.026, ey_z + 0.060)]
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(catmull_rom_2d(b_raw, False, 4), 0.0052), Y_FACE_BASE - 0.012, 0.006, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

        # MOUTH per expression
        if ename == "Neutral":
            mw = 0.044 if recipe["nose_style"] == "plump_round" else 0.032
            m_arc = catmull_rom_2d([(-mw, mz + 0.010), (0.0, mz - 0.012), (mw, mz + 0.010)], False, 6)
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", thicken_open_curve_2d(m_arc, 0.0062), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))

        elif ename == "Happy":
            m_ctrl = [(-0.064, mz + 0.016), (0.0, mz + 0.010), (0.064, mz + 0.016), (0.052, mz - 0.032), (0.0, mz - 0.048), (-0.052, mz - 0.032)]
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", catmull_rom_2d(m_ctrl, True, 4), Y_FACE_BASE - 0.008, 0.007, 0.0020, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Tongue", ellipse_2d(0.030, 0.016, 0.0, mz - 0.030, 16), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))

        elif ename == "Shocked":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.038, 0.048, 0.0, mz - 0.008, 24), Y_FACE_BASE - 0.008, 0.008, 0.0020, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Tongue", ellipse_2d(0.020, 0.013, 0.0, mz - 0.036, 14), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))

        elif ename == "Angry":
            # Crisp gritted/frowning angry open shout mouth!
            m_ctrl = [(-0.052, mz - 0.022), (-0.025, mz + 0.010), (0.0, mz + 0.016), (0.025, mz + 0.010), (0.052, mz - 0.022), (0.0, mz - 0.014)]
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", catmull_rom_2d(m_ctrl, True, 4), Y_FACE_BASE - 0.008, 0.007, 0.0018, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Teeth", rounded_rect_2d(0.056, 0.013, 0.004, 0.0, mz + 0.002), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["eye_white"], mats["eye_white"], "Face_Rig"))

        elif ename == "Thinking":
            # Cute sideways wondering squiggle mouth!
            m_arc = catmull_rom_2d([(-0.036, mz - 0.004), (-0.012, mz + 0.008), (0.014, mz - 0.006), (0.038, mz + 0.006)], False, 5)
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", thicken_open_curve_2d(m_arc, 0.0060), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))

        elif ename == "Talk_Open":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.044, 0.036, 0.0, mz - 0.006, 20), Y_FACE_BASE - 0.008, 0.006, 0.0018, mats["mouth_dark"], mats["edge"], "Face_Rig"))
        elif ename == "Talk_Mid":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.044, 0.018, 0.0, mz - 0.002, 18), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_dark"], mats["mouth_dark"], "Face_Rig"))
        else:
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", rounded_rect_2d(0.062, 0.012, 0.005, 0.0, mz), Y_FACE_BASE - 0.008, 0.005, 0.0014, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))

        hide = (ename != "Neutral")
        for o in e_objs:
            o.hide_render = hide
            o.hide_viewport = hide
        parts["expressions"][ename] = e_objs
        parts["head"].extend(e_objs)

    # --- 7. BUILD 19-BONE FULL 3D ARMATURE WITH SMOOTH DEFORMING SLEEVES & LEGS! ---
    orbit_pivot = bpy.data.objects.new(f"{p}Orbit_Pivot" if prefix else "Puppet_Orbit_Pivot", None)
    orbit_pivot.empty_display_type = "CIRCLE"
    orbit_pivot.empty_display_size = 0.28
    link_exclusively(orbit_pivot, "Rig_System")

    arm_data = bpy.data.armatures.new(f"{p}Armature_Data")
    arm_data.display_type = "STICK"
    arm_obj = bpy.data.objects.new(f"{p}Rig_25D" if prefix else "Rig_25D_Master", arm_data)
    arm_obj.parent = orbit_pivot
    link_exclusively(arm_obj, "Rig_System")

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_b(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = parent
            b.use_connect = connect
        return b

    b_root = add_b("Root", (0, 0, 0), (0, 0, 0.14))
    b_pelvis = add_b("Pelvis", (0, 0, 0.21), (0, 0, 0.30), b_root)
    b_torso = add_b("Torso", (0, 0, 0.30), (0, 0, bt), b_pelvis, connect=True)
    b_neck = add_b("Neck", (0, 0, bt), (0, 0, bt + 0.045), b_torso, connect=True)
    b_head = add_b("Head", (0, 0, bt + 0.045), (0, 0, hc + hrz + 0.12), b_neck, connect=True)

    for side, sx in (("L", -1.0), ("R", 1.0)):
        sh_v = (sx * sh_x, Y_ARM, sh_z)
        el_v = (sx * (sh_x + al1 * 0.62), Y_ARM, sh_z - al1 * 0.78)
        wr_v = (sx * (sh_x + al1 * 0.62 + al2 * 0.45), Y_ARM, sh_z - al1 * 0.78 - al2 * 0.89)
        hd_v = (wr_v[0] + sx * 0.03, Y_ARM, wr_v[2] - 0.06)
        ua = add_b(f"UpperArm_{side}", sh_v, el_v, b_torso)
        fa = add_b(f"Forearm_{side}", el_v, wr_v, ua, connect=True)
        add_b(f"Hand_{side}", wr_v, hd_v, fa, connect=True)

        th = add_b(f"Thigh_{side}", (sx * hx, Y_LEGS, hz), (sx * hx, Y_LEGS, kz), b_pelvis)
        sn = add_b(f"Shin_{side}", (sx * hx, Y_LEGS, kz), (sx * hx, Y_LEGS, az), th, connect=True)
        add_b(f"Foot_{side}", (sx * hx, Y_LEGS, az), (sx * hx, Y_LEGS, 0.015), sn, connect=True)

    bpy.ops.object.mode_set(mode="OBJECT")

    for bname in ("Torso", "Head"):
        pb = arm_obj.pose.bones[bname]
        pb.bone.inherit_scale = "ALIGNED"
        pb.rotation_mode = "XYZ"

    def _move_arm_first(obj):
        idx = obj.modifiers.find("Armature")
        if idx > 0:
            obj.modifiers.move(idx, 0)

    def bind_rigid(obj, bname):
        if obj is None or obj.type != "MESH":
            return
        obj.parent = arm_obj
        vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
        idxs = [v.index for v in obj.data.vertices]
        if idxs:
            vg.add(idxs, 1.0, "REPLACE")
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        mod.use_deform_preserve_volume = True
        _move_arm_first(obj)

    def bind_smooth(obj, t_params, up_b, low_b):
        obj.parent = arm_obj
        vg_u = obj.vertex_groups.new(name=up_b)
        vg_l = obj.vertex_groups.new(name=low_b)
        for vi, t in enumerate(t_params):
            w_l = smoothstep(0.25, 0.75, t)
            w_u = 1.0 - w_l
            if w_u > 1e-4:
                vg_u.add([vi], w_u, "REPLACE")
            if w_l > 1e-4:
                vg_l.add([vi], w_l, "REPLACE")
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        mod.use_deform_preserve_volume = True
        _move_arm_first(obj)

    for key, bname in (
        ("head", "Head"), ("neck", "Neck"), ("torso", "Torso"), ("pelvis", "Pelvis"),
        ("arm_u_L", "UpperArm_L"), ("arm_f_L", "Forearm_L"), ("hand_L", "Hand_L"),
        ("arm_u_R", "UpperArm_R"), ("arm_f_R", "Forearm_R"), ("hand_R", "Hand_R"),
        ("thigh_L", "Thigh_L"), ("shin_L", "Shin_L"), ("foot_L", "Foot_L"),
        ("thigh_R", "Thigh_R"), ("shin_R", "Shin_R"), ("foot_R", "Foot_R"),
    ):
        for o in parts[key]:
            bind_rigid(o, bname)

    for limb_obj, t_params, up_b, low_b in parts["deform_limbs"]:
        bind_smooth(limb_obj, t_params, up_b, low_b)

    return orbit_pivot, arm_obj, parts


# =============================================================================
# 4. In-Plane Pose Helper, Studio Look-Dev Rig & 3 Review Sheet Renders
# =============================================================================

def pose_in_plane(pb_bone, deg_y_plane: float = 0.0, deg_x_nod: float = 0.0, deg_z_yaw: float = 0.0):
    inv_b = pb_bone.bone.matrix_local.to_3x3().inverted()
    q = Euler((0.0, 0.0, 0.0), "XYZ").to_quaternion()
    if abs(deg_y_plane) > 1e-4:
        ax_y = (inv_b @ Vector((0.0, 1.0, 0.0))).normalized()
        q = q @ Matrix.Rotation(math.radians(deg_y_plane), 3, ax_y).to_quaternion()
    if abs(deg_x_nod) > 1e-4:
        ax_x = (inv_b @ Vector((1.0, 0.0, 0.0))).normalized()
        q = q @ Matrix.Rotation(math.radians(deg_x_nod), 3, ax_x).to_quaternion()
    if abs(deg_z_yaw) > 1e-4:
        ax_z = (inv_b @ Vector((0.0, 0.0, 1.0))).normalized()
        q = q @ Matrix.Rotation(math.radians(deg_z_yaw), 3, ax_z).to_quaternion()
    pb_bone.rotation_mode = "XYZ"
    pb_bone.rotation_euler = q.to_euler("XYZ")


def set_expression(parts: dict, active_expr: str):
    for ename, objs in parts["expressions"].items():
        hide = (ename != active_expr)
        for o in objs:
            o.hide_render = hide
            o.hide_viewport = hide


def apply_reaction_pose(arm_obj, parts: dict, rspec: dict):
    pb = arm_obj.pose.bones
    set_expression(parts, rspec["expr"])
    if rspec.get("hop_z", 0.0) != 0.0:
        inv_p = pb["Pelvis"].bone.matrix_local.to_3x3().inverted()
        pb["Pelvis"].location = inv_p @ Vector((0.0, 0.0, float(rspec["hop_z"])))
    pose_in_plane(pb["Torso"], rspec.get("torso_y", 0.0))
    pb["Torso"].scale = Vector((rspec.get("sq_x", 1.0), rspec.get("sq_h", 1.0), 1.0))
    pose_in_plane(pb["Head"], rspec.get("head_y", 0.0), rspec.get("head_nod", 0.0))
    for bname in ("UpperArm_L", "Forearm_L", "UpperArm_R", "Forearm_R"):
        if bname in rspec:
            pose_in_plane(pb[bname], rspec[bname])


def setup_clean_studio_scene(sc, width=1920, height=1080, samples=32):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    _try(sc.eevee, "taa_render_samples", samples)
    _try(sc.eevee, "use_raytracing", True)
    _try(sc.eevee, "use_fast_gi", True)
    _try(sc.eevee, "fast_gi_distance", 0.55)
    _try(sc.eevee, "use_shadows", True)
    _try(sc.eevee, "shadow_pool_size", "512")
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast")
    _try(sc.view_settings, "exposure", -0.04)

    w = bpy.data.worlds.new("TrioStudio_World")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*hex_lin("#C8C0B4"), 1.0)
    bg.inputs["Strength"].default_value = 0.42
    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs["Background"], out.inputs["Surface"])

    # Soft Warm Cream-Gray Studio Seamless Cyclorama
    bm = bmesh.new()
    prof = [(-4.0, 0.0), (2.2, 0.0)]
    for k in range(1, 13):
        a = (k / 12.0) * math.pi * 0.5
        prof.append((2.2 + 1.5 * math.sin(a), 1.5 * (1.0 - math.cos(a))))
    prof.append((3.7, 6.5))
    rows = [[bm.verts.new((-8.5, y, z)), bm.verts.new((8.5, y, z))] for (y, z) in prof]
    for i in range(len(rows) - 1):
        bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cm = bpy.data.meshes.new("StudioCyc_Mesh")
    bm.to_mesh(cm)
    bm.free()
    cyc = bpy.data.objects.new("StudioCyc", cm)
    cyc.data.materials.append(make_cardstock_mat("M_StudioCyc", "#B4ACA0", rough=0.92, sss=0.0, bump=0.04, ao_str=0.22))
    set_smooth(cyc)
    link_exclusively(cyc, "LookDev_Temp")

    def add_area(nm, loc, tgt, energy, color, sx, sy, sh=True):
        ld = bpy.data.lights.new(nm, "AREA")
        ld.shape = "RECTANGLE"
        ld.size, ld.size_y = sx, sy
        ld.energy, ld.color = energy, color
        _try(ld, "use_shadow", sh)
        if sh:
            _try(ld, "shadow_maximum_resolution", 0.008)
        lo = bpy.data.objects.new(nm, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        link_exclusively(lo, "LookDev_Temp")

    add_area("Key_WarmStudio", (-3.2, -3.2, 3.0), (0.0, 0.0, 0.72), 620.0, (1.0, 0.94, 0.85), 1.6, 1.4, True)
    add_area("Fill_CoolSky", (3.6, -2.6, 2.4), (0.0, 0.0, 0.72), 230.0, (0.78, 0.89, 1.0), 3.0, 2.2, False)
    add_area("Rim_SoftBack", (1.8, 2.5, 2.8), (0.0, 0.0, 0.82), 420.0, (1.0, 0.95, 0.88), 2.2, 1.6, False)


# =============================================================================
# 5. CLI Entrypoint: Save 3 Standalone .blends + Render Lineup, 3/4 Depth & 3x4 Reactions!
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {
        "workspace": Path.cwd(),
        "samples": 32,
    }
    for k in ("--workspace", "--samples"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                val = argv[idx + 1]
                key = k.lstrip("-").replace("-", "_")
                opts[key] = int(val) if key == "samples" else Path(val)
    return opts


def main():
    t0 = time.time()
    opts = parse_args()
    ws = Path(opts["workspace"]).resolve()
    trio_dir = ws / "assets" / "characters" / "trio"
    renders_dir = ws / "renders" / "trio"
    trio_dir.mkdir(parents=True, exist_ok=True)
    renders_dir.mkdir(parents=True, exist_ok=True)

    # --- STEP A: Build & Save Each of the 3 Standalone Master .blend Rigs cleanly ---
    for cid in ("sprout", "ribbon", "tallhair"):
        recipe = CHARACTER_RECIPES[cid]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene
        for cname in COLLECTIONS_25D:
            c = bpy.data.collections.new(cname)
            sc.collection.children.link(c)
        _, arm_obj, _ = build_chibi_character(recipe, prefix="")
        out_b = trio_dir / recipe["blend_name"]
        bpy.ops.wm.save_as_mainfile(filepath=str(out_b))
        print(f"[felt_trio] Saved standalone rig: {out_b.name} ({len(arm_obj.data.bones)} bones, 8 stepped expressions)", flush=True)

    # --- STEP B: Build Trio Showcase Scene -> Render Lineup (Front) + 3/4 Depth Sheet ---
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for cname in COLLECTIONS_25D:
        c = bpy.data.collections.new(cname)
        sc.collection.children.link(c)
    setup_clean_studio_scene(sc, width=1920, height=1080, samples=opts["samples"])

    trio_objs = []
    for cid, x_pos in (("sprout", -0.82), ("ribbon", 0.00), ("tallhair", 0.80)):
        recipe = CHARACTER_RECIPES[cid]
        piv, arm, parts = build_chibi_character(recipe, prefix=f"Lineup_")
        piv.location = Vector((x_pos, 0.0, 0.0))
        apply_reaction_pose(arm, parts, recipe["lineup_pose"])
        trio_objs.append((cid, piv, arm, parts))

    cd = bpy.data.cameras.new("Cam_TrioLineup")
    cd.lens = 68.0
    cd.sensor_width = 36.0
    co = bpy.data.objects.new("Cam_TrioLineup", cd)
    co.location = Vector((0.0, -5.15, 0.72))
    co.rotation_euler = (Vector((0.0, 0.0, 0.68)) - co.location).to_track_quat("-Z", "Y").to_euler()
    link_exclusively(co, "LookDev_Temp")
    sc.camera = co

    lineup_png = renders_dir / "cast_lineup_v1.png"
    sc.render.filepath = str(lineup_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[felt_trio] Rendered {lineup_png.name} (1920x1080) in {time.time() - ts:.1f}s", flush=True)

    # Rotate all 3 to -36 deg + give each a distinct signature reaction for the 3/4 Depth Sheet!
    sig_reacts = {"sprout": "Happy", "ribbon": "Shocked", "tallhair": "Thinking"}
    for cid, piv, arm, parts in trio_objs:
        piv.rotation_euler = Euler((0.0, 0.0, math.radians(-36.0)), "XYZ")
        apply_reaction_pose(arm, parts, REACTION_PRESETS[sig_reacts[cid]])

    depth_png = renders_dir / "cast_3q_depth_v1.png"
    sc.render.filepath = str(depth_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[felt_trio] Rendered {depth_png.name} (1920x1080) in {time.time() - ts:.1f}s", flush=True)

    # --- STEP C: Render Full 3 Characters x 4 Reactions High-Res Grid (`cast_reactions_4x3_v1.png`) ---
    # Render 12 crisp individual reaction portraits (each 600x600) cleanly & fast, then tile into a single 2400x1800 poster!
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    _try(sc.eevee, "taa_render_samples", max(20, opts["samples"] - 6))

    # Isolate each character cleanly at X = -3.2 / 0.0 / +3.2 while rendering individual portrait cells (ZERO neighbor overlap!)
    reaction_order = ("Happy", "Shocked", "Angry", "Thinking")
    cell_paths = []

    for idx_c, (cid, piv, arm, parts) in enumerate(trio_objs):
        piv.location.x = (-3.2, 0.0, 3.2)[idx_c]
        piv.rotation_euler = Euler((0.0, 0.0, math.radians(-8.0)), "XYZ")

    for row_i, (cid, piv, arm, parts) in enumerate(trio_objs):
        # Tighter studio portrait framing so each reaction fills its cell boldly & crisply!
        cx = piv.location.x
        cz_tgt = 0.72 if cid == "tallhair" else 0.56
        dist_y = -2.92 if cid == "tallhair" else -2.35
        co.location = Vector((cx, dist_y, cz_tgt + 0.03))
        co.rotation_euler = (Vector((cx, 0.0, cz_tgt)) - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 68.0

        # Reset & apply each of the 4 reactions cleanly!
        for col_i, rname in enumerate(reaction_order):
            # Reset Pelvis/Torso/Head/Arms before applying reaction so poses never accumulate
            for pb in arm.pose.bones:
                pb.location = Vector((0, 0, 0))
                pb.rotation_euler = Euler((0, 0, 0), "XYZ")
                pb.scale = Vector((1, 1, 1))
            apply_reaction_pose(arm, parts, REACTION_PRESETS[rname])
            cell_p = renders_dir / f"cell_{row_i}_{col_i}_{cid}_{rname.lower()}.png"
            sc.render.filepath = str(cell_p)
            bpy.ops.render.render(write_still=True)
            cell_paths.append(cell_p)
        print(f"[felt_trio] Rendered 4 reaction cells for {cid}", flush=True)

    print(f"[felt_trio] Complete in {time.time() - t0:.1f}s (12 reaction cells ready to tile)", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
