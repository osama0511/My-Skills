"""PR-05: Bulletproof Arabic Diacritic Word Alignment, Normalization & Windows UTF-8 Stdout Fix.

Fixes three concrete production failures:
  1. scripts/voice.py:40 — `re.match(r"[\\w'’]", ch)` drops all Unicode Mn combining marks
     (Arabic tashkeel U+064B-U+065F, U+0670, U+0610-U+061A, U+06D6-U+06ED), shattering
     9 diacritized Arabic words into 33+ broken fragments and leaking harakat into `p`.
  2. scripts/words.py:45-52 — `norm()` fails to normalize Alef variants (أ/إ/آ/ٱ),
     Taa-Marbuta (ة->ه), Alef-Maqsura (ى->ي), Hamza carriers (ؤ/ئ), and Tatweel (ـ U+0640),
     and abandons script alignment whenever Whisper splits/merges words (`a1-a0 != b1-b0`).
  3. scripts/words.py:57 & scripts/voice.py:64 — Printing diacritized Arabic + Alef Wasla (ٱ)
     + multiplier (×) crashes on Windows PowerShell default cp1256/cp1252 consoles.

Usage (isolated inside PR-05):
  python -I arabic_words_v2.py --self-test
  python -I arabic_words_v2.py --transcribe ../../voices/forbidden_beast_master.wav --out out/words_v2.json
"""
from __future__ import annotations

import argparse
import difflib
import io
import json
import pathlib
import re
import sys
import time
import unicodedata
from typing import Any


# Complete Arabic combining marks + Tatweel + Alef Wasla character classes
ARABIC_DIACRITIC_RE = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]")
ARABIC_TATWEEL = "\u0640"
ALEF_VARIANTS_RE = re.compile(r"[\u0622\u0623\u0625\u0671\u0672\u0673]")
PUNCT_CHARS = set(".,!?;:،؛؟…\"“”«»()[]{}—–")

# Token regex supporting full Arabic words with stacked diacritics, Tatweel, Alef Wasla,
# Latin words, and mixed multiplier tokens like 10× / 0.5x / 100% / ١٠×.
TOKEN_V2_RE = re.compile(
    r"([0-9\u0660-\u0669]+(?:[.,][0-9\u0660-\u0669]+)?[×xX%°+]?|"
    r"[\w\u0610-\u061A\u0640\u064B-\u065F\u0670\u0671\u06D6-\u06ED'’-]+)"
    r"([^\w\u0610-\u061A\u0640\u064B-\u065F\u0670\u0671\u06D6-\u06ED\s'’-]*)"
)

