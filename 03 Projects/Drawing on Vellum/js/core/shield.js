/* Drawing on Vellum: the erasing shield, a thin steel plate with openings, laid on a sheet. While it is down the eraser
   rubs out only what shows through them. It lies at { sheet, u, v: its middle, w: its width in inches, a: its turn }. It is
   a tool lying on the paper, not part of the drawing, so it is not saved. Pure (tests/test_select.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // The plate in its own units, 100 across, centred on 0,0. Its openings: a long slot, a square, a round one, an upright slot, a short one.
  const W = 100, H = 62;
  const HOLES = [{ x: -40, y: -23, w: 70, h: 8 }, { x: -40, y: -6, w: 17, h: 17 }, { cx: -6, cy: 6, r: 9 }, { x: 11, y: -7, w: 7, h: 30 }, { x: 26, y: 5, w: 16, h: 8 }];
  function local(l, p) { const x = p[0] - l.u, y = p[1] - l.v, c = Math.cos(l.a), s = Math.sin(l.a), k = W / l.w; return [(x * c + y * s) * k, (y * c - x * s) * k]; }
  function out(l, q) { const c = Math.cos(l.a), s = Math.sin(l.a), k = l.w / W; return [l.u + (q[0] * c - q[1] * s) * k, l.v + (q[0] * s + q[1] * c) * k]; }
  const inHole = (l, p) => { const [x, y] = local(l, p);
    return HOLES.some((h) => (h.r ? Math.hypot(x - h.cx, y - h.cy) <= h.r : x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)); };
  const onPlate = (l, p) => { const [x, y] = local(l, p); return Math.abs(x) <= W / 2 && Math.abs(y) <= H / 2; };
  // Moved, turned (it settles at each 45 degrees) or sized by a drag from p to q, from where it lay.
  function drag(l, kind, p, q) {
    if (kind === 'move') return Object.assign({}, l, { u: l.u + q[0] - p[0], v: l.v + q[1] - p[1] });
    if (kind === 'turn') {
      const a = l.a + Math.atan2(q[1] - l.v, q[0] - l.u) - Math.atan2(p[1] - l.v, p[0] - l.u), to = Math.round(a / (Math.PI / 4)) * Math.PI / 4;
      return Object.assign({}, l, { a: Math.abs(a - to) < 0.07 ? to : a });
    }
    const k = Math.hypot(q[0] - l.u, q[1] - l.v) / (Math.hypot(p[0] - l.u, p[1] - l.v) || 1);
    return Object.assign({}, l, { w: Math.max(l.w * k, 0.05) });
  }
  V.shield = { W, H, HOLES, local, out, inHole, onPlate, drag };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
