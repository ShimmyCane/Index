/* Checks for position data (nudges and dot sizes), whether it comes from the database, this device, an imported
   file, or the reviewed baseline. Anything that fails is dropped, never drawn. Keep the rules here and in
   make_positions.py in step. */
(function () {
  'use strict';
  var MM = window.MM = window.MM || {};
  var MOVE_MAX = 200, SCALE_MIN = 0.4, SCALE_MAX = 3;
  var ID_RE = /^[a-z0-9_.]{1,80}$/i;

  function round2(x) { return Math.round(x * 100) / 100; }

  /* One spot's adjustment: { dx, dy, s } or null when any value is missing, not a finite number, or out of range. */
  MM.cleanAdjust = function (a) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
    var dx = a.dx == null ? 0 : Number(a.dx), dy = a.dy == null ? 0 : Number(a.dy), s = a.s == null ? 1 : Number(a.s);
    if (!isFinite(dx) || !isFinite(dy) || !isFinite(s)) return null;
    if (Math.abs(dx) > MOVE_MAX || Math.abs(dy) > MOVE_MAX) return null;
    if (s < SCALE_MIN || s > SCALE_MAX) return null;
    return { dx: round2(dx), dy: round2(dy), s: round2(s) };
  };

  /* A spot name: plain letters, digits, dots and underscores. When `known` is given (a map of names), it must be in it. */
  MM.validSpotId = function (id, known) {
    return typeof id === 'string' && ID_RE.test(id) && (!known || Object.prototype.hasOwnProperty.call(known, id));
  };

  /* A whole positions file: { spots: { id: {dx, dy, s} } }. Returns the good spots and a list of what was refused. */
  MM.cleanPositionFile = function (obj, known) {
    var spots = {}, refused = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !obj.spots || typeof obj.spots !== 'object' || Array.isArray(obj.spots)) {
      return { spots: spots, refused: ['not a positions file'] };
    }
    Object.keys(obj.spots).forEach(function (id) {
      if (!MM.validSpotId(id, known)) { refused.push(id + ': unknown spot'); return; }
      var c = MM.cleanAdjust(obj.spots[id]);
      if (!c) { refused.push(id + ': value missing or out of range'); return; }
      spots[id] = c;
    });
    return { spots: spots, refused: refused };
  };
})();
