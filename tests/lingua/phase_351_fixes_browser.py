#!/usr/bin/env python3
"""LINGUA AI 3.5.1 Automated Browser Verification for items 1-3.

Portable: no hardcoded browser path (uses _browser_helper.launch_browser) and no
hardcoded project path. By default serves ../web; set LINGUA_WEB_DIR to test another
folder, e.g. LINGUA_WEB_DIR=/path/to/repo/public/lingua
"""
import http.server
import json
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
    """Find the LINGUA AI web folder: $LINGUA_WEB_DIR, ../web (source tree), or public/lingua (this repo)."""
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


def enter_profile(page, profile_id="adult"):
    if page.locator(f"[data-profile='{profile_id}']").count() > 0:
        page.locator(f"[data-profile='{profile_id}']").click()
        page.wait_for_timeout(300)
    if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
        page.locator("#placement-modal [data-act='start-zero']").click()
        page.wait_for_timeout(300)


# Plays N playlist items of Listen-only starting at the current index, instantly (mock TTS).
PLAY_N = """(n) => new Promise(resolve => {
  const K = window.LinguaCore;
  const LP = window.LinguaPhase3Debug.LP;
  const origSpeak = K.Audio.speak.bind(K.Audio);
  const origST = window.setTimeout;
  window.setTimeout = function(fn, ms) { return origST(fn, ms === 800 ? 3 : ms); };
  let done = 0;
  const finish = () => {
    LP.playing = false;
    K.Audio.speak = origSpeak;
    window.setTimeout = origST;
    resolve({ done, i: LP.i, played: Array.from(LP.playedTurns || []), dlg: LP.playedDialogueId, date: LP.playedTurnsDate });
  };
  K.Audio.speak = function(text, slow, onDone, accent) {
    done++;
    if (done >= n) {
      // let the completion bookkeeping of this turn run, then stop
      if (typeof onDone === 'function') origST(() => { onDone(null); LP.playing = false; LP.token++; origST(finish, 30); }, 2);
      else origST(finish, 30);
      return;
    }
    if (typeof onDone === 'function') origST(() => onDone(null), 2);
  };
  LP.playing = true;
  document.querySelector('#listen-toggle') && LP.playing ? null : null;
  // start playback through the app's own button if not already playing
  const btn = document.querySelector('#listen-toggle');
  LP.playing = false;
  btn.click();
})"""

STATE = """() => {
  const K = window.LinguaCore;
  const LP = window.LinguaPhase3Debug.LP;
  const today = K.todayKey();
  return { today, act: (K.P.activity && K.P.activity[today]) || 0,
           played: Array.from(LP.playedTurns || []), dlg: LP.playedDialogueId, date: LP.playedTurnsDate,
           i: LP.i, profileId: LP.profileId, sourceKey: LP.sourceKey, source: LP.source, level: LP.level };
}"""


def open_listen(page, level="pre-a1", restart=True):
    page.evaluate("window.LinguaCore.go('listen')")
    page.wait_for_timeout(250)
    if page.locator("[data-p3='listen-source'][data-v='aef']").count():
        page.locator("[data-p3='listen-source'][data-v='aef']").click()
        page.wait_for_timeout(150)
    page.select_option("#listen-level", level)
    page.wait_for_timeout(200)
    if restart:
        page.locator("#listen-restart").click()
        page.wait_for_timeout(120)


