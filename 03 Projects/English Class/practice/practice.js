/* Quick practice (English Class). Three five-minute exercises: catch, name, recall.
   Saved on this device under ec.v1.practice. No user text is put into the page as HTML. */
(function () {
  'use strict';
  var KEY = 'ec.v1.practice';
  var GAPS = [2, 7, 30];            // days until the next recall after each "Got it": naming starts at GAPS[0]
  var CATCH_SECONDS = 120;

  function $(id) { return document.getElementById(id); }
  function el(tag, props, kids) {
    var n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'cls') n.className = props[k];
      else if (k === 'on') Object.keys(props[k]).forEach(function (ev) { n.addEventListener(ev, props[k][ev]); });
      else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function msg(id, text, good) { var m = $(id); m.textContent = text; m.className = 'msg' + (good ? ' good' : ''); }
  function nowIso() { return new Date().toISOString(); }
  function addDays(days) { return new Date(Date.now() + days * 86400000).toISOString(); }
  function uid() { return 'P-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { msg('burstMsg', 'This device would not save. Copy the text somewhere safe.'); } }
  function wordCount(t) { return t.trim().split(/\s+/).filter(Boolean).length; }
  function fmtDate(iso) { return iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''; }

  /* ---------- 1. Catch it ---------- */
  var timerId = null, left = CATCH_SECONDS;
  function showTimer() {
    var m = Math.floor(left / 60), s = left % 60;
    $('timer').textContent = m + ':' + (s < 10 ? '0' : '') + s;
  }
  function stopTimer() { if (timerId) clearInterval(timerId); timerId = null; }
  function startCatch() {
    stopTimer(); left = CATCH_SECONDS; showTimer();
    $('burst').value = ''; $('burst').focus(); countBurst();
    $('startCatch').textContent = 'Running…';
    timerId = setInterval(function () {
      left -= 1; showTimer();
      if (left <= 0) { stopTimer(); $('startCatch').textContent = 'Start 2 minutes'; msg('burstMsg', 'Time. Keep these ideas, or carry on typing and keep them after.'); }
    }, 1000);
  }
  function countBurst() {
    var lines = $('burst').value.split('\n').filter(function (l) { return l.trim(); }).length;
    $('burstCount').textContent = lines + (lines === 1 ? ' idea' : ' ideas') + ' so far';
  }
  function keepBurst() {
    var lines = $('burst').value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) { msg('burstMsg', 'Type at least one idea first.'); return; }
    var list = load();
    lines.forEach(function (t) {
      list.push({ id: uid(), text: t, title: '', tag: '', where: '', at: nowIso(), named: false, stage: 0, due: null, done: false });
    });
    store(list);
    $('burst').value = ''; countBurst();
    msg('burstMsg', 'Kept ' + lines.length + (lines.length === 1 ? ' idea' : ' ideas') + '. Go to step 2 to name them.', true);
    renderName(); renderRecall(); renderKept();
  }

  /* ---------- 2. Name it ---------- */
  function renderName() {
    var box = $('nameBox'); clear(box);
    var item = load().filter(function (x) { return !x.named; })[0];
    if (!item) { box.appendChild(el('p', { cls: 'how', text: 'Nothing waiting to be named. Catch some ideas in step 1.' })); return; }
    var title = el('input', { type: 'text', id: 'nTitle', maxlength: '120', placeholder: 'A complete thought, e.g. "Notes fail when I sort while I write"' });
    var tag = el('input', { type: 'text', id: 'nTag', maxlength: '30', placeholder: 'One word, e.g. "writing"' });
    var where = el('input', { type: 'text', id: 'nWhere', maxlength: '120', placeholder: 'Where it came from (optional)' });
    var warn = el('p', { cls: 'warn', id: 'nWarn', 'aria-live': 'polite' });
    title.addEventListener('input', function () {
      var t = title.value;
      var joins = (t.match(/,| and | but | because /gi) || []).length;
      warn.textContent = joins >= 2 ? 'This may hold two ideas. Split it into two titles if it does.' : '';
    });
    var save = el('button', { cls: 'big', type: 'button', text: 'Save name', on: { click: function () { saveName(item.id); } } });
    box.appendChild(el('div', { cls: 'card-item' }, [
      el('p', { cls: 'meta', text: 'Caught ' + fmtDate(item.at) }),
      el('p', { cls: 'original', text: item.text }),
      el('label', { cls: 'lab', for: 'nTitle', text: 'Title (a complete thought)' }), title,
      warn,
      el('label', { cls: 'lab', for: 'nTag', text: 'Tag (one word)' }), tag,
      el('label', { cls: 'lab', for: 'nWhere', text: 'Where it came from' }), where,
      el('div', { cls: 'row' }, [save])
    ]));
  }
  function saveName(id) {
    var t = $('nTitle').value.trim(), g = $('nTag').value.trim(), w = $('nWhere').value.trim();
    if (!t) { msg('nameMsg', 'Write a title first.'); return; }
    if (wordCount(t) > 14) { msg('nameMsg', 'Shorten the title to about fourteen words or fewer.'); return; }
    if (!g || /\s/.test(g)) { msg('nameMsg', 'Give one tag word.'); return; }
    var list = load();
    list.forEach(function (x) {
      if (x.id !== id) return;
      x.title = t; x.tag = g.toLowerCase(); x.where = w; x.named = true; x.stage = 0; x.due = addDays(GAPS[0]);
    });
    store(list);
    msg('nameMsg', 'Named. First recall in ' + GAPS[0] + ' days.', true);
    renderName(); renderRecall(); renderKept();
  }

  /* ---------- 3. Recall it ---------- */
  function dueNow() {
    var now = Date.now();
    return load().filter(function (x) { return x.named && !x.done && x.due && Date.parse(x.due) <= now; });
  }
  function renderRecall() {
    var box = $('recallBox'); clear(box);
    var due = dueNow();
    if (!due.length) { box.appendChild(el('p', { cls: 'how', text: 'Nothing due today. Come back when the next recall date in the list below arrives.' })); return; }
    var item = due[0];
    var answer = el('textarea', { id: 'rAnswer', rows: 3, placeholder: 'Write the idea from memory, in one sentence.' });
    var reveal = el('div', { cls: 'original', id: 'rReveal', hidden: 'hidden' });
    reveal.appendChild(el('b', { text: 'Original: ' })); reveal.appendChild(document.createTextNode(item.text));
    var showBtn = el('button', { cls: 'big ghost', type: 'button', text: 'Reveal the original', on: { click: function () {
      reveal.removeAttribute('hidden'); showBtn.setAttribute('hidden', 'hidden'); marks.removeAttribute('hidden');
    } } });
    var marks = el('div', { cls: 'row', hidden: 'hidden' }, [
      el('button', { cls: 'big', type: 'button', text: 'Got it', on: { click: function () { mark(item.id, 'got'); } } }),
      el('button', { cls: 'big ghost', type: 'button', text: 'Partly', on: { click: function () { mark(item.id, 'partly'); } } }),
      el('button', { cls: 'big ghost', type: 'button', text: 'Missed', on: { click: function () { mark(item.id, 'missed'); } } })
    ]);
    box.appendChild(el('div', { cls: 'card-item' }, [
      el('p', { cls: 'meta', text: 'Tag: ' + item.tag + ' · ' + due.length + (due.length === 1 ? ' due' : ' due') }),
      el('p', { cls: 'original', text: item.title }),
      answer, showBtn, reveal, marks
    ]));
  }
  function mark(id, result) {
    var list = load();
    list.forEach(function (x) {
      if (x.id !== id) return;
      if (result === 'got') {
        x.stage += 1;
        if (x.stage >= GAPS.length) { x.done = true; x.due = null; }
        else x.due = addDays(GAPS[x.stage]);
      } else if (result === 'partly') {
        x.due = addDays(1);
      } else {
        x.stage = 0; x.due = addDays(1);
      }
      x.last = { at: nowIso(), result: result };
    });
    store(list);
    renderRecall(); renderKept();
  }
  function renderKept() {
    var ul = $('keptList'); clear(ul);
    var list = load().filter(function (x) { return x.named; });
    if (!list.length) { ul.appendChild(el('li', { text: 'No named ideas yet.' })); return; }
    list.forEach(function (x) {
      var when = x.done ? 'kept: recalled after ' + GAPS.length + ' checks' : 'next: ' + fmtDate(x.due);
      ul.appendChild(el('li', { text: x.title + ' · ' + x.tag + ' · ' + when }));
    });
  }

  /* ---------- start ---------- */
  $('startCatch').addEventListener('click', startCatch);
  $('burst').addEventListener('input', countBurst);
  $('saveBurst').addEventListener('click', keepBurst);
  showTimer(); countBurst(); renderName(); renderRecall(); renderKept();
})();
