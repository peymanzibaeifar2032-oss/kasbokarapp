"use strict";
(function (W) {
  var R = W.RADAR;

  function renderHome() {
    var root = document.getElementById("view-home");
    if (!root) return;
    var auth = R.getAuth();
    var projects = R.loadJson(R.KEYS.projects, []);
    var tasks = R.loadJson(R.KEYS.tasks, []);
    var gOpp = R.loadJson(R.KEYS.globalOpp, null);
    var myOpp = R.loadJson(R.KEYS.myOpp, []);
    var research = R.loadJson(R.KEYS.research, []);

    var activeProjects = projects.filter(function (p) { return p.status !== "done"; });
    var openTasks = tasks.filter(function (t) { return !t.done; });
    var globalItems = (gOpp && Array.isArray(gOpp.items)) ? gOpp.items : [];
    var showInstall = !R.isStandalone() && !R.loadJson(R.KEYS.installDismissed, false);

    var html = "";
    html += '<div class="topbar"><div><h1>📡 رادار</h1><div class="sub">نسخه کامل آیفون (۱.۸.۰)</div></div>';
    html += auth.paired
      ? '<span class="badge emerald">● متصل</span>'
      : '<a class="btn btn-sm" href="/api/radar-login?app=web">ورود با گوگل</a>';
    html += '</div>';

    // Hero card with quick shortcuts
    html += '<div class="card hero">';
    html += '<div style="font-size:17px;font-weight:800;margin-bottom:4px">سلام! همه ابزارهای رادار آماده است ✨</div>';
    html += '<div class="muted" style="margin-bottom:12px">' + (auth.paired
      ? 'حساب گوگل وصل است؛ چت، تماس صوتی، استنسیل‌ساز و رادار فرصت‌ها فعال‌اند.'
      : (auth.message || 'برای استفاده از چت هوشمند، استنسیل‌ساز، تحقیق و فرصت‌های جهانی با گوگل وارد شو.')) + '</div>';
    html += '<div class="grid4">';
    html += '<button type="button" class="quick-btn" data-act="chat"><span class="ico">💬</span><span>چت AI</span></button>';
    html += '<button type="button" class="quick-btn" data-act="voice"><span class="ico">🎙️</span><span>تماس صوتی</span></button>';
    html += '<button type="button" class="quick-btn" data-act="stencil"><span class="ico">✏️</span><span>استنسیل</span></button>';
    html += '<button type="button" class="quick-btn" data-act="radar"><span class="ico">📡</span><span>فرصت‌ها</span></button>';
    html += '</div></div>';

    // iPhone Install Banner
    if (showInstall) {
      html += '<div class="card accent-cyan" id="installCard">';
      html += '<div class="between"><b>📲 نصب روی صفحه اصلی آیفون</b><button type="button" class="btn-ghost btn-xs" id="dismissInstall">بستن</button></div>';
      html += '<div class="muted" style="margin-top:6px">در مرورگر <b>Safari</b> دکمه <b>اشتراک‌گذاری (⬆️)</b> پایین صفحه را بزن، سپس <b>Add to Home Screen</b> و <b>Add</b> را انتخاب کن تا مثل اپلیکیشن واقعی روی آیفون نصب شود.</div>';
      html += '</div>';
    }

    // Stats grid
    html += '<div class="grid2" style="margin-bottom:12px">';
    html += '<div class="stat-tile" data-go="radar"><div class="val" style="color:var(--amber)">' + R.faNum(globalItems.length) + '</div><div class="lbl">فرصت جهانی</div></div>';
    html += '<div class="stat-tile" data-go="projects"><div class="val" style="color:var(--cyan)">' + R.faNum(activeProjects.length) + '</div><div class="lbl">پروژه فعال</div></div>';
    html += '<div class="stat-tile" data-go="more"><div class="val" style="color:var(--emerald)">' + R.faNum(openTasks.length) + '</div><div class="lbl">کار باز</div></div>';
    html += '<div class="stat-tile" data-go="research"><div class="val" style="color:var(--violet-soft)">' + R.faNum(research.length) + '</div><div class="lbl">تحقیق ذخیره</div></div>';
    html += '</div>';

    // Top Global Opportunities preview
    html += '<div class="card accent-amber">';
    html += '<div class="between"><b>🌍 برترین فرصت‌های جهانی</b><button type="button" class="btn-ghost btn-xs" data-go="radar">مشاهده همه</button></div>';
    if (globalItems.length) {
      globalItems.slice(0, 3).forEach(function (it) {
        var place = [it.cityFa, it.countryFa].filter(Boolean).join("، ");
        html += '<div class="sep"></div><div class="between" style="cursor:pointer" data-go="radar">';
        html += '<div class="flex1"><div style="font-weight:700;font-size:14px">' + R.esc(it.titleFa || it.studio) + '</div>';
        html += '<div class="faint">' + R.esc(it.studio || "") + (place ? " • " + R.esc(place) : "") + '</div></div>';
        html += '<span class="badge ' + (it.score >= 75 ? 'emerald' : it.score >= 60 ? 'cyan' : 'amber') + '">' + R.faNum(it.score) + '</span>';
        html += '</div>';
      });
    } else {
      html += '<div class="muted" style="margin-top:6px">برای دریافت تازه‌ترین فرصت‌های شغلی تاتوآرتیست در دنیا، به تب «فرصت‌ها» برو.</div>';
    }
    html += '</div>';

    // Active Projects preview
    html += '<div class="card">';
    html += '<div class="between"><b>🚀 پروژه‌های فعال</b><button type="button" class="btn-ghost btn-xs" data-go="projects">مدیریت</button></div>';
    if (activeProjects.length) {
      activeProjects.slice(0, 3).forEach(function (p) {
        html += '<div class="sep"></div><div class="between"><span style="font-weight:700">' + R.esc(p.title) + '</span><span class="badge cyan">' + R.faNum(p.progress || 0) + '٪</span></div>';
        html += '<div class="prog-track"><div class="prog-fill" style="width:' + Math.min(100, Math.max(0, p.progress || 0)) + '%;background:' + R.esc(p.color || '#22D3EE') + '"></div></div>';
      });
    } else {
      html += '<div class="muted" style="margin-top:6px">هنوز پروژه‌ای ثبت نشده؛ از تب «پروژه‌ها» اولین پروژه‌ات را بساز.</div>';
    }
    html += '</div>';

    if (myOpp.length) {
      html += '<div class="card"><div class="between"><b>📌 فرصت‌های شخصی ذخیره‌شده</b><span class="badge violet">' + R.faNum(myOpp.length) + ' مورد</span></div></div>';
    }

    root.innerHTML = html;

    root.querySelectorAll("[data-act]").forEach(function (b) {
      b.onclick = function () {
        var a = b.getAttribute("data-act");
        if (a === "chat") R.goTab("chat");
        else if (a === "voice") { R.goTab("chat"); setTimeout(function () { R.openVoice(); }, 80); }
        else if (a === "stencil") { R.goTab("more"); setTimeout(function () { R.openStencil(); }, 80); }
        else if (a === "radar") R.goTab("radar");
      };
    });
    root.querySelectorAll("[data-go]").forEach(function (el) {
      el.onclick = function () { R.goTab(el.getAttribute("data-go")); };
    });
    var dBtn = document.getElementById("dismissInstall");
    if (dBtn) dBtn.onclick = function () {
      R.saveJson(R.KEYS.installDismissed, true);
      var ic = document.getElementById("installCard");
      if (ic) ic.remove();
    };
  }

  W.RADAR_TABS = W.RADAR_TABS || {};
  W.RADAR_TABS.home = { render: renderHome };
})(window);
