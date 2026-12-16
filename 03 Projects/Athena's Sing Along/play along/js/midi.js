// Athena's play along: a MIDI keyboard as the input (Web MIDI). Works where the browser has Web MIDI:
// desktop Chrome and Edge, and apps such as Web MIDI Browser on iPhone. iPhone and iPad Safari do not have Web MIDI.
// Own code: reads note on and note off, and gives the note being held as a pitch, like the microphone does.
(function () {
  'use strict';
  var M = window.PlayMidi = { supported: !!navigator.requestMIDIAccess, access: null, inputs: [], held: [], last: null, status: 'off', name: '', onchange: null };
  M.connect = function () {
    if (!M.supported) return Promise.reject(new Error('This browser cannot read MIDI. iPhone and iPad Safari cannot; try Chrome on a computer or the Web MIDI Browser app.'));
    return navigator.requestMIDIAccess({ sysex: false }).then(function (acc) {
      M.access = acc; acc.onstatechange = refresh; refresh();
      return M.inputs.length;
    });
  };
  function refresh() {
    M.inputs = [];
    if (M.access) M.access.inputs.forEach(function (inp) { M.inputs.push(inp); inp.onmidimessage = onMsg; });
    M.name = M.inputs.length ? M.inputs[0].name : '';
    M.status = M.inputs.length ? 'connected' : 'none';
    if (M.onchange) M.onchange();
  }
  function onMsg(ev) { M._feed(ev.data); }
  // a MIDI message: [status, note, velocity]
  M._feed = function (d) {
    var cmd = d[0] & 0xf0, note = d[1], vel = d[2];
    if (cmd === 0x90 && vel > 0) { M.held.push(note); M.last = note; }
    else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) {
      M.held = M.held.filter(function (n) { return n !== note; });
      if (M.last === note) M.last = M.held.length ? M.held[M.held.length - 1] : null;
    }
  };
  // every key held now, as MIDI numbers (a chord is several)
  M.notes = function () { return M.held.filter(function (n, i, a) { return a.indexOf(n) === i; }); };
  // the note being played now, as a pitch: { hz, clarity } or null
  M.pitch = function () { return M.last == null ? null : { hz: 440 * Math.pow(2, (M.last - 69) / 12), clarity: 1 }; };
})();
