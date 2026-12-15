// Athena's play along: the falling rain, the hit line, the judging and the tones. Its own engine.
// Time: song time t is 0 at the first note. Notes fall for FALL seconds before they reach the hit line.
// A four-beat count comes first; the rain starts at the end of it. Listen plays the tones; Sing judges the voice.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FALL = 2.0, COUNT_BEATS = 4, HOLD = 0.15;
  var P = window.PlayAlong = { version: '0.1.0', build: '2026-12-15-1', tint: '#e4f6ff', errors: [] };
  var KEY = 'playalong_settings';
  var S = { song: 0, vol: 70, guide: false, showErr: false };
  try { S = Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* defaults */ }
  function saveS() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* this page only */ } }

  // ---- errors, always logged, shown only when asked (lesson P2)
  P.err = function (where, e) { P.errors.push(new Date().toTimeString().slice(0, 8) + ' ' + where + ': ' + (e && e.message || e)); drawErrs(); };
  function drawErrs() { $('errs').textContent = S.showErr ? (P.errors.join('\n') || 'No errors.') : ''; }
  window.addEventListener('error', function (ev) { P.err('page', ev.error || ev.message); });
  window.addEventListener('unhandledrejection', function (ev) { P.err('promise', ev.reason); });

  var TUNES = PlayTunes.LIST, BEAT = 60 / PlayTunes.BPM;
  var notes = [], end = 0, lo = 60, hi = 72;
  function loadSong() {
    var t = TUNES[S.song] || TUNES[0];
    notes = t.notes.map(function (n) { return { midi: n[0], start: n[1] * BEAT, dur: n[2] * BEAT, end: (n[1] + n[2]) * BEAT, good: 0, near: 0, state: null }; });
    end = 0; lo = 1e9; hi = -1e9;
    notes.forEach(function (n) { end = Math.max(end, n.end); lo = Math.min(lo, n.midi); hi = Math.max(hi, n.midi); });
    lo -= 3; hi += 3;
  }

  // ---- the picture
  var cv = $('rain'), c = cv.getContext('2d'), W = 0, H = 0, dpr = 1;
  var HIT_RATIO = 0.8;
  function resize() { dpr = window.devicePixelRatio || 1; W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); draw(); }
  function hitY() { return H * HIT_RATIO; }
  function pps() { return hitY() / FALL; }                       // pixels per second: the top of the picture is FALL seconds before the hit line
  function laneW() { return (W - 60) / (hi - lo); }
  function xOf(m) { return 30 + (m - lo) * laneW() + laneW() / 2; }
  var SOLFA = ['Do', 'Di', 'Re', 'Ri', 'Mi', 'Fa', 'Fi', 'Sol', 'Si', 'La', 'Li', 'Ti'];
  function solfa(m) { return SOLFA[((Math.round(m) % 12) + 12) % 12]; }
  var BAND = ['#ffd0b5', '#c6ecd9', '#bfe3f5', '#dcc9f0', '#ffe08a'];
  var COLOUR = { hit: '#3aa86a', close: '#e8a33d', miss: '#ff7f6b' };
  var texts = [];                                                // floating words at the hit line
  var phase = 'idle', t = -FALL, T0 = 0, mode = 'listen', heardMidi = null, countLeft = 0;

  function draw() {
    if (!W) return;
    c.clearRect(0, 0, W, H);
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.tint); g.addColorStop(1, '#fffdf7');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // lanes, one per semitone
    c.strokeStyle = 'rgba(47,45,61,0.10)'; c.lineWidth = 1;
    for (var m = lo; m <= hi; m++) { c.beginPath(); c.moveTo(xOf(m), 0); c.lineTo(xOf(m), H); c.stroke(); }
    // the notes, falling
    var pp = pps(), hy = hitY(), lw = laneW() * 0.8;
    notes.forEach(function (n, k) {
      var top = hy - (n.start - t) * pp, bot = hy - (n.end - t) * pp;
      if (bot < 0 || top > H) return;
      c.fillStyle = n.state ? COLOUR[n.state] : BAND[k % BAND.length];
      c.strokeStyle = '#2f2d3d'; c.lineWidth = 3.5;
      c.beginPath(); c.roundRect ? c.roundRect(xOf(n.midi) - lw / 2, top, lw, Math.max(10, bot - top), 14) : c.rect(xOf(n.midi) - lw / 2, top, lw, bot - top); c.fill(); c.stroke();
      c.fillStyle = '#2f2d3d'; c.font = '700 15px "Quicksand", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(solfa(n.midi), xOf(n.midi), Math.max(top, 0) + 20); c.textAlign = 'left';
    });
    // the hit line
    c.strokeStyle = '#2f2d3d'; c.lineWidth = 5; c.beginPath(); c.moveTo(20, hy); c.lineTo(W - 20, hy); c.stroke();
    // the voice now, as a dot on the line
    if (heardMidi != null && phase === 'play' && mode === 'sing') { c.beginPath(); c.arc(xOf(heardMidi), hy, 14, 0, 6.3); c.fillStyle = '#2f2d3d'; c.fill(); }
    // floating words
    texts = texts.filter(function (w) { return w.age < 1; });
    texts.forEach(function (w) { w.age += 1 / 60; c.globalAlpha = Math.max(0, 1 - w.age); c.fillStyle = COLOUR[w.kind]; c.font = '800 22px "Quicksand", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(w.txt, xOf(w.midi), hy - 26 - w.age * 40); c.textAlign = 'left'; c.globalAlpha = 1; });
    // the count before the rain
    if (phase === 'count' && countLeft > 0) { c.beginPath(); c.arc(W / 2, H * 0.4, 70, 0, 6.3); c.fillStyle = '#ffe08a'; c.fill(); c.strokeStyle = '#2f2d3d'; c.lineWidth = 3.5; c.stroke(); c.fillStyle = '#2f2d3d'; c.font = '700 72px "Quicksand", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(countLeft), W / 2, H * 0.4 + 4); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; }
  }

  function say(s) { var m = $('msg'); m.textContent = s || ''; m.hidden = !s; }
  function setBtns() { $('listen').classList.toggle('on', phase !== 'idle' && mode === 'listen'); $('sing').classList.toggle('on', phase !== 'idle' && mode === 'sing'); }

  // ---- the tones (made in the page)
  var out = null, tones = [];
  function outNode() { var c2 = PlayVoice.ensure(); if (!out) { out = c2.createGain(); out.connect(c2.destination); } out.gain.value = S.vol / 100; return out; }
  function tone(at, midi, dur) {
    var c2 = PlayVoice.ensure(), o = c2.createOscillator(), g = c2.createGain(), f = 440 * Math.pow(2, (midi - 69) / 12);
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.3, at + 0.03);
    g.gain.setValueAtTime(0.3, at + Math.max(0.04, dur - 0.1)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(outNode()); o.start(at); o.stop(at + dur + 0.05); tones.push(o);
  }
  function stopTones() { tones.forEach(function (o) { try { o.stop(); } catch (e) { /* already stopped */ } }); tones = []; }

  // ---- the game loop: song time from the audio clock, so the tones and the rain agree
  var raf = 0, lastNow = 0, sungFrames = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    var c2 = PlayVoice.ensure(), now = c2.currentTime, dt = Math.max(0, Math.min(0.1, now - lastNow));
    lastNow = now;
    if (phase === 'count') {
      var untilRain = T0 - FALL - now;                             // seconds until the rain starts
      countLeft = Math.max(1, Math.ceil(untilRain / BEAT));
      if (untilRain <= 0) { phase = 'play'; say(mode === 'sing' ? 'Sing the notes as they reach the line.' : 'Listen, and watch the rain.'); }
    }
    if (phase === 'play') {
      t = now - T0;
      if (mode === 'sing') judge(dt);
      if (t > end + HOLD + 0.5) return finish();
    } else if (phase === 'count') {
      t = -FALL - 1;                                               // no rain yet
    }
    draw();
  }
  // judge the voice against each note while it is on the line
  function judge(dt) {
    var p = PlayVoice.pitch();
    heardMidi = p ? PlayVoice.hzToMidi(p.hz) : null;
    notes.forEach(function (n) {
      if (n.state) return;
      if (t >= n.start && t <= n.end && p) {
        var cents = 1200 * Math.log2(p.hz / (440 * Math.pow(2, (n.midi - 69) / 12)));
        var fold = ((cents + 600) % 1200 + 1200) % 1200 - 600;     // the nearest octave: a child singing an octave down still counts as the note
        if (Math.abs(fold) < 50) n.good += dt;
        if (Math.abs(fold) < 150) n.near += dt;
      }
      if (t > n.end + HOLD && n.state === null) {
        var k = n.good >= 0.5 * n.dur ? 'hit' : n.near >= 0.5 * n.dur ? 'close' : 'miss';
        n.state = k;
        texts.push({ txt: k === 'hit' ? 'Hit!' : k === 'close' ? 'Close' : 'Miss', kind: k, midi: n.midi, age: 0 });
      }
    });
  }
  function finish() {
    stop(false);
    var hits = notes.filter(function (n) { return n.state === 'hit'; }).length, close = notes.filter(function (n) { return n.state === 'close'; }).length;
    say('You hit ' + hits + ' of ' + notes.length + ' notes' + (close ? ', and ' + close + ' were close' : '') + '. Press Sing to try again.');
  }

  // Start a run: 'listen' plays the tones and the rain; 'sing' listens to the voice and judges each note.
  function start(m) {
    stop(true);
    PlayVoice.ensure();
    loadSong(); mode = m; heardMidi = null; texts = [];
    notes.forEach(function (n) { n.good = 0; n.near = 0; n.state = null; });
    var go = function () {
      var now = PlayVoice.ensure().currentTime;
      T0 = now + COUNT_BEATS * BEAT + FALL;                        // song time 0 is the first note; the rain starts at the end of the count
      phase = 'count'; lastNow = now; countLeft = COUNT_BEATS; setBtns(); say('Get ready');
      if (m === 'listen' || S.guide) notes.forEach(function (n) { tone(T0 + n.start, n.midi, n.dur); });
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    };
    if (m === 'sing') {
      PlayVoice.openMic().then(go, function (e) { P.err('Microphone', e); say('The microphone is blocked or busy. Allow it, then press Sing again.'); phase = 'idle'; setBtns(); });
    } else go();
  }
  function stop(quiet) {
    phase = 'idle'; cancelAnimationFrame(raf); stopTones(); heardMidi = null; setBtns();
    if (!quiet) { t = -FALL; draw(); }
  }

  $('listen').onclick = function () { start('listen'); };
  $('sing').onclick = function () { start('sing'); };
  $('stop').onclick = function () { stop(false); say('Stopped.'); };
  $('gear').onclick = function () { $('drawer').hidden = false; drawSettings(); };
  $('close').onclick = function () { $('drawer').hidden = true; };

  function drawSettings() {
    var box = $('songs'); box.innerHTML = '';
    TUNES.forEach(function (tn, k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'songCard' + (k === S.song ? ' on' : ''); b.textContent = tn.name;
      b.onclick = function () { S.song = k; saveS(); stop(false); loadSong(); draw(); drawSettings(); };
      box.appendChild(b);
    });
    $('guide').checked = !!S.guide;
    $('vol').value = S.vol;
    $('showErr').textContent = S.showErr ? 'Show errors: on' : 'Show errors: off';
    $('ver').textContent = P.version + ' · build ' + P.build; drawErrs();
  }
  $('guide').onchange = function () { S.guide = this.checked; saveS(); };
  $('vol').oninput = function () { S.vol = +this.value; saveS(); if (out) out.gain.value = S.vol / 100; };
  $('showErr').onclick = function () { S.showErr = !S.showErr; saveS(); drawSettings(); };

  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', function () { stop(true); PlayVoice.closeMic(); });
  loadSong(); resize(); drawErrs(); setBtns(); say('Listen first, then press Sing and sing the notes as they reach the line.');
  P.state = function () { return { phase: phase, mode: mode, notes: notes.map(function (n) { return n.state; }), t: t }; };
})();