FORBIDDEN_BEAST_SCRIPT = """رَفَضَتْنِي كُلُّ الوُحُوشِ الأُسْطُورِيَّةِ، إِلَّا الوَحْشَ المَمْنُوعَ تَحْتَ الأَرْضِ!
فِي يَوْمِ الِاخْتِبَارِ، يَرْتَبِطُ كُلُّ مُقَاتِلٍ بِوَحْشٍ يَمْنَحُهُ قُوَّتَهُ الخَارِقَةَ.
حَصَلَ خَصْمِي عَلَى تِنِّينِ الصَّاعِقَةِ، وَسَخِرَتِ القَاعَةُ حِينَ خَرَجْتُ خَالِيَ اليَدَيْنِ!
حَتَّى أَضْعَفُ الوُحُوشِ لَمْ يَقْبَلْ بِكَ!
لَا مَكَانَ لِفَاشِلٍ بَيْنَ الفُرْسَانِ!
لَكِنْ قَبْلَ أَنْ أُغَادِرَ الحَلَبَةَ، انْشَقَّتِ الأَرْضُ تَحْتَ قَدَمَيَّ...
وَتَصَاعَدَ دُخَانٌ أَسْوَدُ أَطْفَأَ نِيرَانَ التَّنَانِينِ كُلِّهَا!
تَرَاجَعُوا فَوْراً! لَقَدِ انْكَسَرَ خَتْمُ القَبْوِ الأَسْوَدِ! ذَلِكَ الوَحْشُ يَلْتَهِمُ حَتَّى قُوَى التَّنَانِينِ!
أَلْفُ عَامٍ وَأَنَا أَنْتَظِرُ قَلْباً لَا يَرْتَجِفُ أَمَامَ الظَّلَامِ... هَلْ تَقْبَلُ عَقْدِي أَيُّهَا الفَتَى؟
قُلْتُ نَعَمْ، فَانْدَمَجَ الظَّلَامُ فِي ذِرَاعِي! ظَنَّ خَصْمِي أَنَّنِي فَقَدْتُ السَّيْطَرَةَ، فَأَطْلَقَ نَحْوِي أَقْوَى صَاعِقَةٍ عَرَفَتْهَا الحَلَبَةُ!
تَتَجَرَّأُ عَلَى تَحَدِّي مَلِكِ الأَعْمَاقِ بِبَرْقٍ ضَعِيفٍ؟ ابْتَلِعْ عَاصِفَتَهُ يَا فَتَى!
امْتَصَّتْ يَدِي الصَّاعِقَةَ كَامِلَةً، ثُمَّ أَعَدْتُهَا إِلَيْهِ مُضَاعَفَةً عَشْرَ مَرَّاتٍ! انْهَارَتِ الحَلَبَةُ، وَجَثَا تِنِّينُهُ خَوْفاً عَلَى رُكْبَتَيْهِ!
ظَنُّوا أَنَّ الوُحُوشَ رَفَضَتْنِي لِأَنَّنِي ضَعِيفٌ، لَكِنَّ الحَقِيقَةَ، أَنَّهَا هَرَبَتْ لِأَنَّ مَلِكَهَا كَانَ يَخْتَارُنِي!"""


def ensure_utf8_stdio() -> None:
    """Prevent Windows cp1256/cp1252 UnicodeEncodeError when printing Arabic/Alef-Wasla/×."""
    for name in ("stdout", "stderr"):
        stream = getattr(sys, name, None)
        if stream is None:
            continue
        enc = (getattr(stream, "encoding", "") or "").lower().replace("_", "-")
        if enc != "utf-8":
            if hasattr(stream, "reconfigure"):
                try:
                    stream.reconfigure(encoding="utf-8", errors="replace")
                    continue
                except Exception:
                    pass
            if hasattr(stream, "buffer"):
                setattr(sys, name, io.TextIOWrapper(stream.buffer, encoding="utf-8", errors="replace", line_buffering=True))


def is_combining_mark(ch: str) -> bool:
    if not ch:
        return False
    return unicodedata.category(ch) in ("Mn", "Mc")


def is_word_char_v2(ch: str, prev_ch: str = "") -> bool:
    """Return True if `ch` belongs inside a word token (letters, digits, combining tashkeel, tatweel, 10×)."""
    if not ch or ch.isspace():
        return False
    if is_combining_mark(ch):
        return True
    if ch == ARABIC_TATWEEL or ch == "\u0671":  # Tatweel or Alef Wasla
        return True
    if ch in ("'", "’", "-"):
        return True
    if ch in ("×", "%", "°") and prev_ch and (prev_ch.isdigit() or "\u0660" <= prev_ch <= "\u0669"):
        return True
    if re.match(r"\w", ch):
        return True
    return False


def align_chars_to_words_legacy(
    characters: list[str],
    starts: list[float],
    ends: list[float],
) -> list[dict[str, Any]]:
    """Exact reproduction of production scripts/voice.py:37-53 for BEFORE benchmarking."""
    words: list[dict[str, Any]] = []
    cur: dict[str, Any] | None = None
    for ch, s, e in zip(characters, starts, ends):
        if re.match(r"[\w'’]", ch):
            if cur is None:
                cur = {"w": "", "s": s, "e": e, "p": ""}
            cur["w"] += ch
            cur["e"] = e
        else:
            if cur is not None:
                words.append(cur)
                cur = None
            if words and ch.strip():
                words[-1]["p"] += ch
    if cur:
        words.append(cur)
    for w in words:
        w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    return words


