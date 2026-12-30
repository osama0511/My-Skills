#!/usr/bin/env python3
"""Import & convert NAAG Studio (virality-skills) animations, 3D creature rigs, and flipbook VFX
directly into our Three.js + Remotion 3D Roblox studio (zero external dependencies; Python 3.10+ stdlib).

Usage:
  # Import an R6/R15 or Animal/Creature animation (+ auto-import its 3D rig if creature!)
  python scripts/naag_import.py anim --film <slug> <anim_id> [<anim_id> ...]

  # Import a 1024x1024 8x8 flipbook VFX into public/<slug>/vfx/ + src/films/<slug>/assets/vfx/
  python scripts/naag_import.py vfx --film <slug> <vfx_id> [<vfx_id> ...]

  # Convert a local .rbxm rig or animation offline into JSON
  python scripts/naag_import.py convert <in.rbxm> <out.json>
"""
from __future__ import annotations

import argparse
import json
import math
import shutil
import struct
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SKILLS_DIR = ROOT / ".agents" / "skills"
ANIM_SCRIPT = SKILLS_DIR / "roblox-animations" / "scripts" / "animations.py"
VFX_SCRIPT = SKILLS_DIR / "intelfy-vfx" / "scripts" / "vfx.py"
CACHE_DIR = ROOT / "assets_cache" / "naag"

# Roblox Enum.Material values we map into our Three.js RobloxMaterialKind
ROBLOX_MATERIAL_MAP = {
    256: "SmoothPlastic",   # Plastic
    272: "SmoothPlastic",   # SmoothPlastic
    288: "Neon",            # Neon
    512: "WoodPlanks",      # Wood
    528: "WoodPlanks",      # WoodPlanks
    784: "SmoothPlastic",   # Marble
    800: "Concrete",        # Slate
    816: "Concrete",        # Concrete
    832: "Concrete",        # Granite
    848: "Brick",           # Brick
    864: "Concrete",        # Pebble
    880: "Concrete",        # Cobblestone
    896: "Concrete",        # Rock
    1040: "Metal",          # CorrodedMetal
    1056: "Metal",          # DiamondPlate
    1072: "Metal",          # Foil
    1088: "Metal",          # Metal
    1280: "Grass",          # Grass
    1296: "Grass",          # Sand
    1312: "SmoothPlastic",  # Fabric
    1536: "Glass",          # Ice
    1568: "Glass",          # Glass
    1584: "Neon",           # ForceField
}

ROBLOX_SHAPE_MAP = {
    0: "Ball",
    1: "Block",
    2: "Cylinder",
    3: "Wedge",
    4: "CornerWedge",
}

# Official Roblox CFrame NormalId basis vectors for binary orient_id decoding
_NORMAL_VECS = (
    (1.0, 0.0, 0.0),   # 0: +X (Right)
    (0.0, 1.0, 0.0),   # 1: +Y (Top)
    (0.0, 0.0, 1.0),   # 2: +Z (Back)
    (-1.0, 0.0, 0.0),  # 3: -X (Left)
    (0.0, -1.0, 0.0),  # 4: -Y (Bottom)
    (0.0, 0.0, -1.0),  # 5: -Z (Front)
)


def _cross(a: tuple[float, float, float], b: tuple[float, float, float]) -> tuple[float, float, float]:
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def _orient_id_to_mat3(oid: int) -> list[float]:
    """Decode Roblox binary CFrame special orientation ID (1..36) into row-major 3x3 matrix."""
    # Roblox encodes (col0_id * 6 + col1_id) + 1 (per rbx-dom / Roblox binary format spec)
    idx = oid - 1
    c0_id = idx // 6
    c1_id = idx % 6
    if not (0 <= c0_id < 6 and 0 <= c1_id < 6):
        return [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]
    c0 = _NORMAL_VECS[c0_id]
    c1 = _NORMAL_VECS[c1_id]
    c2 = _cross(c0, c1)
    # Row-major: columns are c0 (X), c1 (Y), c2 (Z)
    return [c0[0], c1[0], c2[0], c0[1], c1[1], c2[1], c0[2], c1[2], c2[2]]


