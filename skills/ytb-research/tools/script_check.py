#!/usr/bin/env python3
"""Bilingual (Arabic + English) viral script quality checker.
Adapted from ytb-research-skills/tools/script_check.py with full Arabic Unicode
word counting, Arabic weak-opener detection, and Arabic AI-cliche detection.

Usage:
  python scripts/script_check.py <script.md|.txt> [--wpm 150] [--short]
"""
from __future__ import annotations

import os
import re
import sys
from pathlib import Path

AI_TELLS_EN = [
    "delve", "tapestry", "testament to", "in today's fast-paced", "in today's world", "ever-evolving",
    "game-changer", "game changer", "revolutionize", "unlock the power", "unleash", "elevate your",
    "seamless", "seamlessly", "cutting-edge", "next level", "take it to the next level", "look no further",
    "whether you're", "imagine a world", "buckle up", "let's dive in", "dive into", "without further ado",
    "it's not just", "isn't just", "more than just", "the best part?", "here's the thing", "picture this",
    "say goodbye to", "say hello to", "transform the way", "embark", "journey", "realm", "landscape",
    "supercharge", "harness", "leverage", "robust", "crucial", "pivotal", "let that sink in", "this changes everything",
]

AI_TELLS_AR = [
    "في عالمنا اليوم", "في عالمنا المعاصر", "في عصرنا الحالي", "في ظل التطور المتسارع",
    "دعونا نغوص", "لنغوص في", "إطلاق العنان", "نقلة نوعية", "علاوة على ذلك",
    "جدير بالذكر", "مما لا شك فيه", "في الختام يمكننا القول", "لا يقتصر الأمر على",
    "يعد من أهم", "يمثل حجر الزاوية", "تجدر الإشارة", "رحلة استكشاف", "عالم مليء ب",
]

NOT_X_ITS_Y = re.compile(
    r"\b(it's|it is|this is|that's|this isn't|it isn't|that isn't)\s+(not\s+)?(just\s+|only\s+)?"
    r"(a |an |the )?[\w' -]{1,30}[.,;:—–-]+\s*(it's|it is|this is|that's)\b"
)

WEAK_OPENERS_EN = [
    "hey guys", "hi guys", "welcome back", "in this video", "today we're going to",
    "today i'm going to", "have you ever wondered", "did you know", "hello everyone", "what's up",
]

WEAK_OPENERS_AR = [
    "السلام عليكم", "أهلا بكم", "أهلاً بكم", "اهلا بكم", "مرحبا بكم", "مرحباً بكم",
    "في هذا الفيديو", "اليوم سنتحدث عن", "اليوم راح نتكلم", "اليوم سوف نتعرف",
    "لا تنسوا الاشتراك", "لا تنسى اللايك", "هل تساءلت يوما", "هل تساءلت يوماً",
]

WORD_RE = re.compile(r"[\u0600-\u06FF]+|[A-Za-z0-9][A-Za-z0-9'%$.:-]*")
AR_DIACRITICS = re.compile(r"[\u064B-\u065F\u0670]")


def _outro_line() -> str:
    root = Path(__file__).resolve().parent.parent
    for candidate in (root / "brand" / "outro.txt", root / "ytb-research-skills" / "brand" / "outro.txt"):
        if candidate.is_file():
            return candidate.read_text(encoding="utf-8").strip().lower().replace(",", "").replace("،", "")
    return ""


def load(path: str) -> list[dict]:
    text = Path(path).read_text(encoding="utf-8-sig")
    parts: list[dict] = []
    cur: dict | None = None
    started = False
    for line in text.splitlines():
        s = line.strip()
        head = re.match(r"^(##\s+(.+)|===\s*(.+?)\s*===)$", s)
        if head:
            started = True
            cur = {"name": (head.group(2) or head.group(3)).strip(), "lines": []}
            parts.append(cur)
            continue
        if not started or not s or s == "---" or s.startswith("#") or s.startswith(">"):
            continue
        assert cur is not None
        cur["lines"].append(s)
    if not parts:
        parts = [{"name": "script", "lines": [l.strip() for l in text.splitlines() if l.strip()]}]
    return parts


def clean(s: str) -> str:
    s = re.sub(r"<break[^>]*/>", " ", s)
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = AR_DIACRITICS.sub("", s)
    return s.replace("…", ", ").replace("’", "'").replace("“", '"').replace("”", '"')


