"""build_brick_world_v1.py: Interlocking Glossy Plastic Toy Brick World Builder (Blender 5.2/5.3 EEVEE + AgX).

Builds a 100% brick-constructed miniature diorama world saved to:
    assets/environment/brick_world_v1.blend
plus 3 Studio Look-Dev Verification Renders:
    1. renders/brick_world/brick_world_wide_v1.png       (1920x1080 — Clean wide establishing composition)
    2. renders/brick_world/brick_world_closeup_v1.png    (1920x1080 — Macro close-up: blank smooth studs, bevels, micro-scratches, soft reflections)
    3. renders/brick_world/brick_world_with_cast_v1.png  (1920x1080 — 2.5D Felt-Chibi Characters integrated inside the Brick World!)

Design & Physics Rules:
- 100% built from interlocking glossy ABS-like plastic toy bricks, plates, smooth tiles, 45-deg roof slopes,
  round bricks & brick flowers (ZERO non-brick smooth spheres, ZERO plain cubes, ZERO flat planes).
- COMPLETELY PLAIN SMOOTH BLANK STUDS: Zero text, zero logos, zero branding anywhere on any brick.
- Authentic Toy-Brick Grid Proportions (`P = 0.12m` stud pitch, `HP = 0.048m` plate, `HB = 0.144m` full brick,
  `STUD_R = 0.036m`, `STUD_H = 0.0216m`, `SEAM = 0.0020m` interlocking clearance, `BEVEL = 0.0038m`).
- Tasteful Calibrated Reflections (derived directly from our 7-clip lighting study: spec_hot ~1.3%,
  contrast ~6.9:1, warm-key/cool-shadow split):
  * Satin-glossy ABS shader: Roughness 0.21-0.27 modulated by fine directional micro-scratches,
    controlled Coat Weight 0.28 + Coat Roughness 0.17 (soft photographic edge glints, ZERO blinding glare!),
    subtle Subsurface Weight 0.05 (warm ABS edge translucency), delicate micro-scratch bump (Strength 0.032),
    and crisp seam Ambient Occlusion (Distance 0.045, Factor 0.34).
  * Large soft studio-calibrated sunlight + cool azure sky bounce + warm rim -> smooth velvety reflections!

Usage:
    blender -b --factory-startup --python build_brick_world_v1.py -- \
      --workspace <dir> --samples 32
"""

import math
import os
import random
import sys
import time
import traceback
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# Make felt-chibi-characters factory importable for the Cast-in-World proof render!
SKILLS_ROOT = Path(__file__).resolve().parents[4]
FELT_FACTORY_DIR = SKILLS_ROOT / "felt-chibi-characters" / "scripts"
if str(FELT_FACTORY_DIR) not in sys.path:
    sys.path.insert(0, str(FELT_FACTORY_DIR))


# =============================================================================
# 0. Authentic Toy-Brick Grid Constants & Safe Blender 5.2/5.3 Helpers
# =============================================================================

P = 0.120           # 1 horizontal stud pitch (12 cm in puppet space -> 0.95m puppet = ~6.6 bricks tall!)
HP = 0.048          # 1 plate height (0.40 * P)
HB = 3.0 * HP       # 1 full brick height (0.144m = exact 5:6 classic toy brick ratio!)
STUD_R = 0.036      # 0.30 * P -> 0.60 * P stud diameter (exact 4.8mm/8.0mm classic stud ratio!)
STUD_H = 0.0216     # 0.18 * P stud height (completely plain, smooth, blank top — ZERO logos!)
SEAM = 0.0020       # 2mm per-side interlocking gap -> crisp readable brick seams!
BEVEL_W = 0.0036    # Crisp bevelled plastic edge catching soft warm highlights!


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


