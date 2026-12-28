#!/usr/bin/env node
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
function linguaWebDir() {
  // $LINGUA_WEB_DIR, ../web (source tree), or public/lingua (this repo)
  if (process.env.LINGUA_WEB_DIR) return path.resolve(process.env.LINGUA_WEB_DIR);
  const cands = [path.join(ROOT, "web"), path.join(ROOT, "public", "lingua"), path.join(__dirname, "..", "..", "public", "lingua")];
  for (const c of cands) if (fs.existsSync(path.join(c, "index.html"))) return c;
  return path.join(ROOT, "web");
}
const WEB = linguaWebDir();
const dataPath = path.join(WEB, "data", "aef_dialogues.js");
const uiPath = path.join(WEB, "aef_companion.js");
const contentPath = path.join(WEB, "data", "content.js");

const dataCode = fs.readFileSync(dataPath, "utf8");
const uiCode = fs.readFileSync(uiPath, "utf8");

const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(dataCode, sandbox);

const D = sandbox.window.LINGUA_AEF_DIALOGUES;
const errors = [];
const assert = (cond, msg) => { if (!cond) errors.push(msg); };

assert(D && Array.isArray(D.books) && Array.isArray(D.dialogues), "Missing LINGUA_AEF_DIALOGUES structure");
assert(D.books.length === 7, "Expected 7 books (Starter..C2 separate), got " + D.books.length);
assert(D.dialogues.length >= 42, "Expected >= 42 dialogues, got " + D.dialogues.length);

const cefrs = D.books.map(b => b.cefr);
assert(cefrs.includes("C1") && cefrs.includes("C2"), "C1 and C2 must be separate books");
const b6 = D.books.find(b => b.id === "level6");
assert(b6 && b6.titleFa.includes("پیشرفته C2"), "level6 must be titled پیشرفته C2 while preserving id level6");
assert(!uiCode.includes("همگام با فصل‌های کتاب"), "Unverified unit alignment wording must be removed");

const bookIds = new Set(D.books.map(b => b.id));
const counts = {};
const seenIds = new Set();
let totalTurns = 0, totalPhrases = 0, totalQuiz = 0, strictlyLongestCorrect = 0;

const minTurnsByBook = { starter: 10, level1: 12, level2: 12, level3: 14, level4: 16, level5: 20, level6: 20 };

for (const d of D.dialogues) {
  assert(!seenIds.has(d.id), "Duplicate dialogue id: " + d.id);
  seenIds.add(d.id);
  assert(bookIds.has(d.bookId), "Unknown bookId in " + d.id + ": " + d.bookId);
  counts[d.bookId] = (counts[d.bookId] || 0) + 1;

  for (const field of ["id", "bookId", "cefr", "unit", "titleEn", "titleFa", "situationEn", "situationFa", "focusEn", "focusFa"]) {
    assert(typeof d[field] === "string" && d[field].trim().length > 0, "Empty " + field + " in " + d.id);
  }
  const minT = minTurnsByBook[d.bookId] || 8;
  assert(Array.isArray(d.turns) && d.turns.length >= minT, d.id + " has " + (d.turns && d.turns.length) + " turns < " + minT);
  for (const t of d.turns) {
    totalTurns++;
    assert(t.role === "A" || t.role === "B", "Invalid role in " + d.id);
    assert(typeof t.en === "string" && t.en.trim().length > 0, "Empty EN turn in " + d.id);
    assert(typeof t.fa === "string" && t.fa.trim().length > 0, "Empty FA turn in " + d.id);
  }
  assert(Array.isArray(d.phrases) && d.phrases.length >= 4, "Expected >= 4 phrases in " + d.id);
  for (const p of d.phrases) {
    totalPhrases++;
    for (const f of ["en", "fa", "noteEn", "noteFa"]) assert(typeof p[f] === "string" && p[f].trim().length > 0, "Empty phrase." + f + " in " + d.id);
  }
  assert(Array.isArray(d.quiz) && d.quiz.length >= 6, d.id + " has < 6 quiz Qs: " + (d.quiz && d.quiz.length));
  const skills = new Set(d.quiz.map(q => q.skill));
  assert(skills.has("inference"), d.id + " missing inference question");
  assert(skills.has("tone"), d.id + " missing tone question");

  for (const q of d.quiz) {
    totalQuiz++;
    for (const f of ["qEn", "qFa", "explainEn", "explainFa"]) assert(typeof q[f] === "string" && q[f].trim().length > 0, "Empty quiz." + f + " in " + d.id);
    assert(Array.isArray(q.options) && q.options.length === 4, "Expected 4 options in " + d.id);
    assert(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4, "Invalid answer index in " + d.id);
    const uniq = new Set(q.options.map(o => o.trim().toLowerCase()));
    assert(uniq.size === 4, "Duplicate quiz options in " + d.id);
    const lens = q.options.map(o => o.length);
    const maxLen = Math.max(...lens);
    if (lens[q.answer] === maxLen && lens.filter(l => l === maxLen).length === 1) strictlyLongestCorrect++;
  }
}

