#!/usr/bin/env python3
"""LINGUA AI v3.9.1 browser test suite (390x844 mobile viewport):
1) Shared LinguaScroll helper: active text centered strictly above .nav in phase3.js (#listen-en),
   aef_companion.js (.aef-turn.active), and worldclass.js; only scrolls on sentence change; respects manual scroll.
2) Zero jump-to-top (preserveScroll) on same-page re-renders in master_lesson.js (renderMaster),
   smart_upgrade.js (renderOpenRoleplay), and app.js; fresh feedback stays above .nav; new page scrolls to 0.
3) Open Roleplay «🎤 جواب را بگو» next to #smart-rp-input: populates input for editing without auto-send,
   shows clear Persian messages on error and missing mic support.
4) Consistent «🎤 جواب را بگو» button + Persian placeholders across ALL English answer inputs,
   excluded from non-English inputs, and zero horizontal overflow at 390px.
"""
import functools
import http.server
import os
import re
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser_helper import attach_error_collectors, launch_browser, lingua_handler

DEFAULT_WEB = Path(__file__).resolve().parent.parent / "web"
WEB_DIR = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else DEFAULT_WEB

PASS = 0
FAIL = 0


def check(cond, msg):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  [PASS] {msg}")
    else:
        FAIL += 1
        print(f"  [FAIL] {msg}")


def has_persian(text):
    return bool(re.search(r"[\u0600-\u06FF]", text or ""))


