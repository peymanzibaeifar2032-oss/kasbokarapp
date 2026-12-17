// RADAR web chat: streams from /api/radar-research?op=chat (SSE). Token = the same Google-login token as research.
(function () {
  "use strict";
  var KEY = "radar-web-token", CKEY = "radar-chat-threads";
  var $ = function (id) { return document.getElementById(id); };
  var token = function () { return localStorage.getItem(KEY); };
  var threads = []; try { threads = JSON.parse(localStorage.getItem(CKEY) || "[]"); } catch (e) { threads = []; }
  var cur = null, busy = false, imgMode = false, stencilMode = false, webMode = false, pending = [];
  var audioEl = new Audio(); audioEl.playsInline = true;


  var STENCIL_RE = /اسکیچ|اسکچ|استنسیل|استنسل|خط[\s‌]?کشی|لاین[\s‌]?آرت|طرح خطی|تریس|stencil|sketch|outline|line[\s-]?art|trace/i;
  // fake tool call a model may print instead of an image ({"action":"dalle.text2im","action_input":"{\"prompt\":...}"})
  function toolPrompt(t) {
    t = String(t || "");
    if (!/action_input|text2im|dall-?e|"action"\s*:/i.test(t)) return null;
    var m = /prompt\\*"\s*:\s*\\*"([\s\S]*?)\\*"\s*[,}\n]/i.exec(t);
    return m ? m[1].replace(/\\+n/g, " ").replace(/\\+/g, "").replace(/\s+/g, " ").trim().slice(0, 1500) || null : null;
  }
  var GEN_RE = /(بساز|بکش|طراحی کن|طراحی بکن|draw|generate)[\s\S]{0,30}(طرح|تاتو|تصویر|عکس|لوگو|نقاشی)|(طرح|تاتو|تصویر|لوگو|نقاشی)[\s\S]{0,30}(بساز|بکش|طراحی کن|draw|generate)/i;
  function lastImage() { for (var i = cur.msgs.length - 1; i >= 0; i--) { var m = cur.msgs[i]; if (m.images && m.images[0]) return m.images[0]; if (m.img) return m.img; } return null; }
  function grayOf(url) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1000 / Math.max(im.width, im.height)), w = Math.max(32, Math.round(im.width * k)), h = Math.max(32, Math.round(im.height * k));
        var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
        var d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), i, s = "";
        for (i = 0; i < w * h; i++) g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000;
        for (i = 0; i < g.length; i += 0x8000) s += String.fromCharCode.apply(null, g.subarray(i, i + 0x8000));
        res({ w: w, h: h, gray: btoa(s) });
      };
      im.onerror = function () { rej(new Error("عکس خوانده نشد؛ دوباره پیوستش کن.")); }; im.src = url;
    });
  }
  function save() { try { localStorage.setItem(CKEY, JSON.stringify(threads.slice(0, 30))); } catch (e) { // storage full: drop images from old threads
      threads.forEach(function (t, i) { if (i > 0) t.msgs.forEach(function (m) { delete m.images; delete m.img; }); }); try { localStorage.setItem(CKEY, JSON.stringify(threads.slice(0, 20))); } catch (e2) {} } }
  function newThread() { cur = { id: Date.now(), title: "گفتگوی جدید", msgs: [] }; threads.unshift(cur); renderThreads(); render(); }
  function renderThreads() {
    var s = $("threads"); s.innerHTML = "";
    threads.forEach(function (t) { var o = document.createElement("option"); o.value = t.id; o.textContent = t.title; if (cur && t.id === cur.id) o.selected = true; s.appendChild(o); });
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : null; }
  function md(src) {
    var out = [], code = false, buf = [], list = null;
    function inline(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (m, a, u) { return '<a href="' + u + '" target="_blank" rel="noopener">' + a + "</a>"; }); }
    function close() { if (list) { out.push("</" + list + ">"); list = null; } }
    String(src).split("\n").forEach(function (l) {
      if (/^```/.test(l)) { if (code) { out.push("<pre>" + esc(buf.join("\n")) + "</pre>"); buf = []; code = false; } else { close(); code = true; } return; }
      if (code) { buf.push(l); return; }
      var m;
      if ((m = /^#{1,6}\s+(.*)/.exec(l))) { close(); out.push("<h4>" + inline(m[1]) + "</h4>"); }
      else if ((m = /^\s*[-*•]\s+(.*)/.exec(l))) { if (list !== "ul") { close(); out.push("<ul>"); list = "ul"; } out.push("<li>" + inline(m[1]) + "</li>"); }
      else if ((m = /^\s*[\d۰-۹]+[.)]\s+(.*)/.exec(l))) { if (list !== "ol") { close(); out.push("<ol>"); list = "ol"; } out.push("<li>" + inline(m[1]) + "</li>"); }
      else if (!l.trim()) { close(); out.push("<div style='height:6px'></div>"); }
      else { close(); out.push("<div>" + inline(l) + "</div>"); }
    });
    if (code) out.push("<pre>" + esc(buf.join("\n")) + "</pre>"); close();
    return out.join("");
  }
  function bubble(m) {
    var d = document.createElement("div"); d.className = "m " + (m.role === "user" ? "u" : "a");
    var h = m.role === "user" ? esc(m.content).replace(/\n/g, "<br>") : md(m.content || "…");
    (m.images || []).forEach(function (s) { if (/^data:image\//.test(s)) h += '<img src="' + s + '">'; });
    (m.fileNames || []).forEach(function (n) { h += '<div class="badge">📄 ' + esc(n) + "</div>"; });
    if (m.img && /^data:image\/[a-z+]+;base64,/.test(m.img)) h += '<img src="' + m.img + '"><a class="badge" download="radar-tattoo.png" href="' + m.img + '">⬇️ ذخیره تصویر</a>';
    if (m.sources && m.sources.length) h += '<div class="src">' + m.sources.map(function (s, i) { var u = safeUrl(s.url); return u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">[' + (i + 1) + "] " + esc(s.title || u) + "</a>" : ""; }).join("") + "</div>";
    if (m.provider) h += '<div class="badge">⚡ ' + esc(m.provider) + "</div>";
    d.innerHTML = h;
    if (m.content && m.content.trim() && m.content !== "…") {
      var cb = document.createElement("button"); cb.type = "button"; cb.className = "cpb"; cb.textContent = "📋 کپی";
      cb.onclick = function (e) { e.stopPropagation(); copyText(m.content, cb); };
      d.appendChild(cb);
    }
    return d;
  }
  function copyText(text, btn) {
    function ok() { var o = btn.textContent; btn.textContent = "✅ کپی شد"; setTimeout(function () { btn.textContent = o; }, 1500); }
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:0;left:0;opacity:0"; document.body.appendChild(ta);
      var sel = window.getSelection(), range = sel.rangeCount ? sel.getRangeAt(0) : null;
      ta.contentEditable = "true"; ta.readOnly = false; ta.select(); ta.setSelectionRange(0, text.length);
      var done = false; try { done = document.execCommand("copy"); } catch (e) {}
      document.body.removeChild(ta); if (range) { sel.removeAllRanges(); sel.addRange(range); }
      if (done) ok(); else alert("کپی نشد؛ متن را لمس طولانی کن و انتخاب کن.");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fallback); else fallback();
  }
  function render() {
    var log = $("log"); log.innerHTML = "";
    if (!token()) { log.innerHTML = '<div class="welcome">برای چت اول با گوگل وارد شو.<br><a class="chip" href="/api/radar-login?app=web">ورود با گوگل</a></div>'; return; }
    if (!cur.msgs.length) log.innerHTML = '<div class="welcome">سلام 👋 من رادارم.<br>هر سؤالی داری بپرس، عکس یا طرح تاتو بفرست، فایل بده،<br>یا با «🎨 طرح تاتو» طرح بساز و اصلاح کن، یا با «🎙️ مکالمه صوتی» حرف بزن.</div>';
    cur.msgs.forEach(function (m) { log.appendChild(bubble(m)); });
    log.scrollTop = log.scrollHeight;
  }
  function renderAtt() {
    $("att").innerHTML = pending.map(function (p, i) { return p.image ? '<span style="position:relative;display:inline-block"><img src="' + p.image + '" style="width:64px;height:64px;object-fit:cover;border-radius:10px;display:block"><a href="#" data-i="' + i + '" style="position:absolute;top:2px;right:2px;background:#000c;color:#fff;border-radius:50%;width:22px;height:22px;text-align:center;line-height:22px;text-decoration:none;font-size:12px">✕</a></span>' : '<span class="chip">📄 ' + esc(p.name) + ' <a href="#" data-i="' + i + '">✕</a></span>'; }).join("");
    $("txt").placeholder = pending.length ? "توضیح یا سؤالت درباره‌ی پیوست‌ها…" : (imgMode ? "طرح رو توصیف کن (برای اصلاح، عکس اسکیچ رو هم پیوست کن)…" : "هر چی می‌خوای بپرس…");
  }
  $("att").onclick = function (e) { var i = e.target.getAttribute && e.target.getAttribute("data-i"); if (i !== null && i !== undefined) { e.preventDefault(); pending.splice(+i, 1); renderAtt(); } };

  function resizeImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.85)); };
      im.onerror = rej; im.src = url;
    });
  }
  function readB64(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = rej; r.readAsDataURL(file); }); }
  async function addFiles(list) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.size > 6e6) { alert("فایل «" + f.name + "» بزرگ‌تر از ۶ مگابایت است."); continue; }
      if (/^image\//.test(f.type)) pending.push({ name: f.name || "عکس", image: await resizeImage(f) });
      else pending.push({ name: f.name, file: { name: f.name, mime: f.type || "application/octet-stream", data: await readB64(f) } });
    }
    renderAtt();
  }
  $("attach").onclick = function () { $("fileIn").setAttribute("accept", "image/*,.pdf,.txt,.md,.csv,.json,.docx,.xlsx"); $("fileIn").click(); };
  $("tCam").onclick = function () { $("camIn").click(); };
  $("tGal").onclick = function () { $("fileIn").setAttribute("accept", "image/*"); $("fileIn").click(); };
  $("tFile").onclick = function () { $("fileIn").setAttribute("accept", ".pdf,.txt,.md,.csv,.json,.docx,.xlsx"); $("fileIn").click(); };
  $("fileIn").onchange = function () { addFiles(this.files); this.value = ""; };
  $("camIn").onchange = function () { addFiles(this.files); this.value = ""; };
  $("tStencil").onclick = function () { stencilMode = !stencilMode; this.classList.toggle("on", stencilMode); };
  $("tImg").onclick = function () { imgMode = !imgMode; this.classList.toggle("on", imgMode); $("txt").placeholder = imgMode ? "طرح رو توصیف کن (برای اصلاح، عکس اسکیچ رو هم پیوست کن)…" : "هر چی می‌خوای بپرس…"; };
  $("tWeb").onclick = function () { webMode = !webMode; this.classList.toggle("on", webMode); };
  $("newc").onclick = newThread;
  $("threads").onchange = function () { var id = +this.value; cur = threads.find(function (t) { return t.id === id; }) || cur; render(); };
  $("txt").addEventListener("input", function () { this.style.height = "auto"; this.style.height = Math.min(140, this.scrollHeight) + "px"; });
  $("txt").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) { e.preventDefault(); send(); } });
  $("send").onclick = function () { send(); };

  async function api(op, body) {
    var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, op === "chat" ? 50000 : 90000), r;
    try { r = await fetch("/api/radar-research?op=" + op, { method: "POST", signal: ac.signal, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token() }, body: JSON.stringify(body) }); }
    catch (e) { throw new Error("سرور دیر جواب داد؛ دوباره امتحان کن."); } finally { clearTimeout(tm); }
    if (r.status === 401) { var d = await r.json().catch(function () { return {}; }); if (d.reason !== "not_approved" && d.reason !== "blocked") localStorage.removeItem(KEY); throw new Error(d.message || "دوباره وارد شو."); }
    if (!r.ok) { var e = await r.json().catch(function () { return {}; }); throw new Error(e.message || "خطا در ارتباط (" + r.status + ")"); }
    return r;
  }
  function histMsgs() {
    return cur.msgs.filter(function (m) { return (m.content || m.images) && !m.err; }).slice(-20).map(function (m, i, a) {
      var o = { role: m.role, content: m.content || "" };
      if (m.role === "user" && i >= a.length - 4 && m.images) o.images = m.images;
      if (m.role === "user" && i === a.length - 1 && m.files) o.files = m.files;
      return o;
    });
  }
  async function send(textOverride, voice, onSent) {
    if (busy || !token()) return null;
    var text = (textOverride != null ? textOverride : $("txt").value).trim();
    if (!text && !pending.length) return null;
    var images = pending.filter(function (p) { return p.image; }).map(function (p) { return p.image; });
    var files = pending.filter(function (p) { return p.file; }).map(function (p) { return p.file; });
    var um = { role: "user", content: text, images: images.length ? images : undefined, fileNames: files.map(function (f) { return f.name; }) };
    cur.msgs.push(um); if (cur.title === "گفتگوی جدید") { cur.title = (text || "عکس").slice(0, 30); renderThreads(); }
    $("txt").value = ""; $("txt").style.height = "auto"; pending = []; renderAtt();
    var am = { role: "assistant", content: "" }; cur.msgs.push(am); render();
    busy = true; $("send").disabled = true;
    var log = $("log"), node = log.lastChild;
    try {
      var sIntent = !voice && !imgMode && STENCIL_RE.test(text);
      var srcImg = (!voice && (stencilMode || sIntent)) ? (images[0] || lastImage()) : null;
      if (srcImg) {
        am.content = "در حال ساخت استنسیل… ✏️"; node.replaceWith(node = bubble(am));
        var sd = await Promise.race([(async function () { return (await api("stencil", await grayOf(srcImg))).json(); })(), new Promise(function (_, rej) { setTimeout(function () { rej(new Error("ساخت استنسیل طول کشید؛ دوباره امتحان کن.")); }, 80000); })]);
        if (!sd || typeof sd.image !== "string") throw new Error("استنسیل ساخته نشد؛ دوباره امتحان کن.");
        am.content = "استنسیل آماده است ✨\nخطوط تمیز، همه‌ی سایه‌ها نقطه‌چین (هرچه تیره‌تر، پرتراکم‌تر) و فقط تیره‌ترین جاها سیاه."; am.img = sd.image; am.provider = sd.provider === "ai-stencil" ? "استنسیل نقطه‌ای (هوش مصنوعی)" : "استنسیل (بدون هوش مصنوعی)";
      } else if (!voice && stencilMode) {
        am.content = "📎 اول عکس را پیوست کن، بعد دوباره بفرست تا استنسیلش را بسازم.";
      } else if (!voice && (imgMode || (!images.length && GEN_RE.test(text)))) {
        am.content = images.length ? "در حال اصلاح طرح… 🎨" : "در حال ساخت طرح… 🎨"; node.replaceWith(node = bubble(am));
        var d = await (await api("image", { prompt: text, images: images.length ? images : undefined, mode: "tattoo" })).json();
        am.content = images.length ? "طرح اصلاح‌شده آماده است:" : "طرح آماده است:"; am.img = d.image; am.provider = d.provider;
      } else {
        um.files = files.length ? files : undefined;
        var reqBody = { messages: histMsgs(), web: webMode || undefined, voice: !!voice, caps: ["gen"] };
        var gen = null;
        delete um.files;
        var spoken = 0, streamErr = null;
        var emit = function (fin) {
          if (!onSent) return;
          for (;;) {
            var rest = am.content.slice(spoken), from = 0, cut = -1, k;
            for (;;) { k = rest.slice(from).search(/[.!?؟\n]/); if (k < 0) break; k += from; if (rest.slice(0, k + 1).trim().length >= 12) { cut = k + 1; break; } from = k + 1; }
            if (cut < 0) { if (fin && rest.trim()) { onSent(rest); spoken = am.content.length; } break; }
            onSent(rest.slice(0, cut)); spoken += cut;
          }
        };
        try {
          var r = await api("chat", reqBody);
          var rd = r.body.getReader(), dec = new TextDecoder(), buf = "", last = 0;
          for (;;) {
            var x = await Promise.race([rd.read(), new Promise(function (_, rej) { setTimeout(function () { rej(new Error("idle")); }, 30000); })]);
            if (x.done) break;
            buf += dec.decode(x.value, { stream: true }); var i;
            while ((i = buf.indexOf("\n")) >= 0) {
              var line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
              if (line.indexOf("data:") !== 0) continue;
              var ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
              if (ev.p) { am.provider = ev.p; am.sources = ev.s; }
              if (ev.gen) gen = { prompt: ev.gen, mode: ev.mode, say: ev.say };
              if (ev.d) { am.content += ev.d; emit(false); }
              if (ev.e) am.content += "\n\n(پاسخ نیمه‌کاره ماند)";
            }
            if (Date.now() - last > 80) { last = Date.now(); var nn = bubble(am); node.replaceWith(nn); node = nn; log.scrollTop = log.scrollHeight; }
          }
        } catch (e) { streamErr = e; }
        if (!am.content && !gen && !(streamErr && /وارد شو|تأیید|سهم|سقف/.test(streamErr.message || ""))) {
          try { var d2 = await (await api("chat", Object.assign({ stream: false }, reqBody))).json(); if (d2.gen) gen = { prompt: d2.gen, mode: d2.mode, say: d2.say }; else if (d2.text) { am.content = d2.text; am.provider = d2.provider; am.sources = d2.s; } } catch (e2) { streamErr = streamErr || e2; }
        }
        if (!gen && toolPrompt(am.content)) gen = { prompt: toolPrompt(am.content), mode: "free" };
        if (gen) {
          am.content = "در حال ساخت تصویر… 🎨"; am.sources = undefined; var gn = bubble(am); node.replaceWith(gn); node = gn;
          if (onSent) onSent(gen.say || "تصویر را دارم می‌سازم.");
          var gd = await Promise.race([(async function () { return (await api("image", { prompt: gen.prompt, mode: gen.mode === "tattoo" ? "tattoo" : "free" })).json(); })(), new Promise(function (_, rej) { setTimeout(function () { rej(new Error("ساخت تصویر طول کشید؛ دوباره امتحان کن.")); }, 130000); })]);
          if (!gd || typeof gd.image !== "string") throw new Error("تصویر ساخته نشد؛ دوباره امتحان کن.");
          am.content = "تصویر آماده است ✨"; am.img = gd.image; am.provider = gd.provider;
          if (onSent) onSent("تصویر آماده شد؛ روی صفحه ببینش.");
          spoken = am.content.length;
        }
        if (!am.content) throw new Error((streamErr && streamErr.message && streamErr.message !== "idle") ? streamErr.message : "سرور دیر جواب داد؛ دوباره امتحان کن.");
        emit(true);
      }
    } catch (e) { am.content = "⚠️ " + (e.message || "خطا"); am.err = true; }
    delete um.files; busy = false; $("send").disabled = false; save(); render();
    return am.err ? null : am.content;
  }

  // ---------- voice: record -> /stt ----------
  var rec = null;
  async function recordOnce(autoStop) {
    var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    var mime = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(function (m) { return window.MediaRecorder && MediaRecorder.isTypeSupported(m); }) || "";
    var mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined), chunks = [];
    rec = mr;
    mr.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
    var done = new Promise(function (res) { mr.onstop = function () { stream.getTracks().forEach(function (t) { t.stop(); }); res(new Blob(chunks, { type: mr.mimeType || mime || "audio/webm" })); }; });
    mr.start();
    if (autoStop) {
      var ctx = new (window.AudioContext || window.webkitAudioContext)(), an = ctx.createAnalyser(), data = new Uint8Array(512);
      ctx.createMediaStreamSource(stream).connect(an);
      var t0 = Date.now(), lastLoud = 0, spoke = false;
      (function tick() {
        if (mr.state !== "recording") { ctx.close(); return; }
        if (micFinish) { micFinish = false; lastSpoke = true; lastManual = true; mr.stop(); ctx.close(); return; }
        an.getByteTimeDomainData(data); var peak = 0; for (var i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
        $("orb").style.transform = "scale(" + (1 + Math.min(peak, 60) / 120) + ")";
        var now = Date.now(); if (peak > 12) { lastLoud = now; spoke = true; }
        if ((spoke && now - lastLoud > 1400) || now - t0 > 25000 || (!spoke && now - t0 > 9000)) { lastSpoke = spoke; mr.stop(); ctx.close(); return; }
        requestAnimationFrame(tick);
      })();
    }
    return done;
  }
  async function transcribe(blob) {
    if (blob.size < 2000) return "";
    var d = await (await api("stt", { audio: await readB64(blob), lang: "fa" })).json();
    return d.text || "";
  }
  $("mic").onclick = async function () {
    if (rec && rec.state === "recording") { rec.stop(); return; }
    try {
      this.classList.add("on");
      var blob = await recordOnce(false);
      this.classList.remove("on");
      var t = await transcribe(blob); if (t) { $("txt").value = ($("txt").value + " " + t).trim(); $("txt").focus(); }
    } catch (e) { this.classList.remove("on"); alert("میکروفون در دسترس نیست: " + (e.message || e)); }
  };

  // ---------- hands-free voice conversation ----------
  var voiceOn = false, speakChain = Promise.resolve();
  // 1.7.8 mic mute: micMuted = don't start listening again; micFinish = stop current recording and send what was said
  var micMuted = false, micFinish = false, lastSpoke = false, lastManual = false;
  function mt() { return micMuted ? " (میکروفن قطع است)" : ""; }
  function setMuteUi() {
    var b = $("vmute"); if (!b) return;
    b.textContent = micMuted ? "🎙️ وصل میکروفن" : "🔇 قطع میکروفن";
    b.className = micMuted ? "muted" : "";
  }
  function hasFa() { try { return speechSynthesis.getVoices().some(function (v) { return /^fa/i.test(v.lang); }); } catch (e) { return false; } }
  function speak(text) {
    return new Promise(async function (res) {
      var plain = text.replace(/[*#`_>]/g, "").replace(/\[\d+\]/g, "").slice(0, 1200);
      if (window.speechSynthesis && hasFa()) { var u0 = new SpeechSynthesisUtterance(plain); u0.lang = "fa-IR"; u0.onend = function () { res(); }; u0.onerror = function () { res(); }; speechSynthesis.speak(u0); return; }
      try {
        var d = await (await api("tts", { text: plain })).json();
        if (d.audio) { audioEl.src = d.audio; audioEl.onended = function () { res(); }; audioEl.onerror = function () { res(); }; await audioEl.play(); return; }
      } catch (e) { /* device voice */ }
      if (window.speechSynthesis) { var u = new SpeechSynthesisUtterance(plain); u.lang = "fa-IR"; u.onend = function () { res(); }; u.onerror = function () { res(); }; speechSynthesis.speak(u); }
      else res();
    });
  }
  async function voiceLoop() {
    while (voiceOn) {
      if (micMuted) {
        $("vstate").textContent = "میکروفن قطع است 🔇 — برای صحبت دوباره «وصل میکروفن» را بزنید"; $("orb").style.transform = "scale(1)";
        while (voiceOn && micMuted) await new Promise(function (r) { setTimeout(r, 150); });
        if (!voiceOn) break;
      }
      $("vstate").textContent = "گوش می‌دم… 🎧";
      var blob; lastSpoke = false; lastManual = false;
      try { blob = await recordOnce(true); } catch (e) { $("vstate").textContent = "میکروفون در دسترس نیست."; voiceOn = false; break; }
      if (!voiceOn) break;
      var manual = lastManual;
      if (!lastSpoke && !manual) continue;  // nothing said (silence timeout)
      $("vstate").textContent = "دارم می‌فهمم…" + mt(); $("orb").style.transform = "scale(1)";
      var t = ""; try { t = await transcribe(blob); } catch (e) { try { await new Promise(function (r) { setTimeout(r, 700); }); t = await transcribe(blob); } catch (e2) { $("vtext").textContent = "⚠️ سؤالت ضبط شد ولی به سرور نرسید (" + (e2.message || "اینترنت/سرور") + ")؛ دوباره بپرس."; continue; } }
      if (!voiceOn) break;
      if (!t.trim()) { if (manual) { $("vtext").textContent = "صدایت به متن تبدیل نشد؛ دوباره بپرس."; if (!micMuted) await new Promise(function (r) { setTimeout(r, 2500); }); } continue; }
      $("vtext").textContent = "تو: " + t; $("vstate").textContent = "دارم فکر می‌کنم… 💭" + mt();
      speakChain = Promise.resolve();
      var ans = await send(t, true, function (sn) { $("vtext").textContent = sn.slice(0, 400); $("vstate").textContent = "دارم جواب می‌دم… 🔊" + mt(); speakChain = speakChain.then(function () { return voiceOn ? speak(sn) : null; }); });
      if (!voiceOn) break;
      var lm = cur.msgs[cur.msgs.length - 1];
      if (lm && lm.img) { var vim = document.createElement("img"); vim.src = lm.img; vim.style.cssText = "max-width:100%;max-height:26vh;border-radius:12px;display:block;margin:8px auto"; $("vtext").appendChild(vim); }
      if (!ans) { $("vtext").textContent = (cur.msgs[cur.msgs.length - 1] || {}).content || "خطا"; await new Promise(function (r) { setTimeout(r, 2500); }); continue; }
      await speakChain;
    }
  }
  $("tVoice").onclick = function () {
    if (!token()) return;
    audioEl.src = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA="; audioEl.play().catch(function () {});
    voiceOn = true; micMuted = false; micFinish = false; setMuteUi(); $("voice").style.display = "flex"; $("vtext").textContent = ""; voiceLoop();
  };
  $("vmute").onclick = function () {
    if (!micMuted) { micMuted = true; if (rec && rec.state === "recording") micFinish = true; }
    else { micMuted = false; micFinish = false; }
    setMuteUi();
  };
  $("vstop").onclick = function () { voiceOn = false; micMuted = false; micFinish = false; if (rec && rec.state === "recording") rec.stop(); audioEl.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); $("voice").style.display = "none"; };

  // token handed back from Google login (/radar-web/#token=...) is stored by app.js; accept it here too.
  var h = new URLSearchParams(location.hash.slice(1)); if (h.get("token")) { localStorage.setItem(KEY, h.get("token")); history.replaceState(null, "", location.pathname); }
  if (threads.length) cur = threads[0]; else newThread();
  renderThreads(); render();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("/radar-web/sw.js").catch(function () {});
})();
