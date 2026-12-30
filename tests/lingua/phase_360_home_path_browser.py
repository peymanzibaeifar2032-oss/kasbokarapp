#!/usr/bin/env python3
"""
Stage 1 (v3.6.0) Browser Test Suite: Clean Home, 20-min Resumable Daily Plan,
Pre-A1..C2 Visual Roadmap, Can-Do Capabilities, Practice Hub, Backup Compatibility,
and Mobile (390x844) Dark/Light Layout & Screenshots.

Portable: uses _browser_helper.py, no hardcoded project or browser paths.
Serves ../web by default (or public/lingua in kasbokarapp); override with LINGUA_WEB_DIR.
Optional: --shots <dir> to save 390x844 mobile screenshots.
"""
import argparse
import http.server
import json
import os
import sys
import tempfile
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
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/"


def enter_profile(page, profile_id="adult"):
    if page.locator(f"[data-profile='{profile_id}']").count() > 0:
        page.locator(f"[data-profile='{profile_id}']").click()
        page.wait_for_timeout(250)
    if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
        page.locator("#placement-modal [data-act='start-zero']").click()
        page.wait_for_timeout(250)



def take_clean_shot(page, path):
    page.evaluate("""() => {
      const t = document.getElementById('toast');
      if (t) { t.classList.remove('on'); t.style.display = 'none'; }
      const nav = document.querySelector('nav.nav');
      if (nav) { nav.dataset.origPos = nav.style.position || ''; nav.style.position = 'static'; nav.style.marginTop = '12px'; }
    }""")
    page.wait_for_timeout(80)
    page.screenshot(path=str(path), full_page=True)
    page.evaluate("""() => {
      const t = document.getElementById('toast');
      if (t) { t.style.display = ''; }
      const nav = document.querySelector('nav.nav');
      if (nav) { nav.style.position = nav.dataset.origPos || ''; nav.style.marginTop = ''; }
    }""")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--shots", default="", help="Optional directory to save 390x844 mobile screenshots")
    args = ap.parse_args()
    shots_dir = Path(args.shots).resolve() if args.shots else None
    if shots_dir:
        shots_dir.mkdir(parents=True, exist_ok=True)

    web_dir = resolve_web_dir()
    srv, url = start_server(web_dir)
    passed = 0
    failed = 0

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
            ctx = browser.new_context(
                viewport={"width": 390, "height": 844},
                accept_downloads=True,
                locale="fa-IR",
            )
            page = ctx.new_page()
            console_errors, external_errors = attach_error_collectors(page)
            page.on("dialog", lambda d: d.accept())

            page.goto(url, wait_until="networkidle")
            enter_profile(page, "adult")

            # ---- 1. Clean Home with ONE primary CTA «ادامه بده» ----
            pri_btns = page.locator(".btn.pri")
            check(pri_btns.count() == 1, f"Home has exactly 1 primary button (.btn.pri) (got {pri_btns.count()})")
            cta = page.locator("#hp-continue-btn")
            check(cta.is_visible() and "ادامه بده" in cta.inner_text(), "Primary CTA «ادامه بده» is visible on Home")
            check(page.locator("#wc-launch").count() == 0 and page.locator("#p4-home").count() == 0 and page.locator("#aef-home-card").count() == 0,
                  "Old cluttered Home wall cards are NOT on Home")

            # Check RTL and zero horizontal overflow on Home dark mode
            overflow_dark = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            check(overflow_dark, "Home (dark, 390x844) has zero horizontal overflow")
            check(page.evaluate("document.documentElement.dir === 'rtl'"), "Document is RTL")

            # ---- 2. Today's 20-min Plan (4 steps) + Mid-way Resume across Reload ----
            check(page.locator("#hp-daily-plan").is_visible(), "«برنامهٔ امروز» card is visible on Home")
            check(page.locator("[data-hp-step]").count() == 4, "Daily plan has all 4 steps (review, lesson, listen, speak)")
            plan_txt = page.locator("#hp-daily-plan").inner_text()
            for kw in ("مرور", "درس", "شنیدن", "حرف زدن", "۲۰ دقیقه"):
                check(kw in plan_txt, f"Daily plan mentions «{kw}»")

            # Brand-new user capability empty state + upcoming capability
            cap_txt = page.locator("#hp-cando-card").inner_text()
            check("توانایی‌های تو" in cap_txt and "۰ از" in cap_txt and "توانایی بعدی" in cap_txt,
                  "New user sees encouraging empty state + upcoming capability on Home")

            # Start step 'lesson' -> marks in_progress
            page.locator("[data-hp-step='lesson']").click()
            page.wait_for_timeout(300)
            saved_plan = page.evaluate("JSON.parse(localStorage.getItem('lingua_daily_plan_v1:adult') || 'null')")
            check(bool(saved_plan and saved_plan.get("activeStep") == "lesson" and saved_plan["steps"]["lesson"]["status"] == "in_progress"),
                  "Starting lesson step saves in_progress & activeStep='lesson' in localStorage")

            # Reload browser completely -> mid-way state persists & «ادامه بده» resumes lesson!
            page.reload(wait_until="networkidle")
            enter_profile(page, "adult")
            cta_sub = page.locator("#hp-cta-sub").inner_text()
            check("نیمه‌کاره" in cta_sub and "درس" in cta_sub, f"After reload, «ادامه بده» points to mid-way lesson ({cta_sub})")
            check(page.locator("[data-hp-row='lesson'].is-prog").count() == 1, "Lesson row is highlighted as in_progress after reload")

            # Clicking «ادامه بده» actually resumes the lesson
            page.locator("#hp-continue-btn").click()
            page.wait_for_timeout(300)
            cur_view = page.evaluate("window.LinguaCore.view.name")
            check(cur_view in ("lesson", "master-lesson", "quiz", "exam", "level"), f"«ادامه بده» resumed lesson view (got {cur_view})")

            # Return Home and mark lesson done -> progress updates & CTA advances to next pending step
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(200)
            # 3.7.1: the manual ✓ button is gone; the lesson step completes only through real completion
            page.evaluate("window.LinguaHomePath.onActivity('lesson')")
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(200)
            check(page.locator("[data-hp-row='lesson'].is-done").count() == 1, "Marking lesson done updates row to is-done")
            plan_txt_after = page.locator("#hp-daily-plan").inner_text()
            check("۱ از ۴ قدم" in plan_txt_after, "Daily plan progress updates to ۱ از ۴ قدم")
            next_cta = page.locator("#hp-continue-btn").get_attribute("data-hp-continue")
            check(next_cta == "review", f"CTA advances to next pending step 'review' (got {next_cta})")

            # ---- 3. Capability Unlock («حالا می‌توانی اتاق هتل رزرو کنی») ----
            page.evaluate("""() => {
              const p = window.LinguaCore.P;
              p.lessons['pre-a1-s1-l3'] = { done: true, at: Date.now(), score: 100 };
              p.lessons['a1-s3-l3'] = { done: true, at: Date.now(), score: 100 };
              window.LinguaCore.save();
              window.LinguaCore.go('home');
            }""")
            page.wait_for_timeout(250)
            cap_txt2 = page.locator("#hp-cando-card").inner_text()
            check("۲ از" in cap_txt2, f"Unlocked capabilities count updates to 2 ({cap_txt2[:80]})")

            # Screenshot 1: Home (dark mode, 390x844) with real progress + 1 step done + unlocked capability
            if shots_dir:
                take_clean_shot(page, shots_dir / "home-dark.png")

            # ---- 4. Light Mode on Home + Screenshot 2 ----
            page.evaluate("""async () => {
              window.LinguaCore.P.settings.theme = 'light';
              await window.LinguaCore.save();
              window.LinguaCore.applyTheme();
              window.LinguaCore.go('home');
            }""")
            page.wait_for_timeout(250)
            check(page.evaluate("document.documentElement.getAttribute('data-theme') === 'light'"), "Light theme applied cleanly")
            overflow_light = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            check(overflow_light, "Home (light, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "home-light.png")

            # Switch back to dark mode for Path & Practice screenshots
            page.evaluate("""async () => {
              window.LinguaCore.P.settings.theme = 'dark';
              await window.LinguaCore.save();
              window.LinguaCore.applyTheme();
            }""")
            page.wait_for_timeout(150)

            # ---- 5. Visual Learning Path Map (Pre-A1 -> C2) + Capabilities ----
            page.locator("nav.nav [data-go='path']").click()
            page.wait_for_timeout(250)
            nodes = page.locator("[data-hp-level-node]")
            check(nodes.count() == 7, f"Roadmap shows all 7 CEFR levels Pre-A1..C2 (got {nodes.count()})")
            check(page.locator(".hp-node-current").count() == 1, "Exactly 1 current position node highlighted on roadmap")
            path_txt = page.inner_text("body")
            for kw in ("Pre-A1", "A1", "A2", "B1", "B2", "C1", "پیشرفته C2", "جایگاه فعلی تو",
                       "حالا می‌توانی اتاق هتل رزرو کنی", "حالا می‌توانی در رستوران غذا سفارش بدهی"):
                check(kw in path_txt, f"Path screen shows «{kw}»")
            overflow_path = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            check(overflow_path, "Path (dark, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "path-dark.png")

            # Clicking an unlocked level opens its lessons screen
            page.locator("[data-level='pre-a1']").click()
            page.wait_for_timeout(250)
            check(page.evaluate("window.LinguaCore.view.name === 'level' && window.LinguaCore.view.level === 'pre-a1'"),
                  "Clicking Pre-A1 node on roadmap opens Pre-A1 level lessons")

            # ---- 6. Practice Hub («تمرین») — Zero Features Removed ----
            page.locator("nav.nav [data-go='practice']").click()
            page.wait_for_timeout(250)
            required_routes = [
                "aef", "listen", "dialogues", "pronlab", "tutor",
                "review", "vocab", "mistakes", "errors", "reading",
                "writing", "idioms", "videos", "placement", "dashboard",
                "progress", "missions", "cando", "plan", "rewards", "focus", "parent"
            ]
            missing = [r for r in required_routes if page.locator(f"[data-go='{r}']").count() == 0]
            check(len(missing) == 0, f"Practice hub exposes ALL existing features for adult (missing: {missing})")
            overflow_prac = page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
            check(overflow_prac, "Practice hub (dark, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "practice-dark.png")

            # ---- 7. Per-Profile Separation (teen vs adult) ----
            page.locator(".top [data-go='profiles']").click()
            page.wait_for_timeout(200)
            enter_profile(page, "teen")
            teen_plan = page.evaluate("window.LinguaHomePath.loadDailyPlan()")
            check(teen_plan["steps"]["lesson"]["status"] == "pending",
                  "Teen profile has independent daily plan (not affected by adult's completed lesson)")
            page.locator("nav.nav [data-go='practice']").click()
            page.wait_for_timeout(200)
            check(page.locator("[data-go='teen']").count() == 1, "Practice hub shows teen section for teen profile")

            # ---- 8. Backup Export/Restore Preserves dailyPlan + Old Backup Compatibility ----
            page.locator("nav.nav [data-go='settings']").click()
            page.wait_for_timeout(200)
            with page.expect_download() as dl_info:
                page.locator("[data-act='backup']").click()
            bk_path = Path(dl_info.value.path())
            bk = json.loads(bk_path.read_text(encoding="utf-8"))
            check("dailyPlan" in bk and "lingua_daily_plan_v1:adult" in bk["dailyPlan"],
                  "Backup export includes lingua_daily_plan_v1:adult")

            # Wipe dailyPlan in localStorage, restore new backup -> dailyPlan comes back
            page.evaluate("localStorage.removeItem('lingua_daily_plan_v1:adult')")
            page.locator("#restore-file").set_input_files(str(bk_path))
            page.wait_for_function("document.querySelector('[data-profile=adult]') !== null", timeout=5000)
            restored = page.evaluate("JSON.parse(localStorage.getItem('lingua_daily_plan_v1:adult') || 'null')")
            check(bool(restored and restored["steps"]["lesson"]["status"] == "done"),
                  "Restoring v3.6.0 backup restores adult dailyPlan state")

            # Old v3.5.x backup (WITHOUT dailyPlan field) restores cleanly without error
            old_bk = dict(bk)
            old_bk.pop("dailyPlan", None)
            with tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8") as tf:
                json.dump(old_bk, tf)
                old_bk_path = tf.name
            try:
                enter_profile(page, "adult")
                page.locator("nav.nav [data-go='settings']").click()
                page.wait_for_timeout(200)
                page.locator("#restore-file").set_input_files(old_bk_path)
                page.wait_for_function("document.querySelector('[data-profile=adult]') !== null", timeout=5000)
                check(True, "Old backup without dailyPlan field restores cleanly without error")
            finally:
                try:
                    os.unlink(old_bk_path)
                except OSError:
                    pass

            check(len(console_errors) == 0, f"Zero app console/page errors (got {console_errors})")
            browser.close()
    finally:
        srv.shutdown()

    print(f"\nSUMMARY: {passed} passed, {failed} failed")
    sys.exit(0 if failed == 0 else 1)


if __name__ == "__main__":
    main()
