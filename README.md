# My-Skills — Video Research, Reverse-Engineering, Custom-Style Recreation & 3D Cartoon Production Suite

حزمة متكاملة لخمس مهارات (Skills) احترافية مترابطة لبحث المحتوى الرائج، والهندسة العكسية، وإنتاج الفيديوهات القصيرة (Shorts / Reels / TikTok)، وخلاصة التجارب الإنتاجية العملية، تعمل مباشرة بأوامر السلاش `/` في **Google Antigravity** (وكذلك **Claude Code** و**Cursor** و**Codex**).

A complete, self-contained bundle of **five integrated production video skills** ready for slash-command invocation (`/`) in **Google Antigravity** (and compatible with **Claude Code**, **Cursor**, and **Codex**):

| Slash Command | المهارة / Purpose | التقنيات المضمّنة / Bundled Technologies |
|---|---|---|
| **`/ytb-research`** | بحث يوتيوب والريلز، اكتشاف الفيديوهات المتفجرة (Outliers & Breakouts)، ذاكرة العلامة الشخصية، وبناء معايير الخطاف وكتابة السكربتات<br>*YouTube/Reels outlier discovery, competitor pulse, creator brand memory, Hook Machine rubric & human-voice scriptwriter* | `yt.py` (video stats, channel outlier `×`, comments, niche search, captions/Whisper transcript, `watch` frame sheets), `reel_fetch.py`, `thumbs.py`, bilingual AR/EN `script_check.py`, 12 workflow manuals (`about-me`, `bullseye`, `channel-analysis`, `outlier-pulse`, `breakout-detector`, `study`, `research`, `hook-machine`, `script`, `analyse`, `video-breakdown`, `YT_API_KEY_SETUP`) |
| **`/rea-video`** | الهندسة العكسية الجنائية للفيديو وتحليل أسلوب القنوات (فيديو واحد أو 3–5 فيديوهات)<br>*Forensic video reverse-engineering & multi-video creator style extraction* | `fetch.py`, `measure.py`, `listen.py`, `strips.py`, `compare.py`, `doctor.py`, `prepare_analysis.py`, `faster-whisper` (AR/EN), `Demucs`, `AST + CLAP`, `YuNet`, `RapidOCR`, `Lab` palette, pacing maps, 11-class production taxonomy manuals, `VIRAL_SCRIPT_TEMPLATE.md`, `style.json` spec |
| **`/style-short`** | تحويل أي فيديو مرجعي إلى خطة إخراج ذكية + **Blueprint** أو **فيديو مرندر بالكود** بستايلك وهويتك الخاصة 100%<br>*End-to-end director plan (`STYLE.md` + `PILES.md` + `PRODUCTION_PLAN.md`) -> Custom Blueprint OR code-rendered Short with closed-loop QA (`REVISIONS.md`)* | Complete **Remotion 4 + Three.js** starter kit (`kit/` with `starter` & `mill` films, procedural paint/sky/VFX/fireball shaders, 2D inked `Actor` cast, word-anchored captions), 15 audio/render/QA scripts + bilingual AR/EN `script_check.py`, 6 director reference manuals, `MY_STYLE_BLUEPRINT_TEMPLATE.md` |
| **`/toon-video-studio`** | استوديو إنتاج فيديوهات كرتونية عمودية `9:16` (شخصيات 2D محبرة داخل عوالم 3D ملونة)<br>*All-in-one 4-pipeline 3D cartoon Shorts studio + Character-IK & Checkers + zero-GPU 3D props + Blind 8-Row Quality Rater* | **Engine B1 + B2:** `remotion-shorts` (Three.js + Remotion + `InkPass`/`LensBlur` + Two-bone IK `kit/character/` + planted feet + `sea`/`cloth`/`rope` + `camera_check`/`contacts`/`flaw_scan`/`hit_scan` + `voice_prep`/`sound`/`sfxlib` + Python DSP + `short_qa.py`)<br>**Engine A:** `blender-toon` (Blender 5.2 EEVEE + 10 ready sets + 17 SFX cues + `API.md`)<br>**Engine C:** `stickman-blender` (procedural Blender sets + declarative cast + free offline **Kokoro-82M** TTS + 2-pass `-14 LUFS` mastering + pop-in captions)<br>**3D Props:** `Sculta` (`npx -y sculta-3d` WASM `.glb` authoring guide)<br>**QA Gate:** Cross-Engine Blind 8-Row Quality Rater (`rate_prep.py` + `RATER_PROMPT.md`) |
| **`/my-past-experiments`** | دليل الدروس الميدانية وضوابط منع الأخطاء المستخلصة من إنتاج الفيديوهات الكرتونية الـ 3D والـ Shorts (`77/80 GOOD`)<br>*Field-tested production playbook & regression guardrails from past 3D Shorts builds* | **Audio & Kokoro-82M:** `am_liam+am_puck` (50/50) pure offline voice, `0% BGM + 50–77 SFX`, gentle opening-consonant trim, frame-locked zero-rerender voice swap & direct MP3 audio audit<br>**3D & 2.5D Staging:** Zero-clipping contacts, wave-synced boat feet, forehead-anchored sweat/tears, `+18°` lunge flag clamping, angled 2.5D botanical cards<br>**WebGL & Lighting:** `multisampling={0}` depth-feedback fix, `45+ -> 3` shader optimization, `<= 6` hero `MeshPhysicalMaterial` budget, `Luma 115–125 / Sat ~0.50` calibration & preview-first QA gate |

