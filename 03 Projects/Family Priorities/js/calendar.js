/* FP.calendar: one-tap "Add to calendar" as an .ics file (all-day event). Plain ES5, no libraries. */
(function () {
  var FP = window.FP = window.FP || {};

  var CRLF = '\r\n';

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* "YYYY-MM-DD" -> {y, m, d} or null. No timezone maths is used. */
  function parseDay(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    if (!m) { return null; }
    return { y: +m[1], m: +m[2], d: +m[3] };
  }

  /* Add n days to a {y,m,d} using UTC arithmetic only (avoids local timezone shifts). */
  function addDaysDay(day, n) {
    var dt = new Date(Date.UTC(day.y, day.m - 1, day.d + n));
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }

  function dayKey(day) { return day.y * 10000 + day.m * 100 + day.d; }

  function dateValue(day) { return '' + day.y + pad(day.m) + pad(day.d); }

  function utcStamp() {
    var n = new Date();
    return n.getUTCFullYear() + pad(n.getUTCMonth() + 1) + pad(n.getUTCDate()) + 'T' +
      pad(n.getUTCHours()) + pad(n.getUTCMinutes()) + pad(n.getUTCSeconds()) + 'Z';
  }

  /* RFC 5545 text escaping: backslash, semicolon, comma, newline. */
  function escapeText(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/\r\n?/g, '\n')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  }

  /* UTF-8 octet length of one code point. */
  function octetsOf(ch) {
    var c = ch.codePointAt ? ch.codePointAt(0) : ch.charCodeAt(0);
    if (c < 0x80) { return 1; }
    if (c < 0x800) { return 2; }
    if (c < 0x10000) { return 3; }
    return 4;
  }

  /* Fold one content line to 75 octets per line; continuation lines start with one space.
     Never splits a character (or a surrogate pair) across lines. */
  function foldLine(line) {
    var out = [], cur = '', curLen = 0, limit = 75, chars = Array.from ? Array.from(line) : line.split('');
    for (var i = 0; i < chars.length; i++) {
      var ch = chars[i], n = octetsOf(ch);
      if (curLen + n > limit) {
        out.push(cur);
        cur = ' ' + ch;
        curLen = 1 + n;
        limit = 75;
        continue;
      }
      cur += ch;
      curLen += n;
    }
    out.push(cur);
    return out.join(CRLF);
  }

  /* Build the all-day VEVENT text. Returns null when the task has no date. */
  function icsFor(task, listName) {
    if (!task) { return null; }
    var start = parseDay(task.startDate) || parseDay(task.dueDate);
    if (!start) { return null; }
    var end = parseDay(task.endDate);
    if (!end || dayKey(end) < dayKey(start)) { end = start; }
    var dtEnd = addDaysDay(end, 1);

    var desc = [];
    if (listName) { desc.push('List: ' + listName); }
    if (task.notes) { desc.push(String(task.notes)); }

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Family Priorities//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + escapeText(task.id) + '@family-priorities',
      'DTSTAMP:' + utcStamp(),
      'DTSTART;VALUE=DATE:' + dateValue(start),
      'DTEND;VALUE=DATE:' + dateValue(dtEnd),
      'SUMMARY:' + escapeText(task.title || 'Task')
    ];
    if (desc.length) { lines.push('DESCRIPTION:' + escapeText(desc.join('\n'))); }
    lines.push('END:VEVENT', 'END:VCALENDAR');

    var folded = [];
    for (var i = 0; i < lines.length; i++) { folded.push(foldLine(lines[i])); }
    return folded.join(CRLF) + CRLF;
  }

  /* A file name made of safe characters, e.g. "Book the boiler service" -> "Book the boiler service". */
  function safeName(title) {
    var s = String(title || 'task').replace(/[\\\/:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    if (s.length > 60) { s = s.slice(0, 60).replace(/\s+$/, ''); }
    return s || 'task';
  }

  /* Download the .ics for one task. Returns false when there is no date to put in the calendar. */
  function download(task, listName) {
    var text = icsFor(task, listName);
    if (text === null) { return false; }
    var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    var url = (window.URL || window.webkitURL).createObjectURL(blob);
    var fileName = safeName(task.title) + '.ics';
    var a = document.createElement('a');

    if ('download' in a) {
      a.href = url;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) { a.parentNode.removeChild(a); }
        (window.URL || window.webkitURL).revokeObjectURL(url);
      }, 10000);
    } else {
      window.open(url, '_blank');
      setTimeout(function () { (window.URL || window.webkitURL).revokeObjectURL(url); }, 60000);
    }
    return true;
  }

  FP.calendar = { icsFor: icsFor, download: download };
})();
