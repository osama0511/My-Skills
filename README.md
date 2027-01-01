# My-Skills — Viral Video Research, Reverse-Engineering, Studio Production & Motion Engineering Suite

حزمة متكاملة لعشرين مهارة (**20 Skills**) احترافية مترابطة لبناء استوديو إنتاج محتوى فايرل متكامل: بحث المحتوى واكتشاف الفيديوهات المتفجرة، إدارة وتحليل قنوات يوتيوب، الهندسة العكسية الجنائية، التخطيط والنقد المنهجي قبل التنفيذ، محركات الحركة المتقدمة (**GSAP** و**HyperFrames** و**OpenMontage**)، **استوديو روبلوكس وأورا السينمائي ثلاثي الأبعاد (`/roblox-aura-studio`)** مع **مكتبة أنيميشن روبلوكس والمخلوقات (`/roblox-animations`)** و**مكتبة مؤثرات روبلوكس 3D (`/intelfy-vfx`)** و**استوديو الصور المصغرة لروبلوكس (`/roblox-thumbnails`)**، **دليل ومحرك بناء العوالم والبيئات الـ 3D المستقل لأي بيئة (`/my-best-practice` — مجلد [`skills/My Best Practice/`](./skills/My%20Best%20Practice/))**، استوديو الكرتون ثلاثي الأبعاد (`/toon-video-studio`)، شخصيات اللباد 2.5D المتكيفة (`/felt-chibi-characters`)، كاميرا الماكيت الحماسية (`/camera-choreography`)، الإخراج السينمائي الرياضي لـ Three.js (`/threejs-scene-director`)، تفصيل البيئات الـ 3D (`/3d-scene-life`)، استوديو عوالم المكعبات اللامعة التفاعلي بـ Three.js (`/felt-brick-diorama-lab`)، وتحويل أي أسلوب إلى ستايلك وهويتك الخاصة (`/style-short`) — تعمل مباشرة بأوامر السلاش `/` في **Google Antigravity** (وكذلك **Claude Code** و**Cursor** و**Codex**).

A complete, self-contained bundle of **twenty integrated creative & engineering skills** ready for slash-command invocation (`/`) in **Google Antigravity** (and compatible with **Claude Code**, **Cursor**, and **Codex**).

---

## نظرة سريعة على المهارات (All 20 Skills Overview)

### أولاً: البحث، الاستراتيجية، والهندسة العكسية (Research, Strategy & Forensics)

| Slash Command | المهارة / Purpose | التقنيات المضمّنة / Bundled Technologies |
|---|---|---|
| **`/ytb-research`** | بحث يوتيوب والريلز، اكتشاف الفيديوهات المتفجرة (Outliers & Breakouts)، ذاكرة العلامة الشخصية، وبناء معيار الخطافات وكتابة السكربتات<br>*YouTube/Reels outlier discovery, competitor pulse, creator brand memory, Hook Machine rubric & human-voice scriptwriter* | `yt.py` (video stats, channel outlier `×`, comments, niche search, captions/Whisper transcript, `watch` frame sheets), `reel_fetch.py`, `thumbs.py`, bilingual AR/EN `script_check.py`, 12 workflow manuals (`about-me`, `bullseye`, `channel-analysis`, `outlier-pulse`, `breakout-detector`, `study`, `research`, `hook-machine`, `script`, `analyse`, `video-breakdown`, `YT_API_KEY_SETUP`) |
| **`/youtube-agent`** *(جديد / NEW)* | **11 مهارة تشغيل وتحليل كاملة لقناة يوتيوب بدون API Key** مع 6 أدوات بايثون مستقلة تماماً (صفر اعتماديات)<br>*Zero-API-key YouTube channel ops suite: 21-formula hook scoring, paired title+thumbnail linting, retention CSV cliff analysis, SRT dead-air EDL, chapters, comments, SEO & single-fix audits* | 11 modules (`yt-script`, `yt-package`, `yt-edit`, `yt-comment`, `yt-plan`, `yt-viral`, `yt-retention`, `yt-shorts`, `yt-seo`, `yt-chapters`, `yt-audit`) + 6 stdlib Python 3 tools (`hookscore.py`, `title.py`, `deadair.py`, `chapters.py`, `retention.py`, `swipe.py`) + `hooks.json` (21 hook formulas) + `templates/voice.md` |
| **`/rea-video`** | الهندسة العكسية الجنائية للفيديو وتحليل أسلوب القنوات (فيديو واحد أو 3–5 فيديوهات)<br>*Forensic video reverse-engineering & multi-video creator style extraction* | `fetch.py`, `measure.py`, `listen.py`, `strips.py`, `compare.py`, `doctor.py`, `prepare_analysis.py`, `faster-whisper` (AR/EN), `Demucs`, `AST + CLAP`, `YuNet`, `RapidOCR`, `Lab` palette, pacing maps, 11-class production taxonomy manuals, `VIRAL_SCRIPT_TEMPLATE.md`, `style.json` spec |
| **`/plan-critique`** *(جديد / NEW)* | **سير عمل التخطيط والنقد الصارم والتنفيذ المُتحقق** (`Plan -> Critique -> Cycle -> Execute -> Archive`) لضمان جودة المشاريع والترقيات قبل كتابة أي كود<br>*Adversarial plan review & verified execution workflow with native Antigravity/Agy support (`.gemini/plan-critique-config.json`)* | 5 modules (`plan-create`, `plan-critique`, `plan-cycle`, `plan-execute`, `plan-archive`), binding `working-agreement.md`, evidence-based `CONFIRMED`/`UNVERIFIED` 1–10 grading (`critique-format.md`), multi-pass critique/merge cycles, plus `docs/agy.md` & `docs/methodologies.md` |

