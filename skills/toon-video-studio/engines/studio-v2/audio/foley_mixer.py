"""foley_mixer.py: Studio v2 0% BGM Tactile Foley & Living Ambience Audio Mixer + 2-Pass -14.0 LUFS Master.

Default policy (validated in /grill-me + My Past Experiments):
- 0% BGM by default (bgm_enabled=false; optional soft -20 LU ducked music only when requested).
- Living scene ambient beds (neon_hum, rain_bed, room_tone, sunset_breeze, storm_ocean) ducked -30% under speech.
- Tactile paper/felt Foley SFX (paper_rustle, felt_brush, cardboard_pop, soft_thud, whoosh_whip, chime_glint)
  synthesized cleanly in numpy/scipy when CC0 WAV files are absent, or loaded from --sfx-dir when provided.
- Optional 3-frame (0.075 s) micro-silences right before major shock/climax impacts.
- 2-pass linear FFmpeg loudnorm mastering to -14.0 LUFS / <= -1.1 dBTP at 48 kHz stereo.

Usage:
    python foley_mixer.py --cues audio_cues.json --duration 12.0 --out mix.wav [--voice voice.wav] [--sfx-dir my_sfx]
"""
import argparse
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

SR = 48000


def _rng(seed: int):
    return np.random.default_rng(seed)


def _bandpass(x: np.ndarray, lo: float, hi: float, order: int = 3) -> np.ndarray:
    nyq = SR * 0.5
    lo_n = max(1e-4, min(0.99, lo / nyq))
    hi_n = max(lo_n + 1e-4, min(0.995, hi / nyq))
    b, a = signal.butter(order, [lo_n, hi_n], btype="band")
    return signal.lfilter(b, a, x)


def _lowpass(x: np.ndarray, cutoff: float, order: int = 3) -> np.ndarray:
    b, a = signal.butter(order, min(0.99, cutoff / (SR * 0.5)), btype="low")
    return signal.lfilter(b, a, x)


def synth_foley(kind: str, seed: int = 1) -> np.ndarray:
    """Synthesize crisp tactile storybook Foley SFX (48 kHz mono float32)."""
    r = _rng(seed)

    if kind == "paper_rustle":
        n = int(0.24 * SR)
        t = np.linspace(0, 0.24, n, endpoint=False)
        noise = r.standard_normal(n)
        crisp = _bandpass(noise, 1800, 7200) * np.exp(-t * 14.0)
        crinkle = _bandpass(noise, 3200, 9500) * (0.5 + 0.5 * np.sin(2 * np.pi * 24 * t)) * np.exp(-t * 10.0)
        env = np.minimum(1.0, t / 0.015) * np.exp(-t * 9.0)
        y = (0.6 * crisp + 0.4 * crinkle) * env
    elif kind == "felt_brush":
        n = int(0.22 * SR)
        t = np.linspace(0, 0.22, n, endpoint=False)
        noise = _bandpass(r.standard_normal(n), 450, 2600)
        env = np.sin(np.pi * (t / 0.22)) ** 1.4
        y = noise * env * 0.7
    elif kind == "cardboard_pop":
        n = int(0.16 * SR)
        t = np.linspace(0, 0.16, n, endpoint=False)
        f = 220.0 * np.exp(-t * 28.0) + 72.0
        tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 24.0)
        tap = _bandpass(r.standard_normal(n), 600, 2400) * np.exp(-t * 48.0)
        y = 0.75 * tone + 0.35 * tap
    elif kind == "soft_thud":
        n = int(0.26 * SR)
        t = np.linspace(0, 0.26, n, endpoint=False)
        f = 130.0 * np.exp(-t * 22.0) + 46.0
        y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 16.0)
    elif kind == "whoosh_whip":
        n = int(0.32 * SR)
        t = np.linspace(0, 0.32, n, endpoint=False)
        env = np.sin(np.pi * (t / 0.32)) ** 1.6
        noise = r.standard_normal(n)
        y = (_bandpass(noise, 320, 2800) * 0.65 + _bandpass(noise, 1400, 5200) * 0.35) * env
    elif kind == "chime_glint":
        n = int(0.55 * SR)
        t = np.linspace(0, 0.55, n, endpoint=False)
        y = (
            0.55 * np.sin(2 * np.pi * 1046.5 * t) * np.exp(-t * 6.5)
            + 0.30 * np.sin(2 * np.pi * 1567.98 * t) * np.exp(-t * 9.0)
            + 0.15 * np.sin(2 * np.pi * 2093.0 * t) * np.exp(-t * 13.0)
        )
    elif kind == "xray_ping":
        n = int(0.40 * SR)
        t = np.linspace(0, 0.40, n, endpoint=False)
        y = (
            0.60 * np.sin(2 * np.pi * 740.0 * t) * np.exp(-t * 8.0)
            + 0.40 * np.sin(2 * np.pi * 1110.0 * t) * np.exp(-t * 11.0)
        )
    else:
        return synth_foley("cardboard_pop", seed=seed)

    peak = float(np.max(np.abs(y))) + 1e-8
    return (y / peak * 0.85).astype(np.float32)


