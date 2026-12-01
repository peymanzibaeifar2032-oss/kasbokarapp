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
      $("who").textContent = "وصل هستی ✅ — تحقیق باقی‌ماندهٔ امروز: " + (s.remainingToday ? s.remainingToday.researches : "؟");
    }).catch(function () { show("app", true); $("who").textContent = "اتصال به سرور برقرار نشد؛ اینترنت را بررسی کن."; });
  }

  function render(r) {
    var out = "";
    if (r.status === "paused" || (r.message && String(r.message).indexOf("سهمیه") >= 0)) out += '<div class="card"><b>' + esc(r.message || "سهمیه موقتاً تمام شده؛ تحقیق ادامه می‌یابد") + "</b></div>";
    if (r.summary) out += '<div class="card"><b>خلاصه</b><p class="muted">' + esc(r.summary) + "</p>" + (r.path && r.path.length ? "<b>مسیر پیشنهادی</b><ul>" + r.path.map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul>" : "") + "</div>";
    if (r.findings && r.findings.length) out += '<div class="card"><b>یافته‌ها</b>' + r.findings.map(function (f) { return '<div class="src"><span class="tag">' + esc(CAT[f.category] || f.category) + "</span><b>" + esc(f.title) + '</b><div class="muted">' + esc(f.detail) + (f.action ? "<br>👉 " + esc(f.action) : "") + "</div></div>"; }).join("") + "</div>";
    if (r.contradictions && r.contradictions.length) out += '<div class="card"><b>تناقض‌ها</b><ul>' + r.contradictions.map(function (c) { return "<li>" + esc(c) + "</li>"; }).join("") + "</ul></div>";
    if (r.sources && r.sources.length) out += '<div class="card"><b>منابع (' + r.sources.length + ")</b>" + r.sources.map(function (s) { var u = safeUrl(s.url); return '<div class="src"><span class="tag">' + esc(CAT[s.category] || s.category) + "</span>" + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + "</a>" : esc(s.title)) + '<div class="muted">' + (s.takeaway ? "🇮🇷 " + esc(s.takeaway) : esc(s.snippet) + (s.lang === "en" ? ' <span class="tag">متن انگلیسی</span>' : "")) + (s.takeaway && s.lang && s.lang !== "fa" ? ' <span class="tag">ترجمه‌شده</span><details><summary>نمایش متن اصلی</summary><span class="muted">' + esc(s.snippet || "") + "</span></details>" : "") + (s.why ? "<br>چرا مهم است: " + esc(s.why) : "") + (s.howToUse ? "<br>💡 " + esc(s.howToUse) : "") + "</div></div>"; }).join("") + "</div>";
    if (r.warnings && r.warnings.length) out += '<div class="card muted">' + r.warnings.map(esc).join("<br>") + "</div>";
    $("result").innerHTML = out || '<div class="card muted">نتیجه‌ای نبود.</div>';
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
        try { var hs = JSON.parse(localStorage.getItem(HKEY) || "[]"); hs.unshift({ at: Date.now(), title: title, r: x.j }); localStorage.setItem(HKEY, JSON.stringify(hs.slice(0, 15))); } catch (e) {}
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
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/radar-web/sw.js", { scope: "/radar-web/" }).catch(function () {});
  status();
})();