### ثانياً: الإخراج، المحركات، الحركة، وبناء الستايل الخاص (Production, Motion & Custom Style)

| Slash Command | المهارة / Purpose | التقنيات المضمّنة / Bundled Technologies |
|---|---|---|
| **`/roblox-aura-studio`** *(محدّث / V8.0 — Live 3D Cinema + 10WH)* | **الاستوديو السينمائي الشامل لروبلوكس وأورا 3D على ويندوز (الجيل الثامن V8.0)** — يجمع **16 ترقية سينمائية ثلاثية الأبعاد حية** (`gl.js`، `town.js`، `chars.js`، `cast.js`، `naag_rig.js`: GPU Instancing، حواف مشطوفة، PBR بعيوب سطح طبيعية، فرو وشعر 3D Grooming، إضاءة جانبية منخفضة Chiaroscuro، HDRI IBL + GGX، أشعة شمس حجمية God-Rays، ضباب وجسيمات جوية، سماء Rayleigh+Mie، موازنة Stephen Hill ACES، Walk Leg-IK، Quaternion، وMotion Blur محمي للمركز) + **محرك `10WH` السريع** (`render_ws.mjs` بث WebSocket ثنائي + تدوير Chromium كل 10 أجزاء + محاكاة قماش مجزأة + `finish_fast.mjs` QSV بسرعة 3×–17.9×) + **برق فراكتالي بـ 5 طبقات مرتبط بمفاصل الجسد (`createLightningHarness` في `cinema_vfx.js`)** وحلقات أرضية مرفوعة فوق المنصة (`forbidden_vfx.js`) + **بوابات فحص صفر-GPU ثنائية وثلاثية الأبعاد (`audit_cinema.mjs` + `audit_3d_raycast.mjs` + `check_v2.mjs`)** + **صوت سينمائي هادئ بلا انقطاع (`song_v2.mjs` + `sound_v2.mjs` + `auto_sync_markers.mjs` بلا رياح موجية وبمؤثرات خافتة عند `-14 LUFS`)** + **كابشنز عربية RTL محمية لمنطقة أمان 9:16 (`captions_v2.js`)** + **21 مخلوق NAAG بنحت `Aura-Sculpt` و5,000 مؤثر 3D volumetric** + **سجل أخطاء `errors/` (`ERR-01 → ERR-25`)**<br>*V8.0 Windows-native Live 3D Cinema Roblox & Aura VFX Studio: 16 Live 3D Cinema upgrades, 10WH fast binary-WebSocket renderer (`render_ws.mjs` + `finish_fast.mjs` 3x–17.9x faster), 5-layer skeleton-anchored fractal Lightning Harness, Zero-GPU 2D + 3D Raycast Occlusion Gates (`audit_3d_raycast.mjs` + `check_v2.mjs`), Zero-Dropout Quiet-SFX Audio V2 (`song_v2.mjs` + `sound_v2.mjs`, ZERO ocean-wave wind, subtle SFX at -14 LUFS), 9:16 safe-zone Arabic RTL `captions_v2.js`, Aura-Sculpt 21 NAAG Creatures, 5,000 pure-3D VFX, and Error Registry `ERR-01..ERR-25`* | `SKILL.md`, `errors/error-registry-and-anti-regression.md` (`ERR-01..ERR-25`), `references/` (6 manuals incl. `cinema-direction.md`, `sound.md`, `effects.md`, `checklist-45.md`), `engine/` (`render_ws.mjs`, `film_ws.js`, `finish_fast.mjs`, `gl.js`, `cinema_vfx.js`, `forbidden_vfx.js`, `world_colliders.mjs`, `audit_3d_raycast.mjs`, `check_v2.mjs`, `song_v2.mjs`, `sound_v2.mjs`, `auto_sync_markers.mjs`, `captions_v2.js`, `cinema_camera.js`, `cinema_acting.js`, `cinema_world.js`, `naag_rig.js`, `vfx_sheets.js`, `fonts/`, `assets/sfx/`), `scripts/` (`naag_import.py`, `arabic_words_v2.py`, `tighten_voice_v2.py`) |
| **`/roblox-animations`** *(جديد / v0.11.0)* | **مكتبة 846 أنيميشن لروبلوكس والمخلوقات من NAAG Studio** — حركات R6 وR15 (قتال، سيوف، أسلحة، رقصات، حركات رياضية وإيموتس) بالإضافة إلى **21 حيواناً ومخلوقاً 3D مجهزاً بالهيكل العظمي** (تنين، ذئب، حصان، أسد، نسر، قرش...) مع معاينة مجانية بدون API Key<br>*846 ready-made Roblox animations (R15, R6 movement/combat/weapons/emotes) + 21 rigged 3D animals & creatures via NAAG Studio public API (zero API key)* | `SKILL.md`, `VERSION`, `scripts/animations.py`, `scripts/upload_animation.py`, `scripts/check_update.py`, `references/api.md`, `references/roblox.md` |
| **`/roblox-thumbnails`** *(جديد / v0.11.0)* | **استوديو تصميم الصور المصغرة والأيقونات لروبلوكس** بناءً على تحليل **40,000+ صورة مصغرة لأقوى الألعاب** في كل فئة عبر NAAG Studio API، واستخلاص أنماط النقر العالي (CTR) ثم كتابة موجزات دقيقة وتوليد ومراجعة صور جاهزة للرفع<br>*Data-backed Roblox thumbnail & icon design studio powered by NAAG Studio's top-games thumbnail library, niche contrast analysis, `what-works.md` benchmarks, and image brief generation* | `SKILL.md`, `VERSION`, `scripts/find_references.py`, `scripts/generate_images.py`, `scripts/sheet.py`, `scripts/check_update.py`, `reference/what-works.md` |
| **`/intelfy-vfx`** *(جديد / v0.11.0)* | **مكتبة 6,100 مؤثر VFX لروبلوكس من NAAG Studio** (تشمل **5,000 flipbook 3D volumetric** بدقة `1024×1024`: ضربات قتالية، انفجارات، برق، نار، بوابات، مسارات وأجواء) مع معاينة وتنزيل مجاني بدون API Key<br>*6,100 native Roblox 3D VFX & 5,000 pure-3D volumetric flipbooks via NAAG Studio public API (zero API key)* | `SKILL.md`, `VERSION`, `scripts/vfx.py`, `scripts/upload_image.py`, `scripts/check_update.py`, `references/api.md`, `references/roblox.md` |
| **`/style-short`** | تحويل أي فيديو مرجعي إلى خطة إخراج ذكية + **Blueprint** أو **فيديو مرندر بالكود** بستايلك وهويتك الخاصة 100%<br>*End-to-end director plan (`STYLE.md` + `PILES.md` + `PRODUCTION_PLAN.md`) -> Custom Blueprint OR code-rendered Short with closed-loop QA (`REVISIONS.md`)* | Complete **Remotion 4 + Three.js** starter kit (`kit/` with `starter` & `mill` films, procedural paint/sky/VFX/fireball shaders, 2D inked `Actor` cast, word-anchored captions), 15 audio/render/QA scripts + bilingual AR/EN `script_check.py`, 6 director reference manuals, `MY_STYLE_BLUEPRINT_TEMPLATE.md` |
| **`/toon-video-studio`** | استوديو إنتاج فيديوهات قصيرة عمودية `9:16` بمستوى استوديو حقيقي (عربي وإنجليزي)<br>*Flagship Studio v2 Hybrid (Blender 5.x EEVEE Next + Felt/Cardstock 3D Puppets + Remotion/GSAP Motion Doctrine) + 4 legacy engines + Blind 8-Row Rater* | **Engine S (Studio v2 Hybrid — Flagship):** Blender 5.x EEVEE Next (+ Cycles hero) بـ 3 لهجات عالم و5 أمزجة إضاءة وVolumetric God-Rays ولافتات عربية RTL + **دمى اللباد والورق المقوى الـ 3D الأصلية** (`Solidify` بحافة ورقية + خياطة + 2-bone IK) + طبقة مونتاج **Remotion 4 + GSAP 3 + HyperFrames Motion Doctrine** (`Cut-the-Curve`, `X-Ray`/`Corkboard`/`HUD`, كابشنز عربي/إنجليزي) + ميكساج **`0% BGM` Tactile Foley `-14.0 LUFS`**<br>**Legacy Engines:** `remotion-shorts` (B1/B2), `blender-toon` (A), `stickman-blender` (C + Kokoro-82M), `Sculta` & Blind 8-Row Rater |
| **`/hyperframes`** *(جديد / NEW)* | **محرك فيديو مفتوح المصدر بـ HTML/CSS/JS/GSAP** (بدون React) + **عقيدة الحركة الاستوديوية (Motion Doctrine)** لضمان انتقالات سينمائية متصلة<br>*HeyGen HyperFrames deterministic HTML/GSAP video engine + 450+ editable blocks + Motion Doctrine (`Vector Law`, `Seam Gate`, `Cut-the-Curve`)* | 14 bundled modules: **Motion Doctrine Craft** (`motion-doctrine`, `cut-the-curve`, `seam-craft`, `captions-overlay`, `oversized-cursor`) + **Core & Production** (`hyperframes-core` + 12+ frame presets, `hyperframes-cli`, `hyperframes-registry`, `media-use` + bundled SFX, `style-sampling` 5 proven styles, `reverse-any-video`, `remotion-to-hyperframes`, `slideshow`, `figma`) + `scripts/plugin-cli.mjs` |
| **`/gsap-skills`** *(جديد / NEW)* | **مهارات GSAP 3 الرسمية من GreenSock** — تحريك احترافي فائق السلاسة ومجاني 100% (شاملاً كل إضافات Club GSAP سابقاً!)<br>*Official GreenSock AI skills for GSAP core, timelines, 100% free plugins (`SplitText`, `MorphSVG`, `DrawSVG`, `MotionPath`, `Flip`, `CustomEase`), React `useGSAP`, ScrollTrigger & GPU performance* | 8 official modules (`gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`, `gsap-react`, `gsap-performance`, `gsap-frameworks`), `llms.txt` agent index, and `vanilla`/`react`/`vue`/`nuxt` reference demos; tuned for deterministic `paused` timelines in HyperFrames & Remotion |
| **`/openmontage`** *(جديد / NEW)* | **عقل الاستوديو الإخراجي من OpenMontage** — نظام توجيه متعدد المراحل، **Taste Direction** و**Atelier Mode**، محرك الرسم والتحريك بالـ **CMU Mocap (`Ink Theater`)**، و26 مهارة تقنية للـ Three.js وتحريك الشخصيات<br>*OpenMontage's 3-layer agentic production brain: 13 pipeline manifests, Stage Directors, 5 Style Playbooks, Ink Theater SVG+GSAP+CMU Mocap puppet engine & 26 Layer-3 craft skills* | `AGENT_GUIDE.md` + `PROJECT_CONTEXT.md`, 13 YAML `pipeline_defs/` (incl. `character-animation`, `animated-explainer`, `cinematic`, `hybrid`), 5 `styles/*.yaml` playbooks, full Layer-2 `director-skills/` (`taste-direction`, `bespoke-composition`, `reviewer`, `voice-performance-director`), **`ink-theater/`** (hand-drawn brush ribbons, seek-safe boil, FABRIK IK, 12 CMU mocap clips + `add-motion.mjs`), and 26 Layer-3 `craft-skills/` (`threejs-*` ×11, `character-rigging`, `svg-character-animation`, `pose-library-design`, `visual-style`, `motion-graphics`, `remotion-best-practices`, etc.) |
| **`/my-best-practice`** *(جديد / NEW — مجلد `skills/My Best Practice/`)* | **سير عمل ومحرك بناء العوالم والبيئات الـ 3D والجرافيكس السينمائي (لأي بيئة بدون شخصيات أو كاميرا أو أنيميشن)** — يوجّه أي Agent عبر **6 مراحل إلزامية (`Stages 0 -> 5`)** وقفل هوية البيئة (`Biome Identity Lock`) لصنع نفس جودة الجرافيكس والخامات والإضاءة والتفاصيل في **أي بيئة مطلوبة** (صحراء وواحة، غابة، قرية ساحلية، جزيرة ومحيط، جبال ثلجية، مدينة، وادٍ صخري، أو غرف وورش داخلية) مع منع النسخ الأعمى للمباني عبر البيئات (`ENV-01..ENV-18` + بوابة `envPreflightCheck.mjs`)<br>*Pure 3D Environment, World-Building & Tactile Cinema Graphics Workflow (ZERO characters, ZERO character animation, ZERO camera choreography): 6-stage biome-agnostic workflow (`SKILL.md` + `WORKFLOW.md`), 8-biome recipes (`BIOME_PLAYBOOK.md`), pure WebGL2 cinema core (9 moods incl. Desert & Snow, Light Gobos, GTAO, isolated `atmosScene`, Opaque Bokeh, Filmic Grade, tactile PBR + sand/snow/adobe, true 3D sculpted trees/palms/cacti, zero-clip GLSL water), optional `reference-biomes/`, `ENV-01..ENV-18`, and `envPreflightCheck.mjs` CLI gate* | `SKILL.md`, `WORKFLOW.md`, `biomes/BIOME_PLAYBOOK.md`, `references/ENVIRONMENT_ANTI_REGRESSION.md`, `core/` (`environmentShell.js`, `tactileDioramaKit.js`, `lightingAndSkyV6.js`, `universalBiomeKit.js`, `sculptedTrees3D.js`, `oceanAndCoastalKit.js`, `ambientLifeV6.js`, `signTextureKit.js`, `exportProfiles.js`), optional `reference-biomes/` (`coastal-village/`, `interiors/`, `forest/`), `scripts/envPreflightCheck.mjs` |
| **`/my-past-experiments`** | دليل الدروس الميدانية وضوابط منع الأخطاء المستخلصة من إنتاج الفيديوهات الكرتونية الـ 3D والـ Shorts (`77/80 GOOD`)<br>*Field-tested production playbook & regression guardrails from past 3D Shorts builds* | **Audio & Kokoro-82M:** `am_liam+am_puck` (50/50) pure offline voice, `0% BGM + 50–77 SFX`, gentle opening-consonant trim, frame-locked zero-rerender voice swap<br>**3D & 2.5D Staging:** Zero-clipping contacts, wave-synced boat feet, forehead-anchored sweat/tears, `+18°` lunge clamping<br>**WebGL & Lighting:** `multisampling={0}` fix, `45+ -> 3` shader optimization, `Luma 115–125 / Sat ~0.50` calibration |
| **`/felt-chibi-characters`** *(جديد / NEW)* | مصنع شخصيات لباد وورق مقوى 2.5D أصلية ومتكيفة مع أي قصة بدون أسماء ثابتة<br>*Story-adaptive, IP-safe, unnamed 2.5D layered felt & cardstock chibi character factory (Blender 5.2+ EEVEE + AgX)* | `felt_chibi_factory.py` + `recipe_schema_and_archetypes.json`: Catmull-Rom cutouts, spike-free limbs, 3D running stitches, brass buttons, 8 instant 1-frame expressions, 4 reaction presets, world-Y in-plane posing & Z-locked orbit protection |
| **`/felt-brick-diorama-lab`** *(محدّث / V7.1 Universal Studio Engine)* | استوديو إنتاج Three.js عمودي `9:16` (`Draft 1080p30 → Master 2K 1440×2560 @ 60fps`) بمعمارية **الركائز الأربع العالمية الصالحة لأي بيئة قصة** (`studioShell.js` للإضاءة والـ Gobo والـ `GTAOPass halfRes` والـ `BokehPass` والـ `CinemaFilmicWhipShader` + `universalBiomeKit.js` للتثبيت الأرضي `getGroundY(x,z)` وفحص خط الرؤية `obstacles` + `cameraDirectorUniversal.js` لإيقاع فايرال سريع `1.2–1.8s` ومؤثرات Whoosh تلقائية + `actingDirectorUniversal.js` للتمثيل الرزين بانتقالات `C2` وفانوس/أدوات البندول الفيزيائي) + **أشجار 3D منحوتة حقيقية** (`sculptedTrees3D.js` بلا كرات أو مجاديف) + **دمى القطيفة الـ 3D (`V6.4`: `43` تعبيراً، `17` فماً `ERR-54`، كفوف قطيفة بلا أصابع)** + **سيارات بكابينة مجوّفة وبحر GLSL صفر اختراق (`V6.5`)** + **59 مؤثراً صوتياً حقيقياً من ElevenLabs (`0% BGM`, `-14 LUFS`)** + **سجل منع الأخطاء `ERR-01 → ERR-64`** + **بوابات منع برمجية صارمة** (`preflightGate.mjs` و`verifyFinalVideo.mjs` مع `/rea-video` و`flaw_scan`)<br>*v7.1 Universal Studio Engine (Three.js r175 WebGL2, 9:16 `Draft 1080p30 -> Master 2K 60fps`): 4 biome-agnostic pillars (`studioShell.js`, `universalBiomeKit.js`, `cameraDirectorUniversal.js`, `actingDirectorUniversal.js`), `sculptedTrees3D.js` true 3D botanical trees, V6.4 3D Seamless Plush Puppets (43 expressions, 17 ERR-54 flush mouths, zero separate fingers), V6.5 hollow-cabin cars & zero-clip GLSL ocean, 59 bundled ElevenLabs SFX (`0% BGM`, `-14.0 LUFS`), 64-entry Error Registry (`ERR-01..ERR-64`), and hard-exit CLI compliance gates (`preflightGate.mjs` + `verifyFinalVideo.mjs`)* | `templates/` (`scaffoldProject.mjs`, `studioShell.js`, `universalBiomeKit.js`, `cameraDirectorUniversal.js`, `actingDirectorUniversal.js`, `sculptedTrees3D.js`, `preflightGate.mjs`, `verifyFinalVideo.mjs`, `audit-overlap.js`, `tactileDioramaKit.js`, `lightingAndSkyV6.js`, `ambientLifeV6.js`, `plushFeltPuppet3D.js`, `plushAnimator.js`, `cameraDirectorV63.js`, `cameraCheckV63.js`, `exportProfiles.js`, `objectPhysicsV65.js`, `oceanAndCoastalKit.js`, `avenueWorld360.js`, `PRODUCTION_CHECKPOINT.template.md`), `assets/sfx/` (`43` reactions + `16` objects ElevenLabs `.mp3`), `13` reference manuals (`ERR-01..ERR-64`, `avenue-visual-dna-recipe.md`, `v6-tactile-diorama-and-lighting.md`) + `CHECKPOINT.md` |
| **`/threejs-scene-director`** *(جديد / NEW)* | **مخرج مشاهد Three.js الكميّ** — توزيع الشخصيات (`I/L/A/2×2 Z`) بدون حجب، قفل خط الحركة `180°`، عدسات `filmGauge=35` لـ `9:16` و `16:9`، إضاءة ثلاثية النقاط + `Cylindrical Normal Map` للـ 2.5D، وبوابة فحص تلقائي قبل الرندر (`audit-overlap.js`)<br>*Quantitative Three.js blocking, lens/180-deg continuity, figure-ground lighting separation, 2.5D cutout safeguards, and mandatory `audit-overlap.js` pre-render gate* | `SKILL.md` + `references/blocking-and-camera.md` (Katz Shot-by-Shot math) + `references/lighting-and-separation.md` (Contrast/Rim/Fog/2.5D) + `scripts/audit-overlap.js` (automated NDC overlap, LOS occlusion, headroom & tangent auditor) |
| **`/3d-scene-life`** *(جديد / NEW)* | إثراء مشاهد Blender 5.2+ بعناصر Macro/Meso/Micro، توزيع Z-up عضوي، GPU instancing، وGobos<br>*Tactile diorama set dressing, Z-up organic placement, frustum-scoped instancing, gobos & 50–85mm DoF* | `SKILL.md` tuned for Intel Arc GPU + Blender 5.2/5.3 EEVEE Next |
| **`/camera-choreography`** *(جديد / NEW)* | ريج كاميرا حي ثلاثي العقد عالي الطاقة مستخلص فعلياً عبر `/rea-video` من 7 مقاطع مرجعية (للكاميرا والإيقاع فقط)<br>*High-energy 3-node Bezier Blender camera rig with 0.6–1.8s beats, Expo/Back speed-ramps, punch zooms & whip-orbits* | `SKILL.md` + `blender_camera_rig.py` + `camera_presets.json` |

