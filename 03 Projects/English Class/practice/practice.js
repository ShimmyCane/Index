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

/* ---------- Four-week plan and quick drills (added 2026-12-12) ---------- */
(function () {
  'use strict';
  var PLAN_KEY = 'ec.v1.plan';
  var WEEKS = [
    { title: 'Week 1: catch', days: ['Catch it (2 min), then name two ideas (3 min)', 'Catch it, then name two ideas', 'Catch it, then name two ideas', 'Catch it, then recall the two named ideas', 'Catch it, then name two ideas'],
      check: 'Can you catch ideas without stopping to sort them?' },
    { title: 'Week 2: name and recall', days: ['Name any waiting ideas (3 min)', 'Recall the cards due (1 min a card)', 'Name any waiting ideas', 'Recall the cards due', 'Name any waiting ideas, then recall'],
      check: 'Do most of your recall answers match the original in meaning?' },
    { title: 'Week 3: words and sentences', days: ['Add one word to your list and use it in a sentence', 'Split one run-on sentence into two', 'Add one word, use it correctly', 'Split one run-on sentence', 'Pick one of this week\'s words and write three sentences with it'],
      check: 'Can you name the move a word makes, such as concede or imply?' },
    { title: 'Week 4: diction and reading', days: ['Read one short section of an essay, then write its idea in one sentence', 'Write one sentence three ways (plain, formal, conversational)', 'Read another section and summarise it', 'Write one sentence three ways', 'Read a section, then reply to it in a short paragraph'],
      check: 'Can you say which of the three versions suits a reader, and why?' }
  ];
  function loadPlan() { try { return JSON.parse(localStorage.getItem(PLAN_KEY) || '{}'); } catch (e) { return {}; } }
  function savePlan(p) { try { localStorage.setItem(PLAN_KEY, JSON.stringify(p)); } catch (e) {} }
  function renderPlan() {
    var box = document.getElementById('planBox'); while (box.firstChild) box.removeChild(box.firstChild);
    var state = loadPlan();
    WEEKS.forEach(function (w, wi) {
      var wrap = document.createElement('div'); wrap.className = 'week';
      var h = document.createElement('h3'); h.textContent = w.title; wrap.appendChild(h);
      var done = 0;
      w.days.forEach(function (text, di) {
        var key = 'w' + (wi + 1) + 'd' + (di + 1);
        var lab = document.createElement('label');
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !!state[key];
        if (cb.checked) done++;
        cb.addEventListener('change', function () { var s = loadPlan(); s[key] = cb.checked; savePlan(s); renderPlan(); });
        lab.appendChild(cb); lab.appendChild(document.createTextNode('Day ' + (di + 1) + ': ' + text));
        wrap.appendChild(lab);
      });
      var c = document.createElement('p'); c.className = 'check';
      c.textContent = done + ' of ' + w.days.length + ' days done. Check: ' + w.check;
      wrap.appendChild(c);
      box.appendChild(wrap);
    });
  }

  var DRILLS = [
    { name: 'List', secs: 60, prompt: 'Write as many distinct things you noticed today as you can in one minute, as fragments. Do not stop to sort.' },
    { name: 'Word swap', secs: 90, prompt: 'Take one sentence you wrote this week. Find the vaguest word in it ("thing", "aspect", "issue", "really"). Replace it with a precise word.' },
    { name: 'Split', secs: 90, prompt: 'Take one sentence that holds two ideas. Split it into two sentences, then join them with one word that names the relation: because, but, so, or unless.' },
    { name: 'Name check', secs: 60, prompt: 'Pick a title from your kept ideas. Without looking, say the idea in one sentence. Then check it.' },
    { name: 'Three words', secs: 60, prompt: 'Think of one idea you are working on. Give it a label of three words or fewer that you would understand next week.' },
    { name: 'Register', secs: 120, prompt: 'Write one sentence about a plain fact in your own words. Then write it again for a formal reader, and again for a friend.' }
  ];
  var drillIndex = 0, drillLeft = 60, drillTimer = null;
  function showDrill() {
    var d = DRILLS[drillIndex];
    var box = document.getElementById('drillBox'); while (box.firstChild) box.removeChild(box.firstChild);
    var name = document.createElement('p'); name.className = 'how'; name.textContent = d.name + ' drill (' + Math.round(d.secs / 60 * 10) / 10 + ' min)';
    var prompt = document.createElement('p'); prompt.className = 'drill-prompt'; prompt.textContent = d.prompt;
    var scratch = document.createElement('textarea'); scratch.rows = 3; scratch.placeholder = 'Write here (kept on this screen only)';
    box.appendChild(name); box.appendChild(prompt); box.appendChild(scratch);
    drillLeft = d.secs; showDrillTimer();
  }
  function showDrillTimer() {
    var m = Math.floor(drillLeft / 60), s = drillLeft % 60;
    document.getElementById('drillTimer').textContent = m + ':' + (s < 10 ? '0' : '') + s;
  }
  function startDrill() {
    if (drillTimer) clearInterval(drillTimer);
    showDrill();
    document.getElementById('drillStart').textContent = 'Running…';
    drillTimer = setInterval(function () {
      drillLeft -= 1; showDrillTimer();
      if (drillLeft <= 0) {
        clearInterval(drillTimer); drillTimer = null;
        document.getElementById('drillStart').textContent = 'Start drill';
        document.getElementById('drillMsg').textContent = 'Time. Check your answer, then pick the next drill when you are ready.';
      }
    }, 1000);
  }
  function nextDrill() {
    drillIndex = (drillIndex + 1) % DRILLS.length;
    if (drillTimer) { clearInterval(drillTimer); drillTimer = null; }
    document.getElementById('drillStart').textContent = 'Start drill';
    document.getElementById('drillMsg').textContent = '';
    showDrill();
  }
  document.getElementById('drillStart').addEventListener('click', startDrill);
  document.getElementById('drillNext').addEventListener('click', nextDrill);
  renderPlan(); showDrill();
})();
