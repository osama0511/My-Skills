#!/usr/bin/env python3
"""Download a video from any supported URL (TikTok, Reels, YouTube/Shorts, X, etc.)
or stage a local video file into a structured analysis folder under analyses/.

Outputs:
  <out_dir>/source.mp4         Downloaded/staged video (H.264 MP4 preferred)
  <out_dir>/source_meta.json   Clean platform & engagement metadata for viral analysis
  <out_dir>/source_subs/       Platform subtitles/auto-captions (if available)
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


def _find_yt_dlp() -> str:
    root = Path(__file__).resolve().parent.parent
    for venv_exe in (
        root / ".venv" / "Scripts" / "yt-dlp.exe",
        root / ".venv" / "bin" / "yt-dlp",
        root / "rea-video" / ".venv" / "Scripts" / "yt-dlp.exe",
        root / "rea-video" / ".venv" / "bin" / "yt-dlp",
    ):
        if venv_exe.is_file():
            return str(venv_exe)
    found = shutil.which("yt-dlp")
    if found:
        return found
    raise FileNotFoundError("yt-dlp not found. Run install.ps1/install.sh or install yt-dlp in .venv.")


def _slugify(text: str, max_len: int = 42) -> str:
    cleaned = re.sub(r"[^\w\-]+", "_", text, flags=re.UNICODE).strip("_")
    cleaned = re.sub(r"_+", "_", cleaned)
    return (cleaned[:max_len].strip("_") or "video")


def _ffprobe_info(video: Path) -> dict:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return {}
    cmd = [
        ffprobe, "-v", "error", "-print_format", "json",
        "-show_format", "-show_streams", str(video),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        return {}
    try:
        data = json.loads(res.stdout)
    except ValueError:
        return {}
    vstream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    astream = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), {})
    fmt = data.get("format", {})
    w = vstream.get("width")
    h = vstream.get("height")
    fps_raw = vstream.get("avg_frame_rate") or vstream.get("r_frame_rate") or ""
    fps = None
    if "/" in fps_raw:
        num, den = fps_raw.split("/", 1)
        try:
            if float(den) > 0:
                fps = round(float(num) / float(den), 3)
        except ValueError:
            pass
    aspect = None
    if w and h:
        ratio = w / h
        if abs(ratio - 9 / 16) < 0.05:
            aspect = "9:16 (Vertical)"
        elif abs(ratio - 16 / 9) < 0.05:
            aspect = "16:9 (Horizontal)"
        elif abs(ratio - 1.0) < 0.05:
            aspect = "1:1 (Square)"
        elif abs(ratio - 4 / 5) < 0.05:
            aspect = "4:5 (Portrait)"
        else:
            aspect = f"{w}:{h}"
    return {
        "duration_s": round(float(fmt.get("duration", 0) or 0), 3),
        "width": w,
        "height": h,
        "aspect_ratio": aspect,
        "fps": fps,
        "video_codec": vstream.get("codec_name"),
        "audio_codec": astream.get("codec_name"),
        "has_audio": bool(astream),
        "file_size_mb": round(video.stat().st_size / (1024 * 1024), 2) if video.is_file() else None,
    }


def _extract_clean_meta(info: dict, source_url: str, video_path: Path, subs: list[str]) -> dict:
    probe = _ffprobe_info(video_path)
    meta = {
        "source_url": source_url,
        "platform": info.get("extractor_key") or info.get("extractor") or "local",
        "video_id": info.get("id"),
        "title": info.get("title") or info.get("fulltitle") or video_path.stem,
        "uploader": info.get("uploader") or info.get("channel") or info.get("creator"),
        "uploader_handle": info.get("uploader_id"),
        "upload_date": info.get("upload_date"),
        "description": info.get("description") or "",
        "tags": info.get("tags") or [],
        "categories": info.get("categories") or [],
        "engagement": {
            "view_count": info.get("view_count"),
            "like_count": info.get("like_count"),
            "comment_count": info.get("comment_count"),
            "repost_count": info.get("repost_count"),
        },
        "language": info.get("language"),
        "technical": probe,
        "platform_subtitles": subs,
        "downloaded_at": dt.datetime.now().isoformat(timespec="seconds"),
    }
    return meta


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if hasattr(sys.stderr, "reconfigure"):
        sys.stderr.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(description="Download a video URL or stage a local clip for viral breakdown.")
    parser.add_argument("source", help="Video URL (TikTok/Reels/YouTube/X/etc.) or local video file path")
    parser.add_argument("-o", "--out-dir", help="Output analysis directory (default: analyses/<timestamp>_<slug>)")
    parser.add_argument("--name", help="Optional custom slug/folder name")
    parser.add_argument("--cookies-from-browser", default="", help="Browser for cookies if login is needed (chrome, edge, firefox)")
    parser.add_argument("--no-subs", action="store_true", help="Skip downloading platform subtitles")
    args = parser.parse_args()

    project_root = Path(__file__).resolve().parent.parent
    analyses_root = project_root / "analyses"
    analyses_root.mkdir(parents=True, exist_ok=True)

    src = args.source.strip()
    is_url = bool(re.match(r"^https?://", src, re.IGNORECASE))
    ts = dt.datetime.now().strftime("%Y%m%d_%H%M%S")

    if not is_url:
        local_path = Path(src).expanduser().resolve()
        if not local_path.is_file():
            print(json.dumps({"error": f"Local file not found: {local_path}"}, ensure_ascii=False), file=sys.stderr)
            return 1
        slug = _slugify(args.name or local_path.stem)
        out_dir = Path(args.out_dir).resolve() if args.out_dir else (analyses_root / f"{ts}_{slug}")
        out_dir.mkdir(parents=True, exist_ok=True)
        dest_video = out_dir / f"source{local_path.suffix.lower() or '.mp4'}"
        if local_path != dest_video:
            shutil.copy2(local_path, dest_video)
        meta = _extract_clean_meta({}, str(local_path), dest_video, [])
        meta_path = out_dir / "source_meta.json"
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps({
            "status": "ok",
            "mode": "local",
            "out_dir": str(out_dir),
            "video_path": str(dest_video),
            "meta_path": str(meta_path),
            "subtitles": [],
            "technical": meta["technical"],
        }, ensure_ascii=False, indent=2))
        return 0

    yt_dlp = _find_yt_dlp()
    # Create a staging dir first if out_dir not specified so we can name it from platform+id/title
    if args.out_dir:
        out_dir = Path(args.out_dir).resolve()
        out_dir.mkdir(parents=True, exist_ok=True)
        auto_rename = False
    else:
        slug = _slugify(args.name) if args.name else "dl"
        out_dir = analyses_root / f"{ts}_{slug}"
        out_dir.mkdir(parents=True, exist_ok=True)
        auto_rename = not bool(args.name)

    subs_dir = out_dir / "source_subs"
    subs_dir.mkdir(exist_ok=True)

    cmd = [
        yt_dlp,
        "--no-playlist",
        "--no-warnings",
        "-S", "vcodec:h264,res,acodec:m4a",
        "-f", "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b",
        "--merge-output-format", "mp4",
        "--write-info-json",
        "-o", str(out_dir / "source.%(ext)s"),
    ]
    if not args.no_subs:
        cmd += [
            "--write-subs",
            "--write-auto-subs",
            "--sub-langs", "ar.*,ar,en.*,en",
            "--convert-subs", "srt",
            "-o", f"subtitle:{subs_dir / 'sub.%(ext)s'}",
        ]
    if args.cookies_from_browser:
        cmd += ["--cookies-from-browser", args.cookies_from_browser]
    cmd.append(src)

    env = os.environ.copy()
    env["PYTHONIOENCODING"] = "utf-8"
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    if res.returncode != 0:
        err_msg = (res.stderr or res.stdout or "").strip()
        print(json.dumps({
            "status": "error",
            "message": "yt-dlp failed to download the video.",
            "stderr": err_msg[-1500:],
            "hint": "If this platform requires login (Instagram/TikTok/X), retry with --cookies-from-browser chrome (or edge).",
        }, ensure_ascii=False, indent=2), file=sys.stderr)
        return res.returncode

    video_path = out_dir / "source.mp4"
    if not video_path.is_file():
        candidates = [p for p in out_dir.glob("source.*") if p.suffix.lower() in {".mp4", ".mkv", ".webm", ".mov"}]
        if not candidates:
            print(json.dumps({"status": "error", "message": "No video file produced by yt-dlp."}, ensure_ascii=False), file=sys.stderr)
            return 1
        video_path = candidates[0]

    info_json_path = out_dir / "source.info.json"
    info: dict = {}
    if info_json_path.is_file():
        try:
            info = json.loads(info_json_path.read_text(encoding="utf-8"))
        except ValueError:
            info = {}

    if auto_rename and info:
        plat = _slugify(str(info.get("extractor_key") or "video"), 16).lower()
        vid_part = _slugify(str(info.get("title") or info.get("id") or "clip"), 30)
        new_dir = analyses_root / f"{ts}_{plat}_{vid_part}"
        if not new_dir.exists():
            out_dir.rename(new_dir)
            out_dir = new_dir
            video_path = out_dir / video_path.name
            subs_dir = out_dir / "source_subs"
            info_json_path = out_dir / "source.info.json"

    subs = sorted(str(p.relative_to(out_dir)).replace("\\", "/") for p in subs_dir.glob("*") if p.is_file())
    meta = _extract_clean_meta(info, src, video_path, subs)
    meta_path = out_dir / "source_meta.json"
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # Remove bulky raw yt-dlp info.json after extracting clean metadata
    if info_json_path.is_file():
        info_json_path.unlink(missing_ok=True)

    print(json.dumps({
        "status": "ok",
        "mode": "url",
        "out_dir": str(out_dir),
        "video_path": str(video_path),
        "meta_path": str(meta_path),
        "platform": meta["platform"],
        "title": meta["title"],
        "uploader": meta["uploader"],
        "engagement": meta["engagement"],
        "subtitles": subs,
        "technical": meta["technical"],
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
