/* Storage helpers shared by the Massage Map scripts. Each read and write is guarded: a blocked or full store
   reports the problem through MM_logError and the page carries on without it. Load after config.js. */
(function () {
  'use strict';
  var MM = window.MM = window.MM || {};
  function report(msg) { if (window.MM_logError) window.MM_logError(msg); }
  function getJSON(storage, key, fb) {
    try { var v = JSON.parse(storage.getItem(key)); return v == null ? fb : v; }
    catch (e) { report('read ' + key + ': ' + e.message); return fb; }
  }
  function setJSON(storage, key, v) {
    try { if (v == null) storage.removeItem(key); else storage.setItem(key, JSON.stringify(v)); }
    catch (e) { report('write ' + key + ': ' + e.message); }
  }
  MM.store = {
    report: report,
    local: {
      get: function (key, fb) { return getJSON(window.localStorage, key, fb); },
      set: function (key, v) { setJSON(window.localStorage, key, v); }
    },
    session: {
      get: function (key, fb) { return getJSON(window.sessionStorage, key, fb); },
      set: function (key, v) { setJSON(window.sessionStorage, key, v); }
    }
  };
})();
