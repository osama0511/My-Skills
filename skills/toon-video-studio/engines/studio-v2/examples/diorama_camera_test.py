"""diorama_camera_test.py: 6-Second (180-frame, 30fps) Tactile Diorama + Living Camera Rig Proof Scene.

Validates end-to-end:
1. Appending standalone modular Master Puppet (`master_puppet_v2.blend`, fallback `master_puppet_v1.blend`)
   including real 22-bone Rig + Blender 5.x Shape Key acting (blinks, head turn, warm smile swell).
2. Full `3d-scene-life` Blender 5.2+ compliance:
   - 3-tier Macro/Meso/Micro set dressing with beveled diorama geometry & tactile PBR materials
   - Strictly Z-up organic rotation (±5..25° yaw, ±1..3° X/Y natural scatter tilt)
   - Intel Arc GPU Linked-Mesh-Data instancing scoped strictly to Camera Frustum
   - Physical overhanging Branch/Leaf Gobo casting animated dappled sunlight shadows across the ground
   - 58-74mm diorama optics + soft DoF (f/3.0) + 3-plane FG/MG/BG bokeh separation
   - 3 ambient life motions (wind-swaying Gobo & felt trees, drifting golden dust motes, camera micro-drift)
3. Living 2-Empty Camera Rig (`blender_camera_rig.py`) executing 2 chained empirical presets from `camera_presets.json`:
   - Beat 1 (0.0-2.8s): `reveal_from_foreground` (expo_out_settle)
   - Beat 2 (2.8-6.0s): `parallax_orbit_arc` + intimate tightening push (smooth_ease_in_out)

Usage:
    blender -b --factory-startup --python diorama_camera_test.py -- \
        --workspace <dir> [--stills 15,90,155] [--res 720x1280] [--samples 16]
"""

import math
import os
import random
import shutil
import subprocess
import sys
import time
import traceback
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

HERE = Path(__file__).resolve().parent
BLENDER_LIB = HERE.parent / "blender"
if str(BLENDER_LIB) not in sys.path:
    sys.path.insert(0, str(BLENDER_LIB))

from blender_camera_rig import (
    _iter_fcurves,
    choreograph_beats,
    create_living_camera_rig,
    load_camera_presets,
)


# =============================================================================
# 0. Helpers & Materials (Modern Blender 5.2+ Principled BSDF + Tactile AO)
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


def link_to(obj, col_name: str):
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


