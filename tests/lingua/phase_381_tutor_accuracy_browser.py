#!/usr/bin/env python3
"""
v3.8.1 Tutor Accuracy, Zero Fabricated Mistakes, Separated meaningFa/explainFa,
Active-Only Minutes & Online/Offline History Browser Test Suite.
Portable: uses _browser_helper.py, no hardcoded project or browser paths.
"""
import http.server
import json
import os
import re
import sys
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser_helper import launch_browser, attach_error_collectors
from playwright.sync_api import sync_playwright


def resolve_web_dir():
    env = os.environ.get("LINGUA_WEB_DIR", "").strip()
    if env:
        return Path(env).resolve()
    here = Path(__file__).resolve().parent
    for cand in (here.parent / "web", here.parent.parent / "public" / "lingua"):
        if (cand / "index.html").is_file():
            return cand.resolve()
    raise FileNotFoundError("Could not locate web/ or public/lingua/")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path == "/lingua":
            path = "/"
        elif path.startswith("/lingua/"):
            path = path[len("/lingua"):]
        return super().translate_path(path)

    def log_message(self, fmt, *args):
        pass


def start_server(web_dir):
    handler = lambda *a, **kw: QuietHandler(*a, directory=str(web_dir), **kw)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/"


RESET_JS = """async () => {
  localStorage.clear();
  const dbs = indexedDB.databases ? await indexedDB.databases() : [];
  await Promise.all(dbs.map(d => new Promise(res => {
    const r = indexedDB.deleteDatabase(d.name);
    r.onsuccess = r.onerror = r.onblocked = () => res();
  })));
}"""


def fresh(page, url):
    page.goto(url, wait_until="networkidle")
    page.evaluate(RESET_JS)
    page.goto(url, wait_until="networkidle")
    page.wait_for_timeout(300)


def pick_profile(page, pid="adult"):
    if page.locator(f"[data-profile='{pid}']").count() > 0:
        page.locator(f"[data-profile='{pid}']").click()
        page.wait_for_timeout(300)
    if page.locator("[data-act='start-zero']").count() > 0:
        page.locator("[data-act='start-zero']").click()
        page.wait_for_timeout(250)


