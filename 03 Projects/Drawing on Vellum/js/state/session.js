/* Drawing on Vellum: what this person is doing now: the sheet in use, what is picked, the tool in hand, the open
   panel. None of it is a drawing, so none of it is saved with one. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.createSession = function () {
    const events = V.events();
    let now = { sheet: null, items: [], tool: 'pencil', panel: null, full: null, mode: null };
    return {
      on: events.on,
      get: () => now,
      // set({ sheet, items, tool, panel, full, mode }). Another sheet, or another tool, puts down the picked items.
      set(fields) {
        const was = now, next = Object.assign({}, now, fields);
        if (next.sheet !== was.sheet && !fields.items) next.items = [];
        if (Object.keys(next).every((k) => next[k] === was[k])) return;
        now = next;
        events.tell('change', { now, was });
      },
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
