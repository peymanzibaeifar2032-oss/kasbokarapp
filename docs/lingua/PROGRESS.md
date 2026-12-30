## LINGUA AI 3.8.1 — tutor accuracy, separated meaning/explanation, active-only minutes & online/offline history (30 Dec 2026)

- **Tutor backend (`netlify-tutor/netlify/functions/tutor.mjs` + `netlify/lib/roleplay_feedback.mjs`):** added explicit `roleplay-feedback` mode returning valid JSON `{ mistakes: [{ userSentence, explainFa, correctEn, meaningFa }] }` with empty array `[]` allowed and server-side filtering that strips capitalization/punctuation-only diffs. Local unit test (`tests/tutor_roleplay_feedback_unit.mjs`): 5/5 passed. **Netlify deploy NOT completed:** deploy attempt `6b351699e379d18e0a059f3b` on site `0aa04db1-7b33-4bd9-a2c8-2a7b539d00fc` was skipped by Netlify with `Skipped due to account credit usage exceeded`; live server still runs the previous deploy until Netlify credits reset or plan/host changes.
- **No fabricated mistakes & explicit offline notice:** removed fabricated capitalization/period filler mistakes in `smart_upgrade.js`. Completely correct sentences return 0 mistakes and show «خطای مهمی پیدا نشد» with 0 fake SRS entries. Offline mode and fallback explicitly show «در حالت آفلاین بررسی محدود است».
- **Separated `meaningFa` and `explainFa` + card repair + smart distractors:** `meaningFa` and `explainFa` are stored separately; automatic idempotent `repairSmartData` fixes broken v3.8.0 cards on load and on backup restore without losing progress; Smart Review «معنی» distractors draw only clean `meaningFa` of similar length and same type (word/phrase/sentence, question/statement).
- **Real active-time minutes only:** replaced fake fixed `logMinutes` calls with real active-time tracking (`activeSeconds`) that counts only while visible and recently interacted (60s idle cutoff) and pauses on idle/blur/hidden tab.
- **Online vs. offline history:** `roleplayHistory` accurately records `mode`/`connectionMode` (`"online"` vs `"offline"`), displayed with badges in Weekly Report and preserved in backup/restore.
- **Version & sync:** version `3.8.1`, `versionCode 30`, cache `lingua-ai-pwa-3.8.1`. Synced `web/`, `pwa-lingua/`, `public/lingua/`, and Android `assets/web/`. Fixed `tools/sync_lingua_subpath.sh` to include `smart_upgrade.js`.
- **Tests:** added `phase_381_tutor_accuracy_browser.py` (28/28 on `web/`, 29/29 on `public/lingua/`) and `tutor_roleplay_feedback_unit.mjs` (5/5). All 13 suites pass 100% on both `web/` and `public/lingua/`.
- **APK:** `releases/LINGUA-AI-3.8.1-full.apk` (2,049,653 bytes, `versionCode 30`, `versionName 3.8.1`, cert `e4cc18a028edc41e68ebcff7eaec771ce92852aa9beea1d2476a46361b3768c9`, zero secrets).
- **Not tested on real devices:** Android install/update, speaker, vibration, microphone, and iPhone Safari home-screen install/offline use.

## LINGUA AI 3.7.1 — review fixes (30 Dec 2026)

- **Daily plan:** removed the manual ✓ button. A step is done only through real practice completion (existing `onActivity` hooks). Each unfinished step has a calm «امروز رد می‌کنم» (English: Skip today). Skipped is stored separately from done, survives reload, is not offered by «ادامه بده», never triggers the end-of-day celebration, and records no activity, so it does not count toward the streak. Doing the real practice later turns a skipped step into done.
- **Backup:** `lingua_motivation_v1:<profile>` (story, before/after, celebration settings) is exported and restored; the bare key `lingua_motivation_v1` is also covered. A legacy backup without motivation data leaves existing motivation data untouched. Monthly voice recordings (IndexedDB) stay out of backups, and the Backup section in Settings now shows a clear notice: «ضبط‌های ماهانهٔ صدا فقط روی همین گوشی ذخیره می‌شوند و داخل فایل پشتیبان نیستند.» (English equivalent when the UI is English).
- **Home:** the accent/speed bar and the focus pad bar are no longer shown on Home; they remain on Practice screens and are also in a new Settings card «لهجه، سرعت پخش و پد تمرکز». Home order is title bar, greeting, streak strip, «ادامه بده» hero, then the daily plan. Step titles and subtitles wrap instead of being cut with ellipsis, in Persian RTL and English LTR at 390px.
- **Placement prompt:** asked only once per profile and only before the learner has started (no placement, no lessons, activity, SRS or started daily-plan step). Once shown it is remembered (`placementPromptSeen`). It never opens while the end-of-day celebration is open, and the celebration never opens while the placement prompt is open.
- Version 3.7.1, versionCode 28, cache `lingua-ai-pwa-3.7.1`. Existing progress, backups, lesson IDs and level IDs unchanged. AI Tutor access code unchanged and excluded from backups.
- **Tests:** new `phase_371_review_fixes_browser.py`; `phase_360` and `phase_370` now complete steps through real completion instead of the removed ✓ button. All 11 suites pass on source web and public/lingua.
- **Artifacts:** `shots/v371/home-390-dark.png`, `shots/v371/home-390-light.png`; APK `releases/LINGUA-AI-3.7.1-full.apk`.
- **Not tested on real devices:** Android install/update, speaker, vibration, microphone; iPhone Safari home-screen install and offline use.

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۶ دی ۱۴۰۵ / 27 Dec 2026 — **۱۱۴ از ۱۱۴ (همهٔ ۷ سطح کامل شد)**

- **انجام‌شده: ۱۱۴ از ۱۱۴ درس (114/114) — Pre-A1، A1، A2، B1، B2، C1 و C2 صد درصد Deep V2**
  - C2: هر ۱۵ درس Deep V2 است، بخش‌های `c2-s1` تا `c2-s5`، هر کدام ۳ درس و یک مرور ۸ سؤالی (۵ مرور). هر درس توضیح انگلیسی کنار فارسی دارد و هر ۶ مهارت تحلیلی را دارد.
  - درس نمونهٔ تأییدشدهٔ `c2-s2-l1` دست‌نخورده ماند (با نسخهٔ پشتیبان `backup-before-c2-deep` یکی است).
  - طول متن خواندن C2 (کلمه): c2-s1-l1 685، c2-s1-l2 664، c2-s1-l3 656، c2-s2-l1 707، c2-s2-l2 659، c2-s2-l3 664، c2-s3-l1 650، c2-s3-l2 664، c2-s3-l3 656، c2-s4-l1 656، c2-s4-l2 661، c2-s4-l3 651، c2-s5-l1 654، c2-s5-l2 718، c2-s5-l3 689. همه داخل بازهٔ ممیزی ۶۵۰ تا ۷۶۰ هستند.
  - آزمون پایانی C2: `c2-final` — ۲۰ سؤال، ۴ سؤال از هر بخش، قبولی ۸۰٪ یعنی ۱۶ از ۲۰ (۱۵ از ۲۰ رد، ۱۶ از ۲۰ قبول). در index.html و فهرست کش sw.js وصل است.
  - ۳۸ مرور بخش و ۷ آزمون پایانی (pre-a1 تا c2) کامل‌اند.
- **بازبینی دستی C2 (انگلیسی/فارسی، کلیدها، توضیح‌های کپی‌شده):**
  - یک ویرایش در ساعت ۰۳:۱۸ ترجمهٔ فارسی ۴ مثال `c2-s1-l2` و ۱ مثال `c2-s3-l1` را با ترجمهٔ تمرین‌های دیگر عوض کرده بود و مثال‌ها با انگلیسی نمی‌خواندند. ترجمه‌های درست برگردانده شد. صورت فارسی همان تمرین‌ها که در همان ویرایش با جواب انگلیسی هماهنگ شده بود، درست ماند.
  - مرور `c2-s3` سؤال ۷: صورت فارسی «باران در طول هفته پراکنده بود» بود ولی جواب «Complaints were sporadic during the winter.» است؛ صورت به «شکایت‌ها در طول زمستان پراکنده بود» اصلاح شد.
  - `c2-final` سؤال ۱۰: جواب «has» هم پذیرفته می‌شد، در حالی که التزامی شکل سادهٔ «have» می‌خواهد؛ «has» حذف شد. سؤال ۳ توضیح «Had they told.» داشت؛ به «Had they known.» اصلاح شد.
  - `c2-s2-l3` آزمون ۵: فارسی «فرصت ثبت‌نام» داشت ولی جواب دربارهٔ ثبت‌نام نیست؛ فارسی اصلاح شد.
  - `c2-s4-l3` تمرین ۵: راهنمای «(شواهد)» بود ولی جواب claim است؛ به «(ادعا)» اصلاح شد. تمرین ۱۱: فارسی «جالب» بود ولی جواب promising است؛ به «امیدوارکننده» اصلاح شد.
  - `c2-s5-l2` تمرین‌های ۱۵ و ۱۶: صورت فارسی/انگلیسی داخل صورت سؤال با متن textEn یکی نبود؛ صورت سؤال با متن هماهنگ شد.
  - `c2-s2-l2` متن خواندن: جملهٔ انگلیسی «The second used an it-cleft...» ترجمهٔ خود جملهٔ تأکیدی را داشت؛ ترجمه اصلاح شد.
  - نمونه جواب‌ها و توضیح‌هایی که از سؤال دیگری کپی شده بود و با سؤال نمی‌خواند: `c2-s1-l3` تمرین ۲۰ (napkins)، `c2-s2-l2` تمرین ۲۰ (Mina / opened the door برای Karim / paid the bill) و rubric آن، `c2-s2-l3` تمرین ۲۰ (the speaker)، `c2-s3-l2` تمرین ۲۰ (sleeping)، `c2-s5-l1` تمرین‌های ۱۵ و ۱۶ (answer / storm, concert)، `c2-s5-l2` تمرین ۲۰ (خواهر و پول سفر). توضیح‌های کوتاه نامربوط: `c2-s1-l2` تمرین ۱۸، `c2-s2-l2` تمرین‌های ۱ و ۱۴، `c2-s3-l1` تمرین ۲۳، `c2-s3-l2` آزمون‌های ۲ و ۷، `c2-s5-l2` تمرین ۱۸، و rubric تمرین ۱۶ در `c2-s2-l3` و تمرین ۲۰ در `c2-s5-l2` و تمرین ۲۰ در `c2-s1-l2`.
  - توضیح نمونه‌های اصلاح‌شده طوری نوشته شد که جملهٔ مثال‌های درس را کپی نکند و واژهٔ درس‌نداده نداشته باشد (ممیزی این را بررسی می‌کند).
  - این بازبینی دستی بود، نه بررسی واژه‌به‌واژه با ابزار ترجمه.
- **تست‌ها (محلی، بعد از اصلاح‌ها):**
  - phase10 محتوا: ۰ خطا (۱۱۴ درس، ۳۸ مرور).
  - phase10 موتور: ۶۷ از ۶۷.
  - phase11: ۱۱۳ از ۱۱۳.
  - phase12 کیفیت عمیق: ۱۱۴ درس و ۷ آزمون پایانی، ۰ خطا. آزمون C2: ۲۰ سؤال، قبولی ۱۶ (۸۰٪).
  - phase12 مرورگر: ۷۹۶ از ۷۹۶، شامل مرور هر ۵ بخش C2 (کلید ۸ از ۸ و جواب غلط ۰ از ۸)، Deep V2 بودن ۱۵ درس، توضیح انگلیسی ۱۵ درس، معنی آفلاین همهٔ واژه‌های متن خواندن ۱۵ درس، و آزمون پایانی C2: ۱۵ از ۲۰ رد، ۱۶ از ۲۰ قبول، ۲۰ از ۲۰ با کلید. پیشرفت ذخیره‌شده و localStorage حفظ شد.
  - مسیرهای تست‌ها هیچ `/workspace` ثابتی ندارند.
  - هیچ مقدار کلید API از متغیرهای محیطی در web، public، worker، android یا داخل APK پیدا نشد. درِ کد دسترسی معلم هوشمند سر جایش است و کد داخل برنامه نوشته نشده.
- **APK نهایی:** `/workspace/lingua-ai/releases/LINGUA-AI-3.2.0-deep-v2-full.apk` — ۱٬۸۳۵٬۴۳۶ بایت، package `com.peymanzibaeifar.linguaai`، versionCode 16، versionName 3.2.0. امضای v2 و v3 با کلید انتشار خود LINGUA AI، گواهی SHA-256 `e4cc18a028edc41e68ebcff7eaec771ce92852aa9beea1d2476a46361b3768c9` (مطابق). SHA-256 فایل: `46c942c2dc202add1a8835d63906e66b7d2e21e3e5424ecf9c05a512512e8739`. هر ۷ آزمون پایانی داخل APK است و هر ۷۱ فایل web داخل APK با web یکی است.
- **وب محلی:** `netlify-tutor/public` همگام شد؛ sw.js کش `lingua-ai-pwa-3.1.0-deep114` دارد و `master_lessons_c2_final.js` در sw.js و index.html هست.
- **انتشار Netlify:** یک بار امتحان شد (شناسهٔ `6b305557fc3e88c37e455f3d`) و باز رد شد: «Skipped due to account credit usage exceeded». دوباره امتحان نشد. سایت زنده هنوز کش `lingua-ai-pwa-3.1.0-deep67` را نشان می‌دهد و `master_lessons_c2_final.js` روی آن 404 است.
- **تست‌نشده:** نصب روی گوشی واقعی؛ میکروفون و بلندگو؛ معلم هوشمند واقعی (مرحلهٔ معلم واقعی در تست مرورگر به‌خاطر نبودن کد دسترسی رد شد و فقط معلم شبیه‌سازی‌شده اجرا شد)؛ سایت زندهٔ Netlify با محتوای deep114.

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۶ دی ۱۴۰۵ / 27 Dec 2026 — سطح C1 در فایل‌های محلی کامل شد؛ انتشار وب انجام نشد

