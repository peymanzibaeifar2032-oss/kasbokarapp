"use strict";
(function (W) {
  var R = W.RADAR;
  var CAT = {
    path: "مسیر", similar: "نمونه‌های مشابه", methods: "روش‌ها", learning: "آموزش",
    tools: "ابزارها", github: "کد و متن‌باز", experience: "تجربه‌ها",
    risks: "ریسک‌ها", costs: "هزینه‌ها", ideas: "ایده‌ها", actions: "قدم بعدی"
  };
  var lastReport = null;
  var lastTitle = "";
  var running = false;
  var stateHtml = "";
  var showHist = false;
  var syncedOnce = false;

  function loadHist() { return R.loadJson(R.KEYS.research, []); }
  function saveHist(hs) { R.saveJson(R.KEYS.research, hs.slice(0, 80)); }

  function pack(h) {
    var r = h.r || {};
    return {
      id: h.id,
      updatedAt: h.at || Date.now(),
      payload: {
        v: 1, type: r.type || "question", question: h.title || r.question || "", focus: r.focus || "",
        status: r.status || "ok", summary: r.summary || "", directAnswer: r.directAnswer || "",
        confidence: r.confidence || "", confidenceReason: r.confidenceReason || "",
        path: r.path || [], queries: r.queries || [],
        sources: (r.sources || []).slice(0, 40).map(function (s) {
          return { url: s.url, title: s.title, snippet: s.snippet, takeaway: s.takeaway, sourceType: s.type, why: s.why, ref: s.id, category: s.category };
        }),
        findings: (r.findings || []).slice(0, 30).map(function (f) {
          return { category: f.category, title: f.title, detail: f.detail, action: f.action };
        }),
        createdAt: h.at, finishedAt: h.at
      }
    };
  }

  function doSync() {
    var t = R.getToken();
    if (!t || !R.getAuth().sync) return;
    fetch("/api/radar-research/sync", { headers: { Authorization: "Bearer " + t }, cache: "no-store" })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.s !== 200 || !x.j || !x.j.items) return;
        var hs = loadHist();
        var have = {};
        hs.forEach(function (h) { if (h.id) have[h.id] = h; });
        x.j.items.forEach(function (it) {
          if (!it.id || have[it.id]) return;
          var p = it.payload || {};
          hs.unshift({ id: it.id, at: it.updatedAt || Date.now(), title: p.question || "تحقیق", r: p });
          have[it.id] = true;
        });
        hs.forEach(function (h) { if (!h.id) h.id = R.uid("w"); });
        saveHist(hs);
        var remote = {};
        x.j.items.forEach(function (it) { if (it.id) remote[it.id] = it.updatedAt || 0; });
        var push = hs.filter(function (h) { return h.id && (!remote[h.id] || (h.at || 0) > remote[h.id]); }).slice(0, 40).map(pack);
        if (push.length) {
          fetch("/api/radar-research/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + t },
            body: JSON.stringify({ v: 1, items: push })
          }).catch(function () {});
        }
      }).catch(function () {});
  }

  function reportToPlain(r) {
    var parts = [];
    if (lastTitle) parts.push("موضوع: " + lastTitle);
    if (r.directAnswer) parts.push("جواب مستقیم:\n" + r.directAnswer);
    if (r.summary) parts.push("خلاصه:\n" + r.summary);
    if (r.path && r.path.length) parts.push("مسیر پیشنهادی:\n- " + r.path.join("\n- "));
    if (r.findings && r.findings.length) {
      parts.push("یافته‌ها:\n" + r.findings.map(function (f) { return "• " + f.title + ": " + f.detail; }).join("\n"));
    }
    return parts.join("\n\n");
  }

  function renderReportHtml(r) {
    if (!r) return "";
    var out = '<div class="between" style="margin-bottom:8px"><b>نتیجه تحقیق</b><button type="button" id="copyReportBtn" class="btn-ghost btn-xs">📋 کپی گزارش</button></div>';
    if (r.directAnswer) {
      out += '<div class="card accent-emerald"><div class="between"><b>جواب مستقیم</b>' +
        (r.confidence ? '<span class="badge emerald">' + R.esc(r.confidence) + '</span>' : '') +
        '</div><p class="selectable" style="margin:8px 0 0">' + R.esc(r.directAnswer) + '</p>' +
        (r.confidenceReason ? '<div class="faint" style="margin-top:4px">' + R.esc(r.confidenceReason) + '</div>' : '') + '</div>';
    }
    if (r.summary) {
      out += '<div class="card"><b>خلاصه</b><p class="muted selectable" style="margin:6px 0">' + R.esc(r.summary) + '</p>' +
        (r.path && r.path.length ? '<b>مسیر پیشنهادی</b><ul style="padding-right:18px;margin:6px 0">' + r.path.map(function (p) { return '<li class="selectable">' + R.esc(p) + '</li>'; }).join("") + '</ul>' : '') + '</div>';
    }
    if (r.findings && r.findings.length) {
      out += '<div class="card"><b>یافته‌ها</b>' + r.findings.map(function (f) {
        return '<div class="sep"></div><span class="badge violet">' + R.esc(CAT[f.category] || f.category || "نکته") + '</span> <b>' + R.esc(f.title) + '</b>' +
          '<div class="muted selectable" style="margin-top:4px">' + R.esc(f.detail) + (f.action ? '<br>👉 ' + R.esc(f.action) : '') + '</div>';
      }).join("") + '</div>';
    }
    if (r.sources && r.sources.length) {
      out += '<div class="card"><b>منابع (' + R.faNum(r.sources.length) + ')</b>' + r.sources.map(function (s) {
        var su = R.safeLink(s.url);
        return '<div class="sep"></div><span class="badge">' + R.esc(CAT[s.category] || s.category || "منبع") + '</span> ' +
          (su ? '<a style="color:var(--cyan);word-break:break-all" href="' + R.esc(su) + '" target="_blank" rel="noopener noreferrer">' + R.esc(s.title || su) + '</a>' : R.esc(s.title || "")) +
          '<div class="muted selectable" style="margin-top:4px">' + (s.takeaway ? "🇮🇷 " + R.esc(s.takeaway) : R.esc(s.snippet || "")) + '</div>';
      }).join("") + '</div>';

      out += '<div class="card" id="fuBox"><b>سؤال تکمیلی از این تحقیق</b><div id="fuHist"></div>' +
        '<textarea id="fuQ" rows="2" maxlength="500" placeholder="سؤال بعدی را بنویس…"></textarea>' +
        '<div class="row-wrap" style="margin:8px 0">' + (r.followUps || []).map(function (c) {
          return '<button type="button" class="chip fu-chip">' + R.esc(c) + '</button>';
        }).join("") + '</div>' +
        '<button type="button" id="fuGoBtn" class="btn-block btn-sm">بپرس</button><div id="fuState" class="muted" style="margin-top:6px"></div></div>';
    }
    return out;
  }

  async function runResearch() {
    var t = R.getToken();
    if (!t) { R.toast("ابتدا با گوگل وارد شو."); return; }
    var titleEl = document.getElementById("resTitle");
    var title = titleEl ? titleEl.value.trim() : "";
    if (title.length < 2) { stateHtml = '<span class="err">موضوع تحقیق را بنویس.</span>'; renderResearch(); return; }
    var type = document.getElementById("resType").value;
    var goal = document.getElementById("resGoal").value.trim();
    var focus = document.getElementById("resFocus").value.trim();
    var ctx = { title: title };
    if (goal) ctx.goal = goal;
    if (focus) { ctx.focus = focus; if (type === "question") ctx.question = focus; }
    if (type === "question" && !ctx.question) ctx.question = title;

    running = true;
    lastTitle = title;
    stateHtml = "در حال جست‌وجو و تحلیل… (حدود ۱۵ تا ۶۰ ثانیه) ⏳";
    renderResearch();

    try {
      var res = await fetch("/api/radar-research", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + t },
        body: JSON.stringify({ v: 1, type: type, context: ctx })
      });
      var j = await res.json();
      if (res.status === 401 || j.error) {
        stateHtml = '<span class="err">' + R.esc(j.message || "خطا در انجام تحقیق") + '</span>';
      } else {
        lastReport = j;
        stateHtml = '<span class="ok">تحقیق آماده شد ✅</span>' + (j.remainingToday ? ' — باقی‌مانده امروز: ' + R.faNum(j.remainingToday.researches) : '');
        var hs = loadHist();
        hs.unshift({ id: R.uid("w"), at: Date.now(), title: title, r: j });
        saveHist(hs);
        doSync();
      }
    } catch (e) {
      stateHtml = '<span class="err">اتصال قطع شد؛ دوباره امتحان کن.</span>';
    } finally {
      running = false;
      renderResearch();
    }
  }

  async function askFollowup() {
    var t = R.getToken();
    var qEl = document.getElementById("fuQ");
    var q = qEl ? qEl.value.trim() : "";
    if (!q || q.length < 3 || !lastReport || !t) return;
    var btn = document.getElementById("fuGoBtn");
    var st = document.getElementById("fuState");
    if (btn) btn.disabled = true;
    if (st) st.textContent = "در حال پاسخ…";
    try {
      var body = {
        v: 1, type: "followup", question: q,
        report: {
          title: lastTitle,
          summary: lastReport.summary || "",
          directAnswer: lastReport.directAnswer || "",
          sources: (lastReport.sources || []).slice(0, 16).map(function (s, i) {
            return { id: s.id || ("S" + (i + 1)), title: s.title, takeaway: s.takeaway, snippet: s.snippet };
          }),
          findings: (lastReport.findings || []).slice(0, 8).map(function (f) { return { title: f.title, detail: f.detail }; })
        }
      };
      var res = await fetch("/api/radar-research", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + t },
        body: JSON.stringify(body)
      });
      var j = await res.json();
      if (j.error) { if (st) st.innerHTML = '<span class="err">' + R.esc(j.message || "خطا") + '</span>'; }
      else {
        if (st) st.textContent = "";
        var hist = document.getElementById("fuHist");
        if (hist) hist.innerHTML += '<div class="sep"></div><div class="faint">پرسیدی: ' + R.esc(q) + '</div><div class="selectable">' + R.esc(j.answer || "") + '</div>';
        if (qEl) qEl.value = "";
      }
    } catch (e) {
      if (st) st.innerHTML = '<span class="err">اتصال قطع شد.</span>';
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function renderResearch() {
    var root = document.getElementById("view-research");
    if (!root) return;
    if (!syncedOnce && R.getAuth().sync) { syncedOnce = true; doSync(); }
    var hs = loadHist();

    var html = '<div class="topbar"><div><h1>🔎 تحقیق هوشمند</h1><div class="sub">جست‌وجوی چندمنبعی + خلاصه فارسی</div></div>' +
      '<button type="button" id="toggleHistBtn" class="btn-ghost btn-sm">' + (showHist ? 'بستن تاریخچه' : '📚 تاریخچه (' + R.faNum(hs.length) + ')') + '</button></div>';

    if (!R.getToken()) {
      html += '<div class="card accent-violet"><div class="muted">برای اجرای تحقیق هوشمند و همگام‌سازی نتایج، با حساب گوگل وارد شو.</div>' +
        '<a class="btn btn-block" style="margin-top:10px" href="/api/radar-login?app=web">ورود با گوگل</a></div>';
    }

    html += '<div class="card">';
    html += '<label class="fld" style="margin-top:0">موضوع یا سؤال تحقیق</label><input id="resTitle" value="' + R.esc(lastTitle) + '" placeholder="مثلاً: قوانین ویزای هنری O-1B برای تاتوآرتیست">';
    html += '<div class="grid2"><div><label class="fld">نوع تحقیق</label><select id="resType">' +
      '<option value="question">سؤال آزاد</option><option value="project">پروژه</option><option value="opportunity">فرصت شغلی</option><option value="decision">تصمیم‌گیری</option><option value="goal">هدف</option>' +
    '</select></div><div><label class="fld">هدف (اختیاری)</label><input id="resGoal" placeholder="برای چه کاری؟"></div></div>';
    html += '<label class="fld">تمرکز خاص (اختیاری)</label><input id="resFocus" placeholder="مثلاً: هزینه، مدارک، یا شهر خاص">';
    html += '<button type="button" id="resGoBtn" class="btn-block" style="margin-top:12px"' + (running ? ' disabled' : '') + '>' + (running ? 'در حال تحقیق… ⏳' : '🔎 شروع تحقیق') + '</button>';
    if (stateHtml) html += '<div style="margin-top:8px" class="muted">' + stateHtml + '</div>';
    html += '</div>';

    if (showHist) {
      html += '<div class="card"><b>تاریخچه تحقیقات ذخیره</b>';
      if (!hs.length) html += '<div class="muted" style="margin-top:6px">هنوز تحقیقی ذخیره نشده.</div>';
      else {
        hs.forEach(function (item, idx) {
          html += '<div class="sep"></div><div class="between">' +
            '<div class="flex1" style="cursor:pointer" data-open-h="' + idx + '"><div style="font-weight:700">' + R.esc(item.title || "تحقیق") + '</div>' +
            '<div class="faint">' + R.fmtDate(item.at) + '</div></div>' +
            '<button type="button" class="btn-coral btn-xs" data-del-h="' + idx + '">حذف</button></div>';
        });
      }
      html += '</div>';
    }

    if (lastReport) html += renderReportHtml(lastReport);

    root.innerHTML = html;

    document.getElementById("resGoBtn").onclick = runResearch;
    document.getElementById("toggleHistBtn").onclick = function () { showHist = !showHist; renderResearch(); };
    var cpBtn = document.getElementById("copyReportBtn");
    if (cpBtn) cpBtn.onclick = function () { R.copyText(reportToPlain(lastReport), "گزارش کپی شد ✅"); };
    var fuGo = document.getElementById("fuGoBtn");
    if (fuGo) fuGo.onclick = askFollowup;
    root.querySelectorAll(".fu-chip").forEach(function (b) {
      b.onclick = function () { var q = document.getElementById("fuQ"); if (q) q.value = b.textContent; };
    });
    root.querySelectorAll("[data-open-h]").forEach(function (el) {
      el.onclick = function () {
        var it = hs[+el.getAttribute("data-open-h")];
        if (it) { lastTitle = it.title || ""; lastReport = it.r; showHist = false; renderResearch(); }
      };
    });
    root.querySelectorAll("[data-del-h]").forEach(function (b) {
      b.onclick = function () {
        var arr = loadHist();
        arr.splice(+b.getAttribute("data-del-h"), 1);
        saveHist(arr);
        renderResearch();
      };
    });
  }

  W.RADAR_TABS = W.RADAR_TABS || {};
  W.RADAR_TABS.research = { render: renderResearch };
})(window);