---

## شرح تفصيلي للمهارات الخمس الجديدة وكيف تخدم صناعة ستايلك الخاص (Deep Guide to the 5 New Skills)

### 1. `/youtube-agent` — مساعد عمليات وتشغيل قنوات يوتيوب (`Jakeschincariol/youtube-agent-skill`)
- **متى تستخدمها؟** عندما تريد تقييم الخطاف قبل الإنتاج، ضبط العنوان والصورة المصغرة معاً كوحدة واحدة، تحليل منحنى الاحتفاظ (Retention CSV) لمعرفة الثانية التي يخرج فيها المشاهدون، أو تحويل التفريغ النصي إلى قائمة قص (EDL) لإزالة الفراغات.
- **أبرز ما تضيفه فوق `/ytb-research`:** لا تحتاج أي API Key نهائياً؛ تضيف 6 أدوات بايثون محلية فورية:
  - `hookscore.py` + `hooks.json` (21 صيغة خطاف وتقييم 5 خصائص للخطاف قبل الرندر).
  - `title.py` (فحص ازدواجية العنوان مع نص الصورة المصغرة واقتطاع العناوين على الجوال).
  - `retention.py` (ربط ملف CSV للاحتفاظ بالسكربت لتحديد أماكن الهبوط الحاد بدقة).
  - `deadair.py` و`chapters.py` و`swipe.py` (قص الهواء الميت، فصول يوتيوب المعتمدة، ومضاعف الأداء بالنسبة لمتوسط كل قناة).

