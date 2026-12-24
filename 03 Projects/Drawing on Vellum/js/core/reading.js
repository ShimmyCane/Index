/* Drawing on Vellum: what a line drawn by hand looks like: a line, a circle, a box, another closed shape, a mark, or
   freehand. Kept from 1.7.0. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // n points evenly spaced along a stroke, so the pen's speed does not matter.
  function even(p, n) {
    const along = [0];
    for (let i = 1; i < p.length; i++) along.push(along[i - 1] + dist(p[i - 1], p[i]));
    const total = along[along.length - 1];
    let j = 1;
    return Array.from({ length: n }, (_, k) => {
      const s = total * k / n;
      while (j < p.length - 1 && along[j] < s) j++;
      const f = (s - along[j - 1]) / (along[j] - along[j - 1] || 1);
      return [p[j - 1][0] + (p[j][0] - p[j - 1][0]) * f, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * f];
    });
  }

  // What shape a stroke is: a mark, a line, a circle, a box, another closed shape, or freehand.
  // unit is 1% of the sheet's width, so small inventions and big ones are read alike.
  function classify(p, unit) {
    const u = unit || 1;
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const bbox = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    let path = 0;
    for (let i = 1; i < p.length; i++) path += dist(p[i - 1], p[i]);
    const a = p[0], b = p[p.length - 1], chord = dist(a, b);
    const w = bbox[2] - bbox[0], h = bbox[3] - bbox[1];
    const out = { shape: 'freehand', a, b, bbox, length: path };
    if (path < 3 * u) out.shape = 'mark';
    else if (chord > 2.5 * u && path / chord < 1.08) {
      out.shape = 'line';
      out.length = chord;
      const deg = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI) % 180;
      out.direction = deg < 8 || deg > 172 ? 'level' : Math.abs(deg - 90) < 8 ? 'upright' : 'angled';
    } else if (chord < 0.25 * path && w > 2 * u && h > 2 * u) {
      const c = [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
      const radii = even(p, 48).map((q) => dist(q, c)), mean = radii.reduce((s, r) => s + r, 0) / radii.length;
      const spread = Math.sqrt(radii.reduce((s, r) => s + (r - mean) * (r - mean), 0) / radii.length) / mean;
      if (spread < 0.075 && Math.min(w, h) / Math.max(w, h) > 0.75) out.shape = 'circle';
      else out.shape = Math.abs(path - 2 * (w + h)) < 0.25 * 2 * (w + h) ? 'box' : 'closed shape';
    }
    return out;
  }

  // Distance from a point to a filled outline; 0 inside it.
  function away(p, poly) {
    let inside = false, best = Infinity;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy));
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (p[1] - a[1]) / dy * dx) inside = !inside;
    }
    return inside && poly.length > 2 ? 0 : best;
  }

  V.reading = { classify, away };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
