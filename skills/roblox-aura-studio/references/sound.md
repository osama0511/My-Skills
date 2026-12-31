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

## 2. Zero-Dropout Cinema Audio V2 + Quiet-SFX Standard (`aura/song_v2.mjs`, `aura/sound_v2.mjs`, `aura/auto_sync_markers.mjs`)

> **LOCKED STUDIO AUDIO TASTE (`ERR-19` — USER MANDATE):**
> 1. **ZERO repeating wave-like wind sounds or loud biome ambience beds** (`wind`, `arena_bed`, `storm_bed`, `cavern_bed` are **OFF by default**!).
> 2. **ZERO harsh metallic/sparkle/heartbeat absorption sounds** (`ring`, `sparkle`, `heart`) during lightning/energy absorption windows.
> 3. **Keep ALL SFX strictly soft & subtle (`خافتة`, `gain 0.06–0.16`, `fxDuckDb: -6.5`)** underneath crystal-clear narration!
> 4. **NEVER apply fake `"slow"` low-pass filters** over normal-speed risers (`"slow": []` unless true slow-mo time-stretch!).

Our project includes `music/aura-eyes.mp3` (auto-found by `song_v2.mjs`!), AND `song_v2.mjs` works with **any** song placed in `music/` with **0.00s music dropouts**, borrowed builds before climax drops, and unlimited hit points for 80s–150s+ scripts:
```powershell
Set-Location aura
node song_v2.mjs                                                     # Inspect BPM, drops & borrowed builds
node auto_sync_markers.mjs out\<slug>\sound_v2.json                  # Auto-generate quiet frame-exact SFX JSON
node sound_v2.mjs out\<slug>\sound_v2.json out\<slug>\sound.wav      # 4-5x faster stereo master (-14.0 LUFS / -1.01 dBTP)
```
- **What `sound_v2.mjs` + `song_v2.mjs` build automatically in ONE command (~2.3s!):**
  1. **True Stereo Voices & Dark FDN Reverb (`cinema_air`, `small`, `hall`, `giant`)** with dedicated **dry-voice sidechain ducking** (`-6.5..-7.2 dB` during speech, `0 dB` in pauses, 15ms lookahead!).
  2. **Zero-Dropout Equal-Power Beat-Locked Music Cuts (`song_v2.mjs`):** Eliminates legacy `+0.6s` silent music holes completely and borrows verified musical builds before every hit! *(Set `"music": false` for pure Foley / no-music reels!)*
  3. **Quiet Subtle SFX & Frame-Exact Auto-Sync (`auto_sync_markers.mjs`):** Automatically aligns soft camera transitions, visual footsteps (`evaluatePathWalk`), and story impacts at whisper-soft levels (`gain 0.06–0.16`) while omitting wave-like wind beds and harsh metallic absorption bells!
  4. **Clean `-14.0 LUFS` / `-1.01 dBTP` Mastering:** Outputs `sound.wav` (with music) and `sound_no-song.wav` (voices + SFX only). Always **listen directly via `read_file` across start, middle, and climax** before final video mux!

### Merging Final Video + Audio (`finish_fast.mjs` for Engine A / `mix.py` for Engine B)
Honor the user's exact export preference:
- **Single Music Video (e.g. "بموسيقى فيديو واحد فقط"):**
  ```powershell
  Set-Location aura
  node finish_fast.mjs D:\remotion-tmp\<slug>_raw.mp4 out\<slug>\sound.wav ..\out\<slug>\<slug>_v1.mp4 --overwrite
  ```
- **Dual Export (Music + Platform-Ready `_no-song.mp4` via 0-encode `-c:v copy`):**
  ```powershell
  Set-Location aura
  node finish_fast.mjs D:\remotion-tmp\<slug>_raw.mp4 out\<slug>\sound.wav ..\out\<slug>\<slug>_v1.mp4 --no-song out\<slug>\sound_no-song.wav ..\out\<slug>\<slug>_v1_no-song.mp4 --overwrite
  ```
- **Engine B (Remotion 4):**
  ```powershell
  & $PY -I scripts\arabic_words_v2.py --film <slug> "path\to\voice.wav"
  & $PY -I scripts\mix.py --film <slug> "out\<slug>\v1.mp4" "out\<slug>\v1_mix.mp4"
  ```
*(Copyright Note: Remind the user once when using `music/aura-eyes.mp3` that public posting requires music rights or using a `_no-song.mp4` copy aligned inside the social platform's music library.)*
