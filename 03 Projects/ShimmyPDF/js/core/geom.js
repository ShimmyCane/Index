/* Paths use only M, L, C and Z with absolute numbers, so the screen and the PDF writer read them the same way.
   Coordinates are page points, origin top left, y down (pdf.js viewport at scale 1). */
(function () {
  'use strict';
  const n = (v) => Math.round(v * 100) / 100;
  const G = SP.geom = {};
  G.line = (pts, close) => pts.map((p, i) => (i ? 'L' : 'M') + n(p[0]) + ' ' + n(p[1])).join(' ') + (close ? ' Z' : '');
  G.rectPts = (a, b) => [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
  // Circular arc as Bezier pieces. Angles in radians, y down.
  G.arc = (cx, cy, r, a0, a1, move) => {
    const steps = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2))), d = (a1 - a0) / steps, k = 4 / 3 * Math.tan(d / 4);
    const at = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    let out = move === false ? '' : 'M' + n(at(a0)[0]) + ' ' + n(at(a0)[1]);
    for (let i = 0; i < steps; i++) {
      const s = a0 + i * d, e = s + d, p = at(s), q = at(e);
      out += ' C' + [p[0] - k * r * Math.sin(s), p[1] + k * r * Math.cos(s), q[0] + k * r * Math.sin(e), q[1] - k * r * Math.cos(e), q[0], q[1]].map(n).join(' ');
    }
    return out;
  };
  // Arc through three points, as {cx, cy, r, a0, a1}; null when they are in a line.
  G.arc3 = (a, b, c) => {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(d) < 1e-6) return null;
    const s = (p) => p[0] * p[0] + p[1] * p[1];
    const cx = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d;
    const cy = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d;
    const ang = (p) => Math.atan2(p[1] - cy, p[0] - cx), a0 = ang(a), turn = (x) => ((x - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    let sweep = turn(ang(c));
    if (turn(ang(b)) > sweep) sweep -= 2 * Math.PI;
    return { cx, cy, r: Math.hypot(a[0] - cx, a[1] - cy), a0, a1: a0 + sweep };
  };
  G.bbox = (pts) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  // Affine matrix [a b c d e f], as in SVG.
  G.apply = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  G.move = (dx, dy) => [1, 0, 0, 1, dx, dy];
  G.scale = (sx, sy, o) => [sx, 0, 0, sy, o[0] - sx * o[0], o[1] - sy * o[1]];
  G.rotate = (a, o) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, -s, c, o[0] - c * o[0] + s * o[1], o[1] - s * o[0] - c * o[1]]; };
  G.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
})();
