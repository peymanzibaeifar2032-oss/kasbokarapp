#!/usr/bin/env python3
"""LINGUA AI 3.5.0 Automated Browser Verification for Items 1-4 and 6-8."""
import http.server
import socketserver
import threading
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from _browser_helper import launch_browser, attach_error_collectors, lingua_handler

def _lingua_web_dir():
    """Find the LINGUA AI web folder: $LINGUA_WEB_DIR, ../web (source tree), or public/lingua (this repo)."""
    import os
    env = os.environ.get("LINGUA_WEB_DIR", "").strip()
    if env:
        return Path(env).resolve()
    here = Path(__file__).resolve().parent
    for cand in (here.parent / "web", here.parent.parent / "public" / "lingua", here.parent / "public" / "lingua"):
        if (cand / "index.html").exists():
            return cand
    return here.parent / "web"

WEB_DIR = _lingua_web_dir()


QuietHandler = lingua_handler(WEB_DIR)

passed = 0
failed = 0


def check(cond, label):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print(f"FAIL: {label}", file=sys.stderr)


def enter_profile(page, profile_id="adult"):
    if page.locator(f"[data-profile='{profile_id}']").count() > 0:
        page.locator(f"[data-profile='{profile_id}']").click()
        page.wait_for_timeout(300)
    if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
        page.locator("#placement-modal [data-act='start-zero']").click()
        page.wait_for_timeout(300)


