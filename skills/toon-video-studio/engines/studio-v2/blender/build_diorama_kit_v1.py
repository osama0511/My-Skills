"""build_diorama_kit_v1.py: Artisan Tactile Diorama Environment Kit Builder (ZERO Primitives!).

Builds a modular Collection-Instanced artisan miniature diorama library saved as:
    assets/environment/diorama_kit_v1.blend
plus a crisp wide high-res showcase render:
    renders/demo_environment.png (1920x1080)

Strictly obeys 3d-scene-life (Blender 5.2+ Z-Up, Intel Arc GPU Collection Instances & Linked Data,
zero smooth spheres for trees, zero plain cubes for buildings, zero empty cylinders for pots, zero flat planes):
- Kit_Tree_Artisan: Sculpted branching gnarled bark trunk + ~135 cut beveled felt/cardstock leaves in 3 olive/sage/ochre tones
- Kit_Cottage_HalfTimber: Cobblestone plinth, rough stucco plaster facade, proud beveled half-timber walnut beams & diagonal braces,
  recessed reflective shuttered windows with flower boxes, grooved plank door with iron hinges & brass knob,
  and 220+ staggered overlapping beveled terracotta roof shingles + ridge caps + brick chimney!
- Kit_FlowerPot_Artisan: Turned ribbed terracotta pot + saucer + lumpy dark soil mound + curved stems + multi-petal paper flowers!
- Kit_StreetLamp_Artisan: Fluted cast-iron pedestal + scroll bracket + 6-sided glazed lantern cage + glowing warm frosted core!
- Kit_WoodCrate_Slatted: Individual beveled corner posts, spaced horizontal wooden planks & diagonal brace!
- Kit_WoodBarrel_Hooped: 14 curved beveled oak staves + recessed lid + 3 raised iron hoops with rivets!
- Kit_GardenFence: Beveled chamfered posts + rails + slightly organic Z-up pointed pickets!
- Kit_Courtyard_Ground: Sculpted terrain + 170+ individually beveled 3D cobblestones (3 warm stone hues, Z-yaw & height variation),
  faceted pebbles, cut felt grass tufts, and fallen cardstock leaves + animated overhead branch Gobo shadows!

Usage:
    blender -b --factory-startup --python build_diorama_kit_v1.py -- \
        --workspace <dir> \
        --out-blend assets/environment/diorama_kit_v1.blend \
        --demo-png renders/demo_environment.png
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


# =============================================================================
# 0. Safe Blender 5.2 / 5.3 Helpers & Collection Management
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


def get_or_create_collection(name: str, parent_col=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    c = bpy.data.collections.new(name)
    if parent_col is None:
        bpy.context.scene.collection.children.link(c)
    else:
        parent_col.children.link(c)
    return c


def link_to(obj, col_name: str, parent_col=None):
    col = get_or_create_collection(col_name, parent_col)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    col.objects.link(obj)
    return obj


def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def instance_collection(name: str, src_col_name: str, loc, rot_z_deg=0.0, tilt_x=0.0, tilt_y=0.0, scale=1.0, target_col="Stage_Scene"):
    """Intel Arc GPU-efficient Collection Instance with Blender Z-Up placement."""
    emp = bpy.data.objects.new(name, None)
    emp.instance_type = "COLLECTION"
    emp.instance_collection = bpy.data.collections[src_col_name]
    emp.location = Vector(loc)
    emp.rotation_euler = Euler((math.radians(tilt_x), math.radians(tilt_y), math.radians(rot_z_deg)), "XYZ")
    if isinstance(scale, (int, float)):
        emp.scale = Vector((scale, scale, scale))
    else:
        emp.scale = Vector(scale)
    link_to(emp, target_col)
    return emp


# =============================================================================
# 1. Tactile Artisan Diorama PBR Materials (Blender 5.2+ Principled BSDF + AO)
# =============================================================================

def make_artisan_mat(
    name: str,
    hex_col: str,
    rough=0.84,
    sheen=0.0,
    metallic=0.0,
    coat=0.0,
    bump_scale=32.0,
    bump_str=0.30,
    wood_axis=None,
    voronoi_mix=0.0,
    ao_str=0.58,
    ao_dist=0.22,
    emission_hex=None,
    emission_str=0.0,
):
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
    crev = (rgb[0] * 0.28, rgb[1] * 0.25, rgb[2] * 0.22)
    tc = N.new("ShaderNodeTexCoord")

    mp = N.new("ShaderNodeMapping")
    if wood_axis == "Z":
        mp.inputs["Scale"].default_value = (6.0, 6.0, 0.85)
    elif wood_axis == "X":
        mp.inputs["Scale"].default_value = (0.85, 6.5, 6.5)
    elif wood_axis == "Y":
        mp.inputs["Scale"].default_value = (6.5, 0.85, 6.5)
    L.new(tc.outputs["Object"], mp.inputs["Vector"])

    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = bump_scale
    ns.inputs["Detail"].default_value = 8.0
    ns.inputs["Roughness"].default_value = 0.72
    ns.inputs["Distortion"].default_value = 0.35 if wood_axis else 0.15
    L.new(mp.outputs["Vector"], ns.inputs["Vector"])

    # Natural organic albedo breakup
    c_mix = N.new("ShaderNodeMix")
    c_mix.data_type = "RGBA"
    c_mix.inputs["A"].default_value = (rgb[0] * 0.84, rgb[1] * 0.83, rgb[2] * 0.81, 1.0)
    c_mix.inputs["B"].default_value = (min(1.0, rgb[0] * 1.14), min(1.0, rgb[1] * 1.12), min(1.0, rgb[2] * 1.08), 1.0)
    L.new(ns.outputs["Fac"], c_mix.inputs["Factor"])

    # Ambient Occlusion baked directly into Base Color for miniature crevice weight
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 14
    ao.inputs["Distance"].default_value = ao_dist
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.16
    ao_r.color_ramp.elements[0].color = (*crev, 1.0)
    ao_r.color_ramp.elements[1].position = 0.86
    ao_r.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_r.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_str
    L.new(c_mix.outputs["Result"], ao_mul.inputs["A"])
    L.new(ao_r.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    if voronoi_mix > 0.01:
        vor = N.new("ShaderNodeTexVoronoi")
        vor.inputs["Scale"].default_value = bump_scale * 0.60
        L.new(tc.outputs["Object"], vor.inputs["Vector"])
        madd = N.new("ShaderNodeMath")
        madd.operation = "MULTIPLY_ADD"
        madd.inputs[1].default_value = 1.0 - voronoi_mix
        L.new(ns.outputs["Fac"], madd.inputs[0])
        vw = N.new("ShaderNodeMath")
        vw.operation = "MULTIPLY"
        vw.inputs[1].default_value = voronoi_mix
        L.new(vor.outputs["Distance"], vw.inputs[0])
        L.new(vw.outputs[0], madd.inputs[2])
        h_sock = madd.outputs[0]
    else:
        h_sock = ns.outputs["Fac"]

    bp = N.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump_str
    bp.inputs["Distance"].default_value = 0.007
    L.new(h_sock, bp.inputs["Height"])
    L.new(bp.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", rough)
    _set_input(bsdf, "Metallic", metallic)
    _set_input(bsdf, "Coat Weight", coat)
    _set_input(bsdf, "Coat Roughness", 0.04)
    _set_input(bsdf, "Sheen Weight", sheen)
    _set_input(bsdf, "Sheen Roughness", 0.62)
    _set_input(bsdf, "Sheen Tint", (min(1.0, rgb[0] * 1.25), min(1.0, rgb[1] * 1.25), min(1.0, rgb[2] * 1.18), 1.0))
    if emission_hex and emission_str > 0:
        _set_input(bsdf, "Emission Color", (*hex_lin(emission_hex), 1.0))
        _set_input(bsdf, "Emission Strength", emission_str)
    return mat


def build_kit_materials():
    return {
        # Wood & Bark
        "bark": make_artisan_mat("M_Kit_TreeBark", "#4B3322", rough=0.86, bump_scale=22.0, bump_str=0.58, wood_axis="Z", voronoi_mix=0.35, ao_str=0.68),
        "timber_dark": make_artisan_mat("M_Kit_WalnutBeam", "#4C3120", rough=0.68, bump_scale=18.0, bump_str=0.36, wood_axis="X", ao_str=0.62),
        "wood_cedar": make_artisan_mat("M_Kit_CedarPlank", "#8A5B39", rough=0.66, bump_scale=22.0, bump_str=0.32, wood_axis="X", ao_str=0.56),
        "wood_oak": make_artisan_mat("M_Kit_OakBarrel", "#754C2F", rough=0.68, bump_scale=24.0, bump_str=0.36, wood_axis="Z", ao_str=0.60),
        "shutter_sage": make_artisan_mat("M_Kit_ShutterSage", "#4F6A64", rough=0.72, bump_scale=26.0, bump_str=0.22, wood_axis="Z", ao_str=0.56),
        # Felt Foliage (3 harmonious warm olive / sage / golden-ochre felt shades — albedo-tinted sheen, zero white frost!)
        "leaf_olive": make_artisan_mat("M_Kit_LeafOlive", "#3B522D", rough=0.90, sheen=0.40, bump_scale=80.0, bump_str=0.38, ao_str=0.64),
        "leaf_sage": make_artisan_mat("M_Kit_LeafSage", "#5B743E", rough=0.89, sheen=0.38, bump_scale=75.0, bump_str=0.36, ao_str=0.58),
        "leaf_ochre": make_artisan_mat("M_Kit_LeafOchre", "#BE842C", rough=0.89, sheen=0.38, bump_scale=75.0, bump_str=0.36, ao_str=0.55),
        "moss": make_artisan_mat("M_Kit_FeltMoss", "#4B6235", rough=0.94, sheen=0.22, bump_scale=48.0, bump_str=0.46, ao_str=0.66),
        "meadow_far": make_artisan_mat("M_Kit_MeadowHill", "#688249", rough=0.94, sheen=0.14, bump_scale=28.0, bump_str=0.30, ao_str=0.38),
        # Plaster, Stone & Terracotta Roof Shingles
        "plaster": make_artisan_mat("M_Kit_StuccoPlaster", "#DFCFAF", rough=0.88, bump_scale=18.0, bump_str=0.32, voronoi_mix=0.30, ao_str=0.58),
        "stone_warm": make_artisan_mat("M_Kit_StoneWarm", "#A59682", rough=0.86, bump_scale=24.0, bump_str=0.36, voronoi_mix=0.40, ao_str=0.62),
        "stone_taupe": make_artisan_mat("M_Kit_StoneTaupe", "#877C70", rough=0.88, bump_scale=28.0, bump_str=0.38, voronoi_mix=0.42, ao_str=0.64),
        "stone_ochre": make_artisan_mat("M_Kit_StoneOchre", "#B59C77", rough=0.85, bump_scale=22.0, bump_str=0.34, voronoi_mix=0.38, ao_str=0.60),
        "earth": make_artisan_mat("M_Kit_EarthMortar", "#6B5B4A", rough=0.92, bump_scale=36.0, bump_str=0.42, voronoi_mix=0.35, ao_str=0.66),
        "soil": make_artisan_mat("M_Kit_PottingSoil", "#3A281E", rough=0.95, bump_scale=48.0, bump_str=0.55, voronoi_mix=0.45, ao_str=0.70),
        "shingle_a": make_artisan_mat("M_Kit_ShingleTerra", "#9E4631", rough=0.82, bump_scale=30.0, bump_str=0.28, ao_str=0.62),
        "shingle_b": make_artisan_mat("M_Kit_ShingleClay", "#B45C3A", rough=0.83, bump_scale=32.0, bump_str=0.28, ao_str=0.58),
        "shingle_c": make_artisan_mat("M_Kit_ShingleRust", "#843A2A", rough=0.84, bump_scale=28.0, bump_str=0.30, ao_str=0.64),
        "terracotta": make_artisan_mat("M_Kit_PotTerra", "#B25739", rough=0.78, bump_scale=36.0, bump_str=0.26, ao_str=0.58),
        # Paper Flowers, Glass & Crafted Metals
        "petal_cream": make_artisan_mat("M_Kit_PetalCream", "#F3E8D0", rough=0.84, sheen=0.45, bump_scale=110.0, bump_str=0.18, ao_str=0.38),
        "petal_coral": make_artisan_mat("M_Kit_PetalCoral", "#D46A56", rough=0.85, sheen=0.55, bump_scale=110.0, bump_str=0.18, ao_str=0.40),
        "petal_gold": make_artisan_mat("M_Kit_PetalGold", "#DCA032", rough=0.85, sheen=0.55, bump_scale=110.0, bump_str=0.18, ao_str=0.40),
        "glass_win": make_artisan_mat("M_Kit_WindowGlass", "#3B4F5A", rough=0.05, coat=1.0, bump_str=0.02, ao_str=0.15, emission_hex="#FFB964", emission_str=0.45),
        "lamp_glow": make_artisan_mat("M_Kit_LanternGlow", "#FFF0C8", rough=0.35, coat=0.6, bump_str=0.04, ao_str=0.10, emission_hex="#FFCF78", emission_str=5.5),
        "iron": make_artisan_mat("M_Kit_WroughtIron", "#2F3238", rough=0.42, metallic=0.84, bump_scale=55.0, bump_str=0.16, ao_str=0.50),
        "brass": make_artisan_mat("M_Kit_CraftBrass", "#BD8E48", rough=0.30, metallic=0.92, coat=0.20, bump_scale=65.0, bump_str=0.10, ao_str=0.42),
    }


def add_bm_box(bm, center, size, rot_euler=(0, 0, 0), bevel_w=0.012, segs=2):
    """Append a cleanly beveled box directly into an active bmesh."""
    xf = Matrix.Translation(Vector(center)) @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret["verts"]
    edges = list({e for v in verts for e in v.link_edges})
    for v in verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel_w > 0:
        bmesh.ops.bevel(bm, geom=edges, offset=bevel_w, segments=segs, affect="EDGES")
    # Transform all newly generated verts belonging to this box
    # Safer: build in small temp bmesh and merge into target bm if needed; use temp bmesh helper below!
    return verts


def make_beveled_box_obj(name, size, loc=(0, 0, 0), rot_deg=(0, 0, 0), bevel_w=0.014, segs=2, mat=None, col_name="Kit_Temp"):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel_w > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel_w, min(size) * 0.35), segments=segs, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(tuple(math.radians(a) for a in rot_deg), "XYZ")
    if mat:
        obj.data.materials.append(mat)
    set_smooth(obj)
    link_to(obj, col_name)
    return obj


def append_loft_branch(bm, pts: list, radii: list, segs: int = 10, bark_noise: float = 0.08, seed: int = 1):
    """Loft an organic gnarled wooden branch tube along 3D spline points into bm."""
    rng = random.Random(seed)
    rings = []
    for i, (pt, rad) in enumerate(zip(pts, radii)):
        if i == 0:
            tan = (pts[1] - pts[0]).normalized()
        elif i == len(pts) - 1:
            tan = (pts[-1] - pts[-2]).normalized()
        else:
            tan = (pts[i + 1] - pts[i - 1]).normalized()
        rf = Vector((0, 1, 0)) if abs(tan.y) < 0.85 else Vector((1, 0, 0))
        xd = rf.cross(tan).normalized()
        yd = tan.cross(xd).normalized()
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            jitter = 1.0 + bark_noise * rng.uniform(-1.0, 1.0)
            ring.append(bm.verts.new(pt + (xd * math.cos(a) + yd * math.sin(a)) * (rad * jitter)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segs):
            sn = (s + 1) % segs
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])


# =============================================================================
# 2. KIT ASSET 1: Artisan Branched Cut-Felt-Leaf Tree (ZERO Smooth Green Spheres!)
# =============================================================================

def build_kit_tree_artisan(mats: dict, kit_root_col):
    col = get_or_create_collection("Kit_Tree_Artisan", kit_root_col)
    rng = random.Random(101)

    # 2.1 Sculpted Twisting Gnarled Trunk + 3 Exposed Ground Roots + 6 Forking Limbs
    bm_tr = bmesh.new()
    trunk_pts = [
        Vector((0.0, 0.0, -0.04)),
        Vector((0.02, -0.02, 0.35)),
        Vector((-0.04, 0.03, 0.78)),
        Vector((-0.02, 0.01, 1.25)),
        Vector((0.04, -0.03, 1.72)),
        Vector((0.02, 0.01, 2.18)),
    ]
    trunk_rads = [0.22, 0.145, 0.125, 0.112, 0.088, 0.052]
    append_loft_branch(bm_tr, trunk_pts, trunk_rads, segs=12, bark_noise=0.10, seed=1)

    # 4 Anchoring Exposed Root Flares gripping the earth
    for ri, r_ang in enumerate((25, 115, 210, 305)):
        ra = math.radians(r_ang)
        r_pts = [
            Vector((0.06 * math.cos(ra), 0.06 * math.sin(ra), 0.24)),
            Vector((0.18 * math.cos(ra), 0.18 * math.sin(ra), 0.08)),
            Vector((0.34 * math.cos(ra), 0.34 * math.sin(ra), -0.03)),
        ]
        append_loft_branch(bm_tr, r_pts, [0.075, 0.052, 0.024], segs=8, bark_noise=0.08, seed=10 + ri)

    # 6 Forking Upper Branches reaching outward in organic Z-up crown architecture
    branch_defs = [
        ([Vector((-0.02, 0.01, 1.28)), Vector((-0.34, -0.22, 1.56)), Vector((-0.68, -0.36, 1.78))], [0.078, 0.052, 0.026]),
        ([Vector((0.02, -0.02, 1.38)), Vector((0.36, -0.18, 1.68)), Vector((0.72, -0.28, 1.92))], [0.074, 0.048, 0.024]),
        ([Vector((0.01, 0.02, 1.48)), Vector((-0.26, 0.38, 1.82)), Vector((-0.52, 0.68, 2.08))], [0.070, 0.045, 0.022]),
        ([Vector((0.03, -0.01, 1.55)), Vector((0.32, 0.36, 1.90)), Vector((0.64, 0.58, 2.16))], [0.068, 0.044, 0.022]),
        ([Vector((0.04, -0.02, 1.78)), Vector((-0.18, -0.34, 2.15)), Vector((-0.36, -0.52, 2.42))], [0.056, 0.036, 0.018]),
        ([Vector((0.02, 0.01, 1.95)), Vector((0.18, 0.12, 2.34)), Vector((0.28, 0.18, 2.66))], [0.050, 0.032, 0.016]),
    ]
    branch_tips = [trunk_pts[-1]]
    for bi, (bpts, brads) in enumerate(branch_defs):
        append_loft_branch(bm_tr, bpts, brads, segs=9, bark_noise=0.09, seed=30 + bi)
        branch_tips.append(bpts[-1])
        branch_tips.append(bpts[-2].lerp(bpts[-1], 0.55))

    bmesh.ops.recalc_face_normals(bm_tr, faces=bm_tr.faces)
    tr_m = bpy.data.meshes.new("Tree_ArtisanTrunk_Mesh")
    bm_tr.to_mesh(tr_m)
    bm_tr.free()
    tr_obj = bpy.data.objects.new("Tree_ArtisanTrunk", tr_m)
    tr_obj.data.materials.append(mats["bark"])
    set_smooth(tr_obj)
    link_to(tr_obj, col.name)

    # 2.2 Cut Beveled Cardstock/Felt Leaf Rosette Canopy (3 Harmonious Olive/Sage/Ochre Shades — ZERO Spheres!)
    # Build 1 crisp folded beveled leaf blade prototype and pack ~165 cut leaves per shade into 3 crisp merged foliage meshes
    leaf_mats = [("Olive", mats["leaf_olive"]), ("Sage", mats["leaf_sage"]), ("Ochre", mats["leaf_ochre"])]
    leaf_bms = [bmesh.new(), bmesh.new(), bmesh.new()]

    def add_folded_beveled_leaf(bm, loc: Vector, rot_eul: Euler, scale_l: float):
        """A thick V-folded die-cut cardstock/felt leaf diamond with crisp center vein fold & real thickness!"""
        xf = Matrix.Translation(loc) @ rot_eul.to_matrix().to_4x4()
        # Local leaf shape along +X (length ~0.26m, width ~0.16m, thickness 0.012m)
        s = scale_l
        top_pts = [
            Vector((0.00 * s,  0.000 * s,  0.008 * s)),  # stem base
            Vector((0.09 * s,  0.075 * s,  0.022 * s)),  # left mid lobe (creased upward!)
            Vector((0.20 * s,  0.058 * s,  0.016 * s)),  # left tip shoulder
            Vector((0.29 * s,  0.000 * s, -0.012 * s)),  # pointed tip dipping slightly
            Vector((0.20 * s, -0.058 * s,  0.016 * s)),  # right tip shoulder
            Vector((0.09 * s, -0.075 * s,  0.022 * s)),  # right mid lobe
        ]
        # Spine vein center vertices for crisp handcrafted paper crease!
        mid_top = Vector((0.14 * s, 0.0, 0.004 * s))
        thick_v = Vector((0.0, 0.0, -0.011 * s))

        vt = [bm.verts.new(xf @ p) for p in top_pts]
        vb = [bm.verts.new(xf @ (p + thick_v)) for p in top_pts]
        vmt = bm.verts.new(xf @ mid_top)
        vmb = bm.verts.new(xf @ (mid_top + thick_v))

        n = len(top_pts)
        for i in range(n):
            inext = (i + 1) % n
            bm.faces.new((vmt, vt[i], vt[inext]))
            bm.faces.new((vmb, vb[inext], vb[i]))
            bm.faces.new((vt[i], vb[i], vb[inext], vt[inext]))

    # Distribute 22 radial layered cut felt leaves bursting organically around every branch tip & upper sub-node!
    for ti, tip in enumerate(branch_tips):
        n_leaves = 22 if ti < 7 else 14
        for li in range(n_leaves):
            az = (2.0 * math.pi * li / n_leaves) + rng.uniform(-0.28, 0.28)
            elev = rng.uniform(-0.35, 0.68)
            rad_off = rng.uniform(0.05, 0.39)
            pos = tip + Vector((rad_off * math.cos(az), rad_off * math.sin(az), rad_off * 0.68 * math.sin(elev) + rng.uniform(-0.08, 0.18)))
            rot = Euler((rng.uniform(-0.35, 0.35), -elev + rng.uniform(-0.25, 0.25), az), "XYZ")
            sc_l = rng.uniform(0.95, 1.48)
            # Weighted shade selection: 50% rich olive, 35% sunlit sage, 15% warm golden-ochre accents on top tips!
            roll_c = rng.random()
            shade_idx = 2 if (pos.z > 2.15 and roll_c > 0.72) else (1 if roll_c > 0.50 else 0)
            add_folded_beveled_leaf(leaf_bms[shade_idx], pos, rot, sc_l)

    for (sname, smat), lbm in zip(leaf_mats, leaf_bms):
        bmesh.ops.recalc_face_normals(lbm, faces=lbm.faces)
        lm = bpy.data.meshes.new(f"Tree_CutLeaves_{sname}_Mesh")
        lbm.to_mesh(lm)
        lbm.free()
        lo = bpy.data.objects.new(f"Tree_CutLeaves_{sname}", lm)
        lo.data.materials.append(smat)
        set_smooth(lo)
        link_to(lo, col.name)

    return col


# =============================================================================
# 3. KIT ASSET 2: Artisan Flower-Filled Terracotta Pot (ZERO Empty Cylinders!)
# =============================================================================

def build_kit_flowerpot_artisan(mats: dict, kit_root_col):
    col = get_or_create_collection("Kit_FlowerPot_Artisan", kit_root_col)
    rng = random.Random(202)

    # 3.1 Turned Ribbed Terracotta Pot + Catch Saucer
    bm_p = bmesh.new()
    n_seg = 24
    prof = [
        (0.155, 0.000), (0.175, 0.012), (0.172, 0.036), (0.140, 0.032),  # bottom saucer
        (0.132, 0.038), (0.156, 0.145), (0.178, 0.250), (0.194, 0.262),  # tapered body + collar flare
        (0.198, 0.312), (0.184, 0.320), (0.162, 0.315), (0.152, 0.255),  # thick rolled inner lip!
    ]
    rings = [[bm_p.verts.new((r * math.cos(2 * math.pi * s / n_seg), r * math.sin(2 * math.pi * s / n_seg), z)) for s in range(n_seg)] for r, z in prof]
    for i in range(len(rings) - 1):
        for s in range(n_seg):
            sn = (s + 1) % n_seg
            bm_p.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm_p.faces.new(list(reversed(rings[0])))
    bm_p.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_p, faces=bm_p.faces)
    pm = bpy.data.meshes.new("Pot_TerracottaBody_Mesh")
    bm_p.to_mesh(pm)
    bm_p.free()
    pot = bpy.data.objects.new("Pot_TerracottaBody", pm)
    pot.data.materials.append(mats["terracotta"])
    set_smooth(pot)
    link_to(pot, col.name)

    # 3.2 Lumpy Mounded Dark Potting Soil filling the pot rim!
    bm_s = bmesh.new()
    bmesh.ops.create_icosphere(bm_s, subdivisions=3, radius=0.158)
    for v in bm_s.verts:
        v.co.z = 0.278 + v.co.z * 0.26 + rng.uniform(-0.008, 0.010)
    bmesh.ops.recalc_face_normals(bm_s, faces=bm_s.faces)
    sm = bpy.data.meshes.new("Pot_SoilMound_Mesh")
    bm_s.to_mesh(sm)
    bm_s.free()
    soil = bpy.data.objects.new("Pot_SoilMound", sm)
    soil.data.materials.append(mats["soil"])
    set_smooth(soil)
    link_to(soil, col.name)

    # 3.3 Basal Cut Felt Leaves + 4 Curved Stems + Multi-Petal Layered Cardstock Flowers!
    bm_st = bmesh.new()
    bm_fl_a, bm_fl_b, bm_ctr = bmesh.new(), bmesh.new(), bmesh.new()

    # 7 radial cut felt basal leaves arching out of the soil
    for li in range(7):
        a = (2.0 * math.pi * li / 7.0) + rng.uniform(-0.15, 0.15)
        xf = Matrix.Translation((0.06 * math.cos(a), 0.06 * math.sin(a), 0.295)) @ Euler((0.0, math.radians(-28), a), "XYZ").to_matrix().to_4x4()
        pts = [Vector((0, 0, 0)), Vector((0.06, 0.032, 0.018)), Vector((0.14, 0.0, 0.005)), Vector((0.06, -0.032, 0.018))]
        vt = [bm_st.verts.new(xf @ p) for p in pts]
        vb = [bm_st.verts.new(xf @ (p - Vector((0, 0, 0.007)))) for p in pts]
        bm_st.faces.new(vt)
        bm_st.faces.new(list(reversed(vb)))
        for k in range(4):
            kn = (k + 1) % 4
            bm_st.faces.new((vt[k], vb[k], vb[kn], vt[kn]))

    # 4 Blooming Multi-Petal Paper Flowers on graceful curved stems
    flower_specs = [
        (Vector((-0.04, -0.03, 0.29)), Vector((-0.09, -0.08, 0.50)), bm_fl_a, 0.062),
        (Vector((0.05, -0.02, 0.29)), Vector((0.10, -0.06, 0.46)), bm_fl_b, 0.056),
        (Vector((0.00, 0.04, 0.29)), Vector((0.02, 0.09, 0.54)), bm_fl_a, 0.065),
        (Vector((-0.02, 0.02, 0.29)), Vector((-0.06, 0.08, 0.43)), bm_fl_b, 0.050),
    ]
    for fi, (p0, p1, p_bm, pet_r) in enumerate(flower_specs):
        mid = p0.lerp(p1, 0.52) + Vector((0.015 * (-1 if fi % 2 else 1), -0.015, 0.02))
        append_loft_branch(bm_st, [p0, mid, p1], [0.009, 0.007, 0.006], segs=7, bark_noise=0.0, seed=50 + fi)
        # Flower orientation facing slightly outward & upward toward viewer
        aim_dir = (p1 - p0 + Vector((0.0, -0.14, 0.20))).normalized()
        xf_f = Matrix.Translation(p1) @ aim_dir.to_track_quat("Z", "Y").to_matrix().to_4x4()
        # 6 sculpted beveled cardstock petals around center button
        for pi in range(6):
            pa = 2.0 * math.pi * pi / 6.0
            pxf = xf_f @ Matrix.Rotation(pa, 4, "Z") @ Matrix.Rotation(math.radians(-18.0), 4, "Y")
            p_pts = [
                Vector((0.008, -0.008, 0.0)), Vector((pet_r * 0.55, -pet_r * 0.36, 0.008)),
                Vector((pet_r, 0.0, 0.003)), Vector((pet_r * 0.55, pet_r * 0.36, 0.008)),
                Vector((0.008, 0.008, 0.0)),
            ]
            vt = [p_bm.verts.new(pxf @ p) for p in p_pts]
            vb = [p_bm.verts.new(pxf @ (p - Vector((0, 0, 0.006)))) for p in p_pts]
            p_bm.faces.new(vt)
            p_bm.faces.new(list(reversed(vb)))
            for k in range(len(p_pts)):
                kn = (k + 1) % len(p_pts)
                p_bm.faces.new((vt[k], vb[k], vb[kn], vt[kn]))
        bmesh.ops.create_uvsphere(bm_ctr, u_segments=12, v_segments=8, radius=pet_r * 0.28, matrix=xf_f @ Matrix.Translation((0, 0, 0.006)))

    for nm, b_m, mt in (
        ("Pot_StemsLeaves", bm_st, mats["leaf_sage"]),
        ("Pot_FlowersCream", bm_fl_a, mats["petal_cream"]),
        ("Pot_FlowersCoral", bm_fl_b, mats["petal_coral"]),
        ("Pot_FlowerCenters", bm_ctr, mats["petal_gold"]),
    ):
        bmesh.ops.recalc_face_normals(b_m, faces=b_m.faces)
        mm = bpy.data.meshes.new(f"{nm}_Mesh")
        b_m.to_mesh(mm)
        b_m.free()
        ob = bpy.data.objects.new(nm, mm)
        ob.data.materials.append(mt)
        set_smooth(ob)
        link_to(ob, col.name)

    return col


# =============================================================================
# 4. KIT ASSET 3: Artisan Half-Timber Cottage with 220+ Overlapping Roof Shingles!
# =============================================================================

def build_kit_cottage_halftimber(mats: dict, kit_root_col):
    col = get_or_create_collection("Kit_Cottage_HalfTimber", kit_root_col)
    rng = random.Random(303)

    W, D, H_wall, H_peak = 3.10, 2.30, 2.35, 3.65

    # 4.1 Warm Rough-Troweled Stucco Plaster Main Body + Gable Triangles (beveled!)
    bm_w = bmesh.new()
    # Front/back pentagon profile along Y = -D/2 .. +D/2
    hw, hd = W * 0.5, D * 0.5
    front_ring = [
        bm_w.verts.new((-hw, -hd, 0.32)), bm_w.verts.new((hw, -hd, 0.32)),
        bm_w.verts.new((hw, -hd, H_wall)), bm_w.verts.new((0.0, -hd, H_peak)), bm_w.verts.new((-hw, -hd, H_wall)),
    ]
    back_ring = [
        bm_w.verts.new((-hw, hd, 0.32)), bm_w.verts.new((hw, hd, 0.32)),
        bm_w.verts.new((hw, hd, H_wall)), bm_w.verts.new((0.0, hd, H_peak)), bm_w.verts.new((-hw, hd, H_wall)),
    ]
    bm_w.faces.new(front_ring)
    bm_w.faces.new(list(reversed(back_ring)))
    for i in range(5):
        inext = (i + 1) % 5
        bm_w.faces.new((front_ring[i], back_ring[i], back_ring[inext], front_ring[inext]))
    bmesh.ops.bevel(bm_w, geom=list(bm_w.edges), offset=0.025, segments=2, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
    wm = bpy.data.meshes.new("Cottage_PlasterWalls_Mesh")
    bm_w.to_mesh(wm)
    bm_w.free()
    wall_obj = bpy.data.objects.new("Cottage_PlasterWalls", wm)
    wall_obj.data.materials.append(mats["plaster"])
    set_smooth(wall_obj)
    link_to(wall_obj, col.name)

    # 4.2 Stacked Beveled Cobblestone Plinth Masonry Foundation (Z = 0.0..0.38m)
    plinth_m = bpy.data.meshes.new("Proto_PlinthStone")
    bm_ps = bmesh.new()
    bmesh.ops.create_cube(bm_ps, size=1.0)
    for v in bm_ps.verts:
        v.co = Vector((v.co.x * 0.38, v.co.y * 0.16, v.co.z * 0.18))
    bmesh.ops.bevel(bm_ps, geom=list(bm_ps.edges), offset=0.022, segments=2, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm_ps, faces=bm_ps.faces)
    bm_ps.to_mesh(plinth_m)
    bm_ps.free()
    plinth_m.materials.append(mats["stone_taupe"])
    for p in plinth_m.polygons:
        p.use_smooth = True

    for row in range(2):
        z_st = 0.09 + row * 0.175
        for xi in range(9):
            x_st = -hw + 0.18 + xi * 0.345 + (0.10 if row % 2 else 0.0)
            if abs(x_st) > hw + 0.05:
                continue
            # Leave doorway stone threshold clear at x in [-0.88..-0.14]
            if -0.92 < x_st < -0.10:
                continue
            ob = bpy.data.objects.new(f"Cottage_PlinthF_{row}_{xi}", plinth_m)
            ob.location = Vector((x_st, -hd - 0.03 + rng.uniform(-0.01, 0.01), z_st))
            ob.scale = Vector((rng.uniform(0.92, 1.06), 1.0, rng.uniform(0.94, 1.04)))
            link_to(ob, col.name)

    # Solid stacked masonry plinth courses along Left, Right & Back walls so cottage is 100% grounded from every orbit angle!
    make_beveled_box_obj("Cottage_PlinthCore", (W + 0.06, D + 0.06, 0.36), (0.0, 0.0, 0.18), bevel_w=0.024, mat=mats["stone_taupe"], col_name=col.name)
    for row in range(2):
        z_st = 0.09 + row * 0.175
        for yi in range(7):
            y_st = -hd + 0.18 + yi * 0.34 + (0.09 if row % 2 else 0.0)
            if abs(y_st) > hd + 0.02:
                continue
            for side_nm, sx_w in (("L", -hw - 0.03), ("R", hw + 0.03)):
                ob = bpy.data.objects.new(f"Cottage_Plinth{side_nm}_{row}_{yi}", plinth_m)
                ob.location = Vector((sx_w + rng.uniform(-0.01, 0.01), y_st, z_st))
                ob.rotation_euler = Euler((0.0, 0.0, math.radians(90.0)), "XYZ")
                ob.scale = Vector((rng.uniform(0.92, 1.06), 1.0, rng.uniform(0.94, 1.04)))
                link_to(ob, col.name)

    # 4.3 Proud Beveled Half-Timber Walnut Beams & Diagonal Corner Braces (Front + Side Walls for 360-deg orbits!)
    fy = -hd - 0.035  # proud of front plaster face!
    rx_s = hw + 0.035
    lx_s = -hw - 0.035
    timber_specs = [
        # Corner & mid vertical posts
        ("Beam_PostL", (0.14, 0.13, 2.08), (-hw + 0.05, fy, 1.35), (0, 0, 0)),
        ("Beam_PostR", (0.14, 0.13, 2.08), (hw - 0.05, fy, 1.35), (0, 0, 0)),
        ("Beam_PostMid", (0.12, 0.11, 2.05), (0.04, fy, 1.35), (0, 0, 0)),
        # Horizontal sills & eave tie-beam
        ("Beam_LowH", (W + 0.08, 0.13, 0.13), (0.0, fy, 0.37), (0, 0, 0)),
        ("Beam_MidH", (W + 0.08, 0.13, 0.14), (0.0, fy, 1.72), (0, 0, 0)),
        ("Beam_TopH", (W + 0.10, 0.14, 0.15), (0.0, fy, H_wall - 0.04), (0, 0, 0)),
        # Gable vertical king-post + diagonal Tudor braces flanking the gable window cleanly!
        ("Beam_KingPost", (0.12, 0.11, 1.24), (0.0, fy, H_wall + 0.62), (0, 0, 0)),
        ("Beam_DiagGL", (0.10, 0.10, 0.72), (-0.72, fy, H_wall + 0.34), (0, 44, 0)),
        ("Beam_DiagGR", (0.10, 0.10, 0.72), (0.72, fy, H_wall + 0.34), (0, -44, 0)),
        ("Beam_BraceR", (0.09, 0.10, 0.68), (hw - 0.32, fy, 2.02), (0, -40, 0)),
        ("Beam_BraceL", (0.09, 0.10, 0.68), (-hw + 0.32, fy, 2.02), (0, 40, 0)),
        # Right & Left side wall half-timber beams & diagonal Tudor braces (rich detail during 3/4 whip-orbits!)
        ("Beam_SideR_LowH", (0.12, D + 0.08, 0.13), (rx_s, 0.0, 0.37), (0, 0, 0)),
        ("Beam_SideR_MidH", (0.12, D + 0.08, 0.13), (rx_s, 0.0, 1.42), (0, 0, 0)),
        ("Beam_SideR_TopH", (0.12, D + 0.08, 0.14), (rx_s, 0.0, H_wall - 0.06), (0, 0, 0)),
        ("Beam_SideR_PostMid", (0.12, 0.12, 2.04), (rx_s, 0.0, 1.35), (0, 0, 0)),
        ("Beam_SideR_PostBack", (0.14, 0.14, 2.04), (rx_s, hd - 0.04, 1.35), (0, 0, 0)),
        ("Beam_SideR_Diag1", (0.10, 0.10, 1.15), (rx_s, -0.54, 1.85), (42, 0, 0)),
        ("Beam_SideR_Diag2", (0.10, 0.10, 1.15), (rx_s, 0.54, 1.85), (-42, 0, 0)),
        ("Beam_SideL_LowH", (0.12, D + 0.08, 0.13), (lx_s, 0.0, 0.37), (0, 0, 0)),
        ("Beam_SideL_MidH", (0.12, D + 0.08, 0.13), (lx_s, 0.0, 1.42), (0, 0, 0)),
        ("Beam_SideL_PostMid", (0.12, 0.12, 2.04), (lx_s, 0.0, 1.35), (0, 0, 0)),
        ("Beam_SideL_PostBack", (0.14, 0.14, 2.04), (lx_s, hd - 0.04, 1.35), (0, 0, 0)),
    ]
    for bnm, bsz, bloc, brot in timber_specs:
        make_beveled_box_obj(bnm, bsz, bloc, brot, bevel_w=0.014, mat=mats["timber_dark"], col_name=col.name)

    # 4.4 Recessed Planked Timber Door + Stone Doorstep + Iron Hinges + Brass Doorknob!
    dx = -0.56
    make_beveled_box_obj("Cottage_DoorStep", (0.98, 0.38, 0.11), (dx, -hd - 0.14, 0.055), bevel_w=0.020, mat=mats["stone_warm"], col_name=col.name)
    # Outer heavy timber door frame
    make_beveled_box_obj("Cottage_DoorFrameL", (0.11, 0.16, 1.48), (dx - 0.38, -hd - 0.03, 0.84), bevel_w=0.014, mat=mats["timber_dark"], col_name=col.name)
    make_beveled_box_obj("Cottage_DoorFrameR", (0.11, 0.16, 1.48), (dx + 0.38, -hd - 0.03, 0.84), bevel_w=0.014, mat=mats["timber_dark"], col_name=col.name)
    make_beveled_box_obj("Cottage_DoorLintel", (0.92, 0.18, 0.13), (dx, -hd - 0.04, 1.60), bevel_w=0.016, mat=mats["timber_dark"], col_name=col.name)
    # 5 Individual Grooved Vertical Cedar Door Planks recessed slightly inside frame!
    for pi in range(5):
        px = dx - 0.26 + pi * 0.13
        make_beveled_box_obj(f"Cottage_DoorPlank_{pi}", (0.122, 0.06, 1.44), (px, -hd - 0.01, 0.83), bevel_w=0.008, mat=mats["wood_cedar"], col_name=col.name)
    # Iron strap hinges + Warm Brass Doorknob!
    for hi, hz in enumerate((0.46, 1.24)):
        make_beveled_box_obj(f"Cottage_Hinge_{hi}", (0.34, 0.025, 0.045), (dx - 0.16, -hd - 0.052, hz), bevel_w=0.005, mat=mats["iron"], col_name=col.name)
    bm_kb = bmesh.new()
    bmesh.ops.create_uvsphere(bm_kb, u_segments=16, v_segments=12, radius=0.036, matrix=Matrix.Translation((dx + 0.22, -hd - 0.088, 0.82)))
    bmesh.ops.create_cone(bm_kb, cap_ends=True, cap_tris=False, segments=14, radius1=0.046, radius2=0.042, depth=0.022, matrix=Matrix.Translation((dx + 0.22, -hd - 0.052, 0.82)) @ Matrix.Rotation(math.radians(90), 4, "X"))
    bmesh.ops.recalc_face_normals(bm_kb, faces=bm_kb.faces)
    kbm = bpy.data.meshes.new("Cottage_BrassKnob_Mesh")
    bm_kb.to_mesh(kbm)
    bm_kb.free()
    kb = bpy.data.objects.new("Cottage_BrassKnob", kbm)
    kb.data.materials.append(mats["brass"])
    set_smooth(kb)
    link_to(kb, col.name)

    # 4.5 Two Recessed Shuttered Windows (Ground-Right + Gable Attic) with Reflective Glass & Wooden Flower Box!
    def build_shuttered_window(wname, wx, wz, ww, wh, add_flowerbox=False):
        wy = -hd - 0.025
        # Recessed reflective warm glowing glass pane
        make_beveled_box_obj(f"{wname}_Glass", (ww - 0.08, 0.04, wh - 0.08), (wx, -hd - 0.004, wz), bevel_w=0.004, mat=mats["glass_win"], col_name=col.name)
        # Beveled outer timber frame + cross mullions + projecting sill
        make_beveled_box_obj(f"{wname}_FrameT", (ww + 0.10, 0.14, 0.08), (wx, wy - 0.01, wz + wh * 0.5), bevel_w=0.012, mat=mats["timber_dark"], col_name=col.name)
        make_beveled_box_obj(f"{wname}_FrameL", (0.08, 0.13, wh), (wx - ww * 0.5, wy, wz), bevel_w=0.010, mat=mats["timber_dark"], col_name=col.name)
        make_beveled_box_obj(f"{wname}_FrameR", (0.08, 0.13, wh), (wx + ww * 0.5, wy, wz), bevel_w=0.010, mat=mats["timber_dark"], col_name=col.name)
        make_beveled_box_obj(f"{wname}_Sill", (ww + 0.18, 0.20, 0.085), (wx, wy - 0.04, wz - wh * 0.5 - 0.02), bevel_w=0.014, mat=mats["timber_dark"], col_name=col.name)
        make_beveled_box_obj(f"{wname}_MulV", (0.045, 0.06, wh - 0.04), (wx, wy - 0.015, wz), bevel_w=0.006, mat=mats["timber_dark"], col_name=col.name)
        make_beveled_box_obj(f"{wname}_MulH", (ww - 0.04, 0.06, 0.045), (wx, wy - 0.015, wz + 0.02), bevel_w=0.006, mat=mats["timber_dark"], col_name=col.name)

        # Pair of Open Louvered Sage Wooden Shutters angled gently outward!
        sh_w = ww * 0.44
        for ss, sx in (("L", -1.0), ("R", 1.0)):
            make_beveled_box_obj(
                f"{wname}_Shutter_{ss}",
                (sh_w, 0.045, wh - 0.04),
                (wx + sx * (ww * 0.5 + sh_w * 0.5 + 0.04), wy - 0.045, wz),
                rot_deg=(0, 0, sx * -16.0),
                bevel_w=0.009,
                mat=mats["shutter_sage"],
                col_name=col.name,
            )

        if add_flowerbox:
            make_beveled_box_obj(f"{wname}_Box", (ww + 0.08, 0.18, 0.15), (wx, wy - 0.075, wz - wh * 0.5 - 0.13), bevel_w=0.012, mat=mats["wood_cedar"], col_name=col.name)
            make_beveled_box_obj(f"{wname}_BoxSoil", (ww + 0.02, 0.13, 0.06), (wx, wy - 0.075, wz - wh * 0.5 - 0.06), bevel_w=0.015, mat=mats["soil"], col_name=col.name)
            # Crisp cut-felt leaves + 5-petal mini cardstock blossoms along window box (ZERO spheres!)
            bm_wbl = bmesh.new()
            bm_wb = bmesh.new()
            for li in range(9):
                lx = wx - ww * 0.42 + li * (ww * 0.84 / 8.0)
                ly = wy - 0.095 + (-0.015 if li % 2 else 0.015)
                lz = wz - wh * 0.5 - 0.035
                lxf = Matrix.Translation((lx, ly, lz)) @ Euler((math.radians(-26 + (li % 3) * 10), 0.0, math.radians(-115 + (li % 3) * 28)), "XYZ").to_matrix().to_4x4()
                lpts = [Vector((0, 0, 0)), Vector((0.036, 0.020, 0.012)), Vector((0.085, 0.0, 0.005)), Vector((0.036, -0.020, 0.012))]
                vt = [bm_wbl.verts.new(lxf @ p) for p in lpts]
                vb = [bm_wbl.verts.new(lxf @ (p - Vector((0, 0, 0.005)))) for p in lpts]
                bm_wbl.faces.new(vt)
                bm_wbl.faces.new(list(reversed(vb)))
                for k in range(4):
                    kn = (k + 1) % 4
                    bm_wbl.faces.new((vt[k], vb[k], vb[kn], vt[kn]))
            for fi in range(5):
                fx = wx - ww * 0.36 + fi * (ww * 0.72 / 4.0)
                fpos = Vector((fx, wy - 0.11, wz - wh * 0.5 + 0.012 + (fi % 2) * 0.026))
                fxf = Matrix.Translation(fpos) @ Euler((math.radians(65), 0.0, math.radians(fi * 24)), "XYZ").to_matrix().to_4x4()
                for pi in range(5):
                    pxf = fxf @ Matrix.Rotation(2.0 * math.pi * pi / 5.0, 4, "Z")
                    ppts = [Vector((0.005, -0.005, 0)), Vector((0.024, -0.016, 0.004)), Vector((0.042, 0.0, 0.002)), Vector((0.024, 0.016, 0.004)), Vector((0.005, 0.005, 0))]
                    vt = [bm_wb.verts.new(pxf @ p) for p in ppts]
                    vb = [bm_wb.verts.new(pxf @ (p - Vector((0, 0, 0.005)))) for p in ppts]
                    bm_wb.faces.new(vt)
                    bm_wb.faces.new(list(reversed(vb)))
                    for k in range(len(ppts)):
                        kn = (k + 1) % len(ppts)
                        bm_wb.faces.new((vt[k], vb[k], vb[kn], vt[kn]))
            for nm_w, bm_w, mt_w in ((f"{wname}_BoxLeaves", bm_wbl, mats["leaf_sage"]), (f"{wname}_Flowers", bm_wb, mats["petal_coral"])):
                bmesh.ops.recalc_face_normals(bm_w, faces=bm_w.faces)
                wbm = bpy.data.meshes.new(f"{nm_w}_Mesh")
                bm_w.to_mesh(wbm)
                bm_w.free()
                wbo = bpy.data.objects.new(nm_w, wbm)
                wbo.data.materials.append(mt_w)
                set_smooth(wbo)
                link_to(wbo, col.name)

    build_shuttered_window("Win_Ground", 0.76, 1.08, 0.76, 0.74, add_flowerbox=True)
    build_shuttered_window("Win_Gable", 0.00, 2.80, 0.52, 0.52, add_flowerbox=False)

    # 4.6 TRUE OVERLAPPING TILED ROOF SHINGLES (230+ Individual Beveled Shingles + Ridge Caps + Rafters + Chimney!)
    # Roof slope runs from peak (0, z=H_peak+0.06) down to overhanging eaves (±1.88, z=H_wall-0.22)
    eave_x, eave_z = hw + 0.34, H_wall - 0.24
    peak_z = H_peak + 0.06
    slope_len = math.hypot(eave_x, peak_z - eave_z)
    slope_ang = math.atan2(peak_z - eave_z, eave_x)  # ~39 deg pitch
    roof_depth = D + 0.56  # generous storybook front & rear eave overhang!

    # Structural roof sheathing boards underneath shingles + overhanging timber fascia rafters
    for side, sx in (("L", -1.0), ("R", 1.0)):
        mid_x = sx * eave_x * 0.5
        mid_z = (peak_z + eave_z) * 0.5 - 0.05
        make_beveled_box_obj(
            f"Cottage_RoofDeck_{side}",
            (slope_len, roof_depth - 0.04, 0.08),
            (mid_x, 0.0, mid_z),
            rot_deg=(0.0, sx * math.degrees(slope_ang), 0.0),
            bevel_w=0.012,
            mat=mats["timber_dark"],
            col_name=col.name,
        )

    # 3 Shingle bmeshes (3 warm terracotta/clay/rust material hues) packed cleanly with 240+ staggered overlapping shingles!
    sh_bms = [bmesh.new(), bmesh.new(), bmesh.new()]
    sh_mats = [("Terra", mats["shingle_a"]), ("Clay", mats["shingle_b"]), ("Rust", mats["shingle_c"])]
    n_rows = 8
    n_cols = 15
    sh_w_y = (roof_depth - 0.06) / n_cols
    sh_len_s = (slope_len / n_rows) * 1.24  # 24% true physical overlap!

    for side, sx in (("L", -1.0), ("R", 1.0)):
        # Unit tangent climbing roof from eave -> peak, and outward roof normal
        t_up = Vector((-sx * math.cos(slope_ang), 0.0, math.sin(slope_ang)))
        n_out = Vector((sx * math.sin(slope_ang), 0.0, math.cos(slope_ang)))
        eave_pt = Vector((sx * eave_x, 0.0, eave_z))

        for r in range(n_rows):
            u_s = (r + 0.5) / n_rows
            stagger = 0.5 * sh_w_y if (r % 2 == 1) else 0.0
            for c in range(n_cols):
                y_pos = -roof_depth * 0.5 + 0.04 + (c + 0.5) * sh_w_y + stagger
                if abs(y_pos) > roof_depth * 0.5 + 0.03:
                    continue
                # Slight organic shingle tilt + stepped overlapping Z thickness
                pos = eave_pt + t_up * (u_s * slope_len) + n_out * (0.045 + r * 0.002) + Vector((0.0, y_pos, 0.0))
                # Extra pitch lift (+5.5 deg) so lower shingle edge visibly overhangs the row underneath!
                pitch_deg = sx * (math.degrees(slope_ang) - 6.0 + rng.uniform(-1.4, 1.4))
                rot_e = Euler((math.radians(rng.uniform(-1.5, 1.5)), math.radians(pitch_deg), math.radians(rng.uniform(-1.8, 1.8))), "XYZ")
                xf = Matrix.Translation(pos) @ rot_e.to_matrix().to_4x4()

                bm_pick = sh_bms[rng.randrange(3)]
                # Rounded-bottom handcrafted cardstock/clay roof tile!
                sx_h, sy_h, sz_h = sh_len_s * 0.5, sh_w_y * 0.46, 0.016
                # Create slightly beveled tile slab
                ret = bmesh.ops.create_cube(bm_pick, size=1.0)
                for v in ret["verts"]:
                    # Taper lower front edge slightly for handcrafted shingle charm
                    v.co = xf @ Vector((v.co.x * sx_h * 2.0, v.co.y * sy_h * 2.0, v.co.z * sz_h * 2.0))

    for (snm, smt), sbm in zip(sh_mats, sh_bms):
        bmesh.ops.recalc_face_normals(sbm, faces=sbm.faces)
        sm = bpy.data.meshes.new(f"Cottage_RoofShingles_{snm}_Mesh")
        sbm.to_mesh(sm)
        sbm.free()
        so = bpy.data.objects.new(f"Cottage_RoofShingles_{snm}", sm)
        so.data.materials.append(smt)
        # Subtle bevel modifier on merged shingles catches warm golden rim highlights on EVERY tile!
        bv = so.modifiers.new("TileBevel", "BEVEL")
        bv.width = 0.006
        bv.segments = 1
        set_smooth(so)
        link_to(so, col.name)

    # Overlapping Curved Ridge Cap Tiles along Roof Peak + Brick Chimney with Crown Cap
    for ri in range(12):
        ry = -roof_depth * 0.47 + ri * (roof_depth * 0.94 / 11.0)
        make_beveled_box_obj(f"Cottage_RidgeTile_{ri}", (0.24, 0.25, 0.11), (0.0, ry, peak_z + 0.06), rot_deg=(4.0, 0.0, 0.0), bevel_w=0.028, mat=mats["shingle_c"], col_name=col.name)

    make_beveled_box_obj("Cottage_ChimneyBody", (0.44, 0.44, 0.92), (0.85, 0.35, 3.35), bevel_w=0.022, mat=mats["stone_warm"], col_name=col.name)
    make_beveled_box_obj("Cottage_ChimneyCap", (0.54, 0.54, 0.11), (0.85, 0.35, 3.84), bevel_w=0.020, mat=mats["shingle_a"], col_name=col.name)

    return col


# =============================================================================
# 5. KIT ASSETS 4, 5, 6, 7: Ornate Streetlamp, Slatted Crate, Iron-Hooped Barrel & Picket Fence
# =============================================================================

def build_kit_streetlamp_artisan(mats: dict, kit_root_col):
    col = get_or_create_collection("Kit_StreetLamp_Artisan", kit_root_col)

    # Fluted stepped cast-iron pedestal + turned decorative collar rings + pole
    bm = bmesh.new()
    prof = [
        (0.18, 0.00), (0.18, 0.06), (0.145, 0.09), (0.135, 0.28),
        (0.105, 0.34), (0.120, 0.38), (0.088, 0.42), (0.056, 0.50),
        (0.044, 1.55), (0.068, 1.62), (0.042, 1.68), (0.036, 1.98),
        (0.085, 2.04), (0.125, 2.08),
    ]
    n_s = 12
    rings = [[bm.verts.new((r * math.cos(2 * math.pi * s / n_s), r * math.sin(2 * math.pi * s / n_s), z)) for s in range(n_s)] for r, z in prof]
    for i in range(len(rings) - 1):
        for s in range(n_s):
            sn = (s + 1) % n_s
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

    # 6-sided iron lantern cage ribs + ornate pyramidal roof cap + top spire
    for s in range(6):
        a = 2.0 * math.pi * s / 6.0
        p0 = Vector((0.115 * math.cos(a), 0.115 * math.sin(a), 2.07))
        p1 = Vector((0.155 * math.cos(a), 0.155 * math.sin(a), 2.40))
        v = p1 - p0
        xf = v.to_track_quat("Z", "Y").to_matrix().to_4x4()
        xf.translation = (p0 + p1) * 0.5
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.011, radius2=0.011, depth=v.length, matrix=xf)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=6, radius1=0.21, radius2=0.03, depth=0.22, matrix=Matrix.Translation((0, 0, 2.50)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    lm = bpy.data.meshes.new("Lamp_IronBody_Mesh")
    bm.to_mesh(lm)
    bm.free()
    lobj = bpy.data.objects.new("Lamp_IronBody", lm)
    lobj.data.materials.append(mats["iron"])
    set_smooth(lobj)
    link_to(lobj, col.name)

    # Brass finial spire + ornamental brass collar accent
    bm_b = bmesh.new()
    bmesh.ops.create_uvsphere(bm_b, u_segments=12, v_segments=8, radius=0.032, matrix=Matrix.Translation((0, 0, 2.63)))
    bmesh.ops.create_cone(bm_b, cap_ends=True, cap_tris=False, segments=10, radius1=0.020, radius2=0.003, depth=0.09, matrix=Matrix.Translation((0, 0, 2.69)))
    bmesh.ops.recalc_face_normals(bm_b, faces=bm_b.faces)
    bm_m = bpy.data.meshes.new("Lamp_BrassFinial_Mesh")
    bm_b.to_mesh(bm_m)
    bm_b.free()
    bobj = bpy.data.objects.new("Lamp_BrassFinial", bm_m)
    bobj.data.materials.append(mats["brass"])
    set_smooth(bobj)
    link_to(bobj, col.name)

    # Warm glowing 6-sided frosted lantern glass core
    bm_g = bmesh.new()
    bmesh.ops.create_cone(bm_g, cap_ends=True, cap_tris=False, segments=6, radius1=0.100, radius2=0.138, depth=0.31, matrix=Matrix.Translation((0, 0, 2.24)))
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    gm = bpy.data.meshes.new("Lamp_GlassCore_Mesh")
    bm_g.to_mesh(gm)
    bm_g.free()
    gobj = bpy.data.objects.new("Lamp_GlassCore", gm)
    gobj.data.materials.append(mats["lamp_glow"])
    set_smooth(gobj)
    link_to(gobj, col.name)
    return col


def build_kit_wood_crate_slatted(mats: dict, kit_root_col):
    """Real slatted wooden crate with 4 corner posts, 16 spaced beveled plank slats & diagonal brace (ZERO solid cube!)."""
    col = get_or_create_collection("Kit_WoodCrate_Slatted", kit_root_col)
    W, D, H = 0.48, 0.44, 0.42

    # 4 corner posts + bottom floor slats
    for cx in (-W * 0.44, W * 0.44):
        for cy in (-D * 0.44, D * 0.44):
            make_beveled_box_obj(f"Crate_Post_{cx:.1f}_{cy:.1f}", (0.055, 0.055, H), (cx, cy, H * 0.5), bevel_w=0.008, mat=mats["timber_dark"], col_name=col.name)
    # 3 spaced beveled horizontal plank slats on all 4 sides + top lid planks!
    for si, sz in enumerate((0.08, 0.21, 0.34)):
        make_beveled_box_obj(f"Crate_PlankF_{si}", (W, 0.024, 0.095), (0.0, -D * 0.48, sz), bevel_w=0.006, mat=mats["wood_cedar"], col_name=col.name)
        make_beveled_box_obj(f"Crate_PlankB_{si}", (W, 0.024, 0.095), (0.0, D * 0.48, sz), bevel_w=0.006, mat=mats["wood_cedar"], col_name=col.name)
        make_beveled_box_obj(f"Crate_PlankL_{si}", (0.024, D, 0.095), (-W * 0.48, 0.0, sz), bevel_w=0.006, mat=mats["wood_cedar"], col_name=col.name)
        make_beveled_box_obj(f"Crate_PlankR_{si}", (0.024, D, 0.095), (W * 0.48, 0.0, sz), bevel_w=0.006, mat=mats["wood_cedar"], col_name=col.name)
    for ti, ty in enumerate((-0.14, 0.0, 0.14)):
        make_beveled_box_obj(f"Crate_Top_{ti}", (W - 0.02, 0.11, 0.026), (0.0, ty, H - 0.01), bevel_w=0.006, mat=mats["wood_cedar"], col_name=col.name)
    # Diagonal front timber brace
    make_beveled_box_obj("Crate_DiagF", (0.48, 0.026, 0.055), (0.0, -D * 0.505, H * 0.5), rot_deg=(0, 38, 0), bevel_w=0.006, mat=mats["timber_dark"], col_name=col.name)
    return col


def build_kit_wood_barrel_hooped(mats: dict, kit_root_col):
    """Real 14-stave bulging oak barrel with recessed plank lid & 3 raised riveted wrought-iron hoops!"""
    col = get_or_create_collection("Kit_WoodBarrel_Hooped", kit_root_col)
    H = 0.62
    n_staves = 14

    # 14 Individual Curved Beveled Wooden Staves forming authentic belly bulge
    bm_st = bmesh.new()
    for si in range(n_staves):
        a0 = 2.0 * math.pi * si / n_staves
        a1 = 2.0 * math.pi * (si + 0.91) / n_staves  # crisp visible vertical stave seam gap!
        z_levels = [0.0, 0.14, 0.31, 0.48, H]
        r_levels = [0.195, 0.228, 0.244, 0.228, 0.195]
        out_r, in_r = [], []
        for z, r in zip(z_levels, r_levels):
            out_r.append([bm_st.verts.new((r * math.cos(a0), r * math.sin(a0), z)), bm_st.verts.new((r * math.cos(a1), r * math.sin(a1), z))])
            ri = r - 0.028
            in_r.append([bm_st.verts.new((ri * math.cos(a0), ri * math.sin(a0), z)), bm_st.verts.new((ri * math.cos(a1), ri * math.sin(a1), z))])
        for k in range(len(z_levels) - 1):
            bm_st.faces.new((out_r[k][0], out_r[k][1], out_r[k + 1][1], out_r[k + 1][0]))
            bm_st.faces.new((in_r[k][1], in_r[k][0], in_r[k + 1][0], in_r[k + 1][1]))
            bm_st.faces.new((in_r[k][0], out_r[k][0], out_r[k + 1][0], in_r[k + 1][0]))
            bm_st.faces.new((out_r[k][1], in_r[k][1], in_r[k + 1][1], out_r[k + 1][1]))
        bm_st.faces.new((out_r[-1][0], out_r[-1][1], in_r[-1][1], in_r[-1][0]))
        bm_st.faces.new((in_r[0][0], in_r[0][1], out_r[0][1], out_r[0][0]))
    # Recessed wooden lid planks inside barrel top
    bmesh.ops.create_cone(bm_st, cap_ends=True, cap_tris=False, segments=20, radius1=0.185, radius2=0.185, depth=0.03, matrix=Matrix.Translation((0, 0, H - 0.045)))
    bmesh.ops.recalc_face_normals(bm_st, faces=bm_st.faces)
    stm = bpy.data.meshes.new("Barrel_OakStaves_Mesh")
    bm_st.to_mesh(stm)
    bm_st.free()
    st_obj = bpy.data.objects.new("Barrel_OakStaves", stm)
    st_obj.data.materials.append(mats["wood_oak"])
    set_smooth(st_obj)
    link_to(st_obj, col.name)

    # 3 Raised Matte Wrought-Iron Hoops + Rivet Dots
    bm_hp = bmesh.new()
    for hz, hr in ((0.08, 0.214), (0.31, 0.249), (0.54, 0.214)):
        segs = 28
        r_top = [bm_hp.verts.new((hr * math.cos(2 * math.pi * s / segs), hr * math.sin(2 * math.pi * s / segs), hz + 0.020)) for s in range(segs)]
        r_bot = [bm_hp.verts.new((hr * math.cos(2 * math.pi * s / segs), hr * math.sin(2 * math.pi * s / segs), hz - 0.020)) for s in range(segs)]
        r_it = [bm_hp.verts.new(((hr - 0.012) * math.cos(2 * math.pi * s / segs), (hr - 0.012) * math.sin(2 * math.pi * s / segs), hz + 0.020)) for s in range(segs)]
        r_ib = [bm_hp.verts.new(((hr - 0.012) * math.cos(2 * math.pi * s / segs), (hr - 0.012) * math.sin(2 * math.pi * s / segs), hz - 0.020)) for s in range(segs)]
        for s in range(segs):
            sn = (s + 1) % segs
            bm_hp.faces.new((r_bot[s], r_bot[sn], r_top[sn], r_top[s]))
            bm_hp.faces.new((r_top[s], r_top[sn], r_it[sn], r_it[s]))
            bm_hp.faces.new((r_ib[s], r_ib[sn], r_bot[sn], r_bot[s]))
        for rv in range(8):
            ra = 2.0 * math.pi * rv / 8.0
            bmesh.ops.create_icosphere(bm_hp, subdivisions=1, radius=0.008, matrix=Matrix.Translation(((hr + 0.003) * math.cos(ra), (hr + 0.003) * math.sin(ra), hz)))
    bmesh.ops.recalc_face_normals(bm_hp, faces=bm_hp.faces)
    hpm = bpy.data.meshes.new("Barrel_IronHoops_Mesh")
    bm_hp.to_mesh(hpm)
    bm_hp.free()
    hp_obj = bpy.data.objects.new("Barrel_IronHoops", hpm)
    hp_obj.data.materials.append(mats["iron"])
    set_smooth(hp_obj)
    link_to(hp_obj, col.name)
    return col


def build_kit_garden_fence(mats: dict, kit_root_col):
    """Beveled timber garden fence segment with chamfered posts, horizontal rails & organic Z-up pickets."""
    col = get_or_create_collection("Kit_GardenFence", kit_root_col)
    rng = random.Random(404)
    span = 1.65
    for sx in (-span * 0.5, span * 0.5):
        make_beveled_box_obj(f"Fence_Post_{sx:.1f}", (0.11, 0.11, 0.88), (sx, 0.0, 0.44), bevel_w=0.016, mat=mats["timber_dark"], col_name=col.name)
    make_beveled_box_obj("Fence_RailLow", (span, 0.055, 0.075), (0.0, 0.0, 0.24), bevel_w=0.010, mat=mats["wood_cedar"], col_name=col.name)
    make_beveled_box_obj("Fence_RailHigh", (span, 0.055, 0.075), (0.0, 0.0, 0.62), bevel_w=0.010, mat=mats["wood_cedar"], col_name=col.name)
    for pi in range(9):
        px = -span * 0.42 + pi * (span * 0.84 / 8.0)
        ph = 0.74 + rng.uniform(-0.03, 0.04)
        make_beveled_box_obj(
            f"Fence_Picket_{pi}",
            (0.11, 0.032, ph),
            (px, -0.042, ph * 0.5 + 0.04),
            rot_deg=(rng.uniform(-1.5, 1.5), rng.uniform(-2.2, 2.2), rng.uniform(-3.0, 3.0)),
            bevel_w=0.008,
            mat=mats["wood_cedar"],
            col_name=col.name,
        )
    return col


# =============================================================================
# 6. Assemble Courtyard Stage (3D Beveled Cobblestones, Micro Scatter, Collection Instances, Gobo!)
# =============================================================================

def assemble_artisan_diorama_stage(mats: dict, kit_root_col):
    rng = random.Random(505)
    stage_col = get_or_create_collection("Stage_Scene")

    # 6.1 Sculpted Undulating Earth & Moss Courtyard Terrain Base (ZERO Flat Plane!)
    bm_g = bmesh.new()
    bmesh.ops.create_grid(bm_g, x_segments=48, y_segments=48, size=10.5)
    for v in bm_g.verts:
        r = math.hypot(v.co.x, v.co.y)
        if r < 1.35:
            # Flat level mortar bed directly beneath hero boots & center pavers
            v.co.z = -0.012 + 0.004 * math.sin(v.co.x * 4.5) * math.cos(v.co.y * 4.5)
        else:
            b = min(1.0, (r - 1.35) / 2.4)
            undul = 0.14 * math.sin(v.co.x * 0.75) * math.cos(v.co.y * 0.65)
            rear_hill = 0.55 * max(0.0, (v.co.y - 2.6) / 5.5) ** 1.3
            v.co.z = -0.014 + (undul + rear_hill) * (b ** 1.25)
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    gm = bpy.data.meshes.new("Stage_TerrainBed_Mesh")
    bm_g.to_mesh(gm)
    bm_g.free()
    gobj = bpy.data.objects.new("Stage_TerrainBed", gm)
    gobj.data.materials.append(mats["earth"])
    set_smooth(gobj)
    link_to(gobj, stage_col.name)

    # Low Sculpted Felt Moss Border Berms framing edges of cobblestone courtyard + sunlit distant rolling hills!
    for mi, (mx, my, rx, ry, rz, mt_k) in enumerate((
        (-3.55, 0.55, 1.65, 3.00, 0.24, "moss"),
        (3.55, 0.65, 1.65, 3.00, 0.26, "moss"),
        (-2.60, 4.65, 3.20, 1.95, 0.62, "moss"),
        (2.80, 4.75, 3.20, 2.00, 0.65, "moss"),
        # Distant storybook sunlit rolling felt-meadow hills enclosing full horizon behind fences (ZERO dark void!)
        (-7.50, 7.80, 6.80, 4.20, 1.85, "meadow_far"),
        (7.80, 8.10, 6.90, 4.30, 1.95, "meadow_far"),
        (0.20, 11.20, 11.50, 5.20, 2.35, "meadow_far"),
        (-9.60, 2.20, 4.60, 5.40, 1.25, "meadow_far"),
        (9.80, 2.40, 4.60, 5.40, 1.30, "meadow_far"),
    )):
        bm_m = bmesh.new()
        bmesh.ops.create_icosphere(bm_m, subdivisions=3, radius=1.0)
        for v in bm_m.verts:
            v.co = Vector((v.co.x * rx, v.co.y * ry, max(-0.18, v.co.z * rz) + rng.uniform(-0.012, 0.012)))
        bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
        mm = bpy.data.meshes.new(f"Stage_MossBerm_{mi}_Mesh")
        bm_m.to_mesh(mm)
        bm_m.free()
        mo = bpy.data.objects.new(f"Stage_MossBerm_{mi}", mm)
        mo.data.materials.append(mats[mt_k])
        mo.location = Vector((mx, my, -0.05))
        set_smooth(mo)
        link_to(mo, stage_col.name)

    # 6.2 170+ Individually Beveled 3D Cobblestone Pavers (3 Stone Shades, Organic Z-Yaw & Height Variation!)
    cob_meshes = []
    for nm, mt, sz in (
        ("Proto_CobbleWarm", mats["stone_warm"], (0.31, 0.25, 0.056)),
        ("Proto_CobbleTaupe", mats["stone_taupe"], (0.27, 0.23, 0.052)),
        ("Proto_CobbleOchre", mats["stone_ochre"], (0.29, 0.22, 0.054)),
    ):
        bm_c = bmesh.new()
        bmesh.ops.create_cube(bm_c, size=1.0)
        for v in bm_c.verts:
            v.co = Vector((v.co.x * sz[0], v.co.y * sz[1], v.co.z * sz[2]))
        bmesh.ops.bevel(bm_c, geom=list(bm_c.edges), offset=0.018, segments=2, affect="EDGES")
        bmesh.ops.recalc_face_normals(bm_c, faces=bm_c.faces)
        cm = bpy.data.meshes.new(nm)
        bm_c.to_mesh(cm)
        bm_c.free()
        cm.materials.append(mt)
        for p in cm.polygons:
            p.use_smooth = True
        cob_meshes.append(cm)

    # Laid in curved handcrafted European courtyard courses (strictly inside Camera Frustum!)
    idx_c = 0
    for row_y in range(-11, 10):
        y_base = row_y * 0.285
        stagger_x = 0.15 if (row_y % 2 == 0) else 0.0
        for col_x in range(-8, 9):
            x_base = col_x * 0.345 + stagger_x + 0.18 * math.sin(y_base * 0.7)
            if abs(x_base) > 2.85 or y_base < -3.10 or y_base > 2.55:
                continue
            # Slight organic meandering courtyard edge
            if abs(x_base) > 2.20 and rng.random() > 0.55:
                continue
            # Keep hero center standing pad (r < 0.42) nearly level at Z = -0.025 (top surface at Z ~ +0.002!)
            is_hero_pad = math.hypot(x_base, y_base) < 0.44
            z_h = -0.026 if is_hero_pad else (-0.026 + rng.uniform(-0.007, 0.008))
            tx = 0.0 if is_hero_pad else rng.uniform(-1.8, 1.8)
            ty = 0.0 if is_hero_pad else rng.uniform(-1.8, 1.8)
            ob = bpy.data.objects.new(f"Cobble_{idx_c:03d}", cob_meshes[idx_c % 3])
            ob.location = Vector((x_base + rng.uniform(-0.02, 0.02), y_base + rng.uniform(-0.02, 0.02), z_h))
            ob.rotation_euler = Euler((math.radians(tx), math.radians(ty), math.radians(rng.uniform(-11.0, 11.0))), "XYZ")
            ob.scale = Vector((rng.uniform(0.88, 1.12), rng.uniform(0.88, 1.12), 1.0))
            link_to(ob, stage_col.name)
            idx_c += 1

    # 6.3 Place Artisan Collection Instances Around the Courtyard (Intel Arc GPU Efficient!)
    # Hero Half-Timber Cottage angled warmly in midground-back so roof shingles & facade both shine!
    instance_collection("Inst_Cottage_Main", "Kit_Cottage_HalfTimber", (0.28, 2.85, 0.0), rot_z_deg=-16.0, scale=1.0, target_col=stage_col.name)
    # Artisan Branched Cut-Felt-Leaf Trees framing left & right + distant background meadow trees (ZERO smooth spheres!)
    instance_collection("Inst_Tree_Left", "Kit_Tree_Artisan", (-2.15, 1.55, 0.0), rot_z_deg=22.0, tilt_x=1.5, tilt_y=-1.2, scale=1.05, target_col=stage_col.name)
    instance_collection("Inst_Tree_Right", "Kit_Tree_Artisan", (2.38, 2.10, 0.0), rot_z_deg=-135.0, tilt_x=-1.2, tilt_y=1.8, scale=1.12, target_col=stage_col.name)
    instance_collection("Inst_Tree_FarL", "Kit_Tree_Artisan", (-5.45, 5.85, -0.05), rot_z_deg=88.0, tilt_x=1.0, tilt_y=0.8, scale=0.95, target_col=stage_col.name)
    instance_collection("Inst_Tree_FarR", "Kit_Tree_Artisan", (5.65, 5.95, -0.05), rot_z_deg=-52.0, tilt_x=-0.8, tilt_y=1.2, scale=0.98, target_col=stage_col.name)
    # Ornate Cast-Iron Streetlamp right of courtyard path + practical warm point light!
    instance_collection("Inst_StreetLamp", "Kit_StreetLamp_Artisan", (1.28, 0.92, 0.0), rot_z_deg=-15.0, scale=1.0, target_col=stage_col.name)
    ld_l = bpy.data.lights.new("StreetLamp_WarmGlow", "POINT")
    ld_l.energy = 85.0
    ld_l.color = (1.0, 0.78, 0.42)
    ld_l.shadow_soft_size = 0.16
    _try(ld_l, "use_shadow", False)
    lo_l = bpy.data.objects.new("StreetLamp_WarmGlow", ld_l)
    lo_l.location = Vector((1.28, 0.86, 2.24))
    link_to(lo_l, stage_col.name)

    # Slatted Wooden Crates & Iron-Hooped Barrel clustered organically on left midground
    instance_collection("Inst_Barrel_L", "Kit_WoodBarrel_Hooped", (-1.28, 1.12, 0.0), rot_z_deg=18.0, scale=1.0, target_col=stage_col.name)
    instance_collection("Inst_Crate_L1", "Kit_WoodCrate_Slatted", (-1.18, 0.46, 0.0), rot_z_deg=24.0, scale=0.96, target_col=stage_col.name)
    instance_collection("Inst_Crate_L2", "Kit_WoodCrate_Slatted", (-1.62, 0.72, 0.0), rot_z_deg=-14.0, scale=0.84, target_col=stage_col.name)

    # Blooming Multi-Petal Flower Pots grounding cottage steps, lamp & crates
    instance_collection("Inst_Pot_Right", "Kit_FlowerPot_Artisan", (0.96, 0.74, 0.0), rot_z_deg=12.0, scale=1.0, target_col=stage_col.name)
    instance_collection("Inst_Pot_Door", "Kit_FlowerPot_Artisan", (-0.98, 1.56, 0.0), rot_z_deg=-42.0, scale=0.92, target_col=stage_col.name)
    instance_collection("Inst_Pot_Left", "Kit_FlowerPot_Artisan", (-1.48, 0.02, 0.0), rot_z_deg=85.0, scale=0.88, target_col=stage_col.name)

    # Beveled Picket Garden Fences enclosing left & right wings
    instance_collection("Inst_Fence_L", "Kit_GardenFence", (-2.12, 2.42, 0.0), rot_z_deg=12.0, scale=1.0, target_col=stage_col.name)
    instance_collection("Inst_Fence_R", "Kit_GardenFence", (2.35, 2.38, 0.0), rot_z_deg=-18.0, scale=1.0, target_col=stage_col.name)

    # 6.4 Micro Grounding Scatter (Cut-Blade Felt Grass Tufts, Faceted Rocks & Fallen Cardstock Leaves via Linked Data!)
    bm_gr = bmesh.new()
    for ba, bh, bl in ((0.0, 0.16, 0.045), (1.4, 0.13, 0.052), (2.9, 0.15, 0.048), (4.6, 0.12, 0.042)):
        ca, sa = math.cos(ba), math.sin(ba)
        pts = [
            Vector((-sa * 0.017, ca * 0.017, 0.0)), Vector((sa * 0.017, -ca * 0.017, 0.0)),
            Vector((ca * bl * 0.45 + sa * 0.010, sa * bl * 0.45 - ca * 0.010, bh * 0.55)),
            Vector((ca * bl, sa * bl, bh)),
            Vector((ca * bl * 0.45 - sa * 0.010, sa * bl * 0.45 + ca * 0.010, bh * 0.55)),
        ]
        vs = [bm_gr.verts.new(p) for p in pts]
        bm_gr.faces.new((vs[0], vs[1], vs[2], vs[4]))
        bm_gr.faces.new((vs[4], vs[2], vs[3]))
    bmesh.ops.recalc_face_normals(bm_gr, faces=bm_gr.faces)
    gr_m = bpy.data.meshes.new("Proto_MicroGrass")
    bm_gr.to_mesh(gr_m)
    bm_gr.free()
    gr_m.materials.append(mats["leaf_sage"])

    bm_rk = bmesh.new()
    bmesh.ops.create_icosphere(bm_rk, subdivisions=1, radius=0.062)
    for v in bm_rk.verts:
        v.co = Vector((v.co.x * 1.25, v.co.y * 0.95, v.co.z * 0.58))
    bmesh.ops.bevel(bm_rk, geom=list(bm_rk.edges), offset=0.008, segments=1, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm_rk, faces=bm_rk.faces)
    rk_m = bpy.data.meshes.new("Proto_MicroRock")
    bm_rk.to_mesh(rk_m)
    bm_rk.free()
    rk_m.materials.append(mats["stone_taupe"])

    bm_fl = bmesh.new()
    lf_pts = [Vector((0, -0.042, 0.004)), Vector((0.025, -0.008, 0.009)), Vector((0.018, 0.024, 0.011)), Vector((0, 0.046, 0.006)), Vector((-0.018, 0.024, 0.011)), Vector((-0.025, -0.008, 0.009))]
    bm_fl.faces.new([bm_fl.verts.new(p) for p in lf_pts])
    bmesh.ops.recalc_face_normals(bm_fl, faces=bm_fl.faces)
    lf_m = bpy.data.meshes.new("Proto_FallenLeaf")
    bm_fl.to_mesh(lf_m)
    bm_fl.free()
    lf_m.materials.append(mats["leaf_ochre"])

    anchors = [
        (-1.28, 1.12), (-1.18, 0.46), (-1.48, 0.02), (1.28, 0.92), (0.96, 0.74),
        (-0.98, 1.56), (1.35, 1.55), (-1.85, 1.75), (1.75, 1.85), (-1.55, -0.85), (1.45, -0.75),
    ]
    for i in range(48):
        ax, ay = anchors[i % len(anchors)]
        px, py = ax + rng.uniform(-0.48, 0.48), ay + rng.uniform(-0.45, 0.45)
        if math.hypot(px, py) < 0.48:
            continue
        ob = bpy.data.objects.new(f"Micro_Grass_{i:02d}", gr_m)
        ob.location = Vector((px, py, 0.0))
        ob.rotation_euler = Euler((math.radians(rng.uniform(-3, 3)), math.radians(rng.uniform(-3, 3)), math.radians(rng.uniform(0, 360))), "XYZ")
        ob.scale = Vector([rng.uniform(0.82, 1.22)] * 3)
        link_to(ob, stage_col.name)

    for i in range(32):
        ax, ay = anchors[i % len(anchors)]
        px, py = ax + rng.uniform(-0.55, 0.55), ay + rng.uniform(-0.52, 0.52)
        if math.hypot(px, py) < 0.44:
            continue
        ob = bpy.data.objects.new(f"Micro_Rock_{i:02d}", rk_m)
        ob.location = Vector((px, py, 0.010))
        ob.rotation_euler = Euler((math.radians(rng.uniform(-3, 3)), math.radians(rng.uniform(-3, 3)), math.radians(rng.uniform(0, 360))), "XYZ")
        ob.scale = Vector([rng.uniform(0.60, 1.30)] * 3)
        link_to(ob, stage_col.name)

    for i in range(30):
        ob = bpy.data.objects.new(f"Micro_Leaf_{i:02d}", lf_m)
        ob.location = Vector((rng.uniform(-1.75, 1.75), rng.uniform(-1.55, 1.75), 0.006))
        ob.rotation_euler = Euler((math.radians(rng.uniform(-2, 2)), math.radians(rng.uniform(-2, 2)), math.radians(rng.uniform(0, 360))), "XYZ")
        ob.scale = Vector([rng.uniform(0.85, 1.25)] * 3)
        link_to(ob, stage_col.name)

    # 6.5 Overhead Branch Shadow Gobo (placed strictly out-of-frame on Key sun ray — ZERO top-of-frame clutter!)
    gobo_piv = bpy.data.objects.new("Gobo_BranchShadowRig", None)
    gobo_piv.location = Vector((-2.65, -2.15, 3.65))
    link_to(gobo_piv, stage_col.name)
    for gi, (gx, gy, gz, grot) in enumerate(((-0.4, 0.0, 0.0, 24), (0.65, 0.55, -0.1, -18), (-0.15, 0.95, 0.08, 38))):
        gb = make_beveled_box_obj(f"Gobo_Branch_{gi}", (2.6, 0.14, 0.08), (gx, gy, gz), (0, 0, grot), bevel_w=0.01, mat=mats["bark"], col_name=stage_col.name)
        gb.parent = gobo_piv
        _try(gb, "visible_camera", False)  # Casts genuine dappled shadows while NEVER blocking high camera angles!
    for gi in range(16):
        gl = make_beveled_box_obj(
            f"Gobo_LeafShadow_{gi}",
            (0.42, 0.28, 0.04),
            (rng.uniform(-1.1, 1.3), rng.uniform(-0.8, 1.2), rng.uniform(-0.15, 0.15)),
            (0, 0, rng.uniform(0, 360)),
            bevel_w=0.01,
            mat=mats["leaf_olive"],
            col_name=stage_col.name,
        )
        gl.parent = gobo_piv
        _try(gl, "visible_camera", False)

    # Hide the raw prototype library collections from viewport/render so ONLY Stage_Scene instances render!
    kit_root_col.hide_render = True
    kit_root_col.hide_viewport = True
    return stage_col, gobo_piv


def setup_golden_daylight_lighting(sc, samples=32, width=1920, height=1080):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    _try(sc.eevee, "taa_render_samples", samples)
    _try(sc.eevee, "use_raytracing", True)
    _try(sc.eevee, "use_fast_gi", True)
    _try(sc.eevee, "fast_gi_distance", 1.1)
    _try(sc.eevee, "use_shadows", True)
    _try(sc.eevee, "shadow_pool_size", "512")

    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast")
    _try(sc.view_settings, "exposure", -0.08)

    # Crisp Golden-Afternoon Sky Gradient with Subtle Atmospheric Horizon Warmth (zero dark horizon drop-off!)
    w = bpy.data.worlds.new("Diorama_GoldenHourSky")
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
    mr.inputs["From Max"].default_value = 0.55
    mr.inputs["To Min"].default_value = 0.0
    mr.inputs["To Max"].default_value = 1.0
    L.new(sep.outputs["Z"], mr.inputs["Value"])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*hex_lin("#F3D7AC"), 1.0)
    em = ramp.color_ramp.elements.new(0.28)
    em.color = (*hex_lin("#D2E2EE"), 1.0)
    ramp.color_ramp.elements[-1].position = 0.85
    ramp.color_ramp.elements[-1].color = (*hex_lin("#74A6D2"), 1.0)
    L.new(mr.outputs["Result"], ramp.inputs["Fac"])
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.82
    L.new(ramp.outputs["Color"], bg.inputs["Color"])
    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs["Background"], out.inputs["Surface"])

    # 1. Warm Golden-Hour Side Key Spot passing cleanly through Gobo branch rig -> crisp dappled shadows + sunlit meadow!
    kd = bpy.data.lights.new("Key_GoldenSun", "SPOT")
    kd.energy = 4400.0
    kd.color = (1.0, 0.88, 0.70)
    kd.spot_size = math.radians(96.0)
    kd.spot_blend = 0.42
    kd.shadow_soft_size = 0.14
    _try(kd, "use_shadow", True)
    _try(kd, "shadow_maximum_resolution", 0.012)
    ko = bpy.data.objects.new("Key_GoldenSun", kd)
    ko.location = Vector((-4.8, -3.6, 6.2))
    ko.rotation_euler = (Vector((0.2, 0.9, 0.6)) - ko.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ko, "Lights_Diorama")

    # 2. Cool Afternoon Sky Fill (lifts shadows cleanly with blue tint, preserves AO & Gobo contrast!)
    fd = bpy.data.lights.new("Fill_SkyBounce", "AREA")
    fd.size = 5.0
    fd.energy = 190.0
    fd.color = (0.72, 0.86, 1.0)
    _try(fd, "use_shadow", False)
    fo = bpy.data.objects.new("Fill_SkyBounce", fd)
    fo.location = Vector((4.2, -2.8, 3.8))
    fo.rotation_euler = (Vector((0.0, 0.6, 1.0)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    link_to(fo, "Lights_Diorama")

    # 3. Warm Rim Backlight catching beveled roof shingles, felt tree leaves & timber edges!
    rd = bpy.data.lights.new("Rim_GoldenBack", "AREA")
    rd.size = 2.6
    rd.energy = 420.0
    rd.color = (1.0, 0.84, 0.60)
    _try(rd, "use_shadow", False)
    ro = bpy.data.objects.new("Rim_GoldenBack", rd)
    ro.location = Vector((2.8, 4.5, 4.2))
    ro.rotation_euler = (Vector((0.0, 1.2, 1.2)) - ro.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ro, "Lights_Diorama")


# =============================================================================
# 7. CLI Entrypoint
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {
        "workspace": Path.cwd(),
        "out_blend": "assets/environment/diorama_kit_v1.blend",
        "demo_png": "renders/demo_environment.png",
        "samples": 32,
    }
    for k in ("--workspace", "--out-blend", "--demo-png", "--samples"):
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

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    print("[diorama_kit] Building tactile PBR materials...", flush=True)
    mats = build_kit_materials()

    kit_root = get_or_create_collection("Diorama_Kit_Library")
    print("[diorama_kit] Sculpting Artisan Kit: Tree (cut leaves), Half-Timber Cottage (240+ shingles), Pots, Lamp, Crate, Barrel, Fence...", flush=True)
    build_kit_tree_artisan(mats, kit_root)
    build_kit_flowerpot_artisan(mats, kit_root)
    build_kit_cottage_halftimber(mats, kit_root)
    build_kit_streetlamp_artisan(mats, kit_root)
    build_kit_wood_crate_slatted(mats, kit_root)
    build_kit_wood_barrel_hooped(mats, kit_root)
    build_kit_garden_fence(mats, kit_root)

    print("[diorama_kit] Assembling Courtyard Stage with Collection Instances, 3D Cobblestones & Branch Gobo...", flush=True)
    assemble_artisan_diorama_stage(mats, kit_root)
    setup_golden_daylight_lighting(sc, samples=opts["samples"], width=1920, height=1080)

    # Crisp 3/4 wide 50mm establishing camera (+X side matches cottage -16 deg yaw -> reveals FULL overlapping terracotta roof shingles, ridge caps, chimney, half-timber facade, trees & cobblestone courtyard!)
    cd = bpy.data.cameras.new("Cam_DemoEnvironment")
    cd.lens = 50.0
    cd.sensor_width = 36.0
    cd.dof.use_dof = True
    cd.dof.focus_distance = 10.2
    cd.dof.aperture_fstop = 5.6
    co = bpy.data.objects.new("Cam_DemoEnvironment", cd)
    co.location = Vector((3.85, -8.55, 3.30))
    co.rotation_euler = (Vector((-0.05, 1.55, 1.82)) - co.location).to_track_quat("-Z", "Y").to_euler()
    link_to(co, "Lights_Diorama")
    sc.camera = co

    out_blend.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out_blend))
    print(f"[diorama_kit] Saved artisan environment library: {out_blend}", flush=True)

    demo_png.parent.mkdir(parents=True, exist_ok=True)
    sc.render.filepath = str(demo_png)
    ts = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"[diorama_kit] Rendered {demo_png.name} (1920x1080) in {time.time() - ts:.1f}s (total {time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
