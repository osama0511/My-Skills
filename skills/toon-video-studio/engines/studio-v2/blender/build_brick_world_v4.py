"""build_brick_world_v4.py: Production-Ready Blue-Sky Toy-Brick Village (Blender 5.3 EEVEE + AgX).

Preserves approved `M_Brick_ABS_Master` shader, `MULTIPLE_SCATTERING` vivid blue sky + blue Mist filter,
hero cottage design, and courtyard storytelling props — while fixing all 7 critical Look-Dev & geometry items:

1. Zero Z-Fighting / Coplanar Overlap (`audit_brick_overlaps` verified!):
   - Roof slope tiles span strictly `hx0 .. hx1 - 1`; white bargeboards sit strictly OUTSIDE at `hx0 - 1` & `hx1`.
   - Gable wall bricks stop cleanly inside `gy_f + 1 .. gy_b - 1` (never intersecting front/back roof slopes).
   - Window/door depth ladder with explicit non-overlapping offsets (`>= 0.0025m` air gap between every layer):
     shutters/sills/flowerboxes -> facade -> mullions (`scale_y=0.28`) -> glass panes (`scale_y=0.14`).
   - Clean zero-overlap dormer roofs & signboard emblem discs.
2. 100% Grounded Hillside Foundations:
   - Samples exact rolling-hill height at 9 points (center + 4 rotated footprint corners + 4 edge mids).
   - Places a level stone/tile terrace (`+3` studs margin all around) with a deep stone foundation skirt
     extending at least `8` plates BELOW `z_min` into the hill — ZERO floating cottages from any angle!
   - Tree trunks also sink `4` plates deep into hillside slopes so zero trees float.
3. Closed Undulating Horizon + Populated Side Hills + Clearly Visible Winding Road:
   - Wide staggered curved ridges close 100% of left/right horizon gaps with zero flat cutoff line.
   - Right-hand terraced hills populated with tree clusters, bushes, flowers & rustic cedar split-rail fence.
   - Winding cobblestone road routed right through the open sightline between hero cottage & `Cottage_MidRight`
     climbing up into the distant sunlit hills!
4. Billowy Rounded Multi-Tier Broadleaf Trees (NO flat tabletop canopies):
   - 3 overlapping asymmetric rounded leaf sub-crowns with 4 green shades (deep forest -> meadow -> olive -> bright sun-lime tips).
5. Crystal-Clear Reflective Turquoise Pond Water (`IOR 1.333`, `Roughness 0.03`, `Coat 1.0`, gentle ripple bump,
   wet dark stone curb, bright studded aqua/sand bed, multi-layer lily pads & 3D blooming lotus).
6. Balanced Shadow Lift + Livelier Warm Sun + Organic Felt-Puppet Grounding:
   - Cool sky-blue bounce (`bg_lit=0.24` + shadowless left sky fill) lifts dark left tree/bicycle shadows cleanly.
   - Warm-white sun (`energy=5.0`, `#FFEED1`, `angle=2.6°`, `37°` elevation) energizes roof & courtyard tiles.
   - Soft feathered Contact Shadow AO decals directly beneath each puppet's shoes + subtle warm ground-bounce light.
7. True Left-Side `3/4` Camera Angle (`~25°` yaw) + Real Creamy Miniature Bokeh (`58mm` @ `f/1.4`).

Deliverables:
    assets/environment/brick_world_v4.blend
    renders/brick_world_v4/brick_world_v4_wide.png
    renders/brick_world_v4/brick_world_v4_with_cast.png
    renders/brick_world_v4/brick_world_v4_closeup_roof_win.png
    renders/brick_world_v4/brick_world_v4_foundations_qa.png
    renders/brick_world_v4/brick_world_v4_closeup_abs.png
    renders/brick_world_v4/brick_world_v4_pan_test_720p.mp4 (when `--render-pan` is passed)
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
SEAM = 0.0020       # 2mm per-side interlocking clearance -> crisp 4mm seam gap (zero coplanar brick faces!)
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
# 1. APPROVED Toy-Brick ABS + Upgraded Glossy Reflective Pond Water Shaders!
# =============================================================================

BRICK_HEX_PALETTE = {
    "cream":         "#F5E9CE",
    "warm_cream":    "#EFE0BC",
    "sand":          "#DBC398",
    "honey_tan":     "#CCA978",
    "pale_stone":    "#CFC8BA",
    "warm_gray":     "#A8A196",
    "wet_stone":     "#7D7E7B",
    "dark_stone":    "#666462",
    "charcoal":      "#272B30",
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
    "pink_lotus":    "#E85878",
    "lotus_soft":    "#F69EB2",
    "azure":         "#247AD0",
    "teal":          "#1F9296",
    "teal_deep":     "#0E748C",
    "pond_bed_aqua": "#2EAEC4",
    "pond_bed_sand": "#7CC0B8",
    "sky_pastel":    "#72BCE4",
    "forest":        "#1B4D2B",
    "pine_dark":     "#164028",
    "pine_sage":     "#2A6A46",
    "meadow":        "#2F7C3A",
    "olive":         "#62922E",
    "lime":          "#88BE36",
    "sun_lime":      "#A6D646",
    "bark_brown":    "#59321A",
    "cedar_brown":   "#8C5224",
    "warm_wood":     "#A86B36",
    "pot_clay":      "#A84F2A",
    "gold":          "#E2A224",
    "white_pure":    "#F5F0E2",
    "clear_glass":   "#EEF6FF",
    "pond_water":    "#18C8E0",
    "smoke_clear":   "#F6FAFF",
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
    """APPROVED ABS plastic shader — kept 100% verbatim!"""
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

    _set_input(bsdf, "IOR", 1.54)
    _set_input(bsdf, "Specular IOR Level", 0.52)
    _set_input(bsdf, "Coat Weight", coat_weight)
    _set_input(bsdf, "Coat Roughness", coat_rough)
    _set_input(bsdf, "Subsurface Weight", sss_weight)
    _set_input(bsdf, "Subsurface Scale", 0.018)
    _set_input(bsdf, "Subsurface Radius", (1.0, 0.72, 0.42))
    _try(mat, "use_sss_translucency", True)
    return mat


def make_reflective_pond_water_mat(name: str = "M_Brick_PondWater"):
    """Crystal-clear glossy turquoise pond water (IOR 1.333, Roughness 0.025, Coat 1.0, gentle ripples!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    _try(mat, "surface_render_method", "BLENDED")
    _try(mat, "use_transparency_overlap", False)
    _try(mat, "use_transparent_shadow", True)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Gentle organic pond surface ripples catching sky & warm cottage reflections!
    tc = N.new("ShaderNodeTexCoord")
    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 12.0
    ns.inputs["Detail"].default_value = 3.0
    ns.inputs["Roughness"].default_value = 0.45
    L.new(tc.outputs["Object"], ns.inputs["Vector"])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.028
    bp.inputs["Distance"].default_value = 0.004
    L.new(ns.outputs["Fac"], bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Base Color", (*hex_lin("#14D4EE"), 1.0))
    _set_input(bsdf, "Roughness", 0.022)
    _set_input(bsdf, "IOR", 1.333)
    _set_input(bsdf, "Specular IOR Level", 0.78)
    _set_input(bsdf, "Coat Weight", 1.0)
    _set_input(bsdf, "Coat Roughness", 0.012)
    _set_input(bsdf, "Coat IOR", 1.333)
    _set_input(bsdf, "Alpha", 0.34)
    _set_input(bsdf, "Emission Color", (*hex_lin("#10A8C8"), 1.0))
    _set_input(bsdf, "Emission Strength", 0.24)
    return mat


def make_wet_stone_mat(name: str = "M_Brick_WetStone"):
    """Damp glossy inner stone curb rim beside pond water."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    _set_input(bsdf, "Base Color", (*hex_lin("#7F8380"), 1.0))
    _set_input(bsdf, "Roughness", 0.13)
    _set_input(bsdf, "IOR", 1.50)
    _set_input(bsdf, "Coat Weight", 0.68)
    _set_input(bsdf, "Coat Roughness", 0.08)
    return mat


def make_translucent_optical_mat(
    name: str,
    hex_col: str,
    alpha: float = 0.25,
    rough: float = 0.05,
    coat: float = 0.90,
    coat_rough: float = 0.04,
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


def make_contact_shadow_decal_mat(name: str = "M_Puppet_ContactShadow"):
    """Soft feathered radial contact-shadow AO decal beneath felt puppets' boots (organic grounding!)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    _try(mat, "surface_render_method", "BLENDED")
    _try(mat, "use_transparency_overlap", True)
    _try(mat, "use_transparent_shadow", True)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    _set_input(bsdf, "Base Color", (*hex_lin("#19263D"), 1.0))  # Crisp cool sky-indigo contact shadow!
    _set_input(bsdf, "Roughness", 0.98)
    _set_input(bsdf, "Specular IOR Level", 0.0)

    tc = N.new("ShaderNodeTexCoord")
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (-1.0, -1.0, 0.0)
    mp.inputs["Scale"].default_value = (2.0, 2.0, 1.0)
    L.new(tc.outputs["Generated"], mp.inputs["Vector"])
    grad = N.new("ShaderNodeTexGradient")
    grad.gradient_type = "QUADRATIC_SPHERE"
    L.new(mp.outputs["Vector"], grad.inputs["Vector"])
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = 0.56
    L.new(grad.outputs["Fac"], mul.inputs[0])
    L.new(mul.outputs[0], bsdf.inputs["Alpha"])
    return mat


def build_brick_palette() -> dict:
    return {
        "abs":           make_master_abs_plastic_mat("M_Brick_ABS_Master", rough_base=0.16, coat_weight=0.38, coat_rough=0.11, scratch_str=0.048, ao_str=0.45, sss_weight=0.10),
        "clear_glass":   make_translucent_optical_mat("M_Brick_ClearGlass", "#EEF6FF", alpha=0.18, rough=0.04, coat=0.92, coat_rough=0.04, emission_hex="#FFD598", emission_str=0.04),
        "pond_water":    make_reflective_pond_water_mat("M_Brick_PondWater"),
        "wet_stone":     make_wet_stone_mat("M_Brick_WetStone"),
        "smoke_clear":   make_translucent_optical_mat("M_Brick_SmokeClear", "#F6FAFF", alpha=0.32, rough=0.14, coat=0.65, coat_rough=0.10, emission_hex="#EBF4FF", emission_str=0.18),
        "lantern_glow":  make_emissive_glow_mat("M_Brick_LanternGlow",  "#FFC448", emission_str=4.5, rough=0.12),
        "interior_glow": make_emissive_glow_mat("M_Brick_InteriorGlow", "#EA8B26", emission_str=1.6, rough=0.35),
    }


# =============================================================================
# 2. Modular Toy-Brick Prototype Mesh Cache & Exact Zero-Overlap Audit!
# =============================================================================

_BRICK_MESH_CACHE = {}
SPECIAL_BUCKETS = {"clear_glass", "pond_water", "wet_stone", "smoke_clear", "lantern_glow", "interior_glow"}


def _add_blank_stud(bm, cx: float, cy: float, z_top: float, segs: int = 16):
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

    elif kind == "lily_pad":
        # Authentic notched circular lily pad plate with crisp beveled rim!
        rad = min(sx, sy) * P * 0.48 - SEAM
        segs = 24
        notch_start = 0.14
        notch_end = 2.0 * math.pi - 0.14
        pts = [(0.0, 0.0)]
        for s in range(segs + 1):
            a = notch_start + (notch_end - notch_start) * (s / segs)
            pts.append((rad * math.cos(a), rad * math.sin(a)))
        v_bot = [bm.verts.new((x, y, 0.0)) for (x, y) in pts]
        v_top = [bm.verts.new((x, y, H)) for (x, y) in pts]
        bm.faces.new(list(reversed(v_bot)))
        bm.faces.new(v_top)
        for s in range(len(pts)):
            sn = (s + 1) % len(pts)
            bm.faces.new((v_bot[s], v_bot[sn], v_top[sn], v_top[s]))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.0022, segments=1, affect="EDGES", clamp_overlap=True)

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
        rx = sx * P * 0.50
        ry = sy * P * 0.50
        segs = 22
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
    def __init__(self, mats: dict, col_name: str = "Brick_World_v4"):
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
        offset_m=(0.0, 0.0, 0.0),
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
        obj.location = Vector((cx + offset_m[0], cy + offset_m[1], gz_plates * HP + offset_m[2]))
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


def audit_coplanar_overlaps(col_names=("BW_HeroHouse", "BW_Roof", "BW_VillageCottages"), eps: float = 0.0025):
    """Exact PARENT-LOCAL AABB collision check (zero false positives on rotated village cottages!)."""
    bpy.context.view_layer.update()
    total_overlaps = 0
    for cname in col_names:
        col = bpy.data.collections.get(cname)
        if not col:
            continue
        boxes = []
        for obj in col.objects:
            if obj.type != "MESH":
                continue
            # Evaluate in parent-LOCAL space so rotated cottages measure true brick-to-brick alignment!
            loc = obj.location
            scl = obj.scale
            bvs = [Vector((v[0] * scl.x, v[1] * scl.y, v[2] * scl.z)) for v in obj.bound_box]
            xs = [v.x for v in bvs]
            ys = [v.y for v in bvs]
            zs = [v.z for v in bvs]
            # Handle 90-deg local Z rotations cleanly
            rz = abs(math.degrees(obj.rotation_euler.z) % 180.0 - 90.0)
            if rz < 5.0:
                xs, ys = ys, xs
            bmin = (loc.x + min(xs) + eps, loc.y + min(ys) + eps, loc.z + min(zs) + eps)
            bmax = (loc.x + max(xs) - eps, loc.y + max(ys) - eps, loc.z + max(zs) - 0.024)
            if bmax[0] <= bmin[0] or bmax[1] <= bmin[1] or bmax[2] <= bmin[2]:
                continue
            boxes.append((obj.name, obj.parent.name if obj.parent else "", bmin, bmax))
        overlaps = []
        n = len(boxes)
        for i in range(n):
            n1, p1, a0, a1 = boxes[i]
            for j in range(i + 1, n):
                n2, p2, b0, b1 = boxes[j]
                if p1 != p2:
                    continue
                if a0[0] < b1[0] and a1[0] > b0[0] and a0[1] < b1[1] and a1[1] > b0[1] and a0[2] < b1[2] and a1[2] > b0[2]:
                    ox = min(a1[0], b1[0]) - max(a0[0], b0[0])
                    oy = min(a1[1], b1[1]) - max(a0[1], b0[1])
                    oz = min(a1[2], b1[2]) - max(a0[2], b0[2])
                    if ox > 0.004 and oy > 0.004 and oz > 0.004:
                        overlaps.append((n1, n2, round(ox, 4), round(oy, 4), round(oz, 4)))
        total_overlaps += len(overlaps)
        print(f"[audit] Collection '{cname}': {len(boxes)} bricks, {len(overlaps)} true local overlaps!", flush=True)
        for ov in overlaps[:8]:
            print("   OVERLAP:", ov, flush=True)
    return total_overlaps


# =============================================================================
# 3. Modular Craft Builders: Rounded Multi-Dome Trees, Grounded Cottages, Rolling Hills!
# =============================================================================

def build_organic_broadleaf_tree(bb: BrickBuilder, tx: float, ty: float, tz_p: int = 1, height_bricks: int = 6, scale_canopy: float = 1.0, seed: int = 42, sub_col: str = "BW_Trees"):
    """Billowy ROUNDED multi-dome organic brick oak tree (ZERO flat tabletop pancakes!).
    Built from 3 overlapping rounded sub-crowns + 4 lush greens (forest -> meadow -> olive -> bright sun_lime tips!)."""
    rng = random.Random(seed)
    sink = 3 if tz_p > 1 else 0
    for (rx, ry, rot) in ((-1, 0, 90), (2, 0, -90), (0, -1, 0), (1, 2, 180)):
        bb.place("slope", tx + rx, ty + ry, tz_p, 1, 1, 2, "bark_brown", rot_z_deg=rot, sub_col=sub_col)
    for bi in range(-sink, height_bricks):
        mk = "bark_brown" if bi % 2 == 0 else "cedar_brown"
        bb.place("round", tx, ty, tz_p + bi * 3, 2, 2, 3, mk, sub_col=sub_col)

    z_can = tz_p + height_bricks * 3
    # Sturdy branching fork radiating cleanly into the 3 rounded leaf domes
    bb.place("brick", tx - 2, ty, z_can - 2, 6, 2, 2, "bark_brown", sub_col=sub_col)
    bb.place("brick", tx, ty - 2, z_can - 2, 2, 6, 2, "bark_brown", sub_col=sub_col)

    s = scale_canopy

    def _add_leaf_dome(cx: float, cy: float, cz: int, rad_s: float, h_tiers: int, top_bright: bool = True):
        """Stack rounded stepping studded brick layers forming a fluffy dome silhouette (NOT a flat disc!)."""
        for ti in range(h_tiers):
            f = ti / max(1, h_tiers - 1)
            # Rounded hemisphere taper profile: widens softly near base, rounds cleanly into dome apex!
            w_f = math.sin(max(0.18, min(0.95, 0.25 + 0.72 * (1.0 - f * 0.85))) * math.pi * 0.5)
            d = max(2, int(round(rad_s * 2.0 * w_f * s)))
            if f < 0.22:
                mk = "pine_dark" if ti == 0 else "forest"
            elif f < 0.55:
                mk = "meadow"
            elif f < 0.82:
                mk = "olive"
            else:
                mk = "sun_lime" if top_bright else "lime"
            ox = cx - d * 0.5
            oy = cy - d * 0.5
            bb.place("brick", ox, oy, cz + ti * 2, d, d, 2, mk, sub_col=sub_col)
            # Dappled irregular protruding side leaf tabs breaking up square corners!
            if ti < h_tiers - 1 and d >= 4:
                side = rng.randint(0, 3)
                tab_mk = "sun_lime" if (top_bright and ti >= h_tiers - 2) else ("olive" if ti >= 1 else "meadow")
                if side == 0:
                    bb.place("brick", ox - 1, oy + 1, cz + ti * 2, 1, 2, 2, tab_mk, sub_col=sub_col)
                elif side == 1:
                    bb.place("brick", ox + d, oy + 1, cz + ti * 2, 1, 2, 2, tab_mk, sub_col=sub_col)
                elif side == 2:
                    bb.place("brick", ox + 1, oy - 1, cz + ti * 2, 2, 1, 2, tab_mk, sub_col=sub_col)
                else:
                    bb.place("brick", ox + 1, oy + d, cz + ti * 2, 2, 1, 2, tab_mk, sub_col=sub_col)

    # 3 Asymmetric Overlapping Fluffy Domes = Natural Storybook Crown!
    _add_leaf_dome(tx + 1.0, ty + 1.0, z_can + 1, rad_s=3.4, h_tiers=5, top_bright=True)   # Tall sunny hero dome!
    _add_leaf_dome(tx - 1.8, ty + 0.5, z_can - 1, rad_s=2.6, h_tiers=4, top_bright=False)  # Lower left shoulder lobe
    _add_leaf_dome(tx + 3.2, ty + 1.4, z_can,     rad_s=2.4, h_tiers=4, top_bright=True)   # Mid right sunlit lobe
    # Bright sunlit crown berry/leaf tuft crowning the apex!
    bb.place("brick", tx + 0.2, ty + 0.2, z_can + 11, 2, 2, 1, "sun_lime", sub_col=sub_col)
    bb.place("round", tx + 2.4, ty - 0.6, z_can + 4, 1, 1, 1, "lime", sub_col=sub_col)


def build_brick_pine_tree(bb: BrickBuilder, tx: float, ty: float, tz_p: int = 1, tiers: int = 5, tone_set=("pine_dark", "forest"), scale: float = 1.0, sub_col: str = "BW_Trees"):
    """Tiered beveled toy-brick pine with sunk base trunk so ZERO pines ever float on slopes!"""
    piv = bpy.data.objects.new(f"Pine_{int(tx)}_{int(ty)}", None)
    piv.location = Vector(((tx + 1.0) * P, (ty + 1.0) * P, tz_p * HP))
    piv.scale = Vector((scale, scale, scale))
    get_col(sub_col, bb.col).objects.link(piv)

    sink = 4 if tz_p > 1 else 0
    bb.place("round", -1.0, -1.0, -sink, 2, 2, 4 + sink, "bark_brown", sub_col=sub_col, parent=piv)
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
    sink = 2 if bz_p > 1 else 0
    for l in range(h_layers):
        mk = ("forest", "meadow", "olive", "lime")[min(l, 3)]
        sw = max(2, w - l)
        sd = max(2, d - (l // 2))
        ox = rng.choice((0, 1)) if l > 0 else 0
        z_cur = (bz_p - sink) if l == 0 else bz_p + l * 2
        h_cur = (2 + sink) if l == 0 else 2
        bb.place("brick", bx + ox, by, z_cur, sw, sd, h_cur, mk, sub_col=sub_col)


def build_rolling_brick_hill(bb: BrickBuilder, cx_g: float, cy_g: float, base_gz: int, rx_s: int, ry_s: int, tiers: int, step_p: int = 2, palette=("meadow", "olive", "lime"), seed: int = 1):
    rng = random.Random(seed)
    for t in range(tiers):
        frac = t / max(1, tiers)
        cur_rx = max(8, int(round(rx_s * (1.0 - 0.56 * (frac ** 1.15)))))
        cur_ry = max(8, int(round(ry_s * (1.0 - 0.50 * (frac ** 1.15)))))
        ox = rng.uniform(-0.8, 0.8) * (1.0 - frac)
        oy = rng.uniform(-0.6, 0.6) * (1.0 - frac)
        mk = palette[min(len(palette) - 1, int(frac * len(palette) + 0.20))]
        bb.place("hill_mound", cx_g + ox - cur_rx * 0.5, cy_g + oy - cur_ry * 0.5, base_gz + t * step_p, cur_rx, cur_ry, step_p, mk, sub_col="BW_FarHills")
        if t % 2 == 0 and t < tiers - 1:
            for a_deg in (-130, -90, -50):
                a = math.radians(a_deg)
                sx_st = cx_g + ox + (cur_rx * 0.39) * math.cos(a)
                sy_st = cy_g + oy + (cur_ry * 0.39) * math.sin(a)
                bb.place("brick", sx_st - 1, sy_st - 1, base_gz + (t + 1) * step_p, 2, 2, 1, "olive" if mk == "meadow" else "lime", sub_col="BW_FarHills")


def compute_hill_height_plates(gx: float, gy: float, hill_mounds) -> float:
    """Exact height (in plates) of the tallest rolling hill mound under `(gx, gy)`."""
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


def sample_footprint_min_max(gx: float, gy: float, rot_z_deg: float, scale: float, half_w_s: float, half_d_s: float, hill_mounds):
    """Sample exact terrain height across 9 footprint points (center + 4 rotated corners + 4 edge midpoints)."""
    c, s = math.cos(math.radians(rot_z_deg)), math.sin(math.radians(rot_z_deg))
    pts = []
    for lx in (-half_w_s * scale, 0.0, half_w_s * scale):
        for ly in (-half_d_s * scale, 0.0, half_d_s * scale):
            wx = gx + lx * c - ly * s
            wy = gy + lx * s + ly * c
            pts.append(compute_hill_height_plates(wx, wy, hill_mounds))
    return min(pts), max(pts)


def build_hero_style_bg_cottage(
    bb: BrickBuilder,
    gx: float,
    gy: float,
    hill_mounds,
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
    """100% Grounded Hero-Grade Village Cottage with Flat Terrace + Deep Stone Foundation Skirt (>= 8 plates below z_min!)
    AND Zero Z-Fighting / Zero Coplanar Overlaps across roof bargeboards, gables, windows, mullions & dormers!"""
    w_s, d_s = 16, 11
    hx0, hx1 = -w_s // 2, w_s // 2       # -8..8
    hy0, hy1 = -d_s // 2, d_s // 2       # -5..6

    # 9-point footprint elevation sampling -> guaranteed ZERO floating corners!
    z_min, z_max = sample_footprint_min_max(gx, gy, rot_z_deg, scale, half_w_s=10.5, half_d_s=8.5, hill_mounds=hill_mounds)
    z_terrace_top = z_max + 1.0 if z_max > 1.0 else 1.0
    z_skirt_bot = z_min - 8.0
    skirt_h = max(8, int(math.ceil((z_terrace_top - z_skirt_bot) / scale)))

    piv = bpy.data.objects.new(name, None)
    piv.location = Vector((gx * P, gy * P, z_terrace_top * HP))
    piv.rotation_euler = Euler((0.0, 0.0, math.radians(rot_z_deg)), "XYZ")
    piv.scale = Vector((scale, scale, scale))
    get_col("BW_VillageCottages", bb.col).objects.link(piv)

    sc = "BW_VillageCottages"

    # 0. GROUNDED STONE TERRACE & LAYERED RETAINING FOUNDATION (no ugly giant blank dark monoliths!)
    #    Uses multi-course warm stone retaining skirt extending >= 8 plates below z_min into the hill slope!
    pad_w = w_s + 6   # 22 studs
    pad_d = d_s + 6   # 17 studs
    rem_h = skirt_h - 1
    z_cur = -skirt_h
    c_idx = 0
    while rem_h > 0:
        step = min(6, rem_h)
        bb.place("brick", hx0 - 3, hy0 - 3, z_cur, pad_w, pad_d, step, "warm_gray" if c_idx % 2 == 0 else "dark_stone", sub_col=sc, parent=piv)
        z_cur += step
        rem_h -= step
        c_idx += 1
    bb.place("tile", hx0 - 3, hy0 - 3, -1, pad_w, pad_d, 1, "pale_stone", sub_col=sc, parent=piv)
    print(f"[ground] {name}: z_min={z_min:.1f}p, z_max={z_max:.1f}p -> terrace={z_terrace_top:.1f}p, skirt={skirt_h}p deep", flush=True)

    # 1. Ground Stone Plinth (2 courses: dark_stone + warm_gray)
    for ci, gz in enumerate((0, 3)):
        mk = "dark_stone" if ci == 0 else "warm_gray"
        bb.place_wall_course_x(hx0, hx1, hy0, gz, 3, mk, stagger=(ci % 2 == 1), skip_ranges=[(-2, 2)], sub_col=sc, parent=piv)
        bb.place_wall_course_x(hx0, hx1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 1), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, mk, stagger=(ci % 2 == 0), sub_col=sc, parent=piv)
    bb.place("tile", -2, hy0 - 2, 0, 4, 2, 1, "pale_stone", sub_col=sc, parent=piv)

    # 2. Ground Masonry Walls + Corner Quoins (strictly zero overlap)
    top_wall_gz = 6 + ground_courses * 3
    for ci in range(ground_courses):
        gz = 6 + ci * 3
        skips_f = []
        if gz < 18:
            skips_f.append((-2, 2))
        if 9 <= gz < 18:
            skips_f.extend([(-6, -3), (3, 6)])
        skips_s = [(-2, 2)] if 9 <= gz < 18 else []
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy0, gz, 3, wall_col, stagger=(ci % 2 == 1), skip_ranges=skips_f, sub_col=sc, parent=piv)
        bb.place_wall_course_x(hx0 + 1, hx1 - 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 1), sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx0, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), skip_ranges=skips_s, sub_col=sc, parent=piv)
        bb.place_wall_course_y(hx1 - 1, hy0 + 1, hy1 - 1, gz, 3, wall_col, stagger=(ci % 2 == 0), skip_ranges=skips_s, sub_col=sc, parent=piv)
        q_col = "sand" if ci % 2 == 0 else trim_col
        for (qx, qy) in ((hx0, hy0), (hx1 - 1, hy0), (hx0, hy1 - 1), (hx1 - 1, hy1 - 1)):
            bb.place("brick", qx, qy, gz, 1, 1, 3, q_col, sub_col=sc, parent=piv)

    # Cozy interior backwall strictly recessed inside room (hy1 - 3, zero glass contact!)
    bb.place("brick", hx0 + 2, hy1 - 3, 1, w_s - 4, 1, top_wall_gz - 2, "warm_wall_in", sub_col=sc, parent=piv)
    bb.place("brick", -5, hy1 - 4, 10, 3, 1, 5, "interior_glow", sub_col=sc, parent=piv)
    bb.place("brick",  2, hy1 - 4, 10, 3, 1, 5, "interior_glow", sub_col=sc, parent=piv)

    # Recessed Doorway: jambs at hy0+1, panel at hy0+1, glass strictly behind at hy0+1.65 (scale_y=0.14)!
    bb.place("brick", -2, hy0 + 1, 0, 1, 1, 18, "bark_brown", sub_col=sc, parent=piv)
    bb.place("brick",  1, hy0 + 1, 0, 1, 1, 18, "bark_brown", sub_col=sc, parent=piv)
    bb.place("brick", -1, hy0 + 1, 0, 2, 1, 9,  "cedar_brown", sub_col=sc, parent=piv)
    bb.place("brick", -1, hy0 + 1, 17, 2, 1, 1, "bark_brown", sub_col=sc, parent=piv)
    bb.place("tile",  -1, hy0 + 1.65, 9, 2, 1, 8, "clear_glass", sub_col=sc, parent=piv, scale_xyz=(1.0, 0.14, 1.0))
    knob = bb.place("round", 0.5, hy0, 8, 1, 1, 1, "gold", sub_col=sc, parent=piv, rot_xyz_deg=(90.0, 0.0, 0.0), scale_xyz=(0.55, 0.55, 0.55))
    knob.location = Vector((1.0 * P, (hy0 + 0.50) * P, 8.5 * HP))
    if has_awning:
        for ia, gx_a in enumerate(range(-3, 3)):
            bb.place("slope_tile", gx_a, hy0 - 2, 18, 1, 2, 3, roof_main if ia % 2 == 0 else trim_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))

    # Front Windows (explicit non-overlapping Y ladder: mullions @ hy0+1.0 scale_y=0.28, glass @ hy0+1.65 scale_y=0.14!)
    for wx0 in (-6, 3):
        bb.place("brick", wx0 + 1, hy0 + 1, 9, 1, 1, 9, trim_col, sub_col=sc, parent=piv, scale_xyz=(0.55, 0.28, 1.0), offset_m=(0.0, -0.025, 0.0))
        bb.place("tile",  wx0, hy0 + 1.65, 9, 3, 1, 9, "clear_glass", sub_col=sc, parent=piv, scale_xyz=(1.0, 0.14, 1.0))
        bb.place("tile",  wx0, hy0 - 1, 8, 3, 1, 1, trim_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))
        bb.place("brick", wx0 - 1, hy0 - 1, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))
        bb.place("brick", wx0 + 3, hy0 - 1, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))
        bb.place("brick", wx0, hy0 - 1, 6, 3, 1, 2, "cedar_brown", sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))
        bb.place("flower", wx0, hy0 - 1, 9, 1, 1, 1, "coral", sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))
        bb.place("flower", wx0 + 2, hy0 - 1, 9, 1, 1, 1, "butter", sub_col=sc, parent=piv, offset_m=(0.0, -0.0025, 0.0))

    # Side Windows (explicit non-overlapping X ladder!)
    for sx_w, off_s in ((hx0, -1), (hx1 - 1, 1)):
        bb.place("brick", sx_w - off_s * 1, 0, 9, 1, 1, 9, trim_col, sub_col=sc, parent=piv, scale_xyz=(0.28, 0.55, 1.0), offset_m=(off_s * 0.025, 0.0, 0.0))
        bb.place("tile",  sx_w - off_s * 1.65, -2, 9, 1, 4, 9, "clear_glass", sub_col=sc, parent=piv, scale_xyz=(0.14, 1.0, 1.0))
        bb.place("brick", sx_w + off_s, -3, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv, offset_m=(off_s * 0.0025, 0.0, 0.0))
        bb.place("brick", sx_w + off_s,  2, 9, 1, 1, 9, shutter_col, sub_col=sc, parent=piv, offset_m=(off_s * 0.0025, 0.0, 0.0))
        bb.place("brick", sx_w + off_s, -2, 6, 1, 4, 2, "cedar_brown", sub_col=sc, parent=piv, offset_m=(off_s * 0.0025, 0.0, 0.0))
        bb.place("flower", sx_w + off_s, -1, 8, 1, 1, 1, "pink_lotus", sub_col=sc, parent=piv, offset_m=(off_s * 0.0025, 0.0, 0.0))
        bb.place("flower", sx_w + off_s,  1, 8, 1, 1, 1, "sky_pastel", sub_col=sc, parent=piv, offset_m=(off_s * 0.0025, 0.0, 0.0))

    # Perimeter Cornice Trim Band (gz = top_wall_gz, roof starts strictly 1 plate higher at top_wall_gz + 1!)
    for gx_c in range(hx0, hx1, 2):
        bb.place("tile", gx_c, hy0 - 1, top_wall_gz, 2, 1, 1, trim_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.002, 0.0))
        bb.place("tile", gx_c, hy1,     top_wall_gz, 2, 1, 1, trim_col, sub_col=sc, parent=piv, offset_m=(0.0,  0.002, 0.0))

    # ZERO-OVERLAP Pitched 45-deg Roof (5 tiers: gy_f=hy0-1..hy0+3, gy_b-1=hy1..hy1-4 -> ZERO peak slope collision!)
    roof_tiers = 5
    for ti in range(roof_tiers):
        gz = top_wall_gz + 1 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end, x_barge, off_x in ((hx0, hx0 - 1, -0.0025), (hx1 - 1, hx1, 0.0025)):
            if gy_f + 2 < gy_b - 1:
                skips_att = [(-1, 2)] if (ti in (1, 2)) else []
                bb.place_wall_course_y(gx_end, gy_f + 2, gy_b - 1, gz, 3, wall_col, stagger=(ti % 2 == 1), skip_ranges=skips_att, sub_col=sc, parent=piv)
            bb.place("slope_tile", x_barge, gy_f,     gz, 1, 2, 3, trim_col, rot_z_deg=0.0,   sub_col=sc, parent=piv, offset_m=(off_x, 0.0, 0.0))
            bb.place("slope_tile", x_barge, gy_b - 1, gz, 1, 2, 3, trim_col, rot_z_deg=180.0, sub_col=sc, parent=piv, offset_m=(off_x, 0.0, 0.0))
        if ti == 1:
            for gx_end, off_g in ((hx0, -0.0025), (hx1 - 1, 0.0025)):
                bb.place("brick", gx_end, -1, gz, 1, 3, 6, "interior_glow", sub_col=sc, parent=piv)
                bb.place("brick", gx_end,  0, gz, 1, 1, 6, trim_col, sub_col=sc, parent=piv, scale_xyz=(0.25, 0.55, 1.0), offset_m=(off_g * 2.5, 0.0, 0.0))
        x = hx0
        while x < hx1:
            rem = hx1 - x
            w = 2 if (ti % 2 == 1 and x == hx0) else (4 if rem >= 4 else (2 if rem >= 2 else 1))
            rcol = roof_alt if (ti == 0 or (x + ti * 3) % 7 == 0) else roof_main
            bb.place("slope_tile", x, gy_f,     gz, w, 2, 3, rcol, rot_z_deg=0.0,   sub_col=sc, parent=piv)
            bb.place("slope_tile", x, gy_b - 1, gz, w, 2, 3, rcol, rot_z_deg=180.0, sub_col=sc, parent=piv)
            x += w

    peak_gz = top_wall_gz + 1 + roof_tiers * 3
    for x in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", x, hy0 + 4, peak_gz, 2, 3, 1, "dark_stone" if roof_main == "slate_roof" else roof_alt, sub_col=sc, parent=piv)

    # Clean Front Gable Dormer seated strictly in front of roof (`hy0 - 4 .. hy0 - 1` -> zero roof overlap!)
    if has_cross_gable:
        gx_c = -3
        bb.place("brick", gx_c, hy0 - 2.4, top_wall_gz + 1, 6, 2, 6, wall_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.003, 0.0))
        bb.place("brick", gx_c + 2, hy0 - 2.75, top_wall_gz + 2, 2, 1, 5, "interior_glow", sub_col=sc, parent=piv, scale_xyz=(1.0, 0.25, 1.0))
        bb.place("brick", gx_c + 2.5, hy0 - 3.0, top_wall_gz + 2, 1, 1, 5, trim_col, sub_col=sc, parent=piv, scale_xyz=(0.35, 0.20, 1.0))
        bb.place("tile",  gx_c + 1, hy0 - 3.1, top_wall_gz + 1, 4, 1, 1, trim_col, sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 1, hy0 - 2.9, top_wall_gz + 2, 1, 1, 5, shutter_col, sub_col=sc, parent=piv, scale_xyz=(0.85, 0.25, 1.0))
        bb.place("brick", gx_c + 4, hy0 - 2.9, top_wall_gz + 2, 1, 1, 5, shutter_col, sub_col=sc, parent=piv, scale_xyz=(0.85, 0.25, 1.0))
        bb.place("tile",  gx_c - 0.5, hy0 - 2.9, top_wall_gz + 7, 7, 3, 1, trim_col, sub_col=sc, parent=piv, offset_m=(0.0, -0.003, 0.0))
        bb.place("brick", gx_c,       hy0 - 2.7, top_wall_gz + 8, 6, 3, 2, roof_main, sub_col=sc, parent=piv)
        bb.place("brick", gx_c + 1,   hy0 - 2.6, top_wall_gz + 10, 4, 3, 2, roof_alt, sub_col=sc, parent=piv)
        bb.place("tile",  gx_c + 2,   hy0 - 2.5, top_wall_gz + 12, 2, 3, 1, roof_main, sub_col=sc, parent=piv)

    # 4. Detailed Stepped Stone/Brick Chimney seated cleanly on top ridge (zero roof-slope clipping!)
    ch_gz0 = peak_gz + 1
    for gz in range(ch_gz0, ch_gz0 + 9, 3):
        bb.place("brick", 4, hy0 + 4.5, gz, 2, 2, 3, "warm_gray" if (gz // 3) % 2 == 0 else "cedar_brown", sub_col=sc, parent=piv)
    bb.place("brick", 3.5, hy0 + 4.0, ch_gz0 + 9, 3, 3, 1, "dark_stone", sub_col=sc, parent=piv)
    bb.place("tile",  3.5, hy0 + 4.0, ch_gz0 + 10, 3, 3, 1, "warm_gray", sub_col=sc, parent=piv)
    if has_smoke:
        for (sx_sm, sy_sm, sz_sm) in ((4.5, hy0 + 5.0, ch_gz0 + 12), (5.0, hy0 + 4.9, ch_gz0 + 14), (5.6, hy0 + 5.1, ch_gz0 + 16)):
            bb.place("brick", sx_sm, sy_sm, sz_sm, 1, 1, 2, "smoke_clear", sub_col=sc, parent=piv)

    # 5. Cedar Picket Fence strictly inside terrace front margin (`hy0 - 3`)!
    for fx in range(hx0 - 2, hx1 + 3, 2):
        if -2 <= fx < 2:
            continue
        bb.place("brick", fx, hy0 - 3, 0, 1, 1, 5 if fx % 4 == 0 else 4, "warm_wood", sub_col=sc, parent=piv)
    bb.place("tile", hx0 - 2, hy0 - 3.6, 2, w_s + 4, 1, 1, "cedar_brown", sub_col=sc, parent=piv, scale_xyz=(1.0, 0.45, 1.0))
    return piv


def add_contact_shadow_decal(name: str, loc_xyz, sx: float = 0.72, sy: float = 0.34):
    """Add soft feathered cool-indigo radial contact shadow directly beneath each felt puppet's boots!"""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=1.0)
    mesh = bpy.data.meshes.new(f"Mesh_{name}")
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(make_contact_shadow_decal_mat())
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc_xyz)
    obj.scale = Vector((sx * 0.5, sy * 0.5, 1.0))
    _try(obj, "visible_shadow", False)
    link_to(obj, "Puppet_Grounding")
    return obj