- **انجام‌شده: ۱۰۰ از ۱۱۴ درس (100/114) — Pre-A1، A1، A2، B1، B2 و C1 صد درصد + درس نمونهٔ `c2-s2-l1`**
  - C1: هر ۱۵ درس Deep V2 است، بخش‌های `c1-s1` تا `c1-s5`، هر کدام ۳ درس و یک مرور ۸ سؤالی (۵ مرور). هر درس توضیح انگلیسی (`explanationEn`) کنار فارسی دارد.
  - طول متن خواندن C1 (کلمه): c1-s1-l1 557، c1-s1-l2 543، c1-s1-l3 544، c1-s2-l1 524، c1-s2-l2 521، c1-s2-l3 562، c1-s3-l1 514، c1-s3-l2 543، c1-s3-l3 516، c1-s4-l1 531، c1-s4-l2 512، c1-s4-l3 529، c1-s5-l1 524، c1-s5-l2 513، c1-s5-l3 523. همه داخل بازهٔ ممیزی ۵۰۰ تا ۶۱۰ هستند و نزدیک هدف حدود ۵۵۰.
  - آزمون پایانی C1: `c1-final` — ۲۰ سؤال تازه، ۴ سؤال از هر بخش `c1-s1` تا `c1-s5`، قبولی ۸۰٪ یعنی ۱۶ از ۲۰. در `web/index.html` و فهرست کش `sw.js` وصل است.
  - بازبینی دستی انگلیسی/فارسی و کلیدها، شامل مثال‌ها، جدول‌ها، گفت‌وگوها، متن‌های خواندن، تمرین‌های مرتب‌کردن و ترجمه، مرورها و آزمون پایانی:
    - `c1-s3-l3` آزمون سؤال ۵: صورت فارسی «برای چاپ آماده نیست» بود ولی جواب «not ready to be shared yet» است؛ فارسی به «برای به اشتراک گذاشتن آماده نیست» اصلاح شد (صورت سؤال و meaningFa).
    - `c1-s5-l2` تمرین ۱۰: فارسی «روشن‌تر کرد» بود ولی جواب «more pleasant» است؛ فارسی به «دلپذیرتر کرد» اصلاح شد.
    - `c1-final` سؤال ۱۰: فارسی «هنوز باقی است» بود ولی جواب «is still important» است؛ فارسی به «هنوز مهم است» اصلاح شد.
    - `c1-s4-l3` تمرین ۱۱: صورت فارسی «یک اتاق آرام» بود ولی جواب «Quiet time helps students...» است؛ صورت به «زمان آرام» اصلاح شد.
    - `c1-s4-l2` جدول توضیح: جملهٔ «Having locked the door, she walked to the station.» ترجمهٔ «بعد از تمیز کردن آشپزخانه، او نشست تا مطالعه کند.» داشت؛ ترجمه به «بعد از قفل کردن در، او به سمت ایستگاه رفت.» اصلاح شد.
    - `c1-s3-l2` سه مثال و دو خط گفت‌وگو بخشی از جملهٔ انگلیسی را در فارسی نداشتند و کامل شدند: «Because the schedule is complicated»، «Given the missing information»، «After seeing both versions»، «Thursday afternoon for our visitors»، و «because I need to inform the visitors».
    - توضیح‌هایی که به زبان‌آموز نشان داده می‌شود و از سؤال دیگری کپی شده بود و با جواب نمی‌خواند، اصلاح شد: `c1-s2-l2` آزمون ۷، `c1-s3-l2` آزمون ۸، `c1-s3-l3` آزمون ۷، `c1-s4-l2` تمرین‌های ۱۱ تا ۱۳ و آزمون‌های ۶ و ۷، `c1-s4-l3` آزمون ۱ («بعد از a اسم مفرد» برای Many students lose)، `c1-s5-l2` آزمون ۸، `c1-s5-l3` آزمون ۸ («بعد از was صفت» برای suggestion). در هر مورد explain و whyFa هر دو عوض شد.
    - کلید هیچ سؤالی غلط پیدا نشد. این بازبینی دستی بود، نه بررسی واژه‌به‌واژه با ابزار ترجمه.
- **بعدی:** `c2-s1-l1`
- **مانده:** ۱۴ درس.
- **وب محلی:** `tools/sync_pwa_public.sh` اجرا شد. `netlify-tutor/public/sw.js` کش `lingua-ai-pwa-3.1.0-deep100` دارد و `master_lessons_c1_final.js` در sw.js و index.html هست. فایل‌های C1 و glossary در public با web یکی هستند.
- **انتشار Netlify:** انجام نشد. اعتبار حساب رایگان قبلاً تمام شده بود (Skipped due to account credit usage exceeded) و طبق دستور این مرحله انتشار امتحان نشد. سایت زنده احتمالاً هنوز روی کش قدیمی‌تر است؛ این بار وضعیت سایت زنده بررسی نشد.
- **APK:** ساخته نشد (طبق خواستهٔ پیمان تا پایان هر ۱۱۴ درس).
- **تست‌ها (محلی، بعد از اصلاح‌های بازبینی):**
  - phase10 محتوا: ۰ خطا (۱۱۴ درس، ۳۸ مرور).
  - phase10 موتور: ۶۷ از ۶۷.
  - phase11: ۱۱۳ از ۱۱۳.
  - phase12 کیفیت عمیق: ۱۰۰ درس و ۶ آزمون پایانی (pre-a1، a1، a2، b1، b2، c1)، ۰ خطا. آزمون C1: ۲۰ سؤال، قبولی ۱۶ (۸۰٪).
  - phase12 مرورگر: ۷۶۳ از ۷۶۳، شامل مرور هر ۵ بخش C1 (کلید ۸ از ۸ و جواب غلط ۰ از ۸)، Deep V2 بودن ۱۵ درس، توضیح انگلیسی ۱۵ درس، معنی آفلاین همهٔ واژه‌های متن خواندن ۱۵ درس، و آزمون پایانی C1: ۱۵ از ۲۰ رد، ۱۶ از ۲۰ قبول، ۲۰ از ۲۰ با کلید. پیشرفت ذخیره‌شده، داده‌های قدیمی و localStorage حفظ شد.
  - مسیرهای تست‌ها هیچ `/workspace` ثابتی ندارند.
  - هیچ مقدار کلید API از متغیرهای محیطی در web، public یا worker پیدا نشد. درِ کد دسترسی معلم هوشمند سر جایش است و کد داخل برنامه نوشته نشده.
- **تست‌نشده:** معلم هوشمند واقعی (مرحلهٔ معلم واقعی در تست مرورگر به‌خاطر نبودن کد دسترسی رد شد و فقط معلم شبیه‌سازی‌شده اجرا شد)؛ سایت زندهٔ Netlify؛ گوشی واقعی و آیفون؛ میکروفون و بلندگو. بازبینی دستی همهٔ توضیح‌های کوتاه را دید، ولی ممکن است ظرافت‌های ترجمه‌ای باقی مانده باشد.

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۶ دی ۱۴۰۵ / 27 Dec 2026 — سطح B2 در فایل‌های محلی کامل شد؛ انتشار وب انجام نشد

- **انجام‌شده: ۸۵ از ۱۱۴ درس (85/114) — Pre-A1، A1، A2، B1 و B2 صد درصد + درس نمونهٔ `c2-s2-l1`**
  - B2: هر ۱۸ درس Deep V2 است، بخش‌های `b2-s1` تا `b2-s6`، هر کدام ۳ درس و یک مرور ۸ سؤالی. هر درس `explanationEn` کنار فارسی دارد و هر ۶ مهارت بازنویسی، تشخیص لحن، استنباط، خلاصه‌نویسی، تصحیح خطا و استدلال را دارد.
  - طول متن خواندن B2 (کلمه): b2-s1-l1 401، b2-s1-l2 398، b2-s1-l3 403، b2-s2-l1 400، b2-s2-l2 405، b2-s2-l3 390، b2-s3-l1 403، b2-s3-l2 408، b2-s3-l3 395، b2-s4-l1 406، b2-s4-l2 396، b2-s4-l3 442، b2-s5-l1 401، b2-s5-l2 401، b2-s5-l3 407، b2-s6-l1 405، b2-s6-l2 397، b2-s6-l3 394. همه داخل بازهٔ ۳۶۰ تا ۴۴۵ هستند. `b2-s4-l3` با ۴۴۲ کلمه از هدف حدود ۴۰۰ دورتر است.
  - آزمون پایانی B2: `b2-final` — ۲۴ سؤال تازه، ۴ سؤال از هر بخش `b2-s1` تا `b2-s6`، قبولی ۸۰٪. در `web/index.html` و فهرست کش `sw.js` وصل شد.
  - بازبینی دستی ترجمه‌ها و کلیدها: در `b2-s4-l1` سه صورت فارسی با جملهٔ انگلیسی یکی نبود و اصلاح شد (نتیجهٔ مسابقه / Nobody expected the final score؛ تصمیم تا عصر / agreed to stay until the rain stopped؛ تلاش او برای تعمیر ساعت). در `b2-s5-l2` «صدا» با That music یکی شد. در `b2-s5-l3` صورت فارسی Would you mind و جملهٔ انگلیسی receiver name اصلاح شد. در `b2-s6-l1` «در یک جمله» به «خلاصه اینکه» تغییر کرد. این بازبینی همهٔ جمله‌های هر ۱۸ درس را خط‌به‌خط پوشش نداده است.
  - واژه‌نامهٔ آفلاین: ۱۹۸ کلمه که معنی آفلاین نداشتند به `glossary.js` اضافه شد.
  - دو واژهٔ قبلی که با بازنویسی B2 از درس‌ها حذف شده بود و درس‌های بعدی لازم داشتند، به‌صورت supportWords برگردانده شد: `postponed` و `begins`.
- **بعدی:** `c1-s1-l1`
- **مانده:** ۲۹ درس.
- **وب:** https://lingua-ai-tutor-io4n.netlify.app هنوز کش `lingua-ai-pwa-3.1.0-deep67` را نشان می‌دهد و `master_lessons_b2_final.js` روی سایت زنده 404 است. تلاش انتشار با شناسهٔ `6b3037ac49b497530eda2f83` شکست خورد: Netlify نوشت Skipped due to account credit usage exceeded. نسخهٔ محلی PWA کش `lingua-ai-pwa-3.1.0-deep85` دارد.
- **APK:** ساخته نشد.
- **تست‌ها (محلی، بعد از آخرین اصلاح):**
  - phase10 محتوا ۰ خطا؛ phase10 موتور ۶۷ از ۶۷؛ phase11 ۱۱۳ از ۱۱۳؛ phase12 کیفیت عمیق ۸۵ درس و ۵ آزمون پایانی ۰ خطا.
  - phase12 مرورگر ۷۳۰ از ۷۳۰، شامل مرور هر ۶ بخش B2، توضیح انگلیسی ۱۸ درس B2، معنی آفلاین متن خواندن ۱۸ درس B2، و آزمون پایانی B2: ۱۹ از ۲۴ رد، ۲۰ از ۲۴ قبول، ۲۴ از ۲۴ با کلید. پیشرفت ذخیره‌شده و localStorage حفظ شد.
- **تست‌نشده:** سایت زندهٔ deep85 چون انتشار انجام نشد؛ معلم هوشمند واقعی؛ گوشی واقعی و آیفون؛ میکروفون و بلندگو. بازبینی دستی خط‌به‌خط همهٔ ترجمه‌های B2 کامل انجام نشد.

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۶ دی ۱۴۰۵ / 27 Dec 2026 — سطح B1 کامل و روی وب منتشر شد

