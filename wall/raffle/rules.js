/* muShenzhen 2026 raffle rules. Shared by the local admin preview.
 * Draw windows use Asia/Shanghai. The public wall only displays a published name.
 */
(function (root) {
  var EVENT = "mushenzhen-2026";
  var PUBLISHED_KEY = "mushenzhen-2026-raffle-published";
  var HISTORY_KEY = "mushenzhen-2026-raffle-history";
  var DRAW_DATES = ["2026-12-07", "2026-12-10", "2026-12-13", "2026-12-16"];
  var EVENT_START = "2026-11-29";

  function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }

  function shanghaiEndMs(dateStr) {
    return Date.parse(dateStr + "T23:59:59.999+08:00");
  }
  function shanghaiStartMs(dateStr) {
    return Date.parse(dateStr + "T00:00:00.000+08:00");
  }

  function windowFor(roundDate) {
    var index = DRAW_DATES.indexOf(roundDate);
    if (index < 0) return null;
    var startMs = index === 0
      ? shanghaiStartMs(EVENT_START)
      : shanghaiEndMs(DRAW_DATES[index - 1]);
    var startInclusive = index === 0;
    return {
      roundDate: roundDate,
      startMs: startMs,
      endMs: shanghaiEndMs(roundDate),
      startInclusive: startInclusive,
      startLabel: index === 0 ? EVENT_START + " 00:00" : DRAW_DATES[index - 1] + " 24:00",
      endLabel: roundDate + " 23:59"
    };
  }

  function inWindow(createdAt, win) {
    var t = Date.parse(createdAt);
    if (isNaN(t) || !win) return false;
    if (win.startInclusive) {
      if (t < win.startMs) return false;
    } else if (t <= win.startMs) {
      return false;
    }
    return t <= win.endMs;
  }

  function previousWinnerEmails(history, roundDate) {
    var emails = {};
    (history || []).forEach(function (row) {
      if (!row || !row.email || !row.publishedAt) return;
      if (roundDate && row.roundDate >= roundDate) return;
      emails[String(row.email).trim().toLowerCase()] = true;
    });
    return emails;
  }

  function eligibilityReason(entry, win, prevEmails) {
    if (!entry) return "missing";
    if (entry.event !== EVENT) return "wrong-event";
    if (entry.deleted) return "deleted";
    if (!entry.optedIn) return "not-opted-in";
    if (!String(entry.name || "").trim()) return "no-name";
    if (!isValidEmail(entry.email)) return "no-email";
    if (!inWindow(entry.createdAt, win)) return "outside-window";
    var email = String(entry.email).trim().toLowerCase();
    if (prevEmails[email]) return "already-won";
    return "";
  }

  function eligibleEntries(entries, roundDate, history) {
    var win = windowFor(roundDate);
    var prev = previousWinnerEmails(history, roundDate);
    var pool = [];
    (entries || []).forEach(function (entry) {
      if (!eligibilityReason(entry, win, prev)) pool.push(entry);
    });
    pool.sort(function (a, b) {
      return Date.parse(a.createdAt) - Date.parse(b.createdAt);
    });
    var seen = {};
    var unique = [];
    pool.forEach(function (entry) {
      var email = String(entry.email).trim().toLowerCase();
      if (seen[email]) return;
      seen[email] = true;
      unique.push(entry);
    });
    return unique;
  }

  function readJson(key, fallback) {
    try {
      var data = JSON.parse(localStorage.getItem(key) || "null");
      return data == null ? fallback : data;
    } catch (err) {
      return fallback;
    }
  }

  function publishedWinner() {
    var data = readJson(PUBLISHED_KEY, null);
    if (!data || !data.name || !data.publishedAt) return null;
    return data;
  }

  function history() {
    var rows = readJson(HISTORY_KEY, []);
    return Array.isArray(rows) ? rows : [];
  }

  function confirmWinner(entry, roundDate) {
    var record = {
      entryId: entry.id,
      name: String(entry.name).trim(),
      email: String(entry.email).trim(),
      socialHandle: entry.socialHandle || "",
      photoUrl: entry.photoUrl || "",
      event: EVENT,
      roundDate: roundDate,
      publishedAt: new Date().toISOString()
    };
    var rows = history().filter(function (row) { return row.roundDate !== roundDate; });
    rows.push(record);
    rows.sort(function (a, b) { return a.roundDate < b.roundDate ? -1 : 1; });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(rows));
    // The wall reads this key. It gets the name and photo only, never the email.
    localStorage.setItem(PUBLISHED_KEY, JSON.stringify({
      entryId: record.entryId,
      name: record.name,
      photoUrl: record.photoUrl,
      event: record.event,
      roundDate: record.roundDate,
      publishedAt: record.publishedAt
    }));
    return record;
  }

  function unpublishRound(roundDate) {
    var rows = history().filter(function (row) { return row.roundDate !== roundDate; });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(rows));
    var latest = rows.length ? rows[rows.length - 1] : null;
    if (latest) localStorage.setItem(PUBLISHED_KEY, JSON.stringify({
      entryId: latest.entryId, name: latest.name, photoUrl: latest.photoUrl,
      event: latest.event, roundDate: latest.roundDate, publishedAt: latest.publishedAt
    }));
    else localStorage.removeItem(PUBLISHED_KEY);
    return latest;
  }

  // Remember in this browser that the server reported the email as sent.
  function markNotified(roundDate, notifiedAt) {
    var rows = history().map(function (row) {
      if (row.roundDate === roundDate) row.notifiedAt = notifiedAt || new Date().toISOString();
      return row;
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(rows));
  }

  function clearAllPreview() {
    localStorage.removeItem(PUBLISHED_KEY);
    localStorage.removeItem(HISTORY_KEY);
  }

  root.MushenzhenRaffle = {
    EVENT: EVENT,
    PUBLISHED_KEY: PUBLISHED_KEY,
    HISTORY_KEY: HISTORY_KEY,
    DRAW_DATES: DRAW_DATES,
    EVENT_START: EVENT_START,
    SAMPLE_NAME: "Alex Example",
    isValidEmail: isValidEmail,
    windowFor: windowFor,
    eligibilityReason: eligibilityReason,
    eligibleEntries: eligibleEntries,
    publishedWinner: publishedWinner,
    history: history,
    confirmWinner: confirmWinner,
    unpublishRound: unpublishRound,
    markNotified: markNotified,
    clearAllPreview: clearAllPreview
  };
})(window);