def _mat3_to_quat(m: list[float]) -> list[float]:
    """Convert row-major 3x3 rotation matrix to normalized quaternion [qx, qy, qz, qw]."""
    r00, r01, r02, r10, r11, r12, r20, r21, r22 = m
    tr = r00 + r11 + r22
    if tr > 0.0:
        s = math.sqrt(tr + 1.0) * 2.0
        qw = 0.25 * s
        qx = (r21 - r12) / s
        qy = (r02 - r20) / s
        qz = (r10 - r01) / s
    elif r00 > r11 and r00 > r22:
        s = math.sqrt(max(1e-12, 1.0 + r00 - r11 - r22)) * 2.0
        qw = (r21 - r12) / s
        qx = 0.25 * s
        qy = (r01 + r10) / s
        qz = (r02 + r20) / s
    elif r11 > r22:
        s = math.sqrt(max(1e-12, 1.0 + r11 - r00 - r22)) * 2.0
        qw = (r02 - r20) / s
        qx = (r01 + r10) / s
        qy = 0.25 * s
        qz = (r12 + r21) / s
    else:
        s = math.sqrt(max(1e-12, 1.0 + r22 - r00 - r11)) * 2.0
        qw = (r10 - r01) / s
        qx = (r02 + r20) / s
        qy = (r12 + r21) / s
        qz = 0.25 * s
    n = math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw) or 1.0
    return [round(qx / n, 6), round(qy / n, 6), round(qz / n, 6), round(qw / n, 6)]


# ------------------------------------------------------------------ Pure-Python LZ4 Block Decoder
def lz4_decompress(src: bytes, ulen: int) -> bytes:
    out = bytearray()
    i, n = 0, len(src)
    while i < n:
        tok = src[i]
        i += 1
        ll = tok >> 4
        if ll == 15:
            while True:
                b = src[i]
                i += 1
                ll += b
                if b != 255:
                    break
        out.extend(src[i : i + ll])
        i += ll
        if i >= n:
            break
        off = src[i] | (src[i + 1] << 8)
        i += 2
        ml = (tok & 0x0F) + 4
        if ml == 19:
            while True:
                b = src[i]
                i += 1
                ml += b
                if b != 255:
                    break
        start = len(out) - off
        for k in range(ml):
            out.append(out[start + k])
    if len(out) != ulen:
        raise ValueError(f"LZ4 size mismatch: got {len(out)}, expected {ulen}")
    return bytes(out)


# ------------------------------------------------------------------ Roblox Binary Interleaved Readers
def _read_u32_interleaved(buf: bytes, pos: int, n: int) -> tuple[list[int], int]:
    b0 = buf[pos : pos + n]
    b1 = buf[pos + n : pos + 2 * n]
    b2 = buf[pos + 2 * n : pos + 3 * n]
    b3 = buf[pos + 3 * n : pos + 4 * n]
    vals = [(b0[i] << 24) | (b1[i] << 16) | (b2[i] << 8) | b3[i] for i in range(n)]
    return vals, pos + 4 * n


def _read_i32_zigzag(buf: bytes, pos: int, n: int) -> tuple[list[int], int]:
    raw, pos = _read_u32_interleaved(buf, pos, n)
    vals = [((u >> 1) ^ -(u & 1)) for u in raw]
    return vals, pos


def _read_referents(buf: bytes, pos: int, n: int) -> tuple[list[int], int]:
    deltas, pos = _read_i32_zigzag(buf, pos, n)
    out = []
    acc = 0
    for d in deltas:
        acc += d
        out.append(acc)
    return out, pos