def main():
    web_dir = resolve_web_dir()
    srv, url = start_server(web_dir)
    passed = failed = 0

    def check(cond, msg):
        nonlocal passed, failed
        if cond:
            passed += 1
            print(f"PASS: {msg}")
        else:
            failed += 1
            print(f"FAIL: {msg}")

    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw, headless=True)
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
            page = ctx.new_page()
            console_errs, page_errs = attach_error_collectors(page)
            page.on("dialog", lambda d: d.accept())

            # Dynamic mock state for AI Tutor
            mock_state = {"fb_mode": "zero"}  # zero | real | fail

            def handle_tutor(route):
                try:
                    body = json.loads(route.request.post_data or "{}")
                except Exception:
                    body = {}
                mode = body.get("mode", "")
                if mode == "roleplay-feedback":
                    if mock_state["fb_mode"] == "fail":
                        route.fulfill(status=502, content_type="application/json", body=json.dumps({"ok": False, "error": "offline"}))
                        return
                    if mock_state["fb_mode"] == "zero":
                        # Even if a server ever returned a case/period-only diff, client must also filter it -> 0 mistakes
                        payload = {"ok": True, "mistakes": []}
                        route.fulfill(status=200, content_type="application/json", body=json.dumps(payload))
                        return
                    if mock_state["fb_mode"] == "case_only":
                        payload = {
                            "ok": True,
                            "mistakes": [
                                {
                                    "userSentence": "i would like to book a room for two nights",
                                    "explainFa": "با حرف بزرگ شروع کن و نقطه بگذار.",
                                    "correctEn": "I would like to book a room for two nights.",
                                    "meaningFa": "می‌خواهم یک اتاق برای دو شب رزرو کنم."
                                }
                            ]
                        }
                        route.fulfill(status=200, content_type="application/json", body=json.dumps(payload))
                        return
                    payload = {
                        "ok": True,
                        "mistakes": [
                            {
                                "userSentence": "Yesterday I go to the hotel.",
                                "explainFa": "برای زمان گذشته (yesterday) باید از شکل گذشتهٔ go یعنی went استفاده کنیم.",
                                "correctEn": "Yesterday I went to the hotel.",
                                "meaningFa": "دیروز به هتل رفتم."
                            }
                        ]
                    }
                    route.fulfill(status=200, content_type="application/json", body=json.dumps(payload))
                    return
                route.fulfill(
                    status=200,
                    content_type="application/json",
                    body=json.dumps({"ok": True, "reply": "Sure, tell me more!", "corrected": "", "explanationFa": ""})
                )

            page.route("**/lingua-ai-tutor-io4n.netlify.app/**", handle_tutor)

            fresh(page, url)
            pick_profile(page, "adult")

            # ================= 1 & 2. Zero-Mistake Test (Completely Correct Sentence + Case/Period Only) =================
            page.evaluate("async () => { await window.LinguaCore.kvSet('settings:online', { url: 'https://lingua-ai-tutor-io4n.netlify.app', code: 'TEST-CODE-381', quota: 300, disabled: false }); }")
            page.wait_for_timeout(150)

            mock_state["fb_mode"] = "zero"
            page.evaluate("window.LinguaSmart.openRoleplay('dialogue', 'aef-s-01')")
            page.wait_for_timeout(250)

            correct_turns = [
                "i would like to book a room for two nights",
                "do you have a quiet room with breakfast",
                "that sounds great, thank you",
                "i will pay by card",
                "thank you very much"
            ]
            for msg in correct_turns:
                page.fill("#smart-rp-input", msg)
                page.locator("#smart-rp-send").click()
                page.wait_for_timeout(160)

            page.locator("#smart-rp-finish").click()
            page.wait_for_timeout(300)

            check(page.locator("[data-rp-mistake]").count() == 0, "Zero-mistake test: completely correct sentences produce 0 mistakes")
            check(page.locator("#smart-rp-no-mistakes").count() == 1 and "خطای مهمی پیدا نشد" in page.locator("#smart-rp-no-mistakes").inner_text(),
                  "Zero-mistake test: displays «خطای مهمی پیدا نشد»")
            smart_after_zero = page.evaluate("window.LinguaSmart.loadSmart('adult')")
            check(len(smart_after_zero["items"]) == 0, f"Zero-mistake test: 0 fake items added to SRS (got {len(smart_after_zero['items'])})")

            # Also verify capitalization/period-only diff from server is filtered to 0 mistakes
            mock_state["fb_mode"] = "case_only"
            page.evaluate("window.LinguaSmart.openRoleplay('dialogue', 'aef-s-01')")
            page.wait_for_timeout(250)
            for msg in correct_turns:
                page.fill("#smart-rp-input", msg)
                page.locator("#smart-rp-send").click()
                page.wait_for_timeout(150)
            page.locator("#smart-rp-finish").click()
            page.wait_for_timeout(300)
            check(page.locator("[data-rp-mistake]").count() == 0 and page.locator("#smart-rp-no-mistakes").count() == 1,
                  "Capitalization/period-only server diff is filtered out -> 0 mistakes & «خطای مهمی پیدا نشد»")

            # ================= 2b. Offline Mode Explicit Notice & Zero Fabricated Mistakes =================
            mock_state["fb_mode"] = "fail"
            page.evaluate("window.LinguaSmart.openRoleplay('dialogue', 'aef-s-01')")
            page.wait_for_timeout(250)
            for msg in correct_turns:
                page.fill("#smart-rp-input", msg)
                page.locator("#smart-rp-send").click()
                page.wait_for_timeout(150)
            page.locator("#smart-rp-finish").click()
            page.wait_for_timeout(300)
            check(page.locator("#smart-rp-offline-limited").count() == 1 and "در حالت آفلاین بررسی محدود است" in page.locator("#smart-rp-offline-limited").inner_text(),
                  "Offline/failed feedback explicitly shows «در حالت آفلاین بررسی محدود است»")
            check(page.locator("[data-rp-mistake]").count() == 0, "Offline limited checker does NOT invent capitalization/period mistakes")

            # Check offline fallback banner when access code is absent
            page.evaluate("async () => { await window.LinguaCore.kvSet('settings:online', { url: 'https://lingua-ai-tutor-io4n.netlify.app', code: '', quota: 300, disabled: false }); }")
            page.wait_for_timeout(120)
            page.evaluate("window.LinguaSmart.openRoleplay('dialogue', 'aef-s-01')")
            page.wait_for_timeout(350)
            off_banner = page.locator("#smart-offline-fallback-banner")
            check(off_banner.count() == 1 and "در حالت آفلاین بررسی محدود است" in off_banner.inner_text(),
                  "Offline fallback banner explicitly states «در حالت آفلاین بررسی محدود است»")

            # ================= 3. Separate meaningFa & explainFa + Repair Broken Cards + Smart Distractors =================
            page.evaluate("async () => { await window.LinguaCore.kvSet('settings:online', { url: 'https://lingua-ai-tutor-io4n.netlify.app', code: 'TEST-CODE-381', quota: 300, disabled: false }); }")
            mock_state["fb_mode"] = "real"
            page.evaluate("window.LinguaSmart.openRoleplay('dialogue', 'aef-s-01')")
            page.wait_for_timeout(250)
            for msg in ["Yesterday I go to the hotel.", "I need a room.", "Two nights please.", "With breakfast.", "Thank you."]:
                page.fill("#smart-rp-input", msg)
                page.locator("#smart-rp-send").click()
                page.wait_for_timeout(150)
            page.locator("#smart-rp-finish").click()
            page.wait_for_timeout(300)

            smart_real = page.evaluate("window.LinguaSmart.loadSmart('adult')")
            k_went = page.evaluate("window.LinguaSmart.normalizeKey('Yesterday I went to the hotel.')")
            it_went = smart_real["items"].get(k_went, {})
            check(it_went.get("meaningFa") == "دیروز به هتل رفتم.", f"Real mistake stores clean meaningFa separately ({it_went.get('meaningFa')})")
            check("زمان گذشته" in (it_went.get("explainFa") or ""), f"Real mistake stores explainFa separately ({it_went.get('explainFa')})")
            check(it_went.get("meaningFa") != it_went.get("explainFa"), "meaningFa and explainFa are completely distinct")

            # Seed broken v3.8.0 cards into localStorage and verify automatic idempotent repair
            page.evaluate("""() => {
              const d = window.LinguaSmart.loadSmart('adult');
              d.version = 1;
              d.items['p:broken card one'] = {
                id: 'p:broken card one',
                en: 'I want to book a room for two nights.',
                fa: 'بعد از want وقتی فعل می‌آید باید to بگذاریم و بعد از two اسم جمع می‌آید.',
                wrong: 'I want book a room for two night.',
                source: 'roleplay',
                mistakeCount: 2,
                reps: 3,
                interval: 9,
                due: Date.now()
              };
              d.items['p:broken cap'] = {
                id: 'p:broken cap',
                en: 'Hello, I am fine.',
                fa: 'برای طبیعی‌تر و دقیق‌تر شدن جمله در مکالمه، با حرف بزرگ شروع کن و پایان جمله را کامل ببند.',
                wrong: 'hello, i am fine',
                source: 'roleplay',
                mistakeCount: 1,
                reps: 1,
                interval: 2,
                due: Date.now()
              };
              localStorage.setItem('lingua_smart_v1:adult', JSON.stringify(d));
            }""")
            repaired = page.evaluate("window.LinguaSmart.loadSmart('adult')")
            b1 = repaired["items"]["p:broken card one"]
            b2 = repaired["items"]["p:broken cap"]
            check("باید to بگذاریم" in b1["explainFa"] and "باید to بگذاریم" not in b1["meaningFa"],
                  "Repair moves broken v3.8.0 explanation out of meaningFa into explainFa (card 1)")
            check(b1["reps"] == 3 and b1["interval"] == 9, "Repair preserves existing user SRS progress (reps & interval)")
            check("حرف بزرگ" in b2["explainFa"] and b2["meaningFa"] == "",
                  "Repair clears leaked capitalization explanation from meaningFa (card 2)")

            # Test smart «معنی» distractors: similar length + same type + zero explainFa leakage
            mcq_checks = page.evaluate(r"""() => {
              const wordCard = { id: 'test:word', en: 'coffee', meaningFa: 'قهوه' };
              const sentCard = { id: 'test:sent', en: 'Could I have a table near the window, please?', meaningFa: 'می‌شود یک میز کنار پنجره داشته باشم؟' };
              const wMcq = window.LinguaSmart.buildMeaningChoices(wordCard);
              const sMcq = window.LinguaSmart.buildMeaningChoices(sentCard);
              const wc = (s) => String(s || '').replace(/[.,!?;:"'()\[\]؟،؛—–\-]+/g, ' ').trim().split(/\s+/).filter(Boolean).length;
              return {
                wordOpts: wMcq ? wMcq.opts : [],
                wordMaxWords: wMcq ? Math.max(...wMcq.opts.map(wc)) : 99,
                wordHasExplain: wMcq ? wMcq.opts.some(o => window.LinguaSmart.looksLikeExplanationFa(o)) : true,
                sentOpts: sMcq ? sMcq.opts : [],
                sentMinWords: sMcq ? Math.min(...sMcq.opts.map(wc)) : 0,
                sentHasExplain: sMcq ? sMcq.opts.some(o => window.LinguaSmart.looksLikeExplanationFa(o)) : true
              };
            }""")
            check(len(mcq_checks["wordOpts"]) >= 3 and mcq_checks["wordMaxWords"] <= 4 and not mcq_checks["wordHasExplain"],
                  f"Short vocab «معنی» distractors are short clean meanings only (maxWords={mcq_checks['wordMaxWords']}, opts={mcq_checks['wordOpts']})")
            check(len(mcq_checks["sentOpts"]) >= 3 and mcq_checks["sentMinWords"] >= 3 and not mcq_checks["sentHasExplain"],
                  f"Full-sentence «معنی» distractors are sentence-length clean meanings only (minWords={mcq_checks['sentMinWords']})")

            # ================= 4. Real Active-Time Minutes Only (Exclude Idle & Hidden Tab) =================
            active_res = page.evaluate("""() => {
              const d = window.LinguaSmart.loadSmart('adult');
              const today = window.LinguaCore.todayKey();
              d.activeSeconds = {};
              d.studyMinutes = {};
              window.LinguaSmart.saveSmart(d, 'adult');

              const t0 = Date.now() + 100000;
              window.LinguaSmart.tickActiveTime(t0, { visible: false });
              // 1) Simulate 60s of active visible study (interacted every 20s)
              window.LinguaSmart.markActive(t0);
              window.LinguaSmart.tickActiveTime(t0 + 20000, { visible: true, flush: true });
              window.LinguaSmart.markActive(t0 + 20000);
              window.LinguaSmart.tickActiveTime(t0 + 40000, { visible: true, flush: true });
              window.LinguaSmart.markActive(t0 + 40000);
              window.LinguaSmart.tickActiveTime(t0 + 60000, { visible: true, flush: true });
              const afterActive = window.LinguaSmart.loadSmart('adult').activeSeconds[today] || 0;

              // 2) Move past 60s idle threshold, then simulate 5 minutes of pure idle (no interaction)
              window.LinguaSmart.tickActiveTime(t0 + 120000, { visible: true, flush: true });
              const afterIdleStart = window.LinguaSmart.loadSmart('adult').activeSeconds[today] || 0;
              window.LinguaSmart.tickActiveTime(t0 + 420000, { visible: true, flush: true });
              const afterLongIdle = window.LinguaSmart.loadSmart('adult').activeSeconds[today] || 0;

              // 3) Simulate 5 minutes with hidden tab (even with interaction)
              window.LinguaSmart.markActive(t0 + 420000);
              window.LinguaSmart.tickActiveTime(t0 + 720000, { visible: false, flush: true });
              const afterHidden = window.LinguaSmart.loadSmart('adult').activeSeconds[today] || 0;

              // 4) Deprecated logMinutes(5) must NOT inflate minutes
              window.LinguaSmart.logMinutes(5);
              const afterDeprecated = window.LinguaSmart.loadSmart('adult').activeSeconds[today] || 0;

              return { afterActive, afterIdleStart, afterLongIdle, afterHidden, afterDeprecated };
            }""")
            check(55 <= active_res["afterActive"] <= 65, f"Active visible interaction counts real seconds ({active_res['afterActive']}s)")
            check(active_res["afterLongIdle"] == active_res["afterIdleStart"],
                  f"Long idle time (5 min) adds 0 seconds ({active_res['afterLongIdle']} == {active_res['afterIdleStart']})")
            check(active_res["afterHidden"] == active_res["afterLongIdle"],
                  f"Hidden tab time (5 min) adds 0 seconds ({active_res['afterHidden']} == {active_res['afterLongIdle']})")
            check(active_res["afterDeprecated"] == active_res["afterHidden"],
                  "Deprecated fake logMinutes(5) does not inflate active time")

            # ================= 5. History Accurately Records Online vs Offline Mode + Backup/Restore =================
            hist = page.evaluate("window.LinguaSmart.loadSmart('adult').roleplayHistory")
            modes = [h.get("mode") for h in hist]
            check("online" in modes and "offline" in modes, f"roleplayHistory accurately records both 'online' and 'offline' modes ({modes})")

            page.evaluate("window.LinguaCore.go('weekly-report')")
            page.wait_for_timeout(300)
            check(page.locator("#weekly-report-history [data-rp-history-mode='online']").count() >= 1,
                  "Weekly Report history shows explicit «آنلاین» badge for online roleplay")
            check(page.locator("#weekly-report-history [data-rp-history-mode='offline']").count() >= 1,
                  "Weekly Report history shows explicit «آفلاین» badge for offline roleplay")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  "Weekly Report with history has zero horizontal overflow at 390px")

            # Backup & Restore preserves separated fields, activeSeconds, and online/offline history
            page.evaluate("window.LinguaCore.go('settings')")
            page.wait_for_timeout(250)
            check(any(v in page.locator("#app").inner_text() for v in ("3.8.1", "3.9.0")), "Settings About displays current version (>= 3.8.1)")
            with page.expect_download() as dl_info:
                page.locator("[data-act='backup']").click()
            bk_path = dl_info.value.path()
            bk = json.loads(Path(bk_path).read_text(encoding="utf-8"))
            check("code" not in ((bk.get("settings") or {}).get("online") or {}), "Backup still EXCLUDES AI Tutor access code")

            page.evaluate("localStorage.removeItem('lingua_smart_v1:adult')")
            page.set_input_files("#restore-file", bk_path)
            page.wait_for_timeout(400)
            restored = page.evaluate("window.LinguaSmart.loadSmart('adult')")
            r_modes = [h.get("mode") for h in restored.get("roleplayHistory", [])]
            check("online" in r_modes and "offline" in r_modes, "Backup/Restore preserves online & offline history modes")
            check(restored["items"].get(k_went, {}).get("meaningFa") == "دیروز به هتل رفتم.",
                  "Backup/Restore preserves separate meaningFa & explainFa")

            # ================= 6. Service Worker CACHE 3.8.1 & Zero Errors =================
            sw_path = web_dir / "sw.js"
            if sw_path.is_file():
                sw_txt = sw_path.read_text(encoding="utf-8")
                check('const CACHE = "lingua-ai-pwa-3.8.1";' in sw_txt or 'const CACHE = "lingua-ai-pwa-3.9.0";' in sw_txt, "Service worker CACHE is lingua-ai-pwa >= 3.8.1")
            real_page_errs = [e for e in page_errs if "lingua-ai-tutor-io4n.netlify.app/tutor" not in e]
            check(len(console_errs) == 0 and len(real_page_errs) == 0, f"Zero console/page errors ({console_errs}, {real_page_errs})")

            ctx.close()
            browser.close()
    finally:
        srv.shutdown()

    print(f"\nSUMMARY: {passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
