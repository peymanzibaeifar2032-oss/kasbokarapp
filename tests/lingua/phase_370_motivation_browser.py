#!/usr/bin/env python3
"""
v3.7.0 Motivation System Browser Test Suite:
1) Before & After Listening Self-Assessment (blind mode + improvement delta)
2) End-of-Day Calm Celebration (once/day, sound & vibration toggles in overlay + Settings)
3) Skill-Unlocked Offline SVG City Map (14 places Pre-A1..C2)
4) 14-Chapter Graded Serial Story (2 per CEFR level, toggleable Persian, TTS, quiz)
5) Strictly On-Device Monthly Voice Recording (IndexedDB only, compare, delete, fallback)
6) Daily Streak with 2 Automatic Guilt-Free Rest Days per Week
7) Backup/Restore compatibility (v3.7.0 + legacy v3.6.0/v3.5.3) & 390x844 Dark/Light RTL

Portable: uses _browser_helper.py, zero hardcoded project or browser paths.
"""
import argparse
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
      if (t) { t.classList.remove('show'); t.style.display = 'none'; }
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


def run_native_browser_checks(pw, web_dir, check):
    """Use Chromium's real MediaRecorder and a synthetic microphone, never a real user's audio."""
    from _browser_helper import find_chrome, lingua_handler

    base_handler = lingua_handler(web_dir)

    class PolicyHandler(base_handler):
        def end_headers(self):
            self.send_header("Permissions-Policy", "camera=(), microphone=(), payment=(), geolocation=(self)")
            super().end_headers()

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), PolicyHandler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/lingua/"
    browser = None
    try:
        kw = {"headless": True, "args": ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"]}
        exe = find_chrome()
        if exe:
            kw["executable_path"] = exe
        browser = pw.chromium.launch(**kw)
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, locale="fa-IR")
        ctx.grant_permissions(["microphone"], origin=url.rsplit("/lingua/", 1)[0])
        page = ctx.new_page()
        errors = []
        uploads = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: uploads.append((r.method, r.url)) if r.method not in ("GET", "HEAD") else None)
        page.goto(url, wait_until="networkidle")
        if (web_dir / "sw.js").exists():
            page.evaluate("navigator.serviceWorker.ready.then(() => true)")
            # First visit: the newly installed worker controls subsequent navigations.
            page.reload(wait_until="networkidle")
        pwa = (web_dir / "sw.js").exists()
        enter_profile(page, "adult")
        if pwa:
            allowed = page.evaluate("() => (document.permissionsPolicy || document.featurePolicy).allowsFeature('microphone')")
            check(allowed, "PWA enables microphone requests only after its own service worker loads the page")

        # Measure conversation coverage using the actual rendered screens.
        page.evaluate("window.LinguaCore.go('dialogues')")
        ids = page.evaluate("() => window.LINGUA_DIALOGUES.map(d => d.id)")
        missing = []
        for i, did in enumerate(ids):
            mode = "study" if i % 2 == 0 else "role"
            page.evaluate("window.LinguaCore.go('dialogues')")
            btn = page.locator(f'[data-deep="dlg-{mode}"][data-id="{did}"]')
            btn.evaluate("(el) => el.click()")
            page.wait_for_timeout(30)
            if page.locator(f'[data-mot-extra="dlg:{did}"]').count() != 1:
                missing.append(did)
        check(len(ids) > 0 and not missing, f"All {len(ids)} roleplay conversations offer Before/After (missing: {missing})")

        page.evaluate("window.LinguaCore.go('dialogues')")
        page.locator(f'[data-deep="dlg-study"][data-id="{ids[0]}"]').evaluate("(el) => el.click()")
        extra = page.locator(f'[data-mot-extra="dlg:{ids[0]}"]')
        extra.locator("summary").click()
        extra.locator('[data-mot-ba="before"][data-mot-val="2"]').click()
        extra.locator('[data-mot-ba="after"][data-mot-val="4"]').click()
        saved = page.evaluate("(id) => window.LinguaMotivation.getBeforeAfter('dlg:' + id)", ids[0])
        check(saved and saved.get("beforePct") == 40 and saved.get("afterPct") == 80,
              "Roleplay conversation saves its own Before/After ratings")
        check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
              "Additional conversation assessment fits a 390px mobile screen")

        lesson_ids = page.evaluate("async () => { if (window.LinguaDataLoader) await window.LinguaDataLoader.ensureAll(); return Object.keys(window.LinguaMasterDebug.lessons); }")
        missing_lessons = page.evaluate("""async () => {
          const M=window.LinguaMasterDebug, missing=[];
          for (const lid of Object.keys(M.lessons)) {
            M.openAt(lid,5,0);
            await new Promise(r=>setTimeout(r,0));
            if (!document.querySelector('[data-mot-extra="lesson:'+lid+':dialogue"]')) missing.push(lid);
          }
          return missing;
        }""")
        check(len(lesson_ids) >= 114 and not missing_lessons,
              f"All {len(lesson_ids)} deep lesson conversations offer Before/After (missing: {missing_lessons[:8]})")

        classic = page.evaluate("""async () => {
          const K = window.LinguaCore;
          for (const L of K.LEVELS) for (const stage of L.stages) for (const ls of stage.lessons) {
            if (!(ls.steps || []).some(st => st.k === 'dialogue')) continue;
            K.startLesson('pre-a1-s1-l1');
            await K.go('lesson');
            const S=K.S;
            S.f={lesson:ls,level:L,si:L.stages.indexOf(stage),li:stage.lessons.indexOf(ls)};
            S.steps=ls.steps.slice();
            S.i=S.steps.findIndex(st=>st.k==='dialogue');
            await K.route();
            await new Promise(r=>setTimeout(r,20));
            return !!document.querySelector('[data-mot-extra="lesson:'+ls.id+':step:'+S.i+'"]');
          }
          return false;
        }""")
        check(classic, "Original lesson conversation offers Before/After")

        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(100)
        check(page.locator('.player + [data-mot-extra]').count() == 1, "Listen-only podcast offers Before/After for its current conversation")

        page.evaluate("window.LinguaCore.go('aef-dialogue', {id:'aef-s-01'})")
        page.locator('[data-aef-tab="roleplay"]').click()
        page.wait_for_timeout(80)
        check(page.locator('[data-mot-extra="aef-s-01"]').count() == 1, "Companion roleplay tab offers the same conversation's Before/After")

        if pwa:
            page.evaluate("""() => {
              const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
              window.__tracks = [];
              navigator.mediaDevices.getUserMedia = async (c) => {
                const s = await orig(c);
                window.__tracks.push(...s.getTracks());
                return s;
              };
              window.LinguaCore.go('voice-journal');
            }""")
            page.locator('[data-mot-act="vj-start"]').click()
            page.wait_for_selector('[data-mot-act="vj-stop"]')
            page.wait_for_timeout(1200)
            page.locator('[data-mot-act="vj-stop"]').click()
            page.wait_for_function("async () => (await window.LinguaMotivation.vjList('adult')).length === 1", timeout=10000)
            info = page.evaluate("""async () => {
              const r = (await window.LinguaMotivation.vjList('adult'))[0];
              const ctx = new AudioContext();
              const audio = await ctx.decodeAudioData(await r.blob.arrayBuffer());
              await ctx.close();
              return {size:r.blob.size, duration:audio.duration, ended:window.__tracks.every(t => t.readyState === 'ended')};
            }""")
            check(info["size"] > 0 and info["duration"] > 0 and info["ended"],
                  f"Real MediaRecorder saves decodable audio locally and releases microphone ({info})")
            page.locator('[data-mot-act="vj-start"]').click()
            page.wait_for_selector('[data-mot-act="vj-stop"]')
            page.wait_for_timeout(800)
            page.evaluate("window.LinguaCore.go('home')")
            page.wait_for_function("async () => (await window.LinguaMotivation.vjList('adult')).length === 2", timeout=10000)
            check(page.evaluate("window.__tracks.every(t => t.readyState === 'ended')"),
                  "Leaving the voice journal saves the recording and releases the microphone")
            check(page.evaluate("async () => (await window.LinguaMotivation.vjList('teen')).length === 0"),
                  "Real voice recordings remain separate between profiles")
            page.reload(wait_until="networkidle")
            enter_profile(page, "adult")
            check(page.evaluate("async () => (await window.LinguaMotivation.vjList('adult')).length === 2"),
                  "Real voice recordings persist after reloading")
            ctx.set_offline(True)
            page.reload(wait_until="load")
            enter_profile(page, "adult")
            page.evaluate("window.LinguaCore.go('voice-journal')")
            page.wait_for_selector("#mot-vj-recorder")
            check(page.locator('[data-vj-row]').count() == 2, "Voice journal and its recordings work offline")
            ctx.set_offline(False)
        else:
            # Android assets: verify through a context without injecting the restrictive header.
            unrestricted = http.server.ThreadingHTTPServer(("127.0.0.1", 0), base_handler)
            threading.Thread(target=unrestricted.serve_forever, daemon=True).start()
            try:
                u = f"http://127.0.0.1:{unrestricted.server_address[1]}/index.html"
                c2 = browser.new_context(viewport={"width":390,"height":844})
                pg = c2.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("request", lambda r: uploads.append((r.method,r.url)) if r.method not in ("GET","HEAD") else None)
                pg.goto(u, wait_until="networkidle")
                enter_profile(pg,"adult")
                pg.evaluate("window.LinguaCore.go('voice-journal')")
                pg.locator('[data-mot-act="vj-start"]').click()
                pg.wait_for_selector('[data-mot-act="vj-stop"]')
                pg.wait_for_timeout(1200)
                pg.locator('[data-mot-act="vj-stop"]').click()
                pg.wait_for_function("async () => (await window.LinguaMotivation.vjList('adult')).length === 1", timeout=10000)
                ok = pg.evaluate("""async () => {
                  const r=(await window.LinguaMotivation.vjList('adult'))[0];
                  const c=new AudioContext();
                  try { const a=await c.decodeAudioData(await r.blob.arrayBuffer()); return r.blob.size>0 && a.duration>0; }
                  finally { await c.close(); }
                }""")
                check(ok,"Real MediaRecorder saves decodable audio locally in the Android web bundle")
                pg.locator('[data-mot-act="vj-start"]').click()
                pg.wait_for_selector('[data-mot-act="vj-stop"]')
                pg.wait_for_timeout(800)
                pg.evaluate("window.LinguaMotivationLeave()")
                pg.wait_for_function("async () => (await window.LinguaMotivation.vjList('adult')).length === 2", timeout=10000)
                check(True,"Android pause hook saves an active monthly recording")
                check(pg.evaluate("async () => (await window.LinguaMotivation.vjList('teen')).length === 0"),
                      "Real voice recordings remain separate between profiles")
                c2.close()
            finally:
                unrestricted.shutdown()
        check(not uploads, f"Monthly voice recordings and assessments send no upload requests ({len(uploads)})")
        check(not errors, f"No page errors in additional conversation and recording checks ({errors})")
    finally:
        if browser:
            browser.close()
        srv.shutdown()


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

            # Track vibrate calls and mock MediaRecorder cleanly
            page.add_init_script("""(function() {
              window.__vibCalls = [];
              Object.defineProperty(navigator, 'vibrate', {
                value: function(pat) { window.__vibCalls.push(pat); return true; },
                configurable: true
              });

              window.__mockMicDeny = false;
              Object.defineProperty(navigator, 'mediaDevices', {
                value: {
                  getUserMedia: async function() {
                    if (window.__mockMicDeny) throw new Error("Permission denied");
                    return { getTracks: () => [{ stop: () => {} }] };
                  }
                },
                configurable: true
              });
              window.MediaRecorder = class MockMediaRecorder {
                constructor(stream) {
                  this.stream = stream;
                  this.state = "inactive";
                  this.mimeType = "audio/webm";
                  this.ondataavailable = null;
                  this.onstop = null;
                }
                start() {
                  this.state = "recording";
                  setTimeout(() => {
                    if (this.ondataavailable) {
                      this.ondataavailable({ data: new Blob([new Uint8Array([82,73,70,70,0,0,0,0])], { type: "audio/webm" }) });
                    }
                  }, 30);
                }
                stop() {
                  this.state = "inactive";
                  setTimeout(() => { if (this.onstop) this.onstop(); }, 30);
                }
              };
            })();""")

            page.goto(url, wait_until="networkidle")
            enter_profile(page, "adult")

            # ---- 0. Home remains clean (1 .btn.pri) + 7-day calm streak strip ----
            check(page.locator(".btn.pri").count() == 1, f"Home keeps exactly 1 .btn.pri (got {page.locator('.btn.pri').count()})")
            check(page.locator("#mot-streak-strip").is_visible(), "Calm 7-day streak strip is visible on Home")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Home (dark, 390x844) has zero horizontal overflow")

            # ---- 6. Streak with 2 automatic rest days per week ----
            streak_res = page.evaluate("""() => {
              const M = window.LinguaMotivation;
              const now = new Date(2026, 11, 31); // Thu Dec 31, 2026 (same Sat..Fri week: Dec 26..Dec 31)
              const k = (d) => window.LinguaCore.todayKey(d);
              const day = (off) => { const x = new Date(now); x.setDate(x.getDate() - off); return k(x); };

              // Scenario A: active today(0), missed 1 & 2 (2 rest days in same week), active 3,4,5 -> streak = 4
              const actA = {};
              actA[day(0)] = 1; actA[day(3)] = 1; actA[day(4)] = 1; actA[day(5)] = 1;
              const resA = M.computeStreakWithRest(actA, {}, now);

              // Scenario B: active 5 days ago (Sat Dec 26), missed 3+ days in the same week (Wed, Tue, Mon) -> streak = 0, returningWarmly = true
              const actB = {};
              actB[day(5)] = 1;
              const resB = M.computeStreakWithRest(actB, {}, now);

              return { resA, resB };
            }""")
            check(streak_res["resA"]["streak"] == 4, f"2 rest days preserve streak (expected 4, got {streak_res['resA']['streak']})")
            check(streak_res["resB"]["streak"] == 0 and streak_res["resB"]["returningWarmly"] is True,
                  "Missing >2 days resets streak calmly with returningWarmly=True")

            # ---- 2. End-of-Day Celebration + Sound/Vibration Toggles ----
            page.evaluate("window.__vibCalls = []")
            for sid in ("review", "lesson", "listen", "speak"):
                # 3.7.1: no manual ✓ button; steps complete only through real practice completion
                page.evaluate(f"window.LinguaHomePath.onActivity('{sid}')")
                page.evaluate("window.LinguaCore.go('home')")
                page.wait_for_timeout(120)

            check(page.locator("#mot-celebrate").is_visible(), "Completing all 4 Daily Plan steps triggers end-of-day celebration")
            vib_count_1 = page.evaluate("window.__vibCalls.length")
            check(vib_count_1 >= 1, f"Vibration fired when celebrationVibration=true (calls={vib_count_1})")

            # Toggle sound & vibration OFF right on the celebration card
            page.locator("#mot-celebrate [data-mot-pref='celebrationSound']").uncheck()
            page.locator("#mot-celebrate [data-mot-pref='celebrationVibration']").uncheck()
            page.wait_for_timeout(150)
            page.locator("[data-mot-act='close-celebrate']").click()
            page.wait_for_timeout(120)
            check(page.locator("#mot-celebrate").count() == 0, "Celebration card dismisses cleanly")

            # Verify once-per-day guard
            again = page.evaluate("window.LinguaMotivation.maybeCelebrateDay(window.LinguaHomePath.loadDailyPlan())")
            check(again is False, "End-of-day celebration fires at most once per day per profile")

            # Verify preferences reflect in Settings and suppress vibration when OFF
            page.locator("[data-go='settings']").first.click()
            page.wait_for_timeout(250)
            check(page.locator("#mot-pref-sound").is_checked() is False, "Settings reflects celebrationSound=false")
            check(page.locator("#mot-pref-vib").is_checked() is False, "Settings reflects celebrationVibration=false")
            page.evaluate("window.__vibCalls = []; window.LinguaMotivation.showDayCelebration(['✓ مرور']);")
            page.wait_for_timeout(100)
            check(page.evaluate("window.__vibCalls.length === 0"), "Vibration does NOT fire when celebrationVibration=false")
            page.locator("[data-mot-act='close-celebrate']").click()
            page.wait_for_timeout(100)

            # ---- 1. Before & After Listening Self-Assessment ----
            page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-s-01' })")
            page.wait_for_timeout(300)
            check(page.locator("#mot-before-after").is_visible(), "Before & After Listening panel renders in dialogue view")

            # Toggle blind mode («گوش دادن بدون متن»)
            page.locator("[data-aef-act='toggle-blind']").first.click()
            page.wait_for_timeout(200)
            check(page.locator("#aef-blind-box").is_visible() and page.locator(".aef-turns").count() == 0,
                  "Blind mode hides dialogue script for first listen")

            # Rate Before = 40% (val=2)
            page.locator("[data-mot-ba='before'][data-mot-val='2']").click()
            page.wait_for_timeout(150)

            # Show script again & rate After = 80% (val=4)
            page.locator("[data-aef-act='toggle-blind']").first.click()
            page.wait_for_timeout(200)
            check(page.locator(".aef-turns").is_visible(), "Script reappears when blind mode toggled off")
            page.locator("[data-mot-ba='after'][data-mot-val='4']").click()
            page.wait_for_timeout(200)

            diff_txt = page.locator("#mot-ba-diff").inner_text()
            check("۴۰٪" in diff_txt and "۸۰٪" in diff_txt and "+۴۰٪" in diff_txt,
                  f"Before/After shows concrete improvement delta ({diff_txt})")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  "Dialogue Before/After (dark, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "before-after-dark.png")

            # ---- 3. Offline SVG City Map (14 places Pre-A1..C2) ----
            page.locator("[data-go='practice']").first.click()
            page.wait_for_timeout(250)
            check(page.locator("#mot-practice-section").is_visible(), "Motivation section is visible in Practice hub")
            page.locator("#mot-practice-section [data-go='city-map']").click()
            page.wait_for_timeout(300)

            check(page.locator("#mot-city-svg").is_visible(), "Offline inline SVG City Map renders")
            node_count = page.locator("[data-mot-place]").count()
            check(node_count == 14, f"City Map has all 14 locations spanning Pre-A1..C2 (got {node_count})")

            # Unlock City Hotel by completing real lesson pre-a1-s1-l3 + Morning Cafe via pre-a1-s3-l3
            page.evaluate("""async () => {
              window.LinguaCore.P.lessons['pre-a1-s1-l1'] = true;
              window.LinguaCore.P.lessons['pre-a1-s1-l3'] = true;
              window.LinguaCore.P.lessons['pre-a1-s3-l3'] = true;
              await window.LinguaCore.save();
              window.LinguaMotivation.renderCityMap();
            }""")
            page.wait_for_timeout(250)
            open_nodes = page.locator(".mot-map-node.is-open").count()
            check(open_nodes == 3, f"Completing 3 real lessons unlocks 3 mapped city places (got {open_nodes})")
            page.locator("[data-mot-place='hotel']").click()
            page.wait_for_timeout(150)
            det_txt = page.locator("#mot-city-detail").inner_text()
            check("هتل شهر" in det_txt and "باز شده" in det_txt, "Clicking unlocked hotel shows capability & unlocked badge")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  "City Map (dark, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "city-map-dark.png")

            # ---- 4. 14-Chapter Graded Serial Story ----
            page.locator("[data-go='practice']").first.click()
            page.wait_for_timeout(200)
            page.locator("#mot-practice-section [data-go='serial-story']").click()
            page.wait_for_timeout(250)
            check(page.locator("[data-mot-open-ch]").count() == 14, "Serial story hub lists all 14 chapters (Pre-A1..C2)")

            # Filter by B1 -> 2 chapters
            page.locator("[data-mot-sfilter='b1']").click()
            page.wait_for_timeout(150)
            check(page.locator("[data-mot-open-ch]").count() == 2, "Filtering serial story by B1 shows exactly 2 chapters")
            page.locator("[data-mot-sfilter='all']").click()
            page.wait_for_timeout(150)

            # Open Chapter 1, toggle Persian, answer quiz, mark done
            page.locator("[data-mot-open-ch='st-01']").click()
            page.wait_for_timeout(250)
            check(page.locator("#mot-story-reader").is_visible(), "Chapter 1 reader opens cleanly")
            page.locator("[data-mot-act='story-toggle-fa']").click()
            page.wait_for_timeout(120)
            check(page.locator(".mot-story-fa").count() == 0, "Toggle hides Persian translation in story chapter")
            page.locator("[data-mot-act='story-toggle-fa']").click()
            page.wait_for_timeout(120)
            check(page.locator(".mot-story-fa").count() >= 2, "Toggle restores Persian translation")

            page.locator("[data-mot-sq='0'][data-mot-so='1']").click()
            page.wait_for_timeout(120)
            page.locator("[data-mot-sq='1'][data-mot-so='0']").click()
            page.wait_for_timeout(120)
            page.locator("[data-mot-act='story-complete']").click()
            page.wait_for_timeout(200)
            check("فصل تکمیل شده" in page.locator("#app").inner_text(), "Story chapter marks as completed")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  "Serial Story (dark, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "story-dark.png")

            # ---- 5. Strictly On-Device Monthly Voice Recording (IndexedDB only) ----
            page.locator("[data-go='practice']").first.click()
            page.wait_for_timeout(200)
            page.locator("#mot-practice-section [data-go='voice-journal']").click()
            page.wait_for_timeout(250)
            priv_txt = page.locator("#mot-vj-privacy").inner_text()
            check("فقط روی حافظه‌ی همین دستگاه" in priv_txt and "هرگز به اینترنت یا سرور ارسال نمی‌شود" in priv_txt,
                  "Privacy banner states audio stays strictly on-device")

            # Seed an earlier month in IndexedDB so we can verify side-by-side comparison too
            page.evaluate("""async () => {
              await window.LinguaMotivation.vjAdd({
                id: "adult:2026-11:1763000000000",
                profileId: "adult",
                month: "2026-11",
                createdAt: 1763000000000,
                durationSec: 42,
                mimeType: "audio/webm",
                levelId: "pre-a1",
                levelCode: "Pre-A1",
                promptFa: "در ۳۰ تا ۶۰ ثانیه خودت و شهرت را معرفی کن.",
                promptEn: "Introduce yourself and your city.",
                blob: new Blob([new Uint8Array([82,73,70,70,0,0,0,0])], { type: "audio/webm" })
              });
            }""")

            # Record a new monthly audio via mocked MediaRecorder
            page.locator("[data-mot-act='vj-start']").click()
            page.wait_for_timeout(200)
            check(page.locator("#mot-vj-elapsed").is_visible(), "Recording live indicator & elapsed timer visible")
            page.locator("[data-mot-act='vj-stop']").click()
            page.wait_for_timeout(350)

            check(page.locator("[data-vj-row]").count() == 2, f"2 recordings stored locally in IndexedDB (got {page.locator('[data-vj-row]').count()})")
            check(page.locator("#mot-vj-compare").is_visible(), "Comparison card («مقایسهٔ صدای ماه‌های قبل و الان») renders for >=2 recordings")
            ls_has_audio = page.evaluate("""() => {
              for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                const v = localStorage.getItem(k) || "";
                if (v.includes("audio/webm") || k.includes("voice_journal")) return true;
              }
              return false;
            }""")
            check(ls_has_audio is False, "Voice blobs are NEVER stored in localStorage")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  "Voice Journal (dark, 390x844) has zero horizontal overflow")
            if shots_dir:
                take_clean_shot(page, shots_dir / "voice-journal-dark.png")

            # Delete one recording
            page.locator("[data-mot-vj-del]").first.click()
            page.wait_for_timeout(250)
            check(page.locator("[data-vj-row]").count() == 1, "Deleting a voice recording removes it from IndexedDB")

            # Mic permission denied graceful fallback
            page.evaluate("window.__mockMicDeny = true")
            page.locator("[data-mot-act='vj-start']").click()
            page.wait_for_timeout(250)
            check(page.locator("#mot-vj-err").is_visible(), "Graceful Persian fallback appears when mic permission is denied")

            # ---- 7. Light Mode RTL check ----
            page.locator("[data-go='settings']").first.click()
            page.wait_for_timeout(200)
            page.select_option("#theme", "light")
            page.wait_for_timeout(150)
            page.locator("[data-go='home']").first.click()
            page.wait_for_timeout(250)
            check(page.evaluate("document.documentElement.getAttribute('data-theme') === 'light'"), "Light mode activates cleanly")
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"),
                  "Home (light, 390x844) has zero horizontal overflow")

            # ---- 8. Backup Export & Restore (v3.7.0 + legacy v3.6.0 compatibility) ----
            page.locator("[data-go='settings']").first.click()
            page.wait_for_timeout(200)
            with page.expect_download() as dl_info:
                page.locator("[data-act='backup']").click()
            dl = dl_info.value
            bk_path = dl.path()
            bk_data = json.loads(Path(bk_path).read_text(encoding="utf-8"))
            check("motivation" in bk_data and "lingua_motivation_v1:adult" in bk_data["motivation"],
                  "v3.7.0 backup includes motivation data (beforeAfter, storyDone, prefs)")
            mot_bk = bk_data["motivation"]["lingua_motivation_v1:adult"]
            check(mot_bk["beforeAfter"]["aef-s-01"]["afterPct"] == 80 and "st-01" in mot_bk["storyDone"],
                  "Backup preserves before/after ratings and completed story chapters")
            check("audio/webm" not in json.dumps(bk_data), "Backup NEVER exports on-device monthly voice recordings")

            # Clear motivation localStorage and restore backup
            page.evaluate("localStorage.removeItem('lingua_motivation_v1:adult')")
            page.locator("#restore-file").set_input_files(bk_path)
            page.wait_for_function("() => !!localStorage.getItem('lingua_motivation_v1:adult')", timeout=4000)
            restored = page.evaluate("JSON.parse(localStorage.getItem('lingua_motivation_v1:adult') || 'null')")
            check(bool(restored and restored["beforeAfter"]["aef-s-01"]["afterPct"] == 80 and "st-01" in restored["storyDone"]),
                  "Restore brings back v3.7.0 motivation data cleanly")

            # Test legacy v3.6.0 backup (no motivation key) restores with zero errors
            enter_profile(page, "adult")
            page.locator("[data-go='settings']").first.click()
            page.wait_for_timeout(200)
            legacy = dict(bk_data)
            legacy.pop("motivation", None)
            leg_file = Path(bk_path).parent / "legacy_360_backup.json"
            leg_file.write_text(json.dumps(legacy), encoding="utf-8")
            page.locator("#restore-file").set_input_files(str(leg_file))
            page.wait_for_timeout(400)
            check(len(console_errors) == 0, f"Zero console/page errors across entire v3.7.0 test (got {len(console_errors)}: {console_errors})")

            browser.close()
            run_native_browser_checks(pw, web_dir, check)
    finally:
        srv.shutdown()

    print(f"\nSUMMARY: {passed}/{passed + failed} passed, {failed} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
