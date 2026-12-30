/* LINGUA AI — v3.8.0 Smart Upgrade:
 * 1) Smart Spaced-Repetition Review (auto-ingest from conversations & wrong answers, strict deduplication, 4 varied modes, zero fake scores)
 * 2) Open Roleplay with AI Tutor (5-8 turns, 2-3 key mistakes in Persian -> SRS, smooth offline fallback, zero fake scores)
 * 3) Compact «صدا» (Sound) button & bottom sheet consolidating Focus Pad, Accent, and Speed
 * 4) Simple Weekly Report (practice minutes, consolidated phrases, frequent mistakes, calm next-week recommendation)
 */
(function () {
  "use strict";
  const K = window.LinguaCore;
  if (!K) return;

  const SMART_PREFIX = "lingua_smart_v1:";
  const DAY_MS = 86400000;
  const SPEEDS = [0.7, 0.85, 1, 1.15];
  const MODES = ["meaning", "listening", "build", "speaking"];

  const esc = K.esc;
  const faNum = K.faNum;
  const isEn = () => !!(K.P && K.P.settings && K.P.settings.lang === "en");
  const tr = (fa, en) => (isEn() ? en : fa);
  const num = (x) => (isEn() ? String(x) : faNum(x));

  function pidOf(pid) {
    return pid || (K.P && K.P.id) || "adult";
  }

  function storageKey(pid) {
    return SMART_PREFIX + pidOf(pid);
  }

  function defaultSmart() {
    return {
      version: 2,
      items: {},
      studyMinutes: {},
      activeSeconds: {},
      roleplayHistory: []
    };
  }

  function normalizeKey(enText) {
    const base = K.normEn ? K.normEn(enText) : String(enText || "").toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
    return base ? "p:" + base : "";
  }

  function normalizeForCompare(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[.,!?;:"'()\[\]—–\-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isOnlyCaseOrPunctDiff(userSentence, correctEn) {
    const a = normalizeForCompare(userSentence);
    const b = normalizeForCompare(correctEn);
    if (!a || !b) return false;
    return a === b;
  }

  const EXPLAIN_FA_RE = /(خطا|اشتباه|به‌جای|به جای|باید|نباید|زمان گذشته|زمان حال|سوم‌شخص|فعل کمکی|شکل ساده|شکل گذشته|حرف بزرگ|پایان جمله|توضیح|گرامر|مبنای پاسخ|منفی کردن|اسم جمع|جمع می‌آید|استفاده می‌کنیم|به کار ببریم|طبیعی‌تر و دقیق‌تر)/;

  function looksLikeExplanationFa(text) {
    const s = String(text || "").trim();
    if (!s) return false;
    return EXPLAIN_FA_RE.test(s);
  }

  let _knownMeaningMap = null;
  function getKnownMeaningMap() {
    if (_knownMeaningMap) return _knownMeaningMap;
    const map = Object.create(null);
    const add = (en, fa) => {
      const k = normalizeKey(en);
      const cleanFa = String(fa || "").trim();
      if (k && cleanFa && !looksLikeExplanationFa(cleanFa) && !map[k]) {
        map[k] = cleanFa;
      }
    };
    const dialogues = (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES.dialogues) || [];
    dialogues.forEach((d) => {
      (d.phrases || []).forEach((p) => add(p.en, p.fa));
      (d.turns || []).forEach((t) => add(t.en, t.fa));
    });
    if (Array.isArray(K.VOCAB)) {
      K.VOCAB.forEach((v) => {
        if (!v) return;
        add(v.word, v.fa);
        (v.examples || []).forEach((ex) => add(ex.en, ex.fa));
      });
    }
    const ml = window.LINGUA_MASTER_LESSONS || {};
    Object.values(ml).forEach((lesson) => {
      if (!lesson) return;
      if (lesson.dialogue && Array.isArray(lesson.dialogue.lines)) {
        lesson.dialogue.lines.forEach((ln) => add(ln.en, ln.fa));
      }
      if (Array.isArray(lesson.vocab)) {
        lesson.vocab.forEach((v) => add(v.en || v.word, v.fa));
      }
    });
    _knownMeaningMap = map;
    return map;
  }

  function lookupKnownMeaningFa(enText) {
    const k = normalizeKey(enText);
    if (!k) return "";
    return getKnownMeaningMap()[k] || "";
  }

  // Idempotent migration/repair for v3.8.0 cards where explainFa leaked into fa/meaningFa
  function repairSmartData(d) {
    if (!d || typeof d !== "object") return false;
    let changed = false;
    if (!d.items || typeof d.items !== "object") { d.items = {}; changed = true; }
    if (!d.studyMinutes || typeof d.studyMinutes !== "object") { d.studyMinutes = {}; changed = true; }
    if (!d.activeSeconds || typeof d.activeSeconds !== "object") { d.activeSeconds = {}; changed = true; }
    if (!Array.isArray(d.roleplayHistory)) { d.roleplayHistory = []; changed = true; }

    Object.keys(d.items).forEach((k) => {
      const item = d.items[k];
      if (!item || typeof item !== "object") return;
      let meaningFa = typeof item.meaningFa === "string" ? item.meaningFa.trim() : "";
      let explainFa = typeof item.explainFa === "string" ? item.explainFa.trim() : "";
      const legacyFa = typeof item.fa === "string" ? item.fa.trim() : "";

      if (!meaningFa && legacyFa) {
        if (looksLikeExplanationFa(legacyFa)) {
          if (!explainFa) explainFa = legacyFa;
          meaningFa = lookupKnownMeaningFa(item.en);
          changed = true;
        } else {
          meaningFa = legacyFa;
          changed = true;
        }
      } else if (meaningFa && (looksLikeExplanationFa(meaningFa) || (explainFa && meaningFa === explainFa))) {
        if (!explainFa) explainFa = meaningFa;
        meaningFa = lookupKnownMeaningFa(item.en);
        changed = true;
      }

      if (item.meaningFa !== meaningFa) { item.meaningFa = meaningFa; changed = true; }
      if (item.explainFa !== explainFa) { item.explainFa = explainFa; changed = true; }
      // Keep legacy item.fa strictly aligned with clean meaningFa (NEVER explainFa)
      if (item.fa !== meaningFa) { item.fa = meaningFa; changed = true; }
    });

    // Normalize roleplayHistory mode/connectionMode
    d.roleplayHistory.forEach((h) => {
      if (!h || typeof h !== "object") return;
      const m = h.mode === "offline" || h.connectionMode === "offline" ? "offline" : "online";
      if (h.mode !== m) { h.mode = m; changed = true; }
      if (h.connectionMode !== m) { h.connectionMode = m; changed = true; }
    });

    if (d.version !== 2) { d.version = 2; changed = true; }
    return changed;
  }

  function loadSmart(pid) {
    try {
      const raw = localStorage.getItem(storageKey(pid));
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === "object") {
          const changed = repairSmartData(d);
          if (changed) saveSmart(d, pid);
          return d;
        }
      }
    } catch (e) {}
    return defaultSmart();
  }

  function saveSmart(data, pid) {
    try {
      localStorage.setItem(storageKey(pid), JSON.stringify(data));
    } catch (e) {}
  }

  function repairAllProfiles() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(SMART_PREFIX)) {
          const pid = k.slice(SMART_PREFIX.length);
          loadSmart(pid);
        }
      }
    } catch (e) {}
  }

  /* ================= 1. Smart SRS Ingestion (Strict Deduplication) ================= */
  function ingestPhrase(entry, pid) {
    if (!entry || !entry.en) return { added: false, key: "" };
    const enText = String(entry.en).trim();
    const key = normalizeKey(enText);
    if (!key) return { added: false, key: "" };

    const d = loadSmart(pid);
    const now = Date.now();
    const rawMeaning = String(entry.meaningFa || entry.fa || "").trim();
    const rawExplain = String(entry.explainFa || "").trim();
    const cleanMeaning = (rawMeaning && !looksLikeExplanationFa(rawMeaning)) ? rawMeaning : lookupKnownMeaningFa(enText);
    const cleanExplain = rawExplain || (rawMeaning && looksLikeExplanationFa(rawMeaning) ? rawMeaning : "");

    const existing = d.items[key];
    if (existing) {
      let changed = false;
      if (!existing.meaningFa && cleanMeaning) { existing.meaningFa = cleanMeaning; existing.fa = cleanMeaning; changed = true; }
      if (!existing.explainFa && cleanExplain) { existing.explainFa = cleanExplain; changed = true; }
      if (!existing.sourceLabel && entry.sourceLabel) { existing.sourceLabel = String(entry.sourceLabel).trim(); changed = true; }
      if (changed) saveSmart(d, pid);
      return { added: false, duplicate: true, key };
    }

    d.items[key] = {
      id: key,
      en: enText,
      fa: cleanMeaning,
      meaningFa: cleanMeaning,
      explainFa: cleanExplain,
      wrong: String(entry.wrong || "").trim(),
      source: entry.source || "dialogue",
      sourceId: entry.sourceId || "",
      sourceLabel: String(entry.sourceLabel || "").trim(),
      mistakeCount: 0,
      addedAt: now,
      lastReviewedAt: null,
      ef: 2.5,
      interval: 0,
      reps: 0,
      due: now,
      lapses: 0,
      d: 5,
      s: 0,
      modeIdx: Object.keys(d.items).length % 4
    };
    saveSmart(d, pid);
    return { added: true, duplicate: false, key };
  }

  function ingestConversation(dialogue, pid) {
    if (!dialogue) return { added: 0, total: 0 };
    const srcLabel = dialogue.titleFa || dialogue.titleEn || dialogue.id || "";
    const list = (Array.isArray(dialogue.phrases) && dialogue.phrases.length)
      ? dialogue.phrases
      : (Array.isArray(dialogue.turns) ? dialogue.turns.slice(0, 4) : []);
    let added = 0;
    list.forEach((item) => {
      if (!item || !item.en) return;
      const r = ingestPhrase({
        en: item.en,
        fa: item.fa || item.noteFa || "",
        source: "dialogue",
        sourceId: dialogue.id || "",
        sourceLabel: srcLabel
      }, pid);
      if (r.added) added++;
    });
    return { added, total: list.length };
  }

  function ingestMistake(entry, pid) {
    if (!entry) return { added: false, key: "" };
    const enText = String(entry.en || entry.correctEn || entry.right || "").trim();
    const wrongText = String(entry.wrong || entry.userSentence || "").trim();
    if (wrongText && enText && isOnlyCaseOrPunctDiff(wrongText, enText)) {
      return { added: false, skippedCasePunct: true, key: "" };
    }
    const key = normalizeKey(enText || wrongText);
    if (!key) return { added: false, key: "" };

    let meaningFa = String(entry.meaningFa || "").trim();
    let explainFa = String(entry.explainFa || "").trim();
    const legacyFa = String(entry.fa || "").trim();

    if (!meaningFa && legacyFa) {
      if (looksLikeExplanationFa(legacyFa)) {
        if (!explainFa) explainFa = legacyFa;
      } else {
        meaningFa = legacyFa;
      }
    }
    if (meaningFa && (looksLikeExplanationFa(meaningFa) || (explainFa && meaningFa === explainFa))) {
      if (!explainFa) explainFa = meaningFa;
      meaningFa = "";
    }
    if (!meaningFa) {
      meaningFa = lookupKnownMeaningFa(enText);
    }

    const d = loadSmart(pid);
    const now = Date.now();
    const existing = d.items[key];
    if (existing) {
      existing.mistakeCount = (existing.mistakeCount || 0) + 1;
      existing.due = now;
      if (wrongText) existing.wrong = wrongText;
      if (meaningFa) { existing.meaningFa = meaningFa; existing.fa = meaningFa; }
      if (explainFa) existing.explainFa = explainFa;
      if (entry.source && existing.source === "dialogue") existing.source = entry.source;
      saveSmart(d, pid);
      return { added: false, incremented: true, key, mistakeCount: existing.mistakeCount };
    }

    d.items[key] = {
      id: key,
      en: enText || wrongText,
      fa: meaningFa,
      meaningFa: meaningFa,
      explainFa: explainFa,
      wrong: wrongText,
      source: entry.source || "mistake",
      sourceId: entry.sourceId || "",
      sourceLabel: String(entry.sourceLabel || "").trim(),
      mistakeCount: 1,
      addedAt: now,
      lastReviewedAt: null,
      ef: 2.5,
      interval: 0,
      reps: 0,
      due: now,
      lapses: 1,
      d: 6,
      s: 0,
      modeIdx: Object.keys(d.items).length % 4
    };
    saveSmart(d, pid);
    return { added: true, incremented: false, key, mistakeCount: 1 };
  }

  /* ================= Real Active-Time Tracker (Excludes Idle & Hidden Tab) ================= */
  const IDLE_THRESHOLD_MS = 60000;
  let activeTracker = {
    lastInteractionAt: Date.now(),
    lastTickAt: Date.now(),
    windowFocused: typeof document !== "undefined" ? !document.hidden : true,
    audioPlaying: false,
    pendingSec: 0
  };

  function markActive(nowMs) {
    const t = typeof nowMs === "number" ? nowMs : Date.now();
    activeTracker.lastInteractionAt = t;
  }

  function setAudioPlaying(flag) {
    activeTracker.audioPlaying = !!flag;
    if (flag) markActive();
  }

  function flushActiveSeconds(pid) {
    if (!(activeTracker.pendingSec > 0) || !K.P) return;
    const addSec = activeTracker.pendingSec;
    activeTracker.pendingSec = 0;
    const d = loadSmart(pid);
    const k = K.todayKey();
    d.activeSeconds[k] = Math.round(((d.activeSeconds[k] || 0) + addSec) * 10) / 10;
    d.studyMinutes[k] = Math.round((d.activeSeconds[k] / 60) * 10) / 10;
    saveSmart(d, pid);
  }

  function tickActiveTime(nowMs, opts) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const dtMs = now - activeTracker.lastTickAt;
    activeTracker.lastTickAt = now;
    if (!K.P || dtMs <= 0) return 0;

    const forceVisible = opts && typeof opts.visible === "boolean" ? opts.visible : null;
    const isVisible = forceVisible !== null ? forceVisible : (!document.hidden && document.visibilityState === "visible");
    if (!isVisible) return 0;

    let activeMs = 0;
    if (activeTracker.audioPlaying) {
      activeMs = Math.min(dtMs, IDLE_THRESHOLD_MS);
    } else {
      const sliceStart = now - dtMs;
      const activeUntil = activeTracker.lastInteractionAt + IDLE_THRESHOLD_MS;
      const sliceEnd = Math.min(now, activeUntil);
      activeMs = Math.max(0, Math.min(sliceEnd - sliceStart, IDLE_THRESHOLD_MS));
    }

    if (activeMs <= 0) return 0;
    const sec = activeMs / 1000;
    activeTracker.pendingSec += sec;
    if ((opts && opts.flush) || activeTracker.pendingSec >= 5) {
      flushActiveSeconds(opts && opts.pid);
    }
    return sec;
  }

  function getActiveTrackerState() {
    return Object.assign({}, activeTracker, { idleThresholdMs: IDLE_THRESHOLD_MS });
  }

  ["pointerdown", "mousedown", "keydown", "input", "touchstart", "click", "scroll"].forEach((ev) => {
    document.addEventListener(ev, () => markActive(), { passive: true });
  });
  window.addEventListener("focus", () => {
    activeTracker.windowFocused = true;
    activeTracker.lastTickAt = Date.now();
    markActive();
  });
  window.addEventListener("blur", () => {
    tickActiveTime(Date.now(), { flush: true });
    activeTracker.windowFocused = false;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || document.visibilityState !== "visible") {
      tickActiveTime(Date.now(), { flush: true, visible: true });
    } else {
      activeTracker.lastTickAt = Date.now();
      markActive();
    }
  });
  window.addEventListener("pagehide", () => {
    tickActiveTime(Date.now(), { flush: true });
  });
  setInterval(() => {
    tickActiveTime(Date.now());
  }, 5000);

  // Deprecated no-op: fake fixed-minute inflation is removed in v3.8.1.
  function logMinutes() {}

  function recordRoleplayHistory(entry, pid) {
    if (!entry) return null;
    const d = loadSmart(pid);
    const mode = entry.mode === "offline" || entry.connectionMode === "offline" ? "offline" : "online";
    const rec = {
      at: entry.at || Date.now(),
      contextId: String(entry.contextId || ""),
      contextType: String(entry.contextType || "dialogue"),
      title: String(entry.title || ""),
      turns: Number(entry.turns || 0),
      mode: mode,
      connectionMode: mode,
      mistakesCount: Number(entry.mistakesCount || 0)
    };
    d.roleplayHistory.unshift(rec);
    d.roleplayHistory = d.roleplayHistory.slice(0, 30);
    saveSmart(d, pid);
    return rec;
  }

  /* ================= Smart Review Queue & 4 Varied Exercise Modes ================= */
  let SR = {
    active: false,
    modeFilter: "all", // all | meaning | listening | build | speaking
    mistakesOnly: false,
    queue: [],
    i: 0,
    done: 0,
    wrongInSession: 0,
    state: {}
  };

  function getAllSmartCards(pid) {
    const d = loadSmart(pid);
    const out = [];
    const seen = new Set();
    Object.values(d.items).forEach((item) => {
      if (!item || !item.en) return;
      seen.add(item.id);
      const cleanMeaning = (item.meaningFa && !looksLikeExplanationFa(item.meaningFa)) ? item.meaningFa : "";
      out.push({
        kind: "smart",
        id: item.id,
        en: item.en,
        fa: cleanMeaning,
        meaningFa: cleanMeaning,
        explainFa: item.explainFa || "",
        wrong: item.wrong || "",
        source: item.source || "dialogue",
        sourceLabel: item.sourceLabel || "",
        mistakeCount: item.mistakeCount || 0,
        modeIdx: item.modeIdx || 0,
        reps: item.reps || 0,
        interval: item.interval || 0,
        due: item.due || 0
      });
    });
    if (K.P && K.P.srs) {
      Object.keys(K.P.srs).forEach((vid) => {
        const c = K.P.srs[vid];
        const v = K.cardWord ? K.cardWord(vid) : K.VBY[vid];
        if (!c || !v) return;
        const nkey = normalizeKey(v.word);
        if (nkey && seen.has(nkey)) return;
        const exEn = (v.examples && v.examples[0] && v.examples[0].en) || v.word;
        out.push({
          kind: "vocab",
          id: vid,
          en: v.word,
          sentenceEn: exEn,
          fa: v.fa || "",
          meaningFa: v.fa || "",
          explainFa: "",
          wrong: "",
          source: "vocab",
          sourceLabel: tr("واژگان درس", "Lesson vocabulary"),
          mistakeCount: c.lapses || 0,
          modeIdx: (c.reps || 0) % 4,
          reps: c.reps || 0,
          interval: c.interval || 0,
          due: c.due || 0
        });
      });
    }
    return out;
  }

  function getDueCards(opts, pid) {
    const now = Date.now();
    const all = getAllSmartCards(pid);
    if (opts && opts.mistakesOnly) {
      return all.filter((c) => c.mistakeCount > 0).sort((a, b) => (b.mistakeCount - a.mistakeCount) || (a.due - b.due));
    }
    return all.filter((c) => c.due <= now).sort((a, b) => (b.mistakeCount - a.mistakeCount) || (a.due - b.due));
  }

  function reviewCardGrade(card, grade, pid) {
    const now = Date.now();
    if (card.kind === "vocab") {
      if (K.srsReview) K.srsReview(card.id, grade);
      return;
    }
    const d = loadSmart(pid);
    const item = d.items[card.id];
    if (!item) return;
    const nx = K.FSRS ? K.FSRS.next(item, grade, now) : {
      d: item.d || 5,
      s: grade >= 3 ? Math.max(1, (item.interval || 1) * 2) : 0.5,
      interval: grade >= 3 ? Math.max(1, Math.round((item.interval || 1) * 2)) : 1,
      due: now + (grade >= 3 ? DAY_MS * Math.max(1, Math.round((item.interval || 1) * 2)) : 600000),
      reps: grade >= 3 ? (item.reps || 0) + 1 : 0,
      lapses: grade < 3 ? (item.lapses || 0) + 1 : (item.lapses || 0),
      ef: item.ef || 2.5
    };
    item.d = nx.d;
    item.s = nx.s;
    item.interval = nx.interval;
    item.due = nx.due;
    item.reps = nx.reps;
    item.lapses = nx.lapses;
    item.ef = nx.ef;
    item.lastReviewedAt = now;
    item.modeIdx = ((item.modeIdx || 0) + 1) % 4;
    if (grade === 1) item.mistakeCount = (item.mistakeCount || 0) + 1;
    saveSmart(d, pid);
    if (window.LinguaP4) {
      try { window.LinguaP4.event("srs"); } catch (e) {}
    }
  }

  function pickModeForCard(card, idx) {
    if (SR.modeFilter && SR.modeFilter !== "all" && MODES.includes(SR.modeFilter)) {
      return SR.modeFilter;
    }
    return MODES[((card.modeIdx || 0) + idx) % MODES.length];
  }

  function modeMeta(mode) {
    const map = {
      meaning: { icon: "📖", fa: "معنی", en: "Meaning" },
      listening: { icon: "🎧", fa: "شنیدن", en: "Listening" },
      build: { icon: "🧩", fa: "ساختن جمله", en: "Sentence Building" },
      speaking: { icon: "🗣️", fa: "گفتن", en: "Speaking" }
    };
    return map[mode] || map.meaning;
  }

  function countWords(str) {
    return String(str || "").replace(/[.,!?;:"'()\[\]؟،؛—–\-]+/g, " ").trim().split(/\s+/).filter(Boolean).length;
  }

  function classifyMeaningItem(en, meaningFa) {
    const enWords = countWords(en);
    const faWords = countWords(meaningFa);
    const isQuestion = /[?؟]\s*$/.test(String(en || "").trim()) || /[?؟]\s*$/.test(String(meaningFa || "").trim());
    const kind = enWords <= 2 ? "word" : (enWords <= 5 ? "phrase" : "sentence");
    return { enWords, faWords, isQuestion, kind, subType: isQuestion ? "question" : "statement" };
  }

  function gatherCleanMeaningPool() {
    const items = [];
    const seen = new Set();
    const push = (en, meaningFa) => {
      const m = String(meaningFa || "").trim();
      const e = String(en || "").trim();
      if (!e || !m || seen.has(m) || looksLikeExplanationFa(m)) return;
      seen.add(m);
      const cls = classifyMeaningItem(e, m);
      items.push({ en: e, meaningFa: m, ...cls });
    };
    getAllSmartCards().forEach((c) => {
      if (c.meaningFa) push(c.en, c.meaningFa);
    });
    const dialogues = (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES.dialogues) || [];
    for (let i = 0; i < dialogues.length; i++) {
      const d = dialogues[i];
      (d.phrases || []).forEach((p) => push(p.en, p.fa));
      (d.turns || []).forEach((t) => push(t.en, t.fa));
    }
    if (Array.isArray(K.VOCAB)) {
      for (let i = 0; i < K.VOCAB.length; i++) {
        const v = K.VOCAB[i];
        if (!v) continue;
        if (v.word && v.fa) push(v.word, v.fa);
        if (v.examples && v.examples[0] && v.examples[0].en && v.examples[0].fa) {
          push(v.examples[0].en, v.examples[0].fa);
        }
      }
    }
    return items;
  }

  function buildMeaningChoices(card) {
    const right = String(card.meaningFa || "").trim();
    if (!right || looksLikeExplanationFa(right)) return null;

    const target = classifyMeaningItem(card.en, right);
    const minFa = Math.max(1, Math.floor(target.faWords * 0.55));
    const maxFa = Math.max(target.faWords + 2, Math.ceil(target.faWords * 1.65));
    const maxEnDiff = Math.max(2, Math.ceil(target.enWords * 0.5));

    const all = gatherCleanMeaningPool().filter((x) => x.meaningFa !== right);
    // Tier 1: exact same kind (word/phrase/sentence) + same subType (question/statement) + similar length
    const tier1 = all.filter((x) =>
      x.kind === target.kind &&
      x.subType === target.subType &&
      x.faWords >= minFa && x.faWords <= maxFa &&
      Math.abs(x.enWords - target.enWords) <= maxEnDiff
    );
    let chosen = K.shuffle(tier1).slice(0, 3);

    // Tier 2 (fallback if <3): same kind + similar length (any statement/question)
    if (chosen.length < 3) {
      const used = new Set(chosen.map((x) => x.meaningFa));
      const tier2 = all.filter((x) =>
        !used.has(x.meaningFa) &&
        x.kind === target.kind &&
        x.faWords >= minFa && x.faWords <= maxFa
      );
      chosen = chosen.concat(K.shuffle(tier2).slice(0, 3 - chosen.length));
    }

    // Tier 3 (last resort, still same kind so word NEVER mixes with full sentence)
    if (chosen.length < 2) {
      const used = new Set(chosen.map((x) => x.meaningFa));
      const tier3 = all.filter((x) => !used.has(x.meaningFa) && x.kind === target.kind);
      chosen = chosen.concat(K.shuffle(tier3).slice(0, 3 - chosen.length));
    }

    const distractors = chosen.map((x) => x.meaningFa).slice(0, 3);
    if (distractors.length < 2) return null;
    const opts = K.shuffle([right].concat(distractors));
    return { opts, answerIdx: opts.indexOf(right) };
  }

  function sentenceTargetOf(card) {
    const raw = (card.sentenceEn && card.sentenceEn.trim().split(/\s+/).length >= 2) ? card.sentenceEn : card.en;
    const words = String(raw || "").replace(/[.,!?;:]+$/g, "").trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return { sentence: raw.trim(), words };
    const fallback = "I use " + String(card.en || "this").trim() + " every day";
    return { sentence: fallback, words: fallback.split(/\s+/) };
  }

  function prepareCardState(card, idx) {
    const mode = pickModeForCard(card, idx);
    const st = { mode, revealed: false, answered: false, ok: null, choiceIdx: -1 };
    if (mode === "meaning" || mode === "listening") {
      st.mcq = buildMeaningChoices(card);
    } else if (mode === "build") {
      const target = sentenceTargetOf(card);
      let shuffled = K.shuffle(target.words.map((w, i) => ({ w, id: i, used: false })));
      if (shuffled.length > 1 && shuffled.map((x) => x.w).join(" ") === target.words.join(" ")) {
        shuffled = shuffled.slice(1).concat(shuffled[0]);
      }
      st.target = target;
      st.bank = shuffled;
      st.picked = [];
    } else if (mode === "speaking") {
      st.recorded = false;
      st.recording = false;
    }
    SR.state = st;
  }

  function startSmartReview(opts) {
    opts = opts || {};
    SR.modeFilter = opts.mode || SR.modeFilter || "all";
    SR.mistakesOnly = !!opts.mistakesOnly;
    const due = getDueCards({ mistakesOnly: SR.mistakesOnly }).slice(0, 20);
    if (!due.length) {
      K.toast(tr("الان کارتی برای مرور آماده نیست.", "No cards due for review right now."));
      renderSmartReview();
      return;
    }
    SR.active = true;
    SR.queue = due;
    SR.i = 0;
    SR.done = 0;
    SR.wrongInSession = 0;
    prepareCardState(SR.queue[0], 0);
    renderSmartReview();
    if (SR.state.mode === "listening") {
      try { K.Audio.speak(SR.queue[0].en, false); } catch (e) {}
    }
  }

  function renderSmartReview() {
    if (SR.active) return renderSmartReviewCard();

    const all = getAllSmartCards();
    const due = getDueCards();
    const upcoming = all.filter((c) => c.due > Date.now()).length;
    const mistakeItems = all.filter((c) => c.mistakeCount > 0);
    const consolidated = all.filter((c) => c.reps >= 2 && c.interval >= 6).length;

    const modeChips = [
      { id: "all", label: tr("✨ ترکیبی (همهٔ ۴ نوع)", "✨ Mixed (All 4)") },
      { id: "meaning", label: "📖 " + tr("معنی", "Meaning") },
      { id: "listening", label: "🎧 " + tr("شنیدن", "Listening") },
      { id: "build", label: "🧩 " + tr("ساختن جمله", "Sentence Build") },
      { id: "speaking", label: "🗣️ " + tr("گفتن", "Speaking") }
    ].map((m) =>
      '<button type="button" class="chip ' + (SR.modeFilter === m.id ? "on" : "") + '" data-sr-mode="' + m.id + '">' + esc(m.label) + '</button>'
    ).join("");

    const body =
      '<div class="card" id="smart-review-hub">' +
        '<h2>' + tr("مرور هوشمند", "Smart Review") + '</h2>' +
        '<p class="small muted">' + tr(
          "عبارت‌های مکالمه‌های تمرین‌شده، واژه‌های درس‌ها و سؤال‌های غلط بدون تکرار وارد این صف می‌شوند و با ۴ نوع تمرین متنوع مرور می‌شوند: معنی، شنیدن، ساختن جمله و گفتن.",
          "Expressions from practiced conversations, lesson words, and wrong answers enter this deduplicated queue and cycle across 4 varied modes: Meaning, Listening, Sentence Building, and Speaking."
        ) + '</p>' +
        '<div class="grid2">' +
          '<div class="stat"><div class="lbl">' + tr("آمادهٔ مرور", "Due now") + '</div><div class="val" id="sr-due-count">' + num(due.length) + '</div></div>' +
          '<div class="stat"><div class="lbl">' + tr("کل کارت‌های یکتا", "Unique cards") + '</div><div class="val" id="sr-total-count">' + num(all.length) + '</div></div>' +
        '</div>' +
        '<div class="grid2" style="margin-top:8px">' +
          '<div class="stat"><div class="lbl">' + tr("عبارت‌های تثبیت‌شده", "Consolidated") + '</div><div class="val">' + num(consolidated) + '</div></div>' +
          '<div class="stat"><div class="lbl">' + tr("خطاهای پرتکرار", "Frequent mistakes") + '</div><div class="val">' + num(mistakeItems.length) + '</div></div>' +
        '</div>' +
        '<div class="small muted" style="margin:12px 0 6px">' + tr("نوع تمرین:", "Exercise mode:") + '</div>' +
        '<div class="sr-mode-bar" role="group" aria-label="' + tr("انتخاب نوع تمرین مرور", "Choose review exercise mode") + '">' + modeChips + '</div>' +
        (due.length
          ? '<button type="button" class="btn pri block" style="margin-top:12px" id="sr-start-btn" data-act="review-start">' + tr("شروع مرور هوشمند", "Start Smart Review") + ' (' + num(due.length) + ')</button>'
          : '<div class="feedback info" style="margin-top:12px">' + (all.length
              ? tr("الان کارتی برای مرور نداری. " + num(upcoming) + " کارت در روزهای آینده سررسید می‌شوند.", "No cards due right now. " + num(upcoming) + " cards are scheduled for upcoming days.")
              : tr("هنوز کارتی در صف نیست. با تمرین یک مکالمه یا درس، عبارت‌ها خودکار اینجا می‌آیند.", "No cards yet. Practice any conversation or lesson and phrases will appear here automatically.")) + '</div>') +
        (mistakeItems.length
          ? '<button type="button" class="btn block" style="margin-top:8px" data-smart-practice-mistakes="1">🎯 ' + tr("مرور اختصاصی خطاها", "Practice Mistakes Only") + ' (' + num(mistakeItems.length) + ')</button>'
          : '') +
      '</div>';

    K.render(K.topBar(tr("مرور هوشمند", "Smart Review")) + body + K.navBar("review"));
  }

  function renderSmartReviewCard() {
    if (SR.i >= SR.queue.length) {
      SR.active = false;
      const done = SR.done;
      if (done > 0) {
        tickActiveTime(Date.now(), { flush: true });
        if (window.LinguaHomePath && window.LinguaHomePath.onActivity) {
          window.LinguaHomePath.onActivity("review");
        }
      }
      K.render(
        K.topBar(tr("مرور هوشمند", "Smart Review"), "review") +
        '<div class="card" id="smart-review-done" style="text-align:center">' +
          '<div class="big-emoji">🔁</div>' +
          '<h2>' + tr("مرور هوشمند تمام شد", "Smart Review Complete") + '</h2>' +
          '<p>' + num(done) + ' ' + tr("کارت با موفقیت مرور شد.", "cards reviewed.") + '</p>' +
          '<div class="row" style="justify-content:center;margin-top:12px">' +
            '<button type="button" class="btn pri" data-go="review">' + tr("بازگشت به مرور", "Back to Review") + '</button>' +
            '<button type="button" class="btn" data-go="weekly-report">📊 ' + tr("گزارش هفتگی", "Weekly Report") + '</button>' +
          '</div>' +
        '</div>' +
        K.navBar("review")
      );
      return;
    }

    const card = SR.queue[SR.i];
    const st = SR.state;
    const meta = modeMeta(st.mode);
    const pctDone = Math.round((SR.i / SR.queue.length) * 100);
    let inner = "";

    const sourceBadge = card.sourceLabel
      ? '<span class="small muted">' + esc(card.sourceLabel) + (card.mistakeCount > 0 ? ' · ' + tr("خطا: ", "Mistakes: ") + num(card.mistakeCount) : '') + '</span>'
      : '';

    if (st.mode === "meaning") {
      inner += '<div class="en sr-phrase" dir="ltr">' + esc(card.en) + '</div>' + K.audioBtns(card.en);
      if (card.wrong) {
        inner += '<div class="small muted" style="margin:6px 0">' + tr("اشتباه قبلی: ", "Previous mistake: ") + '<span class="en bad-text" dir="ltr">' + esc(card.wrong) + '</span></div>';
      }
      if (st.mcq) {
        inner += '<p class="small muted" style="margin:10px 0 6px">' + tr("معنی درست فارسی را انتخاب کن:", "Choose the right Persian meaning:") + '</p>';
        inner += '<div class="opts">' + st.mcq.opts.map((o, idx) => {
          let cls = "";
          if (st.answered) {
            if (idx === st.mcq.answerIdx) cls = "good";
            else if (idx === st.choiceIdx) cls = "wrong";
          }
          return '<button type="button" class="opt ' + cls + '" data-sr-mcq="' + idx + '"' + (st.answered ? " disabled" : "") + '>' + esc(o) + '</button>';
        }).join("") + '</div>';
        if (st.answered) {
          inner += '<div class="feedback ' + (st.ok ? "good" : "wrong") + '" style="margin-top:8px">' +
            (st.ok ? tr("آفرین! دقیق و درست بود.", "Well done! That is right.") : tr("معنی درست: ", "Correct meaning: ") + esc(card.meaningFa || st.mcq.opts[st.mcq.answerIdx])) +
            (card.explainFa ? '<div class="small" style="margin-top:4px"><b>' + tr("نکتهٔ خطا: ", "Mistake note: ") + '</b>' + esc(card.explainFa) + '</div>' : '') +
            '</div><button type="button" class="btn pri block" style="margin-top:10px" data-sr-next="' + (st.ok ? 3 : 1) + '">' + tr("کارت بعدی ←", "Next card →") + '</button>';
        }
      } else {
        if (!st.revealed) {
          inner += '<button type="button" class="btn pri block" style="margin-top:12px" data-sr-reveal="1">' + tr("نمایش معنی", "Show meaning") + '</button>';
        } else {
          inner += '<div class="card" style="margin-top:10px">' +
            (card.meaningFa ? '<div><b>' + esc(card.meaningFa) + '</b></div>' : '') +
            (card.explainFa ? '<div class="small muted" style="margin-top:4px"><b>' + tr("نکتهٔ خطا: ", "Mistake note: ") + '</b>' + esc(card.explainFa) + '</div>' : '') +
            (!card.meaningFa && !card.explainFa ? '<b>' + esc(card.en) + '</b>' : '') +
            '</div>' +
            '<div class="grid2" style="margin-top:10px">' +
              '<button type="button" class="btn" data-sr-next="1">' + tr("دوباره", "Again") + '</button>' +
              '<button type="button" class="btn" data-sr-next="2">' + tr("سخت", "Hard") + '</button>' +
              '<button type="button" class="btn pri" data-sr-next="3">' + tr("خوب", "Good") + '</button>' +
              '<button type="button" class="btn" data-sr-next="4">' + tr("آسان", "Easy") + '</button>' +
            '</div>';
        }
      }
    } else if (st.mode === "listening") {
      inner += '<div class="sr-listen-box" data-listen-hidden="' + (st.answered || st.revealed ? "0" : "1") + '">' +
        '<div class="small muted">' + tr("اول فقط گوش بده، بعد معنی درست را انتخاب کن:", "Listen first without text, then choose the meaning:") + '</div>' +
        '<div class="row" style="justify-content:center;margin:10px 0">' +
          K.sayBtn(card.en, false, "🔊 " + tr("پخش جمله", "Play audio")) +
          K.sayBtn(card.en, true, "🐢 " + tr("پخش آهسته", "Slow")) +
        '</div>' +
        ((st.answered || st.revealed) ? '<div class="en sr-phrase" dir="ltr" style="margin-top:8px">' + esc(card.en) + '</div>' : '<div class="small muted" id="sr-listen-mask">' + tr("متن انگلیسی بعد از پاسخ نمایش داده می‌شود.", "English text appears after you answer.") + '</div>') +
      '</div>';
      if (st.mcq) {
        inner += '<div class="opts" style="margin-top:10px">' + st.mcq.opts.map((o, idx) => {
          let cls = "";
          if (st.answered) {
            if (idx === st.mcq.answerIdx) cls = "good";
            else if (idx === st.choiceIdx) cls = "wrong";
          }
          return '<button type="button" class="opt ' + cls + '" data-sr-mcq="' + idx + '"' + (st.answered ? " disabled" : "") + '>' + esc(o) + '</button>';
        }).join("") + '</div>';
        if (st.answered) {
          inner += '<div class="feedback ' + (st.ok ? "good" : "wrong") + '" style="margin-top:8px">' +
            (st.ok ? tr("شنیداری عالی بود!", "Great listening!") : tr("معنی درست: ", "Correct meaning: ") + esc(card.fa || st.mcq.opts[st.mcq.answerIdx])) +
            '</div><button type="button" class="btn pri block" style="margin-top:10px" data-sr-next="' + (st.ok ? 3 : 1) + '">' + tr("کارت بعدی ←", "Next card →") + '</button>';
        }
      } else {
        if (!st.revealed) {
          inner += '<button type="button" class="btn pri block" style="margin-top:12px" data-sr-reveal="1">' + tr("نمایش متن و معنی", "Reveal text & meaning") + '</button>';
        } else {
          inner += '<div class="card" style="margin-top:8px"><b>' + esc(card.fa || card.en) + '</b></div>' +
            '<div class="grid2" style="margin-top:10px">' +
              '<button type="button" class="btn" data-sr-next="1">' + tr("دوباره", "Again") + '</button>' +
              '<button type="button" class="btn pri" data-sr-next="3">' + tr("فهمیدم", "Understood") + '</button>' +
            '</div>';
        }
      }
    } else if (st.mode === "build") {
      inner += '<div class="small muted">' + tr("کلمه‌ها را به ترتیب بچین تا جملهٔ درست انگلیسی ساخته شود:", "Tap the words in order to build the English sentence:") + '</div>';
      if (card.fa) inner += '<div style="margin:6px 0 10px;font-weight:600">' + esc(card.fa) + '</div>';
      inner += '<div class="answer-box" id="sr-build-answer" dir="ltr">' +
        (st.picked.length
          ? st.picked.map((p, k) => '<button type="button" data-sr-unpick="' + k + '"' + (st.answered ? " disabled" : "") + '>' + esc(p.w) + '</button>').join("")
          : '<span class="small muted">' + tr("روی کلمه‌های پایین بزن…", "Tap words below…") + '</span>') +
      '</div>';
      inner += '<div class="tokens" id="sr-build-tokens" dir="ltr">' +
        st.bank.map((b, k) => '<button type="button" data-sr-pick="' + k + '"' + (b.used || st.answered ? " disabled" : "") + '>' + esc(b.w) + '</button>').join("") +
      '</div>';
      if (!st.answered) {
        inner += '<button type="button" class="btn pri block" style="margin-top:10px" data-sr-build-check="1"' + (st.picked.length ? "" : " disabled") + '>' + tr("بررسی جمله", "Check sentence") + '</button>';
      } else {
        inner += '<div class="feedback ' + (st.ok ? "good" : "wrong") + '" style="margin-top:10px">' +
          (st.ok
            ? tr("عالی! جمله را دقیق ساختی.", "Great! You built the sentence accurately.")
            : tr("جملهٔ درست: ", "Correct sentence: ") + '<span class="en" dir="ltr">' + esc(st.target.sentence) + '</span>') +
          '</div>' +
          K.audioBtns(st.target.sentence) +
          '<button type="button" class="btn pri block" style="margin-top:10px" data-sr-next="' + (st.ok ? 3 : 1) + '">' + tr("کارت بعدی ←", "Next card →") + '</button>';
      }
    } else if (st.mode === "speaking") {
      inner += '<div class="small muted">' + tr("اول نمونه را بشنو، سپس با صدای بلند بگو و خودت را ارزیابی کن (بدون نمرهٔ ساختگی تلفظ):", "Listen to the model, say it aloud, and self-check honestly (no fake pronunciation score):") + '</div>';
      inner += '<div class="en sr-phrase" dir="ltr" style="margin:10px 0">' + esc(card.en) + '</div>';
      if (card.fa) inner += '<div class="small muted" style="margin-bottom:8px">' + esc(card.fa) + '</div>';
      inner += '<div class="row" style="margin:8px 0">' +
        K.sayBtn(card.en, false, "🔊 " + tr("شنیدن نمونه", "Listen to model")) +
        K.sayBtn(card.en, true, "🐢 " + tr("آهسته", "Slow")) +
      '</div>';
      inner += '<div class="small muted" style="margin:10px 0 8px">' + tr("آیا توانستی جمله را روان و راحت با صدای بلند بگویی؟", "Could you say the phrase aloud comfortably?") + '</div>';
      inner += '<div class="grid2">' +
        '<button type="button" class="btn pri" data-sr-next="3">✓ ' + tr("راحت گفتم", "Said it comfortably") + '</button>' +
        '<button type="button" class="btn" data-sr-next="1">↺ ' + tr("نیاز به تمرین بیشتر", "Need more practice") + '</button>' +
      '</div>';
    }

    K.render(
      K.topBar(tr("مرور هوشمند", "Smart Review"), "review") +
      '<div class="progress-top"><i style="width:' + pctDone + '%"></i></div>' +
      '<div class="sr-card-meta">' +
        '<span class="tag" data-sr-active-mode="' + st.mode + '">' + meta.icon + ' ' + esc(tr(meta.fa, meta.en)) + '</span>' +
        '<span class="small muted">' + num(SR.i + 1) + ' ' + tr("از", "of") + ' ' + num(SR.queue.length) + '</span>' +
      '</div>' +
      '<div class="card" id="smart-review-card">' +
        (sourceBadge ? '<div style="margin-bottom:6px">' + sourceBadge + '</div>' : '') +
        inner +
      '</div>' +
      K.navBar("review")
    );
  }

  /* ================= 2. Open Roleplay with AI Tutor (5-8 Turns + End Feedback + Offline Fallback) ================= */
  const DEFAULT_ONLINE_URL = "https://lingua-ai-tutor-io4n.netlify.app";
  let RP = null;
  let pendingOfflineBanner = "";

  function roleplayCardHtml(ctx) {
    if (!ctx || !ctx.id) return "";
    const type = ctx.contextType === "dialogue" ? "dialogue" : "lesson";
    return '<div class="card smart-rp-promo" data-smart-rp-promo="' + esc(type) + '">' +
      '<div class="hp-card-head">' +
        '<div><h3 style="margin:0">🎭 ' + tr("نقش‌آفرینی آزاد با معلم هوشمند", "Open Roleplay with AI Tutor") + '</h3>' +
        '<div class="small muted">' + tr("۵ تا ۸ نوبت گفتگوی آزاد در همین موقعیت · پایان گفتگو ۲ تا ۳ خطای مهم با توضیح فارسی وارد مرور هوشمند می‌شود", "5–8 turns of open roleplay in this scenario · 2–3 key mistakes with Persian notes go straight to Smart Review") + '</div></div>' +
      '</div>' +
      '<button type="button" class="btn pri block" style="margin-top:10px" data-smart-roleplay-type="' + esc(type) + '" data-smart-roleplay-id="' + esc(ctx.id) + '">🎭 ' + tr("شروع نقش‌آفرینی آزاد (۵ تا ۸ نوبت)", "Start Open Roleplay (5–8 turns)") + '</button>' +
    '</div>';
  }

  function resolveContext(type, id) {
    if (type === "dialogue") {
      const list = (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES.dialogues) || [];
      const d = list.find((x) => x.id === id) || list[0];
      if (d) {
        return {
          contextType: "dialogue",
          id: d.id,
          titleFa: d.titleFa || d.titleEn,
          titleEn: d.titleEn || d.titleFa,
          cefr: d.cefr || "A1",
          scenario: d.situationEn || d.titleEn || "Everyday conversation",
          scenarioFa: d.situationFa || d.titleFa || "",
          openingEn: (d.turns && d.turns[0] && d.turns[0].en) || ("Hi! Let's practice: " + (d.titleEn || "our conversation") + ". How would you start?"),
          openingFa: (d.turns && d.turns[0] && d.turns[0].fa) || "سلام! بیا در همین موقعیت آزاد گفتگو کنیم."
        };
      }
    }
    const masterLessons = window.LINGUA_MASTER_LESSONS || {};
    const ml = masterLessons[id];
    if (ml) {
      const dLine = ml.dialogue && ml.dialogue.lines && ml.dialogue.lines[0];
      return {
        contextType: "lesson",
        id: ml.id || id,
        titleFa: ml.titleFa || ml.titleEn || id,
        titleEn: ml.titleEn || ml.titleFa || id,
        cefr: (ml.level || "A1").toUpperCase(),
        scenario: (ml.goalFa || ml.titleEn || "Lesson speaking practice"),
        scenarioFa: ml.goalFa || ml.titleFa || "",
        openingEn: (dLine && dLine.en) || ("Welcome! Let's practice what you learned in \"" + (ml.titleEn || "this lesson") + "\". Tell me a sentence to begin!"),
        openingFa: (dLine && dLine.fa) || "خوش آمدی! بیا دربارهٔ موضوع این درس ۵ تا ۸ نوبت آزاد گفتگو کنیم."
      };
    }
    // Standard lesson fallback
    let found = null;
    (K.LEVELS || []).forEach((lv) => (lv.stages || []).forEach((st) => (st.lessons || []).forEach((ls) => {
      if (ls.id === id) found = { ls, lv };
    })));
    if (found) {
      return {
        contextType: "lesson",
        id: found.ls.id,
        titleFa: found.ls.titleFa,
        titleEn: found.ls.titleEn || found.ls.titleFa,
        cefr: found.lv.code || "A1",
        scenario: found.ls.titleEn || found.ls.titleFa,
        scenarioFa: found.ls.titleFa,
        openingEn: "Hi! Let's do a short free roleplay about \"" + (found.ls.titleEn || found.ls.titleFa) + "\". Go ahead!",
        openingFa: "سلام! بیا دربارهٔ موضوع این درس به صورت آزاد گفتگو کنیم."
      };
    }
    return {
      contextType: type || "lesson",
      id: id || "general",
      titleFa: tr("مکالمهٔ آزاد", "Free Roleplay"),
      titleEn: "Free Roleplay",
      cefr: (K.currentPathLevel && K.currentPathLevel().code) || "A1",
      scenario: "Everyday English conversation",
      scenarioFa: "گفتگوی روزمرهٔ انگلیسی",
      openingEn: "Hello! Ready to practice a natural conversation together?",
      openingFa: "سلام! آماده‌ای یک گفتگوی طبیعی و آزاد را شروع کنیم؟"
    };
  }

  async function getOnlineConfig() {
    let raw = null;
    try { raw = await K.kvGet("settings:online"); } catch (e) {}
    const s = raw || (window.LinguaPhase3Debug && window.LinguaPhase3Debug.onlineCfg) || {};
    const quota = (!s.quota || s.quota === 30) ? 300 : s.quota;
    const code = String(s.code || "").trim();
    if (s.disabled) return { url: "", code, quota, disabled: true };
    let url = String(s.url || "").trim();
    if (url === "https://lingua-ai-tutor.nova-e262f8.workers.dev") url = "";
    return { url: url || DEFAULT_ONLINE_URL, code, quota, disabled: false };
  }

  function isDeviceOnline() {
    try {
      if (window.LinguaNative && window.LinguaNative.networkOnline && !window.LinguaNative.networkOnline()) return false;
    } catch (e) {}
    if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
    return true;
  }

  async function postTutor(cfg, payload) {
    const dbg = window.LinguaPhase3Debug;
    if (dbg && dbg.OnlineAI && typeof dbg.OnlineAI.request === "function" && window.LinguaNative && window.LinguaNative.httpRequest) {
      return dbg.OnlineAI.request("POST", "/tutor", payload);
    }
    const base = String((cfg && cfg.url) || DEFAULT_ONLINE_URL).replace(/\/+$/, "") || DEFAULT_ONLINE_URL;
    const headers = { "Content-Type": "application/json", "X-Lingua-Client": "com.peymanzibaeifar.linguaai" };
    if (cfg && cfg.code) {
      headers["X-Lingua-Access"] = cfg.code;
      headers["X-Lingua-Access-Code"] = cfg.code;
    }
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = setTimeout(() => { if (ctl) ctl.abort(); }, 25000);
    try {
      const r = await fetch(base + "/tutor", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: ctl ? ctl.signal : undefined
      });
      clearTimeout(to);
      const text = await r.text();
      let data = {};
      try { data = JSON.parse(text); } catch (e) {}
      return { ok: r.ok, status: r.status, data, body: text };
    } catch (e) {
      clearTimeout(to);
      return { ok: false, status: 0, error: e && e.name === "AbortError" ? "timeout" : "network", data: {} };
    }
  }

  async function switchToOfflineFallback(ctx) {
    const notice = tr(
      "اینترنت یا معلم هوشمند در دسترس نیست؛ تمرین آفلاین جایگزین باز شد. در حالت آفلاین بررسی محدود است.",
      "Internet or AI Tutor is unavailable; offline speaking practice opened instead. In offline mode, checking is limited."
    );
    pendingOfflineBanner = notice;
    K.toast(notice);
    if (ctx && ctx.contextType === "dialogue" && ctx.id && window.LinguaAefRoutes && window.LinguaAefRoutes["aef-dialogue"]) {
      await K.go("aef-dialogue", { id: ctx.id, tab: "roleplay" });
      injectOfflineBanner();
      return;
    }
    // For lessons: open a matching level dialogue in offline roleplay mode, or dialogues screen
    const list = (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES.dialogues) || [];
    const cefr = String((ctx && ctx.cefr) || "").toUpperCase();
    const match = list.find((d) => String(d.cefr || "").toUpperCase() === cefr) || list[0];
    if (match && window.LinguaAefRoutes && window.LinguaAefRoutes["aef-dialogue"]) {
      await K.go("aef-dialogue", { id: match.id, tab: "roleplay" });
      injectOfflineBanner();
      return;
    }
    await K.go("dialogues");
    injectOfflineBanner();
  }

  function injectOfflineBanner() {
    if (!pendingOfflineBanner) return;
    const msg = pendingOfflineBanner;
    pendingOfflineBanner = "";
    setTimeout(() => {
      const app = document.getElementById("app");
      if (!app || app.querySelector("#smart-offline-fallback-banner")) return;
      const top = app.querySelector(".top");
      const html = '<div class="feedback info" id="smart-offline-fallback-banner" role="status" style="margin:8px 0">' + esc(msg) + '</div>';
      if (top) top.insertAdjacentHTML("afterend", html);
      else app.insertAdjacentHTML("afterbegin", html);
    }, 30);
  }

  // Offline limited checker: ONLY clear grammar errors, NEVER capitalization/period, NEVER fabricated items.
  function analyzeLocalMistakes(userMessages) {
    const rules = [
      { re: /\bi am go\b/i, fix: (s) => s.replace(/\bi am go\b/i, "I am going"), fa: "بعد از am/is/are برای زمان حال استمراری باید فعل با ing بیاید (I am going)." },
      { re: /\bi have (\d+) years\b/i, fix: (s) => s.replace(/\bi have (\d+) years\b/i, "I am $1 years old"), fa: "برای گفتن سن در انگلیسی به‌جای have از am استفاده می‌کنیم (I am … years old)." },
      { re: /\bhe go\b/i, fix: (s) => s.replace(/\bhe go\b/i, "he goes"), fa: "برای سوم‌شخص مفرد (he/she/it) در حال ساده فعل s/es می‌گیرد (he goes)." },
      { re: /\bshe go\b/i, fix: (s) => s.replace(/\bshe go\b/i, "she goes"), fa: "برای سوم‌شخص مفرد (she) در حال ساده فعل es می‌گیرد (she goes)." },
      { re: /\bi want book\b/i, fix: (s) => s.replace(/\bi want book\b/i, "I want to book"), fa: "بعد از want وقتی فعل دیگری می‌آید، باید to بگذاریم (I want to book)." },
      { re: /\bcan i has\b/i, fix: (s) => s.replace(/\bcan i has\b/i, "Can I have"), fa: "بعد از can همیشه شکل سادهٔ فعل می‌آید (Can I have)." },
      { re: /\byesterday i go\b/i, fix: (s) => s.replace(/\byesterday i go\b/i, "Yesterday I went"), fa: "برای کار گذشته (yesterday) باید شکل گذشتهٔ فعل را به کار ببریم (went)." },
      { re: /\bi no like\b/i, fix: (s) => s.replace(/\bi no like\b/i, "I don't like"), fa: "برای منفی کردن حال ساده از don't استفاده می‌کنیم نه no (I don't like)." },
      { re: /\bvery much thank\b/i, fix: (s) => s.replace(/\bvery much thank\b/i, "Thank you very much"), fa: "عبارت طبیعی و درست «Thank you very much» است." }
    ];
    const found = [];
    const seen = new Set();
    (userMessages || []).forEach((raw) => {
      const txt = String(raw || "").trim();
      if (!txt) return;
      for (const r of rules) {
        if (r.re.test(txt)) {
          const corr = r.fix(txt);
          if (isOnlyCaseOrPunctDiff(txt, corr)) break;
          const k = normalizeKey(corr);
          if (k && !seen.has(k)) {
            seen.add(k);
            found.push({
              userSentence: txt,
              explainFa: r.fa,
              correctEn: corr,
              meaningFa: lookupKnownMeaningFa(corr)
            });
          }
          break;
        }
      }
    });
    return found.slice(0, 3);
  }

  function extractStructuredMistakes(data) {
    let list = null;
    if (data && Array.isArray(data.mistakes)) {
      list = data.mistakes;
    } else if (data && typeof data.reply === "string") {
      try {
        const parsedObj = JSON.parse(data.reply.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim());
        if (parsedObj && Array.isArray(parsedObj.mistakes)) list = parsedObj.mistakes;
      } catch (e) {}
      if (!list) {
        const m = data.reply.match(/\[\s*\{[\s\S]*\}\s*\]/);
        if (m) {
          try {
            const parsed = JSON.parse(m[0]);
            if (Array.isArray(parsed)) list = parsed;
          } catch (e) {}
        }
      }
    }
    if (!Array.isArray(list)) return { structured: false, mistakes: [] };
    const clean = [];
    const seen = new Set();
    list.forEach((x) => {
      if (!x || typeof x !== "object") return;
      const correctEn = String(x.correctEn || x.corrected || x.right || "").trim();
      const explainFa = String(x.explainFa || x.explanationFa || x.whyFa || "").trim();
      const userSentence = String(x.userSentence || x.wrong || "").trim();
      let meaningFa = String(x.meaningFa || "").trim();
      if (!correctEn || !explainFa) return;
      if (userSentence && isOnlyCaseOrPunctDiff(userSentence, correctEn)) return;
      if (meaningFa && (looksLikeExplanationFa(meaningFa) || meaningFa === explainFa)) meaningFa = "";
      if (!meaningFa) meaningFa = lookupKnownMeaningFa(correctEn);
      const k = normalizeKey(correctEn);
      if (!k || seen.has(k)) return;
      seen.add(k);
      clean.push({ userSentence, explainFa, correctEn, meaningFa });
    });
    return { structured: true, mistakes: clean.slice(0, 3) };
  }

  async function openRoleplay(type, id) {
    const ctx = resolveContext(type, id);
    const cfg = await getOnlineConfig();
    if (!isDeviceOnline() || cfg.disabled || !cfg.url || !cfg.code) {
      await switchToOfflineFallback(ctx);
      return;
    }
    RP = {
      ctx,
      cfg,
      minTurns: 5,
      maxTurns: 8,
      userTurns: 0,
      busy: false,
      finished: false,
      feedback: null,
      error: "",
      msgs: [
        { role: "tutor", text: ctx.openingEn, fa: ctx.openingFa }
      ]
    };
    const toastEl = document.getElementById("toast"); if (toastEl) toastEl.classList.remove("show");
    await K.go("open-roleplay", { type: ctx.contextType, id: ctx.id });
  }

  function renderOpenRoleplay() {
    if (!RP) {
      K.go("practice");
      return;
    }
    const ctx = RP.ctx;
    const backTarget = ctx.contextType === "dialogue" ? "aef" : "practice";

    if (RP.finished && RP.feedback) {
      const mList = RP.feedback.mistakes || [];
      const offlineNoticeHtml = RP.feedback.offlineLimited
        ? '<div class="feedback info" id="smart-rp-offline-limited" role="status" style="margin:8px 0">' +
            tr("در حالت آفلاین بررسی محدود است؛ فقط خطاهای رایج پایه بررسی شدند و برای تحلیل کامل به معلم هوشمند آنلاین نیاز است.",
               "In offline mode, checking is limited; only basic patterns were checked. Connect online for full AI review.") +
          '</div>'
        : '';
      const mHtml = mList.length
        ? mList.map((m, idx) =>
            '<div class="sr-mistake-item" data-rp-mistake="' + idx + '">' +
              '<div class="small muted">' + tr("خطای کلیدی", "Key mistake") + ' ' + num(idx + 1) + '</div>' +
              (m.userSentence ? '<div class="small">' + tr("جملهٔ تو: ", "You said: ") + '<span class="en bad-text" dir="ltr">' + esc(m.userSentence) + '</span></div>' : '') +
              '<div class="small" style="margin:4px 0"><b>' + tr("توضیح فارسی: ", "Persian note: ") + '</b>' + esc(m.explainFa) + '</div>' +
              '<div class="small">' + tr("جملهٔ درست: ", "Natural English: ") + '<b class="en" dir="ltr">' + esc(m.correctEn) + '</b></div>' +
              (m.meaningFa ? '<div class="small muted" style="margin-top:2px"><b>' + tr("معنی جمله: ", "Meaning: ") + '</b>' + esc(m.meaningFa) + '</div>' : '') +
              K.audioBtns(m.correctEn) +
            '</div>'
          ).join("")
        : '<div class="feedback good" id="smart-rp-no-mistakes" style="margin:10px 0">✨ ' +
            tr("خطای مهمی پیدا نشد", "No major mistakes found") +
          '</div>';

      const summaryNote = mList.length
        ? tr("این خطاها به‌صورت خودکار و بدون تکرار وارد صف «مرور هوشمند» شدند تا تثبیت شوند.", "These key points were added automatically (without duplicates) to your Smart Review queue.")
        : tr("جمله‌هایت در این گفتگو طبیعی و درست بود؛ موردی به صف خطاها اضافه نشد.", "Your sentences in this conversation were clear and natural; no mistakes were added to your queue.");

      const footerOk = mList.length
        ? tr("به صف مرور هوشمند اضافه شد و قدم «حرف زدن» برنامهٔ امروز ثبت شد.", "Added to Smart Review and marked Today's Speaking step done.")
        : tr("قدم «حرف زدن» برنامهٔ امروز ثبت شد.", "Marked Today's Speaking step done.");

      K.render(
        K.topBar(tr("بازخورد نقش‌آفرینی", "Roleplay Feedback"), backTarget) +
        '<div class="card" id="smart-rp-feedback">' +
          '<div class="hp-card-head"><h2 style="margin:0">🎯 ' + tr("پایان نقش‌آفرینی", "Roleplay Summary") + '</h2><span class="hp-pill-ok">' + num(RP.userTurns) + ' ' + tr("نوبت", "turns") + '</span></div>' +
          offlineNoticeHtml +
          '<p class="small muted" style="margin:6px 0 10px">' + summaryNote + '</p>' +
          mHtml +
          '<div class="feedback good" style="margin-top:10px">✓ ' + footerOk + '</div>' +
          '<div class="row" style="margin-top:12px">' +
            '<button type="button" class="btn pri" data-go="review">🔁 ' + tr("تمرین در مرور هوشمند", "Practice in Smart Review") + '</button>' +
            '<button type="button" class="btn" data-go="home">' + tr("بازگشت به خانه", "Back to Home") + '</button>' +
          '</div>' +
        '</div>' +
        K.navBar("practice"),
        { preserveScroll: true, focusFeedback: "#smart-rp-feedback" }
      );
      return;
    }

    const turnDisplay = Math.min(RP.maxTurns, RP.userTurns + 1);
    const canFinish = RP.userTurns >= RP.minTurns;
    const chatHtml = RP.msgs.map((m) =>
      m.role === "user"
        ? '<div class="msg user"><div class="en" dir="ltr">' + esc(m.text) + '</div></div>'
        : '<div class="msg tutor"><div class="en" dir="ltr">' + esc(m.text) + '</div>' + K.audioBtns(m.text) + (m.fa ? '<div class="small muted">' + esc(m.fa) + '</div>' : '') + '</div>'
    ).join("");

    K.render(
      K.topBar(tr("نقش‌آفرینی آزاد", "Open Roleplay"), backTarget) +
      '<div class="card" id="smart-rp-session">' +
        '<div class="hp-card-head">' +
          '<div><h3 style="margin:0">' + esc(isEn() ? ctx.titleEn : ctx.titleFa) + '</h3><div class="small muted">' + esc(ctx.cefr) + ' · ' + esc(ctx.scenarioFa || ctx.scenario) + '</div></div>' +
          '<span class="tag" id="smart-rp-turn-badge">' + tr("نوبت", "Turn") + ' ' + num(turnDisplay) + ' ' + tr("از", "of") + ' ' + num(RP.minTurns) + '–' + num(RP.maxTurns) + '</span>' +
        '</div>' +
        '<div class="chat" id="smart-rp-chat" style="margin:10px 0">' + chatHtml + '</div>' +
        (RP.error ? '<div class="feedback bad small">' + esc(RP.error) + '</div>' : '') +
        '<textarea id="smart-rp-input" dir="ltr" data-en-answer="1" rows="2" placeholder="' + tr("پاسخ انگلیسی خودت را بنویس یا با میکروفون بگو…", "Write or speak your reply in English…") + '"' + (RP.busy ? " disabled" : "") + '></textarea>' +
        '<div class="row" style="margin-top:8px">' +
          '<button type="button" class="btn voice-dictate-btn" id="smart-rp-mic" data-voice-dictate-for="smart-rp-input"' + (RP.busy ? " disabled" : "") + '>' + tr("🎤 جواب را بگو", "🎤 Speak answer") + '</button>' +
          '<button type="button" class="btn pri" id="smart-rp-send" data-sr-rp="send"' + (RP.busy ? " disabled" : "") + '>' + (RP.busy ? tr("در حال پاسخ…", "Replying…") : tr("ارسال نوبت", "Send turn")) + '</button>' +
          (canFinish
            ? '<button type="button" class="btn" id="smart-rp-finish" data-sr-rp="finish"' + (RP.busy ? " disabled" : "") + '>✓ ' + tr("پایان و دریافت بازخورد", "Finish & Get Feedback") + '</button>'
            : '') +
          '<button type="button" class="btn ghost" data-sr-rp="offline-alt">' + tr("تمرین آفلاین", "Offline practice") + '</button>' +
        '</div>' +
        '<p class="small muted" style="margin-top:8px">' + tr("پس از ۵ تا ۸ نوبت، ۲ تا ۳ خطای مهم با توضیح فارسی و جملهٔ درست نشان داده و وارد مرور هوشمند می‌شوند.", "After 5–8 turns, 2–3 key mistakes with Persian notes and corrected English are shown and added to Smart Review.") + '</p>' +
      '</div>' +
      K.navBar("practice"),
      { preserveScroll: RP.msgs.length > 1, focusFeedback: !!RP.error }
    );
    if (RP.msgs.length > 1 && window.LinguaScroll) {
      const lastMsg = document.querySelector("#smart-rp-chat .msg:last-child") || document.getElementById("smart-rp-input");
      if (lastMsg) window.LinguaScroll.ensureVisibleAboveNav(lastMsg);
    }
  }

  async function sendRoleplayTurn() {
    if (!RP || RP.busy || RP.finished) return;
    const inp = document.getElementById("smart-rp-input");
    const text = inp ? inp.value.trim() : "";
    if (!text) return;

    if (!isDeviceOnline()) {
      await switchToOfflineFallback(RP.ctx);
      return;
    }

    const p = K.P;
    if (p && !p.online) p.online = { used: {} };
    const quota = (RP.cfg && RP.cfg.quota) || 300;
    const used = (p && p.online && p.online.used && p.online.used[K.todayKey()]) || 0;
    if (used >= quota) {
      await switchToOfflineFallback(RP.ctx);
      return;
    }

    RP.msgs.push({ role: "user", text });
    RP.userTurns++;
    RP.busy = true;
    RP.error = "";
    renderOpenRoleplay();

    const r = await postTutor(RP.cfg, {
      mode: "roleplay",
      profileId: p ? p.id : "adult",
      profileKind: p ? p.kind : "adult",
      level: RP.ctx.cefr || "A1",
      scenario: RP.ctx.scenario,
      turn: RP.userTurns,
      maxTurns: RP.maxTurns,
      messages: RP.msgs.slice(-16).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }))
    });

    RP.busy = false;
    if (!r.ok || !r.data || !r.data.reply) {
      // Smooth offline fallback if network/backend fails
      await switchToOfflineFallback(RP.ctx);
      return;
    }

    RP.msgs.push({ role: "tutor", text: r.data.reply, fa: r.data.explanationFa || "" });
    if (p && p.online && p.online.used) {
      p.online.used[K.todayKey()] = used + 1;
      try { await K.save(); } catch (e) {}
    }

    if (RP.userTurns >= RP.maxTurns) {
      await finishRoleplay();
      return;
    }
    renderOpenRoleplay();
  }

  async function finishRoleplay() {
    if (!RP || RP.busy || RP.finished) return;
    RP.busy = true;
    renderOpenRoleplay();

    const userMessages = RP.msgs.filter((m) => m.role === "user").map((m) => m.text);
    const p = K.P;
    let mistakes = [];
    let usedOnlineFeedback = false;
    let offlineLimited = false;

    if (isDeviceOnline() && RP.cfg && RP.cfg.code) {
      const r = await postTutor(RP.cfg, {
        mode: "roleplay-feedback",
        profileId: p ? p.id : "adult",
        profileKind: p ? p.kind : "adult",
        level: RP.ctx.cefr || "A1",
        scenario: RP.ctx.scenario,
        messages: RP.msgs.slice(-16).map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }))
      });
      if (r.ok && r.data) {
        const parsed = extractStructuredMistakes(r.data);
        if (parsed.structured) {
          usedOnlineFeedback = true;
          mistakes = parsed.mistakes;
        }
      }
    }

    if (!usedOnlineFeedback) {
      offlineLimited = true;
      mistakes = analyzeLocalMistakes(userMessages);
    }

    // Push only REAL mistakes into Smart Review SRS (strictly deduplicated, meaningFa & explainFa separate)
    mistakes.forEach((m) => {
      ingestMistake({
        en: m.correctEn,
        meaningFa: m.meaningFa || "",
        explainFa: m.explainFa || "",
        wrong: m.userSentence,
        source: "roleplay",
        sourceId: RP.ctx.id,
        sourceLabel: tr("نقش‌آفرینی: ", "Roleplay: ") + (RP.ctx.titleFa || RP.ctx.titleEn)
      });
    });

    const recordedMode = usedOnlineFeedback ? "online" : "offline";
    recordRoleplayHistory({
      contextId: RP.ctx.id,
      contextType: RP.ctx.contextType,
      title: RP.ctx.titleFa || RP.ctx.titleEn,
      turns: RP.userTurns,
      mode: recordedMode,
      mistakesCount: mistakes.length
    });
    tickActiveTime(Date.now(), { flush: true });
    if (window.LinguaHomePath && window.LinguaHomePath.onActivity) {
      window.LinguaHomePath.onActivity("speak", RP.ctx.id);
    }

    RP.busy = false;
    RP.finished = true;
    RP.feedback = { mistakes, offlineLimited, mode: recordedMode };
    renderOpenRoleplay();
  }

  /* ================= 3. Compact «صدا» (Sound) Button & Sheet ================= */
  let soundOpen = false;

  function soundButtonHtml() {
    if (!K.P) return "";
    const vn = K.view && K.view.name;
    if (vn === "home" || vn === "profiles") return "";
    const dbg = window.LinguaP4Debug;
    const playing = !!(dbg && dbg.Amb && dbg.Amb.playing);
    return '<button type="button" class="sound-pill' + (playing ? " is-playing" : "") + '" id="sound-pill-btn" data-smart-sound="toggle" aria-haspopup="dialog" aria-expanded="' + (soundOpen ? "true" : "false") + '" aria-label="' + tr("تنظیمات صدا، لهجه و پد تمرکز", "Sound, accent, speed and focus pad") + '">🔊 <span>' + tr("صدا", "Sound") + '</span></button>';
  }

  function buildSoundSheetHtml() {
    const p = K.P;
    if (!p) return "";
    const acc = (p.settings && p.settings.accent) || "us";
    const sp = +(p.settings && p.settings.rate) || 1;
    const dbg = window.LinguaP4Debug;
    const f = (dbg && dbg.focusSettings) ? dbg.focusSettings() : { sound: "pad", dnd: false };
    const playing = !!(dbg && dbg.Amb && dbg.Amb.playing);
    const scList = [
      { id: "pad", icon: "🎹", fa: "پد آرام", en: "Focus Pad" },
      { id: "rain", icon: "🌧️", fa: "باران", en: "Rain" },
      { id: "lofi", icon: "🎵", fa: "آرامش‌بخش", en: "Calm" },
      { id: "cafe", icon: "☕", fa: "کافه", en: "Cafe" }
    ];

    return '<div class="sound-sheet-backdrop" id="sound-sheet-backdrop" data-smart-sound="close"></div>' +
      '<div class="sound-sheet" id="sound-sheet" role="dialog" aria-modal="true" aria-label="' + tr("تنظیمات صدا", "Sound settings") + '">' +
        '<div class="sound-sheet-head">' +
          '<b>🔊 ' + tr("تنظیمات صدا", "Sound Controls") + '</b>' +
          '<button type="button" class="btn ghost small-btn" id="sound-sheet-close" data-smart-sound="close" aria-label="' + tr("بستن", "Close") + '">✕</button>' +
        '</div>' +
        '<div class="sound-sheet-sec">' +
          '<div class="small muted">' + tr("لهجهٔ تلفظ", "Accent") + '</div>' +
          '<div class="seg" role="group" aria-label="' + tr("لهجه", "Accent") + '">' +
            '<button type="button" data-p3="accent" data-v="us" class="' + (acc === "us" ? "on" : "") + '">🇺🇸 ' + tr("آمریکایی", "US") + '</button>' +
            '<button type="button" data-p3="accent" data-v="uk" class="' + (acc === "uk" ? "on" : "") + '">🇬🇧 ' + tr("بریتانیایی", "UK") + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="sound-sheet-sec">' +
          '<div class="small muted">' + tr("سرعت پخش", "Playback speed") + '</div>' +
          '<div class="seg wc-speeds" dir="ltr" role="group" aria-label="' + tr("سرعت پخش", "Playback speed") + '">' +
            SPEEDS.map((v) => '<button type="button" data-p3="speed" data-v="' + v + '" class="' + (sp === v ? "on" : "") + '">' + (v === 1 ? "1.0" : v) + 'x</button>').join("") +
          '</div>' +
        '</div>' +
        '<div class="sound-sheet-sec">' +
          '<div class="small muted">' + tr("پد تمرکز (صدای محیطی آفلاین)", "Focus Pad (Offline ambient sound)") + '</div>' +
          '<div class="row" style="margin-top:6px">' +
            '<button type="button" class="btn ' + (playing ? "pri" : "") + '" data-p4="amb-toggle" id="sound-sheet-amb-toggle">' + (playing ? "⏸️ " + tr("خاموش کردن پد تمرکز", "Stop Focus Pad") : "▶️ " + tr("پخش پد تمرکز", "Play Focus Pad")) + '</button>' +
            '<button type="button" class="btn ghost" data-go="focus" data-smart-sound="close">🎛️ ' + tr("استودیوی تمرکز", "Focus Studio") + '</button>' +
          '</div>' +
          '<div class="sound-sc-chips">' +
            scList.map((sc) => '<button type="button" class="chip ' + (f.sound === sc.id ? "on" : "") + '" data-p4="amb-pick" data-v="' + sc.id + '">' + sc.icon + ' ' + esc(tr(sc.fa, sc.en)) + '</button>').join("") +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function closeSoundSheet() {
    soundOpen = false;
    const b = document.getElementById("sound-sheet-backdrop");
    const s = document.getElementById("sound-sheet");
    if (b) b.remove();
    if (s) s.remove();
    const btn = document.getElementById("sound-pill-btn");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  function openSoundSheet() {
    closeSoundSheet();
    soundOpen = true;
    document.body.insertAdjacentHTML("beforeend", buildSoundSheetHtml());
    const btn = document.getElementById("sound-pill-btn");
    if (btn) btn.setAttribute("aria-expanded", "true");
  }

  function refreshSoundSheet() {
    if (!soundOpen) return;
    openSoundSheet();
  }

  /* ================= 4. Simple Weekly Report ================= */
  function computeWeeklyReport(pid) {
    const d = loadSmart(pid);
    const p = K.P;
    const p4Study = (p && p.p4 && p.p4.study) || {};

    // Flush any live active seconds before computing
    tickActiveTime(Date.now(), { flush: true, pid });
    const dFresh = loadSmart(pid);
    // 7-day window (today and 6 days back)
    const days = [];
    let totalMinutes = 0;
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(Date.now() - i * DAY_MS);
      const key = K.todayKey(dt);
      const hasActiveSec = dFresh.activeSeconds && Object.prototype.hasOwnProperty.call(dFresh.activeSeconds, key);
      const activeMin = hasActiveSec ? (Number(dFresh.activeSeconds[key] || 0) / 60) : Number((dFresh.studyMinutes && dFresh.studyMinutes[key]) || 0);
      const p4Min = (Number(p4Study[key] || 0)) / 60;
      const mins = Math.round(Math.max(activeMin, p4Min) * 10) / 10;
      totalMinutes += mins;
      days.push({ key, mins, label: dt.toLocaleDateString(isEn() ? "en-US" : "fa-IR", { weekday: "short" }) });
    }
    totalMinutes = Math.round(totalMinutes);

    // Consolidated phrases (reps >= 2 && interval >= 6 across smart.items + P.srs)
    const allCards = getAllSmartCards(pid);
    const consolidatedList = allCards.filter((c) => c.reps >= 2 && c.interval >= 6);

    // Frequent mistakes (top 5)
    const mistakesList = allCards
      .filter((c) => c.mistakeCount > 0)
      .sort((a, b) => (b.mistakeCount - a.mistakeCount) || (b.due - a.due))
      .slice(0, 5);

    // Also include phase3 tutor errors if mistakesList has room
    if (p && p.p3 && p.p3.errors && mistakesList.length < 5) {
      Object.values(p.p3.errors)
        .filter((e) => e && e.count > 0)
        .sort((a, b) => (b.count || 0) - (a.count || 0))
        .forEach((e) => {
          if (mistakesList.length >= 5) return;
          const enVal = e.right || e.sample || e.why || "";
          if (!enVal) return;
          if (mistakesList.some((m) => normalizeKey(m.en) === normalizeKey(enVal))) return;
          mistakesList.push({
            id: "p3:" + enVal,
            en: enVal,
            fa: e.why || "",
            wrong: e.wrong || "",
            mistakeCount: e.count || 1
          });
        });
    }

    // Recent roleplays this week
    const weekStartMs = Date.now() - 7 * DAY_MS;
    const weekRoleplays = (d.roleplayHistory || []).filter((r) => r.at >= weekStartMs).length;

    // Calm, concrete next-week recommendation (zero scolding, zero irrelevant points)
    let recommendationFa = "";
    let recommendationEn = "";
    if (mistakesList.length >= 3) {
      recommendationFa = "هفتهٔ بعد ۳ جلسهٔ کوتاه ۵ دقیقه‌ای «مرور هوشمند» روی خطاهای پرتکرار بالا انجام بده تا کاملاً تثبیت شوند.";
      recommendationEn = "Next week, try 3 short 5-minute Smart Review sessions on your frequent mistakes above to lock them in.";
    } else if (totalMinutes < 30) {
      recommendationFa = "هفتهٔ بعد یک ریتم آرام ۱۰ تا ۱۵ دقیقه‌ای در ۴ روز هفته انتخاب کن و از دکمهٔ «ادامه بده» شروع کن.";
      recommendationEn = "Next week, aim for a calm 10–15 minute rhythm on 4 days, starting right from the Continue button.";
    } else if (weekRoleplays === 0) {
      recommendationFa = "روند مطالعه‌ات عالی است! هفتهٔ بعد بعد از یک مکالمه یا درس، یک نقش‌آفرینی آزاد ۵ نوبتی را هم امتحان کن.";
      recommendationEn = "Your study rhythm is steady! Next week, try one 5-turn Open Roleplay after a dialogue or lesson.";
    } else {
      recommendationFa = "پیشرفت هفتگی‌ات خیلی منظم است؛ هفتهٔ بعد همین ریتم آرام را ادامه بده و به مرحلهٔ بعدی مسیر برو.";
      recommendationEn = "Your weekly progress is very steady—keep this calm pace next week and move into the next stage on your path.";
    }

    return {
      totalMinutes,
      days,
      consolidatedCount: consolidatedList.length,
      consolidatedSample: consolidatedList.slice(0, 5),
      frequentMistakes: mistakesList,
      weekRoleplays,
      roleplayHistory: (dFresh.roleplayHistory || []).slice(0, 10),
      recommendationFa,
      recommendationEn
    };
  }

  function homeWeeklyCardHtml() {
    if (!K.P) return "";
    const rep = computeWeeklyReport();
    return '<div class="card smart-weekly-teaser" id="hp-weekly-teaser">' +
      '<div class="hp-card-head">' +
        '<div><h3 style="margin:0">📊 ' + tr("گزارش هفتگی ساده", "Simple Weekly Report") + '</h3>' +
        '<div class="small muted">' + num(rep.totalMinutes) + ' ' + tr("دقیقه تمرین", "min practice") + ' · ' + num(rep.consolidatedCount) + ' ' + tr("عبارت تثبیت‌شده", "consolidated") + '</div></div>' +
        '<button type="button" class="hp-link-btn" data-go="weekly-report">' + tr("مشاهده ←", "View →") + '</button>' +
      '</div>' +
    '</div>';
  }

  function renderWeeklyReport() {
    const rep = computeWeeklyReport();
    const maxMin = Math.max(15, ...rep.days.map((d) => d.mins));

    const barsHtml = '<div class="wr-bars" aria-label="' + tr("دقایق تمرین ۷ روز اخیر", "Practice minutes over the last 7 days") + '">' +
      rep.days.map((d) => {
        const h = Math.max(6, Math.round((d.mins / maxMin) * 64));
        return '<div class="wr-bar-col">' +
          '<div class="wr-bar-val small muted">' + (d.mins > 0 ? num(Math.round(d.mins)) : "·") + '</div>' +
          '<div class="wr-bar-track"><div class="wr-bar-fill" style="height:' + h + 'px"></div></div>' +
          '<div class="wr-bar-lbl small muted">' + esc(d.label) + '</div>' +
        '</div>';
      }).join("") +
    '</div>';

    const consolidatedHtml = rep.consolidatedSample.length
      ? rep.consolidatedSample.map((c) =>
          '<div class="wr-row"><b class="en" dir="ltr">' + esc(c.en) + '</b><span class="small muted">' + esc(c.fa) + '</span></div>'
        ).join("")
      : '<p class="small muted" style="margin:6px 0 0">' + tr("با مرور منظم عبارت‌ها در مرور هوشمند، عبارت‌های تثبیت‌شده اینجا نمایش داده می‌شوند.", "As you review phrases consistently in Smart Review, your consolidated phrases will appear here.") + '</p>';

    const mistakesHtml = rep.frequentMistakes.length
      ? rep.frequentMistakes.map((m) =>
          '<div class="wr-mistake">' +
            '<div class="wr-row"><b class="en" dir="ltr">' + esc(m.en) + '</b><span class="tag">' + num(m.mistakeCount) + '×</span></div>' +
            (m.meaningFa ? '<div class="small">' + esc(m.meaningFa) + '</div>' : '') +
            (m.explainFa ? '<div class="small muted">' + esc(m.explainFa) + '</div>' : '') +
          '</div>'
        ).join("") +
        '<button type="button" class="btn pri block" style="margin-top:10px" data-smart-practice-mistakes="1">🔁 ' + tr("تمرین خطاها در مرور هوشمند", "Practice Mistakes in Smart Review") + '</button>'
      : '<p class="small muted" style="margin:6px 0 0">' + tr("این هفته خطای پرتکراری ثبت نشده است.", "No frequent mistakes logged this week.") + '</p>';

    const historyHtml = (rep.roleplayHistory && rep.roleplayHistory.length)
      ? rep.roleplayHistory.map((h) => {
          const isOff = h.mode === "offline" || h.connectionMode === "offline";
          const modeBadge = isOff
            ? '<span class="tag rp-mode-offline" data-rp-history-mode="offline">📴 ' + tr("آفلاین", "Offline") + '</span>'
            : '<span class="tag rp-mode-online" data-rp-history-mode="online">🌐 ' + tr("آنلاین", "Online") + '</span>';
          return '<div class="wr-row" data-rp-history-item="1">' +
            '<span>' + esc(h.title || tr("نقش‌آفرینی", "Roleplay")) + (h.turns ? ' · ' + num(h.turns) + ' ' + tr("نوبت", "turns") : '') + '</span>' +
            modeBadge +
          '</div>';
        }).join("")
      : '<p class="small muted" style="margin:6px 0 0">' + tr("هنوز نقش‌آفرینی یا تمرین گفتاری ثبت نشده است.", "No speaking or roleplay sessions recorded yet.") + '</p>';

    K.render(
      K.topBar(tr("گزارش هفتگی", "Weekly Report"), "home") +
      '<div class="card" id="weekly-report-minutes">' +
        '<h3>⏱️ ' + tr("دقیقهٔ تمرین این هفته", "Practice Minutes This Week") + '</h3>' +
        '<div class="wr-big-num" id="wr-total-minutes">' + num(rep.totalMinutes) + ' <span class="small muted">' + tr("دقیقه", "minutes") + '</span></div>' +
        barsHtml +
      '</div>' +
      '<div class="card" id="weekly-report-consolidated">' +
        '<div class="hp-card-head"><h3 style="margin:0">✅ ' + tr("عبارت‌های تثبیت‌شده", "Consolidated Phrases") + '</h3><span class="hp-count-pill" id="wr-consolidated-count">' + num(rep.consolidatedCount) + '</span></div>' +
        consolidatedHtml +
      '</div>' +
      '<div class="card" id="weekly-report-mistakes">' +
        '<div class="hp-card-head"><h3 style="margin:0">🎯 ' + tr("خطاهای پرتکرار", "Frequent Mistakes") + '</h3><span class="hp-count-pill" id="wr-mistakes-count">' + num(rep.frequentMistakes.length) + '</span></div>' +
        mistakesHtml +
      '</div>' +
      '<div class="card" id="weekly-report-history">' +
        '<div class="hp-card-head"><h3 style="margin:0">🎭 ' + tr("تاریخچهٔ نقش‌آفرینی", "Roleplay History") + '</h3><span class="hp-count-pill" id="wr-history-count">' + num((rep.roleplayHistory || []).length) + '</span></div>' +
        historyHtml +
      '</div>' +
      '<div class="card" id="weekly-report-next">' +
        '<h3>🧭 ' + tr("پیشنهاد هفتهٔ بعد", "Next-Week Recommendation") + '</h3>' +
        '<p id="wr-recommendation" style="margin:6px 0 0;line-height:1.8">' + esc(tr(rep.recommendationFa, rep.recommendationEn)) + '</p>' +
      '</div>' +
      K.navBar("home")
    );
  }

  /* ================= Global Event Delegation ================= */
  document.addEventListener("click", function (e) {
    // Compact Sound button & sheet
    const snd = e.target.closest("[data-smart-sound]");
    if (snd) {
      const act = snd.getAttribute("data-smart-sound");
      if (act === "toggle") { if (soundOpen) closeSoundSheet(); else openSoundSheet(); return; }
      if (act === "open") { openSoundSheet(); return; }
      if (act === "close") { closeSoundSheet(); return; }
    }

    // Refresh sound sheet state if accent/speed/amb clicked inside it
    if (soundOpen && e.target.closest("#sound-sheet") && (e.target.closest("[data-p3]") || e.target.closest("[data-p4]"))) {
      setTimeout(refreshSoundSheet, 60);
    }

    // Practice mistakes directly in Smart Review
    const pm = e.target.closest("[data-smart-practice-mistakes]");
    if (pm) {
      SR.modeFilter = "all";
      K.go("review").then(() => startSmartReview({ mistakesOnly: true }));
      return;
    }

    // Smart Review mode filter chip
    const mf = e.target.closest("[data-sr-mode]");
    if (mf) {
      SR.modeFilter = mf.getAttribute("data-sr-mode") || "all";
      renderSmartReview();
      return;
    }

    // Smart Review MCQ answer (meaning / listening)
    const mcqBtn = e.target.closest("[data-sr-mcq]");
    if (mcqBtn && SR.active && !SR.state.answered) {
      const idx = Number(mcqBtn.getAttribute("data-sr-mcq"));
      SR.state.choiceIdx = idx;
      SR.state.answered = true;
      SR.state.ok = idx === SR.state.mcq.answerIdx;
      if (!SR.state.ok) SR.wrongInSession++;
      renderSmartReviewCard();
      return;
    }

    // Smart Review reveal
    const revBtn = e.target.closest("[data-sr-reveal]");
    if (revBtn && SR.active) {
      SR.state.revealed = true;
      renderSmartReviewCard();
      return;
    }

    // Smart Review Sentence Build pick / unpick / check
    const pickBtn = e.target.closest("[data-sr-pick]");
    if (pickBtn && SR.active && SR.state.mode === "build" && !SR.state.answered) {
      const k = Number(pickBtn.getAttribute("data-sr-pick"));
      const item = SR.state.bank[k];
      if (item && !item.used) {
        item.used = true;
        SR.state.picked.push({ w: item.w, bankIdx: k });
        renderSmartReviewCard();
      }
      return;
    }
    const unpickBtn = e.target.closest("[data-sr-unpick]");
    if (unpickBtn && SR.active && SR.state.mode === "build" && !SR.state.answered) {
      const k = Number(unpickBtn.getAttribute("data-sr-unpick"));
      const removed = SR.state.picked.splice(k, 1)[0];
      if (removed && SR.state.bank[removed.bankIdx]) SR.state.bank[removed.bankIdx].used = false;
      renderSmartReviewCard();
      return;
    }
    const buildChk = e.target.closest("[data-sr-build-check]");
    if (buildChk && SR.active && SR.state.mode === "build" && !SR.state.answered) {
      const given = SR.state.picked.map((x) => x.w).join(" ");
      const target = SR.state.target.sentence;
      const norm = (s) => (K.normEn ? K.normEn(s) : String(s).toLowerCase().trim());
      SR.state.answered = true;
      SR.state.ok = norm(given) === norm(target);
      if (!SR.state.ok) SR.wrongInSession++;
      renderSmartReviewCard();
      return;
    }

    // Smart Review Next / Grade
    const nextBtn = e.target.closest("[data-sr-next]");
    if (nextBtn && SR.active) {
      const grade = Number(nextBtn.getAttribute("data-sr-next")) || 3;
      const card = SR.queue[SR.i];
      if (card) reviewCardGrade(card, grade);
      SR.done++;
      SR.i++;
      if (SR.i < SR.queue.length) {
        prepareCardState(SR.queue[SR.i], SR.i);
        renderSmartReviewCard();
        if (SR.state.mode === "listening") {
          try { K.Audio.speak(SR.queue[SR.i].en, false); } catch (err) {}
        }
      } else {
        renderSmartReviewCard();
      }
      return;
    }

    // Launch Open Roleplay from any lesson or conversation
    const rpLaunch = e.target.closest("[data-smart-roleplay-type]");
    if (rpLaunch) {
      const type = rpLaunch.getAttribute("data-smart-roleplay-type");
      const id = rpLaunch.getAttribute("data-smart-roleplay-id");
      openRoleplay(type, id);
      return;
    }

    // Open Roleplay actions
    const rpAct = e.target.closest("[data-sr-rp]");
    if (rpAct) {
      const act = rpAct.getAttribute("data-sr-rp");
      if (act === "send") { sendRoleplayTurn(); return; }
      if (act === "finish") { finishRoleplay(); return; }
      if (act === "offline-alt" && RP) { switchToOfflineFallback(RP.ctx); return; }
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && soundOpen) {
      closeSoundSheet();
    }
  });

  /* ================= Routes & Public API ================= */
  window.LinguaSmartRoutes = {
    "open-roleplay": renderOpenRoleplay,
    "weekly-report": renderWeeklyReport
  };

  window.LinguaSmartBack = function () {
    if (soundOpen) { closeSoundSheet(); return true; }
    if (SR.active) { SR.active = false; renderSmartReview(); return true; }
    return false;
  };

  window.LinguaSmart = {
    loadSmart,
    saveSmart,
    repairSmartData,
    repairAllProfiles,
    normalizeKey,
    isOnlyCaseOrPunctDiff,
    looksLikeExplanationFa,
    buildMeaningChoices,
    ingestPhrase,
    ingestConversation,
    ingestMistake,
    logMinutes,
    markActive,
    setAudioPlaying,
    tickActiveTime,
    flushActiveSeconds,
    getActiveTrackerState,
    recordRoleplayHistory,
    getAllSmartCards,
    getDueCards,
    startSmartReview,
    renderSmartReview,
    roleplayCardHtml,
    openRoleplay,
    soundButtonHtml,
    openSoundSheet,
    closeSoundSheet,
    computeWeeklyReport,
    homeWeeklyCardHtml,
    renderWeeklyReport,
    getReviewState: () => SR,
    getRoleplayState: () => RP
  };
})();
