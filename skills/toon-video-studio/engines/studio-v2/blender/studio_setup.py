"""studio_setup.py: detect or install Blender 5.x, probe Intel Arc GPU, resolve fonts, write studio_config.json.

Usage:
    python studio_setup.py --check --out <project>/studio_config.json
    python studio_setup.py --install --out <project>/studio_config.json --init-fonts <project>/editorial/public/fonts
"""
import argparse
import glob
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tarfile
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ENGINE_ROOT = HERE.parent
SKILL_ROOT = ENGINE_ROOT.parent.parent
SKILLS_PARENT = SKILL_ROOT.parent
CACHE_DIR = Path.home() / ".cache" / "toon-studio-v2"
WIN = platform.system() == "Windows"


def log(*args):
    print("[studio-v2 setup]", *args, flush=True)


def blender_version_tuple(exe: str):
    try:
        r = subprocess.run(
            [exe, "-b", "--factory-startup", "--version"],
            capture_output=True,
            text=True,
            timeout=60,
        )
        m = re.search(r"Blender\s+(\d+)\.(\d+)(?:\.(\d+))?", r.stdout)
        if not m:
            return None
        return (int(m.group(1)), int(m.group(2)), int(m.group(3) or 0))
    except Exception:
        return None


def scan_blender_candidates():
    cands = []
    if os.environ.get("BLENDER"):
        cands.append(os.environ["BLENDER"])
    w = shutil.which("blender")
    if w:
        cands.append(w)

    pats = [
        str(CACHE_DIR / "blender" / "**" / ("blender.exe" if WIN else "blender")),
        str(Path.home() / ".cache" / "stickman-studio" / "blender" / "**" / ("blender.exe" if WIN else "blender")),
    ]
    if WIN:
        pats += [
            r"C:\Program Files\Blender Foundation\*\blender.exe",
            os.path.expandvars(r"%LOCALAPPDATA%\Programs\Blender Foundation\*\blender.exe"),
            r"C:\Program Files (x86)\Steam\steamapps\common\Blender\blender.exe",
        ]
    elif platform.system() == "Darwin":
        pats += ["/Applications/Blender*.app/Contents/MacOS/Blender"]
    else:
        pats += ["/usr/bin/blender", "/snap/bin/blender", os.path.expanduser("~/blender*/blender")]

    for pat in pats:
        cands.extend(sorted(glob.glob(pat, recursive=True), reverse=True))

    best = None
    best_ver = (0, 0, 0)
    seen = set()
    for c in cands:
        if not c or c in seen or not os.path.isfile(c):
            continue
        seen.add(c)
        ver = blender_version_tuple(c)
        if ver and ver >= (4, 2, 0) and ver > best_ver:
            best = c
            best_ver = ver
    return best, best_ver


def install_blender_windows_winget():
    wg = shutil.which("winget")
    if not wg:
        return None, (0, 0, 0)
    log("Installing Blender via winget (BlenderFoundation.Blender)...")
    cmd = [
        wg,
        "install",
        "--id",
        "BlenderFoundation.Blender",
        "-e",
        "--accept-source-agreements",
        "--accept-package-agreements",
        "--silent",
    ]
    r = subprocess.run(cmd, capture_output=False)
    if r.returncode != 0:
        log(f"winget exited with code {r.returncode}; falling back to portable download.")
        return None, (0, 0, 0)
    # Re-glob Program Files and LOCALAPPDATA explicitly because current process PATH does not refresh post-winget.
    return scan_blender_candidates()


def install_blender_portable():
    if platform.system() == "Darwin":
        raise RuntimeError("Install Blender 5.x from https://www.blender.org/download/ and re-run studio_setup.py.")
    rel_url = "https://download.blender.org/release/"
    log("Scanning release index:", rel_url)
    html = urllib.request.urlopen(rel_url, timeout=60).read().decode("utf-8", errors="ignore")
    dirs = sorted(
        set(re.findall(r'href="(Blender5\.\d+)/"', html)),
        key=lambda s: tuple(int(x) for x in re.findall(r"\d+", s)),
        reverse=True,
    )
    if not dirs:
        dirs = ["Blender5.3", "Blender5.2"]
    arch = "windows-x64.zip" if WIN else "linux-x64.tar.xz"
    chosen_url = None
    chosen_file = None
    for d in dirs:
        sub = f"{rel_url}{d}/"
        try:
            listing = urllib.request.urlopen(sub, timeout=60).read().decode("utf-8", errors="ignore")
        except Exception:
            continue
        files = sorted(
            set(re.findall(r'href="(blender-5\.\d+\.\d+-' + re.escape(arch) + r')"', listing)),
            key=lambda s: tuple(int(x) for x in re.findall(r"\d+", s)[:3]),
        )
        if files:
            chosen_file = files[-1]
            chosen_url = sub + chosen_file
            break
    if not chosen_url:
        raise RuntimeError("Could not locate a Blender 5.x portable archive on download.blender.org.")
    local = CACHE_DIR / "blender"
    local.mkdir(parents=True, exist_ok=True)
    dst = local / chosen_file
    if not dst.exists():
        log("Downloading portable Blender:", chosen_url)
        part = dst.with_suffix(dst.suffix + ".part")
        urllib.request.urlretrieve(chosen_url, str(part))
        os.replace(part, dst)
    log("Extracting portable Blender into", local)
    if str(dst).endswith(".zip"):
        with zipfile.ZipFile(dst) as zf:
            zf.extractall(local)
    else:
        with tarfile.open(dst) as tf:
            tf.extractall(local)
    return scan_blender_candidates()


