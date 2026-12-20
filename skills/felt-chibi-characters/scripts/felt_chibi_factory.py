"""felt_chibi_factory.py: Story-Adaptive 2.5D Felt & Cardstock Chibi Character Generator (Blender 5.2/5.3).

Reusable factory module & CLI bundled inside `/felt-chibi-characters`.
Generates any story-specific, unnamed, IP-safe 2.5D layered felt & cardstock chibi character from either:
  - A custom JSON recipe file (`--recipe path/to/hero.json`), OR
  - A starter archetype (`--archetype explorer|storyteller|inventor`) with optional module overrides
    (`--hair-style`, `--outfit-style`, `--nose-style`).

Supported modular building blocks (all built with Catmull-Rom smooth curves, spike-free deforming limbs,
WeightedNormal flat cutouts, zero air gaps, zero self-intersecting hands, and solid 3/4 hair depth):
  - hair_style:   curly_beanie_explorer | twin_space_buns | tall_curly_wave_pencil | swept_felt_beret
  - outfit_style: sage_utility_vest | teal_pleated_jumper | slate_stripe_hoodie | cozy_overalls
  - nose_style:   warm_oval | tiny_dot | playful_triangle
  - expressions:  Neutral, Happy, Shocked, Angry, Thinking, Talk_Open, Talk_Mid, Talk_Closed

Usage:
    blender -b --factory-startup --python felt_chibi_factory.py -- \
      --archetype explorer \
      --out-blend assets/characters/story_hero.blend \
      --preview renders/story_hero_preview.png
"""

import json
import math
import os
import sys
import time
import traceback
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

SKILL_ROOT = Path(__file__).resolve().parent.parent
ARCHETYPES_JSON = SKILL_ROOT / "references" / "recipe_schema_and_archetypes.json"

COLLECTIONS_25D = (
    "Body_Base",
    "Face_Rig",
    "Hair_Slots",
    "Hat_Slots",
    "Outfit_Upper",
    "Outfit_Lower",
    "Rig_System",
)

REACTION_PRESETS = {
    "Happy": {
        "expr": "Happy", "torso_y": -3.0, "head_y": -5.0,
        "sq_x": 0.96, "sq_h": 1.06, "hop_z": 0.020,
        "UpperArm_L": 54.0, "Forearm_L": 36.0, "UpperArm_R": -54.0, "Forearm_R": -36.0,
    },
    "Shocked": {
        "expr": "Shocked", "torso_y": 2.0, "head_y": 4.0,
        "sq_x": 0.91, "sq_h": 1.11, "hop_z": 0.028,
        "UpperArm_L": 28.0, "Forearm_L": 74.0, "UpperArm_R": -28.0, "Forearm_R": -74.0,
    },
    "Angry": {
        "expr": "Angry", "torso_y": 0.0, "head_y": 0.0, "head_nod": 4.0,
        "sq_x": 1.06, "sq_h": 0.94, "hop_z": -0.015,
        "UpperArm_L": 36.0, "Forearm_L": -78.0, "UpperArm_R": -36.0, "Forearm_R": 78.0,
    },
    "Thinking": {
        "expr": "Thinking", "torso_y": -4.0, "head_y": -8.0,
        "sq_x": 1.0, "sq_h": 1.0, "hop_z": 0.0,
        "UpperArm_L": 32.0, "Forearm_L": -74.0, "UpperArm_R": -18.0, "Forearm_R": -90.0,
    },
}

# Verified Y-Depth Plane Ladder (Back +Y -> Front -Y; zero sandwich gaps, zero clipping)
Y_HAIR_BACK = +0.018
Y_LEGS = +0.010
Y_CORE = 0.000
Y_OUTFIT = -0.014
Y_FACE_BASE = -0.015
Y_HAIR_FRONT = -0.007  # Spans [-0.023 .. +0.009] with t=0.032 -> meets HairBack [+0.007..+0.029] solidly!
Y_DETAIL = -0.023
Y_ARM = -0.026
Y_HAT = -0.032


# =============================================================================
# 1. Core Blender 5.2+ Helpers & Tactile Felt / Cardstock PBR Shaders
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
        bpy.context.scene.collection.children.link(bpy.data.collections.new(col_name))
    col = bpy.data.collections[col_name]
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def smoothstep(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def load_archetypes() -> dict:
    return json.loads(ARCHETYPES_JSON.read_text(encoding="utf-8"))["archetypes"]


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


def make_brass_mat(name: str = "M_FeltChibi_Brass"):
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
        "wood": make_felt_mat("M_FeltChibi_Wood", "#E5C292", rough=0.82, sheen=0.25, ao_str=0.36, bump=0.22),
        "eraser": make_felt_mat("M_FeltChibi_Eraser", "#E0888A", rough=0.88, sheen=0.35, ao_str=0.30, bump=0.20),
        "brow": make_felt_mat("M_FeltChibi_Brow", "#2A1B14", rough=0.90, sheen=0.42, ao_str=0.50, bump=0.30),
        "eye_dark": make_glossy_mat("M_FeltChibi_EyeDark", "#191311", rough=0.025),
        "eye_warm": make_glossy_mat("M_FeltChibi_EyeWarm", "#4A2E20", rough=0.03),
        "eye_white": make_glossy_mat("M_FeltChibi_EyeWhite", "#FAF5EC", rough=0.12),
        "eye_catch": make_glossy_mat("M_FeltChibi_EyeCatch", "#FFFFFF", rough=0.01, emission=1.18),
        "mouth_dark": make_felt_mat("M_FeltChibi_MouthDark", "#431820", rough=0.92, sheen=0.22, ao_str=0.40, bump=0.18),
        "mouth_line": make_felt_mat("M_FeltChibi_MouthLine", "#361D18", rough=0.90, sheen=0.28, ao_str=0.42, bump=0.22),
        "tongue": make_felt_mat("M_FeltChibi_Tongue", "#E26C6B", rough=0.84, sheen=0.30, ao_str=0.28, bump=0.16),
        "brass": make_brass_mat(),
    }


# =============================================================================
# 2. Curve & Spike-Free 2.5D Primitives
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
    for ccx, ccz, a0, a1 in (
        (cx + hw - r, cz + hh - r, 0.0, math.pi * 0.5),
        (cx - hw + r, cz + hh - r, math.pi * 0.5, math.pi),
        (cx - hw + r, cz - hh + r, math.pi, math.pi * 1.5),
        (cx + hw - r, cz - hh + r, math.pi * 1.5, math.pi * 2.0),
    ):
        for k in range(corner_segs + 1):
            a = a0 + (a1 - a0) * (k / corner_segs)
            pts.append((ccx + r * math.cos(a), ccz + r * math.sin(a)))
    return pts


