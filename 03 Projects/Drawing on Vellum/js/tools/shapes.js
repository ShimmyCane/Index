/* Drawing on Vellum: line, polyline, rectangle, circle and arc. Each is one object that can be picked, stretched and moved.
   While drawing, or just after, type the exact size and press Enter. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), G = V.geo, kit = V.kit;
  const L = (n) => V.units.format(n), dressed = (it, app, sheet) => Object.assign(it, kit.look(app, sheet));
  const style = (app) => kit.options(app, 'color', 'weight', 'line', 'snap', 'ortho'), round = (app) => kit.options(app, 'color', 'weight', 'line', 'snap');
  // A length from a towards a point, or at a typed angle, which runs up from the right as on paper.
  const toward = (a, to, l, angle) => (angle === null ? G.add(a, G.mul(G.unit(G.sub(to, a)), l)) : G.at(a, l, -angle * Math.PI / 180));
  const apart = (p) => p.length > 1 && G.dist(p[0], p[1]) > 1e-4;

  kit.points({
    id: 'line', name: 'Line', icon: 'line', keys: ['L'], need: () => 2, options: style, sizeName: 'Length', hint: '10\'-6"',
    help: 'Drag from one end to the other, or tap each end. Type a length and Enter for an exact one; 10\' @ 45 sets its angle too.',
    make: (p, app, s) => (apart(p) ? dressed({ kind: 'line', a: G.round(p[0]), b: G.round(p[1]) }, app, s) : null),
    says: (p) => (p.length > 1 ? L(G.dist(p[0], p[1])) : ''),
    exact: (p, to, z) => [p[0], toward(p[0], to, z.a, z.angle)],
    resize: (it, z) => ({ b: G.round(toward(it.a, it.b, z.a, z.angle)) }),
  });
  kit.points({
    id: 'poly', name: 'Polyline', icon: 'poly', keys: ['P'], many: true, need: () => Infinity, options: style, sizeName: 'Next side', hint: '10\'-6"',
    help: 'Tap each corner. Tap the first one to close it, or the last one again to finish. Type a length for the next side.',
    make: (p, app, s, draft) => (p.length > 1 ? dressed(Object.assign({ kind: 'poly', pts: p.map(G.round) }, p.closed && !draft && { closed: true }), app, s) : null),
    says: (p) => (p.length > 1 ? L(G.dist(p[p.length - 2], p[p.length - 1])) : ''),
    exact: (p, to, z) => p.concat([toward(p[p.length - 1], to, z.a, z.angle)]),
  });
  kit.points({
    id: 'rect', name: 'Rectangle', icon: 'rect', keys: ['R'], need: () => 2, plain: true, options: round, hint: '4\' x 8\'',
    help: 'Drag from corner to corner, or tap both. Type 4\' x 8\' and Enter, while you draw or just after, for an exact size.',
    make(p, app, s) {
      if (p.length < 2) return null;
      const [u0, v0, u1, v1] = G.boxOf(p), w = G.r4(u1 - u0), h = G.r4(v1 - v0);
      return w > 0 && h > 0 ? dressed({ kind: 'rect', at: G.round([u0, v0]), w, h, angle: 0 }, app, s) : null;
    },
    says: (p) => (p.length > 1 ? `${L(Math.abs(p[1][0] - p[0][0]))} x ${L(Math.abs(p[1][1] - p[0][1]))}` : ''),
    exact: ([a], to, z) => [a, [a[0] + z.a * (to[0] < a[0] ? -1 : 1), a[1] + (z.b || z.a) * (to[1] < a[1] ? -1 : 1)]],
    resize: (it, z) => ({ w: z.a, h: z.b || z.a }),
  });
  const across = (app) => kit.style(app).round === 'across', FROM = [{ id: 'centre', name: 'Centre' }, { id: 'across', name: 'Two points' }];
  kit.points({
    id: 'circle', name: 'Circle', icon: 'circle', keys: ['O'], need: () => 2, plain: true, sizeName: 'Across', hint: '6"',
    help: 'Drag from the centre outwards, or choose Two points and mark both sides of it. Type how far across it is for an exact size.',
    options: (app) => [{ kind: 'choice', id: 'round', name: 'From', value: kit.style(app).round, choices: FROM, set: (v) => kit.keep(app, { round: v }) }].concat(round(app)),
    make(p, app, s) {
      const two = across(app);
      return apart(p) ? dressed({ kind: 'circle', c: G.round(two ? G.mid(p[0], p[1]) : p[0]), r: G.r4(G.dist(p[0], p[1]) / (two ? 2 : 1)) }, app, s) : null;
    },
    says: (p, app) => (p.length > 1 ? `${L(G.dist(p[0], p[1]) * (across(app) ? 1 : 2))} across` : ''),
    exact: ([a], to, z, app) => [a, toward(a, to, across(app) ? z.a : z.a / 2, null)],
    resize: (it, z) => ({ r: z.a / 2 }),
  });
  const bend = (p) => (p.length > 2 ? G.arcThrough(p[0], p[2], p[1]) : null);
  kit.points({
    id: 'arc', name: 'Arc', a: 'an arc', icon: 'arc', keys: ['A'], need: () => 3, sizeName: 'Radius', hint: '3\'', none: 'Those three points are in one line.', options: round,
    help: 'Mark one end and the other, then a point the arc goes through. Type a radius just after for an exact one.',
    make(p, app, s, draft) {
      const q = bend(p);
      if (q) return dressed({ kind: 'arc', c: G.round(q.c), r: G.r4(q.r), from: q.from, to: q.to }, app, s);
      return draft && apart(p) ? dressed({ kind: 'line', a: p[0], b: p[1] }, app, s) : null;
    },
    says: (p) => { const q = bend(p); return q ? `Radius ${L(q.r)}` : ''; },
    exact: () => null,
    resize(it, z) {                                  // the ends stay; the centre moves along the line square to them
      const [a, b, m] = [it.from, it.to, (it.from + it.to) / 2].map((n) => G.at(it.c, it.r, n)), half = G.dist(a, b) / 2;
      if (z.a < half) return null;
      const out = G.unit(G.sub(m, it.c)), k = Math.sqrt(z.a * z.a - half * half) * (it.to - it.from > Math.PI ? 1 : -1), c = G.add(G.mid(a, b), G.mul(out, k));
      return V.drafting.through(a, G.add(c, G.mul(out, z.a)), b, it);
    },
  });
})(window);
