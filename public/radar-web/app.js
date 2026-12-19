"use strict";
(function (W) {
  var R = W.RADAR;
  var currentTab = "home";
  var VALID_TABS = ["home", "chat", "projects", "radar", "research", "more"];

  // Read Google login token/status from URL fragment returned by /api/radar-login?app=web
  var hashParams = new URLSearchParams(location.hash.slice(1));
  if (hashParams.get("token")) {
    R.setToken(hashParams.get("token"));
    history.replaceState(null, "", "/radar-web/");
    R.toast("ورود با گوگل انجام شد ✅");
  } else if (hashParams.get("status")) {
    var st = hashParams.get("status");
    history.replaceState(null, "", "/radar-web/");
    if (st === "pending") R.toast("درخواستت ثبت شد ✅ پس از تأیید مدیر دوباره وارد شو.");
    else if (st === "blocked") R.toast("دسترسی این حساب بسته شده است.");
  }

  function goTab(name) {
    if (VALID_TABS.indexOf(name) === -1) name = "home";
    currentTab = name;
    var shell = document.getElementById("appShell");
    if (shell) shell.classList.toggle("chat-mode", name === "chat");

    VALID_TABS.forEach(function (t) {
      var view = document.getElementById("view-" + t);
      if (view) view.classList.toggle("active", t === name);
    });
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === name);
    });

    var mod = W.RADAR_TABS && W.RADAR_TABS[name];
    if (mod && typeof mod.render === "function") mod.render();
    if (name !== "chat") window.scrollTo(0, 0);
  }

  R.goTab = goTab;

  document.querySelectorAll(".nav-item").forEach(function (btn) {
    btn.onclick = function () { goTab(btn.getAttribute("data-tab")); };
  });

  // Register Service Worker for offline shell & iPhone PWA
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/radar-web/sw.js", { scope: "/radar-web/" }).catch(function () {});
  }

  // Initial tab from hash if provided (#tab=radar)
  var initTab = hashParams.get("tab");
  goTab(VALID_TABS.indexOf(initTab) >= 0 ? initTab : "home");

  // Verify auth status with server and re-render current tab
  R.checkAuthStatus().then(function () {
    var mod = W.RADAR_TABS && W.RADAR_TABS[currentTab];
    if (mod && typeof mod.render === "function") mod.render();
  });
})(window);
