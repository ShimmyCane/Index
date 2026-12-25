/* FP.notes: "Notes for improvement" box in the ⚙️ drawer. Plain ES5, no libraries.
   Saves through FP.store (device first; gen_notes when signed in). Built with DOM calls, never innerHTML. */
(function () {
  var FP = window.FP = window.FP || {};
  var filter = 'open';

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined && text !== null) { n.textContent = text; }
    return n;
  }
  function btn(label, cls, fn) {
    var b = el('button', cls || 'btn-quiet', label);
    b.type = 'button';
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(e); });
    return b;
  }
  function stamp(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) { return ''; }
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var hh = d.getHours(), mm = d.getMinutes();
    return d.getDate() + ' ' + mon[d.getMonth()] + ' ' + (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function context() {
    try { return (FP.app && FP.app.context) ? FP.app.context() : ''; } catch (e) { return ''; }
  }
  /* The store emits 'error' for failed saves, so the error panel already has it. */
  function report(e) { return e; }

  /* Build the whole box. The drawer is rebuilt on each open, so state lives in the store. */
  function render() {
    var S = window.FP.store;
    var box = el('section', 'section stack notes-box');
    box.appendChild(el('h3', null, 'Notes for improvement'));
    box.appendChild(el('div', 'muted', 'Say what would make this better. Saved on this device, and to the family database when signed in.'));

    var label = el('label', 'field');
    label.appendChild(el('span', null, 'Your note'));
    var ta = el('textarea');
    ta.rows = 3; ta.maxLength = 2000; ta.placeholder = 'What would make this better?';
    label.appendChild(ta);
    box.appendChild(label);

    var status = el('div', 'muted');
    var save = btn('Save note', 'btn', function () {
      var text = ta.value.trim();
      if (!text) { status.textContent = 'Write a note first.'; return; }
      var p;
      var where = context();
      try { p = S.addNote(text, where, where.split(' \u00B7 ')[0]); } catch (e) { status.textContent = e.message; return; }
      status.textContent = 'Saving\u2026';
      Promise.resolve(p).then(function () {
        ta.value = '';
        status.textContent = 'Saved. Thank you.';
        if (FP.app && FP.app.refreshDrawer) { FP.app.refreshDrawer(); }
      }, function (e) { status.textContent = 'Saved on this device only.'; report(e); });
    });
    var row = el('div', 'row');
    row.appendChild(save);
    var sel = el('select');
    [['open', 'Open'], ['all', 'All']].forEach(function (pair) {
      var o = el('option', null, pair[1]); o.value = pair[0]; if (pair[0] === filter) { o.selected = true; }
      sel.appendChild(o);
    });
    sel.setAttribute('aria-label', 'Show');
    sel.addEventListener('change', function () { filter = sel.value; if (FP.app && FP.app.refreshDrawer) { FP.app.refreshDrawer(); } });
    row.appendChild(sel);
    box.appendChild(row);
    box.appendChild(status);

    var list = el('ul', 'notes-list');
    list.style.listStyle = 'none'; list.style.padding = '0'; list.style.margin = '0';
    var notes = S.notes().filter(function (n) { return filter === 'all' || n.status === 'open'; });
    if (!notes.length) { list.appendChild(el('li', 'muted', filter === 'all' ? 'No notes yet.' : 'No open notes.')); }
    notes.slice(0, 50).forEach(function (n) {
      var li = el('li', 'note-item');
      li.style.borderTop = '1.5px solid var(--line)'; li.style.padding = '8px 0';
      var meta = [n.status === 'done' ? 'Done' : 'Open', n.screen, stamp(n.at), n.author ? 'by ' + n.author : ''].filter(Boolean).join(' \u00B7 ');
      li.appendChild(el('div', 'muted', meta));
      li.appendChild(el('p', null, n.text));
      var toggle = btn(n.status === 'open' ? 'Mark done' : 'Reopen', 'btn-quiet small', function () {
        Promise.resolve(S.setNoteStatus(n.id, n.status === 'open' ? 'done' : 'open')).then(function () {
          if (FP.app && FP.app.refreshDrawer) { FP.app.refreshDrawer(); }
        }, report);
      });
      li.appendChild(toggle);
      list.appendChild(li);
    });
    box.appendChild(list);

    var refresh = btn('Refresh from database', 'btn-quiet small', function () {
      status.textContent = 'Checking\u2026';
      Promise.resolve(S.loadNotes()).then(function () {
        status.textContent = S.mode() === 'live' ? 'Up to date.' : 'Not signed in: notes stay on this device.';
        if (FP.app && FP.app.refreshDrawer) { FP.app.refreshDrawer(); }
      }, report);
    });
    box.appendChild(refresh);
    return box;
  }

  FP.notes = { render: render };
}());
