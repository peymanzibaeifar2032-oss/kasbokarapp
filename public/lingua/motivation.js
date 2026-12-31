/* LINGUA AI — v3.7.0 Motivation System (Calm, Offline-First, Ethics-First)
   1) Before & After Listening Self-Assessment for all 42 dialogues
   2) Short End-of-Day Celebration with Sound & Vibration toggles
   3) Skill-Unlocked Offline SVG City Map (14 locations, Pre-A1..C2)
   4) 14-Chapter Graded Serial Story (2 per level, Pre-A1..C2)
   5) Strictly On-Device Monthly Voice Recording (IndexedDB only, never uploaded)
   6) Daily Streak with 2 Automatic Guilt-Free Rest Days per Week
*/
(function () {
  "use strict";
  const K = window.LinguaCore;
  if (!K) return;

  const MOT_PREFIX = "lingua_motivation_v1:";
  const VJ_DB_NAME = "lingua_voice_journal_db";
  const VJ_STORE = "recordings";
  const faNum = K.faNum;
  const esc = K.esc;

  function isEn() {
    return !!(K.P && K.P.settings && K.P.settings.lang === "en");
  }
  function tr(fa, en) {
    return isEn() ? en : fa;
  }

  /* ---------------- Local Persistence (per profile) ---------------- */
  function motKey(pid) {
    return MOT_PREFIX + (pid || (K.P ? K.P.id : "adult"));
  }

  function defaultMot() {
    return {
      beforeAfter: {},
      celebratedDates: {},
      storyDone: {},
      prefs: {
        celebrationSound: true,
        celebrationVibration: true
      }
    };
  }

  function loadMot(pid) {
    const def = defaultMot();
    try {
      const raw = localStorage.getItem(motKey(pid));
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return def;
      return {
        beforeAfter: (parsed.beforeAfter && typeof parsed.beforeAfter === "object") ? parsed.beforeAfter : {},
        celebratedDates: (parsed.celebratedDates && typeof parsed.celebratedDates === "object") ? parsed.celebratedDates : {},
        storyDone: (parsed.storyDone && typeof parsed.storyDone === "object") ? parsed.storyDone : {},
        prefs: Object.assign(
          { celebrationSound: true, celebrationVibration: true },
          (parsed.prefs && typeof parsed.prefs === "object") ? parsed.prefs : {}
        )
      };
    } catch (e) {
      return def;
    }
  }

  function saveMot(data, pid) {
    try {
      localStorage.setItem(motKey(pid), JSON.stringify(data));
    } catch (e) {}
  }

  function getPrefs(pid) {
    return loadMot(pid).prefs;
  }

  function setPref(key, val) {
    if (!K.P) return;
    const m = loadMot();
    m.prefs[key] = !!val;
    saveMot(m);
  }

  /* =========================================================================
     6. DAILY STREAK WITH 2 AUTOMATIC REST DAYS PER WEEK (GUILT-FREE)
     ========================================================================= */
  const PERSIAN_DAYS_SHORT = ["ی", "د", "س", "چ", "پ", "ج", "ش"]; // Sun..Sat
  const EN_DAYS_SHORT = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  // Week bucket starting Saturday (Persian week: Saturday -> Friday)
  function weekBucketKey(d) {
    const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dow = copy.getDay(); // 0=Sun..6=Sat
    const daysSinceSat = (dow + 1) % 7;
    copy.setDate(copy.getDate() - daysSinceSat);
    return K.todayKey(copy);
  }

  function computeStreakWithRest(activityObj, frozenObj, nowDate) {
    const act = (activityObj && typeof activityObj === "object") ? activityObj : {};
    const frz = (frozenObj && typeof frozenObj === "object") ? frozenObj : {};
    const now = nowDate ? new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()) : new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayK = K.todayKey(today);

    const hasPriorActivity = Object.keys(act).some(k => act[k] > 0);
    const activeToday = !!(act[todayK] > 0);

    // Walk backwards from today (or yesterday if today is not yet active)
    const cur = new Date(today);
    if (!activeToday) cur.setDate(cur.getDate() - 1);

    const restByWeek = {};
    const restDaySet = {};
    let streakDays = 0;

    // Limit scan to 400 days to stay fast and bounded
    for (let step = 0; step < 400; step++) {
      const k = K.todayKey(cur);
      const wk = weekBucketKey(cur);
      if (act[k] > 0) {
        streakDays++;
      } else if (frz[k]) {
        // Legacy streak freeze respected without consuming rest days
      } else {
        const used = restByWeek[wk] || 0;
        if (used < 2) {
          restByWeek[wk] = used + 1;
          restDaySet[k] = true;
        } else {
          break;
        }
      }
      cur.setDate(cur.getDate() - 1);
    }

    // If no active day was actually found before hitting 2 rest days, streak is 0
    if (streakDays === 0) {
      for (const k in restDaySet) delete restDaySet[k];
      for (const wk in restByWeek) delete restByWeek[wk];
    }

    // Count rest days used in the current calendar week (Saturday..today, excluding today if today is still open)
    const curWk = weekBucketKey(today);
    let restUsedThisWeek = 0;
    const scan = new Date(today);
    for (let i = 0; i < 7; i++) {
      if (weekBucketKey(scan) !== curWk) break;
      const sk = K.todayKey(scan);
      if (sk !== todayK && !(act[sk] > 0) && !frz[sk] && restDaySet[sk]) {
        restUsedThisWeek++;
      }
      scan.setDate(scan.getDate() - 1);
    }
    restUsedThisWeek = Math.min(2, restUsedThisWeek);

    // Build calm 7-day strip (6 days ago -> today)
    const days7 = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dk = K.todayKey(d);
      const isToday = dk === todayK;
      let state = "idle";
      if (act[dk] > 0) state = "active";
      else if (restDaySet[dk] || frz[dk]) state = "rest";
      else if (isToday) state = "today";
      days7.push({
        key: dk,
        label: isEn() ? EN_DAYS_SHORT[d.getDay()] : PERSIAN_DAYS_SHORT[d.getDay()],
        state,
        isToday
      });
    }

    return {
      streak: streakDays,
      activeToday,
      restUsedThisWeek,
      restAllowedPerWeek: 2,
      restLeftThisWeek: Math.max(0, 2 - restUsedThisWeek),
      days7,
      hasPriorActivity,
      returningWarmly: streakDays === 0 && hasPriorActivity
    };
  }

  function currentStreakInfo() {
    if (!K.P) return computeStreakWithRest({}, {});
    const frozen = (K.P.wc && K.P.wc.freeze && K.P.wc.freeze.used) || {};
    return computeStreakWithRest(K.P.activity || {}, frozen);
  }

  function streakStripHtml(compact) {
    const info = currentStreakInfo();
    const pills = info.days7.map(d => {
      const cls = "mot-day is-" + d.state + (d.isToday ? " is-today" : "");
      const mark = d.state === "active" ? "✓" : d.state === "rest" ? "🌿" : d.isToday ? "•" : "";
      const title = d.state === "active"
        ? tr("روز تمرین", "Active day")
        : d.state === "rest"
          ? tr("روز استراحت مجاز", "Guilt-free rest day")
          : tr("روز آزاد", "Open day");
      return '<div class="' + cls + '" title="' + esc(title) + '">' +
        '<span class="mot-day-dot">' + mark + '</span>' +
        '<span class="mot-day-lbl">' + esc(d.label) + '</span>' +
      '</div>';
    }).join("");

    let headline = "";
    let subline = "";
    if (info.streak > 0) {
      headline = tr("زنجیرهٔ آرام:", "Calm Streak:") + " <b>" + faNum(info.streak) + " " + tr("روز", "days") + "</b>";
      subline = tr(
        "استراحت این هفته: " + faNum(info.restUsedThisWeek) + " از ۲ روز — بدون شکستن زنجیره",
        "Rest days this week: " + info.restUsedThisWeek + " of 2 — streak stays safe"
      );
    } else if (info.returningWarmly) {
      headline = tr("خوش برگشتی! از همین‌جا ادامه می‌دهیم 🌱", "Welcome back! Let's pick up right here 🌱");
      subline = tr("هر هفته ۲ روز استراحت مجاز داری، بدون فشار.", "You get 2 guilt-free rest days every week.");
    } else {
      headline = tr("مسیر آرام روزانه", "Calm Daily Rhythm");
      subline = tr("هر هفته ۲ روز استراحت مجاز داری — بدون شکستن زنجیره", "2 automatic rest days per week — no pressure");
    }

    return '<div class="card mot-streak-card' + (compact ? ' is-compact' : '') + '" id="mot-streak-strip">' +
      '<div class="mot-streak-head">' +
        '<div class="mot-streak-title">🔥 ' + headline + '</div>' +
        '<span class="mot-rest-pill">🌿 ' + faNum(info.restLeftThisWeek) + '/' + faNum(2) + ' ' + tr("استراحت", "rest") + '</span>' +
      '</div>' +
      '<div class="mot-days-row">' + pills + '</div>' +
      '<div class="small muted mot-streak-sub">' + esc(subline) + '</div>' +
    '</div>';
  }

  /* =========================================================================
     1. BEFORE & AFTER LISTENING SELF-ASSESSMENT (ALL 42 DIALOGUES)
     ========================================================================= */
  const BA_LEVELS = [
    { v: 1, pct: 20, fa: "۲۰٪", en: "20%", lblFa: "کم", lblEn: "Little" },
    { v: 2, pct: 40, fa: "۴۰٪", en: "40%", lblFa: "کمی", lblEn: "Some" },
    { v: 3, pct: 60, fa: "۶۰٪", en: "60%", lblFa: "نصفش", lblEn: "Half" },
    { v: 4, pct: 80, fa: "۸۰٪", en: "80%", lblFa: "بیشترش", lblEn: "Most" },
    { v: 5, pct: 100, fa: "۱۰۰٪", en: "100%", lblFa: "کامل", lblEn: "Full" }
  ];

  function getBeforeAfter(dialogueId) {
    const m = loadMot();
    return m.beforeAfter[dialogueId] || null;
  }

  function saveBeforeAfter(dialogueId, phase, val) {
    if (!K.P || !dialogueId) return null;
    const lv = BA_LEVELS.find(x => x.v === val);
    if (!lv) return null;
    const m = loadMot();
    const rec = m.beforeAfter[dialogueId] || {};
    if (phase === "before") {
      rec.before = lv.v;
      rec.beforePct = lv.pct;
      rec.beforeAt = Date.now();
    } else if (phase === "after") {
      rec.after = lv.v;
      rec.afterPct = lv.pct;
      rec.afterAt = Date.now();
    }
    m.beforeAfter[dialogueId] = rec;
    saveMot(m);
    if (window.LinguaSmart && window.LINGUA_AEF_DIALOGUES && Array.isArray(window.LINGUA_AEF_DIALOGUES.dialogues)) {
      const dObj = window.LINGUA_AEF_DIALOGUES.dialogues.find(x => x.id === dialogueId);
      if (dObj) window.LinguaSmart.ingestConversation(dObj);
    }
    return rec;
  }

  function beforeAfterHtml(dialogueId, hideScript, generic) {
    const rec = getBeforeAfter(dialogueId) || {};
    const mkRow = (phase, titleFa, titleEn, curVal) => {
      const btns = BA_LEVELS.map(lv => {
        const on = curVal === lv.v;
        return '<button type="button" class="mot-ba-btn' + (on ? ' on' : '') + '" ' +
          'data-mot-ba="' + phase + '" data-mot-dlg="' + esc(dialogueId) + '" data-mot-val="' + lv.v + '">' +
          '<span class="mot-ba-pct">' + (isEn() ? lv.en : lv.fa) + '</span>' +
          '<span class="mot-ba-lbl">' + esc(isEn() ? lv.lblEn : lv.lblFa) + '</span>' +
        '</button>';
      }).join("");
      return '<div class="mot-ba-row">' +
        '<div class="mot-ba-row-lbl small">' + esc(tr(titleFa, titleEn)) + '</div>' +
        '<div class="mot-ba-grid">' + btns + '</div>' +
      '</div>';
    };

    let diffHtml = "";
    if (rec.beforePct && rec.afterPct) {
      const delta = rec.afterPct - rec.beforePct;
      const sign = delta > 0 ? "+" : "";
      const msg = delta > 0
        ? tr(
            "قبل: " + faNum(rec.beforePct) + "٪ ← بعد: " + faNum(rec.afterPct) + "٪ (" + sign + faNum(delta) + "٪ پیشرفت شنیداری ✨)",
            "Before: " + rec.beforePct + "% → After: " + rec.afterPct + "% (" + sign + delta + "% listening gain ✨)"
          )
        : tr(
            "قبل: " + faNum(rec.beforePct) + "٪ ← بعد: " + faNum(rec.afterPct) + "٪ — هر بار گوش دادن گوشت را دقیق‌تر می‌کند.",
            "Before: " + rec.beforePct + "% → After: " + rec.afterPct + "% — every listen sharpens your ear."
          );
      diffHtml = '<div class="mot-ba-diff" id="mot-ba-diff">' + esc(msg) + '</div>';
    } else if (rec.beforePct && !rec.afterPct) {
      diffHtml = '<div class="small muted mot-ba-hint">' + tr(
        "ارزیابی «قبل» ثبت شد (" + faNum(rec.beforePct) + "٪). بعد از تمرین دوباره گوش بده و «بعد» را بزن تا پیشرفتت را ببینی.",
        "Before rating saved (" + rec.beforePct + "%). Listen again after practicing and rate After."
      ) + '</div>';
    }

    return '<div class="card mot-ba-card" ' + (generic ? 'data-mot-generic="1"' : 'id="mot-before-after"') + '>' +
      '<div class="mot-ba-head">' +
        '<div>' +
          '<h3 style="margin:0">🎧 ' + tr("قبل و بعد شنیداری", "Before & After Listening") + '</h3>' +
          '<div class="small muted">' + tr("اول بدون متن گوش بده، بعد از تمرین دوباره بسنج.", "Listen blind first, then compare after practicing.") + '</div>' +
        '</div>' +
        (generic ? '' : '<button type="button" class="btn small-btn ' + (hideScript ? 'pri' : '') + '" data-aef-act="toggle-blind">' +
          (hideScript ? tr("👁️ نمایش متن", "👁️ Show Script") : tr("🙈 گوش دادن بدون متن", "🙈 Hide Script")) +
        '</button>') +
      '</div>' +
      mkRow("before", "۱) قبل از تمرین (چقدر فهمیدی؟)", "1) Before practice (how much did you catch?)", rec.before) +
      mkRow("after", "۲) بعد از تمرین (الان چقدر می‌فهمی؟)", "2) After practice (how much do you catch now?)", rec.after) +
      diffHtml +
    '</div>';
  }

  /* =========================================================================
     2. SHORT END-OF-DAY CELEBRATION (SOUND + VIBRATION TOGGLES)
     ========================================================================= */
  function playGentleChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      const ctx = new AC();
      if (ctx.state === "suspended" && ctx.resume) ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // Calm C-major triad
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.linearRampToValueAtTime(0.07, now + i * 0.09 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.7);
      });
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, 1200);
      return true;
    } catch (e) {
      return false;
    }
  }

  let celebTimer = null;
  function dismissCelebration() {
    if (celebTimer) { clearTimeout(celebTimer); celebTimer = null; }
    const el = document.getElementById("mot-celebrate");
    if (el) el.remove();
  }

  function showDayCelebration(stepsSummary) {
    dismissCelebration();
    const prefs = getPrefs();
    let soundPlayed = false;
    let vibrated = false;

    if (prefs.celebrationSound) {
      soundPlayed = playGentleChime();
    }
    if (prefs.celebrationVibration && typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try { navigator.vibrate([40, 60, 80]); vibrated = true; } catch (e) {}
    }

    const wrap = document.createElement("div");
    wrap.id = "mot-celebrate";
    wrap.className = "mot-celebrate-overlay";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-live", "polite");
    wrap.innerHTML =
      '<div class="mot-celebrate-card">' +
        '<div class="mot-celebrate-ico" aria-hidden="true">✨</div>' +
        '<h2>' + tr("برنامهٔ امروز کامل شد!", "Today's Plan Complete!") + '</h2>' +
        '<p class="small muted">' + tr("قدم‌های واقعی که امروز انجام دادی:", "Real learning steps you completed today:") + '</p>' +
        '<div class="mot-celebrate-steps">' +
          (stepsSummary || [
            tr("✓ مرور", "✓ Review"),
            tr("✓ درس", "✓ Lesson"),
            tr("✓ شنیدن", "✓ Listen"),
            tr("✓ حرف زدن", "✓ Speak")
          ]).map(s => '<span class="mot-cel-chip">' + esc(s) + '</span>').join("") +
        '</div>' +
        '<div class="mot-cel-toggles">' +
          '<label class="mot-toggle-lbl"><input type="checkbox" data-mot-pref="celebrationSound"' + (prefs.celebrationSound ? ' checked' : '') + '> <span>' + tr("صدای جشن", "Celebration sound") + '</span></label>' +
          '<label class="mot-toggle-lbl"><input type="checkbox" data-mot-pref="celebrationVibration"' + (prefs.celebrationVibration ? ' checked' : '') + '> <span>' + tr("لرزش جشن", "Celebration vibration") + '</span></label>' +
        '</div>' +
        '<button type="button" class="btn pri block" data-mot-act="close-celebrate">' + tr("عالی بود", "Done") + '</button>' +
      '</div>';

    document.body.appendChild(wrap);
    // Keep auto-fade gentle (3.5s) and cancel auto-fade if user interacts with toggles
    celebTimer = setTimeout(() => { dismissCelebration(); }, 3500);
    return { soundPlayed, vibrated };
  }

  function maybeCelebrateDay(dailyPlanState) {
    if (!K.P || !dailyPlanState || !dailyPlanState.steps) return false;
    const ids = ["review", "lesson", "listen", "speak"];
    const allDone = ids.every(id => dailyPlanState.steps[id] && dailyPlanState.steps[id].status === "done");
    if (!allDone) return false;
    // 3.7.1: never open on top of the placement prompt (and never mark the day celebrated while blocked).
    if (document.getElementById("placement-modal")) return false;
    const dk = dailyPlanState.date || K.todayKey();
    const m = loadMot();
    if (m.celebratedDates[dk]) return false;
    m.celebratedDates[dk] = true;
    saveMot(m);
    const summary = [
      tr("✓ مرور", "✓ Review"),
      tr("✓ درس", "✓ Lesson"),
      tr("✓ شنیدن", "✓ Listen"),
      tr("✓ حرف زدن", "✓ Speak")
    ];
    showDayCelebration(summary);
    return true;
  }

  function settingsHtml() {
    if (!K.P) return "";
    const prefs = getPrefs();
    return '<div class="card" id="mot-settings-card">' +
      '<h3>✨ ' + tr("انگیزه و جشن پایان روز", "Motivation & End-of-Day Celebration") + '</h3>' +
      '<div class="switch"><span>' + tr("صدای جشن پایان برنامهٔ روز", "End-of-day celebration sound") + '</span>' +
        '<input type="checkbox" id="mot-pref-sound" data-mot-pref="celebrationSound"' + (prefs.celebrationSound ? ' checked' : '') + '>' +
      '</div>' +
      '<div class="switch"><span>' + tr("لرزش جشن پایان برنامهٔ روز", "End-of-day celebration vibration") + '</span>' +
        '<input type="checkbox" id="mot-pref-vib" data-mot-pref="celebrationVibration"' + (prefs.celebrationVibration ? ' checked' : '') + '>' +
      '</div>' +
      '<p class="small muted" style="margin:6px 0 0">' + tr(
        "زنجیرهٔ روزانه به‌طور خودکار در هر هفته ۲ روز استراحت مجاز دارد. ضبط‌های ماهانهٔ صدا فقط روی حافظهٔ همین دستگاه می‌مانند و در فایل پشتیبان متنی قرار نمی‌گیرند.",
        "Your daily streak automatically includes 2 guilt-free rest days each week. Monthly voice recordings stay strictly on this device and are not exported in JSON backups."
      ) + '</p>' +
    '</div>';
  }

  /* =========================================================================
     3. SKILL-UNLOCKED OFFLINE SVG CITY MAP (14 LOCATIONS, Pre-A1..C2)
     ========================================================================= */
  const CITY_PLACES = [
    { id: "plaza",      level: "pre-a1", cefr: "Pre-A1", x: 70,  y: 390, icon: "👋", nameFa: "میدان آشنایی", shortFa: "میدان آشنایی",          nameEn: "Greeting Plaza",     capFa: "معرفی خود، احوالپرسی و شناخت افراد",                  reqFa: "درس اول Pre-A1 یا مکالمهٔ اول",          lessons: ["pre-a1-s1-l1", "pre-a1-s2-l3"], dialogues: ["aef-s-01"] },
    { id: "hotel",      level: "pre-a1", cefr: "Pre-A1", x: 185, y: 375, icon: "🏨", nameFa: "هتل شهر", shortFa: "هتل شهر",               nameEn: "City Hotel",         capFa: "رزرو اتاق هتل، تحویل کلید و پرسیدن امکانات",         reqFa: "درس رزرو هتل یا مکالمهٔ هتل",            lessons: ["pre-a1-s1-l3"], dialogues: ["aef-s-01", "aef-1-01"] },
    { id: "cafe",       level: "pre-a1", cefr: "Pre-A1", x: 292, y: 355, icon: "☕", nameFa: "کافه صبحانه", shortFa: "کافه صبحانه",           nameEn: "Morning Café",       capFa: "سفارش قهوه، چای و میان‌وعده با لحن مؤدبانه",         reqFa: "درس کافه یا مکالمهٔ سفارش قهوه",         lessons: ["pre-a1-s3-l3"], dialogues: ["aef-s-02"] },
    { id: "restaurant", level: "a1",     cefr: "A1",     x: 280, y: 292, icon: "🍽️", nameFa: "رستوران محلی", shortFa: "رستوران محلی",          nameEn: "Local Restaurant",   capFa: "سفارش غذا، پرسیدن مواد اولیه و درخواست صورت‌حساب",   reqFa: "درس رستوران A1 یا مکالمهٔ رستوران",      lessons: ["a1-s3-l3"], dialogues: ["aef-1-05"] },
    { id: "shop",       level: "a1",     cefr: "A1",     x: 170, y: 308, icon: "🛍️", nameFa: "فروشگاه لباس", shortFa: "فروشگاه لباس",          nameEn: "Clothing Shop",      capFa: "پرسیدن سایز، رنگ، قیمت و خرید روزمره",               reqFa: "درس خرید A1 یا مکالمهٔ فروشگاه",         lessons: ["a1-s2-l3"], dialogues: ["aef-1-03"] },
    { id: "station",    level: "a1",     cefr: "A1",     x: 68,  y: 315, icon: "🚉", nameFa: "ایستگاه و مسیر", shortFa: "ایستگاه مسیر",        nameEn: "Transit Station",    capFa: "پرسیدن آدرس دقیق و درک مسیرهای شهری",                reqFa: "درس آدرس A1 یا مکالمهٔ مسیر",            lessons: ["a1-s5-l3"], dialogues: ["aef-1-04", "aef-s-05"] },
    { id: "airport",    level: "a2",     cefr: "A2",     x: 78,  y: 238, icon: "✈️", nameFa: "فرودگاه بین‌المللی", shortFa: "فرودگاه",     nameEn: "Airport",            capFa: "تحویل چمدان، گیت پرواز و گفتگو در سفر",              reqFa: "درس فرودگاه A2 یا مکالمهٔ سفر",          lessons: ["a2-s2-l3"], dialogues: ["aef-2-01"] },
    { id: "clinic",     level: "a2",     cefr: "A2",     x: 195, y: 230, icon: "🩺", nameFa: "مطب و داروخانه", shortFa: "مطب و دارو",        nameEn: "Clinic & Pharmacy",  capFa: "توضیح علائم بیماری و گرفتن دارو از داروخانه",        reqFa: "درس سلامت A2 یا مکالمهٔ مطب",            lessons: ["a2-s4-l3"], dialogues: ["aef-2-04"] },
    { id: "career",     level: "b1",     cefr: "B1",     x: 292, y: 215, icon: "💼", nameFa: "دفتر کاریابی", shortFa: "دفتر کاریابی",          nameEn: "Career Office",      capFa: "مصاحبهٔ شغلی و معرفی تجربه و مهارت‌ها",              reqFa: "درس کار B1 یا مکالمهٔ مصاحبه",           lessons: ["b1-s1-l3"], dialogues: ["aef-3-01"] },
    { id: "housing",    level: "b1",     cefr: "B1",     x: 270, y: 145, icon: "🏠", nameFa: "بنگاه مسکن", shortFa: "بنگاه مسکن",            nameEn: "Housing Office",     capFa: "اجارهٔ خانه، بررسی شرایط قرارداد و همسایه‌ها",       reqFa: "درس مسکن B1 یا مکالمهٔ اجاره",           lessons: ["b1-s3-l3"], dialogues: ["aef-3-03"] },
    { id: "business",   level: "b2",     cefr: "B2",     x: 162, y: 155, icon: "🏛️", nameFa: "مرکز مذاکره", shortFa: "مرکز مذاکره",           nameEn: "Business Center",    capFa: "مذاکرهٔ حرفه‌ای، ارائهٔ ایده و حل سوءتفاهم",         reqFa: "درس مذاکره B2 یا مکالمهٔ کاری B2",       lessons: ["b2-s1-l3"], dialogues: ["aef-4-01"] },
    { id: "civic",      level: "b2",     cefr: "B2",     x: 68,  y: 152, icon: "🛂", nameFa: "ادارهٔ مهاجرت و شهر", shortFa: "ادارهٔ مهاجرت",    nameEn: "Civic & Visa Desk",  capFa: "کارهای اداری، پیگیری مدارک و گفتگوهای رسمی",         reqFa: "درس اداری B2 یا مکالمهٔ رسمی B2",        lessons: ["b2-s4-l3"], dialogues: ["aef-4-04"] },
    { id: "university", level: "c1",     cefr: "C1",     x: 118, y: 78,  icon: "🎓", nameFa: "دانشگاه و همایش", shortFa: "دانشگاه",       nameEn: "University Forum",   capFa: "اقناع در جلسات، استدلال دقیق و درک کنایه",           reqFa: "درس C1 یا مکالمهٔ سطح C1",               lessons: ["c1-s1-l3"], dialogues: ["aef-5-01"] },
    { id: "gallery",    level: "c2",     cefr: "C2",     x: 252, y: 68,  icon: "🎨", nameFa: "گالری و مرکز فرهنگ C2", shortFa: "گالری C2", nameEn: "Cultural Gallery C2",capFa: "گفتگوی عمیق هنری، میانجی‌گری و تسلط کامل C2",         reqFa: "درس C2 یا مکالمهٔ سطح C2",               lessons: ["c2-s1-l3"], dialogues: ["aef-6-01"] }
  ];

  let selectedPlaceId = null;

  function loadAefMap() {
    if (!K.P) return {};
    try {
      const raw = localStorage.getItem("lingua_aef_progress_v1:" + K.P.id);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function isPlaceUnlocked(place) {
    if (!K.P) return false;
    const doneLessons = K.P.lessons || {};
    const aef = loadAefMap();
    const lv = K.levelById(place.level);
    if (lv && K.examPassed(lv)) return true;
    if (place.lessons.some(id => doneLessons[id] === true || !!(doneLessons[id] && doneLessons[id].done))) return true;
    if (place.dialogues.some(id => !!(aef[id] && aef[id].completed))) return true;
    return false;
  }

  function renderCityMap() {
    const states = CITY_PLACES.map(pl => ({ place: pl, unlocked: isPlaceUnlocked(pl) }));
    const unlockedCount = states.filter(s => s.unlocked).length;
    if (!selectedPlaceId || !CITY_PLACES.some(p => p.id === selectedPlaceId)) {
      const firstOpen = states.find(s => s.unlocked) || states[0];
      selectedPlaceId = firstOpen.place.id;
    }
    const selState = states.find(s => s.place.id === selectedPlaceId) || states[0];
    const sel = selState.place;

    // Build winding road connecting places in order
    const pathD = CITY_PLACES.map((p, idx) => (idx === 0 ? "M " : "L ") + p.x + " " + p.y).join(" ");

    const nodesSvg = states.map(s => {
      const p = s.place;
      const isSel = p.id === selectedPlaceId;
      const cls = "mot-map-node" + (s.unlocked ? " is-open" : " is-lock") + (isSel ? " is-sel" : "");
      return '<g class="' + cls + '" data-mot-place="' + esc(p.id) + '" role="button" tabindex="0" aria-label="' + esc(isEn() ? p.nameEn : p.nameFa) + '">' +
        (isSel ? '<circle cx="' + p.x + '" cy="' + p.y + '" r="25" class="mot-node-ring"/>' : '') +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="19" class="mot-node-bg"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 6) + '" text-anchor="middle" class="mot-node-ico">' + (s.unlocked ? p.icon : "🔒") + '</text>' +
        '<rect x="' + (p.x - 38) + '" y="' + (p.y + 22) + '" width="76" height="17" rx="8" class="mot-node-pill"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 34) + '" text-anchor="middle" class="mot-node-lbl">' + esc(isEn() ? p.cefr : (p.shortFa || p.nameFa)) + '</text>' +
      '</g>';
    }).join("");

    const svgHtml =
      '<div class="card mot-map-wrap">' +
        '<svg id="mot-city-svg" viewBox="0 0 360 445" class="mot-city-svg" role="img" aria-label="' + tr("نقشهٔ شهر زبان", "Language City Map") + '">' +
          '<defs>' +
            '<linearGradient id="motSky" x1="0" y1="0" x2="0" y2="1">' +
              '<stop offset="0%" stop-color="var(--card2)"/>' +
              '<stop offset="100%" stop-color="var(--bg2)"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect x="0" y="0" width="360" height="445" rx="18" fill="url(#motSky)"/>' +
          // Subtle river & park shapes (fully offline)
          '<path d="M 0 268 Q 95 250 185 274 T 360 262 L 360 282 Q 265 294 185 292 T 0 286 Z" class="mot-map-river"/>' +
          '<ellipse cx="145" cy="115" rx="46" ry="24" class="mot-map-park"/>' +
          '<ellipse cx="295" cy="395" rx="44" ry="22" class="mot-map-park"/>' +
          '<path d="' + pathD + '" fill="none" class="mot-map-road"/>' +
          nodesSvg +
        '</svg>' +
      '</div>';

    const detailHtml =
      '<div class="card mot-city-detail" id="mot-city-detail">' +
        '<div class="mot-city-detail-head">' +
          '<div class="mot-city-ico">' + (selState.unlocked ? sel.icon : "🔒") + '</div>' +
          '<div style="flex:1">' +
            '<div class="row" style="gap:6px"><span class="tag">' + esc(sel.cefr) + '</span>' +
              (selState.unlocked
                ? '<span class="hp-pill-ok">✓ ' + tr("باز شده", "Unlocked") + '</span>'
                : '<span class="hp-count-pill">' + tr("قفل است", "Locked") + '</span>') +
            '</div>' +
            '<h3 style="margin:4px 0 2px">' + esc(isEn() ? sel.nameEn : sel.nameFa) + '</h3>' +
            '<div class="small muted">' + esc(sel.capFa) + '</div>' +
          '</div>' +
        '</div>' +
        (selState.unlocked
          ? '<div class="row" style="margin-top:10px">' +
              (sel.lessons[0] ? '<button type="button" class="btn pri" style="flex:1" data-mot-open-lesson="' + esc(sel.lessons[0]) + '">' + tr("مرور درس این مکان", "Review Lesson") + '</button>' : '') +
              (sel.dialogues[0] ? '<button type="button" class="btn" style="flex:1" data-mot-open-dlg="' + esc(sel.dialogues[0]) + '">' + tr("تمرین مکالمه", "Practice Dialogue") + '</button>' : '') +
            '</div>'
          : '<div class="small" style="margin-top:10px">' + tr("برای باز شدن این مکان:", "To unlock this place:") + ' <b>' + esc(sel.reqFa) + '</b></div>' +
            '<div class="row" style="margin-top:10px">' +
              (sel.lessons[0] ? '<button type="button" class="btn pri" style="flex:1" data-mot-open-lesson="' + esc(sel.lessons[0]) + '">' + tr("رفتن به درس", "Start Lesson") + '</button>' : '') +
              (sel.dialogues[0] ? '<button type="button" class="btn" style="flex:1" data-mot-open-dlg="' + esc(sel.dialogues[0]) + '">' + tr("رفتن به مکالمه", "Open Dialogue") + '</button>' : '') +
            '</div>') +
      '</div>';

    K.render(
      K.topBar(tr("نقشهٔ شهر", "City Map"), "practice") +
      '<div class="hero" id="mot-city-hero">' +
        '<h1>🗺️ ' + tr("نقشهٔ شهر زبان", "Language City Map") + '</h1>' +
        '<p>' + tr("با قبولی در هر مهارت واقعی، مکان تازه‌ای در شهر باز می‌شود.", "Each real-world skill you complete unlocks a new place in the city.") + '</p>' +
        '<div class="small" style="margin-top:6px">' + tr("مکان‌های بازشده:", "Places unlocked:") + ' <b>' + faNum(unlockedCount) + ' ' + tr("از", "of") + ' ' + faNum(CITY_PLACES.length) + '</b></div>' +
      '</div>' +
      svgHtml +
      detailHtml +
      K.navBar("practice")
    );
  }

  /* =========================================================================
     4. GRADED SERIAL STORY (14 CHAPTERS, 2 PER LEVEL Pre-A1..C2)
     ========================================================================= */
  const STORY_CHAPTERS = [
    // Pre-A1
    {
      id: "st-01", num: 1, level: "pre-a1", cefr: "Pre-A1",
      titleFa: "فرود در شهر تازه", titleEn: "Arrival in a New City",
      paragraphs: [
        { en: "Hello! My name is Sara. I am an artist from Iran. Today I am in a new city.", fa: "سلام! اسم من ساراست. من یک هنرمند از ایران هستم. امروز در یک شهر تازه هستم." },
        { en: "The airport is big and bright. A friendly driver says, 'Welcome! Where is your hotel?' I smile and say, 'Blue Street Hotel, please.'", fa: "فرودگاه بزرگ و روشن است. یک رانندهٔ مهربان می‌گوید: «خوش آمدی! هتلت کجاست؟» لبخند می‌زنم و می‌گویم: «هتل خیابان آبی، لطفاً.»" }
      ],
      vocab: [
        { en: "artist", fa: "هنرمند" },
        { en: "bright", fa: "روشن" },
        { en: "friendly", fa: "مهربان، صمیمی" },
        { en: "welcome", fa: "خوش آمدی" }
      ],
      quiz: [
        { qFa: "شغل سارا چیست؟", opts: ["پزشک", "هنرمند", "راننده"], ans: 1 },
        { qFa: "سارا کجا می‌رود؟", opts: ["هتل خیابان آبی", "ایستگاه قطار", "دانشگاه"], ans: 0 }
      ]
    },
    {
      id: "st-02", num: 2, level: "pre-a1", cefr: "Pre-A1",
      titleFa: "اولین قهوهٔ صبح", titleEn: "First Morning Coffee",
      paragraphs: [
        { en: "It is eight o'clock in the morning. Sara walks into a small cafe near her hotel. The smell of fresh coffee is warm and nice.", fa: "ساعت هشت صبح است. سارا وارد یک کافهٔ کوچک نزدیک هتلش می‌شود. بوی قهوهٔ تازه گرم و دلپذیر است." },
        { en: "'One black coffee and a cheese sandwich, please,' she says. The barista smiles. 'Here you are. Have a good day!'", fa: "او می‌گوید: «یک قهوهٔ سیاه و یک ساندویچ پنیر، لطفاً.» باریستا لبخند می‌زند: «بفرمایید. روز خوبی داشته باشید!»" }
      ],
      vocab: [
        { en: "near", fa: "نزدیک" },
        { en: "fresh", fa: "تازه" },
        { en: "Here you are", fa: "بفرمایید" },
        { en: "Have a good day", fa: "روز خوبی داشته باشید" }
      ],
      quiz: [
        { qFa: "سارا چه ساعتی به کافه می‌رود؟", opts: ["هشت صبح", "ده شب", "دو بعدازظهر"], ans: 0 },
        { qFa: "سارا چه چیزی سفارش می‌دهد؟", opts: ["چای و کیک", "قهوهٔ سیاه و ساندویچ پنیر", "آب پرتقال"], ans: 1 }
      ]
    },
    // A1
    {
      id: "st-03", num: 3, level: "a1", cefr: "A1",
      titleFa: "اتاقی با نور آفتاب", titleEn: "A Room with Sunlight",
      paragraphs: [
        { en: "On Tuesday, Sara visits a small apartment on the second floor. It has a big window, a wooden desk, and lots of morning light.", fa: "روز سه‌شنبه، سارا یک آپارتمان کوچک در طبقهٔ دوم را می‌بیند. یک پنجرهٔ بزرگ، میز چوبی و نور صبح فراوان دارد." },
        { en: "The landlady shows her the kitchen and the balcony. Sara says, 'This room is quiet and bright. I can paint here every morning.'", fa: "صاحب‌خانه آشپزخانه و بالکن را به او نشان می‌دهد. سارا می‌گوید: «این اتاق آرام و روشن است. می‌توانم هر صبح اینجا نقاشی بکشم.»" }
      ],
      vocab: [
        { en: "second floor", fa: "طبقهٔ دوم" },
        { en: "wooden desk", fa: "میز چوبی" },
        { en: "landlady", fa: "صاحب‌خانه (خانم)" },
        { en: "quiet", fa: "آرام، ساکت" }
      ],
      quiz: [
        { qFa: "آپارتمان در کدام طبقه است؟", opts: ["طبقهٔ اول", "طبقهٔ دوم", "طبقهٔ پنجم"], ans: 1 },
        { qFa: "سارا چرا این اتاق را دوست دارد؟", opts: ["آرام و روشن است", "خیلی بزرگ است", "کنار فرودگاه است"], ans: 0 }
      ]
    },
    {
      id: "st-04", num: 4, level: "a1", cefr: "A1",
      titleFa: "خرید در محلهٔ تازه", titleEn: "Shopping in the New Neighborhood",
      paragraphs: [
        { en: "Sara needs brushes, paper, and groceries. First, she goes to a local market and buys apples, bread, and herbal tea.", fa: "سارا به قلم‌مو، کاغذ و خواربار نیاز دارد. اول به بازار محلی می‌رود و سیب، نان و دمنوش می‌خرد." },
        { en: "Next, she finds a tiny art shop on the corner. The shopkeeper asks, 'Are you a student?' Sara answers, 'No, I am a graphic designer and painter.'", fa: "بعد، یک فروشگاه کوچک لوازم هنری سر نبش پیدا می‌کند. فروشنده می‌پرسد: «دانشجو هستید؟» سارا پاسخ می‌دهد: «نه، طراح گرافیک و نقاش هستم.»" }
      ],
      vocab: [
        { en: "groceries", fa: "خواربار" },
        { en: "on the corner", fa: "سر نبش" },
        { en: "shopkeeper", fa: "فروشنده، مغازه‌دار" },
        { en: "brushes", fa: "قلم‌موها" }
      ],
      quiz: [
        { qFa: "فروشگاه لوازم هنری کجاست؟", opts: ["داخل هتل", "سر نبش", "کنار دریا"], ans: 1 },
        { qFa: "سارا از بازار محلی چه می‌خرد؟", opts: ["سیب، نان و دمنوش", "کفش و لباس", "کتاب و دفتر"], ans: 0 }
      ]
    },
    // A2
    {
      id: "st-05", num: 5, level: "a2", cefr: "A2",
      titleFa: "گم شدن در راه گالری", titleEn: "Finding the Way to the Gallery",
      paragraphs: [
        { en: "On Friday afternoon, Sara takes the bus to visit an art gallery downtown. Unfortunately, she gets off two stops too early and it starts to rain.", fa: "عصر جمعه، سارا سوار اتوبوس می‌شود تا از یک گالری هنری در مرکز شهر دیدن کند. متأسفانه دو ایستگاه زودتر پیاده می‌شود و باران شروع می‌شود." },
        { en: "She asks a bookstore owner for directions. 'Go straight for two blocks, then turn left past the library,' he explains. Ten minutes later, Sara arrives dry and smiling.", fa: "او از صاحب یک کتاب‌فروشی آدرس می‌پرسد. او توضیح می‌دهد: «دو خیابان مستقیم برو، بعد از کتابخانه بپیچ به چپ.» ده دقیقه بعد، سارا خشک و خندان می‌رسد." }
      ],
      vocab: [
        { en: "get off", fa: "پیاده شدن (از اتوبوس/قطار)" },
        { en: "unfortunately", fa: "متأسفانه" },
        { en: "go straight", fa: "مستقیم برو" },
        { en: "past the library", fa: "بعد از کتابخانه" }
      ],
      quiz: [
        { qFa: "چه اتفاقی برای سارا در اتوبوس افتاد؟", opts: ["بلیطش را گم کرد", "دو ایستگاه زودتر پیاده شد", "خوابش برد"], ans: 1 },
        { qFa: "سارا از چه کسی آدرس پرسید؟", opts: ["صاحب کتاب‌فروشی", "رانندهٔ تاکسی", "پلیس"], ans: 0 }
      ]
    },
    {
      id: "st-06", num: 6, level: "a2", cefr: "A2",
      titleFa: "دیدار با صاحب کارگاه", titleEn: "Meeting the Studio Owner",
      paragraphs: [
        { en: "Inside the gallery, Sara meets Daniel, who runs a shared studio nearby. She shows him five sketches on her phone.", fa: "داخل گالری، سارا با دنیل آشنا می‌شود که یک کارگاه اشتراکی در همان نزدیکی اداره می‌کند. او پنج طرح روی گوشی‌اش به دنیل نشان می‌دهد." },
        { en: "Daniel looks closely at her line work. 'Your style has a lot of warmth,' he says. 'Come by on Monday and I will introduce you to our team.'", fa: "دنیل با دقت به خط‌کشی‌های او نگاه می‌کند و می‌گوید: «سبکت گرمای زیادی دارد. دوشنبه سر بزن تا تو را به تیممان معرفی کنم.»" }
      ],
      vocab: [
        { en: "shared studio", fa: "کارگاه اشتراکی" },
        { en: "sketches", fa: "طرح‌های اولیه" },
        { en: "warmth", fa: "گرما، صمیمیت" },
        { en: "come by", fa: "سر زدن" }
      ],
      quiz: [
        { qFa: "سارا چه چیزی به دنیل نشان داد؟", opts: ["پنج طرح روی گوشی‌اش", "رزومهٔ چاپی", "یک تابلوی بزرگ"], ans: 0 },
        { qFa: "دنیل از او خواست چه روزی سر بزند؟", opts: ["شنبه", "دوشنبه", "چهارشنبه"], ans: 1 }
      ]
    },
    // B1
    {
      id: "st-07", num: 7, level: "b1", cefr: "B1",
      titleFa: "اولین سفارش طراحی", titleEn: "The First Design Commission",
      paragraphs: [
        { en: "A week later, Daniel recommends Sara to a local coffee roaster who needs packaging for a new blend. It is her very first paid project in the city.", fa: "یک هفته بعد، دنیل سارا را به یک برشته‌کاری قهوهٔ محلی معرفی می‌کند که برای ترکیب جدیدش بسته‌بندی می‌خواهد. این اولین پروژهٔ درآمدزای او در این شهر است." },
        { en: "Sara prepares three concepts that combine clean modern typography with delicate Persian geometric motifs. When she presents them, the owner immediately chooses the second design.", fa: "سارا سه ایده آماده می‌کند که تایپوگرافی مدرن و تمیز را با نقش‌های ظریف هندسی ایرانی ترکیب می‌کند. وقتی آن‌ها را ارائه می‌دهد، صاحب کار فوراً طرح دوم را انتخاب می‌کند." }
      ],
      vocab: [
        { en: "recommend", fa: "معرفی/توصیه کردن" },
        { en: "packaging", fa: "بسته‌بندی" },
        { en: "combine", fa: "ترکیب کردن" },
        { en: "immediately", fa: "فوراً، بلافاصله" }
      ],
      quiz: [
        { qFa: "اولین پروژهٔ پولی سارا چه بود؟", opts: ["طراحی وب‌سایت", "طراحی بسته‌بندی قهوه", "عکاسی عروسی"], ans: 1 },
        { qFa: "صاحب کار کدام طرح را انتخاب کرد؟", opts: ["طرح اول", "طرح دوم", "طرح سوم"], ans: 1 }
      ]
    },
    {
      id: "st-08", num: 8, level: "b1", cefr: "B1",
      titleFa: "گفتگو با مشتری سخت‌گیر", titleEn: "Talking with a Careful Client",
      paragraphs: [
        { en: "Before printing, the client asks for several changes to the colors and asks whether the deadline can move up by three days.", fa: "پیش از چاپ، مشتری چند تغییر در رنگ‌ها می‌خواهد و می‌پرسد آیا می‌شود زمان تحویل را سه روز جلو انداخت." },
        { en: "Instead of panicking, Sara listens carefully and replies calmly: 'I can adjust the palette today, and if we confirm the proof by Thursday, the print shop will still finish on time.'", fa: "سارا به‌جای دستپاچه شدن، با دقت گوش می‌دهد و آرام پاسخ می‌دهد: «امروز پالت رنگ را اصلاح می‌کنم، و اگر تا پنجشنبه نمونه را تأیید کنیم، چاپخانه هنوز به موقع تحویل می‌دهد.»" }
      ],
      vocab: [
        { en: "deadline", fa: "مهلت تحویل" },
        { en: "move up", fa: "جلو انداختن زمان" },
        { en: "adjust", fa: "تنظیم/اصلاح کردن" },
        { en: "on time", fa: "به‌موقع" }
      ],
      quiz: [
        { qFa: "واکنش سارا به درخواست مشتری چه بود؟", opts: ["عصبانی شد", "آرام گوش داد و راه‌حل دقیق داد", "پروژه را لغو کرد"], ans: 1 },
        { qFa: "شرط تمام شدن به‌موقع چاپ چیست؟", opts: ["تأیید نمونه تا پنجشنبه", "تغییر چاپخانه", "حذف رنگ‌ها"], ans: 0 }
      ]
    },
    // B2
    {
      id: "st-09", num: 9, level: "b2", cefr: "B2",
      titleFa: "آماده شدن برای نمایشگاه", titleEn: "Preparing for the Exhibition",
      paragraphs: [
        { en: "Six months into her new life, Sara is invited to exhibit eight framed illustrations in a neighborhood group show. Balancing client deadlines with personal artwork tests her energy, yet she feels deeply alive.", fa: "شش ماه پس از شروع زندگی جدیدش، سارا دعوت می‌شود هشت تصویرسازی قاب‌شده را در یک نمایشگاه گروهی محلی به نمایش بگذارد. ایجاد تعادل بین پروژه‌های مشتریان و کار شخصی انرژی‌اش را می‌سنجد، اما احساس سرزندگی عمیقی دارد." },
        { en: "She writes a concise artist statement explaining how memory, travel, and everyday light shape her compositions. Reading it aloud helps her refine every awkward phrase.", fa: "او یک بیانیهٔ کوتاه هنرمند می‌نویسد و توضیح می‌دهد خاطره، سفر و نور روزمره چگونه ترکیب‌بندی‌هایش را شکل می‌دهند. بلند خواندن آن کمکش می‌کند هر عبارت نامأنوس را صیقل دهد." }
      ],
      vocab: [
        { en: "exhibit", fa: "به نمایش گذاشتن" },
        { en: "concise", fa: "مختصر و مفید" },
        { en: "composition", fa: "ترکیب‌بندی" },
        { en: "refine", fa: "صیقل دادن، بهبود بخشیدن" }
      ],
      quiz: [
        { qFa: "سارا چند اثر برای نمایشگاه آماده می‌کند؟", opts: ["سه اثر", "هشت تصویرسازی قاب‌شده", "بیست مجسمه"], ans: 1 },
        { qFa: "بلند خواندن متن بیانیه چه کمکی به سارا کرد؟", opts: ["عبارت‌های نامأنوس را اصلاح کرد", "طولانی‌تر شد", "تغییری نداد"], ans: 0 }
      ]
    },
    {
      id: "st-10", num: 10, level: "b2", cefr: "B2",
      titleFa: "مذاکره برای اجارهٔ کارگاه", titleEn: "Negotiating the Studio Lease",
      paragraphs: [
        { en: "As her client list grows, Sara negotiates a modest studio corner of her own. The initial lease includes maintenance fees that seem higher than the neighborhood average.", fa: "با بزرگ‌تر شدن فهرست مشتریانش، سارا برای اجارهٔ یک گوشهٔ کارگاهی مستقل مذاکره می‌کند. قرارداد اولیه شامل هزینه‌های نگهداری است که از میانگین محله بالاتر به نظر می‌رسد." },
        { en: "She brings comparable listings, proposes a twelve-month commitment in exchange for a fair monthly cap, and secures an agreement that works for both sides.", fa: "او آگهی‌های مشابه را همراه می‌آورد، تعهد دوازده‌ماهه را در ازای سقف ماهانهٔ منصفانه پیشنهاد می‌دهد و توافقی به دست می‌آورد که برای هر دو طرف سودمند است." }
      ],
      vocab: [
        { en: "lease", fa: "اجاره‌نامه" },
        { en: "maintenance fees", fa: "هزینه‌های نگهداری/شارژ" },
        { en: "comparable", fa: "قابل مقایسه، مشابه" },
        { en: "monthly cap", fa: "سقف هزینهٔ ماهانه" }
      ],
      quiz: [
        { qFa: "سارا برای متقاعد کردن صاحب‌ملک چه مدرکی آورد؟", opts: ["آگهی‌های مشابه محله", "نامهٔ دانشگاه", "عکس نمایشگاه"], ans: 0 },
        { qFa: "سارا در ازای سقف منصفانه چه پیشنهادی داد؟", opts: ["تعهد دوازده‌ماهه", "پرداخت نقدی دو ساله", "تعمیر کل ساختمان"], ans: 0 }
      ]
    },
    // C1
    {
      id: "st-11", num: 11, level: "c1", cefr: "C1",
      titleFa: "شب افتتاحیهٔ گالری", titleEn: "Gallery Opening Night",
      paragraphs: [
        { en: "On opening night, the gallery hums with quiet conversation. A design critic pauses before Sara's triptych and remarks on the understated tension between architectural stillness and organic ink strokes.", fa: "در شب افتتاحیه، گالری پر از زمزمهٔ گفتگوهای آرام است. یک منتقد طراحی روبه‌روی اثر سه‌لته‌ای سارا مکث می‌کند و به کشش ظریف میان سکون معماری و ضربه‌های سیال مرکب اشاره می‌کند." },
        { en: "For the first time, Sara realizes she is no longer translating sentences in her head before speaking; she responds with nuance, humor, and genuine ease.", fa: "برای نخستین بار، سارا متوجه می‌شود دیگر پیش از حرف زدن جمله‌ها را در ذهنش ترجمه نمی‌کند؛ با ظرافت، شوخ‌طبعی و آسودگی واقعی پاسخ می‌دهد." }
      ],
      vocab: [
        { en: "understated", fa: "ظریف، بدون اغراق" },
        { en: "stillness", fa: "سکون، آرامش" },
        { en: "nuance", fa: "ظرافت معنایی" },
        { en: "genuine ease", fa: "آسودگی واقعی" }
      ],
      quiz: [
        { qFa: "سارا در شب افتتاحیه متوجه چه تغییری در زبان انگلیسی‌اش شد؟", opts: ["دیگر پیش از حرف زدن در ذهنش ترجمه نمی‌کرد", "لغت‌ها را فراموش کرد", "فقط فارسی صحبت کرد"], ans: 0 },
        { qFa: "منتقد به چه ویژگی اثر سارا اشاره کرد؟", opts: ["رنگ‌های تند", "کشش ظریف میان سکون معماری و ضربه‌های مرکب", "اندازهٔ کوچک قاب"], ans: 1 }
      ]
    },
    {
      id: "st-12", num: 12, level: "c1", cefr: "C1",
      titleFa: "گفتگو دربارهٔ هنر و مهاجرت", titleEn: "A Conversation on Art and Belonging",
      paragraphs: [
        { en: "Over tea after the show, a fellow immigrant asks Sara whether living between two languages ever feels like losing part of oneself.", fa: "پس از نمایشگاه، هنگام نوشیدن چای، یکی از مهاجران از سارا می‌پرسد آیا زیستن میان دو زبان گاهی شبیه از دست دادن بخشی از خود آدم نیست." },
        { en: "Sara reflects for a moment. 'At first it felt like shrinking,' she says. 'Then I noticed that every new idiom gave me another lens—not replacing where I came from, but widening how I see.'", fa: "سارا لحظه‌ای می‌اندیشد و می‌گوید: «اولش حس کوچک شدن داشت. بعد متوجه شدم هر اصطلاح تازه عدسی جدیدی به من می‌دهد؛ جایگزین ریشه‌ام نمی‌شود، بلکه افق دیدم را وسیع‌تر می‌کند.»" }
      ],
      vocab: [
        { en: "reflect", fa: "تأمل کردن" },
        { en: "shrink", fa: "کوچک شدن، جمع شدن" },
        { en: "lens", fa: "عدسی، زاویهٔ دید" },
        { en: "widen", fa: "وسیع‌تر کردن" }
      ],
      quiz: [
        { qFa: "سارا یادگیری زبان دوم را به چه چیزی تشبیه کرد؟", opts: ["پاک کردن گذشته", "عدسی تازه‌ای که افق دید را وسیع‌تر می‌کند", "یک آزمون سخت"], ans: 1 },
        { qFa: "این گفتگو در چه فضایی انجام شد؟", opts: ["هنگام چای پس از نمایشگاه", "در فرودگاه", "در مصاحبهٔ کاری"], ans: 0 }
      ]
    },
    // C2
    {
      id: "st-13", num: 13, level: "c2", cefr: "C2",
      titleFa: "همکاری بین‌المللی", titleEn: "An International Collaboration",
      paragraphs: [
        { en: "A year later, Sara co-leads a cross-border visual identity project uniting illustrators in Tehran, Lisbon, and Toronto. When subtle disagreements arise over pacing and editorial voice, she mediates without diluting anyone's artistic integrity.", fa: "یک سال بعد، سارا هم‌سرپرستی یک پروژهٔ هویت بصری بین‌المللی را بر عهده می‌گیرد که تصویرگران تهران، لیسبون و تورنتو را به هم پیوند می‌دهد. وقتی اختلاف‌نظرهای ظریفی دربارهٔ ریتم کار و لحن بصری پیش می‌آید، او بی‌آنکه اصالت هنری کسی را کمرنگ کند، میانجی‌گری می‌کند." },
        { en: "Her capacity to read between the lines—catching polite hesitation as readily as explicit objections—turns a fragmented briefing into a remarkably cohesive campaign.", fa: "توانایی او در خواندن لایه‌های پنهان کلام—تشخیص تردیدهای مؤدبانه به‌اندازهٔ مخالفت‌های صریح—یک جلسهٔ پراکنده را به کارزاری چشمگیر و یکپارچه تبدیل می‌کند." }
      ],
      vocab: [
        { en: "dilute", fa: "رقیق/کمرنگ کردن" },
        { en: "artistic integrity", fa: "اصالت هنری" },
        { en: "read between the lines", fa: "درک معنای پنهان کلام" },
        { en: "cohesive", fa: "منسجم، یکپارچه" }
      ],
      quiz: [
        { qFa: "نقش سارا هنگام بروز اختلاف‌نظر در تیم بین‌المللی چه بود؟", opts: ["میانجی‌گری با حفظ اصالت هنری همه", "کناره‌گیری از پروژه", "تحمیل نظر خودش"], ans: 0 },
        { qFa: "«read between the lines» در متن به چه معناست؟", opts: ["سریع خواندن", "تشخیص معانی و تردیدهای پنهان کلام", "نوشتن بین خطوط"], ans: 1 }
      ]
    },
    {
      id: "st-14", num: 14, level: "c2", cefr: "C2",
      titleFa: "خانه‌ای در دو زبان", titleEn: "Home in Two Languages",
      paragraphs: [
        { en: "One crisp autumn morning, Sara returns to the very cafe where she once rehearsed a five-word coffee order. Now she sketches freely while mentoring a newly arrived designer who sits nervously across the table.", fa: "یک صبح خنک پاییزی، سارا به همان کافه‌ای برمی‌گردد که روزگاری سفارش پنج‌کلمه‌ای قهوه‌اش را در آن تمرین می‌کرد. حالا آزادانه طرح می‌زند و هم‌زمان به طراح تازه‌واردی که مضطرب روبه‌رویش نشسته راهنمایی می‌دهد." },
        { en: "'Fluency isn't the absence of an accent,' Sara tells him gently. 'It is the quiet confidence that your voice belongs in the room—and every small conversation builds that bridge.'", fa: "سارا با آرامش به او می‌گوید: «تسلط به زبان یعنی نداشتن لهجه نیست؛ یعنی آن اطمینان آرام که صدایت در این جمع جا دارد—و هر گفتگوی کوچک این پل را می‌سازد.»" }
      ],
      vocab: [
        { en: "rehearse", fa: "تمرین کردن پیشاپیش" },
        { en: "mentor", fa: "راهنمایی و مربی‌گری کردن" },
        { en: "absence", fa: "نبود، فقدان" },
        { en: "quiet confidence", fa: "اطمینان آرام و درونی" }
      ],
      quiz: [
        { qFa: "از نگاه سارا، تسلط واقعی به زبان چیست؟", opts: ["نداشتن هیچ لهجه‌ای", "اطمینان آرام از اینکه صدایت در جمع جا دارد", "حفظ کردن دیکشنری"], ans: 1 },
        { qFa: "سارا در کافه با چه کسی صحبت می‌کند؟", opts: ["یک طراح تازه‌وارد", "رانندهٔ فرودگاه", "صاحب‌خانه"], ans: 0 }
      ]
    }
  ];

  const storyState = {
    filterLevel: "all",
    activeId: null,
    showFa: true,
    playing: false,
    playSeq: 0,
    answers: {} // { [qi]: pickedIndex }
  };

  function stopStoryAudio() {
    storyState.playSeq++;
    storyState.playing = false;
    try { K.Audio.stop(); } catch (e) {}
  }

  function playStoryChapter(ch) {
    stopStoryAudio();
    const mySeq = ++storyState.playSeq;
    storyState.playing = true;
    renderSerialStory();
    let idx = 0;
    const accent = (K.P && K.P.settings && K.P.settings.accent) || "us";
    function next() {
      if (mySeq !== storyState.playSeq) return;
      if (idx >= ch.paragraphs.length) {
        storyState.playing = false;
        renderSerialStory();
        return;
      }
      const text = ch.paragraphs[idx++].en;
      K.Audio.speak(text, accent, false, { gender: "female" }, () => {
        if (mySeq === storyState.playSeq) next();
      });
    }
    next();
  }

  function renderSerialStory() {
    const mot = loadMot();
    const doneMap = mot.storyDone || {};
    const doneCount = Object.keys(doneMap).length;

    if (storyState.activeId) {
      const ch = STORY_CHAPTERS.find(c => c.id === storyState.activeId);
      if (ch) {
        const isDone = !!doneMap[ch.id];
        const chIdx = STORY_CHAPTERS.findIndex(c => c.id === ch.id);
        const nextCh = STORY_CHAPTERS[chIdx + 1] || null;
        const parasHtml = ch.paragraphs.map(p =>
          '<div class="mot-story-para">' +
            '<div class="en" dir="ltr">' + esc(p.en) + '</div>' +
            (storyState.showFa ? '<div class="small muted mot-story-fa">' + esc(p.fa) + '</div>' : '') +
          '</div>'
        ).join("");

        const vocabHtml = '<div class="card"><h3>📌 ' + tr("واژگان کلیدی این فصل", "Key Vocabulary") + '</h3><div class="mot-vocab-grid">' +
          ch.vocab.map(v => '<div class="mot-vocab-chip"><b class="en" dir="ltr">' + esc(v.en) + '</b><span class="small muted">' + esc(v.fa) + '</span></div>').join("") +
        '</div></div>';

        const quizHtml = '<div class="card" id="mot-story-quiz"><h3>📝 ' + tr("درک مطلب کوتاه", "Quick Check") + '</h3>' +
          ch.quiz.map((q, qi) => {
            const picked = storyState.answers[ch.id + ":" + qi];
            const opts = q.opts.map((o, oi) => {
              let cls = "btn mot-q-opt";
              if (picked != null) {
                if (oi === q.ans) cls += " ok";
                else if (oi === picked) cls += " bad";
              }
              return '<button type="button" class="' + cls + '" data-mot-sq="' + qi + '" data-mot-so="' + oi + '">' + esc(o) + '</button>';
            }).join("");
            const fb = picked != null
              ? '<div class="small ' + (picked === q.ans ? 'mot-fb-ok' : 'muted') + '" style="margin-top:6px">' +
                  (picked === q.ans ? tr("✓ درست بود!", "✓ Spot on!") : tr("پاسخ درست: " + q.opts[q.ans] + " — بار بعد دقیق‌تر می‌بینی.", "Correct answer: " + q.opts[q.ans])) +
                '</div>'
              : '';
            return '<div class="mot-q-block"><div class="small"><b>' + faNum(qi + 1) + '.</b> ' + esc(q.qFa) + '</div><div class="mot-q-opts">' + opts + '</div>' + fb + '</div>';
          }).join("") +
        '</div>';

        K.render(
          K.topBar(tr("فصل " + faNum(ch.num), "Chapter " + ch.num), "serial-story-list") +
          '<div class="card mot-story-head" id="mot-story-reader">' +
            '<div class="row" style="justify-content:space-between">' +
              '<span class="tag">' + esc(ch.cefr) + '</span>' +
              (isDone ? '<span class="hp-pill-ok">✓ ' + tr("خوانده شد", "Completed") + '</span>' : '<span class="small muted">' + tr("فصل " + faNum(ch.num) + " از ۱۴", "Chapter " + ch.num + " of 14") + '</span>') +
            '</div>' +
            '<h2 style="margin:6px 0 2px">' + esc(isEn() ? ch.titleEn : ch.titleFa) + '</h2>' +
            '<div class="en small muted" dir="ltr">' + esc(isEn() ? ch.titleFa : ch.titleEn) + '</div>' +
            '<div class="row" style="margin-top:10px">' +
              (storyState.playing
                ? '<button type="button" class="btn pri" data-mot-act="story-stop">⏹ ' + tr("توقف خوانش", "Stop Audio") + '</button>'
                : '<button type="button" class="btn pri" data-mot-act="story-play">🔊 ' + tr("شنیدن فصل", "Listen to Chapter") + '</button>') +
              '<button type="button" class="btn" data-mot-act="story-toggle-fa">' +
                (storyState.showFa ? tr("🙈 مخفی ترجمه", "🙈 Hide Persian") : tr("👁️ نمایش ترجمه", "👁️ Show Persian")) +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="card">' + parasHtml + '</div>' +
          vocabHtml +
          quizHtml +
          '<div class="card"><div class="row">' +
            '<button type="button" class="btn ' + (isDone ? '' : 'pri') + '" style="flex:1" data-mot-act="story-complete">' +
              (isDone ? '✓ ' + tr("فصل تکمیل شده", "Chapter Completed") : '✓ ' + tr("ثبت پایان فصل", "Mark Chapter Done")) +
            '</button>' +
            (nextCh ? '<button type="button" class="btn" data-mot-open-ch="' + esc(nextCh.id) + '">' + tr("فصل بعدی ←", "Next Chapter →") + '</button>' : '') +
          '</div></div>' +
          K.navBar("practice")
        );
        return;
      }
    }

    // Chapter list hub
    const levels = ["all", "pre-a1", "a1", "a2", "b1", "b2", "c1", "c2"];
    const filterHtml = '<div class="aef-book-tabs">' +
      levels.map(lv => {
        const lbl = lv === "all" ? tr("همه (۱۴)", "All (14)") : lv.toUpperCase();
        return '<button type="button" class="aef-btab ' + (storyState.filterLevel === lv ? 'on' : '') + '" data-mot-sfilter="' + lv + '">' + esc(lbl) + '</button>';
      }).join("") +
    '</div>';

    const list = STORY_CHAPTERS.filter(c => storyState.filterLevel === "all" || c.level === storyState.filterLevel);
    const cardsHtml = list.map(ch => {
      const done = !!doneMap[ch.id];
      return '<button type="button" class="card mot-story-item' + (done ? ' is-done' : '') + '" data-mot-open-ch="' + esc(ch.id) + '">' +
        '<div class="row" style="justify-content:space-between;width:100%">' +
          '<span class="tag">' + esc(ch.cefr) + ' · ' + tr("فصل " + faNum(ch.num), "Ch " + ch.num) + '</span>' +
          (done ? '<span class="hp-pill-ok">✓ ' + tr("تکمیل", "Done") + '</span>' : '<span class="small muted">📖</span>') +
        '</div>' +
        '<div class="mot-story-item-title">' + esc(isEn() ? ch.titleEn : ch.titleFa) + '</div>' +
        '<div class="en small muted" dir="ltr">' + esc(isEn() ? ch.titleFa : ch.titleEn) + '</div>' +
      '</button>';
    }).join("");

    K.render(
      K.topBar(tr("داستان دنباله‌دار", "Serial Story"), "practice") +
      '<div class="hero" id="mot-story-hub">' +
        '<h1>📚 ' + tr("سفر سارا — داستان دنباله‌دار", "Sara's Journey — Serial Story") + '</h1>' +
        '<p>' + tr("۱۴ فصل پیوسته از Pre-A1 تا C2؛ با صوت آفلاین، ترجمهٔ اختیاری و درک مطلب آرام.", "14 graded chapters from Pre-A1 to C2 with offline audio, toggleable translation & calm checks.") + '</p>' +
        '<div class="small" style="margin-top:6px">' + tr("پیشرفت داستان:", "Story progress:") + ' <b>' + faNum(doneCount) + ' ' + tr("از", "of") + ' ' + faNum(STORY_CHAPTERS.length) + '</b></div>' +
      '</div>' +
      filterHtml +
      cardsHtml +
      K.navBar("practice")
    );
  }

  /* =========================================================================
     5. STRICTLY ON-DEVICE MONTHLY VOICE RECORDING (INDEXEDDB ONLY)
     ========================================================================= */
  const MONTHLY_PROMPTS = {
    "pre-a1": { fa: "در ۳۰ تا ۶۰ ثانیه خودت، نامت، شهرت و دو چیزی که دوست داری را به انگلیسی بگو.", en: "In 30–60s, introduce yourself, your city, and two things you like." },
    "a1":     { fa: "در ۳۰ تا ۶۰ ثانیه دربارهٔ یک روز عادی زندگی‌ات از صبح تا شب به انگلیسی صحبت کن.", en: "Describe a typical day in your life from morning to night (30–60s)." },
    "a2":     { fa: "در ۳۰ تا ۶۰ ثانیه دربارهٔ یک سفر یا خاطره‌ای که دوست داری به انگلیسی بگو.", en: "Talk for 30–60s about a trip or a favorite memory." },
    "b1":     { fa: "در ۳۰ تا ۶۰ ثانیه دربارهٔ هدفت برای سال آینده و کاری که دوست داری انجام بدهی بگو.", en: "Talk about your goal for next year and what you hope to build (30–60s)." },
    "b2":     { fa: "در ۳۰ تا ۶۰ ثانیه یک چالش حرفه‌ای یا شخصی که حل کردی را توضیح بده.", en: "Explain a real challenge you solved and what you learned (30–60s)." },
    "c1":     { fa: "در ۳۰ تا ۶۰ ثانیه دربارهٔ نقشی که هنر، کار یا زبان در دیدگاه تو دارد صحبت کن.", en: "Reflect on how your craft or language has shaped your perspective (30–60s)." },
    "c2":     { fa: "در ۳۰ تا ۶۰ ثانیه یک دیدگاه ظریف دربارهٔ تعادل میان سنت و زندگی مدرن بیان کن.", en: "Share a nuanced reflection on balancing tradition and modern life (30–60s)." }
  };

  let vjDbPromise = null;
  function openVjDb() {
    if (vjDbPromise) return vjDbPromise;
    vjDbPromise = new Promise((res, rej) => {
      try {
        const req = indexedDB.open(VJ_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(VJ_STORE)) {
            db.createObjectStore(VJ_STORE, { keyPath: "id" });
          }
        };
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      } catch (e) { rej(e); }
    });
    return vjDbPromise;
  }

  async function vjAdd(rec) {
    const db = await openVjDb();
    return new Promise((res, rej) => {
      const tx = db.transaction(VJ_STORE, "readwrite");
      tx.objectStore(VJ_STORE).put(rec);
      tx.oncomplete = () => res(rec);
      tx.onerror = () => rej(tx.error);
      tx.onabort = () => rej(tx.error);
    });
  }

  async function vjList(profileId) {
    const db = await openVjDb();
    return new Promise((res, rej) => {
      const tx = db.transaction(VJ_STORE, "readonly");
      const req = tx.objectStore(VJ_STORE).getAll();
      req.onsuccess = () => {
        const all = (req.result || []).filter(r => r && r.profileId === profileId);
        all.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        res(all);
      };
      req.onerror = () => rej(req.error);
    });
  }

  async function vjDelete(id) {
    const db = await openVjDb();
    return new Promise((res, rej) => {
      const tx = db.transaction(VJ_STORE, "readwrite");
      tx.objectStore(VJ_STORE).delete(id);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }

  const vjState = {
    recording: false,
    starting: false,
    recorder: null,
    stream: null,
    nativeRecKey: null,
    nativeMeta: null,
    chunks: [],
    startedAt: 0,
    elapsedSec: 0,
    timer: null,
    errorMsg: "",
    objectUrls: []
  };

  function cleanupVjUrls() {
    vjState.objectUrls.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} });
    vjState.objectUrls = [];
  }

  const VJ_MIME_CANDIDATES = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4;codecs=mp4a.40.2",
    "audio/mp4",
    "audio/ogg;codecs=opus"
  ];

  function pickSupportedMimeType() {
    try {
      if (typeof window === "undefined" || !window.MediaRecorder || typeof window.MediaRecorder.isTypeSupported !== "function") return "";
      for (let i = 0; i < VJ_MIME_CANDIDATES.length; i++) {
        if (window.MediaRecorder.isTypeSupported(VJ_MIME_CANDIDATES[i])) return VJ_MIME_CANDIDATES[i];
      }
    } catch (e) {}
    return "";
  }

  function dataUrlToBlob(dataUrl) {
    if (!dataUrl || typeof dataUrl !== "string") return null;
    const comma = dataUrl.indexOf(",");
    if (comma < 0) return null;
    const header = dataUrl.slice(0, comma);
    const b64 = dataUrl.slice(comma + 1);
    const m = header.match(/data:([^;]+)/i);
    const mime = (m && m[1]) || "audio/mp4";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function describeVjMicError(errOrCode) {
    const code = typeof errOrCode === "string"
      ? errOrCode
      : String((errOrCode && (errOrCode.name || errOrCode.code || errOrCode.message)) || "");
    if (code === "no_media_devices") {
      return tr(
        "این مرورگر یا محیط از دسترسی به میکروفون (mediaDevices) پشتیبانی نمی‌کند. می‌توانی صدای خودت را با اپ ضبط گوشی ذخیره کنی.",
        "This browser or environment does not support microphone access (mediaDevices)."
      );
    }
    if (code === "no_recorder") {
      return tr(
        "این مرورگر از ضبط صدا (MediaRecorder) پشتیبانی نمی‌کند. می‌توانی صدای خودت را با اپ ضبط گوشی ذخیره کنی.",
        "This browser does not support audio recording (MediaRecorder)."
      );
    }
    if (/NotAllowedError|PermissionDeniedError|SecurityError|no_permission/i.test(code)) {
      return tr(
        "اجازهٔ دسترسی به میکروفون داده نشد. از تنظیمات برنامه، مجوز میکروفون را فعال کن.",
        "Microphone permission was denied. Please enable microphone access in app settings."
      );
    }
    if (/NotFoundError|DevicesNotFoundError|NotReadableError|TrackStartError|AbortError/i.test(code)) {
      return tr(
        "میکروفون روی دستگاه پیدا نشد یا در حال استفاده توسط برنامهٔ دیگری است.",
        "No microphone was found or it is currently in use by another app."
      );
    }
    if (/NotSupportedError|codec_unsupported|recorder_start_failed|record_failed/i.test(code)) {
      return tr(
        "فرمت ضبط صدا در این دستگاه پشتیبانی نشد یا ضبط شروع نشد.",
        "Audio recording format is not supported on this device or could not start."
      );
    }
    return tr(
      "ضبط صدا انجام نشد. مطمئن شو مجوز میکروفون فعال است و برنامهٔ دیگری از میکروفون استفاده نمی‌کند.",
      "Could not start audio recording. Check microphone permission and availability."
    );
  }

  function hasNativeRecorder() {
    return !!(typeof window !== "undefined" && window.LinguaNative && typeof window.LinguaNative.startRecording === "function");
  }

  async function ensureNativeMicPermission() {
    if (!hasNativeRecorder()) return false;
    try {
      const st = JSON.parse(window.LinguaNative.micStatus() || "{}");
      if (st && st.granted) return true;
    } catch (e) {}
    if (window.LinguaPhase3Debug && window.LinguaPhase3Debug.Voice && typeof window.LinguaPhase3Debug.Voice.ensureMic === "function") {
      try { return !!(await window.LinguaPhase3Debug.Voice.ensureMic("voice-journal")); } catch (e) {}
    }
    return false;
  }

  async function finishNativeVjRecording(discard) {
    const recKey = vjState.nativeRecKey;
    const meta = vjState.nativeMeta;
    vjState.nativeRecKey = null;
    vjState.nativeMeta = null;
    vjState.recording = false;
    if (!recKey || !hasNativeRecorder()) return;
    try { window.LinguaNative.stopRecording(); } catch (e) {}
    if (discard || !meta) {
      try { window.LinguaNative.deleteRecording(recKey); } catch (e) {}
      return;
    }
    const elapsed = Math.max(1, Math.round((Date.now() - meta.startedAt) / 1000));
    try {
      const dataUrl = typeof window.LinguaNative.recordingDataUrl === "function"
        ? window.LinguaNative.recordingDataUrl(recKey)
        : "";
      const blob = dataUrlToBlob(dataUrl);
      if (!blob || !blob.size) throw new Error("empty recording");
      const ts = Date.now();
      const rec = {
        id: meta.profileId + ":" + meta.month + ":" + ts,
        profileId: meta.profileId,
        month: meta.month,
        createdAt: ts,
        durationSec: elapsed,
        mimeType: blob.type || "audio/mp4",
        levelId: meta.lv.id,
        levelCode: meta.lv.code,
        promptFa: meta.prompt.fa,
        promptEn: meta.prompt.en,
        blob
      };
      await vjAdd(rec);
      if (K.P && K.P.id === meta.profileId) K.toast(tr("ضبط ماهانه فقط روی همین دستگاه ذخیره شد ✓", "Monthly recording saved locally on this device ✓"));
    } catch (err) {
      vjState.errorMsg = tr("خطا در ذخیرهٔ محلی صدا روی دستگاه.", "Could not save recording locally.");
    } finally {
      try { window.LinguaNative.deleteRecording(recKey); } catch (e) {}
    }
    if (K.P && K.view && K.view.name === "voice-journal") await renderVoiceJournal();
  }

  function stopVjRecording(discard) {
    if (vjState.timer) { clearInterval(vjState.timer); vjState.timer = null; }
    if (vjState.nativeRecKey) {
      finishNativeVjRecording(!!discard);
      return;
    }
    let stopping = false;
    if (vjState.recorder && vjState.recorder.state !== "inactive") {
      if (discard) vjState.recorder.onstop = null;
      try { vjState.recorder.stop(); stopping = true; } catch (e) {}
    }
    // When saving, the recorder's stop event releases the microphone after the last audio chunk.
    if (vjState.stream && (discard || !stopping)) {
      try { vjState.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
    }
    vjState.recording = false;
    vjState.recorder = null;
    vjState.stream = null;
  }

  function currentMonthKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return isEn() ? (mm + ":" + ss) : faNum(mm + ":" + ss);
  }

  function microphoneBlockedByPage() {
    try {
      const policy = document.permissionsPolicy || document.featurePolicy;
      return !!(policy && typeof policy.allowsFeature === "function" && !policy.allowsFeature("microphone"));
    } catch (e) { return false; }
  }

  async function tryNativeVjRecording(profileId, lv, prompt) {
    if (!hasNativeRecorder()) return { ok: false, error: "no_native" };
    const granted = await ensureNativeMicPermission();
    if (!granted) return { ok: false, error: "no_permission" };
    if (!K.P || K.P.id !== profileId || !K.view || K.view.name !== "voice-journal") return { ok: false, error: "cancelled" };
    const month = currentMonthKey();
    const recKey = "vj_" + Date.now();
    const res = typeof window.LinguaNative.startRecordingWithMax === "function"
      ? window.LinguaNative.startRecordingWithMax(recKey, 90000)
      : window.LinguaNative.startRecording(recKey);
    if (typeof res === "string" && res.indexOf("ERR:") === 0) {
      return { ok: false, error: res.slice(4) };
    }
    const startedAt = Date.now();
    vjState.nativeRecKey = recKey;
    vjState.nativeMeta = { profileId, month, lv, prompt, startedAt };
    vjState.startedAt = startedAt;
    vjState.elapsedSec = 0;
    vjState.recording = true;
    vjState.timer = setInterval(() => {
      vjState.elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
      const el = document.getElementById("mot-vj-elapsed");
      if (el) el.textContent = formatDuration(vjState.elapsedSec);
    }, 500);
    await renderVoiceJournal();
    return { ok: true };
  }

  async function startVjRecording() {
    if (vjState.recording || vjState.starting) return;
    vjState.errorMsg = "";
    if (!K.P) return;
    const profileId = K.P.id;
    const lv = K.currentPathLevel();
    const prompt = MONTHLY_PROMPTS[lv.id] || MONTHLY_PROMPTS["a1"];
    const hasMediaDevices = !!(typeof navigator !== "undefined" && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === "function");
    const hasMediaRecorder = typeof window !== "undefined" && typeof window.MediaRecorder !== "undefined";

    if (!hasMediaDevices || !hasMediaRecorder) {
      if (hasNativeRecorder()) {
        vjState.starting = true;
        try {
          const nr = await tryNativeVjRecording(profileId, lv, prompt);
          if (!nr.ok && nr.error !== "cancelled") {
            vjState.errorMsg = describeVjMicError(nr.error);
            if (K.P && K.view && K.view.name === "voice-journal") await renderVoiceJournal();
          }
        } finally {
          vjState.starting = false;
        }
        return;
      }
      vjState.errorMsg = describeVjMicError(!hasMediaDevices ? "no_media_devices" : "no_recorder");
      await renderVoiceJournal();
      return;
    }

    let stream = null;
    vjState.starting = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!K.P || K.P.id !== profileId || !K.view || K.view.name !== "voice-journal") {
        stream.getTracks().forEach(t => t.stop());
        return;
      }
      const preferredMime = pickSupportedMimeType();
      let mr;
      try {
        mr = preferredMime ? new window.MediaRecorder(stream, { mimeType: preferredMime }) : new window.MediaRecorder(stream);
      } catch (e) {
        mr = new window.MediaRecorder(stream);
      }
      const chunks = [];
      vjState.stream = stream;
      vjState.recorder = mr;
      vjState.chunks = chunks;
      vjState.startedAt = Date.now();
      vjState.elapsedSec = 0;
      vjState.recording = true;
      vjState.profileId = profileId;
      const startedAt = vjState.startedAt;
      const month = currentMonthKey();

      mr.ondataavailable = (ev) => {
        if (ev && ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      mr.onstop = async () => {
        try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
        const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const mime = mr.mimeType || preferredMime || (chunks[0] && chunks[0].type) || "audio/webm";
        const blob = new Blob(chunks, { type: mime });
        const ts = Date.now();
        const rec = {
          id: profileId + ":" + month + ":" + ts,
          profileId,
          month,
          createdAt: ts,
          durationSec: elapsed,
          mimeType: mime,
          levelId: lv.id,
          levelCode: lv.code,
          promptFa: prompt.fa,
          promptEn: prompt.en,
          blob
        };
        try {
          if (!blob.size) throw new Error("empty recording");
          await vjAdd(rec);
          if (K.P && K.P.id === profileId) K.toast(tr("ضبط ماهانه فقط روی همین دستگاه ذخیره شد ✓", "Monthly recording saved locally on this device ✓"));
        } catch (err) {
          vjState.errorMsg = tr("خطا در ذخیرهٔ محلی صدا روی دستگاه.", "Could not save recording locally.");
        }
        if (vjState.recorder === mr) {
          if (vjState.timer) { clearInterval(vjState.timer); vjState.timer = null; }
          vjState.recording = false;
          vjState.recorder = null;
          vjState.stream = null;
        }
        if (K.P && K.view && K.view.name === "voice-journal") await renderVoiceJournal();
      };

      mr.start();
      vjState.timer = setInterval(() => {
        vjState.elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
        const el = document.getElementById("mot-vj-elapsed");
        if (el) el.textContent = formatDuration(vjState.elapsedSec);
      }, 500);
      await renderVoiceJournal();
    } catch (err) {
      if (stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (e) {} }
      if (vjState.timer) { clearInterval(vjState.timer); vjState.timer = null; }
      vjState.recording = false;
      vjState.recorder = null;
      vjState.stream = null;
      // On Android APK, if WebView getUserMedia/MediaRecorder fails for any reason, fall back to native MediaRecorder.
      if (hasNativeRecorder()) {
        const nr = await tryNativeVjRecording(profileId, lv, prompt);
        if (nr.ok || nr.error === "cancelled") return;
        vjState.errorMsg = describeVjMicError(nr.error);
      } else {
        vjState.errorMsg = describeVjMicError(err);
      }
      if (K.P && K.view && K.view.name === "voice-journal") await renderVoiceJournal();
    } finally {
      vjState.starting = false;
    }
  }

  async function renderVoiceJournal() {
    cleanupVjUrls();
    const lv = K.currentPathLevel();
    const prompt = MONTHLY_PROMPTS[lv.id] || MONTHLY_PROMPTS["a1"];
    let recs = [];
    try {
      recs = await vjList(K.P.id);
    } catch (e) { recs = []; }

    const makeAudioUrl = (rec) => {
      try {
        if (rec && rec.blob) {
          const u = URL.createObjectURL(rec.blob);
          vjState.objectUrls.push(u);
          return u;
        }
      } catch (e) {}
      return "";
    };

    // Comparison block when >= 2 recordings exist (earliest vs latest)
    let compareHtml = "";
    if (recs.length >= 2) {
      const latest = recs[0];
      const earliest = recs[recs.length - 1];
      const uEarly = makeAudioUrl(earliest);
      const uLate = makeAudioUrl(latest);
      compareHtml =
        '<div class="card mot-vj-compare" id="mot-vj-compare">' +
          '<h3>🎧 ' + tr("مقایسهٔ صدای ماه‌های قبل و الان", "Compare Earlier vs Now") + '</h3>' +
          '<p class="small muted">' + tr("صدای قدیمی‌ترت را کنار جدیدترین ضبط گوش بده تا پیشرفت واقعی‌ات را بشنوی.", "Listen to your earlier voice alongside your latest recording to hear real growth.") + '</p>' +
          '<div class="mot-vj-cmp-grid">' +
            '<div class="mot-vj-cmp-box">' +
              '<div class="small"><b>' + tr("ضبط قدیمی‌تر", "Earlier") + '</b> · ' + esc(faNum(earliest.month)) + '</div>' +
              (uEarly ? '<audio controls preload="metadata" src="' + uEarly + '" style="width:100%;margin-top:6px"></audio>' : '') +
            '</div>' +
            '<div class="mot-vj-cmp-box">' +
              '<div class="small"><b>' + tr("جدیدترین ضبط", "Latest") + '</b> · ' + esc(faNum(latest.month)) + '</div>' +
              (uLate ? '<audio controls preload="metadata" src="' + uLate + '" style="width:100%;margin-top:6px"></audio>' : '') +
            '</div>' +
          '</div>' +
        '</div>';
    }

    const listHtml = recs.length
      ? recs.map(r => {
          const url = makeAudioUrl(r);
          const dateStr = new Date(r.createdAt || Date.now()).toLocaleDateString(isEn() ? "en-US" : "fa-IR");
          return '<div class="card mot-vj-item" data-vj-row="' + esc(r.id) + '">' +
            '<div class="row" style="justify-content:space-between">' +
              '<div><span class="tag">' + esc(r.levelCode || lv.code) + '</span> <b>' + esc(faNum(r.month)) + '</b> <span class="small muted">· ' + esc(dateStr) + '</span></div>' +
              '<span class="small muted">⏱ ' + formatDuration(r.durationSec) + '</span>' +
            '</div>' +
            '<div class="small muted" style="margin:6px 0">' + esc(isEn() ? (r.promptEn || prompt.en) : (r.promptFa || prompt.fa)) + '</div>' +
            (url ? '<audio controls preload="metadata" src="' + url + '" style="width:100%"></audio>' : '') +
            '<div class="row" style="justify-content:flex-end;margin-top:6px">' +
              '<button type="button" class="btn small-btn ghost" data-mot-vj-del="' + esc(r.id) + '">🗑️ ' + tr("حذف از دستگاه", "Delete") + '</button>' +
            '</div>' +
          '</div>';
        }).join("")
      : '<div class="card small muted" id="mot-vj-empty">' + tr("هنوز صدایی ضبط نکرده‌ای. اولین ضبط ماهانهٔ ۳۰ تا ۶۰ ثانیه‌ای‌ات را بگیر تا ماه بعد پیشرفتت را مقایسه کنی.", "No recordings yet. Record your first 30–60s monthly voice snapshot to hear your progress next month.") + '</div>';

    K.render(
      K.topBar(tr("ضبط ماهانهٔ صدا", "Monthly Voice Journal"), "practice") +
      '<div class="hero" id="mot-vj-hero">' +
        '<h1>🎙️ ' + tr("ضبط ماهانهٔ صدا", "Monthly Voice Recording") + '</h1>' +
        '<p>' + tr("ماهی یک بار ۳۰ تا ۶۰ ثانیه انگلیسی صحبت کن و پیشرفت واقعی صدایت را در طول ماه‌ها بشنو.", "Record 30–60 seconds once a month and hear your real spoken progress over time.") + '</p>' +
      '</div>' +
      '<div class="card mot-privacy-banner" id="mot-vj-privacy">' +
        '<b>🔒 ' + tr("حفظ حریم خصوصی (کاملاً محلی)", "Strict On-Device Privacy") + '</b>' +
        '<p class="small" style="margin:4px 0 0">' + tr(
          "این صدا فقط روی حافظه‌ی همین دستگاه ذخیره می‌شود و هرگز به اینترنت یا سرور ارسال نمی‌شود. در فایل پشتیبان متنی هم قرار نمی‌گیرد.",
          "This audio is stored strictly on this device's local storage and is never sent to the internet or any server."
        ) + '</p>' +
      '</div>' +
      '<div class="card" id="mot-vj-recorder">' +
        '<div class="row" style="justify-content:space-between"><span class="tag">' + esc(lv.code) + '</span><span class="small muted">' + tr("ماه جاری:", "This month:") + ' ' + esc(faNum(currentMonthKey())) + '</span></div>' +
        '<h3 style="margin:8px 0 4px">' + tr("موضوع پیشنهادی این ماه:", "This month's speaking prompt:") + '</h3>' +
        '<p class="small" style="margin:0 0 12px">' + esc(isEn() ? prompt.en : prompt.fa) + '</p>' +
        (vjState.errorMsg ? '<div class="mot-vj-err small" id="mot-vj-err">' + esc(vjState.errorMsg) + '</div>' : '') +
        (microphoneBlockedByPage() ? '<div class="mot-vj-err small" id="mot-vj-policy">' + esc(tr(
          "برای فعال شدن میکروفون در این صفحه، یک بار صفحه را تازه کن. پیشرفتت حفظ می‌شود.",
          "Reload this page once to enable the microphone. Your progress will be preserved."
        )) + '<button type="button" class="btn block" style="margin-top:8px" data-mot-act="vj-reload">' + esc(tr("تازه کردن صفحه", "Reload page")) + '</button></div>' : '') +
        (vjState.recording
          ? '<div class="mot-vj-live"><span class="mot-rec-dot"></span> ' + tr("در حال ضبط روی دستگاه:", "Recording locally:") + ' <b id="mot-vj-elapsed">' + formatDuration(vjState.elapsedSec) + '</b></div>' +
            '<div class="row" style="margin-top:10px">' +
              '<button type="button" class="btn pri" style="flex:1" data-mot-act="vj-stop">⏹ ' + tr("توقف و ذخیره روی دستگاه", "Stop & Save Locally") + '</button>' +
              '<button type="button" class="btn" data-mot-act="vj-cancel">' + tr("انصراف", "Cancel") + '</button>' +
            '</div>'
          : '<button type="button" class="btn pri block" data-mot-act="vj-start">🎙️ ' + tr("شروع ضبط ماهانه (فقط روی دستگاه)", "Start Monthly Recording (On-Device Only)") + '</button>') +
      '</div>' +
      compareHtml +
      '<h3 style="margin:14px 4px 6px">' + tr("ضبط‌های ذخیره‌شده روی این دستگاه", "Saved Recordings on This Device") + ' (' + faNum(recs.length) + ')</h3>' +
      listHtml +
      K.navBar("practice")
    );
  }

  /* =========================================================================
     PRACTICE HUB SECTION HTML (clean integration into home_path.js)
     ========================================================================= */
  function practiceSectionHtml() {
    const mot = loadMot();
    const openPlaces = CITY_PLACES.filter(isPlaceUnlocked).length;
    const storyDone = Object.keys(mot.storyDone || {}).length;
    return '<div class="card" id="mot-practice-section">' +
      '<h3>🌱 ' + tr("انگیزه و پیشرفت واقعی", "Calm Motivation & Real Progress") + '</h3>' +
      '<div class="grid2 tiles">' +
        '<button type="button" class="tile" data-go="city-map"><span class="tic">🗺️</span><b>' + tr("نقشهٔ شهر", "City Map") + '</b><span class="small muted">' + faNum(openPlaces) + ' ' + tr("از", "of") + ' ' + faNum(CITY_PLACES.length) + ' ' + tr("مکان باز", "open") + '</span></button>' +
        '<button type="button" class="tile" data-go="serial-story"><span class="tic">📚</span><b>' + tr("داستان دنباله‌دار", "Serial Story") + '</b><span class="small muted">' + faNum(storyDone) + ' ' + tr("از", "of") + ' ' + faNum(STORY_CHAPTERS.length) + ' ' + tr("فصل", "chapters") + '</span></button>' +
        '<button type="button" class="tile" data-go="voice-journal"><span class="tic">🎙️</span><b>' + tr("ضبط ماهانهٔ صدا", "Monthly Voice") + '</b><span class="small muted">' + tr("فقط روی همین دستگاه", "On-device only") + '</span></button>' +
        '<button type="button" class="tile" data-go="aef"><span class="tic">🎧</span><b>' + tr("قبل و بعد شنیداری", "Before & After") + '</b><span class="small muted">' + tr("در ۴۲ مکالمهٔ سطح‌بندی‌شده", "In all 42 dialogues") + '</span></button>' +
      '</div>' +
    '</div>';
  }

  /* =========================================================================
     ROUTES, BACK HANDLER & EVENT DELEGATION
     ========================================================================= */
  window.LinguaMotivationRoutes = {
    "city-map": () => { stopStoryAudio(); stopVjRecording(true); renderCityMap(); },
    "serial-story": () => { stopVjRecording(true); storyState.activeId = null; renderSerialStory(); },
    "serial-story-list": () => { stopStoryAudio(); storyState.activeId = null; K.go("serial-story"); },
    "voice-journal": () => { stopStoryAudio(); renderVoiceJournal(); }
  };

  window.LinguaMotivationBack = function () {
    const cel = document.getElementById("mot-celebrate");
    if (cel) { dismissCelebration(); return true; }
    if (K.view && K.view.name === "serial-story" && storyState.activeId) {
      stopStoryAudio();
      storyState.activeId = null;
      renderSerialStory();
      return true;
    }
    if (K.view && (K.view.name === "city-map" || K.view.name === "serial-story" || K.view.name === "voice-journal")) {
      stopStoryAudio();
      stopVjRecording(true);
      cleanupVjUrls();
      K.go("practice");
      return true;
    }
    return false;
  };

  document.addEventListener("change", function (e) {
    const prefEl = e.target.closest("[data-mot-pref]");
    if (prefEl) {
      const key = prefEl.getAttribute("data-mot-pref");
      setPref(key, prefEl.checked);
      if (celebTimer) { clearTimeout(celebTimer); celebTimer = null; }
      K.toast(tr("تنظیم ذخیره شد ✓", "Preference saved ✓"));
    }
  });

  document.addEventListener("click", async function (e) {
    // 1. Before/After self-assessment click
    const baBtn = e.target.closest("[data-mot-ba]");
    if (baBtn) {
      e.preventDefault();
      const phase = baBtn.getAttribute("data-mot-ba");
      const dlgId = baBtn.getAttribute("data-mot-dlg");
      const val = parseInt(baBtn.getAttribute("data-mot-val"), 10);
      saveBeforeAfter(dlgId, phase, val);
      const wrap = baBtn.closest(".mot-ba-card");
      if (wrap) {
        const generic = wrap.hasAttribute("data-mot-generic");
        const hideScript = !!(window.LinguaAefAPI && window.LinguaAefAPI.getState && window.LinguaAefAPI.getState().hideScript);
        const tmp = document.createElement("div");
        tmp.innerHTML = beforeAfterHtml(dlgId, hideScript, generic);
        if (tmp.firstElementChild) wrap.replaceWith(tmp.firstElementChild);
      }
      K.toast(phase === "before" ? tr("ارزیابی «قبل» ثبت شد ✓", "Before rating saved ✓") : tr("ارزیابی «بعد» ثبت شد ✓", "After rating saved ✓"));
      return;
    }

    // 2. City map node selection & launch
    const placeEl = e.target.closest("[data-mot-place]");
    if (placeEl) {
      e.preventDefault();
      selectedPlaceId = placeEl.getAttribute("data-mot-place");
      renderCityMap();
      return;
    }
    const openLes = e.target.closest("[data-mot-open-lesson]");
    if (openLes) {
      e.preventDefault();
      const lid = openLes.getAttribute("data-mot-open-lesson");
      if (K.startLesson) K.startLesson(lid);
      return;
    }
    const openDlg = e.target.closest("[data-mot-open-dlg]");
    if (openDlg) {
      e.preventDefault();
      const did = openDlg.getAttribute("data-mot-open-dlg");
      await K.go("aef-dialogue", { id: did });
      return;
    }

    // 3. Serial story filter, open, quiz, actions
    const sf = e.target.closest("[data-mot-sfilter]");
    if (sf) {
      storyState.filterLevel = sf.getAttribute("data-mot-sfilter");
      renderSerialStory();
      return;
    }
    const openCh = e.target.closest("[data-mot-open-ch]");
    if (openCh) {
      stopStoryAudio();
      storyState.activeId = openCh.getAttribute("data-mot-open-ch");
      renderSerialStory();
      return;
    }
    const sq = e.target.closest("[data-mot-sq]");
    if (sq && storyState.activeId) {
      const qi = parseInt(sq.getAttribute("data-mot-sq"), 10);
      const oi = parseInt(sq.getAttribute("data-mot-so"), 10);
      storyState.answers[storyState.activeId + ":" + qi] = oi;
      renderSerialStory();
      return;
    }

    // 4. Voice journal delete
    const vjDel = e.target.closest("[data-mot-vj-del]");
    if (vjDel) {
      const id = vjDel.getAttribute("data-mot-vj-del");
      if (!confirm(tr("این ضبط صدا از حافظهٔ دستگاه حذف شود؟", "Delete this recording from your device?"))) return;
      await vjDelete(id);
      K.toast(tr("ضبط صدا حذف شد.", "Recording deleted."));
      await renderVoiceJournal();
      return;
    }

    // 5. Generic motivation actions
    const actEl = e.target.closest("[data-mot-act]");
    if (actEl) {
      const act = actEl.getAttribute("data-mot-act");
      if (act === "close-celebrate") {
        dismissCelebration();
        return;
      }
      if (act === "story-play" && storyState.activeId) {
        const ch = STORY_CHAPTERS.find(c => c.id === storyState.activeId);
        if (ch) playStoryChapter(ch);
        return;
      }
      if (act === "story-stop") {
        stopStoryAudio();
        renderSerialStory();
        return;
      }
      if (act === "story-toggle-fa") {
        storyState.showFa = !storyState.showFa;
        renderSerialStory();
        return;
      }
      if (act === "story-complete" && storyState.activeId) {
        const ch = STORY_CHAPTERS.find(c => c.id === storyState.activeId);
        if (ch) {
          const m = loadMot();
          let score = 0;
          ch.quiz.forEach((q, qi) => { if (storyState.answers[ch.id + ":" + qi] === q.ans) score++; });
          m.storyDone[ch.id] = { completedAt: Date.now(), score, total: ch.quiz.length };
          saveMot(m);
          if (K.P) {
            const dk = K.todayKey();
            K.P.activity[dk] = (K.P.activity[dk] || 0) + 1;
            K.save();
          }
          K.toast(tr("فصل داستان ثبت شد ✓", "Story chapter completed ✓"));
          renderSerialStory();
        }
        return;
      }
      if (act === "vj-reload") {
        try { if (navigator.serviceWorker) await navigator.serviceWorker.ready; await K.save(); } catch (e) {}
        location.reload();
        return;
      }
      if (act === "vj-start") {
        await startVjRecording();
        return;
      }
      if (act === "vj-stop") {
        stopVjRecording(false);
        return;
      }
      if (act === "vj-cancel") {
        stopVjRecording(true);
        await renderVoiceJournal();
        return;
      }
    }
  });

  const extraOpen = {};

  /* Extend the same self-assessment to the other conversation and podcast views. */
  function attachOtherConversations() {
    const app = document.getElementById("app");
    if (!app || !K.P) return;
    const view = K.view || {};
    const add = (box, id) => {
      if (!box || !id) return;
      const marker = K.P.id + "|" + id + "|" + (isEn() ? "en" : "fa");
      if (box.getAttribute("data-mot-attached") === marker) return;
      const next = box.nextElementSibling;
      if (next && next.hasAttribute("data-mot-extra")) next.remove();
      box.setAttribute("data-mot-attached", marker);
      const details = document.createElement("details");
      details.className = "card mot-ba-extra";
      details.setAttribute("data-mot-extra", id);
      const openKey = K.P.id + "|" + id;
      details.open = !!extraOpen[openKey];
      const summary = document.createElement("summary");
      summary.textContent = "🎧 " + tr("قبل و بعد شنیداری", "Before & After Listening");
      details.appendChild(summary);
      details.insertAdjacentHTML("beforeend", beforeAfterHtml(id, false, true));
      details.addEventListener("toggle", () => { if (details.isConnected) extraOpen[openKey] = details.open; });
      if (box.parentNode) box.parentNode.insertBefore(details, box.nextSibling);
    };

    app.querySelectorAll("[data-wc-listen]").forEach(box => {
      const key = box.getAttribute("data-wc-listen") || "";
      if (key.startsWith("dlg:")) add(box, key);
      else if (key.startsWith("lesson:") && box.querySelector(".dialog-line")) {
        if (box.getAttribute("data-master-part") === "dialogue") add(box, key + ":dialogue");
        else if (K.S && K.S.steps && K.S.steps[K.S.i] && K.S.steps[K.S.i].k === "dialogue") add(box, key + ":step:" + K.S.i);
      }
    });
    app.querySelectorAll("[data-mot-conversation]").forEach(box => add(box, box.getAttribute("data-mot-conversation")));
    if (view.name === "aef-dialogue" && !app.querySelector("#mot-before-after")) {
      const done = app.querySelector('[data-aef-act="toggle-done"]');
      const api = window.LinguaAefAPI;
      const state = api && api.getState ? api.getState() : null;
      if (done && state && state.id && state.tab !== "listen") add(done.closest(".card"), state.id);
    }
  }

  function observeMotivationViews() {
    const app = document.getElementById("app");
    if (!app) return;
    const update = () => {
      const name = K.view && K.view.name;
      if (name !== "voice-journal" || !K.P || (vjState.profileId && K.P.id !== vjState.profileId)) {
        if (vjState.recording) stopVjRecording(false);
      }
      if (name !== "serial-story" && storyState.playing) stopStoryAudio();
      attachOtherConversations();
    };
    new MutationObserver(update).observe(app, { childList: true, subtree: true });
    update();
  }

  window.LinguaMotivationLeave = function () {
    if (vjState.recording) stopVjRecording(false);
  };
  window.addEventListener("pagehide", () => { if (vjState.recording) stopVjRecording(false); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && vjState.recording) stopVjRecording(false);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", observeMotivationViews);
  else observeMotivationViews();

  /* ---------------- Public API ---------------- */
  window.LinguaMotivation = {
    MOT_PREFIX,
    VJ_DB_NAME,
    BA_LEVELS,
    CITY_PLACES,
    STORY_CHAPTERS,
    loadMot,
    saveMot,
    getPrefs,
    setPref,
    computeStreakWithRest,
    currentStreakInfo,
    streakStripHtml,
    getBeforeAfter,
    saveBeforeAfter,
    beforeAfterHtml,
    maybeCelebrateDay,
    showDayCelebration,
    dismissCelebration,
    settingsHtml,
    practiceSectionHtml,
    isPlaceUnlocked,
    renderCityMap,
    renderSerialStory,
    renderVoiceJournal,
    vjAdd,
    vjList,
    vjDelete
  };
})();
