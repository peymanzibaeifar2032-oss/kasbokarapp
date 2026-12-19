"use strict";
(function (W) {
  var R = W.RADAR;
  var threads = R.loadJson(R.KEYS.chat, []);
  var cur = threads[0] || null;
  var pending = [];
  var busy = false;
  var webMode = false;
  var imgMode = false;
  var stencilMode = false;
  var initialized = false;
  var rec = null;

  var GEN_RE = /(بساز|بکش|طراحی کن|درست کن).*(طرح|تاتو|تتو|عکس|تصویر|لوگو|پوستر)|(طرح|تاتو|تتو|عکس|تصویر).*(بساز|بکش|طراحی کن|درست کن)/;
  var STENCIL_RE = /(استنسیل|stencil|خط[‌ ]?کشی|شابلون)/i;

  // Shared Audio element unlocked on user gesture for iOS Safari
  var audioEl = new Audio();
  audioEl.playsInline = true;
  audioEl.setAttribute("playsinline", "");

  function saveThreads() {
    try {
      localStorage.setItem(R.KEYS.chat, JSON.stringify(threads.slice(0, 25)));
    } catch (e) {
      threads.forEach(function (t, i) {
        if (i > 0 && Array.isArray(t.msgs)) t.msgs.forEach(function (m) { delete m.images; delete m.img; });
      });
      R.saveJson(R.KEYS.chat, threads.slice(0, 15));
    }
  }

  function ensureThread() {
    if (!cur) {
      cur = { id: Date.now(), title: "گفتگوی جدید", msgs: [] };
      threads.unshift(cur);
      saveThreads();
    }
  }

  function newThread() {
    cur = { id: Date.now(), title: "گفتگوی جدید", msgs: [] };
    threads.unshift(cur);
    saveThreads();
    renderThreadSelect();
    renderMessages();
  }

  function deleteThread() {
    if (!cur) return;
    threads = threads.filter(function (t) { return t.id !== cur.id; });
    cur = threads[0] || null;
    ensureThread();
    saveThreads();
    renderThreadSelect();
    renderMessages();
  }

  function md(src) {
    var out = [], code = false, buf = [], list = null;
    function inline(t) {
      return R.esc(t)
        .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, function (_m, a, u) {
          var su = R.safeLink(u);
          return su ? '<a href="' + R.esc(su) + '" target="_blank" rel="noopener noreferrer">' + a + "</a>" : a;
        });
    }
    function close() { if (list) { out.push("</" + list + ">"); list = null; } }
    String(src || "").split("\n").forEach(function (l) {
      if (/^```/.test(l)) {
        if (code) { out.push("<pre>" + R.esc(buf.join("\n")) + "</pre>"); buf = []; code = false; }
        else { close(); code = true; }
        return;
      }
      if (code) { buf.push(l); return; }
      var m;
      if ((m = /^#{1,6}\s+(.*)/.exec(l))) { close(); out.push("<h4 style='margin:6px 0'>" + inline(m[1]) + "</h4>"); }
      else if ((m = /^\s*[-*•]\s+(.*)/.exec(l))) { if (list !== "ul") { close(); out.push("<ul style='margin:4px 0;padding-right:18px'>"); list = "ul"; } out.push("<li>" + inline(m[1]) + "</li>"); }
      else if ((m = /^\s*[\d۰-۹]+[.)]\s+(.*)/.exec(l))) { if (list !== "ol") { close(); out.push("<ol style='margin:4px 0;padding-right:18px'>"); list = "ol"; } out.push("<li>" + inline(m[1]) + "</li>"); }
      else if (!l.trim()) { close(); out.push("<div style='height:5px'></div>"); }
      else { close(); out.push("<div>" + inline(l) + "</div>"); }
    });
    if (code) out.push("<pre>" + R.esc(buf.join("\n")) + "</pre>");
    close();
    return out.join("");
  }

  function makeBubble(m) {
    var d = document.createElement("div");
    d.className = "msg " + (m.role === "user" ? "user" : "assistant") + (m.err ? " err" : "");
    var body = document.createElement("div");
    body.className = "selectable";
    body.innerHTML = md(m.content || "");
    d.appendChild(body);

    (m.images || []).forEach(function (src) {
      if (typeof src === "string" && src.indexOf("data:image/") === 0) {
        var im = document.createElement("img");
        im.src = src;
        im.alt = "عکس پیوست";
        d.appendChild(im);
      }
    });

    if (m.img && typeof m.img === "string" && m.img.indexOf("data:image/") === 0) {
      var im2 = document.createElement("img");
      im2.src = m.img;
      im2.alt = "تصویر تولیدشده";
      d.appendChild(im2);
      var dl = document.createElement("a");
      dl.href = m.img;
      dl.download = "radar-image-" + Date.now() + ".png";
      dl.className = "btn btn-ghost btn-xs";
      dl.style.marginTop = "8px";
      dl.textContent = "⬇️ ذخیره عکس";
      d.appendChild(dl);
    }

    if (m.sources && m.sources.length) {
      var sdiv = document.createElement("div");
      sdiv.className = "row-wrap";
      sdiv.style.marginTop = "8px";
      m.sources.forEach(function (s, idx) {
        var su = R.safeLink(s.u || s.url);
        if (!su) return;
        var a = document.createElement("a");
        a.href = su;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.className = "badge cyan";
        a.textContent = "[" + R.faNum(idx + 1) + "] " + (s.t || s.title || "منبع").slice(0, 26);
        sdiv.appendChild(a);
      });
      if (sdiv.childNodes.length) d.appendChild(sdiv);
    }

    var foot = document.createElement("div");
    foot.className = "msg-foot";
    var prov = document.createElement("span");
    prov.textContent = m.provider || (m.role === "user" ? "شما" : "رادار");
    foot.appendChild(prov);

    if (m.content) {
      var cp = document.createElement("button");
      cp.type = "button";
      cp.className = "btn-ghost btn-xs";
      cp.textContent = "📋 کپی";
      cp.onclick = function () { R.copyText(m.content, "پیام کپی شد ✅"); };
      foot.appendChild(cp);
    }
    d.appendChild(foot);
    return d;
  }

  function renderThreadSelect() {
    var s = document.getElementById("chatThreads");
    if (!s) return;
    s.innerHTML = "";
    threads.forEach(function (t) {
      var o = document.createElement("option");
      o.value = String(t.id);
      o.textContent = t.title || "گفتگو";
      if (cur && t.id === cur.id) o.selected = true;
      s.appendChild(o);
    });
  }

  function renderMessages() {
    var log = document.getElementById("chatLog");
    if (!log) return;
    ensureThread();
    log.innerHTML = "";
    if (!cur.msgs.length) {
      log.innerHTML = '<div class="card muted" style="text-align:center;margin-top:16px">سلام 👋 هر سؤالی داری بپرس، عکس بفرست تا استنسیل یا طرح تاتو بسازم، یا دکمه «🎙️ تماس» را بزن تا صوتی صحبت کنیم.</div>';
      return;
    }
    cur.msgs.forEach(function (m) { log.appendChild(makeBubble(m)); });
    log.scrollTop = log.scrollHeight;
  }

  function renderAttachments() {
    var box = document.getElementById("chatAtt");
    if (!box) return;
    box.innerHTML = "";
    pending.forEach(function (p, i) {
      var el = document.createElement("div");
      el.className = "att-item";
      if (p.image) {
        var im = document.createElement("img");
        im.src = p.image;
        el.appendChild(im);
      } else {
        var sp = document.createElement("span");
        sp.textContent = "📄 " + (p.file ? p.file.name : "فایل");
        el.appendChild(sp);
      }
      var rm = document.createElement("button");
      rm.type = "button";
      rm.className = "btn-coral btn-xs";
      rm.textContent = "✕";
      rm.onclick = function () { pending.splice(i, 1); renderAttachments(); };
      el.appendChild(rm);
      box.appendChild(el);
    });
  }

  function lastImageInThread() {
    if (!cur) return null;
    for (var i = cur.msgs.length - 1; i >= 0; i--) {
      var m = cur.msgs[i];
      if (m.img) return m.img;
      if (m.images && m.images.length) return m.images[m.images.length - 1];
    }
    return null;
  }

  function histMsgs() {
    return cur.msgs.slice(-14).filter(function (m) { return !m.err && (m.content || m.images || m.files); }).map(function (m) {
      var o = { role: m.role, content: m.content || "" };
      if (m.images && m.images.length) o.images = m.images;
      if (m.files && m.files.length) o.files = m.files;
      return o;
    });
  }

  function toolPrompt(t) {
    var m = /\{\s*"(?:name|tool)"\s*:\s*"(?:generate_image|image|dalle)[^"]*"[\s\S]*?"prompt"\s*:\s*"([^"]+)"/i.exec(t || "");
    return m ? m[1] : null;
  }

  async function sendMessage(textOverride, voice, onSentence) {
    if (busy) return null;
    if (!R.getToken()) { R.toast("ابتدا با گوگل وارد شو."); return null; }
    ensureThread();
    var inp = document.getElementById("chatInput");
    var text = (textOverride != null ? textOverride : (inp ? inp.value : "")).trim();
    if (!text && !pending.length) return null;

    var images = pending.filter(function (p) { return p.image; }).map(function (p) { return p.image; });
    var files = pending.filter(function (p) { return p.file; }).map(function (p) { return p.file; });
    var um = { role: "user", content: text, images: images.length ? images : undefined };
    cur.msgs.push(um);
    if (cur.title === "گفتگوی جدید") { cur.title = (text || "عکس").slice(0, 30); renderThreadSelect(); }
    if (inp && textOverride == null) { inp.value = ""; inp.style.height = "auto"; }
    pending = [];
    renderAttachments();

    var am = { role: "assistant", content: "…" };
    cur.msgs.push(am);
    renderMessages();

    busy = true;
    var sendBtn = document.getElementById("chatSendBtn");
    if (sendBtn) sendBtn.disabled = true;
    var log = document.getElementById("chatLog");
    var node = log ? log.lastChild : null;

    try {
      var sIntent = !voice && !imgMode && STENCIL_RE.test(text);
      var srcImg = (!voice && (stencilMode || sIntent)) ? (images[0] || lastImageInThread()) : null;

      if (srcImg) {
        am.content = "در حال ساخت استنسیل… ✏️";
        if (node) { var sn = makeBubble(am); node.replaceWith(sn); node = sn; }
        var gray = await R.imageToGrayPayload(srcImg, 1000);
        var sr = await R.apiOp("stencil", gray);
        var sd = await sr.json();
        if (!sd || typeof sd.image !== "string") throw new Error("استنسیل ساخته نشد؛ دوباره امتحان کن.");
        am.content = "استنسیل آماده است ✨";
        am.img = sd.image;
        am.provider = sd.provider === "ai-stencil" ? "استنسیل نقطه‌ای (هوش مصنوعی)" : "استنسیل محلی";
      } else if (!voice && stencilMode) {
        am.content = "📎 اول یک عکس پیوست کن، بعد پیام بفرست تا استنسیلش را بسازم.";
      } else if (!voice && (imgMode || (!images.length && GEN_RE.test(text)))) {
        am.content = images.length ? "در حال اصلاح طرح… 🎨" : "در حال ساخت طرح… 🎨";
        if (node) { var ino = makeBubble(am); node.replaceWith(ino); node = ino; }
        var ir = await R.apiOp("image", { prompt: text, images: images.length ? images : undefined, mode: "tattoo" });
        var id = await ir.json();
        am.content = images.length ? "طرح اصلاح‌شده آماده است ✨" : "طرح تاتو آماده است ✨";
        am.img = id.image;
        am.provider = id.provider || "طراح تاتو";
      } else {
        um.files = files.length ? files : undefined;
        am.content = "";
        var reqBody = { messages: histMsgs(), web: webMode || undefined, voice: !!voice, caps: { image: true } };
        var streamErr = null, gen = null, spoken = 0;
        function emit(final) {
          if (!onSentence) return;
          var rest = am.content.slice(spoken);
          var cut = final ? rest.length : Math.max(rest.lastIndexOf("."), rest.lastIndexOf("؟"), rest.lastIndexOf("!"), rest.lastIndexOf("\n"));
          if (cut > 0 && (final || cut >= 35)) {
            var seg = rest.slice(0, cut + (final ? 0 : 1)).trim();
            spoken += cut + (final ? 0 : 1);
            if (seg) onSentence(seg);
          }
        }
        try {
          var res = await R.apiOp("chat", reqBody);
          var reader = res.body.getReader();
          var dec = new TextDecoder();
          var buf = "", last = 0;
          while (true) {
            var chunk = await reader.read();
            if (chunk.done) break;
            buf += dec.decode(chunk.value, { stream: true });
            var idx;
            while ((idx = buf.indexOf("\n")) >= 0) {
              var line = buf.slice(0, idx).trim();
              buf = buf.slice(idx + 1);
              if (line.indexOf("data:") !== 0) continue;
              var ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
              if (ev.p) { am.provider = ev.p; am.sources = ev.s; }
              if (ev.gen) gen = { prompt: ev.gen, mode: ev.mode, say: ev.say };
              if (ev.d) { am.content += ev.d; emit(false); }
              if (ev.e) am.content += "\n\n(پاسخ نیمه‌کاره ماند)";
            }
            if (node && Date.now() - last > 85) {
              last = Date.now();
              var nn = makeBubble(am);
              node.replaceWith(nn);
              node = nn;
              log.scrollTop = log.scrollHeight;
            }
          }
        } catch (e) { streamErr = e; }

        if (!am.content && !gen && !(streamErr && /وارد شو|تأیید|سهم|سقف/.test(streamErr.message || ""))) {
          try {
            var r2 = await R.apiOp("chat", Object.assign({ stream: false }, reqBody));
            var d2 = await r2.json();
            if (d2.gen) gen = { prompt: d2.gen, mode: d2.mode, say: d2.say };
            else if (d2.text) { am.content = d2.text; am.provider = d2.provider; am.sources = d2.s; }
          } catch (e2) { streamErr = streamErr || e2; }
        }
        if (!gen && toolPrompt(am.content)) gen = { prompt: toolPrompt(am.content), mode: "free" };
        if (gen) {
          am.content = "در حال ساخت تصویر… 🎨";
          if (node) { var gn = makeBubble(am); node.replaceWith(gn); node = gn; }
          if (onSentence) onSentence(gen.say || "تصویر را دارم می‌سازم.");
          var gr = await R.apiOp("image", { prompt: gen.prompt, mode: gen.mode === "tattoo" ? "tattoo" : "free" });
          var gd = await gr.json();
          am.content = "تصویر آماده است ✨";
          am.img = gd.image;
          am.provider = gd.provider;
          if (onSentence) onSentence("تصویر آماده شد؛ روی صفحه ببینش.");
          spoken = am.content.length;
        }
        if (!am.content) throw new Error((streamErr && streamErr.message) ? streamErr.message : "سرور دیر جواب داد؛ دوباره امتحان کن.");
        emit(true);
      }
    } catch (e) {
      am.content = "⚠️ " + (e.message || "خطا در ارسال پیام");
      am.err = true;
    }

    delete um.files;
    busy = false;
    if (sendBtn) sendBtn.disabled = false;
    saveThreads();
    renderMessages();
    return am.err ? null : am.content;
  }

  // ---------- Voice recording & hands-free call (iOS Safari compatible) ----------
  var voiceOn = false, micMuted = false, micFinish = false, lastSpoke = false, lastManual = false, lastVoiceText = "";
  var speakChain = Promise.resolve();

  function setMuteUi() {
    var b = document.getElementById("voiceMuteBtn");
    if (!b) return;
    b.textContent = micMuted ? "🎙️ وصل میکروفن" : "🔇 قطع میکروفن";
    b.className = micMuted ? "btn-amber flex1" : "btn-ghost flex1";
  }

  function recordOnce(autoStop) {
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mime = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(function (m) {
        return window.MediaRecorder && MediaRecorder.isTypeSupported(m);
      }) || "";
      var mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      var chunks = [];
      rec = mr;
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      var done = new Promise(function (resolve) {
        mr.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          resolve(new Blob(chunks, { type: mr.mimeType || mime || "audio/mp4" }));
        };
      });
      mr.start();

      if (autoStop) {
        var AC = window.AudioContext || window.webkitAudioContext;
        var ctx = new AC();
        var an = ctx.createAnalyser();
        var data = new Uint8Array(512);
        ctx.createMediaStreamSource(stream).connect(an);
        var t0 = Date.now(), lastLoud = 0, spoke = false;
        (function tick() {
          if (mr.state !== "recording") { ctx.close().catch(function () {}); return; }
          if (micFinish) {
            micFinish = false; lastSpoke = true; lastManual = true;
            mr.stop(); ctx.close().catch(function () {}); return;
          }
          an.getByteTimeDomainData(data);
          var peak = 0;
          for (var i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
          var orb = document.getElementById("voiceOrb");
          if (orb) orb.style.transform = "scale(" + (1 + Math.min(peak, 60) / 130) + ")";
          var now = Date.now();
          if (peak > 12) { lastLoud = now; spoke = true; }
          if ((spoke && now - lastLoud > 1400) || now - t0 > 25000 || (!spoke && now - t0 > 9000)) {
            lastSpoke = spoke; mr.stop(); ctx.close().catch(function () {}); return;
          }
          requestAnimationFrame(tick);
        })();
      }
      return done;
    });
  }

  async function transcribe(blob) {
    if (!blob || blob.size < 1800) return "";
    var b64 = await R.readBlobBase64(blob);
    var r = await R.apiOp("stt", { audio: b64, lang: "fa" });
    var d = await r.json();
    return (d && d.text) ? String(d.text).trim() : "";
  }

  function hasFaVoice() {
    try { return window.speechSynthesis && speechSynthesis.getVoices().some(function (v) { return /^fa/i.test(v.lang); }); }
    catch (e) { return false; }
  }

  function speakText(text) {
    return new Promise(async function (resolve) {
      var plain = String(text || "").replace(/[*#`_>]/g, "").replace(/\[\d+\]/g, "").slice(0, 1100);
      if (!plain) { resolve(); return; }
      if (window.speechSynthesis && hasFaVoice()) {
        var u0 = new SpeechSynthesisUtterance(plain);
        u0.lang = "fa-IR"; u0.onend = resolve; u0.onerror = resolve;
        speechSynthesis.speak(u0); return;
      }
      try {
        var r = await R.apiOp("tts", { text: plain });
        var d = await r.json();
        if (d && d.audio) {
          audioEl.src = d.audio;
          audioEl.onended = resolve;
          audioEl.onerror = resolve;
          await audioEl.play();
          return;
        }
      } catch (e) {}
      if (window.speechSynthesis) {
        var u = new SpeechSynthesisUtterance(plain);
        u.lang = "fa-IR"; u.onend = resolve; u.onerror = resolve;
        speechSynthesis.speak(u);
      } else resolve();
    });
  }

  async function runVoiceTurn(said) {
    var st = document.getElementById("voiceState");
    var tr = document.getElementById("voiceTranscript");
    var rb = document.getElementById("voiceRetryBtn");
    if (rb) rb.classList.add("hide");
    lastVoiceText = said;
    if (tr) tr.innerHTML = "<b>شما:</b> " + R.esc(said);
    if (st) st.textContent = "در حال پاسخ…" + (micMuted ? " (میکروفن قطع)" : "");
    speakChain = Promise.resolve();
    var reply = await sendMessage(said, true, function (seg) {
      speakChain = speakChain.then(function () { return voiceOn ? speakText(seg) : null; });
    });
    if (!voiceOn) return;
    if (!reply) {
      if (st) st.textContent = "پاسخ از سرور نیامد؛ می‌توانی «تلاش مجدد» را بزنی.";
      if (rb) rb.classList.remove("hide");
      return;
    }
    if (tr) tr.innerHTML = "<b>شما:</b> " + R.esc(said) + "<div class='sep'></div><b>رادار:</b> " + R.esc(reply.slice(0, 320));
    await speakChain;
  }

  async function voiceLoop() {
    var st = document.getElementById("voiceState");
    var orb = document.getElementById("voiceOrb");
    while (voiceOn) {
      if (micMuted) {
        if (st) st.textContent = "میکروفن قطع است 🔇 — «وصل میکروفن» را بزن";
        if (orb) orb.style.transform = "scale(1)";
        while (voiceOn && micMuted) await new Promise(function (r) { setTimeout(r, 150); });
        if (!voiceOn) break;
      }
      if (st) st.textContent = "گوش می‌دم… 🎧";
      lastSpoke = false; lastManual = false;
      var blob;
      try { blob = await recordOnce(true); }
      catch (e) {
        if (st) st.textContent = "دسترسی میکروفن داده نشد.";
        voiceOn = false; break;
      }
      if (!voiceOn) break;
      if (!lastSpoke && !lastManual) continue;
      if (orb) orb.style.transform = "scale(1)";
      if (st) st.textContent = "در حال تبدیل صدا به متن…" + (micMuted ? " (میکروفن قطع)" : "");
      var said = "";
      try { said = await transcribe(blob); } catch (e) { continue; }
      if (!voiceOn || !said) continue;
      await runVoiceTurn(said);
    }
  }

  function startVoiceCall() {
    if (!R.getToken()) { R.toast("ابتدا با گوگل وارد شو."); return; }
    // Unlock iOS Safari audio playback inside user gesture
    try { audioEl.play().catch(function () {}); } catch (e) {}
    voiceOn = true; micMuted = false; micFinish = false; lastVoiceText = "";
    setMuteUi();
    var ov = document.getElementById("voiceOverlay");
    if (ov) ov.classList.add("open");
    voiceLoop();
  }

  function stopVoiceCall() {
    voiceOn = false; micMuted = false; micFinish = false;
    try { if (rec && rec.state === "recording") rec.stop(); } catch (e) {}
    try { audioEl.pause(); } catch (e) {}
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
    var ov = document.getElementById("voiceOverlay");
    if (ov) ov.classList.remove("open");
  }

  function bindVoiceControls() {
    var mBtn = document.getElementById("voiceMuteBtn");
    var eBtn = document.getElementById("voiceEndBtn");
    var rBtn = document.getElementById("voiceRetryBtn");
    if (mBtn && !mBtn._bound) {
      mBtn._bound = true;
      mBtn.onclick = function () {
        micMuted = !micMuted;
        if (micMuted && rec && rec.state === "recording") micFinish = true;
        setMuteUi();
      };
    }
    if (eBtn && !eBtn._bound) { eBtn._bound = true; eBtn.onclick = stopVoiceCall; }
    if (rBtn && !rBtn._bound) {
      rBtn._bound = true;
      rBtn.onclick = function () { if (lastVoiceText && voiceOn) runVoiceTurn(lastVoiceText); };
    }
  }

  function renderChat() {
    var root = document.getElementById("view-chat");
    if (!root) return;
    ensureThread();
    if (!initialized) {
      initialized = true;
      root.innerHTML =
        '<div class="chat-head">' +
          '<select id="chatThreads" aria-label="انتخاب گفتگو"></select>' +
          '<button type="button" id="chatNewBtn" class="btn-ghost btn-sm">＋</button>' +
          '<button type="button" id="chatDelBtn" class="btn-coral btn-sm">🗑</button>' +
          '<button type="button" id="chatCallBtn" class="btn-emerald btn-sm">🎙️ تماس</button>' +
        '</div>' +
        '<div id="chatLog" class="chat-log"></div>' +
        '<div class="chat-modes">' +
          '<button type="button" id="modeWeb" class="chip">🌐 جستجوی وب</button>' +
          '<button type="button" id="modeImg" class="chip">🎨 طرح تاتو</button>' +
          '<button type="button" id="modeStencil" class="chip">✏️ استنسیل</button>' +
          '<a href="/radar-web/chat.html" class="chip" style="text-decoration:none">↗️ صفحه اختصاصی چت</a>' +
        '</div>' +
        '<div id="chatAtt" class="chat-att"></div>' +
        '<div class="chat-bar">' +
          '<input type="file" id="chatFile" accept="image/*,.txt,.md,.json,.csv" multiple class="hide">' +
          '<button type="button" id="chatAttachBtn" class="icon-btn" title="پیوست عکس یا فایل">📎</button>' +
          '<button type="button" id="chatMicBtn" class="icon-btn" title="ضبط ویس به متن">🎙️</button>' +
          '<textarea id="chatInput" rows="1" placeholder="پیام بنویس…"></textarea>' +
          '<button type="button" id="chatSendBtn" class="icon-btn primary" title="ارسال">➤</button>' +
        '</div>';

      document.getElementById("chatThreads").onchange = function () {
        var id = +this.value;
        cur = threads.find(function (t) { return t.id === id; }) || threads[0];
        renderMessages();
      };
      document.getElementById("chatNewBtn").onclick = newThread;
      document.getElementById("chatDelBtn").onclick = deleteThread;
      document.getElementById("chatCallBtn").onclick = startVoiceCall;

      document.getElementById("modeWeb").onclick = function () {
        webMode = !webMode; this.classList.toggle("active", webMode);
      };
      document.getElementById("modeImg").onclick = function () {
        imgMode = !imgMode; if (imgMode) { stencilMode = false; document.getElementById("modeStencil").classList.remove("active"); }
        this.classList.toggle("active", imgMode);
      };
      document.getElementById("modeStencil").onclick = function () {
        stencilMode = !stencilMode; if (stencilMode) { imgMode = false; document.getElementById("modeImg").classList.remove("active"); }
        this.classList.toggle("active", stencilMode);
      };

      document.getElementById("chatAttachBtn").onclick = function () { document.getElementById("chatFile").click(); };
      document.getElementById("chatFile").onchange = async function () {
        var fs = Array.prototype.slice.call(this.files || []);
        for (var i = 0; i < fs.length; i++) {
          var f = fs[i];
          if (/^image\//.test(f.type)) {
            try { pending.push({ image: await R.resizeImageFile(f, 1280, 0.85) }); }
            catch (e) { R.toast("عکس خوانده نشد."); }
          } else {
            var txt = await f.text();
            pending.push({ file: { name: f.name, text: txt.slice(0, 12000) } });
          }
        }
        this.value = "";
        renderAttachments();
      };

      document.getElementById("chatMicBtn").onclick = async function () {
        var btn = this;
        if (rec && rec.state === "recording") { rec.stop(); return; }
        try {
          btn.classList.add("recording");
          var blob = await recordOnce(false);
          btn.classList.remove("recording");
          var t = await transcribe(blob);
          if (t) {
            var inp = document.getElementById("chatInput");
            inp.value = (inp.value + " " + t).trim();
            inp.focus();
          }
        } catch (e) {
          btn.classList.remove("recording");
          R.toast("میکروفن در دسترس نیست.");
        }
      };

      var inp = document.getElementById("chatInput");
      inp.oninput = function () { this.style.height = "auto"; this.style.height = Math.min(110, this.scrollHeight) + "px"; };
      inp.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } };
      document.getElementById("chatSendBtn").onclick = function () { sendMessage(); };
      bindVoiceControls();
    }
    renderThreadSelect();
    renderMessages();
  }

  R.openVoice = startVoiceCall;
  W.RADAR_TABS = W.RADAR_TABS || {};
  W.RADAR_TABS.chat = { render: renderChat };
})(window);
