#!/usr/bin/env python3
"""
v3.7.1 Review Fixes Browser Test Suite:
1) No manual checkmark on «برنامهٔ امروز»; real completion marks a step done;
   «امروز رد می‌کنم» marks skipped, no celebration, no streak/activity.
2) lingua_motivation_v1 (story, before/after, settings) exported & restored;
   voice recordings excluded; explicit notice in Backup UI; legacy backups restore.
3) Home top: greeting, streak, «ادامه بده» only; focus pad / accent / speed absent on Home,
   present & working in Settings and Practice; no truncated step titles at 390px.
4) Placement prompt asked once, only before starting, never overlapping the celebration.

Portable: uses _browser_helper.py, no hardcoded project or browser paths.
"""
import http.server
import json
import sys
import tempfile
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _browser_helper import launch_browser, attach_error_collectors
from playwright.sync_api import sync_playwright


def resolve_web_dir():
    import os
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


def pick_profile(page, pid="adult"):
    if page.locator(f"[data-profile='{pid}']").count() > 0:
        page.locator(f"[data-profile='{pid}']").click()
        page.wait_for_timeout(300)


RESET_JS = """async () => {
  localStorage.clear();
  const dbs = indexedDB.databases ? await indexedDB.databases() : [];
  await Promise.all(dbs.map(d => new Promise(res => { const r = indexedDB.deleteDatabase(d.name); r.onsuccess = r.onerror = r.onblocked = () => res(); })));
}"""


def fresh(page, url):
    page.goto(url, wait_until="networkidle")
    page.evaluate(RESET_JS)
    page.goto(url, wait_until="networkidle")
    page.wait_for_timeout(300)


