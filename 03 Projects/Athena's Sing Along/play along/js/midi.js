// Athena's play along: MIDI in and out, and the virtual test device. Own code.
// Input: a real keyboard (Web MIDI), the on-screen virtual keys, or a MIDI file played as if a keyboard were playing it.
// Every input goes through _feed, so the rest of the page cannot tell them apart.
// Output: sound from this device (the page's own tones, to the chosen audio output), or MIDI out to a synth (Web MIDI).
(function () {
  'use strict';
  var M = window.PlayMidi = {
    supported: !!navigator.requestMIDIAccess, access: null, inputs: [], outputs: [], outPort: null,
    held: [], last: null, status: 'off', name: '', onchange: null, outOn: false, fileTimers: [], soundOn: {}
  };

  // ---- a real device (Web MIDI)
  M.connect = function () {
    if (!M.supported) return Promise.reject(new Error('This browser cannot read MIDI. iPhone and iPad Safari cannot; try Chrome on a computer or the Web MIDI Browser app.'));
    return navigator.requestMIDIAccess({ sysex: false }).then(function (acc) {
      M.access = acc; acc.onstatechange = refresh; refresh();
      return M.inputs.length;
    });
  };
  function refresh() {
    var before = M.inputs.length;
    M.inputs = []; M.outputs = [];
    if (M.access) {
      M.access.inputs.forEach(function (inp) { M.inputs.push(inp); inp.onmidimessage = onMsg; });
      M.access.outputs.forEach(function (o) { M.outputs.push(o); });
      if (!M.outPort && M.outputs.length) M.outPort = M.outputs[0];
    }
    if (M.inputs.length !== before) { M.held = []; M.last = null; }   // a note-off from a device that went away never comes: forget its notes
    M.name = M.inputs.length ? M.inputs[0].name : (M.status === 'virtual' ? 'test device' : '');
    if (M.inputs.length) M.status = 'connected';
    else if (M.status !== 'virtual') M.status = 'none';
    if (M.onchange) M.onchange();
  }
  function onMsg(ev) { M._feed(ev.data); }

  // ---- the one input path: a MIDI message [status, note, velocity]
  M._feed = function (d) {
    var cmd = d[0] & 0xf0, note = d[1], vel = d[2];
    if (cmd === 0x90 && vel > 0) { if (M.held.indexOf(note) < 0) M.held.push(note); M.last = note; }
    else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) {
      M.held = M.held.filter(function (n) { return n !== note; });
      if (M.last === note) M.last = M.held.length ? M.held[M.held.length - 1] : null;
    }
  };
  // every key held now, as MIDI numbers (a chord is several)
  M.notes = function () { return M.held.slice(); };
  // the note being played now, as a pitch: { hz, clarity } or null
  M.pitch = function () { return M.last == null ? null : { hz: 440 * Math.pow(2, (M.last - 69) / 12), clarity: 1 }; };

  // ---- the virtual test device: on-screen keys, and MIDI files
  M.virtualDown = function (note) { M.status = M.status === 'connected' ? 'connected' : 'virtual'; M.name = M.name || 'test device'; M._feed([0x90, note, 100]); M.sendOut([0x90, note, 100]); M.soundDown(note); };
  M.virtualUp = function (note) { M._feed([0x80, note, 0]); M.sendOut([0x80, note, 0]); M.soundUp(note); };

  // Standard MIDI File: ticks to seconds with the tempo changes; note on and note off only.
  M.parseSMF = function (buf) {
    var d = new DataView(buf), p = 0, i;
    function str(o) { return String.fromCharCode(d.getUint8(o), d.getUint8(o + 1), d.getUint8(o + 2), d.getUint8(o + 3)); }
    if (d.byteLength < 14 || str(0) !== 'MThd') throw new Error('This is not a MIDI file.');
    var hdrLen = d.getUint32(4), ntrks = d.getUint16(10), div = d.getUint16(12);
    if (div & 0x8000) throw new Error('This MIDI file uses SMPTE timing, which is not supported.');
    p = 8 + hdrLen;
    var ev = [];
    function varlen(q) { var v = 0, b; do { b = d.getUint8(q++); v = (v << 7) | (b & 0x7f); } while (b & 0x80); return [v, q]; }
    for (i = 0; i < ntrks && p + 8 <= d.byteLength; i++) {
      if (str(p) !== 'MTrk') break;
      var end = Math.min(d.byteLength, p + 8 + d.getUint32(p + 4)), q = p + 8, tick = 0, status = 0, r;
      while (q < end) {
        r = varlen(q); tick += r[0]; q = r[1];
        var s = d.getUint8(q);
        if (s & 0x80) { status = s; q++; }
        if (status === 0xff) {
          var mt = d.getUint8(q++); r = varlen(q); q = r[1];
          if (mt === 0x51) ev.push({ tick: tick, tempo: (d.getUint8(q) << 16) | (d.getUint8(q + 1) << 8) | d.getUint8(q + 2) });
          q += r[0]; status = 0;
        } else if (status === 0xf0 || status === 0xf7) { r = varlen(q); q = r[1] + r[0]; status = 0; }
        else {
          var kind = status & 0xf0, n1 = d.getUint8(q++), n2 = (kind === 0xc0 || kind === 0xd0) ? 0 : d.getUint8(q++);
          if (kind === 0x90 || kind === 0x80) ev.push({ tick: tick, on: kind === 0x90 && n2 > 0, note: n1, vel: n2 });
        }
      }
      p = end;
    }
    ev.sort(function (a, b) { return a.tick - b.tick; });
    var sec = 0, last = 0, us = 500000, out = [];
    ev.forEach(function (e) {
      sec += (e.tick - last) * us / (div * 1e6); last = e.tick;
      if (e.tempo) us = e.tempo; else out.push({ t: sec, on: e.on, note: e.note, vel: e.vel });
    });
    return out;
  };
  // play a MIDI file as a keyboard would: every note goes through the same input path (and the output chosen)
  M.playFile = function (buf) {
    M.stopFile();
    var ev = M.parseSMF(buf);
    M.status = M.status === 'connected' ? 'connected' : 'virtual'; M.name = M.name || 'test device';
    M.fileTimers = ev.map(function (e) {
      return setTimeout(function () {
        M._feed([e.on ? 0x90 : 0x80, e.note, e.on ? e.vel : 0]);
        M.sendOut([e.on ? 0x90 : 0x80, e.note, e.on ? e.vel : 0]);
        if (e.on) M.soundDown(e.note); else M.soundUp(e.note);
      }, e.t * 1000);
    });
    return ev.length ? ev[ev.length - 1].t : 0;
  };
  M.stopFile = function () {
    M.fileTimers.forEach(clearTimeout); M.fileTimers = [];
    Object.keys(M.soundOn).forEach(function (n) { M.soundUp(+n); });
    M.held = []; M.last = null;
  };

  // ---- output: MIDI out (a synth), or sound from this device through the chosen audio output
  M.sendOut = function (bytes) { if (M.outOn && M.outPort) { try { M.outPort.send(bytes); } catch (e) { /* the synth is gone */ } } };
  M.soundDown = function (note) {
    if (M.outOn || !M.soundEnabled || !window.PlayVoice || !PlayVoice.ctx) return;
    if (M.soundOn[note]) return;
    var c = PlayVoice.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + 0.02);
    o.connect(g); g.connect(M.outGain || c.destination); o.start();
    M.soundOn[note] = { o: o, g: g };
  };
  M.soundUp = function (note) {
    var s = M.soundOn[note]; if (!s) return; delete M.soundOn[note];
    var c = PlayVoice.ctx; s.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.03); s.o.stop(c.currentTime + 0.2);
  };
  // audio output choice: the device list (where the browser can choose one), and the chosen one
  M.audioOutputs = function () {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return Promise.resolve([]);
    return navigator.mediaDevices.enumerateDevices().then(function (list) { return list.filter(function (x) { return x.kind === 'audiooutput'; }); });
  };
  M.canChooseAudioOutput = function () { return !!(window.AudioContext && AudioContext.prototype.setSinkId); };
  M.chooseAudioOutput = function (id) {
    if (!window.PlayVoice || !PlayVoice.ensure) return Promise.resolve();
    var c = PlayVoice.ensure();
    if (!c.setSinkId) return Promise.reject(new Error('This browser cannot choose the audio output.'));
    return c.setSinkId(id || '');
  };
  M.soundEnabled = true;
})();
