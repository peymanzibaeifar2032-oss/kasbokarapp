(function () {
"use strict";
const K = window.LinguaCore;
function lessons(){ return window.LINGUA_MASTER_LESSONS || {}; }
function reviews(){ return window.LINGUA_MASTER_REVIEWS || {}; }
function finals(){ return window.LINGUA_MASTER_FINALS || {}; }
/* the lesson, or the level's final exam, that is open now */
function cur(){ return M && (M.final ? finals()[M.final] : lessons()[M.id]); }
function passMark(L){ return Math.ceil(L.exam.length * 0.8 - 1e-9); }
function lessonById(id){ return lessons()[id]; }
function levelOf(L){
  if (L && L.level) return L.level;
  const id = (L && (L.unit || L.id)) || "";
  if (id.indexOf("pre-a1") === 0) return "pre-a1";
  const m = String(id).match(/^(pre-a1|a1|a2|b1|b2|c1|c2)/);
  return m ? m[1] : "";
}
function levelLabel(L){
  const lv = levelOf(L);
  return lv === "pre-a1" ? "Pre-A1" : lv.toUpperCase();
}
const PARTS = [["هدف","goal"],["توضیح","explain"],["مثال‌ها","examples"],["اشتباه‌ها","mistakes"],["تمرین‌ها","exercises"],["گفتگو","dialogue"],["گفتن و نوشتن","produce"],["آزمون","exam"],["متن خواندنی و شنیداری","reading"]];
/* The reading part has index 8 so every older index (saved "continue" position, 0..7) keeps its meaning.
   It is shown between the dialogue and the production part, only in lessons that have a readingPassage. */
function partOrder(L){ return L && L.readingPassage ? [0,1,2,3,4,5,8,6,7] : [0,1,2,3,4,5,6,7]; }
/* rebuilt lessons use their own review keys, so cards saved from the old exercises are never overwritten */
function sk(L, k){ return (L && L.deepV2 ? "v2-" : "") + k; }
const SKILLS = { rewrite:"بازنویسی · Rewriting", tone:"تشخیص لحن · Tone and register", inference:"استنباط · Inference", summary:"خلاصه‌نویسی · Summarising", error_correction:"تصحیح خطا · Error correction", argumentation:"استدلال · Argumentation" };
let M = null;
function esc(s){ return K.esc(s); }
function fa(n){ return K.faNum(n); }
function bag(){ const p = K.P; if (!p.masterSrs) p.masterSrs = {}; if (!p.masterLessons) p.masterLessons = {}; return p; }
/* answers that could not be checked offline are kept with the profile until the online tutor has checked them */
function pendingOf(id, make){ const p = bag(); if (!p.masterPending) { if (!make) return {}; p.masterPending = {}; } if (!p.masterPending[id] && make) p.masterPending[id] = {}; return p.masterPending[id] || {}; }
function tidyPending(id){ const a = K.P.masterPending, x = a && a[id]; if (x && !x.exam && !Object.keys(x.ex || {}).length) delete a[id]; }
function keepExercise(id, idx, q, text){
  if (text == null) { const x = pendingOf(id); if (!x.ex || !x.ex[idx]) return; delete x.ex[idx]; tidyPending(id); return; }
  const x = pendingOf(id, true); x.ex = x.ex || {}; x.ex[idx] = { text: text, prompt: promptText(q), at: Date.now() };
}
function savedExam(L){
  const e = pendingOf(L.id).exam;
  if (!e || !e.answers.length || e.answers.some(function(a){ return !L.exam[a.i] || promptText(L.exam[a.i]) !== a.prompt; })) return null;
  return { i: L.exam.length - 1, answers: e.answers.map(function(a){ return Object.assign({}, a); }), done: true, correct: e.correct, wrongNotes: e.wrongNotes || [], at: e.at };
}
function audio4(text){
  const a = esc(text);
  return '<span class="audio master-audio">' +
    '<button type="button" data-say="' + a + '" data-slow="0" data-accent="us" title="آمریکایی عادی">🇺🇸🔊</button>' +
    '<button type="button" data-say="' + a + '" data-slow="1" data-accent="us" title="آمریکایی آهسته">🇺🇸🐢</button>' +
    '<button type="button" data-say="' + a + '" data-slow="0" data-accent="uk" title="بریتانیایی عادی">🇬🇧🔊</button>' +
    '<button type="button" data-say="' + a + '" data-slow="1" data-accent="uk" title="بریتانیایی آهسته">🇬🇧🐢</button>' +
    '<button type="button" data-sp-practice="' + a + '" title="تمرین تلفظ با صدا" aria-label="تمرین تلفظ با صدا">🎤</button></span>';
}
function isLatin(t){ return /[A-Za-z]/.test(t) && !/[\u0600-\u06FF]/.test(t); }
function opt(t){ return isLatin(t) ? '<span dir="ltr" style="unicode-bidi:isolate">' + esc(t) + "</span>" : esc(t); }
/* Display order only. data-i stays the original option index, so grading, saved answers and tests keep the same key. */
function mcqOrder(q, seed){
  const n = (q && q.options && q.options.length) || 0;
  const idx = [];
  for (let i = 0; i < n; i++) idx.push(i);
  let h = 2166136261;
  const key = String(seed || "") + "|" + String((q && q.prompt) || "") + "|" + ((q && q.options) || []).join("\u241f");
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  h = h >>> 0;
  for (let i = n - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
  }
  return idx;
}
function promptText(q){ return (q.prompt || "") + (q.textEn ? " — " + q.textEn : ""); }
function promptHtml(q){ return "<h3>" + esc(q.prompt) + "</h3>" + (q.textEn ? '<p class="dialog-line en" dir="ltr" data-prompt-en="1" style="display:block">' + esc(q.textEn) + "</p>" : ""); }
function en(text){ return '<span class="en" dir="ltr">' + esc(text) + '</span>'; }
function norm(s){ return String(s||"").toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim(); }
function expand(s){
  let t = " " + norm(s) + " ";
  const shortFinal = /^(yes|no) (i'm|you're|he's|she's|it's|we're|they're)$/.test(norm(s));
  const pairs = [["i'm","i am"],["you're","you are"],["he's","he is"],["she's","she is"],["it's","it is"],["we're","we are"],["they're","they are"],["what's","what is"],["where's","where is"],["who's","who is"],["name's","name is"],["isn't","is not"],["aren't","are not"],["'s not"," is not"],["'re not"," are not"],["don't","do not"],["doesn't","does not"]];
  if (!shortFinal) pairs.forEach(function(p){ t = t.split(" " + p[0] + " ").join(" " + p[1] + " "); });
  t = t.replace(/'s not/g, " is not").replace(/'re not/g, " are not");
  return t.replace(/\s+/g, " ").trim();
}
function sameAnswer(input, answers){
  const got = expand(input);
  return (answers||[]).some(function(a){ return expand(a) === got || norm(a) === norm(input); });
}
function orderOk(given, q){
  const got = expand(given);
  const keys = [q.answerText].concat(q.answers || []);
  return keys.some(function(a){ return a && expand(a) === got; });
}
function whyWrong(q){
  return q.whyFa || q.explain || "پاسخ با شکل درست این تمرین یکی نیست.";
}
async function addSrs(lessonId, item){
  const p = bag();
  const id = "m:" + lessonId + ":" + item.key;
  if (!p.masterSrs[id]) p.masterSrs[id] = { lessonId: lessonId, prompt: item.prompt, right: item.right, explain: item.explain || "", ef: 2.5, interval: 0, reps: 0, due: Date.now(), lapses: 0, added: Date.now() };
  else { p.masterSrs[id].due = Date.now(); p.masterSrs[id].lapses = (p.masterSrs[id].lapses || 0) + 1; }
  await K.save();
}
/* sends every checked answer to the Mistake Bank (worldclass.js) */
function wcLog(ok, q, src, lessonId, extra){
  if (!ok && q && window.LinguaSmart) {
    const right = q.right || q.show || q.answerText || (q.options && q.options[q.answer]) || "";
    if (right) window.LinguaSmart.ingestMistake({ en: right, fa: q.explain || q.meaningFa || promptText(q) || "", source: "lesson", sourceId: lessonId || "", sourceLabel: (lessons()[lessonId] && lessons()[lessonId].titleFa) || "درس" });
  }
  if (!window.LinguaWC || !q) return;
  const L = lessons()[lessonId] || Object.values(finals()).find(function(f){ return f.id === lessonId; });
  const lv = L ? levelOf(L) : (reviews()[lessonId] || {}).level || "";
  window.LinguaWC.onAnswer(!!ok, Object.assign({ kind: q.kind || "mcq", prompt: promptText(q), semantic: isSemantic(q) || undefined, options: q.options, answer: q.answer, answers: q.answers, words: q.words, answerText: q.answerText, meaningFa: q.meaningFa, right: q.right || q.show || q.answerText || (q.options && q.options[q.answer]) || "", explain: q.explain || "" }, extra || {}), { src: src, level: lv, lessonId: lessonId });
}
function tabs(active){
  return '<div class="master-tabs" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">' + partOrder(lessons()[M.id]).map(function(i,n){
    return '<button type="button" class="chip' + (i===active?" on":"") + '" data-master="part" data-i="' + i + '">' + fa(n+1) + ". " + PARTS[i][0] + "</button>";
  }).join("") + "</div>";
}
function navParts(){
  const order = partOrder(lessons()[M.id]), at = order.indexOf(M.part);
  const prev = at > 0 ? '<button class="btn" data-master="part" data-i="' + order[at-1] + '">بخش قبلی</button>' : "";
  const next = at < order.length-1 ? '<button class="btn pri" data-master="part" data-i="' + order[at+1] + '">بخش بعدی</button>' : "";
  const rpBtn = (!M.final && window.LinguaSmart) ? '<div style="margin-top:10px">' + window.LinguaSmart.roleplayCardHtml({ contextType: "lesson", id: M.id }) + '</div>' : "";
  return '<div class="row" style="margin-top:12px">' + prev + next + '<button class="btn ghost" data-level="' + esc(levelOf(lessons()[M.id])) + '">بازگشت به سطح</button></div>' + rpBtn;
}
function goalHtml(L){
  return '<div class="card" data-master-part="goal"><h2>هدف درس</h2><p><b>بعد از این درس می‌توانم...</b></p><ul>' + L.canDo.map(function(x){ return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
}
function alphabetHtml(L){
  if (!L.alphabet || !L.alphabet.length) return "";
  let html = "<h3>همهٔ ۲۶ حرف انگلیسی</h3><p class='small'>هر حرف شکل بزرگ و کوچک دارد. نام حرف را جدا از صدای رایج آن یاد بگیر.</p>";
  L.alphabet.forEach(function(group){
    html += "<h3>" + esc(group.titleFa) + "</h3>";
    (group.letters || []).forEach(function(x){
      html += '<div class="dialog-line" data-letter="' + esc(x.upper) + '">' +
        '<div class="en" dir="ltr"><b>' + esc(x.upper) + " " + esc(x.lower) + "</b></div>" +
        "<div>حرف: " + en(x.upper) + audio4(x.upper) + " " + en(x.lower) + audio4(x.lower) + "</div>" +
        '<div class="small">نام حرف: ' + esc(x.nameFa) + "</div>" +
        '<div class="small">صدای رایج: ' + esc(x.soundFa) + "</div>" +
        "<div>کلمهٔ نمونه: " + en(x.word) + audio4(x.word) + ' <span class="muted small">' + esc(x.wordFa) + "</span></div>" +
        "</div>";
    });
  });
  return html;
}
function soundsHtml(L){
  if (!L.sounds || !L.sounds.length) return "";
  return "<h3>صدا برای هر حرف و کلمه</h3>" + L.sounds.map(function(x){
    return '<div class="dialog-line" data-sound-item="' + esc(x.en) + '">' + en(x.en) + audio4(x.en) + '<div class="muted small">' + esc(x.fa || "") + "</div></div>";
  }).join("");
}
function enBlock(text, key){
  return text ? '<p class="en" dir="ltr" data-explain-en="' + key + '" style="display:block;text-align:left;border-inline-start:3px solid var(--pri);padding-inline-start:10px">' + esc(text) + "</p>" : "";
}
function pairRow(x){ return '<div class="dialog-line">' + en(x.en) + audio4(x.en) + '<div class="muted small">' + esc(x.fa) + "</div></div>"; }
function vocabHtml(L){
  let html = "";
  if (L.vocab && L.vocab.length) {
    html += "<h3>کاربرد واژه‌ها و هم‌نشینی</h3><p class='small'>هم‌نشینی یعنی کلمه‌هایی که انگلیسی‌زبان‌ها معمولاً کنار هم می‌آورند. ترکیب را کامل یاد بگیر، نه فقط یک کلمه.</p>";
    L.vocab.forEach(function(v){
      html += '<details class="card" data-vocab="' + esc(v.word) + '"><summary><b>' + opt(v.word) + "</b> — " + esc(v.fa) + '</summary><div class="row" style="margin:6px 0"><button type="button" class="btn small" data-sp-practice="' + esc(v.word) + '" data-sp-fa="' + esc(v.fa) + '">🎤 تمرین تلفظ واژه</button></div><p>' + esc(v.usageFa) + "</p>" + enBlock(v.usageEn, "vocab") + v.collocations.map(pairRow).join("") + "</details>";
    });
  }
  if (L.nearSynonyms && L.nearSynonyms.length) {
    html += "<h3>فرق کلمه‌های نزدیک</h3>";
    L.nearSynonyms.forEach(function(n){
      html += '<div class="card" data-near="' + esc(n.words.join("|")) + '"><b dir="ltr" style="unicode-bidi:isolate">' + esc(n.words.join(" / ")) + "</b><p>" + esc(n.fa) + "</p>" + enBlock(n.en, "near") + n.pairs.map(pairRow).join("") + "</div>";
    });
  }
  return html;
}
function explainHtml(L){
  const e = L.explain;
  const x = e.explanationEn || {};
  let html = '<div class="card" data-master-part="explain"><h2>توضیح درس</h2><p>' + esc(e.meaningFa) + "</p>" + enBlock(x.meaning, "meaning") + "<p>" + esc(e.whenFa) + "</p>" + enBlock(x.when, "when") + alphabetHtml(L) + soundsHtml(L);
  e.table.forEach(function(block){
    html += "<h3>" + esc(block.form) + "</h3>";
    block.rows.forEach(function(r){ html += '<div class="dialog-line">' + en(r[0]) + audio4(r[0]) + '<div class="muted small">' + esc(r[1]) + "</div></div>"; });
  });
  html += "<h3>قاعده‌های کاربرد</h3><ul>" + e.rulesFa.map(function(x){ return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  if (x.rules && x.rules.length) html += '<ul class="en" dir="ltr" data-explain-en="rules" style="display:block;text-align:left">' + x.rules.map(function(r){ return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>";
  html += "<h3>نکته‌های استثنا</h3><ul>" + e.exceptionsFa.map(function(x){ return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  html += "<h3>" + esc(e.contrastTitle) + "</h3><p>" + esc(e.contrastFa) + "</p>" + enBlock(x.contrast, "contrast") + vocabHtml(L) + "</div>";
  return html;
}
function examplesHtml(L){
  return '<div class="card" data-master-part="examples"><h2>مثال‌ها در موقعیت واقعی</h2>' + L.examples.map(function(x,i){
    return '<div class="dialog-line"><div class="small muted">' + fa(i+1) + " · " + esc(x.sit) + "</div>" + en(x.en) + audio4(x.en) + "<div>" + esc(x.fa) + '</div><div class="small muted">' + esc(x.note) + "</div></div>";
  }).join("") + "</div>";
}
function mistakesHtml(L){
  return '<div class="card" data-master-part="mistakes"><h2>اشتباه‌های رایج فارسی‌زبانان</h2>' + L.mistakes.map(function(x,i){
    return '<div class="dialog-line"><div class="small muted">اشتباه ' + fa(i+1) + '</div><div class="en bad-text" dir="ltr">' + esc(x.wrong) + "</div><div>درست: " + en(x.right) + audio4(x.right) + '</div><p class="small">' + esc(x.whyFa) + "</p></div>";
  }).join("") + "</div>";
}
function typeLabel(t){ return {A:"تشخیص", B:"تکمیل", C:"مرتب‌سازی", D:"ترجمه به انگلیسی", E:"ساختن جمله"}[t] || t; }
function exerciseHtml(L){
  const i = M.ex || 0;
  const q = L.exercises[i];
  let st = M.exState || (M.exState = {});
  const kept = (pendingOf(L.id).ex || {})[i];
  if (kept && !Object.keys(st).length && kept.prompt === promptText(q)) {
    const free = q.kind === "free";
    st = M.exState = { text: kept.text, checked: true, ok: false, passed: false, selfCheck: true, variant: !free, show: free ? modelOf(q) : q.show, feedback: free ? OFFLINE_FREE : OFFLINE_VARIANT };
  }
  let inner = "";
  if (q.kind === "mcq") {
    inner = mcqOrder(q, (M && M.id) || "ex").map(function(n){
      const o = q.options[n];
      let cls = "";
      if (st.checked) { if (n === q.answer) cls = "good"; else if (n === st.choice) cls = "wrong"; }
      else if (n === st.choice) cls = "sel";
      return '<button class="opt ' + cls + '" data-master="choice" data-i="' + n + '"' + (st.checked ? " disabled" : "") + ">" + opt(o) + "</button>";
    }).join("");
  } else if (q.kind === "order") {
    if (!st.bank) { st.bank = K.shuffle(q.words.map(function(w){ return {w:w}; })); st.picked = []; }
    inner = '<div class="answer-box" dir="ltr">' + st.picked.map(function(p,k){ return '<button data-master="unpick" data-i="' + k + '"' + (st.checked?" disabled":"") + ">" + esc(p.w) + "</button>"; }).join("") + "</div>" +
      '<div class="tokens" dir="ltr">' + st.bank.map(function(b,k){ return '<button data-master="pick" data-i="' + k + '"' + (st.checked || b.used ? " disabled" : "") + ">" + esc(b.w) + "</button>"; }).join("") + "</div>";
  } else {
    inner = '<textarea id="master-ans" dir="ltr" data-en-answer="1" rows="' + (q.minWords ? 7 : 3) + '" placeholder="پاسخ انگلیسی را بنویس یا با میکروفون بگو…">' + esc(st.text || "") + "</textarea>";
  }
  let fb = "";
  if (st.checked && st.waiting) {
    fb = '<div class="feedback info" data-free-result="waiting">معلم هوشمند دارد پاسخ را بررسی می‌کند…</div>';
  } else if (st.checked && st.variant && st.selfCheck) {
    fb = '<div class="feedback info" data-free-result="unverified"><b>بررسی نشد: پاسخ تو با کلید فرق دارد</b><div>' + esc(st.feedback) + "</div><div>نمونهٔ جواب برای مقایسه:</div>" + modelList(q).map(function(a){ return "<div>" + en(a) + audio4(a) + "</div>"; }).join("") + "</div>";
  } else if (st.checked) {
    fb = st.selfCheck
      ? '<div class="feedback info" data-free-result="self-check"><b>حالت آفلاین — خودارزیابی</b><div>' + esc(st.feedback) + "</div>" + (st.show ? "<div>نمونه جواب درست: " + en(st.show) + audio4(st.show) + "</div>" : "") + "<div class=\"small\">خودت ببین جمله‌ات از نظر معنی و ترتیب کلمه‌ها مثل نمونه هست یا نه. این تمرین در حالت آفلاین نمرهٔ درست نمی‌گیرد.</div></div>"
      : '<div class="feedback ' + (st.ok ? "good" : "wrong") + '" data-free-result="' + (st.ok ? "correct" : "wrong") + '"><b>' + (st.ok ? "درست است ✅" : "نیاز به اصلاح ❌") + "</b><div>" + esc(st.feedback) + "</div>" +
      (st.show ? "<div>" + (q.kind === "free" ? "نمونه جواب درست: " : "پاسخ: ") + en(st.show) + audio4(st.show) + "</div>" : "") +
      (st.online ? '<div class="small" style="margin-top:6px">' + esc(st.online) + "</div>" : "") + "</div>";
  }
  return '<div class="card" data-master-part="exercises"' + (q.skill ? ' data-skill="' + esc(q.skill) + '"' : "") + '><h2>تمرین‌ها از آسان به سخت</h2><div class="small muted">تمرین ' + fa(i+1) + " از " + fa(L.exercises.length) + " · " + esc(q.skill && SKILLS[q.skill] ? SKILLS[q.skill] : typeLabel(q.type)) + (q.review ? " · " + esc(q.review) : "") + "</div>" + promptHtml(q) + (q.source === "readingPassage" && L.readingPassage ? '<details><summary>دیدن متن خواندنی درس</summary>' + L.readingPassage.paragraphs.map(function(p){ return '<p class="en" dir="ltr" style="display:block;text-align:left">' + esc(paraEn(p)) + "</p>"; }).join("") + "</details>" : "") + (q.kind === "order" && q.meaningFa ? '<p class="small" data-order-meaning="1">معنی فارسی: ' + esc(q.meaningFa) + "</p>" : "") + inner +
    (L.supportWords && L.supportWords.length ? '<details class="small" data-support-words="1" style="margin-top:8px"><summary>واژه‌های کمکی تمرین‌ها و آزمون</summary>' + L.supportWords.map(function(g){ return "<div>" + en(g.en) + " — " + esc(g.fa) + "</div>"; }).join("") + "</details>" : "") +
    (!st.checked ? '<button class="btn pri block" style="margin-top:10px" data-master="check-ex">بررسی پاسخ</button>' : "") + fb +
    (st.checked && st.selfCheck && !st.waiting && (st.variant || L.deepV2) ? '<div class="row" style="margin-top:8px"><button class="btn" data-master="retry-ex">دوباره بنویس</button><button class="btn" data-master="recheck-ex">بررسی آنلاین</button></div>' : "") +
    (st.checked && !st.waiting && i < L.exercises.length-1 ? '<button class="btn pri block" style="margin-top:8px" data-master="next-ex">تمرین بعدی</button>' : "") +
    (st.checked && i === L.exercises.length-1 ? '<p class="small">تمرین‌های این درس تمام شد.</p>' : "") + "</div>";
}
function dialogueHtml(L){
  const d = L.dialogue;
  const show = M.showFa !== false;
  const full = d.lines.map(function(l){ return l.en; }).join(" ");
  let html = '<div class="card" data-master-part="dialogue" data-wc-listen="lesson:' + esc(L.id) + '"><h2>' + esc(d.titleFa) + '</h2><div class="row">' +
    '<button type="button" class="btn pri" data-sp-dlg-master="' + esc(L.id) + '">🎭 نقش‌آفرینی صوتی این مکالمه</button>' +
    '<button class="btn" data-say="' + esc(full) + '" data-slow="0" data-accent="us">▶️ پخش عادی</button>' +
    '<button class="btn" data-say="' + esc(full) + '" data-slow="1" data-accent="us">🐢 پخش آهسته</button>' +
    '<button class="btn ghost wc-old-toggle" data-master="toggle-fa">' + (show ? "پنهان کردن ترجمه" : "نمایش ترجمه") + "</button></div>";
  d.lines.forEach(function(l){
    html += '<div class="dialog-line"><div class="small muted">' + esc(l.sp) + '</div><span class="wc-en">' + en(l.en) + "</span>" + audio4(l.en) + (show ? '<div class="muted small wc-fa">' + esc(l.fa) + "</div>" : "") + "</div>";
  });
  return html + compHtml(d.questions, M.comp || {}, "dialogue") + "</div>";
}
function compHtml(questions, state, sec){
  let html = "<h3>درک مطلب</h3>";
  questions.forEach(function(q, qi){
    const st = state[qi] || {};
    html += "<p><b>" + fa(qi+1) + ". " + esc(q.prompt) + "</b></p>";
    mcqOrder(q, ((M && M.id) || "comp") + ":" + sec + ":" + qi).forEach(function(n){
      const o = q.options[n];
      let cls = "";
      if (st.checked) { if (n === q.answer) cls = "good"; else if (n === st.choice) cls = "wrong"; }
      else if (n === st.choice) cls = "sel";
      html += '<button class="opt ' + cls + '" data-master="comp" data-sec="' + sec + '" data-q="' + qi + '" data-i="' + n + '"' + (st.checked ? " disabled" : "") + ">" + opt(o) + "</button>";
    });
    if (st.checked) html += '<div class="feedback ' + (st.ok?"good":"wrong") + ' small">' + esc(q.explain) + "</div>";
  });
  return html;
}
function paraEn(p){ return p.map(function(l){ return l.en; }).join(" "); }
function paraFa(p){ return p.map(function(l){ return l.fa; }).join(" "); }
function wordCount(t){ return (String(t).match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length; }
/* separate reading and listening text. worldclass.js adds the three listening stages, shadowing and word lookup. */
function readingHtml(L){
  const r = L.readingPassage;
  const n = wordCount(r.paragraphs.map(paraEn).join(" "));
  let html = '<div class="card" data-master-part="reading" data-wc-listen="reading:' + esc(L.id) + '"><h2>' + esc(r.titleFa) + '</h2><div class="small muted">' + '<span dir="ltr" style="unicode-bidi:isolate">' + esc(r.titleEn) + "</span> · " + fa(n) + " کلمه</div>" + (r.introFa ? "<p>" + esc(r.introFa) + "</p>" : "") +
    '<div class="row"><button class="btn" data-master="read-play" data-slow="0">▶️ پخش کل متن</button><button class="btn" data-master="read-play" data-slow="1">🐢 پخش آهسته</button><button class="btn ghost" data-master="read-stop">⏹ توقف</button>' +
    '<button class="btn ghost wc-old-toggle" data-master="toggle-fa">' + (M.showFa !== false ? "پنهان کردن ترجمه" : "نمایش ترجمه") + "</button></div>";
  r.paragraphs.forEach(function(p){
    html += '<div class="dialog-line" data-reading-paragraph="1"><span class="wc-en" dir="ltr" style="display:block;text-align:left;line-height:1.8">' + en(paraEn(p)) + "</span>" + audio4(paraEn(p)) + (M.showFa !== false ? '<div class="muted small wc-fa">' + esc(paraFa(p)) + "</div>" : "") + "</div>";
  });
  html += compHtml(r.questions, M.rcomp || {}, "reading");
  if (r.glossary && r.glossary.length) html += "<details><summary>واژه‌های تازهٔ متن</summary>" + r.glossary.map(function(g){ return '<div class="small">' + en(g.en) + " — " + esc(g.fa) + "</div>"; }).join("") + "</details>";
  return html + "</div>";
}
/* plays paragraph by paragraph: phone voice engines reject very long texts */
function playReading(slow){
  const L = lessons()[M.id], token = M.readToken = (M.readToken || 0) + 1, mine = M;
  const parts = L.readingPassage.paragraphs.map(paraEn);
  (function next(i){
    if (i >= parts.length || M !== mine || M.readToken !== token || !document.querySelector('[data-master-part="reading"]')) return;
    K.Audio.speak(parts[i], slow, function(){ next(i + 1); }, "us");
  })(0);
}
function produceHtml(L){
  let html = '<div class="card" data-master-part="produce"><h2>تمرین حرف زدن</h2>';
  L.speaking.forEach(function(s,i){
    const said = (M.speak && M.speak[i]) || "";
    html += '<div class="dialog-line"><p>' + esc(s.promptFa) + "</p><div>نمونه: " + en(s.model) + audio4(s.model) + '</div>' +
      '<textarea id="speak-' + i + '" dir="ltr" data-en-answer="1" rows="2" placeholder="جملهٔ انگلیسی خودت را بنویس یا با میکروفون بگو…">' + esc(said) + '</textarea>' +
      '<button class="btn pri" data-master="speak-check" data-i="' + i + '">بازخورد گفتار</button>' +
      ((M.speakFb && M.speakFb[i]) ? '<div class="feedback info small">' + esc(M.speakFb[i]) + "</div>" : "") + "</div>";
  });
  html += "<h2>تمرین نوشتن</h2>";
  L.writing.forEach(function(s,i){
    const txt = (M.write && M.write[i]) || "";
    html += '<div class="dialog-line"><p>' + esc(s.promptFa) + '</p><textarea id="write-' + i + '" dir="ltr" data-en-answer="1" rows="3" placeholder="متن انگلیسی خودت را بنویس یا با میکروفون بگو…">' + esc(txt) + '</textarea>' +
      '<button class="btn pri" data-master="write-check" data-i="' + i + '">ارسال به معلم</button>' +
      ((M.writeFb && M.writeFb[i]) ? '<div class="feedback info small">' + esc(M.writeFb[i]) + '</div><div class="small">نمونه: ' + en(s.model) + audio4(s.model) + "</div>" : "") + "</div>";
  });
  return html + "</div>";
}
function unverifiedOf(ex){ return ex.answers.filter(function(a){ return a.unverified; }); }
function unverifiedHtml(ex){
  const u = unverifiedOf(ex);
  if (!u.length) return "";
  return '<div class="feedback info" data-exam-unverified="' + u.length + '"><b>' + fa(u.length) + " پاسخ بررسی نشد</b><div>این پاسخ‌ها با کلید فرق دارند و آفلاین نمی‌شود گفت درست‌اند یا غلط. فعلاً نمره نگرفته‌اند و جزو اشتباه‌ها هم ثبت نشده‌اند. ذخیره شده‌اند: هر وقت آنلاین شدی، همین‌جا دکمهٔ زیر را بزن تا بررسی شوند و در نمره حساب شوند.</div>" +
    u.map(function(a){ return '<div class="small">' + esc(a.prompt) + "<div>پاسخ تو: " + en(a.text) + "</div><div>نمونه: " + en(a.right) + "</div></div>"; }).join("") +
    '<button class="btn" data-master="exam-recheck"' + (ex.busy ? " disabled" : "") + ">" + (ex.busy ? "در حال بررسی…" : "بررسی آنلاین این پاسخ‌ها") + "</button></div>";
}
function examHtml(L){
  if (!M.exam) M.exam = savedExam(L) || { i: 0, answers: [], done: false };
  const ex = M.exam, total = L.exam.length, need = passMark(L), title = M.final ? L.titleFa : "آزمون پایان درس";
  if (ex.done) {
    const pass = ex.correct >= need;
    return '<div class="card" data-master-part="exam"><h2>نتیجهٔ ' + esc(title) + '</h2><p data-exam-score="' + ex.correct + '">پاسخ درست: ' + fa(ex.correct) + " از " + fa(total) + (M.final ? " · " + fa(Math.round(ex.correct / total * 100)) + "٪" : "") + "</p>" + unverifiedHtml(ex) +
      '<div class="feedback ' + (pass?"good":"wrong") + '">' + (pass ? "قبول شدی. حد نصاب ۸۰٪ است." : unverifiedOf(ex).length && ex.correct + unverifiedOf(ex).length >= need ? "نتیجه هنوز قطعی نیست. پاسخ‌های بررسی‌نشده را آنلاین بررسی کن یا آزمون را دوباره بده." : "قبول نشدی. برای قبولی حداقل " + fa(need) + " پاسخ درست لازم است.") + "</div>" + (M.final ? finalNoteHtml(pass) : "") +
      (ex.wrongNotes.length ? "<h3>اشتباه‌هایی که به مرور اضافه شد</h3>" + ex.wrongNotes.map(function(n){ return '<p class="small">' + esc(n) + "</p>"; }).join("") : "") +
      '<button class="btn" data-master="exam-retry">آزمون دوباره</button></div>' + (function(){ if (M.final) return ""; const p = bag(), prevL = (p.lessons && p.lessons[L.id]) || {}, pr = (p.masterPron && p.masterPron[L.id]) || null; if (ex.correct < passMark(L) || prevL.done || (pr && (pr.passed || pr.skipped))) return ""; return '<div class="card" id="master-pron-gate" style="margin-top:10px;border:1px solid var(--warn)"><h3>🎤 شرط تکمیل درس: آزمون کوتاه تلفظ</h3><p class="small">تا بخش تلفظ این درس را قبول نشوی، درس کامل‌شده حساب نمی‌شود.</p><div class="row"><button type="button" class="btn pri" data-master="pron-check">🎤 انجام آزمون تلفظ درس</button><button type="button" class="btn" data-master="pron-skip">میکروفون کار نمی‌کند — رد شدن از بخش صدا</button></div></div>'; })() + (!M.final && window.LinguaSmart ? window.LinguaSmart.roleplayCardHtml({ contextType: "lesson", id: L.id }) : "");
  }
  const q = L.exam[ex.i];
  const st = ex.state || (ex.state = {});
  let inner = "";
  if (q.kind === "mcq") {
    inner = mcqOrder(q, ((M && (M.final || M.id)) || "exam") + ":exam:" + ex.i).map(function(n){ return '<button class="opt ' + (st.choice===n?"sel":"") + '" data-master="exam-choice" data-i="' + n + '">' + opt(q.options[n]) + "</button>"; }).join("");
  } else if (q.kind === "order") {
    if (!st.bank) { st.bank = K.shuffle(q.words.map(function(w){ return {w:w}; })); st.picked = []; }
    inner = '<div class="answer-box" dir="ltr">' + st.picked.map(function(p,k){ return '<button data-master="exam-unpick" data-i="' + k + '">' + esc(p.w) + "</button>"; }).join("") + "</div>" +
      '<div class="tokens" dir="ltr">' + st.bank.map(function(b,k){ return '<button data-master="exam-pick" data-i="' + k + '"' + (b.used?" disabled":"") + ">" + esc(b.w) + "</button>"; }).join("") + "</div>";
  } else {
    inner = '<input type="text" id="master-exam-ans" dir="ltr" data-en-answer="1" placeholder="جواب انگلیسی را بنویس یا با میکروفون بگو…" value="' + esc(st.text || "") + '">';
  }
  return '<div class="card" data-master-part="exam"><h2>' + esc(title) + '</h2><p class="small muted">سؤال ' + fa(ex.i+1) + " از " + fa(total) + " · قبولی با " + fa(need) + " پاسخ درست (۸۰٪)</p>" + promptHtml(q) + (q.kind === "order" && q.meaningFa ? '<p class="small" data-order-meaning="1">معنی فارسی: ' + esc(q.meaningFa) + "</p>" : "") + inner +
    '<button class="btn pri block" style="margin-top:10px" data-master="exam-next"' + (st.busy ? " disabled" : "") + ">" + (st.busy ? "معلم هوشمند در حال بررسی…" : "ثبت پاسخ") + "</button></div>";
}
/* ===== final exam of a level (window.LINGUA_MASTER_FINALS) ===== */
function stagesPassed(id){
  const lv = K.levelById(id), p = K.P;
  return !!lv && lv.stages.every(function(s){ return p.quizzes[s.id] && p.quizzes[s.id].passed && s.lessons.every(function(l){ return p.lessons[l.id] && p.lessons[l.id].done; }); });
}
function finalNoteHtml(pass){
  if (!pass && !((K.P.masterFinals || {})[M.final] || {}).passed) return '<p class="small muted">اشتباه‌هایت به مرور اضافه شد. کمی مرور کن و دوباره آزمون بده. نمره‌ات کم نمی‌شود؛ بهترین نمره می‌ماند.</p>';
  return '<p class="small">' + (K.examPassed(K.levelById(M.final)) ? "سطح " + esc(levelLabel(cur())) + " تأیید شد و سطح بعدی باز است." : "قبولی‌ات ذخیره شد. وقتی همهٔ مرحله‌های این سطح را هم تمام کنی، سطح تأیید می‌شود و لازم نیست دوباره آزمون بدهی.") + "</p>";
}
function renderFinal(){
  const L = cur();
  let body;
  if (M.exam || savedExam(L)) body = examHtml(L);
  else {
    const b = (K.P.masterFinals || {})[M.final];
    body = '<div class="card" data-final-intro="' + esc(M.final) + '"><h2>' + esc(L.titleFa) + "</h2><p>" + esc(L.introFa) + '</p><ul class="list-clean small"><li>• ' + fa(L.exam.length) + " سؤال تازه از همهٔ بخش‌های این سطح</li><li>• قبولی: ۸۰٪، یعنی " + fa(passMark(L)) + " پاسخ درست</li><li>• زمان ندارد و هر چند بار بخواهی می‌توانی تکرارش کنی</li></ul>" +
      (b ? '<p class="small">بهترین نمره: ' + fa(Math.round(b.best)) + "٪ " + (b.passed ? "✅ قبول شده‌ای" : "") + "</p>" : "") +
      '<button class="btn pri block" data-master="final-begin">شروع آزمون</button></div>';
  }
  const fk = "final:" + M.final + ":" + (M.exam ? "active" : "intro");
  const keep = lastMasterPageKey === fk;
  lastMasterPageKey = fk;
  K.render(K.topBar(L.titleFa, "level:" + M.final) + body + K.navBar("path"), { preserveScroll: keep, focusFeedback: keep });
}
function openFinal(id){ M = { id: finals()[id].id, final: id, exam: null }; renderFinal(); }
/* saves the result; a pass confirms the level as soon as all of its stages are passed too */
async function saveFinal(L, ex){
  const p = bag(), id = M.final, score = ex.correct / L.exam.length * 100, passed = ex.correct >= passMark(L), first = !ex.at;
  if (first) ex.at = Date.now();
  const all = p.masterFinals || (p.masterFinals = {}), prev = all[id] || { best: 0, attempts: 0, passed: false };
  all[id] = { passed: prev.passed || passed, best: Math.max(prev.best, score), last: score, correct: ex.correct, total: L.exam.length, attempts: prev.attempts + (first ? 1 : 0), at: ex.at };
  const old = p.examHistory.find(function(h){ return h.at === ex.at; });
  if (old) { old.score = score; old.passed = passed; } else p.examHistory.push({ title: L.titleFa, score: score, passed: passed, at: ex.at });
}
async function confirmFinal(id){
  const p = K.P, f = (p.masterFinals || {})[id];
  if (!f || !stagesPassed(id)) return;
  const prev = p.exams[id] || { best: 0, attempts: 0, passed: false };
  if (prev.at80 === f.at && prev.best >= f.best && (prev.passed || !f.passed)) return;
  const first = f.passed && !prev.passed;
  p.exams[id] = Object.assign({}, prev, { passed: !!(prev.passed || f.passed), best: Math.max(prev.best, f.best), attempts: Math.max(prev.attempts, f.attempts), last: f.last, at80: f.at });
  await K.save();
  if (first && window.LinguaP4) window.LinguaP4.event("exam", { passed: true, first: true, score: f.best, level: id, code: K.levelById(id).code });
}
let lastMasterPageKey = "";
function renderMaster(opts){
  opts = opts || {};
  if (M.final) return renderFinal();
  const L = lessons()[M.id];
  if (partOrder(L).indexOf(M.part) < 0) M.part = 0;
  const part = PARTS[M.part][1];
  if (window.LinguaWC) window.LinguaWC.resume(M.id, M.part, M.ex || 0);
  let body = "";
  if (part === "goal") body = goalHtml(L);
  else if (part === "explain") body = explainHtml(L);
  else if (part === "examples") body = examplesHtml(L);
  else if (part === "mistakes") body = mistakesHtml(L);
  else if (part === "exercises") body = exerciseHtml(L);
  else if (part === "dialogue") body = dialogueHtml(L);
  else if (part === "reading") body = readingHtml(L);
  else if (part === "produce") body = produceHtml(L);
  else body = examHtml(L);
  const pk = "master:" + M.id + ":" + M.part;
  const keep = typeof opts.preserveScroll === "boolean" ? opts.preserveScroll : (lastMasterPageKey === pk);
  lastMasterPageKey = pk;
  K.render(K.topBar(L.titleFa, "level:" + levelOf(L)) + '<div class="small muted">' + esc(L.titleEn) + " · درس عمیق " + esc(levelLabel(L)) + "</div>" + tabs(M.part) + body + navParts() + K.navBar("path"), { preserveScroll: keep, focusFeedback: keep });
}
/* opens a lesson at a given part/exercise (used by the 5-minute launchpad to continue where the learner stopped) */
async function openMasterAt(id, part, ex){ if (!lessons()[id] && window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevelForId(id); if (!lessons()[id]) return;
  openMaster(id);
  const L = lessons()[id];
  M.part = Math.max(0, Math.min(PARTS.length - 1, part || 0));
  M.ex = Math.max(0, Math.min(L.exercises.length - 1, ex || 0));
  renderMaster();
}
async function openMaster(id){ if (!lessons()[id] && window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevelForId(id); if (!lessons()[id]) return;
  M = { id:id, part:0, ex:0, exState:{}, comp:{}, rcomp:{}, speak:{}, speakFb:{}, write:{}, writeFb:{}, showFa:true, exam:null };
  renderMaster();
}
function readText(id){ const el = document.getElementById(id); return el ? el.value : ""; }
function modelOf(q){
  if (q.model) return q.model;
  if (q.show) return q.show;
  const ex = String(q.explain || "");
  const i = ex.indexOf("نمونه:");
  if (i >= 0) return ex.slice(i + "نمونه:".length).trim();
  return "";
}
function cfg(){ const dbg = window.LinguaPhase3Debug; return (dbg && dbg.onlineCfg) || {}; }
const DEFAULT_TUTOR_URL = "https://lingua-ai-tutor-io4n.netlify.app";
/* Same transport as OnlineAI in phase3.js: native httpRequest on Android, fetch on the web. Never location.origin. */
async function tutorPost(body){
  const dbg = window.LinguaPhase3Debug;
  const ai = dbg && dbg.OnlineAI;
  if (ai && typeof ai.request === "function") {
    const r = await ai.request("POST", "/tutor", body);
    return { ok: !!r.ok, status: r.status || 0, data: r.data || {}, error: r.error };
  }
  const c = cfg();
  const url = String(c.url || DEFAULT_TUTOR_URL).replace(/\/+$/, "") || DEFAULT_TUTOR_URL;
  const headers = { "Content-Type": "application/json", "X-Lingua-Client": "com.peymanzibaeifar.linguaai" };
  if (c.code) { headers["X-Lingua-Access"] = c.code; headers["X-Lingua-Access-Code"] = c.code; }
  const res = await fetch(url + "/tutor", { method:"POST", headers: headers, body: JSON.stringify(body) });
  const data = await res.json().catch(function(){ return {}; });
  return { ok: res.ok, status: res.status, data: data };
}
async function askTutor(mode, prompt){
  try {
    const res = await tutorPost({ mode: mode, level: (M && lessons()[M.id] ? levelLabel(lessons()[M.id]) : ""), profileId: (K.P && K.P.id) || "adult", messages: [{ role:"user", content: prompt }] });
    const data = res.data || {};
    if (!res.ok || !data || data.ok === false) {
      const msg = data && data.messageFa ? data.messageFa : (res.status === 401 ? "کد دسترسی معلم هوشمند وارد نشده یا درست نیست." : "معلم آنلاین پاسخ نداد.");
      return { ok:false, text: msg };
    }
    const bits = [data.explanationFa, data.corrected ? "اصلاح: " + data.corrected : "", data.correctionsFa, data.rewrite ? "بازنویسی طبیعی: " + data.rewrite : "", data.reply].filter(Boolean);
    return { ok:true, text: bits.join("\n") };
  } catch (e) { return { ok:false, text: "اتصال به معلم آنلاین برقرار نشد." }; }
}
/* ===== semantic check: a typed translation that differs from the key may still be right ===== */
function isTranslation(q){ return !!q && q.kind === "type" && (q.type === "D" || /به انگلیسی (بنویس|ترجمه کن)/.test(q.prompt || "")); }
function isSemantic(q){ return !!q && q.kind === "type" && (q.semantic === true || isTranslation(q)); }
function looksEnglish(text){
  if (/[\u0600-\u06FF]/.test(text)) return false;
  const w = String(text).match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) || [];
  return w.length >= 2 && w.filter(function(x){ return /[aeiouy]/i.test(x) || x.length < 3; }).length >= w.length * 0.7;
}
/* the answer is not in the key but is a real attempt, so it must not be failed blindly */
function maybeParaphrase(q, text){ return isSemantic(q) && looksEnglish(text); }
function modelList(q){
  const seen = {}, out = [];
  [q.show].concat(q.answers || []).forEach(function(a){ const k = a && expand(a); if (k && !seen[k]) { seen[k] = 1; out.push(a); } });
  return out.slice(0, 3);
}
function gradeMessages(L, q, text){
  let head;
  if (isSemantic(q)) {
    head = "Task: " + (isTranslation(q) ? "Translate the Persian sentence into English. " : "") + promptText(q) +
      "\nLesson: " + (L.titleEn || L.titleFa || "") +
      "\nAccepted answers (examples, not the only right ones): " + modelList(q).join(" | ") +
      "\nThe learner's wording may differ from these. Set correct=true if it is grammatical English and keeps the whole meaning, with natural synonyms, contractions, word order or he/she for او. Set correct=false if any meaning is changed, added or missing, or if the grammar is wrong." +
      (q.rubric ? "\nNote: " + q.rubric : "");
  } else {
    head = "Task: " + promptText(q) + "\nLesson: " + (L.titleEn || L.titleFa || "") + (q.rubric ? "\nGrading notes: " + q.rubric : "") + "\nModel answer: " + (q.model || q.show || q.explain || "");
  }
  const tail = "Learner: " + text;
  /* the server keeps 1500 characters per message, so a long answer travels in its own message */
  return head.length + tail.length < 1450 ? [{ role: "user", content: head + "\n" + tail }] : [{ role: "user", content: head.slice(0, 1500) }, { role: "user", content: tail.slice(0, 1500) }];
}
async function gradeFreeOnline(L, q, text){
  const c = cfg();
  if (!c.code) return { graded:false };
  try {
    const res = await tutorPost({ mode: "grade_free", level: levelLabel(L), profileId: (K.P && K.P.id) || "adult", messages: gradeMessages(L, q, text) });
    const data = res.data || {};
    if (!res.ok || !data || data.ok === false || typeof data.correct !== "boolean") return { graded:false };
    return { graded:true, correct: data.correct === true, feedbackFa: data.feedbackFa || "", modelAnswer: data.modelAnswer || "" };
  } catch (e) { return { graded:false }; }
}
const OFFLINE_FREE = "حالت آفلاین — خودارزیابی. این پاسخ خودکار درست حساب نمی‌شود. نمونه جواب درست را ببین و جملهٔ خودت را با آن مقایسه کن.";
const OFFLINE_VARIANT = "معلم هوشمند الان در دسترس نیست، پس نمی‌شود با اطمینان گفت این پاسخ درست است یا غلط. نمره‌ای ثبت نشد. با نمونه مقایسه کن، دوباره بنویس، یا وقتی آنلاین شدی بررسی آنلاین را بزن.";
async function checkExercise(recheck){
  const L = lessons()[M.id], mine = M, idx = M.ex || 0;
  const q = L.exercises[idx];
  const st = M.exState;
  if (st.waiting) return;
  const paint = function(){ if (M === mine && M.exState === st && document.querySelector('[data-master-part="exercises"]')) renderMaster(); };
  let ok = false;
  let show = q.show || q.answerText || (q.options && q.options[q.answer]) || "";
  if (q.kind === "mcq") {
    if (st.choice == null) { K.toast("یک گزینه را انتخاب کن."); return; }
    ok = st.choice === q.answer;
  } else if (q.kind === "order") {
    if (!st.picked || !st.picked.length) { K.toast("کلمه‌ها را به ترتیب انتخاب کن."); return; }
    ok = orderOk(st.picked.map(function(p){ return p.w; }).join(" "), q);
    show = q.answerText;
  } else {
    if (recheck !== true) st.text = readText("master-ans");
    if (!st.text.trim()) { K.toast("پاسخ را بنویس."); return; }
    const free = q.kind === "free";
    if (!free) ok = sameAnswer(st.text, q.answers || []);
    if (free || (!ok && maybeParaphrase(q, st.text))) {
      st.checked = true;
      st.ok = false;
      st.passed = false;
      st.selfCheck = true;
      st.variant = !free;
      st.waiting = !!cfg().code;
      st.show = free ? modelOf(q) : show;
      st.feedback = free ? OFFLINE_FREE : OFFLINE_VARIANT;
      st.online = "";
      paint();
      const online = await gradeFreeOnline(L, q, st.text);
      st.waiting = false;
      if (!online || !online.graded) { keepExercise(L.id, idx, q, st.text); await K.save(); }
      if (online && online.graded) {
        keepExercise(L.id, idx, q, null);
        st.selfCheck = false;
        st.ok = online.correct === true;
        st.passed = online.correct === true;
        st.feedback = online.feedbackFa || (st.ok ? "معلم آنلاین این جمله را درست دانست." : "معلم آنلاین این جمله را درست ندانست.");
        st.show = online.modelAnswer || (free ? modelOf(q) : show);
        st.online = "ارزیابی معلم آنلاین";
        if (free) {
          const pFree = bag();
          const prevFree = pFree.masterLessons[L.id] || {};
          const freeMap = Object.assign({}, prevFree.free || {});
          freeMap[sk(L, "ex-" + idx)] = { passed: st.passed === true, correct: st.ok === true, at: Date.now() };
          pFree.masterLessons[L.id] = Object.assign({}, prevFree, { free: freeMap });
          await K.save();
        }
        else await K.save();
        if (!st.ok) await addSrs(L.id, { key: sk(L, "ex-" + idx), prompt: promptText(q), right: st.show, explain: st.feedback });
        wcLog(st.ok, q, "lesson", L.id, { right: free ? st.show : show, explain: st.feedback });
      }
      paint();
      return;
    }
  }
  if (q.kind === "type") keepExercise(L.id, idx, q, null);
  st.checked = true; st.ok = ok; st.show = show; st.selfCheck = false; st.variant = false;
  st.feedback = ok ? ("آفرین. " + (q.explain || "")) : ("چرا اشتباه است: " + whyWrong(q));
  if (!ok) await addSrs(L.id, { key: sk(L, "ex-" + idx), prompt: promptText(q), right: show, explain: q.explain });
  wcLog(ok, q, "lesson", L.id, { right: show, explain: ok ? q.explain : whyWrong(q) });
  paint();
}
function examPaint(){ if (M && document.querySelector('[data-master-part="exam"]')) renderMaster(); }
async function recheckExam(){
  const L = cur(), mine = M, ex = M.exam;
  if (!ex || ex.busy) return;
  if (!cfg().code) { K.toast("برای بررسی آنلاین، کد دسترسی معلم هوشمند را در تنظیمات وارد کن."); return; }
  ex.busy = true; examPaint();
  let left = 0;
  for (const a of unverifiedOf(ex)) {
    const q = L.exam[a.i], r = await gradeFreeOnline(L, q, a.text);
    if (!r.graded) { left++; continue; }
    a.unverified = false; a.ok = r.correct;
    if (!r.correct) await addSrs(L.id, { key: sk(L, "exam-" + a.i), prompt: a.prompt, right: a.right, explain: r.feedbackFa || q.explain });
    wcLog(r.correct, q, "exam", L.id, r.feedbackFa ? { explain: r.feedbackFa } : {});
  }
  ex.busy = false;
  if (M !== mine || M.exam !== ex) return;
  if (left) K.toast("معلم هوشمند به بعضی پاسخ‌ها دسترسی پیدا نکرد. کمی بعد دوباره امتحان کن.");
  await finishExam();
}
async function finishExam(){
  const L = cur();
  const ex = M.exam;
  ex.done = true;
  ex.correct = ex.answers.filter(function(a){ return a.ok; }).length;
  ex.wrongNotes = ex.answers.filter(function(a){ return !a.ok && !a.unverified; }).map(function(a){ return a.prompt + " — پاسخ درست: " + a.right; });
  if (M.final) await saveFinal(L, ex);
  else {
    const p = bag(), prevM = p.masterLessons[L.id] || {}, need = passMark(L);
    if (!p.masterPron) p.masterPron = {};
    p.masterLessons[L.id] = Object.assign({}, prevM, { examScore: ex.correct, examAt: Date.now(), passed: ex.correct >= need || !!prevM.passed });
    if (ex.correct >= need) {
      const prev = p.lessons[L.id] || {};
      const alreadyDone = !!prev.done;
      const pronOk = !!(p.masterPron[L.id] && (p.masterPron[L.id].passed || p.masterPron[L.id].skipped));
      p.lessons[L.id] = { done: alreadyDone || pronOk, at: prev.at || Date.now(), score: Math.max(Math.round(ex.correct / L.exam.length * 100), prev.score || 0) };
      if ((alreadyDone || pronOk) && window.LinguaHomePath) window.LinguaHomePath.onActivity("lesson", L.id);
    }
  }
  if (unverifiedOf(ex).length) pendingOf(L.id, true).exam = { answers: ex.answers.map(function(a){ return Object.assign({}, a); }), correct: ex.correct, wrongNotes: ex.wrongNotes, at: ex.at };
  else { delete pendingOf(L.id).exam; tidyPending(L.id); }
  await K.save();
  if (M.final) await confirmFinal(M.final);
  examPaint();
}
async function examNext(){
  const L = cur();
  const ex = M.exam;
  const q = L.exam[ex.i];
  const st = ex.state || (ex.state = {});
  if (st.busy) return;
  let ok = false, unverified = false, note = null;
  if (q.kind === "mcq") {
    if (st.choice == null) { K.toast("یک گزینه را انتخاب کن."); return; }
    ok = st.choice === q.answer;
  } else if (q.kind === "order") {
    if (!st.picked || !st.picked.length) { K.toast("کلمه‌ها را مرتب کن."); return; }
    ok = orderOk(st.picked.map(function(p){ return p.w; }).join(" "), q);
  } else {
    const given = readText("master-exam-ans");
    if (!given.trim()) { K.toast("پاسخ را بنویس."); return; }
    ok = sameAnswer(given, q.answers || []);
    st.text = given;
    if (!ok && maybeParaphrase(q, given)) {
      const mine = M;
      if (cfg().code) { st.busy = true; renderMaster(); }
      note = await gradeFreeOnline(L, q, given);
      st.busy = false;
      if (M !== mine || M.exam !== ex) return;
      if (note.graded) ok = note.correct; else unverified = true;
    }
  }
  const right = q.right || q.show || q.answerText || "";
  ex.answers.push({ ok: ok, unverified: unverified, i: ex.i, text: st.text || "", prompt: promptText(q), right: right });
  if (!ok && !unverified) await addSrs(L.id, { key: sk(L, "exam-" + ex.i), prompt: promptText(q), right: right, explain: (note && note.feedbackFa) || q.explain });
  if (!unverified) wcLog(ok, q, "exam", L.id, note && note.feedbackFa ? { explain: note.feedbackFa } : {});

  if (ex.i >= L.exam.length - 1) return finishExam();
  ex.i++; ex.state = {};
  examPaint();
}
function reviewHtml(){
  const R = reviews()[M && M.unit];
  if (!R) return K.go("path");
  if (!M || M.id !== "review") M = { id: "review", comp: {} };
  let html = K.topBar(R.titleFa, "level:" + (R.level || "")) + '<div class="card" data-master-part="unit-review"><h2>' + esc(R.titleFa) + "</h2><p>" + esc(R.introFa) + "</p>";
  R.questions.forEach(function(q, qi){
    const st = M.comp[qi] || {};
    html += "<p><b>" + fa(qi+1) + ". " + esc(q.prompt) + "</b></p>";
    if (q.textEn) html += '<p class="dialog-line en" dir="ltr" style="display:block">' + esc(q.textEn) + "</p>";
    if (q.kind === "order" && q.meaningFa) html += '<p class="small" data-order-meaning="1">معنی فارسی: ' + esc(q.meaningFa) + "</p>";
    if (q.kind === "mcq") {
      mcqOrder(q, "review:" + ((M && M.unit) || "") + ":" + qi).forEach(function(n){
        const o = q.options[n];
        let cls = "";
        if (st.checked) { if (n === q.answer) cls = "good"; else if (n === st.choice) cls = "wrong"; }
        else if (n === st.choice) cls = "sel";
        html += '<button class="opt ' + cls + '" data-master="rev-choice" data-q="' + qi + '" data-i="' + n + '">' + opt(o) + "</button>";
      });
      if (!st.checked) html += '<button class="btn" data-master="rev-check" data-q="' + qi + '">بررسی</button>';
    } else if (q.kind === "order") {
      if (!st.bank) { st.bank = K.shuffle(q.words.map(function(w){ return {w:w}; })); st.picked = []; M.comp[qi] = st; }
      html += '<div class="answer-box" dir="ltr">' + st.picked.map(function(p,k){ return '<button data-master="rev-unpick" data-q="' + qi + '" data-i="' + k + '">' + esc(p.w) + "</button>"; }).join("") + "</div>" +
        '<div class="tokens" dir="ltr">' + st.bank.map(function(b,k){ return '<button data-master="rev-pick" data-q="' + qi + '" data-i="' + k + '"' + (b.used || st.checked ? " disabled" : "") + ">" + esc(b.w) + "</button>"; }).join("") + "</div>";
      if (!st.checked) html += '<button class="btn" data-master="rev-check" data-q="' + qi + '">بررسی</button>';
    } else {
      html += '<input type="text" id="rev-' + qi + '" dir="ltr" data-en-answer="1" placeholder="جواب انگلیسی را بنویس یا با میکروفون بگو…" value="' + esc(st.text || "") + '">';
      if (!st.checked) html += '<button class="btn" data-master="rev-check" data-q="' + qi + '">بررسی</button>';
    }
    if (st.note) html += '<div class="feedback info small" data-free-result="unverified">' + esc(st.note) + (st.busy ? "" : modelList(q).map(function(a){ return "<div>نمونه: " + en(a) + "</div>"; }).join("")) + "</div>";
    if (st.checked) html += '<div class="feedback ' + (st.ok?"good":"wrong") + ' small">' + (st.ok ? "درست است. " : "نادرست. ") + esc(st.tutorFa || q.explain) + " پاسخ: " + esc(q.right || q.show || q.answerText || "") + "</div>";
  });
  return html + "</div>" + K.navBar("path");
}
function srsHtml(){
  const p = K.P;
  const deck = (p && p.masterSrs) || {};
  const ids = Object.keys(deck);
  if (!ids.length) return "";
  const due = ids.filter(function(id){ return deck[id].due <= Date.now(); });
  let html = '<div class="card" id="master-srs"><h2>مرور اشتباه‌های درس‌های عمیق</h2><p class="small muted">اشتباه‌های تمرین و آزمون درس‌های عمیق اینجا می‌آیند تا بعداً دوباره مرور شوند.</p><p>آمادهٔ مرور: ' + fa(due.length) + " · کل کارت‌ها: " + fa(ids.length) + "</p>";
  (due.length ? due : ids.slice(0, 5)).forEach(function(id){
    const c = deck[id];
    html += '<div class="dialog-line"><div>' + esc(c.prompt) + "</div><div>پاسخ درست: " + en(c.right) + '</div><div class="small">' + esc(c.explain) + '</div><button class="btn" data-master="srs-ok" data-id="' + esc(id) + '">یادم بود</button> <button class="btn" data-master="srs-bad" data-id="' + esc(id) + '">یادم نبود</button></div>';
  });
  return html + "</div>";
}
function injectChrome(){ if (K.view && K.view.name === "level" && K.view.level && window.LinguaDataLoader) window.LinguaDataLoader.ensureLevel(K.view.level);
  const app = document.getElementById("app");
  if (!app || !K.P) return;
  if (K.view && K.view.name === "level" && K.view.level) {
    const level = K.levelById ? K.levelById(K.view.level) : null;
    const stages = app.querySelectorAll(".stage"), fin = level && finals()[level.id];
    /* the final exam card replaces the old level-exam row, right after the last unit */
    if (fin && stages.length > level.stages.length && !app.querySelector("[data-final-card]")) {
      const b = (K.P.masterFinals || {})[level.id], last = stages[stages.length - 1], ok = K.examPassed(level);
      last.classList.remove("lock");
      last.innerHTML = '<div data-final-card="' + esc(level.id) + '"><h3>🎓 ' + esc(fin.titleFa) + (ok || (b && b.passed) ? ' <span class="pill ok">قبول ✅</span>' : "") + '</h3><p class="small">' + fa(fin.exam.length) + " سؤال تازه از همهٔ بخش‌های این سطح. قبولی با ۸۰٪، یعنی " + fa(passMark(fin)) + " پاسخ درست." + (b ? " بهترین نمره: " + fa(Math.round(b.best)) + "٪." : "") + '</p><button class="btn pri" data-master="open-final" data-level-id="' + esc(level.id) + '">' + (pendingOf(fin.id).exam ? "دیدن پاسخ‌های بررسی‌نشده" : b ? "آزمون دوباره" : "شروع آزمون پایانی") + '</button><div class="small muted">بهتر است اول همهٔ بخش‌های این سطح را تمام کنی. اگر زودتر قبول شوی، نمره‌ات ذخیره می‌ماند و بعد از تمام شدن مرحله‌ها سطح تأیید می‌شود.</div></div>';
    }
    const waiting = Object.keys(K.P.masterPending || {}).filter(function(id){ return lessons()[id] && levelOf(lessons()[id]) === K.view.level && K.P.masterPending[id].exam; });
    if (waiting.length && !app.querySelector("[data-pending-exams]")) {
      const first = app.querySelector(".card");
      if (first) first.insertAdjacentHTML("beforebegin", '<div class="card" data-pending-exams="' + waiting.length + '"><h3>پاسخ‌های منتظر بررسی آنلاین</h3><p class="small">این پاسخ‌ها را آفلاین نوشته‌ای و هنوز نمره نگرفته‌اند. وقتی اینترنت داری بازشان کن و «بررسی آنلاین» را بزن.</p>' + waiting.map(function(id){ return '<button class="btn" data-master="open-pending" data-id="' + esc(id) + '">' + esc(lessons()[id].titleFa) + "</button>"; }).join(" ") + "</div>");
    }
    if (level && level.stages) {
      level.stages.forEach(function(stage, si){
        const rev = reviews()[stage.id];
        if (!rev || !stages[si] || stages[si].querySelector("[data-unit-review]")) return;
        const card = '<div class="card" data-unit-review="' + esc(stage.id) + '"><h3>' + esc(rev.titleFa || "مرور ترکیبی") + '</h3><p class="small">' + esc(rev.introFa || "") + '</p><button class="btn pri" data-master="open-review" data-unit="' + esc(stage.id) + '">' + esc(rev.buttonFa || "شروع مرور ترکیبی") + '</button></div>';
        stages[si].insertAdjacentHTML("beforeend", card);
      });
    }
  }
  if (K.view && K.view.name === "review" && !window.LinguaWC && !app.querySelector("#master-srs")) {
    const html = srsHtml();
    if (html) app.insertAdjacentHTML("beforeend", html);
  }
  if (K.view && (K.view.name === "settings" || K.view.name === "tutor") && !app.querySelector("#master-access")) {
    const c = cfg();
    const box = '<div class="card" id="master-access"><h3>کد دسترسی معلم هوشمند</h3><p class="small muted">این کد فقط روی همین دستگاه ذخیره می‌شود و داخل برنامه نوشته نشده است. یک بار واردش کن.</p><input type="password" id="master-access-code" dir="ltr" autocomplete="off" value="' + esc(c.code || "") + '"><button class="btn pri" style="margin-top:8px" data-master="save-code">ذخیرهٔ کد دسترسی</button></div>';
    const anchor = app.querySelector("#online-settings") || app.querySelector("#tutor-settings");
    if (anchor) anchor.insertAdjacentHTML("afterend", box);
    else app.insertAdjacentHTML("beforeend", box);
  }
}
const prevAfter = window.LinguaP4AfterRender;
window.LinguaP4AfterRender = function(){
  if (prevAfter) prevAfter();
  injectChrome();
  if (K.P && K.view && (K.view.name === "home" || K.view.name === "level" || K.view.name === "path")) Object.keys(K.P.masterFinals || {}).forEach(function(id){ if (finals()[id]) confirmFinal(id); });
};
document.addEventListener("click", async function(e){
  const lessonBtn = e.target.closest("[data-lesson]");
  if (lessonBtn) {
    const lid = lessonBtn.getAttribute("data-lesson");
    if (lessons()[lid] || (window.LinguaDataLoader && window.LinguaDataLoader.isMasterId(lid))) {
      e.preventDefault(); e.stopPropagation();
      if (!lessons()[lid] && window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevelForId(lid);
      if (lessons()[lid]) { openMaster(lid); return; }
    }
  }
  const levelExam = e.target.closest("[data-exam]");
  if (levelExam && finals()[levelExam.getAttribute("data-exam")]) { e.preventDefault(); e.stopPropagation(); openFinal(levelExam.getAttribute("data-exam")); return; }
  const btn = e.target.closest("[data-master]");
  if (!btn) return;
  e.preventDefault(); e.stopPropagation();
  const act = btn.getAttribute("data-master");
  if (act === "open-review") { const u = btn.getAttribute("data-unit"); if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevelForId(u); M = { id: "review", unit: u, comp: {} }; lastMasterPageKey = "review:" + u; K.render(reviewHtml(), { preserveScroll: false }); return; }
  if (act === "pron-check") {
    const L = cur(); if (!L || M.final) return;
    const items = [];
    if (L.dialogue && L.dialogue.lines && L.dialogue.lines.length) L.dialogue.lines.slice(0, 2).forEach(x => items.push({ en: x.en, fa: x.fa || "" }));
    if (!items.length && L.examples && L.examples.length) L.examples.slice(0, 2).forEach(x => items.push({ en: x.en, fa: x.fa || "" }));
    if (window.LinguaSpeaking && window.LinguaSpeaking.openLessonPronGate) {
      window.LinguaSpeaking.openLessonPronGate(L.id, L.titleFa || L.id, items, async function (res) {
        const p = bag(); if (!p.masterPron) p.masterPron = {};
        p.masterPron[L.id] = { passed: !!res.passed, skipped: !!res.skipped, score: res.score || 0, at: Date.now() };
        const prevL = p.lessons[L.id] || {};
        p.lessons[L.id] = { done: true, at: Date.now(), score: prevL.score || 100 };
        if (window.LinguaHomePath) window.LinguaHomePath.onActivity("lesson", L.id);
        await K.save();
        draw();
      });
    }
    return;
  }
  if (act === "pron-skip") {
    const L = cur(); if (!L || M.final) return;
    const p = bag(); if (!p.masterPron) p.masterPron = {};
    p.masterPron[L.id] = { passed: false, skipped: true, score: 0, at: Date.now() };
    const prevL = p.lessons[L.id] || {};
    p.lessons[L.id] = { done: true, at: Date.now(), score: prevL.score || 100 };
    if (window.LinguaHomePath) window.LinguaHomePath.onActivity("lesson", L.id);
    await K.save();
    K.toast("بخش صدا رد شد و درس کامل‌شده ثبت شد.");
    draw();
    return;
  }
  if (act === "open-final") { openFinal(btn.getAttribute("data-level-id")); return; }
  if (act === "open-pending") { openMasterAt(btn.getAttribute("data-id"), 7); return; }
  if (act === "save-code") {
    const el = document.getElementById("master-access-code");
    const code = el ? el.value.trim() : "";
    const cur = Object.assign({}, cfg());
    cur.code = code;
    if (!cur.url) cur.url = "https://lingua-ai-tutor-io4n.netlify.app";
    await K.kvSet("settings:online", cur);
    if (window.LinguaPhase3Debug && window.LinguaPhase3Debug.onlineCfg) window.LinguaPhase3Debug.onlineCfg.code = code;
    K.toast("کد دسترسی ذخیره شد.");
    return;
  }
  if (act === "srs-ok" || act === "srs-bad") {
    const p = bag();
    const c = p.masterSrs[btn.getAttribute("data-id")];
    if (c) {
      if (act === "srs-ok") { c.reps = (c.reps || 0) + 1; c.interval = c.interval ? Math.round(c.interval * (c.ef || 2.5)) : 1; c.due = Date.now() + c.interval * 86400000; }
      else { c.lapses = (c.lapses || 0) + 1; c.reps = 0; c.interval = 0; c.due = Date.now(); }
      await K.save();
    }
    K.route();
    return;
  }
  if (!M) return;
  if (act === "part") { if (PARTS[M.part][1] === "reading") { M.readToken = (M.readToken || 0) + 1; K.Audio.stop(); } M.part = +btn.getAttribute("data-i"); renderMaster(); return; }
  if (act === "read-play") { playReading(btn.getAttribute("data-slow") === "1"); return; }
  if (act === "read-stop") { M.readToken = (M.readToken || 0) + 1; K.Audio.stop(); return; }
  if (act === "retry-ex") { M.exState = { text: M.exState.text }; renderMaster(); return; }
  if (act === "recheck-ex") {
    if (!cfg().code) { K.toast("برای بررسی آنلاین، کد دسترسی معلم هوشمند را در تنظیمات وارد کن."); return; }
    await checkExercise(true); return;
  }
  if (act === "exam-recheck") { await recheckExam(); return; }
  if (act === "toggle-fa") { M.showFa = M.showFa === false; renderMaster(); return; }
  if (act === "choice") { M.exState.choice = +btn.getAttribute("data-i"); renderMaster(); return; }
  if (act === "pick") { const b = M.exState.bank[+btn.getAttribute("data-i")]; if (b && !b.used) { b.used = true; M.exState.picked.push(b); } renderMaster(); return; }
  if (act === "unpick") { const p = M.exState.picked.splice(+btn.getAttribute("data-i"), 1)[0]; if (p) p.used = false; renderMaster(); return; }
  if (act === "check-ex") { await checkExercise(); return; }
  if (act === "next-ex") { M.ex = (M.ex || 0) + 1; M.exState = {}; renderMaster(); return; }
  if (act === "comp") {
    const qi = +btn.getAttribute("data-q");
    const L = lessons()[M.id], reading = btn.getAttribute("data-sec") === "reading";
    const sec = reading ? L.readingPassage : L.dialogue;
    const q = sec.questions[qi];
    const choice = +btn.getAttribute("data-i");
    const state = reading ? (M.rcomp || (M.rcomp = {})) : M.comp;
    state[qi] = { choice: choice, checked: true, ok: choice === q.answer };
    if (choice !== q.answer) await addSrs(M.id, { key: sk(L, (reading ? "read-" : "comp-") + qi), prompt: q.prompt, right: q.options[q.answer], explain: q.explain });
    wcLog(choice === q.answer, q, reading ? "reading" : "dialogue", M.id, { kind: "mcq", right: q.options[q.answer], ctx: reading ? (q.para != null ? paraEn(L.readingPassage.paragraphs[q.para]) : L.readingPassage.paragraphs.map(paraEn).join("\n")) : L.dialogue.lines.map(function(l){ return l.sp + ": " + l.en; }).join("\n") });
    renderMaster(); return;
  }
  if (act === "listen") {
    const i = +btn.getAttribute("data-i");
    const V = window.LinguaPhase3Debug && window.LinguaPhase3Debug.Voice;
    if (!V || !V.startListening) { K.toast("تشخیص گفتار در این محیط آماده نیست. جمله را بنویس."); return; }
    await V.startListening("master-" + i, function(ev){
      const text = ev && ev.result && (ev.result.text || "");
      if (text) { M.speak[i] = String(text); renderMaster(); }
      else K.toast("گفتار تشخیص داده نشد. می‌توانی جمله را بنویسی.");
    });
    return;
  }
  if (act === "speak-check" || act === "write-check") {
    const i = +btn.getAttribute("data-i");
    const speaking = act === "speak-check";
    const text = readText((speaking ? "speak-" : "write-") + i);
    if (!text.trim()) { K.toast("اول جمله را بگو یا بنویس."); return; }
    const L = lessons()[M.id];
    const prompt = speaking ? L.speaking[i] : L.writing[i];
    const words = (text.match(/[A-Za-z']+/g) || []).length;
    const offline = (!/[\u0600-\u06FF]/.test(text) && words >= 3) ? "بررسی آفلاین: متن انگلیسی است و " + fa(words) + " کلمه دارد. آن را با نمونه مقایسه کن: " + prompt.model : "بررسی آفلاین: یک جملهٔ انگلیسی کامل بنویس یا بگو. نمونه: " + prompt.model;
    if (speaking) { M.speak[i] = text; M.speakFb[i] = offline; } else { M.write[i] = text; M.writeFb[i] = offline; }
    renderMaster();
    const online = await askTutor(speaking ? "lesson" : "writing", (speaking ? "Give feedback on this spoken learner sentence. " : "Evaluate this learner writing. ") + prompt.promptFa + "\nLearner: " + text);
    const note = online.ok ? "معلم آنلاین: " + online.text : offline + " " + online.text;
    if (speaking) M.speakFb[i] = note; else M.writeFb[i] = note;
    renderMaster();
    return;
  }
  if (act === "exam-choice") { M.exam.state = M.exam.state || {}; M.exam.state.choice = +btn.getAttribute("data-i"); renderMaster(); return; }
  if (act === "exam-pick") { M.exam.state = M.exam.state || {}; const b = M.exam.state.bank[+btn.getAttribute("data-i")]; if (b && !b.used) { b.used = true; M.exam.state.picked.push(b); } renderMaster(); return; }
  if (act === "exam-unpick") { const p = M.exam.state.picked.splice(+btn.getAttribute("data-i"), 1)[0]; if (p) p.used = false; renderMaster(); return; }
  if (act === "exam-next") { await examNext(); return; }
  if (act === "final-begin") { M.exam = { i: 0, answers: [], done: false }; renderMaster(); return; }
  if (act === "exam-retry") { M.exam = { i: 0, answers: [], done: false }; renderMaster(); return; }
  if (act === "rev-choice") { const qi = +btn.getAttribute("data-q"); M.comp[qi] = Object.assign({}, M.comp[qi], { choice: +btn.getAttribute("data-i") }); K.render(reviewHtml(), { preserveScroll: true }); return; }
  if (act === "rev-pick") { const st = M.comp[+btn.getAttribute("data-q")]; const b = st.bank[+btn.getAttribute("data-i")]; if (b && !b.used) { b.used = true; st.picked.push(b); } K.render(reviewHtml(), { preserveScroll: true }); return; }
  if (act === "rev-unpick") { const st = M.comp[+btn.getAttribute("data-q")]; const p = st.picked.splice(+btn.getAttribute("data-i"), 1)[0]; if (p) p.used = false; K.render(reviewHtml(), { preserveScroll: true }); return; }
  if (act === "rev-check") {
    const qi = +btn.getAttribute("data-q");
    const q = reviews()[M.unit].questions[qi];
    const st = M.comp[qi] || (M.comp[qi] = {});
    let ok = false;
    if (q.kind === "mcq") ok = st.choice === q.answer;
    else if (q.kind === "order") ok = orderOk((st.picked || []).map(function(p){ return p.w; }).join(" "), q);
    else {
      if (st.busy) return;
      st.text = readText("rev-" + qi); ok = sameAnswer(st.text, q.answers || []); st.note = ""; st.tutorFa = "";
      if (!ok && maybeParaphrase(q, st.text)) {
        const mine = M, R = reviews()[M.unit];
        const paintRev = function(){ if (M === mine && document.querySelector('[data-master-part="unit-review"]')) K.render(reviewHtml(), { preserveScroll: true, focusFeedback: true }); };
        if (cfg().code) { st.busy = true; st.note = "معلم هوشمند دارد پاسخ را بررسی می‌کند…"; paintRev(); }
        const r = await gradeFreeOnline({ id: M.unit, level: R.level || levelOf({ id: M.unit }), titleFa: R.titleFa }, q, st.text);
        st.busy = false; st.note = "";
        if (M !== mine) return;
        if (!r.graded) { st.note = "پاسخ تو با کلید فرق دارد. " + OFFLINE_VARIANT; paintRev(); return; }
        ok = r.correct; st.tutorFa = r.feedbackFa;
      }
    }
    st.checked = true; st.ok = ok;
    if (!ok) await addSrs((M.unit || "unit") + "-review", { key: (reviews()[M.unit].deepV2 ? "v2-" : "") + "rev-" + qi, prompt: q.prompt, right: q.right || q.show || "", explain: q.explain });
    wcLog(ok, q, "review", M.unit);
    if (document.querySelector('[data-master-part="unit-review"]')) K.render(reviewHtml(), { preserveScroll: true, focusFeedback: true });
  }
}, true);
window.LinguaMasterDebug = { mcqOrder: mcqOrder, openFinal: openFinal, passMark: passMark, get finals(){ return finals(); }, isSemantic: isSemantic, maybeParaphrase: maybeParaphrase, gradeMessages: gradeMessages, partOrder: partOrder, openAt: openMasterAt, gradeFree: gradeFreeOnline, modelOf: modelOf, open: openMaster, state: function(){ return M; }, get lessons(){ return lessons(); }, grade: sameAnswer, expand: expand, orderOk: orderOk };
})();
