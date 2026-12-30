# Production Checkpoint — `<PROJECT_TITLE>`

> **القاعدة الإلزامية (`V7.1 Universal Studio Engine`):** لا تحذف هذا القالب ولا تختصره أبداً (`preflightGate.mjs` يمنع الرندر عند اختصاره!). أنشئ المشروع عبر `templates/scaffoldProject.mjs` (تلقائياً بالركائز الأربع العالمية الصالحة لأي بيئة قصة)، عبّئ بوابة التوقيع (القسم 1.5) قبل كتابة الكود، وحدّث الجدول بعد كل مرحلة.

- **اسم المشروع / المقطع:** `<project_slug>`
- **المسار (`Project Root`):** `<absolute_path>`
- **تاريخ آخر تحديث:** `<YYYY-MM-DD HH:MM>`
- **إصدار السكيل:** `felt-brick-diorama-lab v7.1 (Universal Studio Engine • 4 Pillars • 3D Sculpted Trees • Hard CLI Gates • 2K 60fps)`
- **الحالة الحالية (`Status`):** `IN_PROGRESS` *(IN_PROGRESS | WAITING_USER | BLOCKED | COMPLETED)*
- **أين وقف الـ Agent بالضبط (`Stopped At`):** `<المرحلة الحالية>`
- **الخطوة التالية المباشرة (`Exact Next Action`):** `<أمر واحد مباشر>`

---

## 1. مسار المراحل الإلزامي (`V7.1 Universal Studio Workflow`)

| المرحلة | الحالة | الإعادات | بوابة العبور الإلزامية (`EXIT 0`) | ملاحظات |
| :--- | :---: | :---: | :--- | :--- |
| **Stage 0: `scaffoldProject.mjs` + السكربت + الصوت + `WORLD_TOPOLOGY.json`** | `PENDING` | `0` | تعبئة القسم 1.5 بالكامل (`PASS`) + BOM-free JSON (`ERR-64`) | |
| **Stage 1: بناء بيئة القصة فوق `universalBiomeKit.js` + `sculptedTrees3D.js`** | `PENDING` | `0` | `getGroundY` + `registerObstacle` + صفر كرات (`ERR-56/63`) | |
| **Stage 2: `createStudioShell` بمزاج مستقل لكل موقع (`studioShell.js`)** | `PENDING` | `0` | مزاج مستقل لكل داخلي/خارجي (`ERR-58`) | |
| **Stage 3: الشخصيات (`V6.4` مفاتيح صحيحة `ERR-63`) + `actingDirectorUniversal.js`** | `PENDING` | `0` | انتقالات `C2` رزينة (`ERR-61`) + أدوات بندول (`ERR-62`) | |
| **Stage 4: كاميرا فايرال سريعة (`cameraDirectorUniversal.js` — `1.2–1.8s` + Whoosh)** | `PENDING` | `0` | `runSightlineAudit = 0` + متوسط النبضة `<= 2.0s` (`ERR-59`) | |
| **Stage 5: `preflightGate.mjs` + `draft_1080p30` + لوحة فحص وماكرو عبر `flash`** | `PENDING` | `0` | `preflightGate.mjs EXIT 0` + `0` أخطاء P0 بصرية/ماكرو | |
| **Stage 6: الرندر النهائي `master_2k60` + ElevenLabs SFX + `verifyFinalVideo.mjs`** | `PENDING` | `0` | `verifyFinalVideo.mjs EXIT 0` (`/rea-video` + `-14 LUFS`) | |

> **قاعدة منع الدوران اللانهائي (`Max 5 Retries Guard`):** إذا وصلت إعادات أي مرحلة أو لقطة إلى **`5`** دون حل جذري، **توقّف فوراً** واستشر المستخدم!

---

## 1.5 بوابة التوقيع الإلزامية قبل كتابة الكود (`V7.1 Pre-Code Sign-Off Gate — HARD STOP`)

> **ممنوع تعديل `src/` قبل تعبئة القيم الفعلية وتوقيع كل صف بـ `PASS` (`ERR-01 → ERR-64`)!**

| البند الإلزامي (مرجع الأخطاء) | القيمة / الإحداثي الفعلي في هذا المشروع | التوقيع |
| :--- | :--- | :---: |
| **1. الركائز الأربع والمحرك (`ERR-55, 58`):** تشغيل `scaffoldProject.mjs` + استخدام `createStudioShell` بمزاج مستقل لكل موقع داخلي/خارجي (صفر تبديل `root.visible` تحت إضاءة واحدة!) + قفل بيئة البطل الأولى (`<= 12s` Look-Lock) أولاً | `<biome=__, moods=__>` | `PENDING` |
| **2. التضاريس، خط الرؤية والأشجار (`ERR-29, 53, 56, 63`):** `createBiomeWorld({ groundFn })` لتثبيت كل أقدام ومجسم على `getGroundY(x,z)` + تسجيل كل الأشجار والأعمدة في `world.obstacles` + استخدام `sculptedTrees3D.js` (0% كرات) + أفق 360° بتلال ناعمة (صفر مخاريط حادة أو خامات بكسل) | `<groundFn=true, obstaclesRegistered=true, trees=sculptedTrees3D>` | `PENDING` |
| **3. الشخصيات والأنيميشن الرزين والأدوات (`ERR-52, 54, 61, 62, 63`):** مفاتيح `createPlushFeltPuppet` الصحيحة (`sailor_cap/turban`, `full_tufted/none`)، كفوف قطيفة بلا أصابع، `evaluatePathWalk` + `evaluateBlendedActingTimeline` (`C2` رزين بلا قفزات أو مسح لـ `bodyRoot.scale`!)، وأدوات محمولة ببندول جاذبية (`createPendulumLantern`) | `<castCount=__, walkSpeed=2.5, pendulumProps=__>` | `PENDING` |
| **4. الإيقاع السريع وفحوصات الكادر (`ERR-57, 59, 60`):** `createViralCameraDirector` (`1.2–1.8s`، `<= 2.4s` max)، `runSightlineAudit = 0`، و`auditScene` يفحص **جميع الشخصيات الظاهرة معاً** عند كل نبضة (صفر `.slice(0,1)`) | `<avgBeatSec=__, sightlineAudit=true, allActorsAudited=true>` | `PENDING` |
| **5. بوابة `preflightGate.mjs` والماكرو قبل `2K60` (`ERR-46, 54, 55, 60, 62`):** `node scripts/preflightGate.mjs --project . --audit-json qa/math_audit.json` (`EXIT 0`) + فحص لوحة `draft_1080p30` وماكرو الوجوه ومسكة الأدوات والأقدام عبر ناقد `flash` مستقل | `<preflightExit=__, macroChecked=__>` | `PENDING` |
| **6. الصوت (`0% BGM`, `-14 LUFS`) وبوابة `/rea-video` (`ERR-43, 46, 60, 64`):** `package.json` بلا BOM + favicon inline + مكساج مع محدد قمة `alimiter=0.78` + `node scripts/verifyFinalVideo.mjs out/<final>.mp4` (`EXIT 0`) | `<sfxCount=__, verifyFinalExit=__>` | `PENDING` |
