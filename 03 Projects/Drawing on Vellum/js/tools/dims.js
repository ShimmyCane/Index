/* Drawing on Vellum: dimensions. Mark the two ends, then where the line goes. With "In a row" each further point carries on
   from the last, on the same line. An angle takes its corner first. Lengths are read from the drawing, so they follow it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit, A = V.annotate;
  const KINDS = [{ id: 'ortho', name: 'Straight' }, { id: 'aligned', name: 'Along it' }, { id: 'angular', name: 'Angle' }];
  let row = null;                                    // { at, orient, mode }: the line that a row goes on along
  const mode = (app) => kit.style(app).dim, look = (app, s) => ({ h: kit.textHeight(s), color: kit.style(app).color, weight: 'w1' });
  function make(p, app, s) {
    const m = mode(app);
    if (m === 'angular') {
      if (p.length === 2) return { kind: 'line', a: p[0], b: p[1], color: 'blue', weight: 'w1' };
      const [vertex, a, b, at] = p;
      return p.length > 2 && G.dist(a, vertex) > 0 && G.dist(b, vertex) > 0
        ? Object.assign({ kind: 'dim', mode: m, vertex: G.round(vertex), a: G.round(a), b: G.round(b), at: G.round(at || G.mid(a, b)) }, look(app, s)) : null;
    }
    if (p.length < 2 || G.dist(p[0], p[1]) < 1e-4) return null;
    const [a, b] = p.map((q) => G.round(q)), at = row ? row.at : G.round(p[2] || b), out = Object.assign({ kind: 'dim', mode: m, a, b, at }, look(app, s));
    if (m === 'ortho') out.orient = row ? row.orient : A.orientOf(a, b, p[2] || [b[0], b[1]]);
    return A.measured(out) > 1e-4 ? out : null;
  }
  kit.points({
    id: 'dim', name: 'Dimension', icon: 'dim', keys: ['I'], short: 'Size', plain: true,
    help: 'Mark both ends, then where the line goes. “In a row” carries on from the last point along the same line. For an angle, mark its corner first.',
    get free() { return row ? undefined : this.angle ? 3 : 2; },
    need(app) { this.angle = mode(app) === 'angular'; return row ? 2 : this.angle ? 4 : 3; },
    fresh() { row = null; }, make,
    says: (p, app) => (mode(app) === 'angular' && p.length < 3 ? (p.length < 2 ? '' : 'One side, then the other') : ''),
    next(app, sheet, made, pts) {                    // on from the last end, along the same line
      const it = made[0];
      if (!kit.style(app).row || it.mode === 'angular') { row = null; return null; }
      row = { at: it.at, orient: it.orient };
      return [pts[1]];
    },
    options: (app) => [
      { kind: 'choice', id: 'dim', name: 'Kind', value: mode(app), choices: KINDS, set: (dim) => { row = null; kit.keep(app, { dim }); } },
      { kind: 'toggle', id: 'row', name: 'In a row', icon: 'dim', value: !!kit.style(app).row, say: 'Each further point carries on along the same line.',
        set: (v) => { row = null; kit.keep(app, { row: v }); } },
      kit.heightOption(app), kit.option(app, 'color'), kit.option(app, 'snap')],
  });
})(window);
