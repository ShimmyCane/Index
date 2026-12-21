/* Family Priorities: task detail sheet and message thread.
   window.FP.detail = { open(taskId), openNew(listId), close() } */
(function () {
  'use strict';
  window.FP = window.FP || {};

  var MAX_MSG = 2000;
  var st = null; // state of the open sheet, or null

  function store() { return window.FP.store; }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text !== undefined && text !== null) { e.textContent = text; }
    return e;
  }
  function attr(e, k, v) { e.setAttribute(k, v); return e; }

  function injectStyle() {
    if (document.getElementById('fpd-style')) { return; }
    var s = document.createElement('style');
    s.id = 'fpd-style';
    s.textContent =
      '.fpd-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}' +
      '.fpd-grid .field{min-width:0}.fpd-grid input,.fpd-grid select,.fpd-grid textarea{min-width:0;max-width:100%;box-sizing:border-box;min-height:44px}' +
      '.fpd-grid .field.wide{grid-column:1 / -1}' +
      '.fpd-pri{display:flex;gap:6px;flex-wrap:wrap}' +
      '.fpd-pri button{min-width:48px;min-height:48px;cursor:pointer}' +
      '.fpd-pri button[aria-pressed=true]{outline:2px solid currentColor;font-weight:600}' +
      '.fpd-bar{padding:10px 12px;border:1.5px solid currentColor;border-radius:12px;margin:8px 0;opacity:.95}' +
      '.fpd-inline{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}' +
      '.fpd-inline input,.fpd-inline textarea{flex:1 1 160px;min-height:44px}' +
      '.fpd-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}' +
      '.fpd-actions .btn{min-height:44px}' +
      '.fpd-saved{font-size:.85em;min-height:1.2em}' +
      '.fpd-thread{max-height:44vh;overflow-y:auto;display:flex;flex-direction:column;gap:14px;padding:8px 2px}' +
      '.fpd-thread .msg{display:flex;flex-direction:column;align-items:flex-start;max-width:86%;align-self:flex-start}' +
      '.fpd-thread .msg.me{align-self:flex-end;align-items:flex-end}' +
      '.fpd-thread .bubble{white-space:pre-wrap;overflow-wrap:anywhere}' +
      '.fpd-thread .msg-meta{font-size:14px;color:var(--ink-soft);margin:4px 6px 0}' +
      '.fpd-compose{display:flex;gap:8px;align-items:flex-end;margin-top:8px}' +
      '.fpd-compose textarea{flex:1;min-height:48px;resize:vertical}' +
      '.fpd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}';
    document.head.appendChild(s);
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function shortTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ''; }
    var now = new Date();
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === now.toDateString()) { return hm; }
    return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + hm;
  }
  function shortDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ''; }
    return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
  }

  function sheetEl() { return document.getElementById('sheet'); }

  /* ---------- field definitions ---------- */
  var FIELDS = [
    { key: 'title', label: 'Title', kind: 'text', wide: true },
    { key: 'notes', label: 'Notes', kind: 'textarea', wide: true },
    { key: 'listId', label: 'List', kind: 'list', wide: true },
    { key: 'startDate', label: 'Start', kind: 'date' },
    { key: 'endDate', label: 'Finish', kind: 'date' },
    { key: 'estHours', label: 'Anticipated hours', kind: 'number', step: '0.25' },
    { key: 'dueDate', label: 'Due date', kind: 'date' },
    { key: 'price', label: 'Price', kind: 'number', step: '0.01' },
    { key: 'forTag', label: 'For', kind: 'for' },
    { key: 'priority', label: 'Priority (1 to 5, 5 is highest)', kind: 'priority', wide: true }
  ];

  function readValue(f, ctl) {
    if (f.kind === 'priority') { return st.values.priority; }
    var v = ctl.value;
    if (f.kind === 'number') {
      if (v === '') { return null; }
      var n = parseFloat(v);
      return isNaN(n) ? null : n;
    }
    if (f.kind === 'date') { return v === '' ? null : v; }
    if (f.kind === 'list') { return v === '' ? null : v; }
    if (f.kind === 'for') { v = v.replace(/^\s+|\s+$/g, ''); return v === '' ? null : v; }
    if (f.kind === 'text') { return v.replace(/^\s+|\s+$/g, ''); }
    return v; // notes
  }
  function norm(v) { return (v === undefined || v === '') ? null : v; }
  function sameVal(a, b) {
    a = norm(a); b = norm(b);
    if (a === null && b === null) { return true; }
    return a === b;
  }
  function writeValue(f, ctl, v) {
    if (f.kind === 'priority') { st.values.priority = v || null; paintPriority(); return; }
    ctl.value = (v === null || v === undefined) ? '' : String(v);
  }

  function paintPriority() {
    var btns = st.priBtns;
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', st.values.priority === i + 1 ? 'true' : 'false');
    }
  }

  function buildField(f) {
    var wrap = el('div', 'field' + (f.wide ? ' wide' : ''));
    var id = 'fpd-f-' + f.key;
    var ctl;
    if (f.kind === 'priority') {
      var lab = el('span', '', f.label);
      lab.id = id + '-label';
      wrap.appendChild(lab);
      ctl = el('div', 'fpd-pri');
      attr(ctl, 'role', 'group');
      attr(ctl, 'aria-labelledby', id + '-label');
      st.priBtns = [];
      for (var p = 1; p <= 5; p++) {
        (function (n) {
          var b = el('button', 'chip', String(n));
          b.type = 'button';
          attr(b, 'aria-label', 'Priority ' + n);
          b.addEventListener('click', function () {
            st.values.priority = (st.values.priority === n) ? null : n;
            paintPriority();
            commitField(f);
          });
          st.priBtns.push(b);
          ctl.appendChild(b);
        })(p);
      }
      wrap.appendChild(ctl);
      st.ctl[f.key] = ctl;
      return wrap;
    }
    var label = el('label', '', f.label);
    label.setAttribute('for', id);
    wrap.appendChild(label);
    if (f.kind === 'textarea') {
      ctl = el('textarea'); ctl.rows = 3;
    } else if (f.kind === 'list') {
      ctl = el('select');
      var none = el('option', '', 'No list'); none.value = '';
      ctl.appendChild(none);
      var ls = store().lists() || [];
      for (var i = 0; i < ls.length; i++) {
        var o = el('option', '', (ls[i].emoji ? ls[i].emoji + ' ' : '') + ls[i].name);
        o.value = ls[i].id;
        ctl.appendChild(o);
      }
    } else {
      ctl = el('input');
      if (f.kind === 'date') { ctl.type = 'date'; }
      else if (f.kind === 'number') { ctl.type = 'number'; ctl.step = f.step; ctl.min = '0'; ctl.inputMode = 'decimal'; }
      else { ctl.type = 'text'; }
      if (f.kind === 'for') {
        ctl.setAttribute('list', 'fpd-for-options');
        ctl.autocomplete = 'off';
      }
    }
    ctl.id = id;
    if (f.kind === 'text') { ctl.maxLength = 300; }
    wrap.appendChild(ctl);
    st.ctl[f.key] = ctl;
    var evt = (f.kind === 'text' || f.kind === 'textarea' || f.kind === 'for' || f.kind === 'number') ? 'change' : 'change';
    ctl.addEventListener(evt, function () { commitField(f); });
    if (f.kind === 'date') { ctl.addEventListener('input', updateTimeline); }
    return wrap;
  }

  function updateTimeline() {
    if (!st || !st.timelineNote) { return; }
    var s = st.ctl.startDate.value, e = st.ctl.endDate.value;
    st.timelineNote.textContent = (s && e && e < s) ? 'Finish is before start. Saved anyway.' : '';
  }

  function flashSaved(text) {
    if (!st) { return; }
    st.savedNote.textContent = text || 'Saved';
    var mine = st;
    if (st.savedTimer) { clearTimeout(st.savedTimer); }
    st.savedTimer = setTimeout(function () {
      if (st === mine) { mine.savedNote.textContent = ''; }
    }, 1800);
  }

  function commitField(f) {
    if (!st || st.isNew) {
      if (st && f.key === 'title') { st.ctl.title.removeAttribute('aria-invalid'); }
      updateTimeline();
      return;
    }
    var t = store().task(st.taskId);
    if (!t) { return; }
    var ctl = st.ctl[f.key];
    var v = readValue(f, ctl);
    updateTimeline();
    if (f.key === 'title' && v === '') {
      attr(ctl, 'aria-invalid', 'true');
      flashSaved('A title is needed');
      ctl.value = t.title || '';
      return;
    }
    if (ctl.removeAttribute) { ctl.removeAttribute('aria-invalid'); }
    if (sameVal(v, t[f.key])) { return; }
    var patch = {};
    patch[f.key] = v;
    var p;
    try { p = store().updateTask(st.taskId, patch); } catch (err) { flashSaved('Not saved'); return; }
    flashSaved('Saved');
    if (p && p.then) { p.then(null, function () { flashSaved('Not saved'); }); }
  }

  /* ---------- status area (pending bar, closed info, actions) ---------- */
  function renderStatus() {
    var box = st.statusBox;
    while (box.firstChild) { box.removeChild(box.firstChild); }
    if (st.isNew) { return; }
    var t = store().task(st.taskId);
    if (!t) { return; }
    var me = store().me();
    var closed = (t.status === 'completed' || t.status === 'abandoned');

    if (t.status === 'pending' && me && t.owner === me) {
      var bar = el('div', 'fpd-bar');
      bar.appendChild(el('div', '', 'From ' + (t.handoffFrom || 'your partner')));
      var row = el('div', 'fpd-inline');
      var acc = el('button', 'btn', 'Accept'); acc.type = 'button';
      acc.addEventListener('click', function () {
        acc.disabled = true;
        runThen(function () { return store().accept(st.taskId); }, false);
      });
      var back = el('button', 'btn btn-quiet', 'Send back with a note'); back.type = 'button';
      row.appendChild(acc); row.appendChild(back);
      bar.appendChild(row);
      var noteRow = el('div', 'fpd-inline');
      noteRow.hidden = true;
      var nl = el('label', 'fpd-sr', 'Note to send back'); nl.setAttribute('for', 'fpd-sendback-note');
      var note = el('textarea'); note.id = 'fpd-sendback-note'; note.rows = 2; note.maxLength = 500;
      var go = el('button', 'btn', 'Send back'); go.type = 'button';
      noteRow.appendChild(nl); noteRow.appendChild(note); noteRow.appendChild(go);
      bar.appendChild(noteRow);
      back.addEventListener('click', function () {
        noteRow.hidden = !noteRow.hidden;
        if (!noteRow.hidden) { note.focus(); }
      });
      go.addEventListener('click', function () {
        go.disabled = true;
        var text = note.value.replace(/^\s+|\s+$/g, '');
        runThen(function () { return store().sendBack(st.taskId, text); }, true);
      });
      box.appendChild(bar);
    } else if (t.status === 'pending') {
      box.appendChild(el('p', 'muted', 'Handed over to ' + t.owner + ', waiting for them to accept.'));
    }

    if (closed) {
      var info = el('div', 'fpd-bar');
      var line = (t.status === 'completed' ? 'Completed' : 'Abandoned') + (t.closedAt ? ' on ' + shortDate(t.closedAt) : '');
      info.appendChild(el('div', '', line));
      if (t.closedReason) { info.appendChild(el('div', 'muted', 'Reason: ' + t.closedReason)); }
      var ro = el('button', 'btn', 'Reopen'); ro.type = 'button';
      ro.style.marginTop = '8px';
      ro.addEventListener('click', function () {
        ro.disabled = true;
        runThen(function () { return store().reopen(st.taskId); }, false);
      });
      info.appendChild(ro);
      box.appendChild(info);
    }

    renderActions(box, t, closed);
  }

  function inlineForm(box, kind) {
    // kind: 'complete' | 'abandon' | 'snooze' | 'delete'
    var old = st.formBox;
    while (old.firstChild) { old.removeChild(old.firstChild); }
    st.formKind = kind;
    var row = el('div', 'fpd-inline');
    var input, go, id = 'fpd-action-input';
    if (kind === 'delete') {
      row.appendChild(el('span', '', 'Delete for good? This cannot be undone'));
      go = el('button', 'btn', 'Delete'); go.type = 'button';
      go.addEventListener('click', function () {
        go.disabled = true;
        runThen(function () { return store().remove(st.taskId); }, true);
      });
      var no = el('button', 'btn btn-quiet', 'Keep'); no.type = 'button';
      no.addEventListener('click', function () { clearForm(); });
      row.appendChild(go); row.appendChild(no);
      old.appendChild(row);
      go.focus();
      return;
    }
    var lab = el('label', '', kind === 'snooze' ? 'Snooze until' : 'Reason (optional)');
    lab.setAttribute('for', id);
    input = el('input'); input.id = id;
    if (kind === 'snooze') { input.type = 'date'; } else { input.type = 'text'; input.maxLength = 300; }
    go = el('button', 'btn', kind === 'snooze' ? 'Snooze' : (kind === 'complete' ? 'Mark completed' : 'Mark abandoned'));
    go.type = 'button';
    var cancel = el('button', 'btn btn-quiet', 'Cancel'); cancel.type = 'button';
    cancel.addEventListener('click', function () { clearForm(); });
    function submit() {
      var v = input.value.replace(/^\s+|\s+$/g, '');
      if (kind === 'snooze') {
        if (!v) { input.focus(); return; }
        go.disabled = true;
        runThen(function () { return store().snooze(st.taskId, v); }, true);
      } else if (kind === 'complete') {
        go.disabled = true;
        runThen(function () { return store().complete(st.taskId, v); }, true);
      } else {
        go.disabled = true;
        runThen(function () { return store().abandon(st.taskId, v); }, true);
      }
    }
    go.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
    });
    row.appendChild(lab); row.appendChild(input); row.appendChild(go); row.appendChild(cancel);
    old.appendChild(row);
    input.focus();
  }

  function clearForm() {
    while (st.formBox.firstChild) { st.formBox.removeChild(st.formBox.firstChild); }
    st.formKind = null;
  }

  function renderActions(box, t, closed) {
    var row = el('div', 'fpd-actions');
    function mk(label, kind) {
      var b = el('button', 'btn btn-quiet', label); b.type = 'button';
      b.addEventListener('click', function () { inlineForm(box, kind); });
      row.appendChild(b);
    }
    if (!closed) {
      mk('Completed', 'complete');
      mk('Abandoned', 'abandon');
      mk('Snooze', 'snooze');
    }
    mk('Delete for good', 'delete');
    box.appendChild(row);
    st.formBox = el('div');
    box.appendChild(st.formBox);
  }

  // run a store action; on success optionally close the sheet
  function runThen(fn, closeAfter) {
    var mine = st;
    var p;
    try { p = fn(); } catch (err) { flashSaved('Not done'); return; }
    function done() {
      if (st !== mine) { return; }
      if (closeAfter) { close(); } else { renderStatus(); renderThread(true); syncFields(); }
    }
    if (p && p.then) { p.then(done, function () { if (st === mine) { flashSaved('Not done'); renderStatus(); } }); }
    else { done(); }
  }

  /* ---------- thread ---------- */
  function renderThread(forceBottom) {
    if (!st || st.isNew) { return; }
    var box = st.thread;
    var msgs = store().messages(st.taskId) || [];
    var atBottom = (box.scrollHeight - box.scrollTop - box.clientHeight) < 40;
    var grew = msgs.length > st.lastCount;
    var me = store().me();
    while (box.firstChild) { box.removeChild(box.firstChild); }
    if (!msgs.length) {
      box.appendChild(el('p', 'muted', 'No messages yet'));
    }
    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var mine = m.author === me;
      var row = el('div', 'msg ' + (mine ? 'me' : 'them'));
      row.appendChild(el('div', 'bubble ' + (mine ? 'me' : 'them'), m.body));
      row.appendChild(el('div', 'msg-meta', (m.author || '') + ' \u00B7 ' + shortTime(m.createdAt)));
      box.appendChild(row);
    }
    if (forceBottom || atBottom || grew) { box.scrollTop = box.scrollHeight; }
    if (msgs.length !== st.lastCount) {
      st.lastCount = msgs.length;
      store().markRead(st.taskId);
    }
  }

  function sendMessage() {
    if (!st || st.isNew) { return; }
    var box = st.msgBox;
    var body = box.value.replace(/^\s+|\s+$/g, '');
    if (!body) { return; }
    if (body.length > MAX_MSG) { body = body.slice(0, MAX_MSG); }
    box.value = '';
    var mine = st;
    var p;
    try { p = store().addMessage(st.taskId, body); } catch (err) { box.value = body; return; }
    function after() { if (st === mine) { renderThread(true); } }
    if (p && p.then) {
      p.then(after, function () { if (st === mine) { box.value = body; flashSaved('Not sent'); } });
    } else { after(); }
  }

  /* ---------- sync fields from the store (polling changes) ---------- */
  function syncFields() {
    if (!st || st.isNew) { return; }
    var t = store().task(st.taskId);
    if (!t) { return; }
    var ae = document.activeElement;
    for (var i = 0; i < FIELDS.length; i++) {
      var f = FIELDS[i], ctl = st.ctl[f.key];
      if (!ctl) { continue; }
      if (f.kind !== 'priority' && ae === ctl) { continue; }
      var cur = readValue(f, ctl);
      if (!sameVal(cur, t[f.key])) { writeValue(f, ctl, t[f.key]); }
    }
    updateTimeline();
  }

  function onStoreChange() {
    if (!st) { return; }
    if (!st.isNew) {
      var t = store().task(st.taskId);
      if (!t) { close(); return; }
      var sig = [t.status, t.owner, t.handoffFrom, t.closedReason, t.closedAt].join('|');
      if (sig !== st.sig) {
        st.sig = sig;
        // keep an open inline form (user may be typing) unless the status moved
        renderStatus();
      }
      syncFields();
      renderThread(false);
    }
  }

  /* ---------- open / close ---------- */
  function names() {
    var out = [], ms = (store().members && store().members()) || [];
    for (var i = 0; i < ms.length; i++) { out.push(ms[i].name); }
    return out;
  }

  function build(taskId, listId) {
    injectStyle();
    var host = sheetEl();
    if (!host) { return; }
    var returnFocus = st ? st.returnFocus : document.activeElement;
    if (st) { teardown(false); }
    var isNew = taskId === null;
    var t = isNew ? null : store().task(taskId);
    if (!isNew && !t) { return; }

    st = {
      isNew: isNew, taskId: taskId, ctl: {}, values: { priority: t ? (t.priority || null) : null },
      priBtns: [], lastCount: -1, returnFocus: returnFocus, formBox: null, sig: ''
    };

    while (host.firstChild) { host.removeChild(host.firstChild); }
    var onHost = function (e) { if (e.target === host) { close(); } };
    host.addEventListener('click', onHost);
    st.onHost = onHost; st.host = host;
    var panel = el('div', 'sheet');
    attr(panel, 'role', 'dialog'); attr(panel, 'aria-modal', 'true');
    attr(panel, 'aria-labelledby', 'fpd-heading');
    panel.tabIndex = -1;
    st.panel = panel;

    var head = el('div', 'sheet-head');
    var h = el('h2', '', isNew ? 'New task' : 'Task');
    h.id = 'fpd-heading';
    h.style.margin = '0';
    var saved = el('span', 'fpd-saved muted');
    attr(saved, 'role', 'status'); attr(saved, 'aria-live', 'polite');
    st.savedNote = saved;
    var cb = el('button', 'btn btn-quiet', 'Close'); cb.type = 'button';
    cb.addEventListener('click', function () { close(); });
    head.appendChild(h); head.appendChild(saved); head.appendChild(cb);
    panel.appendChild(head);

    var body = el('div', 'fpd-body');
    st.statusBox = el('div');
    body.appendChild(st.statusBox);

    var grid = el('div', 'fpd-grid');
    for (var i = 0; i < FIELDS.length; i++) { grid.appendChild(buildField(FIELDS[i])); }
    var dl = el('datalist'); dl.id = 'fpd-for-options';
    var nm = names();
    for (var j = 0; j < nm.length; j++) { var o = document.createElement('option'); o.value = nm[j]; dl.appendChild(o); }
    var oh = document.createElement('option'); oh.value = 'house'; dl.appendChild(oh);
    grid.appendChild(dl);
    body.appendChild(grid);
    st.timelineNote = el('p', 'muted'); st.timelineNote.style.margin = '6px 0';
    body.appendChild(st.timelineNote);

    if (isNew) {
      var add = el('button', 'btn', 'Add'); add.type = 'button';
      add.style.marginTop = '8px';
      add.addEventListener('click', addNew);
      st.addBtn = add;
      body.appendChild(add);
      st.ctl.title.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); addNew(); }
      });
    } else {
      // thread
      var th = el('h3', '', 'Messages'); th.style.margin = '16px 0 4px';
      th.id = 'fpd-thread-label';
      body.appendChild(th);
      st.thread = el('div', 'fpd-thread');
      attr(st.thread, 'role', 'log'); attr(st.thread, 'aria-labelledby', 'fpd-thread-label');
      st.thread.tabIndex = 0;
      body.appendChild(st.thread);
      var comp = el('div', 'fpd-compose');
      var ml = el('label', 'fpd-sr', 'Message'); ml.setAttribute('for', 'fpd-msg');
      var ta = el('textarea'); ta.id = 'fpd-msg'; ta.rows = 2; ta.maxLength = MAX_MSG;
      ta.placeholder = 'Write a message';
      ta.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendMessage(); }
      });
      var sb = el('button', 'btn', 'Send'); sb.type = 'button';
      sb.addEventListener('click', sendMessage);
      st.msgBox = ta;
      comp.appendChild(ml); comp.appendChild(ta); comp.appendChild(sb);
      body.appendChild(comp);
    }
    panel.appendChild(body);

    host.appendChild(panel);
    host.classList.add('open');

    // fill values
    for (var k = 0; k < FIELDS.length; k++) {
      var f = FIELDS[k];
      if (isNew) {
        if (f.key === 'listId') { st.ctl.listId.value = listId || ''; }
      } else {
        writeValue(f, st.ctl[f.key], t[f.key]);
      }
    }
    paintPriority();
    updateTimeline();

    if (!isNew) {
      st.sig = [t.status, t.owner, t.handoffFrom, t.closedReason, t.closedAt].join('|');
      renderStatus();
      renderThread(true);
      try {
        var lm = store().loadMessages(taskId);
        var mine = st;
        if (lm && lm.then) { lm.then(function () { if (st === mine) { renderThread(true); } }, function () {}); }
      } catch (e) { /* offline */ }
    }

    st.onKey = onKey;
    document.addEventListener('keydown', onKey, true);
    store().on('change', onStoreChange);
    st.listening = true;

    panel.focus();
  }

  function onKey(e) {
    if (!st) { return; }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Tab') {
      var nodes = st.panel.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]');
      var list = [];
      for (var i = 0; i < nodes.length; i++) { if (!nodes[i].hidden && nodes[i].offsetParent !== null) { list.push(nodes[i]); } }
      if (!list.length) { return; }
      var first = list[0], last = list[list.length - 1], ae = document.activeElement;
      if (!st.panel.contains(ae)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && (ae === first || ae === st.panel)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && ae === last) { e.preventDefault(); first.focus(); }
    }
  }

  function addNew() {
    if (!st || !st.isNew || st.adding) { return; }
    var partial = {};
    for (var i = 0; i < FIELDS.length; i++) {
      var f = FIELDS[i];
      var v = readValue(f, st.ctl[f.key]);
      if (f.key === 'title') {
        if (!v) {
          attr(st.ctl.title, 'aria-invalid', 'true');
          flashSaved('A title is needed');
          st.ctl.title.focus();
          return;
        }
        partial.title = v;
      } else if (v !== null && v !== '') {
        partial[f.key] = v;
      }
    }
    st.adding = true;
    st.addBtn.disabled = true;
    var mine = st;
    var p;
    try { p = store().addTask(partial); } catch (err) { mine.adding = false; mine.addBtn.disabled = false; flashSaved('Not added'); return; }
    function ok(task) {
      if (st !== mine) { return; }
      if (task && task.id) { build(task.id, null); flashSaved('Added'); }
      else { close(); }
    }
    function fail() { if (st === mine) { mine.adding = false; mine.addBtn.disabled = false; flashSaved('Not added'); } }
    if (p && p.then) { p.then(ok, fail); } else { ok(p); }
  }

  function teardown() {
    if (!st) { return; }
    document.removeEventListener('keydown', st.onKey, true);
    if (st.host) { st.host.removeEventListener('click', st.onHost); }
    if (st.listening) { store().off('change', onStoreChange); }
    if (st.savedTimer) { clearTimeout(st.savedTimer); }
    var host = sheetEl();
    if (host) {
      host.classList.remove('open');
      while (host.firstChild) { host.removeChild(host.firstChild); }
    }
    st = null;
  }

  function close() {
    if (!st) { return; }
    var rf = st.returnFocus;
    teardown();
    if (rf && rf.focus && document.body.contains(rf)) { try { rf.focus(); } catch (e) { /* ignore */ } }
  }

  window.FP.detail = {
    open: function (taskId) { build(String(taskId), null); },
    openNew: function (listId) { build(null, listId || null); },
    close: close
  };
})();
