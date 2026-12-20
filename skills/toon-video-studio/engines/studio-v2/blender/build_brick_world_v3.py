"""build_brick_world_v3.py: Crisp Blue-Sky Daylight Toy-Brick Village World (Blender 5.3 EEVEE + AgX).

Preserves 100% of the approved `M_Brick_ABS_Master` plastic shader (plain smooth blank studs,
beveled edges, crossed micro-scratches, Subsurface 0.10, velvety coat reflections), the hero
2-story cottage, and front courtyard storytelling props — while upgrading the 4 required pillars:

1. Vivid Clear Blue Sky & Warm-Sun vs Cool-Blue-Shadow Cinema Lighting:
   - `ShaderNodeTexSky` (`MULTIPLE_SCATTERING` — Blender 5.3's Nishita physical sky),
     `sun_disc=False`, `air_density=1.0`, `aerosol_density=0.20`, `ozone_density=3.4`,
     `sun_elevation=38°`, `World Background Strength=0.95`.
   - Crisp warm-white `SUN` light (`#FFF4E0`, ~5400K, `energy=4.2`, `angle=2.8°`, `38°` elevation)
     aligned with sky azimuth for clean sunlit highlights vs pure cool sky-blue shadows.
   - Balanced gentle 2700K interior & streetlamp practical lights.
   - Blender 5.3 Compositor:
     * Blue Aerial Perspective `Mist Pass` starting behind hero house mixed with `#9ECBF8` (0.20).
     * `Color Balance` (`Lift/Gamma/Gain`): Lift `(0.95,0.99,1.05)`, Gamma `(0.98,1.00,1.02)`, Gain `(1.02,1.01,0.99)`.
     * Ultra-subtle `Fog Glow` (`Threshold=2.4`, `Strength=0.08`) — zero yellow haze.
     * `AgX - Punchy` with calibrated exposure for vivid blue sky without white blowout.
2. Hero-Grade Background Cottages + Varied Rotations (`+26°`, `-18°`, `-28°`, `+22°`, `-32°`, `+36°`):
   - Projecting triangular pitched gables + bargeboard trim, recessed mullioned windows behind glass,
     colorful shutters, overflowing flowerboxes, detailed stepped chimneys + optional smoke,
     varied wall/roof/shutter palettes, heights & picket fences.
3. Organic Tree Clusters & Sculpted Rolling Hills + Winding Village Road:
   - ZERO straight horizon pine lineup! Asymmetric multi-species clusters (pines of varied greens/tiers
     + layered broadleaf trees + low bushes) leaving natural blue-sky breathing gaps.
   - Curved organic terraced rolling brick hills framing a winding stone village lane vanishing into hills.
4. Refined Left-Side 3/4 Camera Perspective (`wide` & `with_cast`) highlighting hero side-wall depth
   and opening the sightline toward the curving lane, angled cottages, and rolling hills.

Outputs:
    assets/environment/brick_world_v3.blend
    renders/brick_world_v3/brick_world_v3_wide.png
    renders/brick_world_v3/brick_world_v3_closeup.png
    renders/brick_world_v3/brick_world_v3_with_cast.png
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
from mathutils import Euler, Vector

# Make felt-chibi-characters factory importable for the Cast-in-World proof render!
SKILLS_ROOT = Path(__file__).resolve().parents[4]
FELT_FACTORY_DIR = SKILLS_ROOT / "felt-chibi-characters" / "scripts"
if str(FELT_FACTORY_DIR) not in sys.path:
    sys.path.insert(0, str(FELT_FACTORY_DIR))


# =============================================================================
# 0. Authentic Toy-Brick Grid Constants & Safe Blender 5.2/5.3 Helpers
# =============================================================================

P = 0.120           # 1 horizontal stud pitch (12cm in puppet space -> 0.95m puppet = ~6.6 bricks tall)
HP = 0.048          # 1 plate height (0.40 * P)
HB = 3.0 * HP       # 1 full brick height (0.144m = exact 5:6 classic toy brick ratio)
STUD_R = 0.036      # 0.30 * P -> 0.60 * P stud diameter (plain smooth blank top, zero logos!)
STUD_H = 0.0216     # 0.18 * P stud height
SEAM = 0.0020       # 2mm per-side interlocking clearance -> crisp readable brick seams
BEVEL_W = 0.0036    # Crisp beveled plastic edges catching warm sunlight highlights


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


def _get_input(node, name: str, sock_type: str = None):
    for inp in node.inputs:
        if inp.name == name and (sock_type is None or inp.type == sock_type):
            return inp
    return None


def _get_output(node, name: str, sock_type: str = None):
    for out in node.outputs:
        if out.name == name and (sock_type is None or out.type == sock_type):
            return out
    return None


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


# =============================================================================
# 1. APPROVED Toy-Brick ABS & Optical Materials (Unchanged `M_Brick_ABS_Master`!)
#    - 6 compiled shaders total powering 32+ vibrant brick hues on Intel Arc!
# =============================================================================

BRICK_HEX_PALETTE = {
    # Warm stone, plaster & tile range (varied multi-tone courtyard tiles!)
    "cream":         "#F5E9CE",
    "warm_cream":    "#EFE0BC",
    "sand":          "#DBC398",
    "honey_tan":     "#CCA978",
    "pale_stone":    "#CFC8BA",
    "warm_gray":     "#A8A196",
    "dark_stone":    "#666462",
    "charcoal":      "#272B30",
    # Vibrant storybook brick primaries & terracotta
    "butter":        "#EBB838",
    "butter_soft":   "#EED06E",
    "sage_wall":     "#C8D6B8",
    "peach_wall":    "#F0CBB0",
    "coral":         "#CF4030",
    "terracotta":    "#A83F28",
    "brick_red":     "#8E2A22",
    "tangerine":     "#E67A28",
    "amber_roof":    "#D66822",
    "slate_roof":    "#4A667E",
    "pink_lotus":    "#E2546E",
    # Blues & teals
    "azure":         "#247AD0",
    "teal":          "#1F9296",
    "teal_deep":     "#0E748C",
    "sky_pastel":    "#72BCE4",
    # Rich natural toy-brick greens (multi-shade pines, broadleaf canopies & rolling hills!)
    "forest":        "#1B4D2B",
    "pine_dark":     "#164028",
    "pine_sage":     "#2A6A46",
    "meadow":        "#2F7C3A",
    "olive":         "#62922E",
    "lime":          "#88BE36",
    # Woods, pots & accents
    "bark_brown":    "#59321A",
    "cedar_brown":   "#8C5224",
    "warm_wood":     "#A86B36",
    "pot_clay":      "#A84F2A",
    "gold":          "#E2A224",
    "white_pure":    "#F5F0E2",
    # Optical / Special bucket keys
    "clear_glass":   "#FFEBD0",
    "pond_water":    "#24A8CA",
    "smoke_clear":   "#FFF6EA",
    "lantern_glow":  "#FFB22C",
    "interior_glow": "#E87A18",
    "warm_wall_in":  "#6C3F1E",
}


def make_master_abs_plastic_mat(
    name: str = "M_Brick_ABS_Master",
    rough_base: float = 0.16,
    coat_weight: float = 0.38,
    coat_rough: float = 0.11,
    scratch_str: float = 0.048,
    ao_str: float = 0.45,
    sss_weight: float = 0.10,
):
    """APPROVED v2 ABS plastic shader — kept 100% verbatim!"""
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

    # 1. Per-Object Color + Crisp Seam Ambient Occlusion
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 6
    ao.inputs["Distance"].default_value = 0.055
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.10
    ao_r.color_ramp.elements[0].color = (0.34, 0.33, 0.37, 1.0)
    ao_r.color_ramp.elements[1].position = 0.85
    ao_r.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_r.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_str
    L.new(oinfo.outputs["Color"], ao_mul.inputs["A"])
    L.new(ao_r.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    # 2. Subtle Crossed Micro-Scratches + Play-Wear Roughness Modulation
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
    ramp_sc1.color_ramp.elements[0].position = 0.63
    ramp_sc1.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_sc1.color_ramp.elements[1].position = 0.75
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
    ramp_sc2.color_ramp.elements[0].position = 0.65
    ramp_sc2.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    ramp_sc2.color_ramp.elements[1].position = 0.77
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
    mr_wear.inputs["To Min"].default_value = max(0.08, rough_base - 0.032)
    mr_wear.inputs["To Max"].default_value = min(0.50, rough_base + 0.042)
    L.new(ns_wear.outputs["Fac"], mr_wear.inputs["Value"])

    r_add = N.new("ShaderNodeMath")
    r_add.operation = "MULTIPLY_ADD"
    r_add.inputs[1].default_value = 0.16
    L.new(sc_max.outputs[0], r_add.inputs[0])
    L.new(mr_wear.outputs["Result"], r_add.inputs[2])
    L.new(r_add.outputs[0], bsdf.inputs["Roughness"])

    # Delicate micro-scratch bump indented slightly into glossy plastic
    h_mix = N.new("ShaderNodeMath")
    h_mix.operation = "MULTIPLY_ADD"
    h_mix.inputs[1].default_value = -0.90
    L.new(sc_max.outputs[0], h_mix.inputs[0])
    w_s = N.new("ShaderNodeMath")
    w_s.operation = "MULTIPLY"
    w_s.inputs[1].default_value = 0.12
    L.new(ns_wear.outputs["Fac"], w_s.inputs[0])
    L.new(w_s.outputs[0], h_mix.inputs[2])

    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = scratch_str
    bp.inputs["Distance"].default_value = 0.0012
    L.new(h_mix.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    # Real ABS Optical + Subsurface Translucent Edge Warmth
    _set_input(bsdf, "IOR", 1.54)
    _set_input(bsdf, "Specular IOR Level", 0.52)
    _set_input(bsdf, "Coat Weight", coat_weight)
    _set_input(bsdf, "Coat Roughness", coat_rough)
    _set_input(bsdf, "Subsurface Weight", sss_weight)
    _set_input(bsdf, "Subsurface Scale", 0.018)
    _set_input(bsdf, "Subsurface Radius", (1.0, 0.72, 0.42))
    _try(mat, "use_sss_translucency", True)
    return mat


def make_translucent_optical_mat(
    name: str,
    hex_col: str,
    alpha: float = 0.30,
    rough: float = 0.06,
    coat: float = 0.85,
    coat_rough: float = 0.05,
    emission_hex: str = None,
    emission_str: float = 0.0,
    cast_shadow: bool = False,
):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    _try(mat, "surface_render_method", "BLENDED")
    _try(mat, "use_transparency_overlap", False)
    _try(mat, "use_transparent_shadow", not cast_shadow)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    _set_input(bsdf, "Base Color", (*hex_lin(hex_col), 1.0))
    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "IOR", 1.50)
    _set_input(bsdf, "Specular IOR Level", 0.65)
    _set_input(bsdf, "Coat Weight", coat)
    _set_input(bsdf, "Coat Roughness", coat_rough)
    _set_input(bsdf, "Alpha", alpha)
    if emission_str > 0.0:
        _set_input(bsdf, "Emission Color", (*hex_lin(emission_hex or hex_col), 1.0))
        _set_input(bsdf, "Emission Strength", emission_str)
    return mat


def make_emissive_glow_mat(name: str, hex_col: str, emission_str: float = 4.0, rough: float = 0.14):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    col = (*hex_lin(hex_col), 1.0)
    _set_input(bsdf, "Base Color", col)
    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Coat Weight", 0.40)
    _set_input(bsdf, "Emission Color", col)
    _set_input(bsdf, "Emission Strength", emission_str)
    return mat


def build_brick_palette() -> dict:
    """Only 6 fast compiled shaders; M_Brick_ABS_Master stays identical to approved v2!"""
    return {
        "abs":           make_master_abs_plastic_mat("M_Brick_ABS_Master", rough_base=0.16, coat_weight=0.38, coat_rough=0.11, scratch_str=0.048, ao_str=0.45, sss_weight=0.10),
        "clear_glass":   make_translucent_optical_mat("M_Brick_ClearGlass", "#EEF6FF", alpha=0.18, rough=0.04, coat=0.92, coat_rough=0.04, emission_hex="#FFD598", emission_str=0.04),
        "pond_water":    make_translucent_optical_mat("M_Brick_PondWater",  "#18B6DC", alpha=0.42, rough=0.03, coat=0.96, coat_rough=0.02, emission_hex="#1496BA", emission_str=0.08),
        "smoke_clear":   make_translucent_optical_mat("M_Brick_SmokeClear", "#F6FAFF", alpha=0.32, rough=0.14, coat=0.65, coat_rough=0.10, emission_hex="#EBF4FF", emission_str=0.18),
        "lantern_glow":  make_emissive_glow_mat("M_Brick_LanternGlow",  "#FFC448", emission_str=4.5, rough=0.12),
        "interior_glow": make_emissive_glow_mat("M_Brick_InteriorGlow", "#EA8B26", emission_str=1.6, rough=0.35),
    }


# =============================================================================
# 2. Modular Toy-Brick Prototype Mesh Cache (Linked Data = Fast on Intel Arc!)
# =============================================================================

_BRICK_MESH_CACHE = {}
SPECIAL_BUCKETS = {"clear_glass", "pond_water", "smoke_clear", "lantern_glow", "interior_glow"}


def _add_blank_stud(bm, cx: float, cy: float, z_top: float, segs: int = 16):
    """Completely plain, smooth, blank cylindrical toy-brick stud with crisp top chamfer (ZERO logos!)."""
    ch = 0.0028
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
    bm.faces.new(ring2)


def get_brick_mesh(kind: str, sx: int, sy: int, h_plates: int, mat_key: str, mats: dict):
    mat_bucket = mat_key if mat_key in SPECIAL_BUCKETS else "abs"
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
        hw, hd = W * 0.5, D * 0.5
        lip_h = HP * 0.42
        back_top_y = hd - P + SEAM if sy >= 2 else hd - P * 0.35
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
        if sy >= 2:
            st_y = ((sy - 1) * 0.5) * P
            for ix in range(sx):
                st_x = (ix - (sx - 1) * 0.5) * P
                _add_blank_stud(bm, st_x, st_y, H)

    elif kind == "slope_tile":
        hw, hd = W * 0.5, D * 0.5
        lip_h = HP * 0.38
        back_top_y = hd - P * 0.35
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

    elif kind == "round":
        rad = min(sx, sy) * P * 0.5 - SEAM
        segs = 24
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

    elif kind == "pot":
        r_bot = min(sx, sy) * P * 0.38
        r_top = min(sx, sy) * P * 0.52
        r_lip = r_top + 0.008
        segs = 20
        prof = [(r_bot, 0.0), (r_top * 0.96, H * 0.78), (r_lip, H * 0.80), (r_lip, H), (r_top * 0.86, H)]
        rings = [[bm.verts.new((r * math.cos(2 * math.pi * s / segs), r * math.sin(2 * math.pi * s / segs), z)) for s in range(segs)] for (r, z) in prof]
        for i in range(len(rings) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    elif kind == "flower":
        segs = 36
        r_base = P * 0.46
        pts_2d = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            r = r_base * (0.74 + 0.26 * math.cos(5.0 * a))
            pts_2d.append((r * math.cos(a), r * math.sin(a)))
        v_bot = [bm.verts.new((x, y, 0.0)) for (x, y) in pts_2d]
        v_top = [bm.verts.new((x, y, H)) for (x, y) in pts_2d]
        bm.faces.new(list(reversed(v_bot)))
        bm.faces.new(v_top)
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((v_bot[s], v_bot[sn], v_top[sn], v_top[s]))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0020, segments=1, affect="EDGES", clamp_overlap=True)
        _add_blank_stud(bm, 0.0, 0.0, H, segs=14)

    elif kind == "cone_pine":
        r_bot = sx * P * 0.52
        r_top = sx * P * 0.16
        segs = 8
        prof = [(r_bot, 0.0), (r_bot * 0.98, H * 0.14), (r_top, H * 0.94), (r_top * 0.85, H)]
        rings = [[bm.verts.new((r * math.cos(2 * math.pi * s / segs), r * math.sin(2 * math.pi * s / segs), z)) for s in range(segs)] for (r, z) in prof]
        for i in range(len(rings) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    elif kind == "wheel":
        r_out = sx * P * 0.50
        r_in = r_out * 0.62
        w_t = H * 0.45
        segs = 20
        for s in range(segs):
            a0 = 2 * math.pi * s / segs
            a1 = 2 * math.pi * ((s + 1) % segs) / segs
            pts = [
                (r_out * math.cos(a0), -w_t, r_out * math.sin(a0)),
                (r_out * math.cos(a1), -w_t, r_out * math.sin(a1)),
                (r_out * math.cos(a1),  w_t, r_out * math.sin(a1)),
                (r_out * math.cos(a0),  w_t, r_out * math.sin(a0)),
                (r_in  * math.cos(a0), -w_t, r_in  * math.sin(a0)),
                (r_in  * math.cos(a1), -w_t, r_in  * math.sin(a1)),
                (r_in  * math.cos(a1),  w_t, r_in  * math.sin(a1)),
                (r_in  * math.cos(a0),  w_t, r_in  * math.sin(a0)),
            ]
            vs = [bm.verts.new(p) for p in pts]
            bm.faces.new((vs[0], vs[1], vs[2], vs[3]))
            bm.faces.new((vs[7], vs[6], vs[5], vs[4]))
            bm.faces.new((vs[4], vs[5], vs[1], vs[0]))
            bm.faces.new((vs[3], vs[2], vs[6], vs[7]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)

    elif kind == "hill_mound":
        # Rounded elliptical stepped toy-brick hillside terrace plate (smooth curved outer rim + blank bevel!)
        rx = sx * P * 0.50
        ry = sy * P * 0.50
        segs = 20
        ch = min(BEVEL_W * 1.4, H * 0.18)
        prof = [(1.0, 0.0), (1.0, H - ch), (0.985, H)]
        rings = [[bm.verts.new((rx * rf * math.cos(2 * math.pi * s / segs), ry * rf * math.sin(2 * math.pi * s / segs), z)) for s in range(segs)] for (rf, z) in prof]
        for i in range(len(rings) - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        area = f.calc_area()
        is_flat_cap = (abs(f.normal.z) > 0.995 and area > 0.0010)
        is_large_flat = (area > 0.0018)
        f.smooth = not (is_flat_cap or is_large_flat)

    mesh = bpy.data.meshes.new(f"Proto_{kind}_{sx}x{sy}x{h_plates}_{mat_bucket}")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats[mat_bucket])
    _BRICK_MESH_CACHE[cache_key] = mesh
    return mesh


class BrickBuilder:
    def __init__(self, mats: dict, col_name: str = "Brick_World_v3"):
        self.mats = mats
        self.col = get_col(col_name)
        self.count = 0

    def place(
        self,
        kind: str,
        gx: float,
        gy: float,
        gz_plates: float,
        sx: int,
        sy: int,
        h_plates: int,
        mat_key: str,
        rot_z_deg: float = 0.0,
        sub_col: str = None,
        parent=None,
        scale_xyz=None,
        rot_xyz_deg=None,
    ):
        m = get_brick_mesh(kind, sx, sy, h_plates, mat_key, self.mats)
        self.count += 1
        obj = bpy.data.objects.new(f"B_{self.count:04d}_{kind}_{mat_key}", m)
        obj.color = (*hex_lin(BRICK_HEX_PALETTE[mat_key]), 1.0)
        if abs(rot_z_deg % 180.0 - 90.0) < 1.0:
            cx = (gx + sy * 0.5) * P
            cy = (gy + sx * 0.5) * P
        else:
            cx = (gx + sx * 0.5) * P
            cy = (gy + sy * 0.5) * P
        obj.location = Vector((cx, cy, gz_plates * HP))
        if rot_xyz_deg is not None:
            obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot_xyz_deg), "XYZ")
        elif abs(rot_z_deg) > 1e-3:
            obj.rotation_euler = Euler((0.0, 0.0, math.radians(rot_z_deg)), "XYZ")
        if scale_xyz is not None:
            obj.scale = Vector(scale_xyz)
        if parent is not None:
            obj.parent = parent
        target = get_col(sub_col, self.col) if sub_col else self.col
        target.objects.link(obj)
        return obj

    def place_wall_course_x(self, gx0: int, gx1: int, gy: int, gz_p: int, h_p: int, mat_key: str, stagger: bool = False, skip_ranges=(), sub_col=None, parent=None):
        x = gx0
        first = True
        while x < gx1:
            skipped = False
            for a, b in skip_ranges:
                if a <= x < b:
                    x = b
                    skipped = True
                    break
            if skipped:
                continue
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
            self.place("brick", x, gy, gz_p, w, 1, h_p, mat_key, sub_col=sub_col, parent=parent)
            x += w

    def place_wall_course_y(self, gx: int, gy0: int, gy1: int, gz_p: int, h_p: int, mat_key: str, stagger: bool = False, skip_ranges=(), sub_col=None, parent=None):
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
            self.place("brick", gx, y, gz_p, 1, d, h_p, mat_key, sub_col=sub_col, parent=parent)
            y += d


# =============================================================================
# 3. Modular Craft Builders: Organic Trees, Multi-Tone Pines, Rolling Hills & Hero-Grade Cottages!
# =============================================================================

def build_organic_broadleaf_tree(bb: BrickBuilder, tx: float, ty: float, tz_p: int = 1, height_bricks: int = 7, scale_canopy: float = 1.0, seed: int = 42, sub_col: str = "BW_Trees", parent=None):
    """Asymmetric multi-plate layered brick tree (dark underside -> meadow mid -> olive/lime sunlit tips!)."""
    rng = random.Random(seed)
    for (rx, ry, rot) in ((-1, 0, 90), (2, 0, -90), (0, -1, 0), (1, 2, 180)):
        bb.place("slope", tx + rx, ty + ry, tz_p, 1, 1, 2, "bark_brown", rot_z_deg=rot, sub_col=sub_col, parent=parent)
    for bi in range(height_bricks):
        mk = "bark_brown" if bi % 2 == 0 else "cedar_brown"
        bb.place("round", tx, ty, tz_p + bi * 3, 2, 2, 3, mk, sub_col=sub_col, parent=parent)
    z_can = tz_p + height_bricks * 3
    bb.place("brick", tx - 2, ty, z_can - 2, 6, 2, 2, "bark_brown", sub_col=sub_col, parent=parent)
    bb.place("brick", tx, ty - 2, z_can - 2, 2, 6, 2, "bark_brown", sub_col=sub_col, parent=parent)

    s = scale_canopy
    bough_specs = [
        (0,  [(-4, -2, 4, 4, 1, "pine_dark"), (1, -3, 4, 4, 1, "pine_dark"), (-3, 1, 4, 3, 1, "forest"), (2, 0, 4, 4, 1, "forest")]),
        (1,  [(-5, -1, 3, 3, 1, "forest"),    (-2, -4, 4, 3, 1, "pine_dark"), (2, -2, 4, 4, 1, "forest"), (-2, 2, 5, 3, 1, "pine_dark"), (3, 1, 3, 3, 1, "meadow")]),
        (2,  [(-4, -3, 4, 4, 1, "forest"),    (0, -4, 4, 3, 1, "meadow"),     (-4, 0, 4, 4, 1, "meadow"), (1, -1, 5, 4, 1, "forest"), (-1, 2, 4, 3, 1, "forest")]),
        (3,  [(-3, -2, 4, 4, 1, "meadow"),    (1, -3, 3, 3, 1, "olive"),      (-3, 1, 3, 3, 1, "meadow"), (2, 0, 4, 3, 1, "meadow")]),
        (4,  [(-4, -1, 3, 3, 1, "meadow"),    (-1, -3, 4, 4, 1, "olive"),     (1, -1, 4, 3, 1, "olive"),  (-2, 1, 4, 3, 1, "meadow")]),
        (5,  [(-2, -2, 4, 4, 1, "olive"),     (0, -1, 3, 3, 1, "lime"),       (-3, 0, 2, 2, 1, "olive")]),
        (6,  [(-1, -2, 3, 3, 1, "olive"),     (1, -1, 2, 2, 1, "lime")]),
        (7,  [( 0, -1, 2, 2, 1, "lime")]),
    ]
    for dz, plates in bough_specs:
        for (dx, dy, sw, sd, hp, mk) in plates:
            if s < 0.85 and abs(dx) >= 4:
                continue
            ox = int(round(dx * s))
            oy = int(round(dy * s))
            bb.place("brick", tx + ox, ty + oy, z_can + dz, sw, sd, hp, mk, sub_col=sub_col, parent=parent)
    for _ in range(10):
        dx = rng.randint(-4, 4)
        dy = rng.randint(-3, 3)
        dz = rng.randint(1, 5)
        mk = rng.choice(("lime", "olive", "meadow"))
        bb.place("brick", tx + dx, ty + dy, z_can + dz, rng.choice((1, 2)), 1, 1, mk, sub_col=sub_col, parent=parent)


def build_brick_pine_tree(bb: BrickBuilder, tx: float, ty: float, tz_p: int = 1, tiers: int = 5, tone_set=("pine_dark", "forest"), scale: float = 1.0, sub_col: str = "BW_Trees"):
    """Tiered beveled toy-brick pine with varied green palette & scale for organic woodland clusters!"""
    piv = bpy.data.objects.new(f"Pine_{int(tx)}_{int(ty)}", None)
    piv.location = Vector(((tx + 1.0) * P, (ty + 1.0) * P, tz_p * HP))
    piv.scale = Vector((scale, scale, scale))
    get_col(sub_col, bb.col).objects.link(piv)

    bb.place("round", -1.0, -1.0, 0, 2, 2, 4, "bark_brown", sub_col=sub_col, parent=piv)
    cur_z = 3
    for i in range(tiers):
        w = max(2, (tiers - i) + 1)
        h_p = 4 if i < tiers - 1 else 5
        mk = tone_set[i % len(tone_set)]
        bb.place("cone_pine", -w * 0.5, -w * 0.5, cur_z, w, w, h_p, mk, rot_z_deg=(i * 22.5 + tx * 7.0), sub_col=sub_col, parent=piv)
        cur_z += h_p - 1
    bb.place("round", -0.5, -0.5, cur_z, 1, 1, 2, "meadow" if "meadow" not in tone_set else "olive", sub_col=sub_col, parent=piv)


def build_brick_bush(bb: BrickBuilder, bx: float, by: float, bz_p: int = 1, w: int = 4, d: int = 3, h_layers: int = 3, seed: int = 7, sub_col: str = "BW_Foliage"):
    rng = random.Random(seed)
    for l in range(h_layers):
        mk = ("forest", "meadow", "olive", "lime")[min(l, 3)]
        sw = max(2, w - l)
        sd = max(2, d - (l // 2))
        ox = rng.choice((0, 1)) if l > 0 else 0
        bb.place("brick", bx + ox, by, bz_p + l * 2, sw, sd, 2, mk, sub_col=sub_col)
        if l < h_layers - 1:
            bb.place("brick", bx + rng.randint(0, max(1, w - 2)), by + rng.randint(0, max(1, d - 2)), bz_p + l * 2 + 1, 2, 2, 1, "olive" if l == 0 else "lime", sub_col=sub_col)


def build_rolling_brick_hill(bb: BrickBuilder, cx_g: float, cy_g: float, base_gz: int, rx_s: int, ry_s: int, tiers: int, step_p: int = 2, palette=("meadow", "olive", "lime"), seed: int = 1):
    """Organic rounded elliptical terraced green toy-brick hill mound (ZERO blocky rectangular stair-pyramids!)."""
    rng = random.Random(seed)
    for t in range(tiers):
        frac = t / max(1, tiers)
        cur_rx = max(8, int(round(rx_s * (1.0 - 0.56 * (frac ** 1.15)))))
        cur_ry = max(8, int(round(ry_s * (1.0 - 0.50 * (frac ** 1.15)))))
        ox = rng.uniform(-1.0, 1.0) * (1.0 - frac)
        oy = rng.uniform(-0.7, 0.7) * (1.0 - frac)
        mk = palette[min(len(palette) - 1, int(frac * len(palette) + 0.20))]
        bb.place("hill_mound", cx_g + ox - cur_rx * 0.5, cy_g + oy - cur_ry * 0.5, base_gz + t * step_p, cur_rx, cur_ry, step_p, mk, sub_col="BW_FarHills")
        if t % 2 == 0 and t < tiers - 1:
            for a_deg in (-130, -90, -50):
                a = math.radians(a_deg)
                sx_st = cx_g + ox + (cur_rx * 0.39) * math.cos(a)
                sy_st = cy_g + oy + (cur_ry * 0.39) * math.sin(a)
                bb.place("brick", sx_st - 1, sy_st - 1, base_gz + (t + 1) * step_p, 2, 2, 1, "olive" if mk == "meadow" else "lime", sub_col="BW_FarHills")


def compute_hill_height_plates(gx: float, gy: float, hill_mounds) -> float:
    """Exact height (in plates) of the tallest rolling elliptical hill mound under `(gx, gy)` so ZERO props float or sink!"""
    best = 1.0
    for (cx_g, cy_g, bgz, rx_s, ry_s, tiers, stp, _pal, _sd) in hill_mounds:
        for t in range(tiers - 1, -1, -1):
            frac = t / max(1, tiers)
            cur_rx = max(8, int(round(rx_s * (1.0 - 0.56 * (frac ** 1.15))))) * 0.49
            cur_ry = max(8, int(round(ry_s * (1.0 - 0.50 * (frac ** 1.15))))) * 0.49
            val = ((gx - cx_g) / max(1.0, cur_rx)) ** 2 + ((gy - cy_g) / max(1.0, cur_ry)) ** 2
            if val <= 1.0:
                best = max(best, float(bgz + (t + 1) * stp))
                break
    return best


def build_hero_style_bg_cottage(
    bb: BrickBuilder,
    loc_xyz,
    rot_z_deg: float = 0.0,
    scale: float = 1.0,
    wall_col: str = "warm_cream",
    trim_col: str = "white_pure",
    roof_main: str = "coral",
    roof_alt: str = "tangerine",
    shutter_col: str = "azure",
    ground_courses: int = 6,
    has_cross_gable: bool = True,
    has_awning: bool = False,
    has_smoke: bool = False,
    name: str = "BG_Cottage",
):
    """HERO-GRADE Background Village Cottage with projecting pitched triangular gables, bargeboard trims,
    recessed glass windows + mullions + shutters + overflowing flowerboxes, stone plinth, corner quoins,
    stepped chimney + optional smoke, and cedar picket fence!"""
    piv = bpy.data.objects.new(name, None)
    piv.location = Vector(loc_xyz)
    piv.rotation_euler = Euler((0.0, 0.0, math.radians(rot_z_deg)), "XYZ")
    piv.scale = Vector((scale, scale, scale))
    get_col("BW_VillageCottages", bb.col).objects.link(piv)

    w_s, d_s = 16, 11
    hx0, hx1 = -w_s // 2, w_s // 2       # -8..8
    hy0, hy1 = -d_s // 2, d_s // 2       # -5..6
    sc = "BW_VillageCottages"

    # 1. Ground Stone Plinth (2 courses: dark_stone + warm_gray)
    for ci, gz in enumerate((0, 3)):
        mk = "dark_stone" if ci == 0 else "warm_gray"
        bb.place_wall_course_x(hx0, hx1, hy0, gz, 3, mk, stagger=(ci % 2 == 1), skip_ranges=[(-2, 2)], sub_col=sc, parent=piv)
        bb.place_wall_course_x(hx0, hx1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 1), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc, parent=piv)
    bb.place("tile", -2, hy0 - 2, 0, 4, 2, 1, "pale_stone", sub_col=sc, parent=piv)

    # 2. Main Ground Masonry Walls with Alternating Corner Quoins + Window/Door Openings!
    top_wall_gz = 6 + ground_courses * 3
    for ci in range(ground_courses):
        gz = 6 + ci * 3
        skips_f = []
        if gz < 18:
            skips_f.append((-2, 2))            # front doorway
        if 9 <= gz < 18:
            skips_f.extend([(-6, -3), (3, 6)]) # front left & right shuttered windows
        skips_s = [( -2, 2 )] if 9 <= gz < 18 else []  # side windows!
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy0, gz, 3, wall_col, stagger=(ci % 2 == 1), skip_ranges=skips_f, sub_col=sc, parent=piv)
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 1), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), skip_ranges=skips_s, sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), skip_ranges=skips_s, sub_col=sc, parent=piv)
        q_col = "sand" if ci % 2 == 0 else trim_col
        for (qx, qy) in ((hx0, hy0), (hx1 - 1, hy0), (hx0, hy1 - 1), (hx1 - 1, hy1 - 1)):
            bb.place("brick", qx, qy, gz, 1, 1, 3, q_col, sub_col=sc, parent=piv)

    # Cozy Dark Walnut Interior + Gentle Glowing Hearth Accent
    bb.place("brick", hx0 + 2, hy1 - 3, 2, w_s - 4, 1, top_wall_gz - 3, "warm_wall_in", sub_col=sc, parent=piv)
    bb.place("brick", -5, hy1 - 4, 10, 3, 1, 5, "interior_glow", sub_col=sc, parent=piv)
    bb.place("brick",  2, hy1 - 4, 10, 3, 1, 5, "interior_glow", sub_col=sc, parent=piv)

    # Recessed Doorway + Jambs + Gold Knob + Optional Striped Awning!
    bb.place("brick", -2, hy0 + 1, 0, 1, 1, 18, "bark_brown", sub_col=sc, parent=piv)
    bb.place("brick",  1, hy0 + 1, 0, 1, 1, 18, "bark_brown", sub_col=sc, parent=piv)
    bb.place("brick", -1, hy0 + 1, 0, 2, 1, 9,  "cedar_brown", sub_col=sc, parent=piv)
    bb.place("tile",  -1, hy0 + 1.3, 9, 2, 1, 8, "clear_glass", sub_col=sc, parent=piv)
    bb.place("brick", -1, hy0 + 1, 17, 2, 1, 1, "bark_brown", sub_col=sc, parent=piv)
    knob = bb.place("round", 0.5, hy0, 8, 1, 1, 1, "gold", sub_col=sc, parent=piv, rot_xyz_deg=(90.0, 0.0, 0.0), scale_xyz=(0.55, 0.55, 0.55))
    knob.location = Vector((1.0 * P, (hy0 + 0.55) * P, 8.5 * HP))
    if has_awning:
        for ia, gx in enumerate(range(-3, 3)):
            bb.place("slope_tile", gx, hy0 - 2, 18, 1, 2, 3, roof_main if ia % 2 == 0 else trim_col, sub_col=sc, parent=piv)

    # Front & Side Recessed Windows + Mullions + Colorful Shutters + Overflowing Flowerboxes!
    for wx0 in (-6, 3):
        bb.place("tile",  wx0, hy0 + 1.3, 9, 3, 1, 9, "clear_glass", sub_col=sc, parent=piv)
        bb.place("brick", wx0 + 1, hy0 + 1, 9, 1, 1, 9, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", wx0, hy0 + 1, 13, 3, 1, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("tile",  wx0, hy0 - 1, 8, 3, 2, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", wx0 - 1, hy0 - 1, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv)
        bb.place("brick", wx0 + 3, hy0 - 1, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv)
        bb.place("brick", wx0, hy0 - 1, 6, 3, 1, 2, "cedar_brown", sub_col=sc, parent=piv)
        bb.place("flower", wx0, hy0 - 1, 8, 1, 1, 1, "coral", sub_col=sc, parent=piv)
        bb.place("flower", wx0 + 2, hy0 - 1, 8, 1, 1, 1, "butter", sub_col=sc, parent=piv)

    for sx_w, off_s in ((hx0, -1), (hx1 - 1, 1)):
        bb.place("tile",  sx_w - off_s * 0.4, -2, 9, 1, 4, 9, "clear_glass", sub_col=sc, parent=piv)
        bb.place("brick", sx_w - off_s * 0.2,  0, 9, 1, 1, 9, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", sx_w - off_s * 0.2, -2, 13, 1, 4, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", sx_w + off_s, -3, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv)
        bb.place("brick", sx_w + off_s,  2, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv)
        bb.place("brick", sx_w + off_s, -2, 6, 1, 4, 2, "cedar_brown", sub_col=sc, parent=piv)
        bb.place("flower", sx_w + off_s, -1, 8, 1, 1, 1, "pink_lotus", sub_col=sc, parent=piv)
        bb.place("flower", sx_w + off_s,  1, 8, 1, 1, 1, "sky_pastel", sub_col=sc, parent=piv)

    # Perimeter Cornice Trim Band right under roof eaves!
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 - 1, top_wall_gz, 2, 1, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("tile", gx, hy1,     top_wall_gz, 2, 1, 1, trim_col, sub_col=sc, parent=piv)

    # 3. Pitched 45-deg Roof + Detailed Triangular Gable Walls + Decorative Bargeboard Trim + Attic Windows!
    roof_tiers = 6
    for ti in range(roof_tiers):
        gz = top_wall_gz + 1 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end in (hx0, hx1 - 1):
            if gy_f + 1 < gy_b:
                skips_att = [(-1, 2)] if (ti in (1, 2)) else []
                bb.place_wall_course_y(gx_end, gy_f + 1, gy_b, gz, 3, wall_col, stagger=(ti % 2 == 1), skip_ranges=skips_att, sub_col=sc, parent=piv)
                # Decorative white triangular bargeboard edge framing gable silhouette!
                bb.place("slope_tile", gx_end + ( -1 if gx_end == hx0 else 1 ), gy_f, gz, 1, 2, 3, trim_col, rot_z_deg=0.0, sub_col=sc, parent=piv)
                bb.place("slope_tile", gx_end + ( -1 if gx_end == hx0 else 1 ), gy_b - 1, gz, 1, 2, 3, trim_col, rot_z_deg=180.0, sub_col=sc, parent=piv)
        # Side attic glowing windows
        if ti == 1:
            for gx_end in (hx0, hx1 - 1):
                bb.place("brick", gx_end, -1, gz, 1, 3, 6, "interior_glow", sub_col=sc, parent=piv)
                bb.place("brick", gx_end + (-0.4 if gx_end == hx0 else 0.4), 0, gz, 1, 1, 6, trim_col, sub_col=sc, parent=piv)

        x = hx0 - 1
        while x < hx1 + 1:
            rem = (hx1 + 1) - x
            w = 2 if (ti % 2 == 1 and x == hx0 - 1) else (4 if rem >= 4 else (2 if rem >= 2 else 1))
            rcol = roof_alt if (ti == 0 or (x + ti * 3) % 7 == 0) else roof_main
            bb.place("slope_tile", x, gy_f, gz, w, 2, 3, rcol, rot_z_deg=0.0, sub_col=sc, parent=piv)
            bb.place("slope_tile", x, gy_b - 1, gz, w, 2, 3, rcol, rot_z_deg=180.0, sub_col=sc, parent=piv)
            x += w

    peak_gz = top_wall_gz + 1 + roof_tiers * 3
    for x in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", x, hy0 + 4, peak_gz, 2, 2, 1, "dark_stone" if roof_main == "slate_roof" else roof_alt, sub_col=sc, parent=piv)

    # Projecting Front Gable Dormer (clean symmetric triangular stepped brick gable + flush white trim, ZERO stray wings!)
    if has_cross_gable:
        gx_c = -3
        # Clean dormer side/front walls + glowing mullioned window + shutters
        bb.place("brick", gx_c, hy0 - 1, top_wall_gz + 1, 6, 4, 6, wall_col, sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 2, hy0 - 1.35, top_wall_gz + 2, 2, 1, 5, "interior_glow", sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 2.5, hy0 - 1.5, top_wall_gz + 2, 1, 1, 5, trim_col, sub_col=sc, parent=piv, scale_xyz=(0.35, 0.35, 1.0))
        bb.place("tile",  gx_c + 1, hy0 - 1.65, top_wall_gz + 1, 4, 1, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 1, hy0 - 1.4, top_wall_gz + 2, 1, 1, 5, shutter_col, sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 4, hy0 - 1.4, top_wall_gz + 2, 1, 1, 5, shutter_col, sub_col=sc, parent=piv)
        # Clean symmetric pitched triangular cap stepping smoothly 6 -> 4 -> 2 wide!
        bb.place("tile",  gx_c - 0.5, hy0 - 1.5, top_wall_gz + 7, 7, 5, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", gx_c,       hy0 - 1.3, top_wall_gz + 8, 6, 5, 2, roof_main, sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 1,   hy0 - 1.2, top_wall_gz + 10, 4, 5, 2, roof_alt, sub_col=sc, parent=piv)
        bb.place("tile",  gx_c + 2,   hy0 - 1.1, top_wall_gz + 12, 2, 5, 1, roof_main, sub_col=sc, parent=piv)

    # 4. Detailed Stepped Stone/Brick Chimney + Optional Rising Translucent Smoke Puff!
    ch_gz0 = top_wall_gz + 7
    for gz in range(ch_gz0, ch_gz0 + 18, 3):
        bb.place("brick", 4, 0, gz, 2, 2, 3, "warm_gray" if (gz // 3) % 2 == 0 else "cedar_brown", sub_col=sc, parent=piv)
    bb.place("brick", 3.5, -0.5, ch_gz0 + 18, 3, 3, 1, "dark_stone", sub_col=sc, parent=piv)
    bb.place("tile",  3.5, -0.5, ch_gz0 + 19, 3, 3, 1, "warm_gray", sub_col=sc, parent=piv)
    if has_smoke:
        for (sx_sm, sy_sm, sz_sm) in ((4.5, 0.5, ch_gz0 + 21), (5.0, 0.4, ch_gz0 + 23), (5.6, 0.6, ch_gz0 + 25)):
            bb.place("brick", sx_sm, sy_sm, sz_sm, 1, 1, 2, "smoke_clear", sub_col=sc, parent=piv)

    # 5. Cedar Picket Fence framing cottage garden!
    for fx in range(hx0 - 2, hx1 + 3, 2):
        if -2 <= fx < 2:
            continue
        bb.place("brick", fx, hy0 - 3, 0, 1, 1, 5 if fx % 4 == 0 else 4, "warm_wood", sub_col=sc, parent=piv)
    bb.place("tile", hx0 - 2, hy0 - 3, 2, w_s + 4, 1, 1, "cedar_brown", sub_col=sc, parent=piv)
    return piv


# =============================================================================
# 4. Build Complete Crisp Blue-Sky Toy-Brick Village World (v3!)
# =============================================================================

def build_toy_brick_world_v3(mats: dict) -> BrickBuilder:
    bb = BrickBuilder(mats, "Brick_World_v3")

    # -------------------------------------------------------------------------
    # A. CONTINUOUS STUDDED GROUND BASEPLATE + HORIZON MEADOW SKIRT (ZERO LOWER-SKY VOID!)
    # -------------------------------------------------------------------------
    for gx in range(-64, 68, 8):
        for gy in range(-22, 82, 8):
            bb.place("tile", gx, gy, -1, 8, 8, 1, "meadow", sub_col="BW_Baseplate")
    # Distant horizon meadow skirt material (matte rich meadow green -> ZERO fake glossy blue ocean mirror!)
    m_skirt = bpy.data.materials.new("M_DistantMeadow_Matte")
    snt = _ensure_nodes(m_skirt)
    sN, sL = snt.nodes, snt.links
    sN.clear()
    s_out = sN.new("ShaderNodeOutputMaterial")
    s_bsdf = sN.new("ShaderNodeBsdfPrincipled")
    _set_input(s_bsdf, "Base Color", (*hex_lin("#3B843C"), 1.0))
    _set_input(s_bsdf, "Roughness", 0.90)
    _set_input(s_bsdf, "Specular IOR Level", 0.08)
    _set_input(s_bsdf, "Coat Weight", 0.0)
    sL.new(s_bsdf.outputs["BSDF"], s_out.inputs["Surface"])

    # Wide green meadow horizon ground hiding 100% of world edges left, right & behind far hills!
    bm_sk = bmesh.new()
    bmesh.ops.create_grid(bm_sk, x_segments=1, y_segments=1, size=1.0)
    sk_mesh = bpy.data.meshes.new("DistantMeadowSkirt")
    bm_sk.to_mesh(sk_mesh)
    bm_sk.free()
    sk_mesh.materials.append(m_skirt)
    sk_obj = bpy.data.objects.new("Horizon_MeadowSkirt", sk_mesh)
    sk_obj.location = Vector((0.0, 95.0, -0.05))
    sk_obj.scale = Vector((160.0, 130.0, 1.0))
    get_col("BW_HorizonSkirt", bb.col).objects.link(sk_obj)

    for gx in range(-48, 52, 4):
        for gy in range(-18, 28, 4):
            if -14 <= gx < 12 and -16 <= gy < 8:
                continue
            if 12 <= gx < 24 and -14 <= gy < 0:
                continue
            mk = "olive" if (gx * 3 + gy * 5) % 7 == 0 else ("lime" if (gx + gy) % 12 == 0 else "meadow")
            bb.place("brick", gx, gy, 0, 4, 4, 1, mk, sub_col="BW_Lawn")

    # HERO COURTYARD PLAZA (`gx = -14..12`, `gy = -16..8` — untouched approved v2 layout!)
    tile_shades = ("cream", "warm_cream", "sand", "pale_stone", "cream", "warm_cream", "honey_tan")
    for gx in range(-14, 12, 2):
        for gy in range(-16, 8, 2):
            is_outer_stud = (gx == -14 and gy >= -8) or (gy == -16)
            shade = tile_shades[(abs(gx * 7 + gy * 11) + (gx // 2)) % len(tile_shades)]
            if is_outer_stud:
                bb.place("brick", gx, gy, 0, 2, 2, 1, "sand" if (gx + gy) % 4 == 0 else "warm_gray", sub_col="BW_Plaza")
            else:
                kind = "brick" if (abs(gx) >= 10 and (gx * 5 + gy * 3) % 7 == 0) else "tile"
                bb.place(kind, gx, gy, 0, 2, 2, 1, shade, sub_col="BW_Plaza")

    # -------------------------------------------------------------------------
    # B. SCULPTED ROLLING BRICK HILLS (Taller Sweeping Green Valley Ridges!)
    #    Uses exact `compute_hill_height_plates` so cottages, road & trees snap flawlessly onto terrain!
    # -------------------------------------------------------------------------
    # Softly lift far left/right horizon ridges so skyline reads as undulating green hills (ZERO flat table edge!)
    hill_mounds = [
        (-42, 34, 0, 44, 26, 12, 2, ("meadow", "olive", "lime"), 11),
        (-16, 52, 0, 48, 28, 16, 2, ("forest", "meadow", "olive"), 12),
        ( 44, 38, 0, 46, 26, 14, 2, ("meadow", "olive", "lime"), 13),
        ( 64, 28, 0, 42, 24, 13, 2, ("olive",  "meadow", "lime"), 14),
        (-64, 26, 0, 40, 24, 11, 2, ("meadow", "olive"), 15),
        ( 16, 52, 0, 50, 28, 15, 2, ("meadow", "olive", "lime"), 16),
        (-28, 60, 0, 46, 26, 14, 2, ("olive",  "meadow", "lime"), 17),
        (-42, 74, 4, 72, 34, 20, 2, ("meadow", "olive", "lime"), 21),
        (  6, 82, 4, 68, 36, 18, 2, ("forest", "meadow", "olive"), 22),
        ( 52, 74, 4, 72, 34, 21, 2, ("meadow", "olive", "lime"), 23),
        (-88, 66, 4, 58, 32, 17, 2, ("forest", "meadow", "olive"), 24),
        ( 96, 66, 4, 58, 32, 18, 2, ("meadow", "olive", "lime"), 25),
        # Soft rolling shoulder mounds hiding the far left & right flat skirt edges completely!
        (-22, 86, 4, 52, 26, 18, 2, ("olive", "meadow", "lime"), 26),
        ( 76, 84, 4, 58, 28, 19, 2, ("meadow", "olive", "lime"), 27),
        ( 34, 90, 4, 56, 28, 20, 2, ("forest", "meadow", "olive"), 28),
    ]
    for (cx_g, cy_g, bgz, rx_s, ry_s, trs, stp, pal, sd) in hill_mounds:
        build_rolling_brick_hill(bb, cx_g, cy_g, bgz, rx_s, ry_s, trs, step_p=stp, palette=pal, seed=sd)

    # Winding Cobblestone & Dirt Village Lane curving visibly RIGHT of the hero cottage up into the green valley hills!
    for step_i in range(44):
        gy = 14 + step_i * 1.45
        road_cx = 19.5 - 6.5 * math.sin(step_i * 0.11) + 4.2 * math.sin(step_i * 0.22)
        z_road = compute_hill_height_plates(road_cx, gy, hill_mounds)
        for dx in (-3, -1, 1):
            mk = "warm_gray" if (step_i + dx) % 3 == 0 else ("sand" if (step_i + dx) % 2 == 0 else "pale_stone")
            bb.place("tile", road_cx + dx, gy, z_road + 0.2, 2, 2, 1, mk, sub_col="BW_Road")
        if step_i % 3 == 0:
            bb.place("round_tile", road_cx - 4.0, gy, z_road + 0.35, 1, 1, 1, "warm_gray", sub_col="BW_Road")
            bb.place("round_tile", road_cx + 3.8, gy, z_road + 0.35, 1, 1, 1, "sand", sub_col="BW_Road")

    # -------------------------------------------------------------------------
    # C. HERO 2-STORY INTERLOCKING VILLAGE COTTAGE (100% Preserved from Approved v2!)
    # -------------------------------------------------------------------------
    hx0, hx1 = -12, 12
    hy0, hy1 = 6, 18
    sc_h = "BW_HeroHouse"

    for ci, gz in enumerate((1, 4)):
        mk = "dark_stone" if ci == 0 else "warm_gray"
        bb.place_wall_course_x(hx0, hx1, hy0, gz, 3, mk, stagger=(ci % 2 == 1), skip_ranges=[(-6, 0)], sub_col=sc_h)
        bb.place_wall_course_x(hx0, hx1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 1), sub_col=sc_h)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc_h)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc_h)
    bb.place("tile", -6, hy0 - 2, 1, 6, 2, 1, "warm_gray", sub_col=sc_h)

    for ci in range(8):
        gz = 7 + ci * 3
        skips_f = []
        if gz < 28:
            skips_f.append((-6, 0))
        if 10 <= gz < 25:
            skips_f.append((2, 9))
        skips_l = [(9, 15)] if 10 <= gz < 25 else []
        wall_col = "cream" if ci >= 5 else ("butter_soft" if ci % 2 == 0 else "butter")
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy0, gz, 3, wall_col, stagger=(ci % 2 == 1), skip_ranges=skips_f, sub_col=sc_h)
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 1), sub_col=sc_h)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), skip_ranges=skips_l, sub_col=sc_h)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), sub_col=sc_h)
        q_col = "sand" if ci % 2 == 0 else "cream"
        for (qx, qy) in ((hx0, hy0), (hx1 - 1, hy0), (hx0, hy1 - 1), (hx1 - 1, hy1 - 1)):
            bb.place("brick", qx, qy, gz, 1, 1, 3, q_col, sub_col=sc_h)

    # Cozy Dark Walnut Interior + Focused 2700K Hearth Glow
    bb.place("tile",  hx0 + 1, hy0 + 1, 1, 22, 10, 1, "bark_brown", sub_col="BW_Interior")
    bb.place("brick", hx0 + 2, hy1 - 3, 2, 20, 1, 28, "warm_wall_in", sub_col="BW_Interior")
    bb.place("brick", -4, hy1 - 4, 13, 4, 1, 6, "interior_glow", sub_col="BW_Interior")
    bb.place("brick",  4, hy1 - 4, 14, 4, 1, 5, "interior_glow", sub_col="BW_Interior")
    bb.place("brick", -5, hy0 + 4, 2, 4, 2, 8,  "bark_brown", sub_col="BW_Interior")
    bb.place("brick",  3, hy0 + 4, 2, 5, 2, 14, "cedar_brown", sub_col="BW_Interior")
    bb.place("brick",  4, hy0 + 3, 16, 2, 1, 2, "coral", sub_col="BW_Interior")
    bb.place("brick",  6, hy0 + 3, 16, 1, 1, 3, "azure", sub_col="BW_Interior")

    # Recessed Glass Door + Gold Knob + Striped Coral/White Awning
    bb.place("brick", -6, hy0 + 1, 1, 1, 1, 27, "bark_brown", sub_col=sc_h)
    bb.place("brick", -1, hy0 + 1, 1, 1, 1, 27, "bark_brown", sub_col=sc_h)
    bb.place("brick", -5, hy0 + 1, 1, 4, 1, 8,  "cedar_brown", sub_col=sc_h)
    bb.place("brick", -5, hy0 + 1, 25, 4, 1, 3, "bark_brown", sub_col=sc_h)
    bb.place("brick", -3, hy0 + 1, 9, 1, 1, 16, "cedar_brown", sub_col=sc_h)
    bb.place("brick", -5, hy0 + 1, 16, 4, 1, 1, "cedar_brown", sub_col=sc_h)
    bb.place("tile",  -5, hy0 + 1.4, 9, 4, 1, 16, "clear_glass", sub_col=sc_h)
    knob = bb.place("round", -1.4, hy0, 11, 1, 1, 1, "gold", sub_col=sc_h, rot_xyz_deg=(90.0, 0.0, 0.0))
    knob.location = Vector((-0.8 * P, (hy0 + 0.55) * P, 11.5 * HP))
    for idx_a, gx in enumerate(range(-7, 1, 1)):
        bb.place("slope_tile", gx, hy0 - 2, 28, 1, 2, 3, "coral" if idx_a % 2 == 0 else "white_pure", sub_col=sc_h)
        bb.place("brick", gx, hy0 - 1, 30, 1, 1, 1, "coral" if idx_a % 2 == 0 else "white_pure", sub_col=sc_h)

    # Front & Side Shuttered Windows + Overflowing Flowerboxes + Sconces + Symbolic Signboard
    bb.place("tile",  2, hy0 + 1.4, 10, 7, 1, 15, "clear_glass", sub_col=sc_h)
    bb.place("brick", 5, hy0 + 1, 10, 1, 1, 15, "white_pure", sub_col=sc_h)
    bb.place("brick", 2, hy0 + 1, 17, 7, 1, 1,  "white_pure", sub_col=sc_h)
    bb.place("tile",  2, hy0 - 1, 9, 7, 2, 1, "white_pure", sub_col=sc_h)
    for sx_sh in (1, 9):
        for gz in range(10, 25, 3):
            bb.place("brick", sx_sh, hy0 - 1, gz, 1, 1, 3, "azure", sub_col=sc_h)
    bb.place("brick", 2, hy0 - 1, 7, 7, 1, 2, "cedar_brown", sub_col=sc_h)
    for fx, fcol in ((2, "coral"), (3, "sky_pastel"), (4, "butter"), (5, "pink_lotus"), (6, "white_pure"), (7, "coral"), (8, "butter")):
        bb.place("round", fx, hy0 - 1, 9, 1, 1, 1, "meadow" if fx % 2 == 0 else "lime", sub_col=sc_h)
        bb.place("flower", fx, hy0 - 1, 10, 1, 1, 1, fcol, sub_col=sc_h)

    bb.place("tile",  hx0 + 1.4, 9, 10, 1, 6, 15, "clear_glass", sub_col=sc_h)
    bb.place("brick", hx0 + 1, 12, 10, 1, 1, 15, "white_pure", sub_col=sc_h)
    bb.place("brick", hx0 + 1, 9, 17, 1, 6, 1, "white_pure", sub_col=sc_h)
    for sy_sh in (8, 15):
        for gz in range(10, 25, 3):
            bb.place("brick", hx0 - 1, sy_sh, gz, 1, 1, 3, "azure", sub_col=sc_h)
    bb.place("brick", hx0 - 1, 9, 7, 1, 6, 2, "cedar_brown", sub_col=sc_h)
    for fy, fcol in ((9, "coral"), (11, "butter"), (13, "sky_pastel"), (14, "pink_lotus")):
        bb.place("flower", hx0 - 1, fy, 9, 1, 1, 1, fcol, sub_col=sc_h)

    for sx_sc in (-8, 0):
        bb.place("brick", sx_sc, hy0 - 1, 22, 1, 1, 1, "charcoal", sub_col=sc_h)
        bb.place("round", sx_sc, hy0 - 1, 20, 1, 1, 2, "lantern_glow", sub_col=sc_h)
        bb.place("tile",  sx_sc, hy0 - 1, 23, 1, 1, 1, "charcoal", sub_col=sc_h)

    bb.place("brick", -11, hy0 - 3, 25, 1, 3, 1, "charcoal", sub_col=sc_h)
    bb.place("tile",  -11, hy0 - 3, 20, 1, 3, 5, "warm_cream", sub_col=sc_h)
    bb.place("round_tile", -11.3, hy0 - 2.3, 21.5, 1, 1, 2, "coral", sub_col=sc_h, rot_xyz_deg=(0.0, 90.0, 0.0))
    bb.place("round_tile", -10.7, hy0 - 2.3, 21.5, 1, 1, 2, "teal",  sub_col=sc_h, rot_xyz_deg=(0.0, 90.0, 0.0))

    # Second Story + Pitched Roof + Chimney + Rising Translucent Smoke
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 - 1, 31, 2, 1, 1, "white_pure", sub_col=sc_h)
        bb.place("brick", gx, hy0, 31, 2, 1, 1, "sand", sub_col=sc_h)
    for gy in range(hy0, hy1, 2):
        bb.place("tile", hx0 - 1, gy, 31, 1, 2, 1, "white_pure", sub_col=sc_h)
        bb.place("tile", hx1,     gy, 31, 1, 2, 1, "white_pure", sub_col=sc_h)
    for ci in range(3):
        gz = 32 + ci * 3
        skips_2f = [(-8, -4), (3, 7)] if 32 <= gz < 38 else []
        mk_2f = "cream" if ci < 2 else "warm_cream"
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy0, gz, 3, mk_2f, stagger=(ci % 2 == 1), skip_ranges=skips_2f, sub_col=sc_h)
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy1 - 1, gz, 3, mk_2f, stagger=(ci % 2 == 1), sub_col=sc_h)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk_2f, stagger=(ci % 2 == 0), sub_col=sc_h)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk_2f, stagger=(ci % 2 == 0), sub_col=sc_h)
        for (qx, qy) in ((hx0, hy0), (hx1 - 1, hy0), (hx0, hy1 - 1), (hx1 - 1, hy1 - 1)):
            bb.place("brick", qx, qy, gz, 1, 1, 3, "sand" if ci % 2 == 0 else "white_pure", sub_col=sc_h)
    bb.place("brick", hx0 + 2, hy1 - 3, 32, 20, 1, 9, "warm_wall_in", sub_col="BW_Interior")
    bb.place("brick", -7, hy1 - 4, 34, 3, 1, 4, "interior_glow", sub_col="BW_Interior")
    bb.place("brick",  4, hy1 - 4, 34, 3, 1, 4, "interior_glow", sub_col="BW_Interior")
    for wx0 in (-8, 3):
        bb.place("tile", wx0, hy0 + 1.3, 32, 4, 1, 6, "clear_glass", sub_col=sc_h)
        bb.place("brick", wx0 + 2, hy0 + 1, 32, 1, 1, 6, "white_pure", sub_col=sc_h)
        bb.place("brick", wx0, hy0 + 1, 35, 4, 1, 1, "white_pure", sub_col=sc_h)
        bb.place("tile", wx0, hy0 - 1, 31, 4, 2, 1, "white_pure", sub_col=sc_h)
        bb.place("brick", wx0 - 1, hy0 - 1, 32, 1, 1, 6, "azure", sub_col=sc_h)
        bb.place("brick", wx0 + 4, hy0 - 1, 32, 1, 1, 6, "azure", sub_col=sc_h)
        bb.place("brick", wx0, hy0 - 1, 29, 4, 1, 2, "cedar_brown", sub_col=sc_h)
        bb.place("flower", wx0 + 1, hy0 - 1, 31, 1, 1, 1, "coral", sub_col=sc_h)
        bb.place("flower", wx0 + 2, hy0 - 1, 31, 1, 1, 1, "butter", sub_col=sc_h)
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 - 1, 41, 2, 1, 1, "white_pure", sub_col=sc_h)

    roof_tiers = 7
    for ti in range(roof_tiers):
        gz = 42 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end in (hx0, hx1 - 1):
            if gy_f + 1 < gy_b:
                bb.place_wall_course_y(gx_end, gy_f + 1, gy_b, gz, 3, "cream", stagger=(ti % 2 == 1), sub_col="BW_Roof")
                # White crisp gable bargeboard trim matching the upgraded village cottages!
                bb.place("slope_tile", gx_end + (-1 if gx_end == hx0 else 1), gy_f, gz, 1, 2, 3, "white_pure", rot_z_deg=0.0, sub_col="BW_Roof")
                bb.place("slope_tile", gx_end + (-1 if gx_end == hx0 else 1), gy_b - 1, gz, 1, 2, 3, "white_pure", rot_z_deg=180.0, sub_col="BW_Roof")
        x = hx0 - 1
        while x < hx1 + 1:
            rem = (hx1 + 1) - x
            w = 2 if (ti % 2 == 1 and x == hx0 - 1) else (4 if rem >= 4 else (2 if rem >= 2 else 1))
            rcol = "tangerine" if (ti == 0 or (x + ti * 5) % 9 == 0) else ("amber_roof" if (x * 3 + ti) % 7 == 0 else "coral")
            bb.place("slope_tile", x, gy_f, gz, w, 2, 3, rcol, rot_z_deg=0.0, sub_col="BW_Roof")
            bb.place("slope_tile", x, gy_b - 1, gz, w, 2, 3, rcol, rot_z_deg=180.0, sub_col="BW_Roof")
            x += w
    peak_gz = 42 + roof_tiers * 3
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 + 5, peak_gz, 2, 2, 1, "amber_roof", sub_col="BW_Roof")
    for gz in range(51, 69, 3):
        bb.place("brick", 5, 11, gz, 2, 2, 3, "warm_wood" if (gz // 3) % 2 == 0 else "cedar_brown", sub_col="BW_Roof")
    bb.place("tile", 4, 10, 69, 4, 4, 1, "warm_gray", sub_col="BW_Roof")
    for (sx_sm, sy_sm, sz_sm, sw_sm, sd_sm, sh_sm) in (
        (5.5, 11.5, 70, 1, 1, 2), (6.0, 11.5, 72, 1, 1, 2), (5.8, 11.2, 74, 2, 1, 2),
        (6.6, 11.4, 76, 1, 1, 2), (7.1, 11.5, 78, 2, 1, 2), (7.8, 11.6, 80, 1, 1, 2),
    ):
        bb.place("brick", sx_sm, sy_sm, sz_sm, sw_sm, sd_sm, sh_sm, "smoke_clear", sub_col="BW_Roof")

    # -------------------------------------------------------------------------
    # D. HERO-GRADE ANGLED VILLAGE COTTAGES (Ground-snapped to exact hill heights!)
    # -------------------------------------------------------------------------
    def _place_cottage(gx, gy, **kw):
        z_p = compute_hill_height_plates(gx, gy, hill_mounds)
        build_hero_style_bg_cottage(bb, (gx * P, gy * P, z_p * HP), **kw)

    _place_cottage(-36, 25, rot_z_deg= 26.0, scale=0.88, wall_col="peach_wall",  roof_main="terracotta", roof_alt="amber_roof", shutter_col="teal",   ground_courses=5, has_cross_gable=True,  has_awning=True,  has_smoke=True,  name="Cottage_MidLeft")
    _place_cottage(-27, 48, rot_z_deg=-20.0, scale=0.76, wall_col="cream",       roof_main="coral",      roof_alt="tangerine",  shutter_col="azure",  ground_courses=6, has_cross_gable=True,  has_awning=False, has_smoke=False, name="Cottage_HillLeft")
    _place_cottage( 36, 25, rot_z_deg=-28.0, scale=0.90, wall_col="warm_cream",  roof_main="coral",      roof_alt="amber_roof", shutter_col="azure",  ground_courses=6, has_cross_gable=True,  has_awning=True,  has_smoke=False, name="Cottage_MidRight")
    _place_cottage( 31, 49, rot_z_deg= 22.0, scale=0.74, wall_col="sage_wall",   roof_main="slate_roof", roof_alt="teal_deep",  shutter_col="coral",  ground_courses=5, has_cross_gable=False, has_awning=False, has_smoke=True,  name="Cottage_LaneMid")
    _place_cottage( 20, 56, rot_z_deg=-26.0, scale=0.68, wall_col="butter_soft", roof_main="terracotta", roof_alt="tangerine",  shutter_col="meadow", ground_courses=5, has_cross_gable=True,  has_awning=False, has_smoke=False, name="Cottage_FarHill")
    _place_cottage( 52, 46, rot_z_deg= 36.0, scale=0.76, wall_col="sand",        roof_main="amber_roof", roof_alt="brick_red",  shutter_col="teal",   ground_courses=6, has_cross_gable=True,  has_awning=False, has_smoke=False, name="Cottage_FarRight")

    # -------------------------------------------------------------------------
    # E. NATURAL ASYMMETRIC TREE CLUSTERS (Snapped to exact rolling hill heights!)
    # -------------------------------------------------------------------------
    # Hero Flanking Layered Broadleaf Trees (nudged 1 stud left so leaning bicycle breathes in golden light!)
    build_organic_broadleaf_tree(bb, -20, 2,  tz_p=1, height_bricks=7, scale_canopy=1.05, seed=101, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb, -25, 7,  tz_p=1, height_bricks=6, scale_canopy=0.95, seed=102, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  15, 6,  tz_p=1, height_bricks=7, scale_canopy=1.00, seed=103, sub_col="BW_Trees")
    # Midground & Hilltop Broadleaf Groves snapped to hill contours
    for (tx, ty, hb, sc_c, sd) in (
        (-16, 19, 6, 0.88, 104), ( 24, 18, 6, 0.90, 105), (-11, 36, 5, 0.84, 106),
        ( 26, 38, 6, 0.88, 107), ( 48, 56, 5, 0.86, 108), (-38, 56, 5, 0.90, 109),
        ( 16, 66, 5, 0.80, 110), (-14, 72, 5, 0.82, 111), ( 38, 70, 5, 0.84, 112),
    ):
        tz = compute_hill_height_plates(tx, ty, hill_mounds)
        build_organic_broadleaf_tree(bb, tx, ty, tz_p=tz, height_bricks=hb, scale_canopy=sc_c, seed=sd, sub_col="BW_Trees")

    # Right Foreground Pine framing pond + Asymmetric Woodland Clusters (ZERO straight horizon lineup!)
    build_brick_pine_tree(bb, 23, -1, tz_p=1, tiers=5, tone_set=("pine_dark", "forest"), scale=1.02, sub_col="BW_Trees")
    pine_clusters = [
        # Cluster 1: Far Left Hillside Grove
        (-52, 32, 5, ("pine_dark", "forest"),    1.14),
        (-46, 38, 4, ("forest", "pine_sage"),    0.86),
        (-42, 33, 5, ("pine_dark", "pine_sage"), 0.96),
        (-56, 42, 3, ("pine_sage", "meadow"),    0.72),
        # Cluster 2: Behind Left Hill Cottage (irregular staggered trio)
        (-36, 68, 5, ("pine_dark", "forest"),    1.16),
        (-30, 72, 4, ("pine_sage", "meadow"),    0.80),
        (-25, 62, 5, ("forest", "pine_dark"),    0.96),
        # Cluster 3: Quiet Center-Right Saddle Accent (wide blue-sky gap right above hero chimney!)
        ( -4, 78, 4, ("pine_sage", "forest"),    0.82),
        (  2, 82, 3, ("forest", "meadow"),       0.68),
        # Cluster 4: Winding-Road Mid-Right Curve Grove
        ( 22, 46, 4, ("pine_dark", "forest"),    0.88),
        ( 26, 52, 5, ("forest", "pine_sage"),    1.04),
        ( 20, 58, 3, ("pine_sage", "meadow"),    0.72),
        # Cluster 5: Far Right Hillside Woodland Cluster (taller framing pine peaks)
        ( 42, 66, 6, ("pine_dark", "forest"),    1.18),
        ( 48, 62, 4, ("pine_sage", "forest"),    0.84),
        ( 55, 70, 5, ("forest", "pine_dark"),    1.00),
        ( 60, 58, 4, ("pine_dark", "pine_sage"), 0.78),
        ( 46, 52, 3, ("meadow", "pine_sage"),    0.68),
        # Cluster 6: Right Meadow Foreground Pair
        ( 30, 22, 4, ("pine_dark", "forest"),    0.88),
        ( 35, 26, 3, ("pine_sage", "meadow"),    0.70),
        # Cluster 7: Far Left Ridge Accent
        (-62, 64, 5, ("pine_dark", "forest"),    1.10),
        (-56, 70, 4, ("forest", "pine_sage"),    0.84),
    ]
    for (px, py, pt, tset, scl) in pine_clusters:
        pz = compute_hill_height_plates(px, py, hill_mounds)
        build_brick_pine_tree(bb, px, py, tz_p=pz, tiers=pt, tone_set=tset, scale=scl, sub_col="BW_FarPines")

    # Lush low hedges & shrubs grounding walls, clusters & hills
    for (bx, by, bw, bd, bh, sd) in (
        (-22, -2, 4, 4, 3, 1), (-16, 8, 4, 3, 3, 2), (17, 1, 5, 4, 3, 3),
        (20, 4, 4, 4, 4, 4), (-16, -15, 5, 4, 3, 5), (-11, -16, 4, 3, 2, 6),
        (23, -8, 4, 4, 3, 7), (-25, 11, 5, 4, 4, 8), (24, 24, 5, 4, 3, 9),
        (-13, 28, 4, 4, 3, 10), (3, 34, 4, 3, 3, 11), (36, 30, 5, 4, 3, 12),
        (48, 30, 5, 4, 3, 13), (58, 26, 5, 4, 3, 14), (-32, 36, 5, 4, 3, 15),
    ):
        bz_h = int(round(compute_hill_height_plates(bx, by, hill_mounds))) if by >= 24 else 1
        build_brick_bush(bb, bx, by, bz_p=bz_h, w=bw, d=bd, h_layers=bh, seed=sd)

    # -------------------------------------------------------------------------
    # F. GARDEN WALL + MULTI-DEPTH GLOSSY POND + ALL APPROVED EVERYDAY PROPS!
    # -------------------------------------------------------------------------
    for gx in range(-22, -12, 2):
        bb.place("brick", gx, 5, 1, 2, 1, 3, "warm_cream" if (gx // 2) % 2 == 0 else "sand", sub_col="BW_Props")
        bb.place("brick", gx, 5, 4, 2, 1, 3, "cream", sub_col="BW_Props")
        bb.place("tile",  gx, 5, 7, 2, 1, 1, "brick_red", sub_col="BW_Props")
    for gy in range(-1, 5, 2):
        bb.place("brick", -14, gy, 1, 1, 2, 3, "warm_cream", sub_col="BW_Props")
        bb.place("brick", -14, gy, 4, 1, 2, 3, "cream", sub_col="BW_Props")
        bb.place("tile",  -14, gy, 7, 1, 2, 1, "brick_red", sub_col="BW_Props")
    for gx in range(12, 22, 2):
        bb.place("brick", gx, 5, 1, 2, 1, 3, "warm_cream" if (gx // 2) % 2 == 0 else "cedar_brown", sub_col="BW_Props")
        bb.place("brick", gx, 5, 4, 2, 1, 3, "cream", sub_col="BW_Props")
        bb.place("tile",  gx, 5, 7, 2, 1, 1, "brick_red", sub_col="BW_Props")

    for gx in range(14, 22, 2):
        for gy in range(-12, -2, 2):
            mk_bed = "teal_deep" if (gx + gy) % 4 == 0 else "teal"
            bb.place("brick", gx, gy, -1, 2, 2, 1, mk_bed, sub_col="BW_Water")
            bb.place("tile",  gx, gy, 0.35, 2, 2, 1, "pond_water", sub_col="BW_Water")
    for gy in range(-14, 0, 2):
        bb.place("tile", 12, gy, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
        bb.place("tile", 22, gy, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
    for gx in range(14, 22, 2):
        bb.place("tile", gx, -2,  1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
        bb.place("tile", gx, -14, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
    bb.place("round_tile", 16, -7, 1, 2, 2, 1, "sand", sub_col="BW_Water")
    bb.place("round_tile", 18, -5, 1, 2, 2, 1, "lime", sub_col="BW_Water")
    bb.place("flower",     18.5, -4.5, 2, 1, 1, 1, "pink_lotus", sub_col="BW_Water")
    bb.place("round_tile", 19, -10, 1, 2, 2, 1, "meadow", sub_col="BW_Water")
    bb.place("round_tile", 16, -11, 1, 2, 2, 1, "lime", sub_col="BW_Water")

    # Ornate Brick Streetlamp
    lx, ly = 10, 1
    bb.place("brick", lx, ly, 1, 2, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("round", lx + 0.5, ly + 0.5, 3, 1, 1, 2, "charcoal", sub_col="BW_Props")
    for bi in range(6):
        bb.place("round", lx + 0.5, ly + 0.5, 5 + bi * 3, 1, 1, 3, "charcoal", sub_col="BW_Props")
    bb.place("brick", lx, ly, 23, 2, 2, 1, "charcoal", sub_col="BW_Props")
    bb.place("brick", lx, ly, 24, 2, 2, 3, "lantern_glow", sub_col="BW_Props")
    bb.place("brick", lx, ly, 27, 2, 2, 1, "charcoal", sub_col="BW_Props")
    bb.place("round", lx + 0.5, ly + 0.5, 28, 1, 1, 1, "gold", sub_col="BW_Props")

    # Teal Park Bench + Terracotta Flowerpots + Watering Can
    bx0, by0 = -12, -3
    bb.place("brick", bx0,     by0, 1, 1, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("brick", bx0 + 5, by0, 1, 1, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("tile",  bx0,     by0, 3, 6, 2, 1, "teal", sub_col="BW_Props")
    bb.place("brick", bx0,     by0 + 1, 4, 6, 1, 4, "teal", sub_col="BW_Props")
    bb.place("tile",  bx0,     by0 + 1, 8, 6, 1, 1, "warm_wood", sub_col="BW_Props")
    for (px, py, f1, f2) in ((-14, -4, "coral", "butter"), (-14, -6, "white_pure", "sky_pastel"), (-6, -3, "pink_lotus", "butter")):
        bb.place("pot",    px, py, 1, 2, 2, 3, "pot_clay", sub_col="BW_Props")
        bb.place("round",  px + 0.3, py + 0.3, 4, 1, 1, 2, "meadow", sub_col="BW_Props")
        bb.place("flower", px + 0.3, py + 0.3, 6, 1, 1, 1, f1, sub_col="BW_Props")
        bb.place("round",  px + 0.9, py + 0.7, 4, 1, 1, 3, "lime", sub_col="BW_Props")
        bb.place("flower", px + 0.9, py + 0.7, 7, 1, 1, 1, f2, sub_col="BW_Props")
    bb.place("round", -13, -7, 1, 2, 2, 3, "sand", sub_col="BW_Props")
    bb.place("brick", -11.3, -6.5, 2.5, 2, 1, 1, "sand", sub_col="BW_Props", rot_xyz_deg=(0.0, -32.0, 0.0), scale_xyz=(0.85, 0.35, 0.45))
    bb.place("brick", -13.6, -6.5, 2.2, 1, 1, 2, "sand", sub_col="BW_Props", scale_xyz=(0.35, 0.35, 1.0))

    # Brick Bicycle leaning casually against left garden wall
    bike_piv = bpy.data.objects.new("Prop_BrickBicycle", None)
    bike_piv.location = Vector((-13.2 * P, 3.6 * P, 1 * HP))
    bike_piv.rotation_euler = Euler((math.radians(-10.0), 0.0, math.radians(14.0)), "XYZ")
    get_col("BW_Props", bb.col).objects.link(bike_piv)
    bb.place("wheel", -2.2, 0, 2.6, 2, 1, 1, "charcoal", sub_col="BW_Props", parent=bike_piv)
    bb.place("wheel",  1.6, 0, 2.6, 2, 1, 1, "charcoal", sub_col="BW_Props", parent=bike_piv)
    bb.place("round_tile", -1.7, 0.0, 2.3, 1, 1, 1, "warm_gray", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(90, 0, 0), scale_xyz=(0.45, 0.45, 0.45))
    bb.place("round_tile",  2.1, 0.0, 2.3, 1, 1, 1, "warm_gray", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(90, 0, 0), scale_xyz=(0.45, 0.45, 0.45))
    bb.place("brick", -1.5, 0, 4.2, 3, 1, 1, "sand", sub_col="BW_Props", parent=bike_piv, scale_xyz=(1.05, 0.25, 0.35))
    bb.place("brick", -1.4, 0, 2.6, 3, 1, 1, "sand", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(0, -34, 0), scale_xyz=(0.95, 0.25, 0.35))
    bb.place("brick",  1.2, 0, 2.8, 1, 1, 4, "sand", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(0, -14, 0), scale_xyz=(0.28, 0.28, 1.0))
    bb.place("tile",  -1.4, 0, 5.2, 1, 1, 1, "bark_brown", sub_col="BW_Props", parent=bike_piv, scale_xyz=(1.1, 0.6, 0.6))
    bb.place("tile",   1.1, -0.5, 6.2, 1, 2, 1, "charcoal", sub_col="BW_Props", parent=bike_piv, scale_xyz=(0.3, 0.85, 0.4))

    # Bistro Table + 2 Chairs + Mugs
    tx_c, ty_c = 13, 1
    bb.place("round", tx_c + 0.5, ty_c + 0.5, 1, 1, 1, 4, "charcoal", sub_col="BW_Props")
    bb.place("round_tile", tx_c, ty_c, 5, 2, 2, 1, "warm_wood", sub_col="BW_Props")
    bb.place("round", tx_c + 0.2, ty_c + 0.4, 6, 1, 1, 1, "coral", sub_col="BW_Props", scale_xyz=(0.65, 0.65, 1.0))
    bb.place("round", tx_c + 1.0, ty_c + 0.9, 6, 1, 1, 1, "azure", sub_col="BW_Props", scale_xyz=(0.65, 0.65, 1.0))
    for cx_ch in (tx_c - 2, tx_c + 2):
        bb.place("brick", cx_ch, ty_c, 1, 2, 2, 2, "cedar_brown", sub_col="BW_Props")
        bb.place("tile",  cx_ch, ty_c, 3, 2, 2, 1, "warm_wood", sub_col="BW_Props")
        bb.place("brick", cx_ch + (0 if cx_ch < tx_c else 1), ty_c, 4, 1, 2, 3, "cedar_brown", sub_col="BW_Props")

    # Lower-Left Foreground Wooden Garden Crate + Tools
    crx, cry = -11, -11
    bb.place("brick", crx, cry, 1, 3, 2, 3, "warm_wood", sub_col="BW_Props")
    bb.place("brick", crx + 0.4, cry + 0.3, 4, 1, 1, 2, "warm_gray", sub_col="BW_Props", rot_xyz_deg=(12, -16, 0), scale_xyz=(0.4, 0.3, 1.3))
    bb.place("brick", crx + 1.6, cry + 0.5, 4, 1, 1, 2, "warm_gray", sub_col="BW_Props", rot_xyz_deg=(-8, 18, 0), scale_xyz=(0.4, 0.3, 1.3))
    bb.place("round", crx + 1.0, cry + 0.3, 4, 1, 1, 1, "coral", sub_col="BW_Props")

    # Macro Hero Brick Stack (spotless close-up verification zone!)
    for mx in (4, 6, 8, 10):
        bb.place("tile", mx, -18, 0, 2, 2, 1, "cream" if mx % 4 == 0 else "sand", sub_col="BW_Plaza")
    bb.place("brick", 6, -18, 1, 2, 2, 3, "coral", sub_col="BW_Props")
    bb.place("brick", 6, -18, 4, 2, 2, 3, "butter", sub_col="BW_Props")
    bb.place("brick", 8, -18, 1, 2, 2, 3, "teal", sub_col="BW_Props")

    # Micro Grounding: Tile-Crack Sprouts, Tiny Flowers & Pebbles
    for (fx, fy, fcol) in (
        (10, -2, "coral"), (10, -4, "butter"), (11, -10, "butter"), (-9, -11, "coral"),
        (-15, -1, "coral"), (-16, -3, "butter"), (12, 4, "sky_pastel"), (-8, 3, "coral"),
        (7, -12, "butter"), (10, -8, "sky_pastel"),
    ):
        bb.place("round",  fx, fy, 1, 1, 1, 1, "meadow", sub_col="BW_Micro")
        bb.place("flower", fx, fy, 2, 1, 1, 1, fcol, sub_col="BW_Micro")
    for (px, py, mk) in (
        (-8, -8, "warm_gray"), (6, -9, "warm_gray"), (8, -6, "pale_stone"),
        (-10, -7, "lime"), (9, -1, "lime"), (-6, 3, "lime"), (5, 4, "pale_stone"),
        (-12, -8, "pale_stone"), (4, -12, "warm_gray"), (-3, -12, "lime"),
    ):
        bb.place("round_tile" if mk != "lime" else "round", px, py, 1, 1, 1, 1, mk, sub_col="BW_Micro")

    return bb


# =============================================================================
# 5. Crisp Blue-Sky Nishita Daylight Rig + Blue Mist Pass + Color Balance Compositor!
# =============================================================================

def setup_clear_bluesky_daylight(sc, width=1920, height=1080, samples=32):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
    sc.render.image_settings.file_format = "PNG"

    _try(sc.eevee, "taa_render_samples", samples)
    _try(sc.eevee, "use_raytracing", True)
    _try(sc.eevee, "use_fast_gi", True)
    _try(sc.eevee, "fast_gi_distance", 1.5)
    _try(sc.eevee, "use_shadows", True)
    _try(sc.eevee, "shadow_pool_size", "512")

    # AgX - Punchy with luminous sunny daylight exposure (-0.30 -> rich vibrant greens + crisp cobalt blue sky!)
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Punchy")
    _try(sc.view_settings, "exposure", -0.30)

    # 1. WORLD SHADER — Blender 5.3 Nishita Physical Sky (`MULTIPLE_SCATTERING`)!
    w = bpy.data.worlds.new("BrickWorld_ClearBlueSky")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()

    sky = N.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    _try(sky, "sun_disc", False)
    _try(sky, "air_density", 1.0)
    _try(sky, "aerosol_density", 0.18)   # Crystal-clear sky, zero dust/beige!
    _try(sky, "ozone_density", 3.5)      # Deep vivid cobalt-azure sky!
    _try(sky, "sun_elevation", math.radians(38.0))
    _try(sky, "sun_rotation", math.radians(128.0))

    # Camera sky ray: crisp vivid cobalt-to-azure blue right above the rolling green hills!
    hsv_cam = N.new("ShaderNodeHueSaturation")
    hsv_cam.inputs["Saturation"].default_value = 1.42
    hsv_cam.inputs["Value"].default_value = 0.62
    L.new(sky.outputs["Color"], hsv_cam.inputs["Color"])
    bg_cam = N.new("ShaderNodeBackground")
    bg_cam.inputs["Strength"].default_value = 0.96
    L.new(hsv_cam.outputs["Color"], bg_cam.inputs["Color"])

    # Ambient / shadow fill ray: clean cool sky-blue light (0.14 -> sunny greens stay lush emerald, shadows stay crisp blue!)
    bg_lit = N.new("ShaderNodeBackground")
    bg_lit.inputs["Strength"].default_value = 0.14
    L.new(sky.outputs["Color"], bg_lit.inputs["Color"])

    lp = N.new("ShaderNodeLightPath")
    mix_sh = N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mix_sh.inputs["Fac"])
    L.new(bg_lit.outputs["Background"], mix_sh.inputs[1])
    L.new(bg_cam.outputs["Background"], mix_sh.inputs[2])
    out = N.new("ShaderNodeOutputWorld")
    L.new(mix_sh.outputs["Shader"], out.inputs["Surface"])

    # Enable Mist Pass starting right behind hero cottage across the rolling hills!
    vl = sc.view_layers[0]
    _try(vl, "use_pass_mist", True)
    _try(w.mist_settings, "use_mist", True)
    _try(w.mist_settings, "start", 14.0)
    _try(w.mist_settings, "depth", 24.0)
    _try(w.mist_settings, "height", 0.0)
    _try(w.mist_settings, "falloff", "QUADRATIC")

    # 2. CRISP WARM-WHITE SUN LIGHT (~5400K #FFF4E0, elevation=38°, energy=4.5, angle=2.8°!)
    sd = bpy.data.lights.new("Key_CrispDaylightSun", "SUN")
    sd.energy = 4.5
    sd.color = (1.0, 0.957, 0.878)      # Pure warm-white ~5400K daylight (#FFF4E0)
    sd.angle = math.radians(2.8)
    _try(sd, "use_shadow", True)
    _try(sd, "shadow_maximum_resolution", 0.025)
    _try(sd, "shadow_cascade_max_distance", 36.0)
    so = bpy.data.objects.new("Key_CrispDaylightSun", sd)
    sun_src = Vector((8.0, -6.0, 7.81))
    so.rotation_euler = (Vector((0.0, 0.0, 0.0)) - sun_src).to_track_quat("-Z", "Y").to_euler()
    link_to(so, "Lights_ClearDaylight")

    # 3. MODERATE 2700K PRACTICAL LIGHTS (cozy warm glow inside windows & streetlamp without fighting daylight!)
    practical_specs = [
        ("Practical_Streetlamp_2700K", (11.0 * P, 2.0 * P, 25.5 * HP), 48.0, (1.0, 0.72, 0.30), 0.14, True),
        ("Practical_DoorRoom_2700K",   (-3.0 * P, 8.8 * P, 14.0 * HP), 34.0, (1.0, 0.66, 0.24), 0.22, False),
        ("Practical_DoorSpill_2700K",  (-3.0 * P, 5.2 * P,  9.5 * HP), 12.0, (1.0, 0.70, 0.28), 0.26, False),
        ("Practical_WinRoom_2700K",    ( 5.5 * P, 8.8 * P, 17.0 * HP), 30.0, (1.0, 0.66, 0.24), 0.22, False),
        ("Practical_Upstairs_2700K",   (-0.5 * P, 9.0 * P, 34.5 * HP), 24.0, (1.0, 0.68, 0.26), 0.22, False),
        ("Practical_SconceL_2700K",    (-7.5 * P, 4.8 * P, 21.0 * HP),  7.0, (1.0, 0.72, 0.30), 0.10, False),
        ("Practical_SconceR_2700K",    ( 0.5 * P, 4.8 * P, 21.0 * HP),  7.0, (1.0, 0.72, 0.30), 0.10, False),
    ]
    for pname, ploc, pen, pcol, prad, psh in practical_specs:
        ld = bpy.data.lights.new(pname, "POINT")
        ld.energy = pen
        ld.color = pcol
        ld.shadow_soft_size = prad
        _try(ld, "use_shadow", psh)
        lo = bpy.data.objects.new(pname, ld)
        lo.location = Vector(ploc)
        link_to(lo, "Lights_ClearDaylight")

    # 4. BLENDER 5.3 COMPOSITOR:
    #    RLayers -> Blue Aerial Perspective Mist Mix (#9ECBF8 @ 0.21)
    #            -> Color Balance (Lift 0.95/0.99/1.05, Gamma 0.98/1.00/1.02, Gain 1.02/1.01/0.99)
    #            -> Ultra-Subtle Fog Glow (Threshold 2.4, Strength 0.08) -> Output
    ng = bpy.data.node_groups.new("Comp_ClearBlueDiorama", "CompositorNodeTree")
    sc.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    cN, cL = ng.nodes, ng.links

    rl = cN.new("CompositorNodeRLayers")
    go = cN.new("NodeGroupOutput")

    # Scale Mist Pass to subtle 0.21 airy blue aerial perspective factor
    mist_mul = cN.new("ShaderNodeMath")
    mist_mul.operation = "MULTIPLY"
    mist_mul.use_clamp = True
    mist_mul.inputs[1].default_value = 0.21
    cL.new(rl.outputs["Mist"], mist_mul.inputs[0])

    # Mix crisp sky-blue mist (#9ECBF8) over background hills/cottages (hero stays 0% hazy!)
    mix_mist = cN.new("ShaderNodeMix")
    mix_mist.data_type = "RGBA"
    cL.new(mist_mul.outputs[0], _get_input(mix_mist, "Factor", "VALUE"))
    cL.new(rl.outputs["Image"], _get_input(mix_mist, "A", "RGBA"))
    _get_input(mix_mist, "B", "RGBA").default_value = (*hex_lin("#9ECBF8"), 1.0)

    # Color Balance (Lift / Gamma / Gain) — explicit RGBA sockets in Blender 5.3!
    cb = cN.new("CompositorNodeColorBalance")
    _set_input(cb, "Type", "Lift/Gamma/Gain")
    _get_input(cb, "Lift", "RGBA").default_value  = (0.955, 0.99, 1.045, 1.0)
    _get_input(cb, "Gamma", "RGBA").default_value = (0.985, 1.00, 1.015, 1.0)
    _get_input(cb, "Gain", "RGBA").default_value  = (1.02, 1.01, 0.99, 1.0)
    cL.new(_get_output(mix_mist, "Result", "RGBA"), _get_input(cb, "Image", "RGBA"))

    # Ultra-subtle Fog Glow (high threshold, low strength -> ZERO yellow fog!)
    gl = cN.new("CompositorNodeGlare")
    _set_input(gl, "Type", "Fog Glow")
    _set_input(gl, "Quality", "High")
    _set_input(gl, "Threshold", 2.40)
    _set_input(gl, "Smoothness", 0.30)
    _set_input(gl, "Strength", 0.08)
    _set_input(gl, "Size", 0.55)
    _set_input(gl, "Tint", (1.0, 0.96, 0.88, 1.0))
    cL.new(cb.outputs["Image"], gl.inputs["Image"])
    cL.new(gl.outputs["Image"], go.inputs["Image"])


# =============================================================================
# 6. CLI Entrypoint: Save brick_world_v3.blend + Render Wide, Closeup & Cast-in-World!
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
    out_blend = ws / "assets" / "environment" / "brick_world_v3.blend"
    rdir = ws / "renders" / "brick_world_v3"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    rdir.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    print("[brick_world_v3] Keeping approved M_Brick_ABS_Master + optical shaders...", flush=True)
    mats = build_brick_palette()

    print("[brick_world_v3] Building crisp blue-sky toy-brick village (rolling hills, clustered trees, hero-grade cottages)...", flush=True)
    bb = build_toy_brick_world_v3(mats)
    print(f"[brick_world_v3] Assembled {bb.count} interlocking toy bricks using {len(_BRICK_MESH_CACHE)} shared prototypes!", flush=True)

    setup_clear_bluesky_daylight(sc, width=1920, height=1080, samples=opts["samples"])

    # Refined Left-Side 3/4 Establishing Camera looking cleanly ACROSS the village into the vivid +Z blue Nishita sky!
    cd = bpy.data.cameras.new("Cam_BrickWorld_v3")
    cd.lens = 42.0
    cd.sensor_width = 36.0
    cd.clip_end = 450.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 2.6
    co = bpy.data.objects.new("Cam_BrickWorld_v3", cd)
    co.location = Vector((-3.10, -8.90, 2.72))
    tgt_wide = Vector((0.35, 1.55, 1.72))
    co.rotation_euler = (tgt_wide - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.dof.focus_distance = (Vector((0.0, 0.45, 1.05)) - co.location).length
    link_to(co, "Lights_ClearDaylight")
    sc.camera = co

    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[brick_world_v3] Saved standalone brick world v3: {out_blend}", flush=True)

    # Render 1: Wide 3/4 View
    wide_png = rdir / "brick_world_v3_wide.png"
    sc.render.filepath = str(wide_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v3] Rendered {wide_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 2: Macro Close-Up (verify approved ABS plastic quality + crisp sunlight vs cool-blue shadows!)
    co.location = Vector((1.52, -2.84, 0.64))
    tgt_cu = Vector((0.86, -2.04, 0.24))
    co.rotation_euler = (tgt_cu - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 72.0
    cd.dof.aperture_fstop = 3.0
    cd.dof.focus_distance = (tgt_cu - co.location).length
    cu_png = rdir / "brick_world_v3_closeup.png"
    sc.render.filepath = str(cu_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v3] Rendered {cu_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 3: Hybrid Hero Cast-in-World from Refined Left-Side 3/4 Angle!
    try:
        from felt_chibi_factory import REACTION_PRESETS, apply_reaction_pose, build_chibi_from_recipe, load_archetypes

        archs = load_archetypes()
        placements = [
            ("explorer",    (-0.78, -0.62, HP),  18.0, REACTION_PRESETS["Happy"]),
            ("storyteller", ( 0.00, -0.56, HP),   6.0, archs["storyteller"]["lineup_pose"]),
            ("inventor",    ( 0.78, -0.50, HP),  -6.0, REACTION_PRESETS["Thinking"]),
        ]
        for akey, loc, yaw_deg, pose_spec in placements:
            piv, arm, parts = build_chibi_from_recipe(archs[akey], prefix=f"Cast_{akey}_")
            piv.location = Vector(loc)
            piv.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)), "XYZ")
            apply_reaction_pose(arm, parts, pose_spec)

        co.location = Vector((-2.85, -8.15, 2.45))
        tgt_cast = Vector((0.32, 1.25, 1.58))
        co.rotation_euler = (tgt_cast - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 42.0
        cd.dof.aperture_fstop = 2.8
        cd.dof.focus_distance = (Vector((0.0, -0.56, 0.65)) - co.location).length
        cast_png = rdir / "brick_world_v3_with_cast.png"
        sc.render.filepath = str(cast_png)
        ts = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[brick_world_v3] Rendered {cast_png.name} in {time.time() - ts:.1f}s", flush=True)
    except Exception:
        traceback.print_exc()

    print(f"[brick_world_v3] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
