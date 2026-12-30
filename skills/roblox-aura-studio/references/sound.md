# Voices, Synthesized SFX, Beat-Drop Song Alignment & Mastering (`-14 LUFS`)

> **Antigravity Multimodal Edge:** Always listen directly to generated voice WAVs, SFX, and final mixed MP4s via `read_file` to judge Arabic/English pronunciation, drop alignment, and tonal balance — never rely on loudness numbers alone!
> **Zero-Surprise Cost Gate:** Free local options come FIRST. NEVER call ElevenLabs without stating estimated credits first and getting explicit user YES.

---

## 1. Voices (Free Local First!)

### Option A — User's Own Voice Recordings (Recommended — Free!)
Give the user ONE clean copy block, one line per speaker, with tone tag in brackets (and `"..."` where captions split):
```text
[calm, bored] في هذه المدينة، لا تقطع الطابور أبداً...
[loud, arrogant] ابتعد عن طريقي!
```
- **For Engine A (`aura/`):** Drop MP3/WAV files in `voices/` and measure exact speech windows locally:
  ```powershell
  Set-Location aura
  node voice.mjs ..\voices\*.mp3
  ```
  Use the printed start–end windows directly for `voices` in `sound.<slug>.json` AND `tk(s, ts, [...])` mouth movement!
- **For Engine B (`src/`):** Time every word locally with `/rea-video`'s Whisper medium (auto-detects Arabic `ar` or English `en`):
  ```powershell
  $PY = "C:\Users\LENOVO\.gemini\config\skills\rea-video\.venv\Scripts\python.exe"
  & $PY -I scripts\words.py --film <slug> "path\to\voice.wav"
  ```

### Option B — Caption + SFX + Phonk Beat Mode (Zero Voice — Iconic Aura Style!)
Many viral Aura Reels use **no voice lines at all** (see `aura/film_guard.js` + `sound.guard.json`):
- Time captions at `0.25 s/word + 0.4 s`, keep the **biggest VFX hit completely caption-free**, and hit punchy sound-word beats (`POW!`, `BOOM!`) on the exact contact frame!

### Option C — ElevenLabs (Paid — Explicit Approval Required!)
- Only after quoting exact credit cost and getting user YES! Keep keys in `ELEVENLABS_API_KEY` or `.env` (never print or hardcode).

---

## 2. Automatic Beat-Drop Song Alignment + 21 Synthesized SFX (`aura/song.mjs` & `aura/sound.mjs`)

Our project includes `music/aura-eyes.mp3` (auto-found by `song.mjs`!), AND `song.mjs` works with **any** song placed in `music/` that has clear bass drops:
```powershell
Set-Location aura
node song.mjs                                 # Prints detected drops, run lengths, builds & calm sections
node sound.mjs sound.<slug>.json out\<slug>\sound.wav
```
- **What `sound.mjs` builds automatically in ONE command:**
  1. **Voices** with 4 real convolution-style room reverbs (`none`, `small`, `hall`, `giant`), pitch/speed/pan control, and automatic music/world ducking while anyone speaks!
  2. **21 Procedural Synthesized SFX** (`boom`, `hit`, `crash`, `rumble`, `whoosh`, `riser`, `wind`, `fire`, `crack`, `glass`, `sparkle`, `ring`, `step`, `cloth`, `heart`, `tick`, `splat`, `birds`, `snore`, `inhale`, `sneeze`, `freeze`, `pop`) + custom WAV/MP3 files! Set `"dry": true` on heartbeats so they stay crisp during slow motion!
  3. **Slow-Motion Audio Filter (`"slow": [[realStart, realEnd]]`):** Automatically muffles music & world SFX through a double 500 Hz low-pass during slow motion, then snaps back to full crisp bandwidth on the exact hit frame!
  4. **Automatic Drop-On-Hit Song Cuts (`"music": { "hits": [6.7, 10.77], "open": 1.08 }`):** Lays a subtle opening beat under the hook, calm sections under dialogue, build-up right before every hit, and **lands the song's strongest bass drop on the exact contact frame**! *(Set `"music": false` for pure Foley / no-music reels!)*
  5. **Dual `-14 LUFS` Master Output:** Writes **BOTH** `sound.wav` (with song) AND `sound_no-song.wav` (voices + SFX only, printing the exact drop timestamp so the user can attach licensed music inside Instagram/TikTok!).

### `sound.<slug>.json` Schema (Times in Real Seconds After Slow Motion — check via `node slow.mjs`!)
```json
{
  "length": 11.6,
  "voices": [
    { "file": "../voices/hero.mp3", "from": 0.1, "to": 1.2, "at": 0.0, "room": "small", "gain": 1.0, "pan": 0 }
  ],
  "fx": [
    { "do": "riser", "at": 5.5, "len": 1.2, "gain": 0.6 },
    { "do": "boom", "at": 6.7, "gain": 0.95, "echo": 0.35 },
    { "do": "heart", "at": 9.1, "gain": 0.85, "dry": true }
  ],
  "slow": [[8.85, 10.5]],
  "music": { "hits": [6.7, 10.77], "open": 1.08, "gain": 1.0 }
}
```

### Merging Final Video + Audio (`finish.mjs` for Engine A / `mix.py` for Engine B)
```powershell
# Engine A (outputs BOTH full mix and _no-song platform-ready version; never overwrites!)
Set-Location aura
node finish.mjs out\<slug>\film.mp4 out\<slug>\sound.wav ..\out\<slug>\<slug>_v1.mp4
node finish.mjs out\<slug>\film.mp4 out\<slug>\sound_no-song.wav ..\out\<slug>\<slug>_v1_no-song.mp4

# Engine B (Remotion 4)
& $PY -I scripts\mix.py --film <slug> "out\<slug>\v1.mp4" "out\<slug>\v1_mix.mp4"
```
*(Copyright Note: Remind the user once when using `music/aura-eyes.mp3` that public posting requires music rights or using the `_no-song.mp4` file with the platform's in-app music library aligned to the printed drop second.)*
