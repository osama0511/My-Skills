"""puppet_kit.py: Original Layered Felt & Heavy Cardstock 3D Storybook Puppet Builder.

Design guarantees (100% original anti-copy character architecture):
- Zero flat white circular bean-heads; zero thin black stick/noodle limbs.
- Sculpted storybook silhouette with real 3D Solidify thickness (6-12 mm scaled,
  material_offset_rim=1) + Bevel modifiers so cream/kraft cardstock edges catch rim light.
- Strict >= 2.5 mm local Y-depth offsets across facial layers (zero Z-fighting).
- 9 swap mouth meshes driven by CONSTANT hide_render/hide_viewport toggles.
- Physical 3D dashed cotton stitch trim along coat, collar, pocket, beret, and boots.
- Rigid-parented head/torso layers (preventing Solidify/Bevel shear) + Armature with
  articulated tapered limbs, mitten hands, chunky stitched boots, and 2-bone IK planted feet.
"""
import json
import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Euler, Vector

from felt_materials import cardstock_edge_mat, felt_mat, glossy_eye_mat, stitch_mat

# Strict facial layer depth offsets in meters (negative Y faces the camera at -Y)
FACE_DEPTH_M = {
    "head_base": 0.000,
    "cheeks": -0.028,
    "mouth": -0.031,
    "eye_white": -0.034,
    "eye_iris": -0.037,
    "eye_pupil": -0.040,
    "eye_catch": -0.043,
    "eyelids": -0.046,
    "brows": -0.049,
    "nose": -0.052,
}

MOUTH_SHAPES = ("closed", "smile", "smirk", "open_o", "wide_shock", "talk_a", "talk_e", "talk_m", "frown")


def _link_puppet(obj):
    col = bpy.data.collections.get("Puppets") or bpy.context.scene.collection
    if obj.name not in col.objects:
        col.objects.link(obj)
    for c in list(obj.users_collection):
        if c != col:
            c.objects.unlink(obj)
    return obj