- **انجام‌شده: ۶۷ از ۱۱۴ درس (67/114) — Pre-A1، A1، A2 و B1 صد درصد + درس نمونهٔ `c2-s2-l1`**
  - B1: هر ۱۸ درس Deep V2 است، بخش‌های `b1-s1` تا `b1-s6`، هر کدام ۳ درس و یک مرور ۸ سؤالی. هر درس توضیح انگلیسی ساده (`explanationEn`) کنار فارسی دارد.
  - `b1-s2-l1` بازبینی دستی شد. سه ترجمهٔ فارسی مثال قبلاً اصلاح شده بود و معنی مرتب‌کردن «همکار جدیدم خیلی مهربان است» با جمله یکی بود.
  - در بازبینی دستی درس‌های بخش ۲ تا ۶ و مرورها و آزمون پایانی، چند ترجمه یا صورت سؤال فارسی با انگلیسی یکی نبود و اصلاح شد؛ از جمله «من در کار با کامپیوتر تجربه دارم» در برابر children، «امیدوارم» در برابر We hope، «معلمم» در برابر grandmother، و کلید غلط آزمون پایانی: `If we ___ more free time` جوابش `had` است (قبلاً جمله near the sea بود و had غلط بود).
  - طول متن خواندن B1 (کلمه): 227، 240، 234، 227، 246، 234، 228، 238، 231، 237، 227، 244، 228، 233، 220، 220، 225، 226. همه داخل بازهٔ ممیزی ۲۲۰ تا ۲۸۵ هستند؛ چند متن کمی کوتاه‌تر از هدف حدود ۲۵۰ است.
  - آزمون پایانی B1: `b1-final` — ۲۴ سؤال تازه (۴ سؤال از هر ۶ بخش)، قبولی ۸۰٪ یعنی ۲۰ از ۲۴، بدون جملهٔ مشترک با درس‌ها و مرورها. در `web/index.html`، نسخهٔ PWA و `sw.js` وصل شد.
  - واژه‌نامهٔ آفلاین: ۴۳ کلمهٔ B1 که معنی آفلاین نداشتند به `glossary.js` اضافه شد تا لمس کلمه معنی بدهد.
- **بعدی:** `b2-s1-l1`
- **مانده:** ۴۷ درس.
- **وب:** https://lingua-ai-tutor-io4n.netlify.app — شناسهٔ انتشار B1 `6b302bf5eac731f0a589e9ae`، کش `lingua-ai-pwa-3.1.0-deep67`. HTTP 200. هر ۷۵ فایل سایت با نسخهٔ محلی یکی است.
- **APK:** ساخته نشد (طبق خواستهٔ پیمان تا پایان هر ۱۱۴ درس).
- **تست‌ها (محلی، بعد از آخرین اصلاح):**
  - phase10 محتوا ۰ خطا؛ phase10 موتور ۶۷ از ۶۷؛ phase11 ۱۱۳ از ۱۱۳؛ phase12 محتوا ۶۷ درس و آزمون‌های پایانی Pre-A1، A1، A2 و B1 ۰ خطا.
  - phase12 مرورگر ۶۹۲ از ۶۹۲، شامل مرور هر ۶ بخش B1، توضیح انگلیسی ۱۸ درس B1، و آزمون پایانی B1: ۱۹ از ۲۴ رد، ۲۰ از ۲۴ قبول، ۲۴ از ۲۴ با کلید. پیشرفت ذخیره‌شده و localStorage حفظ شد.
- **تست‌نشده:** تست مرورگر روی سایت زندهٔ deep67، معلم هوشمند واقعی، گوشی واقعی و آیفون، میکروفون و بلندگو. مقایسهٔ فایل‌های زنده انجام شد، ولی مجموعه تست مرورگر روی سایت زنده اجرا نشد.

---

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۵ دی ۱۴۰۵ / 26 Dec 2026 — A2 منتشر شد؛ B1 شروع شد

- **انجام‌شده: ۵۲ از ۱۱۴ درس (52/114) — Pre-A1، A1 و A2 صد درصد + بخش ۱ سطح B1 (`b1-s1-l1`، `b1-s1-l2`، `b1-s1-l3` و مرور بخش ۱) + درس نمونهٔ `c2-s2-l1`**
  - بخش ۱ سطح B1 با توضیح انگلیسی (`explanationEn`) کنار فارسی، `usageEn` برای واژه‌ها و توضیح انگلیسی تفاوت واژه‌های نزدیک ساخته شد. متن‌های خواندن: ۲۲۷، ۲۴۰ و ۲۳۴ کلمه.
  - `b1-s2-l1` (کار و تحصیل) نوشته شده و ممیزی عمقی و ممیزی محتوا را رد کرده، ولی هنوز بازبینی دستی انگلیسی و فارسی و معنی‌ها نشده است؛ جزو درس‌های تمام‌شده شمرده نمی‌شود.
- **بعدی:** بازبینی `b1-s2-l1`، سپس `b1-s2-l2`
- **مانده:** ۶۲ درس، به‌اضافهٔ بازبینی `b1-s2-l1`.
- **وب:** https://lingua-ai-tutor-io4n.netlify.app — شناسهٔ انتشار A2 `6b302195930c6973e5611174`، کش `lingua-ai-pwa-3.1.0-deep49`. درس‌های B1 هنوز روی وب منتشر نشده‌اند.
- **APK:** ساخته نشد (طبق خواستهٔ پیمان تا پایان هر ۱۱۴ درس).
- **تست‌ها:** A2 محلی: phase10 محتوا ۰ خطا؛ موتور ۶۷ از ۶۷؛ phase11 ۱۱۳ از ۱۱۳؛ phase12 محتوا ۰ خطا؛ مرورگر ۶۷۲ از ۶۷۲ پس از اصلاح دو فرض قدیمی در خود تست. B1 تا اینجا فقط با phase12 محتوا و phase10 محتوا بررسی شده است.
- **تست‌نشده:** معلم هوشمند واقعی، گوشی واقعی، میکروفون و بلندگو، مرورگر روی سایت زندهٔ deep49.


---

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۵ دی ۱۴۰۵ / 26 Dec 2026 — سطح A2 کامل شد

- **انجام‌شده: ۴۹ از ۱۱۴ درس (49/114) — Pre-A1 صد درصد + A1 صد درصد + A2 صد درصد + درس نمونهٔ `c2-s2-l1`**
  - A2: هر ۱۸ درس Deep V2 است، بخش‌های `a2-s1` تا `a2-s6`، هر کدام ۳ درس و یک مرور ۸ سؤالی.
  - آزمون پایانی A2: `a2-final` — ۲۴ سؤال تازه (۴ سؤال از هر ۶ بخش)، قبولی ۸۰٪ یعنی ۲۰ از ۲۴، بدون جملهٔ مشترک با درس‌ها و مرورها.
- **بعدی:** `b1-s1-l1`
- **مانده:** ۶۵ درس.
- **وب:** https://lingua-ai-tutor-io4n.netlify.app — شناسهٔ انتشار `6b302195930c6973e5611174`، کش `lingua-ai-pwa-3.1.0-deep49`. ۷۳ فایل از ۷۴ فایل سایت با نسخهٔ محلی یکی است؛ فقط `index.html` فرق دارد چون Netlify نشان خودش را به آن اضافه می‌کند. HTTP 200.
- **APK:** طبق خواستهٔ پیمان ساخته نشد. آخرین APK همان `LINGUA-AI-3.1.1-a1-deep.apk` است. نسخهٔ نهایی APK بعد از تمام شدن هر ۱۱۴ درس ساخته می‌شود.
- **تست‌ها (محلی):**
  - phase10 محتوا ۰ خطا؛ phase10 موتور ۶۷ از ۶۷؛ phase11 ۱۱۳ از ۱۱۳؛ phase12 محتوا ۴۹ درس و هر سه آزمون پایانی ۰ خطا.
  - phase12 مرورگر ۶۷۲ از ۶۷۲. دو ایراد از خود تست بود، نه از درس‌ها: تست `a2-s1-l1` را هنوز درس قدیمی حساب می‌کرد (کلید مرور بدون `v2-`)، و صفحهٔ سطح A2 تا وقتی مرحله‌های A1 تمام نشده قفل است (رفتار درست برنامه). تست اصلاح شد و مرحله‌های A1 در تست تمام‌شده علامت خوردند.
  - معلم هوشمند واقعی اجرا نشد: کد دسترسی در محیط تست نبود.
- **تست‌نشده:** نصب روی گوشی واقعی، میکروفون و بلندگو، پاسخ زندهٔ معلم هوشمند، و تست مرورگر روی سایت زندهٔ deep49.


---

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۵ دی ۱۴۰۵ / 26 Dec 2026 — سطح A1 کامل شد

- **انجام‌شده: ۳۱ از ۱۱۴ درس (31/114) — Pre-A1 صد درصد + A1 صد درصد + درس نمونهٔ `c2-s2-l1`**
  - Pre-A1: ۱۲ درس، ۴ مرور، آزمون پایانی ۲۰ سؤالی با قبولی ۸۰٪ (دست نخورده ماند).
  - A1: هر ۱۸ درس Deep V2 است. `a1-s3-l1` نمونهٔ تأییدشده دوباره ساخته نشد.
  - بخش‌های A1: `a1-s1` تا `a1-s6`، هر کدام ۳ درس و یک مرور ۸ سؤالی.
  - آزمون پایانی A1: `a1-final` — ۲۴ سؤال تازه (۴ سؤال از هر ۶ بخش)، قبولی ۸۰٪ یعنی ۲۰ از ۲۴، بدون جملهٔ مشترک با درس‌ها و مرورها. بعد از بخش ۶ در صفحهٔ سطح A1 است.
  - متن صفحهٔ آزمون پایانی از «هر چهار بخش» به «همهٔ بخش‌های این سطح» عوض شد تا برای A1 هم درست باشد.
- **بعدی:** `a2-s1-l1`
- **مانده:** ۸۳ درس.
- **وب:** https://lingua-ai-tutor-io4n.netlify.app — شناسهٔ انتشار `6b300ea6a406e8a7081261dc`، کش `lingua-ai-pwa-3.1.0-deep31`. هر ۷۳ فایل عمومی سایت با نسخهٔ محلی یکی است. HTTP 200.
- **APK:** `/workspace/lingua-ai/releases/LINGUA-AI-3.1.1-a1-deep.apk` — ۱٬۳۲۲٬۳۹۰ بایت، versionCode 15، versionName 3.1.1، بستهٔ `com.peymanzibaeifar.linguaai`، اثر انگشت گواهی SHA-256 `e4cc18a028edc41e68ebcff7eaec771ce92852aa9beea1d2476a46361b3768c9`، SHA-256 خود فایل `10aa9439ea104f33d24676863aa02e267027fbff95b19af974d0671c38350f10`. صفحهٔ بیوگرافی دست نخورده است.
- **تست‌ها:**
  - محلی: phase10 محتوا ۰ خطا؛ phase10 موتور ۶۷ از ۶۷؛ phase11 ۱۱۳ از ۱۱۳؛ phase12 محتوا ۳۱ درس و هر دو آزمون پایانی ۰ خطا؛ phase12 مرورگر ۶۵۴ از ۶۵۴ با معلم شبیه‌سازی‌شده.
  - روی فایل‌های دانلودشده از سایت زنده: مرورگر ۶۵۴ از ۶۵۴. phase11 روی پوشهٔ عمومی محلی ۱۱۳ از ۱۱۳؛ فایل‌های زنده با آن یکی هستند.
  - معلم هوشمند واقعی این موج دوباره اجرا نشد، چون کد دسترسی در محیط تست نبود. بدون کد، بررسی واقعی ۴۰۱ می‌گیرد.
- **تست‌نشده:** نصب روی گوشی اندروید یا آیفون واقعی، میکروفون و بلندگو، و پاسخ زندهٔ معلم هوشمند در این موج.


---

# بازسازی عمیق درس‌ها (3.1.0 → Deep V2)

آخرین به‌روزرسانی: ۵ دی ۱۴۰۵ / 26 Dec 2026

- **انجام‌شده: ۱۴ از ۱۱۴ درس (14/114) — سطح Pre-A1 صد درصد کامل شد: ۴ بخش، ۱۲ درس، ۴ مرور و آزمون پایانی با قبولی ۸۰٪**
  - **بخش ۱ سطح Pre-A1 کامل شد (Deep V2)، ۳ درس و مرور بخش:**
    - [x] `pre-a1-s1-l1` حروف و اولین کلمه‌ها — متن ۵۲ کلمه، هر ۲۶ حرف
    - [x] `pre-a1-s1-l2` گفتن اسم با حروف — متن ۵۰ کلمه
    - [x] `pre-a1-s1-l3` اولین آشنایی — متن ۴۵ کلمه
    - [x] مرور ترکیبی `pre-a1-s1` — ۸ سؤال، بدون جملهٔ مشترک با سه درس
  - **بخش ۲ سطح Pre-A1 کامل شد (Deep V2)، ۳ درس و مرور بخش:**
    - [x] `pre-a1-s2-l1` سلام‌های روز — متن ۴۷ کلمه
    - [x] `pre-a1-s2-l2` فعل be با I و you — متن ۴۹ کلمه
    - [x] `pre-a1-s2-l3` حال شما چطور است؟ — متن ۴۹ کلمه
    - [x] مرور ترکیبی `pre-a1-s2` — ۸ سؤال، بدون جملهٔ مشترک با سه درس
  - **بخش ۳ سطح Pre-A1 کامل شد (Deep V2)، ۳ درس و مرور بخش:**
    - [x] `pre-a1-s3-l1` اعداد ۰ تا ۱۲ — متن ۴۸ کلمه
    - [x] `pre-a1-s3-l2` رنگ‌ها و اشیا — متن ۴۸ کلمه
    - [x] `pre-a1-s3-l3` کیف من — متن ۵۲ کلمه
    - [x] مرور ترکیبی `pre-a1-s3` — ۸ سؤال، بدون جملهٔ مشترک با سه درس
  - **بخش ۴ سطح Pre-A1 کامل شد (Deep V2)، ۳ درس و مرور بخش:**
    - [x] `pre-a1-s4-l1` اعضای خانواده — متن ۴۵ کلمه
    - [x] `pre-a1-s4-l2` my, your, his, her — متن ۴۶ کلمه
    - [x] `pre-a1-s4-l3` خانوادهٔ من — متن ۵۵ کلمه
    - [x] مرور ترکیبی `pre-a1-s4` — ۸ سؤال، بدون جملهٔ مشترک با سه درس
  - **آزمون پایانی Pre-A1:**
    - [x] `pre-a1-final` — ۲۰ سؤال تازه (۵ سؤال از هر بخش)، قبولی ۸۰٪ یعنی ۱۶ از ۲۰، بدون هیچ جملهٔ مشترک با ۱۲ درس و ۴ مرور. جای آزمون پایان سطح قدیمی Pre-A1 را گرفته و درست بعد از بخش ۴ است.
  - **دو درس نمونه، سبک و سختی و طولشان را پیمان تأیید کرد:**
    - [x] `a1-s3-l1` خوراکی‌ها — متن ۸۶ کلمه
    - [x] `c2-s2-l1` سبک — متن ۷۰۷ کلمه، توضیح انگلیسی ساده، هر ۶ نوع تمرین پیشرفته