def _read_f32_roblox(buf: bytes, pos: int, n: int) -> tuple[list[float], int]:
    raw, pos = _read_u32_interleaved(buf, pos, n)
    vals = []
    for u in raw:
        # Rotate right by 1 bit to restore IEEE-754 sign bit at MSB
        ieee = ((u >> 1) | ((u & 1) << 31)) & 0xFFFFFFFF
        vals.append(struct.unpack("<f", struct.pack("<I", ieee))[0])
    return vals, pos


def _read_strings(buf: bytes, pos: int, n: int) -> tuple[list[str], int]:
    out = []
    for _ in range(n):
        sl = struct.unpack_from("<I", buf, pos)[0]
        pos += 4
        out.append(buf[pos : pos + sl].decode("utf-8", errors="replace"))
        pos += sl
    return out, pos


def parse_rbxm(path: Path) -> dict[str, Any]:
    """Parse a Roblox binary .rbxm file into an instance graph."""
    raw_file = path.read_bytes()
    if not raw_file.startswith(b"<roblox!\x89\xff\x0d\x0a\x1a\x0a"):
        raise ValueError(f"{path} is not a Roblox binary .rbxm file")
    _ver, _class_cnt, _inst_cnt = struct.unpack_from("<HII", raw_file, 14)

    classes: dict[int, tuple[str, list[int]]] = {}
    instances: dict[int, dict[str, Any]] = {}
    parents: dict[int, int] = {}
    shared_strings: list[bytes] = []

    off = 32
    while off + 16 <= len(raw_file):
        ctype = raw_file[off : off + 4]
        clen, ulen, _res = struct.unpack_from("<III", raw_file, off + 4)
        off += 16
        payload = raw_file[off : off + (clen if clen else ulen)]
        off += clen if clen else ulen
        if ctype == b"END\x00":
            break
        if clen > 0:
            if payload[:4] == b"\x28\xb5\x2f\xfd":
                try:
                    import zstandard  # type: ignore
                    data = zstandard.ZstdDecompressor().decompress(payload, max_output_size=ulen)
                except ImportError as e:
                    raise RuntimeError("Zstd-compressed .rbxm requires `zstandard` package") from e
            else:
                data = lz4_decompress(payload, ulen)
        else:
            data = payload

        if ctype == b"SSTR":
            _sver, scnt = struct.unpack_from("<II", data, 0)
            p = 8
            for _ in range(scnt):
                p += 16  # md5
                sl = struct.unpack_from("<I", data, p)[0]
                p += 4
                shared_strings.append(data[p : p + sl])
                p += sl
        elif ctype == b"INST":
            cid = struct.unpack_from("<I", data, 0)[0]
            nl = struct.unpack_from("<I", data, 4)[0]
            cname = data[8 : 8 + nl].decode("utf-8")
            p = 8 + nl
            has_svc = data[p]
            p += 1
            cnt = struct.unpack_from("<I", data, p)[0]
            p += 4
            refs, p = _read_referents(data, p, cnt)
            classes[cid] = (cname, refs)
            for ref in refs:
                instances[ref] = {"ref": ref, "class": cname, "props": {}, "children": []}
        elif ctype == b"PROP":
            cid = struct.unpack_from("<I", data, 0)[0]
            nl = struct.unpack_from("<I", data, 4)[0]
            pname = data[8 : 8 + nl].decode("utf-8")
            p = 8 + nl
            ptype = data[p]
            p += 1
            _cname, refs = classes[cid]
            n = len(refs)
            vals: list[Any] | None = None

            if ptype == 1:  # String
                vals, p = _read_strings(data, p, n)
            elif ptype == 2:  # Bool
                vals = [bool(data[p + i]) for i in range(n)]
            elif ptype == 3:  # Int32
                vals, p = _read_i32_zigzag(data, p, n)
            elif ptype == 4:  # Float32
                vals, p = _read_f32_roblox(data, p, n)
            elif ptype == 5:  # Float64
                vals = [struct.unpack_from("<d", data, p + i * 8)[0] for i in range(n)]
            elif ptype == 12:  # Color3 (3 floats)
                rs, p = _read_f32_roblox(data, p, n)
                gs, p = _read_f32_roblox(data, p, n)
                bs, p = _read_f32_roblox(data, p, n)
                vals = [f"#{int(max(0, min(1, rs[i]))*255):02x}{int(max(0, min(1, gs[i]))*255):02x}{int(max(0, min(1, bs[i]))*255):02x}" for i in range(n)]
            elif ptype == 14:  # Vector3
                xs, p = _read_f32_roblox(data, p, n)
                ys, p = _read_f32_roblox(data, p, n)
                zs, p = _read_f32_roblox(data, p, n)
                vals = [[round(xs[i], 5), round(ys[i], 5), round(zs[i], 5)] for i in range(n)]
            elif ptype == 16:  # CFrame
                rots = []
                for _ in range(n):
                    oid = data[p]
                    p += 1
                    if oid == 0:
                        m = list(struct.unpack_from("<9f", data, p))
                        p += 36
                    else:
                        m = _orient_id_to_mat3(oid)
                    rots.append(_mat3_to_quat(m))
                xs, p = _read_f32_roblox(data, p, n)
                ys, p = _read_f32_roblox(data, p, n)
                zs, p = _read_f32_roblox(data, p, n)
                vals = [[round(xs[i], 5), round(ys[i], 5), round(zs[i], 5), *rots[i]] for i in range(n)]
            elif ptype == 18:  # Enum
                vals, p = _read_u32_interleaved(data, p, n)
            elif ptype == 19:  # Referent
                vals, p = _read_referents(data, p, n)
            elif ptype == 26:  # Color3uint8
                rs = data[p : p + n]
                gs = data[p + n : p + 2 * n]
                bs = data[p + 2 * n : p + 3 * n]
                vals = [f"#{rs[i]:02x}{gs[i]:02x}{bs[i]:02x}" for i in range(n)]
            elif ptype == 28:  # SharedString index
                idxs, p = _read_u32_interleaved(data, p, n)
                vals = [idxs[i] for i in range(n)]

            if vals is not None:
                for ref, val in zip(refs, vals):
                    instances[ref]["props"][pname] = val
        elif ctype == b"PRNT":
            _pver = data[0]
            cnt = struct.unpack_from("<I", data, 1)[0]
            p = 5
            ch, p = _read_referents(data, p, cnt)
            pa, p = _read_referents(data, p, cnt)
            for c_ref, p_ref in zip(ch, pa):
                parents[c_ref] = p_ref
                if p_ref in instances:
                    instances[p_ref]["children"].append(c_ref)

    roots = [ref for ref in instances if parents.get(ref, -1) == -1]
    return {"instances": instances, "roots": roots}