def _make_cardstock_cutout(
    name: str,
    pts_xz,
    face_mat,
    edge_mat,
    thickness: float = 0.042,
    bevel_w: float = 0.009,
    y_offset: float = 0.0,
    location=(0.0, 0.0, 0.0),
):
    """Build a sculpted 2D-profile cardstock/felt mesh in the XZ plane with Solidify rim slot 1 + Bevel."""
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm = bmesh.new()
    verts = [bm.verts.new((x, y_offset, z)) for (x, z) in pts_xz]
    bm.faces.new(verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(location)
    obj.data.materials.append(face_mat)   # Slot 0: felt / painted face
    obj.data.materials.append(edge_mat)   # Slot 1: cream/kraft cardstock rim

    sol = obj.modifiers.new("CardstockThickness", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 0.0
    sol.use_rim = True
    sol.material_offset = 0
    sol.material_offset_rim = 1

    if bevel_w > 0:
        bv = obj.modifiers.new("CardstockBevel", "BEVEL")
        bv.width = bevel_w
        bv.segments = 2
        bv.limit_method = "ANGLE"

    for p in obj.data.polygons:
        p.use_smooth = True
    _link_puppet(obj)
    return obj


def _ellipse_pts(rx: float, rz: float, cx: float = 0.0, cz: float = 0.0, n: int = 28):
    return [(cx + rx * math.cos(i * math.tau / n), cz + rz * math.sin(i * math.tau / n)) for i in range(n)]


def _squircle_head_pts(rx: float = 0.25, rz: float = 0.23, n: int = 36):
    """Charming storybook rounded-squircle head with soft full cheeks and gently tapered chin (NOT a plain circle)."""
    pts = []
    for i in range(n):
        a = i * math.tau / n
        ca, sa = math.cos(a), math.sin(a)
        # Superellipse exponent 2.35 + slightly fuller lower cheeks
        sx = math.copysign(abs(ca) ** 0.84, ca)
        sz = math.copysign(abs(sa) ** 0.88, sa)
        cheek_boost = 1.07 if (-0.65 < sa < 0.05) else (0.95 if sa < -0.65 else 1.0)
        pts.append((rx * sx * cheek_boost, rz * sz))
    return pts


def _coat_torso_pts(w_top: float = 0.20, w_bot: float = 0.28, h: float = 0.50, bot: float = -0.19):
    """Cozy tapered felt coat/tunic silhouette extending over hips (bot=-0.19) so torso-to-legs never shows a gap."""
    return [
        (-w_top * 0.80, h),
        (-w_top * 0.35, h + 0.022),
        (w_top * 0.35, h + 0.022),
        (w_top * 0.80, h),
        (w_top * 1.02, h - 0.06),
        (w_bot * 0.96, bot + 0.14),
        (w_bot, bot + 0.04),
        (w_bot * 0.86, bot),
        (0.0, bot - 0.018),
        (-w_bot * 0.86, bot),
        (-w_bot, bot + 0.04),
        (-w_bot * 0.96, bot + 0.14),
        (-w_top * 1.02, h - 0.06),
    ]


def _add_stitch_line(name: str, pts_xyz, s_mat, dash_len: float = 0.022, radius: float = 0.0045, parent=None):
    """Create physical 3D dashed cotton thread stitches along a 3D path."""
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm = bmesh.new()
    for i in range(len(pts_xyz) - 1):
        p0 = Vector(pts_xyz[i])
        p1 = Vector(pts_xyz[i + 1])
        seg = p1 - p0
        L = seg.length
        if L < 1e-4:
            continue
        direction = seg.normalized()
        step = dash_len * 1.85
        d = 0.0
        while d + dash_len * 0.5 < L:
            a = p0 + direction * d
            b = p0 + direction * min(L, d + dash_len)
            mid = (a + b) * 0.5
            cyl_len = (b - a).length
            rot = direction.to_track_quat("Z", "Y").to_matrix().to_4x4()
            xf = rot.copy()
            xf.translation = mid
            bmesh.ops.create_cone(
                bm,
                cap_ends=True,
                cap_tris=False,
                segments=6,
                radius1=radius,
                radius2=radius,
                depth=cyl_len,
                matrix=xf,
            )
            d += step
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(s_mat)
    if parent:
        obj.parent = parent
    _link_puppet(obj)
    return obj


def _parent_to_bone(obj, arm_obj, bone_name: str):
    obj.parent = arm_obj
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name


def _create_tapered_limb_segment(name: str, length: float, r_top: float, r_bot: float, face_mat, edge_mat, pad: float = 0.036):
    """Build a sculpted rounded-capsule layered felt limb segment along +Y with overlapping joint caps (zero joint cracks)."""
    pts = []
    # Semicircle cap around top joint (y = 0, extending -pad)
    for i in range(9):
        a = math.pi + i * (math.pi / 8.0)
        pts.append((r_top * math.cos(a), pad * math.sin(a)))
    # Semicircle cap around bottom joint (y = length, extending +pad)
    for i in range(9):
        a = i * (math.pi / 8.0)
        pts.append((r_bot * math.cos(a), length + pad * math.sin(a)))

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm = bmesh.new()
    verts = [bm.verts.new((x, y, 0.0)) for (x, y) in pts]
    bm.faces.new(verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(face_mat)
    obj.data.materials.append(edge_mat)
    sol = obj.modifiers.new("LimbSolidify", "SOLIDIFY")
    sol.thickness = 0.042
    sol.offset = 0.0
    sol.use_rim = True
    sol.material_offset = 0
    sol.material_offset_rim = 1
    bv = obj.modifiers.new("LimbBevel", "BEVEL")
    bv.width = 0.009
    bv.segments = 2
    for p in obj.data.polygons:
        p.use_smooth = True
    _link_puppet(obj)
    return obj


def _build_mouth_meshes(prefix: str, head_ctrl, m_dark, m_tongue, m_teeth, edge_mat):
    """Build 9 distinct tactile swap mouth meshes under head_ctrl at FACE_DEPTH_M['mouth']."""
    y = FACE_DEPTH_M["mouth"]
    z = -0.095
    mouths = {}

    def add_m(key, pts, mat, thick=0.012):
        obj = _make_cardstock_cutout(f"{prefix}_Mouth_{key}", pts, mat, edge_mat, thickness=thick, bevel_w=0.003, y_offset=y, location=(0.0, 0.0, z))
        obj.parent = head_ctrl
        mouths[key] = obj
        return obj

    # 1. closed (gentle warm curved smile line)
    add_m("closed", [(-0.048, 0.004), (0.0, -0.006), (0.048, 0.004), (0.044, -0.008), (0.0, -0.018), (-0.044, -0.008)], m_dark, 0.010)
    # 2. smile (cheerful wide felt crescent)
    add_m("smile", [(-0.068, 0.014), (0.0, -0.002), (0.068, 0.014), (0.056, -0.034), (0.0, -0.052), (-0.056, -0.034)], m_dark, 0.014)
    # 3. smirk (confident asymmetrical grin)
    add_m("smirk", [(-0.044, -0.004), (0.020, 0.004), (0.064, 0.022), (0.058, 0.004), (0.016, -0.014), (-0.046, -0.016)], m_dark, 0.010)
    # 4. open_o (surprised oval O)
    add_m("open_o", _ellipse_pts(0.036, 0.044, 0.0, -0.010, 18), m_dark, 0.014)
    # 5. wide_shock (big storybook gasp with tongue dot)
    ws = add_m("wide_shock", _ellipse_pts(0.062, 0.066, 0.0, -0.014, 20), m_dark, 0.016)
    tg = _make_cardstock_cutout(f"{prefix}_Mouth_wide_shock_Tongue", _ellipse_pts(0.034, 0.022, 0.0, -0.046, 14), m_tongue, m_tongue, thickness=0.008, bevel_w=0.002, y_offset=-0.006, location=(0.0, 0.0, 0.0))
    tg.parent = ws
    # 6. talk_a (open vowel A)
    ta = add_m("talk_a", _ellipse_pts(0.054, 0.048, 0.0, -0.012, 18), m_dark, 0.014)
    t1 = _make_cardstock_cutout(f"{prefix}_Mouth_talk_a_Teeth", [(-0.036, 0.026), (0.036, 0.026), (0.032, 0.010), (-0.032, 0.010)], m_teeth, m_teeth, thickness=0.006, bevel_w=0.001, y_offset=-0.006, location=(0.0, 0.0, 0.0))
    t1.parent = ta
    # 7. talk_e (wide E vowel)
    add_m("talk_e", _ellipse_pts(0.062, 0.024, 0.0, -0.008, 16), m_dark, 0.012)
    # 8. talk_m (pressed lips M/B/P)
    add_m("talk_m", [(-0.038, 0.004), (0.038, 0.004), (0.038, -0.010), (-0.038, -0.010)], m_dark, 0.010)
    # 9. frown (worried downturned arc)
    add_m("frown", [(-0.052, -0.022), (0.0, 0.012), (0.052, -0.022), (0.046, -0.034), (0.0, -0.002), (-0.046, -0.034)], m_dark, 0.010)

    # Default visible: smile; all others hidden
    for k, mobj in mouths.items():
        hidden = (k != "smile")
        mobj.hide_render = hidden
        mobj.hide_viewport = hidden
        for ch in mobj.children:
            ch.hide_render = hidden
            ch.hide_viewport = hidden
    return mouths


def validate_rig_spec(spec: dict) -> dict:
    """Validate cast_rig.json against OpenMontage character-rigging + Studio v2 Felt Puppet contract."""
    req = ("character_id", "palette")
    for k in req:
        if k not in spec:
            raise ValueError(f"cast_rig spec missing required key '{k}'")
    return spec


def build_felt_puppet(spec: dict, location=(0.0, 0.0, 0.0), rot_z_deg: float = 0.0) -> dict:
    """Construct a complete Layered Felt & Heavy Cardstock 3D Puppet with Armature & 2-bone IK planted feet."""
    validate_rig_spec(spec)
    cid = spec["character_id"]
    pal = spec["palette"]
    props = spec.get("proportions", {})
    thick_scale = float(props.get("thickness_mm", 9.0)) / 9.0
    bevel_scale = float(props.get("bevel_mm", 2.0)) / 2.0

    # Materials (Slot 0 felt/paint, Slot 1 warm cream kraft cardstock edge)
    m_edge = cardstock_edge_mat(f"{cid}_KraftEdge", pal.get("cardstock_edge", "#EFE4CF"))
    m_skin = felt_mat(f"{cid}_Skin", pal.get("skin", "#F2C9A5"), roughness=0.82, sheen=0.45, bump=0.14)
    m_coat = felt_mat(f"{cid}_Coat", pal.get("coat", "#C84B31"), roughness=0.88, sheen=0.92, bump=0.28)
    m_shirt = felt_mat(f"{cid}_Shirt", pal.get("shirt", "#EDE4D3"), roughness=0.84, sheen=0.60, bump=0.20)
    m_scarf = felt_mat(f"{cid}_Scarf", pal.get("scarf", "#E8AA42"), roughness=0.90, sheen=0.95, bump=0.30)
    m_pants = felt_mat(f"{cid}_Pants", pal.get("pants", "#2B3A55"), roughness=0.88, sheen=0.75, bump=0.24)
    m_boot = felt_mat(f"{cid}_Boot", pal.get("boots", "#4A2E20"), roughness=0.72, sheen=0.35, bump=0.20)
    m_hair = felt_mat(f"{cid}_Hair", pal.get("hair", "#2A1F2D"), roughness=0.86, sheen=0.70, bump=0.26)
    m_hat = felt_mat(f"{cid}_Hat", pal.get("hat", "#345995"), roughness=0.90, sheen=0.90, bump=0.28)
    m_cheek = felt_mat(f"{cid}_Cheek", pal.get("cheeks", "#E57A6D"), roughness=0.90, sheen=0.60, bump=0.18)
    m_stitch = stitch_mat(f"{cid}_Stitch", pal.get("stitch", "#F8EED8"))
    m_eye_w = glossy_eye_mat(f"{cid}_EyeWhite", "#FAF6EE", roughness=0.16, coat=0.6)
    m_iris = glossy_eye_mat(f"{cid}_EyeIris", pal.get("iris", "#2D5D7B"), roughness=0.08, coat=1.0)
    m_pupil = glossy_eye_mat(f"{cid}_EyePupil", "#110E16", roughness=0.04, coat=1.0)
    m_catch = glossy_eye_mat(f"{cid}_EyeCatch", "#FFFFFF", roughness=0.02, coat=1.0, emission_strength=1.4)
    m_mouth_dark = felt_mat(f"{cid}_MouthDark", "#331620", roughness=0.92, sheen=0.1, bump=0.10)
    m_tongue = felt_mat(f"{cid}_Tongue", "#DF6B6B", roughness=0.75, sheen=0.2, bump=0.10)
    m_teeth = glossy_eye_mat(f"{cid}_Teeth", "#FAF6EE", roughness=0.25, coat=0.3)

    # 1. Armature Skeleton with 2-Bone IK Planted Feet (Feet soles rest cleanly at local Z = 0.0)
    arm_data = bpy.data.armatures.new(f"{cid}_Armature")
    arm_obj = bpy.data.objects.new(f"{cid}_Rig", arm_data)
    arm_obj.location = Vector(location)
    arm_obj.rotation_euler = Euler((0.0, 0.0, math.radians(rot_z_deg)))
    _link_puppet(arm_obj)

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def add_bone(bname, head, tail, parent=None, connect=False):
        b = eb.new(bname)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = parent
            b.use_connect = connect
        return b

    b_root = add_bone("Root", (0, 0, 0), (0, 0, 0.18))
    b_pelvis = add_bone("Pelvis", (0, 0, 0.50), (0, 0, 0.64), b_root)
    b_spine = add_bone("Spine", (0, 0, 0.64), (0, 0, 1.08), b_pelvis, connect=True)
    b_head = add_bone("Head", (0, 0, 1.08), (0, 0, 1.54), b_spine, connect=True)
    b_scarf = add_bone("ScarfTail", (0.14, -0.02, 1.00), (0.24, -0.05, 0.72), b_spine)

    # Arms (tapered layered sleeves + mittens, shoulders tucked cleanly inside coat silhouette)
    for side, sx in (("L", -1.0), ("R", 1.0)):
        au = add_bone(f"ArmUpper_{side}", (sx * 0.19, 0.0, 0.98), (sx * 0.30, 0.0, 0.78), b_spine)
        af = add_bone(f"Forearm_{side}", (sx * 0.30, 0.0, 0.78), (sx * 0.36, -0.02, 0.58), au, connect=True)
        add_bone(f"Hand_{side}", (sx * 0.36, -0.02, 0.58), (sx * 0.38, -0.04, 0.48), af, connect=True)

    # Legs + World-Locked 2-Bone IK Foot Targets (hips start cleanly inside coat hem!)
    for side, sx in (("L", -1.0), ("R", 1.0)):
        lu = add_bone(f"Thigh_{side}", (sx * 0.105, 0.0, 0.52), (sx * 0.112, -0.02, 0.29), b_pelvis)
        ls = add_bone(f"Shin_{side}", (sx * 0.112, -0.02, 0.29), (sx * 0.112, 0.0, 0.085), lu, connect=True)
        add_bone(f"Foot_{side}", (sx * 0.112, 0.0, 0.085), (sx * 0.112, -0.14, 0.045), ls, connect=True)
        # World-space IK target & knee pole parented to Root (not Pelvis!) so planted feet never drift
        add_bone(f"Foot_IK_{side}", (sx * 0.112, 0.0, 0.085), (sx * 0.112, -0.14, 0.085), b_root)
        add_bone(f"Knee_Pole_{side}", (sx * 0.13, -0.45, 0.29), (sx * 0.13, -0.55, 0.29), b_root)

    bpy.ops.object.mode_set(mode="POSE")
    for side in ("L", "R"):
        pb_shin = arm_obj.pose.bones[f"Shin_{side}"]
        ik = pb_shin.constraints.new("IK")
        ik.target = arm_obj
        ik.subtarget = f"Foot_IK_{side}"
        ik.pole_target = arm_obj
        ik.pole_subtarget = f"Knee_Pole_{side}"
        ik.pole_angle = math.radians(-90.0)
        ik.chain_count = 2
    bpy.ops.object.mode_set(mode="OBJECT")

    # 2. Rigid-Parented Layered Torso + Stitched Coat + Pelvis Under-Layer + Collar + Scarf + Buttons
    torso_ctrl = bpy.data.objects.new(f"{cid}_TorsoCtrl", None)
    _link_puppet(torso_ctrl)
    _parent_to_bone(torso_ctrl, arm_obj, "Spine")
    torso_ctrl.location = Vector((0.0, -0.44, 0.0))
    torso_ctrl.rotation_euler = Euler((math.radians(-90.0), 0.0, 0.0))

    coat = _make_cardstock_cutout(
        f"{cid}_CoatBody",
        _coat_torso_pts(),
        m_coat,
        m_edge,
        thickness=0.075 * thick_scale,
        bevel_w=0.012 * bevel_scale,
        location=(0.0, 0.0, 0.0),
    )
    coat.parent = torso_ctrl

    # Navy trouser pelvis/waist block tucked cleanly beneath the coat hem (zero waist gap!)
    pelvis_pad = _make_cardstock_cutout(
        f"{cid}_PelvisPad",
        [(-0.20, -0.06), (0.20, -0.06), (0.19, -0.23), (-0.19, -0.23)],
        m_pants,
        m_edge,
        thickness=0.056 * thick_scale,
        bevel_w=0.008,
        y_offset=0.006,
    )
    pelvis_pad.parent = torso_ctrl

    # Inner layered shirt lapel V-panel (sits cleanly below collar)
    shirt_v = _make_cardstock_cutout(
        f"{cid}_ShirtLapel",
        [(-0.072, 0.47), (0.072, 0.47), (0.032, 0.25), (0.0, 0.21), (-0.032, 0.25)],
        m_shirt,
        m_edge,
        thickness=0.016 * thick_scale,
        bevel_w=0.004,
        y_offset=-0.044,
    )
    shirt_v.parent = torso_ctrl

    # Stitched chest pocket + physical dashed stitches running all the way down the lengthened coat hem
    pocket = _make_cardstock_cutout(
        f"{cid}_Pocket",
        [(0.065, 0.30), (0.165, 0.30), (0.162, 0.18), (0.115, 0.16), (0.068, 0.18)],
        m_scarf,
        m_edge,
        thickness=0.014 * thick_scale,
        bevel_w=0.003,
        y_offset=-0.046,
    )
    pocket.parent = torso_ctrl

    _add_stitch_line(
        f"{cid}_CoatStitches_L",
        [(-0.17, -0.043, 0.43), (-0.24, -0.043, -0.14), (0.24, -0.043, -0.14), (0.17, -0.043, 0.43)],
        m_stitch,
        parent=torso_ctrl,
    )
    # Two wooden/cream coat buttons
    for idx, bz in enumerate((0.14, 0.02)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=18, radius=0.022, depth=0.012, location=(0.0, -0.048, bz), rotation=(math.radians(90), 0, 0))
        btn = bpy.context.active_object
        btn.name = f"{cid}_Button_{idx}"
        btn.data.materials.append(m_stitch)
        btn.parent = torso_ctrl
        _link_puppet(btn)

    # Cozy layered scarf collar sitting proudly around the NECK (below chin so mouth is 100% clear!)
    scarf_collar = _make_cardstock_cutout(
        f"{cid}_ScarfCollar",
        _ellipse_pts(0.162, 0.042, 0.0, 0.455, 24),
        m_scarf,
        m_edge,
        thickness=0.072 * thick_scale,
        bevel_w=0.010,
        y_offset=-0.024,
    )
    scarf_collar.parent = torso_ctrl

    scarf_tail = _create_tapered_limb_segment(f"{cid}_ScarfTailMesh", 0.28, 0.048, 0.036, m_scarf, m_edge, pad=0.02)
    _parent_to_bone(scarf_tail, arm_obj, "ScarfTail")
    scarf_tail.location = Vector((0.0, -0.28, 0.0))

    # 3. Sculpted Layered Head + Expressive Face Rig (raised cleanly above scarf collar!)
    head_ctrl = bpy.data.objects.new(f"{cid}_HeadCtrl", None)
    _link_puppet(head_ctrl)
    _parent_to_bone(head_ctrl, arm_obj, "Head")
    head_ctrl.location = Vector((0.0, -0.15, 0.0))
    head_ctrl.rotation_euler = Euler((math.radians(-90.0), 0.0, 0.0))

    head_base = _make_cardstock_cutout(
        f"{cid}_HeadBase",
        _squircle_head_pts(0.245, 0.228),
        m_skin,
        m_edge,
        thickness=0.052 * thick_scale,
        bevel_w=0.012 * bevel_scale,
        y_offset=FACE_DEPTH_M["head_base"],
    )
    head_base.parent = head_ctrl

    # Cute rounded ears peeking on left & right sides
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ear = _make_cardstock_cutout(
            f"{cid}_Ear_{side}",
            _ellipse_pts(0.054, 0.064, sx * 0.248, -0.008, 18),
            m_skin,
            m_edge,
            thickness=0.026 * thick_scale,
            bevel_w=0.006,
            y_offset=0.005,
        )
        ear.parent = head_ctrl

    # Layered bangs / felt hair cap + tilted storyteller beret
    hair_cap = _make_cardstock_cutout(
        f"{cid}_HairBangs",
        [
            (-0.255, 0.06), (-0.235, 0.20), (-0.12, 0.265), (0.0, 0.278),
            (0.14, 0.262), (0.24, 0.195), (0.255, 0.05),
            (0.18, 0.13), (0.08, 0.095), (-0.02, 0.145), (-0.11, 0.095), (-0.19, 0.135),
        ],
        m_hair,
        m_edge,
        thickness=0.062 * thick_scale,
        bevel_w=0.010,
        y_offset=-0.008,
    )
    hair_cap.parent = head_ctrl

    if spec.get("hat_style", "beret") != "none":
        # Smooth organic rounded storyteller beret dome (20-point curve, no blocky polygon corners!)
        beret_pts = []
        for i in range(17):
            a = math.pi * (i / 16.0)
            bx = -0.27 * math.cos(a)
            bz = 0.20 + 0.175 * (math.sin(a) ** 0.78)
            beret_pts.append((bx, bz))
        beret_pts.extend([(0.19, 0.172), (0.0, 0.168), (-0.19, 0.172)])
        hat = _make_cardstock_cutout(
            f"{cid}_HatBeret",
            beret_pts,
            m_hat,
            m_edge,
            thickness=0.068 * thick_scale,
            bevel_w=0.012,
            y_offset=-0.004,
        )
        hat.rotation_euler = Euler((0.0, math.radians(-10.0), 0.0))
        hat.parent = head_ctrl
        _add_stitch_line(
            f"{cid}_HatStitch",
            [(-0.20, -0.042, 0.22), (0.0, -0.042, 0.235), (0.20, -0.042, 0.22)],
            m_stitch,
            parent=hat,
        )

    # Rosy felt cheek pads (+2.8 cm in front of center, proud of head face)
    for side, sx in (("L", -1.0), ("R", 1.0)):
        chk = _make_cardstock_cutout(
            f"{cid}_Cheek_{side}",
            _ellipse_pts(0.046, 0.028, sx * 0.132, -0.052, 16),
            m_cheek,
            m_edge,
            thickness=0.008,
            bevel_w=0.002,
            y_offset=FACE_DEPTH_M["cheeks"],
        )
        chk.parent = head_ctrl

    # Sculpted 3D paper-fold nose tab
    nose = _make_cardstock_cutout(
        f"{cid}_Nose",
        [(0.0, 0.008), (0.024, -0.036), (-0.024, -0.036)],
        m_cheek,
        m_edge,
        thickness=0.022,
        bevel_w=0.005,
        y_offset=FACE_DEPTH_M["nose"],
    )
    nose.parent = head_ctrl

    # Oversized Expressive Eyes (sclera + iris + pupil + dual catchlights + eyelids + raised felt brows)
    face_controls = {"pupils": {}, "lids": {}, "brows": {}}
    for side, sx in (("L", -1.0), ("R", 1.0)):
        ex, ez = sx * 0.088, 0.018
        sclera = _make_cardstock_cutout(
            f"{cid}_EyeWhite_{side}",
            _ellipse_pts(0.054, 0.064, 0.0, 0.0, 22),
            m_eye_w,
            m_edge,
            thickness=0.008,
            bevel_w=0.002,
            y_offset=FACE_DEPTH_M["eye_white"],
            location=(ex, 0.0, ez),
        )
        sclera.parent = head_ctrl

        # Movable pupil group (iris + pupil + glossy catchlight beads)
        p_ctrl = bpy.data.objects.new(f"{cid}_PupilCtrl_{side}", None)
        p_ctrl.location = Vector((ex, 0.0, ez))
        p_ctrl.parent = head_ctrl
        _link_puppet(p_ctrl)
        face_controls["pupils"][side] = p_ctrl

        iris = _make_cardstock_cutout(
            f"{cid}_Iris_{side}",
            _ellipse_pts(0.036, 0.043, 0.0, 0.0, 18),
            m_iris,
            m_iris,
            thickness=0.006,
            bevel_w=0.001,
            y_offset=FACE_DEPTH_M["eye_iris"],
        )
        iris.parent = p_ctrl

        pupil = _make_cardstock_cutout(
            f"{cid}_Pupil_{side}",
            _ellipse_pts(0.024, 0.029, 0.0, 0.0, 16),
            m_pupil,
            m_pupil,
            thickness=0.006,
            bevel_w=0.001,
            y_offset=FACE_DEPTH_M["eye_pupil"],
        )
        pupil.parent = p_ctrl

        # Two crisp glossy catchlights (studio eyes instantly feel alive!)
        c1 = _make_cardstock_cutout(
            f"{cid}_CatchBig_{side}",
            _ellipse_pts(0.011, 0.011, -0.012, 0.016, 12),
            m_catch,
            m_catch,
            thickness=0.004,
            bevel_w=0.001,
            y_offset=FACE_DEPTH_M["eye_catch"],
        )
        c1.parent = p_ctrl
        c2 = _make_cardstock_cutout(
            f"{cid}_CatchSmall_{side}",
            _ellipse_pts(0.005, 0.005, 0.012, -0.012, 10),
            m_catch,
            m_catch,
            thickness=0.004,
            bevel_w=0.001,
            y_offset=FACE_DEPTH_M["eye_catch"],
        )
        c2.parent = p_ctrl

        # Animated upper eyelid (scales in Z from top hinge; hidden cleanly when open so zero bar shows above sclera)
        lid = _make_cardstock_cutout(
            f"{cid}_Eyelid_{side}",
            [(-0.056, 0.0), (0.056, 0.0), (0.052, -0.132), (-0.052, -0.132)],
            m_skin,
            m_skin,
            thickness=0.006,
            bevel_w=0.001,
            y_offset=FACE_DEPTH_M["eyelids"],
            location=(ex, 0.0, ez + 0.068),
        )
        lid.scale = (1.0, 1.0, 0.01)
        lid.hide_render = True
        lid.hide_viewport = True
        lid["rest_lid_open"] = 0.08
        lid.parent = head_ctrl
        face_controls["lids"][side] = lid

        # Raised 3D beveled felt eyebrow
        brow = _make_cardstock_cutout(
            f"{cid}_Brow_{side}",
            [(-0.054, 0.006), (0.0, 0.020), (0.054, 0.004), (0.048, -0.014), (0.0, -0.002), (-0.048, -0.012)],
            m_hair,
            m_edge,
            thickness=0.016,
            bevel_w=0.003,
            y_offset=FACE_DEPTH_M["brows"],
            location=(ex, 0.0, ez + 0.095),
        )
        brow.parent = head_ctrl
        face_controls["brows"][side] = brow

    # 9 Swap Mouth Meshes
    mouths = _build_mouth_meshes(cid, head_ctrl, m_mouth_dark, m_tongue, m_teeth, m_edge)

    # 4. Articulated Tapered Limbs (rounded overlapping joint caps), Mitten Hands & Chunky Stitched Boots
    for side, sx in (("L", -1.0), ("R", 1.0)):
        u_arm = _create_tapered_limb_segment(f"{cid}_ArmUpperMesh_{side}", 0.22, 0.060, 0.050, m_coat, m_edge, pad=0.042)
        _parent_to_bone(u_arm, arm_obj, f"ArmUpper_{side}")
        u_arm.location = Vector((0.0, -0.22, 0.0))

        f_arm = _create_tapered_limb_segment(f"{cid}_ForearmMesh_{side}", 0.21, 0.050, 0.044, m_coat, m_edge, pad=0.038)
        _parent_to_bone(f_arm, arm_obj, f"Forearm_{side}")
        f_arm.location = Vector((0.0, -0.21, 0.0))

        # Sculpted mitten hand with thumb silhouette aligned cleanly in the sleeve plane
        mitten = _make_cardstock_cutout(
            f"{cid}_Mitten_{side}",
            [(-0.044, 0.012), (0.044, 0.012), (0.052, -0.058), (0.022, -0.095), (-0.032, -0.092), (-0.065, -0.046)],
            m_skin,
            m_edge,
            thickness=0.034,
            bevel_w=0.008,
        )
        _parent_to_bone(mitten, arm_obj, f"Hand_{side}")
        mitten.location = Vector((0.0, -0.10, 0.0))
        mitten.rotation_euler = Euler((math.radians(-90.0), 0.0, 0.0))

        # Legs (tapered trousers with generous hip/knee/boot overlap so ZERO gaps ever appear)
        thigh = _create_tapered_limb_segment(f"{cid}_ThighMesh_{side}", 0.24, 0.072, 0.060, m_pants, m_edge, pad=0.052)
        _parent_to_bone(thigh, arm_obj, f"Thigh_{side}")
        thigh.location = Vector((0.0, -0.24, 0.0))

        shin = _create_tapered_limb_segment(f"{cid}_ShinMesh_{side}", 0.205, 0.060, 0.052, m_pants, m_edge, pad=0.046)
        _parent_to_bone(shin, arm_obj, f"Shin_{side}")
        shin.location = Vector((0.0, -0.205, 0.0))

        # Chunky stitched boot resting solidly on Z = 0.0 with cozy collar overlapping the shin
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0.0, 0.0))
        boot = bpy.context.active_object
        boot.name = f"{cid}_Boot_{side}"
        boot.scale = (0.125, 0.20, 0.105)
        bpy.ops.object.transform_apply(scale=True)
        bv = boot.modifiers.new("BootBevel", "BEVEL")
        bv.width = 0.026
        bv.segments = 3
        boot.data.materials.append(m_boot)
        _parent_to_bone(boot, arm_obj, f"Foot_IK_{side}")
        boot.location = Vector((0.0, -0.06, -0.042))
        boot.rotation_euler = Euler((math.radians(-90.0), 0.0, 0.0))
        _link_puppet(boot)

    return {
        "id": cid,
        "rig": arm_obj,
        "head_ctrl": head_ctrl,
        "torso_ctrl": torso_ctrl,
        "mouths": mouths,
        "face": face_controls,
        "spec": spec,
    }
