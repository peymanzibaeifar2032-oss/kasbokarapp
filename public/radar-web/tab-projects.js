"use strict";
(function (W) {
  var R = W.RADAR;
  var filter = "all";
  var COLORS = ["#7C4DFF", "#22D3EE", "#34D399", "#FFB020", "#FF5C7A", "#60A5FA"];
  var STATUS_LABEL = { active: "فعال", paused: "در انتظار", done: "انجام‌شده" };

  function load() { return R.loadJson(R.KEYS.projects, []); }
  function save(list) { R.saveJson(R.KEYS.projects, list); }

  function calcProgress(p) {
    if (Array.isArray(p.tasks) && p.tasks.length) {
      var done = p.tasks.filter(function (t) { return t.done; }).length;
      return Math.round((done / p.tasks.length) * 100);
    }
    return p.status === "done" ? 100 : (p.progress || 0);
  }

  function openProjectModal(existing) {
    var p = existing || { id: "", title: "", goal: "", status: "active", deadline: "", notes: "", color: COLORS[0], tasks: [] };
    var html = '<div class="between"><h3 style="margin:0">' + (existing ? 'ویرایش پروژه' : 'پروژه جدید') + '</h3>' +
      '<button type="button" class="btn-ghost btn-xs" id="mClose">بستن</button></div>' +
      '<label class="fld">عنوان پروژه</label><input id="pTitle" value="' + R.esc(p.title) + '" placeholder="مثلاً: مهاجرت و ویزای کاری">' +
      '<label class="fld">هدف / توضیح کوتاه</label><input id="pGoal" value="' + R.esc(p.goal) + '" placeholder="نتیجه نهایی این پروژه">' +
      '<div class="grid2"><div><label class="fld">وضعیت</label><select id="pStatus">' +
        '<option value="active"' + (p.status === "active" ? " selected" : "") + '>فعال</option>' +
        '<option value="paused"' + (p.status === "paused" ? " selected" : "") + '>در انتظار</option>' +
        '<option value="done"' + (p.status === "done" ? " selected" : "") + '>انجام‌شده</option>' +
      '</select></div><div><label class="fld">تاریخ هدف (اختیاری)</label><input id="pDead" value="' + R.esc(p.deadline || "") + '" placeholder="مثلاً ۱۴۰۵/۱۲/۰۱"></div></div>' +
      '<label class="fld">یادداشت‌ها</label><textarea id="pNotes" rows="3" placeholder="جزئیات و نکات مهم…">' + R.esc(p.notes || "") + '</textarea>' +
      '<div class="row" style="margin-top:14px"><button type="button" id="pSave" class="btn-block">ذخیره پروژه</button>' +
      (existing ? '<button type="button" id="pDel" class="btn-coral">حذف</button>' : '') + '</div>';

    R.openModal(html, function (sh) {
      sh.querySelector("#mClose").onclick = R.closeModal;
      sh.querySelector("#pSave").onclick = function () {
        var title = sh.querySelector("#pTitle").value.trim();
        if (!title) { R.toast("عنوان پروژه را بنویس."); return; }
        var list = load();
        if (existing) {
          list = list.map(function (item) {
            if (item.id !== existing.id) return item;
            return Object.assign({}, item, {
              title: title,
              goal: sh.querySelector("#pGoal").value.trim(),
              status: sh.querySelector("#pStatus").value,
              deadline: sh.querySelector("#pDead").value.trim(),
              notes: sh.querySelector("#pNotes").value.trim(),
              updatedAt: Date.now()
            });
          });
        } else {
          list.unshift({
            id: R.uid("prj"),
            title: title,
            goal: sh.querySelector("#pGoal").value.trim(),
            status: sh.querySelector("#pStatus").value,
            deadline: sh.querySelector("#pDead").value.trim(),
            notes: sh.querySelector("#pNotes").value.trim(),
            color: COLORS[list.length % COLORS.length],
            tasks: [],
            progress: 0,
            createdAt: Date.now()
          });
        }
        save(list);
        R.closeModal();
        R.toast("پروژه ذخیره شد ✅");
        renderProjects();
      };
      var del = sh.querySelector("#pDel");
      if (del) del.onclick = function () {
        save(load().filter(function (x) { return x.id !== existing.id; }));
        R.closeModal();
        R.toast("پروژه حذف شد.");
        renderProjects();
      };
    });
  }

  function renderProjects() {
    var root = document.getElementById("view-projects");
    if (!root) return;
    var list = load();
    var shown = list.filter(function (p) { return filter === "all" || p.status === filter; });

    var html = '<div class="topbar"><div><h1>🚀 پروژه‌ها</h1><div class="sub">' + R.faNum(list.length) + ' پروژه ثبت‌شده</div></div>' +
      '<button type="button" id="addProjBtn" class="btn-sm">＋ پروژه جدید</button></div>';

    html += '<div class="chips" style="margin-bottom:12px">' +
      '<button type="button" class="chip' + (filter === "all" ? " active" : "") + '" data-f="all">همه (' + R.faNum(list.length) + ')</button>' +
      '<button type="button" class="chip' + (filter === "active" ? " active" : "") + '" data-f="active">فعال</button>' +
      '<button type="button" class="chip' + (filter === "paused" ? " active" : "") + '" data-f="paused">در انتظار</button>' +
      '<button type="button" class="chip' + (filter === "done" ? " active" : "") + '" data-f="done">انجام‌شده</button>' +
    '</div>';

    if (!shown.length) {
      html += '<div class="card muted" style="text-align:center">پروژه‌ای در این بخش نیست. روی «＋ پروژه جدید» بزن تا شروع کنی.</div>';
    } else {
      shown.forEach(function (p) {
        var prog = calcProgress(p);
        p.progress = prog;
        var bCls = p.status === "done" ? "emerald" : p.status === "paused" ? "amber" : "cyan";
        html += '<div class="card" style="border-right:4px solid ' + R.esc(p.color || "#22D3EE") + '">';
        html += '<div class="between"><div><div style="font-weight:800;font-size:16px">' + R.esc(p.title) + '</div>' +
          (p.goal ? '<div class="muted">' + R.esc(p.goal) + '</div>' : '') + '</div>' +
          '<button type="button" class="btn-ghost btn-xs" data-edit="' + R.esc(p.id) + '">ویرایش</button></div>';
        html += '<div class="row-wrap" style="margin-top:6px"><span class="badge ' + bCls + '">' + R.esc(STATUS_LABEL[p.status] || p.status) + '</span>' +
          (p.deadline ? '<span class="badge">📅 ' + R.esc(p.deadline) + '</span>' : '') +
          '<span class="badge">' + R.faNum(prog) + '٪ پیشرفت</span></div>';
        html += '<div class="prog-track"><div class="prog-fill" style="width:' + prog + '%;background:' + R.esc(p.color || "#22D3EE") + '"></div></div>';
        if (p.notes) html += '<div class="muted selectable" style="margin-top:6px;white-space:pre-line">' + R.esc(p.notes) + '</div>';

        // Checklist tasks
        html += '<div class="sep"></div><div class="faint" style="margin-bottom:4px">کارهای این پروژه:</div>';
        (p.tasks || []).forEach(function (t, idx) {
          html += '<div class="check-item' + (t.done ? " done" : "") + '">' +
            '<button type="button" class="check-btn" data-tog="' + R.esc(p.id) + '" data-ti="' + idx + '">' + (t.done ? "✓" : "") + '</button>' +
            '<span class="txt flex1">' + R.esc(t.text) + '</span>' +
            '<button type="button" class="btn-ghost btn-xs" data-del-t="' + R.esc(p.id) + '" data-ti="' + idx + '">✕</button>' +
          '</div>';
        });
        html += '<div class="row" style="margin-top:8px"><input type="text" placeholder="افزودن کار جدید به این پروژه…" data-add-inp="' + R.esc(p.id) + '">' +
          '<button type="button" class="btn-ghost btn-sm" data-add-t="' + R.esc(p.id) + '">＋</button></div>';
        html += '</div>';
      });
    }

    root.innerHTML = html;

    document.getElementById("addProjBtn").onclick = function () { openProjectModal(null); };
    root.querySelectorAll("[data-f]").forEach(function (b) {
      b.onclick = function () { filter = b.getAttribute("data-f"); renderProjects(); };
    });
    root.querySelectorAll("[data-edit]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-edit");
        var found = load().find(function (x) { return x.id === id; });
        if (found) openProjectModal(found);
      };
    });
    root.querySelectorAll("[data-tog]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-tog"), ti = +b.getAttribute("data-ti");
        var arr = load();
        var item = arr.find(function (x) { return x.id === id; });
        if (item && item.tasks && item.tasks[ti]) {
          item.tasks[ti].done = !item.tasks[ti].done;
          item.progress = calcProgress(item);
          save(arr); renderProjects();
        }
      };
    });
    root.querySelectorAll("[data-del-t]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-del-t"), ti = +b.getAttribute("data-ti");
        var arr = load();
        var item = arr.find(function (x) { return x.id === id; });
        if (item && item.tasks) {
          item.tasks.splice(ti, 1);
          item.progress = calcProgress(item);
          save(arr); renderProjects();
        }
      };
    });
    root.querySelectorAll("[data-add-t]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-add-t");
        var inp = root.querySelector('[data-add-inp="' + id + '"]');
        var txt = inp ? inp.value.trim() : "";
        if (!txt) return;
        var arr = load();
        var item = arr.find(function (x) { return x.id === id; });
        if (item) {
          item.tasks = item.tasks || [];
          item.tasks.push({ text: txt, done: false });
          item.progress = calcProgress(item);
          save(arr); renderProjects();
        }
      };
    });
  }

  W.RADAR_TABS = W.RADAR_TABS || {};
  W.RADAR_TABS.projects = { render: renderProjects };
})(window);
