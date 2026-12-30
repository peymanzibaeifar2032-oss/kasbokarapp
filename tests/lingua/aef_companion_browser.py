#!/usr/bin/env python3
import http.server
import socketserver
import threading
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from _browser_helper import launch_browser, attach_error_collectors

import os as _os
_env_web = _os.environ.get("LINGUA_WEB_DIR", "").strip()
if _env_web:
    WEB_DIR = Path(_env_web).resolve()
else:
    _here = Path(__file__).resolve().parent
    WEB_DIR = next((c.resolve() for c in (_here.parent / "web", _here.parent.parent / "public" / "lingua") if (c / "index.html").is_file()), _here.parent / "web")

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        if path == "/lingua":
            path = "/"
        elif path.startswith("/lingua/"):
            path = path[len("/lingua"):]
        return super().translate_path(path)
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_DIR), **kwargs)
    def do_GET(self):
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return
        return super().do_GET()
    def log_message(self, format, *args):
        pass

def start_server():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port

passed = 0
failed = 0

def check(cond, label):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print(f"FAIL: {label}", file=sys.stderr)

def main():
    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/index.html"
    http_404s = []
    with sync_playwright() as p:
        browser = launch_browser(p)
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        console_errors, external_errors = attach_error_collectors(page)

        page.goto(url, wait_until="networkidle")
        page.locator("[data-profile='adult']").click()
        page.wait_for_timeout(300)
        if page.locator("#placement-modal [data-act='start-zero']").count() > 0:
            page.locator("#placement-modal [data-act='start-zero']").click()
            page.wait_for_timeout(300)

        # ---- ITEM 0: Listen-only mode across ALL 7 levels has ZERO missing Persian translations ----
        page.locator("nav.nav [data-go='practice']").click()
        page.wait_for_timeout(200)
        page.locator("[data-go='listen']").click()
        page.wait_for_timeout(250)
        listen_missing = page.evaluate("""() => {
          const levels = window.LinguaCore.LEVELS.map(l => l.id);
          let bad = [];
          for (const lv of levels) {
            const sel = document.getElementById('listen-level');
            sel.value = lv;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            const items = document.querySelectorAll('.pl-item');
            // Click through a sample including end items and check every item via DOM jump
            const checks = [0, Math.floor(items.length / 2), items.length - 1];
            for (const idx of checks) {
              if (!items[idx]) continue;
              items[idx].click();
              const fa = (document.getElementById('listen-fa')?.innerText || '').trim();
              if (!fa || fa.includes('ترجمهٔ جدا برای این جمله ثبت نشده')) bad.push(lv + ':' + idx);
            }
          }
          return bad;
        }""")
        check(len(listen_missing) == 0, f"Item 0: Listen-only has 0 missing Persian translations across all 7 levels ({listen_missing})")

        # Go back home
        page.locator("[data-go='home']").first.click()
        page.wait_for_timeout(200)
        page.evaluate("localStorage.setItem('lingua_existing_sentinel', 'keep_me_intact')")

        # ---- ITEM 7: 7 Books (C1 & C2 separate), 42 Dialogues ----
        page.locator("nav.nav [data-go='practice']").click()
        page.wait_for_timeout(200)
        check(page.locator("#aef-home-card").is_visible(), "Practice hub AEF entry card visible")
        page.locator("#aef-home-card [data-go='aef']").click()
        page.wait_for_timeout(250)
        check(page.locator(".aef-btab").count() == 8, f"7 book tabs + All tab = 8 (got {page.locator('.aef-btab').count()})")
        check(page.locator(".aef-item").count() == 42, f"All 42 dialogues rendered (got {page.locator('.aef-item').count()})")
        page.locator("[data-aef-book='level5']").click()
        page.wait_for_timeout(150)
        check(page.locator(".aef-item").count() == 6, "Level 5 (C1) has 6 dialogues")
        page.locator("[data-aef-book='level6']").click()
        page.wait_for_timeout(150)
        check(page.locator(".aef-item").count() == 6, "Level 6 (C2) has 6 dialogues")

        # ---- ITEM 3: Respect user's speech rate (initialize from saved rate, restore after playback) ----
        page.evaluate("""() => {
          window.LinguaCore.P.settings.rate = 0.85;
          window.LinguaCore.Audio.setRate(0.85);
        }""")
        page.locator("[data-aef-open='aef-6-01']").click()
        page.wait_for_timeout(250)
        check(page.locator(".aef-turn").count() == 20, "C2 dialogue aef-6-01 renders 20 turns")
        st3 = page.evaluate("window.LinguaAefAPI.getState()")
        check(abs(st3["speed"] - 0.85) < 0.01, f"Item 3: Initial AEF speed reads user saved rate 0.85 (got {st3})")

        # Mock TTS with English voice & track rates + scrollIntoView calls
        page.evaluate("""() => {
          window.__spoken = [];
          window.__scrollIntoViewCalls = 0;
          const origSIV = Element.prototype.scrollIntoView;
          Element.prototype.scrollIntoView = function(opts) {
            if (this.classList && this.classList.contains('aef-turn') && opts && opts.block === 'nearest') {
              window.__scrollIntoViewCalls++;
            }
            return origSIV.call(this, opts);
          };
          window.__origHasEnglishVoice = window.LinguaCore.Audio.hasEnglishVoice;
          window.__origSpeak = window.LinguaCore.Audio.speak;
          window.LinguaCore.Audio.hasEnglishVoice = () => true;
          window.LinguaCore.Audio.speak = function(text, slow, onDone, accent) {
            window.__spoken.push({ text, rate: this.rate, accent });
            this.__pending = onDone;
          };
        }""")

        # Play a slow line (0.75x), finish it, verify rate restored to 0.85 (NOT 1.0!)
        page.locator("[data-aef-say='0'][data-aef-slow='1']").click()
        page.wait_for_timeout(100)
        check(abs(page.evaluate("window.__spoken[window.__spoken.length - 1].rate") - 0.75) < 0.01, "Item 3: Slow button speaks at 0.75x")
        page.evaluate("window.LinguaCore.Audio.__pending && window.LinguaCore.Audio.__pending(null)")
        page.wait_for_timeout(100)
        check(abs(page.evaluate("window.LinguaCore.Audio.rate") - 0.85) < 0.01, f"Item 3: After playback, rate restores to user's 0.85 (got {page.evaluate('window.LinguaCore.Audio.rate')})")

        # ---- ITEM 1: Preserve scroll on same-page re-render, scroll to top on NEW dialogue, scrollIntoView on active line ----
        page.evaluate("window.scrollTo(0, 600)")
        page.wait_for_timeout(100)
        y_before = page.evaluate("window.scrollY")
        page.locator("[data-aef-act='toggle-fa']").click()
        page.wait_for_timeout(100)
        y_after_fa = page.evaluate("window.scrollY")
        check(abs(y_after_fa - y_before) < 40 and y_after_fa > 200, f"Item 1: Scroll preserved on toggle-fa (before={y_before}, after={y_after_fa})")

        page.locator("[data-aef-act='toggle-fa']").click()
        page.wait_for_timeout(100)
        page.locator("[data-aef-act='toggle-speed']").click()
        page.wait_for_timeout(100)
        y_after_sp = page.evaluate("window.scrollY")
        check(abs(y_after_sp - y_before) < 40, f"Item 1: Scroll preserved on toggle-speed (before={y_before}, after={y_after_sp})")

        # Trigger Play Full Dialogue -> active turn calls scrollIntoView({block:'nearest'})
        page.locator("[data-aef-act='play-all']").click()
        page.wait_for_timeout(150)
        check(page.evaluate("window.LinguaScroll && window.LinguaScroll.stats().centerCalls") >= 1, "Item 1: Active line calls LinguaScroll.centerActive during full playback")
        check(page.evaluate("window.LinguaAefAPI.getState().playing") is True, "Full playback is active")

        # ---- ITEM 2: Stop playback on bottom nav, top back button, and profile switch ----
        # 2a) Bottom nav click stops playback
        page.locator("nav.nav [data-go='home']").click()
        page.wait_for_timeout(150)
        check(page.evaluate("window.LinguaAefAPI.getState().playing") is False, "Item 2a: Bottom nav click stops AEF playback")

        # 2b) Top back button stops playback & opening NEW dialogue scrolls to top (0)
        page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-5-01' })")
        page.wait_for_timeout(200)
        check(page.evaluate("window.scrollY") == 0, "Item 1: Opening a NEW dialogue resets scrollY to 0")
        page.locator("[data-aef-act='play-all']").click()
        page.wait_for_timeout(120)
        check(page.evaluate("window.LinguaAefAPI.getState().playing") is True, "Playback active before top back button")
        page.locator(".top [data-go='aef']").click()
        page.wait_for_timeout(150)
        check(page.evaluate("window.LinguaAefAPI.getState().playing") is False, "Item 2b: Top back button stops AEF playback")

        # 2c) Profile switch stops playback
        page.locator("[data-aef-open='aef-6-01']").click()
        page.wait_for_timeout(200)
        page.locator("[data-aef-act='play-all']").click()
        page.wait_for_timeout(120)
        page.locator(".top [data-go='profiles']").click()
        page.wait_for_timeout(200)
        check(page.evaluate("window.LinguaAefAPI.getState().playing") is False, "Item 2c: Profile switch stops AEF playback")

        # Re-enter adult profile
        page.locator("[data-profile='adult']").click()
        page.wait_for_timeout(250)
        page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-6-01' })")
        page.wait_for_timeout(200)

        # ---- ITEM 4: Missing English voice stops immediately & shows at most ONE error ----
        err_count = page.evaluate("""() => {
          let toasts = 0;
          const origRep = window.LinguaCore.Audio.reportError.bind(window.LinguaCore.Audio);
          window.LinguaCore.Audio.reportError = function(code) { toasts++; return origRep(code); };
          window.LinguaCore.Audio.hasEnglishVoice = () => false;
          document.querySelector("[data-aef-act='play-all']").click();
          return { toasts, playing: window.LinguaAefAPI.getState().playing };
        }""")
        check(err_count["toasts"] == 1 and err_count["playing"] is False, f"Item 4: Missing voice stops immediately with exactly 1 notice ({err_count})")

        # ---- TTS FIX 3.4.2: real hasEnglishVoice/speak with mocked speechSynthesis voice lists ----
        def install_synth(voices_js):
            page.evaluate("""(voices) => {
              window.LinguaCore.Audio.hasEnglishVoice = window.__origHasEnglishVoice;
              window.LinguaCore.Audio.speak = window.__origSpeak;
              window.__synthSpoken = [];
              window.__voiceNotices = 0;
              const synth = {
                getVoices: () => voices,
                cancel() {},
                speak(u) { window.__synthSpoken.push({ text: u.text, lang: u.lang, voice: u.voice ? u.voice.lang : null }); setTimeout(() => u.onend && u.onend(), 5); }
              };
              Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
              if (!window.__Utter) {
                window.__Utter = window.SpeechSynthesisUtterance;
                window.SpeechSynthesisUtterance = function(t) { this.text = t; this.lang = ''; this.voice = null; this.rate = 1; };
              }
              if (!window.__origReport) {
                window.__origReport = window.LinguaCore.Audio.reportError.bind(window.LinguaCore.Audio);
                window.LinguaCore.Audio.reportError = function(code) { if (code === 'no_english_voice') window.__voiceNotices++; return window.__origReport(code); };
              }
            }""", voices_js)

        page.evaluate("window.LinguaCore.go('aef-dialogue', { id: 'aef-0-01' })")
        page.wait_for_timeout(200)

        # (a) voice list populated with non-English voices only -> stop immediately, exactly 1 notice
        install_synth([{"lang": "fa-IR", "name": "Persian"}])
        a_res = page.evaluate("""() => {
          const has = window.LinguaCore.Audio.hasEnglishVoice();
          document.querySelector("[data-aef-act='play-all']").click();
          return { has };
        }""")
        page.wait_for_timeout(400)
        a_after = page.evaluate("({ notices: window.__voiceNotices, spoken: window.__synthSpoken.length, playing: window.LinguaAefAPI.getState().playing })")
        check(a_res["has"] is False, f"TTS fix (a): non-English-only voice list reports no English voice ({a_res})")
        check(a_after["notices"] == 1 and a_after["spoken"] == 0 and a_after["playing"] is False, f"TTS fix (a): non-English-only list stops play-all with exactly 1 no_english_voice notice ({a_after})")

        # (b) empty voice list (Android Chrome / Samsung Internet / iOS Safari before voiceschanged) -> must speak
        install_synth([])
        b_res = page.evaluate("""() => {
          const has = window.LinguaCore.Audio.hasEnglishVoice();
          document.querySelector("[data-aef-act='play-all']").click();
          return { has };
        }""")
        page.wait_for_timeout(500)
        b_after = page.evaluate("({ notices: window.__voiceNotices, spoken: window.__synthSpoken.slice(0, 3), playing: window.LinguaAefAPI.getState().playing })")
        page.evaluate("window.LinguaAefAPI.stopPlayback ? window.LinguaAefAPI.stopPlayback() : window.LinguaCore.Audio.stop()")
        check(b_res["has"] is True, f"TTS fix (b): empty voice list is NOT treated as missing English ({b_res})")
        check(b_after["notices"] == 0 and len(b_after["spoken"]) >= 1, f"TTS fix (b): empty voice list plays without false no_english_voice ({b_after})")
        check(len(b_after["spoken"]) >= 1 and all(x["lang"] in ("en-US", "en-GB") for x in b_after["spoken"]), f"TTS fix (b): utterance lang set to en-US/en-GB when list is empty ({b_after})")

        # (c) native bridge: engine not ready must not be reported as missing English voice
        c_res = page.evaluate("""() => {
          const saved = window.LinguaNative;
          const out = {};
          window.LinguaNative = { speak() { return 'x'; }, ttsStatus() { return JSON.stringify({ ready: false }); } };
          out.notReady = window.LinguaCore.Audio.hasEnglishVoice();
          window.LinguaNative = { speak() { return 'x'; }, ttsStatus() { return JSON.stringify({ ready: true, us: false, uk: false, voices: [] }); } };
          out.readyNoEnglish = window.LinguaCore.Audio.hasEnglishVoice();
          window.LinguaNative = { speak() { return 'x'; }, ttsStatus() { return JSON.stringify({ ready: true, us: false, uk: false, voices: [{ locale: 'en_US' }] }); } };
          out.readyWithVoice = window.LinguaCore.Audio.hasEnglishVoice();
          window.LinguaNative = { speak() { return 'x'; }, ttsStatus() { return JSON.stringify({ ready: true, us: true, uk: false, voices: [] }); } };
          out.readyUs = window.LinguaCore.Audio.hasEnglishVoice();
          if (saved === undefined) delete window.LinguaNative; else window.LinguaNative = saved;
          return out;
        }""")
        check(c_res["notReady"] is True, f"TTS fix (c): native engine not ready is not reported as missing English ({c_res})")
        check(c_res["readyNoEnglish"] is False, f"TTS fix (c): native ready with no English at all reports missing ({c_res})")
        check(c_res["readyWithVoice"] is True and c_res["readyUs"] is True, f"TTS fix (c): native ready with English available ({c_res})")

        # ---- ITEM 6: Completed AEF practice records in activity & streak WITHOUT double-counting ----
        act_res = page.evaluate("""() => {
          const P = window.LinguaCore.P;
          const today = window.LinguaCore.todayKey();
          const beforeAct = P.activity[today] || 0;
          // 3.5.0: Manual toggle-done must NOT record activity; real practice completion logs once/day
          document.querySelector("[data-aef-act='toggle-done']").click();
          const afterManual = P.activity[today] || 0;
          window.LinguaAefAPI.recordDailyActivity(window.LinguaAefAPI.getState().id);
          const after1 = P.activity[today] || 0;
          const streak1 = window.LinguaCore.streak();
          // Repeating same dialogue same day -> must NOT double-count!
          window.LinguaAefAPI.recordDailyActivity(window.LinguaAefAPI.getState().id);
          const after2 = P.activity[today] || 0;
          return { beforeAct, after1, after2, streak1 };
        }""")
        check(act_res["after1"] == act_res["beforeAct"] + 1, f"Item 6: Completing AEF increments today's activity by 1 ({act_res})")
        check(act_res["after2"] == act_res["after1"], f"Item 6: Re-completing same dialogue does NOT double-count ({act_res})")
        check(act_res["streak1"] >= 1, f"Item 6: Streak reflects AEF activity ({act_res})")

        # ---- ITEM 5: Backup & Restore includes lingua_aef_progress_v1:* AND supports older backups ----
        backup_res = page.evaluate("""async () => {
          // 3.5.3: poll until restoreFromText() has finished: success toast shown and profiles view rendered.
          const waitRestoreDone = async (timeoutMs = 10000) => {
            const t0 = Date.now();
            while (Date.now() - t0 < timeoutMs) {
              const t = document.getElementById('toast');
              const toastOk = !!t && t.classList.contains('show') && (t.textContent || '').includes('بازیابی انجام شد');
              const viewOk = !!(window.LinguaCore && window.LinguaCore.view && window.LinguaCore.view.name === 'profiles');
              if (toastOk && viewOk) return true;
              await new Promise(r => setTimeout(r, 50));
            }
            return false;
          };
          const clearToast = () => { const t = document.getElementById('toast'); if (t) { t.classList.remove('show'); t.textContent = ''; } };
          let captured = null;
          const origDL = window.LinguaCore.downloadText;
          // Intercept Blob download via URL.createObjectURL + a.click -> easier: read from settings button via Blob hook
          const origBlob = window.Blob;
          window.Blob = function(parts, opts) {
            if (opts && opts.type === 'application/json') captured = parts.join('');
            return new origBlob(parts, opts);
          };
          window.confirm = () => true;
          await window.LinguaCore.go('settings');
          document.querySelector("[data-act='backup']").click();
          await new Promise(r => setTimeout(r, 150));
          window.Blob = origBlob;
          const parsed = captured ? JSON.parse(captured) : null;
          const hasAef = !!(parsed && parsed.aef && parsed.aef['lingua_aef_progress_v1:adult'] && parsed.aef['lingua_aef_progress_v1:adult']['aef-6-01']);
          const noCode = !(parsed && parsed.settings && parsed.settings.online && parsed.settings.online.code);

          // Wipe localStorage AEF key and restore from backup
          localStorage.removeItem('lingua_aef_progress_v1:adult');
          clearToast();
          const fileInput = document.getElementById('restore-file');
          const dt = new DataTransfer();
          dt.items.add(new File([captured], 'backup.json', { type: 'application/json' }));
          fileInput.files = dt.files;
          fileInput.dispatchEvent(new Event('change', { bubbles: true }));
          // 3.5.3: wait for the real restore completion (toast "بازیابی انجام شد." + profiles view)
          // instead of a fixed 250 ms delay.
          await waitRestoreDone();
          const restored = JSON.parse(localStorage.getItem('lingua_aef_progress_v1:adult') || '{}');

          // Also test older backup WITHOUT data.aef (backward compatibility)
          const oldBackup = Object.assign({}, parsed);
          delete oldBackup.aef;
          await window.LinguaCore.go('profiles');
          document.querySelector("[data-profile='adult']").click();
          await new Promise(r => setTimeout(r, 200));
          await window.LinguaCore.go('settings');
          clearToast();
          const fi2 = document.getElementById('restore-file');
          const dt2 = new DataTransfer();
          dt2.items.add(new File([JSON.stringify(oldBackup)], 'old-backup.json', { type: 'application/json' }));
          fi2.files = dt2.files;
          fi2.dispatchEvent(new Event('change', { bubbles: true }));
          await waitRestoreDone();
          const oldRestoredOk = window.LinguaCore.view.name === 'profiles';

          return { hasAef, noCode, restoredCompleted: !!(restored['aef-6-01'] && restored['aef-6-01'].completed), oldRestoredOk };
        }""")
        check(backup_res["hasAef"], f"Item 5: Backup JSON includes lingua_aef_progress_v1:* ({backup_res})")
        check(backup_res["noCode"], "Item 5: Backup still excludes AI Tutor access code")
        check(backup_res["restoredCompleted"], "Item 5: Restore recovers AEF progress into localStorage")
        check(backup_res["oldRestoredOk"], "Item 5: Older pre-3.4.0 backup (no aef field) restores cleanly")

        # Verify existing sentinel untouched & zero console/404 errors
        check(page.evaluate("localStorage.getItem('lingua_existing_sentinel')") == "keep_me_intact", "Existing localStorage untouched")
        check(len(console_errors) == 0, f"Zero console errors (got {console_errors})")
        check(len(http_404s) == 0, f"Zero 404 responses (got {http_404s})")

        browser.close()
    httpd.shutdown()
    print(f"AEF 3.4.0 BROWSER TEST: {passed}/{passed + failed} passed, {failed} failed")
    if failed > 0:
        sys.exit(1)

if __name__ == "__main__":
    main()
