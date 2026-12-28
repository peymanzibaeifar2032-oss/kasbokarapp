#!/usr/bin/env python3
"""LINGUA AI 3.5.3 Automated Browser Verification: offline/local voices, accent priority, retry.

Covers items 1-4 of 3.5.3:
  1. Android speakInternal excludes network-required and notInstalled gender voices (static check).
  2. Web findGenderVoice prefers localService; offline never picks a network voice (pitch fallback).
  3. A matching-gender voice only in another accent is not used; role accent + pitch win (web + Android).
  4. Playback error with a selected voice retries once with the default voice (web + Android).
Portable paths like phase_352_voice_gender_browser.py. Headless Chromium with SIMULATED voices only.
"""
import os
import re
import socketserver
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser_helper import launch_browser, attach_error_collectors, lingua_handler

HERE = Path(__file__).resolve().parent


def _lingua_web_dir():
    env = os.environ.get("LINGUA_WEB_DIR", "").strip()
    if env:
        return Path(env).resolve()
    for cand in (HERE.parent / "web", HERE.parent.parent / "public" / "lingua", HERE.parent / "public" / "lingua"):
        if (cand / "index.html").exists():
            return cand.resolve()
    return (HERE.parent / "web").resolve()


WEB_DIR = _lingua_web_dir()
QuietHandler = lingua_handler(WEB_DIR)
passed = 0
failed = 0


def check(cond, label):
    global passed, failed
    if cond:
        passed += 1
        print(f"PASS: {label}")
    else:
        failed += 1
        print(f"FAIL: {label}", file=sys.stderr)


def near(a, b, eps=0.011):
    try:
        return abs(float(a) - float(b)) <= eps
    except Exception:
        return False


MOCK = r"""
(() => {
  window.__spoken = [];
  window.__failVoices = [];      // voice names whose playback fires onerror
  window.__failDefault = false;  // default voice (no voice set) fires onerror
  const V = (name, lang, local) => ({ name, lang, voiceURI: name, localService: local });
  window.__voiceSets = {
    localPreferred: [
      V("Google US English", "en-US", false),
      V("Microsoft David Online - English (United States)", "en-US", false),
      V("Microsoft David - English (United States)", "en-US", true),
      V("Microsoft Zira Online - English (United States)", "en-US", false),
      V("Microsoft Zira - English (United States)", "en-US", true)
    ],
    networkOnlyGender: [
      V("Google US English", "en-US", true),
      V("Microsoft David Online - English (United States)", "en-US", false),
      V("Microsoft Zira Online - English (United States)", "en-US", false)
    ],
    crossAccentMale: [
      V("Google US English", "en-US", true),
      V("Samantha", "en-US", true),
      V("Daniel", "en-GB", true),
      V("Serena", "en-GB", true)
    ],
    crossAccentFemale: [
      V("Google UK English Male", "en-GB", true),
      V("Daniel", "en-GB", true),
      V("Samantha", "en-US", true)
    ],
    plain: [
      V("Google US English", "en-US", true),
      V("Google UK English Female", "en-GB", true)
    ]
  };
  window.__voiceSet = "plain";
  const synth = window.speechSynthesis;
  const patch = (obj, name, value) => {
    try { Object.defineProperty(obj, name, { value, configurable: true, writable: true }); } catch (e) { try { obj[name] = value; } catch (e2) {} }
  };
  patch(synth, "getVoices", () => window.__voiceSets[window.__voiceSet].slice());
  patch(synth, "cancel", () => {});
  patch(synth, "speak", (u) => {
    const v = u.__mockVoice || null;
    window.__spoken.push({ text: u.text, voice: v ? v.name : null, local: v ? v.localService : null, pitch: u.pitch, lang: u.lang });
    const fails = v ? window.__failVoices.includes(v.name) : window.__failDefault;
    const forced = window.__forceError || null;
    setTimeout(() => {
      if (fails || forced) { if (typeof u.onerror === "function") u.onerror({ type: "error", error: forced || "synthesis-failed" }); }
      else if (typeof u.onend === "function") u.onend({ type: "end" });
    }, 5);
  });
  try {
    const proto = window.SpeechSynthesisUtterance.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "voice");
    Object.defineProperty(proto, "voice", {
      configurable: true,
      get() { return this.__mockVoice || (desc && desc.get ? desc.get.call(this) : null); },
      set(v) { this.__mockVoice = v; }
    });
  } catch (e) { window.__mockPatchError = String(e); }
})();
"""

