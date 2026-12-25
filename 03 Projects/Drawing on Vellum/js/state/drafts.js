/* Drawing on Vellum: words that are typed but not yet kept. They are written down with each letter, so another panel or a
   page that closes does not lose them. V.drafts.box(textarea, key) looks after one box and gives clear(). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), START = 'vl2.typed.';
  const get = (key) => { try { return JSON.parse(root.localStorage.getItem(START + key) || 'null'); } catch (e) { return null; } };
  function set(key, value) {
    try { if (value) root.localStorage.setItem(START + key, JSON.stringify(value)); else root.localStorage.removeItem(START + key); } catch (e) { /* no storage: as before */ }
  }
  function box(el, key) {
    const had = get(key);
    if (had) el.value = had;
    el.addEventListener('input', () => set(key, el.value));
    return () => { el.value = ''; set(key, null); };
  }
  V.drafts = { get, set, box };
})(typeof window !== 'undefined' ? window : globalThis);
