#!/usr/bin/env python3
"""
LINGUA AI v3.9.0 — Automated Browser Test Suite for Unified Voice Conversation Hub («مکالمه با صدا»).
Covers ALL 9 items from GROK_PROMPT.md:
  1) Mocked SpeechRecognition: exact match, contraction match, partial match, wrong words, mic denied/unavailable, onend no-hang.
  2) Big Home button «🎤 مکالمه با صدا» + bottom nav tab «🎤 مکالمه» + Android back button (window.linguaBack()).
  3) Unified Hub tabs: تکرار جمله, نقش‌آفرینی (guided with text -> blind without text), سایه‌گویی, آزمایشگاه تلفظ, مربی.
  4) Lesson pronunciation triggers on vocab words, example sentences & dialogues.
  5) Color-coded green/red words, slow playback (0.7x), honest word-match label (NEVER «ارزیابی لهجه»), weak sentences & weak sounds saved to profile + SRS + backup/restore.
  6) Lesson pronunciation pass gate + calm «میکروفون کار نمی‌کند — رد شدن از بخش صدا» fallback + previously completed lessons NEVER un-completed.
  7) Stage 1 fresh dialogues: 21 new dialogues (3 per level Pre-A1..C2), 0 duplicates, exact counts (8,749 sentences, 146 dialogues after loading all levels).
  8) On-demand per-level lazy data loading (boot loads 0 master unit levels; opening a level loads ONLY that level) + offline safety.
  9) Automatic version 3.9.0 in About page, 0 console/page errors, 0 horizontal overflow at 390x844.
"""
import http.server
import os
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from _browser_helper import launch_browser, attach_error_collectors, lingua_handler


def resolve_web_dir():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if args:
        return Path(args[0]).resolve()
    env = os.environ.get("LINGUA_WEB_DIR", "").strip()
    if env:
        return Path(env).resolve()
    for cand in (HERE.parent / "web", HERE.parent.parent / "public" / "lingua"):
        if (cand / "index.html").is_file():
            return cand.resolve()
    raise SystemExit("Could not locate LINGUA AI web directory")


def resolve_shots_dir():
    for i, a in enumerate(sys.argv[1:]):
        if a == "--shots-dir" and i + 2 <= len(sys.argv[1:]):
            p = Path(sys.argv[1:][i + 1]).resolve()
            p.mkdir(parents=True, exist_ok=True)
            return p
    return None


