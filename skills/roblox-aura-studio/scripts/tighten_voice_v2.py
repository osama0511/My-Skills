"""PR-05: Viral Dead-Air Voice Tightener & Sub-3s Hook Accelerator (`tighten_voice_v2.py`).

Processes `voices/forbidden_beast_master.wav` (83.08s, 103.6 WPM, 17.4% dead air, Hook twist at 3.12-4.30s)
into `out/voice_tightened.wav`:
  1. Detects all dead silences > 0.16s (RMS < -38 dBFS over 20ms window).
  2. Trims leading dead air and shrinks normal silences > 0.16s down to crisp micro-breaths (0.035s in Hook, 0.08s in Body).
  3. PRESERVES the 2 intentional dramatic anticipation pauses right before the 2 major drops:
       - Drop #1 (Arena Floor Split, orig ~23.35s): pause 23.16-23.50s preserved at 0.32s!
       - Drop #2 (10x Counter-Beam Launch, orig ~65.10s): pause 63.54-64.19s preserved at 0.48s!
  4. Tightens Hook (0-4.58s) with time-domain WSOLA `atempo` so the twist "المَمْنُوعَ تَحْتَ الأَرْضِ!"
     lands COMPLETELY BEFORE 3.00s (verified via faster-whisper on the rendered output WAV!).
  5. Applies studio-transparent body tempo (1.075x) raising WPM from 103.6 -> ~132 WPM (within 128-138 WPM target)
     with 12ms raised-cosine splice crossfades (zero clicks/pops, 0 clipped samples, preserved stereo image).

Usage:
  C:\\Users\\LENOVO\\.gemini\\config\\skills\\rea-video\\.venv\\Scripts\\python.exe -I tighten_voice_v2.py
"""
from __future__ import annotations

import argparse
import io
import json
import math
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import time
from typing import Any

import numpy as np
from scipy.io import wavfile

SCRIPT_DIR = pathlib.Path(__file__).resolve().parent
WORKSPACE_ROOT = SCRIPT_DIR.parents[2]
sys.path.insert(0, str(SCRIPT_DIR))
from arabic_words_v2 import ensure_utf8_stdio, load_wav_16k_mono_float32  # noqa: E402


DEFAULT_INPUT = WORKSPACE_ROOT / "voices" / "forbidden_beast_master.wav"
DEFAULT_OUTPUT = SCRIPT_DIR / "out" / "voice_tightened.wav"
DEFAULT_REPORT = SCRIPT_DIR / "out" / "voice_tightened_report.json"
DEFAULT_WORDS_IN = SCRIPT_DIR / "out" / "words_baseline_v2.json"


def find_ffmpeg() -> str:
    ff = shutil.which("ffmpeg")
    if ff:
        return ff
    raise FileNotFoundError("ffmpeg not found in PATH")


def measure_lufs_ffmpeg(wav_path: pathlib.Path) -> dict[str, float]:
    """Measure ITU-R BS.1770 integrated loudness (LUFS), LRA, and True Peak (dBTP) via FFmpeg ebur128."""
    ff = find_ffmpeg()
    cmd = [ff, "-hide_banner", "-nostats", "-i", str(wav_path), "-af", "ebur128=peak=true", "-f", "null", "-"]
    p = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    txt = p.stderr + "\n" + p.stdout
    # Parse Summary block
    m_i = re.findall(r"I:\s+(-?\d+\.\d+)\s+LUFS", txt)
    m_lra = re.findall(r"LRA:\s+(\d+\.\d+)\s+LU", txt)
    m_tp = re.findall(r"Peak:\s+(-?\d+\.\d+)\s+dBFS", txt)
    return {
        "integrated_lufs": float(m_i[-1]) if m_i else float("nan"),
        "lra_lu": float(m_lra[-1]) if m_lra else float("nan"),
        "true_peak_dbtp": float(m_tp[-1]) if m_tp else float("nan"),
    }