def thicken_open_curve_2d(pts_xz: list, half_w: float) -> list:
    n = len(pts_xz)
    left, right = [], []
    for i in range(n):
        p = Vector(pts_xz[i])
        t = (Vector(pts_xz[1]) - p).normalized() if i == 0 else ((p - Vector(pts_xz[-2])).normalized() if i == n - 1 else (Vector(pts_xz[i + 1]) - Vector(pts_xz[i - 1])).normalized())
        nrm = Vector((-t.y, t.x))
        hw = half_w * (0.72 if (i == 0 or i == n - 1) else 1.0)
        left.append((p.x + nrm.x * hw, p.y + nrm.y * hw))
        right.append((p.x - nrm.x * hw, p.y - nrm.y * hw))
    return left + list(reversed(right))


def make_25d_cutout(name, pts_xz, y_center, thickness, bevel_w, mat_face, mat_rim, col_name, bevel_segs=2, curve_bow_y=0.0):
    bm = bmesh.new()
    cx = sum(p[0] for p in pts_xz) / len(pts_xz)
    cz = sum(p[1] for p in pts_xz) / len(pts_xz)
    max_r = max(0.01, max(math.hypot(p[0] - cx, p[1] - cz) for p in pts_xz))
    verts = [bm.verts.new((x, y_center + curve_bow_y * ((math.hypot(x - cx, z - cz) / max_r) ** 2), z)) for (x, z) in pts_xz]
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
    sol.thickness, sol.offset, sol.use_rim, sol.use_even_offset = thickness, 0.0, True, True
    sol.material_offset, sol.material_offset_rim = 0, 1
    if bevel_w > 0:
        bv = obj.modifiers.new("Bevel", "BEVEL")
        bv.width, bv.segments, bv.limit_method, bv.angle_limit = bevel_w, bevel_segs, "ANGLE", math.radians(30.0)
        bv.use_clamp_overlap = True
        _try(bv, "miter_outer", "MITER_ARC")
    wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    wn.mode, wn.weight = "FACE_AREA", 100
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def make_articulated_limb_mesh(name, p0_xz, p1_xz, p2_xz, r0, r1, r2, y_center, thickness, mat_face, mat_rim, col_name, puff_upper=0.0):
    p_sh, p_el, p_wr = Vector(p0_xz), Vector(p1_xz), Vector(p2_xz)
    d1, d2 = (p_el - p_sh).normalized(), (p_wr - p_el).normalized()
    n1, n2 = Vector((-d1.y, d1.x)), Vector((-d2.y, d2.x))
    stations = []
    for k in range(5):
        ang = (k / 4.0) * math.pi * 0.5
        stations.append((p_sh - d1 * (r0 * math.cos(ang)), max(0.004, r0 * math.sin(ang)), n1, 0.0))
    for k in range(1, 17):
        u = k / 16.0
        stations.append((p_sh.lerp(p_el, u), r0 * (1 - u) + r1 * u + puff_upper * math.sin(u * math.pi), n1.lerp(n2, smoothstep(0.60, 1.0, u)).normalized(), u * 0.5))
    for k in range(1, 17):
        u = k / 16.0
        stations.append((p_el.lerp(p_wr, u), r1 * (1 - u) + r2 * u, n1.lerp(n2, smoothstep(0.0, 0.40, u) * 0.5 + 0.5).normalized(), 0.5 + u * 0.5))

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
    sol.thickness, sol.offset, sol.use_rim, sol.use_even_offset = thickness, 0.0, True, False
    sol.material_offset, sol.material_offset_rim = 0, 1
    sub = obj.modifiers.new("SmoothRim", "SUBSURF")
    sub.levels, sub.render_levels = 1, 1
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj, v_t_params


def make_25d_stitches(name, pts_xz, y_surface, mat_thread, col_name, dash=0.015, gap=0.012, rad=0.0024):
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


def make_25d_button(name, cx, cy, cz, radius, mat_brass, mat_thread, col_name):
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


def make_3d_pompom(name, loc, radius, mat, col_name):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=radius)
    for v in bm.verts:
        v.co *= (1.0 + 0.09 * math.sin(v.co.x * 90.0) * math.cos(v.co.z * 90.0))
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


def make_mini_pencil(name, loc, rot_y_deg, mats, col_name):
    objs = []
    xf_root = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(math.radians(rot_y_deg), 4, "Y")
    for sname, r1, r2, dp, z_off, mt in (
        ("Body", 0.011, 0.011, 0.155, 0.0, mats["accent"]),
        ("Ferrule", 0.0115, 0.0115, 0.022, -0.088, mats["brass"]),
        ("Eraser", 0.011, 0.0105, 0.022, -0.108, mats["eraser"]),
        ("WoodTip", 0.011, 0.0035, 0.030, +0.092, mats["wood"]),
        ("Lead", 0.0035, 0.0008, 0.012, +0.112, mats["brow"]),
    ):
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
# 3. Main Parametric Character Factory (`build_chibi_from_recipe`)
# =============================================================================

