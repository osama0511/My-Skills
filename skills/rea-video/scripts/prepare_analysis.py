#!/usr/bin/env python3
"""One-command prep pipeline for Viral Video Reverse-Engineering:
  1) Downloads URL via yt-dlp (or stages local video) -> analyses/<ts>_<slug>/source.mp4 + source_meta.json
  2) Extracts 0-5s Hook contact sheet & clip         -> hook/hook_strip.jpg + hook/hook_clip.mp4
  3) Runs rea-video decompose + review scaffolding   -> rea/VIDEO.md, rea/video/*, rea/shots/*, rea/stems/*, rea/report.html

Prints a compact JSON manifest with all file paths for the Antigravity agent to inspect and
synthesize into VIRAL_SCRIPT.md.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path


def _has_yt_api_key(project_root: Path) -> bool:
    if os.environ.get("YOUTUBE_API_KEY"):
        return True
    env_file = project_root / "ytb-research-skills" / "tools" / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.strip().startswith("YOUTUBE_API_KEY=") and line.split("=", 1)[1].strip():
                return True
    return False


def _enrich_youtube_context(py: str, project_root: Path, source_url: str, out_dir: Path) -> Path | None:
    """When source is a YouTube URL and YOUTUBE_API_KEY is available, fetch outlier score, VPH & top comments."""
    if not re.search(r"(youtube\.com|youtu\.be)", source_url, re.IGNORECASE):
        return None
    yt_script = project_root / "ytb-research-skills" / "tools" / "yt.py"
    if not yt_script.is_file() or not _has_yt_api_key(project_root):
        return None
    env = os.environ.copy()
    env["PYTHONIOENCODING"] = "utf-8"
    ctx: dict = {"source_url": source_url}
    try:
        v_res = subprocess.run([py, str(yt_script), "video", source_url, "--json"],
                               capture_output=True, text=True, encoding="utf-8", errors="replace", env=env, timeout=30)
        if v_res.returncode == 0 and v_res.stdout.strip():
            vlist = json.loads(v_res.stdout)
            if vlist:
                v = vlist[0]
                ctx["video"] = v
                pub = v.get("published")
                if pub and v.get("views") is not None:
                    pub_dt = dt.datetime.fromisoformat(pub.replace("Z", "+00:00"))
                    hours = max(1.0, (dt.datetime.now(dt.timezone.utc) - pub_dt).total_seconds() / 3600.0)
                    ctx["views_per_hour"] = round(v["views"] / hours, 1)
                ch_id = v.get("channelId")
                if ch_id:
                    c_res = subprocess.run([py, str(yt_script), "channel", ch_id, "--days", "120", "--json"],
                                           capture_output=True, text=True, encoding="utf-8", errors="replace", env=env, timeout=45)
                    if c_res.returncode == 0 and c_res.stdout.strip():
                        ch = json.loads(c_res.stdout)
                        med = ch.get("median_views_in_window") or 0
                        ctx["channel_subs"] = ch.get("subs")
                        ctx["channel_median_120d"] = med
                        if med > 0 and v.get("views") is not None:
                            ctx["outlier_score_x"] = round(v["views"] / med, 2)
        cm_res = subprocess.run([py, str(yt_script), "comments", source_url, "--max", "25", "--json"],
                                capture_output=True, text=True, encoding="utf-8", errors="replace", env=env, timeout=30)
        if cm_res.returncode == 0 and cm_res.stdout.strip():
            ctx["top_comments"] = json.loads(cm_res.stdout)
    except Exception as exc:  # noqa: BLE001
        ctx["warning"] = f"YouTube enrichment partial/skipped: {exc}"
    if len(ctx) <= 1:
        return None
    dest = out_dir / "source_yt_context.json"
    dest.write_text(json.dumps(ctx, ensure_ascii=False, indent=2), encoding="utf-8")
    return dest


def _venv_python(project_root: Path) -> str:
    for py in (
        project_root / ".venv" / "Scripts" / "python.exe",
        project_root / ".venv" / "bin" / "python",
        project_root / "rea-video" / ".venv" / "Scripts" / "python.exe",
        project_root / "rea-video" / ".venv" / "bin" / "python",
    ):
        if py.is_file():
            return str(py)
    return sys.executable


def _rea_video_exe(project_root: Path) -> str:
    for exe in (
        project_root / ".venv" / "Scripts" / "rea-video.exe",
        project_root / ".venv" / "bin" / "rea-video",
        project_root / "rea-video" / ".venv" / "Scripts" / "rea-video.exe",
        project_root / "rea-video" / ".venv" / "bin" / "rea-video",
    ):
        if exe.is_file():
            return str(exe)
    found = shutil.which("rea-video")
    if found:
        return found
    raise FileNotFoundError("rea-video CLI not found. Install via: pip install git+https://github.com/JuneYaooo/rea-video.git")


def _run_json_script(py: str, script: Path, args: list[str]) -> dict:
    env = os.environ.copy()
    env["PYTHONIOENCODING"] = "utf-8"
    res = subprocess.run([py, str(script), *args], capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    if res.returncode != 0:
        raise RuntimeError(f"{script.name} failed (exit {res.returncode}):\n{res.stderr or res.stdout}")
    return json.loads(res.stdout)


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="Download/stage video, extract Hook assets, and run rea-video decompose.")
    parser.add_argument("source", help="Video URL or local file path")
    parser.add_argument("-o", "--out-dir", help="Custom output directory")
    parser.add_argument("--name", help="Custom slug name for the analysis folder")
    parser.add_argument("--lang", choices=["en", "zh"], default="en", help="rea-video report language (default: en)")
    parser.add_argument("--ocr-lang", choices=["zh", "en", "ja", "ko"], default="", help="Optional OCR language hint")
    parser.add_argument("--no-asr", action="store_true", help="Skip SenseVoice ASR (recommended for Arabic-only speech)")
    parser.add_argument("--no-packaging", action="store_true", help="Skip packaging/OCR layer for faster run")
    parser.add_argument("--vlm", action="store_true", help="Enable rea-video VLM pass (requires GEMINI_API_KEY / REA_VLM_* or --agy-vlm)")
    parser.add_argument("--agy-vlm", action="store_true", help="Use Antigravity CLI (REA_VLM_READER=agy) as VLM backend")
    parser.add_argument("--env-file", default="", help="Optional .env file for VLM credentials")
    parser.add_argument("--cookies-from-browser", default="", help="Browser cookies for yt-dlp (chrome, edge, firefox)")
    parser.add_argument("--hook-seconds", type=float, default=5.0, help="Hook window duration in seconds (default: 5.0)")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    scripts_dir = Path(__file__).resolve().parent
    py = _venv_python(project_root)
    rea_exe = _rea_video_exe(project_root)

    # Step 1: Download or stage video
    dl_args = [args.source]
    if args.out_dir:
        dl_args += ["-o", args.out_dir]
    if args.name:
        dl_args += ["--name", args.name]
    if args.cookies_from_browser:
        dl_args += ["--cookies-from-browser", args.cookies_from_browser]

    dl_info = _run_json_script(py, scripts_dir / "download_video.py", dl_args)
    out_dir = Path(dl_info["out_dir"])
    video_path = Path(dl_info["video_path"])

    # Step 1b: Optional YouTube Data API enrichment (outlier score, VPH, top comments)
    yt_ctx_path = _enrich_youtube_context(py, project_root, args.source, out_dir)

    # Step 2: Extract high-res Hook frames & clip
    hook_info = _run_json_script(
        py,
        scripts_dir / "extract_hook.py",
        [str(video_path), "-o", str(out_dir), "--seconds", str(args.hook_seconds)],
    )

    # Step 3: Run rea-video decompose
    rea_dir = out_dir / "rea"
    env = os.environ.copy()
    env["PYTHONIOENCODING"] = "utf-8"
    if args.agy_vlm:
        env["REA_VLM_READER"] = "agy"

    rea_cmd = [rea_exe]
    if args.env_file:
        rea_cmd += ["--env-file", args.env_file]
    rea_cmd += ["--lang", args.lang, "decompose", str(video_path), "-o", str(rea_dir)]
    if args.vlm or args.agy_vlm:
        rea_cmd.append("--vlm")
    if args.ocr_lang:
        rea_cmd += ["--ocr-lang", args.ocr_lang]
    if args.no_asr:
        rea_cmd.append("--no-asr")
    if args.no_packaging:
        rea_cmd.append("--no-packaging")

    decomp = subprocess.run(rea_cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    if decomp.returncode != 0:
        print(json.dumps({
            "status": "error",
            "stage": "rea-video decompose",
            "out_dir": str(out_dir),
            "stderr": (decomp.stderr or decomp.stdout)[-2000:],
        }, ensure_ascii=False, indent=2), file=sys.stderr)
        return decomp.returncode

    # Step 4: Generate review task files for multimodal agent visual review
    subprocess.run([rea_exe, "--lang", args.lang, "review", str(rea_dir)],
                   capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)

    # Step 5: Capture compact summary
    summary_res = subprocess.run(
        [rea_exe, "--lang", args.lang, "summary", str(rea_dir / "breakdown.json")],
        capture_output=True, text=True, encoding="utf-8", errors="replace", env=env,
    )
    summary_path = out_dir / "rea_summary.txt"
    summary_path.write_text(summary_res.stdout or "", encoding="utf-8")

    manifest = {
        "status": "ok",
        "out_dir": str(out_dir),
        "video_path": str(video_path),
        "source_meta": str(out_dir / "source_meta.json"),
        "source_yt_context": str(yt_ctx_path) if yt_ctx_path else None,
        "platform_subtitles": dl_info.get("subtitles", []),
        "hook_strip": hook_info.get("hook_strip"),
        "hook_clip": hook_info.get("hook_clip"),
        "rea_dir": str(rea_dir),
        "rea_video_md": str(rea_dir / "VIDEO.md"),
        "rea_timeline_md": str(rea_dir / "video" / "timeline.md"),
        "rea_look_md": str(rea_dir / "video" / "look.md") if (rea_dir / "video" / "look.md").is_file() else None,
        "rea_sound_md": str(rea_dir / "video" / "sound.md") if (rea_dir / "video" / "sound.md").is_file() else None,
        "rea_packaging_md": str(rea_dir / "video" / "packaging.md") if (rea_dir / "video" / "packaging.md").is_file() else None,
        "rea_rhythm_md": str(rea_dir / "video" / "rhythm.md") if (rea_dir / "video" / "rhythm.md").is_file() else None,
        "rea_content_md": str(rea_dir / "video" / "content.md") if (rea_dir / "video" / "content.md").is_file() else None,
        "rea_storyboard": str(rea_dir / "storyboard.jpg") if (rea_dir / "storyboard.jpg").is_file() else None,
        "rea_audio_png": str(rea_dir / "audio.png") if (rea_dir / "audio.png").is_file() else None,
        "vocals_wav": str(rea_dir / "stems" / "vocals.wav") if (rea_dir / "stems" / "vocals.wav").is_file() else None,
        "music_wav": str(rea_dir / "stems" / "music.wav") if (rea_dir / "stems" / "music.wav").is_file() else None,
        "effects_wav": str(rea_dir / "stems" / "effects.wav") if (rea_dir / "stems" / "effects.wav").is_file() else None,
        "rea_report_html": str(rea_dir / "report.html") if (rea_dir / "report.html").is_file() else None,
        "rea_summary_txt": str(summary_path),
        "target_style_blueprint_md": str(out_dir / "STYLE_BLUEPRINT.md"),
        "target_script_blueprint_md": str(out_dir / "SCRIPT_BLUEPRINT.md"),
        "target_viral_script_md": str(out_dir / "VIRAL_SCRIPT.md"),
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