# ------------------------------------------------------------------ Exporters (Animation & Rig JSON)
def extract_animation_json(parsed: dict[str, Any], meta: dict[str, Any] | None = None) -> dict[str, Any]:
    insts = parsed["instances"]
    ks = next((v for v in insts.values() if v["class"] == "KeyframeSequence"), None)
    if not ks:
        raise ValueError("No KeyframeSequence found in .rbxm")

    def collect_poses(parent_ref: int, out: dict[str, dict[str, Any]], parent_bone: str | None = None):
        for cref in insts[parent_ref]["children"]:
            node = insts[cref]
            if node["class"] == "Pose":
                bname = str(node["props"].get("Name", ""))
                cf = node["props"].get("CFrame", [0, 0, 0, 0, 0, 0, 1])
                w = float(node["props"].get("Weight", 1.0))
                if w > 0.0:
                    out[bname] = {"cf": cf, "w": round(w, 4), "parent": parent_bone}
                collect_poses(cref, out, bname)

    keyframes = []
    markers = []
    for kref in ks["children"]:
        kf = insts[kref]
        if kf["class"] != "Keyframe":
            continue
        t = round(float(kf["props"].get("Time", 0.0)), 5)
        poses: dict[str, dict[str, Any]] = {}
        collect_poses(kref, poses)
        for mref in kf["children"]:
            mn = insts[mref]
            if mn["class"] == "KeyframeMarker":
                markers.append({
                    "name": str(mn["props"].get("Name", "")),
                    "value": str(mn["props"].get("Value", "")),
                    "time": t,
                })
        keyframes.append({"time": t, "poses": poses})

    keyframes.sort(key=lambda x: x["time"])
    markers.sort(key=lambda x: x["time"])
    dur = keyframes[-1]["time"] if keyframes else 0.0

    result: dict[str, Any] = {
        "kind": "animation",
        "id": (meta or {}).get("id") or str(ks["props"].get("Name", "clip")),
        "name": (meta or {}).get("name") or str(ks["props"].get("Name", "clip")),
        "rig": (meta or {}).get("rig", "Unknown"),
        "loop": bool((meta or {}).get("loop", ks["props"].get("Loop", False))),
        "seconds": round(float((meta or {}).get("seconds", dur)), 4),
        "markers": markers or (meta or {}).get("markers", []),
        "movesParts": (meta or {}).get("movesParts", []),
        "keyframes": keyframes,
    }
    return result


