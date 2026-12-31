/* The document's database: a log of batches. State is the log replayed. Undo and redo are new batches in the same log,
   so undo has no limit, survives reopening and reaches other people.
   Keys: "mk:<id>" markup, "page:<id>" page, "meta:<name>" anything else about the document. */
(function () {
  'use strict';
  let log = [], state = new Map(), seen = new Set();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const run = (batch) => batch.changes.forEach((c) => { if (c.v === null) state.delete(c.k); else state.set(c.k, c.v); });
  const changed = (batches, source) => {
    const keys = [...new Set(batches.flatMap((b) => b.changes.map((c) => c.k)))];
    SP.emit('change', { keys, batches, source });
  };
  function commit(changes, extra) {
    if (!changes.length) return null;
    const batch = Object.assign({ id: SP.uid('b'), by: SP.nick(), at: new Date().toISOString(), changes }, extra);
    log.push(batch); seen.add(batch.id); run(batch); changed([batch], 'local');
    return batch;
  }
  // Which of my batches can be undone and redone, read from the log.
  function stacks() {
    const undo = [], redo = [], me = SP.nick();
    log.forEach((b) => {
      if (b.by !== me || b.base) return;
      if (b.undoes) { const i = undo.findIndex((u) => u.id === b.undoes); if (i >= 0) undo.splice(i, 1); redo.push(b); }
      else if (b.redoes) { const i = redo.findIndex((u) => u.id === b.redoes); if (i >= 0) redo.splice(i, 1); undo.push(b); }
      else { undo.push(b); redo.length = 0; }
    });
    return { undo, redo };
  }
  // The opposite of a batch, leaving alone anything changed again since (by someone else).
  const inverse = (b) => b.changes.slice().reverse()
    .filter((c) => same(state.has(c.k) ? state.get(c.k) : null, c.v))
    .map((c) => ({ k: c.k, v: c.prev, prev: c.v }));
  function step(which, field) {
    const list = stacks()[which];
    while (list.length) {
      const b = list.pop(), changes = inverse(b);
      if (changes.length) return commit(changes, { [field]: b.id });
    }
    return null;
  }
  SP.store = {
    get: (k) => (state.has(k) ? state.get(k) : null),
    list: (prefix) => [...state.entries()].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v),
    // tx(fn): fn gets { put(key, value), del(key) }; everything in it is one undo step. opts.base: not undoable (the file as opened).
    tx(fn, opts) {
      const changes = [], draft = new Map();
      const now = (k) => (draft.has(k) ? draft.get(k) : state.has(k) ? state.get(k) : null);
      const set = (k, v) => { const value = v === null ? null : JSON.parse(JSON.stringify(v)); changes.push({ k, v: value, prev: now(k) }); draft.set(k, value); };
      fn({ put: set, del: (k) => { if (now(k) !== null) set(k, null); }, get: now });
      return commit(changes, opts && opts.base ? { base: true } : null);
    },
    undo: () => step('undo', 'undoes'),
    redo: () => step('redo', 'redoes'),
    canUndo: () => stacks().undo.length > 0,
    canRedo: () => stacks().redo.length > 0,
    log: () => log.slice(),
    load(batches) { log = batches.slice(); state = new Map(); seen = new Set(log.map((b) => b.id)); log.forEach(run); changed(log, 'load'); },
    // Batches from other people, in the server's order. confirmed: every batch the server holds so far is ordered first,
    // mine that are still waiting stay at the end, and the state is replayed, so everyone ends the same.
    merge(remote) {
      const ids = new Set(remote.map((b) => b.id)), fresh = remote.filter((b) => !seen.has(b.id));
      if (!fresh.length) return;
      const settled = log.filter((b) => b.synced && !ids.has(b.id)), waiting = log.filter((b) => !b.synced && !ids.has(b.id));
      log = settled.concat(remote.map((b) => Object.assign({}, b, { synced: true })), waiting);
      seen = new Set(log.map((b) => b.id)); state = new Map(); log.forEach(run); changed(fresh, 'remote');
    },
    markSynced(ids) { const set = new Set(ids); log.forEach((b) => { if (set.has(b.id)) b.synced = true; }); },
    // Helpers for markups and pages.
    markups: (pageId) => SP.store.list('mk:').filter((m) => !pageId || m.page === pageId).sort((a, b) => (a.z || 0) - (b.z || 0) || a.at.localeCompare(b.at)),
    pages: () => SP.store.list('page:').sort((a, b) => a.n - b.n),
    newMarkup: (type, page, pts, more) => Object.assign({ id: SP.uid('m'), type, page, pts, style: {}, text: '', author: SP.nick(), at: new Date().toISOString(), status: 'open', data: {} }, more),
    addMarkup: (m) => { SP.store.tx((t) => t.put('mk:' + m.id, m)); return m; },
  };
})();