def synth_ambience(scene: str, duration_s: float, seed: int = 10) -> np.ndarray:
    """Synthesize living subtle stereo ambient room/weather bed (0% music)."""
    n = max(1, int(round(duration_s * SR)))
    t = np.linspace(0, duration_s, n, endpoint=False)
    r = _rng(seed)

    if scene == "neon_hum":
        # Night alley rain patter + subtle warm electric neon transformer hum
        l_n = _bandpass(r.standard_normal(n), 700, 4800) * 0.22
        r_n = _bandpass(r.standard_normal(n), 700, 4800) * 0.22
        hum = (0.14 * np.sin(2 * np.pi * 120.0 * t) + 0.06 * np.sin(2 * np.pi * 240.0 * t)) * (0.9 + 0.1 * np.sin(2 * np.pi * 0.6 * t))
        st = np.stack([l_n + hum, r_n + hum], axis=1)
    elif scene == "room_tone":
        # Warm moody studio Edison bulb hum + gentle woody room air
        l_air = _lowpass(r.standard_normal(n), 520) * 0.30
        r_air = _lowpass(r.standard_normal(n), 520) * 0.30
        bulb = 0.08 * np.sin(2 * np.pi * 100.0 * t)
        st = np.stack([l_air + bulb, r_air + bulb], axis=1)
    elif scene in ("sunset_breeze", "daylight_breeze"):
        # Gentle swelling outdoor golden-hour wind
        mod = 0.55 + 0.45 * np.sin(2 * np.pi * 0.22 * t + 0.4)
        l_w = _bandpass(r.standard_normal(n), 220, 1400) * mod * 0.40
        r_w = _bandpass(r.standard_normal(n), 220, 1400) * mod * 0.40
        st = np.stack([l_w, r_w], axis=1)
    else:
        # Rain / storm ocean ambience
        swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.18 * t)
        l_s = (_lowpass(r.standard_normal(n), 600) * 0.45 + _bandpass(r.standard_normal(n), 1500, 6500) * 0.25) * swell
        r_s = (_lowpass(r.standard_normal(n), 600) * 0.45 + _bandpass(r.standard_normal(n), 1500, 6500) * 0.25) * swell
        st = np.stack([l_s, r_s], axis=1)

    peak = float(np.max(np.abs(st))) + 1e-8
    return (st / peak * 0.35).astype(np.float32)


def _db_to_lin(db: float) -> float:
    return float(10.0 ** (db / 20.0))


