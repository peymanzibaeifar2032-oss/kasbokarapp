/* LINGUA AI — Phase 3: voice bridge, pronunciation lab, tutor, listening mode */
(function () {
"use strict";
const K = window.LinguaCore;
const PRON = window.LINGUA_PRON;
const TU = window.LINGUA_TUTOR;
const esc = K.esc, faNum = K.faNum, toast = K.toast;
const N = () => window.LinguaNative || null;
const isNative = () => !!(N() && N().startRecording);

function P3(p) {
  p = p || K.P;
  if (!p) return null;
  if (!p.tutor) p.tutor = { persona: "sara", tone: "friendly", speed: "normal", mode: "offline", memory: { sessions: 0, topics: [], lastScenario: null, turns: 0 }, history: [] };
  if (!p.tutor.memory) p.tutor.memory = { sessions: 0, topics: [], lastScenario: null, turns: 0 };
  if (!p.tutor.history) p.tutor.history = [];
  if (!p.errors) p.errors = {};
  if (!p.pron) p.pron = { attempts: [], sounds: {} };
  if (!p.listen) p.listen = { played: 0 };
  if (!p.online) p.online = { used: {} };
  if (!p.settings.speed) p.settings.speed = "normal";
  if (!(+p.settings.rate > 0)) p.settings.rate = p.settings.speed === "slow" ? 0.7 : 1;
  return p;
}
const DEFAULT_ONLINE_URL = "https://lingua-ai-tutor-io4n.netlify.app";
function normalizeOnlineSettings(s) {
  s = s || {};
  const quota = (!s.quota || s.quota === 30) ? 300 : s.quota;
  const code = s.code || "";
  if (s.disabled) return { url: "", code: code, quota: quota, disabled: true };
  let url = String(s.url || "").trim();
  if (url === "https://lingua-ai-tutor.nova-e262f8.workers.dev") url = "";
  return { url: url || DEFAULT_ONLINE_URL, code: code, quota: quota, disabled: false };
}
function settingsAll() { return K.kvGet("settings:online").then(normalizeOnlineSettings); }
async function saveSettingsAll(s) { await K.kvSet("settings:online", s); }

/* ================= VOICE ================= */
const Voice = {
  recording: false, recId: null, recStarted: 0, mediaRecorder: null, chunks: [], blobs: {},
  pendingPerm: null, statusText: "", stream: null, lastError: null, listenId: null, listenCb: null, recog: null,
  micStatus() {
    if (isNative()) { try { return JSON.parse(N().micStatus()); } catch (e) { return { granted: false }; } }
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) return { granted: null, browser: true };
    return { granted: false, unsupported: true };
  },
  async ensureMic(tag) {
    if (isNative()) {
      const st = this.micStatus();
      if (st.granted) return true;
      return new Promise(res => { this.pendingPerm = res; N().requestMicPermission(tag || "mic"); setTimeout(() => { if (this.pendingPerm === res) { this.pendingPerm = null; res(false); } }, 60000); });
    }
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) return false;
    try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); return true; }
    catch (e) { this.lastError = e && e.name; return false; }
  },
  async startRecording(id) {
    const ok = await this.ensureMic("record");
    if (!ok) { this.statusText = isNative() ? "اجازهٔ میکروفون داده نشد. برای ضبط صدا باید اجازهٔ میکروفون را بدهی." : (this.micStatus().unsupported ? "ضبط صدا در این محیط پشتیبانی نمی‌شود." : "دسترسی به میکروفون ممکن نشد" + (this.lastError === "NotAllowedError" ? " (اجازه داده نشد)." : ".")); return false; }
    if (isNative()) {
      const r = N().startRecording(id);
      if (typeof r === "string" && r.startsWith("ERR:")) { this.statusText = r.includes("no_permission") ? "اجازهٔ میکروفون داده نشده است." : "ضبط صدا شروع نشد (" + r.slice(4) + ")."; return false; }
      this.recording = true; this.recId = id; this.recStarted = Date.now(); this.statusText = "";
      return true;
    }
    try {
      const stream = this.stream || await navigator.mediaDevices.getUserMedia({ audio: true });
      this.chunks = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(this.chunks, { type: mr.mimeType || "audio/webm" });
        if (this.blobs[id]) URL.revokeObjectURL(this.blobs[id]);
        this.blobs[id] = URL.createObjectURL(blob);
        this.recording = false;
        handleNative("record", id, blob.size > 200 ? "stopped" : "error", JSON.stringify({ id, durationMs: Date.now() - this.recStarted }));
      };
      mr.start();
      this.mediaRecorder = mr; this.recording = true; this.recId = id; this.recStarted = Date.now();
      setTimeout(() => { if (this.recording && this.recId === id) this.stopRecording(); }, 30000);
      return true;
    } catch (e) { this.statusText = "ضبط صدا شروع نشد."; return false; }
  },
  stopRecording() {
    if (!this.recording) return;
    if (isNative()) { N().stopRecording(); this.recording = false; return; }
    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") this.mediaRecorder.stop();
  },
  hasRecording(id) {
    if (isNative()) { try { return !!N().hasRecording(id); } catch (e) { return false; } }
    return !!this.blobs[id];
  },
  playRecording(id) {
    if (!this.hasRecording(id)) { toast("اول صدای خودت را ضبط کن."); return; }
    if (isNative()) { N().playRecording(id); return; }
    const a = new window.Audio(this.blobs[id]); a.play().catch(() => toast("پخش ضبط انجام نشد."));
  },
  speechStatus() {
    if (isNative()) { try { return Object.assign({ native: true }, JSON.parse(N().speechStatus())); } catch (e) { return { native: true, available: false }; } }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) return { browser: true, available: true, online: navigator.onLine };
    return { available: false, online: navigator.onLine };
  },
  speechStatusFa() {
    const s = this.speechStatus();
    if (s.native) {
      if (!s.available) return { ok: false, text: "سرویس تشخیص گفتار روی این گوشی نصب یا فعال نیست. می‌توانی با ضبط و مقایسهٔ صدا تمرین کنی." };
      if (!s.online && !s.onDeviceAvailable) return { ok: false, text: "گوشی به اینترنت وصل نیست. تشخیص گفتار اندروید معمولاً به اینترنت نیاز دارد." };
      if (!s.micGranted) return { ok: true, text: "تشخیص گفتار گوشی موجود است؛ برای استفاده اجازهٔ میکروفون لازم است." };
      return { ok: true, text: "تشخیص گفتار گوشی آماده است" + (s.onDeviceAvailable ? " (تشخیص آفلاین هم موجود است)." : " (معمولاً به اینترنت نیاز دارد).") };
    }
    if (s.browser) return { ok: true, text: "تشخیص گفتار مرورگر موجود است." };
    return { ok: false, text: "تشخیص گفتار در این محیط در دسترس نیست. ضبط و مقایسهٔ صدا کار می‌کند." };
  },
  speechErrorFa(code) {
    return {
      no_permission: "اجازهٔ میکروفون داده نشده است.",
      unavailable: "سرویس تشخیص گفتار روی این دستگاه در دسترس نیست.",
      network: "خطای شبکه: تشخیص گفتار به اینترنت نیاز دارد و الان وصل نیست.",
      network_timeout: "شبکه پاسخ نداد. اتصال اینترنت را بررسی کن.",
      no_match: "گفتاری تشخیص داده نشد. نزدیک‌تر به میکروفون و واضح‌تر صحبت کن.",
      speech_timeout: "صدایی شنیده نشد. دوباره امتحان کن.",
      busy: "سرویس تشخیص گفتار مشغول است. چند لحظه بعد دوباره امتحان کن.",
      audio: "خطا در ضبط صدا از میکروفون.",
      server: "سرور تشخیص گفتار خطا داد.",
      client: "تشخیص گفتار متوقف شد.",
      language_unavailable: "تشخیص گفتار انگلیسی روی این دستگاه نصب نیست.",
      too_many_requests: "درخواست‌های زیاد. کمی صبر کن.",
      server_disconnected: "ارتباط با سرویس تشخیص گفتار قطع شد.",
      not_allowed: "اجازهٔ میکروفون داده نشد.",
      start_failed: "شروع تشخیص گفتار ممکن نشد."
    }[code] || ("تشخیص گفتار انجام نشد (" + code + ").");
  },
  async startListening(id, cb) {
    const st = this.speechStatus();
    if (!st.available) { cb({ error: "unavailable" }); return false; }
    const accent = (K.P && K.P.settings.accent) || "us";
    this.listenId = id; this.listenCb = cb;
    if (isNative()) {
      const ok = await this.ensureMic("speech");
      if (!ok) { cb({ error: "no_permission" }); return false; }
      const r = N().startListening(accent, id);
      if (typeof r === "string" && r.startsWith("ERR:")) { cb({ error: r.slice(4) }); return false; }
      return true;
    }
    try {
      if (this.recog) { try { this.recog.abort ? this.recog.abort() : this.recog.stop(); } catch (e) { } this.recog = null; }
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const r = new SR();
      r.lang = accent === "uk" ? "en-GB" : "en-US";
      r.maxAlternatives = 5; r.interimResults = true; r.continuous = false;
      let settled = false;
      r.onresult = ev => {
        const last = ev.results[ev.results.length - 1];
        const alts = []; const conf = [];
        for (let i = 0; i < last.length; i++) { alts.push(last[i].transcript); conf.push(Math.round((last[i].confidence || 0) * 100) / 100); }
        if (last.isFinal) { settled = true; if (this.recog === r) this.recog = null; }
        cb(last.isFinal ? { result: { text: alts[0] || "", alternatives: alts, confidence: conf } } : { partial: alts[0] || "" });
      };
      r.onerror = ev => {
        if (settled) return;
        settled = true;
        if (this.recog === r) this.recog = null;
        const code = (ev && ev.error) ? String(ev.error) : "client";
        const mapped = (code === "not-allowed" || code === "service-not-allowed") ? "no_permission" : (code === "no-speech" ? "speech_timeout" : code.replace(/-/g, "_"));
        cb({ error: mapped });
      };
      r.onend = () => {
        if (this.recog === r) this.recog = null;
        if (!settled) { settled = true; cb({ error: "no_match" }); }
      };
      this.recog = r;
      r.start();
      return true;
    } catch (e) { cb({ error: "start_failed" }); return false; }
  },
  stopListening() {
    if (isNative()) { try { N().stopListening(); } catch (e) { } }
    else if (this.recog) { const r = this.recog; this.recog = null; try { r.stop(); } catch (e) { } }
  }
};
function handleNative(kind, id, state, text) {
  if (kind === "micPermission") {
    if (Voice.pendingPerm) { const r = Voice.pendingPerm; Voice.pendingPerm = null; r(state === "granted"); }
    if (state !== "granted") toast(state === "denied_permanently" ? "اجازهٔ میکروفون رد شده است. از تنظیمات گوشی، بخش مجوزهای برنامه، میکروفون را فعال کن." : "اجازهٔ میکروفون داده نشد.");
    rerenderIfVoice();
  }
  if (kind === "record") {
    Voice.recording = false;
    if (state === "error") toast("ضبط خیلی کوتاه بود یا انجام نشد. دوباره امتحان کن.");
    const s = shadow[id]; if (s) { s.recording = false; if (state === "stopped") s.hasRec = true; }
    rerenderIfVoice();
  }
  if (kind === "speech") {
    if (id !== Voice.listenId || !Voice.listenCb) return;
    const cb = Voice.listenCb;
    if (state === "result") { let d = {}; try { d = JSON.parse(text); } catch (e) { } Voice.listenCb = null; cb({ result: d }); }
    else if (state === "partial") { let d = {}; try { d = JSON.parse(text); } catch (e) { } cb({ partial: d.text || "" }); }
    else if (state === "error") { Voice.listenCb = null; cb({ error: text || "client" }); }
    else cb({ state });
  }
  if (kind === "http") OnlineAI.onHttp(id, state, text);
}
window.LinguaPhase3Event = handleNative;
function rerenderIfVoice() {
  const v = K.view.name;
  if (v === "practice") return screenPractice();
  if (v === "sound") return screenSound(soundView.id);
  if (v === "tutor") return screenTutor();
  if (v === "lesson" && K.S && K.S.type === "lesson") { const st = K.S.steps[K.S.i]; if (st && st.k === "speak") return K.route(); return; }
  if (v === "settings" || v === "pronlab") return K.route();
}

/* ================= audio bar ================= */
const SPEEDS = [0.7, 0.85, 1, 1.15];
window.LinguaAudioBarHtml = function () {
  const p = P3(); if (!p) return "";
  const acc = p.settings.accent, sp = +p.settings.rate || 1;
  return '<div class="audiobar" role="group" aria-label="لهجه و سرعت صدا">' +
    '<span class="seg"><button type="button" data-p3="accent" data-v="us" class="' + (acc === "us" ? "on" : "") + '">🇺🇸 آمریکایی</button><button type="button" data-p3="accent" data-v="uk" class="' + (acc === "uk" ? "on" : "") + '">🇬🇧 بریتانیایی</button></span>' +
    '<span class="seg wc-speeds" dir="ltr" aria-label="سرعت پخش">' + SPEEDS.map(v => '<button type="button" data-p3="speed" data-v="' + v + '" class="' + (sp === v ? "on" : "") + '">' + (v === 1 ? "1.0" : v) + 'x</button>').join("") + '</span></div>';
};
/* 3.7.1: accent + playback speed controls live in Settings (and stay on Practice screens via the top bar). */
window.LinguaAudioSettingsHtml = function () {
  const bar = window.LinguaAudioBarHtml();
  if (!bar) return "";
  const focus = window.LinguaFocusBarHtml ? window.LinguaFocusBarHtml() : "";
  return '<div class="card" id="audio-focus-settings"><h3>لهجه، سرعت پخش و پد تمرکز</h3>' +
    '<div class="small muted" style="margin-bottom:6px">لهجه و سرعت پخش</div>' + bar +
    (focus ? '<div class="small muted" style="margin:8px 0 6px">پد تمرکز (موسیقی آرام و زمان‌سنج)</div>' + focus : "") +
    '</div>';
};
function applySpeed() { const p = P3(); K.Audio.setRate((p && +p.settings.rate) || 1); }

