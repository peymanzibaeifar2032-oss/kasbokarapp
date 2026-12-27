/* LINGUA AI — everyday idioms hub, lesson cards, grammar-vs-idiom quiz */
(function () {
  "use strict";
  const K = window.LinguaCore;
  const esc = K.esc, faNum = K.faNum;
  const IDIOMS = window.LINGUA_IDIOMS || [];
  const filter = { level: "all", q: "" };
  let quiz = null;

  function levelCode(id) {
    const L = K.levelById(id);
    return L ? L.code : String(id || "").toUpperCase();
  }
  function idiomForLevel(levelId) {
    const list = IDIOMS.filter(x => x.level === levelId);
    return list.length ? list : IDIOMS;
  }
  function pickForLesson(lessonId, levelId) {
    const list = idiomForLevel(levelId);
    let h = 0;
    String(lessonId || "").split("").forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
    return list[h % list.length];
  }
  function basisBadge(kind) {
    if (kind === "idiom") return '<span class="tag" data-basis="idiom" style="background:#7c3aed;color:#fff">💬 مبنای پاسخ: اصطلاح روزمره</span>';
    return '<span class="tag" data-basis="grammar" style="background:#0369a1;color:#fff">📘 مبنای پاسخ: گرامر و معنی تحت‌اللفظی</span>';
  }
  function accentBtns(text) {
    const a = esc(text);
    return '<span class="audio idiom-audio">' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="0" data-accent="us">🇺🇸 عادی</button>' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="1" data-accent="us">🇺🇸 آهسته</button>' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="0" data-accent="uk">🇬🇧 عادی</button>' +
      '<button type="button" class="btn" data-say="' + a + '" data-slow="1" data-accent="uk">🇬🇧 آهسته</button>' +
      '</span>';
  }
  function card(x) {
    return '<div class="card idiom-card" data-idiom="' + esc(x.id) + '">' +
      '<div class="row" style="justify-content:space-between"><div><b class="en" dir="ltr">' + esc(x.phrase) + '</b>' + accentBtns(x.phrase) + '</div><span class="tag">' + esc(levelCode(x.level)) + '</span></div>' +
      '<div class="small muted">' + esc(x.ipa) + ' · تلفظ فارسی: <b>' + esc(x.faPron) + '</b> · ' + esc(x.category) + '</div>' +
      '<div class="grid2" style="margin-top:8px">' +
      '<div class="feedback info"><span class="tag">📘 قاعدهٔ گرامری</span><div class="small"><b>معنی کلمه‌به‌کلمه (بر اساس گرامر و واژگان):</b> ' + esc(x.literalFa) + '</div></div>' +
      '<div class="feedback good"><span class="tag">💬 اصطلاح روزمره</span><div class="small"><b>معنی واقعی در مکالمه (بر اساس اصطلاح):</b> ' + esc(x.idiomFa) + '</div></div>' +
      '</div>' +
      '<div class="feedback warn small" style="margin-top:8px"><b>هشدار خطای رایج:</b> ' + esc(x.trapNoteFa) + '</div>' +
      '<div style="margin-top:8px"><div class="small"><b>مثال مکالمه:</b> ' + K.en(x.exampleEn) + accentBtns(x.exampleEn) + '</div><div class="muted small">' + esc(x.exampleFa) + '</div></div>' +
      '<div style="margin-top:6px"><div class="small"><b>وقتی همین کلمه‌ها تحت‌اللفظی‌اند:</b> ' + K.en(x.literalContrastEn) + accentBtns(x.literalContrastEn) + '</div><div class="muted small">' + esc(x.literalContrastFa) + '</div></div>' +
      '</div>';
  }

  let lessonQ = null;
  function lessonPractice(x) {
    if (!lessonQ || lessonQ.id !== x.id) {
      lessonQ = { id: x.id, choice: null, checked: false, basis: "idiom", answer: 0, options: [x.idiomFa, x.literalFa, x.literalContrastFa].filter((v, i, a) => a.indexOf(v) === i) };
    }
    const opts = lessonQ.options.map((o, i) => {
      let cls = "";
      if (lessonQ.checked) { if (i === lessonQ.answer) cls = "good"; else if (i === lessonQ.choice) cls = "wrong"; }
      else if (i === lessonQ.choice) cls = "sel";
      return '<button type="button" class="opt ' + cls + '" data-lesson-idiom-choice="' + i + '"' + (lessonQ.checked ? " disabled" : "") + '>' + esc(o) + '</button>';
    }).join("");
    return '<div class="card" id="lesson-idiom-practice"><h3>تمرین درس: گرامر یا اصطلاح؟</h3>' +
      basisBadge("idiom") +
      '<p>در مکالمه، «' + esc(x.phrase) + '» معمولاً یعنی چه؟</p>' +
      '<p class="en" dir="ltr">' + esc(x.exampleEn) + '</p>' + accentBtns(x.exampleEn) +
      opts +
      (lessonQ.checked ? '<div class="feedback ' + (lessonQ.choice === lessonQ.answer ? "good" : "bad") + '">' + basisBadge("idiom") + '<div>این پاسخ بر اساس اصطلاح روزمره است، نه ترجمهٔ کلمه‌به‌کلمه. ' + esc(x.trapNoteFa) + '</div></div>' : '<button type="button" class="btn block" data-lesson-idiom-check="1">بررسی تمرین اصطلاح</button>') +
      '</div>';
  }

  window.LinguaIdiomLessonHtml = function (lessonId, levelId) {
    const x = pickForLesson(lessonId, levelId);
    if (!x) return "";
    return '<div class="card" id="lesson-idiom"><h3>💬 اصطلاح روزمرهٔ مرتبط با این درس</h3>' +
      '<div class="row"><span class="tag">💬 اصطلاح روزمره</span><span class="tag">📘 قاعدهٔ گرامری</span></div>' +
      basisBadge("idiom") +
      card(x) +
      lessonPractice(x) +
      '<button class="btn pri block" data-idiom-act="quiz">تمرین: گرامر یا اصطلاح؟</button></div>';
  };

  function screenHub() {
    const q = filter.q.trim().toLowerCase();
    const list = IDIOMS.filter(x => (filter.level === "all" || x.level === filter.level) && (!q || x.phrase.toLowerCase().includes(q) || x.idiomFa.includes(filter.q.trim()) || x.literalFa.includes(filter.q.trim())));
    K.render(K.topBar("اصطلاحات روزمره", "home") +
      '<div class="hero"><h1>💬 اصطلاحات روزمره</h1><p>کنار گرامر، معنی تحت‌اللفظی و معنی اصطلاحی را جدا ببین تا ترجمهٔ کلمه‌به‌کلمه گمراهت نکند.</p></div>' +
      '<button class="btn pri block" data-idiom-act="quiz">آزمون گرامر یا اصطلاح؟</button><button class="btn block" data-go="videos">🎬 ویدئوهای آموزشی</button>' +
      '<div class="row" style="margin-top:8px"><select id="idiom-level" style="flex:1"><option value="all">همهٔ سطح‌ها</option>' + K.LEVELS.map(l => '<option value="' + l.id + '" ' + (filter.level === l.id ? "selected" : "") + '>' + l.code + '</option>').join("") + '</select></div>' +
      '<input id="idiom-q" class="search" placeholder="جستجوی اصطلاح یا معنی فارسی" value="' + esc(filter.q) + '">' +
      '<div class="small muted">' + faNum(list.length) + ' اصطلاح</div>' +
      list.map(card).join("") +
      K.navBar("home"));
  }

  function buildQuiz() {
    const pool = IDIOMS.slice();
    const qs = [];
    pool.forEach((x, i) => {
      const idiomQ = i % 2 === 0;
      if (idiomQ) {
        qs.push({
          level: x.level,
          basis: "idiom",
          prompt: "در مکالمه، «" + x.phrase + "» معمولاً یعنی چه؟",
          sentence: x.exampleEn,
          options: [x.idiomFa, x.literalFa, "فقط یک سلام رسمی", "نام یک وسیله"],
          answer: 0,
          why: "اینجا جمله در کاربرد روزمره آمده و معنی آن اصطلاحی است، نه ترجمهٔ کلمه‌به‌کلمه. " + x.trapNoteFa
        });
      } else {
        qs.push({
          level: x.level,
          basis: "grammar",
          prompt: "در این جمله معنی بر اساس گرامر و واژگان چیست؟",
          sentence: x.literalContrastEn,
          options: [x.literalContrastFa, x.idiomFa, "یک اصطلاح بدون معنی واقعی", "فقط نام یک رنگ"],
          answer: 0,
          why: "این جمله کلمه‌ها را به معنی تحت‌اللفظی و گرامری به کار برده است. " + x.trapNoteFa
        });
      }
    });
    const by = {};
    qs.forEach(q => { (by[q.level] = by[q.level] || []).push(q); });
    const levels = ["pre-a1", "a1", "a2", "b1", "b2", "c1", "c2"];
    const picked = [];
    levels.forEach(lv => {
      const arr = by[lv] || [];
      if (arr[0]) picked.push(arr[0]);
      if (arr[1]) picked.push(arr[1]);
    });
    picked.forEach(q => {
      const correct = q.options[q.answer];
      for (let i = q.options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = q.options[i]; q.options[i] = q.options[j]; q.options[j] = tmp;
      }
      q.answer = q.options.indexOf(correct);
    });
    return picked;
  }
  function screenQuiz() {
    if (!quiz) quiz = { qs: buildQuiz(), i: 0, choice: null, checked: false, score: 0 };
    if (quiz.i >= quiz.qs.length) {
      K.render(K.topBar("آزمون گرامر یا اصطلاح؟", "idioms") +
        '<div class="card" style="text-align:center"><h2>نتیجه</h2><p>' + faNum(quiz.score) + ' از ' + faNum(quiz.qs.length) + '</p>' +
        '<button class="btn pri block" data-idiom-act="quiz">دوباره</button>' +
        '<button class="btn block" style="margin-top:8px" data-go="idioms">بازگشت به اصطلاحات</button></div>');
      return;
    }
    const q = quiz.qs[quiz.i];
    const opts = q.options.map((o, i) => {
      let cls = "";
      if (quiz.checked) { if (i === q.answer) cls = "good"; else if (i === quiz.choice) cls = "wrong"; }
      else if (i === quiz.choice) cls = "sel";
      return '<button class="opt ' + cls + '" data-idiom-choice="' + i + '"' + (quiz.checked ? " disabled" : "") + '>' + esc(o) + '</button>';
    }).join("");
    K.render(K.topBar("آزمون گرامر یا اصطلاح؟", "idioms") +
      '<div class="small muted">سؤال ' + faNum(quiz.i + 1) + ' از ' + faNum(quiz.qs.length) + '</div>' +
      '<div class="card" id="idiom-quiz">' + basisBadge(q.basis) +
      '<h3>' + esc(q.prompt) + '</h3>' +
      '<p class="en" dir="ltr">' + esc(q.sentence) + '</p>' + K.audioBtns(q.sentence) +
      opts +
      (quiz.checked ? '<div class="feedback ' + (quiz.choice === q.answer ? "good" : "bad") + '" id="idiom-why">' + basisBadge(q.basis) + '<div>' + esc(q.why) + '</div></div>' : "") +
      (quiz.checked ? '<button class="btn pri block" data-idiom-act="next">بعدی</button>' : '<button class="btn pri block" data-idiom-act="check">بررسی</button>') +
      '</div>');
  }

  window.LinguaIdiomRoutes = { idioms: screenHub, "idiom-quiz": screenQuiz };
  document.addEventListener("click", function (e) {
    const lch = e.target.closest("[data-lesson-idiom-choice]");
    if (lch && lessonQ && !lessonQ.checked) {
      lessonQ.choice = +lch.getAttribute("data-lesson-idiom-choice");
      const host = document.getElementById("lesson-idiom");
      if (host && window.LinguaCore) {
        const y = window.scrollY;
        // re-render current lesson by clicking nothing; update practice block only
        const box = document.getElementById("lesson-idiom-practice");
        if (box) {
          box.querySelectorAll("[data-lesson-idiom-choice]").forEach(btn => btn.classList.toggle("sel", +btn.getAttribute("data-lesson-idiom-choice") === lessonQ.choice));
        }
        window.scrollTo(0, y);
      }
      return;
    }
    const lck = e.target.closest("[data-lesson-idiom-check]");
    if (lck && lessonQ) {
      if (lessonQ.choice == null) { K.toast("یک گزینه را انتخاب کن."); return; }
      lessonQ.checked = true;
      const box = document.getElementById("lesson-idiom-practice");
      if (box) {
        box.querySelectorAll("[data-lesson-idiom-choice]").forEach(btn => {
          const i = +btn.getAttribute("data-lesson-idiom-choice");
          btn.disabled = true;
          btn.classList.remove("sel");
          if (i === lessonQ.answer) btn.classList.add("good");
          else if (i === lessonQ.choice) btn.classList.add("wrong");
        });
        lck.insertAdjacentHTML("beforebegin", '<div class="feedback ' + (lessonQ.choice === lessonQ.answer ? "good" : "bad") + '">' + basisBadge("idiom") + '<div>این پاسخ بر اساس اصطلاح روزمره است، نه ترجمهٔ کلمه‌به‌کلمه.</div></div>');
        lck.remove();
      }
      return;
    }
    const ch = e.target.closest("[data-idiom-choice]");
    if (ch && quiz && !quiz.checked) { quiz.choice = +ch.getAttribute("data-idiom-choice"); screenQuiz(); return; }
    const b = e.target.closest("[data-idiom-act]");
    if (!b) return;
    const a = b.getAttribute("data-idiom-act");
    if (a === "quiz") { quiz = { qs: buildQuiz(), i: 0, choice: null, checked: false, score: 0 }; K.go("idiom-quiz"); }
    if (a === "check" && quiz) {
      if (quiz.choice == null) { K.toast("یک گزینه را انتخاب کن."); return; }
      quiz.checked = true;
      if (quiz.choice === quiz.qs[quiz.i].answer) quiz.score++;
      screenQuiz();
    }
    if (a === "next" && quiz) { quiz.i++; quiz.choice = null; quiz.checked = false; screenQuiz(); }
  });
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "idiom-level") { filter.level = e.target.value; screenHub(); }
  });
  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "idiom-q") { filter.q = e.target.value; const pos = e.target.selectionStart; screenHub(); const el = document.getElementById("idiom-q"); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (err) {} } }
  });
})();
