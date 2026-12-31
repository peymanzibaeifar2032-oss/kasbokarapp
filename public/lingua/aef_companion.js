/* LINGUA AI — American English File Companion Conversations UI & Interactive Studio (3.5.0) */
(function () {
  const K = window.LinguaCore;
  if (!K) return;
  const DATA = window.LINGUA_AEF_DIALOGUES || { books: [], dialogues: [] };
  const BOOKS = DATA.books || [];
  const DIALOGUES = DATA.dialogues || [];
  const BY_ID = {};
  DIALOGUES.forEach(d => { BY_ID[d.id] = d; });

  const esc = K.esc;
  const faNum = K.faNum;
  const isEn = () => !!(K.P && K.P.settings && K.P.settings.lang === "en");
  const num = (n) => isEn() ? String(n) : faNum(n);
  const tr = (fa, en) => isEn() ? en : fa;

  /* ---------------- User Rate Helper (Item 3) ---------------- */
  function userSavedRate() {
    const s = K.P && K.P.settings;
    if (s && +s.rate > 0) return +s.rate;
    if (s && s.speed === "slow") return 0.7;
    return 1.0;
  }

  /* ---------------- Isolated per-profile localStorage ---------------- */
  function storageKey() {
    const pid = (K.P && K.P.id) ? K.P.id : "guest";
    return "lingua_aef_progress_v1:" + pid;
  }
  function loadProgress() {
    try {
      const raw = localStorage.getItem(storageKey());
      const parsed = raw ? JSON.parse(raw) : null;
      return (parsed && typeof parsed === "object") ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  function saveProgress(map) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(map || {}));
    } catch (e) {}
  }
  function getItemProgress(id) {
    const all = loadProgress();
    return all[id] || { completed: false, quizBest: 0, quizTotal: 0, roleplayDone: false, activityLogged: false, lastAt: 0 };
  }
  function patchItemProgress(id, patch) {
    const all = loadProgress();
    const cur = all[id] || { completed: false, quizBest: 0, quizTotal: 0, roleplayDone: false, activityLogged: false, lastAt: 0 };
    all[id] = Object.assign({}, cur, patch, { lastAt: Date.now() });
    saveProgress(all);
    return all[id];
  }

  /* ---------------- Activity & Streak Recording (3.5.0 — at most once per calendar day per dialogue) ---------------- */
  function recordAefActivityDaily(id) {
    if (!id) return false;
    const dKey = K.todayKey();
    const prev = getItemProgress(id);
    if (prev.activityLoggedOn === dKey) return false;
    if (K.P) {
      if (!K.P.activity || typeof K.P.activity !== "object") K.P.activity = {};
      K.P.activity[dKey] = (K.P.activity[dKey] || 0) + 1;
      try { K.save(); } catch (e) {}
    }
    const days = Array.isArray(prev.activityDays) ? prev.activityDays.slice(-60) : [];
    if (!days.includes(dKey)) days.push(dKey);
    patchItemProgress(id, { activityLogged: true, activityLoggedOn: dKey, activityDays: days });
    return true;
  }
  const recordAefActivityOnce = recordAefActivityDaily;

  function statsAll() {
    const all = loadProgress();
    let done = 0;
    const byBook = {};
    BOOKS.forEach(b => { byBook[b.id] = { total: 0, done: 0 }; });
    DIALOGUES.forEach(d => {
      if (!byBook[d.bookId]) byBook[d.bookId] = { total: 0, done: 0 };
      byBook[d.bookId].total++;
      if (all[d.id] && all[d.id].completed) {
        done++;
        byBook[d.bookId].done++;
      }
    });
    return { total: DIALOGUES.length, done, byBook };
  }

  /* ---------------- Fisher-Yates MCQ shuffle (preserves exact key) ---------------- */
  function shuffleMcq(q) {
    const tagged = q.options.map((text, idx) => ({ text, isCorrect: idx === q.answer }));
    for (let i = tagged.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = tagged[i];
      tagged[i] = tagged[j];
      tagged[j] = tmp;
    }
    return {
      qEn: q.qEn,
      qFa: q.qFa,
      skill: q.skill || "comprehension",
      options: tagged.map(x => x.text),
      answer: tagged.findIndex(x => x.isCorrect),
      explainFa: q.explainFa,
      explainEn: q.explainEn
    };
  }

  /* ---------------- State ---------------- */
  const hubFilter = { book: "all", q: "" };
  const S = {
    id: null,
    tab: "listen",     // "listen" | "roleplay" | "practice"
    speed: 1.0,        // initialized from userSavedRate()
    slowMode: false,   // explicit slow toggle (0.75x) vs userSavedRate()
    prevRate: null,    // user's previous Audio.rate to restore after playback
    showFa: true,
    hideScript: false,
    playing: false,
    playIdx: -1,
    playToken: 0,
    rpRole: "B",
    rpStep: 0,
    rpRevealed: false,
    quizItems: [],
    quizChoices: {},
    quizChecked: false
  };

  function restorePrevRate() {
    const target = S.prevRate !== null ? S.prevRate : userSavedRate();
    S.prevRate = null;
    try { K.Audio.setRate(target); } catch (e) {}
  }

  function stopPlayback() {
    const wasPlaying = S.playing || S.playIdx !== -1 || S.prevRate !== null;
    S.playing = false;
    S.playIdx = -1;
    S.playToken++;
    if (wasPlaying) {
      try { K.Audio.stop(); } catch (e) {}
      restorePrevRate();
    }
  }

  function roleInfo(d, roleId) {
    return (d.roles || []).find(r => r.id === roleId) || { id: roleId, name: roleId, nameFa: roleId, accent: roleId === "A" ? "us" : "uk" };
  }

  function activeRate() {
    return S.slowMode ? 0.75 : (S.speed || userSavedRate());
  }

  /* 3.5.2: shared role voice options {accent, gender, pitchOffset}; falls back to accent only. */
  function roleVoice(d, roleId) {
    if (K.Audio && typeof K.Audio.roleVoiceOpts === "function") return K.Audio.roleVoiceOpts(d, roleId);
    const ri = roleInfo(d, roleId);
    return { accent: ri.accent, gender: ri.gender || null, pitchOffset: 0 };
  }

  function speakLine(text, accent, rateOverride, onDone, voice) {
    const r = rateOverride || activeRate();
    if (S.prevRate === null) {
      S.prevRate = (+K.Audio.rate > 0) ? +K.Audio.rate : userSavedRate();
    }
    try {
      K.Audio.setRate(r);
      const vopts = (voice && voice.gender) ? { gender: voice.gender, pitchOffset: voice.pitchOffset || 0 } : null;
      K.Audio.speak(text, false, (errCode) => {
        if (!S.playing) restorePrevRate();
        if (typeof onDone === "function") onDone(errCode || K.Audio.lastError || null);
      }, accent || "us", vopts);
    } catch (e) {
      if (!S.playing) restorePrevRate();
      if (typeof onDone === "function") onDone("playback");
    }
  }

  function playFullDialogue(d, startIdx) {
    stopPlayback();
    // Item 4: Check English voice availability BEFORE starting multi-line playback
    if (typeof K.Audio.hasEnglishVoice === "function" && !K.Audio.hasEnglishVoice()) {
      K.Audio.reportError("no_english_voice");
      renderDialogue({ preserveScroll: true });
      return;
    }
    S.prevRate = (+K.Audio.rate > 0) ? +K.Audio.rate : userSavedRate();
    S.playing = true;
    S.playIdx = startIdx || 0;
    const tok = ++S.playToken;

    function step() {
      if (!S.playing || tok !== S.playToken) return;
      if (S.playIdx >= d.turns.length) {
        S.playing = false;
        S.playIdx = -1;
        restorePrevRate();
        if ((startIdx || 0) === 0) recordAefActivityDaily(d.id);
        if (K.view.name === "aef-dialogue") renderDialogue({ preserveScroll: true });
        return;
      }
      if (K.view.name === "aef-dialogue") renderDialogue({ preserveScroll: true, scrollActiveIntoView: true, forceScroll: S.playIdx === (startIdx || 0) });
      const turn = d.turns[S.playIdx];
      const ri = roleVoice(d, turn.role);
      speakLine(turn.en, ri.accent, activeRate(), (errCode) => {
        if (!S.playing || tok !== S.playToken) return;
        // Item 4: On any TTS/voice error, stop immediately — never repeat errors for remaining lines!
        if (errCode) {
          stopPlayback();
          if (K.view.name === "aef-dialogue") renderDialogue({ preserveScroll: true });
          return;
        }
        S.playIdx++;
        setTimeout(step, 350);
      }, ri);
    }
    step();
  }

  function initDialogueState(id) {
    const d = BY_ID[id];
    if (!d) return false;
    const isNew = S.id !== id;
    if (isNew) {
      stopPlayback();
      S.id = id;
      S.tab = "listen";
      S.speed = userSavedRate();
      S.slowMode = false;
      S.hideScript = false;
      S.rpRole = "B";
      S.rpStep = 0;
      S.rpRevealed = false;
      S.quizItems = (d.quiz || []).map(shuffleMcq);
      S.quizChoices = {};
      S.quizChecked = false;
    }
    return isNew;
  }

  /* ---------------- Home Entry Card ---------------- */
  window.LinguaAefHomeHtml = function () {
    const st = statsAll();
    const pctVal = st.total ? Math.round((st.done / st.total) * 100) : 0;
    return '<div class="card aef-home-card" id="aef-home-card">' +
      '<div class="aef-home-top">' +
        '<span class="aef-badge">' + tr("سطح‌بندی‌شده · Pre-A1 تا C2", "Graded · Pre-A1 to C2") + '</span>' +
        '<span class="small muted">' + num(st.done) + ' / ' + num(st.total) + '</span>' +
      '</div>' +
      '<h3>🗣️ ' + tr("مکالمه‌های همراه تمرین سطح‌بندی‌شده", "Leveled Companion Dialogues") + '</h3>' +
      '<p class="small muted">' + tr(
        num(st.total) + " مکالمهٔ تألیفی سطح‌بندی‌شده از Starter (Pre-A1) تا Level 5 (C1) به‌علاوهٔ سطح مستقل پیشرفته C2 — با پخش صوتی، نقش‌آفرینی تعاملی، عبارات کلیدی و آزمون درک مطلب، استنباط و لحن.",
        st.total + " original leveled dialogues from Starter (Pre-A1) to Level 5 (C1) plus an independent Advanced C2 level — with audio, interactive roleplay, key phrases, and comprehension, inference & tone checks."
      ) + '</p>' +
      '<div class="bar" style="margin:8px 0"><i style="width:' + pctVal + '%"></i></div>' +
      '<div class="aef-chips">' + BOOKS.map(b => '<span class="aef-chip">' + esc(b.code) + ' · ' + esc(b.cefr) + '</span>').join("") + '</div>' +
      '<button class="btn pri block" style="margin-top:10px" data-go="aef">' + tr("شروع مکالمه‌های همراه", "Open Companion Dialogues") + '</button>' +
    '</div>';
  };

  /* ---------------- Hub Screen ---------------- */
  function screenAefHub(opts) {
    stopPlayback();
    const preserve = !!(opts && opts.preserveScroll);
    const savedY = preserve ? window.scrollY : 0;
    const st = statsAll();
    const allProg = loadProgress();
    const qRaw = hubFilter.q.trim();
    const q = qRaw.toLowerCase();
    const list = DIALOGUES.filter(d => {
      if (hubFilter.book !== "all" && d.bookId !== hubFilter.book) return false;
      if (!q) return true;
      return d.titleEn.toLowerCase().includes(q) ||
        d.titleFa.includes(qRaw) ||
        d.unit.toLowerCase().includes(q) ||
        d.focusEn.toLowerCase().includes(q) ||
        d.focusFa.includes(qRaw) ||
        d.phrases.some(p => p.en.toLowerCase().includes(q) || p.fa.includes(qRaw));
    });

    const bookTabs = '<div class="aef-book-tabs">' +
      '<button class="aef-btab ' + (hubFilter.book === "all" ? "on" : "") + '" data-aef-book="all">' + tr("همه", "All") + ' (' + num(st.total) + ')</button>' +
      BOOKS.map(b => {
        const bs = st.byBook[b.id] || { total: 0, done: 0 };
        return '<button class="aef-btab ' + (hubFilter.book === b.id ? "on" : "") + '" data-aef-book="' + esc(b.id) + '">' +
          esc(b.code) + ' <span class="aef-cefr">' + esc(b.cefr) + '</span> (' + num(bs.done) + '/' + num(bs.total) + ')' +
        '</button>';
      }).join("") +
    '</div>';

    const activeBook = BOOKS.find(b => b.id === hubFilter.book);
    const bookDesc = activeBook ? '<div class="card small muted" style="margin-top:8px">' + esc(isEn() ? activeBook.descEn : activeBook.descFa) + '</div>' : "";

    const cards = list.map(d => {
      const pr = allProg[d.id];
      const done = !!(pr && pr.completed);
      const rp = !!(pr && pr.roleplayDone);
      return '<button class="card aef-item ' + (done ? "done" : "") + '" data-aef-open="' + esc(d.id) + '">' +
        '<div class="aef-item-top">' +
          '<span class="tag">' + esc(d.cefr) + '</span>' +
          '<span class="small muted">' + esc(d.unit) + '</span>' +
          (done ? '<span class="aef-done-pill">✅ ' + tr("تکمیل‌شده", "Done") + '</span>' : '') +
        '</div>' +
        '<div class="aef-item-title">' + esc(isEn() ? d.titleEn : d.titleFa) + '</div>' +
        '<div class="en small muted" dir="ltr">' + esc(isEn() ? d.titleFa : d.titleEn) + '</div>' +
        '<div class="small muted" style="margin-top:6px">🎯 ' + esc(isEn() ? d.focusEn : d.focusFa) + '</div>' +
        '<div class="aef-item-meta small muted">' +
          '<span>💬 ' + num(d.turns.length) + ' ' + tr("نوبت", "turns") + '</span>' +
          '<span>📌 ' + num(d.phrases.length) + ' ' + tr("عبارت", "phrases") + '</span>' +
          '<span>📝 ' + num(d.quiz.length) + ' ' + tr("سؤال", "Qs") + '</span>' +
          (rp ? '<span>🎭 ✓</span>' : '') +
          (pr && pr.quizTotal ? '<span>🏆 ' + num(pr.quizBest) + '/' + num(pr.quizTotal) + '</span>' : '') +
        '</div>' +
      '</button>';
    }).join("");

    K.render(
      K.topBar(tr("مکالمه‌های سطح‌بندی‌شده", "Graded Conversations"), "home") +
      '<div class="hero" id="aef-hub">' +
        '<h1>🗣️ ' + tr("مکالمه‌های همراه تمرین سطح‌بندی‌شده", "Leveled Companion Conversations") + '</h1>' +
        '<p>' + tr(
          "مکالمه‌های تألیفی از Starter تا Level 5 (C1) به‌علاوهٔ سطح مستقل پیشرفته C2 — گوش بده، نقش‌آفرینی کن و عبارات واقعی را مسلط شو.",
          "Original practice dialogues from Starter through Level 5 (C1) plus an independent Advanced C2 level — listen, roleplay, and master natural spoken English."
        ) + '</p>' +
        '<div class="small" style="margin-top:6px">' + tr("پیشرفت کل:", "Overall progress:") + ' <b>' + num(st.done) + ' / ' + num(st.total) + '</b></div>' +
      '</div>' +
      bookTabs +
      bookDesc +
      '<input id="aef-search" class="search" placeholder="' + tr("جستجو در موضوع، گرامر یا عبارات...", "Search topic, grammar, or phrases...") + '" value="' + esc(hubFilter.q) + '">' +
      '<div class="small muted" style="margin:6px 2px">' + num(list.length) + ' ' + tr("مکالمه", "dialogues") + '</div>' +
      (cards || '<div class="card small muted">' + tr("مکالمه‌ای با این جستجو پیدا نشد.", "No dialogues matched your search.") + '</div>') +
      K.navBar("home"),
      { preserveScroll: preserve }
    );
    if (preserve) window.scrollTo(0, savedY);
  }

  /* ---------------- Dialogue Screen ---------------- */
  function skillBadge(skill) {
    if (skill === "inference") return '<span class="aef-skill-tag">🧠 ' + tr("استنباط", "Inference") + '</span>';
    if (skill === "tone") return '<span class="aef-skill-tag">🎭 ' + tr("لحن و نگرش", "Tone") + '</span>';
    return '<span class="aef-skill-tag">📖 ' + tr("درک مطلب", "Comprehension") + '</span>';
  }

  function renderListenTab(d) {
    const curRate = activeRate();
    const rateLabel = S.slowMode ? "🐢 0.75×" : ("⚡ " + (curRate === 1 ? "1.0" : curRate) + "×");
    const controls = '<div class="card aef-controls">' +
      '<div class="row">' +
        (S.playing
          ? '<button class="btn pri" data-aef-act="stop">⏹ ' + tr("توقف پخش", "Stop") + '</button>'
          : '<button class="btn pri" data-aef-act="play-all">▶ ' + tr("پخش کل مکالمه", "Play Full Dialogue") + '</button>') +
        '<button class="btn ' + (S.slowMode ? "pri" : "") + '" data-aef-act="toggle-speed">' + rateLabel + '</button>' +
        '<button class="btn" data-aef-act="toggle-fa">' +
          (S.showFa ? tr("🙈 مخفی فارسی", "🙈 Hide Persian") : tr("👁️ نمایش فارسی", "👁️ Show Persian")) +
        '</button>' +
      '</div>' +
    '</div>';

    const bubbles = d.turns.map((t, idx) => {
      const ri = roleInfo(d, t.role);
      const isActive = S.playing && S.playIdx === idx;
      return '<div class="aef-turn aef-role-' + esc(t.role) + (isActive ? " active" : "") + '" data-aef-turn="' + idx + '">' +
        '<div class="aef-turn-head">' +
          '<b>' + esc(isEn() ? ri.name : (ri.nameFa + " (" + ri.name + ")")) + '</b>' +
          '<div class="aef-turn-btns">' +
            '<button class="btn small-btn" data-aef-say="' + idx + '" data-aef-slow="0" aria-label="Play line">🔊</button>' +
            '<button class="btn small-btn" data-aef-say="' + idx + '" data-aef-slow="1" aria-label="Play slow">🐢</button>' +
          '</div>' +
        '</div>' +
        '<div class="en aef-en" dir="ltr">' + esc(t.en) + '</div>' +
        (S.showFa ? '<div class="aef-fa small muted">' + esc(t.fa) + '</div>' : '') +
      '</div>';
    }).join("");

    const baHtml = (window.LinguaMotivation && window.LinguaMotivation.beforeAfterHtml)
      ? window.LinguaMotivation.beforeAfterHtml(d.id, S.hideScript)
      : "";
    const scriptBody = S.hideScript
      ? '<div class="card mot-blind-box" id="aef-blind-box">' +
          '<div class="mot-blind-ico">🙈</div>' +
          '<b>' + tr("حالت گوش دادن بدون متن فعال است", "Blind Listening Mode Active") + '</b>' +
          '<p class="small muted" style="margin:6px 0 10px">' + tr("اول مکالمه را پخش کن و فقط با گوش بسنج چقدر می‌فهمی، سپس در بخش «قبل از تمرین» ثبت کن.", "Play the dialogue without reading first, then save your Before self-assessment above.") + '</p>' +
          '<button type="button" class="btn" data-aef-act="toggle-blind">👁️ ' + tr("نمایش متن مکالمه", "Show Dialogue Script") + '</button>' +
        '</div>'
      : '<div class="aef-turns">' + bubbles + '</div>';
    return controls + baHtml + scriptBody;
  }

  function renderRoleplayTab(d) {
    const rA = roleInfo(d, "A");
    const rB = roleInfo(d, "B");
    const total = d.turns.length;
    const step = Math.max(0, Math.min(S.rpStep, total - 1));
    const cur = d.turns[step];
    const isUser = cur.role === S.rpRole;
    const curRole = roleInfo(d, cur.role);
    const doneAll = step === total - 1 && (!isUser || S.rpRevealed);

    let stageHtml = "";
    if (!isUser) {
      stageHtml = '<div class="card aef-rp-card partner">' +
        '<div class="small muted">' + tr("نوبت طرف مقابل:", "Partner's turn:") + ' <b>' + esc(isEn() ? curRole.name : curRole.nameFa) + '</b></div>' +
        '<div class="en aef-rp-en" dir="ltr">' + esc(cur.en) + '</div>' +
        (S.showFa ? '<div class="small muted">' + esc(cur.fa) + '</div>' : '') +
        '<div class="row" style="margin-top:10px">' +
          '<button class="btn" data-aef-say="' + step + '" data-aef-slow="0">🔊 ' + tr("پخش مجدد", "Replay") + '</button>' +
          '<button class="btn" data-aef-say="' + step + '" data-aef-slow="1">🐢 0.75×</button>' +
        '</div>' +
      '</div>';
    } else {
      stageHtml = '<div class="card aef-rp-card user">' +
        '<div class="small muted">🎤 ' + tr("نوبت شماست:", "Your turn:") + ' <b>' + esc(isEn() ? curRole.name : curRole.nameFa) + '</b></div>' +
        '<div class="aef-rp-cue">' + tr("این جمله را اول به انگلیسی بلند بگو:", "Say this aloud in English first:") + '</div>' +
        '<div class="aef-rp-fa">' + esc(cur.fa) + '</div>' +
        (S.rpRevealed
          ? '<div class="aef-rp-reveal">' +
              '<div class="en aef-rp-en" dir="ltr">' + esc(cur.en) + '</div>' +
              '<div class="row" style="margin-top:8px">' +
                '<button class="btn" data-aef-say="' + step + '" data-aef-slow="0">🔊 ' + tr("شنیدن و تکرار", "Listen & Shadow") + '</button>' +
                '<button class="btn" data-aef-say="' + step + '" data-aef-slow="1">🐢 0.75×</button>' +
                '<button class="btn" data-aef-act="rp-hide">🙈 ' + tr("مخفی کردن", "Hide") + '</button>' +
              '</div>' +
            '</div>'
          : '<button class="btn pri block" style="margin-top:10px" data-aef-act="rp-reveal">👁️ ' + tr("نمایش جملهٔ انگلیسی برای مقایسه", "Reveal English Line") + '</button>') +
      '</div>';
    }

    return '<div class="card">' +
      '<div class="small muted" style="margin-bottom:6px">' + tr("نقش خودت را انتخاب کن:", "Choose your role:") + '</div>' +
      '<div class="row">' +
        '<button class="btn ' + (S.rpRole === "A" ? "pri" : "") + '" style="flex:1" data-aef-role="A">' + tr("نقش A:", "Role A:") + ' ' + esc(isEn() ? rA.name : rA.nameFa) + '</button>' +
        '<button class="btn ' + (S.rpRole === "B" ? "pri" : "") + '" style="flex:1" data-aef-role="B">' + tr("نقش B:", "Role B:") + ' ' + esc(isEn() ? rB.name : rB.nameFa) + '</button>' +
      '</div>' +
      '<div class="small muted" style="margin-top:8px">' + tr("مرحله", "Turn") + ' ' + num(step + 1) + ' ' + tr("از", "of") + ' ' + num(total) + '</div>' +
      '<div class="bar" style="margin-top:4px"><i style="width:' + Math.round(((step + 1) / total) * 100) + '%"></i></div>' +
    '</div>' +
    stageHtml +
    '<div class="row" style="margin-top:8px">' +
      '<button class="btn" data-aef-act="rp-prev"' + (step === 0 ? " disabled" : "") + '>◀ ' + tr("قبلی", "Prev") + '</button>' +
      (step < total - 1
        ? '<button class="btn pri" style="flex:1" data-aef-act="rp-next">' + tr("مرحلهٔ بعدی", "Next Turn") + ' ▶</button>'
        : '<button class="btn pri" style="flex:1" data-aef-act="rp-finish">' + (doneAll ? "🎉 " : "") + tr("ثبت پایان نقش‌آفرینی", "Finish Roleplay") + '</button>') +
      '<button class="btn" data-aef-act="rp-reset">↺</button>' +
    '</div>';
  }

  function renderPracticeTab(d) {
    const phrasesHtml = '<div class="card"><h3>📌 ' + tr("عبارات کلیدی این مکالمه", "Key Expressions") + '</h3>' +
      d.phrases.map((p, i) => '<div class="aef-phrase">' +
        '<div class="aef-phrase-top">' +
          '<b class="en" dir="ltr">' + esc(p.en) + '</b>' +
          '<button class="btn small-btn" data-aef-phrase="' + i + '" aria-label="Play phrase">🔊</button>' +
        '</div>' +
        '<div class="small">' + esc(p.fa) + '</div>' +
        '<div class="small muted">' + esc(isEn() ? p.noteEn : p.noteFa) + '</div>' +
      '</div>').join("") +
    '</div>';

    const qs = S.quizItems || [];
    let score = 0;
    const quizCards = qs.map((q, qi) => {
      const picked = S.quizChoices[qi];
      if (S.quizChecked && picked === q.answer) score++;
      const opts = q.options.map((o, oi) => {
        let cls = "";
        if (S.quizChecked) {
          if (oi === q.answer) cls = "good";
          else if (oi === picked) cls = "wrong";
        } else if (oi === picked) {
          cls = "sel";
        }
        return '<button class="opt ' + cls + '" data-aef-q="' + qi + '" data-aef-o="' + oi + '"' + (S.quizChecked ? " disabled" : "") + '><span class="en" dir="ltr">' + esc(o) + '</span></button>';
      }).join("");
      return '<div class="aef-qcard">' +
        '<div class="aef-qhead"><span class="small muted">' + tr("سؤال", "Question") + ' ' + num(qi + 1) + '</span>' + skillBadge(q.skill) + '</div>' +
        '<div class="en" dir="ltr" style="font-weight:600;margin:4px 0">' + esc(q.qEn) + '</div>' +
        '<div class="small muted" style="margin-bottom:8px">' + esc(q.qFa) + '</div>' +
        '<div class="opts">' + opts + '</div>' +
        (S.quizChecked ? '<div class="feedback ' + (picked === q.answer ? "ok" : "bad") + '" style="margin-top:8px">' + esc(isEn() ? q.explainEn : q.explainFa) + '</div>' : '') +
      '</div>';
    }).join("");

    const allAnswered = qs.length > 0 && qs.every((_, qi) => S.quizChoices[qi] !== undefined);
    const quizFooter = S.quizChecked
      ? '<div class="feedback info" id="aef-quiz-score">' + tr("نتیجهٔ آزمون کوتاه:", "Quick check score:") + ' <b>' + num(score) + ' / ' + num(qs.length) + '</b></div>' +
        '<button class="btn block" style="margin-top:8px" data-aef-act="quiz-retry">🔀 ' + tr("تکرار با ترتیب جدید گزینه‌ها", "Retry with Shuffled Options") + '</button>'
      : '<button class="btn pri block" data-aef-act="quiz-check"' + (allAnswered ? "" : " disabled") + '>' + tr("بررسی پاسخ‌ها", "Check Answers") + '</button>';

    return phrasesHtml +
      '<div class="card" id="aef-quiz"><h3>📝 ' + tr("آزمون درک مطلب، استنباط و لحن", "Comprehension, Inference & Tone Check") + '</h3>' +
        quizCards + quizFooter +
      '</div>';
  }

  function renderDialogue(opts) {
    const d = BY_ID[S.id];
    if (!d) return screenAefHub();
    const preserve = !!(opts && opts.preserveScroll);
    const savedY = preserve ? window.scrollY : 0;
    const pr = getItemProgress(d.id);
    const tabs = '<div class="aef-mode-tabs">' +
      '<button class="aef-mtab ' + (S.tab === "listen" ? "on" : "") + '" data-aef-tab="listen">🎧 ' + tr("مکالمه و صوت", "Listen") + '</button>' +
      '<button class="aef-mtab ' + (S.tab === "roleplay" ? "on" : "") + '" data-aef-tab="roleplay">🎭 ' + tr("نقش‌آفرینی", "Roleplay") + '</button>' +
      '<button class="aef-mtab ' + (S.tab === "practice" ? "on" : "") + '" data-aef-tab="practice">📌 ' + tr("عبارات و آزمون", "Phrases & Quiz") + '</button>' +
    '</div>';

    let body = "";
    if (S.tab === "listen") body = renderListenTab(d);
    else if (S.tab === "roleplay") body = renderRoleplayTab(d);
    else body = renderPracticeTab(d);

    const completeBtn = '<div class="card">' +
      '<button class="btn ' + (pr.completed ? "" : "pri") + ' block" data-aef-act="toggle-done">' +
        (pr.completed ? "✅ " + tr("تکمیل‌شده (لغو علامت)", "Completed (Mark Incomplete)") : "✓ " + tr("علامت‌گذاری به‌عنوان تکمیل‌شده", "Mark Dialogue as Completed")) +
      '</button>' +
    '</div>';

    K.render(
      K.topBar(isEn() ? d.titleEn : d.titleFa, "aef") +
      '<div class="card aef-dlg-head" id="aef-dialogue-view">' +
        '<div class="aef-item-top"><span class="tag">' + esc(d.cefr) + '</span><span class="small muted">' + esc(d.unit) + '</span>' +
          (pr.completed ? '<span class="aef-done-pill">✅</span>' : '') + '</div>' +
        '<h2 style="margin:6px 0 2px">' + esc(isEn() ? d.titleEn : d.titleFa) + '</h2>' +
        '<div class="en small muted" dir="ltr">' + esc(isEn() ? d.titleFa : d.titleEn) + '</div>' +
        '<p class="small" style="margin:8px 0 4px">' + esc(isEn() ? d.situationEn : d.situationFa) + '</p>' +
        '<div class="small muted">🎯 <b>' + tr("تمرکز:", "Focus:") + '</b> ' + esc(isEn() ? d.focusEn : d.focusFa) + '</div>' +
      '</div>' +
      tabs +
      body +
      (window.LinguaSmart ? window.LinguaSmart.roleplayCardHtml({ contextType: "dialogue", id: d.id }) : "") +
      completeBtn +
      K.navBar("home"),
      { preserveScroll: preserve }
    );
    if (preserve) {
      if (window.LinguaScroll) window.LinguaScroll.markProgrammatic(250);
      window.scrollTo(0, savedY);
    }
    if (opts && opts.scrollActiveIntoView) {
      const activeEl = document.querySelector(".aef-turn.active");
      if (activeEl && window.LinguaScroll) {
        window.LinguaScroll.centerActive(activeEl, { scope: "aef:" + S.id, key: String(S.playIdx), force: !!(opts && opts.forceScroll) });
      }
    }
  }

  function screenAefDialogue(v) {
    const id = (v && v.id) || S.id || (DIALOGUES[0] && DIALOGUES[0].id);
    initDialogueState(id);
    if (v && v.tab && (v.tab === "listen" || v.tab === "roleplay" || v.tab === "practice")) S.tab = v.tab;
    renderDialogue({ preserveScroll: false });
  }

  /* ---------------- Routes, Stop & Back Handlers ---------------- */
  window.LinguaAefRoutes = {
    aef: screenAefHub,
    "aef-dialogue": screenAefDialogue
  };
  window.LinguaAefStop = stopPlayback;
  window.LinguaAefBack = function () {
    if (K.view.name === "aef-dialogue") {
      stopPlayback();
      K.go("aef");
      return true;
    }
    if (K.view.name === "aef") {
      stopPlayback();
      K.go("home");
      return true;
    }
    return false;
  };
  window.LinguaAefAPI = {
    books: BOOKS,
    dialogues: DIALOGUES,
    shuffleMcq,
    storageKey,
    loadProgress,
    stopPlayback,
    recordDailyActivity: recordAefActivityDaily,
    getState: () => ({ id: S.id, tab: S.tab, playing: S.playing, playIdx: S.playIdx, speed: S.speed, slowMode: S.slowMode, hideScript: S.hideScript, activeRate: activeRate() })
  };

  /* ---------------- Event Delegation ---------------- */
  document.addEventListener("click", function (e) {
    // Sync AEF speed when user changes global audio bar speed
    const globalSp = e.target.closest("[data-p3='speed']");
    if (globalSp) {
      const v = parseFloat(globalSp.getAttribute("data-v"));
      if (v > 0) { S.speed = v; S.slowMode = false; }
      return;
    }

    const bTab = e.target.closest("[data-aef-book]");
    if (bTab) {
      hubFilter.book = bTab.getAttribute("data-aef-book");
      screenAefHub({ preserveScroll: false });
      return;
    }
    const openBtn = e.target.closest("[data-aef-open]");
    if (openBtn) {
      const id = openBtn.getAttribute("data-aef-open");
      K.go("aef-dialogue", { id });
      return;
    }
    const mTab = e.target.closest("[data-aef-tab]");
    if (mTab) {
      stopPlayback();
      S.tab = mTab.getAttribute("data-aef-tab");
      renderDialogue({ preserveScroll: true });
      return;
    }
    const sayBtn = e.target.closest("[data-aef-say]");
    if (sayBtn) {
      const d = BY_ID[S.id]; if (!d) return;
      const idx = Number(sayBtn.getAttribute("data-aef-say"));
      const slow = sayBtn.getAttribute("data-aef-slow") === "1";
      const turn = d.turns[idx]; if (!turn) return;
      stopPlayback();
      const ri = roleVoice(d, turn.role);
      speakLine(turn.en, ri.accent, slow ? 0.75 : activeRate(), null, ri);
      return;
    }
    const phrBtn = e.target.closest("[data-aef-phrase]");
    if (phrBtn) {
      const d = BY_ID[S.id]; if (!d) return;
      const p = d.phrases[Number(phrBtn.getAttribute("data-aef-phrase"))];
      if (!p) return;
      stopPlayback();
      speakLine(p.en, "us", activeRate());
      return;
    }
    const roleBtn = e.target.closest("[data-aef-role]");
    if (roleBtn) {
      stopPlayback();
      S.rpRole = roleBtn.getAttribute("data-aef-role");
      S.rpStep = 0;
      S.rpRevealed = false;
      renderDialogue({ preserveScroll: true });
      return;
    }
    const optBtn = e.target.closest("[data-aef-q]");
    if (optBtn && !S.quizChecked) {
      const qi = Number(optBtn.getAttribute("data-aef-q"));
      const oi = Number(optBtn.getAttribute("data-aef-o"));
      S.quizChoices[qi] = oi;
      renderDialogue({ preserveScroll: true });
      return;
    }
    const actEl = e.target.closest("[data-aef-act]");
    if (!actEl) return;
    const act = actEl.getAttribute("data-aef-act");
    const d = BY_ID[S.id];
    if (!d) return;

    if (act === "play-all") { if (window.LinguaScroll) window.LinguaScroll.clearManualCooldown(); playFullDialogue(d, 0); return; }
    if (act === "stop") { stopPlayback(); renderDialogue({ preserveScroll: true }); return; }
    if (act === "toggle-speed") { S.slowMode = !S.slowMode; renderDialogue({ preserveScroll: true }); return; }
    if (act === "toggle-fa") { S.showFa = !S.showFa; renderDialogue({ preserveScroll: true }); return; }
    if (act === "toggle-blind") { S.hideScript = !S.hideScript; renderDialogue({ preserveScroll: true }); return; }
    if (act === "rp-reveal") { S.rpRevealed = true; renderDialogue({ preserveScroll: true }); return; }
    if (act === "rp-hide") { S.rpRevealed = false; renderDialogue({ preserveScroll: true }); return; }
    if (act === "rp-prev") {
      stopPlayback();
      S.rpStep = Math.max(0, S.rpStep - 1);
      S.rpRevealed = false;
      renderDialogue({ preserveScroll: true });
      return;
    }
    if (act === "rp-next") {
      stopPlayback();
      S.rpStep = Math.min(d.turns.length - 1, S.rpStep + 1);
      S.rpRevealed = false;
      renderDialogue({ preserveScroll: true });
      const nextTurn = d.turns[S.rpStep];
      if (nextTurn && nextTurn.role !== S.rpRole) {
        const ri = roleVoice(d, nextTurn.role);
        speakLine(nextTurn.en, ri.accent, activeRate(), null, ri);
      }
      return;
    }
    if (act === "rp-reset") {
      stopPlayback();
      S.rpStep = 0;
      S.rpRevealed = false;
      renderDialogue({ preserveScroll: true });
      return;
    }
    if (act === "rp-finish") {
      stopPlayback();
      patchItemProgress(d.id, { roleplayDone: true, completed: true });
      if (window.LinguaSmart) {
        window.LinguaSmart.ingestConversation(d);
        if (window.LinguaSmart.recordRoleplayHistory) {
          window.LinguaSmart.recordRoleplayHistory({
            contextId: d.id,
            contextType: "dialogue",
            title: d.titleFa || d.titleEn,
            turns: Array.isArray(d.turns) ? d.turns.length : 0,
            mode: "offline",
            mistakesCount: 0
          });
        }
      }
      if (window.LinguaHomePath) window.LinguaHomePath.onActivity("speak", d.id);
      recordAefActivityOnce(d.id);
      K.toast(tr("عالی! نقش‌آفرینی این مکالمه ثبت شد.", "Awesome! Roleplay completed."));
      renderDialogue({ preserveScroll: true });
      return;
    }
    if (act === "quiz-check") {
      S.quizChecked = true;
      let sc = 0;
      if (window.LinguaSmart) { window.LinguaSmart.ingestConversation(d); }
      S.quizItems.forEach((q, qi) => {
        if (S.quizChoices[qi] === q.answer) sc++;
        else if (window.LinguaSmart && q && Array.isArray(q.options)) {
          const rightEn = q.options[q.answer] || "";
          const matchLine = ((d.phrases || []).concat(d.turns || [])).find((it) => it && it.en && String(it.en).trim().toLowerCase() === String(rightEn).trim().toLowerCase());
          window.LinguaSmart.ingestMistake({
            en: rightEn,
            meaningFa: (matchLine && matchLine.fa) ? matchLine.fa : "",
            explainFa: q.explainFa || q.qFa || "",
            wrong: q.options[S.quizChoices[qi]] || "",
            source: "dialogue",
            sourceId: d.id,
            sourceLabel: d.titleFa || d.titleEn
          });
        }
      });
      const prev = getItemProgress(d.id);
      const best = Math.max(prev.quizBest || 0, sc);
      const passedQuiz = sc >= Math.ceil(S.quizItems.length * 0.66);
      patchItemProgress(d.id, {
        quizBest: best,
        quizTotal: S.quizItems.length,
        completed: prev.completed || passedQuiz
      });
      if (passedQuiz) recordAefActivityOnce(d.id);
      renderDialogue({ preserveScroll: true });
      return;
    }
    if (act === "quiz-retry") {
      S.quizItems = (d.quiz || []).map(shuffleMcq);
      S.quizChoices = {};
      S.quizChecked = false;
      renderDialogue({ preserveScroll: true });
      return;
    }
    if (act === "toggle-done") {
      const prev = getItemProgress(d.id);
      const nextDone = !prev.completed;
      patchItemProgress(d.id, { completed: nextDone });
      // 3.5.0: Manual completion toggle must NOT record daily activity or streak.
      renderDialogue({ preserveScroll: true });
      return;
    }
  });

  let aefSearchTimer = null;
  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "aef-search") {
      hubFilter.q = e.target.value;
      clearTimeout(aefSearchTimer);
      aefSearchTimer = setTimeout(() => {
        if (K.view.name !== "aef") return;
        screenAefHub({ preserveScroll: true });
        const inp = document.getElementById("aef-search");
        if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
      }, 200);
    }
  });
})();
