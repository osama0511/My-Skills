#!/usr/bin/env python3
"""Extract high-resolution Hook inspection assets from a video (first 0.0s - 5.0s by default):
  - hook_strip.jpg : Labeled frame-by-frame contact sheet every 0.5s for micro-analyzing the Hook
  - hook_clip.mp4  : Standalone 5s clip with audio for direct multimodal watching/listening
"""
from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


def _duration(video: Path) -> float:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        return 5.0
    res = subprocess.run(
        [ffprobe, "-v", "error", "-show_entries", "format=duration",
         "-of", "default=noprint_wrappers=1:nokey=1", str(video)],
        capture_output=True, text=True,
    )
    try:
        return max(0.5, float(res.stdout.strip()))
    except ValueError:
        return 5.0


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Extract timestamped Hook strip and 5s clip.")
    parser.add_argument("video", help="Input video file")
    parser.add_argument("-o", "--out-dir", required=True, help="Output directory")
    parser.add_argument("--seconds", type=float, default=5.0, help="Hook window duration in seconds (default: 5.0)")
    parser.add_argument("--step", type=float, default=0.5, help="Seconds between hook frames (default: 0.5)")
    args = parser.parse_args()

    video = Path(args.video).resolve()
    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    hook_dir = out_dir / "hook"
    hook_dir.mkdir(exist_ok=True)

    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        print(json.dumps({"error": "ffmpeg not found on PATH"}), file=sys.stderr)
        return 1

    dur = min(args.seconds, _duration(video))
    times: list[float] = []
    t = 0.0
    while t <= dur + 1e-6:
        times.append(round(min(t, max(0.0, dur - 0.05)), 2))
        t += args.step
    # Deduplicate trailing clamped timestamp
    dedup_times: list[float] = []
    for x in times:
        if not dedup_times or abs(x - dedup_times[-1]) > 0.04:
            dedup_times.append(x)

    # 1. Cut hook clip with audio
    hook_clip = hook_dir / "hook_clip.mp4"
    subprocess.run(
        [ffmpeg, "-y", "-v", "error", "-i", str(video), "-t", f"{dur:.2f}",
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
         "-c:a", "aac", "-b:a", "128k", str(hook_clip)],
        check=False,
    )

    # 2. Extract individual frames and compose labeled contact sheet
    tiles: list[tuple[float, Image.Image]] = []
    for idx, sec in enumerate(dedup_times):
        frame_file = hook_dir / f"hook_{idx:02d}_{sec:.2f}s.jpg"
        subprocess.run(
            [ffmpeg, "-y", "-v", "error", "-ss", f"{sec:.3f}", "-i", str(video),
             "-frames:v", "1", "-q:v", "3", str(frame_file)],
            check=False,
        )
        if frame_file.is_file():
            with Image.open(frame_file) as im:
                im = im.convert("RGB")
                # Resize keeping aspect ratio to max height 420px for crisp readability
                scale = min(420 / max(1, im.height), 420 / max(1, im.width))
                nw, nh = max(1, int(im.width * scale)), max(1, int(im.height * scale))
                tiles.append((sec, im.resize((nw, nh), Image.Resampling.LANCZOS)))
            frame_file.unlink(missing_ok=True)

    strip_path = hook_dir / "hook_strip.jpg"
    if tiles:
        tw, th = tiles[0][1].size
        cols = min(6, len(tiles)) if tw < th else min(4, len(tiles))
        rows = math.ceil(len(tiles) / cols)
        pad = 10
        header_h = 28
        canvas = Image.new("RGB", (cols * (tw + pad) + pad, rows * (th + header_h + pad) + pad), (18, 18, 22))
        draw = ImageDraw.Draw(canvas)
        font = ImageFont.load_default()
        for i, (sec, tile) in enumerate(tiles):
            r, c = divmod(i, cols)
            x = pad + c * (tw + pad)
            y = pad + r * (th + header_h + pad)
            draw.rectangle([x, y, x + tw, y + header_h], fill=(32, 34, 42))
            label = f"t = {sec:04.2f}s  (Frame {i + 1})"
            draw.text((x + 8, y + 7), label, fill=(255, 220, 90) if sec <= 3.0 else (230, 235, 245), font=font)
            canvas.paste(tile, (x, y + header_h))
        canvas.save(strip_path, quality=90)

    print(json.dumps({
        "status": "ok",
        "hook_duration_s": round(dur, 2),
        "frames_count": len(tiles),
        "hook_strip": str(strip_path) if strip_path.is_file() else None,
        "hook_clip": str(hook_clip) if hook_clip.is_file() else None,
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
