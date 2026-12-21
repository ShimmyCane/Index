/* Family Priorities: quick add. Parses a short text such as
     "pack lunch" / "Tomorrow"      -> title "pack lunch", due tomorrow
     "pack Felix lunch" / "3 d"     -> title "pack Felix lunch", due in 3 days
     "pack lunch 12/23 **"          -> title "pack lunch", due 23 Dec, priority 2
     "pack lunch 12/23 2"           -> the same, priority 2
   window.FP.quickAdd = { parse(text, today) }. Plain ES5, no libraries. */
(function () {
  'use strict';
  window.FP = window.FP || {};

  var WEEKDAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dayAfter(today, n) { return new Date(today.getFullYear(), today.getMonth(), today.getDate() + n); }
  function validDate(y, m, d) {
    var x = new Date(y, m - 1, d);
    return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d;
  }

  /* Try to read one date expression that ends the string s. Returns {date, rest} or null. */
  function takeDateAtEnd(s, today) {
    var m, d, n, t = today, wd, diff, y, mo, da;
    s = s.replace(/\s+$/, '');
    // own words: today, tonight, tomorrow / tmr / tmrw
    if ((m = /(?:^|\s)(today|tonight)$/i.exec(s))) { return { date: dayAfter(t, 0), rest: s.slice(0, m.index) }; }
    if ((m = /(?:^|\s)(tomorrow|tmr|tmrw)$/i.exec(s))) { return { date: dayAfter(t, 1), rest: s.slice(0, m.index) }; }
    // "3 d", "3d", "3 days", "in 3 days"
    if ((m = /(?:^|\s)(?:in\s+)?(\d{1,3})\s*(d|day|days)$/i.exec(s))) {
      n = parseInt(m[1], 10);
      return { date: dayAfter(t, n), rest: s.slice(0, m.index) };
    }
    // "2 w", "2 weeks"
    if ((m = /(?:^|\s)(?:in\s+)?(\d{1,2})\s*(w|wk|wks|week|weeks)$/i.exec(s))) {
      n = parseInt(m[1], 10) * 7;
      return { date: dayAfter(t, n), rest: s.slice(0, m.index) };
    }
    // weekday name: next occurrence after today ("fri", "friday", "next fri")
    if ((m = /(?:^|\s)(?:next\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*$/i.exec(s)) && WEEKDAYS.hasOwnProperty(m[1].toLowerCase())) {
      wd = WEEKDAYS[m[1].toLowerCase()];
      diff = (wd - t.getDay() + 7) % 7;
      if (diff === 0) { diff = 7; }
      return { date: dayAfter(t, diff), rest: s.slice(0, m.index) };
    }
    // ISO: 2026-12-23
    if ((m = /(?:^|\s)(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) {
      y = +m[1]; mo = +m[2]; da = +m[3];
      if (validDate(y, mo, da)) { return { date: new Date(y, mo - 1, da), rest: s.slice(0, m.index) }; }
      return null;
    }
    // 12/23, 12/23/26, 12/23/2026, 12-23
    if ((m = /(?:^|\s)(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2}|\d{4}))?$/.exec(s))) {
      mo = +m[1]; da = +m[2];
      if (!validDate(t.getFullYear(), mo, da) && !validDate(2000, mo, da)) { return null; }
      if (m[3]) { y = +m[3]; if (y < 100) { y += 2000; } }
      else {
        y = t.getFullYear();
        d = new Date(y, mo - 1, da);
        if (d < dayAfter(t, 0)) { y += 1; }   // a date already gone means next year
      }
      if (!validDate(y, mo, da)) { return null; }
      return { date: new Date(y, mo - 1, da), rest: s.slice(0, m.index) };
    }
    return null;
  }

  function parse(text, today) {
    today = today || new Date();
    var raw = String(text || '').replace(/\r/g, '');
    var lines = raw.split('\n').map(function (l) { return l.replace(/^\s+|\s+$/g, ''); }).filter(function (l) { return l.length; });
    var titleParts = [], notes = [], due = null, priority = null, i, line, took, stars, n;

    for (i = 0; i < lines.length; i++) {
      line = lines[i];
      // whole line is a date (e.g. "Tomorrow", "3 d", "12/23")
      took = takeDateAtEnd(line, today);
      if (took && !took.rest.replace(/\s+/g, '') && !due) { due = took.date; continue; }
      // trailing priority stars and date at the end of a line
      line = line.replace(/\s+$/, '');
      // priority at the end: "**" or "*" = that many stars; "2*" or a bare "2" = 2. Only 1 to 5 count.
      stars = /(?:^|\s)(\d?)(\*+)$/.exec(line) || /(?:^|\s)(\d)$/.exec(line);
      if (stars) {
        n = stars[2] !== undefined ? (stars[1] ? parseInt(stars[1], 10) : stars[2].length) : parseInt(stars[1], 10);
        if (n >= 1 && n <= 5) { priority = n; line = line.slice(0, stars.index).replace(/\s+$/, ''); }
      }
      for (;;) {
        took = takeDateAtEnd(line, today);
        if (!took) { break; }
        if (!due) { due = took.date; }
        line = took.rest.replace(/\s+$/, '');
      }
      if (!line.length) { continue; }
      if (!titleParts.length) { titleParts.push(line); } else { notes.push(line); }
    }

    var title = titleParts.join(' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return {
      title: title,
      dueDate: due ? iso(due) : null,
      priority: priority,
      notes: notes.length ? notes.join('\n') : null,
      ok: title.length > 0
    };
  }

  window.FP.quickAdd = { parse: parse, iso: iso };
}());
