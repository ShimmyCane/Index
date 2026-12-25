/* Drawing on Vellum: which tools are used, so the next work goes where it counts. One record for each device, day and
   command: how often it was used, how often it was picked up, how long it was held. No drawing and no words are kept.
   Signed in, the counts go to the owner's own database; a visitor's stay on their device. Pure (tests/test_usage.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('../core/records.js'); require('./events.js'); }
  const IDLE = 60000;                                // a tool held longer than this without a touch is not being used

  V.createUsage = function (opts) {
    const now = (opts && opts.now) || (() => Date.now()), events = V.events(), rows = new Map();
    let device = '', held = null, since = 0;
    const today = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const later = (than) => new Date(Math.max(now(), (Date.parse(than) || 0) + 1)).toISOString();
    function bump(command, field, by) {
      if (!device || !(by > 0)) return;
      const t = now(), day = today(t), id = `${device}|${day}|${command}`;
      const had = rows.get(id), was = had && !had.deleted ? had : { id, device, day, command, uses: 0, picks: 0, seconds: 0, updated: had && had.updated };
      const row = Object.assign({}, was, { [field]: Math.round((was[field] + by) * 10) / 10,
        updated: later(was.updated) });
      rows.set(id, row);
      events.tell('change', row);
    }
    return {
      on: events.on,
      open(id, kept) { device = id; for (const r of kept || []) rows.set(r.id, V.records.newer(rows.get(r.id), r)); },
      // count('sheet.fold') a command was run; count('tool:rect') a tool made something; count('tool:rect', 'pick') picked up.
      count: (command, how) => bump(command, how === 'pick' ? 'picks' : 'uses', 1),
      // Called with the tool at each touch, so time held counts only while it is in use.
      touch(tool) { const t = now(); if (held === tool && t - since < IDLE) bump(`tool:${tool}`, 'seconds', (t - since) / 1000); held = tool; since = t; },
      receive(list) { for (const r of list) rows.set(r.id, V.records.newer(rows.get(r.id), r)); },
      // Every count is taken away, here and in the database.
      clear() {
        for (const r of [...rows.values()].filter((q) => !q.deleted)) {
          const gone = V.records.tombstone('usage', r, later(r.updated));
          rows.set(r.id, gone);
          events.tell('change', gone);
        }
      },
      rows: () => [...rows.values()].filter((r) => !r.deleted),
      // Totals over the last `days`, most used first: [{ command, uses, picks, seconds, days, last }]. Never used ones are
      // given too when `known` ids are passed.
      report(days, known) {
        const from = days ? today(now() - (days - 1) * 86400000) : '', none = (c) => ({ command: c, uses: 0, picks: 0, seconds: 0, days: 0, last: '' });
        const sum = new Map((known || []).map((c) => [c, none(c)]));
        const seen = new Set();
        for (const r of rows.values()) {
          if (r.deleted || r.day < from) continue;
          const s = sum.get(r.command) || none(r.command);
          s.uses += r.uses || 0; s.picks += r.picks || 0; s.seconds += r.seconds || 0;
          if (!seen.has(`${r.command}|${r.day}`)) { seen.add(`${r.command}|${r.day}`); s.days++; }
          if (r.day > s.last) s.last = r.day;
          sum.set(r.command, s);
        }
        return [...sum.values()].sort((a, b) => b.uses - a.uses || b.seconds - a.seconds || b.picks - a.picks || (a.command < b.command ? -1 : 1));
      },
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
