/* Drawing on Vellum: the table under the sheets. Calm: a plain surface with a thin edge. It grows when a sheet comes near
   its edge and draws back when it leaves. 'none' is a plain ground with no table at all. The measures are pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const SURFACES = {
    sage: { name: 'Sage', top: '#dfe9e0', floor: '#cbd8ce', edge: '#a9baae', grain: '255, 255, 255' },
    maple: { name: 'Maple', top: '#efdfc3', floor: '#ddcaa9', edge: '#c3a97e', grain: '150, 100, 50' },
    ivory: { name: 'Ivory', top: '#f2eee2', floor: '#e2dccb', edge: '#c9c0a8', grain: '255, 255, 255' },
    none: { name: 'No table', top: '#f1f5f2', floor: '#f1f5f2', edge: null, grain: null },
  };
  const HOME = { x0: -90, y0: -90, x1: 1410, y1: 1130 },
    ROUND = 90; // room for four sheets; clear table kept round them
  const of = (id) => SURFACES[id] || SURFACES.sage;
  // The table these sheets need.
  function edges(sheets) {
    if (!sheets.length) return Object.assign({}, HOME);
    const b = V.camera.bounds(sheets);
    return { x0: Math.min(HOME.x0, b.x0 - ROUND), y0: Math.min(HOME.y0, b.y0 - ROUND), x1: Math.max(HOME.x1, b.x1 + ROUND), y1: Math.max(HOME.y1, b.y1 + ROUND) };
  }
  // One step of the edges towards where they should be. True while they still move.
  function ease(now, to, share) {
    let moving = false;
    for (const k of ['x0', 'y0', 'x1', 'y1']) {
      const d = to[k] - now[k];
      if (!d) continue;
      if (share >= 1 || Math.abs(d) < 0.6) now[k] = to[k];
      else {
        now[k] += d * share;
        moving = true;
      }
    }
    return moving;
  }
  V.table = { SURFACES, HOME, of, edges, ease };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = V;
    return;
  }

  const patterns = {};
  function grain(id) {
    const S = of(id);
    if (!S.grain) return null;
    return (
      patterns[id] ||
      (patterns[id] = ((made) => made.getContext('2d').createPattern(made, 'repeat'))(
        V.paint.tile(512, 512, (c, w, h) => {
          const r = V.paint.seeded(9);
          if (id === 'maple') {
            for (let i = 0; i < 150; i++) {
              const y = r() * h,
                a = 1 + r() * 4,
                f = (Math.PI * 2 * Math.ceil(r() * 2)) / w,
                q = r() * 9;
              c.strokeStyle = `rgba(${S.grain}, ${0.03 + r() * 0.07})`;
              c.lineWidth = 0.6 + r() * 1.6;
              c.beginPath();
              for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * f + q) * a);
              c.stroke();
            }
          } else
            for (let i = 0; i < 9000; i++) {
              c.fillStyle = `rgba(${r() > 0.5 ? '60, 80, 66' : S.grain}, ${r() * 0.06})`;
              c.fillRect(r() * w, r() * h, 1.2, 1.2);
            }
        }),
      ))
    );
  }
  // full: one sheet fills the screen, so only the surface shows.
  function paint(c, id, t, camera, size, full) {
    const S = of(id),
      z = camera.zoom,
      [x, y] = V.camera.toScreen(camera, t.x0, t.y0),
      w = (t.x1 - t.x0) * z,
      h = (t.y1 - t.y0) * z,
      bare = full || !S.edge;
    const inside = bare || (x < -4 && y < -4 && x + w > size.w + 4 && y + h > size.h + 4);
    c.fillStyle = inside ? S.top : S.floor;
    c.fillRect(0, 0, size.w, size.h);
    if (bare) return;
    c.save();
    if (!inside) {
      c.beginPath();
      c.roundRect(x, y, w, h, Math.min(18 * z, 14));
      c.fillStyle = S.top;
      c.fill();
      c.clip();
    }
    const [ox, oy] = V.camera.toScreen(camera, 0, 0),
      k = Math.max(z, 0.35),
      p = grain(id);
    if (p) {
      c.translate(ox, oy);
      c.scale(k, k);
      c.fillStyle = p;
      c.fillRect(-ox / k, -oy / k, size.w / k, size.h / k);
    }
    c.restore();
    if (inside) return;
    c.strokeStyle = S.edge;
    c.lineWidth = Math.min(Math.max(3 * z, 1.5), 4);
    c.beginPath();
    c.roundRect(x, y, w, h, Math.min(18 * z, 14));
    c.stroke();
  }
  Object.assign(V.table, { paint });
})(typeof window !== 'undefined' ? window : globalThis);