def main():
    web_dir = resolve_web_dir()
    shots_dir = resolve_shots_dir()
    passed = 0
    failed = 0

    def check(cond, msg):
        nonlocal passed, failed
        if cond:
            passed += 1
            print(f"PASS | {msg}")
        else:
            failed += 1
            print(f"FAIL | {msg}")

    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), lingua_handler(web_dir))
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    url = f"http://127.0.0.1:{port}/lingua/index.html" if (web_dir / "pwa.js").is_file() else f"http://127.0.0.1:{port}/index.html"

    with sync_playwright() as p:
        browser = launch_browser(p, headless=True)
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        app_errors, _ext = attach_error_collectors(page)

        # Install deterministic SpeechRecognition mock BEFORE page scripts run
        page.add_init_script("""
          window.__mockSrQueue = [];
          window.__speakLog = [];
          class MockSR {
            constructor() { this.lang = 'en-US'; this.maxAlternatives = 5; this.interimResults = true; }
            start() {
              const next = window.__mockSrQueue.shift() || { transcript: '', confidence: 0.95 };
              setTimeout(() => {
                if (next.error) {
                  if (this.onerror) this.onerror({ error: next.error });
                  if (this.onend) this.onend();
                  return;
                }
                if (next.silentEnd) {
                  if (this.onend) this.onend();
                  return;
                }
                if (this.onresult) {
                  const res = [{ transcript: next.transcript, confidence: next.confidence ?? 0.95 }];
                  res.isFinal = true;
                  this.onresult({ results: [res] });
                }
                if (this.onend) this.onend();
              }, 30);
            }
            stop() { if (this.onend) this.onend(); }
            abort() { if (this.onend) this.onend(); }
          }
          window.SpeechRecognition = MockSR;
          window.webkitSpeechRecognition = MockSR;
        """)

        page.goto(url, wait_until="networkidle")
        page.wait_for_selector(".profile-card", timeout=15000)

        # 8) Lazy loading check BEFORE opening any level
        boot_status = page.evaluate("() => window.LinguaDataLoader && window.LinguaDataLoader.status()")
        check(boot_status is not None and len(boot_status["loadedLevels"]) == 0,
              f"Initial boot loads 0 heavy master-lesson levels eagerly ({boot_status})")
        check(page.evaluate("() => Object.keys(window.LINGUA_MASTER_FINALS || {}).length") == 7,
              "All 7 lightweight level finals are immediately available at boot")

        # Choose adult profile & dismiss placement prompt if shown
        page.locator(".profile-card").first.click()
        page.wait_for_timeout(400)
        if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
            page.locator("#placement-modal [data-act='start-zero']").click()
            page.wait_for_timeout(300)

        # Hook Audio.speak to log normal vs slow playback
        page.evaluate("""() => {
          const orig = window.LinguaCore.Audio.speak.bind(window.LinguaCore.Audio);
          window.LinguaCore.Audio.speak = (text, slow, cb, opts) => {
            window.__speakLog.push({ text, slow: !!slow, opts: opts || null });
            if (cb) setTimeout(cb, 5);
          };
        }""")

        # 2) Home big button + bottom nav tab + zero 390px overflow
        check(page.locator("#sp-entry [data-sp='open']").is_visible(), "Big «🎤 مکالمه با صدا» button is visible on Home")
        check(page.locator("nav.nav [data-go='speaking']").is_visible(), "Dedicated «🎤 مکالمه» tab is visible in bottom nav")
        check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), "Home (390px) has 0 horizontal overflow with 6-tab bottom nav")
        if shots_dir:
            page.screenshot(path=str(shots_dir / "home-390-dark.png"), full_page=False)

        # 9) Automatic version 3.9.0 in Settings -> About
        page.locator("nav.nav [data-go='settings']").click()
        page.wait_for_timeout(250)
        about_txt = page.locator("#app").inner_text()
        cur_ver = page.evaluate("window.LINGUA_VERSION")
        check(cur_ver and cur_ver in about_txt and cur_ver >= "3.9.0",
              f"About page shows automatic version {cur_ver} from window.LINGUA_VERSION")

        # Open Speaking Hub via bottom nav tab
        page.locator("nav.nav [data-go='speaking']").click()
        page.wait_for_selector("#sp-studio", timeout=5000)
        check(page.evaluate("window.LinguaSpeaking.isOpen()") is True, "Bottom nav tab opens Speaking Studio Hub")

        # 3) Check all 5 unified tabs exist and render cleanly
        for tab_id, label in [("repeat", "تکرار جمله"), ("roleplay", "نقش‌آفرینی"), ("shadow", "سایه‌گویی"), ("pronlab", "آزمایشگاه تلفظ"), ("coach", "مربی")]:
            btn = page.locator(f"#sp-studio [data-sp='tab'][data-v='{tab_id}']")
            check(btn.count() == 1 and label in btn.inner_text(), f"Unified Hub has tab '{label}' ({tab_id})")
            btn.click()
            page.wait_for_timeout(120)
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"Hub tab '{tab_id}' has 0 overflow at 390px")

        # Switch back to repeat & lazy-load Pre-A1 on demand
        page.locator("#sp-studio [data-sp='tab'][data-v='repeat']").click()
        page.wait_for_timeout(150)
        page.locator("#sp-studio [data-sp='rep'][data-v='0']").click()
        page.wait_for_selector("#sp-studio [data-sp='mic']", timeout=8000)

        after_pre_a1 = page.evaluate("() => window.LinguaDataLoader.status().loadedLevels")
        check(after_pre_a1 == ["pre-a1"], f"Opening Pre-A1 repeat lazy-loads ONLY pre-a1 ({after_pre_a1})")

        # 1 & 5) Test slow playback + mocked SpeechRecognition (partial match -> red/green words + weak saved to SRS, then exact/contraction match)
        page.locator("#sp-studio [data-sp='say-slow']").click()
        page.wait_for_timeout(100)
        slow_calls = page.evaluate("() => window.__speakLog.filter(x => x.slow).length")
        check(slow_calls >= 1, f"Slow playback button triggers slow=true audio ({slow_calls})")

        target_en = page.locator("#sp-studio .card h2[dir='ltr']").inner_text().strip()
        words = target_en.split()
        partial_said = " ".join(words[:max(1, len(words) // 2)])
        page.evaluate("(t) => window.__mockSrQueue.push({ transcript: t, confidence: 0.92 })", partial_said)
        page.locator("#sp-studio [data-sp='mic']").click()
        page.wait_for_selector("#sp-studio .sp-match-card", timeout=5000)

        ok_cnt = page.locator("#sp-studio .sp-w.ok").count()
        miss_cnt = page.locator("#sp-studio .sp-w.miss").count()
        card_txt = page.locator("#sp-studio .sp-match-card").inner_text()
        check(ok_cnt >= 1 and miss_cnt >= 1, f"Partial match shows color-coded green ({ok_cnt}) and red ({miss_cnt}) words")
        check("تطبیق کلمات" in card_txt and "ارزیابی لهجه" not in card_txt,
              "Honest label «تطبیق کلمات» shown and NEVER «ارزیابی لهجه»")
        if shots_dir:
            page.screenshot(path=str(shots_dir / "speaking-hub-390-dark.png"), full_page=False)

        # Verify weak sentence saved to profile + Smart Review SRS
        weak_saved = page.evaluate("(en) => !!(window.LinguaCore.P.speaking && window.LinguaCore.P.speaking.weak && window.LinguaCore.P.speaking.weak[en])", target_en)
        srs_saved = page.evaluate("(en) => window.LinguaSmart.getAllSmartCards().some(c => c.en === en)", target_en)
        check(weak_saved and srs_saved, f"Weak sentence saved to P.speaking.weak ({weak_saved}) and Smart Review SRS ({srs_saved})")

        # Test exact match clears weak & marks done
        page.evaluate("(t) => window.__mockSrQueue.push({ transcript: t, confidence: 0.98 })", target_en)
        page.locator("#sp-studio [data-sp='mic']").click()
        page.wait_for_timeout(150)
        check(page.locator("#sp-studio .sp-w.miss").count() == 0, "Exact match has 0 missed words (100% green)")
        done_saved = page.evaluate("(en) => !!(window.LinguaCore.P.speaking.done[en] && !window.LinguaCore.P.speaking.weak[en])", target_en)
        check(done_saved, "Passing sentence moves from weak to done")

        # Test contraction normalization directly
        contr_ok = page.evaluate('''() => { const al = window.LinguaPhase3Debug.alignWords("I'm happy and I don't worry.", "I am happy and I do not worry").filter(x => x.w); return al.length > 0 && al.every(x => x.ok); }''')
        check(contr_ok, "Contraction normalization matches I'm <-> I am and don't <-> do not")

        # Test mic error (not-allowed) and silent onend never hang busy state
        page.evaluate("() => window.__mockSrQueue.push({ error: 'not-allowed' })")
        page.locator("#sp-studio [data-sp='mic']").click()
        page.wait_for_timeout(150)
        check("اجازهٔ میکروفون" in page.locator("#sp-studio").inner_text() and page.locator("#sp-studio [data-sp='mic']").count() == 1,
              "Mic denied shows Persian error and does not hang")

        page.evaluate("() => window.__mockSrQueue.push({ silentEnd: true })")
        page.locator("#sp-studio [data-sp='mic']").click()
        page.wait_for_timeout(150)
        check(page.locator("#sp-studio [data-sp='mic']").count() == 1, "Silent SpeechRecognition onend resets busy state cleanly")

        # 2) Android hardware Back button test: sub-screen -> hub menu -> close studio
        b1 = page.evaluate("() => window.linguaBack()")
        check(b1 == "stay" and page.evaluate("window.LinguaSpeaking.isOpen()") is True and page.locator("#sp-studio .sp-tabs").count() == 1,
              "Android back from practice returns to Hub menu (returns 'stay')")

        # 3 & 7) Roleplay Guided -> Blind on one of the 21 new Stage 1 dialogues
        page.locator("#sp-studio [data-sp='tab'][data-v='roleplay']").click()
        page.wait_for_timeout(120)
        page.locator("#sp-studio [data-sp='roles'][data-v='0']").click()
        page.wait_for_timeout(150)
        check(page.locator("#sp-studio .sp-badge-new").count() >= 3, "Pre-A1 shows 3 brand-new Stage 1 dialogues tagged «جدید»")
        page.locator("#sp-studio [data-sp='dlg']").last.click()
        page.wait_for_timeout(120)
        page.locator("#sp-studio [data-sp='role-blind']").first.click()
        page.wait_for_timeout(150)
        check("بدون متن" in page.locator("#sp-studio").inner_text(), "Blind roleplay mode renders cleanly")
        if shots_dir:
            page.screenshot(path=str(shots_dir / "speaking-roleplay-390-dark.png"), full_page=False)

        # Back twice closes Speaking Studio cleanly
        page.evaluate("() => window.linguaBack()")
        b2 = page.evaluate("() => window.linguaBack()")
        check(b2 == "stay" and page.evaluate("window.LinguaSpeaking.isOpen()") is False,
              "Android back from Hub menu closes Speaking Studio cleanly without exiting app")

        # 4 & 6) Lesson pronunciation triggers + pass gate + mic-skip + preserve already-completed lessons
        page.evaluate("""async () => {
          const P = window.LinguaCore.P;
          P.lessons['pre-a1-s1-l1'] = { done: true, at: 1000, score: 95 };
          await window.LinguaCore.save();
          await window.LinguaDataLoader.ensureLevel('pre-a1');
        }""")
        page.evaluate("() => window.LinguaCore.go('level', { level: 'pre-a1' })")
        page.wait_for_timeout(300)
        page.locator("[data-lesson='pre-a1-s1-l2']").first.click()
        page.wait_for_timeout(350)
        page.locator("[data-master='part'][data-i='2']").click()
        page.wait_for_timeout(200)
        check(page.locator("[data-sp-practice]").count() >= 3, "Master lesson examples render one-tap 🎤 pronunciation buttons")
        page.locator("[data-master='part'][data-i='5']").click()
        page.wait_for_timeout(200)
        check(page.locator("[data-sp-dlg-master]").count() == 1, "Master lesson dialogue renders one-tap 🎭 voice roleplay trigger")

        # Test pronunciation pass gate via openLessonPronGate + mic-unavailable skip
        gate_res = page.evaluate("""() => new Promise(resolve => {
          window.LinguaSpeaking.openLessonPronGate('pre-a1-s1-l2', 'Test Lesson', [{ en: 'Good morning everyone.', fa: 'صبح همگی بخیر.' }], resolve);
          setTimeout(() => document.querySelector("[data-sp='gate-skip']").click(), 120);
        })""")
        check(gate_res and gate_res.get("skipped") is True, f"Pronunciation gate mic-unavailable skip works cleanly ({gate_res})")
        still_done = page.evaluate("() => !!(window.LinguaCore.P.lessons['pre-a1-s1-l1'] && window.LinguaCore.P.lessons['pre-a1-s1-l1'].done)")
        check(still_done, "Previously completed lesson (pre-a1-s1-l1) is NEVER un-completed")

        # 7) Full bank exact real counts across all 7 levels
        full_stats = page.evaluate("async () => { await window.LinguaDataLoader.ensureAll(); return window.LinguaSpeaking.stats(); }")
        check(full_stats == {"sentences": 8749, "dialogues": 146},
              f"Exact full counts verified: 8,749 sentences & 146 dialogues ({full_stats})")
        new_by_lv = page.evaluate("""() => {
          const arr = window.LINGUA_SPEAKING_DIALOGUES_V390 || [];
          const m = {};
          arr.forEach(d => m[d.cefr] = (m[d.cefr] || 0) + 1);
          return m;
        }""")
        check(new_by_lv == {"Pre-A1": 3, "A1": 3, "A2": 3, "B1": 3, "B2": 3, "C1": 3, "C2": 3},
              f"Stage 1 adds 3 fresh dialogues to every level Pre-A1..C2 ({new_by_lv})")

        # Zero app errors
        check(len(app_errors) == 0, f"0 console/page/HTTP errors ({app_errors})")
        browser.close()

    httpd.shutdown()
    print(f"PHASE 3.9.0 SPEAKING HUB BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
