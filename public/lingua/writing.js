/* LINGUA AI 2.0.0 — guided writing studio */
(function () {
  "use strict";
  const K = window.LinguaCore;
  const esc = K.esc, faNum = K.faNum;
  const TASKS = window.LINGUA_WRITING_TASKS || [];
  const filter = { level: "all" };
  let current = null;

  function levelCode(id) { const L = K.levelById(id); return L ? L.code : String(id || "").toUpperCase(); }
  function words(text) { return String(text || "").trim().split(/\s+/).filter(Boolean); }

  function offlineEval(task, text) {
    const ws = words(text);
    const low = text.toLowerCase();
    const missing = (task.checklist || []).filter(c => !low.includes(String(c).toLowerCase()));
    const notes = [];
    notes.push("تعداد کلمه‌ها: " + ws.length + " (حداقل پیشنهادی: " + task.minWords + ").");
    if (ws.length < task.minWords) notes.push("متن کوتاه است. چند جملهٔ دیگر با الگوی درس اضافه کن.");
    if (missing.length) notes.push("این موارد چک‌لیست هنوز دیده نشد: " + missing.join("، ") + ".");
    else notes.push("موارد چک‌لیست در متن آمده است.");
    if (/\bi is\b/i.test(text)) notes.push("غلط: I is. درست: I am.");
    if (/\bshe like\b/i.test(text)) notes.push("غلط: She like. درست: She likes. این جمله گرامری است و یعنی دوست داشتن.");
    if (/\bhe have\b/i.test(text)) notes.push("غلط: He have. درست: He has.");
    const rewrite = text.trim();
    return {
      correctionsFa: notes.join(" "),
      rewrite: rewrite,
      upgradeFa: "برای طبیعی‌تر شدن، جمله‌ها را کوتاه و روشن نگه دار و از عبارت‌های درس استفاده کن. اگر سرور آنلاین در دسترس باشد، بازنویسی طبیعی‌تر و پیشنهاد واژگان بالاتر هم نمایش داده می‌شود."
    };
  }

  function screenWriting() {
    const list = TASKS.filter(t => filter.level === "all" || t.level === filter.level);
    K.render(K.topBar("کارگاه نوشتن", "home") +
      '<div class="hero" id="writing-studio"><h1>✍️ کارگاه نوشتن</h1><p>موضوع سطح خودت را انتخاب کن، بنویس، و متن را با معلم هوشمند ارزیابی کن.</p></div>' +
      '<select id="writing-level"><option value="all">همهٔ سطح‌ها</option>' + K.LEVELS.map(l => '<option value="' + l.id + '"' + (filter.level === l.id ? " selected" : "") + '>' + l.code + '</option>').join("") + '</select>' +
      '<div class="small muted">' + faNum(list.length) + ' تمرین نوشتن</div>' +
      list.map(t => '<div class="card"><b>' + esc(t.titleFa) + '</b> <span class="tag">' + esc(levelCode(t.level)) + '</span><p>' + esc(t.promptFa) + '</p>' +
        '<button class="btn pri block" data-write="open" data-id="' + esc(t.id) + '">شروع نوشتن</button></div>').join("") +
      K.navBar("home"));
  }
  function screenWritingOne() {
    const task = TASKS.find(t => current && t.id === current.id);
    if (!task) return screenWriting();
    const text = current.text || "";
    const count = words(text).length;
    const checks = (task.checklist || []).map(c => '<li>' + (text.toLowerCase().includes(String(c).toLowerCase()) ? "✅" : "⬜") + ' ' + esc(c) + '</li>').join("");
    const fb = current.feedback;
    K.render(K.topBar(task.titleFa, "writing") +
      '<div class="card" id="writing-task"><h2>' + esc(task.titleFa) + '</h2><p>' + esc(task.promptFa) + '</p>' +
      '<textarea id="writing-text" dir="ltr" data-en-answer="1" rows="8" placeholder="متن انگلیسی خودت را بنویس یا با میکروفون بگو…">' + esc(text) + '</textarea>' +
      '<div class="small" id="writing-count">تعداد کلمه‌ها: ' + faNum(count) + '</div>' +
      '<h4>چک‌لیست</h4><ul class="list-clean">' + checks + '</ul>' +
      '<button class="btn pri block" data-write="eval">ارزیابی و ارتقای متن با معلم هوشمند</button>' +
      (fb ? '<div class="card" id="writing-feedback"><h3>نتیجهٔ ارزیابی' + (fb.source === "online" ? " آنلاین" : " آفلاین") + '</h3>' +
        '<p><b>۱) اصلاح گرامر و املا:</b> ' + esc(fb.correctionsFa) + '</p>' +
        '<p><b>۲) بازنویسی طبیعی‌تر:</b></p><p class="en" dir="ltr">' + esc(fb.rewrite) + '</p>' +
        '<p><b>۳) پیشنهاد واژگان و اصطلاح:</b> ' + esc(fb.upgradeFa) + '</p></div>' : "") +
      '</div>');
  }

  window.LinguaWritingRoutes = { writing: screenWriting, "writing-one": screenWritingOne };

  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "writing-text" && current) {
      current.text = e.target.value;
      const el = document.getElementById("writing-count");
      if (el) el.textContent = "تعداد کلمه‌ها: " + faNum(words(current.text).length);
    }
  });
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "writing-level") { filter.level = e.target.value; screenWriting(); }
  });
  document.addEventListener("click", async function (e) {
    const b = e.target.closest("[data-write]");
    if (!b) return;
    const a = b.getAttribute("data-write");
    if (a === "open") { current = { id: b.getAttribute("data-id"), text: "", feedback: null }; K.go("writing-one"); return; }
    if (a === "eval" && current) {
      const el = document.getElementById("writing-text");
      current.text = el ? el.value : current.text;
      const task = TASKS.find(t => t.id === current.id);
      const offline = offlineEval(task, current.text || "");
      current.feedback = Object.assign({ source: "offline" }, offline);
      screenWritingOne();
      const dbg = window.LinguaPhase3Debug;
      const cfg = dbg && dbg.onlineCfg;
      try {
        const payload = {
            mode: "writing",
            level: task.level,
            profileKind: "adult",
            messages: [{ role: "user", content: "Evaluate this learner writing for task: " + task.titleFa + "\nPrompt: " + task.promptFa + "\nText:\n" + (current.text || "") }]
          };
        const ai = dbg && dbg.OnlineAI;
        let res, data;
        if (ai && typeof ai.request === "function") {
          const r = await ai.request("POST", "/tutor", payload);
          res = { ok: !!r.ok, status: r.status || 0 };
          data = r.data || {};
        } else {
          const url = String((cfg && cfg.url) || "https://lingua-ai-tutor-io4n.netlify.app").replace(/\/+$/, "") || "https://lingua-ai-tutor-io4n.netlify.app";
          const raw = await fetch(url + "/tutor", {
            method: "POST",
            headers: (function(){ var h={ "Content-Type": "application/json", "X-Lingua-Client": "com.peymanzibaeifar.linguaai" }; var c=cfg && cfg.code; if(c){ h["X-Lingua-Access"]=c; h["X-Lingua-Access-Code"]=c; } return h; })(),
            body: JSON.stringify(payload)
          });
          res = raw;
          data = await raw.json();
        }
        if (res.ok && data && data.ok) {
          current.feedback = {
            source: "online",
            correctionsFa: data.correctionsFa || data.explanationFa || offline.correctionsFa,
            rewrite: data.rewrite || data.corrected || offline.rewrite,
            upgradeFa: data.upgradeFa || data.reply || offline.upgradeFa
          };
          screenWritingOne();
        }
      } catch (err) { }
    }
  });
})();
