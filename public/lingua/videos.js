/* LINGUA AI — Exit West Institute video lessons */
(function () {
  "use strict";
  const K = window.LinguaCore;
  const esc = K.esc, faNum = K.faNum;
  const VIDEOS = window.LINGUA_VIDEOS || [];
  const CHANNEL = window.LINGUA_VIDEO_CHANNEL || { url: "https://www.youtube.com/@exitwestinstitute", name: "Exit West Institute", noteFa: "" };
  const PLAYLISTS = window.LINGUA_VIDEO_PLAYLISTS || [];
  const filter = { level: "all", topic: "all" };

  function allowedYouTube(url) {
    try {
      const u = new URL(url);
      if (u.protocol !== "https:") return false;
      return ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"].indexOf(u.hostname) >= 0;
    } catch (e) { return false; }
  }
  function watchLink(url, label) {
    if (!allowedYouTube(url)) return "";
    return '<a class="btn pri" data-youtube="1" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
  }
  function levelLabel(level) {
    if (level === "general") return "عمومی";
    const L = K.levelById(level);
    return L ? L.code : String(level || "").toUpperCase();
  }
  function courseForLevel(levelId) {
    if (levelId === "pre-a1" || levelId === "a1") return VIDEOS.filter(v => v.level === "a1" && v.topicFa !== "واژگان");
    if (levelId === "a2") return VIDEOS.filter(v => v.level === "a2");
    if (levelId === "b1") return VIDEOS.filter(v => v.level === "b1" && v.topicFa !== "واژگان");
    if (levelId === "b2" || levelId === "c1" || levelId === "c2") return VIDEOS.filter(v => v.level === "b2");
    return VIDEOS.filter(v => v.level === "a1");
  }
  function sortedCourse(list) {
    return list.slice().sort((a, b) => (a.part || 999) - (b.part || 999));
  }
  function pickForLesson(lessonId, levelId) {
    const list = sortedCourse(courseForLevel(levelId));
    if (!list.length) return [];
    let h = 0;
    String(lessonId || "").split("").forEach(ch => { h = (h * 31 + ch.charCodeAt(0)) >>> 0; });
    const i = h % list.length;
    const out = [list[i]];
    if (list.length > 1) out.push(list[(i + 1) % list.length]);
    return out;
  }
  function noteForLevel(levelId) {
    if (levelId === "pre-a1") return "کانال ویدئوی جدا با عنوان Pre-A1 ندارد. نزدیک‌ترین درس واقعی، شروع دورهٔ سطح A1 (پلی‌لیست استارتر) است.";
    if (levelId === "c1" || levelId === "c2") return "کانال ویدئوی جدا با عنوان " + levelLabel(levelId) + " ندارد. پیشرفته‌ترین درس‌های عمومی کانال، دورهٔ سطح B2 است.";
    return "";
  }
  function card(v) {
    return '<div class="card video-card" data-video="' + esc(v.id) + '">' +
      '<div class="row" style="justify-content:space-between;gap:8px"><b>' + esc(v.title) + '</b><span class="tag">' + esc(levelLabel(v.level)) + '</span></div>' +
      '<div class="small muted" style="margin:6px 0"><span class="tag">' + esc(v.topicFa) + '</span>' + (v.duration ? ' · مدت: ' + esc(v.duration) : '') + '</div>' +
      watchLink(v.url, "تماشا در اپلیکیشن یوتیوب ▶️") +
      '</div>';
  }
  window.LinguaVideoLessonHtml = function (lessonId, levelId) {
    const list = pickForLesson(lessonId, levelId);
    if (!list.length) return "";
    const note = noteForLevel(levelId);
    return '<div class="card" id="lesson-videos"><h3>🎬 آموزش ویدئویی (Exit West Institute)</h3>' +
      (note ? '<p class="small muted">' + esc(note) + '</p>' : '') +
      list.map(card).join("") +
      '<button class="btn block" data-go="videos">همهٔ ویدئوهای آموزشی</button></div>';
  };
  window.LinguaVideoLevelHtml = function (levelId) {
    const list = sortedCourse(courseForLevel(levelId)).slice(0, 2);
    const note = noteForLevel(levelId);
    return '<div class="card" id="level-videos"><h3>🎬 آموزش ویدئویی (Exit West Institute)</h3>' +
      (note ? '<p class="small muted">' + esc(note) + '</p>' : '') +
      list.map(card).join("") +
      '<button class="btn block" data-go="videos">ویدئوهای آموزشی</button></div>';
  };

  function screenVideos() {
    const wanted = (filter.level === "pre-a1") ? "a1" : (filter.level === "c1" || filter.level === "c2") ? "b2" : filter.level;
    const list = VIDEOS.filter(v => (filter.level === "all" || v.level === wanted) && (filter.topic === "all" || v.topicFa === filter.topic));
    const topics = [];
    VIDEOS.forEach(v => { if (topics.indexOf(v.topicFa) < 0) topics.push(v.topicFa); });
    K.render(K.topBar("ویدئوهای آموزشی", "home") +
      '<div class="hero" id="videos-hub"><h1>🎬 آموزش ویدئویی (Exit West Institute)</h1><p>ویدئوهای واقعی کانال Exit West Institute را در اپلیکیشن یوتیوب ببین تا درس‌ها کامل‌تر شوند.</p></div>' +
      '<p>' + watchLink(CHANNEL.url, "باز کردن کانال در یوتیوب ▶️") + '</p>' +
      '<p class="small muted">' + esc(CHANNEL.noteFa || "") + '</p>' +
      '<div class="row"><select id="video-level" style="flex:1"><option value="all">همهٔ سطح‌ها</option>' +
      '<option value="pre-a1"' + (filter.level === "pre-a1" ? " selected" : "") + '>Pre-A1</option>' +
      K.LEVELS.filter(l => l.id !== "pre-a1").map(l => '<option value="' + l.id + '"' + (filter.level === l.id ? " selected" : "") + '>' + l.code + '</option>').join("") +
      '<option value="general"' + (filter.level === "general" ? " selected" : "") + '>عمومی</option></select>' +
      '<select id="video-topic" style="flex:1"><option value="all">همهٔ موضوع‌ها</option>' + topics.map(t => '<option value="' + esc(t) + '"' + (filter.topic === t ? " selected" : "") + '>' + esc(t) + '</option>').join("") + '</select></div>' +
      (filter.level === "pre-a1" || filter.level === "c1" || filter.level === "c2" ? '<p class="small muted">' + esc(noteForLevel(filter.level)) + '</p>' : '') +
      '<div class="small muted">' + faNum(list.length) + ' ویدئو</div>' +
      list.map(card).join("") +
      '<div class="card"><h3>پلی‌لیست‌های کانال</h3>' + PLAYLISTS.map(p => '<div style="margin:8px 0"><div>' + esc(p.title) + '</div>' + watchLink(p.url, "تماشا در اپلیکیشن یوتیوب ▶️") + '</div>').join("") + '</div>' +
      K.navBar("home"));
  }
  window.LinguaVideoRoutes = { videos: screenVideos };

  document.addEventListener("click", function (e) {
    const a = e.target.closest("a[data-youtube]");
    if (!a) return;
    const url = a.getAttribute("href") || "";
    if (!allowedYouTube(url)) { e.preventDefault(); return; }
    if (window.LinguaNative && typeof window.LinguaNative.openYouTube === "function") {
      e.preventDefault();
      window.LinguaNative.openYouTube(url);
    }
  }, true);
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "video-level") { filter.level = e.target.value; screenVideos(); }
    if (e.target && e.target.id === "video-topic") { filter.topic = e.target.value; screenVideos(); }
  });
})();
