# The Story: Original Script in Their Format (`script.md` / `script.txt`)

The style is *how* they tell it. The story, characters, places, and every single line are **100% yours**. Never retell one of their videos, reuse their characters, or lift/paraphrase their lines.

---

## 1. From Teardown to Beat Map

Use `/rea-video`'s beat map (and `compare.md` across 3–5 videos when available) to lock in the steady structural skeleton:

- **Length & Word Budget:**
  - **English (`en`):** Typically `180–225 WPM` while talking (`~190–220 words` for a 55–60 s dense story Short; `130–160 words` for slower cinematic/editorial pacing).
  - **Arabic (`ar`):** Arabic words carry more syllables/morphemes per word than English; calibrate to **`140–180 WPM` while talking** (`~130–175 words` for a 55–60 s brisk Short), matching the reference's **talking coverage %** and **pause rhythm** rather than raw English word count!
- **The Hook (0–3 s):** Match the reference's hook mechanic (strange concrete claim acted out, result-first proof, pattern interrupt, or contrarian statement) — **zero throat-clearing** ("In this video...", "في هذا الفيديو سنتحدث عن..."). First word lands at the reference's measured `first_word_s` (often `0.0–0.3 s`).
- **The Shape:** Record where the **setup**, **escalation beats**, **re-hooks**, **climax/turn** (often ~60–70% in), **explainer/proof**, and **ending/button** land.
- **Last-Line Form:** Explicitly match whether the reference ends on a **punchline statement**, **twist**, **seamless loop back to frame 1**, or **CTA** (a mismatch discovered after voice recording wastes a full re-take!).
- **Visual-First Writing:** Every sentence must give the frame something concrete to **show** (an object, action, contrast, location shift, or graphic reveal). A line that can only be explained passively is weak in short-form video.

### Example Beat Map ("Why Flour Mills Banned Lanterns" — 54 s, 196 EN words)

| Beat | Time | Job | On Screen |
|---|---|---|---|
| Strange claim | 0–5 s | Hook: a miller who refuses all light, acted out | He blows his own lamp out |
| Stakes | 5–9 s | Prize, race, deadline | The king's poster |
| Foil acts | 9–17 s | Owner lights mill, miller undoes it, crowd laughs | Lanterns on every beam, blown out |
| Escalation | 17–28 s | Rival winning; owner doubles down & fires miller | Glowing rival mill; 50 lanterns; snow |
| False win | 28–33 s | It seems to work | Wheels spinning, flour cloud, tally |
| The turn | 33–39 s | Tiny trigger -> disaster | One lantern swings; mill explodes |
| Explainer | 39–48 s | Plain science shown visually | Pile won't burn; dust cloud does; print label |
| Twist & button | 48–54 s | Hook claim paid off + dry final line | Miller in snow; sooty owner in light |

---

## 2. Writing & Validating the Script

1. **Topic Selection:** Use the user's idea, or pitch **3 concrete ideas** tailored to the beat map (one line each: Hook claim + Turn + Visual payoff).
2. **Fact-Check Rule:** Any real-world fact the script stands on MUST be verified before scripting (use `search_web` when needed). Clearly mark which elements are factual vs fictionalized storytelling, and never depict real living people doing things they didn't do.
3. **Write to the Beat Map & Word Budget:**
   - Keep punctuation **TTS-clean** (commas and full stops; avoid em-dashes, parentheses, and semicolons if TTS will voice it).
   - List every distinct **scene / location / visual setup** underneath the script so visual planning aligns with the cut rate.
   - If the user has `brand/about_me/voice.md` or `brand/hook_rubric.md`, match their natural vocabulary and tone!
4. **Lint With the Built-In Bilingual Script Checker (AR + EN):**
   Validate before showing the user:
   ```powershell
   $SKILLS = "$HOME\.gemini\config\skills"
   & "$SKILLS\rea-video\.venv\Scripts\python.exe" -I "$SKILLS\style-short\kit\scripts\script_check.py" "<script.md>" --short
   ```
   Fix every `FAIL` (weak hook, throat-clearing, bloated runtime, banned clichés) before presenting.
5. **Approval Gate (Mandatory):**
   Show the script alongside its **Beat Map**, **word count**, **projected runtime at target WPM**, **locations/visuals list**, and **verified facts**, and **WAIT FOR USER OK** before recording voice, spending credits, or writing video code! Rewriting a script takes 2 minutes; rebuilding shots takes hours.

---

## 3. Rules

- Original subject, characters, worlds, and wording — every single time.
- Facts checked; invented stories/characters clearly disclosed.
- Pay off every open loop and hook claim before the ending.
- Match the ending's grammatical & structural form to the `KEEP` pile (unless the user's brand rules override it).
