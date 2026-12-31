/* LINGUA AI v3.10.0 — Tattoo Shop English Track («🖋️ انگلیسی تاتوشاپ»)
 * Additive, offline-first career track for working in a US tattoo shop.
 * Reuses LinguaCore, LinguaScroll, LinguaVoiceInput, LinguaSmart (SRS), and Phase3 word alignment.
 * Strict app rules: no lottery, no pressure timers, no guilt messages, no fake pronunciation score.
 */
(function () {
  "use strict";

  const STORAGE_PREFIX = "lingua_tattoo_shop_v1:";

  const K = () => window.LinguaCore;
  const D = () => window.LinguaPhase3Debug || {};
  const dataRoot = () => window.TATTOO_SHOP_TRACK_DATA || { units: [] };
  const units = () => (dataRoot().units || []);
  const unitById = (id) => units().find((u) => u.id === id) || null;
  const isEnUi = () => !!(K() && K().P && K().P.settings && K().P.settings.lang === "en");
  const tr = (faText, enText) => (isEnUi() ? enText : faText);
  const esc = (s) => (K() && K().esc ? K().esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
  const faNum = (n) => (K() && K().faNum ? K().faNum(n) : String(n));

  /* ---------------- Per-profile localStorage persistence ---------------- */
  function profileId(pid) {
    if (pid) return String(pid);
    const core = K();
    return (core && core.P && core.P.id) ? String(core.P.id) : "default";
  }

  function storageKey(pid) {
    return STORAGE_PREFIX + profileId(pid);
  }

  function emptyProgress() {
    return { v: 1, units: {}, srsAdded: {}, updatedAt: 0 };
  }

  function loadProgress(pid) {
    try {
      const raw = localStorage.getItem(storageKey(pid));
      if (!raw) return emptyProgress();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return emptyProgress();
      if (!parsed.units || typeof parsed.units !== "object") parsed.units = {};
      if (!parsed.srsAdded || typeof parsed.srsAdded !== "object") parsed.srsAdded = {};
      return parsed;
    } catch (e) {
      return emptyProgress();
    }
  }

  function saveProgress(prog, pid) {
    try {
      prog.updatedAt = Date.now();
      localStorage.setItem(storageKey(pid), JSON.stringify(prog));
    } catch (e) {}
  }

  function unitRec(prog, uid) {
    if (!prog.units[uid]) {
      prog.units[uid] = {
        vocabSeen: {},
        dialoguesPlayed: {},
        phrasesSeen: {},
        roleplayDone: false,
        quizDone: false,
        quizBest: 0,
        completed: false,
        updatedAt: 0
      };
    }
    return prog.units[uid];
  }

  function stats(pid) {
    const prog = loadProgress(pid);
    const list = units();
    let completed = 0;
    let started = 0;
    let sentenceCount = 0;
    let dialogueCount = 0;
    list.forEach((u) => {
      const r = prog.units[u.id];
      if (r && r.completed) completed++;
      if (r && (r.completed || r.quizDone || r.roleplayDone || Object.keys(r.vocabSeen || {}).length || Object.keys(r.dialoguesPlayed || {}).length)) started++;
      sentenceCount += (u.vocab || []).length + (u.phrases || []).length;
      (u.dialogues || []).forEach((d) => { dialogueCount++; sentenceCount += (d.lines || []).length; });
      if (u.roleplay && Array.isArray(u.roleplay.turns)) sentenceCount += u.roleplay.turns.length * 2;
    });
    return {
      totalUnits: list.length,
      completedUnits: completed,
      startedUnits: started,
      totalSentences: sentenceCount,
      totalDialogues: dialogueCount,
      srsAddedCount: Object.keys(prog.srsAdded || {}).length
    };
  }

  /* ---------------- Runtime UI state ---------------- */
  const UI = {
    levelFilter: "ALL",
    unitId: null,
    tab: "vocab", // vocab | dialogue | phrases | roleplay | quiz
    dlgIdx: 0,
    dlgPlaying: false,
    dlgSlow: false,
    dlgLineIdx: -1,
    dlgToken: 0,
    rpIdx: 0,
    rpBlind: false,
    rpInput: "",
    rpFeedback: null, // { words, pct, ok, weakEn, weakFa }
    rpWeakList: [],
    quizIdx: 0,
    quizSelected: -1,
    quizChecked: false,
    quizAnswers: {}, // idx -> { selected, ok }
    quizFinished: false
  };

  function stopDialogue() {
    UI.dlgToken++;
    UI.dlgPlaying = false;
    UI.dlgLineIdx = -1;
    try { if (K() && K().Audio) K().Audio.stop(); } catch (e) {}
  }

  function speakText(text, slow, gender, onDone) {
    if (!K() || !K().Audio) { if (onDone) onDone(); return; }
    const g = gender === "f" ? "female" : "male";
    K().Audio.speak(String(text || ""), {
      slow: !!slow,
      accent: "us",
      gender: g,
      onDone: onDone || function () {}
    });
  }

  /* ---------------- Smart Review (SRS) helper ---------------- */
  function addItemToSrs(enText, faText, unitTitleFa) {
    const cleanEn = String(enText || "").trim();
    if (!cleanEn) return false;
    let added = false;
    if (window.LinguaSmart && typeof window.LinguaSmart.ingestPhrase === "function") {
      const res = window.LinguaSmart.ingestPhrase({
        en: cleanEn,
        fa: String(faText || "").trim(),
        meaningFa: String(faText || "").trim(),
        source: "tattoo-shop",
        sourceId: UI.unitId || "tshop",
        sourceLabel: "انگلیسی تاتوشاپ" + (unitTitleFa ? " · " + unitTitleFa : "")
      });
      added = !!(res && (res.added || res.key));
    }
    const prog = loadProgress();
    prog.srsAdded[cleanEn.toLowerCase()] = { en: cleanEn, fa: String(faText || "").trim(), at: Date.now() };
    saveProgress(prog);
    return added || true;
  }

  /* ---------------- Word alignment helper (honest word-match, NEVER accent evaluation) ---------------- */
  function normalizeWords(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean);
  }

  function alignReply(expectedEn, userText) {
    if (D() && typeof D().alignWords === "function") {
      try {
        const al = D().alignWords(expectedEn, userText);
        if (Array.isArray(al) && al.length) {
          const valid = al.filter((x) => x && x.w);
          const matched = valid.filter((x) => x.ok).length;
          const pct = valid.length ? Math.round((matched / valid.length) * 100) : 0;
          return { words: valid, pct, ok: pct >= 60 };
        }
      } catch (e) {}
    }
    const exp = normalizeWords(expectedEn);
    const got = new Set(normalizeWords(userText));
    const words = exp.map((w) => ({ w, ok: got.has(w) }));
    const matched = words.filter((x) => x.ok).length;
    const pct = words.length ? Math.round((matched / words.length) * 100) : 0;
    return { words, pct, ok: pct >= 60 };
  }

  /* ---------------- Dialogue auto-play with LinguaScroll.centerActive ---------------- */
  function highlightActiveDialogueLine(forceScroll) {
    const u = unitById(UI.unitId);
    if (!u) return;
    const dlg = (u.dialogues || [])[UI.dlgIdx];
    if (!dlg) return;
    const rows = document.querySelectorAll(".tshop-dlg-line");
    rows.forEach((el) => {
      const idx = Number(el.getAttribute("data-tshop-line-idx"));
      el.classList.toggle("is-active", idx === UI.dlgLineIdx);
    });
    const activeEl = document.querySelector('.tshop-dlg-line[data-tshop-line-idx="' + UI.dlgLineIdx + '"]');
    if (activeEl && window.LinguaScroll && typeof window.LinguaScroll.centerActive === "function") {
      window.LinguaScroll.centerActive(activeEl, {
        scope: "tshop-dlg",
        key: dlg.id + ":" + UI.dlgLineIdx,
        force: !!forceScroll
      });
    }
  }

  function playDialogueFrom(startIdx) {
    const u = unitById(UI.unitId);
    if (!u) return;
    const dlg = (u.dialogues || [])[UI.dlgIdx];
    if (!dlg || !dlg.lines || !dlg.lines.length) return;

    if (window.LinguaScroll && window.LinguaScroll.clearManualCooldown) {
      window.LinguaScroll.clearManualCooldown();
    }
    UI.dlgToken++;
    const myToken = UI.dlgToken;
    UI.dlgPlaying = true;
    UI.dlgLineIdx = Math.max(0, Math.min(startIdx, dlg.lines.length - 1));

    const playBtn = document.getElementById("tshop-dlg-play-btn");
    if (playBtn) playBtn.textContent = "⏹ " + tr("توقف پخش", "Stop");

    const step = (idx) => {
      if (myToken !== UI.dlgToken || !UI.dlgPlaying) return;
      if (idx >= dlg.lines.length) {
        UI.dlgPlaying = false;
        UI.dlgLineIdx = -1;
        const prog = loadProgress();
        const r = unitRec(prog, u.id);
        r.dialoguesPlayed[dlg.id] = Date.now();
        saveProgress(prog);
        renderUnit({ id: u.id }, { preserveScroll: true });
        return;
      }
      UI.dlgLineIdx = idx;
      highlightActiveDialogueLine(true);
      const line = dlg.lines[idx];
      speakText(line.en, UI.dlgSlow, line.gender, () => {
        if (myToken !== UI.dlgToken || !UI.dlgPlaying) return;
        setTimeout(() => step(idx + 1), 350);
      });
    };
    step(UI.dlgLineIdx);
  }

  /* ---------------- Entry point cards for Home, Practice & Voice Hub ---------------- */
  function homeCardHtml() {
    const st = stats();
    const pct = st.totalUnits ? Math.round((st.completedUnits / st.totalUnits) * 100) : 0;
    return (
      '<div class="card tshop-home-card" id="tshop-home-card">' +
        '<div class="tshop-home-head">' +
          '<div class="tshop-home-badge" aria-hidden="true">🖋️</div>' +
          '<div class="tshop-home-info">' +
            '<h3 style="margin:0">' + esc(tr("انگلیسی تاتوشاپ", "Tattoo Shop English")) + '</h3>' +
            '<div class="small muted">' + esc(tr("۱۲ درس کاربردی کار در تاتوشاپ آمریکا (A1 تا B1)", "12 practical US tattoo shop units (A1 to B1)")) + '</div>' +
          '</div>' +
          '<span class="hp-count-pill">' + faNum(st.completedUnits) + ' / ' + faNum(st.totalUnits) + '</span>' +
        '</div>' +
        '<div class="bar" style="margin:10px 0"><i style="width:' + pct + '%"></i></div>' +
        '<button type="button" class="btn block tshop-home-cta" data-go="tattoo-shop">🖋️ ' + esc(tr("ورود به انگلیسی تاتوشاپ", "Open Tattoo Shop English")) + '</button>' +
      '</div>'
    );
  }

  function voiceHubButtonHtml() {
    return '<button type="button" class="btn" data-sp="open-tattoo">🖋️ ' + esc(tr("انگلیسی تاتوشاپ", "Tattoo Shop English")) + '</button>';
  }

  /* ---------------- Screen 1: Track Hub ("tattoo-shop") ---------------- */
  function renderHub() {
    stopDialogue();
    UI.unitId = null;
    const prog = loadProgress();
    const st = stats();
    const pct = st.totalUnits ? Math.round((st.completedUnits / st.totalUnits) * 100) : 0;
    const all = units();
    const filtered = UI.levelFilter === "ALL" ? all : all.filter((u) => u.level === UI.levelFilter);

    const filters = ["ALL", "A1", "A2", "B1"].map((lv) => {
      const label = lv === "ALL" ? tr("همه (" + faNum(all.length) + ")", "All (" + all.length + ")") : lv;
      return '<button type="button" class="tshop-chip' + (UI.levelFilter === lv ? " on" : "") + '" data-tshop-act="filter" data-v="' + lv + '">' + esc(label) + '</button>';
    }).join("");

    const cards = filtered.map((u) => {
      const r = prog.units[u.id] || {};
      const statusBadge = r.completed
        ? '<span class="pill ok">' + esc(tr("انجام شد ✅", "Done ✅")) + '</span>'
        : (r.quizDone || r.roleplayDone || Object.keys(r.dialoguesPlayed || {}).length || Object.keys(r.vocabSeen || {}).length)
          ? '<span class="pill">' + esc(tr("در حال یادگیری", "In progress")) + '</span>'
          : '<span class="pill">' + esc(tr("شروع", "Start")) + '</span>';
      return (
        '<button type="button" class="card tshop-unit-card" data-tshop-act="open-unit" data-id="' + esc(u.id) + '">' +
          '<div class="tshop-unit-top">' +
            '<span class="tshop-unit-ic" aria-hidden="true">' + esc(u.icon || "🖋️") + '</span>' +
            '<div class="tshop-unit-titles">' +
              '<div class="tshop-unit-meta">' +
                '<span class="tshop-lv-tag">' + esc(u.level) + '</span>' +
                '<span class="small muted">' + esc(tr("درس " + faNum(u.num), "Unit " + u.num)) + '</span>' +
              '</div>' +
              '<div class="tshop-unit-title">' + esc(isEnUi() ? u.titleEn : u.titleFa) + '</div>' +
              '<div class="small muted en" dir="ltr">' + esc(isEnUi() ? u.titleFa : u.titleEn) + '</div>' +
            '</div>' +
            '<div class="tshop-unit-status">' + statusBadge + '</div>' +
          '</div>' +
          '<div class="small muted tshop-unit-desc">' + esc(isEnUi() ? u.descEn : u.descFa) + '</div>' +
        '</button>'
      );
    }).join("");

    const html =
      K().topBar("🖋️ " + tr("انگلیسی تاتوشاپ", "Tattoo Shop English"), "home") +
      '<div class="card tshop-hero">' +
        '<h2 style="margin:0 0 6px">🖋️ ' + esc(tr("مسیر انگلیسی تاتوشاپ", "Tattoo Shop English Track")) + '</h2>' +
        '<p class="small muted" style="margin:0 0 10px">' + esc(tr(
          "موقعیت‌های واقعی کار در تاتوشاپ‌های آمریکا — از خوش‌آمدگویی و مشاوره تا قیمت، مراقبت بعد از کار، بهداشت و مصاحبهٔ کاری. بدون تایمر فشار و کاملاً آفلاین.",
          "Real situations from US tattoo shops — from greeting walk-ins to quotes, aftercare, hygiene, and shop interviews. Offline-first and zero pressure."
        )) + '</p>' +
        '<div class="tshop-progress-row">' +
          '<span class="small"><b>' + faNum(st.completedUnits) + '</b> ' + esc(tr("از", "of")) + ' <b>' + faNum(st.totalUnits) + '</b> ' + esc(tr("درس کامل شده", "units completed")) + '</span>' +
          '<span class="small muted">' + faNum(st.totalSentences) + ' ' + esc(tr("جملهٔ کاربردی", "real sentences")) + '</span>' +
        '</div>' +
        '<div class="bar" style="margin:8px 0 10px"><i style="width:' + pct + '%"></i></div>' +
        '<div class="row">' +
          '<button type="button" class="btn" data-go="review">📚 ' + esc(tr("مرور هوشمند (SRS)", "Smart Review (SRS)")) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="tshop-chips" role="tablist" aria-label="فیلتر سطح">' + filters + '</div>' +
      '<div class="tshop-unit-list" id="tshop-unit-list">' + cards + '</div>' +
      K().navBar("practice");

    K().render(html);
  }

  /* ---------------- Screen 2: Unit Workspace ("tattoo-unit") ---------------- */
  function renderUnit(v, renderOpts) {
    const uid = (v && v.id) || UI.unitId || (units()[0] && units()[0].id);
    const u = unitById(uid);
    if (!u) return renderHub();

    if (UI.unitId !== u.id) {
      stopDialogue();
      UI.unitId = u.id;
      UI.tab = (v && v.tab) || "vocab";
      UI.dlgIdx = 0;
      UI.rpIdx = 0;
      UI.rpBlind = false;
      UI.rpInput = "";
      UI.rpFeedback = null;
      UI.rpWeakList = [];
      UI.quizIdx = 0;
      UI.quizSelected = -1;
      UI.quizChecked = false;
      UI.quizAnswers = {};
      UI.quizFinished = false;
    } else if (v && v.tab && v.tab !== UI.tab) {
      stopDialogue();
      UI.tab = v.tab;
    }

    const prog = loadProgress();
    const rec = unitRec(prog, u.id);

    const tabs = [
      ["vocab", "📚 " + tr("لغت‌ها", "Vocab")],
      ["dialogue", "💬 " + tr("مکالمه", "Dialogue")],
      ["phrases", "⚡ " + tr("جمله‌ها", "Phrases")],
      ["roleplay", "🎤 " + tr("تمرین گفتاری", "Roleplay")],
      ["quiz", "✅ " + tr("آزمون کوتاه", "Quiz")]
    ];

    const tabsHtml =
      '<div class="tshop-tabs" role="tablist">' +
        tabs.map((t) =>
          '<button type="button" class="tshop-tab' + (UI.tab === t[0] ? " on" : "") + '" data-tshop-act="tab" data-v="' + t[0] + '">' + esc(t[1]) + '</button>'
        ).join("") +
      '</div>';

    let bodyHtml = "";
    if (UI.tab === "vocab") bodyHtml = renderVocabTab(u, prog);
    else if (UI.tab === "dialogue") bodyHtml = renderDialogueTab(u, prog);
    else if (UI.tab === "phrases") bodyHtml = renderPhrasesTab(u, prog);
    else if (UI.tab === "roleplay") bodyHtml = renderRoleplayTab(u, prog);
    else if (UI.tab === "quiz") bodyHtml = renderQuizTab(u, prog, rec);

    const html =
      K().topBar(u.icon + " " + tr("درس " + faNum(u.num), "Unit " + u.num), "tattoo-shop") +
      '<div class="card tshop-unit-banner">' +
        '<div class="tshop-unit-meta">' +
          '<span class="tshop-lv-tag">' + esc(u.level) + '</span>' +
          (rec.completed ? '<span class="pill ok">' + esc(tr("انجام شد ✅", "Completed ✅")) + '</span>' : '') +
        '</div>' +
        '<h2 style="margin:6px 0 4px">' + esc(isEnUi() ? u.titleEn : u.titleFa) + '</h2>' +
        '<div class="small muted en" dir="ltr">' + esc(isEnUi() ? u.titleFa : u.titleEn) + '</div>' +
      '</div>' +
      tabsHtml +
      '<div id="tshop-tab-body">' + bodyHtml + '</div>' +
      K().navBar("practice");

    K().render(html, renderOpts || {});
  }

  function renderVocabTab(u, prog) {
    return (u.vocab || []).map((v) => {
      const saved = !!(prog.srsAdded && prog.srsAdded[v.exampleEn.toLowerCase()]);
      return (
        '<div class="card tshop-item-card" data-tshop-vocab="' + esc(v.id) + '">' +
          '<div class="tshop-item-head">' +
            '<b class="en tshop-en-lg" dir="ltr">' + esc(v.en) + '</b>' +
            '<div class="tshop-audio-btns">' +
              '<button type="button" class="btn sm" data-tshop-act="speak" data-en="' + esc(v.en) + '" aria-label="پخش صدا">🔊</button>' +
              '<button type="button" class="btn sm" data-tshop-act="speak-slow" data-en="' + esc(v.en) + '" aria-label="پخش آهسته">🐢</button>' +
            '</div>' +
          '</div>' +
          '<div class="tshop-fa-main">' + esc(v.fa) + '</div>' +
          '<div class="tshop-example">' +
            '<div class="en" dir="ltr">' + esc(v.exampleEn) + '</div>' +
            '<div class="small muted">' + esc(v.exampleFa) + '</div>' +
            '<div class="row" style="margin-top:8px">' +
              '<button type="button" class="btn sm" data-tshop-act="speak" data-en="' + esc(v.exampleEn) + '">🔊 ' + esc(tr("پخش مثال", "Play")) + '</button>' +
              '<button type="button" class="btn sm" data-tshop-act="speak-slow" data-en="' + esc(v.exampleEn) + '">🐢 ' + esc(tr("آهسته", "Slow")) + '</button>' +
              '<button type="button" class="btn sm' + (saved ? " ok" : "") + '" data-tshop-act="add-srs" data-en="' + esc(v.exampleEn) + '" data-fa="' + esc(v.exampleFa) + '">' +
                (saved ? "✅ " + esc(tr("در مرور هوشمند", "In Smart Review")) : "➕ " + esc(tr("افزودن به مرور هوشمند", "Add to Smart Review"))) +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join("");
  }

  function renderDialogueTab(u, prog) {
    const dlgs = u.dialogues || [];
    if (!dlgs.length) return '<div class="card">' + esc(tr("مکالمه‌ای ثبت نشده است.", "No dialogues.")) + '</div>';
    if (UI.dlgIdx >= dlgs.length) UI.dlgIdx = 0;
    const dlg = dlgs[UI.dlgIdx];

    const switcher = dlgs.length > 1
      ? '<div class="row" style="margin-bottom:10px">' + dlgs.map((d, i) =>
          '<button type="button" class="btn sm' + (i === UI.dlgIdx ? " pri" : "") + '" data-tshop-act="pick-dlg" data-v="' + i + '">' +
            esc(tr("مکالمه " + faNum(i + 1), "Dialogue " + (i + 1))) +
          '</button>'
        ).join("") + '</div>'
      : "";

    const controls =
      '<div class="card tshop-dlg-controls">' +
        switcher +
        '<h3 style="margin:0 0 4px">' + esc(isEnUi() ? dlg.titleEn : dlg.titleFa) + '</h3>' +
        '<div class="small muted en" dir="ltr" style="margin-bottom:10px">' + esc(isEnUi() ? dlg.titleFa : dlg.titleEn) + '</div>' +
        '<div class="row">' +
          '<button type="button" class="btn pri" id="tshop-dlg-play-btn" data-tshop-act="dlg-toggle">' +
            (UI.dlgPlaying ? "⏹ " + esc(tr("توقف پخش", "Stop")) : "▶ " + esc(tr("پخش مکالمه", "Play Dialogue"))) +
          '</button>' +
          '<button type="button" class="btn' + (UI.dlgSlow ? " pri" : "") + '" data-tshop-act="dlg-slow">🐢 ' +
            esc(UI.dlgSlow ? tr("سرعت آهسته روشن", "Slow: ON") : tr("سرعت آهسته", "Slow")) +
          '</button>' +
        '</div>' +
      '</div>';

    const linesHtml = dlg.lines.map((l, idx) => {
      const isArtist = l.sp === "Artist";
      const isAct = idx === UI.dlgLineIdx;
      const saved = !!(prog.srsAdded && prog.srsAdded[l.en.toLowerCase()]);
      return (
        '<div class="card tshop-dlg-line' + (isArtist ? " is-artist" : " is-client") + (isAct ? " is-active" : "") + '" data-tshop-line-idx="' + idx + '">' +
          '<div class="tshop-dlg-line-head">' +
            '<span class="tshop-sp-badge">' + (isArtist ? "🖋️ " : "👤 ") + esc(isEnUi() ? l.sp : (l.spFa || l.sp)) + '</span>' +
            '<div class="tshop-audio-btns">' +
              '<button type="button" class="btn sm" data-tshop-act="dlg-play-line" data-v="' + idx + '" aria-label="پخش جمله">🔊</button>' +
              '<button type="button" class="btn sm" data-tshop-act="speak-slow" data-en="' + esc(l.en) + '" data-g="' + esc(l.gender || "m") + '" aria-label="پخش آهسته">🐢</button>' +
              '<button type="button" class="btn sm' + (saved ? " ok" : "") + '" data-tshop-act="add-srs" data-en="' + esc(l.en) + '" data-fa="' + esc(l.fa) + '" aria-label="افزودن به مرور هوشمند">' + (saved ? "✅" : "➕") + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="en tshop-en-md" dir="ltr">' + esc(l.en) + '</div>' +
          '<div class="small muted" style="margin-top:4px">' + esc(l.fa) + '</div>' +
        '</div>'
      );
    }).join("");

    return controls + '<div class="tshop-dlg-lines" id="tshop-dlg-lines">' + linesHtml + '</div>';
  }

  function renderPhrasesTab(u, prog) {
    return (u.phrases || []).map((p) => {
      const saved = !!(prog.srsAdded && prog.srsAdded[p.en.toLowerCase()]);
      return (
        '<div class="card tshop-item-card">' +
          '<div class="en tshop-en-md" dir="ltr">' + esc(p.en) + '</div>' +
          '<div class="tshop-fa-main">' + esc(p.fa) + '</div>' +
          (p.tipFa ? '<div class="small muted tshop-tip">💡 ' + esc(p.tipFa) + '</div>' : '') +
          '<div class="row" style="margin-top:8px">' +
            '<button type="button" class="btn sm" data-tshop-act="speak" data-en="' + esc(p.en) + '">🔊 ' + esc(tr("پخش", "Play")) + '</button>' +
            '<button type="button" class="btn sm" data-tshop-act="speak-slow" data-en="' + esc(p.en) + '">🐢 ' + esc(tr("آهسته", "Slow")) + '</button>' +
            '<button type="button" class="btn sm' + (saved ? " ok" : "") + '" data-tshop-act="add-srs" data-en="' + esc(p.en) + '" data-fa="' + esc(p.fa) + '">' +
              (saved ? "✅ " + esc(tr("در مرور هوشمند", "In Smart Review")) : "➕ " + esc(tr("مرور هوشمند", "Smart Review"))) +
            '</button>' +
          '</div>' +
        '</div>'
      );
    }).join("");
  }

  function renderRoleplayTab(u) {
    const rp = u.roleplay;
    if (!rp || !rp.turns || !rp.turns.length) return "";
    if (UI.rpIdx >= rp.turns.length) UI.rpIdx = 0;
    const turn = rp.turns[UI.rpIdx];
    const isLast = UI.rpIdx + 1 >= rp.turns.length;

    let fbHtml = "";
    if (UI.rpFeedback) {
      const fb = UI.rpFeedback;
      const colored = (fb.words || []).map((x) =>
        '<span class="tshop-w ' + (x.ok ? "ok" : "bad") + '">' + esc(x.w) + '</span>'
      ).join(" ");
      fbHtml =
        '<div class="card tshop-rp-fb" id="tshop-rp-fb">' +
          '<div class="small muted" style="margin-bottom:6px">' + esc(tr(
            "تطبیق کلمات (بررسی آفلاین ساده — نه ارزیابی لهجه): ",
            "Word match (offline limited check — not accent evaluation): "
          )) + '<b>' + faNum(fb.pct) + '%</b></div>' +
          '<div class="en tshop-colored" dir="ltr">' + colored + '</div>' +
          '<div class="small" style="margin-top:8px">' + esc(fb.ok
            ? tr("عالی! پیام اصلی را خیلی خوب منتقل کردی.", "Great! Your reply matched the key words well.")
            : tr("خوب تلاش کردی! یک بار دیگر به جملهٔ پیشنهادی گوش بده یا به مرور هوشمند اضافه‌اش کن.", "Good try! Listen to the suggested reply again or add it to Smart Review.")
          ) + '</div>' +
          (!fb.ok
            ? '<div class="row" style="margin-top:8px"><button type="button" class="btn sm pri" data-tshop-act="add-srs" data-en="' + esc(turn.suggestedEn) + '" data-fa="' + esc(turn.suggestedFa) + '">➕ ' + esc(tr("افزودن جملهٔ ضعیف به مرور هوشمند", "Add weak sentence to Smart Review")) + '</button></div>'
            : '') +
        '</div>';
    }

    return (
      '<div class="card">' +
        '<div class="tshop-progress-row" style="margin-bottom:8px">' +
          '<b>🎭 ' + esc(isEnUi() ? rp.titleEn : rp.titleFa) + '</b>' +
          '<span class="small muted">' + faNum(UI.rpIdx + 1) + ' / ' + faNum(rp.turns.length) + '</span>' +
        '</div>' +
        '<p class="small muted" style="margin:0 0 10px">' + esc(tr(
          "مشتری صحبت می‌کند؛ تو به‌عنوان تاتوکار با میکروفون یا نوشتن پاسخ بده. آفلاین کار می‌کند و فقط تطبیق کلمات را نشان می‌دهد.",
          "The client speaks; reply as the artist by voice or text. Works offline with honest word-match feedback."
        )) + '</p>' +
        '<div class="tshop-rp-bubble client">' +
          '<div class="small muted">👤 ' + esc(tr("مشتری می‌گوید:", "Client says:")) + '</div>' +
          '<div class="en tshop-en-md" dir="ltr" style="margin:4px 0">' + esc(turn.clientEn) + '</div>' +
          '<div class="small muted">' + esc(turn.clientFa) + '</div>' +
          '<div class="row" style="margin-top:8px">' +
            '<button type="button" class="btn sm" data-tshop-act="speak" data-en="' + esc(turn.clientEn) + '" data-g="f">🔊 ' + esc(tr("پخش صدای مشتری", "Play Client")) + '</button>' +
            '<button type="button" class="btn sm" data-tshop-act="speak-slow" data-en="' + esc(turn.clientEn) + '" data-g="f">🐢 ' + esc(tr("آهسته", "Slow")) + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="tshop-rp-bubble artist" style="margin-top:10px">' +
          '<div class="tshop-progress-row">' +
            '<span class="small muted">🖋️ ' + esc(tr("پاسخ پیشنهادی تاتوکار:", "Suggested artist reply:")) + '</span>' +
            '<button type="button" class="btn sm" data-tshop-act="rp-blind">' +
              (UI.rpBlind ? "📖 " + esc(tr("نمایش راهنما", "Show hint")) : "🙈 " + esc(tr("مخفی کردن راهنما", "Hide hint"))) +
            '</button>' +
          '</div>' +
          (UI.rpBlind
            ? '<div class="small muted" style="margin:6px 0">' + esc(tr("راهنما مخفی است — اول خودت جواب بده!", "Hint hidden — try replying first!")) + '</div>'
            : '<div class="en tshop-en-md" dir="ltr" style="margin:6px 0">' + esc(turn.suggestedEn) + '</div><div class="small muted">' + esc(turn.suggestedFa) + '</div>') +
          '<div class="row" style="margin-top:8px">' +
            '<button type="button" class="btn sm" data-tshop-act="speak" data-en="' + esc(turn.suggestedEn) + '" data-g="m">🔊 ' + esc(tr("شنیدن نمونه", "Hear Sample")) + '</button>' +
            '<button type="button" class="btn sm" data-tshop-act="speak-slow" data-en="' + esc(turn.suggestedEn) + '" data-g="m">🐢 ' + esc(tr("آهسته", "Slow")) + '</button>' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:12px">' +
          '<label class="small muted" for="tshop-rp-input">' + esc(tr("پاسخ تو به انگلیسی (با میکروفون بگو یا بنویس):", "Your reply in English (speak or type):")) + '</label>' +
          '<textarea id="tshop-rp-input" class="input en" dir="ltr" lang="en" data-en-answer="1" rows="2" placeholder="پاسخت را به انگلیسی بنویس یا با میکروفون بگو…">' + esc(UI.rpInput) + '</textarea>' +
          '<div class="row" style="margin-top:8px">' +
            '<button type="button" class="btn pri" data-tshop-act="rp-check">✅ ' + esc(tr("بررسی پاسخ", "Check Reply")) + '</button>' +
            '<button type="button" class="btn" data-tshop-act="rp-next">' + (isLast ? "🏁 " + esc(tr("پایان تمرین گفتاری", "Finish Roleplay")) : "← " + esc(tr("نوبت بعدی", "Next Turn"))) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      fbHtml
    );
  }

  function renderQuizTab(u, prog, rec) {
    const qs = u.quiz || [];
    if (!qs.length) return "";
    if (UI.quizFinished) {
      const total = qs.length;
      const right = Object.values(UI.quizAnswers).filter((x) => x && x.ok).length;
      const pct = Math.round((right / total) * 100);
      const missed = qs.filter((q, idx) => UI.quizAnswers[idx] && !UI.quizAnswers[idx].ok);
      return (
        '<div class="card" id="tshop-quiz-summary">' +
          '<h3 style="margin:0 0 8px">✅ ' + esc(tr("آزمون کوتاه این درس تمام شد", "Unit Quiz Complete")) + '</h3>' +
          '<p>' + esc(tr("نتیجه: ", "Score: ")) + '<b>' + faNum(right) + '</b> ' + esc(tr("از", "of")) + ' <b>' + faNum(total) + '</b> (' + faNum(pct) + '%)</p>' +
          (missed.length
            ? '<p class="small muted">' + esc(tr("می‌توانی جمله‌هایی را که اشتباه زدی یکجا به مرور هوشمند اضافه کنی:", "You can add the missed items to Smart Review in one tap:")) + '</p>' +
              '<button type="button" class="btn pri block" data-tshop-act="quiz-add-weak" style="margin-bottom:8px">➕ ' + esc(tr("افزودن موارد ضعیف به مرور هوشمند (" + faNum(missed.length) + ")", "Add weak items to Smart Review (" + missed.length + ")")) + '</button>'
            : '<p class="small muted">' + esc(tr("آفرین! همهٔ سوال‌های این درس را درست جواب دادی.", "Well done! You answered every question correctly.")) + '</p>') +
          '<div class="row">' +
            '<button type="button" class="btn" data-tshop-act="quiz-restart">🔁 ' + esc(tr("تمرین دوباره", "Retry Quiz")) + '</button>' +
            '<button type="button" class="btn" data-tshop-act="open-hub">📋 ' + esc(tr("فهرست درس‌ها", "All Units")) + '</button>' +
          '</div>' +
        '</div>'
      );
    }

    const q = qs[UI.quizIdx];
    const isLast = UI.quizIdx + 1 >= qs.length;
    const optsHtml = q.options.map((opt, idx) => {
      let cls = "tshop-opt";
      if (UI.quizChecked) {
        if (idx === q.answer) cls += " is-ok";
        else if (idx === UI.quizSelected) cls += " is-bad";
      } else if (idx === UI.quizSelected) {
        cls += " is-sel";
      }
      return (
        '<button type="button" class="' + cls + '" data-tshop-act="quiz-pick" data-v="' + idx + '"' + (UI.quizChecked ? " disabled" : "") + '>' +
          '<span class="tshop-opt-text">' + esc(opt) + '</span>' +
        '</button>'
      );
    }).join("");

    let feedbackHtml = "";
    if (UI.quizChecked) {
      const ok = UI.quizSelected === q.answer;
      feedbackHtml =
        '<div class="feedback ' + (ok ? "ok" : "bad") + '" id="tshop-quiz-fb">' +
          '<div><b>' + esc(ok ? tr("✅ درست بود!", "✅ Correct!") : tr("نکتهٔ درست:", "Correct answer:")) + '</b></div>' +
          '<div class="small" style="margin-top:4px">' + esc(q.explainFa) + '</div>' +
          '<div class="en small" dir="ltr" style="margin-top:6px">' + esc(q.targetEn) + '</div>' +
          (!ok
            ? '<button type="button" class="btn sm" style="margin-top:8px" data-tshop-act="add-srs" data-en="' + esc(q.targetEn) + '" data-fa="' + esc(q.targetFa) + '">➕ ' + esc(tr("افزودن به مرور هوشمند", "Add to Smart Review")) + '</button>'
            : '') +
        '</div>';
    }

    return (
      '<div class="card" id="tshop-quiz-card">' +
        '<div class="tshop-progress-row" style="margin-bottom:8px">' +
          '<b>' + esc(tr("سوال " + faNum(UI.quizIdx + 1) + " از " + faNum(qs.length), "Question " + (UI.quizIdx + 1) + " of " + qs.length)) + '</b>' +
          (rec.quizBest ? '<span class="small muted">' + esc(tr("بهترین: " + faNum(rec.quizBest) + "%", "Best: " + rec.quizBest + "%")) + '</span>' : '') +
        '</div>' +
        '<div class="tshop-quiz-q">' + esc(isEnUi() ? q.promptEn : q.promptFa) + '</div>' +
        '<div class="tshop-opts">' + optsHtml + '</div>' +
        feedbackHtml +
        '<div class="row" style="margin-top:12px">' +
          (!UI.quizChecked
            ? '<button type="button" class="btn pri block" id="tshop-quiz-check-btn" data-tshop-act="quiz-check"' + (UI.quizSelected < 0 ? " disabled" : "") + '>' + esc(tr("بررسی پاسخ", "Check Answer")) + '</button>'
            : '<button type="button" class="btn pri block" id="tshop-quiz-next-btn" data-tshop-act="quiz-next">' + esc(isLast ? tr("مشاهدهٔ نتیجه", "See Result") : tr("سوال بعدی ←", "Next Question →")) + '</button>') +
        '</div>' +
      '</div>'
    );
  }

  /* ---------------- Click & input handlers ---------------- */
  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "tshop-rp-input") {
      UI.rpInput = e.target.value;
    }
  });

  document.addEventListener("click", function (e) {
    const btn = e.target && e.target.closest ? e.target.closest("[data-tshop-act]") : null;
    if (!btn) return;
    const act = btn.getAttribute("data-tshop-act");
    const val = btn.getAttribute("data-v");
    const u = unitById(UI.unitId);

    if (act === "filter") {
      UI.levelFilter = val || "ALL";
      renderHub();
      return;
    }
    if (act === "open-hub") {
      stopDialogue();
      K().go("tattoo-shop");
      return;
    }
    if (act === "open-unit") {
      const id = btn.getAttribute("data-id");
      if (id) K().go("tattoo-unit", { id, tab: "vocab" });
      return;
    }
    if (act === "tab") {
      if (!u) return;
      stopDialogue();
      UI.tab = val || "vocab";
      renderUnit({ id: u.id, tab: UI.tab }, { scrollTop: true });
      return;
    }
    if (act === "speak" || act === "speak-slow") {
      const en = btn.getAttribute("data-en") || "";
      const g = btn.getAttribute("data-g") || "m";
      speakText(en, act === "speak-slow", g);
      if (u && UI.tab === "vocab") {
        const prog = loadProgress();
        const r = unitRec(prog, u.id);
        r.vocabSeen[en.toLowerCase()] = 1;
        saveProgress(prog);
      }
      return;
    }
    if (act === "add-srs") {
      const en = btn.getAttribute("data-en") || "";
      const fa = btn.getAttribute("data-fa") || "";
      addItemToSrs(en, fa, u ? u.titleFa : "");
      if (K() && K().toast) K().toast(tr("به مرور هوشمند اضافه شد ✅", "Added to Smart Review ✅"));
      if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "pick-dlg") {
      stopDialogue();
      UI.dlgIdx = Number(val) || 0;
      if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "dlg-slow") {
      UI.dlgSlow = !UI.dlgSlow;
      if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "dlg-toggle") {
      if (UI.dlgPlaying) {
        stopDialogue();
        if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      } else {
        playDialogueFrom(UI.dlgLineIdx >= 0 ? UI.dlgLineIdx : 0);
      }
      return;
    }
    if (act === "dlg-play-line") {
      const idx = Number(val) || 0;
      stopDialogue();
      if (!u) return;
      const dlg = (u.dialogues || [])[UI.dlgIdx];
      if (!dlg || !dlg.lines[idx]) return;
      UI.dlgLineIdx = idx;
      highlightActiveDialogueLine(true);
      speakText(dlg.lines[idx].en, UI.dlgSlow, dlg.lines[idx].gender);
      return;
    }
    if (act === "rp-blind") {
      UI.rpBlind = !UI.rpBlind;
      if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "rp-check") {
      if (!u || !u.roleplay) return;
      const inp = document.getElementById("tshop-rp-input");
      if (inp) UI.rpInput = inp.value;
      const typed = String(UI.rpInput || "").trim();
      if (!typed) {
        if (K() && K().toast) K().toast(tr("اول پاسخت را بگو یا بنویس.", "Speak or type your reply first."));
        return;
      }
      const turn = u.roleplay.turns[UI.rpIdx];
      const res = alignReply(turn.suggestedEn, typed);
      UI.rpFeedback = res;
      if (!res.ok) {
        UI.rpWeakList.push({ en: turn.suggestedEn, fa: turn.suggestedFa });
      }
      renderUnit({ id: u.id }, { preserveScroll: true, focusFeedback: "#tshop-rp-fb" });
      return;
    }
    if (act === "rp-next") {
      if (!u || !u.roleplay) return;
      if (UI.rpIdx + 1 >= u.roleplay.turns.length) {
        const prog = loadProgress();
        const r = unitRec(prog, u.id);
        r.roleplayDone = true;
        saveProgress(prog);
        if (K() && K().toast) K().toast(tr("تمرین گفتاری این درس ثبت شد ✅", "Roleplay practice saved ✅"));
        UI.rpIdx = 0;
      } else {
        UI.rpIdx++;
      }
      UI.rpInput = "";
      UI.rpFeedback = null;
      renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "quiz-pick") {
      if (UI.quizChecked) return;
      UI.quizSelected = Number(val);
      if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "quiz-check") {
      if (!u || UI.quizSelected < 0 || UI.quizChecked) return;
      const q = u.quiz[UI.quizIdx];
      const ok = UI.quizSelected === q.answer;
      UI.quizChecked = true;
      UI.quizAnswers[UI.quizIdx] = { selected: UI.quizSelected, ok };
      renderUnit({ id: u.id }, { preserveScroll: true, focusFeedback: false });
      return;
    }
    if (act === "quiz-next") {
      if (!u) return;
      if (UI.quizIdx + 1 >= u.quiz.length) {
        UI.quizFinished = true;
        const total = u.quiz.length;
        const right = Object.values(UI.quizAnswers).filter((x) => x && x.ok).length;
        const score = Math.round((right / total) * 100);
        const prog = loadProgress();
        const r = unitRec(prog, u.id);
        r.quizDone = true;
        r.quizBest = Math.max(r.quizBest || 0, score);
        r.completed = true;
        saveProgress(prog);
      } else {
        UI.quizIdx++;
        UI.quizSelected = -1;
        UI.quizChecked = false;
      }
      renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "quiz-restart") {
      UI.quizIdx = 0;
      UI.quizSelected = -1;
      UI.quizChecked = false;
      UI.quizAnswers = {};
      UI.quizFinished = false;
      if (u) renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
    if (act === "quiz-add-weak") {
      if (!u) return;
      let count = 0;
      (u.quiz || []).forEach((q, idx) => {
        if (UI.quizAnswers[idx] && !UI.quizAnswers[idx].ok) {
          addItemToSrs(q.targetEn, q.targetFa, u.titleFa);
          count++;
        }
      });
      if (K() && K().toast) K().toast(tr(faNum(count) + " مورد به مرور هوشمند اضافه شد ✅", count + " items added to Smart Review ✅"));
      renderUnit({ id: u.id }, { preserveScroll: true });
      return;
    }
  });

  /* ---------------- Routes, Back button & Public API ---------------- */
  window.LinguaTattooRoutes = {
    "tattoo-shop": renderHub,
    "tattoo-unit": renderUnit
  };

  window.LinguaTattooStop = stopDialogue;

  window.LinguaTattooBack = function () {
    const core = K();
    const cur = core && core.view ? core.view.name : "";
    if (cur === "tattoo-unit") {
      stopDialogue();
      core.go("tattoo-shop");
      return true;
    }
    if (cur === "tattoo-shop") {
      stopDialogue();
      core.go("home");
      return true;
    }
    return false;
  };

  window.LinguaTattooShop = {
    storagePrefix: STORAGE_PREFIX,
    units,
    unitById,
    loadProgress,
    saveProgress,
    stats,
    open: function () { K().go("tattoo-shop"); },
    openUnit: function (id, tab) { K().go("tattoo-unit", { id, tab: tab || "vocab" }); },
    homeCardHtml,
    voiceHubButtonHtml,
    stopDialogue,
    getUIState: () => UI
  };
})();