def align_chars_to_words_v2(
    characters: list[str],
    starts: list[float],
    ends: list[float],
) -> list[dict[str, Any]]:
    """Diacritic-safe character alignment (fixes scripts/voice.py:40 combining-mark fragmentation)."""
    words: list[dict[str, Any]] = []
    cur: dict[str, Any] | None = None
    prev_ch = ""
    for ch, s, e in zip(characters, starts, ends):
        if is_word_char_v2(ch, prev_ch):
            if cur is None:
                cur = {"w": "", "s": s, "e": e, "p": ""}
            cur["w"] += ch
            cur["e"] = e
        else:
            if cur is not None:
                words.append(cur)
                cur = None
            if words and ch.strip():
                words[-1]["p"] += ch
        prev_ch = ch
    if cur:
        words.append(cur)
    for w in words:
        w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    return words


def normalize_arabic_legacy(s: str) -> str:
    """Exact reproduction of production scripts/words.py:46."""
    return re.sub(r"[^\w]", "", re.sub(r"[\u064B-\u065F\u0670]", "", s.lower()))


def normalize_arabic_v2(s: str) -> str:
    """Full Arabic orthographic normalization for robust Whisper <-> diacritized script alignment.

    Handles:
      - All Unicode Mn/Mc combining marks (fatha/damma/kasra/shadda/sukun/tanween/superscript alef/quranic marks)
      - Tatweel / Kashida (U+0640)
      - Alef variants: أ إ آ ٱ (Alef Wasla U+0671) -> ا
      - Taa-Marbuta ة -> ه
      - Alef-Maqsura ى -> ي
      - Hamza carriers: ؤ -> و, ئ -> ي, standalone ء removed
      - Eastern Arabic digits ٠-٩ -> 0-9
    """
    if not s:
        return ""
    s = unicodedata.normalize("NFKC", s)
    # Strip all combining marks (Mn/Mc) + Tatweel
    s = "".join(ch for ch in s if unicodedata.category(ch) not in ("Mn", "Mc") and ch != ARABIC_TATWEEL)
    s = ALEF_VARIANTS_RE.sub("ا", s)
    s = s.replace("ة", "ه").replace("ى", "ي").replace("ؤ", "و").replace("ئ", "ي").replace("ء", "")
    # Fold Eastern Arabic digits to ASCII digits
    s = s.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))
    s = s.lower()
    return re.sub(r"[^\w]", "", s)


def tokenize_script_v2(script_text: str) -> list[tuple[str, str]]:
    """Tokenize diacritized Arabic/mixed script into (word, trailing_punct) preserving every mark."""
    out: list[tuple[str, str]] = []
    for raw in script_text.split():
        m = TOKEN_V2_RE.fullmatch(raw)
        if m:
            out.append((m.group(1), m.group(2)))
        else:
            # Strip leading punctuation if any, keep core word and trailing punct
            lead = 0
            while lead < len(raw) and raw[lead] in PUNCT_CHARS:
                lead += 1
            trail = len(raw)
            while trail > lead and raw[trail - 1] in PUNCT_CHARS:
                trail -= 1
            core = raw[lead:trail] or raw
            punct = raw[trail:]
            out.append((core, punct))
    return out


