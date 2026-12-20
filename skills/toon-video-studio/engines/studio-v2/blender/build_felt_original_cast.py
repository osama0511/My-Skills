"""build_felt_original_cast.py: 100% Original IP-Safe 2.5D Felt & Cardstock Character Studio (Blender 5.2/5.3).

Transforms adorable chibi storybook proportions into 3 completely original, copyright-safe studio mascots
harmonized with our tactile handcrafted felt & cardstock diorama palette (ZERO overlap with third-party IPs):
  1. char_01_zaid.blend  — Cozy Explorer: curly espresso puffs under a mustard ribbed pom-pom beanie,
                           oatmeal turtleneck, stitched sage utility vest with brass snaps, walnut trousers & boots
  2. char_02_lina.blend  — Creative Storyteller: plum-indigo twin space-buns with gold bands & teal star clip,
                           terracotta cardigan, sage scalloped collar, slate-teal pleated skirt & Mary-Jane shoes
  3. char_03_sami.blend  — Quirky Gadgeteer: tall sculpted cinnamon-copper curly hair cloud with teal headband
                           & miniature yellow pencil tucked behind it, slate-blue hoodie with ochre chest band & sneakers

Every character is built parametrically from JSON-ready recipes and includes:
  - Full 17-bone 3D Armature (`Rig_25D_Master`) + Z-orbit protection pivot (`Puppet_Orbit_Pivot`)
  - Spike-free seamless articulated felt sleeves & legs (`Armature -> Solidify -> Subsurf`)
  - Zero air gaps, zero self-intersecting hands, solid 3/4 hair depth, 3D cream running stitches & brass buttons
  - 8 instant 1-frame stepped facial expressions:
      Neutral, Happy, Shocked, Angry, Thinking, Talk_Open, Talk_Mid, Talk_Closed

Usage:
    blender -b --factory-startup --python build_felt_original_cast.py -- \
        --workspace <dir> --samples 30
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
# 0. 100% Original Character Recipes (Parametric & Extensible for Skill!)
# =============================================================================

ORIGINAL_CAST_RECIPES = {
    "zaid": {
        "id": "zaid",
        "blend_name": "char_01_zaid.blend",
        "display_name": "Zaid (زياد)",
        "head_cz": 0.675,
        "head_rx": 0.236,
        "head_rz": 0.206,
        "body_top_z": 0.486,
        "body_bot_z": 0.165,
        "body_w": 0.336,
        "shoulder_x": 0.162,
        "shoulder_z": 0.432,
        "arm_len1": 0.118,
        "arm_len2": 0.102,
        "arm_r": (0.054, 0.047, 0.040),
        "hip_x": 0.088,
        "hip_z": 0.220,
        "knee_z": 0.140,
        "ankle_z": 0.068,
        "leg_r": (0.064, 0.056, 0.048),
        "hair_style": "curly_beanie_explorer",
        "nose_style": "warm_oval",
        "outfit_style": "sage_utility_vest",
        "palette": {
            "skin": "#ECC3A0",
            "skin_inner": "#D49E7D",
            "edge": "#F9EFE0",
            "cheek": "#DE7A6A",
            "nose": "#D89378",
            "hair": "#3A251B",
            "hair_edge": "#543A2C",
            "hat": "#D89B30",
            "hat_band": "#BA7E22",
            "hat_edge": "#ECC065",
            "shirt": "#ECE2CE",
            "shirt_edge": "#DDD0B8",
            "main_outfit": "#496947",
            "main_edge": "#62865E",
            "pants": "#5C4535",
            "pants_edge": "#755A48",
            "accent": "#C95542",
            "shoe": "#3E291F",
            "sole": "#221712",
            "thread": "#F5EAD4",
        },
        "lineup_pose": {
            "UpperArm_L": -10.0, "Forearm_L": -58.0,
            "UpperArm_R": -28.0, "Forearm_R": -58.0,  # One friendly waving hand + one cozy relaxed hand!
            "expr": "Neutral",
        },
    },
    "lina": {
        "id": "lina",
        "blend_name": "char_02_lina.blend",
        "display_name": "Lina (لينا)",
        "head_cz": 0.668,
        "head_rx": 0.218,
        "head_rz": 0.198,
        "body_top_z": 0.482,
        "body_bot_z": 0.132,
        "body_w": 0.286,
        "shoulder_x": 0.138,
        "shoulder_z": 0.432,
        "arm_len1": 0.114,
        "arm_len2": 0.098,
        "arm_r": (0.050, 0.042, 0.036),
        "hip_x": 0.072,
        "hip_z": 0.195,
        "knee_z": 0.125,
        "ankle_z": 0.062,
        "leg_r": (0.044, 0.039, 0.035),
        "hair_style": "twin_space_buns",
        "nose_style": "tiny_dot",
        "outfit_style": "teal_pleated_jumper",
        "palette": {
            "skin": "#F3D3B8",
            "skin_inner": "#DCA68A",
            "edge": "#FAF1E6",
            "cheek": "#E7867C",
            "nose": "#D89882",
            "hair": "#2E2538",
            "hair_edge": "#483B56",
            "hat": "#E2A338",
            "hat_band": "#397D88",
            "hat_edge": "#F0C36B",
            "shirt": "#C95B45",
            "shirt_edge": "#DF7762",
            "main_outfit": "#2C5E6E",
            "main_edge": "#447C8E",
            "pants": "#F2E9DA",
            "pants_edge": "#E0D4C2",
            "accent": "#82AA9B",
            "shoe": "#7B4A2F",
            "sole": "#402518",
            "thread": "#F4E5C4",
        },
        "lineup_pose": {
            "UpperArm_L": -6.0, "Forearm_L": -48.0,
            "UpperArm_R": 6.0, "Forearm_R": 48.0,
            "expr": "Neutral",
        },
    },
    "sami": {
        "id": "sami",
        "blend_name": "char_03_sami.blend",
        "display_name": "Sami (سامي)",
        "head_cz": 0.672,
        "head_rx": 0.218,
        "head_rz": 0.200,
        "body_top_z": 0.484,
        "body_bot_z": 0.162,
        "body_w": 0.308,
        "shoulder_x": 0.150,
        "shoulder_z": 0.432,
        "arm_len1": 0.116,
        "arm_len2": 0.100,
        "arm_r": (0.049, 0.043, 0.037),
        "hip_x": 0.080,
        "hip_z": 0.220,
        "knee_z": 0.140,
        "ankle_z": 0.068,
        "leg_r": (0.056, 0.050, 0.044),
        "hair_style": "tall_curly_wave_pencil",
        "nose_style": "playful_triangle",
        "outfit_style": "slate_stripe_hoodie",
        "palette": {
            "skin": "#DFA982",
            "skin_inner": "#C48862",
            "edge": "#F4DEC8",
            "cheek": "#DD756A",
            "nose": "#C88364",
            "hair": "#A64B2B",
            "hair_edge": "#C46642",
            "hat": "#36737E",
            "hat_band": "#E8C048",
            "hat_edge": "#53949F",
            "shirt": "#44688C",
            "shirt_edge": "#5E84AA",
            "main_outfit": "#44688C",
            "main_edge": "#5E84AA",
            "pants": "#3C3644",
            "pants_edge": "#554E60",
            "accent": "#E2A638",
            "shoe": "#C85646",
            "sole": "#EFE8DA",
            "thread": "#F5EAD4",
        },
        "lineup_pose": {
            "UpperArm_L": 22.0, "Forearm_L": -64.0,
            "UpperArm_R": -18.0, "Forearm_R": 16.0,
            "expr": "Neutral",
        },
    },
}

REACTION_PRESETS = {
    "Happy": {
        "label": "Happy / Excited",
        "expr": "Happy",
        "torso_y": -3.0, "head_y": -5.0,
        "sq_x": 0.96, "sq_h": 1.06, "hop_z": 0.020,
        "UpperArm_L": 54.0, "Forearm_L": 36.0,
        "UpperArm_R": -54.0, "Forearm_R": -36.0,
    },
    "Shocked": {
        "label": "Shocked / Surprised",
        "expr": "Shocked",
        "torso_y": 2.0, "head_y": 4.0,
        "sq_x": 0.91, "sq_h": 1.11, "hop_z": 0.028,
        "UpperArm_L": 28.0, "Forearm_L": 74.0,
        "UpperArm_R": -28.0, "Forearm_R": -74.0,
    },
    "Angry": {
        "label": "Angry / Annoyed",
        "expr": "Angry",
        "torso_y": 0.0, "head_y": 0.0, "head_nod": 4.0,
        "sq_x": 1.06, "sq_h": 0.94, "hop_z": -0.015,
        "UpperArm_L": 36.0, "Forearm_L": -78.0,
        "UpperArm_R": -36.0, "Forearm_R": 78.0,
    },
    "Thinking": {
        "label": "Thinking / Confused",
        "expr": "Thinking",
        "torso_y": -4.0, "head_y": -8.0,
        "sq_x": 1.0, "sq_h": 1.0, "hop_z": 0.0,
        "UpperArm_L": 32.0, "Forearm_L": -74.0,
        "UpperArm_R": -18.0, "Forearm_R": -90.0,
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
# 1. Blender 5.2 / 5.3 Safe Utilities & Handcrafted Felt/Cardstock PBR Shaders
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


def link_exclusively(obj, col_name: str):
    if col_name not in bpy.data.collections:
        c = bpy.data.collections.new(col_name)
        bpy.context.scene.collection.children.link(c)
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


def make_felt_mat(name: str, hex_col: str, rough=0.91, sheen=0.62, ao_str=0.58, bump=0.42):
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


def make_brass_mat(name: str = "M_MetalCraft_Orig"):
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
        "nose": make_cardstock_mat(p + "Nose", pal["nose"], rough=0.82, sss=0.07, bump=0.17, ao_str=0.38),
        "cheek": make_felt_mat(p + "Cheek", pal["cheek"], rough=0.92, sheen=0.52, ao_str=0.20, bump=0.22),
        "hair": make_felt_mat(p + "Hair", pal["hair"], rough=0.90, sheen=0.56, ao_str=0.56, bump=0.42),
        "hair_edge": make_felt_mat(p + "HairEdge", pal["hair_edge"], rough=0.90, sheen=0.50, ao_str=0.35, bump=0.34),
        "hat": make_felt_mat(p + "Hat", pal["hat"], rough=0.91, sheen=0.64, ao_str=0.58, bump=0.46),
        "hat_band": make_felt_mat(p + "HatBand", pal["hat_band"], rough=0.91, sheen=0.60, ao_str=0.56, bump=0.44),
        "hat_edge": make_felt_mat(p + "HatEdge", pal["hat_edge"], rough=0.90, sheen=0.54, ao_str=0.34, bump=0.32),
        "shirt": make_felt_mat(p + "Shirt", pal["shirt"], rough=0.90, sheen=0.62, ao_str=0.56, bump=0.40),
        "shirt_edge": make_felt_mat(p + "ShirtEdge", pal["shirt_edge"], rough=0.90, sheen=0.54, ao_str=0.34, bump=0.32),
        "outfit": make_felt_mat(p + "Outfit", pal["main_outfit"], rough=0.91, sheen=0.64, ao_str=0.58, bump=0.44),
        "outfit_edge": make_felt_mat(p + "OutfitEdge", pal["main_edge"], rough=0.90, sheen=0.56, ao_str=0.34, bump=0.34),
        "pants": make_felt_mat(p + "Pants", pal["pants"], rough=0.91, sheen=0.56, ao_str=0.58, bump=0.40),
        "pants_edge": make_felt_mat(p + "PantsEdge", pal["pants_edge"], rough=0.90, sheen=0.48, ao_str=0.36, bump=0.32),
        "accent": make_felt_mat(p + "Accent", pal["accent"], rough=0.90, sheen=0.62, ao_str=0.52, bump=0.38),
        "shoe": make_felt_mat(p + "Shoe", pal["shoe"], rough=0.72, sheen=0.28, ao_str=0.54, bump=0.28),
        "sole": make_felt_mat(p + "Sole", pal["sole"], rough=0.84, sheen=0.16, ao_str=0.44, bump=0.32),
        "thread": make_felt_mat(p + "Thread", pal["thread"], rough=0.86, sheen=0.62, ao_str=0.32, bump=0.22),
        "wood": make_felt_mat("M_Orig_PencilWood", "#E5C292", rough=0.82, sheen=0.25, ao_str=0.36, bump=0.22),
        "eraser": make_felt_mat("M_Orig_EraserPink", "#E0888A", rough=0.88, sheen=0.35, ao_str=0.30, bump=0.20),
        "brow": make_felt_mat("M_Orig_BrowDark", "#2A1B14", rough=0.90, sheen=0.42, ao_str=0.50, bump=0.30),
        "eye_dark": make_glossy_mat("M_Orig_EyeDark", "#191311", rough=0.025),
        "eye_warm": make_glossy_mat("M_Orig_EyeWarm", "#4A2E20", rough=0.03),
        "eye_white": make_glossy_mat("M_Orig_EyeWhite", "#FAF5EC", rough=0.12),
        "eye_catch": make_glossy_mat("M_Orig_EyeCatch", "#FFFFFF", rough=0.01, emission=1.18),
        "mouth_dark": make_felt_mat("M_Orig_MouthDark", "#431820", rough=0.92, sheen=0.22, ao_str=0.40, bump=0.18),
        "mouth_line": make_felt_mat("M_Orig_MouthLine", "#361D18", rough=0.90, sheen=0.28, ao_str=0.42, bump=0.22),
        "tongue": make_felt_mat("M_Orig_Tongue", "#E26C6B", rough=0.84, sheen=0.30, ao_str=0.28, bump=0.16),
        "brass": make_brass_mat(),
    }


# =============================================================================
# 2. Smooth 2D Vector Curves & Spike-Free 2.5D Primitives
# =============================================================================

def rotate_pts_2d(pts: list, pivot_xz: tuple, deg: float) -> list:
    rad = math.radians(deg)
    ca, sa = math.cos(rad), math.sin(rad)
    px, pz = pivot_xz
    return [(px + (x - px) * ca - (z - pz) * sa, pz + (x - px) * sa + (z - pz) * ca) for (x, z) in pts]


def catmull_rom_2d(ctrl_pts: list, closed: bool = True, samples_per_seg: int = 8) -> list:
    n = len(ctrl_pts)
    if n < 3:
        return list(ctrl_pts)
    out = []
    seg_count = n if closed else (n - 1)
    for i in range(seg_count):
        if closed:
            p0, p1, p2, p3 = ctrl_pts[(i - 1) % n], ctrl_pts[i % n], ctrl_pts[(i + 1) % n], ctrl_pts[(i + 2) % n]
        else:
            p0, p1 = ctrl_pts[max(0, i - 1)], ctrl_pts[i]
            p2, p3 = ctrl_pts[min(n - 1, i + 1)], ctrl_pts[min(n - 1, i + 2)]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append((x, z))
    if not closed:
        out.append(ctrl_pts[-1])
    return out


def ellipse_2d(rx, rz, cx=0.0, cz=0.0, n=36):
    return [(cx + rx * math.cos(2.0 * math.pi * i / n), cz + rz * math.sin(2.0 * math.pi * i / n)) for i in range(n)]


def squircle_2d(rx, rz, cx=0.0, cz=0.0, power=2.25, n=48, cheek_bulge=0.058):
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
        hw = half_w * (0.72 if (i == 0 or i == n - 1) else 1.0)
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
    mat_face,
    mat_rim,
    col_name: str,
    puff_upper: float = 0.0,
):
    """Spike-free seamless 32-ring felt limb (`Armature -> Solidify(even=False) -> Subsurf(1)`)."""
    p_sh, p_el, p_wr = Vector(p0_xz), Vector(p1_xz), Vector(p2_xz)
    d1, d2 = (p_el - p_sh).normalized(), (p_wr - p_el).normalized()
    n1, n2 = Vector((-d1.y, d1.x)), Vector((-d2.y, d2.x))

    stations = []
    for k in range(5):
        ang = (k / 4.0) * math.pi * 0.5
        stations.append((p_sh - d1 * (r0 * math.cos(ang)), max(0.004, r0 * math.sin(ang)), n1, 0.0))
    for k in range(1, 17):
        u = k / 16.0
        w = r0 * (1.0 - u) + r1 * u + puff_upper * math.sin(u * math.pi)
        stations.append((p_sh.lerp(p_el, u), w, n1.lerp(n2, smoothstep(0.60, 1.0, u)).normalized(), u * 0.5))
    for k in range(1, 17):
        u = k / 16.0
        w = r1 * (1.0 - u) + r2 * u
        stations.append((p_el.lerp(p_wr, u), w, n1.lerp(n2, smoothstep(0.0, 0.40, u) * 0.5 + 0.5).normalized(), 0.5 + u * 0.5))

    bm = bmesh.new()
    u_cols = (-1.0, -0.5, 0.0, 0.5, 1.0)
    grid, v_t_params = [], []
    for c, hw, nrm, t_param in stations:
        row = []
        for uc in u_cols:
            pt = c + nrm * (uc * hw)
            row.append(bm.verts.new((pt.x, y_center + 0.0022 * (uc * uc), pt.y)))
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
    sol.use_even_offset = False
    sol.material_offset = 0
    sol.material_offset_rim = 1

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
        v0, vm, v1 = Vector((p0[0], y_surface + 0.001, p0[1])), Vector((pm[0], y_surface - 0.0038, pm[1])), Vector((p1[0], y_surface + 0.001, p1[1]))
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


def make_3d_pompom(name: str, loc: tuple, radius: float, mat, col_name: str):
    """Plush sculpted 3D felt pom-pom with subtle wool clusters."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=radius)
    for v in bm.verts:
        # Organic fuzzy wool puffiness
        n_bump = 1.0 + 0.09 * math.sin(v.co.x * 90.0) * math.cos(v.co.z * 90.0)
        v.co *= n_bump
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    m = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(m)
    bm.free()
    obj = bpy.data.objects.new(name, m)
    obj.location = Vector(loc)
    obj.data.materials.append(mat)
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def make_mini_pencil(name: str, loc: tuple, rot_y_deg: float, mats: dict, col_name: str):
    """Charming handcrafted miniature yellow craft pencil tucked behind Sami's headband!"""
    objs = []
    # Pencil body (hexagonal rod) + wood cone + graphite tip + pink eraser + brass ferrule
    parts_spec = [
        ("Body", 0.011, 0.011, 0.155, 0.0, mats["accent"]),
        ("Ferrule", 0.0115, 0.0115, 0.022, -0.088, mats["brass"]),
        ("Eraser", 0.011, 0.0105, 0.022, -0.108, mats["eraser"]),
        ("WoodTip", 0.011, 0.0035, 0.030, +0.092, mats["wood"]),
        ("Lead", 0.0035, 0.0008, 0.012, +0.112, mats["brow"]),
    ]
    xf_root = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(math.radians(rot_y_deg), 4, "Y")
    for sname, r1, r2, dp, z_off, mt in parts_spec:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8 if sname == "Body" else 14, radius1=r1, radius2=r2, depth=dp, matrix=xf_root @ Matrix.Translation((0, 0, z_off)))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mm = bpy.data.meshes.new(f"{name}_{sname}_Mesh")
        bm.to_mesh(mm)
        bm.free()
        ob = bpy.data.objects.new(f"{name}_{sname}", mm)
        ob.data.materials.append(mt)
        set_smooth(ob)
        link_exclusively(ob, col_name)
        objs.append(ob)
    return objs


