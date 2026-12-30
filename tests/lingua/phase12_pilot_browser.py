#!/usr/bin/env python3
"""Phase 12: the rebuilt lessons and the semantic translation check, in headless Chrome.
Portable: no absolute project paths. The online tutor is simulated here. Optional: --shots <folder>
One step asks the REAL online tutor. It needs the owner's access code in the environment: LINGUA_ACCESS_CODE, or
LINGUA_ACCESS_CODE_FILE with the path of a text file. The code stays in memory and is never printed or saved. Without it that step is
skipped with a clear message, and the same path is still tested with the simulated tutor."""
import json
import os
import shutil
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from _browser_helper import lingua_handler

ROOT = Path(__file__).resolve().parent.parent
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
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
results = []
LIVE = os.environ.get("LINGUA_LIVE_URL", "https://lingua-ai-tutor-io4n.netlify.app").rstrip("/")


def access_code():
    path = os.environ.get("LINGUA_ACCESS_CODE_FILE", "")
    if path and Path(path).is_file():
        return Path(path).read_text(encoding="utf8").strip()
    return os.environ.get("LINGUA_ACCESS_CODE", "").strip()


ACCESS = access_code()


def hide(text):
    return str(text).replace(ACCESS, "[hidden]") if ACCESS else str(text)


def check(name, ok, detail=""):
    results.append((name, bool(ok)))
    print(("PASS" if ok else "FAIL") + " | " + name + ((" | " + hide(detail)[:400]) if detail != "" and not ok else ""))


def chrome_path():
    for n in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"):
        if shutil.which(n):
            return shutil.which(n)
    return None


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


httpd = ThreadingHTTPServer(("127.0.0.1", 0), lingua_handler(_lingua_web_dir()))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{httpd.server_address[1]}/index.html"

STUBS = """
window.__said = [];
Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
  getVoices: () => [{ lang: 'en-US', name: 'Test' }], cancel() {},
  speak(u) { window.__said.push({ text: u.text, rate: u.rate }); setTimeout(() => u.onend && u.onend({}), 30); } } });
window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.rate = 1; } };
"""
SEED = """async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('lingua_ai_db', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const profile = { id: 'adult', kind: 'adult', created: 1, settings: { accent: 'us', theme: 'dark', lang: 'fa', showFa: true, speed: 'normal' },
    placement: { estimate: 'c2', at: 2 }, startLevel: 'a1', placementPromptDismissed: true,
    lessons: { 'a1-s3-l1': { done: true, at: 7, score: 90 }, 'c2-s2-l1': { done: true, at: 8, score: 80 }, 'a1-s1-l1': { done: true, at: 4, score: 80 }, 'pre-a1-s1-l1': { done: true, at: 3, score: 90 } },
    masterLessons: { 'a1-s3-l1': { examScore: 9, passed: true, examAt: 7, free: { 'ex-13': { passed: true, correct: true, at: 6 } } }, 'c2-s2-l1': { examScore: 8, passed: true, examAt: 8 } },
    masterSrs: { 'm:a1-s3-l1:ex-3': { lessonId: 'a1-s3-l1', prompt: 'کلمهٔ انگلیسی برنج را بنویس.', right: 'rice', explain: 'rice', ef: 2.5, interval: 0, reps: 0, due: 1, lapses: 1, added: 1 },
      'm:pre-a1-s1-review:rev-3': { lessonId: 'pre-a1-s1-review', prompt: 'کامل کن: My name ___ Sara.', right: 'is', explain: 'is', ef: 2.5, interval: 0, reps: 0, due: 1, lapses: 1, added: 1 },
      'm:pre-a1-s2-review:rev-1': { lessonId: 'pre-a1-s2-review', prompt: 'به انگلیسی بنویس: شب بخیر.', right: 'Good night', explain: 'Good night', ef: 2.5, interval: 0, reps: 0, due: 1, lapses: 1, added: 1 },
      'm:pre-a1-s3-review:rev-1': { lessonId: 'pre-a1-s3-review', prompt: 'به انگلیسی بنویس: پنج', right: 'five', explain: 'five', ef: 2.5, interval: 0, reps: 0, due: 1, lapses: 1, added: 1 },
      'm:pre-a1-s4-review:rev-1': { lessonId: 'pre-a1-s4-review', prompt: 'به انگلیسی بنویس: برادر', right: 'brother', explain: 'brother', ef: 2.5, interval: 0, reps: 0, due: 1, lapses: 1, added: 1 } },
    quizzes: {}, exams: {}, srs: {}, skills: {}, weak: {}, activity: {}, examHistory: [], xp: 140, customOldField: { keep: 'me' } };
  await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(profile, 'profile:adult'); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  localStorage.setItem('old_key', 'old_value');
}"""
READ = """async () => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open('lingua_ai_db', 1); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  return await new Promise((res, rej) => { const q = db.transaction('kv', 'readonly').objectStore('kv').get('profile:adult'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}"""