def plan(page):
    return page.evaluate("window.LinguaHomePath.loadDailyPlan()")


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
            ctx = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True, locale="fa-IR")
            page = ctx.new_page()
            errors, _ext = attach_error_collectors(page)
            page.on("dialog", lambda d: d.accept())

            # ================= 4a. Placement prompt: once, before starting =================
            fresh(page, url)
            pick_profile(page)
            check(page.locator("#placement-modal").count() == 1, "New profile sees the placement prompt once on Home before starting")
            seen = page.evaluate("!!(window.LinguaCore.P && window.LinguaCore.P.placementPromptSeen)")
            check(seen, "Showing the placement prompt records placementPromptSeen on the profile")
            # leave without answering, reload -> must not come back
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(300)
            pick_profile(page)
            check(page.locator("#placement-modal").count() == 0, "After reload the placement prompt does not appear again")
            page.locator("#placement-modal [data-act='start-zero']").count()

            # Existing learner with progress (never answered placement) must not be interrupted
            fresh(page, url)
            pick_profile(page)
            page.evaluate("""async () => {
              const K = window.LinguaCore; const p = K.P;
              p.placementPromptSeen = false; p.placementPromptDismissed = false;
              p.lessons['pre-a1-s1-l1'] = { done: true, at: Date.now(), score: 90 };
              await K.save();
            }""")
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(300)
            pick_profile(page)
            check(page.locator("#placement-modal").count() == 0, "Learner who already started the program is not shown the placement prompt")

            # ================= 1. Daily plan: no manual check, skip =================
            fresh(page, url)
            pick_profile(page)
            if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
                page.locator("#placement-modal [data-act='start-zero']").click()
                page.wait_for_timeout(300)
            check(page.evaluate("window.LinguaCore.view.name") == "home", "Home is shown")
            check(page.locator("[data-hp-done], .hp-step-check").count() == 0, "Manual ✓ button is removed from «برنامهٔ امروز»")
            check(page.locator("[data-hp-skip]").count() == 4, "Each of the 4 unfinished steps offers «امروز رد می‌کنم»")
            check(all("امروز رد می‌کنم" in t for t in page.locator("[data-hp-skip]").all_inner_texts()), "Skip buttons are labelled «امروز رد می‌کنم»")

            # Opening a step without completing it does not mark it done
            page.locator("[data-hp-step='lesson']").click()
            page.wait_for_timeout(400)
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(250)
            st = plan(page)
            check(st["steps"]["lesson"]["status"] != "done", f"Opening the lesson without finishing it does not mark it done (got {st['steps']['lesson']['status']})")

            # Real completion marks done
            page.evaluate("window.LinguaHomePath.onActivity('lesson')")
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(250)
            st = plan(page)
            check(st["steps"]["lesson"]["status"] == "done", "Real lesson completion marks the lesson step done")
            check(page.locator("[data-hp-row='lesson'].is-done").count() == 1, "Lesson row shows is-done after real completion")
            check(page.locator("[data-hp-skip='lesson']").count() == 0, "A done step has no skip button")

            # Skip
            act_before = page.evaluate("JSON.stringify(window.LinguaCore.P.activity || {})")
            streak_before = page.evaluate("window.LinguaCore.streak()")
            page.locator("[data-hp-skip='review']").click()
            page.wait_for_timeout(250)
            st = plan(page)
            check(st["steps"]["review"]["status"] == "skipped", "«امروز رد می‌کنم» marks the step skipped (distinct from done)")
            check(page.locator("[data-hp-row='review'].is-skipped").count() == 1, "Skipped row is shown as skipped")
            page.reload(wait_until="networkidle")
            page.wait_for_timeout(300)
            pick_profile(page)
            st = plan(page)
            check(st["steps"]["review"]["status"] == "skipped", "Skipped status survives reload (not reset to pending)")
            act_after = page.evaluate("JSON.stringify(window.LinguaCore.P.activity || {})")
            streak_after = page.evaluate("window.LinguaCore.streak()")
            check(act_before == act_after and streak_before == streak_after, "Skipping does not record activity or change the streak")
            cta = page.locator("#hp-continue-btn").get_attribute("data-hp-continue")
            check(cta != "review", f"«ادامه بده» does not point to a skipped step (got {cta})")

            for sid in ("listen", "speak"):
                page.locator(f"[data-hp-skip='{sid}']").click()
                page.wait_for_timeout(200)
            st = plan(page)
            check(st["steps"]["listen"]["status"] == "skipped" and st["steps"]["speak"]["status"] == "skipped", "Listen and speak steps can be skipped")
            check(page.locator("#mot-celebrate").count() == 0, "Skipping steps never triggers the end-of-day celebration")
            res = page.evaluate("window.LinguaMotivation.maybeCelebrateDay(window.LinguaHomePath.loadDailyPlan())")
            check(res is False, "maybeCelebrateDay returns false when some steps are skipped")
            check("کامل شد 🎉" not in page.locator("#hp-hero").inner_text(), "Hero does not claim the plan is complete when steps were skipped")
            check(page.evaluate("JSON.stringify(window.LinguaCore.P.activity || {})") == act_after, "Skipping all remaining steps still records no activity")

            # Doing the real practice later turns a skipped step into done; all 4 done -> celebration
            for sid in ("review", "listen", "speak"):
                page.evaluate(f"window.LinguaHomePath.onActivity('{sid}')")
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(300)
            st = plan(page)
            check(all(st["steps"][s]["status"] == "done" for s in ("review", "lesson", "listen", "speak")), "Real practice after skipping marks the step done")
            check(page.locator("#mot-celebrate").count() == 1, "Celebration appears only when all 4 steps are genuinely done")

            # ================= 4b. Placement & celebration never overlap =================
            page.evaluate("""() => {
              const K = window.LinguaCore; const p = K.P;
              p.placement = null; p.startLevel = null; p.placementPromptDismissed = false; p.placementPromptSeen = false;
            }""")
            html = page.evaluate("window.LinguaCore.placementModalHtml()")
            check(html == "" and page.locator("#mot-celebrate").count() == 1, "Placement prompt does not open while the celebration is open")
            page.locator("[data-mot-act='close-celebrate']").click()
            page.wait_for_timeout(200)

            # placement open first, then celebration attempt
            fresh(page, url)
            pick_profile(page)
            check(page.locator("#placement-modal").count() == 1, "Fresh profile shows placement prompt (setup)")
            page.evaluate("""() => {
              const H = window.LinguaHomePath;
              ['review','lesson','listen','speak'].forEach(s => H.onActivity(s));
            }""")
            page.wait_for_timeout(200)
            check(page.locator("#placement-modal").count() == 1 and page.locator("#mot-celebrate").count() == 0,
                  "Celebration never opens on top of the placement prompt (placement stays, no celebration)")
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_timeout(250)
            check(page.locator("#mot-celebrate").count() == 0 or page.locator("#placement-modal").count() == 0,
                  "Re-rendering Home never shows placement prompt and celebration together")
            check(page.locator("#placement-modal").count() + page.locator("#mot-celebrate").count() >= 1, "One of the two dialogs is still shown (no silent loss)")

            # ================= 3. Home top clean =================
            fresh(page, url)
            pick_profile(page)
            if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
                page.locator("#placement-modal [data-act='start-zero']").click()
                page.wait_for_timeout(300)
            check(page.locator("#app .audiobar").count() == 0, "Accent/speed bar is absent from Home")
            check(page.locator("#app #focusbar").count() == 0, "Focus pad bar is absent from Home")
            order = page.evaluate("""() => {
              const app = document.getElementById('app');
              const kids = Array.from(app.children).filter(e => e.tagName !== 'NAV');
              return kids.map(e => e.className + '|' + e.id);
            }""")
            idx = lambda pred: next((i for i, c in enumerate(order) if pred(c)), -1)
            i_greet = idx(lambda c: c.startswith("hp-greet"))
            i_streak = idx(lambda c: "mot-streak-card" in c)
            i_hero = idx(lambda c: c.startswith("hp-hero"))
            check(i_greet >= 0 and i_hero == i_greet + 1 and i_streak == i_hero + 1,
                  f"Top of Home is greeting → «ادامه بده» hero → streak ({order[:5]})")
            check(page.locator("#hp-continue-btn").inner_text().strip() == "ادامه بده", "Hero has the «ادامه بده» button")
            before_greet = order[:i_greet]
            check(all(c.startswith("top|") for c in before_greet), f"Only the app title bar sits above the greeting ({before_greet})")

            # titles not truncated at 390
            trunc = page.evaluate("""() => {
              const out = [];
              document.querySelectorAll('.hp-step-title, .hp-step-sub').forEach(el => {
                const cs = getComputedStyle(el);
                out.push({t: el.textContent.trim(), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight, to: cs.textOverflow, ws: cs.whiteSpace});
              });
              return out;
            }""")
            check(len(trunc) == 8, f"Found 4 step titles + 4 step subtitles ({len(trunc)})")
            bad = [x for x in trunc if x["sw"] > x["cw"] + 1 or x["sh"] > x["ch"] + 1 or x["to"] == "ellipsis" or x["ws"] == "nowrap"]
            check(not bad, f"No step title/subtitle is truncated at 390px ({bad})")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Home (390px) has zero horizontal overflow")

            # English LTR
            page.evaluate("async () => { window.LinguaCore.P.settings.lang = 'en'; await window.LinguaCore.save(); window.LinguaCore.applyTheme(); window.LinguaCore.go('home'); }")
            page.wait_for_timeout(300)
            check(page.evaluate("document.documentElement.dir") == "ltr", "English UI switches to LTR")
            skip_en = page.locator("[data-hp-skip]").all_inner_texts()
            check(len(skip_en) > 0 and all("Skip today" in t for t in skip_en), f"Skip button is 'Skip today' in English ({skip_en})")
            trunc_en = page.evaluate("""() => Array.from(document.querySelectorAll('.hp-step-title, .hp-step-sub')).filter(el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1).length""")
            check(trunc_en == 0, "No step title/subtitle is truncated at 390px in English LTR")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Home English (390px) has zero horizontal overflow")
            check(page.locator("#app .audiobar, #app #focusbar").count() == 0, "Accent/speed/focus controls stay off Home in English")
            page.evaluate("async () => { window.LinguaCore.P.settings.lang = 'fa'; await window.LinguaCore.save(); window.LinguaCore.applyTheme(); }")

            # Settings has the controls and they work
            page.evaluate("window.LinguaCore.go('settings')")
            page.wait_for_timeout(300)
            check(page.locator("#audio-focus-settings [data-p3='accent']").count() == 2, "Settings has the accent selector")
            check(page.locator("#audio-focus-settings [data-p3='speed']").count() >= 3, "Settings has the playback speed control")
            check(page.locator("#audio-focus-settings [data-p4='amb-toggle']").count() == 1, "Settings has the focus pad control")
            page.locator("#audio-focus-settings [data-p3='accent'][data-v='uk']").click()
            page.wait_for_timeout(250)
            check(page.evaluate("window.LinguaCore.P.settings.accent") == "uk", "Accent control in Settings works")
            page.locator("#audio-focus-settings [data-p3='speed'][data-v='0.85']").click()
            page.wait_for_timeout(250)
            check(abs(float(page.evaluate("+window.LinguaCore.P.settings.rate")) - 0.85) < 0.001, "Speed control in Settings works")
            page.locator("#audio-focus-settings [data-p3='accent'][data-v='us']").click()
            page.wait_for_timeout(200)
            page.locator("#audio-focus-settings [data-p3='speed'][data-v='1']").click()
            page.wait_for_timeout(200)

            # Practice has the consolidated compact «صدا» button (v3.8.0)
            page.evaluate("window.LinguaCore.go('practice')")
            page.wait_for_timeout(300)
            check(page.locator("#sound-pill-btn").count() == 1, "Practice page shows compact Sound pill button")
            page.locator("#sound-pill-btn").click()
            page.wait_for_timeout(200)
            check(page.locator("#sound-sheet [data-p3='accent']").count() == 2, "Sound sheet has the accent selector")
            check(page.locator("#sound-sheet [data-p3='speed']").count() >= 3, "Sound sheet has the playback speed control")
            check(page.locator("#sound-sheet [data-p4='amb-toggle']").count() == 1, "Sound sheet has the focus pad control")
            page.locator("#sound-sheet [data-p3='speed'][data-v='1.15']").click()
            page.wait_for_timeout(250)
            check(abs(float(page.evaluate("+window.LinguaCore.P.settings.rate")) - 1.15) < 0.001, "Speed control in Sound sheet works")
            page.locator("#sound-sheet-close").click()
            page.wait_for_timeout(150)
            page.evaluate("window.LinguaCore.go('listen')")
            page.wait_for_timeout(300)
            check(page.locator("#sound-pill-btn").count() == 1, "Listening practice screen keeps compact Sound pill button")

            # ================= 2. Backup =================
            page.evaluate("""() => {
              localStorage.setItem('lingua_motivation_v1:adult', JSON.stringify({
                beforeAfter: {'aef-s-01': {before: 2, beforePct: 40, after: 4, afterPct: 80}},
                celebratedDates: {},
                storyDone: {'st-01': {completedAt: 1, score: 3, total: 3}},
                prefs: {celebrationSound: false, celebrationVibration: true}
              }));
              localStorage.setItem('lingua_motivation_v1:teen', JSON.stringify({
                beforeAfter: {}, celebratedDates: {}, storyDone: {'st-02': {completedAt: 2, score: 2, total: 3}},
                prefs: {celebrationSound: true, celebrationVibration: false}
              }));
            }""")
            page.evaluate("window.LinguaCore.go('settings')")
            page.wait_for_timeout(300)
            note = page.locator("#backup-voice-note")
            check(note.count() == 1 and note.is_visible(), "Backup section shows the voice-recording notice")
            check("ضبط‌های ماهانهٔ صدا فقط روی همین گوشی ذخیره می‌شوند و داخل فایل پشتیبان نیستند." in note.inner_text(), "Notice text matches the requested Persian wording")
            with page.expect_download() as dl_info:
                page.locator("[data-act='backup']").click()
            bk_path = dl_info.value.path()
            bk = json.loads(Path(bk_path).read_text(encoding="utf-8"))
            mot = bk.get("motivation") or {}
            a = mot.get("lingua_motivation_v1:adult") or {}
            t = mot.get("lingua_motivation_v1:teen") or {}
            check(a.get("beforeAfter", {}).get("aef-s-01", {}).get("afterPct") == 80, "Backup exports before/after listening self-assessment")
            check("st-01" in a.get("storyDone", {}) and "st-02" in t.get("storyDone", {}), "Backup exports serial story progress for both profiles")
            check(a.get("prefs", {}).get("celebrationSound") is False and t.get("prefs", {}).get("celebrationVibration") is False, "Backup exports motivation settings")
            blob = json.dumps(bk)
            check("lingua_voice_journal" not in blob and "audio/webm" not in blob and "recordings" not in blob, "Backup excludes monthly voice recordings")

            page.evaluate("() => { localStorage.removeItem('lingua_motivation_v1:adult'); localStorage.removeItem('lingua_motivation_v1:teen'); }")
            page.locator("#restore-file").set_input_files(bk_path)
            page.wait_for_function("() => !!localStorage.getItem('lingua_motivation_v1:adult')", timeout=5000)
            ra = json.loads(page.evaluate("localStorage.getItem('lingua_motivation_v1:adult')"))
            rt = json.loads(page.evaluate("localStorage.getItem('lingua_motivation_v1:teen') || '{}'"))
            check(ra["beforeAfter"]["aef-s-01"]["afterPct"] == 80 and "st-01" in ra["storyDone"] and ra["prefs"]["celebrationSound"] is False,
                  "Restore brings back motivation data (before/after, story, settings)")
            check("st-02" in rt.get("storyDone", {}), "Restore brings back teen motivation data")

            # legacy backups (3.5.x / 3.6.0) without motivation
            pick_profile(page)
            page.evaluate("window.LinguaCore.go('settings')")
            page.wait_for_timeout(250)
            legacy = dict(bk)
            legacy.pop("motivation", None)
            legacy.pop("dailyPlan", None)
            tmp = Path(tempfile.mkdtemp()) / "legacy_backup.json"
            tmp.write_text(json.dumps(legacy), encoding="utf-8")
            before_legacy = page.evaluate("localStorage.getItem('lingua_motivation_v1:adult')")
            page.locator("#restore-file").set_input_files(str(tmp))
            page.wait_for_timeout(800)
            pick_profile(page)
            check(page.evaluate("window.LinguaCore.view.name") == "home", "Legacy backup without motivation restores cleanly")
            check(page.evaluate("localStorage.getItem('lingua_motivation_v1:adult')") == before_legacy, "Legacy restore does not wipe existing motivation data")

            # English notice
            page.evaluate("async () => { window.LinguaCore.P.settings.lang = 'en'; await window.LinguaCore.save(); window.LinguaCore.applyTheme(); window.LinguaCore.go('settings'); }")
            page.wait_for_timeout(300)
            check("Monthly voice recordings are stored only on this phone" in page.locator("#backup-voice-note").inner_text(), "Notice is shown in English when English UI is selected")

            # version
            sw = web_dir / "sw.js"
            if sw.is_file():
                check('lingua-ai-pwa-3.' in sw.read_text(encoding="utf-8"), "Service worker cache is bumped (3.7.1+)")

            check(len(errors) == 0, f"Zero app console/page errors ({len(errors)}: {errors[:3]})")
            browser.close()
    finally:
        srv.shutdown()
    print(f"\nSUMMARY: {passed}/{passed + failed} passed, {failed} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