/* ================= stress highlight ================= */
function syllables(word) {
  const clean = String(word).replace(/[^A-Za-z]/g, "");
  const w = clean.toLowerCase();
  if (!w) return [word];
  const isV = (c, i) => /[aeiouy]/.test(c) && !(c === "y" && i === 0);
  const groups = [];
  let i = 0;
  while (i < w.length) {
    if (isV(w[i], i)) { let j = i; while (j < w.length && isV(w[j], j)) j++; groups.push([i, j]); i = j; } else i++;
  }
  if (groups.length > 1) { const g = groups[groups.length - 1]; if (g[1] - g[0] === 1 && w[g[0]] === "e" && g[1] === w.length && !/le$/.test(w)) groups.pop(); }
  if (groups.length <= 1) return [clean];
  const cuts = [];
  for (let k = 0; k < groups.length - 1; k++) {
    const endV = groups[k][1], startNext = groups[k + 1][0];
    cuts.push(startNext - endV <= 1 ? endV : endV + 1);
  }
  const parts = []; let prev = 0;
  cuts.forEach(c => { parts.push(clean.slice(prev, c)); prev = c; });
  parts.push(clean.slice(prev));
  return parts.filter(x => x.length);
}
window.LinguaStressHtml = function (v) {
  if (!v || /\s/.test(v.word)) return esc(v ? v.word : "");
  const parts = syllables(v.word);
  if (parts.length <= 1) return esc(v.word);
  const s = Math.max(1, Math.min(+v.stress || 1, parts.length));
  return '<span class="syl" title="بخش پررنگ تکیهٔ کلمه است">' + parts.map((x, i) => i === s - 1 ? '<b class="stressed">' + esc(x) + '</b>' : '<span>' + esc(x) + '</span>').join('<i class="sdot">·</i>') + '</span>';
};

/* ================= shadowing widget ================= */
const shadow = {};
function shadowState(id, target) { if (!shadow[id]) shadow[id] = { target, recording: false, hasRec: false }; shadow[id].target = target; if (Voice.hasRecording(id)) shadow[id].hasRec = true; return shadow[id]; }
function shadowHtml(target, id) {
  const s = shadowState(id, target);
  const sp = Voice.speechStatusFa();
  let html = '<div class="shadow" data-shadow="' + esc(id) + '"><div class="shadow-head">🎙️ <b>تمرین سایه‌وار: ضبط و مقایسه</b></div>';
  html += '<div class="row">' +
    (s.recording ? '<button class="btn bad" data-p3="rec-stop" data-id="' + esc(id) + '">⏹️ پایان ضبط</button>' : '<button class="btn pri" data-p3="rec-start" data-id="' + esc(id) + '">🎙️ ضبط صدای من</button>') +
    '<button class="btn" data-say="' + esc(target) + '" data-slow="0">🔊 تلفظ اصلی</button>' +
    '<button class="btn" data-p3="rec-play" data-id="' + esc(id) + '" ' + (s.hasRec ? "" : "disabled") + '>▶️ صدای من</button>' +
    '<button class="btn" data-p3="rec-compare" data-id="' + esc(id) + '" ' + (s.hasRec ? "" : "disabled") + '>🔁 مقایسه پشت سر هم</button>' +
    '</div>';
  if (s.recording) html += '<div class="rec-live"><span class="dot"></span> در حال ضبط… وقتی جمله را گفتی «پایان ضبط» را بزن.</div>';
  if (Voice.statusText) html += '<div class="feedback bad small">' + esc(Voice.statusText) + '</div>';
  html += '<div class="row" style="margin-top:8px">' + (s.listening ? '<button class="btn bad" data-p3="listen-stop" data-id="' + esc(id) + '">⏹️ پایان گفتار</button>' : '<button class="btn" data-p3="listen-start" data-id="' + esc(id) + '">🗣️ بررسی گفتار من (تشخیص گفتار)</button>') + '</div>';
  html += '<div class="small muted">وضعیت تشخیص گفتار: ' + esc(sp.text) + '</div>';
  if (s.listening) html += '<div class="rec-live"><span class="dot"></span> گوش می‌دهم… جمله را بگو.' + (s.partial ? ' <span class="en" dir="ltr">' + esc(s.partial) + '</span>' : "") + '</div>';
  if (s.error) html += '<div class="feedback bad small">' + esc(Voice.speechErrorFa(s.error)) + '</div>';
  if (s.result) html += compareHtml(target, s.result);
  html += '</div>';
  return html;
}
window.LinguaShadowHtml = shadowHtml;

