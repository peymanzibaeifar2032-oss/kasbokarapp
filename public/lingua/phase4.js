/* LINGUA AI — Phase 4: themes, i18n, dashboard, daily plan, parent view, rewards, focus studio, teen zone */
(function () {
"use strict";
const K = window.LinguaCore;
const esc = K.esc, faNum = K.faNum, toast = K.toast;
const DAYMS = 86400000;

/* ================= profile state ================= */
function P4(p) {
  p = p || K.P;
  if (!p) return null;
  if (!p.p4) p.p4 = {};
  const s = p.p4;
  if (s.xp == null) s.xp = 0;
  if (!s.xpLog) s.xpLog = [];
  if (!s.badges) s.badges = {};
  if (!s.study) s.study = {};
  if (!s.days) s.days = {};
  if (!s.daily) s.daily = {};
  if (!s.weekly) s.weekly = {};
  if (!s.plan) s.plan = { minutes: 20 };
  if (!s.counts) s.counts = { pron: 0, pronGood: 0, tutorFix: 0, tutorDone: 0, listenQuiz: 0, games: 0, stories: 0, srs: 0 };
  if (!s.teenTheme) s.teenTheme = "candy";
  if (!s.activity) s.activity = [];
  return s;
}
function dayKey(d) { return K.todayKey(d); }
function dayRec(s, key) { key = key || dayKey(); if (!s.days[key]) s.days[key] = { lessons: 0, quizzes: 0, exams: 0, srs: 0, pron: 0, tutor: 0, games: 0, stories: 0, listen: 0, xp: 0 }; return s.days[key]; }
function logActivity(s, text) { s.activity.unshift({ at: Date.now(), text }); s.activity = s.activity.slice(0, 30); }
function isEn() { return !!(K.P && K.P.settings.lang === "en"); }
function num(x) { return isEn() ? String(x) : faNum(x); }
function pc(n) { return isEn() ? Math.round(n) + "%" : K.pct(n); }

/* ================= study time tracking ================= */
let lastActivity = Date.now(), lastTick = Date.now(), unsavedSec = 0;
["click", "keydown", "touchstart", "scroll"].forEach(ev => document.addEventListener(ev, () => { lastActivity = Date.now(); }, { passive: true }));
setInterval(() => {
  const now = Date.now();
  const dt = (now - lastTick) / 1000; lastTick = now;
  if (!K.P || document.hidden || dt <= 0 || dt > 60) return;
  if (now - lastActivity > 120000) return; // idle: not counted
  const s = P4(); const k = dayKey();
  s.study[k] = (s.study[k] || 0) + dt;
  unsavedSec += dt;
  if (unsavedSec >= 30) { unsavedSec = 0; K.save(); }
}, 10000);
document.addEventListener("visibilitychange", () => { if (document.hidden && K.P) K.save(); });
function studyMinutes(s, key) { return Math.floor((s.study[key] || 0) / 60); }
function weekDays() { const out = []; for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * DAYMS); out.push(d); } return out; }
function activeDay(s, key) { const d = s.days[key]; return !!((d && (d.lessons + d.quizzes + d.exams + d.srs + d.pron + d.tutor + d.games + d.stories + d.listen) > 0) || (s.study[key] || 0) >= 60); }
function studyStreak(s) {
  let n = 0; const d = new Date();
  const frozen = (K.P && K.P.p4 === s && K.P.wc && K.P.wc.freeze && K.P.wc.freeze.used) || {};
  if (!activeDay(s, dayKey(d))) d.setDate(d.getDate() - 1);
  while (activeDay(s, dayKey(d)) || frozen[dayKey(d)]) { if (activeDay(s, dayKey(d))) n++; d.setDate(d.getDate() - 1); }
  return n;
}

/* ================= XP, badges, missions ================= */
const XP = { lesson: 20, lessonRepeat: 5, quiz: 30, exam: 100, srs: 2, pron: 3, pronGood: 5, tutorFix: 5, tutorDone: 15, listenQuiz: 2, game: 10, story: 15 };
function addXp(amount, reason) {
  const s = P4(); if (!amount) return;
  s.xp += amount; dayRec(s).xp += amount;
  s.xpLog.unshift({ at: Date.now(), amount, reason }); s.xpLog = s.xpLog.slice(0, 50);
  if (!dnd()) showXp(amount);
}
function levelFromXp(xp) { return Math.floor(Math.sqrt(xp / 50)) + 1; }
function showXp(amount) {
  const el = document.createElement("div");
  el.className = "xp-pop"; el.textContent = "+" + num(amount) + " XP";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}
function masteredWords(p) { return Object.keys(p.srs).filter(id => K.VBY[id] && p.srs[id].reps >= 2 && p.srs[id].interval >= 6).length; }
function soundsMastered(p) { const snd = (p.pron && p.pron.sounds) || {}; return Object.keys(snd).filter(k => snd[k].quizTotal >= 4 && snd[k].quizOk / snd[k].quizTotal >= 0.8).length; }
function stagesPassedCount(p) { let n = 0; K.LEVELS.forEach(L => L.stages.forEach(st => { if (st.lessons.every(l => p.lessons[l.id] && p.lessons[l.id].done) && p.quizzes[st.id] && p.quizzes[st.id].passed) n++; })); return n; }
function levelsPassedCount(p) { return K.LEVELS.filter(L => p.exams[L.id] && p.exams[L.id].passed).length; }
function fixedErrors(p) { return Object.values(p.errors || {}).reduce((a, e) => a + (e.fixed || 0), 0); }
const BADGES = [
  { id: "first-lesson", icon: "🎬", fa: "اولین درس", en: "First lesson", descFa: "اولین درس را تمام کن.", descEn: "Finish your first lesson.", val: p => Object.values(p.lessons).filter(l => l.done).length, goal: 1 },
  { id: "first-sound", icon: "👂", fa: "اولین صدای مسلط", en: "First sound mastered", descFa: "در آزمون شنیداری یک صدای سخت حداقل ۸۰٪ بگیر.", descEn: "Score at least 80% in a difficult-sound listening quiz.", val: p => soundsMastered(p), goal: 1 },
  { id: "words-50", icon: "📗", fa: "۵۰ واژهٔ تثبیت‌شده", en: "50 words mastered", descFa: "۵۰ واژه را در مرور فاصله‌دار تثبیت کن.", descEn: "Master 50 words in spaced review.", val: p => masteredWords(p), goal: 50 },
  { id: "words-100", icon: "📚", fa: "۱۰۰ واژهٔ تثبیت‌شده", en: "100 words mastered", descFa: "۱۰۰ واژه را تثبیت کن.", descEn: "Master 100 words.", val: p => masteredWords(p), goal: 100 },
  { id: "stage-1", icon: "🧩", fa: "اولین مرحله", en: "First stage", descFa: "یک مرحله را با قبولی در آزمون مرحله تمام کن.", descEn: "Complete a stage by passing its quiz.", val: p => stagesPassedCount(p), goal: 1 },
  { id: "stage-10", icon: "🏗️", fa: "۱۰ مرحله", en: "10 stages", descFa: "۱۰ مرحله را تمام کن.", descEn: "Complete 10 stages.", val: p => stagesPassedCount(p), goal: 10 },
  { id: "level-1", icon: "🏅", fa: "اولین ارتقای سطح", en: "First level promotion", descFa: "در آزمون پایان یک سطح قبول شو.", descEn: "Pass an end-of-level exam.", val: p => levelsPassedCount(p), goal: 1 },
  { id: "level-c2", icon: "👑", fa: "تسلط C2", en: "C2 mastery", descFa: "در آزمون پایان سطح C2 قبول شو.", descEn: "Pass the C2 end-of-level exam.", val: p => (p.exams.c2 && p.exams.c2.passed ? 1 : 0), goal: 1 },
  { id: "streak-3", icon: "🔥", fa: "۳ روز پیاپی", en: "3-day streak", descFa: "۳ روز پشت سر هم مطالعهٔ واقعی داشته باش.", descEn: "Study on 3 days in a row.", val: (p, s) => studyStreak(s), goal: 3 },
  { id: "streak-7", icon: "🌟", fa: "۷ روز پیاپی", en: "7-day streak", descFa: "۷ روز پشت سر هم مطالعهٔ واقعی داشته باش.", descEn: "Study on 7 days in a row.", val: (p, s) => studyStreak(s), goal: 7 },
  { id: "error-fix", icon: "🛠️", fa: "اصلاح خطا", en: "Error fixer", descFa: "یک خطای دفترچه را درست تکرار کن.", descEn: "Correctly repeat a notebook error.", val: p => fixedErrors(p), goal: 1 },
  { id: "error-fix-10", icon: "🧹", fa: "۱۰ اصلاح خطا", en: "10 error fixes", descFa: "۱۰ بار خطاهای دفترچه را اصلاح کن.", descEn: "Fix notebook errors 10 times.", val: p => fixedErrors(p), goal: 10 },
  { id: "pron-20", icon: "🎙️", fa: "۲۰ تمرین تلفظ", en: "20 pronunciation checks", descFa: "۲۰ بار گفتارت را بررسی کن.", descEn: "Check your speech 20 times.", val: (p, s) => s.counts.pron, goal: 20 },
  { id: "tutor-5", icon: "🧑‍🏫", fa: "۵ گفتگو با معلم", en: "5 tutor conversations", descFa: "۵ گفتگو را با معلم تمام کن.", descEn: "Finish 5 conversations with the tutor.", val: (p, s) => s.counts.tutorDone, goal: 5 },
  { id: "game-5", icon: "🎮", fa: "۵ بازی آموزشی", en: "5 learning games", descFa: "۵ بازی آموزشی را تمام کن.", descEn: "Finish 5 learning games.", val: (p, s) => s.counts.games, goal: 5 },
  { id: "story-4", icon: "📖", fa: "۴ داستان تعاملی", en: "4 interactive stories", descFa: "هر ۴ داستان تعاملی را تمام کن.", descEn: "Finish all 4 interactive stories.", val: (p, s) => (s.storiesDone || []).length, goal: 4 }
];
function checkBadges() {
  const p = K.P, s = P4(); const fresh = [];
  BADGES.forEach(b => { if (!s.badges[b.id] && b.val(p, s) >= b.goal) { s.badges[b.id] = Date.now(); fresh.push(b); } });
  return fresh;
}
function badgeCount(p) { return Object.keys((p.p4 && p.p4.badges) || {}).length; }

function dailyMissions(s) {
  const d = dayRec(s);
  const mins = studyMinutes(s, dayKey());
  return [
    { id: "d-lesson", fa: "یک درس را تمام کن", en: "Finish one lesson", cur: d.lessons, goal: 1, xp: 10 },
    { id: "d-srs", fa: "۵ مرور واژه انجام بده", en: "Do 5 word reviews", cur: d.srs, goal: 5, xp: 10 },
    { id: "d-pron", fa: "۳ تمرین تلفظ یا شنیداری انجام بده", en: "Do 3 pronunciation or listening drills", cur: d.pron, goal: 3, xp: 10 },
    { id: "d-min", fa: "۱۰ دقیقه مطالعهٔ واقعی", en: "10 minutes of real study", cur: mins, goal: 10, xp: 10 }
  ];
}
function weekKey() { const d = new Date(); const day = (d.getDay() + 1) % 7; const start = new Date(d.getTime() - day * DAYMS); return dayKey(start); } // week starts Saturday
function weekSum(s, field) { const start = weekKey(); let n = 0; Object.keys(s.days).forEach(k => { if (k >= start) n += s.days[k][field] || 0; }); return n; }
function weekActiveDays(s) { const start = weekKey(); const keys = new Set(Object.keys(s.days).concat(Object.keys(s.study))); let n = 0; keys.forEach(k => { if (k >= start && activeDay(s, k)) n++; }); return n; }
function weeklyMissions(s) {
  return [
    { id: "w-lessons", fa: "۵ درس در این هفته", en: "5 lessons this week", cur: weekSum(s, "lessons"), goal: 5, xp: 40 },
    { id: "w-srs", fa: "۳۰ مرور واژه در این هفته", en: "30 word reviews this week", cur: weekSum(s, "srs"), goal: 30, xp: 40 },
    { id: "w-days", fa: "۴ روز فعال در این هفته", en: "4 active days this week", cur: weekActiveDays(s), goal: 4, xp: 50 },
    { id: "w-tutor", fa: "۲ گفتگو با معلم در این هفته", en: "2 tutor conversations this week", cur: weekSum(s, "tutor"), goal: 2, xp: 30 }
  ];
}
function claimedMap(s, kind) { const key = kind === "daily" ? dayKey() : weekKey(); if (!s[kind][key]) s[kind][key] = {}; return s[kind][key]; }

/* ================= event hook from learning actions ================= */
const pendingBadges = [];
window.LinguaP4 = {
  levelUp: true,
  event(kind, d) {
    if (!K.P) return;
    const s = P4(); const dr = dayRec(s);
    d = d || {};
    if (kind === "lesson") { dr.lessons++; addXp(d.first ? XP.lesson : XP.lessonRepeat, "lesson"); logActivity(s, "درس تمام شد"); if (d.first) smallCelebration(); }
    else if (kind === "quiz") { if (d.passed) { dr.quizzes++; addXp(d.first ? XP.quiz : 5, "quiz"); } if (d.first) smallCelebration(); logActivity(s, "آزمون مرحله" + (d.passed ? " (قبول)" : "")); }
    else if (kind === "exam") {
      if (d.passed) { dr.exams++; addXp(d.first ? XP.exam : 10, "exam"); }
      logActivity(s, "آزمون پایان سطح " + (d.code || ""));
      if (d.passed && d.first) levelUpCelebration(d.code);
    }
    else if (kind === "srs") { dr.srs++; s.counts.srs++; addXp(XP.srs, "srs"); }
    else if (kind === "pron") { dr.pron++; s.counts.pron++; const good = d.total && d.matched / d.total >= 0.8; if (good) s.counts.pronGood++; addXp(good ? XP.pronGood : XP.pron, "pron"); }
    else if (kind === "listenQuiz") { dr.pron++; s.counts.listenQuiz++; if (d.ok) addXp(XP.listenQuiz, "listenQuiz"); }
    else if (kind === "tutorFix") { s.counts.tutorFix++; addXp(XP.tutorFix, "tutorFix"); }
    else if (kind === "tutorDone") { dr.tutor++; s.counts.tutorDone++; addXp(XP.tutorDone, "tutorDone"); logActivity(s, "گفتگو با معلم تمام شد"); }
    else if (kind === "game") { dr.games++; s.counts.games++; addXp(XP.game, "game"); logActivity(s, "بازی آموزشی"); }
    else if (kind === "story") { dr.stories++; s.counts.stories++; if (!s.storiesDone) s.storiesDone = []; if (!s.storiesDone.includes(d.id)) s.storiesDone.push(d.id); addXp(XP.story, "story"); logActivity(s, "داستان تعاملی"); }
    const fresh = checkBadges();
    if (fresh.length) { fresh.forEach(b => pendingBadges.push(b)); if (!dnd()) setTimeout(showNextBadge, 900); }
    K.save();
  }
};
function dnd() { const f = focusSettings(); return !!f.dnd; }

