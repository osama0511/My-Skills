"""proof_demo/scene.py: 12-second (360-frame, 3-shot) Studio v2 Visual Style Proof Showcase.

Showcases all core /grill-me decisions in one cohesive 12-second 9:16 test clip:
- Shot 1 (0.0-4.0s): Dialect A Night Neon Wet-Street + glowing Arabic/English neon sign + wet asphalt
  puddle reflections + warm alley window god-ray + blurred FG crate + original Layered Felt & Cardstock Puppet.
- Shot 2 (4.0-8.0s): Cut-the-Curve seam into Dialect A Moody Single-Bulb Studio (overhead Edison bulb +
  conical Volumetric God-Ray + drifting dust motes + concentric rug + chrome pot + wood sign + X-Ray/Corkboard inserts).
- Shot 3 (8.0-12.0s): 3-frame micro-dissolve into Dialect A Golden Sunset Overlook (radiant low sun disc +
  golden volumetric shafts + stone parapet + FG overhanging branch + glowing lantern + hero puppet reveal).
"""
import json
import math
from pathlib import Path
import bpy
from mathutils import Euler, Vector

from studio_world import (
    add_beveled_box,
    add_god_ray_cone,
    add_ground,
    add_practical_lamp,
    add_sign_board,
    init_studio_scene,
    link_to,
    pbr_mat,
)
from puppet_kit import build_felt_puppet
from puppet_acting import apply_pose, blink, gaze, lip_sync_words


def get_manifest(project_dir: Path) -> dict:
    return {
        "fps": 30,
        "width": 1080,
        "height": 1920,
        "lang": "ar",
        "captions_path": "words.json",
        "audio_mix_path": "audio/mix.wav",
        "shots": [
            {
                "id": "shot1_neon_alley",
                "start_s": 0.0,
                "end_s": 4.0,
                "mood": "night_neon_wet_street",
                "transition_in": {"kind": "cut", "axis": "z", "dir": "push", "dur_f": 0},
                "camera_vector": {"axis": "x", "dir": "left"},
            },
            {
                "id": "shot2_edison_studio",
                "start_s": 4.0,
                "end_s": 8.0,
                "mood": "moody_single_bulb_studio",
                "transition_in": {"kind": "cut_the_curve", "axis": "x", "dir": "left", "dur_f": 9},
                "camera_vector": {"axis": "x", "dir": "right"},
            },
            {
                "id": "shot3_golden_sunset",
                "start_s": 8.0,
                "end_s": 12.0,
                "mood": "historical_multi_time",
                "transition_in": {"kind": "micro_dissolve", "axis": "z", "dir": "push", "dur_f": 3},
                "camera_vector": {"axis": "z", "dir": "push"},
            },
        ],
        "inserts": [
            {
                "id": "ins_xray",
                "kind": "xray",
                "start_s": 4.35,
                "dur_s": 1.75,
                "props": {"label_ar": "تحليل الإضاءة", "label_en": "LIGHT SCAN"},
            },
            {
                "id": "ins_cork",
                "kind": "corkboard",
                "start_s": 6.15,
                "dur_s": 1.65,
                "props": {
                    "cards_ar": ["العالم 3D", "الإضاءة", "دمية لباد"],
                    "cards_en": ["3D WORLD", "LIGHTING", "FELT RIG"],
                },
            },
            {
                "id": "ins_speed",
                "kind": "speedlines",
                "start_s": 8.65,
                "dur_s": 0.65,
                "props": {},
            },
        ],
    }


def _load_cast_and_words(project_dir: Path, shot_start_s: float, shot_end_s: float):
    spec = json.loads((project_dir / "cast_rig.json").read_text(encoding="utf-8"))
    words_raw = json.loads((project_dir / "words.json").read_text(encoding="utf-8"))
    local_words = []
    for w in words_raw:
        if w["end"] > shot_start_s and w["start"] < shot_end_s:
            local_words.append({
                "word": w["word"],
                "start": max(0.0, w["start"] - shot_start_s),
                "end": max(0.1, min(shot_end_s, w["end"]) - shot_start_s),
            })
    return spec, local_words


