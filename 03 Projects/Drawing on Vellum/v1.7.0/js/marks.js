/* Drawing on Vellum: everything that lies on a sheet in inches, so it all travels together: lines, pictures, the
   shading on the back, the ghosts of rubbed-out lines and what a test is set to. Also a sheet's past (rect.wear) and
   the back (rect.back). Only fields are added to rect, so the older version still opens the same sheets. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const GHOSTS = 14, SHADES = 600;
  const r2 = (n) => Math.round(n * 100) / 100, r3 = (n) => Math.round(n * 1000) / 1000;
  const back = (s) => (s.rect && s.rect.back) || [];
  const wear = (s) => (s.rect && s.rect.wear) || {};
  const any = (s) => !!((s.strokes || []).length || ((s.rect && s.rect.pics) || []).length || back(s).length);

  // Moves everything but the lines: p -> [u, v] and k, the change of size.
  function mapRect(rect, at, k) {
    const out = Object.assign({}, rect);
    if (rect.pics) out.pics = rect.pics.map((p) => { const [u, v] = at([p.u, p.v]); return Object.assign({}, p, { u, v, w: p.w * k, h: p.h * k }); });
    if (rect.back) out.back = rect.back.map((b) => Object.assign({}, b, { w: b.w * k, pts: b.pts.map((p) => at(p).map(r3)) }));
    if (rect.wear && rect.wear.g) out.wear = Object.assign({}, rect.wear, { g: rect.wear.g.map((g) => g.map((p) => at(p).map(r3))) });
    if (rect.test) {
      const t = out.test = Object.assign({}, rect.test);
      if (t.dry) { const [u, v] = at([t.dry.u, t.dry.v]); t.dry = Object.assign({}, t.dry, { u, v, w: t.dry.w * k, h: t.dry.h * k }); }
      delete t.result;                              // where the water went no longer fits
    }
    return out;
  }
  // Measured wrong: every inch on the sheet becomes f inches, so it looks the same and measures anew.
  // rect.scaled keeps how far it has been rescaled, in percent.
  function rescale(s, f) {
    const at = (p) => [r3(p[0] * f), r3(p[1] * f)];
    s.rect = mapRect(s.rect, at, f);
    s.rect.scaled = Math.round((s.rect.scaled || 100) * f * 10) / 10;
    s.strokes = (s.strokes || []).map((k) => Object.assign({}, k, { pts: k.pts.map((p) => at(p).concat(p.slice(2))) }, k.h ? { h: r3(k.h * f) } : null, k.box ? { box: r3(k.box * f) } : null));      // h, box: the size of words
    if (s.win) s.win = { u0: s.win.u0 * f, v0: s.win.v0 * f, w: s.win.w * f, h: s.win.h * f };
  }
  // A sheet was given its origin (V.reframe moved the window and the lines): the rest follows.
  function follow(s, before) {
    const du = s.win.u0 - before.u0, dv = s.win.v0 - before.v0;
    if (du || dv) s.rect = mapRect(s.rect, (p) => [p[0] + du, p[1] + dv], 1);
  }
  // The model was moved under the drawing: what is on the sheet keeps its place on the screen (see V.frame.carry).
  const carryRect = (rect, from, to) => { const k = to.w / from.w; return mapRect(rect, (p) => [to.u0 + (p[0] - from.u0) * k, to.v0 + (p[1] - from.v0) * k], k); };

  // ---------- the past of a sheet: { e: lines rubbed out, m: times moved, g: ghosts } ----------------
  // 0.25 when new (no sheet is perfect), towards 0.95 with use: rubbing out, moving, and versions since it was drawn.
  function age(s, revision) {
    const w = wear(s), versions = s.made_at === null || s.made_at === undefined ? 0 : Math.max(0, (revision || 0) - s.made_at);
    const used = (w.e || 0) * 0.02 + (w.m || 0) * 0.015 + versions * 0.05;
    return Math.round((0.25 + 0.7 * (1 - Math.exp(-used))) * 20) / 20;
  }
  function worn(s, what) {
    const w = Object.assign({}, wear(s));
    if (what.erased) {
      w.e = (w.e || 0) + what.erased.length;
      const off = (s.win ? s.win.w : 40) / 300;
      w.g = (w.g || []).concat(what.erased.map((k) => V.tools.thin(k.pts, off).slice(0, 40).map((p) => [r2(p[0]), r2(p[1])]))).slice(-GHOSTS);
    }
    if (what.moved) w.m = (w.m || 0) + 1;
    s.rect = Object.assign({}, s.rect, { wear: w });
  }
  // The dusting brush: the ghosts it passes over go. Returns true if any did.
  function dust(s, p, r) {
    const w = wear(s), left = (w.g || []).filter((g) => V.tools.distance(p, g) >= r);
    if (left.length === (w.g || []).length) return false;
    s.rect = Object.assign({}, s.rect, { wear: Object.assign({}, w, { g: left }) });
    return true;
  }

  // ---------- the back: shading only. Kept as seen from the front, never as lines --------------------
  const COLOURS = { graphite: ['Graphite', '70,74,78'], brick: ['Brick', '186,92,66'], ochre: ['Ochre', '206,152,64'], leaf: ['Leaf', '104,146,92'], sky: ['Sky', '88,142,182'], rose: ['Rose', '208,124,140'] };
  function shade(s, mark) { s.rect = Object.assign({}, s.rect, { back: back(s).filter((b) => b.id !== mark.id).concat(mark).slice(-SHADES) }); }
  const settled = (mark, win) => Object.assign({}, mark, { pts: V.tools.thin(mark.pts, win.w / 500).map((p) => [r3(p[0]), r3(p[1])]) });
  function rubBack(s, p, r) {
    const { list, cut } = V.tools.cut(back(s), p, r);
    if (cut) s.rect = Object.assign({}, s.rect, { back: list });
    return cut;
  }
  // A point as touched on the back is the mirror of the point on the front.
  const mirror = (win, p) => [2 * win.u0 + win.w - p[0]].concat(p.slice(1));

  // Two copies of one sheet: all the shading of both, the more worn past, my paper and my test.
  function mergeRect(mine = {}, theirs = {}) {
    const out = {}, had = new Set((mine.back || []).map((b) => b.id)), m = mine.wear || {}, t = theirs.wear || {};
    const shades = (theirs.back || []).filter((b) => !had.has(b.id)).concat(mine.back || []);
    if (shades.length) out.back = shades;
    if (mine.wear || theirs.wear) {
      out.wear = { e: Math.max(m.e || 0, t.e || 0), m: Math.max(m.m || 0, t.m || 0) };
      const seen = new Set(), g = (t.g || []).concat(m.g || []).filter((q) => { const k = JSON.stringify(q); return !seen.has(k) && seen.add(k); });
      if (g.length) out.wear.g = g.slice(-GHOSTS);
    }
    for (const k of ['paper', 'test', 'track', 'path']) if (mine[k] === undefined && theirs[k] !== undefined) out[k] = theirs[k];
    return out;
  }
  // Part of the key of a stored picture: what of these changes how the sheet looks.
  function key(s, revision) {
    const b = back(s), w = wear(s), t = s.rect.test;
    return `${s.rect.paper || ''}|${s.kind === 'view' ? '' : age(s, revision)}|${b.length}:${b.reduce((n, q) => n + q.pts.length, 0)}|${(w.g || []).length}|${(s.strokes || []).reduce((n, q) => n + q.pts.length, 0)}|${t ? JSON.stringify(Object.assign({}, t, { result: t.result && [t.result.pct, t.result.n, t.result.at] })) : ''}`;
  }

  V.marks = { GHOSTS, COLOURS, any, back, wear, mapRect, rescale, follow, carryRect, age, worn, dust, shade, settled, rubBack, mirror, mergeRect, key };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
