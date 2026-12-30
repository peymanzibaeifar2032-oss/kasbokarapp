/* LINGUA AI 2.0.0 — deep grammar, active practice, dialogues, reading */
(function () {
  function mcqOrder(q, seed) {
    const n = (q && q.options && q.options.length) || 0;
    const idx = [];
    for (let i = 0; i < n; i++) idx.push(i);
    let h = 2166136261;
    const key = String(seed || "") + "|" + String((q && q.prompt) || "") + "|" + ((q && q.options) || []).join("|");
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    h = h >>> 0;
    for (let i = n - 1; i > 0; i--) {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      const j = h % (i + 1);
      const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    return idx;
  }
  "use strict";
  const K = window.LinguaCore;
  const esc = K.esc, faNum = K.faNum;
  const DEEP = window.LINGUA_DEEP_GRAMMAR || {};
  const DIALOGUES = window.LINGUA_DIALOGUES || [];
  const READINGS = window.LINGUA_READINGS || [];
  const IDIOMS = window.LINGUA_IDIOMS || [];
  const VOCAB = K.VOCAB || [];
  const gloss = {};
  VOCAB.forEach(v => { if (v && v.word) gloss[String(v.word).toLowerCase()] = v.fa; });

  function accentBtns(text) {
    const a = esc(text);
    return '<span class="audio">' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="0" data-accent="us">🇺🇸 عادی</button>' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="1" data-accent="us">🇺🇸 آهسته</button>' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="0" data-accent="uk">🇬🇧 عادی</button>' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="1" data-accent="uk">🇬🇧 آهسته</button></span>';
  }
  function levelCode(id) {
    const L = K.levelById(id);
    return L ? L.code : String(id || "").toUpperCase();
  }

  window.LinguaDeepGrammarHtml = function (lessonId) {
    const g = DEEP[lessonId];
    if (!g) return "";
    const rows = (g.forms || []).map(f => '<tr><td><b>' + esc(f.nameFa) + '</b></td><td>' + esc(f.formula) + '</td><td class="en" dir="ltr">' + esc(f.example) + '</td></tr>').join("");
    const examples = (g.examples || []).map(x => '<div class="dialog-line"><div class="en" dir="ltr">' + esc(x.en) + '</div>' + accentBtns(x.en) + '<div class="muted small">' + esc(x.fa) + '</div></div>').join("");
    return '<div class="card" id="deep-grammar" data-lesson="' + esc(lessonId) + '">' +
      '<h3>📐 آموزش عمیق گرامر: ' + esc(g.topic) + '</h3>' +
      '<h4>📐 جدول کامل ساختار</h4>' +
      '<table class="deep-table" style="width:100%;border-collapse:collapse"><thead><tr><th>شکل</th><th>فرمول</th><th>مثال</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h4>🎯 کاربرد واقعی و مقایسه با ساختار مشابه</h4><p>' + esc(g.usageFa) + '</p><p>' + esc(g.contrastFa) + '</p>' +
      '<h4>🗣️ انگلیسی کتابی در برابر محاورهٔ واقعی</h4>' +
      '<p><b>کتابی:</b> <span class="en" dir="ltr">' + esc(g.textbookEn) + '</span></p>' +
      '<p><b>محاوره:</b> <span class="en" dir="ltr">' + esc(g.spokenEn) + '</span></p><p class="small">' + esc(g.spokenFa) + '</p>' +
      '<h4>⚠️ تلهٔ رایج فارسی‌زبانان</h4>' +
      '<div class="feedback bad"><b>غلط ❌</b> <span class="en" dir="ltr">' + esc(g.wrongEn) + '</span></div>' +
      '<div class="feedback good"><b>درست ✅</b> <span class="en" dir="ltr">' + esc(g.rightEn) + '</span>' + accentBtns(g.rightEn) + '</div>' +
      '<p>' + esc(g.trapFa) + '</p>' +
      '<h4>🎧 مثال‌های واقعی</h4>' + examples +
      '<button class="btn pri block" data-deep="ask-tutor" data-lesson="' + esc(lessonId) + '">🤖 توضیح بیشتر از معلم هوشمند دربارهٔ این درس</button>' +
      '</div>' + window.LinguaActivePracticeHtml(lessonId, g.level);
  };

  const practice = {};
  function idiomFor(level) {
    const list = IDIOMS.filter(x => x.level === level);
    return list[0] || IDIOMS[0];
  }
  function wordsOf(sentence) {
    return String(sentence || "").replace(/[?!.,]/g, "").split(/\s+/).filter(Boolean);
  }
  window.LinguaActivePracticeHtml = function (lessonId, level) {
    const g = DEEP[lessonId] || {};
    const ex = (g.examples && g.examples[0]) || { en: g.rightEn || "I am learning English.", fa: "" };
    const sentence = (g.rightEn && !String(g.rightEn).startsWith("جمله")) ? g.rightEn : ex.en;
    const st = practice[lessonId] || (practice[lessonId] = { built: [], checked: {}, cloze: "", dict: "", fix: "", prod: "", idiomChoice: null });
    const targetWords = wordsOf(sentence);
    const bank = targetWords.map((w, i) => ({ w, i }));
    const idiom = idiomFor(level);
    const clozeAnswer = targetWords[Math.min(1, targetWords.length - 1)] || "is";
    const clozeText = targetWords.map((w, i) => i === Math.min(1, targetWords.length - 1) ? "______" : w).join(" ");
    return '<div class="card" id="active-practice" data-lesson="' + esc(lessonId) + '"><h3>تمرین‌های فعال این درس</h3>' +
      '<div class="card" data-ex="cloze"><h4>جای‌خالی در متن واقعی</h4><p class="en" dir="ltr">' + esc(clozeText) + '</p>' +
      '<input id="deep-cloze" dir="ltr" value="' + esc(st.cloze) + '" placeholder="کلمهٔ جای خالی">' +
      '<button class="btn" data-deep="check-cloze" data-lesson="' + esc(lessonId) + '" data-answer="' + esc(clozeAnswer) + '">بررسی جای‌خالی</button>' +
      (st.checked.cloze ? '<div class="feedback ' + (st.checked.cloze === "ok" ? "good" : "bad") + '">' + (st.checked.cloze === "ok" ? "درست است." : "پاسخ درست: " + esc(clozeAnswer)) + '</div>' : "") + '</div>' +

      '<div class="card" data-ex="builder"><h4>جمله‌سازی با چیدن کلمات</h4><p class="muted small">کلمه‌ها را به ترتیب درست جمله بچین.</p>' +
      '<div class="answer-box" dir="ltr" id="deep-built">' + st.built.map((w, i) => '<button type="button" data-deep="unpick" data-lesson="' + esc(lessonId) + '" data-i="' + i + '">' + esc(w) + '</button>').join("") + '</div>' +
      '<div class="tokens" dir="ltr">' + bank.map(b => '<button type="button" data-deep="pick" data-lesson="' + esc(lessonId) + '" data-w="' + esc(b.w) + '"' + (st.built.filter(x => x === b.w).length >= targetWords.filter(x => x === b.w).length ? " disabled" : "") + '>' + esc(b.w) + '</button>').join("") + '</div>' +
      '<button class="btn" data-deep="check-builder" data-lesson="' + esc(lessonId) + '">بررسی جمله‌سازی</button>' +
      (st.checked.builder ? '<div class="feedback ' + (st.checked.builder === "ok" ? "good" : "bad") + '">' + (st.checked.builder === "ok" ? "ترتیب درست است." : "ترتیب درست: " + esc(targetWords.join(" "))) + '</div>' : "") + '</div>' +

      '<div class="card" data-ex="fix"><h4>پیدا کردن و اصلاح اشتباه</h4>' +
      '<p>جملهٔ غلط: <span class="en" dir="ltr">' + esc(g.wrongEn || "") + '</span></p>' +
      '<input id="deep-fix" dir="ltr" value="' + esc(st.fix) + '" placeholder="جملهٔ درست را بنویس">' +
      '<button class="btn" data-deep="check-fix" data-lesson="' + esc(lessonId) + '">بررسی اصلاح</button>' +
      (st.checked.fix ? '<div class="feedback ' + (st.checked.fix === "ok" ? "good" : "bad") + '">' + (st.checked.fix === "ok" ? "اصلاح درست است. " : "شکل درست: " + esc(g.rightEn) + ". ") + esc(g.trapFa || "") + '</div>' : "") + '</div>' +

      '<div class="card" data-ex="dictation"><h4>دیکتهٔ شنیداری</h4><p class="muted small">گوش کن و جمله را بنویس.</p>' + accentBtns(sentence) +
      '<input id="deep-dict" dir="ltr" value="' + esc(st.dict) + '" placeholder="آنچه شنیدی را بنویس">' +
      '<button class="btn" data-deep="check-dict" data-lesson="' + esc(lessonId) + '">بررسی دیکته</button>' +
      (st.checked.dict ? '<div class="feedback ' + (st.checked.dict === "ok" ? "good" : "bad") + '">' + (st.checked.dict === "ok" ? "درست شنیدی." : "جمله: " + esc(sentence)) + '</div>' : "") + '</div>' +

      '<div class="card" data-ex="idiom"><h4>گرامر یا اصطلاح؟</h4>' +
      '<p class="en" dir="ltr">' + esc(idiom ? idiom.exampleEn : "") + '</p>' +
      '<button class="opt" data-deep="idiom-choice" data-lesson="' + esc(lessonId) + '" data-basis="idiom">💬 معنی اصطلاحی</button>' +
      '<button class="opt" data-deep="idiom-choice" data-lesson="' + esc(lessonId) + '" data-basis="grammar">📘 معنی گرامری / تحت‌اللفظی</button>' +
      (st.idiomChoice ? '<div class="feedback ' + (st.idiomChoice === "idiom" ? "good" : "bad") + '"><span class="tag" data-basis="idiom" style="background:#7c3aed;color:#fff">💬 مبنای پاسخ: اصطلاح روزمره</span><div>این مثال کاربرد اصطلاحی است. معنی مکالمه: ' + esc(idiom ? idiom.idiomFa : "") + '. معنی کلمه‌به‌کلمه: ' + esc(idiom ? idiom.literalFa : "") + '.</div></div>' : "") + '</div>' +

      '<div class="card" data-ex="production"><h4>ساخت جملهٔ شخصی</h4><p>یک جملهٔ خودت با الگوی این درس بنویس: <b>' + esc(g.topic || "") + '</b></p>' +
      '<textarea id="deep-prod" dir="ltr" data-en-answer="1" rows="2" placeholder="جملهٔ انگلیسی خودت را بنویس یا با میکروفون بگو…">' + esc(st.prod) + '</textarea>' +
      '<button class="btn" data-deep="check-prod" data-lesson="' + esc(lessonId) + '">بررسی جملهٔ شخصی</button>' +
      (st.checked.prod ? '<div class="feedback info" id="deep-prod-fb">' + st.checked.prod + '</div>' : "") + '</div>' +
      '</div>';
  };

  function norm(s) { return K.normEn(s); }
  function refreshLesson() {
    if (K.view && K.view.name === "lesson") K.route();
  }

  let tutorTopic = null;
  function screenLessonTutor() {
    const g = tutorTopic && DEEP[tutorTopic];
    const text = g ? ("موضوع درس: " + g.topic + ". " + g.usageFa + " " + g.contrastFa + " تلهٔ رایج: " + g.trapFa + " درست: " + g.rightEn) : "درسی انتخاب نشده است.";
    K.render(K.topBar("معلم هوشمند", "lesson") +
      '<div class="card" id="lesson-tutor"><h3>🤖 توضیح بیشتر از معلم هوشمند دربارهٔ این درس</h3>' +
      '<div class="feedback info" id="lesson-tutor-explain">' + esc(text) + '</div>' +
      '<textarea id="lesson-tutor-q" dir="auto" rows="2" placeholder="سؤال خودت را به فارسی یا انگلیسی بنویس"></textarea>' +
      '<button class="btn pri block" data-deep="tutor-follow">پرسش از معلم</button>' +
      '<div id="lesson-tutor-answer"></div>' +
      '<button class="btn block" data-go="tutor">رفتن به گفتگوی معلم</button></div>');
  }

  const dlgFilter = { level: "all" };
  let dlg = null;
  function screenDialogues() {
    const list = DIALOGUES.filter(d => dlgFilter.level === "all" || d.level === dlgFilter.level);
    K.render(K.topBar("گفتگو و نقش‌آفرینی", "home") +
      '<div class="hero"><h1>🎭 گفتگو و نقش‌آفرینی</h1><p>گفتگوهای چندمرحله‌ای را گوش کن یا نقش طرف مقابل را بازی کن.</p></div>' +
      '<select id="dlg-level"><option value="all">همهٔ سطح‌ها</option>' + K.LEVELS.map(l => '<option value="' + l.id + '"' + (dlgFilter.level === l.id ? " selected" : "") + '>' + l.code + '</option>').join("") + '</select>' +
      list.map(d => '<div class="card"><b>' + esc(d.titleFa) + '</b> <span class="tag">' + esc(levelCode(d.level)) + '</span><div class="small muted">' + esc(d.topicFa) + ' · ' + faNum(d.turns.length) + ' نوبت</div>' +
        '<button class="btn" data-deep="dlg-study" data-id="' + esc(d.id) + '">گوش دادن و دنبال کردن</button> ' +
        '<button class="btn pri" data-deep="dlg-role" data-id="' + esc(d.id) + '">نقش‌آفرینی تعاملی</button></div>').join("") +
      K.navBar("home"));
  }
  function screenDialoguePlay() {
    if (!dlg) return screenDialogues();
    const d = DIALOGUES.find(x => x.id === dlg.id);
    if (!d) return screenDialogues();
    if (dlg.mode === "study") {
      K.render(K.topBar(d.titleFa, "dialogues") +
        '<div class="card" id="dialogue-study" data-wc-listen="dlg:' + esc(d.id) + '"><h3>گوش دادن و دنبال کردن</h3>' +
        '<button class="btn wc-old-toggle" data-deep="dlg-fa">' + (dlg.showFa ? "پنهان کردن ترجمه" : "نمایش ترجمهٔ فارسی") + '</button>' +
        d.turns.map(t => '<div class="dialog-line"><div class="small muted">' + esc(t.sp) + '</div><div class="en wc-en" dir="ltr">' + esc(t.en) + '</div>' + accentBtns(t.en) +
          '<div class="muted small wc-fa">' + esc(t.fa) + '</div>' +
          (t.noteFa ? '<div class="small wc-fa">نکته: ' + esc(t.noteFa) + '</div>' : "") + '</div>').join("") + '</div>');
      return;
    }
    const turn = d.turns[dlg.i];
    if (!turn) {
      K.render(K.topBar("نقش‌آفرینی", "dialogues") + '<div class="card" data-mot-conversation="dlg:' + esc(d.id) + '"><h3>نقش‌آفرینی تمام شد</h3><p>امتیاز: ' + faNum(dlg.score) + '</p><button class="btn" data-go="dialogues">بازگشت</button></div>');
      return;
    }
    const learner = turn.sp === "B";
    let body = '<div class="card" id="dialogue-role" data-mot-conversation="dlg:' + esc(d.id) + '"><h3>نقش‌آفرینی تعاملی</h3><p class="small muted">برنامه نقش A را می‌گوید و تو نقش B را جواب می‌دهی.</p>';
    if (!learner) {
      body += '<div class="dialog-line"><b>نقش A</b><div class="en" dir="ltr">' + esc(turn.en) + '</div>' + accentBtns(turn.en) + '<div class="muted small">' + esc(turn.fa) + '</div></div>' +
        '<button class="btn pri block" data-deep="dlg-next">نوبت تو</button>';
    } else {
      const opts = [turn.en];
      d.turns.forEach(t => { if (opts.length < 3 && t.en !== turn.en) opts.push(t.en); });
      body += '<p>نقش B: پاسخ مناسب را انتخاب کن یا بنویس.</p>' +
        opts.map(o => '<button class="opt" data-deep="dlg-choice" data-en="' + esc(o) + '">' + esc(o) + '</button>').join("") +
        '<input id="dlg-type" dir="ltr" placeholder="یا پاسخ را بنویس">' +
        '<button class="btn" data-deep="dlg-type">بررسی پاسخ نوشته</button>' +
        (dlg.feedback ? '<div class="feedback ' + (dlg.ok ? "good" : "bad") + '">' + esc(dlg.feedback) + '</div><button class="btn pri block" data-deep="dlg-next">ادامه</button>' : "");
    }
    body += '</div>';
    K.render(K.topBar(d.titleFa, "dialogues") + body);
  }

  const rdFilter = { level: "all" };
  let reading = null;
  function screenReading() {
    const list = READINGS.filter(r => rdFilter.level === "all" || r.level === rdFilter.level);
    K.render(K.topBar("آزمایشگاه درک مطلب", "home") +
      '<div class="hero" id="reading-lab"><h1>📖 آزمایشگاه درک مطلب</h1><p>متن سطح‌بندی‌شده را بخوان، روی هر کلمه بزن تا معنی و تلفظ را ببینی، بعد سؤال‌ها را جواب بده.</p></div>' +
      '<select id="reading-level"><option value="all">همهٔ سطح‌ها</option>' + K.LEVELS.map(l => '<option value="' + l.id + '"' + (rdFilter.level === l.id ? " selected" : "") + '>' + l.code + '</option>').join("") + '</select>' +
      '<div class="small muted">' + faNum(list.length) + ' متن</div>' +
      list.map(r => '<div class="card"><b class="en" dir="ltr">' + esc(r.title) + '</b> <span class="tag">' + esc(levelCode(r.level)) + '</span>' +
        '<button class="btn pri block" data-deep="read-open" data-id="' + esc(r.id) + '">خواندن متن</button></div>').join("") +
      K.navBar("home"));
  }
  function wordButtons(text) {
    return String(text).split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok)) return tok;
      const clean = tok.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, "");
      if (!clean) return esc(tok);
      return '<button type="button" class="word-tap" data-deep="gloss" data-gloss-word="' + esc(clean) + '" style="background:none;border:none;color:inherit;padding:0 1px;font:inherit">' + esc(tok) + '</button>';
    }).join("");
  }
  function lookup(word) {
    const w = word.toLowerCase();
    if (gloss[w]) return gloss[w];
    if (w.endsWith("s") && gloss[w.slice(0, -1)]) return gloss[w.slice(0, -1)];
    if (w.endsWith("ed") && gloss[w.slice(0, -2)]) return gloss[w.slice(0, -2)];
    if (w.endsWith("ing") && gloss[w.slice(0, -3)]) return gloss[w.slice(0, -3)];
    return "معنی این کلمه در واژه‌نامهٔ برنامه ثبت نشده است.";
  }
  function screenReadingOne() {
    const r = READINGS.find(x => reading && x.id === reading.id);
    if (!r) return screenReading();
    const qs = r.questions.map((q, qi) => '<div class="card" data-rq="' + qi + '"><p>' + esc(q.prompt) + '</p>' +
      mcqOrder(q, (r.id || "read") + ":" + qi).map(oi => '<button class="opt" data-deep="read-answer" data-q="' + qi + '" data-o="' + oi + '">' + esc(q.options[oi]) + '</button>').join("") +
      (reading.answers[qi] != null ? '<div class="feedback ' + (reading.answers[qi] === q.answer ? "good" : "bad") + '">' + esc(q.explainFa) + '</div>' : "") + '</div>').join("");
    K.render(K.topBar(r.title, "reading") +
      '<div class="card" id="reading-passage" data-wc-listen="read:' + esc(r.id) + '"><h2 class="en" dir="ltr">' + esc(r.title) + '</h2>' + accentBtns(r.text) +
      '<p class="en wc-en" dir="ltr" style="font-size:18px;line-height:2">' + wordButtons(r.text) + '</p>' +
      '<div id="gloss-box" class="feedback info wc-en">' + esc(reading.gloss || "روی یک کلمه بزن تا معنی فارسی و تلفظ را ببینی.") + '</div>' +
      '<div class="wc-fa"><b>ترجمهٔ فارسی متن</b><p>' + esc(r.fa) + '</p></div>' +
      '<h4>واژه‌های کلیدی</h4>' + r.vocab.map(v => '<div>' + esc(v.en) + ' = ' + esc(v.fa) + '</div>').join("") +
      (r.idioms && r.idioms.length ? '<h4>اصطلاح‌ها</h4>' + r.idioms.map(v => '<div>' + esc(v.en) + ' = ' + esc(v.fa) + '</div>').join("") : "") +
      '</div><h3>سؤال‌های درک مطلب</h3>' + qs);
  }

  window.LinguaDeepRoutes = {
    "lesson-tutor": screenLessonTutor,
    dialogues: screenDialogues,
    "dialogue-play": screenDialoguePlay,
    reading: screenReading,
    "reading-one": screenReadingOne
  };

  document.addEventListener("click", function (e) {
    const b = e.target.closest("[data-deep]");
    if (!b) return;
    const a = b.getAttribute("data-deep");
    const lessonId = b.getAttribute("data-lesson");
    const st = lessonId ? (practice[lessonId] || (practice[lessonId] = { built: [], checked: {}, cloze: "", dict: "", fix: "", prod: "", idiomChoice: null })) : null;
    if (a === "ask-tutor") { tutorTopic = lessonId; K.go("lesson-tutor"); return; }
    if (a === "pick" && st) { st.built.push(b.getAttribute("data-w")); refreshLesson(); return; }
    if (a === "unpick" && st) { st.built.splice(+b.getAttribute("data-i"), 1); refreshLesson(); return; }
    if (a === "check-cloze" && st) {
      const el = document.getElementById("deep-cloze"); st.cloze = el ? el.value : "";
      st.checked.cloze = norm(st.cloze) === norm(b.getAttribute("data-answer")) ? "ok" : "bad";
      refreshLesson(); return;
    }
    if (a === "check-builder" && st) {
      const g = DEEP[lessonId] || {};
      const sentence = g.rightEn || "";
      st.checked.builder = norm(st.built.join(" ")) === norm(wordsOf(sentence).join(" ")) ? "ok" : "bad";
      refreshLesson(); return;
    }
    if (a === "check-fix" && st) {
      const el = document.getElementById("deep-fix"); st.fix = el ? el.value : "";
      const g = DEEP[lessonId] || {};
      st.checked.fix = norm(st.fix) === norm(g.rightEn) ? "ok" : "bad";
      refreshLesson(); return;
    }
    if (a === "check-dict" && st) {
      const el = document.getElementById("deep-dict"); st.dict = el ? el.value : "";
      const g = DEEP[lessonId] || {};
      const sentence = g.rightEn || "";
      st.checked.dict = norm(st.dict) === norm(sentence) || norm(st.dict) === norm(wordsOf(sentence).join(" ")) ? "ok" : "bad";
      refreshLesson(); return;
    }
    if (a === "idiom-choice" && st) { st.idiomChoice = b.getAttribute("data-basis"); refreshLesson(); return; }
    if (a === "check-prod" && st) {
      const el = document.getElementById("deep-prod"); st.prod = el ? el.value.trim() : "";
      const words = st.prod.split(/\s+/).filter(Boolean);
      const g = DEEP[lessonId] || {};
      if (words.length < 3) st.checked.prod = "جمله خیلی کوتاه است. حداقل سه کلمه با الگوی درس بنویس.";
      else st.checked.prod = "📘 بررسی آفلاین: جمله ثبت شد. الگوی درس: " + (g.topic || "") + ". " + (g.trapFa || "") + " اگر معلم آنلاین در دسترس باشد، می‌توانی همین جمله را آنجا هم بپرسی.";
      refreshLesson();
      tryOnlineProduction(st, g);
      return;
    }
    if (a === "tutor-follow") {
      const el = document.getElementById("lesson-tutor-q");
      const q = el ? el.value.trim() : "";
      const box = document.getElementById("lesson-tutor-answer");
      const g = tutorTopic && DEEP[tutorTopic];
      if (box) box.innerHTML = '<div class="feedback info">' + esc((g ? g.contrastFa + " " + g.trapFa : "") + (q ? " سؤال تو: " + q : "")) + '</div>';
      return;
    }
    if (a === "dlg-study") { dlg = { id: b.getAttribute("data-id"), mode: "study", showFa: true, i: 0, score: 0 }; K.go("dialogue-play"); return; }
    if (a === "dlg-role") { dlg = { id: b.getAttribute("data-id"), mode: "role", showFa: true, i: 0, score: 0, feedback: "", ok: false }; K.go("dialogue-play"); return; }
    if (a === "dlg-fa" && dlg) { dlg.showFa = !dlg.showFa; screenDialoguePlay(); return; }
    if (a === "dlg-next" && dlg) { dlg.i++; dlg.feedback = ""; screenDialoguePlay(); return; }
    if (a === "dlg-choice" && dlg) {
      const d = DIALOGUES.find(x => x.id === dlg.id);
      const turn = d.turns[dlg.i];
      const said = b.getAttribute("data-en");
      dlg.ok = said === turn.en;
      if (dlg.ok) dlg.score++;
      dlg.feedback = dlg.ok ? "درست است. " + turn.fa : "پاسخ مناسب این نوبت: " + turn.en;
      screenDialoguePlay(); return;
    }
    if (a === "dlg-type" && dlg) {
      const d = DIALOGUES.find(x => x.id === dlg.id);
      const turn = d.turns[dlg.i];
      const el = document.getElementById("dlg-type");
      const said = el ? el.value : "";
      dlg.ok = norm(said) === norm(turn.en);
      if (dlg.ok) dlg.score++;
      dlg.feedback = dlg.ok ? "درست است. " + turn.fa : "پاسخ مناسب این نوبت: " + turn.en;
      screenDialoguePlay(); return;
    }
    if (a === "read-open") { reading = { id: b.getAttribute("data-id"), gloss: "", answers: {} }; K.go("reading-one"); return; }
    if (a === "gloss" && reading) {
      const word = b.getAttribute("data-gloss-word");
      reading.gloss = word + ": " + lookup(word);
      const box = document.getElementById("gloss-box");
      if (box) box.textContent = reading.gloss;
      if (K.Audio && K.Audio.speak) K.Audio.speak(word, false);
      return;
    }
    if (a === "read-answer" && reading) {
      const rq = +b.getAttribute("data-q"), ro = +b.getAttribute("data-o");
      const rr = READINGS.find(x => x.id === reading.id);
      if (rr && reading.answers[rq] == null && window.LinguaWC) {
        const q = rr.questions[rq];
        window.LinguaWC.onAnswer(ro === q.answer, { kind: "mcq", prompt: q.prompt, options: q.options, answer: q.answer, right: q.options[q.answer], explain: q.explainFa, ctx: rr.text }, { src: "reading", level: rr.level, lessonId: rr.id });
      }
      reading.answers[rq] = ro;
      screenReadingOne();
    }
  });
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "dlg-level") { dlgFilter.level = e.target.value; screenDialogues(); }
    if (e.target && e.target.id === "reading-level") { rdFilter.level = e.target.value; screenReading(); }
  });

  async function tryOnlineProduction(st, g) {
    const dbg = window.LinguaPhase3Debug;
    const cfg = dbg && dbg.onlineCfg;
    if (!st.prod) return;
    try {
      const payload = { mode: "lesson", level: g.level || "A1", messages: [{ role: "user", content: "Check this learner sentence for the lesson " + (g.topic || "") + ": " + st.prod }] };
      const ai = dbg && dbg.OnlineAI;
      let data;
      if (ai && typeof ai.request === "function") {
        const r = await ai.request("POST", "/tutor", payload);
        data = r.data || {};
      } else {
        const url = String((cfg && cfg.url) || "https://lingua-ai-tutor-io4n.netlify.app").replace(/\/+$/, "") || "https://lingua-ai-tutor-io4n.netlify.app";
        const res = await fetch(url + "/tutor", {
          method: "POST",
          headers: (function(){ var h={ "Content-Type": "application/json", "X-Lingua-Client": "com.peymanzibaeifar.linguaai" }; var c=cfg && cfg.code; if(c){ h["X-Lingua-Access"]=c; h["X-Lingua-Access-Code"]=c; } return h; })(),
          body: JSON.stringify(payload)
        });
        data = await res.json();
      }
      if (data && (data.explanationFa || data.corrected)) {
        st.checked.prod = "🤖 معلم آنلاین: " + (data.explanationFa || "") + (data.corrected ? " اصلاح: " + data.corrected : "");
        refreshLesson();
      }
    } catch (err) { }
  }
})();
