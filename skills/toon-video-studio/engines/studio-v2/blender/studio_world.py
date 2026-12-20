"""studio_world.py: Blender 5.x EEVEE Next / Cycles Studio World, PBR Materials, God-Rays & Dialect Engine.

Implements:
- Dialect A (default): Zero-Outline Stylized 3D PBR + selective gloss reflectors
- Dialect B: Hybrid PBR Hero + subtle background ink rim
- Dialect C: Bold Cel-Inked Toon World
- 5 calibrated lighting moods from world_moods.py
- Volumetric Fresnel god-ray cones + drifting dust motes
- Practical warm lamps, neon signs, beveled architectural props & 3-plane set dressing
"""
import math
import os
import random
import bpy
from mathutils import Euler, Vector

from world_moods import get_mood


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


def resolve_eevee_engine(sc):
    items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    if "BLENDER_EEVEE" in items:
        return "BLENDER_EEVEE"
    if "BLENDER_EEVEE_NEXT" in items:
        return "BLENDER_EEVEE_NEXT"
    return items[0]


def configure_cycles_device(sc, prefer_oneapi: bool = True):
    sc.render.engine = "CYCLES"
    sc.cycles.use_denoising = True
    _try(sc.cycles, "denoising_input_passes", "RGB_ALBEDO_NORMAL")
    if not prefer_oneapi:
        sc.cycles.device = "CPU"
        return "CPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("ONEAPI", "OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = backend
                prefs.get_devices()
                gpus = [d for d in prefs.devices if d.type == backend]
                if gpus:
                    for d in prefs.devices:
                        d.use = (d.type == backend)
                    sc.cycles.device = "GPU"
                    return backend
            except Exception:
                continue
    except Exception:
        pass
    sc.cycles.device = "CPU"
    return "CPU"


