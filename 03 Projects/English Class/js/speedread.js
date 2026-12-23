/* One word at a time. Copied from the speed reader in Felix Gear Wars (lore.html, same author) and made
 * a small reusable part. The letter the eye lands on is marked. Off until asked for.
 * window.ECSpeed.make(passageElements, defaultWordsAMinute, onUse) returns a node with its own button. */
(function () {
  'use strict';
  var KEY = 'ec.v1.speed';
  var live = null; // only one runs at a time

  function split(w) {
    var m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(w), core = Array.from(m[2] || w), n = core.length;
    var o = n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : 4;
    return [(m[2] ? m[1] : '') + core.slice(0, o).join(''), core[o] || '', core.slice(o + 1).join('') + (m[2] ? m[3] : '')];
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(text, label, fn) { var b = el('button', 'plainBtn', text); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function keep(k, v) { try { var s = saved(); s[k] = v; localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage blocked: this visit only */ } }
  function stop() { if (live) live.pause(); }

  function make(getText, hide, def, onUse) {
    var wrap = el('div', 'speed'), panel = el('div', 'rsvp'), line = el('div', 'rsvpWord');
    var l = el('span'), f = el('span', 'focus'), r = el('span');
    var words = [], i = 0, timer = 0, group = String(def);
    var wpm = Math.max(40, Math.min(500, +saved()[group] || def));
    line.appendChild(l); line.appendChild(f); line.appendChild(r);
    var row = el('div', 'rsvpBtns'), playB, out = el('output', null, String(wpm));
    function show() {
      var s = words[i] ? split(words[i].text) : ['', '', ''];
      l.textContent = s[0]; f.textContent = s[1]; r.textContent = s[2];
    }
    function delay() {
      var w = words[i].text, len = Array.from(w.replace(/[^\p{L}\p{N}]/gu, '')).length;
      var x = 1 + Math.max(0, len - 6) * 0.08;
      if (/[.!?]["”’']?$/.test(w)) x *= 2.2; else if (/[,;:]$/.test(w)) x *= 1.5;
      return 60000 / wpm * x;
    }
    function mark() { playB.textContent = timer ? 'Pause' : 'Play'; hide(!!timer); }
    function tick() {
      show();
      timer = setTimeout(function () {
        if (!panel.isConnected) { timer = 0; return; }
        if (i >= words.length - 1) { pause(); i = 0; return; }
        i++; tick();
      }, delay());
    }
    function pause() { if (!timer) return; clearTimeout(timer); timer = 0; mark(); }
    function move(d) {
      var was = !!timer; pause();
      i = Math.max(0, Math.min(words.length - 1, i + d));
      if (was) { tick(); mark(); } else show();
    }
    playB = btn('Play', null, function () {
      if (timer) { pause(); return; }
      stop(); live = api;
      if (window.speechSynthesis) speechSynthesis.cancel();
      tick(); mark();
      if (onUse) onUse(wpm);
    });
    row.appendChild(btn('‹', 'Back one word', function () { move(-1); }));
    row.appendChild(playB);
    row.appendChild(btn('›', 'Forward one word', function () { move(1); }));
    var slider = el('input'); slider.type = 'range'; slider.min = 40; slider.max = 500; slider.step = 10; slider.value = wpm;
    slider.addEventListener('input', function () { wpm = +slider.value; out.textContent = wpm; keep(group, wpm); });
    var lab = el('label', 'rsvpRate', 'Words a minute '); lab.appendChild(out); lab.appendChild(slider);
    panel.appendChild(line); panel.appendChild(row); panel.appendChild(lab); panel.hidden = true;
    var toggle = btn('One word at a time', null, function () {
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      if (panel.hidden) { pause(); return; }
      words = getText().split(/\s+/).filter(Boolean).map(function (w) { return { text: w }; });
      i = 0; show();
    });
    toggle.setAttribute('aria-expanded', 'false');
    var api = { pause: pause };
    wrap.appendChild(toggle); wrap.appendChild(panel);
    return wrap;
  }
  window.ECSpeed = { make: make, stop: stop, split: split };
})();
