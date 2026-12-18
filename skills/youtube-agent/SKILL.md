---
name: youtube-agent
description: >-
  Eleven zero-API-key YouTube channel operations workflows with 6 dependency-free Python 3 tools:
  scriptwriting off 21 hook formulas + 5-property hook scorer (yt-script), paired title+thumbnail
  linting (yt-package), transcript-to-EDL dead-air & retake cutter (yt-edit), retention CSV cliff
  diagnostics (yt-retention), own-channel median outlier discovery (yt-viral), long-to-Shorts
  extraction (yt-shorts), comment triage & pinned-reply drafting (yt-comment), capacity-sized
  content calendar (yt-plan), search SEO (yt-seo), validated chapters (yt-chapters), and single-fix
  channel audit (yt-audit). Use via /youtube-agent or for YouTube scripts, title/thumbnail pairing,
  retention graphs, dead-air EDLs, chapters, comments, or channel audits.
---

# YouTube Agent — 11 Channel Operations Skills + 6 Python Tools (`/youtube-agent`)

A self-contained, zero-API-key YouTube channel production & analytics suite adapted from **`Jakeschincariol/youtube-agent-skill`** (MIT License). Every script runs on standard Python 3 with **zero external dependencies**.

> **Nothing gets published automatically.** These workflows draft, score, lint, and diagnose; the creator reviews and uploads.
> **Language Rule:** Reply and draft scripts/titles/comments in the **user's language** (Arabic or English).

---

## 0. Portable Paths & Voice Profile

Resolve `$YT_AGENT` to this skill's directory (`~/.gemini/config/skills/youtube-agent` or `<repo>/skills/youtube-agent`):

- **Voice Profile (Read First):** Check `<workspace>/brand/about_me/voice.md` (shared with `/ytb-research`) OR `~/.claude/youtube/voice.md`. If neither exists, help the user initialize one from `./templates/voice.md` (or derive it from 3 of their existing transcripts).
- **Python 3 Tools:** All 6 tools live inside `./modules/<module>/` and run with bare `python` / `python3` (stdlib only, no venv required).

---

## 1. Mode Router (11 Sub-Skills — Read Module `SKILL.md` First)

Before running any workflow, **read its bundled `SKILL.md`** inside `./modules/`:

| Sub-Command / Intent | Module File | Bundled Tool / Data |
|---|---|---|
| **Write script + 5 scored hooks** (`yt-script`) | [./modules/yt-script/SKILL.md](./modules/yt-script/SKILL.md) | `hookscore.py`, `hooks.json` (21 formulas) |
| **Title + thumbnail as ONE pairing** (`yt-package`) | [./modules/yt-package/SKILL.md](./modules/yt-package/SKILL.md) | `title.py` (truncation, duplication, vagueness linter) |
| **Transcript -> Edit Decision List** (`yt-edit`) | [./modules/yt-edit/SKILL.md](./modules/yt-edit/SKILL.md) | `deadair.py` (SRT/VTT/Whisper JSON dead-air & retakes) |
| **Retention CSV cliff analysis** (`yt-retention`) | [./modules/yt-retention/SKILL.md](./modules/yt-retention/SKILL.md) | `retention.py` (hook leak, cliffs, slide vs transcript) |
| **Own-channel outlier discovery** (`yt-viral`) | [./modules/yt-viral/SKILL.md](./modules/yt-viral/SKILL.md) | `swipe.py` (ranks by multiple over each channel's median) |
| **Extract Shorts from long video** (`yt-shorts`) | [./modules/yt-shorts/SKILL.md](./modules/yt-shorts/SKILL.md) | Uses `../yt-script/hookscore.py` for new opening lines |
| **Comment triage & replies** (`yt-comment`) | [./modules/yt-comment/SKILL.md](./modules/yt-comment/SKILL.md) | 4-pile triage + pin recommendation in creator voice |
| **Capacity-sized weekly plan** (`yt-plan`) | [./modules/yt-plan/SKILL.md](./modules/yt-plan/SKILL.md) | Fits actual creator hours (anchor + fast + 3 Shorts) |
| **Search-focused description & SEO** (`yt-seo`) | [./modules/yt-seo/SKILL.md](./modules/yt-seo/SKILL.md) | 3 target queries, description, honest tag advice |
| **YouTube-validated chapters** (`yt-chapters`) | [./modules/yt-chapters/SKILL.md](./modules/yt-chapters/SKILL.md) | `chapters.py` (validates `0:00`, >=3 chapters, >=10 s spacing) |
| **Whole-channel audit -> ONE fix** (`yt-audit`) | [./modules/yt-audit/SKILL.md](./modules/yt-audit/SKILL.md) | Uses `../yt-package/title.py` + `../yt-script/hookscore.py` |

---

## 2. Direct Python Tool Quick Reference

```powershell
$YT_AGENT = "$HOME\.gemini\config\skills\youtube-agent"
python "$YT_AGENT\modules\yt-script\hookscore.py" --hook "Your opening line here"
python "$YT_AGENT\modules\yt-package\title.py" --title "Your Title" --thumb "THUMB TEXT"
python "$YT_AGENT\modules\yt-edit\deadair.py" transcript.srt --floor 0.35
python "$YT_AGENT\modules\yt-chapters\chapters.py" transcript.srt --target 8
python "$YT_AGENT\modules\yt-retention\retention.py" retention.csv --duration 600 --transcript transcript.srt
python "$YT_AGENT\modules\yt-viral\swipe.py" collected.json --min 2.0
```

---

## 3. Synergy With Other `My-Skills` Workflows

- **With `/ytb-research`:** `/ytb-research` excels at live YouTube Data API channel scanning, competitor pulse, thumbnail walls, and Arabic/English `script_check.py`. `/youtube-agent` adds zero-API-key **21-formula `hookscore.py`**, **title+thumbnail pairing lint (`title.py`)**, **YouTube Studio retention CSV cliff analysis (`retention.py`)**, **SRT dead-air EDL (`deadair.py`)**, **chapters (`chapters.py`)**, and **comment triage**.
- **With `/toon-video-studio` & `/style-short`:** Before animating or rendering a Short, score 5 opening hook candidates through `hookscore.py` and pair-lint the title + cover frame text with `title.py`.
- **Honest Limits:** `hookscore.py` is a heuristic calibrated on 74 real hooks (catches weak hooks reliably, not a guaranteed hit predictor). Never invent numbers; ask the user or omit missing stats.

---

## 4. License & Attribution

Bundled from [`Jakeschincariol/youtube-agent-skill`](https://github.com/Jakeschincariol/youtube-agent-skill) under the MIT License (see [`./LICENSE`](./LICENSE)).
