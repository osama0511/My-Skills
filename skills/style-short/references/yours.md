# Make It Yours: Two Piles (`PILES.md`)

A copy of a channel is just a copy. Viewers already have their channel, and platforms suppress mass-produced clones. Every project therefore sorts everything found in `STYLE.md` into **two strict piles** and confirms the user's own choices before writing the script or building anything.

---

## The Two Piles

### Pile 1 — `KEEP`: What Makes Their Videos Work (Load-Bearing Mechanics)

These are the structural and sensory rules. In Mode A (Blueprint), every shot and setting obeys them. In Mode B (Video + Loop), the measurement loop closes gaps against these targets.

| Keep Dimension | Measured / Verified As (from `STYLE.md`) |
|---|---|
| **Hook Mechanics (0–5 s)** | First-word timestamp, words in first 3 s, visual scroll-stop trigger, first cut timing, 4-layer alignment |
| **Story Shape** | Beat map, turn/climax timestamp, open-loop payoff, ending form (statement/twist/loop/CTA), target runtime |
| **Narrator Pace** | Words per minute *while talking* (calibrated for EN or AR), talking coverage %, pause budget |
| **Editing & Pacing** | Cuts/min (overall + by quarter), shot-length spread, cut types, joins/flights, dissolve/transition frame lengths |
| **Camera Grammar** | Continuous motion share, push-in speed, snap zooms, handheld wobble vs locked, framing variety |
| **Captions & Safe Zones** | Words per chunk, hold duration, sync lead/lag vs voice, Y-position %, height %, safe-zone clearance (NOT the creator's font) |
| **Audio Mix & SFX Cadence** | Music bed dB under voice (if used), SFX count/min & trigger points (cuts/reveals/text), `-14 LUFS` / `-1.0 dBTP` finish |
| **Visual Finish Bar** | Detail density (`detail.py`), contrast ratio, motion blur / sharpness, visual clarity — the quality bar, NEVER their colors |

### Pile 2 — `YOURS`: What Makes It Unmistakably Yours (100% Original Identity)

These MUST change. In Mode B, **no iteration round may ever move a `YOURS` item back toward the reference**, even if a metric says it would get closer!

| Yours Dimension | What to Lock In With the User |
|---|---|
| **Topic & Story** | Original subject, angle, facts (verified!), and script — never their lines or retelling |
| **Characters / Host** | Who appears on screen (user on camera, original illustrated/cartoon cast, persona, mascot, or faceless visual subject) |
| **World & Medium** | Setting, era, environment, visual medium (2D editorial, painted 3D sets, live studio, whiteboard, SaaS UI, etc.) |
| **Color Palette** | Brand palette, custom hexes, or moodboard / reference images dropped by the user |
| **Typography / Fonts** | Open/licensed fonts for captions & in-world text (Arabic RTL e.g. `Cairo Black`, `Tajawal ExtraBold`, `IBM Plex Sans Arabic`; English e.g. `Inter`, `Archivo Black`, `Nunito Black`, `Space Grotesk`) |
| **Music & Sound Mood** | Mood/genre or licensed/CC0/original track — OR pure Foley / no music if the user prefers |
| **Voice & Language** | User's own recording (strongly recommended), free offline Kokoro-82M (EN), Arabic TTS, or ElevenLabs voice unlike the reference |

---

## Asking (Before Scripting or Building)

1. Check `brand/about_me/` and `brand/style.md` first — pre-fill anything the user already defined, and flag any **Brand Clashes** against the `KEEP` pile.
2. Show both piles side by side (`KEEP` with the reference's measured targets; `YOURS` showing what the reference uses vs what we will replace).
3. Ask short, focused questions ONLY for blank `YOURS` items. For anything the user leaves open, propose **3 concrete options clearly unlike the reference** (different era/world, opposite color palette, distinct font family, different music mood) and let them pick.
4. **Reference images are welcome:** If the user drops concept art, brand screenshots, or generated images, inspect them with `read_file` to extract exact palette hexes, shapes, materials, line weight, and lighting into `YOURS`.
5. Save both tables into `<project>/PILES.md` so every downstream script, blueprint, and QA round sees both reference targets and user identity choices side by side.

> **Optional Study Mode:** Only if the user explicitly asks for a private technical study ("prove the teardown works first"), label every output `study_NOT_FOR_POSTING`, verify the mechanics, and rebuild completely in the `YOURS` pile before anything is ever published.

---

## Rebuilding a Finished Film in a New Look (Mode B1 — Remotion/Three.js Kit)

Once a film works structurally, the same story can wear a completely new visual look (same shots, camera, timing, voice — brand-new frame):
1. **Collect 2–3 distinct look concepts** (user images, or generate concept references via `image-generator` if requested).
2. **Change the whole frame together** — cast + set materials + palette + grade. Swapping only the characters on the old world still reads as the old look.
3. **Layer over the same film:** Copy `src/films/<name>` to a new folder, keep `W`, shots, camera paths, and `words.json`; swap the `Actor` renderer, material/paint pass, and grade (note: bright concept base colors usually need `~0.6x` darkening under the film's grade so they don't blow out).
4. **Re-measure the `KEEP` pile:** Cuts/min, caption timing, talking %, and mix must NOT drift during a look swap.
5. **Compare side by side** (`scripts/side.py`) and let the user pick.

### Look-Swap Engine Traps
- Stop-motion poses (on twos) must step from the frame's own time, NOT the motion-blur subframe time, or fast moves double-ghost.
- Motion-blur subframes before frame 0 have negative time: use positive modulo `((i % n) + n) % n`.
- Close-ups framed for big cartoon heads need tighter `fov` / push-in if a new cast has smaller heads.
- Heavy worlds can time out on frame 0: render with `--concurrency 2` (or `1`) and longer timeout.
- Low-poly geometry rebuilds only work on unmodified primitives; bent/displaced meshes collapse into blobs.
