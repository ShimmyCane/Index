/* Drawing on Vellum: what is kept on this device (IndexedDB `vl.drawing-on-vellum.2`). Records by table and project,
   files (pictures and sound) and preferences. A record that the database has not taken yet is marked `waiting`; that
   mark is the outbox, kept in the same step as the record, so neither can be without the other.
   An older copy never takes the place of a newer one, whichever tab or device it came from.

   If the browser keeps nothing (a private window), it all works from memory and `device.ok` is false.               */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const NAME = 'vl.drawing-on-vellum.2', STORES = ['records', 'files', 'prefs'];

  // ---------- one small store, twice: IndexedDB, and memory for when there is none ----------
  // get(store, key), list(store, index, value), update(store, keys, (key, was) => now): undefined leaves it, null deletes it.
  function onDisk(idb, name) {
    let opening = null;
    function open() {
      if (!opening) opening = new Promise((yes, no) => {
        const req = idb.open(name, 1);
        req.onupgradeneeded = () => {
          const records = req.result.createObjectStore('records', { keyPath: 'key' });
          for (const i of ['project', 'table', 'waiting']) records.createIndex(i, i);
          req.result.createObjectStore('files');
          req.result.createObjectStore('prefs');
        };
        req.onsuccess = () => {
          const db = req.result, gone = () => { opening = null; };
          db.onversionchange = () => { db.close(); gone(); };
          db.onclose = gone;
          yes(db);
        };
        req.onerror = () => no(req.error || new Error('This browser will not keep anything.'));
        req.onblocked = () => no(new Error('Another tab has an older version open. Close it and try again.'));
      }).catch((err) => { opening = null; throw err; });
      return opening;
    }
    // Safari can drop the connection of a page that slept: one more try with a new one.
    async function run(store, mode, work, again) {
      const db = await open();
      try {
        return await new Promise((yes, no) => {
          const t = db.transaction(store, mode), out = work(t.objectStore(store));
          t.oncomplete = () => yes(out.result);
          t.onerror = t.onabort = () => no(t.error || new Error('This device could not save.'));
        });
      } catch (err) {
        if (again || !/InvalidState|Unknown|connection/i.test(`${err.name} ${err.message}`)) throw err;
        opening = null;
        return run(store, mode, work, true);
      }
    }
    return {
      open,
      get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
      list: (store, index, value) => run(store, 'readonly', (s) => (index ? s.index(index).getAll(value) : s.getAll())),
      count: (store, index, value) => run(store, 'readonly', (s) => s.index(index).count(value)),
      keys: (store) => run(store, 'readonly', (s) => s.getAllKeys()),
      update: (store, keys, fn) => run(store, 'readwrite', (s) => {
        for (const key of keys) {
          const req = s.get(key);
          req.onsuccess = () => {
            const now = fn(key, req.result);
            if (now === null) s.delete(key); else if (now !== undefined) { if (s.keyPath) s.put(now); else s.put(now, key); }
          };
        }
        return {};
      }),
    };
  }
  function inMemory() {
    const data = Object.fromEntries(STORES.map((s) => [s, new Map()]));
    const list = async (store, index, value) => [...data[store].values()].filter((r) => !index || r[index] === value);
    return {
      open: async () => {}, list, count: async (...a) => (await list(...a)).length,
      get: async (store, key) => data[store].get(key), keys: async (store) => [...data[store].keys()],
      async update(store, keys, fn) {
        for (const key of keys) { const now = fn(key, data[store].get(key)); if (now === null) data[store].delete(key); else if (now !== undefined) data[store].set(key, now); }
      },
    };
  }

  const keyOf = (table, id) => `${table}/${id}`;
  const entry = (table, record, waiting) => Object.assign({ key: keyOf(table, record.id), table, project: table === 'projects' ? record.id : record.project || '', record },
    waiting ? { waiting: 1 } : null);

  V.createDevice = function (o) {
    const opt = Object.assign({ idb: root.indexedDB, name: NAME }, o), { newer } = V.records;
    let disk = null, ok = true;
    // Keeps the later of two copies. `waiting`: these are changes made here, which the database has yet to take.
    // Returns { taken: [...], newer: [...] }: the ones kept, and the later copies that were here already.
    async function keep(list, waiting) {
      const by = new Map(list.map((e) => [keyOf(e.table, e.record.id), e])), taken = [], had = [];
      await disk.update('records', by.keys(), (key, was) => {
        const { table, record } = by.get(key);
        if (was && was.record.updated === record.updated && !!was.record.deleted === !!record.deleted) return undefined;      // the same one
        if (was && newer(was.record, record) === was.record) { had.push({ table, record: was.record }); return undefined; }
        taken.push({ table, record });
        return entry(table, record, waiting);
      });
      return { taken, newer: had };
    }
    const device = {
      get ok() { return ok; },
      async open() {
        disk = opt.idb ? onDisk(opt.idb, opt.name) : inMemory();
        try { await disk.open(); if (!opt.idb) ok = false; } catch (err) { disk = inMemory(); ok = false; }
        return ok;
      },
      save: (list) => keep(list, true),
      receive: (list) => keep(list, false),
      get: async (table, id) => { const e = await disk.get('records', keyOf(table, id)); return e ? e.record : null; },
      table: async (table) => (await disk.list('records', 'table', table)).map((e) => e.record),
      // Everything of one project, as doc.open() takes it. Deleted ones are there too: an old copy must not bring them back.
      async project(id) {
        const out = Object.fromEntries(V.records.IN_PROJECT.map((t) => [t, []]));
        for (const e of await disk.list('records', 'project', id)) if (out[e.table]) out[e.table].push(e.record);
        return out;
      },
      // ---------- the outbox ----------
      waiting: () => disk.list('records', 'waiting', 1),
      count: () => disk.count('records', 'waiting', 1),
      // The database has these. One changed again meanwhile goes on waiting.
      async sent(entries) {
        const at = new Map(entries.map((e) => [e.key, e.record.updated]));
        await disk.update('records', at.keys(), (key, was) => {
          if (!was || was.record.updated !== at.get(key)) return undefined;
          const now = Object.assign({}, was);
          delete now.waiting; delete now.refused;
          return now;
        });
      },
      async refused(entries, why, at) {
        const times = new Map(entries.map((e) => [e.key, e.record.updated]));
        await disk.update('records', times.keys(), (key, was) => (was && was.record.updated === times.get(key) ? Object.assign({}, was, { refused: { why, at } }) : undefined));
      },
      async erase() { for (const store of STORES) await disk.update(store, await disk.keys(store), () => null); },
      // A project deleted on another device: nothing of it stays here but the mark.
      async forget(project) {
        const list = (await disk.list('records', 'project', project)).filter((e) => e.table !== 'projects');
        await disk.update('files', list.filter((e) => e.table === 'media').map((e) => e.record.id), () => null);
        await disk.update('records', list.map((e) => e.key), () => null);
      },
      // ---------- files and preferences ----------
      file: async (id) => (await disk.get('files', id)) || null,
      putFile: (id, blob) => disk.update('files', [id], () => blob),
      dropFile: (id) => disk.update('files', [id], () => null),
      pref: (key) => disk.get('prefs', key),
      setPref: (key, value) => disk.update('prefs', [key], () => (value === undefined ? null : value)),
      async prefs() { const keys = await disk.keys('prefs'), out = {}; for (const k of keys) out[k] = await disk.get('prefs', k); return out; },
    };
    return device;
  };

  // ---------- what 1.7.0 kept on this device: read only, and never made if it is not there ----------
  V.readOldDevice = function (idb) {
    let db = null;
    const open = () => db || (db = new Promise((yes) => {
      if (!idb) { yes(null); return; }
      let req;
      try { req = idb.open('vl.drawing-on-vellum'); } catch (e) { yes(null); return; }
      req.onupgradeneeded = () => req.transaction.abort();      // 1.7.0 was never opened here: leave no trace
      req.onerror = (e) => { if (e.preventDefault) e.preventDefault(); yes(null); };
      req.onsuccess = () => {
        const d = req.result;
        d.onversionchange = () => { d.close(); db = null; };
        if (d.objectStoreNames.contains('kv')) yes(d); else { d.close(); yes(null); }
      };
    }));
    return {
      get: async (key) => {
        const d = await open();
        if (!d) return null;
        return new Promise((yes) => {
          try {
            const r = d.transaction('kv', 'readonly').objectStore('kv').get(key);
            r.onsuccess = () => yes(r.result === undefined ? null : r.result);
            r.onerror = () => yes(null);
          } catch (e) { db = null; yes(null); }
        });
      },
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
