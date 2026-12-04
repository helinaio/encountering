/* Local raffle admin preview. Dummy entries only. Never writes to production. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var R = window.MushenzhenRaffle;
  var DUMMY = [];  // loaded from dummy-entries.json (fake people, @example.com only)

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

  // ---------- 发送得主邮件（和公布到墙上是两个独立动作） ----------
  var TOKEN_KEY = "mushenzhen-2026-raffle-admin-token";
  var isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var emailKey = "";
  var emailSeq = 0;
  var emailLoaded = null; // last successful preview response

  function token() {
    var v = $("notify-token").value.trim();
    if (v) return v;
    return "";
  }
  function setEmailStatus(msg, bad) {
    var el = $("email-status");
    el.textContent = msg || "";
    el.className = bad ? "bad" : "";
  }
  function callNotify(winner, dryRun) {
    return fetch("/raffle/notify", {
      method: "POST",
      headers: { "content-type": "application/json", "authorization": "Bearer " + token() },
      body: JSON.stringify({ entryId: winner.entryId, roundDate: winner.roundDate, dryRun: !!dryRun })
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) { return { status: res.status, data: data }; });
    });
  }
  function errorCopy(res) {
    var e = res.data && res.data.error;
    if (res.status === 401) return "口令不对 / Wrong staff token.";
    if (e === "admin_token_not_configured") return "服务器还没有配置 RAFFLE_ADMIN_TOKEN。 / RAFFLE_ADMIN_TOKEN is not set on the server.";
    if (e === "winner_not_confirmed") return "找不到已确认的得主。 / No confirmed winner found for this round.";
    if (e === "resend_rejected") return "Resend 拒绝了这封邮件（状态 " + (res.data.resendStatus || "?") + "）。可以再试一次。 / Resend rejected the email (status " + (res.data.resendStatus || "?") + "). You can try again.";
    return "出错了：" + (e || res.status) + " / Something went wrong: " + (e || res.status);
  }
  function showPreview(data) {
    emailLoaded = data;
    $("email-to").textContent = data.toName + " <" + data.to + ">";
    $("email-from").textContent = data.from;
    $("email-subject").textContent = data.subject;
    $("email-frame").srcdoc = data.html;
    $("email-text").textContent = data.text;
    var note = $("email-placeholders");
    if (data.placeholders && data.placeholders.length) {
      note.hidden = false;
      note.textContent = "待确认的占位 / Placeholders to confirm: " + data.placeholders.join("；");
    } else {
      note.hidden = true;
    }
  }
  function renderEmailCard() {
    var card = $("email-card");
    var winner = winnerForRound(selectedRound);
    if (!winner) {
      card.hidden = true;
      emailKey = "";
      emailLoaded = null;
      return;
    }
    card.hidden = false;
    var sent = !!winner.notifiedAt;
    $("send-email").disabled = true;
    var key = winner.roundDate + "|" + winner.entryId + "|" + token();
    if (key === emailKey) {
      $("send-email").disabled = !emailLoaded || sent;
      return;
    }
    emailKey = key;
    emailLoaded = null;
    var seq = ++emailSeq;
    if (!token()) {
      setEmailStatus("输入工作人员口令后，会显示邮件预览。 / Enter the staff token to load the email preview.", false);
      return;
    }
    setEmailStatus("正在生成预览… / Loading the preview…", false);
    callNotify(winner, true).then(function (res) {
      if (seq !== emailSeq) return;
      if (!res.data || !res.data.ok) { setEmailStatus(errorCopy(res), true); return; }
      showPreview(res.data);
      if (res.data.alreadySent) {
        R.markNotified(winner.roundDate, res.data.notifiedAt);
        setEmailStatus("这位得主的邮件已经发送过了（" + formatWhen(res.data.notifiedAt) + "）。 / The email was already sent.", false);
        $("send-email").disabled = true;
      } else {
        setEmailStatus(sent ? "已发送。 / Sent." : "确认收件人和内容后，点下面的按钮发送。 / Check the recipient and content, then press the button to send.", false);
        $("send-email").disabled = sent;
      }
    }).catch(function () {
      if (seq !== emailSeq) return;
      setEmailStatus("连不上服务器。 / Could not reach the server.", true);
    });
  }

  function render() {
    renderRounds();
    renderEligible();
    renderPending();
    renderEmailCard();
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
  $("notify-token").addEventListener("change", function () {
    try { if (!isLocalHost) sessionStorage.setItem(TOKEN_KEY, $("notify-token").value.trim()); } catch (err) {}
    renderEmailCard();
  });
  $("send-email").addEventListener("click", function () {
    var winner = winnerForRound(selectedRound);
    if (!winner || !emailLoaded) return;
    if (!window.confirm("发送给 " + emailLoaded.to + "？ / Send to " + emailLoaded.to + "?")) return;
    $("send-email").disabled = true;
    setEmailStatus("发送中… / Sending…", false);
    callNotify(winner, false).then(function (res) {
      var d = res.data || {};
      if (!d.ok) { setEmailStatus(errorCopy(res), true); $("send-email").disabled = false; return; }
      if (d.status === "sent") {
        R.markNotified(winner.roundDate, d.notifiedAt);
        setEmailStatus("已发送给 " + d.to + "。 / Sent to " + d.to + ".", false);
        emailKey = "";
        renderEmailCard();
      } else if (d.status === "already_sent") {
        if (d.notifiedAt) R.markNotified(winner.roundDate, d.notifiedAt);
        setEmailStatus("这位得主的邮件已经发送过了，没有重复发送。 / Already sent. Nothing was sent again.", false);
      } else {
        var why = d.reason === "local_preview" ? "本地预览" : (d.reason === "no_api_key" ? "服务器没有配置 RESEND_API_KEY" : "仅预览");
        setEmailStatus("演示模式（" + why + "）：没有真的发信，也没有记录发送时间。 / Dry run — nothing was sent and no send time was recorded.", false);
        $("send-email").disabled = false;
      }
    }).catch(function () {
      setEmailStatus("连不上服务器，没有发送。 / Could not reach the server. Nothing was sent.", true);
      $("send-email").disabled = false;
    });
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

  (function initToken() {
    var el = $("notify-token");
    if (isLocalHost) el.value = "local-preview-token";  // local preview only
    else { try { el.value = sessionStorage.getItem(TOKEN_KEY) || ""; } catch (err) {} }
  })();

  fetch("dummy-entries.json").then(function (r) { return r.json(); }).then(function (rows) {
    DUMMY = rows;
    render();
  }).catch(function () {
    $("eligible-list").textContent = "预览数据加载失败。 / Could not load the preview entries.";
  });
  render();
})();
