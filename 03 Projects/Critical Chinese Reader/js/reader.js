/* Critical Chinese Reader: draws the article, the word panel and the checks. Text is only ever set as text, never as HTML. */
(function () {
  'use strict';
  var page = document.getElementById('page'), dock = document.getElementById('dock'), pill = document.getElementById('checkPill');
  var wide = window.matchMedia('(min-width: 900px)');
  var A = null, list = [], cur = -1, checks = {};          // the article, its words in order, the selected word, the owner's checks
  var OPENERS = /^[“‘（《「『\s　]+$/;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function join(py) { return py.reduce(function (a, s) { return a + (a && s && s[0] !== s[0].toLowerCase() ? ' ' : '') + s; }, ''); }
  function keyOf(x) { return x.s.id + '|' + x.at + '|' + x.tok.t; }
  function check(x) { var c = checks[keyOf(x)]; return c && c.v !== 'open' ? c : null; }
  function shown(x) {                                       // the owner's correction wins over the draft
    var c = check(x), py = x.tok.py, here = x.tok.here;
    if (c && c.v === 'fix') {
      var sy = (c.py || '').trim().split(/\s+/);
      if (sy.length === x.tok.t.length) py = sy;
      if (c.m) here = c.m;
    }
    return { py: py, here: here };
  }

  function drawWord(x) {
    x.el.textContent = '';
    var py = shown(x).py;
    Array.from(x.tok.t).forEach(function (ch, i) {
      var c = el('span', 'c'); c.append(el('i', '', py[i] || '\u00a0'), el('b', '', ch)); x.el.append(c);
    });
    x.el.classList.toggle('ask', !!x.tok.ask && !check(x));
  }

  function draw(body) {
    A = body; list = []; cur = -1; checks = CCR.store.checks(body.id);
    dock.hidden = true; page.textContent = '';
    document.getElementById('title').textContent = body.title;
    body.paragraphs.forEach(function (p) {
      var row = el('section', 'p' + (p.h ? ' h h' + p.h : '')); row.id = p.id;
      var zh = el('div', 'zh'), en = el('div', 'en'); en.lang = 'en';
      p.sentences.forEach(function (s) {
        var ss = el('span', 's'), at = 0, group = null, opening = false; ss.dataset.s = s.id;
        s.tokens.forEach(function (tok) {
          if (tok.py) {
            if (!opening) { group = el('span', 'g'); ss.append(group); }
            var x = { tok: tok, s: s, p: p, at: at, el: el('span', 'w') };
            x.el.dataset.i = list.length; list.push(x); drawWord(x); group.append(x.el); opening = false;
          } else {                                          // closing marks stay with the word before, opening marks with the word after
            var isOpen = OPENERS.test(tok.t);
            if (isOpen ? !opening : !group) { group = el('span', 'g'); ss.append(group); }
            group.append(el('span', 'z', tok.t));
            opening = isOpen;
          }
          at += tok.t.length;
        });
        zh.append(ss);
        if (s.en) {                                         // wide: a column beside the paragraph; narrow: under its own sentence
          var e = el('span', 'e', s.en), under = el('span', 'e under', s.en); e.dataset.s = under.dataset.s = s.id; under.lang = 'en';
          en.append(e, ' '); zh.append(under);
        }
      });
      row.append(zh, en); page.append(row);
    });
    countChecks();
  }

  function light(sid) {
    page.querySelectorAll('.s.on, .e.on').forEach(function (e) { e.classList.remove('on'); });
    if (sid) page.querySelectorAll('[data-s="' + sid + '"]').forEach(function (e) { e.classList.add('on'); });
  }

  function select(i, scroll) {
    if (list[cur]) list[cur].el.classList.remove('on');
    cur = i;
    if (!list[i]) { dock.hidden = true; light(null); return; }
    var x = list[i]; x.el.classList.add('on'); light(x.s.id); panel(x);
    if (scroll) reveal(x);
  }
  function reveal(x) {
    var r = x.el.getBoundingClientRect(), top = document.getElementById('top').offsetHeight + 12, bottom = innerHeight - (wide.matches ? dock.offsetHeight + 30 : 90);
    if (r.top < top || r.bottom > bottom) scrollBy({ top: r.top - (top + (bottom - top) / 3) });
  }

  function button(text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }

  function panel(x) {
    var v = shown(x), c = check(x);
    dock.textContent = ''; dock.hidden = false; dock.scrollTop = 0;
    dock.className = 'dock ' + (wide.matches ? 'fixed' : 'inline');
    if (wide.matches) document.body.append(dock); else document.getElementById(x.p.id).append(dock);
    var a = el('div'), b = el('div'), nav = el('div', 'dnav');
    var w = el('div', 'dword', x.tok.t); w.lang = 'zh';
    a.append(w, el('div', 'dpy', join(v.py)));
    if (v.here) b.append(el('p', 'dhere', v.here));
    var defs = el('div', '', '…'); b.append(defs);
    CCR.define(x.tok.t, A.words).then(function (parts) {
      defs.textContent = '';
      if (!parts.length) defs.append(el('p', 'hint', 'Not in the dictionary.'));
      parts.forEach(function (p) { p.d.slice(0, 5).forEach(function (d) {
        var line = el('p', 'ddef'); line.append(el('small', '', (parts.length > 1 ? p.w + ' ' : '') + d[0] + '  '), d[1]); defs.append(line);
      }); });
    }).catch(function (e) { defs.textContent = ''; defs.append(el('p', 'hint', 'The dictionary could not be reached.')); CCR.error(e.message); });

    if (x.tok.ask && !c) {
      var ask = el('div', 'dask', x.tok.ask); b.prepend(ask);
      ask.append(document.createElement('br'), button('✓ It is right', 'act good', function () { save(x, { v: 'ok' }); }), button('Fix it', 'act', function () { fix(x, b); }));
    }
    if (!CCR.settings.en && x.s.en) {
      b.append(button('Show this sentence in English', 'act', function () { var e = el('p', 'dsent', x.s.en); this.replaceWith(e); }));
    }
    if (!x.tok.ask || c) {
      if (c) b.append(el('p', 'hint', c.v === 'fix' ? 'Corrected by you.' : 'Checked by you.'));
      b.append(button('Fix pinyin or meaning', 'act', function () { fix(x, b); }));
      if (c) b.append(button('Undo my check', 'act', function () { save(x, { v: 'open' }); }));
    }
    nav.append(button('◀', 'round', function () { if (cur > 0) select(cur - 1, true); }), button('▶', 'round', function () { if (cur < list.length - 1) select(cur + 1, true); }), button('✖', 'round', function () { select(-1); }));
    nav.children[0].setAttribute('aria-label', 'Previous word'); nav.children[1].setAttribute('aria-label', 'Next word'); nav.children[2].setAttribute('aria-label', 'Close');
    dock.append(a, b, nav);
  }

  function fix(x, box) {
    var old = box.querySelector('.dfix'); if (old) { old.querySelector('input').focus(); return; }
    var v = shown(x), f = el('form', 'dfix'), py = el('input'), m = el('input'), msg = el('p', 'hint');
    py.type = m.type = 'text'; py.value = v.py.join(' '); m.value = v.here || ''; py.maxLength = 200; m.maxLength = 400;
    py.setAttribute('aria-label', 'Pinyin, one syllable for each character'); m.setAttribute('aria-label', 'Meaning here'); m.placeholder = 'Meaning here';
    f.append(py, m, msg, Object.assign(button('Save', 'act good', function () {}), { type: 'submit' }));
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (py.value.trim().split(/\s+/).length !== x.tok.t.length) { msg.textContent = 'Write ' + x.tok.t.length + ' syllables with a space between them.'; return; }
      save(x, { v: 'fix', py: py.value.trim(), m: m.value.trim() });
    });
    box.prepend(f); dock.scrollTop = 0; py.focus({ preventScroll: true });
  }
  function save(x, rec) {
    var id = A.id;
    CCR.store.setCheck(id, keyOf(x), rec).catch(function (e) { CCR.error('Your check is kept on this device for now: ' + e.message); });
    checks = CCR.store.checks(id); drawWord(x); panel(x); countChecks();
  }
  function countChecks() {
    var n = list.filter(function (x) { return x.tok.ask && !check(x); }).length;
    pill.hidden = !n || !CCR.settings.marks; pill.textContent = n + ' to check';
  }
  pill.addEventListener('click', function () {
    var left = list.map(function (x, i) { return x.tok.ask && !check(x) ? i : -1; }).filter(function (i) { return i >= 0; });
    var next = left.find(function (i) { return i > cur; });
    if (left.length) select(next === undefined ? left[0] : next, true);
  });

  page.addEventListener('click', function (e) {
    if (e.target.closest('.dock, .vnotes')) return;
    if (String(getSelection())) return;                     // the reader is selecting text to copy
    var w = e.target.closest('.w'), s = e.target.closest('.e');
    if (w) select(+w.dataset.i === cur ? -1 : +w.dataset.i);
    else if (s) { select(-1); light(s.dataset.s); }
  });
  document.addEventListener('keydown', function (e) {
    if (cur < 0 || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight' && cur < list.length - 1) { e.preventDefault(); select(cur + 1, true); }
    if (e.key === 'ArrowLeft' && cur > 0) { e.preventDefault(); select(cur - 1, true); }
    if (e.key === 'Escape') select(-1);
  });
  wide.addEventListener('change', function () { if (list[cur]) panel(list[cur]); });

  /* The place: the paragraph at the top of the screen and how far into it. */
  function place() {
    var top = document.getElementById('top').offsetHeight, rows = page.children;
    for (var i = 0; i < rows.length; i++) { var r = rows[i].getBoundingClientRect(); if (r.bottom > top + 4) return { p: rows[i].id, f: Math.max(0, (top - r.top) / r.height) }; }
    return null;
  }
  function go(pl) {
    var e = pl && document.getElementById(pl.p); if (!e) { scrollTo(0, 0); return; }
    /* Rows off screen have guessed heights until they are drawn, so aim again over the next frames. A touch or a wheel ends it. */
    var left = 12, still = 0, stop = function () { left = 0; }, top = document.getElementById('top');
    ['touchstart', 'wheel', 'pointerdown', 'keydown'].forEach(function (n) { addEventListener(n, stop, { once: true, passive: true }); });
    (function aim() {
      if (!e.isConnected) return;
      var r = e.getBoundingClientRect(), d = r.top + (pl.f || 0) * r.height - top.offsetHeight;
      if (Math.abs(d) > 1) { still = 0; scrollBy(0, d); } else still++;
      if (--left > 0 && still < 3) requestAnimationFrame(aim);
    })();
  }
  CCR.keepPlace = function (fn) { var pl = A && scrollY > 0 ? place() : null; fn(); if (pl) go(pl); countChecks(); if (list[cur]) panel(list[cur]); };
  var timer; addEventListener('scroll', function () { clearTimeout(timer); timer = setTimeout(function () { if (A) CCR.local.set('ccr.place.' + A.id, place()); }, 250); }, { passive: true });

  CCR.reader = {
    show: function (body) {
      draw(body); CCR.voice.show(body.id); go(CCR.local.get('ccr.place.' + body.id, null));
      CCR.store.syncChecks(body.id).then(function () { if (A !== body) return; checks = CCR.store.checks(body.id); list.forEach(function (x) { if (checks[keyOf(x)]) drawWord(x); }); countChecks(); })
        .catch(function (e) { CCR.error('Checks not synced: ' + e.message); });
    },
    article: function () { return A; },
    where: function () { var x = list[cur], pl = place(); return { article: A && A.id, paragraph: x ? x.s.id : pl && pl.p, word: x ? x.tok.t : '', mode: CCR.settings.mode }; },
    /* What a note lands on: a word, a sentence or a paragraph, with the writer's words kept as a quote. */
    spot: function (e) {
      if (!A) return null;
      var w = e ? e.closest('.w') : list[cur] && list[cur].el, s = e && e.closest('[data-s]'), p = e && e.closest('.p');
      if (w) { var x = list[+w.dataset.i]; return { article: A.id, p: x.p.id, s: x.s.id, i: x.at, quote: x.tok.t }; }
      if (s) return { article: A.id, p: s.dataset.s.split('s')[0], s: s.dataset.s, i: -1, quote: A.paragraphs.flatMap(function (q) { return q.sentences; }).find(function (q) { return q.id === s.dataset.s; }).zh };
      if (p) return { article: A.id, p: p.id, s: '', i: -1, quote: A.paragraphs.find(function (q) { return q.id === p.id; }).sentences[0].zh };
      return null;
    },
    wordAt: function (sid, at) { var x = list.find(function (y) { return y.s.id === sid && y.at === at; }); return x ? x.el : null; },
    select: select, words: function () { return list.length; }
  };
})();
