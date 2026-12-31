/* LINGUA AI — offline learning core (phase 2) */
(function () {
"use strict";
const APP_VERSION = "3.10.0";
window.LINGUA_VERSION = APP_VERSION;
const C = window.LINGUA_CONTENT;
const LEVELS = C.levels;
const ORDER = LEVELS.map(l => l.id);
const VOCAB = C.vocab;
const VBY = {}; VOCAB.forEach(v => VBY[v.id] = v);
const $app = document.getElementById("app");

/* ---------------- storage (IndexedDB, separate DB for this app) ---------------- */
const DB_NAME = "lingua_ai_db";
let dbp = null;
function openDb() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function kvGet(key) {
  const db = await openDb();
  return new Promise((res, rej) => { const t = db.transaction("kv", "readonly").objectStore("kv").get(key); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); });
}
async function kvSet(key, val) {
  const db = await openDb();
  return new Promise((res, rej) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(val, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error); });
}

/* ---------------- helpers ---------------- */
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
function faNum(x) { return String(x).replace(/[0-9]/g, d => FA_DIGITS[+d]); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function pct(n) { return faNum(Math.round(n)) + "٪"; }
function todayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function toast(msg) { const t = document.getElementById("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2800); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function levelById(id) { return LEVELS.find(l => l.id === id); }
function levelIndex(id) { return ORDER.indexOf(id); }
function normEn(s) { return String(s || "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); }
function normAny(s) { return String(s || "").toLowerCase().replace(/[’‘`]/g, "'").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").replace(/[^a-z0-9'\u0600-\u06FF ]+/g, " ").replace(/\s+/g, " ").trim(); }

/* ---------------- audio (device TTS through native bridge, browser fallback) ---------------- */
// Warm up the browser voice list early; some mobile browsers fill it only after voiceschanged.
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  try {
    window.speechSynthesis.getVoices();
    if (window.speechSynthesis.addEventListener) window.speechSynthesis.addEventListener("voiceschanged", () => { try { window.speechSynthesis.getVoices(); } catch (e) {} });
  } catch (e) {}
}

const Audio = {
  seq: 0,
  rate: 1.0,
  setRate(r) { this.rate = r; },
  nativeAvailable() { return !!(window.LinguaNative && window.LinguaNative.speak); },
  status() {
    if (this.nativeAvailable()) { try { return JSON.parse(window.LinguaNative.ttsStatus()); } catch (e) { return { ready: false }; } }
    if ("speechSynthesis" in window) return { ready: true, browser: true, us: true, uk: true };
    return { ready: false, none: true };
  },
  onDone: null,
  lastError: null,
  speakToken: 0,
  hasEnglishVoice() {
    if (this.nativeAvailable()) {
      // Only say "no English voice" when the engine is ready AND reports no English at all.
      // If it is not ready yet, return true so speak() reports the real status (not_ready / init_failed).
      try {
        const st = JSON.parse(window.LinguaNative.ttsStatus());
        if (!st || st.ready !== true) return true;
        const noVoices = !st.voices || st.voices.length === 0;
        if (st.us === false && st.uk === false && noVoices) return false;
        return true;
      } catch (e) { return true; }
    }
    if ("speechSynthesis" in window) {
      let all = [];
      try { all = window.speechSynthesis.getVoices() || []; } catch (e) { return true; }
      // Android Chrome / Samsung Internet / iOS Safari often return [] before voiceschanged,
      // while speaking with u.lang = "en-US" still works. An empty list is not proof of a missing voice.
      if (!all.length) return true;
      return all.some(v => /^en/i.test((v && v.lang) || ""));
    }
    return false;
  },

  /* 3.5.2: role voice gender. Recognizable male/female English voice names across
     Chrome/Edge/Safari/Samsung/Google/Apple/Microsoft voices (and Google TTS voice codes). */
  MALE_VOICE_RE: /(^|[^a-z])(daniel|david|mark|guy|george|alex|fred|aaron|arthur|oliver|ryan|andrew|brian|christopher|eric|roger|steffan|james|thomas|gordon|rishi|male)([^a-z]|$)|(^|[^a-z])en[-_](us|gb|au)[-_]x[-_](iom|iob|iol|tpd|gbb|gbd|rjs|gbd)([^a-z]|$)/i,
  FEMALE_VOICE_RE: /(^|[^a-z])(samantha|victoria|karen|moira|tessa|zira|aria|jenny|sonia|libby|emma|ava|allison|susan|martha|catherine|katherine|serena|kate|fiona|female)([^a-z]|$)|(^|[^a-z])en[-_](us|gb|au)[-_]x[-_](sfg|tpf|iog|iob?f|gba|gbc|fis)([^a-z]|$)/i,
  voiceGender(v) {
    const n = String((v && (v.name || "")) + " " + (v && (v.voiceURI || "")));
    if (/female/i.test(n)) return "female";
    if (this.FEMALE_VOICE_RE.test(n)) return "female";
    if (this.MALE_VOICE_RE.test(n)) return "male";
    return null;
  },
  clampPitch(x) { x = +x; if (!isFinite(x) || x <= 0) x = 1.0; return Math.max(0.5, Math.min(2.0, Math.round(x * 1000) / 1000)); },
  /* 3.5.3: true when the browser reports no network connection. */
  isOffline() {
    try { return typeof navigator !== "undefined" && navigator.onLine === false; } catch (e) { return false; }
  },
  /* Pick an English voice of the requested gender.
     3.5.3 rules:
     - only voices in the role's requested accent (us -> en-US, uk -> en-GB); a matching-gender voice that
       exists ONLY in another accent is never used, so the role keeps its accent and pitch makes the
       male/female distinction (0.75 male / 1.05 female + same-gender pitchOffset);
     - on-device voices (localService === true) are preferred over network voices;
     - when the device is offline, a network voice (localService !== true) is never chosen -> null,
       and Audio.speak falls back to pitch. */
  findGenderVoice(voices, gender, accent) {
    if (gender !== "male" && gender !== "female") return null;
    const want = accent === "uk" ? "en-gb" : "en-us";
    const lang = v => String((v && v.lang) || "").replace("_", "-").toLowerCase();
    const offline = this.isOffline();
    const same = (voices || []).filter(v => v && this.voiceGender(v) === gender
      && (lang(v) === want || lang(v).startsWith(want + "-"))
      && (!offline || v.localService === true));
    if (!same.length) return null;
    return same.find(v => v.localService === true && lang(v) === want)
      || same.find(v => v.localService === true)
      || same.find(v => lang(v) === want)
      || same[0];
  },
  /* Effective pitch: explicit pitch wins; otherwise 1.0 when a matching-gender voice exists,
     else fallback 0.75 (male) / 1.05 (female); plus same-gender pitchOffset. */
  resolvePitch(opts, genderMatched) {
    const o = opts || {};
    const off = isFinite(+o.pitchOffset) ? +o.pitchOffset : 0;
    if (isFinite(+o.pitch) && +o.pitch > 0) return this.clampPitch(+o.pitch + off);
    const g = o.gender;
    if (g !== "male" && g !== "female") return 1.0;
    const base = genderMatched ? 1.0 : (g === "male" ? 0.75 : 1.05);
    return this.clampPitch(base + off);
  },
  /* 3.5.2: shared helper for aef_companion.js and phase3.js.
     Returns { accent, gender, pitchOffset } for one role of a dialogue.
     Same-gender pairs: first role -0.07, second role +0.07 so they stay distinguishable. */
  roleVoiceOpts(dialogue, roleId) {
    const roles = (dialogue && Array.isArray(dialogue.roles)) ? dialogue.roles : [];
    let idx = roles.findIndex(r => r && r.id === roleId);
    const role = idx >= 0 ? roles[idx] : null;
    const accent = (role && role.accent) || (roleId === "A" ? "us" : "uk");
    const gender = role && (role.gender === "male" || role.gender === "female") ? role.gender : null;
    let pitchOffset = 0;
    if (gender && roles.length === 2) {
      const other = roles[idx === 0 ? 1 : 0];
      if (other && other.gender === gender) pitchOffset = idx === 0 ? -0.07 : 0.07;
    }
    return { accent, gender, pitchOffset };
  },
  /* 3.5.2: optional 5th arg voiceOpts {gender, pitch, pitchOffset}; 2nd arg may also be an options object
     {slow, onDone, accent, gender, pitch, pitchOffset}. Existing positional callers are unchanged. */
  speak(text, slow, onDone, accentOverride, voiceOpts) {
    this.lastError = null;
    let opts = {};
    if (slow && typeof slow === "object") {
      opts = slow;
      onDone = typeof opts.onDone === "function" ? opts.onDone : onDone;
      accentOverride = opts.accent || accentOverride;
      slow = !!opts.slow;
    }
    if (voiceOpts && typeof voiceOpts === "object") opts = Object.assign({}, opts, voiceOpts);
    else if (accentOverride && typeof accentOverride === "object") { opts = Object.assign({}, opts, accentOverride); accentOverride = opts.accent; }
    const gender = (opts.gender === "male" || opts.gender === "female") ? opts.gender : "";
    const pitchOffset = isFinite(+opts.pitchOffset) ? +opts.pitchOffset : 0;
    this.onDone = typeof onDone === "function" ? onDone : null;
    if (!text) { this.finish(); return; }
    const accent = accentOverride || (P && P.settings.accent) || "us";
    const rate = slow ? 0.65 : (this.rate || 1.0);
    if (this.nativeAvailable()) {
      const id = "u" + (++this.seq);
      let r;
      if (gender && typeof window.LinguaNative.speakWithVoice === "function") {
        // Native engine picks a matching-gender voice or applies the fallback pitch itself.
        const explicit = (isFinite(+opts.pitch) && +opts.pitch > 0) ? +opts.pitch : 0;
        r = window.LinguaNative.speakWithVoice(String(text), accent, rate, id, gender, pitchOffset, explicit);
      } else {
        r = window.LinguaNative.speak(String(text), accent, rate, id);
      }
      if (typeof r === "string" && r.startsWith("ERR:")) { const code = r.slice(4); this.lastError = code; this.reportError(code); this.finish(code); }
      return;
    }
    if ("speechSynthesis" in window) {
      const synth = window.speechSynthesis;
      let allVoices = [];
      try { allVoices = synth.getVoices() || []; } catch (e) { allVoices = []; }
      const voices = allVoices.filter(v => /^en/i.test((v && v.lang) || ""));
      // Only a populated list without any English voice means English is really missing.
      if (allVoices.length > 0 && !voices.length) { this.lastError = "no_english_voice"; this.reportError("no_english_voice"); this.finish("no_english_voice"); return; }
      synth.cancel();
      const want = accent === "uk" ? "en-GB" : "en-US";
      const wantLow = want.toLowerCase();
      const langOf = v => String((v && v.lang) || "").replace("_", "-").toLowerCase();
      const offline = this.isOffline();
      // Accent voice for this role. 3.5.3: prefer an on-device voice of that accent; when offline,
      // never pick a network voice (leave the browser default for u.lang instead).
      let accentVoice = null;
      if (voices.length > 0) {
        const usable = voices.filter(v => !offline || (v && v.localService === true));
        const inAccent = usable.filter(v => langOf(v) === wantLow || langOf(v).startsWith(wantLow + "-"));
        accentVoice = inAccent.find(v => v.localService === true) || inAccent[0]
          || (offline ? null : (usable[0] || null));
      }
      let genderVoice = null;
      if (gender && voices.length > 0) genderVoice = this.findGenderVoice(voices, gender, accent);
      const chosen = genderVoice || accentVoice;
      const genderMatched = !!genderVoice;
      const normalPitch = this.resolvePitch({ gender, pitch: opts.pitch, pitchOffset }, genderMatched);
      // 3.5.3: retry uses the browser default voice, so a requested gender gets the pitch fallback.
      const retryPitch = this.resolvePitch({ gender, pitch: opts.pitch, pitchOffset }, false);
      const token = ++this.speakToken;
      const build = (voice, pitch) => {
        const u = new SpeechSynthesisUtterance(String(text));
        if (voice) { u.voice = voice; u.lang = voice.lang || want; }
        else u.lang = want;
        u.rate = slow ? 0.65 : (this.rate || 1.0);
        // 3.5.2: every utterance sets its own pitch; normal speech (no role gender/pitch) is always 1.0.
        u.pitch = pitch;
        return u;
      };
      let retried = false;
      const start = (voice, pitch) => {
        const u = build(voice, pitch);
        u.onend = () => { if (token === this.speakToken) this.finish(); };
        u.onerror = (ev) => {
          if (token !== this.speakToken) return;
          const code = String((ev && ev.error) || "").toLowerCase();
          // Intentional cancellation (stop / a newer utterance) is not a playback failure.
          if (code === "canceled" || code === "cancelled" || code === "interrupted") { this.finish(); return; }
          if (voice && !retried) {
            retried = true;
            try { start(null, retryPitch); return; } catch (e) { /* fall through to the error */ }
          }
          this.lastError = "playback"; this.reportError("playback"); this.finish("playback");
        };
        synth.speak(u);
      };
      start(chosen, normalPitch);
      return;
    }
    this.lastError = "no_tts";
    this.reportError("no_tts");
    this.finish("no_tts");
  },
  finish(errCode) { const f = this.onDone; this.onDone = null; if (f) setTimeout(() => f(errCode || null), 50); },
  stop() {
    this.onDone = null;
    this.speakToken++;
    if (this.nativeAvailable() && window.LinguaNative.stopSpeak) window.LinguaNative.stopSpeak();
    else if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  },
  reportError(code) {
    const msg = {
      not_ready: "موتور گفتار گوشی هنوز آماده نیست. چند لحظه بعد دوباره امتحان کن.",
      init_failed: "موتور گفتار روی این دستگاه پیدا نشد. از تنظیمات گوشی، بخش تبدیل متن به گفتار را بررسی کن.",
      no_english_voice: "صدای انگلیسی روی این دستگاه نصب نیست. از تنظیمات گوشی صدای انگلیسی را نصب کن.",
      no_tts: "پخش صدا در این محیط در دسترس نیست.",
      playback: "پخش صدا انجام نشد."
    }[code] || "پخش صدا انجام نشد.";
    toast(msg);
  }
};
window.linguaNativeEvent = function (kind, id, state, text) {
  if (kind === "tts" && (state === "done" || state === "error")) Audio.finish();
  if (window.LinguaPhase3Event) window.LinguaPhase3Event(kind, id, state, text);
  if (kind === "save") {
    if (state === "ok") toast("فایل ذخیره شد: " + text);
    else if (state === "shared") toast("فایل آماده شد و پنجرهٔ ارسال باز شد.");
    else toast("ذخیرهٔ فایل انجام نشد.");
  }
};

/* ---------------- profiles & state ---------------- */
const PROFILE_DEFS = [
  { id: "adult", kind: "adult", titleFa: "زبان‌آموز بزرگسال", icon: "🧑‍🎓" },
  { id: "teen", kind: "teen", titleFa: "زبان‌آموز نوجوان", icon: "🎨" }
];
function defaultProfile(def) {
  return {
    id: def.id, kind: def.kind, created: Date.now(),
    settings: { accent: "us", theme: "dark", lang: "fa", showFa: true },
    placement: null, startLevel: null,
    lessons: {}, quizzes: {}, exams: {}, srs: {}, skills: {}, weak: {}, activity: {}, examHistory: []
  };
}
let META = null;
let P = null;
let view = { name: "profiles" };

async function loadMeta() {
  META = await kvGet("meta");
  if (!META) {
    META = { profiles: {} };
    PROFILE_DEFS.forEach(d => META.profiles[d.id] = { name: d.id === "adult" ? "بزرگسال" : "نوجوان", pinHash: null });
    await kvSet("meta", META);
  }
}
async function saveMeta() { await kvSet("meta", META); }
async function loadProfile(id) {
  if (window.LinguaAefStop) window.LinguaAefStop();
  if (window.LinguaListenStop) window.LinguaListenStop();
  if (window.LinguaTattooStop) window.LinguaTattooStop();
  let st = await kvGet("profile:" + id);
  const d = defaultProfile(PROFILE_DEFS.find(x => x.id === id));
  if (!st) { st = d; await kvSet("profile:" + id, st); }
  for (const k in d) if (st[k] === undefined) st[k] = d[k];
  for (const k in d.settings) if (st.settings[k] === undefined) st.settings[k] = d.settings[k];
  P = st;
  applyTheme();
}
async function save() { if (P) await kvSet("profile:" + P.id, P); }
function applyTheme() {
  document.documentElement.setAttribute("data-theme", P ? P.settings.theme : "dark");
  document.documentElement.setAttribute("data-kind", P ? P.kind : "adult");
  const en = P && P.settings.lang === "en";
  document.documentElement.lang = en ? "en" : "fa";
  document.documentElement.dir = en ? "ltr" : "rtl";
}
const EN = { "خانه": "Home", "مسیر": "Path", "مرور": "Review", "واژگان": "Words", "تنظیمات": "Settings" };
function t(s) { return (P && P.settings.lang === "en" && EN[s]) ? EN[s] : s; }
async function hash(s) {
  try {
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("lingua|" + s));
    return Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
  } catch (e) { let h = 5381; for (const c of "lingua|" + s) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return "x" + h.toString(16); }
}

/* ---------------- progress logic ---------------- */
function stageLessonsDone(stage) { return stage.lessons.every(l => P.lessons[l.id] && P.lessons[l.id].done); }
function quizPassed(stage) { return !!(P.quizzes[stage.id] && P.quizzes[stage.id].passed); }
function stagePassed(stage) { return stageLessonsDone(stage) && quizPassed(stage); }
function levelStagesPassed(level) { return level.stages.every(stagePassed); }
function examPassed(level) { return !!(P.exams[level.id] && P.exams[level.id].passed); }
function startIdx() { return P.startLevel ? levelIndex(P.startLevel) : 0; }
function levelUnlocked(level) {
  const i = levelIndex(level.id);
  if (!P.placement) return i === 0;
  if (i <= startIdx()) return true;
  return examPassed(LEVELS[i - 1]);
}
function stageUnlocked(level, si) {
  if (!levelUnlocked(level)) return false;
  if (si === 0) return true;
  return stagePassed(level.stages[si - 1]);
}
function lessonUnlocked(level, si, li) {
  if (!stageUnlocked(level, si)) return false;
  if (li === 0) return true;
  const prev = level.stages[si].lessons[li - 1];
  return !!(P.lessons[prev.id] && P.lessons[prev.id].done);
}
function levelCourseProgress(level) {
  let total = 0, done = 0;
  level.stages.forEach(s => {
    s.lessons.forEach(l => { total++; if (P.lessons[l.id] && P.lessons[l.id].done) done++; });
    total++; if (quizPassed(s)) done++;
  });
  total++; if (examPassed(level)) done++;
  return total ? done / total * 100 : 0;
}
function confirmedFrom(st) { let c = null; for (const L of LEVELS) { if (st.exams[L.id] && st.exams[L.id].passed) c = L; else break; } return c; }
function confirmedLevel() { return confirmedFrom(P); }
function currentPathLevel() {
  const start = startIdx();
  for (let i = start; i < LEVELS.length; i++) {
    const L = LEVELS[i];
    if (levelUnlocked(L) && !examPassed(L)) return L;
  }
  return LEVELS[LEVELS.length - 1];
}
function nextLesson() {
  for (let i = startIdx(); i < LEVELS.length; i++) {
    const L = LEVELS[i];
    if (!levelUnlocked(L)) break;
    for (let si = 0; si < L.stages.length; si++) {
      const s = L.stages[si];
      if (!stageUnlocked(L, si)) break;
      for (let li = 0; li < s.lessons.length; li++) {
        const l = s.lessons[li];
        if (!(P.lessons[l.id] && P.lessons[l.id].done)) return { level: L, stage: s, si, li, lesson: l, kind: "lesson" };
      }
      if (!quizPassed(s)) return { level: L, stage: s, si, kind: "quiz" };
    }
    if (!examPassed(L)) return { level: L, kind: "exam" };
  }
  return null;
}
function masteryBySkill() {
  const out = {};
  for (const k in P.skills) { const s = P.skills[k]; if (s.t > 0) out[k] = { pct: s.c / s.t * 100, t: s.t }; }
  return out;
}
function masteryOverall() {
  let c = 0, n = 0;
  for (const k in P.skills) { c += P.skills[k].c; n += P.skills[k].t; }
  return n >= 5 ? { pct: c / n * 100, t: n } : null;
}
function recordAttempt(skill, correct, weakKey, weakLabel) {
  skill = skill || "عمومی";
  P.skills[skill] = P.skills[skill] || { c: 0, t: 0 };
  P.skills[skill].t++; if (correct) P.skills[skill].c++;
  else if (weakKey) { const w = P.weak[weakKey] || { label: weakLabel || weakKey, count: 0, skill }; w.count++; P.weak[weakKey] = w; }
  const d = todayKey(); P.activity[d] = (P.activity[d] || 0) + 1;
}
function streak() {
  const frozen = (P.wc && P.wc.freeze && P.wc.freeze.used) || {};
  if (window.LinguaMotivation && window.LinguaMotivation.computeStreakWithRest) {
    return window.LinguaMotivation.computeStreakWithRest(P.activity || {}, frozen).streak;
  }
  let n = 0; const d = new Date();
  if (!P.activity[todayKey(d)]) d.setDate(d.getDate() - 1);
  while (P.activity[todayKey(d)] || frozen[todayKey(d)]) { if (P.activity[todayKey(d)]) n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ---------------- spaced repetition (FSRS-4.5 model: difficulty + stability, 90% target recall) ----------------
   Old SM-2 cards keep every field (ef, interval, reps, due, lapses); "s" and "d" are derived on first use. */
const DAY = 86400000;
function srsAdd(ids) { ids.forEach(id => { if (VBY[id] && !P.srs[id]) P.srs[id] = { ef: 2.5, interval: 0, reps: 0, due: Date.now(), lapses: 0, added: Date.now(), last: null }; }); }
function cardWord(id) {
  if (VBY[id]) return VBY[id];
  const c = P.srs[id]; if (!c || !c.w) return null;
  return { id, word: c.w.word, fa: c.w.fa || "", pronFa: "", ipaUs: "", ipaUk: "", stress: 0, examples: [], custom: true };
}
function srsDue() { const now = Date.now(); return Object.keys(P.srs).filter(id => cardWord(id) && P.srs[id].due <= now); }
const FSRS = {
  w: [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755],
  clampD(d) { return Math.min(10, Math.max(1, d)); },
  recall(days, s) { return Math.pow(1 + 19 / 81 * Math.max(0, days) / s, -0.5); },
  /* c: card, grade: 0 again, 1 hard, 2 good, 3 easy. Returns the next state, does not change the card. */
  next(c, grade, now) {
    const w = this.w, G = grade + 1; now = now || Date.now();
    let s = c.s, d = c.d;
    if (s == null && c.reps > 0 && c.interval > 0) { s = Math.max(0.5, c.interval); d = this.clampD(w[4] + (2.5 - (c.ef || 2.5)) * 3); }
    if (s == null) { s = w[G - 1]; d = this.clampD(w[4] - (G - 3) * w[5]); }
    else {
      const days = c.last ? (now - c.last) / DAY : (c.interval || 0);
      const r = this.recall(days, s);
      const d0 = d;
      d = this.clampD(w[7] * w[4] + (1 - w[7]) * (d - w[6] * (G - 3)));
      if (G === 1) s = Math.min(s, w[11] * Math.pow(d0, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r)));
      else s = s * (1 + Math.exp(w[8]) * (11 - d0) * Math.pow(s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * (G === 2 ? w[15] : 1) * (G === 4 ? w[16] : 1));
    }
    s = Math.min(730, Math.max(0.1, s));
    return { s, d, interval: G === 1 ? 0 : Math.min(365, Math.max(1, Math.round(s))) };
  }
};
function srsReview(id, grade) {
  const c = P.srs[id]; if (!c) return;
  const now = Date.now(), nx = FSRS.next(c, grade, now);
  c.s = nx.s; c.d = nx.d; c.last = now; c.interval = nx.interval;
  if (grade === 0) { c.reps = 0; c.lapses = (c.lapses || 0) + 1; c.ef = Math.max(1.3, (c.ef || 2.5) - 0.2); c.due = now + 10 * 60000; return; }
  c.reps = (c.reps || 0) + 1;
  if (grade === 1) c.ef = Math.max(1.3, (c.ef || 2.5) - 0.15);
  if (grade === 3) c.ef = (c.ef || 2.5) + 0.15;
  c.due = now + c.interval * DAY;
}
function srsLearnedCount() { return Object.keys(P.srs).filter(id => P.srs[id].reps >= 2 && P.srs[id].interval >= 6).length; }

/* ---------------- rendering helpers ---------------- */
function audioBtns(text) {
  const a = esc(text);
  return '<span class="audio"><button type="button" data-say="' + a + '" data-slow="0" title="پخش عادی" aria-label="پخش با سرعت عادی">🔊</button><button type="button" data-say="' + a + '" data-slow="1" title="پخش آهسته" aria-label="پخش آهسته">🐢</button><button type="button" data-practice="' + a + '" title="تمرین تلفظ و ضبط صدا" aria-label="تمرین تلفظ و ضبط صدا">🎙️</button></span>';
}
function sayBtn(text, slow, label, cls) { return '<button type="button" class="btn ' + (cls || "") + '" data-say="' + esc(text) + '" data-slow="' + (slow ? 1 : 0) + '">' + label + '</button>'; }
function en(text) { return '<span class="en" dir="ltr">' + esc(text) + '</span>'; }
function enLine(text) { return '<div>' + en(text) + audioBtns(text) + '</div>'; }
function topBar(title, back) {
  const soundBtn = (P && window.LinguaSmart && window.LinguaSmart.soundButtonHtml && !(view && (view.name === "home" || view.name === "profiles"))) ? window.LinguaSmart.soundButtonHtml() : "";
  return '<div class="top"><div class="brand">' + (back ? '<button class="btn ghost" data-go="' + back + '">›</button>' : '<div class="logo">L</div>') + '<span>' + esc(title) + '</span></div><div class="top-actions">' + soundBtn + (P ? '<button class="chip" data-go="profiles">' + esc(META.profiles[P.id].name) + ' ⇄</button>' : "") + '</div></div>';
}
function navBar(active) {
  const items = [["home", "🏠", "خانه"], ["speaking", "🎤", "مکالمه"], ["path", "🗺️", "مسیر"], ["practice", "🎯", "تمرین"], ["review", "🔁", "مرور"], ["settings", "⚙️", "تنظیمات"]];
  return '<nav class="nav"><div class="in">' + items.map(it => '<button data-go="' + it[0] + '" class="' + (active === it[0] ? "on" : "") + '"><span class="ic">' + it[1] + '</span><span>' + esc(t(it[2])) + '</span></button>').join("") + '</div></nav>';
}
/* ---------------- shared smart scroll helper (v3.9.2) ---------------- */
const LinguaScroll = (function () {
  const MANUAL_COOLDOWN_MS = 4000;
  const TOUCH_DRAG_PX = 12;
  let manualUntil = 0;
  let progScrollUntil = 0;
  let touchStartY = null;
  let touchDragged = false;
  const scopeKeys = Object.create(null);
  const stats = { centerCalls: 0, ensureCalls: 0, skippedSameKey: 0, skippedManual: 0, lastScope: "", lastKey: "" };

  function markManual(ms) {
    manualUntil = Math.max(manualUntil, Date.now() + (typeof ms === "number" && ms > 0 ? ms : MANUAL_COOLDOWN_MS));
  }
  function markProgrammatic(ms) { progScrollUntil = Math.max(progScrollUntil, Date.now() + (ms || 700)); }
  function isManualScrolling() { return Date.now() < manualUntil; }
  function clearManualCooldown() { manualUntil = 0; touchStartY = null; touchDragged = false; }
  function resetScope(scope) {
    if (scope) delete scopeKeys[scope];
    else Object.keys(scopeKeys).forEach(k => delete scopeKeys[k]);
  }

  if (typeof window !== "undefined") {
    window.addEventListener("wheel", (e) => {
      if (!e || Math.abs(e.deltaY || 0) >= 4 || Math.abs(e.deltaX || 0) >= 4) markManual();
    }, { passive: true });
    window.addEventListener("touchstart", (e) => {
      const t = e && e.touches && e.touches[0];
      touchStartY = t ? t.clientY : null;
      touchDragged = false;
    }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      const t = e && e.touches && e.touches[0];
      if (!t || touchStartY === null) return;
      if (Math.abs(t.clientY - touchStartY) >= TOUCH_DRAG_PX) {
        touchDragged = true;
        markManual();
      }
    }, { passive: true });
    const onTouchEnd = () => {
      if (touchDragged) markManual();
      touchStartY = null;
      touchDragged = false;
    };
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  }

  function getVisibleBand() {
    const nav = document.querySelector(".nav");
    const navRect = nav ? nav.getBoundingClientRect() : null;
    const navTop = (navRect && navRect.height > 0 && navRect.top < window.innerHeight)
      ? Math.max(120, Math.round(navRect.top))
      : window.innerHeight;
    let topInset = 12;
    const topEl = document.querySelector(".top");
    if (topEl) {
      const st = window.getComputedStyle ? window.getComputedStyle(topEl) : null;
      if (st && (st.position === "fixed" || st.position === "sticky")) {
        topInset = Math.max(12, Math.round(topEl.getBoundingClientRect().bottom) + 6);
      }
    }
    return { top: topInset, bottom: Math.max(topInset + 80, navTop - 8), navTop };
  }

  function maxScrollY() {
    return Math.max(0, (document.documentElement.scrollHeight || document.body.scrollHeight || 0) - window.innerHeight);
  }

  function centerActive(el, opts) {
    opts = opts || {};
    if (!el || typeof el.getBoundingClientRect !== "function") return false;
    const scope = String(opts.scope || "default");
    const hasKey = opts.key !== undefined && opts.key !== null;
    const keyStr = hasKey ? String(opts.key) : "";
    if (!opts.force && isManualScrolling()) { stats.skippedManual++; return false; }
    if (hasKey && !opts.force) {
      if (scopeKeys[scope] === keyStr) { stats.skippedSameKey++; return false; }
    }

    const band = getVisibleBand();
    const beh = opts.behavior || "smooth";

    // If el lives inside an inner scrollable container (e.g. .playlist), center it inside that container too
    let scrollParent = null;
    try {
      let p = el.parentElement;
      while (p && p !== document.body && p !== document.documentElement) {
        const st = window.getComputedStyle ? window.getComputedStyle(p) : null;
        const oy = st ? st.overflowY : "";
        if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight + 2) {
          scrollParent = p;
          break;
        }
        p = p.parentElement;
      }
    } catch (e) {}

    let predictedElDeltaY = 0;
    if (scrollParent) {
      const pr = scrollParent.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const curTop = scrollParent.scrollTop || 0;
      const relTop = (er.top - pr.top) + curTop;
      const maxParentTop = Math.max(0, scrollParent.scrollHeight - scrollParent.clientHeight);
      const targetParentTop = Math.max(0, Math.min(maxParentTop, Math.round(relTop + er.height / 2 - scrollParent.clientHeight / 2)));
      predictedElDeltaY = -(targetParentTop - curTop);
      try {
        scrollParent.scrollTo({ top: targetParentTop, behavior: beh });
      } catch (e) {
        scrollParent.scrollTop = targetParentTop;
      }
    }

    const r = el.getBoundingClientRect();
    const curY = window.scrollY || 0;
    const elTopDoc = r.top + predictedElDeltaY + curY;
    const elBottomDoc = r.bottom + predictedElDeltaY + curY;
    const bandHeight = band.bottom - band.top;
    const bandCenter = band.top + bandHeight / 2;

    let targetY = Math.round(elTopDoc + r.height / 2 - bandCenter);
    if (r.height <= bandHeight) {
      const minYForBottom = Math.ceil(elBottomDoc - band.bottom);
      const maxYForTop = Math.floor(elTopDoc - band.top);
      if (targetY < minYForBottom) targetY = minYForBottom;
      if (targetY > maxYForTop) targetY = maxYForTop;
    } else {
      targetY = Math.round(elTopDoc - band.top);
    }
    targetY = Math.max(0, Math.min(maxScrollY(), targetY));

    if (hasKey) scopeKeys[scope] = keyStr;
    stats.centerCalls++;
    stats.lastScope = scope;
    stats.lastKey = keyStr;
    markProgrammatic(beh === "auto" ? 300 : 750);
    try {
      window.scrollTo({ top: targetY, behavior: beh });
    } catch (e) {
      window.scrollTo(0, targetY);
    }
    return true;
  }

  function ensureVisibleAboveNav(el, opts) {
    opts = opts || {};
    if (!el || typeof el.getBoundingClientRect !== "function") return false;
    if (!opts.force && isManualScrolling()) return false;
    const band = getVisibleBand();
    const r = el.getBoundingClientRect();
    if (r.height === 0 && r.width === 0) return false;
    if (r.top >= band.top && r.bottom <= band.bottom) return false;
    const curY = window.scrollY || 0;
    let targetY = curY;
    if (r.bottom > band.bottom) {
      targetY = curY + Math.ceil(r.bottom - band.bottom) + 12;
    } else if (r.top < band.top) {
      targetY = curY - Math.ceil(band.top - r.top) - 12;
    }
    targetY = Math.max(0, Math.min(maxScrollY(), Math.round(targetY)));
    if (Math.abs(targetY - curY) < 2) return false;
    stats.ensureCalls++;
    markProgrammatic(opts.behavior === "smooth" ? 700 : 300);
    try {
      window.scrollTo({ top: targetY, behavior: opts.behavior || "auto" });
    } catch (e) {
      window.scrollTo(0, targetY);
    }
    return true;
  }

  return {
    centerActive,
    ensureVisibleAboveNav,
    markProgrammatic,
    markManual,
    isManualScrolling,
    clearManualCooldown,
    resetScope,
    getVisibleBand,
    MANUAL_COOLDOWN_MS,
    stats: () => Object.assign({}, stats, { manualActive: isManualScrolling() })
  };
})();
window.LinguaScroll = LinguaScroll;

/* ---------------- unified voice dictation for all English answer inputs (v3.9.1) ---------------- */
const LinguaVoiceInput = (function () {
  let active = null; // { inputId, btn, recog, native }

  const EN_ANSWER_IDS = new Set([
    "smart-rp-input", "tutor-input", "online-input", "writing-text",
    "wt", "ans", "cloze-ans", "master-ans", "master-exam-ans",
    "deep-cloze", "deep-fix", "deep-dict", "deep-prod", "dlg-type",
    "wc-ans", "wc-say"
  ]);
  const EN_ANSWER_PREFIXES = ["speak-", "write-", "rev-"];
  const EXCLUDED_TYPES = new Set(["password", "url", "number", "range", "file", "checkbox", "radio", "hidden", "email", "date", "time", "color"]);
  const EXCLUDED_IDS = new Set(["vq", "aef-search", "idiom-q", "pname", "master-access-code", "online-url", "online-code", "online-quota", "timer-custom", "lesson-tutor-q"]);

  function isEnUi() { return !!(P && P.settings && P.settings.lang === "en"); }
  function uiTr(fa, enText) { return isEnUi() ? enText : fa; }
  function idleLabel() { return uiTr("🎤 جواب را بگو", "🎤 Speak answer"); }
  function listeningLabel() { return uiTr("⏹️ در حال شنیدن… توقف", "⏹️ Listening… Stop"); }

  function errorMessage(code) {
    const c = String(code || "").toLowerCase().replace(/_/g, "-");
    if (c === "unavailable" || c === "not-supported") {
      return uiTr(
        "مرورگر یا این دستگاه از تبدیل گفتار به متن پشتیبانی نمی‌کند؛ می‌توانید جواب را تایپ کنید.",
        "This browser or device does not support speech-to-text; you can type your answer instead."
      );
    }
    if (c === "not-allowed" || c === "service-not-allowed" || c === "no-permission") {
      return uiTr(
        "دسترسی میکروفون رد شد. لطفاً اجازهٔ میکروفون را فعال کنید یا جواب را تایپ کنید.",
        "Microphone permission was denied. Please enable microphone access or type your answer."
      );
    }
    if (c === "no-speech" || c === "speech-timeout" || c === "no-match") {
      return uiTr(
        "صدایی تشخیص داده نشد. نزدیک‌تر به میکروفون صحبت کنید یا جواب را تایپ کنید.",
        "No speech was detected. Please try again closer to the mic or type your answer."
      );
    }
    if (c === "audio-capture" || c === "audio") {
      return uiTr(
        "میکروفون در دسترس نیست یا خطای ضبط صدا رخ داد؛ می‌توانید جواب را تایپ کنید.",
        "Microphone is unavailable or an audio error occurred; you can type your answer."
      );
    }
    if (c === "network" || c === "network-timeout") {
      return uiTr(
        "برای تبدیل گفتار به متن اتصال اینترنت لازم است؛ می‌توانید جواب را تایپ کنید.",
        "An internet connection is required for speech recognition; you can type your answer."
      );
    }
    return uiTr(
      "تشخیص گفتار انجام نشد؛ لطفاً دوباره امتحان کنید یا جواب را تایپ کنید.",
      "Speech recognition failed; please try again or type your answer."
    );
  }

  function isEnglishAnswerInput(el) {
    if (!el || (el.tagName !== "INPUT" && el.tagName !== "TEXTAREA")) return false;
    const type = (el.getAttribute("type") || "text").toLowerCase();
    if (el.tagName === "INPUT" && EXCLUDED_TYPES.has(type)) return false;
    if (el.classList.contains("search")) return false;
    const id = el.id || "";
    if (EXCLUDED_IDS.has(id)) return false;
    if (el.getAttribute("data-en-answer") === "1") return true;
    if (EN_ANSWER_IDS.has(id)) return true;
    if (EN_ANSWER_PREFIXES.some(p => id.indexOf(p) === 0)) return true;
    return false;
  }

  function ensurePersianPlaceholder(el) {
    const ph = (el.getAttribute("placeholder") || "").trim();
    const isPersian = /[؀-ۿ]/.test(ph);
    if (!isEnUi()) {
      if (!ph || !isPersian) {
        const def = el.tagName === "TEXTAREA"
          ? "پاسخ انگلیسی را بنویس یا با میکروفون بگو…"
          : "جواب انگلیسی را بنویس یا با میکروفون بگو…";
        el.setAttribute("placeholder", def);
      }
    } else if (!ph || isPersian) {
      el.setAttribute("placeholder", "Write or speak your answer in English…");
    }
  }

  function setStatus(inputId, msg, isErr) {
    const stEl = document.querySelector('[data-voice-status-for="' + inputId + '"]');
    if (!stEl) { if (msg) toast(msg); return; }
    if (!msg) {
      stEl.style.display = "none";
      stEl.textContent = "";
      stEl.className = "voice-dictate-status small";
      return;
    }
    stEl.style.display = "block";
    stEl.textContent = msg;
    stEl.className = "voice-dictate-status small " + (isErr ? "bad" : "info");
    if (window.LinguaScroll) window.LinguaScroll.ensureVisibleAboveNav(stEl);
  }

  function resetBtn(btn) {
    if (!btn) return;
    btn.classList.remove("listening");
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = idleLabel();
  }

  function stop() {
    if (!active) return;
    const cur = active;
    active = null;
    resetBtn(cur.btn);
    if (cur.native && window.LinguaPhase3Debug && window.LinguaPhase3Debug.Voice) {
      try { window.LinguaPhase3Debug.Voice.stopListening(); } catch (e) { }
    } else if (cur.recog) {
      try { cur.recog.onend = null; cur.recog.onerror = null; cur.recog.stop(); } catch (e) { }
    }
  }

  function writeTranscript(inputId, text) {
    const el = document.getElementById(inputId);
    if (!el || !text) return;
    const clean = String(text).trim();
    if (!clean) return;
    const cur = el.value.trim();
    el.value = cur ? (cur + " " + clean) : clean;
    try {
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } catch (e) { }
    try { el.focus(); } catch (e) { }
  }

  function toggle(inputId, btnEl) {
    const el = document.getElementById(inputId);
    if (!el || el.disabled) return;
    const btn = btnEl || document.querySelector('[data-voice-dictate-for="' + inputId + '"]');
    if (active && active.inputId === inputId) {
      stop();
      setStatus(inputId, "", false);
      return;
    }
    if (active) stop();
    setStatus(inputId, "", false);

    const accent = (P && P.settings && P.settings.accent) || "us";

    // Prefer Android native bridge when running inside APK
    if (window.LinguaNative && window.LinguaNative.startListening && window.LinguaPhase3Debug && window.LinguaPhase3Debug.Voice) {
      const V = window.LinguaPhase3Debug.Voice;
      const st = V.speechStatus();
      if (!st.available) { setStatus(inputId, errorMessage("unavailable"), true); return; }
      if (btn) { btn.classList.add("listening"); btn.setAttribute("aria-pressed", "true"); btn.textContent = listeningLabel(); }
      active = { inputId, btn, native: true, recog: null };
      V.startListening("dict-" + inputId, (ev) => {
        if (!active || active.inputId !== inputId) return;
        if (ev && ev.partial) {
          setStatus(inputId, uiTr("در حال شنیدن: ", "Listening: ") + ev.partial, false);
        } else if (ev && ev.result && ev.result.text) {
          stop();
          writeTranscript(inputId, ev.result.text);
          setStatus(inputId, uiTr("متن در کادر قرار گرفت؛ قبل از ارسال می‌توانی ویرایش کنی.", "Text added to input; you can edit before sending."), false);
        } else if (ev && ev.error) {
          stop();
          setStatus(inputId, errorMessage(ev.error), true);
        }
      });
      return;
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus(inputId, errorMessage("unavailable"), true);
      return;
    }

    try {
      const r = new SR();
      r.lang = accent === "uk" ? "en-GB" : "en-US";
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;
      let settled = false;

      if (btn) { btn.classList.add("listening"); btn.setAttribute("aria-pressed", "true"); btn.textContent = listeningLabel(); }
      active = { inputId, btn, native: false, recog: r };

      r.onresult = (ev) => {
        if (!active || active.recog !== r) return;
        const last = ev && ev.results && ev.results[ev.results.length - 1];
        if (!last || !last[0]) return;
        const transcript = String(last[0].transcript || "").trim();
        if (last.isFinal) {
          settled = true;
          stop();
          if (transcript) {
            writeTranscript(inputId, transcript);
            setStatus(inputId, uiTr("متن در کادر قرار گرفت؛ قبل از ارسال می‌توانی ویرایش کنی.", "Text added to input; you can edit before sending."), false);
          } else {
            setStatus(inputId, errorMessage("no-speech"), true);
          }
        } else if (transcript) {
          setStatus(inputId, uiTr("در حال شنیدن: ", "Listening: ") + transcript, false);
        }
      };
      r.onerror = (ev) => {
        if (settled) return;
        settled = true;
        stop();
        const code = (ev && ev.error) ? String(ev.error) : "client";
        setStatus(inputId, errorMessage(code), true);
      };
      r.onend = () => {
        if (!settled) {
          settled = true;
          if (active && active.recog === r) {
            stop();
            setStatus(inputId, errorMessage("no-speech"), true);
          }
        }
      };
      r.start();
    } catch (e) {
      stop();
      setStatus(inputId, errorMessage("start-failed"), true);
    }
  }

  function enhanceInput(el) {
    if (!isEnglishAnswerInput(el)) return;
    if (!el.id) el.id = "en-ans-" + Math.random().toString(36).slice(2, 8);
    ensurePersianPlaceholder(el);
    if (el.dataset.voiceEnhanced === "1") return;
    el.dataset.voiceEnhanced = "1";

    const id = el.id;
    const existingBtn = document.querySelector('[data-voice-dictate-for="' + id + '"]');
    if (existingBtn) {
      if (!existingBtn.classList.contains("listening")) existingBtn.textContent = idleLabel();
      if (!document.querySelector('[data-voice-status-for="' + id + '"]')) {
        const st = document.createElement("div");
        st.className = "voice-dictate-status small";
        st.setAttribute("data-voice-status-for", id);
        st.setAttribute("role", "status");
        st.setAttribute("aria-live", "polite");
        st.style.display = "none";
        const host = existingBtn.closest(".row, .voice-dictate-row") || existingBtn.parentNode;
        if (host && host.parentNode) host.parentNode.insertBefore(st, host.nextSibling);
      }
      return;
    }

    const row = document.createElement("div");
    row.className = "voice-dictate-row";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn voice-dictate-btn";
    btn.setAttribute("data-voice-dictate-for", id);
    btn.setAttribute("aria-pressed", "false");
    if (el.disabled) btn.disabled = true;
    btn.textContent = idleLabel();
    row.appendChild(btn);

    const st = document.createElement("div");
    st.className = "voice-dictate-status small";
    st.setAttribute("data-voice-status-for", id);
    st.setAttribute("role", "status");
    st.setAttribute("aria-live", "polite");
    st.style.display = "none";

    el.parentNode.insertBefore(row, el.nextSibling);
    row.parentNode.insertBefore(st, row.nextSibling);
  }

  function enhanceAll(root) {
    const scope = root || document;
    const nodes = scope.querySelectorAll("input, textarea");
    for (let i = 0; i < nodes.length; i++) enhanceInput(nodes[i]);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest ? e.target.closest("[data-voice-dictate-for]") : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const targetId = btn.getAttribute("data-voice-dictate-for");
      if (targetId) toggle(targetId, btn);
    }, true);
  }

  return { enhanceAll, enhanceInput, toggle, stop, idleLabel, errorMessage, isEnglishAnswerInput };
})();
window.LinguaVoiceInput = LinguaVoiceInput;

let lastRouteKey = "";
function routeKeyOf(v) {
  if (!v) return "";
  return [v.name || "", v.level || "", v.id || "", v.unit || "", v.type || "", v.stage || ""].join("|");
}
function render(html, opts) {
  opts = opts || {};
  const prevY = window.scrollY || 0;
  const curKey = routeKeyOf(view);
  const isSameRoute = curKey !== "" && curKey === lastRouteKey;
  const shouldPreserve = typeof opts.preserveScroll === "boolean"
    ? opts.preserveScroll
    : (opts.scrollTop ? false : isSameRoute);
  lastRouteKey = curKey;
  if (LinguaVoiceInput && LinguaVoiceInput.stop) LinguaVoiceInput.stop();
  $app.innerHTML = html;
  LinguaScroll.markProgrammatic(450);
  if (shouldPreserve) {
    window.scrollTo(0, prevY);
  } else {
    LinguaScroll.resetScope();
    window.scrollTo(0, 0);
  }
  if (window.LinguaP4AfterRender) window.LinguaP4AfterRender();
  if (LinguaVoiceInput && LinguaVoiceInput.enhanceAll) LinguaVoiceInput.enhanceAll($app);
  if (opts.focusFeedback || (shouldPreserve && opts.focusFeedback !== false)) {
    const fbSel = typeof opts.focusFeedback === "string"
      ? opts.focusFeedback
      : ".feedback:not(.voice-dictate-status), .feedback-msg, #smart-rp-feedback";
    if (opts.focusFeedback) {
      const fb = $app.querySelector(fbSel);
      if (fb) LinguaScroll.ensureVisibleAboveNav(fb);
    }
  }
}
function celebrate(title, text, big) {
  const d = document.createElement("div");
  d.className = "celebrate";
  d.innerHTML = '<div class="box"><div class="big-emoji">' + (big ? "🏆" : "⭐") + '</div><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><button class="btn pri" id="cel-ok">ادامه</button></div>';
  document.body.appendChild(d);
  d.querySelector("#cel-ok").onclick = () => d.remove();
}

/* ---------------- screens ---------------- */
async function go(name, params) {
  if (window.LinguaAefStop && (name !== "aef-dialogue" || (view && view.id && params && params.id && view.id !== params.id))) {
    window.LinguaAefStop();
  }
  if (window.LinguaListenStop && name !== "listen" && view && view.name === "listen") window.LinguaListenStop();
  if (window.LinguaTattooStop && name !== "tattoo-unit" && view && view.name === "tattoo-unit") window.LinguaTattooStop();
  view = Object.assign({ name }, params || {});
  await route();
}
async function route() {
  if (view.name !== "profiles" && !P) view.name = "profiles";
  switch (view.name) {
    case "profiles": return screenProfiles();
    case "home": return screenHome();
    case "speaking": if (window.LinguaSpeaking && window.LinguaSpeaking.open) { window.LinguaSpeaking.open(); return; } return screenHome();
    case "path": return screenPath();
    case "practice": return window.LinguaHomePath ? window.LinguaHomePath.renderPractice() : screenHome();
    case "level": return screenLevel(view.level);
    case "lesson": return screenLesson();
    case "quiz": return screenQuiz();
    case "exam": return screenExam();
    case "placement": return screenPlacement();
    case "review": return screenReview();
    case "vocab": return screenVocab();
    case "word": return screenWord(view.id);
    case "settings": return screenSettings();
    case "progress": return screenProgress();
    default:
      if (window.LinguaIdiomRoutes && window.LinguaIdiomRoutes[view.name]) return window.LinguaIdiomRoutes[view.name](view);
      if (window.LinguaVideoRoutes && window.LinguaVideoRoutes[view.name]) return window.LinguaVideoRoutes[view.name](view);
      if (window.LinguaAefRoutes && window.LinguaAefRoutes[view.name]) return window.LinguaAefRoutes[view.name](view);
      if (window.LinguaDeepRoutes && window.LinguaDeepRoutes[view.name]) return window.LinguaDeepRoutes[view.name](view);
      if (window.LinguaWritingRoutes && window.LinguaWritingRoutes[view.name]) return window.LinguaWritingRoutes[view.name](view);
      if (window.LinguaMotivationRoutes && window.LinguaMotivationRoutes[view.name]) return window.LinguaMotivationRoutes[view.name](view);
      if (window.LinguaSmartRoutes && window.LinguaSmartRoutes[view.name]) return window.LinguaSmartRoutes[view.name](view);
      if (window.LinguaTattooRoutes && window.LinguaTattooRoutes[view.name]) return window.LinguaTattooRoutes[view.name](view);
      if (window.LinguaPhase3Routes && window.LinguaPhase3Routes[view.name]) return window.LinguaPhase3Routes[view.name](view);
      return screenProfiles();
  }
}

async function screenProfiles() {
  await loadMeta();
  const cards = [];
  for (const d of PROFILE_DEFS) {
    const st = (await kvGet("profile:" + d.id)) || defaultProfile(d);
    const conf = confirmedFrom(st);
    cards.push('<div class="card profile-card" data-profile="' + d.id + '"><div class="avatar">' + d.icon + '</div><div style="flex:1"><h3 style="margin:0">' + esc(META.profiles[d.id].name) + '</h3><div class="muted small">' + esc(d.titleFa) + (META.profiles[d.id].pinHash ? " · 🔒 رمز دارد" : "") + '</div><div class="small">سطح تأییدشده: <b>' + (conf ? conf.code : "هنوز تأیید نشده") + '</b></div></div><div>‹</div></div>');
  }
  P = null; applyTheme();
  render('<div class="top"><div class="brand"><div class="logo">L</div><span>LINGUA AI</span></div></div>' +
    '<div class="hero"><h1>به LINGUA AI خوش آمدی</h1><p>آموزش انگلیسی از صفر تا C2 برای فارسی‌زبانان. یک پروفایل را انتخاب کن.</p></div>' +
    cards.join("") +
    '<p class="muted small">هر پروفایل پیشرفت، مرورها و آزمون‌های جداگانه دارد و اطلاعات فقط روی همین دستگاه ذخیره می‌شود.</p>');
}

async function chooseProfile(id) {
  const m = META.profiles[id];
  if (m.pinHash) {
    const pin = prompt("رمز این پروفایل را وارد کن:");
    if (pin == null) return;
    if ((await hash(pin)) !== m.pinHash) { toast("رمز درست نیست."); return; }
  }
  await loadProfile(id);
  META.current = id; await saveMeta();
  go("home");
}

function placementDone() { return !!(P && P.placement && !P.placement.skipped); }
function needsPlacementOffer() { return !!(P && !placementDone()); }
function placementBannerHtml(compact) {
  if (!P) return "";
  if (needsPlacementOffer() && !P.placementPromptDismissed && !compact && (placementShownFor === P.id || (!P.placementPromptSeen && !hasStartedProgram()))) {
    return '<div class="card" id="placement-banner" style="border:2px solid var(--pri)"><h2>🎯 آزمون تعیین سطح — از سطح واقعی خودت شروع کن</h2>' +
      '<p>اگر قبلاً انگلیسی خوانده‌ای، با این آزمون کوتاه مستقیماً از سطح واقعی خودت (از Pre-A1 تا C2) شروع کن و نیازی به گذراندن مراحل ساده نیست.</p>' +
      '<button class="btn pri block" data-go="placement">شروع آزمون تعیین سطح</button>' +
      '<button class="btn block" style="margin-top:8px" data-act="start-zero">از صفر شروع می‌کنم (Pre-A1)</button></div>';
  }
  const label = placementDone() ? "آزمون تعیین سطح مجدد" : "آزمون تعیین سطح";
  return '<div class="card" id="placement-compact"><button class="btn block" data-act="placement-again">' + label + '</button></div>';
}
/* 3.7.1: the placement prompt is asked only once per profile and only before the learner has started.
   Once shown it is remembered (placementPromptSeen) so it never comes back later. */
let placementShownFor = null;
function hasStartedProgram() {
  if (!P) return false;
  if (P.placement) return true;
  if (P.startLevel) return true;
  const lessons = P.lessons || {};
  if (Object.keys(lessons).some(id => lessons[id] && (lessons[id].done || lessons[id].passed || lessons[id].score != null))) return true;
  if (P.activity && Object.keys(P.activity).some(k => P.activity[k] > 0)) return true;
  if (P.srs && Object.keys(P.srs).length > 0) return true;
  if (P.skills && Object.keys(P.skills).length > 0) return true;
  try {
    const raw = localStorage.getItem("lingua_daily_plan_v1:" + P.id);
    if (raw) {
      const st = JSON.parse(raw);
      if (st && st.steps && Object.keys(st.steps).some(k => st.steps[k] && st.steps[k].status && st.steps[k].status !== "pending")) return true;
    }
  } catch (e) {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("lingua_aef_progress_v1:") && k.endsWith(":" + P.id)) {
        const a = JSON.parse(localStorage.getItem(k) || "{}");
        if (a && Object.keys(a).length) return true;
      }
    }
  } catch (e) {}
  return false;
}
function celebrationIsOpen() { return !!document.getElementById("mot-celebrate"); }
function shouldOfferPlacementPrompt() {
  if (!P || !needsPlacementOffer()) return false;
  if (P.placementPromptDismissed) return false;
  if (celebrationIsOpen()) return false;
  // Already shown earlier in this session for this profile: keep it until the learner answers.
  if (placementShownFor === P.id) return true;
  if (P.placementPromptSeen) return false;
  if (hasStartedProgram()) return false;
  return true;
}
function markPlacementPromptShown() {
  if (!P) return;
  placementShownFor = P.id;
  if (!P.placementPromptSeen) { P.placementPromptSeen = true; save(); }
}
function placementModalHtml() {
  if (!shouldOfferPlacementPrompt()) return "";
  markPlacementPromptShown();
  return '<div class="celebrate" id="placement-modal"><div class="card" style="max-width:420px"><h2>🎯 آزمون تعیین سطح — از سطح واقعی خودت شروع کن</h2>' +
    '<p>اگر قبلاً انگلیسی خوانده‌ای، با این آزمون کوتاه مستقیماً از سطح واقعی خودت (از Pre-A1 تا C2) شروع کن و نیازی به گذراندن مراحل ساده نیست.</p>' +
    '<button class="btn pri block" data-go="placement">شروع آزمون تعیین سطح</button>' +
    '<button class="btn block" style="margin-top:8px" data-act="start-zero">از صفر شروع می‌کنم (Pre-A1)</button></div></div>';
}
function screenPlacementIntro() {
  render(topBar("تعیین سطح") +
    '<div class="card" id="placement-banner"><h2>🎯 آزمون تعیین سطح — از سطح واقعی خودت شروع کن</h2>' +
    '<p>اگر قبلاً انگلیسی خوانده‌ای، با این آزمون کوتاه مستقیماً از سطح واقعی خودت (از Pre-A1 تا C2) شروع کن و نیازی به گذراندن مراحل ساده نیست.</p>' +
    '<p class="muted small">سؤال‌ها از Pre-A1 تا C2 هستند. اگر سؤالی را بلد نیستی، «این سؤال را بلد نیستم / رد شدن» را بزن. نتیجه فقط نقطهٔ شروع است و سطح CEFR با آزمون پایان سطح تأیید می‌شود.</p>' +
    '<button class="btn pri block" data-go="placement">شروع آزمون تعیین سطح</button>' +
    '<button class="btn block" style="margin-top:8px" data-act="start-zero">از صفر شروع می‌کنم (Pre-A1)</button></div>');
}

function screenHome() {
  if (window.LinguaHomePath) return window.LinguaHomePath.renderHome();
  const L = currentPathLevel();
  const conf = confirmedLevel();
  const cp = levelCourseProgress(L);
  const mo = masteryOverall();
  const due = srsDue().length;
  const nx = nextLesson();
  const skills = masteryBySkill();
  const weakList = Object.values(P.weak).sort((a, b) => b.count - a.count).slice(0, 3);
  let todo = "";
  if (nx) {
    if (nx.kind === "lesson") todo = '<button class="btn pri block" data-lesson="' + nx.lesson.id + '">ادامه: ' + esc(nx.lesson.titleFa) + ' <span class="small">(' + nx.level.code + ')</span></button>';
    else if (nx.kind === "quiz") todo = '<button class="btn pri block" data-quiz="' + nx.stage.id + '">آزمون مرحله: ' + esc(nx.stage.titleFa) + '</button>';
    else todo = '<button class="btn pri block" data-exam="' + nx.level.id + '">آزمون پایان سطح ' + nx.level.code + '</button>';
  } else todo = '<div class="feedback info">همهٔ سطح‌ها را گذرانده‌ای.</div>';
  const remainingStages = L.stages.filter(s => !stagePassed(s)).length;
  const placementModal = placementModalHtml();
  render(topBar("LINGUA AI") +
    (placementModal ? "" : placementBannerHtml(false)) +
    '<div class="hero"><h1>سلام ' + esc(META.profiles[P.id].name) + ' 👋</h1><p>سطح تأییدشده: <b>' + (conf ? conf.code : "هنوز تأیید نشده") + '</b> · مسیر فعلی: <b>' + L.code + '</b></p></div>' +
    (window.LinguaWCLaunchHtml ? window.LinguaWCLaunchHtml() : "") +
    '<div class="grid2">' +
    '<div class="stat"><div class="lbl">پیشرفت دورهٔ ' + L.code + '</div><div class="val">' + pct(cp) + '</div><div class="bar"><i style="width:' + cp + '%"></i></div><div class="small muted">درس‌ها و آزمون‌های انجام‌شده</div></div>' +
    '<div class="stat"><div class="lbl">تسلط واقعی</div><div class="val">' + (mo ? pct(mo.pct) : "—") + '</div><div class="bar m"><i style="width:' + (mo ? mo.pct : 0) + '%"></i></div><div class="small muted">' + (mo ? faNum(mo.t) + " پاسخ سنجیده" : "بعد از چند تمرین سنجیده می‌شود") + '</div></div></div>' +
    '<div class="card">' + todo +
    '<div class="row" style="margin-top:10px"><button class="btn" data-go="review">🔁 مرور (' + faNum(due) + ')</button><button class="btn" data-go="progress">📊 پیشرفت من</button><button class="btn" data-go="path">🗺️ مسیر</button></div></div>' +
    '<div class="card"><h3>برای رسیدن به سطح بعدی</h3>' +
    '<p class="small">در سطح ' + L.code + ' هنوز <b>' + faNum(remainingStages) + '</b> مرحله مانده است. هر مرحله با تمام کردن درس‌ها و قبولی در آزمون مرحله (حداقل ۷۰٪) تمام می‌شود. بعد از همهٔ مرحله‌ها، آزمون پایان سطح را بده: ' + ((window.LINGUA_MASTER_FINALS || {})[L.id] ? 'قبولی با حداقل ۸۰٪ پاسخ درست.' : 'حداقل ۷۵٪ کل، حداقل ۶۰٪ در هر مهارت و قبولی در بخش «موقعیت جدید».') + '</p>' +
    (weakList.length ? '<div class="small"><b>نقاط ضعف اخیر:</b> ' + weakList.map(w => esc(w.label) + " (" + faNum(w.count) + ")").join("، ") + '</div>' : '<div class="small muted">هنوز نقطهٔ ضعفی ثبت نشده است.</div>') + '</div>' +
    '<div class="grid2">' +
    '<div class="stat"><div class="lbl">واژه‌های در حال یادگیری</div><div class="val">' + faNum(Object.keys(P.srs).length) + '</div></div>' +
    '<div class="stat"><div class="lbl">واژه‌های تثبیت‌شده</div><div class="val">' + faNum(srsLearnedCount()) + '</div></div>' +
    '<div class="stat"><div class="lbl">مرورهای سررسیده</div><div class="val">' + faNum(due) + '</div></div>' +
    '<div class="stat"><div class="lbl">روزهای پیاپی</div><div class="val">' + faNum(streak()) + ' 🔥</div></div></div>' +
    (Object.keys(skills).length ? '<div class="card"><h3>تسلط به تفکیک مهارت</h3>' + Object.keys(skills).map(k => '<div class="small" style="margin-top:6px">' + esc(k) + " — " + pct(skills[k].pct) + ' <span class="muted">(' + faNum(skills[k].t) + ' پاسخ)</span><div class="bar m"><i style="width:' + skills[k].pct + '%"></i></div></div>').join("") + '</div>' : "") +
    (window.LinguaAefHomeHtml ? window.LinguaAefHomeHtml() : "") +
    (window.LinguaPhase3HomeHtml ? window.LinguaPhase3HomeHtml() : "") +
    (window.LinguaP4HomeHtml ? window.LinguaP4HomeHtml() : "") +
    navBar("home") + placementModal);
}

function screenProgress() {
  const conf = confirmedLevel();
  const rows = LEVELS.map(L => {
    const cp = levelCourseProgress(L);
    const ex = P.exams[L.id];
    return '<tr><td><b>' + L.code + '</b></td><td>' + (levelUnlocked(L) ? pct(cp) : "—") + '</td><td>' + (ex ? pct(ex.best) + (ex.passed ? " ✅" : " ❌") : "—") + '</td></tr>';
  }).join("");
  const skills = masteryBySkill();
  render(topBar("پیشرفت من", "home") +
    '<div class="card"><div class="kv"><dt>سطح تأییدشده</dt><dd><b>' + (conf ? conf.code + " — " + conf.nameFa : "هنوز تأیید نشده") + '</b></dd>' +
    '<dt>نتیجهٔ تعیین سطح</dt><dd>' + (P.placement ? esc(levelById(P.placement.estimate).code) + (P.placement.skipped ? " (شروع از صفر)" : " (تخمین)") : "—") + '</dd>' +
    '<dt>واژه‌های دیده‌شده</dt><dd>' + faNum(Object.keys(P.srs).length) + '</dd><dt>واژه‌های تثبیت‌شده</dt><dd>' + faNum(srsLearnedCount()) + '</dd></div></div>' +
    '<div class="card"><h3>پیشرفت دوره و نتیجهٔ آزمون پایان سطح</h3><table><tr><th>سطح</th><th>پیشرفت دوره</th><th>بهترین نمرهٔ آزمون</th></tr>' + rows + '</table>' +
    '<p class="small muted">پیشرفت دوره یعنی چه مقدار از درس‌ها و آزمون‌ها را گذرانده‌ای. این با تسلط واقعی یکی نیست.</p></div>' +
    '<div class="card"><h3>تسلط واقعی به تفکیک مهارت</h3>' + (Object.keys(skills).length ? Object.keys(skills).map(k => '<div class="small" style="margin-top:6px">' + esc(k) + " — " + pct(skills[k].pct) + ' <span class="muted">(' + faNum(skills[k].t) + ' پاسخ)</span><div class="bar m"><i style="width:' + skills[k].pct + '%"></i></div></div>').join("") : '<p class="small muted">هنوز پاسخ سنجیده‌ای ثبت نشده است.</p>') + '</div>' +
    '<div class="card"><h3>نقاط ضعف</h3>' + (Object.values(P.weak).length ? '<ul class="list-clean">' + Object.values(P.weak).sort((a, b) => b.count - a.count).slice(0, 10).map(w => '<li>• ' + esc(w.label) + ' <span class="muted small">(' + esc(w.skill) + "، " + faNum(w.count) + ' بار)</span></li>').join("") + '</ul>' : '<p class="small muted">نقطهٔ ضعفی ثبت نشده است.</p>') + '</div>' +
    '<div class="card"><h3>تاریخچهٔ آزمون‌ها</h3>' + (P.examHistory.length ? '<ul class="list-clean">' + P.examHistory.slice(-12).reverse().map(h => '<li class="small">' + esc(h.title) + " — " + pct(h.score) + " " + (h.passed ? "✅" : "❌") + ' <span class="muted">' + new Date(h.at).toLocaleDateString("fa-IR") + '</span></li>').join("") + '</ul>' : '<p class="small muted">هنوز آزمونی نداده‌ای.</p>') + '</div>' +
    navBar("home"));
}

function screenPath() {
  if (window.LinguaHomePath) return window.LinguaHomePath.renderPath();
  const html = LEVELS.map(L => {
    const un = levelUnlocked(L);
    const cp = levelCourseProgress(L);
    const passed = examPassed(L);
    return '<div class="level ' + (un ? "" : "lock") + '"><div class="hd" data-level="' + L.id + '"><div><span class="code">' + L.code + '</span> <span class="muted">' + esc(L.nameFa) + '</span><div class="small muted">' + faNum(L.stages.length) + " مرحله · " + faNum(L.stages.reduce((a, s) => a + s.lessons.length, 0)) + ' درس</div></div>' +
      '<div style="text-align:left">' + (passed ? '<span class="pill ok">قبول ✅</span>' : un ? '<span class="pill">' + pct(cp) + '</span>' : '<span class="pill">🔒</span>') + '</div></div>' +
      (un ? '<div style="padding:0 16px 12px"><div class="bar"><i style="width:' + cp + '%"></i></div></div>' : "") + '</div>';
  }).join("");
  render(topBar("مسیر یادگیری") + '<button class="btn block" data-go="idioms">💬 اصطلاحات روزمره</button><button class="btn block" data-go="videos">🎬 ویدئوهای آموزشی</button><button class="btn block" data-go="reading">📖 درک مطلب</button><button class="btn block" data-go="writing">✍️ کارگاه نوشتن</button><button class="btn block" data-go="dialogues">🎭 نقش‌آفرینی</button>' + placementBannerHtml(false) + '<p class="muted small">سطح بعدی فقط با قبولی در آزمون پایان سطح قبلی باز می‌شود. سطح‌های قبل از نقطهٔ تعیین سطح برای مرور باز می‌مانند.</p>' + html + navBar("path"));
}

function screenLevel(lid) {
  const L = levelById(lid);
  if (!levelUnlocked(L)) { toast("این سطح هنوز قفل است."); return go("path"); }
  const st = L.stages.map((s, si) => {
    const su = stageUnlocked(L, si);
    const lessons = s.lessons.map((l, li) => {
      const done = P.lessons[l.id] && P.lessons[l.id].done;
      const lu = lessonUnlocked(L, si, li);
      return '<div class="lesson ' + (lu ? "" : "lock") + '"><div>' + (done ? "✅" : lu ? "▶️" : "🔒") + ' <span class="tag">' + esc(l.skill) + '</span>' + esc(l.titleFa) + '</div>' + (lu ? '<button class="btn" data-lesson="' + l.id + '">' + (done ? "مرور" : "شروع") + '</button>' : "") + '</div>';
    }).join("");
    const q = P.quizzes[s.id];
    const qOpen = su && stageLessonsDone(s);
    return '<div class="stage ' + (su ? "" : "lock") + '"><h3>مرحلهٔ ' + faNum(si + 1) + ": " + esc(s.titleFa) + " " + (stagePassed(s) ? '<span class="pill ok">تمام ✅</span>' : "") + '</h3><div class="small muted">' + esc(s.goalFa) + '</div>' + lessons +
      '<div class="lesson ' + (qOpen ? "" : "lock") + '"><div>' + (q && q.passed ? "✅" : qOpen ? "📝" : "🔒") + " آزمون مرحله " + (q ? '<span class="small muted">(بهترین: ' + pct(q.best) + ')</span>' : "") + '</div>' + (qOpen ? '<button class="btn" data-quiz="' + s.id + '">' + (q && q.passed ? "دوباره" : "شروع") + '</button>' : "") + '</div><button class="btn block" data-idiom-act="quiz">تمرین مرحله: گرامر یا اصطلاح؟</button></div>';
  }).join("");
  const ex = P.exams[L.id];
  const exOpen = levelStagesPassed(L);
  const idx = levelIndex(L.id);
  render(topBar(L.code + " — " + L.nameFa, "path") +
    '<div class="card"><h3>اهداف این سطح</h3><ul class="list-clean">' + L.goalsFa.map(g => '<li>• ' + esc(g) + '</li>').join("") + '</ul>' +
    '<div class="small">پیشرفت دوره: <b>' + pct(levelCourseProgress(L)) + '</b></div><div class="bar"><i style="width:' + levelCourseProgress(L) + '%"></i></div></div>' +
    '<div class="level">' + st + '<div class="stage ' + (exOpen ? "" : "lock") + '"><div class="lesson"><div>' + (ex && ex.passed ? "✅" : exOpen ? "🎓" : "🔒") + " آزمون پایان سطح " + L.code + " " + (ex ? '<span class="small muted">(بهترین: ' + pct(ex.best) + ')</span>' : "") + '</div>' + (exOpen ? '<button class="btn pri" data-exam="' + L.id + '">' + (ex && ex.passed ? "دوباره" : "شروع") + '</button>' : "") + '</div>' +
    '<div class="small muted">برای باز شدن آزمون، همهٔ مرحله‌ها باید با آزمون مرحله قبول شده باشند.' + (idx < LEVELS.length - 1 ? " قبولی در این آزمون سطح " + LEVELS[idx + 1].code + " را باز می‌کند." : "") + '</div></div></div>' +
    (window.LinguaVideoLevelHtml ? window.LinguaVideoLevelHtml(L.id) : "") + navBar("path"));
}

/* ---------------- vocab card ---------------- */
function vocabCard(v, extra) {
  return '<div class="card">' +
    '<div class="row" style="justify-content:space-between"><div><span class="word en" dir="ltr">' + (window.LinguaStressHtml ? window.LinguaStressHtml(v) : esc(v.word)) + '</span>' + audioBtns(v.word) + '</div><span class="tag">' + esc(v.level.toUpperCase()) + '</span></div>' +
    '<div><span class="ipa">' + esc(v.ipaUs) + '</span> <span class="muted small">آمریکایی</span> · <span class="ipa">' + esc(v.ipaUk) + '</span> <span class="muted small">بریتانیایی</span></div>' +
    '<div>راهنمای تلفظ: <b>' + esc(v.pronFa) + '</b> <span class="muted small">(تکیه روی بخش ' + faNum(v.stress) + ')</span></div>' +
    '<div><span class="tag">' + esc(v.posFa) + '</span> معنی: <b>' + esc(v.fa) + '</b></div>' +
    '<div style="margin-top:8px">' + v.examples.map(x => '<div style="margin:4px 0">' + en(x.en) + audioBtns(x.en) + '<div class="muted small">' + esc(x.fa) + '</div></div>').join("") + '</div>' +
    (v.coll.length ? '<div class="small" style="margin-top:6px"><b>ترکیب‌های رایج:</b> ' + v.coll.map(c => en(c) + audioBtns(c)).join(" · ") + '</div>' : "") +
    (v.syn.length ? '<div class="small"><b>مترادف:</b> ' + v.syn.map(c => en(c) + audioBtns(c)).join(" · ") + '</div>' : "") +
    (v.ant.length ? '<div class="small"><b>متضاد:</b> ' + v.ant.map(c => en(c) + audioBtns(c)).join(" · ") + '</div>' : "") +
    (v.mistake ? '<div class="feedback info small"><b>خطای رایج فارسی‌زبانان:</b> ' + esc(v.mistake) + '</div>' : "") +
    (extra || "") + '</div>';
}

/* ---------------- lesson player ---------------- */
let S = null;
function findLesson(id) {
  for (const L of LEVELS) for (let si = 0; si < L.stages.length; si++) { const s = L.stages[si]; for (let li = 0; li < s.lessons.length; li++) if (s.lessons[li].id === id) return { level: L, stage: s, si, li, lesson: s.lessons[li] }; }
  return null;
}
function startLesson(id) {
  const f = findLesson(id); if (!f) return;
  if (!lessonUnlocked(f.level, f.si, f.li)) { toast("این درس هنوز قفل است."); return; }
  const steps = [];
  f.lesson.steps.forEach(st => { if (st.k === "vocab") st.ids.forEach(vid => steps.push({ k: "vocab", id: vid })); else steps.push(st); });
  S = { type: "lesson", f, steps, i: 0, correct: 0, answered: 0, state: {} };
  go("lesson");
}
function nextBtn(label) { return '<button class="btn pri block" data-act="next-step">' + esc(label || "ادامه") + '</button>'; }
function screenLesson() {
  if (!S || S.type !== "lesson") return go("path");
  const st = S.steps[S.i];
  const total = S.steps.length;
  if (!st) return finishLesson();
  const head = topBar(S.f.lesson.titleFa, "level:" + S.f.level.id) + '<div class="progress-top"><i style="width:' + (S.i / total * 100) + '%"></i></div>';
  let body = "";
  if (st.k === "teach") {
    body = '<div class="card"><div class="row"><span class="tag" data-basis="grammar" style="background:#0369a1;color:#fff">📘 قاعدهٔ گرامری</span><span class="tag" data-basis="grammar" style="background:#0369a1;color:#fff">📘 مبنای پاسخ: گرامر و معنی تحت‌اللفظی</span></div><h2>' + esc(st.title) + '</h2><p>' + esc(st.body) + '</p>' + (st.items || []).map(x => '<div class="dialog-line">' + en(x.en) + audioBtns(x.en) + '<div class="muted small">' + esc(x.fa) + '</div></div>').join("") + '</div>' + (window.LinguaIdiomLessonHtml ? window.LinguaIdiomLessonHtml(S.f.lesson.id, S.f.level.id) : "") + (window.LinguaVideoLessonHtml ? window.LinguaVideoLessonHtml(S.f.lesson.id, S.f.level.id) : "") + (window.LinguaDeepGrammarHtml ? window.LinguaDeepGrammarHtml(S.f.lesson.id) : "") + nextBtn();
  } else if (st.k === "idiom") {
    body = (window.LinguaIdiomLessonHtml ? window.LinguaIdiomLessonHtml(S.f.lesson.id, S.f.level.id) : "") + nextBtn();
  } else if (st.k === "phrases") {
    body = '<div class="card"><h2>' + esc(st.title || "عبارت‌ها") + '</h2>' + (st.instrFa ? '<p class="muted">' + esc(st.instrFa) + '</p>' : "") + st.items.map(x => '<div class="dialog-line">' + en(x.en) + audioBtns(x.en) + '<div class="muted small">' + esc(x.fa) + '</div></div>').join("") + '</div>' + nextBtn();
  } else if (st.k === "vocab") {
    body = vocabCard(VBY[st.id]) + nextBtn("یاد گرفتم، بعدی");
  } else if (st.k === "dialogue") {
    body = '<div class="card" data-wc-listen="lesson:' + esc(S.f.lesson.id) + '"><h2>گفتگو</h2>' + st.lines.map(x => '<div class="dialog-line"><div class="small muted">' + esc(x.sp) + '</div><span class="wc-en">' + en(x.en) + '</span>' + audioBtns(x.en) + '<div class="muted small wc-fa">' + esc(x.fa) + '</div></div>').join("") +
      '<div class="row"><button class="btn" data-act="play-dialogue">▶️ پخش کل گفتگو</button><button class="btn ghost wc-old-toggle" data-act="toggle-fa">' + (P.settings.showFa ? "پنهان کردن ترجمه" : "نمایش ترجمه") + '</button></div></div>' + nextBtn();
  } else if (st.k === "read") {
    body = '<div class="card" data-wc-listen="lesson:' + esc(S.f.lesson.id) + '"><h2 class="en" dir="ltr">' + esc(st.title) + '</h2><div class="row" style="margin-bottom:8px">' + sayBtn(st.text, false, "🔊 شنیدن متن") + sayBtn(st.text, true, "🐢 آهسته") + '</div>' +
      '<p class="en wc-en" dir="ltr" style="font-size:18px;line-height:1.9">' + esc(st.text) + '</p>' +
      '<p class="muted wc-fa">' + esc(st.fa) + '</p></div>' + nextBtn();
  } else if (st.k === "speak") {
    body = '<div class="card"><h2>تمرین تکرار (Shadowing)</h2><p class="muted small">' + esc(st.fa) + '</p><div style="font-size:22px">' + en(st.en) + audioBtns(st.en) + '</div>' +
      (window.LinguaShadowHtml ? window.LinguaShadowHtml(st.en, "lesson-" + S.f.lesson.id + "-" + S.i) : "") + '</div>' + nextBtn("بعدی");
  } else if (false) {
    body = '<div class="card"><h2>تمرین تکرار (Shadowing)</h2><p class="muted small">' + esc(st.fa) + '</p><div style="font-size:22px">' + en(st.en) + audioBtns(st.en) + '</div>' +
      '<div class="feedback info small">اول با سرعت عادی و بعد آهسته گوش کن، سپس هم‌زمان یا بعد از گوینده با صدای بلند تکرار کن. ضبط و ارزیابی گفتار در مرحلهٔ بعد اضافه می‌شود.</div></div>' + nextBtn("تکرار کردم، بعدی");
  } else if (st.k === "write") {
    body = writeStepHtml(st);
  } else if (st.k === "q") {
    body = questionHtml(st, false);
  }
  const hasTeach = S.steps.some(x => x.k === "teach");
  if (!hasTeach && S.i === 0 && window.LinguaIdiomLessonHtml) body = window.LinguaIdiomLessonHtml(S.f.lesson.id, S.f.level.id) + body;
  if (!hasTeach && S.i === 0 && window.LinguaVideoLessonHtml) body = window.LinguaVideoLessonHtml(S.f.lesson.id, S.f.level.id) + body;
  if (!hasTeach && S.i === 0 && window.LinguaDeepGrammarHtml) body += window.LinguaDeepGrammarHtml(S.f.lesson.id);
  render(head + body);
}
function sentences(txt) { return String(txt || "").split(/[.!?؟]+/).map(x => x.trim()).filter(x => /[a-z]/i.test(x)); }
function writeStepHtml(st) {
  const s = S.state;
  return '<div class="card"><h2>' + esc(st.title || "نوشتن") + '</h2><p>' + esc(st.prompt) + '</p>' +
    '<textarea id="wt" dir="ltr" data-en-answer="1" placeholder="متن انگلیسی خودت را بنویس یا با میکروفون بگو…">' + esc(s.text || "") + '</textarea>' +
    '<div class="row" style="margin-top:8px"><button class="btn pri" data-act="check-write">' + (s.checked ? "بررسی دوباره" : "بررسی نوشته") + '</button></div>' +
    (s.checked ? writeFeedback(st, s) : "") + '</div>' + (s.checked ? nextBtn() : "");
}
function writeFeedback(st, s) {
  const txt = s.text || "";
  const sc = sentences(txt).length;
  const words = (txt.match(/[A-Za-z']+/g) || []).length;
  const need = (st.need || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  const low = txt.toLowerCase();
  const missing = need.length && !need.some(n => low.includes(n)) ? need : [];
  const hasPersian = /[؀-ۿ]/.test(txt);
  s.ok = sc >= st.min && !hasPersian && missing.length === 0;
  return '<div class="feedback ' + (s.ok ? "good" : "wrong") + '">' +
    '<div>تعداد جمله‌ها: <b>' + faNum(sc) + '</b> (حداقل ' + faNum(st.min) + ') · تعداد کلمه‌ها: <b>' + faNum(words) + '</b></div>' +
    (missing.length ? '<div>واژه یا ساختار خواسته‌شده پیدا نشد: ' + missing.map(m => en(m)).join("، ") + '</div>' : "") +
    (hasPersian ? '<div>متن باید انگلیسی باشد.</div>' : "") +
    '<div class="small" style="margin-top:6px">این بررسی فقط تعداد جمله و استفاده از واژهٔ خواسته‌شده را می‌سنجد و گرامر را تصحیح نمی‌کند. نوشته‌ات را با نمونهٔ زیر مقایسه کن.</div></div>' +
    '<div class="card"><b>نمونهٔ پاسخ:</b>' + enLine(st.model) + '</div>';
}
function isEnglishText(o) { return /[A-Za-z]/.test(o) && !/[؀-ۿ]/.test(o); }
function questionHtml(q, examMode) {
  const s = S.state;
  let inner = "";
  const promptAudio = q.t === "listen" ? '<div class="row">' + sayBtn(q.audio, false, "🔊 پخش", "pri") + sayBtn(q.audio, true, "🐢 آهسته") + '</div>' : "";
  if (q.t === "mcq" || q.t === "listen") {
    const opts = s.order || (s.order = shuffle(q.options.map((o, i) => ({ o, i }))));
    inner = '<div>' + opts.map(({ o, i }) => {
      let cls = "";
      if (s.checked && !examMode) { if (i === q.answer) cls = "good"; else if (i === s.choice) cls = "wrong"; }
      else if (i === s.choice) cls = "sel";
      const e2 = isEnglishText(o);
      return '<button class="opt ' + cls + '" data-choice="' + i + '"' + (s.checked ? " disabled" : "") + '>' + (e2 ? en(o) : esc(o)) + (e2 && q.t !== "listen" ? audioBtns(o) : "") + '</button>';
    }).join("") + '</div>';
  } else if (q.t === "type") {
    inner = '<input type="text" id="ans" dir="ltr" data-en-answer="1" autocomplete="off" autocapitalize="off" placeholder="جواب انگلیسی را بنویس یا با میکروفون بگو…" value="' + esc(s.text || "") + '"' + (s.checked ? " disabled" : "") + '>';
  } else if (q.t === "order") {
    if (!s.bank) { s.bank = shuffle(q.words.map((w, i) => ({ w, i }))); s.picked = []; }
    inner = '<div class="answer-box" dir="ltr">' + s.picked.map((p, k) => '<button data-unpick="' + k + '"' + (s.checked ? " disabled" : "") + '>' + esc(p.w) + '</button>').join("") + '</div>' +
      '<div class="tokens" dir="ltr">' + s.bank.map((b, k) => '<button data-pick="' + k + '"' + (s.checked || b.used ? " disabled" : "") + '>' + esc(b.w) + '</button>').join("") + '</div>';
  } else if (q.t === "match") {
    if (!s.right) { s.right = shuffle(q.pairs.map(p => p.en)); s.sel = null; s.matched = {}; s.wrongCount = 0; }
    inner = '<div class="grid2"><div>' + q.pairs.map((p, k) => '<button class="opt ' + (s.matched[k] ? "good" : s.sel === k ? "sel" : "") + '" data-mleft="' + k + '"' + (s.matched[k] ? " disabled" : "") + '>' + esc(p.fa) + '</button>').join("") + '</div>' +
      '<div dir="ltr">' + s.right.map(r => { const done = Object.values(s.matched).includes(r); return '<button class="opt ' + (done ? "good" : "") + '" data-mright="' + esc(r) + '"' + (done ? " disabled" : "") + '>' + esc(r) + audioBtns(r) + '</button>'; }).join("") + '</div></div>';
  } else if (q.t === "write") {
    return writeStepHtml(Object.assign({ title: "نوشتن" }, q));
  }
  let fb = "";
  if (s.checked && !examMode) {
    const ans = correctAnswerText(q);
    fb = '<div class="feedback ' + (s.ok ? "good" : "wrong") + '"><b>' + (s.ok ? "آفرین! درست است ✅" : "نادرست ❌") + '</b>' + (!s.ok ? '<div>پاسخ درست: ' + (isEnglishText(ans) ? en(ans) + audioBtns(ans) : esc(ans)) + '</div>' : (isEnglishText(ans) ? '<div>' + en(ans) + audioBtns(ans) + '</div>' : "")) + (q.explain ? '<div class="small">' + esc(q.explain) + '</div>' : "") + '</div>';
  }
  if (s.checked && examMode) fb = '<div class="feedback info small">پاسخ ثبت شد.</div>';
  return '<div class="card"><div class="tag">' + esc(q.skill || "") + '</div><h3>' + esc(q.prompt) + '</h3>' + promptAudio + inner + fb +
    (!s.checked ? '<button class="btn pri block" style="margin-top:10px" data-act="check-q">بررسی پاسخ</button>' : "") + '</div>' +
    (s.checked ? nextBtn(examMode ? "سؤال بعدی" : "ادامه") : "");
}
function correctAnswerText(q) {
  if (q.t === "mcq" || q.t === "listen") return q.options[q.answer];
  if (q.t === "type") return q.answers[0];
  if (q.t === "order") return q.answerText;
  if (q.t === "match") return q.pairs.map(p => p.fa + " = " + p.en).join("، ");
  return "";
}
function checkQuestion(q) {
  const s = S.state;
  let ok = false;
  if (q.t === "mcq" || q.t === "listen") { if (s.choice == null) { toast("یک گزینه را انتخاب کن."); return null; } ok = s.choice === q.answer; }
  else if (q.t === "type") { const el = document.getElementById("ans"); s.text = el ? el.value : ""; if (!s.text.trim()) { toast("پاسخ را بنویس."); return null; } ok = q.answers.some(a => normAny(a) === normAny(s.text)); }
  else if (q.t === "order") { if (!s.picked.length) { toast("کلمه‌ها را به ترتیب انتخاب کن."); return null; } ok = normEn(s.picked.map(p => p.w).join(" ")) === normEn(q.answerText); }
  else if (q.t === "match") { if (Object.keys(s.matched).length < q.pairs.length) { toast("همهٔ جفت‌ها را وصل کن."); return null; } ok = s.wrongCount === 0; }
  s.checked = true; s.ok = ok;
  return ok;
}

async function lessonNext() {
  const st = S.steps[S.i];
  if (st && st.k === "vocab") srsAdd([st.id]);
  if (st && (st.k === "q" || st.k === "write")) {
    S.answered++;
    const ok = !!S.state.ok;
    if (ok) S.correct++;
    if (st.k === "q") recordAttempt(st.skill, ok, S.f.lesson.id + ":" + S.i, S.f.lesson.titleFa + " — " + st.prompt);
    else recordAttempt("نوشتار", ok, null);
  }
  S.i++; S.state = {};
  await save();
  if (S.i >= S.steps.length) return finishLesson();
  screenLesson();
}
async function finishLesson() {
  const l = S.f.lesson;
  const alreadyDone = !!(P.lessons[l.id] && P.lessons[l.id].done);
  const pronState = (P.lessonPron && P.lessonPron[l.id]) || null;
  if (!alreadyDone && !S.pronGateDone && !(pronState && (pronState.passed || pronState.skipped)) && window.LinguaSpeaking && window.LinguaSpeaking.openLessonPronGate) {
    const items = [];
    (l.vocab || []).slice(0, 2).forEach(v => { const item = typeof v === "string" ? VOCAB[v] : v; if (item && item.en) items.push({ en: item.ex || item.en, fa: item.exFa || item.fa || "" }); });
    if (!items.length && l.dialogue && l.dialogue.lines && l.dialogue.lines.length) items.push({ en: l.dialogue.lines[0].en, fa: l.dialogue.lines[0].fa || "" });
    if (items.length) {
      window.LinguaSpeaking.openLessonPronGate(l.id, l.titleFa || l.id, items, async (res) => {
        if (!P.lessonPron) P.lessonPron = {};
        P.lessonPron[l.id] = { passed: !!res.passed, skipped: !!res.skipped, score: res.score || 0, at: Date.now() };
        S.pronGateDone = true;
        await save();
        finishLesson();
      });
      return;
    }
  }
  const first = !alreadyDone;
  const score = S.answered ? S.correct / S.answered * 100 : 100;
  P.lessons[l.id] = { done: true, at: Date.now(), score: Math.max(score, (P.lessons[l.id] && P.lessons[l.id].score) || 0) };
  await save();
  const stage = S.f.stage;
  const allDone = stageLessonsDone(stage);
  const lid = S.f.level.id;
  render(topBar("پایان درس", "level:" + lid) + '<div class="card" style="text-align:center"><div class="big-emoji">⭐</div><h2>درس تمام شد</h2>' +
    '<p>پاسخ درست: ' + faNum(S.correct) + " از " + faNum(S.answered) + '</p>' +
    (allDone && !quizPassed(stage) ? '<button class="btn pri block" data-quiz="' + stage.id + '">رفتن به آزمون مرحله</button>' : "") +
    '<button class="btn block" style="margin-top:8px" data-level="' + lid + '">بازگشت به سطح</button></div>' + (window.LinguaSmart ? window.LinguaSmart.roleplayCardHtml({ contextType: "lesson", id: l.id }) : "") + navBar("path"));
  if (window.LinguaP4) window.LinguaP4.event("lesson", { first, score, lessonId: l.id });
  if (window.LinguaHomePath) window.LinguaHomePath.onActivity("lesson", l.id);
  if (first) celebrate("آفرین!", "یک درس را تمام کردی.", false);
}

/* ---------------- stage quiz & exams ---------------- */
function stageQuestions(stage) {
  const qs = [];
  stage.lessons.forEach(l => l.steps.forEach(st => { if (st.k === "q") qs.push(st); }));
  return qs;
}
function startQuiz(stageId) {
  let found = null;
  for (const L of LEVELS) for (const s of L.stages) if (s.id === stageId) found = { L, s };
  if (!found) return;
  if (!stageLessonsDone(found.s)) { toast("اول همهٔ درس‌های این مرحله را تمام کن."); return; }
  S = { type: "quiz", L: found.L, stage: found.s, qs: shuffle(stageQuestions(found.s)), i: 0, correct: 0, state: {} };
  go("quiz");
}
function examQuestions(L) {
  const qs = [];
  L.stages.forEach(s => stageQuestions(s).forEach(q => qs.push(q)));
  return qs;
}
function startExam(lid) {
  const L = levelById(lid);
  if (!levelStagesPassed(L)) { toast("اول همهٔ مرحله‌های این سطح را قبول شو."); return; }
  const bySkill = {};
  shuffle(examQuestions(L)).forEach(q => { (bySkill[q.skill] = bySkill[q.skill] || []).push(q); });
  let qs = [];
  Object.values(bySkill).forEach(arr => qs = qs.concat(arr.slice(0, 3)));
  S = { type: "exam", L, qs: shuffle(qs), ns: L.newSituation, i: 0, state: {}, results: [], phase: "intro" };
  go("exam");
}
function screenQuiz() {
  if (!S || S.type !== "quiz") return go("path");
  if (S.i >= S.qs.length) return finishQuiz();
  render(topBar("آزمون مرحله", "level:" + S.L.id) + '<div class="progress-top"><i style="width:' + (S.i / S.qs.length * 100) + '%"></i></div><div class="small muted">سؤال ' + faNum(S.i + 1) + " از " + faNum(S.qs.length) + '</div>' + questionHtml(S.qs[S.i], false));
}
async function finishQuiz() {
  if (S.finished) return; S.finished = true;
  const score = S.qs.length ? S.correct / S.qs.length * 100 : 0;
  const passed = score >= 70;
  const prev = P.quizzes[S.stage.id] || { best: 0, attempts: 0, passed: false };
  const wasPassed = prev.passed;
  P.quizzes[S.stage.id] = { passed: prev.passed || passed, best: Math.max(prev.best, score), attempts: prev.attempts + 1, last: score };
  P.examHistory.push({ title: "آزمون مرحله: " + S.stage.titleFa, score, passed, at: Date.now() });
  await save();
  render(topBar("نتیجهٔ آزمون مرحله", "level:" + S.L.id) + '<div class="card" style="text-align:center"><div class="big-emoji">' + (passed ? "🎉" : "📘") + '</div><h2>' + pct(score) + '</h2>' +
    '<p>' + (passed ? "قبول شدی! مرحلهٔ بعد باز شد." : "برای قبولی حداقل ۷۰٪ لازم است. درس‌های این مرحله را مرور کن و دوباره امتحان بده.") + '</p>' +
    '<button class="btn pri block" data-level="' + S.L.id + '">بازگشت به سطح</button></div>' + navBar("path"));
  if (window.LinguaP4) window.LinguaP4.event("quiz", { passed, first: passed && !wasPassed, score, stageId: S.stage.id });
  if (passed && !wasPassed) celebrate("مرحله تمام شد!", S.stage.titleFa, false);
}

function screenExam() {
  if (!S || S.type !== "exam") return go("path");
  const L = S.L;
  if (S.phase === "intro") {
    render(topBar("آزمون پایان سطح " + L.code, "level:" + L.id) + '<div class="card"><h2>آزمون پایان سطح ' + L.code + '</h2>' +
      '<p>این آزمون چندمهارتی است: ' + faNum(S.qs.length) + ' سؤال از مهارت‌های مختلف، به‌علاوهٔ بخش «موقعیت جدید» (' + esc(S.ns.titleFa) + ') که قبلاً تمرین نشده است.</p>' +
      '<ul class="list-clean small"><li>• حداقل ۷۵٪ از کل</li><li>• حداقل ۶۰٪ در هر مهارت</li><li>• حداقل ۶۰٪ در بخش موقعیت جدید</li></ul>' +
      '<p class="small muted">ارزیابی گفتار (صحبت کردن) به ضبط و تشخیص صدا نیاز دارد و در مرحلهٔ بعد اضافه می‌شود. تا آن زمان، این آزمون مهارت‌های واژگان، گرامر، شنیدار، خواندن و نوشتار را می‌سنجد.</p>' +
      '<button class="btn pri block" data-act="exam-begin">شروع آزمون</button></div>');
    return;
  }
  const totalQ = S.qs.length + S.ns.qs.length;
  if (S.i < S.qs.length) {
    render(topBar("آزمون پایان سطح " + L.code) + '<div class="progress-top"><i style="width:' + (S.i / totalQ * 100) + '%"></i></div><div class="small muted">سؤال ' + faNum(S.i + 1) + " از " + faNum(totalQ) + '</div>' + questionHtml(S.qs[S.i], true));
    return;
  }
  const ni = S.i - S.qs.length;
  if (ni < S.ns.qs.length) {
    const q = S.ns.qs[ni];
    render(topBar("موقعیت جدید") + '<div class="progress-top"><i style="width:' + (S.i / totalQ * 100) + '%"></i></div>' +
      '<div class="card"><span class="pill warn">موقعیت جدید: ' + esc(S.ns.titleFa) + '</span><p class="en" dir="ltr" style="margin-top:8px">' + esc(S.ns.en) + '</p>' + audioBtns(S.ns.en) + '<p class="muted small">' + esc(S.ns.fa) + '</p></div>' +
      questionHtml(q, true));
    return;
  }
  finishExam();
}
async function finishExam() {
  if (S.done) return; S.done = true;
  const L = S.L;
  const nsr = S.results.filter(r => r.ns);
  const all = S.results;
  const score = all.length ? all.filter(r => r.ok).length / all.length * 100 : 0;
  const nsScore = nsr.length ? nsr.filter(r => r.ok).length / nsr.length * 100 : 0;
  const skills = {};
  all.forEach(r => { skills[r.skill] = skills[r.skill] || { c: 0, t: 0 }; skills[r.skill].t++; if (r.ok) skills[r.skill].c++; });
  const skillOk = Object.values(skills).every(s => s.c / s.t * 100 >= 60);
  const passed = score >= 75 && skillOk && nsScore >= 60;
  const prev = P.exams[L.id] || { best: 0, attempts: 0, passed: false };
  const wasPassed = prev.passed;
  P.exams[L.id] = { passed: prev.passed || passed, best: Math.max(prev.best, score), attempts: prev.attempts + 1, last: score, skills, ns: nsScore };
  P.examHistory.push({ title: "آزمون پایان سطح " + L.code, score, passed, at: Date.now() });
  await save();
  const idx = levelIndex(L.id);
  render(topBar("نتیجهٔ آزمون پایان سطح", "level:" + L.id) + '<div class="card" style="text-align:center"><div class="big-emoji">' + (passed ? "🏆" : "📘") + '</div><h2>' + pct(score) + '</h2>' +
    '<p>' + (passed ? "قبول شدی! سطح " + L.code + " تأیید شد." : "هنوز قبول نشدی.") + '</p></div>' +
    '<div class="card"><h3>نتیجه به تفکیک مهارت</h3>' + Object.keys(skills).map(k => { const p = skills[k].c / skills[k].t * 100; return '<div class="small" style="margin-top:6px">' + esc(k) + " — " + pct(p) + " " + (p >= 60 ? "✅" : "❌") + '<div class="bar m"><i style="width:' + p + '%"></i></div></div>'; }).join("") +
    '<div class="small" style="margin-top:8px">موقعیت جدید: ' + pct(nsScore) + " " + (nsScore >= 60 ? "✅" : "❌") + '</div>' +
    '<p class="small muted">شرط قبولی: حداقل ۷۵٪ کل، حداقل ۶۰٪ در هر مهارت و حداقل ۶۰٪ در موقعیت جدید.</p>' +
    (passed && idx < LEVELS.length - 1 ? '<div class="feedback good">سطح ' + LEVELS[idx + 1].code + ' باز شد.</div>' : "") +
    '<button class="btn pri block" style="margin-top:10px" data-level="' + L.id + '">بازگشت به سطح</button></div>' + navBar("path"));
  if (window.LinguaP4) window.LinguaP4.event("exam", { passed, first: passed && !wasPassed, score, level: L.id, code: L.code });
  if (passed && !wasPassed && !(window.LinguaP4 && window.LinguaP4.levelUp)) celebrate("سطح " + L.code + " را گذراندی!", "تبریک! این یک دستاورد بزرگ است.", true);
}

/* ---------------- placement ---------------- */
function startPlacement() { S = { type: "placement", li: 0, qi: 0, results: [], state: {}, bandQs: null }; }
function screenPlacement() {
  if (!S || S.type !== "placement") { startPlacement(); }
  if (!S.bandQs) { S.bandQs = shuffle(C.placement.filter(q => q.level === ORDER[S.li])); S.qi = 0; }
  if (S.qi >= S.bandQs.length) {
    const band = S.results.filter(r => r.li === S.li);
    const passedBand = band.filter(r => r.ok).length / band.length >= 0.75;
    if (passedBand && S.li < ORDER.length - 1) { S.li++; S.bandQs = null; return screenPlacement(); }
    const idx = passedBand ? S.li : Math.max(0, S.li - 1);
    return finishPlacement(idx);
  }
  const q = S.bandQs[S.qi];
  render(topBar("آزمون تعیین سطح") + '<div class="small muted">سطح ' + esc(levelById(ORDER[S.li]).code) + " · سؤال " + faNum(S.qi + 1) + " از " + faNum(S.bandQs.length) + '</div>' + questionHtml(q, true) +
    (S.state && S.state.checked ? "" : '<button class="btn block" style="margin-top:8px" data-act="placement-skip">این سؤال را بلد نیستم / رد شدن</button>'));
}
async function finishPlacement(idx) {
  const est = ORDER[idx];
  const bands = (S && S.results) ? ORDER.map((id, li) => {
    const band = S.results.filter(r => r.li === li);
    if (!band.length) return null;
    const ok = band.filter(r => r.ok).length;
    return { id, code: levelById(id).code, ok, total: band.length };
  }).filter(Boolean) : [];
  P.placement = { estimate: est, at: Date.now(), skipped: false, bands };
  P.startLevel = est;
  P.placementPromptDismissed = true;
  await save();
  S = null;
  const L = levelById(est);
  const breakdown = bands.map(b => '<div class="small">' + esc(b.code) + ': ' + faNum(b.ok) + ' از ' + faNum(b.total) + '</div>').join("");
  render(topBar("نتیجهٔ تعیین سطح") + '<div class="card" id="placement-result" style="text-align:center"><div class="big-emoji">🧭</div><h2>سطح تو: ' + esc(L.code) + ' — ' + esc(L.nameFa) + '</h2>' +
    '<p class="small muted">این فقط تخمین نقطهٔ شروع است. سطح CEFR تو پس از قبولی در آزمون پایان سطح تأیید می‌شود.</p>' +
    (breakdown ? '<div style="text-align:right;margin:8px 0"><b>نتیجه به تفکیک سطح</b>' + breakdown + '</div>' : "") +
    (levelIndex(est) > 0 ? '<p class="small">سطح‌های قبل از ' + esc(L.code) + ' برای مرور اختیاری باز هستند، اما با تعیین سطح رد شده‌اند و به‌عنوان گذرانده‌شده ثبت نمی‌شوند.</p>' : "") +
    '<button class="btn pri block" data-act="placement-start-level">شروع یادگیری از سطح ' + esc(L.code) + '</button></div>');
}

/* ---------------- review (SRS) ---------------- */
function screenReview() {
  if (window.LinguaSmart && window.LinguaSmart.renderSmartReview) return window.LinguaSmart.renderSmartReview();
  if (S && S.type === "review" && S.active) return reviewCard();
  const due = srsDue();
  const total = Object.keys(P.srs).length;
  const upcoming = Object.keys(P.srs).filter(id => P.srs[id].due > Date.now()).length;
  render(topBar("مرور فاصله‌دار") +
    '<div class="card"><h2>مرور هوشمند</h2><p class="small muted">کلمه‌هایی که در درس‌ها یاد می‌گیری وارد چرخهٔ مرور می‌شوند. هر بار که کلمه‌ای را خوب به یاد بیاوری، فاصلهٔ مرور بعدی بیشتر می‌شود و اگر فراموشش کنی، زودتر دوباره می‌آید.</p>' +
    '<div class="grid2"><div class="stat"><div class="lbl">آمادهٔ مرور</div><div class="val">' + faNum(due.length) + '</div></div><div class="stat"><div class="lbl">کل کارت‌ها</div><div class="val">' + faNum(total) + '</div></div></div>' +
    (due.length ? '<button class="btn pri block" style="margin-top:12px" data-act="review-start">شروع مرور (' + faNum(due.length) + ')</button>' : '<div class="feedback info" style="margin-top:12px">' + (total ? "الان کارتی برای مرور نداری. " + faNum(upcoming) + " کارت در روزهای آینده سررسید می‌شوند." : "هنوز کارتی نداری. با خواندن درس‌ها کلمه‌ها وارد مرور می‌شوند.") + '</div>') + '</div>' +
    navBar("review"));
}
/* sentence card: the word is hidden inside the learner's own source sentence (or the dictionary example) */
function clozeOf(id) {
  const c = P.srs[id], v = cardWord(id); if (!c || !v || !(c.reps >= 1)) return null;
  const src = c.ctx && c.ctx.en ? c.ctx : v.examples[0]; if (!src) return null;
  const form = src.form || v.word;
  const rx = new RegExp("(^|[^A-Za-z'])(" + form.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + (src.form ? "" : "(?:s|es|d|ed|ing)?") + ")(?![A-Za-z])", "i");
  const m = rx.exec(src.en); if (!m) return null;
  const at = m.index + m[1].length;
  return { before: src.en.slice(0, at), found: m[2], after: src.en.slice(at + m[2].length), answer: m[2], full: src.en, fa: src.fa || "" };
}
function startReview() {
  if (window.LinguaSmart && window.LinguaSmart.startSmartReview) return window.LinguaSmart.startSmartReview();
  const due = srsDue().sort((a, b) => P.srs[a].due - P.srs[b].due).slice(0, 20);
  S = { type: "review", active: true, queue: due, i: 0, revealed: false, done: 0 };
  reviewCard();
}
function reviewCard() {
  if (S.i >= S.queue.length) {
    S.active = false;
    if (S.done > 0 && window.LinguaHomePath) window.LinguaHomePath.onActivity("review");
    render(topBar("مرور", "review") + '<div class="card" style="text-align:center"><div class="big-emoji">🔁</div><h2>مرور تمام شد</h2><p>' + faNum(S.done) + ' کارت مرور شد.</p><button class="btn pri block" data-go="review">بازگشت</button></div>' + navBar("review"));
    return;
  }
  const id = S.queue[S.i], card = P.srs[id];
  const v = cardWord(id);
  const cz = clozeOf(id);
  const grades = [["0", "bad", "یادم نبود"], ["1", "", "سخت بود"], ["2", "ok", "خوب بود"], ["3", "pri", "آسان بود"]];
  const gradeBtns = '<div class="grid2" style="margin-top:12px">' + grades.map(g => { const d = FSRS.next(card, +g[0]).interval; return '<button class="btn ' + g[1] + '" data-grade="' + g[0] + '">' + g[2] + ' <span class="small wc-next">' + (d ? faNum(d) + " روز" : "۱۰ دقیقه") + '</span></button>'; }).join("") + '</div>';
  if (cz) {
    const typed = String(S.typed || "").trim();
    const good = typed && normEn(typed) === normEn(cz.answer);
    render(topBar("مرور", "review") + '<div class="small muted">کارت ' + faNum(S.i + 1) + " از " + faNum(S.queue.length) + '</div>' +
      '<div class="card" id="cloze-card" style="text-align:center"><div class="small muted">کلمهٔ جای خالی چیست؟</div>' +
      '<p class="en" dir="ltr" style="font-size:20px;display:block;text-align:center">' + (S.revealed ? esc(cz.before) + '<b class="wc-hit">' + esc(cz.found) + '</b>' + esc(cz.after) : esc(cz.before) + '<span class="wc-gap">_____</span>' + esc(cz.after)) + '</p>' +
      (cz.fa ? '<div class="muted">' + esc(cz.fa) + '</div>' : "") + '<div class="small">معنی کلمه: <b>' + esc(v.fa || "—") + '</b></div>' +
      (S.revealed ? (typed ? '<div class="feedback ' + (good ? "good" : "wrong") + '">' + (good ? "درست نوشتی ✅" : "نوشتی: " + en(typed) + " · درست: " + en(cz.answer)) + '</div>' : "") + '<div><span class="word en" dir="ltr">' + esc(v.word) + '</span>' + audioBtns(cz.full) + '</div>' + gradeBtns
        : '<input type="text" id="cloze-ans" dir="ltr" data-en-answer="1" autocomplete="off" autocapitalize="off" placeholder="کلمهٔ انگلیسی جای خالی را بنویس یا بگو…"><button class="btn pri block" style="margin-top:10px" data-act="reveal">بررسی و نمایش جواب</button>') + '</div>' + navBar("review"));
    return;
  }
  const ctx = card.ctx && card.ctx.en ? card.ctx : v.examples[0];
  render(topBar("مرور", "review") + '<div class="small muted">کارت ' + faNum(S.i + 1) + " از " + faNum(S.queue.length) + '</div>' +
    '<div class="card" style="text-align:center"><div class="small muted">معنی این کلمه چیست؟</div><div><span class="word en" dir="ltr">' + (window.LinguaStressHtml ? window.LinguaStressHtml(v) : esc(v.word)) + '</span>' + audioBtns(v.word) + '</div><div class="ipa">' + esc(P.settings.accent === "uk" ? v.ipaUk : v.ipaUs) + '</div>' +
    (S.revealed ? '<hr style="border-color:var(--line)"><div style="font-size:22px"><b>' + esc(v.fa) + '</b></div><div class="muted">' + esc(v.pronFa) + '</div>' + (ctx ? '<div style="margin-top:6px">' + en(ctx.en) + audioBtns(ctx.en) + '<div class="muted small">' + esc(ctx.fa || "") + '</div></div>' : "") + gradeBtns
      : '<button class="btn pri block" style="margin-top:14px" data-act="reveal">نمایش معنی</button>') + '</div>' + navBar("review"));
}
async function gradeReview(g) {
  const id = S.queue[S.i];
  srsReview(id, g);
  recordAttempt("واژگان", g >= 2, g < 2 ? "vocab:" + id : null, "واژه: " + cardWord(id).word);
  if (window.LinguaWC) window.LinguaWC.daily("rev");
  if (window.LinguaP4) window.LinguaP4.event("srs", { grade: g, id });
  if (g === 0) S.queue.push(id);
  S.done++; S.i++; S.revealed = false; S.typed = "";
  await save();
  reviewCard();
}

/* ---------------- vocab bank ---------------- */
let vocabFilter = { level: "all", q: "" };
function screenVocab() {
  const q = vocabFilter.q.trim().toLowerCase();
  const list = VOCAB.filter(v => (vocabFilter.level === "all" || v.level === vocabFilter.level) && (!q || v.word.toLowerCase().includes(q) || v.fa.includes(vocabFilter.q.trim())));
  render(topBar("بانک واژگان") +
    '<button class="btn block" data-go="idioms">💬 اصطلاحات روزمره</button><button class="btn block" data-go="videos">🎬 ویدئوهای آموزشی</button><button class="btn block" data-go="reading">📖 درک مطلب</button><button class="btn block" data-go="writing">✍️ کارگاه نوشتن</button><button class="btn block" data-go="dialogues">🎭 نقش‌آفرینی</button>' +
    '<div class="row"><select id="vlevel" style="flex:1">' + [["all", "همهٔ سطح‌ها"]].concat(LEVELS.map(l => [l.id, l.code])).map(o => '<option value="' + o[0] + '" ' + (vocabFilter.level === o[0] ? "selected" : "") + '>' + o[1] + '</option>').join("") + '</select></div>' +
    '<input type="text" id="vq" class="search" placeholder="جستجوی کلمه یا معنی فارسی" value="' + esc(vocabFilter.q) + '">' +
    '<div class="small muted">' + faNum(list.length) + ' واژه</div>' +
    '<div class="card" style="padding:6px 12px">' + (list.slice(0, 300).map(v => '<div class="lesson"><div><b class="en" dir="ltr">' + esc(v.word) + '</b>' + audioBtns(v.word) + ' <span class="muted small">' + esc(v.fa) + '</span></div><button class="btn" data-word="' + v.id + '">جزئیات</button></div>').join("") || '<p class="muted">چیزی پیدا نشد.</p>') + '</div>' +
    (list.length > 300 ? '<p class="small muted">۳۰۰ واژهٔ اول نمایش داده شد. برای دیدن بقیه جستجو کن یا سطح را انتخاب کن.</p>' : "") +
    navBar("vocab"));
}
function screenWord(id) {
  const v = VBY[id]; if (!v) return go("vocab");
  const c = P.srs[id];
  render(topBar("واژه", "vocab") + vocabCard(v, c ? '<div class="small muted" style="margin-top:6px">وضعیت مرور: ' + (c.reps >= 2 && c.interval >= 6 ? "تثبیت‌شده" : "در حال یادگیری") + " · مرور بعدی: " + new Date(c.due).toLocaleDateString("fa-IR") + '</div>' : '<button class="btn" style="margin-top:8px" data-act="add-srs" data-id="' + id + '">افزودن به مرور</button>'));
}

/* ---------------- settings, backup, export ---------------- */
function screenSettings() {
  const st = Audio.status();
  const ttsText = st.none ? "پخش صدا در این محیط در دسترس نیست." : !st.ready ? "موتور گفتار گوشی آماده نیست یا نصب نشده است." : (st.browser ? "پخش با موتور گفتار مرورگر" : "موتور گفتار گوشی آماده است") + (st.us === false && st.uk === false ? " — صدای انگلیسی نصب نیست" : "");
  const mp = META.profiles[P.id];
  render(topBar("تنظیمات") +
    '<div class="card"><h3>پروفایل</h3><label class="small">نام نمایشی</label><input type="text" id="pname" value="' + esc(mp.name) + '">' +
    '<div class="row" style="margin-top:8px"><button class="btn" data-act="save-name">ذخیرهٔ نام</button><button class="btn" data-act="set-pin">' + (mp.pinHash ? "تغییر یا حذف رمز" : "گذاشتن رمز") + '</button></div></div>' +
    '<div class="card"><h3>نمایش و صدا</h3>' +
    '<div class="switch"><span>لهجهٔ تلفظ</span><select id="accent" style="width:auto"><option value="us" ' + (P.settings.accent === "us" ? "selected" : "") + '>آمریکایی</option><option value="uk" ' + (P.settings.accent === "uk" ? "selected" : "") + '>بریتانیایی</option></select></div>' +
    '<div class="switch"><span>حالت نمایش</span><select id="theme" style="width:auto"><option value="dark" ' + (P.settings.theme === "dark" ? "selected" : "") + '>تاریک</option><option value="light" ' + (P.settings.theme === "light" ? "selected" : "") + '>روشن</option></select></div>' +
    '<div class="switch"><span>زبان رابط</span><select id="lang" style="width:auto"><option value="fa" ' + (P.settings.lang === "fa" ? "selected" : "") + '>فارسی</option><option value="en" ' + (P.settings.lang === "en" ? "selected" : "") + '>English</option></select></div>' +
    '<div class="switch"><span>نمایش ترجمه در گفتگوها</span><select id="showfa" style="width:auto"><option value="1" ' + (P.settings.showFa ? "selected" : "") + '>بله</option><option value="0" ' + (!P.settings.showFa ? "selected" : "") + '>خیر</option></select></div>' +
    '<div class="small muted" style="margin-top:8px">وضعیت صدا: ' + esc(ttsText) + '</div>' +
    '<div class="row" style="margin-top:8px">' + sayBtn("Hello! This is a sound test.", false, "🔊 آزمایش صدا") + sayBtn("Hello! This is a sound test.", true, "🐢 آزمایش آهسته") + (Audio.nativeAvailable() ? '<button class="btn ghost" data-act="tts-settings">تنظیمات گفتار گوشی</button>' : "") + '</div>' +
    '<p class="small muted">با انتخاب English، منوها، دکمه‌ها و عنوان‌های اصلی انگلیسی و جهت صفحه چپ‌به‌راست می‌شود. متن درس‌ها و معنی‌ها برای یادگیری دوزبانه فارسی می‌مانند.</p></div>' +
    '<div class="card"><h3>تعیین سطح</h3><p class="small muted">می‌توانی آزمون تعیین سطح را دوباره بدهی. پیشرفت درس‌ها پاک نمی‌شود.</p><button class="btn" data-act="placement-again">آزمون تعیین سطح مجدد</button></div>' +
    (window.LinguaAudioSettingsHtml ? window.LinguaAudioSettingsHtml() : "") +
    (window.LinguaPhase3SettingsHtml ? window.LinguaPhase3SettingsHtml() : "") +
    (window.LinguaMotivation && window.LinguaMotivation.settingsHtml ? window.LinguaMotivation.settingsHtml() : "") +
    (window.LinguaP4SettingsHtml ? window.LinguaP4SettingsHtml() : "") +
    '<div class="card"><h3>پشتیبان‌گیری و خروجی</h3>' +
    '<p class="small muted">فایل پشتیبان شامل هر دو پروفایل است. آن را در جای امن نگه دار تا اگر برنامه پاک شد، پیشرفتت را برگردانی. پیشرفت داستان دنباله‌دار، خودارزیابی قبل و بعد شنیداری و تنظیمات جشن هم داخل فایل پشتیبان ذخیره می‌شوند.</p>' +
    '<p class="backup-voice-note" id="backup-voice-note" role="note">🎙️ ضبط‌های ماهانهٔ صدا فقط روی همین گوشی ذخیره می‌شوند و داخل فایل پشتیبان نیستند.</p>' +
    '<div class="row"><button class="btn pri" data-act="backup">💾 گرفتن پشتیبان</button><button class="btn" data-act="restore">📂 بازیابی از فایل</button></div>' +
    '<div class="row" style="margin-top:8px"><button class="btn" data-act="export">📄 خروجی گزارش یادگیری این پروفایل</button></div>' +
    '<input type="file" id="restore-file" accept=".json,application/json,text/plain" style="display:none"></div>' +
    '<div class="card"><h3>درباره</h3><p class="small muted">LINGUA AI نسخهٔ ' + esc(window.LinguaNative && window.LinguaNative.version ? window.LinguaNative.version() : APP_VERSION) + ' — هستهٔ آموزشی. همهٔ درس‌ها آفلاین هستند و اطلاعات فقط روی همین دستگاه ذخیره می‌شود.</p></div>' +
    navBar("settings"));
}
function downloadText(name, mime, text) {
  if (window.LinguaNative && window.LinguaNative.saveBegin) {
    window.LinguaNative.saveBegin();
    for (let i = 0; i < text.length; i += 60000) window.LinguaNative.saveChunk(text.slice(i, i + 60000));
    window.LinguaNative.saveCommit(name, mime, false);
    return;
  }
  const blob = new Blob([text], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast("فایل دانلود شد: " + name);
}
async function makeBackup() {
  await save();
  const data = { app: "lingua-ai", kind: "backup", version: 2, created: new Date().toISOString(), meta: META, profiles: {}, settings: {} };
  for (const d of PROFILE_DEFS) data.profiles[d.id] = (await kvGet("profile:" + d.id)) || null;
  data.settings.focus = (await kvGet("settings:focus")) || null;
  const online = (await kvGet("settings:online")) || null;
  if (online && typeof online === "object") {
    const safe = Object.assign({}, online);
    delete safe.code;
    data.settings.online = safe;
  } else data.settings.online = online;
  const aef = {};
  const listenPos = {};
  const dailyPlan = {};
  const motivation = {};
  const smart = {};
  const tattooShop = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("lingua_aef_progress_v1:")) {
        const raw = localStorage.getItem(k);
        if (raw) { try { aef[k] = JSON.parse(raw); } catch (e) {} }
      } else if (k && k.startsWith("lingua_listen_pos_v1:")) {
        const raw = localStorage.getItem(k);
        if (raw) { try { listenPos[k] = JSON.parse(raw); } catch (e) {} }
      } else if (k && k.startsWith("lingua_daily_plan_v1:")) {
        const raw = localStorage.getItem(k);
        if (raw) { try { dailyPlan[k] = JSON.parse(raw); } catch (e) {} }
      } else if (k && (k === "lingua_motivation_v1" || k.startsWith("lingua_motivation_v1:"))) {
        const raw = localStorage.getItem(k);
        if (raw) { try { motivation[k] = JSON.parse(raw); } catch (e) {} }
      } else if (k && k.startsWith("lingua_smart_v1:")) {
        const raw = localStorage.getItem(k);
        if (raw) { try { smart[k] = JSON.parse(raw); } catch (e) {} }
      } else if (k && k.startsWith("lingua_tattoo_shop_v1:")) {
        const raw = localStorage.getItem(k);
        if (raw) { try { tattooShop[k] = JSON.parse(raw); } catch (e) {} }
      }
    }
  } catch (e) {}
  data.aef = aef;
  data.listenPos = listenPos;
  data.dailyPlan = dailyPlan;
  data.motivation = motivation;
  data.smart = smart;
  data.tattooShop = tattooShop;
  downloadText("lingua-ai-backup-" + todayKey() + ".json", "application/json", JSON.stringify(data));
}
async function restoreFromText(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { toast("فایل خوانده نشد. فایل پشتیبان معتبر نیست."); return; }
  if (!data || data.app !== "lingua-ai" || data.kind !== "backup" || !data.profiles) { toast("این فایل، پشتیبان LINGUA AI نیست."); return; }
  if (!confirm("بازیابی، پیشرفت فعلی هر دو پروفایل را با محتوای فایل جایگزین می‌کند. ادامه می‌دهی؟")) return;
  if (data.meta && data.meta.profiles) { META = data.meta; await saveMeta(); }
  for (const d of PROFILE_DEFS) { if (data.profiles[d.id]) await kvSet("profile:" + d.id, data.profiles[d.id]); }
  if (data.settings && data.settings.focus) await kvSet("settings:focus", data.settings.focus);
  if (data.settings && data.settings.online) {
    const incoming = Object.assign({}, data.settings.online);
    delete incoming.code;
    const current = (await kvGet("settings:online")) || {};
    if (current && current.code) incoming.code = current.code;
    await kvSet("settings:online", incoming);
  }
  if (data.aef && typeof data.aef === "object") {
    try {
      for (const k in data.aef) {
        if (Object.prototype.hasOwnProperty.call(data.aef, k) && k.startsWith("lingua_aef_progress_v1:") && data.aef[k] && typeof data.aef[k] === "object") {
          localStorage.setItem(k, JSON.stringify(data.aef[k]));
        }
      }
    } catch (e) {}
  }
  if (data.listenPos && typeof data.listenPos === "object") {
    try {
      for (const k in data.listenPos) {
        if (Object.prototype.hasOwnProperty.call(data.listenPos, k) && k.startsWith("lingua_listen_pos_v1:") && data.listenPos[k] && typeof data.listenPos[k] === "object") {
          localStorage.setItem(k, JSON.stringify(data.listenPos[k]));
        }
      }
    } catch (e) {}
  }
  if (data.dailyPlan && typeof data.dailyPlan === "object") {
    try {
      for (const k in data.dailyPlan) {
        if (Object.prototype.hasOwnProperty.call(data.dailyPlan, k) && k.startsWith("lingua_daily_plan_v1:") && data.dailyPlan[k] && typeof data.dailyPlan[k] === "object") {
          localStorage.setItem(k, JSON.stringify(data.dailyPlan[k]));
        }
      }
    } catch (e) {}
  }
  if (data.motivation && typeof data.motivation === "object") {
    try {
      for (const k in data.motivation) {
        if (Object.prototype.hasOwnProperty.call(data.motivation, k) && (k === "lingua_motivation_v1" || k.startsWith("lingua_motivation_v1:")) && data.motivation[k] && typeof data.motivation[k] === "object") {
          localStorage.setItem(k, JSON.stringify(data.motivation[k]));
        }
      }
    } catch (e) {}
  }
  if (data.smart && typeof data.smart === "object") {
    try {
      for (const k in data.smart) {
        if (Object.prototype.hasOwnProperty.call(data.smart, k) && k.startsWith("lingua_smart_v1:") && data.smart[k] && typeof data.smart[k] === "object") {
          localStorage.setItem(k, JSON.stringify(data.smart[k]));
        }
      }
      if (window.LinguaSmart && typeof window.LinguaSmart.repairAllProfiles === "function") {
        window.LinguaSmart.repairAllProfiles();
      }
    } catch (e) {}
  }
  if (data.tattooShop && typeof data.tattooShop === "object") {
    try {
      for (const k in data.tattooShop) {
        if (Object.prototype.hasOwnProperty.call(data.tattooShop, k) && k.startsWith("lingua_tattoo_shop_v1:") && data.tattooShop[k] && typeof data.tattooShop[k] === "object") {
          localStorage.setItem(k, JSON.stringify(data.tattooShop[k]));
        }
      }
    } catch (e) {}
  }
  // 3.5.1: forget in-memory Listen-only state (profileId, sourceKey, playedTurns...) and stop playback,
  // so it cannot overwrite the position that was just restored from the backup.
  try { if (typeof window.LinguaListenReset === "function") window.LinguaListenReset(); else if (window.LinguaListenStop) window.LinguaListenStop(); } catch (e) {}
  if (window.LinguaP4ReloadFocus) await window.LinguaP4ReloadFocus();
  P = null;
  toast("بازیابی انجام شد.");
  go("profiles");
}
function csvCell(x) { const s = String(x == null ? "" : x); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
async function exportReport() {
  const conf = confirmedLevel();
  const lines = [];
  lines.push("گزارش یادگیری LINGUA AI");
  lines.push("پروفایل: " + META.profiles[P.id].name);
  lines.push("تاریخ: " + new Date().toLocaleDateString("fa-IR"));
  lines.push("سطح تأییدشده: " + (conf ? conf.code : "هنوز تأیید نشده"));
  lines.push("نتیجهٔ تعیین سطح: " + (P.placement ? levelById(P.placement.estimate).code : "-"));
  lines.push("");
  lines.push("سطح,پیشرفت دوره (درصد),بهترین نمره آزمون پایان سطح,قبول");
  LEVELS.forEach(L => { const ex = P.exams[L.id]; lines.push([L.code, Math.round(levelCourseProgress(L)), ex ? Math.round(ex.best) : "-", ex ? (ex.passed ? "بله" : "خیر") : "-"].map(csvCell).join(",")); });
  lines.push("");
  lines.push("تسلط به تفکیک مهارت:");
  const sk = masteryBySkill();
  Object.keys(sk).forEach(k => lines.push(csvCell(k + ": " + Math.round(sk[k].pct) + "% (" + sk[k].t + " پاسخ)")));
  lines.push("");
  lines.push("واژه‌های در حال یادگیری: " + Object.keys(P.srs).length + " | تثبیت‌شده: " + srsLearnedCount());
  lines.push("");
  lines.push("واژه,معنی,سطح,تکرار موفق,فاصله (روز),مرور بعدی");
  Object.keys(P.srs).forEach(id => { const v = VBY[id], c = P.srs[id]; if (v) lines.push([v.word, v.fa, v.level, c.reps, c.interval, new Date(c.due).toLocaleDateString("fa-IR")].map(csvCell).join(",")); });
  downloadText("lingua-ai-report-" + P.id + "-" + todayKey() + ".csv", "text/csv", "\ufeff" + lines.join("\n"));
}

/* ---------------- events ---------------- */
document.addEventListener("click", async (e) => {
  if (window.LinguaPhase3Click && await window.LinguaPhase3Click(e)) return;
  const say = e.target.closest("[data-say]");
  if (say) { e.stopPropagation(); Audio.speak(say.getAttribute("data-say"), say.getAttribute("data-slow") === "1", null, say.getAttribute("data-accent")); return; }
  const pc = e.target.closest("[data-profile]");
  if (pc) return chooseProfile(pc.getAttribute("data-profile"));
  const g = e.target.closest("[data-go]");
  if (g) {
    const to = g.getAttribute("data-go");
    if (to.startsWith("level:")) return go("level", { level: to.split(":")[1] });
    if (to === "placement") { startPlacement(); return go("placement"); }
    if (to === "profiles") { P = null; S = null; }
    if (to === "review") S = null;
    return go(to);
  }
  const lv = e.target.closest("[data-level]");
  if (lv) return go("level", { level: lv.getAttribute("data-level") });
  const ls = e.target.closest("[data-lesson]");
  if (ls) return startLesson(ls.getAttribute("data-lesson"));
  const qz = e.target.closest("[data-quiz]");
  if (qz) return startQuiz(qz.getAttribute("data-quiz"));
  const ex = e.target.closest("[data-exam]");
  if (ex) return startExam(ex.getAttribute("data-exam"));
  const wd = e.target.closest("[data-word]");
  if (wd) return go("word", { id: wd.getAttribute("data-word") });

  const ch = e.target.closest("[data-choice]");
  if (ch && S && !S.state.checked) { S.state.choice = +ch.getAttribute("data-choice"); return rerenderSession(); }
  const pk = e.target.closest("[data-pick]");
  if (pk && S && !S.state.checked) { const b = S.state.bank[+pk.getAttribute("data-pick")]; b.used = true; S.state.picked.push(b); return rerenderSession(); }
  const up = e.target.closest("[data-unpick]");
  if (up && S && !S.state.checked) { const b = S.state.picked.splice(+up.getAttribute("data-unpick"), 1)[0]; b.used = false; return rerenderSession(); }
  const ml = e.target.closest("[data-mleft]");
  if (ml && S) { S.state.sel = +ml.getAttribute("data-mleft"); return rerenderSession(); }
  const mr = e.target.closest("[data-mright]");
  if (mr && S && S.state.sel != null) {
    const k = S.state.sel, r = mr.getAttribute("data-mright");
    const q = currentQuestion();
    if (q.pairs[k].en === r) S.state.matched[k] = r; else { S.state.wrongCount++; toast("این جفت درست نیست."); }
    S.state.sel = null; return rerenderSession();
  }
  const gr = e.target.closest("[data-grade]");
  if (gr) return gradeReview(+gr.getAttribute("data-grade"));

  const act = e.target.closest("[data-act]");
  if (!act) return;
  const a = act.getAttribute("data-act");
  if (a === "start-zero") { P.placement = { estimate: "pre-a1", at: Date.now(), skipped: true }; P.startLevel = "pre-a1"; P.placementPromptDismissed = true; await save(); return go("home"); }
  if (a === "placement-skip") {
    if (!S || S.type !== "placement") return;
    S.results.push({ ok: false, li: S.li, skipped: true });
    S.qi++; S.state = {}; return screenPlacement();
  }
  if (a === "placement-start-level") {
    const est = P.startLevel || (P.placement && P.placement.estimate) || "pre-a1";
    P.startLevel = est;
    await save();
    return go("level", { level: est });
  }
  if (a === "next-step") return sessionNext();
  if (a === "check-q") return doCheck();
  if (a === "check-write") { const ta = document.getElementById("wt"); S.state.text = ta ? ta.value : ""; if (!S.state.text.trim()) { toast("اول متن را بنویس."); return; } S.state.checked = true; return rerenderSession(); }
  if (a === "play-dialogue") { const st = S.steps[S.i]; return Audio.speak(st.lines.map(l => l.en).join(" "), false); }
  if (a === "toggle-fa") { P.settings.showFa = !P.settings.showFa; await save(); return screenLesson(); }
  if (a === "exam-begin") { S.phase = "run"; return screenExam(); }
  if (a === "review-start") return startReview();
  if (a === "reveal") { const ci = document.getElementById("cloze-ans"); S.typed = ci ? ci.value : ""; S.revealed = true; return reviewCard(); }
  if (a === "add-srs") { srsAdd([act.getAttribute("data-id")]); await save(); toast("به مرور اضافه شد."); return screenWord(act.getAttribute("data-id")); }
  if (a === "placement-again") { view = { name: "placement-intro" }; return screenPlacementIntro(); }
  if (a === "save-name") { const v = document.getElementById("pname").value.trim(); if (v) { META.profiles[P.id].name = v.slice(0, 30); await saveMeta(); toast("نام ذخیره شد."); } return screenSettings(); }
  if (a === "set-pin") {
    const v = prompt("رمز جدید (۴ تا ۸ رقم). برای حذف رمز خالی بگذار:");
    if (v == null) return;
    if (v === "") { META.profiles[P.id].pinHash = null; await saveMeta(); toast("رمز حذف شد."); }
    else if (/^[0-9]{4,8}$/.test(v)) { META.profiles[P.id].pinHash = await hash(v); await saveMeta(); toast("رمز ذخیره شد."); }
    else toast("رمز باید ۴ تا ۸ رقم باشد.");
    return screenSettings();
  }
  if (a === "tts-settings") { if (window.LinguaNative.openTtsSettings) window.LinguaNative.openTtsSettings(); return; }
  if (a === "backup") return makeBackup();
  if (a === "export") return exportReport();
  if (a === "restore") { document.getElementById("restore-file").click(); return; }
});
document.addEventListener("change", async (e) => {
  const el = e.target;
  if (window.LinguaPhase3Change && await window.LinguaPhase3Change(e)) return;
  if (el.id === "accent") { P.settings.accent = el.value; await save(); }
  if (el.id === "theme") { P.settings.theme = el.value; await save(); applyTheme(); }
  if (el.id === "lang") { P.settings.lang = el.value; await save(); applyTheme(); screenSettings(); }
  if (el.id === "showfa") { P.settings.showFa = el.value === "1"; await save(); }
  if (el.id === "vlevel") { vocabFilter.level = el.value; screenVocab(); }
  if (el.id === "restore-file" && el.files && el.files[0]) { const txt = await el.files[0].text(); restoreFromText(txt); }
});
let searchTimer = null;
document.addEventListener("input", (e) => {
  if (e.target.id === "vq") { vocabFilter.q = e.target.value; clearTimeout(searchTimer); searchTimer = setTimeout(() => { screenVocab(); const i = document.getElementById("vq"); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); }
});

function currentQuestion() {
  if (!S) return null;
  if (S.type === "lesson") return S.steps[S.i];
  if (S.type === "quiz") return S.qs[S.i];
  if (S.type === "exam") return S.i < S.qs.length ? S.qs[S.i] : S.ns.qs[S.i - S.qs.length];
  if (S.type === "placement") return S.bandQs[S.qi];
  return null;
}
function rerenderSession() {
  if (!S) return;
  if (S.type === "lesson") return screenLesson();
  if (S.type === "quiz") return screenQuiz();
  if (S.type === "exam") return screenExam();
  if (S.type === "placement") return screenPlacement();
}
function doCheck() {
  const q = currentQuestion(); if (!q) return;
  const ok = checkQuestion(q);
  if (ok === null) return;
  if (!ok && S.type !== "placement" && window.LinguaSmart) {
    const rightTxt = correctAnswerText(q);
    if (rightTxt) window.LinguaSmart.ingestMistake({ en: rightTxt, fa: q.explain || q.prompt || "", source: S.type, sourceId: S.type === "lesson" ? S.f.lesson.id : "", sourceLabel: S.type === "lesson" ? S.f.lesson.titleFa : "آزمون" });
  }
  if (S.type !== "placement" && window.LinguaWC) {
    const src = S.type === "lesson" ? "lesson" : S.type === "quiz" ? "quiz" : "exam";
    const lv = S.type === "lesson" ? S.f.level.id : S.L.id;
    window.LinguaWC.onAnswer(ok, { kind: q.t, prompt: q.prompt, options: q.options, answer: q.answer, answers: q.answers, words: q.words, answerText: q.answerText, pairs: q.pairs, audio: q.audio, right: correctAnswerText(q), explain: q.explain, ctx: S.type === "exam" && S.i >= S.qs.length ? S.ns.en : "" }, { src, level: lv, lessonId: S.type === "lesson" ? S.f.lesson.id : "" });
  }
  rerenderSession();
}
async function sessionNext() {
  if (!S) return;
  if (S.type === "lesson") return lessonNext();
  const q = currentQuestion();
  const ok = !!S.state.ok;
  if (S.type === "quiz") {
    if (ok) S.correct++;
    recordAttempt(q.skill, ok, S.stage.id + ":" + S.i, S.stage.titleFa + " — " + q.prompt);
    S.i++; S.state = {}; await save(); return screenQuiz();
  }
  if (S.type === "exam") {
    const ns = S.i >= S.qs.length;
    S.results.push({ ok, skill: q.skill || "نوشتار", ns });
    recordAttempt(q.skill || "نوشتار", ok, null);
    S.i++; S.state = {}; await save(); return screenExam();
  }
  if (S.type === "placement") {
    S.results.push({ ok, li: S.li });
    S.qi++; S.state = {}; return screenPlacement();
  }
}

window.linguaBack = function () {
  const cel = document.querySelector(".celebrate"); if (cel) { cel.remove(); return "stay"; }
  const badge = document.querySelector(".badge-pop"); if (badge) { badge.remove(); return "stay"; }
  if (window.LinguaSpeaking && window.LinguaSpeaking.handleBack && window.LinguaSpeaking.handleBack()) return "stay";
  if (view.name === "profiles") return "exit";
  if (window.LinguaTattooBack && window.LinguaTattooBack()) return "stay";
  if (window.LinguaSmartBack && window.LinguaSmartBack()) return "stay";
  if (window.LinguaMotivationBack && window.LinguaMotivationBack()) return "stay";
  if (window.LinguaAefBack && window.LinguaAefBack()) return "stay";
  if (window.LinguaPhase3Back && window.LinguaPhase3Back()) return "stay";
  if (window.LinguaPhase4Back && window.LinguaPhase4Back()) return "stay";
  if (view.name === "home") { P = null; go("profiles"); return "stay"; }
  if (view.name === "lesson" || view.name === "quiz" || view.name === "exam") { const lid = S && (S.f ? S.f.level.id : S.L && S.L.id); S = null; if (lid) go("level", { level: lid }); else go("path"); return "stay"; }
  go("home"); return "stay";
};

window.LinguaCore = {
  VERSION: APP_VERSION,
  get P() { return P; }, get META() { return META; }, get S() { return S; }, get view() { return view; },
  save, go, route, render, topBar, navBar, toast, esc, faNum, pct, en, audioBtns, sayBtn, shuffle, levelById, levelIndex,
  currentPathLevel, confirmedLevel, Audio, LEVELS, VOCAB, VBY, C, normEn, todayKey, kvGet, kvSet, downloadText, celebrate, applyTheme,
  streak, masteryBySkill, masteryOverall, levelCourseProgress, srsDue, srsLearnedCount, nextLesson, recordAttempt, examPassed, levelUnlocked,
  cardWord, clozeOf, srsReview, startReview, FSRS, normAny, sentencesOf: sentences,
  stagePassed, placementBannerHtml, placementModalHtml, startLesson, startQuiz, startExam, Scroll: LinguaScroll, VoiceInput: LinguaVoiceInput
};

/* boot */
(async function boot() {
  try { await loadMeta(); applyTheme(); await go("profiles"); }
  catch (err) { render('<div class="card"><h2>خطا در بارگذاری</h2><p class="small">' + esc(err && err.message || err) + '</p></div>'); }
})();
})();
