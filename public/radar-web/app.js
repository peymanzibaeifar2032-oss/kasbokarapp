"use strict";
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var KEY = "radar-web-token", HKEY = "radar-web-history";
  var CAT = { path: "مسیر", similar: "نمونه‌های مشابه", methods: "روش‌ها", learning: "آموزش", tools: "ابزارها", github: "کد و متن‌باز", experience: "تجربه‌ها", risks: "ریسک‌ها", costs: "هزینه‌ها", ideas: "ایده‌ها", actions: "قدم بعدی" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function safeUrl(u) { try { var x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch (e) { return null; } }
  function token() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function show(id, on) { $(id).classList.toggle("hide", !on); }

  // token / status handed back by /api/radar-login in the URL fragment
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get("token")) { try { localStorage.setItem(KEY, h.get("token")); } catch (e) {} }
  if (h.get("token") || h.get("status")) history.replaceState(null, "", "/radar-web/");
  var pendingMsg = h.get("status") === "pending" ? "درخواستت ثبت شد ✅ وقتی مدیر تأیید کرد، دوباره «ورود با گوگل» را بزن." : h.get("status") === "blocked" ? "دسترسی تحقیق برای این حساب بسته شده است." : "";

  function loggedOut(msg) {
    try { localStorage.removeItem(KEY); } catch (e) {}
    show("app", false); show("login", true);
    if (msg) $("loginMsg").textContent = msg;
  }

  function status() {
    var t = token();
    if (!t) return loggedOut(pendingMsg);
    fetch("/api/radar-research", { headers: { Authorization: "Bearer " + t }, cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
      if (!s.configured) { show("login", true); $("loginMsg").textContent = "تحقیق روی سرور فعلاً آماده نیست."; return; }
      if (!s.paired) return loggedOut(s.accessStatus === "blocked" ? "دسترسی تحقیق برای این حساب بسته شده است." : s.accessStatus === "pending" ? "هنوز منتظر تأیید مدیر هستی. بعد از تأیید دوباره وارد شو." : "دوباره وارد شو.");
      show("login", false); show("app", true);
      $("who").textContent = "وصل هستی ✅ — تحقیق باقی‌ماندهٔ امروز: " + (s.remainingToday ? s.remainingToday.researches : "؟")
        + (s.sync ? " — همگام با گوشی‌های همین حساب." : " — برای همگام‌سازی با گوگل وارد شو");
      if (s.sync) doSync(t);
    }).catch(function () { show("app", true); $("who").textContent = "اتصال به سرور برقرار نشد؛ اینترنت را بررسی کن."; });
  }

  function render(r) {
    var out = "";
    if (r.status === "paused" || (r.message && String(r.message).indexOf("سهمیه") >= 0)) out += '<div class="card"><b>' + esc(r.message || "سهمیه موقتاً تمام شده؛ تحقیق ادامه می‌یابد") + "</b></div>";
    if (r.directAnswer) out += '<div class="card"><b>جواب مستقیم</b> ' + (r.confidence ? '<span class="tag">' + esc(r.confidence) + '</span>' : '') + '<p>' + esc(r.directAnswer) + '</p>' + (r.confidenceReason ? '<div class="muted">' + esc(r.confidenceReason) + '</div>' : '') + '</div>';
    if (r.summary) out += '<div class="card"><b>خلاصه</b><p class="muted">' + esc(r.summary) + "</p>" + (r.path && r.path.length ? "<b>مسیر پیشنهادی</b><ul>" + r.path.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") + "</div>";
    if (r.findings && r.findings.length) out += '<div class="card"><b>یافته‌ها</b>' + r.findings.map(function (f) { return '<div class="src"><span class="tag">' + esc(CAT[f.category] || f.category) + "</span><b>" + esc(f.title) + '</b><div class="muted">' + esc(f.detail) + (f.action ? "<br>👉 " + esc(f.action) : "") + "</div></div>"; }).join("") + "</div>";
    if (r.contradictions && r.contradictions.length) out += '<div class="card"><b>تناقض‌ها</b><ul>' + r.contradictions.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></div>";
    if (r.sources && r.sources.length) out += '<div class="card"><b>منابع (' + r.sources.length + ")</b>" + r.sources.map(function (s) { var u = safeUrl(s.url); return '<div class="src"><span class="tag">' + esc(CAT[s.category] || s.category) + "</span>" + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + "</a>" : esc(s.title)) + '<div class="muted">' + (s.takeaway ? "🇮🇷 " + esc(s.takeaway) : esc(s.snippet) + (s.lang === "en" ? ' <span class="tag">متن انگلیسی</span>' : "")) + (s.takeaway && s.lang && s.lang !== "fa" ? ' <span class="tag">ترجمه‌شده</span><details><summary>نمایش متن اصلی</summary><span class="muted">' + esc(s.snippet || "") + "</span></details>" : "") + (s.why ? "<br>چرا مهم است: " + esc(s.why) : "") + (s.howToUse ? "<br>💡 " + esc(s.howToUse) : "") + "</div></div>"; }).join("") + "</div>";
    if (r.warnings && r.warnings.length) out += '<div class="card muted">' + r.warnings.map(esc).join("<br>") + "</div>";
    if (r.sources && r.sources.length) {
      out += '<div class="card" id="fu"><b>سؤال بعدی بپرس</b><div id="fuhist"></div><textarea id="fuq" rows="2" maxlength="500" placeholder="سؤال بعدی را بنویس"></textarea>';
      (r.followUps || []).forEach(function (c) { out += '<button type="button" class="ghost fu-chip" style="width:auto;display:inline-block;margin:6px 6px 0 0">' + esc(c) + "</button>"; });
      out += '<button type="button" id="fugo">بپرس</button><div id="fustate" class="muted"></div></div>';
    }
    $("result").innerHTML = out || '<div class="card muted">نتیجه‌ای نبود.</div>';
    window.__lastReport = r;
    Array.prototype.forEach.call(document.querySelectorAll(".fu-chip"), function (b) { b.onclick = function () { $("fuq").value = b.textContent; }; });
    if ($("fugo")) $("fugo").onclick = function () { askFollowup(); };
  }

  $("go").onclick = function () {
    var t = token(); if (!t) return loggedOut();
    var title = $("title").value.trim(); if (title.length < 2) { $("state").innerHTML = '<span class="err">موضوع را بنویس.</span>'; return; }
    var type = $("type").value, focus = $("focus").value.trim(), goal = $("goal").value.trim();
    var ctx = { title: title };
    if (goal) ctx.goal = goal;
    if (focus) { ctx.focus = focus; if (type === "question") ctx.question = focus; }
    if (type === "question" && !ctx.question) ctx.question = title;
    $("go").disabled = true; $("state").textContent = "در حال جست‌وجو و تحلیل… (حدود ۱۰ تا ۶۰ ثانیه)"; $("result").innerHTML = "";
    fetch("/api/radar-research", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify({ v: 1, type: type, context: ctx }) })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.s === 401) return loggedOut(x.j.message);
        if (x.j.error) { $("state").innerHTML = '<span class="err">' + esc(x.j.message || "خطا") + "</span>"; return; }
        $("state").innerHTML = '<span class="ok">انجام شد ✅</span>' + (x.j.remainingToday ? " — باقی‌ماندهٔ امروز: " + x.j.remainingToday.researches : "");
        render(x.j);
        try { var hs = JSON.parse(localStorage.getItem(HKEY) || "[]"); hs.unshift({ id: nid(), at: Date.now(), title: title, r: x.j }); localStorage.setItem(HKEY, JSON.stringify(hs.slice(0, 80))); } catch (e) {} doSync(t);
      })
      .catch(function () { $("state").innerHTML = '<span class="err">اتصال قطع شد؛ دوباره امتحان کن.</span>'; })
      .then(function () { $("go").disabled = false; });
  };
  $("hist").onclick = function () {
    var hs = []; try { hs = JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch (e) {}
    $("history").innerHTML = hs.length ? '<div class="card">' + hs.map(function (x, i) { return '<button class="ghost" data-i="' + i + '">' + esc(x.title) + " — " + new Date(x.at).toLocaleDateString("fa-IR") + "</button>"; }).join("") + "</div>" : '<div class="card muted">هنوز تحقیقی ذخیره نشده.</div>';
    Array.prototype.forEach.call($("history").querySelectorAll("button"), function (b) { b.onclick = function () { render(hs[+b.getAttribute("data-i")].r); window.scrollTo(0, 0); }; });
  };
  $("out").onclick = function () { loggedOut("خارج شدی."); };
  function nid() { return "w" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function loadHist() { try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch (e) { return []; } }
  function pack(h) {
    var r = h.r || {};
    return { id: h.id, updatedAt: h.at || Date.now(), payload: { v: 1, type: r.type || "question", question: h.title || r.question || "", focus: r.focus || "", status: r.status || "ok", summary: r.summary || "", directAnswer: r.directAnswer || "", confidence: r.confidence || "", confidenceReason: r.confidenceReason || "", path: r.path || [], queries: r.queries || [], sources: (r.sources || []).slice(0, 40).map(function (s) { return { url: s.url, title: s.title, snippet: s.snippet, takeaway: s.takeaway, sourceType: s.type, why: s.why, ref: s.id, category: s.category }; }), findings: (r.findings || []).slice(0, 30).map(function (f) { return { category: f.category, title: f.title, detail: f.detail, action: f.action }; }), createdAt: h.at, finishedAt: h.at } };
  }
  function doSync(t) {
    if (!t) t = token(); if (!t) return;
    fetch("/api/radar-research/sync", { headers: { Authorization: "Bearer " + t }, cache: "no-store" }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); }).then(function (x) {
      if (x.s === 403 || (x.j && x.j.error === "need_google")) { $("who").textContent = ($("who").textContent || "") + " — برای همگام‌سازی با گوگل وارد شو"; return; }
      if (x.s !== 200 || !x.j || !x.j.items) return;
      var hs = loadHist();
      var have = {};
      hs.forEach(function (h) { if (h.id) have[h.id] = h; });
      (x.j.items || []).forEach(function (it) {
        if (!it.id || have[it.id]) return;
        var p = it.payload || {};
        hs.unshift({ id: it.id, at: it.updatedAt || Date.now(), title: p.question || "تحقیق", r: p });
        have[it.id] = true;
      });
      hs.forEach(function (h) { if (!h.id) h.id = nid(); });
      try { localStorage.setItem(HKEY, JSON.stringify(hs.slice(0, 80))); } catch (e) {}
      var remote = {};
      (x.j.items || []).forEach(function (it) { if (it.id) remote[it.id] = it.updatedAt || 0; });
      var push = hs.filter(function (h) { return h.id && (!remote[h.id] || (h.at || 0) > remote[h.id]); }).slice(0, 40).map(pack);
      if (push.length) fetch("/api/radar-research/sync", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t }, body: JSON.stringify({ v: 1, items: push }) }).catch(function () {});
    }).catch(function () {});
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/radar-web/sw.js", { scope: "/radar-web/" }).catch(function () {});
  status();
})();

  function askFollowup() {
    var q = ($("fuq") && $("fuq").value || "").trim();
    var r = window.__lastReport;
    if (!q || q.length < 3 || !r || !TOKEN) return;
    $("fugo").disabled = true; $("fustate").textContent = "در حال پاسخ…";
    var body = { v: 1, type: "followup", question: q, report: { title: ($("title") && $("title").value) || "", summary: r.summary || "", directAnswer: r.directAnswer || "", sources: (r.sources || []).slice(0, 16).map(function (s, i) { return { id: s.id || ("S" + (i + 1)), title: s.title, takeaway: s.takeaway, snippet: s.snippet }; }), findings: (r.findings || []).slice(0, 8).map(function (f) { return { title: f.title, detail: f.detail }; }) } };
    api("POST", "/api/radar-research", body).then(function (x) {
      $("fugo").disabled = false;
      if (x.j.error) { $("fustate").innerHTML = '<span class="err">' + esc(x.j.message || "خطا") + "</span>"; return; }
      $("fustate").textContent = "";
      $("fuhist").innerHTML += '<div class="src"><div class="muted">پرسیدی: ' + esc(q) + "</div>" + esc(x.j.answer || "") + "</div>";
      $("fuq").value = "";
      if (x.j.suggestions && x.j.suggestions.length) {
        var chips = "";
        x.j.suggestions.forEach(function (c) { chips += '<button type="button" class="ghost fu-chip" style="width:auto;display:inline-block;margin:6px 6px 0 0">' + esc(c) + "</button>"; });
        Array.prototype.forEach.call(document.getElementById("fu").querySelectorAll(".fu-chip"), function (b) { b.remove(); });
        $("fugo").insertAdjacentHTML("beforebegin", chips);
        Array.prototype.forEach.call(document.querySelectorAll(".fu-chip"), function (b) { b.onclick = function () { $("fuq").value = b.textContent; }; });
      }
    }).catch(function () { $("fugo").disabled = false; $("fustate").innerHTML = '<span class="err">اتصال قطع شد.</span>'; });
  }
