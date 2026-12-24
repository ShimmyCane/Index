/* Drawing on Vellum: a small way for one part to tell others. on() returns the way to stop. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.events = function () {
    const heard = new Map();
    return {
      on(name, fn) {
        if (!heard.has(name)) heard.set(name, new Set());
        heard.get(name).add(fn);
        return () => heard.get(name).delete(fn);
      },
      tell(name, what) { for (const fn of [...(heard.get(name) || [])]) fn(what); },
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
