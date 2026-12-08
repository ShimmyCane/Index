/* Listen to Dad. The grid, the sound booth, the lab, the family database and the ⚙️ drawer.
   Storage: settings and sayings in localStorage; notes in localStorage; recordings and made default clips in IndexedDB.
   Signed in to the family database (js/family.js): people are the family members, sayings and recordings sync.
   Default voice: js/live.js (Kokoro, af_sky, copied from the Voice repo). Its model is downloaded once and kept by the browser. */
(function () {
  'use strict';

  var VERSION = '0.2.0';
  var VERSION_LOG = [
    { v: '0.2.0', date: '2026-12-08', text: 'Family database: sign-in, sync of people, sayings and recordings; notes for improvement; version log.' },
    { v: '0.1.2', date: '2026-12-08', text: 'The nine sayings are shown once; lab sayings add tiles.' },
    { v: '0.1.1', date: '2026-12-08', text: 'Layers are a dot pager beside the profile; tap or swipe.' },
    { v: '0.1.0', date: '2026-12-08', text: 'First build: grid, layers, people, sound booth, lab, settings drawer. Default voice af_sky.' }
  ];
  var KEY = 'listenToDad.v1';
  var NOTES_KEY = 'listenToDad.notes';
  var VOICE = 'af_sky';
  var LAYERS = [
    { id: 'calm', label: '🌼 Calm', speed: 0.9, gain: 0.7 },
    { id: 'firm', label: '🟧 Firm', speed: 1.0, gain: 0.9 },
    { id: 'serious', label: '🟥 Serious', speed: 1.1, gain: 1.0 }
  ];
  var STOCK = [
    { id: 'teeth', emoji: '🪥', text: 'Brush your teeth', stock: true },
    { id: 'toilet', emoji: '💩', text: 'Go to the toilet', stock: true },
    { id: 'shower', emoji: '🚿', text: 'Go and have a shower', stock: true },
    { id: 'eat', emoji: '🍽️', text: 'Eat your food', stock: true },
    { id: 'shoes', emoji: '👟', text: 'Shoes on', stock: true },
    { id: 'bag', emoji: '🎒', text: 'Get your bag', stock: true },
    { id: 'leave10', emoji: '🚗', text: 'We are leaving in 10 minutes', stock: true },
    { id: 'leave5', emoji: '⏰', text: 'We are leaving in 5 minutes', stock: true },
    { id: 'stop', emoji: '🛑', text: 'Stop and listen', stock: true }
  ];
  var PERSON_ICONS = ['🌸', '🦋', '🐸', '🌈', '🐱', '🐶', '🌟', '🍓', '🚀', '🦄'];

  var state = load();
  var notes = loadNotes();
  var DB = null, cur = null, rec = null, recStream = null, recChunks = [], recTarget = null;
  var boothSel = { person: state.current, saying: STOCK[0].id, layer: state.layer };
  var hasClip = {};
  var voiceP = null;
  var errorCount = 0;

  function $(s) { return document.querySelector(s); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function fam() { return window.ListenFamily; }
  function signedIn() { return !!fam() && fam().isMember(); }

  function fresh() {
    return { people: [{ id: 'dad', name: 'Dad', icon: '👨' }, { id: 'guest', name: 'Guest', icon: '🙂' }],
      current: 'dad', layer: 'firm', sayings: STOCK.map(copy), showErrors: false, nextId: 1 };
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.people && s.sayings && s.layer) return s;
    } catch (e) { /* start fresh */ }
    return fresh();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { showError('Could not save settings: ' + e.message); }
  }
  function loadNotes() {
    try { return JSON.parse(localStorage.getItem(NOTES_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function saveNotes() {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(notes)); } catch (e) { showError('Could not save the note: ' + e.message); }
  }

  // People are the family members when signed in; otherwise the people on this device.
  function activePeople() { return signedIn() ? fam().members() : state.people; }
  function personOf(id) { var list = activePeople(); return list.filter(function (p) { return p.id === id; })[0] || list[0] || { id: '', name: '', icon: '🙂' }; }
  function sayingOf(id) { return state.sayings.filter(function (s) { return s.id === id; })[0]; }
  function layerOf(id) { return LAYERS.filter(function (l) { return l.id === id; })[0] || LAYERS[1]; }
  function clipKey(person, saying, layer) { return person + '|' + saying + '|' + layer; }
  function pct(got, all) { return all ? Math.round(100 * got / all) + '%' : ''; }
  function timeNow() { return new Date().toLocaleTimeString(); }

  /* ---------- Errors (bottom of the page, opt-in) ---------- */
  function showError(e) {
    var msg = (e && e.message) || String(e);
    errorCount++;
    var li = document.createElement('li');
    li.textContent = timeNow() + ' · ' + msg;
    $('#errorList').insertBefore(li, $('#errorList').firstChild);
    updateErrors();
  }
  function updateErrors() {
    $('#showErrors').checked = !!state.showErrors;
    $('#errors').hidden = !(state.showErrors && errorCount > 0);
  }
  function setStatus(text) {
    var el = $('#status');
    el.textContent = text || '';
    el.hidden = !text;
  }

  /* ---------- IndexedDB (recordings and made default clips) ---------- */
  function openDB() {
    return new Promise(function (resolve, reject) {
      var r = indexedDB.open('listenToDad', 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore('clips');
        r.result.createObjectStore('defaults');
      };
      r.onsuccess = function () { DB = r.result; resolve(DB); };
      r.onerror = function () { reject(r.error); };
    });
  }
  function tx(store, mode, fn) {
    return new Promise(function (resolve, reject) {
      if (!DB) { reject(new Error('Saved audio is not open on this device.')); return; }
      var t = DB.transaction(store, mode);
      var req = fn(t.objectStore(store));
      t.oncomplete = function () { resolve(req && req.result); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error || new Error('Save was cancelled.')); };
    });
  }
  // Runs jobs (functions returning promises) one after another.
  function serial(jobs) {
    return jobs.reduce(function (p, job) { return p.then(job); }, Promise.resolve());
  }

  /* ---------- Grid (the nine sayings, and any added in the lab) ---------- */
  function cardFor(s) {
    var b = document.createElement('button');
    b.className = 'card';
    b.dataset.id = s.id;
    b.setAttribute('aria-label', s.text);
    var e = document.createElement('span'); e.className = 'emo'; e.textContent = s.emoji;
    var t = document.createElement('span'); t.className = 'txt'; t.textContent = s.text;
    var d = document.createElement('span'); d.className = 'dot'; d.setAttribute('aria-hidden', 'true');
    b.appendChild(e); b.appendChild(t); b.appendChild(d);
    b.addEventListener('click', function () { playSaying(s.id, b); });
    return b;
  }
  function renderGrid() {
    var grid = $('#grid');
    grid.innerHTML = '';
    state.sayings.forEach(function (s) { grid.appendChild(cardFor(s)); });
    refreshDots();
  }
  function refreshDots() {
    if (!DB) return;
    tx('clips', 'readonly', function (st) { return st.getAllKeys(); }).then(function (keys) {
      hasClip = {};
      keys.forEach(function (k) { hasClip[k] = true; });
      document.querySelectorAll('.card').forEach(function (c) {
        c.classList.toggle('has', !!hasClip[clipKey(state.current, c.dataset.id, state.layer)]);
      });
    }).catch(showError);
  }

  /* ---------- Playing ---------- */
  function play(blob) {
    if (cur) cur.pause();
    var url = URL.createObjectURL(blob);
    var a = new Audio(url);
    cur = a;
    a.onended = function () { URL.revokeObjectURL(url); if (cur === a) cur = null; };
    return a.play();
  }
  function clipBlob(person, s, layer) {
    return tx('clips', 'readonly', function (st) { return st.get(clipKey(person, s.id, layer)); }).then(function (rec) {
      if (rec) return rec.blob;
      return defaultBlob(s, layer);
    });
  }
  function ensureVoice() {
    if (VoiceLive.ready()) return Promise.resolve();
    if (!voiceP) {
      setStatus('Loading the voice…');
      voiceP = VoiceLive.load('wasm', function (got, all) { setStatus('Loading the voice… ' + pct(got, all)); })
        .then(function () { setStatus(''); updateVoiceState(); })
        .catch(function (e) { voiceP = null; setStatus(''); throw e; });
    }
    return voiceP;
  }
  // A made default clip: Kokoro speaks the saying with the layer's speed and loudness, then the WAV is kept on the device.
  function defaultBlob(s, layer) {
    var key = layer + '|' + s.text;
    var L = layerOf(layer);
    return tx('defaults', 'readonly', function (st) { return st.get(key); }).then(function (rec) {
      if (rec) return rec.blob;
      return ensureVoice().then(function () {
        setStatus('Making the voice for this saying…');
        return VoiceLive.generate(s.text, VOICE, L.speed);
      }).then(function (out) {
        var blob = wavBlob(out.audio, out.rate, L.gain);
        return tx('defaults', 'readwrite', function (st) { return st.put({ blob: blob, made: Date.now() }, key); })
          .then(function () { setStatus(''); return blob; });
      });
    });
  }
  function playSaying(id, btn) {
    var s = sayingOf(id);
    if (!s) return;
    if (btn) { btn.classList.add('on'); setTimeout(function () { btn.classList.remove('on'); }, 700); }
    var person = state.current, layer = state.layer;
    clipBlob(person, s, layer).then(play).then(function () { setStatus(''); }).catch(function (e) {
      setStatus('');
      showError(e);
    });
  }

  // 16-bit mono WAV from Kokoro's samples, with the layer's loudness applied.
  function wavBlob(samples, rate, gain) {
    var n = samples.length;
    var buf = new ArrayBuffer(44 + n * 2);
    var v = new DataView(buf);
    function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) {
      var x = Math.max(-1, Math.min(1, samples[i] * gain));
      v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
    }
    return new Blob([buf], { type: 'audio/wav' });
  }

  /* ---------- Layers and people (top of the page) ---------- */
  function updateLayers() {
    document.querySelectorAll('#pager .dot').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.layer === state.layer));
    });
  }
  function setLayer(id) {
    state.layer = id; save(); updateLayers(); refreshDots();
  }
  function stepLayer(step) {
    var i = LAYERS.map(function (l) { return l.id; }).indexOf(state.layer);
    var n = Math.max(0, Math.min(LAYERS.length - 1, i + step));
    if (n !== i) setLayer(LAYERS[n].id);
  }
  function updatePerson() {
    var p = personOf(state.current);
    $('#profileIcon').textContent = p.icon;
    $('#profileName').textContent = p.name;
  }
  function openSheet(el) { el.hidden = false; $('#sheetBg').hidden = false; }
  function closeAll() {
    boothStop();
    ['#profileSheet', '#booth', '#drawer'].forEach(function (s) { $(s).hidden = true; });
    $('#sheetBg').hidden = true;
  }
  function renderProfileSheet() {
    var list = $('#profileList');
    list.innerHTML = '';
    activePeople().forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'choice';
      b.setAttribute('aria-pressed', String(p.id === state.current));
      b.innerHTML = '<span class="ico"></span><span class="nm"></span>';
      b.querySelector('.ico').textContent = p.icon;
      b.querySelector('.nm').textContent = p.name;
      b.addEventListener('click', function () {
        state.current = p.id; save(); updatePerson(); closeAll(); refreshDots();
      });
      list.appendChild(b);
    });
  }

  /* ---------- Sound booth ---------- */
  function renderBooth() {
    var people = $('#boothProfiles');
    people.innerHTML = '';
    activePeople().forEach(function (p) {
      var b = document.createElement('button');
      b.className = 'choice';
      b.setAttribute('aria-pressed', String(p.id === boothSel.person));
      b.innerHTML = '<span class="ico"></span><span class="nm"></span>';
      b.querySelector('.ico').textContent = p.icon;
      b.querySelector('.nm').textContent = p.name;
      b.addEventListener('click', function () { boothSel.person = p.id; renderBooth(); });
      people.appendChild(b);
    });

    var sel = $('#boothSaying');
    sel.innerHTML = '';
    state.sayings.forEach(function (s) {
      var o = document.createElement('option');
      o.value = s.id; o.textContent = s.emoji + ' ' + s.text;
      if (s.id === boothSel.saying) o.selected = true;
      sel.appendChild(o);
    });

    var lays = $('#boothLayers');
    lays.innerHTML = '';
    LAYERS.forEach(function (l) {
      var b = document.createElement('button');
      b.className = 'choice';
      b.textContent = l.label;
      b.setAttribute('aria-pressed', String(l.id === boothSel.layer));
      b.addEventListener('click', function () { boothSel.layer = l.id; renderBooth(); });
      lays.appendChild(b);
    });
    setBoothRecording(!!rec);
  }
  function setBoothRecording(on) {
    var b = $('#recBtn');
    b.textContent = on ? '■ Stop' : '● Start';
    b.classList.toggle('live', on);
  }
  function setBoothStatus(t) { $('#boothStatus').textContent = t || ''; }

  function boothStart() {
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      showError('This browser cannot record. Try Safari on the iPad or Chrome.');
      return;
    }
    var target = { p: boothSel.person, s: boothSel.saying, l: boothSel.layer };
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recStream = stream;
      recChunks = [];
      recTarget = target;
      rec = new MediaRecorder(stream);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
      rec.onstop = function () {
        var blob = new Blob(recChunks, { type: rec.mimeType || 'audio/webm' });
        stream.getTracks().forEach(function (t) { t.stop(); });
        var t2 = recTarget;
        rec = null; recStream = null;
        setBoothRecording(false);
        if (blob.size === 0) { setBoothStatus('Nothing was recorded. Try again.'); return; }
        tx('clips', 'readwrite', function (st) { return st.put({ blob: blob, made: Date.now() }, clipKey(t2.p, t2.s, t2.l)); })
          .then(function () {
            setBoothStatus('Saved for ' + personOf(t2.p).name + ' ✓');
            refreshDots();
            // Signed in as this person: also send the recording to the family database.
            if (signedIn() && t2.p === fam().memberId()) {
              setBoothStatus('Saved for ' + personOf(t2.p).name + ' · sending…');
              return fam().uploadClip(t2.p, t2.s, t2.l, blob).then(function () {
                setBoothStatus('Saved for ' + personOf(t2.p).name + ' and sent to the family database ✓');
              });
            }
          }).catch(function (e) { setBoothStatus(''); showError(e); });
      };
      rec.start();
      setBoothRecording(true);
      setBoothStatus('Recording… tap ■ to stop.');
    }).catch(function (e) { showError('Microphone: ' + e.message); });
  }
  function boothStop() {
    if (rec && rec.state !== 'inactive') rec.stop();
  }
  function boothHear() {
    var s = sayingOf(boothSel.saying);
    if (!s) return;
    clipBlob(boothSel.person, s, boothSel.layer).then(play).catch(showError);
  }

  /* ---------- ⚙️ drawer ---------- */
  function renderPeople() {
    var list = $('#peopleList');
    list.innerHTML = '';
    var fromFamily = signedIn();
    $('#addPerson').hidden = fromFamily;
    $('#peopleHint').textContent = fromFamily
      ? 'Names and icons come from the family database. Recordings are kept for each person.'
      : 'Add a name for each person. Sign in to the family database to use the family names.';
    activePeople().forEach(function (p) {
      var row = document.createElement('div'); row.className = 'row';
      var ic = document.createElement('span'); ic.textContent = p.icon; ic.style.fontSize = '1.6rem';
      var nm = document.createElement('input'); nm.className = 'pick'; nm.value = p.name; nm.maxLength = 20;
      nm.setAttribute('aria-label', 'Name');
      nm.readOnly = fromFamily;
      row.appendChild(ic); row.appendChild(nm);
      if (!fromFamily) {
        nm.addEventListener('change', function () { p.name = nm.value.trim() || p.name; save(); updatePerson(); renderPeople(); });
        var del = document.createElement('button'); del.className = 'delBtn'; del.textContent = '✕'; del.setAttribute('aria-label', 'Remove ' + p.name);
        del.addEventListener('click', function () {
          if (state.people.length <= 1) { showError('Keep at least one person.'); return; }
          state.people = state.people.filter(function (x) { return x.id !== p.id; });
          if (state.current === p.id) state.current = state.people[0].id;
          save(); updatePerson(); renderPeople(); refreshDots();
        });
        row.appendChild(del);
      }
      list.appendChild(row);
    });
  }

  function renderSayings() {
    var list = $('#sayingList');
    list.innerHTML = '';
    state.sayings.forEach(function (s) {
      var row = document.createElement('div'); row.className = 'row';
      var em = document.createElement('input'); em.className = 'emojiIn'; em.value = s.emoji; em.maxLength = 4;
      em.setAttribute('aria-label', 'Emoji');
      em.addEventListener('change', function () { s.emoji = em.value.trim() || s.emoji; saveSayings(); });
      var tx_ = document.createElement('input'); tx_.className = 'pick'; tx_.value = s.text; tx_.maxLength = 60;
      tx_.setAttribute('aria-label', 'Saying');
      tx_.addEventListener('change', function () { s.text = tx_.value.trim() || s.text; saveSayings(); });
      row.appendChild(em); row.appendChild(tx_);
      if (!s.stock) {
        var del = document.createElement('button'); del.className = 'delBtn'; del.textContent = '✕'; del.setAttribute('aria-label', 'Remove saying');
        del.addEventListener('click', function () {
          state.sayings = state.sayings.filter(function (x) { return x.id !== s.id; });
          saveSayings();
        });
        row.appendChild(del);
      }
      list.appendChild(row);
    });
  }
  function saveSayings() {
    save(); renderSayings(); renderGrid();
  }

  function updateVoiceState() {
    $('#voiceState').textContent = VoiceLive.ready()
      ? 'Default voice is ready on this device.'
      : 'Not loaded in this session yet. Saved clips still play.';
  }

  /* ---------- Family database ---------- */
  function setFamState(text) { $('#famState').textContent = text || ''; }
  function applyFamily() {
    var st = fam() ? fam().status() : 'guest';
    var out = st === 'guest' || st === 'error';
    $('#famSignedOut').hidden = !out;
    $('#famSignedIn').hidden = out;
    if (st === 'member') setFamState('Signed in. Sync keeps the sayings and recordings on the family database.');
    else if (st === 'not-linked') setFamState(fam().error());
    else if (st === 'error') setFamState('Could not sign in: ' + fam().error());
    else setFamState('Not signed in: this device only.');
    if (st === 'member') {
      if (!activePeople().some(function (p) { return p.id === state.current; })) {
        state.current = fam().memberId(); save();
      }
      boothSel.person = state.current;
    }
    $('#famSync').disabled = st !== 'member';
    updatePerson(); renderPeople(); refreshDots();
  }
  function syncNow() {
    if (!signedIn()) { showError('Sign in with the family login first.'); return Promise.resolve(); }
    var me = fam().memberId();
    setStatus('Syncing…');
    return fam().pushSayings(state.sayings)
      .then(function () { return fam().pullSayings(); })
      .then(function (rows) {
        if (rows && rows.length) {
          state.sayings = rows.map(function (r) { return { id: r.id, emoji: r.emoji, text: r.text, stock: !!r.stock }; });
          save(); renderSayings(); renderGrid();
        }
        return fam().clipIndex();
      })
      .then(function (index) {
        var remote = {};
        index.forEach(function (r) { remote[clipKey(r.member_id, r.saying_id, r.layer)] = true; });
        return tx('clips', 'readonly', function (st) { return st.getAllKeys(); }).then(function (keys) {
          // Upload this person's local recordings that the database does not have yet.
          var up = keys.filter(function (k) { return k.indexOf(me + '|') === 0 && !remote[k]; }).map(function (k) {
            var parts = k.split('|');
            return function () {
              return tx('clips', 'readonly', function (st) { return st.get(k); })
                .then(function (rec) { return rec && fam().uploadClip(me, parts[1], parts[2], rec.blob); });
            };
          });
          return serial(up).then(function () { return index; });
        });
      })
      .then(function (index) {
        return tx('clips', 'readonly', function (st) { return st.getAllKeys(); }).then(function (keys) {
          var have = {};
          keys.forEach(function (k) { have[k] = true; });
          // Download recordings from the family database that this device does not have yet.
          var down = index.filter(function (r) { return !have[clipKey(r.member_id, r.saying_id, r.layer)]; }).map(function (r) {
            return function () {
              return fam().downloadClip(r.storage_path).then(function (blob) {
                return tx('clips', 'readwrite', function (st) { return st.put({ blob: blob, made: Date.now() }, clipKey(r.member_id, r.saying_id, r.layer)); });
              });
            };
          });
          return serial(down);
        });
      })
      .then(function () { setStatus('Synced ✓ ' + timeNow()); refreshDots(); })
      .catch(function (e) { setStatus(''); showError(e); });
  }
  function checkDb() {
    var list = $('#famCheckList');
    list.innerHTML = '';
    return fam().dbCheck().then(function (rows) {
      rows.forEach(function (r) {
        var li = document.createElement('li');
        li.textContent = (r.ok ? '✅ ' : '❌ ') + r.table + ' · ' + r.message;
        list.appendChild(li);
      });
    });
  }

  /* ---------- Notes for improvement ---------- */
  function renderNotes() {
    var filter = $('#noteFilter').value, list = $('#noteList');
    list.innerHTML = '';
    notes.filter(function (n) { return filter === 'all' || n.status === 'open'; })
      .sort(function (a, b) { return a.at < b.at ? 1 : -1; })
      .forEach(function (n) {
        var li = document.createElement('li');
        var head = (n.status === 'done' ? '✅ ' : '📝 ') + (n.where && n.where.label ? n.where.label + ' · ' : '') +
          new Date(n.at).toLocaleString() + (n.sent ? ' · sent' : '');
        li.textContent = head + '\n' + n.text;
        list.appendChild(li);
      });
  }
  function saveNote() {
    var box = $('#noteText'), text = box.value.trim();
    if (!text) return;
    var p = personOf(state.current);
    var n = {
      id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      at: new Date().toISOString(), status: 'open', text: text, version: VERSION,
      where: { page: 'index.html', item: 'grid', label: 'Grid · ' + state.layer + ' · ' + p.name }
    };
    notes.push(n); saveNotes(); box.value = ''; renderNotes();
    if (signedIn()) {
      fam().sendNote(n).then(function () { n.sent = true; saveNotes(); renderNotes(); })
        .catch(function (e) { showError('Note saved on this device; the family database said: ' + e.message); });
    }
  }
  function renderVersionLog() {
    $('#verNow').textContent = VERSION;
    var list = $('#verList');
    list.innerHTML = '';
    VERSION_LOG.forEach(function (row) {
      var li = document.createElement('li');
      li.textContent = row.v + ' · ' + row.date + ' · ' + row.text;
      list.appendChild(li);
    });
  }

  /* ---------- Wiring ---------- */
  function wire() {
    document.querySelectorAll('#pager .dot').forEach(function (b) {
      b.addEventListener('click', function () { setLayer(b.dataset.layer); });
    });
    // Swipe sideways on the grid or the header to move one layer along the dots.
    var sx = null, sy = null;
    [$('#grid'), $('.top')].forEach(function (el) {
      el.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      el.addEventListener('touchend', function (e) {
        if (sx === null) return;
        var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        sx = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) stepLayer(dx < 0 ? 1 : -1);
      }, { passive: true });
    });
    $('#profileBtn').addEventListener('click', function () { renderProfileSheet(); openSheet($('#profileSheet')); });
    $('#gearBtn').addEventListener('click', function () {
      renderPeople(); renderSayings(); updateVoiceState(); applyFamily(); renderNotes(); renderVersionLog();
      openSheet($('#drawer'));
    });
    $('#sheetBg').addEventListener('click', closeAll);
    document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeAll); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

    $('#openBooth').addEventListener('click', function () {
      boothSel.person = state.current; boothSel.layer = state.layer;
      renderBooth(); setBoothStatus('');
      $('#drawer').hidden = true; openSheet($('#booth'));
    });
    $('#boothClose').addEventListener('click', closeAll);
    $('#boothSaying').addEventListener('change', function (e) { boothSel.saying = e.target.value; });
    $('#recBtn').addEventListener('click', function () { if (rec) boothStop(); else boothStart(); });
    $('#boothHear').addEventListener('click', boothHear);

    $('#addPerson').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#newPerson').value.trim();
      if (!name) return;
      var icon = PERSON_ICONS[state.people.length % PERSON_ICONS.length];
      state.people.push({ id: 'p' + state.nextId++, name: name, icon: icon });
      $('#newPerson').value = '';
      save(); renderPeople(); refreshDots();
    });
    $('#addSaying').addEventListener('submit', function (e) {
      e.preventDefault();
      var text = $('#newText').value.trim();
      if (!text) return;
      var emoji = $('#newEmoji').value.trim() || '⭐';
      state.sayings.push({ id: 'lab' + state.nextId++, emoji: emoji, text: text, stock: false });
      $('#newText').value = ''; $('#newEmoji').value = '';
      saveSayings();
    });

    $('#loadVoice').addEventListener('click', function () {
      ensureVoice().then(function () { setStatus(''); }).catch(function (e) { setStatus(''); showError(e); });
    });
    $('#clearDefaults').addEventListener('click', function () {
      if (!window.confirm('Delete the made default clips? They are made again when needed.')) return;
      tx('defaults', 'readwrite', function (st) { return st.clear(); }).then(function () { setStatus('Default clips cleared.'); }).catch(showError);
    });
    $('#clearClips').addEventListener('click', function () {
      if (!window.confirm('Delete ALL recordings on this device? Recordings already sent to the family database stay there.')) return;
      tx('clips', 'readwrite', function (st) { return st.clear(); }).then(function () { refreshDots(); setStatus('Recordings deleted from this device.'); }).catch(showError);
    });

    // Family database
    $('#famIn').addEventListener('click', function () {
      var email = $('#famEmail').value.trim(), pw = $('#famPass').value;
      if (!email || !pw) { showError('Type the family email and password.'); return; }
      setFamState('Signing in…');
      fam().signIn(email, pw).then(function () {
        $('#famPass').value = '';
        applyFamily();
      }).catch(function (e) {
        $('#famPass').value = '';
        applyFamily();
        showError(e);
      });
    });
    $('#famOut').addEventListener('click', function () {
      fam().signOut();
      if (!state.people.some(function (p) { return p.id === state.current; })) state.current = state.people[0].id;
      save(); applyFamily(); renderSayings(); renderGrid();
      setStatus('Signed out. This device only.');
    });
    $('#famSync').addEventListener('click', syncNow);
    $('#famCheck').addEventListener('click', checkDb);

    $('#showErrors').addEventListener('change', function (e) {
      state.showErrors = e.target.checked; save(); updateErrors();
    });

    // Notes
    $('#noteSave').addEventListener('click', saveNote);
    $('#noteFilter').addEventListener('change', renderNotes);
  }

  function init() {
    updateLayers();
    updatePerson();
    renderGrid();
    updateErrors();
    wire();
    openDB()
      .then(function () { refreshDots(); })
      .catch(function (e) { showError('Could not open saved audio: ' + e.message); });
    if (fam()) {
      fam().init().then(function () {
        if (signedIn()) { state.current = fam().memberId(); save(); }
        updatePerson(); renderGrid(); applyFamily();
      }).catch(function (e) { showError('Family database: ' + e.message); });
    }
    window.ListenDad = { version: VERSION };
  }
  init();
})();
