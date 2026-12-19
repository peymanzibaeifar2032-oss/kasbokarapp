"use strict";
(function (W) {
  var R = W.RADAR;

  // ---------- 1. Stencil Maker Modal ----------
  function openStencilModal() {
    var origDataUrl = "";
    var resultDataUrl = "";
    var styleMode = "ai";

    var html = '<div class="between"><h3 style="margin:0">✏️ استنسیل‌ساز حرفه‌ای تاتو</h3>' +
      '<button type="button" class="btn-ghost btn-xs" id="mClose">بستن</button></div>' +
      '<div class="muted" style="margin-top:4px">عکس را از گالری آیفون انتخاب کن؛ خروجی سیاه‌وسفید تمیز با خطوط کانتور، سایه‌های نقطه‌چین و بخش‌های کاملاً سیاه آماده می‌شود.</div>' +
      '<input type="file" id="stFile" accept="image/*" class="hide">' +
      '<button type="button" id="stPick" class="btn-ghost btn-block" style="margin-top:10px">📷 انتخاب عکس از گالری یا دوربین</button>' +
      '<div class="seg" style="margin-top:10px">' +
        '<button type="button" id="stAi" class="active">✨ هوش مصنوعی نقطه‌ای</button>' +
        '<button type="button" id="stLocal">⚡ محلی سریع (بدون AI)</button>' +
      '</div>' +
      '<div id="stLocalOpts" class="hide">' +
        '<label class="fld">حساسیت خطوط (<span id="stLineV">50</span>)</label><input type="range" id="stLine" min="10" max="90" value="50">' +
        '<label class="fld">تراکم نقطه‌چین سایه (<span id="stDotsV">50</span>)</label><input type="range" id="stDots" min="10" max="90" value="50">' +
        '<label class="fld">شدت سیاهی‌ها (<span id="stDarkV">50</span>)</label><input type="range" id="stDark" min="10" max="90" value="50">' +
      '</div>' +
      '<button type="button" id="stMake" class="btn-block" style="margin-top:10px" disabled>✏️ ساخت استنسیل</button>' +
      '<div id="stState" class="muted" style="margin-top:8px;text-align:center"></div>' +
      '<div id="stPreview" class="stencil-grid hide">' +
        '<div class="stencil-box"><div class="faint">عکس اصلی</div><img id="stOrigImg" alt="اصلی"></div>' +
        '<div class="stencil-box"><div class="faint">استنسیل آماده</div><img id="stOutImg" alt="استنسیل"></div>' +
      '</div>' +
      '<div id="stActions" class="row hide" style="margin-top:10px">' +
        '<a id="stDl" class="btn btn-emerald flex1" download="radar-stencil.png">⬇️ دانلود / ذخیره در آیفون</a>' +
      '</div>' +
      '<div id="stTip" class="faint hide" style="margin-top:6px;text-align:center">نکته آیفون: می‌توانی انگشتت را روی تصویر استنسیل نگه داری و «Save to Photos» را بزنی.</div>';

    R.openModal(html, function (sh) {
      sh.querySelector("#mClose").onclick = R.closeModal;
      var pick = sh.querySelector("#stPick");
      var file = sh.querySelector("#stFile");
      var make = sh.querySelector("#stMake");
      var state = sh.querySelector("#stState");
      var prev = sh.querySelector("#stPreview");
      var origImg = sh.querySelector("#stOrigImg");
      var outImg = sh.querySelector("#stOutImg");
      var acts = sh.querySelector("#stActions");
      var dl = sh.querySelector("#stDl");
      var tip = sh.querySelector("#stTip");
      var aiBtn = sh.querySelector("#stAi");
      var locBtn = sh.querySelector("#stLocal");
      var locOpts = sh.querySelector("#stLocalOpts");

      aiBtn.onclick = function () { styleMode = "ai"; aiBtn.classList.add("active"); locBtn.classList.remove("active"); locOpts.classList.add("hide"); };
      locBtn.onclick = function () { styleMode = "local"; locBtn.classList.add("active"); aiBtn.classList.remove("active"); locOpts.classList.remove("hide"); };
      ["Line", "Dots", "Dark"].forEach(function (k) {
        var el = sh.querySelector("#st" + k);
        el.oninput = function () { sh.querySelector("#st" + k + "V").textContent = el.value; };
      });

      pick.onclick = function () { file.click(); };
      file.onchange = async function () {
        var f = this.files && this.files[0];
        if (!f) return;
        try {
          origDataUrl = await R.resizeImageFile(f, 1280, 0.9);
          origImg.src = origDataUrl;
          outImg.src = origDataUrl;
          prev.classList.remove("hide");
          make.disabled = false;
          state.textContent = "عکس آماده است؛ روی «ساخت استنسیل» بزن.";
        } catch (e) { R.toast("عکس خوانده نشد."); }
      };

      make.onclick = async function () {
        if (!origDataUrl) return;
        if (!R.getToken()) { R.toast("ابتدا با گوگل وارد شو."); return; }
        make.disabled = true;
        state.textContent = "در حال ساخت استنسیل… ⏳";
        acts.classList.add("hide"); tip.classList.add("hide");
        try {
          var payload = await R.imageToGrayPayload(origDataUrl, 1000);
          if (styleMode === "local") {
            payload.style = "local";
            payload.line = +sh.querySelector("#stLine").value;
            payload.dots = +sh.querySelector("#stDots").value;
            payload.dark = +sh.querySelector("#stDark").value;
          }
          var res = await R.apiOp("stencil", payload);
          var d = await res.json();
          if (!d || typeof d.image !== "string") throw new Error("استنسیل ساخته نشد.");
          resultDataUrl = d.image;
          outImg.src = resultDataUrl;
          dl.href = resultDataUrl;
          dl.download = "radar-stencil-" + Date.now() + ".png";
          acts.classList.remove("hide");
          tip.classList.remove("hide");
          state.innerHTML = '<span class="ok">استنسیل آماده شد ✅</span> (' + (d.provider === "ai-stencil" ? "هوش مصنوعی نقطه‌ای" : "موتور محلی") + ')';
        } catch (e) {
          state.innerHTML = '<span class="err">' + R.esc(e.message || "خطا در ساخت استنسیل") + '</span>';
        } finally {
          make.disabled = false;
        }
      };
    });
  }

  // ---------- 2. Tasks Modal ----------
  function openTasksModal() {
    function draw() {
      var list = R.loadJson(R.KEYS.tasks, []);
      var html = '<div class="between"><h3 style="margin:0">✅ کارهای روزانه</h3><button type="button" class="btn-ghost btn-xs" id="mClose">بستن</button></div>' +
        '<div class="row" style="margin-top:10px"><input id="tNew" placeholder="کار جدید بنویس…"><button type="button" id="tAdd" class="btn-sm">＋</button></div>' +
        '<div style="margin-top:10px">' + (list.length ? list.map(function (t, i) {
          return '<div class="check-item' + (t.done ? " done" : "") + '">' +
            '<button type="button" class="check-btn" data-tog="' + i + '">' + (t.done ? "✓" : "") + '</button>' +
            '<span class="txt flex1">' + R.esc(t.text) + '</span>' +
            '<button type="button" class="btn-ghost btn-xs" data-del="' + i + '">✕</button></div>';
        }).join("") : '<div class="muted" style="text-align:center;padding:12px">کاری ثبت نشده.</div>') + '</div>';
      R.openModal(html, function (sh) {
        sh.querySelector("#mClose").onclick = function () { R.closeModal(); renderMore(); };
        sh.querySelector("#tAdd").onclick = function () {
          var v = sh.querySelector("#tNew").value.trim();
          if (!v) return;
          list.unshift({ id: R.uid("t"), text: v, done: false, at: Date.now() });
          R.saveJson(R.KEYS.tasks, list); draw();
        };
        sh.querySelectorAll("[data-tog]").forEach(function (b) {
          b.onclick = function () { list[+b.getAttribute("data-tog")].done = !list[+b.getAttribute("data-tog")].done; R.saveJson(R.KEYS.tasks, list); draw(); };
        });
        sh.querySelectorAll("[data-del]").forEach(function (b) {
          b.onclick = function () { list.splice(+b.getAttribute("data-del"), 1); R.saveJson(R.KEYS.tasks, list); draw(); };
        });
      });
    }
    draw();
  }

  // ---------- 3. Finance Modal ----------
  function openFinanceModal() {
    function draw() {
      var list = R.loadJson(R.KEYS.finance, []);
      var inc = 0, exp = 0;
      list.forEach(function (x) { if (x.kind === "in") inc += Number(x.amount) || 0; else exp += Number(x.amount) || 0; });
      var bal = inc - exp;
      var html = '<div class="between"><h3 style="margin:0">💰 مالی شخصی</h3><button type="button" class="btn-ghost btn-xs" id="mClose">بستن</button></div>' +
        '<div class="grid3" style="margin-top:10px">' +
          '<div class="stat-tile"><div class="val ok" style="font-size:15px">' + R.faNum(inc.toLocaleString()) + '</div><div class="lbl">درآمد</div></div>' +
          '<div class="stat-tile"><div class="val err" style="font-size:15px">' + R.faNum(exp.toLocaleString()) + '</div><div class="lbl">هزینه</div></div>' +
          '<div class="stat-tile"><div class="val" style="font-size:15px;color:var(--cyan)">' + R.faNum(bal.toLocaleString()) + '</div><div class="lbl">مانده</div></div>' +
        '</div>' +
        '<div class="grid2" style="margin-top:8px"><select id="fKind"><option value="in">＋ درآمد</option><option value="out">− هزینه</option></select>' +
        '<input id="fAmt" type="number" inputmode="numeric" placeholder="مبلغ"></div>' +
        '<div class="row" style="margin-top:8px"><input id="fNote" placeholder="شرح (مثلاً تاتو، اجاره، خرید)"><button type="button" id="fAdd" class="btn-sm">ثبت</button></div>' +
        '<div style="margin-top:10px">' + (list.length ? list.slice(0, 25).map(function (x, i) {
          return '<div class="check-item"><span class="badge ' + (x.kind === "in" ? "emerald" : "coral") + '">' + (x.kind === "in" ? "درآمد" : "هزینه") + '</span>' +
            '<span class="flex1">' + R.esc(x.note || "بدون شرح") + '</span><b>' + R.faNum(Number(x.amount).toLocaleString()) + '</b>' +
            '<button type="button" class="btn-ghost btn-xs" data-del="' + i + '">✕</button></div>';
        }).join("") : '<div class="muted" style="text-align:center;padding:10px">تراکنشی ثبت نشده.</div>') + '</div>';
      R.openModal(html, function (sh) {
        sh.querySelector("#mClose").onclick = function () { R.closeModal(); renderMore(); };
        sh.querySelector("#fAdd").onclick = function () {
          var amt = Number(sh.querySelector("#fAmt").value);
          if (!amt || amt <= 0) { R.toast("مبلغ معتبر بنویس."); return; }
          list.unshift({ id: R.uid("f"), kind: sh.querySelector("#fKind").value, amount: amt, note: sh.querySelector("#fNote").value.trim(), at: Date.now() });
          R.saveJson(R.KEYS.finance, list); draw();
        };
        sh.querySelectorAll("[data-del]").forEach(function (b) {
          b.onclick = function () { list.splice(+b.getAttribute("data-del"), 1); R.saveJson(R.KEYS.finance, list); draw(); };
        });
      });
    }
    draw();
  }

  // ---------- 4. Notes & Memory Modal ----------
  function openNotesModal() {
    function draw() {
      var list = R.loadJson(R.KEYS.notes, []);
      var html = '<div class="between"><h3 style="margin:0">🧠 یادداشت‌ها و حافظه</h3><button type="button" class="btn-ghost btn-xs" id="mClose">بستن</button></div>' +
        '<textarea id="nTxt" rows="3" style="margin-top:10px" placeholder="ایده، درس، یا یادداشت مهمت را بنویس…"></textarea>' +
        '<button type="button" id="nAdd" class="btn-block btn-sm" style="margin-top:8px">ذخیره یادداشت</button>' +
        '<div style="margin-top:10px">' + (list.length ? list.map(function (n, i) {
          return '<div class="card"><div class="selectable" style="white-space:pre-line">' + R.esc(n.text) + '</div>' +
            '<div class="between" style="margin-top:6px"><span class="faint">' + R.fmtDateTime(n.at) + '</span>' +
            '<div class="row"><button type="button" class="btn-ghost btn-xs" data-cp="' + i + '">📋 کپی</button>' +
            '<button type="button" class="btn-coral btn-xs" data-del="' + i + '">حذف</button></div></div></div>';
        }).join("") : '<div class="muted" style="text-align:center;padding:10px">یادداشتی ثبت نشده.</div>') + '</div>';
      R.openModal(html, function (sh) {
        sh.querySelector("#mClose").onclick = function () { R.closeModal(); renderMore(); };
        sh.querySelector("#nAdd").onclick = function () {
          var v = sh.querySelector("#nTxt").value.trim();
          if (!v) return;
          list.unshift({ id: R.uid("n"), text: v, at: Date.now() });
          R.saveJson(R.KEYS.notes, list); draw();
        };
        sh.querySelectorAll("[data-cp]").forEach(function (b) {
          b.onclick = function () { R.copyText(list[+b.getAttribute("data-cp")].text, "یادداشت کپی شد ✅"); };
        });
        sh.querySelectorAll("[data-del]").forEach(function (b) {
          b.onclick = function () { list.splice(+b.getAttribute("data-del"), 1); R.saveJson(R.KEYS.notes, list); draw(); };
        });
      });
    }
    draw();
  }

  function renderMore() {
    var root = document.getElementById("view-more");
    if (!root) return;
    var auth = R.getAuth();
    var tasksOpen = R.loadJson(R.KEYS.tasks, []).filter(function (t) { return !t.done; }).length;
    var notesCnt = R.loadJson(R.KEYS.notes, []).length;
    var finList = R.loadJson(R.KEYS.finance, []);

    var html = '<div class="topbar"><div><h1>🧩 بیشتر</h1><div class="sub">ابزارها، استنسیل‌ساز، حساب و پشتیبان‌گیری</div></div></div>';

    // Featured Stencil Maker card
    html += '<div class="card hero" style="cursor:pointer" id="openStencilCard">' +
      '<div class="between"><div><div style="font-size:17px;font-weight:800">✏️ استنسیل‌ساز حرفه‌ای تاتو</div>' +
      '<div class="muted">تبدیل عکس به استنسیل نقطه‌ای تمیز + ذخیره مستقیم در گالری آیفون</div></div>' +
      '<span class="badge emerald">باز کردن</span></div></div>';

    // Tools grid
    html += '<div class="grid2" style="margin-bottom:12px">' +
      '<div class="card" style="margin:0;cursor:pointer" id="openTasksCard"><div style="font-size:22px">✅</div><b>کارهای روزانه</b><div class="faint">' + R.faNum(tasksOpen) + ' کار باز</div></div>' +
      '<div class="card" style="margin:0;cursor:pointer" id="openFinanceCard"><div style="font-size:22px">💰</div><b>مالی شخصی</b><div class="faint">' + R.faNum(finList.length) + ' تراکنش</div></div>' +
      '<div class="card" style="margin:0;cursor:pointer" id="openNotesCard"><div style="font-size:22px">🧠</div><b>یادداشت و حافظه</b><div class="faint">' + R.faNum(notesCnt) + ' یادداشت</div></div>' +
      '<a class="card" style="margin:0;text-decoration:none;color:inherit;display:block" href="/radar-web/chat.html"><div style="font-size:22px">💬</div><b>چت تمام‌صفحه</b><div class="faint">نسخه کلاسیک چت</div></a>' +
    '</div>';

    // Google Account card
    html += '<div class="card accent-violet"><b>🔐 حساب گوگل</b>';
    if (auth.paired) {
      html += '<div class="muted" style="margin-top:6px">متصل به سرور رادار ✅' +
        (auth.remaining ? (' — باقی‌مانده تحقیق امروز: ' + R.faNum(auth.remaining.researches)) : '') + '</div>' +
        '<button type="button" id="logoutBtn" class="btn-coral btn-sm" style="margin-top:10px">خروج از حساب</button>';
    } else {
      html += '<div class="muted" style="margin-top:6px">' + R.esc(auth.message || "برای فعال شدن چت هوشمند، استنسیل‌ساز، تحقیق و فرصت‌های جهانی وارد شو.") + '</div>' +
        '<a class="btn btn-block" style="margin-top:10px" href="/api/radar-login?app=web">ورود با حساب گوگل</a>';
    }
    html += '</div>';

    // Backup & Restore card
    html += '<div class="card"><b>💾 پشتیبان‌گیری و بازیابی (JSON)</b>' +
      '<div class="muted" style="margin-top:4px">از تمام پروژه‌ها، کارها، فرصت‌های شخصی، یادداشت‌ها، مالی، تاریخچه تحقیق و چت‌ها فایل پشتیبان بگیر یا بازیابی کن.</div>' +
      '<input type="file" id="impFile" accept="application/json,.json" class="hide">' +
      '<div class="row" style="margin-top:10px">' +
        '<button type="button" id="expBtn" class="btn-ghost flex1 btn-sm">⬇️ ذخیره پشتیبان</button>' +
        '<button type="button" id="impBtn" class="btn-ghost flex1 btn-sm">⬆️ بازیابی فایل</button>' +
      '</div></div>';

    // iPhone Home Screen Install Guide
    html += '<div class="card accent-cyan"><b>📲 راهنمای نصب روی صفحه اصلی آیفون</b>' +
      '<ol class="muted" style="padding-right:18px;margin:8px 0 0">' +
        '<li>این صفحه (<b>kasbokarapp.com/radar-web/</b>) را در مرورگر <b>Safari</b> باز کن.</li>' +
        '<li>دکمه <b>اشتراک‌گذاری (Share ⬆️)</b> در پایین صفحه را بزن.</li>' +
        '<li>گزینه <b>Add to Home Screen</b> (افزودن به صفحه اصلی) را انتخاب کن.</li>' +
        '<li>بالا سمت راست روی <b>Add</b> بزن؛ آیکون رادار مثل یک اپلیکیشن واقعی روی صفحه آیفونت می‌آید.</li>' +
      '</ol></div>';

    root.innerHTML = html;

    document.getElementById("openStencilCard").onclick = openStencilModal;
    document.getElementById("openTasksCard").onclick = openTasksModal;
    document.getElementById("openFinanceCard").onclick = openFinanceModal;
    document.getElementById("openNotesCard").onclick = openNotesModal;
    var outBtn = document.getElementById("logoutBtn");
    if (outBtn) outBtn.onclick = function () {
      R.setToken(null);
      R.checkAuthStatus().then(function () { R.toast("از حساب خارج شدی."); renderMore(); });
    };
    document.getElementById("expBtn").onclick = R.exportAllBackup;
    document.getElementById("impBtn").onclick = function () { document.getElementById("impFile").click(); };
    document.getElementById("impFile").onchange = function () {
      var f = this.files && this.files[0];
      if (f) R.importAllBackup(f, renderMore);
      this.value = "";
    };
  }

  R.openStencil = openStencilModal;
  W.RADAR_TABS = W.RADAR_TABS || {};
  W.RADAR_TABS.more = { render: renderMore };
})(window);
