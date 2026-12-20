"""build_master_puppet.py: Studio-Grade Layered Felt & Cardstock Master Character Template Builder.

Generates a standalone, modular, rigged, Shape-Keyed 3D character `.blend` asset
plus a 4-angle 1080x1080 Daylight Diorama Look-Dev verification turntable in Blender 5.2/5.3
using BLENDER_EEVEE (Raytracing + Fast GI/GTAO + Contact Shadows) and AgX Color Management.

Usage (headless Blender):
    blender -b --factory-startup --python build_master_puppet.py -- \
        --workspace <dir> \
        --out-blend assets/characters/master_puppet_v1.blend \
        --turntable-dir assets/characters/turntable_v1 \
        [--samples 48] [--skip-render]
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
# 0. Safe Blender 5.2 / 5.3 Helpers & Modular Collection Routing
# =============================================================================

MODULAR_COLLECTIONS = (
    "Body_Base",
    "Face_Rig",
    "Hair_Slots",
    "Hat_Slots",
    "Outfit_Upper",
    "Outfit_Lower",
    "Accessories_Backpack",
    "Rig_System",
    "LookDev_Studio",
)


def _try(obj, attr, val):
    try:
        setattr(obj, attr, val)
        return True
    except Exception:
        return False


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


def hex_to_linear_rgb(h: str):
    h = h.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))

    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (to_lin(r), to_lin(g), to_lin(b))


def setup_collections(sc):
    cols = {}
    for name in MODULAR_COLLECTIONS:
        c = bpy.data.collections.new(name)
        sc.collection.children.link(c)
        cols[name] = c
    return cols


def link_exclusively(obj, col_name: str):
    col = bpy.data.collections[col_name]
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(mesh_obj):
    if mesh_obj.type != "MESH":
        return
    for p in mesh_obj.data.polygons:
        p.use_smooth = True


def add_subsurf(obj, levels=2, render_levels=2):
    mod = obj.modifiers.new("Subsurf", "SUBSURF")
    mod.levels = levels
    mod.render_levels = render_levels
    return mod


def add_solidify_bevel(obj, thickness=0.010, offset=1.0, bevel_w=0.0028, bevel_seg=2, mat_rim_idx=1):
    sol = obj.modifiers.new("Solidify", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = offset
    sol.use_rim = True
    sol.use_even_offset = True
    sol.material_offset = 0
    if len(obj.data.materials) > mat_rim_idx:
        sol.material_offset_rim = mat_rim_idx
    if bevel_w > 0:
        bv = obj.modifiers.new("Bevel", "BEVEL")
        bv.width = bevel_w
        bv.segments = bevel_seg
        bv.limit_method = "ANGLE"
        bv.angle_limit = math.radians(32.0)
        bv.harden_normals = False
    return sol


# =============================================================================
# 1. Procedural Materials (Modern Blender 4.x / 5.2+ Principled BSDF Sockets)
# =============================================================================

def _ensure_nodes(datablock):
    """Access node_tree cleanly across Blender 4.x / 5.2 / 5.3 without Blender 6 deprecation warnings."""
    if getattr(datablock, "node_tree", None) is None:
        datablock.use_nodes = True
    return datablock.node_tree


def make_felt_material(
    name: str,
    hex_color: str,
    roughness: float = 0.91,
    sheen_weight: float = 0.85,
    sheen_roughness: float = 0.52,
    ao_strength: float = 0.64,
    ao_distance: float = 0.15,
    bump_strength: float = 0.46,
):
    """M_Felt: Balanced warm wool-felt with dual-scale Noise/Voronoi fiber bump, high Sheen & baked AO depth."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    base_rgb = hex_to_linear_rgb(hex_color)
    # Slightly darker, warmer crevice color for AO shadow richness
    crevice_rgb = (base_rgb[0] * 0.30, base_rgb[1] * 0.27, base_rgb[2] * 0.25)
    # Soft warm-tinted lighter sheen for tactile wool halo
    sheen_rgb = (
        min(1.0, base_rgb[0] * 0.55 + 0.42),
        min(1.0, base_rgb[1] * 0.55 + 0.40),
        min(1.0, base_rgb[2] * 0.55 + 0.36),
    )

    tc = N.new("ShaderNodeTexCoord")

    # Color variation noise (subtle organic dye mottling so felt never looks flat plastic)
    n_col = N.new("ShaderNodeTexNoise")
    n_col.inputs["Scale"].default_value = 26.0
    n_col.inputs["Detail"].default_value = 8.0
    n_col.inputs["Roughness"].default_value = 0.72
    L.new(tc.outputs["Object"], n_col.inputs["Vector"])

    col_ramp = N.new("ShaderNodeValToRGB")
    col_ramp.color_ramp.elements[0].position = 0.25
    col_ramp.color_ramp.elements[0].color = (base_rgb[0] * 0.86, base_rgb[1] * 0.86, base_rgb[2] * 0.86, 1.0)
    col_ramp.color_ramp.elements[1].position = 0.78
    col_ramp.color_ramp.elements[1].color = (min(1.0, base_rgb[0] * 1.12), min(1.0, base_rgb[1] * 1.12), min(1.0, base_rgb[2] * 1.10), 1.0)
    L.new(n_col.outputs["Fac"], col_ramp.inputs["Fac"])

    # Ambient Occlusion mixed into Base Color to carve layered crevices
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = ao_distance
    L.new(col_ramp.outputs["Color"], ao.inputs["Color"])

    ao_ramp = N.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.15
    ao_ramp.color_ramp.elements[0].color = (*crevice_rgb, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.88
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_strength
    L.new(col_ramp.outputs["Color"], ao_mul.inputs["A"])
    L.new(ao_ramp.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    # Dual-scale Wool/Felt Procedural Bump (fine fiber Noise + medium wool tuft Voronoi)
    map_fine = N.new("ShaderNodeMapping")
    map_fine.inputs["Scale"].default_value = (1.0, 1.0, 1.65)
    L.new(tc.outputs["Object"], map_fine.inputs["Vector"])

    n_fiber = N.new("ShaderNodeTexNoise")
    n_fiber.inputs["Scale"].default_value = 155.0
    n_fiber.inputs["Detail"].default_value = 10.0
    n_fiber.inputs["Roughness"].default_value = 0.78
    n_fiber.inputs["Distortion"].default_value = 0.55
    L.new(map_fine.outputs["Vector"], n_fiber.inputs["Vector"])

    vor = N.new("ShaderNodeTexVoronoi")
    vor.feature = "F1"
    vor.inputs["Scale"].default_value = 52.0
    L.new(tc.outputs["Object"], vor.inputs["Vector"])

    mix_h = N.new("ShaderNodeMath")
    mix_h.operation = "MULTIPLY_ADD"
    mix_h.inputs[1].default_value = 0.68
    L.new(n_fiber.outputs["Fac"], mix_h.inputs[0])

    vor_w = N.new("ShaderNodeMath")
    vor_w.operation = "MULTIPLY"
    vor_w.inputs[1].default_value = 0.32
    L.new(vor.outputs["Distance"], vor_w.inputs[0])
    L.new(vor_w.outputs[0], mix_h.inputs[2])

    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.0045
    L.new(mix_h.outputs[0], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    # Subtle Roughness breakup in 0.85 - 0.95 range
    r_map = N.new("ShaderNodeMapRange")
    r_map.inputs["From Min"].default_value = 0.0
    r_map.inputs["From Max"].default_value = 1.0
    r_map.inputs["To Min"].default_value = max(0.85, roughness - 0.04)
    r_map.inputs["To Max"].default_value = min(0.96, roughness + 0.04)
    L.new(n_col.outputs["Fac"], r_map.inputs["Value"])
    L.new(r_map.outputs["Result"], bsdf.inputs["Roughness"])

    _set_input(bsdf, "Metallic", 0.0)
    _set_input(bsdf, "Specular IOR Level", 0.22)
    _set_input(bsdf, "Diffuse Roughness", 0.75)
    _set_input(bsdf, "Sheen Weight", sheen_weight)
    _set_input(bsdf, "Sheen Roughness", sheen_roughness)
    _set_input(bsdf, "Sheen Tint", (*sheen_rgb, 1.0))
    _set_input(bsdf, "Coat Weight", 0.0)
    return mat


def make_cardstock_material(
    name: str,
    hex_color: str,
    roughness: float = 0.84,
    subsurface: float = 0.05,
    edge_lighten: float = 0.14,
    bump_strength: float = 0.22,
    ao_strength: float = 0.48,
):
    """M_Cardstock: Tactile matte craft cardstock / paper-skin with fine fiber micro-bump and lighter beveled edges."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    base_rgb = hex_to_linear_rgb(hex_color)
    light_edge = (
        min(1.0, base_rgb[0] + edge_lighten * (1.0 - base_rgb[0])),
        min(1.0, base_rgb[1] + edge_lighten * (1.0 - base_rgb[1])),
        min(1.0, base_rgb[2] + edge_lighten * (1.0 - base_rgb[2])),
    )
    crevice_rgb = (base_rgb[0] * 0.45, base_rgb[1] * 0.38, base_rgb[2] * 0.34)

    tc = N.new("ShaderNodeTexCoord")

    # Paper fiber fine grain + subtle paper speckle
    n_grain = N.new("ShaderNodeTexNoise")
    n_grain.inputs["Scale"].default_value = 210.0
    n_grain.inputs["Detail"].default_value = 9.0
    n_grain.inputs["Roughness"].default_value = 0.72
    L.new(tc.outputs["Object"], n_grain.inputs["Vector"])

    n_fleck = N.new("ShaderNodeTexNoise")
    n_fleck.inputs["Scale"].default_value = 65.0
    n_fleck.inputs["Detail"].default_value = 4.0
    L.new(tc.outputs["Object"], n_fleck.inputs["Vector"])

    col_var = N.new("ShaderNodeMix")
    col_var.data_type = "RGBA"
    col_var.inputs["Factor"].default_value = 0.08
    col_var.inputs["A"].default_value = (*base_rgb, 1.0)
    col_var.inputs["B"].default_value = (base_rgb[0] * 0.88, base_rgb[1] * 0.85, base_rgb[2] * 0.80, 1.0)
    L.new(n_fleck.outputs["Fac"], col_var.inputs["Factor"])

    # Slight edge brightening via Fresnel/Pointiness blend so beveled paper edges catch light gently
    geom = N.new("ShaderNodeNewGeometry")
    p_ramp = N.new("ShaderNodeValToRGB")
    p_ramp.color_ramp.elements[0].position = 0.51
    p_ramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    p_ramp.color_ramp.elements[1].position = 0.62
    p_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(geom.outputs["Pointiness"], p_ramp.inputs["Fac"])

    edge_mix = N.new("ShaderNodeMix")
    edge_mix.data_type = "RGBA"
    L.new(p_ramp.outputs["Color"], edge_mix.inputs["Factor"])
    L.new(col_var.outputs["Result"], edge_mix.inputs["A"])
    edge_mix.inputs["B"].default_value = (*light_edge, 1.0)

    # AO darkening in crevices (under bangs, nose, ears, neck)
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.11
    ao_ramp = N.new("ShaderNodeValToRGB")
    ao_ramp.color_ramp.elements[0].position = 0.18
    ao_ramp.color_ramp.elements[0].color = (*crevice_rgb, 1.0)
    ao_ramp.color_ramp.elements[1].position = 0.85
    ao_ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_ramp.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_strength
    L.new(edge_mix.outputs["Result"], ao_mul.inputs["A"])
    L.new(ao_ramp.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.0022
    L.new(n_grain.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", roughness)
    _set_input(bsdf, "Metallic", 0.0)
    _set_input(bsdf, "Specular IOR Level", 0.30)
    _set_input(bsdf, "Subsurface Weight", subsurface)
    _set_input(bsdf, "Subsurface Scale", 0.012)
    _set_input(bsdf, "Subsurface Radius", (1.0, 0.42, 0.25))
    _set_input(bsdf, "Sheen Weight", 0.22)
    _set_input(bsdf, "Sheen Roughness", 0.65)
    return mat


def make_eye_materials():
    """M_EyeGloss suite: Wet glossy studio eyes (Sclera, procedural radial Iris, jet Pupil) with Coat Weight = 1.0."""
    # 1. Sclera (warm ivory off-white, wet studio clearcoat)
    m_sclera = bpy.data.materials.new("M_EyeGloss_Sclera")
    nt = m_sclera.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*hex_to_linear_rgb("#F4EFE6"), 1.0)
    _set_input(bsdf, "Roughness", 0.05)
    _set_input(bsdf, "IOR", 1.48)
    _set_input(bsdf, "Specular IOR Level", 0.72)
    _set_input(bsdf, "Coat Weight", 1.0)
    _set_input(bsdf, "Coat Roughness", 0.015)
    _set_input(bsdf, "Coat IOR", 1.52)
    _set_input(bsdf, "Subsurface Weight", 0.06)
    _set_input(bsdf, "Subsurface Scale", 0.006)

    # 2. Procedural Radial Iris (warm deep teal-slate + golden-hazel inner ring + fibrous streaks + Coat Weight 1.0)
    m_iris = bpy.data.materials.new("M_EyeGloss_Iris")
    nt = m_iris.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Object"], sep.inputs["Vector"])

    # Radial distance in local XZ (eye front pole is along -Y)
    comb_xz = N.new("ShaderNodeCombineXYZ")
    L.new(sep.outputs["X"], comb_xz.inputs["X"])
    L.new(sep.outputs["Z"], comb_xz.inputs["Y"])
    vlen = N.new("ShaderNodeVectorMath")
    vlen.operation = "LENGTH"
    L.new(comb_xz.outputs["Vector"], vlen.inputs[0])

    # Fine iris fibers using stretched radial noise
    n_iris = N.new("ShaderNodeTexNoise")
    n_iris.inputs["Scale"].default_value = 34.0
    n_iris.inputs["Detail"].default_value = 8.0
    n_iris.inputs["Roughness"].default_value = 0.65
    L.new(tc.outputs["Object"], n_iris.inputs["Vector"])

    r_norm = N.new("ShaderNodeMapRange")
    r_norm.inputs["From Min"].default_value = 0.014
    r_norm.inputs["From Max"].default_value = 0.036
    L.new(vlen.outputs["Value"], r_norm.inputs["Value"])

    # Mix radial gradient with noise breakup
    mix_fac = N.new("ShaderNodeMath")
    mix_fac.operation = "ADD"
    L.new(r_norm.outputs["Result"], mix_fac.inputs[0])
    n_scaled = N.new("ShaderNodeMath")
    n_scaled.operation = "MULTIPLY"
    n_scaled.inputs[1].default_value = 0.22
    L.new(n_iris.outputs["Fac"], n_scaled.inputs[0])
    L.new(n_scaled.outputs[0], mix_fac.inputs[1])

    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.12
    ramp.color_ramp.elements[0].color = (*hex_to_linear_rgb("#B57E3A"), 1.0)  # warm amber-gold inner ring
    e_mid = ramp.color_ramp.elements.new(0.45)
    e_mid.color = (*hex_to_linear_rgb("#2C6E75"), 1.0)  # rich studio teal
    ramp.color_ramp.elements[-1].position = 0.90
    ramp.color_ramp.elements[-1].color = (*hex_to_linear_rgb("#142C36"), 1.0)  # crisp dark limbal ring
    L.new(mix_fac.outputs[0], ramp.inputs["Fac"])
    L.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])

    _set_input(bsdf, "Roughness", 0.035)
    _set_input(bsdf, "IOR", 1.50)
    _set_input(bsdf, "Specular IOR Level", 0.85)
    _set_input(bsdf, "Coat Weight", 1.0)
    _set_input(bsdf, "Coat Roughness", 0.012)
    _set_input(bsdf, "Coat IOR", 1.54)

    # 3. Deep Wet Pupil
    m_pupil = bpy.data.materials.new("M_EyeGloss_Pupil")
    nt = m_pupil.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*hex_to_linear_rgb("#0A090E"), 1.0)
    _set_input(bsdf, "Roughness", 0.025)
    _set_input(bsdf, "Specular IOR Level", 0.90)
    _set_input(bsdf, "Coat Weight", 1.0)
    _set_input(bsdf, "Coat Roughness", 0.010)
    _set_input(bsdf, "Coat IOR", 1.54)

    # 4. Separate Wet Cornea Gloss Reference Material (for subtle studio glint if needed)
    m_gloss = bpy.data.materials.new("M_EyeGloss")
    nt = m_gloss.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
    _set_input(bsdf, "Roughness", 0.015)
    _set_input(bsdf, "IOR", 1.48)
    _set_input(bsdf, "Transmission Weight", 0.96)
    _set_input(bsdf, "Coat Weight", 1.0)
    _set_input(bsdf, "Coat Roughness", 0.01)

    return {
        "sclera": m_sclera,
        "iris": m_iris,
        "pupil": m_pupil,
        "cornea": m_gloss,
    }


def make_metal_craft_material(name: str = "M_MetalCraft", hex_color: str = "#B6884A", roughness: float = 0.34):
    """M_MetalCraft: Warm brushed matte brass/copper for craft joints, springs, buttons & buckles."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = _ensure_nodes(mat)
    N, L = nt.nodes, nt.links
    N.clear()

    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    base_rgb = hex_to_linear_rgb(hex_color)
    tc = N.new("ShaderNodeTexCoord")

    n_brush = N.new("ShaderNodeTexNoise")
    n_brush.inputs["Scale"].default_value = 95.0
    n_brush.inputs["Detail"].default_value = 7.0
    n_brush.inputs["Roughness"].default_value = 0.65
    L.new(tc.outputs["Object"], n_brush.inputs["Vector"])

    # AO patina darkening in grooves
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 12
    ao.inputs["Distance"].default_value = 0.06
    ao_mix = N.new("ShaderNodeMix")
    ao_mix.data_type = "RGBA"
    ao_mix.inputs["A"].default_value = (base_rgb[0] * 0.42, base_rgb[1] * 0.36, base_rgb[2] * 0.25, 1.0)
    ao_mix.inputs["B"].default_value = (*base_rgb, 1.0)
    L.new(ao.outputs["AO"], ao_mix.inputs["Factor"])
    L.new(ao_mix.outputs["Result"], bsdf.inputs["Base Color"])

    r_map = N.new("ShaderNodeMapRange")
    r_map.inputs["To Min"].default_value = max(0.24, roughness - 0.08)
    r_map.inputs["To Max"].default_value = min(0.50, roughness + 0.08)
    L.new(n_brush.outputs["Fac"], r_map.inputs["Value"])
    L.new(r_map.outputs["Result"], bsdf.inputs["Roughness"])

    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.0015
    L.new(n_brush.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Metallic", 0.90)
    _set_input(bsdf, "Coat Weight", 0.15)
    _set_input(bsdf, "Coat Roughness", 0.25)
    return mat


def make_wood_craft_material(name: str = "M_WoodCraft", hex_color: str = "#6B4A31"):
    """Turned warm walnut craft wood for inner joint dowels / shoe details."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    out = N.new("ShaderNodeOutputMaterial")
    bsdf = N.new("ShaderNodeBsdfPrincipled")
    L.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    rgb = hex_to_linear_rgb(hex_color)
    tc = N.new("ShaderNodeTexCoord")
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.5, 1.5, 10.0)
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 18.0
    ns.inputs["Detail"].default_value = 6.0
    L.new(mp.outputs["Vector"], ns.inputs["Vector"])

    mx = N.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.inputs["A"].default_value = (rgb[0] * 0.72, rgb[1] * 0.70, rgb[2] * 0.68, 1.0)
    mx.inputs["B"].default_value = (*rgb, 1.0)
    L.new(ns.outputs["Fac"], mx.inputs["Factor"])
    L.new(mx.outputs["Result"], bsdf.inputs["Base Color"])

    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.002
    L.new(ns.outputs["Fac"], bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", 0.56)
    _set_input(bsdf, "Coat Weight", 0.18)
    _set_input(bsdf, "Coat Roughness", 0.35)
    return mat


def build_material_library():
    """Cohesive, rich earthy Look-Dev material palette (Olive, Mustard, Warm Burgundy, Earthy Leather, Craft Paper)."""
    eyes = make_eye_materials()
    return {
        # Cardstock & Paper-Skin (with subtly warmer eyelid crease shade & lighter bevel rim)
        "skin": make_cardstock_material("M_Cardstock_Skin", "#DFB594", roughness=0.83, subsurface=0.06, edge_lighten=0.11, bump_strength=0.19, ao_strength=0.46),
        "eyelid": make_cardstock_material("M_Cardstock_Eyelid", "#D4A383", roughness=0.84, subsurface=0.05, edge_lighten=0.12, bump_strength=0.18, ao_strength=0.52),
        "lash": make_felt_material("M_Felt_LashDark", "#2A1B16", roughness=0.88, sheen_weight=0.45, ao_strength=0.40, bump_strength=0.20),
        "nose": make_cardstock_material("M_Cardstock_Nose", "#D38C72", roughness=0.84, subsurface=0.06, edge_lighten=0.13, bump_strength=0.20, ao_strength=0.45),
        "card_edge": make_cardstock_material("M_Cardstock_Edge", "#EAE0CC", roughness=0.86, subsurface=0.02, edge_lighten=0.08, bump_strength=0.22, ao_strength=0.32),
        "paper_map": make_cardstock_material("M_Cardstock_Scroll", "#E4D6BA", roughness=0.86, subsurface=0.03, edge_lighten=0.10, bump_strength=0.24),
        # Felt & Fabrics (deep balanced studio-grade earthy tones — olive, golden mustard, warm burgundy, slate-earth)
        "coat_olive": make_felt_material("M_Felt_CoatOlive", "#405134", roughness=0.92, sheen_weight=0.86, ao_strength=0.66, bump_strength=0.48),
        "coat_edge": make_felt_material("M_Felt_CoatEdge", "#586A4A", roughness=0.90, sheen_weight=0.82, ao_strength=0.38, bump_strength=0.36),
        "shirt_oat": make_felt_material("M_Felt_ShirtOat", "#D8CCB6", roughness=0.88, sheen_weight=0.72, ao_strength=0.55, bump_strength=0.28),
        "scarf_mustard": make_felt_material("M_Felt_ScarfMustard", "#BC8225", roughness=0.92, sheen_weight=0.88, ao_strength=0.64, bump_strength=0.48),
        "scarf_edge": make_felt_material("M_Felt_ScarfEdge", "#D29E44", roughness=0.90, sheen_weight=0.84, ao_strength=0.35, bump_strength=0.34),
        "burgundy": make_felt_material("M_Felt_Burgundy", "#692227", roughness=0.92, sheen_weight=0.86, ao_strength=0.64, bump_strength=0.46),
        "burgundy_edge": make_felt_material("M_Felt_BurgundyEdge", "#85383D", roughness=0.89, sheen_weight=0.80, ao_strength=0.35, bump_strength=0.32),
        "pants_earth": make_felt_material("M_Felt_PantsEarth", "#3A3631", roughness=0.91, sheen_weight=0.78, ao_strength=0.60, bump_strength=0.40),
        "hair_espresso": make_felt_material("M_Felt_HairEspresso", "#291A13", roughness=0.89, sheen_weight=0.72, ao_strength=0.64, bump_strength=0.42),
        "hair_edge": make_felt_material("M_Felt_HairEdge", "#442D22", roughness=0.87, sheen_weight=0.70, ao_strength=0.34, bump_strength=0.30),
        "cheek_rose": make_felt_material("M_Felt_CheekRose", "#CF7262", roughness=0.92, sheen_weight=0.78, ao_strength=0.32, bump_strength=0.30),
        "mouth_dark": make_felt_material("M_Felt_MouthDark", "#3A181F", roughness=0.93, sheen_weight=0.35, ao_strength=0.45, bump_strength=0.22),
        "leather_brown": make_felt_material("M_Felt_LeatherBrown", "#4E2F1E", roughness=0.70, sheen_weight=0.32, ao_strength=0.58, bump_strength=0.32),
        "shoe_sole": make_felt_material("M_Craft_SoleCrepe", "#29211D", roughness=0.84, sheen_weight=0.18, ao_strength=0.48, bump_strength=0.38),
        "thread_cream": make_felt_material("M_Felt_ThreadCream", "#ECE1C8", roughness=0.86, sheen_weight=0.80, ao_strength=0.38, bump_strength=0.24),
        # Eyes & Metal/Wood Craft
        "eye_sclera": eyes["sclera"],
        "eye_iris": eyes["iris"],
        "eye_pupil": eyes["pupil"],
        "eye_gloss": eyes["cornea"],
        "metal_brass": make_metal_craft_material("M_MetalCraft", "#B48342", roughness=0.32),
        "wood_craft": make_wood_craft_material("M_WoodCraft", "#5E3F27"),
    }


# =============================================================================
# 2. Parametric Geometry Helpers (3D Lofting, Coiled Springs, Real 3D Stitches)
# =============================================================================

HEAD_CZ = 1.210  # Chin ~0.930, Crown ~1.490 -> Head height 0.560m, Total height ~1.49m (ratio 1:2.66)


def head_surface_point(theta: float, phi: float) -> Vector:
    """Analytical 3D stylized plump storybook head surface (theta: azimuth, 0=-Y front; phi: elevation [-pi/2..pi/2])."""
    cp = math.cos(phi)
    sp = math.sin(phi)
    st = math.sin(theta)
    ct = math.cos(theta)

    # Soft chubby lower cheeks, gentle forehead taper, rounded chin
    cheek_bulge = 0.022 * math.exp(-((phi + 0.24) / 0.42) ** 2) * (0.45 + 0.55 * (st ** 2))
    chin_taper = 1.0 - 0.14 * max(0.0, -sp - 0.35) ** 1.4
    brow_full = 0.008 * math.exp(-((phi - 0.30) / 0.35) ** 2) * max(0.0, ct)

    rx = (0.278 + cheek_bulge) * chin_taper
    ry = (0.240 + brow_full) * (1.0 - 0.06 * max(0.0, -sp - 0.5))
    rz = 0.278

    x = rx * cp * st
    y = -ry * cp * ct  # -Y faces forward
    z = HEAD_CZ + rz * sp

    # Gentle deeper eye socket depressions on front face so 3D eyeballs & eyelids nest naturally (zero bug-eye in side view!)
    for sx in (-1.0, 1.0):
        ex, ez = sx * 0.095, HEAD_CZ + 0.014
        d2 = ((x - ex) / 0.072) ** 2 + ((z - ez) / 0.068) ** 2
        if y < -0.10 and d2 < 1.55:
            indent = 0.028 * math.exp(-d2 * 1.35)
            y += indent

    # Subtle lower face chin softness
    return Vector((x, y, z))


def head_surface_normal(theta: float, phi: float) -> Vector:
    eps = 0.012
    p = head_surface_point(theta, phi)
    pt = head_surface_point(theta + eps, phi)
    pp = head_surface_point(theta, min(math.pi * 0.495, phi + eps))
    n = (pt - p).cross(pp - p)
    if n.length < 1e-6:
        return Vector((0, -1, 0))
    n.normalize()
    # Ensure outward pointing relative to head center
    if n.dot(p - Vector((0.0, 0.0, HEAD_CZ))) < 0:
        n = -n
    return n


def coat_surface_point(z: float, theta: float, radial_pad: float = 0.0) -> Vector:
    """Analytical 3D open felt coat bell-surface (theta=0 is -Y front center, theta=pi is +Y back)."""
    z0, z1 = 0.435, 0.855
    t = max(0.0, min(1.0, (z - z0) / (z1 - z0)))
    # Charming subtle A-line coat flare at hem tapering neatly into shoulders
    rx = 0.228 - 0.056 * (t ** 1.15) + 0.010 * math.sin(math.pi * t) + radial_pad
    ry = 0.164 - 0.036 * (t ** 1.15) + 0.008 * math.sin(math.pi * t) + radial_pad
    # Slight chest/back fullness
    x = rx * math.sin(theta)
    y = -ry * math.cos(theta)
    return Vector((x, y, z))


def coat_open_half_angle(z: float) -> float:
    """Half-angle (radians) of the tailored open front coat gap (wider V at collar, neat narrow reveal at hem)."""
    z0, z1 = 0.435, 0.855
    t = max(0.0, min(1.0, (z - z0) / (z1 - z0)))
    return math.radians(15.0 + 16.0 * (t ** 1.8))


def coat_surface_normal(z: float, theta: float) -> Vector:
    p = coat_surface_point(z, theta)
    pt = coat_surface_point(z, theta + 0.02)
    pz = coat_surface_point(min(0.855, z + 0.01), theta)
    n = (pt - p).cross(pz - p)
    if n.length < 1e-6:
        return Vector((math.sin(theta), -math.cos(theta), 0.0)).normalized()
    n.normalize()
    if n.dot(Vector((p.x, p.y, 0.0))) < 0:
        n = -n
    return n


def build_helical_spring(
    name: str,
    p_start: Vector,
    p_end: Vector,
    coil_radius: float,
    wire_radius: float,
    turns: float,
    mat,
    col_name: str,
    steps_per_turn: int = 20,
    tube_sides: int = 8,
):
    """Build a true 3D helical coiled brass craft spring mesh connecting p_start to p_end."""
    axis = p_end - p_start
    length = axis.length
    z_dir = axis.normalized()
    ref = Vector((0, 1, 0)) if abs(z_dir.y) < 0.85 else Vector((1, 0, 0))
    x_dir = ref.cross(z_dir).normalized()
    y_dir = z_dir.cross(x_dir).normalized()

    total_steps = max(16, int(round(turns * steps_per_turn)))
    pts = []
    for i in range(total_steps + 1):
        u = i / total_steps
        ang = u * turns * 2.0 * math.pi
        # Slight end-ring compression so top/bottom coil seats neatly flat
        h = u * length
        pt = p_start + z_dir * h + (x_dir * math.cos(ang) + y_dir * math.sin(ang)) * coil_radius
        pts.append(pt)

    bm = bmesh.new()
    rings = []
    for i, pt in enumerate(pts):
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        # Local cross-section frame
        r_vec = (pt - (p_start + z_dir * (pt - p_start).dot(z_dir)))
        if r_vec.length < 1e-5:
            r_vec = x_dir
        n1 = (r_vec - tan * r_vec.dot(tan)).normalized()
        n2 = tan.cross(n1).normalized()
        ring = []
        for s in range(tube_sides):
            a = 2.0 * math.pi * s / tube_sides
            v = bm.verts.new(pt + (n1 * math.cos(a) + n2 * math.sin(a)) * wire_radius)
            ring.append(v)
        rings.append(ring)

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for s in range(tube_sides):
            sn = (s + 1) % tube_sides
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def build_3d_stitches_along_path(
    name: str,
    samples: list,  # list of (Vector pos, Vector normal)
    mat,
    col_name: str,
    dash_len: float = 0.017,
    gap_len: float = 0.013,
    radius: float = 0.0026,
    arch_height: float = 0.0036,
    dip_depth: float = 0.0018,
):
    """Build TRUE 3D arched sewing-thread dashes that emerge from and dip back into the felt fabric."""
    if len(samples) < 2:
        return None
    # Build cumulative arc-length table
    cum = [0.0]
    for i in range(1, len(samples)):
        cum.append(cum[-1] + (samples[i][0] - samples[i - 1][0]).length)
    total_len = cum[-1]
    if total_len < dash_len:
        return None

    def interp(dist: float):
        dist = max(0.0, min(total_len, dist))
        for i in range(len(cum) - 1):
            if cum[i] <= dist <= cum[i + 1]:
                span = max(1e-6, cum[i + 1] - cum[i])
                f = (dist - cum[i]) / span
                p = samples[i][0].lerp(samples[i + 1][0], f)
                n = samples[i][1].lerp(samples[i + 1][1], f).normalized()
                return p, n
        return samples[-1]

    bm = bmesh.new()
    step = dash_len + gap_len
    d = gap_len * 0.45
    sides = 6
    segs = 5  # arched profile per stitch

    while d + dash_len <= total_len - gap_len * 0.25:
        arc_pts = []
        for k in range(segs + 1):
            u = k / segs
            p, n = interp(d + u * dash_len)
            # Smooth sin arch peaking at center and dipping into felt at stitch entry/exit holes
            lift = math.sin(u * math.pi) * (arch_height + dip_depth) - dip_depth
            arc_pts.append((p + n * lift, n))

        rings = []
        for k, (pt, n_surf) in enumerate(arc_pts):
            if k == 0:
                tan = (arc_pts[1][0] - arc_pts[0][0]).normalized()
            elif k == len(arc_pts) - 1:
                tan = (arc_pts[-1][0] - arc_pts[-2][0]).normalized()
            else:
                tan = (arc_pts[k + 1][0] - arc_pts[k - 1][0]).normalized()
            n1 = (n_surf - tan * n_surf.dot(tan))
            if n1.length < 1e-5:
                n1 = Vector((0, 0, 1)).cross(tan)
            n1.normalize()
            n2 = tan.cross(n1).normalized()
            # Slightly thinner right at thread entry hole
            u = k / segs
            r_loc = radius * (0.78 + 0.28 * math.sin(u * math.pi))
            ring = [
                bm.verts.new(pt + (n1 * math.cos(2 * math.pi * s / sides) + n2 * math.sin(2 * math.pi * s / sides)) * r_loc)
                for s in range(sides)
            ]
            rings.append(ring)

        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for s in range(sides):
                sn = (s + 1) % sides
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
        d += step

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def build_lofted_tube(name: str, rings_pts: list, mat, col_name: str, cap_start=True, cap_end=True, rim_mat=None):
    """Build a smooth closed-ring lofted 3D tube/limb/torso mesh."""
    bm = bmesh.new()
    v_rings = [[bm.verts.new(pt) for pt in ring] for ring in rings_pts]
    n_seg = len(v_rings[0])
    for i in range(len(v_rings) - 1):
        r0, r1 = v_rings[i], v_rings[i + 1]
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
    if cap_start:
        c0 = bm.verts.new(sum((v.co for v in v_rings[0]), Vector()) / n_seg)
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm.faces.new((c0, v_rings[0][sn], v_rings[0][s]))
    if cap_end:
        c1 = bm.verts.new(sum((v.co for v in v_rings[-1]), Vector()) / n_seg)
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm.faces.new((c1, v_rings[-1][s], v_rings[-1][sn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    if rim_mat:
        obj.data.materials.append(rim_mat)
    set_smooth(obj)
    link_exclusively(obj, col_name)
    return obj


def build_craft_button(name: str, pos: Vector, normal: Vector, radius: float, mat_brass, mat_thread, col_name: str):
    """Sculpted 3D brass craft button with recessed dish, 4 thread holes visual dimples, and X-stitch thread."""
    bm = bmesh.new()
    n_seg = 20
    thick = radius * 0.42
    # Outer beveled profile rings along local +Z (aligned to normal)
    profile = [
        (radius * 0.85, -thick * 0.35),
        (radius * 1.00, 0.0),
        (radius * 1.00, thick * 0.55),
        (radius * 0.86, thick * 0.80),
        (radius * 0.66, thick * 0.52),  # recessed dish center
    ]
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * s / n_seg), r * math.sin(2 * math.pi * s / n_seg), z)) for s in range(n_seg)])
    for i in range(len(rings) - 1):
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    btn = bpy.data.objects.new(name, mesh)
    btn.data.materials.append(mat_brass)
    btn.location = pos
    btn.rotation_euler = normal.to_track_quat("Z", "Y").to_euler()
    set_smooth(btn)
    link_exclusively(btn, col_name)

    # Crossed cream X-stitch thread seated in button dish
    bm_t = bmesh.new()
    hr = radius * 0.34
    hz = thick * 0.68
    for p0, p1 in (
        (Vector((-hr, -hr, hz)), Vector((hr, hr, hz))),
        (Vector((-hr, hr, hz)), Vector((hr, -hr, hz))),
    ):
        vec = p1 - p0
        mid = (p0 + p1) * 0.5
        xf = vec.to_track_quat("Z", "Y").to_matrix().to_4x4()
        xf.translation = mid
        bmesh.ops.create_cone(bm_t, cap_ends=True, cap_tris=False, segments=8, radius1=radius * 0.11, radius2=radius * 0.11, depth=vec.length, matrix=xf)
    bmesh.ops.recalc_face_normals(bm_t, faces=bm_t.faces)
    t_mesh = bpy.data.meshes.new(f"{name}_ThreadMesh")
    bm_t.to_mesh(t_mesh)
    bm_t.free()
    thr = bpy.data.objects.new(f"{name}_Thread", t_mesh)
    thr.data.materials.append(mat_thread)
    thr.location = pos
    thr.rotation_euler = btn.rotation_euler
    set_smooth(thr)
    link_exclusively(thr, col_name)
    return btn, thr


# =============================================================================
# 3. Body Base: Sculpted 3D Head, Ears, Nose, Neck, Inner Torso, Sculpted Hands
# =============================================================================

def build_body_base(mats: dict) -> dict:
    parts = {}

    # 3.1 Fully 3D Sculpted Head (smooth subdivided parametric head — NOT a flat disc or octagon)
    bm = bmesh.new()
    n_u, n_v = 40, 26
    rings = []
    # Bottom pole & top pole
    v_bot = bm.verts.new(head_surface_point(0.0, -math.pi * 0.498))
    v_top = bm.verts.new(head_surface_point(0.0, math.pi * 0.498))
    for iv in range(1, n_v):
        phi = -math.pi * 0.47 + (math.pi * 0.94) * (iv / n_v)
        ring = []
        for iu in range(n_u):
            theta = 2.0 * math.pi * iu / n_u
            ring.append(bm.verts.new(head_surface_point(theta, phi)))
        rings.append(ring)

    # Bottom fan
    for iu in range(n_u):
        iun = (iu + 1) % n_u
        bm.faces.new((v_bot, rings[0][iun], rings[0][iu]))
    # Quads
    for iv in range(len(rings) - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        for iu in range(n_u):
            iun = (iu + 1) % n_u
            bm.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))
    # Top fan
    for iu in range(n_u):
        iun = (iu + 1) % n_u
        bm.faces.new((v_top, rings[-1][iu], rings[-1][iun]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    head_mesh = bpy.data.meshes.new("Head_Sculpt_Mesh")
    bm.to_mesh(head_mesh)
    bm.free()
    head = bpy.data.objects.new("Head_Sculpt", head_mesh)
    head.data.materials.append(mats["skin"])
    set_smooth(head)
    add_subsurf(head, levels=1, render_levels=2)
    link_exclusively(head, "Body_Base")
    parts["head"] = head

    # 3.2 Sculpted 3D Ears smoothly seated on both sides of head with inner concha dimple
    parts["ears"] = {}
    for side, sx in (("L", -1.0), ("R", 1.0)):
        bm_e = bmesh.new()
        bmesh.ops.create_uvsphere(bm_e, u_segments=20, v_segments=14, radius=1.0)
        for v in bm_e.verts:
            # Cute rounded organic ear shape: thicker outer rim, gently indented front concha hollow
            x, y, z = v.co.x * 0.058, v.co.y * 0.032, v.co.z * 0.072
            # Slight wider upper ear lobe
            x *= (1.0 + 0.14 * v.co.z)
            # Gentle front hollow facing -Y
            if y < 0.0:
                r_c = math.hypot((x - sx * 0.008) / 0.034, (z + 0.004) / 0.044)
                if r_c < 1.0:
                    y += 0.015 * (1.0 - r_c ** 2)
            v.co = Vector((x, y, z))
        bmesh.ops.recalc_face_normals(bm_e, faces=bm_e.faces)
        emesh = bpy.data.meshes.new(f"Ear_{side}_Mesh")
        bm_e.to_mesh(emesh)
        bm_e.free()
        ear = bpy.data.objects.new(f"Ear_{side}", emesh)
        ear.data.materials.append(mats["skin"])
        # Embedded solidly into head side so zero gap from front, 3/4, or side
        ear.location = Vector((sx * 0.278, 0.018, HEAD_CZ - 0.012))
        ear.rotation_euler = Euler((math.radians(4.0), math.radians(-sx * 8.0), math.radians(-sx * 16.0)))
        set_smooth(ear)
        add_subsurf(ear, 1, 2)
        link_exclusively(ear, "Body_Base")
        parts["ears"][side] = ear

    # 3.3 Small Sculpted Protruding Beveled 3D Nose
    bm_n = bmesh.new()
    bmesh.ops.create_cube(bm_n, size=1.0)
    for v in bm_n.verts:
        # Rounded wedge/button prism: narrower at bridge (+Z), slightly wider soft rounded tip at bottom (-Z)
        w = 0.020 if v.co.z > 0 else 0.030
        d = 0.022 if v.co.z > 0 else 0.044
        y_shift = -0.012 if v.co.z < 0 else 0.0
        v.co = Vector((v.co.x * w * 2.0, v.co.y * d + y_shift, v.co.z * 0.030 * 2.0))
    bmesh.ops.bevel(bm_n, geom=list(bm_n.edges), offset=0.009, segments=3, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm_n, faces=bm_n.faces)
    nmesh = bpy.data.meshes.new("Nose_3D_Mesh")
    bm_n.to_mesh(nmesh)
    bm_n.free()
    nose = bpy.data.objects.new("Nose_3D", nmesh)
    nose.data.materials.append(mats["nose"])
    nose.location = Vector((0.0, -0.238, HEAD_CZ - 0.042))
    set_smooth(nose)
    add_subsurf(nose, 1, 1)
    link_exclusively(nose, "Body_Base")
    parts["nose"] = nose

    # 3.4 Real Sculpted 3D Neck (solidly bridges inside chest Z=0.81 up into inside skull Z=0.98 — ZERO gap!)
    neck_rings = []
    for i in range(9):
        u = i / 8.0
        z = 0.810 + u * 0.180
        # Slight elegant hourglass craft taper + flared base inside shoulders
        r = 0.072 - 0.012 * math.sin(u * math.pi) + 0.014 * ((1.0 - u) ** 2)
        ring = [Vector((r * math.cos(2 * math.pi * s / 24), r * 0.92 * math.sin(2 * math.pi * s / 24), z)) for s in range(24)]
        neck_rings.append(ring)
    parts["neck"] = build_lofted_tube("Neck_3D", neck_rings, mats["skin"], "Body_Base", cap_start=True, cap_end=True)

    # Subtle crafted warm-brass neck collar spring seated snugly between scarf wrap and chin
    parts["neck_joint_ring"] = build_helical_spring(
        "Neck_CraftSpring",
        Vector((0.0, 0.0, 0.926)),
        Vector((0.0, 0.0, 0.952)),
        coil_radius=0.065,
        wire_radius=0.0038,
        turns=2.2,
        mat=mats["metal_brass"],
        col_name="Body_Base",
        steps_per_turn=24,
    )

    # 3.5 Inner Sculpted Torso Core / Soft Shirt Base (Z = 0.490 .. 0.862, seated cleanly inside trousers & coat)
    torso_rings = []
    z_vals = [0.490, 0.540, 0.600, 0.670, 0.740, 0.805, 0.848, 0.868]
    for z in z_vals:
        t = (z - 0.490) / (0.868 - 0.490)
        # Plump cozy bell torso tucked safely inside the open coat (clearance >= 12mm everywhere)
        rx = 0.194 - 0.048 * (t ** 1.35) + 0.010 * math.sin(math.pi * t)
        ry = 0.140 - 0.032 * (t ** 1.35) + 0.006 * math.sin(math.pi * t)
        if t > 0.92:
            rx *= 0.72
            ry *= 0.72
        ring = [Vector((rx * math.sin(2 * math.pi * s / 32), -ry * math.cos(2 * math.pi * s / 32), z)) for s in range(32)]
        torso_rings.append(ring)
    torso = build_lofted_tube("InnerShirt_Torso", torso_rings, mats["shirt_oat"], "Body_Base", cap_start=True, cap_end=True)
    add_subsurf(torso, 1, 1)
    parts["torso"] = torso

    # 3.6 Sculpted 3D Craft Hands with Simplified Chunky Fingers + Opposable Thumb (Zero Clipping!)
    # Arm geometry constants shared with sleeves & rig
    parts["hands"] = {}
    parts["wrist_springs"] = {}
    for side, sx in (("L", -1.0), ("R", 1.0)):
        elbow = Vector((sx * 0.295, 0.008, 0.655))
        wrist = Vector((sx * 0.358, -0.025, 0.512))
        arm_dir = (wrist - elbow).normalized()

        # Delicate coiled brass spring craft joint at wrist (connects forearm cuff -> hand palm)
        sp_start = wrist - arm_dir * 0.018
        sp_end = wrist + arm_dir * 0.034
        parts["wrist_springs"][side] = build_helical_spring(
            f"Wrist_CraftSpring_{side}",
            sp_start,
            sp_end,
            coil_radius=0.022,
            wire_radius=0.0040,
            turns=3.8,
            mat=mats["metal_brass"],
            col_name="Body_Base",
        )
        # Inner wooden wrist dowel core inside spring so there is zero see-through hollow gap
        dowel_rings = []
        z_d = arm_dir
        ref_d = Vector((0, 1, 0))
        x_d = ref_d.cross(z_d).normalized()
        y_d = z_d.cross(x_d).normalized()
        for frac in (-0.025, 0.042):
            c = wrist + arm_dir * frac
            dowel_rings.append([c + (x_d * math.cos(2 * math.pi * s / 14) + y_d * math.sin(2 * math.pi * s / 14)) * 0.013 for s in range(14)])
        dowel = build_lofted_tube(f"Wrist_WoodCore_{side}", dowel_rings, mats["wood_craft"], "Body_Base")
        parts[f"wrist_core_{side}"] = dowel

        # Sculpted Hand (palm + 4 rounded curled fingers + thumb) built in local hand space then oriented along forearm
        bm_h = bmesh.new()

        def add_capsule(p0: Vector, p1: Vector, r0: float, r1: float, segs=12, rings_n=6):
            vec = p1 - p0
            ln = vec.length
            zd = vec.normalized()
            rf = Vector((0, 0, 1)) if abs(zd.z) < 0.85 else Vector((1, 0, 0))
            xd = rf.cross(zd).normalized()
            yd = zd.cross(xd).normalized()
            r_list = []
            # Hemispherical caps + shaft
            for i in range(rings_n + 1):
                u = i / rings_n
                if u < 0.2:
                    a = (u / 0.2) * (math.pi * 0.5)
                    pt = p0 - zd * (r0 * math.cos(a))
                    rad = max(0.002, r0 * math.sin(a))
                elif u > 0.8:
                    a = ((u - 0.8) / 0.2) * (math.pi * 0.5)
                    pt = p1 + zd * (r1 * math.sin(a))
                    rad = max(0.002, r1 * math.cos(a))
                else:
                    fu = (u - 0.2) / 0.6
                    pt = p0.lerp(p1, fu)
                    rad = r0 * (1.0 - fu) + r1 * fu
                r_list.append([bm_h.verts.new(pt + (xd * math.cos(2 * math.pi * s / segs) + yd * math.sin(2 * math.pi * s / segs)) * rad) for s in range(segs)])
            for i in range(len(r_list) - 1):
                for s in range(segs):
                    sn = (s + 1) % segs
                    bm_h.faces.new((r_list[i][s], r_list[i][sn], r_list[i + 1][sn], r_list[i + 1][s]))
            bm_h.faces.new(list(reversed(r_list[0])))
            bm_h.faces.new(r_list[-1])

        # Soft sculpted palm pad (local: +Z along arm_dir downward toward fingertips, -Y forward, X inward/outward)
        m_palm = Matrix.Diagonal((0.022, 0.036, 0.040, 1.0))
        m_palm.translation = Vector((0.0, 0.0, 0.034))
        bmesh.ops.create_uvsphere(bm_h, u_segments=16, v_segments=12, radius=1.0, matrix=m_palm)

        # 4 simplified rounded chunky storybook fingers gently curled inward (-sx direction)
        finger_specs = [
            (-0.024, 0.044, 0.0110),  # Index (front-most along -Y)
            (-0.008, 0.048, 0.0112),  # Middle
            (0.008, 0.044, 0.0105),   # Ring
            (0.022, 0.036, 0.0095),   # Pinky
        ]
        for fy, flen, frad in finger_specs:
            p_base = Vector((0.0, fy, 0.062))
            p_mid = Vector((-sx * 0.008, fy * 1.04, 0.062 + flen * 0.55))
            p_tip = Vector((-sx * 0.020, fy * 1.02, 0.062 + flen))
            add_capsule(p_base, p_mid, frad, frad * 0.92, segs=10, rings_n=6)
            add_capsule(p_mid, p_tip, frad * 0.90, frad * 0.78, segs=10, rings_n=6)

        # Opposable rounded thumb projecting forward-inward
        t_base = Vector((-sx * 0.010, -0.026, 0.030))
        t_tip = Vector((-sx * 0.022, -0.056, 0.060))
        add_capsule(t_base, t_tip, 0.0125, 0.0102, segs=10, rings_n=6)

        bmesh.ops.recalc_face_normals(bm_h, faces=bm_h.faces)
        hmesh = bpy.data.meshes.new(f"Hand_3D_{side}_Mesh")
        bm_h.to_mesh(hmesh)
        bm_h.free()
        hand = bpy.data.objects.new(f"Hand_3D_{side}", hmesh)
        hand.data.materials.append(mats["skin"])
        hand.location = sp_end - arm_dir * 0.006
        # Orient hand +Z along arm_dir and rotate palm gently inward (~26 deg) for natural relaxed anatomy
        rot_q = arm_dir.to_track_quat("Z", "Y")
        hand_mat = rot_q.to_matrix().to_4x4() @ Matrix.Rotation(math.radians(sx * 28.0), 4, "Z")
        hand.rotation_euler = hand_mat.to_euler()
        set_smooth(hand)
        add_subsurf(hand, 1, 1)
        link_exclusively(hand, "Body_Base")
        parts["hands"][side] = hand

    return parts


# =============================================================================
# 4. Face Rig: True 3D Glossy Eyes, Shape-Keyed Eyelids, Brows, Mouth & Cheeks
# =============================================================================

def _add_zero_shape_key(obj, name: str):
    """Add a Blender 5.x-safe Shape Key explicitly initialized to value=0.0 (from_mix=False)."""
    sk = obj.shape_key_add(name=name, from_mix=False)
    sk.value = 0.0
    return sk


def _reset_shape_keys_to_basis(obj):
    if obj.data.shape_keys and len(obj.data.shape_keys.key_blocks) > 1:
        for kb in obj.data.shape_keys.key_blocks[1:]:
            kb.value = 0.0
        obj.active_shape_key_index = 0
        obj.show_only_shape_key = False


def build_face_rig(mats: dict) -> dict:
    face = {"eyes": {}, "lids_upper": {}, "lids_lower": {}, "brows": {}, "cheeks": {}}
    eye_r = 0.055

    for side, sx in (("L", -1.0), ("R", 1.0)):
        # Seated naturally inside the sculpted orbital socket (zero bug-eye protrusion in side view!)
        eye_center = Vector((sx * 0.095, -0.178, HEAD_CZ + 0.014))

        # 4.1 True 3D Multi-Material Eyeball Sphere (pole facing forward -Y for crisp concentric iris/pupil!)
        bm = bmesh.new()
        u_seg, v_seg = 40, 26
        bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=eye_r)
        # Rotate +90 deg X so North Pole (+Z) now faces forward (-Y)
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90.0), 3, "X"), verts=bm.verts)

        # Subtle cornea curve polish + slight iris depth recess around pupil
        for v in bm.verts:
            cos_a = max(-1.0, min(1.0, -v.co.y / max(1e-6, v.co.length)))
            ang = math.degrees(math.acos(cos_a))
            if ang < 15.0:
                v.co.y += 0.0014 * (1.0 - ang / 15.0)
            elif ang < 34.0:
                v.co.y -= 0.0012 * math.sin((ang - 15.0) / 19.0 * math.pi)

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        emesh = bpy.data.meshes.new(f"Eyeball_3D_{side}_Mesh")
        bm.to_mesh(emesh)
        bm.free()

        eye_obj = bpy.data.objects.new(f"Eyeball_3D_{side}", emesh)
        eye_obj.data.materials.append(mats["eye_sclera"])  # slot 0
        eye_obj.data.materials.append(mats["eye_iris"])    # slot 1
        eye_obj.data.materials.append(mats["eye_pupil"])   # slot 2

        for p in eye_obj.data.polygons:
            c = p.center
            cos_a = max(-1.0, min(1.0, -c.y / max(1e-6, c.length)))
            ang = math.degrees(math.acos(cos_a))
            if ang < 15.5:
                p.material_index = 2  # pupil
            elif ang < 34.0:
                p.material_index = 1  # iris
            else:
                p.material_index = 0  # sclera
            p.use_smooth = True

        eye_obj.location = eye_center
        eye_obj.rotation_euler = Euler((0.0, 0.0, math.radians(-sx * 2.5)))
        add_subsurf(eye_obj, 1, 1)
        link_exclusively(eye_obj, "Face_Rig")
        face["eyes"][side] = eye_obj

        # 4.2 Separate Sculpted 3D Upper & Lower Eyelid Shells hugging eyeball with Blender 5.x-safe Shape Keys!
        def make_eyelid_shell(
            lname: str,
            elev_lo_deg: float,
            elev_hi_deg: float,
            azim_span_deg: float = 84.0,
            lid_r: float = 0.0592,
            thick: float = 0.0062,
            add_lash_lip: bool = False,
            arch_lift_deg: float = 0.0,
        ):
            bm_l = bmesh.new()
            nu, nv = 24, 8
            grid = []
            for iv in range(nv + 1):
                v_frac = iv / nv
                row = []
                for iu in range(nu + 1):
                    u_frac = iu / nu
                    az_deg = -azim_span_deg + 2.0 * azim_span_deg * u_frac
                    az = math.radians(az_deg)
                    # Gentle organic arched eyelid curve (warmer, brighter, alert storybook eye shape!)
                    arch = arch_lift_deg * (math.cos(math.radians(az_deg * 0.95)) ** 2) * (1.0 - v_frac)
                    elev = math.radians(elev_lo_deg + arch + (elev_hi_deg - elev_lo_deg) * v_frac)
                    x = lid_r * math.cos(elev) * math.sin(az)
                    y = -lid_r * math.cos(elev) * math.cos(az)
                    z = lid_r * math.sin(elev)
                    row.append(bm_l.verts.new((x, y, z)))
                grid.append(row)
            for iv in range(nv):
                for iu in range(nu):
                    f = bm_l.faces.new((grid[iv][iu], grid[iv][iu + 1], grid[iv + 1][iu + 1], grid[iv + 1][iu]))
                    if add_lash_lip and iv == 0:
                        f.material_index = 1
                    else:
                        f.material_index = 0
            bmesh.ops.recalc_face_normals(bm_l, faces=bm_l.faces)
            lm = bpy.data.meshes.new(f"{lname}_Mesh")
            bm_l.to_mesh(lm)
            bm_l.free()
            lobj = bpy.data.objects.new(lname, lm)
            lobj.data.materials.append(mats["eyelid"])
            if add_lash_lip:
                lobj.data.materials.append(mats["lash"])
            lobj.location = eye_center
            set_smooth(lobj)
            add_solidify_bevel(lobj, thickness=thick, offset=1.0, bevel_w=0.0016, bevel_seg=2, mat_rim_idx=0)
            add_subsurf(lobj, 1, 1)
            link_exclusively(lobj, "Face_Rig")
            return lobj

        # Upper lid rests bright & alert with graceful curved arch (30..40 deg center arch + dark lash rim!)
        u_lid = make_eyelid_shell(
            f"Eyelid_Upper_{side}", 27.0, 86.0, azim_span_deg=86.0, lid_r=0.0592, thick=0.0062, add_lash_lip=True, arch_lift_deg=11.0
        )
        u_lid.shape_key_add(name="Basis", from_mix=False)
        for sk_name, rot_x_deg, rot_y_deg in (
            ("Blink_Closed", -46.0, 0.0),
            ("Sleepy_Half", -22.0, 0.0),
            ("Wide_Surprise", 14.0, 0.0),
            ("Angry_Tilt", -18.0, sx * 16.0),
        ):
            sk = _add_zero_shape_key(u_lid, sk_name)
            rot_m = Euler((math.radians(rot_x_deg), math.radians(rot_y_deg), 0.0)).to_matrix()
            for idx, v in enumerate(u_lid.data.vertices):
                sk.data[idx].co = rot_m @ v.co
        _reset_shape_keys_to_basis(u_lid)
        face["lids_upper"][side] = u_lid

        # Lower lid rests delicately along bottom rim (-84 deg .. -42 deg, zero sleepy puffiness!)
        l_lid = make_eyelid_shell(
            f"Eyelid_Lower_{side}", -84.0, -42.0, azim_span_deg=78.0, lid_r=0.0584, thick=0.0038, add_lash_lip=False, arch_lift_deg=0.0
        )
        l_lid.shape_key_add(name="Basis", from_mix=False)
        for sk_name, rot_x_deg in (
            ("Blink_Closed", 24.0),
            ("Happy_Squint", 26.0),
            ("Wide_Surprise", -8.0),
        ):
            sk = _add_zero_shape_key(l_lid, sk_name)
            rot_m = Euler((math.radians(rot_x_deg), 0.0, 0.0)).to_matrix()
            for idx, v in enumerate(l_lid.data.vertices):
                sk.data[idx].co = rot_m @ v.co
        _reset_shape_keys_to_basis(l_lid)
        face["lids_lower"][side] = l_lid

        # 4.3 Separate Sculpted 3D Felt Eyebrows (curved along forehead surface + Shape Keys!)
        bm_b = bmesh.new()
        nu, nv = 12, 4
        b_grid = []
        th_start, th_end = sx * 0.15, sx * 0.58
        if th_start > th_end:
            th_start, th_end = th_end, th_start
        for iv in range(nv + 1):
            vf = (iv / nv) - 0.5
            row = []
            for iu in range(nu + 1):
                uf = iu / nu
                inner_u = uf if sx > 0 else (1.0 - uf)
                half_h = 0.0145 * (1.0 - 0.40 * (inner_u ** 1.3)) * (0.45 + 0.55 * math.sin(uf * math.pi) ** 0.35)
                arch_phi = 0.355 + 0.052 * math.sin(uf * math.pi) - 0.012 * inner_u
                th = th_start + (th_end - th_start) * uf
                p = head_surface_point(th, arch_phi)
                n = head_surface_normal(th, arch_phi)
                row.append(bm_b.verts.new(p + n * 0.0055 + Vector((0, 0, vf * half_h * 2.0))))
            b_grid.append(row)
        for iv in range(nv):
            for iu in range(nu):
                bm_b.faces.new((b_grid[iv][iu], b_grid[iv][iu + 1], b_grid[iv + 1][iu + 1], b_grid[iv + 1][iu]))
        bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)

        bmesh_d = bpy.data.meshes.new(f"Brow_3D_{side}_Mesh")
        bm_b.to_mesh(bmesh_d)
        bm_b.free()
        brow = bpy.data.objects.new(f"Brow_3D_{side}", bmesh_d)
        brow.data.materials.append(mats["hair_espresso"])
        brow.data.materials.append(mats["hair_edge"])
        set_smooth(brow)
        add_solidify_bevel(brow, thickness=0.0105, offset=1.0, bevel_w=0.0026, bevel_seg=2, mat_rim_idx=1)
        add_subsurf(brow, 1, 1)
        link_exclusively(brow, "Face_Rig")

        brow.shape_key_add(name="Basis", from_mix=False)
        b_center = sum((v.co for v in brow.data.vertices), Vector()) / max(1, len(brow.data.vertices))
        for sk_name, dz, tilt_deg in (
            ("Brow_Up", 0.022, sx * 8.0),
            ("Brow_Angry", -0.016, -sx * 18.0),
            ("Brow_Sad", 0.008, sx * 16.0),
            ("Brow_Curious", 0.020 if sx < 0 else -0.005, sx * 12.0),
        ):
            sk = _add_zero_shape_key(brow, sk_name)
            rm = Euler((0.0, math.radians(tilt_deg), 0.0)).to_matrix()
            for idx, v in enumerate(brow.data.vertices):
                sk.data[idx].co = b_center + rm @ (v.co - b_center) + Vector((0.0, 0.0, dz))
        _reset_shape_keys_to_basis(brow)
        face["brows"][side] = brow

        # 4.4 Curved 3D Rosy Felt Cheek Patches hugging exact cheek surface
        bm_c = bmesh.new()
        n_rad = 18
        c_th, c_phi = sx * 0.60, -0.26
        c_center = head_surface_point(c_th, c_phi)
        c_norm = head_surface_normal(c_th, c_phi)
        v_mid = bm_c.verts.new(c_center + c_norm * 0.0022)
        ring = []
        for s in range(n_rad):
            a = 2.0 * math.pi * s / n_rad
            th = c_th + 0.18 * math.cos(a)
            phi = c_phi + 0.110 * math.sin(a)
            pt = head_surface_point(th, phi)
            nm = head_surface_normal(th, phi)
            ring.append(bm_c.verts.new(pt + nm * 0.0020))
        for s in range(n_rad):
            sn = (s + 1) % n_rad
            bm_c.faces.new((v_mid, ring[s], ring[sn]))
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
        cmesh = bpy.data.meshes.new(f"Cheek_Felt_{side}_Mesh")
        bm_c.to_mesh(cmesh)
        bm_c.free()
        cheek = bpy.data.objects.new(f"Cheek_Felt_{side}", cmesh)
        cheek.data.materials.append(mats["cheek_rose"])
        set_smooth(cheek)
        add_solidify_bevel(cheek, thickness=0.0028, offset=1.0, bevel_w=0.0010, bevel_seg=2, mat_rim_idx=0)
        link_exclusively(cheek, "Face_Rig")
        face["cheeks"][side] = cheek

    # 4.5 3D Sculpted Friendly Warm Smile conforming tightly to lower face curve + Shape Keys (initialized to 0.0!)
    bm_m = bmesh.new()
    nu, nv = 18, 4
    m_grid = []
    for iv in range(nv + 1):
        vf = (iv / nv) - 0.5
        row = []
        for iu in range(nu + 1):
            uf = (iu / nu) * 2.0 - 1.0
            th = uf * 0.255
            # Warm friendly gently upturned smile curve
            phi = -0.450 + 0.068 * (uf ** 2)
            taper = math.sqrt(max(0.06, 1.0 - (uf * 0.96) ** 2))
            half_h = 0.0085 * taper
            pt = head_surface_point(th, phi)
            nm = head_surface_normal(th, phi)
            row.append(bm_m.verts.new(pt + nm * 0.0020 + Vector((0.0, 0.0, vf * half_h * 2.0))))
        m_grid.append(row)
    for iv in range(nv):
        for iu in range(nu):
            bm_m.faces.new((m_grid[iv][iu], m_grid[iv][iu + 1], m_grid[iv + 1][iu + 1], m_grid[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
    mmesh = bpy.data.meshes.new("Mouth_3D_Mesh")
    bm_m.to_mesh(mmesh)
    bm_m.free()
    mouth = bpy.data.objects.new("Mouth_3D", mmesh)
    mouth.data.materials.append(mats["mouth_dark"])
    set_smooth(mouth)
    add_solidify_bevel(mouth, thickness=0.0048, offset=1.0, bevel_w=0.0016, bevel_seg=2, mat_rim_idx=0)
    add_subsurf(mouth, 1, 1)
    link_exclusively(mouth, "Face_Rig")

    mouth.shape_key_add(name="Basis", from_mix=False)
    m_center = sum((v.co for v in mouth.data.vertices), Vector()) / max(1, len(mouth.data.vertices))
    for sk_name in ("Smile_Wide", "Mouth_Open_A", "Mouth_Open_O", "Mouth_Frown"):
        sk = _add_zero_shape_key(mouth, sk_name)
        for idx, v in enumerate(mouth.data.vertices):
            rel = v.co - m_center
            co = v.co.copy()
            if sk_name == "Smile_Wide":
                co.x = m_center.x + rel.x * 1.28
                co.z += 0.012 * ((rel.x / 0.065) ** 2)
            elif sk_name == "Mouth_Open_A":
                if rel.z < 0:
                    co.z -= 0.028 * max(0.2, 1.0 - abs(rel.x) / 0.072)
                else:
                    co.z += 0.006 * max(0.2, 1.0 - abs(rel.x) / 0.072)
            elif sk_name == "Mouth_Open_O":
                co.x = m_center.x + rel.x * 0.58
                co.z = m_center.z + rel.z * 2.8 - 0.005
            elif sk_name == "Mouth_Frown":
                co.z -= 0.024 * ((rel.x / 0.065) ** 2) - 0.010
            sk.data[idx].co = co
    _reset_shape_keys_to_basis(mouth)
    face["mouth"] = mouth
    return face


# =============================================================================
# 5. Hair_Slots & Hat_Slots: Multi-Layered 3D Felt/Cardstock Hair & Craft Beret
# =============================================================================

def build_hair_lock_strand(
    name: str,
    th_start: float,
    phi_start: float,
    th_end: float,
    phi_end: float,
    width_th: float,
    layer_offset: float,
    curve_sway: float,
    mat_face,
    mat_edge,
    col_name: str,
    thickness: float = 0.012,
    tip_curl: float = 0.012,
):
    """Build a thick sculpted 3D layered felt/cardstock hair lock conforming over the 3D skull with beveled edges."""
    bm = bmesh.new()
    n_len, n_wid = 10, 4
    grid = []
    for il in range(n_len + 1):
        u = il / n_len  # 0 = crown root, 1 = tapered hair lock tip
        th_c = th_start + (th_end - th_start) * u + curve_sway * math.sin(u * math.pi)
        phi_c = phi_start + (phi_end - phi_start) * u
        # Plump lock body tapering elegantly to a rounded cut paper/felt tip
        w_scale = math.sin(max(0.06, min(0.98, u)) * math.pi) ** 0.55
        if u < 0.25:
            w_scale = max(w_scale, 0.72)
        half_w = width_th * 0.5 * w_scale
        # Gentle outward flip at tip so stacked layers cast crisp AO shadows
        lift = layer_offset + tip_curl * (u ** 2.2)

        row = []
        for iw in range(n_wid + 1):
            wf = (iw / n_wid) * 2.0 - 1.0  # -1 .. +1 across width
            # Slight pillowed dome across strand width
            dome = 0.0035 * (1.0 - wf ** 2)
            th = th_c + wf * half_w / max(0.35, math.cos(phi_c))
            pt = head_surface_point(th, phi_c)
            nm = head_surface_normal(th, phi_c)
            row.append(bm.verts.new(pt + nm * (lift + dome)))
        grid.append(row)

    for il in range(n_len):
        for iw in range(n_wid):
            bm.faces.new((grid[il][iw], grid[il][iw + 1], grid[il + 1][iw + 1], grid[il + 1][iw]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat_face)
    obj.data.materials.append(mat_edge)
    set_smooth(obj)
    add_solidify_bevel(obj, thickness=thickness, offset=1.0, bevel_w=0.0028, bevel_seg=2, mat_rim_idx=1)
    add_subsurf(obj, 1, 1)
    link_exclusively(obj, col_name)
    return obj


def build_hair_slots(mats: dict) -> list:
    """Multi-layered 3D sculpted felt hair strands stacked in 3 physical depth tiers (NOT painted on skull!)."""
    locks = []

    # Layer 1: Soft inner sculpted felt skull cap base (covers upper/back scalp seamlessly beneath individual locks)
    bm = bmesh.new()
    nu, nv = 32, 12
    v_top = bm.verts.new(head_surface_point(0.0, math.pi * 0.495) + Vector((0, 0, 0.006)))
    rings = []
    for iv in range(1, nv + 1):
        vf = iv / nv
        ring = []
        for iu in range(nu):
            th = 2.0 * math.pi * iu / nu
            # Higher hairline in front (phi ~0.52), lower cozy nape in back (phi ~-0.38)
            back_fac = 0.5 * (1.0 - math.cos(th))  # 0 at front, 1 at back
            min_phi = 0.56 - 0.92 * (back_fac ** 0.85)
            phi = math.pi * 0.48 - vf * (math.pi * 0.48 - min_phi)
            pt = head_surface_point(th, phi)
            nm = head_surface_normal(th, phi)
            ring.append(bm.verts.new(pt + nm * 0.0055))
        rings.append(ring)
    for iu in range(nu):
        iun = (iu + 1) % nu
        bm.faces.new((v_top, rings[0][iu], rings[0][iun]))
    for iv in range(len(rings) - 1):
        for iu in range(nu):
            iun = (iu + 1) % nu
            bm.faces.new((rings[iv][iu], rings[iv][iun], rings[iv + 1][iun], rings[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cmesh = bpy.data.meshes.new("Hair_BaseUnderCap_Mesh")
    bm.to_mesh(cmesh)
    bm.free()
    cap = bpy.data.objects.new("Hair_BaseUnderCap", cmesh)
    cap.data.materials.append(mats["hair_espresso"])
    cap.data.materials.append(mats["hair_edge"])
    set_smooth(cap)
    add_solidify_bevel(cap, thickness=0.009, offset=1.0, bevel_w=0.0024, bevel_seg=2, mat_rim_idx=1)
    add_subsurf(cap, 1, 1)
    link_exclusively(cap, "Hair_Slots")
    locks.append(cap)

    # Layer 2: Back & Side Shingled Felt Locks (tight skull-hugging nape/side contour, ZERO dangling flaps past ears!)
    back_specs = [
        ("Hair_Back_C", math.pi, 1.10, math.pi, -0.44, 0.52, 0.009, 0.0, 0.005),
        ("Hair_Back_L1", -2.55, 1.05, -2.52, -0.40, 0.46, 0.012, -0.05, 0.005),
        ("Hair_Back_R1", 2.55, 1.05, 2.52, -0.40, 0.46, 0.012, 0.05, 0.005),
        ("Hair_Back_L2", -2.02, 0.96, -2.04, -0.26, 0.42, 0.011, -0.05, 0.005),
        ("Hair_Back_R2", 2.02, 0.96, 2.04, -0.26, 0.42, 0.011, 0.05, 0.005),
        ("Hair_Side_L", -1.48, 0.88, -1.52, 0.06, 0.34, 0.011, 0.06, 0.004),
        ("Hair_Side_R", 1.48, 0.88, 1.52, 0.06, 0.34, 0.011, -0.06, 0.004),
        ("Hair_Temple_L", -1.04, 0.92, -1.06, 0.24, 0.28, 0.013, 0.05, 0.005),
        ("Hair_Temple_R", 1.04, 0.92, 1.06, 0.24, 0.28, 0.013, -0.05, 0.005),
    ]
    for nm, ts, ps, te, pe, w, lo, sw, curl in back_specs:
        locks.append(
            build_hair_lock_strand(
                nm, ts, ps, te, pe, w, lo, sw, mats["hair_espresso"], mats["hair_edge"], "Hair_Slots", thickness=0.011, tip_curl=curl
            )
        )

    # Layer 3: Sculpted Swept Forehead Bangs (6 distinct overlapping thick felt tufts framing the eyebrows!)
    bang_specs = [
        ("Hair_Bang_SweepMain", -0.25, 1.16, 0.30, 0.56, 0.42, 0.018, 0.11, 0.011),
        ("Hair_Bang_MidLeft", -0.58, 1.12, -0.24, 0.54, 0.36, 0.015, 0.08, 0.010),
        ("Hair_Bang_FarLeft", -0.90, 1.04, -0.74, 0.48, 0.31, 0.012, 0.05, 0.008),
        ("Hair_Bang_MidRight", 0.22, 1.12, 0.60, 0.52, 0.35, 0.014, 0.09, 0.010),
        ("Hair_Bang_FarRight", 0.64, 1.04, 0.90, 0.46, 0.29, 0.011, 0.06, 0.008),
        ("Hair_Bang_TopTuft", -0.12, 1.24, 0.14, 0.64, 0.28, 0.023, 0.07, 0.013),
    ]
    for nm, ts, ps, te, pe, w, lo, sw, curl in bang_specs:
        locks.append(
            build_hair_lock_strand(
                nm, ts, ps, te, pe, w, lo, sw, mats["hair_espresso"], mats["hair_edge"], "Hair_Slots", thickness=0.012, tip_curl=curl
            )
        )

    return locks


def build_hat_slots(mats: dict) -> list:
    """Modular Warm Burgundy Crafted Felt Beret perched jauntily back-right so layered bangs remain proudly visible."""
    items = []
    # Sculpted 3D beret dome with pinched lower headband rim + puffed crown
    bm = bmesh.new()
    n_seg = 36
    profile = [
        (0.215, 0.000),  # inner snug headband bottom
        (0.228, 0.026),  # headband top edge
        (0.278, 0.062),  # puffed beret overhang rim
        (0.268, 0.108),  # rounded upper beret curve
        (0.185, 0.142),  # soft crown shoulder
        (0.085, 0.154),  # crown top
    ]
    rings = []
    for r, z in profile:
        ring = []
        for s in range(n_seg):
            a = 2.0 * math.pi * s / n_seg
            # Slight organic asymmetry so beret feels handmade
            asym = 1.0 + 0.04 * math.cos(a - 0.5)
            ring.append(bm.verts.new((r * asym * math.cos(a), r * 0.94 * asym * math.sin(a), z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    # Cap top & bottom softly
    c_top = bm.verts.new((0.0, 0.0, 0.158))
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        bm.faces.new((c_top, rings[-1][s], rings[-1][sn]))
    c_bot = bm.verts.new((0.0, 0.0, 0.018))
    for s in range(n_seg):
        sn = (s + 1) % n_seg
        bm.faces.new((c_bot, rings[0][sn], rings[0][s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    hmesh = bpy.data.meshes.new("Hat_Beret_Mesh")
    bm.to_mesh(hmesh)
    bm.free()
    beret = bpy.data.objects.new("Hat_Beret", hmesh)
    beret.data.materials.append(mats["burgundy"])
    # Perched jauntily slightly back (+Y) and tilted right (-Y roll) so front bangs stay unobstructed
    beret_loc = Vector((0.032, 0.055, HEAD_CZ + 0.195))
    beret_rot = Euler((math.radians(-18.0), math.radians(12.0), math.radians(-6.0)))
    beret.location = beret_loc
    beret.rotation_euler = beret_rot
    set_smooth(beret)
    add_subsurf(beret, 1, 2)
    link_exclusively(beret, "Hat_Slots")
    items.append(beret)

    # Cute little felt beret stem tab on crown top
    bm_s = bmesh.new()
    bmesh.ops.create_cone(bm_s, cap_ends=True, cap_tris=False, segments=12, radius1=0.016, radius2=0.010, depth=0.044)
    for v in bm_s.verts:
        v.co.z += 0.168
        v.co.x += 0.008 * (v.co.z - 0.15)
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    smesh = bpy.data.meshes.new("Hat_BeretStem_Mesh")
    bm_s.to_mesh(smesh)
    bm_s.free()
    stem = bpy.data.objects.new("Hat_BeretStem", smesh)
    stem.data.materials.append(mats["burgundy"])
    stem.location = beret_loc
    stem.rotation_euler = beret_rot
    set_smooth(stem)
    link_exclusively(stem, "Hat_Slots")
    items.append(stem)

    # 3D Stitched headband dashes circling the beret rim
    xf_b = Matrix.Translation(beret_loc) @ beret_rot.to_matrix().to_4x4()
    rot_b = beret_rot.to_matrix()
    samples = []
    for s in range(49):
        a = 2.0 * math.pi * s / 48.0
        asym = 1.0 + 0.04 * math.cos(a - 0.5)
        pl = Vector((0.232 * asym * math.cos(a), 0.232 * 0.94 * asym * math.sin(a), 0.025))
        nl = Vector((math.cos(a), math.sin(a), -0.1)).normalized()
        samples.append((xf_b @ pl, (rot_b @ nl).normalized()))
    st = build_3d_stitches_along_path("Hat_BeretStitches", samples, mats["thread_cream"], "Hat_Slots", dash_len=0.016, gap_len=0.014, radius=0.0026)
    if st:
        items.append(st)

    return items


# =============================================================================
# 6. Outfit_Upper: Collar, Wrapped 3D Scarf, Open Felt Coat, Pockets, Buttons, 3D Stitches & Sleeves
# =============================================================================

def build_outfit_upper(mats: dict) -> dict:
    up = {"buttons": [], "stitches": [], "sleeves": {}, "pockets": {}}

    # 6.1 Folded Cream Shirt Collar Peeking at Base of Neck
    bm_col = bmesh.new()
    for side, sx in (("L", -1.0), ("R", 1.0)):
        pts = [
            Vector((sx * 0.020, -0.108, 0.840)),
            Vector((sx * 0.088, -0.098, 0.822)),
            Vector((sx * 0.116, -0.030, 0.858)),
            Vector((sx * 0.072, -0.020, 0.888)),
            Vector((sx * 0.018, -0.072, 0.884)),
        ]
        vs = [bm_col.verts.new(p) for p in pts]
        bm_col.faces.new(vs if sx > 0 else list(reversed(vs)))
    bmesh.ops.recalc_face_normals(bm_col, faces=bm_col.faces)
    cmesh = bpy.data.meshes.new("Shirt_Collar_Mesh")
    bm_col.to_mesh(cmesh)
    bm_col.free()
    collar = bpy.data.objects.new("Shirt_Collar", cmesh)
    collar.data.materials.append(mats["shirt_oat"])
    collar.data.materials.append(mats["card_edge"])
    set_smooth(collar)
    add_solidify_bevel(collar, thickness=0.008, offset=1.0, bevel_w=0.0022, bevel_seg=2, mat_rim_idx=1)
    link_exclusively(collar, "Outfit_Upper")
    up["shirt_collar"] = collar

    # 6.2 Open Layered Felt Coat Shell (Real 3D wrapped volumetric jacket with open front revealing inner shirt!)
    bm = bmesh.new()
    nz, nt = 16, 36
    z0, z1 = 0.435, 0.852
    grid = []
    for iz in range(nz + 1):
        z = z0 + (z1 - z0) * (iz / nz)
        open_a = coat_open_half_angle(z)
        row = []
        for it in range(nt + 1):
            u = it / nt
            # Sweep from +open_a (right front) around back (pi) to 2*pi - open_a (left front)
            th = open_a + u * (2.0 * math.pi - 2.0 * open_a)
            pt = coat_surface_point(z, th, radial_pad=0.0)
            row.append(bm.verts.new(pt))
        grid.append(row)
    for iz in range(nz):
        for it in range(nt):
            bm.faces.new((grid[iz][it], grid[iz][it + 1], grid[iz + 1][it + 1], grid[iz + 1][it]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    coat_mesh = bpy.data.meshes.new("Coat_FeltBody_Mesh")
    bm.to_mesh(coat_mesh)
    bm.free()
    coat = bpy.data.objects.new("Coat_FeltBody", coat_mesh)
    coat.data.materials.append(mats["coat_olive"])
    coat.data.materials.append(mats["coat_edge"])
    set_smooth(coat)
    coat_thick = 0.013
    add_solidify_bevel(coat, thickness=coat_thick, offset=1.0, bevel_w=0.0032, bevel_seg=2, mat_rim_idx=1)
    add_subsurf(coat, 1, 1)
    link_exclusively(coat, "Outfit_Upper")
    up["coat"] = coat

    # 6.3 Folded Sculpted 3D Coat Lapels turning smoothly outward from upper open front edges
    for side, sx in (("L", -1.0), ("R", 1.0)):
        bm_lp = bmesh.new()
        # 5-point tailored notch lapel curving outside coat_surface
        def lp_pt(z, d_th, lift):
            base_th = sx * coat_open_half_angle(z)
            th = base_th + sx * d_th
            return coat_surface_point(z, th) + coat_surface_normal(z, th) * (coat_thick + lift)

        pts = [
            lp_pt(0.680, 0.01, 0.002),
            lp_pt(0.848, 0.02, 0.003),
            lp_pt(0.842, 0.24, 0.009),
            lp_pt(0.768, 0.30, 0.011),
            lp_pt(0.708, 0.14, 0.007),
        ]
        vs = [bm_lp.verts.new(p) for p in pts]
        bm_lp.faces.new(vs if sx > 0 else list(reversed(vs)))
        bmesh.ops.recalc_face_normals(bm_lp, faces=bm_lp.faces)
        lpm = bpy.data.meshes.new(f"Coat_Lapel_{side}_Mesh")
        bm_lp.to_mesh(lpm)
        bm_lp.free()
        lapel = bpy.data.objects.new(f"Coat_Lapel_{side}", lpm)
        lapel.data.materials.append(mats["coat_olive"])
        lapel.data.materials.append(mats["coat_edge"])
        set_smooth(lapel)
        add_solidify_bevel(lapel, thickness=0.0085, offset=1.0, bevel_w=0.0025, bevel_seg=2, mat_rim_idx=1)
        link_exclusively(lapel, "Outfit_Upper")
        up[f"lapel_{side}"] = lapel

    # 6.4 Two Conformal 3D Patch Pockets + Overhanging Flaps + Brass Snap Buttons + 3D Pocket Stitches
    for side, sx in (("L", -1.0), ("R", 1.0)):
        th_c = sx * math.radians(48.0)
        dth = math.radians(17.5)
        z_bot, z_top = 0.482, 0.586

        bm_p = bmesh.new()
        nu, nv = 8, 6
        pgrid = []
        for iv in range(nv + 1):
            z = z_bot + (z_top - z_bot) * (iv / nv)
            # Gentle rounded bottom pocket corners
            corner_taper = 0.88 if iv == 0 else 1.0
            row = []
            for iu in range(nu + 1):
                uf = (iu / nu) * 2.0 - 1.0
                th = th_c + uf * dth * corner_taper
                pt = coat_surface_point(z, th) + coat_surface_normal(z, th) * (coat_thick + 0.003)
                row.append(bm_p.verts.new(pt))
            pgrid.append(row)
        for iv in range(nv):
            for iu in range(nu):
                bm_p.faces.new((pgrid[iv][iu], pgrid[iv][iu + 1], pgrid[iv + 1][iu + 1], pgrid[iv + 1][iu]))
        bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
        pmesh = bpy.data.meshes.new(f"Coat_Pocket_{side}_Mesh")
        bm_p.to_mesh(pmesh)
        bm_p.free()
        pocket = bpy.data.objects.new(f"Coat_Pocket_{side}", pmesh)
        pocket.data.materials.append(mats["coat_olive"])
        pocket.data.materials.append(mats["coat_edge"])
        set_smooth(pocket)
        add_solidify_bevel(pocket, thickness=0.011, offset=1.0, bevel_w=0.0026, bevel_seg=2, mat_rim_idx=1)
        link_exclusively(pocket, "Outfit_Upper")
        up["pockets"][side] = pocket

        # Overhanging top pocket flap
        bm_f = bmesh.new()
        fgrid = []
        for iv in range(4):
            vf = iv / 3.0
            z = (z_top - 0.030) + 0.038 * vf
            row = []
            for iu in range(nu + 1):
                uf = (iu / nu) * 2.0 - 1.0
                th = th_c + uf * (dth * 1.06)
                # Slight scalloped center dip on flap bottom
                z_loc = z - (0.008 * (1.0 - uf ** 2) if iv == 0 else 0.0)
                pt = coat_surface_point(z_loc, th) + coat_surface_normal(z_loc, th) * (coat_thick + 0.0155)
                row.append(bm_f.verts.new(pt))
            fgrid.append(row)
        for iv in range(3):
            for iu in range(nu):
                bm_f.faces.new((fgrid[iv][iu], fgrid[iv][iu + 1], fgrid[iv + 1][iu + 1], fgrid[iv + 1][iu]))
        bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)
        fmesh = bpy.data.meshes.new(f"Coat_PocketFlap_{side}_Mesh")
        bm_f.to_mesh(fmesh)
        bm_f.free()
        flap = bpy.data.objects.new(f"Coat_PocketFlap_{side}", fmesh)
        flap.data.materials.append(mats["coat_olive"])
        flap.data.materials.append(mats["coat_edge"])
        set_smooth(flap)
        add_solidify_bevel(flap, thickness=0.007, offset=1.0, bevel_w=0.0022, bevel_seg=2, mat_rim_idx=1)
        link_exclusively(flap, "Outfit_Upper")
        up[f"pocket_flap_{side}"] = flap

        # Tiny brass pocket button
        btn_p = coat_surface_point(z_top - 0.015, th_c) + coat_surface_normal(z_top - 0.015, th_c) * (coat_thick + 0.024)
        btn_n = coat_surface_normal(z_top - 0.015, th_c)
        up["buttons"].extend(build_craft_button(f"Pocket_Button_{side}", btn_p, btn_n, 0.010, mats["metal_brass"], mats["thread_cream"], "Outfit_Upper"))

        # Real 3D U-shaped running stitches around pocket perimeter
        p_samps = []
        inset = 0.011
        for k in range(7):
            z = z_top - 0.024 - (z_top - 0.024 - (z_bot + inset)) * (k / 6.0)
            th = th_c - dth * 0.82
            p_samps.append((coat_surface_point(z, th) + coat_surface_normal(z, th) * (coat_thick + 0.0145), coat_surface_normal(z, th)))
        for k in range(1, 7):
            th = (th_c - dth * 0.82) + (2.0 * dth * 0.82) * (k / 6.0)
            z = z_bot + inset
            p_samps.append((coat_surface_point(z, th) + coat_surface_normal(z, th) * (coat_thick + 0.0145), coat_surface_normal(z, th)))
        for k in range(1, 7):
            z = (z_bot + inset) + (z_top - 0.024 - (z_bot + inset)) * (k / 6.0)
            th = th_c + dth * 0.82
            p_samps.append((coat_surface_point(z, th) + coat_surface_normal(z, th) * (coat_thick + 0.0145), coat_surface_normal(z, th)))
        st_p = build_3d_stitches_along_path(f"Pocket_Stitches_{side}", p_samps, mats["thread_cream"], "Outfit_Upper", dash_len=0.013, gap_len=0.010, radius=0.0022)
        if st_p:
            up["stitches"].append(st_p)

    # 6.5 Sculpted 3D Brass Coat Buttons along right front placket + inner cream shirt buttons
    for idx, bz in enumerate((0.685, 0.585, 0.490)):
        th_btn = coat_open_half_angle(bz) + math.radians(10.5)
        bp = coat_surface_point(bz, th_btn) + coat_surface_normal(bz, th_btn) * (coat_thick + 0.003)
        bn = coat_surface_normal(bz, th_btn)
        up["buttons"].extend(build_craft_button(f"Coat_Button_{idx}", bp, bn, 0.0175, mats["metal_brass"], mats["thread_cream"], "Outfit_Upper"))

    # 6.6 TRUE 3D Arched Running Stitches along Coat Front Edges & Entire Bottom Hem!
    # Left front edge + Bottom 360 hem + Right front edge
    for side, sx in (("L", -1.0), ("R", 1.0)):
        edge_samps = []
        for k in range(22):
            z = 0.454 + (0.835 - 0.454) * (k / 21.0)
            th = sx * (coat_open_half_angle(z) + math.radians(5.5))
            n = coat_surface_normal(z, th)
            edge_samps.append((coat_surface_point(z, th) + n * (coat_thick + 0.0005), n))
        st = build_3d_stitches_along_path(f"Coat_EdgeStitches_{side}", edge_samps, mats["thread_cream"], "Outfit_Upper", dash_len=0.016, gap_len=0.012, radius=0.0025)
        if st:
            up["stitches"].append(st)

    hem_samps = []
    z_hem = 0.455
    oa = coat_open_half_angle(z_hem) + math.radians(5.5)
    for k in range(46):
        th = oa + (2.0 * math.pi - 2.0 * oa) * (k / 45.0)
        n = coat_surface_normal(z_hem, th)
        hem_samps.append((coat_surface_point(z_hem, th) + n * (coat_thick + 0.0005), n))
    st_hem = build_3d_stitches_along_path("Coat_HemStitches", hem_samps, mats["thread_cream"], "Outfit_Upper", dash_len=0.017, gap_len=0.013, radius=0.0025)
    if st_hem:
        up["stitches"].append(st_hem)

    # 6.7 Plush Wrapped 3D Mustard Felt Scarf (Cozy high double-fold wrap + sculpted knot + coat-hugging stitched tail!)
    bm_sc = bmesh.new()
    nu, nv = 40, 14
    sc_rings = []
    for iu in range(nu):
        a = 2.0 * math.pi * iu / nu
        rx_c = 0.124 + 0.007 * math.sin(a * 2.0)
        ry_c = 0.116 + 0.005 * math.cos(a)
        zc = 0.904 + 0.008 * math.sin(a - 0.6)
        center = Vector((rx_c * math.sin(a), -ry_c * math.cos(a), zc))
        rad_out = Vector((math.sin(a), -math.cos(a), 0.0)).normalized()
        ring = []
        for iv in range(nv):
            b = 2.0 * math.pi * iv / nv
            # Plump folded felt cross-section cuddling right up to chin/neck collar
            ro = 0.044 * math.cos(b) * (1.0 + 0.08 * math.sin(b * 2.0))
            zo = 0.041 * math.sin(b)
            ring.append(bm_sc.verts.new(center + rad_out * ro + Vector((0.0, 0.0, zo))))
        sc_rings.append(ring)
    for iu in range(nu):
        iun = (iu + 1) % nu
        for iv in range(nv):
            ivn = (iv + 1) % nv
            bm_sc.faces.new((sc_rings[iu][iv], sc_rings[iun][iv], sc_rings[iun][ivn], sc_rings[iu][ivn]))
    bmesh.ops.recalc_face_normals(bm_sc, faces=bm_sc.faces)
    scmesh = bpy.data.meshes.new("Scarf_NeckWrap_Mesh")
    bm_sc.to_mesh(scmesh)
    bm_sc.free()
    scarf_wrap = bpy.data.objects.new("Scarf_NeckWrap", scmesh)
    scarf_wrap.data.materials.append(mats["scarf_mustard"])
    set_smooth(scarf_wrap)
    add_subsurf(scarf_wrap, 1, 2)
    link_exclusively(scarf_wrap, "Outfit_Upper")
    up["scarf_wrap"] = scarf_wrap

    # Sculpted 3D Scarf Knot Collar where tail exits organically (eliminates flat square cut top seam!)
    bm_kn = bmesh.new()
    bmesh.ops.create_cube(bm_kn, size=1.0)
    for v in bm_kn.verts:
        v.co = Vector((v.co.x * 0.088, v.co.y * 0.056, v.co.z * 0.068))
    bmesh.ops.bevel(bm_kn, geom=list(bm_kn.edges), offset=0.018, segments=3, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm_kn, faces=bm_kn.faces)
    knm = bpy.data.meshes.new("Scarf_Knot_Mesh")
    bm_kn.to_mesh(knm)
    bm_kn.free()
    sknot = bpy.data.objects.new("Scarf_Knot", knm)
    sknot.data.materials.append(mats["scarf_mustard"])
    sknot.location = Vector((-0.072, -0.145, 0.875))
    sknot.rotation_euler = Euler((math.radians(12.0), math.radians(-10.0), math.radians(24.0)))
    set_smooth(sknot)
    add_subsurf(sknot, 1, 1)
    link_exclusively(sknot, "Outfit_Upper")
    up["scarf_knot"] = sknot

    # Draped 3D Mustard Scarf Tail hugging the olive coat closely with inset 3D stitches & cut felt fringes!
    bm_st = bmesh.new()
    n_l, n_w = 14, 6
    st_grid = []
    tail_edge_l, tail_edge_r = [], []
    tail_bot_pts = []
    for il in range(n_l + 1):
        u = il / n_l  # 0 inside scarf knot Z=0.878, 1 at fringed bottom tip Z=0.618
        z = 0.878 - u * 0.260
        th_c = math.radians(-28.0 - 6.0 * math.sin(u * math.pi * 0.9))
        half_w = 0.036 + 0.012 * u
        # Conformal close drape over coat + lapel (hugging chest naturally, never floating flat in side view!)
        lift = coat_thick + 0.011 + 0.006 * math.sin(u * math.pi)
        row = []
        for iw in range(n_w + 1):
            wf = (iw / n_w) * 2.0 - 1.0
            th = th_c + wf * (half_w / 0.19)
            z_clamped = max(0.45, min(0.85, z))
            n = coat_surface_normal(z_clamped, th)
            pt = coat_surface_point(z_clamped, th) + n * (lift + 0.0025 * (1.0 - wf ** 2))
            if z > 0.850:
                pt.z = z
            row.append(bm_st.verts.new(pt))
            # Inset stitches onto front felt face (iw == 1 and iw == n_w - 1, NEVER poking sideways off edges!)
            if iw == 1 and 0.14 <= u <= 0.94:
                tail_edge_l.append((pt + n * 0.0085, n))
            elif iw == n_w - 1 and 0.14 <= u <= 0.94:
                tail_edge_r.append((pt + n * 0.0085, n))
            if il == n_l:
                tail_bot_pts.append((pt, n))
        st_grid.append(row)
    for il in range(n_l):
        for iw in range(n_w):
            bm_st.faces.new((st_grid[il][iw], st_grid[il][iw + 1], st_grid[il + 1][iw + 1], st_grid[il + 1][iw]))
    bmesh.ops.recalc_face_normals(bm_st, faces=bm_st.faces)
    stmesh = bpy.data.meshes.new("Scarf_Tail_Mesh")
    bm_st.to_mesh(stmesh)
    bm_st.free()
    scarf_tail = bpy.data.objects.new("Scarf_Tail", stmesh)
    scarf_tail.data.materials.append(mats["scarf_mustard"])
    scarf_tail.data.materials.append(mats["scarf_edge"])
    set_smooth(scarf_tail)
    add_solidify_bevel(scarf_tail, thickness=0.0085, offset=1.0, bevel_w=0.0024, bevel_seg=2, mat_rim_idx=1)
    add_subsurf(scarf_tail, 1, 1)
    link_exclusively(scarf_tail, "Outfit_Upper")
    up["scarf_tail"] = scarf_tail

    # Cute sculpted felt fringe tassels hanging gently off scarf bottom edge
    bm_fr = bmesh.new()
    for fi in range(5):
        f_idx = min(len(tail_bot_pts) - 1, int(round(fi * (len(tail_bot_pts) - 1) / 4.0)))
        bp, bn = tail_bot_pts[f_idx]
        p0 = bp + bn * 0.004
        p1 = p0 + Vector((0.0, 0.0, -0.028)) + bn * 0.004
        vec = p1 - p0
        xf = vec.to_track_quat("Z", "Y").to_matrix().to_4x4()
        xf.translation = (p0 + p1) * 0.5
        bmesh.ops.create_cone(bm_fr, cap_ends=True, cap_tris=False, segments=8, radius1=0.0045, radius2=0.0035, depth=vec.length, matrix=xf)
    bmesh.ops.recalc_face_normals(bm_fr, faces=bm_fr.faces)
    frm = bpy.data.meshes.new("Scarf_Fringes_Mesh")
    bm_fr.to_mesh(frm)
    bm_fr.free()
    fringes = bpy.data.objects.new("Scarf_Fringes", frm)
    fringes.data.materials.append(mats["scarf_mustard"])
    set_smooth(fringes)
    link_exclusively(fringes, "Outfit_Upper")
    up["scarf_fringes"] = fringes

    # 3D Cream Stitches neatly inset on scarf tail face
    for sname, samps in (("Scarf_Stitches_L", tail_edge_l), ("Scarf_Stitches_R", tail_edge_r)):
        st_sc = build_3d_stitches_along_path(sname, samps, mats["thread_cream"], "Outfit_Upper", dash_len=0.012, gap_len=0.010, radius=0.0020)
        if st_sc:
            up["stitches"].append(st_sc)

    # 6.8 Tapered Sculpted 3D Coat Sleeves + Rolled Felt Cuffs (Relaxed A-Pose, ZERO Clipping with Coat/Pockets!)
    for side, sx in (("L", -1.0), ("R", 1.0)):
        sh = Vector((sx * 0.175, 0.0, 0.808))
        el = Vector((sx * 0.295, 0.008, 0.655))
        wr = Vector((sx * 0.352, -0.022, 0.525))

        # Smooth quadratic Bezier sleeve spine from shoulder -> elbow -> wrist cuff
        sl_rings = []
        n_rings = 16
        for i in range(n_rings + 1):
            u = i / n_rings
            # Smooth path through shoulder -> elbow -> wrist
            if u <= 0.5:
                f = u * 2.0
                c = sh.lerp(el, f)
                tan = (el - sh).normalized()
            else:
                f = (u - 0.5) * 2.0
                c = el.lerp(wr, f)
                tan = (wr - el).normalized()
            if 0.38 < u < 0.62:
                # Blend tangent smoothly across elbow
                bf = (u - 0.38) / 0.24
                tan = (el - sh).normalized().lerp((wr - el).normalized(), bf).normalized()

            # Rounded shoulder puff tapering cleanly down to wrist cuff
            rad = 0.068 * (1.0 - 0.34 * u) + 0.010 * math.sin(u * math.pi * 0.8)
            if u < 0.08:
                rad *= 0.85
            ref = Vector((0, 1, 0))
            xd = ref.cross(tan).normalized()
            yd = tan.cross(xd).normalized()
            ring = [c + (xd * math.cos(2 * math.pi * s / 20) + yd * math.sin(2 * math.pi * s / 20)) * rad for s in range(20)]
            sl_rings.append(ring)

        sleeve = build_lofted_tube(f"Sleeve_3D_{side}", sl_rings, mats["coat_olive"], "Outfit_Upper", cap_start=True, cap_end=True)
        add_subsurf(sleeve, 1, 1)
        up["sleeves"][side] = sleeve

        # Turned-back oatmeal/mustard rolled felt wrist cuff sitting cleanly around end of sleeve
        arm_dir = (wr - el).normalized()
        cuff_rings = []
        ref = Vector((0, 1, 0))
        xd = ref.cross(arm_dir).normalized()
        yd = arm_dir.cross(xd).normalized()
        for frac, rad in ((-0.036, 0.046), (-0.028, 0.055), (-0.008, 0.056), (0.002, 0.048)):
            c = wr + arm_dir * frac
            cuff_rings.append([c + (xd * math.cos(2 * math.pi * s / 20) + yd * math.sin(2 * math.pi * s / 20)) * rad for s in range(20)])
        cuff = build_lofted_tube(f"Sleeve_Cuff_{side}", cuff_rings, mats["coat_edge"], "Outfit_Upper", cap_start=True, cap_end=True)
        add_subsurf(cuff, 1, 1)
        up[f"cuff_{side}"] = cuff

    return up


# =============================================================================
# 7. Outfit_Lower: Tailored 3D Trousers (Zero White Knee Circles!), Ankle Springs & Sculpted Laced Boots
# =============================================================================

def build_outfit_lower(mats: dict) -> dict:
    low = {"legs": {}, "ankle_springs": {}, "boots": {}}

    # 7.1 Sealed Pelvis / Trouser Waist Block (Z = 0.420 .. 0.565 — completely tucked inside coat hem, ZERO waist gap!)
    pelvis_rings = []
    for i in range(8):
        u = i / 7.0
        z = 0.425 + u * 0.145
        rx = 0.190 + 0.010 * math.sin(u * math.pi)
        ry = 0.138 + 0.008 * math.sin(u * math.pi)
        pelvis_rings.append([Vector((rx * math.sin(2 * math.pi * s / 28), -ry * math.cos(2 * math.pi * s / 28), z)) for s in range(28)])
    pelvis = build_lofted_tube("Trousers_Pelvis", pelvis_rings, mats["pants_earth"], "Outfit_Lower")
    add_subsurf(pelvis, 1, 1)
    low["pelvis"] = pelvis

    for side, sx in (("L", -1.0), ("R", 1.0)):
        # 7.2 Continuous Smooth Tapered 3D Trouser Leg (Hip Z=0.495 -> Knee Z=0.315 -> Stitched Cuff Z=0.165, ZERO knee discs!)
        leg_rings = []
        n_r = 16
        for i in range(n_r + 1):
            u = i / n_r
            z = 0.495 - u * 0.330  # top to bottom cuff
            # Slight natural stance taper + subtle cozy knee bend contour
            x_c = sx * (0.106 + 0.010 * u)
            y_c = -0.008 * math.sin(u * math.pi)
            rx = 0.078 - 0.022 * u
            ry = 0.076 - 0.020 * u
            leg_rings.append([Vector((x_c + rx * math.cos(2 * math.pi * s / 22), y_c + ry * math.sin(2 * math.pi * s / 22), z)) for s in range(22)])
        leg = build_lofted_tube(f"Trousers_Leg_{side}", leg_rings, mats["pants_earth"], "Outfit_Lower")
        add_subsurf(leg, 1, 1)
        low["legs"][side] = leg

        # Folded thick trouser ankle cuff band (Z = 0.162 .. 0.195)
        cuff_rings = []
        for z, r in ((0.195, 0.056), (0.192, 0.063), (0.166, 0.063), (0.162, 0.052)):
            cuff_rings.append([Vector((sx * 0.116 + r * math.cos(2 * math.pi * s / 22), r * math.sin(2 * math.pi * s / 22), z)) for s in range(22)])
        lcuff = build_lofted_tube(f"Trousers_Cuff_{side}", cuff_rings, mats["pants_earth"], "Outfit_Lower")
        add_subsurf(lcuff, 1, 1)
        low[f"leg_cuff_{side}"] = lcuff

        # 7.3 Delicate Brass Coiled Craft Spring Ankle Joint + Inner Wood Dowel (Z = 0.118 .. 0.172)
        low["ankle_springs"][side] = build_helical_spring(
            f"Ankle_CraftSpring_{side}",
            Vector((sx * 0.116, 0.004, 0.118)),
            Vector((sx * 0.116, 0.004, 0.172)),
            coil_radius=0.029,
            wire_radius=0.0045,
            turns=4.0,
            mat=mats["metal_brass"],
            col_name="Outfit_Lower",
        )
        core_rings = [
            [Vector((sx * 0.116 + 0.018 * math.cos(2 * math.pi * s / 14), 0.004 + 0.018 * math.sin(2 * math.pi * s / 14), z)) for s in range(14)]
            for z in (0.105, 0.180)
        ]
        low[f"ankle_core_{side}"] = build_lofted_tube(f"Ankle_WoodCore_{side}", core_rings, mats["wood_craft"], "Outfit_Lower")

        # 7.4 Sculpted 3D Organic Rounded Storybook Boots with Thick Sole, Welted Rim, Tongue, Brass Eyelets & 3D Shoelaces!
        bx = sx * 0.116

        # (a) Thick Sculpted Crepe/Rubber Sole resting EXACTLY flat on Z = 0.000
        def shoe_outline_pt(a: float, z: float, expand: float = 0.0) -> Vector:
            # Peanut/boot footprint: rounded bulbous toe (-Y = -0.170), neat heel (+Y = +0.072)
            # a=0 -> front toe (-Y), a=pi -> back heel (+Y)
            ca, sa = math.cos(a), math.sin(a)
            y_base = -0.168 * max(0.0, ca) + 0.070 * max(0.0, -ca) - 0.045 * (1.0 - abs(ca))
            # Smooth continuous parametric footprint
            y = -0.048 - 0.118 * ca
            # Wider bulbous toe box, gentle arch waist pinch, rounded heel
            w_toe = 0.074 if ca > 0 else 0.056
            waist = 1.0 - 0.12 * math.exp(-((ca + 0.15) / 0.35) ** 2)
            rx = (w_toe * waist + expand) * (1.0 + 0.06 * math.sin(a * 2.0) * sx)
            x = bx + rx * sa
            return Vector((x, y - expand * ca * 0.85, z))

        sole_rings = [
            [shoe_outline_pt(2 * math.pi * s / 28, 0.000, 0.003) for s in range(28)],
            [shoe_outline_pt(2 * math.pi * s / 28, 0.006, 0.007) for s in range(28)],
            [shoe_outline_pt(2 * math.pi * s / 28, 0.025, 0.007) for s in range(28)],
            [shoe_outline_pt(2 * math.pi * s / 28, 0.030, 0.003) for s in range(28)],
        ]
        sole = build_lofted_tube(f"Boot_Sole_{side}", sole_rings, mats["shoe_sole"], "Outfit_Lower")
        add_subsurf(sole, 1, 1)
        low[f"boot_sole_{side}"] = sole

        # (b) Sculpted Curved Leather/Felt Boot Upper Dome (NOT a cube! Smooth rounded toe dome rising into cozy ankle shaft)
        upper_rings = []
        levels = [
            (0.026, 0.000, 0.000, 1.00),
            (0.048, -0.002, 0.000, 1.01),
            (0.072, -0.006, 0.012, 0.96),
            (0.092, -0.010, 0.042, 0.86),
            (0.112, -0.012, 0.078, 0.74),
            (0.128, -0.014, 0.088, 0.68),
        ]
        for z, exp, front_pull, x_sc in levels:
            ring = []
            for s in range(28):
                a = 2.0 * math.pi * s / 28
                pt = shoe_outline_pt(a, z, exp)
                # Pull front toe-box back smoothly as we rise from toe dome into ankle vamp
                ca = math.cos(a)
                if ca > 0:
                    pt.y += front_pull * (ca ** 1.35)
                pt.x = bx + (pt.x - bx) * x_sc
                ring.append(pt)
            upper_rings.append(ring)
        boot_up = build_lofted_tube(f"Boot_Upper_{side}", upper_rings, mats["leather_brown"], "Outfit_Lower")
        add_subsurf(boot_up, 1, 2)
        low["boots"][side] = boot_up

        # (c) Padded Rolled Felt Ankle Collar Cuff around top of boot
        col_rings = []
        for iu in range(24):
            a = 2.0 * math.pi * iu / 24
            cx = bx + 0.050 * math.cos(a)
            cy = 0.004 + 0.054 * math.sin(a)
            cz = 0.126
            rad_v = Vector((math.cos(a), math.sin(a), 0.0))
            col_rings.append([Vector((cx, cy, cz)) + rad_v * (0.012 * math.cos(2 * math.pi * iv / 10)) + Vector((0, 0, 0.012 * math.sin(2 * math.pi * iv / 10))) for iv in range(10)])
        bm_bc = bmesh.new()
        vr = [[bm_bc.verts.new(p) for p in r] for r in col_rings]
        for iu in range(24):
            iun = (iu + 1) % 24
            for iv in range(10):
                ivn = (iv + 1) % 10
                bm_bc.faces.new((vr[iu][iv], vr[iun][iv], vr[iun][ivn], vr[iu][ivn]))
        bmesh.ops.recalc_face_normals(bm_bc, faces=bm_bc.faces)
        bcmesh = bpy.data.meshes.new(f"Boot_Collar_{side}_Mesh")
        bm_bc.to_mesh(bcmesh)
        bm_bc.free()
        bcol = bpy.data.objects.new(f"Boot_Collar_{side}", bcmesh)
        bcol.data.materials.append(mats["shirt_oat"])
        set_smooth(bcol)
        add_subsurf(bcol, 1, 1)
        link_exclusively(bcol, "Outfit_Lower")
        low[f"boot_collar_{side}"] = bcol

        # (d) Raised 3D Criss-Cross Shoelaces + Brass Eyelets + Bow cleanly proud of outer boot instep!
        bm_lace = bmesh.new()
        bm_eye = bmesh.new()
        # Computed strictly outside Boot_Upper vamp slope (z=0.072 -> y=-0.149, z=0.092 -> y=-0.119, z=0.112 -> y=-0.083)
        lace_rows = [
            (0.076, -0.144, 0.031),
            (0.092, -0.122, 0.030),
            (0.108, -0.095, 0.028),
        ]
        for lz, ly, lx_off in lace_rows:
            for esx in (-1.0, 1.0):
                xf = Euler((math.radians(52.0), 0.0, 0.0)).to_matrix().to_4x4()
                xf.translation = Vector((bx + esx * lx_off, ly + 0.005, lz))
                bmesh.ops.create_cone(bm_eye, cap_ends=True, cap_tris=False, segments=12, radius1=0.0058, radius2=0.0058, depth=0.005, matrix=xf)

        def add_cord(p0: Vector, p1: Vector, rad: float = 0.0040):
            mid = (p0 + p1) * 0.5 + Vector((0.0, -0.007, 0.005))
            pts = [p0, mid, p1]
            for k in range(2):
                v = pts[k + 1] - pts[k]
                xf = v.to_track_quat("Z", "Y").to_matrix().to_4x4()
                xf.translation = (pts[k] + pts[k + 1]) * 0.5
                bmesh.ops.create_cone(bm_lace, cap_ends=True, cap_tris=False, segments=8, radius1=rad, radius2=rad, depth=v.length, matrix=xf)

        for r_i in range(len(lace_rows)):
            z0, y0, w0 = lace_rows[r_i]
            add_cord(Vector((bx - w0, y0, z0)), Vector((bx + w0, y0, z0)), 0.0042)
            if r_i + 1 < len(lace_rows):
                z1, y1, w1 = lace_rows[r_i + 1]
                add_cord(Vector((bx - w0, y0, z0)), Vector((bx + w1, y1, z1)), 0.0038)
                add_cord(Vector((bx + w0, y0, z0)), Vector((bx - w1, y1, z1)), 0.0038)

        # Cute knotted bow loops sitting proudly on top vamp row
        top_c = Vector((bx, -0.090, 0.114))
        for bsx in (-1.0, 1.0):
            add_cord(top_c, top_c + Vector((bsx * 0.026, -0.014, 0.011)), 0.0038)
            add_cord(top_c + Vector((bsx * 0.026, -0.014, 0.011)), top_c + Vector((bsx * 0.016, -0.022, -0.006)), 0.0036)

        bmesh.ops.recalc_face_normals(bm_lace, faces=bm_lace.faces)
        lmesh = bpy.data.meshes.new(f"Boot_Laces_{side}_Mesh")
        bm_lace.to_mesh(lmesh)
        bm_lace.free()
        laces = bpy.data.objects.new(f"Boot_Laces_{side}", lmesh)
        laces.data.materials.append(mats["thread_cream"])
        set_smooth(laces)
        link_exclusively(laces, "Outfit_Lower")
        low[f"boot_laces_{side}"] = laces

        bmesh.ops.recalc_face_normals(bm_eye, faces=bm_eye.faces)
        eym = bpy.data.meshes.new(f"Boot_Eyelets_{side}_Mesh")
        bm_eye.to_mesh(eym)
        bm_eye.free()
        eyelets = bpy.data.objects.new(f"Boot_Eyelets_{side}", eym)
        eyelets.data.materials.append(mats["metal_brass"])
        set_smooth(eyelets)
        link_exclusively(eyelets, "Outfit_Lower")
        low[f"boot_eyelets_{side}"] = eyelets

    return low


# =============================================================================
# 8. Accessories_Backpack: Modular Diorama Felt Backpack, Leather Straps, Buckles & Rolled Scroll
# =============================================================================

def build_accessories_backpack(mats: dict) -> list:
    items = []
    # Flush cozy contact against olive coat back (ZERO daylight gap, ZERO clipping!)
    bp_y0 = 0.146
    bp_loc = Vector((0.0, bp_y0 + 0.072, 0.675))

    # 8.1 Rounded Beveled Burgundy Felt Backpack Body
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        # Slightly wider cozy bottom, gently rounded top dome
        taper_x = 0.92 if v.co.z > 0 else 1.05
        taper_y = 0.88 if v.co.z > 0 else 1.04
        v.co = Vector((v.co.x * 0.270 * taper_x, v.co.y * 0.142 * taper_y, v.co.z * 0.285))
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.032, segments=3, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh_d = bpy.data.meshes.new("Backpack_Body_Mesh")
    bm.to_mesh(bmesh_d)
    bm.free()
    bp = bpy.data.objects.new("Backpack_Body", bmesh_d)
    bp.data.materials.append(mats["burgundy"])
    bp.location = bp_loc
    set_smooth(bp)
    add_subsurf(bp, 1, 1)
    link_exclusively(bp, "Accessories_Backpack")
    items.append(bp)

    # 8.2 Overlapping Top Flap + Stitches
    bm_f = bmesh.new()
    bmesh.ops.create_cube(bm_f, size=1.0)
    for v in bm_f.verts:
        v.co = Vector((v.co.x * 0.278, v.co.y * 0.156, v.co.z * 0.115))
    bmesh.ops.bevel(bm_f, geom=list(bm_f.edges), offset=0.022, segments=3, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)
    fmesh = bpy.data.meshes.new("Backpack_Flap_Mesh")
    bm_f.to_mesh(fmesh)
    bm_f.free()
    flap = bpy.data.objects.new("Backpack_Flap", fmesh)
    flap.data.materials.append(mats["burgundy"])
    flap.location = bp_loc + Vector((0.0, 0.008, 0.095))
    flap.rotation_euler = Euler((math.radians(8.0), 0.0, 0.0))
    set_smooth(flap)
    add_subsurf(flap, 1, 1)
    link_exclusively(flap, "Accessories_Backpack")
    items.append(flap)

    # 8.3 Two Earthy Leather Buckle Straps + Warm Brass Buckles on Back of Pack
    for side, sx in (("L", -1.0), ("R", 1.0)):
        bm_s = bmesh.new()
        bmesh.ops.create_cube(bm_s, size=1.0)
        for v in bm_s.verts:
            v.co = Vector((v.co.x * 0.028, v.co.y * 0.016, v.co.z * 0.215))
        bmesh.ops.bevel(bm_s, geom=list(bm_s.edges), offset=0.004, segments=2, affect="EDGES")
        bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
        sm = bpy.data.meshes.new(f"Backpack_FrontStrap_{side}_Mesh")
        bm_s.to_mesh(sm)
        bm_s.free()
        strap = bpy.data.objects.new(f"Backpack_FrontStrap_{side}", sm)
        strap.data.materials.append(mats["leather_brown"])
        strap.location = bp_loc + Vector((sx * 0.072, 0.074, 0.015))
        set_smooth(strap)
        link_exclusively(strap, "Accessories_Backpack")
        items.append(strap)

        # Warm brass rectangular craft buckle
        bm_bk = bmesh.new()
        bmesh.ops.create_cube(bm_bk, size=1.0)
        for v in bm_bk.verts:
            v.co = Vector((v.co.x * 0.038, v.co.y * 0.020, v.co.z * 0.032))
        bmesh.ops.bevel(bm_bk, geom=list(bm_bk.edges), offset=0.004, segments=2, affect="EDGES")
        bmesh.ops.recalc_face_normals(bm_bk, faces=bm_bk.faces)
        bkm = bpy.data.meshes.new(f"Backpack_Buckle_{side}_Mesh")
        bm_bk.to_mesh(bkm)
        bm_bk.free()
        buckle = bpy.data.objects.new(f"Backpack_Buckle_{side}", bkm)
        buckle.data.materials.append(mats["metal_brass"])
        buckle.location = bp_loc + Vector((sx * 0.072, 0.079, -0.025))
        set_smooth(buckle)
        link_exclusively(buckle, "Accessories_Backpack")
        items.append(buckle)

        # Curved Conformal Leather Shoulder Straps arching cleanly over outer shoulders (ZERO lapel/coat clipping!)
        def strap_pt(z, th_deg, extra=0.022):
            th = math.radians(sx * th_deg)
            return coat_surface_point(z, th) + coat_surface_normal(z, th) * extra

        sh_pts = [
            Vector((sx * 0.102, bp_y0 + 0.018, 0.798)),
            Vector((sx * 0.125, 0.095, 0.858)),
            Vector((sx * 0.138, 0.000, 0.870)),
            strap_pt(0.835, 58.0, 0.022),
            strap_pt(0.755, 62.0, 0.022),
            strap_pt(0.675, 76.0, 0.022),
            strap_pt(0.615, 112.0, 0.022),
            Vector((sx * 0.112, bp_y0 + 0.018, 0.578)),
        ]
        # Build smooth ribbon strap along sh_pts
        sh_rings = []
        for k, pt in enumerate(sh_pts):
            if k == 0:
                tan = (sh_pts[1] - sh_pts[0]).normalized()
            elif k == len(sh_pts) - 1:
                tan = (sh_pts[-1] - sh_pts[-2]).normalized()
            else:
                tan = (sh_pts[k + 1] - sh_pts[k - 1]).normalized()
            out_v = Vector((pt.x, pt.y, pt.z - 0.70)).normalized()
            side_v = tan.cross(out_v).normalized()
            out_v = side_v.cross(tan).normalized()
            w, th_s = 0.016, 0.0065
            sh_rings.append([
                pt - side_v * w - out_v * th_s,
                pt + side_v * w - out_v * th_s,
                pt + side_v * w + out_v * th_s,
                pt - side_v * w + out_v * th_s,
            ])
        sh_strap = build_lofted_tube(f"Backpack_ShoulderStrap_{side}", sh_rings, mats["leather_brown"], "Accessories_Backpack")
        add_subsurf(sh_strap, 1, 1)
        items.append(sh_strap)

    # 8.4 Rolled Cardstock Storybook Scroll strapped across top of backpack
    scroll_rings = []
    for i in range(10):
        u = i / 9.0
        x = -0.145 + u * 0.290
        r = 0.034
        scroll_rings.append([Vector((x, bp_loc.y + 0.010 + r * math.cos(2 * math.pi * s / 18), bp_loc.z + 0.172 + r * math.sin(2 * math.pi * s / 18))) for s in range(18)])
    scroll = build_lofted_tube("Backpack_CardstockScroll", scroll_rings, mats["paper_map"], "Accessories_Backpack")
    add_subsurf(scroll, 1, 1)
    items.append(scroll)

    # Mustard tie-ribbons holding scroll
    for side, sx in (("L", -1.0), ("R", 1.0)):
        tie_rings = []
        for x in (sx * 0.072 - 0.008, sx * 0.072 + 0.008):
            r = 0.037
            tie_rings.append([Vector((x, bp_loc.y + 0.010 + r * math.cos(2 * math.pi * s / 18), bp_loc.z + 0.172 + r * math.sin(2 * math.pi * s / 18))) for s in range(18)])
        items.append(build_lofted_tube(f"Backpack_ScrollTie_{side}", tie_rings, mats["scarf_mustard"], "Accessories_Backpack"))

    return items


# =============================================================================
# 9. Clean Organized Armature & Non-Destructive Weight Binding
# =============================================================================

def bind_single_bone(obj, arm_obj, bone_name: str):
    """Rigid single-bone binding via Armature modifier (zero coordinate shift, preserves Shape Keys & craft bevels!)."""
    if obj is None or obj.type != "MESH":
        return
    obj.parent = arm_obj
    vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
    all_idx = [v.index for v in obj.data.vertices]
    if all_idx:
        vg.add(all_idx, 1.0, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True


def bind_smooth_z_bones(obj, arm_obj, bone_zones: list):
    """Smooth vertical height-blended weights across spine/torso/legs (bone_zones: [(bone_name, z_center, falloff)])."""
    if obj is None or obj.type != "MESH":
        return
    obj.parent = arm_obj
    vgs = {bn: (obj.vertex_groups.get(bn) or obj.vertex_groups.new(name=bn)) for bn, _, _ in bone_zones}
    wm = obj.matrix_world
    for v in obj.data.vertices:
        wz = (wm @ v.co).z
        weights = []
        for bn, zc, sigma in bone_zones:
            w = math.exp(-((wz - zc) / sigma) ** 2)
            weights.append((bn, w))
        tot = sum(w for _, w in weights) or 1.0
        for bn, w in weights:
            nw = w / tot
            if nw > 0.01:
                vgs[bn].add([v.index], nw, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True


def bind_arm_sleeve(obj, arm_obj, side: str, sx: float):
    """Smooth capsule-axis weights for upper arm + forearm sleeve so elbow bends naturally without pinching."""
    if obj is None or obj.type != "MESH":
        return
    obj.parent = arm_obj
    vg_u = obj.vertex_groups.new(name=f"UpperArm_{side}")
    vg_f = obj.vertex_groups.new(name=f"Forearm_{side}")
    el = Vector((sx * 0.295, 0.008, 0.655))
    sh = Vector((sx * 0.175, 0.0, 0.808))
    wr = Vector((sx * 0.352, -0.022, 0.525))
    axis = (wr - sh).normalized()
    el_proj = (el - sh).dot(axis)
    wm = obj.matrix_world
    for v in obj.data.vertices:
        p = wm @ v.co
        d = (p - sh).dot(axis)
        # Smooth sigmoid blend over +/-4.5 cm around elbow
        t = 1.0 / (1.0 + math.exp(-(d - el_proj) / 0.025))
        if 1.0 - t > 0.01:
            vg_u.add([v.index], 1.0 - t, "REPLACE")
        if t > 0.01:
            vg_f.add([v.index], t, "REPLACE")
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_deform_preserve_volume = True


def build_armature_and_bind(body, face, hair, hat, upper, lower, backpack):
    arm_data = bpy.data.armatures.new("MasterPuppet_Armature")
    arm_data.display_type = "STICK"
    arm_obj = bpy.data.objects.new("MasterPuppet_Rig", arm_data)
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

    b_root = add_b("Root", (0, 0, 0), (0, 0, 0.22))
    b_pelvis = add_b("Pelvis", (0, 0, 0.48), (0, 0, 0.60), b_root)
    b_spine = add_b("Spine", (0, 0, 0.60), (0, 0, 0.74), b_pelvis, connect=True)
    b_chest = add_b("Chest", (0, 0, 0.74), (0, 0, 0.87), b_spine, connect=True)
    b_neck = add_b("Neck", (0, 0, 0.87), (0, 0, 0.96), b_chest, connect=True)
    b_head = add_b("Head", (0, 0, 0.96), (0, 0, 1.49), b_neck, connect=True)

    # Secondary modular accessory bones
    add_b("ScarfTail", (-0.105, -0.165, 0.86), (-0.125, -0.185, 0.61), b_chest)
    add_b("Backpack", (0.0, 0.175, 0.68), (0.0, 0.320, 0.68), b_chest)

    for side, sx in (("L", -1.0), ("R", 1.0)):
        b_sh = add_b(f"Shoulder_{side}", (sx * 0.08, 0.0, 0.82), (sx * 0.175, 0.0, 0.808), b_chest)
        b_ua = add_b(f"UpperArm_{side}", (sx * 0.175, 0.0, 0.808), (sx * 0.295, 0.008, 0.655), b_sh, connect=True)
        b_fa = add_b(f"Forearm_{side}", (sx * 0.295, 0.008, 0.655), (sx * 0.358, -0.025, 0.512), b_ua, connect=True)
        add_b(f"Hand_{side}", (sx * 0.358, -0.025, 0.512), (sx * 0.388, -0.048, 0.415), b_fa, connect=True)

        b_th = add_b(f"Thigh_{side}", (sx * 0.112, 0.0, 0.485), (sx * 0.115, -0.006, 0.315), b_pelvis)
        b_sn = add_b(f"Shin_{side}", (sx * 0.115, -0.006, 0.315), (sx * 0.116, 0.004, 0.145), b_th, connect=True)
        add_b(f"Foot_{side}", (sx * 0.116, 0.004, 0.145), (sx * 0.116, -0.145, 0.032), b_sn, connect=True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Bind Body_Base
    bind_single_bone(body["head"], arm_obj, "Head")
    bind_single_bone(body["nose"], arm_obj, "Head")
    for side in ("L", "R"):
        bind_single_bone(body["ears"][side], arm_obj, "Head")
        bind_single_bone(body["wrist_springs"][side], arm_obj, f"Forearm_{side}")
        bind_single_bone(body[f"wrist_core_{side}"], arm_obj, f"Forearm_{side}")
        bind_single_bone(body["hands"][side], arm_obj, f"Hand_{side}")
    bind_single_bone(body["neck"], arm_obj, "Neck")
    bind_single_bone(body["neck_joint_ring"], arm_obj, "Neck")
    bind_smooth_z_bones(body["torso"], arm_obj, [("Pelvis", 0.53, 0.11), ("Spine", 0.67, 0.11), ("Chest", 0.82, 0.11)])

    # Bind Face_Rig (Head bone; Shape Keys evaluate cleanly BEFORE Armature!)
    bind_single_bone(face["mouth"], arm_obj, "Head")
    for side in ("L", "R"):
        bind_single_bone(face["eyes"][side], arm_obj, "Head")
        bind_single_bone(face["lids_upper"][side], arm_obj, "Head")
        bind_single_bone(face["lids_lower"][side], arm_obj, "Head")
        bind_single_bone(face["brows"][side], arm_obj, "Head")
        bind_single_bone(face["cheeks"][side], arm_obj, "Head")

    # Bind Hair_Slots & Hat_Slots to Head
    for obj in hair:
        bind_single_bone(obj, arm_obj, "Head")
    for obj in hat:
        bind_single_bone(obj, arm_obj, "Head")

    # Bind Outfit_Upper
    coat_zones = [("Pelvis", 0.50, 0.12), ("Spine", 0.66, 0.12), ("Chest", 0.81, 0.11)]
    bind_smooth_z_bones(upper["coat"], arm_obj, coat_zones)
    bind_single_bone(upper["shirt_collar"], arm_obj, "Chest")
    bind_single_bone(upper["scarf_wrap"], arm_obj, "Neck")
    bind_single_bone(upper["scarf_knot"], arm_obj, "Chest")
    bind_single_bone(upper["scarf_tail"], arm_obj, "ScarfTail")
    bind_single_bone(upper["scarf_fringes"], arm_obj, "ScarfTail")
    for side, sx in (("L", -1.0), ("R", 1.0)):
        bind_single_bone(upper[f"lapel_{side}"], arm_obj, "Chest")
        bind_single_bone(upper["pockets"][side], arm_obj, "Pelvis")
        bind_single_bone(upper[f"pocket_flap_{side}"], arm_obj, "Pelvis")
        bind_arm_sleeve(upper["sleeves"][side], arm_obj, side, sx)
        bind_single_bone(upper[f"cuff_{side}"], arm_obj, f"Forearm_{side}")
    for b_obj in upper["buttons"]:
        bind_smooth_z_bones(b_obj, arm_obj, coat_zones)
    for st_obj in upper["stitches"]:
        if "Scarf" in st_obj.name:
            bind_single_bone(st_obj, arm_obj, "ScarfTail")
        else:
            bind_smooth_z_bones(st_obj, arm_obj, coat_zones)

    # Bind Outfit_Lower
    bind_single_bone(lower["pelvis"], arm_obj, "Pelvis")
    for side in ("L", "R"):
        bind_smooth_z_bones(lower["legs"][side], arm_obj, [(f"Thigh_{side}", 0.41, 0.10), (f"Shin_{side}", 0.23, 0.10)])
        bind_single_bone(lower[f"leg_cuff_{side}"], arm_obj, f"Shin_{side}")
        bind_single_bone(lower["ankle_springs"][side], arm_obj, f"Shin_{side}")
        bind_single_bone(lower[f"ankle_core_{side}"], arm_obj, f"Shin_{side}")
        for key in (f"boot_sole_{side}", f"boot_collar_{side}", f"boot_laces_{side}", f"boot_eyelets_{side}"):
            bind_single_bone(lower[key], arm_obj, f"Foot_{side}")
        bind_single_bone(lower["boots"][side], arm_obj, f"Foot_{side}")

    # Bind Accessories_Backpack
    for obj in backpack:
        if "ShoulderStrap" in obj.name:
            bind_single_bone(obj, arm_obj, "Chest")
        else:
            bind_single_bone(obj, arm_obj, "Backpack")

    return arm_obj


# =============================================================================
# 10. Clean Look-Dev Verification Studio (3-Point Daylight Diorama, AgX, EEVEE Raytracing/GTAO)
# =============================================================================

def configure_lookdev_scene(sc, samples: int = 48):
    # Engine: BLENDER_EEVEE (Blender 5.2 / 5.3) with Raytracing + Fast GI (GTAO) + Crisp Shadows
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x = 1080
    sc.render.resolution_y = 1080
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    _try(sc.render.image_settings, "compression", 15)

    ee = sc.eevee
    _try(ee, "taa_render_samples", samples)
    _try(ee, "use_raytracing", True)
    _try(ee, "use_fast_gi", True)
    _try(ee, "fast_gi_method", "GLOBAL_ILLUMINATION")
    _try(ee, "fast_gi_distance", 0.55)
    _try(ee, "fast_gi_ray_count", 2)
    _try(ee, "fast_gi_step_count", 12)
    _try(ee, "use_shadows", True)
    _try(ee, "shadow_ray_count", 2)
    _try(ee, "shadow_step_count", 10)
    _try(ee, "shadow_resolution_scale", 1.0)
    _try(ee, "shadow_pool_size", "512")

    # AgX Color Management (balanced earthy studio contrast, zero neon, zero exaggerated bloom!)
    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast")
    _try(sc.view_settings, "exposure", -0.08)

    # Soft neutral daylight studio world
    w = bpy.data.worlds.new("LookDev_DaylightWorld")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*hex_to_linear_rgb("#8C857D"), 1.0)
    ramp.color_ramp.elements[1].position = 0.72
    ramp.color_ramp.elements[1].color = (*hex_to_linear_rgb("#C9D6E4"), 1.0)
    L.new(sep.outputs["Z"], ramp.inputs["Fac"])
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.36
    L.new(ramp.outputs["Color"], bg.inputs["Color"])
    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs["Background"], out.inputs["Surface"])

    # 360-degree Seamless Warm-Gray Diorama Studio Bowl Cyclorama (zero horizon edge in front, 3/4, or side view!)
    bm = bmesh.new()
    n_az = 64
    r_flat = 2.6
    r_cove = 1.65
    prof = [(0.55, 0.0), (1.55, 0.0), (r_flat, 0.0)]
    for k in range(1, 15):
        ang = (k / 14.0) * (math.pi * 0.5)
        prof.append((r_flat + r_cove * math.sin(ang), r_cove * (1.0 - math.cos(ang))))
    prof.append((r_flat + r_cove, 4.8))

    v_ctr = bm.verts.new((0.0, 0.0, 0.0))
    c_rings = []
    for rad, z in prof:
        c_rings.append([bm.verts.new((rad * math.cos(2 * math.pi * s / n_az), rad * math.sin(2 * math.pi * s / n_az), z)) for s in range(n_az)])
    for s in range(n_az):
        sn = (s + 1) % n_az
        bm.faces.new((v_ctr, c_rings[0][s], c_rings[0][sn]))
    for i in range(len(c_rings) - 1):
        for s in range(n_az):
            sn = (s + 1) % n_az
            bm.faces.new((c_rings[i][s], c_rings[i][sn], c_rings[i + 1][sn], c_rings[i + 1][s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    # Ensure normals face INWARD toward the character center
    for f in bm.faces:
        if f.normal.dot(Vector((0.0, 0.0, 1.5)) - f.calc_center_median()) < 0:
            f.normal_flip()
    cm = bpy.data.meshes.new("LookDev_Cyclorama_Mesh")
    bm.to_mesh(cm)
    bm.free()
    cyc = bpy.data.objects.new("LookDev_Cyclorama", cm)
    cyc_mat = bpy.data.materials.new("M_LookDev_WarmGray")
    bsdf = next(n for n in cyc_mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*hex_to_linear_rgb("#9E988E"), 1.0)
    _set_input(bsdf, "Roughness", 0.92)
    _set_input(bsdf, "Specular IOR Level", 0.22)
    cyc.data.materials.append(cyc_mat)
    set_smooth(cyc)
    link_exclusively(cyc, "LookDev_Studio")

    # 3-Point Daylight Diorama Lighting Rig
    def add_area_light(name, loc, target, energy, color, size_x, size_y, shadow=True, spread_deg=95.0):
        ld = bpy.data.lights.new(name, "AREA")
        ld.shape = "RECTANGLE"
        ld.size = size_x
        ld.size_y = size_y
        ld.energy = energy
        ld.color = color
        _try(ld, "use_shadow", shadow)
        if shadow:
            _try(ld, "shadow_maximum_resolution", 0.008)
        _try(ld, "spread", math.radians(spread_deg))
        lo = bpy.data.objects.new(name, ld)
        lo.location = Vector(loc)
        lo.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        link_exclusively(lo, "LookDev_Studio")
        return lo

    # 1. Warm Daylight Sun Key (front-left 45° — grounded soft contact shadows + warm studio modeling!)
    add_area_light(
        "Key_WarmDaylight",
        loc=(-2.35, -2.55, 2.75),
        target=(0.0, 0.0, 0.78),
        energy=430.0,
        color=(1.0, 0.93, 0.84),
        size_x=1.25,
        size_y=1.25,
        shadow=True,
        spread_deg=78.0,
    )

    # 2. Cool Soft Sky Fill (front-right — gently lifts shadow side without flattening AO!)
    add_area_light(
        "Fill_CoolSky",
        loc=(2.75, -1.75, 2.25),
        target=(0.0, 0.0, 0.82),
        energy=165.0,
        color=(0.76, 0.88, 1.0),
        size_x=2.40,
        size_y=1.90,
        shadow=False,
        spread_deg=110.0,
    )

    # 3. Crisp Back-Right Rim Light (carves beveled cardstock edges, felt fuzz sheen & layered hair!)
    add_area_light(
        "Rim_BevelEdge",
        loc=(1.75, 2.05, 2.35),
        target=(0.0, 0.0, 0.96),
        energy=290.0,
        color=(1.0, 0.96, 0.89),
        size_x=1.10,
        size_y=1.30,
        shadow=True,
        spread_deg=72.0,
    )

    # 4. Subtle Eye-Catchlight Softbox Card (tiny gentle front-upper bounce for luminous wet cornea reflections)
    add_area_light(
        "Catchlight_StudioCard",
        loc=(-0.65, -1.85, 1.95),
        target=(0.0, -0.20, 1.22),
        energy=18.0,
        color=(1.0, 0.98, 0.94),
        size_x=0.38,
        size_y=0.38,
        shadow=False,
        spread_deg=65.0,
    )


def create_lookdev_cameras():
    cam_specs = [
        ("Cam_01_Front", "01_front.png", (0.0, -3.75, 0.80), (0.0, 0.0, 0.77), 80.0),
        ("Cam_02_ThreeQuarter", "02_three_quarter.png", (-2.38, -2.92, 0.92), (0.0, 0.03, 0.78), 80.0),
        ("Cam_03_Side", "03_side.png", (-3.78, 0.04, 0.82), (0.0, 0.04, 0.78), 80.0),
        ("Cam_04_CloseupFace", "04_closeup_face.png", (-0.36, -1.92, 1.06), (0.0, -0.04, 1.01), 76.0),
    ]
    cams = []
    for cname, fname, loc, tgt, lens in cam_specs:
        cd = bpy.data.cameras.new(cname)
        cd.lens = lens
        cd.sensor_width = 36.0
        cd.clip_start = 0.05
        cd.clip_end = 50.0
        co = bpy.data.objects.new(cname, cd)
        co.location = Vector(loc)
        co.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        link_exclusively(co, "LookDev_Studio")
        cams.append((co, fname))
    return cams


# =============================================================================
# 11. CLI Entrypoint
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {
        "workspace": Path.cwd(),
        "out_blend": "assets/characters/master_puppet_v1.blend",
        "turntable_dir": "assets/characters/turntable_v1",
        "samples": 48,
        "skip_render": "--skip-render" in argv,
    }
    for k in ("--workspace", "--out-blend", "--turntable-dir", "--samples"):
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
    out_blend = Path(opts["out_blend"])
    if not out_blend.is_absolute():
        out_blend = ws / out_blend
    tt_dir = Path(opts["turntable_dir"])
    if not tt_dir.is_absolute():
        tt_dir = ws / tt_dir

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    setup_collections(sc)

    print("[master_puppet] Building procedural Blender 5.x materials...", flush=True)
    mats = build_material_library()

    print("[master_puppet] Sculpting modular 3D Layered Felt & Cardstock Puppet...", flush=True)
    body = build_body_base(mats)
    face = build_face_rig(mats)
    hair = build_hair_slots(mats)
    hat = build_hat_slots(mats)
    upper = build_outfit_upper(mats)
    lower = build_outfit_lower(mats)
    backpack = build_accessories_backpack(mats)

    print("[master_puppet] Constructing clean Armature & non-destructive bone weights...", flush=True)
    arm_obj = build_armature_and_bind(body, face, hair, hat, upper, lower, backpack)

    print("[master_puppet] Configuring 3-Point Daylight Diorama Look-Dev Studio (BLENDER_EEVEE + AgX)...", flush=True)
    configure_lookdev_scene(sc, samples=opts["samples"])
    cams = create_lookdev_cameras()
    sc.camera = cams[0][0]

    # Save standalone master .blend file
    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[master_puppet] Saved master character blend: {out_blend}", flush=True)

    # Print inventory summary
    for cname in MODULAR_COLLECTIONS:
        c = bpy.data.collections[cname]
        print(f"  Collection [{cname}]: {len(c.objects)} objects", flush=True)
    print(f"  Armature [{arm_obj.name}]: {len(arm_obj.data.bones)} bones", flush=True)

    if not opts["skip_render"]:
        tt_dir.mkdir(parents=True, exist_ok=True)
        for cam_obj, fname in cams:
            sc.camera = cam_obj
            out_png = tt_dir / fname
            sc.render.filepath = str(out_png)
            tr = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"[master_puppet] Rendered {out_png.name} (1080x1080) in {time.time() - tr:.1f}s", flush=True)

    print(f"[master_puppet] Complete in {time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
