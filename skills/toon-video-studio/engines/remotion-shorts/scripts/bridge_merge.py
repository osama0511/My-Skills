# Merge look sandboxes back into the main video folder, by owned files.
# Backs up main first (backup/<video>_<time>/), copies each sandbox's owned files.
# Usage: python scripts/bridge_merge.py [cam,world,mat,char,post] [video_name]
import filecmp
import os
import shutil
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO = sys.argv[2] if len(sys.argv) > 2 else "bridge"
MAIN = ROOT / "src" / "videos" / VIDEO
OWN = {
    "cam": ["story.ts"],
    "world": ["world.ts", "lights.ts", "shade.ts", "grade.ts"],
    "mat": ["paint.ts", "build.ts"],
    "char": ["toon.ts", "cast.ts", "cardshade.ts"],
    "post": ["ink.ts", "Bridge.tsx", "lensblur.ts"],
}
which = sys.argv[1].split(",") if len(sys.argv) > 1 and sys.argv[1] else list(OWN)
bak = ROOT / "backup" / time.strftime(f"{VIDEO}_%Y%m%d_%H%M%S")
bak.parent.mkdir(parents=True, exist_ok=True)
shutil.copytree(MAIN, bak)
print("backup ->", bak)
for box in which:
    src = ROOT / "src" / "videos" / f"{VIDEO}_{box}"
    for f in OWN[box]:
        a, b = src / f, MAIN / f
        if not a.exists():
            print(f"  {box}: {f} not in sandbox (skipped)")
            continue
        if b.exists() and filecmp.cmp(a, b, shallow=False):
            print(f"  {box}: {f} unchanged")
            continue
        shutil.copy2(a, b)
        print(f"  {box}: {f} -> main")
