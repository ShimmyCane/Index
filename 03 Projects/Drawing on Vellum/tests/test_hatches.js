// Materials: every pattern draws, stays in its area, follows a move, a turn and a change of size. Run: node tests/test_hatches.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/drafting.js');
const G = V.geo, H = V.hatches, near = (a, b, e) => assert.ok(Math.abs(a - b) < (e || 1e-3), `${a} is not ${b}`);
const L = [[0, 0], [40, 0], [40, 60], [20, 60], [20, 30], [0, 30]];      // an L, so a line across it is cut in two
const hatch = (pattern, o) => Object.assign({ id: 'h', kind: 'hatch', pts: L, pattern, angle: 0, spacing: H.spacingFor(pattern, 1.2, L), bare: true }, o);
const points = (prims) => prims.flatMap((q) => (q.k === 'dot' ? [q.c] : q.pts));
test('every pattern of 1.7.0 and every new one draws', () => {
  const ids = H.LIST.map((p) => p.id);
  for (const id of ['gypsum', 'wood1', 'plywood', 'batt', 'rigid', 'brick', 'cmu', 'concrete', 'gravel', 'earth', 'steel']) assert.ok(ids.includes(id), `${id} is on the list`);
  for (const id of ids) assert.ok(H.prims(hatch(id), 0).length, `${id} draws`);
  assert.ok(H.prims(hatch('from-2030'), 0).length > 5, 'one from later still reads as filled');
  assert.strictEqual(new Set(H.LIST.map((p) => p.name)).size, H.LIST.length, 'no two have one name');
});
test('nothing is drawn outside the area, even one that is not convex', () => {
  for (const p of H.LIST) for (const angle of [0, 30]) for (const q of points(H.prims(hatch(p.id, { angle }), 0))) {
    assert.ok(G.inside(q, L) || G.distance(q, L.concat([L[0]])) < 0.01, `${p.id} at ${q}`);
  }
});
test('spacing, angle and weight are the owner\'s', () => {
  const wide = H.prims(hatch('gypsum', { spacing: 4 }), 0).length, close = H.prims(hatch('gypsum', { spacing: 2 }), 0).length;
  assert.ok(close > wide * 1.8);
  const [a, b] = H.prims(hatch('gypsum', { spacing: 4, angle: 45 }), 0)[0].pts;
  near(a[1], b[1]);
});
test('a hatch moves, turns, grows and is mirrored with its area', () => {
  const h = hatch('cmusec', { pts: [[0, 0], [8, 0], [8, 32], [0, 32]], spacing: 8 }), was = points(H.prims(h, 0));
  const moved = points(H.prims(V.items.transform(h, { du: 100, dv: 7 }), 0));
  assert.strictEqual(moved.length, was.length); was.forEach((p, i) => { near(moved[i][0], p[0] + 100); near(moved[i][1], p[1] + 7); });
  const big = V.items.transform(h, { k: 2 });
  near(big.spacing, 16); assert.strictEqual(points(H.prims(big, 0)).length, was.length);
  const turned = V.items.transform(h, { turn: Math.PI / 2 });
  near(turned.angle, 90); const got = points(H.prims(turned, 0));
  assert.strictEqual(got.length, was.length); was.forEach((p, i) => { near(got[i][0], -p[1], 0.01); near(got[i][1], p[0], 0.01); });
  assert.strictEqual(V.items.transform(hatch('gypsum', { angle: 20 }), { flip: 'u' }).angle, -20);
});
test('block in section has a hollow cell, not courses of face block', () => {
  const pts = [[0, 0], [7.625, 0], [7.625, 40], [0, 40]], list = H.prims(hatch('cmusec', { pts, spacing: 8 }), 0);
  const mid = list.filter((q) => q.pts.some((p, i) => i && Math.min(p[0], q.pts[i - 1][0]) < 3 && Math.max(p[0], q.pts[i - 1][0]) > 4.6));
  assert.ok(mid.length <= 6, 'only the webs cross the cell'); assert.ok(list.length > 60, 'the shells are hatched');
});
test('far off it is a tone; the same prims are given twice; a big area does not hang', () => {
  const h = hatch('gravel');
  assert.strictEqual(H.prims(h, 0.01), H.prims(h, 0.02), 'kept');
  assert.strictEqual(H.prims(h, 5).length, 1); assert.strictEqual(H.prims(h, 5)[0].tone, 0.2);
  const t = Date.now(), huge = hatch('grout', { pts: [[0, 0], [9000, 0], [9000, 9000], [0, 9000]], spacing: 0.5 });
  assert.strictEqual(H.prims(huge, 0).length, 1);
  for (const p of H.LIST) H.prims(hatch(p.id, { pts: L.map((q) => [q[0] * 10, q[1] * 10]), spacing: H.spacingFor(p.id, 5, L) }), 0);
  assert.ok(Date.now() - t < 4000, `${Date.now() - t} ms`);
});
test('a hatch from 1.7.0 with only its text height is spaced as it was', () => {
  near(H.spacing17('gypsum', 3 / 32), 0.2); assert.strictEqual(H.spacingOf({ pattern: 'cmu', h: 1.5 }), H.spacing17('cmu', 1.5));
});