const CONTRACTIONS = {
  "i'm": "i am", "you're": "you are", "we're": "we are", "they're": "they are",
  "he's": "he is", "she's": "she is", "it's": "it is", "that's": "that is",
  "there's": "there is", "what's": "what is", "who's": "who is", "let's": "let us",
  "don't": "do not", "doesn't": "does not", "didn't": "did not",
  "can't": "cannot", "won't": "will not", "wouldn't": "would not",
  "couldn't": "could not", "shouldn't": "should not",
  "isn't": "is not", "aren't": "are not", "wasn't": "was not", "weren't": "were not",
  "haven't": "have not", "hasn't": "has not", "hadn't": "had not",
  "i've": "i have", "you've": "you have", "we've": "we have", "they've": "they have",
  "i'll": "i will", "you'll": "you will", "he'll": "he will", "she'll": "she will", "we'll": "we will", "they'll": "they will",
  "i'd": "i would", "you'd": "you would", "we'd": "we would", "they'd": "they would"
};
function toks(s) {
  const raw = String(s || "").toLowerCase().replace(/[’‘\u0060]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
  if (!raw) return [];
  const out = [];
  raw.split(" ").forEach(w => {
    const clean = w.replace(/^'+|'+$/g, "");
    if (!clean) return;
    if (CONTRACTIONS[clean]) CONTRACTIONS[clean].split(" ").forEach(x => out.push(x));
    else out.push(clean);
  });
  return out;
}
function alignWords(target, said) {
  const T = toks(target), H = toks(said);
  const n = T.length, m = H.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = T[i] === H[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) {
    if (T[i] === H[j]) { out.push({ w: T[i], ok: true }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ w: T[i], ok: false, heard: null }); i++; }
    else { out.push({ extra: H[j] }); j++; }
  }
  while (i < n) out.push({ w: T[i++], ok: false });
  while (j < m) out.push({ extra: H[j++] });
  for (let k = 0; k < out.length; k++) if (out[k].w && !out[k].ok) { const nx = out[k + 1]; if (nx && nx.extra) { out[k].heard = nx.extra; nx.used = true; } }
  return out.filter(x => !x.used);
}
function soundPitfalls(t, h) {
  h = h || "";
  const tips = [];
  if (/th/.test(t)) {
    const stripped = h.replace(/[sdztf]/g, "");
    if (h && h !== t && (stripped === t.replace(/th/g, "") || /^[sdzt]/.test(h))) tips.push("احتمالاً صدای TH درست گفته نشده. نوک زبان را بین دندان‌ها بگذار و هوا را بیرون بده.");
    else tips.push("کلمه‌ای که TH دارد درست تشخیص داده نشد. صدای TH را واضح بگو: نوک زبان بین دندان‌ها.");
  }
  if (/w/.test(t) && h && h.replace(/v/g, "w") === t) tips.push("به نظر می‌رسد W مثل V گفته شده. برای W لب‌ها را گرد کن و دندان‌ها را به لب نزن.");
  if (/v/.test(t) && h && h.replace(/w/g, "v") === t) tips.push("به نظر می‌رسد V مثل W گفته شده. برای V دندان‌های بالا را روی لب پایین بگذار.");
  if (/r/.test(t) && h && h.replace(/l/g, "r") === t) tips.push("احتمالاً L به جای R گفته شده. برای R انگلیسی نوک زبان به سقف دهان نمی‌چسبد و نمی‌لرزد.");
  if (/l/.test(t) && h && h.replace(/r/g, "l") === t) tips.push("احتمالاً R به جای L گفته شده. برای L نوک زبان را پشت دندان‌های بالا بگذار.");
  if (!tips.length && /(ee|ea|i)/.test(t) && h) tips.push("به مصوت‌ها دقت کن؛ مثلاً /ɪ/ کوتاه و شل است ولی /iː/ کشیده و با لبخند.");
  if (!tips.length && h) tips.push("شنیده‌شده با کلمهٔ هدف فرق دارد. کلمه را آهسته گوش کن و صدا به صدا تکرار کن.");
  if (!tips.length && !h) tips.push("این کلمه تشخیص داده نشد. شاید خیلی آرام یا سریع گفته شده باشد.");
  return tips;
}
function compareHtml(target, res) {
  const alts = (res.alternatives && res.alternatives.length ? res.alternatives : [res.text || ""]).filter(Boolean);
  let best = alts[0] || "", bestScore = -1, bestAlign = [];
  (alts.length ? alts : [""]).forEach(a => { const al = alignWords(target, a); const sc = al.filter(x => x.w && x.ok).length; if (sc > bestScore) { bestScore = sc; best = a; bestAlign = al; } });
  const total = toks(target).length || 1;
  const matched = bestAlign.filter(x => x.w && x.ok).length;
  const score = Math.round(matched / total * 100);
  const conf = res.confidence && res.confidence.length && res.confidence[0] >= 0 ? Math.round(res.confidence[0] * 100) : null;
  let h = '<div class="compare"><div class="small muted">آنچه تشخیص داده شد: <span class="en" dir="ltr">' + esc(best || "—") + '</span>' + (conf != null ? ' <span class="muted">(اطمینان تشخیص: ' + faNum(conf) + '٪)</span>' : "") + '</div>';
  h += '<div class="cmp-words" dir="ltr">' + bestAlign.map(x => x.w ? '<span class="cw ' + (x.ok ? "ok" : "miss") + '">' + esc(x.w) + (x.heard ? '<small>شنیده شد: ' + esc(x.heard) + '</small>' : (!x.ok ? '<small>تشخیص داده نشد</small>' : "")) + '</span>' : '<span class="cw extra">' + esc(x.extra) + '<small>اضافه</small></span>').join(" ") + '</div>';
  h += '<div class="small"><b>تطابق کلمه‌ها: ' + faNum(matched) + ' از ' + faNum(total) + ' (' + faNum(score) + '٪)</b></div>';
  const tips = [];
  bestAlign.forEach(x => { if (x.w && !x.ok) soundPitfalls(x.w, x.heard).forEach(tp => { if (!tips.includes(tp)) tips.push(tp); }); });
  if (tips.length) h += '<ul class="list-clean small">' + tips.map(tp => '<li>• ' + esc(tp) + '</li>').join("") + '</ul>';
  else h += '<div class="feedback ok small">همهٔ کلمه‌ها تشخیص داده شدند. آفرین! برای طبیعی‌تر شدن، تکیه و آهنگ جمله را هم با تلفظ اصلی مقایسه کن.</div>';
  if (alts.length > 1) h += '<details class="small"><summary>گزینه‌های دیگر تشخیص</summary>' + alts.slice(1).map(a => '<div class="en" dir="ltr">' + esc(a) + '</div>').join("") + '</details>';
  h += '<div class="feedback info small">این بررسی «قابل فهم بودن» است، نه نمره‌دهی تخصصی تلفظ. تشخیص گفتار کلمه‌ها را حدس می‌زند و ممکن است اشتباه کند. بهترین راه، مقایسهٔ صدای ضبط‌شدهٔ خودت با تلفظ اصلی است.</div></div>';
  return h;
}
function cssEsc(s) { return String(s).replace(/["\\]/g, "\\$&"); }
async function shadowAction(act, id) {
  const s = shadow[id]; if (!s) return false;
  if (act === "rec-start") { Voice.statusText = ""; const ok = await Voice.startRecording(id); s.recording = ok; rerenderIfVoice(); return true; }
  if (act === "rec-stop") { Voice.stopRecording(); s.recording = false; if (!isNative()) setTimeout(() => { s.hasRec = Voice.hasRecording(id); rerenderIfVoice(); }, 300); return true; }
  if (act === "rec-play") { Voice.playRecording(id); return true; }
  if (act === "rec-compare") { K.Audio.speak(s.target, false, () => setTimeout(() => Voice.playRecording(id), 350)); return true; }
  if (act === "listen-start") {
    s.error = null; s.result = null; s.partial = ""; s.listening = true; rerenderIfVoice();
    const started = await Voice.startListening("sp-" + id, (ev) => {
      if (ev.error) { s.listening = false; s.error = ev.error; rerenderIfVoice(); }
      else if (ev.partial != null) { s.partial = ev.partial; const el = document.querySelector('[data-shadow="' + cssEsc(id) + '"] .rec-live'); if (el && ev.partial) el.innerHTML = '<span class="dot"></span> گوش می‌دهم… <span class="en" dir="ltr">' + esc(ev.partial) + '</span>'; }
      else if (ev.result) {
        s.listening = false; s.result = ev.result;
        const al = alignWords(s.target, ev.result.text || ""); const tot = toks(s.target).length || 1;
        const p = P3();
        p.pron.attempts.push({ at: Date.now(), target: s.target, heard: ev.result.text || "", matched: al.filter(x => x.w && x.ok).length, total: tot });
        if (p.pron.attempts.length > 200) p.pron.attempts.shift();
        K.save(); rerenderIfVoice();
        if (window.LinguaP4) window.LinguaP4.event("pron", { matched: al.filter(x => x.w && x.ok).length, total: tot });
      }
    });
    if (!started) { s.listening = false; }
    return true;
  }
  if (act === "listen-stop") { Voice.stopListening(); return true; }
  return false;
}

let practiceTarget = null, practiceBack = "home";
function screenPractice() {
  const t = practiceTarget || "";
  applySpeed();
  const key = t.toLowerCase().replace(/[^a-z' -]/g, "").trim();
  const v = K.VOCAB.find(x => x.word.toLowerCase() === key);
  K.render(K.topBar("تمرین تلفظ", practiceBack) +
    '<div class="card" style="text-align:center"><div class="small muted">هدف تمرین</div><div style="font-size:26px">' + (v ? window.LinguaStressHtml(v) : K.en(t)) + '</div>' +
    (v ? '<div><span class="ipa">' + esc(K.P.settings.accent === "uk" ? v.ipaUk : v.ipaUs) + '</span> <span class="muted small">' + (K.P.settings.accent === "uk" ? "بریتانیایی" : "آمریکایی") + '</span></div><div>راهنمای تلفظ: <b>' + esc(v.pronFa) + '</b></div><div class="muted small">معنی: ' + esc(v.fa) + '</div>' : "") +
    '<div class="row" style="justify-content:center;margin-top:8px">' + K.sayBtn(t, false, "🔊 عادی") + K.sayBtn(t, true, "🐢 آهسته") + '</div>' +
    (v && syllables(v.word).length > 1 ? '<div class="small muted">بخش پررنگ، تکیهٔ کلمه است.</div>' : "") + '</div>' +
    '<div class="card">' + shadowHtml(t, "practice-" + hashId(t)) + '</div>');
}
function hashId(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h.toString(36); }

/* ================= pronunciation lab ================= */
const soundView = { id: null, tab: "guide", quiz: null };
function diagrams(kind) {
  const defs = '<defs><marker id="arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 z" fill="#22d3ee"/></marker></defs>';
  const base = (tongue, extra, label) => '<figure class="mouthfig"><svg class="mouth" viewBox="0 0 220 160" role="img" aria-label="' + esc(label) + '">' + defs +
    '<path d="M40 18 Q14 80 36 140" fill="none" stroke="#64748b" stroke-width="3"/>' +
    '<path d="M40 18 Q120 0 176 34" fill="none" stroke="#64748b" stroke-width="3"/>' +
    '<path d="M62 60 Q120 50 164 66 L164 76 L66 76 Z" fill="#cbd5e1" opacity=".7"/>' +
    '<path d="M150 30 Q196 52 190 76 Q186 86 172 86 L164 84 L164 66 Q170 50 150 30Z" fill="#f9a8d4" stroke="#be185d" stroke-width="2"/>' +
    '<path d="M172 112 Q190 112 188 128 Q176 142 140 142 L120 140" fill="#f9a8d4" stroke="#be185d" stroke-width="2"/>' +
    '<rect x="160" y="66" width="11" height="20" rx="3" fill="#fff" stroke="#94a3b8" stroke-width="1.5"/>' +
    '<rect x="160" y="104" width="11" height="20" rx="3" fill="#fff" stroke="#94a3b8" stroke-width="1.5"/>' +
    tongue + (extra || "") + '</svg><figcaption>' + esc(label) + '</figcaption></figure>';
  const tongueLow = '<path d="M58 122 Q110 110 154 112 Q164 114 160 122 Q110 134 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>';
  const arrow = (d) => '<path d="' + d + '" fill="none" stroke="#22d3ee" stroke-width="3" stroke-dasharray="5 4" marker-end="url(#arr)"/>';
  const ring = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="#fbbf24" stroke-width="2.5"/>';
  if (kind === "th") return '<div class="diagrams">' + base('<path d="M58 120 Q110 100 158 92 Q184 88 188 96 Q182 104 160 102 Q110 114 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', arrow("M140 94 L210 94") + ring(172, 96, 15), "TH: نوک زبان بین دندان‌ها، خروج هوا") + '</div>';
  if (kind === "wv") return '<div class="diagrams">' +
    base(tongueLow, '<ellipse cx="190" cy="98" rx="6" ry="10" fill="none" stroke="#fbbf24" stroke-width="3"/>' + '<path d="M172 86 Q196 80 194 92" fill="none" stroke="#be185d" stroke-width="2"/>' + '<path d="M172 112 Q196 118 194 104" fill="none" stroke="#be185d" stroke-width="2"/>', "/w/: لب‌ها گرد و جلو، دندان آزاد") +
    base(tongueLow, '<path d="M165 84 L180 110" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>' + ring(173, 98, 14) + arrow("M150 100 L206 100"), "/v/: دندان بالا روی لب پایین") + '</div>';
  if (kind === "rl") return '<div class="diagrams">' +
    base('<path d="M58 122 Q100 102 136 98 Q152 98 150 108 Q116 120 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', ring(144, 98, 12), "/r/: نوک زبان آزاد و کمی عقب") +
    base('<path d="M58 124 Q110 112 146 98 Q160 80 166 84 Q168 92 154 104 Q110 126 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', ring(164, 82, 10), "/l/: نوک زبان پشت دندان‌های بالا") + '</div>';
  if (kind === "i") return '<div class="diagrams">' +
    base('<path d="M58 120 Q110 84 152 90 Q164 92 158 100 Q116 106 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', '<path d="M176 86 L192 82 M176 114 L192 118" stroke="#fbbf24" stroke-width="3"/>', "/iː/: زبان بالا و جلو، لب‌ها کشیده") +
    base('<path d="M58 122 Q110 94 146 100 Q158 102 152 110 Q116 112 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', "", "/ɪ/: زبان کمی پایین‌تر و شل") + '</div>';
  if (kind === "ae") return '<div class="diagrams">' +
    base('<path d="M58 130 Q110 122 152 124 Q164 126 158 132 Q116 140 60 136 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', arrow("M140 118 L140 138") + '<path d="M172 112 Q186 116 184 132" fill="none" stroke="#fbbf24" stroke-width="2"/>', "/æ/: دهان باز، فک پایین، زبان پایین") +
    base('<path d="M58 124 Q110 106 152 110 Q164 112 158 120 Q116 124 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', "", "/e/: دهان نیمه‌باز") + '</div>';
  if (kind === "u") return '<div class="diagrams">' +
    base('<path d="M58 122 Q86 92 116 90 Q134 90 132 100 Q98 108 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', '<circle cx="192" cy="98" r="7" fill="none" stroke="#fbbf24" stroke-width="3"/>', "/uː/: لب‌ها کاملاً گرد، صدا کشیده") +
    base('<path d="M58 124 Q90 102 120 100 Q136 100 134 108 Q98 114 60 132 Z" fill="#fb7185" stroke="#9f1239" stroke-width="2"/>', '<ellipse cx="190" cy="98" rx="10" ry="12" fill="none" stroke="#fbbf24" stroke-width="2"/>', "/ʊ/: لب‌ها کمی گرد و شل، صدا کوتاه") + '</div>';
  return "";
}
function soundStats(id) { const p = P3(); return p.pron.sounds[id] || { quizOk: 0, quizTotal: 0, practiced: 0 }; }
function screenPronLab() {
  applySpeed();
  const cards = PRON.sounds.map(s => {
    const st = soundStats(s.id);
    return '<div class="card sound-card" data-p3="sound" data-id="' + s.id + '"><div class="row" style="justify-content:space-between"><div><span class="ipa big">' + esc(s.ipa) + '</span> <b>' + esc(s.titleFa) + '</b></div><span>‹</span></div>' +
      '<div class="small muted en" dir="ltr">' + s.examples.map(esc).join(" · ") + '</div>' +
      (st.quizTotal ? '<div class="small">آزمون شنیداری: ' + faNum(st.quizOk) + ' درست از ' + faNum(st.quizTotal) + '</div>' : '<div class="small muted">هنوز تمرین نشده</div>') + '</div>';
  }).join("");
  const attempts = P3().pron.attempts.slice(-10).reverse();
  K.render(K.topBar("آزمایشگاه تلفظ", "home") +
    '<div class="hero"><h1>🎙️ آزمایشگاه تلفظ</h1><p>صداهای سخت برای فارسی‌زبانان، با راهنمای زبان و لب، تصویر، جفت‌های کمینه و ضبط و مقایسه.</p></div>' +
    cards +
    '<div class="card"><h3>آخرین بررسی‌های گفتار</h3>' + (attempts.length ? '<table><tr><th>هدف</th><th>شنیده شد</th><th>تطابق</th></tr>' + attempts.map(a => '<tr><td class="en" dir="ltr">' + esc(a.target) + '</td><td class="en" dir="ltr">' + esc(a.heard || "—") + '</td><td>' + faNum(a.matched) + '/' + faNum(a.total) + '</td></tr>').join("") + '</table>' : '<p class="small muted">هنوز بررسی گفتاری انجام نشده است.</p>') + '</div>' +
    K.navBar("home"));
}
function makeQuiz(s) {
  const items = [];
  s.pairs.forEach(pr => { items.push({ say: pr.a, options: [pr.a, pr.b] }); items.push({ say: pr.b, options: [pr.a, pr.b] }); });
  return { items: K.shuffle(items).slice(0, 6).map(it => ({ say: it.say, options: K.shuffle(it.options), choice: null })), i: 0, ok: 0, done: false };
}
function screenSound(id) {
  const s = PRON.sounds.find(x => x.id === id); if (!s) return K.go("pronlab");
  soundView.id = id; applySpeed();
  const tabs = [["guide", "راهنما و تصویر"], ["pairs", "جفت‌های کمینه"], ["quiz", "آزمون شنیداری"], ["shadow", "ضبط و مقایسه"]];
  let body = "";
  if (soundView.tab === "guide") {
    body = '<div class="card">' + diagrams(s.diagram) + '<h3>روش درست</h3><ul class="list-clean">' + s.guideFa.map(g => '<li>• ' + esc(g) + '</li>').join("") + '</ul>' +
      '<h3>نمونه‌ها</h3><div class="row">' + s.examples.map(w => '<span class="chip-word"><span class="en" dir="ltr">' + esc(w) + '</span>' + K.audioBtns(w) + '</span>').join("") + '</div></div>' +
      '<div class="card"><h3>جمله‌های تمرین</h3>' + s.sentences.map(x => '<div class="dialog-line">' + K.en(x.en) + K.audioBtns(x.en) + '<div class="muted small">' + esc(x.fa) + '</div></div>').join("") + '</div>';
  } else if (soundView.tab === "pairs") {
    body = '<div class="card"><p class="small muted">هر جفت را پشت سر هم گوش کن و تفاوت را پیدا کن. بعد خودت هر دو را بگو.</p>' +
      s.pairs.map(pr => '<div class="pair"><div class="pair-side"><div class="en big-word" dir="ltr">' + esc(pr.a) + '</div><div class="ipa">' + esc(pr.aIpa) + '</div><div class="small muted">' + esc(pr.aFa) + '</div>' + K.audioBtns(pr.a) + '</div>' +
        '<div class="pair-vs">≠</div><div class="pair-side"><div class="en big-word" dir="ltr">' + esc(pr.b) + '</div><div class="ipa">' + esc(pr.bIpa) + '</div><div class="small muted">' + esc(pr.bFa) + '</div>' + K.audioBtns(pr.b) + '</div>' +
        '<div class="pair-play"><button class="btn ghost" data-p3="pair-seq" data-a="' + esc(pr.a) + '" data-b="' + esc(pr.b) + '">🔁 پخش هر دو پشت سر هم</button></div></div>').join("") + '</div>';
  } else if (soundView.tab === "quiz") {
    const q = soundView.quiz;
    if (!q) body = '<div class="card"><p>یک کلمه پخش می‌شود. تشخیص بده کدام کلمه را شنیدی.</p><button class="btn pri block" data-p3="quiz-start">شروع آزمون شنیداری</button></div>';
    else if (q.done) {
      const st = soundStats(s.id);
      body = '<div class="card" style="text-align:center"><div class="big-emoji">' + (q.ok >= q.items.length * 0.8 ? "🏆" : "💪") + '</div><h2>' + faNum(q.ok) + ' از ' + faNum(q.items.length) + ' درست</h2><p class="small muted">مجموع این صدا: ' + faNum(st.quizOk) + ' درست از ' + faNum(st.quizTotal) + '</p><button class="btn pri" data-p3="quiz-start">دوباره</button></div>';
    } else {
      const it = q.items[q.i];
      body = '<div class="card"><div class="small muted">سؤال ' + faNum(q.i + 1) + ' از ' + faNum(q.items.length) + '</div><h3>گوش کن. کدام کلمه را شنیدی؟</h3>' +
        '<div class="row">' + K.sayBtn(it.say, false, "🔊 پخش") + K.sayBtn(it.say, true, "🐢 آهسته") + '</div>' +
        '<div class="options">' + it.options.map((o, j) => '<button class="btn block opt ' + (it.choice != null ? (o === it.say ? "ok" : (j === it.choice ? "bad" : "")) : "") + '" data-p3="quiz-pick" data-j="' + j + '" ' + (it.choice != null ? "disabled" : "") + '><span class="en" dir="ltr">' + esc(o) + '</span></button>').join("") + '</div>' +
        (it.choice != null ? '<div class="feedback ' + (it.options[it.choice] === it.say ? "ok" : "bad") + '">' + (it.options[it.choice] === it.say ? "درست!" : 'نادرست. کلمهٔ پخش‌شده: <span class="en" dir="ltr">' + esc(it.say) + '</span>') + '</div><button class="btn pri block" data-p3="quiz-next">بعدی</button>' : "") + '</div>';
    }
  } else {
    body = s.pairs.slice(0, 3).map((pr, i) => '<div class="card"><div class="row" style="justify-content:space-around"><div style="text-align:center"><div class="en big-word" dir="ltr">' + esc(pr.a) + '</div>' + K.audioBtns(pr.a) + '</div><div style="text-align:center"><div class="en big-word" dir="ltr">' + esc(pr.b) + '</div>' + K.audioBtns(pr.b) + '</div></div>' +
      shadowHtml(pr.a, "sound-" + s.id + "-" + i + "a") + shadowHtml(pr.b, "sound-" + s.id + "-" + i + "b") + '</div>').join("") +
      '<div class="card"><h3>جملهٔ تمرین</h3><div>' + K.en(s.sentences[0].en) + K.audioBtns(s.sentences[0].en) + '</div>' + shadowHtml(s.sentences[0].en, "sound-" + s.id + "-sent") + '</div>';
  }
  K.render(K.topBar(s.titleFa, "pronlab") +
    '<div class="tabs">' + tabs.map(t => '<button class="tab ' + (soundView.tab === t[0] ? "on" : "") + '" data-p3="sound-tab" data-v="' + t[0] + '">' + t[1] + '</button>').join("") + '</div>' + body);
}

/* ================= GRAMMAR & PERSIAN-MISTAKE DETECTOR ================= */
const BE = { i: "am", he: "is", she: "is", it: "is", you: "are", we: "are", they: "are" };
const BASE_VERBS = "go|come|eat|drink|play|work|study|read|write|sleep|watch|live|walk|talk|speak|listen|run|sit|learn|make|do|have|want|like|drive|cook|draw|paint";
const IRREG = { went: "go", ate: "eat", saw: "see", came: "come", did: "do", was: "be", were: "be", had: "have", made: "make", took: "take", got: "get", bought: "buy", wrote: "write", spoke: "speak", slept: "sleep", drank: "drink", gave: "give", knew: "know", thought: "think", said: "say", told: "tell", found: "find", left: "leave", felt: "feel", ran: "run" };
const PAST = { go: "went", eat: "ate", see: "saw", come: "came" };
const RULES = [
  { id: "be-plus-base", re: new RegExp("\\b(i|you|he|she|it|we|they)\\s+(am|is|are)\\s+(" + BASE_VERBS + ")\\b", "i"),
    fix: (m) => cap(m[1]) + " " + m[2] + " " + ing(m[3]), alt: (m) => cap(m[1]) + " " + (/^(he|she|it)$/i.test(m[1]) ? third(m[3]) : m[3].toLowerCase()),
    why: "بعد از am/is/are فعل نمی‌تواند شکل ساده باشد. اگر کار همین الان در جریان است، فعل ing می‌گیرد (حال استمراری). اگر عادت یا کار همیشگی است، am/is/are را حذف کن." },
  { id: "be-missing", re: /\b(i)\s+(happy|tired|hungry|thirsty|fine|ready|sorry|busy|sick|from)\b/i,
    fix: (m) => "I am " + m[2], why: "در فارسی «هستم» گاهی حذف می‌شود، ولی در انگلیسی فعل be (am/is/are) باید بیاید." },
  { id: "be-missing-3", re: /\b(he|she|it)\s+(happy|tired|hungry|fine|ready|busy|sick|from)\b/i, fix: (m) => m[1] + " is " + m[2], why: "بعد از he/she فعل be یعنی is لازم است." },
  { id: "third-person", re: new RegExp("\\b(he|she|it)\\s+(" + BASE_VERBS + ")\\b", "i"),
    fix: (m) => m[1] + " " + third(m[2]), why: "در زمان حال ساده، فعل بعد از he/she/it حرف s یا es می‌گیرد." },
  { id: "dont-third", re: /\b(he|she|it)\s+don't\b/i, replace: [/\b(he|she|it)\s+don't\b/i, "$1 doesn't"], why: "برای he/she/it منفی حال ساده با doesn't ساخته می‌شود، نه don't." },
  { id: "did-past", re: /\b(didn't|did not|did)\s+(went|ate|saw|came|was|were|had|made|took|got|bought|wrote|spoke|slept|drank|gave|knew|thought|said|told|found|left|felt|ran)\b/i,
    fix: (m) => m[1] + " " + IRREG[m[2].toLowerCase()], why: "بعد از did یا didn't فعل همیشه به شکل ساده می‌آید، چون خود did گذشته بودن را نشان می‌دهد." },
  { id: "article-job", re: /\b(i am|i'm|he is|she is|he's|she's)\s+(student|teacher|doctor|artist|engineer|nurse|designer|driver|writer)\b/i,
    fix: (m) => m[1] + " " + (/^[aeiou]/i.test(m[2]) ? "an " : "a ") + m[2], why: "قبل از شغل یا نقش مفرد، حرف تعریف a یا an لازم است. فارسی حرف تعریف ندارد، برای همین فارسی‌زبانان آن را جا می‌اندازند." },
  { id: "married-with", re: /\bmarried with\b/i, replace: [/\bmarried with\b/i, "married to"], why: "برای «ازدواج کردن با کسی» در انگلیسی حرف اضافهٔ to به کار می‌رود: married to. with یعنی «همراه»." },
  { id: "listen-music", re: /\blisten\s+(music|the music|radio|the radio)\b/i, fix: (m) => "listen to " + m[1], why: "فعل listen همیشه با حرف اضافهٔ to می‌آید: listen to music." },
  { id: "discuss-about", re: /\bdiscuss about\b/i, replace: [/\bdiscuss about\b/i, "discuss"], why: "فعل discuss حرف اضافه نمی‌خواهد: discuss the problem." },
  { id: "explain-me", re: /\bexplain me\b/i, replace: [/\bexplain me\b/i, "explain to me"], why: "بعد از explain، شخص با to می‌آید: explain to me." },
  { id: "age-have", re: /\b(i|he|she)\s+(have|has)\s+(\d+|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty)\s+years(\s+old)?\b/i,
    fix: (m) => cap(m[1]) + " " + BE[m[1].toLowerCase()] + " " + m[3] + " years old", why: "سن در انگلیسی با فعل be گفته می‌شود (I am 20 years old)، نه با have. در فارسی می‌گوییم «۲۰ سال دارم» و این خطا از همین ترجمه می‌آید." },
  { id: "depend-on", re: /\b(depends?) (to|from|of)\b/i, fix: (m) => m[1] + " on", why: "depend با حرف اضافهٔ on می‌آید: it depends on ..." },
  { id: "arrive-to", re: /\barrive to\b/i, replace: [/\barrive to\b/i, "arrive at"], why: "arrive با to نمی‌آید؛ برای مکان از at (یا برای شهر و کشور از in) استفاده می‌شود." },
  { id: "go-home", re: /\b(go|going|went|goes) to home\b/i, fix: (m) => m[1] + " home", why: "با home حرف اضافهٔ to نمی‌آید: go home." },
  { id: "am-agree", re: /\b(?:i|you|we|they|he|she)\s+(am|is|are) agree\b/i, fix: (m) => m[0].replace(/\s+(am|is|are)\s+/i, " "), why: "agree فعل است، نه صفت. پس am/is/are قبل از آن نمی‌آید: I agree." },
  { id: "modal-to", re: /\b(can|must|should|will|would|may|might) to\s+(\w+)/i, fix: (m) => m[1] + " " + m[2], why: "بعد از فعل‌های کمکی مثل can، must، should و will، فعل ساده و بدون to می‌آید." },
  { id: "people-is", re: /\bpeople is\b/i, replace: [/\bpeople is\b/i, "people are"], why: "people جمع است و فعل جمع می‌گیرد: people are." },
  { id: "uncountable", re: /\b(informations|advices|furnitures|homeworks)\b/i, fix: (m) => m[1].slice(0, -1), why: "این اسم‌ها در انگلیسی غیرقابل‌شمارش‌اند و s جمع نمی‌گیرند." },
  { id: "more-better", re: /\bmore better\b/i, replace: [/\bmore better\b/i, "better"], why: "better خودش شکل مقایسه‌ای است و more لازم ندارد." },
  { id: "i-born", re: /\bi born\b/i, replace: [/\bi born\b/i, "I was born"], why: "«متولد شدم» در انگلیسی مجهول است: I was born." },
  { id: "enjoy-to", re: /\benjoy to\s+(\w+)/i, fix: (m) => "enjoy " + ing(m[1]), why: "بعد از enjoy فعل به شکل ing می‌آید: enjoy reading." },
  { id: "question-order", re: /^(why|where|when|what|how)\s+(you|he|she|they|we)\s+(go|like|live|work|study|want|do)\b/i,
    fix: (m) => { const s = m[2].toLowerCase(); return cap(m[1]) + " " + ((s === "he" || s === "she") ? "does " : "do ") + m[2] + " " + m[3]; }, why: "در سؤال، فعل کمکی do/does قبل از فاعل می‌آید: Where do you live?" },
  { id: "past-time-present", re: /\b(yesterday|last night|last week|last year|last month)\b/i,
    test: (m, t) => new RegExp("\\b(" + BASE_VERBS + ")\\b", "i").test(t.slice(m.index + m[0].length)) && !/\b(will|going to|tomorrow)\b/i.test(t),
    fix: (m, t) => t.replace(new RegExp("\\b(" + BASE_VERBS + ")\\b", "i"), (v) => PAST[v.toLowerCase()] || (v.toLowerCase().endsWith("e") ? v + "d" : v + "ed")),
    why: "وقتی زمان گذشته مثل yesterday آمده، فعل باید گذشته باشد (went, ate, saw, came)." },
  { id: "since-for", re: /\bsince\s+(\d+|two|three|four|five|six|seven|ten)\s+(years|months|days|weeks)\b/i, fix: (m) => "for " + m[1] + " " + m[2], why: "برای «مدت زمان» از for استفاده می‌شود و since برای «نقطهٔ شروع»: for three years / since 2020." },
  { id: "at-night", re: /\bin the night\b/i, replace: [/\bin the night\b/i, "at night"], why: "عبارت درست at night است." }
];
function cap(s) { return s.length === 1 && s.toLowerCase() === "i" ? "I" : s; }
function ing(v) { v = v.toLowerCase(); if (/ie$/.test(v)) return v.slice(0, -2) + "ying"; if (/e$/.test(v) && !/ee$/.test(v)) return v.slice(0, -1) + "ing"; if (/^[^aeiou]*[aeiou][^aeiouwxy]$/.test(v)) return v + v.slice(-1) + "ing"; return v + "ing"; }
function third(v) { v = v.toLowerCase(); if (v === "have") return "has"; if (/(s|sh|ch|x|o)$/.test(v)) return v + "es"; if (/[^aeiou]y$/.test(v)) return v.slice(0, -1) + "ies"; return v + "s"; }
function detectMistakes(text) {
  const found = [];
  let t = String(text || "").trim();
  for (const r of RULES) {
    const m = t.match(r.re);
    if (!m) continue;
    if (r.test && !r.test(m, t)) continue;
    let corrected = t;
    if (r.replace) corrected = t.replace(r.replace[0], r.replace[1]);
    else if (r.fix) { const rep = r.fix(m, t); if (rep != null) corrected = r.fix.length > 1 ? rep : t.replace(m[0], rep); }
    if (corrected === t) continue;
    const item = { id: r.id, original: m[0], corrected, why: r.why, sentence: t };
    if (r.alt) { const a = t.replace(m[0], r.alt(m)); if (a !== corrected) item.alt = a; }
    found.push(item);
    t = corrected;
  }
  if (/\bi\b/.test(t)) { const c = t.replace(/\bi\b/g, "I"); found.push({ id: "capital-i", original: "i", corrected: c, why: "ضمیر I (من) در انگلیسی همیشه با حرف بزرگ نوشته می‌شود.", sentence: t }); t = c; }
  if (/^[a-z]/.test(t)) t = t[0].toUpperCase() + t.slice(1);
  return { mistakes: found, corrected: t };
}
window.LinguaDetectMistakes = detectMistakes;

async function logMistakes(mistakes, source) {
  const p = P3();
  for (const m of mistakes) {
    const e = p.errors[m.id] || { id: m.id, why: m.why, count: 0, first: Date.now(), examples: [], fixed: 0, status: "open" };
    e.count++; e.last = Date.now(); e.status = "open";
    e.examples.unshift({ wrong: m.sentence, right: m.corrected, at: Date.now(), source });
    e.examples = e.examples.slice(0, 5);
    p.errors[m.id] = e;
  }
  await K.save();
}
async function markFixed(ids) { const p = P3(); ids.forEach(id => { if (p.errors[id]) { p.errors[id].fixed = (p.errors[id].fixed || 0) + 1; if (p.errors[id].fixed >= 2) p.errors[id].status = "improving"; } }); await K.save(); if (window.LinguaP4) window.LinguaP4.event("tutorFix", { ids }); }

/* ================= OFFLINE TUTOR ================= */
const tutorState = { scenario: null, step: 0, msgs: [], pending: null, mode: "list", freeIdx: 0, speech: false, partial: "", speechError: null, finished: false };
function band() { const L = K.currentPathLevel(); const i = K.levelIndex(L.id); return i <= 1 ? "low" : i <= 3 ? "mid" : "high"; }
function persona() { const p = P3(); return TU.personas.find(x => x.id === p.tutor.persona) || TU.personas[0]; }
function toneText(kind) {
  const tone = P3().tutor.tone;
  const T = {
    good: { friendly: "آفرین! درست بود 😊", formal: "درست است.", encouraging: "عالیه! داری خیلی خوب پیش می‌روی 🌟" },
    fix: { friendly: "تقریباً درست بود، فقط یک نکته دارد:", formal: "در جملهٔ شما یک خطا وجود دارد:", encouraging: "تلاش خوبی بود! بیا با هم درستش کنیم:" },
    retryOk: { friendly: "حالا درست گفتی! 👏", formal: "اکنون صحیح است.", encouraging: "فوق‌العاده! اصلاحش کردی 🎉" },
    retryBad: { friendly: "هنوز کمی فرق دارد. یک بار دیگر جملهٔ درست را ببین و تکرار کن.", formal: "هنوز مطابق جملهٔ صحیح نیست. لطفاً دوباره تلاش کنید.", encouraging: "نزدیک شدی! دوباره امتحان کن، حتماً می‌توانی 💪" },
    offtopic: { friendly: "جوابت را گرفتم. برای این سؤال می‌توانی مثلاً این‌طور بگویی:", formal: "پاسخ دریافت شد. نمونهٔ پیشنهادی برای این سؤال:", encouraging: "خوب بود که جواب دادی! یک نمونهٔ پیشنهادی:" }
  };
  return T[kind][tone] || T[kind].friendly;
}
function faSupport() { const b = band(); return b === "low" ? "full" : b === "mid" ? "some" : "minimal"; }
function pushMsg(role, m) { tutorState.msgs.push(Object.assign({ role }, m)); if (tutorState.msgs.length > 80) tutorState.msgs.shift(); }
function visibleScenarios() {
  const kind = K.P.kind; const b = band();
  return TU.scenarios.filter(s => s.for === "both" || s.for === kind).map(s => Object.assign({}, s, { suitable: s.id === "free" || s.bands.includes(b) }));
}
function startScenario(id) {
  const s = TU.scenarios.find(x => x.id === id); if (!s) return;
  const p = P3();
  Object.assign(tutorState, { scenario: s, step: 0, msgs: [], pending: null, mode: "chat", freeIdx: 0, finished: false, speechError: null });
  p.tutor.memory.sessions++; p.tutor.memory.lastScenario = id;
  if (!p.tutor.memory.topics.includes(s.titleFa)) p.tutor.memory.topics.push(s.titleFa);
  let first;
  if (s.id === "free") {
    const topics = TU.freeTopics[K.P.kind] || TU.freeTopics.adult;
    const tp = topics[p.tutor.memory.sessions % topics.length];
    pushMsg("tutor", { en: "Hi! I'm " + persona().nameEn + ", your English tutor. Let's have a free conversation.", fa: "سلام! من " + persona().name + " هستم، معلم انگلیسی تو. بیا آزاد گفتگو کنیم." });
    pushMsg("tutor", { en: tp.t, fa: tp.fa });
    first = tp.t;
  } else {
    pushMsg("tutor", { en: "Hi! I'm " + persona().nameEn + ". Let's practise together.", fa: "سلام! من " + persona().name + " هستم. بیا با هم تمرین کنیم." });
    pushMsg("tutor", { en: s.steps[0].t, fa: s.steps[0].fa });
    first = s.steps[0].t;
  }
  K.save();
  screenTutor();
  speakTutor(first);
}
function speakTutor(text) { const p = P3(); K.Audio.speak(text, p.tutor.speed === "slow"); }
function expectedOk(step, text) {
  if (!step.expect || !step.expect.length) return true;
  const t = text.toLowerCase().replace(/[’‘]/g, "'");
  return step.expect.some(rx => new RegExp(rx, "i").test(t));
}
function similarity(a, b) {
  const A = a.split(" ").filter(Boolean), B = new Set(b.split(" ").filter(Boolean));
  const inter = A.filter(x => B.has(x)).length;
  return inter / Math.max(A.length, B.size, 1);
}

function findIdiomMention(text) {
  const list = window.LINGUA_IDIOMS || [];
  let n = K.normEn(text);
  n = n.replace(/\bshe like tea\b/g, "she likes tea").replace(/\bshe is like tea\b/g, "she likes tea");
  let best = null;
  for (const x of list) {
    const p = K.normEn(x.phrase);
    if (p && n.includes(p) && (!best || p.length > K.normEn(best.phrase).length)) best = x;
  }
  return best;
}
function idiomExplainFa(x, text) {
  const n = K.normEn(text);
  const literal = n.includes(K.normEn(x.literalContrastEn)) || /literal|تحت/.test(text);
  if (x.phrase.toLowerCase() === "she likes tea") {
    return "📘 مبنای پاسخ: گرامر و معنی تحت‌اللفظی. «She likes tea» یعنی «او چای دوست دارد». این اصطلاح نیست. اگر منظور شباهت باشد باید بگوییم she looks like... . اصطلاح‌های مربوط به tea جدا هستند: «not my cup of tea» یعنی سلیقهٔ من نیست، و «spill the tea» یعنی خبر و ماجرا را تعریف کن.";
  }
  if (literal) return "📘 مبنای پاسخ: گرامر و معنی تحت‌اللفظی. " + x.literalContrastFa + " " + x.trapNoteFa;
  return "💬 مبنای پاسخ: اصطلاح روزمره. «" + x.phrase + "» در مکالمه یعنی «" + x.idiomFa + "». معنی کلمه‌به‌کلمه: «" + x.literalFa + "». " + x.trapNoteFa;
}

async function tutorUserInput(text, via) {
  text = String(text || "").trim();
  if (!text) { toast("اول جوابت را بنویس یا بگو."); return; }
  const p = P3();
  p.tutor.memory.turns++;
  pushMsg("user", { en: text, via });
  if (tutorState.pending) return tutorRetry(text);
  const idiomHit = findIdiomMention(text);
  if (idiomHit) {
    pushMsg("tutor", { kind: "feedback", text: idiomExplainFa(idiomHit, text), en: idiomHit.phrase });
    await K.save(); screenTutor(); speakTutor(idiomHit.phrase);
    return;
  }
  const det = detectMistakes(text);
  if (det.mistakes.length) {
    await logMistakes(det.mistakes, "tutor");
    const target = det.corrected;
    tutorState.pending = { target, ids: det.mistakes.map(m => m.id), tries: 0 };
    pushMsg("tutor", { kind: "correction", lead: toneText("fix"), mistakes: det.mistakes, corrected: target, ask: "حالا جملهٔ درست را دوباره بنویس یا با صدا بگو:" });
    await K.save(); screenTutor(); speakTutor(target);
    return;
  }
  await advanceTutor(text, false);
}
async function tutorRetry(text) {
  const pend = tutorState.pending;
  const det = detectMistakes(text);
  const ok = K.normEn(text) === K.normEn(pend.target) || (det.mistakes.length === 0 && similarity(K.normEn(text), K.normEn(pend.target)) >= 0.85);
  if (ok) {
    pushMsg("tutor", { kind: "retryOk", text: toneText("retryOk") });
    await markFixed(pend.ids);
    tutorState.pending = null;
    await advanceTutor(text, true);
  } else {
    pend.tries++;
    if (det.mistakes.length) await logMistakes(det.mistakes, "tutor-retry");
    pushMsg("tutor", { kind: "retryBad", text: toneText("retryBad"), corrected: pend.target });
    await K.save(); screenTutor(); speakTutor(pend.target);
  }
}
async function advanceTutor(text, afterFix) {
  const s = tutorState.scenario; const p = P3();
  if (!s) return;
  if (s.id === "free") {
    const topics = TU.freeTopics[K.P.kind] || TU.freeTopics.adult;
    tutorState.freeIdx++;
    const words = toks(text).length;
    if (!afterFix) pushMsg("tutor", words < 3 ? { en: "Try to answer with a full sentence.", fa: "سعی کن با یک جملهٔ کامل جواب بدهی." } : (band() === "high" ? { en: "That's interesting. Could you tell me more about why?", fa: "جالب است. می‌توانی بیشتر توضیح بدهی چرا؟" } : { en: "Good! Tell me more.", fa: "خوب است! بیشتر بگو." }));
    const tp = topics[(p.tutor.memory.sessions + tutorState.freeIdx) % topics.length];
    pushMsg("tutor", { en: tp.t, fa: tp.fa });
    await K.save(); screenTutor(); speakTutor(tp.t);
    return;
  }
  const step = s.steps[tutorState.step] || {};
  const ok = afterFix || expectedOk(step, text);
  if (!afterFix) pushMsg("tutor", ok ? { kind: "good", text: toneText("good") } : { kind: "offtopic", text: toneText("offtopic"), sample: step.hint });
  tutorState.step++;
  const next = s.steps[tutorState.step];
  if (next) pushMsg("tutor", { en: next.t, fa: next.fa, end: !!next.end });
  if (next && next.end) { if (window.LinguaP4) window.LinguaP4.event("tutorDone", { id: s.id }); tutorState.finished = true; p.tutor.history.unshift({ id: s.id, titleFa: s.titleFa, at: Date.now() }); p.tutor.history = p.tutor.history.slice(0, 30); }
  await K.save(); screenTutor();
  if (next) speakTutor(next.t);
}
let onlineCfg = null;
const onlineHealth = { ok: false, text: "" };
function onlineStatusHtml() {
  const cfg = onlineCfg;
  if (!cfg || !cfg.url) return '<div class="status-pill offline" id="tutor-mode-status">📴 حالت آفلاین فعال است (سرور آنلاین تنظیم نشده)</div>';
  return '<div class="status-pill ' + (onlineHealth.ok ? "online" : "warn") + '" id="tutor-mode-status">' + (onlineHealth.ok ? "🌐 سرور آنلاین در دسترس است" : "📴 حالت آفلاین فعال است — " + esc(onlineHealth.text || "سرور آنلاین هنوز بررسی نشده")) + '</div>';
}
function screenTutor() {
  P3(); applySpeed();
  const p = K.P;
  if (tutorState.pid !== p.id) { tutorState.pid = p.id; tutorState.mode = "list"; tutorState.pending = null; }
  if (tutorState.mode !== "chat" || !tutorState.scenario) {
    const scs = visibleScenarios();
    const groups = { daily: "زندگی روزمره", travel: "سفر", tattoo: "استودیو تتو", school: "مدرسه و هنر", free: "آزاد" };
    const openErr = Object.values(p.errors).filter(e => e.status !== "improving").length;
    const onlineOn = p.tutor.mode === "online" && onlineCfg && onlineCfg.url;
    K.render(K.topBar("معلم هوشمند", "home") +
      '<div class="hero"><h1>' + persona().icon + ' معلم هوشمند</h1><p>با معلم گفتگو کن، اشتباه‌هایت را بفهم و دوباره تمرین کن.</p></div>' +
      onlineStatusHtml() +
      '<div class="card"><div class="switch"><span>حالت معلم</span><select id="tutor-mode" style="width:auto"><option value="offline" ' + (!onlineOn ? "selected" : "") + '>معلم آفلاین (همیشه کار می‌کند)</option><option value="online" ' + (onlineOn ? "selected" : "") + ' ' + (onlineCfg && onlineCfg.url ? "" : "disabled") + '>معلم آنلاین (هوش مصنوعی)</option></select></div>' +
      '<div class="small muted">معلم: <b>' + esc(persona().name) + '</b> · لحن: <b>' + esc((TU.tones.find(t => t.id === p.tutor.tone) || {}).fa || "") + '</b> · سرعت: <b>' + (p.tutor.speed === "slow" ? "آهسته" : "عادی") + '</b> · لهجه: <b>' + (p.settings.accent === "uk" ? "بریتانیایی" : "آمریکایی") + '</b> <button class="btn ghost" data-go="settings">تغییر در تنظیمات</button></div>' +
      '<div class="small">حافظهٔ معلم: ' + faNum(p.tutor.memory.sessions) + ' گفتگو · ' + faNum(p.tutor.memory.turns) + ' نوبت' + (p.tutor.memory.topics.length ? ' · موضوع‌ها: ' + esc(p.tutor.memory.topics.slice(-4).join("، ")) : "") + '</div>' +
      '<div class="small muted">سطح گفتگو بر اساس مسیر فعلی: ' + esc(K.currentPathLevel().code) + '. ' + (faSupport() === "minimal" ? "در این سطح ترجمهٔ فارسی پشت دکمه است تا وابستگی به فارسی کمتر شود." : "توضیح خطاها همیشه به فارسی داده می‌شود.") + '</div></div>' +
      (onlineOn ? onlineChatHtml() : "") +
      '<div class="card"><div class="row" style="justify-content:space-between"><h3>دفترچهٔ خطاها</h3><button class="btn" data-go="errors">📒 باز کردن (' + faNum(openErr) + ')</button></div><p class="small muted">اشتباه‌های تکراری‌ات اینجا جمع می‌شوند تا دوباره تمرینشان کنی.</p></div>' +
      '<h3>' + (onlineOn ? "گفتگوهای آفلاین" : "یک گفتگو انتخاب کن") + '</h3>' +
      scs.map(s => '<div class="card scenario" data-p3="scenario" data-id="' + s.id + '"><div class="row" style="justify-content:space-between"><div><span style="font-size:22px">' + s.icon + '</span> <b>' + esc(s.titleFa) + '</b><div class="small muted">' + esc(groups[s.group] || "") + (s.suitable ? "" : " · برای سطح دیگری طراحی شده") + (p.tutor.memory.lastScenario === s.id ? " · آخرین گفتگو" : "") + '</div></div><span>‹</span></div></div>').join("") +
      K.navBar("home"));
    return;
  }
  const s = tutorState.scenario;
  const fs = faSupport();
  const msgs = tutorState.msgs.map(m => msgHtml(m, fs)).join("");
  const finished = s.id !== "free" && tutorState.finished;
  K.render(K.topBar(s.titleFa, "tutor-list") .replace('data-go="tutor-list"', 'data-p3="tutor-list"') +
    onlineStatusHtml() +
    '<div class="chat" id="chat">' + msgs + '</div>' +
    (tutorState.speech ? '<div class="rec-live"><span class="dot"></span> گوش می‌دهم… ' + (tutorState.partial ? '<span class="en" dir="ltr">' + esc(tutorState.partial) + '</span>' : "") + '</div>' : "") +
    (tutorState.speechError ? '<div class="feedback bad small">' + esc(Voice.speechErrorFa(tutorState.speechError)) + ' می‌توانی جواب را تایپ کنی.</div>' : "") +
    (finished ? '<div class="card" style="text-align:center"><div class="big-emoji">🎉</div><p>این گفتگو تمام شد.</p><button class="btn pri" data-p3="tutor-list">گفتگوی دیگر</button></div>' :
      '<div class="composer"><textarea id="tutor-input" dir="ltr" data-en-answer="1" rows="2" placeholder="جواب انگلیسی را بنویس یا با میکروفون بگو…"></textarea>' +
      '<div class="row"><button class="btn pri" data-p3="tutor-send">ارسال</button>' +
      '<button type="button" class="btn voice-dictate-btn" data-voice-dictate-for="tutor-input">🎤 جواب را بگو</button>' +
      (tutorState.pending ? '<button class="btn ghost" data-p3="tutor-skip-fix">رد کردن اصلاح</button>' : "") + '</div>' +
      '<div class="small muted">تشخیص گفتار: ' + esc(Voice.speechStatusFa().text) + '</div></div>') +
    (tutorState.pending && tutorState.pending.tries >= 2 ? '<div class="card small">اگر سخت است، جملهٔ درست را با دکمهٔ 🔊 گوش کن و کلمه‌به‌کلمه تکرار کن. <button class="btn ghost" data-p3="tutor-use-correct">جملهٔ درست را در کادر بگذار</button></div>' : ""));
  if (window.LinguaScroll) {
    const lastM = document.querySelector("#chat .msg:last-child") || document.getElementById("tutor-input");
    if (lastM) window.LinguaScroll.ensureVisibleAboveNav(lastM);
  }
}
function msgHtml(m, fs) {
  if (m.role === "user") return '<div class="msg user"><div class="small muted">تو' + (m.via === "speech" ? " 🎤" : "") + '</div><div class="en" dir="ltr">' + esc(m.en) + '</div></div>';
  if (m.kind === "correction") {
    return '<div class="msg tutor correction"><div class="small muted">' + persona().icon + ' ' + esc(persona().name) + '</div><div>' + esc(m.lead) + '</div>' +
      m.mistakes.map(x => '<div class="mistake"><div><span class="muted small">اشتباه:</span> <span class="en bad-text" dir="ltr">' + esc(x.original) + '</span></div><div class="small"><b>چرا؟</b> ' + esc(x.why) + '</div></div>').join("") +
      '<div class="corrected"><span class="small muted">جملهٔ درست:</span> ' + K.en(m.corrected) + K.audioBtns(m.corrected) + (m.mistakes[0] && m.mistakes[0].alt ? '<div class="small muted">یا: ' + K.en(m.mistakes[0].alt) + K.audioBtns(m.mistakes[0].alt) + '</div>' : "") + '</div>' +
      '<div class="small">' + esc(m.ask) + '</div></div>';
  }
  if (m.kind) return '<div class="msg tutor feedback-msg ' + m.kind + '"><div>' + esc(m.text) + '</div>' + (m.sample ? '<div>' + K.en(m.sample) + K.audioBtns(m.sample) + '</div>' : "") + (m.corrected ? '<div>' + K.en(m.corrected) + K.audioBtns(m.corrected) + '</div>' : "") + '</div>';
  return '<div class="msg tutor"><div class="small muted">' + persona().icon + ' ' + esc(persona().name) + '</div><div class="en" dir="ltr">' + esc(m.en) + '</div>' + K.audioBtns(m.en) + (m.fa && fs !== "minimal" ? '<div class="muted small">' + esc(m.fa) + '</div>' : (m.fa ? '<details class="small"><summary>ترجمه</summary><div class="muted">' + esc(m.fa) + '</div></details>' : "")) + '</div>';
}

function screenErrors() {
  const p = P3();
  const list = Object.values(p.errors).sort((a, b) => b.count - a.count);
  K.render(K.topBar("دفترچهٔ خطاها", "tutor") +
    '<div class="hero"><h1>📒 دفترچهٔ خطاها</h1><p>اشتباه‌هایی که در گفتگو با معلم داشته‌ای، با دلیل و شکل درست.</p></div>' +
    (list.length ? list.map(e => '<div class="card error-item" data-error="' + esc(e.id) + '"><div class="row" style="justify-content:space-between"><b>' + faNum(e.count) + ' بار تکرار</b><span class="tag">' + (e.status === "improving" ? "در حال بهبود ✅" : "نیاز به تمرین") + '</span></div>' +
      '<div class="small"><b>چرا؟</b> ' + esc(e.why) + '</div>' +
      e.examples.map(x => '<div class="dialog-line small"><span class="en bad-text" dir="ltr">' + esc(x.wrong) + '</span><div>درست: ' + K.en(x.right) + K.audioBtns(x.right) + '</div></div>').join("") +
      '<div class="small muted">اصلاح موفق: ' + faNum(e.fixed || 0) + ' بار</div>' +
      '<button class="btn" data-p3="practice-error" data-id="' + esc(e.id) + '">تمرین دوبارهٔ این خطا</button></div>').join("")
      : '<div class="card"><p>هنوز خطایی ثبت نشده است. با معلم گفتگو کن تا اشتباه‌هایت اینجا جمع شوند.</p><button class="btn pri" data-go="tutor">رفتن به معلم</button></div>'));
}

/* ================= ONLINE AI TUTOR CLIENT ================= */
function parseHttp(r) { let data = null; try { data = JSON.parse(r.body); } catch (e) { } return Object.assign({}, r, { data }); }
const OnlineAI = {
  pending: {}, seq: 0,
  request(method, path, body) {
    const cfg = onlineCfg || {};
    const base = String(cfg.url || DEFAULT_ONLINE_URL).replace(/\/+$/, "") || DEFAULT_ONLINE_URL;
    const url = base + path;
    const headers = { "Content-Type": "application/json", "X-Lingua-Client": "com.peymanzibaeifar.linguaai" };
    if (cfg.code) { headers["X-Lingua-Access"] = cfg.code; headers["X-Lingua-Access-Code"] = cfg.code; }
    if (isNative() && N().httpRequest) {
      const id = "h" + (++this.seq);
      return new Promise(res => {
        this.pending[id] = res;
        N().httpRequest(id, method, url, JSON.stringify(headers), body ? JSON.stringify(body) : "", 30000);
        setTimeout(() => { if (this.pending[id]) { delete this.pending[id]; res({ ok: false, error: "timeout" }); } }, 40000);
      }).then(parseHttp);
    }
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = setTimeout(() => { if (ctl) ctl.abort(); }, 30000);
    return fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl ? ctl.signal : undefined })
      .then(async r => ({ ok: r.ok, status: r.status, body: await r.text() }))
      .catch(e => ({ ok: false, error: e && e.name === "AbortError" ? "timeout" : "network" }))
      .then(r => { clearTimeout(to); return parseHttp(r); });
  },
  onHttp(id, state, text) {
    const res = this.pending[id]; if (!res) return;
    delete this.pending[id];
    let d = {}; try { d = JSON.parse(text); } catch (e) { }
    if (state === "ok") res({ ok: d.status >= 200 && d.status < 300, status: d.status, body: d.body });
    else res({ ok: false, error: "network", detail: d.error });
  },
  async health() {
    if (!onlineCfg || !onlineCfg.url) { onlineHealth.ok = false; onlineHealth.text = "سرور آنلاین تنظیم نشده"; return onlineHealth; }
    if ((isNative() && N().networkOnline && !N().networkOnline()) || (typeof navigator !== "undefined" && navigator.onLine === false)) { onlineHealth.ok = false; onlineHealth.text = "دستگاه به اینترنت وصل نیست"; return onlineHealth; }
    const r = await this.request("GET", "/health");
    if (r.ok && r.data && r.data.ok) { onlineHealth.ok = true; onlineHealth.text = "متصل · سرویس‌ها: " + ((r.data.providers || []).join("، ") || "هیچ سرویسی تنظیم نشده"); }
    else { onlineHealth.ok = false; onlineHealth.text = r.status === 401 ? "کد دسترسی درست نیست" : (r.error === "timeout" ? "سرور پاسخ نداد" : (r.status ? "سرور خطا داد (" + r.status + ")" : "اتصال به سرور برقرار نشد")); }
    return onlineHealth;
  }
};
function quotaUsed() { const p = P3(); return p.online.used[K.todayKey()] || 0; }
const onlineChat = { msgs: [], busy: false, error: "" };
function onlineChatHtml() {
  const quota = (onlineCfg && onlineCfg.quota) || 300;
  return '<div class="card" id="online-chat"><h3>🌐 گفتگو با معلم آنلاین</h3>' +
    '<div class="small muted" id="online-quota-line">مصرف امروز این پروفایل: ' + faNum(quotaUsed()) + ' از ' + faNum(quota) + '</div>' +
    '<div class="chat">' + onlineChat.msgs.map(m => m.role === "user" ? '<div class="msg user"><div class="en" dir="ltr">' + esc(m.text) + '</div></div>' : '<div class="msg tutor"><div class="en" dir="ltr">' + esc(m.text) + '</div>' + K.audioBtns(m.text) + (m.fa ? '<div class="muted small">' + esc(m.fa) + '</div>' : "") + (m.correction ? '<div class="corrected small">اصلاح: ' + K.en(m.correction) + '</div>' : "") + (m.provider ? '<div class="small muted">سرویس: ' + esc(m.provider) + '</div>' : "") + '</div>').join("") + '</div>' +
    (onlineChat.error ? '<div class="feedback bad small">' + esc(onlineChat.error) + '</div>' : "") +
    '<textarea id="online-input" dir="ltr" data-en-answer="1" rows="2" placeholder="پیام انگلیسی خودت را بنویس یا با میکروفون بگو…"></textarea>' +
    '<button class="btn pri" data-p3="online-send" ' + (onlineChat.busy ? "disabled" : "") + '>' + (onlineChat.busy ? "در حال ارسال…" : "ارسال به معلم آنلاین") + '</button></div>';
}
async function onlineSend() {
  const inp = document.getElementById("online-input"); const text = inp ? inp.value.trim() : "";
  if (!text) return;
  const p = P3(); const quota = (onlineCfg && onlineCfg.quota) || 300;
  if (quotaUsed() >= quota) { onlineChat.error = "سهمیهٔ امروز این پروفایل تمام شده است. از معلم آفلاین استفاده کن."; return screenTutor(); }
  onlineChat.msgs.push({ role: "user", text }); onlineChat.busy = true; onlineChat.error = ""; screenTutor();
  const r = await OnlineAI.request("POST", "/tutor", {
    profileId: p.id, profileKind: p.kind, level: K.currentPathLevel().code, persona: persona().nameEn, tone: p.tutor.tone,
    interests: p.kind === "teen" ? ["art", "graphic design", "school"] : ["tattoo art", "travel"],
    memory: { topics: p.tutor.memory.topics.slice(-5), recurringMistakes: Object.values(p.errors).sort((a, b) => b.count - a.count).slice(0, 5).map(e => e.why) },
    messages: onlineChat.msgs.slice(-12).map(m => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }))
  });
  onlineChat.busy = false;
  if (r.ok && r.data && r.data.reply) {
    onlineChat.msgs.push({ role: "tutor", text: r.data.reply, fa: r.data.explanationFa, correction: r.data.corrected, provider: r.data.provider });
    p.online.used[K.todayKey()] = quotaUsed() + 1;
    const det = detectMistakes(text); if (det.mistakes.length) await logMistakes(det.mistakes, "online");
    await K.save(); speakTutor(r.data.reply);
  } else {
    onlineChat.error = "پاسخ آنلاین دریافت نشد: " + (r.status === 401 || r.status === 403 ? "کد دسترسی درست نیست." : r.status === 429 ? "سهمیهٔ سرور تمام شده است." : r.status ? "خطای سرور (" + r.status + ")." : "اتصال برقرار نشد.") + " می‌توانی از معلم آفلاین استفاده کنی.";
    onlineChat.msgs.pop();
  }
  screenTutor();
}

/* ================= LISTENING MODE ================= */
function lessonPlaylist(levelId) {
  const L = K.levelById(levelId) || K.LEVELS[0];
  const items = [];
  L.stages.forEach(s => s.lessons.forEach(ls => (ls.steps || []).forEach(st => {
    if (st.k === "dialogue") st.lines.forEach(x => items.push({ en: x.en, fa: x.fa, src: ls.titleFa, sp: x.sp, lessonConversation: "lesson:" + ls.id + ":podcast" }));
    else if (st.k === "phrases") st.items.forEach(x => items.push({ en: x.en, fa: x.fa, src: ls.titleFa }));
    else if (st.k === "speak") items.push({ en: st.en, fa: st.fa || "", src: ls.titleFa });
    else if (st.k === "read") { const enS = String(st.text || "").split(/(?<=[.!?]["”]?)[\s]+/).map(x => x.trim()).filter(x => /[a-z]/i.test(x)); const faS = String(st.fa || "").split(/(?<=[.!?؟][»"”]?)[\s]+/).map(x => x.trim()).filter(Boolean); enS.forEach((x, idx) => items.push({ en: x, fa: faS[idx] || st.fa || "", src: st.title })); }
    else if (st.k === "teach" && st.items) st.items.forEach(x => { if (x.en && x.en.replace(/[^A-Za-z]/g, "").length > 1 && /[a-z]/i.test(x.en)) items.push({ en: x.en, fa: x.fa, src: ls.titleFa }); });
  })));
  K.VOCAB.filter(v => v.level === L.id).slice(0, 40).forEach(v => { if (v.examples && v.examples[0]) items.push({ en: v.examples[0].en, fa: v.examples[0].fa, src: "واژه: " + v.word }); });
  const seen = new Set();
  return items.filter(x => { const k = x.en.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}
/* 3.5.0: «فقط گوش دادن» defaults to the leveled companion conversations (Starter..Level 5 + independent C2),
   preserving per-role accent (us/uk), per-profile playback position, and daily podcast activity logging. */
const AEF_BOOK_BY_LEVEL = { "pre-a1": "starter", "a1": "level1", "a2": "level2", "b1": "level3", "b2": "level4", "c1": "level5", "c2": "level6" };
function aefBookForLevel(levelId) {
  const D = window.LINGUA_AEF_DIALOGUES;
  if (!D || !Array.isArray(D.books)) return null;
  const L = K.levelById(levelId);
  return D.books.find(b => b.id === AEF_BOOK_BY_LEVEL[levelId]) || (L && D.books.find(b => b.cefr === L.code)) || null;
}
function aefPlaylist(levelId) {
  const D = window.LINGUA_AEF_DIALOGUES;
  const book = aefBookForLevel(levelId);
  if (!D || !book) return [];
  const items = [];
  (D.dialogues || []).filter(d => d.bookId === book.id).forEach((d, di) => {
    const turns = d.turns || [];
    turns.forEach((t, ti) => {
      const role = (d.roles || []).find(r => r.id === t.role) || {};
      const accent = role.accent || (t.role === "A" ? "us" : "uk");
      // 3.5.2: carry the role gender and same-gender pitch offset into each playback item.
      const rv = (K.Audio && typeof K.Audio.roleVoiceOpts === "function") ? K.Audio.roleVoiceOpts(d, t.role) : { gender: role.gender || null, pitchOffset: 0 };
      items.push({
        en: t.en, fa: t.fa || "", aef: true,
        accent: accent,
        gender: rv.gender || null,
        pitchOffset: rv.pitchOffset || 0,
        book: book.code, unit: d.unit, dialogueId: d.id, dialogueNo: di + 1,
        titleEn: d.titleEn, titleFa: d.titleFa,
        sp: role.name || t.role || "", spFa: role.nameFa || "",
        turnNo: ti + 1, turnCount: turns.length,
        src: [book.code, d.unit, d.titleEn].filter(Boolean).join(" · ")
      });
    });
  });
  return items;
}
function playlist(levelId, source) {
  const src = source || LP.source || "aef";
  if (src === "aef") { const list = aefPlaylist(levelId); if (list.length) return list; }
  return lessonPlaylist(levelId);
}
const LP = { level: null, list: [], i: 0, playing: false, showFa: true, repeat: false, token: 0, source: "aef", sourceKey: null, profileId: null, playedDialogueId: null, playedTurns: new Set(), playedTurnsDate: null };
/* 3.5.1: turns counted toward podcast completion belong to ONE calendar day only. */
function listenToday() {
  try { if (K && typeof K.todayKey === "function") return K.todayKey(); } catch (e) { }
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function clearPlayedTurns() { LP.playedDialogueId = null; LP.playedTurns = new Set(); LP.playedTurnsDate = null; }
function dropPlayedTurnsIfOtherDay() {
  if (LP.playedTurns && LP.playedTurns.size && LP.playedTurnsDate !== listenToday()) clearPlayedTurns();
}
function listenPosKey() {
  const pid = (K.P && K.P.id) ? K.P.id : "guest";
  return "lingua_listen_pos_v1:" + pid;
}
function loadListenPos() {
  try {
    const raw = localStorage.getItem(listenPosKey());
    const parsed = raw ? JSON.parse(raw) : null;
    return (parsed && typeof parsed === "object") ? parsed : null;
  } catch (e) { return null; }
}
function saveListenPos() {
  if (!K.P || !K.P.id) return;
  try {
    const it = LP.list[LP.i];
    localStorage.setItem(listenPosKey(), JSON.stringify({
      source: LP.source || "aef",
      level: LP.level || K.currentPathLevel().id,
      index: Math.max(0, LP.i | 0),
      dialogueId: it && it.dialogueId ? it.dialogueId : null,
      playedDialogueId: LP.playedDialogueId || null,
      playedTurns: Array.from(LP.playedTurns || []),
      playedTurnsDate: LP.playedTurnsDate || null,
      updatedAt: Date.now()
    }));
  } catch (e) {}
}
function restoreListenPosForProfile() {
  const pid = (K.P && K.P.id) ? K.P.id : "guest";
  if (LP.profileId === pid) return;
  listenStop();
  LP.profileId = pid;
  LP.sourceKey = null;
  clearPlayedTurns();
  const saved = loadListenPos();
  if (saved) {
    LP.source = saved.source === "lessons" ? "lessons" : "aef";
    const validLevel = saved.level && K.LEVELS.some(L => L.id === saved.level);
    LP.level = validLevel ? saved.level : K.currentPathLevel().id;
    LP.list = playlist(LP.level, LP.source);
    const maxIdx = Math.max(0, LP.list.length - 1);
    const idx = Number.isFinite(+saved.index) ? Math.max(0, Math.min(maxIdx, +saved.index | 0)) : 0;
    LP.i = idx;
    LP.sourceKey = LP.source + ":" + LP.level;
    // 3.5.1: only restore partial turn progress saved on the same calendar day.
    if (saved.playedDialogueId && Array.isArray(saved.playedTurns) && saved.playedTurnsDate === listenToday()) {
      LP.playedDialogueId = saved.playedDialogueId;
      LP.playedTurns = new Set(saved.playedTurns.filter(n => Number.isInteger(n)));
      LP.playedTurnsDate = saved.playedTurnsDate;
    }
  } else {
    LP.source = "aef";
    LP.level = K.currentPathLevel().id;
    LP.list = playlist(LP.level, LP.source);
    LP.i = 0;
    LP.sourceKey = LP.source + ":" + LP.level;
  }
}
function screenListen(opts) {
  P3(); applySpeed();
  restoreListenPosForProfile();
  dropPlayedTurnsIfOtherDay();
  if (!LP.level) LP.level = K.currentPathLevel().id;
  const key = LP.source + ":" + LP.level;
  if (LP.sourceKey !== key || !LP.list.length) {
    listenStop();
    LP.list = playlist(LP.level, LP.source);
    LP.i = 0;
    LP.sourceKey = key;
    clearPlayedTurns();
    saveListenPos();
  }
  const it = LP.list[LP.i];
  const samePage = LP.rendered && K.view.name === "listen";
  const y = window.scrollY;
  const prevPlEl = samePage ? document.querySelector(".playlist") : null;
  const prevPlTop = prevPlEl ? prevPlEl.scrollTop : 0;
  LP.rendered = true;
  const book = LP.source === "aef" ? aefBookForLevel(LP.level) : null;
  K.render(K.topBar("فقط گوش دادن", "home") +
    '<div class="hero"><h1>🎧 فقط گوش دادن</h1><p>' + (LP.source === "aef" ? "پادکست مکالمه‌های تألیفی سطح‌بندی‌شده (Starter تا Level 5 و سطح مستقل پیشرفته C2)." : "مثل پادکست، گفتگوها و جمله‌های درس‌های سطح را پشت سر هم گوش کن.") + '</p></div>' +
    '<div class="card"><div class="row" id="listen-source" style="justify-content:center;margin-bottom:10px">' +
    '<button class="btn ' + (LP.source === "aef" ? "pri" : "") + '" data-p3="listen-source" data-v="aef">📘 مکالمه‌های سطح‌بندی‌شده</button>' +
    '<button class="btn ' + (LP.source === "lessons" ? "pri" : "") + '" data-p3="listen-source" data-v="lessons">📚 جمله‌های درس‌ها</button></div>' +
    '<div class="switch"><span>' + "سطح" + '</span><select id="listen-level" style="width:auto">' + K.LEVELS.map(L => { const b = LP.source === "aef" ? aefBookForLevel(L.id) : null; return '<option value="' + L.id + '" ' + (L.id === LP.level ? "selected" : "") + '>' + esc(b ? b.titleFa + " · " + L.code : L.code) + '</option>'; }).join("") + '</select></div>' +
    (book ? '<div class="small muted" id="listen-book">' + esc(book.titleEn) + ' · ' + faNum(new Set(LP.list.map(x => x.dialogueId)).size) + ' مکالمه · ' + faNum(LP.list.length) + ' جمله</div>' : "") + '</div>' +
    '<div class="card player" style="text-align:center"' +
      (it && (it.dialogueId || it.lessonConversation) ? ' data-mot-conversation="' + esc(it.dialogueId || it.lessonConversation) + '"' : '') + '>' +
    (it && it.aef ? '<div class="small" id="listen-src" dir="auto"><b>' + esc(it.book) + '</b> · <span dir="ltr">' + esc(it.unit) + '</span><br><span class="en" dir="ltr">' + esc(it.titleEn) + '</span> · ' + esc(it.titleFa) + '<br>🗣️ ' + esc(it.sp) + (it.spFa ? " (" + esc(it.spFa) + ")" : "") + (it.accent ? ' · <span dir="ltr">' + esc(it.accent.toUpperCase()) + '</span>' : "") + ' · نوبت ' + faNum(it.turnNo) + ' از ' + faNum(it.turnCount) + ' · ' + faNum(LP.i + 1) + ' از ' + faNum(LP.list.length) + '</div>'
      : it ? '<div class="small muted" id="listen-src">' + esc(it.src || "") + (it.sp ? " · " + esc(it.sp) : "") + ' · ' + faNum(LP.i + 1) + ' از ' + faNum(LP.list.length) + '</div>' : "") +
    (it ? '<div class="player-en en" dir="ltr" id="listen-en">' + esc(it.en) + '</div>' +
      '<div class="player-fa muted" id="listen-fa">' + (LP.showFa ? esc(it.fa || "ترجمهٔ جدا برای این جمله ثبت نشده") : "•••") + '</div>'
      : '<p>برای این سطح جمله‌ای پیدا نشد.</p>') +
    '<div class="bar"><i style="width:' + (LP.list.length ? (LP.i + 1) / LP.list.length * 100 : 0) + '%"></i></div>' +
    '<div class="row" style="justify-content:center;margin-top:12px">' +
    '<button class="btn" data-p3="listen-prev" aria-label="قبلی">⏮️</button>' +
    '<button class="btn pri" data-p3="listen-toggle" id="listen-toggle">' + (LP.playing ? "⏸️ توقف" : "▶️ پخش") + '</button>' +
    '<button class="btn" data-p3="listen-next" aria-label="بعدی">⏭️</button></div>' +
    '<div class="row" style="justify-content:center;margin-top:8px">' +
    '<button class="btn ghost" data-p3="listen-restart" id="listen-restart">🔄 از اول</button>' +
    '<button class="btn ghost" data-p3="listen-fa">' + (LP.showFa ? "پنهان کردن ترجمه" : "نمایش ترجمهٔ فارسی") + '</button>' +
    '<button class="btn ghost" data-p3="listen-repeat">' + (LP.repeat ? "🔂 تکرار این جمله: روشن" : "🔁 تکرار این جمله: خاموش") + '</button>' +
    (it ? '<button class="btn ghost" data-practice="' + esc(it.en) + '">🎙️ تمرین تلفظ</button>' : "") + '</div></div>' +
    '<div class="card"><h3>فهرست پخش</h3><div class="playlist">' + LP.list.map((x, j) => (x.aef && (j === 0 || LP.list[j - 1].dialogueId !== x.dialogueId) ? '<div class="small listen-dlg-head" style="margin:10px 0 4px;font-weight:700"><span dir="ltr">' + esc(x.unit) + '</span> · ' + esc(x.titleFa) + '</div>' : "") + '<button class="pl-item ' + (j === LP.i ? "on" : "") + '" data-p3="listen-jump" data-j="' + j + '"><span class="en" dir="ltr">' + esc(x.en) + '</span>' + (LP.showFa && x.fa ? '<span class="small muted" style="display:block">' + esc(x.fa) + '</span>' : "") + '</button>').join("") + '</div></div>' + K.navBar("home"), { preserveScroll: samePage });
  if (samePage) {
    if (window.LinguaScroll) window.LinguaScroll.markProgrammatic(250);
    window.scrollTo(0, y);
    const plEl = document.querySelector(".playlist");
    if (plEl) plEl.scrollTop = prevPlTop;
  }
  const forceScroll = !!(opts && opts.forceScroll);
  const activeListenEl = document.querySelector(".playlist .pl-item.on") || document.getElementById("listen-en");
  if (samePage && (LP.playing || forceScroll) && activeListenEl && window.LinguaScroll) {
    window.LinguaScroll.centerActive(activeListenEl, { scope: "listen", key: LP.sourceKey + ":" + LP.i, force: forceScroll });
  }
}
function listenPlayCurrent() {
  const it = LP.list[LP.i]; if (!it) { LP.playing = false; return; }
  const tok = ++LP.token;
  const p = P3(); p.listen.played++; K.save();
  saveListenPos();
  applySpeed();
  K.Audio.speak(it.en, false, (errCode) => {
    if (tok !== LP.token || !LP.playing) return;
    if (errCode) { LP.playing = false; if (K.view.name === "listen") screenListen(); return; }
    // Item 4: Track played turns for the current AEF dialogue; full completion logs daily activity (max once/day)
    if (it.aef && it.dialogueId) {
      const today = listenToday();
      // 3.5.1: turns heard on an earlier day never count toward today's completion.
      if (LP.playedTurnsDate !== today || LP.playedDialogueId !== it.dialogueId) {
        LP.playedDialogueId = it.dialogueId;
        LP.playedTurns = new Set();
        LP.playedTurnsDate = today;
      }
      LP.playedTurns.add(it.turnNo);
      if (LP.playedTurns.size >= it.turnCount) {
        if (window.LinguaAefAPI && typeof window.LinguaAefAPI.recordDailyActivity === "function") {
          window.LinguaAefAPI.recordDailyActivity(it.dialogueId);
        }
        // 3.5.1: clear right after the completion check so a single later sentence cannot re-trigger it.
        clearPlayedTurns();
      }
    }
    if (!LP.repeat) {
      if (LP.i < LP.list.length - 1) {
        LP.i++;
        saveListenPos();
      } else {
        saveListenPos();
        LP.playing = false;
        if (K.view.name === "listen") screenListen();
        return;
      }
    } else {
      saveListenPos();
    }
    if (K.view.name === "listen") screenListen();
    setTimeout(() => { if (tok === LP.token && LP.playing) listenPlayCurrent(); }, 800);
  }, it.accent || undefined, (it.aef && it.gender) ? { gender: it.gender, pitchOffset: it.pitchOffset || 0 } : null);
}
function listenStop() { const was = LP.playing; LP.playing = false; LP.token++; if (was) K.Audio.stop(); }
window.LinguaListenStop = function () { listenStop(); LP.rendered = false; };
/* 3.5.1: called right after a backup restore. Drops ALL in-memory Listen-only state so it can never
   overwrite the restored lingua_listen_pos_v1:* position; the next visit reloads it from storage. */
window.LinguaListenReset = function () {
  listenStop();
  LP.profileId = null;
  LP.sourceKey = null;
  LP.source = "aef";
  LP.level = null;
  LP.list = [];
  LP.i = 0;
  clearPlayedTurns();
  LP.rendered = false;
};

/* ================= HOME & SETTINGS ================= */
window.LinguaPhase3HomeHtml = function () {
  const p = P3();
  const errs = Object.values(p.errors).reduce((a, e) => a + e.count, 0);
  return '<div class="card"><h3>تمرین گفتاری و معلم</h3><div class="grid2 tiles">' +
    '<button class="tile" data-go="tutor"><span class="tic">🧑‍🏫</span><b>معلم هوشمند</b><span class="small muted">گفتگوی تعاملی</span></button>' +
    '<button class="tile" data-go="pronlab"><span class="tic">🎙️</span><b>آزمایشگاه تلفظ</b><span class="small muted">صداهای سخت</span></button>' +
    '<button class="tile" data-go="listen"><span class="tic">🎧</span><b>فقط گوش دادن</b><span class="small muted">مثل پادکست</span></button>' +
    '<button class="tile" data-go="idioms"><span class="tic">💬</span><b>اصطلاحات روزمره</b><span class="small muted">گرامر یا اصطلاح؟</span></button>' +
    '<button class="tile" data-go="videos"><span class="tic">🎬</span><b>ویدئوهای آموزشی</b><span class="small muted">Exit West Institute</span></button><button class="tile" data-go="reading"><span class="tic">📖</span><b>درک مطلب</b><span class="small muted">متن سطح‌بندی‌شده</span></button><button class="tile" data-go="writing"><span class="tic">✍️</span><b>کارگاه نوشتن</b><span class="small muted">ارزیابی معلم</span></button><button class="tile" data-go="dialogues"><span class="tic">🎭</span><b>نقش‌آفرینی</b><span class="small muted">گفتگوی چندمرحله‌ای</span></button>' +
    '<button class="tile" data-go="errors"><span class="tic">📒</span><b>دفترچهٔ خطاها</b><span class="small muted">' + faNum(errs) + ' خطا ثبت شده</span></button>' +
    '</div></div>';
};
window.LinguaPhase3SettingsHtml = function () {
  const p = P3(); const t = p.tutor;
  const cfg = onlineCfg || { url: "", code: "", quota: 30 };
  const mic = Voice.micStatus();
  const micFa = mic.granted === true ? "اجازه داده شده" : mic.granted === false ? (mic.unsupported ? "ضبط در این محیط پشتیبانی نمی‌شود" : "اجازه داده نشده") : "هنگام اولین ضبط پرسیده می‌شود";
  return '<div class="card" id="tutor-settings"><h3>معلم هوشمند</h3>' +
    '<div class="switch"><span>شخصیت معلم</span><select id="tutor-persona" style="width:auto">' + TU.personas.map(x => '<option value="' + x.id + '" ' + (t.persona === x.id ? "selected" : "") + '>' + x.icon + ' ' + esc(x.name) + ' — ' + esc(x.descFa) + '</option>').join("") + '</select></div>' +
    '<div class="switch"><span>لحن معلم</span><select id="tutor-tone" style="width:auto">' + TU.tones.map(x => '<option value="' + x.id + '" ' + (t.tone === x.id ? "selected" : "") + '>' + esc(x.fa) + '</option>').join("") + '</select></div>' +
    '<div class="switch"><span>سرعت گفتار معلم</span><select id="tutor-speed" style="width:auto"><option value="normal" ' + (t.speed !== "slow" ? "selected" : "") + '>عادی</option><option value="slow" ' + (t.speed === "slow" ? "selected" : "") + '>آهسته</option></select></div>' +
    '<div class="switch"><span>لهجهٔ معلم و تلفظ</span><select id="accent2" style="width:auto"><option value="us" ' + (p.settings.accent === "us" ? "selected" : "") + '>آمریکایی</option><option value="uk" ' + (p.settings.accent === "uk" ? "selected" : "") + '>بریتانیایی</option></select></div></div>' +
    '<div class="card" id="voice-settings"><h3>میکروفون و تشخیص گفتار</h3>' +
    '<div class="small">میکروفون: <b>' + esc(micFa) + '</b></div>' +
    '<div class="small">تشخیص گفتار: <b>' + esc(Voice.speechStatusFa().text) + '</b></div>' +
    (isNative() && mic.granted === false ? '<div class="row" style="margin-top:8px"><button class="btn" data-p3="ask-mic">درخواست اجازهٔ میکروفون</button> <button class="btn ghost" data-p3="app-settings">تنظیمات مجوزهای برنامه</button></div>' : "") + '</div>' +
    '<div class="card" id="online-settings"><h3>سرور معلم آنلاین (اختیاری)</h3>' +
    onlineStatusHtml() +
    '<p class="small muted">سرور معلم آنلاین از قبل داخل برنامه تنظیم شده و آماده است. اگر خواستی می‌توانی نشانی را عوض کنی یا با «حذف سرور» به حالت آفلاین برگردی. کلیدهای سرویس‌های هوش مصنوعی فقط روی همان سرور می‌مانند و هرگز داخل برنامه نیستند. این تنظیم برای کل دستگاه است.</p>' +
    '<label class="small">نشانی سرور (https)</label><input type="url" id="online-url" dir="ltr" placeholder="https://your-server.example" value="' + esc(cfg.url || "") + '">' +
    '<label class="small">کد دسترسی معلم هوشمند</label><input type="password" id="online-code" dir="ltr" value="' + esc(cfg.code || "") + '" autocomplete="off">' +
    '<label class="small">سقف درخواست روزانه برای هر پروفایل</label><input type="number" id="online-quota" min="1" max="600" value="' + esc(cfg.quota || 300) + '">' +
    '<div class="small" id="quota-counter">مصرف امروز این پروفایل: ' + faNum(quotaUsed()) + ' از ' + faNum(cfg.quota || 300) + '</div>' +
    '<div class="row" style="margin-top:8px"><button class="btn pri" data-p3="online-save">ذخیره</button><button class="btn" data-p3="online-test">بررسی اتصال</button>' + (cfg.url ? '<button class="btn ghost" data-p3="online-clear">حذف سرور</button>' : "") + '</div>' +
    '<div class="small muted" id="online-test-result">' + esc(onlineHealth.text ? "آخرین بررسی: " + onlineHealth.text : "") + '</div></div>';
};

/* ================= routing & events ================= */
window.LinguaPhase3Routes = {
  pronlab: () => screenPronLab(),
  sound: (v) => screenSound(v.id),
  practice: () => screenPractice(),
  tutor: () => screenTutor(),
  errors: () => screenErrors(),
  listen: () => screenListen()
};
window.LinguaPhase3Back = function () {
  if (K.view.name === "tutor" && tutorState.mode === "chat") { tutorState.mode = "list"; tutorState.pending = null; screenTutor(); return true; }
  if (K.view.name === "listen") listenStop();
  return false;
};
window.LinguaPhase3Click = async function (e) {
  const pr = e.target.closest("[data-practice]");
  if (pr) {
    e.stopPropagation();
    practiceTarget = pr.getAttribute("data-practice");
    practiceBack = ["lesson", "listen", "pronlab", "sound", "word", "review"].includes(K.view.name) ? K.view.name : "home";
    await K.go("practice"); return true;
  }
  const b = e.target.closest("[data-p3]");
  if (!b) {
    const g = e.target.closest("[data-go]");
    if (g) { if (K.view.name === "listen" && g.getAttribute("data-go") !== "listen") listenStop(); if (g.getAttribute("data-go") === "tutor") tutorState.mode = "list"; }
    return false;
  }
  const a = b.getAttribute("data-p3");
  const p = P3();
  if (a === "accent") { p.settings.accent = b.getAttribute("data-v"); await K.save();
    if (document.querySelector("[data-master-part]")) document.querySelectorAll('[data-p3="accent"]').forEach(x => x.classList.toggle("on", x.getAttribute("data-v") === p.settings.accent)); // stay inside the open lesson
    else await K.route();
    return true; }
  if (a === "speed") { // change speed in place: the learner stays exactly where they are in the lesson
    const v = +b.getAttribute("data-v") || 1;
    p.settings.rate = v; p.settings.speed = v < 0.85 ? "slow" : "normal"; applySpeed();
    document.querySelectorAll('[data-p3="speed"]').forEach(x => x.classList.toggle("on", +x.getAttribute("data-v") === v));
    await K.save(); return true;
  }
  if (a.indexOf("rec-") === 0 || a === "listen-start" || a === "listen-stop") { const id = b.getAttribute("data-id"); if (id && shadow[id]) return shadowAction(a, id); }
  if (a === "sound") { soundView.tab = "guide"; soundView.quiz = null; await K.go("sound", { id: b.getAttribute("data-id") }); return true; }
  if (a === "sound-tab") { soundView.tab = b.getAttribute("data-v"); screenSound(soundView.id); return true; }
  if (a === "pair-seq") { const x = b.getAttribute("data-a"), y = b.getAttribute("data-b"); K.Audio.speak(x, false, () => setTimeout(() => K.Audio.speak(y, false), 500)); return true; }
  if (a === "quiz-start") { const s = PRON.sounds.find(x => x.id === soundView.id); soundView.quiz = makeQuiz(s); screenSound(soundView.id); setTimeout(() => K.Audio.speak(soundView.quiz.items[0].say, false), 300); return true; }
  if (a === "quiz-pick") {
    const q = soundView.quiz; const it = q.items[q.i]; if (it.choice != null) return true;
    it.choice = +b.getAttribute("data-j");
    const ok = it.options[it.choice] === it.say; if (ok) q.ok++;
    const st = p.pron.sounds[soundView.id] || { quizOk: 0, quizTotal: 0, practiced: 0 }; st.quizTotal++; if (ok) st.quizOk++; p.pron.sounds[soundView.id] = st; await K.save(); if (window.LinguaP4) window.LinguaP4.event("listenQuiz", { ok, sound: soundView.id });
    screenSound(soundView.id); return true;
  }
  if (a === "quiz-next") { const q = soundView.quiz; q.i++; if (q.i >= q.items.length) { q.done = true; if (q.ok >= q.items.length * 0.8) K.celebrate("آفرین!", "گوش تو دارد صداها را خوب تشخیص می‌دهد.", false); } screenSound(soundView.id); if (!q.done) setTimeout(() => K.Audio.speak(q.items[q.i].say, false), 300); return true; }
  if (a === "scenario") { startScenario(b.getAttribute("data-id")); return true; }
  if (a === "tutor-list") { tutorState.mode = "list"; tutorState.finished = false; tutorState.pending = null; screenTutor(); return true; }
  if (a === "tutor-send") { const i = document.getElementById("tutor-input"); await tutorUserInput(i ? i.value : "", "text"); return true; }
  if (a === "tutor-speak") {
    tutorState.speechError = null; tutorState.partial = ""; tutorState.speech = true; screenTutor();
    const ok = await Voice.startListening("tutor", async (ev) => {
      if (ev.error) { tutorState.speech = false; tutorState.speechError = ev.error; screenTutor(); }
      else if (ev.partial != null) tutorState.partial = ev.partial;
      else if (ev.result) { tutorState.speech = false; await tutorUserInput(ev.result.text || "", "speech"); }
    });
    if (!ok) tutorState.speech = false;
    return true;
  }
  if (a === "tutor-skip-fix") { tutorState.pending = null; await advanceTutor("", true); return true; }
  if (a === "tutor-use-correct") { const i = document.getElementById("tutor-input"); if (i && tutorState.pending) { i.value = tutorState.pending.target; i.focus(); } return true; }
  if (a === "practice-error") {
    const er = p.errors[b.getAttribute("data-id")]; if (!er) return true;
    Object.assign(tutorState, { scenario: TU.scenarios.find(s => s.id === "free"), mode: "chat", msgs: [], pending: null, finished: false });
    const ex = er.examples[0];
    pushMsg("tutor", { en: "Let's practise a mistake from your notebook. Say or write the correct sentence.", fa: "بیا خطایی را از دفترچه‌ات تمرین کنیم. جملهٔ درست را بگو یا بنویس." });
    pushMsg("tutor", { kind: "correction", lead: "جمله‌ای که قبلاً نوشتی یا گفتی:", mistakes: [{ original: ex.wrong, why: er.why }], corrected: ex.right, ask: "جملهٔ درست را دوباره بنویس یا بگو:" });
    tutorState.pending = { target: ex.right, ids: [er.id], tries: 0 };
    await K.go("tutor"); return true;
  }
  if (a === "online-send") { await onlineSend(); return true; }
  if (a === "online-save") {
    const url = document.getElementById("online-url").value.trim();
    if (url && !/^https:\/\//i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(url)) { toast("نشانی سرور باید با https:// شروع شود."); return true; }
    onlineCfg = { url: url, code: document.getElementById("online-code").value.trim(), quota: Math.max(1, Math.min(600, +document.getElementById("online-quota").value || 300)), disabled: !url };
    await saveSettingsAll(onlineCfg); toast("تنظیمات سرور ذخیره شد.");
    if (url) await OnlineAI.health(); else { onlineHealth.ok = false; onlineHealth.text = ""; }
    K.route(); return true;
  }
  if (a === "online-test") { await OnlineAI.health(); toast(onlineHealth.ok ? "اتصال برقرار است." : "اتصال برقرار نشد: " + onlineHealth.text); K.route(); return true; }
  if (a === "online-clear") { onlineCfg = { url: "", code: "", quota: (onlineCfg && onlineCfg.quota) || 300, disabled: true }; onlineHealth.ok = false; onlineHealth.text = ""; await saveSettingsAll(onlineCfg); p.tutor.mode = "offline"; await K.save(); K.route(); return true; }
  if (a === "ask-mic") { await Voice.ensureMic("settings"); K.route(); return true; }
  if (a === "app-settings") { if (isNative() && N().openAppSettings) N().openAppSettings(); return true; }
  if (a === "listen-toggle") { const starting = !LP.playing; if (LP.playing) listenStop(); else { if (window.LinguaScroll) window.LinguaScroll.clearManualCooldown(); LP.playing = true; if (window.LinguaHomePath) window.LinguaHomePath.onActivity("listen"); listenPlayCurrent(); } screenListen({ forceScroll: starting }); return true; }
  if (a === "listen-next") { if (window.LinguaScroll) window.LinguaScroll.clearManualCooldown(); const was = LP.playing; listenStop(); LP.i = Math.min(LP.i + 1, Math.max(0, LP.list.length - 1)); saveListenPos(); if (was) { LP.playing = true; listenPlayCurrent(); } screenListen({ forceScroll: true }); return true; }
  if (a === "listen-prev") { if (window.LinguaScroll) window.LinguaScroll.clearManualCooldown(); const was = LP.playing; listenStop(); LP.i = Math.max(LP.i - 1, 0); saveListenPos(); if (was) { LP.playing = true; listenPlayCurrent(); } screenListen({ forceScroll: true }); return true; }
  if (a === "listen-jump") { if (window.LinguaScroll) window.LinguaScroll.clearManualCooldown(); const was = LP.playing; listenStop(); LP.i = Math.max(0, Math.min(Math.max(0, LP.list.length - 1), +b.getAttribute("data-j") | 0)); saveListenPos(); if (was) { LP.playing = true; listenPlayCurrent(); } screenListen({ forceScroll: true }); return true; }
  if (a === "listen-restart") { if (window.LinguaScroll) window.LinguaScroll.clearManualCooldown(); const was = LP.playing; listenStop(); LP.i = 0; clearPlayedTurns(); saveListenPos(); if (was) { LP.playing = true; listenPlayCurrent(); } screenListen({ forceScroll: true }); return true; }
  if (a === "listen-fa") { LP.showFa = !LP.showFa; screenListen(); return true; }
  if (a === "listen-source") { const v = b.getAttribute("data-v") === "lessons" ? "lessons" : "aef"; if (v !== LP.source) { listenStop(); LP.source = v; LP.sourceKey = null; } screenListen(); return true; }
  if (a === "listen-repeat") { LP.repeat = !LP.repeat; screenListen(); return true; }
  return false;
};
window.LinguaPhase3Change = async function (e) {
  const el = e.target; const p = P3(); if (!p) return false;
  if (el.id === "listen-level") { listenStop(); LP.level = el.value; LP.sourceKey = null; screenListen(); return true; }
  if (el.id === "tutor-persona") { p.tutor.persona = el.value; await K.save(); return true; }
  if (el.id === "tutor-tone") { p.tutor.tone = el.value; await K.save(); return true; }
  if (el.id === "tutor-speed") { p.tutor.speed = el.value; await K.save(); return true; }
  if (el.id === "accent2") { p.settings.accent = el.value; await K.save(); return true; }
  if (el.id === "accent") { setTimeout(() => { if (K.view.name === "settings") K.route(); }, 0); return false; }
  if (el.id === "tutor-mode") { p.tutor.mode = el.value; await K.save(); if (el.value === "online") await OnlineAI.health(); screenTutor(); return true; }
  return false;
};
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && e.target && e.target.id === "tutor-input") { e.preventDefault(); tutorUserInput(e.target.value, "text"); }
});

settingsAll().then(s => { onlineCfg = s; if (s.url) OnlineAI.health().then(() => { if (["settings", "tutor"].includes(K.view.name)) K.route(); }); else if (["settings", "tutor"].includes(K.view.name)) K.route(); });
window.LinguaPhase3Debug = { toks, soundPitfalls,  applySpeed, SPEEDS, compareHtml, OnlineAI, quotaUsed, Voice, shadow, tutorState, LP, detectMistakes, alignWords, syllables, playlist, lessonPlaylist, aefPlaylist, onlineChat, get onlineCfg() { return onlineCfg; } };
})();