SPOKEN = "() => window.__spoken.slice()"


def speak(page, text, accent, gender=None, offset=0):
    page.evaluate("() => { window.__spoken = []; window.__done = null; }")
    opts = {"accent": accent}
    if gender:
        opts["gender"] = gender
        opts["pitchOffset"] = offset
    page.evaluate("([t, o]) => { window.LinguaCore.Audio.speak(t, Object.assign({}, o, { onDone: (e) => { window.__done = e || 'ok'; } })); }", [text, opts])
    for _ in range(80):
        if page.evaluate("window.__done") is not None:
            break
        page.wait_for_timeout(50)
    page.wait_for_timeout(30)
    return page.evaluate(SPOKEN), page.evaluate("window.__done")


def enter_profile(page):
    if page.locator("[data-profile='adult']").count() > 0:
        page.locator("[data-profile='adult']").click()
        page.wait_for_timeout(300)
    if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
        page.locator("#placement-modal [data-act='start-zero']").click()
        page.wait_for_timeout(300)


def find_main_activity():
    env = os.environ.get("LINGUA_ANDROID_SRC", "").strip()
    cands = ([Path(env)] if env else []) + [
        HERE.parent / "android" / "app" / "src" / "main" / "java" / "com" / "peymanzibaeifar" / "linguaai" / "MainActivity.java",
        Path("/workspace/lingua-ai/android/app/src/main/java/com/peymanzibaeifar/linguaai/MainActivity.java"),
    ]
    for c in cands:
        if c.is_file():
            return c
    return None