def words(s: str) -> list[str]:
    return WORD_RE.findall(clean(s))


def main() -> int:
    if len(sys.argv) < 2 or sys.argv[1] in ("-h", "--help"):
        print(__doc__)
        return 0 if len(sys.argv) >= 2 else 2
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    args = sys.argv[1:]
    wpm = float(args[args.index("--wpm") + 1]) if "--wpm" in args else 145.0
    short = "--short" in args
    script_path = next(a for i, a in enumerate(args) if not a.startswith("--") and (i == 0 or args[i - 1] != "--wpm"))

    parts = load(script_path)
    outro_line = _outro_line()
    res: list[tuple[str, str, str]] = []

    def add(level: str, check: str, msg: str) -> None:
        res.append((level, check, msg))

    t = 0.0
    timeline: list[tuple[float, str, int]] = []
    for p in parts:
        n = sum(len(words(l)) for l in p["lines"])
        timeline.append((t, p["name"], n))
        t += (n / wpm) * 60.0
    total = t

    all_lines = [(p["name"], l) for p in parts for l in p["lines"]]
    if not all_lines:
        add("FAIL", "script", "no spoken lines found")
    else:
        first_clean = clean(all_lines[0][1]).lower().strip(' "«»\'')
        for o in WEAK_OPENERS_EN + WEAK_OPENERS_AR:
            if first_clean.startswith(o):
                add("FAIL", "hook", f"opens with weak opener '{o}': start immediately on tension, result, or surprise")
        first_wc = len(words(all_lines[0][1]))
        if short and first_wc > 12:
            add("WARN", "hook", f"first line is {first_wc} words; a short/reel hook should hit in ~6-10 words")

    for name, line in all_lines:
        c = clean(line)
        low = c.lower()
        for p in AI_TELLS_EN:
            if re.search(r"\b" + re.escape(p) + r"\b", low):
                add("WARN", "ai-tell", f"[{name}] '{p}': replace with concrete human wording")
        for p in AI_TELLS_AR:
            if p in c:
                add("WARN", "ai-tell", f"[{name}] عبارة آلية '{p}': استبدلها بصياغة بشرية مباشرة")
        if NOT_X_ITS_Y.search(low):
            add("WARN", "ai-tell", f"[{name}] \"it's not X, it's Y\" shape: just say Y directly")
        for s in re.split(r"[.!?؟]+", c):
            n = len(words(s))
            if n > 25:
                add("WARN", "ear", f"[{name}] {n}-word sentence — split for spoken rhythm: '{s.strip()[:60]}...'")
        if re.search(r"\b\d[\d,.]*\s?(%|x\b|percent|million|billion|k\b|مليون|ألف|بالمئة)|\$\d", low):
            add("INFO", "claim", f"[{name}] number claim — verify fact and plan on-screen proof: '{line[:60]}'")

    spoken = " ".join(clean(l) for _, l in all_lines)
    n_then = len(re.findall(r"\band then\b", spoken, re.I))
    if n_then >= 2:
        add("WARN", "flow", f"'and then' x{n_then}: link beats with 'but' or 'so' instead")

    if not short and total > 180:
        tease = re.search(
            r"\b(later|at the end|in a second|coming up|wait till|but first|the best part)\b|في النهاية|بعد شوي|الأهم جاي|قبل ما نخلص",
            spoken, re.I,
        )
        if not tease:
            add("WARN", "rehook", "long video with no retention tease; add an open loop near hook or 2-3 min")

    tail = clean(" ".join(l for _, l in all_lines[-3:])).lower().replace(",", "").replace("،", "")
    if outro_line and outro_line not in re.sub(r"\s+", " ", tail):
        add("FAIL", "outro", f"last lines don't end with your locked outro from brand/outro.txt: '{outro_line}'")

    total_words = sum(len(words(l)) for _, l in all_lines)
    print(f"Spoken: {total_words} words, ~{int(total // 60)}:{int(total % 60):02d} at {wpm:.0f} wpm")
    for start, name, n in timeline:
        print(f"  {int(start // 60)}:{int(start % 60):02d}  {name}  ({n} words)")
    print()
    for level, check, msg in res:
        print(f"{level:4} {check:8} {msg}")
    fails = sum(1 for r in res if r[0] == "FAIL")
    warns = sum(1 for r in res if r[0] == "WARN")
    print(f"\n{fails} fail, {warns} warn")
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(main())