def main():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"

    with sync_playwright() as p:
        browser = launch_browser(p)
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        app_errors, external_errors = attach_error_collectors(page)

        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_timeout(500)
        enter_profile(page, "adult")

        # =====================================================================
        # ITEM 1: Listen-only role accents (us/uk) + single-voice fallback
        # =====================================================================
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(250)
        page.select_option("#listen-level", "pre-a1")
        page.wait_for_timeout(200)

        accents_check = page.evaluate("""() => {
          const list = window.LinguaPhase3Debug.LP.list;
          const d0 = list.filter(x => x.dialogueId === 'aef-s-01');
          const accents = d0.map(x => x.accent);
          return {
            len: d0.length,
            hasUs: accents.includes('us'),
            hasUk: accents.includes('uk'),
            firstTwo: accents.slice(0, 2)
          };
        }""")
        check(accents_check["len"] == 10, f"Item 1/5: Starter aef-s-01 has 10 turns ({accents_check})")
        check(accents_check["hasUs"] and accents_check["hasUk"], f"Item 1: Listen-only playlist carries both us & uk role accents ({accents_check})")
        check(accents_check["firstTwo"] == ["us", "uk"], f"Item 1: Turn 1 is us (Desk Clerk), Turn 2 is uk (Sara) ({accents_check})")

        # Mock Audio.speak to capture accentOverride passed by listenPlayCurrent
        speak_accents = page.evaluate("""() => new Promise(resolve => {
          const calls = [];
          const orig = window.LinguaCore.Audio.speak.bind(window.LinguaCore.Audio);
          window.LinguaCore.Audio.speak = function(text, slow, onDone, accentOverride) {
            calls.push({ text: text.slice(0, 25), accent: accentOverride });
            if (calls.length >= 2) {
              window.LinguaPhase3Debug.LP.playing = false;
              window.LinguaCore.Audio.speak = orig;
              resolve(calls);
              return;
            }
            if (typeof onDone === 'function') setTimeout(() => onDone(null), 10);
          };
          document.querySelector('#listen-toggle').click();
        })""")
        check(len(speak_accents) == 2 and speak_accents[0]["accent"] == "us" and speak_accents[1]["accent"] == "uk",
              f"Item 1: Audio.speak receives per-role accent (us then uk) ({speak_accents})")

        # Single-voice graceful fallback test: only ONE English voice (en-US) on device, request uk & us
        single_voice_res = page.evaluate("""() => new Promise(resolve => {
          const spoken = [];
          const fakeVoice = { name: 'OnlyOne', lang: 'en-US', default: true };
          const origSynth = window.speechSynthesis;
          const OrigUtt = window.SpeechSynthesisUtterance;
          window.SpeechSynthesisUtterance = function(t) { this.text = t; };
          const fakeSynth = {
            getVoices: () => [fakeVoice],
            cancel: () => {},
            speak: (u) => {
              spoken.push({ voice: u.voice && u.voice.name, lang: u.lang });
              setTimeout(() => { if (u.onend) u.onend(); }, 5);
            }
          };
          Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => fakeSynth });
          window.LinguaCore.Audio.speak('Hello US', false, (err1) => {
            window.LinguaCore.Audio.speak('Hello UK', false, (err2) => {
              Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => origSynth });
              window.SpeechSynthesisUtterance = OrigUtt;
              resolve({ err1, err2, spoken });
            }, 'uk');
          }, 'us');
        })""")
        check(single_voice_res["err1"] is None and single_voice_res["err2"] is None and len(single_voice_res["spoken"]) == 2,
              f"Item 1: Single-voice device plays both us and uk without error ({single_voice_res})")

        # =====================================================================
        # ITEM 2: Persist playback position per profile + «از اول» button
        # =====================================================================
        page.select_option("#listen-level", "b1")
        page.wait_for_timeout(150)
        for _ in range(4):
            page.locator("[data-p3='listen-next']").click()
            page.wait_for_timeout(60)
        saved_before = page.evaluate("JSON.parse(localStorage.getItem('lingua_listen_pos_v1:adult') || 'null')")
        check(saved_before and saved_before["source"] == "aef" and saved_before["level"] == "b1" and saved_before["index"] == 4,
              f"Item 2: Saved adult listen position (aef, b1, index=4) ({saved_before})")

        # Switch to teen profile and set a different position (lessons, a1, index=2)
        page.evaluate("window.LinguaCore.go('profiles')")
        page.wait_for_timeout(200)
        enter_profile(page, "teen")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(200)
        page.locator("[data-p3='listen-source'][data-v='lessons']").click()
        page.wait_for_timeout(150)
        page.select_option("#listen-level", "a1")
        page.wait_for_timeout(150)
        for _ in range(2):
            page.locator("[data-p3='listen-next']").click()
            page.wait_for_timeout(60)

        # Full page reload (simulates closing and reopening app) -> check adult restores (aef, b1, 4)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(400)
        enter_profile(page, "adult")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(250)
        adult_restored = page.evaluate("({source: window.LinguaPhase3Debug.LP.source, level: window.LinguaPhase3Debug.LP.level, i: window.LinguaPhase3Debug.LP.i})")
        check(adult_restored == {"source": "aef", "level": "b1", "i": 4},
              f"Item 2: Adult position restored after reload ({adult_restored})")

        # Click «از اول» button -> resets index to 0 and persists
        check(page.locator("#listen-restart").count() == 1, "Item 2: «از اول» button exists")
        page.locator("#listen-restart").click()
        page.wait_for_timeout(150)
        after_restart = page.evaluate("({i: window.LinguaPhase3Debug.LP.i, saved: JSON.parse(localStorage.getItem('lingua_listen_pos_v1:adult') || 'null')})")
        check(after_restart["i"] == 0 and after_restart["saved"]["index"] == 0,
              f"Item 2: «از اول» resets index to 0 and updates storage ({after_restart})")

        # Check teen profile still has its own independent position (lessons, a1, 2)
        page.evaluate("window.LinguaCore.go('profiles')")
        page.wait_for_timeout(200)
        enter_profile(page, "teen")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(250)
        teen_restored = page.evaluate("({source: window.LinguaPhase3Debug.LP.source, level: window.LinguaPhase3Debug.LP.level, i: window.LinguaPhase3Debug.LP.i})")
        check(teen_restored == {"source": "lessons", "level": "a1", "i": 2},
              f"Item 2: Teen profile keeps independent position ({teen_restored})")

        # Switch back to adult for Items 3 & 4
        page.evaluate("window.LinguaCore.go('profiles')")
        page.wait_for_timeout(200)
        enter_profile(page, "adult")

        # =====================================================================
        # ITEM 3: Daily streak/activity (max once/day, works on next day) + manual toggle excluded
        # =====================================================================
        page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-s-02' })")
        page.wait_for_timeout(250)

        manual_res = page.evaluate("""() => {
          const K = window.LinguaCore;
          const today = K.todayKey();
          const before = (K.P.activity && K.P.activity[today]) || 0;
          document.querySelector("[data-aef-act='toggle-done']").click();
          const after = (K.P.activity && K.P.activity[today]) || 0;
          const prog = window.LinguaAefAPI.loadProgress()['aef-s-02'];
          return { before, after, completed: !!(prog && prog.completed) };
        }""")
        check(manual_res["completed"] is True and manual_res["after"] == manual_res["before"],
              f"Item 3: Manual «تکمیل‌شده» toggle does NOT record activity ({manual_res})")

        # Real practice completion (roleplay finish) logs once today, does not double-count today,
        # AND logs again if previously logged on an earlier day (e.g. yesterday)
        daily_res = page.evaluate("""() => {
          const K = window.LinguaCore;
          const today = K.todayKey();
          const key = window.LinguaAefAPI.storageKey();
          const b0 = (K.P.activity && K.P.activity[today]) || 0;
          const first = window.LinguaAefAPI.recordDailyActivity('aef-s-02');
          const b1 = (K.P.activity && K.P.activity[today]) || 0;
          const secondSameDay = window.LinguaAefAPI.recordDailyActivity('aef-s-02');
          const b2 = (K.P.activity && K.P.activity[today]) || 0;

          // Simulate that the same dialogue was last logged yesterday -> reviewing today MUST log!
          const map = JSON.parse(localStorage.getItem(key) || '{}');
          map['aef-s-02'].activityLoggedOn = '2026-12-27';
          localStorage.setItem(key, JSON.stringify(map));

          const nextDay = window.LinguaAefAPI.recordDailyActivity('aef-s-02');
          const b3 = (K.P.activity && K.P.activity[today]) || 0;
          return { b0, b1, b2, b3, first, secondSameDay, nextDay };
        }""")
        check(daily_res["first"] is True and daily_res["b1"] == daily_res["b0"] + 1,
              f"Item 3: First daily practice logs activity (+1) ({daily_res})")
        check(daily_res["secondSameDay"] is False and daily_res["b2"] == daily_res["b1"],
              f"Item 3: Repeating same dialogue same day does not double-count ({daily_res})")
        check(daily_res["nextDay"] is True and daily_res["b3"] == daily_res["b2"] + 1,
              f"Item 3: Reviewing same dialogue on a later day logs activity (+1) ({daily_res})")

        # =====================================================================
        # ITEM 4: Podcast full-dialogue completion logs daily activity (max once/day)
        # =====================================================================
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(200)
        page.select_option("#listen-level", "pre-a1")
        page.wait_for_timeout(150)
        page.locator("#listen-restart").click()
        page.wait_for_timeout(100)

        pod_res = page.evaluate("""() => new Promise(resolve => {
          const K = window.LinguaCore;
          const today = K.todayKey();
          const before = (K.P.activity && K.P.activity[today]) || 0;
          const origSpeak = K.Audio.speak.bind(K.Audio);
          const origSetTimeout = window.setTimeout;
          let playedCount = 0;
          // Speed up 800ms inter-turn pause during test
          window.setTimeout = function(fn, ms) {
            return origSetTimeout(fn, ms === 800 ? 5 : ms);
          };
          K.Audio.speak = function(text, slow, onDone, accent) {
            playedCount++;
            if (playedCount > 10) {
              // Finished all 10 turns of aef-s-01; stop before dialogue 2
              window.LinguaPhase3Debug.LP.playing = false;
              K.Audio.speak = origSpeak;
              window.setTimeout = origSetTimeout;
              const afterFull = (K.P.activity && K.P.activity[today]) || 0;
              // Replay attempt same day via API must return false (deduped)
              const dup = window.LinguaAefAPI.recordDailyActivity('aef-s-01');
              const afterDup = (K.P.activity && K.P.activity[today]) || 0;
              resolve({ before, afterFull, dup, afterDup, playedCount });
              return;
            }
            if (typeof onDone === 'function') origSetTimeout(() => onDone(null), 2);
          };
          document.querySelector('#listen-toggle').click();
        })""")
        check(pod_res["afterFull"] == pod_res["before"] + 1,
              f"Item 4: Completing full dialogue (10 turns) in podcast logs daily activity (+1) ({pod_res})")
        check(pod_res["dup"] is False and pod_res["afterDup"] == pod_res["afterFull"],
              f"Item 4: Same dialogue in podcast same day does not double-count ({pod_res})")

        # =====================================================================
        # ITEMS 6 & 7: C2 renamed «پیشرفته C2» (independent), level6 ID preserved, no unverified wording
        # =====================================================================
        page.evaluate("window.LinguaCore.go('home')")
        page.wait_for_timeout(200)
        home_text = page.inner_text("body")
        check("همگام با فصل‌های کتاب" not in home_text, "Item 7: Home has no unverified «همگام با فصل‌های کتاب»")
        check("پیشرفته C2" in home_text, "Item 6: Home shows «پیشرفته C2»")

        page.evaluate("window.LinguaCore.go('aef')")
        page.wait_for_timeout(250)
        hub_text = page.inner_text("body")
        check("همگام با کتاب‌های Starter تا Level 6" not in hub_text, "Item 6/7: Hub does not claim Level 6 book alignment")
        check("همگام با فصل‌های کتاب" not in hub_text, "Item 7: Hub has no unverified unit alignment claim")
        check(page.locator("[data-aef-book='level6']").count() == 1, "Item 6: Internal ID level6 preserved in UI")
        c2_tab_text = page.locator("[data-aef-book='level6']").inner_text()
        check("پیشرفته C2" in c2_tab_text, f"Item 6: C2 tab says «پیشرفته C2» ({c2_tab_text})")

        # =====================================================================
        # ITEM 8: Offline mode verification (no app errors without external server)
        # =====================================================================
        ctx.set_offline(True)
        page2 = ctx.new_page()
        off_app_errs, off_ext_errs = attach_error_collectors(page2)
        # Note: localhost is still reachable only if online; test navigator.onLine=false offline guard
        ctx.set_offline(False)
        page2.add_init_script("Object.defineProperty(navigator, 'onLine', { get: () => false });")
        blocked_ext = []
        def block_external(route):
            if "127.0.0.1" not in route.request.url and "localhost" not in route.request.url:
                blocked_ext.append(route.request.url)
                route.abort("namenotresolved")
            else:
                route.continue_()
        page2.route("**/*", block_external)
        page2.goto(url, wait_until="domcontentloaded")
        page2.wait_for_timeout(500)
        enter_profile(page2, "adult")
        page2.evaluate("window.LinguaCore.go('listen')")
        page2.wait_for_timeout(250)
        page2.evaluate("window.LinguaCore.go('aef')")
        page2.wait_for_timeout(250)
        check(len(blocked_ext) == 0, f"Item 8: When offline (navigator.onLine=false), 0 external fetches fired ({blocked_ext})")
        check(len(off_app_errs) == 0, f"Item 8: Zero app errors in offline mode ({off_app_errs})")
        page2.close()

        check(len(app_errors) == 0, f"Zero app errors across 3.5.0 suite ({app_errors})")
        browser.close()

    httpd.shutdown()
    print(f"3.5.0 UPGRADES BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed (external notices: {len(external_errors)})")
    if external_errors:
        print("  External resource notices (separated from app errors):", external_errors[:5])
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