### 2. `/gsap-skills` — محرك التحريك الاحترافي الرسمي (`greensock/gsap-skills`)
- **متى تستخدمها؟** كلما أردت حركة حيوية تشبه استوديوهات الموشن والأنيميشن الحقيقية بدلاً من الحركات الخطية الجامدة — سواء داخل `HyperFrames` أو `Remotion` أو `Three.js` أو `SVG`.
- **أبرز ما تضيفه:** معرفة رسمية دقيقة بـ GSAP 3 و**جميع الإضافات التي أصبحت مجانية 100% للاستخدام التجاري**:
  - `SplitText` (تايبوغرافي حركي وكابشنز سينمائية كلمة بكلمة وحرفاً بحرف).
  - `MorphSVG` و`DrawSVG` و`MotionPath` (تحويل الأشكال، رسم الخطوط بالحبر، والتحرك على مسارات منحنية).
  - `CustomEase` و`CustomBounce` و`Flip` (منحنيات Anticipation وOvershoot وتخميد فيزيائي حقيقي) مع قاعدة التزامن الحتمي (`paused: true` + `seek(frame/fps)`).

### 3. `/hyperframes` — محرك الفيديو بـ HTML/GSAP وعقيدة الحركة الاستوديوية (`heygen-com/hyperframes`)
- **متى تستخدمها؟** لبناء فيديوهات موشن جرافيكس، شروحات (Explainers)، كولاج، أو ستايلات 2D/2.5D/WebGL سريعة التعديل والرندر مباشرة بـ HTML/CSS/JS/GSAP بدون تعقيد React، أو لتطبيق قوانين انتقال المشاهد الاستوديوية على أي محرك آخر.
- **أبرز ما تضيفه:**
  - **Motion Doctrine (`motion-doctrine` + `cut-the-curve` + `seam-craft`):** قانون المتجهات (**Vector Law**: اتجاه وسرعة خروج المشهد A تحدد دخول المشهد B في منتصف الحركة ليشعر المشاهد بكاميرا واحدة متصلة)، منع الاهتزاز العشوائي الفارغ (**Ban on Idle Wobble**)، لحظة السكون قبل الذروة، و**Seam Gate**.
  - **450+ مكوّن قابل للتعديل** (`hyperframes-registry`)، 12+ قالب إطارات وكابشنز، مؤثرات صوتية مدمجة (`media-use`)، ومسارات `style-sampling` و`reverse-any-video` و`remotion-to-hyperframes`.