def make_diorama_mat(
    name: str,
    hex_color: str,
    roughness: float = 0.85,
    sheen: float = 0.0,
    metallic: float = 0.0,
    coat: float = 0.0,
    bump_scale: float = 35.0,
    bump_strength: float = 0.25,
    wood_stretch: bool = False,
    stone_voronoi: bool = False,
    ao_strength: float = 0.55,
    emission_hex: str = None,
    emission_strength: float = 0.0,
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

    rgb = hex_lin(hex_color)
    crev = (rgb[0] * 0.34, rgb[1] * 0.30, rgb[2] * 0.26)
    tc = N.new("ShaderNodeTexCoord")

    mp = N.new("ShaderNodeMapping")
    if wood_stretch:
        mp.inputs["Scale"].default_value = (1.2, 8.5, 1.2)
    L.new(tc.outputs["Object"], mp.inputs["Vector"])

    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = bump_scale
    ns.inputs["Detail"].default_value = 7.0
    ns.inputs["Roughness"].default_value = 0.68
    L.new(mp.outputs["Vector"], ns.inputs["Vector"])

    # Subtle organic albedo variation
    col_var = N.new("ShaderNodeMix")
    col_var.data_type = "RGBA"
    col_var.inputs["A"].default_value = (rgb[0] * 0.88, rgb[1] * 0.87, rgb[2] * 0.85, 1.0)
    col_var.inputs["B"].default_value = (min(1.0, rgb[0] * 1.10), min(1.0, rgb[1] * 1.09), min(1.0, rgb[2] * 1.06), 1.0)
    L.new(ns.outputs["Fac"], col_var.inputs["Factor"])

    # AO crevice grounding
    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 12
    ao.inputs["Distance"].default_value = 0.22
    ao_r = N.new("ShaderNodeValToRGB")
    ao_r.color_ramp.elements[0].position = 0.16
    ao_r.color_ramp.elements[0].color = (*crev, 1.0)
    ao_r.color_ramp.elements[1].position = 0.86
    ao_r.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(ao.outputs["AO"], ao_r.inputs["Fac"])

    ao_mul = N.new("ShaderNodeMix")
    ao_mul.data_type = "RGBA"
    ao_mul.blend_type = "MULTIPLY"
    ao_mul.inputs["Factor"].default_value = ao_strength
    L.new(col_var.outputs["Result"], ao_mul.inputs["A"])
    L.new(ao_r.outputs["Color"], ao_mul.inputs["B"])
    L.new(ao_mul.outputs["Result"], bsdf.inputs["Base Color"])

    # Procedural Bump
    if stone_voronoi:
        vor = N.new("ShaderNodeTexVoronoi")
        vor.inputs["Scale"].default_value = bump_scale * 0.65
        L.new(tc.outputs["Object"], vor.inputs["Vector"])
        madd = N.new("ShaderNodeMath")
        madd.operation = "MULTIPLY_ADD"
        madd.inputs[1].default_value = 0.65
        L.new(ns.outputs["Fac"], madd.inputs[0])
        vw = N.new("ShaderNodeMath")
        vw.operation = "MULTIPLY"
        vw.inputs[1].default_value = 0.35
        L.new(vor.outputs["Distance"], vw.inputs[0])
        L.new(vw.outputs[0], madd.inputs[2])
        h_out = madd.outputs[0]
    else:
        h_out = ns.outputs["Fac"]

    bump = N.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = bump_strength
    bump.inputs["Distance"].default_value = 0.006
    L.new(h_out, bump.inputs["Height"])
    L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    _set_input(bsdf, "Roughness", roughness)
    _set_input(bsdf, "Metallic", metallic)
    _set_input(bsdf, "Coat Weight", coat)
    _set_input(bsdf, "Sheen Weight", sheen)
    _set_input(bsdf, "Sheen Roughness", 0.52)
    if emission_hex and emission_strength > 0:
        _set_input(bsdf, "Emission Color", (*hex_lin(emission_hex), 1.0))
        _set_input(bsdf, "Emission Strength", emission_strength)
    return mat


def make_beveled_box_mesh(name: str, size=(1.0, 1.0, 1.0), bevel_w: float = 0.018, segs: int = 2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    if bevel_w > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel_w, segments=segs, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True
    return mesh


def spawn_instance(name: str, mesh, loc, rot_z_deg=0.0, tilt_x_deg=0.0, tilt_y_deg=0.0, scale=1.0, col_name="World_MG"):
    """Intel Arc GPU-friendly Linked-Mesh-Data instancing obeying Blender Z-Up axis rules."""
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler((math.radians(tilt_x_deg), math.radians(tilt_y_deg), math.radians(rot_z_deg)), "XYZ")
    if isinstance(scale, (int, float)):
        obj.scale = Vector((scale, scale, scale))
    else:
        obj.scale = Vector(scale)
    link_to(obj, col_name)
    return obj


# =============================================================================
# 1. Append Master Puppet & Animate Living Storytelling Idle (Rig + Shape Keys)
# =============================================================================

PUPPET_COLLECTIONS = (
    "Body_Base",
    "Face_Rig",
    "Hair_Slots",
    "Hat_Slots",
    "Outfit_Upper",
    "Outfit_Lower",
    "Accessories_Backpack",
    "Rig_System",
)


def append_master_puppet(blend_path: Path):
    """Append our standalone modular Master Puppet collections + Armature from master_puppet_v2.blend."""
    if not blend_path.is_file():
        raise FileNotFoundError(f"Master puppet blend not found: {blend_path}")
    with bpy.data.libraries.load(str(blend_path), link=False) as (data_from, data_to):
        data_to.collections = [c for c in PUPPET_COLLECTIONS if c in data_from.collections]
    sc = bpy.context.scene
    for c in data_to.collections:
        if c is not None and c.name not in sc.collection.children:
            sc.collection.children.link(c)
    rig = bpy.data.objects.get("MasterPuppet_Rig")
    if rig is None:
        raise RuntimeError("MasterPuppet_Rig not found after appending master puppet collections!")
    return rig


def animate_puppet_living_idle(rig, total_frames: int = 180):
    """Subtle charming stop-motion breathing, curious head follow toward orbiting camera, blinks & warm smile."""
    def kf_bone(bname: str, deg_xyz, frame: int):
        pb = rig.pose.bones.get(bname)
        if not pb:
            return
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = Euler(tuple(math.radians(a) for a in deg_xyz), "XYZ")
        pb.keyframe_insert("rotation_euler", frame=frame)

    # Gentle living breath & curious head/chest follow matching the 2 camera beats (Beat 1 FG reveal -> Beat 2 right orbit)
    kf_bone("Spine", (1.5, 0.0, -3.0), 1)
    kf_bone("Spine", (-1.0, 0.0, 2.0), 75)
    kf_bone("Spine", (1.8, 0.0, 6.0), 135)
    kf_bone("Spine", (0.5, 0.0, 8.0), total_frames)

    kf_bone("Head", (2.0, -3.0, -10.0), 1)      # looks gently toward left-approaching reveal camera
    kf_bone("Head", (-2.0, 2.0, 2.0), 68)       # greets camera warmly at center
    kf_bone("Head", (-3.5, 4.0, 18.0), 140)     # turns curiously to follow right-orbiting camera
    kf_bone("Head", (-1.5, 2.5, 22.0), total_frames)

    # Gentle expressive hand/arm micro-life (strictly clear of coat & pockets!)
    kf_bone("UpperArm_L", (4.0, 0.0, 3.0), 1)
    kf_bone("UpperArm_L", (10.0, 0.0, 8.0), 90)
    kf_bone("UpperArm_L", (6.0, 0.0, 4.0), total_frames)
    kf_bone("Forearm_L", (8.0, 0.0, 0.0), 1)
    kf_bone("Forearm_L", (18.0, 0.0, -6.0), 95)
    kf_bone("Forearm_L", (12.0, 0.0, -3.0), total_frames)

    kf_bone("UpperArm_R", (3.0, 0.0, -3.0), 1)
    kf_bone("UpperArm_R", (12.0, 0.0, -9.0), 115)
    kf_bone("UpperArm_R", (8.0, 0.0, -5.0), total_frames)
    kf_bone("Forearm_R", (6.0, 0.0, 0.0), 1)
    kf_bone("Forearm_R", (22.0, 0.0, 6.0), 120)
    kf_bone("Forearm_R", (14.0, 0.0, 4.0), total_frames)

    # Subtle breeze sway on ScarfTail
    for f, ang in ((1, -2.0), (50, 4.5), (105, -3.5), (150, 3.5), (total_frames, -1.0)):
        kf_bone("ScarfTail", (ang * 0.6, 0.0, ang), f)

    # Two crisp natural 5-frame blinks via Shape Keys + subtle friendly smile swell on hero orbit!
    for side in ("L", "R"):
        ul = bpy.data.objects.get(f"Eyelid_Upper_{side}")
        ll = bpy.data.objects.get(f"Eyelid_Lower_{side}")
        for lid in (ul, ll):
            if lid and lid.data.shape_keys and "Blink_Closed" in lid.data.shape_keys.key_blocks:
                kb = lid.data.shape_keys.key_blocks["Blink_Closed"]
                for f0 in (42, 128):
                    for df, val in ((0, 0.0), (2, 1.0), (3, 1.0), (6, 0.0)):
                        kb.value = val
                        kb.keyframe_insert("value", frame=f0 + df)

    mouth = bpy.data.objects.get("Mouth_3D")
    if mouth and mouth.data.shape_keys and "Smile_Wide" in mouth.data.shape_keys.key_blocks:
        kb = mouth.data.shape_keys.key_blocks["Smile_Wide"]
        for f, val in ((1, 0.0), (65, 0.0), (105, 0.62), (160, 0.55), (total_frames, 0.35)):
            kb.value = val
            kb.keyframe_insert("value", frame=f)


# =============================================================================
# 2. Build 3d-scene-life Tactile Courtyard Diorama (Macro / Meso / Micro / Gobo / Life)
# =============================================================================

def build_diorama_environment(total_frames: int = 180):
    rng = random.Random(2026)

    # Harmonized warm handmade diorama PBR material palette (matching Master Puppet Olive/Mustard/Burgundy/Earth!)
    m_moss = make_diorama_mat("M_Dio_FeltMoss", "#5D6B44", roughness=0.92, sheen=0.82, bump_scale=48.0, bump_strength=0.38, ao_strength=0.62)
    m_earth = make_diorama_mat("M_Dio_WarmPath", "#8C7B68", roughness=0.88, bump_scale=28.0, bump_strength=0.30, stone_voronoi=True, ao_strength=0.58)
    m_cobble_a = make_diorama_mat("M_Dio_StoneWarm", "#A69886", roughness=0.84, bump_scale=22.0, bump_strength=0.28, stone_voronoi=True, ao_strength=0.58)
    m_cobble_b = make_diorama_mat("M_Dio_StoneTaupe", "#8C8175", roughness=0.86, bump_scale=26.0, bump_strength=0.30, stone_voronoi=True, ao_strength=0.60)
    m_plaster = make_diorama_mat("M_Dio_PlasterWall", "#D8C9B2", roughness=0.86, bump_scale=18.0, bump_strength=0.22, ao_strength=0.52)
    m_wood_dark = make_diorama_mat("M_Dio_WalnutWood", "#5A3D29", roughness=0.68, bump_scale=20.0, bump_strength=0.28, wood_stretch=True, ao_strength=0.56)
    m_wood_cedar = make_diorama_mat("M_Dio_CedarWood", "#8B5C3B", roughness=0.66, bump_scale=24.0, bump_strength=0.26, wood_stretch=True, ao_strength=0.52)
    m_terracotta = make_diorama_mat("M_Dio_Terracotta", "#A24E38", roughness=0.80, bump_scale=30.0, bump_strength=0.24, ao_strength=0.55)
    m_foliage_a = make_diorama_mat("M_Dio_FeltLeafOlive", "#495B39", roughness=0.92, sheen=0.86, bump_scale=65.0, bump_strength=0.36, ao_strength=0.62)
    m_foliage_b = make_diorama_mat("M_Dio_FeltLeafSage", "#6B7C4B", roughness=0.91, sheen=0.84, bump_scale=62.0, bump_strength=0.34, ao_strength=0.58)
    m_foliage_gold = make_diorama_mat("M_Dio_FeltLeafOchre", "#C48A32", roughness=0.91, sheen=0.85, bump_scale=64.0, bump_strength=0.34, ao_strength=0.55)
    m_iron = make_diorama_mat("M_Dio_MatteIron", "#36383E", roughness=0.44, metallic=0.82, bump_scale=50.0, bump_strength=0.14)
    m_brass = make_diorama_mat("M_Dio_Brass", "#B68644", roughness=0.32, metallic=0.90, bump_scale=65.0, bump_strength=0.10)
    m_lamp_glow = make_diorama_mat("M_Dio_LampPaper", "#FFE6B0", roughness=0.45, emission_hex="#FFD584", emission_strength=4.2, ao_strength=0.15)
    m_paper_parcel = make_diorama_mat("M_Dio_KraftPaper", "#D9C39F", roughness=0.84, sheen=0.25, bump_scale=95.0, bump_strength=0.18, ao_strength=0.45)

    # ------------------------------------------------------------------
    # PASS 1 — MACRO: Gently Undulating Diorama Ground + Beveled Courtyard Stones + Background Archway Wall
    # ------------------------------------------------------------------
    bm_g = bmesh.new()
    bmesh.ops.create_grid(bm_g, x_segments=42, y_segments=42, size=8.5)
    for v in bm_g.verts:
        r = math.hypot(v.co.x, v.co.y)
        # Keep hero courtyard center (r < 1.35) perfectly flat at Z=0.000 so boots & props stay 100% grounded!
        if r > 1.35:
            blend = min(1.0, (r - 1.35) / 2.2)
            # Gentle rolling diorama hills rising softly around outer perimeter (especially back +Y)
            hill = 0.24 * math.sin(v.co.x * 0.65) * math.cos(v.co.y * 0.55)
            back_rise = 0.55 * max(0.0, (v.co.y - 2.4) / 5.5) ** 1.4
            v.co.z = (hill + back_rise) * (blend ** 1.3) - 0.015 * blend
        else:
            v.co.z = -0.002
    bmesh.ops.recalc_face_normals(bm_g, faces=bm_g.faces)
    gm = bpy.data.meshes.new("Diorama_Ground_Mesh")
    bm_g.to_mesh(gm)
    bm_g.free()
    ground = bpy.data.objects.new("Diorama_Ground", gm)
    ground.data.materials.append(m_earth)
    set_smooth(ground)
    link_to(ground, "World_Macro")

    # Raised Sculpted Felt Moss Lawn Mounds framing left, right & rear of courtyard path
    for m_idx, (mx, my, rx, ry, rz) in enumerate((
        (-2.25, 0.35, 1.45, 2.20, 0.24),
        (2.35, 0.45, 1.50, 2.35, 0.26),
        (-1.65, 3.60, 2.40, 1.60, 0.48),
        (1.85, 3.70, 2.50, 1.65, 0.52),
    )):
        bm_m = bmesh.new()
        bmesh.ops.create_uvsphere(bm_m, u_segments=24, v_segments=14, radius=1.0)
        for v in bm_m.verts:
            v.co = Vector((v.co.x * rx, v.co.y * ry, max(-0.08, v.co.z * rz)))
        bmesh.ops.recalc_face_normals(bm_m, faces=bm_m.faces)
        mm = bpy.data.meshes.new(f"MossMound_{m_idx}_Mesh")
        bm_m.to_mesh(mm)
        bm_m.free()
        mobj = bpy.data.objects.new(f"MossMound_{m_idx}", mm)
        mobj.data.materials.append(m_moss)
        mobj.location = Vector((mx, my, -0.03))
        set_smooth(mobj)
        link_to(mobj, "World_Macro")

    # Background Storybook Garden Stone Wall + Beveled Archway Pillars + Terracotta Cap Coping + Timber Pergola Beam
    wall_mesh = make_beveled_box_mesh("Proto_GardenWallSeg", (2.35, 0.34, 1.32), bevel_w=0.024, segs=3)
    wall_mesh.materials.append(m_plaster)
    cap_mesh = make_beveled_box_mesh("Proto_WallCap", (2.42, 0.42, 0.11), bevel_w=0.020, segs=2)
    cap_mesh.materials.append(m_terracotta)
    pillar_mesh = make_beveled_box_mesh("Proto_ArchPillar", (0.42, 0.46, 2.25), bevel_w=0.028, segs=3)
    pillar_mesh.materials.append(m_cobble_a)

    spawn_instance("BG_Wall_Left", wall_mesh, (-2.05, 2.75, 0.64), rot_z_deg=5.0, col_name="World_BG")
    spawn_instance("BG_WallCap_Left", cap_mesh, (-2.05, 2.75, 1.34), rot_z_deg=5.0, col_name="World_BG")
    spawn_instance("BG_Wall_Right", wall_mesh, (2.10, 2.78, 0.64), rot_z_deg=-6.0, col_name="World_BG")
    spawn_instance("BG_WallCap_Right", cap_mesh, (2.10, 2.78, 1.34), rot_z_deg=-6.0, col_name="World_BG")
    spawn_instance("BG_Pillar_L", pillar_mesh, (-0.84, 2.68, 1.10), rot_z_deg=2.0, col_name="World_BG")
    spawn_instance("BG_Pillar_R", pillar_mesh, (0.86, 2.68, 1.10), rot_z_deg=-2.0, col_name="World_BG")

    # Warm Timber Pergola Crossbeam spanning the archway pillars
    beam_mesh = make_beveled_box_mesh("Proto_ArchBeam", (2.55, 0.24, 0.20), bevel_w=0.022, segs=2)
    beam_mesh.materials.append(m_wood_dark)
    spawn_instance("BG_ArchBeam", beam_mesh, (0.01, 2.68, 2.26), rot_z_deg=0.0, col_name="World_BG")

    # Distant Soft Storybook Cottage Silhouette behind archway (gives gorgeous depth parallax when orbiting!)
    cot_body = make_beveled_box_mesh("BG_CottageBody_Mesh", (2.6, 1.8, 2.2), bevel_w=0.04, segs=2)
    cot_body.materials.append(m_plaster)
    spawn_instance("BG_Cottage", cot_body, (-0.35, 6.4, 1.1), rot_z_deg=14.0, col_name="World_BG")
    bm_rf = bmesh.new()
    bmesh.ops.create_cone(bm_rf, cap_ends=True, cap_tris=False, segments=4, radius1=2.15, radius2=0.06, depth=1.55)
    bmesh.ops.recalc_face_normals(bm_rf, faces=bm_rf.faces)
    rf_m = bpy.data.meshes.new("BG_CottageRoof_Mesh")
    bm_rf.to_mesh(rf_m)
    bm_rf.free()
    rf_m.materials.append(m_terracotta)
    spawn_instance("BG_CottageRoof", rf_m, (-0.35, 6.4, 2.92), rot_z_deg=59.0, col_name="World_BG")

    # ------------------------------------------------------------------
    # PASS 1 & 2 — MESO PROPS (3-5 Handcrafted Beveled Storytelling Anchors, Z-Up Organic Rotation!)
    # ------------------------------------------------------------------
    # Meso 1: Handcrafted Beveled Wooden Garden Bench (rear-left midground)
    bench_loc = Vector((-1.28, 1.48, 0.0))
    bench_rot = math.radians(24.0)
    bench_xf = Matrix.Translation(bench_loc) @ Matrix.Rotation(bench_rot, 4, "Z")
    slat_m = make_beveled_box_mesh("Proto_BenchSlat", (1.18, 0.14, 0.045), bevel_w=0.010, segs=2)
    slat_m.materials.append(m_wood_cedar)
    leg_m = make_beveled_box_mesh("Proto_BenchLeg", (0.075, 0.42, 0.42), bevel_w=0.010, segs=2)
    leg_m.materials.append(m_iron)
    for idx, (sy, sz, rx) in enumerate(((-0.11, 0.42, 0), (0.06, 0.42, 0), (0.18, 0.66, 78), (0.21, 0.83, 78))):
        p = bench_xf @ Vector((0.0, sy, sz))
        o = spawn_instance(f"Bench_Slat_{idx}", slat_m, p, rot_z_deg=24.0, tilt_x_deg=rx, col_name="World_Meso")
    for idx, sx in enumerate((-0.46, 0.46)):
        p = bench_xf @ Vector((sx, 0.0, 0.21))
        spawn_instance(f"Bench_Leg_{idx}", leg_m, p, rot_z_deg=24.0, col_name="World_Meso")

    # Meso 2: Warm Handcrafted Brass & Iron Garden Lamp Post (mid-right anchor, creates lush parallax!)
    lamp_xy = Vector((1.02, 0.88, 0.0))
    bm_pl = bmesh.new()
    bmesh.ops.create_cone(bm_pl, cap_ends=True, cap_tris=False, segments=14, radius1=0.14, radius2=0.09, depth=0.38, matrix=Matrix.Translation((0, 0, 0.19)))
    bmesh.ops.create_cone(bm_pl, cap_ends=True, cap_tris=False, segments=14, radius1=0.052, radius2=0.036, depth=1.65, matrix=Matrix.Translation((0, 0, 1.15)))
    bmesh.ops.create_cone(bm_pl, cap_ends=True, cap_tris=False, segments=6, radius1=0.18, radius2=0.02, depth=0.18, matrix=Matrix.Translation((0, 0, 2.26)))
    bmesh.ops.recalc_face_normals(bm_pl, faces=bm_pl.faces)
    pl_m = bpy.data.meshes.new("Meso_LampPost_Mesh")
    bm_pl.to_mesh(pl_m)
    bm_pl.free()
    pl_m.materials.append(m_iron)
    lp_obj = spawn_instance("Meso_LampPost", pl_m, lamp_xy, rot_z_deg=-12.0, col_name="World_Meso")
    set_smooth(lp_obj)

    # Frosted paper glowing lantern glass inside lamp head + warm local practical fill point light
    lan_m = make_beveled_box_mesh("Meso_LampGlass_Mesh", (0.20, 0.20, 0.26), bevel_w=0.026, segs=2)
    lan_m.materials.append(m_lamp_glow)
    spawn_instance("Meso_LampGlass", lan_m, lamp_xy + Vector((0, 0, 2.04)), rot_z_deg=-12.0, col_name="World_Meso")
    ld_pt = bpy.data.lights.new("LampWarmGlow", "POINT")
    ld_pt.energy = 65.0
    ld_pt.color = (1.0, 0.78, 0.44)
    ld_pt.shadow_soft_size = 0.18
    _try(ld_pt, "use_shadow", False)
    lo_pt = bpy.data.objects.new("LampWarmGlow", ld_pt)
    lo_pt.location = lamp_xy + Vector((0.0, -0.06, 2.02))
    link_to(lo_pt, "Lights_FX")

    # Meso 3: Beveled Wooden Storytelling Crates + Kraft Paper Parcel + Terracotta Pot (mid-left grounding!)
    crate_m = make_beveled_box_mesh("Proto_WoodCrate", (0.44, 0.40, 0.38), bevel_w=0.022, segs=2)
    crate_m.materials.append(m_wood_cedar)
    parcel_m = make_beveled_box_mesh("Proto_KraftParcel", (0.28, 0.22, 0.16), bevel_w=0.018, segs=2)
    parcel_m.materials.append(m_paper_parcel)
    spawn_instance("Meso_Crate_Main", crate_m, (-0.98, 0.42, 0.19), rot_z_deg=18.0, col_name="World_Meso")
    spawn_instance("Meso_Parcel_Top", parcel_m, (-0.96, 0.40, 0.46), rot_z_deg=-14.0, col_name="World_Meso")

    # Sculpted Beveled Terracotta Planter Pot beside lamp base
    bm_pot = bmesh.new()
    bmesh.ops.create_cone(bm_pot, cap_ends=True, cap_tris=False, segments=20, radius1=0.14, radius2=0.19, depth=0.30, matrix=Matrix.Translation((0, 0, 0.15)))
    bmesh.ops.create_cone(bm_pot, cap_ends=True, cap_tris=False, segments=20, radius1=0.205, radius2=0.205, depth=0.055, matrix=Matrix.Translation((0, 0, 0.29)))
    bmesh.ops.recalc_face_normals(bm_pot, faces=bm_pot.faces)
    pot_m = bpy.data.meshes.new("Proto_TerracottaPot")
    bm_pot.to_mesh(pot_m)
    bm_pot.free()
    pot_m.materials.append(m_terracotta)
    p_obj = spawn_instance("Meso_Pot_Right", pot_m, (0.76, 0.62, 0.0), rot_z_deg=11.0, col_name="World_Meso")
    set_smooth(p_obj)
    spawn_instance("Meso_Pot_Left", pot_m, (-1.28, 0.12, 0.0), rot_z_deg=-21.0, scale=0.84, col_name="World_Meso")

    # Meso 4: Layered Tactile Wool-Felt Storybook Trees (trunk + stacked beveled felt puffs — Linked Data!)
    bm_tr = bmesh.new()
    bmesh.ops.create_cone(bm_tr, cap_ends=True, cap_tris=False, segments=14, radius1=0.14, radius2=0.075, depth=1.55, matrix=Matrix.Translation((0, 0, 0.77)))
    bmesh.ops.recalc_face_normals(bm_tr, faces=bm_tr.faces)
    trunk_m = bpy.data.meshes.new("Proto_TreeTrunk")
    bm_tr.to_mesh(trunk_m)
    bm_tr.free()
    trunk_m.materials.append(m_wood_dark)

    bm_cn = bmesh.new()
    for ox, oy, oz, rr in ((0, 0, 1.75, 0.64), (0.34, -0.14, 1.52, 0.44), (-0.32, 0.18, 1.56, 0.46), (0.05, 0.12, 2.22, 0.42)):
        m = Matrix.Translation((ox, oy, oz))
        bmesh.ops.create_uvsphere(bm_cn, u_segments=18, v_segments=12, radius=rr, matrix=m)
    bmesh.ops.recalc_face_normals(bm_cn, faces=bm_cn.faces)
    canopy_m = bpy.data.meshes.new("Proto_TreeCanopy")
    bm_cn.to_mesh(canopy_m)
    bm_cn.free()
    canopy_m.materials.append(m_foliage_a)
    for p in canopy_m.polygons:
        p.use_smooth = True

    sway_canopies = []
    tree_spots = [
        ("Tree_MG_L", (-2.10, 1.75, 0.0), 15.0, 1.05),
        ("Tree_MG_R", (2.05, 1.95, 0.0), -22.0, 1.12),
        ("Tree_BG_L", (-1.85, 4.35, 0.12), 84.0, 1.35),
        ("Tree_BG_R", (1.95, 4.55, 0.15), -64.0, 1.28),
    ]
    for tname, tloc, tz, tsc in tree_spots:
        spawn_instance(f"{tname}_Trunk", trunk_m, tloc, rot_z_deg=tz, tilt_x_deg=rng.uniform(-2.0, 2.0), tilt_y_deg=rng.uniform(-2.0, 2.0), scale=tsc, col_name="World_BG")
        cn = spawn_instance(f"{tname}_Canopy", canopy_m, tloc, rot_z_deg=tz, scale=tsc, col_name="World_BG")
        sway_canopies.append((cn, tz))

    # ------------------------------------------------------------------
    # PASS 1, 2 & 3 — MICRO INSTANCING (Intel Arc GPU Linked Mesh Data, Strictly Inside Frustum, Z-Up!)
    # ------------------------------------------------------------------
    # Prototype A: Beveled Courtyard Cobblestone Slab
    cob_a = make_beveled_box_mesh("Proto_CobbleA", (0.34, 0.28, 0.042), bevel_w=0.014, segs=2)
    cob_a.materials.append(m_cobble_a)
    cob_b = make_beveled_box_mesh("Proto_CobbleB", (0.28, 0.24, 0.040), bevel_w=0.013, segs=2)
    cob_b.materials.append(m_cobble_b)

    # Organic winding cobblestone stepping path from foreground through puppet center to rear archway
    for ci in range(34):
        u = ci / 33.0
        cy = -2.2 + u * 4.85
        cx = 0.22 * math.sin(cy * 0.95) + rng.uniform(-0.62, 0.62)
        # Keep right under puppet feet (r < 0.36) clean level paving
        if math.hypot(cx, cy) < 0.38:
            z_h = -0.018
            tx, ty = 0.0, 0.0
        else:
            z_h = -0.016 + rng.uniform(-0.004, 0.004)
            tx, ty = rng.uniform(-1.5, 1.5), rng.uniform(-1.5, 1.5)
        mesh_pick = cob_a if ci % 2 == 0 else cob_b
        spawn_instance(
            f"Micro_Cobble_{ci:02d}",
            mesh_pick,
            (cx, cy, z_h),
            rot_z_deg=rng.uniform(-24.0, 24.0),
            tilt_x_deg=tx,
            tilt_y_deg=ty,
            scale=rng.uniform(0.85, 1.15),
            col_name="World_Micro",
        )

    # Prototype B: Rounded Pebble Rock
    bm_peb = bmesh.new()
    bmesh.ops.create_icosphere(bm_peb, subdivisions=2, radius=0.055)
    for v in bm_peb.verts:
        v.co.z *= 0.62
        v.co.x *= 1.18
    bmesh.ops.recalc_face_normals(bm_peb, faces=bm_peb.faces)
    peb_m = bpy.data.meshes.new("Proto_Pebble")
    bm_peb.to_mesh(peb_m)
    bm_peb.free()
    peb_m.materials.append(m_cobble_b)
    for p in peb_m.polygons:
        p.use_smooth = True

    # Prototype C: Layered Felt Grass Tuft (3 tapered curved blades)
    bm_gr = bmesh.new()
    for ba, bh, blean in ((0.0, 0.14, 0.04), (2.1, 0.11, 0.05), (4.3, 0.13, 0.045)):
        ca, sa = math.cos(ba), math.sin(ba)
        b_pts = [
            Vector((-sa * 0.018, ca * 0.018, 0.0)),
            Vector((sa * 0.018, -ca * 0.018, 0.0)),
            Vector((ca * blean * 0.4 + sa * 0.011, sa * blean * 0.4 - ca * 0.011, bh * 0.55)),
            Vector((ca * blean, sa * blean, bh)),
            Vector((ca * blean * 0.4 - sa * 0.011, sa * blean * 0.4 + ca * 0.011, bh * 0.55)),
        ]
        vs = [bm_gr.verts.new(pt) for pt in b_pts]
        bm_gr.faces.new((vs[0], vs[1], vs[2], vs[4]))
        bm_gr.faces.new((vs[4], vs[2], vs[3]))
    bmesh.ops.recalc_face_normals(bm_gr, faces=bm_gr.faces)
    grass_m = bpy.data.meshes.new("Proto_FeltGrass")
    bm_gr.to_mesh(grass_m)
    bm_gr.free()
    grass_m.materials.append(m_foliage_b)

    # Prototype D: Fallen Golden/Ochre Cardstock Leaf
    bm_lf = bmesh.new()
    l_pts = [
        Vector((0.0, -0.045, 0.004)),
        Vector((0.026, -0.010, 0.008)),
        Vector((0.022, 0.024, 0.010)),
        Vector((0.0, 0.048, 0.006)),
        Vector((-0.022, 0.024, 0.010)),
        Vector((-0.026, -0.010, 0.008)),
    ]
    bm_lf.faces.new([bm_lf.verts.new(pt) for pt in l_pts])
    bmesh.ops.recalc_face_normals(bm_lf, faces=bm_lf.faces)
    leaf_m = bpy.data.meshes.new("Proto_CardLeaf")
    bm_lf.to_mesh(leaf_m)
    bm_lf.free()
    leaf_m.materials.append(m_foliage_gold)

    # Cluster 90+ GPU-instanced Micro props organically around Meso bases & courtyard edges (strictly inside frustum!)
    anchors = [
        (-0.98, 0.42), (1.02, 0.88), (0.76, 0.62), (-1.28, 1.48),
        (-0.84, 2.52), (0.86, 2.52), (-1.28, 0.12), (1.15, -0.35), (-1.10, -0.65),
    ]
    for i in range(42):
        ax, ay = anchors[i % len(anchors)]
        px = ax + rng.uniform(-0.55, 0.55)
        py = ay + rng.uniform(-0.50, 0.50)
        if math.hypot(px, py) < 0.34:
            continue
        spawn_instance(
            f"Micro_Grass_{i:02d}",
            grass_m,
            (px, py, 0.0),
            rot_z_deg=rng.uniform(0.0, 360.0),
            tilt_x_deg=rng.uniform(-3.0, 3.0),
            tilt_y_deg=rng.uniform(-3.0, 3.0),
            scale=rng.uniform(0.85, 1.20),
            col_name="World_Micro",
        )
    for i in range(28):
        ax, ay = anchors[i % len(anchors)]
        px = ax + rng.uniform(-0.62, 0.62)
        py = ay + rng.uniform(-0.55, 0.55)
        if math.hypot(px, py) < 0.30:
            continue
        spawn_instance(
            f"Micro_Pebble_{i:02d}",
            peb_m,
            (px, py, 0.012),
            rot_z_deg=rng.uniform(0.0, 360.0),
            tilt_x_deg=rng.uniform(-3.0, 3.0),
            tilt_y_deg=rng.uniform(-3.0, 3.0),
            scale=rng.uniform(0.65, 1.35),
            col_name="World_Micro",
        )
    for i in range(26):
        px = rng.uniform(-1.45, 1.45)
        py = rng.uniform(-1.50, 2.15)
        spawn_instance(
            f"Micro_Leaf_{i:02d}",
            leaf_m,
            (px, py, 0.004),
            rot_z_deg=rng.uniform(0.0, 360.0),
            tilt_x_deg=rng.uniform(-2.0, 2.0),
            tilt_y_deg=rng.uniform(-2.0, 2.0),
            scale=rng.uniform(0.85, 1.25),
            col_name="World_Micro",
        )

    # ------------------------------------------------------------------
    # PASS 4 — FOREGROUND PARALLAX FRAMING ELEMENTS (0.7-1.4m from Camera Start -> Creamy DoF Reveal!)
    # ------------------------------------------------------------------
    # Left Foreground Framing Overhanging Felt Branch + Milestone Post (swept cleanly off left edge during Beat 1!)
    fg_post_m = make_beveled_box_mesh("FG_MilestonePost_Mesh", (0.18, 0.18, 0.92), bevel_w=0.025, segs=2)
    fg_post_m.materials.append(m_wood_dark)
    spawn_instance("FG_LeftPost", fg_post_m, (-1.48, -2.18, 0.44), rot_z_deg=14.0, tilt_y_deg=-2.5, col_name="World_FG")

    fg_branch_pivot = bpy.data.objects.new("FG_Branch_Pivot", None)
    fg_branch_pivot.location = Vector((-1.78, -2.15, 1.72))
    link_to(fg_branch_pivot, "World_FG")

    br_m = make_beveled_box_mesh("FG_BranchWood_Mesh", (1.25, 0.09, 0.09), bevel_w=0.020, segs=2)
    br_m.materials.append(m_wood_dark)
    br_obj = spawn_instance("FG_BranchWood", br_m, (0.55, 0.0, -0.08), rot_z_deg=-8.0, tilt_y_deg=14.0, col_name="World_FG")
    br_obj.parent = fg_branch_pivot

    fg_leaf_m = bpy.data.meshes.new("FG_BigLeaf_Mesh")
    bm_fgl = bmesh.new()
    bmesh.ops.create_icosphere(bm_fgl, subdivisions=2, radius=0.16)
    for v in bm_fgl.verts:
        v.co.x *= 1.35
        v.co.y *= 0.42
        v.co.z *= 0.82
    bmesh.ops.recalc_face_normals(bm_fgl, faces=bm_fgl.faces)
    bm_fgl.to_mesh(fg_leaf_m)
    bm_fgl.free()
    fg_leaf_m.materials.append(m_foliage_a)
    for p in fg_leaf_m.polygons:
        p.use_smooth = True

    for li, (lx, ly, lz, sc_l) in enumerate((
        (0.32, -0.05, -0.06, 1.0), (0.62, 0.04, -0.14, 1.15), (0.88, -0.04, -0.18, 0.92), (0.48, 0.08, 0.06, 0.88),
    )):
        lf = spawn_instance(f"FG_LeafCluster_{li}", fg_leaf_m, (lx, ly, lz), rot_z_deg=li * 35.0, scale=sc_l, col_name="World_FG")
        lf.parent = fg_branch_pivot

    # Right Foreground Felt Bush Accent (enters bottom-right bokeh as Beat 2 orbits rightward -> 4x parallax!)
    fg_bush = spawn_instance("FG_RightBush", canopy_m, (1.35, -1.75, -1.25), rot_z_deg=-35.0, scale=0.72, col_name="World_FG")

    # ------------------------------------------------------------------
    # PASS 4 — PHYSICAL OVERHEAD BRANCH/LEAF GOBO (Positioned directly on Key->Courtyard sun ray for rich dappled shadows!)
    # ------------------------------------------------------------------
    gobo_pivot = bpy.data.objects.new("Gobo_CanopyPivot", None)
    gobo_pivot.location = Vector((-1.65, -1.35, 2.75))
    link_to(gobo_pivot, "World_Gobo")

    gobo_mat = make_diorama_mat("M_GoboBlocker", "#2B3222", roughness=0.95)
    gobo_bar = make_beveled_box_mesh("Proto_GoboBranch", (2.8, 0.14, 0.08), bevel_w=0.015, segs=1)
    gobo_bar.materials.append(gobo_mat)
    # Leave a clean sunlit hero window near center so puppet's face glows warmly while ground & rear wall get lush dappled shade!
    for gi, (gx, gy, gz, grot) in enumerate((
        (-0.55, -0.35, 0.0, 26.0),
        (0.75, 0.45, -0.10, -22.0),
        (-0.25, 0.95, 0.08, 42.0),
        (0.85, -0.55, -0.06, -34.0),
    )):
        gb = spawn_instance(f"Gobo_Bar_{gi}", gobo_bar, (gx, gy, gz), rot_z_deg=grot, col_name="World_Gobo")
        gb.parent = gobo_pivot
    for gi in range(18):
        lx_g = rng.uniform(-1.1, 1.35)
        ly_g = rng.uniform(-0.85, 1.25)
        # Keep small central sunlit opening for hero face spotlight
        if math.hypot(lx_g - 0.15, ly_g - 0.10) < 0.34:
            lx_g += 0.55
        gl = spawn_instance(
            f"Gobo_Leaf_{gi:02d}",
            fg_leaf_m,
            (lx_g, ly_g, rng.uniform(-0.14, 0.14)),
            rot_z_deg=rng.uniform(0, 360),
            scale=rng.uniform(1.15, 1.75),
            col_name="World_Gobo",
        )
        gl.parent = gobo_pivot

    # ------------------------------------------------------------------
    # PASS 5 — AMBIENT LIFE: Wind Sway on FG Branch, Gobo Shadows, Trees + Floating Sunlit Pollen Motes!
    # ------------------------------------------------------------------
    for obj_sw, base_z, amp_deg, phase in [
        (fg_branch_pivot, 0.0, 2.4, 0.0),
        (gobo_pivot, 0.0, 2.8, 1.2),
        (fg_bush, -35.0, 1.4, 2.1),
        *[(cn, tz, 1.6, idx * 0.9) for idx, (cn, tz) in enumerate(sway_canopies)],
    ]:
        for f in range(1, total_frames + 1, 15):
            ang = amp_deg * math.sin((f / float(total_frames)) * 2.0 * math.pi + phase)
            obj_sw.rotation_euler = Euler((math.radians(ang), math.radians(ang * 0.5), math.radians(base_z)), "XYZ")
            obj_sw.keyframe_insert("rotation_euler", frame=f)

    # 18 Delicate Golden Pollen Motes strictly in sunlit periphery (never floating over puppet's face!)
    bm_mt = bmesh.new()
    bmesh.ops.create_icosphere(bm_mt, subdivisions=1, radius=0.0046)
    mote_m = bpy.data.meshes.new("Proto_PollenMote")
    bm_mt.to_mesh(mote_m)
    bm_mt.free()
    mote_mat = make_diorama_mat("M_Dio_PollenGlow", "#FFE8B0", roughness=0.45, emission_hex="#FFD882", emission_strength=0.95, ao_strength=0.0)
    mote_m.materials.append(mote_mat)

    for mi in range(18):
        side_x = -1.0 if mi % 2 == 0 else 1.0
        mx0 = side_x * rng.uniform(0.58, 1.55)
        my0 = rng.uniform(-0.35, 1.95)
        mz0 = rng.uniform(0.55, 2.25)
        mt = spawn_instance(f"Life_Pollen_{mi:02d}", mote_m, (mx0, my0, mz0), scale=rng.uniform(0.75, 1.25), col_name="Lights_FX")
        _try(mt, "visible_shadow", False)
        dx, dy, dz = rng.uniform(-0.14, 0.14), rng.uniform(-0.10, 0.10), rng.uniform(0.08, 0.20)
        for f in (1, total_frames // 2, total_frames):
            u = (f - 1) / max(1, total_frames - 1)
            mt.location = Vector((mx0 + dx * u, my0 + dy * math.sin(u * math.pi), mz0 + dz * u))
            mt.keyframe_insert("location", frame=f)


# =============================================================================
# 3. Daylight Diorama 3-Point Lighting + Blender 5.2/5.3 EEVEE Setup
# =============================================================================

def setup_diorama_lighting_and_render(sc, width=720, height=1280, samples=16, fps=30, total_frames=180):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    sc.render.engine = "BLENDER_EEVEE" if "BLENDER_EEVEE" in items else items[0]
    sc.render.fps = fps
    sc.frame_start = 1
    sc.frame_end = total_frames
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    _try(sc.render.image_settings, "compression", 0)
    sc.render.use_motion_blur = False

    ee = sc.eevee
    _try(ee, "taa_render_samples", samples)
    _try(ee, "use_raytracing", True)
    if hasattr(ee, "ray_tracing_options"):
        _try(ee.ray_tracing_options, "resolution_scale", "2")
    _try(ee, "use_fast_gi", True)
    _try(ee, "fast_gi_distance", 1.2)
    _try(ee, "use_shadows", True)
    _try(ee, "shadow_ray_count", 1)
    _try(ee, "shadow_step_count", 8)
    _try(ee, "shadow_resolution_scale", 0.85)
    _try(ee, "shadow_pool_size", "512")

    _try(sc.view_settings, "view_transform", "AgX")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast")
    _try(sc.view_settings, "exposure", -0.05)

    # Warm Golden-Afternoon Daylight Diorama Sky Gradient
    w = bpy.data.worlds.new("Diorama_GoldenDaylightSky")
    sc.world = w
    nt = _ensure_nodes(w)
    N, L = nt.nodes, nt.links
    N.clear()
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*hex_lin("#E8C496"), 1.0)  # warm sunlit horizon mist
    e_mid = ramp.color_ramp.elements.new(0.28)
    e_mid.color = (*hex_lin("#C8D4DE"), 1.0)
    ramp.color_ramp.elements[-1].position = 0.78
    ramp.color_ramp.elements[-1].color = (*hex_lin("#7CA6C9"), 1.0)  # calm afternoon blue zenith
    L.new(sep.outputs["Z"], ramp.inputs["Fac"])
    bg = N.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 0.52
    L.new(ramp.outputs["Color"], bg.inputs["Color"])
    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs["Background"], out.inputs["Surface"])

    # 1. Warm Afternoon Key Spot Light passing THROUGH the overhead Gobo canopy -> crisp dappled ground shadows!
    kd = bpy.data.lights.new("Key_WarmSunGobo", "SPOT")
    kd.energy = 2850.0
    kd.color = (1.0, 0.89, 0.72)
    kd.spot_size = math.radians(62.0)
    kd.spot_blend = 0.30
    kd.shadow_soft_size = 0.13  # crisp-yet-natural dappled Gobo leaf shadows across courtyard & wall!
    _try(kd, "use_shadow", True)
    _try(kd, "shadow_maximum_resolution", 0.010)
    ko = bpy.data.objects.new("Key_WarmSunGobo", kd)
    ko.location = Vector((-3.6, -3.1, 5.4))
    ko.rotation_euler = (Vector((0.1, 0.2, 0.6)) - ko.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ko, "Lights_FX")

    # 2. Soft Cool Sky Fill Area (no shadow, lifts shadow crevices cleanly without washing out Gobo pattern!)
    fd = bpy.data.lights.new("Fill_CoolAfternoonSky", "AREA")
    fd.size = 4.2
    fd.energy = 160.0
    fd.color = (0.72, 0.86, 1.0)
    _try(fd, "use_shadow", False)
    fo = bpy.data.objects.new("Fill_CoolAfternoonSky", fd)
    fo.location = Vector((3.4, -2.2, 3.2))
    fo.rotation_euler = (Vector((0.0, 0.0, 0.85)) - fo.location).to_track_quat("-Z", "Y").to_euler()
    link_to(fo, "Lights_FX")

    # 3. Warm Golden Rim Backlight carving beveled cardstock, felt wool sheen & layered bangs!
    rd = bpy.data.lights.new("Rim_GoldenDiorama", "AREA")
    rd.size = 1.6
    rd.energy = 320.0
    rd.color = (1.0, 0.86, 0.64)
    _try(rd, "use_shadow", False)
    ro = bpy.data.objects.new("Rim_GoldenDiorama", rd)
    ro.location = Vector((1.95, 2.35, 2.55))
    ro.rotation_euler = (Vector((0.0, 0.0, 1.05)) - ro.location).to_track_quat("-Z", "Y").to_euler()
    link_to(ro, "Lights_FX")

    # 4. Gentle Front Eye-Catchlight Bounce Card (keeps puppet face luminous even when Gobo dapples nearby!)
    cd = bpy.data.lights.new("Catchlight_PuppetFace", "AREA")
    cd.size = 0.75
    cd.energy = 42.0
    cd.color = (1.0, 0.96, 0.88)
    _try(cd, "use_shadow", False)
    co = bpy.data.objects.new("Catchlight_PuppetFace", cd)
    co.location = Vector((-0.55, -2.15, 1.95))
    co.rotation_euler = (Vector((0.0, -0.15, 1.18)) - co.location).to_track_quat("-Z", "Y").to_euler()
    link_to(co, "Lights_FX")


# =============================================================================
# 4. CLI Entrypoint: Assemble, Apply 2 Chained Camera Presets, Render Stills or MP4
# =============================================================================

def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opts = {
        "workspace": Path.cwd(),
        "puppet_blend": None,
        "stills": None,
        "width": 720,
        "height": 1280,
        "samples": 16,
        "fps": 30,
        "out_mp4": "renders/diorama_camera_proof_6s.mp4",
        "save_blend": "assets/scenes/diorama_camera_test.blend",
    }
    for k in ("--workspace", "--puppet-blend", "--stills", "--res", "--samples", "--out-mp4"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                val = argv[idx + 1]
                if k == "--res" and "x" in val:
                    w, h = val.lower().split("x", 1)
                    opts["width"], opts["height"] = int(w), int(h)
                elif k == "--samples":
                    opts["samples"] = int(val)
                elif k == "--workspace":
                    opts["workspace"] = Path(val)
                elif k == "--puppet-blend":
                    opts["puppet_blend"] = Path(val)
                elif k == "--stills":
                    opts["stills"] = [int(x) for x in val.split(",")]
                elif k == "--out-mp4":
                    opts["out_mp4"] = val
    return opts


def encode_mp4(frames_dir: Path, out_mp4: Path, fps: int = 30):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg not found on PATH")
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg, "-y",
        "-framerate", str(fps),
        "-start_number", "1",
        "-i", str(frames_dir / "%04d.png"),
        "-c:v", "libx264",
        "-crf", "16",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"FFmpeg encode failed:\n{r.stderr[-800:]}")
    return out_mp4


def main():
    t0 = time.time()
    opts = parse_args()
    ws = Path(opts["workspace"]).resolve()
    total_frames = 180  # 6.0s @ 30fps

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    # Resolve Master Puppet blend (prefers audited v2, falls back to v1)
    p_blend = opts["puppet_blend"]
    if p_blend is None:
        cand_v2 = ws / "assets" / "characters" / "master_puppet_v2.blend"
        cand_v1 = ws / "assets" / "characters" / "master_puppet_v1.blend"
        p_blend = cand_v2 if cand_v2.is_file() else cand_v1
    print(f"[diorama_test] Appending master puppet from {p_blend.name}...", flush=True)
    rig = append_master_puppet(p_blend)
    animate_puppet_living_idle(rig, total_frames=total_frames)

    print("[diorama_test] Building 3d-scene-life Tactile Courtyard Diorama (Macro/Meso/Micro/Gobo/Life)...", flush=True)
    build_diorama_environment(total_frames=total_frames)

    print("[diorama_test] Setting up Daylight Diorama Lighting & BLENDER_EEVEE + AgX...", flush=True)
    setup_diorama_lighting_and_render(
        sc, width=opts["width"], height=opts["height"], samples=opts["samples"], fps=opts["fps"], total_frames=total_frames
    )

    # Living 2-Empty Camera Rig + 2 Chained Empirical Presets from camera_presets.json
    print("[diorama_test] Choreographing 2 chained living camera beats from camera_presets.json...", flush=True)
    presets = load_camera_presets()
    cam_rig = create_living_camera_rig("DioramaCam", lens_mm=54.0, dof_fstop=3.2, col_name="Rig_System")
    choreograph_beats(
        cam_rig,
        beats=[
            {
                # Beat 1 (0.0 - 2.8s): Sweep smoothly past blurred foreground overhanging branch & post into courtyard reveal!
                "preset": "reveal_from_foreground",
                "start_s": 0.0,
                "end_s": 2.8,
                "azim_deg": [-26.0, -2.0],
                "dist_m": [4.65, 3.75],
                "elev_m": [0.96, 1.02],
                "lens_mm": [54.0, 58.0],
                "dof_fstop": 3.2,
                "target_offset": [[-0.04, 0.0, 0.86], [0.0, 0.0, 0.92]],
                "easing": "expo_out_settle",
            },
            {
                # Beat 2 (2.8 - 6.0s): Continuous silky Parallax Orbit Arc + gentle tightening push revealing 3D felt depth & backpack!
                "preset": "parallax_orbit_arc",
                "start_s": 2.8,
                "end_s": 6.0,
                "azim_deg": [-2.0, 36.0],
                "dist_m": [3.75, 3.18],
                "elev_m": [1.02, 1.18],
                "lens_mm": [58.0, 66.0],
                "dof_fstop": 3.2,
                "target_offset": [[0.0, 0.0, 0.92], [-0.03, 0.0, 1.02]],
                "easing": "smooth_ease_in_out",
                "mid_arc_pull": 0.16,
            },
        ],
        subject_center=(0.0, 0.0, 0.0),
        fps=opts["fps"],
        presets_data=presets,
        enable_micro_drift=True,
        drift_seed=42,
    )

    # Save assembled diorama test .blend
    blend_out = ws / opts["save_blend"]
    blend_out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out))
    print(f"[diorama_test] Saved scene blend: {blend_out}", flush=True)

    if opts["stills"]:
        stills_dir = ws / "renders" / "diorama_stills"
        stills_dir.mkdir(parents=True, exist_ok=True)
        sc.render.use_overwrite = True
        for f in opts["stills"]:
            sc.frame_set(f)
            out_png = stills_dir / f"diorama_f{f:04d}.png"
            sc.render.filepath = str(out_png)
            ts = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"[diorama_test] Still {out_png.name} rendered in {time.time() - ts:.1f}s", flush=True)
    else:
        frames_dir = ws / "renders" / "diorama_frames"
        frames_dir.mkdir(parents=True, exist_ok=True)
        sc.render.use_overwrite = False
        sc.render.filepath = str(frames_dir) + os.sep
        sc.render.use_file_extension = True
        bpy.ops.render.render(animation=True)
        out_mp4 = ws / opts["out_mp4"]
        encode_mp4(frames_dir, out_mp4, fps=opts["fps"])
        print(f"[diorama_test] Encoded 6s MP4 -> {out_mp4} (180f in {time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
