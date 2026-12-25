/* FP.app: shell, router, Top of mind, Lists, Done, settings drawer. Plain ES5. */
(function () {
  var FP = window.FP = window.FP || {};
  var S = null;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var state = { screen: 'top', listId: null, tab: 'mine', ready: false };
  var errors = [];
  var lastSig = '';
  var renderTimer = null, toastTimer = null;
  var shoppingEl = null, shoppingDone = false;

  function $(id) { return document.getElementById(id); }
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
    if (fn) { b.addEventListener('click', function (e) { e.stopPropagation(); fn(e); }); }
    return b;
  }
  function clear(n) { while (n.firstChild) { n.removeChild(n.firstChild); } }
  function bool(v) { return v === true || v === 'true' || v === 1 || v === '1'; }
  function lsGet(k, d) { try { var v = window.localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  /* dates */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = String(s).slice(0, 10).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today() { return ymd(new Date()); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return ymd(d); }
  function fmtDate(s) { var d = parseYmd(s); return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; }
  function fmtStamp(iso) {
    if (!iso) { return ''; }
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ''; }
    return d.getDate() + ' ' + MON[d.getMonth()];
  }
  function diffDays(s) { return Math.round((parseYmd(s).getTime() - parseYmd(today()).getTime()) / 86400000); }
  function windowDays() { var n = parseInt(S.setting('dueWindowDays'), 10); return isNaN(n) ? 3 : n; }

  /* errors */
  function pushError(where, e) {
    var msg = (e && e.message) ? e.message : String(e || 'Error');
    errors.push((where || (e && e.where) || 'app') + ': ' + msg);
    if (errors.length > 30) { errors.shift(); }
    renderErrors();
  }
  function renderErrors() {
    var p = $('errors');
    var on = S && bool(S.setting('showErrors'));
    if (!on) { p.hidden = true; return; }
    clear(p);
    if (!errors.length) { p.appendChild(el('div', 'muted', 'No errors.')); }
    for (var i = errors.length - 1; i >= 0; i--) { p.appendChild(el('div', null, errors[i])); }
    p.hidden = false;
  }
  function run(p, where) {
    if (p && typeof p.then === 'function') {
      p.then(null, function (e) { pushError(where, e); toast('Could not save'); });
    }
    return p;
  }

  /* toast */
  function toast(text, actionLabel, fn) {
    var t = $('toast');
    clear(t);
    t.appendChild(el('span', null, text));
    if (actionLabel) {
      t.appendChild(btn(actionLabel, '', function () { hideToast(); fn(); }));
    }
    t.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, 6000);
  }
  function hideToast() { $('toast').hidden = true; }

  /* sheets (app's own: #appsheet; FP.detail owns #sheet) */
  function closeSheet() { $('appsheet').textContent = ''; }
  function openSheet(title, build) {
    var host = $('appsheet');
    host.textContent = '';
    var sh = el('div', 'sheet');
    sh.setAttribute('role', 'dialog');
    sh.setAttribute('aria-modal', 'true');
    var head = el('div', 'sheet-head');
    head.appendChild(el('h2', null, title));
    head.appendChild(btn('\u2715', 'btn-quiet icon', closeSheet, 'Close'));
    sh.appendChild(head);
    var body = el('div', 'stack');
    sh.appendChild(body);
    host.appendChild(sh);
    host.onclick = function (e) { if (e.target === host) { closeSheet(); } };
    build(body);
    var f = sh.querySelector('input, select');
    if (f && f.type !== 'date') { try { f.focus(); } catch (e) { /* ignore */ } }
  }

  /* ---------- actions ---------- */
  function otherName(owner) { return owner === S.me() ? S.partner() : S.me(); }

  function handOver(t) {
    var prev = { owner: t.owner, status: t.status, handoffFrom: t.handoffFrom || null, handoffAt: t.handoffAt || null };
    var p = S.handOver(t.id);
    run(p, 'handOver');
    if (p && p.then) {
      p.then(function (nt) {
        var to = (nt && nt.owner) || S.partner();
        toast('Sent to ' + to + '.', 'Undo', function () {
          var keys = [], i, all = S.ordered(prev.owner), low = 0;
          for (i = 0; i < all.length; i++) { if (all[i].id !== t.id) { keys.push(all[i].sortKey); } }
          for (i = 0; i < keys.length; i++) { if (keys[i] < low) { low = keys[i]; } }
          run(S.updateTask(t.id, { owner: prev.owner, status: prev.status === 'pending' ? 'pending' : 'open',
            handoffFrom: prev.handoffFrom, handoffAt: prev.handoffAt, sortKey: low - 1 }), 'undo');
        });
      });
    }
    scheduleRender();
  }

  function accept(t) { run(S.accept(t.id), 'accept'); scheduleRender(); }

  function sendBackSheet(t) {
    openSheet('Send back', function (body) {
      var f = el('label', 'field'); f.appendChild(el('span', null, 'Short note'));
      var inp = el('input'); inp.type = 'text'; inp.maxLength = 200; inp.placeholder = 'Why?';
      f.appendChild(inp); body.appendChild(f);
      var r = el('div', 'row');
      r.appendChild(btn('Send back', 'btn', function () { run(S.sendBack(t.id, inp.value.trim()), 'sendBack'); closeSheet(); scheduleRender(); }));
      r.appendChild(btn('Cancel', 'btn-quiet', closeSheet));
      body.appendChild(r);
    });
  }

  function reasonSheet(t, kind) {
    openSheet(kind === 'complete' ? 'Completed' : 'Abandoned', function (body) {
      body.appendChild(el('div', 'muted', t.title));
      var f = el('label', 'field'); f.appendChild(el('span', null, 'Reason (optional)'));
      var inp = el('input'); inp.type = 'text'; inp.maxLength = 200;
      f.appendChild(inp); body.appendChild(f);
      var r = el('div', 'row');
      r.appendChild(btn('Confirm', 'btn', function () {
        var why = inp.value.trim();
        run(kind === 'complete' ? S.complete(t.id, why) : S.abandon(t.id, why), kind);
        closeSheet(); scheduleRender();
      }));
      r.appendChild(btn('Back', 'btn-quiet', function () { optionsSheet(t); }));
      body.appendChild(r);
    });
  }

  function snoozeSheet(t) {
    openSheet('Snooze until', function (body) {
      var f = el('label', 'field'); f.appendChild(el('span', null, 'Date'));
      var inp = el('input'); inp.type = 'date'; inp.min = addDays(1); inp.value = addDays(1);
      f.appendChild(inp); body.appendChild(f);
      var r = el('div', 'row');
      r.appendChild(btn('Snooze', 'btn', function () {
        if (!inp.value) { return; }
        run(S.snooze(t.id, inp.value), 'snooze'); closeSheet(); scheduleRender();
      }));
      r.appendChild(btn('Back', 'btn-quiet', function () { optionsSheet(t); }));
      body.appendChild(r);
    });
  }

  function moveSheet(t) {
    openSheet('Move to list', function (body) {
      var ls = S.lists();
      function item(label, id) {
        var b = btn(label + (t.listId === id ? '  \u2713' : ''), 'btn-quiet', function () {
          run(S.moveToList(t.id, id), 'move'); closeSheet(); scheduleRender();
        });
        body.appendChild(b);
      }
      for (var i = 0; i < ls.length; i++) { item((ls[i].emoji || '') + ' ' + ls[i].name, ls[i].id); }
      item('No list', null);
      body.appendChild(btn('Back', 'btn-quiet', function () { optionsSheet(t); }));
    });
  }

  function deleteSheet(t) {
    openSheet('Delete for good?', function (body) {
      body.appendChild(el('div', null, '\u201C' + t.title + '\u201D will be gone for both of you. This cannot be undone.'));
      var r = el('div', 'row');
      r.appendChild(btn('Delete for good', 'btn-danger', function () { run(S.remove(t.id), 'remove'); closeSheet(); scheduleRender(); }));
      r.appendChild(btn('Keep it', 'btn-quiet', closeSheet));
      body.appendChild(r);
    });
  }

  function optionsSheet(t) {
    openSheet(t.title, function (body) {
      body.appendChild(btn('\u2713  Completed', 'btn-quiet', function () { reasonSheet(t, 'complete'); }));
      body.appendChild(btn('\u2715  Abandoned', 'btn-quiet', function () { reasonSheet(t, 'abandon'); }));
      body.appendChild(btn('\uD83D\uDCC5  Add to calendar', 'btn-quiet', function () {
        var ls = S.lists(), listName = null, i;
        for (i = 0; i < ls.length; i++) { if (ls[i].id === t.listId) { listName = ls[i].name; } }
        if (!FP.calendar || !FP.calendar.icsFor(t, listName)) {
          toast('Give it a date first, then add it to the calendar.');
          return;
        }
        FP.calendar.download(t, listName);
      }));
      body.appendChild(btn('\u263E  Snooze until a date', 'btn-quiet', function () { snoozeSheet(t); }));
      body.appendChild(btn('\u2192  Move to another list', 'btn-quiet', function () { moveSheet(t); }));
      body.appendChild(btn('Delete for good', 'btn-danger', function () { deleteSheet(t); }));
    });
  }

  /* Quick add: one text box, like a text message. "pack lunch" then "tomorrow" on the next line. */
  function quickSheet(listId) {
    openSheet('New task', function (body) {
      var box = el('textarea', 'sms-input');
      box.rows = 3;
      box.placeholder = 'pack lunch\ntomorrow';
      box.setAttribute('aria-label', 'Task, then a date on the next line');
      body.appendChild(box);
      var prev = el('div', 'muted sms-preview');
      prev.setAttribute('aria-live', 'polite');
      body.appendChild(prev);
      var err = el('div', 'muted');
      err.setAttribute('role', 'alert');
      body.appendChild(err);
      function parsed() {
        var p = FP.quickAdd.parse(box.value, new Date());
        if (!p.ok) { prev.textContent = 'Type what to do first.'; return p; }
        prev.textContent = p.title + (p.dueDate ? '  \u00B7  due ' + p.dueDate : '  \u00B7  no date') + (p.priority ? '  \u00B7  priority ' + p.priority : '');
        return p;
      }
      box.addEventListener('input', parsed);
      parsed();
      var r = el('div', 'row');
      r.appendChild(btn('Add', 'btn', function () {
        var p = parsed();
        if (!p.ok) { return; }
        S.addTask({ title: p.title, dueDate: p.dueDate, priority: p.priority, notes: p.notes, listId: listId || null })
          .then(function () { closeSheet(); scheduleRender(); }, function (e) {
            err.textContent = e && e.message ? e.message : 'Could not add the task.';
          });
      }));
      r.appendChild(btn('More options', 'btn-quiet', function () { closeSheet(); FP.detail.openNew(listId); }));
      body.appendChild(r);
    });
  }

  function openDetail(id) { if (FP.detail && FP.detail.open) { FP.detail.open(id); } }

  /* ---------- cards ---------- */
  function buildCard(t, canReorder) {
    var li = el('li', 'item');
    li.setAttribute('data-id', t.id);
    var pendingMine = t.status === 'pending' && t.owner === S.me();
    var card = el('div', 'card' + (t.status === 'pending' ? ' pending' : ''));
    card.tabIndex = 0;
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', t.title);

    var h = btn('\u2630', 'handle', null, 'Drag to reorder');
    h.addEventListener('click', function (e) { e.stopPropagation(); });
    card.appendChild(h);

    var body = el('div', 'card-body');
    body.appendChild(el('div', 'card-title', t.title));
    var meta = el('div', 'card-meta');
    var list = null, ls = S.lists(), i;
    for (i = 0; i < ls.length; i++) { if (ls[i].id === t.listId) { list = ls[i]; } }
    if (list) { meta.appendChild(el('span', 'chip', (list.emoji ? list.emoji + ' ' : '') + list.name)); }
    if (t.dueDate) {
      var diff = diffDays(t.dueDate);
      var lab = diff < 0 ? 'Overdue ' + fmtDate(t.dueDate) : diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : fmtDate(t.dueDate);
      meta.appendChild(el('span', 'due' + (diff < 0 ? ' overdue' : diff <= windowDays() ? ' soon' : ''), lab));
    }
    if (t.priority) {
      var pri = el('span', 'chip pri', 'Priority ' + t.priority);
      pri.title = 'Priority runs 1 to 5, 5 is highest';
      meta.appendChild(pri);
    }
    if (t.status === 'pending' && t.handoffFrom) { meta.appendChild(el('span', 'from', 'from ' + t.handoffFrom)); }
    body.appendChild(meta);
    if (pendingMine) {
      var acts = el('div', 'card-actions');
      acts.appendChild(btn('Accept', 'btn small', function () { accept(t); }));
      acts.appendChild(btn('Send back', 'btn-quiet small', function () { sendBackSheet(t); }));
      body.appendChild(acts);
    }
    card.appendChild(body);

    var bs = el('div', 'card-btns');
    bs.appendChild(btn('\u21C4', '', function () { handOver(t); }, 'Hand over'));
    bs.appendChild(btn('\u22EF', '', function () { optionsSheet(t); }, 'Options'));
    card.appendChild(bs);

    card.addEventListener('keydown', function (e) {
      if (e.target === card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDetail(t.id); }
    });
    li.appendChild(card);
    var rv = el('div', 'swipe-reveal');
    rv.setAttribute('aria-hidden', 'true');
    rv.appendChild(el('span', 'rv rv-right', '\u22EF Options'));
    rv.appendChild(el('span', 'rv rv-left', '\u21C4 Hand over'));
    li.insertBefore(rv, card);
    if (FP.gestures) {
      FP.gestures.attach(card, {
        onLeft: function () { handOver(t); },
        onRight: function () { optionsSheet(t); },
        onTap: function () { openDetail(t.id); }
      });
    }
    return li;
  }

  function reorder(owner, visibleIds) {
    var full = S.ordered(owner), ids = [], i, k = 0, vis = {};
    for (i = 0; i < visibleIds.length; i++) { vis[visibleIds[i]] = true; }
    for (i = 0; i < full.length; i++) {
      if (vis[full[i].id]) { ids.push(visibleIds[k++]); } else { ids.push(full[i].id); }
    }
    run(S.reorder(owner, ids), 'reorder');
    scheduleRender();
  }

  function tasksFor(owner, listId, limit) {
    var arr;
    if (listId === 'none') {
      arr = S.ordered(owner).filter(function (t) { return !t.listId; });
    } else if (listId) {
      arr = S.ordered(owner, listId);
    } else {
      arr = S.ordered(owner);
    }
    return { all: arr, shown: limit ? arr.slice(0, 5) : arr };
  }

  function buildColumn(owner, label, isMine, listId, limit) {
    var col = el('section', 'col ' + (isMine ? 'mine-col' : 'partner-col'));
    if ((state.tab === 'mine') !== isMine) { col.className += ' hide-phone'; }
    var r = tasksFor(owner, listId, limit);
    var head = el('div', 'col-head');
    head.appendChild(el('h3', null, label));
    head.appendChild(el('span', 'muted', String(r.all.length)));
    col.appendChild(head);
    var ul = el('ul', 'cards');
    for (var i = 0; i < r.shown.length; i++) { ul.appendChild(buildCard(r.shown[i])); }
    col.appendChild(ul);
    if (!r.shown.length) { col.appendChild(el('p', 'muted pad center', 'Nothing here.')); }
    if (r.all.length > r.shown.length) {
      col.appendChild(el('p', 'muted more-note', (r.all.length - r.shown.length) + ' more. Turn on \u201CShow full lists\u201D in \u2699\uFE0F.'));
    }
    // Your own list can always be reordered. The partner's list only if "Reorder partner's list" is on in the settings (default off).
    if (!isMine && !bool(S.setting('reorderPartner'))) { ul.className += ' locked'; }
    if (FP.gestures && (isMine || bool(S.setting('reorderPartner')))) { FP.gestures.sortable(ul, { handleSelector: '.handle', onReorder: function (ids) { reorder(owner, ids); } }); }
    if (isMine && FP.detail && FP.detail.openNew) {
      col.appendChild(btn('\uFF0B Add task', 'add-btn', function () { quickSheet(listId && listId !== 'none' ? listId : undefined); }));
    }
    return col;
  }

  function buildCols(parent, listId, limit) {
    var me = S.me(), partner = S.partner() || 'Partner';
    var tabs = el('div', 'tabs');
    var t1 = btn('Mine', '', function () { state.tab = 'mine'; lsSet('fp.tab', 'mine'); render(); });
    var t2 = btn(partner, '', function () { state.tab = 'partner'; lsSet('fp.tab', 'partner'); render(); });
    t1.setAttribute('aria-pressed', state.tab === 'mine' ? 'true' : 'false');
    t2.setAttribute('aria-pressed', state.tab === 'partner' ? 'true' : 'false');
    tabs.appendChild(t1); tabs.appendChild(t2);
    parent.appendChild(tabs);
    var cols = el('div', 'cols');
    cols.appendChild(buildColumn(S.partner(), partner, false, listId, limit));
    cols.appendChild(buildColumn(me, 'Me (' + me + ')', true, listId, limit));
    parent.appendChild(cols);
  }

  /* ---------- screens ---------- */
  function renderTop(main) {
    var s = el('div', 'screen cols-screen');
    buildCols(s, null, !bool(S.setting('showAll')));
    main.appendChild(s);
  }

  /* List editor: new, rename, emoji, delete. Tasks in a deleted list move to "No list". */
  function listSheet(id) {
    var l = null, ls = S.lists(), i;
    for (i = 0; i < ls.length; i++) { if (ls[i].id === id) { l = ls[i]; } }
    openSheet(l ? 'Edit list' : 'New list', function (body) {
      var nameF = el('label', 'field');
      nameF.appendChild(el('span', null, 'Name'));
      var nameIn = el('input');
      nameIn.type = 'text'; nameIn.maxLength = 40; nameIn.value = l ? l.name : '';
      nameF.appendChild(nameIn);
      body.appendChild(nameF);
      var emF = el('label', 'field');
      emF.appendChild(el('span', null, 'Emoji (optional)'));
      var emIn = el('input');
      emIn.type = 'text'; emIn.maxLength = 4; emIn.value = l && l.emoji ? l.emoji : '';
      emF.appendChild(emIn);
      body.appendChild(emF);
      var err = el('div', 'muted');
      err.setAttribute('role', 'alert');
      body.appendChild(err);
      var r = el('div', 'row');
      r.appendChild(btn('Save', 'btn', function () {
        var p = l ? S.updateList(l.id, { name: nameIn.value, emoji: emIn.value })
          : S.addList(nameIn.value, emIn.value.trim() || null);
        p.then(function () { closeSheet(); scheduleRender(); }, function (e) {
          err.textContent = e && e.message ? e.message : 'Could not save.';
        });
      }));
      r.appendChild(btn('Cancel', 'btn-quiet', closeSheet));
      body.appendChild(r);
      if (l) { body.appendChild(btn('Delete list', 'btn-danger', function () { listDeleteSheet(l); })); }
    });
  }
  function listDeleteSheet(l) {
    openSheet('Delete list?', function (body) {
      body.appendChild(el('div', null, '\u201C' + l.name + '\u201D will be removed for both of you. Its tasks move to No list.'));
      var r = el('div', 'row');
      r.appendChild(btn('Delete list', 'btn-danger', function () {
        run(S.removeList(l.id), 'removeList');
        if (state.listId === l.id) { state.listId = null; }
        closeSheet(); scheduleRender();
      }));
      r.appendChild(btn('Keep it', 'btn-quiet', closeSheet));
      body.appendChild(r);
    });
  }

  function renderLists(main) {
    var s, i;
    if (state.listId === 'shopping') {
      s = el('div', 'screen');
      var bar = el('div', 'subbar');
      bar.appendChild(btn('\u2039 Lists', 'btn-quiet', function () { state.listId = null; render(); }));
      bar.appendChild(el('h2', null, 'Shopping'));
      s.appendChild(bar);
      if (!shoppingEl) { shoppingEl = el('div', 'shopping'); }
      s.appendChild(shoppingEl);
      main.appendChild(s);
      if (!shoppingDone && FP.shopping && FP.shopping.render) { shoppingDone = true; FP.shopping.render(shoppingEl); }
      return;
    }
    if (state.listId) {
      var name = 'Other', ls0 = S.lists();
      for (i = 0; i < ls0.length; i++) { if (ls0[i].id === state.listId) { name = (ls0[i].emoji ? ls0[i].emoji + ' ' : '') + ls0[i].name; } }
      s = el('div', 'screen cols-screen');
      var sb = el('div', 'subbar');
      sb.appendChild(btn('\u2039 Lists', 'btn-quiet', function () { state.listId = null; render(); }));
      sb.appendChild(el('h2', null, name));
      if (state.listId !== 'none') { sb.appendChild(btn('Edit', 'btn-quiet small', function () { listSheet(state.listId); }, 'Edit list')); }
      s.appendChild(sb);
      buildCols(s, state.listId, false);
      main.appendChild(s);
      return;
    }
    s = el('div', 'screen');
    var counts = S.counts() || {}, grid = el('div', 'grid'), ls = S.lists();
    function tile(emoji, nm, count, fn) {
      var b = el('button', 'tile'); b.type = 'button';
      b.appendChild(el('span', 'emoji', emoji));
      var w = el('span');
      w.appendChild(el('span', 'name', nm));
      if (count !== null) { w.appendChild(el('br')); w.appendChild(el('span', 'count', count + (count === 1 ? ' task' : ' tasks'))); }
      b.appendChild(w);
      b.addEventListener('click', fn);
      grid.appendChild(b);
    }
    for (i = 0; i < ls.length; i++) {
      (function (l) { tile(l.emoji || '\u2022', l.name, counts[l.id] || 0, function () { state.listId = l.id; render(); }); }(ls[i]));
    }
    tile('\u2795', 'New list', null, function () { listSheet(null); });
    if (counts.none) { tile('\u2022', 'No list', counts.none, function () { state.listId = 'none'; render(); }); }
    if (FP.shopping && FP.shopping.render) { tile('\uD83D\uDED2', 'Shopping', null, function () { state.listId = 'shopping'; render(); }); }
    s.appendChild(grid);
    main.appendChild(s);
  }

  function doneRow(t, snoozed) {
    var row = el('div', 'done-row');
    row.tabIndex = 0;
    var tx = el('div', 't');
    tx.appendChild(el('b', null, t.title));
    var line = snoozed ? 'Snoozed until ' + fmtDate(t.snoozedUntil) + ' \u00B7 ' + t.owner
      : (t.status === 'abandoned' ? 'Abandoned' : 'Completed') + ' ' + fmtStamp(t.closedAt) + ' \u00B7 ' + t.owner;
    tx.appendChild(el('div', null, line));
    if (!snoozed && t.closedReason) { tx.appendChild(el('div', null, '\u201C' + t.closedReason + '\u201D')); }
    row.appendChild(tx);
    row.appendChild(btn(snoozed ? 'Wake' : 'Reopen', 'btn-quiet small', function () {
      run(snoozed ? S.updateTask(t.id, { snoozedUntil: null }) : S.reopen(t.id), 'reopen'); scheduleRender();
    }));
    row.addEventListener('click', function () { openDetail(t.id); });
    row.addEventListener('keydown', function (e) { if (e.target === row && e.key === 'Enter') { openDetail(t.id); } });
    return row;
  }

  function renderDone(main) {
    var s = el('div', 'screen'), w = el('div', 'done-wrap'), d = S.done(), sn = S.snoozed(), i;
    if (!d.length && !sn.length) { w.appendChild(el('p', 'muted center pad', 'Nothing finished yet.')); }
    for (i = 0; i < d.length; i++) { w.appendChild(doneRow(d[i], false)); }
    if (sn.length) {
      w.appendChild(el('div', 'group-title', 'Snoozed'));
      for (i = 0; i < sn.length; i++) { w.appendChild(doneRow(sn[i], true)); }
    }
    s.appendChild(w); main.appendChild(s);
  }

  function renderPicker(main) {
    var s = el('div', 'screen'), w = el('div', 'stack pad');
    w.style.maxWidth = '420px'; w.style.margin = '24px auto';
    w.appendChild(el('h2', null, 'Who are you?'));
    var ms = S.members();
    for (var i = 0; i < ms.length; i++) {
      (function (m) {
        w.appendChild(btn(m.name, 'btn-quiet', function () {
          S.setMe(m.name);
          if (S.partner() === m.name || !S.partner()) {
            for (var j = 0; j < ms.length; j++) { if (ms[j].name !== m.name) { S.setPartner(ms[j].name); break; } }
          }
          render();
        }));
      }(ms[i]));
    }
    if (!ms.length) { w.appendChild(el('p', 'muted', 'No family members found yet.')); }
    s.appendChild(w); main.appendChild(s);
  }

  /* ---------- render ---------- */
  function updateChrome() {
    var b = $('badge'), n = 0;
    try { n = S.badge().total || 0; } catch (e) { n = 0; }
    b.hidden = !n; b.textContent = n ? String(n) : '';
    b.setAttribute('aria-label', n + ' new');
    var pill = $('modepill'), m = S.mode();
    pill.hidden = m === 'live';
    pill.textContent = m === 'offline' ? 'offline' : 'this device only';
    var bs = $('nav').querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) {
      if (bs[i].getAttribute('data-screen') === state.screen) { bs[i].setAttribute('aria-current', 'page'); } else { bs[i].removeAttribute('aria-current'); }
    }
    renderErrors();
  }

  function render() {
    if (!S) { return; }
    updateChrome();
    var main = $('main');
    var keep = { top: 0, cols: [] };
    var prev = main.querySelector('.screen');
    if (prev) {
      keep.top = prev.scrollTop;
      var cs = prev.querySelectorAll('.col');
      for (var i = 0; i < cs.length; i++) { keep.cols.push(cs[i].scrollTop); }
    }
    if (shoppingEl && shoppingEl.parentNode) { shoppingEl.parentNode.removeChild(shoppingEl); }
    clear(main);
    lastSig = signature();
    if (!S.me()) {
      if (!state.ready) { main.appendChild(el('p', 'muted center pad', 'Loading\u2026')); } else { renderPicker(main); }
      return;
    }
    if (state.screen === 'lists') { renderLists(main); }
    else if (state.screen === 'done') { renderDone(main); }
    else if (state.screen === 'calendar') { FP.calview.render(main); }
    else { renderTop(main); }
    var sc = main.querySelector('.screen');
    if (sc) {
      sc.scrollTop = keep.top;
      var nc = sc.querySelectorAll('.col');
      for (var j = 0; j < nc.length && j < keep.cols.length; j++) { nc[j].scrollTop = keep.cols[j]; }
    }
  }

  function signature() {
    var o;
    try {
      o = [S.me(), S.partner(), state.screen, state.listId, state.tab, today(), S.setting('showAll'), S.setting('dueWindowDays'), S.setting('reorderPartner'),
        S.tasks(), S.lists(), S.members()];
      return JSON.stringify(o);
    } catch (e) { return String(Math.random()); }
  }

  function scheduleRender(force) {
    window.clearTimeout(renderTimer);
    renderTimer = window.setTimeout(function attempt() {
      if (FP.gestures && FP.gestures.busy()) { renderTimer = window.setTimeout(attempt, 250); return; }
      try {
        updateChrome();
        if (force || signature() !== lastSig) {
          if (state.screen === 'lists' && state.listId === 'shopping') { return; }
          render();
        }
      } catch (e) { pushError('render', e); }
    }, 120);
  }

  /* ---------- drawer ---------- */
  function drawerOpen() { return !$('drawer').hidden; }
  function toggleDrawer(open) {
    var d = $('drawer'), g = $('gear');
    if (open === undefined) { open = d.hidden; }
    d.hidden = !open;
    g.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      renderDrawer();
      if (S && S.mode() === 'live') {
        S.loadNotes().then(refreshDrawer, function () { /* the store reports the error */ });
      }
    }
  }

  function selectField(label, names, value, fn) {
    var f = el('label', 'field'); f.appendChild(el('span', null, label));
    var sel = el('select');
    for (var i = 0; i < names.length; i++) {
      var o = el('option', null, names[i]); o.value = names[i]; if (names[i] === value) { o.selected = true; }
      sel.appendChild(o);
    }
    sel.addEventListener('change', function () { fn(sel.value); });
    f.appendChild(sel);
    return f;
  }
  function toggleField(label, value, fn) {
    var f = el('label', 'check'); f.appendChild(el('span', null, label));
    var c = el('input'); c.type = 'checkbox'; c.checked = !!value;
    c.addEventListener('change', function () { fn(c.checked); });
    f.appendChild(c);
    return f;
  }

  function renderDrawer() {
    var d = $('drawer');
    clear(d);
    var wrap = el('div', 'stack');
    var head = el('div', 'row between');
    head.appendChild(el('h2', null, 'Settings'));
    head.appendChild(btn('\u2715', 'btn-quiet icon', function () { toggleDrawer(false); }, 'Close settings'));
    wrap.appendChild(head);
    wrap.appendChild(el('div', 'muted', 'These are kept on this device.'));

    var names = [], ms = S.members(), i;
    for (i = 0; i < ms.length; i++) { names.push(ms[i].name); }
    var meNames = names.slice();
    if (S.me() && meNames.indexOf(S.me()) < 0) { meNames.unshift(S.me()); }
    wrap.appendChild(selectField('Who are you', meNames, S.me(), function (v) {
      S.setMe(v);
      if (S.partner() === v) { for (var k = 0; k < names.length; k++) { if (names[k] !== v) { S.setPartner(names[k]); break; } } }
      renderDrawer(); render();
    }));
    wrap.appendChild(selectField('Planning with', names, S.partner(), function (v) { S.setPartner(v); render(); }));
    wrap.appendChild(toggleField('Show full lists', bool(S.setting('showAll')), function (v) { S.setSetting('showAll', v); render(); }));
    wrap.appendChild(toggleField('Reorder partner\'s list', bool(S.setting('reorderPartner')), function (v) { S.setSetting('reorderPartner', v); render(); }));

    var wf = el('label', 'field'); wf.appendChild(el('span', null, 'Due-date window (days)'));
    var wi = el('input'); wi.type = 'number'; wi.min = '0'; wi.max = '60'; wi.inputMode = 'numeric'; wi.value = String(windowDays());
    wi.addEventListener('change', function () {
      var n = parseInt(wi.value, 10);
      if (isNaN(n) || n < 0) { n = 3; wi.value = '3'; }
      S.setSetting('dueWindowDays', n); render();
    });
    wf.appendChild(wi); wrap.appendChild(wf);

    var acct = el('div', 'section stack');
    var u = S.user();
    acct.appendChild(el('div', 'muted', 'Mode: ' + S.mode()));
    if (u) {
      acct.appendChild(el('div', null, 'Signed in as ' + (u.email || 'family')));
      acct.appendChild(btn('Sign out', 'btn-quiet', function () {
        var p = S.signOut(); run(p, 'signOut');
        if (p && p.then) { p.then(function () { renderDrawer(); render(); }); } else { renderDrawer(); render(); }
      }));
    } else {
      var em = el('label', 'field'); em.appendChild(el('span', null, 'Email'));
      var ei = el('input'); ei.type = 'email'; ei.autocomplete = 'username'; em.appendChild(ei);
      var pw = el('label', 'field'); pw.appendChild(el('span', null, 'Password'));
      var pi = el('input'); pi.type = 'password'; pi.autocomplete = 'current-password'; pw.appendChild(pi);
      var msg = el('div', 'muted');
      var go = btn('Sign in', 'btn', function () {
        msg.textContent = 'Signing in\u2026';
        var p;
        try { p = S.signIn(ei.value.trim(), pi.value); } catch (e) { msg.textContent = e.message; return; }
        p.then(function () { renderDrawer(); render(); }, function (e) { msg.textContent = (e && e.message) || 'Sign-in failed'; pushError('signIn', e); });
      });
      acct.appendChild(em); acct.appendChild(pw); acct.appendChild(go); acct.appendChild(msg);
    }
    wrap.appendChild(acct);

    var tools = el('div', 'section stack');
    tools.appendChild(toggleField('Show errors', bool(S.setting('showErrors')), function (v) { S.setSetting('showErrors', v); renderErrors(); }));
    var out = el('div', 'muted');
    tools.appendChild(btn('Check database', 'btn-quiet', function () {
      out.textContent = 'Checking\u2026';
      S.check().then(function (r) {
        clear(out);
        out.appendChild(el('div', null, r.ok ? 'All good.' : 'Problem found.'));
        var dt = r.detail || [];
        for (var k = 0; k < dt.length; k++) {
          out.appendChild(el('div', null, dt[k].table + ': ' + (dt[k].ok ? (dt[k].rows !== undefined ? dt[k].rows + ' rows' : 'ok') : (dt[k].error || 'failed'))));
        }
      }, function (e) { out.textContent = (e && e.message) || 'Check failed'; pushError('check', e); });
    }));
    tools.appendChild(out);
    wrap.appendChild(tools);

    if (FP.notes && FP.notes.render) { wrap.appendChild(FP.notes.render()); }

    var v = S.version() || {};
    wrap.appendChild(el('div', 'muted section', 'Version ' + (v.version || '?') + (v.build ? ' \u00B7 build ' + v.build : '')));
    d.appendChild(wrap);
  }

  /* ---------- start ---------- */
  /* Where the user is, in words, for a notes-for-improvement entry. "Lists · Work" or "Calendar". */
  function context() {
    var names = { top: 'Top of mind', lists: 'Lists', done: 'Done', calendar: 'Calendar' };
    var label = names[state.screen] || 'Top of mind';
    if (state.screen === 'lists' && state.listId) {
      if (state.listId === 'shopping') { label += ' \u00B7 Shopping'; }
      else if (state.listId === 'none') { label += ' \u00B7 No list'; }
      else if (S) {
        var ls = S.lists().filter(function (l) { return l.id === state.listId; });
        if (ls[0]) { label += ' \u00B7 ' + ls[0].name; }
      }
    }
    return label;
  }
  function refreshDrawer() { if (drawerOpen()) { renderDrawer(); } }

  function go(screen) {
    if (state.screen === screen && !(screen === 'lists' && state.listId)) { return; }
    if (screen === 'calendar' && FP.calview) { FP.calview.resetToToday(); }
    state.screen = screen; state.listId = null;
    lsSet('fp.screen', screen);
    render();
  }

  function start() {
    S = FP.store;
    if (!S) { $('main').textContent = 'The data layer did not load.'; return; }
    var sc = lsGet('fp.screen', 'top');
    state.screen = (sc === 'lists' || sc === 'done' || sc === 'calendar') ? sc : 'top';
    state.tab = lsGet('fp.tab', 'mine') === 'partner' ? 'partner' : 'mine';

    var nav = $('nav').querySelectorAll('button');
    for (var i = 0; i < nav.length; i++) {
      (function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-screen')); }); }(nav[i]));
    }
    $('gear').addEventListener('click', function () { toggleDrawer(); });
    $('sheet').addEventListener('click', function (e) { if (e.target === $('sheet') && FP.detail && FP.detail.close) { FP.detail.close(); } });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') { return; }
      if ($('appsheet').firstChild) { closeSheet(); }
      else if ($('sheet').firstChild && FP.detail && FP.detail.close) { FP.detail.close(); }
      else if (drawerOpen()) { toggleDrawer(false); }
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { scheduleRender(); } });

    S.on('change', function () { scheduleRender(); });
    S.on('status', function () {
      updateChrome();
      if (drawerOpen() && !$('drawer').contains(document.activeElement)) { renderDrawer(); }
      scheduleRender(true);
    });
    S.on('error', function (e) { pushError(e && e.where, e); });

    try { if (S.me()) { state.ready = true; render(); } } catch (e) { pushError('first render', e); }
    var p;
    try { p = S.init(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(null, function (e) { pushError('init', e); }).then(function () {
      state.ready = true;
      try { render(); } catch (e) { pushError('render', e); }
    });
  }

  FP.app = { start: start, render: render, context: context, refreshDrawer: refreshDrawer };
}());