### 4. `/openmontage` — عقل الاستوديو الإخراجي، قوالب الأسلوب، ومحرك Ink Theater (`OpenMontageInc/OpenMontage`)
- **متى تستخدمها؟** لتحويل الإنتاج من "كود عشوائي يكرر نفس الشكل" إلى **استوديو إخراجي حقيقي** له ذوق فني محدد، خط إنتاج شخصيات منظم، وأساليب بصرية متعددة غير محدودة بستايل واحد.
- **أبرز ما تضيفه:**
  - **Taste Direction (`taste-direction.md`):** تحديد 3 مؤشرات رقمية قبل التصميم (`visual_variance`, `motion_intensity`, `information_density`) وقائمة منع القوالب المبتذلة.
  - **Atelier Mode (`bespoke-composition.md`):** مبدأ *"أعد استخدام معرفة المحرك، لا تعِد استخدام المكونات الإبداعية"* مع فحص تميّز المشاهد (`scene_distinctness`) لمنع تكرار نفس الكادر في كل مشهد.
  - **Character Animation Pipeline & Ink Theater (`ink-theater/`):** مسار كامل (`character_design -> rig_plan -> pose_library -> action_timeline`) + محرك رسم حبري متغير السماكة (`inkRibbon`) مع غليان خطوط (`boil` حتمي بـ ~9fps) و**تحريك حقيقي بالتقاط الحركة CMU Mocap (`ink-puppet.js`)** يضم 12 حركة جاهزة وقابلة للتوسيع من أي ملف `.bvh`.
  - **26 مهارة تقنية منتقاة (`craft-skills/`):** 11 دليلاً متخصصاً في **Three.js** (إضاءة، خامات، شيدرز، Postprocessing، بناء عوالم) + `visual-style` و`character-rigging` و`svg-character-animation` و`pose-library-design` و`remotion-best-practices`.

