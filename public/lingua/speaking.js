/* LINGUA AI v3.9.0 — Unified Speaking Studio Hub («مکالمه با صدا»)
 * - Repeat sentences (all 8,749 sentences across Pre-A1..C2, lazy-loaded per level)
 * - Role-play (all 146 dialogues: 125 existing + 21 fresh Stage 1, Guided with text -> Blind without text)
 * - Shadowing, Pronunciation Lab, and AI Coach / Open Roleplay unified under one Hub
 * - Color-coded right/wrong words, slow playback (0.7x), honest word-match label (NEVER "accent evaluation")
 * - Weak sentences & weak sounds saved to profile + Smart Review SRS (deduplicated, backed up & restored)
 * - Lesson pronunciation pass gate with calm mic-unavailable skip fallback
 * - Android hardware Back button closes sub-views / studio cleanly
 */
(function () {
"use strict";
const LV = ["pre_a1", "a1", "a2", "b1", "b2", "c1", "c2"];
const LV_KEY = ["pre-a1", "a1", "a2", "b1", "b2", "c1", "c2"];
const NAME = ["Pre-A1", "A1", "A2", "B1", "B2", "C1", "C2"];
const lvOf = v => LV.indexOf(String(v || "").toLowerCase().replace("-", "_").split(/_?[su]\d/)[0]);

let BANK = null, DLG = [], st = null, hubTab = "repeat", gate = null;

const K = () => window.LinguaCore;
const D = () => window.LinguaPhase3Debug || {};
const usable = s => typeof s === "string" && !/_{2}|[\u0600-\u06FF]/.test(s) && s.trim().split(/\s+/).length >= 3 && s.length <= 180;
const isEnUi = () => !!(K() && K().P && K().P.settings && K().P.settings.lang === "en");
const tr = (faText, enText) => (isEnUi() ? enText : faText);
const fa = n => (K() ? K().faNum(n) : String(n));
const esc = s => (K() ? K().esc(s) : String(s || ""));

function invalidate() { BANK = null; DLG = []; }

function build() {
  if (BANK) return;
  BANK = [];
  DLG = [];
  const seen = new Set();
  const seenDlg = new Set();
  const walk = (o, lv) => {
    if (!o || typeof o !== "object" || o.options) return;
    const own = lvOf(o.level || o.cefr);
    if (own >= 0) lv = own;
    if (Array.isArray(o.lines)) {
      const L = o.lines
        .filter(x => (x && usable(x.en || x.text)) || (x && x.en))
        .map(x => ({
          sp: x.sp || x.speaker || "",
          en: x.en || x.text,
          fa: x.fa || "",
          gender: x.gender || "",
          accent: x.accent || o.accent || ""
        }));
      if (L.length > 1 && L.every(x => x.sp)) {
        const title = o.titleFa || o.title || o.titleEn || L[0].en;
        const key = (o.id || title) + "::" + L.length + "::" + (L[0] && L[0].en ? L[0].en : "");
        if (!seenDlg.has(key)) {
          seenDlg.add(key);
          DLG.push({
            id: o.id || "",
            lv: lv < 0 ? 0 : lv,
            title,
            titleEn: o.titleEn || "",
            accent: o.accent || "",
            isNew: typeof o.id === "string" && o.id.indexOf("sp390-") === 0,
            lines: L
          });
        }
      }
    }
    const en = o.en || o.text;
    if (usable(en) && typeof o.fa === "string" && !seen.has(en)) {
      seen.add(en);
      BANK.push({ en, fa: o.fa, lv: lv < 0 ? 0 : lv });
    }
    for (const k in o) walk(o[k], lvOf(k) >= 0 ? lvOf(k) : lv);
  };
  Object.keys(window).filter(k => /^LINGUA_/.test(k)).forEach(k => walk(window[k], -1));
}

function data() {
  const p = K().P;
  if (!p.speaking) p.speaking = { done: {}, weak: {}, weakSounds: {} };
  if (!p.speaking.done) p.speaking.done = {};
  if (!p.speaking.weak) p.speaking.weak = {};
  if (!p.speaking.weakSounds) p.speaking.weakSounds = {};
  return p.speaking;
}

function detectWeakSounds(alignment) {
  const hits = [];
  alignment.forEach(x => {
    if (!x.w || x.ok) return;
    const w = x.w.toLowerCase();
    if (/th/.test(w)) hits.push("th");
    if (/[vw]/.test(w)) hits.push("v/w");
    if (/sh|ch/.test(w)) hits.push("sh/ch");
    if (/r/.test(w) && /l/.test(w)) hits.push("r/l");
    if (/ing$/.test(w)) hits.push("-ing");
    if (w.length >= 4) hits.push("word:" + w);
  });
  return [...new Set(hits)];
}

function recordWeakToSrs(enText, faText, score, alignment) {
  const d = data();
  const key = String(enText || "").trim();
  if (!key) return;
  if (score >= 80) {
    d.done[key] = { at: Date.now(), score };
    delete d.weak[key];
  } else {
    d.weak[key] = { en: key, fa: faText || "", score, at: Date.now(), tries: ((d.weak[key] && d.weak[key].tries) || 0) + 1 };
    const ws = detectWeakSounds(alignment || []);
    ws.forEach(tag => {
      const prev = d.weakSounds[tag] || { count: 0, examples: [] };
      prev.count = (prev.count || 0) + 1;
      prev.at = Date.now();
      if (prev.examples.indexOf(key) === -1) {
        prev.examples.push(key);
        if (prev.examples.length > 5) prev.examples.shift();
      }
      d.weakSounds[tag] = prev;
    });
    // Push into Smart Review SRS queue (deduplicated) so weak sentences return automatically
    if (window.LinguaSmart && window.LinguaSmart.ingestPhrase) {
      window.LinguaSmart.ingestPhrase({
        en: key,
        fa: faText || "",
        sourceType: "speaking_weak",
        sourceId: "speaking:" + key.slice(0, 32),
        isMistake: true,
        mistakeNoteFa: tr("این جمله در تمرین مکالمه با صدا نیاز به مرور دارد.", "This sentence needs review from Speaking Studio.")
      });
    }
  }
}

function wordMatchHtml(target, res) {
  const alts = (res.alternatives && res.alternatives.length ? res.alternatives : [res.text || ""]).filter(Boolean);
  let best = alts[0] || "", bestOk = -1, bestAlign = [];
  (alts.length ? alts : [""]).forEach(a => {
    const al = D().alignWords(target, a);
    const ok = al.filter(x => x.w && x.ok).length;
    if (ok > bestOk) { bestOk = ok; best = a; bestAlign = al; }
  });
  const words = bestAlign.filter(x => x.w);
  const total = words.length || 1;
  const matched = words.filter(x => x.ok).length;
  const score = Math.round((100 * matched) / total);
  const pills = bestAlign.map(x => {
    if (x.w) {
      const sub = x.ok ? "" : (x.heard ? "<small>" + esc(tr("شنیده شد: ", "heard: ") + x.heard) + "</small>" : "<small>" + esc(tr("جا افتاد", "missed")) + "</small>");
      return '<span class="sp-w ' + (x.ok ? "ok" : "miss") + '">' + esc(x.w) + sub + "</span>";
    }
    return '<span class="sp-w extra">' + esc(x.extra) + "<small>" + esc(tr("اضافه", "extra")) + "</small></span>";
  }).join("");
  const html =
    '<div class="card sp-match-card" style="margin-top:10px">' +
      '<div class="small muted">' + esc(tr("تطبیق کلمات گفته‌شده", "Spoken word match")) + ": <b>" + fa(matched) + " " + esc(tr("از", "of")) + " " + fa(total) + " (" + fa(score) + "٪)</b></div>" +
      '<div class="sp-words" dir="ltr">' + pills + "</div>" +
      '<div class="small muted">' + esc(tr("شنیده‌شده: ", "Recognized: ")) + '<span class="en" dir="ltr">' + esc(best || "—") + "</span></div>" +
      '<div class="feedback info small" style="margin-top:8px">' + esc(tr("سنجش فعلی فقط تطبیق کلمات گفته‌شده است (نه ارزیابی تخصصی لهجه).", "This check measures spoken word match only (not accent evaluation).")) + "</div>" +
    "</div>";
  return { score, matched, total, alignment: bestAlign, best, html };
}

const btn = (a, label, cls, v, extra) =>
  '<button type="button" class="btn ' + (cls || "") + '" data-sp="' + a + '" data-v="' + (v == null ? "" : esc(v)) + '"' + (extra || "") + ">" + label + "</button>";

function box() {
  let el = document.getElementById("sp-studio");
  if (!el) {
    el = document.createElement("div");
    el.id = "sp-studio";
    el.dir = isEnUi() ? "ltr" : "rtl";
    document.body.appendChild(el);
  }
  el.dir = isEnUi() ? "ltr" : "rtl";
  return el;
}

function isOpen() {
  return !!document.getElementById("sp-studio");
}

function stopAll() {
  try { if (K() && K().Audio) K().Audio.stop(); } catch (e) { }
  try { const V = D().Voice; if (V) V.stopListening(); } catch (e) { }
}

function close() {
  stopAll();
  st = null;
  gate = null;
  const el = document.getElementById("sp-studio");
  if (el) el.remove();
  if (K() && K().view && K().view.name === "speaking") K().go("home");
}

function handleBack() {
  if (!isOpen()) return false;
  if (gate) {
    stopAll();
    gate = null;
    const el = document.getElementById("sp-studio");
    if (el) el.remove();
    return true;
  }
  if (st) {
    stopAll();
    st = null;
    menu();
    return true;
  }
  close();
  return true;
}

function tabsHtml() {
  const items = [
    ["repeat", "🗣️ " + tr("تکرار جمله", "Repeat")],
    ["roleplay", "🎭 " + tr("نقش‌آفرینی", "Role-play")],
    ["shadow", "🎙️ " + tr("سایه‌گویی", "Shadowing")],
    ["pronlab", "🔬 " + tr("آزمایشگاه تلفظ", "Pronunciation")],
    ["coach", "🧑‍🏫 " + tr("مربی", "Coach")]
  ];
  return '<div class="sp-tabs" role="tablist">' +
    items.map(it => '<button type="button" class="sp-tab' + (hubTab === it[0] ? " on" : "") + '" data-sp="tab" data-v="' + it[0] + '">' + it[1] + "</button>").join("") +
    "</div>";
}

function speakLine(line, slow) {
  if (!line || !K() || !K().Audio) return;
  const opts = {};
  if (line.accent) opts.accent = line.accent;
  if (line.gender) opts.gender = line.gender;
  K().Audio.speak(line.en, !!slow, () => {}, opts);
}

function menu() {
  build();
  st = null;
  gate = null;
  const d = data();
  const weakCount = Object.keys(d.weak).length;
  const weakSoundKeys = Object.keys(d.weakSounds).filter(k => !k.startsWith("word:"));
  const doneCount = Object.keys(d.done).length;
  const loaderSt = window.LinguaDataLoader ? window.LinguaDataLoader.status() : null;

  let body = "";
  if (hubTab === "repeat") {
    body =
      '<div class="card">' +
        '<p style="margin:0 0 8px">' + fa(doneCount) + " " + esc(tr("جمله را درست گفته‌ای · بانک بارگذاری‌شده:", "sentences matched · loaded bank:")) + " <b>" + fa(BANK.length) + "</b> " + esc(tr("جمله و", "sentences &")) + " <b>" + fa(DLG.length) + "</b> " + esc(tr("مکالمه", "dialogues")) + "</p>" +
        '<div class="row">' +
          btn("weak", "🔁 " + tr("جمله‌های ضعیف", "Weak sentences") + " (" + fa(weakCount) + ")", weakCount ? "pri" : "") +
          (weakSoundKeys.length ? btn("weak-sounds", "🎯 " + tr("صداهای ضعیف", "Weak sounds") + " (" + fa(weakSoundKeys.length) + ")") : "") +
          btn("open-srs", "📚 " + tr("مرور فاصله‌دار (SRS)", "Spaced Review (SRS)")) +
          (window.LinguaTattooShop && window.LinguaTattooShop.voiceHubButtonHtml ? window.LinguaTattooShop.voiceHubButtonHtml() : "") +
        "</div>" +
      "</div>" +
      NAME.map((n, i) => {
        const c = BANK.filter(x => x.lv === i).length;
        const loaded = !loaderSt || loaderSt.loadedLevels.indexOf(LV_KEY[i]) >= 0;
        return '<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 dir="ltr" style="margin:0">' + n + '</h3><span class="small muted">' + (loaded ? fa(c) + " " + esc(tr("جمله آماده", "sentences ready")) : esc(tr("بارگذاری در لحظهٔ باز کردن", "Loads on demand"))) + "</span></div>" +
          '<div class="row" style="margin-top:8px">' +
            btn("rep", "🗣️ " + tr("تکرار جمله‌های", "Repeat") + " " + n, "pri block", i) +
          "</div></div>";
      }).join("");
  } else if (hubTab === "roleplay") {
    body =
      '<div class="card"><p class="small" style="margin:0">' + esc(tr("برنامه نقش طرف مقابل را با صدا می‌گوید و تو جواب می‌دهی — اول با متن، بعد بدون متن.", "The app speaks the other role aloud and you reply — first with text, then without text.")) + "</p></div>" +
      NAME.map((n, i) => {
        const g = DLG.filter(x => x.lv === i);
        const newCnt = g.filter(x => x.isNew).length;
        return '<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><h3 dir="ltr" style="margin:0">' + n + '</h3><span class="small muted">' + fa(g.length) + " " + esc(tr("مکالمه", "dialogues")) + (newCnt ? '<span class="sp-badge-new">' + fa(newCnt) + " " + esc(tr("جدید", "new")) + "</span>" : "") + "</span></div>" +
          '<div class="row" style="margin-top:8px">' +
            btn("roles", "🎭 " + tr("انتخاب مکالمه", "Choose dialogue") + " " + n, "pri block", i) +
          "</div></div>";
      }).join("");
  } else if (hubTab === "shadow") {
    const sample = BANK.slice(0, 6);
    body =
      '<div class="card"><h3>🎙️ ' + esc(tr("تمرین سایه‌گویی (Shadowing)", "Shadowing Practice")) + '</h3><p class="small muted">' + esc(tr("صدای اصلی را بشنو، هم‌زمان یا بلافاصله صدای خودت را ضبط کن و پشت سر هم مقایسه کن.", "Listen to the model, record yourself right after, and compare side by side.")) + "</p></div>" +
      sample.map((item, idx) =>
        '<div class="card"><div class="en" dir="ltr" style="font-weight:700;margin-bottom:4px">' + esc(item.en) + '</div><div class="small muted" style="margin-bottom:8px">' + esc(item.fa) + "</div>" +
        (window.LinguaShadowHtml ? window.LinguaShadowHtml(item.en, "hub-sh-" + idx) : "") +
        "</div>"
      ).join("");
  } else if (hubTab === "pronlab") {
    const pronItems = (window.LINGUA_PRON && window.LINGUA_PRON.sounds) || window.LINGUA_PRON || [];
    const list = Array.isArray(pronItems) ? pronItems : [];
    body =
      (weakSoundKeys.length
        ? '<div class="card"><h3>🎯 ' + esc(tr("صداهای ضعیف شناسایی‌شدهٔ تو", "Your Detected Weak Sounds")) + '</h3><div class="row">' +
          weakSoundKeys.map(k => '<span class="tag">' + esc(k) + " (" + fa(d.weakSounds[k].count) + ")</span>").join("") +
          '</div><div style="margin-top:8px">' + btn("weak-sounds", "🔁 " + tr("تمرین جمله‌های این صداها", "Practice these sounds"), "pri block") + "</div></div>"
        : "") +
      '<div class="card"><h3>🔬 ' + esc(tr("آزمایشگاه تلفظ", "Pronunciation Lab")) + '</h3><p class="small muted">' + esc(tr("تمرین صداهای سخت انگلیسی برای فارسی‌زبانان.", "Targeted English sound drills for Persian speakers.")) + "</p>" +
      btn("go-pronlab", "🔬 " + tr("باز کردن آزمایشگاه کامل تلفظ", "Open Full Pronunciation Lab"), "pri block") + "</div>" +
      list.slice(0, 8).map(s =>
        '<div class="card"><b>' + esc(s.titleFa || s.symbol || s.id) + '</b><div class="small muted">' + esc(s.tipFa || s.descFa || "") + "</div>" +
        (s.words && s.words[0] ? '<div style="margin-top:6px">' + btn("quick-item", "🎤 " + tr("تمرین", "Practice") + ": " + esc(s.words[0].en || s.words[0]), "", s.words[0].en || s.words[0], ' data-sp-fa="' + esc(s.words[0].fa || "") + '"') + "</div>" : "") +
        "</div>"
      ).join("");
  } else if (hubTab === "coach") {
    body =
      '<div class="card"><h3>🎭 ' + esc(tr("نقش‌آفرینی آزاد با معلم هوشمند (۵ تا ۸ نوبت)", "Open AI Roleplay (5–8 turns)")) + '</h3><p class="small muted">' + esc(tr("مکالمهٔ آزاد؛ در پایان ۲ تا ۳ خطای مهم با توضیح فارسی و جملهٔ درست نشان داده و وارد مرور هوشمند می‌شوند. بدون اینترنت تمرین آفلاین جایگزین می‌شود.", "Free conversation with 2–3 key mistake notes added to Smart Review. Offline fallback when offline.")) + "</p>" +
      btn("go-open-roleplay", "🎭 " + tr("شروع نقش‌آفرینی آزاد", "Start Open Roleplay"), "pri block") + "</div>" +
      '<div class="card"><h3>🧑‍🏫 ' + esc(tr("مربی و معلم هوشمند", "AI Tutor & Coach")) + '</h3><p class="small muted">' + esc(tr("گفتگوی تعاملی روی موقعیت‌های واقعی و ثبت اشتباه‌ها.", "Interactive scenario chat with mistake tracking.")) + "</p>" +
      btn("go-tutor", "🧑‍🏫 " + tr("باز کردن معلم هوشمند", "Open AI Tutor"), "block") + "</div>";
  }

  box().innerHTML =
    '<div class="sp-head"><h2 style="margin:0">🎤 ' + esc(tr("مکالمه با صدا", "Voice Conversation")) + "</h2>" + btn("close", "✕ " + tr("بستن", "Close")) + "</div>" +
    '<p class="small muted" style="margin:0 0 8px">' + esc(tr("گوش کن، خودت بگو و ببین کدام کلمه‌ها درست شنیده شد.", "Listen, speak aloud, and see which words matched.")) + "</p>" +
    tabsHtml() +
    body;
}

function roles(lv) {
  build();
  const list = DLG.map((g, i) => ({ g, i })).filter(x => x.g.lv === lv);
  box().innerHTML =
    '<div class="sp-head">' + btn("menu", "→ " + tr("برگشت", "Back")) + '<h2 style="margin:0">' + esc(NAME[lv]) + " — " + esc(tr("مکالمه‌ها", "Dialogues")) + "</h2></div>" +
    list.map(x =>
      '<button type="button" class="btn block" style="text-align:start;margin-bottom:8px" data-sp="dlg" data-v="' + x.i + '">' +
        esc(x.g.title) + (x.g.isNew ? ' <span class="sp-badge-new">' + esc(tr("جدید", "New")) + "</span>" : "") +
        '<div class="small muted">' + fa(x.g.lines.length) + " " + esc(tr("نوبت", "turns")) + "</div>" +
      "</button>"
    ).join("");
}

function pickRole(dlgIdx) {
  const g = DLG[dlgIdx];
  if (!g) return menu();
  const speakers = [...new Set(g.lines.map(x => x.sp))];
  box().innerHTML =
    '<div class="sp-head">' + btn("roles", "→ " + tr("برگشت", "Back"), "", g.lv) + '<h2 style="margin:0">' + esc(g.title) + "</h2></div>" +
    '<div class="card"><h3>' + esc(tr("۱. نقشت را انتخاب کن و با متن شروع کن", "1. Pick your role — Guided (with text)")) + "</h3>" +
    speakers.map(n => btn("role-guided", "📖 " + esc(n) + " (" + tr("با متن", "with text") + ")", "pri block", dlgIdx, ' data-sp-role="' + esc(n) + '"')).join("") +
    "</div>" +
    '<div class="card"><h3>' + esc(tr("۲. حالت بدون متن (چالش واقعی)", "2. Blind mode (without text)")) + "</h3>" +
    speakers.map(n => btn("role-blind", "🙈 " + esc(n) + " (" + tr("بدون متن", "without text") + ")", "block", dlgIdx, ' data-sp-role="' + esc(n) + '"')).join("") +
    "</div>";
}

function start(lines, opts) {
  opts = opts || {};
  if (!lines || !lines.length) return K().toast(tr("جمله‌ای برای تمرین نیست.", "No sentences to practice."));
  st = {
    lines,
    mine: opts.mine || null,
    blind: !!opts.blind,
    dlgIdx: opts.dlgIdx != null ? opts.dlgIdx : null,
    single: !!opts.single,
    i: 0,
    res: null,
    match: null,
    partial: "",
    err: "",
    busy: false,
    show: !opts.blind
  };
  draw();
  play(false);
}

const myTurn = () => !st.mine || st.lines[st.i].sp === st.mine;

function play(slow) {
  if (!st) return;
  const V = D().Voice;
  if (V) V.stopListening();
  if (!myTurn() || !st.mine || slow) speakLine(st.lines[st.i], slow);
}

function draw() {
  if (!st) return;
  const l = st.lines[st.i];
  const V = D().Voice;
  const can = !!(V && V.speechStatus().available);
  const me = myTurn();
  const show = st.show || !me || !!st.res;
  const isLast = st.i + 1 >= st.lines.length;

  box().innerHTML =
    '<div class="sp-head">' +
      (st.single ? btn("close", "✕ " + tr("بستن", "Close")) : btn("menu", "→ " + tr("برگشت", "Back"))) +
      '<span class="small muted">' + fa(st.i + 1) + " " + esc(tr("از", "of")) + " " + fa(st.lines.length) +
        (st.mine ? " · " + (me ? esc(tr("نوبت توست", "Your turn")) : esc(tr("طرف مقابل: ", "Partner: ") + l.sp)) : "") +
        (st.mine ? (st.blind ? " · 🙈 " + esc(tr("بدون متن", "Blind")) : " · 📖 " + esc(tr("با متن", "Guided"))) : "") +
      "</span>" +
    "</div>" +
    '<div class="card" style="text-align:center">' +
      (show ? '<h2 dir="ltr" style="margin:0 0 8px">' + esc(l.en) + "</h2>" : '<h2 style="margin:0 0 8px">' + esc(tr("از روی معنی، انگلیسی‌اش را بگو", "Say it in English from the meaning")) + "</h2>") +
      (l.fa ? '<p class="muted" style="margin:0">' + esc(l.fa) + "</p>" : "") +
    "</div>" +
    '<div class="row" style="margin:8px 0">' +
      btn("say", "🔊 " + tr("شنیدن", "Listen")) +
      btn("say-slow", "🐢 " + tr("پخش آهسته", "Slow")) +
      (show ? "" : btn("show", "👁 " + tr("دیدن متن", "Show text"))) +
    "</div>" +
    (me
      ? (can
          ? (st.busy
              ? '<div class="rec-live"><span class="dot"></span> ' + esc(tr("در حال شنیدن…", "Listening…")) + (st.partial ? ' <span class="en" dir="ltr">' + esc(st.partial) + "</span>" : "") + "</div>" + btn("mic-stop", "⏹️ " + tr("توقف", "Stop"), "bad block")
              : btn("mic", "🎤 " + tr("حالا تو بگو", "Speak now"), "pri block"))
          : '<p class="feedback bad">' + esc(tr("تشخیص گفتار در این مرورگر آماده نیست. بلند تکرار کن.", "Speech recognition is not available in this browser. Repeat aloud.")) + "</p>")
      : "") +
    (st.err ? '<p class="feedback bad">' + esc(st.err) + "</p>" : "") +
    (st.match
      ? '<h3 style="text-align:center;margin:10px 0 4px">' + fa(st.match.score) + "٪ — " + (st.match.score >= 80 ? "✅ " + esc(tr("عالی! قبول", "Great! Passed")) : "🔁 " + esc(tr("دوباره امتحان کن", "Try again"))) + "</h3>" + st.match.html
      : "") +
    '<div style="margin-top:10px">' +
      (isLast && st.mine && !st.blind && st.dlgIdx != null
        ? btn("to-blind", "🔥 " + tr("حالا همین مکالمه را بدون متن انجام بده", "Now try this dialogue without text"), "pri block")
        : "") +
      btn("next", isLast ? tr("پایان تمرین", "Finish") : tr("جملهٔ بعد ←", "Next →"), "block") +
    "</div>";
}

function drawGate() {
  if (!gate) return;
  const item = gate.items[gate.i];
  const V = D().Voice;
  const can = !!(V && V.speechStatus().available);
  box().innerHTML =
    '<div class="sp-head"><h2 style="margin:0">🎤 ' + esc(tr("آزمون کوتاه تلفظ درس", "Lesson Pronunciation Check")) + "</h2>" + btn("gate-close", "✕ " + tr("بستن", "Close")) + "</div>" +
    '<p class="small muted">' + esc(gate.title) + " · " + fa(gate.i + 1) + " " + esc(tr("از", "of")) + " " + fa(gate.items.length) + "</p>" +
    '<div class="card" style="text-align:center">' +
      '<h2 dir="ltr" style="margin:0 0 8px">' + esc(item.en) + "</h2>" +
      (item.fa ? '<p class="muted" style="margin:0">' + esc(item.fa) + "</p>" : "") +
    "</div>" +
    '<div class="row" style="margin:8px 0">' +
      btn("gate-say", "🔊 " + tr("شنیدن", "Listen")) +
      btn("gate-slow", "🐢 " + tr("پخش آهسته", "Slow")) +
    "</div>" +
    (can
      ? (gate.busy
          ? '<div class="rec-live"><span class="dot"></span> ' + esc(tr("در حال شنیدن…", "Listening…")) + "</div>" + btn("mic-stop", "⏹️ " + tr("توقف", "Stop"), "bad block")
          : btn("gate-mic", "🎤 " + tr("حالا تو بگو", "Speak now"), "pri block"))
      : '<p class="feedback bad">' + esc(tr("تشخیص گفتار در این مرورگر در دسترس نیست.", "Speech recognition is unavailable in this browser.")) + "</p>") +
    (gate.err ? '<p class="feedback bad">' + esc(gate.err) + "</p>" : "") +
    (gate.match ? '<h3 style="text-align:center">' + fa(gate.match.score) + "٪ " + (gate.match.score >= 70 ? "✅ " + esc(tr("قبول!", "Passed!")) : "🔁 " + esc(tr("دوباره بگو", "Try again"))) + "</h3>" + gate.match.html : "") +
    (gate.match && gate.match.score >= 70 ? btn("gate-next", gate.i + 1 >= gate.items.length ? "✅ " + tr("تکمیل درس", "Complete Lesson") : tr("جملهٔ بعد ←", "Next →"), "pri block") : "") +
    '<div style="margin-top:12px">' + btn("gate-skip", tr("میکروفون کار نمی‌کند — رد شدن از بخش صدا", "Mic unavailable — skip voice check"), "block") + "</div>";
}

async function runMic(targetText, faText, onMatch, onErr, onPartial) {
  const V = D().Voice;
  if (!V) return false;
  K().Audio.stop();
  const ok = await V.startListening("studio", ev => {
    if (ev.error) { onErr(V.speechErrorFa(ev.error)); return; }
    if (ev.partial != null) { if (onPartial) onPartial(ev.partial); return; }
    if (!ev.result) return;
    const m = wordMatchHtml(targetText, ev.result);
    recordWeakToSrs(targetText, faText, m.score, m.alignment);
    if (window.LinguaP4) window.LinguaP4.event("pron", { matched: m.matched, total: m.total });
    K().save();
    onMatch(ev.result, m);
  });
  return ok;
}

async function mic() {
  const s = st;
  if (!s || s.busy) return;
  const l = s.lines[s.i];
  s.busy = true; s.res = null; s.match = null; s.err = ""; s.partial = "";
  draw();
  const ok = await runMic(
    l.en, l.fa,
    (res, m) => { if (st !== s) return; s.busy = false; s.res = res; s.match = m; draw(); },
    (errMsg) => { if (st !== s) return; s.busy = false; s.err = errMsg; draw(); },
    (part) => { if (st !== s) return; s.partial = part; const el = document.querySelector("#sp-studio .rec-live"); if (el) el.innerHTML = '<span class="dot"></span> ' + esc(tr("در حال شنیدن…", "Listening…")) + ' <span class="en" dir="ltr">' + esc(part) + "</span>"; }
  );
  if (!ok && st === s) { s.busy = false; draw(); }
}

async function gateMic() {
  const g = gate;
  if (!g || g.busy) return;
  const item = g.items[g.i];
  g.busy = true; g.match = null; g.err = "";
  drawGate();
  const ok = await runMic(
    item.en, item.fa,
    (res, m) => { if (gate !== g) return; g.busy = false; g.match = m; g.scores[g.i] = m.score; drawGate(); },
    (errMsg) => { if (gate !== g) return; g.busy = false; g.err = errMsg; drawGate(); },
    null
  );
  if (!ok && gate === g) { g.busy = false; drawGate(); }
}

function open(tab) {
  if (tab) hubTab = tab;
  stopAll();
  menu();
}

function practiceItem(enText, faText) {
  stopAll();
  start([{ en: enText, fa: faText || "" }], { single: true });
}

function openLessonPronGate(lessonId, title, items, onDone) {
  stopAll();
  st = null;
  gate = {
    lessonId,
    title: title || lessonId,
    items: (items && items.length) ? items : [{ en: "Hello, nice to meet you.", fa: "سلام، از آشنایی با شما خوشبختم." }],
    i: 0,
    scores: [],
    busy: false,
    match: null,
    err: "",
    onDone
  };
  drawGate();
  speakLine(gate.items[0], false);
}

document.addEventListener("click", async e => {
  // 1. One-tap voice practice from ANY lesson word, sentence, or dialogue line
  const prBtn = e.target.closest("[data-sp-practice]");
  if (prBtn) {
    e.preventDefault();
    e.stopPropagation();
    practiceItem(prBtn.getAttribute("data-sp-practice"), prBtn.getAttribute("data-sp-fa") || "");
    return;
  }

  // 2. One-tap roleplay launch from a master lesson dialogue
  const dlgMasterBtn = e.target.closest("[data-sp-dlg-master]");
  if (dlgMasterBtn) {
    e.preventDefault();
    e.stopPropagation();
    const lid = dlgMasterBtn.getAttribute("data-sp-dlg-master");
    if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevelForId(lid);
    const L = window.LINGUA_MASTER_LESSONS && window.LINGUA_MASTER_LESSONS[lid];
    if (L && L.dialogue && L.dialogue.lines && L.dialogue.lines.length) {
      build();
      let idx = DLG.findIndex(d => d.title === (L.dialogue.titleFa || L.dialogue.title));
      if (idx < 0) {
        DLG.push({ lv: lvOf(L.level), title: L.dialogue.titleFa || L.titleFa, lines: L.dialogue.lines.map(x => ({ sp: x.sp || "A", en: x.en, fa: x.fa || "" })) });
        idx = DLG.length - 1;
      }
      pickRole(idx);
    }
    return;
  }

  const b = e.target.closest("[data-sp]");
  if (!b) return;
  const a = b.dataset.sp;
  const rawV = b.dataset.v;
  const v = +rawV;

  if (a === "open" || a === "menu") { stopAll(); menu(); }
  else if (a === "close") { close(); }
  else if (a === "tab") { hubTab = rawV; menu(); }
  else if (a === "rep") {
    if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevel(v);
    build();
    const all = BANK.filter(x => x.lv === v), d = data();
    const todo = all.filter(x => !d.done[x.en]);
    start((todo.length ? todo : all).slice(0, 20));
  }
  else if (a === "weak") {
    const d = data();
    const list = Object.keys(d.weak).map(k => ({ en: k, fa: (d.weak[k] && d.weak[k].fa) || "" }));
    start(list.slice(0, 20));
  }
  else if (a === "weak-sounds") {
    const d = data();
    const items = [];
    Object.keys(d.weakSounds).forEach(k => {
      (d.weakSounds[k].examples || []).forEach(ex => {
        if (!items.some(x => x.en === ex)) items.push({ en: ex, fa: (d.weak[ex] && d.weak[ex].fa) || "" });
      });
    });
    start(items.slice(0, 20));
  }
  else if (a === "open-srs") { close(); K().go("review"); }
  else if (a === "open-tattoo") { close(); K().go("tattoo-shop"); }
  else if (a === "roles") {
    if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevel(v);
    roles(v);
  }
  else if (a === "dlg") { pickRole(v); }
  else if (a === "role-guided" || a === "role-blind") {
    const role = b.getAttribute("data-sp-role") || b.textContent;
    start(DLG[v].lines, { mine: role, blind: a === "role-blind", dlgIdx: v });
  }
  else if (a === "to-blind") {
    if (st && st.dlgIdx != null) start(DLG[st.dlgIdx].lines, { mine: st.mine, blind: true, dlgIdx: st.dlgIdx });
  }
  else if (a === "say") { if (st) speakLine(st.lines[st.i], false); }
  else if (a === "say-slow") { if (st) speakLine(st.lines[st.i], true); }
  else if (a === "show") { if (st) { st.show = true; draw(); } }
  else if (a === "mic") { mic(); }
  else if (a === "mic-stop") { stopAll(); if (st) { st.busy = false; draw(); } if (gate) { gate.busy = false; drawGate(); } }
  else if (a === "next") {
    if (!st) return;
    if (st.single) return close();
    if (st.i + 1 >= st.lines.length) return menu();
    st.i++; st.res = null; st.match = null; st.err = ""; st.partial = ""; st.busy = false; st.show = !st.blind;
    play(false);
    draw();
  }
  else if (a === "quick-item") { practiceItem(rawV, b.getAttribute("data-sp-fa") || ""); }
  else if (a === "go-pronlab") { close(); K().go("pronlab"); }
  else if (a === "go-open-roleplay") { close(); K().go("open-roleplay"); }
  else if (a === "go-tutor") { close(); K().go("tutor"); }
  else if (a === "gate-say") { if (gate) speakLine(gate.items[gate.i], false); }
  else if (a === "gate-slow") { if (gate) speakLine(gate.items[gate.i], true); }
  else if (a === "gate-mic") { gateMic(); }
  else if (a === "gate-next") {
    if (!gate) return;
    if (gate.i + 1 >= gate.items.length) {
      const avg = Math.round(gate.scores.reduce((a, b) => a + b, 0) / (gate.scores.length || 1));
      const cb = gate.onDone;
      gate = null;
      const el = document.getElementById("sp-studio");
      if (el) el.remove();
      if (cb) cb({ passed: true, skipped: false, score: avg });
      return;
    }
    gate.i++; gate.match = null; gate.err = ""; gate.busy = false;
    drawGate();
    speakLine(gate.items[gate.i], false);
  }
  else if (a === "gate-skip") {
    if (!gate) return;
    stopAll();
    const cb = gate.onDone;
    gate = null;
    const el = document.getElementById("sp-studio");
    if (el) el.remove();
    if (cb) cb({ passed: false, skipped: true, score: 0 });
  }
  else if (a === "gate-close") {
    stopAll();
    gate = null;
    const el = document.getElementById("sp-studio");
    if (el) el.remove();
  }
});

/* Big prominent entry card on Home (placed right after the streak card so Home's top order
 * greeting -> Continue hero -> week strip stays intact while staying above the fold at 390px) */
const appEl = document.getElementById("app");
if (appEl) {
  new MutationObserver(() => {
    if (K() && K().view && K().view.name === "home" && !appEl.querySelector("#sp-entry")) {
      const h = '<div class="card sp-entry-card" id="sp-entry">' +
        btn("open", "🎤 " + tr("مکالمه با صدا — گوش کن و خودت بگو", "Voice Conversation — Listen & Speak"), "sp-cta block") +
        "</div>";
      const anchor = appEl.querySelector(".mot-streak-card") || appEl.querySelector(".hp-hero") || appEl.querySelector(".top");
      if (anchor) anchor.insertAdjacentHTML("afterend", h);
      else appEl.insertAdjacentHTML("afterbegin", h);
    }
  }).observe(appEl, { childList: true, subtree: true });
}

window.LinguaSpeaking = {
  build,
  invalidate,
  open,
  close,
  isOpen,
  handleBack,
  practiceItem,
  openLessonPronGate,
  wordMatchHtml,
  stats: () => { build(); return { sentences: BANK.length, dialogues: DLG.length }; }
};
})();
