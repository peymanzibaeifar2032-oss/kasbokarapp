(function () {
  "use strict";
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    // reload once when a newer version takes over an open page. A first visit has no controller and is not reloaded.
    var hadController = !!navigator.serviceWorker.controller, reloading = false, busy = false;
    // someone who is already answering is not interrupted: the reload waits until the app goes to the background
    document.addEventListener("input", function () { busy = true; }, true);
    document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-master], [data-wc], .opt")) busy = true; }, true);
    var reload = function () { if (reloading) return; reloading = true; window.location.reload(); };
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadController) { hadController = true; return; }
      if (!busy) return reload();
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") reload(); });
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/lingua/sw.js", { scope: "/lingua/", updateViaCache: "none" }).then(function (reg) {
        var check = function () { reg.update().catch(function () {}); };
        check();
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") check(); });
      }).catch(function () {});
    });
  }
  function unlockAudio() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!window.__linguaAudioCtx) window.__linguaAudioCtx = new AC();
      if (window.__linguaAudioCtx.state === "suspended") window.__linguaAudioCtx.resume().catch(function () {});
    } catch (e) {}
    try {
      if (window.speechSynthesis) window.speechSynthesis.getVoices();
    } catch (e) {}
  }
  document.addEventListener("touchend", unlockAudio, { passive: true });
  document.addEventListener("click", unlockAudio, { passive: true });

  var ua = navigator.userAgent || "";
  var iOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
  var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (!iOS || standalone || !safari) return;
  if (localStorage.getItem("lingua_ios_install_dismissed") === "1") return;
  function show() {
    if (document.getElementById("ios-install-banner")) return;
    var bar = document.createElement("div");
    bar.id = "ios-install-banner";
    bar.setAttribute("role", "note");
    bar.innerHTML = '<div>برای نصب روی آیفون: در Safari دکمهٔ Share (مربع با فلش بالا) را بزنید و گزینهٔ Add to Home Screen را انتخاب کنید.</div><button type="button" id="ios-install-close" aria-label="بستن">×</button>';
    document.body.appendChild(bar);
    document.getElementById("ios-install-close").addEventListener("click", function () {
      localStorage.setItem("lingua_ios_install_dismissed", "1");
      bar.remove();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show);
  else show();
})();