- **تست کپی سخت‌تر شد:** گفتار و نوشتن هم با مثال‌ها، گفتگو، متن، تمرین‌ها، آزمون و با هم مقایسه می‌شوند.
  در `pre-a1-s1-l2` جملهٔ گفتار «My name is Leila. L-E-I-L-A.» شد «Hello, my name is Dara: D-A-R-A.». جمله‌های مشابه گفتار و نوشتن در هر ۶ درس بخش ۱ و ۲ هم عوض شدند.
- **پاسخ آفلاین و بررسی بعدی:** پاسخی که آفلاین نوشته شود و با کلید فرق داشته باشد، نه درست است نه غلط. از این نسخه با پیشرفت ذخیره می‌شود (`masterPending` در IndexedDB) و بعد از بستن اپ هم می‌ماند تا «بررسی آنلاین» زده شود. قبلاً با بستن صفحه از بین می‌رفت.
  با معلم هوشمند واقعی تست شد: در `pre-a1-s1-l2` و `pre-a1-s2-l3` نمره از ۸ به ۱۰ رسید و جملهٔ غلط نمره نگرفت.
- **بعدی:** بخش ۱ سطح A1 (`a1-s1-l1` تا `l3` و مرور همان بخش).
- **مانده:** ۱۰۰ درس، هر بار یک بخش (۳ درس).
- **منتشر شده روی وب (۵ دی ۱۴۰۵، با تأیید پیمان):** https://lingua-ai-tutor-io4n.netlify.app — شناسهٔ انتشار `6b30040e04d0b5b933c0424e`، کش `lingua-ai-pwa-3.1.0-deep14`.
- **منتشر نشده:** APK و صفحهٔ بیوگرافی همان 3.1.0 قبلی هستند.
- **تست‌ها (۵ دی ۱۴۰۵):** محلی: phase10 محتوا ۰ خطا، phase10 موتور ۶۷ از ۶۷، phase11 ۱۱۳ از ۱۱۳، phase12 محتوا ۰ خطا، phase12 مرورگر ۳۶۹ از ۳۶۹ (با معلم هوشمند واقعی). از داخل ZIP همین نتیجه، فقط phase12 مرورگر ۳۴۷ از ۳۴۷، چون ۲۲ بررسی معلم واقعی بدون کد دسترسی رد می‌شود. روی نسخهٔ منتشرشده: همان نتیجه با ۳۶۹ از ۳۶۹، و phase11 ۱۱۲ از ۱۱۳ (تنها خطا: نشان Netlify در حالت آفلاین بارگذاری نمی‌شود).

## Version 3.5.0 (2026-12-28)
- **Item 1 (Listen-only role accents + single-voice fallback):** `aefPlaylist()` in `web/phase3.js` attaches each speaker's `accent` (`us`/`uk`) from `dialogue.roles` and passes it to `Audio.speak()`. `Audio.speak()` in `web/app.js` uses case-insensitive/prefix matching with graceful fallback to the single available English voice without error.
- **Item 2 (Per-profile Listen-only position + «از اول»):** Playback position (`source`, `level`, `index`, `dialogueId`, played turns) is persisted per profile in `localStorage` (`lingua_listen_pos_v1:<profileId>`), included in backup/restore, restored automatically on reopen, and resettable via the new «🔄 از اول» (`#listen-restart`) button.
- **Item 3 (Daily streak/activity + manual completion excluded):** `recordAefActivityDaily()` in `web/aef_companion.js` deduplicates per calendar day (`activityLoggedOn === todayKey()`) instead of once per lifetime, so reviewing a dialogue on a later day counts toward streak while same-day repeats do not double-count. Manual «تکمیل‌شده» (`toggle-done`) no longer logs activity or streak.
- **Item 4 (Podcast full-dialogue daily activity):** Completing all turns of an AEF dialogue in Listen-only (`web/phase3.js`) calls `window.LinguaAefAPI.recordDailyActivity(dialogueId)` (at most once per calendar day, shared dedup with AEF studio).
- **Item 5 (Expanded Starter / Level 1 / Level 2 dialogues):** Expanded all 18 lower-level dialogues in `web/data/aef_dialogues.js` with 100% original authored turns, full Persian translations, and aligned MCQs: Starter = 10 turns/dialogue (60 total), Level 1 = 12 turns/dialogue (72 total), Level 2 = 12 turns/dialogue (72 total); overall 42 dialogues, 624 turns, 270 MCQs (longest-correct bias 23.7%, 0 missing translations).
- **Item 6 (Independent «پیشرفته C2»):** Renamed C2 display title to «پیشرفته C2» (presented as independent of American English File) while keeping internal ID `level6` unchanged so saved C2 progress is preserved 100%.
- **Item 7 (Removed unverified book-unit alignment wording):** Removed «همگام با فصل‌های کتاب» and Level 6 book claims from `web/aef_companion.js` and `web/phase3.js`.
- **Item 8 (Portable tests + external error separation + offline check):** Added `tests/_browser_helper.py` (portable Chrome auto-detection via `CHROME_BIN` / `shutil.which` / Playwright Chromium fallback, zero hardcoded `/usr/bin/google-chrome`) and separated external network errors from app-own errors. Identified `https://lingua-ai-tutor-io4n.netlify.app/health` as the `ERR_NAME_NOT_RESOLVED` URL in offline environments and guarded `OnlineAI.health()` with `navigator.onLine === false`.
- **Item 9 (Tests, sync, version bump & APK):**
  - `tests/aef_companion_audit.js`: PASS (7 levels, 42 dialogues, 624 turns, 270 MCQs, 0 errors)
  - `tests/phase_350_upgrades_browser.py`: 25/25 PASS (Items 1–4, 6–8 + offline mode)
  - `tests/aef_companion_browser.py`: 38/38 PASS
  - `tests/aef_podcast_browser.py`: 60/60 PASS
  - `tests/phase12_pilot_browser.py`: 796/796 PASS
  - PWA cache bumped to `lingua-ai-pwa-3.5.0`; Android bumped to `versionCode 22`, `versionName "3.5.0"`, signed APK `releases/LINGUA-AI-3.5.0-full.apk` (1,974,571 bytes, v2+v3 verified, 0 secrets).

## روش ساخت هر درس

1. متن درس در `content-src/deep-v2/<شناسهٔ درس>.js` نوشته می‌شود (`deepV2: true`).
   مرور بخش در `<شناسهٔ بخش>-review.js` نوشته می‌شود.
2. `node tools/build_deep_lessons.js` فقط همان درس را در فایل بخش خودش جایگزین می‌کند.
3. `node tests/phase12_deep_quality_audit.js --self-test` کپی بودن جمله‌ها، طول متن، توضیح انگلیسی، ۶ تمرین پیشرفته و هم‌نشینی‌ها را می‌سنجد.
   آزمون پایانی سطح در `<سطح>-final.js` نوشته می‌شود و با همهٔ درس‌ها و مرورهای همان سطح مقایسه می‌شود.
4. `bash tools/sync_pwa_public.sh` و بعد تست‌های phase10، phase11 و phase12.

## نکته‌های فنی

- نسخهٔ وب اول از شبکه می‌خواند و کش فقط برای آفلاین است (`sw.js`). `pwa.js` به‌روزرسانی را بررسی و صفحه را یک بار تازه می‌کند. آزمون: `python3 tests/web_update_check.py <پوشهٔ قدیمی> <پوشهٔ جدید>`.
- شناسهٔ درس‌ها و پیشرفت ذخیره‌شده عوض نشده‌اند. کارت‌های مرور تازهٔ درس‌های بازسازی‌شده کلید `v2-` دارند تا روی کارت‌های قبلی نوشته نشوند.
- بخش «متن خواندنی و شنیداری» شمارهٔ داخلی ۸ دارد تا جای ذخیره‌شدهٔ «ادامهٔ درس» (۰ تا ۷) به هم نخورد. در صفحه بعد از گفتگو می‌آید.
- بررسی هوشمند ترجمه برای هر ۱۱۴ درس، آزمون‌ها، مرورهای بخش و بانک اشتباه‌ها فعال است. آفلاین، پاسخ متفاوت نه درست حساب می‌شود و نه غلط.
- هنگام انتشار، شمارهٔ نسخه و نام کش `sw.js` باید بالا برود. فایل‌های داخل `android/` هنوز نسخهٔ 3.1.0 هستند.
- کارت‌های مرورِ مرورهای بازسازی‌شده هم کلید `v2-` دارند. کارت قدیمی با سؤال خودش می‌ماند.
- لمس یک حرف یا یک اسم حرف‌به‌حرف (N-I-M-A) نام حرف‌ها را نشان می‌دهد.
- نسخهٔ پشتیبان: `backup-3.1.0/`

---


## نسخهٔ 3.1.0 — ۲۶ دسامبر ۲۰۲۶

شش قابلیت بر اساس نظر کاربران اپ‌های موفق: لمس کلمه و ذخیره با جمله، استودیوی سایه‌گویی با ۴ سرعت، گوش‌دادن سه‌مرحله‌ای، بانک اشتباه‌ها و رفع اشکال هوشمند، ۱۳ مأموریت مکالمه، برنامهٔ ۵ دقیقه‌ای با محافظ زنجیره و حلقهٔ توانایی‌ها. زمان‌بندی مرور از SM-2 به FSRS ارتقا یافت و کارت‌های قبلی حفظ شدند. فایل‌های جدید: `web/worldclass.js`، `web/data/glossary.js`، `web/data/missions.js`، `tests/phase11_worldclass_features.py`. شناسهٔ درس‌ها و دادهٔ ذخیره‌شده تغییر نکرده است. انتشار روی Netlify و صفحهٔ بیوگرافی منتظر تأیید پیمان است.
## مرحلهٔ ۵ ساخت همهٔ درس‌ها و نسخهٔ 3.0.0 — ۲۶ دسامبر ۲۰۲۶

هر ۵ بخش سطح C1 و هر ۵ بخش سطح C2، یعنی ۳۰ درس، همراه مرور ترکیبی هر بخش، با همان فرمول ۸ بخشی ساخته شد. مجموع: ۱۱۴ از ۱۱۴ درس و ۳۸ از ۳۸ مرور ترکیبی. کش سرویس‌ورکر: lingua-ai-pwa-3.0.0.

## مرحلهٔ ۴ ساخت همهٔ درس‌ها — ۲۶ دسامبر ۲۰۲۶

هر ۶ بخش سطح B2 و هر ۱۸ درس آن، همراه مرور ترکیبی هر بخش، با همان فرمول ۸ بخشی ساخته شد. فایل‌ها: `master_lessons_b2_u1.js` تا `master_lessons_b2_u6.js`. انتشار APK و Netlify تا پایان همهٔ سطح‌ها نگه داشته شده است.

## مرحلهٔ ۳ ساخت همهٔ درس‌ها — ۲۶ دسامبر ۲۰۲۶

هر ۶ بخش سطح B1 و هر ۱۸ درس آن، همراه مرور ترکیبی هر بخش، با همان فرمول ۸ بخشی ساخته شد. فایل‌ها: `master_lessons_b1_u1.js` تا `master_lessons_b1_u6.js`. انتشار APK و Netlify تا پایان همهٔ سطح‌ها نگه داشته شده است.

## مرحلهٔ ۲ ساخت همهٔ درس‌ها — ۲۶ دسامبر ۲۰۲۶

هر ۶ بخش سطح A2 و هر ۱۸ درس آن، همراه مرور ترکیبی هر بخش، با همان فرمول ۸ بخشی ساخته شد. فایل‌ها: `master_lessons_a2_u1.js` تا `master_lessons_a2_u6.js`. انتشار APK و Netlify تا پایان همهٔ سطح‌ها نگه داشته شده است.


## مرحلهٔ ۱ ساخت همهٔ درس‌ها — ۲۵ دسامبر ۲۰۲۶

پیمان اجازه داد همهٔ درس‌ها و سطح‌ها با همان فرمول ۸ بخشی ساخته شوند. در این مرحله همهٔ بخش‌های باقی‌ماندهٔ Pre-A1 و A1 ساخته شد. انتشار APK و Netlify تا پایان همهٔ سطح‌ها نگه داشته شده است.

