/* FP.calview: the Calendar screen. A month grid with dots for due dates and events, filters for
   whose items (Mine or All family) and what kind (Events, Due dates, All items), and a day list.
   Plain ES5, no libraries. Built with DOM calls, never innerHTML.
   Reading: an event runs from its start date to its end date (or one day). A due date is one day.
   Only open and handed-over (pending) items are shown; completed and abandoned ones are not. */
(function () {
  var FP = window.FP = window.FP || {};
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var st = { month: null, selected: null };

  function $pad(n) { return n < 10 ? '0' + n : '' + n; }
  function keyOf(d) { return d.getFullYear() + '-' + $pad(d.getMonth() + 1) + '-' + $pad(d.getDate()); }
  function todayKey() { return keyOf(new Date()); }
  function shortDay(key) {
    var p = key.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return WD[(d.getDay() + 6) % 7] + ' ' + d.getDate() + ' ' + MONS[d.getMonth()];
  }
  function rangeText(a, b) {
    if (a === b) { return shortDay(a); }
    return shortDay(a) + ' \u2013 ' + shortDay(b);
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined && text !== null) { n.textContent = text; }
    return n;
  }
  function btn(label, cls, fn, aria) {
    var b = el('button', cls || 'btn-quiet', label);
    b.type = 'button';
    if (aria) { b.setAttribute('aria-label', aria); }
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(e); });
    return b;
  }
  function lsGet(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  function filters() {
    var scope = lsGet('fp.cal.scope', 'mine') === 'all' ? 'all' : 'mine';
    var k = lsGet('fp.cal.kind', 'items');
    var kind = (k === 'events' || k === 'due') ? k : 'items';
    return { scope: scope, kind: kind };
  }

  /* One entry per task per date range. */
  function entries(S) {
    var f = filters(), me = S.me(), out = [];
    S.tasks().forEach(function (t) {
      if (t.status !== 'open' && t.status !== 'pending') { return; }
      if (f.scope === 'mine' && t.owner !== me) { return; }
      if ((f.kind === 'events' || f.kind === 'items') && (t.startDate || t.endDate)) {
        var a = t.startDate || t.endDate;
        var b = t.endDate && t.endDate >= a ? t.endDate : a;
        out.push({ task: t, type: 'ev', from: a, to: b });
      }
      if ((f.kind === 'due' || f.kind === 'items') && t.dueDate) {
        out.push({ task: t, type: 'due', from: t.dueDate, to: t.dueDate });
      }
    });
    return out;
  }

  function onDay(list, key) {
    return list.filter(function (e) { return e.from <= key && key <= e.to; });
  }

  function setFilter(name, value) { lsSet(name, value); render_(); }

  function segment(labels, current, onPick, label) {
    var wrap = el('div', 'tabs');
    wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', label);
    labels.forEach(function (pair) {
      var b = btn(pair[1], '', function () { onPick(pair[0]); });
      b.setAttribute('aria-pressed', pair[0] === current ? 'true' : 'false');
      wrap.appendChild(b);
    });
    return wrap;
  }

  function render(main) {
    var S = window.FP.store;
    if (!st.month) { var now = new Date(); st.month = { y: now.getFullYear(), m: now.getMonth() }; }
    if (!st.selected) { st.selected = todayKey(); }
    var f = filters();
    var list = entries(S);
    var s = el('div', 'screen cal-screen');

    s.appendChild(segment([['mine', 'Mine'], ['all', 'All family']], f.scope,
      function (v) { setFilter('fp.cal.scope', v); }, 'Whose items'));
    s.appendChild(segment([['events', 'Events'], ['due', 'Due dates'], ['items', 'All items']], f.kind,
      function (v) { setFilter('fp.cal.kind', v); }, 'What to show'));

    var bar = el('div', 'row between cal-bar');
    bar.appendChild(btn('\u2039', 'btn-quiet icon', function () { shiftMonth(-1); }, 'Previous month'));
    bar.appendChild(el('h2', 'cal-title', MON[st.month.m] + ' ' + st.month.y));
    bar.appendChild(btn('\u203A', 'btn-quiet icon', function () { shiftMonth(1); }, 'Next month'));
    bar.appendChild(btn('Today', 'btn-quiet small', function () {
      var now = new Date(); st.month = { y: now.getFullYear(), m: now.getMonth() }; st.selected = todayKey(); FP.app.render();
    }));
    s.appendChild(bar);

    var grid = el('div', 'cal-grid');
    WD.forEach(function (w) { grid.appendChild(el('div', 'cal-wd', w)); });
    var first = new Date(st.month.y, st.month.m, 1);
    var start = new Date(st.month.y, st.month.m, 1 - ((first.getDay() + 6) % 7));
    var today = todayKey();
    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var key = keyOf(d);
      var items = onDay(list, key);
      var cell = el('button', 'cal-cell');
      cell.type = 'button';
      if (d.getMonth() !== st.month.m) { cell.classList.add('out'); }
      if (key === today) { cell.classList.add('today'); }
      if (key === st.selected) { cell.classList.add('sel'); }
      cell.setAttribute('aria-label', shortDay(key) + (items.length ? ', ' + items.length + ' item' + (items.length === 1 ? '' : 's') : ''));
      cell.appendChild(el('span', 'cal-num', String(d.getDate())));
      var dots = el('span', 'cal-dots');
      var shown = 0, hasDue = false, hasEv = false;
      items.forEach(function (e) { if (e.type === 'due') { hasDue = true; } else { hasEv = true; } });
      if (hasEv) { dots.appendChild(el('span', 'dot ev')); shown++; }
      if (hasDue) { dots.appendChild(el('span', 'dot due')); shown++; }
      if (items.length > shown) { dots.appendChild(el('span', 'cal-more', '+' + (items.length - shown))); }
      cell.appendChild(dots);
      (function (k) { cell.addEventListener('click', function () { st.selected = k; FP.app.render(); }); }(key));
      grid.appendChild(cell);
    }
    s.appendChild(grid);

    s.appendChild(el('div', 'muted cal-legend',
      'Dots: \u25CF orange = due date, \u25CF green = event (start to end). Tap a day for its items. Tap an item to open it.'));

    var dayItems = onDay(list, st.selected);
    s.appendChild(el('h3', 'col-head', shortDay(st.selected)));
    if (!dayItems.length) {
      s.appendChild(el('p', 'muted pad', 'Nothing on this day.'));
    } else {
      var ul = el('ul', 'cards');
      dayItems.sort(function (a, b) { return a.type === b.type ? (a.task.title < b.task.title ? -1 : 1) : (a.type === 'ev' ? -1 : 1); });
      dayItems.forEach(function (e) {
        var li = el('li');
        var b = el('button', 'cal-item ' + e.type);
        b.type = 'button';
        b.appendChild(el('b', null, e.task.title));
        var meta = (e.type === 'due' ? 'Due ' + shortDay(e.from) : 'Event ' + rangeText(e.from, e.to));
        meta += ' \u00B7 ' + (e.task.owner === S.me() ? 'Mine' : e.task.owner);
        b.appendChild(el('span', 'muted', meta));
        b.addEventListener('click', function () { if (FP.detail && FP.detail.open) { FP.detail.open(e.task.id); } });
        li.appendChild(b);
        ul.appendChild(li);
      });
      s.appendChild(ul);
    }

    main.appendChild(s);
  }

  function shiftMonth(n) {
    var d = new Date(st.month.y, st.month.m + n, 1);
    st.month = { y: d.getFullYear(), m: d.getMonth() };
    st.selected = keyOf(new Date(st.month.y, st.month.m, 1));
    FP.app.render();
  }

  function render_() { if (FP.app && FP.app.render) { FP.app.render(); } }

  FP.calview = { render: render, resetToToday: function () { st.month = null; st.selected = null; } };
}());