def main():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"
    print("Testing:", WEB_DIR)

    with sync_playwright() as p:
        browser = launch_browser(p)
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        app_errors, external_errors = attach_error_collectors(page)
        page.on("dialog", lambda d: d.accept())
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_timeout(500)
        enter_profile(page, "adult")

        # ================= ITEM 1a =================
        open_listen(page, "pre-a1")
        turns = page.evaluate("window.LinguaPhase3Debug.LP.list.filter(x => x.dialogueId === 'aef-s-01').length")
        check(turns == 10, f"setup: aef-s-01 has 10 turns ({turns})")
        before = page.evaluate(STATE)
        r_full = page.evaluate(PLAY_N, turns)
        after_full = page.evaluate(STATE)
        check(after_full["act"] == before["act"] + 1, f"Item 1a: full listen of aef-s-01 logs activity (+1) ({before['act']} -> {after_full['act']})")
        check(len(after_full["played"]) == 0 and not after_full["dlg"],
              f"Item 1a: LP.playedTurns cleared right after completion ({after_full})")

        # Simulate the next day: the dialogue was last logged on an earlier day.
        page.evaluate("""() => {
          const key = window.LinguaAefAPI.storageKey();
          const map = JSON.parse(localStorage.getItem(key) || '{}');
          if (map['aef-s-01']) { map['aef-s-01'].activityLoggedOn = '2026-12-20'; localStorage.setItem(key, JSON.stringify(map)); }
        }""")
        # jump back to the first sentence of aef-s-01 and play ONE sentence
        page.evaluate("window.LinguaPhase3Debug.LP.i = 0")
        b1 = page.evaluate(STATE)
        page.evaluate(PLAY_N, 1)
        a1 = page.evaluate(STATE)
        check(a1["act"] == b1["act"], f"Item 1a: playing 1 sentence on a later day does NOT log activity ({b1['act']} -> {a1['act']}, {a1})")

        # ================= ITEM 1b =================
        open_listen(page, "pre-a1")
        page.evaluate("""() => {
          const key = window.LinguaAefAPI.storageKey();
          const map = JSON.parse(localStorage.getItem(key) || '{}');
          if (map['aef-s-01']) { map['aef-s-01'].activityLoggedOn = '2026-12-20'; localStorage.setItem(key, JSON.stringify(map)); }
        }""")
        page.evaluate(PLAY_N, 5)  # Day 1: first half
        half = page.evaluate(STATE)
        check(len(half["played"]) == 5 and half["date"] == half["today"], f"Item 1b: 5 turns counted on day 1 with today's date ({half})")
        saved = page.evaluate("JSON.parse(localStorage.getItem('lingua_listen_pos_v1:adult') || 'null')")
        check(saved and saved.get("playedTurnsDate") == half["today"], f"Item 1b: playedTurnsDate persisted in lingua_listen_pos_v1:adult ({saved})")

        # Day 2: pretend the stored turns were heard yesterday (in memory and in storage)
        page.evaluate("""() => {
          const LP = window.LinguaPhase3Debug.LP;
          LP.playedTurnsDate = '2026-12-20';
          const k = 'lingua_listen_pos_v1:adult';
          const s = JSON.parse(localStorage.getItem(k)); s.playedTurnsDate = '2026-12-20'; localStorage.setItem(k, JSON.stringify(s));
        }""")
        b2 = page.evaluate(STATE)
        page.evaluate(PLAY_N, 5)  # Day 2: second half
        a2 = page.evaluate(STATE)
        check(a2["act"] == b2["act"], f"Item 1b: half on day 1 + half on day 2 do NOT combine to log activity ({b2['act']} -> {a2['act']}, {a2})")

        # Reload on "day 2" with yesterday's partial turns saved -> must not restore them
        page.evaluate("""() => {
          const k = 'lingua_listen_pos_v1:adult';
          const s = JSON.parse(localStorage.getItem(k));
          s.playedDialogueId = 'aef-s-01'; s.playedTurns = [1,2,3,4,5,6,7,8,9]; s.playedTurnsDate = '2026-12-20';
          localStorage.setItem(k, JSON.stringify(s));
        }""")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(400)
        enter_profile(page, "adult")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(250)
        rl = page.evaluate(STATE)
        check(len(rl["played"]) == 0, f"Item 1b: partial turns saved on an earlier day are not restored after reload ({rl})")
        b3 = rl
        page.evaluate(PLAY_N, 1)
        a3 = page.evaluate(STATE)
        check(a3["act"] == b3["act"], f"Item 1b: after reload, 1 sentence does not complete yesterday's partial set ({b3['act']} -> {a3['act']})")

        # Same-day partial progress still works (no regression): 5 + 5 on the same day logs once
        open_listen(page, "pre-a1")
        page.evaluate("""() => {
          const key = window.LinguaAefAPI.storageKey();
          const map = JSON.parse(localStorage.getItem(key) || '{}');
          if (map['aef-s-01']) { map['aef-s-01'].activityLoggedOn = '2026-12-20'; localStorage.setItem(key, JSON.stringify(map)); }
        }""")
        page.evaluate(PLAY_N, 5)
        s0 = page.evaluate(STATE)
        page.evaluate("window.LinguaPhase3Debug.LP.playing = false")
        page.evaluate(PLAY_N, 5)
        s1 = page.evaluate(STATE)
        check(s1["act"] == s0["act"] + 1, f"Regression: 5 + 5 turns on the SAME day still complete the dialogue (+1) ({s0['act']} -> {s1['act']})")

        # ================= ITEM 2 =================
        open_listen(page, "a1")
        for _ in range(5):
            page.locator("[data-p3='listen-next']").click()
            page.wait_for_timeout(60)
        cur = page.evaluate(STATE)
        check(cur["i"] == 5 and cur["level"] == "a1", f"Item 2: in-memory position moved to a1 index 5 ({cur})")
        backup = page.evaluate("""async () => {
          // Build a backup like «گرفتن پشتیبان», but with a different saved listen position.
          return null;
        }""")
        # Take a real backup through the settings button to capture profiles, then edit listenPos.
        page.evaluate("window.LinguaCore.go('settings')")
        page.wait_for_timeout(250)
        with page.expect_download() as dl:
            page.locator("[data-act='backup']").click()
        bk = json.loads(Path(dl.value.path()).read_text(encoding="utf-8"))
        check("listenPos" in bk, "Item 2: backup contains listenPos")
        bk.setdefault("listenPos", {})["lingua_listen_pos_v1:adult"] = {
            "source": "aef", "level": "b1", "index": 2, "dialogueId": None,
            "playedDialogueId": None, "playedTurns": [], "updatedAt": 1}
        # Change in-memory LP again after backup (idx = 5 on a1) and mark partial turns
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(200)
        page.evaluate("() => { const LP = window.LinguaPhase3Debug.LP; LP.playedDialogueId='x'; LP.playedTurns=new Set([1,2]); }")
        page.evaluate("window.LinguaCore.go('settings')")
        page.wait_for_timeout(250)
        tmp = Path("/tmp/lingua-351-backup.json")
        tmp.write_text(json.dumps(bk, ensure_ascii=False), encoding="utf-8")
        page.locator("#restore-file").set_input_files(str(tmp))
        page.wait_for_timeout(900)
        stored = page.evaluate("JSON.parse(localStorage.getItem('lingua_listen_pos_v1:adult') || 'null')")
        check(stored and stored.get("level") == "b1" and stored.get("index") == 2,
              f"Item 2: restore wrote backup listen position (b1, 2) ({stored})")
        mem = page.evaluate("""() => { const LP = window.LinguaPhase3Debug.LP; return { profileId: LP.profileId, sourceKey: LP.sourceKey, played: Array.from(LP.playedTurns||[]), dlg: LP.playedDialogueId, date: LP.playedTurnsDate, playing: LP.playing }; }""")
        check(mem["profileId"] is None and not mem["sourceKey"] and len(mem["played"]) == 0 and not mem["dlg"] and not mem["playing"],
              f"Item 2: LP reset after backup restore (profileId, sourceKey, playedTurns) ({mem})")
        enter_profile(page, "adult")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(300)
        pos = page.evaluate(STATE)
        stored2 = page.evaluate("JSON.parse(localStorage.getItem('lingua_listen_pos_v1:adult') || 'null')")
        check(pos["level"] == "b1" and pos["i"] == 2, f"Item 2: Listen-only resumes at the restored backup position b1 index 2 ({pos})")
        check(stored2 and stored2.get("level") == "b1" and stored2.get("index") == 2,
              f"Item 2: restored saved position not overwritten by old in-memory LP ({stored2})")

        # ================= ITEM 3 =================
        texts = {}
        page.evaluate("window.LinguaCore.go('aef')")
        page.wait_for_timeout(250)
        texts["hub"] = page.inner_text("body")
        top = page.locator(".top").first.inner_text()
        check("مکالمه‌های سطح‌بندی‌شده" in top, f"Item 3: conversations page top title is «مکالمه‌های سطح‌بندی‌شده» ({top!r})")
        page.evaluate("window.LinguaCore.go('listen')")
        page.wait_for_timeout(250)
        texts["listen"] = page.inner_text("body")
        btn = page.locator("[data-p3='listen-source'][data-v='aef']").inner_text()
        check("مکالمه‌های سطح‌بندی‌شده" in btn, f"Item 3: podcast source button is «مکالمه‌های سطح‌بندی‌شده» ({btn!r})")
        opts = page.locator("#listen-level option").all_inner_texts()
        check(any("سطح ۱" in o for o in opts) and any("سطح ۵" in o for o in opts), f"Item 3: listen level options use «سطح» ({opts})")
        page.evaluate("window.LinguaCore.go('home')")
        page.wait_for_timeout(250)
        texts["home"] = page.inner_text("body")
        page.evaluate("window.LinguaCore.go('settings')")
        page.wait_for_timeout(250)
        texts["settings"] = page.inner_text("body")
        bad = []
        for name, t in texts.items():
            for needle in ["American English File", "AEF", "مکالمه‌های کتاب", "کتاب ۱", "کتاب ۲", "کتاب ۳", "کتاب ۴", "کتاب ۵", "کتاب Starter", "کتاب ۱ تا ۵"]:
                if needle in t:
                    bad.append((name, needle))
        check(not bad, f"Item 3: no old book/AEF naming in user-facing text of hub/listen/home/settings ({bad})")
        ids = page.evaluate("window.LINGUA_AEF_DIALOGUES.books.map(b => b.id)")
        check(ids == ["starter", "level1", "level2", "level3", "level4", "level5", "level6"], f"Item 3: internal level IDs unchanged ({ids})")
        keys = page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('lingua_aef_progress_v1:') || k.startsWith('lingua_listen_pos_v1:'))")
        check(any(k.startswith("lingua_listen_pos_v1:") for k in keys), f"Item 3: storage keys unchanged ({keys})")
        page.evaluate("window.LinguaCore.go('aef')")
        page.wait_for_timeout(200)
        check(page.locator("[data-aef-book='level6']").count() == 1, "Item 3: level6 tab still present (saved progress compatible)")

        check(len(app_errors) == 0, f"Zero app errors across 3.5.1 suite ({app_errors})")
        browser.close()
    httpd.shutdown()
    print(f"3.5.1 FIXES BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed (external notices: {len(external_errors)})")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
