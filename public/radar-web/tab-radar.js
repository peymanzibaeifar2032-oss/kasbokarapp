"use strict";
(function (W) {
  var R = W.RADAR;
  var subTab = "global";
  var gFilter = "all";
  var mFilter = "all";
  var loading = false;
  var refreshing = false;
  var errMsg = "";
  var autoChecked = false;

  var LOW_TAX_HIGH_DEMAND = { AE: 1, QA: 1, OM: 1, BH: 1, CY: 1, GE: 1, CH: 1, SG: 1, TR: 1, TH: 1, ID: 1, MT: 1, AU: 1 };
  var DAY_MS = 24 * 60 * 60 * 1000;
  var MY_STATUS = {
    new: { lbl: "جدید", cls: "cyan" },
    applied: { lbl: "ارسال‌شده", cls: "violet" },
    interview: { lbl: "مصاحبه", cls: "amber" },
    accepted: { lbl: "قبول‌شده", cls: "emerald" },
    rejected: { lbl: "ردشده", cls: "coral" }
  };
  var CONTACT_ICO = {
    source: "🔗", website: "🌐", apply: "📝", email: "✉️",
    instagram: "📸", whatsapp: "💬", telegram: "✈️", phone: "📞",
    facebook: "📘", linkedin: "💼"
  };

  function scoreColor(s) {
    if (s >= 75) return "#34D399";
    if (s >= 60) return "#22D3EE";
    if (s >= 45) return "#FFB020";
    return "#FF5C7A";
  }

  function scoreRingSvg(score) {
    var s = Math.max(0, Math.min(100, Number(score) || 0));
    var r = 22, c = 2 * Math.PI * r;
    var off = c * (1 - s / 100);
    var col = scoreColor(s);
    return '<div class="score-ring">' +
      '<svg viewBox="0 0 54 54">' +
        '<circle cx="27" cy="27" r="' + r + '" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="5"/>' +
        '<circle cx="27" cy="27" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/>' +
      '</svg>' +
      '<span class="num" style="color:' + col + '">' + R.faNum(s) + '</span>' +
    '</div>';
  }

  function filterGlobal(items, f) {
    var arr = (items || []).slice();
    if (f === "pay") return arr.filter(function (x) { return !!x.payStated; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
    if (f === "perks") return arr.sort(function (a, b) { return ((b.perksFa || []).length - (a.perksFa || []).length) || ((b.score || 0) - (a.score || 0)); });
    if (f === "country") return arr.filter(function (x) { return !!LOW_TAX_HIGH_DEMAND[String(x.countryCode || "").toUpperCase()]; }).sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
    return arr.sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
  }

  function copyOppText(o) {
    var lines = [];
    if (o.titleFa) lines.push(o.titleFa);
    if (o.studio) lines.push(o.studio);
    var place = [o.cityFa, o.countryFa].filter(Boolean).join("، ");
    if (place) lines.push(place);
    lines.push("درآمد: " + (o.payFa || "در آگهی ذکر نشده"));
    if (o.perksFa && o.perksFa.length) lines.push("امکانات: " + o.perksFa.join("، "));
    if (o.descriptionFa) lines.push("", o.descriptionFa);
    if (o.taxMarketFa) lines.push("", o.taxMarketFa);
    if (o.contacts && o.contacts.length) {
      lines.push("", o.contacts.map(function (c) { return (c.label || c.type) + ": " + c.url; }).join("\n"));
    }
    return lines.join("\n");
  }

  async function fetchGlobal(refresh) {
    if (!R.getToken()) {
      errMsg = "برای دیدن فرصت‌های جهانی اول با حساب گوگل وارد شو.";
      renderRadar();
      return;
    }
    if (refresh) refreshing = true; else loading = true;
    errMsg = "";
    renderRadar();
    try {
      var res = await R.apiOp("opportunities", refresh ? { refresh: true } : undefined, refresh ? "POST" : "GET");
      var data = await res.json();
      if (data && Array.isArray(data.items)) {
        if (data.items.length) {
          R.saveJson(R.KEYS.globalOpp, {
            updatedAt: data.updatedAt || Date.now(),
            updatedAtFa: data.updatedAtFa || R.fmtDateTime(data.updatedAt || Date.now()),
            items: data.items
          });
          if (data.message) R.toast(data.message);
          else if (refresh) R.toast("فرصت‌ها به‌روز شد ✅");
        } else {
          errMsg = data.message || "الان فرصتی از سرور دریافت نشد؛ چند ثانیه بعد روی «آپدیت فرصت‌ها» بزن.";
        }
      } else if (data && data.message) {
        errMsg = data.message;
      }
    } catch (e) {
      errMsg = (e && e.message) ? e.message : "اتصال به سرور برقرار نشد؛ اینترنت را بررسی کن.";
    } finally {
      loading = false; refreshing = false;
      renderRadar();
    }
  }

  function saveToMyOpps(o) {
    var list = R.loadJson(R.KEYS.myOpp, []);
    var firstLink = (o.contacts && o.contacts.length) ? o.contacts[0].url : (o.sourceUrl || "");
    list.unshift({
      id: R.uid("opp"),
      title: o.titleFa || o.studio || "فرصت شغلی",
      place: [o.studio, o.cityFa, o.countryFa].filter(Boolean).join(" — "),
      status: "new",
      pay: o.payFa || "",
      link: firstLink,
      notes: o.descriptionFa || "",
      createdAt: Date.now()
    });
    R.saveJson(R.KEYS.myOpp, list);
    R.toast("در «فرصت‌های من» ذخیره شد ✅");
  }

  function openMyOppModal(existing) {
    var o = existing || { id: "", title: "", place: "", status: "new", pay: "", link: "", notes: "" };
    var html = '<div class="between"><h3 style="margin:0">' + (existing ? "ویرایش فرصت" : "ثبت فرصت جدید") + '</h3>' +
      '<button type="button" class="btn-ghost btn-xs" id="mClose">بستن</button></div>' +
      '<label class="fld">عنوان فرصت / سمت</label><input id="oTitle" value="' + R.esc(o.title) + '" placeholder="مثلاً: تاتوآرتیست مقیم هیوستون">' +
      '<label class="fld">استودیو / شهر و کشور</label><input id="oPlace" value="' + R.esc(o.place) + '" placeholder="مثلاً: Cleopatra Ink — کالیفرنیا">' +
      '<div class="grid2"><div><label class="fld">وضعیت</label><select id="oStatus">' +
        Object.keys(MY_STATUS).map(function (k) { return '<option value="' + k + '"' + (o.status === k ? " selected" : "") + '>' + MY_STATUS[k].lbl + '</option>'; }).join("") +
      '</select></div><div><label class="fld">درآمد / درصد</label><input id="oPay" value="' + R.esc(o.pay) + '" placeholder="مثلاً ۶۰/۴۰"></div></div>' +
      '<label class="fld">لینک یا ایمیل (http / https / mailto / tel)</label><input id="oLink" dir="ltr" value="' + R.esc(o.link) + '" placeholder="https://... یا mailto:...">' +
      '<label class="fld">یادداشت‌ها</label><textarea id="oNotes" rows="3" placeholder="شرایط، پاسخ ایمیل، نکات…">' + R.esc(o.notes) + '</textarea>' +
      '<div class="row" style="margin-top:14px"><button type="button" id="oSave" class="btn-block">ذخیره</button>' +
      (existing ? '<button type="button" id="oDel" class="btn-coral">حذف</button>' : '') + '</div>';

    R.openModal(html, function (sh) {
      sh.querySelector("#mClose").onclick = R.closeModal;
      sh.querySelector("#oSave").onclick = function () {
        var title = sh.querySelector("#oTitle").value.trim();
        if (!title) { R.toast("عنوان را بنویس."); return; }
        var rawLink = sh.querySelector("#oLink").value.trim();
        if (rawLink && !R.safeLink(rawLink)) { R.toast("لینک باید با https:// یا mailto: یا tel: شروع شود."); return; }
        var list = R.loadJson(R.KEYS.myOpp, []);
        var recObj = {
          title: title,
          place: sh.querySelector("#oPlace").value.trim(),
          status: sh.querySelector("#oStatus").value,
          pay: sh.querySelector("#oPay").value.trim(),
          link: rawLink ? R.safeLink(rawLink) : "",
          notes: sh.querySelector("#oNotes").value.trim()
        };
        if (existing) {
          list = list.map(function (x) { return x.id === existing.id ? Object.assign({}, x, recObj, { updatedAt: Date.now() }) : x; });
        } else {
          list.unshift(Object.assign({ id: R.uid("opp"), createdAt: Date.now() }, recObj));
        }
        R.saveJson(R.KEYS.myOpp, list);
        R.closeModal();
        R.toast("ذخیره شد ✅");
        renderRadar();
      };
      var del = sh.querySelector("#oDel");
      if (del) del.onclick = function () {
        var list = R.loadJson(R.KEYS.myOpp, []).filter(function (x) { return x.id !== existing.id; });
        R.saveJson(R.KEYS.myOpp, list);
        R.closeModal();
        R.toast("حذف شد.");
        renderRadar();
      };
    });
  }

  function renderRadar() {
    var root = document.getElementById("view-radar");
    if (!root) return;

    var gData = R.loadJson(R.KEYS.globalOpp, null);
    if (!autoChecked && R.getToken()) {
      autoChecked = true;
      var stale = !gData || !gData.updatedAt || !Array.isArray(gData.items) || !gData.items.length || (Date.now() - gData.updatedAt >= DAY_MS);
      if (stale) { fetchGlobal(false); return; }
    }

    var html = '<div class="topbar"><div><h1>📡 رادار فرصت‌ها</h1><div class="sub">فرصت‌های شغلی تاتوآرتیست در دنیا</div></div></div>';
    html += '<div class="seg">' +
      '<button type="button" class="' + (subTab === "global" ? "active" : "") + '" data-sub="global">🌍 فرصت‌های جهانی</button>' +
      '<button type="button" class="' + (subTab === "mine" ? "active" : "") + '" data-sub="mine">📌 فرصت‌های من</button>' +
    '</div>';

    if (subTab === "global") {
      var items = (gData && Array.isArray(gData.items)) ? gData.items : [];
      var shown = filterGlobal(items, gFilter);
      var busy = loading || refreshing;

      html += '<div class="card accent-amber">';
      html += '<div class="between"><div><div style="font-weight:800;font-size:16px">' + R.faNum(items.length) + ' فرصت شغلی و همکاری</div>' +
        '<div class="faint">' + (gData && gData.updatedAt ? ('آخرین به‌روزرسانی: ' + R.esc(gData.updatedAtFa || R.fmtDateTime(gData.updatedAt))) : 'هنوز به‌روز نشده') + '</div></div>' +
        '<button type="button" id="oppRefreshBtn" class="btn-amber btn-sm"' + (busy ? ' disabled' : '') + '>' + (refreshing ? 'در حال جستجو…' : '🔄 آپدیت فرصت‌ها') + '</button></div>';
      html += '</div>';

      if (errMsg) {
        html += '<div class="card accent-coral"><div class="err">' + R.esc(errMsg) + '</div>' +
          (!R.getToken() ? '<a class="btn btn-sm" style="margin-top:8px" href="/api/radar-login?app=web">ورود با گوگل</a>' : '') + '</div>';
      }

      html += '<div class="chips" style="margin-bottom:12px">' +
        '<button type="button" class="chip' + (gFilter === "all" ? " active" : "") + '" data-gf="all">همه</button>' +
        '<button type="button" class="chip' + (gFilter === "pay" ? " active" : "") + '" data-gf="pay">💰 درآمد بالا</button>' +
        '<button type="button" class="chip' + (gFilter === "perks" ? " active" : "") + '" data-gf="perks">🎁 امکانات بیشتر</button>' +
        '<button type="button" class="chip' + (gFilter === "country" ? " active" : "") + '" data-gf="country">🌍 مالیات کمتر</button>' +
      '</div>';

      if (loading && !items.length) {
        html += '<div class="card muted" style="text-align:center">در حال دریافت فرصت‌های جهانی از سرور… ⏳</div>';
      } else if (!shown.length) {
        html += '<div class="card muted" style="text-align:center">فرصتی با این فیلتر پیدا نشد. روی «آپدیت فرصت‌ها» بزن یا فیلتر «همه» را انتخاب کن.</div>';
      } else {
        shown.forEach(function (o, idx) {
          var place = [o.cityFa, o.countryFa].filter(Boolean).join("، ");
          html += '<div class="card">';
          html += '<div class="row" style="align-items:flex-start">';
          html += scoreRingSvg(o.score);
          html += '<div class="flex1"><div style="font-weight:800;font-size:15.5px" class="selectable">' + R.esc(o.titleFa || o.sourceTitle || "فرصت همکاری") + '</div>';
          html += '<div class="muted">' + R.esc(o.studio || "") + (place ? " • " + R.esc(place) : "") + '</div>';
          if (o.postedFa) html += '<div class="faint">' + R.esc(o.postedFa) + '</div>';
          html += '</div></div>';

          html += '<div class="row-wrap" style="margin-top:8px">';
          html += '<span class="badge ' + (o.payStated ? 'emerald' : '') + '">💵 ' + R.esc(o.payFa || "در آگهی ذکر نشده") + '</span>';
          (o.perksFa || []).forEach(function (pk) { html += '<span class="badge cyan">✨ ' + R.esc(pk) + '</span>'; });
          html += '</div>';

          if (o.descriptionFa) html += '<div class="selectable" style="margin-top:9px;font-size:14px;white-space:pre-line">' + R.esc(o.descriptionFa) + '</div>';
          if (o.taxMarketFa) html += '<div class="muted selectable" style="margin-top:6px">📊 ' + R.esc(o.taxMarketFa) + '</div>';
          if (o.reasonFa) html += '<div class="faint" style="margin-top:4px">★ ' + R.esc(o.reasonFa) + '</div>';

          // Contacts (strictly validated with safeLink)
          var linksHtml = "";
          (o.contacts || []).forEach(function (c) {
            var su = R.safeLink(c.url);
            if (!su) return;
            var ico = CONTACT_ICO[c.type] || "🔗";
            var ext = /^https?:/i.test(su) ? ' target="_blank" rel="noopener noreferrer"' : '';
            linksHtml += '<a class="contact-link" href="' + R.esc(su) + '"' + ext + '>' + ico + ' ' + R.esc(c.label || c.type) + '</a>';
          });
          if (!linksHtml && o.sourceUrl && R.safeLink(o.sourceUrl)) {
            linksHtml = '<a class="contact-link" href="' + R.esc(R.safeLink(o.sourceUrl)) + '" target="_blank" rel="noopener noreferrer">🔗 مشاهده آگهی</a>';
          }
          if (linksHtml) html += '<div class="sep"></div><div class="row-wrap">' + linksHtml + '</div>';

          html += '<div class="row" style="margin-top:10px">' +
            '<button type="button" class="btn-ghost btn-xs flex1" data-copy-opp="' + idx + '">📋 کپی متن آگهی</button>' +
            '<button type="button" class="btn-ghost btn-xs flex1" data-save-opp="' + idx + '">📌 ذخیره در فرصت‌های من</button>' +
          '</div>';
          html += '</div>';
        });
      }
    } else {
      // My Opportunities
      var myList = R.loadJson(R.KEYS.myOpp, []);
      var myShown = myList.filter(function (x) { return mFilter === "all" || x.status === mFilter; });
      html += '<div class="between" style="margin-bottom:10px"><span class="muted">' + R.faNum(myList.length) + ' فرصت شخصی</span>' +
        '<button type="button" id="addMyOppBtn" class="btn-sm">＋ ثبت فرصت</button></div>';
      html += '<div class="chips" style="margin-bottom:12px"><button type="button" class="chip' + (mFilter === "all" ? " active" : "") + '" data-mf="all">همه</button>' +
        Object.keys(MY_STATUS).map(function (k) { return '<button type="button" class="chip' + (mFilter === k ? " active" : "") + '" data-mf="' + k + '">' + MY_STATUS[k].lbl + '</button>'; }).join("") +
      '</div>';

      if (!myShown.length) {
        html += '<div class="card muted" style="text-align:center">هنوز فرصتی در لیست شخصی نداری. می‌توانی دستی ثبت کنی یا از «فرصت‌های جهانی» ذخیره کنی.</div>';
      } else {
        myShown.forEach(function (o) {
          var st = MY_STATUS[o.status] || MY_STATUS.new;
          var su = R.safeLink(o.link);
          html += '<div class="card">';
          html += '<div class="between"><div><div style="font-weight:800">' + R.esc(o.title) + '</div>' +
            (o.place ? '<div class="muted">' + R.esc(o.place) + '</div>' : '') + '</div>' +
            '<button type="button" class="btn-ghost btn-xs" data-edit-my="' + R.esc(o.id) + '">ویرایش</button></div>';
          html += '<div class="row-wrap" style="margin-top:6px"><span class="badge ' + st.cls + '">' + st.lbl + '</span>' +
            (o.pay ? '<span class="badge emerald">💵 ' + R.esc(o.pay) + '</span>' : '') + '</div>';
          if (o.notes) html += '<div class="muted selectable" style="margin-top:6px;white-space:pre-line">' + R.esc(o.notes) + '</div>';
          if (su) html += '<div style="margin-top:8px"><a class="contact-link" href="' + R.esc(su) + '" target="_blank" rel="noopener noreferrer">🔗 باز کردن لینک / ارتباط</a></div>';
          html += '</div>';
        });
      }
    }

    root.innerHTML = html;

    root.querySelectorAll("[data-sub]").forEach(function (b) {
      b.onclick = function () { subTab = b.getAttribute("data-sub"); renderRadar(); };
    });
    var rBtn = document.getElementById("oppRefreshBtn");
    if (rBtn) rBtn.onclick = function () { fetchGlobal(true); };
    root.querySelectorAll("[data-gf]").forEach(function (b) {
      b.onclick = function () { gFilter = b.getAttribute("data-gf"); renderRadar(); };
    });
    root.querySelectorAll("[data-mf]").forEach(function (b) {
      b.onclick = function () { mFilter = b.getAttribute("data-mf"); renderRadar(); };
    });
    var addMy = document.getElementById("addMyOppBtn");
    if (addMy) addMy.onclick = function () { openMyOppModal(null); };
    root.querySelectorAll("[data-edit-my]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-edit-my");
        var found = R.loadJson(R.KEYS.myOpp, []).find(function (x) { return x.id === id; });
        if (found) openMyOppModal(found);
      };
    });

    if (subTab === "global") {
      var curItems = filterGlobal((gData && gData.items) || [], gFilter);
      root.querySelectorAll("[data-copy-opp]").forEach(function (b) {
        b.onclick = function () {
          var item = curItems[+b.getAttribute("data-copy-opp")];
          if (item) R.copyText(copyOppText(item), "متن آگهی کپی شد ✅");
        };
      });
      root.querySelectorAll("[data-save-opp]").forEach(function (b) {
        b.onclick = function () {
          var item = curItems[+b.getAttribute("data-save-opp")];
          if (item) saveToMyOpps(item);
        };
      });
    }
  }

  W.RADAR_TABS = W.RADAR_TABS || {};
  W.RADAR_TABS.radar = { render: renderRadar };
})(window);