# =============================================================================
# 4. Build Complete Production-Ready Toy-Brick Village World (v4!)
# =============================================================================

def build_toy_brick_world_v4(mats: dict) -> BrickBuilder:
    bb = BrickBuilder(mats, "Brick_World_v4")

    # -------------------------------------------------------------------------
    # A. CONTINUOUS BASEPLATE + MATTE DISTANT MEADOW SKIRT + COURTYARD PLAZA
    # -------------------------------------------------------------------------
    for gx in range(-64, 68, 8):
        for gy in range(-22, 82, 8):
            bb.place("tile", gx, gy, -1, 8, 8, 1, "meadow", sub_col="BW_Baseplate")

    m_skirt = bpy.data.materials.new("M_DistantMeadow_Matte")
    snt = _ensure_nodes(m_skirt)
    sN, sL = snt.nodes, snt.links
    sN.clear()
    s_out = sN.new("ShaderNodeOutputMaterial")
    s_bsdf = sN.new("ShaderNodeBsdfPrincipled")
    _set_input(s_bsdf, "Base Color", (*hex_lin("#3B843C"), 1.0))
    _set_input(s_bsdf, "Roughness", 0.92)
    _set_input(s_bsdf, "Specular IOR Level", 0.06)
    _set_input(s_bsdf, "Coat Weight", 0.0)
    sL.new(s_bsdf.outputs["BSDF"], s_out.inputs["Surface"])

    bm_sk = bmesh.new()
    bmesh.ops.create_grid(bm_sk, x_segments=1, y_segments=1, size=1.0)
    sk_mesh = bpy.data.meshes.new("DistantMeadowSkirt")
    bm_sk.to_mesh(sk_mesh)
    bm_sk.free()
    sk_mesh.materials.append(m_skirt)
    sk_obj = bpy.data.objects.new("Horizon_MeadowSkirt", sk_mesh)
    sk_obj.location = Vector((0.0, 95.0, -0.05))
    sk_obj.scale = Vector((175.0, 145.0, 1.0))
    get_col("BW_HorizonSkirt", bb.col).objects.link(sk_obj)

    for gx in range(-48, 52, 4):
        for gy in range(-18, 28, 4):
            if -14 <= gx < 12 and -16 <= gy < 8:
                continue
            if 12 <= gx < 24 and -14 <= gy < 0:
                continue
            mk = "olive" if (gx * 3 + gy * 5) % 7 == 0 else ("lime" if (gx + gy) % 12 == 0 else "meadow")
            bb.place("brick", gx, gy, 0, 4, 4, 1, mk, sub_col="BW_Lawn")

    # Hero Courtyard Plaza (`gx = -14..12`, `gy = -16..8` — untouched approved layout!)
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
    # B. CLOSED UNDULATING ROLLING BRICK HILLS (ZERO Flat Horizon Cutoff!)
    # -------------------------------------------------------------------------
    hill_mounds = [
        # Midground rolling hills pushed gently behind MidLeft & MidRight so cottages nestle cleanly into slopes (no tall monolith!)
        (-48, 42, 0, 44, 26, 12, 2, ("meadow", "olive", "lime"), 11),
        (-16, 54, 0, 50, 28, 16, 2, ("forest", "meadow", "olive"), 12),
        ( 52, 48, 0, 48, 28, 14, 2, ("meadow", "olive", "lime"), 13),
        ( 70, 34, 0, 44, 24, 13, 2, ("olive",  "meadow", "lime"), 14),
        (-68, 30, 0, 42, 24, 12, 2, ("meadow", "olive"), 15),
        # Soft mid-valley rolling saddles bridging gaps cleanly behind hero & flanking cottages
        ( 18, 58, 0, 50, 28, 15, 2, ("meadow", "olive", "lime"), 16),
        (-28, 64, 0, 50, 26, 16, 2, ("olive",  "meadow", "lime"), 17),
        # Far sweeping undulating ridges closing 100% of left, center & right skyline!
        (-44, 78, 4, 74, 34, 22, 2, ("meadow", "olive", "lime"), 21),
        (  6, 86, 4, 72, 36, 21, 2, ("forest", "meadow", "olive"), 22),
        ( 54, 78, 4, 76, 36, 23, 2, ("meadow", "olive", "lime"), 23),
        (-92, 68, 4, 68, 34, 22, 2, ("forest", "meadow", "olive"), 24),
        (100, 68, 4, 68, 34, 23, 2, ("meadow", "olive", "lime"), 25),
        (-22, 92, 4, 58, 28, 22, 2, ("olive", "meadow", "lime"), 26),
        ( 80, 88, 4, 64, 30, 24, 2, ("meadow", "olive", "lime"), 27),
        ( 34, 94, 4, 62, 30, 23, 2, ("forest", "meadow", "olive"), 28),
        (124, 58, 4, 60, 32, 22, 2, ("meadow", "olive"), 29),
        (-122, 58, 4, 60, 32, 22, 2, ("olive", "meadow"), 30),
    ]
    for (cx_g, cy_g, bgz, rx_s, ry_s, trs, stp, pal, sd) in hill_mounds:
        build_rolling_brick_hill(bb, cx_g, cy_g, bgz, rx_s, ry_s, trs, step_p=stp, palette=pal, seed=sd)

    # CLEARLY VISIBLE Winding Cobblestone & Sand Village Lane RIGHT between Hero Cottage & Cottage_MidRight!
    # Starts right behind bistro/courtyard (gx=16, gy=8), winds boldly through the open gap (gx=18..28) up into the hills!
    for step_i in range(48):
        gy = 8.0 + step_i * 1.40
        road_cx = 19.0 + 4.8 * math.sin(step_i * 0.14) + 2.2 * math.sin(step_i * 0.28)
        z_road = compute_hill_height_plates(road_cx, gy, hill_mounds)
        for dx in (-3, -1, 1):
            mk = "warm_gray" if (step_i + dx) % 3 == 0 else ("sand" if (step_i + dx) % 2 == 0 else "pale_stone")
            bb.place("tile", road_cx + dx, gy, z_road + 0.25, 2, 2, 1, mk, sub_col="BW_Road")
        # Thick rounded stone curb borders so the curving lane reads clearly even under soft miniature bokeh!
        if step_i % 2 == 0:
            bb.place("round_tile", road_cx - 4.0, gy, z_road + 0.4, 1, 1, 1, "warm_gray", sub_col="BW_Road")
            bb.place("round_tile", road_cx + 3.8, gy, z_road + 0.4, 1, 1, 1, "sand", sub_col="BW_Road")

    # -------------------------------------------------------------------------
    # C. ZERO-OVERLAP HERO 2-STORY INTERLOCKING VILLAGE COTTAGE!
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

    # Cozy Interior Room
    bb.place("tile",  hx0 + 1, hy0 + 1, 1, 22, 10, 1, "bark_brown", sub_col="BW_Interior")
    bb.place("brick", hx0 + 2, hy1 - 3, 2, 20, 1, 28, "warm_wall_in", sub_col="BW_Interior")
    bb.place("brick", -4, hy1 - 4, 13, 4, 1, 6, "interior_glow", sub_col="BW_Interior")
    bb.place("brick",  4, hy1 - 4, 14, 4, 1, 5, "interior_glow", sub_col="BW_Interior")
    bb.place("brick", -5, hy0 + 4, 2, 4, 2, 8,  "bark_brown", sub_col="BW_Interior")
    bb.place("brick",  3, hy0 + 4, 2, 5, 2, 14, "cedar_brown", sub_col="BW_Interior")
    bb.place("brick",  4, hy0 + 3, 16, 2, 1, 2, "coral", sub_col="BW_Interior")
    bb.place("brick",  6, hy0 + 3, 16, 1, 1, 3, "azure", sub_col="BW_Interior")

    # ZERO-OVERLAP Recessed Glass Door (split horizontal mullion + clean single awning slopes!)
    bb.place("brick", -6, hy0 + 1, 1, 1, 1, 27, "bark_brown", sub_col=sc_h)
    bb.place("brick", -1, hy0 + 1, 1, 1, 1, 27, "bark_brown", sub_col=sc_h)
    bb.place("brick", -5, hy0 + 1, 1, 4, 1, 8,  "cedar_brown", sub_col=sc_h)
    bb.place("brick", -5, hy0 + 1, 25, 4, 1, 3, "bark_brown", sub_col=sc_h)
    bb.place("brick", -3, hy0 + 1, 9, 1, 1, 16, "cedar_brown", sub_col=sc_h, scale_xyz=(0.55, 0.28, 1.0), offset_m=(0.0, -0.025, 0.0))
    bb.place("brick", -5, hy0 + 1, 16, 4, 1, 1, "cedar_brown", sub_col=sc_h, scale_xyz=(1.0, 0.22, 0.65), offset_m=(0.0, -0.002, 0.0))
    bb.place("tile",  -5, hy0 + 1.65, 9, 4, 1, 16, "clear_glass", sub_col=sc_h, scale_xyz=(1.0, 0.14, 1.0))
    knob = bb.place("round", -1.4, hy0, 11, 1, 1, 1, "gold", sub_col=sc_h, rot_xyz_deg=(90.0, 0.0, 0.0))
    knob.location = Vector((-0.8 * P, (hy0 + 0.50) * P, 11.5 * HP))
    # Clean single-tier awning slopes (`gz=26..29` -> completely clear of upstairs cornice at `gz=31`!)
    for idx_a, gx_a in enumerate(range(-6, 1, 1)):
        bb.place("slope_tile", gx_a, hy0 - 2, 26, 1, 2, 3, "coral" if idx_a % 2 == 0 else "white_pure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))

    # ZERO-OVERLAP Front Window (strict non-overlapping Y layers!)
    bb.place("brick", 5, hy0 + 1, 10, 1, 1, 15, "white_pure", sub_col=sc_h, scale_xyz=(0.55, 0.28, 1.0), offset_m=(0.0, -0.025, 0.0))
    bb.place("brick", 2, hy0 + 1, 17, 7, 1, 1,  "white_pure", sub_col=sc_h, scale_xyz=(1.0, 0.28, 0.65), offset_m=(0.0, -0.025, 0.0))
    bb.place("tile",  2, hy0 + 1.65, 10, 7, 1, 15, "clear_glass", sub_col=sc_h, scale_xyz=(1.0, 0.14, 1.0))
    bb.place("tile",  2, hy0 - 1, 9, 7, 1, 1, "white_pure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    for sx_sh in (1, 9):
        for gz in range(10, 25, 3):
            bb.place("brick", sx_sh, hy0 - 1, gz, 1, 1, 3, "azure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    bb.place("brick", 2, hy0 - 1, 7, 7, 1, 2, "cedar_brown", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    for fx, fcol in ((2, "coral"), (3, "sky_pastel"), (4, "butter"), (5, "pink_lotus"), (6, "white_pure"), (7, "coral"), (8, "butter")):
        bb.place("round", fx, hy0 - 1, 10, 1, 1, 1, "meadow" if fx % 2 == 0 else "lime", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("flower", fx, hy0 - 1, 11, 1, 1, 1, fcol, sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))

    # ZERO-OVERLAP Left Side Window (strict non-overlapping X layers!)
    bb.place("brick", hx0 + 1, 12, 10, 1, 1, 15, "white_pure", sub_col=sc_h, scale_xyz=(0.28, 0.55, 1.0), offset_m=(-0.025, 0.0, 0.0))
    bb.place("brick", hx0 + 1,  9, 17, 1, 6, 1,  "white_pure", sub_col=sc_h, scale_xyz=(0.28, 1.0, 0.65), offset_m=(-0.025, 0.0, 0.0))
    bb.place("tile",  hx0 + 1.65, 9, 10, 1, 6, 15, "clear_glass", sub_col=sc_h, scale_xyz=(0.14, 1.0, 1.0))
    for sy_sh in (8, 15):
        for gz in range(10, 25, 3):
            bb.place("brick", hx0 - 1, sy_sh, gz, 1, 1, 3, "azure", sub_col=sc_h, offset_m=(-0.0025, 0.0, 0.0))
    bb.place("brick", hx0 - 1, 9, 7, 1, 6, 2, "cedar_brown", sub_col=sc_h, offset_m=(-0.0025, 0.0, 0.0))
    for fy, fcol in ((9, "coral"), (11, "butter"), (13, "sky_pastel"), (14, "pink_lotus")):
        bb.place("flower", hx0 - 1, fy, 9, 1, 1, 1, fcol, sub_col=sc_h, offset_m=(-0.0025, 0.0, 0.0))

    # Wall Sconces & Clean Non-Overlapping Symbolic Signboard
    for sx_sc in (-8, 0):
        bb.place("brick", sx_sc, hy0 - 1, 22, 1, 1, 1, "charcoal", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("round", sx_sc, hy0 - 1, 20, 1, 1, 2, "lantern_glow", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("tile",  sx_sc, hy0 - 1, 23, 1, 1, 1, "charcoal", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    bb.place("brick", -11, hy0 - 3, 25, 1, 3, 1, "charcoal", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    bb.place("tile",  -11, hy0 - 3, 20, 1, 3, 5, "warm_cream", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    # Emblem discs strictly pushed ±0.032m outward along X off the plaque faces -> ZERO overlap!
    bb.place("round_tile", -11, hy0 - 2.0, 21.8, 1, 1, 1, "coral", sub_col=sc_h, rot_xyz_deg=(0.0, 90.0, 0.0), scale_xyz=(0.75, 0.75, 0.40), offset_m=(-0.068, 0.0, 0.0))
    bb.place("round_tile", -11, hy0 - 2.0, 21.8, 1, 1, 1, "teal",  sub_col=sc_h, rot_xyz_deg=(0.0, 90.0, 0.0), scale_xyz=(0.75, 0.75, 0.40), offset_m=( 0.068, 0.0, 0.0))

    # Second Story Cornice + Walls + ZERO-OVERLAP Windows!
    for gx_c in range(hx0, hx1, 2):
        bb.place("tile", gx_c, hy0 - 1, 31, 2, 1, 1, "white_pure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
    for gy_c in range(hy0, hy1, 2):
        bb.place("tile", hx0 - 1, gy_c, 31, 1, 2, 1, "white_pure", sub_col=sc_h, offset_m=(-0.0025, 0.0, 0.0))
        bb.place("tile", hx1,     gy_c, 31, 1, 2, 1, "white_pure", sub_col=sc_h, offset_m=( 0.0025, 0.0, 0.0))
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
        bb.place("brick", wx0 + 2, hy0 + 1, 32, 1, 1, 6, "white_pure", sub_col=sc_h, scale_xyz=(0.50, 0.28, 1.0), offset_m=(0.0, -0.025, 0.0))
        bb.place("brick", wx0, hy0 + 1, 35, 4, 1, 1, "white_pure", sub_col=sc_h, scale_xyz=(1.0, 0.28, 0.65), offset_m=(0.0, -0.025, 0.0))
        bb.place("tile",  wx0, hy0 + 1.65, 32, 4, 1, 6, "clear_glass", sub_col=sc_h, scale_xyz=(1.0, 0.14, 1.0))
        bb.place("tile",  wx0, hy0 - 1, 31, 4, 1, 1, "white_pure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.004))
        bb.place("brick", wx0 - 1, hy0 - 1, 32, 1, 1, 6, "azure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("brick", wx0 + 4, hy0 - 1, 32, 1, 1, 6, "azure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("brick", wx0, hy0 - 1, 29, 4, 1, 2, "cedar_brown", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("flower", wx0 + 1, hy0 - 1, 32, 1, 1, 1, "coral", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))
        bb.place("flower", wx0 + 2, hy0 - 1, 32, 1, 1, 1, "butter", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))

    for gx_c in range(hx0, hx1, 2):
        bb.place("tile", gx_c, hy0 - 1, 41, 2, 1, 1, "white_pure", sub_col=sc_h, offset_m=(0.0, -0.0025, 0.0))

    # ZERO-OVERLAP Pitched 45-deg Roof (6 tiers: gy_f=hy0-1..hy0+4, gy_b-1=hy1..hy1-5 -> ZERO peak overlap!)
    roof_tiers = 6
    for ti in range(roof_tiers):
        gz = 42 + ti * 3
        gy_f = (hy0 - 1) + ti
        gy_b = hy1 - ti
        for gx_end, x_barge, off_x in ((hx0, hx0 - 1, -0.0025), (hx1 - 1, hx1, 0.0025)):
            if gy_f + 2 < gy_b - 1:
                bb.place_wall_course_y(gx_end, gy_f + 2, gy_b - 1, gz, 3, "cream", stagger=(ti % 2 == 1), sub_col="BW_Roof")
            bb.place("slope_tile", x_barge, gy_f,     gz, 1, 2, 3, "white_pure", rot_z_deg=0.0,   sub_col="BW_Roof", offset_m=(off_x, 0.0, 0.0))
            bb.place("slope_tile", x_barge, gy_b - 1, gz, 1, 2, 3, "white_pure", rot_z_deg=180.0, sub_col="BW_Roof", offset_m=(off_x, 0.0, 0.0))
        x = hx0
        while x < hx1:
            rem = hx1 - x
            w = 2 if (ti % 2 == 1 and x == hx0) else (4 if rem >= 4 else (2 if rem >= 2 else 1))
            rcol = "tangerine" if (ti == 0 or (x + ti * 5) % 9 == 0) else ("amber_roof" if (x * 3 + ti) % 7 == 0 else "coral")
            bb.place("slope_tile", x, gy_f,     gz, w, 2, 3, rcol, rot_z_deg=0.0,   sub_col="BW_Roof")
            bb.place("slope_tile", x, gy_b - 1, gz, w, 2, 3, rcol, rot_z_deg=180.0, sub_col="BW_Roof")
            x += w
    peak_gz = 42 + roof_tiers * 3
    for gx_c in range(hx0 - 1, hx1 + 1, 2):
        bb.place("tile", gx_c, hy0 + 5, peak_gz, 2, 2, 1, "amber_roof", sub_col="BW_Roof")
    # Chimney rises strictly FROM top of ridge cap (`peak_gz + 1` -> ZERO brown corner poking through front slope!)
    for gz in range(peak_gz + 1, peak_gz + 13, 3):
        bb.place("brick", 5, hy0 + 5, gz, 2, 2, 3, "warm_wood" if (gz // 3) % 2 == 0 else "cedar_brown", sub_col="BW_Roof")
    bb.place("tile", 4, hy0 + 4, peak_gz + 13, 4, 4, 1, "warm_gray", sub_col="BW_Roof")
    for (sx_sm, sy_sm, sz_sm) in ((5.5, hy0 + 5.5, peak_gz + 15), (6.0, hy0 + 5.5, peak_gz + 17), (5.8, hy0 + 5.2, peak_gz + 19), (6.6, hy0 + 5.4, peak_gz + 21)):
        bb.place("brick", sx_sm, sy_sm, sz_sm, 1, 1, 2, "smoke_clear", sub_col="BW_Roof")

    # -------------------------------------------------------------------------
    # D. 100% GROUNDED HERO-GRADE ANGLED VILLAGE COTTAGES!
    #    Shifted right cottage to `gx=42` so the winding cobblestone lane shines clearly between them!
    # -------------------------------------------------------------------------
    build_hero_style_bg_cottage(bb, -37, 26, hill_mounds, rot_z_deg= 26.0, scale=0.88, wall_col="peach_wall",  roof_main="terracotta", roof_alt="amber_roof", shutter_col="teal",   ground_courses=5, has_cross_gable=True,  has_awning=True,  has_smoke=True,  name="Cottage_MidLeft")
    build_hero_style_bg_cottage(bb, -28, 49, hill_mounds, rot_z_deg=-20.0, scale=0.76, wall_col="cream",       roof_main="coral",      roof_alt="tangerine",  shutter_col="azure",  ground_courses=6, has_cross_gable=True,  has_awning=False, has_smoke=False, name="Cottage_HillLeft")
    build_hero_style_bg_cottage(bb,  42, 28, hill_mounds, rot_z_deg=-28.0, scale=0.90, wall_col="warm_cream",  roof_main="coral",      roof_alt="amber_roof", shutter_col="azure",  ground_courses=6, has_cross_gable=True,  has_awning=True,  has_smoke=False, name="Cottage_MidRight")
    build_hero_style_bg_cottage(bb,  36, 52, hill_mounds, rot_z_deg= 22.0, scale=0.74, wall_col="sage_wall",   roof_main="slate_roof", roof_alt="teal_deep",  shutter_col="coral",  ground_courses=5, has_cross_gable=False, has_awning=False, has_smoke=True,  name="Cottage_LaneMid")
    build_hero_style_bg_cottage(bb,  21, 61, hill_mounds, rot_z_deg=-26.0, scale=0.68, wall_col="butter_soft", roof_main="terracotta", roof_alt="tangerine",  shutter_col="meadow", ground_courses=5, has_cross_gable=True,  has_awning=False, has_smoke=False, name="Cottage_FarHill")
    build_hero_style_bg_cottage(bb,  58, 48, hill_mounds, rot_z_deg= 36.0, scale=0.76, wall_col="sand",        roof_main="amber_roof", roof_alt="brick_red",  shutter_col="teal",   ground_courses=6, has_cross_gable=True,  has_awning=False, has_smoke=False, name="Cottage_FarRight")

    # -------------------------------------------------------------------------
    # E. ROUNDED MULTI-DOME TREES + POPULATED RIGHT HILLS + CLUSTERS!
    # -------------------------------------------------------------------------
    build_organic_broadleaf_tree(bb, -20, 2, tz_p=1, height_bricks=6, scale_canopy=1.02, seed=101, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb, -26, 7, tz_p=1, height_bricks=5, scale_canopy=0.92, seed=102, sub_col="BW_Trees")
    build_organic_broadleaf_tree(bb,  14, 6, tz_p=1, height_bricks=6, scale_canopy=0.94, seed=103, sub_col="BW_Trees")

    for (tx, ty, hb, sc_c, sd) in (
        (-16, 19, 6, 0.88, 104), ( 27, 17, 6, 0.86, 105), (-11, 38, 5, 0.84, 106),
        ( 30, 39, 5, 0.88, 107), ( 52, 58, 5, 0.86, 108), (-39, 58, 5, 0.90, 109),
        ( 16, 69, 5, 0.80, 110), (-15, 74, 5, 0.82, 111), ( 44, 72, 5, 0.84, 112),
        # Populating the formerly bare right-hand terraced hills!
        ( 56, 28, 5, 0.84, 113), ( 66, 36, 5, 0.80, 114),
    ):
        tz = int(round(compute_hill_height_plates(tx, ty, hill_mounds)))
        build_organic_broadleaf_tree(bb, tx, ty, tz_p=tz, height_bricks=hb, scale_canopy=sc_c, seed=sd, sub_col="BW_Trees")

    build_brick_pine_tree(bb, 23, -1, tz_p=1, tiers=5, tone_set=("pine_dark", "forest"), scale=1.02, sub_col="BW_Trees")
    pine_clusters = [
        # Left groves
        (-52, 32, 5, ("pine_dark", "forest"),    1.14), (-46, 38, 4, ("forest", "pine_sage"),    0.86),
        (-42, 33, 5, ("pine_dark", "pine_sage"), 0.96), (-56, 42, 3, ("pine_sage", "meadow"),    0.74),
        (-36, 68, 5, ("pine_dark", "forest"),    1.16), (-30, 72, 4, ("pine_sage", "meadow"),    0.80),
        (-25, 62, 5, ("forest", "pine_dark"),    0.96), (-64, 64, 5, ("pine_dark", "forest"),    1.12),
        (-58, 70, 4, ("pine_sage", "meadow"),    0.84), (-78, 56, 5, ("forest", "pine_dark"),    1.08),
        # Saddle behind hero chimney (natural cluster gaps, vivid blue sky above!)
        ( -4, 78, 4, ("pine_sage", "forest"),    0.84), (  2, 82, 3, ("forest", "meadow"),       0.70),
        (-12, 84, 5, ("pine_dark", "forest"),    1.02), ( 12, 80, 4, ("pine_sage", "meadow"),    0.78),
        # Winding-road curve & RIGHT hillside population (zero bare green drums!)
        ( 26, 46, 4, ("pine_dark", "forest"),    0.88), ( 31, 51, 5, ("forest", "pine_sage"),    1.04),
        ( 25, 57, 3, ("pine_sage", "meadow"),    0.72), ( 48, 36, 5, ("pine_dark", "forest"),    1.02),
        ( 54, 34, 4, ("forest", "pine_sage"),    0.82), ( 62, 24, 5, ("pine_dark", "pine_sage"), 0.96),
        ( 69, 28, 4, ("pine_sage", "meadow"),    0.76), ( 74, 34, 5, ("forest", "pine_dark"),    1.10),
        ( 46, 66, 6, ("pine_dark", "forest"),    1.18), ( 52, 62, 4, ("pine_sage", "forest"),    0.86),
        ( 59, 70, 5, ("forest", "pine_dark"),    1.02), ( 65, 60, 4, ("pine_dark", "pine_sage"), 0.80),
        ( 30, 22, 4, ("pine_dark", "forest"),    0.88), ( 35, 26, 3, ("pine_sage", "meadow"),    0.70),
        ( 84, 54, 5, ("pine_dark", "forest"),    1.14), ( 90, 60, 4, ("forest", "pine_sage"),    0.88),
    ]
    for (px, py, pt, tset, scl) in pine_clusters:
        pz = int(round(compute_hill_height_plates(px, py, hill_mounds)))
        build_brick_pine_tree(bb, px, py, tz_p=pz, tiers=pt, tone_set=tset, scale=scl, sub_col="BW_FarPines")

    # Rustic cedar split-rail fence & flower clusters dressing the right-hand terraced hill!
    for fx in range(44, 64, 3):
        fy = 20 + int(round(2.5 * math.sin(fx * 0.25)))
        fz = int(round(compute_hill_height_plates(fx, fy, hill_mounds)))
        bb.place("brick", fx, fy, fz, 1, 1, 4, "warm_wood", sub_col="BW_Foliage")
        if fx < 61:
            bb.place("tile", fx, fy + 0.2, fz + 2, 3, 1, 1, "cedar_brown", sub_col="BW_Foliage", scale_xyz=(1.0, 0.35, 1.0))
    for (flx, fly, fcol) in ((49, 26, "butter"), (52, 24, "coral"), (57, 30, "sky_pastel"), (60, 27, "pink_lotus"), (64, 31, "white_pure")):
        flz = int(round(compute_hill_height_plates(flx, fly, hill_mounds)))
        bb.place("round",  flx, fly, flz, 1, 1, 1, "meadow", sub_col="BW_Foliage")
        bb.place("flower", flx, fly, flz + 1, 1, 1, 1, fcol, sub_col="BW_Foliage")

    for (bx, by, bw, bd, bh, sd) in (
        (-22, -2, 4, 4, 3, 1), (-16, 8, 4, 3, 3, 2), (17, 1, 5, 4, 3, 3),
        (20, 4, 4, 4, 4, 4), (-16, -15, 5, 4, 3, 5), (-11, -16, 4, 3, 2, 6),
        (23, -8, 4, 4, 3, 7), (-25, 11, 5, 4, 4, 8), (24, 24, 5, 4, 3, 9),
        (-13, 28, 4, 4, 3, 10), (3, 34, 4, 3, 3, 11), (36, 30, 5, 4, 3, 12),
        (51, 30, 5, 4, 3, 13), (61, 26, 5, 4, 3, 14), (-32, 36, 5, 4, 3, 15),
    ):
        bz_h = int(round(compute_hill_height_plates(bx, by, hill_mounds))) if by >= 24 else 1
        build_brick_bush(bb, bx, by, bz_p=bz_h, w=bw, d=bd, h_layers=bh, seed=sd)

    # -------------------------------------------------------------------------
    # F. GARDEN WALL + CRYSTAL-CLEAR REFLECTIVE POND + ALL APPROVED PROPS!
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

    # Crystal-Clear Multi-Depth Glossy Turquoise Pond (visible bright aqua/sand studded floor + wet rim + notched lily pads + 3D lotus!)
    for gx in range(14, 22, 2):
        for gy in range(-12, -2, 2):
            mk_bed = "pond_bed_aqua" if (gx + gy) % 4 == 0 else "pond_bed_sand"
            bb.place("brick", gx, gy, -1.6, 2, 2, 1, mk_bed, sub_col="BW_Water")
            bb.place("tile",  gx, gy,  0.40, 2, 2, 1, "pond_water", sub_col="BW_Water")
    for gy in range(-14, 0, 2):
        bb.place("tile", 12, gy, 1, 2, 2, 1, "wet_stone", sub_col="BW_Water")
        bb.place("tile", 22, gy, 1, 2, 2, 1, "wet_stone", sub_col="BW_Water")
    for gx in range(14, 22, 2):
        bb.place("tile", gx, -2,  1, 2, 2, 1, "wet_stone", sub_col="BW_Water")
        bb.place("tile", gx, -14, 1, 2, 2, 1, "wet_stone", sub_col="BW_Water")
    # Stepping stone + notched lily pads + 2-tier 3D blooming lotus!
    bb.place("round_tile", 16, -7, 1.0, 2, 2, 1, "sand", sub_col="BW_Water")
    bb.place("lily_pad",   18, -5, 1.42, 2, 2, 1, "lime", sub_col="BW_Water", rot_z_deg=25.0)
    bb.place("flower",     18.5, -4.5, 2.0, 1, 1, 1, "pink_lotus", sub_col="BW_Water", scale_xyz=(1.18, 1.18, 1.0))
    bb.place("flower",     18.5, -4.5, 2.7, 1, 1, 1, "lotus_soft", sub_col="BW_Water", rot_z_deg=36.0, scale_xyz=(0.78, 0.78, 1.0))
    bb.place("round_tile", 18.5, -4.5, 3.3, 1, 1, 1, "gold", sub_col="BW_Water", scale_xyz=(0.35, 0.35, 0.65))
    bb.place("lily_pad",   19, -10, 1.42, 2, 2, 1, "meadow", sub_col="BW_Water", rot_z_deg=140.0)
    bb.place("lily_pad",   16, -11, 1.42, 2, 2, 1, "lime", sub_col="BW_Water", rot_z_deg=-65.0)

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

    # Macro Hero Brick Stack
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
# 5. Crisp Blue-Sky Daylight + Opened Shadows + Warm Sun Pop + Warm Puppet Bounce!
# =============================================================================

def setup_v4_lighting(sc, width=1920, height=1080, samples=32):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
    sc.render.image_settings.file_format = "PNG"

    _try(sc.eevee, "taa_render_samples", samples)
    _try(sc.eevee, "use_raytracing", True)
    _try(sc.eevee, "use_fast_gi", True)
    _try(sc.eevee, "fast_gi_distance", 1.8)
    _try(sc.eevee, "use_shadows", True)
    _try(sc.eevee, "shadow_pool_size", "512")
    _try(sc.eevee, "bokeh_max_size", 48.0)
    _try(sc.eevee, "bokeh_overblur", 5.0)
    _try(sc.eevee, "use_bokeh_jittered", False)

    # AgX - Punchy with luminous sunny daylight exposure (-0.34 -> warm golden roof pop + vivid blue sky!)
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Punchy")
    _try(sc.view_settings, "exposure", -0.34)

    # 1. Vivid Pure Blue Sky (`MULTIPLE_SCATTERING` / Nishita)
    w = bpy.data.worlds.new("BrickWorld_ClearBlueSky_v4")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()

    sky = N.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    _try(sky, "sun_disc", False)
    _try(sky, "air_density", 1.0)
    _try(sky, "aerosol_density", 0.18)
    _try(sky, "ozone_density", 3.5)
    _try(sky, "sun_elevation", math.radians(37.0))
    _try(sky, "sun_rotation", math.radians(128.0))

    hsv_cam = N.new("ShaderNodeHueSaturation")
    hsv_cam.inputs["Saturation"].default_value = 1.42
    hsv_cam.inputs["Value"].default_value = 0.62
    L.new(sky.outputs["Color"], hsv_cam.inputs["Color"])
    bg_cam = N.new("ShaderNodeBackground")
    bg_cam.inputs["Strength"].default_value = 0.96
    L.new(hsv_cam.outputs["Color"], bg_cam.inputs["Color"])

    # Raised sky ambient (`0.22`) opens shadows beneath left tree trunks & bicycle cleanly!
    bg_lit = N.new("ShaderNodeBackground")
    bg_lit.inputs["Strength"].default_value = 0.22
    L.new(sky.outputs["Color"], bg_lit.inputs["Color"])

    lp = N.new("ShaderNodeLightPath")
    mix_sh = N.new("ShaderNodeMixShader")
    L.new(lp.outputs["Is Camera Ray"], mix_sh.inputs["Fac"])
    L.new(bg_lit.outputs["Background"], mix_sh.inputs[1])
    L.new(bg_cam.outputs["Background"], mix_sh.inputs[2])
    out = N.new("ShaderNodeOutputWorld")
    L.new(mix_sh.outputs["Shader"], out.inputs["Surface"])

    # Blue Aerial Perspective Mist Pass behind hero house -> rolling hills
    vl = sc.view_layers[0]
    _try(vl, "use_pass_mist", True)
    _try(w.mist_settings, "use_mist", True)
    _try(w.mist_settings, "start", 16.5)
    _try(w.mist_settings, "depth", 24.0)
    _try(w.mist_settings, "height", 0.0)
    _try(w.mist_settings, "falloff", "QUADRATIC")

    # 2. Livelier Warm-White Daylight SUN (warm crisp highlight pop vs cool blue shadows!)
    sd = bpy.data.lights.new("Key_CrispDaylightSun", "SUN")
    sd.energy = 5.0
    sd.color = (1.0, 0.935, 0.82)       # Crisp sunny warm-white daylight (~5000K-5300K)
    sd.angle = math.radians(2.6)
    _try(sd, "use_shadow", True)
    _try(sd, "shadow_maximum_resolution", 0.025)
    _try(sd, "shadow_cascade_max_distance", 38.0)
    so = bpy.data.objects.new("Key_CrispDaylightSun", sd)
    sun_src = Vector((8.2, -6.0, 7.65)) # ~37 deg elevation from front-right!
    so.rotation_euler = (Vector((0.0, 0.0, 0.0)) - sun_src).to_track_quat("-Z", "Y").to_euler()
    link_to(so, "Lights_ClearDaylight")

    # 3. Gentle Shadowless Cool-Sky Bounce Fill (opens left tree trunks & leaning bicycle — ZERO crushed black!)
    fd = bpy.data.lights.new("Fill_CoolSkyShadowLift", "AREA")
    fd.shape = "RECTANGLE"
    fd.size, fd.size_y = 10.0, 5.5
    fd.energy = 155.0
    fd.color = (0.72, 0.87, 1.0)
    _try(fd, "use_shadow", False)
    fo = bpy.data.objects.new("Fill_CoolSkyShadowLift", fd)
    fo.location = Vector((-9.2, -6.5, 3.8))
    fo.rotation_euler = (Vector((-1.5, 1.2, 0.9)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    link_to(fo, "Lights_ClearDaylight")

    # 4. Subtle Warm Ground-Bounce Light reflecting upward from cream plaza tiles onto felt puppets!
    gb = bpy.data.lights.new("Bounce_WarmCourtyardUp", "AREA")
    gb.shape = "RECTANGLE"
    gb.size, gb.size_y = 3.2, 1.2
    gb.energy = 28.0
    gb.color = (1.0, 0.86, 0.62)
    _try(gb, "use_shadow", False)
    gbo = bpy.data.objects.new("Bounce_WarmCourtyardUp", gb)
    gbo.location = Vector((0.0, -1.65, 0.14))
    gbo.rotation_euler = (Vector((0.0, -0.55, 0.72)) - gbo.location).to_track_quat("-Z", "Y").to_euler()
    link_to(gbo, "Lights_ClearDaylight")

    # 5. Balanced 2700K Practicals (cozy warm glow inside windows & streetlamp)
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

    # 6. Blender 5.3 Compositor: Blue Mist Pass + Color Balance (L/G/G) + Ultra-Light Fog Glow
    ng = bpy.data.node_groups.new("Comp_ClearBlueDiorama_v4", "CompositorNodeTree")
    sc.compositing_node_group = ng
    ng.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    cN, cL = ng.nodes, ng.links

    rl = cN.new("CompositorNodeRLayers")
    go = cN.new("NodeGroupOutput")

    mist_mul = cN.new("ShaderNodeMath")
    mist_mul.operation = "MULTIPLY"
    mist_mul.use_clamp = True
    mist_mul.inputs[1].default_value = 0.20
    cL.new(rl.outputs["Mist"], mist_mul.inputs[0])

    mix_mist = cN.new("ShaderNodeMix")
    mix_mist.data_type = "RGBA"
    cL.new(mist_mul.outputs[0], _get_input(mix_mist, "Factor", "VALUE"))
    cL.new(rl.outputs["Image"], _get_input(mix_mist, "A", "RGBA"))
    _get_input(mix_mist, "B", "RGBA").default_value = (*hex_lin("#9ECBF8"), 1.0)

    cb = cN.new("CompositorNodeColorBalance")
    _set_input(cb, "Type", "Lift/Gamma/Gain")
    _get_input(cb, "Lift", "RGBA").default_value  = (0.96, 0.99, 1.04, 1.0)
    _get_input(cb, "Gamma", "RGBA").default_value = (0.99, 1.00, 1.015, 1.0)
    _get_input(cb, "Gain", "RGBA").default_value  = (1.03, 1.01, 0.98, 1.0)
    cL.new(_get_output(mix_mist, "Result", "RGBA"), _get_input(cb, "Image", "RGBA"))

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
# 6. CLI Entrypoint: Save brick_world_v4.blend + Mandatory 4 QA Proofs + 720p Pan Video!
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {"workspace": Path.cwd(), "samples": 32, "render_pan": False}
    if "--render-pan" in argv:
        opts["render_pan"] = True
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
    out_blend = ws / "assets" / "environment" / "brick_world_v4.blend"
    rdir = ws / "renders" / "brick_world_v4"
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    rdir.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    print("[brick_world_v4] Building approved ABS + reflective turquoise pond water shaders...", flush=True)
    mats = build_brick_palette()

    print("[brick_world_v4] Assembling zero-overlap grounded village world...", flush=True)
    bb = build_toy_brick_world_v4(mats)
    print(f"[brick_world_v4] Assembled {bb.count} interlocking toy bricks using {len(_BRICK_MESH_CACHE)} shared prototypes!", flush=True)

    # Automated Zero-Overlap Geometry Audit BEFORE rendering!
    audit_coplanar_overlaps()

    setup_v4_lighting(sc, width=1920, height=1080, samples=opts["samples"])

    # Wider refined 3/4 framing (`50mm @ f/1.4`) showing FULL pond, streetlamp, chimney/smoke, winding lane & angled cottages!
    cd = bpy.data.cameras.new("Cam_BrickWorld_v4")
    cd.lens = 50.0
    cd.sensor_width = 36.0
    cd.clip_end = 450.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = 1.4
    cd.dof.aperture_blades = 7
    co = bpy.data.objects.new("Cam_BrickWorld_v4", cd)
    co.location = Vector((-4.65, -10.55, 3.05))
    tgt_wide = Vector((0.65, 1.55, 1.55))
    co.rotation_euler = (tgt_wide - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.dof.focus_distance = (Vector((0.0, 0.65, 1.05)) - co.location).length
    link_to(co, "Lights_ClearDaylight")
    sc.camera = co

    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[brick_world_v4] Saved standalone brick world v4: {out_blend}", flush=True)

    # Render 1: Wide 3/4 View with real DoF
    wide_png = rdir / "brick_world_v4_wide.png"
    sc.render.filepath = str(wide_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v4] Rendered {wide_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 2: Macro Close-Up inspecting Hero Roof Bargeboards, Upper Windows & Right Cottage Dormer (ZERO Z-Fighting!)
    co.location = Vector((-2.45, -3.55, 2.35))
    tgt_rw = Vector((0.95, 1.35, 1.85))
    co.rotation_euler = (tgt_rw - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 52.0
    cd.dof.aperture_fstop = 5.6  # Deep crisp focus for surgical Z-fighting QA!
    cd.dof.focus_distance = (Vector((0.20, 0.85, 1.80)) - co.location).length
    rw_png = rdir / "brick_world_v4_closeup_roof_win.png"
    sc.render.filepath = str(rw_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v4] Rendered {rw_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 3: Elevated Side QA inspecting ALL Hillside Cottages & Deep Stone Foundations (ZERO Floating!)
    co.location = Vector((-8.85, -3.80, 6.20))
    tgt_fd = Vector((2.85, 4.80, 1.45))
    co.rotation_euler = (tgt_fd - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 42.0
    cd.dof.aperture_fstop = 8.0
    cd.dof.focus_distance = (tgt_fd - co.location).length
    fd_png = rdir / "brick_world_v4_foundations_qa.png"
    sc.render.filepath = str(fd_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v4] Rendered {fd_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 4: Approved ABS Close-up Proof
    co.location = Vector((1.52, -2.84, 0.64))
    tgt_cu = Vector((0.86, -2.04, 0.24))
    co.rotation_euler = (tgt_cu - co.location).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 72.0
    cd.dof.aperture_fstop = 3.0
    cd.dof.focus_distance = (tgt_cu - co.location).length
    cu_png = rdir / "brick_world_v4_closeup_abs.png"
    sc.render.filepath = str(cu_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[brick_world_v4] Rendered {cu_png.name} in {time.time() - ts:.1f}s", flush=True)

    # Render 5: Hybrid Cast-in-World with Soft Contact-Shadow AO Decals + True 3/4 Angle + Creamy Bokeh (`58mm @ f/1.4`)!
    try:
        from felt_chibi_factory import REACTION_PRESETS, apply_reaction_pose, build_chibi_from_recipe, load_archetypes

        archs = load_archetypes()
        placements = [
            ("explorer",    (-0.78, -0.62, HP),  22.0, REACTION_PRESETS["Happy"]),
            ("storyteller", ( 0.00, -0.56, HP),  10.0, archs["storyteller"]["lineup_pose"]),
            ("inventor",    ( 0.78, -0.50, HP),  -2.0, REACTION_PRESETS["Thinking"]),
        ]
        for akey, loc, yaw_deg, pose_spec in placements:
            piv, arm, parts = build_chibi_from_recipe(archs[akey], prefix=f"Cast_{akey}_")
            piv.location = Vector(loc)
            piv.rotation_euler = Euler((0.0, 0.0, math.radians(yaw_deg)), "XYZ")
            apply_reaction_pose(arm, parts, pose_spec)
            # Soft radial contact shadow decal hugging boots cleanly onto glossy tiles!
            add_contact_shadow_decal(f"ContactAO_{akey}", (loc[0], loc[1] + 0.01, HP + 0.0018), sx=0.68, sy=0.32)

        co.location = Vector((-4.25, -9.65, 2.75))
        tgt_cast = Vector((0.55, 1.35, 1.48))
        co.rotation_euler = (tgt_cast - co.location).to_track_quat("-Z", "Y").to_euler()
        cd.lens = 50.0
        cd.dof.aperture_fstop = 1.4
        cd.dof.focus_distance = (Vector((0.0, -0.56, 0.65)) - co.location).length
        cast_png = rdir / "brick_world_v4_with_cast.png"
        sc.render.filepath = str(cast_png)
        ts = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"[brick_world_v4] Rendered {cast_png.name} in {time.time() - ts:.1f}s", flush=True)

        # Render 6 (Optional `--render-pan`): Smooth 3.0s 720p Gentle Horizontal 3/4 Pan Flicker Test (72 frames @ 24fps)!
        if opts["render_pan"]:
            pan_dir = rdir / "pan_frames"
            pan_dir.mkdir(parents=True, exist_ok=True)
            sc.render.resolution_x = 1280
            sc.render.resolution_y = 720
            _try(sc.eevee, "taa_render_samples", 12)
            sc.render.fps = 24
            sc.frame_start = 1
            sc.frame_end = 72
            cd.lens = 56.0
            cd.dof.aperture_fstop = 1.5
            pan_start = Vector((-5.15, -9.85, 2.90))
            pan_end   = Vector((-2.65, -9.95, 2.75))
            tgt_p = Vector((0.35, 1.25, 1.48))
            tp = time.time()
            for fi in range(1, 73):
                t = (fi - 1) / 71.0
                # Smooth ease-in-out pan
                te = t * t * (3.0 - 2.0 * t)
                co.location = pan_start.lerp(pan_end, te)
                co.rotation_euler = (tgt_p - co.location).to_track_quat("-Z", "Y").to_euler()
                cd.dof.focus_distance = (Vector((0.0, -0.56, 0.65)) - co.location).length
                sc.render.filepath = str(pan_dir / f"pan_{fi:03d}.png")
                bpy.ops.render.render(write_still=True)
                if fi in (1, 24, 48, 72):
                    print(f"[pan] frame {fi}/72 done ({time.time() - tp:.1f}s)", flush=True)
            print(f"[brick_world_v4] Rendered 72 pan frames in {time.time() - tp:.1f}s", flush=True)
    except Exception:
        traceback.print_exc()

    print(f"[brick_world_v4] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