def start_server(directory):
    handler = lingua_handler(directory)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def run():
    srv, port = start_server(WEB_DIR)
    url = f"http://127.0.0.1:{port}/lingua/" if (WEB_DIR / "pwa.js").exists() else f"http://127.0.0.1:{port}/"
    print(f"Testing v3.9.1 scroll & mic inputs at 390x844 against: {WEB_DIR} ({url})")

    with sync_playwright() as p:
        browser = launch_browser(p, headless=True)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR")
        page = ctx.new_page()
        app_errors, external_errors = attach_error_collectors(page)

        # Mock fetch for online open roleplay so no external network needed
        page.route("https://mock-tutor.local/**", lambda route: route.fulfill(
            status=200,
            content_type="application/json",
            body='{"ok":true,"reply":"That sounds great! What else would you like to order?","fa":"عالیه! چیز دیگه‌ای هم می‌خوای سفارش بدی؟","mistakes":[]}'
        ))

        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_selector(".profile-card", timeout=15000)
        page.locator(".profile-card").first.click()
        page.wait_for_timeout(350)
        if page.locator("[data-act='skip-placement'], #pl-later, [data-pl='later']").count() > 0:
            page.locator("[data-act='skip-placement'], #pl-later, [data-pl='later']").first.click()
            page.wait_for_timeout(200)

        # Mock TTS so playback advances deterministically without blocking on real audio
        page.evaluate("""() => {
          window.LinguaCore.Audio.hasEnglishVoice = () => true;
          window.LinguaCore.Audio.speak = function(text, slow, onDone) {
            this.__lastText = text;
            this.__pending = onDone;
          };
          window.LinguaCore.Audio.stop = function() { this.__pending = null; };
        }""")

        ver = page.evaluate("window.LINGUA_VERSION")
        check(ver == "3.9.1", f"APP_VERSION is 3.9.1 (got {ver})")
        check(page.evaluate("typeof window.LinguaScroll === 'object' && typeof window.LinguaScroll.centerActive === 'function'"), "Shared window.LinguaScroll helper is loaded")
        check(page.evaluate("typeof window.LinguaVoiceInput === 'object' && typeof window.LinguaVoiceInput.enhanceAll === 'function'"), "Shared window.LinguaVoiceInput helper is loaded")

        # =====================================================================
        # 1) SHARED SCROLL HELPER: phase3.js (#listen-en), aef_companion.js, worldclass.js
        # =====================================================================
        print("\n--- 1. Shared Smart Scroll Helper ---")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_selector("#listen-en", timeout=10000)
        # Scroll to bottom so #listen-en is off-screen, then click Play
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(120)
        page.locator("#listen-toggle").click()
        page.wait_for_timeout(200)

        listen_geom = page.evaluate("""() => {
          const el = document.getElementById('listen-en');
          const nav = document.querySelector('.nav');
          const r = el.getBoundingClientRect();
          const nr = nav.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, navTop: nr.top, stats: window.LinguaScroll.stats() };
        }""")
        check(listen_geom["stats"]["lastScope"] == "listen", f"phase3.js Listen targets LinguaScroll scope 'listen' (got {listen_geom['stats']})")
        check(listen_geom["bottom"] <= listen_geom["navTop"], f"phase3.js #listen-en stays strictly above .nav (bottom={listen_geom['bottom']:.1f} <= navTop={listen_geom['navTop']:.1f})")
        check(listen_geom["top"] >= 0, f"phase3.js #listen-en top is visible (top={listen_geom['top']:.1f} >= 0)")

        # Calling centerActive again with SAME key does nothing
        before_skip = page.evaluate("window.LinguaScroll.stats().skippedSameKey")
        page.evaluate("window.LinguaScroll.centerActive(document.getElementById('listen-en'), { scope: 'listen', key: window.LinguaScroll.stats().lastKey })")
        after_skip = page.evaluate("window.LinguaScroll.stats().skippedSameKey")
        check(after_skip == before_skip + 1, "LinguaScroll skips scrolling when active sentence key did not change")

        # Manual user scroll is NOT fought by auto-scroll
        page.evaluate("""() => {
          window.LinguaScroll.markManual();
          window.scrollTo(0, document.body.scrollHeight);
        }""")
        page.wait_for_timeout(100)
        manual_y = page.evaluate("window.scrollY")
        # Advance listen playback to next sentence while manual cooldown is active
        page.evaluate("window.LinguaCore.Audio.__pending && window.LinguaCore.Audio.__pending(null)")
        page.wait_for_timeout(200)
        after_manual_y = page.evaluate("window.scrollY")
        check(abs(after_manual_y - manual_y) < 30, f"LinguaScroll does not fight manual scroll during Listen playback (manual_y={manual_y}, after={after_manual_y})")
        page.locator("#listen-toggle").click()
        page.wait_for_timeout(100)

        # AEF companion active turn centering above .nav
        page.evaluate("window.LinguaCore.go('aef-dialogue', { id: (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES[0] && window.LINGUA_AEF_DIALOGUES[0].id) || 'aef-6-01' })")
        page.wait_for_selector(".aef-turn", timeout=10000)
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(100)
        page.locator("[data-aef-act='play-all']").click()
        page.wait_for_timeout(200)
        aef_geom = page.evaluate("""() => {
          const el = document.querySelector('.aef-turn.active');
          const nav = document.querySelector('.nav');
          const r = el.getBoundingClientRect();
          const nr = nav.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, navTop: nr.top, scope: window.LinguaScroll.stats().lastScope };
        }""")
        check(aef_geom["scope"].startswith("aef:"), f"aef_companion.js uses LinguaScroll (scope={aef_geom['scope']})")
        check(aef_geom["bottom"] <= aef_geom["navTop"] and aef_geom["top"] >= 0, f"aef_companion.js active turn is visible above .nav (top={aef_geom['top']:.1f}, bottom={aef_geom['bottom']:.1f}, navTop={aef_geom['navTop']:.1f})")
        page.evaluate("window.LinguaAefStop && window.LinguaAefStop()")

        # =====================================================================
        # 2) PRESERVE SCROLL (NO JUMP TO TOP) + FEEDBACK ABOVE .nav
        # =====================================================================
        print("\n--- 2. Preserve Scroll & Feedback Above .nav ---")
        # 2a) master_lesson.js renderMaster
        page.evaluate("async () => { if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevel('pre-a1'); const id = Object.keys(window.LinguaMasterDebug.lessons)[0]; await window.LinguaMasterDebug.openAt(id, 5); }")
        page.wait_for_selector("[data-master='comp']", timeout=10000)
        # Ensure tall enough to scroll
        page.evaluate("document.getElementById('app').style.paddingBottom = '600px'; window.scrollTo(0, 320);")
        page.wait_for_timeout(100)
        y_ml_before = page.evaluate("window.scrollY")
        page.locator("[data-master='comp']").first.click()
        page.wait_for_timeout(180)
        y_ml_after = page.evaluate("window.scrollY")
        check(y_ml_before >= 250 and y_ml_after > 150, f"master_lesson.js renderMaster preserves scroll on answer check (before={y_ml_before}, after={y_ml_after})")
        ml_fb = page.evaluate("""() => {
          const fb = document.querySelector('.feedback');
          const nav = document.querySelector('.nav');
          if (!fb || !nav) return null;
          return { bottom: fb.getBoundingClientRect().bottom, navTop: nav.getBoundingClientRect().top };
        }""")
        check(ml_fb is not None and ml_fb["bottom"] <= ml_fb["navTop"], f"master_lesson.js fresh feedback is above .nav ({ml_fb})")

        # Switching to a genuinely new page scrolls back to 0
        page.evaluate("window.LinguaCore.go('home')")
        page.wait_for_timeout(150)
        check(page.evaluate("window.scrollY") == 0, f"Navigating to a new page (home) scrolls to top (scrollY={page.evaluate('window.scrollY')})")

        # 2b) smart_upgrade.js renderOpenRoleplay
        page.evaluate("""async () => {
          await window.LinguaCore.kvSet('settings:online', { url: 'https://mock-tutor.local', code: 'TEST', quota: 300 });
          if (window.LinguaPhase3Debug && window.LinguaPhase3Debug.onlineCfg) {
            window.LinguaPhase3Debug.onlineCfg.url = 'https://mock-tutor.local';
            window.LinguaPhase3Debug.onlineCfg.code = 'TEST';
          }
          await window.LinguaSmart.openRoleplay({ contextType: 'dialogue', id: (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES[0] && window.LINGUA_AEF_DIALOGUES[0].id) || 'aef-6-01' });
        }""")
        page.wait_for_selector("#smart-rp-input", timeout=10000)
        # Add filler height above chat to test scrollY preservation on send + AI reply
        page.evaluate("document.getElementById('app').style.paddingTop = '320px'; document.getElementById('app').style.paddingBottom = '400px'; window.scrollTo(0, 280);")
        page.wait_for_timeout(100)
        y_rp_before = page.evaluate("window.scrollY")
        page.fill("#smart-rp-input", "Hello, I would like a coffee please.")
        page.locator("#smart-rp-send").click()
        page.wait_for_timeout(350)
        y_rp_after = page.evaluate("window.scrollY")
        check(y_rp_before >= 240 and y_rp_after > 150, f"smart_upgrade.js renderOpenRoleplay preserves scroll on send/reply (before={y_rp_before}, after={y_rp_after})")
        rp_msg_geom = page.evaluate("""() => {
          const msg = document.querySelector('#smart-rp-chat .msg:last-child');
          const nav = document.querySelector('.nav');
          return { bottom: msg.getBoundingClientRect().bottom, navTop: nav.getBoundingClientRect().top };
        }""")
        check(rp_msg_geom["bottom"] <= rp_msg_geom["navTop"], f"Open Roleplay latest reply is visible above .nav ({rp_msg_geom})")

        # Reset test padding
        page.evaluate("document.getElementById('app').style.paddingTop = ''; document.getElementById('app').style.paddingBottom = '';")

        # 2c) app.js same-page quiz choice selection does not jump to 0
        page.evaluate("window.LinguaCore.go('placement')")
        page.wait_for_timeout(200)
        if page.locator("[data-act='start-placement']").count() > 0:
            page.locator("[data-act='start-placement']").click()
            page.wait_for_timeout(200)
        # Ensure we are on an MCQ/choice or interactive question
        page.wait_for_selector(".opt, [data-pick], #ans", timeout=10000)
        page.evaluate("document.getElementById('app').style.paddingTop = '300px'; document.getElementById('app').style.paddingBottom = '400px'; window.scrollTo(0, 260);")
        page.wait_for_timeout(100)
        y_q_before = page.evaluate("window.scrollY")
        if page.locator(".opt").count() > 0:
            page.locator(".opt").first.click()
        elif page.locator("[data-pick]").count() > 0:
            page.locator("[data-pick]").first.click()
        else:
            page.fill("#ans", "hello")
            page.locator("button.btn.pri").first.click()
        page.wait_for_timeout(150)
        y_q_after = page.evaluate("window.scrollY")
        check(y_q_before >= 220 and y_q_after > 150, f"app.js quiz option selection preserves scroll (before={y_q_before}, after={y_q_after})")
        page.evaluate("document.getElementById('app').style.paddingTop = ''; document.getElementById('app').style.paddingBottom = '';")

        # Navigating to settings (new page) scrolls to 0
        page.evaluate("window.LinguaCore.go('settings')")
        page.wait_for_timeout(150)
        check(page.evaluate("window.scrollY") == 0, "Navigating to settings (new page) scrolls to 0")

        # =====================================================================
        # 3) OPEN ROLEPLAY «🎤 جواب را بگو» BUTTON, EDITABLE TRANSCRIPT, PERSIAN ERRORS
        # =====================================================================
        print("\n--- 3. Open Roleplay Mic Dictation & Persian Error Handling ---")
        page.evaluate("window.LinguaSmart.openRoleplay({ contextType: 'dialogue', id: (window.LINGUA_AEF_DIALOGUES && window.LINGUA_AEF_DIALOGUES[0] && window.LINGUA_AEF_DIALOGUES[0].id) || 'aef-6-01' })")
        page.wait_for_selector("#smart-rp-input", timeout=10000)

        rp_mic = page.locator("#smart-rp-mic")
        check(rp_mic.count() == 1, "#smart-rp-mic exists next to #smart-rp-input")
        check(rp_mic.inner_text().strip() == "🎤 جواب را بگو", f"#smart-rp-mic has exact Persian label (got '{rp_mic.inner_text().strip()}')")
        rp_ph = page.locator("#smart-rp-input").get_attribute("placeholder") or ""
        check(has_persian(rp_ph), f"#smart-rp-input has Persian placeholder ('{rp_ph}')")

        # Mock SpeechRecognition returning recognized text
        page.evaluate("""() => {
          window.__mockSRMode = 'ok';
          window.SpeechRecognition = function() {
            this.lang = 'en-US';
            this.start = () => {
              setTimeout(() => {
                if (window.__mockSRMode === 'ok') {
                  const res = { 0: { transcript: 'I would like a table for two' }, isFinal: true, length: 1 };
                  this.onresult && this.onresult({ results: [res] });
                } else if (window.__mockSRMode === 'denied') {
                  this.onerror && this.onerror({ error: 'not-allowed' });
                }
              }, 30);
            };
            this.stop = () => {};
          };
          window.webkitSpeechRecognition = window.SpeechRecognition;
        }""")

        turns_before = page.locator("#smart-rp-chat .msg.user").count()
        rp_mic.click()
        page.wait_for_timeout(150)
        val_after = page.locator("#smart-rp-input").input_value()
        turns_after = page.locator("#smart-rp-chat .msg.user").count()
        check(val_after == "I would like a table for two", f"Mocked SpeechRecognition writes transcript into #smart-rp-input (got '{val_after}')")
        check(turns_after == turns_before, "Dictation does NOT auto-send (user can edit before sending)")

        # Permission denied error -> Persian message
        page.evaluate("window.__mockSRMode = 'denied';")
        rp_mic.click()
        page.wait_for_timeout(150)
        err_txt = page.locator('[data-voice-status-for="smart-rp-input"]').inner_text().strip()
        check(has_persian(err_txt) and "میکروفون" in err_txt, f"Permission denied shows Persian error ('{err_txt}')")

        # Unsupported browser (no SpeechRecognition) -> Persian message
        page.evaluate("delete window.SpeechRecognition; delete window.webkitSpeechRecognition;")
        rp_mic.click()
        page.wait_for_timeout(120)
        unsup_txt = page.locator('[data-voice-status-for="smart-rp-input"]').inner_text().strip()
        check(has_persian(unsup_txt) and ("پشتیبانی" in unsup_txt or "میکروفون" in unsup_txt), f"Missing SpeechRecognition shows Persian error ('{unsup_txt}')")

        # =====================================================================
        # 4) CONSISTENT «🎤 جواب را بگو» + PERSIAN PLACEHOLDERS ON ALL ENGLISH INPUTS + 390px FIT
        # =====================================================================
        print("\n--- 4. Universal Mic Button, Persian Placeholders & 390px Layout ---")
        screens_to_check = [
            ("AI Tutor (offline)", "window.LinguaCore.go('tutor')", "[data-p3='scenario'], [data-p3='tutor-scene'], [data-scene]", "#tutor-input"),
            ("Writing Lab", "window.LinguaCore.go('writing')", "[data-write], [data-writing], .card button.btn", "#writing-text"),
            ("Master Lesson Produce (speak-0)", "async () => { if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevel('a1'); const all = window.LinguaMasterDebug.lessons; const id = Object.keys(all).find(k => all[k] && all[k].speaking && all[k].speaking.length && all[k].writing && all[k].writing.length) || Object.keys(all)[0]; await window.LinguaMasterDebug.open(id); }", "[data-master='part'][data-i='7'], [data-master='part'][data-i='6']", "#speak-0"),
            ("Master Lesson Produce (write-0)", "async () => { if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureLevel('a1'); const all = window.LinguaMasterDebug.lessons; const id = Object.keys(all).find(k => all[k] && all[k].speaking && all[k].speaking.length && all[k].writing && all[k].writing.length) || Object.keys(all)[0]; await window.LinguaMasterDebug.open(id); }", "[data-master='part'][data-i='7'], [data-master='part'][data-i='6']", "#write-0"),
            ("Worldclass Mission", "window.LinguaCore.go('missions')", "[data-wc='mission']", "#wc-say"),
        ]
        for label, nav_js, click_sel, sel in screens_to_check:
            page.evaluate(nav_js)
            if click_sel:
                page.wait_for_selector(click_sel, timeout=10000)
                page.locator(click_sel).first.click()
            page.wait_for_selector(sel, timeout=10000)
            inp_id = sel.lstrip("#")
            btn = page.locator(f'[data-voice-dictate-for="{inp_id}"]')
            ph = page.locator(sel).get_attribute("placeholder") or ""
            overflow = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            check(btn.count() == 1 and btn.inner_text().strip() == "🎤 جواب را بگو", f"{label} ({sel}) has exact unified '🎤 جواب را بگو' button")
            check(has_persian(ph), f"{label} ({sel}) has Persian placeholder ('{ph}')")
            check(not overflow, f"{label} has zero horizontal overflow at 390px")

        # Verify worldclass.js Mission uses LinguaScroll.centerActive when a reply arrives
        page.fill("#wc-say", "Hello, I would like to check in please.")
        page.locator("[data-wc='m-send']").click()
        page.wait_for_timeout(200)
        wc_geom = page.evaluate("""() => {
          const msg = document.querySelector('.chat .msg:last-child') || document.getElementById('wc-say');
          const nav = document.querySelector('.nav');
          return {
            scope: window.LinguaScroll.stats().lastScope,
            bottom: msg ? msg.getBoundingClientRect().bottom : 0,
            navTop: nav ? nav.getBoundingClientRect().top : window.innerHeight
          };
        }""")
        check(wc_geom["scope"].startswith("wc-mission:"), f"worldclass.js Mission uses LinguaScroll (scope={wc_geom['scope']})")
        check(wc_geom["bottom"] <= wc_geom["navTop"], f"worldclass.js active mission message is strictly above .nav ({wc_geom})")

        # Non-English inputs must NOT get voice dictate buttons
        page.evaluate("window.LinguaCore.go('settings')")
        page.wait_for_selector("#pname", timeout=10000)
        check(page.locator('[data-voice-dictate-for="pname"]').count() == 0, "Non-English #pname does NOT have voice dictate button")
        page.evaluate("window.LinguaCore.go('vocab')")
        page.wait_for_selector("#vq", timeout=10000)
        check(page.locator('[data-voice-dictate-for="vq"]').count() == 0, "Search input #vq does NOT have voice dictate button")

        check(len(app_errors) == 0, f"Zero app JS/HTTP errors (got {app_errors})")
        browser.close()

    srv.shutdown()
    print(f"\nSUMMARY: {PASS} passed, {FAIL} failed (external non-blocking: {len(external_errors)})")
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    run()
