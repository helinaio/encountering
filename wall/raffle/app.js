/* Local raffle admin preview. Dummy entries only. Never writes to production. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var R = window.MushenzhenRaffle;
  var DUMMY = [
    { id: "preview-01", event: "mushenzhen-2026", name: "Maya Chen", email: "maya.chen.preview@example.com", socialHandle: "@maya (Instagram)", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-01T14:20:00+08:00" },
    { id: "preview-02", event: "mushenzhen-2026", name: "Jordan Lee", email: "jordan.lee.preview@example.com", socialHandle: "", photoUrl: "assets/demo/focus.jpg", optedIn: true, deleted: false, createdAt: "2026-12-03T11:05:00+08:00" },
    { id: "preview-03", event: "mushenzhen-2026", name: "Sam Rivera", email: "sam.rivera.preview@example.com", socialHandle: "@samr (X)", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-06T18:40:00+08:00" },
    { id: "preview-04", event: "mushenzhen-2026", name: "Maya Chen", email: "maya.chen.preview@example.com", socialHandle: "@maya (Instagram)", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-07T09:15:00+08:00" },
    { id: "preview-05", event: "mushenzhen-2026", name: "No Opt In", email: "no.optin.preview@example.com", socialHandle: "", photoUrl: "assets/demo/focus.jpg", optedIn: false, deleted: false, createdAt: "2026-12-05T16:00:00+08:00" },
    { id: "preview-06", event: "mushenzhen-2026", name: "Hidden Photo", email: "hidden.photo.preview@example.com", socialHandle: "", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: true, createdAt: "2026-12-04T10:00:00+08:00" },
    { id: "preview-07", event: "mushenzhen-2026", name: "Missing Mail", email: "", socialHandle: "@missing", photoUrl: "assets/demo/focus.jpg", optedIn: true, deleted: false, createdAt: "2026-12-04T12:00:00+08:00" },
    { id: "preview-08", event: "other-event", name: "Wrong Event", email: "wrong.event.preview@example.com", socialHandle: "", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-04T13:00:00+08:00" },
    { id: "preview-09", event: "mushenzhen-2026", name: "Chris Park", email: "chris.park.preview@example.com", socialHandle: "@cpark (RedNote)", photoUrl: "assets/demo/focus.jpg", optedIn: true, deleted: false, createdAt: "2026-12-08T15:30:00+08:00" },
    { id: "preview-10", event: "mushenzhen-2026", name: "Riley Nguyen", email: "riley.nguyen.preview@example.com", socialHandle: "", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-09T19:10:00+08:00" },
    { id: "preview-11", event: "mushenzhen-2026", name: "Avery Kim", email: "avery.kim.preview@example.com", socialHandle: "@averyk (WeChat)", photoUrl: "assets/demo/focus.jpg", optedIn: true, deleted: false, createdAt: "2026-12-11T08:45:00+08:00" },
    { id: "preview-12", event: "mushenzhen-2026", name: "Quinn Zhao", email: "quinn.zhao.preview@example.com", socialHandle: "", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-12T21:05:00+08:00" },
    { id: "preview-13", event: "mushenzhen-2026", name: "Sage Patel", email: "sage.patel.preview@example.com", socialHandle: "@sagep (Instagram)", photoUrl: "assets/demo/focus.jpg", optedIn: true, deleted: false, createdAt: "2026-12-14T13:25:00+08:00" },
    { id: "preview-14", event: "mushenzhen-2026", name: "Remy Olsen", email: "remy.olsen.preview@example.com", socialHandle: "", photoUrl: "assets/demo/diary.jpg", optedIn: true, deleted: false, createdAt: "2026-12-15T17:50:00+08:00" }
  ];

  var selectedRound = R.DRAW_DATES[0];
  var pending = null;

  function photoSrc(entry) {
    var url = entry && entry.photoUrl ? String(entry.photoUrl) : "";
    if (!url) return "";
    return url.indexOf("assets/") === 0 ? "../" + url : url;
  }
  function formatWhen(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Shanghai",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(d);
  }

  function winnerForRound(roundDate) {
    var rows = R.history();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].roundDate === roundDate && rows[i].publishedAt) return rows[i];
    }
    return null;
  }

  function renderRounds() {
    var host = $("rounds");
    host.textContent = "";
    R.DRAW_DATES.forEach(function (date) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "round";
      btn.setAttribute("aria-pressed", date === selectedRound ? "true" : "false");
      var day = String(parseInt(date.slice(8), 10));
      btn.textContent = "12 月 " + day + " 日 / " + day + " Dec";
      btn.addEventListener("click", function () {
        selectedRound = date;
        pending = null;
        render();
      });
      host.appendChild(btn);
    });
  }

  function renderEligible() {
    var win = R.windowFor(selectedRound);
    $("window-copy").textContent = "每一轮覆盖上一轮开奖日结束之后，到本轮开奖日（上海时间）当天结束。第一轮从 2026-11-29 00:00 起。 / Each round covers entries after the previous draw's end-of-day cutoff, up to the end of this draw date in Asia/Shanghai. The first round starts at 00:00 on 29 Nov 2026.";
    $("round-meta").textContent = "本轮时间窗 / Window: " + win.startLabel + " – " + win.endLabel + "（Asia/Shanghai）";

    var published = winnerForRound(selectedRound);
    var eligible = R.eligibleEntries(DUMMY, selectedRound, R.history());
    var host = $("eligible-list");
    host.textContent = "";
    if (!eligible.length) {
      var empty = document.createElement("p");
      empty.className = "empty";
      empty.textContent = "这一轮没有有效报名。 / No eligible entries in this round.";
      host.appendChild(empty);
    } else {
      var table = document.createElement("table");
      table.innerHTML = "<thead><tr><th>照片 / Photo</th><th>姓名 / Name</th><th>邮箱 / Email</th><th>社交账号 / Handle</th><th>报名时间 / Entered</th></tr></thead>";
      var body = document.createElement("tbody");
      eligible.forEach(function (entry) {
        var tr = document.createElement("tr");
        var photoTd = document.createElement("td");
        if (entry.photoUrl) {
          var img = document.createElement("img");
          img.className = "thumb";
          img.src = photoSrc(entry);
          img.alt = entry.name;
          photoTd.appendChild(img);
        } else {
          photoTd.textContent = "—";
        }
        tr.appendChild(photoTd);
        [entry.name, entry.email, entry.socialHandle || "—", formatWhen(entry.createdAt)].forEach(function (value) {
          var td = document.createElement("td");
          td.textContent = value;
          tr.appendChild(td);
        });
        body.appendChild(tr);
      });
      table.appendChild(body);
      host.appendChild(table);
    }
    $("draw").disabled = !!published || !!pending || !eligible.length;
  }

  function renderPending() {
    var box = $("draw-result");
    var photo = $("drawn-photo");
    if (!pending) {
      box.hidden = true;
      $("drawn-name").textContent = "";
      $("drawn-detail").textContent = "";
      photo.removeAttribute("src");
      photo.alt = "";
      photo.hidden = true;
      return;
    }
    box.hidden = false;
    $("drawn-name").textContent = pending.name;
    var handle = pending.socialHandle ? " · " + pending.socialHandle : "";
    $("drawn-detail").textContent = pending.email + handle + " · 报名于 " + formatWhen(pending.createdAt) + " / entered " + formatWhen(pending.createdAt);
    if (pending.photoUrl) {
      photo.src = photoSrc(pending);
      photo.alt = pending.name;
      photo.hidden = false;
    } else {
      photo.removeAttribute("src");
      photo.alt = "";
      photo.hidden = true;
    }
  }

  function renderPublished() {
    var rows = R.history();
    var box = $("published-box");
    var host = $("published-list");
    $("wall-link").href = "../?e=mushenzhen-2026&demo=1";
    if (!rows.length) {
      box.hidden = true;
      host.textContent = "";
      return;
    }
    box.hidden = false;
    var table = document.createElement("table");
    table.innerHTML = "<thead><tr><th>轮次 / Round</th><th>姓名 / Name</th><th>公布时间 / Published</th></tr></thead>";
    var body = document.createElement("tbody");
    rows.forEach(function (row) {
      var tr = document.createElement("tr");
      [row.roundDate, row.name, formatWhen(row.publishedAt)].forEach(function (value) {
        var td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    host.textContent = "";
    host.appendChild(table);
    $("unpublish").disabled = !winnerForRound(selectedRound);
  }

  function render() {
    renderRounds();
    renderEligible();
    renderPending();
    renderPublished();
  }

  $("draw").addEventListener("click", function () {
    if (winnerForRound(selectedRound)) return;
    var pool = R.eligibleEntries(DUMMY, selectedRound, R.history());
    if (!pool.length) return;
    pending = pool[Math.floor(Math.random() * pool.length)];
    render();
  });
  $("confirm").addEventListener("click", function () {
    if (!pending) return;
    R.confirmWinner(pending, selectedRound);
    pending = null;
    render();
  });
  $("redraw").addEventListener("click", function () {
    pending = null;
    render();
  });
  $("unpublish").addEventListener("click", function () {
    R.unpublishRound(selectedRound);
    pending = null;
    render();
  });
  $("clear-all").addEventListener("click", function () {
    R.clearAllPreview();
    pending = null;
    render();
  });

  render();
})();
