"""build_brick_world_v2.py: Golden-Hour Cinematic Toy-Brick Diorama World Builder (Blender 5.2/5.3 EEVEE + AgX).

Rebuilds the toy-brick environment directly to our new visual Look-Dev target:
- Warm Golden Hour Diorama Lighting (28-deg raking golden sun + soft sky fill + warm hilltop rim +
  real 2700K practical glowing interiors behind translucent glass windows/doors + glowing streetlamp casting
  real warm light & reflections on glossy plaza tiles + Blender 5.3 Compositor Fog Glow).
- Upgraded Single-Shader Master ABS Plastic (`Object Info -> Color` + Subsurface Weight 0.10 for realistic
  plastic light transmission at edges/leaves + subtle crossed micro-scratches + velvety glossy tile bounce).
- 100% Plain Smooth Blank Studs (ZERO text, ZERO logos, ZERO branding anywhere).
- Closed, Extended Living Horizon (ZERO empty sky/ground void!):
  * 2-Story Hero Village Cottage scaled properly to puppets (door height = 1.36x puppet height = 1.296m!),
    warm glowing interior rooms with furniture silhouettes behind real semi-transparent glass panes,
    striped awning, azure shutters, flowerboxes, wall sconces, symbolic icon signboard (no text),
    45-deg coral/tangerine slope roof, chimney + translucent rising brick smoke puffs.
  * 5 Flanking & Hillside Background Brick Cottages + Winding Cobblestone Village Lane +
    Continuous Terraced Rolling Studded Green Hills + 20+ Brick Pine Trees & Organic Layered Broadleaf Trees.
  * Rich Everyday Storytelling Props: Teal park bench, brick bicycle leaning on wall, terracotta flowerpots,
    brick watering can, wooden foreground garden crate with tools, bistro table + 2 chairs + brick mugs,
    recessed multi-depth glossy pond with visible studded floor, lily pads & coral lotus, sprouts in tile cracks.
- Shallow Miniature Depth of Field (`f/3.2 - f/3.6`) across ALL renders (wide, cast-in-world, closeup).

Outputs:
    assets/environment/brick_world_v2.blend
    renders/brick_world_v2/brick_world_v2_wide.png
    renders/brick_world_v2/brick_world_v2_closeup.png
    renders/brick_world_v2/brick_world_v2_with_cast.png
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
BEVEL_W = 0.0036    # Crisp beveled plastic edges catching warm Golden Hour highlights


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


# =============================================================================
# 1. Upgraded Toy-Brick ABS & Optical Materials (Fast Intel Arc Shader Budget!)
#    - ONE single compiled opaque ABS shader (`M_Brick_ABS_Master`) reading `Object Info -> Color`
#      NOW WITH `Subsurface Weight = 0.10` for real translucent plastic edge/leaf warmth!
#    - Plus 5 specialized optical shaders (ClearGlass, PondWater, Smoke, LanternGlow, WarmInteriorGlow)
#      = ONLY 6 compiled shaders total powering 28+ vibrant brick hues!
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
    # Vibrant storybook brick primaries & terracotta (deepened for rich Golden Hour saturation!)
    "butter":        "#EBB838",
    "butter_soft":   "#EED06E",
    "coral":         "#CF4030",
    "terracotta":    "#A83F28",
    "brick_red":     "#8E2A22",
    "tangerine":     "#E67A28",
    "amber_roof":    "#D66822",
    "pink_lotus":    "#E2546E",
    # Blues & teals (vibrant sunlit turquoise pond & crisp azure shutters!)
    "azure":         "#247AD0",
    "teal":          "#1F9296",
    "teal_deep":     "#0E748C",
    "sky_pastel":    "#72BCE4",
    # Rich natural toy-brick greens (deeper shadows, golden sunlit tips!)
    "forest":        "#1B4D2B",
    "pine_dark":     "#164028",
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
    rough_base: float = 0.165,
    coat_weight: float = 0.36,
    coat_rough: float = 0.115,
    scratch_str: float = 0.048,
    ao_str: float = 0.44,
    sss_weight: float = 0.10,
):
    """ONE compiled realistic ABS plastic shader with SSS edge translucency + micro-scratches + seam AO."""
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

    # 1. Per-Object Color + Crisp Seam Ambient Occlusion (warm-cool balanced dark crease)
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

    # Real ABS Optical + Subsurface Translucent Edge Warmth!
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
    """Fast EEVEE Next Alpha-Blended glossy plastic glass / pond water / chimney smoke!"""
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


def make_emissive_glow_mat(name: str, hex_col: str, emission_str: float = 6.5, rough: float = 0.14):
    """Warm 2700K glowing brick filament / glowing window room core triggering soft Compositor Fog Glow!"""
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
    """Only 6 fast compiled shaders powering ALL 35+ brick colors & optical glass/water/smoke!"""
    return {
        "abs":           make_master_abs_plastic_mat("M_Brick_ABS_Master", rough_base=0.16, coat_weight=0.38, coat_rough=0.11, scratch_str=0.048, ao_str=0.45, sss_weight=0.10),
        "clear_glass":   make_translucent_optical_mat("M_Brick_ClearGlass", "#FFEBD0", alpha=0.16, rough=0.04, coat=0.92, coat_rough=0.04, emission_hex="#E89428", emission_str=0.05),
        "pond_water":    make_translucent_optical_mat("M_Brick_PondWater",  "#18B6DC", alpha=0.42, rough=0.03, coat=0.96, coat_rough=0.02, emission_hex="#148EB2", emission_str=0.08),
        "smoke_clear":   make_translucent_optical_mat("M_Brick_SmokeClear", "#FFF6EA", alpha=0.32, rough=0.14, coat=0.65, coat_rough=0.10, emission_hex="#FFE8C4", emission_str=0.22),
        "lantern_glow":  make_emissive_glow_mat("M_Brick_LanternGlow",  "#FFBF36", emission_str=8.5, rough=0.12),
        "interior_glow": make_emissive_glow_mat("M_Brick_InteriorGlow", "#EA821C", emission_str=1.8, rough=0.35),
    }


# =============================================================================
# 2. Modular Toy-Brick Prototype Mesh Cache (Linked Data = Fast on Intel Arc!)
# =============================================================================

_BRICK_MESH_CACHE = {}
SPECIAL_BUCKETS = {"clear_glass", "pond_water", "smoke_clear", "lantern_glow", "interior_glow"}


def _add_blank_stud(bm, cx: float, cy: float, z_top: float, segs: int = 16):
    """Add ONE completely plain, smooth, blank cylindrical toy-brick stud with crisp top chamfer (ZERO logos!)."""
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
    bm.faces.new(ring2)  # Completely plain smooth blank flat top!


def get_brick_mesh(kind: str, sx: int, sy: int, h_plates: int, mat_key: str, mats: dict):
    """Build or fetch a cached beveled interlocking toy-brick mesh (shared across ALL colors via Object Info!)."""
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
        # 45-deg classic toy-brick roof slope: high stud row at +Y back, sloping down to -Y front lip!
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
        # Smooth studless 45-deg roof slope tile (clean iconic overlapping roof slabs just like the reference!)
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
        # Tapered toy-brick terracotta flowerpot (wider top rim + subtle lip!)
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
        # Tiered 8-sided crisp beveled brick conifer frond tier (distinctly plastic toy-brick pine look!)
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
        # Toy-brick rubber tire ring for miniature bicycle!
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
            bm.faces.new((vs[0], vs[1], vs[2], vs[3]))  # outer tread
            bm.faces.new((vs[7], vs[6], vs[5], vs[4]))  # inner rim
            bm.faces.new((vs[4], vs[5], vs[1], vs[0]))  # side -Y
            bm.faces.new((vs[3], vs[2], vs[6], vs[7]))  # side +Y
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Precision injection-molded shading: flat faces razor-flat, bevel strips & curved barrels silky-smooth!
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
    """Grid-snapped interlocking toy-brick world assembler supporting optional local parent transforms for angled cottages!"""

    def __init__(self, mats: dict, col_name: str = "Brick_World"):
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
# 3. Reusable Modular Builders: Layered Broadleaf Trees, Brick Pines & Village Cottages!
# =============================================================================

def build_organic_broadleaf_tree(bb: BrickBuilder, tx: float, ty: float, tz_p: int = 1, height_bricks: int = 7, scale_canopy: float = 1.0, seed: int = 42, sub_col: str = "BW_Trees"):
    """Asymmetric multi-plate layered brick tree (ZERO boxy cubes! Sunlight filters between leaf slabs!)."""
    rng = random.Random(seed)
    # Flared brick roots grounding the trunk solidly
    for (rx, ry, rot) in ((-1, 0, 90), (2, 0, -90), (0, -1, 0), (1, 2, 180)):
        bb.place("slope", tx + rx, ty + ry, tz_p, 1, 1, 2, "bark_brown", rot_z_deg=rot, sub_col=sub_col)
    # Solid stacked 2x2 round interlocking wood trunk
    for bi in range(height_bricks):
        mk = "bark_brown" if bi % 2 == 0 else "cedar_brown"
        bb.place("round", tx, ty, tz_p + bi * 3, 2, 2, 3, mk, sub_col=sub_col)
    z_can = tz_p + height_bricks * 3
    # Branch arms radiating cleanly underneath foliage
    bb.place("brick", tx - 2, ty, z_can - 2, 6, 2, 2, "bark_brown", sub_col=sub_col)
    bb.place("brick", tx, ty - 2, z_can - 2, 2, 6, 2, "bark_brown", sub_col=sub_col)

    # Irregular multi-tone overlapping thin 1-plate & 2-plate studded leaf clusters!
    # Deep forest shadows underneath -> lush meadow mid-boughs -> sunlit olive/lime tips ONLY on top!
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
            bb.place("brick", tx + ox, ty + oy, z_can + dz, sw, sd, hp, mk, sub_col=sub_col)
    # Scattered sunlit 1x1 & 2x1 tip leaf plates creating dappled organic silhouettes!
    for _ in range(10):
        dx = rng.randint(-4, 4)
        dy = rng.randint(-3, 3)
        dz = rng.randint(1, 5)
        mk = rng.choice(("lime", "olive", "meadow"))
        bb.place("brick", tx + dx, ty + dy, z_can + dz, rng.choice((1, 2)), 1, 1, mk, sub_col=sub_col)


def build_brick_pine_tree(bb: BrickBuilder, tx: float, ty: float, tz_p: int = 1, tiers: int = 5, sub_col: str = "BW_Trees"):
    """Tiered beveled dark-green toy-brick pine/conifer tree (iconic village hillside pines!)."""
    bb.place("round", tx, ty, tz_p, 2, 2, 4, "bark_brown", sub_col=sub_col)
    cur_z = tz_p + 3
    for i in range(tiers):
        w = max(2, (tiers - i) + 1)
        h_p = 4 if i < tiers - 1 else 5
        mk = "pine_dark" if i % 2 == 0 else "forest"
        # Center each cone tier over the 2x2 trunk center `(tx+1, ty+1)`
        obj = bb.place("cone_pine", tx + 1 - w * 0.5, ty + 1 - w * 0.5, cur_z, w, w, h_p, mk, rot_z_deg=(i * 22.5), sub_col=sub_col)
        cur_z += h_p - 1
    bb.place("round", tx + 0.5, ty + 0.5, cur_z, 1, 1, 2, "meadow", sub_col=sub_col)


def build_brick_bush(bb: BrickBuilder, bx: float, by: float, bz_p: int = 1, w: int = 4, d: int = 3, h_layers: int = 3, seed: int = 7, sub_col: str = "BW_Foliage"):
    """Organic irregular multi-tone brick hedge / bush cluster."""
    rng = random.Random(seed)
    for l in range(h_layers):
        mk = ("forest", "meadow", "olive", "lime")[min(l, 3)]
        sw = max(2, w - l)
        sd = max(2, d - (l // 2))
        ox = rng.choice((0, 1)) if l > 0 else 0
        bb.place("brick", bx + ox, by, bz_p + l * 2, sw, sd, 2, mk, sub_col=sub_col)
        if l < h_layers - 1:
            bb.place("brick", bx + rng.randint(0, max(1, w - 2)), by + rng.randint(0, max(1, d - 2)), bz_p + l * 2 + 1, 2, 2, 1, "olive" if l == 0 else "lime", sub_col=sub_col)


def build_background_cottage(bb: BrickBuilder, loc_xyz, rot_z_deg: float = 0.0, scale: float = 1.0, roof_main: str = "coral", wall_col: str = "cream", name: str = "BG_Cottage"):
    """Reusable full interlocking background brick village cottage with glowing 2700K windows, chimney & picket fence!"""
    piv = bpy.data.objects.new(name, None)
    piv.location = Vector(loc_xyz)
    piv.rotation_euler = Euler((0.0, 0.0, math.radians(rot_z_deg)), "XYZ")
    piv.scale = Vector((scale, scale, scale))
    get_col("BW_VillageCottages", bb.col).objects.link(piv)

    w_s, d_s = 14, 10
    hx0, hx1 = -w_s // 2, w_s // 2
    hy0, hy1 = -d_s // 2, d_s // 2
    sc = "BW_VillageCottages"

    # Stone plinth + Ground & Upper walls (with door & glowing windows!)
    for ci in range(7):
        gz = ci * 3
        mk = "warm_gray" if ci == 0 else (wall_col if ci < 5 else "warm_cream")
        skips_front = []
        if ci < 4:
            skips_front.append((-2, 2))    # doorway
        if 2 <= ci < 4:
            skips_front.append((-5, -3))   # left window
            skips_front.append((3, 5))     # right window
        bb.place_wall_course_x(hx0, hx1, hy0, gz, 3, mk, stagger=(ci % 2 == 1), skip_ranges=skips_front, sub_col=sc, parent=piv)
        bb.place_wall_course_x(hx0, hx1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 1), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc, parent=piv)

    # Cozy recessed wooden door & glowing warm 2700K windows!
    bb.place("brick", -2, hy0 + 1, 0, 4, 1, 12, "bark_brown", sub_col=sc, parent=piv)
    for wx in (-5, 3):
        bb.place("brick", wx, hy0 + 1, 6, 2, 1, 6, "interior_glow", sub_col=sc, parent=piv)
        bb.place("tile", wx, hy0 - 1, 5, 2, 1, 1, "cedar_brown", sub_col=sc, parent=piv)
        bb.place("flower", wx, hy0 - 1, 6, 1, 1, 1, "coral", sub_col=sc, parent=piv)

    # Pitched 45-deg roof + Gable attic with glowing attic window + Brick chimney!
    roof_tiers = 6
    for ti in range(roof_tiers):
        gz = 21 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end in (hx0, hx1 - 1):
            if gy_f + 1 < gy_b:
                bb.place_wall_course_y(gx_end, gy_f + 1, gy_b, gz, 3, wall_col, stagger=(ti % 2 == 1), sub_col=sc, parent=piv)
        # Front gable masonry on side-turned cottages
        for x in range(hx0 - 1, hx1 + 1, 2):
            rcol = "tangerine" if (x + ti * 2) % 6 == 0 else roof_main
            bb.place("slope_tile", x, gy_f, gz, 2, 2, 3, rcol, rot_z_deg=0.0, sub_col=sc, parent=piv)
            bb.place("slope_tile", x, gy_b - 1, gz, 2, 2, 3, rcol, rot_z_deg=180.0, sub_col=sc, parent=piv)
    peak_gz = 21 + roof_tiers * 3
    for x in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", x, hy0 + 4, peak_gz, 2, 2, 1, "dark_stone", sub_col=sc, parent=piv)
    # Chimney
    for gz in range(27, 45, 3):
        bb.place("brick", 3, 0, gz, 2, 2, 3, "warm_gray" if (gz // 3) % 2 == 0 else "sand", sub_col=sc, parent=piv)
    bb.place("tile", 2, -1, 45, 4, 4, 1, "dark_stone", sub_col=sc, parent=piv)

    # Cute cedar brick picket fence in front of background cottage!
    for fx in range(hx0 - 2, hx1 + 3, 2):
        if -2 <= fx < 2:
            continue
        bb.place("brick", fx, hy0 - 3, 0, 1, 1, 5, "warm_wood", sub_col=sc, parent=piv)
    bb.place("tile", hx0 - 2, hy0 - 3, 2, w_s + 4, 1, 1, "cedar_brown", sub_col=sc, parent=piv)
    return piv


# =============================================================================
# 4. Build Complete Living Golden-Hour Toy-Brick Village World (v2!)
# =============================================================================

def build_toy_brick_world_v2(mats: dict) -> BrickBuilder:
    bb = BrickBuilder(mats, "Brick_World_v2")
    rng = random.Random(2026)

    # -------------------------------------------------------------------------
    # A. CONTINUOUS STUDDED GROUND BASEPLATE + MULTI-TONE GLOSSY COURTYARD + WINDING LANE
    # -------------------------------------------------------------------------
    # Deep foundation base tiles under everything (studless -> zero hidden verts)
    for gx in range(-56, 60, 8):
        for gy in range(-22, 66, 8):
            bb.place("tile", gx, gy, -1, 8, 8, 1, "meadow", sub_col="BW_Baseplate")

    # Studded Meadow / Olive / Lime Grass Lawns flanking the plaza & surrounding the village!
    for gx in range(-44, 44, 4):
        for gy in range(-18, 26, 4):
            # Keep hero plaza (-14..12, -16..8) and pond trench (12..24, -14..-1) open!
            if -14 <= gx < 12 and -16 <= gy < 8:
                continue
            if 12 <= gx < 24 and -14 <= gy < 0:
                continue
            mk = "olive" if (gx * 3 + gy * 5) % 7 == 0 else ("lime" if (gx + gy) % 12 == 0 else "meadow")
            bb.place("brick", gx, gy, 0, 4, 4, 1, mk, sub_col="BW_Lawn")

    # HERO COURTYARD PLAZA (`gx = -14..12`, `gy = -16..8`):
    # Richly varied smooth glossy warm stone tiles in 5 harmonious shades (catches golden reflections of boots & lamp!)
    tile_shades = ("cream", "warm_cream", "sand", "pale_stone", "cream", "warm_cream", "honey_tan")
    for gx in range(-14, 12, 2):
        for gy in range(-16, 8, 2):
            # Subtle studded stone border right along outer plaza grass edges
            is_outer_stud = (gx == -14 and gy >= -8) or (gy == -16)
            shade = tile_shades[(abs(gx * 7 + gy * 11) + (gx // 2)) % len(tile_shades)]
            if is_outer_stud:
                bb.place("brick", gx, gy, 0, 2, 2, 1, "sand" if (gx + gy) % 4 == 0 else "warm_gray", sub_col="BW_Plaza")
            else:
                # 88% glossy smooth tiles for realistic soft reflections + 12% outer studded plates for toy-brick texture!
                kind = "brick" if (abs(gx) >= 10 and (gx * 5 + gy * 3) % 7 == 0) else "tile"
                bb.place(kind, gx, gy, 0, 2, 2, 1, shade, sub_col="BW_Plaza")

    # Winding Cobblestone Village Road behind hero house & snaking up into the background hills!
    for gy in range(20, 56, 2):
        # Road curves gently from left-back through right-midground up into distant hills!
        road_cx = int(round(12.0 + 7.5 * math.sin((gy - 22) * 0.14)))
        z_road = max(0, int((gy - 26) * 0.75)) if gy > 26 else 0
        for dx in (-4, -2, 0, 2):
            mk = "warm_gray" if (gy + dx) % 4 == 0 else ("pale_stone" if (gy // 2 + dx) % 3 == 0 else "sand")
            bb.place("tile", road_cx + dx, gy, z_road, 2, 2, 1, mk, sub_col="BW_Road")
    # Cross lane connecting left village houses to main cobblestone street
    for gx in range(-36, 36, 2):
        if -14 <= gx < 14:
            continue
        for gy in (14, 16, 18):
            mk = "warm_gray" if (gx + gy) % 4 == 0 else "pale_stone"
            bb.place("tile", gx, gy, 0, 2, 2, 1, mk, sub_col="BW_Road")

    # -------------------------------------------------------------------------
    # B. CLOSED HORIZON — GENTLE ROLLING MEADOW HILLS + DISTANT SUNLIT PINE RIDGE (ZERO EMPTY SKY VOID!)
    #    Two soft overlapping depth bands: midground gentle green meadows + far rolling pine-crowned ridge
    #    rising gracefully behind the cottages so warm sunlit golden sky peeks softly ONLY between hilltop trees!
    # -------------------------------------------------------------------------
    hill_specs = [
        # Midground gentle rolling meadows right behind the village cottages
        (-74, 26, 46, 24, 6,  0, "meadow", "olive"),
        (-40, 32, 48, 26, 8,  0, "olive",  "lime"),
        ( -6, 36, 50, 26, 7,  0, "meadow", "lime"),
        ( 28, 30, 50, 26, 8,  0, "olive",  "lime"),
        (-86, 14, 30, 24, 5,  0, "meadow", "olive"),
        ( 46, 14, 32, 24, 6,  0, "olive",  "lime"),
        # Far sweeping sunlit hillside ridge closing the upper horizon organically behind the village!
        (-92, 50, 68, 28, 12, 6, "meadow", "olive"),
        (-42, 54, 72, 28, 13, 8, "olive",  "lime"),
        (  6, 56, 74, 28, 12, 8, "meadow", "lime"),
        ( 48, 50, 68, 28, 13, 6, "olive",  "lime"),
        (-68, 68, 86, 26, 11, 18, "forest", "meadow"),
        (  0, 70, 92, 26, 12, 18, "meadow", "olive"),
    ]
    for (hx0, hy0, hw_s, hd_s, tiers, gz0, mk_base, mk_top) in hill_specs:
        for t in range(tiers):
            ins_x = t * 2
            ins_y = t
            cw = hw_s - 2 * ins_x
            cd = hd_s - ins_y
            if cw >= 6 and cd >= 6:
                mk = mk_top if t >= tiers - 2 else (mk_base if t % 2 == 0 else "meadow")
                is_cap = (t == tiers - 1)
                bb.place("tile", hx0 + ins_x, hy0 + ins_y, gz0 + t * 2, cw, cd, 2, mk, sub_col="BW_FarHills")
                # Studded front terrace rim on midground hills (and cap on far ridge) for fast crisp texture!
                if hy0 < 62 or is_cap:
                    for sx_st in range(0, cw, 8):
                        w_st = min(8, cw - sx_st)
                        d_st = min(4, cd) if is_cap else 2
                        bb.place("brick", hx0 + ins_x + sx_st, hy0 + ins_y, gz0 + t * 2 + 1, w_st, d_st, 1, mk, sub_col="BW_FarHills")

    # -------------------------------------------------------------------------
    # C. HERO 2-STORY INTERLOCKING VILLAGE COTTAGE (Properly Scaled to Puppets! Door = 1.36x Puppet Height!)
    #    Footprint: gx in [-12..12] (24 studs = 2.88m), gy in [6..18] (12 studs = 1.44m)
    #    REAL Glowing 2700K Interior Rooms behind translucent glass doors & windows!
    # -------------------------------------------------------------------------
    hx0, hx1 = -12, 12
    hy0, hy1 = 6, 18
    sc_h = "BW_HeroHouse"

    # 1. Ground Stone Foundation Plinth (gz = 1, 4 plates)
    for ci, gz in enumerate((1, 4)):
        mk = "dark_stone" if ci == 0 else "warm_gray"
        # Wide welcoming doorway opening at gx in [-6..0] (6 studs = 0.72m wide!)
        bb.place_wall_course_x(hx0, hx1, hy0, gz, 3, mk, stagger=(ci % 2 == 1), skip_ranges=[(-6, 0)], sub_col=sc_h)
        bb.place_wall_course_x(hx0, hx1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 1), sub_col=sc_h)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc_h)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc_h)
    # Smooth warm-gray doorstep leading into front door
    bb.place("tile", -6, hy0 - 2, 1, 6, 2, 1, "warm_gray", sub_col=sc_h)

    # 2. Ground Floor Interlocking Facade (8 courses: gz = 7..28 -> ceiling at gz=31 = 1.49m!)
    #    Door opening [-6..0] from gz=1..28 (27 plates = 1.296m = 1.36x puppet height!)
    #    Large Front Window [+2..+9] from gz=10..25 (7 studs wide, 5 bricks tall!)
    #    Side Left Window (gx=hx0, gy=9..15) from gz=10..25!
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
        # Corner quoins (alternating cream/sand interlocking blocks!)
        q_col = "sand" if ci % 2 == 0 else "cream"
        for (qx, qy) in ((hx0, hy0), (hx1 - 1, hy0), (hx0, hy1 - 1), (hx1 - 1, hy1 - 1)):
            bb.place("brick", qx, qy, gz, 1, 1, 3, q_col, sub_col=sc_h)

    # 3. REAL WARM LIT INTERIOR ROOMS (Cozy Dark Walnut Interior + Glowing Amber Lamp Core!)
    #    Gives rich deep 2700K golden contrast behind the glass door & windows (ZERO pale white washout!)
    bb.place("tile",  hx0 + 1, hy0 + 1, 1, 22, 10, 1, "bark_brown", sub_col="BW_Interior")    # dark hardwood interior floor
    bb.place("brick", hx0 + 2, hy1 - 3, 2, 20, 1, 28, "warm_wall_in", sub_col="BW_Interior")  # warm toasted walnut backwall
    bb.place("brick", -4, hy1 - 4, 13, 4, 1, 6, "interior_glow", sub_col="BW_Interior")       # cozy hall lamp glow panel
    bb.place("brick",  4, hy1 - 4, 14, 4, 1, 5, "interior_glow", sub_col="BW_Interior")       # cozy living-room hearth glow
    # Interior wooden shelves, table & miniature lamp silhouettes clearly visible through glass!
    bb.place("brick", -5, hy0 + 4, 2, 4, 2, 8,  "bark_brown", sub_col="BW_Interior")
    bb.place("brick",  3, hy0 + 4, 2, 5, 2, 14, "cedar_brown", sub_col="BW_Interior")
    bb.place("brick",  4, hy0 + 3, 16, 2, 1, 2, "coral", sub_col="BW_Interior")
    bb.place("brick",  6, hy0 + 3, 16, 1, 1, 3, "azure", sub_col="BW_Interior")

    # 4. Recessed Wood-Framed Glass Door (`gx = -6..0`, `gz = 1..28` = 1.296m tall!) + Striped Awning!
    #    Wooden door frame stiles + wooden lower kickplate + 2x3 translucent glass window panes + gold doorknob!
    bb.place("brick", -6, hy0 + 1, 1, 1, 1, 27, "bark_brown", sub_col=sc_h)   # left door jamb
    bb.place("brick", -1, hy0 + 1, 1, 1, 1, 27, "bark_brown", sub_col=sc_h)   # right door jamb
    bb.place("brick", -5, hy0 + 1, 1, 4, 1, 8,  "cedar_brown", sub_col=sc_h)  # solid lower wood door panel
    bb.place("brick", -5, hy0 + 1, 25, 4, 1, 3, "bark_brown", sub_col=sc_h)   # top door header
    # Cross mullions inside glass door
    bb.place("brick", -3, hy0 + 1, 9, 1, 1, 16, "cedar_brown", sub_col=sc_h)  # vertical mullion
    bb.place("brick", -5, hy0 + 1, 16, 4, 1, 1, "cedar_brown", sub_col=sc_h)  # horizontal mullion
    # Semi-transparent glossy glass behind the mullions so 2700K room light streams straight through!
    bb.place("tile", -5, hy0 + 1.4, 9, 4, 1, 16, "clear_glass", sub_col=sc_h)
    # Gold stud doorknob
    knob = bb.place("round", -1.4, hy0, 11, 1, 1, 1, "gold", sub_col=sc_h, rot_xyz_deg=(90.0, 0.0, 0.0))
    knob.location = Vector((-0.8 * P, (hy0 + 0.55) * P, 11.5 * HP))
    # Iconic Coral & White Striped 45-deg Awning over doorway!
    for idx_a, gx in enumerate(range(-7, 1, 1)):
        bb.place("slope_tile", gx, hy0 - 2, 28, 1, 2, 3, "coral" if idx_a % 2 == 0 else "white_pure", sub_col=sc_h)
        bb.place("brick", gx, hy0 - 1, 30, 1, 1, 1, "coral" if idx_a % 2 == 0 else "white_pure", sub_col=sc_h)

    # 5. Recessed Front & Side Multi-Pane Glass Windows + Azure Shutters + Overflowing Flowerboxes!
    # Front Window (gx=2..9, gz=10..25)
    bb.place("tile", 2, hy0 + 1.4, 10, 7, 1, 15, "clear_glass", sub_col=sc_h)
    bb.place("brick", 5, hy0 + 1, 10, 1, 1, 15, "white_pure", sub_col=sc_h)   # center vertical mullion
    bb.place("brick", 2, hy0 + 1, 17, 7, 1, 1,  "white_pure", sub_col=sc_h)   # horizontal mullion
    bb.place("tile", 2, hy0 - 1, 9, 7, 2, 1, "white_pure", sub_col=sc_h)      # crisp windowsill
    for sx_sh in (1, 9):
        for gz in range(10, 25, 3):
            bb.place("brick", sx_sh, hy0 - 1, gz, 1, 1, 3, "azure", sub_col=sc_h)
    # Overflowing multi-color front flowerbox!
    bb.place("brick", 2, hy0 - 1, 7, 7, 1, 2, "cedar_brown", sub_col=sc_h)
    for fx, fcol in ((2, "coral"), (3, "sky_pastel"), (4, "butter"), (5, "pink_lotus"), (6, "white_pure"), (7, "coral"), (8, "butter")):
        bb.place("round", fx, hy0 - 1, 9, 1, 1, 1, "meadow" if fx % 2 == 0 else "lime", sub_col=sc_h)
        bb.place("flower", fx, hy0 - 1, 10, 1, 1, 1, fcol, sub_col=sc_h)

    # Left Side Window (gx=hx0, gy=9..15, gz=10..25)
    bb.place("tile", hx0 + 1.4, 9, 10, 1, 6, 15, "clear_glass", sub_col=sc_h)
    bb.place("brick", hx0 + 1, 12, 10, 1, 1, 15, "white_pure", sub_col=sc_h)
    bb.place("brick", hx0 + 1, 9, 17, 1, 6, 1, "white_pure", sub_col=sc_h)
    for sy_sh in (8, 15):
        for gz in range(10, 25, 3):
            bb.place("brick", hx0 - 1, sy_sh, gz, 1, 1, 3, "azure", sub_col=sc_h)
    bb.place("brick", hx0 - 1, 9, 7, 1, 6, 2, "cedar_brown", sub_col=sc_h)
    for fy, fcol in ((9, "coral"), (11, "butter"), (13, "sky_pastel"), (14, "pink_lotus")):
        bb.place("flower", hx0 - 1, fy, 9, 1, 1, 1, fcol, sub_col=sc_h)

    # Warm Brass/Charcoal Wall Sconces flanking the doorway!
    for sx_sc in (-8, 0):
        bb.place("brick", sx_sc, hy0 - 1, 22, 1, 1, 1, "charcoal", sub_col=sc_h)
        bb.place("round", sx_sc, hy0 - 1, 20, 1, 1, 2, "lantern_glow", sub_col=sc_h)
        bb.place("tile", sx_sc, hy0 - 1, 23, 1, 1, 1, "charcoal", sub_col=sc_h)

    # Symbolic Icon Hanging Signboard (ZERO TEXT — cute brick teacup/leaf emblem hanging on left facade corner!)
    bb.place("brick", -11, hy0 - 3, 25, 1, 3, 1, "charcoal", sub_col=sc_h)   # iron bracket bar
    bb.place("tile",  -11, hy0 - 3, 20, 1, 3, 5, "warm_cream", sub_col=sc_h) # wooden/cream hanging plaque
    bb.place("round_tile", -11.3, hy0 - 2.3, 21.5, 1, 1, 2, "coral", sub_col=sc_h, rot_xyz_deg=(0.0, 90.0, 0.0))
    bb.place("round_tile", -10.7, hy0 - 2.3, 21.5, 1, 1, 2, "teal",  sub_col=sc_h, rot_xyz_deg=(0.0, 90.0, 0.0))

    # 6. SECOND STORY (Upper Floor Cornice + Warm Lit Dormer/Upper Story Windows + Shutters!)
    #    Cornice trim band wrapping full perimeter (gz = 31)
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 - 1, 31, 2, 1, 1, "white_pure", sub_col=sc_h)
        bb.place("brick", gx, hy0, 31, 2, 1, 1, "sand", sub_col=sc_h)
    for gy in range(hy0, hy1, 2):
        bb.place("tile", hx0 - 1, gy, 31, 1, 2, 1, "white_pure", sub_col=sc_h)
        bb.place("tile", hx1,     gy, 31, 1, 2, 1, "white_pure", sub_col=sc_h)

    # Second Story Walls (3 sleek courses: gz = 32..38 -> balanced storybook 2-story height beneath pitched roof!)
    # Two cozy recessed upstairs windows: [-8..-4] and [+3..+7] from gz=32..38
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
    # Upstairs cozy warm walnut interior + focused golden lamp glow behind recessed multi-pane glass!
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

    # Upper cornice trim right beneath roof eaves (gz = 41)
    for gx in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx, hy0 - 1, 41, 2, 1, 1, "white_pure", sub_col=sc_h)

    # 7. GRAND PITCHED 45-DEG INTERLOCKING CORAL & TANGERINE SLOPE-BRICK ROOF (gz = 42..63) + CHIMNEY + TRANSLUCENT SMOKE!
    roof_tiers = 7
    for ti in range(roof_tiers):
        gz = 42 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end in (hx0, hx1 - 1):
            if gy_f + 1 < gy_b:
                bb.place_wall_course_y(gx_end, gy_f + 1, gy_b, gz, 3, "cream", stagger=(ti % 2 == 1), sub_col="BW_Roof")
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
    # Textured Brick Chimney + Translucent Stacked Clear-Brick Smoke Puffs!
    for gz in range(51, 69, 3):
        bb.place("brick", 5, 11, gz, 2, 2, 3, "warm_wood" if (gz // 3) % 2 == 0 else "cedar_brown", sub_col="BW_Roof")
    bb.place("tile", 4, 10, 69, 4, 4, 1, "warm_gray", sub_col="BW_Roof")
    # Rising translucent frosted brick smoke puffs drifting gently upward!
    for (sx_sm, sy_sm, sz_sm, sw_sm, sd_sm, sh_sm) in (
        (5.5, 11.5, 70, 1, 1, 2),
        (6.0, 11.5, 72, 1, 1, 2),
        (5.8, 11.2, 74, 2, 1, 2),
        (6.6, 11.4, 76, 1, 1, 2),
        (7.1, 11.5, 78, 2, 1, 2),
        (7.8, 11.6, 80, 1, 1, 2),
    ):
        bb.place("brick", sx_sm, sy_sm, sz_sm, sw_sm, sd_sm, sh_sm, "smoke_clear", sub_col="BW_Roof")

    # Distant hilltop cottages crowning the rolling meadow ridge!
    build_background_cottage(bb, (-4.45, 2.55,  1 * HP), rot_z_deg= 16.0, scale=0.92, roof_main="terracotta", wall_col="warm_cream",  name="Cottage_MidLeft")
    build_background_cottage(bb, (-3.45, 5.40, 10 * HP), rot_z_deg=  8.0, scale=0.82, roof_main="coral",      wall_col="cream",       name="Cottage_HillLeft")
    build_background_cottage(bb, ( 4.35, 2.75,  1 * HP), rot_z_deg=-22.0, scale=0.92, roof_main="coral",      wall_col="warm_cream",  name="Cottage_MidRight")
    build_background_cottage(bb, ( 2.55, 7.35, 28 * HP), rot_z_deg=-10.0, scale=0.72, roof_main="terracotta", wall_col="butter_soft", name="Cottage_FarHilltop")
    build_background_cottage(bb, ( 5.60, 5.50, 12 * HP), rot_z_deg=-14.0, scale=0.80, roof_main="amber_roof", wall_col="cream",       name="Cottage_HillRight")
    build_background_cottage(bb, (-5.50, 7.60, 28 * HP), rot_z_deg= 12.0, scale=0.72, roof_main="amber_roof", wall_col="cream",       name="Cottage_FarHillLeft")

    # -------------------------------------------------------------------------
    # E. ORGANIC LAYERED BROADLEAF TREES + 38 HILLSIDE BRICK PINE TREES + LUSH HEDGES!
    # -------------------------------------------------------------------------
    # Hero Flanking Layered Broadleaf Trees (matching reference's gorgeous sunlit olive/lime leaf plates!)
    build_organic_broadleaf_tree(bb, -18, 2,  tz_p=1, height_bricks=7, scale_canopy=1.05, seed=101, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb, -23, 6,  tz_p=1, height_bricks=6, scale_canopy=0.95, seed=102, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  15, 6,  tz_p=1, height_bricks=7, scale_canopy=1.00, seed=103, sub_col="BW_Trees")
    # Midground & Hilltop broadleaf trees nestled between houses & crowning the distant sunlit hills!
    build_organic_broadleaf_tree(bb, -17, 17, tz_p=1,  height_bricks=6, scale_canopy=0.88, seed=104, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  22, 18, tz_p=1,  height_bricks=6, scale_canopy=0.90, seed=105, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,   6, 32, tz_p=6,  height_bricks=5, scale_canopy=0.82, seed=106, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb, -22, 36, tz_p=8,  height_bricks=5, scale_canopy=0.80, seed=107, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  28, 36, tz_p=8,  height_bricks=5, scale_canopy=0.82, seed=108, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb, -12, 62, tz_p=28, height_bricks=5, scale_canopy=0.85, seed=109, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  14, 62, tz_p=28, height_bricks=5, scale_canopy=0.85, seed=110, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  38, 60, tz_p=28, height_bricks=5, scale_canopy=0.85, seed=111, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb, -38, 60, tz_p=28, height_bricks=5, scale_canopy=0.85, seed=112, sub_col="BW_Trees")

    # Right Foreground Framing Brick Pine + 38 Hillside Brick Pines crowning the entire upper horizon!
    build_brick_pine_tree(bb, 23, -1, tz_p=1, tiers=5, sub_col="BW_Trees")
    pine_coords = [
        (-46, 30,  6, 4), (-38, 38, 10, 5), (-30, 44, 12, 5), (-22, 42, 12, 4),
        (-14, 46, 14, 5), ( -6, 44, 14, 5), (  2, 48, 14, 5), ( 11, 42, 12, 5),
        ( 19, 48, 16, 5), ( 28, 46, 14, 5), ( 36, 42, 12, 5), ( 44, 38, 10, 5),
        (-48, 22,  4, 4), ( 48, 24,  4, 4), ( 17, 29,  4, 4), (-26, 28,  4, 4), (34, 28, 4, 4),
        # Upper Horizon Pine Silhouette Row across the far ridge (creating lush storybook skyline!)
        (-62, 62, 28, 6), (-54, 66, 32, 6), (-46, 68, 34, 6), (-36, 70, 36, 6),
        (-28, 72, 38, 6), (-20, 72, 38, 6), (-10, 74, 38, 6), (  0, 74, 38, 6),
        (  8, 74, 38, 6), ( 18, 74, 38, 6), ( 26, 72, 38, 6), ( 34, 72, 38, 6),
        ( 44, 70, 36, 6), ( 52, 68, 34, 6), ( 60, 64, 32, 6), ( 68, 60, 28, 6),
        (-32, 58, 26, 5), (-18, 60, 28, 5), ( 12, 60, 28, 5), ( 30, 58, 26, 5), (48, 58, 26, 5),
    ]
    for (px, py, pz, pt) in pine_coords:
        build_brick_pine_tree(bb, px, py, tz_p=pz, tiers=pt, sub_col="BW_FarPines")

    # Lush Brick Hedges lining garden walls, pond & lower-left foreground framing!
    for (bx, by, bw, bd, bh, sd) in (
        (-22, -2, 4, 4, 3, 1), (-16, 8, 4, 3, 3, 2), (17, 1, 5, 4, 3, 3),
        (20, 4, 4, 4, 4, 4), (-16, -15, 5, 4, 3, 5), (-11, -16, 4, 3, 2, 6),
        (23, -8, 4, 4, 3, 7), (-25, 11, 5, 4, 4, 8),
    ):
        build_brick_bush(bb, bx, by, bz_p=1, w=bw, d=bd, h_layers=bh, seed=sd)

    # -------------------------------------------------------------------------
    # F. GARDEN WALL + MULTI-DEPTH GLOSSY POND + EVERYDAY STORYTELLING PROPS!
    # -------------------------------------------------------------------------
    # 1. Cozy Low Interlocking Brick Garden Wall flanking hero house (with deep terracotta smooth cap!)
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

    # 2. Recessed Multi-Depth Glossy Toy-Brick Pond (Right Foreground: gx = 12..24, gy = -14..0)
    #    Visible studded teal/turquoise pond floor UNDERNEATH glossy semi-transparent aqua water tiles!
    for gx in range(14, 22, 2):
        for gy in range(-12, -2, 2):
            mk_bed = "teal_deep" if (gx + gy) % 4 == 0 else "teal"
            bb.place("brick", gx, gy, -1, 2, 2, 1, mk_bed, sub_col="BW_Water")       # Sunken studded pond floor!
            bb.place("tile",  gx, gy, 0.35, 2, 2, 1, "pond_water", sub_col="BW_Water")  # Glossy see-through water surface!
    # Smooth beveled warm-gray stone curb framing the pond!
    for gy in range(-14, 0, 2):
        bb.place("tile", 12, gy, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
        bb.place("tile", 22, gy, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
    for gx in range(14, 22, 2):
        bb.place("tile", gx, -2,  1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
        bb.place("tile", gx, -14, 1, 2, 2, 1, "warm_gray", sub_col="BW_Water")
    # Stepping stone + floating green lily pads + blooming pink/coral lotus brick flower!
    bb.place("round_tile", 16, -7, 1, 2, 2, 1, "sand", sub_col="BW_Water")
    bb.place("round_tile", 18, -5, 1, 2, 2, 1, "lime", sub_col="BW_Water")
    bb.place("flower",     18.5, -4.5, 2, 1, 1, 1, "pink_lotus", sub_col="BW_Water")
    bb.place("round_tile", 19, -10, 1, 2, 2, 1, "meadow", sub_col="BW_Water")
    bb.place("round_tile", 16, -11, 1, 2, 2, 1, "lime", sub_col="BW_Water")

    # 3. Hero Ornate Brick Streetlamp with REAL Glowing 2700K Lantern Core (Right Courtyard, gx = 10, gy = 1)
    lx, ly = 10, 1
    bb.place("brick", lx, ly, 1, 2, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("round", lx + 0.5, ly + 0.5, 3, 1, 1, 2, "charcoal", sub_col="BW_Props")
    for bi in range(6):
        bb.place("round", lx + 0.5, ly + 0.5, 5 + bi * 3, 1, 1, 3, "charcoal", sub_col="BW_Props")
    bb.place("brick", lx, ly, 23, 2, 2, 1, "charcoal", sub_col="BW_Props")
    # Glowing lantern housing: rich golden 2700K glowing brick core (directly triggers soft golden Fog Glow!)
    bb.place("brick", lx, ly, 24, 2, 2, 3, "lantern_glow", sub_col="BW_Props")
    bb.place("brick", lx, ly, 27, 2, 2, 1, "charcoal", sub_col="BW_Props")
    bb.place("round", lx + 0.5, ly + 0.5, 28, 1, 1, 1, "gold", sub_col="BW_Props")

    # 4. Teal Park Bench + Terracotta Flowerpots + Brick Watering Can (Left Courtyard!)
    bx0, by0 = -12, -3
    bb.place("brick", bx0,     by0, 1, 1, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("brick", bx0 + 5, by0, 1, 1, 2, 2, "charcoal", sub_col="BW_Props")
    bb.place("tile",  bx0,     by0, 3, 6, 2, 1, "teal", sub_col="BW_Props")        # smooth seat
    bb.place("brick", bx0,     by0 + 1, 4, 6, 1, 4, "teal", sub_col="BW_Props")    # slatted backrest
    bb.place("tile",  bx0,     by0 + 1, 8, 6, 1, 1, "warm_wood", sub_col="BW_Props")
    # Terracotta Flowerpots brimming with colorful brick flowers flanking the bench!
    for (px, py, f1, f2) in ((-14, -4, "coral", "butter"), (-14, -6, "white_pure", "sky_pastel"), (-6, -3, "pink_lotus", "butter")):
        bb.place("pot",    px, py, 1, 2, 2, 3, "pot_clay", sub_col="BW_Props")
        bb.place("round",  px + 0.3, py + 0.3, 4, 1, 1, 2, "meadow", sub_col="BW_Props")
        bb.place("flower", px + 0.3, py + 0.3, 6, 1, 1, 1, f1, sub_col="BW_Props")
        bb.place("round",  px + 0.9, py + 0.7, 4, 1, 1, 3, "lime", sub_col="BW_Props")
        bb.place("flower", px + 0.9, py + 0.7, 7, 1, 1, 1, f2, sub_col="BW_Props")
    # Cute Brick Watering Can resting beside bench!
    bb.place("round", -13, -7, 1, 2, 2, 3, "sand", sub_col="BW_Props")
    bb.place("brick", -11.3, -6.5, 2.5, 2, 1, 1, "sand", sub_col="BW_Props", rot_xyz_deg=(0.0, -32.0, 0.0), scale_xyz=(0.85, 0.35, 0.45))
    bb.place("brick", -13.6, -6.5, 2.2, 1, 1, 2, "sand", sub_col="BW_Props", scale_xyz=(0.35, 0.35, 1.0))

    # 5. Miniature Brick Bicycle leaning casually against the left garden wall!
    bike_piv = bpy.data.objects.new("Prop_BrickBicycle", None)
    bike_piv.location = Vector((-13.2 * P, 3.6 * P, 1 * HP))
    bike_piv.rotation_euler = Euler((math.radians(-10.0), 0.0, math.radians(14.0)), "XYZ")
    get_col("BW_Props", bb.col).objects.link(bike_piv)
    bb.place("wheel", -2.2, 0, 2.6, 2, 1, 1, "charcoal", sub_col="BW_Props", parent=bike_piv)
    bb.place("wheel",  1.6, 0, 2.6, 2, 1, 1, "charcoal", sub_col="BW_Props", parent=bike_piv)
    bb.place("round_tile", -1.7, 0.0, 2.3, 1, 1, 1, "warm_gray", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(90, 0, 0), scale_xyz=(0.45, 0.45, 0.45))
    bb.place("round_tile",  2.1, 0.0, 2.3, 1, 1, 1, "warm_gray", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(90, 0, 0), scale_xyz=(0.45, 0.45, 0.45))
    # Frame tubes, seat & handlebars
    bb.place("brick", -1.5, 0, 4.2, 3, 1, 1, "sand", sub_col="BW_Props", parent=bike_piv, scale_xyz=(1.05, 0.25, 0.35))
    bb.place("brick", -1.4, 0, 2.6, 3, 1, 1, "sand", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(0, -34, 0), scale_xyz=(0.95, 0.25, 0.35))
    bb.place("brick",  1.2, 0, 2.8, 1, 1, 4, "sand", sub_col="BW_Props", parent=bike_piv, rot_xyz_deg=(0, -14, 0), scale_xyz=(0.28, 0.28, 1.0))
    bb.place("tile",  -1.4, 0, 5.2, 1, 1, 1, "bark_brown", sub_col="BW_Props", parent=bike_piv, scale_xyz=(1.1, 0.6, 0.6))  # saddle
    bb.place("tile",   1.1, -0.5, 6.2, 1, 2, 1, "charcoal", sub_col="BW_Props", parent=bike_piv, scale_xyz=(0.3, 0.85, 0.4)) # handlebar

    # 6. Cozy Bistro Table + 2 Brick Chairs + Colorful Brick Mugs (Right Side near Courtyard Garden Wall!)
    tx_c, ty_c = 13, 1
    bb.place("round", tx_c + 0.5, ty_c + 0.5, 1, 1, 1, 4, "charcoal", sub_col="BW_Props")
    bb.place("round_tile", tx_c, ty_c, 5, 2, 2, 1, "warm_wood", sub_col="BW_Props")
    # Two cute colorful brick coffee mugs + tabletop mini flower!
    bb.place("round", tx_c + 0.2, ty_c + 0.4, 6, 1, 1, 1, "coral", sub_col="BW_Props", scale_xyz=(0.65, 0.65, 1.0))
    bb.place("round", tx_c + 1.0, ty_c + 0.9, 6, 1, 1, 1, "azure", sub_col="BW_Props", scale_xyz=(0.65, 0.65, 1.0))
    # Two wooden brick chairs flanking table
    for cx_ch in (tx_c - 2, tx_c + 2):
        bb.place("brick", cx_ch, ty_c, 1, 2, 2, 2, "cedar_brown", sub_col="BW_Props")
        bb.place("tile",  cx_ch, ty_c, 3, 2, 2, 1, "warm_wood", sub_col="BW_Props")
        bb.place("brick", cx_ch + (0 if cx_ch < tx_c else 1), ty_c, 4, 1, 2, 3, "cedar_brown", sub_col="BW_Props")

    # 7. Lower-Left Foreground Wooden Garden Crate holding Garden Tools & Apples!
    crx, cry = -11, -11
    bb.place("brick", crx, cry, 1, 3, 2, 3, "warm_wood", sub_col="BW_Props")
    bb.place("brick", crx + 0.4, cry + 0.3, 4, 1, 1, 2, "warm_gray", sub_col="BW_Props", rot_xyz_deg=(12, -16, 0), scale_xyz=(0.4, 0.3, 1.3))
    bb.place("brick", crx + 1.6, cry + 0.5, 4, 1, 1, 2, "warm_gray", sub_col="BW_Props", rot_xyz_deg=(-8, 18, 0), scale_xyz=(0.4, 0.3, 1.3))
    bb.place("round", crx + 1.0, cry + 0.3, 4, 1, 1, 1, "coral", sub_col="BW_Props")

    # 8. Macro Hero Toy-Brick Stack (Placed cleanly on dedicated smooth tiles at gx=6..10, gy=-18 -> zero overlap!)
    for mx in (4, 6, 8, 10):
        bb.place("tile", mx, -18, 0, 2, 2, 1, "cream" if mx % 4 == 0 else "sand", sub_col="BW_Plaza")
    bb.place("brick", 6, -18, 1, 2, 2, 3, "coral", sub_col="BW_Props")
    bb.place("brick", 6, -18, 4, 2, 2, 3, "butter", sub_col="BW_Props")
    bb.place("brick", 8, -18, 1, 2, 2, 3, "teal", sub_col="BW_Props")

    # 9. Micro Grounding Details: Tile-Crack Green Sprouts, Tiny Brick Flowers & Smooth Round Pebbles!
    for (fx, fy, fcol) in (
        (10, -2, "coral"), (10, -4, "butter"), (11, -10, "butter"), (-9, -11, "coral"),
        (-15, -1, "coral"), (-16, -3, "butter"), (12, 4, "sky_pastel"), (-8, 3, "coral"),
        (7, -12, "butter"), (10, -8, "sky_pastel"),
    ):
        bb.place("round",  fx, fy, 1, 1, 1, 1, "meadow", sub_col="BW_Micro")
        bb.place("flower", fx, fy, 2, 1, 1, 1, fcol, sub_col="BW_Micro")
    # Tiny green sprouts peeking right between outer plaza tiles + smooth gray pebbles!
    for (px, py, mk) in (
        (-8, -8, "warm_gray"), (6, -9, "warm_gray"), (8, -6, "pale_stone"),
        (-10, -7, "lime"), (9, -1, "lime"), (-6, 3, "lime"), (5, 4, "pale_stone"),
        (-12, -8, "pale_stone"), (4, -12, "warm_gray"), (-3, -12, "lime"),
    ):
        bb.place("round_tile" if mk != "lime" else "round", px, py, 1, 1, 1, 1, mk, sub_col="BW_Micro")

    return bb


# =============================================================================
# 5. Cinematic Golden Hour Diorama Lighting + Practical 2700K Lights + Blender 5.3 Fog Glow!
# =============================================================================

def setup_golden_hour_diorama_lighting(sc, width=1920, height=1080, samples=32):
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

    # Vibrant Cinema Grade: AgX - Punchy with luminous airy Golden Hour exposure (-0.04)!
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Punchy")
    _try(sc.view_settings, "exposure", -0.04)

    # 1. Luminous Sunlit Golden-Hour Sky Dome (Dual-Path: bright warm apricot sunlit mist + soft pastel sky ambient!)
    w = bpy.data.worlds.new("BrickWorld_GoldenHourSky")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange")
    mr.clamp = True
    mr.inputs["From Min"].default_value = -0.02
    mr.inputs["From Max"].default_value = 0.40
    L.new(sep.outputs["Z"], mr.inputs["Value"])

    # Camera Ray: Luminous warm sunlit cream-gold horizon fading into crisp pastel morning sky
    ramp_cam = N.new("ShaderNodeValToRGB")
    ramp_cam.color_ramp.elements[0].position = 0.0
    ramp_cam.color_ramp.elements[0].color = (*hex_lin("#FFF5D6"), 1.0)
    em_c = ramp_cam.color_ramp.elements.new(0.28)
    em_c.color = (*hex_lin("#FFF0C8"), 1.0)
    ramp_cam.color_ramp.elements[-1].position = 0.80
    ramp_cam.color_ramp.elements[-1].color = (*hex_lin("#A6D8F4"), 1.0)
    L.new(mr.outputs["Result"], ramp_cam.inputs["Fac"])
    bg_cam = N.new("ShaderNodeBackground")
    bg_cam.inputs["Strength"].default_value = 1.78
    L.new(ramp_cam.outputs["Color"], bg_cam.inputs["Color"])

    # Scene Diffuse/Glossy Rays: Open airy warm-blue sky ambient so shadows stay luminous & colorful (NEVER muddy dark!)
    ramp_lit = N.new("ShaderNodeValToRGB")
    ramp_lit.color_ramp.elements[0].position = 0.0
    ramp_lit.color_ramp.elements[0].color = (*hex_lin("#F6DFB8"), 1.0)
    ramp_lit.color_ramp.elements[-1].position = 0.72
    ramp_lit.color_ramp.elements[-1].color = (*hex_lin("#7AB0E0"), 1.0)
    L.new(mr.outputs["Result"], ramp_lit.inputs["Fac"])
    bg_lit = N.new("ShaderNodeBackground")
    bg_lit.inputs["Strength"].default_value = 0.36
    L.new(ramp_lit.outputs["Color"], bg_lit.inputs["Color"])

    lp = N.new("ShaderNodeLightPath")
    mix_sh = N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mix_sh.inputs["Fac"])
    L.new(bg_lit.outputs["Background"], mix_sh.inputs[1])
    L.new(bg_cam.outputs["Background"], mix_sh.inputs[2])
    out = N.new("ShaderNodeOutputWorld")
    L.new(mix_sh.outputs["Shader"], out.inputs["Surface"])

    # 2. PRIMARY GOLDEN HOUR SUN (Wide 136-deg 30-deg side-raking golden key bathing ENTIRE village valley evenly!)
    kd = bpy.data.lights.new("Key_GoldenHourSun", "SPOT")
    kd.energy = 21500.0
    kd.color = (1.0, 0.85, 0.58)        # Crisp, bright, warm Golden Hour sunlight (not heavy sunset orange!)
    kd.spot_size = math.radians(136.0)
    kd.spot_blend = 0.40
    kd.shadow_soft_size = 0.34          # Soft miniature sunlit shadows + velvety bevel highlights!
    _try(kd, "use_shadow", True)
    _try(kd, "shadow_maximum_resolution", 0.015)
    ko = bpy.data.objects.new("Key_GoldenHourSun", kd)
    ko.location = Vector((10.5, -5.2, 6.8))
    ko.rotation_euler = (Vector((-0.5, 2.2, 0.85)) - ko.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ko, "Lights_GoldenHour")

    # 3. SOFT SKY-BLUE SHADOW FILL (Lifts left village, trees & puppet shadows into bright airy diorama color!)
    fd = bpy.data.lights.new("Fill_SoftBlueSky", "AREA")
    fd.shape = "RECTANGLE"
    fd.size, fd.size_y = 12.0, 6.5
    fd.energy = 175.0
    fd.color = (0.68, 0.86, 1.0)
    _try(fd, "use_shadow", False)
    fo = bpy.data.objects.new("Fill_SoftBlueSky", fd)
    fo.location = Vector((-8.2, -5.0, 5.0))
    fo.rotation_euler = (Vector((-0.5, 1.8, 0.9)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    link_to(fo, "Lights_GoldenHour")

    # 4. GOLDEN HILLTOP RIM & BACKLIGHT (Ignites SSS translucency on green leaves, smoke & sunlit hillside crests!)
    rd = bpy.data.lights.new("Rim_GoldenSunlightBack", "AREA")
    rd.shape = "RECTANGLE"
    rd.size, rd.size_y = 14.0, 6.0
    rd.energy = 620.0
    rd.color = (1.0, 0.84, 0.56)
    _try(rd, "use_shadow", False)
    ro = bpy.data.objects.new("Rim_GoldenSunlightBack", rd)
    ro.location = Vector((7.5, 10.5, 5.8))
    ro.rotation_euler = (Vector((-0.8, 2.5, 1.4)) - ro.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ro, "Lights_GoldenHour")

    # 5. REAL PRACTICAL 2700K LIGHTS (Rich warm golden streetlamp pool + cozy amber interiors spilling onto plaza!)
    practical_specs = [
        # (name, loc_xyz, energy, color_rgb, radius, use_shadow)
        ("Practical_Streetlamp_2700K", (11.0 * P, 2.0 * P, 25.5 * HP), 145.0, (1.0, 0.72, 0.28), 0.14, True),
        ("Practical_DoorRoom_2700K",   (-3.0 * P, 8.8 * P, 14.0 * HP),  78.0, (1.0, 0.62, 0.20), 0.22, False),
        ("Practical_DoorSpill_2700K",  (-3.0 * P, 5.2 * P,  9.5 * HP),  28.0, (1.0, 0.68, 0.26), 0.26, False),
        ("Practical_WinRoom_2700K",    ( 5.5 * P, 8.8 * P, 17.0 * HP),  72.0, (1.0, 0.62, 0.20), 0.22, False),
        ("Practical_Upstairs_2700K",   (-0.5 * P, 9.0 * P, 34.5 * HP),  56.0, (1.0, 0.64, 0.22), 0.22, False),
        ("Practical_SconceL_2700K",    (-7.5 * P, 4.8 * P, 21.0 * HP),  12.0, (1.0, 0.70, 0.28), 0.10, False),
        ("Practical_SconceR_2700K",    ( 0.5 * P, 4.8 * P, 21.0 * HP),  12.0, (1.0, 0.70, 0.28), 0.10, False),
    ]
    for pname, ploc, pen, pcol, prad, psh in practical_specs:
        ld = bpy.data.lights.new(pname, "POINT")
        ld.energy = pen
        ld.color = pcol
        ld.shadow_soft_size = prad
        _try(ld, "use_shadow", psh)
        lo = bpy.data.objects.new(pname, ld)
        lo.location = Vector(ploc)
        link_to(lo, "Lights_GoldenHour")

    # 6. Blender 5.3 Compositor — Gentle Warm Fog Glow (gives golden life to streetlamp, windows & sunlit highlights!)
    ng = bpy.data.node_groups.new("Comp_GoldenDiorama", "CompositorNodeTree")
    sc.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = ng.nodes.new("CompositorNodeRLayers")
    gl = ng.nodes.new("CompositorNodeGlare")
    go = ng.nodes.new("NodeGroupOutput")
    _set_input(gl, "Type", "Fog Glow")
    _set_input(gl, "Quality", "High")
    _set_input(gl, "Threshold", 1.35)
    _set_input(gl, "Smoothness", 0.35)
    _set_input(gl, "Strength", 0.24)
    _set_input(gl, "Size", 0.70)
    _set_input(gl, "Tint", (1.0, 0.90, 0.68, 1.0))
    ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
    ng.links.new(gl.outputs["Image"], go.inputs["Image"])


# =============================================================================
# 6. CLI Entrypoint: Save brick_world_v2.blend + Render Wide, Closeup & Cast-in-World!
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
    out_blend = ws / "assets" / "environment" / "brick_world_v2.blend"
    rdir = ws / "renders" / "brick_world_v2"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    rdir.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    print("[brick_world_v2] Building upgraded ABS plastic (SSS + micro-scratches) + optical glass/water shaders...", flush=True)
    mats = build_brick_palette()

    print("[brick_world_v2] Constructing full living Golden-Hour toy-brick village world...", flush=True)
    bb = build_toy_brick_world_v2(mats)
    print(f"[brick_world_v2] Assembled {bb.count} interlocking toy bricks using {len(_BRICK_MESH_CACHE)} shared prototypes!", flush=True)

    setup_golden_hour_diorama_lighting(sc, width=1920, height=1080, samples=opts["samples"])

    # Camera matching reference diorama perspective: elevated 3/4 view showing FULL roof + chimney + smoke + flanking cottages + pine-crowned rolling hills + creamy miniature bokeh (f/1.7)!
    cd = bpy.data.cameras.new("Cam_BrickWorld_v2")
    cd.lens = 48.0
    cd.sensor_width = 36.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 1.7
    co = bpy.data.objects.new("Cam_BrickWorld_v2", cd)
    co.location = Vector((-1.05, -9.25, 4.15))
    tgt_wide = Vector((0.20, 1.05, 1.48))
    co.rotation_euler = (tgt_wide - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.dof.focus_distance = (Vector((0.0, 0.25, 1.05)) - co.location).length
    link_to(co, "Lights_GoldenHour")
    sc.camera = co

    # Save clean standalone brick_world_v2.blend BEFORE temporary cast preview!
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[brick_world_v2] Saved standalone brick world v2: {out_blend}", flush=True)

    # Render 1: Clean Wide Golden-Hour Diorama (`brick_world_v2_wide.png`, f/1.7 dreamy miniature bokeh!)
    wide_png = rdir / "brick_world_v2_wide.png"
    sc.render.filepath = str(wide_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v2] Rendered {wide_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 2: Macro Close-Up (`brick_world_v2_closeup.png`, f/3.0 DoF — blank studs, bevels, SSS & micro-scratches!)
    co.location = Vector((1.52, -2.84, 0.64))
    tgt_cu = Vector((0.86, -2.04, 0.24))
    co.rotation_euler = (tgt_cu - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 72.0
    cd.dof.aperture_fstop = 3.0
    cd.dof.focus_distance = (tgt_cu - co.location).length
    cu_png = rdir / "brick_world_v2_closeup.png"
    sc.render.filepath = str(cu_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v2] Rendered {cu_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 3: Hybrid Hero Cast-in-World Proof matching Reference Composition (`brick_world_v2_with_cast.png`, f/1.7 miniature DoF!)
    try:
        from felt_chibi_factory import REACTION_PRESETS, apply_reaction_pose, build_chibi_from_recipe, load_archetypes

        archs = load_archetypes()
        placements = [
            ("explorer",    (-0.78, -0.62, HP),  12.0, REACTION_PRESETS["Happy"]),
            ("storyteller", ( 0.00, -0.56, HP),   0.0, archs["storyteller"]["lineup_pose"]),
            ("inventor",    ( 0.78, -0.50, HP), -12.0, REACTION_PRESETS["Thinking"]),
        ]
        for akey, loc, yaw_deg, pose_spec in placements:
            piv, arm, parts = build_chibi_from_recipe(archs[akey], prefix=f"Cast_{akey}_")
            piv.location = Vector(loc)
            piv.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)), "XYZ")
            apply_reaction_pose(arm, parts, pose_spec)

        co.location = Vector((-0.90, -8.75, 3.85))
        tgt_cast = Vector((0.15, 0.95, 1.35))
        co.rotation_euler = (tgt_cast - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 48.0
        cd.dof.aperture_fstop = 1.7
        cd.dof.focus_distance = (Vector((0.0, -0.56, 0.65)) - co.location).length
        cast_png = rdir / "brick_world_v2_with_cast.png"
        sc.render.filepath = str(cast_png)
        ts = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[brick_world_v2] Rendered {cast_png.name} in {time.time() - ts:.1f}s", flush=True)
    except Exception:
        traceback.print_exc()

    print(f"[brick_world_v2] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