def init_studio_scene(
    fps: int = 30,
    width: int = 1080,
    height: int = 1920,
    quality_tier: str = "studio",
    use_cycles: bool = False,
    mood_name: str = "night_neon_wet_street",
    dialect: str = "dialect_a",
):
    """Create a clean Blender 5.x studio scene configured for EEVEE Next (or Cycles hero)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    mood = get_mood(mood_name)

    sc.render.fps = fps
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    is_preview = (quality_tier == "preview")
    sc.render.resolution_percentage = 50 if is_preview else 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    _try(sc.render.image_settings, "compression", 0)
    sc.render.use_overwrite = False
    sc.render.use_placeholder = False

    if use_cycles:
        backend = configure_cycles_device(sc, prefer_oneapi=True)
        sc.cycles.samples = 24 if is_preview else 64
        _try(sc.cycles, "max_bounces", 6)
        _try(sc.cycles, "diffuse_bounces", 3)
        _try(sc.cycles, "glossy_bounces", 3)
        _try(sc.cycles, "volume_bounces", 1)
        print(f"[studio_world] Engine=CYCLES ({backend}), tier={quality_tier}", flush=True)
    else:
        eevee_id = resolve_eevee_engine(sc)
        sc.render.engine = eevee_id
        ee = sc.eevee
        is_ultra = (quality_tier == "ultra")
        _try(ee, "taa_render_samples", 8 if is_preview else (48 if is_ultra else 12))
        _try(ee, "use_raytracing", True)
        if hasattr(ee, "ray_tracing_options"):
            _try(ee.ray_tracing_options, "resolution_scale", "2" if not is_ultra else "1")
        _try(ee, "use_shadows", True)
        _try(ee, "shadow_ray_count", 1 if not is_ultra else 3)
        _try(ee, "shadow_step_count", 6 if not is_ultra else 12)
        _try(ee, "shadow_resolution_scale", 0.65 if not is_ultra else 1.0)
        _try(ee, "use_fast_gi", True)
        _try(ee, "fast_gi_distance", 4.5)
        _try(ee, "use_volumetric_shadows", False)
        _try(ee, "volumetric_tile_size", "8")
        print(f"[studio_world] Engine={eevee_id}, tier={quality_tier}", flush=True)

    sc.render.use_motion_blur = False
    _try(sc.view_settings, "view_transform", "AgX") or _try(sc.view_settings, "view_transform", "Standard")
    _try(sc.view_settings, "look", "AgX - Medium High Contrast") or _try(sc.view_settings, "look", "Medium High Contrast")
    _try(sc.view_settings, "exposure", mood["exposure"])

    # Organize collections for clean dialect control
    for col_name in ("World_FG", "World_MG", "World_BG", "Lights_FX", "Puppets"):
        c = bpy.data.collections.new(col_name)
        sc.collection.children.link(c)

    _build_world_sky(sc, mood)
    _build_sun_and_rim(sc, mood)
    _build_compositor_grade(sc, mood)
    sc["studio_dialect"] = dialect
    sc["studio_mood"] = mood_name
    return sc


def _build_world_sky(sc, mood):
    w = bpy.data.worlds.new("StudioSky")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    N, L = nt.nodes, nt.links
    N.clear()

    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs["Vector"])

    up = N.new("ShaderNodeMath")
    up.operation = "MAXIMUM"
    up.inputs[1].default_value = 0.0
    L.new(sep.outputs["Z"], up.inputs[0])

    pw = N.new("ShaderNodeMath")
    pw.operation = "POWER"
    pw.inputs[1].default_value = 0.52
    L.new(up.outputs[0], pw.inputs[0])

    zen = N.new("ShaderNodeRGB")
    zen.name = "ZEN"
    zen.outputs[0].default_value = (*mood["zenith"], 1.0)
    hor = N.new("ShaderNodeRGB")
    hor.name = "HOR"
    hor.outputs[0].default_value = (*mood["horizon"], 1.0)
    gnd = N.new("ShaderNodeRGB")
    gnd.name = "GND"
    gnd.outputs[0].default_value = (*mood["ground"], 1.0)

    mix1 = N.new("ShaderNodeMix")
    mix1.data_type = "RGBA"
    L.new(pw.outputs[0], mix1.inputs["Factor"])
    L.new(hor.outputs[0], mix1.inputs["A"])
    L.new(zen.outputs[0], mix1.inputs["B"])

    below = N.new("ShaderNodeMath")
    below.operation = "LESS_THAN"
    below.inputs[1].default_value = -0.02
    L.new(sep.outputs["Z"], below.inputs[0])

    mix2 = N.new("ShaderNodeMix")
    mix2.data_type = "RGBA"
    L.new(below.outputs[0], mix2.inputs["Factor"])
    L.new(mix1.outputs["Result"], mix2.inputs["A"])
    L.new(gnd.outputs[0], mix2.inputs["B"])

    bg = N.new("ShaderNodeBackground")
    bg.name = "BG"
    bg.inputs["Strength"].default_value = mood["world_strength"]
    L.new(mix2.outputs["Result"], bg.inputs["Color"])

    out = N.new("ShaderNodeOutputWorld")
    L.new(bg.outputs[0], out.inputs["Surface"])


def _build_sun_and_rim(sc, mood):
    lcol = bpy.data.collections["Lights_FX"]
    sd = bpy.data.lights.new("StudioSun", "SUN")
    sd.energy = mood["sun_energy"]
    sd.color = mood["sun_color"]
    sd.angle = math.radians(mood["sun_angle_deg"])
    _try(sd, "shadow_maximum_resolution", 0.03)
    sun = bpy.data.objects.new("StudioSun", sd)
    sun.rotation_euler = Euler((
        math.radians(90.0 - mood["sun_elev_deg"]),
        0.0,
        math.radians(mood["sun_azim_deg"]),
    ))
    lcol.objects.link(sun)

    # Colored bounce fill light so shadows stay richly tinted (never muddy gray)
    fd = bpy.data.lights.new("ShadowTintFill", "AREA")
    fd.energy = 38.0
    fd.color = mood["shadow_tint"]
    fd.size = 10.0
    _try(fd, "use_shadow", False)
    fill = bpy.data.objects.new("ShadowTintFill", fd)
    fill.location = (0.0, -5.0, 4.5)
    fill.rotation_euler = Euler((math.radians(55.0), 0.0, 0.0))
    lcol.objects.link(fill)
    return sun, fill


def _build_compositor_grade(sc, mood):
    """Selective Bloom Glare + subtle Saturation grade (Blender 5 compositing_node_group + 4.x fallback)."""
    try:
        if hasattr(sc, "compositing_node_group"):
            tree = bpy.data.node_groups.new("StudioComp", "CompositorNodeTree")
            sc.compositing_node_group = tree
            tree.interface.new_socket("Image", in_out="INPUT", socket_type="NodeSocketColor")
            tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
            rl = tree.nodes.new("CompositorNodeRLayers")
            gl = tree.nodes.new("CompositorNodeGlare")
            out = tree.nodes.new("NodeGroupOutput")
            (
                _set_input(gl, "Type", "Bloom")
                or _set_input(gl, "Type", "Fog Glow")
                or _try(gl, "glare_type", "BLOOM")
                or _try(gl, "glare_type", "FOG_GLOW")
            )
            _set_input(gl, "Quality", "High") or _try(gl, "quality", "HIGH")
            _set_input(gl, "Threshold", max(1.35, mood["bloom_threshold"]))
            _set_input(gl, "Strength", min(0.32, mood["bloom_strength"]))
            _set_input(gl, "Size", 0.65)
            tree.links.new(rl.outputs["Image"], gl.inputs["Image"])

            hs = tree.nodes.new("CompositorNodeHueSat")
            _set_input(hs, "Saturation", mood["saturation"])
            _set_input(hs, "Value", 1.0)
            _set_input(hs, "Hue", 0.5)
            _set_input(hs, ("Factor", "Fac"), 1.0)
            tree.links.new(gl.outputs["Image"], hs.inputs["Image"])
            tree.links.new(hs.outputs["Image"], out.inputs[0])
        else:
            sc.use_nodes = True
            tree = sc.node_tree
            tree.nodes.clear()
            rl = tree.nodes.new("CompositorNodeRLayers")
            gl = tree.nodes.new("CompositorNodeGlare")
            comp = tree.nodes.new("CompositorNodeComposite")
            _try(gl, "glare_type", "BLOOM") or _try(gl, "glare_type", "FOG_GLOW")
            _try(gl, "threshold", mood["bloom_threshold"])
            _try(gl, "mix", -0.65)
            tree.links.new(rl.outputs["Image"], gl.inputs["Image"])
            tree.links.new(gl.outputs["Image"], comp.inputs["Image"])
    except Exception as e:
        print(f"[studio_world] compositor note: {e}", flush=True)


def set_mood(mood_name: str):
    """Switch active scene lighting, sky, exposure, and bloom to one of the 5 audited moods."""
    sc = bpy.context.scene
    mood = get_mood(mood_name)
    w = sc.world
    if w and w.use_nodes:
        N = w.node_tree.nodes
        if "ZEN" in N:
            N["ZEN"].outputs[0].default_value = (*mood["zenith"], 1.0)
        if "HOR" in N:
            N["HOR"].outputs[0].default_value = (*mood["horizon"], 1.0)
        if "GND" in N:
            N["GND"].outputs[0].default_value = (*mood["ground"], 1.0)
        if "BG" in N:
            N["BG"].inputs["Strength"].default_value = mood["world_strength"]
    sun = bpy.data.objects.get("StudioSun")
    if sun:
        sun.data.energy = mood["sun_energy"]
        sun.data.color = mood["sun_color"]
        sun.rotation_euler = Euler((
            math.radians(90.0 - mood["sun_elev_deg"]),
            0.0,
            math.radians(mood["sun_azim_deg"]),
        ))
    fill = bpy.data.objects.get("ShadowTintFill")
    if fill:
        fill.data.color = mood["shadow_tint"]
    _try(sc.view_settings, "exposure", mood["exposure"])
    sc["studio_mood"] = mood_name


# ------------------------------------------------------------------ Stylized PBR Materials

def pbr_mat(
    name: str,
    color=(0.5, 0.5, 0.5),
    roughness: float = 0.55,
    metallic: float = 0.0,
    coat: float = 0.0,
    emission=None,
    emission_strength: float = 0.0,
    noise_scale: float = 0.0,
    bump_strength: float = 0.0,
    wet_puddles: bool = False,
    wood_planks: bool = False,
):
    """Create a rich Stylized PBR shader (Dialect A zero-outline default)."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    _set_input(bsdf, ("Coat Weight", "Clearcoat"), coat)
    if emission is not None and emission_strength > 0:
        _set_input(bsdf, ("Emission Color", "Emission"), (*emission, 1.0))
        _set_input(bsdf, "Emission Strength", emission_strength)

    tc = N.new("ShaderNodeTexCoord")

    if wet_puddles:
        # Rain-soaked street asphalt: low-roughness puddles reflecting neon + gritty dry patches
        ns = N.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = 1.65
        ns.inputs["Detail"].default_value = 6.0
        ns.inputs["Roughness"].default_value = 0.62
        L.new(tc.outputs["Object"], ns.inputs["Vector"])

        ramp = N.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.36
        ramp.color_ramp.elements[0].color = (0.04, 0.04, 0.04, 1.0)  # mirror puddle
        ramp.color_ramp.elements[1].position = 0.62
        ramp.color_ramp.elements[1].color = (0.64, 0.64, 0.64, 1.0)  # damp asphalt
        L.new(ns.outputs["Fac"], ramp.inputs["Fac"])
        L.new(ramp.outputs["Color"], bsdf.inputs["Roughness"])
        _set_input(bsdf, ("Coat Weight", "Clearcoat"), 0.55)
        _set_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.08)

        fine = N.new("ShaderNodeTexNoise")
        fine.inputs["Scale"].default_value = 28.0
        fine.inputs["Detail"].default_value = 5.0
        L.new(tc.outputs["Object"], fine.inputs["Vector"])
        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.08
        bump.inputs["Distance"].default_value = 0.01
        L.new(fine.outputs["Fac"], bump.inputs["Height"])
        L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    elif wood_planks:
        # Stylized timber planks with subtle grain & dark plank grooves
        br = N.new("ShaderNodeTexBrick")
        br.offset = 0.5
        br.inputs["Scale"].default_value = 2.8
        br.inputs["Mortar Size"].default_value = 0.015
        br.inputs["Mortar Smooth"].default_value = 0.25
        br.inputs["Brick Width"].default_value = 1.4
        br.inputs["Row Height"].default_value = 0.22
        c1 = tuple(min(1.0, c * 1.12) for c in color)
        c2 = tuple(max(0.0, c * 0.78) for c in color)
        br.inputs["Color1"].default_value = (*c1, 1.0)
        br.inputs["Color2"].default_value = (*c2, 1.0)
        br.inputs["Mortar"].default_value = (color[0] * 0.25, color[1] * 0.22, color[2] * 0.20, 1.0)
        L.new(tc.outputs["Object"], br.inputs["Vector"])
        L.new(br.outputs["Color"], bsdf.inputs["Base Color"])

        bump = N.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.14
        bump.inputs["Distance"].default_value = 0.015
        L.new(br.outputs["Fac"], bump.inputs["Height"])
        L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    elif noise_scale > 0.0:
        ns = N.new("ShaderNodeTexNoise")
        ns.inputs["Scale"].default_value = noise_scale
        ns.inputs["Detail"].default_value = 5.0
        L.new(tc.outputs["Object"], ns.inputs["Vector"])

        mix = N.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.inputs["Factor"].default_value = 0.18
        dark = tuple(max(0.0, c * 0.72) for c in color)
        mix.inputs["A"].default_value = (*color, 1.0)
        mix.inputs["B"].default_value = (*dark, 1.0)
        L.new(ns.outputs["Fac"], mix.inputs["Factor"])
        L.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

        if bump_strength > 0.0:
            bump = N.new("ShaderNodeBump")
            bump.inputs["Strength"].default_value = bump_strength
            bump.inputs["Distance"].default_value = 0.015
            L.new(ns.outputs["Fac"], bump.inputs["Height"])
            L.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def image_sign_mat(name: str, png_path: str, emissive_strength: float = 1.6):
    """Map a pre-baked Arabic/English sign PNG onto a 3D sign face with optional emissive glow."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = 0.28
    _set_input(bsdf, ("Coat Weight", "Clearcoat"), 0.35)

    tex = N.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(os.path.abspath(png_path), check_existing=True)
    L.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if emissive_strength > 0:
        _set_input(bsdf, "Emission Strength", emissive_strength)
        if "Emission Color" in bsdf.inputs:
            L.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        elif "Emission" in bsdf.inputs:
            L.new(tex.outputs["Color"], bsdf.inputs["Emission"])
    return mat


# ------------------------------------------------------------------ Dialect Outlines

def _ink_outline_mat():
    if "StudioWorldInk" in bpy.data.materials:
        return bpy.data.materials["StudioWorldInk"]
    mat = bpy.data.materials.new("StudioWorldInk")
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    N.clear()
    em = N.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.04, 0.025, 0.04, 1.0)
    em.inputs["Strength"].default_value = 1.0
    out = N.new("ShaderNodeOutputMaterial")
    L.new(em.outputs[0], out.inputs["Surface"])
    mat.use_backface_culling = True
    return mat


def apply_dialect_to_object(obj, layer: str = "World_MG"):
    """Apply active world dialect (Dialect A = zero outline; B = subtle BG; C = bold ink)."""
    dialect = bpy.context.scene.get("studio_dialect", "dialect_a")
    if dialect == "dialect_a" or obj.type != "MESH":
        return
    if dialect == "dialect_b" and layer != "World_BG":
        return
    thickness = 0.012 if dialect == "dialect_b" else 0.022
    ink = _ink_outline_mat()
    if len(obj.data.materials) == 0:
        obj.data.materials.append(pbr_mat("DefaultSetMat"))
    if ink.name not in [m.name for m in obj.data.materials if m]:
        obj.data.materials.append(ink)
    ink_idx = len(obj.data.materials) - 1
    sol = obj.modifiers.new("DialectInk", "SOLIDIFY")
    sol.thickness = thickness
    sol.offset = 1.0
    sol.use_flip_normals = True
    sol.material_offset = ink_idx


# ------------------------------------------------------------------ Volumetric God-Rays, Lamps & Props

def link_to(obj, col_name: str = "World_MG"):
    col = bpy.data.collections.get(col_name) or bpy.context.scene.collection
    if obj.name not in col.objects:
        col.objects.link(obj)
    for c in list(obj.users_collection):
        if c != col:
            c.objects.unlink(obj)
    return obj


def add_beveled_box(name: str, loc, size, mat, rot=(0, 0, 0), bevel: float = 0.03, layer: str = "World_MG"):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        bv = obj.modifiers.new("Bevel", "BEVEL")
        bv.width = bevel
        bv.segments = 2
    if mat:
        obj.data.materials.append(mat)
    link_to(obj, layer)
    apply_dialect_to_object(obj, layer)
    return obj


def add_ground(name: str, size=(24.0, 24.0), z: float = 0.0, mat=None, layer: str = "World_MG"):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0.0, 0.0, z))
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], 1.0)
    bpy.ops.object.transform_apply(scale=True)
    if mat:
        obj.data.materials.append(mat)
    link_to(obj, layer)
    return obj


def add_practical_lamp(
    name: str,
    loc,
    color=(1.0, 0.76, 0.46),
    energy: float = 280.0,
    kind: str = "SPOT",
    target=None,
    spot_deg: float = 52.0,
    radius: float = 0.16,
    visible_bulb: bool = True,
    cast_shadow: bool = True,
):
    """Create a visible glowing lamp/bulb + physically matching Blender light."""
    ld = bpy.data.lights.new(name, kind)
    ld.color = color
    ld.energy = energy
    _try(ld, "use_shadow", cast_shadow)
    if cast_shadow:
        _try(ld, "shadow_maximum_resolution", 0.025)
    if kind == "SPOT":
        ld.spot_size = math.radians(spot_deg)
        ld.spot_blend = 0.55
        ld.shadow_soft_size = radius
    elif kind == "POINT":
        ld.shadow_soft_size = radius
    elif kind == "AREA":
        ld.size = max(0.3, radius * 3.0)
    light_obj = bpy.data.objects.new(name, ld)
    light_obj.location = Vector(loc)
    if target is not None:
        direction = Vector(target) - Vector(loc)
        light_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    link_to(light_obj, "Lights_FX")

    bulb = None
    if visible_bulb:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=max(0.055, radius * 0.55), location=loc)
        bulb = bpy.context.active_object
        bulb.name = f"{name}_Bulb"
        bmat = pbr_mat(f"{name}_BulbMat", color=color, roughness=0.1, emission=color, emission_strength=9.5)
        bulb.data.materials.append(bmat)
        _try(bulb, "visible_shadow", False)
        link_to(bulb, "Lights_FX")
    return light_obj, bulb


def add_god_ray_cone(
    name: str,
    origin,
    target,
    radius_top: float = 0.18,
    radius_bottom: float = 1.9,
    color=(1.0, 0.78, 0.46),
    opacity: float = 0.22,
    dust_count: int = 28,
    seed: int = 7,
):
    """Add a cinematic Fresnel-faded additive Volumetric God-Ray cone + floating dust motes."""
    orig = Vector(origin)
    tgt = Vector(target)
    vec = tgt - orig
    length = max(0.2, vec.length)
    mid = (orig + tgt) * 0.5

    bpy.ops.mesh.primitive_cone_add(
        vertices=36,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=length,
        end_fill_type="NOTHING",
        location=mid,
    )
    cone = bpy.context.active_object
    cone.name = name
    cone.rotation_euler = vec.to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.shade_smooth()
    _try(cone, "visible_shadow", False)

    # Soft Fresnel-faded vertical-gradient additive beam shader (zero harsh cone edges)
    mat = bpy.data.materials.new(f"{name}_BeamMat")
    mat.use_nodes = True
    _try(mat, "blend_method", "BLEND")
    _try(mat, "shadow_method", "NONE")
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    N.clear()

    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    L.new(tc.outputs["Generated"], sep.inputs["Vector"])

    # Vertical fade: strongest near source (Z=1), dissolves smoothly near floor (Z=0)
    vramp = N.new("ShaderNodeValToRGB")
    vramp.color_ramp.elements[0].position = 0.04
    vramp.color_ramp.elements[0].color = (0.0, 0.0, 0.0, 1.0)
    e_mid = vramp.color_ramp.elements.new(0.65)
    e_mid.color = (0.75, 0.75, 0.75, 1.0)
    vramp.color_ramp.elements[-1].position = 0.98
    vramp.color_ramp.elements[-1].color = (1.0, 1.0, 1.0, 1.0)
    L.new(sep.outputs["Z"], vramp.inputs["Fac"])

    # Soft edge grazing falloff using Layer Weight Facing
    lw = N.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.42
    inv = N.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1.0
    L.new(lw.outputs["Facing"], inv.inputs[1])

    edge_pow = N.new("ShaderNodeMath")
    edge_pow.operation = "POWER"
    edge_pow.inputs[1].default_value = 2.2
    L.new(inv.outputs[0], edge_pow.inputs[0])

    mul1 = N.new("ShaderNodeMath")
    mul1.operation = "MULTIPLY"
    L.new(vramp.outputs["Color"], mul1.inputs[0])
    L.new(edge_pow.outputs[0], mul1.inputs[1])

    mul2 = N.new("ShaderNodeMath")
    mul2.operation = "MULTIPLY"
    mul2.inputs[1].default_value = opacity
    L.new(mul1.outputs[0], mul2.inputs[0])

    em = N.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = 2.6

    tr = N.new("ShaderNodeBsdfTransparent")
    mix = N.new("ShaderNodeMixShader")
    L.new(mul2.outputs[0], mix.inputs["Fac"])
    L.new(tr.outputs[0], mix.inputs[1])
    L.new(em.outputs[0], mix.inputs[2])

    out = N.new("ShaderNodeOutputMaterial")
    L.new(mix.outputs[0], out.inputs["Surface"])
    cone.data.materials.append(mat)
    link_to(cone, "Lights_FX")

    # Floating subtle glowing dust motes inside the cone
    rng = random.Random(seed)
    mote_mat = pbr_mat(f"{name}_MoteMat", color=color, roughness=0.3, emission=color, emission_strength=1.15)
    for i in range(dust_count):
        t = rng.uniform(0.15, 0.88)
        r_max = (radius_top * (1 - t) + radius_bottom * t) * 0.70
        ang = rng.uniform(0, math.tau)
        rad = r_max * math.sqrt(rng.uniform(0.0, 1.0))
        center = orig.lerp(tgt, t)
        offset = Vector((math.cos(ang) * rad, math.sin(ang) * rad, 0.0))
        pos = center + offset
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rng.uniform(0.004, 0.010), location=pos)
        m = bpy.context.active_object
        m.name = f"{name}_Mote_{i:02d}"
        m.data.materials.append(mote_mat)
        _try(m, "visible_shadow", False)
        link_to(m, "Lights_FX")
        # Gentle vertical float animation across 180 frames
        m.keyframe_insert("location", frame=1)
        m.location.z += rng.uniform(0.08, 0.22)
        m.location.x += rng.uniform(-0.08, 0.08)
        m.keyframe_insert("location", frame=180)
    return cone


def add_sign_board(
    name: str,
    png_path: str,
    loc,
    size=(1.8, 0.68),
    rot=(0.0, 0.0, 0.0),
    emissive: float = 1.8,
    frame_color=(0.12, 0.11, 0.16),
    layer: str = "World_MG",
):
    """Mount a pre-baked Arabic/English sign PNG cleanly onto a 3D beveled frame facing -Y (direct bmesh UVs)."""
    import bmesh

    casing = add_beveled_box(
        f"{name}_Frame",
        loc=loc,
        size=(size[0] + 0.10, 0.09, size[1] + 0.10),
        mat=pbr_mat(f"{name}_FrameMat", color=frame_color, roughness=0.35, metallic=0.45),
        rot=rot,
        bevel=0.016,
        layer=layer,
    )
    # Build front decal quad directly in local XZ at y = -0.052 facing -Y with exact right-side-up UVs
    hw, hh = size[0] * 0.5, size[1] * 0.5
    mesh = bpy.data.meshes.new(f"{name}_FaceMesh")
    bm = bmesh.new()
    v0 = bm.verts.new((-hw, -0.052, -hh))
    v1 = bm.verts.new((+hw, -0.052, -hh))
    v2 = bm.verts.new((+hw, -0.052, +hh))
    v3 = bm.verts.new((-hw, -0.052, +hh))
    f = bm.faces.new((v0, v1, v2, v3))
    uv_layer = bm.loops.layers.uv.new("UVMap")
    uvs = ((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))
    for loop, uv in zip(f.loops, uvs):
        loop[uv_layer].uv = uv
    bm.to_mesh(mesh)
    bm.free()

    face = bpy.data.objects.new(f"{name}_Face", mesh)
    face.location = Vector(loc)
    face.rotation_euler = Euler(rot)
    face.data.materials.append(image_sign_mat(f"{name}_Mat", png_path, emissive_strength=emissive))
    link_to(face, layer)
    return casing