for (const b of D.books) assert((counts[b.id] || 0) >= 6, "Book " + b.id + " has < 6 dialogues: " + (counts[b.id] || 0));
const longestPct = (strictlyLongestCorrect / totalQuiz) * 100;
assert(longestPct <= 30.0, "Longest-option bias too high: " + longestPct.toFixed(1) + "%");

// Item 0 static audit: every Listen-only sentence across all 7 levels has non-empty Persian translation
const sbC = { window: {} };
vm.createContext(sbC);
vm.runInContext(fs.readFileSync(contentPath, "utf8"), sbC);
const C = sbC.window.LINGUA_DATA || Object.values(sbC.window)[0];
let listenTotal = 0, listenMissing = 0;
for (const L of C.levels || []) {
  for (const s of L.stages || []) for (const ls of s.lessons || []) for (const st of ls.steps || []) {
    if (st.k === "dialogue") (st.lines || []).forEach(x => { listenTotal++; if (!x.fa || !x.fa.trim()) listenMissing++; });
    else if (st.k === "phrases") (st.items || []).forEach(x => { listenTotal++; if (!x.fa || !x.fa.trim()) listenMissing++; });
    else if (st.k === "speak") { listenTotal++; if (!st.fa || !st.fa.trim()) listenMissing++; }
    else if (st.k === "read") {
      const enS = String(st.text || "").split(/(?<=[.!?]["”]?)[\s]+/).map(x => x.trim()).filter(x => /[a-z]/i.test(x));
      const faS = String(st.fa || "").split(/(?<=[.!?؟][»"”]?)[\s]+/).map(x => x.trim()).filter(Boolean);
      enS.forEach((_, idx) => { listenTotal++; if (!(faS[idx] || st.fa || "").trim()) listenMissing++; });
    }
    else if (st.k === "teach" && st.items) st.items.forEach(x => { if (x.en && x.en.replace(/[^A-Za-z]/g, "").length > 1 && /[a-z]/i.test(x.en)) { listenTotal++; if (!x.fa || !x.fa.trim()) listenMissing++; } });
  }
}
assert(listenMissing === 0, "Listen-only missing Persian translations: " + listenMissing);

// 3.5.2: every role in all dialogues must declare gender "male" or "female".
let roleCount = 0;
for (const d of D.dialogues) {
  assert(Array.isArray(d.roles) && d.roles.length === 2, d.id + ": expected 2 roles");
  for (const r of d.roles || []) {
    roleCount++;
    assert(r.gender === "male" || r.gender === "female", d.id + " role " + r.id + " (" + r.name + "): gender must be male or female, got " + JSON.stringify(r.gender));
  }
}
assert(roleCount === D.dialogues.length * 2, "Expected " + (D.dialogues.length * 2) + " roles, got " + roleCount);

const secretPattern = /(AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|gsk_[A-Za-z0-9]{20,}|xai-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,})/;
assert(!secretPattern.test(dataCode) && !secretPattern.test(uiCode), "Potential secret pattern found in AEF files");

if (errors.length > 0) {
  console.error("AEF AUDIT FAILED (" + errors.length + " errors):");
  for (const e of errors.slice(0, 20)) console.error(" - " + e);
  process.exit(1);
}

console.log(
  "AEF AUDIT PASS: " + D.books.length + " books (C1/C2 separate), " + D.dialogues.length + " dialogues, " +
  totalTurns + " turns, " + totalPhrases + " phrases, " + totalQuiz + " MCQs, " +
  "longest-correct=" + strictlyLongestCorrect + "/" + totalQuiz + " (" + longestPct.toFixed(1) + "%), " +
  "listen-only=" + listenTotal + "/" + listenTotal + " translated, 0 errors"
);