# =============================================================================
# 3. Original 2.5D Tactile Chibi Character Builder
# =============================================================================

Y_HAIR_BACK = +0.018
Y_LEGS = +0.010
Y_CORE = 0.000
Y_OUTFIT = -0.014
Y_ARM = -0.026
Y_DETAIL = -0.023
Y_FACE_BASE = -0.015
Y_HAIR_FRONT = -0.007  # Spans [-0.023 .. +0.009] meeting HairBack [+0.007 .. +0.029] solidly!
Y_HAT = -0.032


def build_original_character(recipe: dict, prefix: str = "") -> tuple:
    cid = recipe["id"]
    p = f"{prefix}{cid}_"
    mats = build_char_materials(cid, recipe["palette"])

    hc = recipe["head_cz"]
    hrx, hrz = recipe["head_rx"], recipe["head_rz"]
    bt, bb, bw = recipe["body_top_z"], recipe["body_bot_z"], recipe["body_w"]
    ost = recipe["outfit_style"]

    parts = {
        "head": [], "neck": [], "torso": [], "pelvis": [],
        "arm_u_L": [], "arm_f_L": [], "hand_L": [],
        "arm_u_R": [], "arm_f_R": [], "hand_R": [],
        "thigh_L": [], "shin_L": [], "foot_L": [],
        "thigh_R": [], "shin_R": [], "foot_R": [],
        "deform_limbs": [],
        "expressions": {},
    }

    # --- 1. LOWER BODY & DISTINCT CRAFT FOOTWEAR (Hiking Boots / Mary-Janes / Retro Sneakers!) ---
    hx, hz = recipe["hip_x"], recipe["hip_z"]
    kz, az = recipe["knee_z"], recipe["ankle_z"]
    lr0, lr1, lr2 = recipe["leg_r"]

    for side, sx in (("L", -1.0), ("R", 1.0)):
        hip_pt, knee_pt, ank_pt = (sx * hx, hz), (sx * hx, kz), (sx * hx, az)
        leg_obj, leg_t = make_articulated_limb_mesh(
            f"{p}Leg_{side}", hip_pt, knee_pt, ank_pt, lr0, lr1, lr2, Y_LEGS, 0.018, mats["pants"], mats["pants_edge"], "Outfit_Lower"
        )
        parts["deform_limbs"].append((leg_obj, leg_t, f"Thigh_{side}", f"Shin_{side}"))

        bx = sx * (hx + 0.006)
        sole = make_25d_cutout(
            f"{p}Sole_{side}", rounded_rect_2d(0.132, 0.024, 0.011, bx, 0.012), Y_LEGS - 0.002, 0.026, 0.004, mats["sole"], mats["sole"], "Outfit_Lower"
        )
        shoe_ctrl = [
            (bx - 0.058, 0.020), (bx + 0.058, 0.020),
            (bx + 0.062, 0.052), (bx + 0.044, 0.084),
            (bx - 0.044, 0.084), (bx - 0.062, 0.052),
        ]
        shoe = make_25d_cutout(
            f"{p}Shoe_{side}", catmull_rom_2d(shoe_ctrl, True, 5), Y_LEGS - 0.003, 0.024, 0.005, mats["shoe"], mats["shoe"], "Outfit_Lower"
        )
        parts[f"foot_{side}"].extend([sole, shoe])

        if ost == "sage_utility_vest":
            # Zaid: Cozy cuffed pant hem + mustard boot laces!
            cuff_p = make_25d_cutout(f"{p}PantCuff_{side}", rounded_rect_2d(0.112, 0.024, 0.009, sx * hx, az + 0.020), Y_LEGS - 0.004, 0.022, 0.003, mats["pants_edge"], mats["pants_edge"], "Outfit_Lower")
            laces = make_25d_stitches(f"{p}BootLace_{side}", [(bx - 0.024, 0.052), (bx + 0.024, 0.060), (bx - 0.022, 0.070), (bx + 0.022, 0.076)], Y_LEGS - 0.015, mats["hat"], "Outfit_Lower", dash=0.046, gap=0.005, rad=0.0030)
            parts[f"shin_{side}"].append(cuff_p)
            if laces:
                parts[f"foot_{side}"].append(laces)
        elif ost == "teal_pleated_jumper":
            # Lina: Tan Mary-Jane strap with tiny gold buckle dot + cute ribbed cream sock top!
            strap = make_25d_cutout(f"{p}MJStrap_{side}", rounded_rect_2d(0.088, 0.015, 0.006, bx, 0.064), Y_LEGS - 0.014, 0.008, 0.002, mats["hat"], mats["hat_edge"], "Outfit_Lower")
            parts[f"foot_{side}"].append(strap)
        else:
            # Sami: Retro cream toe-cap & cream sneaker laces + charcoal jogger cuff!
            cuff_j = make_25d_cutout(f"{p}JogCuff_{side}", rounded_rect_2d(0.102, 0.022, 0.009, sx * hx, az + 0.020), Y_LEGS - 0.004, 0.021, 0.003, mats["pants_edge"], mats["pants_edge"], "Outfit_Lower")
            toecap = make_25d_cutout(f"{p}ToeCap_{side}", rounded_rect_2d(0.072, 0.024, 0.010, bx, 0.036), Y_LEGS - 0.014, 0.008, 0.0025, mats["sole"], mats["sole"], "Outfit_Lower")
            laces = make_25d_stitches(f"{p}SneakLace_{side}", [(bx - 0.022, 0.058), (bx + 0.022, 0.066), (bx - 0.020, 0.074)], Y_LEGS - 0.015, mats["sole"], "Outfit_Lower", dash=0.042, gap=0.005, rad=0.0028)
            parts[f"shin_{side}"].append(cuff_j)
            parts[f"foot_{side}"].append(toecap)
            if laces:
                parts[f"foot_{side}"].append(laces)

    # --- 2. SOLID SEAMLESS NECK & 3 COMPLETELY ORIGINAL OUTFIT ARCHETYPES! ---
    neck = make_25d_cutout(
        f"{p}Neck", rounded_rect_2d(0.094, 0.110, 0.032, 0.0, bt + 0.012), Y_CORE + 0.018, 0.016, 0.004, mats["skin"], mats["skin"], "Body_Base"
    )
    parts["neck"].append(neck)

    hw = bw * 0.5
    shirt_ctrl = [
        (-hw * 0.96, bb + 0.05), (hw * 0.96, bb + 0.05),
        (hw * 1.02, bt - 0.08), (hw * 0.80, bt),
        (0.0, bt + 0.012), (-hw * 0.80, bt), (-hw * 1.02, bt - 0.08),
    ]
    shirt = make_25d_cutout(f"{p}ShirtCore", catmull_rom_2d(shirt_ctrl, True, 5), Y_CORE, 0.022, 0.005, mats["shirt"], mats["shirt_edge"], "Outfit_Upper")
    parts["torso"].append(shirt)

    if ost == "sage_utility_vest":
        # ZAID: Oatmeal Turtleneck + Quilted Sage Explorer Utility Vest + Sleek Walnut Trousers Waistband!
        pelv_ctrl = [(-0.145, bb + 0.10), (0.145, bb + 0.10), (0.148, bb + 0.015), (0.035, bb + 0.012), (0.0, bb + 0.044), (-0.035, bb + 0.012), (-0.148, bb + 0.015)]
        parts["pelvis"].append(make_25d_cutout(f"{p}PantsPelvis", catmull_rom_2d(pelv_ctrl, True, 5), Y_LEGS - 0.002, 0.022, 0.004, mats["pants"], mats["pants_edge"], "Outfit_Lower"))
        # Cozy oatmeal ribbed turtleneck collar
        tneck = make_25d_cutout(f"{p}TurtleNeck", rounded_rect_2d(0.165, 0.056, 0.022, 0.0, bt - 0.005), Y_OUTFIT - 0.008, 0.020, 0.005, mats["shirt"], mats["shirt_edge"], "Outfit_Upper")
        parts["torso"].append(tneck)
        # Open-zipped Sage Felt Explorer Vest (Left & Right panels with quilted horizontal seams & flap pockets!)
        for side, sx in (("L", -1.0), ("R", 1.0)):
            v_ctrl = [
                (sx * 0.020, bb + 0.062), (sx * 0.172, bb + 0.068), (sx * 0.176, bt - 0.055),
                (sx * 0.125, bt - 0.008), (sx * 0.048, bt - 0.018), (sx * 0.022, bt - 0.095),
            ]
            if sx < 0:
                v_ctrl = list(reversed(v_ctrl))
            vest = make_25d_cutout(f"{p}Vest_{side}", catmull_rom_2d(v_ctrl, True, 4), Y_OUTFIT, 0.018, 0.0045, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
            parts["torso"].append(vest)
            # Quilted horizontal running stitch across upper vest + lower patch pocket + brass snap!
            qst = make_25d_stitches(f"{p}VestQuilt_{side}", [(sx * 0.036, bt - 0.115), (sx * 0.156, bt - 0.115)], Y_OUTFIT - 0.009, mats["thread"], "Outfit_Upper", dash=0.015, gap=0.011, rad=0.0020)
            px_c = sx * 0.102
            pk = make_25d_cutout(f"{p}VestPkt_{side}", rounded_rect_2d(0.084, 0.072, 0.014, px_c, bb + 0.122), Y_DETAIL, 0.007, 0.002, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
            fl = make_25d_cutout(f"{p}VestFlap_{side}", rounded_rect_2d(0.090, 0.026, 0.008, px_c, bb + 0.154), Y_DETAIL - 0.004, 0.005, 0.0016, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper")
            btn = make_25d_button(f"{p}VestSnap_{side}", px_c, Y_DETAIL - 0.008, bb + 0.151, 0.009, mats["brass"], mats["thread"], "Outfit_Upper")
            parts["torso"].extend([pk, fl, *btn])
            if qst:
                parts["torso"].append(qst)
        # Cute stitched terracotta compass/mountain explorer patch on left chest!
        patch = make_25d_cutout(f"{p}ChestPatch", rounded_rect_2d(0.056, 0.044, 0.012, -0.098, bt - 0.078), Y_DETAIL - 0.001, 0.005, 0.0015, mats["accent"], mats["hat_edge"], "Outfit_Upper")
        parts["torso"].append(patch)

    elif ost == "teal_pleated_jumper":
        # LINA: Terracotta Cardigan + Sage Scalloped Collar + Deep Slate-Teal Pleated Jumper Skirt with Brass Waist Buttons!
        # Terracotta knit cardigan front bodice
        card_ctrl = [(-0.145, bb + 0.14), (0.145, bb + 0.14), (0.142, bt - 0.012), (0.0, bt + 0.004), (-0.142, bt - 0.012)]
        parts["torso"].append(make_25d_cutout(f"{p}Cardigan", catmull_rom_2d(card_ctrl, True, 5), Y_OUTFIT + 0.004, 0.016, 0.004, mats["shirt"], mats["shirt_edge"], "Outfit_Upper"))
        # Sweet sage-mint scalloped collar framing neck!
        for side, sx in (("L", -1.0), ("R", 1.0)):
            sc_ctrl = [(0.0, bt - 0.004), (sx * 0.088, bt + 0.004), (sx * 0.114, bt - 0.036), (sx * 0.068, bt - 0.072), (sx * 0.010, bt - 0.052)]
            if sx < 0:
                sc_ctrl = list(reversed(sc_ctrl))
            parts["torso"].append(make_25d_cutout(f"{p}SageCollar_{side}", catmull_rom_2d(sc_ctrl, True, 5), Y_OUTFIT - 0.008, 0.007, 0.0022, mats["accent"], mats["edge"], "Outfit_Upper"))
        # Deep Slate-Teal Pleated A-Line Jumper Skirt + Shoulder Suspenders + 2 Brass Waist Buttons + Gold Hem Stitch!
        skirt_ctrl = [
            (-0.122, bb + 0.195), (0.0, bb + 0.200), (0.122, bb + 0.195),
            (0.188, bb + 0.088), (0.228, bb + 0.008),
            (0.115, bb - 0.015), (0.0, bb - 0.020), (-0.115, bb - 0.015),
            (-0.228, bb + 0.008), (-0.188, bb + 0.088),
        ]
        parts["torso"].append(make_25d_cutout(f"{p}TealSkirt", catmull_rom_2d(skirt_ctrl, True, 6), Y_OUTFIT - 0.003, 0.018, 0.0048, mats["outfit"], mats["outfit_edge"], "Outfit_Upper", curve_bow_y=0.007))
        # High fitted waistband + 2 straps + 2 gleaming brass buttons + pleated vertical seam stitches!
        wband = make_25d_cutout(f"{p}WaistBand", rounded_rect_2d(0.258, 0.044, 0.014, 0.0, bb + 0.188), Y_DETAIL, 0.010, 0.0028, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper")
        parts["torso"].append(wband)
        for side, sx in (("L", -1.0), ("R", 1.0)):
            stp = make_25d_cutout(f"{p}JumpStrap_{side}", rounded_rect_2d(0.036, 0.165, 0.010, sx * 0.072, bt - 0.085), Y_OUTFIT - 0.005, 0.007, 0.002, mats["outfit"], mats["outfit_edge"], "Outfit_Upper")
            btn = make_25d_button(f"{p}WaistBtn_{side}", sx * 0.072, Y_DETAIL - 0.007, bb + 0.188, 0.013, mats["brass"], mats["thread"], "Outfit_Upper")
            pleat = make_25d_stitches(f"{p}PleatSt_{side}", [(sx * 0.068, bb + 0.158), (sx * 0.110, bb + 0.018)], Y_OUTFIT - 0.012, mats["outfit_edge"], "Outfit_Upper", dash=0.022, gap=0.006, rad=0.0022)
            parts["torso"].extend([stp, *btn])
            if pleat:
                parts["torso"].append(pleat)
        # Warm golden embroidered hem stitching along bottom of teal skirt!
        hem_pts = catmull_rom_2d([(-0.195, bb + 0.026), (-0.095, bb + 0.010), (0.0, bb + 0.004), (0.095, bb + 0.010), (0.195, bb + 0.026)], False, 5)
        hem_st = make_25d_stitches(f"{p}SkirtHemSt", hem_pts, Y_OUTFIT - 0.012, mats["hat"], "Outfit_Upper", dash=0.016, gap=0.011, rad=0.0024)
        if hem_st:
            parts["torso"].append(hem_st)

    elif ost == "slate_stripe_hoodie":
        # SAMI: Cozy Slate-Blue Pullover Hoodie + Warm Ochre Chest Band + Cream Hood Collar + Kangaroo Pocket + Drawstrings!
        pelv_ctrl = [(-0.148, bb + 0.095), (0.148, bb + 0.095), (0.152, bb + 0.014), (0.032, bb + 0.012), (0.0, bb + 0.042), (-0.032, bb + 0.012), (-0.152, bb + 0.014)]
        parts["pelvis"].append(make_25d_cutout(f"{p}JogPelvis", catmull_rom_2d(pelv_ctrl, True, 5), Y_LEGS - 0.002, 0.021, 0.004, mats["pants"], mats["pants_edge"], "Outfit_Lower"))
        # Main rounded cozy hoodie body + ribbed hem
        hoodie_ctrl = [(-0.158, bb + 0.065), (0.158, bb + 0.065), (0.168, bb + 0.165), (0.155, bt - 0.035), (0.0, bt + 0.008), (-0.155, bt - 0.035), (-0.168, bb + 0.165)]
        parts["torso"].append(make_25d_cutout(f"{p}HoodieBody", catmull_rom_2d(hoodie_ctrl, True, 5), Y_OUTFIT, 0.020, 0.005, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
        hhem = make_25d_cutout(f"{p}HoodieHem", rounded_rect_2d(0.324, 0.036, 0.014, 0.0, bb + 0.068), Y_OUTFIT - 0.004, 0.022, 0.004, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper")
        # Bold warm ochre-gold horizontal varsity chest band!
        cband = make_25d_cutout(f"{p}ChestStripe", rounded_rect_2d(0.312, 0.062, 0.010, 0.0, bt - 0.115), Y_OUTFIT - 0.010, 0.006, 0.002, mats["accent"], mats["hat_edge"], "Outfit_Upper")
        # Plush cream folded hood collar hugging neck + two cute stitched drawstrings with wooden/brass bead tips!
        hcol = make_25d_cutout(f"{p}HoodCollar", rounded_rect_2d(0.220, 0.066, 0.030, 0.0, bt - 0.012), Y_OUTFIT - 0.010, 0.022, 0.006, mats["sole"], mats["edge"], "Outfit_Upper")
        for side, sx in (("L", -1.0), ("R", 1.0)):
            drw = make_25d_cutout(f"{p}DrawStr_{side}", rounded_rect_2d(0.013, 0.088, 0.006, sx * 0.038, bt - 0.072), Y_DETAIL - 0.002, 0.006, 0.0018, mats["sole"], mats["edge"], "Outfit_Upper")
            bead = make_25d_cutout(f"{p}DrawBead_{side}", ellipse_2d(0.012, 0.012, sx * 0.038, bt - 0.118, 14), Y_DETAIL - 0.004, 0.010, 0.0025, mats["brass"], mats["brass"], "Outfit_Upper")
            parts["torso"].extend([drw, bead])
        # Cozy front Kangaroo Pocket with cream top-stitches!
        kang_ctrl = [(-0.115, bb + 0.085), (0.115, bb + 0.085), (0.115, bb + 0.132), (0.075, bb + 0.172), (-0.075, bb + 0.172), (-0.115, bb + 0.132)]
        kpkt = make_25d_cutout(f"{p}KangarooPkt", catmull_rom_2d(kang_ctrl, True, 4), Y_DETAIL, 0.008, 0.0025, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper")
        kst = make_25d_stitches(f"{p}KangarooSt", [(-0.100, bb + 0.125), (-0.068, bb + 0.160), (0.068, bb + 0.160), (0.100, bb + 0.125)], Y_DETAIL - 0.005, mats["thread"], "Outfit_Upper", dash=0.013, gap=0.010, rad=0.0020)
        parts["torso"].extend([hhem, cband, hcol, kpkt])
        if kst:
            parts["torso"].append(kst)

    # --- 3. SEAMLESS SPIKE-FREE ARTICULATED ARMS, ROLLED CUFFS & CLEAN ANATOMICAL HANDS ---
    sh_x, sh_z = recipe["shoulder_x"], recipe["shoulder_z"]
    al1, al2 = recipe["arm_len1"], recipe["arm_len2"]
    ar0, ar1, ar2 = recipe["arm_r"]
    puff = 0.012 if ost == "teal_pleated_jumper" else 0.0

    for side, sx in (("L", -1.0), ("R", 1.0)):
        sh = (sx * sh_x, sh_z)
        el = (sx * (sh_x + al1 * 0.62), sh_z - al1 * 0.78)
        wr = (sx * (sh_x + al1 * 0.62 + al2 * 0.45), sh_z - al1 * 0.78 - al2 * 0.89)

        slv, slv_t = make_articulated_limb_mesh(
            f"{p}Sleeve_{side}", sh, el, wr, ar0, ar1, ar2, Y_ARM, 0.015, mats["shirt"], mats["shirt_edge"], "Outfit_Upper", puff_upper=puff
        )
        parts["deform_limbs"].append((slv, slv_t, f"UpperArm_{side}", f"Forearm_{side}"))

        dir_xz = Vector((wr[0] - el[0], wr[1] - el[1])).normalized()
        cuff_ang = math.degrees(math.atan2(dir_xz.y, dir_xz.x)) + 90.0
        cx_w, cz_w = wr[0] - dir_xz.x * 0.005, wr[1] - dir_xz.y * 0.005
        cuff_pts = rotate_pts_2d(rounded_rect_2d(ar2 * 2.25, 0.028, 0.010, cx_w, cz_w), (cx_w, cz_w), cuff_ang)
        cuff_mat = mats["accent"] if ost == "slate_stripe_hoodie" else mats["shirt_edge"]
        cuff = make_25d_cutout(f"{p}Cuff_{side}", cuff_pts, Y_ARM - 0.004, 0.018, 0.0035, cuff_mat, cuff_mat, "Outfit_Upper")
        parts[f"arm_f_{side}"].append(cuff)

        ms = -sx  # Guaranteed inward-pointing thumb with zero palm self-intersection!
        hand_ctrl = [
            (-0.022 * ms,  0.018), ( 0.022 * ms,  0.018),
            ( 0.028 * ms, -0.010), ( 0.036 * ms, -0.044),
            ( 0.018 * ms, -0.074), (-0.008 * ms, -0.076),
            (-0.028 * ms, -0.056), (-0.030 * ms, -0.034),
            (-0.049 * ms, -0.026), (-0.045 * ms, -0.010), (-0.026 * ms, -0.002),
        ]
        if ms < 0:
            hand_ctrl = list(reversed(hand_ctrl))
        h_pts = rotate_pts_2d([(wr[0] + lx, wr[1] + lz) for (lx, lz) in catmull_rom_2d(hand_ctrl, True, 5)], wr, cuff_ang)
        hand = make_25d_cutout(f"{p}Hand_{side}", h_pts, Y_ARM + 0.001, 0.015, 0.004, mats["skin"], mats["edge"], "Body_Base")
        parts[f"hand_{side}"].append(hand)

    # --- 4. HEAD, EARS & 3 100% ORIGINAL SIGNATURE HAIRSTYLES / HEADGEAR! ---
    head_base = make_25d_cutout(
        f"{p}HeadBase", squircle_2d(hrx, hrz, 0.0, hc, power=2.20, cheek_bulge=0.062), Y_CORE, 0.024, 0.006, mats["skin"], mats["edge"], "Body_Base", curve_bow_y=0.006
    )
    parts["head"].append(head_base)

    for side, sx in (("L", -1.0), ("R", 1.0)):
        ex = sx * (hrx - 0.002)
        ez = hc - 0.014
        ear = make_25d_cutout(f"{p}Ear_{side}", ellipse_2d(0.042, 0.050, ex, ez, 24), Y_CORE + 0.007, 0.012, 0.004, mats["skin"], mats["edge"], "Body_Base")
        ear_in = make_25d_cutout(f"{p}EarIn_{side}", ellipse_2d(0.021, 0.027, ex - sx * 0.003, ez - 0.002, 18), Y_CORE - 0.001, 0.004, 0.0012, mats["skin_inner"], mats["skin_inner"], "Body_Base")
        parts["head"].extend([ear, ear_in])

    hst = recipe["hair_style"]
    if hst == "curly_beanie_explorer":
        # ZAID: Soft Espresso Curly Hair Puffs peeking out + Cozy Mustard Ribbed Pom-Pom Wool Beanie!
        back_ctrl = [
            (-0.236, hc - 0.060), (-0.268, hc + 0.040), (-0.254, hc + 0.165),
            (-0.155, hc + 0.255), (0.0, hc + 0.275), (0.155, hc + 0.255),
            ( 0.254, hc + 0.165), ( 0.268, hc + 0.040), ( 0.236, hc - 0.060),
            ( 0.150, hc - 0.150), (0.0, hc - 0.162), (-0.150, hc - 0.150),
        ]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_ctrl, True, 6), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        # Fluffy curly espresso bangs peeking warmly right under the beanie cuff!
        curly_ctrl = [
            (-0.252, hc + 0.032), (-0.246, hc + 0.140), (-0.165, hc + 0.215), (0.0, hc + 0.228), (0.165, hc + 0.215), (0.246, hc + 0.140), (0.252, hc + 0.032),
            ( 0.212, hc + 0.088), ( 0.168, hc + 0.125), ( 0.118, hc + 0.092), ( 0.062, hc + 0.132),
            ( 0.000, hc + 0.090), (-0.062, hc + 0.132), (-0.118, hc + 0.092), (-0.168, hc + 0.125), (-0.212, hc + 0.088),
        ]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(curly_ctrl, True, 5), Y_HAIR_FRONT, 0.030, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots"))

        # Snug Knitted Mustard Wool Beanie Dome + Thick Folded Ribbed Cuff + Fluffy Cream Pom-Pom!
        hpiv = (0.0, hc + 0.180)
        htilt = -4.0
        dome_ctrl = [
            (-0.238, hc + 0.150), (-0.232, hc + 0.265), (-0.155, hc + 0.352),
            ( 0.000, hc + 0.382), ( 0.155, hc + 0.352), ( 0.232, hc + 0.265), (0.238, hc + 0.150),
            ( 0.000, hc + 0.138),
        ]
        beanie_dome = make_25d_cutout(f"{p}BeanieDome", rotate_pts_2d(catmull_rom_2d(dome_ctrl, True, 7), hpiv, htilt), Y_HAIR_FRONT, 0.038, 0.007, mats["hat"], mats["hat_edge"], "Hat_Slots")
        # Thick folded ribbed cuff wrapping tightly around brow
        cuff_top = [(-0.252, hc + 0.190), (-0.125, hc + 0.212), (0.0, hc + 0.218), (0.125, hc + 0.212), (0.252, hc + 0.190)]
        cuff_bot = [( 0.248, hc + 0.122), ( 0.122, hc + 0.144), (0.0, hc + 0.150), (-0.122, hc + 0.144), (-0.248, hc + 0.122)]
        beanie_cuff = make_25d_cutout(f"{p}BeanieCuff", rotate_pts_2d(catmull_rom_2d(cuff_top + cuff_bot, True, 5), hpiv, htilt), Y_HAT, 0.024, 0.0055, mats["hat_band"], mats["hat_edge"], "Hat_Slots")
        # Vertical knitted rib stitches across the beanie cuff!
        for ri in range(-4, 5):
            rx = ri * 0.048
            rib_pts = rotate_pts_2d([(rx, hc + 0.146 + 0.018 * (1 - abs(ri) / 5.0)), (rx, hc + 0.194 + 0.018 * (1 - abs(ri) / 5.0))], hpiv, htilt)
            rst = make_25d_stitches(f"{p}BeanieRib_{ri}", rib_pts, Y_HAT - 0.013, mats["hat_edge"], "Hat_Slots", dash=0.016, gap=0.006, rad=0.0022)
            if rst:
                parts["head"].append(rst)
        # Cute stitched red-and-cream explorer tab on right side of beanie cuff + plush 3D cream pom-pom on peak!
        tab_pos = rotate_pts_2d([(0.155, hc + 0.168)], hpiv, htilt)[0]
        parts["head"].append(make_25d_cutout(f"{p}BeanieTag", rotate_pts_2d(rounded_rect_2d(0.054, 0.032, 0.008, tab_pos[0], tab_pos[1]), tab_pos, htilt), Y_HAT - 0.014, 0.007, 0.002, mats["accent"], mats["edge"], "Hat_Slots"))
        pom_pos = rotate_pts_2d([(0.0, hc + 0.408)], hpiv, htilt)[0]
        parts["head"].append(make_3d_pompom(f"{p}BeaniePom", (pom_pos[0], Y_HAIR_FRONT, pom_pos[1]), 0.068, mats["shirt"], "Hat_Slots"))
        parts["head"].extend([beanie_dome, beanie_cuff])

    elif hst == "twin_space_buns":
        # LINA: Iconic Plum-Indigo Twin Sculpted Space-Buns + Golden Scrunchie Bands + Sweeping Side Bangs + Teal Star Clip!
        back_ctrl = [
            (-0.228, hc - 0.075), (-0.256, hc + 0.045), (-0.236, hc + 0.165),
            (-0.140, hc + 0.242), (0.0, hc + 0.262), (0.140, hc + 0.242),
            ( 0.236, hc + 0.165), ( 0.256, hc + 0.045), ( 0.228, hc - 0.075),
            ( 0.145, hc - 0.155), (0.0, hc - 0.168), (-0.145, hc - 0.155),
        ]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_ctrl, True, 6), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        # Plump twin sculpted felt space-buns perched symmetrically high on left & right crown!
        for side, sx in (("L", -1.0), ("R", 1.0)):
            bx, bz = sx * 0.205, hc + 0.238
            bun = make_25d_cutout(f"{p}HairBun_{side}", ellipse_2d(0.095, 0.092, bx, bz, 28), Y_HAIR_FRONT + 0.006, 0.036, 0.009, mats["hair"], mats["hair_edge"], "Hair_Slots")
            # Golden-marigold scrunchie tie hugging the base of each space-bun cleanly!
            ang_b = sx * 48.0
            tie_cx, tie_cz = sx * 0.164, hc + 0.196
            tie_pts = rotate_pts_2d(rounded_rect_2d(0.106, 0.030, 0.013, tie_cx, tie_cz), (tie_cx, tie_cz), ang_b)
            tie = make_25d_cutout(f"{p}BunTie_{side}", tie_pts, Y_HAT + 0.004, 0.022, 0.005, mats["hat"], mats["hat_edge"], "Hat_Slots")
            parts["head"].extend([bun, tie])

        # Sweeping asymmetric storybook bangs hugging forehead & framing cheeks cleanly!
        fringe_ctrl = [
            (-0.244, hc - 0.035), (-0.250, hc + 0.080), (-0.212, hc + 0.190),
            (-0.105, hc + 0.248), ( 0.020, hc + 0.255), ( 0.155, hc + 0.232),
            ( 0.234, hc + 0.165), ( 0.250, hc + 0.065), ( 0.242, hc - 0.035),
            ( 0.206, hc + 0.055), ( 0.175, hc + 0.125),
            ( 0.112, hc + 0.102), ( 0.048, hc + 0.145), (-0.015, hc + 0.105),
            (-0.088, hc + 0.142), (-0.155, hc + 0.105), (-0.204, hc + 0.058),
        ]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fringe_ctrl, True, 6), Y_HAIR_FRONT, 0.032, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        # Cute stitched teal felt star hairclip tucked on her left bangs!
        sx_c, sz_c = -0.142, hc + 0.152
        st_pts = [(sx_c + (0.038 if k % 2 == 0 else 0.017) * math.cos(math.pi * 0.5 + k * math.pi / 5.0), sz_c + (0.038 if k % 2 == 0 else 0.017) * math.sin(math.pi * 0.5 + k * math.pi / 5.0)) for k in range(10)]
        parts["head"].append(make_25d_cutout(f"{p}StarClip", rotate_pts_2d(st_pts, (sx_c, sz_c), 18.0), Y_HAT - 0.002, 0.010, 0.0025, mats["hat_band"], mats["edge"], "Hat_Slots"))
        parts["head"].extend(make_25d_button(f"{p}ClipDot", sx_c, Y_HAT - 0.008, sz_c, 0.008, mats["brass"], mats["thread"], "Hat_Slots"))

    elif hst == "tall_curly_wave_pencil":
        # SAMI: 100% Original Tall Sculpted Cinnamon-Copper Curly Cloud-Wave Hair + Slate-Teal Headband + Tucked Mini Yellow Pencil!
        # Dynamic scalloped curly cloud silhouette (soars tall like a charismatic playful artist-gadgeteer!)
        cloud_ctrl = [
            (-0.222, hc - 0.055), (-0.242, hc + 0.065), (-0.260, hc + 0.185),
            (-0.225, hc + 0.255), (-0.268, hc + 0.340), (-0.225, hc + 0.435),
            (-0.248, hc + 0.515), (-0.165, hc + 0.590), (-0.078, hc + 0.575),
            ( 0.005, hc + 0.640), ( 0.095, hc + 0.578), ( 0.185, hc + 0.600),
            ( 0.250, hc + 0.515), ( 0.222, hc + 0.430), ( 0.265, hc + 0.338),
            ( 0.222, hc + 0.250), ( 0.258, hc + 0.180), ( 0.240, hc + 0.065),
            ( 0.222, hc - 0.055), ( 0.145, hc - 0.150), ( 0.0, hc - 0.162), (-0.145, hc - 0.150),
        ]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(cloud_ctrl, True, 6), Y_HAIR_BACK, 0.022, 0.0055, mats["hair"], mats["hair_edge"], "Hair_Slots"))

        # Front curly wave crown + playful bouncy curly bangs!
        front_cloud = [
            (-0.232, hc + 0.010), (-0.255, hc + 0.165), (-0.222, hc + 0.248),
            (-0.262, hc + 0.335), (-0.220, hc + 0.430), (-0.242, hc + 0.510),
            (-0.160, hc + 0.582), (-0.075, hc + 0.568), ( 0.005, hc + 0.630),
            ( 0.092, hc + 0.570), ( 0.180, hc + 0.592), ( 0.244, hc + 0.508),
            ( 0.218, hc + 0.425), ( 0.260, hc + 0.332), ( 0.220, hc + 0.245),
            ( 0.252, hc + 0.160), ( 0.232, hc + 0.010),
            ( 0.195, hc + 0.088), ( 0.145, hc + 0.128), ( 0.092, hc + 0.092),
            ( 0.032, hc + 0.148), (-0.038, hc + 0.095), (-0.105, hc + 0.142),
            (-0.165, hc + 0.105), (-0.205, hc + 0.085),
        ]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(front_cloud, True, 5), Y_HAIR_FRONT, 0.032, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))

        # Raised overlapping sculptural felt curl puffs on the tall crown for unmistakable 2.5D handcraft depth!
        for ci, (cx_p, cz_p, rx_p, rz_p) in enumerate((
            (-0.085, hc + 0.370, 0.092, 0.076),
            ( 0.088, hc + 0.445, 0.098, 0.080),
            (-0.025, hc + 0.510, 0.088, 0.072),
            ( 0.075, hc + 0.285, 0.082, 0.064),
        )):
            puff_c = make_25d_cutout(f"{p}CurlPuff_{ci}", ellipse_2d(rx_p, rz_p, cx_p, cz_p, 22), Y_HAIR_FRONT - 0.015, 0.012, 0.004, mats["hair"], mats["hair_edge"], "Hair_Slots")
            parts["head"].append(puff_c)

        # Sporty Slate-Teal Felt Headband with Golden Stripe + Miniature Yellow Pencil tucked jauntily on the right!
        hb_pts = catmull_rom_2d([(-0.248, hc + 0.175), (-0.120, hc + 0.198), (0.0, hc + 0.204), (0.120, hc + 0.198), (0.248, hc + 0.175)], False, 6)
        parts["head"].append(make_25d_cutout(f"{p}Headband", thicken_open_curve_2d(hb_pts, 0.024), Y_HAT, 0.016, 0.004, mats["hat"], mats["hat_edge"], "Hat_Slots"))
        parts["head"].append(make_25d_cutout(f"{p}HeadbandStripe", thicken_open_curve_2d(hb_pts, 0.0065), Y_HAT - 0.009, 0.005, 0.0014, mats["hat_band"], mats["hat_band"], "Hat_Slots"))
        # Charming miniature yellow pencil tucked behind the right side of the headband!
        parts["head"].extend(make_mini_pencil(f"{p}MiniPencil", (0.218, Y_HAT + 0.004, hc + 0.238), -32.0, mats, "Hat_Slots"))

    # --- 5. ROSY CHEEKS & DISTINCT ORIGINAL NOSES ---
    ck_x = hrx * 0.70
    ck_z = hc - 0.062
    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts["head"].append(make_25d_cutout(f"{p}Cheek_{side}", ellipse_2d(0.042, 0.028, sx * ck_x, ck_z, 22), Y_FACE_BASE - 0.002, 0.004, 0.0014, mats["cheek"], mats["cheek"], "Face_Rig"))

    nst = recipe["nose_style"]
    if nst == "warm_oval":
        parts["head"].append(make_25d_cutout(f"{p}Nose", ellipse_2d(0.030, 0.024, 0.0, hc - 0.035, 22), Y_FACE_BASE - 0.012, 0.016, 0.005, mats["nose"], mats["edge"], "Face_Rig"))
    elif nst == "playful_triangle":
        n_ctrl = [(0.0, hc - 0.015), (0.022, hc - 0.046), (0.0, hc - 0.052), (-0.022, hc - 0.046)]
        parts["head"].append(make_25d_cutout(f"{p}Nose", catmull_rom_2d(n_ctrl, True, 4), Y_FACE_BASE - 0.010, 0.013, 0.004, mats["nose"], mats["edge"], "Face_Rig"))
    else:
        parts["head"].append(make_25d_cutout(f"{p}Nose", ellipse_2d(0.017, 0.014, 0.0, hc - 0.036, 18), Y_FACE_BASE - 0.010, 0.010, 0.0032, mats["nose"], mats["edge"], "Face_Rig"))

    # --- 6. 8 INSTANT 1-FRAME STEPPED EXPRESSIONS (Neutral, Happy, Shocked, Angry, Thinking + 3 Lip-Sync!) ---
    ey_z = hc + 0.006
    ex_off = hrx * 0.34
    mz = hc - 0.095

    for ename in ("Neutral", "Happy", "Shocked", "Angry", "Thinking", "Talk_Open", "Talk_Mid", "Talk_Closed"):
        e_objs = []
        for side, sx in (("L", -1.0), ("R", 1.0)):
            ex = sx * ex_off
            if ename == "Happy":
                arc = catmull_rom_2d([(ex - 0.034, ey_z - 0.008), (ex, ey_z + 0.028), (ex + 0.034, ey_z - 0.008)], False, 6)
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_EyeArc_{side}", thicken_open_curve_2d(arc, 0.0085), Y_FACE_BASE - 0.007, 0.006, 0.002, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                b_arc = catmull_rom_2d([(ex - 0.030, ey_z + 0.062), (ex, ey_z + 0.076), (ex + 0.030, ey_z + 0.062)], False, 5)
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(b_arc, 0.0055), Y_FACE_BASE - 0.012, 0.006, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

            elif ename == "Shocked":
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_EyeW_{side}", ellipse_2d(0.044, 0.056, ex, ey_z + 0.004, 24), Y_FACE_BASE - 0.006, 0.005, 0.0015, mats["eye_white"], mats["edge"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Pup_{side}", ellipse_2d(0.016, 0.022, ex, ey_z + 0.004, 18), Y_FACE_BASE - 0.010, 0.004, 0.0012, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat_{side}", ellipse_2d(0.006, 0.006, ex - 0.005, ey_z + 0.012, 12), Y_FACE_BASE - 0.013, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                b_arc = catmull_rom_2d([(ex - 0.032, ey_z + 0.070), (ex, ey_z + 0.084), (ex + 0.032, ey_z + 0.070)], False, 5)
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(b_arc, 0.0060), Y_FACE_BASE - 0.013, 0.007, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

            elif ename == "Angry":
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Eye_{side}", ellipse_2d(0.024, 0.036, ex, ey_z - 0.004, 22), Y_FACE_BASE - 0.007, 0.006, 0.0018, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat_{side}", ellipse_2d(0.007, 0.008, ex - 0.006, ey_z + 0.008, 12), Y_FACE_BASE - 0.011, 0.003, 0.0006, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                b_raw = [(ex - 0.036, ey_z + 0.044 + (0.016 if sx < 0 else -0.014)), (ex, ey_z + 0.042), (ex + 0.036, ey_z + 0.044 + (-0.014 if sx < 0 else 0.016))]
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(catmull_rom_2d(b_raw, False, 4), 0.0085), Y_FACE_BASE - 0.014, 0.008, 0.0022, mats["brow"], mats["brow"], "Face_Rig"))

            elif ename == "Thinking":
                gx, gz = ex + 0.012, ey_z + 0.008
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_EyeW_{side}", ellipse_2d(0.034, 0.044, ex, ey_z, 22), Y_FACE_BASE - 0.006, 0.004, 0.0012, mats["eye_white"], mats["edge"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Pup_{side}", ellipse_2d(0.020, 0.028, gx, gz, 20), Y_FACE_BASE - 0.010, 0.004, 0.0012, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat_{side}", ellipse_2d(0.007, 0.007, gx - 0.005, gz + 0.009, 12), Y_FACE_BASE - 0.013, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                b_raw = [(ex - 0.032, ey_z + 0.060), (ex, ey_z + 0.075), (ex + 0.032, ey_z + 0.062)] if sx < 0 else [(ex - 0.032, ey_z + 0.048), (ex, ey_z + 0.050), (ex + 0.032, ey_z + 0.045)]
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(catmull_rom_2d(b_raw, False, 4), 0.0060), Y_FACE_BASE - 0.013, 0.007, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

            else:
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Eye_{side}", ellipse_2d(0.025, 0.043, ex, ey_z, 24), Y_FACE_BASE - 0.007, 0.006, 0.0020, mats["eye_dark"], mats["eye_dark"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Warm_{side}", ellipse_2d(0.014, 0.015, ex, ey_z - 0.013, 16), Y_FACE_BASE - 0.010, 0.003, 0.0008, mats["eye_warm"], mats["eye_warm"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat1_{side}", ellipse_2d(0.0085, 0.0105, ex - 0.007, ey_z + 0.015, 14), Y_FACE_BASE - 0.012, 0.0028, 0.0006, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Cat2_{side}", ellipse_2d(0.0040, 0.0040, ex + 0.007, ey_z - 0.015, 10), Y_FACE_BASE - 0.012, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig"))
                b_raw = [(ex - 0.026, ey_z + 0.058), (ex, ey_z + 0.067), (ex + 0.026, ey_z + 0.058)]
                e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Brow_{side}", thicken_open_curve_2d(catmull_rom_2d(b_raw, False, 4), 0.0052), Y_FACE_BASE - 0.012, 0.006, 0.0018, mats["brow"], mats["brow"], "Face_Rig"))

        if ename == "Neutral":
            m_arc = catmull_rom_2d([(-0.038, mz + 0.010), (0.0, mz - 0.012), (0.038, mz + 0.010)], False, 6)
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", thicken_open_curve_2d(m_arc, 0.0062), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))
        elif ename == "Happy":
            m_ctrl = [(-0.064, mz + 0.016), (0.0, mz + 0.010), (0.064, mz + 0.016), (0.052, mz - 0.032), (0.0, mz - 0.048), (-0.052, mz - 0.032)]
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", catmull_rom_2d(m_ctrl, True, 4), Y_FACE_BASE - 0.008, 0.007, 0.0020, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Tongue", ellipse_2d(0.030, 0.016, 0.0, mz - 0.030, 16), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))
        elif ename == "Shocked":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.038, 0.048, 0.0, mz - 0.008, 24), Y_FACE_BASE - 0.008, 0.008, 0.0020, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Tongue", ellipse_2d(0.020, 0.013, 0.0, mz - 0.036, 14), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))
        elif ename == "Angry":
            m_ctrl = [(-0.052, mz - 0.022), (-0.025, mz + 0.010), (0.0, mz + 0.016), (0.025, mz + 0.010), (0.052, mz - 0.022), (0.0, mz - 0.014)]
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", catmull_rom_2d(m_ctrl, True, 4), Y_FACE_BASE - 0.008, 0.007, 0.0018, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Teeth", rounded_rect_2d(0.056, 0.013, 0.004, 0.0, mz + 0.002), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["eye_white"], mats["eye_white"], "Face_Rig"))
        elif ename == "Thinking":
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

    # --- 7. BUILD 17-BONE FULL 3D ARMATURE WITH SPIKE-FREE DEFORMING LIMBS ---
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
        b.head, b.tail = Vector(head), Vector(tail)
        if parent:
            b.parent, b.use_connect = parent, connect
        return b

    b_root = add_b("Root", (0, 0, 0), (0, 0, 0.14))
    b_pelvis = add_b("Pelvis", (0, 0, 0.21), (0, 0, 0.30), b_root)
    b_torso = add_b("Torso", (0, 0, 0.30), (0, 0, bt), b_pelvis, connect=True)
    b_neck = add_b("Neck", (0, 0, bt), (0, 0, bt + 0.045), b_torso, connect=True)
    add_b("Head", (0, 0, bt + 0.045), (0, 0, hc + hrz + 0.12), b_neck, connect=True)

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
        vg_u, vg_l = obj.vertex_groups.new(name=up_b), obj.vertex_groups.new(name=low_b)
        for vi, t in enumerate(t_params):
            w_l = smoothstep(0.25, 0.75, t)
            if 1.0 - w_l > 1e-4:
                vg_u.add([vi], 1.0 - w_l, "REPLACE")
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
# 4. In-Plane Pose Helper, Studio Look-Dev Rig & Review Sheet Renderer
# =============================================================================

