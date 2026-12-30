/* LINGUA AI v3.9.0 — On-demand per-level lazy loader (keeps offline mode 100% intact via SW precache & APK assets) */
(function () {
"use strict";
const LEVEL_FILES = {
  "pre-a1": [
    "data/master_lessons_pre_a1_u1.js",
    "data/master_lessons_pre_a1_u2.js",
    "data/master_lessons_pre_a1_u3.js",
    "data/master_lessons_pre_a1_u4.js"
  ],
  "a1": [
    "data/master_lessons_a1_u1.js",
    "data/master_lessons_a1_u2.js",
    "data/master_lessons_a1_u3.js",
    "data/master_lessons_a1_u4.js",
    "data/master_lessons_a1_u5.js",
    "data/master_lessons_a1_u6.js"
  ],
  "a2": [
    "data/master_lessons_a2_u1.js",
    "data/master_lessons_a2_u2.js",
    "data/master_lessons_a2_u3.js",
    "data/master_lessons_a2_u4.js",
    "data/master_lessons_a2_u5.js",
    "data/master_lessons_a2_u6.js"
  ],
  "b1": [
    "data/master_lessons_b1_u1.js",
    "data/master_lessons_b1_u2.js",
    "data/master_lessons_b1_u3.js",
    "data/master_lessons_b1_u4.js",
    "data/master_lessons_b1_u5.js",
    "data/master_lessons_b1_u6.js"
  ],
  "b2": [
    "data/master_lessons_b2_u1.js",
    "data/master_lessons_b2_u2.js",
    "data/master_lessons_b2_u3.js",
    "data/master_lessons_b2_u4.js",
    "data/master_lessons_b2_u5.js",
    "data/master_lessons_b2_u6.js"
  ],
  "c1": [
    "data/master_lessons_c1_u1.js",
    "data/master_lessons_c1_u2.js",
    "data/master_lessons_c1_u3.js",
    "data/master_lessons_c1_u4.js",
    "data/master_lessons_c1_u5.js"
  ],
  "c2": [
    "data/master_lessons_c2_u1.js",
    "data/master_lessons_c2_u2.js",
    "data/master_lessons_c2_u3.js",
    "data/master_lessons_c2_u4.js",
    "data/master_lessons_c2_u5.js"
  ]
};

const LEVEL_KEYS = ["pre-a1", "a1", "a2", "b1", "b2", "c1", "c2"];
const loadedFiles = new Set();
const loadedLevels = new Set();
const pending = new Map();

function normLevel(lv) {
  if (typeof lv === "number" && lv >= 0 && lv < LEVEL_KEYS.length) return LEVEL_KEYS[lv];
  const s = String(lv || "").toLowerCase().trim().replace("_", "-");
  if (LEVEL_FILES[s]) return s;
  const m = s.match(/^(pre-a1|a1|a2|b1|b2|c1|c2)/);
  return m ? m[1] : null;
}

function loadScript(src) {
  if (loadedFiles.has(src)) return Promise.resolve(true);
  if (pending.has(src)) return pending.get(src);
  const p = new Promise(function (resolve) {
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = function () { loadedFiles.add(src); pending.delete(src); resolve(true); };
    s.onerror = function () { pending.delete(src); resolve(false); };
    document.head.appendChild(s);
  });
  pending.set(src, p);
  return p;
}

async function ensureLevel(lv) {
  const key = normLevel(lv);
  if (!key) return false;
  if (loadedLevels.has(key)) return true;
  const files = LEVEL_FILES[key] || [];
  const results = await Promise.all(files.map(loadScript));
  if (results.every(Boolean)) loadedLevels.add(key);
  if (window.LinguaSpeaking && window.LinguaSpeaking.invalidate) window.LinguaSpeaking.invalidate();
  return results.every(Boolean);
}

async function ensureLevelForId(id) {
  const key = normLevel(id);
  if (!key) return false;
  return ensureLevel(key);
}

async function ensureAll() {
  await Promise.all(LEVEL_KEYS.map(ensureLevel));
  return true;
}

function isMasterId(id) {
  return !!normLevel(id);
}

function status() {
  return {
    loadedLevels: Array.from(loadedLevels),
    loadedFiles: Array.from(loadedFiles),
    totalLevelCount: LEVEL_KEYS.length,
    allFileCount: LEVEL_KEYS.reduce(function (n, k) { return n + LEVEL_FILES[k].length; }, 0)
  };
}

window.LinguaDataLoader = {
  LEVEL_FILES,
  LEVEL_KEYS,
  normLevel,
  isMasterId,
  ensureLevel,
  ensureLevelForId,
  ensureAll,
  status
};
})();
