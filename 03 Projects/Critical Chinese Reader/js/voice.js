/* Critical Chinese Reader: notes dropped on a place in the text. Three ways: record the voice, speak to text, or type.
   A recording is kept on this device the moment it stops, then sent to the private library. Words come from the browser's speech
   service when it can listen at the same time (a computer), or later from tools/transcribe.py. Deleting removes the sound. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, L = CCR.local, S = CCR.store;
  var MAX = 10 * 60, KINDS = [['language', 'Language'], ['interpretation', 'What the writer means'], ['response', 'My response']];
  var mic = $('mic'), box = $('composer'), Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Tablets and phones cannot record and listen for words at once; one of the two goes silent.
  var both = !!Speech && !!window.chrome && !(navigator.maxTouchPoints > 0);
  var EXT = { 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function button(text, cls, fn) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  /* ---------- Sound on this device (IndexedDB, as bytes: Safari has lost stored blobs) ---------- */
  function idb(mode, fn) {
    return new Promise(function (ok, no) {
      var r = indexedDB.open('ccr-voice', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('sound'); };
      r.onerror = function () { no(r.error); };
      r.onsuccess = function () {
        var t = r.result.transaction('sound', mode), q = fn(t.objectStore('sound'));
        t.oncomplete = function () { r.result.close(); ok(q && q.result); };
        t.onerror = t.onabort = function () { r.result.close(); no(t.error); };
      };
    });
  }
  var sound = {
    put: function (id, blob) { return blob.arrayBuffer().then(function (b) { return idb('readwrite', function (s) { return s.put({ b: b, t: blob.type }, id); }); }); },
    get: function (id) { return idb('readonly', function (s) { return s.get(id); }).then(function (x) { return x ? new Blob([x.b], { type: x.t }) : null; }); },
    del: function (id) { return idb('readwrite', function (s) { return s.delete(id); }); }
  };

  /* ---------- Notes: one record per note, newest wins ---------- */
  function all(a) { return L.get('ccr.voice.' + a, {}); }
  function put(n, quiet) {
    var m = all(n.article); if (!quiet) { n.at = new Date(Math.max(Date.now(), (Date.parse(n.at) || 0) + 1)).toISOString(); n.dirty = 1; }   // always newer than what it changes, whatever the clocks say
    m[n.id] = n; return L.set('ccr.voice.' + n.article, m);
  }
  function patch(a, id, change, quiet) { var n = all(a)[id]; if (!n) return; Object.assign(n, change); put(n, quiet); return n; }
  function toRow(n) {
    return { id: n.id, article_id: n.article, paragraph_id: n.p, sentence_id: n.s || null, start_at: n.s && n.i >= 0 ? n.i : null, quote: n.quote, mode: n.mode, kind: n.kind || '', source: n.source,
      seconds: n.seconds || 0, storage_path: n.path || null, transcript: n.text || '', transcript_by: n.by || '', lang: n.lang || '', version: n.version, created_at: n.made, updated_at: n.at, deleted_at: n.gone || null };
  }
  function fromRow(r) {
    return { id: r.id, article: r.article_id, p: r.paragraph_id, s: r.sentence_id || '', i: r.start_at === null ? -1 : r.start_at, quote: r.quote, mode: r.mode, kind: r.kind, source: r.source,
      seconds: +r.seconds, path: r.storage_path, up: r.storage_path ? 1 : 0, text: r.transcript, by: r.transcript_by, lang: r.lang, version: r.version, made: r.created_at, at: r.updated_at, gone: r.deleted_at || '' };
  }
  var running = {};
  function sync(a) {                             // one at a time for each text; a change during a sync runs it once more
    if (running[a]) { running[a].again = 1; return running[a].p; }
    var job = running[a] = {};
    job.p = once(a).finally(function () { delete running[a]; }).then(function () { if (job.again) return sync(a); });
    return job.p;
  }
  function once(a) {
    if (!S.signedIn() || !S.isCloud(a)) return Promise.resolve();
    return S.db('GET', 'ccr_voice_notes?article_id=eq.' + encodeURIComponent(a) + '&order=created_at').then(function (rows) {
      var m = all(a);
      rows.forEach(function (r) { var mine = m[r.id]; if (!mine || Date.parse(mine.at) < Date.parse(r.updated_at)) m[r.id] = fromRow(r); });
      L.set('ccr.voice.' + a, m); draw(a);
      return Object.keys(m).filter(function (k) { return m[k].dirty; }).reduce(function (chain, id) {
        return chain.then(function () { return send(a, id); });
      }, Promise.resolve());
    }).then(function () { draw(a); });
  }
  function send(a, id) {
    var n = all(a)[id], step = Promise.resolve();
    if (n.gone) { if (n.path && n.up) step = S.file('DELETE', n.path).catch(function (e) { if (e.status !== 404 && e.status !== 400) throw e; }); }
    else if (n.source === 'sound' && !n.up) step = sound.get(id).then(function (b) {
      if (!b) throw new Error('The sound of a note is missing on this device.');
      var type = b.type.split(';')[0], path = a + '/' + id + '.' + EXT[type];
      return S.file('POST', path, b, type).catch(function (e) { if (!/exist|duplicate/i.test(e.message)) throw e; }).then(function () { n = patch(a, id, { path: path, up: 1 }, true) || n; });
    });
    return step.then(function () {
      n = all(a)[id]; var at = n.at, row = toRow(n);
      if (n.gone) row.storage_path = null;
      return S.db('POST', 'ccr_voice_notes?on_conflict=id', row, { Prefer: 'resolution=merge-duplicates,return=minimal' }).then(function () {
        var now = all(a)[id]; if (now && now.at === at) { delete now.dirty; put(now, true); }
      });
    });
  }
  function later(a) { sync(a).catch(function (e) { CCR.error('Note kept on this device for now: ' + e.message); }); }

  /* ---------- Where a note lands ---------- */
  var target = null;
  function mark(t) {
    document.querySelectorAll('.drop').forEach(function (e) { e.classList.remove('drop'); });
    if (!t) return;
    var e = t.i >= 0 ? CCR.reader.wordAt(t.s, t.i) : null;
    (e ? [e] : t.s ? document.querySelectorAll('[data-s="' + t.s + '"]') : [$(t.p)]).forEach(function (x) { x.classList.add('drop'); });
  }
  function here() {                              // no drag: the chosen word, or the paragraph in the middle of the screen
    var t = CCR.reader.spot(); if (t) return t;
    var rows = Array.from(document.querySelectorAll('#page .p')), mid = innerHeight * .4;
    return CCR.reader.spot(rows.find(function (r) { return r.getBoundingClientRect().bottom > mid; }) || rows[rows.length - 1]);
  }

  /* The microphone button: tap it, or drag it onto a word, a sentence or a paragraph. */
  var drag = null, ghost = $('ghost');
  mic.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, on: false }; mic.setPointerCapture(e.pointerId); });
  mic.addEventListener('pointermove', function (e) {
    if (!drag) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
    if (!drag.on) { drag.on = true; drag.word = CCR.reader.spot(); CCR.reader.select(-1); }
    drag.px = e.clientX; drag.py = e.clientY; follow();
  });
  function follow() {                            // the pin sits above the finger, and points at what it will land on
    ghost.hidden = false; ghost.style.transform = 'translate(' + (drag.px - 28) + 'px,' + (drag.py - 84) + 'px)';
    var e = document.elementFromPoint(drag.px, drag.py - 26); drag.t = e && e.closest('#page') ? CCR.reader.spot(e) : null; mark(drag.t);
    var top = $('top').offsetHeight, by = drag.py < top + 70 ? -9 : drag.py > innerHeight - 60 && drag.px > 110 ? 9 : 0;
    clearInterval(drag.roll); if (by) drag.roll = setInterval(function () { scrollBy(0, by); var x = document.elementFromPoint(drag.px, drag.py - 26); drag.t = x && x.closest('#page') ? CCR.reader.spot(x) : null; mark(drag.t); }, 16);
  }
  function lift(e) {
    if (!drag) return; var d = drag; drag = null; clearInterval(d.roll); ghost.hidden = true;
    if (e.type === 'pointercancel') { mark(null); return; }
    if (!d.on) compose(here()); else if (d.t) compose(d.t); else mark(null);
  }
  mic.addEventListener('pointerup', lift); mic.addEventListener('pointercancel', lift);
  mic.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); compose(here()); } });

  /* ---------- The composer ---------- */
  var busy = null;                               // a recording or a listening in progress: { finish, drop }
  function shut() { box.hidden = true; mic.hidden = false; target = null; mark(null); }
  function head(text) {
    box.textContent = ''; box.hidden = false; mic.hidden = true;
    var h = el('div', 'chead'), q = el('p', 'cquote', text); q.lang = 'zh'; h.append(q); box.append(h); return h;
  }
  function label(t) { return t.quote ? '“' + (t.quote.length > 24 ? t.quote.slice(0, 24) + '…' : t.quote) + '”' : 'This paragraph'; }
  function compose(t) {
    if (busy || !t) return;
    CCR.reader.select(-1); target = t; mark(t);
    var h = head(label(t)); h.append(button('✖', 'round', shut)); h.lastChild.setAttribute('aria-label', 'Close');
    var row = el('div', 'cways');
    row.append(button('🎙 Record', 'act good', record), button('💬 Speak to text', 'act', speak), button('⌨️ Type', 'act', function () { edit(make('typed'), true); }));
    var lang = el('div', 'seg'); lang.setAttribute('role', 'group'); lang.setAttribute('aria-label', 'Language I will speak');
    [['en', 'English'], ['zh', '中文']].forEach(function (x) {
      var b = button(x[1], L.get('ccr.speak', 'en') === x[0] ? 'on' : '', function () { L.set('ccr.speak', x[0]); lang.querySelectorAll('button').forEach(function (y) { y.classList.toggle('on', y === b); }); }); lang.append(b);
    });
    row.append(lang);
    box.append(row, el('p', 'hint', both ? 'Record keeps your voice and writes the words as you speak.' : 'Record keeps your voice; the words are added later. Speak to text writes the words now and keeps no sound.'));
  }
  function make(source) {
    return { id: 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7).padEnd(5, '0'), article: target.article, p: target.p, s: target.s || '', i: target.i, quote: (target.quote || '').slice(0, 400),
      mode: CCR.settings.mode, kind: '', source: source, seconds: 0, text: '', by: '', lang: source === 'typed' ? '' : L.get('ccr.speak', 'en'), version: CCR.version, made: new Date().toISOString() };
  }
  function say(m) { var p = box.querySelector('.cmsg') || el('p', 'cmsg'); p.setAttribute('role', 'status'); p.textContent = m; box.append(p); }

  /* Words from the browser's speech service. Returns { stop() -> text }. */
  function listen(onText, onFail) {
    var kept = '', part = '', live = true, tries = 0, r;
    function text() { return (kept + part).trim(); }
    function start() {
      r = new Speech(); r.lang = L.get('ccr.speak', 'en') === 'zh' ? 'zh-CN' : 'en-US'; r.continuous = true; r.interimResults = true;
      r.onresult = function (e) {
        tries = 0; var done = '', open = '';
        for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) done += e.results[i][0].transcript + ' '; else open += e.results[i][0].transcript; }
        part = done + open; onText(text());
      };
      r.onerror = function (e) { if (e.error !== 'no-speech' && e.error !== 'aborted') { live = false; onFail(e.error); } };
      r.onend = function () { kept += part ? part.trim() + ' ' : ''; part = ''; if (live && tries++ < 5) { try { r.start(); } catch (x) { live = false; onFail('stopped'); } } };
      r.start();
    }
    start();
    return { stop: function () {
      live = false;
      return new Promise(function (ok) { var t = setTimeout(end, 1500); function end() { clearTimeout(t); ok(text()); } r.addEventListener('end', end); try { r.stop(); } catch (e) { end(); } });
    } };
  }

  function live(name) {
    var h = head(label(target)), bar = el('div', 'cways'), time = el('b', 'ctime', '0:00'), words = el('p', 'cwords'); words.lang = 'mul';
    h.prepend(el('span', 'cdot')); h.append(time);
    bar.append(button('■ Done', 'act good', function () { busy && busy.finish(); }), button('Discard', 'act', function () { busy && busy.drop(); }));
    box.append(words, bar); if (name) box.append(el('p', 'hint', name));
    var t0 = Date.now(), tick = setInterval(function () { var s = (Date.now() - t0) / 1000; time.textContent = clock(s); if (s >= MAX && busy) busy.finish(); }, 250);
    return { words: words, seconds: function () { return (Date.now() - t0) / 1000; }, end: function () { clearInterval(tick); } };
  }

  function micProblem(e) {
    return /NotAllowed|not-allowed|service/.test(e.name || e) ? 'The microphone is blocked. Allow it for this site in the browser settings, or type the note.' : 'The microphone could not start (' + (e.name || e) + '). You can type the note.';
  }
  function record() {
    if (!navigator.mediaDevices || !window.MediaRecorder) { say('This browser cannot record here. Open the published page, or type the note.'); return; }
    var t = target; busy = { finish: function () {}, drop: function () {} }; stopPlaying();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(function (m) { return MediaRecorder.isTypeSupported(m); });
      var rec = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond: 48000 }, mime ? { mimeType: mime } : {})), parts = [], keep = true, ui, ear = null, n, secs = 0, stopped = false;
      target = t; n = make('sound'); ui = live();
      rec.ondataavailable = function (e) { if (e.data && e.data.size) parts.push(e.data); };
      function stop() { if (stopped) return; stopped = true; secs = ui.seconds(); ui.end(); if (rec.state !== 'inactive') rec.stop(); else rec.onstop(); }
      rec.onerror = stop; stream.getAudioTracks()[0].onended = stop;         // a phone call or a locked screen: keep what there is
      rec.onstop = function () {
        if (!stopped) { stopped = true; secs = ui.seconds(); ui.end(); }
        stream.getTracks().forEach(function (x) { x.onended = null; x.stop(); });
        var heard = ear ? ear.stop() : Promise.resolve('');
        if (!keep) { busy = null; shut(); return; }
        var blob = new Blob(parts, { type: (rec.mimeType || mime || 'audio/webm').split(';')[0] });
        if (!blob.size) { busy = null; compose(t); say('Nothing was recorded. Please try again.'); return; }
        n.seconds = Math.min(MAX, Math.round(secs * 10) / 10);
        sound.put(n.id, blob).then(function () { put(n); return heard; }).then(function (text) {
          if (text) { n = patch(n.article, n.id, { text: text, by: 'browser' }); }
          busy = null; draw(n.article); later(n.article); edit(n, true);
        }).catch(function (e) { busy = null; CCR.error('Recording not kept: ' + e.message); compose(t); say('This device could not keep the recording: ' + e.message); });
      };
      busy = { finish: stop, drop: function () { keep = false; stop(); } };
      rec.start(1000);
      if (both) { try { ear = listen(function (x) { ui.words.textContent = x; }, function () { ear = null; }); } catch (e) { ear = null; } }
    }).catch(function (e) { busy = null; say(micProblem(e)); });
  }
  function speak() {
    if (!Speech) { say('This browser cannot turn speech into text. Use Record, or Type with the 🎤 on the keyboard.'); return; }
    var n = make('speech'), ui, ear, t = target, last = '';
    stopPlaying();
    try { ui = live('The browser\'s speech service hears this. No sound is kept.'); ear = listen(function (x) { last = x; ui.words.textContent = x; }, function (e) { ui.end(); busy = null; if (last) done(last); else { compose(t); say(micProblem(e)); } }); }
    catch (e) { if (ui) ui.end(); compose(t); say(micProblem(e)); return; }
    function done(text) { busy = null; if (!text) { compose(t); say('No words were heard. Please try again.'); return; } n.text = text; n.by = 'browser'; put(n); draw(n.article); later(n.article); edit(n, true); }
    busy = { finish: function () { busy = { finish: function () {}, drop: function () {} }; n.seconds = Math.round(ui.seconds() * 10) / 10; ui.end(); ear.stop().then(done); }, drop: function () { ui.end(); ear.stop(); busy = null; shut(); } };
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden && busy) busy.finish(); });   // leaving the page keeps the note

  /* After a note is made, or when a note is tapped */
  function edit(n, fresh) {
    if (busy) return;
    CCR.reader.select(-1); target = n; mark(n);
    var h = head(label(n)), area = el('textarea'), kinds = el('div', 'cways'), kind = n.kind, foot = el('div', 'cways');
    h.append(button('✖', 'round', shut)); h.lastChild.setAttribute('aria-label', 'Close');
    if (n.source === 'sound') box.append(player(n));
    area.rows = 3; area.maxLength = 20000; area.value = n.text || ''; area.setAttribute('aria-label', 'Words of the note');
    area.placeholder = n.source === 'sound' ? 'The words are added later. You can also write them here.' : 'Your note';
    KINDS.forEach(function (k) {
      var b = button(k[1], 'act' + (kind === k[0] ? ' good' : ''), function () { kind = kind === k[0] ? '' : k[0]; kinds.querySelectorAll('button').forEach(function (x) { var on = x === b && !!kind; x.classList.toggle('good', on); x.setAttribute('aria-pressed', on); }); });
      b.setAttribute('aria-pressed', kind === k[0]); kinds.append(b);
    });
    foot.append(button('Save', 'act good', function () {
      var text = area.value.trim(), old = all(n.article)[n.id];
      if (n.source !== 'sound' && !text) { say('Write a few words first.'); return; }
      var x = Object.assign({}, old || n, { kind: kind });
      if (text !== (x.text || '')) { x.text = text; x.by = text ? 'person' : ''; }
      put(x); shut(); draw(n.article); later(n.article);
    }));
    if (!(fresh && n.source === 'typed')) {
      var del = button('Delete', 'act', function () {
        if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = 'Delete for good?'; return; }
        stopPlaying(); sound.del(n.id).catch(function () { /* nothing kept here */ });
        patch(n.article, n.id, { gone: new Date().toISOString(), text: '', by: '', quote: '' }); shut(); draw(n.article); later(n.article);
      }); foot.append(del);
    }
    box.append(area, kinds, foot); if (fresh && n.source === 'typed') area.focus();
  }

  /* ---------- Playing ---------- */
  var audio = new Audio(), playing = null;
  function stopPlaying() { audio.pause(); if (playing) { URL.revokeObjectURL(playing.url); playing.b.textContent = '▶ ' + playing.len; playing = null; } }
  audio.onended = stopPlaying;
  function player(n) {
    var len = clock(n.seconds), ready = null, b = button('▶ ' + len, 'act', function () {
      if (playing && playing.b === b) { stopPlaying(); return; }
      stopPlaying();
      if (ready) { go(ready); return; }
      b.textContent = '… ' + len;
      sound.get(n.id).catch(function () { return null; }).then(function (x) {
        return x || (n.path ? S.file('GET', n.path).then(function (y) { sound.put(n.id, y).catch(function () { /* plays anyway */ }); return y; }) : Promise.reject(new Error('not on this device')));
      }).then(function (x) { ready = x; go(x); }).catch(function (e) { b.textContent = '▶ ' + len; CCR.error('Cannot play this note: ' + e.message); });
    });
    b.setAttribute('aria-label', 'Play, ' + len);
    function go(x) {
      playing = { b: b, len: len, url: URL.createObjectURL(x) }; audio.src = playing.url; b.textContent = '■ ' + len;
      audio.play().catch(function () { stopPlaying(); b.textContent = '▶ Ready, tap again'; });      // an iPad wants the tap right before the sound
    }
    return b;
  }

  /* ---------- Notes in the margin: a row under the paragraph ---------- */
  function draw(a) {
    var art = CCR.reader.article(); if (!art || art.id !== a) return;
    document.querySelectorAll('.vnotes').forEach(function (e) { if (!playing || !e.contains(playing.b)) e.remove(); else { stopPlaying(); e.remove(); } });
    document.querySelectorAll('.w.noted').forEach(function (e) { e.classList.remove('noted'); });
    var m = all(a), list = Object.keys(m).map(function (k) { return m[k]; }).filter(function (n) { return !n.gone; }).sort(function (x, y) { return x.made < y.made ? -1 : 1; });
    list.forEach(function (n) {
      var row = $(n.p); if (!row) return;
      var w = n.i >= 0 && CCR.reader.wordAt(n.s, n.i), moved = n.i >= 0 && !(w && CCR.reader.spot(w).quote === n.quote); if (w && !moved) w.classList.add('noted');
      var hold = row.querySelector('.vnotes') || row.appendChild(el('div', 'vnotes')), card = el('div', 'vnote');
      if (n.source === 'sound') card.append(player(n));
      var b = button('', 'vtext', function () { edit(all(a)[n.id]); });
      var q = el('span', 'vq', label(n) + (moved ? ' (the text has changed here)' : '')); q.lang = 'zh';
      b.append(q, el('span', '', n.text || 'Words to come'), el('small', '', [(KINDS.find(function (k) { return k[0] === n.kind; }) || [])[1], new Date(n.made).toLocaleDateString(), n.dirty ? 'on this device' : ''].filter(Boolean).join(' · ')));
      card.append(b); hold.append(card);
    });
  }

  CCR.voice = {
    show: function (a) { if (!busy) shut(); draw(a); later(a); }, sync: sync, busy: function () { return !!busy; },
    unsent: function (a) { var m = all(a); return Object.keys(m).filter(function (k) { return m[k].dirty; }).length; },
    forget: function (a) { Object.keys(all(a)).forEach(function (id) { sound.del(id).catch(function () { /* already gone */ }); }); L.del('ccr.voice.' + a); }
  };
})();