def get_col(name: str, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(c)
    else:
        parent.children.link(c)
    return c


def link_to(obj, col_name: str, parent=None):
    col = get_col(col_name, parent)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


# =============================================================================
# 1. Single-Shader GPU-Instanced ABS Plastic Architecture (`Object Info -> Color`)
#    CRITICAL Intel Arc EEVEE Lesson: Compiling 21 separate SSS+AO+Coat+Transmission shaders
#    can stall the GPU shader compiler! Driving ALL opaque brick colors through ONE single
#    master ABS shader via `Object Info -> Color` cuts shader compiles 18x AND cuts mesh
#    prototypes 6x (color lives per-instance on `obj.color`)!
# =============================================================================

BRICK_HEX_PALETTE = {
    "cream":       "#F3E8D0",
    "butter":      "#F2C94C",
    "sand":        "#D8C39E",
    "warm_gray":   "#ABA69C",
    "dark_stone":  "#6C6B6A",
    "charcoal":    "#2B2F36",
    "coral":       "#D94B3D",
    "tangerine":   "#EB8234",
    "azure":       "#2E82C4",
    "teal":        "#2B9491",
    "sky_pastel":  "#74B8DC",
    "meadow":      "#3B944D",
    "lime":        "#82BE40",
    "forest":      "#2A6B3F",
    "bark_brown":  "#6B4226",
    "cedar_brown": "#9E6334",
    "gold":        "#E0A82E",
    "white_cloud": "#F7F5EE",
    "trans_aqua":  "#38B4D4",
    "trans_win":   "#8CD2EC",
    "trans_lamp":  "#FFF0B8",
}


def make_master_abs_plastic_mat(
    name: str = "M_Brick_ABS_Master",
    rough_base: float = 0.21,
    coat_weight: float = 0.28,
    coat_rough: float = 0.17,
    scratch_str: float = 0.036,
    ao_str: float = 0.34,
    emission_str: float = 0.0,
    fixed_hex: str = None,
):
    """ONE compiled realistic ABS plastic shader driven by per-object color (zero GPU compiler stalls!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = N.new("ShaderNodeTexCoord")
    oinfo = N.new("ShaderNodeObjectInfo")

    # 1. Base Color from Object Info (or fixed_hex for special water/glass) + Crisp Seam Ambient Occlusion
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 6
    ao.inputs["Distance"].default_value = 0.048
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.12
    ao_r.color_ramp.elements[0].color = (0.36, 0.36, 0.40, 1.0)  # Subtle cool-tinted brick seam shadow!
    ao_r.color_ramp.elements[1].position = 0.84
    ao_r.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_r.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_str
    if fixed_hex:
        ao_mul.inputs["A"].default_value = (*hex_lin(fixed_hex), 1.0)
    else:
        L.new(oinfo.outputs["Color"], ao_mul.inputs["A"])
    L.new(ao_r.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    # 2. Procedural Subtle Micro-Scratches + Play-Wear Roughness Variation (broad soft studio reflections!)
    mp_s1 = N.new("ShaderNodeMapping")
    mp_s1.inputs["Rotation"].default_value = (0.35, 0.20, 0.65)
    mp_s1.inputs["Scale"].default_value = (4.5, 68.0, 6.0)
    L.new(tc.outputs["Object"], mp_s1.inputs["Vector"])
    ns_s1 = N.new("ShaderNodeTexNoise")
    ns_s1.inputs["Scale"].default_value = 2.6
    ns_s1.inputs["Detail"].default_value = 6.0
    ns_s1.inputs["Roughness"].default_value = 0.65
    L.new(mp_s1.outputs["Vector"], ns_s1.inputs["Vector"])

    ramp_sc1 = N.new("ShaderNodeValToRGB")
    ramp_sc1.color_ramp.elements[0].position = 0.62
    ramp_sc1.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_sc1.color_ramp.elements[1].position = 0.74
    ramp_sc1.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ns_s1.outputs["Fac"], ramp_sc1.inputs["Fac"])

    mp_s2 = N.new("ShaderNodeMapping")
    mp_s2.inputs["Rotation"].default_value = (-0.25, 0.45, -0.78)
    mp_s2.inputs["Scale"].default_value = (58.0, 4.0, 5.5)
    L.new(tc.outputs["Object"], mp_s2.inputs["Vector"])
    ns_s2 = N.new("ShaderNodeTexNoise")
    ns_s2.inputs["Scale"].default_value = 2.8
    ns_s2.inputs["Detail"].default_value = 5.0
    L.new(mp_s2.outputs["Vector"], ns_s2.inputs["Vector"])
    ramp_sc2 = N.new("ShaderNodeValToRGB")
    ramp_sc2.color_ramp.elements[0].position = 0.64
    ramp_sc2.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_sc2.color_ramp.elements[1].position = 0.76
    ramp_sc2.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ns_s2.outputs["Fac"], ramp_sc2.inputs["Fac"])

    sc_max = N.new("ShaderNodeMath")
    sc_max.operation = "MAXIMUM"
    L.new(ramp_sc1.outputs["Color"], sc_max.inputs[0])
    L.new(ramp_sc2.outputs["Color"], sc_max.inputs[1])

    ns_wear = N.new("ShaderNodeTexNoise")
    ns_wear.inputs["Scale"].default_value = 18.0
    ns_wear.inputs["Detail"].default_value = 4.0
    L.new(tc.outputs["Object"], ns_wear.inputs["Vector"])

    mr_wear = N.new("ShaderNodeMapRange")
    mr_wear.inputs["From Min"].default_value = 0.25
    mr_wear.inputs["From Max"].default_value = 0.75
    mr_wear.inputs["To Min"].default_value = max(0.08, rough_base - 0.035)
    mr_wear.inputs["To Max"].default_value = min(0.55, rough_base + 0.045)
    L.new(ns_wear.outputs["Fac"], mr_wear.inputs["Value"])

    r_add = N.new("ShaderNodeMath")
    r_add.operation = "MULTIPLY_ADD"
    r_add.inputs[1].default_value = 0.18
    L.new(sc_max.outputs[0], r_add.inputs[0])
    L.new(mr_wear.outputs["Result"], r_add.inputs[2])
    L.new(r_add.outputs[0], bsdf.inputs["Roughness"])

    # Delicate micro-scratch bump indented slightly into glossy plastic (legible in macro, clean in wide!)
    h_mix = N.new("ShaderNodeMath")
    h_mix.operation = "MULTIPLY_ADD"
    h_mix.inputs[1].default_value = -0.90
    L.new(sc_max.outputs[0], h_mix.inputs[0])
    w_s = N.new("ShaderNodeMath")
    w_s.operation = "MULTIPLY"
    w_s.inputs[1].default_value = 0.14
    L.new(ns_wear.outputs["Fac"], w_s.inputs[0])
    L.new(w_s.outputs[0], h_mix.inputs[2])

    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = scratch_str
    bp.inputs["Distance"].default_value = 0.0014
    L.new(h_mix.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    # Authentic ABS Optical Constants (IOR 1.54, controlled satin-gloss Coat, ZERO heavy Transmission stall!)
    _set_input(bsdf, "IOR", 1.54)
    _set_input(bsdf, "Specular IOR Level", 0.48)
    _set_input(bsdf, "Coat Weight", coat_weight)
    _set_input(bsdf, "Coat Roughness", coat_rough)
    if emission_str > 0.0:
        if fixed_hex:
            _set_input(bsdf, "Emission Color", (*hex_lin(fixed_hex), 1.0))
        else:
            L.new(oinfo.outputs["Color"], bsdf.inputs["Emission Color"])
        _set_input(bsdf, "Emission Strength", emission_str)
    return mat


def build_brick_palette() -> dict:
    """Only 4 fast compiled shaders powering ALL 21 vibrant toy-brick colors via `Object Info -> Color`!"""
    m_abs   = make_master_abs_plastic_mat("M_Brick_ABS_Master", rough_base=0.22, coat_weight=0.28, coat_rough=0.17, scratch_str=0.068, ao_str=0.40)
    m_aqua  = make_master_abs_plastic_mat("M_Brick_GlossWater", rough_base=0.11, coat_weight=0.48, coat_rough=0.09, scratch_str=0.020, ao_str=0.20, fixed_hex="#2AAAD0")
    m_win   = make_master_abs_plastic_mat("M_Brick_WindowGlass", rough_base=0.10, coat_weight=0.50, coat_rough=0.08, scratch_str=0.015, ao_str=0.18, emission_str=0.18, fixed_hex="#437492")
    m_lamp  = make_master_abs_plastic_mat("M_Brick_LanternGlow", rough_base=0.16, coat_weight=0.36, coat_rough=0.12, scratch_str=0.010, ao_str=0.08, emission_str=3.4, fixed_hex="#FFD578")
    return {"abs": m_abs, "trans_aqua": m_aqua, "trans_win": m_win, "trans_lamp": m_lamp}


# =============================================================================
# 2. Modular Toy-Brick Prototype Mesh Cache (Linked Data = Blazing Fast on Intel Arc!)
# =============================================================================

_BRICK_MESH_CACHE = {}


def _add_blank_stud(bm, cx: float, cy: float, z_top: float, segs: int = 16):
    """Add ONE completely plain, smooth, blank cylindrical toy-brick stud with crisp top chamfer (ZERO logos!)."""
    ch = 0.0028  # top chamfer width
    r_main = STUD_R
    r_top = STUD_R - ch
    z0 = z_top - 0.001
    z1 = z_top + STUD_H - ch
    z2 = z_top + STUD_H

    ring0 = [bm.verts.new((cx + r_main * math.cos(2 * math.pi * s / segs), cy + r_main * math.sin(2 * math.pi * s / segs), z0)) for s in range(segs)]
    ring1 = [bm.verts.new((cx + r_main * math.cos(2 * math.pi * s / segs), cy + r_main * math.sin(2 * math.pi * s / segs), z1)) for s in range(segs)]
    ring2 = [bm.verts.new((cx + r_top * math.cos(2 * math.pi * s / segs), cy + r_top * math.sin(2 * math.pi * s / segs), z2)) for s in range(segs)]

    for s in range(segs):
        sn = (s + 1) % segs
        bm.faces.new((ring0[s], ring0[sn], ring1[sn], ring1[s]))
        bm.faces.new((ring1[s], ring1[sn], ring2[sn], ring2[s]))
    bm.faces.new(ring2)  # Completely plain, smooth, flat blank circular top!


def get_brick_mesh(kind: str, sx: int, sy: int, h_plates: int, mat_key: str, mats: dict):
    """Build or fetch a cached beveled interlocking toy-brick mesh (shared across ALL colors via Object Info!)."""
    mat_bucket = mat_key if mat_key in ("trans_aqua", "trans_win", "trans_lamp") else "abs"
    cache_key = (kind, sx, sy, h_plates, mat_bucket)
    if cache_key in _BRICK_MESH_CACHE:
        return _BRICK_MESH_CACHE[cache_key]

    bm = bmesh.new()
    W = sx * P - 2.0 * SEAM
    D = sy * P - 2.0 * SEAM
    H = h_plates * HP - 0.0006

    if kind in ("brick", "tile"):
        bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts:
            v.co = Vector((v.co.x * W, v.co.y * D, (v.co.z + 0.5) * H))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(BEVEL_W, H * 0.25), segments=2, affect="EDGES", clamp_overlap=True)
        if kind == "brick":
            for ix in range(sx):
                for iy in range(sy):
                    st_x = (ix - (sx - 1) * 0.5) * P
                    st_y = (iy - (sy - 1) * 0.5) * P
                    _add_blank_stud(bm, st_x, st_y, H)

    elif kind == "slope":
        # Classic toy-brick 45-deg roof slope! High stud row at +Y back (1 stud deep), sloping down toward -Y front lip!
        hw, hd = W * 0.5, D * 0.5
        lip_h = HP * 0.42
        back_top_y = hd - P + SEAM  # Back 1-stud flat top deck!
        pts_yz = [(-hd, 0.0), (hd, 0.0), (hd, H), (back_top_y, H), (-hd, lip_h)]
        v_l = [bm.verts.new((-hw, y, z)) for (y, z) in pts_yz]
        v_r = [bm.verts.new((hw, y, z)) for (y, z) in pts_yz]
        bm.faces.new(list(reversed(v_l)))
        bm.faces.new(v_r)
        n = len(pts_yz)
        for i in range(n):
            inext = (i + 1) % n
            bm.faces.new((v_l[i], v_l[inext], v_r[inext], v_r[i]))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(BEVEL_W, lip_h * 0.35), segments=2, affect="EDGES", clamp_overlap=True)
        # Blank smooth studs along the top rear row!
        st_y = ((sy - 1) * 0.5) * P
        for ix in range(sx):
            st_x = (ix - (sx - 1) * 0.5) * P
            _add_blank_stud(bm, st_x, st_y, H)

    elif kind == "round":
        # Cylindrical interlocking round brick (1x1 or 2x2) with crisp beveled top/bottom rim + smooth blank stud(s)!
        rad = min(sx, sy) * P * 0.5 - SEAM
        segs = 28
        ch = BEVEL_W * 0.9
        prof = [(rad - ch, 0.0), (rad, ch), (rad, H - ch), (rad - ch, H)]
        rings = [[bm.verts.new((r * math.cos(2 * math.pi * s / segs), r * math.sin(2 * math.pi * s / segs), z)) for s in range(segs)] for (r, z) in prof]
        for i in range(len(rings) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        if sx == 1 and sy == 1:
            _add_blank_stud(bm, 0.0, 0.0, H)
        else:
            for ix in range(sx):
                for iy in range(sy):
                    _add_blank_stud(bm, (ix - (sx - 1) * 0.5) * P, (iy - (sy - 1) * 0.5) * P, H)

    elif kind == "round_tile":
        # Smooth studless 1x1 or 2x2 round glossy cap tile (great for pebbles, caps & knobs!)
        rad = min(sx, sy) * P * 0.5 - SEAM
        segs = 24
        ch = BEVEL_W * 0.85
        prof = [(rad - ch, 0.0), (rad, ch), (rad, H - ch), (rad - ch, H)]
        rings = [[bm.verts.new((r * math.cos(2 * math.pi * s / segs), r * math.sin(2 * math.pi * s / segs), z)) for s in range(segs)] for (r, z) in prof]
        for i in range(len(rings) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    elif kind == "flower":
        # Iconic 5-petal plastic toy-brick flower plate with smooth blank center stud!
        segs = 40
        r_base = P * 0.44
        pts_2d = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            r = r_base * (0.76 + 0.24 * math.cos(5.0 * a))
            pts_2d.append((r * math.cos(a), r * math.sin(a)))
        v_bot = [bm.verts.new((x, y, 0.0)) for (x, y) in pts_2d]
        v_top = [bm.verts.new((x, y, H)) for (x, y) in pts_2d]
        bm.faces.new(list(reversed(v_bot)))
        bm.faces.new(v_top)
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((v_bot[s], v_bot[sn], v_top[sn], v_top[s]))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0022, segments=1, affect="EDGES", clamp_overlap=True)
        _add_blank_stud(bm, 0.0, 0.0, H, segs=18)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Precision injection-molded plastic shading: flat brick faces & stud tops stay razor-flat,
    # while narrow beveled edges & cylindrical stud barrels shade silky-smooth (ZERO pillowy wall warping!)
    for f in bm.faces:
        area = f.calc_area()
        is_flat_cap = (abs(f.normal.z) > 0.995 and area > 0.0010)
        is_large_flat = (area > 0.0020)
        f.smooth = not (is_flat_cap or is_large_flat)

    mesh = bpy.data.meshes.new(f"Proto_{kind}_{sx}x{sy}x{h_plates}_{mat_bucket}")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats[mat_bucket])

    _BRICK_MESH_CACHE[cache_key] = mesh
    return mesh


class BrickBuilder:
    """Grid-snapped interlocking toy-brick world assembler (100% aligned to integer stud coords!)."""

    def __init__(self, mats: dict, col_name: str = "Brick_World"):
        self.mats = mats
        self.col = get_col(col_name)
        self.count = 0

    def place(self, kind: str, gx: float, gy: float, gz_plates: float, sx: int, sy: int, h_plates: int, mat_key: str, rot_z_deg: float = 0.0, sub_col: str = None):
        """Place brick whose min corner snaps cleanly to the toy-brick grid; sets per-instance obj.color!"""
        m = get_brick_mesh(kind, sx, sy, h_plates, mat_key, self.mats)
        self.count += 1
        obj = bpy.data.objects.new(f"B_{self.count:04d}_{kind}_{mat_key}", m)
        obj.color = (*hex_lin(BRICK_HEX_PALETTE[mat_key]), 1.0)
        # Convert integer grid origin (gx, gy) + size (sx, sy) to brick center in meters!
        if abs(rot_z_deg % 180.0 - 90.0) < 1.0:
            cx = (gx + sy * 0.5) * P
            cy = (gy + sx * 0.5) * P
        else:
            cx = (gx + sx * 0.5) * P
            cy = (gy + sy * 0.5) * P
        obj.location = Vector((cx, cy, gz_plates * HP))
        if abs(rot_z_deg) > 1e-3:
            obj.rotation_euler = Euler((0.0, 0.0, math.radians(rot_z_deg)), "XYZ")
        target = get_col(sub_col, self.col) if sub_col else self.col
        target.objects.link(obj)
        return obj

    def place_wall_course_x(self, gx0: int, gx1: int, gy: int, gz_p: int, h_p: int, mat_key: str, stagger: bool = False, skip_ranges=(), sub_col=None):
        """Lay authentic running-bond interlocking bricks along X from gx0 to gx1 (exclusive), skipping door/window openings!"""
        x = gx0
        first = True
        while x < gx1:
            # Skip any doorway/window span
            skipped = False
            for a, b in skip_ranges:
                if a <= x < b:
                    x = b
                    skipped = True
                    break
            if skipped:
                continue
            # Find next gap or wall end
            limit = gx1
            for a, b in skip_ranges:
                if a > x:
                    limit = min(limit, a)
            rem = limit - x
            if first and stagger and rem >= 2:
                w = 2 if rem != 3 else 1
            else:
                w = 4 if rem >= 4 else (3 if rem == 3 else (2 if rem == 2 else 1))
            first = False
            self.place("brick", x, gy, gz_p, w, 1, h_p, mat_key, sub_col=sub_col)
            x += w

    def place_wall_course_y(self, gx: int, gy0: int, gy1: int, gz_p: int, h_p: int, mat_key: str, stagger: bool = False, skip_ranges=(), sub_col=None):
        """Lay authentic running-bond interlocking bricks along Y from gy0 to gy1 (exclusive)."""
        y = gy0
        first = True
        while y < gy1:
            skipped = False
            for a, b in skip_ranges:
                if a <= y < b:
                    y = b
                    skipped = True
                    break
            if skipped:
                continue
            limit = gy1
            for a, b in skip_ranges:
                if a > y:
                    limit = min(limit, a)
            rem = limit - y
            if first and stagger and rem >= 2:
                d = 2 if rem != 3 else 1
            else:
                d = 4 if rem >= 4 else (3 if rem == 3 else (2 if rem == 2 else 1))
            first = False
            self.place("brick", gx, y, gz_p, 1, d, h_p, mat_key, sub_col=sub_col)
            y += d


# =============================================================================
# 3. Build Complete Vibrant Cohesive Toy-Brick Town Square Diorama!
# =============================================================================

def build_toy_brick_world(mats: dict) -> BrickBuilder:
    bb = BrickBuilder(mats, "Brick_World")
    rng = random.Random(707)

    # -------------------------------------------------------------------------
    # A. MACRO BASEPLATE & STEPPED TERRAIN (Z = 0..1 plate -> top surface at Z = HP = 0.048m!)
    #    Keep central courtyard tiles clean & smooth for character feet while framing with studded grass & glossy brook!
    # -------------------------------------------------------------------------
    # Foundation skirt plates (Z = -1 plate to 0 — studless tiles underneath so ZERO wasted hidden stud verts!)
    for gx in range(-28, 28, 8):
        for gy in range(-20, 28, 8):
            bb.place("tile", gx, gy, -1, 8, 8, 1, "meadow", sub_col="BW_Baseplate")

    # Stepped Meadow-Green & Lime Studded Lawn Terraces on Left, Back & Right wings (Z = 0..1 plate)
    for gx in range(-26, -10, 4):
        for gy in range(-14, 24, 4):
            mk = "lime" if ((gx + gy) // 4) % 5 == 0 else "meadow"
            bb.place("brick", gx, gy, 0, 4, 4, 1, mk, sub_col="BW_Terrain")
    for gx in range(10, 26, 4):
        for gy in range(-14, 24, 4):
            # Leave glossy brook trench open on right-front (gx in 12..22, gy in -10..4)
            if 12 <= gx < 22 and -10 <= gy < 4:
                continue
            mk = "lime" if ((gx + gy) // 4) % 4 == 0 else "meadow"
            bb.place("brick", gx, gy, 0, 4, 4, 1, mk, sub_col="BW_Terrain")
    for gx in range(-10, 10, 4):
        for gy in range(10, 26, 4):
            bb.place("brick", gx, gy, 0, 4, 4, 1, "meadow", sub_col="BW_Terrain")

    # Glossy Translucent Aqua-Cyan Toy-Brick Brook / Pond on Right Wing!
    for gx in range(12, 22, 2):
        for gy in range(-10, 4, 2):
            mk = "trans_aqua" if (gx + gy) % 4 == 0 else "azure"
            bb.place("tile", gx, gy, 0, 2, 2, 1, mk, sub_col="BW_Water")
    # Smooth warm-gray stone brick curb lining the pond edge!
    for gy in range(-10, 4, 2):
        bb.place("tile", 10, gy, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
    for gx in range(12, 22, 2):
        bb.place("tile", gx, 4, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
        bb.place("tile", gx, -12, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
    # Two cute translucent stepping tiles & floating lily-pad stud in pond!
    bb.place("round_tile", 14, -4, 1, 2, 2, 1, "sand", sub_col="BW_Water")
    bb.place("round_tile", 17, -2, 1, 2, 2, 1, "lime", sub_col="BW_Water")
    bb.place("flower", 17, -2, 2, 1, 1, 1, "coral", sub_col="BW_Water")

    # Center Hero Courtyard Plaza (gx in -10..10, gy in -14..10):
    # Clean alternating Smooth Cream & Sand Glossy Tiles with intentional exposed blank-stud border strips!
    for gx in range(-10, 10, 2):
        for gy in range(-14, 10, 2):
            # Exposed studded walkway runner & edge border so blank smooth studs gleam right in the foreground!
            is_border_stud = (gx in (-10, 8) or gy in (-14, -12))
            is_center_accent = (gx in (-2, 0) and gy in (-4, -2, 0, 2, 4))
            if is_border_stud:
                bb.place("brick", gx, gy, 0, 2, 2, 1, "warm_gray" if (gx + gy) % 4 == 0 else "sand", sub_col="BW_Plaza")
            elif is_center_accent:
                bb.place("tile", gx, gy, 0, 2, 2, 1, "cream", sub_col="BW_Plaza")
            else:
                mk = "cream" if ((gx + gy) // 2) % 2 == 0 else "sand"
                # Mix ~20% studded plates in outer plaza for rich tactile toy-brick authenticity
                kind = "brick" if (abs(gx) >= 6 and (gx * 3 + gy) % 5 == 0) else "tile"
                bb.place(kind, gx, gy, 0, 2, 2, 1, mk, sub_col="BW_Plaza")

    # Distant Stepped Pastel-Green Toy-Brick Rolling Hills (studless lower tiers + studded caps = fast & clean!)
    for (hx0, hy0, hw_s, hd_s, hh_b, mk) in (
        (-36, 22, 18, 10, 5, "meadow"),
        (-18, 26, 20, 10, 7, "lime"),
        (  2, 25, 22, 10, 6, "meadow"),
        ( 22, 22, 18, 10, 5, "lime"),
        (-42, 12, 14, 14, 4, "lime"),
        ( 28, 10, 16, 14, 4, "meadow"),
    ):
        for step in range(hh_b):
            ins = step * 2
            if hw_s - 2 * ins >= 4 and hd_s - 2 * ins >= 4:
                is_top = (step == hh_b - 1)
                bb.place("brick" if is_top else "tile", hx0 + ins, hy0 + ins, step * 3, hw_s - 2 * ins, hd_s - 2 * ins, 3, mk, sub_col="BW_FarHills")

    # Fluffy Stepped White Toy-Brick Clouds floating cleanly in the upper sky!
    for (cx0, cy0, cz_p) in ((-22, 24, 34), (16, 26, 36)):
        bb.place("brick", cx0, cy0, cz_p, 8, 2, 3, "white_cloud", sub_col="BW_Clouds")
        bb.place("brick", cx0 + 2, cy0, cz_p + 3, 4, 2, 3, "white_cloud", sub_col="BW_Clouds")

    # -------------------------------------------------------------------------
    # B. HERO INTERLOCKING TOY-BRICK TOWNHOUSE / WORKSHOP (gx in -9..9, gy in 6..18)
    #    100% Staggered Running-Bond Interlocking Bricks + Stepped Arch Doorway + Shuttered Windows + 45-deg Slope Roof!
    # -------------------------------------------------------------------------
    hx0, hx1 = -9, 9     # 18 studs wide (2.16m)
    hy0, hy1 = 6, 16     # 10 studs deep (1.20m)

    # 1. Foundation Stone Brick Plinth (2 courses: gz = 1, 4 plates; warm_gray & dark_stone interlocking!)
    for ci, gz in enumerate((1, 4)):
        mk = "dark_stone" if ci == 0 else "warm_gray"
        # Door opening at gx in [-6..-2] (4 studs wide!)
        bb.place_wall_course_x(hx0, hx1, hy0, gz, 3, mk, stagger=(ci % 2 == 1), skip_ranges=[(-6, -2)], sub_col="BW_House")
        bb.place_wall_course_x(hx0, hx1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 1), sub_col="BW_House")
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col="BW_House")
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col="BW_House")
    # Smooth sand brick doorstep at front door!
    bb.place("tile", -6, hy0 - 2, 1, 4, 2, 1, "warm_gray", sub_col="BW_House")

    # 2. Ground Floor Interlocking Masonry Walls (Butter-Yellow & Cream courses + Sand Corner Quoins, 6 courses: gz=7..22)
    #    Door opening [-6..-2] up to gz=16; Window opening [+1..+6] from gz=10..19!
    for ci in range(6):
        gz = 7 + ci * 3
        skips = []
        if gz < 19:
            skips.append((-6, -2))   # Doorway height = 4 bricks (gz=1..18 -> 57.6cm + arched lintel)
        if 10 <= gz < 19:
            skips.append((1, 6))     # Ground Window opening (5 studs wide, 3 bricks tall)
        # Subtle cheerful warm cream-butter interlocking brick facade!
        wall_col = "cream" if ci >= 4 else "butter"
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy0, gz, 3, wall_col, stagger=(ci % 2 == 1), skip_ranges=skips, sub_col="BW_House")
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 1), sub_col="BW_House")
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), sub_col="BW_House")
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), sub_col="BW_House")
        # Interlocking Sand/White Corner Quoins alternating 1x1 & 2x1!
        q_col = "sand" if ci % 2 == 0 else "cream"
        bb.place("brick", hx0, hy0, gz, 1, 1, 3, q_col, sub_col="BW_House")
        bb.place("brick", hx1 - 1, hy0, gz, 1, 1, 3, q_col, sub_col="BW_House")
        bb.place("brick", hx0, hy1 - 1, gz, 1, 1, 3, q_col, sub_col="BW_House")
        bb.place("brick", hx1 - 1, hy1 - 1, gz, 1, 1, 3, q_col, sub_col="BW_House")

    # Mid-Band Decorative Smooth Cream Cornice Ledge across front facade (gz = 25..26)
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 - 1, 25, 2, 1, 1, "cream", sub_col="BW_House")
        bb.place("brick", gx, hy0, 25, 2, 1, 1, "sand", sub_col="BW_House")

    # 3. Recessed Plank-Brick Doorway + Gold Stud Doorknob + Stepped Coral Brick Awning!
    for gz in (1, 4, 7, 10, 13, 16):
        bb.place("brick", -6, hy0 + 1, gz, 4, 1, 3, "cedar_brown" if (gz // 3) % 2 == 0 else "bark_brown", sub_col="BW_House")
    # Gold 1x1 round stud doorknob sticking proudly out on front of door!
    knob = bb.place("round", -3, hy0, 9, 1, 1, 1, "gold", sub_col="BW_House")
    knob.rotation_euler = Euler((math.radians(90.0), 0.0, 0.0), "XYZ")
    knob.location = Vector(((-3.0 + 0.5) * P, (hy0 + 0.65) * P, 9.5 * HP))
    # Stepped Coral & Cream Striped Toy-Brick Door Awning (45-deg slope bricks!)
    for idx_a, gx in enumerate(range(-7, -1, 1)):
        bb.place("slope", gx, hy0 - 2, 19, 1, 2, 3, "coral" if idx_a % 2 == 0 else "cream", sub_col="BW_House")

    # 4. Recessed Glossy Window + Azure Brick Shutters + Brick Flowerbox!
    # Glossy recessed window glass panes
    for gz in (10, 13, 16):
        bb.place("brick", 1, hy0 + 1, gz, 5, 1, 3, "trans_win", sub_col="BW_House")
    # Crisp white brick mullions & projecting window sill + azure shutters on left/right!
    bb.place("tile", 1, hy0 - 1, 9, 5, 1, 1, "cream", sub_col="BW_House")
    bb.place("brick", 3, hy0, 10, 1, 1, 9, "cream", sub_col="BW_House")  # center vertical mullion
    bb.place("brick", 1, hy0, 14, 5, 1, 1, "cream", sub_col="BW_House")  # center horizontal mullion
    for sx_sh in (0, 6):
        for gz in (10, 13, 16):
            bb.place("brick", sx_sh, hy0 - 1, gz, 1, 1, 3, "azure", sub_col="BW_House")
    # Brick Flowerbox under window with coral & butter toy-brick flowers!
    bb.place("brick", 1, hy0 - 1, 7, 5, 1, 2, "cedar_brown", sub_col="BW_House")
    for fx, fcol in ((1, "coral"), (3, "butter"), (5, "coral")):
        bb.place("round", fx, hy0 - 1, 9, 1, 1, 1, "meadow", sub_col="BW_House")
        bb.place("flower", fx, hy0 - 1, 10, 1, 1, 1, fcol, sub_col="BW_House")

    # 5. Stepped Gable Attic + 45-DEGREE INTERLOCKING CORAL & TANGERINE SLOPE-BRICK ROOF + CHIMNEY!
    #    Starts cleanly at gz = 26 (1 plate ABOVE the smooth cornice ledge at gz = 25 -> ZERO z-fighting!)
    roof_tiers = 6
    for ti in range(roof_tiers):
        gz = 26 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end in (hx0, hx1 - 1):
            if gy_f + 1 < gy_b:
                bb.place_wall_course_y(gx_end, gy_f + 1, gy_b, gz, 3, "cream", stagger=(ti % 2 == 1), sub_col="BW_Roof")
        x = hx0 - 1
        while x < hx1 + 1:
            rem = (hx1 + 1) - x
            w = 2 if (ti % 2 == 1 and x == hx0 - 1) else (4 if rem >= 4 else (2 if rem >= 2 else 1))
            rcol = "tangerine" if (ti == 0 or (x + ti * 3) % 7 == 0) else "coral"
            bb.place("slope", x, gy_f, gz, w, 2, 3, rcol, rot_z_deg=0.0, sub_col="BW_Roof")
            bb.place("slope", x, gy_b - 1, gz, w, 2, 3, rcol, rot_z_deg=180.0, sub_col="BW_Roof")
            x += w
    peak_gz = 26 + roof_tiers * 3
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 + 4, peak_gz, 2, 2, 1, "dark_stone", sub_col="BW_Roof")
    for gz in range(32, 50, 3):
        bb.place("brick", 4, 11, gz, 2, 2, 3, "warm_gray" if (gz // 3) % 2 == 0 else "sand", sub_col="BW_Roof")
    bb.place("brick", 3, 10, 50, 4, 4, 1, "dark_stone", sub_col="BW_Roof")

    # -------------------------------------------------------------------------
    # C. 100% BRICK-BUILT LAYERED TREES (ZERO Spheres — Solid Interlocking Round Trunk + Brick Branches + Leaf Plates!)
    # -------------------------------------------------------------------------
    def build_brick_tree(tx: int, ty: int, height_bricks: int = 6, leaf_main: str = "meadow", leaf_hi: str = "lime"):
        for (rx, ry) in ((-1, 0), (2, 0), (0, -1), (0, 2)):
            bb.place("slope", tx + rx, ty + ry, 1, 1, 1, 2, "bark_brown", rot_z_deg=0, sub_col="BW_Trees")
        # Solid stacked 2x2 round interlocking brown brick trunk + upper brick support branches (ZERO disconnected offset!)
        for bi in range(height_bricks):
            bb.place("round", tx, ty, 1 + bi * 3, 2, 2, 3, "bark_brown" if bi % 2 == 0 else "cedar_brown", sub_col="BW_Trees")
        z_can = 1 + height_bricks * 3
        # Sturdy interlocking 1x2 branch brackets right under canopy
        bb.place("brick", tx - 1, ty, z_can - 2, 4, 2, 2, "bark_brown", sub_col="BW_Trees")
        canopy_layers = [
            (0,  [(-2, -1, 6, 4, leaf_main), (-1, -2, 4, 6, leaf_main)]),
            (2,  [(-3, -2, 8, 6, leaf_main), (-2, -3, 6, 8, "forest")]),
            (4,  [(-3, -1, 8, 4, leaf_hi),   (-2, -2, 6, 6, leaf_main)]),
            (6,  [(-2, -2, 6, 6, leaf_main), (-1, -1, 4, 4, leaf_hi)]),
            (8,  [(-1, -1, 4, 4, leaf_hi)]),
            (10, [( 0,  0, 2, 2, leaf_hi)]),
        ]
        for dz, slabs in canopy_layers:
            for (dx, dy, sw, sd, mk) in slabs:
                bb.place("brick", tx + dx, ty + dy, z_can + dz, sw, sd, 2, mk, sub_col="BW_Trees")
        bb.place("round", tx - 2, ty - 2, z_can + 4, 1, 1, 1, "coral", sub_col="BW_Trees")
        bb.place("round", tx + 3, ty - 1, z_can + 6, 1, 1, 1, "butter", sub_col="BW_Trees")

    build_brick_tree(-16, 4, height_bricks=6, leaf_main="meadow", leaf_hi="lime")
    build_brick_tree(13, 8, height_bricks=7, leaf_main="forest", leaf_hi="meadow")
    build_brick_tree(-20, 14, height_bricks=5, leaf_main="forest", leaf_hi="lime")

    # -------------------------------------------------------------------------
    # D. MESO TOY-BRICK STORYTELLING PROPS: Streetlamp, Bench, Garden Wall, Crates & Brick Flowers!
    # -------------------------------------------------------------------------
    # 1. Iconic Toy-Brick Streetlamp beside the pond & plaza (gz = 1..28)!
    lx, ly = 8, 2
    bb.place("brick", lx, ly, 1, 2, 2, 2, "charcoal", sub_col="BW_Props")
    for bi in range(6):
        bb.place("round", lx, ly, 3 + bi * 3, 1, 1, 3, "charcoal", sub_col="BW_Props")
    bb.place("brick", lx, ly, 21, 2, 2, 1, "charcoal", sub_col="BW_Props")
    bb.place("round", lx, ly, 22, 2, 2, 3, "trans_lamp", sub_col="BW_Props")  # Glowing frosted warm yellow brick!
    bb.place("brick", lx, ly, 25, 2, 2, 1, "charcoal", sub_col="BW_Props")
    bb.place("round", lx, ly, 26, 1, 1, 1, "gold", sub_col="BW_Props")
    # Soft subtle warm point glow inside lantern brick (restrained so cream wall behind NEVER clips!)
    ld = bpy.data.lights.new("BrickLamp_WarmGlow", "POINT")
    ld.energy, ld.color, ld.shadow_soft_size = 16.0, (1.0, 0.84, 0.50), 0.16
    _try(ld, "use_shadow", False)
    lo = bpy.data.objects.new("BrickLamp_WarmGlow", ld)
    lo.location = Vector(((lx + 1.0) * P, (ly + 1.0) * P, 23.5 * HP))
    link_to(lo, "Lights_BrickWorld")

    # 2. Colorful Brick-Built Park Bench on Left Plaza (gx in -11..-6, gy in -1..1)!
    bx0, by0 = -10, 0
    bb.place("brick", bx0, by0, 1, 1, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("brick", bx0 + 4, by0, 1, 1, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("tile", bx0, by0, 3, 5, 2, 1, "teal", sub_col="BW_Props")            # Smooth glossy teal seat!
    bb.place("brick", bx0, by0 + 1, 4, 5, 1, 3, "teal", sub_col="BW_Props")      # Bench backrest
    bb.place("tile", bx0, by0 + 1, 7, 5, 1, 1, "cedar_brown", sub_col="BW_Props")

    # 3. Low Interlocking Toy-Brick Garden Wall with Smooth Cream Cap Tiles flanking the house!
    for gx in range(-18, -9, 2):
        bb.place("brick", gx, 8, 1, 2, 1, 3, "sand" if (gx // 2) % 2 == 0 else "warm_gray", sub_col="BW_Props")
        bb.place("brick", gx, 8, 4, 2, 1, 3, "cream", sub_col="BW_Props")
        bb.place("tile", gx, 8, 7, 2, 1, 1, "coral", sub_col="BW_Props")
    for gx in range(9, 19, 2):
        bb.place("brick", gx, 8, 1, 2, 1, 3, "sand" if (gx // 2) % 2 == 0 else "warm_gray", sub_col="BW_Props")
        bb.place("brick", gx, 8, 4, 2, 1, 3, "cream", sub_col="BW_Props")
        bb.place("tile", gx, 8, 7, 2, 1, 1, "coral", sub_col="BW_Props")

    # 4. Stacked Colorful Toy-Brick Crates & Foreground Macro Hero Cluster (framed cleanly outside character boots!)
    for (cx, cy, cz, mk) in (
        (-10, -7, 1, "tangerine"), (-10, -7, 4, "butter"), (-8, -7, 1, "azure"),
        (  8, -6, 1, "coral"),     (  8, -4, 1, "teal"),   ( 8, -6, 4, "butter"),
    ):
        bb.place("brick", cx, cy, cz, 2, 2, 3, mk, sub_col="BW_Props")
    bb.place("tile", -10, -7, 7, 2, 2, 1, "cream", sub_col="BW_Props")

    # 5. Vibrant Toy-Brick Flower Clusters & Micro 1x1 Stud Scatter (3d-scene-life Micro Grounding!)
    flower_spots = [
        (-11, -3, "coral"), (-12, -2, "butter"), (-11, 2, "sky_pastel"),
        (-13, 6, "coral"), (-12, 6, "butter"), (10, 6, "coral"), (11, 6, "butter"),
        (9, -2, "sky_pastel"), (8, -2, "coral"), (7, -8, "butter"), (-9, -9, "coral"),
    ]
    for (fx, fy, fcol) in flower_spots:
        bb.place("round", fx, fy, 1, 1, 1, 2, "meadow", sub_col="BW_Micro")
        bb.place("flower", fx, fy, 3, 1, 1, 1, fcol, sub_col="BW_Micro")

    # Scattered 1x1 round smooth plastic pebbles & green leaf studs along plaza edges (strictly avoiding center hero pad!)
    for (px, py, mk) in (
        (-8, -8, "warm_gray"), (-6, -9, "sand"), (-10, -4, "lime"),
        (6, -8, "warm_gray"), (8, -7, "lime"), (6, 4, "sand"), (-7, 4, "lime"),
        (5, -3, "warm_gray"), (-5, -5, "sand"), (9, 0, "lime"),
    ):
        bb.place("round_tile" if mk != "lime" else "round", px, py, 1, 1, 1, 1, mk, sub_col="BW_Micro")

    return bb


# =============================================================================
# 4. Empirically Calibrated Brick Lighting (Derived from 7 Reference Clips!)
#    - Soft Key Sun + Cool Sky Fill + Gentle Warm Rim -> Beautiful satin reflections, ZERO blinding glare!
# =============================================================================

def setup_calibrated_brick_lighting(sc, width=1920, height=1080, samples=32):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
    sc.render.image_settings.file_format = "PNG"

    _try(sc.eevee, "taa_render_samples", samples)
    _try(sc.eevee, "use_raytracing", True)
    _try(sc.eevee, "use_fast_gi", True)
    _try(sc.eevee, "fast_gi_distance", 1.1)
    _try(sc.eevee, "use_shadows", True)
    _try(sc.eevee, "shadow_pool_size", "512")

    # AgX Punchy / Medium High Contrast matching 7-clip contrast_ratio (~5.5-7:1) with ZERO highlight blowouts!
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast")
    _try(sc.view_settings, "exposure", -0.14)

    # 1. Dual-Path Storybook Sky Dome (`Light Path -> Is Camera Ray`):
    #    - Camera sees vibrant storybook azure sky (like Roller Coasters & Ancient Jar outdoor refs!)
    #    - Scene diffuse/glossy rays receive restrained cool-blue ambient (0.24) -> crisp ~6:1 contrast, deep readable cool shadows,
    #      and silky tasteful reflections on glossy plastic bricks (ZERO washed-out flat ambient or blinding glare)!
    w = bpy.data.worlds.new("BrickWorld_CalibratedSky")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange")
    mr.clamp = True
    mr.inputs["From Min"].default_value = -0.05
    mr.inputs["From Max"].default_value = 0.52
    L.new(sep.outputs["Z"], mr.inputs["Value"])

    # Vibrant azure sky visible to camera
    ramp_cam = N.new("ShaderNodeValToRGB")
    ramp_cam.color_ramp.elements[0].position = 0.0
    ramp_cam.color_ramp.elements[0].color = (*hex_lin("#D8EFFC"), 1.0)
    em_c = ramp_cam.color_ramp.elements.new(0.24)
    em_c.color = (*hex_lin("#7CC2EE"), 1.0)
    ramp_cam.color_ramp.elements[-1].position = 0.80
    ramp_cam.color_ramp.elements[-1].color = (*hex_lin("#2A7ACC"), 1.0)
    L.new(mr.outputs["Result"], ramp_cam.inputs["Fac"])
    bg_cam = N.new("ShaderNodeBackground")
    bg_cam.inputs["Strength"].default_value = 0.86
    L.new(ramp_cam.outputs["Color"], bg_cam.inputs["Color"])

    # Restrained cool-blue sky dome for scene lighting & tasteful glossy brick reflections!
    ramp_lit = N.new("ShaderNodeValToRGB")
    ramp_lit.color_ramp.elements[0].position = 0.0
    ramp_lit.color_ramp.elements[0].color = (*hex_lin("#9AC4E8"), 1.0)
    ramp_lit.color_ramp.elements[-1].position = 0.78
    ramp_lit.color_ramp.elements[-1].color = (*hex_lin("#3C6EA8"), 1.0)
    L.new(mr.outputs["Result"], ramp_lit.inputs["Fac"])
    bg_lit = N.new("ShaderNodeBackground")
    bg_lit.inputs["Strength"].default_value = 0.24
    L.new(ramp_lit.outputs["Color"], bg_lit.inputs["Color"])

    lp = N.new("ShaderNodeLightPath")
    mix_sh = N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mix_sh.inputs["Fac"])
    L.new(bg_lit.outputs["Background"], mix_sh.inputs[1])
    L.new(bg_cam.outputs["Background"], mix_sh.inputs[2])
    out = N.new("ShaderNodeOutputWorld")
    L.new(mix_sh.outputs["Shader"], out.inputs["Surface"])

    # 2. Raking Warm Golden-Daylight Sun Key (carves rich 3D shadows across blank studs, roof slopes & brick seams!)
    kd = bpy.data.lights.new("Key_SoftDaylightSun", "SPOT")
    kd.energy = 6900.0
    kd.color = (1.0, 0.90, 0.74)        # Warm golden-daylight key matching ref rb_hi_warmth (+27)!
    kd.spot_size = math.radians(96.0)
    kd.spot_blend = 0.38
    kd.shadow_soft_size = 0.26          # Clean studio sun softness: crisp shadows + velvety stud crescent reflections!
    _try(kd, "use_shadow", True)
    _try(kd, "shadow_maximum_resolution", 0.015)
    ko = bpy.data.objects.new("Key_SoftDaylightSun", kd)
    ko.location = Vector((-6.4, -3.8, 5.9))
    ko.rotation_euler = (Vector((0.2, 0.8, 0.55)) - ko.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ko, "Lights_BrickWorld")

    # 3. Restrained Cool Sky-Bounce Softbox Fill (keeps shadows cool & colorful ~p05=32-42 without flattening contrast!)
    fd = bpy.data.lights.new("Fill_BroadSkySoftbox", "AREA")
    fd.shape = "RECTANGLE"
    fd.size, fd.size_y = 6.5, 4.5
    fd.energy = 68.0
    fd.color = (0.64, 0.84, 1.0)        # Cool azure fill creating authentic warm-key / cool-shadow split!
    _try(fd, "use_shadow", False)
    fo = bpy.data.objects.new("Fill_BroadSkySoftbox", fd)
    fo.location = Vector((5.0, -3.5, 3.6))
    fo.rotation_euler = (Vector((0.0, 0.4, 0.75)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    link_to(fo, "Lights_BrickWorld")

    # 4. Subtle Warm Rim Edge Kicker (separates felt silhouettes & beveled brick edges without hot patches!)
    rd = bpy.data.lights.new("Rim_WarmBevelKicker", "AREA")
    rd.shape = "RECTANGLE"
    rd.size, rd.size_y = 4.4, 2.6
    rd.energy = 125.0
    rd.color = (1.0, 0.86, 0.65)
    _try(rd, "use_shadow", False)
    ro = bpy.data.objects.new("Rim_WarmBevelKicker", rd)
    ro.location = Vector((3.2, 4.6, 3.6))
    ro.rotation_euler = (Vector((0.0, 0.6, 0.9)) - ro.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ro, "Lights_BrickWorld")


# =============================================================================
# 5. CLI Entrypoint: Save brick_world_v1.blend + Render Wide, Macro Close-Up & Cast-in-World!
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {"workspace": Path.cwd(), "samples": 32}
    for k in ("--workspace", "--samples"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                key = k.lstrip("-").replace("-", "_")
                opts[key] = int(argv[idx + 1]) if key == "samples" else Path(argv[idx + 1])
    return opts


def main():
    t0 = time.time()
    opts = parse_args()
    ws = Path(opts["workspace"]).resolve()
    out_blend = ws / "assets" / "environment" / "brick_world_v1.blend"
    rdir = ws / "renders" / "brick_world"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    rdir.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    print("[brick_world] Building realistic ABS plastic palette (micro-scratches + restrained reflections)...", flush=True)
    mats = build_brick_palette()

    print("[brick_world] Constructing 100% interlocking toy-brick world (blank smooth studs, crisp bevels)...", flush=True)
    bb = build_toy_brick_world(mats)
    print(f"[brick_world] Assembled {bb.count} interlocking toy bricks using {len(_BRICK_MESH_CACHE)} shared prototypes!", flush=True)

    setup_calibrated_brick_lighting(sc, width=1920, height=1080, samples=opts["samples"])

    # Create Main Wide Establishing Camera framing FULL townhouse + ridge + chimney + both brick trees + pond + bench + clouds!
    cd = bpy.data.cameras.new("Cam_BrickWorld")
    cd.lens = 50.0
    cd.sensor_width = 36.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 5.6
    co = bpy.data.objects.new("Cam_BrickWorld", cd)
    co.location = Vector((-2.15, -6.20, 2.55))
    tgt_wide = Vector((0.05, 0.95, 1.15))
    co.rotation_euler = (tgt_wide - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.dof.focus_distance = (tgt_wide - co.location).length
    link_to(co, "Lights_BrickWorld")
    sc.camera = co

    # Save clean standalone brick_world_v1.blend BEFORE adding temporary cast preview!
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[brick_world] Saved standalone brick world: {out_blend}", flush=True)

    # Render 1: Clean Wide Composition (`brick_world_wide_v1.png`)
    wide_png = rdir / "brick_world_wide_v1.png"
    sc.render.filepath = str(wide_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world] Rendered {wide_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 2: Macro Close-Up inspecting Blank Smooth Studs, Crisp Bevels, Micro-Scratches & Tasteful Reflections!
    co.location = Vector((1.84, -1.68, 0.62))
    tgt_cu = Vector((0.98, -0.58, 0.24))
    co.rotation_euler = (tgt_cu - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 72.0
    cd.dof.aperture_fstop = 4.0
    cd.dof.focus_distance = (tgt_cu - co.location).length
    cu_png = rdir / "brick_world_closeup_v1.png"
    sc.render.filepath = str(cu_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world] Rendered {cu_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 3: Hybrid Style Proof — Felt-Chibi Characters standing RIGHT INSIDE the Glossy Toy Brick World!
    try:
        from felt_chibi_factory import REACTION_PRESETS, apply_reaction_pose, build_chibi_from_recipe, load_archetypes

        archs = load_archetypes()
        placements = [
            ("explorer",    (-0.80, -0.22, HP),  14.0, REACTION_PRESETS["Happy"]),
            ("storyteller", ( 0.00, -0.26, HP),  -2.0, archs["storyteller"]["lineup_pose"]),
            ("inventor",    ( 0.82, -0.36, HP), -16.0, REACTION_PRESETS["Thinking"]),
        ]
        for akey, loc, yaw_deg, pose_spec in placements:
            piv, arm, parts = build_chibi_from_recipe(archs[akey], prefix=f"Cast_{akey}_")
            piv.location = Vector(loc)
            piv.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)), "XYZ")
            apply_reaction_pose(arm, parts, pose_spec)

        # Crisp Full-Body Cast-in-World Hero Framing showing ALL 3 felt-chibi puppets head-to-shoes inside the gleaming brick plaza!
        co.location = Vector((-0.62, -4.45, 1.10))
        tgt_cast = Vector((0.02, 0.05, 0.62))
        co.rotation_euler = (tgt_cast - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 54.0
        cd.dof.aperture_fstop = 4.5
        cd.dof.focus_distance = (tgt_cast - co.location).length
        cast_png = rdir / "brick_world_with_cast_v1.png"
        sc.render.filepath = str(cast_png)
        ts = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[brick_world] Rendered {cast_png.name} in {time.time() - ts:.1f}s", flush=True)
    except Exception:
        traceback.print_exc()

    print(f"[brick_world] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