def pose_in_plane(pb_bone, deg_y_plane: float = 0.0, deg_x_nod: float = 0.0, deg_z_yaw: float = 0.0):
    inv_b = pb_bone.bone.matrix_local.to_3x3().inverted()
    q = Euler((0.0, 0.0, 0.0), "XYZ").to_quaternion()
    if abs(deg_y_plane) > 1e-4:
        q = q @ Matrix.Rotation(math.radians(deg_y_plane), 3, (inv_b @ Vector((0, 1, 0))).normalized()).to_quaternion()
    if abs(deg_x_nod) > 1e-4:
        q = q @ Matrix.Rotation(math.radians(deg_x_nod), 3, (inv_b @ Vector((1, 0, 0))).normalized()).to_quaternion()
    if abs(deg_z_yaw) > 1e-4:
        q = q @ Matrix.Rotation(math.radians(deg_z_yaw), 3, (inv_b @ Vector((0, 0, 1))).normalized()).to_quaternion()
    pb_bone.rotation_mode = "XYZ"
    pb_bone.rotation_euler = q.to_euler("XYZ")


def apply_reaction_pose(arm_obj, parts: dict, rspec: dict):
    pb = arm_obj.pose.bones
    for ename, objs in parts["expressions"].items():
        hide = (ename != rspec["expr"])
        for o in objs:
            o.hide_render = hide
            o.hide_viewport = hide
    if rspec.get("hop_z", 0.0) != 0.0:
        inv_p = pb["Pelvis"].bone.matrix_local.to_3x3().inverted()
        pb["Pelvis"].location = inv_p @ Vector((0.0, 0.0, float(rspec["hop_z"])))
    pose_in_plane(pb["Torso"], rspec.get("torso_y", 0.0))
    pb["Torso"].scale = Vector((rspec.get("sq_x", 1.0), rspec.get("sq_h", 1.0), 1.0))
    pose_in_plane(pb["Head"], rspec.get("head_y", 0.0), rspec.get("head_nod", 0.0))
    for bname in ("UpperArm_L", "Forearm_L", "UpperArm_R", "Forearm_R"):
        if bname in rspec:
            pose_in_plane(pb[bname], rspec[bname])