- Pre-A1: هر ۴ بخش و ۱۲ درس انجام شده است، همراه مرور ترکیبی هر بخش.
- A1: هر ۶ بخش و ۱۸ درس انجام شده است، همراه مرور ترکیبی هر بخش.
- فایل‌های داده: `master_lessons_pre_a1_u1.js` تا `u4.js` و `master_lessons_a1_u1.js` تا `u6.js`.
- ممیزی محتوا همهٔ ۳۰ درس و ۱۰ مرور را بررسی می‌کند.
- همهٔ سطح‌ها تا C2 انجام شده‌اند: ۱۱۴ از ۱۱۴ درس و ۳۸ از ۳۸ مرور ترکیبی.

# LINGUA AI — پیشرفت بازسازی عمق درس‌ها

آخرین به‌روزرسانی: ۳ دی ۱۴۰۵ / 25 Dec 2026

## وضعیت

- نسخهٔ 2.2.1 پنج ایراد بررسی را اصلاح کرده است: حذف شرط مخصوص یک جمله در معلم آنلاین، آموزش هر ۲۶ حرف در `pre-a1-s1-l1`، کنترل پیش‌نیاز تمرین‌ها، تازه بودن سؤال‌های آزمون و معنی فارسی سؤال‌های مرتب‌سازی، و قابل‌حمل شدن تست‌ها. درس جدیدی ساخته نشده و سه درس Pre-A1 همچنان در انتظار تأیید است.

- درس‌های `a1-s1-l1`، `a1-s1-l2` و `a1-s1-l3` توسط پیمان **تأیید شده / انجام‌شده (Approved / Done)** هستند.
- درس‌های `pre-a1-s1-l1`، `pre-a1-s1-l2` و `pre-a1-s1-l3` ساخته شده‌اند و وضعیتشان **انجام‌شده، در انتظار تأیید کاربر (Completed, Pending user approval)** است.
- اصلاح نمرهٔ جملهٔ آزاد و عمومی‌شدن موتور درس در نسخهٔ 2.2.0 انجام شده است.
- پیمان اجازهٔ ساخت همهٔ درس‌های مانده را داده است.
- همهٔ درس‌های Pre-A1 و A1 ساخته و انجام شده‌اند. همهٔ درس‌های A2 هم ساخته و انجام شده‌اند. همهٔ درس‌های B1 هم ساخته و انجام شده‌اند. همهٔ درس‌های B2 هم ساخته و انجام شده‌اند. همهٔ درس‌های C1 و C2 هم ساخته و انجام شده‌اند. مجموع ۱۱۴ از ۱۱۴ درس و ۳۸ از ۳۸ مرور ترکیبی است.
- پیشرفت ذخیره‌شدهٔ زبان‌آموز نباید پاک شود. شناسهٔ درس‌ها عوض نشود.
- صفحهٔ بیوگرافی `kasbokarapp.com/peyman-zibaeifar` تا تأیید درس‌های آزمایشی به‌روز نشود.

## قوانین ثابت برای این دسته و دسته‌های بعد

- همهٔ متن‌ها، مثال‌ها و تمرین‌ها مخصوص همان درس باشند. از درس قبل فقط ساختار ۸ بخشی گرفته شود، نه متن.
- فقط از گرامر و لغتی استفاده شود که تا آن درس آموزش داده شده یا در همان درس معرفی می‌شود.
- هر درس ۲ تا ۳ تمرین مرورِ مشخص از درس‌های قبلی داشته باشد.
- هر تمرین همهٔ جواب‌های درست طبیعی را قبول کند، مثل `I am` و `I'm`، و علت اشتباه را به فارسی بگوید.
- قبل از تحویل بازبینی شود: درستی انگلیسی، روان بودن فارسی، درستی کلید جواب‌ها، و کار کردن صدا و دکمه‌ها.
- گزارش هر دسته تعداد مثال و تمرین هر درس، بخش ناقص، و چیزی را که تست نشده بگوید.
- پیمان در ۲۵ دسامبر ۲۰۲۶ اجازه داد همهٔ درس‌های مانده در همهٔ سطح‌ها با همان فرمول ساخته شوند.
- فایل‌های درس عمیق: هر بخش یک فایل جدا در `web/data/` دارد، مثل `master_lessons_pre_a1_u1.js` و `master_lessons_a1_u1.js`. نمایش‌دهندهٔ مشترک `web/master_lesson.js` است و درس‌ها را از `window.LINGUA_MASTER_LESSONS` و مرور بخش را از `window.LINGUA_MASTER_REVIEWS` می‌خواند.

## فهرست درس‌ها

### Pre-A1 — شروع از صفر

- بخش `pre-a1-s1`: الفبا و صداهای پایه
  - `pre-a1-s1-l1` واژگان — حروف و اولین کلمه‌ها — **انجام‌شده**
  - `pre-a1-s1-l2` گرامر — گفتن اسم با حروف — **انجام‌شده**
  - `pre-a1-s1-l3` گفتگو — اولین آشنایی — **انجام‌شده**
- بخش `pre-a1-s2`: سلام و احوالپرسی
  - `pre-a1-s2-l1` واژگان — سلام‌های روز — **انجام‌شده**
  - `pre-a1-s2-l2` گرامر — فعل be با I و you — **انجام‌شده**
  - `pre-a1-s2-l3` گفتگو — حال شما چطور است؟ — **انجام‌شده**
- بخش `pre-a1-s3`: اعداد، رنگ‌ها و اشیا
  - `pre-a1-s3-l1` واژگان — اعداد ۰ تا ۱۲ — **انجام‌شده**
  - `pre-a1-s3-l2` واژگان — رنگ‌ها و اشیا — **انجام‌شده**
  - `pre-a1-s3-l3` خواندن — کیف من — **انجام‌شده**
- بخش `pre-a1-s4`: خانواده و معرفی خودم
  - `pre-a1-s4-l1` واژگان — اعضای خانواده — **انجام‌شده**
  - `pre-a1-s4-l2` گرامر — my, your, his, her — **انجام‌شده**
  - `pre-a1-s4-l3` خواندن — خانوادهٔ من — **انجام‌شده**

### A1 — مبتدی

- بخش `a1-s1`: معرفی خود
  - `a1-s1-l1` واژگان — کشور، شهر و شغل — **تأیید شده / انجام‌شده**
  - `a1-s1-l2` گرامر — سؤال با فعل be — **تأیید شده / انجام‌شده**
  - `a1-s1-l3` گفتگو — آشنایی در کلاس زبان — **تأیید شده / انجام‌شده**
- بخش `a1-s2`: خانه و خانواده
  - `a1-s2-l1` واژگان — اتاق‌های خانه — **انجام‌شده**
  - `a1-s2-l2` گرامر — have / has و there is / there are — **انجام‌شده**
  - `a1-s2-l3` خواندن — خانهٔ ما — **انجام‌شده**
- بخش `a1-s3`: غذا و نوشیدنی
  - `a1-s3-l1` واژگان — خوراکی‌ها — **انجام‌شده**
  - `a1-s3-l2` گرامر — حال ساده و like — **انجام‌شده**
  - `a1-s3-l3` گفتگو — در کافه — **انجام‌شده**
- بخش `a1-s4`: روزمره و زمان
  - `a1-s4-l1` واژگان — روزها و زمان — **انجام‌شده**
  - `a1-s4-l2` گرامر — قیدهای تکرار و حروف اضافهٔ زمان — **انجام‌شده**
  - `a1-s4-l3` خواندن — روز من — **انجام‌شده**
- بخش `a1-s5`: شهر و مکان‌ها
  - `a1-s5-l1` واژگان — مکان‌های شهر — **انجام‌شده**
  - `a1-s5-l2` گرامر — پرسیدن راه و امری — **انجام‌شده**
  - `a1-s5-l3` گفتگو — پرسیدن راه — **انجام‌شده**
- بخش `a1-s6`: توانایی‌ها و علاقه‌ها
  - `a1-s6-l1` واژگان — فعالیت‌ها — **انجام‌شده**
  - `a1-s6-l2` گرامر — can / can't و like + ing — **انجام‌شده**
  - `a1-s6-l3` خواندن — علاقه‌های سارا — **انجام‌شده**

### A2 — مقدماتی

- بخش `a2-s1`: گذشته
  - `a2-s1-l1` واژگان — زمان گذشته — **انجام‌شده**
  - `a2-s1-l2` گرامر — گذشتهٔ ساده — **انجام‌شده**
  - `a2-s1-l3` خواندن — آخر هفتهٔ گذشته — **انجام‌شده**
- بخش `a2-s2`: سفر و حمل‌ونقل
  - `a2-s2-l1` واژگان — سفر — **انجام‌شده**
  - `a2-s2-l2` گرامر — going to و حال استمراری برای آینده — **انجام‌شده**
  - `a2-s2-l3` گفتگو — در ایستگاه قطار — **انجام‌شده**
- بخش `a2-s3`: خرید و خدمات
  - `a2-s3-l1` واژگان — خرید — **انجام‌شده**
  - `a2-s3-l2` گرامر — صفت‌های مقایسه‌ای — **انجام‌شده**
  - `a2-s3-l3` خواندن — خرید کفش — **انجام‌شده**
- بخش `a2-s4`: سلامت و بدن
  - `a2-s4-l1` واژگان — بدن و بیماری — **انجام‌شده**
  - `a2-s4-l2` گرامر — should و shouldn't — **انجام‌شده**
  - `a2-s4-l3` گفتگو — در مطب دکتر — **انجام‌شده**
- بخش `a2-s5`: برنامه‌ها و آینده
  - `a2-s5-l1` واژگان — آینده و برنامه — **انجام‌شده**
  - `a2-s5-l2` گرامر — شرطی نوع اول — **انجام‌شده**
  - `a2-s5-l3` خواندن — برنامه‌های تابستان — **انجام‌شده**
- بخش `a2-s6`: تجربه‌ها
  - `a2-s6-l1` واژگان — تجربه — **انجام‌شده**
  - `a2-s6-l2` گرامر — حال کامل با ever و never — **انجام‌شده**
  - `a2-s6-l3` خواندن — سفر به استانبول — **انجام‌شده**

### B1 — متوسط

- بخش `b1-s1`: تجربه‌ها و روایت
  - `b1-s1-l1` واژگان — تجربه و خاطره — **انجام‌شده**
  - `b1-s1-l2` گرامر — گذشتهٔ استمراری و ساده — **انجام‌شده**
  - `b1-s1-l3` خواندن — روزی که راهم را گم کردم — **انجام‌شده**
- بخش `b1-s2`: کار و تحصیل
  - `b1-s2-l1` واژگان — کار و تحصیل — **انجام‌شده**
  - `b1-s2-l2` گرامر — حال کامل با for و since — **انجام‌شده**
  - `b1-s2-l3` گفتگو — مصاحبهٔ کاری — **انجام‌شده**
- بخش `b1-s3`: نظر دادن
  - `b1-s3-l1` واژگان — نظر و بحث — **انجام‌شده**
  - `b1-s3-l2` گرامر — مصدر و ing بعد از فعل‌ها — **انجام‌شده**
  - `b1-s3-l3` خواندن — یادگیری آنلاین یا کلاس حضوری؟ — **انجام‌شده**
- بخش `b1-s4`: رسانه و فناوری
  - `b1-s4-l1` واژگان — رسانه و فناوری — **انجام‌شده**
  - `b1-s4-l2` گرامر — جمله‌های موصولی — **انجام‌شده**
  - `b1-s4-l3` خواندن — خبر کوتاه — **انجام‌شده**
- بخش `b1-s5`: مشکلات و راه‌حل‌ها
  - `b1-s5-l1` واژگان — مشکل و راه‌حل — **انجام‌شده**
  - `b1-s5-l2` گرامر — شرطی نوع دوم — **انجام‌شده**
  - `b1-s5-l3` گفتگو — مشکل با سفارش — **انجام‌شده**
- بخش `b1-s6`: اهداف و عادت‌ها
  - `b1-s6-l1` واژگان — عادت و انگیزه — **انجام‌شده**
  - `b1-s6-l2` گرامر — حال کامل در برابر گذشتهٔ ساده — **انجام‌شده**
  - `b1-s6-l3` خواندن — عادت‌های کوچک — **انجام‌شده**

### B2 — متوسط رو به پیشرفته

- بخش `b2-s1`: بحث و استدلال
  - `b2-s1-l1` واژگان — استدلال — **انجام‌شده**
  - `b2-s1-l2` گرامر — مجهول — **انجام‌شده**
  - `b2-s1-l3` خواندن — آیا تکلیف خانه لازم است؟ — **انجام‌شده**
- بخش `b2-s2`: کار و جامعه
  - `b2-s2-l1` واژگان — جامعه و کار — **انجام‌شده**
  - `b2-s2-l2` گرامر — گفتار نقل‌شده — **انجام‌شده**
  - `b2-s2-l3` خواندن — کار از راه دور — **انجام‌شده**
- بخش `b2-s3`: محیط زیست
  - `b2-s3-l1` واژگان — محیط زیست — **انجام‌شده**
  - `b2-s3-l2` گرامر — جمله‌های موصولی غیرتعریفی — **انجام‌شده**
  - `b2-s3-l3` خواندن — پلاستیک و زندگی روزانه — **انجام‌شده**