def match_words_to_script_legacy(heard_words: list[dict[str, Any]], script_text: str) -> dict[str, Any]:
    """Exact reproduction of production scripts/words.py:44-53."""
    words = [dict(w) for w in heard_words]
    toks = re.findall(r"([\w\u064B-\u065F\u0670'’-]+)([^\w\u064B-\u065F\u0670\s'’-]*)", script_text)
    a_norm = [normalize_arabic_legacy(w["w"]) for w in words]
    b_norm = [normalize_arabic_legacy(t[0]) for t in toks]
    sm = difflib.SequenceMatcher(a=a_norm, b=b_norm, autojunk=False)
    restored = 0
    for tag, a0, a1, b0, b1 in sm.get_opcodes():
        if tag in ("equal", "replace") and a1 - a0 == b1 - b0:
            for k in range(a1 - a0):
                words[a0 + k]["w"], words[a0 + k]["p"] = toks[b0 + k]
                restored += 1
    return {
        "ratio": round(sm.ratio(), 4),
        "script_tokens": len(toks),
        "heard_tokens": len(words),
        "restored_words": restored,
        "output_words": words,
    }


def match_words_to_script_v2(heard_words: list[dict[str, Any]], script_text: str) -> dict[str, Any]:
    """Normalized & span-interpolated Whisper <-> diacritized script alignment."""
    toks = tokenize_script_v2(script_text)
    a_norm = [normalize_arabic_v2(w["w"]) for w in heard_words]
    b_norm = [normalize_arabic_v2(t[0]) for t in toks]
    sm = difflib.SequenceMatcher(a=a_norm, b=b_norm, autojunk=False)

    aligned: list[dict[str, Any]] = []
    exact_matches = 0
    interpolated = 0

    for tag, a0, a1, b0, b1 in sm.get_opcodes():
        if tag == "equal":
            for k in range(a1 - a0):
                src = heard_words[a0 + k]
                tw, tp = toks[b0 + k]
                aligned.append({"w": tw, "s": round(src["s"], 3), "e": round(src["e"], 3), "p": tp})
                exact_matches += 1
        elif tag == "replace":
            n_a, n_b = a1 - a0, b1 - b0
            if n_a == n_b:
                for k in range(n_a):
                    src = heard_words[a0 + k]
                    tw, tp = toks[b0 + k]
                    aligned.append({"w": tw, "s": round(src["s"], 3), "e": round(src["e"], 3), "p": tp})
                    exact_matches += 1
            else:
                # Proportionally map heard audio span [span_s, span_e] onto script tokens by base-letter weight
                span_s = heard_words[a0]["s"]
                span_e = heard_words[a1 - 1]["e"]
                span_dur = max(0.04, span_e - span_s)
                weights = [max(1, len(normalize_arabic_v2(toks[b0 + k][0]))) for k in range(n_b)]
                total_w = sum(weights)
                cursor = span_s
                for k in range(n_b):
                    dt = span_dur * (weights[k] / total_w)
                    tw, tp = toks[b0 + k]
                    aligned.append({"w": tw, "s": round(cursor, 3), "e": round(cursor + dt, 3), "p": tp})
                    cursor += dt
                    interpolated += 1
        elif tag == "insert":
            # Script word missed by Whisper (e.g. fast preposition): borrow tiny slice from neighbor boundary
            prev_e = aligned[-1]["e"] if aligned else (heard_words[a0]["s"] if a0 < len(heard_words) else 0.0)
            next_s = heard_words[a0]["s"] if a0 < len(heard_words) else prev_e + 0.12
            span_s = prev_e
            span_e = max(prev_e + 0.06, next_s)
            n_b = b1 - b0
            dt = (span_e - span_s) / max(1, n_b)
            for k in range(n_b):
                tw, tp = toks[b0 + k]
                aligned.append({"w": tw, "s": round(span_s + k * dt, 3), "e": round(span_s + (k + 1) * dt, 3), "p": tp})
                interpolated += 1
        elif tag == "delete":
            # Extra hallucinated Whisper fragment not present in authoritative script: drop cleanly
            continue

    return {
        "ratio": round(sm.ratio(), 4),
        "script_tokens": len(toks),
        "heard_tokens": len(heard_words),
        "restored_words": len(aligned),
        "exact_or_1to1_matches": exact_matches,
        "interpolated_words": interpolated,
        "output_words": aligned,
    }


