/* Drawing on Vellum: how far a model-making strip sags. Beam theory for small bends (Euler and Bernoulli) on a line
   taken from the drawing, at the scale of the model. Stiffness and weight are the low and high figures found in
   research/05_materials/model_making.md; a material without a figure says so. Pure (tests/test_sag.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const G = 9.81, IN = 0.0254;
  // rho in kg/m3, E in GPa, [low, high]
  const MATERIALS = {
    basswood: { name: 'Basswood', rho: [415, 417], E: [7.2, 10.1], fill: '#e6cc9c' },
    balsa: { name: 'Balsa', rho: [120, 200], E: [3.9, 6.0], fill: '#f1dcb4' },
    birch: { name: 'Birch plywood', rho: [707, 707], E: [7.0, 8.6], fill: '#dcb98a' },
    grey: { name: 'Chipboard (grey)', rho: [550, 550], E: [2.0, 2.0], fill: '#b9b3a6' },
    mdf: { name: 'MDF', rho: [700, 850], E: [2.2, 3.8], fill: '#c49a6c' },
    acrylic: { name: 'Acrylic', rho: [1180, 1190], E: [2.9, 3.2], fill: 'rgba(160,205,220,.75)' },
    pla: { name: 'PLA, 3-D printed', rho: [1252, 1252], E: [2.1, 3.7], fill: '#cfd8c8' },
    museum: { name: 'Museum board', none: true },
    foam: { name: 'Foam board', none: true },
  };
  const THICK = [['1/32', 1 / 32], ['1/16', 1 / 16], ['3/32', 3 / 32], ['1/8', 1 / 8], ['3/16', 3 / 16], ['1/4', 1 / 4]];
  const SCALES = [['Full size', 1], ['3" = 1\'', 4], ['1 1/2" = 1\'', 8], ['1" = 1\'', 12], ['3/4" = 1\'', 16], ['1/2" = 1\'', 24], ['1/4" = 1\'', 48], ['1/8" = 1\'', 96]];
  const HELD = { both: 'Both ends', one: 'One end' };
  const LOADS = { own: ['Only itself', 0], coin: ['+ a coin (5 g)', 0.005], cup: ['+ a mug (400 g)', 0.4] };      // in the middle, or at the free end
  const WIDE = 0.5;                                  // inches front to back, which matters only with a load on it

  // set: { mat, t (inches), scale, held, load }; length: inches on the drawing; slope: radians from level.
  // Returns { span, sag: [least, most], limit, says } in inches of the model.
  function calc(set, length, slope) {
    const m = MATERIALS[set.mat], span = length / set.scale, level = Math.abs(Math.cos(slope || 0));
    const out = { span, limit: span / (set.held === 'one' ? 120 : 240) };
    if (!m || m.none) return Object.assign(out, { none: true });
    const L = span * IN, t = set.t * IN, b = WIDE * IN, P = (LOADS[set.load] || LOADS.own)[1] * G * level;
    const one = (E, rho) => {
      const I = b * t ** 3 / 12, w = rho * G * b * t * level;
      return (set.held === 'one' ? w * L ** 4 / 8 + P * L ** 3 / 3 : 5 * w * L ** 4 / 384 + P * L ** 3 / 48) / (E * 1e9 * I) / IN;
    };
    out.sag = [one(m.E[1], m.rho[0]), one(m.E[0], m.rho[1])];
    out.over = out.sag[1] > out.limit;
    out.far = out.sag[1] > span / 10;                // too much for this theory
    return out;
  }
  // How far along (0 to 1) it hangs, as a share of the most: the shape of the bend. held at 0 when held at one end.
  const shape = (held, s) => (held === 'one' ? (s ** 4 - 4 * s ** 3 + 6 * s ** 2) / 3 : (16 / 5) * (s - 2 * s ** 3 + s ** 4));
  const inch = (n) => (n < 0.001 ? 'under 0.001"' : n < 0.1 ? `${n.toFixed(3)}"` : `${n.toFixed(2)}"`);
  const range = ([a, b]) => (inch(a) === inch(b) ? inch(a) : `${inch(a)} to ${inch(b)}`);
  function says(set, r) {
    const m = MATERIALS[set.mat];
    if (r.none) return `No stiffness figure was found for ${m ? m.name.toLowerCase() : 'that'}, so there is no answer. A test strip would tell you.`;
    if (r.far) return `Sags ${inch(r.sag[1])} or more over ${inch(r.span)}: far too much for this strip.`;
    return `Sags ${range(r.sag)} over a ${inch(r.span)} span. ${r.over ? 'More' : 'Less'} than the usual limit of ${inch(r.limit)}.`;
  }
  // The line to start with: the longest one that lies nearly flat. lines: [{ id, a: [u, v], b: [u, v] }]
  function first(lines) {
    const long = (l) => Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]), flat = (l) => Math.abs(l.b[1] - l.a[1]) <= 0.35 * Math.abs(l.b[0] - l.a[0]);
    return lines.filter(flat).sort((x, y) => long(y) - long(x))[0] || null;
  }
  // The ends of a stroke that is one line, left end first; null for a closed or wandering one.
  function lineOf(stroke) {
    if (['scale', 'note', 'dim', 'hatch'].includes(stroke.tool)) return null;      // a measurement, words or a hatch is not a strip to test
    const p = stroke.pts, a = p[0], b = p[p.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let run = 0, off = 0;
    for (let i = 1; i < p.length; i++) run += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (!len || run > len * 1.25) return null;
    for (const q of p) off = Math.max(off, Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / len);
    if (off > len * 0.12) return null;
    return a[0] <= b[0] ? { id: stroke.id, a: [a[0], a[1]], b: [b[0], b[1]] } : { id: stroke.id, a: [b[0], b[1]], b: [a[0], a[1]] };
  }

  V.sag = { MATERIALS, THICK, SCALES, HELD, LOADS, WIDE, calc, shape, says, inch, range, first, lineOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