- بخش `b2-s4`: فرض و پشیمانی
  - `b2-s4-l1` واژگان — انتخاب و پیامد — **انجام‌شده**
  - `b2-s4-l2` گرامر — شرطی نوع سوم — **انجام‌شده**
  - `b2-s4-l3` خواندن — فرصتی که از دست رفت — **انجام‌شده**
- بخش `b2-s5`: زبان رسمی و غیررسمی
  - `b2-s5-l1` واژگان — لحن و ارتباط — **انجام‌شده**
  - `b2-s5-l2` گرامر — افعال وجهی برای احتمال — **انجام‌شده**
  - `b2-s5-l3` گفتگو — درخواست رسمی — **انجام‌شده**
- بخش `b2-s6`: ارائه و نوشتن
  - `b2-s6-l1` واژگان — ارائه — **انجام‌شده**
  - `b2-s6-l2` گرامر — ربط‌دهنده‌ها — **انجام‌شده**
  - `b2-s6-l3` خواندن — چگونه ارائهٔ خوب بدهیم — **انجام‌شده**

### C1 — پیشرفته

- بخش `c1-s1`: دقت و ظرافت معنا
  - `c1-s1-l1` واژگان — واژگان دقیق — **انجام‌شده**
  - `c1-s1-l2` گرامر — وارونگی برای تأکید — **انجام‌شده**
  - `c1-s1-l3` خواندن — زبان و نگاه به جهان — **انجام‌شده**
- بخش `c1-s2`: متن‌های رسمی
  - `c1-s2-l1` واژگان — زبان رسمی — **انجام‌شده**
  - `c1-s2-l2` گرامر — ساختارهای مجهول پیشرفته — **انجام‌شده**
  - `c1-s2-l3` خواندن — گزارش دربارهٔ حافظه — **انجام‌شده**
- بخش `c1-s3`: مذاکره و گفت‌وگوی حرفه‌ای
  - `c1-s3-l1` واژگان — مذاکره — **انجام‌شده**
  - `c1-s3-l2` گرامر — جمله‌های شرطی مؤدبانه — **انجام‌شده**
  - `c1-s3-l3` گفتگو — مذاکره دربارهٔ مهلت — **انجام‌شده**
- بخش `c1-s4`: استدلال پیچیده
  - `c1-s4-l1` واژگان — علت و پیامد — **انجام‌شده**
  - `c1-s4-l2` گرامر — جمله‌واره‌های قیدی — **انجام‌شده**
  - `c1-s4-l3` خواندن — فناوری و توجه — **انجام‌شده**
- بخش `c1-s5`: نوشتار پیشرفته
  - `c1-s5-l1` واژگان — نوشتار — **انجام‌شده**
  - `c1-s5-l2` گرامر — اسم‌سازی — **انجام‌شده**
  - `c1-s5-l3` خواندن — بازخورد مؤثر — **انجام‌شده**

### C2 — تسلط

- بخش `c2-s1`: درک ضمنی و لحن
  - `c2-s1-l1` واژگان — لحن و معنا — **انجام‌شده**
  - `c2-s1-l2` گرامر — وارونگی شرطی — **انجام‌شده**
  - `c2-s1-l3` خواندن — تعریف مبهم — **انجام‌شده**
- بخش `c2-s2`: سبک و ثبت زبانی
  - `c2-s2-l1` واژگان — سبک — **انجام‌شده**
  - `c2-s2-l2` گرامر — تأکید با ساختار cleft — **انجام‌شده**
  - `c2-s2-l3` خواندن — اصطلاح و فرهنگ — **انجام‌شده**
- بخش `c2-s3`: دقت و ظرافت
  - `c2-s3-l1` واژگان — واژگان پیشرفته — **انجام‌شده**
  - `c2-s3-l2` گرامر — حالت التزامی — **انجام‌شده**
  - `c2-s3-l3` خواندن — جزئیات در هنر — **انجام‌شده**
- بخش `c2-s4`: تولید پیشرفته
  - `c2-s4-l1` واژگان — بیان پیشرفته — **انجام‌شده**
  - `c2-s4-l2` گرامر — ساختارهای پیچیدهٔ اسمی — **انجام‌شده**
  - `c2-s4-l3` خواندن — ادعا و شواهد — **انجام‌شده**
- بخش `c2-s5`: تسلط در موقعیت‌های پیچیده
  - `c2-s5-l1` واژگان — موقعیت‌های پیچیده — **انجام‌شده**
  - `c2-s5-l2` گرامر — گذشتهٔ کامل و آیندهٔ کامل — **انجام‌شده**
  - `c2-s5-l3` خواندن — یادگیری مادام‌العمر — **انجام‌شده**

## انتشار نسخهٔ وب روی سایت خود کاربر — kasbokarapp.com/lingua/ (۲۷ دسامبر ۲۰۲۶)

- لینک زنده: https://kasbokarapp.com/lingua/ (بدون اسلش پایانی هم کار می‌کند: https://kasbokarapp.com/lingua)
- مخزن: peymanzibaeifar2032-oss/kasbokarapp — فقط فایل‌های جدید `public/lingua/` (۷۸ فایل، حدود ۶٫۴ مگابایت)
- PR #88 (افزودن برنامه): merge commit `52875bdc304118faf6d9824d293bee7b34c25991`
- PR #89 (یک خط `<base href="/lingua/">` تا آدرس بدون اسلش پایانی هم فایل‌های خودش را بار کند): merge commit `2074e0f6798bfaab259c012de70d6e1d772e921e`
- انتشار: سرور سایت خودش main را دنبال می‌کند؛ /api/health مقدار sha=`2074e0f6…` را نشان می‌دهد.
- تطبیق مسیر: مسیرهای sw.js، manifest (start_url/scope = `/lingua/`) و ثبت service worker به `/lingua/` محدود شدند؛ نام کش `lingua-ai-pwa-3.2.0-deep114`؛ در writing.js اگر نشانی سرور خالی باشد، پیش‌فرض به جای دامنهٔ خود سایت، Netlify است.
- بررسی زنده: /lingua/ ، /lingua ، sw.js (شامل deep114)، data/master_lessons_c2_final.js و manifest.webmanifest همگی HTTP 200.
- تست مرورگر headless روی هر دو آدرس: ۰ خطای کنسول، ۰ درخواست ناموفق/۴۰۴؛ ۱۱۴ درس (pre-a1: 12، a1/a2/b1/b2: هر کدام 18، c1/c2: هر کدام 15)، ۳۸ مرور، ۷ آزمون پایانی (…، c2-final باز شد)؛ localStorage سالم؛ service worker فعال با scope `/lingua/` و ۷۷ فایل کش‌شده، همه داخل `/lingua/`.
- معلم هوشمند: نشانی پیش‌فرض `https://lingua-ai-tutor-io4n.netlify.app`؛ preflight مربوط به CORS از Origin ‏https://kasbokarapp.com پاسخ 204 با `access-control-allow-origin: *` داد. قفل کد دسترسی معلم دست‌نخورده است و هیچ کلید یا کدی در فایل‌ها نیست.
- صفحه‌های قبلی سایت دست‌نخورده و سالم: / ‏(307 به /studio)، /studio ‏200، /peyman-zibaeifar ‏200، /radar-web/ ‏200، /radar/ ‏200.
- نکته: هدر `Permissions-Policy` سایت، میکروفون را غیرفعال کرده (`microphone=()`)، پس تمرین گفتاری با میکروفون در نسخهٔ وب روی این دامنه احتمالاً کار نمی‌کند. این هدر تغییر داده نشد.
- تست‌نشده: Safari واقعی آیفون و Add to Home Screen، میکروفون/بلندگو، گفت‌وگوی زنده با معلم هوشمند با کد دسترسی.

## نسخهٔ 3.2.1 — اصلاح‌های بازبینی کلود (۲۷ دسامبر ۲۰۲۶)

- Fix 1: `master_lesson.js`، `writing.js` و `deep.js` درخواست `/tutor` را از `OnlineAI.request` می‌فرستند (مسیر native `httpRequest` در اندروید). پیش‌فرض `https://lingua-ai-tutor-io4n.netlify.app` است و `location.origin` استفاده نمی‌شود.
- Fix 2: ترتیب نمایش گزینه‌های MCQ در تمرین درس، سؤال گفتگو/خواندن، مرور بخش و آزمون با `mcqOrder` عوض می‌شود و `data-i` همان اندیس اصلی می‌ماند تا کلید جواب و پیشرفت ذخیره‌شده درست بماند.
- Fix 3: درصد سؤال‌هایی که گزینهٔ درست اکیداً بلندترین است: کل ۱۸۷۷ سؤال = ۲۹٫۹٪ (قبل از بازبینی ۴۸٫۵٪). درس‌ها ۳۰٫۳٪، مرورها ۲۵٫۴٪، آزمون‌های پایانی ۲۶٫۲٪. هنوز در C1 حدود ۴۷٪ و در C2 حدود ۵۵٪ است؛ بازنویسی باقی‌مانده با متن طبیعی انجام نشد تا گزینه‌ها خراب نشوند.
- Fix 4: ناهماهنگی‌های نام‌برده و بازنویسی‌های بعدی بررسی شد. جواب‌های غیرطبیعی `Yes, rice I can cook.` و `Reading books, I like.` اصلاح شد. ترجمهٔ «white bathroom» و پرامپت ناقص باغچه هم اصلاح شد.
- Fix 5: فایل‌های زیرمسیر `/lingua/` (`base href`، `sw.js`، `pwa.js`، manifest، آیکون‌ها) در `pwa-lingua/` سورس نگه داشته شد و `tools/sync_lingua_subpath.sh` خروجی `/lingua/` را می‌سازد بدون اینکه `web/index.html` اندروید `base` بگیرد.
- Fix 6: خروجی JSON داخل برنامه کد دسترسی را حذف می‌کند. `allowBackup=false` است، `backup_rules.xml` اضافه شد و cloud backup و device transfer همهٔ دامنه‌ها را exclude می‌کنند.
- APK: `releases/LINGUA-AI-3.2.1-deep-v2-full.apk`، versionCode 17، versionName 3.2.1.
- تست‌ها: content audit 0 error، engine 67/67، features 113/113، deep quality 0 error، browser 796/796، review fixes 41/41.
- انتشار سایت: PR #90 merge شد، merge commit `ed76bba44d52a50251c53e59652489ef118dfe71`. نسخهٔ زنده `/lingua/` کش `lingua-ai-pwa-3.2.1-deep114` را دارد، ۱۱۴ درس و ۷ آزمون پایانی، ۰ خطای کنسول و ۰ پاسخ ۴۰۴.
- میکروفون زنده: `https://kasbokarapp.com/lingua/` هنوز `permissions-policy: camera=(), microphone=(), payment=(), geolocation=(self)` می‌دهد. تغییر Caddy در مخزن هست، اما انتشار فقط کانتینر web را عوض می‌کند و Caddy را reload نمی‌کند. `/studio` همان هدر قبلی را دارد.

## نسخهٔ 3.3.0 — مکالمه‌های همراه American English File (۶ دی ۱۴۰۵ / 27 Dec 2026)
- **محتوا (۱۰۰٪ اختصاصی و بدون کپی‌رایت):** ۳۶ مکالمهٔ همراه در ۶ کتاب/سطح (Starter/Pre-A1 تا Level 5/C1–C2، هر سطح ۶ مکالمه)، ۳۰۵ دیالوگ (۸ تا ۹ نوبت در هر مکالمه)، ۱۴۴ عبارت کلیدی و ۱۰۸ سؤال چهارگزینه‌ای درک مطلب و عبارات (بُرخورده در زمان اجرا با Fisher-Yates و متعادل در طول گزینه‌ها: فقط ۲۲ از ۱۰۸ یعنی ۲۰٫۴٪ طولانی‌ترین گزینه).
- **امکانات تعاملی (`web/aef_companion.js` و `web/data/aef_dialogues.js`):** پخش تک‌خطی و پخش کامل با تفکیک لهجهٔ گویندگان (US/UK)، سرعت آهسته (0.75×) و عادی (1.0×)، نمایش/مخفی ترجمهٔ فارسی، حالت نقش‌آفرینی تعاملی (انتخاب نقش A یا B، مخفی و نمایش جملهٔ انگلیسی برای تمرین گفتاری)، عبارات کلیدی با صوت، آزمون کوتاه بُرخورده، پشتیبانی دوزبانه (RTL فارسی / LTR انگلیسی)، و ذخیرهٔ پیشرفت در کلید مجزای `lingua_aef_progress_v1:<profileId>` بدون دست‌زدن به پیشرفت قبلی درس‌ها.
- **تست‌ها:**
  - `tests/aef_companion_audit.js`: PASS (۶ کتاب، ۳۶ مکالمه، ۳۰۵ دیالوگ، ۱۴۴ عبارت، ۱۰۸ سؤال، ۰ خطا، ۰ کلید/رمز).
  - `tests/aef_companion_browser.py`: 27/27 PASS (۰ خطای کنسول، ۰ خطای ۴۰۴).
  - `tests/phase12_deep_quality_audit.js`: 114 درس، 0 errors.
  - `tests/phase12_pilot_browser.py`: 796/796 PASS (با حفظ localStorage).
  - `tests/phase11_worldclass_features.py`: 113/113 PASS.
  - `tests/review_fixes_1_2_6.py`: 40/41 PASS (یک مورد از قبل در تست دنبال پسوند `.xml` در `AndroidManifest.xml` می‌گردد که در اندروید باید بدون پسوند `@xml/backup_rules` باشد).
  - `tests/phase10_content_audit.js`: مورد از پیش موجود `a1-s6-l2 exam 8: story` بدون تغییر باقی ماند؛ در `phase10_engine_and_pre_a1.py` همهٔ تست‌های موتور قبول شدند (به‌جز بررسی ثابت قدیمی `versionCode 16` چون نسخه به `18` ارتقا یافت).
