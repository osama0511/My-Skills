# Viral Arabic & Bilingual Story Scriptwriter (`felt-brick-diorama-lab`)

> **Role:** Pre-production story & scriptwriting manual used BEFORE Stage 2 (`prepareVoice.mjs`) to craft high-retention `9:16` twist stories natively for **V7.2 / 10WH Tactile Diorama + 3D Plush Puppet Shorts (`0%` plastic bricks, biome-agnostic)**. Never overrides [`API_CONTRACTS.md`](./API_CONTRACTS.md) or `ERR-01 -> ERR-64` ([`ACTIVE_PITFALLS_V7.md`](./ACTIVE_PITFALLS_V7.md)).

## 1. Proven 7-Act Retention Architecture (`115–145s` Golden Window)
Calibrated from `2.2M–7.5M` view Shorts (golden duration `136s`, `~260–330` spoken Arabic words at `145–155 WPM`):

| Act | Window | Narrative Job | V7.2 Diorama Hook |
| :--- | :---: | :--- | :--- |
| **1. World Law + Stake** | `0:00–0:08` | Open at `0.00s` on the **world rule** (0 greetings/intros); drop the harsh limit inside `6–8s`. | Clean floating signifier above plush heads + `3` crisp visual beats in `0–5s`. |
| **2. Community Proof** | `0:08–0:20` | Prove the rule with `2–3` vivid neighbor examples so viewers do mental math on themselves. | Tactile daylight village (`golden_village`/`morning_sunlit`) w/ varied `hairStyle` & `bodyType` cast. |
| **3. Anomaly + Misjudgment** | `0:20–0:39` | Contrast hero's normal score vs a loved one's **"one-short-of-limit"** number (`999/1000`, `1` left, `2%`); crowd misjudges them. | Pulsing amber/red indicator; whispered crowd gestures; close-up on glass-doll eyes & 6-viseme lip-sync. |
| **4. Clues + Secret Twist** | `0:39–1:11` | Plant `2–3` physical clues -> **Secret Follow Re-Hook** (`في ليلة ممطرة تبعته سراً...`) -> **Readable On-Screen Proof** flips sympathy `180°`! | Rain/twilight alley (`atmosScene` rain `> 1.95u`) -> isolated `cozy_hearth_interior` (`interiorSeal: true`) w/ readable Arabic clue! |
| **5. Catastrophic Collapse** | `1:11–1:35` | Escalate to a real physical crisis where the loved one spends their last unit (`1 -> 0`) -- **limit MUST actually hit zero**. | Articulated physics (`objectPhysicsV65.js` car/crane + `48ms` Hit-Stop + tactile wood/stone debris) + dive/collapse + extinguished `0` badge! |
| **6. Sacrifice + Cascade** | `1:35–2:03` | Hero steps up first; town discovers the tangible clue and **unites in a solidarity cascade**. | Warm lantern sequence (`createPendulumLantern`), sincere `CryWelling`/`CryStreaming` tears, readable neighbor sign. |
| **7. Payoff + Mirror Q** | `2:03–2:16` | Hold **`0.3–0.5s` silent pause** before the turn word/number (`1%` relighting); end with **ONE mirror question** (zero lecture!). | Warm `golden_village`/`crimson_dawn` sunrise (**ZERO unsolicited snow/Christmas**), `atmosScene` sun shafts, beaming `Happy` eyes. |

## 2. 12 Non-Negotiable Writing & Retention Rules
1. **Zero Warm-Up Openers:** Ban `"مرحباً بكم"`, `"اليوم سنتحدث عن"`, `"في هذا الفيديو"`; start straight on the rule at `0:00`.
2. **Complementary Title + Hook:** Title gives `Rule + Shocking Exception!`; line 1 sets the rule cleanly without repeating the title verbatim.
3. **Universal Daily Mechanic:** Anchor the rule in everyday behavior (words, sleep, promises, steps, time, gratitude) to trigger comments.
4. **Causal Connectors Only:** Drive momentum with **`لكن` / `وفجأة` / `عندها` / `لذلك`** -- kill repetitive `"ثم... ثم..."` chains.
5. **Brisk Spoken Rhythm (`6–14` words/sentence):** Suits `1.15x` narration AND orphan-free `1–3` word RTL captions (`studioCaptions.mjs`, `top: 70%`).
6. **100% Human Voice:** Ban AI filler (`"في عالمنا المعاصر"`, `"يجدر بالذكر"`, `"في الختام نتعلم أن"`); let props and actions carry emotion.
7. **Tangible Readable Clue:** Include `>= 1` physical Arabic on-screen prop (handwritten note, bill, sketchbook, sign) proving the twist visually.
8. **Marked Silent Pauses:** Mark `[وقفة صمت 0.4s]` before the sacrifice and recovery beats (auto-detected by `prepareVoice.mjs` for clean cut snaps!).
9. **Timeless Warm Settings:** Default to Mediterranean/coastal/village/forest/hearth moods -- **NEVER add snow/winter/holiday themes** unrequested.
10. **Native V7.2 Scope:** Cap at **`3–4` coherent zones** (each mood = isolated `createStudioShell` init, `ERR-58`), `>= 1` articulated physics set-piece, and `>= 2` expressive close-ups (`REACTION_FAMILIES` + `speechDirector`).
11. **Voiceover-First Deliverables:** Hand off 3 clean files BEFORE 3D build: `<slug>_script_ar.md` (director cues + `0% BGM` SFX), `<slug>_voiceover_ar.txt` (pure spoken text, zero brackets/headings), and `<slug>_hooks_ar.md` (3 Title+Hook options).
12. **Mandatory Bilingual Lint Gate (`0 FAIL`):**
```powershell
$PY = "$HOME\.gemini\config\skills\rea-video\.venv\Scripts\python.exe"
& $PY "$HOME\.gemini\config\skills\ytb-research\tools\script_check.py" "<slug>_voiceover_ar.txt" --short --wpm 150
```
*Target **`115–150s`** spoken (`<= 178s` max including pauses for Shorts `180s` cap).*

## 3. Handoff Into V7.2 / 10WH Speech-First Pipeline
1. `scaffoldProject.mjs "<project-dir>"` + fill Section 1.5 of `PRODUCTION_CHECKPOINT.md`.
2. Run `node scripts/prepareVoice.mjs --audio audio/vo.wav --out qa/voiceTimeline.json --lang ar --speed 1.15` to lock real word timestamps & pauses FIRST.
3. Prove **1 Hero Zone Look-Lock** (`draft_1080p30` proof sheet + `preflightGate.mjs` `EXIT 0`), then render & verify via `studioRender.mjs`, `studioAudio.mjs`, `studioCaptions.mjs`, and `verifyFinalVideo.mjs`!
