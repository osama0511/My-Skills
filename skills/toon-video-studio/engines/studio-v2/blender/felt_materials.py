"""felt_materials.py: tactile wool felt, heavy kraft cardstock edge, cotton stitch, and glossy eye shaders.
Built for Blender 5.x Principled BSDF (Sheen Weight/Tint + procedural micro-fiber bump).
"""
import bpy


def hex_to_linear(h: str):
    h = h.lstrip("#")
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    # sRGB to linear
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b))


def _set_input(node, names, val):
    if isinstance(names, str):
        names = (names,)
    for nm in names:
        if nm in node.inputs:
            node.inputs[nm].default_value = val
            return True
    return False


def felt_mat(name: str, color_hex: str, roughness: float = 0.86, sheen: float = 0.85, bump: float = 0.24):
    """Procedural dyed wool felt shader with soft fabric sheen and micro-fiber bump."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb = hex_to_linear(color_hex)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = roughness
    _set_input(bsdf, ("Sheen Weight", "Sheen"), sheen)
    _set_input(bsdf, "Sheen Roughness", 0.48)
    tint_rgb = tuple(min(1.0, c * 1.35 + 0.12) for c in rgb)
    if "Sheen Tint" in bsdf.inputs:
        sock = bsdf.inputs["Sheen Tint"]
        if sock.type == "RGBA":
            sock.default_value = (*tint_rgb, 1.0)
        else:
            sock.default_value = 0.6

    tc = N.new("ShaderNodeTexCoord")

    # Broad organic dye mottle
    n_broad = N.new("ShaderNodeTexNoise")
    n_broad.inputs["Scale"].default_value = 7.5
    n_broad.inputs["Detail"].default_value = 4.0
    L.new(tc.outputs["Object"], n_broad.inputs["Vector"])

    # Fine wool micro-fibers
    n_fine = N.new("ShaderNodeTexNoise")
    n_fine.inputs["Scale"].default_value = 85.0
    n_fine.inputs["Detail"].default_value = 8.0
    n_fine.inputs["Roughness"].default_value = 0.72
    L.new(tc.outputs["Object"], n_fine.inputs["Vector"])

    mix_col = N.new("ShaderNodeMix")
    mix_col.data_type = "RGBA"
    light_rgb = tuple(min(1.0, c * 1.14 + 0.02) for c in rgb)
    dark_rgb = tuple(max(0.0, c * 0.82) for c in rgb)
    mix_col.inputs["A"].default_value = (*dark_rgb, 1.0)
    mix_col.inputs["B"].default_value = (*light_rgb, 1.0)
    L.new(n_broad.outputs["Fac"], mix_col.inputs["Factor"])
    L.new(mix_col.outputs["Result"], bsdf.inputs["Base Color"])

    bmp = N.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = bump
    bmp.inputs["Distance"].default_value = 0.006
    L.new(n_fine.outputs["Fac"], bmp.inputs["Height"])
    L.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def cardstock_edge_mat(name: str = "CardstockKraftEdge", edge_hex: str = "#EFE4CF"):
    """Warm heavy cream/kraft cardstock edge shader assigned to Solidify rim slot 1."""
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb = hex_to_linear(edge_hex)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    bsdf = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.76
    _set_input(bsdf, ("Sheen Weight", "Sheen"), 0.25)

    tc = N.new("ShaderNodeTexCoord")
    ns = N.new("ShaderNodeTexNoise")
    ns.inputs["Scale"].default_value = 60.0
    ns.inputs["Detail"].default_value = 6.0
    L.new(tc.outputs["Object"], ns.inputs["Vector"])
    bmp = N.new("ShaderNodeBump")
    bmp.inputs["Strength"].default_value = 0.12
    bmp.inputs["Distance"].default_value = 0.004
    L.new(ns.outputs["Fac"], bmp.inputs["Height"])
    L.new(bmp.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def stitch_mat(name: str = "CottonStitch", stitch_hex: str = "#F7EBD2"):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb = hex_to_linear(stitch_hex)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.45
    _set_input(bsdf, ("Sheen Weight", "Sheen"), 0.40)
    return mat


def glossy_eye_mat(name: str, color_hex: str, roughness: float = 0.06, coat: float = 1.0, emission_strength: float = 0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb = hex_to_linear(color_hex)
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    _set_input(bsdf, ("Coat Weight", "Clearcoat"), coat)
    _set_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.02)
    if emission_strength > 0:
        _set_input(bsdf, ("Emission Color", "Emission"), (*rgb, 1.0))
        _set_input(bsdf, "Emission Strength", emission_strength)
    return mat
