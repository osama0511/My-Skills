# Audio, Kokoro-82M (`am_liam+am_puck`) & Zero-BGM SFX Lessons

Battle-tested audio engineering findings from taking a 58.7 s vertical Short from flat BGM + pitch-shifted TTS to a `-14.1 LUFS` / `0% BGM` / `77 SFX` / `am_liam+am_puck (50/50)` broadcast master rated **10/10 on R7 (Voice & Sound)** and **10/10 on R8 (Pacing)**.

---

## 1. Zero-Music Architecture (`0% BGM`) Without Losing Energy

- **Rule:** When the user asks for `0% BGM`, **delete the music track completely** — do not leave a `-26 dB` music bed underneath.
- **How to keep viral energy with zero music:**
  1. **Scene-Matched Living Ambient Beds:** Build continuous natural room/world beds that crossfade sharply on location cuts (e.g., North Sea surf + wind, warm courtroom spectator murmur, storm gale, hollow concrete cell rumble, ticking office clock, sunlit garden birdsong).
  2. **Sidechain Ducking Under Speech:** Compute a smoothed 100 ms speech envelope and duck ambient beds by `-30%` whenever the narrator speaks (`duck = 1.0 - 0.30 * clip(speech_env / 0.06, 0, 1)`).
  3. **High-Density Kinetic & Comedic SFX (50–77 cues per 60 s):**
     - Pair camera snap-zooms & cuts with short filtered whooshes / whip-pan stereo sweeps (`L -> R`).
     - Pair facial comedy beats with instant audio punctuation (chuckle, cartoon gasp, slide-whistle wig slip, pop, boing, teacup clink, briefcases, stamps, splashing water, flying papers).
     - Anchor real CC0 Foley clips using their measured `energy_peak_seconds` (`align_peak=True`) so hits land on the exact visual impact frame.
  4. **3-Frame Pre-Impact Micro-Silence:** Mute ambience for `~0.075 s` right before a mega gavel slam or `"Wait, what?!"` shock cut so the punch explodes out of clean air.
  5. **Protect Plosives & Fricatives After Shock Cuts:** Mute SFX/ambience tails down to `5%` during the `0.06–0.12 s` pause before words starting with soft fricatives (e.g., `"Freed on the spot"`) and add a gentle `2.2 kHz+` consonant lift so the `'F'` is never swallowed.
  6. **2-Pass Linear Loudness Mastering:** Run FFmpeg `alimiter=limit=0.36` + 2-pass `loudnorm=I=-14.0:TP=-2.0:LRA=11:linear=true` on the 48 kHz stereo WAV -> encodes to AAC 192 kbps at **`-14.1 LUFS` / `-1.1 to -1.8 dBFS`**, `LRA ~3.0 LU`, `SILENCES none`.

---

## 2. Offline Kokoro-82M Main Narrator Standard (`am_liam+am_puck` 50/50)

- **Engine:** Local, free, offline **Kokoro-82M** via `kokoro-onnx` using `kokoro-v1.0.onnx` and `voices-v1.0.bin` + `faster-whisper` (`whisper-base.en`, `int8`, CPU) for word-level timestamps.
- **Voice Blend Formula:**
  ```python
  narrator_style = (
      0.5 * kok.get_voice_style("am_liam")
      + 0.5 * kok.get_voice_style("am_puck")
  ).astype(np.float32)
  ```
- **Zero Pitch-Shifting on the Main Narrator:**
  - *Past failure:* Mixing `am_puck:0.68–0.76 + am_liam:0.24–0.32` with `rubberband` pitch shifts (`+0.2` to `+0.8` semitones) made the narrator sound thin and synthetic.
  - *Fix:* Use pure **50/50 `am_liam+am_puck`** with **`pitch = 0.0`** (direct decode, zero `rubberband` on narrator lines) for a warm, punchy, broadcast-ready storytelling voice.
  - Keep distinct Kokoro voices strictly for character quotes (`bm_george` `en-gb` for pompous/authoritative British dialogue, `bm_lewis` `en-gb` + telephone/radio bandpass EQ for deadpan British officials).
- **Target Pacing:** `220–230 WPM` with inter-line gaps clamped to **`<= 0.06 s`** (`0` silent gaps `>= 0.4 s`).

---

## 3. Opening-Consonant Clipping & Kokoro Speed-Jump Traps

### Trap A: Clipped Opening Words (`"In"`, `"The"`, `"He"`, `"Freed"`)
- **Symptom:** Tightening trim to `threshold = 0.015 * 32768` and `v0 - 0.008` shaved the soft attack of opening words (`"'next year"`, `"'prosecutor"`, `"'captured"`).
- **Fix (Gentle Broadcast Trim):**
  ```python
  voiced = np.where(np.abs(samples) > 0.004 * 32768)[0]
  a_cut = max(0.0, min(bounds[0][1] - 0.045, v0 - 0.028))
  b_cut = min(total_s, max(bounds[-1][1] + bounds[-1][2] + 0.025, v1 + 0.018))
  # Always apply 6ms head fade-in & 14ms tail fade-out to prevent DC clicks!
  ```

### Trap B: Kokoro Discrete Phoneme Duration Jump at `speed >= 1.33`
- **Symptom:** On short sentences (`7–9` words), raising `speed` from `1.32` to `1.34` caused Kokoro's duration to plummet abruptly by `~350 ms` (`1.806 s -> 1.438 s`), sounding rushed and leaving a dead gap.
- **Fix:** Keep narrator calibration inside **`1.18–1.32`**; never push past `1.32` just to shave `15 ms` when a `15 ms` earlier slot start (using spare tail silence from the previous line) preserves natural cadence cleanly.

---

## 4. Zero-Rerender Frame-Locked Voice Replacement

When replacing a narrator voice **after** an expensive `1080×1920` video render is already approved:
1. Back up `timing.json`, `voice.wav`, and `mix.wav` (`*_backup`).
2. Lock each line `i` to its original `[slot_start, slot_end]` from the backup `timing.json`.
3. Calibrate Kokoro's natural `speed` parameter per line (`1.12–1.32`) so `dur` lands within `±0.025 s` of `target_dur` without overlapping `next_start - 0.012 s`.
4. Run `faster-whisper` alignment and compute exact word-timing deltas against baked captions (verified result: **`median = 0 ms`, `p90 = 40 ms`, `max = 120 ms`** across 221 words).
5. Re-run `mix.py` so all 77 SFX cues lock to the updated `timing.json` word timestamps, then remux with **`-c:v copy -c:a aac -b:a 192k -movflags +faststart -shortest`** in ~2 seconds with **zero video re-encoding loss**.

---

## 5. Mandatory Multimodal Audio Self-Audit

**Never rely solely on `ebur128` / `short_qa.py` logs.** Before delivering any new voice or mix:
```powershell
ffmpeg -y -i mix.wav -ss 0 -t 30 -b:a 128k mix_audit_0_30.mp3 -loglevel error
ffmpeg -y -i mix.wav -ss 30 -t 30 -b:a 128k mix_audit_30_59.mp3 -loglevel error
```
Read BOTH MP3 files directly with `read_file` to verify with your own ears:
- Zero clipped opening consonants (`In`, `The`, `He`, `Freed`),
- Zero rushed lines or awkward inter-line dead air,
- Clean narrator timbre vs character quotes,
- Crisp SFX punch without masking speech clarity.
