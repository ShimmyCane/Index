/* Drawing on Vellum: the open project, and the one way to change it.

     doc.change('Add a line', (tx) => { tx.put('items', line); tx.patch('sheets', id, { name: 'Porch' }); });

   One change is one step of Undo. Records are never altered in place: a changed record is a new object, so
   `before !== after` says what changed. Saving and painting listen for 'change'. Pure (tests/test_document.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('../core/records.js'); require('./events.js'); }
  const R = V.records, MOST = 200;

  V.createDocument = function (opts) {
    const now = (opts && opts.now) || (() => new Date().toISOString());
    const events = V.events();
    let project = null, tables = blank(), bySheet = new Map(), past = [], undone = [], count = 0, listCache = null;
    function blank() { return Object.fromEntries(R.IN_PROJECT.map((t) => [t, new Map()])); }

    // ---------- reading: deleted records are not given ----------
    const raw = (table, id) => tables[table].get(id) || null;
    const get = (table, id) => { const r = raw(table, id); return r && !r.deleted ? r : null; };
    const all = (table) => [...tables[table].values()].filter((r) => !r.deleted);
    const sheets = () => listCache || (listCache = all('sheets'));
    const byZ = (a, b) => (a.z || 0) - (b.z || 0) || (a.id < b.id ? -1 : 1);
    // A sheet's items, lowest first. The same array is given until one of them changes.
    function items(sheetId) {
      const had = bySheet.get(sheetId);
      if (had) return had;
      const lists = new Map([...tables.sheets.keys()].map((id) => [id, []]));
      for (const r of tables.items.values()) if (!r.deleted && !bySheet.has(r.sheet)) { if (!lists.has(r.sheet)) lists.set(r.sheet, []); lists.get(r.sheet).push(r); }
      for (const [id, list] of lists) if (!bySheet.has(id)) bySheet.set(id, list.sort(byZ));
      if (!bySheet.has(sheetId)) bySheet.set(sheetId, []);
      return bySheet.get(sheetId);
    }

    // ---------- changing ----------
    function store(table, record) {
      const before = raw(table, record.id);
      tables[table].set(record.id, record);
      if (table === 'items') { bySheet.delete(record.sheet); if (before) bySheet.delete(before.sheet); }
      if (table === 'sheets') listCache = null;
    }
    // A time later than the record's own, so a change always wins over what it changed.
    function stamp(before) {
      const t = now(), was = before && Date.parse(before.updated);
      return was && was >= Date.parse(t) ? new Date(was + 1).toISOString() : t;
    }
    // run gets { put, patch, remove, get, items, sheets }. o: { join: 'key' } adds to the last step when it has the same
    // key (a drag); { undo: false } leaves it out of Undo (a fold, a move of the view).
    function change(name, run, o) {
      const changes = new Map();
      const write = (table, id, after) => {
        const key = `${table}:${id}`, had = changes.get(key);
        changes.set(key, { table, id, before: had ? had.before : raw(table, id), after });
        store(table, after);
      };
      const tx = {
        get, items, sheets,
        put(table, record) {
          if (!record || !record.id) throw new Error(`a record in ${table} needs an id`);
          write(table, record.id, Object.freeze(Object.assign({}, record, { project: project && project.id, updated: stamp(raw(table, record.id)) })));
          return get(table, record.id);
        },
        patch(table, id, fields) {                   // null takes a field away
          const was = get(table, id);
          if (!was) return null;
          const next = Object.assign({}, was, fields, { updated: stamp(was) });
          for (const k of Object.keys(next)) if (next[k] === null || next[k] === undefined) delete next[k];
          write(table, id, Object.freeze(next));
          return next;
        },
        remove(table, id) { const was = get(table, id); if (was) write(table, id, Object.freeze(R.tombstone(table, was, stamp(was)))); },
      };
      let out;
      try { out = run(tx); } catch (err) {           // all or nothing
        for (const c of changes.values()) if (c.before) store(c.table, c.before); else { tables[c.table].delete(c.id); bySheet.clear(); listCache = null; }
        throw err;
      }
      if (!changes.size) return out;
      const list = [...changes.values()], last = past[past.length - 1];
      if (!o || o.undo !== false) {
        if (o && o.join && last && last.join === o.join) {
          for (const c of list) {
            const had = last.changes.find((q) => q.table === c.table && q.id === c.id);
            if (had) had.after = c.after; else last.changes.push(Object.assign({}, c));
          }
        } else past.push({ name, join: o && o.join, changes: list.map((c) => Object.assign({}, c)) });
        if (past.length > MOST) past.shift();
        undone = [];
      }
      count++;
      events.tell('change', { name, changes: list, source: 'local' });
      return out;
    }
    // Put one step back, or do it again.
    function step(from, to, back) {
      let s = from.pop();
      while (s && !s.changes.length) s = from.pop();
      if (!s) return null;
      const list = s.changes.map((c) => {
        const is = raw(c.table, c.id), want = back ? c.before : c.after, updated = stamp(is);
        const next = Object.freeze(want && !want.deleted ? Object.assign({}, want, { updated }) : R.tombstone(c.table, is, updated));
        store(c.table, next);
        return { table: c.table, id: c.id, before: is, after: next };
      });
      to.push(s);
      count++;
      events.tell('change', { name: s.name, changes: list, source: back ? 'undo' : 'redo' });
      return s.name;
    }
    const undo = () => step(past, undone, true), redo = () => step(undone, past, false);

    // ---------- opening, and what arrives from the database ----------
    function open(p, records) {                     // records: { sheets: [...], items: [...], ... }
      if (project) events.tell('leaving', { project });      // what was begun is finished while its project is still here
      project = p; tables = blank(); bySheet = new Map(); listCache = null; past = []; undone = []; count++;
      for (const t of R.IN_PROJECT) for (const r of (records && records[t]) || []) tables[t].set(r.id, Object.freeze(r));
      events.tell('open', { project });
    }
    // Newer records from elsewhere: taken when later than ours. Not a step of Undo, and what they changed leaves the steps
    // already there, so Undo never puts back an old copy over another device's work. Returns what was taken.
    function receive(table, records) {
      const changes = [];
      for (const r of records) {
        const mine = raw(table, r.id);
        if (R.newer(mine, r) === mine || (mine && mine.updated === r.updated)) continue;
        store(table, Object.freeze(r));
        changes.push({ table, id: r.id, before: mine, after: r });
      }
      const theirs = new Set(changes.map((c) => c.id));
      for (const s of past.concat(undone)) s.changes = s.changes.filter((c) => !(c.table === table && theirs.has(c.id)));
      if (changes.length) { count++; events.tell('change', { name: 'From the database', changes, source: 'remote' }); }
      return changes;
    }

    const lastName = (steps) => { const s = steps.filter((q) => q.changes.length).pop(); return s ? s.name : ''; };
    return {
      on: events.on, open, receive, change, undo, redo, get, raw, all, items, sheets,
      sheet: (id) => get('sheets', id), item: (id) => get('items', id),
      shown: () => V.sheets.visible(sheets()),       // what is on the table now
      project: () => project, setProject(p) { project = p; events.tell('project', p); },
      canUndo: () => lastName(past), canRedo: () => lastName(undone),
      version: () => count,                          // goes up with every change: a key for what is worked out from it
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