- **انتشار وب:** PR #91 merge شد (merge commit `81e5bce2abbc71723186f931dc82d1f75480e374`). نسخهٔ زنده `https://kasbokarapp.com/lingua/` با کش `lingua-ai-pwa-3.3.0-aef` فعال شد؛ HTTP 200، ۳۶ مکالمهٔ AEF + ۱۱۴ درس + ۷ آزمون پایانی، ۰ خطای کنسول و ۰ خطای ۴۰۴؛ مسیرهای `/studio` و `/peyman-zibaeifar` سالم (HTTP 200).
- **فایل APK امضاشده:** `releases/LINGUA-AI-3.3.0-aef-dialogues.apk` (۱٫۹ مگابایت، `versionCode 18`، `versionName 3.3.0`، بستهٔ `com.peymanzibaeifar.linguaai`، امضا SHA-256: `e4cc18a028edc41e68ebcff7eaec771ce92852aa9beea1d2476a46361b3768c9`، ۰ کلید/رمز).

## 2026-12-27 — Version 3.4.0 (versionCode 19): Podcast Translations + Claude Review Fixes + Deep C1/C2 AEF
- **Listen-only (فقط گوش دادن):** Fixed `web/phase3.js` so `speak` and `read` steps populate Persian translations per sentence (0 missing across all 7 levels; 597/597 sentences translated).
- **AEF UX & Audio Fixes (`web/aef_companion.js`, `web/app.js`):**
  1. Preserved scroll position on same-page re-renders; scroll to top only on new page/dialogue; active turn uses `scrollIntoView({ block: 'nearest' })` during full playback.
  2. Stopped AEF playback on every navigation/back/profile switch (`window.LinguaAefStop`).
  3. Initialized AEF speed from user's saved `P.settings.rate` and restored previous rate after playback (never hardcoding `1.0`).
  4. Stopped full playback immediately with at most 1 notice when no English TTS voice is available.
  5. Included `lingua_aef_progress_v1:*` in Backup & Restore (excluding AI Tutor access code; backward-compatible with pre-3.4.0 backups).
  6. Recorded completed AEF practice in `P.activity` and `streak` without double-counting.
- **Deepened AEF Companion (`web/data/aef_dialogues.js` v2.0.0):** Separated C1 and C2 into 7 distinct books (42 original dialogues, 577 turns: B1>=14, B2>=16, C1>=20, C2>=20; 168 phrases; 252 MCQs = 6/dialogue including inference & tone; longest-correct ratio 22.2%).
- **Releases & Verification:** Built & signed `releases/LINGUA-AI-3.4.0-full.apk` (1.9 MB, versionCode 19, SHA-256 `e4cc18a028edc41e68ebcff7eaec771ce92852aa9beea1d2476a46361b3768c9`). Deployed to `https://kasbokarapp.com/lingua/` via PR #92 (commit `a773fd3`). All new & Deep V2 suites passed.

## 2026-12-28 — Version 3.5.0 (versionCode 22): Role Accents, Saved Podcast Position, Daily Streak, Deepened Starter/L1/L2, Independent C2
1. **Listen-only role accents (`web/phase3.js`):** Passed each role's `accent` (`us`/`uk`) from `dialogue.roles` into Listen-only playback items and `Audio.speak`; single-voice devices continue playback smoothly without error.
2. **Per-profile saved Listen-only position + «از اول» (`web/phase3.js`):** Persists `(source, level, index)` in `lingua_listen_pos_v1:<profileId>`, restores on reopen, and adds «از اول» reset button.
3. **Daily streak & activity (`web/aef_companion.js`):** Records each AEF dialogue at most once per calendar day (not once per lifetime) so reviews on later days count toward streak; manual «تکمیل‌شده» toggle does NOT record activity.
4. **Podcast full-dialogue daily activity (`web/phase3.js`):** Completing all turns of a dialogue in Listen-only logs daily activity (at most once per calendar day, deduped with AEF practice).
5. **Expanded Starter, Level 1 & Level 2 (`web/data/aef_dialogues.js`):** Starter >=10 turns/dialogue (60), Level 1 >=12 turns/dialogue (72), Level 2 >=12 turns/dialogue (72); total 42 dialogues, 624 turns, 168 phrases, 270 MCQs (100% original text, 0 missing Persian translations).
6. **Independent «پیشرفته C2»:** Renamed C2 display title to «پیشرفته C2 (مستقل از کتاب)» while keeping internal ID `level6` unchanged to preserve saved progress.
7. **Removed unverified unit alignment claims:** Removed «همگام با فصل‌های کتاب» and Level 6 book claims until verified against book TOC.
8. **Portable tests & offline health guard (`tests/_browser_helper.py`, `web/app.js`):** Removed hardcoded `/usr/bin/google-chrome`, separated external resource notices from app errors, identified `https://lingua-ai-tutor-io4n.netlify.app/health` as the offline `ERR_NAME_NOT_RESOLVED` URL, and added an offline guard (`navigator.onLine === false`) so the app runs cleanly offline.
9. **Tests, Web & Android sync:**
   - `tests/aef_companion_audit.js`: PASS (624 turns, 270 MCQs, 0 errors)
   - `tests/phase_350_upgrades_browser.py`: 25/25 PASS
   - `tests/aef_companion_browser.py`: 38/38 PASS
   - `tests/aef_podcast_browser.py`: 60/60 PASS
   - `tests/phase12_pilot_browser.py`: 796/796 PASS
   - Signed APK: `releases/LINGUA-AI-3.5.0-full.apk` (1,974,571 bytes, `versionCode 22`, `versionName 3.5.0`, v2+v3 verified, 0 secrets).
   - Live web deploy: PR #95 on `peymanzibaeifar2032-oss/kasbokarapp` (`lingua-ai-pwa-3.5.0`, only `public/lingua/`).

## 2026-12-28 — Version 3.5.1 (versionCode 23): Streak turn reset, backup-restore Listen reset, unified naming, distinct quiz questions, tests in repo
1. **Streak bug (`web/phase3.js`):** `LP.playedTurns` is cleared right after a Listen-only dialogue completion is recorded. A new `LP.playedTurnsDate` (YYYY-MM-DD from `K.todayKey()`) is kept in memory and saved in `lingua_listen_pos_v1:<profileId>`; turns from a different day are dropped (on playback, on opening Listen-only, and on reload), so they never combine and one later sentence cannot re-log activity. Same-day partial progress still completes normally.
2. **Backup restore (`web/app.js`, `web/phase3.js`):** New `window.LinguaListenReset()` stops Listen-only playback and clears `LP` (`profileId = null`, `sourceKey = null`, `playedTurns`, `playedTurnsDate`, index, list). It is called right after a backup is restored, so in-memory state can no longer overwrite the restored `lingua_listen_pos_v1:*` position.
3. **Unified naming (display only):** Conversations page title «مکالمه‌های سطح‌بندی‌شده» (EN "Graded Conversations"), podcast source button «مکالمه‌های سطح‌بندی‌شده», level selector label «سطح», level titles «سطح مقدماتی (Pre-A1)», «سطح ۱ (A1)» … «سطح ۵ (C1)», «پیشرفته C2»; home badge no longer says AEF. Internal IDs (`starter`, `level1`..`level6`, `aef-*`), globals and storage keys unchanged.
4. **Duplicate quiz questions rewritten** (one overlapping question each): `aef-s-03`, `aef-s-06`, `aef-1-01` (both questions tested the Wi-Fi password change), `aef-6-01`, `aef-6-05`. All 42 dialogues reviewed. Audit: 270 MCQs, longest-correct 24.1%, 0 errors.
5. **Tests:** New `tests/phase_351_fixes_browser.py` (items 1a, 1b, 2, 3). Browser tests, helper and `PROGRESS.md` committed to `kasbokarapp` under `tests/lingua/` and `docs/lingua/PROGRESS.md`; copies resolve `public/lingua/` automatically (or `LINGUA_WEB_DIR`) and have no hardcoded `/workspace` or `/usr/bin/google-chrome` paths. Not part of `sw.js` SHELL.
6. **Version:** `sw.js` CACHE `lingua-ai-pwa-3.5.1`; Android `versionCode 23`, `versionName "3.5.1"`.

## 2026-12-28 — Version 3.5.2 (versionCode 24): Distinct male/female role voices in conversations, roleplay, podcast and Android TTS
1. **Role gender (`web/data/aef_dialogues.js`):** Every role in all 42 dialogues now has `gender: "male" | "female"`, chosen from the character name and dialogue cues (Ms./Mr./sir, pronouns). Neutral service roles take the gender that contrasts with the other speaker, except two natural same-gender pairs kept to exercise item 3: `aef-s-06` (Salon Reception + Dorsa, female/female) and `aef-2-06` (Jordan + Nima, male/male). Distribution: 42 male + 42 female roles. Audit asserts gender on every role.
2. **`Audio.speak` gender/pitch (`web/app.js`):** Optional 5th argument `{gender, pitch, pitchOffset}` (or an options object as 2nd argument); all existing positional calls unchanged. A recognizable matching-gender English voice (name heuristics for Microsoft/Google/Apple/Samsung voices and Google TTS codes such as `en-us-x-iom`, `en-gb-x-gba`) is selected, preferring the role accent, and keeps its natural pitch 1.0. If no matching-gender voice exists, pitch falls back to 0.75 (male) or 1.05 (female), clamped to [0.5, 2.0].
3. **Same-gender differentiation:** Shared helper `Audio.roleVoiceOpts(dialogue, roleId)` returns `{accent, gender, pitchOffset}`; when both roles share a gender, role A gets -0.07 and role B +0.07 (two males 0.68/0.82 or 0.93/1.07 with real male voices; two females 0.98/1.12 or 0.93/1.07).
4. **All surfaces:** Conversations single-line and full playback, roleplay partner and user reference lines (`web/aef_companion.js`), and Listen-only podcast items (`web/phase3.js`) pass the role accent, gender and pitchOffset. Android: new uniquely named bridge method `speakWithVoice(text, accent, rate, id, gender, pitchOffset, explicitPitch)` (not an overload, because the WebView bridge does not reliably dispatch overloaded `@JavascriptInterface` methods); the 4-arg `speak` is unchanged and uses normal pitch. Native code picks a matching-gender English `Voice` when installed, otherwise applies the same fallback pitches and offsets.
5. **Pitch reset:** Browser utterances always set `u.pitch` explicitly (1.0 for normal lessons). Android sets pitch on every utterance and resets `setPitch(1.0f)` in `onDone`, `onError`, `onStop` and `stopSpeak`.
6. **Tests & version:** `tests/phase_352_voice_gender_browser.py` (32/32), audit updated. `sw.js` CACHE `lingua-ai-pwa-3.5.2`; Android `versionCode 24`, `versionName "3.5.2"`. Not tested on real devices (Galaxy S24 Ultra, Samsung/Google TTS, Samsung Internet, iPhone Safari).

## 2026-12-28 — Version 3.5.3 (versionCode 25): Offline/local voice preference, role-accent priority, one-time retry with default voice
1. **Android gender voices (`MainActivity.java`):** The matching-gender voice search now skips voices with `isNetworkConnectionRequired()` and voices whose `getFeatures()` contains `notInstalled` (`TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED`, case-insensitive, null-safe) via `voiceUsableOffline(Voice)`. Pitch is still reset to 1.0 in `onDone`, `onError`, `onStop` and `stopSpeak`.
2. **Web local voices (`web/app.js` `findGenderVoice`):** On-device voices (`localService === true`) are preferred over network voices. When `navigator.onLine === false`, a network voice is never chosen; `null` is returned and `Audio.speak` uses the pitch fallback (0.75 male / 1.05 female + pitchOffset). The accent voice selection also avoids network voices while offline.
3. **Role accent priority (web + Android):** A matching-gender voice that exists only in another accent is no longer used. The voice stays in the role's accent (accent voice or default) and the male/female difference is made with pitch, keeping same-gender offsets.
4. **One retry with default voice (web + Android):** Web: if an utterance with a selected `u.voice` fires `onerror` (not `canceled`/`interrupted`), it is retried once with no voice set, same `u.lang`, and the gender fallback pitch when a gender was requested; guarded by a `retried` flag and a speak token so stop/new speech cannot trigger stale retries. Android: if `tts.speak` fails or `onError` fires for an utterance that used a selected `Voice`, `retryWithDefaultVoice` runs once (per-utterance guard), re-applies `setLanguage` for the role accent and the fallback pitch without re-selecting a Voice; JS is notified only of the final result; pitch resets to 1.0 at the end.
5. **Backup test (`tests/aef_companion_browser.py`):** The fixed 250 ms waits after restore were replaced by polling for real completion (toast «بازیابی انجام شد.» shown and profiles view rendered), up to 10 s.
6. **Tests & version:** New `tests/phase_353_voice_offline_retry_browser.py` (browser checks with simulated voices + static checks of `MainActivity.java`). `tools/sync_lingua_subpath.sh` no longer checks for the stale `3.4.2` cache name. `sw.js` CACHE `lingua-ai-pwa-3.5.3`; Android `versionCode 25`, `versionName "3.5.3"`. Tested only in headless Chromium with simulated voices and by building the release APK; not tested on real devices (Galaxy S24 Ultra, Samsung/Google TTS, Samsung Internet, iPhone Safari, real offline mode on phones).