def extract_rig_json(parsed: dict[str, Any], rig_name: str | None = None) -> dict[str, Any]:
    insts = parsed["instances"]
    model = next((v for v in insts.values() if v["class"] == "Model"), None)
    name = rig_name or (str(model["props"].get("Name", "Creature")) if model else "Creature")
    primary_ref = model["props"].get("PrimaryPart", -1) if model else -1

    # Assign stable unique IDs for all parts (animals can have duplicate decorative part names!)
    parts: list[dict[str, Any]] = []
    ref_to_pid: dict[int, str] = {}
    used_names: dict[str, int] = {}

    for ref, node in insts.items():
        if node["class"] not in ("Part", "WedgePart", "MeshPart", "CornerWedgePart"):
            continue
        raw_name = str(node["props"].get("Name", f"Part_{ref}"))
        cnt = used_names.get(raw_name, 0)
        used_names[raw_name] = cnt + 1
        pid = raw_name if cnt == 0 else f"{raw_name}__{cnt}"
        ref_to_pid[ref] = pid

        mat_enum = int(node["props"].get("Material", 272))
        shape_enum = 3 if node["class"] == "WedgePart" else int(node["props"].get("shape", 1))
        color = node["props"].get("Color3uint8") or node["props"].get("Color") or "#A3A2A5"
        size = node["props"].get("size") or node["props"].get("Size") or [1, 1, 1]
        cf = node["props"].get("CFrame", [0, 0, 0, 0, 0, 0, 1])
        transp = round(float(node["props"].get("Transparency", 0.0)), 4)

        parts.append({
            "id": pid,
            "name": raw_name,
            "shape": ROBLOX_SHAPE_MAP.get(shape_enum, "Block"),
            "size": size,
            "color": color,
            "material": ROBLOX_MATERIAL_MAP.get(mat_enum, "SmoothPlastic"),
            "transparency": transp,
            "cframe": cf,
        })

    joints: list[dict[str, Any]] = []
    for ref, node in insts.items():
        if node["class"] not in ("Motor6D", "Weld", "WeldConstraint"):
            continue
        p0 = ref_to_pid.get(node["props"].get("Part0", -1))
        p1 = ref_to_pid.get(node["props"].get("Part1", -1))
        if not p0 or not p1:
            continue
        joints.append({
            "type": node["class"],
            "name": str(node["props"].get("Name", "")),
            "part0": p0,
            "part1": p1,
            "c0": node["props"].get("C0", [0, 0, 0, 0, 0, 0, 1]),
            "c1": node["props"].get("C1", [0, 0, 0, 0, 0, 0, 1]),
        })

    root_id = ref_to_pid.get(primary_ref)
    if not root_id:
        for cand in ("HumanoidRootPart", "RootPart", "Torso", "UpperTorso", "Body"):
            if cand in used_names:
                root_id = cand
                break
    if not root_id and parts:
        # Pick the part that is never a Part1 of any Motor6D/Weld
        children_set = {j["part1"] for j in joints}
        root_id = next((pt["id"] for pt in parts if pt["id"] not in children_set), parts[0]["id"])

    # Compute resting bounding box minY so we can ground creatures cleanly on y = 0!
    min_y = min((pt["cframe"][1] - pt["size"][1] * 0.5) for pt in parts if pt["transparency"] < 0.99) if parts else 0.0
    root_y = next((pt["cframe"][1] for pt in parts if pt["id"] == root_id), 0.0)

    return {
        "kind": "rig",
        "name": name,
        "rootPart": root_id,
        "groundOffsetStuds": round(root_y - min_y, 4),
        "parts": parts,
        "joints": joints,
    }