def probe_gpu(blender_exe: str):
    probe_script = HERE / "gpu_probe.py"
    r = subprocess.run(
        [blender_exe, "-b", "--factory-startup", "--python", str(probe_script)],
        capture_output=True,
        text=True,
        timeout=120,
    )
    for line in (r.stdout + "\n" + r.stderr).splitlines():
        if line.startswith("GPU_PROBE_JSON:"):
            return json.loads(line.split("GPU_PROBE_JSON:", 1)[1])
    return {
        "version": list(blender_version_tuple(blender_exe) or (5, 0, 0)),
        "eevee_engine": "BLENDER_EEVEE",
        "cycles_backend": "CPU",
        "cycles_devices": [],
    }


def resolve_fonts(dest_dir: Path | None = None):
    ar_candidates = [
        SKILL_ROOT / "engines" / "remotion-shorts" / "public" / "fonts" / "ReadexPro.ttf",
    ]
    en_candidates = [
        SKILLS_PARENT / "style-short" / "kit" / "public" / "fonts" / "Inter-Black.ttf",
        SKILL_ROOT / "engines" / "blender-toon" / "assets" / "brand" / "fonts" / "Inter.ttf",
        SKILL_ROOT / "engines" / "blender-toon" / "assets" / "brand" / "fonts" / "ArchivoBlack-Regular.ttf",
    ]
    ar_font = next((str(p) for p in ar_candidates if p.is_file()), "")
    en_font = next((str(p) for p in en_candidates if p.is_file()), "")

    if dest_dir is not None:
        dest_dir.mkdir(parents=True, exist_ok=True)
        if ar_font:
            shutil.copy2(ar_font, dest_dir / "ReadexPro.ttf")
        if en_font:
            shutil.copy2(en_font, dest_dir / "Inter-Black.ttf")
    return {"arabic": ar_font, "english": en_font}


def resolve_python():
    venv_py = SKILL_ROOT / ".venv" / ("Scripts/python.exe" if WIN else "bin/python")
    if venv_py.is_file():
        return str(venv_py)
    global_venv = Path.home() / ".gemini" / "config" / "skills" / "toon-video-studio" / ".venv" / (
        "Scripts/python.exe" if WIN else "bin/python"
    )
    if global_venv.is_file():
        return str(global_venv)
    return sys.executable


def main():
    ap = argparse.ArgumentParser(description="Studio v2 Blender 5.x + Intel Arc bootstrap")
    ap.add_argument("--check", action="store_true", help="Detect existing tools without installing")
    ap.add_argument("--install", action="store_true", help="Install Blender 5.x if missing")
    ap.add_argument("--out", default="", help="Write resolved studio_config.json to this path")
    ap.add_argument("--init-fonts", default="", help="Copy ReadexPro.ttf and Inter-Black.ttf into this directory")
    args = ap.parse_args()

    blender_exe, ver = scan_blender_candidates()
    if not blender_exe and args.install:
        if WIN:
            blender_exe, ver = install_blender_windows_winget()
        if not blender_exe:
            blender_exe, ver = install_blender_portable()

    gpu_info = probe_gpu(blender_exe) if blender_exe else {
        "version": [],
        "eevee_engine": "BLENDER_EEVEE",
        "cycles_backend": "CPU",
        "cycles_devices": [],
    }
    fonts = resolve_fonts(Path(args.init_fonts) if args.init_fonts else None)

    cfg = {
        "blender": blender_exe or "",
        "blender_version": gpu_info.get("version", list(ver)),
        "eevee_engine": gpu_info.get("eevee_engine", "BLENDER_EEVEE"),
        "cycles_backend": gpu_info.get("cycles_backend", "CPU"),
        "cycles_devices": gpu_info.get("cycles_devices", []),
        "python": resolve_python(),
        "ffmpeg": shutil.which("ffmpeg") or "",
        "fonts": fonts,
    }

    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
        log("Wrote config:", out_path)
    print(json.dumps(cfg, indent=2))
    if not blender_exe and not args.check:
        sys.exit(1)


if __name__ == "__main__":
    main()
