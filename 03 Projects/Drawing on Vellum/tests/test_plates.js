// Triangles, the curve and the shield as plates: node tests/test_plates.js
const { test } = require('node:test'), assert = require('assert'), V = require('../js/core/plates.js'), P = V.platework, G = V.geo;
const at = (kind, more) => Object.assign({ kind, sheet: 's', u: 10, v: 20, w: 12, a: 0 }, more);
test('the triangles have the angles they say', () => {
  for (const [kind, deg] of [['t45', 45], ['t30', 30]]) {
    const [corner, tip, top] = P.KINDS[kind].line, a = G.unit(G.sub(corner, tip)), b = G.unit(G.sub(top, tip));
    assert.ok(Math.abs(Math.acos(G.dot(a, b)) * 180 / Math.PI - deg) < 1e-6, kind);
  }
  const base = P.edge(at('t45'), [10, 26.1], 0.5).run; assert.deepStrictEqual(base.map((p) => G.round(p)), [[4, 26], [16, 26]], 'inches on the sheet');
});
test('a line follows an edge, and stops at its end', () => {
  const l = at('t30', { a: 0.3 }), [a, b] = P.rings(l)[0], g = P.edge(l, G.mid(a, b), 0.2), p = P.along(g, G.add(G.mid(a, b), [0.4, 0.5]));
  assert.ok(G.toSegment(p, a, b) < 1e-9); assert.ok(G.dist(P.along(g, G.add(b, G.mul(G.sub(b, a), 2))), b) < 1e-9);
  assert.strictEqual(P.edge(l, [100, 100], 1), null); assert.strictEqual(P.edge(at('shield'), [10, 20], 50), null);
});
test('openings are not the plate, and it can be turned over', () => {
  assert.ok(!P.on(at('t45'), P.out(at('t45'), [-20, 20]))); assert.ok(P.on(at('t45'), P.out(at('t45'), [-47, 20])));
  const o = at('curve', { over: true, a: 1 }), q = P.local(o, P.out(o, [12, -7])); assert.ok(Math.abs(q[0] - 12) < 1e-9 && Math.abs(q[1] + 7) < 1e-9);
});