def setup_clean_studio_scene(sc, width=1920, height=1080, samples=30):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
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

    w = bpy.data.worlds.new("OrigStudio_World")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*hex_lin("#C8C0B4"), 1.0)
    bg.inputs["Strength"].default_value = 0.42
    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs["Background"], out.inputs["Surface"])

    bm = bmesh.new()
    prof = [(-4.0, 0.0), (2.2, 0.0)]
    for k in range(1, 13):
        a = (k / 12.0) * math.pi * 0.5
        prof.append((2.2 + 1.5 * math.sin(a), 1.5 * (1.0 - math.cos(a))))
    prof.append((3.7, 6.5))
    rows = [[bm.verts.new((-9.0, y, z)), bm.verts.new((9.0, y, z))] for (y, z) in prof]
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
        ld.shape, ld.size, ld.size_y, ld.energy, ld.color = "RECTANGLE", sx, sy, energy, color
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


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {"workspace": Path.cwd(), "samples": 30}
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
    cast_dir = ws / "assets" / "characters" / "original_cast"
    renders_dir = ws / "renders" / "original_cast"
    cast_dir.mkdir(parents=True, exist_ok=True)
    renders_dir.mkdir(parents=True, exist_ok=True)

    # 1. Save 3 clean standalone rigged .blend files (Zaid, Lina, Sami)
    for cid in ("zaid", "lina", "sami"):
        recipe = ORIGINAL_CAST_RECIPES[cid]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        sc = bpy.context.scene
        for cname in COLLECTIONS_25D:
            sc.collection.children.link(bpy.data.collections.new(cname))
        _, arm_obj, _ = build_original_character(recipe, prefix="")
        out_b = cast_dir / recipe["blend_name"]
        bpy.ops.wm.save_as_mainfile(filepath=str(out_b))
        print(f"[orig_cast] Saved standalone rig: {out_b.name} ({len(arm_obj.data.bones)} bones, 8 expressions)", flush=True)

    # 2. Build Group Showcase Scene -> Render Lineup (Front) + 3/4 Depth + 3x4 Reactions!
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for cname in COLLECTIONS_25D:
        sc.collection.children.link(bpy.data.collections.new(cname))
    setup_clean_studio_scene(sc, width=1920, height=1080, samples=opts["samples"])

    cast_objs = []
    for cid, x_pos in (("zaid", -0.84), ("lina", 0.00), ("sami", 0.84)):
        recipe = ORIGINAL_CAST_RECIPES[cid]
        piv, arm, parts = build_original_character(recipe, prefix="Show_")
        piv.location = Vector((x_pos, 0.0, 0.0))
        apply_reaction_pose(arm, parts, recipe["lineup_pose"])
        cast_objs.append((cid, piv, arm, parts))

    cd = bpy.data.cameras.new("Cam_OrigCast")
    cd.lens, cd.sensor_width = 68.0, 36.0
    co = bpy.data.objects.new("Cam_OrigCast", cd)
    co.location = Vector((0.0, -5.20, 0.72))
    co.rotation_euler = (Vector((0.0, 0.0, 0.66)) - co.location).to_track_quat("-Z", "Y").to_euler()
    link_exclusively(co, "LookDev_Temp")
    sc.camera = co

    lineup_png = renders_dir / "original_lineup_v1.png"
    sc.render.filepath = str(lineup_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[orig_cast] Rendered {lineup_png.name} in {time.time() - ts:.1f}s", flush=True)

    # 3/4 Depth Showcase (-35 deg) with 3 signature reactions
    sig_reacts = {"zaid": "Happy", "lina": "Shocked", "sami": "Thinking"}
    for cid, piv, arm, parts in cast_objs:
        for pb in arm.pose.bones:
            pb.location, pb.rotation_euler, pb.scale = Vector((0, 0, 0)), Euler((0, 0, 0), "XYZ"), Vector((1, 1, 1))
        piv.rotation_euler = Euler((0.0, 0.0, math.radians(-35.0)), "XYZ")
        apply_reaction_pose(arm, parts, REACTION_PRESETS[sig_reacts[cid]])

    depth_png = renders_dir / "original_3q_depth_v1.png"
    sc.render.filepath = str(depth_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[orig_cast] Rendered {depth_png.name} in {time.time() - ts:.1f}s", flush=True)

    # 3x4 Reaction Matrix (12 crisp isolated portraits -> tiled into 2560x1920!)
    sc.render.resolution_x, sc.render.resolution_y = 640, 640
    _try(sc.eevee, "taa_render_samples", max(22, opts["samples"] - 6))
    for idx_c, (cid, piv, arm, parts) in enumerate(cast_objs):
        piv.location.x = (-3.4, 0.0, 3.4)[idx_c]
        piv.rotation_euler = Euler((0.0, 0.0, math.radians(-7.0)), "XYZ")

    reaction_order = ("Happy", "Shocked", "Angry", "Thinking")
    for row_i, (cid, piv, arm, parts) in enumerate(cast_objs):
        cx = piv.location.x
        cz_tgt = 0.70 if cid == "sami" else (0.61 if cid == "zaid" else 0.58)
        dist_y = -2.92 if cid == "sami" else (-2.64 if cid == "zaid" else -2.44)
        co.location = Vector((cx, dist_y, cz_tgt + 0.03))
        co.rotation_euler = (Vector((cx, 0.0, cz_tgt)) - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 68.0
        for col_i, rname in enumerate(reaction_order):
            for pb in arm.pose.bones:
                pb.location, pb.rotation_euler, pb.scale = Vector((0, 0, 0)), Euler((0, 0, 0), "XYZ"), Vector((1, 1, 1))
            apply_reaction_pose(arm, parts, REACTION_PRESETS[rname])
            sc.render.filepath = str(renders_dir / f"cell_{row_i}_{col_i}_{cid}_{rname.lower()}.png")
            bpy.ops.render.render(write_still=True)
        print(f"[orig_cast] Rendered 4 reaction cells for {cid}", flush=True)

    print(f"[orig_cast] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
