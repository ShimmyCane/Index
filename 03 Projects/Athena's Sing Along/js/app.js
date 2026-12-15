// Sing along with Athena, the canvas version (0.2.0).
// A full-page canvas. Each song is drawn as bars: length = time, height = pitch.
// Listen plays the song. Record counts 3, 2, 1, then a time bar moves left to right and her voice is drawn over the bars.
// Play both lays the song and her recording together. Settings (⚙️) hold the songs and the rest.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var Sing = window.Sing = { version: '0.2.0', build: '2026-12-15-8', errors: [], settings: { vol: 70, showErr: false, song: 0 } };
  var SAVED = Store.get('canvas', null); if (SAVED) Sing.settings = Object.assign(Sing.settings, SAVED);
  function saveS() { Store.set('canvas', Sing.settings); }

  // ---- songs: each is a list of notes (midi, start in seconds, length in seconds)
  var SONGS = [
    { name: 'Reach up', notes: [{ midi: 64, start: 0, dur: 1.0 }, { midi: 67, start: 1.2, dur: 1.0 }, { midi: 69, start: 2.4, dur: 1.0 }, { midi: 72, start: 3.6, dur: 1.8 }] },
    { name: 'Five steps (placeholder)', notes: [{ midi: 60, start: 0, dur: 0.8 }, { midi: 62, start: 1.0, dur: 0.8 }, { midi: 64, start: 2.0, dur: 0.8 }, { midi: 65, start: 3.0, dur: 0.8 }, { midi: 67, start: 4.0, dur: 1.2 }] }
  ];
  function song() { return SONGS[Sing.settings.song] || SONGS[0]; }
  function songLen() { var e = 0; song().notes.forEach(function (n) { e = Math.max(e, n.start + n.dur); }); return e; }

  // ---- errors, always logged, shown only when asked
  Sing.err = function (where, e) { Sing.errors.push(new Date().toTimeString().slice(0, 8) + ' ' + where + ': ' + (e && e.message || e)); drawErrs(); };
  function drawErrs() { $('errs').textContent = Sing.settings.showErr ? (Sing.errors.join('\n') || 'No errors.') : ''; }
  window.addEventListener('error', function (ev) { Sing.err('page', ev.error || ev.message); });
  window.addEventListener('unhandledrejection', function (ev) { Sing.err('promise', ev.reason); });

  // ---- the canvas and its layout
  var cv = $('stage'), c = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1; W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  var LEFT = 150, RIGHT = 24, TOP = 70, BOTTOM = 110;
  function plot() { return { x0: LEFT, x1: W - RIGHT, y0: TOP, y1: H - BOTTOM }; }
  function span() { return songLen() + 1.2; }                       // seconds across the picture
  function X(t) { var p = plot(); return p.x0 + (t / span()) * (p.x1 - p.x0); }
  function pitchRange() {
    var lo = 1e9, hi = -1e9; song().notes.forEach(function (n) { lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); });
    return { lo: lo - 4, hi: hi + 4 };
  }
  function Y(m) { var p = plot(), r = pitchRange(); return p.y1 - ((m - r.lo) / (r.hi - r.lo)) * (p.y1 - p.y0); }
  var NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  function nameOf(m) { m = Math.round(m); return NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1); }

  // ---- state: the time bar, her trail and her take
  var tBar = -1, trail = [], take = null, counting = 0, recording = false, playing = false, tStart = 0;

  // The match as colour: green on the bar, amber close, coral off, ink between bars.
  function matchColour(t, m) {
    if (m == null) return null;
    var best = null;
    song().notes.forEach(function (n) { if (t >= n.start - 0.05 && t <= n.start + n.dur + 0.05) { var d = Math.abs(m - n.midi) * 100; if (best === null || d < best) best = d; } });
    if (best === null) return '#3a3340';
    return best < 50 ? '#2e9e5b' : best < 150 ? '#e0a100' : '#c0392b';
  }

  function draw() {
    c.clearRect(0, 0, W, H);
    var p = plot(), s = song();
    // grid lines for each semitone of the song's range
    var r = pitchRange(); c.strokeStyle = 'rgba(58,51,64,0.10)'; c.lineWidth = 1;
    for (var m = r.lo; m <= r.hi; m++) { c.beginPath(); c.moveTo(p.x0, Y(m)); c.lineTo(p.x1, Y(m)); c.stroke(); }
    // the bars
    s.notes.forEach(function (n) {
      var x = X(n.start), w = X(n.start + n.dur) - x, y = Y(n.midi + 0.5), h = Y(n.midi - 0.5) - y;
      c.fillStyle = 'rgba(207,238,221,0.75)'; c.strokeStyle = '#3a3340'; c.lineWidth = 3; c.setLineDash([10, 6]);
      c.fillRect(x, y, w, h); c.strokeRect(x, y, w, h); c.setLineDash([]);
      c.fillStyle = '#3a3340'; c.font = '600 15px system-ui'; c.fillText(nameOf(n.midi), x + 6, y - 6);
    });
    // her trail (while recording, and after a take, over the bars)
    trail.forEach(function (q) { if (q.m == null) return; c.fillStyle = matchColour(q.t, q.m) || '#c0392b'; c.beginPath(); c.arc(X(q.t), Y(q.m), 4, 0, 6.3); c.fill(); });
    // the time bar
    if (tBar >= 0) { c.strokeStyle = '#3a3340'; c.globalAlpha = 0.7; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(X(tBar), p.y0 - 10); c.lineTo(X(tBar), p.y1 + 10); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
    // the count in the middle
    if (counting > 0) { c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(W / 2 - 60, H / 2 - 60, 120, 120); c.fillStyle = '#3a3340'; c.font = '700 80px system-ui'; c.textAlign = 'center'; c.fillText(String(counting), W / 2, H / 2 + 26); c.textAlign = 'left'; }
  }

  function say(t) { var m = $('msg'); m.textContent = t || ''; m.classList.toggle('show', !!t); }
  function setBtns() { $('listen').classList.toggle('on', playing); $('record').classList.toggle('on', recording); $('record').textContent = recording ? '⏹ Stop' : '⏺ Record'; }

  // ---- animate the time bar across the song (used by Listen, Record and Play both)
  var raf = 0;
  function animate(from, until, onEnd) {
    cancelAnimationFrame(raf);
    function step() {
      var now = Audio2.now(), t = now - from;
      tBar = Math.max(0, Math.min(span(), t));
      if (recording) tBar = (performance.now() - tStart) / 1000;
      draw();
      if (t <= until || recording) raf = requestAnimationFrame(step);
      else { tBar = -1; draw(); if (onEnd) onEnd(); }
    }
    raf = requestAnimationFrame(step);
  }

  // ---- Listen: the song plays, the time bar moves across it
  function listen() {
    if (recording) return;
    stopAll();
    Audio2.ensure(); var t0 = Audio2.now() + 0.15;
    Audio2.playLine(song(), t0, 0.3);
    playing = true; setBtns(); say('Listen first. Then press Record and sing over it.');
    animate(t0, songLen() + 0.4, function () { playing = false; setBtns(); say(''); });
  }

  // ---- Record: count 3, 2, 1, then the time bar moves and her voice is drawn over the bars
  var countTimer = 0, poller = 0;
  function record() {
    if (recording) { finishRecord(); return; }
    stopAll(); trail = []; take = null;
    Audio2.ensure();
    Audio2.openMic().then(function () {
      counting = 3; draw(); say('Get ready');
      countTimer = setInterval(function () {
        counting--; draw();
        if (counting <= 0) { clearInterval(countTimer); counting = 0; beginRecord(); }
      }, 900);
    }, function (e) { Sing.err('Microphone', e); say('The microphone is blocked or busy. Allow it, then press Record again.'); });
  }
  function beginRecord() {
    recording = true; setBtns(); say('Sing along with the bars. Press Stop when you are finished.');
    Audio2.begin(); tStart = performance.now(); trail = [];
    poller = setInterval(function () {
      var el = (performance.now() - tStart) / 1000;
      trail.push({ t: el, m: liveMidi() });
      if (trail.length > 900) trail.shift();
      if (el >= songLen() + 1.2) finishRecord();
    }, 60);
    animate(0, 0, null);
  }
  // the pitch of the last ~90 ms the microphone heard, or null
  function liveMidi() {
    var ch = Audio2.chunks || [], need = 4096, buf = new Float32Array(need), k = need, i, j, cc;
    for (i = ch.length - 1; i >= 0 && k > 0; i--) { cc = ch[i]; for (j = cc.length - 1; j >= 0 && k > 0; j--) buf[--k] = cc[j]; }
    if (k > 0) return null;
    var rms = 0; for (i = 0; i < need; i++) rms += buf[i] * buf[i];
    if (Math.sqrt(rms / need) < 0.004) return null;
    try { var r = Pitch.yin(buf, 0, Audio2.sr, { W: 1024 }); return r && r.clarity > 0.85 ? Pitch.hzToMidi(r.f) : null; } catch (e) { return null; }
  }
  function finishRecord() {
    if (!recording) return;
    recording = false; clearInterval(poller); cancelAnimationFrame(raf); tBar = -1;
    var x = Audio2.end(), sr = Audio2.sr, frames = Analysis.track(x, sr);
    take = { x: x, sr: sr, frames: frames, dur: x.length / sr };
    var score = scoreTake(frames), n = song().notes.length;
    say('You kept ' + score + ' of ' + n + ' notes on their bars. Play both to hear yourself over the song.');
    setBtns(); draw();
  }
  // a note counts when her pitch, over the middle of the note, is within half a key of it
  function scoreTake(frames) {
    var ok = 0;
    song().notes.forEach(function (n) {
      var cents = [];
      frames.forEach(function (f) { if (f.f && f.t >= n.start + 0.2 * n.dur && f.t <= n.start + 0.8 * n.dur) cents.push(1200 * Math.log2(f.f / Pitch.midiToHz(n.midi))); });
      if (cents.length < 2) return;
      cents.sort(function (a, b) { return a - b; });
      var med = cents[cents.length >> 1];
      if (Math.abs(med) < 50) ok++;
    });
    return ok;
  }

  // ---- Play both: the song and her recording together, the time bar across both
  function playBoth() {
    if (!take) { say('Record first, then play both.'); return; }
    stopAll(); Audio2.ensure();
    var t0 = Audio2.now() + 0.15;
    Audio2.playLine(song(), t0, 0.3); Audio2.playTake(take.x, take.sr, t0, 0, take.dur);
    playing = true; setBtns(); say('Your voice over the song.');
    animate(t0, Math.max(songLen(), take.dur) + 0.3, function () { playing = false; setBtns(); say(''); });
  }
  function stopAll() {
    if (recording) { recording = false; clearInterval(poller); }
    clearInterval(countTimer); counting = 0; playing = false; cancelAnimationFrame(raf); tBar = -1;
    if (Audio2.ctx) Audio2.hush();
    setBtns();
  }

  // ---- buttons and settings
  $('listen').onclick = listen;
  $('record').onclick = record;
  cv.addEventListener('click', function () { if (take && !recording && !playing) playBoth(); });
  $('gear').onclick = function () { $('drawer').hidden = false; drawSongs(); };
  $('close').onclick = function () { $('drawer').hidden = true; };
  function drawSongs() {
    var box = $('songs'); box.innerHTML = '';
    SONGS.forEach(function (s, k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'o' + (k === Sing.settings.song ? ' sel' : ''); b.textContent = s.name;
      b.onclick = function () { Sing.settings.song = k; saveS(); stopAll(); take = null; trail = []; draw(); drawSongs(); };
      box.appendChild(b);
    });
    $('vol').value = Sing.settings.vol; $('showErr').textContent = Sing.settings.showErr ? 'Show errors: on' : 'Show errors: off'; $('showErr').classList.toggle('sel', !!Sing.settings.showErr);
    $('ver').textContent = Sing.version + ' · build ' + Sing.build; drawErrs();
  }
  $('vol').oninput = function () { Sing.settings.vol = +this.value; saveS(); Audio2.setVolume(Sing.settings.vol); };
  $('showErr').onclick = function () { Sing.settings.showErr = !Sing.settings.showErr; saveS(); drawSongs(); };

  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', function () { Audio2.closeMic(); });
  resize(); drawErrs(); $('ver').textContent = Sing.version;

  // test hooks (used by the headless checks only)
  Sing.state = function () { return { recording: recording, playing: playing, counting: counting, trail: trail.length, take: !!take }; };
  Sing.scoreTake = scoreTake;
})();