def _add_neon_tube(name: str, loc, size, color, strength=9.0, rot=(0, 0, 0)):
    mat = pbr_mat(f"{name}_Mat", color=color, roughness=0.1, emission=color, emission_strength=strength)
    return add_beveled_box(name, loc=loc, size=size, mat=mat, rot=rot, bevel=0.012, layer="Lights_FX")


def _build_shot1_neon_alley(project_dir: Path, quality_tier: str, use_cycles: bool):
    from camera_rig import create_studio_camera, animate_camera_move

    sc = init_studio_scene(
        quality_tier=quality_tier,
        use_cycles=use_cycles,
        mood_name="night_neon_wet_street",
        dialect="dialect_a",
    )
    # 1. Rain-soaked specular wet asphalt reflecting magenta/cyan neon + curb sidewalks
    asphalt = pbr_mat("WetAsphalt", color=(0.065, 0.072, 0.115), roughness=0.35, wet_puddles=True)
    add_ground("AlleyRoad", size=(14.0, 26.0), z=0.0, mat=asphalt, layer="World_MG")

    curb_mat = pbr_mat("CurbStone", color=(0.14, 0.145, 0.21), roughness=0.72, noise_scale=6.0, bump_strength=0.12)
    add_beveled_box("Sidewalk_L", (-3.1, 4.0, 0.09), (2.4, 20.0, 0.18), curb_mat, bevel=0.025)
    add_beveled_box("Sidewalk_R", (3.1, 4.0, 0.09), (2.4, 20.0, 0.18), curb_mat, bevel=0.025)

    # 2. Left & right stylized alley buildings with warm glowing window recesses
    wall_l = pbr_mat("AlleyWallL", color=(0.15, 0.15, 0.25), roughness=0.78, noise_scale=4.0, bump_strength=0.14)
    wall_r = pbr_mat("AlleyWallR", color=(0.24, 0.14, 0.17), roughness=0.76, noise_scale=4.5, bump_strength=0.14)
    wall_bg = pbr_mat("AlleyWallBG", color=(0.11, 0.12, 0.22), roughness=0.82, noise_scale=3.0)
    add_beveled_box("Building_L", (-3.2, 3.0, 3.2), (2.2, 16.0, 6.4), wall_l, bevel=0.04)
    add_beveled_box("Building_R", (3.2, 3.0, 3.2), (2.2, 16.0, 6.4), wall_r, bevel=0.04)
    add_beveled_box("Building_BG", (0.0, 10.5, 3.8), (9.0, 2.0, 7.6), wall_bg, bevel=0.05, layer="World_BG")

    # Warm glowing shop window on left spilling 2800K light across the puppet & road
    win_mat = pbr_mat("WarmWindowGlass", color=(1.0, 0.80, 0.48), roughness=0.12, emission=(1.0, 0.76, 0.44), emission_strength=6.2)
    add_beveled_box("ShopWindow_L", (-2.06, 0.5, 1.55), (0.08, 1.85, 1.35), win_mat, bevel=0.015)
    trim_mat = pbr_mat("WindowWoodTrim", color=(0.28, 0.18, 0.13), roughness=0.55)
    add_beveled_box("WindowSill_L", (-1.98, 0.5, 0.86), (0.24, 2.0, 0.10), trim_mat, bevel=0.015)

    # Distant neon windows & tubes in BG for rich depth bokeh
    _add_neon_tube("NeonBar_Magenta_R", (2.02, 2.2, 2.7), (0.10, 0.10, 2.0), (1.0, 0.18, 0.58), strength=11.0)
    _add_neon_tube("NeonBar_Cyan_L", (-2.02, 4.2, 2.9), (0.10, 0.10, 2.2), (0.14, 0.92, 1.0), strength=10.5)
    _add_neon_tube("NeonBar_Amber_BG", (0.2, 9.4, 3.2), (2.8, 0.12, 0.14), (1.0, 0.65, 0.22), strength=9.5)
    _add_neon_tube("NeonBar_Pink_BG", (-1.1, 9.4, 2.1), (1.6, 0.12, 0.14), (1.0, 0.22, 0.66), strength=9.0)

    # Pre-baked Arabic + English glowing neon sign board mounted cleanly above-right facing camera
    sign_ar = project_dir / "assets" / "signs" / "sign_ar_neon.png"
    if sign_ar.is_file():
        add_sign_board(
            "AlleySign_AR",
            str(sign_ar),
            loc=(0.48, 2.05, 2.18),
            size=(1.68, 0.63),
            rot=(0.0, 0.0, math.radians(-10.0)),
            emissive=2.2,
        )

    # Set dressing props: AC unit, pipes, stack of crates + FG blurred framing crate
    metal_mat = pbr_mat("AgedMetal", color=(0.35, 0.38, 0.46), roughness=0.42, metallic=0.65)
    crate_mat = pbr_mat("CrateWood", color=(0.45, 0.29, 0.17), roughness=0.72, wood_planks=True)
    add_beveled_box("AC_Unit_R", (1.92, 0.6, 1.45), (0.48, 0.72, 0.52), metal_mat, bevel=0.02)
    add_beveled_box("BottleCrate_MG", (-1.55, 0.85, 0.26), (0.52, 0.52, 0.52), crate_mat, rot=(0, 0, math.radians(14)), bevel=0.02)
    # Blurred foreground framing crate at bottom-left (strict 3-plane depth!)
    add_beveled_box("FG_Crate", (-0.92, -2.15, 0.34), (0.72, 0.62, 0.68), crate_mat, rot=(0, 0, math.radians(-22)), bevel=0.025, layer="World_FG")

    # Practical warm light pouring out of left window + warm front bounce for crisp puppet face modeling + cyan/pink neon rims
    add_practical_lamp("WindowKey", (-1.75, 0.35, 1.85), color=(1.0, 0.78, 0.48), energy=340.0, kind="SPOT", target=(0.05, 0.0, 1.05), spot_deg=64.0, radius=0.25, visible_bulb=False, cast_shadow=True)
    add_practical_lamp("WindowFrontFaceKey", (-1.15, -2.15, 1.78), color=(1.0, 0.84, 0.62), energy=155.0, kind="AREA", target=(-0.05, 0.0, 1.15), radius=0.45, visible_bulb=False, cast_shadow=False)
    add_practical_lamp("NeonRim_Cyan", (1.85, 0.65, 2.05), color=(0.20, 0.88, 1.0), energy=240.0, kind="SPOT", target=(0.0, 0.0, 1.10), spot_deg=60.0, radius=0.22, visible_bulb=False, cast_shadow=False)
    add_practical_lamp("NeonRim_Pink", (1.6, 2.2, 1.5), color=(1.0, 0.25, 0.68), energy=260.0, kind="POINT", radius=0.30, visible_bulb=False, cast_shadow=False)
    add_god_ray_cone("WindowBeam", (-1.95, 0.45, 1.82), (0.45, -0.15, 0.05), radius_top=0.38, radius_bottom=1.45, color=(1.0, 0.78, 0.48), opacity=0.14, dust_count=18, seed=11)

    # 3. Hero Layered Felt & Cardstock 3D Puppet
    spec, local_words = _load_cast_and_words(project_dir, 0.0, 4.0)
    puppet = build_felt_puppet(spec, location=(-0.12, 0.0, 0.0), rot_z_deg=6.0)
    apply_pose(puppet, "curious", frame=1, dur=6, anticipation=False, overshoot=False)
    gaze(puppet, 0.012, 0.010, frame=1)
    blink(puppet, frame=24)
    apply_pose(puppet, "shock", frame=44, dur=10, anticipation=True, overshoot=True)
    gaze(puppet, 0.0, 0.002, frame=46)
    apply_pose(puppet, "excited", frame=78, dur=12, anticipation=True, overshoot=True)
    blink(puppet, frame=102)
    lip_sync_words(puppet, local_words, fps=30)

    # 4. Studio Camera: smooth sweeping push-in past FG crate into hero puppet + neon sign
    cam, tgt = create_studio_camera("Shot1Cam", vfov_deg=44.0, fstop=2.4)
    animate_camera_move(
        cam, tgt, f_start=1, f_end=120,
        loc_start=(-0.48, -4.15, 1.38),
        loc_end=(0.08, -2.95, 1.18),
        tgt_start=(-0.02, 0.05, 1.18),
        tgt_end=(-0.05, 0.0, 1.05),
        vfov_start=46.0, vfov_end=41.0, fstop=2.4, handheld_amp=0.018, seed=1,
    )
    return sc


