#!/usr/bin/env python3
"""
v3.8.0 Smart Review, Open Roleplay, Compact Sound Button, Home Order & Weekly Report Browser Test Suite:
1) Smart Review: auto-ingest from practiced conversations + wrong answers, strict deduplication,
   all 4 varied modes (meaning, listening, sentence building, speaking with zero fake pronunciation score),
   real step completion, and backup/restore preservation.
2) Open Roleplay: entry point after both Deep V2 lessons & conversations, 5-8 turn online flow
   (mocked AI Tutor endpoint) producing 2-3 key mistakes in Persian pushed into SRS (deduplicated),
   zero fake pronunciation score, and smooth offline fallback opening existing offline practice.
3) Compact «صدا» button: consolidates Focus Pad, Accent, and Speed cleanly on Practice screens
   (and closes on X / backdrop / Escape), absent from Home top bar, zero 390px overflow.
4) Home layout order: «ادامه بده» hero card strictly ABOVE 7-day week strip (hero.bottom <= weekStrip.top)
   at 390x844 with zero horizontal overflow and no truncated step titles.
5) Simple Weekly Report: practice minutes, consolidated phrases, frequent mistakes + practice link,
   and calm next-week recommendation, plus backup/restore preservation.

Portable: uses _browser_helper.py, no hardcoded project or browser paths.
"""
import http.server
import json
import os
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
    # Dismiss placement modal if shown
    if page.locator("[data-act='start-zero']").count() > 0:
        page.locator("[data-act='start-zero']").click()
        page.wait_for_timeout(250)


