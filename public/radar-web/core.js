"use strict";
(function (W) {
  var KEYS = {
    token: "radar-web-token",
    chat: "radar-web-chat-v1",
    research: "radar-web-history",
    globalOpp: "radar-web-global-opp-v1",
    myOpp: "radar-web-my-opp-v1",
    projects: "radar-web-projects-v1",
    tasks: "radar-web-tasks-v1",
    notes: "radar-web-notes-v1",
    finance: "radar-web-finance-v1",
    installDismissed: "radar-web-install-dismissed"
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Strictly allow only http, https, mailto, tel links
  function safeLink(raw) {
    if (typeof raw !== "string") return null;
    var s = raw.trim().replace(/&amp;/g, "&");
    if (!s || s.length > 600 || /[\s<>"']/.test(s)) return null;
    var m = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(s);
    if (!m) return null;
    var scheme = m[1].toLowerCase();
    if (scheme === "http" || scheme === "https") {
      try {
        var u = new URL(s);
        return u.hostname ? u.href : null;
      } catch (e) { return null; }
    }
    if (scheme === "mailto") return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+(\?.*)?$/i.test(s) ? s : null;
    if (scheme === "tel") return /^tel:\+?[0-9()\-.]{5,25}$/i.test(s) ? s : null;
    return null;
  }

  function faNum(v) {
    return String(v == null ? "" : v).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[+d]; });
  }

  function fmtDate(ts) {
    if (!ts) return "";
    try { return new Date(ts).toLocaleDateString("fa-IR"); } catch (e) { return ""; }
  }

  function fmtDateTime(ts) {
    if (!ts) return "";
    try {
      return new Date(ts).toLocaleString("fa-IR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return ""; }
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; }
    catch (e) { return false; }
  }

  function getToken() {
    try { return localStorage.getItem(KEYS.token); } catch (e) { return null; }
  }

  function setToken(t) {
    try {
      if (t) localStorage.setItem(KEYS.token, t);
      else localStorage.removeItem(KEYS.token);
    } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2800);
  }

  function copyText(text, label) {
    if (!text) return;
    var ok = function () { toast(label || "کپی شد ✅"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok).catch(function () { fallbackCopy(text, ok); });
    } else {
      fallbackCopy(text, ok);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      ta.remove();
      if (cb) cb();
    } catch (e) { toast("امکان کپی خودکار نبود؛ متن را دستی انتخاب کن."); }
  }

  // Convert an image dataURL to grayscale pixels for /api/radar-research?op=stencil
  function imageToGrayPayload(dataUrl, maxSide) {
    var limit = maxSide || 1000;
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, limit / Math.max(img.width, img.height));
        var w = Math.max(2, Math.round(img.width * s));
        var h = Math.max(2, Math.round(img.height * s));
        var c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        var ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        var d = ctx.getImageData(0, 0, w, h).data;
        var g = new Uint8Array(w * h);
        for (var i = 0; i < g.length; i++) {
          g[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
        }
        var bin = "";
        for (var j = 0; j < g.length; j += 8192) {
          bin += String.fromCharCode.apply(null, g.subarray(j, j + 8192));
        }
        resolve({ w: w, h: h, gray: btoa(bin) });
      };
      img.onerror = function () { reject(new Error("عکس خوانده نشد.")); };
      img.src = dataUrl;
    });
  }

  function resizeImageFile(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var s = Math.min(1, (maxSide || 1280) / Math.max(img.width, img.height));
          var c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * s));
          c.height = Math.max(1, Math.round(img.height * s));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/jpeg", quality || 0.85));
        };
        img.onerror = function () { reject(new Error("عکس معتبر نیست.")); };
        img.src = fr.result;
      };
      fr.onerror = function () { reject(new Error("خطا در خواندن فایل.")); };
      fr.readAsDataURL(file);
    });
  }

  function readBlobBase64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result)); };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  function isStandalone() {
    return !!(window.navigator.standalone || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches));
  }

  // Modal helpers
  function openModal(html, onBind) {
    var bd = document.getElementById("modalBackdrop");
    var sh = document.getElementById("modalSheet");
    if (!bd || !sh) return;
    sh.innerHTML = html;
    bd.classList.add("open");
    bd.onclick = function (e) { if (e.target === bd) closeModal(); };
    if (onBind) onBind(sh);
  }

  function closeModal() {
    var bd = document.getElementById("modalBackdrop");
    if (bd) bd.classList.remove("open");
  }

  // Auth status
  var authState = { checked: false, paired: false, sync: false, remaining: null, accessStatus: "", message: "" };

  async function checkAuthStatus() {
    var t = getToken();
    if (!t) {
      authState = { checked: true, paired: false, sync: false, remaining: null, accessStatus: "", message: "" };
      return authState;
    }
    try {
      var r = await fetch("/api/radar-research", { headers: { Authorization: "Bearer " + t }, cache: "no-store" });
      var j = await r.json();
      if (!j.configured) {
        authState = { checked: true, paired: false, sync: false, remaining: null, accessStatus: "not_configured", message: "سرویس رادار روی سرور فعلاً آماده نیست." };
      } else if (!j.paired) {
        setToken(null);
        authState = {
          checked: true, paired: false, sync: false, remaining: null, accessStatus: j.accessStatus || "",
          message: j.accessStatus === "blocked" ? "دسترسی این حساب بسته شده است." : j.accessStatus === "pending" ? "درخواستت ثبت شده؛ بعد از تأیید مدیر دوباره وارد شو." : "لطفاً دوباره با گوگل وارد شو."
        };
      } else {
        authState = { checked: true, paired: true, sync: !!j.sync, remaining: j.remainingToday || null, accessStatus: "approved", message: "" };
      }
    } catch (e) {
      authState = { checked: true, paired: !!t, sync: false, remaining: null, accessStatus: "offline", message: "اتصال به سرور برقرار نشد؛ حالت آفلاین." };
    }
    return authState;
  }

  async function apiOp(op, body, method) {
    var t = getToken();
    if (!t) throw new Error("ابتدا با حساب گوگل وارد شو.");
    var m = method || "POST";
    var init = { method: m, headers: { Authorization: "Bearer " + t }, cache: "no-store" };
    if (m === "POST") {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body || {});
    }
    var r = await fetch("/api/radar-research?op=" + encodeURIComponent(op), init);
    if (!r.ok) {
      var msg = "خطا در ارتباط با سرور (" + r.status + ")";
      try { var j = await r.json(); if (j && j.message) msg = j.message; } catch (e) {}
      if (r.status === 401) { setToken(null); authState.paired = false; }
      throw new Error(msg);
    }
    return r;
  }

  function exportAllBackup() {
    var payload = {
      app: "radar-iphone-pwa",
      version: "1.8.0",
      exportedAt: new Date().toISOString(),
      data: {
        projects: loadJson(KEYS.projects, []),
        tasks: loadJson(KEYS.tasks, []),
        myOpp: loadJson(KEYS.myOpp, []),
        research: loadJson(KEYS.research, []),
        notes: loadJson(KEYS.notes, []),
        finance: loadJson(KEYS.finance, []),
        chat: loadJson(KEYS.chat, [])
      }
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "radar-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast("فایل پشتیبان ذخیره شد ✅");
  }

  function importAllBackup(file, onDone) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var parsed = JSON.parse(String(fr.result));
        var d = parsed && parsed.data ? parsed.data : parsed;
        if (!d || typeof d !== "object") throw new Error("فرمت فایل معتبر نیست.");
        if (Array.isArray(d.projects)) saveJson(KEYS.projects, d.projects);
        if (Array.isArray(d.tasks)) saveJson(KEYS.tasks, d.tasks);
        if (Array.isArray(d.myOpp)) saveJson(KEYS.myOpp, d.myOpp);
        if (Array.isArray(d.research)) saveJson(KEYS.research, d.research);
        if (Array.isArray(d.notes)) saveJson(KEYS.notes, d.notes);
        if (Array.isArray(d.finance)) saveJson(KEYS.finance, d.finance);
        if (Array.isArray(d.chat)) saveJson(KEYS.chat, d.chat);
        toast("اطلاعات با موفقیت بازیابی شد ✅");
        if (onDone) onDone();
      } catch (e) {
        toast("فایل پشتیبان معتبر نیست ⚠️");
      }
    };
    fr.readAsText(file);
  }

  W.RADAR = {
    KEYS: KEYS,
    esc: esc,
    safeLink: safeLink,
    faNum: faNum,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    uid: uid,
    loadJson: loadJson,
    saveJson: saveJson,
    getToken: getToken,
    setToken: setToken,
    toast: toast,
    copyText: copyText,
    imageToGrayPayload: imageToGrayPayload,
    resizeImageFile: resizeImageFile,
    readBlobBase64: readBlobBase64,
    isStandalone: isStandalone,
    openModal: openModal,
    closeModal: closeModal,
    getAuth: function () { return authState; },
    checkAuthStatus: checkAuthStatus,
    apiOp: apiOp,
    exportAllBackup: exportAllBackup,
    importAllBackup: importAllBackup,
    goTab: function () {},
    openStencil: function () {},
    openVoice: function () {}
  };
})(window);
