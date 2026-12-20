"""build_rig_25d_master.py: Studio-Grade 2.5D Thick Layered Felt & Cardstock Character (v2).

Rebuilt with true articulated 2.5D puppet engineering (Blender 5.2/5.3 EEVEE + AgX):
- Properly Seated Crafted Felt Beret (`Hat_Slots`):
    * Fitted ribbed headband hugging the crown cleanly from temple to temple (ZERO floating/offset bug!)
    * Plush organic sculpted beret dome rotated strictly around crown pivot + top felt stem + brass pin badge
    * Crisp 3D arched cream running stitches following the exact headband contour
- Smooth Organic Sculpted Felt Hair (`Hair_Slots`):
    * Catmull-Rom smooth sweeping fringe locks & sideburns with dark-chestnut felt rims (ZERO jagged polygon shards!)
- Seamless Articulated 2.5D Joints (ZERO floating wire gaps, ZERO cracked/overlapping elbow or knee cuts!):
    * Continuous quad-mesh felt sleeves (`Armature(preserve_volume)` -> `Solidify` -> `Bevel`) smoothly weighted
      across UpperArm -> Elbow -> Forearm so sleeves bend organically at 0-110 deg like real craft felt!
    * Symmetric jacket armhole depth (`Y_ARM = Y_COAT + 0.011`) + curved shoulder caps -> ZERO detached shoulders!
    * Continuous quad-mesh trousers (Pelvis + curved hip arch + tapered Thigh -> Knee -> Shin legs) smoothly
      weighted across Pelvis/Thigh/Shin so hips and knees bend cleanly without cracking!
    * Solid neck tucked into plump mustard scarf collar + solid wrist tucked inside rolled sleeve cuff +
      ribbed wool socks bridging cuffed trousers seamlessly into laced leather boots (ZERO see-through air gaps!)
- Expressive Appeal & Rig Compatibility:
    * 100% compatible collection names (`Body_Base, Face_Rig, Hair_Slots, Hat_Slots, Outfit_Upper, Outfit_Lower,
      Accessories_Backpack, Rig_System`), bone names (`Rig_25D_Master`), orbit pivot (`Puppet_Orbit_Pivot`),
      and 6 instant 1-frame stepped expressions (`Neutral, Excited, Shocked, Talk_Open, Talk_Mid, Talk_Closed`).

Usage:
    blender -b --factory-startup --python build_rig_25d_master.py -- \
        --workspace <dir> \
        --out-blend assets/characters/rig_25d_master.blend \
        --demo-png renders/demo_character.png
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
# 0. Safe Blender 5.2 / 5.3 Helpers & Modular Collections
# =============================================================================

COLLECTIONS_25D = (
    "Body_Base",
    "Face_Rig",
    "Hair_Slots",
    "Hat_Slots",
    "Outfit_Upper",
    "Outfit_Lower",
    "Accessories_Backpack",
    "Rig_System",
)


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


# =============================================================================
# 1. Signature Tactile Craft Materials (Blender 5.2+ Principled BSDF + AO)
# =============================================================================

def make_felt_mat(name: str, hex_col: str, rough=0.91, sheen=0.72, ao_str=0.60, bump=0.42):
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
    # Albedo-matched warm sheen tint prevents chalky white frost at grazing angles
    sh_tint = (min(1.0, rgb[0] * 1.15 + 0.14), min(1.0, rgb[1] * 1.15 + 0.12), min(1.0, rgb[2] * 1.12 + 0.10))

    tc = N.new("ShaderNodeTexCoord")
    n_col = N.new("ShaderNodeTexNoise")
    n_col.inputs["Scale"].default_value = 28.0
    n_col.inputs["Detail"].default_value = 8.0
    L.new(tc.outputs["Object"], n_col.inputs["Vector"])

    c_mix = N.new("ShaderNodeMix")
    c_mix.data_type = "RGBA"
    c_mix.inputs["A"].default_value = (rgb[0] * 0.87, rgb[1] * 0.87, rgb[2] * 0.86, 1.0)
    c_mix.inputs["B"].default_value = (min(1.0, rgb[0] * 1.12), min(1.0, rgb[1] * 1.11), min(1.0, rgb[2] * 1.09), 1.0)
    L.new(n_col.outputs["Fac"], c_mix.inputs["Factor"])

    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = 0.14
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.16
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
    n_fib.inputs["Scale"].default_value = 165.0
    n_fib.inputs["Detail"].default_value = 9.0
    n_fib.inputs["Distortion"].default_value = 0.5
    L.new(tc.outputs["Object"], n_fib.inputs["Vector"])
    vor = N.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 54.0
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
    bp.inputs["Distance"].default_value = 0.004
    L.new(madd.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Specular IOR Level", 0.22)
    _set_input(bsdf, "Sheen Weight", sheen)
    _set_input(bsdf, "Sheen Roughness", 0.56)
    _set_input(bsdf, "Sheen Tint", (*sh_tint, 1.0))
    return mat


def make_cardstock_mat(name: str, hex_col: str, rough=0.83, sss=0.05, bump=0.20, ao_str=0.46):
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
    ao.inputs["Distance"].default_value = 0.12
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
    bp.inputs["Distance"].default_value = 0.0022
    L.new(n_g.outputs["Fac"], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Subsurface Weight", sss)
    _set_input(bsdf, "Subsurface Scale", 0.010)
    _set_input(bsdf, "Sheen Weight", 0.20)
    _set_input(bsdf, "Sheen Roughness", 0.62)
    return mat


def make_glossy_eye_mat(name: str, hex_col: str, rough=0.04, emission=0.0):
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


def make_brass_mat(name: str = "M_MetalCraft_25D"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*hex_lin("#C49448"), 1.0)
    _set_input(bsdf, "Metallic", 0.90)
    _set_input(bsdf, "Roughness", 0.28)
    _set_input(bsdf, "Coat Weight", 0.20)
    return mat


def build_materials_25d():
    return {
        "skin": make_cardstock_mat("M_Cardstock_Skin25D", "#E4BC99", rough=0.83, sss=0.06, bump=0.18),
        "skin_inner": make_cardstock_mat("M_Cardstock_EarInner25D", "#D19B7D", rough=0.85, sss=0.05, bump=0.18, ao_str=0.35),
        "nose": make_cardstock_mat("M_Cardstock_Nose25D", "#D58C72", rough=0.84, sss=0.05, bump=0.19),
        "edge": make_cardstock_mat("M_Cardstock_Edge25D", "#EFE5D1", rough=0.86, sss=0.02, bump=0.20, ao_str=0.28),
        "coat": make_felt_mat("M_Felt_CoatOlive25D", "#415535", rough=0.92, sheen=0.68, ao_str=0.62, bump=0.44),
        "coat_edge": make_felt_mat("M_Felt_CoatEdge25D", "#586E4B", rough=0.90, sheen=0.62, ao_str=0.34, bump=0.30),
        "shirt": make_felt_mat("M_Felt_ShirtOat25D", "#DFD3BC", rough=0.88, sheen=0.58, ao_str=0.50, bump=0.28),
        "sock": make_felt_mat("M_Felt_SockWool25D", "#E7D9BE", rough=0.92, sheen=0.62, ao_str=0.52, bump=0.42),
        "scarf": make_felt_mat("M_Felt_ScarfMustard25D", "#C88C28", rough=0.91, sheen=0.68, ao_str=0.60, bump=0.44),
        "scarf_edge": make_felt_mat("M_Felt_ScarfEdge25D", "#DAA64A", rough=0.90, sheen=0.60, ao_str=0.34, bump=0.32),
        "burgundy": make_felt_mat("M_Felt_Burgundy25D", "#7A2830", rough=0.91, sheen=0.68, ao_str=0.60, bump=0.42),
        "burgundy_band": make_felt_mat("M_Felt_BurgundyBand25D", "#5D1D24", rough=0.92, sheen=0.64, ao_str=0.62, bump=0.46),
        "burgundy_edge": make_felt_mat("M_Felt_BurgundyEdge25D", "#953A42", rough=0.90, sheen=0.60, ao_str=0.34, bump=0.32),
        "pants": make_felt_mat("M_Felt_PantsEarth25D", "#3B3732", rough=0.91, sheen=0.56, ao_str=0.58, bump=0.38),
        "pants_edge": make_felt_mat("M_Felt_PantsEdge25D", "#504A43", rough=0.90, sheen=0.50, ao_str=0.36, bump=0.30),
        "hair": make_felt_mat("M_Felt_HairEspresso25D", "#2D1D14", rough=0.89, sheen=0.54, ao_str=0.58, bump=0.38),
        "hair_edge": make_felt_mat("M_Felt_HairEdge25D", "#473124", rough=0.89, sheen=0.50, ao_str=0.38, bump=0.32),
        "cheek": make_felt_mat("M_Felt_CheekRose25D", "#D57666", rough=0.92, sheen=0.60, ao_str=0.25, bump=0.26),
        "mouth_dark": make_felt_mat("M_Felt_MouthDark25D", "#3A171F", rough=0.93, sheen=0.25, ao_str=0.40, bump=0.20),
        "tongue": make_felt_mat("M_Felt_Tongue25D", "#DB6964", rough=0.85, sheen=0.30, ao_str=0.30, bump=0.18),
        "leather": make_felt_mat("M_Felt_Leather25D", "#583622", rough=0.68, sheen=0.28, ao_str=0.54, bump=0.30),
        "sole": make_felt_mat("M_Craft_Sole25D", "#2B231E", rough=0.84, sheen=0.16, ao_str=0.46, bump=0.34),
        "thread": make_felt_mat("M_Felt_Thread25D", "#F2E7CF", rough=0.86, sheen=0.64, ao_str=0.34, bump=0.24),
        "eye_white": make_glossy_eye_mat("M_Eye25D_White", "#F7F2E9", rough=0.14),
        "eye_iris": make_glossy_eye_mat("M_Eye25D_Iris", "#2B6E75", rough=0.03),
        "eye_ring": make_glossy_eye_mat("M_Eye25D_Amber", "#BE8639", rough=0.03),
        "eye_pupil": make_glossy_eye_mat("M_Eye25D_Pupil", "#0B0A10", rough=0.02),
        "eye_catch": make_glossy_eye_mat("M_Eye25D_Catch", "#FFFFFF", rough=0.01, emission=1.15),
        "brass": make_brass_mat("M_MetalCraft_25D"),
    }


# =============================================================================
# 2. Smooth 2D Vector Curve & Articulated Quad-Mesh Helpers
# =============================================================================

def rotate_pts_2d(pts: list, pivot_xz: tuple, deg: float) -> list:
    """Rotate 2D (x, z) points cleanly around an explicit local pivot (ZERO world-origin drift!)."""
    rad = math.radians(deg)
    ca, sa = math.cos(rad), math.sin(rad)
    px, pz = pivot_xz
    return [
        (px + (x - px) * ca - (z - pz) * sa, pz + (x - px) * sa + (z - pz) * ca)
        for (x, z) in pts
    ]


def catmull_rom_2d(ctrl_pts: list, closed: bool = True, samples_per_seg: int = 8) -> list:
    """Generate silky storybook smooth curves through 2D control points (ZERO jagged polygon corners!)."""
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


def squircle_2d(rx, rz, cx=0.0, cz=0.0, power=2.30, n=48):
    pts = []
    for i in range(n):
        a = 2.0 * math.pi * i / n
        ca, sa = math.cos(a), math.sin(a)
        x = cx + rx * math.copysign(abs(ca) ** (2.0 / power), ca)
        z = cz + rz * math.copysign(abs(sa) ** (2.0 / power), sa)
        # Cute subtle warm storybook cheek fullness in lower half
        if sa < 0:
            x *= (1.0 + 0.045 * abs(sa) * (1.0 - abs(sa)))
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
    """Build a crisp thick 2.5D felt/cardstock cutout slab in XZ plane at exact Y depth."""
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

    wn = obj.modifiers.new("WeightedNormal", "WEIGHTED_NORMAL")
    wn.mode = "FACE_AREA"
    wn.weight = 100

    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def make_articulated_sleeve_mesh(
    name: str,
    sh_xz: tuple,
    el_xz: tuple,
    wr_xz: tuple,
    r_sh: float,
    r_el: float,
    r_wr: float,
    y_center: float,
    thickness: float,
    bevel_w: float,
    mat_face,
    mat_rim,
    col_name: str,
):
    """Build ONE seamless, dense quad-grid 2.5D felt sleeve (Shoulder -> Elbow -> Wrist) that bends smoothly with ZERO elbow cut!

    Note: Armature modifier will be inserted at index 0 (BEFORE Solidify & Bevel) so the deformed sleeve keeps
    uniform thickness and smooth beveled felt edges at ANY elbow bend angle (0..120 deg)!
    """
    p_sh = Vector((sh_xz[0], sh_xz[1]))
    p_el = Vector((el_xz[0], el_xz[1]))
    p_wr = Vector((wr_xz[0], wr_xz[1]))

    d1 = (p_el - p_sh).normalized()
    d2 = (p_wr - p_el).normalized()
    l1 = (p_el - p_sh).length
    l2 = (p_wr - p_el).length

    # Sample centerline stations with dense joint loops right across elbow!
    # Start slightly behind shoulder center with rounded shoulder cap fan, then dense strips along upper & forearm
    stations = []  # list of (center_2d, half_width, normal_2d, t_joint_param)
    # t_joint_param: 0.0 = shoulder, 0.5 = exact elbow center, 1.0 = wrist

    # Rounded shoulder cap (4 rings smoothly widening from tip to full r_sh)
    n1 = Vector((-d1.y, d1.x))
    for k in range(5):
        ang = (k / 4.0) * math.pi * 0.5  # 0 (back tip) -> pi/2 (shoulder center)
        c = p_sh - d1 * (r_sh * math.cos(ang))
        w = max(0.004, r_sh * math.sin(ang))
        stations.append((c, w, n1, 0.0))

    # Upper arm body (16 rings for buttery smooth curved felt bending!)
    for k in range(1, 17):
        u = k / 16.0
        c = p_sh.lerp(p_el, u)
        w = r_sh * (1.0 - u) + r_el * u
        n_dir = n1.lerp(Vector((-d2.y, d2.x)), smoothstep(0.60, 1.0, u)).normalized()
        stations.append((c, w, n_dir, u * 0.5))

    # Forearm body (16 rings smoothly tapering to wrist inside rolled cuff!)
    n2 = Vector((-d2.y, d2.x))
    for k in range(1, 17):
        u = k / 16.0
        c = p_el.lerp(p_wr, u)
        w = r_el * (1.0 - u) + r_wr * u
        n_dir = n1.lerp(n2, smoothstep(0.0, 0.40, u) * 0.5 + 0.5).normalized()
        stations.append((c, w, n_dir, 0.5 + u * 0.5))

    bm = bmesh.new()
    # 5 columns across sleeve width (for smooth transverse curvature & clean volume preservation!)
    u_cols = (-1.0, -0.5, 0.0, 0.5, 1.0)
    grid = []
    v_t_params = []

    for c, hw, nrm, t_param in stations:
        row = []
        for uc in u_cols:
            pt = c + nrm * (uc * hw)
            # Subtle 2.5D pillow crown along centerline
            py = y_center + 0.0025 * (uc * uc)
            v = bm.verts.new((pt.x, py, pt.y))
            row.append(v)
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

    # Solidify & Bevel will evaluate AFTER Armature (we move Armature to top during binding!)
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
        bv.segments = 2
        bv.limit_method = "ANGLE"
        bv.angle_limit = math.radians(30.0)

    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj, v_t_params


def make_articulated_leg_mesh(
    name: str,
    hip_xz: tuple,
    knee_xz: tuple,
    ankle_xz: tuple,
    r_hip: float,
    r_knee: float,
    r_ankle: float,
    y_center: float,
    thickness: float,
    bevel_w: float,
    mat_face,
    mat_rim,
    col_name: str,
):
    """Build ONE seamless, dense quad-grid 2.5D felt pant leg (Hip -> Knee -> Ankle) with ZERO knee cut line!"""
    return make_articulated_sleeve_mesh(
        name, hip_xz, knee_xz, ankle_xz, r_hip, r_knee, r_ankle, y_center, thickness, bevel_w, mat_face, mat_rim, col_name
    )


def make_25d_stitches(name: str, pts_xz: list, y_surface: float, mat_thread, col_name: str, dash=0.016, gap=0.013, rad=0.0028):
    """Build real 3D arched stitches resting flush on the front face (y_surface) of a 2.5D felt layer."""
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
                return (
                    pts_xz[i][0] + (pts_xz[i + 1][0] - pts_xz[i][0]) * f,
                    pts_xz[i][1] + (pts_xz[i + 1][1] - pts_xz[i][1]) * f,
                )
        return pts_xz[-1]

    bm = bmesh.new()
    d = gap * 0.4
    while d + dash <= tot - gap * 0.2:
        p0 = samp(d)
        pm = samp(d + dash * 0.5)
        p1 = samp(d + dash)
        v0 = Vector((p0[0], y_surface + 0.001, p0[1]))
        vm = Vector((pm[0], y_surface - 0.0040, pm[1]))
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
    """3D beveled brass button with crossed X-stitch thread seated cleanly on front surface cy."""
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
    hr = radius * 0.44
    for p0, p1 in (
        (Vector((cx - hr, cy - 0.0042, cz - hr)), Vector((cx + hr, cy - 0.0042, cz + hr))),
        (Vector((cx - hr, cy - 0.0042, cz + hr)), Vector((cx + hr, cy - 0.0042, cz - hr))),
    ):
        v = p1 - p0
        xf_t = v.to_track_quat("Z", "Y").to_matrix().to_4x4()
        xf_t.translation = (p0 + p1) * 0.5
        bmesh.ops.create_cone(bm_t, cap_ends=True, cap_tris=False, segments=8, radius1=radius * 0.13, radius2=radius * 0.13, depth=v.length, matrix=xf_t)
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    tm = bpy.data.meshes.new(f"{name}_XMesh")
    bm_t.to_mesh(tm)
    bm_t.free()
    thr = bpy.data.objects.new(f"{name}_Thread", tm)
    thr.data.materials.append(mat_thread)
    set_smooth(thr)
    link_exclusively(thr, col_name)
    return btn, thr


# =============================================================================
# 3. Build 2.5D Layered Character Parts (Clean Symmetric Depth Ladder!)
# =============================================================================

# Clean symmetric Y-plane ladder (Back +Y -> Front -Y):
# Arms are now SYMMETRICALLY tucked right behind the jacket shoulder edge (Y_ARM = -0.004)
# so left & right arms feel 100% cohesive, balanced, and grounded into the coat armholes!
Y_BACKPACK = +0.056
Y_HAIR_BACK = +0.022
Y_LEGS = +0.010
Y_CORE = 0.000
Y_ARM = -0.004        # Symmetric arm depth tucked cleanly into coat shoulder socket!
Y_COAT = -0.018
Y_POCKET = -0.029
Y_SCARF = -0.036
Y_FACE_BASE = -0.016
Y_HAIR_FRONT = -0.026
Y_HAT = -0.032

HEAD_CZ = 1.145  # Standing height ~1.48m (beret top), Head height 0.45m -> ~2.8H storybook proportions!


def build_25d_character(mats: dict) -> dict:
    parts = {
        "head": [], "neck": [], "torso": [], "pelvis": [],
        "arm_u_L": [], "arm_f_L": [], "hand_L": [],
        "arm_u_R": [], "arm_f_R": [], "hand_R": [],
        "thigh_L": [], "shin_L": [], "foot_L": [],
        "thigh_R": [], "shin_R": [], "foot_R": [],
        "scarf_tail": [], "backpack": [],
        "deform_limbs": [],  # list of (obj, t_params, upper_bone, lower_bone) for smooth joint bending!
        "expressions": {},
    }

    # --- 1. ACCESSORIES_BACKPACK (Rear-most layer Y = +0.056m -> peeks cleanly in 3/4 view!) ---
    bp_body = make_25d_cutout(
        "BP25_Body", rounded_rect_2d(0.32, 0.34, 0.075, 0.0, 0.67), Y_BACKPACK, 0.028, 0.006, mats["burgundy"], mats["burgundy_edge"], "Accessories_Backpack"
    )
    bp_flap = make_25d_cutout(
        "BP25_Flap", rounded_rect_2d(0.33, 0.13, 0.045, 0.0, 0.78), Y_BACKPACK + 0.016, 0.014, 0.004, mats["burgundy"], mats["burgundy_edge"], "Accessories_Backpack"
    )
    bp_scroll = make_25d_cutout(
        "BP25_Scroll", rounded_rect_2d(0.35, 0.072, 0.034, 0.0, 0.865), Y_BACKPACK + 0.004, 0.022, 0.006, mats["edge"], mats["shirt"], "Accessories_Backpack"
    )
    bp_ties = [
        make_25d_cutout(f"BP25_Tie_{s}", rounded_rect_2d(0.026, 0.086, 0.008, sx * 0.09, 0.865), Y_BACKPACK + 0.004, 0.026, 0.003, mats["scarf"], mats["scarf_edge"], "Accessories_Backpack")
        for s, sx in (("L", -1.0), ("R", 1.0))
    ]
    parts["backpack"].extend([bp_body, bp_flap, bp_scroll, *bp_ties])

    # --- 2. OUTFIT_LOWER: Curved Pelvis Yoke + Seamless Articulated Pant Legs + Cozy Ribbed Socks + Craft Boots ---
    # Softly contoured hip/pelvis yoke (curved bottom arch instead of boxy rectangle!)
    pelvis_ctrl = [
        (-0.175, 0.56), (0.0, 0.565), (0.175, 0.56),
        (0.182, 0.44), (0.145, 0.40), (0.045, 0.405),
        (0.0, 0.430), (-0.045, 0.405), (-0.145, 0.40), (-0.182, 0.44),
    ]
    pelvis_pad = make_25d_cutout(
        "Trousers25_Pelvis", catmull_rom_2d(pelvis_ctrl, True, 6), Y_LEGS - 0.001, 0.020, 0.0045, mats["pants"], mats["pants_edge"], "Outfit_Lower"
    )
    parts["pelvis"].append(pelvis_pad)

    for side, sx in (("L", -1.0), ("R", 1.0)):
        hip = (sx * 0.104, 0.460)
        knee = (sx * 0.108, 0.305)
        ankle = (sx * 0.110, 0.155)

        # ONE seamless articulated felt pant leg (Hip -> Knee -> Ankle) — ZERO knee seam crack!
        leg_obj, leg_t = make_articulated_leg_mesh(
            f"Leg25_{side}", hip, knee, ankle, 0.070, 0.056, 0.048, Y_LEGS, 0.017, 0.004, mats["pants"], mats["pants_edge"], "Outfit_Lower"
        )
        parts["deform_limbs"].append((leg_obj, leg_t, f"Thigh_{side}", f"Shin_{side}"))

        # Rolled trouser hem cuff seated cleanly at ankle
        cuff = make_25d_cutout(
            f"ShinCuff25_{side}", rounded_rect_2d(0.116, 0.036, 0.012, ankle[0], ankle[1] + 0.012), Y_LEGS - 0.005, 0.020, 0.0035, mats["pants"], mats["pants_edge"], "Outfit_Lower"
        )
        # Cozy ribbed cream wool sock solidly bridging trouser cuff -> boot collar (ZERO see-through ankle gap!)
        sock = make_25d_cutout(
            f"AnkleSock25_{side}", rounded_rect_2d(0.092, 0.072, 0.014, ankle[0], 0.132), Y_LEGS + 0.002, 0.018, 0.004, mats["sock"], mats["edge"], "Outfit_Lower"
        )
        # Tiny warm mustard stripe knit band on sock for authentic craft charm
        sock_band = make_25d_cutout(
            f"AnkleSockBand25_{side}", rounded_rect_2d(0.095, 0.013, 0.004, ankle[0], 0.144), Y_LEGS - 0.001, 0.020, 0.002, mats["scarf"], mats["scarf_edge"], "Outfit_Lower"
        )
        parts[f"shin_{side}"].extend([cuff, sock, sock_band])

        # Layered Sculpted Rounded Craft Boot (Thick Crepe Sole + Rounded Leather Upper + Cream Collar + 3D Laces!)
        bx = ankle[0] + sx * 0.010
        sole = make_25d_cutout(
            f"BootSole25_{side}", rounded_rect_2d(0.158, 0.032, 0.014, bx, 0.016), Y_LEGS - 0.002, 0.030, 0.005, mats["sole"], mats["sole"], "Outfit_Lower"
        )
        boot_ctrl = [
            (bx - 0.068, 0.026), (bx + 0.068, 0.026),
            (bx + 0.074, 0.062), (bx + 0.056, 0.114),
            (bx - 0.056, 0.114), (bx - 0.074, 0.062),
        ]
        boot_body = make_25d_cutout(
            f"BootBody25_{side}", catmull_rom_2d(boot_ctrl, True, 5), Y_LEGS - 0.002, 0.026, 0.0055, mats["leather"], mats["leather"], "Outfit_Lower"
        )
        boot_col = make_25d_cutout(
            f"BootCollar25_{side}", rounded_rect_2d(0.124, 0.028, 0.012, bx, 0.116), Y_LEGS - 0.004, 0.028, 0.005, mats["shirt"], mats["edge"], "Outfit_Lower"
        )
        laces = make_25d_stitches(
            f"BootLaces25_{side}",
            [(bx - 0.030, 0.064), (bx + 0.030, 0.074), (bx - 0.028, 0.086), (bx + 0.028, 0.096)],
            Y_LEGS - 0.016,
            mats["thread"],
            "Outfit_Lower",
            dash=0.056,
            gap=0.006,
            rad=0.0036,
        )
        parts[f"foot_{side}"].extend([sole, boot_body, boot_col])
        if laces:
            parts[f"foot_{side}"].append(laces)

    # --- 3. BODY_BASE & OUTFIT_UPPER: Solid Seamless Neck, Inner Shirt, Tailored Felt Coat, Pockets, Buttons, Stitches & Scarf ---
    # Solid sculpted cardstock neck tucked cleanly BEHIND chin bow (ZERO chin bleed-through!) & inside scarf collar!
    neck = make_25d_cutout(
        "Neck25", rounded_rect_2d(0.104, 0.128, 0.036, 0.0, 0.892), Y_CORE + 0.019, 0.016, 0.004, mats["skin"], mats["skin"], "Body_Base"
    )
    parts["neck"].append(neck)

    shirt_pts = catmull_rom_2d([
        (-0.180, 0.46), (0.180, 0.46), (0.165, 0.845), (0.085, 0.878), (-0.085, 0.878), (-0.165, 0.845)
    ], True, 5)
    shirt = make_25d_cutout("Shirt25_Core", shirt_pts, Y_CORE, 0.018, 0.004, mats["shirt"], mats["edge"], "Body_Base")
    for side, sx in (("L", -1.0), ("R", 1.0)):
        c_pts = [(sx * 0.012, 0.862), (sx * 0.092, 0.872), (sx * 0.072, 0.812), (sx * 0.016, 0.832)]
        col_flap = make_25d_cutout(f"ShirtCollar25_{side}", c_pts, Y_CORE - 0.011, 0.005, 0.0018, mats["shirt"], mats["edge"], "Outfit_Upper")
        parts["torso"].append(col_flap)
    parts["torso"].append(shirt)

    # Open Tailored Olive Felt Coat (smooth curved shoulder slope framing the symmetric armholes!)
    for side, sx in (("L", -1.0), ("R", 1.0)):
        c_ctrl = [
            (sx * 0.046, 0.435), (sx * 0.222, 0.440), (sx * 0.214, 0.640),
            (sx * 0.194, 0.838), (sx * 0.080, 0.875), (sx * 0.052, 0.720),
        ]
        if sx < 0:
            c_ctrl = list(reversed(c_ctrl))
        panel = make_25d_cutout(f"CoatPanel25_{side}", catmull_rom_2d(c_ctrl, True, 4), Y_COAT, 0.013, 0.0034, mats["coat"], mats["coat_edge"], "Outfit_Upper")
        parts["torso"].append(panel)

        # Folded Coat Lapel
        lp_pts = [(sx * 0.054, 0.710), (sx * 0.082, 0.872), (sx * 0.144, 0.836), (sx * 0.122, 0.754)]
        if sx < 0:
            lp_pts = list(reversed(lp_pts))
        lapel = make_25d_cutout(f"CoatLapel25_{side}", lp_pts, Y_COAT - 0.008, 0.006, 0.0020, mats["coat"], mats["coat_edge"], "Outfit_Upper")
        parts["torso"].append(lapel)

        # Leather backpack shoulder strap seated cleanly inside shoulder line (ZERO arm clipping!)
        st_pts = [(sx * 0.144, 0.862), (sx * 0.172, 0.852), (sx * 0.184, 0.680), (sx * 0.158, 0.678)]
        if sx < 0:
            st_pts = list(reversed(st_pts))
        bstrap = make_25d_cutout(f"BP25_Strap_{side}", st_pts, Y_COAT - 0.007, 0.006, 0.0018, mats["leather"], mats["leather"], "Accessories_Backpack")
        parts["torso"].append(bstrap)

        # Conformal Patch Pocket + Flap + Brass Button + 3D Running Stitches
        px_c = sx * 0.144
        pk = make_25d_cutout(f"Pocket25_{side}", rounded_rect_2d(0.112, 0.102, 0.016, px_c, 0.535), Y_POCKET, 0.007, 0.0022, mats["coat"], mats["coat_edge"], "Outfit_Upper")
        fl = make_25d_cutout(f"PocketFlap25_{side}", rounded_rect_2d(0.120, 0.036, 0.010, px_c, 0.580), Y_POCKET - 0.005, 0.005, 0.0018, mats["coat"], mats["coat_edge"], "Outfit_Upper")
        pbtn = make_25d_button(f"PocketBtn25_{side}", px_c, Y_POCKET - 0.009, 0.576, 0.009, mats["brass"], mats["thread"], "Outfit_Upper")
        pst = make_25d_stitches(
            f"PocketStitch25_{side}",
            [(px_c - 0.042, 0.560), (px_c - 0.042, 0.496), (px_c + 0.042, 0.496), (px_c + 0.042, 0.560)],
            Y_POCKET - 0.004,
            mats["thread"],
            "Outfit_Upper",
            dash=0.012,
            gap=0.010,
            rad=0.0022,
        )
        parts["torso"].extend([pk, fl, *pbtn])
        if pst:
            parts["torso"].append(pst)

        cst = make_25d_stitches(
            f"CoatStitch25_{side}",
            [(sx * 0.068, 0.836), (sx * 0.066, 0.456), (sx * 0.204, 0.456)],
            Y_COAT - 0.006,
            mats["thread"],
            "Outfit_Upper",
            dash=0.016,
            gap=0.012,
            rad=0.0025,
        )
        if cst:
            parts["torso"].append(cst)

    # 3 Sculpted X-Stitched Brass Coat Buttons along right placket
    for idx, bz in enumerate((0.680, 0.580, 0.488)):
        parts["torso"].extend(make_25d_button(f"CoatBtn25_{idx}", 0.086, Y_COAT - 0.009, bz, 0.0155, mats["brass"], mats["thread"], "Outfit_Upper"))

    # Plump Mustard Felt Scarf Collar hugging neck & chin snugly + Knot + Brass Scarf Pin + Draped Fringed Tail!
    sc_col = make_25d_cutout("Scarf25_Collar", rounded_rect_2d(0.280, 0.082, 0.038, 0.0, 0.888), Y_SCARF, 0.022, 0.0065, mats["scarf"], mats["scarf_edge"], "Outfit_Upper")
    sc_knot = make_25d_cutout("Scarf25_Knot", rounded_rect_2d(0.084, 0.072, 0.028, -0.068, 0.868), Y_SCARF - 0.009, 0.018, 0.0055, mats["scarf"], mats["scarf_edge"], "Outfit_Upper")
    sc_pin = make_25d_button("Scarf25_Pin", -0.068, Y_SCARF - 0.019, 0.868, 0.012, mats["brass"], mats["thread"], "Outfit_Upper")
    parts["torso"].extend([sc_col, sc_knot, *sc_pin])

    tail_pts = [(-0.095, 0.862), (-0.034, 0.862), (-0.038, 0.620), (-0.116, 0.620)]
    sc_tail = make_25d_cutout("Scarf25_Tail", tail_pts, Y_SCARF - 0.003, 0.009, 0.0026, mats["scarf"], mats["scarf_edge"], "Outfit_Upper")
    parts["scarf_tail"].append(sc_tail)
    for fi in range(5):
        fx = -0.108 + fi * 0.016
        fr = make_25d_cutout(f"Scarf25_Fringe_{fi}", rounded_rect_2d(0.009, 0.032, 0.003, fx, 0.608), Y_SCARF - 0.003, 0.006, 0.0015, mats["scarf"], mats["scarf_edge"], "Outfit_Upper")
        parts["scarf_tail"].append(fr)
    for sid, x_top, x_bot in (("L", -0.084, -0.102), ("R", -0.045, -0.050)):
        sst = make_25d_stitches(f"ScarfStitch25_{sid}", [(x_top, 0.840), (x_bot, 0.632)], Y_SCARF - 0.008, mats["thread"], "Outfit_Upper", dash=0.013, gap=0.011, rad=0.0021)
        if sst:
            parts["scarf_tail"].append(sst)

    # --- 4. SEAMLESS ARTICULATED ARMS (Symmetric Depth, Continuous Quad-Mesh Felt Sleeves, Solid Tucked Hands!) ---
    for side, sx in (("L", -1.0), ("R", 1.0)):
        sh = (sx * 0.172, 0.808)   # Seated cleanly inside curved jacket armhole!
        el = (sx * 0.278, 0.668)   # Exact elbow bend pivot
        wr = (sx * 0.348, 0.538)   # Exact wrist pivot inside rolled sleeve cuff

        # ONE continuous seamless olive felt sleeve (Shoulder -> Elbow -> Wrist) — ZERO elbow seam line!
        slv_obj, slv_t = make_articulated_sleeve_mesh(
            f"Sleeve25_{side}", sh, el, wr, 0.058, 0.048, 0.041, Y_ARM, 0.016, 0.004, mats["coat"], mats["coat_edge"], "Outfit_Upper"
        )
        parts["deform_limbs"].append((slv_obj, slv_t, f"UpperArm_{side}", f"Forearm_{side}"))

        # Forearm direction for clean rolled cuff & anatomically oriented hand!
        dir_xz = Vector((wr[0] - el[0], wr[1] - el[1])).normalized()
        cuff_ang = math.degrees(math.atan2(dir_xz.y, dir_xz.x)) + 90.0

        # Thick rolled felt cuff wrapping right over wrist end (with tiny brass sleeve cuff button!)
        cx_w, cz_w = wr[0] - dir_xz.x * 0.006, wr[1] - dir_xz.y * 0.006
        cuff_pts = rotate_pts_2d(rounded_rect_2d(0.096, 0.034, 0.012, cx_w, cz_w), (cx_w, cz_w), cuff_ang)
        cuff = make_25d_cutout(f"ArmCuff25_{side}", cuff_pts, Y_ARM - 0.004, 0.020, 0.004, mats["coat_edge"], mats["coat_edge"], "Outfit_Upper")
        # Small brass craft button on outer side of sleeve cuff
        out_n = Vector((dir_xz.y * sx, -dir_xz.x * sx)).normalized()
        cbtn_x, cbtn_z = cx_w + out_n.x * 0.024, cz_w + out_n.y * 0.024
        cbtn = make_25d_button(f"CuffBtn25_{side}", cbtn_x, Y_ARM - 0.015, cbtn_z, 0.0075, mats["brass"], mats["thread"], "Outfit_Upper")
        parts[f"arm_f_{side}"].extend([cuff, *cbtn])

        # Plump appealing storybook hand whose wrist stem tucks 1.8cm SOLIDLY INSIDE the cuff (ZERO gap!)
        # Local coordinates: +Z points along forearm toward fingertips, +X points outward, -X (inward*sx) is thumb side!
        # Let's define local hand pointing along -Z (downward along arm) with inward thumb on -sx side:
        ms = -sx  # Mirror sign (+1 for Left, -1 for Right): thumb always faces INWARD/UPWARD toward face with ZERO self-intersection!
        hand_ctrl = [
            (-0.024 * ms,  0.020),  # wrist base thumb-side tucked solidly INSIDE rolled cuff!
            ( 0.024 * ms,  0.020),  # wrist base outer-side
            ( 0.030 * ms, -0.012),  # outer palm heel
            ( 0.041 * ms, -0.052),  # outer mitten curve
            ( 0.020 * ms, -0.088),  # rounded fingertip outer
            (-0.008 * ms, -0.091),  # rounded fingertip tip
            (-0.031 * ms, -0.068),  # fingertip inner side
            (-0.033 * ms, -0.042),  # crisp thumb web notch
            (-0.056 * ms, -0.034),  # cute protruding rounded thumb tip!
            (-0.052 * ms, -0.014),  # thumb upper ridge
            (-0.030 * ms, -0.002),  # wrist thumb side
        ]
        if ms < 0:
            hand_ctrl = list(reversed(hand_ctrl))
        smooth_hand = catmull_rom_2d(hand_ctrl, True, 5)
        # Rotate so local -Z aligns with dir_xz (forearm direction) centered at wrist (wr)
        h_rot_deg = math.degrees(math.atan2(dir_xz.y, dir_xz.x)) + 90.0
        h_pts = rotate_pts_2d([(wr[0] + lx, wr[1] + lz) for (lx, lz) in smooth_hand], wr, h_rot_deg)
        hand = make_25d_cutout(f"Hand25_{side}", h_pts, Y_ARM + 0.001, 0.016, 0.0045, mats["skin"], mats["edge"], "Body_Base")
        parts[f"hand_{side}"].append(hand)

    # --- 5. HEAD BASE, SCULPTED EARS, SILKY CURVED HAIR & PROPERLY FITTED BERET! ---
    head_base = make_25d_cutout(
        "Head25_Base", squircle_2d(0.252, 0.226, 0.0, HEAD_CZ), Y_CORE, 0.024, 0.006, mats["skin"], mats["edge"], "Body_Base", curve_bow_y=0.014
    )
    parts["head"].append(head_base)

    # Soft sculpted ears with warm recessed inner-ear fold shadow (tucked comfortably behind cheeks!)
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ex = sx * 0.246
        ez = HEAD_CZ - 0.010
        ear = make_25d_cutout(
            f"Ear25_{side}", ellipse_2d(0.050, 0.060, ex, ez, 26), Y_CORE + 0.006, 0.014, 0.0045, mats["skin"], mats["edge"], "Body_Base"
        )
        ear_in = make_25d_cutout(
            f"EarInner25_{side}", ellipse_2d(0.026, 0.034, ex - sx * 0.004, ez - 0.002, 20), Y_CORE - 0.002, 0.004, 0.0015, mats["skin_inner"], mats["skin_inner"], "Body_Base"
        )
        parts["head"].extend([ear, ear_in])

    # Cohesive Back Hair Cap framing ears & crown smoothly (dark espresso rim — zero harsh white hair cracks!)
    back_hair = make_25d_cutout(
        "Hair25_Back", squircle_2d(0.272, 0.242, 0.0, HEAD_CZ + 0.020), Y_HAIR_BACK, 0.016, 0.0045, mats["hair"], mats["hair_edge"], "Hair_Slots"
    )
    parts["head"].append(back_hair)

    # Soft curved sideburns hugging temples cleanly above ears
    for side, sx in (("L", -1.0), ("R", 1.0)):
        sb_ctrl = [
            (sx * 0.254, HEAD_CZ + 0.032),
            (sx * 0.246, HEAD_CZ + 0.140),
            (sx * 0.195, HEAD_CZ + 0.195),
            (sx * 0.175, HEAD_CZ + 0.125),
            (sx * 0.214, HEAD_CZ + 0.048),
        ]
        if sx < 0:
            sb_ctrl = list(reversed(sb_ctrl))
        sb = make_25d_cutout(f"Hair25_Side_{side}", catmull_rom_2d(sb_ctrl, True, 6), Y_HAIR_FRONT + 0.003, 0.010, 0.003, mats["hair"], mats["hair_edge"], "Hair_Slots")
        parts["head"].append(sb)

    # ONE Silky Sweeping Storybook Felt Fringe + ONE Soft Overlapping Swoop Tuft (ZERO sharp origami shards!)
    fringe_main_ctrl = [
        (-0.242, HEAD_CZ + 0.110),
        (-0.228, HEAD_CZ + 0.198),
        (-0.105, HEAD_CZ + 0.242),
        ( 0.045, HEAD_CZ + 0.244),
        ( 0.195, HEAD_CZ + 0.210),
        ( 0.244, HEAD_CZ + 0.118),
        ( 0.188, HEAD_CZ + 0.145),
        ( 0.115, HEAD_CZ + 0.118),
        ( 0.048, HEAD_CZ + 0.150),
        (-0.032, HEAD_CZ + 0.112),
        (-0.118, HEAD_CZ + 0.148),
        (-0.188, HEAD_CZ + 0.125),
    ]
    fringe_main = make_25d_cutout(
        "Hair25_FringeMain", catmull_rom_2d(fringe_main_ctrl, True, 6), Y_HAIR_FRONT, 0.011, 0.0032, mats["hair"], mats["hair_edge"], "Hair_Slots"
    )
    fringe_swoop_ctrl = [
        (-0.115, HEAD_CZ + 0.210),
        (-0.010, HEAD_CZ + 0.236),
        ( 0.115, HEAD_CZ + 0.208),
        ( 0.068, HEAD_CZ + 0.148),
        (-0.015, HEAD_CZ + 0.172),
        (-0.082, HEAD_CZ + 0.154),
    ]
    fringe_swoop = make_25d_cutout(
        "Hair25_FringeSwoop", catmull_rom_2d(fringe_swoop_ctrl, True, 6), Y_HAIR_FRONT - 0.007, 0.008, 0.0024, mats["hair"], mats["hair_edge"], "Hair_Slots"
    )
    parts["head"].extend([fringe_main, fringe_swoop])

    # --- PROPERLY SEATED STORYBOOK FELT BERET (Centered on Crown Pivot — ZERO World-Origin Drift!) ---
    # Rotated strictly around crown pivot (0.0, HEAD_CZ + 0.190) by a charming -6.5 deg jaunty angle!
    hat_pivot = (0.0, HEAD_CZ + 0.190)
    hat_tilt = -6.5

    # 1. Plump, softly draped artist felt beret dome hugging symmetrically across the entire crown (subtle artisan slouch on left!)
    beret_dome_ctrl = [
        (-0.236, HEAD_CZ + 0.172),  # left base tucked tightly behind fitted band
        (-0.304, HEAD_CZ + 0.238),  # soft artisan beret drape on left
        (-0.244, HEAD_CZ + 0.322),  # plump upper left curve
        (-0.068, HEAD_CZ + 0.354),  # high warm crown dome
        ( 0.098, HEAD_CZ + 0.342),  # smooth right crown dome
        ( 0.242, HEAD_CZ + 0.288),  # right upper slope
        ( 0.270, HEAD_CZ + 0.218),  # right beret curve
        ( 0.230, HEAD_CZ + 0.172),  # right base tucked tightly behind fitted band!
        ( 0.000, HEAD_CZ + 0.165),  # bottom inner seating arch
    ]
    beret_dome_pts = rotate_pts_2d(catmull_rom_2d(beret_dome_ctrl, True, 8), hat_pivot, hat_tilt)
    beret_dome = make_25d_cutout(
        "Hat25_Beret", beret_dome_pts, Y_HAT + 0.004, 0.034, 0.0085, mats["burgundy"], mats["burgundy_edge"], "Hat_Slots", curve_bow_y=0.010
    )

    # 2. Snug Fitted Ribbed Felt Headband hugging seamlessly along the hair crown from temple to temple!
    band_top = [
        (-0.236, HEAD_CZ + 0.192), (-0.120, HEAD_CZ + 0.216), (0.0, HEAD_CZ + 0.222),
        ( 0.120, HEAD_CZ + 0.216), ( 0.236, HEAD_CZ + 0.192),
    ]
    band_bot = [
        ( 0.232, HEAD_CZ + 0.154), ( 0.116, HEAD_CZ + 0.176), (0.0, HEAD_CZ + 0.182),
        (-0.116, HEAD_CZ + 0.176), (-0.232, HEAD_CZ + 0.154),
    ]
    band_pts = rotate_pts_2d(catmull_rom_2d(band_top + band_bot, True, 6), hat_pivot, hat_tilt)
    beret_band = make_25d_cutout(
        "Hat25_Band", band_pts, Y_HAT - 0.007, 0.022, 0.005, mats["burgundy_band"], mats["burgundy_edge"], "Hat_Slots"
    )

    # 3. Cute sculpted felt beret top stem/nub perched naturally at the crown peak!
    stem_ctrl = [
        (-0.016, HEAD_CZ + 0.342), (-0.014, HEAD_CZ + 0.382), (0.008, HEAD_CZ + 0.392),
        ( 0.024, HEAD_CZ + 0.380), ( 0.016, HEAD_CZ + 0.342),
    ]
    stem_pts = rotate_pts_2d(catmull_rom_2d(stem_ctrl, True, 5), hat_pivot, hat_tilt)
    beret_stem = make_25d_cutout(
        "Hat25_Stem", stem_pts, Y_HAT + 0.006, 0.016, 0.004, mats["burgundy_band"], mats["burgundy_edge"], "Hat_Slots"
    )

    # 4. Crisp 3D Arched Cream Running Stitches following the exact fitted headband curve + tiny brass pin accent!
    st_curve = rotate_pts_2d(
        catmull_rom_2d([(-0.208, HEAD_CZ + 0.176), (-0.102, HEAD_CZ + 0.196), (0.0, HEAD_CZ + 0.202), (0.102, HEAD_CZ + 0.196), (0.208, HEAD_CZ + 0.176)], False, 6),
        hat_pivot,
        hat_tilt,
    )
    hat_st = make_25d_stitches("Hat25_Stitches", st_curve, Y_HAT - 0.019, mats["thread"], "Hat_Slots", dash=0.015, gap=0.012, rad=0.0024)
    pin_pos = rotate_pts_2d([(0.160, HEAD_CZ + 0.196)], hat_pivot, hat_tilt)[0]
    hat_pin = make_25d_button("Hat25_BrassPin", pin_pos[0], Y_HAT - 0.021, pin_pos[1], 0.012, mats["brass"], mats["thread"], "Hat_Slots")
    parts["head"].extend([beret_dome, beret_band, beret_stem, *hat_pin])
    if hat_st:
        parts["head"].append(hat_st)

    # Permanent Facial Anchors: Sculpted Rosy Felt Cheeks + Cute Beveled Rounded Nose
    for side, sx in (("L", -1.0), ("R", 1.0)):
        chk = make_25d_cutout(f"Cheek25_{side}", ellipse_2d(0.048, 0.029, sx * 0.135, HEAD_CZ - 0.056, 22), Y_FACE_BASE - 0.002, 0.004, 0.0012, mats["cheek"], mats["cheek"], "Face_Rig")
        parts["head"].append(chk)
    nose_ctrl = [(0.0, HEAD_CZ - 0.004), (0.023, HEAD_CZ - 0.042), (0.0, HEAD_CZ - 0.050), (-0.023, HEAD_CZ - 0.042)]
    nose = make_25d_cutout(
        "Nose25", catmull_rom_2d(nose_ctrl, True, 4), Y_FACE_BASE - 0.010, 0.014, 0.0045, mats["nose"], mats["edge"], "Face_Rig"
    )
    parts["head"].append(nose)

    # --- 6. 6 SNAPPY STEPPED 2.5D EXPRESSION SETS (Neutral, Excited, Shocked, Talk_Open, Talk_Mid, Talk_Closed) ---
    expr_specs = {
        "Neutral": {
            "eye_rx": 0.048, "eye_rz": 0.055, "pupil_sc": 1.0, "lid_cut": 0.22,
            "brow_dz": 0.0, "brow_tilt": 4.0,
            "mouth_kind": "smile",
        },
        "Excited": {
            "eye_rx": 0.052, "eye_rz": 0.060, "pupil_sc": 1.12, "lid_cut": 0.0,
            "brow_dz": 0.016, "brow_tilt": 10.0,
            "mouth_kind": "big_smile",
        },
        "Shocked": {
            "eye_rx": 0.057, "eye_rz": 0.066, "pupil_sc": 0.68, "lid_cut": 0.0,
            "brow_dz": 0.024, "brow_tilt": 14.0,
            "mouth_kind": "shock_o",
        },
        "Talk_Open": {
            "eye_rx": 0.050, "eye_rz": 0.057, "pupil_sc": 1.04, "lid_cut": 0.12,
            "brow_dz": 0.008, "brow_tilt": 6.0,
            "mouth_kind": "talk_open",
        },
        "Talk_Mid": {
            "eye_rx": 0.050, "eye_rz": 0.057, "pupil_sc": 1.02, "lid_cut": 0.15,
            "brow_dz": 0.005, "brow_tilt": 5.0,
            "mouth_kind": "talk_mid",
        },
        "Talk_Closed": {
            "eye_rx": 0.048, "eye_rz": 0.054, "pupil_sc": 1.0, "lid_cut": 0.24,
            "brow_dz": 0.0, "brow_tilt": 3.0,
            "mouth_kind": "talk_closed",
        },
    }

    for ename, sp in expr_specs.items():
        e_objs = []
        ey_z = HEAD_CZ + 0.012
        for side, sx in (("L", -1.0), ("R", 1.0)):
            ex = sx * 0.088
            ew = make_25d_cutout(f"Expr_{ename}_EyeW_{side}", ellipse_2d(sp["eye_rx"], sp["eye_rz"], ex, ey_z, 26), Y_FACE_BASE - 0.005, 0.005, 0.0015, mats["eye_white"], mats["edge"], "Face_Rig")
            ir = make_25d_cutout(f"Expr_{ename}_Iris_{side}", ellipse_2d(0.033 * sp["pupil_sc"], 0.038 * sp["pupil_sc"], ex, ey_z, 22), Y_FACE_BASE - 0.008, 0.004, 0.0010, mats["eye_iris"], mats["eye_iris"], "Face_Rig")
            ar = make_25d_cutout(f"Expr_{ename}_Ring_{side}", ellipse_2d(0.023 * sp["pupil_sc"], 0.026 * sp["pupil_sc"], ex, ey_z, 18), Y_FACE_BASE - 0.0095, 0.003, 0.0008, mats["eye_ring"], mats["eye_ring"], "Face_Rig")
            pu = make_25d_cutout(f"Expr_{ename}_Pupil_{side}", ellipse_2d(0.017 * sp["pupil_sc"], 0.020 * sp["pupil_sc"], ex, ey_z, 18), Y_FACE_BASE - 0.011, 0.003, 0.0008, mats["eye_pupil"], mats["eye_pupil"], "Face_Rig")
            c1 = make_25d_cutout(f"Expr_{ename}_C1_{side}", ellipse_2d(0.0095, 0.0095, ex - 0.011, ey_z + 0.014, 14), Y_FACE_BASE - 0.013, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig")
            c2 = make_25d_cutout(f"Expr_{ename}_C2_{side}", ellipse_2d(0.0045, 0.0045, ex + 0.010, ey_z - 0.011, 12), Y_FACE_BASE - 0.013, 0.0025, 0.0005, mats["eye_catch"], mats["eye_catch"], "Face_Rig")
            e_objs.extend([ew, ir, ar, pu, c1, c2])

            if sp["lid_cut"] > 0.05:
                lz = ey_z + sp["eye_rz"] * (1.0 - sp["lid_cut"])
                lash_ctrl = [
                    (ex - sp["eye_rx"] * 0.94, lz - 0.004), (ex, lz + 0.014), (ex + sp["eye_rx"] * 0.94, lz - 0.004),
                    (ex + sp["eye_rx"] * 0.86, lz - 0.012), (ex, lz + 0.003), (ex - sp["eye_rx"] * 0.86, lz - 0.012),
                ]
                lash = make_25d_cutout(
                    f"Expr_{ename}_Lash_{side}", catmull_rom_2d(lash_ctrl, True, 4), Y_FACE_BASE - 0.014, 0.004, 0.001, mats["hair"], mats["hair"], "Face_Rig"
                )
                e_objs.append(lash)

            # Smooth curved organic storybook felt eyebrow (dark espresso edge — ZERO jagged sharp corners!)
            bz = ey_z + 0.084 + sp["brow_dz"]
            b_local_ctrl = [(-0.048, -0.002), (-0.018, 0.012), (0.018, 0.012), (0.048, -0.002), (0.042, -0.013), (0.0, -0.003), (-0.042, -0.013)]
            b_pts = rotate_pts_2d([(ex + lx, bz + lz) for (lx, lz) in catmull_rom_2d(b_local_ctrl, True, 4)], (ex, bz), sx * sp["brow_tilt"])
            brow = make_25d_cutout(f"Expr_{ename}_Brow_{side}", b_pts, Y_FACE_BASE - 0.016, 0.008, 0.0024, mats["hair"], mats["hair_edge"], "Face_Rig")
            e_objs.append(brow)

        mz = HEAD_CZ - 0.110
        mk = sp["mouth_kind"]
        if mk == "smile":
            m_ctrl = [(-0.060, mz + 0.012), (0.0, mz - 0.008), (0.060, mz + 0.012), (0.054, mz - 0.004), (0.0, mz - 0.022), (-0.054, mz - 0.004)]
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Mouth", catmull_rom_2d(m_ctrl, True, 4), Y_FACE_BASE - 0.008, 0.006, 0.0018, mats["mouth_dark"], mats["mouth_dark"], "Face_Rig"))
        elif mk == "big_smile":
            m_ctrl = [(-0.076, mz + 0.018), (0.0, mz + 0.012), (0.076, mz + 0.018), (0.062, mz - 0.036), (0.0, mz - 0.052), (-0.062, mz - 0.036)]
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Mouth", catmull_rom_2d(m_ctrl, True, 4), Y_FACE_BASE - 0.008, 0.007, 0.002, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            tg = make_25d_cutout(f"Expr_{ename}_Tongue", ellipse_2d(0.036, 0.018, 0.0, mz - 0.034, 18), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig")
            th = make_25d_cutout(f"Expr_{ename}_Teeth", rounded_rect_2d(0.092, 0.018, 0.005, 0.0, mz + 0.006), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["eye_white"], mats["eye_white"], "Face_Rig")
            e_objs.extend([tg, th])
        elif mk == "shock_o":
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Mouth", ellipse_2d(0.044, 0.056, 0.0, mz - 0.010, 26), Y_FACE_BASE - 0.008, 0.008, 0.002, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Tongue", ellipse_2d(0.024, 0.015, 0.0, mz - 0.044, 16), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["tongue"], mats["tongue"], "Face_Rig"))
        elif mk == "talk_open":
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Mouth", ellipse_2d(0.054, 0.044, 0.0, mz - 0.008, 22), Y_FACE_BASE - 0.008, 0.007, 0.0018, mats["mouth_dark"], mats["edge"], "Face_Rig"))
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Teeth", rounded_rect_2d(0.070, 0.016, 0.004, 0.0, mz + 0.018), Y_FACE_BASE - 0.012, 0.004, 0.001, mats["eye_white"], mats["eye_white"], "Face_Rig"))
        elif mk == "talk_mid":
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Mouth", ellipse_2d(0.056, 0.022, 0.0, mz - 0.004, 20), Y_FACE_BASE - 0.008, 0.006, 0.0018, mats["mouth_dark"], mats["mouth_dark"], "Face_Rig"))
        else:  # talk_closed
            e_objs.append(make_25d_cutout(f"Expr_{ename}_Mouth", rounded_rect_2d(0.078, 0.014, 0.006, 0.0, mz - 0.002), Y_FACE_BASE - 0.008, 0.005, 0.0015, mats["mouth_dark"], mats["mouth_dark"], "Face_Rig"))

        hide = (ename != "Neutral")
        for o in e_objs:
            o.hide_render = hide
            o.hide_viewport = hide
        parts["expressions"][ename] = e_objs
        parts["head"].extend(e_objs)

    return parts


# =============================================================================
# 4. Full 3D Armature (`Rig_25D_Master`) with Smooth Deforming Sleeves & Legs!
# =============================================================================

def _move_modifier_first(obj, mod_name: str):
    """Ensure Armature evaluates BEFORE Solidify & Bevel so bent felt limbs keep uniform 2.5D thickness!"""
    try:
        idx = obj.modifiers.find(mod_name)
        if idx > 0:
            obj.modifiers.move(idx, 0)
    except Exception:
        pass


def bind_rigid_bone(obj, arm_obj, bone_name: str):
    if obj is None or obj.type != "MESH":
        return
    obj.parent = arm_obj
    vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
    idxs = [v.index for v in obj.data.vertices]
    if idxs:
        vg.add(idxs, 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True
    _move_modifier_first(obj, "Armature")


def bind_smooth_joint_limb(obj, t_params: list, arm_obj, upper_bone: str, lower_bone: str, blend_half_width: float = 0.14):
    """Smoothly blend vertex weights across the elbow/knee joint (t = 0.5) so 2.5D felt sleeves & pants bend cleanly!"""
    obj.parent = arm_obj
    vg_u = obj.vertex_groups.new(name=upper_bone)
    vg_l = obj.vertex_groups.new(name=lower_bone)
    for vi, t in enumerate(t_params):
        w_l = smoothstep(0.5 - blend_half_width, 0.5 + blend_half_width, t)
        w_u = 1.0 - w_l
        if w_u > 1e-4:
            vg_u.add([vi], w_u, "REPLACE")
        if w_l > 1e-4:
            vg_l.add([vi], w_l, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True
    _move_modifier_first(obj, "Armature")


def build_armature_25d(parts: dict):
    orbit_pivot = bpy.data.objects.new("Puppet_Orbit_Pivot", None)
    orbit_pivot.empty_display_type = "CIRCLE"
    orbit_pivot.empty_display_size = 0.35
    link_exclusively(orbit_pivot, "Rig_System")

    arm_data = bpy.data.armatures.new("Rig_25D_Armature")
    arm_data.display_type = "STICK"
    arm_obj = bpy.data.objects.new("Rig_25D_Master", arm_data)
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

    b_root = add_b("Root", (0, 0, 0), (0, 0, 0.20))
    b_pelvis = add_b("Pelvis", (0, 0, 0.44), (0, 0, 0.56), b_root)
    b_torso = add_b("Torso", (0, 0, 0.56), (0, 0, 0.875), b_pelvis, connect=True)
    b_neck = add_b("Neck", (0, 0, 0.875), (0, 0, 0.945), b_torso, connect=True)
    b_head = add_b("Head", (0, 0, 0.945), (0, 0, 1.40), b_neck, connect=True)
    add_b("ScarfTail", (-0.068, Y_SCARF, 0.860), (-0.078, Y_SCARF, 0.618), b_torso)
    add_b("Backpack", (0.0, Y_BACKPACK, 0.67), (0.0, Y_BACKPACK + 0.14, 0.67), b_torso)

    # Exact bone pivot coordinates matching the seamless articulated sleeves & pant legs!
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ua = add_b(f"UpperArm_{side}", (sx * 0.172, Y_ARM, 0.808), (sx * 0.278, Y_ARM, 0.668), b_torso)
        fa = add_b(f"Forearm_{side}", (sx * 0.278, Y_ARM, 0.668), (sx * 0.348, Y_ARM, 0.538), ua, connect=True)
        add_b(f"Hand_{side}", (sx * 0.348, Y_ARM, 0.538), (sx * 0.390, Y_ARM, 0.448), fa, connect=True)

        th = add_b(f"Thigh_{side}", (sx * 0.104, Y_LEGS, 0.460), (sx * 0.108, Y_LEGS, 0.305), b_pelvis)
        sn = add_b(f"Shin_{side}", (sx * 0.108, Y_LEGS, 0.305), (sx * 0.110, Y_LEGS, 0.155), th, connect=True)
        add_b(f"Foot_{side}", (sx * 0.110, Y_LEGS, 0.155), (sx * 0.120, Y_LEGS, 0.025), sn, connect=True)

    bpy.ops.object.mode_set(mode="OBJECT")

    for bname in ("Torso", "Head"):
        pb = arm_obj.pose.bones[bname]
        pb.bone.inherit_scale = "ALIGNED"
        pb.rotation_mode = "XYZ"

    # Bind rigid parts cleanly
    mapping = [
        ("head", "Head"), ("neck", "Neck"), ("torso", "Torso"), ("pelvis", "Pelvis"),
        ("scarf_tail", "ScarfTail"), ("backpack", "Backpack"),
        ("arm_u_L", "UpperArm_L"), ("arm_f_L", "Forearm_L"), ("hand_L", "Hand_L"),
        ("arm_u_R", "UpperArm_R"), ("arm_f_R", "Forearm_R"), ("hand_R", "Hand_R"),
        ("thigh_L", "Thigh_L"), ("shin_L", "Shin_L"), ("foot_L", "Foot_L"),
        ("thigh_R", "Thigh_R"), ("shin_R", "Shin_R"), ("foot_R", "Foot_R"),
    ]
    for key, bname in mapping:
        for obj in parts[key]:
            bind_rigid_bone(obj, arm_obj, bname)

    # Bind continuous felt sleeves & pant legs with buttery smooth elbow/knee weight transitions!
    for limb_obj, t_params, up_b, low_b in parts["deform_limbs"]:
        bind_smooth_joint_limb(limb_obj, t_params, arm_obj, up_b, low_b, blend_half_width=0.25)

    return orbit_pivot, arm_obj


# =============================================================================
# 5. Dual-Angle High-Res Showcase (`demo_character.png`) + Close-Up QA (`qa_joints_closeup.png`)
# =============================================================================

def pose_in_plane(pb_bone, deg_y_plane: float, deg_x_nod: float = 0.0, deg_z_yaw: float = 0.0):
    """Rotate a 2.5D bone cleanly in world-Y (XZ paper plane) without EVER twisting flat cutouts edge-on!"""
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


def render_dual_showcase(out_png: Path, qa_png: Path, mats: dict, samples: int = 36):
    """Render side-by-side Front ('Excited' waving) + 3/4 ('Shocked' bent elbows & stride) showcase + extreme close-up QA."""
    parts_b = build_25d_character(mats)
    pivot_b, rig_b = build_armature_25d(parts_b)

    # Left Figure (Front, Excited): expressive bent-elbow wave proving seamless smooth felt sleeve bend + fitted beret!
    pivot_a = bpy.data.objects["Puppet_Orbit_Pivot"]
    rig_a = bpy.data.objects["Rig_25D_Master"]
    pivot_a.location = Vector((-0.62, 0.0, 0.0))
    pivot_a.rotation_euler = Euler((0.0, 0.0, math.radians(-3.0)))
    for obj in bpy.data.collections["Face_Rig"].objects:
        if obj.name.startswith("Expr_") and not obj.name.endswith(".001"):
            is_ex = obj.name.startswith("Expr_Excited_")
            obj.hide_render = not is_ex
            obj.hide_viewport = not is_ex
    pose_in_plane(rig_a.pose.bones["UpperArm_L"], 42.0)
    pose_in_plane(rig_a.pose.bones["Forearm_L"], 68.0)   # Crisp bent elbow wave!
    pose_in_plane(rig_a.pose.bones["UpperArm_R"], -14.0)
    pose_in_plane(rig_a.pose.bones["Forearm_R"], -22.0)

    # Right Figure (3/4 Depth Copy, -38 deg yaw, Shocked): bent elbows + slight knee bend proving ALL joints cleanly!
    pivot_b.location = Vector((0.62, 0.04, 0.0))
    pivot_b.rotation_euler = Euler((0.0, 0.0, math.radians(-38.0)))
    for ename, objs in parts_b["expressions"].items():
        hide = (ename != "Shocked")
        for o in objs:
            o.hide_render = hide
            o.hide_viewport = hide
    pose_in_plane(rig_b.pose.bones["UpperArm_L"], 36.0)
    pose_in_plane(rig_b.pose.bones["Forearm_L"], 54.0)
    pose_in_plane(rig_b.pose.bones["UpperArm_R"], -36.0)
    pose_in_plane(rig_b.pose.bones["Forearm_R"], -52.0)
    # Subtle playful step bend on one knee to verify seamless knee articulation!
    pose_in_plane(rig_b.pose.bones["Thigh_L"], 10.0)
    pose_in_plane(rig_b.pose.bones["Shin_L"], -10.0)

    sc = bpy.context.scene
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x = 1920
    sc.render.resolution_y = 1080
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
    _try(sc.view_settings, "exposure", -0.06)

    w = bpy.data.worlds.new("Demo25D_World")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (*hex_lin("#B8B2A8"), 1.0)
    bg.inputs["Strength"].default_value = 0.38
    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs["Background"], out.inputs["Surface"])

    bm = bmesh.new()
    prof = [(-3.0, 0.0), (1.8, 0.0)]
    for k in range(1, 13):
        a = (k / 12.0) * math.pi * 0.5
        prof.append((1.8 + 1.4 * math.sin(a), 1.4 * (1.0 - math.cos(a))))
    prof.append((3.2, 4.5))
    rows = [[bm.verts.new((-5.5, y, z)), bm.verts.new((5.5, y, z))] for (y, z) in prof]
    for i in range(len(rows) - 1):
        bm.faces.new((rows[i][0], rows[i][1], rows[i + 1][1], rows[i + 1][0]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cm = bpy.data.meshes.new("DemoCyc_Mesh")
    bm.to_mesh(cm)
    bm.free()
    cyc = bpy.data.objects.new("DemoCyc", cm)
    cyc_mat = make_cardstock_mat("M_DemoCyc_WarmGray", "#9E988E", rough=0.92, sss=0.0, bump=0.05, ao_str=0.25)
    cyc.data.materials.append(cyc_mat)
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

    add_area("Key_WarmSide", (-2.6, -2.4, 2.5), (0.0, 0.0, 0.78), 460.0, (1.0, 0.93, 0.83), 1.0, 1.0, True)
    add_area("Fill_CoolSky", (2.8, -2.0, 2.2), (0.0, 0.0, 0.80), 165.0, (0.76, 0.88, 1.0), 2.4, 1.8, False)
    add_area("Rim_BevelPop", (1.6, 2.1, 2.3), (0.0, 0.0, 0.92), 340.0, (1.0, 0.95, 0.86), 1.4, 1.2, False)

    # 1. Dual-Angle Full-Body Showcase (`demo_character.png`)
    cd = bpy.data.cameras.new("DemoCam_25D")
    cd.lens = 66.0
    cd.sensor_width = 36.0
    co = bpy.data.objects.new("DemoCam_25D", cd)
    co.location = Vector((0.0, -5.65, 0.84))
    co.rotation_euler = (Vector((0.0, 0.0, 0.78)) - co.location).to_track_quat("-Z", "Y").to_euler()
    link_exclusively(co, "LookDev_Temp")
    sc.camera = co

    out_png.parent.mkdir(parents=True, exist_ok=True)
    sc.render.filepath = str(out_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[rig_25d] Rendered dual-angle showcase {out_png.name} (1920x1080) in {time.time() - ts:.1f}s", flush=True)

    # 2. Close-up Joint & Hat Inspection Render (`qa_joints_closeup.png`) focusing right on head, beret, neck, shoulders & bent elbow!
    if qa_png is not None:
        co.location = Vector((-0.62, -2.55, 1.04))
        co.rotation_euler = (Vector((-0.62, 0.0, 1.02)) - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 74.0
        sc.render.filepath = str(qa_png)
        ts2 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[rig_25d] Rendered close-up QA {qa_png.name} in {time.time() - ts2:.1f}s", flush=True)


# =============================================================================
# 6. CLI Entrypoint
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {
        "workspace": Path.cwd(),
        "out_blend": "assets/characters/rig_25d_master.blend",
        "demo_png": "renders/demo_character.png",
        "qa_png": "renders/qa_character_closeup.png",
        "samples": 36,
    }
    for k in ("--workspace", "--out-blend", "--demo-png", "--qa-png", "--samples"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                val = argv[idx + 1]
                key = k.lstrip("-").replace("-", "_")
                opts[key] = int(val) if key == "samples" else (Path(val) if key == "workspace" else val)
    return opts


def main():
    t0 = time.time()
    opts = parse_args()
    ws = Path(opts["workspace"]).resolve()
    out_blend = ws / opts["out_blend"]
    demo_png = ws / opts["demo_png"]
    qa_png = (ws / opts["qa_png"]) if opts["qa_png"] else None

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for cname in COLLECTIONS_25D:
        c = bpy.data.collections.new(cname)
        sc.collection.children.link(c)

    print("[rig_25d] Building handcrafted felt & cardstock materials (v2)...", flush=True)
    mats = build_materials_25d()

    print("[rig_25d] Sculpting seamless 2.5D character layers, fitted beret, smooth hair & 6 stepped expressions...", flush=True)
    parts = build_25d_character(mats)

    print("[rig_25d] Constructing 3D Armature with smooth deforming elbows & knees...", flush=True)
    orbit_pivot, arm_obj = build_armature_25d(parts)

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[rig_25d] Saved standalone 2.5D rig v2: {out_blend} ({len(arm_obj.data.bones)} bones, 6 stepped expressions)", flush=True)

    render_dual_showcase(demo_png, qa_png, mats, samples=opts["samples"])
    print(f"[rig_25d] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
