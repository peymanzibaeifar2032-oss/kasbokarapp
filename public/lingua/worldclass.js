/* LINGUA AI 3.1.0 — learning upgrades built on what learners of the leading apps credit for real progress:
   1) tap any word + save it with its sentence   2) shadowing studio   3) blind-first listening
   4) mistake bank + weak-spot drill   5) real-life missions   6) five-minute launchpad, streak freeze, can-do ring.
   All new data lives in profile.wc (plus optional fields on SRS cards). Existing data is never rewritten or removed. */
(function () {
"use strict";
const K = window.LinguaCore;
if (!K) return;
const esc = K.esc;
const DAY = 86400000;
const dbg3 = () => window.LinguaPhase3Debug || {};
const dbg4 = () => window.LinguaP4Debug || {};
const master = () => window.LINGUA_MASTER_LESSONS || {};
const isEn = () => !!(K.P && K.P.settings.lang === "en");
const t = (fa, en) => isEn() ? en : fa;
const num = x => isEn() ? String(x) : K.faNum(x);
const enSpan = s => '<span class="en" dir="ltr">' + esc(s) + '</span>';
const words = s => String(s || "").match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || [];
const key = s => K.normEn(s);

/* ================= profile state ================= */
function W(p) {
  p = p || K.P; if (!p) return null;
  if (!p.wc) p.wc = {};
  const w = p.wc;
  if (!w.mistakes) w.mistakes = {};
  if (!w.daily) w.daily = {};
  if (!w.missions) w.missions = {};
  if (!w.freeze) w.freeze = { tokens: 2, used: {}, earnedAt: null };
  if (!w.freeze.used) w.freeze.used = {};
  return w;
}
function dayRec() { const w = W(), k = K.todayKey(); if (!w.daily[k]) w.daily[k] = { ex: 0, rev: 0, mist: 0, speak: 0 }; return w.daily[k]; }
function daily(field, n) { const d = dayRec(); d[field] = (d[field] || 0) + (n || 1); }
function resume(id, part, ex) { if (K.P) W().resume = { id, part, ex }; }

/* ================= dictionary (offline) ================= */
let DICT = null, SENT = null;
function buildDict() {
  DICT = new Map();
  const put = (e, fa, v) => { e = String(e || "").toLowerCase().trim(); if (!e || !fa || DICT.has(e)) return; if (e.length === 1 && e !== "a" && e !== "i") return; DICT.set(e, { fa, v: v || null }); };
  K.VOCAB.forEach(v => put(v.word, v.fa, v));
  const G = window.LINGUA_GLOSSARY || {};
  Object.keys(G).forEach(k => put(k, G[k]));
  (window.LINGUA_READINGS || []).forEach(r => (r.vocab || []).concat(r.idioms || []).forEach(x => put(x.en, x.fa)));
  const single = x => { if (x && typeof x.en === "string" && typeof x.fa === "string") { const e = x.en.replace(/[.!?]/g, "").trim(); if (/^[A-Za-z'-]+$/.test(e)) put(e, x.fa.replace(/[.؟!]/g, "")); } };
  Object.values(master()).forEach(L => { (L.sounds || []).forEach(single); (L.examples || []).forEach(single); ((L.readingPassage || {}).glossary || []).concat(L.supportWords || []).forEach(x => put(x.en, x.fa)); (L.vocab || []).forEach(v => put(v.word, v.fa)); });
}
/* English sentence -> Persian translation, from every bilingual line in the app */
function buildSent() {
  SENT = new Map();
  const put = (e, f) => { const k = key(e); if (k && f && !SENT.has(k)) SENT.set(k, String(f)); };
  const text = (e, f) => { put(e, f); const a = split(e), b = splitFa(f); if (a.length > 1 && a.length === b.length) a.forEach((s, i) => put(s, b[i])); };
  Object.values(master()).forEach(L => {
    (L.examples || []).forEach(x => text(x.en, x.fa));
    ((L.dialogue || {}).lines || []).forEach(x => text(x.en, x.fa));
    ((L.readingPassage || {}).paragraphs || []).forEach(p => p.forEach(x => put(x.en, x.fa)));
    (L.vocab || []).forEach(v => v.collocations.forEach(x => put(x.en, x.fa)));
    (L.nearSynonyms || []).forEach(n => n.pairs.forEach(x => put(x.en, x.fa)));
    ((L.explain || {}).table || []).forEach(b => b.rows.forEach(r => put(r[0], r[1])));
    (L.sounds || []).forEach(x => put(x.en, x.fa));
  });
  (window.LINGUA_DIALOGUES || []).forEach(d => d.turns.forEach(x => text(x.en, x.fa)));
  (window.LINGUA_READINGS || []).forEach(r => text(r.text, r.fa));
  (window.LINGUA_STORIES || []).forEach(s => Object.values(s.nodes).forEach(n => text(n.text, n.fa)));
  K.VOCAB.forEach(v => v.examples.forEach(x => put(x.en, x.fa)));
  K.LEVELS.forEach(L => L.stages.forEach(s => s.lessons.forEach(l => l.steps.forEach(st => {
    (st.items || st.lines || []).forEach(x => x && x.en && text(x.en, x.fa));
    if (st.k === "read") text(st.text, st.fa);
    if (st.k === "speak") put(st.en, st.fa);
  }))));
}
function split(s) { return (String(s || "").replace(/\b(Mr|Mrs|Ms|Dr)\./g, "$1\u0001").match(/[^.!?]+[.!?]+["”»']*|[^.!?]+$/g) || []).map(x => x.replace(/\u0001/g, ".").trim()).filter(Boolean); }
function splitFa(s) { return (String(s || "").match(/[^.!؟?]+[.!؟?]+[»"”]*|[^.!؟?]+$/g) || []).map(x => x.trim()).filter(Boolean); }
function sentenceFa(s) { if (!SENT) buildSent(); return SENT.get(key(s)) || ""; }
function lemmas(w) {
  const c = [], a = x => { if (x.length > 1) c.push(x); };
  if (/'s$/.test(w)) a(w.slice(0, -2));
  if (/ies$/.test(w)) a(w.slice(0, -3) + "y");
  if (/es$/.test(w)) a(w.slice(0, -2));
  if (/[^s]s$/.test(w)) a(w.slice(0, -1));
  if (/ied$/.test(w)) a(w.slice(0, -3) + "y");
  if (/ed$/.test(w)) { a(w.slice(0, -2)); a(w.slice(0, -1)); if (w[w.length - 3] === w[w.length - 4]) a(w.slice(0, -3)); }
  if (/ing$/.test(w)) { a(w.slice(0, -3)); a(w.slice(0, -3) + "e"); if (w[w.length - 4] === w[w.length - 5]) a(w.slice(0, -4)); }
  if (/ly$/.test(w)) { a(w.slice(0, -2)); a(w.slice(0, -1) + "e"); }
  if (/(er|est)$/.test(w)) { const b = w.replace(/(er|est)$/, ""); a(b); a(b + "e"); if (/i$/.test(b)) a(b.slice(0, -1) + "y"); if (b[b.length - 1] === b[b.length - 2]) a(b.slice(0, -1)); }
  return c.filter(x => x.length > 2 || x === "go" || x === "do");
}
/* a single letter ("B") or a spelled name ("S-A-R-A"): show the letter names, not a word meaning */
function letterNames(raw) {
  const s = String(raw || "").trim();
  if (!/^[A-Za-z](-[A-Za-z])*$/.test(s) || /^[ai]$/i.test(s)) return "";
  const abc = {}; Object.values(master()).forEach(L => (L.alphabet || []).forEach(g => g.letters.forEach(x => { abc[x.upper] = x.nameFa; })));
  const names = s.toUpperCase().split("-").map(c => abc[c]);
  return names.every(Boolean) ? (names.length > 1 ? "حرف‌به‌حرف: " : "نام حرف: ") + names.join("، ") : "";
}
function lookup(raw) {
  if (!DICT) buildDict();
  const w = String(raw || "").toLowerCase().replace(/[’‘]/g, "'").replace(/^['-]+|['-]+$/g, "");
  if (!w) return null;
  const letters = letterNames(raw);
  if (letters) return { word: w, base: w, fa: letters, v: null };
  if (DICT.has(w)) return Object.assign({ word: w, base: w }, DICT.get(w));
  for (const b of lemmas(w)) if (DICT.has(b)) return Object.assign({ word: w, base: b }, DICT.get(b));
  if (w.includes("-")) { const parts = w.split("-").map(lookup); if (parts.every(x => x && x.fa)) return { word: w, base: w, fa: parts.map(x => x.fa).join(" + "), v: null }; }
  if (/^[A-Z]/.test(raw)) return { word: w, base: w, fa: t("احتمالاً اسم خاص است (نام شخص یا مکان)", "Probably a proper name"), v: null, name: true };
  return { word: w, base: w, fa: "", v: null };
}

/* ================= overlays (sheet + studio) ================= */
let sheet = null;
function overlay(cls, html) {
  let el = document.getElementById("wc-overlay-" + cls);
  if (!el) { el = document.createElement("div"); el.id = "wc-overlay-" + cls; el.className = "wc-overlay wc-ov-" + cls; document.body.appendChild(el); }
  el.innerHTML = html; el.setAttribute("dir", isEn() ? "ltr" : "rtl");
  return el;
}
function closeSheet() { const el = document.getElementById("wc-overlay-sheet"); if (el) el.remove(); sheet = null; }
function openWord(raw, sentence, fa) {
  const r = lookup(raw); if (!r) return;
  const known = fa || sentenceFa(sentence);
  sheet = { raw: String(raw), r, sentence: String(sentence || "").trim(), fa: known, online: null, busy: false };
  drawSheet();
  K.Audio.speak(sheet.raw, false);
}
function cardId(r) { return r.v ? r.v.id : "w:" + r.base; }
function onlineReady() {
  const d = dbg3(), c = d.onlineCfg || {};
  if (!c.url || !c.code) return false;
  const N = window.LinguaNative;
  if (N && N.networkOnline) { try { return !!N.networkOnline(); } catch (e) { } }
  return navigator.onLine !== false;
}
function markWord(s, w) {
  const i = s.toLowerCase().search(new RegExp("(^|[^a-z'])" + w.toLowerCase().replace(/[^a-z'-]/g, "") + "(?![a-z])"));
  if (i < 0) return esc(s);
  const j = /[a-z']/i.test(s[i]) && s.slice(i, i + w.length).toLowerCase() === w.toLowerCase() ? i : i + 1;
  return esc(s.slice(0, j)) + '<b class="wc-hit">' + esc(s.slice(j, j + w.length)) + '</b>' + esc(s.slice(j + w.length));
}
function drawSheet() {
  const s = sheet; if (!s) return;
  const r = s.r, v = r.v, saved = K.P && K.P.srs[cardId(r)];
  const inCtx = saved && saved.ctx && key(saved.ctx.en) === key(s.sentence);
  overlay("sheet", '<div class="wc-sheet" role="dialog" aria-label="' + t("معنی کلمه", "Word meaning") + '"><div class="wc-grip"></div>' +
    '<div class="row" style="justify-content:space-between"><div><span class="word en" dir="ltr" id="wc-word">' + esc(s.raw) + '</span>' + K.audioBtns(s.raw) + '</div><button class="btn ghost" data-wc="sheet-close" aria-label="' + t("بستن", "Close") + '">✕</button></div>' +
    (v ? '<div class="small"><span class="ipa">' + esc(K.P.settings.accent === "uk" ? v.ipaUk : v.ipaUs) + '</span> <span class="muted">' + esc(v.pronFa || "") + '</span></div>' : "") +
    '<div id="wc-meaning" class="wc-meaning">' + (r.fa ? esc(r.fa) : '<span class="muted small">' + t("معنی این کلمه در واژه‌نامهٔ آفلاین نیست.", "Not in the offline dictionary.") + '</span>') + '</div>' +
    (r.base !== r.word ? '<div class="small muted">' + t("شکل پایه: ", "Base form: ") + enSpan(r.base) + '</div>' : "") +
    (s.sentence ? '<div class="wc-ctx"><div class="en" dir="ltr" id="wc-sentence">' + markWord(s.sentence, s.raw) + '</div>' + K.audioBtns(s.sentence) + (s.fa ? '<div class="muted small">' + esc(s.fa) + '</div>' : "") + '</div>' : "") +
    (s.online ? '<div class="feedback info small" id="wc-online">' + esc(s.online) + '</div>' : "") +
    '<button class="btn block ' + (inCtx ? "" : "pri") + '" data-wc="save-word" id="wc-save"' + (inCtx ? " disabled" : "") + '>' + (inCtx ? t("✅ در مرور هوشمند ذخیره شد", "✅ Saved to smart review") : t("⭐ ذخیره در مرور هوشمند (SRS)", "⭐ Save to smart review (SRS)")) + '</button>' +
    '<div class="row" style="margin-top:8px">' + (s.sentence ? '<button class="btn" data-wc="shadow-one">🗣️ ' + t("سایه‌گویی این جمله", "Shadow this sentence") + '</button>' : "") +
    (onlineReady() ? '<button class="btn" data-wc="word-online"' + (s.busy ? " disabled" : "") + '>🌐 ' + (s.busy ? t("در حال پرسیدن…", "Asking…") : t("معنی در همین جمله", "Meaning in this sentence")) + '</button>' : "") + '</div></div>');
}
async function saveWord() {
  const s = sheet; if (!s || !K.P) return;
  const id = cardId(s.r);
  const ctx = s.sentence ? { en: s.sentence, fa: s.fa || "", form: s.raw } : null;
  const c = K.P.srs[id];
  if (c) { if (ctx) c.ctx = ctx; }
  else {
    const n = K.P.srs[id] = { ef: 2.5, interval: 0, reps: 0, due: Date.now(), lapses: 0, added: Date.now(), last: null };
    if (ctx) n.ctx = ctx;
    if (!s.r.v) n.w = { word: s.r.base, fa: s.r.fa || s.fa || "" };
  }
  await K.save(); drawSheet(); K.toast(t("کلمه با جمله‌اش ذخیره شد.", "Saved with its sentence."));
}
async function tutorRequest(body) {
  const d = dbg3(), p = K.P;
  const quota = (d.onlineCfg && d.onlineCfg.quota) || 300;
  if (d.quotaUsed() >= quota) return { ok: false, quota: true };
  const r = await d.OnlineAI.request("POST", "/tutor", Object.assign({ profileId: p.id, profileKind: p.kind, level: K.currentPathLevel().code }, body));
  if (r.ok && r.data && r.data.ok !== false) { p.online.used[K.todayKey()] = d.quotaUsed() + 1; await K.save(); return { ok: true, data: r.data }; }
  return { ok: false, status: r.status };
}
async function wordOnline() {
  const s = sheet; if (!s || s.busy) return;
  s.busy = true; drawSheet();
  const r = await tutorRequest({ mode: "lesson", messages: [{ role: "user", content: 'Explain in simple Persian (max 3 short sentences) what the word "' + s.raw + '" means in exactly this sentence, and whether it is literal or an idiom: "' + s.sentence + '"' }] });
  if (sheet !== s) return;
  s.busy = false;
  s.online = r.ok ? (r.data.explanationFa || r.data.reply) : t("معلم آنلاین پاسخ نداد. معنی آفلاین بالا را ببین.", "The online tutor did not answer. See the offline meaning above.");
  drawSheet();
}

/* ================= make English words tappable, listening stages, extra buttons ================= */
const NO_TAP = "button,a,summary,input,textarea,select,.answer-box,.tokens,.cmp-words,.bad-text,.word,.wc-nolook,.story-text,[data-letter]";
function examMode() {
  const S = K.S;
  if (document.querySelector('[data-master-part="exam"]')) return true;
  return !!(S && (S.type === "exam" || S.type === "placement" || S.type === "quiz") && ["exam", "placement", "quiz"].includes(K.view.name));
}
function wrapWords(root) {
  root.querySelectorAll(".en").forEach(el => {
    if (el._wc || el.closest(NO_TAP) || el.querySelector("button,.wc-w")) return;
    el._wc = true;
    const full = el.textContent.trim();
    if (!/[A-Za-z]{2}/.test(full) && !/^(I|a|A)$/.test(full)) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(n => {
      if (!/[A-Za-z]/.test(n.nodeValue)) return;
      const box = document.createElement("span");
      box.innerHTML = esc(n.nodeValue).replace(/&(?:#\d+|[a-z]+);|[A-Za-z]+(?:(?:['’]|&#39;|-)[A-Za-z]+)*/g, m => m[0] === "&" ? m : '<span class="wc-w">' + m + '</span>');
      n.replaceWith.apply(n, Array.from(box.childNodes));
    });
  });
}
function contextOf(el, word) {
  const host = el.closest(".en") || el;
  const full = host.textContent.replace(/\s+/g, " ").trim();
  const parts = split(full);
  if (parts.length < 2) return { en: full, fa: sentenceFa(full) };
  // find which sentence holds the tapped element
  const range = document.createRange(); range.setStart(host, 0); range.setEndBefore(el);
  const before = range.toString().replace(/\s+/g, " ").replace(/^ /, "").length;
  let pos = 0, hit = parts[0];
  for (const p of parts) { const at = full.indexOf(p, pos); if (at <= before) hit = p; pos = at + p.length; }
  return { en: hit, fa: sentenceFa(hit) };
}
const stageMem = {};
function audioWorks() { try { const s = K.Audio.status(); return !!(s && s.ready); } catch (e) { return false; } }
function stageOf(k) { return stageMem[k] || (stageMem[k] = audioWorks() ? 1 : 2); }
function listenLines(box) {
  const out = [];
  box.querySelectorAll(".wc-en").forEach(el => {
    if (el.id === "gloss-box") return;
    split(el.textContent.replace(/\s+/g, " ").trim()).forEach(s => out.push({ en: s, fa: sentenceFa(s) }));
  });
  return out;
}
function stageBar(k) {
  const st = stageOf(k);
  const L = [t("۱. فقط گوش بده", "1. Listen only"), t("۲. متن انگلیسی", "2. English text"), t("۳. ترجمهٔ فارسی", "3. Persian too")];
  return '<div class="wc-stages" role="group" aria-label="' + t("مرحلهٔ شنیدن", "Listening stage") + '">' + L.map((x, i) => '<button type="button" data-wc="stage" data-k="' + esc(k) + '" data-n="' + (i + 1) + '" class="' + (st === i + 1 ? "on" : "") + '">' + x + '</button>').join("") + '</div>' +
    '<p class="small muted wc-stage-tip">' + stageTip(st) + '</p>';
}
function stageTip(st) { return st === 1 ? t("اول بدون متن گوش بده و ببین چقدر می‌فهمی. بعد به مرحلهٔ ۲ برو.", "Listen without the text first and see how much you understand. Then go to stage 2.") : st === 2 ? t("حالا متن را ببین و روی هر کلمهٔ ناآشنا بزن.", "Now read along and tap any word you don't know.") : t("ترجمه را فقط برای بررسی نگاه کن، بعد یک بار دیگر بدون متن گوش بده.", "Use the translation to check, then listen once more without text."); }
function applyStage(box, k) {
  const st = stageOf(k);
  box.setAttribute("data-wc-stage", st);
  box.querySelectorAll('[data-wc="stage"]').forEach(b => b.classList.toggle("on", +b.getAttribute("data-n") === st));
  const tip = box.querySelector(".wc-stage-tip"); if (tip) tip.textContent = stageTip(st);
}
function enhance() {
  const app = document.getElementById("app"); if (!app || !K.P) return;
  if (dbg3().applySpeed) dbg3().applySpeed();
  app.querySelectorAll("[data-wc-listen]").forEach(box => {
    const k = box.getAttribute("data-wc-listen");
    if (!box.querySelector(".wc-stages")) {
      const h = box.querySelector("h2,h3");
      const html = '<div class="wc-listen-head">' + stageBar(k) + '<button type="button" class="btn" data-wc="shadow-box">🗣️ ' + t("سایه‌گویی این متن", "Shadow this text") + '</button></div>';
      if (h) h.insertAdjacentHTML("afterend", html); else box.insertAdjacentHTML("afterbegin", html);
      box.querySelectorAll(".wc-en").forEach(el => { if (el.id !== "gloss-box") el.insertAdjacentHTML("beforebegin", '<span class="wc-ph" aria-hidden="true">🎧 • • • •</span>'); });
    }
    applyStage(box, k);
  });
  const ex = app.querySelector('[data-master-part="examples"]');
  if (ex && !ex.querySelector('[data-wc="shadow-ex"]')) ex.querySelector("h2").insertAdjacentHTML("afterend", '<button type="button" class="btn" data-wc="shadow-ex">🗣️ ' + t("سایه‌گویی با این مثال‌ها", "Shadow these examples") + '</button>');
  if (K.view.name === "pronlab" && !app.querySelector("#wc-pron")) { const top = app.querySelector(".top"); const bar = app.querySelector(".audiobar") || top; if (bar) bar.insertAdjacentHTML("afterend", '<div class="card" id="wc-pron"><h3>🗣️ ' + t("استودیوی سایه‌گویی", "Shadowing studio") + '</h3><p class="small muted">' + t("گوش کن، در مکث بلند تکرار کن، و هر جمله را تا روان شدن دوباره بگو.", "Listen, repeat aloud in the pause, and loop a sentence until it flows.") + '</p><button class="btn pri" data-wc="shadow-lesson">' + t("شروع با جمله‌های درس من", "Start with my lesson's sentences") + '</button></div>'); }
  if (K.view.name === "review" && !(K.S && K.S.active) && !app.querySelector("#wc-bank-card")) app.querySelector(".nav").insertAdjacentHTML("beforebegin", bankCard());
  if (!examMode()) wrapWords(app);
}
function bankCard() {
  const a = activeMistakes().length, done = Object.values(W().mistakes).filter(m => m.clearedAt).length;
  return '<div class="card" id="wc-bank-card"><h2>🎯 ' + t("بانک اشتباه‌ها", "Mistake bank") + '</h2><p class="small muted">' + t("هر پاسخ غلط در تمرین، مرور و آزمون خودکار اینجا می‌آید. با دو پاسخ درستِ پشت سر هم پاک می‌شود.", "Every wrong answer lands here automatically. Two correct answers in a row clear it.") + '</p>' +
    '<div class="grid2"><div class="stat"><div class="lbl">' + t("اشتباه فعال", "Active mistakes") + '</div><div class="val" id="wc-active">' + num(a) + '</div></div><div class="stat"><div class="lbl">' + t("رفع‌شده", "Mastered") + '</div><div class="val">' + num(done) + '</div></div></div>' +
    (a ? '<button class="btn pri block" style="margin-top:12px" data-wc="drill">' + t("رفع اشکال هوشمند", "Fix my weak spots") + '</button>' : '<div class="feedback info" style="margin-top:12px">' + t("الان اشتباه فعالی نداری. آفرین!", "No active mistakes right now. Well done!") + '</div>') + '</div>';
}

/* ================= shadowing studio ================= */
let SH = null;
function openShadow(lines, title) {
  lines = (lines || []).filter(l => l && /[A-Za-z]{2}/.test(l.en)).slice(0, 40);
  if (!lines.length) { K.toast(t("جمله‌ای برای سایه‌گویی پیدا نشد.", "No sentences to shadow.")); return; }
  closeSheet(); K.Audio.stop();
  SH = { lines, i: 0, phase: "idle", loop: false, text: true, left: 0, token: 0, title: title || "", spoken: 0, res: null, err: "", listening: false };
  drawShadow();
}
function closeShadow() { if (!SH) return; SH.token++; SH = null; K.Audio.stop(); const V = dbg3().Voice; if (V) V.stopListening(); const el = document.getElementById("wc-overlay-studio"); if (el) el.remove(); }
function lineSecs(s) { return words(s).length / 2.3 / ((K.P && +K.P.settings.rate) || 1) + 0.6; }
function drawShadow() {
  const s = SH; if (!s) return;
  const sp = dbg3().SPEEDS || [0.7, 0.85, 1, 1.15], rate = +K.P.settings.rate || 1;
  if (s.phase === "done") {
    overlay("studio", '<div class="wc-studio"><div class="card" id="wc-shadow-done" style="text-align:center"><div class="big-emoji">🗣️</div><h2>' + t("آفرین! سایه‌گویی تمام شد", "Well done! Shadowing finished") + '</h2><p>' + num(s.spoken) + ' ' + t("بار با صدای بلند تکرار کردی.", "spoken repeats.") + '</p><button class="btn pri block" data-wc="sh-restart">' + t("یک بار دیگر", "Once more") + '</button><button class="btn block" style="margin-top:8px" data-wc="sh-close">' + t("بستن", "Close") + '</button></div></div>');
    return;
  }
  const l = s.lines[s.i];
  const st = s.phase === "play" ? "🔊 " + t("گوش کن…", "Listen…") : s.phase === "gap" ? "🗣️ " + t("حالا تو بگو!", "Your turn — say it!") : t("برای شروع ▶️ را بزن.", "Press ▶️ to start.");
  const V = dbg3().Voice, can = V && V.speechStatus().available;
  overlay("studio", '<div class="wc-studio"><div class="row" style="justify-content:space-between"><b>🗣️ ' + t("استودیوی سایه‌گویی", "Shadowing studio") + '</b><button class="btn ghost" data-wc="sh-close" aria-label="' + t("بستن", "Close") + '">✕</button></div>' +
    '<div class="small muted">' + t("جملهٔ ", "Sentence ") + num(s.i + 1) + t(" از ", " of ") + num(s.lines.length) + '</div>' +
    '<div class="seg wc-speeds" dir="ltr">' + sp.map(v => '<button type="button" data-p3="speed" data-v="' + v + '" class="' + (rate === v ? "on" : "") + '">' + (v === 1 ? "1.0" : v) + 'x</button>').join("") + '</div>' +
    '<div class="card wc-line" style="text-align:center">' + (s.text ? '<div class="en wc-big" dir="ltr" id="wc-sh-en">' + esc(l.en) + '</div>' + (l.fa ? '<div class="muted small">' + esc(l.fa) + '</div>' : "") : '<div class="wc-big" id="wc-sh-en">🎧 • • •</div>') +
    '<div class="wc-phase ' + s.phase + '" id="wc-phase" data-phase="' + s.phase + '">' + st + (s.phase === "gap" ? ' <span id="wc-count">' + num(s.left) + '</span>' : "") + '</div></div>' +
    '<div class="row" style="justify-content:center"><button class="btn" data-wc="sh-prev" aria-label="' + t("قبلی", "Previous") + '">⏮</button><button class="btn pri" data-wc="sh-play" id="wc-sh-play">' + (s.phase === "idle" ? "▶️ " + t("شروع", "Start") : "⏸ " + t("توقف", "Pause")) + '</button><button class="btn" data-wc="sh-next" aria-label="' + t("بعدی", "Next") + '">⏭</button></div>' +
    '<div class="row" style="justify-content:center;margin-top:10px"><button class="btn ' + (s.loop ? "ok" : "") + '" data-wc="sh-loop" id="wc-sh-loop" aria-pressed="' + s.loop + '">🔁 ' + t("تکرار همین جمله", "Loop sentence") + '</button><button class="btn" data-wc="sh-text">' + (s.text ? "🙈 " + t("پنهان کردن متن", "Hide text") : "👁 " + t("نمایش متن", "Show text")) + '</button></div>' +
    '<div class="row" style="justify-content:center;margin-top:10px">' + (can ? '<button class="btn" data-wc="sh-mic"' + (s.listening ? " disabled" : "") + '>🎤 ' + (s.listening ? t("گوش می‌دهم…", "Listening…") : t("بررسی گفتار من (اختیاری)", "Check my speech (optional)")) + '</button>' : '<span class="small muted">' + t("تشخیص گفتار اینجا در دسترس نیست؛ با صدای بلند تکرار کن.", "Speech check is not available here; just repeat aloud.") + '</span>') + '</div>' +
    (s.err ? '<div class="feedback bad small">' + esc(s.err) + '</div>' : "") + (s.res ? dbg3().compareHtml(l.en, s.res) : "") + '</div>');
  wrapWords(document.getElementById("wc-overlay-studio"));
}
function shPlay() {
  const s = SH; if (!s) return; const tok = ++s.token; s.phase = "play"; s.res = null; s.err = ""; drawShadow();
  const line = s.lines[s.i]; let moved = false;
  const gap = () => {
    if (moved || SH !== s || s.token !== tok) return; moved = true;
    s.phase = "gap"; s.left = Math.max(3, Math.ceil(lineSecs(line.en) * 1.3 + 1)); drawShadow();
    const tick = () => {
      if (SH !== s || s.token !== tok) return;
      if (s.listening) { setTimeout(tick, 500); return; }
      s.left--;
      if (s.left > 0) { const c = document.getElementById("wc-count"); if (c) c.textContent = num(s.left); setTimeout(tick, 1000); return; }
      s.spoken++; daily("speak"); K.save();
      if (s.loop) return shPlay();
      if (s.i < s.lines.length - 1) { s.i++; return shPlay(); }
      s.phase = "done"; if (window.LinguaP4) window.LinguaP4.event("listenQuiz", { ok: true }); drawShadow();
    };
    setTimeout(tick, 1000);
  };
  K.Audio.speak(line.en, false, gap);
  setTimeout(gap, (lineSecs(line.en) * 2.2 + 4) * 1000); // safety net if the voice engine never reports the end
}
function shStop() { const s = SH; if (!s) return; s.token++; K.Audio.stop(); s.phase = "idle"; }
async function shMic() {
  const s = SH, V = dbg3().Voice; if (!s || !V) return;
  shStop(); s.err = ""; s.res = null; s.listening = true; drawShadow();
  const ok = await V.startListening("wc-shadow", ev => {
    if (SH !== s) return;
    if (ev.error) { s.listening = false; s.err = V.speechErrorFa(ev.error); drawShadow(); }
    else if (ev.result) {
      s.listening = false; s.res = ev.result; s.spoken++; daily("speak");
      const al = dbg3().alignWords(s.lines[s.i].en, ev.result.text || "").filter(x => x.w);
      if (window.LinguaP4) window.LinguaP4.event("pron", { matched: al.filter(x => x.ok).length, total: al.length || 1 });
      K.save(); drawShadow();
    }
  });
  if (!ok && SH === s) { s.listening = false; drawShadow(); }
}
function lessonLines() {
  const w = W(), nx = K.nextLesson();
  const id = (w.resume && master()[w.resume.id] && w.resume.id) || (nx && nx.lesson && nx.lesson.id);
  const L = master()[id] || Object.values(master())[0]; if (!L) return [];
  const out = []; L.dialogue.lines.forEach(x => split(x.en).forEach(s => out.push({ en: s, fa: sentenceFa(s) })));
  return out.slice(0, 8);
}

/* ================= mistake bank ================= */
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
function mid(q) { return hash((q.kind || "") + "|" + (q.prompt || "") + "|" + (q.right || "") + "|" + (q.audio || "")); }
function activeMistakes() { return Object.values(W().mistakes).filter(m => !m.clearedAt); }
function onAnswer(ok, q, meta) {
  if (!K.P || !q || !q.prompt) return;
  const w = W(), id = mid(q), now = Date.now();
  daily("ex");
  const m = w.mistakes[id];
  if (!ok) {
    const copy = {}; ["kind", "prompt", "semantic", "options", "answer", "answers", "words", "answerText", "meaningFa", "pairs", "audio", "right", "explain", "ctx"].forEach(f => { if (q[f] != null && q[f] !== "") copy[f] = q[f]; });
    if (copy.ctx) copy.ctx = String(copy.ctx).slice(0, 1200);
    w.mistakes[id] = { id, q: copy, src: meta.src, level: meta.level || "", lessonId: meta.lessonId || "", wrong: (m ? m.wrong : 0) + 1, streak: 0, at: m ? m.at : now, lastAt: now, clearedAt: null };
  } else if (m && !m.clearedAt) { credit(m); }
  K.save();
}
function credit(m) { m.streak = (m.streak || 0) + 1; m.lastAt = Date.now(); if (m.streak >= 2) m.clearedAt = Date.now(); return !!m.clearedAt; }
/* one-time import of mistakes that 3.0.0 already stored in masterSrs */
function importOld() {
  const p = K.P, w = W(); if (w.imported) return;
  const R = window.LINGUA_MASTER_REVIEWS || {};
  Object.keys(p.masterSrs || {}).forEach(k => {
    const c = p.masterSrs[k]; if (!c || c.reps >= 2) return;
    const m = /^m:(.+):(ex|exam|comp|rev)-(\d+)$/.exec(k); if (!m) return;
    const n = +m[3]; let q = null, lid = m[1], src = "lesson", ctx = "";
    if (m[2] === "rev") { lid = lid.replace(/-review$/, ""); q = R[lid] && R[lid].questions[n]; src = "review"; }
    else if (master()[lid]) { const L = master()[lid]; if (m[2] === "ex") q = L.exercises[n]; if (m[2] === "exam") { q = L.exam[n]; src = "exam"; } if (m[2] === "comp") { q = L.dialogue.questions[n]; src = "dialogue"; ctx = L.dialogue.lines.map(l => l.sp + ": " + l.en).join("\n"); } }
    // the lesson was rebuilt since this card was saved: keep the learner's own card instead of a different new question
    const rebuilt = m[2] === "rev" ? R[lid] : master()[lid];
    if (rebuilt && rebuilt.deepV2 && (!q || q.prompt !== c.prompt)) { if (!c.prompt || !c.right) return; q = { kind: "free", prompt: c.prompt }; ctx = ""; }
    if (!q) return;
    const item = { kind: q.kind || "mcq", prompt: q.prompt, options: q.options, answer: q.answer, answers: q.answers, words: q.words, answerText: q.answerText, meaningFa: q.meaningFa, right: c.right || q.right || q.show || "", explain: q.explain || c.explain || "", ctx };
    const id = mid(item); if (w.mistakes[id]) return;
    Object.keys(item).forEach(f => { if (item[f] == null || item[f] === "") delete item[f]; });
    w.mistakes[id] = { id, q: item, src, level: "", lessonId: lid, wrong: 1 + (c.lapses || 0), streak: 0, at: c.added || Date.now(), lastAt: c.added || Date.now(), clearedAt: null };
  });
  w.imported = true;
}
let D = null;
function startDrill() {
  const list = activeMistakes().sort((a, b) => b.wrong - a.wrong || a.lastAt - b.lastAt).slice(0, 10);
  D = { queue: list.map(m => m.id), i: 0, seen: {}, st: {}, cleared: 0, answered: 0 };
  K.go("mistakes");
}
const SRC = { lesson: ["تمرین درس", "Lesson exercise"], exam: ["آزمون", "Exam"], review: ["مرور بخش", "Unit review"], dialogue: ["درک گفتگو", "Dialogue"], quiz: ["آزمون مرحله", "Stage quiz"], reading: ["درک مطلب", "Reading"] };
function screenMistakes() {
  if (!D) { K.render(K.topBar(t("بانک اشتباه‌ها", "Mistake bank"), "review") + bankCard() + K.navBar("review")); return; }
  const m = W().mistakes[D.queue[D.i]];
  if (!m) {
    const left = activeMistakes().length, c = D.cleared;
    K.render(K.topBar(t("رفع اشکال هوشمند", "Weak-spot drill"), "review") + '<div class="card" id="wc-drill-done" style="text-align:center"><div class="big-emoji">🎯</div><h2>' + t("تمرین تمام شد", "Drill finished") + '</h2><p>' + num(c) + ' ' + t("اشتباه برای همیشه پاک شد", "mistakes mastered") + ' · ' + num(left) + ' ' + t("مانده", "left") + '</p>' + (left ? '<button class="btn pri block" data-wc="drill">' + t("یک دور دیگر", "One more round") + '</button>' : "") + '<button class="btn block" style="margin-top:8px" data-go="home">' + t("خانه", "Home") + '</button></div>' + K.navBar("review"));
    return;
  }
  const q = m.q, s = D.st, qEn = o => /[A-Za-z]/.test(o) && !/[\u0600-\u06FF]/.test(o);
  let body = "";
  if (q.kind === "mcq" || q.kind === "listen") {
    if (!s.order) s.order = K.shuffle(q.options.map((o, i) => ({ o, i })));
    body = (q.audio ? '<div class="row">' + K.sayBtn(q.audio, false, "🔊 " + t("پخش", "Play"), "pri") + K.sayBtn(q.audio, true, "🐢") + '</div>' : "") + s.order.map(x => '<button class="opt ' + (s.done ? (x.i === q.answer ? "good" : x.i === s.choice ? "wrong" : "") : x.i === s.choice ? "sel" : "") + '" data-wc="d-choice" data-i="' + x.i + '"' + (s.done ? " disabled" : "") + '>' + (qEn(x.o) ? enSpan(x.o) : esc(x.o)) + '</button>').join("");
  } else if (q.kind === "order") {
    if (!s.bank) { s.bank = K.shuffle(q.words.map(w => ({ w }))); s.picked = []; }
    body = (q.meaningFa ? '<p class="small">' + t("معنی فارسی: ", "Persian meaning: ") + esc(q.meaningFa) + '</p>' : "") + '<div class="answer-box" dir="ltr">' + s.picked.map((x, i) => '<button data-wc="d-unpick" data-i="' + i + '"' + (s.done ? " disabled" : "") + '>' + esc(x.w) + '</button>').join("") + '</div><div class="tokens" dir="ltr">' + s.bank.map((x, i) => '<button data-wc="d-pick" data-i="' + i + '"' + (x.used || s.done ? " disabled" : "") + '>' + esc(x.w) + '</button>').join("") + '</div>';
  } else if (q.kind === "match") {
    if (!s.opts) { s.opts = K.shuffle(q.pairs.map(p => p.en)); s.sel = {}; }
    body = q.pairs.map((p, i) => '<div class="switch"><span>' + esc(p.fa) + '</span><select data-wc-match="' + i + '" dir="ltr" style="width:auto"' + (s.done ? " disabled" : "") + '><option value="">—</option>' + s.opts.map(o => '<option' + (s.sel[i] === o ? " selected" : "") + '>' + esc(o) + '</option>').join("") + '</select></div>').join("");
  } else body = '<textarea id="wc-ans" dir="ltr" data-en-answer="1" rows="2" autocapitalize="off" placeholder="' + esc(t("جواب انگلیسی را بنویس یا با میکروفون بگو…", "Write or speak your answer in English…")) + '"' + (s.done ? " disabled" : "") + '>' + esc(s.text || "") + '</textarea>';
  const rt = q.right || "";
  let fb = "";
  if (s.self) fb = '<div class="feedback info">' + t("نمونهٔ درست: ", "Model answer: ") + enSpan(rt) + (rt ? K.audioBtns(rt) : "") + '<div class="small">' + t("جمله‌ات را با نمونه مقایسه کن. معنی و ترتیب کلمه‌ها درست بود؟", "Compare with the model. Were the meaning and word order right?") + '</div><div class="row" style="margin-top:8px"><button class="btn ok" data-wc="d-self" data-ok="1">' + t("درست بود", "It was right") + '</button><button class="btn bad" data-wc="d-self" data-ok="0">' + t("درست نبود", "It was wrong") + '</button></div></div>';
  if (s.done) fb = '<div class="feedback ' + (s.ok ? "good" : "wrong") + '" id="wc-drill-fb"><b>' + (s.ok ? (s.cleared ? t("عالی! این اشتباه برای همیشه پاک شد ✅", "Mastered! This mistake is cleared ✅") : t("درست است ✅ یک بار دیگر درست جواب بدهی پاک می‌شود.", "Correct ✅ One more correct answer clears it.")) : t("هنوز نه ❌", "Not yet ❌")) + '</b>' + (rt ? '<div>' + t("پاسخ درست: ", "Correct answer: ") + (qEn(rt) ? enSpan(rt) + K.audioBtns(rt) : esc(rt)) + '</div>' : "") + (q.explain ? '<div class="small">' + esc(q.explain) + '</div>' : "") + '</div><button class="btn pri block" data-wc="d-next">' + t("بعدی", "Next") + '</button>';
  const src = SRC[m.src] || SRC.lesson, L = master()[m.lessonId];
  K.render(K.topBar(t("رفع اشکال هوشمند", "Weak-spot drill"), "review") + '<div class="progress-top"><i style="width:' + (D.i / D.queue.length * 100) + '%"></i></div><div class="card" id="wc-drill" data-id="' + esc(m.id) + '" data-kind="' + esc(q.kind) + '"><div class="small muted">' + num(D.i + 1) + t(" از ", " of ") + num(D.queue.length) + " · " + t(src[0], src[1]) + (L ? " · " + esc(L.titleFa) : "") + " · " + (m.streak ? "●○" : "○○") + '</div>' +
    (q.ctx ? '<details open><summary>' + t("متن", "Text") + '</summary><p class="en" dir="ltr" style="white-space:pre-line;display:block">' + esc(q.ctx) + '</p></details>' : "") + '<h3>' + esc(q.prompt) + '</h3>' + body + fb + (!s.done && !s.self ? '<button class="btn pri block" style="margin-top:10px" data-wc="d-check"' + (s.busy ? " disabled" : "") + '>' + (s.busy ? t("در حال بررسی…", "Checking…") : t("بررسی", "Check")) + '</button>' : "") + '</div>');
}
async function drillCheck() {
  const m = W().mistakes[D.queue[D.i]], q = m.q, s = D.st, MD = window.LinguaMasterDebug;
  let ok = false;
  if (q.kind === "mcq" || q.kind === "listen") { if (s.choice == null) return K.toast(t("یک گزینه را انتخاب کن.", "Choose an option.")); ok = s.choice === q.answer; }
  else if (q.kind === "order") { if (!s.picked.length) return K.toast(t("کلمه‌ها را به ترتیب انتخاب کن.", "Put the words in order.")); ok = MD.orderOk(s.picked.map(x => x.w).join(" "), q); }
  else if (q.kind === "match") { document.querySelectorAll("[data-wc-match]").forEach(e => { s.sel[e.getAttribute("data-wc-match")] = e.value; }); if (q.pairs.some((p, i) => !s.sel[i])) return K.toast(t("همهٔ جفت‌ها را انتخاب کن.", "Match every pair.")); ok = q.pairs.every((p, i) => s.sel[i] === p.en); }
  else {
    const el = document.getElementById("wc-ans"); s.text = el ? el.value : "";
    if (!s.text.trim()) return K.toast(t("پاسخ را بنویس.", "Write your answer."));
    const list = (q.answers || []).concat(q.right ? [q.right] : []);
    ok = MD.grade(s.text, list) || list.some(a => K.normAny(a) === K.normAny(s.text));
    if (!ok && (q.kind === "free" || MD.maybeParaphrase(q, s.text))) {
      if (onlineReady()) {
        const d = D; s.busy = true; screenMistakes();
        const r = await MD.gradeFree(master()[m.lessonId] || { level: m.level }, q, s.text);
        if (D !== d || d.st !== s) return; s.busy = false;
        if (r && r.graded) return drillDone(m, r.correct);
      }
      s.self = true; screenMistakes(); return;
    }
  }
  drillDone(m, ok);
}
async function drillDone(m, ok) {
  const s = D.st; s.self = false; s.done = true; s.ok = ok; D.answered++; daily("mist");
  if (ok) { if (credit(m)) { s.cleared = true; D.cleared++; } } else { m.streak = 0; m.wrong++; m.lastAt = Date.now(); }
  D.seen[m.id] = (D.seen[m.id] || 0) + 1;
  if (!m.clearedAt && D.seen[m.id] < 4) D.queue.push(m.id);
  const td = K.todayKey(); K.P.activity[td] = (K.P.activity[td] || 0) + 1;
  if (window.LinguaP4) window.LinguaP4.event("srs", {});
  await K.save(); screenMistakes();
}

/* ================= real-life missions ================= */
const MISSIONS = window.LINGUA_MISSIONS || [];
let MS = null;
const nm = s => K.P && K.P.kind === "teen" ? s.replace(/Peyman/g, "Sara").replace(/پیمان/g, "سارا") : s;
function myMissions() { const k = K.P.kind; return MISSIONS.filter(m => m.kind === k || m.kind === "both").concat(MISSIONS.filter(m => m.kind !== k && m.kind !== "both")); }
function screenMissions() {
  const w = W(), k = K.P.kind;
  const card = m => { const d = w.missions[m.id]; return '<button class="tile wc-mission" data-wc="mission" data-id="' + m.id + '"><span class="tic">' + m.icon + '</span><b>' + esc(t(m.fa, m.en)) + '</b><span class="small muted">' + m.level + (d && d.done ? " · ✅" : "") + '</span></button>'; };
  const mine = myMissions().filter(m => m.kind === k || m.kind === "both"), rest = myMissions().filter(m => m.kind !== k && m.kind !== "both");
  K.render(K.topBar(t("مأموریت‌های مکالمهٔ واقعی", "Real-life missions"), "home") + '<p class="muted small">' + t("یک موقعیت انتخاب کن و با حرف زدن یا نوشتن، سه هدف آن را انجام بده.", "Pick a situation and complete its three goals by speaking or writing.") + '</p><div class="grid2 tiles" id="wc-missions">' + mine.map(card).join("") + '</div><h3>' + (k === "teen" ? t("موقعیت‌های بزرگسال", "Adult situations") : t("موقعیت‌های نوجوان", "Teen situations")) + '</h3><div class="grid2 tiles">' + rest.map(card).join("") + '</div>' + K.navBar("home"));
}
function startMission(id) {
  const m = MISSIONS.find(x => x.id === id); if (!m) return;
  MS = { m, step: 0, goals: [false, false, false], msgs: [{ role: "tutor", en: nm(m.steps[0][0]), fa: m.steps[0][1] }], hint: false, tries: 0, busy: false, online: onlineReady(), done: false, listening: false, note: "" };
  K.go("mission"); K.Audio.speak(MS.msgs[0].en, false);
}
function screenMission() {
  const s = MS; if (!s) return screenMissions();
  const m = s.m, stp = m.steps[Math.min(s.step, m.steps.length - 1)];
  const goal = s.goals.indexOf(false), hs = s.online ? (goal >= 0 ? m.steps.find(x => x[2] === goal) : null) : stp;
  const chat = s.msgs.map(x => x.role === "user" ? '<div class="msg user"><div class="en" dir="ltr">' + esc(x.en) + '</div>' + (x.better ? '<div class="wc-native"><span class="tag">✨ ' + (x.model ? t("نمونهٔ طبیعی‌تر (مثل بومی‌ها)", "A natural example (native-like)") : t("اصلاح طبیعی‌تر (مثل بومی‌ها)", "More natural (native-like)")) + '</span><div>' + enSpan(x.better) + K.audioBtns(x.better) + '</div></div>' : "") + (x.why ? '<div class="muted small">' + esc(x.why) + '</div>' : "") + '</div>' : '<div class="msg tutor"><div class="en" dir="ltr">' + esc(x.en) + '</div>' + K.audioBtns(x.en) + (x.fa ? '<details class="small"><summary>' + t("ترجمه", "Translation") + '</summary>' + esc(x.fa) + '</details>' : "") + '</div>').join("");
  K.render(K.topBar(t(m.fa, m.en), "missions") + '<div class="card"><div class="row" style="justify-content:space-between"><b>' + m.icon + ' ' + esc(t(m.sceneFa, m.en)) + '</b></div><div class="small muted" id="wc-mode">' + (s.online ? "🌐 " + t("معلم آنلاین", "Online tutor") : "📴 " + t("حالت راهنمایی‌شدهٔ آفلاین", "Guided offline mode")) + '</div>' +
    '<ul class="list-clean wc-goals" id="wc-goals">' + m.goals.map((g, i) => '<li data-goal="' + i + '" class="' + (s.goals[i] ? "done" : "") + '">' + (s.goals[i] ? "✅" : "⬜") + ' ' + esc(t(g[0], g[1])) + '</li>').join("") + '</ul></div>' +
    '<div class="chat" id="wc-chat">' + chat + '</div>' + (s.note ? '<div class="feedback info small" id="wc-note">' + esc(s.note) + '</div>' : "") +
    (s.done ? '<div class="card" id="wc-mission-done" style="text-align:center"><div class="big-emoji">🏅</div><h2>' + t("مأموریت انجام شد!", "Mission complete!") + '</h2><button class="btn pri block" data-wc="mission" data-id="' + m.id + '">' + t("تکرار برای روان‌تر شدن", "Repeat for fluency") + '</button><button class="btn block" style="margin-top:8px" data-go="missions">' + t("مأموریت‌های دیگر", "Other missions") + '</button></div>'
      : (s.hint && hs ? '<div class="card" id="wc-hints"><b>' + t("می‌توانی این‌طور بگویی:", "You could say:") + '</b>' + hs[3].map((h, i) => '<div class="dialog-line">' + enSpan(nm(h)) + K.audioBtns(nm(h)) + '<div class="muted small">' + esc(nm(hs[4][i])) + '</div><button class="btn small" data-wc="use-hint" data-t="' + esc(nm(h)) + '">' + t("نوشتن در کادر", "Put in box") + '</button></div>').join("") + '</div>' : "") +
      '<div class="card"><textarea id="wc-say" dir="ltr" data-en-answer="1" rows="2" placeholder="' + esc(t("جواب انگلیسی را بنویس یا با میکروفون بگو…", "Write or speak your answer in English…")) + '">' + esc(s.draft || "") + '</textarea><div class="row" style="margin-top:8px"><button class="btn pri" data-wc="m-send"' + (s.busy ? " disabled" : "") + '>' + (s.busy ? t("در حال پاسخ…", "Thinking…") : t("ارسال", "Send")) + '</button><button type="button" class="btn voice-dictate-btn" data-wc="m-mic" data-voice-dictate-for="wc-say"' + (s.listening ? " disabled" : "") + '>' + (s.listening ? t("⏹️ در حال شنیدن… توقف", "⏹️ Listening… Stop") : t("🎤 جواب را بگو", "🎤 Speak answer")) + '</button><button class="btn ghost" data-wc="m-hint">💡 ' + t("راهنمایی", "Hint") + '</button></div></div>'), { preserveScroll: s.msgs.length > 1 });
  if (s.msgs.length > 1 && !s.done && window.LinguaScroll) {
    const lastMsg = document.querySelector(".chat .msg:last-child") || document.getElementById("wc-say");
    if (lastMsg) window.LinguaScroll.centerActive(lastMsg, { scope: "wc-mission:" + m.id, key: String(s.msgs.length) });
  }
}
function has(text, kws) { const n = " " + K.normEn(text) + " "; return kws.some(k => { k = K.normEn(k); return n.includes(" " + k + " ") || (k.length > 3 && n.includes(" " + k)); }); }
function finishIfDone() {
  const s = MS, w = W(); if (s.done || s.goals.includes(false)) return;
  if (!s.online && s.step < s.m.steps.length) return;
  s.done = true; const p = w.missions[s.m.id] || { count: 0 };
  w.missions[s.m.id] = { done: true, count: p.count + 1, at: Date.now() };
  if (window.LinguaP4) window.LinguaP4.event("tutorDone", {});
}
async function missionSend() {
  const s = MS; if (!s || s.busy || s.done) return;
  const el = document.getElementById("wc-say"), text = el ? el.value.trim() : "";
  if (!text) return K.toast(t("اول جمله‌ات را بگو یا بنویس.", "Say or write something first."));
  if (/[\u0600-\u06FF]/.test(text) || !/[A-Za-z]/.test(text)) { s.draft = text; s.note = t("به انگلیسی امتحان کن. «راهنمایی» کمکت می‌کند.", "Try it in English. The hint can help."); s.hint = true; return screenMission(); }
  s.note = ""; s.draft = ""; daily("speak");
  const um = { role: "user", en: text }; s.msgs.push(um);
  if (s.online) {
    s.busy = true; screenMission();
    const r = await missionOnline(text);
    if (MS !== s) return; s.busy = false;
    if (r) {
      um.better = r.better; um.why = r.why; s.goals = s.goals.map((g, i) => g || r.goals[i]); s.hint = false;
      s.msgs.push({ role: "tutor", en: r.reply, fa: "" }); finishIfDone(); await K.save(); screenMission(); K.Audio.speak(r.reply, false); return;
    }
    s.online = false; s.note = t("معلم آنلاین در دسترس نبود؛ مأموریت با راهنمای آفلاین ادامه پیدا می‌کند.", "The online tutor was not available; continuing in guided offline mode.");
    const g = s.goals.indexOf(false); s.step = g < 0 ? s.m.steps.length - 1 : s.m.steps.findIndex(x => x[2] === g);
  }
  missionOffline(text, um); screenMission(); await K.save();
}
function missionOffline(text, um) {
  const s = MS, st = s.m.steps[s.step], g = st[2];
  const hit = g < 0 ? words(text).length >= 1 : has(text, s.m.goals[g][2]) && words(text).length >= 2;
  if (!hit && s.tries < 1) { s.tries++; s.hint = true; s.note = t("هنوز به هدف نرسیدی: ", "Not there yet: ") + t(s.m.goals[g][0], s.m.goals[g][1]) + t("؛ از راهنمایی کمک بگیر.", ". Use the hint."); return; }
  if (!hit) { s.hint = true; s.note = t("یکی از جمله‌های راهنما را با صدای بلند بگو و بفرست.", "Say one of the hint sentences aloud and send it."); return; }
  if (g >= 0) s.goals[g] = true;
  const natural = nm(st[3][1]); if (K.normEn(natural) !== K.normEn(text)) { um.better = natural; um.model = true; }
  s.step++; s.tries = 0; s.hint = false;
  if (s.step < s.m.steps.length) { const n = s.m.steps[s.step]; s.msgs.push({ role: "tutor", en: nm(n[0]), fa: n[1] }); K.Audio.speak(nm(n[0]), false); }
  else finishIfDone();
}
// The model sometimes ticks a goal too early. Its tick counts when the learner's words support it, or when it is the only new tick for a real sentence.
function judgeGoals(text, goals, had, claim) {
  const n = words(text).length;
  if (!claim) return goals.map(x => n >= 2 && has(text, x[2]));
  const fresh = goals.map((x, i) => !had[i] && claim.includes(String(i + 1))), many = fresh.filter(Boolean).length > 1;
  return goals.map((x, i) => fresh[i] && (has(text, x[2]) || (!many && n >= 3)));
}
async function missionOnline(text) {
  const s = MS, m = s.m;
  const setup = "ROLE-PLAY. You are " + m.role + ". Scene: " + m.en + ". Stay in this role; the learner is a Persian speaker (" + m.level + "). Reply in 1-2 short simple sentences and end with a question that helps the learner reach an open goal. Learner goals: " + m.goals.map((g, i) => (i + 1) + ") " + g[1]).join("; ") + ". Return ONLY JSON with keys: reply (in-role English), corrected (corrected learner sentence or empty), rewrite (how a native speaker would naturally say ONLY the learner's newest message, never an earlier one), explanationFa (one short Persian note about the most important mistake in the newest message, or empty), upgradeFa (exactly GOALS: followed by the numbers of goals the learner's OWN words have clearly achieved so far; a greeting or your own words never count; for example GOALS: 1,3 or GOALS: none).";
  // earlier learner turns go out in their corrected form, so the tutor comments only on the newest one
  const hist = s.msgs.slice(-9).map(x => ({ role: x.role === "user" ? "user" : "assistant", content: x.better || x.en }));
  try {
    const r = await tutorRequest({ mode: "chat", messages: [{ role: "user", content: setup }].concat(hist) });
    if (!r.ok || !r.data.reply) return null;
    const d = r.data, g = /GOALS\s*:\s*([0-9, ]+|none)/i.exec(d.upgradeFa || "");
    let better = d.rewrite || d.corrected || "";
    if (words(text).length < 2 || s.msgs.some(x => x.better && K.normEn(x.better) === K.normEn(better))) better = "";
    return { reply: d.reply, better: better && K.normEn(better) !== K.normEn(text) ? better : "", why: d.explanationFa || "", goals: judgeGoals(text, m.goals, s.goals, g && g[1]) };
  } catch (e) { return null; }
}
async function missionMic() {
  const s = MS, V = dbg3().Voice; if (!s) return;
  if (!V || !V.speechStatus().available) return K.toast(t("تشخیص گفتار اینجا در دسترس نیست. جمله را بلند بگو و بنویس.", "Speech recognition is not available here. Say it aloud and type it."));
  K.Audio.stop(); const el = document.getElementById("wc-say"); s.draft = el ? el.value : ""; s.listening = true; screenMission();
  const ok = await V.startListening("wc-mission", ev => {
    if (MS !== s) return;
    if (ev.error) { s.listening = false; s.note = V.speechErrorFa(ev.error); if (K.view.name === "mission") screenMission(); }
    else if (ev.result) { s.listening = false; s.draft = ev.result.text || ""; if (K.view.name === "mission") screenMission(); }
  });
  if (!ok && MS === s) { s.listening = false; screenMission(); }
}

/* ================= launchpad, streak freeze, can-do ================= */
function activeOn(k) { const p = K.P, d4 = dbg4(); return !!((p.activity || {})[k] || (d4.activeDay && d4.P4 && d4.activeDay(d4.P4(), k)) || (p.p4 && p.p4.days && p.p4.days[k] && ["lessons", "quizzes", "exams", "srs", "pron", "tutor", "games", "stories", "listen"].some(f => p.p4.days[k][f] > 0)) || (p.p4 && p.p4.study && p.p4.study[k] >= 60)); }
function reconcileFreeze() {
  const w = W(), f = w.freeze, today = K.todayKey();
  if (f.checked === today) return;
  f.checked = today;
  const back = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return K.todayKey(d); };
  // earn one protector back for every 5 study days, never more than two
  const all = Object.keys(Object.assign({}, K.P.activity, (K.P.p4 || {}).days, (K.P.p4 || {}).study)).filter(k => k < today && activeOn(k)).length;
  if (f.base == null) f.base = all;
  while (all - f.base >= 5) { f.base += 5; f.tokens = Math.min(2, f.tokens + 1); }
  const missed = []; let n = 1;
  while (n <= 3 && !activeOn(back(n)) && !f.used[back(n)]) { missed.push(back(n)); n++; }
  if (!missed.length || n > 3 || !(activeOn(back(n)) || f.used[back(n)]) || missed.length > f.tokens) return;
  missed.forEach(k => { f.used[k] = true; }); f.tokens -= missed.length; f.notice = today;
}
function streakDays() { const d = dbg4(); return d.studyStreak ? Math.max(d.studyStreak(d.P4()), K.streak()) : K.streak(); }
function canDo(level) {
  const ids = []; level.stages.forEach(s => s.lessons.forEach(l => ids.push(l.id)));
  const list = []; ids.forEach(id => { const L = master()[id]; if (L) L.canDo.forEach(x => list.push({ fa: x, done: !!(K.P.lessons[id] && K.P.lessons[id].done), title: L.titleFa })); });
  return { list, done: list.filter(x => x.done).length, total: list.length };
}
function ring(v, label) {
  const c = 2 * Math.PI * 26;
  return '<svg class="wc-ring" viewBox="0 0 64 64" role="img" aria-label="' + esc(label) + '"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--card2)" stroke-width="7"/><circle cx="32" cy="32" r="26" fill="none" stroke="var(--ok)" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (c * v) + " " + c + '" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor">' + esc(label) + '</text></svg>';
}
function plan() {
  const w = W(), d = dayRec(), p4d = ((K.P.p4 || {}).days || {})[K.todayKey()] || {};
  const due = K.srsDue().length, bad = activeMistakes().length, nx = K.nextLesson();
  const steps = [];
  steps.push({ id: "review", icon: "🔁", text: bad && !due ? t("رفع " + num(Math.min(10, bad)) + " اشتباه", "Fix " + Math.min(10, bad) + (bad === 1 ? " mistake" : " mistakes")) : due ? t("مرور " + num(Math.min(20, due)) + " واژه", "Review " + Math.min(20, due) + (due === 1 ? " word" : " words")) : t("مرور", "Review"), act: due ? "go-srs" : "drill", done: (d.rev + d.mist) >= 5 || (!due && !bad), empty: !due && !bad && !(d.rev + d.mist) });
  steps.push({ id: "lesson", icon: "📘", text: nx ? (nx.kind === "lesson" ? nx.lesson.titleFa : nx.kind === "quiz" ? t("آزمون مرحله", "Stage quiz") : t("آزمون پایان سطح", "Level exam")) : t("همهٔ درس‌ها تمام شده", "All lessons done"), act: "go-lesson", done: !nx || d.ex >= 5 || p4d.lessons > 0 || p4d.quizzes > 0 });
  const odd = Math.floor(new Date().setHours(12) / DAY) % 2 === 1;
  const ms = myMissions(), next = ms.find(m => !(w.missions[m.id] && w.missions[m.id].done)) || ms[0];
  steps.push(odd && next ? { id: "speak", icon: "🎭", text: t("مأموریت: " + next.fa, "Mission: " + next.en), act: "mission", mid: next.id, done: d.speak >= 3 } : { id: "speak", icon: "🗣️", text: t("۲ دقیقه سایه‌گویی", "2-minute shadowing"), act: "shadow-lesson", done: d.speak >= 3 });
  return steps;
}
window.LinguaWCLaunchHtml = function () {
  importOld(); reconcileFreeze(); K.save();
  const w = W(), steps = plan(), next = steps.find(s => !s.done), n = steps.filter(s => s.done).length;
  const L = K.currentPathLevel(), cd = canDo(L), f = w.freeze;
  const btn = next ? '<button class="btn pri block wc-go" id="wc-start" data-wc="' + next.act + '"' + (next.mid ? ' data-id="' + next.mid + '"' : "") + '>▶️ ' + (n ? t("ادامه: ", "Continue: ") : t("شروع: ", "Start: ")) + esc(next.text) + '</button>' : '<div class="feedback good">' + t("برنامهٔ امروز کامل شد. آفرین! 🎉", "Today's plan is complete. Well done! 🎉") + '</div>';
  return '<div class="card wc-launch" id="wc-launch"><div class="wc-launch-head"><div><h2 style="margin-top:0">⚡ ' + t("برنامهٔ ۵ دقیقه‌ای امروز", "Today's 5-minute plan") + '</h2><div class="small" id="wc-streak">🔥 ' + num(streakDays()) + ' ' + t("روز", "days") + ' · 🧊 ' + t("محافظ زنجیره: ", "Streak freeze: ") + num(f.tokens) + '</div></div>' +
    '<button type="button" class="wc-ring-btn" data-go="cando" aria-label="' + t("توانایی‌های من", "My can-do list") + '">' + ring(cd.total ? cd.done / cd.total : 0, L.code) + '<span class="small muted">' + num(cd.done) + '/' + num(cd.total) + ' ' + t("توانایی", "can-do") + '</span></button></div>' +
    (f.notice === K.todayKey() ? '<div class="feedback info small" id="wc-freeze-note">🧊 ' + t("یک روز نبودی، ولی محافظ زنجیره پیشرفتت را نگه داشت. خوش برگشتی!", "You missed a day, but your streak freeze kept your streak. Welcome back!") + '</div>' : "") +
    '<div class="wc-steps">' + steps.map(s => '<span class="' + (s.done ? "done" : s === next ? "now" : "") + '">' + (s.done ? "✅" : s.icon) + ' ' + esc(s.empty ? t("مروری نداری", "No reviews due") : s.text) + '</span>').join("") + '</div>' + btn +
    '<div class="row wc-quick"><button class="btn ghost" data-go="missions">🎭 ' + t("مأموریت‌های مکالمه", "Conversation missions") + '</button>' + (activeMistakes().length ? '<button class="btn ghost" data-wc="drill">🎯 ' + t("رفع اشکال هوشمند", "Fix weak spots") + ' (' + num(activeMistakes().length) + ')</button>' : "") + '</div></div>';
};
function screenCanDo() {
  const cur = K.currentPathLevel().id;
  K.render(K.topBar(t("توانایی‌های من (CEFR)", "My can-do list (CEFR)"), "home") + '<p class="small muted">' + t("هر توانایی با قبولی در آزمون همان درس تیک می‌خورد. این فهرست پیشرفت درس‌هاست؛ سطح رسمی تو با آزمون پایان سطح تأیید می‌شود.", "Each item is ticked when you pass that lesson's test. Your level itself is confirmed by the level exam.") + '</p>' + K.LEVELS.map(L => { const c = canDo(L); return '<details class="card"' + (L.id === cur ? " open" : "") + '><summary><b>' + L.code + '</b> · ' + num(c.done) + t(" از ", " of ") + num(c.total) + '</summary><div class="bar m"><i style="width:' + (c.total ? c.done / c.total * 100 : 0) + '%"></i></div><ul class="list-clean small">' + c.list.map(x => '<li>' + (x.done ? "✅" : "⬜") + ' ' + esc(x.fa) + '</li>').join("") + '</ul></details>'; }).join("") + K.navBar("home"));
}
async function goLesson() {
  const nx = K.nextLesson(), w = W(); if (!nx) return K.go("path");
  if (nx.kind !== "lesson") return K.go("level", { level: nx.level.id });
  const r = w.resume, MD = window.LinguaMasterDebug;
  if (master()[nx.lesson.id] && MD) {
    await K.go("level", { level: nx.level.id }); // so Back from the lesson lands on its level page
    return MD.openAt(nx.lesson.id, r && r.id === nx.lesson.id ? r.part : 0, r && r.id === nx.lesson.id ? r.ex : 0);
  }
  return K.go("level", { level: nx.level.id });
}

/* ================= events ================= */
async function act(a, b) {
  const n = +b.getAttribute("data-i");
  if (a === "sheet-close") return closeSheet();
  if (a === "save-word") return saveWord();
  if (a === "word-online") return wordOnline();
  if (a === "shadow-one") { const s = sheet; return openShadow([{ en: s.sentence, fa: s.fa }]); }
  if (a === "stage") { const k = b.getAttribute("data-k"); stageMem[k] = +b.getAttribute("data-n"); document.querySelectorAll("[data-wc-listen]").forEach(x => { if (x.getAttribute("data-wc-listen") === k) applyStage(x, k); }); return; }
  if (a === "shadow-box") return openShadow(listenLines(b.closest("[data-wc-listen]")));
  if (a === "shadow-ex") { const out = []; b.closest(".card").querySelectorAll(".dialog-line > .en").forEach(e => { const s = e.textContent.trim(); out.push({ en: s, fa: sentenceFa(s) }); }); return openShadow(out); }
  if (a === "shadow-lesson") return openShadow(lessonLines());
  if (a === "sh-close") { closeShadow(); if (K.view.name === "home") K.route(); return; }
  if (SH) {
    if (a === "sh-play") { if (SH.phase === "idle") shPlay(); else { shStop(); drawShadow(); } return; }
    if (a === "sh-next" || a === "sh-prev") { const run = SH.phase !== "idle"; shStop(); SH.res = null; SH.err = ""; SH.i = Math.max(0, Math.min(SH.lines.length - 1, SH.i + (a === "sh-next" ? 1 : -1))); return run ? shPlay() : drawShadow(); }
    if (a === "sh-loop") { SH.loop = !SH.loop; const x = document.getElementById("wc-sh-loop"); x.classList.toggle("ok", SH.loop); x.setAttribute("aria-pressed", SH.loop); return; }
    if (a === "sh-text") { SH.text = !SH.text; return drawShadow(); }
    if (a === "sh-mic") return shMic();
    if (a === "sh-restart") { SH.i = 0; SH.phase = "idle"; return shPlay(); }
  }
  if (a === "drill") return startDrill();
  if (D && D.st) {
    const s = D.st;
    if (a === "d-choice") { s.choice = n; return screenMistakes(); }
    if (a === "d-pick") { const x = s.bank[n]; if (x && !x.used) { x.used = true; s.picked.push(x); } return screenMistakes(); }
    if (a === "d-unpick") { const x = s.picked.splice(n, 1)[0]; if (x) x.used = false; return screenMistakes(); }
    if (a === "d-check") return drillCheck();
    if (a === "d-self") return drillDone(W().mistakes[D.queue[D.i]], b.getAttribute("data-ok") === "1");
    if (a === "d-next") { D.i++; D.st = {}; return screenMistakes(); }
  }
  if (a === "mission") return startMission(b.getAttribute("data-id"));
  if (a === "m-send") return missionSend();
  if (a === "m-mic") return missionMic();
  if (a === "m-hint") { const el = document.getElementById("wc-say"); MS.draft = el ? el.value : ""; MS.hint = !MS.hint; return screenMission(); }
  if (a === "use-hint") { MS.draft = b.getAttribute("data-t"); return screenMission(); }
  if (a === "go-srs") { K.go("review"); return K.startReview(); }
  if (a === "go-lesson") return goLesson();
}
window.addEventListener("click", function (e) {
  const el = e.target; if (!el || !el.closest) return;
  if (el.classList && el.classList.contains("wc-ov-sheet")) { e.stopPropagation(); closeSheet(); return; }
  const w = el.closest(".wc-w,.word-tap,.tw");
  if (w && K.P) {
    e.preventDefault(); e.stopPropagation();
    const txt = (w.getAttribute("data-gloss-word") || w.getAttribute("data-w") || w.textContent).trim(), c = contextOf(w, txt);
    const g = document.getElementById("gloss-box"), r = lookup(txt); if (g && r && w.classList.contains("word-tap")) g.textContent = txt + ": " + (r.fa || "—");
    openWord(txt, c.en, c.fa); return;
  }
  const b = el.closest("[data-wc]");
  if (b) { e.preventDefault(); e.stopPropagation(); if (!b.disabled) act(b.getAttribute("data-wc"), b); return; }
  if (el.closest("[data-practice]")) { closeSheet(); closeShadow(); }
  if (el.closest('[data-go="mistakes"],[data-go="review"]')) D = null;
}, true);
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (sheet) closeSheet(); else if (SH) closeShadow(); } });

/* ================= wiring ================= */
const routes = window.LinguaPhase3Routes || (window.LinguaPhase3Routes = {});
routes.mistakes = screenMistakes; routes.missions = screenMissions; routes.mission = screenMission; routes.cando = screenCanDo;
const prevAfter = window.LinguaP4AfterRender;
window.LinguaP4AfterRender = function () { if (prevAfter) prevAfter(); try { enhance(); } catch (err) { console.error("LINGUA 3.1 enhance:", err); } };
const prevBack = window.linguaBack;
window.linguaBack = function () {
  if (sheet) { closeSheet(); return "stay"; }
  if (SH) { closeShadow(); return "stay"; }
  if (K.view.name === "mission") { MS = null; K.go("missions"); return "stay"; }
  if (K.view.name === "mistakes") { D = null; K.go("review"); return "stay"; }
  return prevBack ? prevBack() : "exit";
};
window.LinguaWC = { version: "3.1.0", onAnswer, daily, resume, lookup, sentenceFa, openWord, openShadow, activeMistakes, startDrill, startMission, plan, canDo, W, split, judgeGoals, get shadow() { return SH; }, get mission() { return MS; }, get drill() { return D; } };
})();
