/* Critical Chinese Reader: version, one settings object, opt-in errors. */
window.CCR = {
  version: '0.3.0', build: '2026-12-26',
  log: ['0.3.0 (2026-12-26): long chapters open quickly, stay on the device, and keep your place.',
    '0.2.0 (2026-12-26): voice, spoken and typed notes, dropped on a word, a sentence or a paragraph.',
    '0.1.0 (2026-12-25): first reader. Three modes, word panel, checks, private library, paste a text.']
};
(function () {
  'use strict';
  var KEY = 'ccr.settings';
  var DEFAULTS = { mode: 'compare', en: 1, py: 1, hz: 1, size: 'm', marks: 1, notes: 1, showErrors: 0 };
  var ALLOWED = { mode: ['compare', 'chinese', 'pinyin'], en: [0, 1], py: [0, 1], hz: [0, 1], size: ['s', 'm', 'l', 'xl'], marks: [0, 1], notes: [0, 1], showErrors: [0, 1] };
  var PRESETS = { compare: { en: 1, py: 1 }, chinese: { en: 0 }, pinyin: { en: 0, py: 1 } };   // a mode is a preset of the same page

  CCR.local = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { CCR.error('This device could not store ' + k + ': ' + e.name); return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* storage blocked */ } }
  };
  var errors = [];
  CCR.error = function (m) { errors.push(new Date().toLocaleTimeString() + '  ' + m); showErrors(); };
  function showErrors() {
    var box = document.getElementById('errorsPanel');
    if (!box) return;
    box.hidden = !CCR.settings || !CCR.settings.showErrors;
    box.textContent = errors.length ? errors.join('\n') : 'No problems so far.';
  }
  window.addEventListener('error', function (e) { CCR.error(e.message); });
  window.addEventListener('unhandledrejection', function (e) { CCR.error(String(e.reason && e.reason.message || e.reason)); });

  var saved = CCR.local.get(KEY, {}) || {};
  CCR.settings = {};
  Object.keys(DEFAULTS).forEach(function (k) { CCR.settings[k] = ALLOWED[k].indexOf(saved[k]) >= 0 ? saved[k] : DEFAULTS[k]; });

  CCR.applySettings = function () {
    var s = CCR.settings, d = document.documentElement.dataset;
    ['mode', 'en', 'py', 'hz', 'size', 'marks', 'notes'].forEach(function (k) { d[k] = s[k]; });
    document.querySelectorAll('.seg[data-key] button').forEach(function (b) {
      var on = String(s[b.parentElement.dataset.key]) === b.dataset.v;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    document.querySelectorAll('#modes button').forEach(function (b) {
      var on = s.mode === b.dataset.mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    });
    document.getElementById('showErrors').checked = !!s.showErrors;
    showErrors();
  };
  CCR.change = function (patch) {
    var next = patch.mode ? Object.assign({}, PRESETS[patch.mode], patch) : patch;
    CCR.keepPlace(function () { Object.assign(CCR.settings, next); CCR.applySettings(); });
    CCR.local.set(KEY, CCR.settings);
  };
})();