---

## التثبيت السريع (Quick Install — Enable `/` Slash Commands)

### الطريقة 1: التثبيت العالمي بسطر واحد (الأفضل — تعمل الأوامر `/` في كل مشاريعك)
### Option 1: One-Command Global Install (Recommended — works in ALL workspaces)

#### Windows (PowerShell)
```powershell
git clone https://github.com/osama0511/My-Skills.git
cd My-Skills
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

خيارات إضافية / Optional flags:
```powershell
# تثبيت للأدوات الأربعة (Antigravity + Claude Code + Cursor + Agents):
powershell -ExecutionPolicy Bypass -File .\install.ps1 -Target all

# تثبيت الملفات فقط بدون إعداد بيئات بايثون الآن:
powershell -ExecutionPolicy Bypass -File .\install.ps1 -SkipPython

# مع تثبيت أداة rea-video CLI لتصنيف طرق الإنتاج الـ 11 وتحميل النماذج المحلية مسبقاً:
powershell -ExecutionPolicy Bypass -File .\install.ps1 -WithReaCli -WithModels
```

#### macOS / Linux (Bash)
```bash
git clone https://github.com/osama0511/My-Skills.git
cd My-Skills
chmod +x install.sh
./install.sh
```
خيارات إضافية / Optional flags: `./install.sh --target all --with-rea-cli --with-models` أو `./install.sh --skip-python`.

---

### الطريقة 2: التثبيت كإضافة Antigravity Plugin
### Option 2: Install as an Antigravity Plugin

المستودع يحتوي على ملف [`plugin.json`](./plugin.json) جاهز؛ يمكنك نسخه مباشرة إلى مجلد إضافات Antigravity:
```powershell
git clone https://github.com/osama0511/My-Skills.git "$HOME\.gemini\config\plugins\osama-video-skills"
```
*(ثم تشغيل إعداد بيئة بايثون عند الحاجة عبر `.\install.ps1` أو إنشاء `.venv` داخل كل سكيل).*

---

### الطريقة 3: الاستخدام المباشر داخل مساحة العمل (بدون نسخ)
### Option 3: Open Directly as an Antigravity Workspace (Zero Copy)

المستودع يحتوي على [`.agents/skills.json`](./.agents/skills.json) الذي يشير تلقائياً إلى مجلد `skills/`. بمجرد عمل `git clone` وفتح مجلد `My-Skills` في Antigravity، سيتعرف الوكيل تلقائياً على `/ytb-research` و`/rea-video` و`/style-short` و`/toon-video-studio`!

---

## أمثلة الاستخدام بأوامر السلاش (How to Use with `/`)

بعد التثبيت، افتح محادثة جديدة واكتب مباشرة:

- **اكتشاف الفيديوهات الناجحة في قناة وبناء خطافات وسكربت بصوتك:**
  ```text
  /ytb-research حلّل قناة @handle واستخرج الفيديوهات المتفجرة (Outliers) وابنِ لي معيار خطافات (Hook Machine)
  ```

- **تحليل فيديو أو قناة بالكامل:**
  ```text
  /rea-video حلّل هذا الفيديو واستخرج خطاف أول 5 ثوانٍ وخريطة الإيقاع وملف style.json: <URL_OR_FILE>
  ```
- **تحويل أسلوب فيديو مرجعي إلى فيديوك أو Blueprint بستايلك الخاص:**
  ```text
  /style-short حلّل هذا الفيديو وأعد بناءه بالستايل الخاص فيني عن موضوع <موضوعك>
  ```
- **إنتاج فيديو كرتوني عمودي 3D (9:16) كامل:**
  ```text
  /toon-video-studio اصنع فيديو كرتوني قصير 60 ثانية عن <فكرتك>
  ```
- **تطبيق الدروس الميدانية وضوابط الجودة والأداء المستخلصة من تجاربنا السابقة:**
  ```text
  /my-past-experiments طبّق ضوابط الأداء والصوت (Kokoro am_liam+am_puck و 0% BGM) والتلامس الفيزيائي على هذا المشروع
  ```

---

## المتطلبات الأساسية (Prerequisites)

| الأداة / Tool | الاستخدام / Used For | التثبيت / Install |
|---|---|---|
| **Python 3.11 / 3.12** | `/ytb-research`، `/rea-video`، سكربتات الصوت والقياس في `/style-short`، DSP وRater في `/toon-video-studio` | `winget install Python.Python.3.12` / `brew install python@3.12` |
| **FFmpeg + FFprobe** | جميع المهارات الأربع (تقطيع، دمج، استخراج فريمات، قياس Loudness `-14 LUFS`) | `winget install Gyan.FFmpeg` / `brew install ffmpeg` |
| **Node.js 18+ & Chrome** | رندر Remotion + Three.js (`style-short/kit` و`toon-video-studio` Engine B) وأداة `Sculta` | `winget install OpenJS.NodeJS.LTS` / `brew install node` |
| **Blender 5.2** *(اختياري / Optional)* | فقط لـ Engine A (`blender-toon`) وEngine C (`stickman-blender`) داخل `/toon-video-studio` | [blender.org/download](https://www.blender.org/download/) أو `python kit/setup.py` |

> **ملاحظة حول النماذج المحلية:** جميع أدوات التحليل الصوتي والبصري (`faster-whisper`, `Demucs`, `AST`, `CLAP`, `YuNet`, `RapidOCR`, `Kokoro-82M`) **مجانية ومحلية 100%** بدون مفاتيح API، ويتم تنزيل أوزانها تلقائياً عند أول تشغيل (أو مسبقاً عبر `-WithModels`).

---

## هيكل المستودع (Repository Structure)

```text
My-Skills/
├── plugin.json                         # Antigravity Plugin manifest
├── .agents/skills.json                 # Automatic workspace discovery for Antigravity
├── install.ps1                         # Windows one-command installer
├── install.sh                          # macOS / Linux one-command installer
├── LICENSE                             # MIT License + Third-Party Notices
└── skills/
    ├── ytb-research/                   # /ytb-research
    │   ├── SKILL.md
    │   ├── requirements.txt            # google-api-python-client, faster-whisper, numpy, yt-dlp
    │   ├── brand/README.md             # Creator memory structure guide
    │   ├── references/                 # 12 workflow manuals (channel-analysis, outlier-pulse, breakout-detector, hook-machine, script, etc.)
    │   └── tools/                      # yt.py, reel_fetch.py, thumbs.py, bilingual script_check.py, .env.example
    ├── rea-video/                      # /rea-video
    │   ├── SKILL.md
    │   ├── scripts/                    # fetch, measure, listen, strips, compare, doctor, prepare_analysis, requirements.txt
    │   ├── references/                 # 14 forensics manuals + reverse-video/ (checklist, style-spec, teardown-template)
    │   ├── templates/                  # VIRAL_SCRIPT_TEMPLATE.md
    │   └── examples/                   # Complete example teardown + style.json + visual proof boards
    ├── style-short/                    # /style-short
    │   ├── SKILL.md
    │   ├── references/                 # smart-plan, yours, story, engine, sound, loop
    │   ├── templates/                  # MY_STYLE_BLUEPRINT_TEMPLATE.md
    │   └── kit/                        # Complete Remotion 4 + Three.js engine, starter & mill films, fonts, 16 scripts (incl. script_check.py)
    ├── toon-video-studio/              # /toon-video-studio
    │   ├── SKILL.md
    │   ├── requirements.txt
    │   ├── rater/                      # Cross-Engine Blind 8-Row Quality Rater (rate_prep.py + RATER_PROMPT.md)
    │   └── engines/
    │       ├── remotion-shorts/        # Engine B1 + B2: Three.js + Remotion + kit/ (Two-bone IK, sea, cloth, rope) + checkers/ + audio/kit/ + references/kit/ + PirateShip & Bridge templates
    │       ├── blender-toon/           # Engine A: Blender 5.2 EEVEE 10 modern sets + API.md + 17 SFX cues
    │       └── stickman-blender/       # Engine C: Procedural Blender + Kokoro-82M TTS + 2-pass -14 LUFS + pop-in captions
    └── My Past Experiments/            # /my-past-experiments
        ├── SKILL.md                    # Core production playbook & non-negotiable pre-flight gate
        └── references/
            ├── audio-kokoro-sfx-lessons.md
            ├── 3d-contacts-and-25d-staging.md
            └── webgl-render-speed-and-lighting.md
```

---

## التراخيص والاعتمادات (Licenses & Credits)

يحتفظ كل مكوّن مفتوح المصدر مضمّن في هذا المستودع برخصته الأصلية (MIT / Apache-2.0 / SIL OFL). راجع ملف [`LICENSE`](./LICENSE) للتفاصيل الكاملة:
- `Mohcen56/ytb-research-skills` (MIT)
- `kelano86/reverse-video` (MIT)
- `JuneYaooo/rea-video` (Apache-2.0)
- `mromidev/claude-animated-shorts` (MIT)
- `WinkLore/cartoon-shorts-kit` (MIT)
- `BetaVersionHQ/beta-version-toon-studio` (MIT)
- `stickman-whatif-studio` (MIT)
- `wrong-nebula/sculta` / `sculta-3d` (GPL-3.0-or-later — يُستدعى خارجياً عبر `npx -y sculta-3d`)
