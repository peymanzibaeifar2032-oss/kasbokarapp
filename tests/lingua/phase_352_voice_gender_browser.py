#!/usr/bin/env python3
"""LINGUA AI 3.5.2 Automated Browser Verification: role voice gender + pitch.

Portable: no hardcoded browser path (uses _browser_helper.launch_browser) and no
hardcoded project path. Serves ../web by default, or public/lingua in the kasbokarapp
repo (its <base href="/lingua/"> is handled by lingua_handler); LINGUA_WEB_DIR overrides.
"""
import os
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


# Mock speechSynthesis: records every utterance (text, voice name, pitch, lang).
MOCK = """
(() => {
  window.__spoken = [];
  window.__voiceSets = {
    gendered: [
      { name: "Google US English", lang: "en-US", voiceURI: "Google US English", default: true, localService: true },
      { name: "Microsoft David - English (United States)", lang: "en-US", voiceURI: "Microsoft David - English (United States)", localService: true },
      { name: "Microsoft Zira - English (United States)", lang: "en-US", voiceURI: "Microsoft Zira - English (United States)", localService: true },
      { name: "Daniel", lang: "en-GB", voiceURI: "Daniel", localService: true },
      { name: "Serena", lang: "en-GB", voiceURI: "Serena", localService: true }
    ],
    femaleOnly: [
      { name: "Samantha", lang: "en-US", voiceURI: "Samantha", default: true, localService: true },
      { name: "Karen", lang: "en-AU", voiceURI: "Karen", localService: true },
      { name: "Google UK English Female", lang: "en-GB", voiceURI: "Google UK English Female", localService: true }
    ]
  };
  window.__voiceSet = "gendered";
  const synth = window.speechSynthesis;
  const patch = (obj, name, value) => {
    try { Object.defineProperty(obj, name, { value, configurable: true, writable: true }); } catch (e) { try { obj[name] = value; } catch (e2) {} }
  };
  patch(synth, "getVoices", () => window.__voiceSets[window.__voiceSet].slice());
  patch(synth, "cancel", () => {});
  patch(synth, "speak", (u) => {
    const v = u.__mockVoice || null;
    window.__spoken.push({ text: u.text, voice: v ? v.name : null, pitch: u.pitch, lang: u.lang, rate: u.rate });
    setTimeout(() => { if (typeof u.onend === "function") u.onend({ type: "end" }); }, 5);
  });
  // Real SpeechSynthesisUtterance rejects plain mock voices; remember the chosen voice separately.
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
CLEAR = "() => { window.__spoken = []; }"


def near(a, b, eps=0.011):
    try:
        return abs(float(a) - float(b)) <= eps
    except Exception:
        return False


def wait_spoken(page, n, timeout_ms=8000):
    waited = 0
    while waited < timeout_ms:
        if page.evaluate("window.__spoken.length") >= n:
            return
        page.wait_for_timeout(100)
        waited += 100


def enter_profile(page, profile_id="adult"):
    if page.locator(f"[data-profile='{profile_id}']").count() > 0:
        page.locator(f"[data-profile='{profile_id}']").click()
        page.wait_for_timeout(300)
    if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
        page.locator("#placement-modal [data-act='start-zero']").click()
        page.wait_for_timeout(300)


def open_dialogue(page, did, tab=None):
    page.evaluate(f"window.LinguaCore.go('aef-dialogue', {{ id: '{did}' }})")
    page.wait_for_timeout(300)
    if tab:
        page.locator(f"[data-aef-tab='{tab}']").click()
        page.wait_for_timeout(250)


def find_main_activity():
    env = os.environ.get("LINGUA_ANDROID_SRC", "").strip()
    cands = []
    if env:
        cands.append(Path(env))
    cands += [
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
        enter_profile(page, "adult")

        # ---------- data: every role has a gender ----------
        roles = page.evaluate("window.LINGUA_AEF_DIALOGUES.dialogues.map(d => [d.id, d.roles.map(r => r.gender)])")
        bad = [r for r in roles if len(r[1]) != 2 or any(g not in ("male", "female") for g in r[1])]
        check(len(roles) == 42 and not bad, f"Item 1: all 42 dialogues have gender male/female on both roles (bad={bad})")
        same = [r[0] for r in roles if r[1][0] == r[1][1]]
        check(len(same) >= 1, f"Item 3: at least one same-gender dialogue exists ({same})")
        helper = page.evaluate("""() => {
          const A = window.LinguaCore.Audio, D = window.LINGUA_AEF_DIALOGUES.dialogues;
          const by = id => D.find(d => d.id === id);
          return { s01a: A.roleVoiceOpts(by('aef-s-01'), 'A'), s01b: A.roleVoiceOpts(by('aef-s-01'), 'B'),
                   s06a: A.roleVoiceOpts(by('aef-s-06'), 'A'), s06b: A.roleVoiceOpts(by('aef-s-06'), 'B'),
                   l206a: A.roleVoiceOpts(by('aef-2-06'), 'A'), l206b: A.roleVoiceOpts(by('aef-2-06'), 'B') };
        }""")
        check(helper["s01a"]["gender"] == "male" and helper["s01b"]["gender"] == "female"
              and helper["s01a"]["pitchOffset"] == 0 and helper["s01b"]["pitchOffset"] == 0,
              f"Item 3: mixed-gender roles get no offset ({helper['s01a']}, {helper['s01b']})")
        check(helper["s06a"]["pitchOffset"] < 0 < helper["s06b"]["pitchOffset"]
              and helper["l206a"]["pitchOffset"] < 0 < helper["l206b"]["pitchOffset"],
              f"Item 3: same-gender roles get opposite pitch offsets ({helper['s06a']}, {helper['s06b']}, {helper['l206a']}, {helper['l206b']})")

        # ---------- gendered voices available ----------
        page.evaluate("window.__voiceSet = 'gendered'")

        # Conversations page: single line
        open_dialogue(page, "aef-s-01", "listen")
        page.evaluate(CLEAR)
        page.locator("[data-aef-say='0'][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and s[0]["voice"] and "David" in s[0]["voice"] and near(s[0]["pitch"], 1.0),
              f"Item 2/4: single line of male role A uses a male voice at pitch 1.0 ({s[:1]})")
        page.evaluate(CLEAR)
        page.locator("[data-aef-say='1'][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and s[0]["voice"] and "Serena" in s[0]["voice"] and near(s[0]["pitch"], 1.0),
              f"Item 2/4: single line of female role B (uk) uses a British female voice ({s[:1]})")

        # Conversations page: full playback
        page.evaluate(CLEAR)
        page.locator("[data-aef-act='play-all']").click()
        wait_spoken(page, 10, 15000)
        page.wait_for_timeout(400)
        s = page.evaluate(SPOKEN)
        male_ok = all(("David" in (x["voice"] or "")) for i, x in enumerate(s[:10]) if i % 2 == 0)
        female_ok = all(("Serena" in (x["voice"] or "")) for i, x in enumerate(s[:10]) if i % 2 == 1)
        check(len(s) >= 10 and male_ok and female_ok, f"Item 4: full dialogue playback alternates male/female voices ({[(x['voice'], x['pitch']) for x in s[:10]]})")
        if page.locator("[data-aef-act='stop']").count():
            page.locator("[data-aef-act='stop']").first.click()
            page.wait_for_timeout(200)

        # Roleplay: user plays B, partner A (male) speaks automatically on rp-next? First turn is A = partner.
        open_dialogue(page, "aef-s-01", "roleplay")
        page.evaluate(CLEAR)
        if page.locator("[data-aef-say][data-aef-slow='0']").count():
            page.locator("[data-aef-say][data-aef-slow='0']").first.click()
            wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and "David" in (s[0]["voice"] or ""), f"Item 4: roleplay partner turn (male A) uses male voice ({s[:1]})")
        # advance to user's turn (B, female) and play the reference line
        page.locator("[data-aef-act='rp-next']").click()
        page.wait_for_timeout(250)
        if page.locator("[data-aef-act='rp-reveal']").count():
            page.locator("[data-aef-act='rp-reveal']").click()
            page.wait_for_timeout(200)
        page.evaluate(CLEAR)
        page.locator("[data-aef-say][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and "Serena" in (s[0]["voice"] or ""), f"Item 4: roleplay user reference turn (female B) uses female voice ({s[:1]})")

        # Listen-only podcast
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(300)
        if page.locator("[data-p3='listen-source'][data-v='aef']").count():
            page.locator("[data-p3='listen-source'][data-v='aef']").click()
            page.wait_for_timeout(150)
        page.select_option("#listen-level", "pre-a1")
        page.wait_for_timeout(200)
        page.locator("#listen-restart").click()
        page.wait_for_timeout(150)
        items = page.evaluate("window.LinguaPhase3Debug.aefPlaylist('pre-a1').slice(0, 4).map(x => [x.gender, x.pitchOffset, x.accent])")
        check(items and items[0][0] == "male" and items[1][0] == "female", f"Item 4: podcast items carry role gender ({items})")
        page.evaluate(CLEAR)
        page.locator("#listen-toggle").click()
        wait_spoken(page, 3, 15000)
        page.evaluate("window.LinguaListenStop && window.LinguaListenStop()")
        page.wait_for_timeout(200)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 2 and "David" in (s[0]["voice"] or "") and "Serena" in (s[1]["voice"] or ""),
              f"Item 4: podcast plays male voice for role A and female voice for role B ({[(x['voice'], x['pitch']) for x in s[:3]]})")

        # After dialogue/podcast playback a normal lesson utterance is pitch 1.0
        page.evaluate(CLEAR)
        page.evaluate("window.LinguaCore.Audio.speak('Hello')")
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and near(s[0]["pitch"], 1.0), f"Item 5: normal Audio.speak('Hello') after role playback uses pitch 1.0 ({s[:1]})")

        # ---------- no male voice: only female voices ----------
        page.evaluate("window.__voiceSet = 'femaleOnly'")
        open_dialogue(page, "aef-s-01", "listen")
        page.evaluate(CLEAR)
        page.locator("[data-aef-say='0'][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and near(s[0]["pitch"], 0.75), f"Item 2: no male voice -> male role uses pitch ~0.75 ({s[:1]})")
        page.evaluate(CLEAR)
        page.locator("[data-aef-say='1'][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and near(s[0]["pitch"], 1.0), f"Item 2: female voice available -> female role keeps natural pitch 1.0 ({s[:1]})")

        # full playback without male voice
        page.evaluate(CLEAR)
        page.locator("[data-aef-act='play-all']").click()
        wait_spoken(page, 4, 15000)
        page.wait_for_timeout(300)
        if page.locator("[data-aef-act='stop']").count():
            page.locator("[data-aef-act='stop']").first.click()
        s = page.evaluate(SPOKEN)
        check(len(s) >= 2 and near(s[0]["pitch"], 0.75) and near(s[1]["pitch"], 1.0),
              f"Item 4: full playback without male voice lowers male pitch to ~0.75 ({[(x['voice'], x['pitch']) for x in s[:4]]})")

        # podcast without male voice
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(300)
        page.locator("#listen-restart").click()
        page.wait_for_timeout(150)
        page.evaluate(CLEAR)
        page.locator("#listen-toggle").click()
        wait_spoken(page, 2, 15000)
        page.evaluate("window.LinguaListenStop && window.LinguaListenStop()")
        s = page.evaluate(SPOKEN)
        check(len(s) >= 2 and near(s[0]["pitch"], 0.75), f"Item 4: podcast without male voice uses ~0.75 for male role ({[(x['voice'], x['pitch']) for x in s[:2]]})")

        # female fallback 1.05 when NO female voice is recognizable either: generic voice only
        page.evaluate("""() => { window.__voiceSets.generic = [{ name: "English Voice 1", lang: "en-US", voiceURI: "English Voice 1", localService: true }]; window.__voiceSet = 'generic'; }""")
        open_dialogue(page, "aef-s-01", "listen")
        page.evaluate(CLEAR)
        page.locator("[data-aef-say='0'][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        page.locator("[data-aef-say='1'][data-aef-slow='0']").first.click()
        wait_spoken(page, 2)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 2 and near(s[0]["pitch"], 0.75) and near(s[1]["pitch"], 1.05),
              f"Item 2: generic voice only -> male ~0.75, female ~1.05 ({[(x['voice'], x['pitch']) for x in s[:2]]})")

        # same-gender pairs, generic voice: fallback base + offsets
        for did, base, label in (("aef-s-06", 1.05, "two females"), ("aef-2-06", 0.75, "two males")):
            open_dialogue(page, did, "listen")
            page.evaluate(CLEAR)
            page.locator("[data-aef-say='0'][data-aef-slow='0']").first.click()
            wait_spoken(page, 1)
            page.locator("[data-aef-say='1'][data-aef-slow='0']").first.click()
            wait_spoken(page, 2)
            s = page.evaluate(SPOKEN)
            ok = len(s) >= 2 and near(s[0]["pitch"], base - 0.07) and near(s[1]["pitch"], base + 0.07) and abs(s[0]["pitch"] - s[1]["pitch"]) >= 0.1
            check(ok, f"Item 3: {label} ({did}) with generic voice differ: ~{base - 0.07:.2f} vs ~{base + 0.07:.2f} ({[(x['voice'], x['pitch']) for x in s[:2]]})")

        # same-gender pairs with gendered voices: natural 1.0 +/- offsets
        page.evaluate("window.__voiceSet = 'gendered'")
        for did, label in (("aef-s-06", "two females"), ("aef-2-06", "two males")):
            open_dialogue(page, did, "listen")
            page.evaluate(CLEAR)
            page.locator("[data-aef-act='play-all']").click()
            wait_spoken(page, 2, 15000)
            page.wait_for_timeout(200)
            if page.locator("[data-aef-act='stop']").count():
                page.locator("[data-aef-act='stop']").first.click()
            s = page.evaluate(SPOKEN)
            ok = len(s) >= 2 and near(s[0]["pitch"], 0.93) and near(s[1]["pitch"], 1.07)
            check(ok, f"Item 3: {label} ({did}) with gendered voices differ: ~0.93 vs ~1.07 ({[(x['voice'], x['pitch']) for x in s[:2]]})")

        # roleplay in same-gender dialogue also differentiates
        open_dialogue(page, "aef-2-06", "roleplay")
        page.evaluate("window.__voiceSet = 'generic'")
        page.evaluate(CLEAR)
        page.locator("[data-aef-say][data-aef-slow='0']").first.click()
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and (near(s[0]["pitch"], 0.68) or near(s[0]["pitch"], 0.82)),
              f"Item 3/4: roleplay in two-male dialogue applies same-gender offset ({s[:1]})")

        # Item 5 again after fallback pitch playback
        page.evaluate(CLEAR)
        page.evaluate("window.LinguaCore.Audio.speak('Hello')")
        wait_spoken(page, 1)
        page.evaluate("window.LinguaCore.Audio.speak('Good morning', true)")
        wait_spoken(page, 2)
        page.evaluate("window.LinguaCore.Audio.speak('Thanks', false, null, 'uk')")
        wait_spoken(page, 3)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 3 and all(near(x["pitch"], 1.0) for x in s[:3]),
              f"Item 5: normal/slow/uk lesson speech after gendered playback stays at pitch 1.0 ({[(x['text'], x['pitch']) for x in s[:3]]})")

        # backward compatibility: options object form works and old positional still works
        page.evaluate(CLEAR)
        page.evaluate("window.LinguaCore.Audio.speak('Hi there', { gender: 'male', accent: 'us' })")
        wait_spoken(page, 1)
        s = page.evaluate(SPOKEN)
        check(len(s) >= 1 and near(s[0]["pitch"], 0.75), f"Item 2: options-object call Audio.speak(text, {{gender}}) works ({s[:1]})")

        check(len(app_errors) == 0, f"Zero app errors across 3.5.2 suite ({app_errors})")
        browser.close()
    httpd.shutdown()

    # ---------- static check on Android native TTS ----------
    ma = find_main_activity()
    if ma is None:
        print("SKIP: MainActivity.java not found next to this test tree (set LINGUA_ANDROID_SRC)")
    else:
        src = ma.read_text(encoding="utf-8")
        check("speakWithVoice(String text, String accent, float rate, String id, String gender" in src,
              "Item 4: native bridge exposes speakWithVoice(..., gender, pitchOffset, explicitPitch)")
        check('return speakInternal(text, accent, rate, id, "", 0f, 0f);' in src,
              "Item 4: legacy 4-arg speak(text, accent, rate, id) kept and defaults to normal pitch")
        check("tts.setVoice(gBest)" in src and "voiceGenderOf" in src, "Item 2: native TTS looks for a recognizable matching-gender English voice")
        check("0.75f" in src and "1.05f" in src, "Item 2: native fallback pitch 0.75 male / 1.05 female")
        check("onDone(String id) { resetTtsPitch();" in src and "onError(String id) { resetTtsPitch();" in src
              and "tts.stop(); resetTtsPitch();" in src and "private void resetTtsPitch()" in src,
              "Item 5: native resets setPitch(1.0f) on done, error and stop")
        check("tts.setPitch(pitch);" in src, "Item 5: native sets pitch explicitly on every utterance")
        appjs = (WEB_DIR / "app.js").read_text(encoding="utf-8")
        check("speakWithVoice" in appjs, "Item 4: web Audio.speak calls native speakWithVoice for role gender")

    print(f"3.5.2 VOICE GENDER BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed (external notices: {len(external_errors)})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