def _build_shot2_edison_studio(project_dir: Path, quality_tier: str, use_cycles: bool):
    from camera_rig import create_studio_camera, animate_camera_move

    sc = init_studio_scene(
        quality_tier=quality_tier,
        use_cycles=use_cycles,
        mood_name="moody_single_bulb_studio",
        dialect="dialect_a",
    )
    # 1. Warm timber workshop floor + dark olive-walnut walls + concentric bullseye rug
    floor_mat = pbr_mat("StudioPlanks", color=(0.28, 0.17, 0.10), roughness=0.48, coat=0.18, wood_planks=True)
    add_ground("StudioFloor", size=(12.0, 12.0), z=0.0, mat=floor_mat)

    wall_mat = pbr_mat("StudioWall", color=(0.14, 0.11, 0.09), roughness=0.86, noise_scale=5.0, bump_strength=0.15)
    add_beveled_box("BackWall", (0.0, 2.8, 2.6), (9.0, 0.3, 5.2), wall_mat, bevel=0.02, layer="World_BG")
    add_beveled_box("LeftWall", (-3.4, 0.0, 2.6), (0.3, 8.0, 5.2), wall_mat, bevel=0.02, layer="World_BG")
    add_beveled_box("RightWall", (3.4, 0.0, 2.6), (0.3, 8.0, 5.2), wall_mat, bevel=0.02, layer="World_BG")

    # Concentric bullseye rug (homage to brain_zone composition!)
    rug_colors = [(0.54, 0.24, 0.17), (0.82, 0.72, 0.56), (0.24, 0.34, 0.44), (0.76, 0.52, 0.24)]
    for i, rc in enumerate(rug_colors):
        rad = 1.45 - i * 0.32
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=rad, depth=0.016, location=(0.0, 0.0, 0.008 + i * 0.002))
        ring = bpy.context.active_object
        ring.name = f"RugRing_{i}"
        ring.data.materials.append(pbr_mat(f"RugMat_{i}", color=rc, roughness=0.88, noise_scale=22.0, bump_strength=0.16))
        link_to(ring, "World_MG")

    # Glossy chrome bowl & wooden craft stool + wall shelf + wood Arabic/English sign
    chrome_mat = pbr_mat("StudioChrome", color=(0.88, 0.90, 0.94), roughness=0.07, metallic=0.96, coat=0.5)
    wood_mat = pbr_mat("WarmWalnut", color=(0.36, 0.21, 0.12), roughness=0.52, wood_planks=True)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.22, depth=0.08, location=(0.82, -0.35, 0.04))
    plate = bpy.context.active_object
    plate.name = "ChromePlate"
    plate.data.materials.append(chrome_mat)
    link_to(plate, "World_MG")

    add_beveled_box("CraftTable_R", (1.28, 0.65, 0.38), (0.78, 0.62, 0.76), wood_mat, rot=(0, 0, math.radians(-12)), bevel=0.025)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.16, location=(1.16, 0.55, 0.92))
    orb = bpy.context.active_object
    orb.name = "BrassKettle"
    orb.data.materials.append(pbr_mat("BrassGold", color=(0.86, 0.62, 0.24), roughness=0.16, metallic=0.92))
    link_to(orb, "World_MG")

    # Bookshelf + warm glowing glass jars in background
    add_beveled_box("WallShelf", (-1.15, 2.48, 1.75), (1.8, 0.32, 0.08), wood_mat, bevel=0.015, layer="World_BG")
    for j in range(4):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.09, depth=0.24, location=(-1.65 + j * 0.32, 2.46, 1.91))
        jar = bpy.context.active_object
        jar.name = f"ShelfJar_{j}"
        jar.data.materials.append(pbr_mat(f"JarMat_{j}", color=(0.45, 0.72, 0.80) if j % 2 else (0.95, 0.68, 0.32), roughness=0.12, coat=0.8, emission=(0.95, 0.68, 0.32), emission_strength=0.9 if j == 1 else 0.0))
        link_to(jar, "World_BG")

    # Pre-baked wood sign mounted on back wall
    sign_wood = project_dir / "assets" / "signs" / "sign_en_wood.png"
    if sign_wood.is_file():
        add_sign_board("StudioWoodSign", str(sign_wood), loc=(0.0, 2.58, 2.15), size=(1.65, 0.62), emissive=0.45, layer="World_BG")

    # FG framing stool silhouette bottom-right
    add_beveled_box("FG_Stool", (0.85, -1.85, 0.24), (0.55, 0.55, 0.48), wood_mat, rot=(0, 0, math.radians(18)), bevel=0.03, layer="World_FG")

    # 2. Overhead Practical Edison Bulb + Dramatic Conical Volumetric God-Ray + Cool Teal Rim
    cord_mat = pbr_mat("LampCord", color=(0.06, 0.05, 0.05), roughness=0.7)
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.014, depth=1.6, location=(0.0, 0.0, 3.45))
    cord = bpy.context.active_object
    cord.name = "EdisonCord"
    cord.data.materials.append(cord_mat)
    link_to(cord, "Lights_FX")

    add_practical_lamp("EdisonBulb", (0.0, -0.05, 2.62), color=(1.0, 0.76, 0.42), energy=520.0, kind="SPOT", target=(0.0, 0.0, 0.45), spot_deg=54.0, radius=0.14, visible_bulb=True, cast_shadow=True)
    add_practical_lamp("EdisonFrontSoft", (-0.6, -1.9, 1.65), color=(1.0, 0.82, 0.56), energy=75.0, kind="AREA", target=(0.0, 0.0, 1.05), radius=0.35, visible_bulb=False, cast_shadow=False)
    add_practical_lamp("StudioTealRim", (1.65, 1.25, 1.95), color=(0.32, 0.74, 0.92), energy=190.0, kind="SPOT", target=(0.0, 0.0, 1.05), spot_deg=58.0, radius=0.25, visible_bulb=False, cast_shadow=False)
    add_god_ray_cone("EdisonGodRay", (0.0, -0.05, 2.58), (0.0, 0.0, 0.02), radius_top=0.12, radius_bottom=1.78, color=(1.0, 0.78, 0.46), opacity=0.20, dust_count=34, seed=22)

    # 3. Hero Layered Felt Puppet animated with explain -> excited poses + lip sync
    spec, local_words = _load_cast_and_words(project_dir, 4.0, 8.0)
    puppet = build_felt_puppet(spec, location=(0.0, 0.0, 0.016), rot_z_deg=-4.0)
    apply_pose(puppet, "explain", frame=1, dur=8, anticipation=False, overshoot=True)
    gaze(puppet, -0.008, 0.004, frame=1)
    blink(puppet, frame=32)
    apply_pose(puppet, "curious", frame=52, dur=10, anticipation=True, overshoot=True)
    gaze(puppet, 0.010, 0.006, frame=56)
    apply_pose(puppet, "excited", frame=90, dur=12, anticipation=True, overshoot=True)
    blink(puppet, frame=108)
    lip_sync_words(puppet, local_words, fps=30)

    # 4. Studio Camera: smooth gentle orbit + push inside volumetric cone
    cam, tgt = create_studio_camera("Shot2Cam", vfov_deg=44.0, fstop=2.4)
    animate_camera_move(
        cam, tgt, f_start=1, f_end=124,
        loc_start=(-0.62, -3.35, 1.28),
        loc_end=(0.42, -2.75, 1.16),
        tgt_start=(0.0, 0.0, 1.06),
        tgt_end=(0.0, 0.0, 1.04),
        vfov_start=45.0, vfov_end=40.0, fstop=2.4, handheld_amp=0.016, seed=2,
    )
    return sc