def convert_rbxm_file(src: Path, dst: Path, meta: dict[str, Any] | None = None) -> dict[str, Any]:
    parsed = parse_rbxm(src)
    has_ks = any(v["class"] == "KeyframeSequence" for v in parsed["instances"].values())
    data = extract_animation_json(parsed, meta) if has_ks else extract_rig_json(parsed, (meta or {}).get("rig"))
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return data


# ------------------------------------------------------------------ NAAG Studio Fetch + Import Flows
def _run_py(script: Path, args: list[str]) -> Any:
    cmd = [sys.executable, "-I", str(script), *args]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        sys.exit(f"{script.name} failed:\n{res.stderr or res.stdout}")
    return json.loads(res.stdout)


def cmd_import_anim(film: str | None, aura: bool, ids: list[str], preview: bool):
    if aura:
        anim_out = ROOT / "aura" / "assets" / "anims"
        rig_out = ROOT / "aura" / "assets" / "rigs"
    else:
        film_src = ROOT / "src" / "films" / str(film)
        if not film_src.is_dir():
            sys.exit(f"Film folder not found: {film_src}")
        anim_out = film_src / "assets" / "anims"
        rig_out = film_src / "assets" / "rigs"
    cache = CACHE_DIR / "animations"
    cache.mkdir(parents=True, exist_ok=True)

    summary = []
    for aid in ids:
        # Fetch model + auto-rig (for animals/creatures); optionally preview too
        rows = _run_py(ANIM_SCRIPT, ["fetch", aid, "--out", str(cache)])
        row = rows[0]
        files = row["files"]
        model_path = Path(files["model"])
        anim_json_path = anim_out / f"{aid}.json"
        anim_data = convert_rbxm_file(model_path, anim_json_path, row)

        item = {
            "id": aid,
            "rig": row["rig"],
            "seconds": anim_data["seconds"],
            "loop": anim_data["loop"],
            "keyframes": len(anim_data["keyframes"]),
            "markers": anim_data["markers"],
            "animJson": str(anim_json_path.relative_to(ROOT)),
        }
        if "rig" in files:
            rig_path = Path(files["rig"])
            rig_name = row["rig"]
            rig_json_path = rig_out / f"{rig_name}.json"
            rig_data = convert_rbxm_file(rig_path, rig_json_path, {"rig": rig_name})
            item["rigJson"] = str(rig_json_path.relative_to(ROOT))
            item["rigParts"] = len(rig_data["parts"])
            item["rigJoints"] = len(rig_data["joints"])
        if preview:
            p_rows = _run_py(ANIM_SCRIPT, ["fetch", aid, "--asset", "preview", "--out", str(cache)])
            item["preview"] = p_rows[0]["files"]["preview"]
        summary.append(item)
    print(json.dumps(summary, indent=2, ensure_ascii=False))


