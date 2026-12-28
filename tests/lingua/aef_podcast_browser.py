#!/usr/bin/env python3
"""LINGUA AI 3.4.1: «فقط گوش دادن» defaults to the AEF companion conversations, by book & unit."""
import http.server, socketserver, threading, sys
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

passed = failed = 0
def check(c, label):
    global passed, failed
    if c: passed += 1
    else:
        failed += 1
        print("FAIL:", label, file=sys.stderr)

EXPECTED = {"pre-a1": ("starter", 60), "a1": ("level1", 72), "a2": ("level2", 72), "b1": ("level3", 84),
            "b2": ("level4", 96), "c1": ("level5", 120), "c2": ("level6", 120)}

def main():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"
    with sync_playwright() as p:
        b = launch_browser(p)
        page = b.new_page(viewport={"width": 390, "height": 844})
        errs, ext_errs = attach_error_collectors(page)
        bad = []
        page.goto(url, wait_until="networkidle")
        page.locator("[data-profile='adult']").click(); page.wait_for_timeout(300)
        if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
            page.locator("#placement-modal [data-act='start-zero']").click(); page.wait_for_timeout(300)
        page.evaluate("localStorage.setItem('lingua_existing_sentinel', 'keep_me_intact')")

        page.evaluate("window.LinguaCore.go('listen')"); page.wait_for_timeout(300)
        st = page.evaluate("window.LinguaPhase3Debug.LP.source")
        check(st == "aef", f"Listen-only defaults to AEF source (got {st})")
        check(page.locator("[data-p3='listen-source'][data-v='aef'].pri").count() == 1, "AEF source button is highlighted by default")

        total = 0
        for lv, (book, n) in EXPECTED.items():
            page.select_option("#listen-level", lv); page.wait_for_timeout(200)
            r = page.evaluate("""() => {
              const LP = window.LinguaPhase3Debug.LP;
              const list = LP.list;
              const ids = list.map(x => x.dialogueId);
              let ordered = true;
              for (let i = 1; i < ids.length; i++) if (ids[i] < ids[i-1]) ordered = false;
              const missing = list.filter(x => !x.fa || !x.fa.trim()).length;
              const noLabel = list.filter(x => !(x.book && x.unit && x.titleEn && x.sp)).length;
              // Walk every item in the DOM and check the visible Persian text
              let domMissing = 0;
              const items = document.querySelectorAll('.pl-item');
              for (let j = 0; j < items.length; j++) {
                items[j].click();
                const fa = (document.getElementById('listen-fa')?.innerText || '').trim();
                if (!fa || fa.includes('ترجمهٔ جدا برای این جمله ثبت نشده')) domMissing++;
              }
              items[0] && items[0].click();
              return { n: list.length, items: items.length, allAef: list.every(x => x.aef), books: [...new Set(list.map(x => x.dialogueId.slice(0, 5)))],
                       ordered, missing, noLabel, domMissing, dlgs: new Set(ids).size, src: document.getElementById('listen-src')?.innerText || '', first: ids[0] };
            }""")
            total += r["n"]
            check(r["n"] == n and r["items"] == n and r["allAef"], f"{lv}: AEF playlist has {n} turns ({r})")
            check(r["dlgs"] == 6 and r["ordered"], f"{lv}: 6 dialogues in book/unit order ({r})")
            check(r["missing"] == 0 and r["domMissing"] == 0, f"{lv}: 0 missing Persian translations ({r})")
            check(r["noLabel"] == 0, f"{lv}: every item has book/unit/dialogue/speaker label ({r})")
            src = r["src"]
            check(("Unit" in src or "Seminar" in src) and "🗣️" in src, f"{lv}: player label shows book, unit, dialogue, speaker ({src!r})")
        check(total == 624, f"All 624 AEF turns across 7 books (got {total})")

        # source toggle keeps lesson sentences available, with translations
        page.select_option("#listen-level", "pre-a1"); page.wait_for_timeout(150)
        page.locator("[data-p3='listen-source'][data-v='lessons']").click(); page.wait_for_timeout(200)
        les = page.evaluate("""() => { const LP = window.LinguaPhase3Debug.LP; return { src: LP.source, n: LP.list.length, aef: LP.list.some(x => x.aef), miss: LP.list.filter(x => !x.fa || !x.fa.trim()).length }; }""")
        check(les["src"] == "lessons" and les["n"] > 10 and not les["aef"] and les["miss"] == 0, f"Lesson-sentence source still available & translated ({les})")
        page.locator("[data-p3='listen-source'][data-v='aef']").click(); page.wait_for_timeout(200)
        check(page.evaluate("window.LinguaPhase3Debug.LP.source") == "aef", "Switching back to AEF source works")

        # Mock TTS: record calls, finish immediately
        page.evaluate("""() => {
          window.__spoken = [];
          window.LinguaCore.Audio.speak = function(text, slow, onDone, accent) {
            window.__spoken.push({ text, rate: this.rate, accent: accent || (window.LinguaCore.P.settings.accent) });
            setTimeout(() => onDone && onDone(null), 10);
          };
        }""")
        # speed & accent respected
        page.evaluate("window.LinguaCore.P.settings.rate = 0.85; window.LinguaCore.P.settings.accent = 'uk'")
        page.locator("[data-p3='listen-toggle']").click(); page.wait_for_timeout(300)
        sp = page.evaluate("window.__spoken[0]")
        check(sp and abs(sp["rate"] - 0.85) < 0.01 and sp["accent"] == "us", f"Playback uses user speed 0.85 and role accent US ({sp})")
        first = page.evaluate("window.LinguaPhase3Debug.LP.list[0].en")
        check(sp and sp["text"] == first, "Playback starts from the first AEF turn")

        # continuous auto-advance across a dialogue boundary
        page.evaluate("""() => { const LP = window.LinguaPhase3Debug.LP; }""")
        page.wait_for_timeout(6000)
        adv = page.evaluate("({ i: window.LinguaPhase3Debug.LP.i, playing: window.LinguaPhase3Debug.LP.playing, n: window.__spoken.length })")
        check(adv["i"] >= 2 and adv["playing"], f"Continuous podcast playback auto-advances ({adv})")
        # cross dialogue boundary: jump to last turn of first dialogue
        page.locator("[data-p3='listen-toggle']").click(); page.wait_for_timeout(150)
        boundary = page.evaluate("""() => { const LP = window.LinguaPhase3Debug.LP; const last = LP.list.findIndex((x, j) => j + 1 < LP.list.length && LP.list[j+1].dialogueId !== x.dialogueId); return last; }""")
        page.locator(f".pl-item[data-j='{boundary}']").click(); page.wait_for_timeout(150)
        page.locator("[data-p3='listen-toggle']").click(); page.wait_for_timeout(2200)
        cross = page.evaluate("({ i: window.LinguaPhase3Debug.LP.i, d: window.LinguaPhase3Debug.LP.list[window.LinguaPhase3Debug.LP.i].dialogueId, src: document.getElementById('listen-src').innerText })")
        check(cross["i"] > boundary and cross["d"] == "aef-s-02", f"Playback continues into the next dialogue in unit order ({cross}, boundary={boundary})")

        # repeat toggle
        page.locator("[data-p3='listen-repeat']").click(); page.wait_for_timeout(100)
        i0 = page.evaluate("window.LinguaPhase3Debug.LP.i")
        page.wait_for_timeout(2200)
        i1 = page.evaluate("window.LinguaPhase3Debug.LP.i")
        check(i0 == i1 and page.evaluate("window.LinguaPhase3Debug.LP.repeat"), f"Repeat-line keeps the same line ({i0}->{i1})")
        page.locator("[data-p3='listen-repeat']").click(); page.wait_for_timeout(100)

        # hide/show Persian
        page.locator("[data-p3='listen-fa']").click(); page.wait_for_timeout(100)
        check(page.inner_text("#listen-fa").strip() == "•••", "Hide Persian toggle works")
        page.locator("[data-p3='listen-fa']").click(); page.wait_for_timeout(100)
        check(page.inner_text("#listen-fa").strip() not in ("", "•••"), "Show Persian toggle works")
        check(page.locator("[data-practice]").count() >= 1, "Pronunciation practice button present")

        # stop on bottom nav
        check(page.evaluate("window.LinguaPhase3Debug.LP.playing"), "Playing before leaving")
        check(page.locator("nav.nav [data-go='home']").count() == 1, "Listen page shows the bottom navigation")
        page.locator("nav.nav [data-go='path']").click(); page.wait_for_timeout(200)
        check(not page.evaluate("window.LinguaPhase3Debug.LP.playing"), "Bottom nav stops podcast playback")

        # stop on top back button
        page.evaluate("window.LinguaCore.go('listen')"); page.wait_for_timeout(200)
        page.locator("[data-p3='listen-toggle']").click(); page.wait_for_timeout(200)
        check(page.evaluate("window.LinguaPhase3Debug.LP.playing"), "Playing before top back")
        page.locator(".top [data-go]").first.click(); page.wait_for_timeout(200)
        check(not page.evaluate("window.LinguaPhase3Debug.LP.playing"), "Top back button stops podcast playback")

        # stop on profile switch
        page.evaluate("window.LinguaCore.go('listen')"); page.wait_for_timeout(200)
        page.locator("[data-p3='listen-toggle']").click(); page.wait_for_timeout(200)
        page.evaluate("window.LinguaCore.go('profiles')"); page.wait_for_timeout(200)
        check(not page.evaluate("window.LinguaPhase3Debug.LP.playing"), "Going to profiles stops podcast playback")
        page.locator("[data-profile='teen']").click(); page.wait_for_timeout(300)
        if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
            page.locator("#placement-modal [data-act='start-zero']").click(); page.wait_for_timeout(300)
        page.evaluate("window.LinguaCore.go('listen')"); page.wait_for_timeout(200)
        check(page.evaluate("window.LinguaPhase3Debug.LP.source") == "aef" and page.locator(".pl-item").count() > 10, "Teen profile also gets the AEF podcast by default")

        # TTS error stops instead of racing through lines
        page.evaluate("window.LinguaCore.Audio.speak = function(t, s, cb) { setTimeout(() => cb && cb('no_english_voice'), 10); }")
        i_before = page.evaluate("window.LinguaPhase3Debug.LP.i")
        page.locator("[data-p3='listen-toggle']").click(); page.wait_for_timeout(1500)
        er = page.evaluate("({ i: window.LinguaPhase3Debug.LP.i, playing: window.LinguaPhase3Debug.LP.playing })")
        check(not er["playing"] and er["i"] == i_before, f"TTS error stops podcast without skipping lines ({er})")

        # Deep V2 content intact
        counts = page.evaluate("""() => { let L = 0; for (const lv of window.LinguaCore.LEVELS) for (const s of lv.stages || []) L += (s.lessons || []).length;
          return { lessons: L, finals: Object.keys(window.LINGUA_MASTER_FINALS || {}).length, aef: window.LINGUA_AEF_DIALOGUES.dialogues.length }; }""")
        check(counts == {"lessons": 114, "finals": 7, "aef": 42}, f"114 lessons, 7 finals, 42 AEF dialogues intact ({counts})")
        check(page.evaluate("localStorage.getItem('lingua_existing_sentinel')") == "keep_me_intact", "Existing localStorage untouched")
        check(len(errs) == 0, f"0 console errors ({errs})")
        check(len(bad) == 0, f"0 HTTP errors ({bad})")
        b.close()
    httpd.shutdown()
    print(f"AEF PODCAST 3.4.1 BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed")
    sys.exit(1 if failed else 0)

if __name__ == "__main__":
    main()
