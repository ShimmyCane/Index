/* The page: photo or drawn cracker in, candy rings, tune strip, piano keys and ⚙️. Rules are in core.js. */
(function () {
  'use strict';
  var F = window.FSK, S = window.FSKSamples, A = window.FSKSound;
  var VERSION = '0.5.0', KEY = 'fsk_settings', TUNE = 'fsk_tune';
  var DEFAULTS = { tempo: 110, volume: 80, low: 1, mode: 'skittles', times: 1, showErrors: false };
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
  var state = { picture: document.createElement('canvas'), candies: [], d: S.d, lineY: null, sample: -1, tune: null };
  // state.tune: a tune that no longer follows the picture (from a link, or being built). Lists of midi numbers.
  var building = false, chord = false;
  var past = [], playing = false, playToken = 0, timers = [], beatNow = -1, picking = null;

  function arrangement() { return F.arrange(state.candies, state.d, { low: !!+settings.low, lineY: state.lineY, mode: settings.mode }); }
  // One time through: the built tune if there is one, else what the picture says.
  function once(a) {
    if (!state.tune) return a.beats;
    return state.tune.map(function (notes) { return notes.map(function (m) { return F.noteOf(m, settings.mode); }); });
  }
  // The song is that, `times` times.
  function song(a) {
    var out = [], one = once(a), n = Math.max(1, +settings.times || 1);
    for (var i = 0; i < n; i++) out = out.concat(one);
    return out;
  }
  function midisOf(beats) { return beats.map(function (notes) { return notes.map(function (n) { return n.midi; }); }); }
  // A new picture replaces the tune, or while building is added to its end.
  function takeIn() { state.tune = building ? (state.tune || []).concat(midisOf(arrangement().beats)) : null; }
  function say(text) { $('msg').textContent = text; }
  function saveTune() {
    keep(TUNE, { tune: state.tune, candies: state.candies, d: state.d, lineY: state.lineY, sample: state.sample, aspect: state.picture.height / state.picture.width });
  }
  function remember() {
    past.push({ picture: state.picture, candies: state.candies.map(function (c) { return Object.assign({}, c); }), d: state.d, lineY: state.lineY, sample: state.sample, tune: state.tune });
    if (past.length > 40) past.shift();
  }
  function changed() { saveTune(); render(); }
  function undo() {
    if (!past.length) return;
    stop(); stopLive(); closePicker();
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
    return F.read(data, picture.width, picture.height, settings.mode);
  }
  // A picture and its reading become the tune.
  function adopt(picture, found) {
    state.picture = picture; state.candies = found.candies; state.d = found.d || 0.075; state.lineY = null; state.sample = -1;
    takeIn(); changed();
    say(found.candies.length ? (building ? 'Added ' + found.candies.length + ' to your tune.' : 'Found ' + found.candies.length + '. Tap one to fix it, or tap an empty spot to add one.')
      : 'Nothing found. Leave gaps between them, add light, get closer, or tap the picture to add.');
  }
  function loadPhoto(file) {
    var url = URL.createObjectURL(file), img = new Image();
    say('Looking for candy…');
    img.onload = function () {
      var k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      stop(); stopLive(); closePicker(); remember();
      adopt(c, read(c));
    };
    img.onerror = function () { URL.revokeObjectURL(url); say('That picture could not be opened.'); logError('Picture not opened: ' + file.type); };
    img.src = url;
  }

  // ---- drawing
  function ringRadius(d) { return Math.max(18, (d || state.d) * canvas.width / 2 * 1.12); }
  // The middle C line and a ringed, lettered circle on every candy.
  function drawMarks(a, d, w, lit) {
    if ((+settings.low || settings.mode === 'shapes') && a.beats.length) {
      g.save(); g.strokeStyle = '#2f2d3d'; g.lineWidth = 3; g.setLineDash([14, 12]);
      g.beginPath(); g.moveTo(0, a.lineY * w); g.lineTo(w, a.lineY * w); g.stroke(); g.restore();
    }
    var r = ringRadius(d);
    a.beats.forEach(function (notes, i) {
      notes.forEach(function (n) {
        var x = n.candy.x * w, y = n.candy.y * w, on = i === lit;
        g.lineWidth = on ? 14 : 8; g.strokeStyle = on ? '#fff' : '#2f2d3d'; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
        g.lineWidth = 4; g.strokeStyle = F.BY_ID[n.colour].ui; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
        var br = Math.max(15, r * 0.55), bx = x + r * 0.75, by = y - r * 0.85;
        g.fillStyle = F.BY_ID[n.colour].ui; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
        g.lineWidth = 3; g.strokeStyle = '#2f2d3d'; g.stroke();
        g.fillStyle = '#2f2d3d'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 ' + Math.round(br * 1.15) + 'px system-ui, sans-serif';
        g.fillText(n.letter + n.mark, bx, by + 1);
      });
    });
  }
  function render() {
    var a = arrangement(), w = state.picture.width, h = state.picture.height;
    document.querySelector('.stageRow').hidden = !!state.tune && !cam;
    if (!cam && !state.tune) {
      canvas.width = w; canvas.height = h;
      g.drawImage(state.picture, 0, 0);
      drawMarks(a, state.d, w, beatNow < 0 ? -1 : beatNow % a.beats.length);
    }
    var low = !cam && !state.tune && (!!+settings.low || settings.mode === 'shapes') && state.candies.length > 0;
    $('handle').hidden = !low;
    if (low) $('handle').style.top = (Math.min(1, Math.max(0, a.lineY * w / h)) * 100) + '%';
    renderStrip(a); renderPiano(a);
    $('undo').disabled = !past.length;
    $('play').textContent = playing ? '■ Stop' : '▶ Play';
  }
  function renderStrip(a) {
    var strip = $('strip'), at = strip.scrollLeft; strip.textContent = '';
    song(a).forEach(function (notes, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'beat' + (i === beatNow ? ' now' : '');
      b.setAttribute('aria-label', 'Beat ' + (i + 1) + ': ' + (notes.map(function (n) { return n.name; }).join(' and ') || 'rest'));
      if (!notes.length) b.textContent = '–';
      notes.forEach(function (n) {
        var s = document.createElement('span'); s.style.background = F.BY_ID[n.colour].ui;
        s.textContent = n.letter + n.mark; b.appendChild(s);
      });
      b.addEventListener('click', function () { sound(notes); });
      strip.appendChild(b);
    });
    var now = strip.querySelector('.now');
    if (now) strip.scrollLeft = now.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + now.clientWidth / 2;
    else strip.scrollLeft = at;
    showScroll();
  }

  // A slider under the tune, for when it is longer than the screen.
  function showScroll() {
    var strip = $('strip'), room = strip.scrollWidth - strip.clientWidth;
    $('scroll').hidden = room <= 2;
    if (room > 2) { $('scroll').max = room; $('scroll').value = strip.scrollLeft; }
  }
  $('scroll').addEventListener('input', function () { $('strip').scrollLeft = +this.value; });
  $('strip').addEventListener('scroll', function () { $('scroll').value = this.scrollLeft; });
  window.addEventListener('resize', showScroll);
  $('times').addEventListener('input', function () {
    settings.times = +this.value; keep(KEY, settings); $('timesText').textContent = '×' + settings.times;
    stop(); render();
  });

  // The camera picture, turned by quarter turns, drawn onto a canvas of the matching shape.
  var turn = 0;
  function drawVideo(to, video, w, h) {
    var c = to.getContext('2d'), side = turn % 180 !== 0;
    if (to.width !== w || to.height !== h) { to.width = w; to.height = h; }
    c.save(); c.translate(w / 2, h / 2); c.rotate(turn * Math.PI / 180);
    c.drawImage(video, -(side ? h : w) / 2, -(side ? w : h) / 2, side ? h : w, side ? w : h);
    c.restore();
  }
  $('turn').addEventListener('click', function () { turn = (turn + 90) % 360; if (cam) { cam.shot = null; $('snap').disabled = true; } });

  // ---- live camera: show the video, read it a few times a second, Snap keeps the frame that was read
  var cam = null, camTry = 0;
  function startLive() {
    if (cam) return;
    stop(); closePicker();
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { say('No camera here. Use Photo instead.'); return; }
    var mine = ++camTry;
    say('Opening the camera…');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, aspectRatio: { ideal: 16 / 9 } }, audio: false })
      .then(function (stream) {
        if (mine !== camTry) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        var video = $('video');
        video.srcObject = stream;
        cam = { stream: stream, frame: document.createElement('canvas'), shot: null, found: null, timer: 0, raf: 0 };
        $('liveRow').hidden = false; $('snap').disabled = true; document.body.classList.add('live');
        render();
        video.play().catch(function (e) { logError('Video did not start: ' + e.message); });
        drawLive(); readLive();
      })
      .catch(function (e) { say('The camera did not open. Allow it, or use Photo.'); logError('Camera: ' + e.name + ' ' + e.message); });
  }
  function drawLive() {
    if (!cam) return;
    var video = $('video');
    if (video.videoWidth && cam.shot) {
      var w = cam.shot.width, h = cam.shot.height;
      drawVideo(canvas, video, w, h);
      drawMarks(F.arrange(cam.found.candies, cam.found.d || 0.075, { low: !!+settings.low, mode: settings.mode }), cam.found.d, w, -1);
    }
    cam.raf = requestAnimationFrame(drawLive);
  }
  function readLive() {
    if (!cam) return;
    var video = $('video');
    if (video.videoWidth) {
      var k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight)), f = cam.frame;
      var vw = Math.round(video.videoWidth * k), vh = Math.round(video.videoHeight * k), side = turn % 180 !== 0;
      drawVideo(f, video, side ? vh : vw, side ? vw : vh);
      cam.found = read(f);
      var shot = cam.shot || document.createElement('canvas');
      shot.width = f.width; shot.height = f.height; shot.getContext('2d').drawImage(f, 0, 0); cam.shot = shot;
      $('snap').disabled = false;
      var n = cam.found.candies.length;
      say(n ? 'Seeing ' + n + ' things. When the rings look right, press Snap.' : 'Looking… Turn your phone sideways for a wider view.');
    }
    cam.timer = setTimeout(readLive, 350);
  }
  function stopLive() {
    camTry++;
    if (!cam) return;
    cancelAnimationFrame(cam.raf); clearTimeout(cam.timer);
    cam.stream.getTracks().forEach(function (t) { t.stop(); });
    cam = null; $('video').srcObject = null; $('liveRow').hidden = true; document.body.classList.remove('live');
  }
  function closeLive() { stopLive(); render(); say(''); }
  $('live').addEventListener('click', startLive);
  $('liveClose').addEventListener('click', closeLive);
  $('snap').addEventListener('click', function () {
    if (!cam || !cam.shot) return;
    var picture = cam.shot, found = cam.found;
    stop(); stopLive(); remember(); adopt(picture, found);
  });
  window.addEventListener('pagehide', stopLive);
  document.addEventListener('visibilitychange', function () { if (document.hidden && cam) closeLive(); });

  // ---- piano: C3 to D5
  var keys = {}, STEPS = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
  function buildPiano() {
    var box = $('piano'), whites = 0;
    for (var m = 48; m <= 74; m++) {
      (function (m) {
        var step = m % 12, k = document.createElement('button'), name = STEPS[step];
        k.type = 'button'; k.tabIndex = -1;
        if (name) {
          k.className = 'white'; k.setAttribute('aria-label', name + (Math.floor(m / 12) - 1));
          k.appendChild(document.createElement('i'));   // buildColours gives it this mode's colour
          if (m === 60) { var t = document.createElement('b'); t.textContent = 'C'; k.appendChild(t); }
          whites++;
        } else {
          k.className = 'black'; k.setAttribute('aria-label', 'black key');
          k.style.left = 'calc(' + (whites / 16 * 100) + '% - 2.3%)';
        }
        k.addEventListener('pointerdown', function () { sound([{ midi: m }]); if (building) addNote(m); });
        keys[m] = k; box.appendChild(k);
      })(m);
    }
  }
  function renderPiano(a) {
    var used = {}, lit = {};
    song(a).forEach(function (notes, i) { notes.forEach(function (n) { used[n.midi] = 1; if (i === beatNow) lit[n.midi] = F.BY_ID[n.colour].ui; }); });
    Object.keys(keys).forEach(function (m) {
      var i = keys[m].querySelector('i'); if (i) i.className = used[m] ? 'used' : '';
      keys[m].classList.toggle('lit', !!lit[m]);
      if (keys[m].className.indexOf('white') === 0) keys[m].style.background = lit[m] || '#fff';
    });
  }

  // ---- building a tune by hand
  function addNote(m) {
    stop(); remember();
    var tune = (state.tune || []).slice(), last = tune[tune.length - 1];
    if (chord && last && last.length && last.length < 8) {
      if (last.indexOf(m) < 0) tune[tune.length - 1] = last.concat(m);
    } else tune.push([m]);
    state.tune = tune; changed(); toEnd();
  }
  function toEnd() { $('strip').scrollLeft = $('strip').scrollWidth; showScroll(); }
  function renderBuild() {
    $('buildRow').hidden = !building;
    $('build').classList.toggle('on', building); $('build').setAttribute('aria-pressed', String(building));
    $('chord').classList.toggle('on', chord); $('chord').setAttribute('aria-pressed', String(chord));
  }
  $('build').addEventListener('click', function () {
    stop(); closePicker();
    building = !building; chord = false;
    if (building && !state.tune) { remember(); state.tune = midisOf(arrangement().beats); }
    renderBuild(); changed();
    say(building ? 'Tap piano keys to add notes. A new photo is added to the end.' : 'Press Play, or 📤 to send it.');
  });
  $('chord').addEventListener('click', function () {
    chord = !chord; renderBuild();
    say(chord ? 'Keys now play together with the last note.' : 'Keys now add one after another.');
  });
  $('rest').addEventListener('click', function () { stop(); remember(); state.tune = (state.tune || []).concat([[]]); changed(); toEnd(); });
  $('erase').addEventListener('click', function () {
    if (!state.tune || !state.tune.length) return;
    stop(); remember(); state.tune = state.tune.slice(0, -1); changed(); toEnd();
  });

  // ---- a tune that arrives in the link
  function openLink() {
    var m = /^#t=(.*)$/.exec(location.hash);
    if (!m) return false;
    var got = F.decodeTune(m[1]);
    history.replaceState(null, '', location.pathname + location.search);   // so a reload keeps what was added since
    if (!got) { say('That tune link is broken.'); logError('Tune link not understood.'); return false; }
    stop(); stopLive(); closePicker(); remember();
    state.tune = got.beats; settings.tempo = got.tempo; settings.times = 1; keep(KEY, settings);
    renderSettings(); changed();
    say('Someone sent you a tune. Press Play, or ✏️ to add to it.');
    return true;
  }
  window.addEventListener('hashchange', openLink);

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
    if (!song(arrangement()).length) { say('Add some candy first.'); return; }
    closePicker();
    playing = true; var token = ++playToken; render();
    A.start().then(function () {
      if (token !== playToken) return;
      var gap = 60 / settings.tempo, t0 = A.now() + 0.1, all = song(arrangement());
      all.forEach(function (notes, i) {
        notes.forEach(function (n) { A.note(n.midi, t0 + i * gap); });
        timers.push(setTimeout(function () { beatNow = i; render(); }, (0.1 + i * gap) * 1000));
      });
      timers.push(setTimeout(function () { stop(); render(); }, (0.1 + all.length * gap + 0.5) * 1000));
    }).catch(function (e) { stop(); render(); say('No sound here.'); logError(e.message); });
  }

  // ---- for checking: the photo with its rings, to paste back into a chat
  function stamp() { return new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'); }
  // The rings are already drawn on the canvas, so the picture is a copy of it.
  function pictureCopy() {
    var out = document.createElement('canvas');
    out.width = canvas.width; out.height = canvas.height;
    out.getContext('2d').drawImage(canvas, 0, 0);
    return out;
  }
  function saveFile(pic) {
    var a = document.createElement('a');
    a.href = pic.toDataURL('image/png'); a.download = 'skittle-piano-' + stamp() + '.png';
    document.body.appendChild(a); a.click(); a.remove();
    say('Saved the picture. Send the file in the chat.');
  }
  // Copy inside the tap itself (iPhone needs that): the picture is made in a promise, not before the tap.
  function copyPicture() {
    var pic = pictureCopy();
    if (!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem)) { saveFile(pic); return; }
    function picture() { return new Promise(function (ok, no) { pic.toBlob(function (b) { b ? ok(b) : no(new Error('picture was not made')); }, 'image/png'); }); }
    navigator.clipboard.write([new ClipboardItem({ 'image/png': picture() })])
      .then(function () { say('Copied the picture. Paste it into the chat.'); })
      .catch(function (e) { logError('Copy failed: ' + e.message); say('Could not copy here. Use Save picture instead.'); });
  }
  $('copyPicture').addEventListener('click', copyPicture);
  $('savePicture').addEventListener('click', function () { saveFile(pictureCopy()); });

  // ---- fixing and adding candy
  function openPicker(index, at) {
    picking = { index: index, at: at };
    $('pickRemove').hidden = index < 0;
    $('picker').hidden = false;
  }
  function closePicker() { picking = null; $('picker').hidden = true; }
  function buildColours() {
    var mode = F.MODES[settings.mode], shapes = settings.mode === 'shapes';
    $('pickColours').textContent = ''; $('colourKey').textContent = '';
    mode.colours.forEach(function (id) {
      var c = F.BY_ID[id], b = document.createElement('button');
      var letter = F.LETTER[F.stepOf(id, settings.mode) % 12];
      b.type = 'button'; b.className = 'pick'; b.style.background = c.ui; b.textContent = shapes ? '+' : letter;
      b.setAttribute('aria-label', shapes ? 'add here' : c.id + ', ' + letter);
      b.addEventListener('click', function () {
        if (!picking) return;
        stop(); remember();
        var i = picking.index;
        if (i < 0) state.candies.push({ x: picking.at.x, y: picking.at.y, colour: c.id });
        else state.candies[i].colour = c.id;
        var candy = state.candies[i < 0 ? state.candies.length - 1 : i];
        closePicker(); changed();
        arrangement().beats.forEach(function (notes) { notes.forEach(function (n) { if (n.candy === candy) sound([n]); }); });
      });
      $('pickColours').appendChild(b);
      if (shapes) return;
      var li = document.createElement('li'), dot = document.createElement('span');
      dot.style.background = c.ui; li.appendChild(dot);
      li.appendChild(document.createTextNode(c.id + ' = ' + letter + (F.stepOf(id, settings.mode) >= 12 ? ' (high)' : '')));
      $('colourKey').appendChild(li);
    });
    $('readingRule').textContent = shapes ? 'Left to right is the order. Higher up is a higher note; the dashed line is middle C. Colour does not matter.'
      : 'Left to right is the order. Candies one above another play together. Red is always middle C, marked C on the keys.';
    $('lowSetting').hidden = shapes;
    // The dots on the keys show this mode's colours.
    Object.keys(keys).forEach(function (m) {
      var dot = keys[m].querySelector('i'), step = +m >= 72 ? m - 60 : m % 12;
      var id = shapes ? 'any' : mode.colours.filter(function (c) { return F.stepOf(c, settings.mode) === step; })[0];
      if (dot) { dot.style.visibility = id ? '' : 'hidden'; if (id) dot.style.background = F.BY_ID[id].ui; }
    });
  }
  $('mode').addEventListener('change', function () {
    stop(); closePicker(); remember();
    settings.mode = this.value; keep(KEY, settings); buildColours();
    if (!cam && !state.tune) adopt(state.picture, read(state.picture));
    else { var again = read(state.picture); state.candies = again.candies; state.d = again.d || state.d; changed(); }
    say('Reading ' + F.MODES[settings.mode].name + ': found ' + state.candies.length + '.');
  });
  $('pickRemove').addEventListener('click', function () {
    if (!picking || picking.index < 0) return;
    stop(); remember(); state.candies.splice(picking.index, 1); closePicker(); changed();
  });
  $('pickClose').addEventListener('click', closePicker);
  canvas.addEventListener('click', function (e) {
    if (cam) return;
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
    stop(); stopLive(); closePicker(); remember();
    loadSample((state.sample + 1) % S.list.length);
    takeIn(); changed(); say(S.list[state.sample].name + (building ? '. Added to your tune.' : '. Press Play.'));
  });
  // ---- the tune as a sound file
  var shareFile = null, shareUrl = null, shareTurn = 0, shareLink = '';
  var PUBLIC = 'https://shimmycane.github.io/Index/03%20Projects/Felix%20skittles/';
  // Some phones have a share sheet; elsewhere the link is copied; failing that it is shown to copy by hand.
  function showLink(message) {
    $('shareText').value = shareLink; $('shareText').hidden = false; $('shareText').select();
    $('shareState').textContent = message;
  }
  $('shareLinkBtn').addEventListener('click', function () {
    function copy() {
      if (!(navigator.clipboard && navigator.clipboard.writeText)) { showLink('Copy this link:'); return; }
      navigator.clipboard.writeText(shareLink).then(function () { showLink('Link copied. Paste it anywhere.'); })
        .catch(function (e) { logError('Copy: ' + e.message); showLink('Copy this link:'); });
    }
    if (!navigator.share) { copy(); return; }
    navigator.share({ title: 'A Skittle Piano tune', url: shareLink }).catch(function (e) {
      if (e.name !== 'AbortError') { logError('Share: ' + e.message); copy(); }
    });
  });
  function closeSharer() {
    shareTurn++; shareFile = null;
    $('sharer').hidden = true; $('shareAudio').pause(); $('shareAudio').removeAttribute('src');
    ['shareAudio', 'shareSend', 'shareSave', 'shareText'].forEach(function (id) { $(id).hidden = true; });
    if (shareUrl) URL.revokeObjectURL(shareUrl);
    shareUrl = null;
  }
  $('share').addEventListener('click', function () {
    var beats = midisOf(song(arrangement()));
    stop(); render(); closePicker(); closeSharer();
    if (!beats.length) { say('No tune yet. Take a photo or try one.'); return; }
    var turnNow = shareTurn;
    shareLink = (location.protocol.indexOf('http') === 0 ? location.origin + location.pathname : PUBLIC) + '#t=' + F.encodeTune(beats, settings.tempo);
    $('sharer').hidden = false; $('shareState').textContent = 'Making your sound file…';
    A.record(beats, 60 / settings.tempo).then(function (blob) {
      if (turnNow !== shareTurn) return;
      shareFile = new File([blob], 'skittle-tune.wav', { type: 'audio/wav' });
      shareUrl = URL.createObjectURL(blob);
      $('shareAudio').src = shareUrl; $('shareSave').href = shareUrl;
      $('shareAudio').hidden = false; $('shareSave').hidden = false;
      $('shareSend').hidden = !(navigator.canShare && navigator.canShare({ files: [shareFile] }));
      $('shareState').textContent = 'A link opens the tune here, to play and add to. The file is just the sound.';
    }).catch(function (e) {
      $('shareState').textContent = 'The sound file could not be made.'; logError('Sound file: ' + e.message);
    });
  });
  $('shareSend').addEventListener('click', function () {
    navigator.share({ files: [shareFile] }).catch(function (e) {
      if (e.name === 'AbortError') return;   // the person closed the share sheet
      $('shareState').textContent = 'Sending did not work here. Use Save.'; logError('Share: ' + e.message);
    });
  });
  $('shareClose').addEventListener('click', closeSharer);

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
    $('times').value = settings.times; $('timesText').textContent = '×' + settings.times;
    $('tempo').value = settings.tempo; $('volume').value = settings.volume;
    if (!F.MODES[settings.mode]) settings.mode = 'skittles';
    $('mode').value = settings.mode;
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
  if (!F.MODES[settings.mode]) settings.mode = 'skittles';
  buildColours();
  A.volume(settings.volume / 100);
  A.onError(logError);
  A.build().catch(function (e) { logError(e.message); });
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(TUNE) || 'null'); } catch (e) { logError('Saved tune could not be read: ' + e.message); }
  if (saved && Array.isArray(saved.candies) && saved.candies.every(function (c) { return F.BY_ID[c.colour]; })) {
    state.candies = saved.candies; state.d = saved.d; state.lineY = saved.lineY; state.sample = saved.sample;
    var t = saved.tune;
    if (Array.isArray(t) && t.every(function (b) { return Array.isArray(b) && b.every(function (m) { return typeof m === 'number'; }); })) state.tune = t;
    state.picture = S.draw(document.createElement('canvas'), saved.candies, saved.d, saved.aspect);
    say('Your last tune. Press Play.');
  } else {
    loadSample(0);
    say('Press Play, or take a photo of your candy.');
  }
  renderSettings(); renderBuild(); render();
  openLink();

  window.FSKApp = {
    version: VERSION,
    beats: function () { return once(arrangement()).map(function (n) { return n.map(function (x) { return x.name; }).join('+'); }); },
    where: function () { return { page: 'index.html', item: state.sample < 0 ? 'photo' : 'sample-' + state.sample, label: state.candies.length + ' candies' }; },
    state: function () { return { candies: state.candies.length, playing: playing, beat: beatNow, errors: errors.length }; },
    read: read,
    logError: logError
  };
})();
