"""gpu_probe.py: headless Blender script that detects version, EEVEE enum, and Cycles ONEAPI backend.
Run inside Blender:
    blender -b --factory-startup --python gpu_probe.py
Outputs a single JSON line prefixed with GPU_PROBE_JSON: for reliable parsing.
"""
import json
import os
import sys
import bpy


def probe():
    sc = bpy.context.scene
    engine_items = [it.identifier for it in sc.render.bl_rna.properties["engine"].enum_items]
    if "BLENDER_EEVEE" in engine_items:
        eevee_engine = "BLENDER_EEVEE"
    elif "BLENDER_EEVEE_NEXT" in engine_items:
        eevee_engine = "BLENDER_EEVEE_NEXT"
    else:
        eevee_engine = engine_items[0] if engine_items else "BLENDER_EEVEE"

    cycles_backend = "CPU"
    cycles_devices = []
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for candidate in ("ONEAPI", "OPTIX", "CUDA", "HIP", "METAL"):
            try:
                prefs.compute_device_type = candidate
                prefs.get_devices()
                gpu_devs = [d for d in prefs.devices if d.type == candidate]
                if gpu_devs:
                    cycles_backend = candidate
                    cycles_devices = [d.name for d in gpu_devs]
                    break
            except Exception:
                continue
    except Exception:
        pass

    result = {
        "version": list(bpy.app.version),
        "version_string": bpy.app.version_string,
        "eevee_engine": eevee_engine,
        "cycles_backend": cycles_backend,
        "cycles_devices": cycles_devices,
    }
    print("GPU_PROBE_JSON:" + json.dumps(result), flush=True)


if __name__ == "__main__":
    probe()
    sys.stdout.flush()
    os._exit(0)