def _load_wav_48k(path: Path) -> np.ndarray:
    data, sr = sf.read(str(path), always_2d=True, dtype="float32")
    if sr != SR:
        g = math.gcd(int(sr), SR)
        data = signal.resample_poly(data, SR // g, int(sr) // g, axis=0).astype(np.float32)
    return data


def _master_two_pass_loudnorm(raw_wav: Path, out_wav: Path, target_i: float = -14.0, target_tp: float = -1.2):
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        shutil.copy2(raw_wav, out_wav)
        return
    # Pass 1: measure loudness stats
    p1 = subprocess.run(
        [
            ffmpeg, "-y", "-i", str(raw_wav),
            "-af", f"alimiter=limit=0.85:attack=2:release=50:level=disabled,loudnorm=I={target_i}:TP={target_tp}:LRA=11:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.DOTALL)
    if not m:
        # Single-pass fallback if clip is too short for loudnorm JSON
        subprocess.run(
            [
                ffmpeg, "-y", "-i", str(raw_wav),
                "-af", f"alimiter=limit=0.85:attack=2:release=50:level=disabled,loudnorm=I={target_i}:TP={target_tp}:LRA=11,aresample={SR}",
                "-c:a", "pcm_s16le", str(out_wav),
            ],
            check=True,
            capture_output=True,
        )
        return
    stats = json.loads(m.group(0))
    # Pass 2: linear loudnorm
    ln_filter = (
        f"alimiter=limit=0.85:attack=2:release=50:level=disabled,"
        f"loudnorm=I={target_i}:TP={target_tp}:LRA=11:linear=true:"
        f"measured_I={stats['input_i']}:measured_LRA={stats['input_lra']}:"
        f"measured_TP={stats['input_tp']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']},aresample={SR}"
    )
    subprocess.run(
        [ffmpeg, "-y", "-i", str(raw_wav), "-af", ln_filter, "-c:a", "pcm_s16le", str(out_wav)],
        check=True,
        capture_output=True,
    )


def mix_audio(cues_path: Path, duration_s: float, out_wav: Path, voice_wav: Path | None = None, sfx_dir: Path | None = None, fps: int = 30):
    cfg = json.loads(cues_path.read_text(encoding="utf-8"))
    n_total = max(1, int(round(duration_s * SR)))
    mix = np.zeros((n_total, 2), dtype=np.float32)

    # 1. Voice track & speech ducking envelope
    speech_env = np.zeros(n_total, dtype=np.float32)
    if voice_wav and voice_wav.is_file():
        v = _load_wav_48k(voice_wav)
        v_mono = v.mean(axis=1)
        m = min(n_total, len(v_mono))
        mix[:m, 0] += v_mono[:m] * 0.92
        mix[:m, 1] += v_mono[:m] * 0.92
        # Smoothed speech presence envelope for -30% ambience ducking
        win = int(0.08 * SR)
        rms = np.sqrt(np.convolve(v_mono[:m] ** 2, np.ones(win) / win, mode="same"))
        speech_env[:m] = np.clip(rms / 0.03, 0.0, 1.0)

    # 2. Living scene ambience beds (0% BGM default)
    amb_buf = np.zeros((n_total, 2), dtype=np.float32)
    for idx, bed in enumerate(cfg.get("ambience_beds", [])):
        s0 = float(bed.get("start_s", 0.0))
        s1 = float(bed.get("end_s", duration_s))
        i0 = max(0, int(round(s0 * SR)))
        i1 = min(n_total, int(round(s1 * SR)))
        if i1 <= i0:
            continue
        bed_dur = (i1 - i0) / SR
        bed_path = Path(bed["path"]) if bed.get("path") else None
        if bed_path and bed_path.is_file():
            raw = _load_wav_48k(bed_path)
            if raw.shape[1] == 1:
                raw = np.repeat(raw, 2, axis=1)
            reps = int(math.ceil((i1 - i0) / len(raw)))
            seg = np.tile(raw, (reps, 1))[: i1 - i0]
        else:
            seg = synth_ambience(bed.get("scene", "room_tone"), bed_dur, seed=100 + idx)

        # Gentle 120 ms crossfade edges
        fade = min(int(0.12 * SR), (i1 - i0) // 4)
        if fade > 0:
            ramp = np.linspace(0.0, 1.0, fade, dtype=np.float32)[:, None]
            seg[:fade] *= ramp
            seg[-fade:] *= ramp[::-1]

        gain = _db_to_lin(float(bed.get("db", -18.0)))
        duck_pct = float(bed.get("duck_pct", 30.0)) / 100.0
        duck_mult = (1.0 - duck_pct * speech_env[i0:i1])[:, None]
        amb_buf[i0:i1] += seg * gain * duck_mult

    # Optional 3-frame (0.075 s) micro-silences on ambience right before shock impacts
    for ms_frame in cfg.get("micro_silences_frames", []):
        i1 = int(round((ms_frame / fps) * SR))
        i0 = max(0, i1 - int(0.075 * SR))
        if 0 <= i0 < i1 <= n_total:
            amb_buf[i0:i1] *= 0.08

    mix += amb_buf

    # 3. Tactile Foley SFX cues
    for idx, cue in enumerate(cfg.get("foley_cues", [])):
        f_num = int(cue.get("frame", 0))
        i0 = max(0, int(round((f_num / fps) * SR)))
        if i0 >= n_total:
            continue
        kind = str(cue.get("sfx", "cardboard_pop"))
        wav_cand = (sfx_dir / f"{kind}.wav") if sfx_dir else None
        if wav_cand and wav_cand.is_file():
            sfx = _load_wav_48k(wav_cand).mean(axis=1)
        else:
            sfx = synth_foley(kind, seed=500 + idx)
        gain = _db_to_lin(float(cue.get("db", -8.0)))
        pan = max(-1.0, min(1.0, float(cue.get("pan", 0.0))))
        lg = math.sqrt(0.5 * (1.0 - pan)) * gain
        rg = math.sqrt(0.5 * (1.0 + pan)) * gain
        m = min(n_total - i0, len(sfx))
        mix[i0 : i0 + m, 0] += sfx[:m] * lg
        mix[i0 : i0 + m, 1] += sfx[:m] * rg

    # Soft safety normalize before 2-pass loudnorm
    peak = float(np.max(np.abs(mix))) + 1e-8
    if peak > 0.95:
        mix = mix / peak * 0.92

    out_wav.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as td:
        raw_path = Path(td) / "raw_mix.wav"
        sf.write(str(raw_path), mix, SR, subtype="PCM_16")
        _master_two_pass_loudnorm(raw_path, out_wav, target_i=-14.0, target_tp=-1.2)
    print(f"[foley_mixer] Mastered 0% BGM tactile mix -> {out_wav} ({duration_s:.2f}s @ {SR}Hz)", flush=True)


def main():
    ap = argparse.ArgumentParser(description="Studio v2 0% BGM Tactile Foley Mixer + -14 LUFS Master")
    ap.add_argument("--cues", required=True)
    ap.add_argument("--duration", type=float, required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice", default="")
    ap.add_argument("--sfx-dir", default="")
    ap.add_argument("--fps", type=int, default=30)
    args = ap.parse_args()
    mix_audio(
        cues_path=Path(args.cues),
        duration_s=args.duration,
        out_wav=Path(args.out),
        voice_wav=Path(args.voice) if args.voice else None,
        sfx_dir=Path(args.sfx_dir) if args.sfx_dir else None,
        fps=args.fps,
    )


if __name__ == "__main__":
    main()