A1, C2 = "a1-s3-l1", "c2-s2-l1"
PRE = tuple(f"pre-a1-s{u}-l{n}" for u in (1, 2, 3, 4) for n in (1, 2, 3))
A1ALL = tuple(f"a1-s{u}-l{n}" for u in (1, 2, 3, 4, 5, 6) for n in (1, 2, 3))
DEEP = (C2,) + PRE + A1ALL
errors, calls = [], []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=chrome_path(), headless=True, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 420, "height": 900})
    page.on("pageerror", lambda e: errors.append("pageerror " + str(e)))
    page.on("console", lambda m: errors.append("console " + m.text) if m.type == "error" and "favicon" not in str((m.location or {}).get("url", "")) else None)
    page.add_init_script(STUBS)
    page.goto(BASE)
    page.wait_for_selector("[data-profile]")
    page.evaluate(SEED)
    page.reload()
    page.click('[data-profile="adult"]')
    page.wait_for_timeout(400)
    ev = page.evaluate
    prof = lambda: ev(READ)
    part = lambda i: page.click(f'[data-master="part"][data-i="{i}"] >> nth=0')
    opened = lambda name: page.locator(f'[data-master-part="{name}"]').count() == 1

    def shot(name, full=True):
        if SHOTS:
            SHOTS.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(SHOTS / (name + ".png")), full_page=full)

    def lesson(lid):
        ev(f'window.LinguaMasterDebug.open("{lid}")')

    def exercise(lid, i):
        ev(f'window.LinguaMasterDebug.openAt("{lid}", 4, {i})')

    def index(lid, js):
        return ev(f'window.LinguaMasterDebug.lessons["{lid}"].exercises.map((q, i) => [q, i]).filter(([q]) => {js}).map(x => x[1])')

    def answer(lid, i, good=True):
        q = ev(f'window.LinguaMasterDebug.lessons["{lid}"].exercises[{i}]')
        exercise(lid, i)
        if q["kind"] == "mcq":
            page.click(f'[data-master="choice"][data-i="{q["answer"] if good else (q["answer"] + 1) % len(q["options"])}"]')
        elif q["kind"] == "order":
            for w in q["answerText"].split(" "):
                ev("""w => [...document.querySelectorAll('[data-master="pick"]:not([disabled])')].find(b => b.textContent === w).click()""", w)
        else:
            page.fill("#master-ans", (q.get("answers") or [q.get("model")])[0])
        page.click('[data-master="check-ex"]')
        page.wait_for_selector("[data-free-result]")
        return page.get_attribute("[data-free-result]", "data-free-result")

    def write(lid, i, text):
        exercise(lid, i)
        if page.locator('[data-master="retry-ex"]').count():  # an answer that waits for the tutor is shown again
            page.click('[data-master="retry-ex"]')
        page.fill("#master-ans", text)
        page.click('[data-master="check-ex"]')
        page.wait_for_function("document.querySelector('[data-free-result]') && document.querySelector('[data-free-result]').dataset.freeResult !== 'waiting'")
        return page.get_attribute("[data-free-result]", "data-free-result")

    def tutor(correct, feedback):
        page.unroute("**/tutor")
        def go(route):
            calls.append(json.loads(route.request.post_data))
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "correct": correct, "feedbackFa": feedback, "modelAnswer": "MODEL FROM TUTOR", "reply": "x"}))
        page.route("**/tutor", go)

    def code(value):
        ev("v => { const c = window.LinguaPhase3Debug.onlineCfg; c.url = location.origin; c.code = v; }", value)

    code("")
    before = prof()

    # ---------- every section of every rebuilt lesson ----------
    names = ["goal", "explain", "examples", "mistakes", "exercises", "dialogue", "produce", "exam"]
    for lid in DEEP:
        lesson(lid)
        ok = []
        for i, n in enumerate(names + ["reading"]):
            part(i)
            ok.append(opened(n))
            shot(f"{lid}-{n}")
        check(lid + ": all 9 sections open", all(ok), ok)
        order = ev("[...document.querySelectorAll('.master-tabs [data-i]')].map(b => +b.dataset.i)")
        check(lid + ": the reading section comes right after the dialogue", order == [0, 1, 2, 3, 4, 5, 8, 6, 7], order)
        part(5)
        page.click('button.pri[data-master="part"]')
        check(lid + ": Next goes from the dialogue to the reading text", opened("reading"))

        # listening stages, audio, word lookup, translation, questions
        box = page.locator('[data-master-part="reading"]')
        check(lid + ": first stage hides the text (blind listening)", box.get_attribute("data-wc-stage") == "1" and not box.locator(".wc-en").first.is_visible())
        ev("window.__said = []")
        page.click('[data-master="read-play"][data-slow="0"]')
        count = ev(f'window.LinguaMasterDebug.lessons["{lid}"].readingPassage.paragraphs.length')
        page.wait_for_function(f"window.__said.length >= {count}", timeout=15000)
        said = ev("window.__said.map(x => x.text)")
        full = ev(f'window.LinguaMasterDebug.lessons["{lid}"].readingPassage.paragraphs.map(p => p.map(x => x.en).join(" "))')
        check(lid + ": Play reads the whole text, paragraph by paragraph", said == full, len(said))
        ev("window.__said = []")
        page.click('[data-master="read-play"][data-slow="1"]')
        page.wait_for_function("window.__said.length >= 1")
        check(lid + ": slow playback works", ev("window.__said[0].rate") < 0.8)
        page.click('[data-master="read-stop"]')
        page.click('[data-wc="stage"][data-n="2"]')
        check(lid + ": stage 2 shows English only", box.locator(".wc-en").first.is_visible() and not box.locator(".wc-fa").first.is_visible())
        page.click('[data-wc="stage"][data-n="3"]')
        check(lid + ": stage 3 shows the Persian translation", box.locator(".wc-fa").first.is_visible())
        box.locator(".wc-en .wc-w").nth(5).click()
        check(lid + ": tapping a word opens its meaning with the sentence translation", page.locator("#wc-overlay-sheet").count() == 1 and page.locator("#wc-overlay-sheet .wc-ctx").count() >= 1)
        ev("document.getElementById('wc-overlay-sheet').remove()")
        unknown = ev(f'''() => {{ const t = window.LinguaMasterDebug.lessons["{lid}"].readingPassage.paragraphs.flat().map(x => x.en).join(" ").match(/[A-Za-z]+(?:'[a-z]+)?/g); return [...new Set(t)].filter(w => !window.LinguaWC.lookup(w).fa); }}''')
        check(lid + ": every word of the text has an offline Persian meaning", not unknown, unknown)
        shot(lid + "-reading-open")
        qs = ev(f'window.LinguaMasterDebug.lessons["{lid}"].readingPassage.questions')
        for qi, q in enumerate(qs):
            page.click(f'[data-master="comp"][data-sec="reading"][data-q="{qi}"][data-i="{q["answer"] if qi else (q["answer"] + 1) % len(q["options"])}"]')
        check(lid + ": reading questions are graded one by one", page.locator('[data-master-part="reading"] .feedback.good').count() == len(qs) - 1 and page.locator('[data-master-part="reading"] .feedback.wrong').count() == 1)
        srs = prof()["masterSrs"]
        check(lid + ": a wrong reading answer goes to review and the Mistake Bank", f"m:{lid}:v2-read-0" in srs and any(m["src"] == "reading" and m["lessonId"] == lid for m in prof()["wc"]["mistakes"].values()))
        part(5)
        dq = ev(f'window.LinguaMasterDebug.lessons["{lid}"].dialogue.questions')
        for qi, q in enumerate(dq):
            page.click(f'[data-master="comp"][data-sec="dialogue"][data-q="{qi}"][data-i="{q["answer"]}"]')
        check(lid + ": dialogue questions work separately", page.locator('[data-master-part="dialogue"] .feedback.good').count() == len(dq))

        # every exercise, with its own right answer
        n = ev(f'window.LinguaMasterDebug.lessons["{lid}"].exercises.length')
        res = [answer(lid, i) for i in range(n)]
        kinds = ev(f'window.LinguaMasterDebug.lessons["{lid}"].exercises.map(q => q.kind)')
        check(lid + ": every exercise accepts its key, open tasks stay unmarked offline", all(r == ("self-check" if k == "free" else "correct") for r, k in zip(res, kinds)), list(zip(kinds, res)))
        page.wait_for_timeout(50)

    # ---------- explanation, vocabulary, advanced tasks ----------
    lesson(C2); part(1)
    en_keys = ev("[...document.querySelectorAll('[data-explain-en]')].map(x => x.dataset.explainEn)")
    check(C2 + ": simple English explanation stands next to the Persian one", {"meaning", "when", "rules", "contrast", "vocab", "near"} <= set(en_keys), en_keys)
    check(C2 + ": collocations and near-synonym contrasts are shown", page.locator("[data-vocab]").count() >= 5 and page.locator("[data-near]").count() >= 3)
    lesson(A1); part(1)
    check(A1 + ": no English explanation at A1, but usage and contrasts are taught", page.locator("[data-explain-en]").count() == 0 and page.locator("[data-vocab]").count() >= 5 and page.locator("[data-near]").count() >= 2)
    for sk in ("rewrite", "tone", "inference", "summary", "error_correction", "argumentation"):
        i = index(C2, f'q.skill === "{sk}"')
        exercise(C2, i[0])
        check(C2 + ": advanced task is shown with its label: " + sk, page.get_attribute('[data-master-part="exercises"]', "data-skill") == sk)
        shot(C2 + "-task-" + sk)
    code("test")
    for sk in ("rewrite", "summary", "argumentation"):
        i = index(C2, f'q.skill === "{sk}"')[0]
        model = ev(f'window.LinguaMasterDebug.lessons["{C2}"].exercises[{i}].model')
        tutor(True, "بازخورد خوب"); good = write(C2, i, model)
        sent = calls[-1]
        tutor(False, "بازخورد بد"); bad = write(C2, i, model)
        check(C2 + ": the online tutor grades the open task both ways: " + sk, (good, bad) == ("correct", "wrong") and "بازخورد بد" in page.inner_text("[data-free-result]"))
        check(C2 + ": the request fits the server limit and carries the whole answer: " + sk, sent["mode"] == "grade_free" and all(len(m["content"]) <= 1500 for m in sent["messages"]) and model in sent["messages"][-1]["content"], [len(m["content"]) for m in sent["messages"]])

    # ---------- translation: different from the key ----------
    OLD = "a2-s1-l1"
    for lid, alt, bad in ((A1, "I would like bread and one apple.", "I want bread and two apples."), (C2, "Our guide talked so much that no one ever reached the final question.", "Our guide was so quiet that everybody reached the last question."), (OLD, "My home town is Kermanshah in Iran", "Kermanshah is a big doctor")):
        i = index(lid, 'window.LinguaMasterDebug.isSemantic(q) && !q.skill')[0]
        code("test")
        n = len(calls)
        tutor(True, "معنی همان است."); r = write(lid, i, alt)
        q = ev(f'window.LinguaMasterDebug.lessons["{lid}"].exercises[{i}]')
        check(lid + ": online, a valid different translation becomes correct", r == "correct" and len(calls) == n + 1 and q["prompt"] in calls[-1]["messages"][0]["content"] and q["show"] in calls[-1]["messages"][0]["content"] and alt in calls[-1]["messages"][-1]["content"])
        tutor(False, "معنی عوض شده است."); r = write(lid, i, bad)
        key = f"m:{lid}:" + ("v2-" if ev(f'!!window.LinguaMasterDebug.lessons["{lid}"].deepV2') else "") + f"ex-{i}"
        p = prof()
        check(lid + ": online, a wrong translation is wrong and goes to review and the Mistake Bank", r == "wrong" and "معنی عوض شده" in page.inner_text("[data-free-result]") and key in p["masterSrs"] and any(m["lessonId"] == lid and q["prompt"] in m["q"]["prompt"] for m in p["wc"]["mistakes"].values()))
        n = len(calls)
        check(lid + ": an exact key is accepted without asking the tutor", write(lid, i, q["answers"][0]) == "correct" and len(calls) == n)
        code("")
        snap = lambda: (len(prof()["masterSrs"]), prof()["masterSrs"].get(key), len(prof()["wc"]["mistakes"]))
        was = snap()
        r = write(lid, i, alt)
        text = page.inner_text("[data-free-result]")
        check(lid + ": offline, it is neither right nor wrong, the model is shown and nothing is recorded", r == "unverified" and "✅" not in text and "❌" not in text and q["show"] in text and snap() == was, text)
        if lid == C2: shot("translation-offline")
        page.click('[data-master="retry-ex"]')
        check(lid + ": the learner can try again with the text kept", page.input_value("#master-ans") == alt)
    page.unroute("**/tutor")
    page.route("**/tutor", lambda r: r.fulfill(status=503, content_type="application/json", body='{"ok":false}'))
    code("test")
    mark = len(errors)
    i = index(A1, 'window.LinguaMasterDebug.isSemantic(q)')[0]
    r = write(A1, i, "I would like bread and one apple.")
    page.wait_for_timeout(80)
    check("tutor failure gives the neutral notice, not a wrong mark", r == "unverified")
    del errors[mark:]  # the browser itself logs the simulated 503
    tutor(True, "درست است.")
    page.click('[data-master="recheck-ex"]')
    page.wait_for_selector('[data-free-result="correct"]')
    check("the same answer can be checked later, when the tutor is back", True)
    n = len(calls)
    check("Persian text and gibberish are not sent to the tutor", write(A1, i, "من نان می‌خواهم") == "wrong" and write(A1, i, "xkcd bzzt qwrt") == "wrong" and len(calls) == n)

    # ---------- exam ----------
    FINALS = ev("Object.keys(window.LinguaMasterDebug.finals)")

    def go(to):
        ev("""to => { const b = document.createElement('button'); b.dataset.go = to; document.body.appendChild(b); b.click(); b.remove(); }""", to)

    def open_final(level):
        go("level:" + level)
        page.click(f'[data-final-card="{level}"] [data-master="open-final"]')

    def restart():
        """closes the app page and opens it again, like the learner coming back later"""
        page.reload()
        page.click('[data-profile="adult"]')
        page.wait_for_timeout(500)

    def exam(lid, free_text, online, wrong=0, mode=None):
        """free_text: one text for every translation, or {question number: text}; wrong: how many questions get a wrong answer"""
        if mode is None: code("test" if online else "")
        if lid in FINALS:
            open_final(lid)
            page.click('[data-master="final-begin"], [data-master="exam-retry"]')
        else:
            lesson(lid); part(7)
            if page.locator('[data-master="exam-retry"]').count(): page.click('[data-master="exam-retry"]')
        for n, q in enumerate(ev("id => (window.LinguaMasterDebug.finals[id] || window.LinguaMasterDebug.lessons[id]).exam", lid)):
            page.wait_for_selector('[data-master="exam-next"]:not([disabled])')
            if q["kind"] == "mcq":
                page.click(f'[data-master="exam-choice"][data-i="{(q["answer"] + (n < wrong)) % len(q["options"])}"]')
            elif q["kind"] == "order":
                for w in q["answerText"].split(" ")[:1 if n < wrong else None]:
                    ev("""w => [...document.querySelectorAll('[data-master="exam-pick"]:not([disabled])')].find(b => b.textContent === w).click()""", w)
            else:
                semantic = ev("q => window.LinguaMasterDebug.isSemantic(q)", q)
                text = free_text.get(n) if isinstance(free_text, dict) else free_text
                page.fill("#master-exam-ans", "zz" if n < wrong else text if semantic and text else q["answers"][0])
            now = ev("window.LinguaMasterDebug.state().exam.i")
            page.click('[data-master="exam-next"]')
            page.wait_for_function(f"window.LinguaMasterDebug.state().exam.done || window.LinguaMasterDebug.state().exam.i > {now}")
        page.wait_for_function("window.LinguaMasterDebug.state().exam.done && !document.querySelector('[data-master=\"exam-next\"]')")
        return ev("({ c: window.LinguaMasterDebug.state().exam.correct, u: window.LinguaMasterDebug.state().exam.answers.filter(a => a.unverified).length })")

    for lid in DEEP:
        check(lid + ": the exam gives 10 of 10 for the keys", exam(lid, "", False) == {"c": 10, "u": 0})
        sem = ev(f'window.LinguaMasterDebug.lessons["{lid}"].exam.filter(q => window.LinguaMasterDebug.isSemantic(q)).length')
        cards = len(prof()["masterSrs"])
        r = exam(lid, "This is my own different sentence", False)
        check(lid + ": offline exam lists unverified translations without calling them wrong", r == {"c": 10 - sem, "u": sem} and page.locator("[data-exam-unverified]").count() == 1 and len(prof()["masterSrs"]) == cards, r)
        shot(lid + "-exam-unverified")
        code("test"); tutor(True, "درست است.")
        page.click('[data-master="exam-recheck"]')
        page.wait_for_function("window.LinguaMasterDebug.state().exam.correct === 10 && !document.querySelector('[data-exam-unverified]')")
        check(lid + ": they can be checked online later and then count", page.locator("[data-exam-unverified]").count() == 0)
    tutor(True, "درست است.")
    check("an online exam accepts valid different translations", exam(A1, "This is my own different sentence", True)["c"] == 10)

    # ---------- answers written offline, checked after the app was closed ----------
    # real alternative wordings: not in the answer key, but right
    LATER = {"pre-a1-s1-l2": {7: "How is queen spelled?", 8: "I am called Hana."}, "pre-a1-s2-l3": {7: "How are you doing, Roya?", 8: "I am not too bad, thanks, Hana."}}
    WRONG = {"pre-a1-s1-l2": {8: "Your name is Hana."}, "pre-a1-s2-l3": {7: "How old are you, Roya?"}}

    def later(lid, answers, real, want_ok):
        tag = lid + (": REAL online tutor" if real else ": simulated tutor") + (", right sentences: " if want_ok else ", a wrong sentence: ")
        sem = len(answers)
        mark = len(errors)
        page.unroute("**/tutor")
        ev("c => { const o = window.LinguaPhase3Debug.onlineCfg; o.url = c.url; o.code = c.code; }", {"url": LIVE if real else BASE, "code": ACCESS if real else "test"})
        page.context.set_offline(True)
        r = exam(lid, answers, False, mode="network off")
        page.context.set_offline(False)
        del errors[mark:]  # the browser logs the blocked request itself
        p = prof()
        check(tag + "written with the network off: waiting, not right and not wrong", r == {"c": 10 - sem, "u": sem} and p["masterLessons"][lid]["examScore"] == 10 - sem and len(p["masterPending"][lid]["exam"]["answers"]) == 10, r)
        restart()
        lesson(lid); part(7)
        texts = ev("window.LinguaMasterDebug.state().exam ? window.LinguaMasterDebug.state().exam.answers.filter(a => a.unverified).map(a => a.text) : []")
        check(tag + "still waiting after the app was closed and opened", texts == list(answers.values()), texts)
        go("level:pre-a1")
        check(tag + "the level page lists the waiting exam", page.locator(f'[data-master="open-pending"][data-id="{lid}"]').count() == 1)
        page.click(f'[data-master="open-pending"][data-id="{lid}"]')
        page.wait_for_selector('[data-master="exam-recheck"]')
        got = []
        if real:
            ev("c => { const o = window.LinguaPhase3Debug.onlineCfg; o.url = c.url; o.code = c.code; }", {"url": LIVE, "code": ACCESS})
            def seen(res):  # only the status and the verdict, never the request
                if res.url == LIVE + "/tutor" and res.request.method == "POST":
                    got.append(res)
            page.on("response", seen)
        else:
            code("test"); tutor(want_ok, "بررسی شد.")
        for _ in range(4):
            page.click('[data-master="exam-recheck"]')
            page.wait_for_function("!window.LinguaMasterDebug.state().exam.busy", timeout=120000)
            left = ev("window.LinguaMasterDebug.state().exam.answers.filter(a => a.unverified).length")
            if not left: break
            page.wait_for_timeout(4000)
        page.wait_for_timeout(300)
        if real:
            page.remove_listener("response", seen)
            verdicts = [{"status": x.status, "correct": (x.json() if x.ok else {}).get("correct")} for x in got]
            print("INFO | " + tag + hide(json.dumps({"sent": list(answers.values()), "answers of the live tutor": verdicts, "score before": 10 - sem, "score after": ev("window.LinguaMasterDebug.state().exam.correct")}, ensure_ascii=False)))
            check(tag + "every sentence was graded by the live /tutor", left == 0 and len([v for v in verdicts if v["status"] == 200]) >= sem, verdicts)
        code("")
        p = prof()
        want = 10 if want_ok else 10 - sem
        check(tag + ("they count: the saved score goes from " + str(10 - sem) + " to 10" if want_ok else "it stays without a mark, score " + str(want)), left == 0 and p["masterLessons"][lid]["examScore"] == want and "exam" not in p.get("masterPending", {}).get(lid, {}) and p["lessons"][lid]["score"] >= want * 10, p["masterLessons"][lid])
        if not want_ok:
            check(tag + "it goes to review", any(k.startswith(f"m:{lid}:v2-exam-") for k in p["masterSrs"]))

    for lid in LATER:
        later(lid, LATER[lid], False, True)
        later(lid, WRONG[lid], False, False)
    if ACCESS:
        for lid in LATER:
            later(lid, LATER[lid], True, True)
            later(lid, WRONG[lid], True, False)
    else:
        print("SKIP | the REAL online tutor step was skipped: no access code (set LINGUA_ACCESS_CODE or LINGUA_ACCESS_CODE_FILE). The simulated tutor covered the same path.")

    # an exercise answer waits in the same way
    lid = "pre-a1-s4-l3"
    i = index(lid, 'window.LinguaMasterDebug.isSemantic(q)')[0]
    code("")
    check("an exercise answer written offline is not marked", write(lid, i, "He is called Reza.") == "unverified")
    page.wait_for_timeout(300)
    restart()
    exercise(lid, i)
    check("the exercise answer is still there after the app was closed", page.get_attribute("[data-free-result]", "data-free-result") == "unverified" and "He is called Reza." in ev("window.LinguaMasterDebug.state().exState.text"))
    code("test"); tutor(True, "درست است.")
    page.click('[data-master="recheck-ex"]')
    page.wait_for_selector('[data-free-result="correct"]')
    page.wait_for_timeout(300)
    check("the exercise answer counts after the online check and no longer waits", str(i) not in prof().get("masterPending", {}).get(lid, {}).get("ex", {}))

    # ---------- final exam of the level ----------
    code("")
    F = ev('window.LinguaMasterDebug.finals["pre-a1"]')
    n = len(F["exam"])
    go("level:pre-a1")
    rows = page.locator(".level .stage")
    check("final exam: its card comes right after unit 4 and is the only final exam on the page", rows.count() == 5 and rows.nth(4).locator('[data-final-card="pre-a1"]').count() == 1 and page.locator("[data-exam], [data-final-card]").count() == 1)
    shot("pre-a1-level-final-card")
    open_final("pre-a1")
    text = page.inner_text("[data-final-intro]")
    check("final exam: the first page shows 20 questions and the 80% rule", n == 20 and "۲۰" in text and "۸۰٪" in text and "۱۶" in text, text)
    shot("pre-a1-final-intro")
    page.click('[data-master="final-begin"]')
    shot("pre-a1-final-question")
    keys = ("lessons", "masterLessons", "quizzes", "customOldField", "placement")
    was = {k: prof().get(k) for k in keys}
    r = exam("pre-a1", "", False, wrong=5)
    p = prof()
    check("final exam: 15 of 20 (75%) fails", r["c"] == 15 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["pre-a1"]["passed"] is False and p["masterFinals"]["pre-a1"]["best"] == 75 and not p["exams"].get("pre-a1", {}).get("passed"), r)
    shot("pre-a1-final-75-fail")
    r = exam("pre-a1", "", False, wrong=4)
    p = prof()
    check("final exam: 16 of 20 (80%) passes", r["c"] == 16 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["pre-a1"]["passed"] is True and p["masterFinals"]["pre-a1"]["best"] == 80, r)
    shot("pre-a1-final-80-pass")
    r = exam("pre-a1", "", False)
    p = prof()
    check("final exam: 20 of 20 for the keys, attempts and history are saved once each", r["c"] == 20 and p["masterFinals"]["pre-a1"]["best"] == 100 and p["masterFinals"]["pre-a1"]["attempts"] == 3 and [round(h["score"]) for h in p["examHistory"]] == [75, 80, 100], p["examHistory"])
    r = exam("pre-a1", "", False, wrong=20)
    p = prof()
    check("final exam: a bad retry never removes the pass or the best score", r["c"] == 0 and p["masterFinals"]["pre-a1"]["passed"] is True and p["masterFinals"]["pre-a1"]["best"] == 100)
    r = exam("pre-a1", "This is my own different sentence", False)
    sem = sum(1 for q in F["exam"] if ev("q => window.LinguaMasterDebug.isSemantic(q)", q))
    check("final exam: different offline translations wait and are not marked", r == {"c": n - sem, "u": sem} and sem > 0, r)
    restart()
    open_final("pre-a1")
    code("test"); tutor(True, "درست است.")
    page.click('[data-master="exam-recheck"]')
    page.wait_for_function("window.LinguaMasterDebug.state().exam.correct === 20")
    page.wait_for_timeout(300)
    p = prof()
    check("final exam: they count after the later online check, without a new attempt", p["masterFinals"]["pre-a1"]["last"] == 100 and p["masterFinals"]["pre-a1"]["attempts"] == 5 and len(p["examHistory"]) == 5 and "pre-a1-final" not in p.get("masterPending", {}), p["masterFinals"])
    code("")
    check("final exam: earlier saved progress is unchanged", {k: prof().get(k) for k in keys} == was)
    check("final exam: a pass before the units are finished does not confirm the level yet", not prof()["exams"].get("pre-a1", {}).get("passed"))
    # the learner finishes every lesson and stage of the level afterwards
    done = """async () => { const db = await new Promise(r => { const q = indexedDB.open('lingua_ai_db'); q.onsuccess = () => r(q.result); });
      const p = await new Promise(r => { const q = db.transaction('kv').objectStore('kv').get('profile:adult'); q.onsuccess = () => r(q.result); });
      for (const u of [1, 2, 3, 4]) { p.quizzes['pre-a1-s' + u] = { passed: true, best: 90, attempts: 1, last: 90 }; for (const l of [1, 2, 3]) { const id = 'pre-a1-s' + u + '-l' + l; p.lessons[id] = p.lessons[id] || { done: true, at: 9, score: 80 }; } }
      await new Promise(r => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(p, 'profile:adult'); t.oncomplete = r; }); }"""
    ev(done)
    restart()
    go("level:pre-a1")
    page.wait_for_timeout(500)
    p = prof()
    check("final exam: when all four units are finished the earlier pass confirms Pre-A1", p["exams"].get("pre-a1", {}).get("passed") is True and p["exams"]["pre-a1"]["best"] == 100 and len(p["examHistory"]) == 5, p["exams"])
    ev("document.querySelectorAll('#levelup-modal').forEach(x => x.remove())")
    ev("""() => { const b = document.createElement('button'); b.dataset.exam = 'pre-a1'; document.body.appendChild(b); b.click(); b.remove(); }""")
    check("final exam: the exam button of the home page opens the same exam", page.locator('[data-final-intro="pre-a1"]').count() == 1)

    # ---------- alphabet and the unit reviews of the rebuilt Pre-A1 units ----------
    code("")
    lesson(PRE[0]); part(1)
    text = page.inner_text('[data-master-part="explain"]')
    abc = ev('window.LinguaMasterDebug.lessons["pre-a1-s1-l1"].alphabet.flatMap(g => g.letters)')
    check("the first lesson shows all 26 letters with small form, name and word", len(abc) == 26 and all(x["upper"] in text and x["lower"] in text and x["nameFa"] in text and x["word"] in text for x in abc))
    look = lambda w: ev("w => window.LinguaWC.lookup(w).fa", w)
    check("tapping a letter or a spelled name shows the letter names", look("B") == "نام حرف: بی" and look("N-I-M-A") == "حرف‌به‌حرف: اِن، آی، اِم، اِی" and look("a") == look("A") and "نام حرف" not in look("I"), [look("B"), look("N-I-M-A"), look("a"), look("I")])
    for lid in PRE:
        lesson(lid); part(1)
        check(lid + ": usage notes and near-word contrasts are shown", page.locator("[data-vocab]").count() >= 5 and page.locator("[data-near]").count() >= 3)

    def unit_review(right, unit="pre-a1-s1"):
        ev("""u => { const b = document.createElement('button'); b.dataset.master = 'open-review'; b.dataset.unit = u; document.body.appendChild(b); b.click(); b.remove(); }""", unit)
        page.wait_for_selector('[data-master-part="unit-review"]')
        for qi, q in enumerate(ev('u => window.LINGUA_MASTER_REVIEWS[u].questions', unit)):
            if q["kind"] == "mcq":
                page.click(f'[data-master="rev-choice"][data-q="{qi}"][data-i="{q["answer"] if right else (q["answer"] + 1) % len(q["options"])}"]')
            elif q["kind"] == "order":
                for w in q["answerText"].split(" ") if right else q["words"][:1]:
                    ev("""([w, qi]) => [...document.querySelectorAll('[data-master="rev-pick"][data-q="' + qi + '"]:not([disabled])')].find(b => b.textContent === w).click()""", [w, qi])
            else:
                page.fill(f"#rev-{qi}", q["answers"][0] if right else "zz")
            page.click(f'[data-master="rev-check"][data-q="{qi}"]')
            page.wait_for_function(f"!document.querySelector('[data-master=\"rev-check\"][data-q=\"{qi}\"]')")
        page.wait_for_timeout(200)
        return ev("Object.values(window.LinguaMasterDebug.state().comp).filter(c => c.ok).length")

    check("unit review: 8 of 8 for the keys", unit_review(True) == 8)
    check("unit review: wrong answers are marked wrong", unit_review(False) == 0)
    srs = prof()["masterSrs"]
    check("unit review: new review cards do not overwrite the old ones", "m:pre-a1-s1-review:v2-rev-3" in srs and srs["m:pre-a1-s1-review:rev-3"] == before["masterSrs"]["m:pre-a1-s1-review:rev-3"])
    check("an old unit-review mistake keeps its own question", any(m["q"]["prompt"] == "کامل کن: My name ___ Sara." and m["q"]["right"] == "is" for m in prof()["wc"]["mistakes"].values()))
    shot("pre-a1-s1-review")
    check("unit 2 review: 8 of 8 for the keys", unit_review(True, "pre-a1-s2") == 8)
    check("unit 2 review: wrong answers are marked wrong", unit_review(False, "pre-a1-s2") == 0)
    srs = prof()["masterSrs"]
    check("unit 2 review: new review cards do not overwrite the old ones", "m:pre-a1-s2-review:v2-rev-1" in srs and srs["m:pre-a1-s2-review:rev-1"] == before["masterSrs"]["m:pre-a1-s2-review:rev-1"])
    shot("pre-a1-s2-review")
    check("unit 3 review: 8 of 8 for the keys", unit_review(True, "pre-a1-s3") == 8)
    check("unit 3 review: wrong answers are marked wrong", unit_review(False, "pre-a1-s3") == 0)
    srs = prof()["masterSrs"]
    check("unit 3 review: new review cards do not overwrite the old ones", "m:pre-a1-s3-review:v2-rev-1" in srs and srs["m:pre-a1-s3-review:rev-1"] == before["masterSrs"]["m:pre-a1-s3-review:rev-1"])
    shot("pre-a1-s3-review")
    check("unit 4 review: 8 of 8 for the keys", unit_review(True, "pre-a1-s4") == 8)
    check("unit 4 review: wrong answers are marked wrong", unit_review(False, "pre-a1-s4") == 0)
    srs = prof()["masterSrs"]
    check("unit 4 review: new review cards do not overwrite the old ones", "m:pre-a1-s4-review:v2-rev-1" in srs and srs["m:pre-a1-s4-review:rev-1"] == before["masterSrs"]["m:pre-a1-s4-review:rev-1"])
    shot("pre-a1-s4-review")
    for lid in PRE[3:]:
        unknown = ev("""id => { const L = window.LinguaMasterDebug.lessons[id], bits = [], walk = x => { if (typeof x === 'string') bits.push(x); else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.entries(x).forEach(([k, v]) => { if (!['id', 'unit', 'level', 'kind', 'type', 'mistakes'].includes(k)) walk(v); }); }; walk(L);
          return [...new Set(bits.join(' ').match(/[A-Za-z]+(?:'[a-z]+)?/g))].filter(w => w.length > 1 && (!window.LinguaWC.lookup(w).fa || (window.LinguaWC.lookup(w).name && !/^(Ali|Sara|Tom|Ben|Sam|Dara|Omid|Kian|Roya|Hana|Anna|Zara|Parsa|Mina|Reza|Nima|Leila|Ahmadi|Rex|Zuzu)$/.test(w)))); }""", lid)
        check(lid + ": every word anywhere in the lesson can be looked up offline", not unknown, unknown)

    # ---------- A1 unit reviews and the A1 final exam ----------
    code("")
    for u in (1, 2, 3, 4, 5, 6):
        unit = f"a1-s{u}"
        check(f"A1 unit {u} review: 8 of 8 for the keys", unit_review(True, unit) == 8)
        check(f"A1 unit {u} review: wrong answers are marked wrong", unit_review(False, unit) == 0)
        shot(unit + "-review")
    F1 = ev('window.LinguaMasterDebug.finals["a1"]')
    n1 = len(F1["exam"])
    units1 = sorted({q.get("unit") for q in F1["exam"]})
    go("level:a1")
    rows = page.locator(".level .stage")
    check("A1 final exam: its card comes right after unit 6", rows.count() == 7 and rows.nth(6).locator('[data-final-card="a1"]').count() == 1, rows.count())
    check("A1 final exam: 24 new questions, four from each of the six units", n1 == 24 and units1 == ["a1-s1", "a1-s2", "a1-s3", "a1-s4", "a1-s5", "a1-s6"], units1)
    shot("a1-level-final-card")
    open_final("a1")
    text = page.inner_text("[data-final-intro]")
    check("A1 final exam: the first page shows 24 questions and the 80% rule", "۲۴" in text and "۸۰٪" in text and "۲۰" in text and "هر چهار بخش" not in text, text)
    shot("a1-final-intro")
    r = exam("a1", "", False, wrong=5)
    p = prof()
    check("A1 final exam: 19 of 24 fails", r["c"] == 19 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["a1"]["passed"] is False, r)
    r = exam("a1", "", False, wrong=4)
    p = prof()
    check("A1 final exam: 20 of 24 (about 83%) passes", r["c"] == 20 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["a1"]["passed"] is True, r)
    shot("a1-final-80-pass")
    r = exam("a1", "", False)
    check("A1 final exam: 24 of 24 for the keys", r["c"] == 24, r)

    # ---------- A2 unit reviews and the A2 final exam ----------
    code("")
    for u in (1, 2, 3, 4, 5, 6):
        unit = f"a2-s{u}"
        check(f"A2 unit {u} review: 8 of 8 for the keys", unit_review(True, unit) == 8)
        check(f"A2 unit {u} review: wrong answers are marked wrong", unit_review(False, unit) == 0)
        shot(unit + "-review")
    F2 = ev('window.LinguaMasterDebug.finals["a2"]')
    n2 = len(F2["exam"])
    units2 = sorted({q.get("unit") for q in F2["exam"]})
    # the next level opens only after the previous level's stages and its final exam are both passed
    ev("""async () => { const P = window.LinguaCore.P, lv = window.LinguaCore.levelById('a1');
      lv.stages.forEach(s => { P.quizzes[s.id] = Object.assign({}, P.quizzes[s.id], { passed: true }); s.lessons.forEach(l => { P.lessons[l.id] = Object.assign({}, P.lessons[l.id], { done: true }); }); });
      P.exams.a1 = Object.assign({}, P.exams.a1, { passed: true });
      await window.LinguaCore.save(); }""")
    go("path")
    page.wait_for_timeout(300)
    go("level:a2")
    rows = page.locator(".level .stage")
    check("A2 final exam: its card comes right after unit 6", rows.count() == 7 and rows.nth(6).locator('[data-final-card="a2"]').count() == 1, rows.count())
    check("A2 final exam: 24 new questions, four from each of the six units", n2 == 24 and units2 == ["a2-s1", "a2-s2", "a2-s3", "a2-s4", "a2-s5", "a2-s6"], units2)
    shot("a2-level-final-card")
    open_final("a2")
    text = page.inner_text("[data-final-intro]")
    check("A2 final exam: the first page shows 24 questions and the 80% rule", "۲۴" in text and "۸۰٪" in text and "۲۰" in text, text)
    shot("a2-final-intro")
    r = exam("a2", "", False, wrong=5)
    p = prof()
    check("A2 final exam: 19 of 24 fails", r["c"] == 19 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["a2"]["passed"] is False, r)
    r = exam("a2", "", False, wrong=4)
    p = prof()
    check("A2 final exam: 20 of 24 (about 83%) passes", r["c"] == 20 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["a2"]["passed"] is True, r)
    shot("a2-final-80-pass")
    r = exam("a2", "", False)
    check("A2 final exam: 24 of 24 for the keys", r["c"] == 24, r)


    # ---------- B1 unit reviews and the B1 final exam ----------
    code("")
    for u in (1, 2, 3, 4, 5, 6):
        unit = f"b1-s{u}"
        check(f"B1 unit {u} review: 8 of 8 for the keys", unit_review(True, unit) == 8)
        check(f"B1 unit {u} review: wrong answers are marked wrong", unit_review(False, unit) == 0)
        shot(unit + "-review")
    b1_ids = [f"b1-s{u}-l{l}" for u in range(1, 7) for l in range(1, 4)]
    b1_deep = ev("ids => ids.every(id => window.LinguaMasterDebug.lessons[id] && window.LinguaMasterDebug.lessons[id].deepV2)", b1_ids)
    b1_en = ev("ids => ids.every(id => { const e = window.LinguaMasterDebug.lessons[id].explain; return e && e.explanationEn && e.explanationEn.meaning; })", b1_ids)
    check("B1: all 18 lessons are Deep V2", b1_deep)
    check("B1: every lesson has a simple English explanation beside Persian", b1_en)
    F3 = ev('window.LinguaMasterDebug.finals["b1"]')
    n3 = len(F3["exam"])
    units3 = sorted({q.get("unit") for q in F3["exam"]})
    ev("""async () => { const P = window.LinguaCore.P;
      for (const id of ['a1', 'a2']) {
        const lv = window.LinguaCore.levelById(id);
        lv.stages.forEach(s => { P.quizzes[s.id] = Object.assign({}, P.quizzes[s.id], { passed: true }); s.lessons.forEach(l => { P.lessons[l.id] = Object.assign({}, P.lessons[l.id], { done: true }); }); });
        P.exams[id] = Object.assign({}, P.exams[id], { passed: true });
      }
      P.masterFinals = P.masterFinals || {};
      P.masterFinals.a2 = Object.assign({}, P.masterFinals.a2, { passed: true });
      await window.LinguaCore.save(); }""")
    go("path")
    page.wait_for_timeout(300)
    go("level:b1")
    rows = page.locator(".level .stage")
    check("B1 final exam: its card comes right after unit 6", rows.count() == 7 and rows.nth(6).locator('[data-final-card="b1"]').count() == 1, rows.count())
    check("B1 final exam: 24 new questions, four from each of the six units", n3 == 24 and units3 == ["b1-s1", "b1-s2", "b1-s3", "b1-s4", "b1-s5", "b1-s6"], units3)
    shot("b1-level-final-card")
    open_final("b1")
    text = page.inner_text("[data-final-intro]")
    check("B1 final exam: the first page shows 24 questions and the 80% rule", "۲۴" in text and "۸۰٪" in text and "۲۰" in text, text)
    shot("b1-final-intro")
    r = exam("b1", "", False, wrong=5)
    p = prof()
    check("B1 final exam: 19 of 24 fails", r["c"] == 19 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["b1"]["passed"] is False, r)
    r = exam("b1", "", False, wrong=4)
    p = prof()
    check("B1 final exam: 20 of 24 (about 83%) passes", r["c"] == 20 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["b1"]["passed"] is True, r)
    shot("b1-final-80-pass")
    r = exam("b1", "", False)
    check("B1 final exam: 24 of 24 for the keys", r["c"] == 24, r)

    # ---------- B2 unit reviews and the B2 final exam ----------
    code("")
    for u in (1, 2, 3, 4, 5, 6):
        unit = f"b2-s{u}"
        check(f"B2 unit {u} review: 8 of 8 for the keys", unit_review(True, unit) == 8)
        check(f"B2 unit {u} review: wrong answers are marked wrong", unit_review(False, unit) == 0)
        shot(unit + "-review")
    b2_ids = [f"b2-s{u}-l{l}" for u in range(1, 7) for l in range(1, 4)]
    b2_deep = ev("ids => ids.every(id => window.LinguaMasterDebug.lessons[id] && window.LinguaMasterDebug.lessons[id].deepV2)", b2_ids)
    b2_en = ev("ids => ids.every(id => { const e = window.LinguaMasterDebug.lessons[id].explain; return e && e.explanationEn && e.explanationEn.meaning; })", b2_ids)
    check("B2: all 18 lessons are Deep V2", b2_deep)
    check("B2: every lesson has a simple English explanation beside Persian", b2_en)
    for lid in b2_ids:
        unknown = ev("""id => { const L = window.LinguaMasterDebug.lessons[id];
          const t = L.readingPassage.paragraphs.flat().map(x => x.en).join(" ").match(/[A-Za-z]+(?:'[a-z]+)?/g) || [];
          return [...new Set(t)].filter(w => !window.LinguaWC.lookup(w).fa); }""", lid)
        check(lid + ": every word of the reading text has an offline Persian meaning", not unknown, unknown)
    F4 = ev('window.LinguaMasterDebug.finals["b2"]')
    n4 = len(F4["exam"])
    units4 = sorted({q.get("unit") for q in F4["exam"]})
    ev("""async () => { const P = window.LinguaCore.P;
      for (const id of ['a1', 'a2', 'b1']) {
        const lv = window.LinguaCore.levelById(id);
        lv.stages.forEach(s => { P.quizzes[s.id] = Object.assign({}, P.quizzes[s.id], { passed: true }); s.lessons.forEach(l => { P.lessons[l.id] = Object.assign({}, P.lessons[l.id], { done: true }); }); });
        P.exams[id] = Object.assign({}, P.exams[id], { passed: true });
      }
      P.masterFinals = P.masterFinals || {};
      P.masterFinals.a2 = Object.assign({}, P.masterFinals.a2, { passed: true });
      P.masterFinals.b1 = Object.assign({}, P.masterFinals.b1, { passed: true });
      await window.LinguaCore.save(); }""")
    go("path")
    page.wait_for_timeout(300)
    go("level:b2")
    rows = page.locator(".level .stage")
    check("B2 final exam: its card comes right after unit 6", rows.count() == 7 and rows.nth(6).locator('[data-final-card="b2"]').count() == 1, rows.count())
    check("B2 final exam: 24 new questions, four from each of the six units", n4 == 24 and units4 == ["b2-s1", "b2-s2", "b2-s3", "b2-s4", "b2-s5", "b2-s6"], units4)
    shot("b2-level-final-card")
    open_final("b2")
    text = page.inner_text("[data-final-intro]")
    check("B2 final exam: the first page shows 24 questions and the 80% rule", "۲۴" in text and "۸۰٪" in text and "۲۰" in text, text)
    shot("b2-final-intro")
    r = exam("b2", "", False, wrong=5)
    p = prof()
    check("B2 final exam: 19 of 24 fails", r["c"] == 19 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["b2"]["passed"] is False, r)
    r = exam("b2", "", False, wrong=4)
    p = prof()
    check("B2 final exam: 20 of 24 (about 83%) passes", r["c"] == 20 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["b2"]["passed"] is True, r)
    shot("b2-final-80-pass")
    r = exam("b2", "", False)
    check("B2 final exam: 24 of 24 for the keys", r["c"] == 24, r)

    # ---------- C1 unit reviews and the C1 final exam ----------
    code("")
    for u in (1, 2, 3, 4, 5):
        unit = f"c1-s{u}"
        check(f"C1 unit {u} review: 8 of 8 for the keys", unit_review(True, unit) == 8)
        check(f"C1 unit {u} review: wrong answers are marked wrong", unit_review(False, unit) == 0)
        shot(unit + "-review")
    c1_ids = [f"c1-s{u}-l{l}" for u in range(1, 6) for l in range(1, 4)]
    c1_deep = ev("ids => ids.every(id => window.LinguaMasterDebug.lessons[id] && window.LinguaMasterDebug.lessons[id].deepV2)", c1_ids)
    c1_en = ev("ids => ids.every(id => { const e = window.LinguaMasterDebug.lessons[id].explain; return e && e.explanationEn && e.explanationEn.meaning; })", c1_ids)
    check("C1: all 15 lessons are Deep V2", c1_deep)
    check("C1: every lesson has a simple English explanation beside Persian", c1_en)
    for lid in c1_ids:
        unknown = ev("""id => { const L = window.LinguaMasterDebug.lessons[id];
          const t = L.readingPassage.paragraphs.flat().map(x => x.en).join(" ").match(/[A-Za-z]+(?:'[a-z]+)?/g) || [];
          return [...new Set(t)].filter(w => !window.LinguaWC.lookup(w).fa); }""", lid)
        check(lid + ": every word of the reading text has an offline Persian meaning", not unknown, unknown)
    F4 = ev('window.LinguaMasterDebug.finals["c1"]')
    n4 = len(F4["exam"])
    units4 = sorted({q.get("unit") for q in F4["exam"]})
    ev("""async () => { const P = window.LinguaCore.P;
      for (const id of ['a1', 'a2', 'b1', 'b2']) {
        const lv = window.LinguaCore.levelById(id);
        lv.stages.forEach(s => { P.quizzes[s.id] = Object.assign({}, P.quizzes[s.id], { passed: true }); s.lessons.forEach(l => { P.lessons[l.id] = Object.assign({}, P.lessons[l.id], { done: true }); }); });
        P.exams[id] = Object.assign({}, P.exams[id], { passed: true });
      }
      P.masterFinals = P.masterFinals || {};
      P.masterFinals.a2 = Object.assign({}, P.masterFinals.a2, { passed: true });
      P.masterFinals.b1 = Object.assign({}, P.masterFinals.b1, { passed: true });
      P.masterFinals.b2 = Object.assign({}, P.masterFinals.b2, { passed: true });
      await window.LinguaCore.save(); }""")
    go("path")
    page.wait_for_timeout(300)
    go("level:c1")
    rows = page.locator(".level .stage")
    check("C1 final exam: its card comes right after unit 5", rows.count() == 6 and rows.nth(5).locator('[data-final-card="c1"]').count() == 1, rows.count())
    check("C1 final exam: 20 new questions, four from each of the five units", n4 == 20 and units4 == ["c1-s1", "c1-s2", "c1-s3", "c1-s4", "c1-s5"], units4)
    shot("c1-level-final-card")
    open_final("c1")
    text = page.inner_text("[data-final-intro]")
    check("C1 final exam: the first page shows 20 questions and the 80% rule", "۲۰" in text and "۸۰٪" in text and "۱۶" in text, text)
    shot("c1-final-intro")
    r = exam("c1", "", False, wrong=5)
    p = prof()
    check("C1 final exam: 15 of 20 fails", r["c"] == 15 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["c1"]["passed"] is False, r)
    r = exam("c1", "", False, wrong=4)
    p = prof()
    check("C1 final exam: 16 of 20 (80%) passes", r["c"] == 16 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["c1"]["passed"] is True, r)
    shot("c1-final-80-pass")
    r = exam("c1", "", False)
    check("C1 final exam: 20 of 20 for the keys", r["c"] == 20, r)


    # ---------- C2 unit reviews and the C2 final exam ----------
    code("")
    for u in (1, 2, 3, 4, 5):
        unit = f"c2-s{u}"
        check(f"C2 unit {u} review: 8 of 8 for the keys", unit_review(True, unit) == 8)
        check(f"C2 unit {u} review: wrong answers are marked wrong", unit_review(False, unit) == 0)
        shot(unit + "-review")
    c2_ids = [f"c2-s{u}-l{l}" for u in range(1, 6) for l in range(1, 4)]
    c2_deep = ev("ids => ids.every(id => window.LinguaMasterDebug.lessons[id] && window.LinguaMasterDebug.lessons[id].deepV2)", c2_ids)
    c2_en = ev("ids => ids.every(id => { const e = window.LinguaMasterDebug.lessons[id].explain; return e && e.explanationEn && e.explanationEn.meaning; })", c2_ids)
    check("C2: all 15 lessons are Deep V2", c2_deep)
    check("C2: every lesson has a simple English explanation beside Persian", c2_en)
    for lid in c2_ids:
        unknown = ev("""id => { const L = window.LinguaMasterDebug.lessons[id];
          const t = L.readingPassage.paragraphs.flat().map(x => x.en).join(" ").match(/[A-Za-z]+(?:'[a-z]+)?/g) || [];
          return [...new Set(t)].filter(w => !window.LinguaWC.lookup(w).fa); }""", lid)
        check(lid + ": every word of the reading text has an offline Persian meaning", not unknown, unknown)
    F5 = ev('window.LinguaMasterDebug.finals["c2"]')
    n5 = len(F5["exam"])
    units5 = sorted({q.get("unit") for q in F5["exam"]})
    ev("""async () => { const P = window.LinguaCore.P;
      for (const id of ['a1', 'a2', 'b1', 'b2', 'c1']) {
        const lv = window.LinguaCore.levelById(id);
        lv.stages.forEach(s => { P.quizzes[s.id] = Object.assign({}, P.quizzes[s.id], { passed: true }); s.lessons.forEach(l => { P.lessons[l.id] = Object.assign({}, P.lessons[l.id], { done: true }); }); });
        P.exams[id] = Object.assign({}, P.exams[id], { passed: true });
      }
      P.masterFinals = P.masterFinals || {};
      P.masterFinals.a2 = Object.assign({}, P.masterFinals.a2, { passed: true });
      P.masterFinals.b1 = Object.assign({}, P.masterFinals.b1, { passed: true });
      P.masterFinals.b2 = Object.assign({}, P.masterFinals.b2, { passed: true });
      P.masterFinals.c1 = Object.assign({}, P.masterFinals.c1, { passed: true });
      await window.LinguaCore.save(); }""")
    go("path")
    page.wait_for_timeout(300)
    go("level:c2")
    rows = page.locator(".level .stage")
    check("C2 final exam: its card comes right after unit 5", rows.count() == 6 and rows.nth(5).locator('[data-final-card="c2"]').count() == 1, rows.count())
    check("C2 final exam: 20 new questions, four from each of the five units", n5 == 20 and units5 == ["c2-s1", "c2-s2", "c2-s3", "c2-s4", "c2-s5"], units5)
    shot("c2-level-final-card")
    open_final("c2")
    text = page.inner_text("[data-final-intro]")
    check("C2 final exam: the first page shows 20 questions and the 80% rule", "۲۰" in text and "۸۰٪" in text and "۱۶" in text, text)
    shot("c2-final-intro")
    r = exam("c2", "", False, wrong=5)
    p = prof()
    check("C2 final exam: 15 of 20 fails", r["c"] == 15 and "قبول نشدی" in page.inner_text("#app") and p["masterFinals"]["c2"]["passed"] is False, r)
    r = exam("c2", "", False, wrong=4)
    p = prof()
    check("C2 final exam: 16 of 20 (80%) passes", r["c"] == 16 and "قبول شدی" in page.inner_text("#app") and p["masterFinals"]["c2"]["passed"] is True, r)
    shot("c2-final-80-pass")
    r = exam("c2", "", False)
    check("C2 final exam: 20 of 20 for the keys", r["c"] == 20, r)

    # ---------- old lessons and saved progress ----------
    code("")
    bad = []
    for lid in ev("Object.keys(window.LinguaMasterDebug.lessons)"):
        deep = ev(f'!!window.LinguaMasterDebug.lessons["{lid}"].deepV2')
        lesson(lid)
        tabs = page.locator(".master-tabs [data-i]").count()
        for i, n in enumerate(names + (["reading"] if deep else [])):
            ev(f"document.querySelector('.master-tabs [data-i=\"{i}\"]').click()")
            if not opened(n): bad.append((lid, n))
        if tabs != (9 if deep else 8): bad.append((lid, tabs))
    check("all 114 lessons still open every section (8 in the old ones, 9 in the rebuilt ones)", not bad and ev("Object.keys(window.LinguaMasterDebug.lessons).length") == 114, bad[:5])
    page.reload()
    page.click('[data-profile="adult"]')
    page.wait_for_timeout(400)
    after = prof()
    keep = all(after["lessons"][k] == {**v, "score": after["lessons"][k]["score"]} and after["lessons"][k]["score"] >= v["score"] for k, v in before["lessons"].items())
    check("finished lessons stay finished, with the same date and no lower score", keep, after["lessons"])
    check("old free-answer marks, old review cards and other saved data are untouched", after["masterLessons"][A1]["free"]["ex-13"] == before["masterLessons"][A1]["free"]["ex-13"] and after["masterSrs"]["m:a1-s3-l1:ex-3"] == before["masterSrs"]["m:a1-s3-l1:ex-3"] and after["customOldField"] == {"keep": "me"} and after["xp"] >= 140)
    check("the old mistake keeps its own question in the Mistake Bank", any(m["q"]["prompt"] == "کلمهٔ انگلیسی برنج را بنویس." and m["q"]["right"] == "rice" for m in after["wc"]["mistakes"].values()))
    check("localStorage is preserved", ev("localStorage.getItem('old_key')") == "old_value")
    check("no page or console errors", not errors, errors[:5])
    browser.close()

passed = sum(1 for _, ok in results if ok)
print(f"RESULT | {passed}/{len(results)} PASS")
sys.exit(0 if passed == len(results) else 1)