## 3.6.0 — Stage 1: Clean Home & Visual Path («خانه و مسیر») (2026-12-28)
- **Clean Home with ONE primary CTA («ادامه بده»):** Added `web/home_path.js` replacing the cluttered Home wall with a calm, mobile-first Persian RTL Home screen (greeting + level/streak pills, hero card with single primary button «ادامه بده», «برنامهٔ امروز», «توانایی‌های تو» highlight, and compact Pre-A1..C2 path preview).
- **All existing features preserved in «تمرین» (`practice`):** Added dedicated «تمرین» tab in bottom navigation housing every existing feature (Graded Conversations, Listen-only podcast, Roleplay, Pronunciation Lab, AI Tutor, SRS Review, Vocab Bank, Mistake Bank, Error Notebook, Reading, Writing, Idioms, Exit West Videos, Placement Test, Progress Dashboard, Missions, Can-Do details, Daily Plan, Rewards, Focus Studio, Parent/Teen views).
- **«برنامهٔ امروز» (~20 min, 4 steps, resumable mid-way):** 4 daily steps (مرور ۴د، درس ۷د، شنیدن ۵د، حرف زدن ۴د) stored per profile in `localStorage` (`lingua_daily_plan_v1:<profileId>`), resumable mid-way across page reloads, auto-marked done on activity completion or manual ✓ check, included in backup export/restore with full backward compatibility for older backups without `dailyPlan`.
- **Visual Roadmap («نقشهٔ مسیر») Pre-A1 → C2:** Vertical 7-level CEFR roadmap highlighting current user position («جایگاه فعلی تو»), stage/lesson/exam progress, and direct click-through to lessons.
- **Capability-based Progress («توانایی‌های تو»):** 29 concrete Persian Can-Do statements across Pre-A1–C2 (e.g., «حالا می‌توانی اتاق هتل رزرو کنی», «حالا می‌توانی در رستوران غذا سفارش بدهی») unlocked automatically from real completed lessons and dialogues.
- **Tests & Artifacts:** Added `tests/phase_360_home_path_browser.py` (45/45 pass) + 4 mobile screenshots (390×844 dark/light) in `shots/v360/`; all 9 test suites passed 100%; bumped `CACHE = "lingua-ai-pwa-3.6.0"` and Android `versionCode 26` / `versionName "3.6.0"`.

## 3.7.0 (versionCode 27) — Calm Motivation System (2026-12-30)
- **Before/After listening self-assessment («قبل و بعد شنیداری»):** Available in all 42 companion conversations, the 14 roleplay conversations, lesson conversations, and Listen-only conversations. Ratings and improvement are saved separately for each profile.
- **Daily plan celebration:** A short celebration appears once per day when all four steps of «برنامهٔ امروز» are completed. Sound and vibration have independent toggles in the celebration and in «تنظیمات».
- **Offline city map («نقشهٔ شهر»):** 14 locations from Pre-A1 to C2 unlock through completed lessons, conversations, or level exams.
- **Serial story («داستان دنباله‌دار»):** 14 connected chapters, two per level from Pre-A1 to C2, with optional Persian translation, audio, vocabulary, and comprehension questions.
- **Monthly voice recording («ضبط ماهانهٔ صدا»):** Recordings are stored only in a separate on-device IndexedDB, separated by adult and teen profile, and excluded from backups. Android WebView now requests microphone permission only for the bundled local app, and the Android manifest includes vibration permission. The LINGUA service worker applies the already intended same-origin microphone policy to LINGUA pages because the outer proxy still sends the older blocking header; the browser still asks the learner for permission.
- **Calm daily streak:** Two automatic rest days per week. No lottery, pressure timers, guilt messages, or points unrelated to learning.
- Existing progress, localStorage, lesson IDs, internal level IDs, and older backups remain compatible. The AI Tutor access code remains mandatory and excluded from backups. Stages 2–6 of the separate upgrade are still awaiting approval and were not implemented.
- **Tests:** All 9 previous suites and phase_370 passed on both the source web app and public/lingua: phase12 796/796, AEF audit 0 errors, AEF browser 38/38, podcast 60/60, 3.5.0 25/25, 3.5.1 24/24, 3.5.2 32/32, 3.5.3 34/34, 3.6.0 45/45, and 3.7.0 57/57 (source web) and 60/60 (PWA). Recording tests include Chromium's actual MediaRecorder with a synthetic microphone.
- **Artifacts:** Mobile screenshots in `shots/v370/`. Android APK `releases/LINGUA-AI-3.7.0-motivation.apk`, package `com.peymanzibaeifar.linguaai`, versionCode 27, versionName 3.7.0, existing LINGUA AI signing key. Offline cache: `lingua-ai-pwa-3.7.0`.
- **Not tested on real devices:** Android installation, physical speaker, vibration, and microphone; iPhone Safari installation and offline use.

## v3.8.0 — Smart Review, Open Roleplay, Compact Sound Sheet, Home Order & Weekly Report (2026-12-30)
- **Version:** `3.8.0` (Android `versionCode 29`, PWA `CACHE = "lingua-ai-pwa-3.8.0"`).
- **1) Smart Spaced-Repetition Review (`smart_upgrade.js`):** Auto-ingests key expressions from practiced conversations and wrong answers from lessons/dialogues/roleplays into a strictly deduplicated per-profile queue (`lingua_smart_v1:<profile>`). Adds 4 varied exercise modes (معنی / Meaning, شنیدن / Listening, ساختن جمله / Sentence Building, گفتن / Speaking — zero fake pronunciation scores). Completing a session marks Today's Plan «مرور» step done.
- **2) Open Roleplay with AI Tutor (5–8 turns):** Entry point added after every Deep V2 lesson (114 lessons) and every conversation (42 dialogues). Runs a 5–8 turn contextual conversation via existing AI Tutor backend (keeping access code excluded from backups), produces 2–3 key mistakes with Persian explanations and corrected English sentences automatically pushed into Smart Review (deduplicated), marks «حرف زدن» done, and smoothly falls back to existing offline roleplay practice with a calm Persian notice when offline/unavailable. Zero fake pronunciation scores.
- **3) Compact «صدا» Button:** Consolidates Focus Pad, Accent (US/UK), and Speed controls into one compact `🔊 صدا` pill button opening a mobile-friendly bottom sheet on Practice screens (kept accessible in Settings, absent from Home top).
- **4) Home Layout Order:** Reordered Home top so the «ادامه بده» hero card sits strictly above the 7-day calm week strip (`hero.bottom <= weekStrip.top` at 390px).
- **5) Simple Weekly Report:** Added «گزارش هفتگی ساده» reachable from Home and Practice showing 7-day practice minutes, consolidated phrases, top recurring mistakes with direct Smart Review link, and 1 calm next-week recommendation. Included in backup export & restore while preserving all legacy backups (`3.5.x`–`3.7.1`).
- **Verification:** All 11 automated browser suites passed 100% on both `web/` and `public/lingua/`, 5 mobile 390px screenshots verified, signed APK `LINGUA-AI-3.8.0-full.apk` built and verified (`e4cc18a028edc41e68ebcff7eaec771ce92852aa9beea1d2476a46361b3768c9`).

## v3.9.0 — Unified Voice Conversation Hub («مکالمه با صدا») & Lazy Per-Level Loading (2026-12-30)
- **Version & Cache:** `3.9.0`, `CACHE = "lingua-ai-pwa-3.9.0"`, Android `versionCode 31` / `versionName "3.9.0"`.
- **Unified «🎤 مکالمه با صدا» Hub (`web/speaking.js`):**
  - Prominent «🎤 مکالمه با صدا — گوش کن و خودت بگو» entry button on Home + dedicated «🎤 مکالمه» bottom navigation tab (6-tab 390px-safe nav).
  - Android hardware Back button (`window.linguaBack` -> `LinguaSpeaking.handleBack()`) closes sub-screens and Speaking Studio cleanly without exiting the app.
  - Unified 5-tab hub combining Repeat Sentences (`تکرار جمله`), Roleplay (`نقش‌آفرینی` — Guided with text -> Blind without text), Shadowing (`سایه‌گویی`), Pronunciation Lab (`آزمایشگاه تلفظ`), and Coach / Open Roleplay (`مربی`).
- **Microphone & Honest Word-Match Scoring (`web/phase3.js`, `web/speaking.js`):**
  - Fixed browser `Voice.startListening` (removed unclosed `getUserMedia`/`MediaRecorder` lock, added `onend` no-hang guard, clean double-start abort).
  - Added contraction normalization (`I'm` <-> `I am`, `don't` <-> `do not`, etc.) in `toks()` / `alignWords()`.
  - Color-coded right (green) / missed (red) / extra (amber) words + `🐢 پخش آهسته` (0.7x slow playback) + honest label «تطبیق کلمات گفته‌شده» (never «ارزیابی لهجه»).
  - Weak sentences & weak sound patterns automatically saved to profile (`P.speaking`) + deduplicated Smart Review SRS queue (included in backup & restore).
- **Every Lesson Word, Sentence & Dialogue + Pronunciation Pass Gate (`web/master_lesson.js`, `web/app.js`):**
  - Added one-tap `🎤` voice-practice triggers to every vocabulary word, example sentence, collocation, reading paragraph, and dialogue line, plus `🎭 نقش‌آفرینی صوتی این مکالمه`.
  - Newly completed lessons require passing a short pronunciation check, with a calm always-available fallback «میکروفون کار نمی‌کند — رد شدن از بخش صدا». Previously completed lessons are never un-completed.
- **Stage 1 Fresh Dialogues (`web/data/speaking_dialogues_v390.js`):**
  - Added **21** brand-new everyday dialogues (**3 per level** across `Pre-A1`..`C2`, **180** new turns, 0 duplicate titles/lines).
  - Exact verified counts: **8,569 -> 8,749** sentences (+180), **125 -> 146** dialogues (+21).
- **On-Demand Per-Level Lazy Loading (`web/data_loader.js`):**
  - Removed 38 eager `master_lessons_*_u*.js` startup script tags (~4.45 MB saved at boot); each level loads on demand while `sw.js` precaches all chunks and Android bundles all assets locally for 100% offline use.
- **Single Source of Truth, Automatic Version & Test Hygiene:**
  - `tools/sync_all.sh` syncs `web/` -> `android/app/src/main/assets/web/`, `pwa-lingua/`, and `public/lingua/` with `diff -rq` verification.
  - About page reads automatically from `window.LINGUA_VERSION`.
  - Archived 50 legacy scratch test files into `tests/archive/`.
  - All 12 browser test suites (including new `phase_390_speaking_hub_browser.py` 38/38) + `aef_companion_audit.cjs` passed 100% on both `web/` and `public/lingua/`.

## v3.9.1 — Smart Viewport Scroll, Zero Jump-to-Top & Unified Voice Input (2026-12-31)
- **Shared Viewport-Aware Scroll Helper (`window.LinguaScroll`):** Centers active text strictly between top bar and bottom `.nav`, scrolls only when the active sentence key changes, and never fights manual user scroll. Replaced `scrollIntoView` in `phase3.js` (Listen mode targeting `#listen-en`, not `.pl-item`), `aef_companion.js`, and `worldclass.js`.
- **Zero Jump-to-Top (`preserveScroll`):** Route-key-aware `render()` in `app.js` plus `renderMaster()` in `master_lesson.js` and `renderOpenRoleplay()` in `smart_upgrade.js` preserve `window.scrollY` on all same-page re-renders (checking answers, selecting choices, sending/receiving replies), keep fresh feedback visible strictly above `.nav`, and scroll to `0` only when navigating to a genuinely new page.
- **Open Roleplay & Universal Voice Input (`window.LinguaVoiceInput`):** Added consistent **«🎤 جواب را بگو»** button next to `#smart-rp-input` and all English answer inputs across Open Roleplay, AI Tutor, Writing Lab, Master Lessons, Deep Grammar, Reviews, and Missions (excluding non-English inputs like passwords, search bars, and profile name). Recognized text populates the input for editing without auto-sending, with friendly Persian messages for unsupported browsers, denied mic permission, and recognition errors. All English answer placeholders localized to Persian.
- **Sync, Tests & APK:** Single-source synced `web/`, `pwa-lingua/`, `android/app/src/main/assets/web/`, and `public/lingua/` (`CACHE = "lingua-ai-pwa-3.9.1"`). Added 390×844 browser test suite `phase_391_scroll_mic_inputs_browser.py` (44/44 passed); all 13 active browser test suites passed 100% on both `web/` (525/525) and `public/lingua/` (532/532). Built & signed `LINGUA-AI-3.9.1-full.apk` (`versionCode 32`, `versionName 3.9.1`).