/* ================= celebrations (WebAudio chimes) ================= */
let actx = null;
function audioCtx() {
  if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; actx = new AC(); }
  if (actx.state === "suspended") actx.resume().catch(() => {});
  return actx;
}
function tone(freq, start, dur, gain, type) {
  const c = audioCtx(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || "sine"; o.frequency.value = freq;
  const t0 = c.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain || 0.2, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function chimeSmall() { if (dnd()) return; tone(660, 0, 0.25, 0.15); tone(880, 0.12, 0.35, 0.15); }
function chimeBig() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.6, 0.18, "triangle")); tone(1319, 0.6, 0.9, 0.12); }
function chimeDone() { tone(784, 0, 0.5, 0.18); tone(1047, 0.3, 0.8, 0.18); }
function smallCelebration() {
  chimeSmall();
  if (dnd()) return;
  const box = document.createElement("div");
  box.className = "sparkles";
  for (let i = 0; i < 14; i++) { const sp = document.createElement("i"); sp.style.left = (10 + Math.random() * 80) + "%"; sp.style.animationDelay = (Math.random() * 0.4) + "s"; sp.style.background = ["#fbbf24", "#22d3ee", "#f472b6", "#34d399"][i % 4]; box.appendChild(sp); }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1800);
}
function confettiHtml(n) { let h = '<div class="confetti">'; for (let i = 0; i < n; i++) h += '<i style="left:' + (Math.random() * 100) + '%;animation-delay:' + (Math.random() * 1.5) + 's;background:' + ["#fbbf24", "#22d3ee", "#f472b6", "#34d399", "#a78bfa"][i % 5] + '"></i>'; return h + '</div>'; }
function levelUpCelebration(code) {
  if (dnd()) { toast("سطح " + code + " تأیید شد."); return; }
  chimeBig();
  const d = document.createElement("div");
  d.className = "celebrate levelup"; d.id = "levelup-modal";
  const idx = K.LEVELS.findIndex(L => L.code === code);
  const next = idx >= 0 && idx < K.LEVELS.length - 1 ? K.LEVELS[idx + 1].code : null;
  d.innerHTML = confettiHtml(60) + '<div class="box"><div class="lu-badge">🏆</div><h2>ارتقای سطح!</h2><p>سطح ' + esc(code) + ' تأیید شد.' + (next ? ' سطح ' + esc(next) + ' باز شد.' : ' به بالاترین سطح رسیدی!') + '</p><div class="xp-chip">+' + num(XP.exam) + ' XP</div><button class="btn pri" id="cel-ok">ادامه</button></div>';
  document.body.appendChild(d);
  d.querySelector("#cel-ok").onclick = () => { d.remove(); showNextBadge(); };
}
function showNextBadge() {
  if (!pendingBadges.length || dnd()) return;
  if (document.querySelector(".celebrate") || document.querySelector(".badge-pop")) { setTimeout(showNextBadge, 1200); return; }
  const b = pendingBadges.shift();
  chimeSmall();
  const d = document.createElement("div");
  d.className = "badge-pop";
  d.setAttribute("role", "status");
  d.innerHTML = '<div class="big-emoji">' + b.icon + '</div><div><b>نشان جدید!</b><div>' + esc(isEn() ? b.en : b.fa) + '</div><div class="small muted">' + esc(isEn() ? b.descEn : b.descFa) + '</div></div><button class="btn ghost" type="button" aria-label="بستن">✕</button>';
  document.body.appendChild(d);
  const close = () => { d.remove(); showNextBadge(); };
  d.querySelector("button").onclick = close;
  setTimeout(() => { if (d.isConnected) close(); }, 4200);
}

/* ================= focus studio: offline WebAudio soundscapes ================= */
let FOCUS = null; // device-wide settings
function focusSettings() { return FOCUS || (FOCUS = { sound: "pad", on: false, ambVol: 0.5, voiceVol: 1.0, dnd: false }); }
async function loadFocus() { const s = await K.kvGet("settings:focus"); if (s) FOCUS = Object.assign(focusSettings(), s); applyVoiceVolume(); }
async function saveFocus() { await K.kvSet("settings:focus", focusSettings()); }
const SOUNDSCAPES = [
  { id: "pad", fa: "پد آرام تمرکز", en: "Soft Focus Pad", icon: "🎹" },
  { id: "rain", fa: "باران", en: "Rain", icon: "🌧️" },
  { id: "ocean", fa: "موج دریا", en: "Ocean Waves", icon: "🌊" },
  { id: "forest", fa: "باد جنگل", en: "Forest Wind", icon: "🌲" },
  { id: "brown", fa: "نویز قهوه‌ای گرم", en: "Warm Brown Noise", icon: "🟤" }
];
const Amb = {
  playing: false, nodes: [], master: null, timers: [],
  noiseBuffer(c, brown) {
    const len = c.sampleRate * 4;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; data[i] = last * 3.5; }
      else data[i] = w;
    }
    return buf;
  },
  noise(c, brown) { const src = c.createBufferSource(); src.buffer = this.noiseBuffer(c, brown); src.loop = true; this.nodes.push(src); return src; },
  lfo(c, freq, depth, target) { const o = c.createOscillator(); o.frequency.value = freq; const g = c.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start(); this.nodes.push(o); },
  start(id) {
    const c = audioCtx(); if (!c) { toast("پخش صدا در این محیط پشتیبانی نمی‌شود."); return false; }
    this.stop(true);
    const f = focusSettings();
    const master = c.createGain(); master.gain.value = 0; master.connect(c.destination);
    master.gain.linearRampToValueAtTime(f.ambVol, c.currentTime + 1.2);
    this.master = master;
    if (id === "pad") {
      const filt = c.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 900; filt.Q.value = 0.7; filt.connect(master);
      [130.81, 196.0, 261.63, 329.63].forEach((fr, i) => {
        const o = c.createOscillator(); o.type = i % 2 ? "triangle" : "sine"; o.frequency.value = fr; o.detune.value = (i - 1.5) * 4;
        const g = c.createGain(); g.gain.value = 0.12; o.connect(g); g.connect(filt); o.start(); this.nodes.push(o);
      });
      this.lfo(c, 0.07, 300, filt.frequency);
    } else if (id === "rain") {
      const n = this.noise(c, false);
      const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 500;
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7000;
      const g = c.createGain(); g.gain.value = 0.35;
      n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(master); n.start();
      // gentle random drops
      this.timers.push(setInterval(() => { if (!this.playing) return; if (Math.random() < 0.6) tone(1800 + Math.random() * 2200, 0, 0.06, 0.015 * f.ambVol); }, 180));
    } else if (id === "ocean") {
      const n = this.noise(c, true);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 600;
      const g = c.createGain(); g.gain.value = 0.45;
      n.connect(lp); lp.connect(g); g.connect(master); n.start();
      this.lfo(c, 0.08, 0.35, g.gain);
      this.lfo(c, 0.08, 350, lp.frequency);
    } else if (id === "forest") {
      const n = this.noise(c, false);
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 500; bp.Q.value = 0.6;
      const g = c.createGain(); g.gain.value = 0.5;
      n.connect(bp); bp.connect(g); g.connect(master); n.start();
      this.lfo(c, 0.05, 250, bp.frequency);
      this.lfo(c, 0.11, 0.25, g.gain);
    } else {
      const n = this.noise(c, true);
      const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1200;
      const g = c.createGain(); g.gain.value = 0.8;
      n.connect(lp); lp.connect(g); g.connect(master); n.start();
    }
    this.playing = true; this.current = id;
    return true;
  },
  setVolume(v) { if (this.master && actx) this.master.gain.setTargetAtTime(v, actx.currentTime, 0.1); },
  stop(silent) {
    this.timers.forEach(t => clearInterval(t)); this.timers = [];
    const nodes = this.nodes; this.nodes = [];
    const m = this.master; this.master = null;
    if (m && actx && !silent) { m.gain.setTargetAtTime(0, actx.currentTime, 0.3); setTimeout(() => { nodes.forEach(n => { try { n.stop(); } catch (e) {} }); try { m.disconnect(); } catch (e) {} }, 1200); }
    else nodes.forEach(n => { try { n.stop(); } catch (e) {} });
    this.playing = false;
  }
};
function applyVoiceVolume() {
  const v = focusSettings().voiceVol;
  if (window.LinguaNative && window.LinguaNative.setVoiceVolume) { try { window.LinguaNative.setVoiceVolume(v); } catch (e) {} }
  K.Audio.voiceVolume = v;
}
// browser speech volume
if ("speechSynthesis" in window) {
  const orig = window.speechSynthesis.speak.bind(window.speechSynthesis);
  window.speechSynthesis.speak = function (u) { try { u.volume = focusSettings().voiceVol; } catch (e) {} return orig(u); };
}