### 5. `/plan-critique` — نظام التخطيط والنقد التنافسي والتنفيذ الآمن (`serbanghita/plan-critique-skills`)
- **متى تستخدمها؟** قبل إعادة تصميم أي مهارة كبيرة (مثل تطوير `/toon-video-studio`) أو بناء محرك ستايل جديد عبر `/style-short` — حتى لا نبدأ بالبرمجة قبل كشف الثغرات والافتراضات الخاطئة.
- **أبرز ما تضيفه:**
  - دورة كاملة متوافقة أصلياً مع **Antigravity (`.gemini/plan-critique-config.json`)**: `plan-create` -> `plan-critique` (مراجعة نقدية مبنية على أدلة من الملفات الفعلية بتصنيف `CONFIRMED`/`UNVERIFIED` وتقييم 1–10) -> `plan-cycle` (حتى 3 جولات تحسين تلقائي مع أخذ موافقتك على أي قرار غير بديهي) -> `plan-execute` (تنفيذ خطوة بخطوة مع تحقق) -> `plan-archive`.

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

المستودع يحتوي على [`.agents/skills.json`](./.agents/skills.json) الذي يشير تلقائياً إلى مجلد `skills/`. بمجرد عمل `git clone` وفتح مجلد `My-Skills` في Antigravity، سيتعرف الوكيل تلقائياً على جميع المهارات العشر!

