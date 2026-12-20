"""render_shots.py: Headless Blender 5.x shot runner with resume-safe frame sequences,
4-frame micro-dissolve tail padding, all-intra FFmpeg MP4 export, timeline.json & shots_qa.json.

Run inside Blender:
    blender -b --factory-startup --python render_shots.py -- <project_dir> [--stills auto|t1,t2] [--shot <id>] [--preview] [--cycles-hero] [--save]
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import time
import traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import bpy


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if not argv:
        print(__doc__)
        sys.exit(2)
    project_dir = Path(argv[0]).resolve()
    opts = {
        "project_dir": project_dir,
        "stills": None,
        "shot": None,
        "preview": "--preview" in argv,
        "cycles_hero": "--cycles-hero" in argv,
        "save": "--save" in argv,
        "lang": "ar",
    }
    for k in ("--stills", "--shot", "--lang"):
        if k in argv:
            idx = argv.index(k)
            if idx + 1 < len(argv):
                opts[k.lstrip("-")] = argv[idx + 1]
    return opts


def load_scene_module(scene_py: Path):
    spec = importlib.util.spec_from_file_location("studio_v2_project_scene", str(scene_py))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def encode_all_intra_mp4(frames_dir: Path, out_mp4: Path, fps: int = 30, start_frame: int = 1):
    """Encode PNG frame sequence into all-intra (-g 1) CRF 14 yuv420p MP4 for instant Remotion seek."""
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("ffmpeg not found on PATH")
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    pattern = str(frames_dir / "%04d.png")
    cmd = [
        ffmpeg, "-y",
        "-framerate", str(fps),
        "-start_number", str(start_frame),
        "-i", pattern,
        "-c:v", "libx264",
        "-crf", "14",
        "-g", "1",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"FFmpeg encode failed for {out_mp4}:\n{r.stderr[-800:]}")
    return out_mp4


def write_timeline_and_qa(project_dir: Path, manifest: dict, lang: str = "ar"):
    fps = int(manifest.get("fps", 30))
    shots = manifest["shots"]
    total_s = max(float(s["end_s"]) for s in shots) if shots else 0.0

    ed_public = project_dir / "editorial" / "public"
    ed_public.mkdir(parents=True, exist_ok=True)

    timeline = {
        "fps": fps,
        "width": int(manifest.get("width", 1080)),
        "height": int(manifest.get("height", 1920)),
        "duration_s": round(total_s, 3),
        "lang": manifest.get("lang", lang),
        "shots": [
            {
                "id": s["id"],
                "clip_path": f"shots/{s['id']}.mp4",
                "start_s": float(s["start_s"]),
                "end_s": float(s["end_s"]),
                "tail_pad_f": int(s.get("tail_pad_f", 0)),
                "mood": s.get("mood", "night_neon_wet_street"),
                "transition_in": s.get("transition_in", {"kind": "cut", "axis": "x", "dir": "left", "dur_f": 0}),
                "camera_vector": s.get("camera_vector", {"axis": "z", "dir": "push"}),
            }
            for s in shots
        ],
        "inserts": manifest.get("inserts", []),
        "captions_path": manifest.get("captions_path", "words.json"),
        "audio_mix_path": manifest.get("audio_mix_path", "audio/mix.wav"),
    }

    tl_path = ed_public / "timeline.json"
    tl_path.write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")

    # Emit short_qa.py-compatible shots_qa.json
    qa_shots = []
    xfades = []
    for idx, s in enumerate(shots, start=1):
        a = int(round(float(s["start_s"]) * fps))
        b = int(round(float(s["end_s"]) * fps))
        qa_shots.append({"id": idx, "a": a, "b": b})
        tr = s.get("transition_in", {})
        dur_f = int(tr.get("dur_f", 0))
        if tr.get("kind") in ("micro_dissolve", "cut_the_curve", "zoom_through", "inverse_zoom") and dur_f > 0 and a > 0:
            xfades.append([max(0, a - dur_f), a + dur_f])

    qa_path = project_dir / "shots_qa.json"
    qa_path.write_text(json.dumps({"shots": qa_shots, "xfade": xfades}, indent=2), encoding="utf-8")
    print(f"[render_shots] wrote {tl_path} and {qa_path}", flush=True)


def main():
    opts = parse_args()
    project_dir = opts["project_dir"]
    scene_py = project_dir / "scene.py"
    if not scene_py.is_file():
        raise FileNotFoundError(f"Missing scene.py in {project_dir}")

    mod = load_scene_module(scene_py)
    if not hasattr(mod, "get_manifest") or not hasattr(mod, "build_shot"):
        raise AttributeError("scene.py must define get_manifest(project_dir) and build_shot(shot_id, project_dir, quality_tier, use_cycles)")

    manifest = mod.get_manifest(project_dir)
    fps = int(manifest.get("fps", 30))
    shots = manifest["shots"]

    # Determine tail padding (4 frames) for any shot followed by a micro_dissolve
    for i, s in enumerate(shots):
        next_tr = shots[i + 1].get("transition_in", {}) if i + 1 < len(shots) else {}
        s["tail_pad_f"] = 4 if next_tr.get("kind") == "micro_dissolve" else 0

    write_timeline_and_qa(project_dir, manifest, lang=opts["lang"])

    quality_tier = "preview" if opts["preview"] else "studio"
    selected = [s for s in shots if not opts["shot"] or s["id"] == opts["shot"]]
    if not selected:
        raise ValueError(f"Shot '{opts['shot']}' not found in manifest.")

    stills_dir = project_dir / "stills"
    for s in selected:
        sid = s["id"]
        dur_f = max(1, int(round((float(s["end_s"]) - float(s["start_s"])) * fps)))
        total_f = dur_f + int(s.get("tail_pad_f", 0))
        use_cycles = bool(opts["cycles_hero"] and s.get("cycles_hero", False))

        t0 = time.time()
        print(f"[render_shots] Building shot '{sid}' ({total_f} frames, tier={quality_tier}, cycles={use_cycles})...", flush=True)
        sc = mod.build_shot(sid, project_dir, quality_tier=quality_tier, use_cycles=use_cycles)
        sc.frame_start = 1
        sc.frame_end = total_f
        sc.render.fps = fps

        if opts["save"]:
            blend_out = project_dir / "shots" / sid / f"{sid}.blend"
            blend_out.parent.mkdir(parents=True, exist_ok=True)
            bpy.ops.wm.save_as_mainfile(filepath=str(blend_out))

        if opts["stills"]:
            stills_dir.mkdir(parents=True, exist_ok=True)
            sc.render.use_overwrite = True
            if opts["stills"] == "auto":
                # Mid-shot hero frame
                frames_to_shot = [max(1, dur_f // 2)]
            else:
                frames_to_shot = [max(1, min(total_f, int(round(float(x) * fps)) + 1)) for x in opts["stills"].split(",")]
            for f in frames_to_shot:
                sc.frame_set(f)
                out_png = stills_dir / f"{sid}_f{f:04d}.png"
                sc.render.filepath = str(out_png)
                ts = time.time()
                bpy.ops.render.render(write_still=True)
                print(f"[render_shots] still {out_png.name} rendered in {time.time() - ts:.1f}s", flush=True)
        else:
            frames_dir = project_dir / "shots" / sid / "frames"
            frames_dir.mkdir(parents=True, exist_ok=True)
            sc.render.use_overwrite = False
            sc.render.filepath = str(frames_dir) + os.sep
            sc.render.use_file_extension = True
            bpy.ops.render.render(animation=True)
            out_mp4 = project_dir / "editorial" / "public" / "shots" / f"{sid}.mp4"
            encode_all_intra_mp4(frames_dir, out_mp4, fps=fps, start_frame=1)
            print(f"[render_shots] shot '{sid}' -> {out_mp4} ({total_f}f in {time.time() - t0:.1f}s)", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.stdout.flush()
        os._exit(2)
    sys.stdout.flush()
    os._exit(0)