/* ================= study timer ================= */
const Timer = { total: 0, left: 0, running: false, endAt: 0, handle: null, mode: "study", label: "", pomodoro: false, cycles: 0 };
function timerStart(minutes, label, pomodoro) {
  Timer.total = Math.round(minutes * 60); Timer.left = Timer.total; Timer.running = true; Timer.endAt = Date.now() + Timer.left * 1000;
  Timer.label = label || ""; Timer.pomodoro = !!pomodoro; if (!pomodoro) { Timer.mode = "study"; Timer.cycles = 0; }
  timerTickLoop();
}
function timerTickLoop() {
  clearInterval(Timer.handle);
  Timer.handle = setInterval(() => {
    if (!Timer.running) return;
    Timer.left = Math.max(0, Math.round((Timer.endAt - Date.now()) / 1000));
    if (Timer.left <= 0) timerFinished();
    updateTimerDisplays();
  }, 500);
}
function timerFinished() {
  chimeDone();
  if (Timer.pomodoro) {
    if (Timer.mode === "study") { Timer.cycles++; Timer.mode = "break"; toast("زمان مطالعه تمام شد! ۵ دقیقه استراحت."); timerStart(5, "استراحت", true); }
    else { Timer.mode = "study"; toast("استراحت تمام شد. ۲۵ دقیقه مطالعه."); timerStart(25, "مطالعه", true); }
    return;
  }
  Timer.running = false; clearInterval(Timer.handle);
  toast("⏰ زمان مطالعه تمام شد!");
  Timer.finished = true;
}
function timerPause() { if (!Timer.running) return; Timer.running = false; Timer.left = Math.max(0, Math.round((Timer.endAt - Date.now()) / 1000)); clearInterval(Timer.handle); }
function timerResume() { if (Timer.running || Timer.left <= 0) return; Timer.running = true; Timer.endAt = Date.now() + Timer.left * 1000; timerTickLoop(); }
function timerReset() { Timer.running = false; clearInterval(Timer.handle); Timer.left = 0; Timer.total = 0; Timer.pomodoro = false; Timer.finished = false; }
function fmtTime(sec) { const m = Math.floor(sec / 60), s = sec % 60; const t = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0"); return isEn() ? t : faNum(t); }
function updateTimerDisplays() {
  document.querySelectorAll("[data-timer-display]").forEach(el => { el.textContent = Timer.total ? fmtTime(Timer.left) : "--:--"; });
  document.querySelectorAll("[data-timer-mini]").forEach(el => { el.textContent = Timer.total ? fmtTime(Timer.left) : ""; });
}

/* focus bar (compact, on every profile screen) */
function focusBarHtml() {
  const f = focusSettings();
  const sc = SOUNDSCAPES.find(x => x.id === f.sound) || SOUNDSCAPES[0];
  return '<div class="focusbar" id="focusbar">' +
    '<button type="button" class="fb-btn ' + (Amb.playing ? "on" : "") + '" data-p4="amb-toggle" aria-label="روشن یا خاموش کردن موسیقی تمرکز">' + (Amb.playing ? "🔊" : "🔈") + ' <span>' + sc.icon + ' ' + esc(isEn() ? sc.en : sc.fa) + '</span></button>' +
    '<button type="button" class="fb-btn" data-go="focus" aria-label="استودیوی تمرکز">🎛️ <span data-timer-mini>' + (Timer.total ? fmtTime(Timer.left) : "") + '</span></button>' +
    (f.dnd ? '<span class="fb-dnd" title="حالت مزاحم نشوید">🔕</span>' : "") + '</div>';
}

window.LinguaFocusBarHtml = focusBarHtml;

function screenFocus() {
  const f = focusSettings();
  K.render(K.topBar("استودیوی تمرکز", "home") +
    '<div class="hero"><h1>🎧 استودیوی تمرکز</h1><p>صداهای آرام و کاملاً آفلاین، ساخته‌شده داخل خود برنامه. هیچ فایل اینترنتی یا دارای حق نشر استفاده نشده است.</p></div>' +
    '<div class="card"><h3>صدای محیطی</h3><div class="sound-grid">' + SOUNDSCAPES.map(s => '<button class="sound-opt ' + (f.sound === s.id ? "on" : "") + '" data-p4="amb-pick" data-v="' + s.id + '"><span class="tic">' + s.icon + '</span><b>' + esc(isEn() ? s.en : s.fa) + '</b></button>').join("") + '</div>' +
    '<div class="row" style="margin-top:10px"><button class="btn pri" data-p4="amb-toggle" id="amb-toggle">' + (Amb.playing ? "⏸️ خاموش کردن صدا" : "▶️ پخش صدا") + '</button><span class="small muted" id="amb-state">' + (Amb.playing ? "در حال پخش" : "خاموش") + '</span></div>' +
    '<label class="small" for="amb-vol">بلندی موسیقی تمرکز / صدای محیطی: <b id="amb-vol-val">' + num(Math.round(f.ambVol * 100)) + '٪</b></label><input type="range" id="amb-vol" min="0" max="100" value="' + Math.round(f.ambVol * 100) + '">' +
    '<label class="small" for="voice-vol">بلندی صدای معلم و تلفظ: <b id="voice-vol-val">' + num(Math.round(f.voiceVol * 100)) + '٪</b></label><input type="range" id="voice-vol" min="0" max="100" value="' + Math.round(f.voiceVol * 100) + '">' +
    '<div class="row">' + K.sayBtn("This is a voice volume test.", false, "🔊 آزمایش صدای گفتار") + '</div></div>' +
    '<div class="card"><h3>حالت مزاحم نشوید</h3><div class="switch"><span>پنهان کردن جشن‌ها و پیام‌های پاداش هنگام مطالعه</span><button class="btn ' + (f.dnd ? "pri" : "") + '" data-p4="dnd-toggle" id="dnd-toggle">' + (f.dnd ? "روشن" : "خاموش") + '</button></div></div>' +
    '<div class="card" id="study-timer"><h3>⏱️ زمان‌سنج مطالعه</h3>' +
    '<div class="timer-display" data-timer-display>' + (Timer.total ? fmtTime(Timer.left) : "--:--") + '</div>' +
    '<div class="small muted" style="text-align:center" id="timer-mode">' + (Timer.pomodoro ? (Timer.mode === "break" ? "پومودورو: استراحت" : "پومودورو: مطالعه") + " · دورهای کامل: " + num(Timer.cycles) : (Timer.total ? "در حال شمارش" : "زمانی انتخاب نشده")) + '</div>' +
    '<div class="row" style="justify-content:center;margin-top:8px">' + [10, 20, 30, 45, 60].map(m => '<button class="btn" data-p4="timer-start" data-v="' + m + '">' + num(m) + ' دقیقه</button>').join("") + '<button class="btn" data-p4="timer-pomo">🍅 پومودورو ۲۵/۵</button></div>' +
    '<div class="row" style="justify-content:center;margin-top:8px"><input type="number" id="timer-custom" min="1" max="180" placeholder="دقیقهٔ دلخواه" style="width:140px"><button class="btn" data-p4="timer-custom">شروع زمان دلخواه</button></div>' +
    '<div class="row" style="justify-content:center;margin-top:8px">' + (Timer.running ? '<button class="btn" data-p4="timer-pause">⏸️ مکث</button>' : (Timer.left > 0 ? '<button class="btn" data-p4="timer-resume">▶️ ادامه</button>' : "")) + (Timer.total ? '<button class="btn ghost" data-p4="timer-reset">⏹️ پایان</button>' : "") + '</div>' +
    '<p class="small muted">در پایان زمان، یک زنگ ملایم پخش می‌شود.</p></div>' +
    K.navBar("home"));
}

/* ================= charts (original SVG) ================= */
function weeklyBarsSvg(s) {
  const days = weekDays();
  const vals = days.map(d => studyMinutes(s, dayKey(d)));
  const max = Math.max(10, ...vals);
  const W = 340, H = 170, pad = 26, bw = 30, gap = (W - pad * 2 - bw * 7) / 6;
  const names = ["ی", "د", "س", "چ", "پ", "ج", "ش"];
  const namesEn = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  let g = "";
  [0, 0.5, 1].forEach(fr => { const y = H - pad - fr * (H - pad * 2); g += '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + y + '" y2="' + y + '" stroke="currentColor" opacity=".15"/><text x="' + (pad - 4) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="currentColor" opacity=".6">' + num(Math.round(max * fr)) + '</text>'; });
  vals.forEach((v, i) => {
    const h = (v / max) * (H - pad * 2);
    const x = pad + i * (bw + gap);
    const y = H - pad - h;
    g += '<rect class="wb" x="' + x + '" y="' + y + '" width="' + bw + '" height="' + Math.max(h, 1) + '" rx="6" fill="url(#wg)"><title>' + v + '</title></rect>';
    g += '<text x="' + (x + bw / 2) + '" y="' + (y - 4) + '" text-anchor="middle" font-size="10" fill="currentColor">' + (v ? num(v) : "") + '</text>';
    g += '<text x="' + (x + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="currentColor" opacity=".8">' + (isEn() ? namesEn[days[i].getDay()] : names[days[i].getDay()]) + '</text>';
  });
  return '<svg class="chart" id="weekly-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="نمودار دقیقه‌های مطالعه در ۷ روز اخیر"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--pri2)"/><stop offset="1" stop-color="var(--pri)"/></linearGradient></defs>' + g + '</svg>';
}
const SKILL_GROUPS = [
  { fa: "واژگان", en: "Vocabulary", keys: ["واژگان"] },
  { fa: "گرامر", en: "Grammar", keys: ["گرامر"] },
  { fa: "شنیدار", en: "Listening", keys: ["شنیدار"] },
  { fa: "گفتار", en: "Speaking", keys: ["گفتگو", "گفتار", "مکالمه"] },
  { fa: "تلفظ", en: "Pronunciation", keys: ["تلفظ"] },
  { fa: "خواندن و نوشتن", en: "Reading & writing", keys: ["خواندن", "نوشتار"] }
];
function skillStats(p) {
  return SKILL_GROUPS.map(gp => {
    let c = 0, t = 0;
    gp.keys.forEach(k => { const x = p.skills[k]; if (x) { c += x.c; t += x.t; } });
    if (gp.en === "Pronunciation") { const at = (p.pron && p.pron.attempts) || []; at.forEach(a => { t++; if (a.total && a.matched / a.total >= 0.8) c++; }); }
    return { fa: gp.fa, en: gp.en, pct: t ? c / t * 100 : 0, t };
  });
}
function radarSvg(stats) {
  const cx = 150, cy = 135, R = 95, n = stats.length;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  let g = "";
  [0.25, 0.5, 0.75, 1].forEach(fr => { g += '<polygon points="' + stats.map((_, i) => pt(i, R * fr).map(v => v.toFixed(1)).join(",")).join(" ") + '" fill="none" stroke="currentColor" opacity=".18"/>'; });
  stats.forEach((_, i) => { const [x, y] = pt(i, R); g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="currentColor" opacity=".18"/>'; });
  g += '<polygon id="radar-area" points="' + stats.map((st, i) => pt(i, R * Math.max(st.pct, 2) / 100).map(v => v.toFixed(1)).join(",")).join(" ") + '" fill="var(--pri)" fill-opacity=".35" stroke="var(--pri2)" stroke-width="2"/>';
  stats.forEach((st, i) => { const [x, y] = pt(i, R + 20); g += '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" font-size="11" fill="currentColor">' + esc(isEn() ? st.en : st.fa) + '</text>'; });
  return '<svg class="chart radar" id="skill-radar" viewBox="0 0 300 270" role="img" aria-label="نمودار تسلط مهارت‌ها">' + g + '</svg>';
}
function ringSvg(value, color, label) {
  const r = 42, c = 2 * Math.PI * r;
  const known = value != null;
  const v = known ? Math.max(0, Math.min(100, value || 0)) : 0;
  return '<div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="currentColor" opacity=".12" stroke-width="10"/><circle cx="50" cy="50" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (c * v / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 50 50)"/><text x="50" y="56" text-anchor="middle" font-size="20" font-weight="800" fill="currentColor">' + (known ? pc(v) : "—") + '</text></svg><div class="small">' + esc(label) + '</div></div>';
}

/* ================= dashboard ================= */
function courseProgressOverall(p) {
  let sum = 0; K.LEVELS.forEach(L => { sum += p.exams[L.id] && p.exams[L.id].passed ? 100 : levelCourseProgressOf(p, L); });
  return sum / K.LEVELS.length;
}
function levelCourseProgressOf(p, level) {
  // same formula as core, but for any profile object
  let total = 0, done = 0;
  level.stages.forEach(s => {
    s.lessons.forEach(l => { total++; if (p.lessons[l.id] && p.lessons[l.id].done) done++; });
    total++; if (p.quizzes[s.id] && p.quizzes[s.id].passed) done++;
  });
  total++; if (p.exams[level.id] && p.exams[level.id].passed) done++;
  return total ? done / total * 100 : 0;
}
function masteryOf(p) { let c = 0, n = 0; for (const k in p.skills) { c += p.skills[k].c; n += p.skills[k].t; } const at = (p.pron && p.pron.attempts) || []; at.forEach(a => { n++; if (a.total && a.matched / a.total >= 0.8) c++; }); return n >= 5 ? { pct: c / n * 100, t: n } : null; }
function confirmedOf(p) { let c = null; for (const L of K.LEVELS) { if (p.exams[L.id] && p.exams[L.id].passed) c = L; else break; } return c; }

function screenDashboard() {
  const p = K.P, s = P4();
  checkBadges();
  const L = K.currentPathLevel();
  const cp = K.levelCourseProgress(L);
  const mo = masteryOf(p);
  const stats = skillStats(p);
  const weekMin = weekDays().reduce((a, d) => a + studyMinutes(s, dayKey(d)), 0);
  K.render(K.topBar("داشبورد پیشرفت", "home") +
    '<div class="hero"><h1>📊 داشبورد پیشرفت</h1><p>' + esc(K.META.profiles[p.id].name) + ' · سطح ' + num(levelFromXp(s.xp)) + ' امتیاز · ' + num(s.xp) + ' XP · 🔥 ' + num(studyStreak(s)) + ' روز پیاپی</p></div>' +
    '<div class="card"><h3>پیشرفت دوره در برابر تسلط واقعی</h3><div class="rings">' + ringSvg(cp, "var(--pri)", "پیشرفت دورهٔ " + L.code) + ringSvg(mo ? mo.pct : null, "#f59e0b", "تسلط واقعی") + '</div>' +
    '<p class="small muted">پیشرفت دوره یعنی چه مقدار از درس‌ها و آزمون‌ها را گذرانده‌ای. تسلط واقعی از پاسخ‌های سنجیده و بررسی‌های گفتار حساب می‌شود' + (mo ? " (" + num(mo.t) + " مورد)" : " و بعد از ۵ پاسخ سنجیده نمایش داده می‌شود") + '.</p></div>' +
    '<div class="card"><h3>دقیقه‌های مطالعه در ۷ روز اخیر</h3>' + weeklyBarsSvg(s) + '<div class="small muted">مجموع هفته: ' + num(weekMin) + ' دقیقه · امروز: ' + num(studyMinutes(s, dayKey())) + ' دقیقه. زمان فقط وقتی حساب می‌شود که برنامه باز است و با آن کار می‌کنی.</div></div>' +
    '<div class="card"><h3>تسلط به تفکیک مهارت</h3>' + radarSvg(stats) + stats.map(st => '<div class="small" style="margin-top:6px">' + esc(isEn() ? st.en : st.fa) + " — " + (st.t ? pc(st.pct) : "—") + ' <span class="muted">(' + num(st.t) + ')</span><div class="bar m"><i style="width:' + st.pct + '%"></i></div></div>').join("") +
    '<p class="small muted">مهارت گفتار وقتی ثبت می‌شود که تمرین گفتاری سنجیده انجام شود. تلفظ از بررسی‌های گفتار حساب می‌شود.</p></div>' +
    '<div class="grid2"><button class="btn" data-go="plan">🗓️ برنامهٔ روزانه</button><button class="btn" data-go="rewards">🏅 پاداش‌ها و نشان‌ها</button>' + (p.kind === "adult" ? '<button class="btn" data-go="parent">👨‍👩‍👧 گزارش فرزند</button>' : '<button class="btn" data-go="teen">🎨 بخش نوجوان</button>') + '<button class="btn" data-go="progress">📋 جدول سطح‌ها</button></div>' +
    K.navBar("home"));
}

/* ================= daily plan ================= */
const PLAN_OPTIONS = [10, 20, 30, 45, 60];
function planTemplate(min) {
  const t = {
    10: { lessons: 1, srs: 5, pron: 0, tutor: 0 },
    20: { lessons: 1, srs: 8, pron: 3, tutor: 0 },
    30: { lessons: 2, srs: 10, pron: 4, tutor: 1 },
    45: { lessons: 2, srs: 15, pron: 6, tutor: 1 },
    60: { lessons: 3, srs: 20, pron: 8, tutor: 1 }
  }[min] || { lessons: 1, srs: 8, pron: 3, tutor: 0 };
  return t;
}
function planItems(s) {
  const t = planTemplate(s.plan.minutes);
  const d = dayRec(s);
  const items = [];
  const nx = K.nextLesson();
  items.push({ id: "lessons", icon: "📘", fa: num(t.lessons) + " درس یا آزمون مسیر", en: t.lessons + " lesson(s) or quiz", cur: d.lessons + d.quizzes + d.exams, goal: t.lessons, go: nx ? (nx.kind === "lesson" ? "lesson:" + nx.lesson.id : nx.kind === "quiz" ? "quiz:" + nx.stage.id : "exam:" + nx.level.id) : "path", mins: t.lessons * 8 });
  items.push({ id: "srs", icon: "🔁", fa: num(t.srs) + " مرور واژه", en: t.srs + " word reviews", cur: d.srs, goal: t.srs, go: "review", mins: Math.ceil(t.srs * 0.5) });
  if (t.pron) items.push({ id: "pron", icon: "🎙️", fa: num(t.pron) + " تمرین تلفظ یا شنیداری", en: t.pron + " pronunciation/listening drills", cur: d.pron, goal: t.pron, go: "pronlab", mins: Math.ceil(t.pron * 1.2) });
  if (t.tutor) items.push({ id: "tutor", icon: "🧑‍🏫", fa: "۱ گفتگو با معلم هوشمند", en: "1 tutor conversation", cur: d.tutor, goal: 1, go: "tutor", mins: 8 });
  return items;
}
function screenPlan() {
  const s = P4();
  const items = planItems(s);
  const done = items.filter(i => i.cur >= i.goal).length;
  const mins = studyMinutes(s, dayKey());
  const target = s.plan.minutes;
  K.render(K.topBar("برنامهٔ روزانه", "dashboard") +
    '<div class="hero"><h1>🗓️ برنامهٔ روزانه</h1><p>زمان روزانه‌ات را انتخاب کن تا برنامهٔ امروز ساخته شود.</p></div>' +
    '<div class="card"><h3>چند دقیقه در روز؟</h3><div class="row" id="plan-options">' + PLAN_OPTIONS.map(m => '<button class="btn ' + (s.plan.minutes === m ? "pri" : "") + '" data-p4="plan-min" data-v="' + m + '">' + num(m) + ' دقیقه</button>').join("") + '</div></div>' +
    '<div class="card"><div class="row" style="justify-content:space-between"><h3>کارهای امروز</h3><b id="plan-done">' + num(done) + ' از ' + num(items.length) + '</b></div>' +
    '<div class="bar"><i style="width:' + (done / items.length * 100) + '%"></i></div>' +
    items.map(i => { const ok = i.cur >= i.goal; return '<div class="plan-item ' + (ok ? "done" : "") + '" data-plan-item="' + i.id + '"><span class="pi-ic">' + (ok ? "✅" : i.icon) + '</span><div style="flex:1"><b>' + esc(isEn() ? i.en : i.fa) + '</b><div class="small muted">' + num(Math.min(i.cur, i.goal)) + ' از ' + num(i.goal) + ' · حدود ' + num(i.mins) + ' دقیقه</div><div class="bar"><i style="width:' + Math.min(100, i.cur / i.goal * 100) + '%"></i></div></div>' + (ok ? "" : '<button class="btn" data-p4="plan-go" data-v="' + esc(i.go) + '">شروع</button>') + '</div>'; }).join("") + '</div>' +
    '<div class="card"><h3>زمان مطالعهٔ امروز</h3><div class="bar m"><i style="width:' + Math.min(100, mins / target * 100) + '%"></i></div><div class="small">' + num(mins) + ' دقیقه از ' + num(target) + ' دقیقهٔ هدف</div></div>' +
    (done === items.length ? '<div class="feedback good" id="plan-complete">🎉 برنامهٔ امروز کامل شد! آفرین.</div>' : "") +
    K.navBar("home"));
}

/* ================= rewards ================= */
function missionHtml(m, claimed, kind) {
  const complete = m.cur >= m.goal;
  return '<div class="mission" data-mission="' + m.id + '"><div style="flex:1"><b>' + esc(isEn() ? m.en : m.fa) + '</b><div class="small muted">' + num(Math.min(m.cur, m.goal)) + ' از ' + num(m.goal) + ' · ' + num(m.xp) + ' XP</div><div class="bar"><i style="width:' + Math.min(100, m.cur / m.goal * 100) + '%"></i></div></div>' +
    (claimed ? '<span class="tag">دریافت شد ✔</span>' : complete ? '<button class="btn ok" data-p4="claim" data-kind="' + kind + '" data-id="' + m.id + '">دریافت پاداش</button>' : '<span class="tag">در حال انجام</span>') + '</div>';
}
function screenRewards() {
  const p = K.P, s = P4();
  checkBadges();
  const lvl = levelFromXp(s.xp);
  const curBase = 50 * (lvl - 1) * (lvl - 1), nextBase = 50 * lvl * lvl;
  const dc = claimedMap(s, "daily"), wc = claimedMap(s, "weekly");
  const unlocked = BADGES.filter(b => s.badges[b.id]).length;
  K.render(K.topBar("پاداش‌ها و نشان‌ها", "dashboard") +
    '<div class="hero"><h1>🏅 پاداش‌ها</h1><p>' + num(s.xp) + ' XP · سطح امتیاز ' + num(lvl) + ' · 🔥 ' + num(studyStreak(s)) + ' روز پیاپی مطالعه</p><div class="bar"><i style="width:' + ((s.xp - curBase) / (nextBase - curBase) * 100) + '%"></i></div><div class="small">تا سطح امتیاز بعدی: ' + num(Math.max(0, nextBase - s.xp)) + ' XP</div></div>' +
    '<p class="small muted">امتیاز فقط با کار واقعی یادگیری داده می‌شود: تمام کردن درس، قبولی در آزمون، مرور واژه‌ها، تمرین تلفظ و اصلاح خطاها. برای ورود به برنامه امتیازی داده نمی‌شود.</p>' +
    '<div class="card"><h3>مأموریت‌های امروز</h3>' + dailyMissions(s).map(m => missionHtml(m, !!dc[m.id], "daily")).join("") + '</div>' +
    '<div class="card"><h3>مأموریت‌های این هفته</h3>' + weeklyMissions(s).map(m => missionHtml(m, !!wc[m.id], "weekly")).join("") + '</div>' +
    '<div class="card"><h3>نشان‌ها (' + num(unlocked) + ' از ' + num(BADGES.length) + ')</h3><div class="badge-grid">' + BADGES.map(b => { const on = !!s.badges[b.id]; const v = Math.min(b.val(p, s), b.goal); return '<div class="badge ' + (on ? "on" : "off") + '" data-badge="' + b.id + '"><div class="b-ic">' + b.icon + '</div><b class="small">' + esc(isEn() ? b.en : b.fa) + '</b><div class="small muted">' + (on ? "باز شده" : num(v) + "/" + num(b.goal)) + '</div></div>'; }).join("") + '</div></div>' +
    '<div class="card"><h3>آخرین امتیازها</h3>' + (s.xpLog.length ? '<ul class="list-clean small">' + s.xpLog.slice(0, 8).map(x => '<li>+' + num(x.amount) + ' XP · ' + esc(reasonFa(x.reason)) + ' · ' + new Date(x.at).toLocaleDateString(isEn() ? "en-GB" : "fa-IR") + '</li>').join("") + '</ul>' : '<p class="small muted">هنوز امتیازی نگرفته‌ای.</p>') + '</div>' +
    K.navBar("home"));
}
function reasonFa(r) { return { lesson: "درس", quiz: "آزمون مرحله", exam: "آزمون پایان سطح", srs: "مرور واژه", pron: "تمرین تلفظ", listenQuiz: "آزمون شنیداری", tutorFix: "اصلاح خطا با معلم", tutorDone: "گفتگو با معلم", game: "بازی آموزشی", story: "داستان تعاملی", mission: "مأموریت" }[r] || r; }

/* ================= parent view ================= */
async function screenParent() {
  if (K.P.kind !== "adult") { toast("گزارش فرزند فقط از پروفایل بزرگسال در دسترس است."); return K.go("home"); }
  const teen = (await K.kvGet("profile:teen")) || null;
  if (!teen) {
    K.render(K.topBar("گزارش فرزند", "dashboard") + '<div class="card"><p>پروفایل نوجوان هنوز ساخته نشده است. فرزندت باید یک بار پروفایل نوجوان را باز کند.</p></div>');
    return;
  }
  const s = P4(teen);
  const conf = confirmedOf(teen);
  const L = (() => { for (const Lv of K.LEVELS) { if (!(teen.exams[Lv.id] && teen.exams[Lv.id].passed)) return Lv; } return K.LEVELS[K.LEVELS.length - 1]; })();
  const cp = teen.exams[L.id] && teen.exams[L.id].passed ? 100 : levelCourseProgressOf(teen, L);
  const mo = masteryOf(teen);
  const errs = Object.values(teen.errors || {});
  const weak = Object.values(teen.weak || {}).sort((a, b) => b.count - a.count).slice(0, 5);
  const weekMin = weekDays().reduce((a, d) => a + studyMinutes(s, dayKey(d)), 0);
  const badges = BADGES.filter(b => s.badges[b.id]);
  K.render(K.topBar("گزارش فرزند", "dashboard") +
    '<div class="hero"><h1>👨‍👩‍👧 گزارش پیشرفت ' + esc(K.META.profiles.teen.name) + '</h1><p>نمای فقط‌خواندنی برای والد</p></div>' +
    '<div class="card"><div class="kv"><dt>سطح تأییدشده</dt><dd><b>' + (conf ? conf.code : "هنوز تأیید نشده") + '</b></dd><dt>مسیر فعلی</dt><dd>' + L.code + '</dd>' +
    '<dt>امتیاز</dt><dd>' + num(s.xp) + ' XP</dd><dt>روزهای پیاپی</dt><dd>' + num(studyStreak(s)) + ' 🔥</dd>' +
    '<dt>دفترچهٔ خطاها</dt><dd>' + num(errs.length) + ' نوع خطا (' + num(errs.reduce((a, e) => a + e.count, 0)) + ' بار)</dd></div></div>' +
    '<div class="card"><h3>پیشرفت دوره در برابر تسلط واقعی</h3><div class="rings">' + ringSvg(cp, "var(--pri)", "پیشرفت دورهٔ " + L.code) + ringSvg(mo ? mo.pct : null, "#f59e0b", "تسلط واقعی") + '</div></div>' +
    '<div class="card"><h3>دقیقه‌های مطالعه در ۷ روز اخیر</h3>' + weeklyBarsSvg(s) + '<div class="small muted">مجموع: ' + num(weekMin) + ' دقیقه</div></div>' +
    '<div class="card"><h3>نقاط ضعف</h3>' + (weak.length ? '<ul class="list-clean small">' + weak.map(w => '<li>• ' + esc(w.label) + ' (' + num(w.count) + ')</li>').join("") + '</ul>' : '<p class="small muted">نقطهٔ ضعفی ثبت نشده است.</p>') + '</div>' +
    '<div class="card"><h3>نشان‌ها (' + num(badges.length) + ')</h3>' + (badges.length ? '<div class="row">' + badges.map(b => '<span class="tag">' + b.icon + ' ' + esc(b.fa) + '</span>').join("") + '</div>' : '<p class="small muted">هنوز نشانی باز نشده است.</p>') + '</div>' +
    '<div class="card"><h3>فعالیت‌های اخیر</h3>' + (s.activity.length ? '<ul class="list-clean small">' + s.activity.slice(0, 10).map(a => '<li>• ' + esc(a.text) + ' <span class="muted">' + new Date(a.at).toLocaleString(isEn() ? "en-GB" : "fa-IR") + '</span></li>').join("") + '</ul>' : '<p class="small muted">فعالیتی ثبت نشده است.</p>') + '</div>' +
    K.navBar("home"));
}

/* ================= teen zone ================= */
const TEEN_THEMES = [
  { id: "candy", fa: "آبنباتی", a: "#f472b6", b: "#a78bfa" },
  { id: "ocean", fa: "اقیانوسی", a: "#22d3ee", b: "#3b82f6" },
  { id: "sunset", fa: "غروب", a: "#fb923c", b: "#f43f5e" },
  { id: "mint", fa: "نعنایی", a: "#34d399", b: "#2dd4bf" }
];
function mascotSvg(mood) {
  // Original friendly mascot: a little pencil-bird artist "Noki"
  const eye = mood === "happy" ? '<path d="M62 62 q6 -8 12 0" stroke="#1f2937" stroke-width="3" fill="none"/><path d="M86 62 q6 -8 12 0" stroke="#1f2937" stroke-width="3" fill="none"/>' : '<circle cx="68" cy="62" r="4" fill="#1f2937"/><circle cx="92" cy="62" r="4" fill="#1f2937"/>';
  return '<svg class="mascot" viewBox="0 0 160 170" role="img" aria-label="نوکی، شخصیت راهنما">' +
    '<ellipse cx="80" cy="158" rx="44" ry="7" fill="#000" opacity=".15"/>' +
    '<path d="M80 14 L104 52 L56 52 Z" fill="#fbbf24" stroke="#b45309" stroke-width="3"/>' +
    '<path d="M80 14 L88 28 L72 28 Z" fill="#374151"/>' +
    '<rect x="56" y="50" width="48" height="10" fill="#f59e0b"/>' +
    '<ellipse cx="80" cy="104" rx="50" ry="48" fill="var(--pri)" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>' +
    '<ellipse cx="80" cy="116" rx="30" ry="26" fill="#fff" opacity=".85"/>' +
    eye +
    '<circle cx="58" cy="76" r="6" fill="#fb7185" opacity=".6"/><circle cx="102" cy="76" r="6" fill="#fb7185" opacity=".6"/>' +
    '<path d="M72 78 q8 8 16 0" stroke="#1f2937" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '<path d="M30 100 q-16 10 -8 26" stroke="var(--pri)" stroke-width="10" fill="none" stroke-linecap="round"/>' +
    '<path d="M130 100 q18 4 14 22" stroke="var(--pri)" stroke-width="10" fill="none" stroke-linecap="round"/>' +
    '<rect x="136" y="112" width="8" height="34" rx="3" fill="#f472b6" transform="rotate(20 140 128)"/>' +
    '<path d="M60 150 l-4 10 M100 150 l4 10" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/>' +
    '</svg>';
}
function teenLevelId() { return K.currentPathLevel().id; }
function teenVocab() {
  const idx = K.levelIndex(teenLevelId());
  let list = K.VOCAB.filter(v => K.levelIndex(v.level) <= idx && /^[a-zA-Z][a-zA-Z\- ]*$/.test(v.word) && v.fa);
  if (list.length < 12) list = K.VOCAB.filter(v => /^[a-zA-Z][a-zA-Z\- ]*$/.test(v.word) && v.fa);
  return list;
}
function teenSentences() {
  const idx = K.levelIndex(teenLevelId());
  const out = [];
  K.VOCAB.filter(v => K.levelIndex(v.level) <= idx).forEach(v => (v.examples || []).forEach(x => {
    const words = x.en.replace(/[^A-Za-z' ]+/g, "").trim().split(/\s+/);
    if (words.length >= 3 && words.length <= 8) out.push({ en: x.en, fa: x.fa, words });
  }));
  return out;
}
function screenTeen() {
  const p = K.P, s = P4();
  if (p.kind !== "teen") {
    K.render(K.topBar("بخش نوجوان", "home") + '<div class="card"><p>این بخش برای پروفایل نوجوان طراحی شده است.</p></div>' + K.navBar("home"));
    return;
  }
  const stories = window.LINGUA_STORIES || [];
  K.render(K.topBar("بخش نوجوان", "home") +
    '<div class="teen-hero"><div class="mascot-wrap">' + mascotSvg("happy") + '</div><div><h1>سلام ' + esc(K.META.profiles[p.id].name) + '! من نوکی هستم ✏️</h1><p>بیا با بازی و داستان انگلیسی تمرین کنیم. سطح فعلی: ' + esc(K.currentPathLevel().code) + '</p></div></div>' +
    '<div class="card"><h3>رنگ بخش نوجوان</h3><div class="row" id="teen-themes">' + TEEN_THEMES.map(t => '<button class="theme-dot ' + (s.teenTheme === t.id ? "on" : "") + '" data-p4="teen-theme" data-v="' + t.id + '" style="background:linear-gradient(135deg,' + t.a + ',' + t.b + ')" aria-label="' + t.fa + '"><span>' + t.fa + '</span></button>').join("") + '</div></div>' +
    '<h3>بازی‌های آموزشی</h3><div class="grid2 tiles">' +
    '<button class="tile game-tile" data-p4="game" data-v="match"><span class="tic">⚡</span><b>مسابقهٔ واژه‌ها</b><span class="small muted">کلمه و معنی را جفت کن</span></button>' +
    '<button class="tile game-tile" data-p4="game" data-v="build"><span class="tic">🧱</span><b>جمله‌ساز</b><span class="small muted">کلمه‌ها را مرتب کن</span></button>' +
    '<button class="tile game-tile" data-p4="game" data-v="listen"><span class="tic">👂</span><b>شکار شنیداری</b><span class="small muted">بشنو و انتخاب کن</span></button>' +
    '<button class="tile game-tile" data-go="rewards"><span class="tic">🏅</span><b>نشان‌های من</b><span class="small muted">' + num(badgeCount(p)) + ' نشان</span></button></div>' +
    '<h3>داستان‌های تعاملی</h3>' + stories.map(st => '<div class="card story-card" data-p4="story" data-id="' + st.id + '"><div class="row" style="justify-content:space-between"><div><span style="font-size:24px">' + st.icon + '</span> <b class="en" dir="ltr">' + esc(st.title) + '</b><div class="small muted">' + esc(st.titleFa) + ' · ' + st.level + ((s.storiesDone || []).includes(st.id) ? " · تمام شده ✅" : "") + '</div></div><span>‹</span></div></div>').join("") +
    '<div class="card"><h3>گفتگوهای روزمرهٔ امن</h3><p class="small muted">گفتگو با معلم هوشمند با موضوع‌های مدرسه، هنر و طراحی گرافیک.</p><button class="btn" data-go="tutor">🧑‍🏫 گفتگو با معلم</button></div>' +
    K.navBar("home"));
}

/* games */
let G = null;
function startGame(kind) {
  const vocab = K.shuffle(teenVocab());
  if (kind === "match") {
    const rounds = [];
    for (let r = 0; r < 5; r++) { const set = vocab.slice(r * 4, r * 4 + 4); if (set.length < 4) break; rounds.push(set); }
    G = { kind, rounds, r: 0, matched: {}, sel: null, score: 0, mistakes: 0, started: Date.now(), done: false, right: K.shuffle(rounds[0] || []) };
  } else if (kind === "build") {
    const sents = K.shuffle(teenSentences()).slice(0, 5);
    G = { kind, sents, i: 0, picked: [], score: 0, checked: false, done: false };
    if (sents.length) G.bank = K.shuffle(sents[0].words.map((w, i) => ({ w, i, used: false })));
  } else {
    const qs = [];
    for (let i = 0; i < 8 && i + 3 < vocab.length; i++) { const opts = K.shuffle([vocab[i], vocab[i + 1], vocab[i + 2], vocab[i + 3]]); qs.push({ v: vocab[i], opts, choice: null }); }
    G = { kind, qs, i: 0, score: 0, done: false };
  }
  screenGame();
  if (kind === "listen" && G.qs.length && G.qs[0].v) { const w0 = G.qs[0].v.word; setTimeout(() => K.Audio.speak(w0, false), 300); }
}
function screenGame() {
  if (!G) return K.go("teen");
  let body = "";
  if (G.done) {
    const total = G.kind === "match" ? G.rounds.length * 4 : G.kind === "build" ? G.sents.length : G.qs.length;
    body = '<div class="card" style="text-align:center" id="game-result"><div class="mascot-wrap small-mascot">' + mascotSvg("happy") + '</div><div class="big-emoji">🎉</div><h2>' + num(G.score) + ' از ' + num(total) + '</h2><p>' + (G.score >= total * 0.7 ? "عالی بود!" : "خوب بود، دوباره تمرین کن!") + '</p><div class="row" style="justify-content:center"><button class="btn pri" data-p4="game" data-v="' + G.kind + '">دوباره بازی کن</button><button class="btn" data-go="teen">بازگشت</button></div></div>';
  } else if (G.kind === "match") {
    const set = G.rounds[G.r];
    body = '<div class="card"><div class="row" style="justify-content:space-between"><h3>⚡ مسابقهٔ واژه‌ها</h3><span class="small muted">دور ' + num(G.r + 1) + ' از ' + num(G.rounds.length) + '</span></div><p class="small muted">اول یک کلمهٔ انگلیسی و بعد معنی فارسی آن را بزن.</p>' +
      '<div class="match-grid"><div>' + set.map(v => '<button class="btn block m-en ' + (G.matched[v.id] ? "ok" : G.sel === v.id ? "sel" : "") + '" data-p4="m-en" data-id="' + v.id + '" ' + (G.matched[v.id] ? "disabled" : "") + '><span class="en" dir="ltr">' + esc(v.word) + '</span></button>').join("") + '</div>' +
      '<div>' + G.right.map(v => '<button class="btn block m-fa ' + (G.matched[v.id] ? "ok" : "") + '" data-p4="m-fa" data-id="' + v.id + '" ' + (G.matched[v.id] ? "disabled" : "") + '>' + esc(v.fa) + '</button>').join("") + '</div></div>' +
      '<div class="small muted">امتیاز: ' + num(G.score) + ' · اشتباه: ' + num(G.mistakes) + '</div></div>';
  } else if (G.kind === "build") {
    const st = G.sents[G.i];
    if (!st) { G.done = true; return screenGame(); }
    body = '<div class="card"><div class="row" style="justify-content:space-between"><h3>🧱 جمله‌ساز</h3><span class="small muted">جملهٔ ' + num(G.i + 1) + ' از ' + num(G.sents.length) + '</span></div><p class="small muted">کلمه‌ها را به ترتیب درست بزن تا جمله ساخته شود.</p>' +
      '<div class="dialog-line">' + esc(st.fa) + '</div>' +
      '<div class="answer-box" dir="ltr" id="build-answer">' + G.picked.map((b, i) => '<button class="btn" data-p4="b-unpick" data-i="' + i + '" ' + (G.checked ? "disabled" : "") + '><span class="en">' + esc(b.w) + '</span></button>').join("") + '</div>' +
      '<div class="tokens" dir="ltr">' + G.bank.map((b, i) => '<button data-p4="b-pick" data-i="' + i + '" ' + (b.used || G.checked ? "disabled" : "") + '>' + esc(b.w) + '</button>').join("") + '</div>' +
      (G.checked ? '<div class="feedback ' + (G.ok ? "good" : "wrong") + '">' + (G.ok ? "درست! 🌟" : 'نادرست. جملهٔ درست: <span class="en" dir="ltr">' + esc(st.en) + '</span>') + ' ' + K.audioBtns(st.en) + '</div><button class="btn pri block" data-p4="b-next">بعدی</button>' : '<button class="btn pri block" data-p4="b-check">بررسی</button>') + '</div>';
  } else {
    const q = G.qs[G.i];
    body = '<div class="card"><div class="row" style="justify-content:space-between"><h3>👂 شکار شنیداری</h3><span class="small muted">سؤال ' + num(G.i + 1) + ' از ' + num(G.qs.length) + '</span></div><p class="small muted">گوش کن و معنی درست را انتخاب کن.</p>' +
      '<div class="row">' + K.sayBtn(q.v.word, false, "🔊 پخش") + K.sayBtn(q.v.word, true, "🐢 آهسته") + '</div>' +
      '<div class="options">' + q.opts.map((o, j) => '<button class="btn block opt ' + (q.choice != null ? (o.id === q.v.id ? "good" : (j === q.choice ? "wrong" : "")) : "") + '" data-p4="l-pick" data-j="' + j + '" ' + (q.choice != null ? "disabled" : "") + '>' + esc(o.fa) + '</button>').join("") + '</div>' +
      (q.choice != null ? '<div class="feedback ' + (q.opts[q.choice].id === q.v.id ? "good" : "wrong") + '">کلمه: <span class="en" dir="ltr">' + esc(q.v.word) + '</span> = ' + esc(q.v.fa) + '</div><button class="btn pri block" data-p4="l-next">بعدی</button>' : "") + '</div>';
  }
  const title = G.kind === "match" ? "مسابقهٔ واژه‌ها" : G.kind === "build" ? "جمله‌ساز" : "شکار شنیداری";
  K.render(K.topBar(title, "teen") + body);
}
async function finishGame() {
  G.done = true;
  window.LinguaP4.event("game", { kind: G.kind });
  screenGame();
}

/* stories */
let ST = null;
function storyById(id) { return (window.LINGUA_STORIES || []).find(s => s.id === id); }
function lookupWord(w) {
  const k = w.toLowerCase().replace(/[^a-z\-']/g, "");
  if (!k) return null;
  let v = K.VOCAB.find(x => x.word.toLowerCase() === k);
  if (!v && k.endsWith("s")) v = K.VOCAB.find(x => x.word.toLowerCase() === k.slice(0, -1));
  if (!v && k.endsWith("ed")) v = K.VOCAB.find(x => x.word.toLowerCase() === k.slice(0, -2) || x.word.toLowerCase() === k.slice(0, -1));
  if (!v && k.endsWith("ing")) v = K.VOCAB.find(x => x.word.toLowerCase() === k.slice(0, -3) || x.word.toLowerCase() === k.slice(0, -3) + "e");
  return v || null;
}
function tappable(text) {
  return '<span class="en story-text" dir="ltr">' + esc(text).replace(/[A-Za-z][A-Za-z'\-]*/g, m => '<span class="tw" data-p4="tap-word" data-w="' + m + '">' + m + '</span>') + '</span>';
}
function screenStory() {
  const st = storyById(ST && ST.id); if (!st) return K.go("teen");
  let body = "";
  if (ST.phase === "quiz") {
    const q = st.quiz[ST.qi];
    if (!q) {
      body = '<div class="card" style="text-align:center" id="story-result"><div class="mascot-wrap small-mascot">' + mascotSvg("happy") + '</div><h2>پایان داستان</h2><p>درک مطلب: ' + num(ST.correct) + ' از ' + num(st.quiz.length) + '</p><button class="btn pri" data-go="teen">بازگشت به بخش نوجوان</button></div>';
    } else {
      body = '<div class="card"><div class="small muted">درک مطلب · سؤال ' + num(ST.qi + 1) + ' از ' + num(st.quiz.length) + '</div><h3 class="en" dir="ltr">' + esc(q.q) + '</h3><div class="small muted">' + esc(q.fa) + '</div>' +
        '<div class="options">' + q.options.map((o, j) => '<button class="btn block opt ' + (ST.choice != null ? (j === q.answer ? "good" : (j === ST.choice ? "wrong" : "")) : "") + '" data-p4="sq-pick" data-j="' + j + '" ' + (ST.choice != null ? "disabled" : "") + '><span class="en" dir="ltr">' + esc(o) + '</span></button>').join("") + '</div>' +
        (ST.choice != null ? '<button class="btn pri block" data-p4="sq-next">بعدی</button>' : "") + '</div>';
    }
  } else {
    const n = st.nodes[ST.node];
    body = '<div class="card story-node"><div class="small muted">' + st.icon + ' <span class="en" dir="ltr">' + esc(st.title) + '</span></div>' +
      '<p>' + tappable(n.text) + '</p><div class="row">' + K.sayBtn(n.text, false, "🔊 شنیدن") + K.sayBtn(n.text, true, "🐢 آهسته") + '<button class="btn ghost" data-p4="story-fa">' + (ST.showFa ? "پنهان کردن ترجمه" : "ترجمهٔ فارسی") + '</button></div>' +
      (ST.showFa ? '<div class="muted small story-fa">' + esc(n.fa) + '</div>' : "") +
      (ST.word ? '<div class="word-pop" id="word-pop"><b class="en" dir="ltr">' + esc(ST.word.w) + '</b>' + K.audioBtns(ST.word.w) + (ST.word.v ? ' — ' + esc(ST.word.v.fa) + ' <span class="ipa">' + esc(ST.word.v.ipaUs) + '</span>' : ' <span class="muted small">معنی این کلمه در بانک واژگان نیست.</span>') + '</div>' : '<p class="small muted">روی هر کلمهٔ انگلیسی بزن تا معنی و تلفظش را ببینی.</p>') +
      '</div>' +
      (n.end ? '<div class="card" style="text-align:center"><div class="big-emoji">' + (n.good ? "🌟" : "💡") + '</div><button class="btn pri block" data-p4="story-quiz">رفتن به سؤال‌های درک مطلب</button></div>'
        : '<div class="card"><h3>چه کار می‌کنی؟</h3>' + n.choices.map((c, i) => '<button class="btn block choice-btn" data-p4="story-choice" data-i="' + i + '"><span class="en" dir="ltr">' + esc(c.en) + '</span><span class="small muted">' + esc(c.fa) + '</span></button>').join("") + '</div>');
  }
  K.render(K.topBar(st.titleFa, "teen") + body);
}

/* ================= home & settings blocks ================= */
window.LinguaP4HomeHtml = function () {
  const p = K.P, s = P4();
  checkBadges();
  const items = planItems(s);
  const done = items.filter(i => i.cur >= i.goal).length;
  return '<div class="card" id="p4-home"><div class="row" style="justify-content:space-between"><h3>برنامه و پیشرفت</h3><span class="small">🏅 ' + num(s.xp) + ' XP · 🔥 ' + num(studyStreak(s)) + '</span></div>' +
    '<div class="small muted">برنامهٔ امروز (' + num(s.plan.minutes) + ' دقیقه): ' + num(done) + ' از ' + num(items.length) + ' کار انجام شده · مطالعهٔ امروز: ' + num(studyMinutes(s, dayKey())) + ' دقیقه</div><div class="bar"><i style="width:' + (done / items.length * 100) + '%"></i></div>' +
    '<div class="grid2 tiles" style="margin-top:10px">' +
    '<button class="tile" data-go="dashboard"><span class="tic">📊</span><b>داشبورد پیشرفت</b><span class="small muted">نمودارها و مهارت‌ها</span></button>' +
    '<button class="tile" data-go="plan"><span class="tic">🗓️</span><b>برنامهٔ روزانه</b><span class="small muted">۱۰ تا ۶۰ دقیقه</span></button>' +
    '<button class="tile" data-go="rewards"><span class="tic">🏅</span><b>پاداش‌ها</b><span class="small muted">نشان‌ها و مأموریت‌ها</span></button>' +
    '<button class="tile" data-go="focus"><span class="tic">🎧</span><b>استودیوی تمرکز</b><span class="small muted">موسیقی و زمان‌سنج</span></button>' +
    (p.kind === "teen" ? '<button class="tile" data-go="teen"><span class="tic">🎨</span><b>بخش نوجوان</b><span class="small muted">بازی و داستان</span></button>' : '<button class="tile" data-go="parent"><span class="tic">👨‍👩‍👧</span><b>گزارش فرزند</b><span class="small muted">پیشرفت پروفایل نوجوان</span></button>') +
    '</div></div>';
};
window.LinguaP4SettingsHtml = function () {
  const p = K.P;
  return '<div class="card" id="p4-settings"><h3>ظاهر و زبان</h3>' +
    '<div class="switch"><span>حالت نمایش</span><span class="seg"><button type="button" data-p4="theme" data-v="dark" class="' + (p.settings.theme !== "light" ? "on" : "") + '">🌙 تاریک</button><button type="button" data-p4="theme" data-v="light" class="' + (p.settings.theme === "light" ? "on" : "") + '">☀️ روشن</button></span></div>' +
    '<div class="switch"><span>زبان رابط / Interface language</span><span class="seg"><button type="button" data-p4="lang" data-v="fa" class="' + (p.settings.lang !== "en" ? "on" : "") + '">فارسی</button><button type="button" data-p4="lang" data-v="en" class="' + (p.settings.lang === "en" ? "on" : "") + '">English</button></span></div>' +
    '<p class="small muted">زبان انگلیسی منوها، دکمه‌ها و عنوان‌ها را انگلیسی و جهت صفحه را چپ‌به‌راست می‌کند. متن درس‌ها و معنی‌ها برای یادگیری دوزبانه فارسی می‌مانند.</p></div>';
};

/* ================= routes & events ================= */
window.LinguaPhase4Routes = {};
const P4_ROUTES = {
  dashboard: () => screenDashboard(),
  plan: () => screenPlan(),
  rewards: () => screenRewards(),
  parent: () => screenParent(),
  focus: () => screenFocus(),
  teen: () => screenTeen(),
  game: () => screenGame(),
  story: () => screenStory()
};
async function p4Click(e) {
  const b = e.target.closest("[data-p4]");
  if (!b) return false;
  const a = b.getAttribute("data-p4");
  const p = K.P; const s = p ? P4() : null; const f = focusSettings();
  if (a === "theme") { p.settings.theme = b.getAttribute("data-v"); await K.save(); K.applyTheme(); K.route(); return true; }
  if (a === "lang") { p.settings.lang = b.getAttribute("data-v"); await K.save(); K.applyTheme(); K.route(); return true; }
  if (a === "amb-toggle") {
    if (Amb.playing) { Amb.stop(); f.on = false; } else { if (Amb.start(f.sound)) f.on = true; }
    await saveFocus(); K.route(); return true;
  }
  if (a === "amb-pick") { f.sound = b.getAttribute("data-v"); if (Amb.playing) Amb.start(f.sound); await saveFocus(); K.route(); return true; }
  if (a === "dnd-toggle") { f.dnd = !f.dnd; await saveFocus(); K.route(); return true; }
  if (a === "timer-start") { timerStart(+b.getAttribute("data-v"), "", false); screenFocus(); return true; }
  if (a === "timer-pomo") { Timer.mode = "study"; Timer.cycles = 0; timerStart(25, "مطالعه", true); screenFocus(); return true; }
  if (a === "timer-custom") { const v = +((document.getElementById("timer-custom") || {}).value); if (!(v >= 1 && v <= 180)) { toast("عددی بین ۱ تا ۱۸۰ دقیقه وارد کن."); return true; } timerStart(v, "", false); screenFocus(); return true; }
  if (a === "timer-pause") { timerPause(); screenFocus(); return true; }
  if (a === "timer-resume") { timerResume(); screenFocus(); return true; }
  if (a === "timer-reset") { timerReset(); screenFocus(); return true; }
  if (a === "plan-min") { s.plan.minutes = +b.getAttribute("data-v"); await K.save(); screenPlan(); return true; }
  if (a === "plan-go") {
    const v = b.getAttribute("data-v");
    if (v.startsWith("lesson:")) { document.querySelector('[data-lesson="' + v.split(":")[1] + '"]'); startLessonById(v.split(":")[1]); return true; }
    if (v.startsWith("quiz:") || v.startsWith("exam:")) { await K.go("level", { level: K.currentPathLevel().id }); return true; }
    await K.go(v); return true;
  }
  if (a === "claim") {
    const kind = b.getAttribute("data-kind");
    const list = kind === "daily" ? dailyMissions(s) : weeklyMissions(s);
    const m = list.find(x => x.id === b.getAttribute("data-id"));
    const cm = claimedMap(s, kind);
    if (!m || cm[m.id] || m.cur < m.goal) return true;
    cm[m.id] = Date.now(); addXp(m.xp, "mission"); await K.save();
    screenRewards();
    if (!dnd()) { chimeSmall(); K.celebrate("پاداش دریافت شد!", "+" + num(m.xp) + " XP برای «" + m.fa + "»", false); }
    return true;
  }
  if (a === "teen-theme") { s.teenTheme = b.getAttribute("data-v"); await K.save(); applyTeenTheme(); screenTeen(); return true; }
  if (a === "game") { startGame(b.getAttribute("data-v")); return true; }
  if (a === "m-en") { G.sel = b.getAttribute("data-id"); K.Audio.speak(K.VBY[G.sel].word, false); screenGame(); return true; }
  if (a === "m-fa") {
    const id = b.getAttribute("data-id");
    if (!G.sel) { toast("اول یک کلمهٔ انگلیسی را انتخاب کن."); return true; }
    if (G.sel === id) { G.matched[id] = true; G.score++; G.sel = null; }
    else { G.mistakes++; toast("این جفت درست نیست."); G.sel = null; screenGame(); return true; }
    screenGame();
    if (Object.keys(G.matched).length === G.rounds[G.r].length) {
      setTimeout(async () => { G.r++; G.matched = {}; if (G.r >= G.rounds.length) return finishGame(); G.right = K.shuffle(G.rounds[G.r]); screenGame(); }, 500);
    }
    return true;
  }
  if (a === "b-pick") { const x = G.bank[+b.getAttribute("data-i")]; if (!x.used) { x.used = true; G.picked.push(x); } screenGame(); return true; }
  if (a === "b-unpick") { const x = G.picked.splice(+b.getAttribute("data-i"), 1)[0]; if (x) x.used = false; screenGame(); return true; }
  if (a === "b-check") {
    if (!G.picked.length) { toast("اول کلمه‌ها را بچین."); return true; }
    const ans = G.picked.map(x => x.w).join(" ").toLowerCase();
    const want = G.sents[G.i].words.join(" ").toLowerCase();
    G.ok = ans === want; if (G.ok) G.score++; G.checked = true;
    K.recordAttempt("گرامر", G.ok, null); await K.save();
    screenGame(); return true;
  }
  if (a === "b-next") { G.i++; G.picked = []; G.checked = false; if (G.i >= G.sents.length) return finishGame(); G.bank = K.shuffle(G.sents[G.i].words.map((w, i) => ({ w, i, used: false }))); screenGame(); return true; }
  if (a === "l-pick") { const q = G && G.qs && G.qs[G.i]; if (!q || !q.v) return true; if (q.choice != null) return true; q.choice = +b.getAttribute("data-j"); const ok = q.opts[q.choice].id === q.v.id; if (ok) G.score++; K.recordAttempt("شنیدار", ok, null); await K.save(); screenGame(); return true; }
  if (a === "l-next") { G.i++; if (G.i >= G.qs.length) return finishGame(); screenGame(); const nq = G.qs[G.i]; if (nq && nq.v) setTimeout(() => K.Audio.speak(nq.v.word, false), 300); return true; }
  if (a === "story") { const st = storyById(b.getAttribute("data-id")); if (!st) return true; ST = { id: st.id, node: st.start, phase: "read", showFa: false, word: null, qi: 0, correct: 0, choice: null, path: [] }; await K.go("story"); return true; }
  if (a === "story-choice") { const st = storyById(ST.id); const n = st.nodes[ST.node]; const c = n.choices[+b.getAttribute("data-i")]; ST.path.push(ST.node); ST.node = c.next; ST.word = null; screenStory(); return true; }
  if (a === "story-fa") { ST.showFa = !ST.showFa; screenStory(); return true; }
  if (a === "tap-word") { const w = b.getAttribute("data-w"); ST.word = { w, v: lookupWord(w) }; K.Audio.speak(w, false); screenStory(); return true; }
  if (a === "story-quiz") { ST.phase = "quiz"; ST.qi = 0; ST.choice = null; ST.correct = 0; screenStory(); return true; }
  if (a === "sq-pick") { const st = storyById(ST.id); if (ST.choice != null) return true; ST.choice = +b.getAttribute("data-j"); const ok = ST.choice === st.quiz[ST.qi].answer; if (ok) ST.correct++; K.recordAttempt("خواندن", ok, null); await K.save(); screenStory(); return true; }
  if (a === "sq-next") { ST.qi++; ST.choice = null; if (ST.qi >= storyById(ST.id).quiz.length) { window.LinguaP4.event("story", { id: ST.id }); } screenStory(); return true; }
  return false;
}
function startLessonById(id) {
  // reuse the lesson button handler by simulating a click on a generated element
  const btn = document.createElement("button");
  btn.setAttribute("data-lesson", id); btn.style.display = "none"; document.body.appendChild(btn); btn.click(); btn.remove();
}

// chain with phase 3 handlers
const prevClick = window.LinguaPhase3Click;
window.LinguaPhase3Click = async function (e) { if (await p4Click(e)) return true; return prevClick ? prevClick(e) : false; };
const prevRoutes = window.LinguaPhase3Routes || {};
Object.keys(P4_ROUTES).forEach(k => { prevRoutes[k] = P4_ROUTES[k]; });
window.LinguaPhase3Routes = prevRoutes;

document.addEventListener("input", async (e) => {
  const el = e.target; const f = focusSettings();
  if (el.id === "amb-vol") { f.ambVol = (+el.value) / 100; Amb.setVolume(f.ambVol); const v = document.getElementById("amb-vol-val"); if (v) v.textContent = num(+el.value) + "٪"; saveFocus(); }
  if (el.id === "voice-vol") { f.voiceVol = (+el.value) / 100; applyVoiceVolume(); const v = document.getElementById("voice-vol-val"); if (v) v.textContent = num(+el.value) + "٪"; saveFocus(); }
});

function applyTeenTheme() {
  const p = K.P;
  if (p && p.kind === "teen") { const s = P4(); const t = TEEN_THEMES.find(x => x.id === s.teenTheme) || TEEN_THEMES[0]; document.documentElement.style.setProperty("--pri", t.a); document.documentElement.style.setProperty("--pri2", t.b); document.documentElement.setAttribute("data-teen-theme", t.id); }
  else { document.documentElement.style.removeProperty("--pri"); document.documentElement.style.removeProperty("--pri2"); document.documentElement.removeAttribute("data-teen-theme"); }
}

/* ================= i18n: Persian <-> English UI ================= */
const I18N = {
  "امروز رد می‌کنم": "Skip today",
  "امروز رد شد": "Skipped today",
  "🎙️ ضبط‌های ماهانهٔ صدا فقط روی همین گوشی ذخیره می‌شوند و داخل فایل پشتیبان نیستند.": "🎙️ Monthly voice recordings are stored only on this phone and are not included in the backup file.",
  "لهجه، سرعت پخش و پد تمرکز": "Accent, playback speed & focus pad",
  "لهجه و سرعت پخش": "Accent and playback speed",
  "پد تمرکز (موسیقی آرام و زمان‌سنج)": "Focus pad (calm music & timer)",
  "خانه": "Home", "مسیر": "Path", "مرور": "Review", "واژگان": "Words", "تنظیمات": "Settings",
  "به LINGUA AI خوش آمدی": "Welcome to LINGUA AI", "آموزش انگلیسی از صفر تا C2 برای فارسی‌زبانان. یک پروفایل را انتخاب کن.": "English from zero to C2 for Persian speakers. Choose a profile.",
  "هر پروفایل پیشرفت، مرورها و آزمون‌های جداگانه دارد و اطلاعات فقط روی همین دستگاه ذخیره می‌شود.": "Each profile has its own progress, reviews and exams. Data is stored only on this device.",
  "زبان‌آموز بزرگسال": "Adult learner", "زبان‌آموز نوجوان": "Teen learner", "سطح تأییدشده:": "Confirmed level:", "هنوز تأیید نشده": "Not confirmed yet", "🔒 رمز دارد": "🔒 PIN protected",
  "تعیین سطح": "Placement test", "آزمون تعیین سطح": "Placement test", "شروع آزمون تعیین سطح": "Start placement test", "از صفر (Pre-A1) شروع می‌کنم": "Start from zero (Pre-A1)",
  "سطح تأییدشده:": "Confirmed level:", "پیشرفت دورهٔ": "Course progress", "تسلط واقعی": "Real mastery", "درس‌ها و آزمون‌های انجام‌شده": "Completed lessons and quizzes", "بعد از چند تمرین سنجیده می‌شود": "Measured after a few graded exercises",
  "برای رسیدن به سطح بعدی": "To reach the next level", "نقاط ضعف اخیر:": "Recent weak points:", "هنوز نقطهٔ ضعفی ثبت نشده است.": "No weak points recorded yet.",
  "واژه‌های در حال یادگیری": "Words in progress", "واژه‌های تثبیت‌شده": "Mastered words", "مرورهای سررسیده": "Reviews due", "روزهای پیاپی": "Day streak", "تسلط به تفکیک مهارت": "Mastery by skill",
  "تمرین گفتاری و معلم": "Speaking practice & tutor", "معلم هوشمند": "Smart tutor", "گفتگوی تعاملی": "Interactive conversation", "آزمایشگاه تلفظ": "Pronunciation lab", "صداهای سخت": "Difficult sounds",
  "فقط گوش دادن": "Listen only", "مثل پادکست": "Like a podcast", "دفترچهٔ خطاها": "Error notebook", "برنامه و پیشرفت": "Plan & progress", "داشبورد پیشرفت": "Progress dashboard", "نمودارها و مهارت‌ها": "Charts & skills",
  "برنامهٔ روزانه": "Daily plan", "۱۰ تا ۶۰ دقیقه": "10 to 60 minutes", "پاداش‌ها": "Rewards", "نشان‌ها و مأموریت‌ها": "Badges & missions", "استودیوی تمرکز": "Focus studio", "موسیقی و زمان‌سنج": "Music & timer",
  "بخش نوجوان": "Teen zone", "بازی و داستان": "Games & stories", "گزارش فرزند": "Child report", "پیشرفت پروفایل نوجوان": "Teen profile progress", "پیشرفت من": "My progress",
  "پروفایل": "Profile", "نام نمایشی": "Display name", "ذخیرهٔ نام": "Save name", "گذاشتن رمز": "Set PIN", "تغییر یا حذف رمز": "Change or remove PIN", "نمایش و صدا": "Display & sound", "لهجهٔ تلفظ": "Pronunciation accent",
  "آمریکایی": "American", "بریتانیایی": "British", "حالت نمایش": "Appearance", "تاریک": "Dark", "روشن": "Light", "🌙 تاریک": "🌙 Dark", "☀️ روشن": "☀️ Light", "زبان رابط": "Interface language", "نمایش ترجمه در گفتگوها": "Show translation in dialogues",
  "بله": "Yes", "خیر": "No", "🔊 آزمایش صدا": "🔊 Test sound", "🐢 آزمایش آهسته": "🐢 Test slow", "تنظیمات گفتار گوشی": "Phone speech settings", "تعیین سطح دوباره": "Retake placement",
  "می‌توانی آزمون تعیین سطح را دوباره بدهی. پیشرفت درس‌ها پاک نمی‌شود.": "You can retake the placement test. Lesson progress is not deleted.",
  "پشتیبان‌گیری و خروجی": "Backup & export", "💾 گرفتن پشتیبان": "💾 Create backup", "📂 بازیابی از فایل": "📂 Restore from file", "📄 خروجی گزارش یادگیری این پروفایل": "📄 Export this profile's learning report",
  "درباره": "About", "ظاهر و زبان": "Appearance & language", "زبان رابط / Interface language": "Interface language",
  "سرور معلم آنلاین (اختیاری)": "Online tutor server (optional)", "نشانی سرور (https)": "Server address (https)", "کد دسترسی": "Access code", "ذخیره": "Save", "بررسی اتصال": "Check connection", "حذف سرور": "Remove server",
  "میکروفون و تشخیص گفتار": "Microphone & speech recognition", "شخصیت معلم": "Tutor persona", "لحن معلم": "Tutor tone", "سرعت گفتار معلم": "Tutor speech speed", "لهجهٔ معلم و تلفظ": "Tutor & pronunciation accent",
  "دوستانه": "Friendly", "رسمی": "Formal", "تشویق‌کننده": "Encouraging", "عادی": "Normal", "آهسته": "Slow", "▶️ عادی": "▶️ Normal", "🐢 آهسته": "🐢 Slow", "🇺🇸 آمریکایی": "🇺🇸 American", "🇬🇧 بریتانیایی": "🇬🇧 British",
  "ادامه": "Continue", "بعدی": "Next", "بررسی": "Check", "شروع": "Start", "بازگشت": "Back", "ارسال": "Send", "معنی این کلمه چیست؟": "What does this word mean?", "نمایش معنی": "Show meaning",
  "یادم نبود": "Forgot", "سخت بود": "Hard", "خوب بود": "Good", "آسان بود": "Easy", "درس تمام شد": "Lesson finished", "بازگشت به سطح": "Back to level", "رفتن به آزمون مرحله": "Go to stage quiz",
  "داشبورد پیشرفت": "Progress dashboard", "پیشرفت دوره در برابر تسلط واقعی": "Course progress vs real mastery", "دقیقه‌های مطالعه در ۷ روز اخیر": "Study minutes in the last 7 days", "جدول سطح‌ها": "Level table",
  "چند دقیقه در روز؟": "How many minutes per day?", "کارهای امروز": "Today's tasks", "زمان مطالعهٔ امروز": "Today's study time", "مأموریت‌های امروز": "Today's missions", "مأموریت‌های این هفته": "This week's missions",
  "دریافت پاداش": "Claim reward", "دریافت شد ✔": "Claimed ✔", "در حال انجام": "In progress", "آخرین امتیازها": "Recent XP", "پاداش‌ها و نشان‌ها": "Rewards & badges",
  "صدای محیطی": "Ambient sound", "▶️ پخش صدا": "▶️ Play sound", "⏸️ خاموش کردن صدا": "⏸️ Stop sound", "حالت مزاحم نشوید": "Do Not Disturb", "⏱️ زمان‌سنج مطالعه": "⏱️ Study timer", "🍅 پومودورو ۲۵/۵": "🍅 Pomodoro 25/5",
  "شروع زمان دلخواه": "Start custom time", "⏸️ مکث": "⏸️ Pause", "▶️ ادامه": "▶️ Resume", "⏹️ پایان": "⏹️ End", "🔊 آزمایش صدای گفتار": "🔊 Test voice",
  "رنگ بخش نوجوان": "Teen zone colour", "بازی‌های آموزشی": "Learning games", "مسابقهٔ واژه‌ها": "Word match", "کلمه و معنی را جفت کن": "Match words and meanings", "جمله‌ساز": "Sentence builder", "کلمه‌ها را مرتب کن": "Put the words in order",
  "شکار شنیداری": "Listening catch", "بشنو و انتخاب کن": "Listen and choose", "نشان‌های من": "My badges", "داستان‌های تعاملی": "Interactive stories", "گفتگوهای روزمرهٔ امن": "Safe everyday conversations",
  "گفتگو با معلم": "Talk with the tutor", "🧑‍🏫 گفتگو با معلم": "🧑‍🏫 Talk with the tutor", "دوباره بازی کن": "Play again", "🔊 پخش": "🔊 Play", "🔁 مرور": "🔁 Review", "📊 پیشرفت من": "📊 My progress", "🗺️ مسیر": "🗺️ Path",
  "گزارش فرزند": "Child report", "فعالیت‌های اخیر": "Recent activity", "نقاط ضعف": "Weak points", "همهٔ سطح‌ها": "All levels", "بانک واژگان": "Word bank", "مرور فاصله‌دار": "Spaced review",
  "یک گفتگو انتخاب کن": "Choose a conversation", "گفتگوی آزاد با معلم": "Free conversation with the tutor", "حالت معلم": "Tutor mode", "معلم آفلاین (همیشه کار می‌کند)": "Offline tutor (always works)",
  "ترجمهٔ فارسی": "Persian translation", "پنهان کردن ترجمه": "Hide translation", "رفتن به سؤال‌های درک مطلب": "Go to comprehension questions", "چه کار می‌کنی؟": "What do you do?", "پایان داستان": "End of story",
  "آفرین!": "Well done!", "عالیه": "Great", "نشان جدید!": "New badge!", "ارتقای سطح!": "Level up!", "پاداش دریافت شد!": "Reward claimed!"
};
const I18N_PREFIX = [
  ["سلام ", "Hello "], ["پیشرفت دورهٔ ", "Course progress "], ["مسیر فعلی: ", "Current path: "], ["ادامه: ", "Continue: "], ["سطح تأییدشده: ", "Confirmed level: "],
  ["وضعیت صدا: ", "Sound status: "], ["در سطح ", "In level "], ["مصرف امروز این پروفایل: ", "Today's usage for this profile: "], ["برنامهٔ امروز (", "Today's plan ("]
];
const PHRASES = [
  ["تسلط", "Mastery"],
  ["و بعد از ۵ پاسخ سنجیده نمایش داده می‌شود.", "and is shown after 5 graded answers."],

  ["میکروفون:", "Microphone:"],
  ["هنگام اولین ضبط پرسیده می‌شود", "asked on the first recording"],
  ["تشخیص گفتار:", "Speech recognition:"],
  ["تشخیص گفتار مرورگر موجود است.", "browser speech recognition is available."],
  ["و بعد از 5 پاسخ سنجیده نمایش داده می‌شود.", "and is shown after 5 graded answers."],
  ["min از", "min of"],

  ["میکروفون: هنگام اولین ضبط پرسیده می‌شود", "Microphone: asked on the first recording"],
  ["تشخیص گفتار: تشخیص گفتار مرورگر موجود است.", "Speech recognition: browser speech recognition is available."],

  ["به LINGUA AI خوش آمدی", "Welcome to LINGUA AI"],
  ["آموزش انگلیسی از صفر تا C2 برای فارسی‌زبانان. یک پروفایل را انتخاب کن.", "English from zero to C2 for Persian speakers. Choose a profile."],
  ["هر پروفایل پیشرفت، مرورها و آزمون‌های جداگانه دارد و اطلاعات فقط روی همین دستگاه ذخیره می‌شود.", "Each profile has its own progress, reviews and exams. Data is stored only on this device."],
  ["زبان‌آموز بزرگسال", "Adult learner"],
  ["زبان‌آموز نوجوان", "Teen learner"],
  ["سطح تأییدشده:", "Confirmed level:"],
  ["هنوز تأیید نشده", "Not confirmed yet"],
  ["مسیر فعلی:", "Current path:"],
  ["پیشرفت دورهٔ", "Course progress"],
  ["تسلط واقعی", "Real mastery"],
  ["درس‌ها و آزمون‌های انجام‌شده", "Completed lessons and quizzes"],
  ["بعد از چند تمرین سنجیده می‌شود", "Measured after a few graded exercises"],
  ["برای رسیدن به سطح بعدی", "To reach the next level"],
  ["هنوز نقطهٔ ضعفی ثبت نشده است.", "No weak points recorded yet."],
  ["نقطهٔ ضعفی ثبت نشده است.", "No weak points recorded yet."],
  ["نقاط ضعف اخیر:", "Recent weak points:"],
  ["واژه‌های در حال یادگیری", "Words in progress"],
  ["واژه‌های تثبیت‌شده", "Mastered words"],
  ["مرورهای سررسیده", "Reviews due"],
  ["روزهای پیاپی", "Day streak"],
  ["تسلط به تفکیک مهارت", "Mastery by skill"],
  ["تمرین گفتاری و معلم", "Speaking practice & tutor"],
  ["معلم هوشمند", "Smart tutor"],
  ["گفتگوی تعاملی", "Interactive conversation"],
  ["آزمایشگاه تلفظ", "Pronunciation lab"],
  ["صداهای سخت", "Difficult sounds"],
  ["فقط گوش دادن", "Listen only"],
  ["مثل پادکست", "Like a podcast"],
  ["دفترچهٔ خطاها", "Error notebook"],
  ["خطا ثبت شده", "errors recorded"],
  ["برنامه و پیشرفت", "Plan & progress"],
  ["داشبورد پیشرفت", "Progress dashboard"],
  ["نمودارها و مهارت‌ها", "Charts & skills"],
  ["برنامهٔ روزانه", "Daily plan"],
  ["۱۰ تا ۶۰ دقیقه", "10 to 60 minutes"],
  ["نشان‌ها و مأموریت‌ها", "Badges & missions"],
  ["استودیوی تمرکز", "Focus studio"],
  ["موسیقی و زمان‌سنج", "Music & timer"],
  ["بخش نوجوان", "Teen zone"],
  ["بازی و داستان", "Games & stories"],
  ["گزارش فرزند", "Child report"],
  ["پیشرفت پروفایل نوجوان", "Teen profile progress"],
  ["پیشرفت من", "My progress"],
  ["نام نمایشی", "Display name"],
  ["ذخیرهٔ نام", "Save name"],
  ["گذاشتن رمز", "Set PIN"],
  ["تغییر یا حذف رمز", "Change or remove PIN"],
  ["نمایش و صدا", "Display & sound"],
  ["لهجهٔ تلفظ", "Pronunciation accent"],
  ["حالت نمایش", "Appearance"],
  ["زبان رابط", "Interface language"],
  ["نمایش ترجمه در گفتگوها", "Show translation in dialogues"],
  ["آزمایش صدا", "Test sound"],
  ["آزمایش آهسته", "Test slow"],
  ["تنظیمات گفتار گوشی", "Phone speech settings"],
  ["تعیین سطح دوباره", "Retake placement"],
  ["تعیین سطح", "Placement test"],
  ["می‌توانی آزمون تعیین سطح را دوباره بدهی. پیشرفت درس‌ها پاک نمی‌شود.", "You can retake the placement test. Lesson progress is not deleted."],
  ["پشتیبان‌گیری و خروجی", "Backup & export"],
  ["گرفتن پشتیبان", "Create backup"],
  ["بازیابی از فایل", "Restore from file"],
  ["خروجی گزارش یادگیری این پروفایل", "Export this profile's learning report"],
  ["سرور معلم آنلاین (اختیاری)", "Online tutor server (optional)"],
  ["نشانی سرور (https)", "Server address (https)"],
  ["کد دسترسی", "Access code"],
  ["بررسی اتصال", "Check connection"],
  ["حذف سرور", "Remove server"],
  ["میکروفون و تشخیص گفتار", "Microphone & speech recognition"],
  ["شخصیت معلم", "Tutor persona"],
  ["لحن معلم", "Tutor tone"],
  ["سرعت گفتار معلم", "Tutor speech speed"],
  ["لهجهٔ معلم و تلفظ", "Tutor & pronunciation accent"],
  ["ظاهر و زبان", "Appearance & language"],
  ["مسیر یادگیری", "Learning path"],
  ["سطح بعدی فقط با قبولی در آزمون پایان سطح قبلی باز می‌شود.", "The next level opens only after you pass the previous level's final exam."],
  ["شروع از صفر", "Start from zero"],
  ["مبتدی", "Beginner"],
  ["مقدماتی", "Elementary"],
  ["متوسط رو به پیشرفته", "Upper intermediate"],
  ["متوسط", "Intermediate"],
  ["پیشرفته", "Advanced"],
  ["بانک واژگان", "Word bank"],
  ["همهٔ سطح‌ها", "All levels"],
  ["جزئیات", "Details"],
  ["چیزی پیدا نشد.", "Nothing found."],
  ["پیشرفت دوره در برابر تسلط واقعی", "Course progress vs real mastery"],
  ["دقیقه‌های مطالعه در ۷ روز اخیر", "Study minutes in the last 7 days"],
  ["جدول سطح‌ها", "Level table"],
  ["چند دقیقه در روز؟", "How many minutes per day?"],
  ["کارهای امروز", "Today's tasks"],
  ["زمان مطالعهٔ امروز", "Today's study time"],
  ["مأموریت‌های امروز", "Today's missions"],
  ["مأموریت‌های این هفته", "This week's missions"],
  ["دریافت پاداش", "Claim reward"],
  ["دریافت شد ✔", "Claimed ✔"],
  ["در حال انجام", "In progress"],
  ["آخرین امتیازها", "Recent XP"],
  ["پاداش‌ها و نشان‌ها", "Rewards & badges"],
  ["صدای محیطی", "Ambient sound"],
  ["پخش صدا", "Play sound"],
  ["خاموش کردن صدا", "Stop sound"],
  ["حالت مزاحم نشوید", "Do Not Disturb"],
  ["زمان‌سنج مطالعه", "Study timer"],
  ["پومودورو ۲۵/۵", "Pomodoro 25/5"],
  ["شروع زمان دلخواه", "Start custom time"],
  ["دقیقهٔ دلخواه", "Custom minutes"],
  ["آزمایش صدای گفتار", "Test voice"],
  ["رنگ بخش نوجوان", "Teen zone colour"],
  ["بازی‌های آموزشی", "Learning games"],
  ["مسابقهٔ واژه‌ها", "Word match"],
  ["کلمه و معنی را جفت کن", "Match words and meanings"],
  ["جمله‌ساز", "Sentence builder"],
  ["کلمه‌ها را مرتب کن", "Put the words in order"],
  ["شکار شنیداری", "Listening catch"],
  ["بشنو و انتخاب کن", "Listen and choose"],
  ["نشان‌های من", "My badges"],
  ["داستان‌های تعاملی", "Interactive stories"],
  ["گفتگوهای روزمرهٔ امن", "Safe everyday conversations"],
  ["گفتگو با معلم", "Talk with the tutor"],
  ["دوباره بازی کن", "Play again"],
  ["فعالیت‌های اخیر", "Recent activity"],
  ["نقاط ضعف", "Weak points"],
  ["مرور فاصله‌دار", "Spaced review"],
  ["یک گفتگو انتخاب کن", "Choose a conversation"],
  ["گفتگوی آزاد با معلم", "Free conversation with the tutor"],
  ["ترجمهٔ فارسی", "Persian translation"],
  ["پنهان کردن ترجمه", "Hide translation"],
  ["رفتن به سؤال‌های درک مطلب", "Go to comprehension questions"],
  ["چه کار می‌کنی؟", "What do you do?"],
  ["پایان داستان", "End of story"],
  ["نشان جدید!", "New badge!"],
  ["ارتقای سطح!", "Level up!"],
  ["پاداش دریافت شد!", "Reward claimed!"],
  ["آمریکایی", "American"],
  ["بریتانیایی", "British"],
  ["تاریک", "Dark"],
  ["روشن", "Light"],
  ["آهسته", "Slow"],
  ["عادی", "Normal"],
  ["دوستانه", "Friendly"],
  ["رسمی", "Formal"],
  ["تشویق‌کننده", "Encouraging"],
  ["پروفایل", "Profile"],
  ["تنظیمات", "Settings"],
  ["درباره", "About"],
  ["ذخیره", "Save"],
  ["ادامه", "Continue"],
  ["بعدی", "Next"],
  ["بررسی", "Check"],
  ["شروع", "Start"],
  ["بازگشت", "Back"],
  ["ارسال", "Send"],
  ["بله", "Yes"],
  ["خیر", "No"],
  ["خانه", "Home"],
  ["مسیر", "Path"],
  ["مرور", "Review"],
  ["واژگان", "Words"],
  ["پاداش‌ها", "Rewards"],
  ["بزرگسال", "Adult"],
  ["نوجوان", "Teen"],
  ["سلام", "Hello"],
  ["دقیقه", "min"],
  ["مرحله", "stages"],
  ["درس", "lessons"],
  ["واژه", "words"],
  ["از", "of"],
  ["حدود", "about"],
  ["مجموع هفته:", "Week total:"],
  ["مجموع:", "Total:"],
  ["امروز:", "today:"],
  ["مطالعهٔ امروز:", "studied today:"],
  ["کار انجام شده", "tasks done"],
  ["سطح امتیاز", "XP level"],
  ["روز پیاپی مطالعه", "day study streak"],
  ["روز پیاپی", "day streak"],
  ["تا سطح امتیاز بعدی:", "To next XP level:"],
  ["هنوز امتیازی نگرفته‌ای.", "No XP yet."],
  ["باز شده", "Unlocked"],
  ["خاموش", "Off"],
  ["زمانی انتخاب نشده", "No timer selected"],
  ["در حال پخش", "Playing"],
  ["در حال شمارش", "Running"],
  ["مکث", "Pause"],
  ["پایان", "End"],
  ["شنیدن متن", "Listen to text"],
  ["شنیدن", "Listen"],
  ["پخش", "Play"],
  ["رمز دارد", "PIN protected"],
  ["آبنباتی", "Candy"],
  ["اقیانوسی", "Ocean"],
  ["غروب", "Sunset"],
  ["نعنایی", "Mint"],
  ["پروفایل نوجوان هنوز ساخته نشده است. فرزندت باید یک بار پروفایل نوجوان را باز کند.", "The teen profile has not been created yet. Open the teen profile once first."],
  ["نمای فقط‌خواندنی برای والد", "Read-only view for the parent"],
  ["گزارش پیشرفت", "Progress report"],
  ["سطح تأییدشده", "Confirmed level"],
  ["مسیر فعلی", "Current path"],
  ["امتیاز", "XP"],
  ["نوع خطا", "error types"],
  ["بار", "times"],
  ["هنوز نشانی باز نشده است.", "No badges unlocked yet."],
  ["فعالیتی ثبت نشده است.", "No activity recorded yet."],
  ["زمان روزانه‌ات را انتخاب کن تا برنامهٔ امروز ساخته شود.", "Choose your daily time to build today's plan."],
  ["درس یا آزمون مسیر", "path lesson or quiz"],
  ["مرور واژه", "word reviews"],
  ["تمرین تلفظ یا شنیداری", "pronunciation/listening drills"],
  ["گفتگو با معلم هوشمند", "tutor conversation"],
  ["دقیقهٔ هدف", "min goal"],
  ["برنامهٔ امروز کامل شد! آفرین.", "Today's plan is complete! Well done."],
  ["بلندی موسیقی تمرکز / صدای محیطی:", "Focus music / ambience volume:"],
  ["بلندی صدای معلم و تلفظ:", "Tutor & pronunciation voice volume:"],
  ["پنهان کردن جشن‌ها و پیام‌های پاداش هنگام مطالعه", "Hide celebrations and reward messages while studying"],
  ["در پایان زمان، یک زنگ ملایم پخش می‌شود.", "A gentle chime plays when the time is up."],
  ["صداهای آرام و کاملاً آفلاین، ساخته‌شده داخل خود برنامه. هیچ فایل اینترنتی یا دارای حق نشر استفاده نشده است.", "Calm, fully offline sounds generated inside the app. No internet or copyrighted audio files are used."],
  ["پد آرام تمرکز", "Soft Focus Pad"],
  ["باران", "Rain"],
  ["موج دریا", "Ocean Waves"],
  ["باد جنگل", "Forest Wind"],
  ["نویز قهوه‌ای گرم", "Warm Brown Noise"],
  ["وضعیت صدا:", "Sound status:"],
  ["پخش با موتور گفتار مرورگر", "playing with the browser speech engine"],
  ["با انتخاب English، منوها، دکمه‌ها و عنوان‌های اصلی انگلیسی و جهت صفحه چپ‌به‌راست می‌شود. متن درس‌ها و معنی‌ها برای یادگیری دوزبانه فارسی می‌مانند.", "Choosing English switches menus, buttons and main titles to English and the page to left-to-right. Lesson text and meanings stay bilingual for learning."],
  ["زبان انگلیسی منوها، دکمه‌ها و عنوان‌ها را انگلیسی و جهت صفحه را چپ‌به‌راست می‌کند. متن درس‌ها و معنی‌ها برای یادگیری دوزبانه فارسی می‌مانند.", "English switches menus, buttons and titles to English and the page to left-to-right. Lesson text and meanings stay bilingual for learning."],
  ["اگر سرور جداگانهٔ خودت را راه انداختی، نشانی آن و کد دسترسی را اینجا وارد کن. کلیدهای سرویس‌های هوش مصنوعی فقط روی همان سرور می‌مانند و هرگز داخل برنامه نیستند. این تنظیم برای کل دستگاه است.", "If you run your own separate server, enter its address and access code here. AI service keys stay only on that server and are never inside the app. This setting is for the whole device."],
  ["حالت آفلاین فعال است", "Offline mode is active"],
  ["سرور آنلاین تنظیم نشده", "no online server configured"],
  ["سقف درخواست روزانه برای هر پروفایل", "Daily request limit per profile"],
  ["مصرف امروز این پروفایل:", "Today's usage for this profile:"],
  ["میکروفون: هنگام اولین ضبط پرسیده می‌شود", "Microphone: asked on the first recording"],
  ["تشخیص گفتار: تشخیص گفتار مرورگر موجود است.", "Speech recognition: browser speech recognition is available."],
  ["سارا — معلم صبور و دقیق", "Sara — patient and precise tutor"],
  ["الکس — معلم پرانرژی و شوخ‌طبع", "Alex — energetic and playful tutor"],
  ["اِما — معلم رسمی و منظم", "Emma — formal and organised tutor"],
  ["پیشرفت دوره یعنی چه مقدار از درس‌ها و آزمون‌ها را گذرانده‌ای. تسلط واقعی از پاسخ‌های سنجیده و بررسی‌های گفتار حساب می‌شود", "Course progress is how much of the lessons and quizzes you have completed. Real mastery is calculated from graded answers and speech checks"],
  ["و بعد از ۵ پاسخ سنجیده نمایش داده می‌شود.", "and is shown after 5 graded answers."],
  ["زمان فقط وقتی حساب می‌شود که برنامه باز است و با آن کار می‌کنی.", "Time is counted only while the app is open and you are using it."],
  ["مهارت گفتار وقتی ثبت می‌شود که تمرین گفتاری سنجیده انجام شود. تلفظ از بررسی‌های گفتار حساب می‌شود.", "Speaking is recorded when a graded speaking exercise is done. Pronunciation comes from speech checks."],
  ["امتیاز فقط با کار واقعی یادگیری داده می‌شود: تمام کردن درس، قبولی در آزمون، مرور واژه‌ها، تمرین تلفظ و اصلاح خطاها. برای ورود به برنامه امتیازی داده نمی‌شود.", "XP is earned only from real learning: finishing lessons, passing quizzes, reviewing words, pronunciation practice and fixing errors. There is no reward just for opening the app."],
  ["نشان‌ها", "Badges"],
  ["سلام ", "Hello "],
  ["ادامه:", "Continue:"],
  ["بیا با بازی و داستان انگلیسی تمرین کنیم. سطح فعلی:", "Let's practise English with games and stories. Current level:"],
  ["من نوکی هستم", "I'm Noki"],
  ["گفتگو با معلم هوشمند با موضوع‌های مدرسه، هنر و طراحی گرافیک.", "Talk with the smart tutor about school, art and graphic design."],
  ["اول یک کلمهٔ انگلیسی و بعد معنی فارسی آن را بزن.", "Tap an English word, then tap its Persian meaning."],
  ["کلمه‌ها را به ترتیب درست بزن تا جمله ساخته شود.", "Tap the words in the correct order to build the sentence."],
  ["گوش کن و معنی درست را انتخاب کن.", "Listen and choose the correct meaning."],
  ["روی هر کلمهٔ انگلیسی بزن تا معنی و تلفظش را ببینی.", "Tap any English word to see its meaning and pronunciation."],
  ["معنی این کلمه در بانک واژگان نیست.", "This word is not in the word bank."],
  ["درک مطلب", "Comprehension"],
  ["سؤال", "Question"],
  ["جملهٔ", "Sentence"],
  ["دور", "Round"],
  ["اشتباه:", "Mistakes:"],
  ["امتیاز:", "Score:"],
  ["عالی بود!", "Excellent!"],
  ["خوب بود، دوباره تمرین کن!", "Good job, practise again!"],
  ["درست! 🌟", "Correct! 🌟"],
  ["نادرست. جملهٔ درست:", "Not quite. The correct sentence is:"],
  ["بازگشت به بخش نوجوان", "Back to teen zone"],
  ["این بخش برای پروفایل نوجوان طراحی شده است.", "This section is designed for the teen profile."],
  ["تمام شده ✅", "Completed ✅"],
  ["استودیوی طراحی گرافیک", "Graphic design studio"],
  ["اولین سفر خارجی", "First trip abroad"],
  ["کافه با دوستان", "Café with friends"],
  ["راز گالری هنری", "Art gallery mystery"],
  ["درس تمام شد", "Lesson finished"],
  ["بازگشت به سطح", "Back to level"],
  ["رفتن به آزمون مرحله", "Go to stage quiz"],
  ["یادم نبود", "Forgot"],
  ["سخت بود", "Hard"],
  ["خوب بود", "Good"],
  ["آسان بود", "Easy"],
  ["مرور هوشمند", "Smart review"],
  ["مرور تمام شد", "Review finished"],
  ["کارت مرور شد.", "cards reviewed."],
  ["الان کارتی برای مرور نداری.", "You have no cards to review right now."],
  ["نمایش معنی", "Show meaning"],
  ["معنی این کلمه چیست؟", "What does this word mean?"],
  ["آزمون پایان سطح", "End-of-level exam"],
  ["آزمون مرحله", "Stage quiz"],
  ["پاسخ درست:", "Correct answer:"],
  ["آفرین! درست است ✅", "Well done! Correct ✅"],
  ["چرا؟", "Why?"],
  ["تاریخچهٔ آزمون‌ها", "Exam history"],
  ["اهداف این سطح", "Goals of this level"],
  ["تسلط واقعی به تفکیک مهارت", "Real mastery by skill"],
  ["آخرین بررسی‌های گفتار", "Recent speech checks"],
  ["جملهٔ تمرین", "Practice sentence"],
  ["جمله‌های تمرین", "Practice sentences"],
  ["فهرست پخش", "Playlist"],
  ["تکرار این جمله: خاموش", "Repeat this sentence: off"],
  ["تکرار این جمله: روشن", "Repeat this sentence: on"],
  ["گوش می‌دهم…", "Listening…"],
  ["بررسی دوباره", "Check again"],
  ["بررسی نوشته", "Check writing"],
  ["توقف", "Stop"],
  ["شروع آزمون تعیین سطح", "Start placement test"],
  ["از صفر (Pre-A1) شروع می‌کنم", "Start from zero (Pre-A1)"],
  ["نتیجهٔ تعیین سطح", "Placement result"],
  ["رفتن به خانه", "Go home"],
  ["درس تمام شد", "Lesson finished"]
];

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
function latinDigits(t) { return t.replace(/[۰-۹]/g, d => String(FA_DIGITS.indexOf(d))).replace(/٪/g, "%"); }
function translateText(t) {
  const trimmed = t.trim();
  if (I18N[trimmed]) return t.replace(trimmed, I18N[trimmed]);
  let out = latinDigits(t);
  const sorted = PHRASES.filter(x => x[0].length >= 6).sort((a, b) => b[0].length - a[0].length);
  for (const [fa, en] of sorted) {
    if (out.indexOf(fa) !== -1) out = out.split(fa).join(en);
  }
  // short labels only when they are the whole text (or whole text plus punctuation/emoji)
  const core = trimmed.replace(/^[\s\p{Emoji_Presentation}\p{Extended_Pictographic}🔁📊🗺️🏠⚙️📚]+/u, "").trim();
  for (const [fa, en] of PHRASES) {
    if (fa.length < 6 && (trimmed === fa || core === fa)) { out = out.replace(fa, en); break; }
  }
  out = out.replace(/(\d+)\s*دقیقهٔ هدف/g, "$1 min goal");
  out = out.replace(/(\d+)\s*دقیقه/g, "$1 min");
  out = out.replace(/(\d+)\s*از\s*(\d+)/g, "$1 of $2");
  out = out.replace(/min\s*از\s*/g, "min of ");
  out = out.replace(/حدود\s*(\d+)/g, "about $1");
  out = out.replace(/سطح\s*(\d+)/g, "level $1");
  out = out.replace(/مرور \(/g, "Review (");
  out = out.replace(/^سلام\s/, "Hello ");
  out = out.replace(/برنامهٔ امروز/g, "Today's plan");
  out = out.replace(/(\d+)\s*واژه/g, "$1 words");
  out = out.replace(/(\d+)\s*مرحله/g, "$1 stages");
  out = out.replace(/(\d+)\s*درس/g, "$1 lessons");
  out = out.replace(/C2\s*تسلط/g, "C2 Mastery");
  out = out.replace(/C2\s*تسلط/g, "C2 Mastery");
  return out;
}
function translateTree(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(n => {
    if (n.parentElement && n.parentElement.closest(".en, [dir=ltr]:not(html)")) return;
    const raw = n.nodeValue;
    if (!raw || !raw.trim()) return;
    if (!/[\u0600-\u06FF۰-۹٪]/.test(raw)) return;
    const next = translateText(raw);
    if (next !== raw) n.nodeValue = next;
  });
  root.querySelectorAll("[placeholder]").forEach(el => {
    const t = el.getAttribute("placeholder");
    const next = translateText(t);
    if (next !== t) el.setAttribute("placeholder", next);
  });
}
window.LinguaP4AfterRender = function () {
  applyTeenTheme();
  const app = document.getElementById("app");
  // focus bar on profile screens (not on profiles chooser)
  if (K.P && !app.querySelector("#focusbar") && K.view.name !== "profiles" && K.view.name !== "home") {
    const top = app.querySelector(".top");
    if (top) top.insertAdjacentHTML("afterend", focusBarHtml());
  }
  if (isEn()) { translateTree(app); document.querySelectorAll(".celebrate").forEach(translateTree); }
  updateTimerDisplays();
};
// translate dynamic popups (celebrations, toasts)
new MutationObserver(() => { if (isEn()) { document.querySelectorAll(".celebrate").forEach(translateTree); const t = document.getElementById("toast"); if (t) translateTree(t); } }).observe(document.body, { childList: true, subtree: true });

loadFocus().then(() => { if (K.P) applyTeenTheme(); });
window.LinguaPhase4Back = function () {
  const name = K.view.name;
  if (name === "game" || name === "story") { K.go("teen"); return true; }
  if (name === "plan" || name === "rewards" || name === "parent") { K.go("dashboard"); return true; }
  if (name === "dashboard" || name === "focus" || name === "teen") { K.go("home"); return true; }
  return false;
};
window.LinguaP4ReloadFocus = async function () { await loadFocus(); };
window.LinguaP4Debug = { storyById,  getGame() { return G; }, getStory() { return ST; },  P4, Amb, Timer, BADGES, planItems, dailyMissions, weeklyMissions, studyStreak, skillStats, focusSettings, teenVocab, I18N, levelUpCelebration, checkBadges };
})();