---

## أمثلة الاستخدام بأوامر السلاش (How to Use with `/`)

بعد التثبيت، افتح محادثة جديدة واكتب مباشرة:

- **اكتشاف الفيديوهات الناجحة في قناة وبناء خطافات وسكربت بصوتك:**
  ```text
  /ytb-research حلّل قناة @handle واستخرج الفيديوهات المتفجرة (Outliers) وابنِ لي معيار خطافات (Hook Machine)
  ```
- **فحص وتقييم الخطاف والعنوان والصورة المصغرة أو منحنى الاحتفاظ بدون API Key:**
  ```text
  /youtube-agent قيّم 5 خطافات لفكرتي عبر hookscore.py وافحص تناسق العنوان مع نص الصورة المصغرة عبر title.py
  ```
- **تحليل فيديو أو قناة بالكامل هندسياً:**
  ```text
  /rea-video حلّل هذا الفيديو واستخرج خطاف أول 5 ثوانٍ وخريطة الإيقاع وملف style.json: <URL_OR_FILE>
  ```
- **التخطيط والنقد المنهجي قبل بناء ستايل أو إعادة تصميم محرك:**
  ```text
  /plan-critique cycle صمّم خطة إعادة تطوير toon-video-studio بمستوى استوديو حقيقي وانقدها قبل التنفيذ
  ```
- **بناء فيديو موشن جرافيكس بـ HTML/GSAP وتطبيق قانون الاستمرارية الحركية:**
  ```text
  /hyperframes اصنع فيديو 45 ثانية بستايل Editorial Motion مع تطبيق motion-doctrine و cut-the-curve
  ```
- **تطبيق تحريك GSAP متقدم (`SplitText`, `MorphSVG`, `CustomEase`):**
  ```text
  /gsap-skills صمّم تايملاين paused متزامن مع الفريمات لتحريك العناوين والأشكال بحركة فيزيائية ناعمة
  ```
