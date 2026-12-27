# Production Checkpoint — `<PROJECT_TITLE>`

> **القاعدة الإلزامية:** أنشئ نسخة من هذا الملف في جذر مجلد الفيديو (`<video-project>/PRODUCTION_CHECKPOINT.md`) عند بدء أي مقطع جديد، وحدّثه فوراً بعد كل مرحلة أو إعادة محاولة (`Retry`) أو ملاحظة من المستخدم. عند استئناف المحادثة أو فتح محادثة جديدة، اقرأ هذا الملف أولاً قبل تنفيذ أي خطوة!

- **اسم المشروع / المقطع:** `<project_slug>`
- **المسار (`Project Root`):** `<absolute_path>`
- **تاريخ آخر تحديث:** `<YYYY-MM-DD HH:MM>`
- **إصدار السكيل:** `felt-brick-diorama-lab v5.3`
- **الحالة الحالية (`Status`):** `IN_PROGRESS` *(IN_PROGRESS | WAITING_USER | BLOCKED | COMPLETED)*
- **أين وقف الـ Agent بالضبط (`Stopped At`):** `<مثلاً: Stage 3 — فحص all_shots_proof_sheet.png قبل دمج Remotion>`
- **الخطوة التالية المباشرة (`Exact Next Action`):** `<أمر واحد واضح ومباشر لاستكمال العمل فوراً بدون تخمين>`

---

## 1. مسار المراحل (`Stage Progress & Retry Counter`)

| المرحلة | الحالة | عدد الإعادات (`Retries`) | الملفات / المخرجات المُنتَجة | ملاحظات مختصرة |
| :--- | :---: | :---: | :--- | :--- |
| **Stage 0: السكربت + `WORLD_TOPOLOGY.json`** | `PENDING` | `0` | `script.md`, `WORLD_TOPOLOGY.json` | |
| **Stage 1: مراجع نانو بنانا (`Template A/B`) + `SCENE_BLUEPRINT.json`** | `PENDING` | `0` | `refs/*.png`, `SCENE_BLUEPRINT.json` | |
| **Stage 2: الصوت والتوقيت (`Voice + Captions + Foley`)** | `PENDING` | `0` | `audio/voice.wav`, `audio/master.wav` | |
| **Stage 3: بناء العالم 60/40 + الشخصيات (`v5.1`) + المجسمات (`v5.2`)** | `PENDING` | `0` | `src/worlds/`, `public/models/*.glb` | |
| **Stage 4: الفحص الرياضي والبصري (`audit-overlap` + `all_shots_proof_sheet.png`)** | `PENDING` | `0` | `out/all_shots_proof_sheet.png` | |
| **Stage 5: رندر اللقطات + مونتاج `Remotion` + فحص `flaw_scan` (`0 PASS`)** | `PENDING` | `0` | `out/final_nocaptions.mp4`, `out/final.mp4` | |

> **قاعدة منع الدوران اللانهائي (`Max 3 Retries Guard`):** إذا وصل عدد إعادات أي مرحلة أو لقطة إلى **`3`** دون حل السبب الجذري، **توقّف فوراً**، سجّل الخطأ في الجدول أدناه، واطلب قرار المستخدم بدل استهلاك الحصة في محاولات متكررة!

---

## 2. حالة اللقطات (`Per-Shot Status — للمقاطع متعددة اللقطات`)

| اللقطة | البيئة / المجمّع | `audit-overlap` | الرندر | الإعادات | الحالة والملاحظة |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `shot_01` | `village_core` | `PENDING` | `PENDING` | `0` | |
| `shot_02` | `village_core` | `PENDING` | `PENDING` | `0` | |

*(عند إصلاح لقطة واحدة فقط، استخدم `renderShots.mjs --only shot_XX` وحدّث صفّها هنا فقط!)*

---

## 3. سجل الإعادات والأخطاء (`Retry & Error Log`)

| # | الوقت | المرحلة / اللقطة | رمز الخطأ (`ERR-XX`) | سبب الإعادة | كيف تم إصلاحه؟ |
| :---: | :--- | :--- | :---: | :--- | :--- |
| `1` | | | `ERR-__` | | |

---

## 4. قرارات المستخدم المقفولة (`Locked User Decisions — لا تتراجع عنها أبداً!`)

- **الأسلوب والإضاءة:** `<مثلاً: مزاج غروب ذهبي في الساحة ومطر بارد على الجسر>`
- **اللغة والصوت:** `<مثلاً: عربي / إنجليزي — 0% BGM Tactile Foley>`
- **تعديلات اعتمدها المستخدم:** `<اكتب هنا أي تعديل وافق عليه المستخدم حتى لا يُلغى بالخطأ عند الاستئناف>`
