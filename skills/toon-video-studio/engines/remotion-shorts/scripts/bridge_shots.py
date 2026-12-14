# Writes shots.json (shot frame ranges, crossfade windows, flash) from story.ts for scripts/short_qa.py.
# Usage: python scripts/bridge_shots.py [src/videos/<name>/story.ts] [out/<name>/shots.json]
import json
import re
import sys
from pathlib import Path

story_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("src/videos/bridge/story.ts")
out_path = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("out/bridge/shots.json")
src = story_path.read_text(encoding="utf-8")
total_m = re.search(r"TOTAL = (\d+)", src)
total = int(total_m.group(1)) if total_m else 0
shots = [
    {"id": int(i), "a": int(a), "b": int(b) if b != "TOTAL" else total}
    for i, a, b in re.findall(r"\{ id: (\d+), a: (\d+), b: (\w+),", src)
]
xf_m = re.search(r"XFADE[^=]*= \{([^}]*)\}", src)
xf = {int(k): int(v) for k, v in re.findall(r"(\d+): (\d+)", xf_m.group(1))} if xf_m else {}
flash_m = re.search(r"FLASH_AT = (\d+)", src)
flash = int(flash_m.group(1)) if flash_m else None
xfade = [[s["a"] - xf[s["id"]] // 2, s["a"] + xf[s["id"]] // 2] for s in shots if s["id"] in xf]
cuts = [[int(f), int(f)] for f in re.findall(r"\{ f: (\d+), cut: true", src)]
consts = {k: float(v) for k, v in re.findall(r"(SNAP|DROP0|DROP1) = ([\d.]+)", src)}
kicks = []
m = re.search(r"const KICKS[^=]*= \[(.*?)\];", src)
if m:
    for t0, _ in re.findall(r"\[([\w.]+), ([\d.]+)\]", m.group(1)):
        f0 = round((consts[t0] if t0 in consts else float(t0)) * 30)
        kicks.append([f0, f0 + 8])
payload = {"shots": shots, "xfade": xfade, "planned": cuts + kicks}
if flash is not None:
    payload["flash"] = [flash, flash + 4]
out_path.parent.mkdir(parents=True, exist_ok=True)
out_path.write_text(json.dumps(payload, indent=1), encoding="utf-8")
print(len(shots), "shots", xfade, flash, "cuts", [c[0] for c in cuts], "kicks", kicks, "->", out_path)
