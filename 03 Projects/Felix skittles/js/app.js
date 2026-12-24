/* The page: photo or drawn cracker in, candy rings, tune strip, piano keys and ⚙️. Rules are in core.js. */
(function () {
  'use strict';
  var F = window.FSK, S = window.FSKSamples, A = window.FSKSound;
  var VERSION = '0.1.2', KEY = 'fsk_settings', TUNE = 'fsk_tune';
  var DEFAULTS = { tempo: 110, volume: 80, low: 1, showErrors: false };
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('stage'), g = canvas.getContext('2d'), errors = [];

  // ---- errors: always kept, shown only on request
  function logError(msg) { errors.push(new Date().toLocaleTimeString() + '  ' + msg); renderErrors(); }
  function renderErrors() {
    $('errorsPanel').hidden = !settings.showErrors;
    $('errorsPanel').textContent = errors.length ? errors.join('\n') : 'No problems so far.';
  }
  var settings = Object.assign({}, DEFAULTS);
  try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { errors.push('Settings could not be read: ' + e.message); }
  window.addEventListener('error', function (e) { logError(e.message); });
  window.addEventListener('unhandledrejection', function (e) { logError(String(e.reason && e.reason.message || e.reason)); });
  function keep(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { logError('Could not save: ' + e.message); } }

  // ---- what is on screen
  var state = { picture: document.createElement('canvas'), candies: [], d: S.d, lineY: null, sample: -1 };
  var past = [], playing = false, playToken = 0, timers = [], beatNow = -1, picking = null;

  function arrangement() { return F.arrange(state.candies, state.d, { low: !!+settings.low, lineY: state.lineY }); }
  function say(text) { $('msg').textContent = text; }
  function saveTune() {
    keep(TUNE, { candies: state.candies, d: state.d, lineY: state.lineY, sample: state.sample, aspect: state.picture.height / state.picture.width });
  }
  function remember() {
    past.push({ picture: state.picture, candies: state.candies.map(function (c) { return Object.assign({}, c); }), d: state.d, lineY: state.lineY, sample: state.sample });
    if (past.length > 40) past.shift();
  }
  function changed() { saveTune(); render(); }
  function undo() {
    if (!past.length) return;
    stop(); closePicker();
    Object.assign(state, past.pop());
    changed(); say('Undone.');
  }

  function loadSample(i) {
    state.sample = i; state.lineY = null;
    state.picture = S.draw(document.createElement('canvas'), S.list[i].items, S.d);
    var found = read(state.picture);
    state.candies = found.candies; state.d = found.d || S.d;
  }
  // Read the candy from the drawn or photographed picture, the same way for both.
  function read(picture) {
    var data = picture.getContext('2d').getImageData(0, 0, picture.width, picture.height).data;
    return F.findCandies(data, picture.width, picture.height);
  }
  function loadPhoto(file) {
    var url = URL.createObjectURL(file), img = new Image();
    say('Looking for candy…');
    img.onload = function () {
      var k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      stop(); closePicker(); remember();
      var found = read(c);
      state.picture = c; state.candies = found.candies; state.d = found.d || 0.075; state.lineY = null; state.sample = -1;
      changed();
      say(found.candies.length ? 'Found ' + found.candies.length + '. Tap one to fix it, or tap an empty spot to add one.'
        : 'No candy found. Try more light and get closer, or tap the picture to add candy.');
    };
    img.onerror = function () { URL.revokeObjectURL(url); say('That picture could not be opened.'); logError('Picture not opened: ' + file.type); };
    img.src = url;
  }

  // ---- drawing
  function ringRadius() { return Math.max(18, state.d * canvas.width / 2 * 1.12); }
  function render() {
    var a = arrangement(), w = state.picture.width, h = state.picture.height;
    canvas.width = w; canvas.height = h;
    g.drawImage(state.picture, 0, 0);
    var low = !!+settings.low && state.candies.length > 0;
    if (low) {
      g.save(); g.strokeStyle = '#2f2d3d'; g.lineWidth = 3; g.setLineDash([14, 12]);
      g.beginPath(); g.moveTo(0, a.lineY * w); g.lineTo(w, a.lineY * w); g.stroke(); g.restore();
    }
    $('handle').hidden = !low;
    if (low) $('handle').style.top = (Math.min(1, Math.max(0, a.lineY * w / h)) * 100) + '%';
    var r = ringRadius();
    a.beats.forEach(function (notes, i) {
      notes.forEach(function (n) {
        var x = n.candy.x * w, y = n.candy.y * w, on = i === beatNow;
        g.lineWidth = on ? 14 : 8; g.strokeStyle = on ? '#fff' : '#2f2d3d'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
        g.lineWidth = 4; g.strokeStyle = F.BY_ID[n.colour].ui; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
        var br = Math.max(15, r * 0.55), bx = x + r * 0.75, by = y - r * 0.85;
        g.fillStyle = F.BY_ID[n.colour].ui; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
        g.lineWidth = 3; g.strokeStyle = '#2f2d3d'; g.stroke();
        g.fillStyle = '#2f2d3d'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 ' + Math.round(br * 1.15) + 'px system-ui, sans-serif';
        g.fillText(F.BY_ID[n.colour].note + (n.low ? '▾' : ''), bx, by + 1);
      });
    });
    renderStrip(a); renderPiano(a);
    $('undo').disabled = !past.length;
    $('play').textContent = playing ? '■ Stop' : '▶ Play';
  }
  function renderStrip(a) {
    var strip = $('strip'); strip.textContent = '';
    a.beats.forEach(function (notes, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'beat' + (i === beatNow ? ' now' : '');
      b.setAttribute('aria-label', 'Beat ' + (i + 1) + ': ' + notes.map(function (n) { return n.name; }).join(' and '));
      notes.forEach(function (n) {
        var s = document.createElement('span'); s.style.background = F.BY_ID[n.colour].ui;
        s.textContent = F.BY_ID[n.colour].note + (n.low ? '▾' : ''); b.appendChild(s);
      });
      b.addEventListener('click', function () { sound(notes); });
      strip.appendChild(b);
    });
    var now = strip.querySelector('.now');
    if (now) strip.scrollLeft = now.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + now.clientWidth / 2;
  }

  // ---- piano: two octaves, C3 to B4
  var keys = {}, STEPS = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
  function buildPiano() {
    var box = $('piano'), whites = 0;
    for (var m = 48; m <= 71; m++) {
      (function (m) {
        var step = m % 12, k = document.createElement('button'), name = STEPS[step];
        k.type = 'button'; k.tabIndex = -1;
        if (name) {
          k.className = 'white'; k.setAttribute('aria-label', name + (Math.floor(m / 12) - 1));
          var colour = F.COLOURS.filter(function (c) { return c.step === step; })[0];
          if (colour) { var i = document.createElement('i'); i.style.background = colour.ui; k.appendChild(i); }
          if (m === 60) { var t = document.createElement('b'); t.textContent = 'C'; k.appendChild(t); }
          whites++;
        } else {
          k.className = 'black'; k.setAttribute('aria-label', 'black key');
          k.style.left = 'calc(' + (whites / 14 * 100) + '% - 2.3%)';
        }
        k.addEventListener('pointerdown', function () { sound([{ midi: m }]); });
        keys[m] = k; box.appendChild(k);
      })(m);
    }
  }
  function renderPiano(a) {
    var used = {}, lit = {};
    a.beats.forEach(function (notes, i) { notes.forEach(function (n) { used[n.midi] = 1; if (i === beatNow) lit[n.midi] = F.BY_ID[n.colour].ui; }); });
    Object.keys(keys).forEach(function (m) {
      var i = keys[m].querySelector('i'); if (i) i.className = used[m] ? 'used' : '';
      keys[m].classList.toggle('lit', !!lit[m]);
      if (keys[m].className.indexOf('white') === 0) keys[m].style.background = lit[m] || '#fff';
    });
  }

  // ---- sound
  function sound(notes) {
    A.start().then(function () { notes.forEach(function (n) { A.note(n.midi); }); }).catch(function (e) { say('No sound here.'); logError(e.message); });
  }
  function stop() {
    playToken++; timers.forEach(clearTimeout); timers = []; A.stopAll();
    playing = false; beatNow = -1;
  }
  function play() {
    if (playing) { stop(); render(); return; }
    var a = arrangement();
    if (!a.beats.length) { say('Add some candy first.'); return; }
    closePicker();
    playing = true; var token = ++playToken; render();
    A.start().then(function () {
      if (token !== playToken) return;
      var gap = 60 / settings.tempo, t0 = A.now() + 0.1;
      a.beats.forEach(function (notes, i) {
        notes.forEach(function (n) { A.note(n.midi, t0 + i * gap); });
        timers.push(setTimeout(function () { beatNow = i; render(); }, (0.1 + i * gap) * 1000));
      });
      timers.push(setTimeout(function () { stop(); render(); }, (0.1 + a.beats.length * gap + 0.5) * 1000));
    }).catch(function (e) { stop(); render(); say('No sound here.'); logError(e.message); });
  }

  // ---- for checking: the picture with its rings, and the reading in words, to paste back into a chat
  function reportText() {
    var a = arrangement(), w = state.picture.width, h = state.picture.height, candy = [];
    a.beats.forEach(function (notes, i) {
      notes.forEach(function (n) {
        candy.push('#' + (i + 1) + ' ' + n.colour + ' (' + Math.round(n.candy.x * 100) + '%, ' + Math.round(n.candy.y * 100) + '%) ' + n.name);
      });
    });
    return [
      'Skittle Piano ' + VERSION + ' · ' + (state.sample < 0 ? 'photo' : 'drawn cracker ' + (state.sample + 1)) + ' · ' + state.candies.length + ' candy · picture ' + w + '×' + h,
      'Notes, left to right: ' + (a.beats.length ? a.beats.map(function (notes) { return notes.map(function (n) { return n.name; }).join('+'); }).join('  ') : 'none'),
      'Middle C line at ' + Math.round(a.lineY * 100) + '% down. Candy width ' + Math.round(state.d * 100) + '% of the picture. Low notes ' + (+settings.low ? 'on' : 'off') + '. Reader: fixed colour rules.',
      'Candy, in order (colour, x, y, note): ' + (candy.length ? candy.join('; ') : 'none') + '.'
    ].join('\n');
  }
  function wrapLines(g, text, maxW) {
    var out = [], line = '';
    text.split(' ').forEach(function (word) {
      var next = line ? line + ' ' + word : word;
      if (line && g.measureText(next).width > maxW) { out.push(line); line = word; } else line = next;
    });
    if (line) out.push(line);
    return out;
  }
  // The rings are already drawn on the canvas, so the picture is that canvas with the reading underneath.
  function compiled() {
    var src = canvas, w = src.width, size = Math.max(14, Math.round(w / 42)), pad = Math.round(size * 0.9), step = size * 1.4;
    var out = document.createElement('canvas'), g = out.getContext('2d');
    g.font = '600 ' + size + 'px system-ui, sans-serif';
    var lines = [];
    reportText().split('\n').forEach(function (l) { lines = lines.concat(wrapLines(g, l, w - 2 * pad)); });
    out.width = w; out.height = src.height + Math.round(pad * 2 + lines.length * step);
    g = out.getContext('2d');
    g.fillStyle = '#fffdf7'; g.fillRect(0, 0, out.width, out.height);
    g.drawImage(src, 0, 0);
    g.fillStyle = '#2f2d3d'; g.textBaseline = 'top'; g.font = '600 ' + size + 'px system-ui, sans-serif';
    lines.forEach(function (l, i) { g.fillText(l, pad, src.height + pad + i * step); });
    return out;
  }
  function stamp() { return new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'); }
  function saveFile(pic) {
    var a = document.createElement('a');
    a.href = pic.toDataURL('image/png'); a.download = 'skittle-piano-' + stamp() + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    say('Saved the picture. Send the file in the chat.');
  }
  // Copy inside the tap itself (iPhone needs that): the picture is made in a promise, not before the tap.
  function copyPicture() {
    var pic = compiled(), report = reportText();
    if (!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem)) { saveFile(pic); return; }
    function picture() { return new Promise(function (ok, no) { pic.toBlob(function (b) { b ? ok(b) : no(new Error('picture was not made')); }, 'image/png'); }); }
    navigator.clipboard.write([new ClipboardItem({ 'image/png': picture(), 'text/plain': Promise.resolve(new Blob([report], { type: 'text/plain' })) })])
      .then(function () { say('Copied the picture and the reading. Paste them into the chat.'); }, function (e) {
        logError('Copy with the reading failed: ' + e.message);
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': picture() })])
          .then(function () { say('Copied the picture. Paste it into the chat.'); });
      })
      .catch(function (e) { logError('Copy failed: ' + e.message); say('Could not copy here. Use Save picture instead.'); });
  }
  $('copyPicture').addEventListener('click', copyPicture);
  $('savePicture').addEventListener('click', function () { saveFile(compiled()); });

  // ---- fixing and adding candy
  function openPicker(index, at) {
    picking = { index: index, at: at };
    $('pickRemove').hidden = index < 0;
    $('picker').hidden = false;
  }
  function closePicker() { picking = null; $('picker').hidden = true; }
  F.COLOURS.forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'pick'; b.style.background = c.ui; b.textContent = c.note;
    b.setAttribute('aria-label', c.id + ', ' + c.note);
    b.addEventListener('click', function () {
      if (!picking) return;
      stop(); remember();
      if (picking.index < 0) state.candies.push({ x: picking.at.x, y: picking.at.y, colour: c.id });
      else state.candies[picking.index].colour = c.id;
      closePicker(); changed();
      sound([{ midi: 60 + c.step }]);
    });
    $('pickColours').appendChild(b);
    var li = document.createElement('li'), dot = document.createElement('span');
    dot.style.background = c.ui; li.appendChild(dot);
    li.appendChild(document.createTextNode(c.id + ' = ' + c.note + ' (' + c.solfa + ')'));
    $('colourKey').appendChild(li);
  });
  $('pickRemove').addEventListener('click', function () {
    if (!picking || picking.index < 0) return;
    stop(); remember(); state.candies.splice(picking.index, 1); closePicker(); changed();
  });
  $('pickClose').addEventListener('click', closePicker);
  canvas.addEventListener('click', function (e) {
    var box = canvas.getBoundingClientRect(), k = canvas.width / (box.width - 6);   // 3 px border each side
    var x = (e.clientX - box.left - 3) * k, y = (e.clientY - box.top - 3) * k, w = canvas.width;
    var best = -1, dist = Math.max(ringRadius(), 24 * k);
    state.candies.forEach(function (c, i) { var d = Math.hypot(c.x * w - x, c.y * w - y); if (d < dist) { dist = d; best = i; } });
    openPicker(best, { x: x / w, y: y / w });
    if (best >= 0) {
      var note = null;
      arrangement().beats.forEach(function (notes) { notes.forEach(function (n) { if (n.candy === state.candies[best]) note = n; }); });
      if (note) sound([note]);
    }
  });

  // ---- the middle C line
  var drag = null, handle = $('handle');
  handle.addEventListener('pointerdown', function (e) {
    e.preventDefault(); stop(); remember();
    drag = { moved: false }; handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var box = canvas.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
    state.lineY = f * state.picture.height / state.picture.width; drag.moved = true; render();
  });
  function endDrag() { if (!drag) return; if (!drag.moved) past.pop(); drag = null; changed(); }
  handle.addEventListener('pointerup', endDrag);
  handle.addEventListener('pointercancel', endDrag);
  handle.addEventListener('keydown', function (e) {
    var step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    e.preventDefault(); stop(); remember(); state.lineY = arrangement().lineY + step * state.d / 2; changed();
  });

  // ---- buttons and ⚙️
  $('file').addEventListener('change', function () { if (this.files[0]) loadPhoto(this.files[0]); this.value = ''; });
  $('try').addEventListener('click', function () {
    stop(); closePicker(); remember();
    loadSample((state.sample + 1) % S.list.length);
    changed(); say(S.list[state.sample].name + '. Press Play.');
  });
  $('play').addEventListener('click', play);
  $('undo').addEventListener('click', undo);
  $('tempo').addEventListener('input', function () { settings.tempo = +this.value; keep(KEY, settings); if (playing) { stop(); render(); } });
  $('volume').addEventListener('input', function () { settings.volume = +this.value; keep(KEY, settings); A.volume(settings.volume / 100); });
  function renderSettings() {
    document.querySelectorAll('.seg').forEach(function (seg) {
      var v = String(+settings[seg.dataset.key]);
      seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', String(b.dataset.v === v)); });
    });
    $('showErrors').checked = !!settings.showErrors;
    $('tempo').value = settings.tempo; $('volume').value = settings.volume;
    renderErrors();
  }
  document.querySelectorAll('.seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      settings[b.parentElement.dataset.key] = +b.dataset.v; keep(KEY, settings); stop(); renderSettings(); render();
    });
  });
  $('showErrors').addEventListener('change', function () { settings.showErrors = this.checked; keep(KEY, settings); renderErrors(); });
  function setOpen(open) { $('drawer').hidden = !open; $('gear').setAttribute('aria-expanded', String(open)); if (open) closePicker(); }
  $('gear').addEventListener('click', function () { setOpen($('drawer').hidden); });
  $('closeDrawer').addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setOpen(false); closePicker(); } });
  // Wake the sound on every finger-up, click and key, and when the page comes back.
  ['touchend', 'pointerup', 'mousedown', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { A.wake(); }, { capture: true, passive: true }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) A.wake(); });
  $('testSound').addEventListener('click', function () {
    sound([{ midi: 60 }]);
    setTimeout(function () {
      var s = A.status();
      $('soundState').textContent = 'Engine ' + s.state + ', ' + s.loaded + ' of 12 notes' + (s.playback ? ', set to play even on silent.' : '.') + ' Still nothing? Volume up, silent mode off.';
    }, 900);
  });

  // ---- start: the saved tune, or the first drawn cracker
  $('version').textContent = VERSION;
  buildPiano();
  A.volume(settings.volume / 100);
  A.onError(logError);
  A.build().catch(function (e) { logError(e.message); });
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(TUNE) || 'null'); } catch (e) { logError('Saved tune could not be read: ' + e.message); }
  if (saved && Array.isArray(saved.candies) && saved.candies.every(function (c) { return F.BY_ID[c.colour]; })) {
    state.candies = saved.candies; state.d = saved.d; state.lineY = saved.lineY; state.sample = saved.sample;
    state.picture = S.draw(document.createElement('canvas'), saved.candies, saved.d, saved.aspect);
    say('Your last tune. Press Play.');
  } else {
    loadSample(0);
    say('Press Play, or take a photo of your candy.');
  }
  renderSettings(); render();

  window.FSKApp = {
    version: VERSION,
    beats: function () { return arrangement().beats.map(function (n) { return n.map(function (x) { return x.name; }).join('+'); }); },
    where: function () { return { page: 'index.html', item: state.sample < 0 ? 'photo' : 'sample-' + state.sample, label: state.candies.length + ' candies' }; },
    state: function () { return { candies: state.candies.length, playing: playing, beat: beatNow, errors: errors.length }; },
    read: read,
    logError: logError
  };
})();
