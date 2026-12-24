/* The piano: recorded notes (vendor/salamander), each played at most one semitone from where it was recorded. */
(function () {
  'use strict';
  var PC = { C: 0, 'D#': 3, 'F#': 6, A: 9 };
  var ctx = null, master = null, meter = null, ready = null, buffers = {}, live = [], volume = 0.8;

  // Built at page start (it stays asleep); resume() is called inside each touch, as iPad Safari requires.
  function build() {
    if (ready) return ready;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return (ready = Promise.reject(new Error('This browser cannot play sound.')));
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = volume;
    var comp = ctx.createDynamicsCompressor();
    meter = ctx.createAnalyser(); meter.fftSize = 4096;
    master.connect(comp); comp.connect(meter); meter.connect(ctx.destination);
    ready = Promise.all(Object.keys(window.PIANO_SAMPLES).map(function (name) {
      var bin = atob(window.PIANO_SAMPLES[name].split(',')[1]), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Promise(function (ok, no) { ctx.decodeAudioData(bytes.buffer, ok, no); }).then(function (b) {
        var m = name.match(/^([A-G]#?)(\d)$/); buffers[12 * (+m[2] + 1) + PC[m[1]]] = b;
      });
    }));
    return ready;
  }
  function start() {
    var p = build();
    if (ctx && ctx.state !== 'running') ctx.resume();
    return p;
  }
  function note(midi, when) {
    var keys = Object.keys(buffers).map(Number);
    if (!keys.length) return;
    var k = keys.reduce(function (a, b) { return Math.abs(b - midi) < Math.abs(a - midi) ? b : a; });
    var s = ctx.createBufferSource(), g = ctx.createGain(), t = when || ctx.currentTime + 0.02;
    s.buffer = buffers[k]; s.playbackRate.value = Math.pow(2, (midi - k) / 12);
    g.gain.setValueAtTime(0.9, t); g.gain.setTargetAtTime(0.0001, t + 1.1, 0.3);
    s.connect(g); g.connect(master); s.start(t); s.stop(t + 2.8);
    live.push(s);
    s.onended = function () { live = live.filter(function (x) { return x !== s; }); };
  }
  function stopAll() { live.forEach(function (s) { try { s.stop(); } catch (e) { /* already over */ } }); live = []; }

  window.FSKSound = {
    build: build, start: start, note: note, stopAll: stopAll,
    now: function () { return ctx ? ctx.currentTime : 0; },
    volume: function (v) { volume = v; if (master) master.gain.value = v; },
    meter: function () { return meter; },
    loaded: function () { return Object.keys(buffers).length; }
  };
})();
