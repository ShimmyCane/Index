/* Drawing on Vellum: keeping things on this device (IndexedDB), so it works offline. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  let db = null;
  function open() {
    if (!db) db = new Promise((resolve, reject) => {
      const req = indexedDB.open('vl.drawing-on-vellum', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return db;
  }
  const run = (mode, action) => open().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction('kv', mode);
    const req = action(t.objectStore('kv'));
    t.oncomplete = () => resolve(req.result);
    t.onerror = t.onabort = () => reject(t.error || new Error('This device could not save.'));
  }));
  V.store = { get: (k) => run('readonly', (s) => s.get(k)), put: (k, v) => run('readwrite', (s) => s.put(v, k)), del: (k) => run('readwrite', (s) => s.delete(k)), clear: () => run('readwrite', (s) => s.clear()) };
})(window);