def main():
    web_dir = resolve_web_dir()
    shots_dir = os.environ.get("LINGUA_SHOTS_DIR", "").strip()
    if shots_dir:
        Path(shots_dir).mkdir(parents=True, exist_ok=True)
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

    def maybe_shot(page, name):
        if shots_dir:
            page.screenshot(path=str(Path(shots_dir) / name), full_page=False)

    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw, headless=True)
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
            page = ctx.new_page()
            console_errs, page_errs = attach_error_collectors(page)
            page.on("dialog", lambda d: d.accept())

            # Mock Online AI Tutor endpoint for deterministic roleplay tests
            def handle_tutor(route):
                try:
                    body = json.loads(route.request.post_data or "{}")
                except Exception:
                    body = {}
                mode = body.get("mode", "")
                if mode == "roleplay-feedback":
                    payload = {
                        "reply": "Great roleplay!",
                        "mistakes": [
                            {
                                "userSentence": "I want book a room for two night.",
                                "explainFa": "بعد از want وقتی فعل می‌آید باید to بگذاریم و بعد از two اسم جمع می‌آید.",
                                "correctEn": "I want to book a room for two nights."
                            },
                            {
                                "userSentence": "Yesterday I go to the hotel early.",
                                "explainFa": "برای زمان گذشته (yesterday) باید شکل گذشتهٔ go یعنی went را به کار ببریم.",
                                "correctEn": "Yesterday I went to the hotel early."
                            },
                            {
                                "userSentence": "Can I has breakfast included?",
                                "explainFa": "بعد از فعل کمکی can همیشه شکل سادهٔ فعل (have) می‌آید.",
                                "correctEn": "Can I have breakfast included?"
                            }
                        ]
                    }
                    route.fulfill(status=200, content_type="application/json", body=json.dumps(payload))
                else:
                    turn = body.get("turn", 1)
                    payload = {
                        "reply": f"Sure! That sounds clear (turn {turn}). What else would you like to ask?",
                        "explanationFa": "پاسخ طبیعی و مودبانه بود؛ ادامه بده."
                    }
                    route.fulfill(status=200, content_type="application/json", body=json.dumps(payload))

            page.route("https://lingua-ai-tutor-io4n.netlify.app/tutor", handle_tutor)

            fresh(page, url)
            pick_profile(page, "adult")

            # ================= 4. Home Layout Order (Hero ABOVE 7-day Week Strip) =================
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(300)
            hero_box = page.locator("#hp-hero").bounding_box()
            week_box = page.locator(".mot-streak-card").bounding_box()
            check(hero_box is not None and week_box is not None, "Home renders both «ادامه بده» hero card and 7-day week strip")
            check(hero_box["y"] + hero_box["height"] <= week_box["y"] + 1,
                  f"Hero card («ادامه بده») is strictly ABOVE 7-day week strip (hero.bottom={hero_box['y']+hero_box['height']:.1f} <= week.top={week_box['y']:.1f})")
            check(page.locator("#sound-pill-btn").count() == 0, "Compact Sound pill button is absent from Home")
            check(page.locator("#app .audiobar, #app #focusbar").count() == 0, "Expanded audio/focus bars are absent from Home")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Home (390px dark) has zero horizontal overflow")
            trunc = page.evaluate("""() => Array.from(document.querySelectorAll('.hp-step-title, .hp-step-sub')).filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).length""")
            check(trunc == 0, "No Today's Plan step title/subtitle is truncated at 390px")
            maybe_shot(page, "home-390-dark.png")

            # Light mode Home screenshot
            page.evaluate("async () => { window.LinguaCore.P.settings.theme = 'light'; await window.LinguaCore.save(); window.LinguaCore.applyTheme(); window.LinguaCore.go('home'); }")
            page.wait_for_timeout(250)
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Home (390px light) has zero horizontal overflow")
            maybe_shot(page, "home-390-light.png")
            page.evaluate("async () => { window.LinguaCore.P.settings.theme = 'dark'; await window.LinguaCore.save(); window.LinguaCore.applyTheme(); }")

            # ================= 1. Smart Review: Ingestion, Deduplication, 4 Varied Modes =================
            # Open conversation aef-s-01 -> Phrases & Quiz tab -> answer 1 wrong + check
            page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-s-01', tab: 'practice' })")
            page.wait_for_timeout(300)
            check(page.locator("[data-smart-roleplay-type='dialogue'][data-smart-roleplay-id='aef-s-01']").count() == 1,
                  "Open Roleplay button appears on conversation screen (aef-s-01)")
            # Answer all quiz questions with option 0 (guaranteed at least 1 wrong or we also test explicit ingestMistake)
            q_count = page.locator("[data-aef-q]").evaluate_all("els => new Set(els.map(e => e.getAttribute('data-aef-q'))).size")
            for qi in range(q_count):
                page.locator(f"[data-aef-q='{qi}']").first.click()
                page.wait_for_timeout(60)
            page.locator("[data-aef-act='quiz-check']").click()
            page.wait_for_timeout(250)

            smart1 = page.evaluate("window.LinguaSmart.loadSmart()")
            count_after_first = len(smart1["items"])
            check(count_after_first >= 3, f"Practicing conversation auto-ingested phrases into Smart Review ({count_after_first} items)")

            # Repeat practicing the SAME conversation & roleplay finish -> MUST NOT create duplicates!
            page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-s-01', tab: 'roleplay' })")
            page.wait_for_timeout(200)
            page.evaluate("""() => {
              const d = window.LINGUA_AEF_DIALOGUES.dialogues.find(x => x.id === 'aef-s-01');
              window.LinguaSmart.ingestConversation(d);
              window.LinguaSmart.ingestMistake({ en: 'Could I have a coffee, please?', fa: 'می‌شود یک قهوه داشته باشم؟', wrong: 'I want coffee give me', source: 'dialogue', sourceId: 'aef-s-01' });
              window.LinguaSmart.ingestMistake({ en: 'Could I have a coffee, please?', fa: 'می‌شود یک قهوه داشته باشم؟', wrong: 'I want coffee give me', source: 'dialogue', sourceId: 'aef-s-01' });
            }""")
            smart2 = page.evaluate("window.LinguaSmart.loadSmart()")
            coffee_key = page.evaluate("window.LinguaSmart.normalizeKey('Could I have a coffee, please?')")
            check(len(smart2["items"]) == count_after_first + 1,
                  f"Strict deduplication: repeat conversation + repeat mistake did not duplicate ({len(smart2['items'])} == {count_after_first + 1})")
            check(smart2["items"][coffee_key]["mistakeCount"] == 2,
                  f"Repeat wrong answer incremented mistakeCount on existing item ({smart2['items'][coffee_key]['mistakeCount']} == 2)")

            # Test all 4 varied exercise modes in Smart Review + Compact Sound button
            page.evaluate("window.LinguaCore.go('review')")
            page.wait_for_timeout(250)
            check(page.locator("#sound-pill-btn").count() == 1, "Compact «صدا» button is visible on Smart Review screen")

            # Mode 1: Meaning
            page.locator("[data-sr-mode='meaning']").click()
            page.wait_for_timeout(150)
            page.locator("#sr-start-btn").click()
            page.wait_for_timeout(250)
            check(page.locator("[data-sr-active-mode='meaning']").count() == 1, "Smart Review Mode 1 (معنی / Meaning) renders")
            maybe_shot(page, "smart-review-390-dark.png")
            if page.locator("[data-sr-mcq]").count() > 0:
                page.locator("[data-sr-mcq]").first.click()
                page.wait_for_timeout(150)
            elif page.locator("[data-sr-reveal]").count() > 0:
                page.locator("[data-sr-reveal]").click()
                page.wait_for_timeout(150)
            page.locator("[data-sr-next]").first.click()
            page.wait_for_timeout(200)

            # Mode 2: Listening (text hidden initially)
            page.evaluate("() => { window.LinguaSmart.startSmartReview({ mode: 'listening' }); }")
            page.wait_for_timeout(250)
            check(page.locator("[data-sr-active-mode='listening']").count() == 1, "Smart Review Mode 2 (شنیدن / Listening) renders")
            check(page.locator("[data-listen-hidden='1']").count() == 1, "Listening mode hides English text before answering")

            # Mode 3: Sentence Building
            page.evaluate("() => { window.LinguaSmart.startSmartReview({ mode: 'build' }); }")
            page.wait_for_timeout(250)
            check(page.locator("[data-sr-active-mode='build']").count() == 1, "Smart Review Mode 3 (ساختن جمله / Sentence Building) renders")
            chips = page.locator("[data-sr-pick]").count()
            check(chips >= 2, f"Sentence Building mode shows word chips ({chips})")
            for _ in range(chips):
                page.locator("[data-sr-pick]:not([disabled])").first.click()
                page.wait_for_timeout(40)
            page.locator("[data-sr-build-check]").click()
            page.wait_for_timeout(150)
            check(page.locator("[data-sr-next]").count() >= 1, "Sentence Building checks sentence and shows feedback")

            # Mode 4: Speaking (NO fake pronunciation score!)
            page.evaluate("() => { window.LinguaSmart.startSmartReview({ mode: 'speaking' }); }")
            page.wait_for_timeout(250)
            check(page.locator("[data-sr-active-mode='speaking']").count() == 1, "Smart Review Mode 4 (گفتن / Speaking) renders")
            speak_text = page.locator("#smart-review-card").inner_text()
            check("%" not in speak_text and "٪" not in speak_text, "Speaking mode has ZERO fake pronunciation percentage/score")
            # Finish remaining cards quickly to verify real Today's Plan review completion
            page.evaluate("""() => {
              const sr = window.LinguaSmart.getReviewState();
              sr.queue = sr.queue.slice(0, 1);
              sr.i = 0;
            }""")
            page.locator("[data-sr-next='3']").click()
            page.wait_for_timeout(250)
            check(page.locator("#smart-review-done").count() == 1, "Smart Review completion card renders")
            plan_after_rev = page.evaluate("window.LinguaHomePath.loadDailyPlan()")
            check(plan_after_rev["steps"]["review"]["status"] == "done", "Completing Smart Review marks Today's Plan «مرور» step done")

            # ================= 3. Compact «صدا» Button & Sheet =================
            page.locator("#sound-pill-btn").click()
            page.wait_for_timeout(200)
            check(page.locator("#sound-sheet").is_visible(), "Clicking «صدا» opens Sound bottom sheet")
            check(page.locator("#sound-sheet [data-p3='accent']").count() == 2, "Sound sheet contains Accent selector (US/UK)")
            check(page.locator("#sound-sheet [data-p3='speed']").count() >= 3, "Sound sheet contains Speed selector")
            check(page.locator("#sound-sheet [data-p4='amb-toggle']").count() == 1, "Sound sheet contains Focus Pad toggle")
            page.locator("#sound-sheet [data-p3='accent'][data-v='uk']").click()
            page.wait_for_timeout(150)
            check(page.evaluate("window.LinguaCore.P.settings.accent") == "uk", "Accent toggle inside Sound sheet updates setting")
            page.locator("#sound-sheet [data-p3='speed'][data-v='0.85']").click()
            page.wait_for_timeout(150)
            check(abs(float(page.evaluate("+window.LinguaCore.P.settings.rate")) - 0.85) < 0.001, "Speed toggle inside Sound sheet updates rate")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Sound sheet at 390px has zero horizontal overflow")
            # Close with Escape
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            check(page.locator("#sound-sheet").count() == 0, "Sound sheet closes cleanly on Escape")

            # ================= 2. Open Roleplay (Lesson & Dialogue + 5-8 Turns Online + Offline Fallback) =================
            # Verify entry point on Deep V2 lesson (pre-a1-s1-l1)
            page.evaluate("window.LinguaCore.go('level', { level: 'pre-a1' })")
            page.wait_for_timeout(250)
            page.locator("[data-lesson='pre-a1-s1-l1']").first.click()
            page.wait_for_timeout(300)
            check(page.locator("[data-smart-roleplay-type='lesson'][data-smart-roleplay-id='pre-a1-s1-l1']").count() >= 1,
                  "Open Roleplay button appears on Deep V2 lesson screen")

            # Offline fallback when access code is missing
            page.locator("[data-smart-roleplay-type='lesson'][data-smart-roleplay-id='pre-a1-s1-l1']").first.click()
            page.wait_for_timeout(400)
            banner = page.locator("#smart-offline-fallback-banner")
            check(banner.count() == 1 and "تمرین آفلاین جایگزین باز شد" in banner.inner_text(),
                  "Without access code/internet, Open Roleplay smoothly opens offline practice with calm Persian notice")

            # Online 5-turn roleplay flow
            page.evaluate("async () => { await window.LinguaCore.kvSet('settings:online', { url: 'https://lingua-ai-tutor-io4n.netlify.app', code: 'TEST-CODE-380', quota: 300, disabled: false }); }")
            page.wait_for_timeout(150)
            page.evaluate("window.LinguaSmart.openRoleplay('dialogue', 'aef-s-01')")
            page.wait_for_timeout(300)
            check(page.locator("#smart-rp-session").count() == 1, "Online Open Roleplay session starts cleanly")

            turns = [
                "Hello, I want book a room for two night.",
                "Yesterday I go to the hotel early.",
                "Can I has breakfast included?",
                "How much is the room per night?",
                "Thank you, I will take the double room."
            ]
            for idx, msg in enumerate(turns):
                page.fill("#smart-rp-input", msg)
                page.locator("#smart-rp-send").click()
                page.wait_for_timeout(200)
            check(page.locator("#smart-rp-finish").is_visible(), "After 5 turns, «پایان و دریافت بازخورد» button is visible")
            page.locator("#smart-rp-finish").click()
            page.wait_for_timeout(300)

            fb = page.locator("#smart-rp-feedback")
            check(fb.count() == 1 and fb.is_visible(), "End-of-roleplay feedback card renders")
            m_items = page.locator("[data-rp-mistake]").count()
            check(2 <= m_items <= 3, f"Roleplay feedback shows 2–3 key mistakes ({m_items})")
            fb_text = fb.inner_text()
            check("توضیح فارسی" in fb_text and "جملهٔ درست" in fb_text, "Roleplay mistakes include Persian explanation and corrected English sentence")
            check("%" not in fb_text and "٪" not in fb_text, "Roleplay feedback has ZERO fake pronunciation score")
            maybe_shot(page, "roleplay-feedback-390-dark.png")

            # Verify roleplay mistakes were pushed into Smart Review & Speaking step marked done
            smart_rp = page.evaluate("window.LinguaSmart.loadSmart()")
            room_key = page.evaluate("window.LinguaSmart.normalizeKey('I want to book a room for two nights.')")
            check(room_key in smart_rp["items"], "Roleplay mistake was automatically added to Smart Review SRS queue")
            plan_after_rp = page.evaluate("window.LinguaHomePath.loadDailyPlan()")
            check(plan_after_rp["steps"]["speak"]["status"] == "done", "Completing Open Roleplay marks Today's Plan «حرف زدن» step done")

            # ================= 5. Simple Weekly Report + Backup/Restore =================
            # Mark one phrase consolidated (reps >= 2, interval >= 6) so Weekly Report displays all 4 sections richly
            page.evaluate("""() => {
              const d = window.LinguaSmart.loadSmart();
              const keys = Object.keys(d.items);
              if (keys.length) {
                d.items[keys[0]].reps = 3;
                d.items[keys[0]].interval = 10;
                window.LinguaSmart.saveSmart(d);
              }
            }""")
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(250)
            check(page.locator("#hp-weekly-teaser [data-go='weekly-report']").count() == 1, "Home has calm Weekly Report link below Today's Plan")
            page.locator("#hp-weekly-teaser [data-go='weekly-report']").click()
            page.wait_for_timeout(300)

            check(page.locator("#weekly-report-minutes").is_visible(), "Weekly Report shows Practice Minutes card")
            check(page.locator("#weekly-report-consolidated").is_visible(), "Weekly Report shows Consolidated Phrases card")
            check(page.locator("#weekly-report-mistakes").is_visible(), "Weekly Report shows Frequent Mistakes card")
            check(page.locator("#weekly-report-next").is_visible(), "Weekly Report shows Next-Week Recommendation card")
            check(page.locator("#wr-consolidated-count").inner_text().strip() not in ("0", "۰"), "Weekly Report counts consolidated phrases")
            check(page.locator("#wr-mistakes-count").inner_text().strip() not in ("0", "۰"), "Weekly Report lists frequent mistakes")
            check(len(page.locator("#wr-recommendation").inner_text().strip()) > 15, "Weekly Report shows calm next-week recommendation")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Weekly Report (390px) has zero horizontal overflow")
            maybe_shot(page, "weekly-report-390-dark.png")

            # Backup & Restore preserves lingua_smart_v1 and EXCLUDES AI Tutor access code
            page.evaluate("window.LinguaCore.go('settings')")
            page.wait_for_timeout(250)
            with page.expect_download() as dl_info:
                page.locator("[data-act='backup']").click()
            bk_path = dl_info.value.path()
            bk = json.loads(Path(bk_path).read_text(encoding="utf-8"))
            check("lingua_smart_v1:adult" in (bk.get("smart") or {}), "Backup exports lingua_smart_v1 data")
            check("code" not in ((bk.get("settings") or {}).get("online") or {}), "Backup EXCLUDES AI Tutor access code")

            # Wipe and restore backup
            page.evaluate("() => { localStorage.removeItem('lingua_smart_v1:adult'); }")
            check(page.evaluate("localStorage.getItem('lingua_smart_v1:adult')") is None, "Cleared lingua_smart_v1 before restore")
            page.set_input_files("#restore-file", bk_path)
            page.wait_for_timeout(400)
            restored = page.evaluate("window.LinguaSmart.loadSmart('adult')")
            check(room_key in restored["items"], "Restore recovers Smart Review items & Weekly Report data")

            sw_path = web_dir / "sw.js"
            if sw_path.is_file():
                sw_txt = sw_path.read_text(encoding="utf-8")
                import re as _re380
                _m380 = _re380.search(r'const CACHE = "lingua-ai-pwa-([0-9.]+)";', sw_txt)
                check(bool(_m380 and tuple(int(x) for x in _m380.group(1).split('.')) >= (3, 8, 0)), f"Service worker CACHE is >= 3.8.0 (got {_m380.group(1) if _m380 else None})")
                check("/lingua/smart_upgrade.js" in sw_txt, "Service worker SHELL includes /lingua/smart_upgrade.js")
            check(len(console_errs) == 0 and len(page_errs) == 0, f"Zero console/page errors ({console_errs}, {page_errs})")

            ctx.close()
            browser.close()
    finally:
        srv.shutdown()

    print(f"\nSUMMARY: {passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
