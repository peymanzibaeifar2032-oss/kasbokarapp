/* LINGUA AI — Stage 1 (v3.6.0): Clean Home, 20-min Resumable Daily Plan, Pre-A1..C2 Roadmap & Can-Do Capabilities */
(function () {
  "use strict";
  const K = window.LinguaCore;
  if (!K) return;

  const PLAN_PREFIX = "lingua_daily_plan_v1:";

  /* ---------------- Level <-> Graded Dialogue Book Mapping ---------------- */
  const LEVEL_TO_BOOK = {
    "pre-a1": "starter",
    "a1": "level1",
    "a2": "level2",
    "b1": "level3",
    "b2": "level4",
    "c1": "level5",
    "c2": "level6"
  };

  const LEVEL_SUMMARY_FA = {
    "pre-a1": "معرفی خود، رزرو هتل، سفارش قهوه و آدرس ساده",
    "a1": "خرید، رستوران، کارهای روزمره و برنامهٔ سفر",
    "a2": "فرودگاه، مطب دکتر، تعویض کالا و برنامه‌ریزی",
    "b1": "مصاحبهٔ کاری، اجارهٔ خانه، پشتیبانی و بیان نظر",
    "b2": "مذاکرهٔ حرفه‌ای، حل سوءتفاهم، مهاجرت و ارائه",
    "c1": "اقناع در جلسات، درک طنز و کنایه و دقت اداری",
    "c2": "میانجی‌گری دیپلماتیک، قرارداد بین‌المللی و تسلط کامل"
  };

  /* ---------------- Real-World Can-Do Capabilities (Pre-A1 -> C2) ---------------- */
  const CAPABILITIES = [
    // Pre-A1
    { id: "cap-hotel", level: "pre-a1", fa: "حالا می‌توانی اتاق هتل رزرو کنی", nextFa: "اتاق هتل رزرو کنی", lessons: ["pre-a1-s1-l3"], dialogues: ["aef-s-01", "aef-1-01"] },
    { id: "cap-intro", level: "pre-a1", fa: "حالا می‌توانی خودت و خانواده‌ات را به انگلیسی معرفی کنی", nextFa: "خودت و خانواده‌ات را به انگلیسی معرفی کنی", lessons: ["pre-a1-s2-l3", "pre-a1-s4-l3"], dialogues: [] },
    { id: "cap-coffee", level: "pre-a1", fa: "حالا می‌توانی در کافه قهوه و میان‌وعده سفارش بدهی", nextFa: "در کافه قهوه و میان‌وعده سفارش بدهی", lessons: ["pre-a1-s3-l3"], dialogues: ["aef-s-02"] },
    { id: "cap-time", level: "pre-a1", fa: "حالا می‌توانی ساعت و برنامهٔ روزانه‌ات را بگویی", nextFa: "ساعت و برنامهٔ روزانه‌ات را بگویی", lessons: ["pre-a1-s3-l1"], dialogues: ["aef-s-03"] },
    { id: "cap-dir-simple", level: "pre-a1", fa: "حالا می‌توانی آدرس ساده بپرسی و مسیر را بفهمی", nextFa: "آدرس ساده بپرسی و مسیر را بفهمی", lessons: [], dialogues: ["aef-s-05"] },

    // A1
    { id: "cap-job-city", level: "a1", fa: "حالا می‌توانی دربارهٔ کشور، شهر و شغلت صحبت کنی", nextFa: "دربارهٔ کشور، شهر و شغلت صحبت کنی", lessons: ["a1-s1-l3"], dialogues: [] },
    { id: "cap-restaurant", level: "a1", fa: "حالا می‌توانی در رستوران غذا سفارش بدهی", nextFa: "در رستوران غذا سفارش بدهی", lessons: ["a1-s3-l3"], dialogues: ["aef-1-05"] },
    { id: "cap-daily", level: "a1", fa: "حالا می‌توانی دربارهٔ کار و برنامهٔ روزانه‌ات صحبت کنی", nextFa: "دربارهٔ کار و برنامهٔ روزانه‌ات صحبت کنی", lessons: ["a1-s4-l3"], dialogues: ["aef-1-02"] },
    { id: "cap-clothes", level: "a1", fa: "حالا می‌توانی در فروشگاه لباس بخری و سایز بپرسی", nextFa: "در فروشگاه لباس بخری و سایز بپرسی", lessons: [], dialogues: ["aef-1-03"] },
    { id: "cap-directions", level: "a1", fa: "حالا می‌توانی وقتی گم شدی آدرس دقیق بپرسی", nextFa: "وقتی گم شدی آدرس دقیق بپرسی", lessons: ["a1-s5-l3"], dialogues: ["aef-1-04"] },
    { id: "cap-travel-plan", level: "a1", fa: "حالا می‌توانی دربارهٔ برنامهٔ سفر آینده صحبت کنی", nextFa: "دربارهٔ برنامهٔ سفر آینده صحبت کنی", lessons: ["a1-s6-l3"], dialogues: ["aef-1-06"] },

    // A2
    { id: "cap-hotel-issue", level: "a2", fa: "حالا می‌توانی مشکل اتاق هتل را به پذیرش بگویی و حل کنی", nextFa: "مشکل اتاق هتل را به پذیرش بگویی و حل کنی", lessons: [], dialogues: ["aef-2-01"] },
    { id: "cap-airport", level: "a2", fa: "حالا می‌توانی در فرودگاه و سفر مکالمه کنی", nextFa: "در فرودگاه و سفر مکالمه کنی", lessons: ["a2-s2-l3", "a2-s6-l3"], dialogues: ["aef-2-05"] },
    { id: "cap-return", level: "a2", fa: "حالا می‌توانی کالا را در فروشگاه تعویض یا مرجوع کنی", nextFa: "کالا را در فروشگاه تعویض یا مرجوع کنی", lessons: ["a2-s3-l3"], dialogues: ["aef-2-03"] },
    { id: "cap-doctor", level: "a2", fa: "حالا می‌توانی در مطب دکتر یا داروخانه علائمت را توضیح بدهی", nextFa: "در مطب دکتر یا داروخانه علائمت را توضیح بدهی", lessons: ["a2-s4-l3"], dialogues: ["aef-2-04"] },

    // B1
    { id: "cap-interview", level: "b1", fa: "حالا می‌توانی در یک مصاحبهٔ کاری انگلیسی شرکت کنی", nextFa: "در یک مصاحبهٔ کاری انگلیسی شرکت کنی", lessons: ["b1-s2-l3"], dialogues: ["aef-3-05"] },
    { id: "cap-rent", level: "b1", fa: "حالا می‌توانی برای اجارهٔ خانه و شرایطش مذاکره کنی", nextFa: "برای اجارهٔ خانه و شرایطش مذاکره کنی", lessons: [], dialogues: ["aef-3-03"] },
    { id: "cap-support", level: "b1", fa: "حالا می‌توانی مشکل سفارش را با پشتیبانی پیگیری کنی", nextFa: "مشکل سفارش را با پشتیبانی پیگیری کنی", lessons: ["b1-s5-l3"], dialogues: ["aef-3-04"] },
    { id: "cap-opinion", level: "b1", fa: "حالا می‌توانی نظرت را با دلیل دربارهٔ موضوعات روز بیان کنی", nextFa: "نظرت را با دلیل دربارهٔ موضوعات روز بیان کنی", lessons: ["b1-s3-l3"], dialogues: ["aef-3-01"] },

    // B2
    { id: "cap-negotiate", level: "b2", fa: "حالا می‌توانی دربارهٔ کار، پروژه و دستمزد حرفه‌ای مذاکره کنی", nextFa: "دربارهٔ کار، پروژه و دستمزد حرفه‌ای مذاکره کنی", lessons: ["b2-s2-l3"], dialogues: ["aef-4-05"] },
    { id: "cap-diplomacy", level: "b2", fa: "حالا می‌توانی سوءتفاهم‌ها را با لحن مؤدبانه و دیپلماتیک حل کنی", nextFa: "سوءتفاهم‌ها را با لحن مؤدبانه و دیپلماتیک حل کنی", lessons: ["b2-s5-l3"], dialogues: ["aef-4-02"] },
    { id: "cap-relocate", level: "b2", fa: "حالا می‌توانی دربارهٔ مهاجرت و شروع زندگی جدید صحبت کنی", nextFa: "دربارهٔ مهاجرت و شروع زندگی جدید صحبت کنی", lessons: [], dialogues: ["aef-4-03"] },
    { id: "cap-present", level: "b2", fa: "حالا می‌توانی یک ارائهٔ منظم و متقاعدکننده بدهی", nextFa: "یک ارائهٔ منظم و متقاعدکننده بدهی", lessons: ["b2-s6-l3"], dialogues: ["aef-4-04"] },

    // C1
    { id: "cap-exec", level: "c1", fa: "حالا می‌توانی در جلسات تخصصی مذاکره و اقناع کنی", nextFa: "در جلسات تخصصی مذاکره و اقناع کنی", lessons: ["c1-s3-l3"], dialogues: ["aef-5-02"] },
    { id: "cap-irony", level: "c1", fa: "حالا می‌توانی طنز، کنایه و لحن پنهان را در مکالمه بفهمی", nextFa: "طنز، کنایه و لحن پنهان را در مکالمه بفهمی", lessons: ["c1-s1-l3"], dialogues: ["aef-5-03"] },
    { id: "cap-highstakes", level: "c1", fa: "حالا می‌توانی در موقعیت‌های حساس پزشکی یا اداری دقیق پرس‌وجو کنی", nextFa: "در موقعیت‌های حساس پزشکی یا اداری دقیق پرس‌وجو کنی", lessons: ["c1-s2-l3"], dialogues: ["aef-5-05"] },

    // C2
    { id: "cap-mediate", level: "c2", fa: "حالا می‌توانی در اختلاف‌های حساس به‌صورت دیپلماتیک میانجی‌گری کنی", nextFa: "در اختلاف‌های حساس به‌صورت دیپلماتیک میانجی‌گری کنی", lessons: ["c2-s1-l3"], dialogues: ["aef-6-01"] },
    { id: "cap-contract", level: "c2", fa: "حالا می‌توانی بندهای دقیق قراردادهای بین‌المللی را بررسی کنی", nextFa: "بندهای دقیق قراردادهای بین‌المللی را بررسی کنی", lessons: ["c2-s4-l3"], dialogues: ["aef-6-04"] },
    { id: "cap-bilingual", level: "c2", fa: "حالا می‌توانی به دو زبان بیندیشی و با صدای اصیل خودت صحبت کنی", nextFa: "به دو زبان بیندیشی و با صدای اصیل خودت صحبت کنی", lessons: ["c2-s5-l3"], dialogues: ["aef-6-06"] }
  ];

  const STEP_DEFS = [
    { id: "review", icon: "🔁", title: "مرور", mins: 4 },
    { id: "lesson", icon: "📘", title: "درس", mins: 7 },
    { id: "listen", icon: "🎧", title: "شنیدن", mins: 5 },
    { id: "speak",  icon: "🗣️", title: "حرف زدن", mins: 4 }
  ];

  /* ---------------- Helpers ---------------- */
  function esc(s) { return K.esc(s); }
  function faNum(n) { return K.faNum(n); }
  function pct(n) { return K.pct(n); }

  function profileId() { return (K.P && K.P.id) ? K.P.id : "adult"; }
  function planStorageKey(pid) { return PLAN_PREFIX + (pid || profileId()); }

  function loadAefProgress() {
    try {
      if (window.LinguaAefAPI && typeof window.LinguaAefAPI.loadProgress === "function") {
        return window.LinguaAefAPI.loadProgress() || {};
      }
      const raw = localStorage.getItem("lingua_aef_progress_v1:" + profileId());
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function dialoguesForLevel(levelId) {
    const all = (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES.dialogues) || [];
    const bk = LEVEL_TO_BOOK[levelId] || "starter";
    const list = all.filter(d => d.bookId === bk);
    return list.length ? list : all;
  }

  function pickDialogueForUser(levelId, preferRoleplay) {
    const list = dialoguesForLevel(levelId);
    if (!list.length) return null;
    const prog = loadAefProgress();
    const unfinished = list.find(d => {
      const pr = prog[d.id];
      return preferRoleplay ? !(pr && pr.roleplayDone) : !(pr && pr.completed);
    });
    return unfinished || list[0];
  }

  function computeStepTargets() {
    const L = K.currentPathLevel();
    const nx = K.nextLesson();
    const due = (window.LinguaSmart && window.LinguaSmart.getDueCards) ? window.LinguaSmart.getDueCards().length : K.srsDue().length;
    const listenDlg = pickDialogueForUser(L.id, false);
    const speakDlg = pickDialogueForUser(L.id, true);

    let lessonId = "";
    let lessonLabel = "مرور درس‌های " + L.code;
    if (nx) {
      if (nx.kind === "lesson") { lessonId = "lesson:" + nx.lesson.id; lessonLabel = nx.lesson.titleFa + " (" + nx.level.code + ")"; }
      else if (nx.kind === "quiz") { lessonId = "quiz:" + nx.stage.id; lessonLabel = "آزمون مرحله: " + nx.stage.titleFa; }
      else { lessonId = "exam:" + nx.level.id; lessonLabel = "آزمون پایان سطح " + nx.level.code; }
    }

    return {
      review: {
        targetId: due > 0 ? "review" : "vocab-review",
        targetLabel: due > 0 ? faNum(Math.min(20, due)) + " واژهٔ سررسیده برای مرور" : "مرور سریع واژگان و اشتباه‌ها"
      },
      lesson: {
        targetId: lessonId,
        targetLabel: lessonLabel
      },
      listen: {
        targetId: listenDlg ? listenDlg.id : L.id,
        targetLabel: listenDlg ? "شنیدن: " + listenDlg.titleFa : "پادکست سطح " + L.code
      },
      speak: {
        targetId: speakDlg ? speakDlg.id : "dialogues",
        targetLabel: speakDlg ? "نقش‌آفرینی: " + speakDlg.titleFa : "تمرین گفتاری و نقش‌آفرینی"
      }
    };
  }

  function emptyPlan(today, targets) {
    const steps = {};
    STEP_DEFS.forEach(s => {
      steps[s.id] = {
        status: "pending",
        targetId: targets[s.id].targetId,
        targetLabel: targets[s.id].targetLabel,
        updatedAt: 0
      };
    });
    return { date: today, activeStep: null, steps };
  }

  function loadDailyPlan() {
    const today = K.todayKey();
    const targets = computeStepTargets();
    const key = planStorageKey();
    let st = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) st = JSON.parse(raw);
    } catch (e) { st = null; }

    if (!st || typeof st !== "object" || st.date !== today || !st.steps) {
      st = emptyPlan(today, targets);
    } else {
      STEP_DEFS.forEach(s => {
        const cur = st.steps[s.id];
        if (!cur || typeof cur !== "object") {
          st.steps[s.id] = { status: "pending", targetId: targets[s.id].targetId, targetLabel: targets[s.id].targetLabel, updatedAt: 0 };
        } else {
          if (cur.status !== "pending" && cur.status !== "in_progress" && cur.status !== "done" && cur.status !== "skipped") cur.status = "pending";
          // Keep saved mid-way target when in_progress so resume returns to the exact item; refresh when pending
          if (cur.status === "pending") {
            cur.targetId = targets[s.id].targetId;
            cur.targetLabel = targets[s.id].targetLabel;
          } else if (!cur.targetLabel) {
            cur.targetLabel = targets[s.id].targetLabel;
          }
        }
      });
    }
    return st;
  }

  function saveDailyPlan(st) {
    try {
      localStorage.setItem(planStorageKey(), JSON.stringify(st));
    } catch (e) {}
  }

  function nextActionStep(st) {
    // 1. If activeStep is explicitly in_progress, resume it!
    if (st.activeStep && st.steps[st.activeStep] && st.steps[st.activeStep].status === "in_progress") {
      return st.activeStep;
    }
    // 2. Any other in_progress step
    for (const d of STEP_DEFS) {
      if (st.steps[d.id] && st.steps[d.id].status === "in_progress") return d.id;
    }
    // 3. First pending step (a step skipped for today is not offered again today)
    for (const d of STEP_DEFS) {
      if (st.steps[d.id] && st.steps[d.id].status === "pending") return d.id;
    }
    // 4. All done
    return null;
  }

  function setStepStatus(stepId, status) {
    if (!K.P) return null;
    const st = loadDailyPlan();
    if (!st.steps[stepId]) return st;
    st.steps[stepId].status = status;
    st.steps[stepId].updatedAt = Date.now();
    if (status === "in_progress") {
      st.activeStep = stepId;
    } else if (status === "done") {
      if (st.activeStep === stepId) {
        st.activeStep = nextActionStep(st);
      }
    }
    saveDailyPlan(st);
    if (status === "done" && window.LinguaMotivation && window.LinguaMotivation.maybeCelebrateDay) {
      window.LinguaMotivation.maybeCelebrateDay(st);
    }
    return st;
  }

  /* 3.7.1: «امروز رد می‌کنم» — marks the step skipped for today only.
     Skipped is NOT done: it never triggers the end-of-day celebration and never records activity,
     so it does not count toward the daily streak. Doing the real practice later still marks it done. */
  function skipStepToday(stepId) {
    if (!K.P) return null;
    const st = loadDailyPlan();
    if (!st.steps[stepId]) return st;
    if (st.steps[stepId].status === "done") return st;
    st.steps[stepId].status = "skipped";
    st.steps[stepId].updatedAt = Date.now();
    if (st.activeStep === stepId) st.activeStep = nextActionStep(st);
    saveDailyPlan(st);
    return st;
  }

  function onActivity(stepId, itemId) {
    if (!K.P) return;
    const st = loadDailyPlan();
    if (!st.steps[stepId]) return;
    if (itemId && !st.steps[stepId].targetId) st.steps[stepId].targetId = itemId;
    if (st.steps[stepId].status !== "done") {
      st.steps[stepId].status = "done";
      st.steps[stepId].updatedAt = Date.now();
      if (st.activeStep === stepId) st.activeStep = nextActionStep(st);
      saveDailyPlan(st);
      if (window.LinguaMotivation && window.LinguaMotivation.maybeCelebrateDay) {
        window.LinguaMotivation.maybeCelebrateDay(st);
      }
    }
  }

  async function launchStep(stepId) {
    const st = loadDailyPlan();
    const rec = st.steps[stepId];
    if (!rec) return;
    if (rec.status !== "done") {
      rec.status = "in_progress";
      rec.updatedAt = Date.now();
      st.activeStep = stepId;
      saveDailyPlan(st);
    }

    const L = K.currentPathLevel();

    if (stepId === "review") {
      if (K.srsDue().length > 0) {
        K.startReview();
      } else {
        await K.go("review");
      }
      return;
    }

    if (stepId === "lesson") {
      const tid = rec.targetId || "";
      if (tid.startsWith("lesson:") && K.startLesson) {
        K.startLesson(tid.slice(7));
        return;
      }
      if (tid.startsWith("quiz:") && K.startQuiz) {
        K.startQuiz(tid.slice(5));
        return;
      }
      if (tid.startsWith("exam:") && K.startExam) {
        K.startExam(tid.slice(5));
        return;
      }
      const nx = K.nextLesson();
      if (nx) {
        if (nx.kind === "lesson" && K.startLesson) { K.startLesson(nx.lesson.id); return; }
        if (nx.kind === "quiz" && K.startQuiz) { K.startQuiz(nx.stage.id); return; }
        if (nx.kind === "exam" && K.startExam) { K.startExam(nx.level.id); return; }
      }
      await K.go("level", { level: L.id });
      return;
    }

    if (stepId === "listen") {
      if (window.LinguaPhase3Debug && window.LinguaPhase3Debug.LP) {
        window.LinguaPhase3Debug.LP.level = L.id;
        window.LinguaPhase3Debug.LP.source = "aef";
        window.LinguaPhase3Debug.LP.sourceKey = null;
      }
      await K.go("listen");
      return;
    }

    if (stepId === "speak") {
      const tid = rec.targetId || "";
      const all = (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES.dialogues) || [];
      const dlg = all.find(d => d.id === tid) || pickDialogueForUser(L.id, true);
      if (dlg && window.LinguaAefRoutes && window.LinguaAefRoutes["aef-dialogue"]) {
        await K.go("aef-dialogue", { id: dlg.id, tab: "roleplay" });
        return;
      }
      await K.go("dialogues");
    }
  }

  /* ---------------- Capabilities Evaluation ---------------- */
  function evaluateCapabilities() {
    const lessons = (K.P && K.P.lessons) || {};
    const aefProg = loadAefProgress();
    const items = CAPABILITIES.map(cap => {
      const lDone = (cap.lessons || []).some(id => !!(lessons[id] && lessons[id].done));
      const dDone = (cap.dialogues || []).some(id => !!(aefProg[id] && (aefProg[id].completed || aefProg[id].roleplayDone)));
      return Object.assign({}, cap, { unlocked: lDone || dDone });
    });
    const unlocked = items.filter(x => x.unlocked);
    const L = K.currentPathLevel();
    const locked = items.filter(x => !x.unlocked);
    const nextCap = locked.find(x => x.level === L.id) || locked[0] || null;
    return { items, unlocked, nextCap, total: items.length };
  }

  /* ---------------- 1. Clean Home Screen ---------------- */
  function renderHome() {
    if (window.LinguaWCLaunchHtml) { try { window.LinguaWCLaunchHtml(); } catch (e) {} }
    const L = K.currentPathLevel();
    const conf = K.confirmedLevel();
    const cp = K.levelCourseProgress(L);
    const st = loadDailyPlan();
    const activeId = nextActionStep(st);
    const doneCount = STEP_DEFS.filter(d => st.steps[d.id].status === "done").length;
    const skippedCount = STEP_DEFS.filter(d => st.steps[d.id].status === "skipped").length;
    const remMins = STEP_DEFS.reduce((acc, d) => acc + ((st.steps[d.id].status === "done" || st.steps[d.id].status === "skipped") ? 0 : d.mins), 0);
    const planPct = Math.round((doneCount / STEP_DEFS.length) * 100);
    const caps = evaluateCapabilities();
    const placementModal = K.placementModalHtml ? K.placementModalHtml() : "";
    const placementBanner = (!placementModal && K.placementBannerHtml) ? K.placementBannerHtml(true) : "";

    let ctaSub = "";
    let ctaBadge = "";
    if (activeId) {
      const def = STEP_DEFS.find(d => d.id === activeId);
      const rec = st.steps[activeId];
      if (rec.status === "in_progress") {
        ctaBadge = '<span class="hp-pill-warn">نیمه‌کاره</span>';
        ctaSub = "ادامه از نیمه‌کاره: " + def.title + " — " + rec.targetLabel;
      } else {
        ctaSub = "قدم بعدی امروز: " + def.title + " (" + faNum(def.mins) + " دقیقه) — " + rec.targetLabel;
      }
    } else if (skippedCount > 0) {
      ctaBadge = '<span class="hp-pill-warn">' + faNum(doneCount) + ' از ' + faNum(STEP_DEFS.length) + ' قدم انجام شد</span>';
      ctaSub = "امروز " + faNum(skippedCount) + " قدم را رد کردی. هر وقت خواستی می‌توانی همان قدم را انجام بدهی.";
    } else {
      ctaBadge = '<span class="hp-pill-ok">برنامهٔ امروز کامل شد 🎉</span>';
      const nx = K.nextLesson();
      ctaSub = nx && nx.lesson ? "می‌توانی درس بعدی را شروع کنی: " + nx.lesson.titleFa : "آفرین! برای تمرین بیشتر ادامه بده.";
    }

    const stepsHtml = STEP_DEFS.map(d => {
      const rec = st.steps[d.id];
      const isDone = rec.status === "done";
      const isProg = rec.status === "in_progress";
      const isSkip = rec.status === "skipped";
      const isNext = activeId === d.id;
      const cls = "hp-step" + (isDone ? " is-done" : isProg ? " is-prog" : isSkip ? " is-skipped" : isNext ? " is-next" : "");
      const mark = isDone ? "✓" : isProg ? "◐" : isSkip ? "–" : "○";
      const statusLabel = isDone ? "انجام شد" : isProg ? "ادامه" : isSkip ? "امروز رد شد" : "شروع";
      return '<div class="' + cls + '" data-hp-row="' + d.id + '">' +
        '<button type="button" class="hp-step-main" data-hp-step="' + d.id + '">' +
          '<span class="hp-step-mark" aria-hidden="true">' + mark + '</span>' +
          '<span class="hp-step-ic" aria-hidden="true">' + d.icon + '</span>' +
          '<span class="hp-step-body">' +
            '<span class="hp-step-title">' + esc(d.title) + (isProg ? ' <span class="hp-tag-prog">نیمه‌کاره</span>' : '') + '</span>' +
            '<span class="hp-step-sub">' + esc(rec.targetLabel) + '</span>' +
          '</span>' +
          '<span class="hp-step-meta">' +
            '<span class="hp-step-min">' + faNum(d.mins) + ' دقیقه</span>' +
            '<span class="hp-step-act">' + statusLabel + '</span>' +
          '</span>' +
        '</button>' +
        ((!isDone && !isSkip) ? '<div class="hp-step-foot"><button type="button" class="hp-step-skip" data-hp-skip="' + d.id + '" aria-label="امروز رد می‌کنم: ' + esc(d.title) + '">امروز رد می‌کنم</button></div>' : '') +
      '</div>';
    }).join("");

    // Capability highlight card
    const latestUnlocked = caps.unlocked.length ? caps.unlocked[caps.unlocked.length - 1] : null;
    const capHtml = '<div class="card hp-cando-card" id="hp-cando-card">' +
      '<div class="hp-card-head">' +
        '<h3>✨ توانایی‌های تو</h3>' +
        '<span class="hp-count-pill">' + faNum(caps.unlocked.length) + ' از ' + faNum(caps.total) + '</span>' +
      '</div>' +
      (latestUnlocked
        ? '<div class="hp-cap-unlocked"><span class="hp-cap-ic">✅</span><span>' + esc(latestUnlocked.fa) + '</span></div>'
        : '<p class="small muted" style="margin:4px 0 8px">با تمام کردن اولین درس یا مکالمه، اولین توانایی واقعی‌ات اینجا ثبت می‌شود.</p>') +
      (caps.nextCap
        ? '<div class="hp-cap-next"><span class="small muted">توانایی بعدی در مسیر:</span> <b>' + esc(caps.nextCap.nextFa) + '</b></div>'
        : '<div class="hp-cap-next"><span class="small">همهٔ توانایی‌های مسیر را به دست آوردی! 🏆</span></div>') +
      '<button type="button" class="hp-link-btn" data-go="path">مشاهدهٔ همهٔ توانایی‌ها در مسیر ←</button>' +
    '</div>';

    // Compact Pre-A1 -> C2 path preview
    const miniNodes = K.LEVELS.map(lv => {
      const passed = K.examPassed(lv);
      const isCur = lv.id === L.id;
      const un = K.levelUnlocked(lv);
      const label = lv.id === "c2" ? "پیشرفته C2" : lv.code;
      return '<span class="hp-mini-node' + (isCur ? " cur" : passed ? " done" : un ? " open" : " lock") + '">' + esc(label) + '</span>';
    }).join("");

    const pathPreviewHtml = '<div class="card hp-path-preview" id="hp-path-preview">' +
      '<div class="hp-card-head">' +
        '<div><h3 style="margin:0">🗺️ نقشهٔ مسیر</h3><div class="small muted">از Pre-A1 تا پیشرفته C2</div></div>' +
        '<span class="hp-count-pill">' + esc(L.code) + ' · ' + pct(cp) + '</span>' +
      '</div>' +
      '<div class="hp-mini-strip" aria-label="نقشهٔ مسیر سطوح">' + miniNodes + '</div>' +
      '<div class="bar" style="margin:8px 0"><i style="width:' + cp + '%"></i></div>' +
      '<div class="hp-preview-foot">' +
        '<span class="small muted">جایگاه فعلی: <b>' + esc(L.code + " — " + L.nameFa) + '</b></span>' +
        '<button type="button" class="hp-link-btn" data-go="path">باز کردن مسیر ←</button>' +
      '</div>' +
    '</div>';

    const greeting = '<div class="hp-greet">' +
      '<div><div class="hp-hello">سلام ' + esc(K.META.profiles[K.P.id].name) + ' 👋</div>' +
      '<div class="small muted">سطح فعلی: <b>' + esc(L.code) + '</b>' + (conf ? ' · تأییدشده: <b>' + esc(conf.code) + '</b>' : '') + '</div></div>' +
      '<div class="hp-streak-pill">🔥 ' + faNum(K.streak()) + ' روز</div>' +
    '</div>';

    const heroHtml = '<div class="hp-hero" id="hp-hero">' +
      '<div class="hp-hero-top">' +
        '<span class="hp-hero-kicker">گام بعدی تو</span>' +
        ctaBadge +
      '</div>' +
      '<p class="hp-hero-sub" id="hp-cta-sub">' + esc(ctaSub) + '</p>' +
      '<button type="button" class="btn pri block hp-cta" id="hp-continue-btn" data-hp-continue="' + (activeId || "next") + '">ادامه بده</button>' +
    '</div>';

    const dailyCardHtml = '<div class="card hp-daily-card" id="hp-daily-plan">' +
      '<div class="hp-card-head">' +
        '<div><h3 style="margin:0">برنامهٔ امروز</h3><div class="small muted">حدود ۲۰ دقیقه · ' + faNum(doneCount) + ' از ' + faNum(STEP_DEFS.length) + ' قدم' + (remMins > 0 ? ' · حدود ' + faNum(remMins) + ' دقیقه مانده' : (skippedCount > 0 ? '' : ' · کامل شد')) + '</div></div>' +
        '<span class="hp-count-pill">' + pct(planPct) + '</span>' +
      '</div>' +
      '<div class="bar" style="margin:10px 0 12px"><i style="width:' + planPct + '%"></i></div>' +
      '<div class="hp-steps">' + stepsHtml + '</div>' +
    '</div>';

    const practiceHintHtml = '<div class="hp-practice-foot">' +
      '<button type="button" class="btn block hp-practice-btn" data-go="practice">🎯 همهٔ امکانات و ابزارها در بخش تمرین</button>' +
    '</div>';

    K.render(
      K.topBar("LINGUA AI") +
      greeting +
      heroHtml +
      (window.LinguaMotivation && window.LinguaMotivation.streakStripHtml ? window.LinguaMotivation.streakStripHtml(true) : "") +
      dailyCardHtml +
      (window.LinguaTattooShop && window.LinguaTattooShop.homeCardHtml ? window.LinguaTattooShop.homeCardHtml() : "") +
      (window.LinguaSmart && window.LinguaSmart.homeWeeklyCardHtml ? window.LinguaSmart.homeWeeklyCardHtml() : "") +
      placementBanner +
      capHtml +
      pathPreviewHtml +
      practiceHintHtml +
      K.navBar("home") +
      placementModal
    );
  }

  /* ---------------- 2. Visual Learning Path Map (Pre-A1 -> C2) ---------------- */
  function renderPath() {
    const curL = K.currentPathLevel();
    const conf = K.confirmedLevel();
    const caps = evaluateCapabilities();
    const placementBanner = K.placementBannerHtml ? K.placementBannerHtml(false) : "";

    const nodesHtml = K.LEVELS.map((L, idx) => {
      const un = K.levelUnlocked(L);
      const cp = K.levelCourseProgress(L);
      const passed = K.examPassed(L);
      const isCur = L.id === curL.id;
      const stageCount = L.stages.length;
      const stagesDone = L.stages.filter(s => K.stagePassed ? K.stagePassed(s) : false).length;
      const lessonCount = L.stages.reduce((a, s) => a + s.lessons.length, 0);
      const displayName = L.id === "c2" ? "پیشرفته C2 — " + L.nameFa : L.nameFa;
      const ex = K.P.exams[L.id];

      const marker = passed ? "✅" : isCur ? "📍" : un ? "🔓" : "🔒";
      const nodeCls = "hp-node" + (isCur ? " hp-node-current" : "") + (passed ? " hp-node-done" : "") + (!un ? " hp-node-lock" : "");

      return '<div class="' + nodeCls + '" data-hp-level-node="' + L.id + '">' +
        '<div class="hp-rail">' +
          '<div class="hp-dot">' + marker + '</div>' +
          (idx < K.LEVELS.length - 1 ? '<div class="hp-line' + (passed ? " done" : "") + '"></div>' : '') +
        '</div>' +
        '<div class="hp-node-card level ' + (un ? "" : "lock") + '">' +
          '<div class="hd" data-level="' + L.id + '">' +
            '<div>' +
              '<div class="hp-node-head">' +
                '<span class="code">' + esc(L.code) + '</span>' +
                '<span class="hp-node-name">' + esc(displayName) + '</span>' +
                (isCur ? '<span class="hp-here-badge">جایگاه فعلی تو</span>' : '') +
              '</div>' +
              '<div class="small muted">' + faNum(stagesDone) + ' از ' + faNum(stageCount) + ' مرحله · ' + faNum(lessonCount) + ' درس' + (ex ? ' · آزمون: ' + pct(ex.best) : '') + '</div>' +
              '<div class="hp-node-cap small">' + esc(LEVEL_SUMMARY_FA[L.id] || "") + '</div>' +
            '</div>' +
            '<div style="text-align:left;flex-shrink:0">' +
              (passed ? '<span class="pill ok">قبول ✅</span>' : un ? '<span class="pill">' + pct(cp) + '</span>' : '<span class="pill">🔒</span>') +
            '</div>' +
          '</div>' +
          (un ? '<div style="padding:0 16px 12px"><div class="bar"><i style="width:' + cp + '%"></i></div></div>' : '') +
        '</div>' +
      '</div>';
    }).join("");

    // Full Can-Do capability list
    const unlockedHtml = caps.unlocked.length
      ? caps.unlocked.map(c =>
          '<div class="hp-cap-row done"><span class="hp-cap-ic">✅</span><div><div>' + esc(c.fa) + '</div><div class="small muted">سطح ' + esc(c.level.toUpperCase()) + '</div></div></div>'
        ).join("")
      : '<p class="small muted">هنوز توانایی‌ای ثبت نشده است. اولین درس یا مکالمه را تمام کن تا اولین توانایی‌ات باز شود.</p>';

    const upcomingList = caps.items.filter(c => !c.unlocked).slice(0, 6);
    const upcomingHtml = upcomingList.map(c =>
      '<div class="hp-cap-row next"><span class="hp-cap-ic">🎯</span><div><div>' + esc(c.nextFa) + '</div><div class="small muted">سطح ' + esc(c.level.toUpperCase()) + '</div></div></div>'
    ).join("");

    const summaryCard = '<div class="card hp-path-summary">' +
      '<div class="hp-card-head">' +
        '<div><h3 style="margin:0">مسیر تو از Pre-A1 تا پیشرفته C2</h3><div class="small muted">جایگاه فعلی: <b>' + esc(curL.code) + '</b>' + (conf ? ' · تأییدشده: <b>' + esc(conf.code) + '</b>' : '') + '</div></div>' +
        '<span class="hp-count-pill">✨ ' + faNum(caps.unlocked.length) + ' توانایی</span>' +
      '</div>' +
      '<p class="small muted" style="margin:8px 0 0">روی هر سطح باز کلیک کن تا درس‌ها و مرحله‌هایش باز شود. قبولی در آزمون پایان هر سطح، سطح بعدی را باز می‌کند.</p>' +
    '</div>';

    const candoFullHtml = '<div class="card" id="hp-cando-full">' +
      '<div class="hp-card-head">' +
        '<h3>✨ توانایی‌هایی که به دست آوردی</h3>' +
        '<span class="hp-count-pill">' + faNum(caps.unlocked.length) + ' از ' + faNum(caps.total) + '</span>' +
      '</div>' +
      '<div class="hp-cap-list">' + unlockedHtml + '</div>' +
      (upcomingList.length ? '<h4 style="margin:16px 0 8px;font-size:15px">توانایی‌های پیشِ رو در مسیر</h4><div class="hp-cap-list">' + upcomingHtml + '</div>' : '') +
    '</div>';

    K.render(
      K.topBar("نقشهٔ مسیر") +
      placementBanner +
      summaryCard +
      '<div class="hp-roadmap" id="hp-roadmap">' + nodesHtml + '</div>' +
      '<div class="card"><button type="button" class="btn block" data-go="city-map">🗺️ نقشهٔ شهر زبان — مکان‌های بازشده با مهارت‌ها</button></div>' +
      candoFullHtml +
      K.navBar("path")
    );
  }

  /* ---------------- 3. Practice Hub («تمرین») — ALL Existing Features ---------------- */
  function renderPractice() {
    const due = K.srsDue().length;
    const p3Errs = (K.P && K.P.p3 && K.P.p3.errors)
      ? Object.values(K.P.p3.errors).reduce((a, e) => a + (e.count || 0), 0)
      : 0;
    const aefCard = window.LinguaAefHomeHtml ? window.LinguaAefHomeHtml() : "";
    const isTeen = K.P && K.P.kind === "teen";

    const sectionSpeak = '<div class="card"><h3>🗣️ مکالمه، شنیدن و تلفظ</h3><div class="grid2 tiles">' +
      '<button class="tile" data-go="tattoo-shop"><span class="tic">🖋️</span><b>انگلیسی تاتوشاپ</b><span class="small muted">۱۲ درس کاربردی کار در آمریکا</span></button>' +
      '<button class="tile" data-go="listen"><span class="tic">🎧</span><b>فقط گوش دادن</b><span class="small muted">مثل پادکست</span></button>' +
      '<button class="tile" data-go="dialogues"><span class="tic">🎭</span><b>نقش‌آفرینی</b><span class="small muted">گفتگوی چندمرحله‌ای</span></button>' +
      '<button class="tile" data-go="pronlab"><span class="tic">🎙️</span><b>آزمایشگاه تلفظ</b><span class="small muted">صداهای سخت</span></button>' +
      '<button class="tile" data-go="tutor"><span class="tic">🧑‍🏫</span><b>معلم هوشمند</b><span class="small muted">گفتگوی تعاملی</span></button>' +
    '</div></div>';

    const sectionSkills = '<div class="card"><h3>📚 واژگان، مرور و مهارت‌ها</h3><div class="grid2 tiles">' +
      '<button class="tile" data-go="review"><span class="tic">🔁</span><b>مرور فاصله‌دار</b><span class="small muted">' + faNum(due) + ' واژهٔ سررسیده</span></button>' +
      '<button class="tile" data-go="vocab"><span class="tic">📚</span><b>بانک واژگان</b><span class="small muted">' + faNum(Object.keys(K.P.srs).length) + ' واژه در یادگیری</span></button>' +
      '<button class="tile" data-go="mistakes"><span class="tic">🧩</span><b>بانک اشتباهات</b><span class="small muted">تمرین خطاهای پرتکرار</span></button>' +
      '<button class="tile" data-go="errors"><span class="tic">📒</span><b>دفترچهٔ خطاها</b><span class="small muted">' + faNum(p3Errs) + ' خطا ثبت شده</span></button>' +
      '<button class="tile" data-go="reading"><span class="tic">📖</span><b>درک مطلب</b><span class="small muted">متن سطح‌بندی‌شده</span></button>' +
      '<button class="tile" data-go="writing"><span class="tic">✍️</span><b>کارگاه نوشتن</b><span class="small muted">ارزیابی معلم</span></button>' +
      '<button class="tile" data-go="idioms"><span class="tic">💬</span><b>اصطلاحات روزمره</b><span class="small muted">گرامر یا اصطلاح؟</span></button>' +
      '<button class="tile" data-go="videos"><span class="tic">🎬</span><b>ویدئوهای آموزشی</b><span class="small muted">Exit West Institute</span></button>' +
    '</div></div>';

    const sectionTools = '<div class="card"><h3>🛠️ پیشرفت و ابزارها</h3><div class="grid2 tiles">' +
      '<button class="tile" data-go="placement"><span class="tic">🎯</span><b>آزمون تعیین سطح</b><span class="small muted">تشخیص سطح شروع</span></button>' +
      '<button class="tile" data-go="weekly-report"><span class="tic">🗓️</span><b>گزارش هفتگی</b><span class="small muted">دقایق، خطاها و پیشنهاد</span></button>' +
      '<button class="tile" data-go="dashboard"><span class="tic">📊</span><b>داشبورد پیشرفت</b><span class="small muted">نمودارها و مهارت‌ها</span></button>' +
      '<button class="tile" data-go="progress"><span class="tic">📈</span><b>پیشرفت من</b><span class="small muted">آزمون‌ها و نقاط ضعف</span></button>' +
      '<button class="tile" data-go="missions"><span class="tic">🚀</span><b>مأموریت‌ها</b><span class="small muted">تمرین موقعیت واقعی</span></button>' +
      '<button class="tile" data-go="cando"><span class="tic">✨</span><b>مهارت‌های هر درس</b><span class="small muted">فهرست جزئیات</span></button>' +
      '<button class="tile" data-go="plan"><span class="tic">🗓️</span><b>برنامهٔ روزانه</b><span class="small muted">۱۰ تا ۶۰ دقیقه</span></button>' +
      '<button class="tile" data-go="rewards"><span class="tic">🏅</span><b>پاداش‌ها</b><span class="small muted">نشان‌ها و زنجیره</span></button>' +
      '<button class="tile" data-go="focus"><span class="tic">🎵</span><b>استودیوی تمرکز</b><span class="small muted">موسیقی و زمان‌سنج</span></button>' +
      (isTeen
        ? '<button class="tile" data-go="teen"><span class="tic">🎨</span><b>بخش نوجوان</b><span class="small muted">بازی و داستان</span></button>'
        : '<button class="tile" data-go="parent"><span class="tic">👨‍👩‍👧</span><b>گزارش فرزند</b><span class="small muted">پیشرفت پروفایل نوجوان</span></button>') +
    '</div></div>';

    K.render(
      K.topBar("تمرین") +
      '<div class="hp-practice-intro"><p class="small muted" style="margin:0">همهٔ ابزارهای تمرین، مکالمه، واژگان و گزارش پیشرفت در یک جا.</p></div>' +
      (window.LinguaMotivation && window.LinguaMotivation.practiceSectionHtml ? window.LinguaMotivation.practiceSectionHtml() : "") +
      (window.LinguaMotivation && window.LinguaMotivation.streakStripHtml ? window.LinguaMotivation.streakStripHtml(false) : "") +
      aefCard +
      sectionSpeak +
      sectionSkills +
      sectionTools +
      K.navBar("practice")
    );
  }

  /* ---------------- Click Delegation ---------------- */
  document.addEventListener("click", async function (e) {
    const contBtn = e.target.closest("[data-hp-continue]");
    if (contBtn) {
      e.preventDefault();
      const target = contBtn.getAttribute("data-hp-continue");
      if (target === "next") {
        const nx = K.nextLesson();
        if (nx) {
          if (nx.kind === "lesson" && K.startLesson) { K.startLesson(nx.lesson.id); return; }
          if (nx.kind === "quiz" && K.startQuiz) { K.startQuiz(nx.stage.id); return; }
          if (nx.kind === "exam" && K.startExam) { K.startExam(nx.level.id); return; }
        }
        await K.go("path");
      } else {
        await launchStep(target);
      }
      return;
    }

    const skipBtn = e.target.closest("[data-hp-skip]");
    if (skipBtn) {
      e.preventDefault();
      e.stopPropagation();
      const sid = skipBtn.getAttribute("data-hp-skip");
      skipStepToday(sid);
      K.toast("این قدم برای امروز رد شد. هر وقت خواستی می‌توانی انجامش بدهی.");
      if (K.view && K.view.name === "home") renderHome();
      return;
    }

    const stepBtn = e.target.closest("[data-hp-step]");
    if (stepBtn) {
      e.preventDefault();
      const sid = stepBtn.getAttribute("data-hp-step");
      await launchStep(sid);
      return;
    }
  });

  /* ---------------- Public API ---------------- */
  window.LinguaHomePath = {
    PLAN_PREFIX,
    STEP_DEFS,
    CAPABILITIES,
    renderHome,
    renderPath,
    renderPractice,
    loadDailyPlan,
    saveDailyPlan,
    setStepStatus,
    skipStepToday,
    onActivity,
    launchStep,
    evaluateCapabilities,
    nextActionStep
  };
})();