def simulate_elevenlabs_alignment(text: str, char_dur: float = 0.05) -> tuple[list[str], list[float], list[float]]:
    """Create deterministic per-character timestamps identical in schema to ElevenLabs `/with-timestamps`."""
    chars = list(text)
    starts = [round(i * char_dur, 4) for i in range(len(chars))]
    ends = [round((i + 1) * char_dur, 4) for i in range(len(chars))]
    return chars, starts, ends


def load_wav_16k_mono_float32(wav_path: pathlib.Path):
    """Load any PCM/float WAV as 16kHz mono float32 via scipy (bypasses PyAV metadata_errors mismatch)."""
    import numpy as np
    from scipy.io import wavfile
    from scipy.signal import resample_poly
    from math import gcd

    sr, data = wavfile.read(str(wav_path))
    if data.dtype == np.int16:
        x = data.astype(np.float32) / 32768.0
    elif data.dtype == np.int32:
        x = data.astype(np.float32) / 2147483648.0
    elif data.dtype == np.uint8:
        x = (data.astype(np.float32) - 128.0) / 128.0
    else:
        x = data.astype(np.float32)
    if x.ndim == 2:
        x = x.mean(axis=1)
    if sr != 16000:
        g = gcd(sr, 16000)
        x = resample_poly(x, 16000 // g, sr // g).astype(np.float32)
    return x


def transcribe_and_align(
    wav_path: pathlib.Path,
    script_text: str,
    model_name: str = "medium",
    out_json: pathlib.Path | None = None,
) -> dict[str, Any]:
    """Run local faster-whisper and compare legacy scripts/words.py vs arabic_words_v2.py alignment."""
    from faster_whisper import WhisperModel

    t0 = time.time()
    audio_16k = load_wav_16k_mono_float32(wav_path)
    model = WhisperModel(model_name, device="cpu", compute_type="int8", local_files_only=True)
    segs, _ = model.transcribe(audio_16k, word_timestamps=True, vad_filter=False, language="ar")
    heard_raw = [w for s in segs for w in s.words]
    elapsed = time.time() - t0

    heard_words: list[dict[str, Any]] = []
    for w in heard_raw:
        m = TOKEN_V2_RE.search(w.word.strip())
        if not m:
            continue
        heard_words.append({"w": m.group(1), "s": round(w.start, 3), "e": round(w.end, 3), "p": m.group(2).strip()})

    legacy_res = match_words_to_script_legacy(heard_words, script_text)
    v2_res = match_words_to_script_v2(heard_words, script_text)

    summary = {
        "wav": str(wav_path),
        "model": model_name,
        "transcribe_sec": round(elapsed, 2),
        "heard_count": len(heard_words),
        "script_count": v2_res["script_tokens"],
        "legacy_match_ratio_pct": round(legacy_res["ratio"] * 100, 2),
        "v2_match_ratio_pct": round(v2_res["ratio"] * 100, 2),
        "legacy_restored_words": legacy_res["restored_words"],
        "v2_restored_words": v2_res["restored_words"],
        "v2_exact_or_1to1": v2_res["exact_or_1to1_matches"],
        "v2_interpolated": v2_res["interpolated_words"],
        "heard_raw": heard_words,
        "words_v2": v2_res["output_words"],
    }
    if out_json is not None:
        out_json.parent.mkdir(parents=True, exist_ok=True)
        out_json.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary


def run_self_test() -> dict[str, Any]:
    """Run deterministic BEFORE vs AFTER tests covering all Arabic RTL/diacritic/Windows failure modes."""
    hook = "رَفَضَتْنِي كُلُّ الوُحُوشِ الأُسْطُورِيَّةِ، إِلَّا الوَحْشَ المَمْنُوعَ تَحْتَ الأَرْضِ!"
    chars, starts, ends = simulate_elevenlabs_alignment(hook)
    hook_legacy = align_chars_to_words_legacy(chars, starts, ends)
    hook_v2 = align_chars_to_words_v2(chars, starts, ends)
    hook_legacy_diac_in_p = sum(1 for w in hook_legacy if any(is_combining_mark(c) for c in w["p"]))
    hook_v2_diac_in_p = sum(1 for w in hook_v2 if any(is_combining_mark(c) for c in w["p"]))

    # Full 143-word Forbidden Beast script alignment test
    fc, fs, fe = simulate_elevenlabs_alignment(FORBIDDEN_BEAST_SCRIPT.replace("\n", " "))
    full_legacy = align_chars_to_words_legacy(fc, fs, fe)
    full_v2 = align_chars_to_words_v2(fc, fs, fe)

    # Adverse stress test: Alef Wasla (ٱ), Tatweel (ـ), stacked Shadda+Tanween, mixed 10×, 120s+ 260-word script
    adverse_line = "المُحَـرَّمُ ٱلْأَعْظَمُ أَعَدْتُهَا 10× مَرَّاتٍ! إِنَّهَا ٱلْقُوَّةُ ٱلْخَارِقَةُ فِي ٱلْقَبْوِ ٱلْأَسْوَدِ."
    adverse_long = " ".join([adverse_line] * 25)  # 250+ dense diacritized words (~125s narration)
    ac, as_, ae = simulate_elevenlabs_alignment(adverse_long)
    adv_legacy = align_chars_to_words_legacy(ac, as_, ae)
    adv_v2 = align_chars_to_words_v2(ac, as_, ae)

    # Simulated Whisper output WITH word-split ("اعدتها" -> "اعدت" + "ها") & orthographic drift (ة/ه, ى/ي, missing hamzas/tatweel/Alef-Wasla)
    sim_whisper_tokens = [
        "المحرم", "الاعظم", "اعدت", "ها", "10×", "مرات",
        "انها", "القوه", "الخارقه", "في", "القبو", "الاسود",
    ]
    sim_heard = [{"w": tok, "s": round(i * 0.35, 3), "e": round((i + 1) * 0.35 - 0.04, 3), "p": ""} for i, tok in enumerate(sim_whisper_tokens)]
    norm_legacy = match_words_to_script_legacy(sim_heard, adverse_line)
    norm_v2 = match_words_to_script_v2(sim_heard, adverse_line)
    # Also 1:1 count comparison (exact normalization ratio test)
    sim_whisper_1to1 = [
        "المحرم", "الاعظم", "اعدتها", "10×", "مرات",
        "انها", "القوه", "الخارقه", "في", "القبو", "الاسود",
    ]
    sim_heard_1to1 = [{"w": tok, "s": round(i * 0.4, 3), "e": round((i + 1) * 0.4 - 0.04, 3), "p": ""} for i, tok in enumerate(sim_whisper_1to1)]
    norm_1to1_legacy = match_words_to_script_legacy(sim_heard_1to1, adverse_line)
    norm_1to1_v2 = match_words_to_script_v2(sim_heard_1to1, adverse_line)

    # Windows cp1256 & cp1252 console encoding crash proof
    cp_crashes: dict[str, str] = {}
    for enc in ("cp1256", "cp1252"):
        try:
            adverse_line.encode(enc)
            cp_crashes[enc] = "no_error"
        except UnicodeEncodeError as exc:
            cp_crashes[enc] = f"UnicodeEncodeError: {exc}"
    utf8_ok = True
    try:
        buf = io.BytesIO()
        wrapper = io.TextIOWrapper(buf, encoding="utf-8", errors="replace")
        wrapper.write(adverse_line + "\n")
        wrapper.flush()
        decoded = buf.getvalue().decode("utf-8").strip()
        utf8_ok = decoded == adverse_line
    except Exception:
        utf8_ok = False

    results = {
        "hook_9_words": {
            "expected_words": 9,
            "legacy_voice_py_word_count": len(hook_legacy),
            "v2_word_count": len(hook_v2),
            "legacy_diacritics_leaked_to_p": hook_legacy_diac_in_p,
            "v2_diacritics_leaked_to_p": hook_v2_diac_in_p,
            "legacy_sample_fragments": [w["w"] + w["p"] for w in hook_legacy[:12]],
            "v2_words": [w["w"] + w["p"] for w in hook_v2],
            "passed": len(hook_v2) == 9 and hook_v2_diac_in_p == 0,
        },
        "full_143_words": {
            "expected_words": 143,
            "legacy_voice_py_word_count": len(full_legacy),
            "v2_word_count": len(full_v2),
            "passed": len(full_v2) == 143,
        },
        "adverse_125s_stress": {
            "expected_words": 275,
            "legacy_voice_py_word_count": len(adv_legacy),
            "v2_word_count": len(adv_v2),
            "passed": len(adv_v2) == 275,
        },
        "arabic_normalization_adverse": {
            "script": adverse_line,
            "1to1_legacy_words_py_ratio_pct": round(norm_1to1_legacy["ratio"] * 100, 2),
            "1to1_v2_ratio_pct": round(norm_1to1_v2["ratio"] * 100, 2),
            "split_legacy_words_py_ratio_pct": round(norm_legacy["ratio"] * 100, 2),
            "split_v2_ratio_pct": round(norm_v2["ratio"] * 100, 2),
            "split_legacy_restored_words": norm_legacy["restored_words"],
            "split_v2_restored_words": norm_v2["restored_words"],
            "passed": norm_1to1_v2["ratio"] == 1.0 and norm_v2["restored_words"] == 11,
        },
        "windows_console_encoding": {
            "legacy_cp1256": cp_crashes["cp1256"],
            "legacy_cp1252": cp_crashes["cp1252"],
            "v2_utf8_roundtrip_ok": utf8_ok,
            "passed": utf8_ok and cp_crashes["cp1256"].startswith("UnicodeEncodeError"),
        },
    }
    return results


def main() -> None:
    ensure_utf8_stdio()
    ap = argparse.ArgumentParser(description="PR-05 Arabic Diacritic Alignment & Normalization V2")
    ap.add_argument("--self-test", action="store_true", help="Run BEFORE vs AFTER unit & adverse stress tests")
    ap.add_argument("--transcribe", type=str, default="", help="WAV path to transcribe via faster-whisper & align")
    ap.add_argument("--model", type=str, default="medium", help="faster-whisper model (default: medium)")
    ap.add_argument("--out", type=str, default="", help="Output JSON path")
    args = ap.parse_args()

    out_data: dict[str, Any] = {}
    if args.self_test or not args.transcribe:
        st = run_self_test()
        out_data["self_test"] = st
        print("=== PR-05 ARABIC_WORDS_V2 SELF-TEST ===")
        print(json.dumps(st, ensure_ascii=False, indent=2))
        if not all(v["passed"] for v in st.values()):
            sys.exit(1)

    if args.transcribe:
        wav_p = pathlib.Path(args.transcribe)
        res = transcribe_and_align(
            wav_p,
            FORBIDDEN_BEAST_SCRIPT,
            model_name=args.model,
            out_json=pathlib.Path(args.out) if args.out else None,
        )
        out_data["transcribe"] = {k: v for k, v in res.items() if k not in ("heard_raw", "words_v2")}
        print("\n=== REAL FASTER-WHISPER ALIGNMENT BENCHMARK (forbidden_beast_master.wav) ===")
        print(json.dumps(out_data["transcribe"], ensure_ascii=False, indent=2))
        print("\nFirst 12 aligned words (Hook + start of Trial):")
        for w in res["words_v2"][:12]:
            print(f"  {w['s']:6.3f}-{w['e']:6.3f}  {w['w']}{w['p']}")


if __name__ == "__main__":
    main()