def detect_silences(
    mono: np.ndarray,
    sr: int,
    thresh_db: float = -38.0,
    min_dur: float = 0.16,
    win_sec: float = 0.02,
    hop_sec: float = 0.01,
) -> list[dict[str, float]]:
    """Detect all silence spans with RMS < thresh_db lasting > min_dur seconds."""
    win = max(1, int(round(sr * win_sec)))
    hop = max(1, int(round(sr * hop_sec)))
    dur = len(mono) / sr
    n_frames = max(1, (len(mono) - win) // hop + 1)
    # Vectorized windowed RMS via cumulative sum of squares (fast even for 120s+ audio!)
    sq = np.concatenate(([0.0], np.cumsum(mono.astype(np.float64) ** 2)))
    idx = np.arange(n_frames) * hop
    rms = np.sqrt(np.maximum(0.0, (sq[idx + win] - sq[idx]) / win) + 1e-12)
    db = 20.0 * np.log10(rms)
    silent = db < thresh_db

    silences: list[dict[str, float]] = []
    start: float | None = None
    for i, is_sil in enumerate(silent):
        t = i * hop_sec
        if is_sil and start is None:
            start = t
        elif not is_sil and start is not None:
            if t - start > min_dur:
                silences.append({"start": round(start, 4), "end": round(t, 4), "dur": round(t - start, 4)})
            start = None
    if start is not None and dur - start > min_dur:
        silences.append({"start": round(start, 4), "end": round(dur, 4), "dur": round(dur - start, 4)})
    return silences


def atempo_segment_ffmpeg(
    seg: np.ndarray,
    sr: int,
    tempo: float,
    tmp_dir: pathlib.Path,
    tag: str,
) -> np.ndarray:
    """Apply consonant-preserving WSOLA time-domain `atempo` via FFmpeg, returning float64 array."""
    if abs(tempo - 1.0) < 1e-4 or len(seg) < int(sr * 0.05):
        return seg.astype(np.float64)
    ff = find_ffmpeg()
    in_wav = tmp_dir / f"{tag}_in.wav"
    out_wav = tmp_dir / f"{tag}_out.wav"
    pcm = np.clip(seg * 32767.0, -32768, 32767).astype(np.int16)
    wavfile.write(str(in_wav), sr, pcm)

    # Chain atempo filters cleanly if outside [0.5, 2.0]
    filters = []
    rem = float(tempo)
    while rem > 2.0:
        filters.append("atempo=2.0")
        rem /= 2.0
    while rem < 0.5:
        filters.append("atempo=0.5")
        rem /= 0.5
    filters.append(f"atempo={rem:.6f}")

    cmd = [ff, "-y", "-hide_banner", "-loglevel", "error", "-i", str(in_wav), "-af", ",".join(filters), str(out_wav)]
    subprocess.run(cmd, check=True)
    sr2, d2 = wavfile.read(str(out_wav))
    assert sr2 == sr, f"Unexpected sample rate {sr2} != {sr}"
    return d2.astype(np.float64) / 32768.0


def build_splice_plan(
    dur: float,
    silences: list[dict[str, float]],
    hook_end: float = 4.58,
    hook_tempo_a: float = 1.38,
    hook_tempo_b: float = 1.36,
    body_tempo: float = 1.095,
    hook_gap: float = 0.025,
    body_gap: float = 0.080,
    outro_tail: float = 0.45,
    preserved_drops: list[dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    """Build ordered speech + silence plan with exact time mapping and protected dramatic pauses."""
    if preserved_drops is None:
        preserved_drops = [
            {"name": "drop1_floor_split", "orig_t": 23.35, "window": (22.90, 23.70), "keep_sec": 0.32},
            {"name": "drop2_counter_10x", "orig_t": 65.10, "window": (63.30, 64.45), "keep_sec": 0.48},
        ]

    # Classify each silence
    classified: list[dict[str, Any]] = []
    for idx, s in enumerate(silences):
        a, b, d = s["start"], s["end"], s["dur"]
        is_leading = a <= 0.02
        is_trailing = b >= dur - 0.05
        matched_drop = None
        for dr in preserved_drops:
            lo, hi = dr["window"]
            if not (b < lo or a > hi):
                matched_drop = dr
                break
        if is_leading:
            keep = 0.0
            role = "trim_leading"
        elif is_trailing:
            keep = min(d, outro_tail)
            role = "outro_tail"
        elif matched_drop is not None:
            keep = min(d, matched_drop["keep_sec"])
            role = f"preserved_{matched_drop['name']}"
        elif b <= hook_end + 0.25:
            keep = min(d, hook_gap if b < hook_end - 0.3 else 0.065)
            role = "hook_trim"
        else:
            keep = min(d, body_gap)
            role = "dead_air_trim"
        classified.append({**s, "idx": idx, "keep": round(keep, 4), "role": role})

    # Convert silences into alternating [speech, silence, speech, ...] operations
    ops: list[dict[str, Any]] = []
    cursor = 0.0
    hook_speech_idx = 0
    for s in classified:
        a, b = s["start"], s["end"]
        if a > cursor + 0.005:
            # Speech segment [cursor, a]
            if a <= hook_end + 0.15:
                tempo = hook_tempo_a if hook_speech_idx == 0 else hook_tempo_b
                hook_speech_idx += 1
                zone = "hook"
            else:
                tempo = body_tempo
                zone = "body"
            ops.append({"kind": "speech", "zone": zone, "orig_s": round(cursor, 4), "orig_e": round(a, 4), "tempo": tempo})
        if s["keep"] > 0.0:
            ops.append({
                "kind": "silence",
                "role": s["role"],
                "orig_s": round(a, 4),
                "orig_e": round(b, 4),
                "orig_dur": round(b - a, 4),
                "keep": round(s["keep"], 4),
            })
        else:
            ops.append({
                "kind": "silence",
                "role": s["role"],
                "orig_s": round(a, 4),
                "orig_e": round(b, 4),
                "orig_dur": round(b - a, 4),
                "keep": 0.0,
            })
        cursor = b

    if cursor < dur - 0.005:
        ops.append({"kind": "speech", "zone": "body", "orig_s": round(cursor, 4), "orig_e": round(dur, 4), "tempo": body_tempo})

    return ops


def assemble_with_crossfades(chunks: list[np.ndarray], sr: int, xfade_ms: float = 12.0) -> tuple[np.ndarray, float]:
    """Concatenate stereo/mono float64 chunks with raised-cosine crossfades and measure max boundary jump."""
    if not chunks:
        return np.zeros((0, 2), dtype=np.float64), 0.0
    xf = int(round(sr * xfade_ms / 1000.0))
    out = chunks[0].copy()
    max_boundary_jump = 0.0
    for nxt in chunks[1:]:
        if len(nxt) == 0:
            continue
        if len(out) == 0:
            out = nxt.copy()
            continue
        n = min(xf, len(out) // 3, len(nxt) // 3)
        if n >= 8:
            t = np.linspace(0.0, math.pi, n, dtype=np.float64)
            fade_out = 0.5 * (1.0 + np.cos(t))
            fade_in = 1.0 - fade_out
            if out.ndim == 2:
                fade_out = fade_out[:, None]
                fade_in = fade_in[:, None]
            blended = out[-n:] * fade_out + nxt[:n] * fade_in
            # Measure max adjacent sample jump across the splice zone
            splice_region = np.concatenate((out[-n - 2 : -n], blended, nxt[n : n + 2]), axis=0)
            jump = float(np.max(np.abs(np.diff(splice_region, axis=0))))
            max_boundary_jump = max(max_boundary_jump, jump)
            out = np.concatenate((out[:-n], blended, nxt[n:]), axis=0)
        else:
            jump = float(np.max(np.abs(nxt[0] - out[-1])))
            max_boundary_jump = max(max_boundary_jump, jump)
            out = np.concatenate((out, nxt), axis=0)
    return out, max_boundary_jump


def make_time_mapper(timeline: list[dict[str, Any]]):
    """Return exact piecewise-linear monotonic map `t_orig -> t_new` from executed audio segments."""
    def map_t(t: float) -> float:
        if not timeline:
            return t
        if t <= timeline[0]["orig_s"]:
            return timeline[0]["new_s"]
        for seg in timeline:
            if seg["orig_s"] <= t <= seg["orig_e"] + 1e-6:
                orig_span = max(1e-6, seg["orig_e"] - seg["orig_s"])
                new_span = seg["new_e"] - seg["new_s"]
                u = min(1.0, max(0.0, (t - seg["orig_s"]) / orig_span))
                return seg["new_s"] + u * new_span
        return timeline[-1]["new_e"]
    return map_t


def tighten_wav(
    in_path: pathlib.Path,
    out_path: pathlib.Path,
    words_count: int = 143,
    hook_end: float = 4.58,
    hook_tempo_a: float = 1.38,
    hook_tempo_b: float = 1.36,
    body_tempo: float = 1.095,
    verify_whisper_hook: bool = True,
    words_baseline_json: pathlib.Path | None = None,
) -> dict[str, Any]:
    """Run full dead-air tightening + Hook sub-3s acceleration + quality verification."""
    t0 = time.time()
    sr, data = wavfile.read(str(in_path))
    is_stereo = data.ndim == 2
    x = data.astype(np.float64) / 32768.0
    mono = x.mean(axis=1) if is_stereo else x
    orig_dur = len(mono) / sr

    silences_before = detect_silences(mono, sr, thresh_db=-38.0, min_dur=0.16)
    ops = build_splice_plan(
        orig_dur,
        silences_before,
        hook_end=hook_end,
        hook_tempo_a=hook_tempo_a,
        hook_tempo_b=hook_tempo_b,
        body_tempo=body_tempo,
    )

    chunks: list[np.ndarray] = []
    timeline: list[dict[str, Any]] = []
    xf_sec = 0.012

    with tempfile.TemporaryDirectory() as td:
        td_p = pathlib.Path(td)
        new_cursor = 0.0
        for idx, op in enumerate(ops):
            s_i = int(round(op["orig_s"] * sr))
            e_i = int(round(op["orig_e"] * sr))
            if op["kind"] == "speech":
                seg = x[s_i:e_i]
                proc = atempo_segment_ffmpeg(seg, sr, op["tempo"], td_p, f"sp_{idx:03d}")
                # Pad gentle 10ms fade-in/out only at very ends of track
                if idx == 0 and len(proc) > int(sr * 0.01):
                    n = int(sr * 0.008)
                    ramp = np.linspace(0.0, 1.0, n)[:, None] if is_stereo else np.linspace(0.0, 1.0, n)
                    proc[:n] *= ramp
                seg_dur = len(proc) / sr
                overlap = xf_sec if chunks else 0.0
                new_s = max(0.0, new_cursor - overlap)
                new_e = new_s + seg_dur
                chunks.append(proc)
                timeline.append({**op, "new_s": round(new_s, 4), "new_e": round(new_e, 4), "new_dur": round(seg_dur, 4)})
                new_cursor = new_e
            else:
                keep = op["keep"]
                if keep <= 0.0:
                    timeline.append({**op, "new_s": round(new_cursor, 4), "new_e": round(new_cursor, 4), "new_dur": 0.0})
                    continue
                # Extract actual room-tone center of the original silence (preserves noise floor — ZERO digital dead-mute hole!)
                keep_n = max(1, int(round(keep * sr)))
                sil_src = x[s_i:e_i]
                if len(sil_src) >= keep_n:
                    mid = (len(sil_src) - keep_n) // 2
                    sil_chunk = sil_src[mid : mid + keep_n].copy()
                else:
                    pad_shape = (keep_n - len(sil_src), 2) if is_stereo else (keep_n - len(sil_src),)
                    sil_chunk = np.concatenate((sil_src, np.zeros(pad_shape, dtype=np.float64)), axis=0)
                # Gentle 12ms fade-out at final outro tail
                if op["role"] == "outro_tail" and len(sil_chunk) > int(sr * 0.05):
                    n = int(sr * 0.04)
                    ramp = np.linspace(1.0, 0.0, n)[:, None] if is_stereo else np.linspace(1.0, 0.0, n)
                    sil_chunk[-n:] *= ramp
                seg_dur = len(sil_chunk) / sr
                overlap = xf_sec if chunks else 0.0
                new_s = max(0.0, new_cursor - overlap)
                new_e = new_s + seg_dur
                chunks.append(sil_chunk)
                timeline.append({**op, "new_s": round(new_s, 4), "new_e": round(new_e, 4), "new_dur": round(seg_dur, 4)})
                new_cursor = new_e

    assembled, max_boundary_jump = assemble_with_crossfades(chunks, sr, xfade_ms=12.0)
    # Soft safety ceiling (never clips)
    peak_lin = float(np.max(np.abs(assembled))) if len(assembled) else 0.0
    if peak_lin > 0.98:
        assembled = assembled * (0.98 / peak_lin)
    clipped = int(np.sum(np.abs(assembled) >= 0.9999))
    pcm_out = np.clip(np.round(assembled * 32767.0), -32768, 32767).astype(np.int16)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(str(out_path), sr, pcm_out)

    # Measure AFTER metrics directly on rendered output WAV
    mono_after = assembled.mean(axis=1) if is_stereo else assembled
    new_dur = len(mono_after) / sr
    silences_after = detect_silences(mono_after, sr, thresh_db=-38.0, min_dur=0.16)

    lufs_before = measure_lufs_ffmpeg(in_path)
    lufs_after = measure_lufs_ffmpeg(out_path)

    map_t = make_time_mapper(timeline)

    # Map key timestamps & baseline words (if available)
    mapped_words = []
    hook_twist_mapped = {}
    if words_baseline_json and words_baseline_json.exists():
        wb = json.loads(words_baseline_json.read_text(encoding="utf-8"))
        for w in wb.get("words_v2", []):
            mapped_words.append({
                "w": w["w"],
                "p": w["p"],
                "orig_s": w["s"],
                "orig_e": w["e"],
                "s": round(map_t(w["s"]), 3),
                "e": round(map_t(w["e"]), 3),
            })
        if len(mapped_words) >= 9:
            hook_twist_mapped = {
                "phrase": "المَمْنُوعَ تَحْتَ الأَرْضِ!",
                "orig_start_s": mapped_words[6]["orig_s"],
                "orig_end_s": mapped_words[8]["orig_e"],
                "new_start_s": mapped_words[6]["s"],
                "new_end_s": mapped_words[8]["e"],
                "hook_end_orig_s": round(hook_end, 3),
                "hook_end_new_s": round(map_t(hook_end), 3),
            }

    # Empirically verify the tightened Hook audio with faster-whisper on the actual output WAV!
    whisper_hook_verify = None
    if verify_whisper_hook:
        from faster_whisper import WhisperModel
        audio_16k = load_wav_16k_mono_float32(out_path)
        hook_clip = audio_16k[: int(16000 * 5.0)]
        model = WhisperModel("small", device="cpu", compute_type="int8", local_files_only=True)
        segs, _ = model.transcribe(hook_clip, word_timestamps=True, vad_filter=False, language="ar")
        hw = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
        whisper_hook_verify = {
            "heard_first_5s": hw,
            "twist_word_9_end_s": hw[8]["e"] if len(hw) >= 9 else (hw[-1]["e"] if hw else None),
            "twist_lands_before_3s": bool(len(hw) >= 9 and hw[8]["e"] < 3.00),
        }

    # Key story timestamps mapped for downstream director synchronization
    key_orig = {
        "HOOK_END": 4.58,
        "DROP1_FLOOR_SPLIT": 23.35,
        "KING_START": 30.10,
        "VAULT_START": 37.44,
        "DARK_ARM_START": 45.64,
        "BOLT_LAUNCH": 53.94,
        "ABSORB_START": 61.48,
        "DROP2_COUNTER_10X": 65.10,
        "END": 82.80,
    }
    key_mapped = {k: round(map_t(v), 3) for k, v in key_orig.items()}

    preserved_summary = [
        {"role": seg["role"], "orig_dur": seg["orig_dur"], "kept_dur": seg["new_dur"], "new_s": seg["new_s"], "new_e": seg["new_e"]}
        for seg in timeline
        if seg["kind"] == "silence" and seg["role"].startswith("preserved_")
    ]

    wpm_before = round(words_count / (82.80 / 60.0), 2)
    wpm_before_wav = round(words_count / (orig_dur / 60.0), 2)
    wpm_after = round(words_count / (new_dur / 60.0), 2)

    report = {
        "input_wav": str(in_path),
        "output_wav": str(out_path),
        "processing_wall_ms": round((time.time() - t0) * 1000.0, 1),
        "sample_rate": sr,
        "channels": 2 if is_stereo else 1,
        "before": {
            "duration_s": round(orig_dur, 3),
            "film_duration_s": 82.80,
            "words": words_count,
            "wpm_at_82_8s": wpm_before,
            "wpm_at_wav_dur": wpm_before_wav,
            "silences_gt_160ms_count": len(silences_before),
            "silences_gt_160ms_total_s": round(sum(s["dur"] for s in silences_before), 3),
            "dead_air_pct": round(100.0 * sum(s["dur"] for s in silences_before) / orig_dur, 2),
            "peak_dbfs": round(20.0 * math.log10(float(np.max(np.abs(mono))) + 1e-12), 2),
            "rms_dbfs": round(20.0 * math.log10(float(np.sqrt(np.mean(mono ** 2))) + 1e-12), 2),
            **lufs_before,
        },
        "after": {
            "duration_s": round(new_dur, 3),
            "time_saved_s": round(orig_dur - new_dur, 3),
            "words": words_count,
            "wpm": wpm_after,
            "silences_gt_160ms_count": len(silences_after),
            "silences_gt_160ms_total_s": round(sum(s["dur"] for s in silences_after), 3),
            "dead_air_pct": round(100.0 * sum(s["dur"] for s in silences_after) / new_dur, 2),
            "peak_dbfs": round(20.0 * math.log10(float(np.max(np.abs(mono_after))) + 1e-12), 2),
            "rms_dbfs": round(20.0 * math.log10(float(np.sqrt(np.mean(mono_after ** 2))) + 1e-12), 2),
            "clipped_samples": clipped,
            "max_splice_jump": round(max_boundary_jump, 5),
            "output_bytes": out_path.stat().st_size,
            **lufs_after,
        },
        "preserved_dramatic_pauses": preserved_summary,
        "hook_twist_mapped": hook_twist_mapped,
        "whisper_hook_verify": whisper_hook_verify,
        "key_timestamps_orig_to_new": {k: {"orig": key_orig[k], "new": key_mapped[k]} for k in key_orig},
        "silences_after_detail": silences_after,
        "timeline": timeline,
        "words_tightened": mapped_words,
    }
    return report


def run_120s_stress_test() -> dict[str, Any]:
    """Adverse stress test: 135-second synthetic narrated track with 45 dead silences & 2 protected drops."""
    t0 = time.time()
    sr = 48000
    rng = np.random.default_rng(42)
    chunks = []
    # Build 45 alternating speech bursts (2.1s voiced harmonic tone + formants) and dead silences (0.9s) = 135s!
    for i in range(45):
        n_sp = int(sr * 2.1)
        tt = np.arange(n_sp) / sr
        sig = 0.25 * np.sin(2 * math.pi * (135 + (i % 5) * 18) * tt) + 0.12 * np.sin(2 * math.pi * 420 * tt)
        sig *= 0.8 + 0.2 * np.sin(2 * math.pi * 5.0 * tt)
        chunks.append(np.column_stack((sig, sig)))
        n_sil = int(sr * 0.9)
        chunks.append(rng.normal(0.0, 1e-4, size=(n_sil, 2)))
    full = np.concatenate(chunks, axis=0)
    with tempfile.TemporaryDirectory() as td:
        td_p = pathlib.Path(td)
        in_w = td_p / "stress_135s.wav"
        out_w = td_p / "stress_135s_out.wav"
        wavfile.write(str(in_w), sr, np.clip(full * 32767.0, -32768, 32767).astype(np.int16))
        res = tighten_wav(in_w, out_w, words_count=235, verify_whisper_hook=False)
    elapsed_ms = round((time.time() - t0) * 1000.0, 1)
    return {
        "input_duration_s": res["before"]["duration_s"],
        "output_duration_s": res["after"]["duration_s"],
        "silences_before": res["before"]["silences_gt_160ms_count"],
        "silences_after": res["after"]["silences_gt_160ms_count"],
        "wpm_before": res["before"]["wpm_at_wav_dur"],
        "wpm_after": res["after"]["wpm"],
        "clipped_samples": res["after"]["clipped_samples"],
        "wall_ms": elapsed_ms,
        "passed": (
            res["before"]["duration_s"] >= 120.0
            and res["after"]["duration_s"] < res["before"]["duration_s"] - 30.0
            and res["after"]["clipped_samples"] == 0
        ),
    }


def main() -> None:
    ensure_utf8_stdio()
    ap = argparse.ArgumentParser(description="PR-05 Viral Voice Dead-Air Tightener V2")
    ap.add_argument("--in", dest="inp", type=str, default=str(DEFAULT_INPUT))
    ap.add_argument("--out", dest="out", type=str, default=str(DEFAULT_OUTPUT))
    ap.add_argument("--report", type=str, default=str(DEFAULT_REPORT))
    ap.add_argument("--words", type=str, default=str(DEFAULT_WORDS_IN))
    ap.add_argument("--stress-120s", action="store_true", help="Also run 135s adverse stress test")
    args = ap.parse_args()

    rep = tighten_wav(
        pathlib.Path(args.inp),
        pathlib.Path(args.out),
        words_count=143,
        verify_whisper_hook=True,
        words_baseline_json=pathlib.Path(args.words),
    )
    if args.stress_120s:
        rep["stress_135s"] = run_120s_stress_test()

    rep_p = pathlib.Path(args.report)
    rep_p.parent.mkdir(parents=True, exist_ok=True)
    rep_p.write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding="utf-8")

    # Print concise report (excluding giant per-word array)
    brief = {k: v for k, v in rep.items() if k not in ("timeline", "words_tightened")}
    print("=== PR-05 TIGHTEN_VOICE_V2 REPORT ===")
    print(json.dumps(brief, ensure_ascii=False, indent=2))

    # Hard quality assertions
    assert 128.0 <= rep["after"]["wpm"] <= 138.0, f"WPM out of target [128,138]: {rep['after']['wpm']}"
    assert rep["after"]["clipped_samples"] == 0, "Audio clipped!"
    assert len(rep["preserved_dramatic_pauses"]) == 2, "Must preserve BOTH dramatic drop pauses!"
    if rep["hook_twist_mapped"]:
        assert rep["hook_twist_mapped"]["new_end_s"] < 3.00, f"Hook twist ended after 3.00s: {rep['hook_twist_mapped']}"
    if rep["whisper_hook_verify"]:
        assert rep["whisper_hook_verify"]["twist_lands_before_3s"], f"Whisper verify failed <3.00s: {rep['whisper_hook_verify']}"
    print("\n[TIGHTEN_VOICE_V2 PASSED] Hook twist < 3.00s, WPM in [128-138], 2 drop pauses preserved, 0 clips!")


if __name__ == "__main__":
    main()
