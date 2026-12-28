/* Critical Chinese Reader: buttons, library, settings, sign-in, notes. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, S = CCR.store, R = CCR.reader;

  /* Sheets */
  function toggle(id, open) { $(id).hidden = !open; if (id === 'drawer') { $('gear').setAttribute('aria-expanded', open); if (open) fillDrawer(); } }
  $('gear').addEventListener('click', function () { toggle('library', false); toggle('drawer', $('drawer').hidden); });
  $('openLibrary').addEventListener('click', function () { toggle('drawer', false); shelf(); toggle('library', $('library').hidden); });
  $('syncPill').addEventListener('click', function () { toggle('drawer', true); (S.signedIn() ? $('refresh') : $('email')).scrollIntoView({ block: 'center' }); });
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { toggle(b.dataset.close, false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { toggle('drawer', false); toggle('library', false); } });

  /* Settings */
  $('modes').addEventListener('click', function (e) { if (e.target.dataset.mode) CCR.change({ mode: e.target.dataset.mode }); });
  document.querySelectorAll('.seg[data-key]').forEach(function (g) {
    g.addEventListener('click', function (e) { var v = e.target.dataset.v, p = {}; if (v === undefined) return; p[g.dataset.key] = /^\d$/.test(v) ? +v : v; CCR.change(p); });
  });
  $('showErrors').addEventListener('change', function () { CCR.change({ showErrors: this.checked ? 1 : 0 }); });

  function status(text) { $('syncPill').textContent = text || (S.signedIn() ? '☁️ private' : '💾 device'); }
  function lacksEnglish(b) { return b.paragraphs.some(function (p) { return p.sentences.some(function (s) { return !s.en; }); }); }
  function fillDrawer() {
    $('signForm').hidden = S.signedIn(); $('signedIn').hidden = !S.signedIn();
    var a = R.article(); $('translateBox').hidden = !a || !lacksEnglish(a);
    var w = R.where(); $('noteWhere').textContent = 'About: ' + [w.article, w.paragraph, w.word, w.mode].filter(Boolean).join(' · ');
    var ul = $('noteList'); ul.textContent = '';
    S.notes().slice(-20).reverse().forEach(function (n) { var li = document.createElement('li'); li.textContent = (n.sent ? '☁️ ' : '📝 ') + n.item + '\n' + n.text; ul.append(li); });
    $('version').textContent = CCR.version + ' · build ' + CCR.build;
    status();
  }

  /* Library */
  function shelf() {
    var box = $('shelf'), now = R.article() && R.article().id; box.textContent = '';
    S.list().concat([{ id: 'sample', title: '雨天', prepared: 'sample' }]).forEach(function (a) {
      var b = document.createElement('button'), t = document.createElement('b'), n = document.createElement('span');
      b.className = 'book' + (a.id === now ? ' on' : ''); b.disabled = a.prepared === 'none'; t.textContent = a.title; t.lang = 'zh';
      n.textContent = { none: S.list().some(function (c) { return c.parent === a.id; }) ? 'The whole text, stored. Read it by the chapters below.' : 'Stored in full. Not cut into chapters yet.', device: 'Pasted. Pinyin not checked.', checked: 'Prepared and machine-checked.', sample: 'Invented sample.' }[a.prepared] + (a.cloud ? ' ☁️' : '');
      b.append(t, n); b.addEventListener('click', function () { open(a.id).then(function () { toggle('library', false); }); }); box.append(b);
    });
  }
  function open(id) {
    if (CCR.voice.busy()) return Promise.reject(new Error('Finish the voice note first.'));
    return S.open(id).then(function (body) { CCR.local.set('ccr.last', id); R.show(body); status(); }, function (e) { CCR.error(e.message); $('pasteMsg').textContent = e.message; throw e; });
  }
  addEventListener('online', function () { var a = R.article(); if (a && S.signedIn()) CCR.voice.sync(a.id).catch(function (e) { CCR.error('Notes: ' + e.message); }); });
  $('pasteGo').addEventListener('click', function () {
    var btn = this, src = $('pasteText').value.trim(), msg = $('pasteMsg');
    if (!src) { msg.textContent = 'Paste some Chinese text first.'; return; }
    btn.disabled = true; msg.textContent = 'Preparing…';
    CCR.draft.make(src, $('pasteTitle').value.trim()).then(function (body) {
      return S.add(body, src).then(function (where) { return where; }, function (e) {
        if (!S.cached(body.id)) throw e;
        CCR.error('Kept on this device, not in the database yet: ' + e.message); return 'device';
      }).then(function () { return open(body.id); });
    }).then(function () { $('pasteText').value = $('pasteTitle').value = msg.textContent = ''; toggle('library', false); })
      .catch(function (e) { msg.textContent = e.message; }).finally(function () { btn.disabled = false; });
  });

  /* English for a pasted text */
  function copy(text, box, done) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { box.textContent = done; }, function () { window.prompt('Copy this:', text); });
  }
  $('trCopy').addEventListener('click', function () { copy(CCR.draft.request(R.article()), $('trMsg'), 'Copied. Paste it into your AI chat.'); });
  $('trApply').addEventListener('click', function () {
    var b = R.article(), r = CCR.draft.apply(b, $('trReply').value);
    if (!r.added) { $('trMsg').textContent = 'No lines like "p01s1 | English" were found.'; return; }
    $('trReply').value = '';
    $('trMsg').textContent = r.added + ' sentences added' + (r.missing ? ', ' + r.missing + ' still missing.' : '.');
    S.saveBody(b).catch(function (e) { CCR.error('English kept on this device only: ' + e.message); });
    R.show(b); if (!CCR.settings.en) CCR.change({ mode: 'compare' });
  });

  /* Private library */
  function sync(fresh) {                       // fresh: just signed in, so leave the sample for the real library
    status('☁️ …');
    var was = R.article(), before = was && CCR.local.get('ccr.at.' + was.id, '');
    return started.then(S.pushAdded).then(S.pullList).then(function (l) {
      var now = R.article().id, row = l.find(function (a) { return a.id === now; }), first = l.find(function (a) { return a.cloud && a.prepared !== 'none'; });
      S.pushNotes().catch(function (e) { CCR.error('Notes not sent: ' + e.message); });
      if (fresh && now === 'sample' && first) return open(first.id);
      if (was === R.article() && row && row.at !== before) return open(now);
      CCR.voice.sync(now).catch(function (e) { CCR.error('Notes: ' + e.message); });       // redraw only when the text changed
    }).then(function () { status(); return true; }, function (e) { CCR.error('Database: ' + e.message); status(S.signedIn() ? '💾 offline' : ''); throw e; });
  }
  $('signForm').addEventListener('submit', function (e) {
    e.preventDefault(); $('dbMsg').textContent = 'Signing in…';
    S.signIn($('email').value.trim(), $('password').value).then(function () { $('password').value = ''; return sync(true); })
      .then(function () { $('dbMsg').textContent = ''; fillDrawer(); toggle('drawer', false); }, function (x) { $('dbMsg').textContent = x.message; fillDrawer(); });
  });
  $('refresh').addEventListener('click', function () { sync().then(function () { $('dbMsg').textContent = 'Up to date.'; }, function (e) { $('dbMsg').textContent = e.message; }).then(fillDrawer); });
  $('dbCheck').addEventListener('click', function () { S.dbCheck().then(function (l) { $('dbMsg').textContent = l.join('  '); }); });
  $('signOut').addEventListener('click', function () {
    var b = this;
    function out() { delete b.dataset.sure; b.textContent = 'Sign out and clear private texts from this device'; S.signOut(); $('dbMsg').textContent = 'Signed out. Private texts and notes are off this device.'; open('sample').then(fillDrawer); }
    if (b.dataset.sure) { out(); return; }
    S.sendAll().catch(function (e) { CCR.error('Sending before sign-out: ' + e.message); }).then(function () {
      var n = S.unsent(); if (!n) { out(); return; }
      b.dataset.sure = 1; b.textContent = 'Sign out and lose ' + n + ' unsent'; $('dbMsg').textContent = n + ' notes or checks are only on this device. Try again when online, or tap once more to lose them.';
    });
  });

  /* Notes */
  $('noteSave').addEventListener('click', function () {
    var t = $('noteText').value.trim(), w = R.where(); if (!t) return;
    S.addNote({ id: 'CCR-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase(), at: new Date().toISOString(), text: t.slice(0, 4000), item: [w.article, w.paragraph, w.word].filter(Boolean).join(' · '), where: w, version: CCR.version })
      .catch(function (e) { CCR.error('Note kept on this device: ' + e.message); }).then(fillDrawer);
    $('noteText').value = ''; fillDrawer();
  });
  $('noteCopy').addEventListener('click', function () { copy(JSON.stringify(S.notes(), null, 1), $('noteWhere'), 'Copied.'); });

  /* Start: what is on this device first, then the database. */
  CCR.applySettings(); status();
  var started = S.ready.then(function () { var last = CCR.local.get('ccr.last', 'sample'); return open(S.cached(last) ? last : 'sample'); });
  started.then(function () { if (S.signedIn()) sync().catch(function () { /* already logged; the copy on this device is open */ }); });
})();
