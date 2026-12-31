/* ShimmyPDF: the one global, SP. Classic scripts so the page also opens from file://. */
(function (root) {
  'use strict';
  const SP = root.SP = { BUILD: '0.1.0 b3', MORE: 'https://shimmycane.github.io/Index/categories/architecture.html' };
  SP.uid = (p) => (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const handlers = {};
  SP.on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); };
  SP.emit = (name, data) => { (handlers[name] || []).forEach((fn) => { try { fn(data); } catch (e) { SP.err(e); } }); };
  SP.errors = [];
  SP.err = (e) => { const text = e && e.message ? e.message : String(e); SP.errors.push(text); console.error(e); SP.emit('error', text); };
  // Settings on this device. Keys start "shimmypdf.".
  SP.pref = (key, value) => {
    try {
      if (value === undefined) return JSON.parse(localStorage.getItem('shimmypdf.' + key));
      localStorage.setItem('shimmypdf.' + key, JSON.stringify(value));
    } catch (e) { /* storage blocked: the page still works */ }
    return value === undefined ? null : value;
  };
  SP.nick = () => SP.pref('nick') || 'me';
})(window);