def main():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"
    print("Testing:", WEB_DIR)
    with sync_playwright() as p:
        browser = launch_browser(p)
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        ctx.add_init_script(MOCK)
        page = ctx.new_page()
        app_errors, external_errors = attach_error_collectors(page)
        page.on("dialog", lambda d: d.accept())
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_timeout(600)
        enter_profile(page)
        A = "window.LinguaCore.Audio"

        # ---- Item 2: prefer localService over network voice of same gender/accent ----
        page.evaluate("window.__voiceSet = 'localPreferred'")
        s, d = speak(page, "Hello", "us", "male")
        check(len(s) == 1 and s[0]["voice"] == "Microsoft David - English (United States)" and near(s[0]["pitch"], 1.0),
              f"Item 2: male role prefers the localService male voice over the online one ({s})")
        s, d = speak(page, "Hello", "us", "female")
        check(len(s) == 1 and s[0]["voice"] == "Microsoft Zira - English (United States)" and near(s[0]["pitch"], 1.0),
              f"Item 2: female role prefers the localService female voice over the online one ({s})")

        # ---- Item 2: offline never chooses a network voice -> pitch fallback ----
        page.evaluate("window.__voiceSet = 'networkOnlyGender'")
        s, d = speak(page, "Hello", "us", "male")
        check(len(s) == 1 and s[0]["voice"] and "David Online" in s[0]["voice"],
              f"Item 2: online, a network male voice may be used when no local one exists ({s})")
        ctx.set_offline(True)
        page.wait_for_timeout(100)
        check(page.evaluate("navigator.onLine") is False, "Item 2: browser reports offline (navigator.onLine === false)")
        s, d = speak(page, "Hello", "us", "male")
        check(len(s) == 1 and not (s[0]["voice"] and "Online" in s[0]["voice"]) and s[0]["local"] is not False and near(s[0]["pitch"], 0.75),
              f"Item 2: offline, network male voice is not chosen; pitch 0.75 fallback ({s})")
        s, d = speak(page, "Hello", "us", "female")
        check(len(s) == 1 and not (s[0]["voice"] and "Online" in s[0]["voice"]) and s[0]["local"] is not False and near(s[0]["pitch"], 1.05),
              f"Item 2: offline, network female voice is not chosen; pitch 1.05 fallback ({s})")
        s, d = speak(page, "Hello", "us", "male", -0.07)
        check(len(s) == 1 and near(s[0]["pitch"], 0.68), f"Item 2/3: offline fallback keeps same-gender pitchOffset (-0.07 -> 0.68) ({s})")
        # offline but local gendered voices exist -> local used
        page.evaluate("window.__voiceSet = 'localPreferred'")
        s, d = speak(page, "Hello", "us", "male")
        check(len(s) == 1 and s[0]["voice"] == "Microsoft David - English (United States)" and near(s[0]["pitch"], 1.0),
              f"Item 2: offline, an installed localService male voice is still used ({s})")
        ctx.set_offline(False)
        page.wait_for_timeout(100)

        # ---- Item 3: gender voice only in another accent -> keep role accent, use pitch ----
        page.evaluate("window.__voiceSet = 'crossAccentMale'")
        s, d = speak(page, "Hello", "us", "male")
        check(len(s) == 1 and s[0]["voice"] != "Daniel" and str(s[0]["lang"]).lower().startswith("en-us") and near(s[0]["pitch"], 0.75),
              f"Item 3: US male role does not switch to British male 'Daniel'; stays en-US with pitch 0.75 ({s})")
        s, d = speak(page, "Hello", "uk", "male")
        check(len(s) == 1 and s[0]["voice"] == "Daniel" and near(s[0]["pitch"], 1.0),
              f"Item 3: UK male role still uses British male 'Daniel' ({s})")
        s, d = speak(page, "Hello", "us", "female")
        check(len(s) == 1 and s[0]["voice"] == "Samantha" and near(s[0]["pitch"], 1.0),
              f"Item 3: US female role uses US female 'Samantha' ({s})")
        page.evaluate("window.__voiceSet = 'crossAccentFemale'")
        s, d = speak(page, "Hello", "uk", "female")
        check(len(s) == 1 and s[0]["voice"] != "Samantha" and str(s[0]["lang"]).lower().startswith("en-gb") and near(s[0]["pitch"], 1.05),
              f"Item 3: UK female role does not switch to US female 'Samantha'; stays en-GB with pitch 1.05 ({s})")
        s, d = speak(page, "Hello", "uk", "female", 0.07)
        check(len(s) == 1 and near(s[0]["pitch"], 1.12), f"Item 3: cross-accent fallback keeps same-gender offset (+0.07 -> 1.12) ({s})")

        # ---- Item 4: error with selected voice -> retry once with default voice ----
        page.evaluate("window.__voiceSet = 'crossAccentMale'; window.__failVoices = ['Daniel']; window.__failDefault = false;")
        s, d = speak(page, "Retry me", "uk", "male")
        check(len(s) == 2 and s[0]["voice"] == "Daniel" and s[1]["voice"] is None and str(s[1]["lang"]).lower().startswith("en-gb"),
              f"Item 4: failed selected voice is retried once with default voice, keeping role accent lang ({s})")
        check(len(s) == 2 and near(s[1]["pitch"], 0.75) and d == "ok",
              f"Item 4: retry applies male fallback pitch 0.75 and finishes ok ({s}, done={d})")
        page.evaluate("window.__failDefault = true;")
        s, d = speak(page, "Retry twice", "uk", "male")
        check(len(s) == 2 and d == "playback", f"Item 4: retry happens at most once; second failure reports playback error ({s}, done={d})")
        page.evaluate("window.__failVoices = []; window.__failDefault = false; window.__forceError = 'canceled';")
        s, d = speak(page, "Cancelled", "uk", "male")
        check(len(s) == 1, f"Item 4: intentional 'canceled' error does not trigger a retry ({s})")
        page.evaluate("window.__forceError = 'interrupted';")
        s, d = speak(page, "Interrupted", "uk", "male")
        check(len(s) == 1, f"Item 4: 'interrupted' error does not trigger a retry ({s})")
        page.evaluate("window.__forceError = null;")
        # normal lesson speech after retries stays pitch 1.0
        s, d = speak(page, "Lesson", "us")
        check(len(s) == 1 and near(s[0]["pitch"], 1.0), f"Item 5(3.5.2 kept): normal lesson speech after retries is pitch 1.0 ({s})")

        # ---- version ----
        check(len(app_errors) == 0, f"Zero app errors across 3.5.3 suite ({app_errors})")
        browser.close()
    httpd.shutdown()

    sw = WEB_DIR / "sw.js"
    if sw.exists():
        import re as _re_sw
        _swm = _re_sw.search(r'const CACHE = "lingua-ai-pwa-([0-9.]+)";', sw.read_text(encoding="utf-8"))
        check(bool(_swm and tuple(int(x) for x in _swm.group(1).split(".")) >= (3, 5, 3)),
              f"Item 6: sw.js CACHE is lingua-ai-pwa->=3.5.3 (got {_swm.group(1) if _swm else None})")

    # ---- static / contract checks for Android MainActivity.java ----
    ma = find_main_activity()
    if ma is None:
        print("SKIP: MainActivity.java not found next to this test tree (set LINGUA_ANDROID_SRC)")
    else:
        src = ma.read_text(encoding="utf-8")
        m = re.search(r"private String speakInternal\(.*?\n        \}\n", src, re.S)
        body = m.group(0) if m else ""
        gi = body.find("Voice gBest = null;")
        gblock = body[gi: body.find("matched = true", gi)] if gi >= 0 else ""
        check("voiceUsableOffline(v)" in gblock, "Item 1: Android gender voice loop calls voiceUsableOffline(v)")
        um = re.search(r"private static boolean voiceUsableOffline\(Voice v\) \{(.*?)\n        \}", src, re.S)
        ub = um.group(1) if um else ""
        check("isNetworkConnectionRequired()" in ub and "return false" in ub, "Item 1: Android excludes voices with isNetworkConnectionRequired()")
        check("KEY_FEATURE_NOT_INSTALLED" in ub and "equalsIgnoreCase" in ub and "getFeatures()" in ub,
              "Item 1: Android excludes voices whose features contain notInstalled (case-insensitive)")
        check("if (feats != null)" in ub or "feats != null" in ub, "Item 1: Android notInstalled check is safe against a null features set")
        check("!want.getCountry().equalsIgnoreCase(l.getCountry())) continue;" in gblock,
              "Item 3: Android gender voice must be in the role's accent (other-accent voices skipped)")
        check("gBestSame" not in src, "Item 3: Android no longer falls back to a matching-gender voice of another accent")
        check("retryWithDefaultVoice(id)" in body and "q != TextToSpeech.SUCCESS && usedVoice && retryWithDefaultVoice(id)" in body,
              "Item 4: Android retries once with default voice when tts.speak fails for a selected voice")
        check("public void onError(String id)" in src and "if (retryWithDefaultVoice(id)) return;" in src,
              "Item 4: Android onError retries once before reporting the error to JS")
        rm = re.search(r"private boolean retryWithDefaultVoice\(String id\) \{(.*?)\n    \}\n", src, re.S)
        rb = rm.group(1) if rm else ""
        check("currentRetried" in rb and "if (id == null || !id.equals(currentUtteranceId) || !currentUsedVoice || currentRetried) return false;" in rb,
              "Item 4: Android retry is guarded per utterance (at most once, only when a Voice was selected)")
        check("tts.setLanguage(want)" in rb and "setVoice(" not in rb and "computePitch(gender, false" in rb,
              "Item 4: Android retry re-applies setLanguage, does not re-select a Voice, uses fallback pitch")
        check('callJs("tts", id, "error", "playback")' in rb, "Item 4: Android notifies JS of the error only after the retry fails")
        check("onDone(String id) {" in src and "resetTtsPitch();" in src and "tts.stop(); resetTtsPitch();" in src
              and "private void resetTtsPitch()" in src and "tts.setPitch(1.0f)" in src,
              "Item 1(kept): Android resets pitch to 1.0 after done, error and stop")
        bg = HERE.parent / "android" / "app" / "build.gradle"
        if bg.exists():
            b = bg.read_text(encoding="utf-8")
            import re as _re
            _vc = _re.search(r"versionCode\s+(\d+)", b)
            _vn = _re.search(r'versionName\s+"([0-9.]+)"', b)
            check(bool(_vc and int(_vc.group(1)) >= 25 and _vn and tuple(int(x) for x in _vn.group(1).split(".")) >= (3, 5, 3)),
                  f"Item 6: Android versionCode >= 25 / versionName >= 3.5.3 (got {_vc.group(1) if _vc else None} / {_vn.group(1) if _vn else None})")

    appjs = (WEB_DIR / "app.js").read_text(encoding="utf-8")
    check("localService === true" in appjs and "navigator.onLine === false" in appjs, "Item 2: web app.js prefers localService and checks navigator.onLine")

    print(f"3.5.3 VOICE OFFLINE/RETRY BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed (external notices: {len(external_errors)})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