def _build_shot3_golden_sunset(project_dir: Path, quality_tier: str, use_cycles: bool):
    from camera_rig import create_studio_camera, animate_camera_move

    sc = init_studio_scene(
        quality_tier=quality_tier,
        use_cycles=use_cycles,
        mood_name="historical_multi_time",
        dialect="dialect_a",
    )
    # 1. Warm stone terrace parapet overlooking sunset valley & distant storybook castle spire
    stone_mat = pbr_mat("SunsetStone", color=(0.56, 0.45, 0.37), roughness=0.76, noise_scale=7.0, bump_strength=0.18)
    add_ground("TerraceFloor", size=(10.0, 6.0), z=0.0, mat=stone_mat)
    add_beveled_box("ParapetWall", (0.0, 2.25, 0.52), (8.0, 0.42, 1.04), stone_mat, bevel=0.03)
    for px in (-2.4, -0.95, 0.95, 2.4):
        add_beveled_box(f"Crenel_{px}", (px, 2.25, 1.20), (0.68, 0.48, 0.36), stone_mat, bevel=0.025)

    # Distant backlit rolling hills & fairytale silhouette tower
    hill_mat = pbr_mat("SunsetHill", color=(0.24, 0.16, 0.28), roughness=0.92)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0, location=(-3.5, 22.0, -3.8))
    h1 = bpy.context.active_object
    h1.scale = (14.0, 6.0, 6.2)
    h1.data.materials.append(hill_mat)
    link_to(h1, "World_BG")

    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1.0, location=(5.2, 26.0, -4.5))
    h2 = bpy.context.active_object
    h2.scale = (16.0, 7.0, 7.2)
    h2.data.materials.append(pbr_mat("SunsetHillFar", color=(0.32, 0.21, 0.34), roughness=0.94))
    link_to(h2, "World_BG")

    # Distant castle tower silhouette catching golden horizon bloom
    tower_mat = pbr_mat("DistantCastle", color=(0.30, 0.21, 0.33), roughness=0.88)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.85, depth=4.6, location=(2.6, 21.0, 2.8))
    tw = bpy.context.active_object
    tw.data.materials.append(tower_mat)
    link_to(tw, "World_BG")
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=1.15, radius2=0.02, depth=2.2, location=(2.6, 21.0, 6.2))
    sp = bpy.context.active_object
    sp.data.materials.append(pbr_mat("CastleRoof", color=(0.56, 0.25, 0.28), roughness=0.75))
    link_to(sp, "World_BG")

    # Radiant low golden sun disc + sweeping diagonal golden god-ray
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=2.6, location=(-1.2, 34.0, 4.8))
    sun_disc = bpy.context.active_object
    sun_disc.name = "GoldenSunDisc"
    sun_disc.data.materials.append(pbr_mat("SunDiscMat", color=(1.0, 0.85, 0.54), emission=(1.0, 0.78, 0.42), emission_strength=14.0))
    link_to(sun_disc, "Lights_FX")

    add_god_ray_cone("SunsetShaft", (-1.8, 12.0, 5.2), (0.65, -0.5, 0.2), radius_top=1.1, radius_bottom=3.1, color=(1.0, 0.74, 0.38), opacity=0.14, dust_count=30, seed=33)

    # Cozy brass lantern resting on parapet beside puppet + FG overhanging foliage branch
    add_practical_lamp("ParapetLantern", (0.78, 2.05, 1.24), color=(1.0, 0.68, 0.26), energy=180.0, kind="POINT", radius=0.14, visible_bulb=True, cast_shadow=False)
    add_practical_lamp("SunsetKeyFill", (-1.2, -2.6, 1.9), color=(1.0, 0.84, 0.66), energy=145.0, kind="AREA", target=(0.0, 0.0, 1.05), radius=0.5, visible_bulb=False, cast_shadow=False)
    add_practical_lamp("SunsetGoldenRim", (-1.1, 2.4, 2.4), color=(1.0, 0.66, 0.28), energy=360.0, kind="SPOT", target=(0.0, 0.0, 1.05), spot_deg=60.0, radius=0.28, visible_bulb=False, cast_shadow=True)

    leaf_mat = pbr_mat("FG_Foliage", color=(0.14, 0.20, 0.16), roughness=0.82)
    add_beveled_box("FG_Branch", (-0.95, -1.65, 2.15), (1.35, 0.14, 0.14), pbr_mat("BranchWood", color=(0.16, 0.10, 0.09), roughness=0.85), rot=(0, math.radians(-18), math.radians(-12)), bevel=0.02, layer="World_FG")
    for li, (lx, lz, lr) in enumerate(((-0.55, 1.98, 0.22), (-0.85, 2.12, 0.26), (-0.30, 2.08, 0.18))):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=lr, location=(lx, -1.62, lz))
        lf = bpy.context.active_object
        lf.name = f"FG_Leaf_{li}"
        lf.scale = (1.3, 0.45, 0.85)
        lf.data.materials.append(leaf_mat)
        link_to(lf, "World_FG")

    # 2. Hero Layered Felt Puppet payoff beat: stillness -> joyful reveal -> wave settle
    spec, local_words = _load_cast_and_words(project_dir, 8.0, 12.0)
    puppet = build_felt_puppet(spec, location=(0.0, 0.35, 0.0), rot_z_deg=0.0)
    apply_pose(puppet, "neutral", frame=1, dur=6, anticipation=False, overshoot=False)
    blink(puppet, frame=16)
    apply_pose(puppet, "excited", frame=24, dur=12, anticipation=True, overshoot=True)
    gaze(puppet, 0.0, 0.004, frame=26)
    apply_pose(puppet, "explain", frame=72, dur=14, anticipation=True, overshoot=True)
    blink(puppet, frame=96)
    lip_sync_words(puppet, local_words, fps=30)

    # 3. Studio Camera: dramatic close-to-medium golden push-in catching cardstock rim glow
    cam, tgt = create_studio_camera("Shot3Cam", vfov_deg=38.0, fstop=2.2)
    animate_camera_move(
        cam, tgt, f_start=1, f_end=120,
        loc_start=(0.24, -2.85, 1.18),
        loc_end=(-0.06, -2.05, 1.12),
        tgt_start=(0.0, 0.35, 1.06),
        tgt_end=(0.0, 0.35, 1.12),
        vfov_start=40.0, vfov_end=35.0, fstop=2.2, handheld_amp=0.014, seed=3,
    )
    return sc


def build_shot(shot_id: str, project_dir: Path, quality_tier: str = "studio", use_cycles: bool = False):
    if shot_id == "shot1_neon_alley":
        return _build_shot1_neon_alley(project_dir, quality_tier, use_cycles)
    if shot_id == "shot2_edison_studio":
        return _build_shot2_edison_studio(project_dir, quality_tier, use_cycles)
    if shot_id == "shot3_golden_sunset":
        return _build_shot3_golden_sunset(project_dir, quality_tier, use_cycles)
    raise ValueError(f"Unknown shot_id: {shot_id}")
