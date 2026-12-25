/* Drawing on Vellum: a lens. A call-out bubble on a section shows a detail sheet inside it when zoomed in. The
   detail keeps the bubble in rect.lenses: [{ on: the sheet the bubble is on, u, v, rx, ry: the bubble in that
   sheet's inches, fit }]. Drawn in place (the detail's lines lie in the bubble, at the same inches) it shows where
   it is, just small; drawn elsewhere (fit) it is scaled into the bubble. Pure (tests/test_cad.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const FROM = 80, FULL = 130;                      // the bubble's size on screen, in pixels, as the detail comes up
  const r3 = (n) => Math.round(n * 1000) / 1000;

  const inside = (l, p) => ((p[0] - l.u) / l.rx) ** 2 + ((p[1] - l.v) / l.ry) ** 2 <= 1;
  const strength = (px) => Math.min(1, Math.max(0, (px - FROM) / (FULL - FROM)));
  // The box round a sheet's lines, words and hatching: [u0, v0, u1, v1], or null when it is empty.
  function bounds(sheet) {
    const pts = (sheet.strokes || []).flatMap((s) => s.pts).concat(((sheet.rect && sheet.rect.pics) || []).flatMap((p) => [[p.u, p.v], [p.u + p.w, p.v + p.h]]));
    if (!pts.length) return null;
    return pts.reduce((b, p) => [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
  }
  // Was this drawing made in the bubble? Its middle is inside, and it is not much bigger than the bubble.
  const inPlace = (b, l) => !!b && inside(l, [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) && b[2] - b[0] <= l.rx * 2.5 && b[3] - b[1] <= l.ry * 2.5;
  // The part of the detail's own inches that fills the box round the bubble.
  function view(detail, l) {
    const b = l.fit && bounds(detail);
    if (!b) return { u0: l.u - l.rx, v0: l.v - l.ry, w: l.rx * 2, h: l.ry * 2 };
    const aspect = l.rx / l.ry, w = Math.max((b[2] - b[0]) * 1.15, (b[3] - b[1]) * 1.15 * aspect, 1), h = w / aspect;
    return { u0: (b[0] + b[2]) / 2 - w / 2, v0: (b[1] + b[3]) / 2 - h / 2, w, h };
  }
  // The hand-drawn loop round a point: the smallest stroke that comes back to where it started with the point inside.
  // A section's own lines run through its bubbles, so the bubble is looked for as one line, not as a closed area.
  function loopAround(strokes, p) {
    let best = null, least = Infinity;
    for (const { pts } of strokes) {
      if (pts.length < 4) continue;
      const b = bounds({ strokes: [{ pts }] }), size = Math.max(b[2] - b[0], b[3] - b[1]), ends = Math.max(1, Math.floor(pts.length / 4));
      if (Math.min(b[2] - b[0], b[3] - b[1]) < size * 0.3) continue;
      if (!pts.slice(0, ends).some((a) => pts.slice(-ends).some((z) => Math.hypot(a[0] - z[0], a[1] - z[1]) < size * 0.15))) continue;
      let area = 0, within = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [u, v] = pts[i], [u2, v2] = pts[j];
        area += u2 * v - u * v2;
        if ((v > p[1]) !== (v2 > p[1]) && p[0] < u + (p[1] - v) / (v2 - v) * (u2 - u)) within = !within;
      }
      area = Math.abs(area) / 2;
      if (within && area > (b[2] - b[0]) * (b[3] - b[1]) * 0.4 && area < least) { least = area; best = pts; }
    }
    return best;
  }
  // A bubble from a loop or a closed area (a polygon), or from a drag from its middle outwards.
  function around(poly) {
    const us = poly.map((p) => p[0]), vs = poly.map((p) => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    return { u: r3((u0 + u1) / 2), v: r3((v0 + v1) / 2), rx: r3((u1 - u0) / 2), ry: r3((v1 - v0) / 2) };
  }
  const circle = (c, to) => { const r = r3(Math.hypot(to[0] - c[0], to[1] - c[1])); return { u: r3(c[0]), v: r3(c[1]), rx: r, ry: r }; };
  // The bubble's sheet changed its inches: at() maps a point, k is how much bigger.
  const map = (l, at, k) => { const [u, v] = at([l.u, l.v]); return Object.assign({}, l, { u: r3(u), v: r3(v), rx: r3(l.rx * k), ry: r3(l.ry * k) }); };
  // The number for a new detail under this one: F1 gives F1.1, F1.2 …; F gives F1, F2 …
  function nextUnder(number, used) {
    const x = V.numbers.parse(number);
    if (!x || x.n.length > 3) return null;
    const stem = x.n.length ? `${x.l}${x.n.join('.')}.` : x.l, taken = new Set(used.map((n) => String(n)));
    for (let i = 1; i < 1000; i++) if (!taken.has(stem + i)) return stem + i;
    return null;
  }

  V.lens = { FROM, FULL, inside, strength, bounds, inPlace, view, loopAround, around, circle, map, nextUnder };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