def build_chibi_from_recipe(recipe: dict, prefix: str = "") -> tuple:
    cid = recipe.get("id", "hero")
    p = f"{prefix}{cid}_"
    mats = build_char_materials(cid, recipe["palette"])

    hc = float(recipe["head_cz"])
    hrx, hrz = float(recipe["head_rx"]), float(recipe["head_rz"])
    bt, bb, bw = float(recipe["body_top_z"]), float(recipe["body_bot_z"]), float(recipe["body_w"])
    ost = recipe["outfit_style"]
    hst = recipe["hair_style"]

    parts = {
        "head": [], "neck": [], "torso": [], "pelvis": [],
        "arm_u_L": [], "arm_f_L": [], "hand_L": [],
        "arm_u_R": [], "arm_f_R": [], "hand_R": [],
        "thigh_L": [], "shin_L": [], "foot_L": [],
        "thigh_R": [], "shin_R": [], "foot_R": [],
        "deform_limbs": [], "expressions": {},
    }

    # --- 1. Lower Body & Footwear ---
    hx, hz = float(recipe["hip_x"]), float(recipe["hip_z"])
    kz, az = float(recipe["knee_z"]), float(recipe["ankle_z"])
    lr0, lr1, lr2 = [float(x) for x in recipe["leg_r"]]
    for side, sx in (("L", -1.0), ("R", 1.0)):
        leg_obj, leg_t = make_articulated_limb_mesh(
            f"{p}Leg_{side}", (sx * hx, hz), (sx * hx, kz), (sx * hx, az), lr0, lr1, lr2, Y_LEGS, 0.018, mats["pants"], mats["pants_edge"], "Outfit_Lower"
        )
        parts["deform_limbs"].append((leg_obj, leg_t, f"Thigh_{side}", f"Shin_{side}"))

        bx = sx * (hx + 0.006)
        sole = make_25d_cutout(f"{p}Sole_{side}", rounded_rect_2d(0.132, 0.024, 0.011, bx, 0.012), Y_LEGS - 0.002, 0.026, 0.004, mats["sole"], mats["sole"], "Outfit_Lower")
        shoe_ctrl = [(bx - 0.058, 0.020), (bx + 0.058, 0.020), (bx + 0.062, 0.052), (bx + 0.044, 0.084), (bx - 0.044, 0.084), (bx - 0.062, 0.052)]
        shoe = make_25d_cutout(f"{p}Shoe_{side}", catmull_rom_2d(shoe_ctrl, True, 5), Y_LEGS - 0.003, 0.024, 0.005, mats["shoe"], mats["shoe"], "Outfit_Lower")
        parts[f"foot_{side}"].extend([sole, shoe])

        if ost == "teal_pleated_jumper":
            parts[f"foot_{side}"].append(make_25d_cutout(f"{p}MJStrap_{side}", rounded_rect_2d(0.088, 0.015, 0.006, bx, 0.064), Y_LEGS - 0.014, 0.008, 0.002, mats["hat"], mats["hat_edge"], "Outfit_Lower"))
        elif ost == "slate_stripe_hoodie":
            parts[f"shin_{side}"].append(make_25d_cutout(f"{p}JogCuff_{side}", rounded_rect_2d(0.102, 0.022, 0.009, sx * hx, az + 0.020), Y_LEGS - 0.004, 0.021, 0.003, mats["pants_edge"], mats["pants_edge"], "Outfit_Lower"))
            parts[f"foot_{side}"].append(make_25d_cutout(f"{p}ToeCap_{side}", rounded_rect_2d(0.072, 0.024, 0.010, bx, 0.036), Y_LEGS - 0.014, 0.008, 0.0025, mats["sole"], mats["sole"], "Outfit_Lower"))
        else:
            parts[f"shin_{side}"].append(make_25d_cutout(f"{p}PantCuff_{side}", rounded_rect_2d(0.112, 0.024, 0.009, sx * hx, az + 0.020), Y_LEGS - 0.004, 0.022, 0.003, mats["pants_edge"], mats["pants_edge"], "Outfit_Lower"))
            laces = make_25d_stitches(f"{p}BootLace_{side}", [(bx - 0.024, 0.052), (bx + 0.024, 0.060), (bx - 0.022, 0.070), (bx + 0.022, 0.076)], Y_LEGS - 0.015, mats["hat"], "Outfit_Lower", dash=0.046, gap=0.005, rad=0.0030)
            if laces:
                parts[f"foot_{side}"].append(laces)

    # --- 2. Solid Neck & Modular Outfit ---
    parts["neck"].append(make_25d_cutout(f"{p}Neck", rounded_rect_2d(0.094, 0.110, 0.032, 0.0, bt + 0.012), Y_CORE + 0.018, 0.016, 0.004, mats["skin"], mats["skin"], "Body_Base"))
    hw = bw * 0.5
    shirt_ctrl = [(-hw * 0.96, bb + 0.05), (hw * 0.96, bb + 0.05), (hw * 1.02, bt - 0.08), (hw * 0.80, bt), (0.0, bt + 0.012), (-hw * 0.80, bt), (-hw * 1.02, bt - 0.08)]
    parts["torso"].append(make_25d_cutout(f"{p}ShirtCore", catmull_rom_2d(shirt_ctrl, True, 5), Y_CORE, 0.022, 0.005, mats["shirt"], mats["shirt_edge"], "Outfit_Upper"))

    if ost == "sage_utility_vest":
        pelv = [(-0.145, bb + 0.10), (0.145, bb + 0.10), (0.148, bb + 0.015), (0.035, bb + 0.012), (0.0, bb + 0.044), (-0.035, bb + 0.012), (-0.148, bb + 0.015)]
        parts["pelvis"].append(make_25d_cutout(f"{p}PantsPelvis", catmull_rom_2d(pelv, True, 5), Y_LEGS - 0.002, 0.022, 0.004, mats["pants"], mats["pants_edge"], "Outfit_Lower"))
        parts["torso"].append(make_25d_cutout(f"{p}TurtleNeck", rounded_rect_2d(0.165, 0.056, 0.022, 0.0, bt - 0.005), Y_OUTFIT - 0.008, 0.020, 0.005, mats["shirt"], mats["shirt_edge"], "Outfit_Upper"))
        for side, sx in (("L", -1.0), ("R", 1.0)):
            vc = [(sx * 0.020, bb + 0.062), (sx * 0.172, bb + 0.068), (sx * 0.176, bt - 0.055), (sx * 0.125, bt - 0.008), (sx * 0.048, bt - 0.018), (sx * 0.022, bt - 0.095)]
            if sx < 0:
                vc = list(reversed(vc))
            parts["torso"].append(make_25d_cutout(f"{p}Vest_{side}", catmull_rom_2d(vc, True, 4), Y_OUTFIT, 0.018, 0.0045, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
            qst = make_25d_stitches(f"{p}VestQuilt_{side}", [(sx * 0.036, bt - 0.115), (sx * 0.156, bt - 0.115)], Y_OUTFIT - 0.009, mats["thread"], "Outfit_Upper", dash=0.015, gap=0.011, rad=0.0020)
            px_c = sx * 0.102
            parts["torso"].append(make_25d_cutout(f"{p}VestPkt_{side}", rounded_rect_2d(0.084, 0.072, 0.014, px_c, bb + 0.122), Y_DETAIL, 0.007, 0.002, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
            parts["torso"].append(make_25d_cutout(f"{p}VestFlap_{side}", rounded_rect_2d(0.090, 0.026, 0.008, px_c, bb + 0.154), Y_DETAIL - 0.004, 0.005, 0.0016, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper"))
            parts["torso"].extend(make_25d_button(f"{p}VestSnap_{side}", px_c, Y_DETAIL - 0.008, bb + 0.151, 0.009, mats["brass"], mats["thread"], "Outfit_Upper"))
            if qst:
                parts["torso"].append(qst)
        parts["torso"].append(make_25d_cutout(f"{p}ChestPatch", rounded_rect_2d(0.056, 0.044, 0.012, -0.098, bt - 0.078), Y_DETAIL - 0.001, 0.005, 0.0015, mats["accent"], mats["hat_edge"], "Outfit_Upper"))

    elif ost == "teal_pleated_jumper":
        parts["torso"].append(make_25d_cutout(f"{p}Cardigan", catmull_rom_2d([(-0.145, bb + 0.14), (0.145, bb + 0.14), (0.142, bt - 0.012), (0.0, bt + 0.004), (-0.142, bt - 0.012)], True, 5), Y_OUTFIT + 0.004, 0.016, 0.004, mats["shirt"], mats["shirt_edge"], "Outfit_Upper"))
        for side, sx in (("L", -1.0), ("R", 1.0)):
            sc_c = [(0.0, bt - 0.004), (sx * 0.088, bt + 0.004), (sx * 0.114, bt - 0.036), (sx * 0.068, bt - 0.072), (sx * 0.010, bt - 0.052)]
            if sx < 0:
                sc_c = list(reversed(sc_c))
            parts["torso"].append(make_25d_cutout(f"{p}SageCollar_{side}", catmull_rom_2d(sc_c, True, 5), Y_OUTFIT - 0.008, 0.007, 0.0022, mats["accent"], mats["edge"], "Outfit_Upper"))
        skirt_c = [(-0.122, bb + 0.195), (0.0, bb + 0.200), (0.122, bb + 0.195), (0.188, bb + 0.088), (0.228, bb + 0.008), (0.115, bb - 0.015), (0.0, bb - 0.020), (-0.115, bb - 0.015), (-0.228, bb + 0.008), (-0.188, bb + 0.088)]
        parts["torso"].append(make_25d_cutout(f"{p}TealSkirt", catmull_rom_2d(skirt_c, True, 6), Y_OUTFIT - 0.003, 0.018, 0.0048, mats["outfit"], mats["outfit_edge"], "Outfit_Upper", curve_bow_y=0.007))
        parts["torso"].append(make_25d_cutout(f"{p}WaistBand", rounded_rect_2d(0.258, 0.044, 0.014, 0.0, bb + 0.188), Y_DETAIL, 0.010, 0.0028, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper"))
        for side, sx in (("L", -1.0), ("R", 1.0)):
            parts["torso"].append(make_25d_cutout(f"{p}JumpStrap_{side}", rounded_rect_2d(0.036, 0.165, 0.010, sx * 0.072, bt - 0.085), Y_OUTFIT - 0.005, 0.007, 0.002, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
            parts["torso"].extend(make_25d_button(f"{p}WaistBtn_{side}", sx * 0.072, Y_DETAIL - 0.007, bb + 0.188, 0.013, mats["brass"], mats["thread"], "Outfit_Upper"))
            pleat = make_25d_stitches(f"{p}PleatSt_{side}", [(sx * 0.068, bb + 0.158), (sx * 0.110, bb + 0.018)], Y_OUTFIT - 0.012, mats["outfit_edge"], "Outfit_Upper", dash=0.022, gap=0.006, rad=0.0022)
            if pleat:
                parts["torso"].append(pleat)
        hem_st = make_25d_stitches(f"{p}SkirtHemSt", catmull_rom_2d([(-0.195, bb + 0.026), (-0.095, bb + 0.010), (0.0, bb + 0.004), (0.095, bb + 0.010), (0.195, bb + 0.026)], False, 5), Y_OUTFIT - 0.012, mats["hat"], "Outfit_Upper", dash=0.016, gap=0.011, rad=0.0024)
        if hem_st:
            parts["torso"].append(hem_st)

    elif ost == "cozy_overalls":
        bib_w, hip_w = bw * 0.74, bw * 1.02
        ov_c = [(-hip_w * 0.5, bb + 0.015), (-0.036, bb + 0.015), (0.0, bb + 0.045), (0.036, bb + 0.015), (hip_w * 0.5, bb + 0.015), (hip_w * 0.52, bb + 0.135), (bib_w * 0.52, bb + 0.165), (bib_w * 0.48, bt - 0.040), (0.0, bt - 0.032), (-bib_w * 0.48, bt - 0.040), (-bib_w * 0.52, bb + 0.165), (-hip_w * 0.52, bb + 0.135)]
        parts["torso"].append(make_25d_cutout(f"{p}Overalls", catmull_rom_2d(ov_c, True, 5), Y_OUTFIT, 0.018, 0.0045, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
        for side, sx in (("L", -1.0), ("R", 1.0)):
            parts["torso"].append(make_25d_cutout(f"{p}OvStrap_{side}", rounded_rect_2d(0.044, 0.105, 0.012, sx * bib_w * 0.36, bt - 0.030), Y_OUTFIT - 0.007, 0.008, 0.0022, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
            parts["torso"].extend(make_25d_button(f"{p}OvBtn_{side}", sx * bib_w * 0.36, Y_OUTFIT - 0.013, bt - 0.062, 0.014, mats["brass"], mats["thread"], "Outfit_Upper"))
        pk_z = (bt + bb) * 0.50 + 0.012
        parts["torso"].append(make_25d_cutout(f"{p}BibPocket", rounded_rect_2d(bib_w * 0.56, 0.088, 0.014, 0.0, pk_z), Y_DETAIL, 0.007, 0.0022, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))

    else:  # slate_stripe_hoodie
        pelv = [(-0.148, bb + 0.095), (0.148, bb + 0.095), (0.152, bb + 0.014), (0.032, bb + 0.012), (0.0, bb + 0.042), (-0.032, bb + 0.012), (-0.152, bb + 0.014)]
        parts["pelvis"].append(make_25d_cutout(f"{p}JogPelvis", catmull_rom_2d(pelv, True, 5), Y_LEGS - 0.002, 0.021, 0.004, mats["pants"], mats["pants_edge"], "Outfit_Lower"))
        hc_b = [(-0.158, bb + 0.065), (0.158, bb + 0.065), (0.168, bb + 0.165), (0.155, bt - 0.035), (0.0, bt + 0.008), (-0.155, bt - 0.035), (-0.168, bb + 0.165)]
        parts["torso"].append(make_25d_cutout(f"{p}HoodieBody", catmull_rom_2d(hc_b, True, 5), Y_OUTFIT, 0.020, 0.005, mats["outfit"], mats["outfit_edge"], "Outfit_Upper"))
        parts["torso"].append(make_25d_cutout(f"{p}HoodieHem", rounded_rect_2d(0.324, 0.036, 0.014, 0.0, bb + 0.068), Y_OUTFIT - 0.004, 0.022, 0.004, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper"))
        parts["torso"].append(make_25d_cutout(f"{p}ChestStripe", rounded_rect_2d(0.312, 0.062, 0.010, 0.0, bt - 0.115), Y_OUTFIT - 0.010, 0.006, 0.002, mats["accent"], mats["hat_edge"], "Outfit_Upper"))
        parts["torso"].append(make_25d_cutout(f"{p}HoodCollar", rounded_rect_2d(0.220, 0.066, 0.030, 0.0, bt - 0.012), Y_OUTFIT - 0.010, 0.022, 0.006, mats["sole"], mats["edge"], "Outfit_Upper"))
        for side, sx in (("L", -1.0), ("R", 1.0)):
            parts["torso"].append(make_25d_cutout(f"{p}DrawStr_{side}", rounded_rect_2d(0.013, 0.088, 0.006, sx * 0.038, bt - 0.072), Y_DETAIL - 0.002, 0.006, 0.0018, mats["sole"], mats["edge"], "Outfit_Upper"))
            parts["torso"].append(make_25d_cutout(f"{p}DrawBead_{side}", ellipse_2d(0.012, 0.012, sx * 0.038, bt - 0.118, 14), Y_DETAIL - 0.004, 0.010, 0.0025, mats["brass"], mats["brass"], "Outfit_Upper"))
        kang = [(-0.115, bb + 0.085), (0.115, bb + 0.085), (0.115, bb + 0.132), (0.075, bb + 0.172), (-0.075, bb + 0.172), (-0.115, bb + 0.132)]
        parts["torso"].append(make_25d_cutout(f"{p}KangarooPkt", catmull_rom_2d(kang, True, 4), Y_DETAIL, 0.008, 0.0025, mats["outfit_edge"], mats["outfit_edge"], "Outfit_Upper"))
        kst = make_25d_stitches(f"{p}KangarooSt", [(-0.100, bb + 0.125), (-0.068, bb + 0.160), (0.068, bb + 0.160), (0.100, bb + 0.125)], Y_DETAIL - 0.005, mats["thread"], "Outfit_Upper", dash=0.013, gap=0.010, rad=0.0020)
        if kst:
            parts["torso"].append(kst)

    # --- 3. Spike-Free Arms & Clean Hands ---
    sh_x, sh_z = float(recipe["shoulder_x"]), float(recipe["shoulder_z"])
    al1, al2 = float(recipe["arm_len1"]), float(recipe["arm_len2"])
    ar0, ar1, ar2 = [float(x) for x in recipe["arm_r"]]
    puff = 0.012 if ost == "teal_pleated_jumper" else 0.0
    for side, sx in (("L", -1.0), ("R", 1.0)):
        sh = (sx * sh_x, sh_z)
        el = (sx * (sh_x + al1 * 0.62), sh_z - al1 * 0.78)
        wr = (sx * (sh_x + al1 * 0.62 + al2 * 0.45), sh_z - al1 * 0.78 - al2 * 0.89)
        slv, slv_t = make_articulated_limb_mesh(f"{p}Sleeve_{side}", sh, el, wr, ar0, ar1, ar2, Y_ARM, 0.015, mats["shirt"], mats["shirt_edge"], "Outfit_Upper", puff_upper=puff)
        parts["deform_limbs"].append((slv, slv_t, f"UpperArm_{side}", f"Forearm_{side}"))
        dir_xz = Vector((wr[0] - el[0], wr[1] - el[1])).normalized()
        cuff_ang = math.degrees(math.atan2(dir_xz.y, dir_xz.x)) + 90.0
        cx_w, cz_w = wr[0] - dir_xz.x * 0.005, wr[1] - dir_xz.y * 0.005
        cuff_mat = mats["accent"] if ost == "slate_stripe_hoodie" else mats["shirt_edge"]
        parts[f"arm_f_{side}"].append(make_25d_cutout(f"{p}Cuff_{side}", rotate_pts_2d(rounded_rect_2d(ar2 * 2.25, 0.028, 0.010, cx_w, cz_w), (cx_w, cz_w), cuff_ang), Y_ARM - 0.004, 0.018, 0.0035, cuff_mat, cuff_mat, "Outfit_Upper"))
        ms = -sx
        h_ctrl = [(-0.022 * ms, 0.018), (0.022 * ms, 0.018), (0.028 * ms, -0.010), (0.036 * ms, -0.044), (0.018 * ms, -0.074), (-0.008 * ms, -0.076), (-0.028 * ms, -0.056), (-0.030 * ms, -0.034), (-0.049 * ms, -0.026), (-0.045 * ms, -0.010), (-0.026 * ms, -0.002)]
        if ms < 0:
            h_ctrl = list(reversed(h_ctrl))
        parts[f"hand_{side}"].append(make_25d_cutout(f"{p}Hand_{side}", rotate_pts_2d([(wr[0] + lx, wr[1] + lz) for (lx, lz) in catmull_rom_2d(h_ctrl, True, 5)], wr, cuff_ang), Y_ARM + 0.001, 0.015, 0.004, mats["skin"], mats["edge"], "Body_Base"))

    # --- 4. Head, Ears & Modular Hair / Headgear ---
    parts["head"].append(make_25d_cutout(f"{p}HeadBase", squircle_2d(hrx, hrz, 0.0, hc, power=2.20, cheek_bulge=0.062), Y_CORE, 0.024, 0.006, mats["skin"], mats["edge"], "Body_Base", curve_bow_y=0.006))
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ex, ez = sx * (hrx - 0.002), hc - 0.014
        parts["head"].append(make_25d_cutout(f"{p}Ear_{side}", ellipse_2d(0.042, 0.050, ex, ez, 24), Y_CORE + 0.007, 0.012, 0.004, mats["skin"], mats["edge"], "Body_Base"))
        parts["head"].append(make_25d_cutout(f"{p}EarIn_{side}", ellipse_2d(0.021, 0.027, ex - sx * 0.003, ez - 0.002, 18), Y_CORE - 0.001, 0.004, 0.0012, mats["skin_inner"], mats["skin_inner"], "Body_Base"))

    if hst == "curly_beanie_explorer":
        back_c = [(-0.236, hc - 0.060), (-0.268, hc + 0.040), (-0.254, hc + 0.165), (-0.155, hc + 0.255), (0.0, hc + 0.275), (0.155, hc + 0.255), (0.254, hc + 0.165), (0.268, hc + 0.040), (0.236, hc - 0.060), (0.150, hc - 0.150), (0.0, hc - 0.162), (-0.150, hc - 0.150)]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_c, True, 6), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        curly = [(-0.252, hc + 0.032), (-0.246, hc + 0.140), (-0.165, hc + 0.215), (0.0, hc + 0.228), (0.165, hc + 0.215), (0.246, hc + 0.140), (0.252, hc + 0.032), (0.212, hc + 0.088), (0.168, hc + 0.125), (0.118, hc + 0.092), (0.062, hc + 0.132), (0.000, hc + 0.090), (-0.062, hc + 0.132), (-0.118, hc + 0.092), (-0.168, hc + 0.125), (-0.212, hc + 0.088)]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(curly, True, 5), Y_HAIR_FRONT, 0.030, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        hpiv, htilt = (0.0, hc + 0.180), -4.0
        dome = [(-0.238, hc + 0.150), (-0.232, hc + 0.265), (-0.155, hc + 0.352), (0.0, hc + 0.382), (0.155, hc + 0.352), (0.232, hc + 0.265), (0.238, hc + 0.150), (0.0, hc + 0.138)]
        parts["head"].append(make_25d_cutout(f"{p}BeanieDome", rotate_pts_2d(catmull_rom_2d(dome, True, 7), hpiv, htilt), Y_HAIR_FRONT, 0.038, 0.007, mats["hat"], mats["hat_edge"], "Hat_Slots"))
        ctop = [(-0.252, hc + 0.190), (-0.125, hc + 0.212), (0.0, hc + 0.218), (0.125, hc + 0.212), (0.252, hc + 0.190)]
        cbot = [(0.248, hc + 0.122), (0.122, hc + 0.144), (0.0, hc + 0.150), (-0.122, hc + 0.144), (-0.248, hc + 0.122)]
        parts["head"].append(make_25d_cutout(f"{p}BeanieCuff", rotate_pts_2d(catmull_rom_2d(ctop + cbot, True, 5), hpiv, htilt), Y_HAT, 0.024, 0.0055, mats["hat_band"], mats["hat_edge"], "Hat_Slots"))
        for ri in range(-4, 5):
            rx = ri * 0.048
            rst = make_25d_stitches(f"{p}BeanieRib_{ri}", rotate_pts_2d([(rx, hc + 0.146 + 0.018 * (1 - abs(ri) / 5.0)), (rx, hc + 0.194 + 0.018 * (1 - abs(ri) / 5.0))], hpiv, htilt), Y_HAT - 0.013, mats["hat_edge"], "Hat_Slots", dash=0.016, gap=0.006, rad=0.0022)
            if rst:
                parts["head"].append(rst)
        tpos = rotate_pts_2d([(0.155, hc + 0.168)], hpiv, htilt)[0]
        parts["head"].append(make_25d_cutout(f"{p}BeanieTag", rotate_pts_2d(rounded_rect_2d(0.054, 0.032, 0.008, tpos[0], tpos[1]), tpos, htilt), Y_HAT - 0.014, 0.007, 0.002, mats["accent"], mats["edge"], "Hat_Slots"))
        ppos = rotate_pts_2d([(0.0, hc + 0.408)], hpiv, htilt)[0]
        parts["head"].append(make_3d_pompom(f"{p}BeaniePom", (ppos[0], Y_HAIR_FRONT, ppos[1]), 0.068, mats["shirt"], "Hat_Slots"))

    elif hst == "twin_space_buns":
        back_c = [(-0.228, hc - 0.075), (-0.256, hc + 0.045), (-0.236, hc + 0.165), (-0.140, hc + 0.242), (0.0, hc + 0.262), (0.140, hc + 0.242), (0.236, hc + 0.165), (0.256, hc + 0.045), (0.228, hc - 0.075), (0.145, hc - 0.155), (0.0, hc - 0.168), (-0.145, hc - 0.155)]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_c, True, 6), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        for side, sx in (("L", -1.0), ("R", 1.0)):
            parts["head"].append(make_25d_cutout(f"{p}HairBun_{side}", ellipse_2d(0.095, 0.092, sx * 0.205, hc + 0.238, 28), Y_HAIR_FRONT + 0.006, 0.036, 0.009, mats["hair"], mats["hair_edge"], "Hair_Slots"))
            tcx, tcz = sx * 0.164, hc + 0.196
            parts["head"].append(make_25d_cutout(f"{p}BunTie_{side}", rotate_pts_2d(rounded_rect_2d(0.106, 0.030, 0.013, tcx, tcz), (tcx, tcz), sx * 48.0), Y_HAT + 0.004, 0.022, 0.005, mats["hat"], mats["hat_edge"], "Hat_Slots"))
        fr_c = [(-0.244, hc - 0.035), (-0.250, hc + 0.080), (-0.212, hc + 0.190), (-0.105, hc + 0.248), (0.020, hc + 0.255), (0.155, hc + 0.232), (0.234, hc + 0.165), (0.250, hc + 0.065), (0.242, hc - 0.035), (0.206, hc + 0.055), (0.175, hc + 0.125), (0.112, hc + 0.102), (0.048, hc + 0.145), (-0.015, hc + 0.105), (-0.088, hc + 0.142), (-0.155, hc + 0.105), (-0.204, hc + 0.058)]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fr_c, True, 6), Y_HAIR_FRONT, 0.032, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        sxc, szc = -0.142, hc + 0.152
        st_p = [(sxc + (0.038 if k % 2 == 0 else 0.017) * math.cos(math.pi * 0.5 + k * math.pi / 5.0), szc + (0.038 if k % 2 == 0 else 0.017) * math.sin(math.pi * 0.5 + k * math.pi / 5.0)) for k in range(10)]
        parts["head"].append(make_25d_cutout(f"{p}StarClip", rotate_pts_2d(st_p, (sxc, szc), 18.0), Y_HAT - 0.002, 0.010, 0.0025, mats["hat_band"], mats["edge"], "Hat_Slots"))
        parts["head"].extend(make_25d_button(f"{p}ClipDot", sxc, Y_HAT - 0.008, szc, 0.008, mats["brass"], mats["thread"], "Hat_Slots"))

    elif hst == "swept_felt_beret":
        back_c = [(-0.232, hc - 0.060), (-0.260, hc + 0.045), (-0.242, hc + 0.170), (-0.140, hc + 0.242), (0.0, hc + 0.258), (0.140, hc + 0.242), (0.242, hc + 0.170), (0.260, hc + 0.045), (0.232, hc - 0.060), (0.145, hc - 0.150), (0.0, hc - 0.162), (-0.145, hc - 0.150)]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(back_c, True, 6), Y_HAIR_BACK, 0.022, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        fr_c = [(-0.242, hc + 0.055), (-0.230, hc + 0.165), (-0.105, hc + 0.228), (0.045, hc + 0.230), (0.195, hc + 0.195), (0.242, hc + 0.065), (0.195, hc + 0.125), (0.115, hc + 0.100), (0.045, hc + 0.135), (-0.032, hc + 0.098), (-0.115, hc + 0.132), (-0.192, hc + 0.108)]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fr_c, True, 6), Y_HAIR_FRONT, 0.030, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        hpiv, htilt = (0.0, hc + 0.180), -6.5
        bdome = [(-0.230, hc + 0.162), (-0.295, hc + 0.228), (-0.236, hc + 0.308), (-0.065, hc + 0.340), (0.095, hc + 0.328), (0.236, hc + 0.278), (0.262, hc + 0.208), (0.224, hc + 0.162), (0.0, hc + 0.155)]
        parts["head"].append(make_25d_cutout(f"{p}BeretDome", rotate_pts_2d(catmull_rom_2d(bdome, True, 7), hpiv, htilt), Y_HAIR_FRONT, 0.034, 0.008, mats["hat"], mats["hat_edge"], "Hat_Slots"))
        btop = [(-0.232, hc + 0.182), (-0.115, hc + 0.206), (0.0, hc + 0.212), (0.115, hc + 0.206), (0.232, hc + 0.182)]
        bbot = [(0.228, hc + 0.144), (0.112, hc + 0.166), (0.0, hc + 0.172), (-0.112, hc + 0.166), (-0.228, hc + 0.144)]
        parts["head"].append(make_25d_cutout(f"{p}BeretBand", rotate_pts_2d(catmull_rom_2d(btop + bbot, True, 5), hpiv, htilt), Y_HAT, 0.022, 0.005, mats["hat_band"], mats["hat_edge"], "Hat_Slots"))
        st_c = rotate_pts_2d(catmull_rom_2d([(-0.200, hc + 0.166), (-0.098, hc + 0.186), (0.0, hc + 0.192), (0.098, hc + 0.186), (0.200, hc + 0.166)], False, 6), hpiv, htilt)
        bst = make_25d_stitches(f"{p}BeretSt", st_c, Y_HAT - 0.012, mats["thread"], "Hat_Slots", dash=0.015, gap=0.012, rad=0.0022)
        if bst:
            parts["head"].append(bst)
        stem = [(-0.015, hc + 0.328), (-0.012, hc + 0.368), (0.008, hc + 0.376), (0.022, hc + 0.365), (0.015, hc + 0.328)]
        parts["head"].append(make_25d_cutout(f"{p}BeretStem", rotate_pts_2d(catmull_rom_2d(stem, True, 5), hpiv, htilt), Y_HAIR_FRONT, 0.016, 0.004, mats["hat_band"], mats["hat_edge"], "Hat_Slots"))

    else:  # tall_curly_wave_pencil
        cloud = [(-0.222, hc - 0.055), (-0.242, hc + 0.065), (-0.260, hc + 0.185), (-0.225, hc + 0.255), (-0.268, hc + 0.340), (-0.225, hc + 0.435), (-0.248, hc + 0.515), (-0.165, hc + 0.590), (-0.078, hc + 0.575), (0.005, hc + 0.640), (0.095, hc + 0.578), (0.185, hc + 0.600), (0.250, hc + 0.515), (0.222, hc + 0.430), (0.265, hc + 0.338), (0.222, hc + 0.250), (0.258, hc + 0.180), (0.240, hc + 0.065), (0.222, hc - 0.055), (0.145, hc - 0.150), (0.0, hc - 0.162), (-0.145, hc - 0.150)]
        parts["head"].append(make_25d_cutout(f"{p}HairBack", catmull_rom_2d(cloud, True, 6), Y_HAIR_BACK, 0.022, 0.0055, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        fcloud = [(-0.232, hc + 0.010), (-0.255, hc + 0.165), (-0.222, hc + 0.248), (-0.262, hc + 0.335), (-0.220, hc + 0.430), (-0.242, hc + 0.510), (-0.160, hc + 0.582), (-0.075, hc + 0.568), (0.005, hc + 0.630), (0.092, hc + 0.570), (0.180, hc + 0.592), (0.244, hc + 0.508), (0.218, hc + 0.425), (0.260, hc + 0.332), (0.220, hc + 0.245), (0.252, hc + 0.160), (0.232, hc + 0.010), (0.195, hc + 0.088), (0.145, hc + 0.128), (0.092, hc + 0.092), (0.032, hc + 0.148), (-0.038, hc + 0.095), (-0.105, hc + 0.142), (-0.165, hc + 0.105), (-0.205, hc + 0.085)]
        parts["head"].append(make_25d_cutout(f"{p}HairFront", catmull_rom_2d(fcloud, True, 5), Y_HAIR_FRONT, 0.032, 0.005, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        for ci, (cxp, czp, rxp, rzp) in enumerate(((-0.085, hc + 0.370, 0.092, 0.076), (0.088, hc + 0.445, 0.098, 0.080), (-0.025, hc + 0.510, 0.088, 0.072), (0.075, hc + 0.285, 0.082, 0.064))):
            parts["head"].append(make_25d_cutout(f"{p}CurlPuff_{ci}", ellipse_2d(rxp, rzp, cxp, czp, 22), Y_HAIR_FRONT - 0.015, 0.012, 0.004, mats["hair"], mats["hair_edge"], "Hair_Slots"))
        hb = catmull_rom_2d([(-0.248, hc + 0.175), (-0.120, hc + 0.198), (0.0, hc + 0.204), (0.120, hc + 0.198), (0.248, hc + 0.175)], False, 6)
        parts["head"].append(make_25d_cutout(f"{p}Headband", thicken_open_curve_2d(hb, 0.024), Y_HAT, 0.016, 0.004, mats["hat"], mats["hat_edge"], "Hat_Slots"))
        parts["head"].append(make_25d_cutout(f"{p}HeadbandStripe", thicken_open_curve_2d(hb, 0.0065), Y_HAT - 0.009, 0.005, 0.0014, mats["hat_band"], mats["hat_band"], "Hat_Slots"))
        parts["head"].extend(make_mini_pencil(f"{p}MiniPencil", (0.218, Y_HAT + 0.004, hc + 0.238), -32.0, mats, "Hat_Slots"))

    # --- 5. Cheeks, Nose & 8 Stepped Facial Expressions ---
    for side, sx in (("L", -1.0), ("R", 1.0)):
        parts["head"].append(make_25d_cutout(f"{p}Cheek_{side}", ellipse_2d(0.042, 0.028, sx * hrx * 0.70, hc - 0.062, 22), Y_FACE_BASE - 0.002, 0.004, 0.0014, mats["cheek"], mats["cheek"], "Face_Rig"))
    nst = recipe.get("nose_style", "tiny_dot")
    if nst == "warm_oval":
        parts["head"].append(make_25d_cutout(f"{p}Nose", ellipse_2d(0.030, 0.024, 0.0, hc - 0.035, 22), Y_FACE_BASE - 0.012, 0.016, 0.005, mats["nose"], mats["edge"], "Face_Rig"))
    elif nst == "playful_triangle":
        parts["head"].append(make_25d_cutout(f"{p}Nose", catmull_rom_2d([(0.0, hc - 0.015), (0.022, hc - 0.046), (0.0, hc - 0.052), (-0.022, hc - 0.046)], True, 4), Y_FACE_BASE - 0.010, 0.013, 0.004, mats["nose"], mats["edge"], "Face_Rig"))
    else:
        parts["head"].append(make_25d_cutout(f"{p}Nose", ellipse_2d(0.017, 0.014, 0.0, hc - 0.036, 18), Y_FACE_BASE - 0.010, 0.010, 0.0032, mats["nose"], mats["edge"], "Face_Rig"))

    ey_z, ex_off, mz = hc + 0.006, hrx * 0.34, hc - 0.095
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
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", thicken_open_curve_2d(catmull_rom_2d([(-0.038, mz + 0.010), (0.0, mz - 0.012), (0.038, mz + 0.010)], False, 6), 0.0062), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))
        elif ename == "Happy":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", catmull_rom_2d([(-0.064, mz + 0.016), (0.0, mz + 0.010), (0.064, mz + 0.016), (0.052, mz - 0.032), (0.0, mz - 0.048), (-0.052, mz - 0.032)], True, 4), Y_FACE_BASE - 0.008, 0.007, 0.0020, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Tongue", ellipse_2d(0.030, 0.016, 0.0, mz - 0.030, 16), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))
        elif ename == "Shocked":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.038, 0.048, 0.0, mz - 0.008, 24), Y_FACE_BASE - 0.008, 0.008, 0.0020, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Tongue", ellipse_2d(0.020, 0.013, 0.0, mz - 0.036, 14), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))
        elif ename == "Angry":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", catmull_rom_2d([(-0.052, mz - 0.022), (-0.025, mz + 0.010), (0.0, mz + 0.016), (0.025, mz + 0.010), (0.052, mz - 0.022), (0.0, mz - 0.014)], True, 4), Y_FACE_BASE - 0.008, 0.007, 0.0018, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Teeth", rounded_rect_2d(0.056, 0.013, 0.004, 0.0, mz + 0.002), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["eye_white"], mats["eye_white"], "Face_Rig"))
        elif ename == "Thinking":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", thicken_open_curve_2d(catmull_rom_2d([(-0.036, mz - 0.004), (-0.012, mz + 0.008), (0.014, mz - 0.006), (0.038, mz + 0.006)], False, 5), 0.0060), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))
        elif ename == "Talk_Open":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.044, 0.036, 0.0, mz - 0.006, 20), Y_FACE_BASE - 0.008, 0.006, 0.0018, mats["mouth_dark"], mats["edge"], "Face_Rig"))
        elif ename == "Talk_Mid":
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", ellipse_2d(0.044, 0.018, 0.0, mz - 0.002, 18), Y_FACE_BASE - 0.008, 0.005, 0.0016, mats["mouth_dark"], mats["mouth_dark"], "Face_Rig"))
        else:
            e_objs.append(make_25d_cutout(f"{p}Expr_{ename}_Mouth", rounded_rect_2d(0.062, 0.012, 0.005, 0.0, mz), Y_FACE_BASE - 0.008, 0.005, 0.0014, mats["mouth_line"], mats["mouth_line"], "Face_Rig"))

        hide = (ename != "Neutral")
        for o in e_objs:
            o.hide_render, o.hide_viewport = hide, hide
        parts["expressions"][ename] = e_objs
        parts["head"].extend(e_objs)

    # --- 6. 17-Bone 3D Armature & Spike-Free Smooth Weighting ---
    orbit_pivot = bpy.data.objects.new(f"{p}Orbit_Pivot" if prefix else "Puppet_Orbit_Pivot", None)
    orbit_pivot.empty_display_type, orbit_pivot.empty_display_size = "CIRCLE", 0.28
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
        ua = add_b(f"UpperArm_{side}", sh_v, el_v, b_torso)
        fa = add_b(f"Forearm_{side}", el_v, wr_v, ua, connect=True)
        add_b(f"Hand_{side}", wr_v, (wr_v[0] + sx * 0.03, Y_ARM, wr_v[2] - 0.06), fa, connect=True)
        th = add_b(f"Thigh_{side}", (sx * hx, Y_LEGS, hz), (sx * hx, Y_LEGS, kz), b_pelvis)
        sn = add_b(f"Shin_{side}", (sx * hx, Y_LEGS, kz), (sx * hx, Y_LEGS, az), th, connect=True)
        add_b(f"Foot_{side}", (sx * hx, Y_LEGS, az), (sx * hx, Y_LEGS, 0.015), sn, connect=True)
    bpy.ops.object.mode_set(mode="OBJECT")

    for bname in ("Torso", "Head"):
        pb = arm_obj.pose.bones[bname]
        pb.bone.inherit_scale, pb.rotation_mode = "ALIGNED", "XYZ"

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
        mod.object, mod.use_deform_preserve_volume = arm_obj, True
        _move_arm_first(obj)

    def bind_smooth(obj, t_params, up_b, low_b):
        obj.parent = arm_obj
        vg_u, vg_l = obj.vertex_groups.new(name=up_b), obj.vertex_groups.new(name=low_b)
        for vi, t in enumerate(t_params):
            wl = smoothstep(0.25, 0.75, t)
            if 1.0 - wl > 1e-4:
                vg_u.add([vi], 1.0 - wl, "REPLACE")
            if wl > 1e-4:
                vg_l.add([vi], wl, "REPLACE")
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object, mod.use_deform_preserve_volume = arm_obj, True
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
            o.hide_render, o.hide_viewport = hide, hide
    if rspec.get("hop_z", 0.0) != 0.0:
        inv_p = pb["Pelvis"].bone.matrix_local.to_3x3().inverted()
        pb["Pelvis"].location = inv_p @ Vector((0.0, 0.0, float(rspec["hop_z"])))
    pose_in_plane(pb["Torso"], rspec.get("torso_y", 0.0))
    pb["Torso"].scale = Vector((rspec.get("sq_x", 1.0), rspec.get("sq_h", 1.0), 1.0))
    pose_in_plane(pb["Head"], rspec.get("head_y", 0.0), rspec.get("head_nod", 0.0))
    for bname in ("UpperArm_L", "Forearm_L", "UpperArm_R", "Forearm_R"):
        if bname in rspec:
            pose_in_plane(pb[bname], rspec[bname])


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {"recipe": "", "archetype": "explorer", "hair_style": "", "outfit_style": "", "nose_style": "", "out_blend": "character.blend", "preview": "", "samples": 28}
    for k in ("--recipe", "--archetype", "--hair-style", "--outfit-style", "--nose-style", "--out-blend", "--preview", "--samples"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                key = k.lstrip("-").replace("-", "_")
                opts[key] = int(argv[idx + 1]) if key == "samples" else argv[idx + 1]

    if opts["recipe"]:
        recipe = json.loads(Path(opts["recipe"]).read_text(encoding="utf-8"))
    else:
        recipe = dict(load_archetypes()[opts["archetype"]])
    if opts["hair_style"]:
        recipe["hair_style"] = opts["hair_style"]
    if opts["outfit_style"]:
        recipe["outfit_style"] = opts["outfit_style"]
    if opts["nose_style"]:
        recipe["nose_style"] = opts["nose_style"]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for cname in COLLECTIONS_25D:
        sc.collection.children.link(bpy.data.collections.new(cname))

    _, arm_obj, _ = build_chibi_from_recipe(recipe, prefix="")
    out_b = Path(opts["out_blend"]).resolve()
    out_b.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_b))
    print(f"[felt_chibi_factory] Saved {out_b} ({len(arm_obj.data.bones)} bones, 8 expressions)", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