- **الإخراج الاستوديوي وتحديد الذوق الفني ومحرك Ink Theater / CMU Mocap:**
  ```text
  /openmontage ابنِ Taste Profile وملف أسلوب مخصص واستخدم Ink Theater مع حركات CMU Mocap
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
| **Python 3.11 / 3.12** | `/ytb-research`، `/youtube-agent` (stdlib فقط)، `/rea-video`، `/style-short`، DSP وRater في `/toon-video-studio` | `winget install Python.Python.3.12` / `brew install python@3.12` |
| **FFmpeg + FFprobe** | جميع مهارات الفيديو والصوت (تقطيع، دمج، استخراج فريمات، قياس Loudness `-14 LUFS`) | `winget install Gyan.FFmpeg` / `brew install ffmpeg` |
| **Node.js 22.19+ & Chrome** | رندر `/hyperframes` (يتطلب Node 22.19+)، Remotion + Three.js (`style-short` و`toon-video-studio`)، و`Sculta` | `winget install OpenJS.NodeJS.LTS` / `brew install node` |
| **Blender 5.2** *(اختياري / Optional)* | فقط لـ Engine A (`blender-toon`) وEngine C (`stickman-blender`) داخل `/toon-video-studio` | [blender.org/download](https://www.blender.org/download/) أو `python kit/setup.py` |

> **ملاحظة حول النماذج المحلية:** جميع أدوات التحليل الصوتي والبصري (`faster-whisper`, `Demucs`, `AST`, `CLAP`, `YuNet`, `RapidOCR`, `Kokoro-82M`) وأدوات `/youtube-agent` و**GSAP 3** **مجانية ومحلية 100%** بدون مفاتيح API.

---

## هيكل المستودع (Repository Structure)

```text
My-Skills/
├── plugin.json                         # Antigravity Plugin manifest (v2.0.0)
├── .agents/skills.json                 # Automatic workspace discovery for Antigravity
├── install.ps1                         # Windows one-command installer (all 10 skills)
├── install.sh                          # macOS / Linux one-command installer (all 10 skills)
├── LICENSE                             # MIT License + Third-Party Notices
└── skills/
    ├── ytb-research/                   # /ytb-research — YouTube/Reels outlier discovery, Hook Machine & scriptwriter
    ├── youtube-agent/                  # /youtube-agent — 11 zero-API-key YouTube ops modules + 6 stdlib Python tools
    │   ├── SKILL.md                    # Unified router + synergy with /ytb-research
    │   ├── templates/voice.md          # Creator voice template
    │   └── modules/yt-*/               # yt-script, yt-package, yt-edit, yt-retention, yt-viral, yt-shorts, yt-comment, yt-plan, yt-seo, yt-chapters, yt-audit
    ├── rea-video/                      # /rea-video — Forensic video reverse-engineering & style extraction
    ├── style-short/                    # /style-short — Director plan, Two-Piles custom style Blueprint or Remotion/Three.js Short
    ├── toon-video-studio/              # /toon-video-studio — 4-pipeline 3D cartoon Shorts studio + Blind 8-Row Rater
    ├── gsap-skills/                    # /gsap-skills — Official GreenSock GSAP 3 AI skills (all plugins 100% free)
    │   ├── SKILL.md                    # Unified router + deterministic paused-timeline video rules
    │   ├── llms.txt & examples/        # Agent index + vanilla/react/vue/nuxt demos
    │   └── modules/gsap-*/             # core, timeline, scrolltrigger, plugins, utils, react, performance, frameworks
    ├── hyperframes/                    # /hyperframes — HTML/CSS/JS/GSAP deterministic video engine + Motion Doctrine
    │   ├── SKILL.md                    # Master contract + 14-module router
    │   ├── assets/, references/, scripts/  # 12+ frame presets, specs, plugin-cli.mjs
    │   └── modules/                    # motion-doctrine, cut-the-curve, seam-craft, captions-overlay, oversized-cursor, hyperframes-{core,cli,registry}, media-use, style-sampling, reverse-any-video, remotion-to-hyperframes, slideshow, figma
    ├── openmontage/                    # /openmontage — Agentic video studio brain, Style Playbooks, Ink Theater & 26 craft skills
    │   ├── SKILL.md                    # 3-layer architecture router + full runtime setup guide
    │   ├── AGENT_GUIDE.md & PROJECT_CONTEXT.md
    │   ├── pipeline_defs/ & styles/    # 13 YAML pipelines + 5 Style Playbooks + custom schema
    │   ├── director-skills/            # Layer-2 Stage Directors, Taste Direction, Atelier Bespoke Composition, Reviewer
    │   ├── ink-theater/                # Deterministic hand-drawn SVG/GSAP + 12 CMU Mocap puppet clips
    │   └── craft-skills/               # 26 curated Layer-3 skills (Three.js ×11, character rigging/SVG/poses, visual-style, Remotion, FFmpeg)
    ├── plan-critique/                  # /plan-critique — Plan -> Adversarial Critique -> Cycle -> Execute -> Archive
    │   ├── SKILL.md                    # Unified router with native Antigravity/Agy support
    │   ├── docs/                       # agy.md, methodologies.md, claude-code.md, codex.md, copilot.md
    │   └── modules/plan-*/             # plan-create (+ working-agreement.md), plan-critique, plan-cycle, plan-execute, plan-archive
    ├── My Best Practice/               # /my-best-practice — Biome-agnostic 3D Environment & Cinema Graphics Workflow (ZERO characters/animation/camera)
    └── My Past Experiments/            # /my-past-experiments — Battle-tested 3D Shorts, WebGL & Kokoro-82M guardrails
```

---

## التراخيص والاعتمادات (Licenses & Credits)

يحتفظ كل مكوّن مفتوح المصدر مضمّن في هذا المستودع برخصته الأصلية (MIT / Apache-2.0 / AGPL-3.0 / SIL OFL). راجع ملف [`LICENSE`](./LICENSE) للتفاصيل الكاملة:
- `Mohcen56/ytb-research-skills` (MIT)
- `Jakeschincariol/youtube-agent-skill` (MIT)
- `kelano86/reverse-video` (MIT)
- `JuneYaooo/rea-video` (Apache-2.0)
- `mromidev/claude-animated-shorts` (MIT)
- `WinkLore/cartoon-shorts-kit` (MIT)
- `BetaVersionHQ/beta-version-toon-studio` (MIT)
- `stickman-whatif-studio` (MIT)
- `greensock/gsap-skills` (MIT)
- `heygen-com/hyperframes` (Apache-2.0)
- `OpenMontageInc/OpenMontage` (AGPL-3.0 — يحتفظ مجلد `skills/openmontage/` برخصته الأصلية AGPL-3.0 كاملة)
- `serbanghita/plan-critique-skills` (MIT)
- `wrong-nebula/sculta` / `sculta-3d` (GPL-3.0-or-later — يُستدعى خارجياً عبر `npx -y sculta-3d`)
