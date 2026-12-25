/* Story steps: K-5 lessons. Content: window.EC_K5 (js/k5.js). Progress and writing stay on this device
 * (ec.v1.k5, ec.v1.submissions); the home page sends a child's writing to the family database when signed in.
 * Text is set with textContent only. */
(function () {
  'use strict';
  var PREFIX = 'ec.v1.';
  var K5 = window.EC_K5;
  var REVISIT_DAYS = 7;
  var errs = [];
  var state = load('k5', { learner: null, names: [], grade: {}, done: {} });
  var SPEEDS = { '1': 50, '2': 80, '3': 100, '4': 120, '5': 140 };
  var cfg = load('k5cfg', { sound: false, rate: 0.85, showErrors: false });
  var cur = null; // { lesson, step, misses, stars }

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function button(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function load(key, def) {
    try { var v = localStorage.getItem(PREFIX + key); return v ? JSON.parse(v) : def; }
    catch (e) { return def; }
  }
  function store(key, val) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); return true; }
    catch (e) { logError('storage', e); return false; }
  }
  function logError(where, e) {
    errs.unshift(where + ': ' + ((e && e.message) || e));
    renderErrors();
  }
  function renderErrors() {
    var box = $('errorList'); if (!box) return;
    clear(box);
    (errs.length ? errs.slice(0, 20) : ['No errors.']).forEach(function (t) { box.appendChild(el('li', null, t)); });
    $('errors').hidden = !cfg.showErrors;
  }
  window.addEventListener('error', function (e) { logError('page', e.message); });

  /* ---------- sound and voice (made in the page) ---------- */
  var audio = null;
  function tone(freqs) {
    if (!cfg.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      freqs.forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.12;
        o.frequency.value = f; o.type = 'triangle';
        g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) { logError('sound', e); }
  }
  function speak(text) {
    if (!window.speechSynthesis) return;
    window.ECSpeed.stop(); speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text.replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, ''));
    u.lang = 'en-US'; u.rate = Number(cfg.rate);
    speechSynthesis.speak(u);
  }

  /* ---------- learners ---------- */
  function learners() {
    var list = [], seen = {};
    load('members', []).forEach(function (m) {
      if (m.role === 'kid') { list.push({ key: m.id, name: m.name, member: m.id }); seen[m.name.toLowerCase()] = true; }
    });
    state.names.forEach(function (n) { if (!seen[n.toLowerCase()]) list.push({ key: 'name:' + n, name: n, member: null }); });
    return list;
  }
  function learner() { return learners().filter(function (l) { return l.key === state.learner; })[0] || null; }
  function level() { return K5.levels.filter(function (l) { return l.id === state.grade[state.learner]; })[0] || null; }
  function doneFor(id) {
    var mine = state.done[state.learner] || {};
    if (mine[id]) return mine[id];
    var me = learner();
    if (!me || !me.member) return null;
    var s = load('submissions', []).filter(function (x) { return x.ref === 'K5-' + id && x.member === me.member; })[0];
    return s ? { at: s.at } : null;
  }

  function show(id) { ['pick', 'list', 'lesson'].forEach(function (s) { $(s).hidden = !(s === id || (id === 'list' && s === 'pick')); }); }

  function renderPick() {
    var who = $('who'); clear(who);
    learners().forEach(function (l) {
      var b = button('pill', l.name, function () { state.learner = l.key; save(); });
      b.setAttribute('aria-pressed', state.learner === l.key ? 'true' : 'false');
      who.appendChild(b);
    });
    var g = $('grades'); clear(g);
    K5.levels.forEach(function (lv) {
      var b = button('pill', (lv.id === 'K' ? 'K' : 'Grade ' + lv.id), function () {
        if (!state.learner) { $('newName').focus(); return; }
        state.grade[state.learner] = lv.id; save();
      });
      b.setAttribute('aria-pressed', state.grade[state.learner] === lv.id ? 'true' : 'false');
      g.appendChild(b);
    });
  }
  function renderList() {
    var lv = level();
    if (!lv || !learner()) { show('pick'); return; }
    show('list');
    $('levelAbout').textContent = lv.name + ' · ' + lv.minutes + ' minutes. Grown-up: ' + lv.grownup;
    var box = $('lessons'); clear(box);
    lv.lessons.forEach(function (ls, i) {
      var b = button('lcard', null, function () { open(ls); });
      var d = doneFor(ls.id);
      b.appendChild(el('b', null, (i + 1) + '. ' + ls.title));
      b.appendChild(el('span', null, ls.goal));
      if (d) {
        var old = (Date.now() - Date.parse(d.at)) / 86400000 >= REVISIT_DAYS;
        b.appendChild(el('span', null, '✓ done' + (old ? ' · try again?' : '')));
      }
      box.appendChild(b);
    });
  }
  function save() { store('k5', state); renderPick(); renderList(); }

  /* ---------- one lesson: read, then steps ---------- */
  function open(ls) {
    cur = { lesson: ls, step: 0, missed: 0 };
    show('lesson');
    $('lTitle').textContent = ls.title;
    $('lGoal').textContent = ls.goal;
    renderPassage(); renderStep();
    var tools = $('speedSlot'); clear(tools);
    var def = SPEEDS[level().id];
    if (def) tools.appendChild(window.ECSpeed.make(
      function () { return ls.read.join(' '); },
      function (on) { $('passage').classList.toggle('veiled', on); },
      def, function (wpm) { cur.oneAt = wpm; }));
    window.scrollTo(0, 0);
  }
  function renderPassage(onTap) {
    var box = $('passage'); clear(box);
    cur.lesson.read.forEach(function (line, i) {
      var b = button('line' + (onTap ? ' tappable' : ''), line, function () { if (onTap) onTap(i, b); else speak(line); });
      box.appendChild(b);
    });
  }
  function renderStep() {
    var ls = cur.lesson, s = ls.steps[cur.step];
    var dots = $('dots'); clear(dots);
    ls.steps.forEach(function (_, i) { dots.appendChild(el('i', i <= cur.step ? 'on' : '')); });
    var box = $('step'); clear(box);
    box.appendChild(el('h2', null, s.q));
    box.appendChild(button('pill', 'Hear it', function () {
      speak(s.q + (s.options ? '. ' + s.options.join('. ') : ''));
    }));
    var say = el('p', 'say'); say.setAttribute('aria-live', 'polite');
    renderPassage(s.t === 'evidence' ? function (i, b) { answer(i === s.answer, b, s, say); } : null);
    var body = el('div'); box.appendChild(body); box.appendChild(say);
    if (s.t === 'choose') renderChoose(s, body, say);
    else if (s.t === 'order') renderOrder(s, body, say);
    else if (s.t === 'write') renderWrite(s, body, say);
    else say.textContent = 'Tap a sentence in the story above.';
  }
  function shuffled(n) {
    var a = [], i, j, t;
    for (i = 0; i < n; i++) a.push(i);
    for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    if (n > 1 && a.every(function (v, k) { return v === k; })) { a.push(a.shift()); }
    return a;
  }
  function answer(ok, btn, s, say) {
    if (cur.solved) return;
    window.ECSpeed.stop();
    if (!ok) {
      cur.missed++;
      btn.classList.add('wrong'); tone([220]);
      say.textContent = 'Not yet. Read it again and try another.';
      return;
    }
    cur.solved = true;
    btn.classList.add('right'); tone([523, 659, 784]);
    say.textContent = 'Yes! ' + s.why;
    $('step').appendChild(button('big', 'Next ▸', next));
  }
  function renderChoose(s, body, say) {
    body.className = 'opts';
    shuffled(s.options.length).forEach(function (i) {
      var b = button('opt', s.options[i], function () { answer(i === s.answer, b, s, say); });
      body.appendChild(b);
    });
  }
  function renderOrder(s, body, say) {
    var built = el('div', 'built' + (s.joined ? ' joined' : '')), pool = el('div', 'row'), picked = [];
    var order = shuffled(s.tiles.length);
    function draw() {
      clear(built); clear(pool);
      picked.forEach(function (i) { built.appendChild(el('span', 'tile', s.tiles[i])); });
      order.forEach(function (i) {
        if (picked.indexOf(i) >= 0) return;
        pool.appendChild(button('tile', s.tiles[i], function () { if (cur.solved) return; picked.push(i); draw(); check(); }));
      });
    }
    function check() {
      if (picked.length < s.tiles.length) return;
      // Compare the words, not the positions, so twin tiles can go either way.
      var ok = picked.every(function (i, k) { return s.tiles[i] === s.tiles[k]; });
      answer(ok, built, s, say);
      if (!ok) say.textContent = 'Not yet. Press Undo and move the pieces.';
    }
    var undo = button('pill', '↶ Undo', function () { if (cur.solved) return; picked.pop(); built.classList.remove('wrong'); say.textContent = ''; draw(); });
    body.appendChild(built); body.appendChild(pool); body.appendChild(el('p')).appendChild(undo);
    draw();
  }
  function renderWrite(s, body, say) {
    var fields = s.boxes.map(function (label) {
      var lab = el('label', 'lab', label), ta = el('textarea');
      ta.rows = s.boxes.length > 2 ? 2 : 4; ta.maxLength = 2000;
      lab.appendChild(ta); body.appendChild(lab);
      return { label: label, ta: ta };
    });
    s.checks.forEach(function (c) {
      var lab = el('label', 'check'), cb = el('input'); cb.type = 'checkbox';
      lab.appendChild(cb); lab.appendChild(document.createTextNode(' ' + c)); body.appendChild(lab);
    });
    var paper = false;
    function finishWith(onPaper) {
      var text = fields.filter(function (f) { return f.ta.value.trim(); })
        .map(function (f) { return f.label + ' ' + f.ta.value.trim(); }).join('\n');
      if (!onPaper && !text) { say.textContent = 'Write something first, or press "I did it on paper".'; return; }
      if (text) keep(s, text);
      paper = onPaper;
      finish(paper);
    }
    body.appendChild(button('big', 'I am done', function () { finishWith(false); }));
    body.appendChild(button('big ghost', 'I did it on paper or out loud', function () { finishWith(true); }));
  }
  function keep(s, text) {
    var me = learner(), list = load('submissions', []);
    list.unshift({ id: 'K' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'drill', ref: 'K5-' + cur.lesson.id,
      prompt: (me.member ? '' : me.name + ' · ') + cur.lesson.title + ': ' + s.q, content: text,
      words: text.trim().split(/\s+/).length, at: new Date().toISOString(), synced: false, dbId: null, member: me.member });
    if (!store('submissions', list.slice(0, 500))) cur.lost = true;
  }
  function next() { cur.solved = false; cur.step++; renderStep(); }
  function finish() {
    var ls = cur.lesson;
    var missed = cur.missed;
    state.done[state.learner] = state.done[state.learner] || {};
    state.done[state.learner][ls.id] = { missed: missed, oneAt: cur.oneAt || 0, at: new Date().toISOString() };
    store('k5', state);
    renderPassage();
    var box = $('step'); clear(box);
    box.appendChild(el('p', 'stars', '✓ Done'));
    box.appendChild(el('h2', null, 'You did it, ' + learner().name + '!'));
    if (cur.lost) box.appendChild(el('p', 'say', 'This device could not keep the writing. Copy it somewhere before leaving.'));
    var g = el('div', 'grown');
    g.appendChild(el('h3', null, 'For your grown-up'));
    g.appendChild(el('p', null, 'This time: ' + (cur.oneAt ? 'one word at a time, ' + cur.oneAt + ' words a minute' : 'read as a page') +
      '; ' + (missed ? missed + (missed === 1 ? ' try' : ' tries') + ' missed.' : 'every answer right first time.')));
    g.appendChild(el('p', null, 'Away from the screen: ' + ls.off));
    g.appendChild(el('p', null, 'Praise: ' + ls.praise));
    g.appendChild(el('p', null, 'Ask: ' + ls.ask));
    var note = el('p', 'say');
    g.appendChild(button('big ghost', 'Copy a coaching question for an AI chat', function () {
      var p = 'I am helping a child in ' + level().name + ' with this goal: ' + ls.goal +
        ' Give me, the grown-up, two short questions to ask the child and one thing to praise. ' +
        'Do not write or rewrite any of the child\'s sentences. Use no names.';
      var done = function () { note.textContent = 'Copied. Paste it into an AI chat you use. It holds no name and none of the child\'s writing.'; };
      if (navigator.clipboard) navigator.clipboard.writeText(p).then(done, function () { note.textContent = p; });
      else note.textContent = p;
    }));
    g.appendChild(note); box.appendChild(g);
    box.appendChild(button('big', 'All lessons', leave));
    cur.solved = false;
  }
  function leave() { window.ECSpeed.stop(); if (window.speechSynthesis) speechSynthesis.cancel(); cur = null; renderList(); }

  function drawer(open) {
    $('drawer').hidden = !open; $('sheetBg').hidden = !open;
    $('gearBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function init() {
    if (!K5) { logError('content', 'lessons did not load'); cfg.showErrors = true; renderErrors(); return; }
    $('addName').addEventListener('click', function () {
      var n = $('newName').value.trim().split(/\s+/)[0] || '';
      if (!n) return;
      if (state.names.indexOf(n) < 0) state.names.push(n);
      var hit = learners().filter(function (l) { return l.name.toLowerCase() === n.toLowerCase(); })[0];
      state.learner = hit.key; $('newName').value = ''; save();
    });
    $('readAll').addEventListener('click', function () { speak(cur.lesson.read.join(' ')); });
    $('leave').addEventListener('click', leave);
    $('gearBtn').addEventListener('click', function () { drawer(true); });
    $('closeDrawer').addEventListener('click', function () { drawer(false); });
    $('sheetBg').addEventListener('click', function () { drawer(false); });
    $('sound').checked = cfg.sound; $('rate').value = String(cfg.rate); $('showErrors').checked = cfg.showErrors;
    $('sound').addEventListener('change', function () { cfg.sound = $('sound').checked; store('k5cfg', cfg); });
    $('rate').addEventListener('change', function () { cfg.rate = Number($('rate').value); store('k5cfg', cfg); });
    $('showErrors').addEventListener('change', function () { cfg.showErrors = $('showErrors').checked; store('k5cfg', cfg); renderErrors(); });
    renderErrors(); renderPick(); renderList();
  }
  init();
})();