def cmd_import_vfx(film: str | None, aura: bool, ids: list[str]):
    if aura:
        vfx_meta_dir = ROOT / "aura" / "assets" / "vfx"
        film_pub = ROOT / "aura" / "assets" / "vfx"
        file_prefix = "assets/vfx"
    else:
        film_src = ROOT / "src" / "films" / str(film)
        if not film_src.is_dir():
            sys.exit(f"Film folder not found: {film_src}")
        vfx_meta_dir = film_src / "assets" / "vfx"
        film_pub = ROOT / "public" / str(film) / "vfx"
        file_prefix = f"{film}/vfx"
    vfx_meta_dir.mkdir(parents=True, exist_ok=True)
    film_pub.mkdir(parents=True, exist_ok=True)

    summary = []
    for vid in ids:
        cache = CACHE_DIR / f"vfx_{vid}"
        cache.mkdir(parents=True, exist_ok=True)
        res = _run_py(VFX_SCRIPT, ["fetch", str(vid), "--asset", "flipbook", "poster", "--out", str(cache)])
        effect_meta = json.loads((cache / "effect.json").read_text(encoding="utf-8"))
        fb_src = Path(res["files"]["flipbook"])
        fb_name = f"vfx_{vid}.png"
        shutil.copy2(fb_src, film_pub / fb_name)

        rb = effect_meta.get("roblox", {})
        spec = {
            "kind": "flipbook_vfx",
            "id": effect_meta["id"],
            "name": effect_meta["name"],
            "family": effect_meta.get("family", ""),
            "hue": effect_meta.get("hue", ""),
            "usage": effect_meta.get("usage", ""),
            "file": f"{file_prefix}/{fb_name}",
            "fps": float(rb.get("fps", 30)),
            "columns": int(rb.get("columns", 8)),
            "rows": int(rb.get("rows", 8)),
            "tiles": int(rb.get("tiles", 64)),
            "seconds": float(effect_meta.get("seconds", 2.0)),
            "sizeStuds": float(rb.get("size", 12)),
            "loop": bool(effect_meta.get("loop", False)),
            "continuous": bool(effect_meta.get("continuous", False)),
        }
        meta_path = vfx_meta_dir / f"vfx_{vid}.json"
        meta_path.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        summary.append({
            "id": vid,
            "name": spec["name"],
            "publicPng": str((film_pub / fb_name).relative_to(ROOT)),
            "metaJson": str(meta_path.relative_to(ROOT)),
            "poster": res["files"].get("poster"),
        })
    print(json.dumps(summary, indent=2, ensure_ascii=False))


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("anim", help="Fetch & convert NAAG Studio animation(s) + creature rig(s) to JSON")
    a.add_argument("--film", help="Target Remotion film folder under src/films/")
    a.add_argument("--aura", action="store_true", help="Import directly into aura/assets/ for the Aura WebGL2 engine")
    a.add_argument("--preview", action="store_true", help="Also download 8-frame WebP preview into assets_cache/")
    a.add_argument("ids", nargs="+", help="Animation IDs from animations.py search")

    v = sub.add_parser("vfx", help="Fetch & import NAAG Studio 1024x1024 8x8 flipbook VFX")
    v.add_argument("--film", help="Target Remotion film folder under src/films/")
    v.add_argument("--aura", action="store_true", help="Import directly into aura/assets/vfx/ for the Aura WebGL2 engine")
    v.add_argument("ids", nargs="+", help="Numeric VFX IDs (1..5000) from vfx.py search")

    c = sub.add_parser("convert", help="Convert a local .rbxm rig or animation file to JSON offline")
    c.add_argument("src", type=Path)
    c.add_argument("dst", type=Path)

    args = p.parse_args()
    if args.cmd == "anim":
        if not args.aura and not args.film:
            sys.exit("Specify either --aura or --film <slug>")
        cmd_import_anim(args.film, args.aura, args.ids, args.preview)
    elif args.cmd == "vfx":
        if not args.aura and not args.film:
            sys.exit("Specify either --aura or --film <slug>")
        cmd_import_vfx(args.film, args.aura, args.ids)
    else:
        data = convert_rbxm_file(args.src, args.dst)
        print(json.dumps({"kind": data["kind"], "out": str(args.dst)}, indent=2))


if __name__ == "__main__":
    main()
