# The Sound: Voice, Music, Effects & Mastering

Every script in `kit/scripts/` reads `src/films/<name>/`, writes to `public/<name>/` and `out/<name>/`, and takes `--film <name>`. Always run Python scripts with the unified `/rea-video` venv:

```powershell
$PY = "$HOME\.gemini\config\skills\rea-video\.venv\Scripts\python.exe"   # macOS/Linux: $HOME/.gemini/config/skills/rea-video/.venv/bin/python
```

> **Antigravity Multimodal Superpower:** Unlike Claude Code (which could only read loudness/tone numbers), **you CAN listen directly to `voice.wav`, `music.mp3`, `sfx/*.wav`, and `*_mix.mp4` using `read_file`!** Always listen to verify natural cadence, Arabic/English pronunciation, absence of metallic stretch artifacts, and true music mood — and still ask the user to confirm final taste by ear before publishing.

> **Cost Rule:** Never call ElevenLabs (`voice.py`, `music.py`, `sfx.py`) without stating the estimated credit cost first and receiving explicit user approval! Keys live ONLY in `ELEVENLABS_API_KEY` or `<project>\.env` and are NEVER printed.

---

## 1. The Voice (Zero-Cost Options First!)

### Option A — User's Own Recording (Recommended for Both Arabic & English)
A real human voice is the biggest differentiator over generic AI channels. Record on any decent mic in a quiet room, drop the file into the project, and time every word locally for free:

```powershell
& $PY -I scripts\words.py --film <name> "path\to\take.wav"
```
- Converts to `public/<name>/voice.wav` and aligns every word with `faster-whisper` against `script.txt` -> writes `src/films/<name>/words.json`.
- For **Arabic** voice files, verify `words.json` alignment carefully (and inspect `words.py` — pass or set `language="ar"` if Whisper mis-detects short clips, and listen with `read_file`!).

### Option B — Free Offline Multi-Voice TTS (English: Kokoro-82M via `/toon-video-studio`)
If the user wants free offline English narration without ElevenLabs credits and has Engine C (`stickman-blender/kit/voice.py`) installed, Kokoro-82M generates natural multi-voice English WAVs locally with auto-WPM calibration, which you then drop into `words.py`.

### Option C — ElevenLabs (Paid — Ask First!)
Write `src/films/<name>/voice.json`:
```json
{
  "voice_id": "<voice_id unlike the reference narrator>",
  "model": "eleven_multilingual_v2",
  "settings": {"stability": 0.4, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": true, "speed": 1.15}
}
```
Quote cost (`up to 1 credit/char` for v2; Flash/Turbo half), get user OK, then run:
```powershell
& $PY -I scripts\voice.py --film <name>
```
- Cached: re-running with identical text & settings is free. Exact cost is read from ElevenLabs history.
- **Set `speed` BEFORE the first take** from the reference's WPM *while talking*.
- **Pauses (`tighten.py`):** ElevenLabs inserts pauses after commas/periods. If the reference narrator barely pauses, run a dry run first:
  ```powershell
  & $PY -I scripts\tighten.py --film <name>
  ```
  - Apply `--close` **ONLY on a fresh take BEFORE building shots** (because `--close` shifts every word timestamp earlier).
  - Never exceed `--max 1.15` without user approval, keep `voice_orig.wav` untouched, and **listen to `voice.wav` vs `voice_orig.wav` via `read_file`** right away to guarantee zero robotic artifacts!
- **Tone (`tone.py`):** Compares low/presence/air against the reference. Keep `voice_eq` within `±3 dB` per band; never chase a real-mic spectrum on a TTS voice blindly.

---

## 2. The Music Bed (Matches `YOURS` Mood + `KEEP` Mix Level)

- **Free / User-Owned / CC0 Track (Recommended):** Drop licensed or CC0 instrumental music at `public/<name>/music.mp3`, then inspect its steady region for free:
  ```powershell
  & $PY -I scripts\music.py --film <name> --check
  ```
- **Pure Foley / No Music:** If the user's brand (`YOURS` pile) uses no background music (e.g., pure tactile Foley / Arabic educational), set no bed and skip music matching!
- **ElevenLabs Music (Paid — Ask First! ~1,000 credits/min):**
  ```powershell
  & $PY -I scripts\music.py --film <name> "<YOURS mood, genre, instruments, tempo, key, steady from first second to last, no intro, no drops, no ending, instrumental>"
  ```
  - Set `music_start` in `sound.json` to skip fade-in; if shorter than the film, loop cleanly on a bar line with a `0.25 s` crossfade.
  - Listen with `read_file` AND verify mood with `/rea-video`'s `listen.py` before mixing.

---

## 3. Sound Effects (`public/<name>/sfx/`)

Match the reference's **SFX count/min and placement triggers** (`listen.py`'s `Added effects` line) — never over-stuff a clean mix:
- **Free CC0 / Local Python DSP Foley** (check license, or synthesize clean hits/whooshes/pops with Python/FFmpeg) -> `public/<name>/sfx/*.wav`.
- **ElevenLabs SFX (Paid — Ask First! ~15–20 credits per 1–2 s cue):** Make 1 first, report cost, then batch:
  ```powershell
  & $PY -I scripts\sfx.py --film <name> whoosh:1 "soft air swoosh" pop:0.8 "crisp wooden pop"
  ```
- Anchor every SFX event in `sound.json` to a **word trigger** (`"went"`, `"went#1"`, `"went.e"`, `"went+0.12"`) rather than raw seconds so any voice re-take keeps every hit locked to the frame!

---

## 4. Mastering & Measuring the Mix (`mix.py`)

```powershell
& $PY -I scripts\mix.py --film <name> "out\<name>\full1.mp4" "out\<name>\full1_mix.mp4"
```
- **Target loudness:** `-14 LUFS`, true peak `<= -1.0 dBTP` (re-measured after limiting). **Loudness is NOT a style gap** — platforms normalize Shorts to ~`-14 LUFS`, so never chase a clipped `-9 LUFS` reference.
- **Calibrating `bed_under` with the SAME meter:** Start at `20–22` in `sound.json` (or test `$env:BED_UNDER="19"; & $PY -I scripts\mix.py ...`), run `/rea-video`'s `measure.py --stems on` on the mixed MP4 in a **fresh** work folder, and tune `bed_under` until `audio.bed.under_voice_db` sits inside the reference's range.
- **Final Ear Check:** Open `out\<name>\full1_mix.mp4` with `read_file` to verify voice clarity, clean mix balance, and crisp SFX timing!
